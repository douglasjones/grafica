# GRAF-COM-B2-ORC-HOM-01 — Homologação do fluxo de orçamento comercial em navegador real

**Data:** 26 de novembro de 2026
**Objeto:** fluxo de orçamento comercial entregue por `GRAF-COM-B2-ORC-FINAL-01` (com as correções de `FIX-01`/`FIX-02`) — tela `/orcamentos` e API `/api/v1/commercial/quotes*`
**Natureza:** homologação em navegador real. **Nenhuma linha de código de produto alterada, nenhuma migration, nenhum commit, push ou deploy.**

---

## 0. Controle

| Campo | Valor |
|---|---|
| SPEC | `GRAF-COM-B2-ORC-HOM-01` |
| Rodada de referência | execução final de **26/11/2026 09:24:18 → 09:25:19** (`orc-hom01-qa.json` gerado em `2026-11-26T12:25:18.953Z`) |
| Ambiente | Next (frontend) + API por `http://127.0.0.1:8090`; MySQL `gpros_grafica_dev` no container `gpros_grafica_dev_mysql`; Chrome headless via CDP, viewport 1600 × 1000; Node v22.22.3; macOS |
| Insumos | configuração #1 · item de catálogo #3 (`HML04B-DIG`) · cliente #1 · política #2 versão v2 (#3), markup 30,0000 % · lote 1.000 |
| Artefatos | `gpros-orc-hom01-qa.mjs` (roteiro), `orc-hom01-qa.json` (210 asserções + resumo + escritas + baseline/final), `orc-hom01-baseline.json` (insumos e contagens lidos antes de abrir o navegador), `orc-hom01-run.log` (saída do terminal: as 15 operações + resumo + `EXIT=0`), **20 capturas** |
| Operações | **15** (`O1`…`O12b` + `R1`) |
| **Veredito** | **APROVADO — 15/15 operações PASSOU · 210/210 asserções · 0 escrita fora do contrato · 0 erro de console · 0 resposta HTTP ≥ 400 · `EXIT=0`** |
| Ressalva única | **resíduo de dados de homologação** no banco DEV: 5 orçamentos de teste criados pelo próprio fluxo (§6.4 / pendência **P01**) |
| Repetibilidade | 3 execuções completas consecutivas com o mesmo resultado (15/15 · 210/210 · `EXIT=0`); a última é a rodada de referência. Duas execuções anteriores foram **abortadas por defeito do próprio roteiro** (§8), não do produto |

### 0.1 Ferramentas de análise usadas

- **CodeGraph** (`codegraph_explore`, consulta `QuoteService paginate discard QuoteController QuotePresenter CommercialQuote`): **34 símbolos em 3 arquivos** (`QuoteService.php`, `QuoteController.php` + `QuoteCodes.php`), com blast radius — `QuoteController` alcançado por 3 rotas em `Commercial/Routes/api.php`, `QuoteService` com 10 chamadores (`QuoteIndexRequest`, `QuoteController`), cobertura declarada em `backend/tests/Feature/QuoteHttpTest.php`, e `discard` (`QuoteController:230`) sem teste associado no índice. Índice atualizado (fonte devolvida idêntica ao disco).
- **Leitura direta** (complemento): `frontend/app/(main)/orcamentos/page.tsx`, `frontend/lib/commercialQuote.ts`, `frontend/services/quoteService.ts`, `backend/app/Modules/Commercial/Support/Quote/QuoteCodes.php`, `QuoteController::discard`, `QuoteService::paginate`.
- **Banco**: apenas `SELECT` no roteiro, mais o **instrumento** de arquivamento da sonda (§1.3).

---

## 1. Escopo e regra da rodada

### 1.1 O que foi exercitado

Fluxo completo do orçamento pela interface real: entrar pelo menu → localizar/retomar orçamento existente → criar orçamento com cliente → escolher produto e política **sem identificador interno** → simular custo/preço → incluir item → alterar lote, re-simular e incluir segunda linha → conferir totais e contagem → remover item → recusar configuração arquivada → descartar o rascunho em dois passos → conferir listagem e consulta do descartado → provar contenção de dados.

### 1.2 Regra de expectativa (nada de conta no roteiro)

