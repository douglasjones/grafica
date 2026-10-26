# GRAF-BASE-02 — MÁQUINAS E EQUIPAMENTOS (RECURSOS PRODUTIVOS)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-02 — Cadastro de máquinas e equipamentos produtivos (multiempresa) com histórico de custo hora-máquina |
| Módulo | Recursos produtivos (`productive`) > Máquinas e equipamentos (`productive.resources`) |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Entregável | Este arquivo (`docs/reports/GRAF-BASE-02-relatorio-entrega.md`) |
| Natureza | Implementação completa (backend + frontend + permissões + navegação + testes) |
| Resultado | **Concluído** — suíte completa verde (166 testes), `tsc --noEmit` e `next build` sem erros |
| Data | 20/10/2026 |

### 0.1 Ferramentas de análise utilizadas

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor |
| `codegraph explore "ProductiveResourceController ProductiveResourceService productiveResourceService ResourceForm"` (CLI — contingência prevista no `AGENTS.md`) | Executado; confirmou o grafo do módulo e os pontos de integração (Controller base, `MenuService`, páginas Next.js) |
| `codegraph status` | Indicou índice **desatualizado** (2 arquivos adicionados / 2 modificados) |
| `codegraph sync` | Executado: 21 arquivos sincronizados (19 adicionados, 2 modificados; 376 nós) — índice atualizado antes das conclusões |
| Leitura direta / busca convencional | Somente para complementar o que o índice não cobre (migrations, rotas, JSX das páginas, requests) |

### 0.2 Convenção de referências

- `§<número>` = seção da especificação GRAF-BASE-02 (referenciada nos comentários do código).
- Seções numeradas deste documento = conteúdo efetivamente entregue.

### 0.3 Observação sobre a especificação

Não existe arquivo de SPEC de GRAF-BASE-02 versionado em `docs/` neste repositório (o texto de referência está citado nos comentários de código como “SPEC GRAF-BASE-02 §3.2/§3.4/§4”). Os cenários de teste foram derivados do contrato implementado e das convenções já vigentes em GRAF-BASE-01 (materiais), mantendo paridade de comportamento: multiempresa, código único por empresa, ausência de exclusão física e histórico de custo append-only.

---

## 1. Escopo entregue

1. **Cadastro de máquinas e equipamentos** (`productive_resources`): código, nome, descrição, tipo, fabricante, modelo, número de série, capacidade nominal por hora + unidade, custo hora-máquina, data de vigência do custo, status e observações.
2. **Histórico de custo append-only** (`productive_resource_cost_history`): cada mudança de `hourly_cost` gera um registro imutável com `previous_cost`, `new_cost`, autor (`user_id`) e `changed_at`; nenhum caminho de código atualiza ou remove registros do histórico.
3. **Auditoria**: `created_by` / `updated_by` no recurso e `AuditLogService` nas operações de criação, atualização, mudança de status e registro de custo.
4. **Permissões por funcionalidade**: `productive.resources` com escopos `view` / `create` / `update` (sem `delete` operacional) e endpoint `GET /permissions`.
5. **Navegação**: item “Máquinas e equipamentos” sob o agrupador “Recursos produtivos”, rota `/recursos-produtivos`, provisionado pelo `CoreModuleSeeder` e por migration idempotente para bancos já instalados.
6. **Frontend** (Next.js App Router): listagem com busca/filtros/ordenação/paginação em `DataGrid`, formulário de criação/edição, inativação/reativação com confirmação e tela de histórico de custo somente leitura.

**Fora de escopo (e não implementado):** exclusão física, apontamento de produção, manutenção preventiva, depreciação, custo por hora por operador, integração com propostas e movimentação de estoque.

---

## 2. Modelagem física

Migrations criadas em `backend/database/migrations-core` (caminho operacional obrigatório; `backend/database/migrations` permanece congelado):

