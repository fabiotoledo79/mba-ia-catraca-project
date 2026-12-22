import type { FastifyInstance } from 'fastify';
import { requireRole, setFlash, takeFlash } from '../auth/sessions.ts';
import { field, type FormBody } from '../web/form.ts';
import { formatDate } from '../web/format.ts';
import { html, page, sendHtml } from '../web/html.ts';
import { isValidCardNumber } from './gateway.ts';
import { listParticipantTickets, purchaseTicket, ticketStatusLabels } from './service.ts';

const purchaseErrors = {
  event_not_available: 'Este evento não aceita compras.',
  sold_out: 'Ingressos esgotados',
};

export function registerTicketRoutes(app: FastifyInstance): void {
  const guard = { preHandler: requireRole('participant') };

  app.post<{ Params: { id: string }; Body: FormBody }>('/eventos/:id/comprar', guard, async (request, reply) => {
    const eventId = request.params.id;
    const backWithError = async (text: string) => {
      await setFlash(request, { kind: 'error', text });
      return reply.redirect(`/eventos/${encodeURIComponent(eventId)}`, 303);
    };

    const cardNumber = field(request.body, 'cardNumber');
    if (!isValidCardNumber(cardNumber)) return backWithError('O número do cartão precisa ter 16 dígitos.');
    const user = request.user!;
    const result = await purchaseTicket(app.pool, {
      eventId,
      buyerEmail: user.email,
      participantId: user.id,
      channel: 'web',
      cardNumber,
    });
    if (!result.ok) return backWithError(purchaseErrors[result.error]);
    await setFlash(request, { kind: 'ok', text: 'Compra recebida. Recarregue a página para ver a resposta do pagamento.' });
    return reply.redirect('/meus-ingressos', 303);
  });

  app.get('/meus-ingressos', guard, async (request, reply) => {
    const tickets = await listParticipantTickets(app.pool, request.user!.id);
    const body =
      tickets.length === 0
        ? html`<p>Você ainda não comprou ingressos.</p>`
        : html`<table>
<thead><tr><th>Evento</th><th>Início</th><th>Status</th><th>Código</th></tr></thead>
<tbody>${tickets.map(
            (ticket) => html`<tr>
<td>${ticket.eventName}</td>
<td>${formatDate(ticket.startsAt)}</td>
<td>${ticketStatusLabels[ticket.status]}</td>
<td><code>${ticket.code}</code></td>
</tr>`,
          )}</tbody>
</table>`;
    return sendHtml(reply, page({ title: 'Meus ingressos', user: request.user, flash: await takeFlash(request), body }));
  });
}
