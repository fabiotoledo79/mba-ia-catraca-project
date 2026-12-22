# Catraca: guia dos agentes

Leia este arquivo antes de qualquer tarefa. Depois, leia o PRD e a pasta da sua feature.

## Comandos

| Ação | Comando |
|---|---|
| Subir, com a seed | `./scripts/up.sh` |
| Derrubar | `./scripts/down.sh` |
| Gates (tipos e testes) | `./scripts/gates.sh` |

Para trabalhar ao lado de outro ambiente (worktree ou avaliação), isole porta e projeto em todos os comandos:
`COMPOSE_PROJECT_NAME=catraca-f04 WEB_PORT=8384 ./scripts/up.sh`

## Mapa dos artefatos

| O quê | Onde |
|---|---|
| Regras, features, dependências, waves e critérios | `docs/PRD.md` |
| Spec, plano e contrato da feature | `docs/features/<feature>/` |
| Relatórios de avaliação | `docs/features/<feature>/reports/` |
| Estado do projeto | `docs/state.json` |
| Endereços, credenciais e chave de parceiro | `README.md` |

## Mapa do código

| O quê | Onde |
|---|---|
| Montagem da aplicação e subida | `src/app.ts`, `src/server.ts` |
| Contas, sessão e guardas | `src/auth/` |
| Banco, transação e migrações | `src/db/` |
| HTML, formulários e formatação | `src/web/` |
| Testes e utilitários de teste | `test/` |

## Regras do projeto

- O PRD manda. Implemente só o que ele e a spec pedem.
- Regra compartilhada tem um dono só. Use a operação da feature que a provê; não reescreva contagem de vagas, compra ou verificação de dono.
- Toda operação que lê ou muda vagas ou o estado do evento trava a linha do evento primeiro e as dos ingressos depois.
- Toda rota da área de organizador filtra pelo dono na consulta. Evento alheio e inexistente dão a mesma resposta 404.
- Mensagens e rótulos do brief são exatos, inclusive acentos e maiúsculas.
- HTML sai sempre pelo template `html`, que escapa as interpolações.
- Migração aplicada não é editada: crie o próximo arquivo numerado.
- TypeScript roda direto no Node: só sintaxe apagável, com `.ts` nos imports.
- Comportamento novo vem com teste. Os gates passam antes de qualquer PR ou commit na `main`.

## Fluxo de entrega

1. Implemente a feature da wave atual conforme `spec.md` e `plan.md`. Em wave paralela, cada feature tem a sua branch em worktree e entra na `main` por PR.
2. Quem implementou não avalia. Um agente de contexto vazio avalia o commit contra `contract.md`, em clone limpo.
3. Cada avaliação cria um relatório novo em `reports/AAAA-MM-DD-NN.md`, com data, commit, ferramenta, modelo e veredito com evidência de cada item. Relatório commitado nunca é alterado.
4. Item reprovado volta para correção e gera nova avaliação, até o relatório mais recente aprovar tudo.
5. Atualize `docs/state.json` com o status e o caminho do relatório mais recente.
