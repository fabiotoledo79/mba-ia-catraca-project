import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../config.ts';
import { listOnSaleEvents } from '../events/service.ts';
import { availableSeats, occupiedByEvent } from '../tickets/seats.ts';
import { toIsoLocal } from '../web/format.ts';

const digest = (text: string) => createHash('sha256').update(text).digest();
const expectedKey = digest(config.partnerApiKey);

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

  const pending = (_request: FastifyRequest, reply: FastifyReply) => reply.code(501).send({ error: 'not_implemented' });
  app.post('/events/:eventId/purchases', pending);
  app.get('/tickets/:ticketId', pending);
}
