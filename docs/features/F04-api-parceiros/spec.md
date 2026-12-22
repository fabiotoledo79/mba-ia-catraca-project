# F04 API de parceiros: spec

**Critérios:** CA-F04-1 a CA-F04-4, CX06, CX07. **Consome:** eventos à venda (F02); compra, vagas e ingresso (F03). **Provê:** venda, listagem e consulta por HTTP.

## Decisões
- **Mesmo serviço e mesma porta** do produto: `$API` é igual a `$WEB`. Plugin próprio do Fastify em `src/partner/routes.ts`, com prefixo `/api/partner`.
- **Chave:** `PARTNER_API_KEY`, com valor padrão de desenvolvimento documentado no README. Comparação em tempo constante. Verificada em `onRequest`, antes de ler o corpo, para que 401 venha antes de 422.
- **Nenhuma regra de venda aqui.** A rota valida o corpo, chama `purchaseTicket` de F03 com `channel: 'api'` e `participantId: null` e traduz o resultado.
- **Corpo inválido** inclui JSON malformado, corpo ausente, tipo de conteúdo errado e campo que não é texto: sempre 422 `invalid_request`. O tratador de erros do plugin cobre o que o Fastify rejeita antes da rota.
- **Ordem dos erros:** 401, 422, 404, 409.
- **`startsAt`** em ISO 8601 com `-03:00`. `checkedIn` é `checked_in_at` não nulo.
- **Listagem** calcula `availableSeats` com a definição de vagas de F03.

## Rotas
`GET /api/partner/events`, `POST /api/partner/events/{eventId}/purchases`, `GET /api/partner/tickets/{ticketId}`, conforme o contrato fixo do brief.
