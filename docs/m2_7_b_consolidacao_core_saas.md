# M2.7-B — Consolidação do núcleo SaaS GPROS Gráfica

## 1. Resultado

A consolidação pós-M2.7-A removeu os resíduos de **interface e configuração** que ainda pertenciam ao domínio Facilities, sem alterar banco de dados, sem criar funcionalidade nova e sem modificar o modelo de negócio dos módulos preservados. Toda a evidência numérica abaixo foi **medida** (comandos registrados nas seções 3 e 5), não estimada.

| Indicador | Valor |
|---|---|
| Rotas registradas | **103** (99 API + 4 non-API) |
| Rotas removidas / adicionadas nesta etapa | **0 / 0** |
| Páginas do frontend (`page.tsx`) | **32 → 31** |
| Módulos declarados em `ModuleSeeder` | **16 → 15** |
| PHPUnit `CoreContractStructureTest` | **6 testes / 170 assertions — OK** |
| `php -l` nos PHP alterados | **0 erros** |
| Arquivos alterados | **5** |
| Arquivos/diretórios removidos | **3** (2 arquivos + 1 diretório esvaziado) |
| Referências Facilities no frontend | **0** (fora da assertiva de regressão do teste) |
| Referências Facilities no backend (código ativo) | **0** |
| Migrations / seeders executados | **0 / 0** |
| Schema ou dados alterados | **nenhum** |
| Commits / push | **nenhum** |

## 2. Navegação

### 2.1 Removido

**Página residual — `frontend/app/(main)/ocorrencias/page.tsx`**

Confirmada como stub sem funcionalidade comercial: 7 linhas, apenas `<h1>Ocorrências</h1>`, sem `'use client'`, sem chamada de API, sem serviço, sem componente e **sem nenhuma referência de import ou link** em todo o frontend (`grep -rni 'ocorrencias' frontend` → apenas abas e serviços do domínio Clientes). Após a remoção do arquivo, o diretório `frontend/app/(main)/ocorrencias/` ficou vazio e foi removido.

**Módulo `occurrences` do `ModuleSeeder`**

Condição da tarefa verificada antes da retirada — a entrada (id 13, nome "Ocorrências", rota `/occurrences`) existia **exclusivamente** para renderizar a página residual:

- `grep -rn 'module.permission:occurrences' backend` → **nenhuma ocorrência**: nenhuma rota, controller ou middleware dependia do módulo.
- `client_occurrences` **não depende** desse módulo: as ocorrências comerciais usam a permissão `clients.cadastro` e as rotas `clients/{clientId}/occurrences` (GET/POST) e `client-occurrences/{id}` (PUT), com a tabela `client_occurrences` via `ClientOccurrenceService` e `Client::occurrences()`. Nada disso foi tocado.
- Nenhuma outra referência ao id 13 ou ao slug `occurrences` existia em seeders, migrations, testes ou frontend.

Ajustes de consistência decorrentes (nenhum seeder executado):

| Arquivo | Ajuste |
|---|---|
| `backend/database/seeders/ModuleSeeder.php` | entrada do módulo `occurrences` removida (16 → 15 módulos) |
| `backend/database/seeders/ModuleFunctionalitySeeder.php` | bloco de funcionalidades `occurrences.visualizacao` / `occurrences.abertura` / `occurrences.tratativa` removido (ficariam órfãs: o `parent` lookup retornava `null`) e slug removido da lista de nível 2 |
| `backend/database/seeders/ModuleFixSeeder.php` | mapeamento `'occurrences' => '/ocorrencias'` removido |

**Filtros e redirecionamentos Facilities do `Sidebar.tsx`**

Removidos integralmente (53 linhas), sem qualquer alteração no fluxo genérico de menu:

- `facilitiesMenuSlugs` (19 slugs: `operacional`, `rh`, `employees`, `schedules`, `shifts`, `turnos`, `escalas`, `worksites`, `supervisor`, `wizard`, `implantacao`, ...);
- `isFacilitiesMenuItem` (19 slugs + 14 prefixos de rota: `/operacional`, `/rh`, `/wizard`, `/worksites`, `/work-sites`, `/employees`, `/operations`, `/schedules`, `/timetracking`, `/shifts`, `/scales`, `/shift-types`, `/scale-types`, `/comercial/postos`);
- `filterFacilitiesMenuItems` e o redirecionamento legado `dashboard + '/main' → '/comercial/clientes'` (a rota `/main` era o dashboard Facilities).

O consumo do menu passou a ser genérico: `return menu.map((item) => { ... })` dentro de `effectiveMenu`.

### 2.2 Preservado

- **Gestão dinâmica de menus, grupos e permissões:** `menuService.getMenu()` → `api.get('/me/modules')` → `AuthContext` → `useAuth().menu` no `Sidebar` seguem intactos; `effectiveMenu` continua memoizado a partir do menu do contexto, com injeção dos filhos do `cpanel`, agrupamento por seções (Principal/Gestão/Administração), auto-expansão e pré-carregamento de rotas. `normalizeKey` foi mantido (usado por `resolveMenuIcon`).
- Nenhuma rota, controller, middleware, model, service, migration ou seeder além dos três seeders citados foi alterado.

## 3. Revisão de resíduos

Varredura executada sobre **código ativo** de backend e frontend, com os termos do domínio removido (`worksite`, `work_site`, `operational`, `implantat`, `shift_?type`, `scale_?type`, `supervisor`, `timetracking`, `employees`, `ponto`, `turno`, `escala`, `colaborador`, `wizard`, `facilities`, `occurrences`) em `backend/app`, `backend/routes`, `backend/config`, `backend/bootstrap`, `backend/database`, `backend/tests` e `frontend/**/*.{ts,tsx,css}`.

### 3.1 Removido por ser comprovadamente exclusivo de Facilities

**`backend/database/seeds/seed_operational_demo.php`** (517 linhas) — resíduo não coberto pela M2.7-A (que varreu `app`, `routes`, `config`, `bootstrap` e `tests`, mas não `database/seeds`). Evidências de que é exclusivo do Facilities e **não executável**:

- Instancia `DEMO_COMPANY_NAME = 'GPROS DEMO MESA OPERACIONAL'` e gera ocorrências operacionais da mesa operacional.
- Importa `App\Application\UseCases\Occurrence\GenerateDailyOccurrencesUseCase` e `App\Infrastructure\Persistence\MySqlOperationsRepository` — **ambos os namespaces não existem mais** (`backend/app` contém apenas `Http`, `Models`, `Modules`, `Providers`, `Services`, `Support`), ou seja, o script falha no `require` das classes.
- Não é chamado por `DatabaseSeeder`, `composer.json`, `bootstrap` ou qualquer código: `grep -rn 'seed_operational_demo'` só encontra duas documentações de demonstração legadas (`docs/DEMO_FLOW.md`, `docs/DEMO_SUPERVISOR_FLOW.md`).
- Cópia de preservação (escrow) em `/tmp/gpros_m27b/backup/seed_operational_demo.php.escrow`, por não existir histórico de versionamento no repositório.

As duas documentações legadas acima citam o script removido, mas são **documentação, não código ativo**: não foram alteradas nesta etapa e ficam registradas para decisão da Gerência (§9). O arquivo `backend/database/seeds/backfill_company_id.sql` foi mantido — é manutenção genérica de multiempresa e **não** contém nenhuma referência Facilities (`grep` → 0 ocorrências).

### 3.2 Avaliado e mantido (não é resíduo Facilities)

