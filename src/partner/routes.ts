import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../config.ts';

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

  const pending = (_request: FastifyRequest, reply: FastifyReply) => reply.code(501).send({ error: 'not_implemented' });
  app.get('/events', pending);
  app.post('/events/:eventId/purchases', pending);
  app.get('/tickets/:ticketId', pending);
}
