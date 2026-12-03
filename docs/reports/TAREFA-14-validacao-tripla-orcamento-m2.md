# TAREFA 14 — Rodada real de orçamento em m² (validação tripla UI × API × banco)

| | |
| --- | --- |
| **Data** | 03/12/2026 |
| **Branch** | `feat/comercial-regra-area` (HEAD `789dfca`, `origin` = `==`) |
| **Escopo** | três linhas de orçamento **gravadas pelo produto** em DEV — item 4 em m² na versão `1300` (`Q = 1,08` e `Q = 8,40`) e item 5 com medida declarada na linha — cada uma validada em **três camadas** (prévia da tela × resposta da API × `SELECT` no banco), com o rascunho **descartado** ao final |
| **Roteiro** | `docs/reports/evidence/TAREFA-14/gpros-t14-qa.mjs` (Chrome headless + CDP, login real, 1600 × 1000) |
| **Resultado** | **166/166 asserções em 10 verificações**, `EXIT=0` — 42 chamadas de API, **0** erros, **0** escritas inesperadas, **0** erros de console |
| **Veredito** | **CONCLUÍDO** — custo por área, congelamento de versão e procedência de medida provados ponta a ponta; nenhuma escrita fora do orçamento criado e descartado |

## 1. Veredito

1. **A regra de área está viva no caminho de produto.** As três linhas foram incluídas pelo formulário real (`POST /commercial/quotes/{id}/items` → **201**), com a configuração fixada na versão esperada: linhas 1 e 2 no item 4 **v1300** (`base_quantity = 100 m²`) e linha 3 no item 5 **v37**. O `SELECT` no banco confirma `quote_items` × ficha × versão (`4/1300`, `4/1300`, `5/37`).
2. **Os números do motor batem com as âncoras publicadas** — `319,9547`/`296,254366` e `1891,4145`/`225,168387` (TAREFA 12 §5.3) e `456,5600` (TAREFA 11 §5.6), **dígito por dígito**, tanto na prévia da tela quanto no `result` do snapshot congelado. Nenhum valor comercial é recalculado pelo roteiro.
3. **A validação é tripla e independente por linha**: a tela lê a resposta da API, a API é a do produto e o banco é lido por `SELECT` (`db()` é somente leitura, com guarda que aborta SQL não-`SELECT`). A convergência é asserção explícita, não inspeção visual.
4. **A prévia não escreve nada.** A contagem de `quote_item_cost_snapshots` é lida **antes e depois** de cada `POST /commercial/quotes/preview` e não muda; os três snapshots nascem apenas na inclusão da linha. É a prova que faltava para a errata da TAREFA 12 (§11).
5. **Procedência de medida separada de geometria**: as linhas 1 e 2 congelam `measures.source = none` (configuração **sem** medida declarada, `width_m`/`height_m` nulos) e a linha 3 congela `source = line` com `1,5000 × 0,5000 m → 0,7500 m²`. Nenhuma linha herdou medida da configuração.
6. **Nada fora do orçamento**: `configurations`, `technical_sheet_versions` e `cost_rules` com a **mesma** contagem antes e depois; `activeVersion36 = "0"` (a v36 continua inativa); rascunho **#96** terminou `discarded` e seus 3 itens + 3 snapshots de custo + 3 de preço permanecem no banco (append-only).

## 2. Ambiente e insumos

| Insumo | Valor medido por `SELECT` antes do navegador |
| --- | --- |
| Aplicação | `http://127.0.0.1:8090` (nginx do stack de DEV), backend `:8000` |
| Item 4 | `HML04B-ACM` — “Placa ACM 3mm sob medida (04.B)”, ficha **31** `HML04B-ACM-407447` |
| Versão do item 4 | **1300** — `v2`, `status = active`, `base_quantity = 100,0000`, `base_unit = square_meter`; **36** (`v1`, `1 m²`) `inactive` |
| Outras versões do item 4 | `181`/`182`/`183` (herdadas da homologação R13-F4.2) **inativas** e `210` em `draft` — logo o item voltou a ter **uma** versão ativa e o `422 configuration.item_multiple_active_versions` da TAREFA 13 §4 não se aplica mais |
| Configuração 4 | **570** — `catalog_item_id 4`, `technical_sheet_version_id 1300`, `status draft`, `width_m`/`height_m` **NULL**, `linked_to_quote_item 0` |
| Item 5 / configuração | `HML04B-LUM` — “Letreiro luminoso em LED (04.B)”, ficha **32**, versão **37**; configuração **18** com `0,8500 × 0,4500 m` (`0,3825 m²`) |
| Cliente | **1** — Douglas Jones Lopes |
| Política de preço | versão **1** — “HOMOLOG B2-DEV-05 - 20/11/2026 11:30”, markup padrão **25,0000** |
| Credenciais | `~/.config/gpros-grafica-core/core-credentials.json` (fora do repositório; o token fica no `localStorage` do navegador e nunca é impresso) |