| Item | Evidência / motivo da preservação |
|---|---|
| `frontend/app/(main)/analytics/page.tsx` + módulo `analytics` | Módulo **de negócio** declarado em `ModuleSeeder`, `ModuleFixSeeder` e `AvailableServicesSeeder`, com entrada de menu própria (`/analytics`) e cobertura em `CompanyServiceControllerTest`. É placeholder de produto, não resíduo do domínio removido |
| `frontend/app/(main)/adm/controle/page.tsx`, `adm/controle/modulos/page.tsx` | Infraestrutura **administrativa** (ADM), preservada pelo §3 da especificação; conteúdo genérico ("Controle Administrativo", "Controle de Módulos"), sem Facilities |
| `Plan.max_employees`, `PlanSeeder` | Cota de plano SaaS (mesma decisão da M2.7-A) |
| `Contract.application_gpros_ponto`, `Contract.php` | Flag **comercial** de contrato |
| `GroupTemplateSeeder` (`name/slug` "Colaborador") | Perfil genérico de grupo/permissão |
| `frontend/components/proposals/*` (`Vl Mensal colaborador`) | Rótulo de **preço unitário comercial** da proposta |
| `OCCURRENCE_TYPE_OPTIONS` `'implantation'` em `clientes/[clientId]/page.tsx` | Tipo de ocorrência **comercial** de Cliente (CRM), ex.: "Follow-up", "Proposta", "Implantação" |
| `clientAddressService.ts` / `/client-addresses/*` | Domínio **Clientes**; chamada já sem rota correspondente na base (`gpros-crm-base` também não possui rota de endereço) — pré-existente, registrado em §9 |
| 25 migrations de Facilities/implantação | Histórico de schema; limpeza física é etapa própria e destrutiva (mesmo critério da M2.7-A §9) |

### 3.3 Domínios varridos sem nenhuma ocorrência

- `backend/tests`: **0 resíduos** — `WizardModuleTest.php` e `WorkSiteContractModuleTest.php` (apontados como pendência pela M2.6-D) **não existem mais**, e `CpanelCompanyCreationTest.php` não referencia mais a tabela `implantations`. A suíte atual (`AuthModuleTest`, `CompanyDocumentTest`, `CompanyProfileTest`, `CompanyServiceControllerTest`, `CompanySettingsTest`, `CpanelCompanyCreationTest`, `CpanelGroupTemplateTest`, `PermissionsModuleTest`, `UserResetPasswordTest`, `ExampleTest`) é integralmente de módulos preservados.
- `backend/app`, `backend/routes`, `backend/config`, `backend/bootstrap`, `backend/database/seeders`, `backend/database/factories`: **0 ocorrências** (nem imports dos namespaces removidos `Modules\WorkSites`, `Modules\Wizard`, `Modules\Operational`, `Application\UseCases`, `Infrastructure\Persistence`).
- `frontend`: **0 ocorrências** de Facilities/Worksites/Operacional/Wizard, e nenhum import dos 10 serviços removidos na M2.7-A.

## 4. Arquivos alterados e removidos

**Alterados (5):**

| Arquivo | Linhas | Mudança |
|---|---|---|
| `frontend/components/layout/Sidebar.tsx` | 437 → 384 (−53) | remoção de `facilitiesMenuSlugs`, `isFacilitiesMenuItem`, `filterFacilitiesMenuItems` e do remap legado `/main`; `effectiveMenu` agora consome `menu` de forma genérica |
| `backend/database/seeders/ModuleSeeder.php` | 54 → 51 (−3) | remoção da entrada do módulo `occurrences` |
| `backend/database/seeders/ModuleFunctionalitySeeder.php` | 96 → 91 (−5) | remoção do bloco de funcionalidades `occurrences.*`; slug retirado da lista de nível 2 |
| `backend/database/seeders/ModuleFixSeeder.php` | 100 → 99 (−1) | remoção do mapeamento `'occurrences' => '/ocorrencias'` |
| `backend/tests/Unit/CoreContractStructureTest.php` | 259 → 260 (+1) | assertiva que exigia o filtro Facilities substituída por cobertura genérica de navegação (§5.5) |

**Removidos (3):**

