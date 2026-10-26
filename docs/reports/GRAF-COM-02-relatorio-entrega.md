# GRAF-COM-02 — Relatório de entrega (catálogo comercial: itens e categorias)

**Data:** 20/10/2026
**Executor:** Cline (Skill `senior-fullstack-developer`)
**Resultado:** **CONCLUÍDO sem STOP** — backend, banco, provisionamento de menu, frontend e suíte de testes
do catálogo comercial entregues e validados
**Prioridade atendida:** `http://127.0.0.1:8090/catalogo` e `/catalogo/categorias` operacionais no ambiente
de desenvolvimento, com migrations aplicadas e permissões replicadas para o perfil Administrador

---

## 1. Objetivo

Entregar o cadastro comercial de **catálogo** do GPROS Gráfica (SPEC GRAF-COM-02):

- **categorias** de catálogo (`/catalogo/categorias`);
- **itens** de catálogo (`/catalogo`), com modalidade (`standardized`/`customizable`), unidade de medida,
  categoria obrigatória e **características técnicas** relacionais (nome, obrigatoriedade e opções de valor);
- ciclo de vida por **status** (`active`/`inactive`), sem exclusão física;
- **isolamento por empresa** em todas as leituras e escritas, resolvido pelo token (`CompanyContext`);
- **auditoria** de criação, atualização e mudança de status;
- **permissões** próprias (`commercial.catalog` e `commercial.categories`) e navegação sob o agrupador
  `commercial`.

---

## 2. Entregas

### 2.1 Banco de dados (`backend/database/migrations-core`)

| Migration | Conteúdo |
|---|---|
| `2026_10_20_140000_create_catalog_categories_table` | `catalog_categories` (`company_id`, `name`, `description`, `status`, auditoria de usuário e timestamps) |
| `2026_10_20_140100_create_catalog_items_table` | `catalog_items` (`company_id`, `catalog_category_id`, `code`, `name`, `description`, `modality`, `unit`, `notes`, `status`) |
| `2026_10_20_140200_create_catalog_item_attributes_table` | `catalog_item_attributes` (`catalog_item_id`, `name`, `is_required`, `position`) |
| `2026_10_20_140300_create_catalog_attribute_options_table` | `catalog_attribute_options` (`catalog_item_attribute_id`, `value`, `position`) |
| `2026_10_20_140400_provision_commercial_catalog_navigation` | provisão idempotente do menu (`commercial.catalog`, `commercial.categories`) e **réplica** das permissões de `commercial.customers` para as duas novas funcionalidades |

Todas as migrations novas do produto ficam no diretório operacional `migrations-core` (SPEC M3.2);
`backend/database/migrations` permanece congelado.


### 2.2 Backend (`backend/app`)

| Camada | Arquivos |
|---|---|
| Models | `CatalogCategory`, `CatalogItem`, `CatalogItemAttribute`, `CatalogAttributeOption` |
| Services | `CatalogCategoryService` (279 linhas), `CatalogItemService` (471 linhas) |
| Controllers | `CatalogCategoryController`, `CatalogItemController` (`index`, `show`, `store`, `update`, `updateStatus`, `options`, `permissions`) |
| Requests | `CatalogCategoryIndexRequest`, `CatalogItemIndexRequest`, `StoreCatalogCategoryRequest`, `UpdateCatalogCategoryRequest`, `UpdateCatalogCategoryStatusRequest`, `StoreCatalogItemRequest`, `UpdateCatalogItemRequest`, `UpdateCatalogItemStatusRequest` |
| Presenters | `CatalogCategoryPresenter`, `CatalogItemPresenter` |
| Rotas | `App\Modules\Commercial\Routes\api.php` (grupo `api/v1/catalog`) |
| Provisionamento | `database/seeders/CoreModuleSeeder.php` (`commercial` → `customers`/`catalog`/`categories`) |

### 2.3 Rotas publicadas (`auth:sanctum` + `company.context` + `module.permission`)

```
GET    /api/v1/catalog/categories
GET    /api/v1/catalog/categories/options
GET    /api/v1/catalog/categories/permissions
POST   /api/v1/catalog/categories
GET    /api/v1/catalog/categories/{id}
PUT    /api/v1/catalog/categories/{id}
PATCH  /api/v1/catalog/categories/{id}/status

GET    /api/v1/catalog/items
GET    /api/v1/catalog/items/options
GET    /api/v1/catalog/items/permissions
POST   /api/v1/catalog/items
GET    /api/v1/catalog/items/{id}
PUT    /api/v1/catalog/items/{id}
PATCH  /api/v1/catalog/items/{id}/status
```

