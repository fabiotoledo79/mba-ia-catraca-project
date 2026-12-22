import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { config } from '../src/config.ts';
import { settleDueCharges } from '../src/tickets/gateway.ts';
import { type Browser, createEvent, createTestApp, eventForm, signIn, type TestApp } from './helpers.ts';

let t: TestApp;
let a: Browser;
let participant: Browser;
before(async () => {
  t = await createTestApp();
  a = await signIn(t.app, 'a');
  participant = await signIn(t.app, 'participant');
});
after(() => t.close());

const headers = { 'x-api-key': config.partnerApiKey };
const get = (path: string) => t.app.inject({ url: `/api/partner${path}`, headers });
const valid = { buyerEmail: 'comprador@example.com', cardNumber: '4000000000000001' };
const buyRaw = (eventId: string, payload?: string, contentType = 'application/json') =>
  t.app.inject({
    method: 'POST',
    url: `/api/partner/events/${eventId}/purchases`,
    headers: { ...headers, ...(payload !== undefined && { 'content-type': contentType }) },
    payload,
  });
const buy = (eventId: string, body: unknown = valid) => buyRaw(eventId, JSON.stringify(body));
const ticketCount = async (id: string) =>
  (await t.pool.query('SELECT count(*)::int AS n FROM tickets WHERE event_id = $1', [id])).rows[0].n;
const listed = async (id: string) =>
  (await get('/events')).json<{ id: string }[]>().find((event) => event.id === id);

test('sem chave ou com chave errada, as três rotas respondem 401 antes de ler o corpo (CA-F04-2)', async () => {
  const wrongKeys = [{}, { 'x-api-key': '' }, { 'x-api-key': 'errada' }, { 'x-api-key': `${config.partnerApiKey}x` }];
  for (const headers of wrongKeys) {
    for (const response of [
      await t.app.inject({ url: '/api/partner/events', headers }),
      await t.app.inject({ url: '/api/partner/tickets/tkt_nada', headers }),
      await t.app.inject({
        method: 'POST',
        url: '/api/partner/events/evt_nada/purchases',
        headers: { ...headers, 'content-type': 'application/json' },
        payload: '{"quebrado',
      }),
    ]) {
      assert.equal(response.statusCode, 401);
      assert.deepEqual(response.json(), { error: 'unauthorized' });
    }
  }
});

test('listagem traz só eventos publicados, com os campos do contrato, e reflete a edição (CA-F04-1, CX06)', async () => {
  const id = await createEvent(a, {}, false);
  assert.equal(await listed(id), undefined);

  await a.post(`/organizador/eventos/${id}/publicar`);
  assert.equal((await get('/events')).statusCode, 200);
  const expected = {
    id, name: 'Jazz no Porão', startsAt: '2099-12-05T21:00:00-03:00', priceCents: 10000, availableSeats: 2,
  };
  assert.deepEqual(await listed(id), expected);

  await a.post(`/organizador/eventos/${id}/editar`, { ...eventForm, price: '150,00', capacity: '7' });
  assert.deepEqual(await listed(id), { ...expected, priceCents: 15000, availableSeats: 7 });
});

test('compra responde 202 com o ingresso pendente e ocupa a vaga (CA-F04-1)', async () => {
  const id = await createEvent(a);
  const response = await buy(id);
  assert.equal(response.statusCode, 202);
  const { ticketId, code, ...rest } = response.json();
  assert.deepEqual(rest, { status: 'pending' });
  const { rows } = await t.pool.query('SELECT * FROM tickets WHERE id = $1', [ticketId]);
  assert.equal(rows[0].code, code);
  assert.equal(rows[0].channel, 'api');
  assert.equal(rows[0].participant_id, null);
  assert.equal(rows[0].buyer_email, valid.buyerEmail);
  assert.equal(rows[0].price_cents, 10000);
  assert.deepEqual(await listed(id), { ...(await listed(id)), availableSeats: 1 });
});

test('corpo inválido responde 422, antes de olhar o evento (CA-F04-3)', async () => {
  const id = await createEvent(a, { capacity: '1' });
  const soldOut = await createEvent(a, { capacity: '1' });
  await buy(soldOut);
  for (const eventId of [id, soldOut, 'evt_nada']) {
    for (const response of [
      await buy(eventId, { ...valid, cardNumber: '123' }),
      await buy(eventId, { ...valid, cardNumber: 4000000000000001 }),
      await buy(eventId, { buyerEmail: valid.buyerEmail }),
      await buy(eventId, { cardNumber: valid.cardNumber }),
      await buy(eventId, { ...valid, buyerEmail: 'sem-arroba' }),
      await buy(eventId, { ...valid, buyerEmail: 1 }),
      await buy(eventId, {}),
      await buy(eventId, null),
      await buy(eventId, [valid]),
      await buyRaw(eventId, '{"buyerEmail":'),
      await buyRaw(eventId, ''),
      await buyRaw(eventId),
      await buyRaw(eventId, JSON.stringify(valid), 'text/plain'),
      await buyRaw(eventId, new URLSearchParams(valid).toString(), 'application/x-www-form-urlencoded'),
    ]) {
      assert.equal(response.statusCode, 422, response.body);
      assert.deepEqual(response.json(), { error: 'invalid_request' });
    }
  }
  assert.equal(await ticketCount(id), 0);
});