| Caminho | Tipo |
|---|---|
| `frontend/app/(main)/ocorrencias/page.tsx` | página stub residual (7 linhas) |
| `frontend/app/(main)/ocorrencias/` | diretório esvaziado pela remoção acima |
| `backend/database/seeds/seed_operational_demo.php` | demo Facilities não executável (517 linhas) — escrow em `/tmp/gpros_m27b/backup/` |

## 5. Testes e verificações

### 5.1 PHPUnit estrutural

```
cd backend && php vendor/bin/phpunit --no-configuration --do-not-cache-result tests/Unit/CoreContractStructureTest.php
```

**Resultado: `OK (6 tests, 170 assertions)`** — mesmos 6 testes da M2.7-A, com a diferença de assertions explicada em §7.

| Teste | M2.7-A | M2.7-B |
|---|---|---|
| `test_core_route_registrations_and_registered_controller_classes_exist` | 49 | **49** |
| `test_authentication_endpoints_keep_their_existing_protection_boundaries` | 26 | **26** |
| `test_user_company_relationships_remain_explicit` | 14 | **14** |
| `test_permission_middleware_and_core_identifiers_remain_generic` | 25 | **25** |
| `test_menu_contract_is_shared_without_freezing_module_entries` | 19 | **20** |
| `test_core_seeders_exist_and_keep_dependency_order` | 36 | **36** |
| **Total** | **169** | **170** |

### 5.2 `php -l` nos arquivos PHP alterados

`ModuleSeeder.php`, `ModuleFunctionalitySeeder.php`, `ModuleFixSeeder.php` e `CoreContractStructureTest.php` → **`No syntax errors detected`** em todos (0 erros).

### 5.3 Listagem real das rotas Laravel (ambiente isolado)

`APP_ENV=testing`, `DB_CONNECTION=sqlite`, `DB_DATABASE=:memory:`, `CACHE_STORE=array`, `SESSION_DRIVER=array`, `QUEUE_CONNECTION=sync`, `LOG_CHANNEL=stderr` e todos os `APP_*_CACHE` / `VIEW_COMPILED_PATH` direcionados para `/tmp`, fora do projeto:

```
APP_ENV=testing ... php artisan route:list --sort=definition --json   # exit=0
```

**Total = 103, API = 99, non-API = 4.** Comparação direta do conjunto `método + URI` com a medição da M2.7-A: **removidas = 0, adicionadas = 0** (conjunto idêntico) — coerente com a natureza desta etapa, que não mexe em rotas. Domínios: `auth` 5, `client-contacts` 3, `client-contracts` 1, `client-occurrences` 1, `client-proposal-items` 2, `client-proposals` 5, `client-segments` 4, `clients` 15, `cnpj` 2, `company` 13, `cpanel` 25, `diagnostic` 1, `groups` 9, `health` 1, `me` 1, `modules` 1, `services` 4, `users` 6. As três rotas com a palavra "occurrences" são do domínio **Clientes** preservado (ocorrências comerciais), não do module slug removido.

### 5.4 Verificação de imports e chamadas a endpoints removidos

- Nenhum arquivo do frontend importa os 10 serviços removidos na M2.7-A (`occurrenceService`, `agentService`, `rhService`, `workSiteService`, `wizardService`, `wizardGroupService`, `wizardUserService`, `operationsService`, `supervisorService`, `operationalTypeService`) — `grep` → 0 ocorrências.
- Todos os segmentos de API chamados pelo frontend existem na listagem de rotas: `auth`, `client-addresses`\*, `client-contacts`, `client-occurrences`, `client-proposal-items`, `client-proposals`, `clients`, `cnpj`, `company`, `cpanel`, `groups`, `health`, `me`, `modules`, `services`, `users`. Nenhuma chamada a endpoint do domínio removido.
- \* `client-addresses` é **pré-existente e alheio a esta etapa**: `clientAddressService.ts` chama `/client-addresses/{id}` e `/client-addresses/{id}/set-main`, que não existem no projeto atual **nem existiam na base** (`gpros-crm-base` também não possui rota de endereço); o serviço não é importado em nenhum componente. Registrado como observação em §9 — domínio Clientes (§3), fora do escopo de remoção por Facilities.
- Nenhum PHP ativo referencia os namespaces removidos (`Modules\WorkSites`, `Modules\Wizard`, `Modules\Operational`, `Application\UseCases`, `Infrastructure\Persistence`).

