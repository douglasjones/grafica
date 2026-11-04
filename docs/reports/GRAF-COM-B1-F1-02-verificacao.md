# GRAF-COM-B1-F1-02 — Verificação pré-homologação do F1 (núcleo L3 de custo compartilhado)

**Tarefa:** verificar, **somente leitura**, duas ressalvas abertas na entrega do F1
(`docs/reports/GRAF-COM-B1-F1-relatorio.md`) antes da homologação do Gerente, e registrar
o resultado em relatório:

| ID | Ressalva a fechar | Pergunta da verificação |
|---|---|---|
| **F1-R01** | Equivalência de resultado entre as duas portas do núcleo L3 | `TechnicalSheetCostService::calculate()` (porta da versão) e `calculateComposition()` (porta nova) devolvem **o mesmo envelope** para os mesmos dados? |
| **F1-R02** | Reconstrução do `TechnicalSheetReadinessService.php` (excluído por engano durante o F1) | O arquivo reconstruído preserva **o comportamento do HEAD `32b0c0b`** nas 15 regras do R-16? |

**Veredito desta rodada: APTO COM RESSALVAS (V-01 a V-05, §9).**
Nenhuma divergência de comportamento sobreviveu à análise; as ressalvas residuais são de
**prova** (V-01, V-02) ou de **ambiente** (V-03, V-05), não de produto.

---

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Documento | `GRAF-COM-B1-F1-02-verificacao.md` |
| Revisão | **R0** (primeira e única desta rodada) |
| Data | 04/11/2026 |
| Natureza | **Verificação** — nenhum código de produto, teste, migration, dependência ou `frontend/` alterado |
| Alvo verificado | F1 do `GRAF-COM-B1-ARQ-02` (núcleo L3 de custo compartilhado) |
| Commit de referência do repositório | **`32b0c0b`** (`docs(reports): consolida relatorios tecnicos, auditorias e evidencias de QA`, 26/10/2026 10:41) |
| Ambiente | `gpros_grafica_dev_backend` · PHP **8.3.35** · Laravel **11.51.0** · MySQL **8.0.46** · banco `gpros_grafica_dev` · `app_env=local` |
| Escopo proibido (respeitado) | nenhuma escrita em banco/código, sem commit, sem push, sem deploy, sem build, **sem iniciar F2** |
| Veredito | **APTO COM RESSALVAS** |

---

## 1. Escopo

### 1.1 Verificado

1. **F1-R01 — equivalência das portas.**
   - `calculate()` × `calculateComposition()` sobre **todas as versões reais** do banco de
     desenvolvimento, em quatro quantidades (`0.0001`, `1`, `1000`, `1000.5`);
   - escada de portões (`404` → `409 D-5` → aptidão `R-16` → `D-2` → conta) conferida
     **contra expectativa montada fora do serviço**;
   - identidade do `result` (totais, `setup_batches`, `unit_cost`) entre as portas;
   - resolvedor de insumos por `company_id` conferido contra mapa relacional montado
     **pela verificação** (não pelo serviço);
   - isolamento multiempresa: composição de uma empresa avaliada com `company_id` de outra
     nunca resolve insumo;
   - determinismo e bordas (versão órfã, `quantity = 0`).

2. **F1-R02 — reconstrução do `TechnicalSheetReadinessService`.**
   - cópia fiel do arquivo no `HEAD 32b0c0b` extraída por `git show` e renomeada
     (`HeadTechnicalSheetReadinessService`) para rodar **lado a lado** com a versão F1;
   - comparação em **dados reais** (11 versões) e em **20 casos sintéticos em memória**,
     cobrindo **os 15 `code`** de R-16 + a base apta + os desvios do `GRAF-BASE-04.R13-F1`;
   - comparação de `message` e `path` (não só do `code`) e da **ordem** dos bloqueios;
   - `diff` integral HEAD × F1 classificado linha a linha.

### 1.2 Fora de escopo

- Regra de negócio nova, decisão de produto ou precificação (F2–F7 não iniciados).
- Frontend, controllers, rotas, presenters, migrations, dependências.
- Performance/`EXPLAIN` das consultas (só se verifica *contagem* de consultas do
  resolvedor, como contrato do F1).
- Homologação **numérica de negócio** (permanece sob **E-01** do `.C1.H01`: o banco de dev
  tem custo declarado em todos os insumos, logo a aritmética roda, mas não há gabarito
  homologado para os produtos atuais — o gabarito externo usado é o do 04.C1, T-EQ-01).

---

## 2. Ambiente e método

### 2.1 Execução

