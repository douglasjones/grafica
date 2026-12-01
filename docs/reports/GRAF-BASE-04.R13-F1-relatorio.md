# GRAF-BASE-04.R13-F1 — MODALIDADE DO CUSTO DE PREPARAÇÃO POR ETAPA (`stage` · `resource` · `stage_plus_resource`)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-04.R13-F1 — dar ao motor de custo da ficha técnica a escolha de **onde** nasce o custo de preparação do lote, por etapa, **sem alterar nenhum total histórico** |
| Módulo | `productive.technical_sheets` — migration, model `TechnicalSheetStage`, validação, `TechnicalSheetService`, `TechnicalSheetCostService`, `TechnicalSheetReadinessService`, `TechnicalSheetVersionPresenter` |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | **Evolução aditiva do motor de custo** (1 migration, 8 arquivos de produto, 1 arquivo de teste). Sem commit, sem push, sem deploy, sem alteração de dados |
| Entregável | Este relatório + evidências em `docs/reports/evidence/GRAF-BASE-04.R13-F1/` |
| Resultado | `TechnicalSheetCostCalculationTest` **19 testes / 278 asserções** verdes; suíte completa **231 testes / 3.897 asserções / 0 falhas** (exit 0); migration aplicada em dev e 6 linhas existentes intactas com `setup_cost_mode = stage` |
| Veredito | **CONCLUÍDO (F1)** — a modalidade é opt-in, o default é o legado e a V15 (AM-01, `setup = 1425.0000`) permanece idêntica. F2 (editor) e F3 (apresentação) **não iniciados** |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "setupCostMode TechnicalSheetStage SETUP_COST_MODE_RESOURCE syncStages calculate TotalResourceSetup TechnicalSheetReadinessService setup_cost_mode"` | Caminho de chamada confirmado: **`syncStages` → `resolveSetupCostMode` → `setupCostMode`**; a modalidade é resolvida na escrita e lida pelo motor pela mesma função de normalização |
| *Blast radius* retornado | `TechnicalSheetStage` com **32 chamadores** (readiness, cost, service, validação, presenter + requests); `setupCostMode` com 7 chamadores diretos → obrigou a manter `null`/valor inválido caindo no legado em **todos** os pontos de leitura |
| Indicador de atualização | Índice **atualizado** (`codegraph sync` → *Already up to date*) |
| Observação sobre o índice | O *blast radius* marca `syncStages`/`setupCostMode` como “no covering tests found”; é limitação da heurística do índice (os testes cobrem por **rota HTTP**, não por chamada direta) — comprovado por 12 testes novos verdes |
| Leitura direta (complemento) | `TechnicalSheetCostService.php` (parcelas e totais), `TechnicalSheetService.php` (`syncStages`/`cloneChildren`/`resolveSetupCostMode`), `TechnicalSheetReadinessService.php` (bloqueio de `setup_cost`), `TechnicalSheetVersionPresenter.php`, `ValidatesVersionPayload.php`, migration e o arquivo de teste |

### 0.2 Ambiente de execução

| Item | Valor |
|---|---|
| Backend | stack docker isolada (`/tmp/r13-test.sh` → `php artisan test` dentro do container) — **nenhum** `phpunit`/PHP local foi usado |
| Banco de dev | MySQL `gpros_grafica_dev`, base `gpros_grafica_dev`; consultado apenas por `SELECT`/`SHOW COLUMNS` |
| API de dev | `http://localhost:8090/api/v1`, login **real** (`admin@gpros-grafica.test`), token em `data.token` |
| Credenciais | `~/.config/gpros-grafica-core/core-credentials.json` (fora do repositório) |
| Ferramentas auxiliares | `python3` (scripts de leitura da API, versionados em `evidence/…/*.py`), `git diff` para provar que o contrato é só aditivo |

### 0.3 Artefatos da rodada

