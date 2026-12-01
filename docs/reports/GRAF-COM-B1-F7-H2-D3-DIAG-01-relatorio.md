# GRAF-COM-B1-F7-H2-D3-DIAG-01 — Diagnóstico de provisionamento de novas instalações

| Campo | Valor |
| --- | --- |
| **SPEC** | `GRAF-COM-B1-F7-H2-D3-DIAG-01` |
| **Natureza** | **Diagnóstico arquitetural — SOMENTE LEITURA** |
| **Revisão** | **R0** (primeira emissão, 16-nov-2026) |
| **Fase de origem** | `GRAF-COM-B1-F7-H2`, correção `FIX-01` (H2-P02/A1) e validação `P10-VAL` **aprovada** |
| **Objetivo** | Definir processo **seguro, idempotente e reproduzível** de provisionamento de instalações novas do GPROS Gráfica, **inclusive produção**, cobrindo estrutura, dados administrativos e multiempresa |
| **Veredito** | 🟥 **STOP contratual** — a recomendação está pronta (§6), mas **não pode ser implementada** sem **9 decisões gerenciais** (§9), sendo **3 bloqueantes de contrato** (`DG-01` produção × dev, `DG-02` ator inicial `superadmin`, `DG-03` invariantes dos seeders) |
| **Código de produto alterado** | **Nenhum** |
| **Migrations / seeders / comandos criados** | **Nenhum** |
| **Execuções destrutivas** | **Nenhuma** (sem `migrate`, sem `provision-core`, sem `db:seed`, sem escrita em banco) |
| **Commit / push / deploy / build** | **Nenhum** |
| **B2 / F7 integrada** | **Não iniciados** |

---

## §0.1 Por que esta fase existe

O `FIX-01` (H2-P02/A1) eliminou o **abort** de `php artisan migrate` em base vazia: a migration **M-A**
passou a **criar a raiz `commercial`** quando o catálogo está vazio e as **testemunhas**
(`dashboard`, `adm`, `cpanel`) estão ausentes
(`backend/database/migrations-core/2026_11_04_120000_provision_commercial_cost_scopes_navigation.php:111-194`,
`resolveParentModule`, com anomalia `parent_module_bootstrapped` em `:193-194`).
O `P10-VAL` **provou** o fluxo real: `migrate` em base vazia conclui `108/108` migrations, `EXIT=0`,
e a segunda execução é inofensiva (`docs/reports/GRAF-COM-B1-F7-H2-P10-VAL-relatorio.md:316-332`).

O que **não** foi respondido — e é o objeto desta D3 — é a pergunta seguinte, que o próprio `P10`
deixou escrita como limite: **“uma base limpa não é uma base operável”**
(`GRAF-COM-B1-F7-H2-P10-VAL-relatorio.md:259-262` e `:364-366`).
Este documento mede **o que falta** entre “`migrate` terminou sem erro” e “a instalação abre,
autentica e opera” — e mostra que, **hoje, esse caminho não existe para produção**.

---

## §1 Objetivo, perguntas e método

### §1.1 Perguntas que o diagnóstico responde

| # | Pergunta | Seção |
| --- | --- | --- |
| Q1 | Quais são as **camadas** reais de provisionamento e quem escreve cada uma? | §2.1–§2.4 |
| Q2 | O que exatamente `migrate` produz — e o que **só** o seeder produz? | §2.5 |
| Q3 | Quais **pré-requisitos** tornam a instalação operável (e o que quebra sem eles)? | §2.6 |
| Q4 | Existe caminho **suportado** de provisionamento em **produção**? | §2.7 |
| Q5 | Quais **defeitos e riscos** existem no caminho atual? | §3 |
| Q6 | Quais **contradições contratuais** precisam de errata? | §4 |
| Q7 | Qual é o processo **seguro e reproduzível** recomendado? | §6 |
| Q8 | O que precisa mudar, como testar e o que **só o Gerente** pode decidir? | §7–§9 |

### §1.2 Ferramentas usadas (AGENTS.md — CodeGraph primeiro)

| Ferramenta | Uso |
| --- | --- |
| `mcp__codegraph.codegraph_explore` | **Primeira ação de descoberta.** Consulta `"ProvisionCoreCommand CoreProvisionSeeder CoreModuleSeeder GroupTemplateSeeder PlanSeeder provisionamento nucleo SaaS"` → **48 símbolos / 6 arquivos**, com o código-fonte **relido do disco nesta chamada** (não cache) e *blast radius* de `Plan` (13 chamadores) e `CoreMigrationPaths::core` (7 chamadores). Sem necessidade de `codegraph sync` |
| `read_files` / `grep` / `sed` / `wc` / `git status` | Complemento para linhas exatas que o índice não detalha (docblocks de contrato, contadores, comentários de migration) |

**Contingência:** não houve — a ferramenta MCP respondeu na primeira chamada.

### §1.3 Universo inspecionado (leitura, sem execução)

