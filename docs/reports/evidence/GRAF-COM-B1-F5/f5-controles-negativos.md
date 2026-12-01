# F5 — controles negativos (o artefato não é tautológico)

Cada controle **muta uma linha de produto**, roda o artefato da fase, registra a
falha observada e restaura o arquivo a partir de uma cópia. A restauração é
provada por **SHA-256 idêntico** e `diff` vazio. Nenhuma mutação sobreviveu.

SHA-256 antes (e depois) das restaurações: ver `f5-sha256.txt`.

---

## NC-1 — `guardEngineOutcome` deixa de distinguir D-2 de R-16

**Arquivo:** `backend/app/Modules/Commercial/Controllers/ItemConfigurationController.php`
(SHA-256 `eb113606…6b7`)

```diff
-        $blocked = $requireResult ? ! ($preview['ready'] ?? false) : ($preview['composition'] ?? null) === null;
+        $blocked = ! ($preview['ready'] ?? false);
```

**Efeito esperado:** a cópia passaria a ser desfeita também por bloqueio de
custo (D-2), que é estado válido e não erro.

**Resultado observado** (`ItemCostPreviewTest`, 11 testes):

```
Tests: 11, Assertions: 97, Failures: 1
1) test_copy_keeps_the_draft_when_only_the_cost_is_blocked
Failed asserting that 422 is identical to 201.
{"code":"cost.blocked","errors":{"calculation_blockers":[{"code":"material.zero_cost",…}]}}
```

**Restauração:** `cp` da cópia + `shasum -a 256` = `eb113606…6b7` (idêntico) e
`diff` vazio.

---

## NC-2 — o snapshot deixa de registrar o conjunto de regras

**Arquivo:** `backend/app/Modules/Commercial/Services/QuoteItemCostSnapshotService.php`
(SHA-256 `466840543…539c`)

```diff
-            'applied_rules' => $applied?->appliedRules ?? [],
-            'substitutions' => $this->substitutions($applied),
+            'applied_rules' => [],
+            'substitutions' => [],
```

**Efeito esperado:** `T-SN-08` (`D-B1-10`) falha — é a obrigação de registrar o
conjunto aplicado.

**Resultado observado** (`ItemCostSnapshotTest`, 8 testes):

```
Tests: 8, Assertions: 127, Failures: 1
1) test_t_sn_08_snapshot_records_the_applied_rule_set
Failed asserting that actual size 0 matches expected size 1.
```

**Restauração:** SHA-256 `466840543…539c` idêntico, `diff` vazio.

---

## NC-3 — o `drift` para de comparar o dinheiro

**Arquivo:** o mesmo serviço.

```diff
-            'cost_changed' => $currentCostHash === null
-                || $currentCostHash !== $snapshot->cost_hash,
+            'cost_changed' => false,
```

**Efeito esperado:** `T-SN-04` falha — reajuste de material tem de aparecer como
`cost_changed = true` sem mexer no `composition_hash`.

**Resultado observado:**

```
Tests: 8, Assertions: 133, Failures: 1
1) test_t_sn_04_drift_detects_cost_change_without_composition_change
O dinheiro mudou.
Failed asserting that false is true.
```

**Restauração:** SHA-256 `466840543…539c` idêntico, `diff` vazio.

---

## NC-4 — o bloco `composition` do `preview` desaparece

**Arquivo:** `backend/app/Modules/Commercial/Services/CompositionAssembler.php`
(SHA-256 `c3ff1acc…8e5`)

```diff
-        if (! $trace['composition'] instanceof TechnicalSheetCostComposition) {
+        if (! $trace['composition'] instanceof TechnicalSheetCostComposition || true) {
             return null;
         }
```

**Efeito esperado:** o bloco descritivo de §5.4 nunca sai — e, como ele carrega
o `composition_id`/`measures`/regras, o contrato do `preview` e a revalidação da
cópia quebram juntos.

**Resultado observado** (`ItemCostPreviewTest`, 11 testes):

```
Tests: 11, Assertions: 71, Errors: 4, Failures: 2
1) test_t_pv_01_preview_returns_the_engine_envelope_and_the_composition_block
2) test_t_pv_03_replace_material_changes_the_material_cost_and_nothing_else
3) test_t_pv_05_remove_stage_removes_the_stage_from_the_total
4) test_t_pv_06_area_rule_uses_area_m2_in_the_material_quantity
1) test_copy_creates_a_revalidated_draft_and_audits_the_origin
2) test_copy_keeps_the_draft_when_only_the_cost_is_blocked
```

**Restauração:** SHA-256 `c3ff1acc…8e5` idêntico, `diff` vazio.

---

## Fechamento

Depois dos quatro controles, os dois artefatos voltaram a

```
OK (19 tests, 238 assertions)
```

e a suíte oficial a `unit 31/410 · feature 372/6.715 · full 403/7.125`, com
`steps_failed=0 suite_exit=0`.