| Arquivo | Papel |
|---|---|
| `evidence/GRAF-BASE-04.R13-F1/f1-migration-dev.txt` | `migrate:status`, `SHOW COLUMNS` da coluna criada e prova de que as 6 linhas existentes seguem com `stage` |
| `evidence/GRAF-BASE-04.R13-F1/f1-tests-cost.log` | Execução do `TechnicalSheetCostCalculationTest` (19 testes / 278 asserções, exit 0) |
| `evidence/GRAF-BASE-04.R13-F1/f1-tests-full-suite.log` | Suíte completa (231 testes / 3.897 asserções / 0 falhas, exit 0) |
| `evidence/GRAF-BASE-04.R13-F1/f1-tests-regressao-fichas.log` | Regressão fichas: `TechnicalSheetCostCalculationTest` + `TechnicalSheetsModuleTest` (30 testes / 441 asserções, exit 0) |
| `evidence/GRAF-BASE-04.R13-F1/f1-api-real-data.txt` + `.py` | Leitura da modalidade e do custo fixo por recurso nas **5 versões ativas** do dev, via API com login real |
| `evidence/GRAF-BASE-04.R13-F1/f1-contrato-diff.txt` | Prova de que a resposta de custo sofreu **apenas acréscimo de chaves** (única linha de código removida: a fórmula antiga de preparação) |
| `evidence/GRAF-BASE-04.R13-F1/f1-paridade-am01.txt` | Aritmética explícita da AM-01 (V15) sob a modalidade legada |


---

## 1. Escopo

| # | Item | Situação |
|---|---|---|
| 1 | Aceitar `stages.*.setup_cost_mode` = `stage` \| `resource` \| `stage_plus_resource` | ✅ §2.2 |
| 2 | Default legado (`stage`) para cliente antigo e para etapa nova sem o campo | ✅ 4 testes |
| 3 | Atualização parcial **sem** o campo preserva a modalidade gravada | ✅ 1 teste |
| 4 | Modalidade inválida → **422** com mensagem em PT-BR, sem gravar nada | ✅ 1 teste |
| 5 | Em `resource`, cobrar o custo fixo de **todos** os recursos vinculados (multiplicidade incluída) | ✅ 1 teste |
| 6 | Em `stage_plus_resource`, somar as duas parcelas **uma vez por lote** | ✅ 1 teste |
| 7 | Parcela não cobrada continua exposta como **informativa** (sem cobrança dupla) | ✅ 2 testes |
| 8 | Aptidão: `setup_cost` só é obrigatório quando é cobrado | ✅ 2 testes |
| 9 | Clonar versão preserva a modalidade | ✅ 1 teste |
| 10 | Modalidade não pode mexer no **tempo** de preparação (R-16) | ✅ 1 teste |
| 11 | Modalidade é resolvida **por etapa**, não por versão | ✅ 1 teste |
| 12 | Totais da V15 (AM-01) inalterados | ✅ §6 |
| 13 | Nenhum dado reescrito pela migration, nenhum contrato removido | ✅ §3 e §7 |
| 14 | Editor/interface para escolher a modalidade (**F2**) e apresentação da decomposição (**F3**) | ⏳ fora do F1 (não iniciados) |

---

## 2. Regra entregue

### 2.1 Vocabulário único (modelo)

`TechnicalSheetStage` é a **fonte única** do vocabulário e dos rótulos:

| Constante | Valor | Rótulo (PT-BR) | Significado |
|---|---|---|---|
| `SETUP_COST_MODE_STAGE` | `stage` | *Somente custo da etapa* | cobra apenas o `setup_cost` declarado na etapa (comportamento do 04.C1) |
| `SETUP_COST_MODE_RESOURCE` | `resource` | *Somente custo dos recursos* | cobra apenas Σ `fixed_setup_cost` dos recursos vinculados |
| `SETUP_COST_MODE_STAGE_PLUS_RESOURCE` | `stage_plus_resource` | *Etapa + recursos* | soma as duas parcelas |
| `SETUP_COST_MODE_LEGACY` | `stage` | — | alias do default histórico, usado na escrita e na normalização |

`normalizeSetupCostMode()` transforma ausente/desconhecido em `stage`; `setupCostMode()` nunca devolve `null`; `chargesDeclaredSetupCost()` e `chargesResourceSetupCost()` respondem “esta parcela entra no total?”. Como o índice acusa **32 chamadores** do modelo, a normalização é o que garante que nenhuma leitura nova invente cobrança sobre dado antigo.

