# F02 Eventos: spec

**Critérios:** CA-F02-1 a CA-F02-4, CX01. **Consome:** sessão, papel e guardas (F01). **Provê:** evento e estado, vitrine, página de gestão, edição.

## Decisões
- **Modelo:** tabela `events` (`id` `evt_` + aleatório, `organizer_id`, `name`, `starts_at`, `venue`, `capacity`, `price_cents`, `status`). `status` é `draft`, `published` ou `cancelled`, com `CHECK` no banco, assim como lotação mínima 1 e preço maior que zero.
- **À venda** é definido em um lugar só: `status = 'published'`.
- **Dono na consulta:** toda leitura ou escrita da área de organizador filtra por `organizer_id`. Evento alheio e evento inexistente dão a mesma página 404, sem dados.
- **Escrita com trava:** editar, publicar e cancelar abrem transação e travam a linha do evento (`SELECT ... FOR UPDATE`) antes de validar. As próximas features contam com essa trava.
- **Validação única** para criar e editar. Início interpretado em -03:00 e obrigatoriamente no futuro. Preço aceita `100`, `100,00`, `100.00` e `1.234,56`, e é guardado em centavos.
- **Página de gestão** montada por seções, para que cancelamento, check-in e painel se encaixem nela. Toda ação redireciona de volta para a URL da página; o resultado vem no flash.

## Interfaces para as próximas features
- `lockEvent(client, eventId)` e `lockOwnedEvent(client, eventId, organizerId)`
- `listOnSaleEvents(db)`, `findOnSaleEvent(db, id)`
- `renderManagePage` com lista de seções

## Rotas
`GET /`, `GET /eventos/:id`, `GET /organizador/eventos`, `GET|POST /organizador/eventos/novo`, `GET /organizador/eventos/:id`, `POST /organizador/eventos/:id/editar`, `POST /organizador/eventos/:id/publicar`. Campos: `name`, `startsAt` (`AAAA-MM-DDTHH:MM`), `venue`, `capacity`, `price`.
