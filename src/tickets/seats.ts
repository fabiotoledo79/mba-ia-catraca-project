import type { Db } from '../db/pool.ts';

/** Vagas ocupadas de cada evento: pendentes mais confirmados (R05). Definição única. */
export async function occupiedByEvent(db: Db, eventIds: string[]): Promise<Map<string, number>> {
  const result = await db.query<{ eventId: string; occupied: number }>(
    `SELECT event_id AS "eventId", count(*)::int AS occupied
     FROM tickets
     WHERE event_id = ANY($1) AND status IN ('pending', 'confirmed')
     GROUP BY event_id`,
    [eventIds],
  );
  return new Map(result.rows.map((row) => [row.eventId, row.occupied]));
}

export async function occupiedSeats(db: Db, eventId: string): Promise<number> {
  return (await occupiedByEvent(db, [eventId])).get(eventId) ?? 0;
}

/** Vagas disponíveis (R05): zero em evento cancelado. */
export function availableSeats(event: { capacity: number; status: string }, occupied: number): number {
  return event.status === 'cancelled' ? 0 : event.capacity - occupied;
}