### 2.2 Resolução na escrita (`TechnicalSheetService::resolveSetupCostMode`)

| Caso | Resultado |
|---|---|
| payload traz modalidade válida | grava o informado |
| payload traz valor fora do vocabulário | **422** (`FormRequest` barra; a guarda do serviço repete a checagem para payload interno) |
| payload **omite** o campo e a etapa **existe** | preserva a modalidade gravada (atualização parcial nunca rebaixa para o legado em silêncio) |
| payload **omite** o campo e a etapa é **nova** | `DEFAULT_SETUP_COST_MODE_FOR_NEW_STAGE` = `stage` |

`cloneChildren` copia `$stage->setupCostMode()` — nova versão não pode mudar a conta do lote.

### 2.3 Fórmulas no motor (`TechnicalSheetCostService`)

Com `S = ceil(Q / BQ)` (lotes, C3/D-3) e `m_r` = multiplicidade do recurso vinculado:

```
parcela_etapa       = Σ_etapas (setup_cost_e × S)                 [cobrada em stage, stage_plus_resource]
parcela_recurso     = Σ_etapas (Σ_r fixed_setup_cost_r × m_r) × S  [cobrada em resource, stage_plus_resource]
setup (cobrado)     = parcela_etapa_cobrada + parcela_recurso_cobrada
setup (informativo) = o que a modalidade NÃO cobra (nunca somado ao total)
total_etapa         = materiais + tempo + setup_cobrado + terceirizado
```

- Toda a aritmética continua em `BcMath` (C7) — nenhum `float` novo.
- O tempo de preparação (`setup_time_minutes`) **não** depende da modalidade: ela decide dinheiro, não minutos (teste 18).
- Sem cobrança dupla: em `stage` a parcela de recurso é exposta em `resources[].setup_cost` com `setup_cost_charged = false` e entra em `setup_breakdown.not_charged_total`.

### 2.4 Aptidão (`TechnicalSheetReadinessService`)

`stage.setup_cost_missing` passa a ser emitido **apenas** nas modalidades que cobram o valor declarado (`stage` e `stage_plus_resource`). Em `resource`, `setup_cost` ausente não bloqueia a ativação e continua `null` — nada de valor inventado. Em `stage_plus_resource` a mensagem explica por que o campo é exigido. Nenhum código de bloqueio novo foi criado e nenhum `path` mudou (`stages.N.setup_cost`).

### 2.5 Contrato da API (somente aditivo)

| Local | Chaves novas |
|---|---|
| `data.totals` | `setup_stage`, `setup_resource` (além do `setup` já existente) |
| `data.stages[]` | `setup_cost_mode`, `setup_cost_mode_label`, `setup_cost_declared`, `setup_cost_stage`, `setup_cost_resource`, `setup_breakdown` |
| `data.stages[].setup_breakdown` | `mode`, `mode_label`, `batches`, `stage{declared,per_batch,amount,charged}`, `resources{per_batch,amount,charged,count}`, `charged_total`, `not_charged_total` |
| `data.stages[].resources[]` | `fixed_setup_cost`, `setup_per_batch`, `setup_cost`, `setup_cost_charged` |
| `GET /technical-sheets/{id}/versions/{v}` | `stages[].setup_cost_mode`, `stages[].setup_cost_mode_label`, `stages[].resources[].fixed_setup_cost` |

A única linha de código **removida** de todo o diff do motor é `$setupCost = BcMath::mul($stage->setup_cost, $batches);` (substituída pela soma por modalidade) — prova em `f1-contrato-diff.txt`. Nenhum campo existente foi renomeado ou removido, então o frontend atual continua lendo tudo o que já lia.

---

## 3. Migration e preservação de dados

`backend/database/migrations-core/2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php` (caminho operacional correto — SPEC M3.2):

| Aspecto | Decisão |
|---|---|
| Operação | `ALTER TABLE technical_sheet_stages ADD COLUMN setup_cost_mode VARCHAR(24) NOT NULL DEFAULT 'stage' AFTER setup_cost` — **estritamente aditiva** |
| Backfill | **Nenhum.** Não existe `UPDATE`: toda linha antiga passa a ler o default, que é exatamente o comportamento histórico |
| Tipo | `string(24)` validada na aplicação (não `enum`), pelo mesmo motivo de `productive_resources.speed_unit`: nova modalidade não exige `ALTER` de enum |
| `down()` | remove apenas a coluna criada por esta migration |