Cada verbo usa a habilidade correspondente de `commercial.catalog` ou `commercial.categories`
(`view`/`create`/`update`); `options` e `permissions` exigem apenas `view`.

### 2.4 Frontend (`frontend`)

| Arquivo | Papel |
|---|---|
| `services/catalogService.ts` (332 linhas) | contrato tipado: status, modalidade, unidade, categoria, item, atributos/opções; `catalogItemService` e `catalogCategoryService` (`list`, `show`, `create`, `update`, `updateStatus`, `options`, `permissions`) |
| `app/(main)/catalogo/page.tsx` (547 linhas) | listagem de itens com `DataGrid`, busca, filtros (`status`, `modality`, `unit`, `catalog_category_id`), paginação de servidor, ações de status/edição e guarda por permissão (`ForbiddenAccess`) |
| `app/(main)/catalogo/categorias/page.tsx` (640 linhas) | listagem de categorias com `DataGrid`, busca, filtro de status, paginação, criação/edição em diálogo e ativação/inativação |
| `app/(main)/catalogo/CatalogItemForm.tsx` (858 linhas) | formulário do item (dados gerais + editor de características técnicas com opções), reutilizado em `novo` e `[id]` |
| `app/(main)/catalogo/novo/page.tsx` | entrada de criação |
| `app/(main)/catalogo/[id]/page.tsx` | edição por id, com `ContextualBreadcrumbBar` |

Padrões do produto respeitados: `components/ui/DataGrid` como grid oficial, `components/ui/Tabs` para a
navegação interna (mesmo componente usado em `/clientes`, `/usuarios`, `/perfis` e `/configuracoes`),
`AlertDialog` para confirmação de mudança de status, `IconActionButton` para ações de linha e
`ContextualBreadcrumbBar` para o contexto de navegação.

> Observação de conformidade: o `AGENTS.md` cita o padrão `cpanel-tabs`/`cpanel-tab` de
> `frontend/styles/ui-kit.css`; esse conjunto de classes **não existe** neste repositório. O padrão real
> do produto é o componente `components/ui/Tabs` (estado ativo com fundo preenchido e contraste), que foi
> o utilizado — exatamente como nas telas citadas acima.

### 2.5 Menu e provisionamento

- `CoreModuleSeeder` (fonte de verdade do provisionamento) passa a declarar `commercial.catalog`
  (`Catálogo` → `/catalogo`, ordem 2) e `commercial.categories` (`Categorias` → `/catalogo/categorias`,
  ordem 3) sob o agrupador `commercial` (rota `null`, nível 2).
- A migration `2026_10_20_140400_provision_commercial_catalog_navigation` espelha o seeder em bancos já
  instalados e replica as capacidades (`view`/`create`/`update`/`delete`) de `commercial.customers` para
  as duas funcionalidades, evitando perda de acesso de perfis que já operavam o Comercial.
- `frontend/lib/navigation.ts` **não** precisou de alteração: o menu lateral é servido por
  `/api/v1/me/modules` (fonte dinâmica) e os novos itens aparecem automaticamente.


---

## 3. Regras implementadas

### 3.1 Categorias

| Regra | Implementação |
|---|---|
| Nome obrigatório (máx. 120) | `StoreCatalogCategoryRequest`/`UpdateCatalogCategoryRequest`, com `trim` em `prepareForValidation` |
| Unicidade por empresa, sem diferenciar caixa e espaços | `CatalogCategoryService::assertUniqueName` → `LOWER(TRIM(name)) = mb_strtolower(trim($name))` com filtro de `company_id` e ignorando a própria linha na atualização |
| Mesmo nome em empresas diferentes permitido | consulta sempre limitada a `company_id` resolvido pelo `CompanyContext` |
| Status `active`/`inactive` com `PATCH .../status` | `UpdateCatalogCategoryStatusRequest` + auditoria `catalog_category.status_changed` |
| Inativação **não** cascateia para itens | mudança restrita à linha da categoria; itens preservam vínculo e status (coberto por teste) |
| Auditoria | `catalog_category.created`, `catalog_category.updated`, `catalog_category.status_changed` (antes/depois) |

