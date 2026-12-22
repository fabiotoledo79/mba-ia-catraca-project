const offsetMs = 3 * 60 * 60 * 1000;

/** AAAA-MM-DDTHH:MM no horário de Brasília (-03:00). */
export function toLocalInput(date: Date): string {
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

/** ISO 8601 com o fuso de Brasília: AAAA-MM-DDTHH:MM:00-03:00. */
export function toIsoLocal(date: Date): string {
  return `${toLocalInput(date)}:00-03:00`;
}

export function formatDate(date: Date): string {
  const [day, time] = toLocalInput(date).split('T');
  return `${day.split('-').reverse().join('/')} às ${time}`;
}

export function formatMoney(cents: number): string {
  const [reais, decimals] = (cents / 100).toFixed(2).split('.');
  return `R$ ${reais.replace(/\B(?=(\d{3})+$)/g, '.')},${decimals}`;
}