| Arquivo | Objeto | Destaques |
|---|---|---|
| `2026_10_20_170000_create_productive_resources_table.php` | `productive_resources` | `company_id` (FK `companies`, cascade); `code` (40); `name` (150); `description` (500); `type` enum(`prepress`,`digital_printing`,`offset_printing`,`large_format`,`cutting`,`finishing`,`binding`,`other`) default `other`; `manufacturer`/`model` (100); `serial_number` (60); `capacity_per_hour` decimal(12,2) nullable; `capacity_unit` enum(`sheets`,`impressions`,`linear_meters`,`square_meters`,`units`) nullable; `hourly_cost` decimal(15,4) default 0; `cost_updated_at` date nullable; `status` enum(`active`,`inactive`); `notes` TEXT; `created_by`/`updated_by` (FK `users`, `nullOnDelete`); timestamps; `softDeletes`. **UNIQUE** `(company_id, code)`; **INDEX** `(company_id, name)`, `(company_id, status)`, `(company_id, type)` |
| `2026_10_20_170100_create_productive_resource_cost_history_table.php` | `productive_resource_cost_history` | `company_id` (FK), `productive_resource_id` (FK cascade), `previous_cost` decimal(15,4) nullable, `new_cost` decimal(15,4), `user_id` (FK `users`, `nullOnDelete`), `changed_at` timestamp, timestamps; **INDEX** `(company_id, productive_resource_id, changed_at)` |
| `2026_10_20_170200_provision_productive_resources_navigation.php` | dados de navegação | Cria/atualiza a funcionalidade nível 3 `productive.resources` (nome “Máquinas e equipamentos”, rota `/recursos-produtivos`, ordem 3) sob o agrupador `productive` (criado se ausente) e **replica as permissões** de `productive.materials` (fallbacks `commercial.catalog` e `commercial.customers`) para o novo escopo. Idempotente (`updateOrInsert`); `down()` remove permissões e a funcionalidade criada |

**Garantias estruturais:** `company_id` em todas as tabelas; unicidade sempre escopada por empresa; nenhuma exclusão física (`SoftDeletes` + inativação); histórico somente inserção (append-only garantido pelo Service — não há `update`/`delete` no model de histórico).


---

## 3. Backend

### 3.1 Estrutura do módulo

`backend/app/Modules/ProductiveResources/`

| Camada | Arquivos |
|---|---|
| Controllers | `ProductiveResourceController.php` |
| Models | `ProductiveResource.php`, `ProductiveResourceCostHistory.php` |
| Requests | `ProductiveResourceIndexRequest`, `StoreProductiveResourceRequest`, `UpdateProductiveResourceRequest`, `UpdateProductiveResourceStatusRequest`, `ProductiveResourceCostHistoryIndexRequest` |
| Services | `ProductiveResourceService.php` |
| Presenters | `ProductiveResourcePresenter.php`, `ProductiveResourceCostHistoryPresenter.php` |
| Routes | `Routes/api.php` |

O `bootstrap/app.php` carrega automaticamente `app/Modules/*/Routes/api.php` (`glob`), portanto **não foi necessária alteração no bootstrap** para registrar o módulo.

### 3.2 Rotas (prefixo `api/v1/productive-resources`)

Middleware comum: `token.expiration`, `auth:sanctum`, `company.context`, `password.changed`.

| Método | Caminho | Permissão | Ação |
|---|---|---|---|
| GET | `/permissions` | `productive.resources,view` | `permissions` |
| GET | `/options` | `productive.resources,view` | `options` (ativos, ordem alfabética) |
| GET | `/` | `productive.resources,view` | `index` (filtros + paginação) |
| POST | `/` | `productive.resources,create` | `store` |
| GET | `/{id}` | `productive.resources,view` | `show` (`whereNumber('id')`) |
| GET | `/{id}/cost-history` | `productive.resources,view` | `costHistory` (paginado) |
| PUT | `/{id}` | `productive.resources,update` | `update` |
| PATCH | `/{id}/status` | `productive.resources,update` | `updateStatus` |

- **Não existe rota `DELETE`**: o encerramento de uso do equipamento é a inativação (`PATCH .../status`), validada no `UpdateProductiveResourceStatusRequest`.
- `/permissions` e `/options` são declarados antes de `/{id}` para não serem capturados como identificador numérico.

### 3.3 Regras de negócio (Service)