Os dois roteiros rodam **dentro do container** `gpros_grafica_dev_backend`, com o
`bootstrap/app.php` real (mesmas classes, mesmo container de serviços, mesmo `.env`), sem
HTTP e sem `artisan` de escrita:

| Roteiro | Arquivo | O que faz |
|---|---|---|
| A — banco real | `docs/reports/evidence/GRAF-COM-B1-F1-02/verify-f1-02.php` | 11 versões × 4 quantidades nas duas portas, escada de portões, insumos, isolamento, determinismo, bordas |
| B — regras em memória | `docs/reports/evidence/GRAF-COM-B1-F1-02/verify-f1-02-rules.php` | 20 casos montados com `forceFill` (sem `save()`), HEAD × F1 regra por regra |
| C — cópia do HEAD | `docs/reports/evidence/GRAF-COM-B1-F1-02/head-32b0c0b-TechnicalSheetReadinessService.php` | arquivo do `HEAD` com **apenas** o nome da classe trocado |

Saídas gravadas: `f1-02-verificacao.json` (roteiro A) e `f1-02-rules.json` (roteiro B).

### 2.2 Garantias de não-escrita (impostas pelo próprio roteiro A)

1. **Transação aberta** antes do primeiro serviço e **`rollBack()`** no fim
   (`verify-f1-02.php:153` e `:516`) — rede de segurança para qualquer escrita acidental.
2. **`DB::listen` com guarda:** toda instrução é registrada e classificada; instrução que
   não comece por `select` (ou `set session`) é registrada em `non_select_statements`.
3. **Snapshot de 10 tabelas** (contagem + `max(updated_at)`) antes e depois —
   `technical_sheets`, `technical_sheet_versions`, `technical_sheet_stages`,
   `technical_sheet_stage_materials`, `technical_sheet_stage_resources`,
   `technical_sheet_variables`, `materials`, `productive_resources`,
   `productive_operations`, `audit_logs`.
4. **Roteiro B não persiste nada:** todos os modelos são criados com `forceFill` e
   **nunca** recebem `save()`/`update()`; a única consulta é o próprio snapshot.

### 2.3 Fidelidade da cópia do HEAD (F1-R02)

```bash
git show 32b0c0b:backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php > /tmp/head-raw.php
sed 's/HeadTechnicalSheetReadinessService/TechnicalSheetReadinessService/g' \
  docs/reports/evidence/GRAF-COM-B1-F1-02/head-32b0c0b-TechnicalSheetReadinessService.php > /tmp/head-renamed-back.php
diff -q /tmp/head-renamed-back.php /tmp/head-raw.php   # → idêntico
```

246 linhas em ambos; a cópia do repositório difere do `git show` **somente** no nome da
classe (necessário para as duas conviverem no mesmo processo). Ou seja: o "HEAD" comparado
nesta rodada **é** o `HEAD 32b0c0b`, não uma paráfrase.

### 2.4 Universo de dados do banco de dev (medido, não presumido)

| Métrica | Valor |
|---|---|
| Empresas | **1** (`companies`), versões em `company_id = 2` |
| Fichas técnicas | **10** (das quais **1 descartada** por `deleted_at`) |
| Versões | **12** — 8 `active` e 4 `draft` (uma delas **órfã**, de ficha descartada) |
| Etapas / vínculos material / vínculos recurso | 9 / 11 / 9 |
| Materiais | 5, **todos** com `reference_cost > 0` (`1.8590`, `2.3470`, `187.4500`, `12.7500`, `38.9000`) |
| Recursos produtivos | 3, **todos** com `fixed_setup_cost > 0` (`22.7500`, `35.7500`, `45.9000`) |
| Modalidades de preparação presentes | **as três** — `stage` (v211), `resource` (v212), `stage_plus_resource` (v213) |

Esse quadro explica dois limites de cobertura do banco real, tratados em §5 e §6:

- **D-2 nunca dispara** no dev atual (`material.zero_cost` / `stage.resource_zero_cost`
  exigem insumo com custo `0`), logo a porta D-2 é verificada por teste automatizado
  (§7) e não por dado real;
- **R-16 nunca é o portão de parada** de uma versão real, porque as três versões com
  pendência estrutural (`version.no_stages` em v44 e v210) são `draft` e param antes, no
  `409` de D-5. Por isso a verificação regra por regra foi feita **em memória** (§5).


---

## 3. F1-R01 — `calculate()` × `calculateComposition()`

### 3.1 Resultado consolidado (roteiro A, banco real)

