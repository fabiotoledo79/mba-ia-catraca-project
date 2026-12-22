import { field, type FormBody } from '../web/form.ts';
import { toLocalInput } from '../web/format.ts';

export type EventInput = { name: string; startsAt: Date; venue: string; capacity: number; priceCents: number };

const maxInteger = 2_147_483_647;

export function parsePriceCents(text: string): number | null {
  const value = text.replace(/^R\$\s*/, '');
  let normalized: string;
  if (/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(value)) {
    normalized = value.replaceAll('.', '').replace(',', '.');
  } else if (/^\d+\.\d{1,2}$/.test(value)) {
    normalized = value;
  } else {
    return null;
  }
  const cents = Math.round(Number(normalized) * 100);
  return cents > 0 && cents <= maxInteger ? cents : null;
}

export function parseStartsAt(text: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return null;
  const date = new Date(`${text}:00-03:00`);
  return Number.isNaN(date.getTime()) || toLocalInput(date) !== text ? null : date;
}

function parseCapacity(text: string): number | null {
  const capacity = /^\d+$/.test(text) ? Number(text) : 0;
  return capacity >= 1 && capacity <= maxInteger ? capacity : null;
}

/** Valida o formulário de evento (R01), na criação e na edição. */
export function parseEventForm(body: FormBody): { input: EventInput } | { error: string } {
  const name = field(body, 'name');
  const venue = field(body, 'venue');
  const startsAt = parseStartsAt(field(body, 'startsAt'));
  const capacity = parseCapacity(field(body, 'capacity'));
  const priceCents = parsePriceCents(field(body, 'price'));

  if (!name) return { error: 'Informe o nome do evento.' };
  if (!startsAt) return { error: 'Informe uma data e hora de início válidas.' };
  if (startsAt.getTime() <= Date.now()) return { error: 'A data de início precisa estar no futuro.' };
  if (!venue) return { error: 'Informe o local do evento.' };
  if (capacity === null) return { error: 'A lotação precisa ser um número inteiro, no mínimo 1.' };
  if (priceCents === null) return { error: 'O preço precisa ser um valor em reais maior que zero.' };
  return { input: { name, startsAt, venue, capacity, priceCents } };
}