1. Cada número exibido é comparado com o **corpo da resposta da API capturado do próprio navegador** (`Network.getResponseBody`) — não com um valor calculado no roteiro.
2. Contagens, situações e totais persistidos vêm de **`SELECT`** no banco.
3. A âncora **externa** do motor de cálculo é o **item #1** — item mais antigo da base, nascido do mesmo insumo (configuração #1, lote 1.000, versão de política #3) com custo e preço **congelados** em snapshot. A consulta usa `ORDER BY qi.id ASC` de propósito: usar o último item criado compararia o motor com ele mesmo, rodada após rodada.
4. Comparações monetárias com tolerância de `0,005` e unitárias de `5e-7`, considerando a formatação pt-BR (`R$ 91.401,10`, `R$ 91,4011`).

### 1.3 Escritas permitidas (allowlist) e o único instrumento de banco

| Origem | Operação | Por quê |
|---|---|---|
| `POST /api/v1/auth/login` | O1 | sessão real |
| `POST /api/v1/commercial/quotes` | O3 | o orçamento do fluxo nasce pela tela |
| `POST /api/v1/commercial/quotes/preview` | O6, O8 | simulação — o próprio contrato marca `persisted = false` (provado em O6) |
| `POST /api/v1/commercial/quotes/{id}/items` | O7, O8 | inclusão de item |
| `DELETE /api/v1/commercial/quotes/{id}/items/{item}` | O10 | remoção de item |
| `PATCH /api/v1/commercial/quotes/{id}/discard` | O12 | descarte do rascunho |

Qualquer chamada não segura **fora** dessa lista entra em `unexpectedWrites` — o valor final é **0**.

**Instrumento de banco (exceção declarada):** o produto publica `archive()` em `ItemConfigurationService`, mas **nenhuma rota HTTP o alcança**; para provar que configuração arquivada não é oferecida ao orçamento (O11) é necessário arquivar uma linha real. O roteiro executa **exatamente duas** instruções fixas — `ARCHIVE_SQL` e `RESTORE_SQL` sobre a configuração #18 — com guarda que rejeita qualquer outro texto, e a restauração roda em `finally` (mesmo que um seletor falhe no meio da observação). A restauração é provada **coluna a coluna** (13 colunas em O11b e 6 colunas em R1). **Nenhum dado é criado por SQL.**

---

## 2. Método de observação

| Instrumento | Como | Para quê |
|---|---|---|
| Chrome headless + CDP | sessão própria (`Page`, `Runtime`, `Network`, `Log`), viewport 1600 × 1000, perfil temporário | exercitar a interface real, teclado e render |
| `Network.requestWillBeSent` / `responseReceived` / `getResponseBody` | todo tráfego `/api/v1/` numerado por sequência e etiquetado pela operação corrente | comparar tela × API sem depender de log do servidor |
| `Log.entryAdded` + `Runtime.consoleAPICalled` (nível `error`) | agregados por operação | provar ausência de erro de console (mesmo esperado) |
| `SELECT` (MySQL dev) | antes de abrir o navegador (`baseline`) e ao final (`finalCounts`) | expectativa externa e prova de contenção |
| `UPDATE` fixo + restauração em `finally` | duas instruções literais sobre a configuração #18 | única forma de exercitar configuração arquivada (sem rota de arquivamento) |
| Capturas de tela | marcos do fluxo, nomeada por operação | evidência visual revisável |

A sessão usa **login real** (`POST /auth/login` com as credenciais provisionadas em `~/.config/gpros-grafica-core/core-credentials.json`), a partir da tela de login — não há injeção de token.

---

## 3. Quadro de resultado por operação

