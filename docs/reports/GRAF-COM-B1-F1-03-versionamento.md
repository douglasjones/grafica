# GRAF-COM-B1-F1-03 — Preparação do versionamento isolado

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-COM-B1-F1-03** — inspeção e preparação do versionamento **exclusivo** da entrega F1, preservando as alterações anteriores não commitadas |
| Referências | `GRAF-COM-B1-ARQ-02` (R2), `GRAF-COM-B1-F1-relatorio.md` (F1-01), `GRAF-COM-B1-F1-02-verificacao.md` |
| Natureza | **Inspeção** — nenhum código, teste, migration ou configuração alterado; nenhum comando de escrita no Git |
| Data | 4 de novembro de 2026 |
| Parecer | **COMMIT ISOLADO BLOQUEADO** |

---

## 1. Branch e HEAD

| Item | Valor |
|---|---|
| Branch | `main` |
| `HEAD` | `32b0c0ba7e21d4cc96828dd919a2002f1a105a6b` |
| Autor / data do `HEAD` | Douglas Jones — `2026-10-26 10:41:00 -0300` |
| Mensagem | `docs(reports): consolida relatorios tecnicos, auditorias e evidencias de QA` |
| Commits anteriores imediatos | `30a1704 feat(fichas-tecnicas): consolida fichas tecnicas e motor de custos` → `9e9d94e feat(processos)` → `016b331 feat(recursos)` → `966ab14 feat(materiais)` → `be9c1bb feat(comercial)` |
| Working tree | **24 arquivos `M`** + **168 entradas `??`** (com `Support/Cost/` agregado como diretório; individualizado são **7 arquivos novos**) |

O `HEAD` já contém a linha de base funcional do módulo de fichas técnicas e do motor de custos
(`30a1704`), inclusive o D-2 (`material.zero_cost` / `stage.resource_zero_cost`) e o cálculo de
preparação no formato **legado** (`setup_cost` da etapa apenas, `TechnicalSheetCostService` com
**435 linhas**). Tudo o que veio depois — `GRAF-BASE-04.R13-F1/F2/F3`, `GRAF-COM-B0`, `GRAF-COM-B1-F1`
— está **somente no working tree**.

### 1.1 Ferramentas usadas

| Ferramenta | Uso |
|---|---|
| `mcp__codegraph.codegraph_explore` | **Primeira** ação de descoberta (regra do repositório): mapeou os 4 arquivos do núcleo, o blast radius de `TechnicalSheetCostService` / `TechnicalSheetReadinessService` / `CostInsumoMap` / `TechnicalSheetCostComposition` e o consumidor `TechnicalSheetController` |
| `git branch` / `git rev-parse` / `git log` | Branch e `HEAD` (§1) |
| `git status --porcelain -uall` | Inventário do working tree e individualização dos arquivos novos |
| `git diff --numstat` / `git diff` | Conteúdo e tamanho dos diffs dos 2 arquivos modificados |
| `git grep … HEAD -- backend` | **Prova estática** de ausência de símbolos no `HEAD` (§3.1) |
| `grep` / `wc` / `shasum -a 256` | Conferência de conteúdo e captura de linha de base de integridade |

**Nenhum** `git add`, `git commit`, `git push`, `git reset`, `git clean`, `git stash` ou
`git checkout` foi executado; nenhuma branch criada; nenhuma migration, build, teste ou deploy rodado.

---

## 2. Conferência dos dez arquivos contra a entrega F1 (condição 4)

Todos os dez arquivos do escopo **existem** e o **tamanho de cada um coincide exatamente** com a
tabela homologada do relatório F1 (§2.1–§2.3). Não há arquivo faltando nem divergência de papel.

### 2.1 Sete arquivos novos — `backend/app/Modules/TechnicalSheets/Support/Cost/`

