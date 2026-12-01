# GRAF-COM-B1-F5 — relatório de entrega

**Fase:** F5 da SPEC `GRAF-COM-B1-ARQ-02` (revisão **R5**) — `preview` (wiring do
motor) + `QuoteItemCostSnapshotService` + **persistência dos hashes** +
`drift` + `copy` com revalidação.
**Data:** 9 de novembro de 2026.
**Escopo tocado:** `backend/app/Modules/Commercial/**` e `backend/tests/**`.
**Fora do escopo (respeitado):** `frontend/`, migrations, seeders, dependências,
L3 (`app/Modules/TechnicalSheets/**` **não** foi alterado), F6, B2/B3.
**Veredito:** **CONCLUÍDO (F5)** — 19 testes novos, 4 controles negativos, suíte
oficial verde; **sem** commit, push, deploy ou build.

| Item | Situação |
| --- | --- |
| Autorização específica da fase | **dada** pelo Gerente (encargo de execução da F5) |
| Gate §10.3/§19 (`D-B1-10` aprovada) | **cumprido** — decisão registrada em §1 deste relatório, opção **(a)** |
| F4 verde pelo gate de saída | **sim** (`GRAF-COM-B1-F4-P02`: unit 31/410 · feature 353/6.457 · full 384/6.867) |
| Migrations criadas | **nenhuma** |
| Arquivos de produto tocados | **4** (2 criados, 2 alterados) + **3** de teste |

---

## 1. `D-B1-10` — a decisão que faltava, e como foi aplicada