| Verificação | Nome no JSON | Resultado |
|---|---|---|
| Envelope de `calculate()` × escada de portões esperada | `envelope_calculate_vs_expected` | **44 / 44** |
| `result` de `calculate()` × `result` de `calculateComposition()` | `result_calculate_vs_composition` | **32 / 32** |
| `calculateFromComposition()` com mapa relacional **da verificação** × `calculateComposition()` (resolvedor por `company_id`) | `insumos_relations_vs_company_query` | **44 / 44** |
| Isolamento: `calculateComposition()` com `company_id` estrangeiro | `foreign_company_blocked` | **44 / 44 bloqueados** |
| Determinismo (mesma entrada ⇒ mesmo envelope) | `determinism` | **11 / 11** |
| `evaluate()` × `evaluateComposition()` | `readiness_evaluate_vs_composition` | **11 / 11** |

`verdict.approved = true` no JSON; `readiness_diff_classification = {total: 0, explained: 0,
unexplained: 0}` (nenhuma divergência sequer para classificar).

Correspondência das 44 avaliações: **8 versões ativas × 4 quantidades = 32** na conta +
**3 versões `draft` × 4 = 12** no `409` de D-5 (`gate_coverage = {D-5: 12, R-16: 0, D-2: 0,
conta: 32}`).

### 3.2 Por versão (versões reais, `status`, aptidão e portão)

| Versão | Ficha | Status | `ready` | `code`s de R-16 | Portão atingido em `calculate()` |
|---|---|---|---|---|---|
| 32 | 28 | active | true | — | conta |
| 35 | 30 | active | true | — | conta |
| 36 | 31 | active | true | — | conta |
| 37 | 32 | active | true | — | conta |
| 38 | 33 | active | true | — | conta |
| 211 | 181 | active | true | — | conta |
| 212 | 182 | active | true | — | conta |
| 213 | 183 | active | true | — | conta |
| 43 | 28 | draft | true | — | **409 D-5** (`version.not_active`) |
| 44 | 30 | draft | false | `version.no_stages` | **409 D-5** |
| 210 | 180 | draft | false | `version.no_stages` | **409 D-5** |
| 34 | 29 (descartada) | draft | — | — | **404** (`Ficha técnica não encontrada.`) |

Duas leituras importantes, ambas provadas pelos números:

1. **D-5 vem antes de R-16** — as duas versões com `version.no_stages` respondem
   `version.not_active`, não a pendência estrutural. Comportamento idêntico nas duas portas
   (`calculateComposition()` devolve `status` e a conta; a porta não aplica D-5, é o chamador).
2. **Versão órfã** (v34, ficha 29 com `deleted_at = 2026-10-21 11:37:02`) → `calculate()`
   responde **404**, exatamente o portão de isolamento/`find()`. `calculateComposition()`
   **não** reproduz o 404 e **por desenho não deve** reproduzir: o `404` é regra de
   resolução de registro (entrada da porta da versão), não do núcleo — ver F1-R06 no
   relatório do F1 e §9/V-04 aqui.

### 3.3 Números reais nas três modalidades de preparação (Q = quantidade pedida)

Gabarito do próprio banco, sem intervenção: `v32` em modalidade `stage`
(`setup_cost = 25.5000`, lote base 1.000), `v212` em `resource`
(`setup_cost` declarado 60,0000 **descartado**, preparação vem do recurso 22,7500/lote) e
`v213` em `stage_plus_resource` (35,0000 + 22,7500 = 57,7500/lote).

| Versão | Q | Lotes | `setup` | `stage` / `resource` | `total` | `unit_cost` |
|---|---|---|---|---|---|---|
| 32 | 0.0001 | 1 | 25.5000 | 25.5000 / 0.0000 | **121.7073** | 1217073.474683 |
| 32 | 1 | 1 | 25.5000 | 25.5000 / 0.0000 | **195.1747** | 195.174683 |
| 32 | 1000 | 1 | 25.5000 | 25.5000 / 0.0000 | **73596.3833** | 73.596383 |
| 32 | 1000.5 | **2** | 51.0000 | 51.0000 / 0.0000 | **73754.8207** | 73.717962 |
| 212 | 1 | 1 | 22.7500 | 0.0000 / 22.7500 | **450.7000** | 450.700000 |
| 212 | 1000 | 1000 | 22750.0000 | 0.0000 / 22750.0000 | **450700.0000** | 450.700000 |
| 212 | 1000.5 | 1001 | 22772.7500 | 0.0000 / 22772.7500 | **450984.8250** | 450.759445 |
| 213 | 1 | 1 | 57.7500 | 35.0000 / 22.7500 | **705.2167** | 705.216667 |
| 213 | 1000 | 1000 | 57750.0000 | 35000.0000 / 22750.0000 | **705216.6667** | 705.216667 |
| 213 | 1000.5 | 1001 | 57807.7500 | 35035.0000 / 22772.7500 | **705638.2333** | 705.285591 |