| Arquivo | Linhas citadas | Para quê |
| --- | --- | --- |
| `backend/app/Console/Commands/ProvisionCoreCommand.php` | `:30`, `:32-39`, `:45-53`, `:58-60`, `:62-73`, `:75-92`, `:99-110` | comando oficial, *gate* de ambiente, credenciais |
| `backend/database/seeders/CoreProvisionSeeder.php` | `:44`, `:67-78`, `:80-95`, `:97-125`, `:127-155`, `:157-195`, `:197-212`, `:214-224`, `:226-257` | dados de tenant + concessões |
| `backend/database/seeders/CoreModuleSeeder.php` | `:24-36`, `:45-157`, `:168-210`, `:210-260` | catálogo de módulos (22 slugs) |
| `backend/database/seeders/GroupTemplateSeeder.php` | `:13-27`, `:30-38`, `:44-58` | templates de perfil |
| `backend/database/seeders/PlanSeeder.php` | `:12-43` | planos (`updateOrInsert`, sobrescreve) |
| `backend/database/seeders/DatabaseSeeder.php` | classe inteira | `db:seed` **neutralizado** |
| `backend/database/migrations-core/` | **108** arquivos `*.php` | estrutura versionada |
| `…/2026_11_04_120000_provision_commercial_cost_scopes_navigation.php` | `:111-207` | **M-A** (raiz + 2 escopos) |
| `…/2026_11_04_120100_provision_commercial_cost_rules_permissions.php` | `:81-83`, `:104-111`, `:133-160`, `:163-200` | **M-B** (camadas 2 e 3) |
| `…/2026_11_11_120100_provision_commercial_pricing_policies_permission.php` | `:80-82`, `:101-108`, `:142-145`, `:158-198` | **M-C** (escopo de precificação) |
| `…/2026_10_20_140400_provision_commercial_catalog_navigation.php` | `:31-34` | *no-op* em base vazia |
| `backend/app/Modules/Cpanel/Controllers/CompanyController.php` | `:137-314` | **criação de tenant** (multiempresa) |
| `backend/app/Modules/Permissions/Services/PermissionService.php` | `:546-585`, `:587-624` | `hasPermission` e clonagem de templates |
| `backend/app/Http/Middleware/EnsureModulePermission.php` | `:60-83`, `:85-102` | exigência de concessão **por empresa** |
| `backend/app/Http/Middleware/EnsureSuperAdmin.php` | `:15` | papel `superadmin` |
| `backend/app/Modules/Cpanel/Routes/api.php` | `:12` | `superadmin` no middleware do Cpainel |
| `…/2026_04_22_160000_create_companies_table.php` | `:14` | `uq_companies_cnpj` |
| `…/2026_05_06_140100_create_group_templates_tables.php` | `:20-30` | `uq_template_module`, **sem** `deleted_at` |
| `infrastructure/tests/run-suites.sh` | `:376-389`, `:458-470` | sequência oficial de CI |
| `infrastructure/dev/README.md` | `:124-141` | bootstrap documentado do dev |
| `docs/m3_2_nucleo_saas_operacional.md` | `:1-30` | contrato de origem do provisionamento |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` | `:2232-2244` | §9.6 — **mecanismo R-1** |
| `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` | `:272`, `:358`, `:391`, `:491` | premissas de produção assumidas no contrato |
| `docs/reports/GRAF-COM-B1-F3-SC-runbook-operacional.md` | `:452-478` | runbook de M-A/M-B (desatualizado p/ `FIX-01`) |
| `docs/reports/GRAF-COM-B1-F7-H2-P10-VAL-relatorio.md` | `:235-263`, `:316-332`, `:372-382` | prova do `FIX-01` e pendências `P-01…P-06` |

### §1.4 Limites declarados

- **Nenhum banco foi consultado** (nem `dev`, nem testes, nem descartável): todas as conclusões vêm de **código e documentação**. Onde seria necessário medir estado real, o texto diz **o que medir** (§6.8).
- **Nenhum comando de provisionamento foi executado** — inclusive `gpros:provision-core`, proibido fora de `local/development/testing` (`ProvisionCoreCommand.php:30`, `:45-53`).
- O laudo vale para **MySQL 8.0.46 / PHP 8.3.33 / Laravel 11.51.0** (plataforma do `P10`, `:356-357`).
- **Não** se pronunciou sobre preço, plano comercial, SLA, tamanho de infraestrutura ou topologia de deploy — fora do escopo técnico desta D3.

---

## §2 Diagnóstico

### §2.1 Os três degraus reais (definição que o repositório já pratica)

| Degrau | Conteúdo | Quem escreve hoje | Ambiente | Reversível? |
| --- | --- | --- | --- | --- |
| **G-1 Estrutura** | schema versionado (`migrations-core`) + catálogo mínimo que as próprias migrations criam (`productive`, `commercial` raiz, 3 escopos de configuração) | `php artisan migrate --force` (`infrastructure/tests/run-suites.sh:376-380`) | **qualquer**, inclusive produção | sim por `migrate:rollback`, **exceto** os `down()` vazios de M-A/M-B/M-C |
| **G-2 Administração global** | `plans`, catálogo de módulos (22 slugs), `available_services`, `group_templates` + `group_template_permissions` | seeders chamados por `CoreProvisionSeeder::run()` (`:80-95`) | **apenas** `local/development/testing` (`ProvisionCoreCommand.php:30`) | **não** (§3, D-03/D-06) |
| **G-3 Dados de cliente** | `companies`, `groups`, `users`, `user_company_access`, `group_module_permissions`, `company_module_settings`, documentos | `CoreProvisionSeeder` (`:97-257`) em dev; `Cpanel\CompanyController::store` (`:137-314`) por API | dev = comando; tenant novo = API (`superadmin`) | **não** (dados de negócio) |

**Conclusão estrutural:** o repositório separa os três degraus **no código**, mas **não** os separa
**no contrato de execução**: G-2 e G-3 estão **fundidos** em um único comando de desenvolvimento
(`gpros:provision-core`), e o caminho de produção **não os contempla** (§2.7).

### §2.2 Degrau G-1 — o que `migrate` produz (medido no `P10-VAL`)

`php artisan migrate --force` executa **somente** `backend/database/migrations-core`
(política em `app/Support/Migrations/CoreMigrationPaths.php`; o caminho legado `database/migrations`
é **recusado** com mensagem única). Efeito em base vazia:

| Grupo | Origem | Publica menu? |
| --- | --- | --- |
| `productive` + 6 funcionalidades | `2026_10_20_160300`, `170200`, `190500`, `2026_10_21_100600` | sim, quando têm `route` |
| `commercial` (raiz) | **M-A** / `FIX-01` (`resolveParentModule`, `:236-284`) | não (`route = NULL`) |
| `commercial.configurations`, `commercial.cost_rules` | **M-A** | não |
| `commercial.pricing_policies` | **M-C** | não |

→ **11 módulos**, **0 concessões**, **0 templates**, **0 empresa/usuário/grupo**
(`GRAF-COM-B1-F7-H2-P10-VAL-relatorio.md:237-262`).

Três fatos que precisam ficar explícitos porque contrariam a expectativa natural de homologação:

1. **[FATO] `commercial.customers`, `commercial.catalog` e `commercial.categories` não existem em base migrada.** `2026_10_20_140400_provision_commercial_catalog_navigation.php:31-34` retorna cedo quando o pai `commercial` **não existe** — e na base vazia ele não existia quando ela roda (a M-A é de **novembro**; essa migration é de **outubro**, ou seja, executa **antes**). Como fica **registrada** em `migrations`, **nunca** roda de novo. Logo, esses três escopos vêm **exclusivamente** do `CoreModuleSeeder`.
2. **[FATO] Nenhuma migration cria `dashboard`, `adm`, `users`, `settings`, `cpanel`, `manage-companies` ou `global-settings`** (`grep` pelos slugs nos 108 arquivos de `migrations-core`: nenhuma inserção). São **só seeder**.
3. **[FATO] M-A/M-B/M-C são idempotentes por desenho, mas não reaplicáveis por acidente:** uma vez registradas em `migrations`, não voltam a rodar. Reaplicá-las exige ato deliberado (é o que `CommercialProvisioningTest` faz dentro de `DatabaseTransactions`).

### §2.3 Degrau G-2 + G-3 — o comando oficial, linha a linha

`gpros:provision-core` (`ProvisionCoreCommand.php`) tem **duas** responsabilidades e **um** gate:

```
:30     ALLOWED_ENVIRONMENTS = ['local', 'development', 'testing']
:45-53  if (!app()->environment(ALLOWED_ENVIRONMENTS)) → error + FAILURE
:58-60  senha só é gerada se o usuário NÃO existe ou se --reset-password
:62-73  CoreProvisionSeeder::run()   ← tudo acontece aqui
:75-92  relê company/user/group e grava JSON 0600 FORA do repositório
```

Ordem interna do seeder (`CoreProvisionSeeder.php:80-95`):

| # | Chamada | Escreve |
| --- | --- | --- |
| 1 | `PlanSeeder` | `plans` (2: `essencial`, `enterprise`) |
| 2 | `CoreModuleSeeder` | `modules` (**22** slugs), com **`is_active => true`** em **todos** (`:228`, `:252`) |
| 3 | `CoreAvailableServicesSeeder` | `available_services` (**vazio por decisão de produto**) |
| 4 | `GroupTemplateSeeder` | `group_templates` (2: `admin`, `colaborador`) + `group_template_permissions` — `updateOrCreate` do template **força `is_active => true`** (`:30-38`); as permissões do template são **apagadas e reinseridas** (`:44-58`); o template `admin` recebe **todos** os módulos ativos/permissionáveis **exceto** os 3 do Cpainel |
| 5 | `provisionCompany` (`:97-125`) | empresa por CNPJ; se existir, **sobrescreve** `name`, `plan_id`, `status='active'` e **restaura** se estiver *trashed* |
| 6 | `provisionGroup` (`:127-155`) | grupo `Administrador` + template `admin`, `is_active=true`, **restaura** se *trashed* |
| 7 | `provisionUser` (`:157-195`) | usuário por e-mail: `role='admin'`, `status='active'`, **`must_change_password=false`**; senha só muda com `--reset-password` |
| 8 | `provisionUserCompanyAccess` (`:197-212`) | acesso `admin`/`is_default=true` e **desmarca `is_default` em todas as outras empresas** |
| 9 | `provisionCompanyServices` (`:214-224`) | habilita **todos** os `available_services` ativos para a empresa |
| 10 | `provisionGroupPermissions` (`:226-257`) | **`forceDelete`** das permissões de Cpainel do grupo; depois **`withTrashed()->updateOrCreate(..., ['deleted_at' => null])`** para **todos** os módulos ativos e permissionáveis |

**O que esse desenho garante:** uma instalação de **desenvolvimento** fica operável em um passo, com
senha aleatória fora do repositório, e reexecutar não duplica nada — é o que `CoreSaasBootstrapTest`
prova, inclusive com `snapshot()` de **10 contadores** (`:572-581`).

**O que esse desenho NÃO garante:** nada disso vale para produção — nem o gate, nem as invariantes de
“não sobrescrever”, nem a preservação de concessões revogadas. É o §3.

### §2.4 Degrau G-3 em produção — o caminho que **já existe** para tenant novo

`POST /api/v1/cpanel/companies` (`CompanyController::store`, `:137-314`) é o onboarding
multiempresa **de produção**, e ele é **completo**:

| Passo | Linhas | Observação |
| --- | --- | --- |
| valida plano e serviços contratados | `:151-167` | `422` se serviço inativo/inexistente |
| **exige catálogo de módulos não vazio** | `:169-177` | `422` “Nenhum módulo ativo encontrado…” — **elo com G-2** |
| cria `companies` (`status='active'`) | `:179-202` | dentro de transação |
| **clona os templates ativos** para a empresa | `:204` → `PermissionService::cloneActiveTemplatesToCompany` (`:587-624`) | 1 grupo + N permissões por template |
| garante grupo `Admin`/`Administrador` | `:205-214` | *fallback* quando não há template |
| cria usuário admin com senha temporária | `:216-227` | **`must_change_password = true`** (`:224`) |
| acesso `admin`/`is_default` | `:229-237` | |
| documento principal + secundários | `:239-269` | |
| `company_module_settings` por serviço | `:271-279` | |
| devolve credencial temporária na resposta | `:288-300` | **única** vez em que a senha aparece |
| rollback em qualquer erro | `:301-313` | |

**[FATO decisivo]** Esse caminho **depende de G-2**: sem `group_templates`
(`:589-593` devolve coleção vazia) o *fallback* cria um grupo **sem nenhuma permissão**
(`:207-214`), e `hasPermission` **não tem bypass por papel** — exige linha viva em
`group_module_permissions` **e** `is_active = true` no módulo (`PermissionService.php:546-585`),
e o middleware exige `group_id` + concessão da empresa (`EnsureModulePermission.php:60-83`).
Resultado: **o admin do tenant entra e não vê nada** — nenhum item de menu, nenhuma rota.

### §2.5 Matriz de origem dos 25 slugs do núcleo

| Slug | Nível | `migrate` cria? | Seeder cria? | Seeder **reativa**? | Origem contratual |
| --- | --- | --- | --- | --- | --- |
| `dashboard` | 2 | **não** | sim | **sim** (`:228`) | seeder |
| `commercial` (raiz) | 2 | **sim** (M-A `FIX-01`) | sim | **sim** | M-A **e** seeder |
| `commercial.customers` | 3 | **não** (140400 é *no-op*) | sim | **sim** | seeder |
| `commercial.catalog` | 3 | **não** (idem) | sim | **sim** | seeder |
| `commercial.categories` | 3 | **não** (idem) | sim (`route=NULL`) | **sim** | seeder |
| `commercial.configurations` | 3 | **sim** (M-A) | não | **não** | **migration (R-1)** |
| `commercial.cost_rules` | 3 | **sim** (M-A) | não | **não** | **migration (R-1)** |
| `commercial.pricing_policies` | 3 | **sim** (M-C) | não | **não** | **migration (R-1)** |
| `productive` (raiz) | 2 | **sim** (160300) | sim | **sim** | migration + seeder |
| `productive.technical_sheets` | 3 | **sim** (100600) | sim | **sim** | migration + seeder |
| `productive.materials` | 3 | **sim** (160300) | sim | **sim** | migration + seeder |
| `productive.material_categories` | 3 | **sim** (160300) | sim | **sim** | migration + seeder |
| `productive.resources` | 3 | **sim** (170200) | sim | **sim** | migration + seeder |
| `productive.processes` | 3 | **sim** (190500) | sim | **sim** | migration + seeder |
| `productive.operations` | 3 | **sim** (190500) | sim | **sim** | migration + seeder |
| `adm` | 1 | **não** | sim | **sim** | seeder |
| `users` / `users.cadastro` / `users.perfis` | 2 / 3 / 3 | **não** | sim | **sim** | seeder |
| `settings` / `settings.empresa` / `settings.cnpjs` | 2 / 3 / 3 | **não** | sim | **sim** | seeder |
| `cpanel` / `manage-companies` / `global-settings` | 1 / 2 / 2 | **não** | sim | **sim** | seeder (nunca concedidos a tenant) |

**Leitura:** dos **25** slugs, **11** nascem por `migrate` e **22** nascem por seeder, com
**sobreposição em 8**. Ou seja: **o catálogo tem duas fontes de verdade**, e a diferença entre elas
(**14 slugs**) é exatamente o que separa “base migrada” de “base operável”.

### §2.6 Cadeia de dependência até a instalação operar

```
migrate  →  [G-1] 11 módulos + schema completo
              │
              ├── AUSENTES: dashboard, adm, users, settings, cpanel... e
              │             commercial.customers/catalog/categories
              │
