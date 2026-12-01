# F5 — `php -l` dos 9 arquivos PHP

```
No syntax errors detected in backend/app/Modules/Commercial/Services/CompositionAssembler.php
No syntax errors detected in backend/app/Modules/Commercial/Services/QuoteItemCostSnapshotService.php
No syntax errors detected in backend/app/Modules/Commercial/Support/Cost/CostSnapshotRefused.php
No syntax errors detected in backend/app/Modules/Commercial/Requests/PreviewItemCostRequest.php
No syntax errors detected in backend/app/Modules/Commercial/Controllers/ItemConfigurationController.php
No syntax errors detected in backend/app/Modules/Commercial/Routes/api.php
No syntax errors detected in backend/tests/Feature/ItemCostPreviewTest.php
No syntax errors detected in backend/tests/Feature/ItemCostSnapshotTest.php
No syntax errors detected in backend/tests/Support/BuildsItemCostFixtures.php
```

Comando: `php -l` em cada arquivo (fora do container — só análise sintática).
Log bruto: `f5-lint.log` (ignorado pelo `.gitignore`).
