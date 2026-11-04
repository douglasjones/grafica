# GRAF-BASE-04.R13-F4.2-B3-FIX — Unicidade de recurso e material **por etapa**

**Data:** 27 de outubro de 2026 · **Modalidade:** correção de validação (backend) com testes de regressão; **sem** migration, **sem** escrita de dado, **sem** chamada à API de dev, **sem** commit/push/deploy.
**Escopo:** desbloquear o item 2(b) do `GRAF-BASE-04.R13-F4.2-B3-R1-relatorio.md` — a MO da Etapa A §4.3 (1 ficha, 3 etapas, **o mesmo** recurso 1 e **o mesmo** material 3 nas três etapas) era recusada pela validação do produto.
**Classificação:** **CORRIGIDO** (2 testes novos verdes, 5/5 casos de payload conformes, suítes `Unit`+`Feature` verdes).

## 1. Sintoma e regra pretendida

| Regra pretendida (§5.3/CA-19) | Comportamento antes do FIX |
|---|---|
| O mesmo recurso em **etapas diferentes** é legítimo (um recurso pode preparar e executar mais de uma etapa) | **Recusado** por `distinct` |
| O mesmo material em **etapas diferentes** é legítimo (consumo em etapas distintas) | **Recusado** por `distinct` |
| Item repetido **dentro da mesma etapa** é inválido | Recusado (correto) |

Evidência do sintoma: `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42b-b3-validacao.txt` (linhas 8–14) — a MO §4.3 devolvia **6 erros**, um para **cada** ocorrência (as três etapas do recurso 1 e as três do material 3).

O modelo de dados sempre foi **por etapa**: os índices únicos são
`technical_sheet_stage_resources (technical_sheet_stage_id, productive_resource_id)` e
`technical_sheet_stage_materials (technical_sheet_stage_id, material_id)`
(`backend/database/migrations-core/2026_10_21_100300_*:35` e `2026_10_21_100400_*:43`). Ou seja, a validação estava **mais restritiva que o próprio banco**.

## 2. Causa-raiz

A regra `distinct` do Laravel não aceita escopo por índice quando o atributo é aninhado:

1. `ValidatesAttributes::validateDistinct()` (`vendor/.../Concerns/ValidatesAttributes.php:850`) compara o valor com `Arr::except($this->getDistinctValues($attribute), $attribute)`.
2. `getDistinctValues()` (`:867`) troca o atributo pelo **atributo primário** devolvido por `getPrimaryAttribute()`.
3. Para `stages.*.resources.*.productive_resource_id`, o atributo primário é o próprio caminho com curingas; `ValidationData::initializeAndGatherData()` (`vendor/.../ValidationData.php:16`) recorta os dados por `getLeadingExplicitAttributePath()` (`:108`), que devolve a **raiz explícita** — aqui, `stages`.
4. `extractValuesForWildcards()` (`:53`) então varre o array achatado **a partir de `stages`** e monta **um único conjunto** com `stages.<n>.resources.<m>.productive_resource_id` de **todas** as etapas.

Consequência: as etapas colapsam num conjunto global — e, como o valor corrente é removido do conjunto antes da comparação, **todas** as ocorrências falham (não só a segunda), exatamente o que a saída da B3 mostra.

## 3. Tentativa descartada (registro para não repetir)

A primeira abordagem foi gerar regras `distinct` **por índice de etapa** (`perStageDistinctRules()`), montando `stages.0.resources.*.productive_resource_id` etc. Não funcionou: `getPrimaryAttribute()` percorre `$this->rules` e adota a **primeira** chave cujo padrão casa com o atributo concreto; a regra genérica (`stages.*.resources.*.productive_resource_id`, necessária para formato) casa primeiro e vence, voltando ao conjunto global. Além de não corrigir, a solução dependia da ordem das chaves do array de regras — frágil. **Removida por completo**; nenhum vestígio dela permanece no código.

## 4. Correção aplicada

Unicidade deixa de ser uma regra de atributo e passa a ser uma verificação **de campo cruzado**, no gancho canônico do `FormRequest` (`withValidator()` → `Validator::after()`), que roda depois de todas as regras — as demais validações (formato, faixa, `required`) continuam exatamente como estavam.

**`Requests/Concerns/ValidatesVersionPayload.php`** (trait compartilhado pelos dois endpoints)

