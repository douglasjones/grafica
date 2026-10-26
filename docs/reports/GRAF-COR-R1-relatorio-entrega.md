# GRAF-COR-R1 — NEUTRALIZAÇÃO DO SEEDER RAIZ (risco R1) — RELATÓRIO DE ENTREGA

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Correção | **GRAF-COR-R1** — neutralizar o `DatabaseSeeder` do GPROS Gráfica (risco **R1** do inventário `GRAF-AUD-01`) |
| Produto | **GPROS Gráfica** — backend Laravel 11 (API `api/v1`) + frontend Next.js 14 |
| Repositório | `<repo>` — branch `main`, HEAD `06ed875` |
| Natureza | **Alteração de código, não commitada.** 3 arquivos tocados (1 seeder, 2 de teste). Nenhum commit, push, migration, container persistente, rede ou volume criado/alterado |
| Data | 14/10/2026 |
| Entregável | Este arquivo (`docs/reports/GRAF-COR-R1-relatorio-entrega.md`) + os 3 arquivos alterados |
| Próximo passo | **STOP obrigatório**: aguardar QA e aprovação do Gerente (§7.3) |

### 0.1 CodeGraph (obrigatório — `AGENTS.md`)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** neste executor → contingência registrada (CLI usado; conforme `AGENTS.md`) |
| Atualização do índice | `codegraph sync` → **`Already up to date`** (executado ao final da rodada) |
| `codegraph status` | **297 arquivos / 3.353 nós / 6.035 arestas** (10,10 MB, `node:sqlite` + WAL) |
| `codegraph explore` (CLI) | Executado para `DatabaseSeeder` / `ProvisionCoreCommand` / `CoreProvisionSeeder`. O índice **varre `backend/` sem `database/`**, portanto a leitura direta dos seeders foi usada como complemento obrigatório |

Ferramentas CodeGraph usadas: **`codegraph status`** e **`codegraph explore`** (CLI). Complementos convencionais: `read_files`, `search_codebase`, `php -l`, PHPUnit e um probe PHP somente-leitura executado em runner efêmero.

### 0.2 Nota de conformidade documental

A SPEC `GRAF-COR-R1` **não está versionada no repositório**: a busca textual por `GRAF-COR-R1` em todo o workspace só retorna os arquivos **criados por esta própria entrega** (seeder, 2 testes e este relatório) — não existe documento de SPEC, planilha ou anexo com os critérios formais. O risco R1 está descrito em `docs/reports/GRAF-AUD-01-inventario-heranca.md` §5/§7 (ponto "1. **R1** — neutralizar o `DatabaseSeeder` legado"). Este relatório segue o roteiro de **7 seções** previsto no §7 da SPEC, com o mapeamento explícito abaixo para permitir a conferência item a item:

| Seção | Cobre |
|---|---|
| §1 | Objetivo, escopo e não-escopo da neutralização |
| §2 | Alterações realizadas (arquivos, diffs, decisões de projeto) |
| §3 | Evidências de validação (ambiente isolado, comandos e resultados reais) |
| §4 | Integridade das tabelas críticas (antes × depois) e regressão da suíte |
| §5 | Cobertura de teste entregue (o que cada caso prova) |
| §6 | Riscos residuais, limites e pendências |
| §7 | Conclusão e solicitação de QA/aprovação (**STOP**) |

Se a SPEC previr títulos/ordem diferentes para essas 7 seções, este relatório deve ser remapeado antes da aprovação — nenhuma evidência muda, apenas a rotulagem.

## 1. Objetivo, escopo e não-escopo

### 1.1 O risco R1 (origem)

`docs/reports/GRAF-AUD-01-inventario-heranca.md` §5 (linha R1) registrou como risco **Alto/Alta** o fato de `database/seeders/DatabaseSeeder.php` acionar **16 seeders herdados do projeto-base**, com efeitos destrutivos comprovados:

| Efeito do `DatabaseSeeder` legado | Consequência |
|---|---|
| `DELETE FROM modules` | reaparecimento dos módulos `financeiro`/`analytics` (fora do escopo aprovado) |
| `DELETE FROM group_module_permissions` | perda das permissões personalizadas do núcleo |
| `DELETE FROM user_company_access` | perda dos vínculos usuário × empresa |
| recriação de dados/credenciais fixas do Facilities | reintrodução de herança e de credencial conhecida |

