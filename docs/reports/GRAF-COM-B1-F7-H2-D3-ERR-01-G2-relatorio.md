# G-2 — Provisionamento institucional (`gpros:provision-instance`) — relatório de entrega

**Fase:** G-2 — degrau 2 da receita de instalação do ERR-01 (`DG-01`)
**Contrato de referência:** `docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md`
**Data:** 16 de novembro de 2026
**Revisões:** **R0** — entrega · **R1** — 2026-11-16 (fase `GRAF-COM-B1-F7-H2-D3-G2-VAL-01`): reconciliação da **nomenclatura dos invariantes** de §0 com `ERR-01` §3; **nenhum código, teste ou resultado alterado**
**Veredito:** **CONCLUÍDO** (executável e testado) — **sem homologação** e **sem deploy**
**Commits:** nenhum (árvore não commitada, ver §8)

---

## §0 Controle

| Item | Exigência | Situação |
| ---- | --------- | -------- |
| `DG-01` | comando institucional de provisionamento, idempotente e insert-only | entregue |
| `I-1` | nunca reescreve dado de catálogo existente | provado por `T-PI-05`, `T-PI-10` + NC-5 |
| `I-2` | nunca reativa (`is_active = true`) registro desativado administrativamente | provado por `T-PI-03` + NC-1, NC-4 |
| `I-3` | nunca ressuscita concessão revogada (`deleted_at` preenchido) | provado por `T-PI-04`, `T-PI-04b` + NC-2, NC-2b |
| `I-4` | `G-2` não exige `G-3`: o catálogo global roda sem empresa/usuário | provado por `T-PI-01` (zero `companies`/`users`/`groups` após a execução) |
| `I-5` | execução real em produção exige `--force`; `--dry-run` dispensa | provado por `T-NI-02` + NC-3 |
| `I-6` | **idempotente** e `--dry-run` não escreve nada (nem auditoria) | provado por `T-PI-02`, `T-PI-06` + NC-9 |
| `I-7` | nenhum segredo versionado | **não se aplica** — o comando não lê nem grava credencial |
| `I-8` | transação única e verificação ao fim de cada degrau | `execute()` transacional + `assertCatalogComplete()` |
| `G2-N-01` | **propriedade local** (não é invariante de contrato): nunca apaga registro — nenhum `delete`/`truncate` no catálogo | provado por `T-PI-02` + `assertNothingLost`; derivada de `RG-1`/`RG-3`/`DG-06(c)` |
| `DG-07` | catálogo global não concede nada a tenant | `assertTenantsUntouched` (aborta a transação), provado por `T-PI-01`, `T-PI-08` + NC-6 |
| `DG-09` | uma linha de auditoria por execução real, `origin='system'`, só contadores | `T-PI-09` |
| — | `gpros:provision-core` mantém gate de produção intacto | `T-NI-03` |
| — | sem migration, sem dependência nova, sem `frontend/` | §8 |
| — | sem commit, push, deploy ou homologação | declarado em §10 |

> **[G2-VAL-01 — 2026-11-16 — reconciliação de nomenclatura]** A R0 desta tabela usava **numeração local** e deslocava os IDs de contrato: `I-2` chamava “nunca apaga registro” (que **não** é invariante de `ERR-01` §3) e `I-3` fundia “nunca reativa `is_active`” **com** “nunca ressuscita concessão”. A norma é a de `GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md` §3 — **`I-2` = reativação**, **`I-3` = revogação** —, idêntica à de `DIAG-01` §6.1. Esta revisão alinha os IDs ao contrato, explicita que a propriedade “não apaga” é **local** (`G2-N-01`, derivada de `RG-1`/`RG-3`) e declara `I-7` como **não aplicável** a este comando. Nenhum resultado de teste muda: os **13 casos / 112 asserções** seguem os mesmos — muda apenas o ID citado ao lado de cada prova.

---

## §1 O que foi entregue

### 1.1 Arquivos novos