O que essa tabela prova, sem depender de nenhuma asserção interna do serviço:

- **D-3/lotes inteiros** preservado: em lote base 1.000 (v32) `1000` é **1 lote** e `1000.5`
  já abre o **2º lote** (setup 51,0000); em lote base 1 (v212/v213) `1000` são **1.000
  lotes**; e `0.0001` é sempre 1 lote.
- **R13-F1 preservado no F1:** em `resource` o `setup_stage` é **0,0000** e o custo
  declarado de 60,0000 **não** entra; em `stage_plus_resource` os dois entram.
  Se a projeção tivesse “consertado” o dado, `v212` teria `setup_stage = 60,0000`.
- **Envelope idêntico** entre as duas portas nessas 32 avaliações (`result_equal = true`).


### 3.4 Resolvedor de insumos e isolamento multiempresa

O F1 troca a leitura “por relação” por um mapa de insumos resolvido **em lote e sempre com
`where company_id`** (`TechnicalSheetCostInsumoResolver::resolve()`). Duas provas
independentes:

1. **Equivalência de origem dos dados (44/44).** A verificação monta o seu **próprio**
   `CostInsumoMap` a partir das relações carregadas (`fromRelations()`) e chama
   `calculateFromComposition()` com ele; o resultado é comparado ao de
   `calculateComposition()`, que resolve por `company_id` no banco. Igualdade total ⇒ o
   resolvedor por empresa devolve exatamente o que as relações dizem (nome, unidade,
   `reference_cost`, `hourly_cost`, `fixed_setup_cost`).
2. **Isolamento (44/44 bloqueados).** A mesma composição é avaliada com
   `company_id = max(companies.id) + 999999`. Nas **36** avaliações de versões com vínculos
   (9 versões × 4 quantidades) o resultado é
   `ready = false` com **apenas** `material.zero_cost` / `stage.resource_zero_cost` — que é
   o veredito correto para “insumo não visível”: sem preço, não há conta. Nas **8** avaliações
   das duas versões `draft` sem etapa alguma (v44 e v210) a porta devolve `ready = true` e
   total zero, o que é coerente — não há insumo a vazar. **Nenhuma** chamada estrangeira
   devolveu preço de outra empresa.

### 3.5 Bordas e guardas

| Borda | Comportamento medido | Coerência |
|---|---|---|
| Versão órfã (ficha descartada) | `calculate()` → `404 Ficha técnica não encontrada.` | Portão de resolução, antes de qualquer conta |
| `quantity = 0` na porta da versão | `ValidationException` → `422` (`quantity`) | `calculate()` valida antes de tudo |
| `quantity = 0` na porta nova | `422` da revalidação interna (`calculateFromComposition`) | Núcleo não aceita quantidade não positiva, mesmo chamado direto |
| Mesma entrada duas vezes | Envelope idêntico (com `calculated_at` normalizado) | 11/11 determinístico |

---

## 4. F1-R02 — reconstrução do `TechnicalSheetReadinessService`

### 4.1 O que o `diff` HEAD × F1 contém

`diff -u` integral em `f1-02-readiness-vs-head.diff`: **−40 / +88 linhas**, em três grupos,
**todos** esperados pelo desenho do F1 (nenhuma linha “sobrando”):

| Grupo | Conteúdo do diff | Natureza |
|---|---|---|
| **G-1 — adaptação ao núcleo** | imports de `Support\Cost\*`, `__construct` com `projector` + `insumos`, `evaluate()` virando adaptador (`project($version)` + `fromRelations()` + delegação), `evaluateComposition()` com a mesma ordem de regras; troca de `$stages->isEmpty()`/`->values()` por `array` | **Só forma** — mesma sequência de regras, mesma saída |
| **G-2 — troca de modelo por DTO** | `$stage->setup_cost` → `$stage->setupCost`, `run_time_minutes` → `runTimeMinutes`, `is_outsourced` → `isOutsourced`, `$stage->resources`/`materials` como arrays de DTO; acessos a insumo via `CostInsumoMap` | **Só forma** — os DTOs são preenchidos pelo projetor a partir dos mesmos campos |
| **G-3 — regra do R13-F1** | **única mudança de comportamento**: a condição de `stage.setup_cost_missing` passou de `$stage->setup_cost === null` para `$stage->chargesDeclaredSetupCost() && $stage->setupCost === null`, e o `message` ganhou variante para `stage_plus_resource` | **Pré-existente** — foi entregue pelo `GRAF-BASE-04.R13-F1`, **não** pelo F1 |

