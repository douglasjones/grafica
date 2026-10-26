# GRAF-BASE-01 — CADASTRO DE MATERIAIS E INSUMOS (RECURSOS PRODUTIVOS)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-01 — Cadastro de materiais e insumos (multiempresa) com histórico de custo |
| Módulo | Recursos produtivos (`productive`) > Materiais e insumos |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js App Router) |
| Entregável | Este arquivo (`docs/reports/GRAF-BASE-01-relatorio-entrega.md`) |
| Natureza | Implementação completa (backend + frontend + permissões + navegação + testes) |
| Resultado | **Concluído** — suíte completa verde, type-check e build do frontend sem erros |
| Data | 20/10/2026 |

### 0.1 Ferramentas de análise utilizadas

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor |
| `codegraph explore "MaterialController MaterialService MaterialCategoryService materialService.ts"` (CLI — contingência do `AGENTS.md`) | Executado: 55 símbolos em 5 arquivos; confirma `MenuService`, `Controller` base e a árvore de menus como pontos de impacto |
| `codegraph status` | Índice **atualizado** (268 arquivos / 3.138 nós / 5.774 arestas) — `codegraph sync` **não** foi necessário |
| Leitura direta | Somente para complementar o que o índice não cobre (rotas, migrations, páginas Next.js) |

### 0.2 Convenção de referências

- `§<número>` = seção da especificação GRAF-BASE-01.
- `§<letra>`/seções numeradas deste documento = conteúdo entregue.

---

## 1. Escopo entregue

1. **Categorias de materiais** (multiempresa, única por empresa, inativação sem exclusão).
2. **Materiais e insumos** (código único por empresa, tipo, unidade, custo de referência, vínculo com categoria ativa da mesma empresa).
3. **Histórico de custo append-only** (registro imutável a cada mudança de custo, com autor e data).
4. **Auditoria** (`created_by` / `updated_by` em categorias e materiais; `user_id` em cada evento de custo).
5. **Permissões por funcionalidade** (`productive.materials`, `productive.material_categories`) com escopos `view`/`create`/`update` e endpoint `*/permissions`.
6. **Navegação** (`Recursos produtivos > Materiais e insumos`) no seeder e por migration de provisionamento idempotente.
7. **Frontend** com listagem, filtros, formulário modal, inativação/reativação, aba interna de categorias e tela de histórico de custo.

**Fora de escopo (e não implementado):** exclusão física de registros, movimentação de estoque, fornecedores, custo por fornecedor, conversão de unidades e integração com propostas.

---

## 2. Modelagem física

Migrations criadas em `backend/database/migrations-core` (caminho operacional obrigatório — `backend/database/migrations` permanece congelado):

| Arquivo | Objeto | Destaques |
|---|---|---|
| `2026_10_20_160000_create_material_categories_table.php` | `material_categories` | `company_id` (FK `companies`, cascade), `name` (120), `description` (255), `status` enum(`active`,`inactive`), `created_by`/`updated_by` (FK `users`, `nullOnDelete`), timestamps, `softDeletes`; **UNIQUE** `material_categories_company_name_unique (company_id, name)`; **INDEX** `material_categories_company_status_index` |
| `2026_10_20_160100_create_materials_table.php` | `materials` | `company_id` (FK), `material_category_id` (FK `material_categories`), `code` (40), `name` (150), `description` (500), `type` enum, `unit` enum, `reference_cost` decimal(15,4) default 0, `cost_updated_at` date nullable, `status` enum, `notes` TEXT, auditoria, timestamps, `softDeletes`; **UNIQUE** `materials_company_code_unique (company_id, code)`; **INDEX** `(company_id, name)`, `(company_id, status)`, `(company_id, type)`, `(company_id, material_category_id)` |
| `2026_10_20_160200_create_material_cost_history_table.php` | `material_cost_history` | `company_id`, `material_id` (FK cascade), `previous_cost` decimal(15,4) nullable, `new_cost` decimal(15,4), `user_id` (FK `users`, `nullOnDelete`), `changed_at` timestamp, timestamps; **INDEX** `material_cost_history_company_material_changed_index (company_id, material_id, changed_at)` |
| `2026_10_20_160300_provision_productive_materials_navigation.php` | dados de navegação | Cria `productive` (nível 2) e as funcionalidades nível 3 `productive.materials` (rota `/materiais`) e `productive.material_categories` (sem rota). **Idempotente** (`updateOrInsert`) e replica as permissões de `commercial.catalog` para os dois novos escopos, evitando perda de acesso de perfis que já operavam o catálogo comercial. `down()` remove permissões e módulos criados |

