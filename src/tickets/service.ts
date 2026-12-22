import { randomInt } from 'node:crypto';
import type pg from 'pg';
import { type Db, withTransaction } from '../db/pool.ts';
import { lockEvent } from '../events/service.ts';
import { newId } from '../ids.ts';
import { requestCharge } from './gateway.ts';
import { availableSeats, occupiedSeats } from './seats.ts';

export type TicketStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'refunded';
export type Ticket = { id: string; eventId: string; code: string; status: TicketStatus; checkedIn: boolean };

export const ticketStatusLabels: Record<TicketStatus, string> = {
  pending: 'pendente',
  confirmed: 'confirmado',
  declined: 'recusado',
  cancelled: 'cancelado',
  refunded: 'estornado',
};

export type Purchase = {
  eventId: string;
  buyerEmail: string;
  participantId: string | null;
  channel: 'web' | 'api';
  /** Já validado por isValidCardNumber. */
  cardNumber: string;
};

export type PurchaseResult =
  | { ok: true; ticket: Ticket }
  | { ok: false; error: 'event_not_available' | 'sold_out' };

const ticketColumns = `id, event_id AS "eventId", code, status, checked_in_at IS NOT NULL AS "checkedIn"`;
const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newCode(): string {
  return Array.from({ length: 8 }, () => codeAlphabet[randomInt(codeAlphabet.length)]).join('');
}

/**
 * Compra de um ingresso, igual para todos os canais (R06).
 * A trava na linha do evento põe as compras dele em fila: a contagem de vagas, feita depois
 * da trava, já enxerga a compra anterior, e a lotação nunca é ultrapassada (R07).
 */
export function purchaseTicket(pool: pg.Pool, purchase: Purchase): Promise<PurchaseResult> {
  return withTransaction(pool, async (client): Promise<PurchaseResult> => {
    const event = await lockEvent(client, purchase.eventId);
    if (event?.status !== 'published') return { ok: false, error: 'event_not_available' };
    if (availableSeats(event, await occupiedSeats(client, event.id)) < 1) return { ok: false, error: 'sold_out' };

    let ticket: Ticket | undefined;
    while (!ticket) {
      const result = await client.query<Ticket>(
        `INSERT INTO tickets (id, event_id, participant_id, buyer_email, channel, code, price_cents)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (code) DO NOTHING
         RETURNING ${ticketColumns}`,
        [
          newId('tkt'),
          event.id,
          purchase.participantId,
          purchase.buyerEmail,
          purchase.channel,
          newCode(),
          event.priceCents,
        ],
      );
      ticket = result.rows[0];
    }
    await requestCharge(client, ticket.id, purchase.cardNumber);
    return { ok: true, ticket };
  });
}

export async function findTicket(db: Db, id: string): Promise<Ticket | null> {
  const result = await db.query<Ticket>(`SELECT ${ticketColumns} FROM tickets WHERE id = $1`, [id]);
  return result.rows[0] ?? null;
}

export type OwnTicket = { eventName: string; startsAt: Date; status: TicketStatus; code: string };

export async function listParticipantTickets(db: Db, participantId: string): Promise<OwnTicket[]> {
  const result = await db.query<OwnTicket>(
    `SELECT e.name AS "eventName", e.starts_at AS "startsAt", t.status, t.code
     FROM tickets t JOIN events e ON e.id = t.event_id
     WHERE t.participant_id = $1
     ORDER BY t.created_at DESC, t.id`,
    [participantId],
  );
  return result.rows;
}
