import type pg from 'pg';
import { type Db, withTransaction } from '../db/pool.ts';
import { newId } from '../ids.ts';
import { occupiedSeats } from '../tickets/seats.ts';
import type { EventInput } from './input.ts';

export type EventStatus = 'draft' | 'published' | 'cancelled';
export type CatracaEvent = {
  id: string;
  organizerId: string;
  name: string;
  startsAt: Date;
  venue: string;
  capacity: number;
  priceCents: number;
  status: EventStatus;
};

export const eventColumns = `e.id, e.organizer_id AS "organizerId", e.name, e.starts_at AS "startsAt", e.venue,
  e.capacity, e.price_cents AS "priceCents", e.status`;

/** Definição única de evento à venda (R02). */
export const onSale = `e.status = 'published'`;

export type EventChange = { ok: true } | { ok: false; error: string };

export async function createEvent(db: Db, organizerId: string, input: EventInput): Promise<string> {
  const id = newId('evt');
  await db.query(
    `INSERT INTO events (id, organizer_id, name, starts_at, venue, capacity, price_cents)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, organizerId, input.name, input.startsAt, input.venue, input.capacity, input.priceCents],
  );
  return id;
}

export async function listOwnedEvents(db: Db, organizerId: string): Promise<CatracaEvent[]> {
  const result = await db.query<CatracaEvent>(
    `SELECT ${eventColumns} FROM events e WHERE e.organizer_id = $1 ORDER BY e.starts_at, e.id`,
    [organizerId],
  );
  return result.rows;
}

export async function findOwnedEvent(db: Db, id: string, organizerId: string): Promise<CatracaEvent | null> {
  const result = await db.query<CatracaEvent>(
    `SELECT ${eventColumns} FROM events e WHERE e.id = $1 AND e.organizer_id = $2`,
    [id, organizerId],
  );
  return result.rows[0] ?? null;
}

export async function listOnSaleEvents(db: Db): Promise<CatracaEvent[]> {
  const result = await db.query<CatracaEvent>(
    `SELECT ${eventColumns} FROM events e WHERE ${onSale} ORDER BY e.starts_at, e.id`,
  );
  return result.rows;
}

export async function findOnSaleEvent(db: Db, id: string): Promise<CatracaEvent | null> {
  const result = await db.query<CatracaEvent>(`SELECT ${eventColumns} FROM events e WHERE e.id = $1 AND ${onSale}`, [id]);
  return result.rows[0] ?? null;
}

/** Trava a linha do evento até o fim da transação. */
export async function lockEvent(client: pg.PoolClient, id: string): Promise<CatracaEvent | null> {
  const result = await client.query<CatracaEvent>(`SELECT ${eventColumns} FROM events e WHERE e.id = $1 FOR UPDATE`, [id]);
  return result.rows[0] ?? null;
}

export async function lockOwnedEvent(client: pg.PoolClient, id: string, organizerId: string): Promise<CatracaEvent | null> {
  const result = await client.query<CatracaEvent>(
    `SELECT ${eventColumns} FROM events e WHERE e.id = $1 AND e.organizer_id = $2 FOR UPDATE`,
    [id, organizerId],
  );
  return result.rows[0] ?? null;
}

/** Edita o evento do organizador. Devolve null se o evento não existe ou é de outro. */
export function updateEvent(
  pool: pg.Pool,
  id: string,
  organizerId: string,
  input: EventInput,
): Promise<EventChange | null> {
  return withTransaction(pool, async (client) => {
    const event = await lockOwnedEvent(client, id, organizerId);
    if (!event) return null;
    if (event.status === 'cancelled') return { ok: false, error: 'Evento cancelado não pode ser editado.' };
    const occupied = await occupiedSeats(client, id);
    if (input.capacity < occupied) {
      return { ok: false, error: `A lotação não pode ficar menor que as vagas ocupadas (${occupied}).` };
    }
    await client.query(
      `UPDATE events SET name = $2, starts_at = $3, venue = $4, capacity = $5, price_cents = $6 WHERE id = $1`,
      [id, input.name, input.startsAt, input.venue, input.capacity, input.priceCents],
    );
    return { ok: true };
  });
}

export function publishEvent(pool: pg.Pool, id: string, organizerId: string): Promise<EventChange | null> {
  return withTransaction(pool, async (client) => {
    const event = await lockOwnedEvent(client, id, organizerId);
    if (!event) return null;
    if (event.status !== 'draft') return { ok: false, error: 'Só um rascunho pode ser publicado.' };
    await client.query(`UPDATE events SET status = 'published' WHERE id = $1`, [id]);
    return { ok: true };
  });
}