Evidência (`f1-migration-dev.txt`), colhida **depois** do `migrate --force` em dev:

| Prova | Resultado |
|---|---|
| `migrate:status` | `2026_10_26_120000_… [15] Ran` |
| `SHOW COLUMNS … LIKE 'setup_cost_mode'` | `varchar(24)`, `Null: NO`, `Default: stage` |
| Linhas existentes | `count = 6`, `MAX(updated_at) = 2026-10-21 16:40:51`, `SUM(setup_cost) = 221.0000` — **idênticos** ao estado anterior à migration |
| Distribuição | `stage: 6` (100% das linhas) — nenhum registro precisou ser tocado |

---

## 4. Arquivos alterados (9 modificados + 1 novo)

| Arquivo | Δ | O que mudou |
|---|---|---|
| `migrations-core/2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php` | **novo** | coluna aditiva com default legado |
| `…/Models/TechnicalSheetStage.php` | +93 | constantes, rótulos, `fillable`, `normalizeSetupCostMode`, `setupCostMode`, `setupCostModeLabel`, `chargesDeclaredSetupCost`, `chargesResourceSetupCost` |
| `…/Services/TechnicalSheetCostService.php` | +79/−4 | parcelas por modalidade, totais decompostos, `setup_breakdown`, decomposição por recurso |
| `…/Services/TechnicalSheetService.php` | +59 | `resolveSetupCostMode`, persistência em `syncStages`, cópia em `cloneChildren` |
| `…/Services/TechnicalSheetReadinessService.php` | +14/−4 | exigência de `setup_cost` condicionada à modalidade |
| `…/Presenters/TechnicalSheetVersionPresenter.php` | +8 | expõe `setup_cost_mode`, rótulo e `fixed_setup_cost` |
| `…/Requests/Concerns/ValidatesVersionPayload.php` | +9 | regra `in:` sobre `SETUP_COST_MODES` |
| `…/Requests/StoreTechnicalSheetRequest.php` | +1 | mensagem PT-BR (store) |
| `…/Requests/UpdateTechnicalSheetVersionRequest.php` | +1 | mensagem PT-BR (update) |
| `backend/tests/Feature/TechnicalSheetCostCalculationTest.php` | +628 | 12 testes novos + helpers `secondaryStage`, `createSecondaryResource`, `createSecondaryMaterial`, `modeStage` |

Nenhum arquivo de frontend foi tocado: o F1 é backend/contrato. `php -l` limpo nos 10 arquivos.


---

## 5. Testes

### 5.1 Cenários novos (12) em `TechnicalSheetCostCalculationTest`

| # | Teste | Prova |
|---|---|---|
| 1 | `test_default_setup_cost_mode_keeps_legacy_stage_total_for_v15_am01` | sem `setup_cost_mode` no payload: 19 lotes, `setup = 1425.0000` (855 + 570), `setup_resource = 0`, recurso informativo 950 |
| 2 | `test_resource_mode_charges_setup_cost_of_every_linked_resource` | 2 recursos (50×1 + 12,50×2 = 75/lote), Q 2.500 → 3 lotes → `setup_resource = 225.0000`, etapa não cobrada |
| 3 | `test_stage_mode_keeps_resource_setup_cost_informative` | `setup = 40.0000`, recurso 100 informativo, `not_charged_total = 100.0000` |
| 4 | `test_stage_plus_resource_mode_sums_both_parcels_once_per_batch` | 40 + 100 = 140; total 1.982,1500 (materiais 282,1500 + tempo 1.560,0000) |
| 5 | `test_partial_update_preserves_mode_and_explicit_mode_switches_it` | omitir preserva `resource`; declarar `stage` troca; `message` no topo da resposta |
| 6 | `test_new_stage_without_mode_falls_back_to_legacy_stage_default` | etapa nova sem o campo nasce `stage` |
| 7 | `test_invalid_setup_cost_mode_is_rejected_on_store_and_update` | 422 nos dois verbos com a mensagem exata; nada gravado |
| 8 | `test_resource_mode_does_not_require_declared_setup_cost` | aptidão sem bloqueio, `setup_cost` segue `null` |
| 9 | `test_declared_setup_cost_is_required_by_stage_and_stage_plus_resource_modes` | bloqueio `stage.setup_cost_missing` + 422 na ativação |
| 10 | `test_new_version_clones_setup_cost_mode` | clonagem preserva a modalidade |
| 11 | `test_setup_cost_mode_does_not_change_preparation_time` | minutos de preparação idênticos nas três modalidades |
| 12 | `test_setup_cost_mode_is_resolved_per_stage` | duas etapas com modalidades diferentes no mesmo cálculo |

