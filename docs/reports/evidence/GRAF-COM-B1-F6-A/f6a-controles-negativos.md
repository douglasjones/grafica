# GRAF-COM-B1-F6-A — controles negativos do motor de precificação

**Data:** 11 de novembro de 2026
**Objeto:** provar que `PricingEngineTest` (`T-PZ-01…09`) e
`QuoteItemPriceSnapshotTest` (PS-01…PS-05) **não são tautológicos** — cada
mutação abaixo é aplicada no código de **produção**, a seleção direcionada é
reexecutada, o resultado é registrado e o arquivo é restaurado **byte a byte**.

**Seleção usada em todas as rodadas:**

```bash
docker run --rm --network gpros_grafica_tests_network \
  --env-file "$HOME/.config/gpros-grafica-tests/runner.env" -e APP_ENV=testing \
  -v "$PWD/backend":/var/www/html -v "$PWD/frontend":/var/www/frontend:ro \
  -v "$PWD/infrastructure/tests/checks":/var/www/checks:ro \
  -v "$HOME/.config/gpros-grafica-tests/credentials":/run/gpros-creds \
  -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit --filter 'PricingEngineTest|QuoteItemPriceSnapshotTest' --colors=never
```

**Estado de referência (sem mutação):** `OK (14 tests, 190 assertions)` — log
`f6a-phpunit-pricing.log`.

**SHA-256 dos dois arquivos mutados, antes de qualquer mutação**
(`f6a-sha256.txt`):

```
f03b8f61ecce603eb428d9cc112e6b3292fbe04a4067a368c9ab1eead5004fbb  backend/app/Modules/Commercial/Services/PricingService.php
21fa482c3d36b961c56805132c3857f0c97d3da934c437c6b5616a2893bb288c  backend/app/Modules/Commercial/Support/Pricing/PricingMechanism.php
```

## Resumo

| ID | Mutação | Seleção | Falhas | Arquivo restaurado (SHA-256) |
| --- | --- | --- | --- | --- |
| **NC-1** | `PricingService::effectiveMarkup` perde o `->forCompany((int) $snapshot->company_id)` da consulta de override | 14 testes | **1 falha** — `T-PZ-07` (`policy_default` × `item_override`) | `f03b8f6…004fbb` ✓ idêntico |
| **NC-2** | `PricingMechanism::ROUNDING_SCALE` de `2` para `3` | 14 testes | **7 falhas** — `T-PZ-02/03/04/05/06/07` + `PS-01` | `21fa482…bb288c` ✓ idêntico |
| **NC-3** | `default_markup_percent !== null` → `! empty(default_markup_percent)` | 14 testes | **0 falhas** — **mutante equivalente** (ver abaixo) | `f03b8f6…004fbb` ✓ idêntico |
| **NC-3b** | `!== null` → `!== null && bccomp(..., '0', 4) !== 0` (zero tratado como ausente) | 14 testes | **2 erros** — `T-PZ-02` e `T-PZ-06` (`policy_incomplete`) | `f03b8f6…004fbb` ✓ idêntico |

## NC-1 — o filtro de empresa do override é carga

**Mutação aplicada** (uma linha removida de `effectiveMarkup`):

```php
$override = PricingPolicyItemMarkup::query()
-    ->forCompany((int) $snapshot->company_id)
    ->where('pricing_policy_version_id', (int) $policyVersion->id)
```

**Resultado** (`f6a-nc1-isolamento-markup.log`): `Tests: 14, Assertions: 187, Failures: 1.`

```
1) Tests\Feature\PricingEngineTest::test_t_pz_07_isolamento_entre_empresas
Failed asserting that two strings are identical.
--- Expected
+++ Actual
@@ @@
-'policy_default'
+'item_override'
```

O teste monta **de propósito** uma linha de markup com `company_id` da empresa
B apontando para a versão da empresa A e para o mesmo `catalog_item_id`
(99 %; se entrasse na conta o preço iria a 2.463,82). Sem o filtro, a linha
estrangeira vence o padrão da versão e o `price_hash` muda.

**[FATO]** A falha aparece na **primeira** asserção do bloco (`markupSource`,
`PricingEngineTest.php:477`), não nas de hash: o teste falha pelo motivo certo,
não por coincidência aritmética.


## NC-2 — a régua de arredondamento é única

**Mutação aplicada** em `PricingMechanism`:

```php
- public const ROUNDING_SCALE = 2;
+ public const ROUNDING_SCALE = 3;
```

