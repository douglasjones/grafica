# GRAF-BASE-03 — PROCESSOS PRODUTIVOS E OPERAÇÕES DE ACABAMENTO

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-03 — cadastros técnicos de **categorias de processo**, **processos produtivos** e **operações e acabamentos** (com vínculos de recursos produtivos e materiais, tempos de preparação/execução e navegação própria) |
| Módulo | Recursos produtivos (`productive`) > `productive.processes` e `productive.operations` |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Entregável | Este arquivo (`docs/reports/GRAF-BASE-03-relatorio-entrega.md`) + 7 capturas e o log de verificações em `docs/reports/evidence/GRAF-BASE-03/` |
| Natureza | Módulo backend novo (schema + API) e três telas novas de frontend; suíte de feature própria e homologação em navegador real |
| Resultado | **CONCLUÍDO** — suítes verdes (196 testes / 3.221 asserções), `tsc --noEmit` e `next build` sem erros, **25/25 verificações** de homologação aprovadas |
| Data | 20/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor |
| `codegraph status` (CLI — contingência prevista no `AGENTS.md`) | Índice com 316 arquivos, 3.997 nós e 7.784 arestas; apontou **2 arquivos novos + 3 modificados** pendentes |
| `codegraph sync` (CLI) | `Synced 35 changed files` / `Added: 32, Modified: 3 — 671 nodes in 898ms`; índice sincronizado |
| `codegraph explore "ProductiveOperationService syncResources syncMaterials ProductiveOperationPresenter"` | 52 símbolos em 5 arquivos; `ProductiveOperationService`, `syncResources` e `syncMaterials` têm 2 chamadores cada, todos dentro do próprio serviço/controller; `ProductiveOperationPresenter` tem 2 chamadores em `ProductiveOperationController` |
| `codegraph explore "productiveProcessService productiveOperationService processos-produtivos operacoes-produtivas"` | 24 símbolos em 2 arquivos; `productiveProcessService` é consumido por `processos-produtivos/page.tsx` e `productiveOperationService` por `operacoes-produtivas/page.tsx` — uma tela por cliente, sem reuso cruzado |
| Leitura direta / busca convencional | Somente para complementar o índice: JSX das três telas, migrations, requests, presenters, serviços e helpers de teste |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| API | `http://127.0.0.1:8090/api/v1` (frontend Next.js 14 em dev, proxy para `gpros_grafica_dev_backend`) |
| Banco | MySQL `gpros_grafica_dev_mysql` — migrations `migrations-core`, lote **[12]** |
| Empresa | GPROS Gráfica (Teste) — CNPJ 11.222.333/0001-81 |
| Usuário | Administrador de Teste (perfil **Administrador**), login **real** pela tela `/login` |
| Navegador | Chrome 155 headless controlado por CDP (driver próprio `/tmp/gpros-base03-qa.mjs`, Node 22) |
| Viewport | 1600 × 1000 (deviceScaleFactor 1) |
| Testes | Ambiente isolado `gpros-grafica-tests` (MySQL 8.0 exclusivo, sem portas publicadas) via `infrastructure/tests/run-suites.sh suites` |

### 0.3 Dados de homologação criados (HML)

| Registro | Conteúdo |
|---|---|
| **HML BASE03 Acabamento D** (categoria, id 4) | Criada **pela interface** em `/processos-produtivos/categorias`; status `active`, 0 processos no momento do cadastro |
| **HMLB03D** — "Acabamento HML BASE03 D" (processo, id 4) | Criado **pela interface** em `/processos-produtivos`: categoria HML BASE03 Acabamento D, ordem **30**, status `active` |
| **HMLB03D-OP1** — "Acabamento final HML BASE03 D" (operação, id 4) | Criada **pela interface** em `/operacoes-produtivas?process_id=4`: ordem **10**, preparação **15 → 18 min** (alteração feita pela própria interface), execução **0,5 min**, **1 recurso** (HML-BASE02, principal, qtd `1.0000`) e **1 material** (HML-BASE01, qtd `2.5000`, unidade `unit`); inativada e reativada pela interface |

Execuções anteriores deixaram no banco de desenvolvimento os conjuntos **HML BASE03 Acabamento / HMLB03 / HMLB03-OP1** (ids 1), **HML BASE03 Acabamento B / HMLB03B / HMLB03B-OP1** (ids 2) e **HML BASE03 Acabamento C / HMLB03C / HMLB03C-OP1** (ids 3): repetir o roteiro com o mesmo código foi recusado pela API (`code` único por empresa), comprovando a regra de unicidade também pelo caminho da interface. Todas as capturas de evidência referem-se ao conjunto **D**, executado do zero após o último ajuste do roteiro.

