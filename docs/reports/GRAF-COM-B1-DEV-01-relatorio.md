# GRAF-COM-B1-DEV-01 — identificação da funcionalidade B1 pendente no frontend (relatório)

**Entrega:** `GRAF-COM-B1-DEV-01`
**Objeto:** identificar e implementar **a primeira funcionalidade aprovada do B1
(Comercial) ainda pendente** no frontend do DEV, conforme a SPEC
`GRAF-COM-B1-DEV-01`.
**Natureza desta rodada:** **análise de código medida** + **STOP contratual** —
nenhum arquivo de produto foi alterado (§8).
**Data:** 18/11/2026 · **Idioma:** português do Brasil (pt-BR)
**Alteração de backend nesta fase:** **nenhuma**. **Migration criada/aplicada:**
**nenhuma**. **Dependência nova:** **nenhuma**. **`frontend/` alterado:**
**nenhum arquivo**. **Commit/push/deploy:** **não executados**.
**Veredito:** **STOP — não existe funcionalidade B1 aprovada e implementável
pendente no frontend.** A superfície HTTP do B1 em escopo (`CB1-E01`…`CB1-E11`,
12 rotas) tem **consumidor de frontend** para todas as 12 operações, e o único
conjunto sem tela (`CB1-E12`…`CB1-E16`) está atribuído ao **B2** pelo próprio
contrato (`P-B1-23`, §5.7 “**Sem tela nesta fase**”). O que resta aberto é
**decisão de contrato**, **rota inexistente**, **coluna inexistente** ou
**dado ausente** — nenhum desses se resolve escrevendo tela (§6, §7, §11).