**Resultado** (`f6a-nc2-escala-arredondamento.log`): `Tests: 14, Assertions: 106, Failures: 7.`

| Teste | Asserção que caiu (arquivo:linha) |
| --- | --- |
| `T-PZ-02` | `'1238.10'` × `'1238.100'` — preço igual ao custo na escala errada (`:125`) |
| `T-PZ-03` | payload do `price_hash`: `rounding_scale` 3 e `total_price` `'1485.720'` (`:200`) |
| `T-PZ-04` | `PricingMechanism::ROUNDING_SCALE` × `2` — a régua é constante documentada (`:240`) |
| `T-PZ-05` | `'1485.72'` × `'1485.720'` no preço preso à v1 (`:342`) |
| `T-PZ-06` | **a borda do contrato**: `1.0050` → `'1.005'` em vez de `'1.01'` (`:379`) |
| `T-PZ-07` | baseline de isolamento muda de centavo (`:464`) |
| `PS-01` | `'1485.720'` calculado × `'1485.72'` lido da coluna `decimal(12,2)` — o banco **não** guarda o preço calculado (`QuoteItemPriceSnapshotTest.php:66`) |

**[FATO]** A borda `1.0050 → 1.01` (§13.9, `T-PZ-06`) é o que separa
"arredondamento aplicado uma vez na escala 2" de "valor com três casas" — é o
único caso da matriz que falha **por arredondamento** e não por formatação.

## NC-3 — mutante equivalente (registro de defeito do protocolo)

**Mutação aplicada:**

```php
- if ($policyVersion->default_markup_percent !== null) {
+ if (! empty($policyVersion->default_markup_percent)) {
```

**Resultado** (`f6a-nc3-empty-equivalente.log`): `OK (14 tests, 190 assertions)` — **nenhuma falha**.

**Causa:** a coluna é `decimal(9,4)` e chega como **string** `'0.0000'`; em PHP
`empty('0.0000') === false`. A mutação **não muda o comportamento** observável
para nenhum valor do domínio (só `'0'`/`0`/`''`/`null` são "vazios", e a coluna
não produz esses formatos). É **mutante equivalente**, não lacuna do teste.

**Consequência de protocolo:** a prova de "`0` ≠ ausente" (§4.12.2) exigiu uma
mutação que **realmente** distinga zero de ausência — NC-3b.

## NC-3b — zero tratado como ausente

**Mutação aplicada:**

```php
- if ($policyVersion->default_markup_percent !== null) {
+ if ($policyVersion->default_markup_percent !== null
+     && bccomp((string) $policyVersion->default_markup_percent, '0', 4) !== 0) {
```

**Resultado** (`f6a-nc3b-zero-como-ausente.log`): `Tests: 14, Assertions: 174, Errors: 2.`

```
1) Tests\Feature\PricingEngineTest::test_t_pz_02_politica_incompleta_e_override_zero
App\Modules\Commercial\Support\Pricing\PricingException: Política de precificação incompleta para este item.
  PricingService.php:306 ← PricingService.php:94 ← PricingEngineTest.php:131

2) Tests\Feature\PricingEngineTest::test_t_pz_06_arredondamento_unico_half_up_escala_2
App\Modules\Commercial\Support\Pricing\PricingException: Política de precificação incompleta para este item.
  PricingService.php:306 ← PricingService.php:94 ← PricingEngineTest.php:395
```

## Restauração — prova

```bash
cp /tmp/PricingService.php.bak   backend/app/Modules/Commercial/Services/PricingService.php
cp /tmp/PricingMechanism.php.bak backend/app/Modules/Commercial/Support/Pricing/PricingMechanism.php
shasum -a 256 -c /tmp/f6a-sha-before.txt
```

```
backend/app/Modules/Commercial/Services/PricingService.php: OK
backend/app/Modules/Commercial/Support/Pricing/PricingMechanism.php: OK
```

`diff -q` contra as cópias de segurança: **vazio** nos dois arquivos. Depois da
restauração, a seleção direcionada voltou a `OK (14 tests, 190 assertions)`
(`f6a-phpunit-pricing.log`) e a suíte oficial foi reexecutada verde
(`f6a-suites.log`).

**[FATO]** Nenhuma das quatro mutações sobreviveu no estado final: os dois
arquivos de produção têm o SHA-256 do início da rodada. **[LIMITAÇÃO]** ambos
são arquivos **novos** desta fase (`??` no `git status`), portanto não há
`git diff` histórico para conferir — a prova de restauração é o par
`shasum -c` + `diff -q` contra as cópias de segurança.