| Regra | Implementação |
|---|---|
| Tenant pelo contexto | `company_id` vem do `company.context` (`$request->attributes`); o payload nunca informa empresa. Toda consulta usa `forCompany($companyId)` — `index`, `show`, `update`, `updateStatus` e `costHistory` não atravessam empresas |
| Normalização do código | `normalizeCode()` → `mb_strtoupper(trim())`; o código é persistido normalizado e comparado sem diferenciar caixa/espaços |
| Unicidade por empresa | `assertUniqueCode()` (com `ignoreId` na atualização) + índice único `(company_id, code)`; violação de índice é convertida em mensagem amigável (`throwFriendlyDuplicateCode`) |
| Capacidade | Normalizada para 2 casas; `capacity_unit` é obrigatória quando `capacity_per_hour` é informada (`required_with`) e restrita ao enum do domínio |
| Custo | `hourly_cost` normalizado para 4 casas decimais; a data de vigência (`cost_updated_at`) só é sobrescrita quando o custo muda (ou quando informada explicitamente) |
| Histórico append-only | `recordCostHistory()` só é chamado quando `decimal($cost) !== decimal($previousCost)`; na criação registra `previous_cost = null` → primeiro custo. Não há `update`/`delete` no model de histórico |
| Sem exclusão | `updateStatus()` altera `status` preservando histórico e auditoria; não há método de remoção no Service/Controller |
| Auditoria | `AuditLogService` registra `productive_resource.created`, `productive_resource.updated` (inclui mudança de custo, com antes/depois) e `productive_resource.status_changed` |
| Filtros e ordenação | `search` (código, nome, descrição, fabricante, modelo), `status`, `type`, `capacity_unit`; `sort` restrito a `code,name,hourly_cost,created_at,status`; `direction` `asc`/`desc`; `per_page` 1–100 (padrão 10) |

### 3.4 Contrato de resposta

O `ProductiveResourcePresenter` entrega `type_label`, `status_label`, `capacity_unit_label`, `capacity_per_hour` (string decimal 2 casas), `hourly_cost` (**string decimal 4 casas**, ex. `"185.7500"`), `cost_updated_at` (`Y-m-d`) e `cost_history_count` (via `withCount`). O `ProductiveResourceCostHistoryPresenter` entrega `previous_cost`, `new_cost`, `variation_percent` (nulo no primeiro registro), `changed_at`, `user: {id, name}` e `created_at`. Listagens retornam `{ data, meta }` com `current_page`, `per_page`, `total`, `last_page`, `from`, `to`.

### 3.5 Correção aplicada na validação de atualização

`UpdateProductiveResourceRequest` originalmente tentava ignorar o próprio registro via `$this->route('productive_resource')`, mas o parâmetro da rota é `{id}` — a regra `unique` acabava comparando o código com ele mesmo e a atualização retornava **422** (“Já existe um recurso produtivo com este código nesta empresa”). Correção: o request resolve o identificador por `$this->route('id')` (com fallback para model binding, caso a rota passe a usar `Route::model`) e a empresa ativa por `$this->attributes->get('company_id')` (fallback `user->company_id`). O mesmo resolvedor de empresa foi aplicado ao `StoreProductiveResourceRequest` para manter o escopo do tenant alinhado ao `company.context`.

---

## 4. Frontend

### 4.1 Contrato tipado

`frontend/services/productiveResourceService.ts` (363 linhas) centraliza:

- tipos `ProductiveResource`, `ProductiveResourcePayload`, `ProductiveResourceCostHistoryEntry`, `ProductiveResourceAbilities`, `ProductiveResourceListFilters`/`Result` e os enums `ProductiveResourceStatus`, `ProductiveResourceType`, `CapacityUnit`;
- listas de opções (`PRODUCTIVE_RESOURCE_TYPE_OPTIONS`, `CAPACITY_UNIT_OPTIONS`, `PRODUCTIVE_RESOURCE_STATUS_OPTIONS`);
- formatadores `formatHourlyCost` (2–4 casas, pt-BR), `formatCapacity`, `formatResourceDate` (`dd/mm/aaaa`), `formatVariationPercent` (sinal explícito) e `parseDecimalInput` (aceita `12,75`, `12.75` e milhar `1.234,50`);
- `productiveResourceService` com `list`, `get`, `create`, `update`, `updateStatus`, `options`, `permissions` e `costHistory`, filtrando parâmetros vazios antes do envio.