| Membro | Papel |
|---|---|
| `STAGE_RESOURCE_REPEATED_MESSAGE` / `STAGE_MATERIAL_LINKED_MESSAGE` | textos do contrato (§5.3) preservados literalmente |
| `withValidator(Validator $validator)` | registra o *after hook* (`public`, consumido por `FormRequest::getValidatorInstance()` via `method_exists`) |
| `stageUniquenessPath(): string` | caminho das etapas no payload; **default `stages`** |
| `validateStageItemUniqueness(Validator, string $stagesPath)` | percorre etapa por etapa, mantém um conjunto **por etapa** (`resources.productive_resource_id` e `materials.material_id`), marca a 2ª ocorrência em diante e ignora valores não escalares |
| `versionRules()` | **removido `distinct`** de `stages.*.resources.*.productive_resource_id` e `stages.*.materials.*.material_id` (permanecem `required|integer|min:1`) |

**`Requests/StoreTechnicalSheetRequest.php`** — `nestedVersionRules()` volta a ser só o prefixo `version.` (nenhuma regra extra) e ganha `stageUniquenessPath(): 'version.stages'`, porque na criação da ficha o bloco da versão vem dentro de `version`.

**`Requests/UpdateTechnicalSheetVersionRequest.php`** — `rules()` volta a ser `versionRules()` puro (o rascunho recebe o bloco na raiz e usa o caminho default).

**Contrato preservado:** as entradas `.distinct` saíram de `messages()` dos dois requests (o *after hook* não passa pelo resolvedor de mensagens por regra), mas **chaves e textos da API não mudaram**:

- `version.stages.<n>.resources.<m>.productive_resource_id` → `O recurso está repetido na etapa.`
- `stages.<n>.materials.<m>.material_id` → `O material já está vinculado a esta etapa.`

Diferença observável única, desejada: antes **todas** as ocorrências eram marcadas; agora só a **segunda em diante** (como a `distinct` se comporta quando o escopo está correto), o que dá ao usuário a linha culpada.

## 5. Antes × depois (validação por payload, em memória)

`docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42b3fix-validate.php` → `r13f42b3fix-validacao.txt` (exit 0, **5/5 conformes**). O harness recria o ciclo do `FormRequest` (`Validator::make` + `withValidator` + `fails()`), coisa que o script da B3 não fazia — ver FIX-F02.

| # | Payload | Antes | Depois |
|---|---|---|---|
| 1 | **MO §4.3** (3 etapas, recurso 1 e material 3 nas três) | 6 erros | **VALIDACAO_OK** |
| 2 | Controle A (itens distintos por etapa) | OK | OK |
| 3 | Controle B (recurso 1 nas etapas 0 e 1) | 2 erros | **VALIDACAO_OK** |
| 4 | Controle B + recurso repetido **dentro** da etapa 0 | erro | erro em `stages.0.resources.1.productive_resource_id` |
| 5 | Controle A + material repetido **dentro** da etapa 2 | erro | erro em `stages.2.materials.1.material_id` |

## 6. Testes acrescentados (antes inexistentes para essa regra)

Em `backend/tests/Feature/TechnicalSheetsModuleTest.php`:

- `test_same_stage_item_is_allowed_across_stages_and_rejected_within_a_stage()` (`:555`) — `POST /technical-sheets` com o mesmo recurso e o mesmo material em **duas** etapas → `201` (`stages_count` 2, `resources_count` 2, `materials_count` 2); recurso duplicado na etapa 0 → `422` com a chave e o texto do contrato; material duplicado dentro da etapa pelo caminho `PUT .../versions/{id}` → `422` com a chave e o texto do contrato.
- `test_original_mo_payload_with_three_stages_is_accepted()` (`:661`) — reproduz o **payload literal da MO §4.3** (ficha sem etapas + `PUT` da versão com 3 etapas, modalidades `stage`/`resource`/`stage_plus_resource`, recurso 1 e material 3 nas três) → `200`, `stages_count`/`resources_count`/`materials_count` = 3 e **3 vínculos persistidos** de cada item nas tabelas `technical_sheet_stage_resources`/`_materials`.

## 7. Execução