Recorte exato do G-3 (as duas pontas):

```php
// HEAD 32b0c0b
if ($stage->setup_cost === null) {
    $blockers[] = $this->blocker('stage.setup_cost_missing',
        sprintf('Etapa %d: informe o custo fixo de preparação.', $sequence), $prefix . 'setup_cost');

// F1 (atual)
if ($stage->chargesDeclaredSetupCost() && $stage->setupCost === null) {
    $blockers[] = $this->blocker('stage.setup_cost_missing',
        $stage->resolvedSetupCostMode() === TechnicalSheetStage::SETUP_COST_MODE_STAGE_PLUS_RESOURCE
            ? sprintf('Etapa %d: a modalidade etapa + recursos cobra o custo fixo de preparação da etapa; informe-o.', $sequence)
            : sprintf('Etapa %d: informe o custo fixo de preparação.', $sequence), $prefix . 'setup_cost');
```

`chargesDeclaredSetupCost()` e `resolvedSetupCostMode()` são métodos de
`TechnicalSheetStage` criados no **R13-F1** (`SETUP_COST_MODES_REQUIRING_DECLARED_COST`);
o `HEAD 32b0c0b` do service é anterior a eles. Portanto: **o reconstruído não inventou
regra**; ele reflete o estado que o R13-F1 deixou no HEAD.

### 4.2 Convergência em dados reais

| Métrica | Resultado |
|---|---|
| `evaluate()` reconstruído × `evaluate()` do HEAD (11 versões) | **11 / 11 idênticos** (envelope completo: `ready` + `blockers` com `code`/`message`/`path`, na mesma ordem) |
| Divergências para classificar | **0** (`readiness_diff_classification.total = 0`) |


---

## 5. Cobertura regra por regra das 15 regras de R-16 (roteiro B, memória)

O banco de dev não consegue disparar 14 dos 15 `code` (§2.4). Para fechar a lacuna sem
escrever nada, cada caso é montado em memória (Eloquent com `forceFill`, **sem**
`save()`), avaliado **pelas duas implementações** e comparado com uma **expectativa escrita
na verificação**, não derivada de nenhuma das duas.

Resultado: **20 casos · 18 idênticos · 2 divergências (ambas explicadas pelo R13-F1) ·
0 não explicadas · 20 / 20 expectativas atendidas · 15 / 15 `code` exercitados ·
`messages_equal = false` em 2 · `paths_equal = false` em 1**.

| Caso | Regra / `code` | HEAD | F1 | Veredito |
|---|---|---|---|---|
| C-01 | `version.no_stages` | 1 bloqueio | igual | idêntico |
| C-02 | `version.base_unit_mismatch` | 1 | igual | idêntico |
| C-03 | `version.commercial_unit_factor_missing` | 1 | igual | idêntico |
| C-04 | `item.inactive` | 1 | igual | idêntico |
| C-05 | `stage.operation_inactive` | 1 | igual | idêntico |
| C-06 | `stage.setup_time_missing` | 1 | igual | idêntico |
| C-07 | `stage.setup_cost_missing` (modalidade `stage`) | 1 | igual | idêntico |
| C-08 | `stage.run_time_missing` | 1 | igual | idêntico |
| C-09 | `stage.primary_resource_missing` | 1 | igual | idêntico |
| C-10 | `stage.resource_inactive` | 1 | igual | idêntico |
| C-11 | `stage.material_inactive` | 1 | igual | idêntico |
| C-12 | `material.material_unit_factor_missing` | 1 | igual | idêntico |
| C-13 | `material.base_unit_factor_missing` | 1 | igual | idêntico |
| C-14 | `outsourced.cost_missing` | 1 | igual | idêntico |
| C-15 | `outsourced.basis_missing` | 1 | igual | idêntico |
| C-16 | base apta (nenhuma pendência) | `ready = true` | igual | idêntico |
| C-17 | `stage.setup_cost_missing` × modalidade **`resource`** | bloqueia | **não bloqueia** | divergência **explicada** (R13-F1) |
| C-18 | `stage.setup_cost_missing` × modalidade **`stage_plus_resource`** | mensagem genérica | **mensagem específica** | divergência **explicada** (R13-F1) |
| C-19 | `stage.setup_cost_missing` × modalidade **legada (`null`)** | bloqueia | bloqueia | idêntico |
| C-20 | ordem de 8 bloqueios em 2 etapas | 8, nesta ordem | 8, **mesma ordem** | idêntico |

