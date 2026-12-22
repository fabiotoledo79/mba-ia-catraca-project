import type { FastifyReply } from 'fastify';
import type { User } from '../auth/accounts.ts';
import type { Flash } from '../auth/sessions.ts';

export class Html {
  readonly value: string;
  constructor(value: string) {
    this.value = value;
  }
}

type Interpolation = Html | string | number | null | undefined | false | Interpolation[];

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function render(value: Interpolation): string {
  if (value === null || value === undefined || value === false) return '';
  if (value instanceof Html) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  return String(value).replace(/[&<>"']/g, (char) => entities[char]);
}

/** Monta HTML escapando toda interpolação que não seja Html. */
export function html(strings: TemplateStringsArray, ...values: Interpolation[]): Html {
  return new Html(strings.reduce((out, part, index) => out + render(values[index - 1]) + part));
}

export function flashMessage(flash: Flash | null): Html {
  return flash ? html`<p class="flash ${flash.kind}" role="status">${flash.text}</p>` : html``;
}

const styles = new Html(`
  body { font-family: system-ui, sans-serif; line-height: 1.5; max-width: 52rem; margin: 0 auto; padding: 1rem; }
  nav { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; border-bottom: 1px solid #999; padding-bottom: .75rem; }
  nav form { display: inline; }
  form.stack { display: grid; gap: .75rem; max-width: 24rem; }
  form.stack label { display: grid; gap: .25rem; }
  input, button { font: inherit; padding: .35rem .5rem; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; border-bottom: 1px solid #ccc; padding: .4rem; }
  .flash { border: 1px solid; padding: .5rem .75rem; font-weight: 600; }
  .flash.ok { color: #14532d; background: #dcfce7; }
  .flash.error { color: #7f1d1d; background: #fee2e2; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: .25rem 1rem; }
  dt { font-weight: 600; } dd { margin: 0; }
`);

export function page(input: { title: string; user: User | null; flash?: Flash | null; body: Html }): Html {
  const { title, user, flash, body } = input;
  return html`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | Catraca</title>
<style>${styles}</style>
</head>
<body>
<nav>
<a href="/">Eventos</a>
${user?.role === 'organizer' && html`<a href="/organizador/eventos">Área do organizador</a>`}
${user?.role === 'participant' && html`<a href="/meus-ingressos">Meus ingressos</a>`}
${
  user
    ? html`<span>${user.name}</span><form method="post" action="/sair"><button>Sair</button></form>`
    : html`<a href="/entrar">Entrar</a><a href="/cadastro">Criar conta</a>`
}
</nav>
<main>
<h1>${title}</h1>
${flashMessage(flash ?? null)}
${body}
</main>
</body>
</html>`;
}

export function sendHtml(reply: FastifyReply, content: Html) {
  return reply.type('text/html; charset=utf-8').header('cache-control', 'no-store').send(content.value);
}
