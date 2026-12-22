import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { config } from '../src/config.ts';
import { settleDueCharges } from '../src/tickets/gateway.ts';
import { Browser, createEvent, createTestApp, eventForm, signIn, type TestApp } from './helpers.ts';

let t: TestApp;
let a: Browser;
let participant: Browser;
before(async () => {
  t = await createTestApp();
  a = await signIn(t.app, 'a');
  participant = await signIn(t.app, 'participant');
});
after(() => t.close());

const manage = (id: string) => `/organizador/eventos/${id}`;
const labels = ['Confirmados', 'Pendentes', 'Check-ins', 'Vagas disponíveis', 'Receita', 'Estornados'];

async function assertDashboard(id: string, expected: string[]) {
  const { body } = await a.get(manage(id));
  assert.deepEqual(labels.map((label) => body.match(new RegExp(`<dt>${label}</dt><dd>([^<]*)`))?.[1]), expected);
}
const buyOnWeb = (id: string, ending: string) =>
  participant.post(`/eventos/${id}/comprar`, { cardNumber: `400000000000${ending}` });
const buyOnApi = async (id: string, ending: string) =>
  (
    await t.app.inject({
      method: 'POST',
      url: `/api/partner/events/${id}/purchases`,
      headers: { 'x-api-key': config.partnerApiKey },
      payload: { buyerEmail: 'x@example.com', cardNumber: `400000000000${ending}` },
    })
  ).json<{ code: string }>();

test('painel acompanha vitrine, API, edição, check-in e cancelamento (CX15 a CX19, R12)', async () => {
  const id = await createEvent(a, { capacity: '3' });
  await assertDashboard(id, ['0', '0', '0', '3', 'R$ 0,00', '0']);

  const page = await buyOnWeb(id, '0001');
  const code = page.body.match(/<code>(\w+)/)![1];
  await assertDashboard(id, ['0', '1', '0', '2', 'R$ 0,00', '0']);
  await settleDueCharges(t.pool);
  await assertDashboard(id, ['1', '0', '0', '2', 'R$ 100,00', '0']);

  await buyOnWeb(id, '0002');
  await settleDueCharges(t.pool);
  await assertDashboard(id, ['1', '0', '0', '2', 'R$ 100,00', '0']);

  await a.post(`${manage(id)}/editar`, { ...eventForm, capacity: '4', price: '150,00' });
  await assertDashboard(id, ['1', '0', '0', '3', 'R$ 100,00', '0']);
  await buyOnApi(id, '0001');
  await settleDueCharges(t.pool);
  await assertDashboard(id, ['2', '0', '0', '2', 'R$ 250,00', '0']);

  for (const attempt of [code, code, 'ZZZZZZZZ']) {
    await a.post(`${manage(id)}/checkin`, { code: attempt });
    await assertDashboard(id, ['2', '0', '1', '2', 'R$ 250,00', '0']);
  }

  await buyOnApi(id, '0001');
  await a.post(`${manage(id)}/cancelar`);
  await assertDashboard(id, ['0', '0', '0', '0', 'R$ 0,00', '2']);
  await settleDueCharges(t.pool);
  await assertDashboard(id, ['0', '0', '0', '0', 'R$ 0,00', '2']);
});

test('painel só aparece para o dono (R13)', async () => {
  const id = await createEvent(a);
  for (const browser of [await signIn(t.app, 'b'), participant, new Browser(t.app)]) {
    assert.doesNotMatch((await browser.get(manage(id))).body, /Receita|Confirmados|Vagas/);
  }
});