Leitura dos dois desvios:

- **C-17** é *intencional*: em `resource` a preparação é cobrada do custo fixo dos recursos,
  então exigir `setup_cost` declarado bloqueava ficha válida. O `ready` passou de `false`
  para `true` — e esse é exatamente o efeito entregue e testado no R13-F1, não um afrouxamento
  do F1.
- **C-18** é o único caso em que o **`code` é o mesmo** e só o `message` muda — o que a
  comparação de `message` (não só de `code`) detecta e o classificador isola.
- **C-19** confirma que a modalidade legada (`setup_cost_mode = null` → `stage` por
  `normalizeSetupCostMode()`) continua **exigindo** o custo declarado: nenhuma ficha antiga
  ficou permissiva.

### 5.1 Controle de vacuidade do roteiro B

O roteiro B **não** nasceu verde, e isso é evidência de que ele morde:

| Defeito encontrado na 1ª execução | Efeito visível | Correção |
|---|---|---|
| Fixture usava `$spec['setup_time_minutes'] ?? '10.00'` — `??` transforma `null` em *ausente*, então os casos que **deviam** zerar o campo voltavam ao valor bom | C-06 e C-08 não disparavam; expectativa independente **falhou** (`expectations_met` 17/20) | passou a usar `array_key_exists()`, como já era feito em `setup_cost` |
| C-20 repetia o `operation_id = 71` nas duas etapas com status contraditórios; o `CostInsumoMap` indexa por id, então a 2ª etapa sobrescrevia a 1ª | `stage.operation_inactive` aparecia no HEAD e **não** no F1 → `unexplained = 1` | 2ª etapa passou a usar `operation_id = 72` |
| Snapshot comparava `stdClass` por identidade (`$before === $after`) | `database_untouched = false` com dados idênticos | comparação por valores (`(array)` do `first()`) |

Ou seja: as 20 expectativas são **externas às duas implementações** e reprovaram o roteiro
até ele ficar correto. No estado final, `approved = true` em `verify-f1-02-rules.php`
(`rules_equivalent`, `expectations_independently_confirmed`, `database_untouched`).


---

## 6. Portão D-2 (custo zero) — onde está provado

D-2 não é regra de aptidão, é portão de **preço**: `material.zero_cost` e
`stage.resource_zero_cost` bloqueiam a conta quando um insumo vinculado tem custo `0` (ou
não é visível para a empresa). Como todo insumo do dev tem custo `> 0` (§2.4), D-2 é
provado por **teste automatizado**, não por dado real:

| Prova | O que cobre |
|---|---|
| `tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php` **T-EQ-03** | `material.zero_cost` **e** `stage.resource_zero_cost` idênticos nas duas portas, inclusive `path` por índice de etapa/material/recurso |
| `tests/Feature/TechnicalSheetCostCalculationTest.php` (19 testes) | D-2 pelo HTTP: `422` com os `blockers`, sem `result`, e o caminho de sucesso após corrigir o custo |
| Roteiro A (`insumos_relations_vs_company_query`, 44/44) | insumo **invisível** (empresa estrangeira) cai no mesmo veredito de “sem preço”, como D-2 manda |

Ressalva registrada: **D-2 nunca é exercitado por dado real neste ambiente** — se o Gerente
quiser o portão D-2 com dado real, é preciso um material com `reference_cost = 0` vinculado
a uma versão ativa, o que **exige escrita** e, portanto, ficou fora desta rodada (V-03).

---

## 7. Testes automatizados reexecutados nesta rodada

| Suíte | Resultado |
|---|---|
| `tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php` | **12 testes / 115 asserções — OK** |
| `tests/Feature/TechnicalSheetCostCalculationTest.php` | **19 testes / 278 asserções — OK** |
| `tests/Feature/TechnicalSheetsModuleTest.php` | **13 testes / 200 asserções — OK** |
| **Total direcionado** | **44 testes / 593 asserções** |
| `unit` (suíte oficial) | **31 testes / 409 asserções — EXIT=0** |
| `feature` (suíte oficial) | **219 testes / 3.743 asserções — EXIT=0** |
| `full` (suíte oficial) | **250 testes / 4.152 asserções — EXIT=0** |
| `infrastructure/tests/run-suites.sh suites` | `steps_failed=0 suite_exit=0` |