| Arquivo | Linhas (relatório) | Linhas (disco) | `sha256` (linha de base) |
|---|---|---|---|
| `CompositionMaterialLink.php` | 59 | **59** ✓ | `29bc2f41037683aa9e6361b97f151d86a40a8cc3845676e7f1fbe63236c67c4e` |
| `CompositionResourceLink.php` | 42 | **42** ✓ | `8c10480a9373f747145c0e429f93ac88b81b26e154b6c539a57a62817b7aef8d` |
| `CompositionStage.php` | 124 | **124** ✓ | `eabf10795c8ab43aac0474ee8b4a83759a902934f035d11cf355b87e107a3d9b` |
| `CostInsumoMap.php` | 179 | **179** ✓ | `0adf040354b936467594b8b7ad3fa815f42080f4d1951d52ee1298f7a39a1124` |
| `TechnicalSheetCostComposition.php` | 74 | **74** ✓ | `2b87cfb42aa131994a6f66776603e95d0a291317656f34912c8c8395c7a251db` |
| `TechnicalSheetCostCompositionProjector.php` | 127 | **127** ✓ | `35e9cbf4416df843cff9c28e76760e6b27503c78ac217569febd50d016d4b209` |
| `TechnicalSheetCostInsumoResolver.php` | 128 | **128** ✓ | `d6137c9630c2b740ad22d5a0716b45e77c686f942842c91138a6b0563c481217` |

### 2.2 Dois arquivos modificados (`M`)

| Arquivo | Linhas (relatório) | Linhas (disco) | `git diff` | `sha256` (disco) |
|---|---|---|---|---|
| `Services/TechnicalSheetCostService.php` | 664 | **664** ✓ | `+303 / −74` (435 → 664) | `8c727448a2988fc1a819689dfcc9aef91fc9352d450faa40fd82c1b6a858f5c6` |
| `Services/TechnicalSheetReadinessService.php` | 297 | **297** ✓ | `+91 / −40` | `8e9077fc3a86883efbcdccf4451708f761737087d0f3e898ab3e0a9ede877cd9` |

### 2.3 Um arquivo novo de testes

| Arquivo | Linhas (relatório) | Linhas (disco) | `sha256` (disco) |
|---|---|---|---|
| `tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php` | 1.180 | **1.180** ✓ | `ffd5066165a02272b72382f78a584fde34f2675dd51e2a43086f33884c780156` |

Conclusão da §2: **nenhuma divergência entre os arquivos e o relatório homologado** no escopo, no
tamanho e no papel declarado. A condição de STOP nº 4 **não** é atingida por este eixo.

---

## 3. Dependências de alterações anteriores — **condição de STOP nº 1 ATINGIDA**

> O núcleo L3 do F1 **não** é autossuficiente. Ele consome constantes, métodos e uma coluna que
> **não existem no `HEAD`**.

### 3.1 Prova estática de ausência no `HEAD`

```
$ git grep -n -E 'SETUP_COST_MODES|setupCostMode|setup_cost_mode' HEAD -- backend
(vazio — 0 ocorrências em todo o backend)
```

Ou seja: **nenhum** dos símbolos abaixo existe no commit atual. `fixed_setup_cost` e
`nominal_speed`, em contrapartida, **existem** no `HEAD` (`Modules/ProductiveResources/Models/
ProductiveResource.php`, migration `2026_10_20_180000` rastreada) — dessa parte o F1 **não** depende.

### 3.2 Cadeia de dependência identificada