### 3.2 Itens

| Regra | Implementação |
|---|---|
| Categoria obrigatória e **da própria empresa** | `catalog_category_id` validado no request + `CatalogItemService` rejeita categoria de outra empresa (`422`) |
| `code` normalizado em maiúsculas | `prepareForValidation` (`mb_strtoupper(trim())`) e serviço; regex `^[A-Z0-9][A-Z0-9._\-/]*$` |
| Unicidade de `code` por empresa, sem diferenciar caixa | `LOWER(TRIM(code))` + `company_id` (teste cobre minúsculas/espacos) |
| Modalidade e unidade fechadas | `standardized`/`customizable`; `unit`, `thousand`, `square_meter`, `linear_meter`, `service` |
| Características técnicas relacionais | `catalog_item_attributes` + `catalog_attribute_options`, com `position` preservando a ordem enviada |
| Nomes de características duplicados | rejeitados com `422` (comparação normalizada no serviço) |
| Sincronização em `PUT` preservando ids | atributos/opções existentes são atualizados no lugar; removidos são excluídos; novos são criados |
| Mudança de status preserva atributos e categoria | `PATCH .../status` altera apenas `status` |
| Auditoria | `catalog_item.created`, `catalog_item.updated`, `catalog_item.status_changed` |

### 3.3 Tenancy, permissões e menu

| Regra | Implementação |
|---|---|
| `company_id` nunca vem do payload | `CompanyContext` define `company_id` no request; services recebem o id explicitamente |
| Leitura cruzada bloqueada | listagens filtram por `company_id`; `show`/`status` de outro tenant retornam `404` |
| Permissões por funcionalidade | middleware `module.permission:commercial.catalog,{ability}` e `...categories...`; `403` sem habilidade |
| Endpoint de abilities | `GET .../permissions` devolve `view`/`create`/`update`/`delete` calculados por `PermissionService` |
| Menu | `/api/v1/me/modules` expõe `commercial` com os filhos `customers`, `catalog` e `categories` |


---

## 4. Contrato da API

### 4.1 Categoria — `POST` / `PUT /api/v1/catalog/categories`

```json
{
  "name": "Impressos",
  "description": "Papelaria e materiais impressos",
  "status": "active"
}
```

Resposta (`show`, `create`, `update`): `id`, `name`, `description`, `status`, `items_count`,
`created_at`, `updated_at`.

Mudança de status: `PATCH /api/v1/catalog/categories/{id}/status` → `{ "status": "inactive" }`.

### 4.2 Item — `POST` / `PUT /api/v1/catalog/items`

```json
{
  "catalog_category_id": 12,
  "code": "crt-001",
  "name": "Cartão de visita 9x5",
  "description": "Couché 300g, 4x4 cores",
  "modality": "customizable",
  "unit": "thousand",
  "status": "active",
  "notes": "Acabamento opcional",
  "attributes": [
    {
      "name": "Acabamento",
      "is_required": true,
      "options": ["Sem acabamento", "Laminação fosca", "Laminação brilhante"]
    }
  ]
}
```

Regras de payload: `code` é aceito em minúsculas no transporte e normalizado para maiúsculas;
`attributes[].id` e `attributes[].options[].id` permitem atualização no lugar; o campo `company_id`
é ignorado/recusado pela ausência de regra (o tenant vem do token).

Resposta (`show`): dados do item + `catalog_category` (`id`, `name`, `status`) + `attributes`
(`id`, `name`, `is_required`, `position`, `options[]` com `id`, `value`, `position`).

### 4.3 Listagens

| Recurso | Filtros | Ordenação | Paginação |
|---|---|---|---|
| `/catalog/categories` | `search` (nome/descrição), `status` | `name`, `created_at`, `status` (`direction`) | `page`, `per_page` (1–100) |
| `/catalog/items` | `search` (código/nome/descrição), `status`, `modality`, `unit`, `catalog_category_id` | `code`, `name`, `created_at`, `status` | `page`, `per_page` (1–100) |

Resposta paginada: `data[]`, `meta` (`current_page`, `per_page`, `total`, `last_page`, `from`, `to`) —
exatamente o formato consumido por `emptyCatalogMeta()` no frontend.

### 4.4 Códigos de erro