Como o Laravel resolve `DatabaseSeeder` como alvo padrão de `php artisan db:seed` **e** do `--seed` de `migrate`, qualquer execução de seeding em ambiente limpo **reintroduzia a herança** — o saneamento era desfeito por um comando operacional corriqueiro.

### 1.2 Objetivo

Neutralizar o `DatabaseSeeder` de modo que `db:seed` e `migrate --seed` **não executem** os 16 seeders legados, e que o provisionamento oficial (`gpros:provision-core`, SPEC M3.2) permaneça funcional e **independente** do seeder raiz.

### 1.3 Dentro do escopo (entregue)

1. `DatabaseSeeder::run()` convertido em **no-op** deliberado, documentado (SPEC GRAF-COR-R1 / R1).
2. Preservação **integral** dos 16 seeders legados em `database/seeders/` (nenhum arquivo removido, nenhuma credencial alterada).
3. Ausência de **qualquer** gatilho (flag, opção, parâmetro ou fallback) capaz de reativar a cadeia legada por este caminho.
4. Cobertura de teste automatizada da neutralização, da integridade das tabelas críticas e da independência do fluxo oficial.
5. Validação em banco descartável e isolado, com evidência antes × depois.

### 1.4 Fora do escopo (não feito, por decisão)

| Item | Situação |
|---|---|
| Remover/excluir os 16 seeders legados | **Não executado** — decisão de preservação (auditoria `O-4`/opção A). Permanecem invocáveis apenas de forma explícita (`db:seed --class=...`) |
| Mover legados para `database/seeders/legacy/` | **Não executado** — mudaria caminho/namespace; fora do escopo mínimo do R1 |
| Alterar `CoreProvisionSeeder`, `ProvisionCoreCommand` ou `CoreContractStructureTest` (demais casos) | **Não executado** — o fluxo oficial foi validado como está |
| Expor `db:seed --class=DatabaseSeeder --force` com dados | **Não executado** — qualquer reativação exigiria alteração de código e revisão |
| Commit / push | **Não executado** — entrega aguarda QA e aprovação (§7.3) |

## 2. Alterações realizadas

### 2.1 Arquivos tocados nesta correção

| # | Arquivo | Tipo | Linhas | O que mudou |
|---|---|---|---|---|
| 1 | `backend/database/seeders/DatabaseSeeder.php` | corrigido | 47 | `run()` deixa de chamar os 16 seeders legados e passa a ser no-op documentado |
| 2 | `backend/tests/Unit/CoreContractStructureTest.php` | teste adaptado | 367 | `test_core_seeders_exist_and_keep_dependency_order` → `test_root_seeder_is_neutralized_and_official_core_chain_keeps_dependency_order` (trava a neutralização **e** a cadeia oficial) |
| 3 | `backend/tests/Feature/DatabaseSeederNeutralizationTest.php` | teste novo | 226 | 5 casos de neutralização/integridade/independência em banco isolado |

Nenhum outro arquivo foi criado ou alterado por esta rodada. As demais modificações que aparecem no `git status` (M4.1: `ClientService`, `CoreModuleSeeder`, `frontend/...`, demandas comerciais) são **pré-existentes** e não foram tocadas.

### 2.2 O diff da neutralização (núcleo da entrega)

```diff
 class DatabaseSeeder extends Seeder
 {
+    /**
+     * No-op deliberado: nenhum seeder é executado por este caminho.
+     *
+     * Não reintroduza chamadas a seeders nem operações de escrita aqui —
+     * ver o docblock da classe e a SPEC GRAF-COR-R1.
+     */
     public function run(): void
     {
-        $this->call([
-            PlanSeeder::class,
-            CompanySeeder::class,
-            ModuleSeeder::class,
-            ModuleFunctionalitySeeder::class,
-            GroupSeeder::class,
-            UserSeeder::class,
-            UserCompanyAccessSeeder::class,
-            GroupModulePermissionSeeder::class,
-            GroupTemplateSeeder::class,
-            RoleSeeder::class,
-            AvailableServicesSeeder::class,
-            MasterCompanySeeder::class,
-            ModuleFixSeeder::class,
-            GroupModulePermissionFixSeeder::class,
-            ClientSegmentSeeder::class,
-            ServiceSeeder::class,
-        ]);
+        // Intencionalmente vazio: `db:seed` e `migrate --seed` não devem escrever nada.
     }
 }
```

