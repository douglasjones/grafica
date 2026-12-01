# F5 — regressão dirigida

Comando (mesmo runner efêmero):

```
php vendor/bin/phpunit tests/Feature/ItemCostRuleEvaluationTest.php \
  tests/Feature/ItemConfigurationServiceTest.php \
  tests/Feature/ItemConfigurationHttpTest.php \
  tests/Feature/TechnicalSheetCostCalculationTest.php \
  tests/Feature/TechnicalSheetsModuleTest.php \
  tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php
```

Resultado:

```
PHPUnit 11.5.55 by Sebastian Bergmann and contributors.

Runtime:       PHP 8.3.33
Configuration: /var/www/html/phpunit.xml

...............................................................  63 / 104 ( 60%)
.........................................                       104 / 104 (100%)

Time: 00:06.180, Memory: 50.50 MB

OK (104 tests, 1602 assertions)
```

Cobre exatamente o que a F5 poderia quebrar:

| Artefato | Por quê |
| --- | --- |
| `ItemCostRuleEvaluationTest` (F4) | o `CompositionAssembler` consome `evaluateWithTrace()`/regras |
| `ItemConfigurationServiceTest` / `ItemConfigurationHttpTest` (F3) | contrato da configuração e a rota `copy` que passou a revalidar |
| `TechnicalSheetCostCalculationTest` (F1/04.C1) | `T-RG-01`: o motor e o envelope da ficha não podem mudar |
| `TechnicalSheetsModuleTest` (`T-RG-02`) | o endpoint `GET .../cost` continua com o mesmo shape |
| `TechnicalSheetCostCompositionEquivalenceTest` (F1) | equivalência entre as duas portas do núcleo aritmético |