provision-core  →  [G-2] planos + 22 módulos + templates + serviços
              →  [G-3] empresa + grupo + usuário + concessões
              │
              └── 1) superadmin: NÃO existe caminho.
                  2) tenant novo: existe (Cpanel), mas exige G-2 completo.
                  3) planos: só essencial/enterprise (PlanSeeder:14,22)
```

| Pré-requisito | Onde é criado | Se faltar |
| --- | --- | --- |
| `plans` | `PlanSeeder` | `POST /cpanel/companies` → `findOrFail` (`:151`) → falha |
| `modules` (22+) | `CoreModuleSeeder` | `POST /cpanel/companies` → `422` (`:173-177`) |
| `group_templates` + permissões | `GroupTemplateSeeder` | tenant nasce **sem menu** (§2.4) |
| `available_services` | `CoreAvailableServicesSeeder` (**vazio**) | `company_module_settings` vazio — decisão de produto, sem impacto de acesso |
| usuário `role = superadmin` | **NÃO EXISTE** | Cpainel inacessível (`EnsureSuperAdmin.php:15`, `Routes/api.php:12`) |
| empresa + grupo + concessões | `provision-core` (dev) / Cpanel (produção) | ninguém autentica |

### §2.7 O achado central — **não existe caminho suportado de provisionamento para produção**

Três fatos independentes, cada um suficiente:

1. **Gate de ambiente.** `ProvisionCoreCommand::ALLOWED_ENVIRONMENTS` (`:30`) é `const` com
   `['local','development','testing']` e `handle()` devolve `FAILURE` fora dela (`:45-53`).
   **Não há flag, variável de ambiente ou parâmetro** que a amplie. `DatabaseSeeder` é **no-op
   deliberado** (docblock: `db:seed` e `migrate --seed` “não devem escrever nada”). Logo, em produção
   **nenhum** seeder oficial é executável pelo caminho suportado.
2. **O contrato assumiu que produção não tem templates.** `GRAF-COM-B1-F2-08…:272` (“**em produção
   não** — nenhuma migration cria templates”) e `:358` (“em produção o template não existe”). A
   premissa é **verdadeira** e é exatamente o problema: sem templates, o §2.4 não opera.
3. **`superadmin` não é criável por nenhum caminho.** `provision-core` cria `role = 'admin'`
   (`CoreProvisionSeeder.php:168`, `:193`), `EnsureSuperAdmin.php:15` exige o literal `'superadmin'`,
   e não há comando, seeder ou migration que produza esse papel: varredura
   `grep -rn superadmin backend/app/Console backend/database/seeders backend/database/migrations-core`
   → **6 ocorrências**, todas em **comentário** (`CoreProvisionSeeder.php:228`, `GroupTemplateSeeder.php:43`,
   `CoreModuleSeeder.php:123`) ou em **`role_required` de módulo do Cpainel** (`CoreModuleSeeder.php:133`, `:144`, `:155`);
   `backend/app/Console/Commands/` contém apenas `ProvisionCoreCommand.php` e `Migrations/`.

**Portanto:** uma instalação nova de **produção** hoje executa G-1 e **para ali**. Torná-la operável
exigiria intervenção manual em SQL — exatamente o que `R-0.2/R-0.3/R-0.7`
(`GRAF-COM-B1-F3-SC-runbook-operacional.md:478`) proíbem.

---

## §3 Defeitos e riscos do caminho atual

Classes: **[B]** bloqueante de produção · **[A]** alto (perda/inconsistência) · **[M]** médio ·
**[X]** baixo/cosmético. “Hoje” = código no estado pós-`FIX-01`/`P10`.

| ID | Classe | Defeito | Evidência | Efeito |
| --- | --- | --- | --- | --- |
| **D-01** | **[B]** | Não há caminho de G-2 em produção (gate de ambiente) | `ProvisionCoreCommand.php:30`, `:45-53` | instalação nova de produção fica **sem catálogo, sem template e sem ator** |
| **D-02** | **[B]** | `superadmin` não é criável | `EnsureSuperAdmin.php:15`; `CoreProvisionSeeder.php:168`, `:193`; `grep -rn superadmin` (comandos/seeders/migrations-core) → 6 ocorrências, **nenhuma de criação**; `app/Console/Commands/` = `ProvisionCoreCommand.php` + `Migrations/` | Cpainel inacessível ⇒ **nenhum tenant pode ser criado** |
| **D-03** | **[A]** | `CoreModuleSeeder` **reativa** módulos desativados (`is_active => true` em todo `updateOrCreate`) | `CoreModuleSeeder.php:228`, `:252` | desfaz desativação administrativa; escala um menu que se decidiu esconder |
| **D-04** | **[A]** | `provisionGroupPermissions` **revive concessões revogadas** (`deleted_at => null` via `withTrashed()->updateOrCreate`) | `CoreProvisionSeeder.php:226-257` | contraria a semântica de revogação explícita que o `F3-SC-R06/R07` acabou de fixar (`PermissionService.php:567-582`) |
| **D-05** | **[A]** | `provisionCompany` **sobrescreve** `name`/`plan_id`/`status='active'` em empresa existente | `CoreProvisionSeeder.php:97-125` | reexecução em ambiente com dado real **altera plano e reativa empresa suspensa** |
| **D-06** | **[A]** | `GroupTemplateSeeder` faz **delete + recreate** das permissões do template **e força `is_active => true`** no `updateOrCreate` | `GroupTemplateSeeder.php:30-38`, `:44-58` | toda reexecução **apaga customização** de template (inclusive remoções deliberadas) e **reativa template desativado**, divergindo da semântica *insert-if-absent* de M-B (`:133-160`) |
| **D-07** | **[A]** | `provisionUser` grava `must_change_password = false` | `CoreProvisionSeeder.php:157-195` | credencial inicial em produção sem troca obrigatória — o Cpanel exige (`CompanyController.php:224`) |
| **D-08** | **[A]** | Senha inicial só aparece em arquivo 0600 local / resposta HTTP | `ProvisionCoreCommand.php:75-92`; `CompanyController.php:288-300` | em produção por CLI não há canal seguro definido de entrega da credencial |
| **D-09** | **[M]** | Catálogo com **duas fontes de verdade** (migration × seeder) e **8 sobreposições** | §2.5 | divergência silenciosa: `route`, `order`, `parent_id`, `role_required` podem diferir entre base migrada e base seedada |
| **D-10** | **[M]** | `140400` fica **inerte** em base vazia e **nunca** reexecuta | `2026_10_20_140400…:31-34` | 3 escopos (`customers`/`catalog`/`categories`) só existem se o seeder rodar — e em produção o seeder não roda |
| **D-11** | **[M]** | `migrations-core` tem **timestamps duplicados** (`2026_11_04_120100` em M-B e M-C) | `ls migrations-core` | ordem depende do nome do arquivo; funciona hoje, mas é armadilha para migration futura |
| **D-12** | **[M]** | `available_services` vazio por decisão de produto | `CoreAvailableServicesSeeder` | `company_module_settings` nasce vazio; quem espera “serviços por plano” não encontra nada |
| **D-13** | **[M]** | Provisionamento **não é transacional entre degraus** | `CoreProvisionSeeder.php:80-95` | falha no meio deixa estado parcial (G-2 feito, G-3 não); o comando não tem compensação |
| **D-14** | **[M]** | `db:seed` neutralizado sem substituto documentado para “semear catálogo” | `DatabaseSeeder.php` | operador que segue o caminho “óbvio” do Laravel não produz nada e não recebe erro |
| **D-15** | **[X]** | Runbook e `m3_2` desatualizados face ao `FIX-01` | `F3-SC-runbook…:452-478`; `m3_2…:1-30` (21 módulos/16 permissões) | documentação diverge do código (hoje: 22 slugs no seeder, 25 no núcleo, 11 por migration) |

**Sobre D-11 (verificado, não corrigido):** M-B e M-C compartilham o prefixo `2026_11_04_120100` e
`2026_11_11_120100`. M-C roda **depois** porque `2026_11_11 > 2026_11_04` — a colisão é apenas do
**sufixo**. **Renomear arquivo já aplicado é mais arriscado que conviver com ele** (o nome é a chave
de `migrations`): a recomendação é **não renomear** e adotar a regra de timestamp único a partir de
agora (§9, `DG-08`).

---

## §4 Contradições contratuais

Nenhuma delas é erro de digitação: são **textos normativos que hoje descrevem um produto diferente
do código** (ou que se contradizem entre si). Todas exigem **errata**, não implementação.

| ID | Documento A (o que afirma) | Documento B (o que afirma) | Conflito real | Correção sugerida |
| --- | --- | --- | --- | --- |
| **C-01** | `P10-VAL:377` (**P-02**): “base nova exige `migrate` → `provision-core`” | `ProvisionCoreCommand.php:30`, `:45-53`: o comando é **proibido** fora de local/dev/testing | a instrução de operação **não é executável** no único ambiente em que ela importa | trocar por “em produção: `migrate --force` → *bootstrap de instância* (§6)” |
| **C-02** | `ARQ-02:2232-2244` (§9.6): seeder **não** alterado; `provision-core` **não** cria os escopos de custo | M-A (`resolveParentModule`, `:191-194`) **cria** a raiz `commercial` e **2** escopos; M-C cria o 3º | o capítulo de arquitetura ainda descreve o estado pré-`FIX-01` | errata em §9.6 listando M-A/M-C como fonte de catálogo |
| **C-03** | `F2-08:272`, `:358`: “em produção o template **não** existe” (premissa de contenção) | §2.4: sem template o tenant nasce **sem nenhuma permissão** e não opera | a premissa de segurança vira **indisponibilidade**: o contrato tratou ausência de template como proteção | explicitar que G-2 é **pré-requisito obrigatório** de produção, não opcional |
| **C-04** | `F3-SC-runbook:452-478`: M-A/M-B com *“early return* silencioso quando `modules` está vazia” e “depois do `provision-core` a migration já está registrada e não roda sozinha” | `FIX-01`/M-A `:111-194`: em base vazia M-A **bootstrappa** a raiz e emite `parent_module_bootstrapped` no log | runbook descreve o comportamento **anterior** | revisar §1.6/§5/§11.2 (já apontado como `R06-P01`) |
| **C-05** | `m3_2_nucleo_saas_operacional.md:1-30`: resultado esperado **21** módulos / **16** permissões | `CoreModuleSeeder:45-210` = **22** slugs; núcleo completo = **25**; `migrate` = **11** | critério de aceite numérico desatualizado | fixar os três números (11 / 22 / 25) como referência |
| **C-06** | `DatabaseSeeder` (docblock): `db:seed` “não deve escrever nada” | mesma docblock: “hoje o provisionamento é feito por `gpros:provision-core`” | cria **lacuna**: o único caminho de escrita está proibido no ambiente que precisa dele | declarar explicitamente qual comando substitui o `db:seed` em produção |
| **C-07** | `F3-SC-R06/R07` + `PermissionService.php:567-582`: revogação explícita **prevalece** | `CoreProvisionSeeder.php:226-257`: revive **todas** as concessões (`deleted_at => null`) | duas normas opostas sobre o mesmo dado | seeder só cria linha ausente; reviver exige ato explícito |

**Observação sobre C-07:** é o conflito de maior potencial de dano silencioso, porque o
`F3-SC-R06/R07` foi entregue **e testado** justamente para impedir que uma revogação fosse desfeita.
Hoje, em dev, `gpros:provision-core` a desfaz — e ninguém percebe, porque o resultado (acesso de volta)
parece “normal”.

---

## §5 Alternativas avaliadas

| ID | Alternativa | Como funcionaria | Vantagens | Riscos / por que não |
| --- | --- | --- | --- | --- |
| **A1** | Ampliar `ALLOWED_ENVIRONMENTS` e usar `provision-core` em produção | `config('gpros.provision.envs')` + `--force` | custo mínimo (1 arquivo) | executa **D-03…D-07** contra dados reais: reativa módulos, revive concessões revogadas, sobrescreve **plano** e **status** da empresa, grava `must_change_password=false`. **[REJEITADA como caminho principal]** |
| **A2** | Criar *migration* de catálogo em `migrations-core` (planos, módulos, templates) | `insert` versionado, idempotente por registro | roda em qualquer ambiente; atômico; auditável; já é o padrão de R-1/M-A | torna permanente o padrão “cada módulo novo = 1 migration”; não corrige D-03/D-06; `down()` problemático. **[ACEITA apenas para escopos estruturais futuros]** |
| **A3** | **Comando de bootstrap de instância** (`gpros:provision-instance`) + **criação de `superadmin`** (`gpros:create-superadmin`) | separa G-2 de G-3; reaproveita os seeders existentes **com invariantes corrigidas**; `--force` obrigatório em produção; `--dry-run` | separação contratual correta; idempotente; testável em CI com `testing`; não toca dados de tenant | exige **decisão gerencial** sobre produção (DG-01/DG-02) e ~2 comandos + 3 ajustes de seeder. **[RECOMENDADA]** |
| **A4** | Endpoint HTTP de *bootstrap* protegido por token de instalação | `POST /api/v1/bootstrap` | “sem CLI” | **ovo e galinha**: precisa de ator autenticado antes de existir ator; superfície pública nova; trava `run-suites`. **[REJEITADA]** |
| **A5** | Dump SQL versionado aplicado por DBA | `mysqldump --no-data` + `INSERT`s revisados | controle total do DBA | não idempotente, diverge do código, quebra no primeiro slug novo, impossível testar em CI. **[REJEITADA]** |
| **A6** | Ampliar `DatabaseSeeder` para receber `--class` em produção | `db:seed --class=InstanceSeeder --force` | nenhum comando novo; caminho “nativo Laravel” | sem gate de ambiente, sem idempotência garantida, sem `--dry-run`, e **contraria o docblock atual**. **[ACEITA como alternativa de menor código, se `DG-01` exigir]** |

### §5.1 Comparação direta

| Critério | A1 | A2 | **A3** | A4 | A5 | A6 |
| --- | --- | --- | --- | --- | --- | --- |
| Seguro em produção | ❌ | ⚠️ | ✅ | ❌ | ⚠️ | ⚠️ |
| Idempotente | ⚠️ | ✅ | ✅ | ⚠️ | ❌ | ⚠️ |
| Preserva revogação (C-07) | ❌ | ✅ | ✅ (após ajuste) | ✅ | ✅ | ✅ |
| Não sobrescreve dado de tenant | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Testável em CI | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ |
| Reaproveita código existente | ✅ | ⚠️ | ✅ | ⚠️ | ❌ | ✅ |
| Esforço | 1 arquivo | 1 migration | 2 comandos + 3 ajustes | 1 controller + rota | artefato | 1 seeder |

---

## §6 Solução recomendada

### §6.1 Princípios (invariantes do processo)

| ID | Invariante | Razão |
| --- | --- | --- |
| **I-1** | **Nunca** sobrescrever valor existente de dado de negócio; só criar o que falta | reexecução segura (D-05) |
| **I-2** | **Nunca** reativar (`is_active = true`) registro desativado administrativamente; só criar com o valor inicial | espelha M-A/M-B/M-C (`:158-198`) e corrige D-03 |
| **I-3** | **Nunca** ressuscitar concessão revogada (`deleted_at`); reviver é ato explícito e auditável | alinha a C-07 / `F3-SC-R06` |
| **I-4** | G-2 (catálogo global) **não** pode exigir G-3 (empresa/usuário) para rodar | separação de degraus |
| **I-5** | Todo comando de escrita em produção exige `--force` **e** ambiente declarado explicitamente | evita acidente e log de auditoria |
| **I-6** | Todo comando é **idempotente** e imprimível em `--dry-run` (diff do que faria) | reprodutibilidade e revisão |
| **I-7** | Nenhum segredo versionado; credencial inicial sai por arquivo 0600 fora do repo **ou** por canal definido | política vigente (`ProvisionCoreCommand.php:75-92`) |
| **I-8** | Falha no meio **não** deixa estado parcial silencioso: cada degrau termina com verificação e log de contagem | D-13 |

### §6.2 Desenho proposto — dois comandos, três degraus

| Comando | Degrau | Escreve | Ambientes | Idempotência |
| --- | --- | --- | --- | --- |
| `php artisan migrate --force` *(existente)* | **G-1** | schema + catálogo estrutural (11 slugs) | todos | por `migrations` |
| `php artisan gpros:provision-instance --force` *(novo)* | **G-2** | `plans`, `modules` (22), `available_services`, `group_templates` + `group_template_permissions` | `local`, `development`, `testing`, **`production` com `--force`** | I-1…I-3; verificação final com contadores |
| `php artisan gpros:create-superadmin --email=… --force` *(novo)* | **G-3 (plataforma)** | 1 usuário `role='superadmin'`, `must_change_password=true`, senha de arquivo/env | todos | se o e-mail existe **e** é superadmin, não faz nada; se existe com outro papel, **aborta** |
| `php artisan gpros:provision-core` *(existente, mantido)* | G-2 + G-3 (tenant de dev) | tudo do `provision-instance` **+** empresa/grupo/usuário/concessões | `local/development/testing` (**inalterado**) | passa a **chamar** o seeder de instância (sem duplicar lógica) |
| `POST /api/v1/cpanel/companies` *(existente)* | **G-3 (tenant)** | empresa + grupo + usuário + concessões + serviços | todos | por CNPJ/e-mail; nenhuma mudança |

**Por que dois comandos e não um:** `superadmin` **não é** catálogo (é dado de pessoa) e resolvê-lo no
mesmo comando obrigaria a inventar e-mail/senha no `provision-instance`, contaminando G-2 com G-3 (I-4)
e expondo um segredo no comando de catálogo.

### §6.3 O que muda nos seeders (o núcleo da correção)

| Seeder | Hoje | Deve passar a | Corrige |
| --- | --- | --- | --- |
| `CoreModuleSeeder` | `updateOrCreate` com `is_active => true` (`:228`, `:252`) | `firstOrCreate` para o registro; se existir, atualizar **apenas** os campos descritivos (`name`, `slug` de exibição, `route`, `order`, `parent_id`, `role_required`) e **nunca** `is_active` | D-03 |
| `GroupTemplateSeeder` | `updateOrCreate` com `is_active => true` + `delete()` das permissões + `insert` de todas (`:30-58`) | `firstOrCreate` do template **sem** tocar em `is_active`; `firstOrCreate` por (`group_template_id`, `module_id`); **não** remover as existentes; `--prune` explícito | D-06 |
| `CoreProvisionSeeder::provisionGroupPermissions` | `forceDelete` de Cpainel + `withTrashed()->updateOrCreate(['deleted_at'=>null])` (§:226-257) | para **grupo novo**: gravar todas; para **grupo existente**: `firstOrCreate` **sem** tocar em `deleted_at`; reviver só com `--revive-revoked` | D-04 / C-07 |
| `CoreProvisionSeeder::provisionCompany` | sobrescreve `name`, `plan_id`, `status` (`:97-125`) | `firstOrCreate` por CNPJ; se existir, **não** altera nada e avisa `[skip] company exists` | D-05 |
| `CoreProvisionSeeder::provisionUser` | `must_change_password = false` (`:157-195`) | `true` quando a senha é criada/resetada (comportamento do Cpanel, `:224`) | D-07 |
| `PlanSeeder` | `updateOrInsert` (sobrescreve) | `firstOrCreate` (nome/valor de plano é decisão financeira, não de seeder) | I-1 |
| `CoreAvailableServicesSeeder` | lista vazia | mantém, **documentando** que vazio é decisão de produto | D-12 |
| `DatabaseSeeder` | no-op | **mantém** no-op; docblock passa a apontar `provision-instance` como caminho de catálogo | C-06 / D-14 |

Todos os ajustes são **aditivos e retrocompatíveis**: em base de dev já provisionada, a nova execução
simplesmente **não altera** nada (é o que os testes do §8 medem).

### §6.4 Sequência canônica por ambiente (receita reproduzível)

**A) Desenvolvimento local / CI (sem mudança de comportamento)**

```bash
php artisan migrate --force                                   # G-1
php artisan gpros:provision-core --company-name="GPROS Dev" \
    --admin-email=dev@gpros.local [--reset-password]          # G-2 + G-3 (dev)