### 5.2 Resultados

| Execução | Resultado |
|---|---|
| `php artisan test --filter=TechnicalSheetCostCalculationTest` | **19 testes / 278 asserções / 0 falhas**, exit 0 (7 cenários pré-existentes preservados) |
| `--filter='TechnicalSheetCostCalculationTest\|TechnicalSheetsModuleTest'` | **30 testes / 441 asserções / 0 falhas**, exit 0 — o contrato do módulo de fichas continua verde (nenhum campo removido/renomeado afetou o `TechnicalSheetsModuleTest`) |
| suíte completa | **231 testes / 3.897 asserções / 0 falhas**, exit 0 |

Os 221 testes reportados pelo PHPUnit como *warnings* são o artefato de ambiente já conhecido da stack isolada (`file_get_contents(/var/www/html/.env)` em testes de configuração), não relacionados ao R13-F1: `⨯` = **0**.

### 5.3 Correções feitas no próprio teste (não no produto)

| Achado | Correção |
|---|---|
| Regra `distinct` da versão impede repetir recurso/material entre etapas | `secondaryStage()` cria recurso **e** material dedicados por etapa |
| `createSecondaryResource` não era idempotente entre cenários | `firstOrCreate` por empresa/código |
| Mensagem de validação não era legível por `assertJsonPath` | a chave do erro contém pontos (`version.stages.0.setup_cost_mode`), que `Arr::get` interpreta como caminho → passou a ler `$response->json('errors')[<chave literal>][0]` |
| `message` do update não está em `data.message` | asserção movida para o topo (`message`) |
| Expectativas multi-etapa somavam apenas o recurso primário | recalculadas com o secundário (`fixed_setup_cost = 12,5`): etapa 2 = (30 + 12,50) × 2 = **85**, totais `setup 125`, `setup_stage 100`, `setup_resource 25` |


---

## 6. Paridade com a V15 (AM-01) — nenhum total mudou

A V15 fechou `totals.setup = 1425.0000` (`stages.0.setup_cost = 855`, `stages.1.setup_cost = 570`) e registrou o risco **V15-F02** de que `fixed_setup_cost` não era consumido pelo motor. O R13-F1 resolve isso **sem tocar naquele número**:

| Etapa | `setup_cost` por lote | Lotes (`Q = 18,15`, `BQ = 1`) | Preparação cobrada |
|---|---|---|---|
| 1 — Impressão UV | 45,00 | 19 | 855,0000 |
| 2 — Laminação | 30,00 | 19 | 570,0000 |
| **Total (`stage`, default)** | 75,00 | 19 | **1.425,0000** ✅ igual à V15 |

Se o recurso passasse a ser cobrado por omissão, o valor mudaria (por isso o default é o legado e a cobrança é **opt-in** explícito). A aritmética está em `f1-paridade-am01.txt`, e o teste 1 do §5.1 replica exatamente esse cenário ponta a ponta pela API (payload **sem** `setup_cost_mode`).

---

## 7. Leitura em dados reais (dev, pós-migration)

`f1-api-real-data.txt` — login real, 5 versões ativas do banco de dev:

