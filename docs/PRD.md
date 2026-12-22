# PRD: Catraca

A Catraca vende ingressos para eventos pequenos. Este PRD transforma o brief da fundadora em features que se conectam. As regras R01 a R13 são as do brief e estão resumidas na seção 2.

## 1. Usuários

| Papel | O que faz |
|---|---|
| Visitante | Vê a vitrine, sem login |
| Participante | Cria conta, entra, sai, compra ingressos e vê os próprios ingressos |
| Organizador | Vem da seed. Cria e opera os próprios eventos |
| Parceiro | Sistema externo que vende pela API, autenticado por chave |

## 2. Regras

| Regra | Resumo |
|---|---|
| R01 | Evento tem nome, início, local, lotação (inteiro, mínimo 1) e preço maior que zero. Início no futuro, ao criar e ao editar |
| R02 | Evento nasce rascunho. Só publicado e não cancelado aparece na vitrine e na API e aceita compras |
| R03 | Lotação nunca fica menor que as vagas ocupadas. Preço novo vale só para compras posteriores |
| R04 | Cada evento tem página de gestão com URL própria: editar, publicar, cancelar, check-in e painel |
| R05 | Ocupadas = pendentes + confirmados. Disponíveis = lotação - ocupadas; zero em evento cancelado |
| R06 | Compra de um ingresso, pela vitrine ou pela API; nasce pendente, ocupa vaga, responde sem esperar o gateway |
| R07 | Sem vaga: vitrine exibe "Ingressos esgotados", API responde `sold_out`. Ocupadas nunca passam da lotação, nem com compras simultâneas |
| R08 | Aprovado vira confirmado; recusado vira recusado e libera a vaga |
| R09 | Código único por ingresso. "Meus ingressos" mostra evento, status e código |
| R10 | Check-in por código, com mensagem definida pela primeira situação verdadeira da lista ordenada |
| R11 | Cancelamento irreversível de evento publicado; em até 10 s confirmados viram estornados e pendentes viram cancelados; resposta tardia do gateway não muda nada |
| R12 | Painel: Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados, somando vitrine e API |
| R13 | Organizador só vê e opera os próprios eventos, inclusive por URL direta. Participante e visitante não acessam a área |

Status do ingresso (rótulo / API): pendente / `pending`, confirmado / `confirmed`, recusado / `declined`, cancelado / `cancelled`, estornado / `refunded`. Check-in não é status: na API é o campo `checkedIn`.

## 3. Features: provê e consome

| ID | Feature | Provê | Consome |
|---|---|---|---|
| F01 | Contas, acesso e ambiente | Conta e sessão com papel; guardas de acesso por papel; seed; comandos subir, derrubar e gates | nada |
| F02 | Eventos | Evento e seu estado (rascunho, publicado, cancelado); vitrine; página de gestão com dono verificado; edição | F01: sessão, papel e guardas |
| F03 | Compra e pagamento | Ingresso (status, código, valor pago, informação de check-in); cálculo de vagas; operação de compra única para todos os canais; gateway simulado; "Meus ingressos" | F01: sessão do participante. F02: evento, vitrine, edição |
| F04 | API de parceiros | Venda, listagem e consulta por HTTP com contrato fixo | F02: eventos à venda. F03: operação de compra, vagas, ingresso |
| F05 | Cancelamento | Evento cancelado; ingressos estornados e cancelados | F02: evento, página de gestão. F03: ingresso e aplicação da resposta do gateway |
| F06 | Check-in | Ingresso com check-in feito; mensagens da porta | F02: página de gestão. F03: ingresso e código. F04: ingressos vendidos pela API. F05: evento cancelado |
| F07 | Painel | Números do evento na página de gestão | F02: página de gestão, lotação. F03: ingressos, vagas, valor pago. F04: vendas da API. F05: estornados. F06: check-ins |

## 4. Grafo de dependências e waves

```mermaid
graph LR
  F01 --> F02
  F01 --> F03
  F02 --> F03
  F02 --> F04
  F03 --> F04
  F02 --> F05
  F03 --> F05
  F02 --> F06
  F03 --> F06
  F04 --> F06
  F05 --> F06
  F02 --> F07
  F03 --> F07
  F04 --> F07
  F05 --> F07
  F06 --> F07
```