O docblock da classe (não reproduzido integralmente aqui) registra: a razão da neutralização, os 3 `DELETE FROM` que o legado executava, o risco R1, o fluxo oficial `gpros:provision-core` e a orientação de **não reintroduzir** `$this->call(...)`.

### 2.3 Decisões de projeto

| Decisão | Justificativa |
|---|---|
| **Manter a classe** `DatabaseSeeder` (não deletar, não renomear) | O Laravel 11 a resolve como alvo padrão de `db:seed` e de `migrate --seed`. Remover a classe trocaria "no-op seguro" por erro de resolução do comando |
| **No-op puro** (sem `insert`, sem log, sem comando) | Garante "zero escrita" verificável por listener de query (teste 5.2) e não cria dependência nova |
| **Sem flag/opção/fallback** para reativar a cadeia legada | Elimina a superfície de reintrodução acidental (R1). Reativar exige alteração de código + revisão |
| **16 legados preservados no lugar** | Mantém rastreabilidade da auditoria (`O-4`) e permite execução deliberada e pontual via `--class` |
| **Asserção estrutural sobre o arquivo-fonte** | Trava a neutralização mesmo que o fluxo de seeding real passe a ser outro (a checagem é sobre referências `::class` e `$this->call(`; menções em docblock/teste não mascaram a regra) |

### 2.4 Estado do diretório de seeders (evidência de preservação)

`database/seeders/` contém **20 arquivos**: 16 legados (intactos) + `DatabaseSeeder` (neutralizado) + `CoreModuleSeeder` + `CoreAvailableServicesSeeder` + `CoreProvisionSeeder` (cadeia oficial, inalterada).

```text
AvailableServicesSeeder.php            GroupModulePermissionFixSeeder.php
ClientSegmentSeeder.php                GroupModulePermissionSeeder.php
CompanySeeder.php                      GroupSeeder.php
CoreAvailableServicesSeeder.php        MasterCompanySeeder.php
CoreModuleSeeder.php                   ModuleFixSeeder.php
CoreProvisionSeeder.php                ModuleFunctionalitySeeder.php
DatabaseSeeder.php                     ModuleSeeder.php
GroupTemplateSeeder.php                PlanSeeder.php
RoleSeeder.php                         ServiceSeeder.php
UserCompanyAccessSeeder.php            UserSeeder.php
```

## 3. Evidências de validação

### 3.1 Ambiente isolado e descartável

| Item | Valor |
|---|---|
| Banco | `gpros_sanit_mysql` (imagem `mysql:8.0`, **healthy**), rede `gpros_sanit_network` (`internal=true`), database `gpros_sanit`, **sem porta publicada** |
| Runner | `docker run --rm` efêmero, imagem `gpros-grafica-runtime:local` — nenhum container persistente criado |
| Credenciais | `--env-file` gerado **fora do repositório** (`/tmp/...`, modo `0600`), removido ao final; nenhum segredo em linha de comando nem versionado |
| Montagens | `backend/ → /var/www/html` e `frontend/ → /var/www/frontend:ro` (obrigatória: `CoreContractStructureTest` lê `../frontend/...`; sem ela o teste falha por **artefato de ambiente**, não por regressão) |
| Ambiente Laravel | `APP_ENV=testing` (valor permitido por `ProvisionCoreCommand::ALLOWED_ENVIRONMENTS`) |

Proteções respeitadas: nenhuma execução ocorreu contra o banco persistente do Compose (o container `gpros_grafica_backend` roda código desatualizado de `/tmp/m34/backend` e **não foi usado**); `interno_web`/`interno_db` intocados; nenhum volume, rede ou conta nova criada.

Comando-base do runner (varia apenas suite/filtro entre execuções):

```bash
docker run --rm --network gpros_sanit_network \
  --env-file /tmp/<fora-do-repo>/runner.env -e APP_ENV=testing \
  -v <repo>/backend:/var/www/html \
  -v <repo>/frontend:/var/www/frontend:ro \
  -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit --colors=never
```

### 3.2 Verificações estáticas