| Código | Situação |
|---|---|
| `401` | token ausente/inválido |
| `403` | sem permissão na funcionalidade, sem acesso à empresa, empresa suspensa ou token sem empresa |
| `404` | registro inexistente **ou de outra empresa** |
| `422` | validação, nome de categoria duplicado na empresa, `code` duplicado na empresa, categoria de outra empresa, características duplicadas |


---

## 5. Frontend

### 5.1 `/catalogo` (itens)

- Cabeçalho com `ContextualBreadcrumbBar` + `SuperAgentTrigger`.
- Abas internas (`components/ui/Tabs`): **Itens** e **Categorias**, com o estado ativo preenchido.
- Busca textual com debounce, filtros de `status`, `modality`, `unit` e categoria (alimentados por
  `/catalog/categories/options`), seletor de `per_page` (10/25/50/100) e paginação de servidor.
- `DataGrid` com colunas de código, nome, categoria, modalidade, unidade, status e ações
  (`IconActionButton`: editar e ativar/inativar via `AlertDialog`).
- Estados de carregamento, erro de carregamento, lista vazia e `ForbiddenAccess` quando `view = false`.
- Ações de escrita aparecem apenas com `create`/`update` (abilities de `/catalog/items/permissions`).

### 5.2 `/catalogo/categorias`

- Mesmo padrão visual (grid oficial, abas, breadcrumb, `AlertDialog` de confirmação).
- Criação e edição em diálogo modal com validação de campos obrigatórios e exibição de erros `422` do
  backend por campo; ativação/inativação na própria linha.
- `items_count` exibido por linha para dar contexto de uso da categoria.

### 5.3 `/catalogo/novo` e `/catalogo/{id}`

- Formulário único (`CatalogItemForm`) com estados de criação/edição.
- Editor de **características técnicas**: adicionar/remover características (limite 20), marcar
  obrigatoriedade e adicionar/remover opções de valor (limite 30 por característica e 120 caracteres por
  opção), com contadores e mensagens de erro mapeadas para os índices do payload (`attributes.N.…`).
- Categoria vindo da API; se o item atual estiver em categoria inativa, ela é mantida na lista para não
  quebrar a edição.
- Guarda de permissão: a tela só permite gravar com a habilidade exigida; sem `view`, renderiza
  `ForbiddenAccess`.

---

## 6. Testes automatizados escritos

`backend/tests/Feature/CatalogModuleTest.php` — **15 testes** (822 linhas), todos executando em
transação com rollback (`DatabaseTransactions`) no ambiente isolado de testes:

| # | Teste | Cobertura |
|---|---|---|
| 1 | `test_store_category_persists_normalized_record_with_audit` | persistência normalizada, `created_by`/`updated_by` e evento `catalog_category.created` |
| 2 | `test_category_name_is_unique_per_company_ignoring_case_and_spaces` | unicidade por empresa ignorando caixa/espaços (`422`) |
| 3 | `test_category_name_can_repeat_across_companies` | mesmo nome liberado em empresas distintas |
| 4 | `test_category_status_change_does_not_cascade_to_items` | `PATCH .../status` da categoria não altera itens + auditoria de status |
| 5 | `test_store_item_creates_attributes_options_and_audit` | item com características/opções na ordem enviada + `catalog_item.created` |
| 6 | `test_item_code_is_unique_per_company` | unicidade de `code` por empresa com normalização |
| 7 | `test_item_rejects_category_from_another_company` | categoria de outro tenant → `422` |
| 8 | `test_update_item_synchronizes_attributes_preserving_ids` | `PUT` sincroniza atributos/opções mantendo ids e removendo ausentes |
| 9 | `test_catalog_is_isolated_between_companies` | listagem/`show`/`status` de outro tenant → vazio/`404`; mesmo `code` em empresas distintas é aceito |
| 10 | `test_item_status_change_keeps_attributes_and_category` | inativação preserva atributos e vínculo de categoria |
| 11 | `test_catalog_endpoints_are_blocked_without_permission` | `403` em `POST`/`PUT`/`PATCH` sem `create`/`update` |
| 12 | `test_permissions_endpoints_report_catalog_abilities` | `/permissions` reflete as abilities do perfil |
| 13 | `test_item_index_applies_filters_search_and_pagination` | `search`, `status`, `modality`, `unit`, `catalog_category_id`, `sort`/`direction` e `meta` da paginação |
| 14 | `test_item_rejects_duplicated_attribute_names` | características duplicadas → `422` |
| 15 | `test_menu_exposes_catalog_and_categories_under_commercial` | `/api/v1/me/modules` expõe `commercial` (`route = null`) com `catalog`/`categories` |