Os registros foram criados como um usuário faria (formulário e API autenticada, sem SQL direto) e permanecem no banco de desenvolvimento para reprodução das capturas.

---

## 1. Objetivo e critérios de aceite

A SPEC GRAF-BASE-03 entrega a camada de **engenharia de processo** que faltava entre os recursos produtivos (GRAF-BASE-02/02.1) e os materiais (GRAF-BASE-02.2): categorias de processo, processos com ordem de encadeamento e operações com tempos e vínculos de insumos. Critérios de aceite adotados:

1. Três cadastros independentes, todos **multiempresa** (`company_id` implícito pelo contexto de empresa) e **sem exclusão física** — apenas inativação por `PATCH .../status`, preservando vínculos e histórico.
2. **Categoria**: nome único por empresa (sem diferenciar caixa), normalizado no serviço, com contagem de processos vinculados exposta na listagem.
3. **Processo**: código único por empresa, normalizado em maiúsculas, categoria **opcional** que precisa estar ativa e pertencer à empresa; ordem (`sequence`) sempre ≥ 1.
4. **Operação**: sempre subordinada a um processo; código único **dentro do processo** (e reutilizável em outro processo); no máximo **um recurso principal**; material com unidade herdada do próprio material quando omitida; tempos de preparação e execução em minutos, com precisão decimal preservada no transporte.
5. A navegação interna (`Recursos produtivos > Processos de produção` e `Operações e acabamentos`) é criada por migration idempotente, com permissões herdadas dos módulos produtivos existentes e **sem** permissão de exclusão.
6. Os três cadastros são operáveis **somente pela interface** (listar, filtrar, criar, editar, inativar e reativar), com `DataGrid` e abas internas conforme o padrão do produto.

---

## 2. Backend — implementação

### 2.1 Migrations (novas, `backend/database/migrations-core`, lote [12])

| Migration | Efeito |
|---|---|
| `2026_10_20_190000_create_productive_process_categories_table` | `productive_process_categories`: `company_id`, `name` (120), `description` (255, nullable), `status` enum (`active`/`inactive`), auditoria (`created_by`/`updated_by`), `timestamps`, `softDeletes`; único `(company_id, name)` e índices de busca por nome/status |
| `2026_10_20_190100_create_productive_processes_table` | `productive_processes`: `productive_process_category_id` (nullable), `code` (40), `name` (150), `description` (500), `sequence` (`unsignedSmallInteger`, default 1), `status`, `notes`; único `(company_id, code)` + índices por nome/status/categoria |
| `2026_10_20_190200_create_productive_operations_table` | `productive_operations`: `productive_process_id` (FK com cascata), `code` (40), `name` (150), `sequence`, `setup_time_minutes` (`decimal(8,2)`, default 0), `run_time_minutes` (`decimal(10,4)`, nullable), `status`, `notes`; único `(company_id, productive_process_id, code)` |
| `2026_10_20_190300_create_productive_operation_resources_table` | `productive_operation_resources`: vínculo operação × recurso produtivo, `quantity` (`decimal(10,4)`, default 1) e `is_primary` (boolean); único `(productive_operation_id, productive_resource_id)` |
| `2026_10_20_190400_create_productive_operation_materials_table` | `productive_operation_materials`: vínculo operação × material, `quantity` (`decimal(12,4)`, default 1) e `unit` (20, nullable — herda a unidade do material quando nula); único `(productive_operation_id, material_id)` |
| `2026_10_20_190500_provision_productive_processes_navigation` | Navegação (§2.6). Idempotente (`updateOrInsert` por `slug`) e reversível (`down` remove permissões e módulos criados) |

Nenhuma migration altera tabelas existentes: o módulo é **puramente aditivo**, com FKs em cascata a partir de `companies`/`productive_processes` e `nullOnDelete` nos campos de auditoria.

### 2.2 Modelos

| Modelo | Destaques |
|---|---|
| `ProductiveProcessCategory` | `$fillable` completo; `STATUSES`; `isActive()`; relação `processes()` e contagem `processes_count`; `SoftDeletes` |
| `ProductiveProcess` | `STATUSES`; `isActive()`; relações `category()` e `operations()`; contagem `operations_count`; `SoftDeletes` |
| `ProductiveOperation` | `STATUS_ACTIVE`/`STATUS_INACTIVE`/`STATUSES`; `isActive()`; relações `process()`, `resourceLinks()`, `materialLinks()`; casts decimais de `setup_time_minutes` e `run_time_minutes` |
| `ProductiveOperationResource` | Cast decimal de `quantity` e booleano de `is_primary`; relação `resource()` |
| `ProductiveOperationMaterial` | Cast decimal de `quantity`; relação `material()` |

