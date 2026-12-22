import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { isValidEmail } from '../auth/accounts.ts';
import { config } from '../config.ts';
import { listOnSaleEvents } from '../events/service.ts';
import { isValidCardNumber } from '../tickets/gateway.ts';
import { availableSeats, occupiedByEvent } from '../tickets/seats.ts';
import { findTicket, purchaseTicket } from '../tickets/service.ts';
import { toIsoLocal } from '../web/format.ts';

const digest = (text: string) => createHash('sha256').update(text).digest();
const expectedKey = digest(config.partnerApiKey);
const purchaseErrorStatus = { event_not_available: 404, sold_out: 409 };

async function requireKey(request: FastifyRequest, reply: FastifyReply) {
  const key = request.headers['x-api-key'];
  if (typeof key !== 'string' || !timingSafeEqual(digest(key), expectedKey)) {
    return reply.code(401).send({ error: 'unauthorized' });
  }
}

/** API de parceiros: traduz HTTP para as operações de eventos e ingressos, sem regra de venda própria. */
export async function partnerRoutes(app: FastifyInstance): Promise<void> {
  // Em onRequest, antes da leitura do corpo: 401 vem antes de 422.
  app.addHook('onRequest', requireKey);

  // Formulário do site não é corpo válido aqui: só JSON.
  app.removeContentTypeParser('application/x-www-form-urlencoded');

  // O que o Fastify recusa antes da rota (JSON malformado, tipo de conteúdo errado) também é corpo inválido.
  app.setErrorHandler((error: Error & { statusCode?: number }, _request, reply) => {
    if ((error.statusCode ?? 500) < 500) return reply.code(422).send({ error: 'invalid_request' });
    console.error(error);
    return reply.code(500).send({ error: 'internal_error' });
  });

  app.get('/events', async () => {
    const events = await listOnSaleEvents(app.pool);
    const occupied = await occupiedByEvent(app.pool, events.map((event) => event.id));
    return events.map((event) => ({
      id: event.id,
      name: event.name,
      startsAt: toIsoLocal(event.startsAt),
      priceCents: event.priceCents,
      availableSeats: availableSeats(event, occupied.get(event.id) ?? 0),
    }));
  });

  app.post<{ Params: { eventId: string }; Body: unknown }>('/events/:eventId/purchases', async (request, reply) => {
    const { buyerEmail, cardNumber } = (request.body ?? {}) as Record<string, unknown>;
    if (!isValidEmail(buyerEmail) || !isValidCardNumber(cardNumber)) {
      return reply.code(422).send({ error: 'invalid_request' });
    }
    const result = await purchaseTicket(app.pool, {
      eventId: request.params.eventId,
      buyerEmail,
      participantId: null,
      channel: 'api',
      cardNumber,
    });
    if (!result.ok) return reply.code(purchaseErrorStatus[result.error]).send({ error: result.error });
    const { id, code, status } = result.ticket;
    return reply.code(202).send({ ticketId: id, code, status });
  });

  app.get<{ Params: { ticketId: string } }>('/tickets/:ticketId', async (request, reply) => {
    const ticket = await findTicket(app.pool, request.params.ticketId);
    if (!ticket) return reply.code(404).send({ error: 'ticket_not_found' });
    const { id, code, eventId, status, checkedIn } = ticket;
    return { ticketId: id, code, eventId, status, checkedIn };
  });
}