Ajuste necessário em teste legado: `backend/tests/Feature/BusinessDomainLegacyRemovalTest.php` mantinha
uma lista fechada de slugs estruturais (`CORE_MODULE_SLUGS`); os dois novos slugs comerciais foram
adicionados à constante, mantendo o objetivo do teste (nenhum módulo herdado de negócio reintroduzido).


---

## 7. Validação executada

### 7.1 Suíte de backend (ambiente isolado `gpros-grafica-tests`)

Execução em container efêmero (`gpros-grafica-runtime:local`), rede e env-file exclusivos do ambiente de
testes, `APP_ENV=testing`, sem `down -v`, sem prune e sem tocar no banco de desenvolvimento:

```
php vendor/bin/phpunit tests/Feature/CatalogModuleTest.php
OK (15 tests, 162 assertions)

php vendor/bin/phpunit --testsuite Feature
OK (105 tests, 1819 assertions)
```

### 7.2 Sintaxe PHP

```
php -l tests/Feature/CatalogModuleTest.php              → No syntax errors detected
php -l tests/Feature/BusinessDomainLegacyRemovalTest.php → No syntax errors detected
php -l database/seeders/CoreModuleSeeder.php            → No syntax errors detected
```

### 7.3 Frontend

```
./node_modules/.bin/tsc --noEmit  → exit 0 (nenhum erro de tipo, incluindo as 4 páginas e o form do catálogo)
```

Observação: o produto **não possui** configuração de ESLint (nenhum `.eslintrc*` no repositório e
`eslint-config-next` sem `eslintrc` versionado); `npm run lint` (`next lint`) cairia no assistente de
configuração. A validação estática efetiva deste produto é o `tsc --noEmit`, que passou limpo.

### 7.4 Ambiente de desenvolvimento (migrations e menu)

```
docker exec gpros_grafica_dev_backend php artisan migrate --force
2026_10_20_140000_create_catalog_categories_table ................. DONE
2026_10_20_140100_create_catalog_items_table ...................... DONE
2026_10_20_140200_create_catalog_item_attributes_table ............ DONE
2026_10_20_140300_create_catalog_attribute_options_table .......... DONE
2026_10_20_140400_provision_commercial_catalog_navigation ......... DONE
```

Estado do menu após a provisão (consulta no banco de dev):

```
31 | commercial            | Comercial  |
32 | commercial.customers  | Clientes   | /clientes
33 | commercial.catalog    | Catálogo   | /catalogo
34 | commercial.categories | Categorias | /catalogo/categorias
```

Permissões replicadas para o grupo Administrador:

```
Administrador | commercial.catalog    | view=1 create=1 update=1
Administrador | commercial.categories | view=1 create=1 update=1
```

Nenhuma operação destrutiva foi executada: sem `down -v`, sem prune, sem reinício global do Docker, sem
`migrate:fresh`/`rollback` e sem escrita no banco de desenvolvimento além das 5 migrations aditivas.

Disponibilidade das telas no ambiente de desenvolvimento (containers `gpros_grafica_dev_*` saudáveis):

```
curl -o /dev/null -w '%{http_code}' http://127.0.0.1:8090/catalogo            → 200
curl -o /dev/null -w '%{http_code}' http://127.0.0.1:8090/catalogo/categorias → 200
```

---

## 8. Correções de consistência desta rodada

1. **Falso negativo de isolamento nos testes (tenant trocado entre chamadas).**
   `Sanctum` mantém o `RequestGuard` com o usuário resolvido em cache, e o container da aplicação é
   reaproveitado entre requisições dentro do mesmo teste de feature. Na segunda identidade, o guard
   devolvia o usuário da primeira, o que fazia o `CompanyContext` enxergar a empresa errada e mascarava
   o isolamento. Foi criado o helper `asUser(string $token)` no `CatalogModuleTest`, que executa
   `$this->app['auth']->forgetGuards()` antes de aplicar o token — em produção cada requisição tem
   container próprio, portanto não há alteração de comportamento da aplicação (a correção é
   exclusivamente do harness de teste).