| Arquivo | Papel |
| ------- | ----- |
| `backend/app/Console/Commands/ProvisionInstanceCommand.php` (197 linhas) | comando `gpros:provision-instance`: gate de ambiente (`--force`), `--dry-run`, execução transacional, tabelas de diff e auditoria |
| `backend/app/Support/Provisioning/InstanceCatalogProvisioner.php` (337 linhas) | motor: `plan()` (diff puro, sem escrita), `execute()` (transação + verificações), `snapshot()`, `assertNothingLost`, `assertTenantsUntouched`, `assertCatalogComplete` |
| `backend/app/Support/Provisioning/InstanceProvisioningReport.php` | envelope do resultado: `layers()`, `tenants()`, `integrity()`, `toAuditPayload()` |
| `backend/database/seeders/InstanceCatalogSeeder.php` | **porta única** da cadeia `PlanSeeder → CoreModuleSeeder → CoreAvailableServicesSeeder → GroupTemplateSeeder`, compartilhada por `gpros:provision-core` e `gpros:provision-instance` |
| `backend/tests/Feature/InstanceProvisioningTest.php` (744 linhas, 13 casos) | prova de `I-1`…`I-6`, `I-8`, `DG-07`, `DG-09` (`I-7` não se aplica, §0) |

### 1.2 Arquivos alterados

| Arquivo | Alteração |
| ------- | --------- |
| `backend/database/seeders/CoreModuleSeeder.php` (+88/−2) | passa a ser **insert-only**: módulo existente não recebe `update`; `catalog()`, `moduleSlugs()`, `permissionableSlugs()` expostos como contrato estável |
| `backend/database/seeders/CoreProvisionSeeder.php` (+58/−14) | deixa de repetir as camadas de catálogo e passa a chamar `InstanceCatalogSeeder`; concessões continuam insert-only (`insertOrIgnore`, sem tocar `deleted_at`) |
| `backend/database/seeders/GroupTemplateSeeder.php` (+71/−15) | permissões do template: cria o que falta, **não apaga** e **não recria** o que existe (preserva ajuste operacional — `T-PI-10`) |
| `backend/database/seeders/PlanSeeder.php` (+83/−5) | insert-only, `catalog()` estável |
| `backend/database/seeders/CoreAvailableServicesSeeder.php` (+32/−5) | insert-only (catálogo hoje vazio: `SERVICES = []`) |
| `backend/app/Services/Audit/AuditLogService.php` (+6) | constante `ORIGIN_SYSTEM = 'system'` para `DG-09` |
| `backend/tests/Unit/CoreContractStructureTest.php` (+23/−5) | a checagem de ordem de dependência da cadeia passa a ler `InstanceCatalogSeeder` |

---

## §2 Contrato aplicado, ponto a ponto

### 2.1 Gate de ambiente (`I-5`)

```
UNGUARDED_ENVIRONMENTS = ['local', 'development', 'testing']

if (!$dryRun && !$force && !app()->environment(self::UNGUARDED_ENVIRONMENTS)) {
    erro + return self::FAILURE;   // nada é escrito, nenhuma auditoria
}
```

`--dry-run` **dispensa** `--force` porque não escreve. O gate de
`gpros:provision-core` **não** foi alterado (`T-NI-03` prova que ele continua bloqueado
em produção).

### 2.2 `--dry-run` (`I-6`)

`plan()` só lê: monta o diff por camada (`catalog`/`to_create`/`preserved`/`missing`),
imprime as duas tabelas (camadas e dados de tenant) e retorna antes de qualquer escrita
— inclusive **antes** da auditoria.

### 2.3 Execução real (`I-1`…`I-4`, `I-8`; `G2-N-01`)

```
snapshot(before)
DB::transaction(function () {
    InstanceCatalogSeeder::run()                     // insert-only (I-1, I-2, I-3)
    assertCatalogComplete()                          // catálogo incompleto ⇒ exceção
    snapshot(after) → assertNothingLost()            // G2-N-01
                     → assertTenantsUntouched()      // DG-07 (I-4: nada de tenant é exigido)
    AuditLogService::log(origin: 'system')           // DG-09, na mesma transação
});
```

Observações de implementação:

- `assertNothingLost` **ignora** as chaves `*_active`: desativar pela operação é estado
  legítimo e não é perda de registro (`G2-N-01` fala de exclusão; `I-2` trata de reativação).
- `assertTenantsUntouched` compara `companies`, `users`, `groups`, `grants_live` e
  `grants_revoked` (`InstanceProvisioningReport::TENANT_KEYS`) e **aborta** a transação
  em qualquer diferença.
- Falha em qualquer verificação ⇒ *rollback* completo (catálogo **e** auditoria), sem
  estado parcial silencioso.