**Garantias estruturais:** multiempresa por `company_id` em todas as tabelas; unicidade sempre escopada por empresa; nenhuma exclusão física (`SoftDeletes` + inativação); o histórico de custo é somente inserção — nenhum caminho de código o atualiza ou remove (append-only garantido pelo Service).

**Semântica de `reference_cost`:** em `materials` é o custo corrente (denormalizado para listagem/ordenação); em `material_cost_history` é o registro imutável de cada transição `previous_cost → new_cost`.

---

## 3. Backend

### 3.1 Estrutura do módulo

`backend/app/Modules/Materials/`

| Camada | Arquivos |
|---|---|
| Controllers | `MaterialController.php`, `MaterialCategoryController.php` |
| Models | `Material.php`, `MaterialCategory.php`, `MaterialCostHistory.php` |
| Requests | `MaterialIndexRequest`, `StoreMaterialRequest`, `UpdateMaterialRequest`, `UpdateMaterialStatusRequest`, `MaterialCostHistoryIndexRequest`, `MaterialCategoryIndexRequest`, `StoreMaterialCategoryRequest`, `UpdateMaterialCategoryRequest`, `UpdateMaterialCategoryStatusRequest` |
| Services | `MaterialService.php`, `MaterialCategoryService.php` |
| Presenters | `MaterialPresenter.php`, `MaterialCategoryPresenter.php`, `MaterialCostHistoryPresenter.php` |
| Routes | `Routes/api.php` |

### 3.2 Rotas (verificadas em `php artisan route:list`)

Middleware comum: `token.expiration`, `auth:sanctum`, `company.context`, `password.changed`.

`/api/v1/materials` (escopo `productive.materials`):

| Método | Rota | Ação | Permissão |
|---|---|---|---|
| GET | `/permissions` | `permissions` | `view` |
| GET | `/options` | `options` | `view` |
| GET | `/` | `index` | `view` |
| POST | `/` | `store` | `create` |
| GET | `/{id}` | `show` | `view` |
| GET | `/{id}/cost-history` | `costHistory` | `view` |
| PUT | `/{id}` | `update` | `update` |
| PATCH | `/{id}/status` | `updateStatus` | `update` |

`/api/v1/material-categories` (escopo `productive.material_categories`): `GET /permissions`, `GET /options`, `GET /`, `POST /`, `GET /{id}`, `PUT /{id}`, `PATCH /{id}/status` — mesmos escopos `view`/`create`/`update`.

Não existe rota `DELETE`: o encerramento de uso é `PATCH .../status`. `/options` é declarado antes de `/{id}` e `{id}` é restrito por `whereNumber`.

### 3.3 Regras de negócio implementadas

- **Multiempresa**: toda consulta e mutação passa por `forCompany($companyId)`; `show`/`update`/`cost-history` de outro tenant retornam 404 e categoria de outra empresa é rejeitada na validação de vínculo.
- **Categoria**: nome único por empresa ignorando caixa e espaços (normalização + índice único no banco, com tradução amigável do `QueryException`); nome pode repetir entre empresas; nunca há exclusão; **inativar categoria não inativa os materiais vinculados** (coberto por teste).
- **Material**: `code` único por empresa (normalizado em maiúsculas) e repetível entre empresas; validação de `type`, `unit` e `reference_cost` (decimal ≥ 0, 4 casas); exige categoria **ativa e da mesma empresa**.
- **Custo**: `reference_cost` é o custo corrente; toda alteração efetiva grava uma linha em `material_cost_history` (`previous_cost`, `new_cost`, `user_id`, `changed_at`). Atualizações sem mudança de custo **não** geram histórico (coberto por teste). `cost_updated_at` é preenchido automaticamente na mudança de custo quando não informado.
- **Histórico append-only**: `costHistory` ordena do mais recente para o mais antigo e devolve a variação percentual calculada pelo presenter; não existe endpoint de escrita/edição/remoção do histórico.
- **Auditoria**: `created_by`/`updated_by` em categorias e materiais; `AuditLogService` grava `material.created`/`material.updated`/`material.status_changed` e equivalentes de categoria com payload antes/depois.
- **Permissões**: `GET /api/v1/materials/permissions` devolve `{ materials: { view, create, update, delete }, categories: { view, create, update, delete } }` (habilidades efetivas por grupo/empresa), permitindo montar a interface sem tentativas otimistas. `delete` é reportado por simetria com o `PermissionService`, mas **nenhuma rota de exclusão existe** — a UI não oferece ação de excluir.


