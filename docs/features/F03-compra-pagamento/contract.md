# F03: contrato

## Pré-requisitos
- Produto no ar por `./scripts/up.sh` no commit avaliado, com os atrasos padrão do gateway.
- Sessões de organizador A, do participante da seed e de um participante novo. Rotas na `spec.md`.
- Banco para conferência: `docker compose exec db psql -U catraca catraca`.

## Itens
| Item | Verificação | Resultado esperado |
|---|---|---|
| V1 | Participante novo compra evento publicado (lotação 2) com final 0001; medir o tempo da resposta e abrir "Meus ingressos" na hora | Resposta em menos de 1 s; ingresso `pendente`, com evento e código |
| V2 | Recarregar "Meus ingressos" 5 s após a compra de V1 | `confirmado`, mesmo código |
| V3 | Comprar com 0002 e com 1234 em evento com vaga | `recusado` em até 5 s, nunca antes de 2 s |
| V4 | Comprar com 0003 e 0004; observar aos 28 s e aos 41 s | `pendente` aos 28 s; aos 41 s `confirmado` e `recusado` |
| V5 | Com lotação 1 e compra 0004 pendente, outro participante abre a vitrine e envia uma compra direta | "Ingressos esgotados" na página e como resposta; nenhum ingresso criado |
| V6 | Depois da recusa de V5, abrir a vitrine | A vaga voltou e a compra é possível |
| V7 | Comprar com cartão `123`, com 17 dígitos e com letras | Rejeitado com mensagem; nenhum ingresso criado |
| V8 | 30 compras simultâneas (`xargs -P 30`) em evento novo com lotação 5, três rodadas | Exatamente 5 ingressos por evento, em todas as rodadas |
| V9 | Conferir códigos no banco | Todos distintos, com restrição de unicidade |
| V10 | Dois participantes compram; cada um abre "Meus ingressos" | Cada um só vê os seus |
| V11 | Visitante e organizador enviam compra | Ida para `/entrar` e 403; nenhum ingresso criado |
| V12 | Participante envia compra a evento em rascunho | Recusada; nenhum ingresso criado |
| V13 | Evento com 2 vagas ocupadas: A edita a lotação para 1 e depois para 3 | 1 rejeitado, dados intactos; 3 aceito, com 1 vaga disponível |
| V14 | A muda o preço de R$ 100,00 para R$ 150,00 entre duas compras; conferir `price_cents` | 10000 na primeira e 15000 na segunda |

## Mapeamento
| Critério | Itens |
|---|---|
| CA-F03-1 | V1, V5 |
| CA-F03-2 | V2, V3, V4, V6 |
| CA-F03-3 | V7 |
| CA-F03-4 | V5 |
| CA-F03-5 | V8 |
| CA-F03-6 | V1, V2, V9 |
| CX02 | V1, V10, V11 |
| CX03 | V1, V12 |
| CX04 | V13 |
| CX05 | V14 |