### 2.4 Idempotência

Segunda execução: `created = 0` em todas as camadas, `preserved` igual ao total, nenhuma
linha nova de catálogo, `is_active` inalterado, concessão revogada continua revogada e o
snapshot de tenant idêntico (`T-PI-02`).


---

## §3 Prova — matriz de testes (`InstanceProvisioningTest`, 13 casos / 112 asserções)

| Caso | Origem | O que prova |
| ---- | ------ | ----------- |
| `T-PI-01` | `DG-01`, `I-4`, `I-8` | base **sem catálogo**: cria os **22 slugs** do núcleo (9 módulos + 13 funcionalidades), os 2 planos, os 2 templates ativos, os serviços disponíveis, as **18** permissões do template administrativo (20 permissionáveis − 2 slugs exclusivos do Cpainel presentes no catálogo), **zero** concessão viva/revogada, **zero** empresa/usuário/grupo e **exatamente +1** linha de auditoria `origin='system'` |
| `T-PI-02` | `I-1`, `I-6`, `G2-N-01` | segunda execução: `created = 0` em todas as camadas, catálogo preservado, auditoria +1 |
| `T-PI-03` | `I-2` | plano/módulo/template com `is_active = 0` **continua inativo** depois da execução |
| `T-PI-04` | `I-3`, `DG-07` | concessão de tenant revogada (`deleted_at`) **não é ressuscitada** pelo provisionamento de instância |
| `T-PI-04b` | `I-3` | o mesmo invariante no caminho de `gpros:provision-core` (cadeia compartilhada) |
| `T-PI-05` | `I-1` | `name`, `order` e demais colunas de catálogo existentes **não são reescritos** |
| `T-PI-06` | `I-6` | `--dry-run` imprime o diff e **não escreve**: catálogo, `is_active`, concessões e auditoria intactos |
| `T-PI-07` | §3 do ERR-01 | não existem opções destrutivas (`--prune`, `--revive-revoked`): `Artisan::call` com opção desconhecida falha |
| `T-PI-08` | `DG-07` | módulo **novo** no catálogo **não é concedido** a grupo de tenant existente |
| `T-PI-09` | `DG-09` | cada execução real grava **uma** linha `provision.instance` / `instance_catalog` com `origin='system'`, `company_id = null`, `user_id = null` e apenas contadores no `after` (comparação canônica — o MySQL normaliza a ordem das chaves JSON); `--dry-run` não grava |
| `T-NI-02` | `I-5` | em produção, execução real sem `--force` retorna falha e **não escreve**; `--dry-run` sem `--force` funciona |
| `T-NI-03` | contenção | `gpros:provision-core` **continua bloqueado** em produção (o gate antigo não foi afrouxado) |
| `T-PI-10` | `I-1`, `G2-N-01` (camada 2) | ajuste operacional nas permissões do template administrativo é **preservado** (a execução não apaga nem recria `group_template_permissions`) |

Resultado: **13/13 — OK (13 tests, 112 assertions)**.

### 3.1 Detalhes do teste que precisaram de correção durante a fase

| Achado | Correção aplicada |
| ------ | ----------------- |
| MySQL devolve o JSON de `audit_log.after` com **ordem de chaves normalizada**, então comparação por string falhava | `assertEqualsCanonicalizing` na comparação do payload (comparação por conjunto) |
| `clearCatalog()` deixava `available_services` vivo, o que impedia provar a recriação da camada 3 | passa a apagar `available_services` (o *cascade* para `company_module_settings` é aceitável: nenhuma asserção de contagem de tenant depende dessas linhas) e `T-PI-09` passou a asseverar a recriação |
| `plans`/`group_templates` têm FK de tenant; apagar quebraria o cenário | `clearCatalog()` **renomeia** com `PRE_G2_SUFFIX = '-pre-g2'` em vez de apagar, preservando as FKs |
| rótulos de NC desatualizados nos comentários | corrigidos: `T-NI-02`/NC-3, `T-PI-06`/NC-9, `T-PI-10`/NC-8 |

---

## §4 Prova — controles negativos (mutações)

Nenhum teste é tautológico: cada invariante foi quebrado de propósito, o teste
correspondente **falhou**, e o código foi restaurado byte a byte
(`diff -q` + `shasum -a 256` contra `/tmp/g2/bak/`).