### 2.3 Serviços

**`ProductiveProcessCategoryService`** (281 linhas)

- `paginate()` com busca textual (`name`/`description`), filtro de status e `withCount('processes')`;
- `activeOptions()` para seletores; `create`/`update` normalizam o nome (trim + espaços colapsados) e reforçam unicidade **sem diferenciar caixa**, com mensagem de domínio em vez de erro de banco (`throwFriendlyDuplicateName`);
- `updateStatus()` alterna `active`/`inactive` sem tocar nos processos vinculados (inativar a categoria **não** desativa processos, apenas impede novos vínculos);
- toda escrita gera evento no `AuditLogService`.

**`ProductiveProcessService`** (348 linhas)

- `paginate()` com busca por código/nome/descrição, filtros `status` e `productive_process_category_id`, `with('category')` e `withCount('operations')`;
- `resolveCategory()` valida empresa e status **ativo** para novos vínculos, mas preserva a categoria inativa já vinculada na edição (não obriga a troca);
- `normalizeCode()` (maiúsculas) + `assertUniqueCode()` por empresa, traduzindo `QueryException` em mensagem amigável;
- `activeOptions()` expõe apenas processos ativos para seletores.

**`ProductiveOperationService`** (688 linhas)

- `paginate()` com filtros `search`, `status`, `productive_process_id`, ordenação por `sequence` (`sort`/`direction`, com fallback seguro e desempate por `id`) e eager loading de `process`, `resourceLinks.resource` e `materialLinks.material` (necessário ao modal de detalhes sem N+1);
- `formOptions()` devolve processos ativos, recursos ativos e materiais ativos **acrescidos dos registros inativos já vinculados** à operação em edição (evita perder vínculo histórico);
- `syncResources()`: normaliza quantidades para 4 casas, exige recursos da empresa, aceita recurso inativo **apenas se já vinculado** e garante **no máximo um** `is_primary` (sem marcação, o primeiro assume);
- `syncMaterials()`: mesma política de empresa/status, com `unit` assumindo a unidade do material quando omitida e validada contra `Material::UNITS`;
- `updateStatus()` preserva vínculos; `update()` re-sincroniza as listas enviadas e remove as omitidas;
- `assertUniqueCode()` garante código único dentro do processo; `auditPayload()` registra o estado relevante no log de auditoria.

### 2.4 Requests

| Request | Regras relevantes |
|---|---|
| `Store/UpdateProductiveProcessCategoryRequest` | `name` obrigatório (≤120) e único por empresa; `description` ≤255; `status` em `active,inactive`; mensagens em pt-BR |
| `Store/UpdateProductiveProcessRequest` | `code` obrigatório (≤40, `regex` `^[A-Z0-9][A-Z0-9._-]*$`, único por empresa); `name` ≤150; `productive_process_category_id` inteiro opcional (empresa/status no serviço); `sequence` 1–65535; `notes` ≤2000 |
| `Store/UpdateProductiveOperationRequest` | `productive_process_id` obrigatório; `code` único **no processo**; `sequence` 1–65535; `setup_time_minutes` 0–999.999,99; `run_time_minutes` 0–999.999,9999; `resources[]` até 50 com `id` distinto, `quantity` > 0 e `is_primary` booleano; `materials[]` até 100 com `id` distinto, `quantity` > 0 e `unit` em `Material::UNITS` |
| `Update...StatusRequest` | `status` obrigatório em `active,inactive` |
| `...IndexRequest` | `search`, `status`, `per_page` (com limites) e, nas operações, `productive_process_id` |

### 2.5 Presenters

- **Categoria**: `id`, `name`, `description`, `status`, `status_label` (Ativa/Inativa), `processes_count`, `created_at`, `updated_at`.
- **Processo**: acrescenta `code`, `category_id`, `category_name`, `sequence`, `status_label` (Ativo/Inativo), `operations_count`, `notes`.
- **Operação**: `code`, `name`, `process_id`, `process_code`, `process_name`, `sequence`, `setup_time_minutes` (`"18.00"`), `run_time_minutes` (`"0.5000"` ou `null`), `resources[]` (`quantity`, `is_primary`, `hourly_cost`, `type_label`, `status`), `materials[]` (`quantity`, `unit`), `resources_count`/`materials_count`, `status_label` (Ativa/Inativa).