| Verificação | Método | Resultado |
|---|---|---|
| Sintaxe PHP dos 3 arquivos | `php -l` | `No syntax errors detected` (3/3) |
| Seeder raiz não invoca seeder algum | `preg_match_all('/([A-Za-z_][A-Za-z0-9_]*)::class/')` sobre o corpo de `run()` + ausência de `$this->call(` | **0 referências** |
| 16 legados preservados | `assertFileExists` (16×) + `ls` do diretório | **✓** (20 arquivos) |
| Seeder raiz **não** referencia `CoreProvisionSeeder::class` | varredura de `use ...\CoreProvisionSeeder` / `CoreProvisionSeeder::class` | **ausente** (provisionamento é independente) |
| Seeder raiz **documenta** o fluxo oficial | asserção textual de `gpros:provision-core` no docblock | **✓** |

### 3.3 Execuções reais (runner efêmero, banco descartável `gpros_sanit`)

| # | Comando | Saída literal (trecho) | Exit | Snapshot das tabelas críticas |
|---|---|---|---|---|
| 1 | `php artisan db:seed --no-interaction` | `INFO  Seeding database.` — **única** linha; nenhum seeder legado nomeado | **0** | **idêntico** ao de antes |
| 2 | `php artisan migrate --seed --no-interaction` | `INFO  Nothing to migrate.` + `INFO  Seeding database.` | **0** | **idêntico** ao de antes |
| 3 | `php artisan gpros:provision-core` | cadeia idempotente; resumo `Módulos ativos: 23`, `Permissões do grupo: 18`, `Senha: preservada` | **0** | enriquece sem apagar (ver §4.3) |
| 4 | `php vendor/bin/phpunit tests/Unit` | `OK (18 tests, 252 assertions)` | **0** | idêntico |
| 5 | `php vendor/bin/phpunit tests/Feature` | `OK (80 tests, 502 assertions)` | **0** | idêntico |
| 6 | `php vendor/bin/phpunit --filter CoreContractStructureTest` | `OK (8 tests, 226 assertions)` | **0** | idêntico |
| 7 | `php vendor/bin/phpunit --filter DatabaseSeederNeutralizationTest` | `OK (5 tests, 64 assertions)` | **0** | idêntico |

Saída real do runner (recorte — antes do `db:seed`, depois do `db:seed` e depois do `migrate --seed`):

```text
--- SNAPSHOT ---
connection=mysql database=gpros_sanit environment=testing
modules                      count=23   md5=8ab5ac92ab1e2701fbd39544e32616ad
group_module_permissions     count=18   md5=2252b5fb94b5fbe707a66c37fae8852f
user_company_access          count=1    md5=ca061b557631a4fe26786f970416feb2
companies                    count=1    md5=0230ce01fc90a538b72ec71811a7f336
users                        count=1    md5=cb41f5b03e793bc251d9552c4d93d1e4
plans                        count=2    md5=02e98ef1b6df2d72eba60fb5feea2116
available_services           count=1    md5=4dbe90d5e3e92e72451babf4b8c80ece
group_templates              count=3    md5=cd03ec23e24023ab7254181a2cc56d25
group_template_permissions   count=28   md5=9d2e8fb3119a75d473c4385f8657961a
GLOBAL_DIGEST=204f0e41ff96084c469bec1460e797f4
=== DB:SEED ===
   INFO  Seeding database.
DBSEED_EXIT=0
=== SNAPSHOT APOS DB:SEED ===
GLOBAL_DIGEST=204f0e41ff96084c469bec1460e797f4
=== MIGRATE --SEED ===
   INFO  Nothing to migrate.
   INFO  Seeding database.
MIGRATESEED_EXIT=0
=== SNAPSHOT APOS MIGRATE --SEED ===
GLOBAL_DIGEST=204f0e41ff96084c469bec1460e797f4
```

O mesmo `GLOBAL_DIGEST=204f0e41ff96084c469bec1460e797f4` também é o valor do snapshot **após a suíte completa** (`before.txt` ≡ `after.txt` ≡ `after-suite.txt`): `db:seed`, `migrate --seed` e as 98 execuções de teste não alteraram nem contagem nem conteúdo das 9 tabelas monitoradas.

## 4. Integridade das tabelas críticas (antes × depois) e regressão

### 4.1 Tabelas críticas exigidas pelo §3 da SPEC

| Tabela | Antes | Depois de `db:seed` | Depois de `migrate --seed` | Depois da suíte |
|---|---|---|---|---|
| `modules` | 23 · `8ab5ac92ab1e` | 23 · `8ab5ac92ab1e` | 23 · `8ab5ac92ab1e` | 23 · `8ab5ac92ab1e` |
| `group_module_permissions` | 18 · `2252b5fb94b5` | 18 · `2252b5fb94b5` | 18 · `2252b5fb94b5` | 18 · `2252b5fb94b5` |
| `user_company_access` | 1 · `ca061b557631` | 1 · `ca061b557631` | 1 · `ca061b557631` | 1 · `ca061b557631` |