A seta vai de quem provê para quem consome.

| Wave | Features | Execução |
|---|---|---|
| W1 | F01 | sequencial |
| W2 | F02 | sequencial |
| W3 | F03 | sequencial |
| W4 | F04, F05 | **paralela**, uma branch em worktree por feature, integradas por PR |
| W5 | F06 | sequencial |
| W6 | F07 | sequencial |

F04 e F05 não dependem uma da outra: as duas usam o evento de F02 e o ingresso de F03. Elas se encontram depois da integração, e esse encontro tem critério próprio (CX10).

## 5. Critérios de aceite por feature

### F01 Contas, acesso e ambiente
- **CA-F01-1** Em um clone limpo, um comando sobe o produto com a seed carregada, sem outro passo e sem chave de pagamento.
- **CA-F01-2** Um comando derruba tudo: nenhuma porta responde, nenhum container continua. Subir de novo funciona e as credenciais da seed valem.
- **CA-F01-3** Um comando roda os gates, com testes automatizados, e passa.
- **CA-F01-4** A seed cria dois organizadores e um participante e pode rodar de novo sem erro nem duplicação.
- **CA-F01-5** O visitante cria conta de participante com nome, e-mail e senha, sai e entra de novo. E-mail repetido e senha errada são rejeitados. O cadastro nunca cria organizador.
- **CA-F01-6** Participante e visitante não acessam a área de organizador (R13).

### F02 Eventos
- **CA-F02-1** Evento válido é criado; início no passado, lotação menor que 1 ou não inteira, preço não positivo ou campo vazio são rejeitados, ao criar e ao editar (R01).
- **CA-F02-2** Evento nasce rascunho e fora da vitrine; publicado, aparece na vitrine para visitante (R02).
- **CA-F02-3** Cada evento tem página de gestão com URL própria, onde se edita e publica (R04).
- **CA-F02-4** A lista do organizador só tem os próprios eventos, e a URL de gestão de evento alheio não mostra nem altera dado nenhum (R13).

### F03 Compra e pagamento
- **CA-F03-1** A compra pela vitrine nasce pendente, ocupa vaga e responde antes do gateway (R05, R06).
- **CA-F03-2** O gateway simulado segue o final do cartão: 0001 aprova e 0002 e demais recusam em 2 a 5 s; 0003 aprova e 0004 recusa em 30 a 40 s. Aprovado vira confirmado; recusado vira recusado e libera a vaga (R08).
- **CA-F03-3** Cartão sem 16 dígitos é rejeitado antes de criar o ingresso (R06).
- **CA-F03-4** Sem vaga, a vitrine exibe "Ingressos esgotados", na página e como resposta à tentativa (R07).
- **CA-F03-5** Com muitas compras simultâneas, as vagas ocupadas nunca passam da lotação, em rodadas repetidas (R07).
- **CA-F03-6** "Meus ingressos" mostra evento, status e código único de cada ingresso do participante (R09).

### F04 API de parceiros
- **CA-F04-1** As três rotas seguem o contrato fixo em campos, tipos e status HTTP (R02, R06).
- **CA-F04-2** Sem chave ou com chave errada, as três rotas respondem 401 `unauthorized`.
- **CA-F04-3** Erros da compra na ordem: 422 `invalid_request`, 404 `event_not_available`, 409 `sold_out` (R07). Consulta inexistente responde 404 `ticket_not_found`.
- **CA-F04-4** Em duas rodadas, 30 compras simultâneas em evento novo com lotação 5 dão exatamente 5 respostas 202 e 25 respostas 409 (R07).

### F05 Cancelamento
- **CA-F05-1** O organizador cancela o próprio evento publicado pela página de gestão; rascunho não é cancelável (R11).
- **CA-F05-2** O cancelamento é irreversível: não há edição nem republicação, nem por requisição direta (R11).
- **CA-F05-3** Outro organizador, participante e visitante não conseguem cancelar o evento (R13).

### F06 Check-in
- **CA-F06-1** As mensagens exatas saem na ordem de R10: "Ingresso inválido para este evento", "Evento cancelado", "Ingresso não confirmado", "Ingresso já utilizado", "Entrada liberada" (R10).
- **CA-F06-2** O mesmo código enviado várias vezes ao mesmo tempo libera uma única entrada (R10).
- **CA-F06-3** Quem não é o dono do evento não faz check-in nele (R13).

