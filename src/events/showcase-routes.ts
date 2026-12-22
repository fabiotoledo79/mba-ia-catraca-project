import type { FastifyInstance } from 'fastify';
import type { User } from '../auth/accounts.ts';
import { takeFlash } from '../auth/sessions.ts';
import { availableSeats, occupiedByEvent, occupiedSeats } from '../tickets/seats.ts';
import { formatDate, formatMoney } from '../web/format.ts';
import { html, page, sendHtml } from '../web/html.ts';
import { findOnSaleEvent, listOnSaleEvents } from './service.ts';

function purchaseBlock(eventId: string, seats: number, user: User | null) {
  if (seats === 0) return html`<p><strong>Ingressos esgotados</strong></p>`;
  if (!user) return html`<p><a href="/entrar">Entre</a> ou <a href="/cadastro">crie uma conta</a> para comprar.</p>`;
  if (user.role !== 'participant') return html``;
  return html`<form class="stack" method="post" action="/eventos/${eventId}/comprar">
<label>Número do cartão <input name="cardNumber" inputmode="numeric" autocomplete="off" required></label>
<button>Comprar ingresso</button>
</form>`;
}

export function registerShowcaseRoutes(app: FastifyInstance): void {
  app.get('/', async (request, reply) => {
    const events = await listOnSaleEvents(app.pool);
    const occupied = await occupiedByEvent(app.pool, events.map((event) => event.id));
    const body =
      events.length === 0
        ? html`<p>Nenhum evento à venda.</p>`
        : html`<table>
<thead><tr><th>Evento</th><th>Início</th><th>Local</th><th>Preço</th><th>Vagas</th></tr></thead>
<tbody>${events.map(
            (event) => html`<tr>
<td><a href="/eventos/${event.id}">${event.name}</a></td>
<td>${formatDate(event.startsAt)}</td>
<td>${event.venue}</td>
<td>${formatMoney(event.priceCents)}</td>
<td>${availableSeats(event, occupied.get(event.id) ?? 0) || 'Ingressos esgotados'}</td>
</tr>`,
          )}</tbody>
</table>`;
    return sendHtml(reply, page({ title: 'Eventos', user: request.user, flash: await takeFlash(request), body }));
  });

  app.get<{ Params: { id: string } }>('/eventos/:id', async (request, reply) => {
    const event = await findOnSaleEvent(app.pool, request.params.id);
    const flash = await takeFlash(request);
    if (!event) {
      return sendHtml(
        reply.code(404),
        page({ title: 'Evento não disponível', user: request.user, flash, body: html`<p>Este evento não está à venda.</p>` }),
      );
    }
    const seats = availableSeats(event, await occupiedSeats(app.pool, event.id));
    const body = html`<dl>
<dt>Início</dt><dd>${formatDate(event.startsAt)}</dd>
<dt>Local</dt><dd>${event.venue}</dd>
<dt>Preço</dt><dd>${formatMoney(event.priceCents)}</dd>
<dt>Vagas disponíveis</dt><dd>${seats}</dd>
</dl>
${purchaseBlock(event.id, seats, request.user)}`;
    return sendHtml(reply, page({ title: event.name, user: request.user, flash, body }));
  });
}
