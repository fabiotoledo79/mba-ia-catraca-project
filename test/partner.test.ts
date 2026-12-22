import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { config } from '../src/config.ts';
import { type Browser, createEvent, createTestApp, eventForm, signIn, type TestApp } from './helpers.ts';

let t: TestApp;
let a: Browser;
before(async () => {
  t = await createTestApp();
  a = await signIn(t.app, 'a');
});
after(() => t.close());

const headers = { 'x-api-key': config.partnerApiKey };
const get = (path: string) => t.app.inject({ url: `/api/partner${path}`, headers });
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