| # | Operação | Asserções | Status | Evidência-chave |
|---|---|---|---|---|
| O1 | Acessar o fluxo de orçamento (login real + menu) | 8/8 | **PASSOU** | login saiu de `/login`; entrada pelo menu lateral; `/orcamentos` montada; sem faixa de acesso restrito |
| O2 | Localizar orçamento existente (filtro e busca) | 9/9 | **PASSOU** | linha do #1 com total `R$ 118.821,43` = banco; busca sem resultado zera a grade (0 linha de dados); sem nota de truncamento |
| O3 | Criar orçamento com cliente | 13/13 | **PASSOU** | `POST /quotes` **201**; `Orçamento #84`; situação `Rascunho`; banco `draft`, total `0.00` |
| O4 | Incluir produto do catálogo (sem id interno) | 10/10 | **PASSOU** | seletor = 14 configurações (total do banco); **0** rótulo com fallback `Configuração #n`; busca por `HML04B-DIG` acha o produto; descrição `HML04B-DIG · Rascunho` |
| O5 | Configuração e política sem identificadores internos | 8/8 | **PASSOU** | política listada por nome + `v2`; nenhum `#3` no gatilho; dica de quantidade presente |
| O6 | Simular custo e preço sem gravar | 21/21 | **PASSOU** | `preview` **200** com `persisted = false`; tela = API em custo, unitário, preço, unitário, markup e política; **igual ao snapshot congelado do item #1**; nada criado (itens 5→5, snapshots 9→9) |
| O7 | Incluir item no orçamento | 28/28 | **PASSOU** | `POST /items` **201**; item usa configuração #1 e catálogo #3; preço/total iguais à prévia; total do orçamento = preço do item no banco |
| O8 | Alterar a quantidade, re-simular e incluir a 2ª linha | 21/21 | **PASSOU** | lote 2.000 → custo `R$ 182.802,20` / preço `R$ 237.642,86`; 1ª linha **intacta** após re-simular; 2 linhas persistidas (`1000`, `2000`); total `356464.29` = soma dos dois itens |
| O9 | Conferir totais e contagem do orçamento | 15/15 | **PASSOU** | contador 2; subtotal e total do painel = banco = soma publicada `R$ 356.464,29`; listagem mostra 2 itens; retomar o rascunho devolve os dois |
| O10 | Remover item do orçamento | 12/12 | **PASSOU** | `DELETE /items/35` **200**; sobra a linha #34; total volta a `118821.43`; **snapshots preservados** (11→11; snapshot do item removido continua na base) |
| O11 | Configuração arquivada não é oferecida | 13/13 | **PASSOU** | sonda #18 nasce `draft`; após o instrumento, seletor 14→13, busca pelo código devolve 0, API com `exclude_archived` devolve 13 e não devolve a sonda, config do fluxo **continua** oferecida |
| O11b | Restauração da sonda (coluna a coluna) | 8/8 | **PASSOU** | linha #18 idêntica em **13 colunas** (incluindo `updated_at`); arquivadas 1→0; seletor volta a 14; sonda volta a ser encontrável |
| O12 | Descartar o rascunho (dois passos, alteração bloqueada) | 20/20 | **PASSOU** | 1º clique pede confirmação; **cancelar não grava** (0 chamada); confirmar → `PATCH /discard` **200**, `status = discarded` na API e na base; `#quote-status` e `#quote-fact-status` = `Descartado`; formulário de item removido; descarte não é reoferecido; total e item preservados |
| O12b | Listagem e consulta após o descarte | 14/14 | **PASSOU** | lista padrão (sem `status`) **não** traz o descartado e mantém os rascunhos; `Somente rascunhos` não traz; `Somente descartados` traz (`Descartado`, 1 item, `R$ 118.821,43`); consulta por identificação interna devolve **200** com `discarded`, item bloqueado |
| R1 | Contenção: nenhuma escrita fora do contrato | 10/10 | **PASSOU** | orçamento +1, item +1, snapshots +2/+2; configurações 14→14 e arquivadas 0→0; sonda idêntica (6 colunas); **orçamento #1 intocado**; `unexpectedWrites = 0`; `consoleErrors = 0` |

**Total: 210/210 asserções · 0 falhas · `EXIT=0`.**


---

## 4. O que cada operação provou (detalhe das asserções)

### O1 — acesso (8 asserções)
Login pela tela real sai de `/login`, grava a sessão no navegador e a entrada acontece **pelo menu lateral**, não por URL digitada. `/orcamentos` monta com a lista, o cartão de abertura de orçamento e o cartão de consulta por código; **sem** faixa de acesso restrito (prova de que a permissão do fluxo está concedida ao perfil usado) e **sem** alerta de erro de tela.

### O2 — localização do orçamento (9 asserções)
A grade renderiza o orçamento #1 com total `R$ 118.821,43` **igual ao banco**. A busca por cliente filtra; uma busca sem resultado zera a grade e — correção de roteiro (§8) — **não deixa linha de dados** (o estado vazio não é contado como linha). Limpar a busca devolve as **2** linhas esperadas (os dois rascunhos; descartados ficam fora, ver O12b). O botão `Continuar` da linha #1 está presente e não há nota de truncamento com poucos orçamentos.