---

## 4. Frontend

### 4.1 Serviço

`frontend/services/materialService.ts` centraliza tipos, rótulos, formatadores e chamadas:

- Tipos: `MaterialStatus`, `MaterialType`, `MaterialUnit`, `MaterialCategorySummary`, `MaterialCategory`, `Material`, `MaterialCostHistoryEntry`, `MaterialPermissions` (`{ view, create, update, delete, categories }`), filtros, metas e resultados paginados.
- Auxiliares: `MATERIAL_TYPE_OPTIONS`, `MATERIAL_UNIT_OPTIONS`, `MATERIAL_STATUS_OPTIONS`, `materialTypeLabel`, `materialUnitLabel`, `materialStatusLabel`, `emptyMaterialMeta`, `emptyMaterialAbilities`, `emptyMaterialPermissions`, `formatMaterialCost`, `formatMaterialDate`, `formatVariationPercent`.
- Serviços: `materialService` (`list`, `get`, `create`, `update`, `updateStatus`, `options`, `categories`, `permissions`, `costHistory`) e `materialCategoryService` (`list`, `get`, `create`, `update`, `updateStatus`, `options`, `permissions`). `materials`/`export default` mantêm compatibilidade com imports legados.

### 4.2 Telas entregues

| Rota | Arquivo | Conteúdo |
|---|---|---|
| `/materiais` | `app/(main)/materiais/page.tsx` | Listagem com busca (debounce 400 ms), filtros de status/tipo/unidade/categoria, ordenação, paginação com seletor de itens por página, inativação/reativação com `AlertDialog`, mensagens de retorno via `?status=created|updated` |
| `/materiais/novo` | `app/(main)/materiais/novo/page.tsx` | `MaterialForm mode="create"` |
| `/materiais/[id]` | `app/(main)/materiais/[id]/page.tsx` | Carrega o material e reutiliza `MaterialForm mode="edit"` |
| `/materiais/[id]/custos` | `app/(main)/materiais/[id]/custos/page.tsx` | Histórico append-only paginado (custo anterior → novo, variação, autor, data) |
| `/materiais/categorias` | `app/(main)/materiais/categorias/page.tsx` | Aba interna de categorias: listagem, busca, filtro de status, modal de criação/edição, ativação/inativação |

**Padrões obrigatórios respeitados:**

- **Grid**: todas as listagens usam `components/ui/DataGrid.tsx` (`data`, `columns`, `rowKey`, `showToolbar`, `paginate`, `emptyMessage`); nenhuma tabela `<table>` ad hoc foi criada.
- **Navegação interna**: a barra “Materiais e insumos | Categorias” usa o componente padrão `components/ui/Tabs.tsx` (o mesmo adotado por `catalogo`, `clientes`, `usuarios`, `perfis` e `configuracoes`), com estado ativo preenchido (`tabActive` = fundo `--gpros-brand-primary` + texto inverso) e navegação por `router.push`. Observação: a classe `cpanel-tab` citada no padrão **não existe** em `styles/ui-kit.css`; o padrão efetivo do produto para abas internas é o componente `Tabs`.
- **Permissões na UI**: `hasProductiveModuleAccess(menu)` libera a rota quando o módulo `productive` está no menu do usuário, e as ações (novo/editar/inativar/custos) só aparecem quando a habilidade correspondente vem de `/materials/permissions`; `ForbiddenAccess` cobre o caso de perfil sem acesso.
- **Ações de linha**: `IconActionButton` com rótulos acessíveis; nenhuma ação de exclusão é oferecida.