```

`gpros:provision-core` continua com o gate atual (`:30`, `:45-53`) — **nada muda** para quem já usa.

**B) Homologação / staging (nova receita)**

```bash
php artisan migrate --force                                   # G-1
php artisan gpros:provision-instance --force                  # G-2  (catálogo, sem tenant)
php artisan gpros:create-superadmin --email=<resp> --force    # G-3 plataforma
# tenant:
curl -X POST /api/v1/cpanel/companies ... (superadmin autenticado)   # G-3 tenant
```

**C) Produção — primeira instalação (nova receita)**

```bash
# 1) backup + janela
# 2) G-1
php artisan migrate --force
# 3) G-2 (idempotente, sem dados de tenant, com --force explícito)
php artisan gpros:provision-instance --force --dry-run   # revisar o diff
php artisan gpros:provision-instance --force
# 4) G-3 plataforma (uma vez)
php artisan gpros:create-superadmin --email=<resp> --force
# 5) verificação (§6.8) — deve falhar o deploy se qualquer contagem divergir
# 6) tenants por API, como hoje
```

**D) Produção — atualização de versão (release normal)**

```bash
php artisan migrate --force
php artisan gpros:provision-instance --force      # só cria o que faltar (módulo/escopo/permissão nova)
```

Este é o ponto que mais importa no dia a dia: **toda versão que acrescenta módulo, escopo, plano ou
serviço passa a ter um comando único e idempotente** que aplica o delta. Hoje não existe nada
equivalente — e é por isso que `commercial.configurations`/`cost_rules`/`pricing_policies` foram
empurrados para *migration* (R-1).

**E) Recuperação de desastre (DR)**

| Cenário | Ação |
| --- | --- |
| Restore de dump **completo** (schema + dados) | **nenhum** provisionamento; validar apenas `§6.8` |
| Restore **parcial** (dados de tenant sem catálogo) | `migrate --force` (se necessário) → `provision-instance --force` → `§6.8` |
| Instância recriada do zero | receita **C** integral |
| Divergência de catálogo detectada | `provision-instance --dry-run` para ver o delta **antes** de aplicar |

### §6.5 Produção: primeira credencial e `superadmin`

| Questão | Recomendação | Alternativa |
| --- | --- | --- |
| Como nasce o 1º `superadmin` | `gpros:create-superadmin --email --password-file` (0600, fora do repo) + `must_change_password=true` | `--password-stdin` (interativo, sem arquivo) |
| Senha aparece em log? | **nunca**; só contagem e e-mail mascarado | — |
| `--reset-password` em produção | permitido **apenas** no comando de superadmin, com `--force` e log `warning` | exigir aprovação de duas pessoas |
| Quem aprova a criação | decisão gerencial (`DG-02`) — é o ator com poder **cross-tenant** | — |
| MFA / política de senha | **fora do escopo** desta D3 (não existe hoje) | registrar como dívida |

**Risco explícito:** `superadmin` é o único papel que atravessa empresas
(`EnsureSuperAdmin.php:15` + `Routes/api.php:12`). Criá-lo por comando é mais seguro do que por SQL
manual — mas **não** substitui controle de acesso: hoje não há auditoria específica de criação de
`superadmin` além do `AuditLogService` genérico.

### §6.6 Multiempresa

| Regra | Situação | Observação |
| --- | --- | --- |
| Todo tenant novo nasce **com** grupo + concessões | ✅ Cpanel (`:204`, `:205-214`) | **depende de G-2** (§2.4) |
| Concessão é **sempre por empresa** (`company_id`) | ✅ `PermissionService.php:546-585` | não existe “permissão global” |
| Revogação explícita prevalece sobre herança | ✅ `F3-SC-R06/R07` (`:567-582`) | **ameaçada** por D-04/C-07 se o seeder rodar em base com tenant |
| Catálogo é **único** para todas as empresas | ⚠️ hoje sim (`modules` sem `company_id`) | decisão consciente; muda se houver catálogo por plano |
| Template novo não afeta tenant existente | ✅ `cloneActiveTemplatesToCompany` só roda no `store` (`:204`) | tenant antigo **não** recebe módulo novo automaticamente |
| `is_default` único por usuário | ✅ `:197-212` | — |

**Consequência prática:** habilitar módulo novo **não** o entrega aos tenants existentes. Hoje isso só
acontece por `group_module_permissions` manual (ou por M-B, que é ato de migration). Registrar como
decisão (`DG-07`) se `provision-instance` deve, opcionalmente, **conceder** módulo novo ao template
`admin` (sim) e propagar aos grupos que usam esse template (não, sem comando dedicado).

### §6.7 CI (`infrastructure/tests/run-suites.sh`)

O script já executa a sequência correta (`:376-380` migrate, `:381-389` provision) e **continua
funcionando sem alteração**. O que a recomendação acrescenta:

| Item | Como testar | Onde |
| --- | --- | --- |
| `provision-instance` idempotente | executar 2× e comparar `snapshot()` de contadores | feature novo |
| **não** reativa módulo | desativar 1 módulo → rodar → `is_active` continua `0` | feature novo |
| **não** revive concessão | revogar 1 escopo → rodar → continua revogado | feature novo |
| **não** sobrescreve plano/status da empresa | alterar plano → rodar → plano preservado | feature novo |
| `create-superadmin` idempotente | criar 2× → 1 usuário, `must_change_password = true` | feature novo |
| **base vazia → operável** | `migrate` + `provision-instance` + `create-superadmin` + `POST /cpanel/companies` → login do admin do tenant devolve menu **não vazio** | integração novo — **o teste que falta hoje** |

Esse último é o **aceite real** do provisionamento: nenhum teste atual cobre “instalação nova fica
operável”. `CoreSaasBootstrapTest` valida o **seeder**; `P10-VAL` validou o **migrate**; ninguém
validou a **junção**.

### §6.8 Verificação de aceite (SQL, somente leitura)

```sql
-- 1) catálogo estrutural: 11 slugs criados por migration
SELECT COUNT(*) FROM modules WHERE slug IN ('productive','productive.materials','productive.material_categories',
  'productive.resources','productive.processes','productive.operations','productive.technical_sheets',
  'commercial','commercial.configurations','commercial.cost_rules','commercial.pricing_policies');  -- esperado 11