### 5.5 Verificação dos contratos de navegação e permissões

- **Navegação:** o pipeline `menuService.getMenu()` → `api.get('/me/modules')` → `AuthContext` (`menu: MenuItem[]`) → `Sidebar` é assertado pelo teste estrutural; o `Sidebar` continua derivando `effectiveMenu` do menu dinâmico (`const effectiveMenu = useMemo(`), sem qualquer lista fixa de módulos.
- **Regressão específica desta etapa:** a assertiva que exigia o filtro Facilities foi substituída por duas verificações genéricas, mantendo a cobertura da navegação sem travar a implementação:

| Antes (M2.7-A) | Depois (M2.7-B) |
|---|---|
| `assertStringContainsString('filterFacilitiesMenuItems(menu).map((item)', $sidebar)` | `assertStringContainsString('const effectiveMenu = useMemo(', $sidebar)` + `assertStringNotContainsString('filterFacilitiesMenuItems', $sidebar)` |

- **Permissões e multiempresa:** `test_permission_middleware_and_core_identifiers_remain_generic` (25 assertions) e `test_user_company_relationships_remain_explicit` (14 assertions) permanecem aprovados; `ModuleSeeder` continua com `adm`, `users`, `settings`, `cpanel`, `manage-companies`, `global-settings` (e `role_required` de cada entrada intacto); `GroupModulePermissionSeeder` e `GroupTemplateSeeder` não foram alterados e continuam operando por slug (genéricos). `client_occurrences` e as rotas de ocorrência comercial permanecem exatamente como estavam.

### 5.6 Assertion estática removida entre M2.6-D e M2.7-A

Ver §7.3 — identificação **não recuperável por comparação de arquivos**, limitação registrada sem bloquear a entrega.

## 6. Rotas

| Estado | Total | API | Non-API |
|---|---|---|---|
| M2.3-A (`gpros-crm-base`, medido na M2.7-A) | 159 | 155 | 4 |
| M2.6-D | 135 | — | — |
| M2.7-A | 103 | 99 | 4 |
| **M2.7-B (atual, medido)** | **103** | **99** | **4** |
| **Δ M2.7-B** | **0** | **0** | **0** |

## 7. Assertions — 169 → 170 e a pendência de 182 → 177

### 7.1 As duas partes do teste

O teste estrutural tem (a) um **bloco estático**, com verificações fixas de bootstrap, autenticação, relacionamentos, permissões/seeders e sidebar, e (b) um **laço dinâmico** em `test_core_route_registrations_and_registered_controller_classes_exist`, que percorre todos os `app/Modules/*/Routes/api.php` descobertos mais `routes/api.php` e soma **1 `assertNotFalse`** (legibilidade do arquivo) **+ 1 `assertFileExists` por classe `App\...` importada e usada como `::class`**.

Medição do laço no estado atual (mesmo algoritmo da M2.7-A):

| Arquivo de rotas | Classes | Assertions |
|---|---|---|
| `Auth/Routes/api.php` | 2 | 3 |
| `Clients/Routes/api.php` | 6 | 7 |
| `Company/Routes/api.php` | 5 | 6 |
| `Cpanel/Routes/api.php` | 6 | 7 |
| `Permissions/Routes/api.php` | 2 | 3 |
| `Settings/Routes/api.php` | 1 | 2 |
| `routes/api.php` | 2 | 3 |
| **Total** | — | **31** |

Portanto: **laço 31 + bloco estático 139 = 170**.

### 7.2 Diferença desta etapa (169 → 170)