| # | Artefato consumido pelo F1 | Onde o F1 usa | Estado no `HEAD` | Entrega de origem |
|---|---|---|---|---|
| D-1 | `TechnicalSheetStage::SETUP_COST_MODE_STAGE` / `_RESOURCE` / `_STAGE_PLUS_RESOURCE`, `SETUP_COST_MODES`, `SETUP_COST_MODES_REQUIRING_DECLARED_COST` | `CompositionStage:69,77`; `TechnicalSheetCostService:209,215,541,542,545` | **ausente** | `GRAF-BASE-04.R13-F1` |
| D-2 | `TechnicalSheetStage::normalizeSetupCostMode()`, `setupCostMode()`, `setupCostModeLabel()`, `chargesDeclaredSetupCost()`, `chargesResourceSetupCost()` | `CompositionStage:61,69,77`; `Projector:99`; `ReadinessService:155`; teste `324,330,397-399,452-454,465,467,471,486,490` | **ausente** | `GRAF-BASE-04.R13-F1` |
| D-3 | Coluna `technical_sheet_stages.setup_cost_mode` | `Projector:99` (leitura) e teste `486` (`UPDATE` da modalidade legada) | **ausente** — migration **não rastreada** `migrations-core/2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php` | `GRAF-BASE-04.R13-F1` |
| D-4 | `TechnicalSheetService` aceitando/persistindo `setup_cost_mode` no payload (`+75` linhas) | `TechnicalSheetCostCompositionEquivalenceTest:997 sheetWith()` → `1155 sheetService()`, com `stageSpec(['setup_cost_mode' => …])` em `322-331` | **ausente** | `GRAF-BASE-04.R13-F2` |
| D-5 | `ValidatesVersionPayload` validando `setup_cost_mode` (`+135` linhas) | mesma fixture do teste novo | **ausente** | `GRAF-BASE-04.R13-F2` |
| D-6 | Contrato do envelope do R13-F3 (`totals.setup_stage`, `totals.setup_resource`, `setup_cost_declared/_stage/_resource`, `setup_cost_mode(_label)`, `setup_breakdown`) | asserções do teste novo (`336-345`, T-EQ-06 / T-PR-0x) e o próprio `TechnicalSheetCostService` | **ausente** (o `HEAD` só tem `totals.setup` legado) | `GRAF-BASE-04.R13-F3` |
| — | `ProductiveResource.fixed_setup_cost`, `nominal_speed`; `Support/BcMath`, `Support/UnitVocabulary` | `CostInsumoMap:75,159`; `Resolver:67`; `Projector:96` | **presentes no `HEAD`** ✓ | commitado |

### 3.3 Consequência técnica

Sobre o `HEAD` puro, os dez arquivos do F1 **não são nem executáveis**:

1. `CompositionStage` referencia `TechnicalSheetStage::SETUP_COST_MODES_REQUIRING_DECLARED_COST` →
   `Error: Undefined constant` no primeiro acesso;
2. `TechnicalSheetCostCompositionProjector::project()` chama `$stage->setupCostMode()` →
   `Error: Call to undefined method TechnicalSheetStage::setupCostMode()`;
3. `TechnicalSheetCostService` referencia `TechnicalSheetStage::SETUP_COST_MODES` em
   `assertSetupCostModesAreComputable()` → `Error: Undefined constant`;
4. sem a migration `2026_10_26_120000`, a coluna `setup_cost_mode` não existe e o teste novo falha
   já na fixture (`T-EQ-06`, `T-PR-01`) e no `UPDATE` da modalidade legada;
5. sem D-4/D-5, o payload `setup_cost_mode` das fixtures não é aceito/persistido, e as expectativas
   **externas** de `T-EQ-06` (`40.0000 / 100.0000`) e dos casos de `stage_plus_resource` não são
   alcançáveis.

Portanto: **o commit restrito aos dez arquivos não é reproduzível a partir do `HEAD` atual**
(item 4 das verificações obrigatórias → **NÃO**), e a condição de STOP nº 1 está caracterizada.

---

## 4. Arquivos que carregam mais de uma entrega — **condição de STOP nº 2 ATINGIDA**

O `git diff` é medido contra o `HEAD` (`32b0c0b`), portanto **tudo** o que as entregas não
commitadas escreveram nos dois serviços aparece nele. Pior: os blocos estão **dentro dos mesmos
métodos** que o F1 reescreveu.

### 4.1 `TechnicalSheetCostService.php` (`+303 / −74`)

| Bloco no diff | Origem | Situação |
|---|---|---|
| `calculate()` projetando e delegando; `calculateComposition()`; `calculateFromComposition()`; `assertSetupCostModesAreComputable()`; métodos privados recebendo `CompositionStage`/`CompositionMaterialLink`/`CostInsumoMap` | **F1** | alvo do versionamento |
| `totals.setup_stage` / `totals.setup_resource` e a quebra `informativeSetupCost` | **R13-F3** | **entrega diferente**, no mesmo `buildResult()` |
| `setup_cost_declared` / `setup_cost_stage` / `setup_cost_resource` / `setup_cost_mode` / `setup_cost_mode_label` / `setup_breakdown` (etapa e recursos) | **R13-F3** (+ vocabulário do R13-F1) | **entrega diferente**, no mesmo `computeStage()` |

