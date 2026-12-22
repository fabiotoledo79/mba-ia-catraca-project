# F03 Compra e pagamento: spec

**Critérios:** CA-F03-1 a CA-F03-6, CX02 a CX05. **Consome:** sessão (F01); evento, vitrine e edição (F02). **Provê:** ingresso, vagas, operação de compra, gateway, "Meus ingressos".

## Decisões
- **Modelo:** `tickets` (`id` `tkt_` + aleatório, `event_id`, `participant_id` opcional, `buyer_email`, `channel`, `code` único, `price_cents`, `status`, `checked_in_at`). `participant_id` é nulo nas vendas da API. `checked_in_at` nasce nulo e é escrito por F06.
- **R07, lotação sob concorrência:** a compra abre transação, trava a linha do evento com `SELECT ... FOR UPDATE`, conta pendentes mais confirmados e só então insere. Compras do mesmo evento entram em fila no banco; eventos diferentes não se bloqueiam. A contagem é um comando separado, depois da trava, para enxergar o que a compra anterior gravou. Edição de lotação usa a mesma trava.
- **Vagas** têm uma definição só (`occupiedSeats` e `availableSeats`), usada por vitrine, edição, API e painel. Não há contador guardado, então não há o que dessincronizar.
- **Uma operação de compra** (`purchaseTicket`) para todos os canais. Resultado: `ok`, `event_not_available` ou `sold_out`.
- **Preço pago** é copiado para o ingresso dentro da trava (R03).
- **Gateway simulado e assíncrono:** a compra grava, na mesma transação, uma linha em `gateway_charges` com o resultado decidido pelo final do cartão e o horário da resposta. Um worker no processo consulta as respostas vencidas a cada 200 ms e aplica cada uma. Reiniciar o produto não perde resposta. O número do cartão não é guardado.
- **Atrasos:** sorteados entre 2 e 4 s e entre 30 e 38 s, dentro das faixas do brief e com folga para a aplicação. `GATEWAY_DELAY_SCALE` (padrão 1) encurta os atrasos só nos testes.
- **Aplicar a resposta** é `UPDATE ... WHERE status = 'pending'`: só pendente muda. Um ingresso por transação, para não cruzar travas com o cancelamento de F05.
- **Cartão:** exatamente 16 dígitos, verificado antes de tocar no banco.

## Interfaces para as próximas features
- `purchaseTicket(pool, { eventId, buyerEmail, participantId, channel, cardNumber })`
- `isValidCardNumber(value)`, `occupiedSeats(db, eventId)`, `availableSeats(event, occupied)`
- `settleDueCharges(pool)`
- `findTicket(db, id)`

## Rotas
`POST /eventos/:id/comprar` (`cardNumber`), `GET /meus-ingressos`.