Decimais viajam como **string** (mesmo padrão de GRAF-BASE-02/02.1), `company_id`/`created_by`/`deleted_at` não são expostos e os rótulos de domínio acompanham o payload — o frontend não duplica tabelas de domínio.

---

### 2.6 Rotas, navegação e permissões

`backend/app/Modules/ProductiveProcesses/Routes/api.php` registra **21 rotas** sob `/api/v1`, todas com os middlewares `token.expiration`, `auth:sanctum`, `company.context`, `password.changed` e `module.permission`:

| Recurso | Rotas | Permissão |
|---|---|---|
| `/productive-process-categories` | `GET /permissions`, `GET /options`, `GET /`, `POST /`, `GET /{id}`, `PUT /{id}`, `PATCH /{id}/status` | `productive.processes` |
| `/productive-processes` | mesmas 7 rotas | `productive.processes` |
| `/productive-operations` | mesmas 7 rotas | `productive.operations` |

- **Não existe rota `DELETE`** em nenhum dos três recursos — o teste `test_module_permission_is_required_and_no_delete_route_exists` falha se alguém adicionar uma.
- `/options` e `/permissions` são declarados **antes** de `/{id}` e os identificadores usam `whereNumber`, evitando captura indevida.
- Categorias **não** têm funcionalidade própria de menu: são aba interna de Processos e compartilham `productive.processes` (decisão registrada na SPEC).
- A migration de navegação cria `productive.processes` (ordem 4, `/processos-produtivos`) e `productive.operations` (ordem 5, `/operacoes-produtivas`) sob o agrupador existente `productive`, replicando por grupo as permissões de `productive.resources` (fallback `productive.materials`, `commercial.catalog`, `commercial.customers`) com `can_delete = false`.
- `GET /permissions` devolve `{view, create, update, delete}`; na homologação, o perfil Administrador recebeu `view/create/update = true` e `delete = false` nos dois módulos.

---

## 3. Frontend — implementação

### 3.1 Serviço (`frontend/services/productiveProcessService.ts`, 549 linhas)

- Tipos completos de categoria, processo, operação, vínculos, payloads, opções de formulário, habilidades (`ProductiveAbilities`), filtros e `meta` de paginação;
- `PRODUCTIVE_STATUS_OPTIONS`, `productiveStatusLabel`, `emptyProductiveListMeta/Abilities/OperationFormOptions`;
- formatadores pt-BR: `formatMinutes` (`18 min`, `0,5 min`, `—`), `formatQuantity` (`2,5`) e `formatUnitCost` (`R$ 45,5000`);
- três clientes independentes (`productiveProcessCategoryService`, `productiveProcessService`, `productiveOperationService`) com `list` (querystring tipada), `get`, `create`, `update`, `updateStatus`, `permissions` e `options`;
- `company_id` nunca é enviado pelo cliente — o tenant vem do contexto autenticado.

### 3.2 Categorias (`/processos-produtivos/categorias`, 683 linhas)

- `DataGrid` com colunas **Categoria** (nome + descrição), **Processos vinculados**, **Status** (`badge-active`/`badge-inactive`) e **Ações**;
- busca textual, filtro de status, paginação com seletor de itens por página;
- modal de cadastro/edição com `name`, `description`, `status` e erros por campo vindos de `errors`;
- inativação/reativação via `AlertDialog` de confirmação, com aviso de que os processos vinculados são preservados;
- aba interna **Categorias | Processos produtivos** (componente `Tabs` do ui-kit) navegando para `/processos-produtivos`;
- fallback de acesso por menu (`hasProductiveModuleAccess`, slugs `productive`/`productive.processes` e rotas do módulo) aplicado quando `/permissions` responde sem `view`, mantendo a tela utilizável para perfis herdados.

### 3.3 Processos (`/processos-produtivos`, 796 linhas)

- `DataGrid` com **Processo produtivo** (nome, código e descrição), **Categoria**, **Ordem**, **Operações** (contagem + atalho para as operações do processo), **Status** e **Ações** (ver operações, editar, inativar/reativar);
- filtros de busca, categoria (opções ativas) e status, com paginação;
- modal de cadastro/edição com `code`, `name`, `category_id`, `sequence`, `status`, `description`, `notes`; o seletor de categoria mantém a categoria atual mesmo se estiver inativa;
- atalho "1 operação" navega para `/operacoes-produtivas?process_id={id}`, pré-filtrando a listagem de operações;
- `AlertDialog` para inativação com a garantia explícita de que as operações permanecem disponíveis.