| Ficha / versão | `setup_cost_mode` | Rótulo devolvido pela API | `setup_cost` da etapa (por lote) | `fixed_setup_cost` do recurso |
|---|---|---|---|---|
| 28 / v32 | `stage` | *Somente custo da etapa* | 25,5000 | 0,0000 |
| 30 / v35 | `stage` | *Somente custo da etapa* | 35,0000 | 0,0000 |
| 31 / v36 | `stage` | *Somente custo da etapa* | 40,0000 | 0,0000 |
| 32 / v37 | `stage` | *Somente custo da etapa* | 60,0000 | 0,0000 |
| 33 / v38 | `stage` | *Somente custo da etapa* | 35,0000 | 0,0000 |

Leitura: (a) nenhuma versão antiga “ganhou” modalidade nova — todas leem o default sem backfill; (b) o rótulo é resolvido no servidor (o frontend não precisa duplicar o vocabulário); (c) `fixed_setup_cost` finalmente aparece no detalhe da versão — era o dado que o R13 existia para consumir e que **vale zero** nas referências atuais, o que explica por que o R13 é invisível nos números de hoje e por que a cobrança precisa ser decisão explícita de quem configura a etapa.

### 7.1 Ressalva honesta sobre o `GET …/cost` em dados reais

As 5 versões ativas retornam **422 `material.zero_cost`** (D-2) também depois do R13-F1, exatamente como antes: é o bloqueio pré-existente já registrado na GRAF-BASE-04.C1.H01 (todos os materiais em uso têm `reference_cost = 0`). Consequência metodológica:

- a **leitura** do contrato novo em dados reais é provada (§7);
- a **igualdade numérica** V15 ↔ motor é provada pela réplica em teste de feature (§6), não por execução ao vivo;
- nenhum dado foi criado/alterado para “furar” o bloqueio — o impedimento numérico continua sendo o encaminhamento **E-01** da H01 (autorizar custo de um material vinculado).

---

## 8. Riscos, decisões e pendências

| # | Item | Situação |
|---|---|---|
| F1-R01 | **F2 pendente**: não existe ainda campo no editor da etapa para escolher a modalidade. Até lá a modalidade só é gravada por API (default `stage`) | ⏳ F2 |
| F1-R02 | **F3 pendente**: `setup_breakdown` e `setup_cost_charged` já são devolvidos, mas nenhuma tela os apresenta | ⏳ F3 |
| F1-R03 | Valores `setup_cost_mode` inválidos em banco (escrita externa) são lidos como `stage` — decisão deliberada para nunca cobrar recurso sem declaração | ✅ por desenho |
| F1-R04 | `fixed_setup_cost` é multiplicado pela `quantity` do vínculo (recursos não primários também preparam a máquina). Se o produto decidir que só o primário prepara, é mudança de uma linha — **não** decidida aqui | ⏳ decisão de produto |
| F1-R05 | Custo zero de material (D-2) continua impedindo exercício numérico em produção de dev — herdado da H01, fora do escopo do F1 | ⏳ E-01 (H01) |
| F1-R06 | Migration depende de `migrations-core` (SPEC M3.2) e foi aplicada só em dev; nenhum ambiente remoto foi tocado | ✅ |
| F1-R07 | Nenhum commit/push/deploy realizado; F2 não iniciado | ✅ conforme instrução |

---

## 9. Veredito

| Critério | Resultado |
|---|---|
| Modalidade por etapa, três opções, default legado | ✅ |
| V15 AM-01 inalterada (`setup = 1425.0000`) | ✅ |
| Contrato da API apenas aditivo (nenhum campo removido/renomeado) | ✅ |
| Migration aditiva, sem backfill, 6 linhas intactas | ✅ |
| Aptidão coerente com o que é cobrado | ✅ |
| Testes | ✅ 19/19 no arquivo de custo (278 asserções) e 231/231 na suíte (3.897 asserções) |

**Classificação: CONCLUÍDO (F1).** O motor passa a aceitar a escolha de onde nasce o custo de preparação, sem alterar um centavo do que já era calculado. Próximos passos autorizados: **F2** (editor da etapa com o campo e o rótulo vindos da API) e **F3** (apresentação da decomposição `stage` × `resource` no painel de custo). Nada foi commitado, nenhum ambiente remoto recebeu a migration e nenhum dado de negócio foi escrito nesta rodada.