### 4.3 Sidebar

`frontend/components/layout/Sidebar` (mapa de ícones) recebeu a entrada do slug `productive`, garantindo ícone correto para “Recursos produtivos”. O subitem `productive.materials` (rota `/materiais`) é renderizado automaticamente a partir da árvore de módulos; `productive.material_categories` **não** possui rota e, pela regra do `MenuService` (nível 3 só entra no menu quando `route` não é nulo), aparece apenas na matriz de permissões.

---

## 5. Permissões e provisionamento

| Item | Implementação |
|---|---|
| Seeder (fonte de verdade) | `backend/database/seeders/CoreModuleSeeder.php` — módulo nível 2 `productive` (“Recursos produtivos”, ordem 3, ícone `productive`) e funcionalidades nível 3 `productive.materials` (rota `/materiais`, ordem 1) e `productive.material_categories` (sem rota, ordem 2) |
| Migration de provisionamento | `2026_10_20_160300_provision_productive_materials_navigation.php` — mesma estrutura para bancos já instalados, `updateOrInsert` idempotente; replica permissões de `commercial.catalog` para os dois novos escopos (continuidade de acesso de perfis que já usavam o catálogo) |
| Enforcement | middleware `module.permission:productive.materials,{view\|create\|update}` e `module.permission:productive.material_categories,{view\|create\|update}` por rota |
| Menu | `MenuService` inclui níveis 1–2 e nível 3 **somente com `route`**; logo `productive.materials` aparece na sidebar e `productive.material_categories` fica restrito à matriz de permissões (editado na aba interna de categorias) |
| Sidebar | mapa de ícones com `productive`, `productivematerials` e `productivematerialcategories` → `CubeIcon` |

---

## 6. Testes e evidências

### 6.1 Teste de módulo

`backend/tests/Feature/MaterialsModuleTest.php` — **16 testes**, cobrindo:

1. `store` de categoria persiste registro normalizado com auditoria.
2. Nome de categoria único por empresa ignorando caixa/espaços.
3. Nome de categoria pode repetir entre empresas.
4. Inativação de categoria **não** propaga para os materiais.
5. `store` de material persiste registro com histórico de custo inicial e auditoria.
6. Código de material único por empresa e repetível entre empresas.
7. Validação de `type`, `unit` e `reference_cost`.
8. Material exige categoria **ativa da mesma empresa**.
9. `update` grava histórico **somente** quando o custo muda.
10. `/cost-history` devolve entradas do mais recente ao mais antigo com variação.
11. Histórico de custo restrito à empresa corrente.
12. Materiais de outras empresas inacessíveis.
13. `index` aplica busca, filtros, ordenação e paginação.
14. Endpoints bloqueados sem permissão.
15. `*/permissions` reporta as habilidades.
16. `CoreModuleSeeder` provisiona a navegação `productive.*`.

### 6.2 Resultado das suítes

| Verificação | Comando | Resultado |
|---|---|---|
| Suíte completa (serial) | `run-suites` do harness de isolamento | **EXIT=0** — 149 testes / 2.498 asserções (unit 19/286, feature 130/2.212) |
| Rotas | `php artisan route:list --path=api/v1/materials` e `--path=api/v1/material-categories` | 8 + 7 rotas registradas apontando para `App\Modules\Materials\Controllers\*` |
| Type-check frontend | `npx tsc --noEmit` | **EXIT=0**, nenhuma saída |
| Build frontend | `npx next build` | **sucesso** — rotas `/materiais`, `/materiais/[id]`, `/materiais/[id]/custos`, `/materiais/categorias`, `/materiais/novo` geradas |

Evidências do harness: `/private/tmp/gpros-inf-p1/out` (`summary.txt`, `unit.log`, `feature.log`, `full.log`).


---

## 7. Correções realizadas durante a validação