| Comando | Resultado |
|---|---|
| `phpunit --filter='test_same_stage_item_… \| test_original_mo_payload_…'` | **OK (2 testes, 34 asserções)** |
| `phpunit tests/Feature/TechnicalSheetsModuleTest.php tests/Feature/TechnicalSheetCostCalculationTest.php` | **OK (32 testes, 478 asserções)** |
| `phpunit tests/Feature` | **OK (214 testes, 3.648 asserções)** — linha de base da fase: 212/3.614 (+2 testes, +34 asserções) |
| `phpunit tests/Unit` | **OK (19 testes, 294 asserções)** |
| `php -l` nos 4 arquivos tocados | sem erros de sintaxe |

Todos em `gpros-grafica-runtime:local` (PHP 8.3.33, PHPUnit 11.5.55, MySQL `gpros_grafica_tests_mysql`), ambiente `testing`.

## 8. Evidências

`docs/reports/evidence/GRAF-BASE-04.R13-F4.2/`

| Arquivo | Conteúdo |
|---|---|
| `r13f42b3fix-phpunit-foco.log` | os 2 testes novos |
| `r13f42b3fix-phpunit-fichas-tecnicas.log` | os 2 arquivos de teste de fichas técnicas |
| `r13f42b3fix-phpunit-feature.log` | suíte `Feature` completa |
| `r13f42b3fix-phpunit-unit.log` | suíte `Unit` |
| `r13f42b3fix-php-lint.log` | `php -l` dos 4 arquivos |
| `r13f42b3fix-validate.php` / `r13f42b3fix-validacao.txt` | validação dos 5 casos por payload (com `withValidator`) |
| `r13f42b3fix-diff.patch` | diff dos 3 arquivos de produto |

Artefatos da B3 (`r13f42b-b3-*`) permanecem intactos.

## 9. Pendências e riscos

- **FIX-R01 — MO §4.3 não executada.** Esta rodada para no código e nos testes, conforme a MO: **nenhuma** ficha/etapa foi criada ou alterada no banco de dev. O payload literal está provado no ambiente de teste (item 6), não em produção de dev.
- **FIX-R02 — desvio da B3 em aberto.** Permanece a decisão do responsável entre “MO dividida” (fichas 181/182/183) e a MO §4.3 literal — agora **tecnicamente desbloqueada** — e o destino da ficha 180 (`draft`, 0 etapas).
- **FIX-F01 (observação) — mensagens divergentes no serviço.** `TechnicalSheetService` mantém guardas próprias, já **por etapa** (`$resourceIds`/`$materialIds` reiniciados a cada etapa, `:1260-1283` e `:1383-1406`), com textos diferentes do contrato (`O recurso está repetido nesta etapa.` / `O material está repetido nesta etapa.`). Como o `FormRequest` valida antes, elas não são alcançáveis por HTTP; o texto do contrato continua sendo o que a API devolve. Não alterado por estar fora do escopo.
- **FIX-F02 (observação) — harness da B3.** `r13f42b-b3-validate.php` chamava apenas `Validator::make`, portanto nunca exercitou a regra de unicidade (nem antes, nem depois). Mantido **intacto como registro histórico**; a prova vale pelo novo `r13f42b3fix-validate.php` e pelos testes de feature, que passam pelo ciclo completo do `FormRequest`.
- **FIX-R03 — regras `distinct` remanescentes mantidas de propósito:** `stages.*.sequence` (ordem única na versão) e `variables.*.name` (nome único da variável) são globais por contrato e **não** foram tocadas.
- **FIX-R04 — comparação por representação textual.** O conjunto usa `(string) $value`, então `5` e `"5"` colidem (evita burlar a regra mudando o tipo no JSON). Valores não escalares/inválidos são ignorados e seguem para as regras de formato.
- **FIX-R05 — sem efeito no motor de custo.** Nada em `TechnicalSheetCostService`, fórmulas, persistência ou frontend mudou. Legitimar o mesmo material em duas etapas apenas permite que o motor já existente some as duas parcelas — comportamento pretendido.
- **FIX-R06 — sem migrations.** Nenhuma estrutura foi criada/alterada; os índices únicos por etapa já existiam.

**Ferramentas:** `codegraph_explore` (raio de impacto de `versionRules`/`ValidatesVersionPayload`/`syncStages` e confirmação de que só os dois requests consomem as regras), leitura direta de código e de `vendor` (Laravel 11.51.0), `phpunit`/`php -l` no container de runtime e `git diff`/`git status`.

**STOP.** Correção encerrada; nenhuma ficha criada, nenhum dado alterado, nenhum commit.