### 3.4 Operações (`/operacoes-produtivas`, 1.508 linhas)

- `DataGrid` com **Operação produtiva**, **Processo**, **Ordem**, **Preparação**, **Execução**, **Vínculos** (`1 recurso · 1 material`), **Status** e **Ações** (detalhes, editar, inativar/reativar);
- filtros de busca, **processo** (pré-selecionado por `?process_id=`) e status;
- modal de cadastro/edição: identificação (`process`, `code`, `name`, `sequence`), tempos (`setup_time`, `run_time`), descrição, blocos **Recursos** e **Materiais** com inclusão/remoção de linhas, quantidade decimal com vírgula, marcação **Principal** exclusiva por linha (`markPrimaryResource`) e unidade do material; rodapé Cancelar/Salvar com estado `isSaving`;
- **modal de detalhes** somente leitura: cabeçalho com nome e código, grade de tempos/ordem/processo/status, seções **Recursos** (código, tipo, custo hora, quantidade, principal) e **Materiais** (código, unidade, quantidade), com ações Fechar/Editar;
- inativação/reativação por `AlertDialog`, preservando vínculos;
- `toNumber()` aceita vírgula decimal e `formatMinutes`/`formatUnitCost` padronizam a exibição.

### 3.5 Navegação e menu

- `frontend/components/layout/Sidebar.tsx` recebeu os ícones dos dois novos itens (`productiveprocesses` → `QueueListIcon`, `productiveoperations` → `WrenchScrewdriverIcon`), evitando que caíssem no ícone genérico da raiz.
- Os itens aparecem sob **Recursos produtivos** na ordem definida pela migration, com destaque ativo seguindo o padrão de navegação do produto.

---

## 4. Regras de domínio consolidadas

| Regra | Onde é garantida | Evidência |
|---|---|---|
| `company_id` sempre implícito (contexto de empresa) | controllers + `company.context` | testes de isolamento por empresa |
| Categoria única por empresa sem diferenciar caixa | serviço (`assertUniqueName`) + índice único | `test_category_name_is_unique_per_company_but_reusable_across_companies` |
| Código de processo único por empresa, em maiúsculas | request + serviço | `test_store_process_uppercases_code_and_links_active_category`, `test_process_code_is_unique_per_company_and_reusable_across_companies` |
| Categoria de outro tenant ou inativa recusada em novo vínculo | `resolveCategory` | `test_process_rejects_category_from_another_company_and_inactive_category` |
| Processo mantém a própria categoria inativa na edição | `resolveCategory(..., currentCategoryId)` | `test_process_update_keeps_its_own_inactive_category` |
| Inativação de categoria/processo preserva vínculos | serviços de status | `test_category_inactivation_preserves_linked_processes`, `test_process_inactivation_keeps_operations_available` |
| Código de operação único dentro do processo e reutilizável em outro | request + `assertUniqueCode` | `test_operation_code_is_unique_within_process_and_reusable_in_another_process` |
| No máximo um recurso principal | `syncResources` | `test_operation_rejects_more_than_one_primary_resource` |
| Unidade do material herdada quando omitida | `syncMaterials` | `test_operation_material_unit_defaults_to_material_unit` |
| Vínculos de outro tenant recusados | `syncResources`/`syncMaterials` | `test_operation_rejects_links_from_another_company` |
| Recurso/material inativo não entra, mas o já vinculado é preservado | `syncResources`/`syncMaterials` + `formOptions` | `test_operation_rejects_new_inactive_links_but_preserves_existing_ones` |
| `PUT` re-sincroniza vínculos removendo os omitidos | `update` | `test_operation_update_resyncs_links_removing_omitted_ones` |
| Inativação em vez de exclusão, sem rota `DELETE` | rotas + serviços | `test_module_permission_is_required_and_no_delete_route_exists` |

---

## 5. Testes automatizados

`backend/tests/Feature/ProductiveProcessesModuleTest.php` — **19 métodos**, executados no ambiente isolado:

| Grupo | Testes |
|---|---|
| Categorias (3) | normalização + auditoria; unicidade por empresa/reuso entre empresas; inativação preservando processos |
| Processos (5) | código em maiúsculas + categoria ativa; unicidade por empresa; rejeição de categoria de outro tenant/inativa; manutenção de categoria inativa própria; inativação preservando operações |
| Operações (7) | persistência de tempos e vínculos com recurso principal; unidade herdada do material; unicidade de código no processo; rejeição de vínculos de outro tenant; rejeição de novos inativos preservando os existentes; recusa de mais de um principal; `PUT` re-sincronizando vínculos |
| Listagem e segurança (4) | filtros por processo/status/busca; isolamento por empresa; `/options` apenas com ativos + matriz de permissões; exigência de `module.permission` e ausência de `DELETE` |