A diferença é **integralmente explicada** pela alteração pedida no §1 ("Atualizar os testes estruturais que ainda exigem o filtro Facilities"): **−1** assertiva que exigia `filterFacilitiesMenuItems(menu).map((item)` e **+2** assertivas genéricas (`const effectiveMenu = useMemo(` e `assertStringNotContainsString('filterFacilitiesMenuItems', $sidebar)`), resultando em **+1 líquido**, com o bloco estático voltando de 138 para **139**. Nenhuma outra assertiva foi adicionada ou removida: os outros cinco testes mantiveram exatamente as contagens da M2.7-A (49, 26, 14, 25, 36).

A segunda assertiva é uma **trava de regressão**: impede que um filtro específico de Facilities volte ao `Sidebar.tsx` em etapas futuras, substituindo com vantagem a cobertura anterior (que apenas exigia a existência do filtro).

### 7.3 Assertion estática removida entre M2.6-D e M2.7-A (item §4.6 da especificação)

Estado registrado na M2.7-A: **182 (M2.3-A) → 177 (M2.6-D) → 169 (M2.7-A)**, com laço 43 → 38 → 31 e bloco estático 139 → 139 → **138**.

- **A diferença 182 → 177 está isolada:** as 5 assertions são exatamente as que o laço deixou de produzir quando `app/Modules/Operational/Routes/api.php` deixou de existir na M2.6-D — 1 `assertNotFalse` do próprio arquivo + 1 `assertFileExists` para cada um dos 4 controllers (`OperationalImplantationController`, `ImplantationAreaController`, `ImplantationHistoryController`, `ImplantationTaskController`). Fecha por dois caminhos: `139 + 38 = 177` e `1 + 4 = 5`.
- **A diferença 177 → 169 decompõe-se** em **7 assertions de laço** (Wizard −2, WorkSites −3, `Settings` −2 com `ShiftTypeController` + `ScaleTypeController`) **+ 1 assertion do bloco estático** (138 em vez de 139).
- **A assertion estática isolada não é identificável individualmente.** Verificações feitas nesta sessão:
  - `gpros-crm-base/backend/tests/Unit/` contém **apenas** `ExampleTest.php` — o teste estrutural **não existe** no repositório de referência, logo não há arquivo comparável;
  - busca em todo o workspace e em `/tmp` por `CoreContractStructureTest` / `*.bak` / `*.orig` / `*.rej` → **nenhum snapshot intermediário**;
  - o repositório está **sem commits**, e os relatórios M2.6-x registram o total (`177`) mas **não** o detalhamento por teste, o que impede localizar a assertion perdida por comparação de relatórios;
  - **hipótese mais consistente (não comprovável):** uma assertiva de slug do `ModuleFunctionalitySeeder` no teste de permissões, removida junto com o bloco `operacional` (`operacional.implantacao`) na M2.7-A — os demais conteúdos inspecionados pelo bloco estático não sofreram remoção de strings Facilities naquela etapa. Registrada como hipótese, **não** como fato.

**Limitação registrada, sem bloqueio da entrega:** o total atual (**170**) é o medido, e o incremento de +1 é integralmente atribuído à mudança pedida na especificação.

## 8. Banco de dados — nada alterado

Nenhuma migration, seeder, comando `db:*` ou escrita foi executada: `route:list` e o PHPUnit rodaram com **SQLite em memória** e cache em array. `backend/database/migrations` continua com os mesmos **87 arquivos** da M2.7-A.

**Pendências de dados decorrentes desta etapa (não executadas aqui):**

1. a linha do módulo `occurrences` (id 13) permanece **no banco persistido** até a etapa de limpeza de dados; como os seeders deixaram de criá-la e a página foi removida, ela deve ser purgada na mesma subtarefa destrutiva já prevista na M2.7-A §9 (23 tabelas órfãs + colunas `work_site_id`);
2. enquanto essa purga não ocorrer, uma instalação que ainda tenha a linha ativa exibiria o item "Ocorrências" apontando para `/occurrences` **sem página** — o filtro de Sidebar que mascarava esse tipo de resíduo foi removido por decisão da especificação (§1). É risco de **navegação em dado legado**, não de núcleo técnico nem de dados.

