# GRAF-COM-B1-F4-01 — efeitos de custo declarativos na composição L3 (relatório)

**Veredito: CONCLUÍDO.** Escopo cumprido sem `add_stage` (D-B1-11), sem migration, sem `frontend/`, sem commit/push/deploy.

## Entregue

1. **Vocabulário e escrita** — `CostRuleVocabulary` (efeitos, fontes de consumo, condições), `ItemCostEffectRule::options()` + `ItemCostEffectRuleOption`, `CostRuleValidator` (money proibido, alvo da mesma empresa/versão, precedência única, condição válida; payload normalizado sem `float` — D-B1-08).
2. **Leitura e avaliação** — `QuoteItemMeasureResolver`, `CostRuleConditionEvaluator`, `ItemCostRuleMatcher` (uma leitura para N regras: regras + `with('options')`, `forCompany` obrigatório), `ItemCostEffectApplier` (reconstrução pura, DTOs `readonly`; 422 `configuration.rule_effect_unsupported`, 409 `configuration.rule_conflict`, 422 `configuration.rule_target_foreign`), `AppliedCostComposition`, `CompositionHasher` (§6.3: sha256 canônico, 4dp/6dp, 64 hex).
3. **Motor** — `TechnicalSheetCostService` aplica as regras **antes** dos portões D-2, recompõe os insumos pela composição efetiva e publica `composition_hash`, `cost_hash`, `applied_rules` e `rule_substitutions` (aditivos ao envelope congelado).

## Prova

- `backend/tests/Feature/ItemCostRuleEvaluationTest.php` (1.152 linhas, `DatabaseTransactions`): **12 testes / 103 asserções** — T-RL-01 (replace_material muda composição e dinheiro: 188,10 → 220,00 / total 1.270,00), T-RL-02 (ordem por precedência), T-RL-03 (inativa e de outra empresa não aplicam), T-RL-04 (idempotência), T-RL-05 (conflito 409), T-RL-06 (3 regras = 2 consultas), T-RL-07 (área sem medida = 422 `measure_missing`, T-CF-09), T-RL-08 (sem regra, hashes idênticos a `calculate()` e estáveis), T-HS-01 (composição projetada não mutada), T-HS-02 (ordem de entrada não muda o hash), T-VL-01/02 (validador).
- Suítes direcionadas: **87 testes / 1.326 asserções OK** (novo + `TechnicalSheetCostCalculationTest` + `TechnicalSheetCostCompositionEquivalenceTest` + `ItemConfigurationHttpTest` + `ItemConfigurationServiceTest`).
- Suíte oficial `infrastructure/tests/run-suites.sh suites`: **unit 31/410 · feature 349/6.381 · full 380/6.791**, `steps_failed=0 suite_exit=0`; sem o artefato novo a suíte feature fica em 337/6.278 ⇒ delta exato **+12 testes/+103 asserções**.
- **Controles negativos**: NC-1 (`forCompany` removido do matcher) → T-RL-03 falha; NC-2 (`applyCostRules` devolvendo a composição crua) → **7 falhas** (T-RL-01/02/04/05/06/07 e T-HS-01). Restauração provada por `shasum -a 256` idêntico + `diff` vazio (`ItemCostRuleMatcher` `bfbb36e1…cf5f1`, `TechnicalSheetCostService` `02cedaf6…59ed76`); `php -l` limpo em todos os arquivos.

## Pendências

**F4-P01** `add_stage` fora de escopo (D-B1-11) — sem efeito, sem teste. **F4-P02** `has_customer_material` sem fonte de schema, dependente de decisão do Gerente. **F4-P03** condição por atributo/medida não é exercitada nesta porta (o motor calcula a partir da versão, sem `QuoteItemConfiguration`): o contexto chega vazio e só `always` aplica — coberto por `T-CF-09`. **F4-P04** sem código próprio para "valor ausente" e para precedência de faixa fora do envelope congelado (`ItemCostCodes`). **F4-P05** árvore de trabalho com 215 entradas não commitadas — separar o commit do F4. **F4-P06** nenhuma tela consome as regras ainda (B2).