| Arquivo | Correção |
|---|---|
| `materiais/page.tsx` | `useEffect` de carregamento fechado dentro do componente (arquivo havia sido truncado); `DataGrid` ajustado à API real (`data`/`columns`/`rowKey`/`showToolbar`/`paginate`) |
| `materiais/categorias/page.tsx` | Reescrita completa: wrapper `Suspense` + componente de conteúdo, handlers de permissão/carga/formulário/status, `DataGrid` com paginação própria e `AlertDialog` de inativação |
| `materiais/MaterialForm.tsx` | Remoção de estado `isSaving` duplicado e de bloco de código órfão |
| `materiais/[id]/custos/page.tsx` | Correção do aninhamento de chaves em `useEffect`/`useMemo` |
| `services/materialService.ts` | Remoção de chaves extras que quebravam `materialCategoryService` e o `export default` |

---

## 8. Limites, riscos e evoluções

- **Exclusão**: por decisão de escopo, não há `DELETE`; registros inativos permanecem consultáveis e o histórico de custo nunca é perdido.
- **Histórico append-only** é garantido por código (nenhum caminho de escrita além da criação); não há `trigger` ou `CHECK` no banco, seguindo o padrão do produto de manter integridade estrutural no banco e regra de domínio no Service.
- **Custo corrente denormalizado** em `materials.reference_cost`: qualquer evolução que introduza custo por fornecedor/vigência precisará manter a sincronia com `material_cost_history`.
- **`delete` reportado em `/permissions`**: mantido por simetria com o `PermissionService`; a UI não expõe a ação. Se o produto decidir remover a habilidade, ajustar controller e `MaterialAbilities`.
- **Provisão de dados** depende de rodar as migrations (`php artisan migrate`, caminho `migrations-core`) e/ou `CoreModuleSeeder`; a migration replica permissões apenas de `commercial.catalog` — grupos criados sem esse escopo precisam receber as novas permissões pela matriz de perfis.
- **Evoluções naturais**: vínculo com fornecedores, custo por vigência, conversão de unidades e consumo por item de catálogo/proposta.

---

## 9. Arquivos entregues

**Backend**

- `backend/database/migrations-core/2026_10_20_160000_create_material_categories_table.php`
- `backend/database/migrations-core/2026_10_20_160100_create_materials_table.php`
- `backend/database/migrations-core/2026_10_20_160200_create_material_cost_history_table.php`
- `backend/database/migrations-core/2026_10_20_160300_provision_productive_materials_navigation.php`
- `backend/app/Modules/Materials/Models/{Material,MaterialCategory,MaterialCostHistory}.php`
- `backend/app/Modules/Materials/Requests/*` (9 form requests)
- `backend/app/Modules/Materials/Presenters/{MaterialPresenter,MaterialCategoryPresenter,MaterialCostHistoryPresenter}.php`
- `backend/app/Modules/Materials/Services/{MaterialService,MaterialCategoryService}.php`
- `backend/app/Modules/Materials/Controllers/{MaterialController,MaterialCategoryController}.php`
- `backend/app/Modules/Materials/Routes/api.php`
- `backend/database/seeders/CoreModuleSeeder.php` (módulos `productive`, `productive.materials`, `productive.material_categories`)
- `backend/tests/Feature/MaterialsModuleTest.php`

**Frontend**

- `frontend/services/materialService.ts`
- `frontend/app/(main)/materiais/page.tsx`
- `frontend/app/(main)/materiais/MaterialForm.tsx`
- `frontend/app/(main)/materiais/novo/page.tsx`
- `frontend/app/(main)/materiais/[id]/page.tsx`
- `frontend/app/(main)/materiais/[id]/custos/page.tsx`
- `frontend/app/(main)/materiais/categorias/page.tsx`
- `frontend/components/layout/Sidebar.tsx` (ícones dos slugs produtivos)

**Documentação**

- `docs/reports/GRAF-BASE-01-relatorio-entrega.md` (este arquivo)

---

## 10. Conclusão

A SPEC GRAF-BASE-01 está implementada de ponta a ponta: modelagem multiempresa com unicidade por empresa, categorias e materiais sem exclusão física, histórico de custo append-only com autor e data, auditoria, permissões por funcionalidade, navegação provisionada por seeder e migration idempotente, frontend aderente ao `DataGrid` e ao padrão de abas internas, e cobertura de testes automatizados com suíte completa verde.