Logs: `f1-02-testes-direcionados.log` e `f1-02-suites.log`.

**Reprodutibilidade conferida:** ao final da rodada os dois roteiros foram reexecutados a
partir das **cópias arquivadas** em `docs/reports/evidence/GRAF-COM-B1-F1-02/` — saída
`f1-02-verificacao.json` (70.697 bytes) e `f1-02-rules.json` (18.434 bytes) **byte a byte
idênticas** às arquivadas assim que se normaliza apenas o relógio (`calculated_at`), com
`approved = true` nos dois. Os vereditos são reproduzíveis, não um instantâneo de sorte.
Nota de execução (F-01): a primeira tentativa incluiu
`tests/Unit/TechnicalSheetCostCalculationTest.php`, **que não existe** — o teste de cálculo
mora em `tests/Feature/`. O PHPUnit reportou `Test file ... not found` e a suíte correta foi
executada em seguida; nenhum teste falhou em nenhum momento desta rodada.

---

## 8. Confirmação de ausência de alteração

| Verificação | Resultado |
|---|---|
| Instruções SQL auditadas no roteiro A | **2.006**, sendo **0** fora de `select` (`non_select_statements = []`) |
| Snapshot de 10 tabelas antes × depois | **idêntico** — `counts` iguais (10 fichas, 12 versões, 9 etapas, 11 vínculos de material, 9 de recurso, 11 variáveis, 5 materiais, 3 recursos, 8 operações) e `last_update` iguais (`technical_sheet_versions = 2026-10-26 16:30:14`) |
| Snapshot do roteiro B (`technical_sheet_versions`) | `12` registros, `max(updated_at) = 2026-10-26 16:30:14`, **igual** antes e depois |
| Escrita em código de produto | **nenhuma** — `mtimes` dos 9 arquivos do núcleo/F1: `09:21`→`09:30` e `TechnicalSheetCostCompositionProjector.php` em `10:01:28` (restauração do controle negativo do F1), **todos anteriores** ao início desta rodada (≈`10:13`) |
| `git status` | `24 M` + `168 ??` — o mesmo working tree sujo herdado das entregas anteriores (inclui os arquivos novos do F1, as 8 evidências desta rodada e este relatório); **nenhum** arquivo de código, teste, migration ou configuração tocado por esta rodada |
| `git commit`/`push`/`deploy`/`build` | **não executados** |
| F2 | **não iniciado** |


---

## 9. Limitações e ressalvas

### V-01 — F1-R02: equivalência **comportamental** provada, identidade textual não

O arquivo `TechnicalSheetReadinessService.php` foi excluído por engano durante o F1 e
reconstruído, **sem backup e sem versão no Git** (o arquivo é novo em relação ao `HEAD`).
Portanto nenhuma técnica consegue provar que o texto atual é byte a byte o que existia no
momento da exclusão. O que **está** provado:

- o comportamento é o do `HEAD 32b0c0b` em **11 versões reais** (11/11 idênticos) e em
  **20 casos** que cobrem **os 15 `code`** (18 idênticos, 2 divergências explicadas pelo
  R13-F1, **0** não explicadas), comparando `code`, `message`, `path` e **ordem**;
- o `diff` contra o HEAD tem **apenas** os três grupos esperados (§4.1) — não há regra
  removida, adicionada ou reordenada;
- as 15 regras continuam cobertas pelos testes de aptidão do módulo
  (`TechnicalSheetsModuleTest`, 13/200) e pela suíte completa.

Risco residual: uma diferença **cosmética** (comentário, espaçamento, mensagem de log) que
não altere comportamento seria indetectável. Consequência prática: **nenhuma** sobre o
contrato da API.

### V-02 — Circularidade parcial em `envelope_calculate_vs_expected`

Nas 32 avaliações que chegam à conta, o envelope “esperado” usa o `result` de
`calculateComposition()` como referência (é a porta que o próprio roteiro chama para provar
a igualdade). Isso é **consistência entre portas**, não verdade numérica independente. A
verdade numérica externa vem de três fontes que **não** dependem disso:

1. tabela de números reais de §3.3, lida do banco e conferível à mão (lotes de D-3 e as três
   modalidades de preparação);
2. gabarito homologado do `04.C1` usado em **T-EQ-01** (`188.1000 / 1030.0000 / 20.0000 /
   1238.1000`, `unit_cost 1.238100`), reexecutado nesta rodada (12/115);
3. `insumos_relations_vs_company_query` (44/44), em que o mapa de insumos é construído
   pela verificação, não pelo serviço.