### F07 Painel
- **CA-F07-1** A página de gestão mostra Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados; evento sem venda mostra zeros e vagas iguais à lotação (R12, R05).
- **CA-F07-2** O painel só aparece para o dono do evento (R13).

## 6. Critérios de aceite cross-feature

| ID | Dependência | Critério |
|---|---|---|
| CX01 | F01 → F02 | O organizador da seed, autenticado por F01, cria um evento e só ele o vê na área de organizador; organizador B recebe página sem dados, participante e visitante não entram (R04, R13) |
| CX02 | F01 → F03 | Um participante cadastrado em F01 compra e vê em "Meus ingressos" só os ingressos dele; visitante e organizador não compram (R06, R09) |
| CX03 | F02 → F03 | Evento publicado em F02 aceita compra; rascunho recusa, mesmo por requisição direta (R02) |
| CX04 | F02 → F03 | Com ingressos vendidos, a edição de F02 rejeita lotação menor que as vagas ocupadas; aumentar é aceito e abre vaga (R03, R05) |
| CX05 | F02 → F03 | O preço editado em F02 vale para a compra seguinte e não muda o valor pago das anteriores (R03) |
| CX06 | F02 → F04 | Rascunho não aparece na API e sua compra responde 404; publicado aparece com `availableSeats` e `priceCents` corretos, e a edição se reflete na listagem (R02) |
| CX07 | F03 → F04 | Vitrine e API disputam as mesmas vagas: a última vaga vendida em um canal esgota o outro; a consulta da API mostra ingresso comprado na vitrine com o status do gateway (R05, R06, R07, R08) |
| CX08 | F02 → F05 | Evento cancelado some da vitrine, e a página de gestão de F02 continua acessível ao dono, sem edição nem publicação (R11) |
| CX09 | F03 → F05 | Em até 10 s do cancelamento, confirmados viram estornados e pendentes viram cancelados; a resposta do gateway que chega depois não muda nenhum (R11) |
| CX10 | F04 + F05 (encontro na W4) | Evento cancelado sai da listagem da API e sua compra responde 404 `event_not_available`; ingressos vendidos pela API viram `refunded` ou `cancelled` na consulta (R02, R11) |
| CX11 | F02 → F06 | O check-in fica na página de gestão do evento, e código de outro evento resulta em "Ingresso inválido para este evento" (R04, R10) |
| CX12 | F03 → F06 | Ingresso confirmado pelo gateway entra; pendente e recusado resultam em "Ingresso não confirmado" (R08, R10) |
| CX13 | F04 → F06 | Ingresso vendido pela API entra pelo código, e a consulta da API passa a `checkedIn: true` com status ainda `confirmed` (R10) |
| CX14 | F05 → F06 | Em evento cancelado, código que era confirmado não entra: aparece "Evento cancelado" (R10, R11) |
| CX15 | F02 → F07 | Mudar a lotação em F02 muda Vagas disponíveis no painel; mudar o preço não muda a Receita das vendas anteriores (R03, R12) |
| CX16 | F03 → F07 | Compras da vitrine aparecem em Pendentes e depois em Confirmados e Receita; recusadas não contam em nada e devolvem a vaga (R08, R12) |
| CX17 | F04 → F07 | Vendas da API contam no painel como as da vitrine, com o preço de cada compra (R12) |
| CX18 | F05 → F07 | Após cancelar: Confirmados 0, Pendentes 0, Check-ins 0, Vagas 0, Receita R$ 0,00 e Estornados igual aos que estavam confirmados (R11, R12) |
| CX19 | F06 → F07 | Entrada liberada soma 1 em Check-ins e continua em Confirmados e Receita; tentativa repetida ou negada não soma (R10, R12) |

## 7. Fora de escopo

- Deploy e qualquer ambiente além do local.
- Gateway de pagamento real, e-mail e notificações.
- App mobile e qualidade visual.
- Cadastro de organizador pelo produto.
- Mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência de ingresso pelo participante.
- Atualização em tempo real: recarregar a página basta.
- Tratamento de fusos: o produto usa o horário de Brasília (-03:00) em tudo.