2. **Teste de `403` montava o dado por endpoint bloqueado.** `test_catalog_endpoints_are_blocked_without_permission`
   criava a categoria via `POST`, que o próprio perfil sem `create` não pode chamar. A categoria passou a
   ser inserida diretamente na tabela, deixando o teste focado nas respostas `403` de `POST`/`PUT`/`PATCH`.
3. **Segundo tenant sem `update`.** No teste de isolamento, o `PATCH .../status` cruzado precisa passar
   pelo middleware para chegar ao `404` do controller; o perfil da empresa B recebeu também `can_update`.
4. **Lista fechada de módulos no teste de saneamento** atualizada com `commercial.catalog` e
   `commercial.categories` (ver seção 6).

---

## 9. Blast radius (CodeGraph)

O MCP `codegraph_explore` não está exposto nesta sessão; a consulta foi feita pela CLI equivalente,
registrando a contingência:

```
codegraph explore 'CatalogItemService CatalogCategoryService CatalogItemController commercial.catalog'
codegraph explore 'CoreModuleSeeder'
```

Achados relevantes:

| Item | Impacto |
|---|---|
| `Module` (`Permissions/Models`) | 15 chamadores (middleware `EnsureModulePermission`, `PermissionService`, `GroupTemplateController`, `CompanyController`); coberto por `PermissionsModuleTest`, `CompanyProfileTest`, `UserResetPasswordTest`, `CompanyDocumentTest` — todos verdes na suíte completa |
| `MenuService` (`getUserMenu`, `serviceSlugs`) | consome `modules`/`group_module_permissions`; exercitado pelo teste 15 e por `PermissionsModuleTest` |
| `CoreModuleSeeder` | única fonte de provisionamento; alteração aditiva (dois filhos novos), sem remoção de slugs existentes |
| `CoreMigrationPaths` | nenhuma alteração; as migrations novas já entram no caminho `migrations-core` |

Nenhum símbolo compartilhado teve assinatura alterada; as mudanças ficaram restritas ao módulo
`Commercial` (novos arquivos), ao seeder de provisionamento e a um teste de snapshot de módulos.


---

## 10. Pendências, riscos e limitações

| Item | Situação |
|---|---|
| ESLint ausente no produto | Não bloqueia a entrega (validação vigente é `tsc --noEmit`), mas o script `npm run lint` continua inoperante por falta de configuração — pendência de infraestrutura de frontend, não do catálogo |
| `AGENTS.md` cita `cpanel-tabs`/`cpanel-tab` | Classes inexistentes neste repositório; o padrão real (`components/ui/Tabs`) foi usado. Recomenda-se atualizar a regra do workspace para refletir o componente |
| Exclusão de registros | Fora de escopo por decisão de produto: o ciclo de vida é por status; `can_delete` existe apenas como ability reportada |
| Importação em massa de catálogo | Não prevista nesta SPEC |
| Cobertura de frontend automatizada | O produto não possui suíte de testes de UI; a validação foi estática (`tsc`) e por execução em navegador no ambiente de dev |

---

## 11. Conformidade com a ordem de execução

1. Análise e mapeamento do módulo `Commercial` existente (Clientes) e dos padrões de grid, abas,
   permissões e auditoria — concluído.
2. Banco: 4 tabelas + 1 migration de provisão de navegação, todas em `migrations-core` — concluído.
3. Backend: models, services, requests, presenters, controllers e rotas protegidas — concluído.
4. Provisionamento: `CoreModuleSeeder` atualizado como fonte de verdade e migration espelhada para bancos
   instalados, com réplica de permissões — concluído.
5. Frontend: serviço tipado + listagens com `DataGrid` + formulário com características técnicas —
   concluído.
6. Testes: 15 cenários de feature na suíte isolada — concluído e verde.
7. Validação completa da suíte de feature (105 testes) e `tsc --noEmit` — concluído e verde.
8. Migrations aplicadas no ambiente de dev e menu/permissões conferidos — concluído.

---

## 12. Conclusão

**CONCLUÍDO sem STOP.** O catálogo comercial (itens + categorias) está implementado de ponta a ponta no
GPROS Gráfica, com tenancy por token, permissões próprias por funcionalidade, auditoria, sincronização
relacional de características técnicas, navegação provisionada e cobertura de testes automatizados
(15 testes / 162 asserções no recorte do módulo; 105 testes / 1819 asserções na suíte completa de feature),
sem qualquer operação destrutiva nos ambientes.