`company_id` nunca é enviado pelo cliente; o custo trafega como string decimal do backend e é convertido para número apenas no payload de escrita.

### 4.2 Rotas de interface

| Rota | Arquivo | Conteúdo |
|---|---|---|
| `/recursos-produtivos` | `app/(main)/recursos-produtivos/page.tsx` (562 linhas) | Listagem com `DataGrid` |
| `/recursos-produtivos/novo` | `.../novo/page.tsx` | `ResourceForm mode="create"` |
| `/recursos-produtivos/[id]` | `.../[id]/page.tsx` | Carrega o recurso e abre `ResourceForm mode="edit"` |
| `/recursos-produtivos/[id]/custos` | `.../[id]/custos/page.tsx` (287 linhas) | Histórico de custo somente leitura |

Todas as páginas usam `Suspense` em volta do conteúdo que consome `useSearchParams` (exigência do App Router para prerender) e `ContextualBreadcrumbBar` com `origin` (`?from=`) preservado.

### 4.3 Listagem

- `DataGrid` (`components/ui/DataGrid.tsx`) com colunas: Recurso produtivo (nome + código), Tipo, Fabricante/modelo, Capacidade (valor · unidade), Custo hora-máquina, Vigência do custo, Histórico, Status (badge) e Ações.
- Busca com debounce e filtros de `status`, `type` e `capacity_unit`; página e itens por página (10/25/50/100) reenviados ao backend, com metadados de paginação vindos da API.
- Ações por linha: histórico de custo, editar e inativar/reativar (com diálogo de confirmação e mensagem de sucesso); ações condicionadas às habilidades retornadas por `GET /permissions`.
- Acesso tolerante: se o menu já libera `productive`/`productive.resources`, a tela mantém a leitura mesmo quando o endpoint de permissões nega `view`; erros são exibidos em `alert` sem quebrar a página.
- Flash de sucesso lido de `?status=` ao voltar do formulário.

### 4.4 Formulário (`ResourceForm.tsx`, 685 linhas)

Seções “Identificação” (código, nome, tipo, status), “Equipamento” (fabricante, modelo, número de série, descrição), “Capacidade e custo hora-máquina” (capacidade por hora, unidade, custo, data de vigência) e “Observações”. Validações no cliente espelham o backend (código/nome obrigatórios, custo numérico ≥ 0, capacidade numérica ≥ 0 com unidade obrigatória quando informada), erros de API são mapeados por campo (`errors.code`, etc.) e o botão de salvar é bloqueado durante o envio. Na edição há atalho para o histórico de custo e resumo do custo atual/vigência. Acesso exige `create` (novo) ou `update` (edição), verificado via `GET /permissions`.

### 4.5 Histórico de custo

`DataGrid` somente leitura com colunas de alteração, custo anterior, novo custo, variação percentual (`+`/`-`), autor e data/hora; ordenação do mais recente para o mais antigo (backend), paginação de servidor (10/25/50/100) e botão de recarga. Um `alert` fixa a regra append-only e o botão “Editar recurso” leva ao formulário.

### 4.6 Navegação lateral

`components/layout/Sidebar.tsx`: `iconForSlug` passou a mapear `productiveresources` (e `productive`/`productive.materials`/`productive.materialcategories`) para `CubeIcon`, garantindo ícone ao item “Máquinas e equipamentos” em `/recursos-produtivos`. `Sidebar.module.css` recebeu apenas ajuste de consistência visual do grupo.

---

## 5. Permissões e navegação

