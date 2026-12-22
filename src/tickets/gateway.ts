import { randomInt } from 'node:crypto';
import type pg from 'pg';
import { config } from '../config.ts';
import { type Db, withTransaction } from '../db/pool.ts';

export type GatewayResponse = { outcome: 'approved' | 'declined'; delayMs: number };

const fast = [2_000, 4_000] as const;
const slow = [30_000, 38_000] as const;
const pollMs = 200;

export function isValidCardNumber(value: unknown): value is string {
  return typeof value === 'string' && /^\d{16}$/.test(value);
}

/** Decide a resposta do gateway simulado pelo final do cartão. */
export function simulateGateway(cardNumber: string): GatewayResponse {
  const ending = cardNumber.slice(-4);
  const [min, max] = ending === '0003' || ending === '0004' ? slow : fast;
  return {
    outcome: ending === '0001' || ending === '0003' ? 'approved' : 'declined',
    delayMs: randomInt(min, max + 1),
  };
}

/** Envia a cobrança ao gateway: a resposta chega depois, pelo worker. */
export async function requestCharge(db: Db, ticketId: string, cardNumber: string): Promise<void> {
  const { outcome, delayMs } = simulateGateway(cardNumber);
  await db.query(
    `INSERT INTO gateway_charges (ticket_id, outcome, respond_at)
     VALUES ($1, $2, clock_timestamp() + $3 * interval '1 millisecond')`,
    [ticketId, outcome, delayMs * config.gatewayDelayScale],
  );
}

/** Aplica as respostas vencidas (R08). Só ingresso pendente muda de status (R11). */
export async function settleDueCharges(pool: pg.Pool): Promise<void> {
  const settleNext = () =>
    withTransaction(pool, async (client) => {
      const due = await client.query<{ ticketId: string; outcome: GatewayResponse['outcome'] }>(
        `SELECT ticket_id AS "ticketId", outcome FROM gateway_charges
         WHERE delivered_at IS NULL AND respond_at <= clock_timestamp()
         ORDER BY respond_at LIMIT 1 FOR UPDATE SKIP LOCKED`,
      );
      const charge = due.rows[0];
      if (!charge) return false;
      await client.query(`UPDATE tickets SET status = $2 WHERE id = $1 AND status = 'pending'`, [
        charge.ticketId,
        charge.outcome === 'approved' ? 'confirmed' : 'declined',
      ]);
      await client.query('UPDATE gateway_charges SET delivered_at = clock_timestamp() WHERE ticket_id = $1', [
        charge.ticketId,
      ]);
      return true;
    });
  while (await settleNext());
}

/** Entrega as respostas do gateway enquanto o produto está no ar. Devolve a função que encerra o worker. */
export function startSettlementWorker(pool: pg.Pool): () => Promise<void> {
  let stopped = false;
  let timer: NodeJS.Timeout;
  let running = Promise.resolve();
  const schedule = () => {
    timer = setTimeout(() => {
      running = settleDueCharges(pool)
        .catch((error) => console.error('Falha ao aplicar respostas do gateway:', error))
        .then(() => {
          if (!stopped) schedule();
        });
    }, pollMs);
  };
  schedule();
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await running;
  };
}