## 3. O roteiro (S1–S10)

| Passo | Título | Asserções |
| --- | --- | --- |
| **S1** | o item 4 está pinado na versão 1300 (banco) | **13/13** |
| **S2** | login real na aplicação | **2/2** |
| **S3** | a linha **570** mostra o pino `HML04B-ACM-407447 · v2` na tela de configurações | **5/5** |
| **S4** | abrir o rascunho pela tela (`POST /quotes` → **201**, rascunho #96 vazio) | **6/6** |
| **S5** | linha 1 — item 4 na v2, `Q = 1,08 m²` | **50/50** |
| **S6** | linha 2 — mesmo item 4, `Q = 8,40 m²` | **28/28** |
| **S7** | linha 3 — item 5 (config 18), `1,5 × 0,5 m`, `Q = 1` | **30/30** |
| **S8** | as três linhas no banco (validação tripla fechada) | **10/10** |
| **S9** | descartar o rascunho pelo botão real | **9/9** |
| **S10** | higiene: nada fora do produto, nada além das três linhas | **13/13** |
| | **Total** | **166/166** |

Interação real: **26** cliques/preenchimentos; tempo por linha **4,09 s / 4,17 s / 4,03 s** (inclui o ciclo de prévia + inclusão).

## 4. As três linhas gravadas

| # | Item / versão | Configuração | `Q` | Medida | Origem da medida |
| --- | --- | --- | --- | --- | --- |
| 1 | 4 / **1300** | 570 | `1,0800` m² | — | `none` |
| 2 | 4 / **1300** | 570 | `8,4000` m² | — | `none` |
| 3 | 5 / **37** | 18 | `1,0000` un | `1,5 × 0,5 m` = `0,7500 m²` | `line` |

Ids do banco nesta rodada: itens **51 / 52 / 53**, snapshots de custo **239 / 240 / 241**, snapshots de preço com o mesmo encadeamento, orçamento **96**.


## 5. Validação tripla por linha

Convergência exigida em cada linha: **prévia do formulário** = **resposta HTTP** = **`result` do snapshot**. O roteiro compara string por string (valores monetários em 4 e 6 casas, como o motor devolve).

| Linha | Custo total | `unit_cost` | Total do preço | Preço unitário | Markup | Origem |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `319,9547` | `296,254366` | `399,94` | `370,314815` | `25,0000` | TAREFA 12 §5.3 |
| 2 | `1891,4145` | `225,168387` | `2364,27` | `281,460714` | `25,0000` | TAREFA 12 §5.3 |
| 3 | `456,5600` | `456,560000` | `570,70` | `570,700000` | `25,0000` | TAREFA 11 §5.6 |

Conferências da camada de tela (por linha): custo total e unitário da prévia iguais à API; preço total e unitário da prévia iguais à API; **grade** com `Quantidade`, `Medida`, `Custo` (= snapshot), `Preço unitário` e `Total` iguais ao banco; contador `#quote-item-count` e total `#quote-total` iguais à soma das linhas (`R$ 2.764,21` com duas linhas, `R$ 3.334,91` com três).

Âncoras externas usadas (nenhum número comercial calculado no roteiro):

| Âncora | Valor | Fonte |
| --- | --- | --- |
| item 4, `Q = 1,08` (v1300) | `319,9547` / `296,254366` | TAREFA 12 §5.3 e TAREFA 13 §3.1 (rota HTTP) |
| item 4, `Q = 8,40` (v1300) | `1891,4145` / `225,168387` | idem |
| item 5, `Q = 1` (v37) | `456,5600` | TAREFA 11 §5.6 |

## 6. Regra de área e procedência da medida

| Linha | `measures.width_m` | `measures.height_m` | `measures.area_m2` | `measures.source` | Leitura |
| --- | --- | --- | --- | --- | --- |
| 1 | `null` | `null` | `null` | `none` | configuração 570 **não** declara medida; `Q` vem do campo digitado (`1,08 m²`) |
| 2 | `null` | `null` | `null` | `none` | idem (`8,40 m²`) |
| 3 | `1.5000` | `0.5000` | `0.7500` | `line` | medida declarada **na linha**, sobrepondo a da configuração (`0,3825 m²`) |

- O formulário avisa, antes da inclusão, que a configuração **não tem medida informada** e que a inclusão seria recusada (`configuration.measure_missing`) **se** o custo dependesse de área — o custo do item 4 não depende, então a inclusão é aceita com `source = none`.
- Na linha 3 o aviso é o oposto: “A configuração #18 traz 0,85 × 0,45 m (0,3825 m²); declarar a medida aqui a sobrepõe.” A grade exibe `1,5 × 0,5 m` / `0,75 m²` / `medida da linha`, e o snapshot congela `area_m2 = 0.7500`.
- Isso fecha a distinção **geometria da configuração × medida da linha × procedência**: o que o motor consome é o `measures` do snapshot, e a origem fica registrada (`none`/`line`).

## 7. A prévia não grava nada

`POST /api/v1/commercial/quotes/preview` foi chamado **6 vezes** (duas por linha: ao selecionar/alterar e ao reenviar o formulário). Em cada linha o roteiro lê a contagem de snapshots imediatamente antes e depois da prévia:

| Linha | Snapshots antes | depois da prévia | depois da inclusão |
| --- | --- | --- | --- |
| 1 | 26 | **26** | 27 |
| 2 | 27 | **27** | 28 |
| 3 | 28 | **28** | 29 |

O snapshot append-only nasce **na inclusão da linha** (`POST /commercial/quotes/{id}/items` → **201**), nunca na prévia. É o mesmo contrato do `POST /commercial/configurations/{id}/preview` (`CompositionAssembler::preview` não chama `QuoteItemCostSnapshotService`) e é a base da correção aplicada na TAREFA 12 (§11).

## 8. Descarte

| Asserção | Resultado |
| --- | --- |
| diálogo de confirmação apareceu | ✅ |
| `PATCH /commercial/quotes/96/discard` | **200** |
| status no banco | `discarded` |
| status na tela | “Descartado” |
| itens preservados | 3 |
| snapshots de custo preservados | 3 |
| snapshots de preço preservados | 3 |
| linhas antes do descarte | 3 |

O descarte **não apaga** nada: ele muda o estado do orçamento e o histórico de custo continua consultável (append-only). A conferência não é tautológica — o passo verifica o status **na tela** e **no banco**, além das três contagens.


## 9. Higiene da rodada

Contagens lidas por `SELECT` no início (baseline) e no fim (after) da rodada completa:

| Medição | Baseline | Depois | Delta | Leitura |
| --- | --- | --- | --- | --- |
| `quotes` | 17 | 18 | **+1** | o orçamento da rodada (#96) — depois descartado |
| `MAX(quotes.id)` | 95 | 96 | +1 | nenhum outro orçamento |
| `quote_items` | 21 | 24 | **+3** | as três linhas |
| `quote_item_cost_snapshots` | 26 | 29 | **+3** | um por linha |
| `quote_item_price_snapshots` | 26 | 29 | **+3** | um por linha |
| `quote_item_configurations` | 15 | 15 | **0** | nenhuma configuração criada/alterada |
| `technical_sheet_versions` | 14 | 14 | **0** | nenhuma versão criada |
| `item_cost_effect_rules` | 1 | 1 | **0** | nenhuma regra criada |
| `technical_sheet_versions` da v36 (`status = active`) | — | `0` | **0** | a v36 segue inativa |

Chamadas de API (42, **todas 2xx**):

| Rota | # | Status |
| --- | --- | --- |
| `GET /health` | 2 | 200 |
| `POST /auth/login` | 1 | 200 |
| `GET /auth/me` | 4 | 200 |
| `GET /me/modules` | 5 | 200 |
| `GET /commercial/configurations/permissions` | 2 | 200 |
| `GET /commercial/configurations` | 3 | 200 |
| `GET /customers` | 2 | 200 |
| `GET /commercial/pricing-policies` | 2 | 200 |
| `GET /commercial/quotes` | 7 | 200 |
| `POST /commercial/quotes` | 1 | **201** |
| `POST /commercial/quotes/preview` | 6 | 200 |
| `POST /commercial/quotes/{id}/items` | 3 | **201** |
| `GET /commercial/cost-snapshots/{id}` | 3 | 200 |
| `PATCH /commercial/quotes/{id}/discard` | 1 | **200** |

Regra de escrita aplicada pelo roteiro (`EXPECTED_WRITE_RULES`): só são aceitas as **cinco** chamadas não seguras previstas — login, criação do orçamento, prévia (que não grava), inclusão de item e descarte. Qualquer outro `POST`/`PUT`/`PATCH`/`DELETE` em `/api/v1/` entra em `unexpectedWrites`. Resultado: **0**.

Console: **0** erros (nenhum `Log.entryAdded` nível *error*, nenhum `console.error`), sem 4xx/5xx na rede.

## 10. Defeitos do próprio roteiro corrigidos nesta rodada

Nenhum é defeito de produto — todos são da instrumentação, e ficam registrados porque explicam por que a rodada anterior reprovava:

| ID | Defeito | Correção |
| --- | --- | --- |
| **Q-1** | `readGrid` usava o texto cru do `<th>`, mas o `DataGrid` anexa o símbolo de ordenação (`Situação ↕`, `Configuração ↕`) — a chave `Situação` não existia e a asserção lia `null` | o cabeçalho passou a ser normalizado (`▲`/`▼`/`↕` removidos) antes de virar chave; vale para todos os grids lidos |
| **Q-2** | um comentário inserido dentro da expressão avaliada no navegador continha crases (`` `DataGrid` ``), fechando o *template literal* — `node --check` acusava `missing ) after argument list` | comentário reescrito sem crases |
| **Q-3** | a asserção “a linha não exibe medida declarada” procurava colunas inexistentes (`Medida`/`Medida (m)`) e comparava com tokens arbitrários (`500`, `0,5000`) — passava por vacuidade | substituída por três asserções de coluna real: `Ficha fixada` = `HML04B-ACM-407447 · v2`, `Situação` = `Rascunho` e `Medidas` = `Medidas não informadas` |
| **Q-4** | comparações de preço/custo contra valores recalculados no roteiro (tautologia) | todas as comparações passaram a usar prévia × API × banco, com âncoras externas das TAREFAS 11/12 |
| **Q-5** | a contagem de linhas/snapshots era lida só no fim | passou a ser lida **antes e depois** de cada prévia e de cada inclusão (é o que prova o item 4) |

## 11. Erratas aplicadas nos relatórios anteriores (com a evidência desta rodada)

| Doc | Ponto | Antes | Depois | Evidência |
| --- | --- | --- | --- | --- |
| TAREFA 12 §5.3 | efeito de `BQ = 100 m²` | “`40,00` deixa de ser por lote e passa a `0,40/m²`” | os `40,00` de preparação passam a ser cobrados **uma vez por pedido de até 100 m²** (`100,01 m²` abre o 2º lote); a queda do unitário é **diluição do valor fixo**, não tarifa por m² | linhas 1 e 2 rodam no **mesmo lote** (1) com `40,0000` de preparação cada e unitários diferentes (`296,254366` e `225,168387`) — só a diluição explica a diferença |
| TAREFA 12 §7 passo 7 | `preview` | “`preview` **grava snapshot** — único ato que escreve” | “`preview` **não grava nada**”; o snapshot nasce em `POST /commercial/quotes/{id}/items` | §7: contagens 26→26, 27→27, 28→28 nas prévias e +1 em cada inclusão |
| TAREFA 12 R-4 | risco do lote base | “muda o preço de `40,00/lote` para `0,40/m²`” | “muda o preço: os `40,00`, hoje por m², passariam a ser cobrados uma vez por pedido de até 100 m²” — decisão **comercial** | idem |
| TAREFA 12 R-5 | risco de escrita | “passo 7 é o único com escrita (snapshot)” | “nenhum passo desta sequência escreve snapshot; o snapshot nasce na linha de orçamento, fora do roteiro” | §7 |
| TAREFA 11 §5.3/§5.4 | aritmética de `Q = 8,4` e do cenário com regra de área | `309,073107` / tabela em `Q = 1` | `309,073149` / tabela em `Q = 1,0800` (`104,8580`/`80,0000`/`414,4318`/`383,733115`, 2 lotes) | erratas **E-1/E-2** já publicadas no próprio documento; a rota HTTP do motor reproduz `309,073149` (TAREFA 13 §3.2) e o custo de `Q = 1,08` na v1300 (`296,254366`) confirma a leitura |


### 11.1 Componentes do snapshot — a prova numérica da diluição

`SELECT id, JSON_EXTRACT(result, '$.totals') FROM quote_item_cost_snapshots WHERE id IN (239,240,241)`:

| Snapshot | Linha | `materials` | `time` | `setup` (`stage` / `resource`) | `total` | `unit_cost` |
| --- | --- | --- | --- | --- | --- | --- |
| **239** | 4 / v1300, `Q = 1,0800` | `223,1967` | `56,7580` | `40,0000` (`40,0000` / `0,0000`) | `319,9547` | `296,254366` |
| **240** | 4 / v1300, `Q = 8,4000` | `1735,9745` | `115,4400` | `40,0000` (`40,0000` / `0,0000`) | `1891,4145` | `225,168387` |
| **241** | 5 / v37, `Q = 1,0000` | `156,0600` | `240,5000` | `60,0000` (`60,0000` / `0,0000`) | `456,5600` | `456,560000` |

Nas duas quantidades do item 4 a preparação é **a mesma** (`40,0000`) porque as duas cabem no **mesmo lote de `100 m²`**: a diferença de unitário (`296,254366` → `225,168387`) vem de material e tempo crescendo com `Q` sobre uma parcela fixa. É exatamente a leitura corrigida na TAREFA 12 (§11) — e mostra que `setup_stage` é o único componente de preparação do item 4 (`setup_resource = 0,0000`).

## 12. Evidências e como reproduzir

Arquivos em `docs/reports/evidence/TAREFA-14/`:

| Arquivo | Conteúdo |
| --- | --- |
| `gpros-t14-qa.mjs` | roteiro (Chrome headless + CDP, `node --check` limpo) |
| `t14-qa.json` | as **166** asserções (`actual`/`expected` por passo), `quoteId`, `baseline`/`after`, `frozenLines`, `apiCalls`, `unexpectedWrites`, `consoleErrors` |
| `t14-baseline.json` | contagens lidas antes da rodada |
| `t14-qa-run-resumo.md` | **saída integral versionada** (`*.log` é ignorado pelo `.gitignore:62`) + componentes do snapshot |
| `01…06-*.png` | configurações com o pino, rascunho aberto, as três linhas e o rascunho descartado |

```bash
cd docs/reports/evidence/TAREFA-14
node --check gpros-t14-qa.mjs
node gpros-t14-qa.mjs > t14-qa-run.log 2>&1; echo "EXIT=$?"
```

Pré-requisitos: stack de DEV no ar (nginx `:8090` → backend `:8000`), Chrome em `/Applications/Google Chrome.app`, container `gpros_grafica_dev_mysql` e credenciais em `~/.config/gpros-grafica-core/core-credentials.json`.

## 13. Pendências

| ID | Pendência |
| --- | --- |
| **T14-P01** | Cada execução grava em DEV **1** orçamento (descartado), **3** itens, **3** snapshots de custo e **3** de preço. Acumulado até esta rodada: orçamentos **93, 94, 95 e 96** (todos `discarded`) e snapshots append-only correspondentes. Limpeza não é feita pelo roteiro (o histórico é *append-only* por contrato) — decisão de ambiente |
| **T14-P02** | A liberação do item 4 dependeu de **dado de DEV**: `181`/`182`/`183` (herdadas da homologação R13-F4.2) foram inativadas e a configuração **570** foi criada fora do roteiro. Em ambiente novo o `422 configuration.item_multiple_active_versions` da TAREFA 13 §4 volta a bloquear — o roteiro pressupõe o pino já existente |
| **T14-P03** | Não existe *runner* de teste de frontend no produto: a rede de segurança da tela do orçamento é este roteiro CDP (não roda em CI) |
| **T14-P04** | Fora do escopo desta rodada: desconto/acréscimo, frete, condição de pagamento, aprovação e envio do orçamento; e o caminho de **edição** de linha já gravada (aqui só inclusão) |
| **T14-P05** | O roteiro lê o banco por `docker exec` no container de DEV — não roda em ambiente onde o MySQL não esteja exposto dessa forma |
| **T14-P06** | As âncoras ficam **fixas** no roteiro (`319,9547`, `1891,4145`, `456,5600`): mudar ficha, regra de custo ou política de preço em DEV exige atualizar as âncoras com a TAREFA correspondente |

## 14. Declarações

1. **Nenhum arquivo de produto foi alterado nesta tarefa** — backend, frontend, migrations, seeders, rotas e dependências intactos; a entrega é o roteiro de evidência, o JSON da rodada, as capturas e estes dois documentos.
2. **Nenhuma escrita por fora do produto**: as únicas chamadas não seguras foram login, `POST /quotes`, `POST /quotes/{id}/items` (3), `PATCH /quotes/{id}/discard` e `POST /quotes/preview` (6, que não persiste). `unexpectedWrites = []`.
3. **Nenhum número comercial foi calculado pelo roteiro**: custo, preço e markup vêm da resposta da API e do banco; as âncoras vêm das TAREFAS 11/12/13.
4. **Nenhum dado criado além do orçamento da rodada**: o rascunho **#96** termina `discarded`, com os três itens e os seis snapshots preservados (histórico *append-only*).
5. **Nenhum segredo impresso**: a senha é lida de arquivo fora do repositório e o token fica no `localStorage` do navegador headless.
6. **Sem commit, push, deploy ou build** nesta rodada; a publicação fica no commit subsequente da branch `feat/comercial-regra-area`.

