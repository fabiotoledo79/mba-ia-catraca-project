# F04: contrato

## Pré-requisitos
- Produto no ar por `./scripts/up.sh` no commit avaliado, na `main` depois da integração da W4.
- `$API` e `$KEY` do README. Sessões de organizador A e do participante da seed.

## Itens
| Item | Verificação | Resultado esperado |
|---|---|---|
| V1 | `GET /events` com um evento publicado | 200; lista com exatamente `id`, `name`, `startsAt`, `priceCents`, `availableSeats`; ids em texto, números inteiros, `startsAt` ISO com fuso |
| V2 | `POST /purchases` válido com final 0001 | 202 com exatamente `ticketId`, `code`, `status: "pending"`, em menos de 1 s |
| V3 | `GET /tickets/{id}` na hora e após 5 s | 200 com exatamente `ticketId`, `code`, `eventId`, `status`, `checkedIn: false`; `pending` e depois `confirmed` |
| V4 | As três rotas sem cabeçalho e com chave errada, inclusive compra com corpo inválido | 401 `{"error":"unauthorized"}` em todas |
| V5 | Compra com: `cardNumber` `"123"`, cartão numérico, sem `buyerEmail`, e-mail malformado, JSON quebrado, corpo vazio | 422 `{"error":"invalid_request"}` em todas |
| V6 | Corpo inválido em evento inexistente; corpo válido em evento inexistente | 422 e depois 404 `{"error":"event_not_available"}` |
| V7 | Compra em evento lotado; corpo inválido no mesmo evento | 409 `{"error":"sold_out"}`; 422 |
| V8 | Consulta de ingresso inexistente | 404 `{"error":"ticket_not_found"}` |
| V9 | Rajada do passo 15 do fluxo: 30 compras com `xargs -P 30`, lotação 5, dois eventos novos | 5 respostas 202 e 25 respostas 409 em cada rodada |
| V10 | Evento em rascunho: listar e comprar; depois publicar e listar | Fora da lista e 404; publicado aparece com vagas iguais à lotação |
| V11 | A edita preço e lotação de evento publicado; listar | `priceCents` e `availableSeats` novos |
| V12 | Lotação 1: vender pela API, abrir a vitrine; outra lotação 1: vender pela vitrine, comprar pela API | "Ingressos esgotados" na vitrine; 409 na API; `availableSeats` 0 |
| V13 | Lotação 1 com compra 0002 pela API; após 5 s listar | Ingresso `declined`; `availableSeats` volta a 1 |
| V14 | Comprar pela vitrine e consultar o ingresso pela API (id no banco) | 200 com o mesmo código e `confirmed` após a aprovação |

## Mapeamento
| Critério | Itens |
|---|---|
| CA-F04-1 | V1, V2, V3 |
| CA-F04-2 | V4 |
| CA-F04-3 | V5, V6, V7, V8 |
| CA-F04-4 | V9 |
| CX06 | V10, V11 |
| CX07 | V12, V13, V14 |