Hunks afetados: `@@ -123,42 +159,143 @@` (grande bloco de `computeStage`), `@@ -250,55 +400,100 @@`,
`@@ -306,22 +501,28 @@`, `@@ -330,7 +531,34 @@` — os dois assuntos aparecem intercalados na **mesma**
região, portanto separar por arquivo é impossível e separar por hunk exigiria `git add -p`
(**proibido** por esta SPEC).

### 4.2 `TechnicalSheetReadinessService.php` (`+91 / −40`)

| Grupo | Conteúdo | Origem |
|---|---|---|
| G-1 | imports `Support\Cost\*`, `__construct`, `evaluate()` adaptador, `evaluateComposition()` | **F1** |
| G-2 | troca de model por DTO (`$stage->setupCost`/`runTimeMinutes`/`isOutsourced`, `CostInsumoMap`) | **F1** |
| G-3 | `chargesDeclaredSetupCost()` na condição de `stage.setup_cost_missing` + nova `message` de `stage_plus_resource` | **R13-F1** — a própria verificação F1-02 (§4.1, linha 259) classifica G-3 como “**pré-existente** — foi entregue pelo `GRAF-BASE-04.R13-F1`, **não** pelo F1” |

O arquivo contém, portanto, **duas entregas**.

> **Prova de que G-3 é de outra entrega:** `git grep 'setupCostMode' HEAD -- backend` devolve vazio —
> o `HEAD` não possui o método, logo a linha não poderia ter vindo do `HEAD`.

---

## 5. Documentação e evidências associadas ao versionamento