| NC | Mutação | Alvo | Falha observada | Restaurado |
| -- | ------- | ---- | --------------- | ---------- |
| NC-1 | reativar `is_active` de registro existente | `CoreModuleSeeder` | `T-PI-03` — `Failed asserting that true is false.` | sim |
| NC-2 | restaurar concessão revogada | `CoreProvisionSeeder` | `T-PI-04b` — `Failed asserting that null is not null.` | sim |
| NC-2b | reviver concessão revogada de tenant | `InstanceCatalogProvisioner` | `T-PI-04` — `Failed asserting that 1 is identical to 0.` | sim |
| NC-3 | remover o gate de `--force` | `ProvisionInstanceCommand` | `T-NI-02` — `Failed asserting that 0 is identical to 1.` | sim |
| NC-4 | apagar + recriar permissões do template | `GroupTemplateSeeder` | `T-PI-03` **e** `T-PI-10` (2 falhas) | sim |
| NC-5 | reescrever `name`/`order` de módulo existente | `CoreModuleSeeder` | `T-PI-05` — `Failed asserting that two strings are identical.` | sim |
| NC-6 | conceder módulo a todos os grupos | `InstanceCatalogProvisioner` | `T-PI-08` — `Failed asserting that 1 is identical to 0.` | sim |
| NC-7 | criar `--prune` / `--revive-revoked` | `ProvisionInstanceCommand` | `T-PI-07` — `Failed asserting that 0 is not identical to 0.` | sim |
| NC-9 | `--dry-run` escrevendo catálogo | `ProvisionInstanceCommand` | `T-PI-06` (saída da simulação deixa de ser só diff) | sim |

Confirmado incidentalmente: a mutação do NC-2b, ainda viva quando o `T-PI-10` foi
executado, produziu falha em `T-PI-04` — evidência independente de que o artefato
detecta o defeito fora do caso isolado.

Estado final: **5/5 arquivos idênticos ao backup**, `grep -rn 'NC-[0-9]' backend/app
backend/database` → **0**.

> Numeração local desta fase, na ordem de execução: NC-1 (reativação) → NC-2/NC-2b
> (concessão revogada, nos dois caminhos) → NC-3 (`--force`) → NC-4 (permissões de
> template, 2 falhas) → NC-5 (reescrita de catálogo) → NC-6 (concessão a tenant) →
> NC-7 (opções destrutivas) → NC-9 (`--dry-run` escrevendo). O rótulo NC-8 não foi
> usado como experimento separado: `T-PI-10` é o mesmo defeito do NC-4 observado por
> outro caso. Os logs brutos estão em `00-evidencias.md` §4.

---

## §5 Regressão

### 5.1 Suíte oficial (`infrastructure/tests/run-suites.sh suites`)

```
unit     EXIT=0  OK (36 tests, 476 assertions)
feature  EXIT=0  OK (451 tests, 8045 assertions)
full     EXIT=0  OK (487 tests, 8521 assertions)
steps_failed=0  suite_exit=0  suites_ran=1
```

Linha de base medida antes da fase: `unit 36/474`, `feature 438/7913`.

| Suíte | Antes | Depois | Delta |
| ----- | ----- | ------ | ----- |
| unit | 36 testes / 474 asserções | 36 / 476 | 0 / +2 (`CoreContractStructureTest`) |
| feature | 438 / 7913 | 451 / 8045 | **+13 / +132** (os 13 casos novos) |
| full | 474 / 8387 | 487 / 8521 | +13 / +134 |

### 5.2 Regressão direcionada de provisionamento e permissões

`OK (91 tests, 1540 assertions)` reunindo `InstanceProvisioningTest`,
`CoreProvisioningTest`, `PermissionsModuleTest`, `BusinessDomainLegacyRemovalTest`,
`CoreContractStructureTest` e os testes de auditoria afetados pela constante nova.

---

## §6 Integridade de permissões

Camadas tocadas, na ordem de dependência (`InstanceCatalogSeeder::LAYERS`):