| Ponto | Implementação |
|---|---|
| Funcionalidade | `productive.resources` — “Máquinas e equipamentos”, nível 3, `is_permissionable = true`, `is_active = true`, rota `/recursos-produtivos`, ordem 3 |
| Agrupador | `productive` — “Recursos produtivos”, nível 2, `route = null` (não navegável), ordem 3 |
| Seeder | `database/seeders/CoreModuleSeeder.php`: entrada `['Máquinas e equipamentos', 'productive.resources', 3, '/recursos-produtivos']` no grupo `productive` |
| Migration | `2026_10_20_170200_provision_productive_resources_navigation.php`: `updateOrInsert` idempotente + replicação de permissões de `productive.materials` (fallbacks `commercial.catalog`, `commercial.customers`) para não retirar acesso de perfis existentes |
| Provisionamento | `CoreProvisionSeeder` concede `can_view/create/update/delete` ao grupo administrativo para **todos** os módulos ativos e permissionáveis, exceto os exclusivos do Cpainel (`CPANEL_SLUGS`) — nenhuma alteração foi necessária. Verificado no banco de testes após `gpros:provision-core`: `productive.resources` com `can_view = can_create = can_update = 1` |
| Enforcement | Middleware `module.permission:productive.resources,{view|create|update}` em cada rota; `GET /permissions` devolve `view`, `create`, `update` e `delete = false` (não há exclusão) |
| Sidebar | Item renderizado a partir da árvore de módulos do `MenuService`; ícone `CubeIcon` via `iconForSlug` |
| Teste de regressão | `BusinessDomainLegacyRemovalTest::CORE_MODULE_SLUGS` atualizado com `productive.resources` (o teste garante o conjunto exato de módulos estruturais após o saneamento) |

---

## 6. Testes e evidências

### 6.1 Suíte de feature do módulo

`backend/tests/Feature/ProductiveResourcesModuleTest.php` — **17 testes / 159 asserções**, executados no container isolado `gpros-grafica-tests`:

| # | Cenário |
|---|---|
| 1 | Cadastro persiste recurso normalizado (código em maiúsculas, custo 4 casas), com histórico inicial (`previous_cost = null`) e auditoria (`created_by`) |
| 2 | Código único por empresa ignorando caixa e espaços (segundo cadastro retorna 422 com mensagem amigável) |
| 3 | Código pode se repetir em empresas diferentes |
| 4 | Capacidade exige unidade quando informada e rejeita unidade desconhecida |
| 5 | Atualização com mudança de custo anexa novo registro e preserva os anteriores |
| 6 | Atualização sem mudança de custo não anexa histórico |
| 7 | Inativação preserva histórico e remove o recurso de `/options` |
| 8 | Listagem com `search`, `status`, `type` e paginação (metadados) |
| 9 | `index` e `show` isolados por empresa |
| 10 | `update` e `PATCH .../status` isolados por empresa |
| 11 | `view` obrigatório para `index`, `options` e `permissions` (403 sem permissão) |
| 12 | `create` e `update` exigidos respectivamente para cadastro e alteração/status (403, sem gravação) |
| 13 | `GET /permissions` reporta as habilidades do usuário |
| 14 | Não existe `DELETE` (405) e o registro nunca é removido fisicamente |
| 15 | `cost-history` paginado do mais recente ao mais antigo, com autor e variação percentual (primeiro registro sem anterior) |
| 16 | `/options` lista apenas ativos em ordem alfabética |
| 17 | `CoreModuleSeeder` provisiona a navegação (`productive` sem rota + `productive.resources` ativo, permissionável, com rota) |


### 6.2 Regressão completa (ambiente isolado)

Comando: `infrastructure/tests/run-suites.sh suites` (modo oficial; container/banco exclusivos de teste).

```
unit     EXIT=0 DURATION=1s  OK (19 tests, 288 assertions)
feature  EXIT=0 DURATION=10s OK (147 tests, 2447 assertions)
full     EXIT=0 DURATION=11s OK (166 tests, 2735 assertions)
steps_failed=0 suite_exit=0 suites_ran=1
```

### 6.3 Verificações estáticas e de build

| Verificação | Resultado |
|---|---|
| `php -l` nos arquivos PHP criados/alterados (requests, service, controller, presenters, models, migrations, seeders, testes) | Sem erros de sintaxe |
| `npx tsc --noEmit` (frontend) | `TSC_EXIT=0` (sem erros) |
| `npx next build` (frontend) | `✓ Compiled successfully`; 35 rotas geradas, incluindo `/recursos-produtivos` (5,68 kB), `/recursos-produtivos/[id]`, `/recursos-produtivos/[id]/custos` e `/recursos-produtivos/novo` |
| Provisionamento no banco de testes | `group_module_permissions` contém `productive`, `productive.material_categories`, `productive.materials` e **`productive.resources`** com `can_view/can_create/can_update = 1` |

