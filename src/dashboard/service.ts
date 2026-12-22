import type { Db } from '../db/pool.ts';
import { availableSeats } from '../tickets/seats.ts';

export type Dashboard = {
  confirmed: number;
  pending: number;
  checkIns: number;
  availableSeats: number;
  revenueCents: number;
  refunded: number;
};

/** Números do evento (R12), de todos os canais, calculados em uma única leitura dos ingressos. */
export async function loadDashboard(
  db: Db,
  event: { id: string; capacity: number; status: string },
): Promise<Dashboard> {
  const result = await db.query<Omit<Dashboard, 'availableSeats' | 'revenueCents'> & { revenueCents: string }>(
    `SELECT count(*) FILTER (WHERE status = 'confirmed')::int AS confirmed,
            count(*) FILTER (WHERE status = 'pending')::int AS pending,
            count(*) FILTER (WHERE status = 'confirmed' AND checked_in_at IS NOT NULL)::int AS "checkIns",
            coalesce(sum(price_cents) FILTER (WHERE status = 'confirmed'), 0) AS "revenueCents",
            count(*) FILTER (WHERE status = 'refunded')::int AS refunded
     FROM tickets WHERE event_id = $1`,
    [event.id],
  );
  const row = result.rows[0];
  return {
    ...row,
    revenueCents: Number(row.revenueCents),
    availableSeats: availableSeats(event, row.pending + row.confirmed),
  };
}