### O3 — criação (13 asserções)
O seletor de cliente oferece o cliente real pelo nome; o `POST /commercial/quotes` devolve **201** e o painel passa a mostrar `Orçamento #84` com o cliente e a situação `Rascunho`. No banco: linha #84 em `draft`, cliente #1, total `0.00`, e a base ganha exatamente **um** orçamento.

### O4 — produto do catálogo (10 asserções)
O seletor de produto é a **configuração** do item e é preenchido com **14** opções — o total de configurações do banco (nenhuma arquivada na base). Nenhum rótulo caiu no fallback de id interno (`Configuração #n`): **0 ocorrências**. A busca pelo código `HML04B-DIG` encontra a configuração; o rótulo é o **nome do produto** e a descrição traz `código · situação` (`HML04B-DIG · Rascunho`). O gatilho repete nome + código/situação e **não** expõe id interno. *(Observação de auditoria em §7: a grade de itens publica `Configuração #1 · custo congelado #…` como metadado — ids em texto, não em seletor.)*

### O5 — política e ausência de ids (8 asserções)
A política aparece por **nome** (`HOMOLOG B2-DEV-05 - 20/11/2026 11:32`) com a **versão publicada** (`v2`) na descrição; o gatilho repete nome e versão e não mostra `#3`. A dica de quantidade (escala/lote) está presente.

### O6 — simulação sem gravação (21 asserções)
`POST /commercial/quotes/preview` devolve **200** e a própria resposta declara **`persisted = false`**. Todos os números da tela são iguais aos da API — custo `R$ 91.401,10`, unitário `R$ 91,4011`, preço `R$ 118.821,43`, unitário `R$ 118,82143`, markup `30`, rótulo `Política v2` sem id interno. Mais forte: custo e preço são **exatamente** os do **snapshot congelado do item #1** (item anterior a qualquer rodada de homologação, mesmo insumo e mesmo lote) → o motor de hoje reproduz o resultado homologado. A simulação **não grava nada**: itens 5→5, snapshots de custo 9→9, snapshots de preço 9→9 e o orçamento segue `0.00 | 0.00 | draft`.