---

## 7. Arquivos entregues

| Tipo | Caminho |
|---|---|
| Migration | `backend/database/migrations-core/2026_10_20_170000_create_productive_resources_table.php` |
| Migration | `backend/database/migrations-core/2026_10_20_170100_create_productive_resource_cost_history_table.php` |
| Migration | `backend/database/migrations-core/2026_10_20_170200_provision_productive_resources_navigation.php` |
| Backend | `backend/app/Modules/ProductiveResources/**` (Controller, Models, Requests, Service, Presenters, Routes) |
| Seeder | `backend/database/seeders/CoreModuleSeeder.php` (entrada da navegação) |
| Teste | `backend/tests/Feature/ProductiveResourcesModuleTest.php` (novo, 17 testes) |
| Teste | `backend/tests/Feature/BusinessDomainLegacyRemovalTest.php` (lista de módulos estruturais atualizada) |
| Frontend | `frontend/services/productiveResourceService.ts` |
| Frontend | `frontend/app/(main)/recursos-produtivos/page.tsx` |
| Frontend | `frontend/app/(main)/recursos-produtivos/ResourceForm.tsx` |
| Frontend | `frontend/app/(main)/recursos-produtivos/novo/page.tsx` |
| Frontend | `frontend/app/(main)/recursos-produtivos/[id]/page.tsx` |
| Frontend | `frontend/app/(main)/recursos-produtivos/[id]/custos/page.tsx` |
| Frontend | `frontend/components/layout/Sidebar.tsx` / `Sidebar.module.css` (ícone do item) |
| Documento | `docs/reports/GRAF-BASE-02-relatorio-entrega.md` (este arquivo) |

---

## 8. Decisões, limites e observações

1. **Sem exclusão por decisão de produto.** O ciclo de vida do equipamento termina em inativação (`PATCH /status`); a rota `DELETE` não é registrada e a suíte verifica 405. O `ProductiveResource` usa `SoftDeletes`, mas nenhum fluxo operacional o aciona.
2. **`company_id` é sempre server-side.** Nenhum request aceita empresa no payload; o tenant vem do `company.context` e todas as consultas são escopadas por `forCompany()`.
3. **Histórico append-only.** Só existe inserção; a tela de histórico é somente leitura. O primeiro registro (cadastro) tem `previous_cost = null` e `variation_percent = null`.
4. **Custo em string decimal.** O backend devolve `hourly_cost` com 4 casas (`"185.7500"`) e o frontend formata em pt-BR sem perder precisão; a conversão para número ocorre apenas no payload de escrita.
5. **Correção de defeito encontrada pela suíte.** O `unique` de atualização comparava o código com o próprio registro (o parâmetro de rota `{id}` não era lido) e bloqueava qualquer edição; corrigido em `UpdateProductiveResourceRequest` (§3.5) e coberto pelos testes 5, 6 e 15.
6. **Especificação não versionada.** Não há `docs/specs` nem arquivo de SPEC GRAF-BASE-02 no repositório; os requisitos foram lidos dos comentários de contrato do módulo e das convenções de GRAF-BASE-01. Recomenda-se versionar a SPEC para rastreabilidade formal.
7. **Escopo de testes.** As suítes rodaram apenas no ambiente isolado (`gpros-grafica-tests`), conforme `AGENTS.md`; nenhuma migração, seed ou comando foi executado nos bancos de desenvolvimento.
8. **Estado do Git.** As alterações estão no working tree, sem commit (nenhuma operação de Git foi executada nesta tarefa). `BusinessDomainLegacyRemovalTest.php` e a migration de navegação de materiais aparecem como arquivos ainda não rastreados; os relatórios em `docs/reports/` (incluindo este) também estão fora do índice do Git local.
9. **GRAF-BASE-03 não iniciado**, conforme delimitação da tarefa.
