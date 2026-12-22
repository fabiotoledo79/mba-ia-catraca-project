import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requireRole, setFlash, takeFlash } from '../auth/sessions.ts';
import { checkIn } from '../checkin/service.ts';
import { type Dashboard, loadDashboard } from '../dashboard/service.ts';
import { field, type FormBody } from '../web/form.ts';
import { formatDate, formatMoney, toLocalInput } from '../web/format.ts';
import { html, page, sendHtml } from '../web/html.ts';
import { cancelEvent } from './cancellation.ts';
import { parseEventForm } from './input.ts';
import {
  type CatracaEvent,
  createEvent,
  type EventChange,
  type EventStatus,
  findOwnedEvent,
  listOwnedEvents,
  publishEvent,
  updateEvent,
} from './service.ts';

type EventParams = { Params: { id: string }; Body: FormBody };

const statusLabels: Record<EventStatus, string> = { draft: 'rascunho', published: 'publicado', cancelled: 'cancelado' };

export const managePath = (id: string) => `/organizador/eventos/${id}`;

type FormValues = { name: string; startsAt: string; venue: string; capacity: string; price: string };

function eventFields(values: FormValues) {
  return html`<label>Nome <input name="name" value="${values.name}" required></label>
<label>Data e hora de início <input name="startsAt" type="datetime-local" value="${values.startsAt}" required></label>
<label>Local <input name="venue" value="${values.venue}" required></label>
<label>Lotação <input name="capacity" type="number" min="1" step="1" value="${values.capacity}" required></label>
<label>Preço (R$) <input name="price" inputmode="decimal" value="${values.price}" required></label>`;
}

function valuesOf(body: FormBody): FormValues {
  return {
    name: field(body, 'name'),
    startsAt: field(body, 'startsAt'),
    venue: field(body, 'venue'),
    capacity: field(body, 'capacity'),
    price: field(body, 'price'),
  };
}

function detailsSection(event: CatracaEvent) {
  return html`<section>
<h2>Dados do evento</h2>
<dl>
<dt>Situação</dt><dd>${statusLabels[event.status]}</dd>
<dt>Início</dt><dd>${formatDate(event.startsAt)}</dd>
<dt>Local</dt><dd>${event.venue}</dd>
<dt>Lotação</dt><dd>${event.capacity}</dd>
<dt>Preço</dt><dd>${formatMoney(event.priceCents)}</dd>
</dl>
${
  event.status === 'draft' &&
  html`<form method="post" action="${managePath(event.id)}/publicar"><button>Publicar evento</button></form>`
}
${
  event.status === 'published' &&
  html`<form method="post" action="${managePath(event.id)}/cancelar"><button>Cancelar evento</button> Não pode ser desfeito.</form>`
}
</section>`;
}

function editSection(event: CatracaEvent) {
  if (event.status === 'cancelled') return html``;
  return html`<section>
<h2>Editar evento</h2>
<form class="stack" method="post" action="${managePath(event.id)}/editar">
${eventFields({
  name: event.name,
  startsAt: toLocalInput(event.startsAt),
  venue: event.venue,
  capacity: String(event.capacity),
  price: formatMoney(event.priceCents).replace('R$ ', ''),
})}
<button>Salvar alterações</button>
</form>
</section>`;
}

function checkInSection(event: CatracaEvent) {
  if (event.status === 'draft') return html``;
  return html`<section>
<h2>Check-in</h2>
<form class="stack" method="post" action="${managePath(event.id)}/checkin">
<label>Código do ingresso <input name="code" autocomplete="off" required></label>
<button>Fazer check-in</button>
</form>
</section>`;
}

function dashboardSection(dashboard: Dashboard) {
  return html`<section>
<h2>Painel</h2>
<dl>
<dt>Confirmados</dt><dd>${dashboard.confirmed}</dd>
<dt>Pendentes</dt><dd>${dashboard.pending}</dd>
<dt>Check-ins</dt><dd>${dashboard.checkIns}</dd>
<dt>Vagas disponíveis</dt><dd>${dashboard.availableSeats}</dd>
<dt>Receita</dt><dd>${formatMoney(dashboard.revenueCents)}</dd>
<dt>Estornados</dt><dd>${dashboard.refunded}</dd>
</dl>
</section>`;
}

/** Página de gestão (R04): cada feature acrescenta aqui a sua seção. */
async function renderManagePage(request: FastifyRequest, reply: FastifyReply, event: CatracaEvent) {
  const dashboard = await loadDashboard(request.server.pool, event);
  const sections = [detailsSection(event), dashboardSection(dashboard), checkInSection(event), editSection(event)];
  return sendHtml(
    reply,
    page({ title: event.name, user: request.user, flash: await takeFlash(request), body: html`${sections}` }),
  );
}

