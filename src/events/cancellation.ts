import type pg from 'pg';
import { withTransaction } from '../db/pool.ts';
import { type EventChange, lockOwnedEvent } from './service.ts';

/** Cancela o evento publicado do organizador, sem volta (R11). Devolve null se não existe ou é de outro. */
export function cancelEvent(pool: pg.Pool, id: string, organizerId: string): Promise<EventChange | null> {
  return withTransaction(pool, async (client) => {
    const event = await lockOwnedEvent(client, id, organizerId);
    if (!event) return null;
    if (event.status !== 'published') return { ok: false, error: 'Só um evento publicado pode ser cancelado.' };
    await client.query(`UPDATE events SET status = 'cancelled' WHERE id = $1`, [id]);
    return { ok: true };
  });
}