## 9. Limitações e observações

- **Rastreabilidade:** a branch `main` continua **sem commits e sem remotes**, com todos os arquivos não rastreados; a atribuição fina entre etapas depende de registros textuais, não de histórico de versão. Por isso as remoções desta etapa tiveram cópia de escrow em `/tmp/gpros_m27b/backup/`.
- **CodeGraph:** a ferramenta MCP não está disponível nesta sessão e o CLI informa que **não existe índice `.codegraph/`** no projeto (`codegraph explore` → mensagem indicando que a indexação é decisão do proprietário). A descoberta foi feita por leitura direta e varredura (`grep`/`find`/`comm`/`diff`) — contingência registrada, conforme o AGENTS.md.
- **Não executados:** TypeScript/`tsc`, lint e build do frontend (`frontend/node_modules` não está instalado e nenhuma dependência foi instalada, conforme a restrição §5); testes `Feature` e scripts `smoke` que dependem de banco real, migrations ou seeders — a especificação pede apenas o PHPUnit estrutural, que foi executado.
- **`gpros-crm-base` não foi modificado:** usado somente como leitura, para confirmar se o teste estrutural e as rotas de endereço existiam na base.
- **Documentação legada citando o script removido:** `docs/DEMO_FLOW.md` e `docs/DEMO_SUPERVISOR_FLOW.md` descrevem o fluxo de demonstração Facilities (mesa operacional/supervisor) e chamam `database/seeds/seed_operational_demo.php`, que não existe mais. Documentos **não são código ativo** e não foram alterados — ficam registrados para decisão da Gerência (remoção ou reescrita documental é etapa de conteúdo, não de consolidação de código).
- **Placeholders preservados por não serem Facilities:** `(main)/analytics` (módulo de negócio com entrada de menu própria) e `(main)/adm/controle` + `adm/controle/modulos` (infraestrutura administrativa, §3 da especificação). Nenhum stub **operacional** (Facilities) permanece.
- **Observação pré-existente, fora do escopo:** `frontend/services/clientAddressService.ts` chama `/client-addresses/*`, sem rota correspondente no projeto atual **nem na base**, e não é importado por nenhum componente — inconsistência do domínio Clientes, alheia a Facilities. Não corrigida, porque alteraria o contrato de um módulo preservado (fora do escopo desta etapa).
- **Nenhum banco foi acessado para escrita, nenhum container/Docker iniciado, nenhuma dependência instalada e nenhum commit/push realizado**, conforme a restrição §5.

## 10. Encerramento

| Critério de aceite (§6) | Situação |
|---|---|
| Navegação sem código específico de Facilities | **atendido** — `Sidebar.tsx` sem filtros/redirecionamentos Facilities; teste estrutural com trava de regressão |
| Nenhum stub operacional sem função | **atendido** — página `(main)/ocorrencias` removida junto com o módulo órfão; script de demonstração operacional removido |
| `client_occurrences` comercial preservado | **atendido** — rotas, permissão `clients.cadastro`, model, service e tabela intactos |
| Estrutura multiempresa e permissões preservadas | **atendido** — seeders, rotas, middlewares e módulos preservados e assertados |
| Testes estruturais aprovados | **atendido** — 6 testes / 170 assertions OK |
| Nenhuma alteração de banco | **atendido** — 0 migrations, 0 seeders, 0 escritas |
| Ausência de imports ou rotas quebradas | **atendido** — sem imports órfãos nem chamadas a endpoints removidos (ressalva pré-existente de `client-addresses`, sem origem nesta etapa) |

**M2.7-B encerrada. Nenhum commit/push realizado. Aguardar QA da Gerência.**

