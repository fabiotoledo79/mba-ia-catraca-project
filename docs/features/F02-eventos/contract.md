# F02: contrato

## Pré-requisitos
- Produto no ar por `./scripts/up.sh` no commit avaliado; seed com organizadores A e B e participante.
- Um arquivo de cookies por conta. Rotas e campos na `spec.md`. O resultado de cada ação aparece ao seguir o redirecionamento (`curl -L`).

## Itens
| Item | Verificação | Resultado esperado |
|---|---|---|
| V1 | A cria evento válido (lotação 2, R$ 100,00, mês seguinte) | Vai para a página de gestão própria, com os dados e o estado rascunho |
| V2 | A cria evento com data de ontem | Rejeitado com mensagem; nada criado |
| V3 | A cria com lotação 0, 1.5 e vazia; preço 0, negativo e texto; nome vazio; local vazio | Todos rejeitados com mensagem; nada criado |
| V4 | A edita o evento de V1 com data de ontem, lotação 0 e preço 0 | Rejeitado; os dados não mudam |
| V5 | A edita nome, local, data, lotação e preço com valores válidos | Aceito; a página de gestão mostra os novos valores |
| V6 | Deslogado, abrir `/` e `/eventos/{id}` com o evento em rascunho | Não aparece; a página do evento responde 404 |
| V7 | A publica; deslogado, abrir `/` e `/eventos/{id}` | O evento aparece com nome, data, local e preço |
| V8 | A cria dois eventos e compara as URLs de gestão | URLs distintas, cada uma com o seu evento |
| V9 | B cria um evento; comparar as listas de A e B | Cada lista só tem os próprios eventos |
| V10 | B abre a URL de gestão do evento de A e envia edição e publicação a ela | 404 sem nome nem números de A; o evento de A não muda |
| V11 | Participante e visitante abrem a mesma URL e enviam edição | 403 e ida para `/entrar`; nenhum dado; nada muda |

## Mapeamento
| Critério | Itens |
|---|---|
| CA-F02-1 | V1, V2, V3, V4, V5 |
| CA-F02-2 | V6, V7 |
| CA-F02-3 | V5, V7, V8 |
| CA-F02-4 | V9, V10 |
| CX01 | V1, V9, V10, V11 |