Cada teste monta empresa, usuário, grupo, módulo e permissões por helpers próprios (`createProcessesUser` + `asUser`) dentro de `DatabaseTransactions`, cobrindo caminho feliz e erro de domínio com o status HTTP e a mensagem esperados.

---

## 6. Verificação técnica

### 6.1 Suítes (ambiente isolado, execução serial)

`infrastructure/tests/run-suites.sh suites` — `steps_failed=0 suite_exit=0`:

| Suite | Resultado |
|---|---|
| unit | `EXIT=0` — 19 testes, 292 asserções |
| feature | `EXIT=0` — 177 testes, 2.929 asserções |
| full | `EXIT=0` — 196 testes, 3.221 asserções |

As suítes de menu, materiais, recursos produtivos e contratos legados seguem verdes — a migration de navegação não alterou permissões existentes.

### 6.2 Frontend

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | `EXIT=0`, sem erros (executado após o build, para não colidir com a escrita de `.next/types`) |
| `npm run build` | `✓ Compiled successfully`, `EXIT=0` |
| Rotas geradas | `/operacoes-produtivas` 8,61 kB (139 kB First Load), `/processos-produtivos` 4,74 kB (136 kB), `/processos-produtivos/categorias` 4,21 kB (135 kB) |

### 6.3 Banco de dados e rotas (dev)

| Verificação | Resultado |
|---|---|
| `php -l` em `ProductiveProcesses/Routes/api.php` e no teste de feature | sem erros de sintaxe |
| `php artisan route:list --path=productive` | 29 rotas (21 novas + 8 de recursos produtivos), todas resolvidas |
| `php artisan migrate:status` (container backend) | 6 migrations do módulo com `[12] Ran` |

---

## 7. Homologação em navegador real

Roteiro executado por Chrome headless via CDP (`/tmp/gpros-base03-qa.mjs`), com login real na tela `/login` e o **mesmo usuário** que operaria o sistema. Nenhuma etapa usou SQL ou chamada direta à API para simular a interface: as chamadas REST aparecem apenas como conferência do que a tela persistiu.

| # | Verificação | Resultado |
|---|---|---|
| 1 | Tela de login renderizada (`title="Gpros - SaaS"`) | PASS |
| 2 | Login real pela interface → `/meu-trabalho`, empresa GPROS Gráfica (Teste) | PASS |
| 3 | Permissões do módulo (`view/create/update = true`, `delete = false` em ambos) | PASS |
| 4 | Menu lateral exibe **Processos de produção** e **Operações e acabamentos** | PASS — evidência 00 |
| 5 | Listagem de categorias renderizada em `/processos-produtivos/categorias` | PASS |
| 6 | Categoria cadastrada pela interface | PASS |
| 7 | Categoria persistida e listada com contagem de processos | PASS — evidência 01 |
| 8 | Aba interna navega de Categorias para Processos produtivos | PASS |
| 9 | Processo cadastrado pela interface | PASS |
| 10 | Processo persistido com categoria e status ativo | PASS |
| 11 | Listagem de processos exibe categoria e contagem de operações | PASS — evidência 02 |
| 12 | Operações abrem com o processo **pré-filtrado** por `process_id` | PASS |
| 13 | Formulário carrega o seletor de processo com opções | PASS (4 processos) |
| 14 | Linhas de vínculo carregam recursos, materiais e unidades | PASS (3 recursos, 10 materiais, 9 unidades) |
| 15 | Formulário herda o processo do filtro corrente | PASS |
| 16 | Operação cadastrada pela interface com recurso e material | PASS |
| 17 | Operação persistida com vínculos e tempos informados | PASS (1 recurso, 1 material, 15 min, 0,5 min) |
| 18 | Vínculos preservam quantidade, recurso principal e unidade | PASS (HML-BASE02 principal, HML-BASE01 qtd 2,5000, `unit`) |
| 19 | Listagem exibe a operação com a coluna **Vínculos** | PASS — evidência 03 |
| 20 | Modal de detalhes exibe recurso, material e tempos | PASS — evidência 04 |
| 21 | Edição pela interface altera apenas o tempo de preparação (15 → 18 min) | PASS |
| 22 | Diálogo de confirmação de inativação exibido | PASS — evidência 05 |
| 23 | Inativação preserva vínculos e marca status inativo | PASS (1 recurso, 1 material) |
| 24 | Reativação devolve a operação ao status ativo | PASS — evidência 06 |
| 25 | Nenhum erro de console durante a homologação | PASS (console limpo) |

