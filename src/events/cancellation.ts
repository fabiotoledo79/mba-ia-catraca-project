import type pg from 'pg';
import { withTransaction } from '../db/pool.ts';
import { type EventChange, lockOwnedEvent } from './service.ts';

/**
 * Cancela o evento publicado do organizador, sem volta (R11): confirmados viram estornados e pendentes,
 * cancelados, na mesma transação. Devolve null se o evento não existe ou é de outro.
 * A trava no evento segura as compras; se o gateway muda um ingresso no meio do caminho, o UPDATE
 * reavalia a linha, por isso os dois casos ficam em um comando só.
 */
export function cancelEvent(pool: pg.Pool, id: string, organizerId: string): Promise<EventChange | null> {
  return withTransaction(pool, async (client) => {
    const event = await lockOwnedEvent(client, id, organizerId);
    if (!event) return null;
    if (event.status !== 'published') return { ok: false, error: 'Só um evento publicado pode ser cancelado.' };
    await client.query(`UPDATE events SET status = 'cancelled' WHERE id = $1`, [id]);
    await client.query(
      `UPDATE tickets
       SET status = CASE status WHEN 'confirmed' THEN 'refunded' WHEN 'pending' THEN 'cancelled' END
       WHERE event_id = $1 AND status IN ('confirmed', 'pending')`,
      [id],
    );
    return { ok: true };
  });
}
