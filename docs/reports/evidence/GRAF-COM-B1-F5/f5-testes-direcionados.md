# F5 — testes direcionados

Comando (runner efêmero do ambiente de testes oficial, rede `gpros_grafica_tests_network`,
`--env-file runner.env`, `APP_ENV=testing`):

```
php vendor/bin/phpunit tests/Feature/ItemCostPreviewTest.php tests/Feature/ItemCostSnapshotTest.php
```

Resultado no estado final:

```
PHPUnit 11.5.55 by Sebastian Bergmann and contributors.

Runtime:       PHP 8.3.33
Configuration: /var/www/html/phpunit.xml

...................                                               19 / 19 (100%)

Time: 00:01.442, Memory: 42.50 MB

OK (19 tests, 238 assertions)
```

## `ItemCostPreviewTest` — 11 testes

| Teste | Obrigação |
| --- | --- |
| `test_t_pv_01_preview_returns_the_engine_envelope_and_the_composition_block` | `T-PV-01` — envelope + bloco `composition` + paridade byte a byte com `TechnicalSheetCostService::calculate()` |
| `test_t_pv_02_preview_writes_nothing` | `T-PV-02` — contagens e `MAX(updated_at)` idênticos antes/depois |
| `test_t_pv_03_replace_material_changes_the_material_cost_and_nothing_else` | `T-PV-03` — R$ 220,00 de material, R$ 1.270,00 de total, `applied_rules`/`substitutions` no bloco |
| `test_t_pv_04_add_stage_is_suspended_by_d_b1_11` | `T-PV-04` — **suspenso por `D-B1-11`**: `add_stage` fora de `EFFECTS`, em `DISABLED_EFFECTS` |
| `test_t_pv_05_remove_stage_removes_the_stage_from_the_total` | `T-PV-05` — 2 × R$ 1.238,10 → R$ 1.238,10 e uma etapa |
| `test_t_pv_06_area_rule_uses_area_m2_in_the_material_quantity` | `T-PV-06` — 0,4500 m² → `declared_quantity` 1,1250 → R$ 10.580,6250 / R$ 10.730,6250 |
| `test_preview_requires_update_permission_and_isolates_company` | §8.5/§8.6 — `403` sem `update`, `404 configuration.not_found` em outra empresa |
| `test_preview_returns_409_when_the_pinned_version_is_no_longer_active` | §5.4 — D-5 ⇒ `409 version.not_active` + `errors.status` |
| `test_copy_creates_a_revalidated_draft_and_audits_the_origin` | `CB1-E08` — `201`, rascunho, versão ativa vigente, auditoria `copied` |
| `test_copy_rolls_back_when_the_pipeline_cannot_build_a_composition` | `CB1-E08`/`D-B1-09` item 4 — R-16 ⇒ `422 cost.blocked` e **nada** gravado |
| `test_copy_keeps_the_draft_when_only_the_cost_is_blocked` | `CB1-E08` — D-2 **não** desfaz a cópia (revalidar ≠ proibir) |

## `ItemCostSnapshotTest` — 8 testes

| Teste | Obrigação |
| --- | --- |
| `test_t_sn_01_snapshot_freezes_composition_insumos_and_result` | `T-SN-01` — colunas de §6.2, hashes do motor, insumos congelados, auditoria |
| `test_t_sn_02_snapshot_is_append_only` | `T-SN-02` — sem rota, sem `updated_at`, sem mutador no serviço |
| `test_t_sn_03_supersedes_chains_the_correction` | `T-SN-03` — cadeia linear; segunda correção do mesmo snapshot ⇒ `409` |
| `test_t_sn_04_drift_detects_cost_change_without_composition_change` | `T-SN-04` — estrutura igual, dinheiro diferente, `delta_total` 31,9000 |
| `test_t_sn_05_snapshot_does_not_carry_price` | `T-SN-05` — nenhuma chave/coluna de preço, margem, desconto ou imposto |
| `test_t_sn_06_blocked_snapshot_records_null_cost_and_result` | NUL-10 — D-2 ⇒ `result`/`cost_hash`/`calculated_at` nulos juntos |
| `test_t_sn_07_snapshot_refuses_version_that_is_no_longer_active` | D-5 — recusa `409 version.not_active`, nada gravado |
| `test_t_sn_08_snapshot_records_the_applied_rule_set` | `D-B1-10` (a) — `applied_rules`/`substitutions` congelados + `ruleSetHash()` derivado |