**Resumo: 25/25 verificações OK** — log integral em `docs/reports/evidence/GRAF-BASE-03/verificacoes.txt`.

### 7.1 Evidências visuais

| Arquivo | Conteúdo |
|---|---|
| `00-menu-productive-processos.png` | Menu lateral com os dois novos itens sob Recursos produtivos |
| `01-categorias-cadastro-interface.png` | Categoria criada pela interface, com contagem de processos |
| `02-processo-produtivo-cadastrado.png` | Processo com categoria, ordem, contagem de operações e status |
| `03-operacao-cadastrada-vinculos.png` | Operação com tempos e resumo de vínculos na listagem |
| `04-modal-detalhes-operacao.png` | Modal de detalhes com recursos, materiais e tempos |
| `05-dialogo-inativacao-operacao.png` | `AlertDialog` de inativação com preservação de vínculos |
| `06-operacoes-listagem-final.png` | Listagem final após reativação |

---

## 8. Rastreabilidade — requisito → implementação → evidência

| Requisito (SPEC GRAF-BASE-03) | Implementação | Evidência |
|---|---|---|
| §3.6 navegação de processos e operações | `2026_10_20_190500_provision_productive_processes_navigation` + `Sidebar.tsx` | check 4 / imagem 00 |
| §4 API dos três recursos, sem `DELETE` | `ProductiveProcesses/Routes/api.php` (21 rotas) | `route:list` + teste de permissões |
| §5.1 categoria de processo | migration + serviço + request + presenter + tela de categorias | checks 5–8 / testes de categorias |
| §5.2 processo produtivo com categoria e ordem | migration + serviço + request + presenter + tela de processos | checks 9–12 / testes de processos |
| §5.3 operação com tempos e vínculos | migrations de operação/recursos/materiais + `ProductiveOperationService` + presenter + tela de operações | checks 12–24 / testes de operações |
| Integridade multiempresa | `company.context` + validações de empresa nos serviços | `test_records_are_isolated_per_company` |
| Padrão de grid do produto | `DataGrid` nas três listagens | imagens 01–03, 06 |
| Padrão de navegação interna | componente `Tabs` do ui-kit (`Categorias` / `Processos produtivos`) | check 8 |

---

## 9. Ressalvas e recomendações

### 9.1 Ajustes aplicados durante a homologação

- **Ícone dos novos itens de menu**: os slugs `productive.processes`/`productive.operations` não existiam no `iconMap` do `Sidebar` e cairiam no ícone genérico da raiz; foram mapeados para `QueueListIcon` e `WrenchScrewdriverIcon` (a imagem 00 já reflete o ajuste).
- **Eager loading do modal de detalhes**: `ProductiveOperationService::paginate()` passou a carregar `resourceLinks.resource` e `materialLinks.material`, eliminando N+1 ao abrir detalhes em uma página com 10 operações.
- **Roteiro de homologação**: a verificação dos seletores de recurso/material foi movida para depois da inclusão das linhas de vínculo — antes disso os selects ainda não existem no DOM. Ajuste do script de QA, não da aplicação.
- **Log do roteiro**: as mensagens de detalhe que citavam códigos fixos passaram a usar os códigos do conjunto corrente (`GPROS_B03_*`), para que o `verificacoes.txt` fique coerente com as capturas quando o roteiro é repetido com novos códigos.

### 9.2 Ressalvas cosméticas (não bloqueantes)

- O `DataGrid` de processos exibe a contagem de operações como texto ("1 operação"), com atalho para `/operacoes-produtivas?process_id=...`.
- O modal de detalhes reutiliza a grade do formulário; com muitas linhas de vínculo há rolagem interna (já prevista no CSS do modal).

### 9.3 Recomendações

1. **GRAF-BASE-04 (cálculo de custo)**: os vínculos já entregam `hourly_cost` do recurso e `reference_cost` do material; o custo da operação pode ser derivado de `setup_time_minutes`/`run_time_minutes` sem nova migration.
2. **Roteiros versionados**: `sequence` da operação dentro do processo já é a base de ordenação para uma futura evolução.
3. **Teste de contrato**: vale congelar o payload do presenter de operação (com `resources[]`/`materials[]`) em um teste de snapshot para proteger o frontend.

### 9.4 Fora de escopo (não executado)

- GRAF-BASE-04 (cálculo de custo da operação) e qualquer tela de orçamento/proposta.
- Versionamento de roteiros, tempos por quantidade e capacidade por operação.
- Importação/exportação de processos e operações.