### 4.2 O que o caminho legado teria feito (contraprova)

Com o seeder raiz **anterior**, os mesmos comandos executariam `DELETE FROM modules`, `DELETE FROM group_module_permissions` e `DELETE FROM user_company_access` e reinseririam os 16 seeders — resultado observável: `modules` voltaria a conter `financeiro`/`analytics` (fora do escopo do núcleo) e as permissões/vínculos personalizados seriam perdidos. O snapshot idêntico acima é exatamente a **negação** desse efeito.

### 4.3 Efeito do fluxo oficial (para contraste)

`gpros:provision-core` alterou **apenas o conteúdo** de `plans`, `available_services` e `group_template_permissions` (`md5` mudou, **contagens idênticas**: 2/1/28), mantendo `modules=23`, `group_module_permissions=18` e `user_company_access=1`. Ou seja: o fluxo oficial **enriquece/atualiza por chave natural** (idempotente, `updateOrCreate`), sem apagar permissões — comportamento oposto ao do caminho legado neutralizado.

### 4.4 Regressão da suíte

| Suite | Antes desta correção | Depois desta correção |
|---|---|---|
| `tests/Unit` | 18 testes (nenhum cobria a neutralização) | **18/18 OK — 252 asserções** (1 caso **reescrito**, contagem inalterada) |
| `tests/Feature` | 75 testes | **80/80 OK — 502 asserções** (+5 = o arquivo novo) |

Referência: `HEAD` `06ed875` tem 18 testes de Unit e 67 de Feature; as alterações **pré-existentes** do M4.1 (não desta entrega) acrescentam 8 testes de Feature, chegando aos 75 do estado atual, e esta correção acrescenta 5 (feature) mantendo o Unit em 18.

Nenhum teste existente foi removido ou enfraquecido; o único caso adaptado (`CoreContractStructureTest`) ganhou asserção **mais restritiva** (neutralização + preservação dos 16 legados + ordem da cadeia oficial).

## 5. Cobertura de teste entregue

### 5.1 `backend/tests/Feature/DatabaseSeederNeutralizationTest.php` (novo — 5 casos)

| Caso | O que prova |
|---|---|
| `test_root_seeder_declares_no_seeder_invocation` | `DatabaseSeeder.php` não contém **nenhuma** referência `*::class` de seeder, nem `$this->call(`, nem `Seeder::class`; e os **16 legados continuam em disco** |
| `test_root_seeder_run_executes_no_query` | `DatabaseSeeder::run()` executado sob `DB::listen()` produz **0 queries** (prova de runtime do "no-op", não apenas leitura estática) |
| `test_default_seed_command_succeeds_without_touching_critical_tables` | `php artisan db:seed` (fluxo padrão, sem `--class`) conclui com exit 0 e **não altera** `modules`, `group_module_permissions` nem `user_company_access` (contagem + `md5` do conteúdo antes/depois) |
| `test_migrate_with_seed_succeeds_without_touching_critical_tables` | `php artisan migrate --seed` mantém o mesmo resultado — cobre o caminho `--seed` |
| `test_official_provisioning_command_remains_functional_and_independent` | `gpros:provision-core` segue funcional (empresa/grupo/admin/módulos/permissões), o seeder raiz **não** referencia `CoreProvisionSeeder::class` e **documenta** `gpros:provision-core`; a credencial gerada é gravada **fora do repositório** |

Infra do teste: `DatabaseTransactions` (todo estado revertido), guarda de isolamento em `setUp()` (`markTestSkipped` se o banco for `gpros`/`laravel`, impedindo impactar o banco persistente do Compose), `criticalSnapshots()` (contagem + `md5` das 9 tabelas) e `temporaryFile()`/`tearDown()` (remoção de arquivos temporários criados pelo provisionamento).

### 5.2 `backend/tests/Unit/CoreContractStructureTest.php` (adaptado — 1 caso)

`test_root_seeder_is_neutralized_and_official_core_chain_keeps_dependency_order` trava, sem banco:

1. neutralização do seeder raiz (referências, `$this->call(`, `Seeder::class`);
2. os 16 legados existem em `database/seeders/` e nenhum é referenciado pelo seeder raiz;
3. a **cadeia oficial** em `CoreProvisionSeeder` mantém a ordem de dependência `PlanSeeder → CoreModuleSeeder → CoreAvailableServicesSeeder → GroupTemplateSeeder`, com cada arquivo existente;
4. os seeders legados permanecem **intactos**: a asserção exige que `CompanySeeder` ainda contenha `['id' => 1]`, `GroupSeeder` ainda contenha `'name' => 'Admin'` e `UserCompanyAccessSeeder` ainda contenha `'user_id' => 1`, `'company_id' => 1` e `'is_default' => 1` — nada foi "limpo" nos legados para fazer o teste passar.

### 5.3 Como reproduzir (ambiente isolado)

```bash
# 1) banco descartável: gpros_sanit_mysql (mysql:8.0) na rede interna gpros_sanit_network
# 2) runner efêmero com backend + frontend montados
docker run --rm --network gpros_sanit_network \
  --env-file /tmp/<fora-do-repo>/runner.env -e APP_ENV=testing \
  -v <repo>/backend:/var/www/html -v <repo>/frontend:/var/www/frontend:ro \
  -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit --filter DatabaseSeederNeutralizationTest
```

## 6. Riscos residuais, limites e pendências

### 6.1 Riscos residuais (assumidos e documentados)

| Risco | Grau | Mitigação / observação |
|---|---|---|
| Os 16 legados continuam **executáveis** por `db:seed --class=<Legado>` | Baixo | Decisão de preservação (auditoria `O-4`): exigem comando **explícito e nominal**; o seeder raiz não expõe flag/opção/fallback |
| Reativação da cadeia legada por alteração futura do `DatabaseSeeder` | Baixo | Dois testes (Unit + Feature) quebram imediatamente se um `*::class`/`$this->call(` reaparecer |
| `GroupTemplateSeeder` (legado) é **reaproveitado** pelo fluxo oficial `CoreProvisionSeeder` | Baixo | Registrado para transparência: o `delete()` dele é **escopado** (`where('group_template_id', $template->id)`), não é `DELETE FROM` global. Fora do escopo do R1 — nenhum ajuste feito |
| Reintrodução de herança por migrations legadas | Não coberto por esta SPEC | `database/migrations` segue congelado (`CoreMigrationPaths`), conforme SPEC M3.2 |

### 6.2 Limites da validação

1. A prova de runtime foi feita **em banco descartável isolado** (`gpros_sanit`, rede `internal`, sem porta publicada). Em ambiente não isolado o `DatabaseSeederNeutralizationTest` se auto-ignora (`markTestSkipped`) — nesse caso, apenas a checagem estática (`tests/Unit`) permanece ativa.
2. O container `gpros_grafica_backend` do Compose **não foi usado** para validar esta correção (monta código antigo de `/tmp/m34/backend`). O QA deve reproduzir pelo runner/ambiente que monta o `backend/` do repositório.
3. `backend/.phpunit.result.cache` (arquivo **gitignored**, artefato local herdado de execuções anteriores) contém entradas de defeito que **não se reproduzem** no runner isolado — inclusive de testes que hoje passam. **Não deve ser usado como evidência**; recomenda-se removê-lo localmente antes de conferir resultados.
4. O banco `gpros_sanit` permanece de pé com o resultado do provisionamento idempotente (23 módulos / 18 permissões / 1 vínculo). As mudanças de conteúdo em `plans`, `available_services` e `group_template_permissions` são do fluxo **oficial**, não da neutralização (§4.3).

### 6.3 Pendências / observações para o QA

| # | Item |
|---|---|
| 1 | **SPEC GRAF-COR-R1 não versionada** no repositório → conferir o mapeamento de seções do §0.2 antes de aprovar |
| 2 | Entrega **não commitada** (nenhum `git add`/`commit`/`push` foi executado) |
| 3 | Nenhuma migration criada ou alterada; `database/migrations-core` intocado |
| 4 | Nenhum container persistente, rede, volume ou credencial nova no repositório; `--env-file` temporário removido ao final |
| 5 | Itens pré-existentes do M4.1 (demandas comerciais, `ClientService`, frontend) **não** foram tocados e não fazem parte desta entrega |

## 7. Conclusão, critérios atendidos e solicitação de QA