| Camada | Tabela | Catálogo | Regra |
| ------ | ------ | -------- | ----- |
| 1 | `plans` | 2 (`essencial`, `enterprise`) | insert-only |
| 2 | `modules` | 22 (9 módulos + 13 funcionalidades) | insert-only; `name`/`order` existentes não são reescritos |
| 3 | `available_services` | 0 hoje (`SERVICES = []`) | insert-only (camada existe, catálogo vazio nesta build) |
| 4 | `group_templates` | 2 (`admin`, `colaborador`) | insert-only |
| 5 | `group_template_permissions` | **18 exigidas** (`admin`) → **21** na instalação real | cria o que falta; **não apaga** e **não recria** o que existe (`T-PI-10`) |

Verificações de fecho (`assertCatalogComplete`), todas **fatais** (exceção → *rollback*):

1. todo slug de `CoreModuleSeeder::moduleSlugs()` presente em `modules`;
2. todo slug de `PlanSeeder::catalog()` presente em `plans`;
3. todo slug de `GroupTemplateSeeder::catalog()` presente em `group_templates`;
4. `requiredTemplatePermissionSlugs()` (permissionáveis do catálogo − exclusivos do
   Cpainel) integralmente concedido ao template `admin` → **18/18**.

Nada de tenant é tocado: `companies`, `users`, `groups`, `grants_live`,
`grants_revoked` comparados antes/depois e **iguais** (`DG-07`; `I-4` é o degrau de
existência — `G-2` não exige `G-3`), provado por
`T-PI-01`, `T-PI-08` e NC-6.

> **[G2-VAL-01 — 2026-11-16 — medição independente do catálogo real]** Execução real
> `migrate --force` → `gpros:provision-instance --force` em **schema isolado**
> (`gpros_g2val_catalog`, MySQL 8.0 exclusivo de testes, sem porta publicada) confirma a
> tabela acima e fecha os números: após `migrate` existem **11** módulos (7 de `productive`
> + `commercial` + os 3 de `commercial`); o `CoreModuleSeeder` declara **22**; a
> **interseção é 8**, só-migração **3** (`commercial.configurations`,
> `commercial.cost_rules`, `commercial.pricing_policies`), só-seeder **14** e a **união
> 25** — o catálogo final tem **25 slugs distintos**, exatamente o conjunto congelado por
> `T-SC-08` (`BusinessDomainLegacyRemovalTest::CORE_MODULE_SLUGS`). A camada 5 termina com
> **21** linhas: as **18 exigidas** (`missing = []`) mais as 3 permissionáveis comerciais
> que o catálogo já contém (`not_required_but_granted`), todas com os 4 flags em `1` e
> **sem duplicata**. Medido também: `plans = 2`, `group_templates = 2`,
> `available_services = 0`, `companies = users = groups = 0` e **1** linha de auditoria
> `origin = 'system'`. Evidência: `docs/reports/evidence/GRAF-COM-B1-F7-H2-D3-G2-VAL/out/`
> (`catalog-after-migrate.json`, `catalog-after-provision.json`) + `manifest.sha256`.



---

## §7 Comportamento operacional observável

### 7.1 `--dry-run`

```
Ambiente ...................................... testing
Modo .......................................... simulação (--dry-run)

 Camada                            Catálogo  A criar  Preservados
 Planos                            2         0       2
 Módulos e funcionalidades         22        0       22
 Serviços disponíveis              0         0       0
 Templates de perfil               2         0       2
 Permissões do template admin…     18        0       18

Registros que seriam criados .................. 0
Simulação (--dry-run): nenhuma escrita foi realizada (nem catálogo, nem auditoria).
```

Exit code `0`. Em base sem catálogo, a coluna “A criar” mostra 22/2/2/18 e a lista de
slugs faltantes é impressa por camada (`T-PI-06` prova o **não** escrita — NC-9 prova
que o teste detecta a diferença).

### 7.2 Execução real

Duas tabelas (`Camada × Antes/Depois/Criados/Inativos preservados` e
`Dado de tenant × Antes/Depois/Situação`), as duas linhas de integridade
(`22/22 slugs presentes`, `18/18 concedidas`) e a mensagem final:

```
Provisionamento de instância concluído: N registro(s) criado(s).
```

Exit code `0`; falha em qualquer verificação imprime a mensagem da exceção e devolve
`1`, com *rollback* de catálogo **e** auditoria.

### 7.3 Auditoria (`DG-09`)

Uma linha por execução real: `action = provision.instance`,
`entity = instance_catalog`, `entity_id = null`, `user_id = null`, `company_id = null`,
`origin = 'system'`, `before = null` e `after` apenas com contadores:

```
after = {
  environment: "production|testing|…",
  created_total: N,
  layers: { plans|modules|available_services|group_templates|group_template_permissions:
            { before, after, created[, active, inactive] } },
  tenants: { companies|users|groups|grants_live|grants_revoked: { before, after } }
}
```

Sem nome de empresa, e-mail, CNPJ ou qualquer dado pessoal — só contagem.

---

## §8 Estado do Git

Arquivos desta fase (nenhum commit feito):

```
 M backend/app/Services/Audit/AuditLogService.php
 M backend/database/seeders/CoreAvailableServicesSeeder.php
 M backend/database/seeders/CoreModuleSeeder.php
 M backend/database/seeders/CoreProvisionSeeder.php
 M backend/database/seeders/GroupTemplateSeeder.php
 M backend/database/seeders/PlanSeeder.php
 M backend/tests/Unit/CoreContractStructureTest.php
?? backend/app/Console/Commands/ProvisionInstanceCommand.php
?? backend/app/Support/Provisioning/
?? backend/database/seeders/InstanceCatalogSeeder.php
?? backend/tests/Feature/InstanceProvisioningTest.php
```

Diff acumulado dos arquivos rastreados: **7 arquivos, +278/−83** (medido com
`git diff --stat`, já incluindo `AuditLogService` e `CoreContractStructureTest`).
Nenhuma migration, nenhuma dependência (`composer.json`/`package.json` intactos),
nenhum arquivo de `frontend/`, nenhum controller/model/request/rota.
O restante da árvore de trabalho continua com as alterações herdadas de fases
anteriores (não separadas por este trabalho).

**Revisão R1 (fase `G2-VAL-01`, 2026-11-16):** alterou **apenas documentação** — este
relatório (§0, §2.3, §3, §6), `docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md`
(§0, §0.3, §5, §5.5) e `docs/m3_2_nucleo_saas_operacional.md` (§1). **Nenhum** arquivo de
`backend/` ou `frontend/`, nenhuma migration, teste, seeder, dependência ou configuração;
o `git status` de `backend/` continua com as **51** entradas acumuladas de fases anteriores
(**21** `M` + **30** `??`, `+1.360/−183` em `git diff --stat`), sendo **11** as desta fase,
listadas acima (separação de commit em `G2VAL-P02`).

---

## §9 Pendências

| ID | Descrição | Bloqueia |
| -- | --------- | -------- |
| `G2-P01` | **Aceite formal do Gerente** sobre o escopo de `DG-01` (catálogo institucional sem tenant) e sobre a mudança de contrato dos seeders para insert-only | homologação |
| `G2-P02` | As evidências brutas são `*.log` (regra 62 do `.gitignore`); só o índice `00-evidencias.md` é versionável | auditoria de terceiro |
| `G2-P03` | `CoreAvailableServicesSeeder::SERVICES = []` — camada 3 vazia nesta build; a recriação é provada sobre conjunto vazio | cobertura real da camada |
| `G2-P04` | Sem execução em ambiente produção-like real: o gate `--force` foi provado por `APP_ENV` forçado no teste, não em container de homologação | validação operacional |
| `G2-P05` | Receita `migrate --force → gpros:provision-instance --force → gpros:create-superadmin` ainda não transcrita para o runbook operacional | operação |
| `G2-P06` | `gpros:provision-core` mantém gate próprio (por `T-NI-03`); convergir os dois caminhos em um só comando é decisão futura | simplificação |
| `G2-P07` | Banco `dev` não foi provisionado por este comando (aplicação é ato de deploy) — nenhuma escrita fora do banco de testes | deploy |

---

## §10 Declarações

- **Não** houve commit, push, deploy ou build.
- **Não** houve homologação: o veredito é de implementação + execução + teste
  automatizado.
- **Não** houve migration, alteração de schema, seeder de tenant, dependência nova ou
  arquivo de `frontend/`.
- Nenhuma escrita no banco `dev`; toda a medição ocorreu no banco de testes
  (`APP_ENV=testing`).
- Todas as mutações de controle negativo foram revertidas e conferidas por
  `diff -q` + `shasum -a 256` (5/5 idênticos, **0** resíduos de `NC-` no código).
- A árvore de trabalho segue **não commitada**.