| Item | Estado no Git | Deve acompanhar o commit do F1? |
|---|---|---|
| `docs/reports/GRAF-COM-B1-F1-relatorio.md` (25.225 B) | `??` (novo) | **Sim** — relatório homologado da entrega |
| `docs/reports/GRAF-COM-B1-F1-02-verificacao.md` (31.668 B) | `??` (novo) | **Sim** — verificação que sustenta o F1-R02 e a classificação G-1/G-2/G-3 |
| `docs/reports/evidence/GRAF-COM-B1-F1/` (6 arquivos: `b1f1-targeted-tests.log`, `b1f1-suites.log`, `b1f1-suites-summary.txt`, `b1f1-php-lint.log`, `b1f1-negative-control-mutant.log`, `b1f1-after-restore.log`) | `??` (novo) | **Sim** — evidência primária do F1 |
| `docs/reports/evidence/GRAF-COM-B1-F1-02/` (8 arquivos: `f1-02-verificacao.json`, `f1-02-rules.json`, `f1-02-readiness-vs-head.diff`, `head-32b0c0b-TechnicalSheetReadinessService.php`, `verify-f1-02.php`, `verify-f1-02-rules.php`, `f1-02-testes-direcionados.log`, `f1-02-suites.log`) | `??` (novo) | **Sim** — evidência da verificação (contém a cópia do `HEAD` usada como referência) |
| `docs/reports/GRAF-COM-B1-F1-03-versionamento.md` (este documento) | `??` (novo) | **Sim** — parecer de versionamento |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` (186.257 B — SPEC R2) | `??` (novo) | Recomendado (contrato da entrega), mas **não** é artefato do F1 |
| `docs/reports/GRAF-COM-B1-DIAG-01.md` | `??` (novo) | **Não** — diagnóstico anterior, entrega distinta |

> **Atenção:** o commit do F1 **não** pode ser apenas “código”. Se o commit levar os `Support/Cost/*`
> sem a migration `2026_10_26_120000` e sem o `TechnicalSheetStage`, o repositório fica com código
> que não carrega (§3.3).

---

## 6. Riscos de versionamento

| ID | Risco | Severidade | Observação |
|---|---|---|---|
| **S-01** | Commit dos 10 arquivos isolados deixa o repositório **inoperante** (`Error: Undefined constant` / `Call to undefined method` em `Support/Cost/*`) | **Bloqueante** | Prova estática em §3.1 + cadeia §3.2 |
| **S-02** | `TechnicalSheetCostService.php` leva junto o código do **R13-F3** (`setup_breakdown`), e `TechnicalSheetReadinessService.php` leva junto o **R13-F1** (G-3) | **Bloqueante** | Intercalado nos mesmos métodos; `git add -p` proibido |
| **S-03** | Sem a migration `2026_10_26_120000` o commit não se reproduz em ambiente limpo (coluna `setup_cost_mode` ausente) | Alta | Migration é aditiva e já existe no working tree, mas **não rastreada** |
| **S-04** | `F1-R02` — identidade **byte a byte** do `TechnicalSheetReadinessService` reconstruído não provada | Média | Mitigado por equivalente comportamental (11/11 em dado real + 20 casos); aceite do Gerente pendente |
| **S-05** | `F1-R04` — working tree já sujo (**24 `M`** + **168 `??`**) | Média | Recontado nesta rodada; o F1-R04 citava 164 `??` (o F1 acrescentou os próprios arquivos) |
| **S-06** | Verificação F1-02 §4.1 afirma que G-3 “reflete o estado que o R13-F1 deixou **no HEAD**” | Baixa (documental) | Imprecisão: o R13-F1 está **apenas** no working tree (`git grep` no `HEAD` = 0). O conteúdo do arquivo está correto e coerente com a classificação G-3 |
| **S-07** | Verificação F1-02 §4.1 registra o diff como “−40 / +88”; a medição atual e o próprio arquivo de evidência dão **−40 / +91** | Baixa (documental) | `f1-02-readiness-vs-head.diff` recontado: `add=91 del=40` — igual ao `git diff` de hoje; o texto “+88” é erro de digitação do relatório, não divergência de conteúdo |
| **S-08** | Testes de feature do módulo (`TechnicalSheetCostCalculationTest`, `TechnicalSheetsModuleTest`) estão `M` por outras entregas | Média | Não podem entrar no commit do F1 sem arrastar R13-F2/F3 |

---

## 7. Parecer

# **COMMIT ISOLADO BLOQUEADO**

Duas condições de STOP foram atingidas, e **nenhuma** delas foi corrigida automaticamente:

| Condição (§5 da SPEC) | Situação | Evidência |
|---|---|---|
| “A F1 depende de alterações anteriores não presentes no `HEAD`” | **ATINGIDA** | §3.1 (`git grep` = 0 ocorrências) e §3.2 (D-1…D-6) |
| “Algum arquivo conter modificações de outras entregas” | **ATINGIDA** | §4.1 (`TechnicalSheetCostService`, R13-F3) e §4.2 (`TechnicalSheetReadinessService`, G-3 do R13-F1) |
| “Não for possível isolar o commit com segurança” | **ATINGIDA** (decorrência das duas acima) | §3.3 e §4 |
| “Divergência entre os arquivos e o relatório homologado” | **NÃO atingida** | §2 — dez arquivos, dez tamanhos idênticos aos homologados |

**Conclusão:** o conjunto de dez arquivos está íntegro e corresponde ao relatório, mas **não** forma
uma unidade versionável autônoma. Ele é a **camada de cima** de uma pilha de três entregas não
commitadas do mesmo subsistema (`GRAF-BASE-04.R13-F1`, `-F2`, `-F3`) e **referencia**, por
constantes/métodos/coluna, artefatos dessas entregas.



---

## 8. Lista fechada — arquivos autorizáveis para futuro commit

### 8.1 Núcleo F1 (10 arquivos — escopo desta SPEC)

| # | Arquivo | Estado | `sha256` de referência |
|---|---|---|---|
| 1 | `backend/app/Modules/TechnicalSheets/Support/Cost/CompositionMaterialLink.php` | `??` | `29bc2f41…6c67c4e` |
| 2 | `backend/app/Modules/TechnicalSheets/Support/Cost/CompositionResourceLink.php` | `??` | `8c10480a…7b7aef8d` |
| 3 | `backend/app/Modules/TechnicalSheets/Support/Cost/CompositionStage.php` | `??` | `eabf1079…e107a3d9b` |
| 4 | `backend/app/Modules/TechnicalSheets/Support/Cost/TechnicalSheetCostComposition.php` | `??` | `2b87cfb4…5c7a251db` |
| 5 | `backend/app/Modules/TechnicalSheets/Support/Cost/CostInsumoMap.php` | `??` | `0adf0403…8f7a39a1124` |
| 6 | `backend/app/Modules/TechnicalSheets/Support/Cost/TechnicalSheetCostInsumoResolver.php` | `??` | `d6137c96…63c481217` |
| 7 | `backend/app/Modules/TechnicalSheets/Support/Cost/TechnicalSheetCostCompositionProjector.php` | `??` | `35e9cbf4…d016d4b209` |
| 8 | `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php` | `M` (+303/−74) | `8c727448…6a858f5c6` |
| 9 | `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php` | `M` (+91/−40) | `8e9077fc…e9ede877cd9` |
| 10 | `backend/tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php` | `??` | `ffd50661…c84c780156` |

### 8.2 Pré-requisitos **obrigatórios** (não são F1, mas o F1 não roda sem eles)

| # | Arquivo | Estado | Por que é obrigatório |
|---|---|---|---|
| P-1 | `backend/database/migrations-core/2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php` | `??` | Cria a coluna `technical_sheet_stages.setup_cost_mode` (D-3) |
| P-2 | `backend/app/Modules/TechnicalSheets/Models/TechnicalSheetStage.php` | `M` (+93) | Constantes e métodos do D-1/D-2 |
| P-3 | `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php` | `M` (+75) | Persiste `setup_cost_mode` do payload (D-4); usado pela fixture do teste novo |
| P-4 | `backend/app/Modules/TechnicalSheets/Requests/Concerns/ValidatesVersionPayload.php` | `M` (+135) | Valida `setup_cost_mode` (D-5) |
| P-5 | `backend/app/Modules/TechnicalSheets/Requests/StoreTechnicalSheetRequest.php` | `M` | Encaminha o payload |
| P-6 | `backend/app/Modules/TechnicalSheets/Requests/UpdateTechnicalSheetVersionRequest.php` | `M` | Encaminha o payload |
| P-7 | `backend/app/Modules/TechnicalSheets/Presenters/TechnicalSheetVersionPresenter.php` | `M` (+8) | Expõe a modalidade ao L2 |

### 8.3 Deliberadamente **fora** do versionamento do F1

`frontend/**` (R13-F2/F3), `backend/app/Services/Audit/AuditLogService.php`,
`backend/tests/Support/` + `AuditLogOriginTest.php` + `CompanyIsolationHarnessTest.php` (GRAF-COM-B0),
`AGENTS.md`, `frontend/package.json`, `docs/reports/*` de outras entregas (R13-F1…F4.2, IA-DEMO,
`GRAF-COM-01-A/B`, `GRAF-COM-B0`, `GRAF-COM-B1-DIAG-01`) e as evidências das demais fases.

---

## 9. Procedimento proposto para o próximo passo (não executado)

> Nenhuma alternativa abaixo foi executada. Todas exigem **autorização do Gerente**.

### Opção A — “isolado em 2 passos” (**não recomendada**)

1. `commit P` = P-1…P-7 **+ o conteúdo pré-F1** de `TechnicalSheetCostService`/`TechnicalSheetReadinessService`
   (= `HEAD` + R13-F1/F2/F3, sem o refactor do F1);
2. `commit F1` = os dez arquivos §8.1 + §5.

**Impedimento:** o conteúdo **pré-F1** desses dois serviços **não existe em lugar nenhum** — não há
backup, não está no `HEAD` e não está no índice (é a mesma lacuna registrada em `F1-R02`). Produzi-lo
exigiria reverter o refactor à mão, reintroduzindo o risco que o F1-02 tentou eliminar.

### Opção B — commit composto do subsistema (**recomendada**)

Um único commit técnico coerente, cobrindo a pilha backend do subsistema de fichas técnicas:

```
backend/app/Modules/TechnicalSheets/Support/Cost/*.php                              (7 novos — F1)
backend/app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php          (F1 + R13-F3)
backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php     (F1 + R13-F1)
backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php              (R13-F2)
backend/app/Modules/TechnicalSheets/Models/TechnicalSheetStage.php                  (R13-F1)
backend/app/Modules/TechnicalSheets/Requests/Concerns/ValidatesVersionPayload.php   (R13-F2)
backend/app/Modules/TechnicalSheets/Requests/StoreTechnicalSheetRequest.php         (R13-F2)
backend/app/Modules/TechnicalSheets/Requests/UpdateTechnicalSheetVersionRequest.php (R13-F2)
backend/app/Modules/TechnicalSheets/Presenters/TechnicalSheetVersionPresenter.php   (R13-F1/F3)
backend/database/migrations-core/2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php (R13-F1)
backend/tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php                 (F1)
docs/reports/GRAF-COM-B1-F1-relatorio.md
docs/reports/GRAF-COM-B1-F1-02-verificacao.md
docs/reports/GRAF-COM-B1-F1-03-versionamento.md
docs/reports/evidence/GRAF-COM-B1-F1/
docs/reports/evidence/GRAF-COM-B1-F1-02/
```

Mensagem sugerida: `feat(fichas-tecnicas): modalidades de preparacao e nucleo L3 de composicao de custo`.

Justificativa: cada commit passa a ser **construível e testável**; a atribuição de autoria por entrega
fica registrada neste documento e no relatório F1 (§2.5); nenhum arquivo de `frontend/` nem de outra
frente entra.

### Opção C — aguardar o fechamento do ciclo R13 (mais conservadora)

Commitar primeiro R13-F1/F2/F3 como entregas próprias (incluindo o `frontend/` delas) e, em seguida,
o F1. É a opção mais fiel à separação por entrega, mas exige decidir o destino do refactor que já está
**dentro** dos dois serviços — que só se separa reconstruindo o estado pré-F1 (ver Opção A).

### Pré-condições antes de qualquer `git add` (checklist)

1. `F1-R02` aceito pelo Gerente (ou releitura do `TechnicalSheetReadinessService`, 297 linhas);
2. `F1-R03` ratificado (12 testes em vez de 10);
3. `shasum -a 256` dos dez arquivos conferido contra a §2 — evita commitar conteúdo alterado entre a
   inspeção e o commit;
4. `php -l` nos dez arquivos;
5. `phpunit --filter 'TechnicalSheetCostCompositionEquivalenceTest|TechnicalSheetCostCalculationTest|TechnicalSheetsModuleTest'`;
6. `infrastructure/tests/run-suites.sh suites` (esperado: **250 testes / 4.152 asserções**, exit 0);
7. conferir `git status` de que **nada** de `frontend/`, `AGENTS.md`, `AuditLogService` ou dos testes da
   B0 entrou no índice.

---

## 10. Conformidade com as restrições da SPEC

| Restrição | Cumprida | Observação |
|---|---|---|
| Não executar `git add/commit/push/reset/clean/stash/checkout` | **Sim** | Apenas `branch`, `rev-parse`, `log`, `status`, `diff`, `grep` (leitura) |
| Não modificar código, testes ou configurações | **Sim** | Nenhum arquivo de `backend/` ou `frontend/` tocado |
| Não criar ou alterar branches | **Sim** | `main` intacta |
| Não executar migrations, builds ou deploy | **Sim** | Nenhum `artisan`, `phpunit`, `npm`, `tsc` ou `next` executado |
| Não incluir automaticamente outros arquivos | **Sim** | §8.3 lista o que fica fora |
| Não iniciar F2 | **Sim** | F2 não iniciado |

Única escrita desta rodada: **este documento** (`docs/reports/`, `??`), exigido pelo §6 da SPEC.

---

## 11. Encerramento

**Veredito: COMMIT ISOLADO BLOQUEADO** — o F1 está íntegro (dez arquivos, tamanhos idênticos ao
relatório homologado), mas **não** é versionável isoladamente a partir do `HEAD 32b0c0b`, porque
depende de símbolos, coluna e validação que só existem em entregas anteriores não commitadas, e porque
os dois serviços modificados carregam, no mesmo método, código de outras entregas.

Aguardando **autorização do Gerente** para (a) escolher a opção de versionamento (§9) e
(b) deliberar sobre `F1-R02` / `F1-R03`. **Nada foi commitado, empurrado, migrado, construído ou
implantado.**