### 7.1 Resultado

**R1 neutralizado.** `php artisan db:seed` e `php artisan migrate --seed` deixaram de ser um atalho de reintrodução de herança: o seeder raiz é um no-op documentado, os 16 seeders legados seguem preservados em disco, e o provisionamento oficial (`gpros:provision-core`) permanece funcional e **independente** do seeder raiz. As tabelas críticas (`modules`, `group_module_permissions`, `user_company_access`) permanecem **bit a bit idênticas** antes e depois dos comandos de seeding e das 98 execuções da suíte (`GLOBAL_DIGEST=204f0e41ff96084c469bec1460e797f4`).

### 7.2 Critérios de aceite × evidência

| # | Critério (SPEC GRAF-COR-R1) | Evidência | Situação |
|---|---|---|---|
| 1 | Seeder raiz não executa os 16 legados | §2.2 (diff) · §3.2 (0 referências) · §5.1 (5 casos) | **Atendido** |
| 2 | `db:seed` conclui com sucesso sem escrever | §3.3 #1 (exit 0, `INFO Seeding database.`) · §4.1 | **Atendido** |
| 3 | `migrate --seed` idem | §3.3 #2 (exit 0) · §4.1 | **Atendido** |
| 4 | 16 seeders legados preservados | §2.4 (20 arquivos) · asserções `assertFileExists` | **Atendido** |
| 5 | Nenhuma permissão/vínculo perdido | §4.1 (contagens + `md5` idênticos) | **Atendido** |
| 6 | `gpros:provision-core` segue funcional e independente | §3.3 #3 (exit 0, 23 módulos / 18 permissões) · §5.1 | **Atendido** |
| 7 | Cobertura de teste automatizada | §5.1 (5 casos novos) + §5.2 (1 caso adaptado) | **Atendido** |
| 8 | Sem regressão | §4.4 (`tests/Unit` 18/18 · `tests/Feature` 80/80) | **Atendido** |
| 9 | Nenhum resíduo no repositório/ambiente | §6.3 #3/#4 (4 containers antes = 4 depois; sem segredo versionado) | **Atendido** |
| 10 | Relatório de entrega | este arquivo | **Atendido** |
| 11 | Commit/push | — | **Não executado** (§7.3) |

### 7.3 STOP — solicitação de QA e aprovação

**Entrega concluída e paralisada aqui.** Nenhum commit, push, deployment, migration ou comando em banco persistente foi executado, e nada mais será alterado até a manifestação do QA e do Gerente.

Para conferir (nenhum dos itens exige acesso a segredo):

```bash
cd <repo>
git status --short          # 3 arquivos desta entrega + pré-existentes do M4.1
git --no-pager diff -- backend/database/seeders/DatabaseSeeder.php
# runner isolado (com backend + frontend montados) — ver §5.3
```

| Arquivo desta entrega | Situação |
|---|---|
| `backend/database/seeders/DatabaseSeeder.php` | modificado (neutralizado) |
| `backend/tests/Unit/CoreContractStructureTest.php` | modificado (caso adaptado) |
| `backend/tests/Feature/DatabaseSeederNeutralizationTest.php` | novo |
| `docs/reports/GRAF-COR-R1-relatorio-entrega.md` | novo (este relatório) |

**Mensagem de commit sugerida** (para uso após a aprovação — **não executada**):

```text
fix(seeders): neutraliza DatabaseSeeder do GPROS Grafica (GRAF-COR-R1 / R1)

- DatabaseSeeder::run() passa a ser no-op documentado: db:seed e migrate --seed
  deixam de executar os 16 seeders legados (DELETE FROM modules,
  group_module_permissions e user_company_access; modulos financeiro/analytics).
- 16 seeders legados preservados em database/seeders/ (nenhuma remocao);
  executaveis apenas de forma explicita via db:seed --class=...
- Provisionamento oficial (gpros:provision-core) permanece funcional e
  independente do seeder raiz.
- Testes: novo tests/Feature/DatabaseSeederNeutralizationTest (5 casos) e
  tests/Unit/CoreContractStructureTest adaptado (neutralizacao + ordem da
  cadeia oficial). Suite: 18/18 Unit + 80/80 Feature.
```

**Condição de aceite final:** aprovação do QA e do Gerente sobre este relatório (§0.2 incluso, por causa da SPEC não versionada). Sem essa manifestação, a entrega permanece parada.




