# SPEC GRAF-COM-B1-F7-H5 — Sonda de auditoria do `H4-P07` e classificação do `T-HM-03`

**Relatório de homologação complementar — prova da sonda corrigida e classificação medida do cenário de bloqueio de custo**

| Campo | Valor |
| --- | --- |
| SPEC | `GRAF-COM-B1-F7-H5` — fechar as duas pendências de prova herdadas do `GRAF-COM-B1-F7-H4` |
| Pendências tratadas | **`H4-P07`** (sonda de auditoria que media nada) e **`T-HM-03`** (cenário de bloqueio de custo, então `SKIP`) |
| Contrato de origem | `GRAF-COM-B1-ARQ-02` §5.2 (`CB1-08`…`CB1-11`), §5.4 (`CB1-E07`) e §8.5 |
| Natureza da fase | **Homologação** — **nenhum** arquivo de produto alterado (`backend/` e `frontend/` intocados) |
| Veredito | **PASS** — `H4-P07` **APROVADO** (sonda nova detecta evento real, `33/33` asserções) · `T-HM-03` **BLOQUEADO POR DADOS** (medido, não suposto) |
| Data / execução | 18 de Novembro de 2026, 13:10 (BRT) — `2026-11-18T16:10:36.201Z` → `16:10:38.403Z` |
| Ambiente | DEV — `http://localhost:8090`, empresa 2, container `gpros_grafica_dev_backend` |
| Escrita de negócio na rodada válida | **1** (`POST /api/v1/commercial/configurations` → rascunho **#18**), autorizada pela SPEC §5 |
| Escritas acumuladas da fase | **3** — `#16` e `#17` nas tentativas 1 e 2, reprovadas por **defeito do próprio roteiro** (§7) |
| Migration / dependência nova | **nenhuma** |
| Commit / push / deploy | **não executados** (proibidos pela fase) |
| B2 / FE-02 | **não iniciados**, preservados |

---

## §0 Veredito

As duas pendências herdadas do H4 estavam **abertas por falta de prova**, não por defeito de produto.
Esta fase fecha as duas — mas com resultados **diferentes entre si**, e a diferença é o conteúdo do
relatório:

1. **`H4-P07` — RESOLVIDO (`APROVADO`).** A sonda de auditoria foi reescrita para tirar o piso do
   **baseline** (antes da criação) em vez de tirá-lo depois, e para **recusar coleção vazia**. A
   rodada válida criou **um** rascunho (`#18`), a consulta `id > 1791` devolveu **exatamente 1**
   linha (`audit_log` **#1792**) e as **18 asserções** da Etapa A (`A0`…`A17`) foram executadas e
   aprovadas contra **três fontes independentes**: o `after_json` do evento, a linha do banco e a
   resposta `GET` do recurso criado. **`33/33` asserções · `RESULTADO PASS · EXIT=0`.**
2. **`T-HM-03` — CLASSIFICADO `BLOQUEADO POR DADOS` (por medição).** O cenário exige um bloqueio
   **real** do motor (`422 cost.blocked`). Mediu-se **tudo** o que poderia produzi-lo no DEV:
   **13** configurações existentes → prévia `200 pronta` nas 13; **2** versões pinadas (ficha
   30/v35 e ficha 32/v37) → `200 pronta`; **8** versões ativas em **7** fichas → `200 pronta` nas
   8; **0** materiais com custo zero ou nulo (gatilho do `D-2`). Não existe, hoje, caminho de dados
   que devolva `cost.blocked` — logo a exibição do bloqueio **não é exercitável** sem forjar
   resposta, o que a fase proíbe.

O que sustenta a aprovação do item 1 **não é** o `PASS` do roteiro, e sim o **controle negativo
NC-1** (§4): reproduzindo o piso do defeito (`MAX(id)` = `1792`) a consulta devolve **0 linhas** e a
sonda antiga aprovaria **sem executar nenhuma asserção de campo**; com o piso do baseline (`1791`)
o evento aparece. Sem esse controle, o `PASS` poderia ser tautológico — que é exatamente o defeito
que o `H4-P07` denunciou.

Três ressalvas, declaradas e não maquiadas:

1. **Três rascunhos no DEV nesta fase** (`#16`, `#17`, `#18`). As tentativas 1 e 2 foram reprovadas
   por **defeitos do próprio roteiro** (§7) e cada uma já havia criado seu rascunho antes de
   falhar — o mesmo padrão que o H4 sofreu. Não existe rota de `DELETE`/encerramento de
   configuração no B1, então **nada foi removido**: a limpeza seria ato de dados, fora do contrato
   do roteiro (`H5-P01`). Os três passaram a integrar a lista congelada; os cinco anteriores
   (`#13`…`#17`) estão provados intactos linha a linha (§6.3) e `#18` é a criação declarada.
2. **O rótulo da asserção `C7` foi corrigido depois da rodada** (§7, defeito `D-5`): a asserção
   passou a nomear os cinco rascunhos protegidos em vez de três. A **expressão avaliada não mudou**
   — ela já iterava `PROTECTED_DRAFTS` —, e a integridade dos cinco rascunhos foi comprovada por
   leitura direta dos baselines (`f7h5-rascunhos-intactos.txt`), não pelo rótulo.
3. **A sonda de versões ativas (§5.3) é um roteiro separado**, executado **depois** da rodada
   válida. Ele só faz `SELECT` e `GET` de custo; nada nele escreve. A ordem está registrada para
   que ninguém leia o inventário de 8 versões como se tivesse sido medido durante a rodada.

---

## §1 Entregáveis

| Arquivo | Conteúdo |
| --- | --- |
| `docs/reports/evidence/GRAF-COM-B1-F7-H5/gpros-f7h5-qa.mjs` | **587 linhas** (30.439 bytes) — roteiro principal: sondas de baseline, Etapa B (classificação), Etapa A (sonda de auditoria), contenção C1…C9, Git, veredito. Sem dependência nova (`node --check` `EXIT=0`) |
| `…/gpros-f7h5-nc1-piso.mjs` | **104 linhas** — controle negativo NC-1 do piso da sonda. Sem HTTP, sem escrita: só `SELECT` |
| `…/gpros-f7h5-versoes-ativas.mjs` | **140 linhas** — inventário de todas as versões ativas medidas pelo motor (leitura) |
| `…/f7h5-qa.json` | 22.126 bytes — `33` asserções, evento validado, inventário, prévias, deltas, Git, escritas |
| `…/f7h5-qa-run.txt` | saída da rodada válida (`H4-P07: APROVADO`, `33/33`, `EXIT=0`) |
| `…/f7h5-audit-evento.json` | o evento real lido por fora (`#1792`, `quote_item_configuration.created`, `entity_id 18`, `origin api`) |
| `…/f7h5-diff.json` | delta do baseline: `preview: []` e, na criação, **só** `quote_item_configurations.18` + `audit_log` 197 → 198 |
| `…/f7h5-baseline-antes.tsv` · `…-antes-preview.tsv` · `…-depois.tsv` · `…-depois-criacao.tsv` | 20.560 / 20.560 / 20.872 / 20.872 bytes — sondas somente-leitura no MySQL de DEV |
| `…/f7h5-git-antes.txt` · `…/f7h5-git-depois.txt` | 300 entradas — `git status --porcelain` antes e depois: **idênticos** (`diff` vazio) |
| `…/f7h5-git-pos-relatorio.txt` | `diff` entre o snapshot final e o estado atual: a **única** diferença é este relatório |
| `…/f7h5-git-status-uall.txt` | status granular (`-uall`) da pasta de evidências |
| `…/f7h5-rascunhos-intactos.txt` | prova, linha a linha, de que `#13`…`#17` estão **idênticos** antes × depois |
| `…/f7h5-nc1.json` · `…/f7h5-nc1-run.txt` | controle negativo do piso (`6/6`, `EXIT=0`) |
| `…/f7h5-versoes-ativas.json` · `…-run.txt` | **8** versões ativas × motor: `{"pronta": 8}`; `cenario_alcancavel: false` |
| `…/f7h5-qa-tentativa1.json` · `…/f7h5-qa-tentativa2.json` (+ `*-run-tentativa1/2.txt`, `f7h5-audit-evento-tentativa1.json`, `f7h5-diff-tentativa1.json`, `f7h5-baseline-depois-tentativa1.tsv`) | arquivo das duas tentativas reprovadas — **preservado** como prova dos defeitos `D-1`…`D-4` (§7) |
| `docs/reports/GRAF-COM-B1-F7-H5-relatorio.md` | este relatório |

---

## §2 Escopo e limites

**Autorizado pela SPEC:** provar o `H4-P07` com **uma** escrita de negócio
(`POST /api/v1/commercial/configurations`) e classificar o `T-HM-03` por medição.

**Não autorizado (e não feito):** alterar código de produto, migration, seeder, dependência,
`frontend/`; tocar nos rascunhos `#13`/`#14`/`#15`; forjar resposta de API para “produzir” bloqueio;
`PUT`/`PATCH`/`DELETE`; commit, push, deploy; iniciar B2.

**Escrita acumulada:** 3 rascunhos (`#16`, `#17`, `#18`), dos quais **2 são resíduo** de tentativas
reprovadas por defeito do roteiro (§7). A criação de cada um foi **inevitável** para a tentativa
correspondente, porque a prova do `H4-P07` consiste justamente em criar um recurso e verificar se a
sonda o encontra — não existe versão da prova sem escrita.

---

## §3 `H4-P07` — a sonda de auditoria (defeito, correção e prova)

### 3.1 O defeito herdado

O H4 fechou com `audit: []` e **duas asserções de auditoria que mediam nada**: o piso da consulta era
o `audit_log.id` **máximo medido depois da criação**, e a consulta perguntava `id > piso`. Como o
próprio evento da criação já estava abaixo do piso, a janela ficava **vazia** — e uma coleção vazia
faz qualquer `forEach` de asserção não executar nada, produzindo “aprovado” sem olhar nada. O H4
declarou isso (`H4-P07`) em vez de contabilizar como prova.

### 3.2 A correção na sonda

Três mudanças de semântica, todas no roteiro (nada no produto):

1. **piso do baseline** — o `MAX(id)` é medido **antes** da criação (`A0`: `piso = 1791`) e a
   consulta passa a ser `id > 1791`, que é a pergunta correta “o que apareceu *depois* que eu
   comecei?”;
2. **recusa de coleção vazia** — `A2` exige `auditRows.length > 0`; sem evento, a sonda **reprova**
   em vez de aprovar por vacuidade;
3. **cardinalidade explícita** — `A3` exige **exatamente 1** evento
   `quote_item_configuration.created` na janela e `A4` exige que **nenhum outro** evento exista,
   para que a prova não passe “achando” um evento alheio.

### 3.3 O que a rodada válida provou (A0…A17)

| Grupo | Asserções | Resultado |
| --- | --- | --- |
| Piso e criação | `A0` piso = `1791`; `A1` `POST` → `201` com `id` | ok |
| Janela | `A2` coleção **não vazia**; `A3` exatamente **1** `quote_item_configuration.created`; `A4` nenhum outro evento | ok |
| Identidade | `A5` `entity_id` = novo rascunho (`18`); `A6` `entity` = `quote_item_configuration`; `A7` `company_id` = o da configuração; `A8` `origin` = `api`; `A9` `before_json` **nulo** (criação, não alteração) | ok |
| Conteúdo | `A10` `after_json` é objeto válido; `A11` traz o item (`5`); `A12` traz a versão pinada pelo servidor (`37`); `A13` traz as medidas (`0,8500 × 0,4500`); `A14` `draft` e sem vínculo com orçamento; `A15` `archived_at` nulo e escolhas vazias | ok |
| Consistência cruzada | `A16` `after_json` × **linha do banco**; `A17` `after_json` × **resposta `GET` do recurso criado** | ok |

Evento real (`f7h5-audit-evento.json`):

```json
{ "id": 1792, "company_id": 2, "user_id": 2,
  "action": "quote_item_configuration.created", "entity": "quote_item_configuration",
  "entity_id": 18, "before_json": null, "origin": "api",
  "after_json": { "status": "draft", "choices": [], "width_m": "0.8500", "height_m": "0.4500",
                  "archived_at": null, "catalog_item_id": 5, "linked_to_quote_item": false,
                  "technical_sheet_version_id": 37 },
  "created_at": "2026-11-18 13:10:37" }
```

A leitura foi feita **fora** do código de produto (tinker + `SELECT` na tabela `audit_log`), para que
“o evento existe” não dependa de o próprio produto afirmar que existe.

### 3.4 Delta da rodada

`f7h5-diff.json` mostra **exatamente** o que a rodada mudou:

| Janela | Chaves alteradas |
| --- | --- |
| antes → **prévia** (13 configurações) | **nenhuma** (`preview: []`) — a prévia é `POST` mas **não persiste** |
| antes → **depois** da criação | `linha.quote_item_configurations.18` (nasceu), `totais.quote_item_configurations` 13 → 14, `totais.audit_log` 197 → 198, `agregados.audit_log_id_max` 1791 → 1792, `agregados.quote_item_configurations_updated_at_max` |

Nada além disso mudou: nenhum snapshot de custo, nenhum material, nenhuma ficha, nenhuma versão,
nenhuma regra de efeito de custo, nenhuma opção de regra (§6).

---

## §4 Controle negativo `NC-1` — a aprovação não é tautológica

`gpros-f7h5-nc1-piso.mjs` reproduz o **cenário do defeito** sem escrever nada:

| Passo | Medição | Consequência |
| --- | --- | --- |
| `NC1-1` piso do defeito (`MAX(id)` = **1792**) | **0 linha(s)** | a sonda antiga recebia coleção vazia |
| `NC1-2` sonda antiga | **0** asserções da Etapa A executadas em `18` previstas, coleção vazia | “aprovado” **sem olhar nada** — o defeito, reproduzido |
| `NC1-3` regra nova (`A2`) aplicada ao piso do defeito | **reprova** | a correção tem poder discriminante |
| `NC1-4`/`NC1-5`/`NC1-6` piso do baseline (`1791`) | **1** linha = `#1792`, `quote_item_configuration.created`, `entity_id 18`, `company_id 2`, `origin api` | o evento **real** aparece e confere |

`6/6` asserções · `EXIT=0` (`f7h5-nc1-run.txt`). É esta contraprova que transforma o `PASS` da §3 em
evidência: a mesma sonda que aprova com o piso correto **reprovaria** com o piso do defeito.

---

## §5 `T-HM-03` — classificação do cenário de bloqueio de custo

### 5.1 Critério (o que conta como “cenário existe”)

O `T-HM-03` pergunta se a interface **exibe a causa** de um bloqueio do motor no caminho comercial.
Para isso é preciso que exista, com dados reais, uma resposta de bloqueio. O bloqueio é
identificado por código: `422 cost.blocked`, o mesmo código publicado em duas portas
(`backend/app/Modules/TechnicalSheets/Controllers/TechnicalSheetController.php:238` e
`CompositionAssembler::CODE_COST_BLOCKED`, `app/Modules/Commercial/Services/CompositionAssembler.php:61`),
com as causas em `errors.calculation_blockers` (R-16 e `D-2`:
`material.zero_cost`, `stage.resource_zero_cost`). Por decisão de contrato, o caminho de **preço**
não reemite `cost.blocked` (`PriceSnapshotRefused.php:24`), então o cenário é medido no **custo**.

Três desfechos possíveis, e só um deles abre o cenário:

| Desfecho | Significado para o `T-HM-03` |
| --- | --- |
| `200` (`pronta`) | nenhum bloqueio — não exercita a tela |
| `409 version.not_active` | versão não ativa (`D-5`) — é outro caminho, não bloqueio de custo |
| **`422 cost.blocked`** | **cenário real** — a tela teria causa para exibir |
| `4xx` de contrato (rascunho incompleto, item/insumo estrangeiro…) | recusa prevista do `CB1-E07`, também não é bloqueio |

A classificação do roteiro é **um-para-um** com essa tabela (`classify()`), e qualquer coisa fora
dela é marcada `erro` — nunca contada como “pronta”.

### 5.2 Medição 1 — todas as configurações existentes, pela prévia comercial

Não se amostrou: rodou-se a prévia nas **13** configurações existentes (a sonda protege o piso
antes e confirma que a prévia não persiste nada).

| id | versão pinada | status | desfecho |
| --- | --- | --- | --- |
| 17, 16, 15, 14, 13, 7, 6 | 37 | `200` | `pronta` |
| 12, 11, 10, 9, 8, 1 | 35 | `200` | `pronta` |

Resumo: `{"pronta": 13}`. **Nenhuma** resposta `422 cost.blocked`.

### 5.3 Medição 2 — todas as versões ativas, pelo motor de custo

Se uma versão ativa qualquer devolvesse bloqueio, o cenário seria **alcançável pela interface**
mesmo sem configuração prévia (bastaria configurar um item nela). Por isso o inventário vai além das
configurações: `gpros-f7h5-versoes-ativas.mjs` enumera **todas** as versões ativas e chama
`GET /technical-sheets/{sheet}/versions/{version}/cost`.

| ficha | versão (id) | v# | status | desfecho |
| --- | --- | --- | --- | --- |
| 28 | 32 | 1 | `200` | `pronta` |
| 30 | 35 | 1 | `200` | `pronta` |
| 31 | 36 | 1 | `200` | `pronta` |
| 32 | 37 | 1 | `200` | `pronta` |
| 33 | 38 | 1 | `200` | `pronta` |
| 181 | 211 | 1 | `200` | `pronta` |
| 182 | 212 | 1 | `200` | `pronta` |
| 183 | 213 | 1 | `200` | `pronta` |

`{"pronta": 8}` · `cenario_alcancavel: false` (`f7h5-versoes-ativas.json`).

### 5.4 Medição 3 — o gatilho `D-2`

O `D-2` (`material.zero_cost` / `stage.resource_zero_cost`) é a causa **mais provável** de um
bloqueio em ambiente de homologação, porque depende de material sem custo de referência. Medido no
baseline e re-medido depois: **`agregados.materials_custo_zero = 0`** antes **e** depois. Não há
insumo sem custo na empresa 2 — logo o gatilho **não existe** hoje, e é por isso que a versão 37
(que o H4 já havia medido como pronta) continua pronta.

### 5.5 Veredito do `T-HM-03` e o que faltaria

**`BLOQUEADO POR DADOS`** — medido, não suposto: 13 configurações, 8 versões ativas, 2 versões
pinadas e 0 materiais sem custo produzem **zero** respostas de bloqueio. Reproduzir o cenário exigiria
**forjar** a resposta do motor (proibido pela fase) ou **criar dado de negócio novo** (zerar o custo
de um material vinculado, criar material sem custo e vinculá-lo etc.), o que também está fora do
escopo autorizado.

Consequência honesta: a exibição da causa do bloqueio no caminho comercial continua **sem prova em
tela real**. O que existe é a prova por **injeção de resposta** da `F7-H3`, que não substitui a
medição — e a pendência `H5-P02` registra o que seria necessário (autorização para um único
`PUT` de custo de material em item de homologação, ou um ambiente com material sem custo).

---

## §6 Contenção — medida de fora, não declarada

As `C1…C9` comparam **baselines do MySQL** (sonda somente-leitura, independente do código do
produto) antes, no meio (depois das prévias) e no fim da rodada.

| # | Asserção | Medição |
| --- | --- | --- |
| `B0` | leitura do motor e prévia **não alteraram nenhuma linha** | delta = `[]` |
| `C1` | delta da criação restrito a configurações e auditoria | só as 2 tabelas |
| `C2` | total de configurações = antes + 1 | 13 → 14 |
| `C3` | auditoria cresceu exatamente 1 linha | 197 → 198 |
| `C4` | nenhum snapshot de custo criado | `quote_item_cost_snapshots` intacta |
| `C5` | materiais intactos (soma de custo e contagem de custo zero) | `0` materiais sem custo antes e depois |
| `C6` | fichas e versões técnicas intactas | sem delta |
| `C7` | rascunhos `#13`…`#17` byte a byte | 5/5 idênticos (§6.3) |
| `C8` | novo rascunho presente e nenhuma exclusão | `#18` presente |
| `C9` | regras e opções de efeito de custo não tocadas | `item_cost_effect_rules*` intactas |

### 6.1 Git

`git status --porcelain` antes e depois da rodada: **300 entradas nas duas pontas, `diff` vazio**
(`f7h5-git-antes.txt` × `f7h5-git-depois.txt`). Nenhum arquivo de produto apareceu ou mudou durante
a rodada.

Depois da rodada, a **única** alteração no repositório é o **próprio relatório** desta fase —
`f7h5-git-pos-relatorio.txt` mostra o `diff` completo entre o snapshot final e o estado atual:

```text
102a103
> ?? docs/reports/GRAF-COM-B1-F7-H5-relatorio.md
```

O *working tree* já estava sujo **antes** desta fase (herança de entregas não commitadas): em
`backend/`, **21 arquivos `M`** (`git diff --stat`: +1.360/−183) e **33 não rastreados** — 54 entradas
em `git status --porcelain -- backend`, com a modificação mais recente em **2026-11-17 14:13**
(`tests/Feature/ItemConfigurationMultiCompanyIsolationTest.php`). Todas **anteriores** ao início desta
fase (18-nov 13:00): nada em `backend/` ou `frontend/` foi tocado hoje.

### 6.2 O que **não** foi usado

Nenhuma interceptação de resposta para “produzir” desfecho; nenhum mock; nenhuma chamada
`PUT`/`PATCH`/`DELETE`; nenhum acesso a banco de escrita (`INSERT`/`UPDATE`): todas as sondas de
base são `SELECT`, e a **única** mutação de dados da rodada válida foi o `POST` de criação — as duas
escritas das tentativas reprovadas são o resíduo declarado em §2/§7.

### 6.3 Rascunhos protegidos — prova linha a linha

`f7h5-rascunhos-intactos.txt` compara a linha inteira de cada rascunho nos baselines antes × depois:

```text
#13 IDENTICO   (0.9000 × 0.5000, criado 12:13:16)
#14 IDENTICO   (0.9000 × 0.5000, criado 12:28:01)
#15 IDENTICO   (0.9000 × 0.5000, criado 12:35:03)
#16 IDENTICO   (0.8500 × 0.4500, criado 13:03:21)
#17 IDENTICO   (0.8500 × 0.4500, criado 13:10:02)
```

Os rascunhos `#16` e `#17` passaram a integrar a lista protegida **depois** de nascerem (§7), o que é
deliberado: resíduo declarado não é resíduo liberado para reuso.

---

## §7 Defeitos encontrados **no próprio roteiro** (e como cada um foi provado)

Nenhum defeito de produto foi encontrado nesta fase. Os cinco achados abaixo são falhas do artefato
de prova — e ficam registradas com a evidência de cada tentativa, porque um roteiro que se corrige no
meio da rodada precisa mostrar **por que** reprovou antes.

| # | Defeito | Sintoma medido | Correção |
| --- | --- | --- | --- |
| `D-1` | leitura do payload **plano** na listagem | tentativa 1: `B3` falhou com `GET cost → 404` porque `technical_sheet_id` veio `undefined` (a resposta traz `catalog_item` e `technical_sheet` **aninhados**) | leitores `readPinnedVersion`/`readCatalogItemId` aceitando as duas grafias, mais `B4` exigindo versão > 0 em **toda** configuração |
| `D-2` | `A17` comparava campos planos | tentativa 1: `A17` falhou mostrando `get.catalog_item.id = 5` × `after.catalog_item_id = 5` (mesmo valor, nome diferente) | comparação pelos campos aninhados com *fallback* |
| `D-3` | filtro das asserções da Etapa A por `group === 'A'` | tentativa 2: **33/33 asserções ok** e, ainda assim, `H4-P07: REPROVADO` — o filtro devolvia lista vazia e o veredito exigia `etapaAChecks.length > 0` | filtro por padrão `/^A\d/`, cobrindo `A0`…`A17` |
| `D-4` | `whereNull('v.deleted_at')` na sonda de versões | `Unknown column 'v.deleted_at'` — `technical_sheet_versions` **não** tem soft delete (conferido em `SHOW COLUMNS`) | filtro de exclusão só na ficha (`s.deleted_at`) |
| `D-5` | rótulo da `C7` citava 3 rascunhos enquanto o predicado já iterava 5 | rótulo × comportamento divergentes | rótulo interpolado (`#${PROTECTED_DRAFTS.join(', #')}`); predicado **inalterado** |

`D-3` é o mais instrutivo: a tentativa 2 **passou em tudo** e mesmo assim saiu `REPROVADO`. Foi o
veredito correto — o roteiro estava errado, não o produto. Sem essa separação, um `PASS` de fachada
teria encerrado a fase com a pendência aberta.

Prova documental do `D-5` (`f7h5-qa.json`, asserção `C7` como foi **gravada na execução**):

```text
label  : "Rascunhos #13, #14 e #15 continuam byte a byte"
actual : ["#13", "#14", "#15", "#16", "#17"]      ← o predicado já avaliava os cinco
```

Ou seja: o resultado medido **sempre** cobriu `#16` e `#17`; o que estava errado era apenas o texto.
A revisão posterior mexeu **só** nesse literal — nenhuma outra linha do roteiro mudou desde a
execução, e `node --check` segue `EXIT=0`.

---

## §8 Efeito sobre o fechamento do `F7`

| Pendência do H4 | Situação depois desta fase |
| --- | --- |
| `H4-P07` — sonda de auditoria medindo nada | **RESOLVIDA** — sonda corrigida, `33/33`, evento real `#1792` validado por três fontes, contraprova `NC-1` `6/6` |
| `H4-P03` — `T-HM-03` como `SKIP` justificado | **FECHADA COMO CLASSIFICAÇÃO**, não como aprovação — segue `BLOQUEADO POR DADOS` (`H5-P02`) |
| `H4-P02` — rascunhos acumulados no DEV | **AGRAVADA** — agora são 6 (`#13`…`#18`), todas declaradas e congeladas (`H5-P01`) |

Consequência para o veredito do F7: o **`H4-P07` deixa de ser ressalva**. A homologação integrada do
B1 passa a ter **`V1…V6`, `V8`, `V9` provados** e apenas **`V7` (`T-HM-03`) pendente por
indisponibilidade de dados** — o que é diferente de “não provado por falha de roteiro”.

---

## §9 Pendências abertas desta fase

| ID | Pendência | Por quê | Encaminhamento |
| --- | --- | --- | --- |
| `H5-P01` | **6 rascunhos acumulados no DEV** (`#13`…`#18`) | não existe `DELETE`/encerramento de configuração no B1; limpar é ato de dados, fora do contrato do roteiro | decisão do Gerente: manter como massa de homologação, ou autorizar limpeza por script de dados em fase própria |
| `H5-P02` | **`T-HM-03` sem prova em tela real** | `BLOQUEADO POR DADOS`: 0 materiais sem custo e 8/8 versões ativas `pronta` | autorizar **1** `PUT` de custo de material em item de homologação (ou ambiente com material sem custo) e reexecutar a exibição do bloqueio |
| `H5-P03` | 2 tentativas reprovadas por defeito do roteiro | `D-1`…`D-5` (§7) — artefato, não produto | já corrigido; as evidências ficam arquivadas (`*-tentativa1/2.*`) |
| `H5-P04` | sonda de auditoria acoplada a `entity_id` | a prova vale para criação de configuração; criação por **outro** caminho (agente, `CB1-E09`) não é coberta | estender a sonda quando existir escrita por agente (`H4`-herdada) |
| `H5-P05` | rodada sem navegador | esta fase mede **API e banco**; não houve tela | a prova de tela para este caminho é a `F7-H4` (6 capturas); o `T-HM-03` em tela continua em `H5-P02` |
| `H5-P06` | *working tree* com 300 entradas não commitadas (301 com este relatório) | herança de várias fases | separar o commit por fase antes de qualquer push |

---

## §10 Declarações

1. **Nenhum arquivo de produto foi alterado.** `git status` antes × depois da rodada: **idênticos**
   (300 entradas, `diff` vazio). `backend/` e `frontend/` intocados — os 21 `M` em `backend/` são
   herança, com mtime anterior a esta fase.
2. **Nenhuma migration, seeder ou dependência** foi criada ou alterada; nenhum `composer.json`/
   `package.json` tocado.
3. **Escritas de dados:** exatamente **1** `POST /api/v1/commercial/configurations` na rodada válida
   (`#18`) e **2** nas tentativas reprovadas (`#16`, `#17`) — todas declaradas em §0 e §7. Nenhum
   `PUT`/`PATCH`/`DELETE`, nenhum `INSERT`/`UPDATE` direto em banco.
4. **Nenhuma resposta foi forjada** para produzir desfecho; a classificação do `T-HM-03` é resultado
   de medição real (`§5`).
5. **Sem commit, push, deploy ou build.** Nenhuma suíte de testes foi executada nesta fase — nada
   executável mudou; a validação foi `node --check` nos três roteiros (`EXIT=0`) e a execução dos
   três.
6. **B2 não foi iniciado**; `FE-02` preservado; nenhuma tela, rota, presenter ou contrato alterado.
7. Ferramentas usadas: `codegraph_explore` (auditoria, `ItemConfigurationService`,
   `CompositionAssembler`), leitura direta de `Routes/api.php`, requests, controller, presenter,
   `ItemCostCodes` e `TechnicalSheetCostService`; `docker exec … php artisan tinker` para as sondas
   `SELECT`; `node`/`jq`/`git` para as evidências.