test('evento fora de venda responde 404 e lotado responde 409 (CA-F04-3, CX06)', async () => {
  const draft = await createEvent(a, {}, false);
  for (const eventId of [draft, 'evt_nada']) {
    const response = await buy(eventId);
    assert.equal(response.statusCode, 404);
    assert.deepEqual(response.json(), { error: 'event_not_available' });
  }
  const id = await createEvent(a, { capacity: '1' });
  await buy(id);
  const response = await buy(id);
  assert.equal(response.statusCode, 409);
  assert.deepEqual(response.json(), { error: 'sold_out' });
  assert.equal(await ticketCount(id), 1);
});

test('consulta devolve o ingresso com o status do gateway (CA-F04-1, CA-F04-3)', async () => {
  const id = await createEvent(a);
  const { ticketId, code } = (await buy(id)).json();
  const response = await get(`/tickets/${ticketId}`);
  assert.equal(response.statusCode, 200);
  const expected = { ticketId, code, eventId: id, status: 'pending', checkedIn: false };
  assert.deepEqual(response.json(), expected);
  await settleDueCharges(t.pool);
  assert.deepEqual((await get(`/tickets/${ticketId}`)).json(), { ...expected, status: 'confirmed' });

  const missing = await get('/tickets/tkt_nada');
  assert.equal(missing.statusCode, 404);
  assert.deepEqual(missing.json(), { error: 'ticket_not_found' });
});

test('30 compras simultâneas com lotação 5 dão 5 respostas 202 e 25 respostas 409, em rodadas repetidas (CA-F04-4)', async () => {
  const address = await t.app.listen({ host: '127.0.0.1', port: 0 });
  for (let round = 0; round < 5; round++) {
    const id = await createEvent(a, { capacity: '5' });
    const statuses = await Promise.all(
      Array.from({ length: 30 }, async () => {
        const response = await fetch(`${address}/api/partner/events/${id}/purchases`, {
          method: 'POST',
          headers: { ...headers, 'content-type': 'application/json' },
          body: JSON.stringify(valid),
        });
        await response.arrayBuffer();
        return response.status;
      }),
    );
    assert.deepEqual(statuses.sort(), [...Array(5).fill(202), ...Array(25).fill(409)]);
    assert.equal(await ticketCount(id), 5);
  }
});

test('vitrine e API disputam as mesmas vagas (CX07)', async () => {
  const soldByApi = await createEvent(a, { capacity: '1' });
  await buy(soldByApi);
  assert.match((await participant.get(`/eventos/${soldByApi}`)).body, /Ingressos esgotados/);

  const soldByWeb = await createEvent(a, { capacity: '1' });
  await participant.post(`/eventos/${soldByWeb}/comprar`, { cardNumber: valid.cardNumber });
  assert.equal((await buy(soldByWeb)).statusCode, 409);
  assert.deepEqual(await listed(soldByWeb), { ...(await listed(soldByWeb)), availableSeats: 0 });
});

test('recusa do gateway libera a vaga vendida pela API (CX07)', async () => {
  const id = await createEvent(a, { capacity: '1' });
  const { ticketId } = (await buy(id, { ...valid, cardNumber: '4000000000000002' })).json();
  await settleDueCharges(t.pool);
  assert.equal((await get(`/tickets/${ticketId}`)).json().status, 'declined');
  assert.deepEqual(await listed(id), { ...(await listed(id)), availableSeats: 1 });
});

test('consulta mostra ingresso comprado na vitrine (CX07)', async () => {
  const id = await createEvent(a);
  await participant.post(`/eventos/${id}/comprar`, { cardNumber: valid.cardNumber });
  await settleDueCharges(t.pool);
  const { rows } = await t.pool.query('SELECT id, code FROM tickets WHERE event_id = $1', [id]);
  assert.deepEqual((await get(`/tickets/${rows[0].id}`)).json(), {
    ticketId: rows[0].id, code: rows[0].code, eventId: id, status: 'confirmed', checkedIn: false,
  });
});