---

## 10. Arquivos desta entrega

### 10.1 Backend (novos)

| Arquivo | Papel |
|---|---|
| `backend/app/Modules/ProductiveProcesses/Models/*.php` (5) | Categorias, processos, operações e as duas tabelas de vínculo |
| `backend/app/Modules/ProductiveProcesses/Services/*.php` (3) | `ProductiveProcessCategoryService`, `ProductiveProcessService`, `ProductiveOperationService` |
| `backend/app/Modules/ProductiveProcesses/Requests/*.php` (11) | Store/Update/Status/Index dos três recursos |
| `backend/app/Modules/ProductiveProcesses/Controllers/*.php` (3) | Endpoints REST + `permissions` + `options` |
| `backend/app/Modules/ProductiveProcesses/Presenters/*.php` (3) | Contratos de resposta |
| `backend/app/Modules/ProductiveProcesses/Routes/api.php` | 21 rotas do módulo |
| `backend/database/migrations-core/2026_10_20_190000…190500` (6) | Tabelas e provisionamento de navegação |
| `backend/tests/Feature/ProductiveProcessesModuleTest.php` | 19 testes de feature |

### 10.2 Frontend (novos/alterados)

| Arquivo | Papel |
|---|---|
| `frontend/services/productiveProcessService.ts` | Tipos, formatadores e três clientes REST |
| `frontend/app/(main)/processos-produtivos/categorias/page.tsx` | Tela de categorias |
| `frontend/app/(main)/processos-produtivos/page.tsx` | Tela de processos |
| `frontend/app/(main)/operacoes-produtivas/page.tsx` | Tela de operações (formulário, detalhes e status) |
| `frontend/components/layout/Sidebar.tsx` | Ícones dos novos itens de menu |

### 10.3 Documentação e evidências

| Arquivo | Papel |
|---|---|
| `docs/reports/GRAF-BASE-03-relatorio-entrega.md` | Este relatório |
| `docs/reports/evidence/GRAF-BASE-03/*.png` (7) | Capturas da homologação |
| `docs/reports/evidence/GRAF-BASE-03/verificacoes.txt` | Log 25/25 do roteiro |

---

## 11. Conclusão

A SPEC GRAF-BASE-03 está **CONCLUÍDA**. O produto passa a ter a cadeia técnica completa de produção — **categoria → processo → operação** — com vínculos de recursos produtivos e materiais, tempos de preparação/execução, ordenação por processo e navegação própria sob Recursos produtivos.

- Backend: 6 migrations aditivas no lote [12], 21 rotas protegidas por `module.permission`, sem exclusão física e com isolamento por empresa garantido no serviço.
- Frontend: três telas operáveis ponta a ponta com `DataGrid`, aba interna no padrão do produto, modal de detalhes e confirmação de status.
- Qualidade: 196 testes / 3.221 asserções verdes, `tsc --noEmit` e `next build` sem erros, `php -l`, `route:list` e `migrate:status` conferidos, **25/25** verificações de homologação em navegador real.

Nenhuma pendência bloqueante. A próxima SPEC (GRAF-BASE-04) **não** foi iniciada.

---

## Anexo A — Comandos de reprodução

```bash
# Suítes completas no ambiente isolado
infrastructure/tests/run-suites.sh suites

# Tipo e build do frontend (executar separadamente: o build reescreve .next/types)
cd frontend && npx tsc --noEmit
cd frontend && npm run build

# Sintaxe, rotas e migrations do módulo
cd backend && php -l app/Modules/ProductiveProcesses/Routes/api.php
cd backend && php -l tests/Feature/ProductiveProcessesModuleTest.php
cd backend && php artisan route:list --path=productive
docker exec gpros_grafica_dev_backend php artisan migrate:status

# Homologação em navegador real (Chrome/CDP em 127.0.0.1:9223, app em 127.0.0.1:8090)
node /tmp/gpros-base03-qa.mjs
```

O roteiro lê as credenciais de `~/.config/gpros-grafica-core/core-credentials.json` e grava as capturas em `docs/reports/evidence/GRAF-BASE-03/`. Para repetir a criação do zero, informe códigos novos:

```bash
GPROS_B03_CATEGORY='HML BASE03 Acabamento D' \
GPROS_B03_PROCESS='HMLB03D' \
GPROS_B03_OPERATION='HMLB03D-OP1' \
GPROS_B03_OPERATION_NAME='Acabamento final HML BASE03 D' \
node /tmp/gpros-base03-qa.mjs
```