### O7 — inclusão do item (28 asserções)
`POST /quotes/84/items` devolve **201** e o item gravado usa a configuração escolhida (#1) e o item de catálogo **da configuração** (#3), quantidade 1.000 na escala do snapshot, markup da política (30) e a versão #3. Preço total e unitário do item repetem a prévia; o total e o subtotal do orçamento passam a ser o preço do item **na tela, na resposta do 201 e no banco**. O custo congelado no snapshot de custo é a prévia (`91.401,1000` / unitário `91,4011`). A grade mostra custo congelado, preço, unitário e quantidade, o contador exibe `1` e o botão de remover do item #34 está presente. A grade publica `Configuração #1` e o id do snapshot de custo como **observação de auditoria** (asserção registrada como tal).

### O8 — lote novo (2.000) e segunda linha (21 asserções)
A alteração do lote dispara nova prévia (**200**) com quantidade `2000` na tela e na resposta: custo `R$ 182.802,20` e preço `R$ 237.642,86` — **diferentes** do lote de 1.000, como esperado. Re-simular **não** alterou a primeira linha (linha `32|220|40|91401.1000|118821.43` idêntica antes/depois). A inclusão responde **201**, grava quantidade `2000` e preço igual à segunda prévia; as duas linhas persistidas têm quantidades distintas (`1000,2000`), a primeira continua intacta (`32|1000.0000|91401.1000|118821.43`) e o total do cabeçalho `356464.29` é **igual à soma dos dois itens publicados** e ao total no banco.

### O9 — totais e contagem (15 asserções)
Contador do painel = linhas da grade (2). Subtotal e total do painel = banco = soma dos itens publicados (`R$ 356.464,29`). Situação `Rascunho`/`draft`. A identificação interna exibida no painel é o id real (84). O orçamento aparece na listagem com 2 itens, situação `Rascunho` e total igual ao banco; **retomar** o rascunho pela listagem devolve as duas linhas e o mesmo total.

### O10 — remoção de item (12 asserções)
`DELETE /quotes/84/items/35` responde **200** e a resposta identifica o item removido. Sobra **uma** linha na base (a primeira, #34), o total do banco volta a `118821.43`, o painel exibe `R$ 118.821,43` e o contador `1`. A situação continua `draft`. **Os snapshots não são apagados** (11→11) e o snapshot do item removido **continua na base**: o histórico de custo não é destruído pela exclusão do item.

### O11 — configuração arquivada (13 asserções)
A sonda (#18, `draft`, `archived_at NULL`) é oferecida normalmente antes do arquivamento. Após o instrumento: seletor **14 → 13** (perdeu exatamente uma opção, a arquivada), busca pelo código devolve **0**, e a API consultada com `exclude_archived` devolve 13 linhas **sem** a sonda. A configuração usada pelo orçamento (#1) **continua** oferecida, o total de arquivadas sobe para 1 e a grade do orçamento fica intacta (1 linha) após recarregar a tela.

### O11b — restauração da sonda (8 asserções)
A tela é reaberta após a restauração e a linha #18 está **idêntica em 13 colunas** — `18|2|5|37|draft|0.8500|0.4500|0|2|2|NULL|2026-11-18 13:10:37|2026-11-18 13:10:37` — inclusive `updated_at`, ou seja, não ficou resíduo do instrumento. Arquivadas voltam a **0**, o seletor volta a **14** e a sonda volta a ser encontrável (busca = 1) com o rótulo do produto.

### O12 — descarte em dois passos (20 asserções)
O botão `#quote-discard` anuncia `Descartar rascunho` e o painel explica o estado. O primeiro clique **não** descarta: abre confirmação com o texto explícito *“O orçamento sai da lista e não aceita mais itens; o registro continua consultável pela identificação interna.”* **Cancelar** devolve o botão e **não grava nada** (0 chamadas de escrita). Confirmar dispara **exatamente um** `PATCH /quotes/84/discard` (**200**) com `status = discarded` na resposta, persistido como `discarded` no banco; o cabeçalho (`#quote-status`) e os fatos do painel (`#quote-fact-status`) passam a `Descartado`, a nota de alteração bloqueada aparece, o **formulário de item desaparece** e o descarte **não é reoferecido**. O item continua consultável na grade e o total é **preservado** (`R$ 118.821,43` na tela e no banco; 1 item na base).

### O12b — listagem e consulta após o descarte (14 asserções)
A listagem padrão (que **não envia** filtro de situação — provado na URL e na ausência do parâmetro) **não traz** o descartado e **continua trazendo os rascunhos**. O filtro `Somente rascunhos` também não traz; `Somente descartados` encontra o orçamento com situação `Descartado`, 1 item e total igual ao banco. A consulta pela identificação interna (`#quote-lookup-input` + `#quote-lookup-submit`, `GET /quotes/84`) devolve **200** com situação `discarded`, **formulário de item bloqueado**, sem descarte reoferecido e com o mesmo total.

### R1 — contenção (10 asserções)
Comparando o `baseline` (lido antes de abrir o navegador) com o `finalCounts`: orçamentos 5→6 (só o do fluxo) · itens 5→6 (dois incluídos, um removido) · snapshots de custo 9→11 · snapshots de preço 9→11 · configurações 14→14 · arquivadas 0→0 · sonda #18 idêntica em 6 colunas · **orçamento #1 intocado** (`1|118821.43|draft`). `unexpectedWrites = 0` e `consoleErrors = 0`.


---

## 5. Números do fluxo (todos vindos da API ou do banco)

| Item | Valor | Origem |
|---|---|---|
| Produto / configuração | `HML04B-DIG · Cartao de visita 4/4 - impressao digital (04.B)` / configuração #1 | banco + seletor |
| Cliente | `Douglas Jones Lopes` (cliente #1) | banco + seletor |
| Política | `HOMOLOG B2-DEV-05 - 20/11/2026 11:32` v2 (versão #3), markup `30,0000` | banco + seletor |
| Lote 1.000 — custo total / unitário | `91.401,1000` / `91,4011` | resposta da API + tela + snapshot |
| Lote 1.000 — preço total / unitário | `118.821,43` / `118,82143` | resposta da API + tela + banco |
| Lote 2.000 — custo total | `182.802,2000` | resposta da API + tela |
| Lote 2.000 — preço total | `237.642,86` | resposta do 201 + banco |
| Dois itens (1.000 + 2.000) | total `356.464,29` | tela = banco = soma publicada |
| Após remover a 2ª linha | total `118.821,43` | tela = resposta do `DELETE` = banco |
| Após o descarte | total `118.821,43`, 1 item, `discarded` | tela = banco |
| Referência externa | item #1: `91401,1000` / `91,401100` / `118821,43` / `118,821430` / markup `30` / política `3` | snapshot congelado anterior à rodada |

**Consistência observada:** o total do orçamento é sempre a soma dos totais publicados por item (`356464.29 = 118821.43 + 237642.86`) e o preço gravado por item é o preço da prévia confirmada (`118821.43`, `237642.86`). Nenhuma dessas igualdades foi produzida por conta do roteiro: cada uma compara três fontes independentes (tela, resposta HTTP e banco).

---

## 6. Contenção e integridade dos dados

### 6.1 Escritas observadas na sessão (8, todas na allowlist)

| Operação | Método | URL | Status |
|---|---|---|---|
| O1 | POST | `/api/v1/auth/login` | 200 |
| O3 | POST | `/api/v1/commercial/quotes` | 201 |
| O6 | POST | `/api/v1/commercial/quotes/preview` | 200 |
| O7 | POST | `/api/v1/commercial/quotes/84/items` | 201 |
| O8 | POST | `/api/v1/commercial/quotes/preview` | 200 |
| O8 | POST | `/api/v1/commercial/quotes/84/items` | 201 |
| O10 | DELETE | `/api/v1/commercial/quotes/84/items/35` | 200 |
| O12 | PATCH | `/api/v1/commercial/quotes/84/discard` | 200 |

**Respostas HTTP ≥ 400: 0.** Escritas fora da lista: **0**.

### 6.2 Contagens baseline → final (banco DEV)

| Medida | Baseline | Final | Leitura |
|---|---|---|---|
| `quotes` | 5 | 6 | +1: só o orçamento do fluxo (#84) |
| `quote_items` | 5 | 6 | +1: dois incluídos, um removido em O10 |
| `quote_item_cost_snapshots` | 9 | 11 | +2: histórico preservado, inclusive do item removido |
| `quote_item_price_snapshots` | 9 | 11 | idem |
| `quote_item_configurations` | 14 | 14 | nenhuma configuração criada |
| arquivadas | 0 | 0 | instrumento revertido |
| orçamento #1 | `1 · 118821.43 · draft` | `1 · 118821.43 · draft` | intocado |
| sonda #18 | `18 · draft · NULL · 0 · 2026-11-18 13:10:37 · 5` | idêntica | restauração provada |

### 6.3 Console
`consoleErrors = 0` — nenhum erro de console, nem esperado. Não houve, na sessão, nenhuma resposta 4xx/5xx para exibir como erro tratado.

### 6.4 Resíduo de dados (pendência P01)

A rodada **não apaga** o que o próprio produto criou — não existe rota de exclusão de orçamento, e o descarte é terminal (o registro fica consultável por desenho). Situação atual do banco DEV, medida após a rodada:

| Objeto | Quantidade | Situação |
|---|---|---|
| Orçamentos criados pela homologação | 5 (#80…#84) | #80 em **rascunho** (execução abortada por defeito do roteiro, antes do descarte) e #81, #82, #83, #84 **descartados** |
| Itens vivos desses orçamentos | 5 | 1 por orçamento |
| Snapshots de custo / de preço | 11 / 11 | medidos após a rodada; o snapshot do item removido em O10 continua na base (histórico não é apagado) |

Todos os registros são identificáveis (cliente #1, configuração #1, política #3, `total = 118821.43`) e nenhum interfere em outro fluxo. A limpeza, se desejada, é decisão do Gerente — o relatório não a executa porque apagar dados não faz parte da homologação (§P01).


---

## 7. Achados e observações de produto

**Nenhum defeito de produto foi encontrado.** Três observações, todas de leitura, sem ação corretiva proposta nesta rodada:

### OBS-01 — a grade de itens publica identificadores internos como metadado
Na linha do item, a coluna de custo mostra `Configuração #1 · custo congelado #220` (e a de markup mostra a origem e `Política v2`). Os **seletores** de produto e política estão corretos — nenhum id interno aparece nas opções nem nos gatilhos (O4/O5/O6, 4 asserções). Os ids da grade existem para auditoria (rastrear qual snapshot congelou o custo, exigência `D-AUD-11`/`D-AUD-12`), então a presença é intencional; fica registrado que a tela **não** é 100% livre de ids, apenas os campos de escolha são. Se o critério de aceite for “nenhum id em nenhuma coluna”, é decisão de produto, não defeito de implementação.

### OBS-02 — a listagem padrão exclui descartados sem enviar filtro
`QuoteService::paginate` devolve `draft/active` quando `status` é omitido (a URL observada é `GET /commercial/quotes?per_page=50`, sem parâmetro). Consequência verificada em O12b: o descartado **desaparece** da lista e os rascunhos **permanecem**; o descartado só é alcançável por `Somente descartados` ou pela identificação interna. Comportamento coerente com o texto da confirmação de descarte (“o registro continua consultável pela identificação interna”).

### OBS-03 — o descarte devolve o status no nível de `data`
A resposta do `PATCH /discard` traz `data.status = 'discarded'` (não aninhado em `data.quote`). O roteiro consome exatamente esse caminho; qualquer cliente futuro deve usar o mesmo. Não é defeito — é contrato.

---

## 8. Defeitos do próprio roteiro, encontrados e corrigidos durante a rodada

Registrados por transparência: **duas execuções foram abortadas por erro do roteiro**, não do produto, e o roteiro foi corrigido antes da rodada de referência.

| # | Defeito | Efeito | Correção |
|---|---|---|---|
| D-R01 | variável de sonda (`probeCatalogItemCode`) usada mas não declarada | execução abortada em O11 com `ReferenceError` | declaração acrescentada (leitura por `SELECT`, como as demais) |
| D-R02 | contagem de linhas somava a linha de estado vazio | “limpar a busca” e “busca sem resultado” comparavam 1 linha fantasma | `dataRows()` passou a contar só linhas com `button[id^="quote-list-continue-"]` |
| D-R03 | total da linha lida da célula errada | total da listagem vinha de outro `span` | passou a extrair `children[4] span` |
| D-R04 | status do descarte lido em `data.quote.status` | asserção falhava contra o contrato real | passou a `discardBody.data.status` (ver OBS-03) |
| D-R05 | restauração da sonda fora de `finally` | se um seletor falhasse entre arquivar e restaurar, a configuração #18 **ficaria arquivada** no banco | `try/finally` com `RESTORE_SQL` garantido |
| D-R06 | âncora do motor apontava para o **último** item criado | o teste passaria a comparar o motor com ele mesmo, rodada após rodada | `ORDER BY qi.id ASC` → item #1, anterior a qualquer rodada |

Também foram corrigidos rótulos internos desatualizados na descrição das operações (referência a uma operação que deixou de existir e o comentário de ordem de execução), sem efeito sobre asserções — o JSON e o log entregues são, ao mesmo tempo, do roteiro final e da rodada de referência.


---

## 9. Pendências

| ID | Pendência | Por quê / próximo passo |
|---|---|---|
| **P01** | Resíduo de dados no banco DEV: 5 orçamentos (#80…#84), 5 itens vivos e snapshots de custo/preço em 11/11 (o snapshot do item removido em O10 permanece) | não há rota de exclusão de orçamento e descartar é terminal; a limpeza é decisão do Gerente (autorizar `DELETE` controlado **ou** aceitar o resíduo como base de homologação). O relatório **não** executou limpeza |
| **P02** | Caminhos de janela/truncamento não exercitados: lista com **mais de 50** orçamentos (nota de truncamento) e seletor com **mais de 100** configurações | a base tem 6 orçamentos e 14 configurações; criar 45+ orçamentos ou 87+ configurações numa rodada ampliaria o resíduo de P01. Só a **ausência** da nota com poucos orçamentos foi provada (O2) |
| **P03** | Sem prova de concorrência nem de sessão expirada durante o fluxo (duas abas no mesmo rascunho, 401 no meio da inclusão) | fora do escopo declarado desta SPEC; o tratamento de 401 pertence ao interceptador de sessão, não ao orçamento |
| **P04** | `*.log` é ignorado pelo `.gitignore` | o log bruto da rodada existe na pasta de evidência, mas precisa ser anexado manualmente se o versionamento for exigido |

---

## 10. Declarações finais

1. **Nenhum arquivo de produto foi alterado.** `backend/` e `frontend/` mantêm os 116 registros de alteração herdados de entregas anteriores; o mtime mais recente em código de produto é **26/11/2026 08:44:27** (`QuoteController.php`), anterior ao início da rodada (09:09). Nada de `frontend/`, controller, service, request, model, rota, migration, seeder, dependência ou configuração foi tocado — a única escrita desta entrega está em `docs/reports/`.
2. **Nenhuma migration, build, suíte de testes ou deploy** foi executado: a entrega é observação em navegador real sobre o código já entregue.
3. **Nenhum commit, push ou deploy.** A entrega é composta pelo roteiro, pelo JSON de 210 asserções, pelo baseline, pelo log e pelas 20 capturas em `docs/reports/evidence/GRAF-COM-B2-ORC-HOM-01/`, mais este relatório.
4. **Banco de dados:** todas as leituras foram `SELECT`; a única escrita direta foi o par `ARCHIVE_SQL`/`RESTORE_SQL` sobre a configuração #18, com restauração provada coluna a coluna em duas operações independentes (O11b e R1). Todas as demais mutações vieram do **próprio produto**, pela interface.
5. **Veredito:** o fluxo de orçamento comercial está **APTO** no que foi observado — 15/15 operações, 210/210 asserções, nenhuma escrita fora do contrato, nenhum erro de console, nenhuma resposta de erro, dados preservados. A única ressalva é o resíduo de dados de homologação (**P01**), que não afeta o produto.


---

## Anexo A — inventário das evidências (`docs/reports/evidence/GRAF-COM-B2-ORC-HOM-01/`)

| Arquivo | Conteúdo |
|---|---|
| `gpros-orc-hom01-qa.mjs` | roteiro CDP (15 operações, 210 asserções, allowlist de escrita, instrumento de banco com `finally`) |
| `orc-hom01-qa.json` | resultado completo: `summary`, `steps`, as 210 asserções com `esperado`/`observado`, `apiWrites` (8) e `findings.baseline`/`finalCounts` |
| `orc-hom01-baseline.json` | insumos e contagens lidos **antes** de abrir o navegador (comparados em R1) |
| `orc-hom01-run.log` | saída do terminal da rodada de referência (15 operações + resumo + `EXIT=0`) |
| `01-orcamentos-aberto.png` | O1 — `/orcamentos` aberto após entrada pelo menu |
| `02-listagem-filtrada.png` | O2 — filtro por cliente aplicado |
| `03-orcamento-criado.png` | O3 — `Orçamento #84` em rascunho |
| `04-produto-lista-completa.png` | O4 — seletor com as 14 configurações |
| `04b-produto-busca.png` | O4 — busca por `HML04B-DIG` |
| `04c-produto-selecionado.png` | O4 — produto escolhido por nome + código |
| `05-configuracao-e-politica.png` | O5 — política por nome + `v2` |
| `06-previa-sem-gravar.png` | O6 — simulação com custo/preço e nenhuma gravação |
| `07-item-incluido.png` | O7 — primeira linha incluída |
| `08-segunda-linha.png` | O8 — duas linhas (lote 1.000 e 2.000) |
| `09-totais.png` | O9 — totais e contagem do orçamento |
| `09b-listagem-com-orcamento.png` | O9 — orçamento na listagem antes de retomar |
| `10-item-removido.png` | O10 — após o `DELETE`, uma linha e total de volta a `118.821,43` |
| `11-configuracao-arquivada.png` | O11 — sonda arquivada ausente do seletor (14 → 13) |
| `11b-configuracao-restaurada.png` | O11b — sonda restaurada, seletor volta a 14 |
| `12-descartado.png` | O12 — painel após o descarte |
| `12-descarte-confirmacao.png` | O12 — confirmação de dois passos |
| `12b-listagem-padrao-sem-descartado.png` | O12b — lista padrão sem o descartado |
| `12c-listagem-descartados.png` | O12b — filtro `Somente descartados` |
| `12d-consulta-descartado.png` | O12b — consulta pela identificação interna, item bloqueado |

As capturas foram nomeadas pela operação que as produziu; cada asserção correspondente está no `orc-hom01-qa.json` com `step`, `label`, `expected`, `actual` e `ok` — a origem de cada valor (tela, resposta HTTP ou banco) está descrita no §4.

