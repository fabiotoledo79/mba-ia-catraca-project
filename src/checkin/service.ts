import type pg from 'pg';
import { withTransaction } from '../db/pool.ts';
import { lockOwnedEvent } from '../events/service.ts';

export type CheckInResult = { admitted: boolean; message: string };

const denied = (message: string): CheckInResult => ({ admitted: false, message });

/**
 * Check-in pelo código (R10): vale a primeira situação verdadeira, na ordem.
 * A trava no evento põe em fila os envios do mesmo código e o cancelamento.
 * Devolve null se o evento não existe ou é de outro organizador.
 */
export function checkIn(
  pool: pg.Pool,
  eventId: string,
  organizerId: string,
  code: string,
): Promise<CheckInResult | null> {
  return withTransaction(pool, async (client) => {
    const event = await lockOwnedEvent(client, eventId, organizerId);
    if (!event) return null;
    const result = await client.query<{ id: string; status: string; checkedIn: boolean }>(
      `SELECT id, status, checked_in_at IS NOT NULL AS "checkedIn"
       FROM tickets WHERE code = $1 AND event_id = $2 FOR UPDATE`,
      [code.toUpperCase(), eventId],
    );
    const ticket = result.rows[0];
    if (!ticket) return denied('Ingresso inválido para este evento');
    if (event.status === 'cancelled') return denied('Evento cancelado');
    if (ticket.status !== 'confirmed') return denied('Ingresso não confirmado');
    if (ticket.checkedIn) return denied('Ingresso já utilizado');
    await client.query('UPDATE tickets SET checked_in_at = now() WHERE id = $1', [ticket.id]);
    return { admitted: true, message: 'Entrada liberada' };
  });
}