`D-B1-10` ("como versionar/registrar o **conjunto de regras** aplicado no
snapshot") estava **PENDENTE** (§16.1) e é gate da F5 (§10.3, §19, `P-B1-09`),
com três opções em §15.2:

| Opção | Conteúdo | Situação |
| --- | --- | --- |
| **(a)** | **hash do conjunto + cópia das regras aplicadas no snapshot** (recomendada) | **APROVADA pelo Gerente em 9-nov-2026 e implementada nesta fase** |
| (b) | tabela de versão de conjunto de regras | **descartada** (criaria um sistema de versionamento de regras fora do escopo do B1) |
| (c) | só auditoria | **descartada** (perderia a prova de "mesmo conjunto de regras" na auditoria de B3) |

**Como a opção (a) foi implementada sem migration.** O "hash do conjunto" é
**derivado**, não persistido: `QuoteItemCostSnapshotService::ruleSetHash()`
canonicaliza o JSON já congelado (`applied_rules` + `substitutions`) com o
**mesmo** `CompositionHasher::canonicalJson()` dos outros dois hashes e devolve
`sha256`. Consequências:

1. **Zero schema**: a F5 mantém o orçamento de migration "—" de §10, e nada muda
   em `migrations-core`.
2. **Nenhuma segunda verdade**: o hash é função do registro imutável — se o
   registro mudasse, o hash mudaria com ele; não há como divergirem.
3. **Nenhuma regra relida**: o passado é reconstruído do snapshot, nunca do
   banco vivo (que muda por `PUT` de regra, §5.6).

**O que foi gravado em `applied_rules`.** A lista que a F4 **já produz** em
`AppliedCostComposition` — `{rule_id, code, name, effect_type, precedence,
destructive}` — copiada verbatim (é superconjunto de `{id, code, name,
precedence}` de §6.2, e o `rule_id` **é** o `id`). `substitutions` ganhou o
`rule_id` que faltava em §6.2, derivado do mesmo `appliedRules` (sem consulta).

**Pendência derivada, ainda aberta:** `DD-02` (`GRAF-COM-B1-F2-02` §431/§515)
pede a **condição efetiva** da regra (`{type, attribute_id, option_ids[]}`)
dentro de `applied_rules`. Isso **não** havia sido implementado na F5 (ver
`F5-P07`): a condição não sobrevive ao rastro de F4, e acrescentá-la exigia
alterar `ItemCostEffectApplier` — arquivo de F4, então a correção ficou para a
SPEC de fix (feita em `GRAF-COM-B1-F5-FIX-01`).
É **aditivo** e **hash-safe** (os dois hashes não leem `applied_rules`, provado
em §3.3), então cabe numa correção de F4 sem reprocessar nada.

> **Resolvido em `GRAF-COM-B1-F5-FIX-01-relatorio.md`** (9-nov-2026): `DD-02`
> implementado — `condition_option_ids` + `condition_observed` em `applied_rules`,
> travado por `T-FX-01`/`T-FX-02` (`ItemCostTraceIntegrityTest`).

**[FATO] Compatibilidade com R5 e com os hashes, verificada no código:** o
`composition_hash` cobre `base_quantity`/`base_unit`/fator comercial + etapas
(com `origin_rule_code` por vínculo) e o `cost_hash` cobre `quantity` + `totals`
+ `insumos[].unit_cost`. **Nenhum dos dois lê a coluna `applied_rules`** — logo
qualquer decisão de conteúdo dessa coluna (a de hoje e a de `DD-02`) **não**
altera hash, não invalida snapshot e não afeta `T-HS-01…03`.

---

## 2. Arquivos

### 2.1 Criados

| Arquivo | Linhas | Papel |
| --- | --- | --- |
| `backend/app/Modules/Commercial/Services/CompositionAssembler.php` | 209 | §4.11 passos 1-9 + ponte única com o motor (passo 10); `trace()`, `preview()`, `pinnedVersion()`, bloco `composition` de §5.4 |
| `backend/app/Modules/Commercial/Services/QuoteItemCostSnapshotService.php` | 464 | §6 — `snapshot()` append-only, `drift()` e `ruleSetHash()` (`D-B1-10`) |
| `backend/app/Modules/Commercial/Support/Cost/CostSnapshotRefused.php` | 95 | recusa do congelamento: D-5 (`409`), R-16 (`422`) e cadeia já fechada (`409`) |
| `backend/app/Modules/Commercial/Requests/PreviewItemCostRequest.php` | 53 | camada 1 de §5.4 — quantidade com até 4 casas, sem notação científica |
| `backend/tests/Support/BuildsItemCostFixtures.php` | 481 | cenários de custo (ficha ativa + configuração + regra) compartilhados pelos dois artefatos |
| `backend/tests/Feature/ItemCostPreviewTest.php` | 500 | `T-PV-01…06` + permissão/isolamento + D-5 + `CB1-E08` (3 casos) |
| `backend/tests/Feature/ItemCostSnapshotTest.php` | 504 | `T-SN-01…05` + NUL-10 (`T-SN-06`), D-5 (`T-SN-07`) e conjunto de regras (`T-SN-08`) |

### 2.2 Alterados

| Arquivo | Mudança |
| --- | --- |
| `.../Controllers/ItemConfigurationController.php` | `preview()` (`CB1-E07`), `copy()` (`CB1-E08`) e `guardEngineOutcome()` — **uma** tradução do veredito do motor para HTTP |
| `.../Commercial/Routes/api.php` | `POST /{id}/preview` (`update`) e `POST /{id}/copy` (`create`), ambas com `whereNumber('id')` |

**Nenhum** arquivo de L3 foi tocado: `TechnicalSheetCostService`,
`CompositionHasher`, `AppliedCostComposition` e o DTO da composição entram
**como estão**. É isso que sustenta `T-RG-01`/`T-RG-03`.

---

## 3. Contratos implementados

### 3.1 `CB1-E07` — `POST /api/v1/commercial/configurations/{id}/preview`

| Aspecto | Implementação |
| --- | --- |
| Permissão | `commercial.configurations,update` (o `preview` roda o motor; quem só lê não o dispara) |
| Request | `{"quantity": "1000"}` — `PreviewItemCostRequest`, mesma semântica do `TechnicalSheetCostRequest` |
| `200` | `{"data": {composition, ready, status, blockers, result}, "message": "Prévia de custo calculada."}` |
| `ready/status/blockers/result` | **byte a byte** o que `evaluateWithTrace()` devolve; o teste compara com `TechnicalSheetCostService::calculate()` (ignorando `calculated_at`) |
| `composition` | bloco novo, só descritivo: `configuration_id`, `catalog_item_id`, `technical_sheet_id`, `technical_sheet_version_id`, `applied_rules[{code,name,precedence}]`, `substitutions[{stage_sequence,from_material_id,to_material_id,rule_code}]`, `measures{width_m,height_m,area_m2}` |
| R-16/D-2 | `422` `code: cost.blocked` + `errors.calculation_blockers[]` (§11.2 intacto) |
| D-5 | `409` `code: version.not_active` + `errors.status` |
| Escrita | **nenhuma** — provado por `T-PV-02` (contagens + `MAX(updated_at)` idênticos) |

**Contexto de condições:** o `preview` passa
`CostRuleConditionEvaluator::contextFromConfiguration()` (escolhas + medidas). É a
diferença legítima em relação ao `calculate()` da ficha, que chama
`evaluateWithTrace()` **sem** contexto: lá só `always` se aplica.

**Decisão de forma:** quando a versão não é estruturalmente calculável, o bloco
`composition` sai **`null`** (não há composição a projetar) e o veredito é `422`.
Devolver um bloco "vazio" faria a tela mostrar estrutura vazia em vez da
pendência real de R-16.

### 3.2 `CB1-E08` — `POST /api/v1/commercial/configurations/{id}/copy`

`D-B1-09` item 4 exige "cópia autorizada … seguida de revalidação de materiais,
recursos, regras e custos". A implementação roda o **pipeline inteiro** sobre a
configuração **nova**, dentro da **mesma transação** do `copy()` da F3:

| Desfecho da revalidação | Efeito |
| --- | --- |
| composição montada e custo calculado | `201` + apresentação de §5.3 |
| composição montada, **custo bloqueado** (D-2) | `201` — revalidar **não** é proibir; o snapshot registra o estado bloqueado (NUL-10) |
| versão não ativa (D-5) | `409 version.not_active` + **rollback** da cópia |
| sem composição (R-16) | `422 cost.blocked` + `blockers` + **rollback** da cópia |

Quantidade da revalidação: o **lote base da versão pinada** (`base_quantity`) —
declarado, positivo por schema e sem inventar parâmetro de entrada.

A resposta é a **mesma** de `store` (`data` + `message`, `201`), sem chave extra:
a prévia já calculada é descartada de propósito, para não congelar um contrato de
resposta que B2 ainda vai definir (`F5-P03`).


### 3.3 Snapshot (§6.2/§6.5) — `QuoteItemCostSnapshotService::snapshot()`

| Coluna | Origem |
| --- | --- |
| `company_id`, `quote_item_configuration_id`, `catalog_item_id`, `technical_sheet_id`, `technical_sheet_version_id` | configuração + versão pinada resolvida por `findVersion()` (isolamento por `company_id`) |
| `quantity` | `result.quantity` do motor (a mesma que o `cost_hash` cobriu); na falta de resultado, a entrada normalizada em 4 casas |
| `composition_hash` | **de `result.composition_hash`** (F4); calculado localmente **só** no snapshot bloqueado por D-2, em que o motor não devolve `result` |
| `cost_hash` | **de `result.cost_hash`** (F4) ou `null` quando bloqueado |
| `applied_rules` / `substitutions` | `AppliedCostComposition` verbatim (+ `rule_id` na substituição) — `D-B1-10` |
| `measures` | `QuoteItemMeasureResolver::measures()` — `width_m`, `height_m`, `area_m2` |
| `insumos` | composição **executada** → `CostInsumoMap`, `{type,id,code,name,unit,unit_cost}` ordenado por `(type,id)` e deduplicado |
| `blockers` / `result` / `calculated_at` | envelope do motor; os três nulos **em conjunto** quando bloqueado (NUL-10) |
| `created_by` / `supersedes_id` | ator do congelamento / correção encadeada |

**Imutabilidade (§6.5):** não existe `update` no serviço, a tabela não tem
`updated_at` (`QuoteItemCostSnapshot::UPDATED_AT = null`) e **não há rota** de
snapshot em B1 — as três coisas são asseridas em `T-SN-02`.

**Cadeia de correção:** `supersedes_id` é validado (mesma empresa, mesma
configuração, com `FOR UPDATE`) e a cadeia é **linear**: corrigir duas vezes o
mesmo snapshot é recusado (`chainClosed`, `409`). Sem isso, duas correções
concorrentes produziriam duas verdades para o mesmo orçamento.

**Quando não há o que congelar:** sem composição (D-5 ou R-16) o serviço
**recusa** — `composition_hash` é NOT NULL (§9.5) e congelar algo que o motor não
executou corromperia a auditoria. A recusa reusa códigos já publicados
(`version.not_active` de §11.2, `cost.blocked` de §5.4); **nenhum código novo**
entra na superfície de erro.

**Auditoria:** `quote_item_cost_snapshot.created` via `AuditLogService` (com
`origin` de API do B0.1), payload com configuração, versão, quantidade, os dois
hashes, `ready`, códigos dos bloqueios e `supersedes_id`.

### 3.4 `drift` (§6.4)

`drift(companyId, configurationId, snapshotId, quantity?)` recomputa a execução
**na mesma quantidade do snapshot** (comparar quantidades diferentes geraria
drift falso) e devolve os sete campos de §6.4:

| Campo | Regra |
| --- | --- |
| `composition_changed` | hash atual ≠ congelado — **ou** não há mais composição (não reproduzível) |
| `cost_changed` | hash de custo atual ≠ congelado — **ou** não há mais custo |
| `composition_hash` / `cost_hash` | os do snapshot |
| `current_composition_hash` / `current_cost_hash` | os de hoje (`null` quando bloqueado) |
| `delta_total` | `total` de hoje − `total` congelado, 4 casas, `null` se faltar um dos dois |

O snapshot **nunca** é reescrito: o `drift` avisa, e quem decide é o orçamento /
a aprovação (§6.4). O caso `composition_changed = false` + `cost_changed = true`
(mesma estrutura, dinheiro novo) é provado em `T-SN-04` com reajuste de
`reference_cost` (+R$ 31,90).

### 3.5 `D-B1-10` — `ruleSetHash()`

Já descrito em §1: `sha256` do JSON canônico de `applied_rules` +
`substitutions`, recomputável, estável entre leituras e diferente de um snapshot
sem regra (`T-SN-08`). `DD-02` (condição efetiva) foi implementado em
`GRAF-COM-B1-F5-FIX-01` (ver `T-FX-01`/`T-FX-02`); `ruleSetHash()` continua sendo
`sha256` do JSON canônico de `applied_rules` + `substitutions`.


---

## 4. Testes

### 4.1 Matriz de §13.5

| ID | Situação | Prova |
| --- | --- | --- |
| `T-PV-01` | **verde** | `data.composition` com os 7 campos + paridade byte a byte com `calculate()` |
| `T-PV-02` | **verde** | contagens (`configurations`, `snapshots`, `audit`, `versions`, `links`) e `MAX(updated_at)` idênticos |
| `T-PV-03` | **verde** | material 188,10 → 220,00; tempo e preparação iguais; total 1.270,00 |
| `T-PV-04` | **suspenso por `D-B1-11`** | `add_stage` fora de `EFFECTS` e presente em `DISABLED_EFFECTS` — o caso prova a suspensão, não o efeito |
| `T-PV-05` | **verde** | 2 etapas 2.476,20 → 1 etapa 1.238,10 |
| `T-PV-06` | **verde** | área 0,4500 ⇒ `declared_quantity` 1,1250 ⇒ R$ 10.580,6250 / total R$ 10.730,6250 |
| `T-SN-01` | **verde** | todas as colunas de §6.2 + hashes idênticos aos do motor + auditoria |
| `T-SN-02` | **verde** | sem rota de snapshot, sem `updated_at`, sem mutador; 2 execuções ⇒ 2 registros |
| `T-SN-03` | **verde** | `supersedes_id` encadeia; segunda correção do mesmo snapshot ⇒ `409` |
| `T-SN-04` | **verde** | `composition_changed = false` + `cost_changed = true` + `delta_total` 31,9000 |
| `T-SN-05` | **verde** | nenhuma chave/coluna de preço, margem, desconto ou imposto |

### 4.2 Casos acrescentados (justificados)

| Teste | Por quê |
| --- | --- |
| `T-SN-06` (NUL-10) | a própria migration da F2 declara a invariante "os três nulos ou os três preenchidos" como **obrigação de F5** |
| `T-SN-07` (D-5) | `composition_hash` NOT NULL obriga decidir o que fazer sem composição — a resposta é recusar |
| `T-SN-08` (`D-B1-10`) | é a prova direta da decisão de §1 (registro do conjunto + hash derivado) |
| `test_preview_returns_409_…` | §5.4 tem a linha do `409 version.not_active`; sem teste, ela ficaria sem prova |
| `test_preview_requires_update_permission_and_isolates_company` | §8.5/§8.6 no caminho real (403 e 404 indistinguível) |
| `test_copy_creates_…` / `test_copy_rolls_back_…` / `test_copy_keeps_the_draft_…` | o gate de §19 pede "`copy` com revalidação" e o comportamento tem **três** desfechos distintos |

### 4.3 Resultados

| Execução | Resultado |
| --- | --- |
| testes direcionados (2 artefatos) | **19 testes / 238 asserções** — `OK` |
| regressão dirigida (6 artefatos de F1/F3/F4/fichas) | **104 testes / 1.602 asserções** — `OK` |
| suíte oficial `run-suites.sh suites` | **unit 31/410 · feature 372/6.715 · full 403/7.125**, `steps_failed=0 suite_exit=0` |
| `php -l` nos 9 arquivos PHP | limpo |

**Delta exato sobre `F4-P02`** (unit 31/410 · feature 353/6.457 · full 384/6.867):
**+19 testes / +258 asserções** em `feature` e `full`; `unit` **inalterado** (a F5
não toca L3).

---

## 5. Controles negativos

Quatro mutações independentes, cada uma restaurando o arquivo e provando a
restauração por **SHA-256 idêntico + `diff` vazio** (evidência completa em
`evidence/GRAF-COM-B1-F5/f5-controles-negativos.md`):

| ID | Mutação | Falhas observadas |
| --- | --- | --- |
| **NC-1** | `guardEngineOutcome` deixa de distinguir D-2 de R-16 | **1** — `test_copy_keeps_the_draft_when_only_the_cost_is_blocked` (`422` em vez de `201`) |
| **NC-2** | snapshot grava `applied_rules`/`substitutions` vazios | **1** — `T-SN-08` (`size 0` vs `size 1`) |
| **NC-3** | `drift` responde `cost_changed = false` sempre | **1** — `T-SN-04` ("O dinheiro mudou.") |
| **NC-4** | bloco `composition` do `preview` sempre `null` | **6** — `T-PV-01/03/05/06` (4 erros) + os dois `copy` (2 falhas) |

Nenhuma mutação sobreviveu: o estado final tem os 9 arquivos com o SHA-256 de
`f5-sha256.txt` e os artefatos voltaram a `OK (19 tests, 238 assertions)`.


---

## 6. O que **não** mudou

| Verificação | Resultado |
| --- | --- |
| L3 (`app/Modules/TechnicalSheets/**`) | **não alterado nesta fase** — `CompositionHasher`, DTOs, resolvedores e o envelope de `calculate()` iguais aos que a F4 deixou |
| `TechnicalSheetCostService.php` com `M` no `git status` | **pré-existente**: é a entrega **F4** ainda não commitada (`+288/−35`, mtime **9-nov 12:53**, anterior a esta fase); a F5 **não** escreveu nesse arquivo |
| `GET .../versions/{versionId}/cost` | shape e códigos inalterados (`T-RG-03`); o `preview` **copia** a tradução, não a substitui |
| Migrations | **nenhuma** — `migrations-core` e `migrations` intocados |
| Seeders | **nenhum** — `CoreModuleSeeder` não foi tocado (mecanismo R-1 vale para os escopos) |
| Dependências | **nenhuma** (`composer.json`/`package.json` intocados) |
| `frontend/` | **nenhum** arquivo |
| Permissões | nenhuma concessão nova: as rotas usam os escopos de `D-B1-07` já provisionados |
| F6 | **não iniciado** |
| Commit / push / deploy / build | **nenhum** |

**Isolamento** (§8.6) preservado em três pontos: `configurationService->find()`
(404 `configuration.not_found`), `TechnicalSheetService::findVersion()`
(versão/ficha de outra empresa ⇒ 404) e `QuoteItemCostSnapshot::forCompany()` em
`drift` e na resolução do snapshot anterior. `T-IS-06` (insumo de outra empresa
⇒ mesmo `422` do inexistente) continua sendo garantido pelo L3 sem alteração.

---

## 7. Pendências registradas

| ID | Pendência | Impacto | Encaminhamento |
| --- | --- | --- | --- |
| **F5-P01** | `measures` do snapshot e do `preview` **não** traz `consumption_source` (documentado em §6.2) | não bloqueia | a origem do consumo (`fixed`/`area`) é coluna **da regra** e não sobrevive à composição (F1) nem ao rastro de F4; reconstruí-la exigiria reler as regras (segunda verdade) ou acrescentar um campo a `appliedRules[]` (arquivo de F4). `area_m2` presente/ausente já informa a geometria e `T-PV-06` prova o uso da área no **valor** |
| **F5-P02** | `drift` e `snapshot` **não** têm rota (serviço testado por unidade, §6.1) | não bloqueia | expor em B2/B3 (`GET .../snapshots/{id}/drift`, §6.4 "ou bloco em `preview`"), quando houver consumidor |
| **F5-P03** | a resposta do `copy` não devolve a prévia já calculada | não bloqueia | contrato de resposta de `CB1-E08` não está em §5.2/§5.3; B2 decide se devolve `cost_preview` |
| **F5-P04** | ~~`technical_sheets.catalog_item_id` alterado depois do pin **não** é revalidado pelo `preview`~~ — **RESOLVIDO em `GRAF-COM-B1-F5-FIX-01`**: `CompositionAssembler::pinnedVersion()` revalida o vínculo por `versionBelongsToItem()` e recusa com o `404` de `findVersion()` (`T-FX-03`/`T-FX-04`) | — | fechado; sem código de erro novo (§11.1) |
| **F5-P05** | `T-PV-04` (`add_stage`) **suspenso** | já previsto | `D-B1-11` pendente; ao aprovar, o caso passa a exigir §4.8 e o teste atual **vai** falhar de propósito |
| **F5-P06** | evidências `*.log` não são versionadas | baixo | `.gitignore:62` (`*.log`); o conteúdo relevante está transcrito nos `.md` de `evidence/GRAF-COM-B1-F5/` |
| **F5-P07** | ~~`DD-02` — condição efetiva (`option_ids`) em `applied_rules`~~ — **RESOLVIDO em `GRAF-COM-B1-F5-FIX-01`**: `ItemCostEffectApplier::ruleDetail()` grava `condition_option_ids` (ordenado) + `condition_observed` (`T-FX-01`/`T-FX-02`) | — | fechado; aditivo e hash-safe (`composition_hash`/`cost_hash` não leem `applied_rules`) |
| **F5-P08** | sem homologação de navegador | F7 | `T-HM-01…05` são do gate da F7, e a tela da configuração só existe depois de B2 (`P-B1-14`) |
| **F5-P09** | *working tree* com **226** entradas não commitadas (219 antes desta fase) | alto para o commit | separar o commit da F5 dos artefatos de fases anteriores (como já registrado em `F1-R04`/`F4`) |

---

## 8. Estado do repositório e próximo passo

| Verificação | Resultado |
| --- | --- |
| Arquivos de produto criados | **4** (2 serviços, 1 support, 1 request) |
| Arquivos de produto alterados | **2** (controller, rotas) |
| Arquivos de teste criados | **3** (2 artefatos + 1 trait) |
| Evidências | `docs/reports/evidence/GRAF-COM-B1-F5/` — 5 `.md` + `f5-sha256.txt` (+4 `.log` ignorados) |
| Suíte oficial | `unit 31/410 · feature 372/6.715 · full 403/7.125`, `steps_failed=0 suite_exit=0` |
| `php -l` | limpo nos 9 arquivos |
| Banco de `dev` | **não consultado** (a F5 não mede impacto em dado existente) |
| Commit / push / deploy | **nenhum** |

**Próximo passo:** **F6** (mecanismo de precificação) continua **bloqueado** por
`D-B1-12` + política comercial aprovada (§10.3) e não foi iniciado. A **F7**
(homologação) depende das fases concluídas, das evidências e de `P-B1-07`
(`E-01`) — sem material custeado no dev, a homologação **numérica** segue
impedida.