### V-03 — D-2 sem dado real

Ver §6: exigiria criar/alterar o custo de um material vinculado a versão ativa (escrita
proibida nesta rodada).

### V-04 — `404` da versão órfã existe só na porta da versão

`calculateComposition()` não aplica `404`/`D-5`/`R-16` por desenho (é núcleo, não porta de
registro). Isso é o **F1-R06** do relatório do F1 — comportamento intencional, registrado
aqui para que não seja lido como divergência.

### V-05 — Isolamento provado por empresa estrangeira simulada

O banco tem **uma** empresa. O isolamento foi provado passando um `company_id` inexistente
(44/44 sem preço de terceiro), não com uma segunda empresa real e uma requisição HTTP. O
`404` de ficha de outra empresa por HTTP é coberto por `TechnicalSheetsModuleTest`.

### F-01 — Caminho de teste inexistente na 1ª tentativa

`tests/Unit/TechnicalSheetCostCalculationTest.php` não existe (o teste vive em
`tests/Feature/`). Registrado por transparência; nenhum efeito sobre o veredito.

---

## 10. Veredito

**APTO COM RESSALVAS.**

| Ressalva | Status após esta rodada | Base |
|---|---|---|
| **F1-R01** — equivalência `calculate()` × `calculateComposition()` | **ENCERRADA** | 44/44 envelopes, 32/32 `result`, 44/44 insumos, 44/44 isolamento, 11/11 determinismo, 11/11 `evaluate()` × `evaluateComposition()`, 0 divergências; números reais nas três modalidades conferem (§3.3) |
| **F1-R02** — reconstrução do `TechnicalSheetReadinessService` | **ENCERRADA quanto a comportamento**, com ressalva **V-01** (identidade textual improvável de provar) | HEAD real `32b0c0b` lado a lado: 11/11 em dado real + 20 casos / 15 `code` com 0 divergência não explicada; `diff` só com os 3 grupos esperados |
| **F1-R03 / F1-R04 / F1-R05 / F1-R06** (do relatório do F1) | **inalteradas** — fora do escopo desta rodada | — |

Recomendação técnica: **o F1 pode ir para homologação**. As ressalvas que sobram são de
prova/ambiente (V-01, V-03, V-05), não de comportamento — e todas estão isoladas em §9.

### 10.1 O que o Gerente precisa decidir

| # | Decisão | Opções |
|---|---|---|
| 1 | Aceitar **F1-R02** por equivalência comportamental (V-01) | (a) aceitar como está — recomendado; (b) exigir reescrita do zero a partir do `HEAD 32b0c0b` e nova rodada de verificação |
| 2 | Autorizar dado real para **D-2** (V-03) | (a) manter coberto por teste (recomendado); (b) autorizar um material com custo `0` vinculado a versão ativa em dev |
| 3 | Confirmar a separação do commit do F1 do working tree herdado (**F1-R04**) | (a) commit isolado do F1 + este relatório; (b) outra estratégia |

---

## 11. Evidências

Diretório `docs/reports/evidence/GRAF-COM-B1-F1-02/`:

| Arquivo | Conteúdo |
|---|---|
| `verify-f1-02.php` | Roteiro A (banco real, somente leitura; 11 versões × 4 quantidades) |
| `verify-f1-02-rules.php` | Roteiro B (20 casos em memória; HEAD × F1; 15 `code`) |
| `head-32b0c0b-TechnicalSheetReadinessService.php` | Cópia do arquivo no `HEAD 32b0c0b` (só o nome da classe muda) |
| `f1-02-verificacao.json` | Saída completa do roteiro A (envelopes, totais, gates, statements, snapshots, veredito) |
| `f1-02-rules.json` | Saída completa do roteiro B (20 casos, classificação, expectativas, snapshot, veredito) |
| `f1-02-readiness-vs-head.diff` | `diff` integral HEAD × F1 do `TechnicalSheetReadinessService` (−40/+88) |
| `f1-02-testes-direcionados.log` | PHPUnit direcionado (44 testes / 593 asserções) |
| `f1-02-suites.log` | Suíte oficial (`unit` 31/409 · `feature` 219/3.743 · `full` 250/4.152, `suite_exit=0`) |

Este relatório: `docs/reports/GRAF-COM-B1-F1-02-verificacao.md`.

---

## 12. Próximo passo

1. Gerente decide os 3 itens de §10.1.
2. Com o aceite, o F1 (incluindo este relatório) entra no commit isolado previsto em
   **F1-R04**.
3. **F2 não iniciado** — aguardando liberação.