function sendEventNotFound(request: FastifyRequest, reply: FastifyReply) {
  return sendHtml(
    reply.code(404),
    page({ title: 'Evento não encontrado', user: request.user, body: html`<p>Este evento não existe na sua área.</p>` }),
  );
}

/** Volta à página de gestão com o resultado da ação; evento de outro organizador é 404. */
async function finishAction(
  request: FastifyRequest<EventParams>,
  reply: FastifyReply,
  result: EventChange | null,
  success: string,
) {
  if (!result) return sendEventNotFound(request, reply);
  await setFlash(request, result.ok ? { kind: 'ok', text: success } : { kind: 'error', text: result.error });
  return reply.redirect(managePath(request.params.id), 303);
}

export function registerOrganizerRoutes(app: FastifyInstance): void {
  const guard = { preHandler: requireRole('organizer') };

  app.get('/organizador/eventos', guard, async (request, reply) => {
    const events = await listOwnedEvents(app.pool, request.user!.id);
    const body = html`<p><a href="/organizador/eventos/novo">Criar evento</a></p>
${
  events.length === 0
    ? html`<p>Nenhum evento criado.</p>`
    : html`<table>
<thead><tr><th>Evento</th><th>Início</th><th>Situação</th></tr></thead>
<tbody>${events.map(
        (event) => html`<tr>
<td><a href="${managePath(event.id)}">${event.name}</a></td>
<td>${formatDate(event.startsAt)}</td>
<td>${statusLabels[event.status]}</td>
</tr>`,
      )}</tbody>
</table>`
}`;
    return sendHtml(reply, page({ title: 'Meus eventos', user: request.user, flash: await takeFlash(request), body }));
  });

  const newEventPage = (request: FastifyRequest, values: FormValues, error?: string) =>
    page({
      title: 'Criar evento',
      user: request.user,
      flash: error ? { kind: 'error', text: error } : null,
      body: html`<form class="stack" method="post" action="/organizador/eventos/novo">
${eventFields(values)}
<button>Criar evento</button>
</form>`,
    });

  app.get('/organizador/eventos/novo', guard, (request, reply) =>
    sendHtml(reply, newEventPage(request, valuesOf(undefined))),
  );

  app.post<{ Body: FormBody }>('/organizador/eventos/novo', guard, async (request, reply) => {
    const parsed = parseEventForm(request.body);
    if ('error' in parsed) {
      return sendHtml(reply.code(422), newEventPage(request, valuesOf(request.body), parsed.error));
    }
    const id = await createEvent(app.pool, request.user!.id, parsed.input);
    await setFlash(request, { kind: 'ok', text: 'Evento criado como rascunho.' });
    return reply.redirect(managePath(id), 303);
  });

  app.get<EventParams>('/organizador/eventos/:id', guard, async (request, reply) => {
    const event = await findOwnedEvent(app.pool, request.params.id, request.user!.id);
    return event ? renderManagePage(request, reply, event) : sendEventNotFound(request, reply);
  });

  app.post<EventParams>('/organizador/eventos/:id/editar', guard, async (request, reply) => {
    const parsed = parseEventForm(request.body);
    const owned = await findOwnedEvent(app.pool, request.params.id, request.user!.id);
    if (!owned) return sendEventNotFound(request, reply);
    const result =
      'error' in parsed
        ? { ok: false as const, error: parsed.error }
        : await updateEvent(app.pool, owned.id, request.user!.id, parsed.input);
    return finishAction(request, reply, result, 'Alterações salvas.');
  });

  app.post<EventParams>('/organizador/eventos/:id/publicar', guard, async (request, reply) =>
    finishAction(
      request,
      reply,
      await publishEvent(app.pool, request.params.id, request.user!.id),
      'Evento publicado.',
    ),
  );

  app.post<EventParams>('/organizador/eventos/:id/cancelar', guard, async (request, reply) =>
    finishAction(request, reply, await cancelEvent(app.pool, request.params.id, request.user!.id), 'Evento cancelado.'),
  );

  app.post<EventParams>('/organizador/eventos/:id/checkin', guard, async (request, reply) => {
    const { id } = request.params;
    const result = await checkIn(app.pool, id, request.user!.id, field(request.body, 'code'));
    if (!result) return sendEventNotFound(request, reply);
    await setFlash(request, { kind: result.admitted ? 'ok' : 'error', text: result.message });
    return reply.redirect(managePath(id), 303);
  });
}