---

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-DEV-01-relatorio.md` |
| Revisão | **R0** (emissão) |
| Produto alterado | **nenhum** — `git status --porcelain -- backend` = **54** e `-- frontend` = **24** entradas, **todas herdadas** de fases anteriores não commitadas (ver §8.2) |
| Arquivos criados nesta rodada | **1** — este relatório |
| Suítes/builds executados | **nenhum** — nada executável do produto mudou; as medições são de leitura (§9) |
| Consulta de código | **CodeGraph `mcp__codegraph.codegraph_explore`** (obrigatória pelo `AGENTS.md`) + `grep`/leitura direta para os números que o índice não devolve (§9.1) |
| Veredito | **§12 — STOP** |

### 0.1 CodeGraph (regra obrigatória do `AGENTS.md`)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **disponível e utilizado** — descoberta iniciada pelo índice, antes de qualquer leitura direta |
| Consulta | `ItemConfigurationWorkspace ItemCostRulesSection ItemConfigurationPreviewPanel itemConfigurationService commercial configurations cost-rules pricing-policies` |
| Retorno útil | blast radius de `ItemConfigurationWorkspace` → **2 chamadores** (`configuracoes-comerciais/[id]/page.tsx` e `configuracoes-comerciais/nova/page.tsx`) e o aviso explícito “**⚠️ no covering tests found**”; relações `ItemCostRulesSection → options / conditionUsesOptionSet / costRuleConditionLabel …` (**71 chamadas**); `PricingPolicy` aparece **só** na cadeia de backend |
| Indicador de atualização | a resposta declarou devolver o **fonte corrente em disco** (“verbatim, current on-disk source … re-read from disk on this call”) ⇒ índice **atualizado**; `codegraph sync` **não** foi necessário |
| Ferramentas do CodeGraph utilizadas | `codegraph_explore` (MCP), 1 chamada |
| Complemento por leitura direta | `ItemConfigurationWorkspace.tsx` (docblock 52–71 e 887–903), `ItemCostRulesSection.tsx` (67–103, 787–791, 1007–1041), `ItemConfigurationPreviewPanel.tsx` (191, 444–453), `lib/itemConfiguration.ts` (60–140), `services/itemConfigurationService.ts` (50–283), `QuoteItemConfigurationPresenter.php` (100–176), `ItemConfigurationOptionsService.php` (43–95), `ItemConfigurationService.php:336` — **apenas** para o que o índice truncou ou para confirmar linha exata |

**Nota de método:** esta rodada **não** produziu código porque a identificação
concluiu que **não há o que implementar** dentro do escopo autorizado. O valor
entregue é o **inventário provado** (§3, §4) e a **classificação de cada
bloqueio** (§6), para que o Gerente decida com números em vez de impressão.

---

## 1. Objetivo do encargo e critério de conclusão

| # | Exigência da SPEC `GRAF-COM-B1-DEV-01` | Situação nesta rodada |
|---|---|---|
| 1 | Identificar **a primeira** funcionalidade B1 aprovada e ainda pendente no frontend | **Cumprido** — inventário completo em §3/§4: **0 pendentes** de implementação no escopo |
| 2 | Implementar **somente ela**, reusando contratos/componentes existentes | **Não aplicável** — não há candidato que satisfaça “aprovada **e** pendente **e** implementável em frontend” (§5, §6) |
| 3 | Rodar teste focado + `tsc`/build | **Não executado** — nada executável mudou; os comandos de medição estão em §9 |
| 4 | Se não houver funcionalidade provável **ou** houver decisão de negócio pendente ⇒ **STOP com evidência** | **Cumprido** — §6 (natureza de cada bloqueio), §7 (fundamento), §11 (encaminhamento) |
| 5 | Relatório objetivo (funcionalidade, arquivos, testes, bloqueios, próximo item) | **Este documento** — §12 fecha com o próximo item recomendado |

---

## 2. Fontes de verdade usadas (nenhuma presumida)

| Fonte | O que foi extraído |
|---|---|
| `backend/app/Modules/Commercial/Routes/api.php` | **37 declarações de rota** em **6 prefixos** (medição em §3) |
| `backend/app/Modules/Commercial/Controllers/*` | `archive()` existe **no serviço**, **não** no controller (só docblock, linha 37) |
| `backend/app/Modules/Commercial/Presenters/QuoteItemConfigurationPresenter.php` | envelope de `options`/detalhe e a origem de `technical_sheet.code` (O-01, §6) |
| `frontend/services/itemConfigurationService.ts` | **12 métodos** = 12 operações do B1 (todas as rotas em escopo) |
| `frontend/app/(main)/configuracoes-comerciais/**` | workspace, seção de regras e painel de prévia |
| `frontend/app/(main)/catalogo/page.tsx` | entrada contextual autorizada (`H-1`): `Configurar item` (linhas 340–342) |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` | §5.2.1 (listagem `E03`), §5.2.2 (**`D-UX-01 = b`** + exceção `H-1`, R-1…R-6), §5.6.8/§5.7, §13.8 (**gates `T-HM-01`…`T-HM-05`**) |
| Relatórios de fase `GRAF-COM-B1-*` | `P-01`…`P-07` (FE-01), `FE02-P0x`/`FIX01-P0x` (FE-02), `E08-P0x`, `UXA-P01`…`P07`, `H5-P01`…`P06` (§6) |

---

## 3. Inventário medido — superfície HTTP do Comercial × consumidor no frontend

**Medição (leitura, reprodutível em §9.2):** `Route::prefix` → **6**;
`Route::get|post|put|patch|delete` → **37** declarações.

| Prefixo | Rotas | Linhas em `Routes/api.php` | Consumidor no `frontend/` | Prova |
|---|---:|---|---|---|
| `/api/v1/customers` | 6 | 21–38 | fora do B1 (`services/customerService`), herdado do `GRAF-COM-01` | `grep '/commercial/customers' frontend` → **0** (o serviço usa `/customers`) |
| `/api/v1/catalog/items` | 7 | 52–72 | `frontend/services/catalogService.ts` | `grep '/catalog/items'` → **7** |
| `/api/v1/catalog/categories` | 7 | 80–100 | `frontend/services/catalogService.ts` | `grep '/catalog/categories'` → **7** |
| **`/api/v1/commercial/configurations`** | **8** | 119–147 | `services/itemConfigurationService.ts` (9), `lib/itemConfiguration.ts` (1), `lib/itemConfigurationPreview.ts` (1), `ItemConfigurationPreviewPanel.tsx` (1) | `grep` → **12** ocorrências em **4** arquivos |
| **`/api/v1/commercial/cost-rules`** | **4** | 172–182 | `services/itemConfigurationService.ts` (5), `ItemCostRulesSection.tsx` (1) | `grep` → **6** ocorrências em **2** arquivos |
| **`/api/v1/commercial/pricing-policies`** | **5** | 208–221 | **nenhum** | `grep` → **0**; único arquivo que cita `pricing` é o **comentário** de `ItemCostRulesSection.tsx` (contraste entre recursos) |

### 3.1 As 12 operações do B1 e o método que as consome

`frontend/services/itemConfigurationService.ts` — **283 linhas, 12 métodos**:

| Contrato | Rota | Método (linha) |
|---|---|---|
| `CB1-E01` | `GET /commercial/configurations/permissions` | `permissions()` — 50 |
| `CB1-E02` | `GET /commercial/configurations/options` | `options()` — 68 |
| `CB1-E03` | `GET /commercial/configurations` | `list()` — 79 |
| `CB1-E04` | `POST /commercial/configurations` | `create()` — 122 |
| `CB1-E05` | `GET /commercial/configurations/{id}` | `get()` — 113 |
| `CB1-E06` | `PUT /commercial/configurations/{id}` | `update()` — 132 |
| `CB1-E07` | `POST /commercial/configurations/{id}/preview` | `previewItemCost()` — 156 |
| `CB1-E08` | `POST /commercial/configurations/{id}/copy` | `copyConfiguration()` — 185 |
| `CB1-E09` | `GET /commercial/cost-rules` | `listCostRules()` — 210 |
| `CB1-E10` | `POST /commercial/cost-rules` | `createCostRule()` — 244 |
| `CB1-E10` | `PUT /commercial/cost-rules/{id}` | `updateCostRule()` — 260 |
| `CB1-E11` | `PATCH /commercial/cost-rules/{id}/status` | `toggleCostRuleStatus()` — 273 |

**Leitura:** as **8** rotas de `configurations` e as **4** de `cost-rules` — isto
é, **100% do B1 em escopo** — têm chamador de frontend, um por operação, sem
sobra e sem lacuna.

### 3.2 Rotas de tela existentes (nenhuma a criar)

| Rota de frontend | Arquivo | Papel |
|---|---|---|
| `/configuracoes-comerciais/nova?item=<id>` | `nova/page.tsx:24` | `create` + “Rascunhos deste item” (`E03` filtrada por item) |
| `/configuracoes-comerciais/<id>` | `[id]/page.tsx:24` | `edit` / retomada (`E05`/`E06` + `E07` + `E09`…`E11`) |
| `/catalogo` | `catalogo/page.tsx:340-342` | entrada contextual `Configurar item` (**única** autorizada por `H-1`) |

Ambas as páginas montam **um** componente (`ItemConfigurationWorkspace`, 1.001
linhas), que compõe a prévia (`ItemConfigurationPreviewPanel`, 482) e as regras
(`ItemCostRulesSection`, 1.380). O fluxo A/B soma **5.747 linhas** de frontend
(§9.2).

---

## 4. Cobertura por elemento do contrato

| Elemento | Superfície | Frontend | Evidência da cobertura |
|---|---|---|---|
| `CB1-E01`…`E06` | configuração de item | **sim** | `FE-01` (workspace) + `FE-01-HOM-01`/`FE-01-HOM-02` e os relatórios `FE-01-HOM-DATA-01` (+`-FIX-01`) e `FE-01-HOM-ISO-01` |
| `CB1-E07` | `preview` | **sim** | `F7-H3` (painel, `#preview-totals`, `#preview-stages`, `#preview-applied-rules`) + `HOM-B1-FLUXO-01` (total `456,56` conferido na tela) |
| `CB1-E08` | `copy` | **sim** | `E08` (botão `#configuration-copy`, `AlertDialog`, flash, rascunho `#12`) |
| `CB1-E09` | listagem de regras | **sim** | `FE-02` + `FIX-01` (45/45 com dados reais) |
| `CB1-E10` | criar/editar regra | **sim** | idem — `POST` 201 e `PUT` 200 persistidos, 29 chaves completas |
| `CB1-E11` | ligar/desligar | **sim** | idem — `PATCH` 200 nos dois sentidos |
| `CB1-E12`…`E16` | política de preço | **não, por contrato** | §5.7 linha 1767 “**Sem tela nesta fase**”; `P-B1-23` atribui ao **B2** |
| `T-HM-01` | catálogo → criar → prévia | **homologado** | `HOM-B1-FLUXO-01` (V0/V1/V3/V4) |
| `T-HM-02` | regra de área altera consumo | **implementado, não homologado em tela** | depende de cenário (§6, `H5-P02`/`FIX01-P02`); nenhum código falta |
| `T-HM-03` | bloqueio D-2 exibido | **implementado, bloqueado por dados** | `H5-P02`: 0 materiais sem custo e 8/8 versões ativas prontas |
| `T-HM-04` | zero escrita | **homologado** | `HOM-B1-FLUXO-01` V7: só 3 `POST` (`login`, `configurations`, `preview`) |
| `T-HM-05` | `consoleErrors`/`apiErrors` = 0 | **homologado** | idem, V7 |

---

## 5. Candidatos examinados e **descartados** (com a evidência do descarte)

Foram examinados **todos** os itens que relatórios anteriores deixaram como
“pendência”. Nenhum sobrevive ao filtro “aprovado **e** pendente **e**
implementável em frontend **sem** decisão nova”.

### 5.1 `option_ids` / `attribute_option_in` — **já implementado nos dois lados**

Havia a suspeita de que a condição por opção de atributo não fosse gravável pela
tela. **Refutada por código:**

| Lado | Evidência |
|---|---|
| Backend (entrada) | `StoreItemCostRuleRequest.php:94` (`option_ids` na lista aceita), `:133-134` (regra `array`/`integer min:1`), `:265` (repassado em `payload()`); `ItemCostRuleService.php:63-66` (docblock: “não é coluna … é gravado em” pivot), `:214` e `:288` (criação e atualização chamam `assertOptionSet`) |
| Backend (leitura) | `ItemCostRulePresenter.php:152` — espelho `[{ id, label }]` (“`D-4`”) |
| Backend (coerência) | `ItemCostRuleService.php:740-765` — `option_ids` com condição que não é de conjunto responde `rule_condition_invalid` |
| Contrato FE | `frontend/lib/itemCostRule.ts` normaliza `option_ids` no payload |
| Tela | `ItemCostRulesSection.tsx:1007-1041` — seletor múltiplo de opções, visível só quando a condição usa conjunto de opções (`conditionUsesOptionSet`) |

⇒ **nada a fazer**. O item sai da lista de pendências de frontend.

### 5.2 `CB1-E12`…`E16` (`pricing-policies`) — **fora do B1 por contrato**

5 rotas existem no backend (`Routes/api.php:208-221`) e **nenhum** consumidor no
frontend (`grep` → **0**). Não é lacuna: §5.7 linha 1767 diz “**Sem tela nesta
fase**” e `P-B1-23` atribui essas telas ao **B2**. Implementá-las agora seria
**ampliar escopo** — proibido pela SPEC.

### 5.3 Listagem administrativa “todas as configurações” — **proibida**

`D-UX-01 = b` + exceção `H-1` (§5.2.2, R-1…R-6) determinam que o acesso é
**contextual** (`Catalogo → Configurar item`) e que `E03` só é usada **filtrada
por item** (“Rascunhos deste item”). Criar índice administrativo seria violação
direta de R-3/R-6 — e o CodeGraph confirma que só existem **2** chamadores do
workspace (§0.1).

### 5.4 “Aba de regras em `/configuracoes-comerciais/nova`” — **decisão de produto pendente**

`ItemConfigurationWorkspace.tsx:887-903` só renderiza prévia e regras quando já
existe `configuration` (id) — prévia em 888–895, regras em 897–903 —, e o
formulário de `CB1-E10` documenta suas recusas em `ItemCostRulesSection.tsx:787-791`.
Renderizar `E09`…`E11` em modo criação exigiria **fixar** uma versão de ficha
antes do `POST` — o que inverte `§5.5` (a versão é **pinada na criação** pelo
servidor). Alternativa possível (versão fixa + `options`) é **decisão de contrato**, não de
engenharia: não consta da SPEC e precisa de errata em §5.5 — ver `DEV01-P06`
(§11).

### 5.5 Contador/aba na listagem, `total` na prévia, filtros novos — **exigem contrato**

Cada um implica campo novo em `E03`/`E07` ou nova chave de envelope; o contrato
não os define, e inventá-los no frontend contradiz `DA-03`/§11 (nada presumido).

---

## 6. Pendências abertas — **e a natureza de cada bloqueio**

Nenhuma destas é “tela faltando”. A coluna **Natureza** é o que decide quem
destrava a fase.

| ID | Origem | O que falta, medido | Natureza | Bloqueia o B1? |
|---|---|---|---|---|
| `P-05` / `UXA-P04` | FE-01 §P-05; UXA-P04 | `ItemConfigurationService::archive()` **existe** (`Services/ItemConfigurationService.php:336`) e o controller só o **cita em docblock** (`Controllers/ItemConfigurationController.php:37`); **0** rotas (`grep` no prefixo: 8 rotas, nenhuma de arquivamento) | **ROTA + DECISÃO DE CONTRATO** (§5.1/§5.2 não preveem transição de estado da configuração) | **não** — descartar/arquivar não está no B1 aprovado |
| `P-04` | FE-01 §P-04 | `options` devolve **só** item ativo **com ≥1 versão ativa** (`ItemConfigurationOptionsService::items():51-54`); com **2+** versões o item vem com `technical_sheet: null` (`Presenter:116`) e a tela não o oferece | **CONTRATO/BACKEND** (R4 de §8.2: “nenhuma é eleita”) | **não** — comportamento **declarado** |
| `UXA-P02` | UX-ACEITE-01 | “Copiada de #ID” exigiria coluna `copied_from_configuration_id` + presenter | **BACKEND (schema + presenter)** | **não** — cosmético, não previsto |
| `H5-P02` | F7-H5 | `T-HM-03` (bloqueio D-2) e `T-HM-02` não homologáveis: **0** materiais sem custo, **8/8** versões ativas prontas | **DADOS** (cenário de homologação) | **não** — tela já exibe o bloqueio quando ele ocorre (`C1/H01`) |
| `O-01` | HOM-B1-FLUXO-01 §9 | `technical_sheet.code`/`name` saem `null` em `options`: `Presenter:167-168` lê `$version->sheet?->code/name`, e a relação é carregada **com colunas restritas** — `with('sheet:id,catalog_item_id')` (`ItemConfigurationOptionsService.php:80`) | **BACKEND (presenter/consulta)** — projeção de coluna insuficiente | **não** — a tela de criação **não** exibe código/name da versão |
| `FIX01-P01…P05`, `FE02-P0x`, `E08-P03`, `F7-H3-P0x` | relatórios | **já encerradas** nas respectivas fases (ver §6.1) | — | — |

### 6.1 Pendências de fase **já encerradas** (não confundir com trabalho futuro)

| ID | Fase que encerrou | Estado |
|---|---|---|
| `FIX01-P01`…`P05` | `GRAF-COM-B1-FE-02-FIX-01` | fechadas — a fase reexecutou 45/45 com dados reais e fechou o rótulo de opção de atributo |
| `FE02-P01`, `FE02-P03` | `GRAF-COM-B1-FE-02` | fechadas (o `P-02` — sem runner de componente — **segue aberto** e é de **infra de teste**, não de tela) |
| `P-01`, `P-03`, `P-06` | `GRAF-COM-B1-FE-01` | fechadas (`P-02`: sem runner de teste de componente — infraestrutura) |
| `E08-P01`…`P02` | `GRAF-COM-B1-E08` | fechadas |
| `F7-H3-P01` | `GRAF-COM-B1-F7-H3` | registrada pelo relatório da própria fase como **pendência de dado** (não de tela) — ver §6, `H5-P02` |

**Consequência:** a única família de pendência “de frontend” que resta é a de
**infraestrutura de teste de componente** (`P-02`/`UXA-P03`/`F3-R02`), que
**reaparece em toda fase** e nunca foi autorizada — o CodeGraph a confirma para
`ItemConfigurationWorkspace` (“no covering tests found”, §0.1).

---

## 7. Por que **STOP** — e não uma implementação oportunista

| Fundamento | Aplicação |
|---|---|
| SPEC `GRAF-COM-B1-DEV-01`, item 4 | “se **não houver** funcionalidade provável **ou** houver decisão de negócio pendente ⇒ STOP com evidência” — **as duas condições ocorrem**: não há funcionalidade pendente **e** os restos exigem decisão, rota ou dado (`P-05`, `P-04`, `UXA-P02`, `O-01`, `H5-P02`) |
| §5.7 linha 1767 + `P-B1-23` | `E12`…`E16` estão **atribuídas ao B2**; fazê-las agora seria **ampliar escopo**, o que a própria SPEC proíbe |
| `D-UX-01 = b`, `H-1`, R-1…R-6 (§5.2.2) | proíbem listagem administrativa; a única entrada é contextual — logo “criar tela nova” também está fechado |
| §5.5 (versão pinada **na criação**) | impede renderizar `E09`…`E11` em modo criação sem antes fixar a versão — **decisão de contrato** |
| `DA-03` / §11 (arq. `GRAF-COM-01-B`) | nada pode ser presumido no frontend: contador, filtros novos, `total` avulso e “Copiada de #” exigiriam **inventar** campo |
| `P1` (motor é a autoridade do custo) | qualquer cálculo/validação de custo na tela duplicaria o motor — proibido |
| Contenção (§8) | sem rota de arquivamento, sem coluna, sem dado, **não existe** código de produto a escrever |

**Formulação curta:** o B1 **está entregue no frontend** para tudo o que o
contrato aprovou; o que resta **não é frontend**. Escrever tela agora produziria
ou (a) violação de `D-UX-01`/§5.7, ou (b) espelho de campo inexistente, ou (c)
`PATCH` sem rota — os três piores que “não entregar”.

---

## 8. Contenção — o que **não** foi feito (e a prova)

### 8.1 Escopo respeitado

| Proibição | Verificação |
|---|---|
| Alterar `frontend/` | `git status --porcelain -- frontend` = **24** entradas, **todas herdadas** (nenhuma criada nesta rodada); nenhuma chamada de `editor` em `frontend/`; nenhum `mtime` novo (§8.4) |
| Alterar `backend/` | `git status --porcelain -- backend` = **54** entradas, herdadas; nenhuma chamada de `editor` em `backend/` |
| Migration / schema | **nenhuma** criada, **nenhuma** aplicada; nenhum acesso a banco nesta rodada |
| Dependência / `package.json` / `composer.json` | **intocados** |
| Suíte/build | **não executados** — nada executável mudou (§9.3) |
| Commit / push / deploy | **não executados** |

### 8.2 Estado da árvore (medido)

`git status --porcelain` → **302** entradas: `backend` **54**, `frontend` **24**,
`docs` **223**, `AGENTS.md` **1**. Esta rodada **acrescenta 1** (`docs/reports/
GRAF-COM-B1-DEV-01-relatorio.md`) e **não modifica** nenhuma das 302 existentes.

### 8.3 Declarações

1. **Não** houve implementação de código de produto, teste, migration, seeder,
   configuração ou dependência nesta rodada.
2. **Não** houve consulta ao banco de dados (nem leitura) — os números de dados
   citados vêm dos relatórios `F7-H5`/`HOM-B1-FLUXO-01` e estão **atribuídos**
   a eles, não remedidos aqui.
3. **Não** houve commit, push, deploy, build ou execução de suíte.
4. As únicas operações de escrita foram **1 arquivo `.md`** (este relatório) e
   **1 arquivo temporário** fora do repositório (`/tmp/rotas-commercial.txt`).

### 8.4 Prova por `mtime` (que o produto **não** foi tocado nesta rodada)

```bash
find backend frontend -type f -newermt '2026-11-18 00:00' \
  \( -name '*.php' -o -name '*.ts' -o -name '*.tsx' -o -name '*.css' \
     -o -name '*.json' -o -name '*.mjs' \)      # 6 arquivos, nenhum desta rodada
date                                            # Wed Nov 18 15:50:14 -03 2026
```

| Arquivo | `mtime` | Interpretação |
|---|---|---|
| `frontend/app/(main)/configuracoes-comerciais/ItemConfigurationWorkspace.tsx` | 18/11 **10:24** | anterior a esta rodada (iniciada ~15:4x) |
| `frontend/lib/itemConfiguration.ts` | 18/11 **10:24** | idem |
| `frontend/tests/itemConfiguration.test.mjs` | 18/11 **10:12** | idem |
| `frontend/tests/itemConfigurationCopy.test.mjs` | 18/11 **08:27** | idem |
| `frontend/package.json` | 18/11 **08:27** | idem |
| `frontend/services/itemConfigurationService.ts` | 18/11 **08:25** | idem |

Nenhum `.php`, `.ts`, `.tsx`, `.css` ou `.mjs` recebeu `mtime` posterior ao
início desta rodada ⇒ os **6** arquivos com data de hoje são **herdados** do
trabalho anterior do mesmo dia, e as **24** entradas de `frontend/` no
`git status` continuam sendo o estado de partida.

---

## 9. Reprodutibilidade das medições

### 9.1 CodeGraph

`mcp__codegraph.codegraph_explore` com a consulta do §0.1 — retornou blast radius,
relações e aviso de ausência de teste de cobertura; índice **atualizado** (fonte
re-lida do disco na chamada), `codegraph sync` **desnecessário**.

### 9.2 Comandos de leitura executados (nenhum altera estado do produto)

```bash
# 1) superfície HTTP do Comercial
grep -c 'Route::prefix' backend/app/Modules/Commercial/Routes/api.php   # 6
grep -cE 'Route::(get|post|put|patch|delete)\(' \
     backend/app/Modules/Commercial/Routes/api.php                      # 37
grep -nE 'Route::(get|post|put|patch|delete)\(' \
     backend/app/Modules/Commercial/Routes/api.php

# 2) consumidores no frontend (por prefixo)
for p in '/commercial/configurations' '/commercial/cost-rules' \
         '/commercial/pricing-policies' '/commercial/customers' \
         '/catalog/items' '/catalog/categories'; do
  grep -rn --include='*.ts' --include='*.tsx' --exclude-dir=.next -- "$p" frontend | wc -l
done   # -> 12 / 6 / 0 / 0 / 7 / 7

# 3) métodos do serviço de frontend (12)
grep -nE '^  async [a-zA-Z]+\(' frontend/services/itemConfigurationService.ts

# 4) tamanho do fluxo (7 arquivos -> 5.747 linhas)
wc -l frontend/app/\(main\)/configuracoes-comerciais/*.tsx \
      frontend/services/itemConfigurationService.ts \
      frontend/lib/itemConfiguration.ts frontend/lib/itemCostRule.ts \
      frontend/lib/itemConfigurationPreview.ts
# 1.001 + 1.380 + 482 + 283 + 912 + 1.134 + 555 = 5.747

# 5) testes puros existentes (4 scripts npm / 2.181 linhas)
grep -n 'test:item' frontend/package.json
wc -l frontend/tests/itemConfiguration.test.mjs frontend/tests/itemCostRule.test.mjs \
      frontend/tests/itemConfigurationPreview.test.mjs \
      frontend/tests/itemConfigurationCopy.test.mjs

# 6) arquivamento sem rota
grep -n 'archive' backend/app/Modules/Commercial/Controllers/ItemConfigurationController.php
# -> só o docblock da linha 37
grep -n 'public function archive' \
     backend/app/Modules/Commercial/Services/ItemConfigurationService.php   # 336

# 7) contenção
git status --porcelain | wc -l              # 302
git status --porcelain -- backend | wc -l   # 54 (herdado)
git status --porcelain -- frontend | wc -l  # 24 (herdado)
```

### 9.3 Por que **nenhuma** suíte foi executada

Nenhum arquivo executável do produto mudou (§8): não há `diff` em `backend/` nem
em `frontend/` atribuível a esta rodada. Rodar `tsc`/`next build`/`phpunit`
mediria o estado **herdado**, já validado por `FE-01-HOM-02`, `FE-02-FIX-01`,
`E08`, `F7-H3/H4/H5`, `HOM-B1-FLUXO-01` e `UX-ACEITE-01` — e não esta entrega.
O registro existe para que a ausência de execução não seja lida como omissão.

---

## 10. Efeito de **não** implementar agora

| Item | Efeito hoje | Gravidade |
|---|---|---|
| `P-05` (arquivar configuração) | não há como descartar/arquivar pela tela; o registro só muda por `update` | **média** — operacional, mas **fora** do contrato do B1 |
| `O-01` (`technical_sheet.code = null` em `options`) | a tela de criação não mostra código/nome da versão pinada | **baixa** — a tela não depende desses campos |
| `UXA-P02` (“Copiada de #ID”) | não se vê a origem da cópia | **baixa** — cosmético |
| `H5-P02`/`T-HM-02`/`T-HM-03` | gates de homologação sem cenário de dados | **média** — impede **fechar** a homologação, não usar o produto |
| `E12`…`E16` (política de preço) | sem tela; a API existe | **planejado** — é o **B2** |

Nenhum desses impede o uso do B1 no DEV: o fluxo `catálogo → configurar → compor
→ prévia → regra → ligar/desligar → copiar` está completo e homologado.

---

## 11. Encaminhamento recomendado ao Gerente

Seis caminhos possíveis, com custo e risco. **A recomendação é a ordem
`DEV01-P04 → P02 → P01 → P03 → P05`** (nenhuma escrita de produto nesta rodada);
`DEV01-P06` só entra se o Gerente quiser regra **antes** de salvar a configuração.

| ID | Ação | Esforço | Risco / observação |
|---|---|---|---|
| **`DEV01-P01`** | **Autorizar `PATCH /commercial/configurations/{id}/status`** (arquivamento), reusando `ItemConfigurationService::archive()` já pronto (`:336`), + ação na tela | **baixo** no backend / **médio** no frontend | **exige errata de contrato**: §5.1/§5.2 não preveem transição de estado da configuração — é o **único** resto que vira funcionalidade real com pouco esforço |
| **`DEV01-P02`** | **Corrigir `O-01`** — incluir `code`,`name` na projeção `with('sheet:…')` de `ItemConfigurationOptionsService.php:80` | **muito baixo** | é **backend** (1 linha de consulta), não frontend |
| **`DEV01-P03`** | **Homologar `T-HM-02`** com cenário de regra aprovado pelo Gerente | **baixo** | precisa de **dado de teste** autorizado (regra real + material com custo); hoje bloqueado por decisão de dados |
| **`DEV01-P04`** | **Confirmar `E12`…`E16` no B2** (derrogação formal do B1) ou **promovê-las a fase própria** | decisão | se o Gerente quiser política de preço **na** B1, é fase nova — com contrato e tela |
| **`DEV01-P05`** | **Autorizar infra de teste de componente** (`P-02`/`UXA-P03`) | **médio** | destrava a lacuna que **toda** fase da B1 registra e o CodeGraph confirma (§0.1) |
| **`DEV01-P06`** | **Renderizar `E09`…`E11` também em modo criação**, fixando a versão de ficha antes do `POST` | **médio/alto** | **risco contratual**: inverte §5.5 (“versão pinada **na criação** pelo servidor”) e exige errata; é a única forma de “regra antes de salvar” |

**Recomendação final (ordem):**

1. **`DEV01-P04`** — fechar a dúvida de escopo do B1 (1 decisão, custo zero de código).
2. **`DEV01-P02`** — 1 linha de backend; remove defeito aberto desde `HOM-B1-FLUXO-01`.
3. **`DEV01-P01`** — única funcionalidade nova plausível; **precisa de errata** antes.
4. **`DEV01-P03`** — fechar homologação quando houver dado autorizado.
5. **`DEV01-P05`** — tratar como fase de **infraestrutura**, não como “tela”.

Com isso o **B1 fica declarado concluído no frontend** (fato medido em §3/§4) e
o **B2** começa com escopo limpo.

---

## 12. Veredito

**STOP — com inventário completo e nenhuma alteração de produto.**

| Pergunta do Gerente | Resposta medida |
|---|---|
| “Falta alguma tela do B1?” | **Não.** As 12 operações em escopo (`E01`…`E11`) têm método e tela (§3.1); as 5 restantes (`E12`…`E16`) são **B2** por contrato (§5.2) |
| “O que ainda está aberto?” | **5** itens, **nenhum de frontend**: rota ausente (`P-05`), decisão de contrato (§5.5), backend/presenter (`P-04`, `O-01`, `UXA-P02`), dados (`H5-P02`) — §6 |
| “Qual o próximo item?” | **`DEV01-P04`** (confirmar B2/derrogação de `E12`…`E16`) e, se o Gerente quiser uma entrega de código já, **`DEV01-P01`** (arquivamento, com errata) ou **`DEV01-P02`** (1 linha, backend) — §11 |
| “O B1 está pronto no frontend?” | **Sim, no que o contrato aprovou** — homologado em `HOM-B1-FLUXO-01`, `FE-02-FIX-01`, `E08`, `F7-H3/H4/H5` e `UX-ACEITE-01` |

**Arquivos desta entrega:** `docs/reports/GRAF-COM-B1-DEV-01-relatorio.md`
(este documento). **Nenhum** arquivo de produto, teste, migration, seeder,
dependência, configuração ou `frontend/` foi tocado; **sem** commit, push,
deploy, build ou suíte.

---

## Anexo A — Índice de evidências por fase (contagem de arquivos em `docs/reports/evidence/`)

| Diretório | Arquivos | Cobre |
|---|---:|---|
| `GRAF-COM-B1-FE-01` | 1 | workspace de configuração (`E01`…`E06`) |
| `GRAF-COM-B1-FE-01-HOM-01` | 6 | homologação `E04`/`E05` |
| `GRAF-COM-B1-FE-01-HOM-02` | 45 | homologação ampliada (inclui as rodadas `HOM-DATA-01`/`-FIX-01` e `HOM-ISO-01`) |
| `GRAF-COM-B1-FE-02` | 13 | regras `E09`…`E11` |
| `GRAF-COM-B1-FE-02-FIX-01` | 25 | regras com dados reais (45/45) |
| `GRAF-COM-B1-E08` | 9 | cópia (`E08`) |
| `GRAF-COM-B1-F7-H3` | 10 | prévia (`E07`) |
| `GRAF-COM-B1-F7-H4` | 14 | prévia com substituições/regras |
| `GRAF-COM-B1-F7-H5` | 27 | gates `T-HM-*` (dados) |
| `GRAF-COM-B1-UX-ACEITE-01` | 13 | aceite de UX (`UXA-P01`…`P07`) |
| `GRAF-COM-B1-HOM-B1-FLUXO-01` | 7 | fluxo ponta a ponta na tela |

## Anexo B — Vocabulário usado neste relatório

| Sigla | Significado |
|---|---|
| `E01`…`E16` | elementos do contrato do B1 (`CB1-E01`…`CB1-E16`) |
| `T-HM-01`…`05` | gates de homologação do B1 (§13.8 do `ARQ-02`) |
| `D-2`, `D-4`, `D-UX-01`, `H-1`, `R-1`…`R-6` | decisões e restrições do `GRAF-COM-B1-ARQ-02` |
| `P-0x`, `FE02-P0x`, `FIX01-P0x`, `H5-P0x`, `UXA-P0x`, `E08-P0x` | pendências registradas nas fases correspondentes |
| `DEV01-P0x` | encaminhamentos **novos** propostos nesta rodada (§11) |

