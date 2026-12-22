import type { FastifyInstance } from 'fastify';
import { takeFlash } from '../auth/sessions.ts';
import { formatDate, formatMoney } from '../web/format.ts';
import { html, page, sendHtml } from '../web/html.ts';
import { findOnSaleEvent, listOnSaleEvents } from './service.ts';

export function registerShowcaseRoutes(app: FastifyInstance): void {
  app.get('/', async (request, reply) => {
    const events = await listOnSaleEvents(app.pool);
    const body =
      events.length === 0
        ? html`<p>Nenhum evento à venda.</p>`
        : html`<table>
<thead><tr><th>Evento</th><th>Início</th><th>Local</th><th>Preço</th></tr></thead>
<tbody>${events.map(
            (event) => html`<tr>
<td><a href="/eventos/${event.id}">${event.name}</a></td>
<td>${formatDate(event.startsAt)}</td>
<td>${event.venue}</td>
<td>${formatMoney(event.priceCents)}</td>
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
    const body = html`<dl>
<dt>Início</dt><dd>${formatDate(event.startsAt)}</dd>
<dt>Local</dt><dd>${event.venue}</dd>
<dt>Preço</dt><dd>${formatMoney(event.priceCents)}</dd>
</dl>`;
    return sendHtml(reply, page({ title: event.name, user: request.user, flash, body }));
  });
}