-- 2) catálogo administrativo: 22 do seeder + 3 exclusivos de migration = 25
SELECT COUNT(*) FROM modules;                                                     -- esperado 25
SELECT COUNT(*) FROM modules WHERE is_active = 1;                                  -- esperado 25

-- 3) G-2 completo
SELECT COUNT(*) FROM plans;                                                        -- esperado 2
SELECT COUNT(*) FROM group_templates WHERE is_active = 1;                          -- esperado 2
SELECT COUNT(*) FROM group_template_permissions;                                   -- > 0 (template admin)

-- 4) G-3 mínimo de plataforma
SELECT COUNT(*) FROM users WHERE role = 'superadmin' AND status = 'active';         -- esperado >= 1

-- 5) tenant operável (por empresa)
SELECT COUNT(*) FROM groups WHERE company_id = ?;                                  -- >= 1
SELECT COUNT(*) FROM group_module_permissions
 WHERE company_id = ? AND deleted_at IS NULL;                                      -- > 0
SELECT COUNT(*) FROM group_module_permissions
 WHERE company_id = ? AND deleted_at IS NOT NULL;                                  -- 0 em instalação nova
```

---

## §7 Arquivos a mudar (quando autorizado — **nada disto foi alterado nesta fase**)

| # | Arquivo | Tipo | Mudança | Motivo |
| --- | --- | --- | --- | --- |
| 1 | `backend/app/Console/Commands/ProvisionInstanceCommand.php` | **novo** | comando G-2 com `--force`, `--dry-run`, `--prune` opcional e contadores finais | é o elo que falta |
| 2 | `backend/app/Console/Commands/CreateSuperAdminCommand.php` | **novo** | cria 1 usuário `role='superadmin'`, `must_change_password=true`, senha por `--password-file`/`--password-stdin` | D-02 |
| 3 | `backend/database/seeders/CoreProvisionSeeder.php` | M | expõe `runInstanceSteps()` (G-2) reutilizável; `provisionGroupPermissions` deixa de reviver; `provisionCompany` deixa de sobrescrever; `must_change_password = true` | D-04, D-05, D-07 |
| 4 | `backend/database/seeders/CoreModuleSeeder.php` | M | `is_active` só na criação; atualização restrita a campos descritivos | D-03 |
| 5 | `backend/database/seeders/GroupTemplateSeeder.php` | M | `firstOrCreate` por (template, módulo) em vez de `delete` + `insert` | D-06 |
| 6 | `backend/database/seeders/PlanSeeder.php` | M | `firstOrCreate` (não sobrescreve nome/valor) | I-1 |
| 7 | `backend/database/seeders/DatabaseSeeder.php` | M (docblock) | aponta `provision-instance` como caminho de catálogo | C-06, D-14 |
| 8 | `backend/app/Console/Commands/ProvisionCoreCommand.php` | M | delega G-2 ao novo caminho, mantendo saída/credenciais idênticas | evita duplicação |
| 9 | `backend/tests/Feature/ProvisionInstanceCommandTest.php` | **novo** | os 6 cenários `T-PI-01…06` do §8 | prova I-1…I-3 |
| 10 | `backend/tests/Feature/CreateSuperAdminCommandTest.php` | **novo** | criação, idempotência, abandono quando o e-mail tem outro papel | D-02 |
| 11 | `backend/tests/Feature/NewInstallationOperableTest.php` | **novo** | **teste de junção**: base vazia → operável (menu não vazio) | o teste que falta |
| 12 | `docs/m3_2_nucleo_saas_operacional.md` | M | fixa 11 / 22 / 25 e o caminho por ambiente | C-05 |
| 13 | `docs/reports/GRAF-COM-B1-F3-SC-runbook-operacional.md` | M | §1.6/§5/§11.2 conforme `FIX-01` | C-04, `R06-P01` |
| 14 | `infrastructure/dev/README.md` | M | receitas A–E do §6.4 | documentação |
| 15 | `docs/reports/GRAF-COM-B1-ARQ-02.md` §9.6 | M | errata listando M-A/M-C como fonte de catálogo | C-02 |

### §7.1 O que **não** muda (contenção obrigatória da futura implementação)

- **Nenhuma migration nova** na primeira entrega. A única migration candidata seria a de `DG-05` (backfill dos 3 escopos comerciais), e ela é decisão separada.
- `PermissionService`, `EnsureModulePermission`, `EnsureSuperAdmin`, `CompanyController`, rotas e `frontend/` — **intocados**.
- `composer.json` / `package.json` — **sem dependência nova**.
- Contrato HTTP e telas — **inalterados**; a mudança é de **operação**, não de produto.
- `ALLOWED_ENVIRONMENTS` de `provision-core` — **inalterado** (o caminho de produção é o comando novo, não a ampliação do antigo).

---

## §8 Testes necessários (quando autorizado)

| ID | Teste | Asserções mínimas | Bloqueia |
| --- | --- | --- | --- |
| **T-PI-01** | `provision-instance` em base migrada cria 22 módulos, 2 planos, 2 templates e as permissões do template | contadores exatos + `snapshot()` | — |
| **T-PI-02** | idempotência: 2ª execução **não** altera nenhum contador nem `updated_at` dos módulos | `snapshot()` idêntico | — |
| **T-PI-03** | módulo com `is_active = 0` **permanece** `0` após execução (NC de D-03) | `assertDatabaseHas modules … is_active=0` | D-03 |
| **T-PI-04** | concessão revogada (`deleted_at` set) **permanece** revogada | `assertSoftDeleted` | D-04/C-07 |
| **T-PI-05** | empresa existente com plano `enterprise` **não** volta a `essencial`; `status='suspended'` **não** volta a `active` | `assertDatabaseHas` + `assertDatabaseMissing` | D-05 |
| **T-PI-06** | `--dry-run` **não escreve nada** (mesmo `snapshot()` antes/depois) | contadores + ausência de log de escrita | I-6 |
| **T-SA-01** | `create-superadmin` cria 1 ator com `must_change_password = true` e `role = 'superadmin'` | `assertDatabaseHas` | D-02 |
| **T-SA-02** | 2ª execução é inerte; e-mail existente com `role='admin'` **aborta** sem alterar | exit code + estado | D-02 |
| **T-SA-03** | senha **não** aparece na saída padrão nem em log | captura de `Artisan::output()` | I-7 |
| **T-NI-01** | **junção**: `migrate` → `provision-instance` → `create-superadmin` → `POST /cpanel/companies` → login do admin do tenant devolve `GET /me/modules` **não vazio** | ≥ 1 módulo no menu + `hasPermission` verdadeiro | §2.4 |
| **T-NI-02** | gate: `provision-instance` em `production` **sem** `--force` → `FAILURE` e **zero** escrita | exit code + `snapshot()` | I-5 |
| **T-REG-01** | `CoreSaasBootstrapTest` continua verde (dev não regride) | suíte existente | — |
| **T-REG-02** | `CommercialProvisioningTest`, `CommercialManagerIdentificationTest`, `CommercialRollbackTest`, `BusinessDomainLegacyRemovalTest` continuam verdes | suíte existente | — |

### §8.1 Controles negativos obrigatórios (o teste precisa provar que testa)

| NC | Mutação temporária | Falha esperada |
| --- | --- | --- |
| **NC-1** | reintroduzir `'is_active' => true` no `updateOrCreate` do `CoreModuleSeeder` | T-PI-03 |
| **NC-2** | reintroduzir `withTrashed()->updateOrCreate(['deleted_at'=>null])` | T-PI-04 |
| **NC-3** | remover o *gate* de `--force` em produção | T-NI-02 |
| **NC-4** | voltar `must_change_password = false` no comando novo | T-SA-01 |
| **NC-5** | voltar sobrescrita de `plan_id`/`status` | T-PI-05 |

Protocolo herdado do `F3-SC`/`F3`: **coletar o log de falha antes de restaurar**, restaurar por
`shasum -a 256` + `diff` vazio, e registrar as duas execuções em evidência.

---

## §9 Decisões gerenciais (responder em bloco único)

Legenda: **🔴 bloqueia a implementação** · **🟡 bloqueia o aceite** · **🟢 organiza o futuro**

| ID | Decisão | Opções | Recomendação | Bloqueio |
| --- | --- | --- | --- | --- |
| **DG-01** | **Produção pode executar provisionamento por CLI?** | (a) sim, comando novo `provision-instance` + `--force` · (b) ampliar `ALLOWED_ENVIRONMENTS` do `provision-core` · (c) `db:seed --class --force` · (d) não: só migration (A2) | **(a)** — separa G-2 de G-3 e não expõe sobrescrita de tenant | 🔴 |
| **DG-02** | **Quem cria o `superadmin` de produção e como a 1ª senha é entregue?** | (a) comando + arquivo 0600 · (b) comando + `--password-stdin` interativo · (c) gestor de segredos externo · (d) SQL manual (proibido por R-0.2) | **(b)** com **(a)** como fallback; `must_change_password = true` sempre | 🔴 |
| **DG-03** | **Aceitar I-1…I-3 como contrato** (seeder deixa de reativar módulo e de reviver concessão) | (a) sim · (b) sim, mantendo `--revive-revoked` explícito · (c) não | **(b)** — proíbe por padrão, permite por ato explícito e auditável | 🔴 |
| **DG-04** | **Alocação de escopo novo**: migration ou seeder de instância? | (a) escopo de configuração/administração → migration (R-1); institucional → seeder de instância · (b) tudo por migration · (c) tudo por seeder | **(a)** — preserva R-1 e evita inflar `migrations-core` | 🟡 |
| **DG-05** | **`commercial.customers`/`catalog`/`categories` devem existir em base migrada?** (`P10:378`, `P-03`) | (a) migration idempotente que cria os 3 se ausentes · (b) manter só no seeder · (c) não criar em produção | **(a)** — corrige D-10 e elimina a assimetria `migrate` × seeder | 🟡 |
| **DG-06** | **`GroupTemplateSeeder` deixa de “resetar” templates?** | (a) insert-if-absent · (b) manter delete+recreate · (c) insert-if-absent + `--reset` explícito | **(c)** | 🟡 |
| **DG-07** | **Módulo novo deve ser concedido aos tenants existentes?** | (a) só ao template, nunca retroativamente aos grupos · (b) retroativamente a todos os grupos do template · (c) decisão por cliente via Cpanel | **(a)** — menor privilégio; propagação é ato comercial | 🟡 |
| **DG-08** | **Aceitar a colisão de timestamps de M-B/M-C sem renomear?** | (a) sim, não renomear (timestamp único daqui em diante) · (b) renomear agora | **(a)** — renomear arquivo já registrado em `migrations` é risco desnecessário | 🟢 |
| **DG-09** | **Auditoria do provisionamento** | (a) `AuditLogService` com `origin='system'` por execução · (b) só log de aplicação | **(a)** — hoje o ato é invisível para auditoria | 🟢 |

### §9.1 Se todas as decisões forem “recomendação”

A implementação fica **pronta para execução em uma fase**, com escopo fechado em §7 e aceite em §8,
sem tocar produto, frontend, contrato HTTP ou dependências. Fora dela ficam `DG-05` (migration de
backfill, que pode ser fase própria) e `DG-07` (propagação de módulo a tenant, decisão comercial).

---

## §10 Pendências e não escopo

| ID | Pendência | Dono |
| --- | --- | --- |
| **D3-P01** | Responder `DG-01…DG-09` (§9) — sem isso não há implementação | Gerente |
| **D3-P02** | Errata de contrato para C-01…C-07 | Gerente + arquitetura |
| **D3-P03** | Medir, no alvo real de produção, as contagens do §6.8 **antes** de qualquer execução | Operação |
| **D3-P04** | Definir se homologação terá base própria (hoje não há receita específica) | Gerente |
| **D3-P05** | Herdar do `P10`: `P-01` (repetir em produção), `P-04` (harness fora da CI), `P-06` (*working tree* suja) | — |
| **D3-P06** | Separar o commit desta entrega (só `docs/reports/`) | Processo |

**Fora de escopo (não iniciar por causa desta D3):** B2 (tela do gestor de custos), F7 integrada,
preview, `CB1-E09`/`CB1-E11`, catálogo por plano, MFA, migração de `frontend/`, mudança de contrato
HTTP e **qualquer** alteração de dado em `dev`/produção.

---

## §11 Declarações finais

- **Código de produto alterado: nenhum.** O único arquivo escrito nesta fase é este relatório.
- **Nenhuma migration, seeder, comando, request, controller, rota, configuração persistente, `composer.json`/`package.json` ou arquivo de `frontend/` foi criado ou modificado.**
- **Nenhum comando de provisionamento foi executado** (`migrate`, `migrate:rollback`, `provision-core`, `db:seed`): as conclusões vêm de leitura de código e de documentação.
- **Nenhum banco foi consultado** — nem `dev`, nem `gpros_grafica_tests`, nem schema descartável.
- **Nenhuma suíte de testes, build, `tsc` ou deploy** foi executado: nada executável mudou, logo não havia o que regredir.
- **Sem commit, push ou deploy.**
- **Ferramentas do CodeGraph:** `codegraph_explore` como **primeira ação de descoberta** (48 símbolos / 6 arquivos, com fonte **relida do disco** na chamada); leitura direta e `grep` apenas como complemento para conferir as linhas citadas.
- **Medição da árvore:** `git status --porcelain` → **240 entradas**, das quais **239 herdadas** de fases anteriores (`backend/` com **40**, todas pré-existentes) e **1 desta fase**: `?? docs/reports/GRAF-COM-B1-F7-H2-D3-DIAG-01-relatorio.md`. Nenhum arquivo de produto foi tocado nesta fase.
- **Limite de confiança:** as conclusões sobre **estado de banco** são **derivadas de código**; a medição fica como `D3-P03`. As contagens `11 / 22 / 25` foram conferidas nos arquivos citados, **não** em banco.
- **Veredito:** 🟥 **STOP contratual** — diagnóstico **concluído**, recomendação **pronta**, implementação **não iniciada** por depender de `DG-01`/`DG-02`/`DG-03` e da errata de C-01…C-07. **B2 e F7 integrada não iniciados.**

---

### Anexo — resumo em uma página

1. **O `FIX-01` resolveu o `migrate`; não resolveu o provisionamento.** Em base vazia, `migrate` deixa 11 módulos e **nada** mais: sem planos, sem templates, sem empresa, sem usuário.
2. **O único caminho que completa a instalação é proibido em produção** (`ALLOWED_ENVIRONMENTS`), e `db:seed` é no-op deliberado. **Hoje não há caminho suportado de provisionamento de produção.**
3. **`superadmin` não é criável por nenhum caminho** — logo o Cpainel não abre e nenhum tenant pode ser criado.
4. **O caminho existente, se usado em produção, causaria dano:** reativa módulos (D-03), revive concessões revogadas (D-04 — contra `F3-SC-R06/R07`), sobrescreve plano e reativa empresa (D-05), apaga customização de template (D-06), dispensa troca de senha (D-07).
5. **Recomendação:** 3 degraus explícitos — `migrate` (existente) → `gpros:provision-instance` (novo, G-2, idempotente, `--force` em produção) → `gpros:create-superadmin` (novo) → tenants por API (existente), com **8 invariantes** (I-1…I-8) e **1 teste de junção** que hoje não existe.
6. **Bloqueio:** 3 decisões gerenciais (`DG-01`, `DG-02`, `DG-03`) + errata de 7 contradições contratuais. Sem elas, implementar seria decidir contrato por conta própria.
