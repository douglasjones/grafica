# GRAF-COM-01-A — DIAGNÓSTICO ARQUITETURAL DO MÓDULO COMERCIAL — RELATÓRIO

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Documento | **GRAF-COM-01-A** — diagnóstico arquitetural do módulo **Comercial** |
| Produto | **GPROS Gráfica** — backend Laravel 11 (API `api/v1`) + frontend Next.js 14 |
| Natureza | **SOMENTE LEITURA.** Nenhum arquivo de produto foi criado, alterado ou removido. O **único** arquivo escrito nesta etapa é este relatório |
| Proibições cumpridas | Sem implementação; sem alteração de rotas/controllers/services/models/migrations/seeders/frontend; sem execução de migration, seeder, teste ou comando de escrita; sem container/rede/volume; sem commit/push/deploy |
| Objetivo | Produzir a base técnica para a fase **COM-01-B**, respondendo oito perguntas de arquitetura sobre isolamento multiempresa, reúso de contratos, fronteira genérico × gráfica, Super Agente, autorização/aprovação e WhatsApp |
| Entregável | Este arquivo (`docs/reports/GRAF-COM-01-A-DIAGNOSTICO.md`) |
| Próximo passo | **STOP obrigatório**: aguardar aprovação do Gerente de Projeto antes de iniciar **COM-01-B** |

**Índice:** 0. Controle · 1. Sumário executivo · 2. Isolamento multiempresa · 3. Contratos reutilizáveis · 4. Genérico × gráfica · 5. Super Agente · 6. Autorização e aprovação · 7. WhatsApp · 8. Riscos e faseamento · 9. Confirmação de não-alteração · Anexo A. Arquivos consultados.

### 0.1 CodeGraph (obrigatório — `AGENTS.md`)

| Item | Resultado |
|---|---|
| Índice | `✓ Index is up to date` (watcher ativo, auto-sync) — consultado antes de qualquer leitura |
| `codegraph_explore` — chamada 1 | `TechnicalSheetCostService calculate versionCost TechnicalSheetReadinessService CompanyContext EnsureCompanyAdmin EnsureModulePermission` → **49 símbolos / 5 arquivos**, com o código vigente de `TechnicalSheetCostService::calculate`, `EnsureModulePermission::handle`, `EnsureCompanyAdmin::handle` e o caminho de chamada até `TechnicalSheetController::versionCost` |
| Blast radius retornado | `TechnicalSheetCostService` → **3 chamadores** em `TechnicalSheetController.php`; `versionCost` → **1 chamador** (`TechnicalSheets/Routes/api.php`) |
| Divergência registrada | O CodeGraph reportou “⚠️ no covering tests found” para `TechnicalSheetCostService`, porém **existe** `backend/tests/Feature/TechnicalSheetCostCalculationTest.php` (1.309 linhas). Mesma limitação já registrada em `GRAF-COR-R3-A`: o índice não associa testes de feature às classes. Evidência obtida por leitura direta |
| Limitação conhecida | `codegraph.json` **exclui `database/`** → migrations, seeders e schema **não** estão no índice; leitura direta usada como complemento obrigatório |

Ferramentas CodeGraph usadas: **`codegraph_explore`** (MCP). Complementos convencionais: leitura direta de arquivos, busca por regex e comandos **somente leitura** (`grep`, `find`, `ls`, `wc`, `sed -n`, `git status`).

### 0.2 Escopo e não-escopo

**Dentro do escopo (executado):** isolamento multiempresa; contratos funcionais existentes (materiais, recursos produtivos, operações/processos, fichas técnicas e motor de custo); fronteira genérico × gráfica; estado do Super Agente; ponto de integração de autorização e aprovação; estado da integração WhatsApp; riscos e faseamento.

**Fora do escopo (respeitado):** qualquer implementação, correção, refatoração, migration, seeder, teste novo, alteração de UI, decisão de produto sobre preço/margem, desenho de telas, contratação de provedor de WhatsApp, avaliação de custo financeiro de terceiros.

### 0.3 Método e classificação das afirmações

Toda afirmação deste relatório carrega um marcador:

| Marcador | Significado |
|---|---|
| **[FATO]** | Verificado no código/dado por leitura direta ou comando somente leitura, com arquivo e linha |
| **[INFERÊNCIA]** | Conclusão derivada dos fatos, com o raciocínio explicitado — pode ser contestada com nova evidência |
| **[RECOMENDAÇÃO]** | Proposta técnica para a fase seguinte, **não** implementada |

### 0.4 Inventário verificado

**Backend — `backend/app/Modules/*`** (contagem por arquivo `.php` e linhas):

| Módulo | Arquivos | Linhas | Papel |
|---|---:|---:|---|
| `TechnicalSheets` | 23 | 5.231 | Fichas técnicas, versões, aptidão e **motor de custo** |
| `ProductiveProcesses` | 28 | 3.537 | Processos, categorias e operações/acabamentos |
| `Commercial` | 29 | 3.313 | **Clientes + catálogo comercial (categorias/itens/atributos)** |
| `Cpanel` | 15 | 2.188 | Console da plataforma (empresas, planos, templates de grupo) |
| `Materials` | 20 | 2.037 | Materiais/insumos e histórico de custo |
| `ProductiveResources` | 12 | 1.814 | Máquinas/equipamentos, capacidade e custo fixo |
| `Permissions` | 15 | 1.180 | Módulos, grupos, permissões e menu |
| `Auth` | 13 | 1.047 | Identidade, sessão, vínculo usuário↔empresa |
| `Company` | 11 | 799 | Perfil, CNPJs e serviços contratados da empresa |
| `Diagnostic` | 1 | 89 | Health/diagnóstico |
| **Total** | **167** | **21.235** | — |

**Rotas declaradas** (`grep -c 'Route::'`): `Cpanel` 26 · `ProductiveProcesses` 24 · `Commercial` 23 · `Materials` 17 · `Auth` 15 · `TechnicalSheets` 15 · `Company` 12 · `Permissions` 11 · `ProductiveResources` 9 · `routes/api.php` 3 → **155 declarações**.

**Frontend:** 46 páginas (`app/**/page.tsx`), 41 componentes `.tsx` em `frontend/components`, 22 serviços em `frontend/services`.

**Banco:** 97 migrations em `backend/database/migrations-core` (caminho único do produto — `AGENTS.md` §“Fluxo obrigatório de migrations”); `backend/database/migrations` congelado (87 históricas).

**Testes:** 20 arquivos em `backend/tests/Feature`; runner oficial `infrastructure/tests/run-suites.sh` (MySQL 8.0 exclusivo, rede `internal`, sem porta publicada).

---

## 1. Sumário executivo — veredito por dimensão

| # | Dimensão | Situação verificada | Reaproveitável? | Veredito |
|---|---|---|---|---|
| 1 | **Isolamento multiempresa** | Cadeia única `token.expiration → auth:sanctum → company.context → password.changed`; empresa derivada do token, nunca do cliente; todo service recebe `$companyId` e responde **404** para registro alheio | **SIM** — o módulo Comercial já nasceu sob esse padrão | **PRONTO** para uso por rotas novas |
| 2 | **Reúso de contratos funcionais** | Materiais, recursos, operações, fichas e motor de custo expõem serviços e endpoints estáveis e tenant-scoped; `TechnicalSheets` já **importa** `Commercial` (7 pontos) | **SIM, majoritariamente por leitura** | **PRONTO** com 3 adaptações (§3.4) |
| 3 | **Separação genérico × gráfica** | Genérico = identidade, empresa, permissões, menu, console; gráfica = materiais com dimensão/unidade, recursos com velocidade e preparação, fichas e motor de custo | **SIM** | **PRONTO**, com resíduos a saneiar (§4.4) |
| 4 | **Super Agente** | **Somente frontend**: roteador determinístico de 3 intenções, leitura de APIs, sem backend, sem memória, sem aprovação, sem canal | **PARCIAL** — UI, voz e padrão de injeção de dependências | **LACUNA GRANDE**: não é plataforma de agente (§5) |
| 5 | **Autorização** | Granularidade = módulo + habilidade CRUD (`view/create/update/delete`); `EnsureModulePermission` + `EnsureCompanyAdmin` | **SIM** | **PRONTO** para o agente chamar contrato existente; **AUSENTE** para ação por ferramenta |
| 6 | **Aprovação** | **Não existe** entidade, estado, fluxo, delegação ou alçada de aprovação em nenhum módulo | **NÃO** | **AUSENTE** — criar do zero (§6.5) |
| 7 | **Auditoria** | Escrita existe e é testada (`audit_log` via `AuditLogService`); **leitura não existe** no backend | **PARCIAL** | **ASSIMÉTRICA** — `frontend/services/auditLogService.ts` aponta para rota inexistente (§6.4) |
| 8 | **WhatsApp** | **Zero** vestígio: sem webhook, sem provider em `config/`, sem dependência, sem tabela, sem job | **NÃO** | **AUSENTE** (§7) |

### 1.1 Os cinco fatos que mais afetam o desenho do COM-01-B

1. **[FATO]** O **catálogo comercial já é a raiz do domínio gráfico**: `TechnicalSheet` aponta para `CatalogItem` e `TechnicalSheetVariable` para `CatalogItemAttribute`; `TechnicalSheetService`, `TechnicalSheetReadinessService`, `TechnicalSheetCostService` e `TechnicalSheetVersionPresenter` importam modelos de `Commercial` (7 pontos). *Consequência:* o Comercial **não pode** ser tratado como módulo folha — mexer em `catalog_items` afeta a aptidão e o custo das fichas técnicas.

2. **[FATO]** O sistema **calcula custo, não preço**: busca por `margin|margem|markup|preco_venda|sale_price|precific` em `backend/app/Modules`, `backend/database/migrations-core` e `frontend/services` retorna **0 ocorrências**. O motor de custo entrega custo unitário e decomposição de preparação, e para aí. *Consequência:* preço, margem, desconto, orçamento e proposta são **domínio novo** — e é exatamente o núcleo de um módulo comercial.

3. **[FATO]** O **isolamento multiempresa é explícito por parâmetro**, não por trait global: `BelongsToCompany` existe em `backend/app/Support/Models/BelongsToCompany.php` mas **não é usado por nenhum model** (busca em `backend/app` retorna apenas a própria declaração). *Consequência:* cada consulta nova é uma decisão consciente de filtrar — e um `where` esquecido vaza dados. Qualquer código gerado por agente precisa ser revisto sob essa regra.

4. **[FATO]** O **Super Agente não tem backend**: `grep -rin '\bagent\b' backend/app backend/routes backend/config` retorna **0 resultados**. Tudo vive em `frontend/lib/superAgent.ts`, `superAgentDemo.ts`, `superAgentVoice.ts` e `components/super-agent/*`, com dependências injetadas (`listActiveSheets`, `searchSheets`, `findSheet`, `sheetCost`, `searchMaterials` — `SuperAgentAssistant.tsx:108–118`). *Consequência:* reaproveitar a **interface** é barato; transformar em agente de plataforma é obra nova.

5. **[FATO]** **Não há nenhum artefato de aprovação ou de canal externo**: `grep -rin 'approval|aprovac|confirm_token|requires_approval'` encontra apenas textos de “acesso não autorizado”; `grep -rn 'twilio|whatsapp|evolution|zapi|meta_cloud|graph.facebook'` em `backend/config`, `backend/.env.example` e `infrastructure/dev/env.example` retorna **0 resultados**. *Consequência:* “agente que negocia e envia pelo WhatsApp com aprovação humana” exige **três** subsistemas que hoje não existem (canal, aprovação, orquestração).

### 1.2 Veredito geral

**[INFERÊNCIA]** O GPROS Gráfica tem hoje **base sólida para o Comercial como cadastro e consulta** (clientes, catálogo, custo) e **base inexistente para o Comercial como operação comercial** (preço, proposta, pedido, negociação, aprovação, canal). O caminho mais curto e de menor risco não é construir um “agente comercial”, e sim: (a) fechar o contrato de **preço/margem** sobre o motor de custo existente; (b) expor **um serviço de leitura único** que o agente consuma, em vez de o agente falar com cinco serviços do frontend; (c) só então ligar canal (WhatsApp) e aprovação.

---

## 2. Isolamento multiempresa

### 2.1 Cadeia de estabelecimento do contexto

**[FATO]** Toda rota de negócio repete a mesma pilha de middlewares, na mesma ordem. Exemplo em `backend/app/Modules/Commercial/Routes/api.php:15–17`:

```php
Route::prefix('api/v1/customers')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
```

`company.context` é `App\Modules\Auth\Middleware\CompanyContext`, que resolve `UserCompanyAccess` a partir do usuário autenticado e grava a empresa corrente em `$request->attributes->get('company_id')` — atributo lido por `EnsureModulePermission::handle` (`backend/app/Http/Middleware/EnsureModulePermission.php:21`) e por `EnsureCompanyAdmin::handle` (`backend/app/Http/Middleware/EnsureCompanyAdmin.php:27`).

**Propriedade relevante:** a empresa **nunca** vem do corpo, da query string ou da URL. **[FATO]** — verificado nos três controllers do Comercial (`CustomerController`, `CatalogItemController`, `CatalogCategoryController`) e no consumidor do custo (`TechnicalSheetController::versionCost`): nenhum aceita `company_id` do cliente.

### 2.2 Padrão de filtro nos services

**[FATO]** O padrão é: o controller extrai `company_id` do request e **passa como primeiro argumento** ao service; o service filtra em toda consulta e devolve **404** (não 403) quando o registro é de outra empresa — decisão deliberada para não confirmar existência. Em `TechnicalSheetCostService::calculate` isso está documentado no próprio código:

```php
// Isolamento multiempresa: a ficha e a versão são resolvidas com
// `company_id` e o vínculo ficha↔versão, como em `show`/`showVersion`
// (registro de outra empresa responde 404, nunca 200).
$sheet = $this->sheetService->find($companyId, $sheetId);
$version = $this->sheetService->findVersion($companyId, $sheetId, $versionId);
```

Evidências de teste (não apenas de código):

| Módulo | Arquivo de teste | Evidência de isolamento |
|---|---|---|
| Comercial — clientes | `backend/tests/Feature/CustomerCrudTest.php` (639 linhas) | `test_other_company_can_use_the_same_document` (:132) · `test_index_and_show_are_scoped_to_authenticated_company` (:156) |
| Comercial — catálogo | `backend/tests/Feature/CatalogModuleTest.php` (1.167 linhas) | §5 declarado (:23) · “Nenhum item pode ser criado com categoria de outra empresa.” (:291) |
| Fichas + custo | `backend/tests/Feature/TechnicalSheetCostCalculationTest.php` (1.309 linhas) | “Ficha de outra empresa: 404” (:212) · “Versão de outra empresa presa a uma ficha da própria empresa: 404 também” (:218) |
| Materiais | `backend/tests/Feature/MaterialsModuleTest.php` | isolamento multiempresa declarado no cabeçalho |
| Processos / Recursos | `backend/tests/Feature/{ProductiveProcesses,ProductiveResources}ModuleTest.php` | isolamento multiempresa declarado no cabeçalho |

**[INFERÊNCIA]** A cobertura de isolamento do Comercial é **boa para o que existe** e é o ativo mais valioso a preservar: qualquer entidade nova (proposta, pedido, tabela de preço) precisa nascer com o **mesmo par de testes** — “empresa A não lê/edita o registro da empresa B” e “404, não 403”.

### 2.3 `BelongsToCompany` — infraestrutura disponível e não usada

**[FATO]** `backend/app/Support/Models/BelongsToCompany.php` define `bootBelongsToCompany()`, mas a busca por `BelongsToCompany` em todo `backend/app` retorna **somente a própria declaração** (nenhum `use` em model).

**Contraste com o trait vizinho:** `TracksUserAudit` (`backend/app/Support/Models/TracksUserAudit.php`) **é** usado em 12 models, inclusive os 4 do Comercial (`Customer`, `CustomerContact`, `CatalogCategory`, `CatalogItem`) — ele preenche `created_by`/`updated_by` nos hooks `creating`/`updating`. Ou seja: a auditoria de “quem” é automática; o isolamento de “qual empresa” é manual.

| Mecanismo | Automático? | Onde |
|---|---|---|
| `created_by` / `updated_by` | **Sim** (hook `creating`/`updating`) | `TracksUserAudit` — 12 models |
| Filtro por `company_id` | **Não** (explícito em cada query) | `*Service` — cada método recebe `$companyId` |
| `audit_log` (ação, antes/depois) | **Não** (explícito em cada operação) | `AuditLogService::log(...)` chamado pelos services |

**[INFERÊNCIA — risco arquitetural]** Um agente que gere consultas (ou um desenvolvedor sob pressão) pode escrever `Model::find($id)` sem `where('company_id', ...)` e obter sucesso — o trait existente **não** protege. A defesa é dupla: (a) nunca deixar o agente montar consulta, apenas chamar contrato; (b) revisar por teste de isolamento cada endpoint novo.

### 2.4 Contexto de empresa no frontend

**[FATO]** `frontend/contexts/CompanyContext.tsx` mantém a empresa corrente; a troca passa por `POST /api/v1/auth/switch-company` (`backend/app/Modules/Auth/Routes/api.php`, grupo com `company.context` + `password.changed`). O menu é reconstruído no servidor por `App\Modules\Permissions\Services\MenuService`, que lê `app('company_id')` (`MenuService.php:22–24`) e filtra por `company_module_settings` (:85–90).

**[INFERÊNCIA]** O frontend **não** é fonte de verdade de tenant: nenhuma tela decide escopo. Isso é bom para o agente no navegador (herda a sessão), mas significa que um agente **no servidor** precisará de credencial própria com o mesmo vínculo (§7.3).

### 2.5 Regras que o COM-01-B deve tornar invariantes

**[RECOMENDAÇÃO]** Registrar como critério de aceite de toda entidade nova do Comercial:

| Regra | Enunciado |
|---|---|
| **R-T1** | `company_id` sempre derivado de `company.context`; nunca aceito do cliente (nem em query, nem em body, nem em URL) |
| **R-T2** | Registro de outra empresa responde **404**; nunca 403 e nunca 200 |
| **R-T3** | Toda entidade nova nasce com teste de isolamento no par “A não vê B” (ler **e** escrever) |
| **R-T4** | Referência cruzada entre empresas (ex.: item de catálogo de A em proposta de B) é bloqueada no service e coberta por teste — precedente em `CatalogModuleTest.php:291` |
| **R-T5** | Consulta escrita à mão por agente/ferramenta é proibida: só chamada a service/contrato HTTP com o `company_id` do contexto |

---

## 3. Contratos funcionais reutilizáveis

### 3.1 Mapa real de dependências entre módulos

**[FATO]** Extraído por `grep -rn 'use App\Modules' backend/app/Modules` e agregado por par origem→destino (apenas dependências **cruzadas**):

| Origem → Destino | Acoplamentos | Leitura |
|---|---:|---|
| `TechnicalSheets` → `Commercial` | **7** | Catálogo é **insumo** da ficha (item + atributos) |
| `ProductiveProcesses` → `Materials` | 5 | Operação consome material |
| `TechnicalSheets` → `Materials` | 3 | Custo da ficha lê `reference_cost` |
| `TechnicalSheets` → `ProductiveResources` / `ProductiveProcesses` | 2 + 2 | Custo lê recurso e operação |
| `ProductiveProcesses` → `ProductiveResources` | 3 | Operação exige recurso |
| `Commercial` → `Permissions` / `Auth` | 3 + 3 | Gate de módulo + usuário |
| `Cpanel` → `Permissions` / `Auth` / `Company` | 9 + 6 + 3 | Console |
| `Auth` → `Cpanel` / `Company` / `Permissions` | 1 + 1 + 1 | Identidade |

**[FATO]** Arquivos exatos de `TechnicalSheets → Commercial`:

```
TechnicalSheets/Models/TechnicalSheet.php:6                  -> Commercial\Models\CatalogItem
TechnicalSheets/Models/TechnicalSheetVariable.php:5           -> Commercial\Models\CatalogItemAttribute
TechnicalSheets/Presenters/TechnicalSheetVersionPresenter.php:5 -> Commercial\Models\CatalogItem
TechnicalSheets/Services/TechnicalSheetService.php:5–6         -> CatalogItem, CatalogItemAttribute
TechnicalSheets/Services/TechnicalSheetCostService.php:5       -> CatalogItem
TechnicalSheets/Services/TechnicalSheetReadinessService.php:5  -> CatalogItem
```

**[INFERÊNCIA]** A seta já aponta de **técnico para comercial**: o catálogo comercial é *upstream* do domínio gráfico. Isso é uma boa notícia arquitetural (a dependência é “produto → ficha”) e um alerta de mudança (qualquer alteração de contrato do catálogo — campos obrigatórios, enums, atributos — **pode quebrar aptidão e custo**). Precedente do risco: `product.variation` é bloqueio de aptidão quando o item tem variação sem valor definido (`TechnicalSheetReadinessService`).

### 3.2 Contratos de leitura reutilizáveis hoje

**[FATO]** Serviços e endpoints com escopo de empresa, já consumidos por telas:

| Domínio | Contrato backend | Serviço frontend | Uso atual |
|---|---|---|---|
| Materiais | `GET /api/v1/materials` (`?search=`, `per_page`) · `GET /api/v1/materials/{id}` · `GET /api/v1/materials/{id}/cost-history` | `materialService` | Fichas + **Super Agente** (`materials.cost`) |
| Recursos produtivos | `GET /api/v1/productive-resources` · `/{id}` · `/{id}/cost-history` | `productiveResourceService` | Fichas |
| Processos / operações | `GET /api/v1/productive-processes` · `/operations` · `.../options` | `productiveProcessService`, `productiveOperationService` | Construtor de etapa |
| Fichas técnicas | `GET /api/v1/technical-sheets` (`?q=`, `?status=`, `per_page`) · `/{id}` · `/{id}/versions/{versionId}` | `technicalSheetService` | Fichas + **Super Agente** (`sheets.list`, `sheets.cost`) |
| Custo | `GET /api/v1/technical-sheets/{id}/versions/{versionId}/cost?quantity=` | `technicalSheetService.cost(...)` | Painel “Custo estimado” + **Super Agente** |
| Clientes | `GET /api/v1/customers` · `/{id}` · `/permissions` | `customerService` | Comercial (GRAF-COM-01) |
| Catálogo | `GET /api/v1/catalog/items` · `/options` · `/categories` · `/categories/options` | `catalogItemService`, `catalogCategoryService` | Catálogo (GRAF-COM-02) |

**[FATO]** O `Super Agente` **já** consome cinco desses contratos por injeção (`SuperAgentAssistant.tsx:109–116`), o que prova que eles são reutilizáveis fora da tela que os originou — inclusive o motor de custo.

### 3.3 Motor de custo — contrato exato (o ativo mais importante do produto)

**[FATO]** Assinatura: `TechnicalSheetCostService::calculate(int $companyId, int $sheetId, int $versionId, mixed $quantity): array` (`TechnicalSheetCostService.php:73`). Rota: `GET /api/v1/technical-sheets/{id}/versions/{versionId}/cost` (`TechnicalSheets/Routes/api.php:47–50`, gate `module.permission:productive.technical_sheets,view`).

**Portões, na ordem em que o código executa:**

| # | Condição | Resposta |
|---|---|---|
| 1 | Ficha/versão de outra empresa ou inexistente | **404** (não confirma existência) |
| 2 | `quantity` ≤ 0 | **422** `{ quantity: ["A quantidade deve ser maior que zero."] }` |
| 3 | Versão não `active` | `200` com `ready=false`, `blockers=[{code:'version.not_active'}]` (D-5) |
| 4 | Falta aptidão estrutural (R-16 do 04.B) | `200` com `ready=false` + `blockers` do `TechnicalSheetReadinessService` |
| 5 | Material com `reference_cost = 0` / recurso com custo zero | `200` com `ready=false` + `material.zero_cost` / `stage.resource_zero_cost` (D-2) |
| 6 | Tudo ok | `200` com `ready=true` e `result` completo |

**Payload de sucesso (`buildResult`, linhas 219–250)** — o que existe hoje:

| Bloco | Campos |
|---|---|
| Identificação | `technical_sheet_id`, `technical_sheet_version_id`, `version`, `status`, `status_label` |
| Quantidade | `base_quantity`, `base_unit`, `base_unit_label`, `quantity`, `setup_batches` |
| Unidade comercial | `commercial_unit`, `commercial_unit_label`, `commercial_unit_factor`, `commercial_quantity` |
| **Totais** | `materials`, `time`, `setup`, `setup_stage`, `setup_resource`, `outsourced`, `total`, **`unit_cost`** |
| Detalhe | `stages[]` (por etapa: materiais, recursos, tempos, custo, preparação, `is_outsourced`, decomposição `setup_cost_stage`/`setup_cost_resource`/`setup_breakdown`) |
| Carimbo | `calculated_at` (ISO-8601) |

**Precisão:** `MONEY_SCALE = 4`, `UNIT_COST_SCALE = 6`, `QUANTITY_SCALE = 6` (constantes privadas, linhas 45–51) — tudo em `BcMath`, sem float.

**[FATO] O que o motor NÃO faz:** não aplica preço de venda, margem, markup, desconto, imposto, frete, comissão, condição de pagamento, tabela de preço por cliente, quantidade mínima, quebra de material com sobra, custo indireto ou rateio. Busca por `margin|margem|markup|preco_venda|sale_price|precific` em `backend/app/Modules`, `backend/database/migrations-core` e `frontend/services`: **0 ocorrências**.

**[INFERÊNCIA]** O motor de custo é **reutilizável como base** de uma camada de preço, e o ponto de extensão correto é **um service novo no Comercial** que chame `calculate()` e aplique a política comercial — **não** alterar `TechnicalSheetCostService`. Motivo: o motor é homologado (7 testes/108 asserções em `TechnicalSheetCostCalculationTest`), é consumido por 3 pontos e é a única fonte de custo do produto; misturar política comercial nele contaminaria a fronteira da §4.

### 3.4 Contratos que exigem adaptação para o Comercial

| Contrato | Limitação verificada | Adaptação recomendada |
|---|---|---|
| `GET /technical-sheets?...` | Lista fichas, **não** cruza com cliente/proposta; `status` filtra situação da ficha, não disponibilidade comercial | Consumir por `technical_sheet_id` a partir da proposta (não criar listagem paralela de fichas) |
| `GET /technical-sheets/{id}/versions/{vid}/cost` | Exige **versão ativa** (portão 3) e quantidade > 0; não aceita “simulação em rascunho” | A proposta congela `technical_sheet_version_id` + `quantity`; revalidar no ato do envio (o custo e a aptidão podem mudar) |
| `GET /catalog/items` | Item é **produto vendável** com atributos e opções, sem preço | Não duplicar item no comercial; preço entra por tabela de preço **referenciando** `catalog_item_id` |
| `GET /customers` | Já tem `person_type`, documento, endereço, contatos, status e soft delete | Reuso direto — nenhuma extensão necessária para proposta |
| Unidade comercial (`commercial_unit`, `commercial_unit_factor`) | Fator só existe quando as unidades **diferem** e na **mesma dimensão** (R-05/DA-07) | Preço deve ser expresso na unidade comercial do item, nunca em “unidade base” solta |

### 3.5 O que não existe e o Comercial precisa criar

**[FATO]** Não há nenhum destes artefatos no código nem no schema ativo:

| Lacuna | Verificação |
|---|---|
| Preço de venda / tabela de preço | `grep` por `preco\|price` em migrations-core → **0** estruturas de preço |
| Margem / markup / política de desconto | busca por `margin\|margem\|markup\|desconto` → **0** |
| Orçamento / proposta comercial | nenhuma migration, model, service, rota ou página |
| Pedido / ordem de serviço comercial | nenhuma migration, model, service, rota ou página |
| Condição de pagamento / parcelamento | nenhuma estrutura |
| Aprovação de desconto / alçada | nenhuma estrutura (§6.5) |
| Follow-up / histórico de negociação | nenhuma estrutura |
| Envio por canal (e-mail/WhatsApp) | nenhuma estrutura (§7) |

**[FATO — resíduo do legado]** `backend/database/migrations-core/2026_10_12_162929_create_commercial_demands_table.php` **cria** `commercial_demands` (demanda comercial do SPEC M4.1, com `client_id` → tabela `clients`); a migration `2026_10_16_100000_sanitize_graphics_business_domains.php` **derruba** essa tabela (`dropBusinessTables()`, linha 375–379). O schema final **não** tem a tabela, mas a migration órfã permanece na cadeia (cria e depois remove). **[RECOMENDAÇÃO]** Não ressuscitar `commercial_demands`/`clients` para o COM-01-B: `CoreModuleSeeder.php:27` declara explicitamente que o slug `commercial` “não reativa nenhum artefato do legado (`clients`, `client_*`, `commercial_demands`, propostas)”.

---

## 4. Separação genérico × gráfica

### 4.1 Camada genérica (SaaS / plataforma — reutilizável por qualquer vertical)

| Componente | Onde | Por que é genérico |
|---|---|---|
| Identidade e sessão | `Modules/Auth` (13 arq.) | Usuário, login, troca de senha, troca de empresa, Sanctum |
| Empresa e documentos | `Modules/Company` (11 arq.) | Perfil, CNPJs, serviços contratados |
| Permissões, grupos, módulos, menu | `Modules/Permissions` (15 arq.) | Matriz grupo × módulo × habilidade; menu server-side |
| Console da plataforma | `Modules/Cpanel` (15 arq.) | Empresas, planos, templates de grupo, provisionamento |
| Auditoria | `app/Services/Audit/AuditLogService.php` + tabela `audit_log` | `action`, `entity`, `entity_id`, `before/after` genéricos |
| UI kit e padrões de tela | `frontend/styles/ui-kit.css` (`cpanel-tabs`), `components/ui/DataGrid.tsx` | Grid e navegação interna padronizados (`AGENTS.md`) |
| Super Agente (UI) | `components/super-agent/*`, `lib/superAgent*.ts` | Painel, voz, acessibilidade — sem domínio |

**[FATO]** `audit_log` é genérico até no nome das colunas: `user_id`, `company_id`, `action`, `entity`, `entity_id`, `origin`, `before_json`, `after_json` — e é usado por **todos** os módulos (Auth, Commercial, Materials, ProductiveProcesses…).

### 4.2 Camada gráfica (domínio — não deve vazar para o genérico)

| Componente | Onde | Por que é gráfico |
|---|---|---|
| Materiais com dimensão/unidade e custo de referência | `Modules/Materials` (20 arq.) | `reference_cost`, histórico de custo, unidades de compra × consumo |
| Recursos produtivos com capacidade | `Modules/ProductiveResources` (12 arq.) | `nominal_speed`, `speed_unit`, `setup_time_minutes`, `fixed_setup_cost`, `capacity_review_required` (SPEC GRAF-BASE-02.1) |
| Processos e operações | `Modules/ProductiveProcesses` (28 arq.) | Etapas de produção, acabamentos, terceirização |
| Fichas técnicas e versões | `Modules/TechnicalSheets` (23 arq.) | Produto → versão → etapas → materiais/recursos; aptidão; motor de custo |
| Vocabulário de unidades | `UnitVocabulary`, `BcMath` | Dimensão, fator comercial, aritmética exata |

### 4.3 Onde o Comercial se posiciona

**[INFERÊNCIA]** O Comercial é **transversal**: `customers` é 100% genérico (qualquer vertical vende para alguém); `catalog_items` é **genérico na forma** (código, nome, unidade, atributos com `value_type`) e **gráfico no uso** (é o produto que a ficha técnica consome). Preço e margem, quando existirem, são **genéricos**; custo é **gráfico**.

| Entidade / capacidade | Camada | Onde implementar |
|---|---|---|
| Cliente, contato, endereço | Genérica | `Modules/Commercial` (já existe) |
| Catálogo (item, categoria, atributos) | Genérica na forma, gráfica no uso | `Modules/Commercial` (já existe) |
| Tabela de preço, margem, desconto | **Genérica** | `Modules/Commercial` (novo) |
| Custo de produção | **Gráfica** | `Modules/TechnicalSheets` (existe) |
| Proposta / orçamento | Genérica, **com** referência a `technical_sheet_version_id` | `Modules/Commercial` (novo) |
| Aprovação / alçada | **Genérica** (serve a compras, RH, comercial) | módulo novo de plataforma (§6.5) |
| Canal WhatsApp | **Genérica** | integração de plataforma (§7) |

**[RECOMENDAÇÃO]** A regra de fronteira a adotar: **o Comercial pode depender de `TechnicalSheets` apenas para obter custo** (`cost` de uma versão ativa), nunca para aptidão, versão, etapa ou preço. Se o Comercial precisar de mais que `{ total, unit_cost, setup_* }`, o contrato correto é um **read model** novo — não um import de model interno.

### 4.4 Resíduos e contaminações verificados

| # | Achado | Evidência | Gravidade |
|---|---|---|---|
| G-01 | Migration órfã cria `commercial_demands` (legado M4.1) e a sanitização a derruba | `2026_10_12_162929_create_...` + `2026_10_16_100000_sanitize_...:375–379` | Baixa (schema final limpo) |
| G-02 | Tabelas legadas `clients`, `client_addresses`, `client_contacts` ainda têm migrations de criação/ajuste na cadeia | `2026_05_07_*`, `2026_07_15_000001_align_clients_commercial_flow.php` | Baixa — mas **risco de confusão** com `customers` no COM-01-B |
| G-03 | `frontend/services/auditLogService.ts` chama `GET /audit-log/recent`, rota **inexistente** no backend, e **não tem nenhum consumidor** | `grep -rn 'audit-log' backend/` → 0; `grep -rn 'auditLogService' frontend/app frontend/components frontend/lib` → 0 | Média (contrato morto; induz a acreditar que há leitura de auditoria) |
| G-04 | `Modules/Diagnostic` tem 1 arquivo e sua rota é registrada em `backend/routes/api.php`, fora do padrão `Modules/*/Routes/api.php` | `backend/routes/api.php` (3 `Route::`) | Baixa (cosmético) |
| G-05 | `BelongsToCompany` existe e não é usado por nenhum model | §2.3 | **Média** (falsa sensação de proteção) |
| G-06 | `TechnicalSheetCostService` é dependência obrigatória do custo e **não tem teste vinculado no índice** CodeGraph (tem teste real) | §0.1 | Baixa (tooling) |

---

## 5. Super Agente — o que é hoje e o que é reutilizável

### 5.1 O que existe (fatos com medida)

| Artefato | Linhas | Papel verificado |
|---|---:|---|
| `frontend/lib/superAgent.ts` | 84 | Constantes e contexto de apresentação (`SUPER_AGENT_NAME`, `SUPER_AGENT_STATUS_LABEL = 'Demonstração'`, `buildSuperAgentContext` com **modo + rota + título**) |
| `frontend/lib/superAgentDemo.ts` | **1.584** | Roteador **determinístico** de intenção + composição de resposta |
| `frontend/lib/superAgentVoice.ts` | 1.080 | Web Speech API (fala e escuta pt-BR), disponibilidade e cancelamento |
| `frontend/components/super-agent/SuperAgentTrigger.tsx` | 80 | Entrada `global` (em `components/layout/AppHeader.tsx:65`) e `contextual` (17 páginas em `frontend/app`) |
| `frontend/components/super-agent/SuperAgentPanel.tsx` | 215 | Diálogo com foco contido, `aria-modal`, retorno de foco, bloqueio de rolagem |
| `frontend/components/super-agent/SuperAgentAssistant.tsx` | 491 | Estado da conversa, microfone, envio, estados (`ready`/`listening`/`querying`/`responding`) |

**Contrato de intenção** (`superAgentDemo.ts:103`):

```ts
export type SuperAgentIntent = 'sheets.list' | 'sheets.cost' | 'materials.cost' | 'unknown'
```

**Dependências injetadas** (`SuperAgentAssistant.tsx:108–118`) — cinco funções, todas de leitura:

```ts
listActiveSheets: () => technicalSheetService.list({ status: 'active', per_page: 100 })
searchSheets:   (term) => technicalSheetService.list({ q: term, per_page: 100 })
findSheet:      (sheetId) => technicalSheetService.find(sheetId)
sheetCost:      (sheetId, versionId, quantity) => technicalSheetService.cost(...)
searchMaterials:(term) => materialService.list({ search: term, per_page: 50 })
```

**Estados de resposta** (`superAgentDemo.ts`): `answered | needs_refinement | not_found | unsupported | error`, com `source` (rodapé de origem com ids e parâmetros reais) e `speech` separado de `text`.

### 5.2 O que não existe (verificado por busca)

| Capacidade | Verificação | Resultado |
|---|---|---|
| Backend de agente (rotas, controllers, tools, orquestração) | `grep -rin '\bagent\b' backend/app backend/routes backend/config` | **0** |
| Execução de ação (escrita) pelo agente | `SuperAgentAssistant` só chama `list/find/cost/search` | **Nenhuma** escrita |
| Memória / histórico persistido | “o log vive apenas no estado deste componente” (`SuperAgentAssistant` docblock) | **Volátil** |
| Registro de ferramentas com schema | não há `tools`, `function_call`, `tool_registry` | **0** |
| Modelo de IA / provedor externo | “Nenhuma pergunta é enviada a serviço externo de IA” (`SuperAgentPanel.tsx:200–201`) | **0** |
| Aprovação humana / confirmação de ação | §6.5 | **0** |
| Canal externo (WhatsApp, e-mail, SMS) | §7 | **0** |
| Multi-tenant no agente | o agente herda a sessão do navegador; não há credencial própria | **Implícito** |
| Auditoria de uso do agente | `audit_log` não recebe nada do agente | **0** |
| Telemetria / custo por consulta | não há métrica | **0** |

### 5.3 O que é reutilizável como base do agente comercial

| Ativo | Reuso | Observação |
|---|---|---|
| `SuperAgentPanel` + `SuperAgentTrigger` (acessibilidade, foco, portal, Escape) | **REUSO DIRETO** | Já em produção em 15 telas + cabeçalho; não reimplementar modal |
| `superAgentVoice.ts` (fala/escuta pt-BR) | **REUSO DIRETO** | Independente de domínio |
| Padrão de **injeção de dependências** (`SuperAgentDemoDeps`) | **REUSO COMO PADRÃO** | É o ponto de extensão correto: novas capacidades entram como novas deps, sem o componente conhecer HTTP |
| `SuperAgentReply` (`text`, `speech`, `status`, `source`, `intent`) | **REUSO COM ADAPTAÇÃO** | Precisa de `requires_confirmation` e `pending_action_id` para ações |
| Roteador determinístico de intenção | **REUSO PARCIAL** | Serve para “consultas”; não serve para diálogo multi-turno, negociação ou contexto de cliente |

### 5.4 O que é obra nova para “agente comercial”

**[INFERÊNCIA]** Para o agente comercial fazer algo além de ler (ex.: montar proposta, calcular preço com margem, responder cliente no WhatsApp e pedir aprovação), faltam **seis** subsistemas:

1. **Catálogo de ferramentas no servidor** — cada ferramenta = um contrato existente (`technicalSheetService.cost`, `customerService`, catálogo) exposto com schema de entrada/saída, validação e limite. Sem isso, o agente é um `switch` no navegador.
2. **Orquestração** — sequência, retry, timeout, limite de chamadas, idempotência, estado por conversa.
3. **Autorização por ferramenta** — hoje o gate é por rota/módulo; um agente precisa de “pode consultar custo?”, “pode propor desconto?” (§6.3).
4. **Gate de aprovação** — pré-visualização → aprovação humana → execução (§6.5).
5. **Canal** — entrada/saída WhatsApp com identidade e idempotência (§7).
6. **Auditoria e observabilidade** — cada decisão do agente registrada em `audit_log` com `origin = 'agent'` (campo já existe, sem uso).

**[RECOMENDAÇÃO]** Não mover o agente para o backend “por inteiro” na primeira fase. Ordem de menor risco: (a) expor **um** serviço de leitura de contexto comercial no backend (cliente + ficha + custo + preço); (b) o agente do navegador passa a chamar só ele; (c) quando o canal WhatsApp entrar, o **mesmo** serviço é reutilizado pelo webhook. Assim o agente nunca fala com cinco módulos.

---

## 6. Autorização e aprovação — ponto de integração

### 6.1 Cadeia vigente (fato, com aliases registrados)

**[FATO]** `backend/bootstrap/app.php:56–65` registra os aliases; `:68–70` acrescenta três middlewares **globais** (`ForceHttps`, `EnsureTokenNotExpired`, `SecurityHeaders`):

| Alias | Classe | O que verifica |
|---|---|---|
| `token.expiration` | `EnsureTokenNotExpired` | Expiração do token (também global) |
| `password.changed` | `EnsurePasswordChanged` | Troca de senha obrigatória |
| `company.context` | `Auth\Middleware\CompanyContext` | Vínculo ativo → `company_id` no request |
| `module.permission:slug,ability` | `Http\Middleware\EnsureModulePermission` | Módulo ativo + `role_required` + `hasPermission(companyId, groupId, slug, ability)` |
| `company.admin` | `Http\Middleware\EnsureCompanyAdmin` | `user_company_access.role = 'admin'` na empresa corrente, **lido do banco**, sem bypass de superadmin |
| `admin` / `superadmin` | `EnsureAdmin` / `EnsureSuperAdmin` | Papéis de plataforma |

**Comportamento do gate de módulo** (`EnsureModulePermission::handle`, linhas 18–48): nega com **403** e mensagem genérica `'Forbidden'` quando falta usuário, `group_id`, `company_id`, módulo ativo ou `role_required` compatível; nega com `'Você não possui permissão para acessar esta funcionalidade.'` quando o módulo passa mas a permissão do grupo não.

### 6.2 Granularidade real: módulo × habilidade CRUD

**[FATO]** As habilidades são **exatamente quatro** e fixas: `view`, `create`, `update`, `delete`. Prova em `CustomerController::permissions()` (`backend/app/Modules/Commercial/Controllers/CustomerController.php:104–121`):

```php
foreach (['view', 'create', 'update', 'delete'] as $ability) {
    $abilities[$ability] = $groupId > 0
        && $this->permissionService->hasPermission($companyId, $groupId, 'commercial.customers', $ability);
}
```

E em `PermissionService` (`:337–340`): `can_view`, `can_create`, `can_update`, `can_delete` — as quatro colunas de `group_module_permissions`.

| Necessidade comercial | Existe hoje? |
|---|---|
| Ver cliente / catálogo / ficha | **Sim** (`view`) |
| Criar e editar cliente / item | **Sim** (`create` / `update`) |
| Inativar (soft) | **Sim** (`update` via `PATCH .../status`) |
| Excluir | **Não** por rota no Comercial (decisão de produto: inativação) |
| **Aprovar desconto / proposta** | **Não** |
| **Alçada por valor (ex.: até R$ X)** | **Não** |
| **Delegação temporária** | **Não** |
| **Permissão por ferramenta do agente** | **Não** |
| **Segregação de funções (quem propõe ≠ quem aprova)** | **Não** |

**[INFERÊNCIA]** O modelo de permissão é **coarse-grained por módulo**: não há como expressar “pode propor até 10% de desconto”. Um agente comercial que negocie desconto **não pode** ser autorizado pelo modelo atual — teria que receber `update` em um módulo inteiro, o que é permissão demais para uma negociação.

### 6.3 Onde plugar a autorização do agente

**[RECOMENDAÇÃO]** Reutilizar a cadeia existente em vez de criar uma paralela, em três camadas:

| Camada | Mecanismo | Regra |
|---|---|---|
| **1. Autenticação do canal** | Token Sanctum dedicado por integração (com `abilities` explícitas) ou usuário de serviço vinculado à empresa | Nunca reaproveitar token de pessoa física |
| **2. Autorização por ferramenta** | Cada ferramenta declara um **par módulo+habilidade** já existente (ex.: consultar custo → `productive.technical_sheets:view`) | Sem par válido, a ferramenta não é oferecida ao agente |
| **3. Autorização por ação sensível** | Novo: **alçada** (valor/percentual) + **aprovação** (§6.5) | Ação acima da alçada vira *pedido de aprovação*, não execução |

**[INFERÊNCIA]** A camada 2 é quase gratuita: como `EnsureModulePermission` já é middleware, o “serviço único do agente” (§5.4) pode ser um controller normal com os mesmos gates. O que **não** pode acontecer é o agente chamar cinco endpoints diferentes, porque aí a autorização é a soma de cinco gates e o erro de um vira permissão de outro.

### 6.4 Auditoria: escrita existe, leitura não

**[FATO]** `App\Services\Audit\AuditLogService::log($userId, $companyId, $action, $request, $entity, $entityId, $before, $after)` grava em `audit_log` (`user_id`, `company_id`, `action`, `entity`, `entity_id`, `origin`, `before_json`, `after_json`). Chamado por Auth, Commercial (`CustomerService:117,174,204` · `CatalogItemService:122,176,212` · `CatalogCategoryService:118,164,200`), Materials, ProductiveProcesses, ProductiveResources e TechnicalSheets.

**[FATO]** Cobertura de teste: `CustomerCrudTest.php:74–84` verifica `audit_log` na criação e `:305–311` na atualização (`user_id` e `after_json` conferidos).

**[FATO] Não existe endpoint de leitura de auditoria**: `grep -rn 'audit-log' backend/app backend/routes` → **0**. Porém `frontend/services/auditLogService.ts` declara:

```ts
const response = await api.get<AuditLogItem[]>('/audit-log/recent', { params: { limit } });
```

…e **nenhum** arquivo em `frontend/app`, `frontend/components` ou `frontend/lib` importa `auditLogService`. É **contrato morto** (G-03).

**[INFERÊNCIA — impacto direto no agente]** Um agente que age em nome de alguém precisa de auditoria **legível** (“o que o agente fez ontem?”). Hoje a escrita cobre, mas a leitura exige acesso ao banco. **[RECOMENDAÇÃO]** Antes do canal, expor `GET /api/v1/audit-log` (escopo de empresa, gate de módulo, filtros por `entity`/`action`/`origin`/período) e usar `origin = 'agent'` para separar ação humana de automatizada — o campo `origin` já existe na tabela.

### 6.5 Aprovação humana — não existe nada

**[FATO]** Busca por `approval|aprovac|confirm_token|requires_approval|autoriza` em `backend/app`, `frontend/app`, `frontend/components` e `frontend/lib` retorna **apenas** textos de negação de acesso (`EnsureSuperAdmin:17`, `EnsureCompanyAdmin:11`, `ForbiddenAccess.tsx:22`, `contextualNavigation.ts`). Não há tabela, model, service, rota, estado ou tela de aprovação.

**[RECOMENDAÇÃO]** Modelo mínimo para “agente propõe → humano aprova → sistema executa”, sem inflar o escopo:

| Elemento | Desenho mínimo |
|---|---|
| Entidade | `approval_requests`: `company_id`, `requested_by` (usuário **ou** agente), `entity`, `entity_id`/payload, `action`, `amount`/`percent`, `status` (`pending\|approved\|rejected\|expired`), `decided_by`, `decided_at`, `reason` |
| Alçada | `approval_thresholds` por empresa/módulo: valor ou percentual que dispensa aprovação |
| Regra de ouro | **O agente nunca executa a ação sensível**: cria `approval_request` e devolve `requires_confirmation` + `pending_action_id` (§5.3) |
| Execução | Só a aprovação dispara o service real, com `audit_log` de `origin='agent'` **e** `origin='human'` no mesmo fluxo |
| Segregação | `requested_by ≠ decided_by`, validado no service e coberto por teste |

**[INFERÊNCIA]** Este é o item de maior custo/benefício do COM-01-B: sem aprovação, delegar negociação a um agente é risco de negócio (desconto sem controle); com aprovação, o agente pode operar em produção com risco aceitável.

### 6.6 Dependência aberta de R3 (registro, não bloqueio)

**[FATO]** O diagnóstico `docs/reports/GRAF-COR-R3-A-diagnostico-autorizacao.md` registrou que `GET`/`PUT /api/v1/company/services` não tinham autorização; a implementação seguinte (`GRAF-COR-R3-B`) introduziu `EnsureCompanyAdmin` (`company.admin`), hoje aplicado em `backend/app/Modules/Company/Routes/api.php:19–20`.

**[INFERÊNCIA]** Não há bloqueio para o Comercial (as rotas comerciais já usam `module.permission`). Mas o modelo de **alçada** (§6.5) é o mesmo tipo de problema que R3 tratou — autorização por **papel na empresa**, não por módulo. Reaproveitar `EnsureCompanyAdmin` como referência de implementação (leitura do banco, sem bypass) evita divergência de padrão.

---

## 7. Integração WhatsApp — status

### 7.1 Ausência verificada

| Verificação (somente leitura) | Resultado |
|---|---|
| `grep -rn 'twilio\|whatsapp\|evolution\|zapi\|meta_cloud\|graph.facebook'` em `backend/config`, `backend/.env.example`, `infrastructure/dev/env.example` | **0 ocorrências** |
| `grep -rn 'webhook'` em `backend/app`, `backend/routes`, `backend/config` | **0** (nenhum receptor de callback) |
| `grep -rin '\bagent\b'` em `backend/app`, `backend/routes`, `backend/config` | **0** |
| Rota de canal/mensageria em `backend/app/Modules/*/Routes/api.php` | **Nenhuma** (`Messaging`, `Channel`, `Inbox` inexistentes) |
| Migration/tabela de mensagem, conversa ou contato de canal nas 97 de `migrations-core` | **Nenhuma** |
| Dependência de SDK de mensageria em `backend/composer.json` / `frontend/package.json` | **Nenhuma** |
| Fila para envio (`QUEUE_CONNECTION`) | `database` (`.env.example:39`) — **infraestrutura de fila existe**, sem uso de canal |
| Notificação por e-mail | `MAIL_MAILER=log` (`.env.example:51`) — **não configurado** para envio real |

**[FATO]** Veredito: integração WhatsApp **AUSENTE** — 0% implementada. Não existe nem o esqueleto (receptor de webhook, verificação de assinatura, tabela de mensagens, mapeamento telefone↔usuário/empresa).

### 7.2 Fundamentos existentes que reduzem esforço

| Ativo | Como ajuda |
|---|---|
| Sanctum + `user_company_access` | Permite token de integração com vínculo de empresa e `abilities` |
| `company.context` + `module.permission` | O webhook pode resolver tenant e checar permissão do mesmo jeito que uma rota normal |
| `AuditLogService` + coluna `origin` | Canal externo registra `origin='whatsapp'` sem migration nova |
| Fila `database` + scheduler | Envio assíncrono e retry sem infraestrutura nova |
| `SuperAgentPanel` + voz | Interface interna de acompanhamento reusa o painel existente |
| Rate limiter (`AppServiceProvider:25–28`) | Padrão de limitação por IP+identificador já existe para reutilizar no ingress |

### 7.3 Pré-requisitos técnicos (não implementados)

| # | Pré-requisito | Por quê |
|---|---|---|
| W-01 | **Ingress autenticado** (`POST /api/v1/channels/whatsapp/webhook`) com verificação de assinatura do provedor | Sem isso, qualquer um injeta mensagem e o agente responde |
| W-02 | **Idempotência** por `provider_message_id` (tabela única) | Provedores reenviam; sem isso há resposta e cobrança duplicadas |
| W-03 | **Mapeamento de identidade**: telefone → `customer` **e** telefone → `user`/empresa autorizada | Sem isso o agente não sabe de qual tenant é a conversa (risco de vazamento entre empresas) |
| W-04 | **Sessão de conversa** (contexto multi-turno, janela do canal, timeout) | Regra do canal + necessidade de contexto |
| W-05 | **Aprovação fora da conversa** | Aprovação nunca pode acontecer dentro do canal que o agente controla (§6.5) |
| W-06 | **Fila + retry + dead-letter** no envio | Evitar perda e bloqueio do webhook |
| W-07 | **Opt-in/opt-out e LGPD** (base legal, retenção, expurgo, mídia) | Exigência legal para conversa com cliente |
| W-08 | **Anti-flood / rate limit por telefone** | Reuso do padrão de `RateLimiter` |
| W-09 | **Observabilidade** (recebidas/enviadas, falhas, latência) | Sem métrica não há operação |
| W-10 | **Fallback humano** (handoff para atendente) | O agente comercial não pode ser o único caminho |

### 7.4 Decisões de produto pendentes

1. **Provedor**: API oficial (Meta Cloud) × BSP × não oficial (Evolution/Z-API). Muda contrato, custo, política de banimento e SLA — **[INFERÊNCIA]** nenhuma dessas escolhas está pré-decidida no repositório.
2. **Escopo do canal**: notificação de proposta (outbound simples) × conversa de negociação (inbound + agente). O primeiro é ordens de magnitude mais barato.
3. **Identidade do número**: número por empresa (multi-tenant por número) × número da plataforma (tenant resolvido pelo vínculo do destinatário).
4. **Limite de autonomia**: o agente pode falar preço? Se sim, com qual alçada (§6.5)?
5. **Retenção da conversa**: onde fica e por quanto tempo (impacto LGPD).

**[RECOMENDAÇÃO]** Tratar WhatsApp como **fase posterior** ao preço/aprovação. Se o canal entrar antes de existir preço com alçada, o agente terá que responder “não sei o preço” — ou pior, inventar.

---

## 8. Riscos, lacunas e recomendação de faseamento

### 8.1 Registro de riscos

| ID | Risco | Evidência | Gravidade | Mitigação |
|---|---|---|---|---|
| **A-01** | Preço/margem tratados como “só mais um campo” do motor de custo | Motor entrega só custo; busca por `margem/markup` = 0 | **Alta** | Camada de preço no Comercial; motor intocado (§3.3) |
| **A-02** | Entidade nova sem filtro de empresa por esquecimento | `BelongsToCompany` não usado por nenhum model (§2.3) | **Alta** | R-T1..R-T5 como critério de aceite + teste de isolamento por entidade |
| **A-03** | Agente executando escrita sem aprovação | Nenhum artefato de aprovação (§6.5) | **Alta** | §6.5 antes de qualquer ação do agente |
| **A-04** | Vazamento entre empresas por mapeamento de identidade do canal | §7.3 W-03 inexistente | **Alta** | Resolver tenant **antes** de responder; teste de isolamento no ingress |
| **A-05** | Alteração de contrato do catálogo quebra aptidão/custo das fichas | `TechnicalSheets → Commercial` em 7 pontos (§3.1) | **Média** | Rodar `TechnicalSheetCostCalculationTest` + `TechnicalSheetsModuleTest` em toda mudança de catálogo |
| **A-06** | Agente falando com cinco serviços do frontend | `SuperAgentAssistant` depende de 2 serviços e 5 funções (§5.1) | **Média** | Serviço único de leitura (§5.4) |
| **A-07** | Auditoria ilegível na prática | Contrato morto `audit-log/recent` (§6.4) | **Média** | Expor `GET /api/v1/audit-log` com escopo de empresa |
| **A-08** | `token.abilities['role']` é instantâneo do login | `EnsureModulePermission:56` | **Média** | Para o agente, ler papel do banco (padrão de `EnsureCompanyAdmin`) |
| **A-09** | Homologação **numérica** do custo impedida (D-2) | 5 versões ativas usam materiais com `reference_cost = 0.0000`; o único custeado (`HML-BASE01`, R$ 1,8590) não é usado por nenhuma (GRAF-BASE-04.C1.H01) | **Média** | Autorizar custo de um material vinculado (**E-01**) antes de homologar preço |
| **A-10** | Confusão `clients` (legado) × `customers` (novo) | G-02 (§4.4) | **Média** | Nunca reusar `clients`/`commercial_demands`; `CoreModuleSeeder.php:27` |
| **A-11** | Sem runner de teste de frontend | Pendências F2-R05/F3-R02 de R13 | **Baixa** | Homologação de UI por roteiro CDP (padrão do repositório) |
| **A-12** | WhatsApp escolhido antes de preço/aprovação | §7.4 | **Baixa** | Ordem do faseamento (§8.3) |

### 8.2 Lacunas funcionais do Comercial

| Lacuna | Onde entra | Depende de |
|---|---|---|
| Tabela de preço por item de catálogo (unidade comercial) | Comercial | Contrato do motor de custo (existe) |
| Política de margem/markup por categoria/empresa | Comercial | A-01 |
| Proposta/orçamento com itens, versão de ficha congelada e quantidade | Comercial | Preço + `technical_sheet_version_id` |
| Desconto com alçada e aprovação | Plataforma | §6.5 |
| Envio ao cliente (PDF/e-mail/WhatsApp) | Canal | §7 |
| Follow-up e histórico de negociação | Comercial | Proposta |
| Conversão proposta → pedido/OS | Operacional (**não existe no produto**) | Fora do COM-01-B |

**[INFERÊNCIA]** O produto **não tem** módulo de pedido/OS hoje — não há migration, model, rota nem página. O COM-01-B deve, portanto, **terminar na proposta aprovada** e declarar explicitamente que a conversão em pedido é fase futura; caso contrário o escopo cresce para um domínio inteiro.

### 8.3 Faseamento recomendado para o COM-01-B

| Fase | Escopo | Entregáveis | Critério de aceite |
|---|---|---|---|
| **B1 — Preço** | Camada de preço sobre o motor de custo: tabela de preço, margem/markup, preço sugerido por item e por lote | migration aditiva, model/service/presenter, endpoints, testes | Preço derivado de `unit_cost`/`total` **sem** alterar `TechnicalSheetCostService`; teste provando que o custo não muda |
| **B2 — Proposta** | Proposta/orçamento: cliente, itens (item de catálogo + ficha/versão + quantidade), totais, situação (rascunho/enviada/aprovada/recusada), PDF | entidades, endpoints, tela, testes | Proposta congela `technical_sheet_version_id`; revalida aptidão/custo no envio; isolamento provado |
| **B3 — Alçada e aprovação** | `approval_requests` + `approval_thresholds` + tela de aprovação | entidades, endpoints, tela, testes de segregação | Desconto acima da alçada **não** aplica sem aprovação; `requested_by ≠ decided_by` testado |
| **B4 — Contrato único do agente** | `GET /api/v1/commercial/context` (cliente + item + custo + preço + proposta) com gate de módulo | controller + presenter + testes | Agente deixa de chamar cinco serviços; uma chamada por consulta; isolamento provado |
| **B5 — Auditoria legível** | `GET /api/v1/audit-log` com filtros e `origin` | controller + presenter + testes | Ação de agente e de humano distinguíveis por `origin` |
| **B6 — Canal WhatsApp** | Ingress + idempotência + identidade + fila + observabilidade (§7.3) | webhook, tabelas, jobs, testes | Mensagem duplicada não gera resposta duplicada; tenant resolvido antes de responder |

**[RECOMENDAÇÃO]** B1–B3 são pré-requisito de B6; B4 e B5 podem rodar em paralelo após B1. **B6 é a última fase**, por ser a de maior custo externo e a única que expõe o produto a terceiros.

### 8.4 Pré-requisitos de ambiente/homologação

| Item | Situação verificada | Impacto no COM-01-B |
|---|---|---|
| Runner de testes | `infrastructure/tests/run-suites.sh` (MySQL 8.0 exclusivo, rede `internal`, sem porta publicada, execução serial com lock) | Obrigatório nas fases B1–B5 |
| Homologação **numérica** do custo | **Impedida por D-2** | Bloqueia provar preço com número real → resolver **E-01** antes de B1 |
| Runner de teste de frontend | **Não existe** (pendências F2-R05/F3-R02) | Homologação de UI por roteiro CDP |
| Migrations | Caminho único `backend/database/migrations-core`; `backend/database/migrations` congelado | Toda migration de B1+ nasce em `migrations-core` via `make:migration` |
| Provisionamento | `php artisan gpros:provision-core` (idempotente, bloqueado fora de local/development/testing) | Novos módulos/funcionalidades entram no `CoreModuleSeeder` |

### 8.5 Conclusão do diagnóstico

**[INFERÊNCIA]** O Comercial está **bem posicionado para começar**: isolamento multiempresa comprovado por teste, catálogo e cliente prontos, motor de custo homologado e reutilizável, autorização por módulo funcionando, UI kit e padrões definidos. O que falta não é “mais um CRUD” — é **preço, proposta e aprovação**, nessa ordem, com WhatsApp ao final. O Super Agente atual contribui como **interface**, não como plataforma: sua evolução natural é consumir um contrato único do Comercial, e não crescer em número de dependências no navegador.

**Ponto de parada (STOP):** este documento encerra a etapa **A** (diagnóstico). A implementação (**COM-01-B**) deve aguardar aprovação do Gerente/PM sobre: (a) ordem das fases (§8.3); (b) modelo de alçada/aprovação (§6.5); (c) resolução de **E-01** para homologação numérica; (d) provedor e escopo do WhatsApp (§7.4).

---

## 9. Confirmação de não-alteração (escopo somente leitura)

**[FATO]** Nenhum arquivo de produto foi criado, alterado ou removido nesta etapa. O único artefato produzido é este relatório. Nenhum comando de escrita foi executado: sem migration, sem seeder, sem suíte de testes, sem build, sem container, sem commit/push/deploy.

**[FATO]** `git status --short` no fechamento da etapa: **176 entradas** = **23** arquivos rastreados modificados + **153** não rastreados, dos quais **1** é este relatório (`?? docs/reports/GRAF-COM-01-A-DIAGNOSTICO.md`). As **175** demais são **pré-existentes** — entregas anteriores ainda não commitadas: `GRAF-BASE-04.R13-F1..F4.2` (backend e frontend de fichas técnicas, incluindo `TechnicalSheetStage.php`, `TechnicalSheetCostService.php`, `TechnicalSheetVersionPresenter.php`, `TechnicalSheetCostPanel.tsx`, `TechnicalSheetStageCard.tsx`, `TechnicalSheetVersionEditor.tsx`, `[id]/page.tsx`), `GRAF-IA-DEMO-01/02/04A/04B/05` (`SuperAgent*`), `GRAF-BASE-04.V15`, `GRAF-INF-RETOMADA-20261026`, evidências de `R13-F2/F3` e a migration `2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php`. Nenhuma delas foi tocada por esta etapa.

---

## Anexo A — Arquivos consultados (somente leitura)

**Backend — aplicação e módulos:** `bootstrap/app.php` · `app/Providers/AppServiceProvider.php` · `app/Http/Middleware/{EnsureModulePermission,EnsureCompanyAdmin,EnsureSuperAdmin,EnsureAdmin,EnsurePasswordChanged,EnsureTokenNotExpired,SecurityHeaders,ForceHttps}.php` · `app/Modules/Auth/{Middleware/CompanyContext.php,Services/*,Models/*,Routes/api.php}` · `app/Modules/Commercial/**` · `app/Modules/Company/{Routes/api.php,Controllers/*}` · `app/Modules/Cpanel/**` · `app/Modules/Materials/**` · `app/Modules/Permissions/{Models,Services/{PermissionService,MenuService}.php,Routes/api.php}` · `app/Modules/ProductiveProcesses/**` · `app/Modules/ProductiveResources/**` · `app/Modules/TechnicalSheets/{Routes/api.php,Services/{TechnicalSheetCostService,TechnicalSheetReadinessService,TechnicalSheetService}.php,Models/*,Presenters/*}` · `app/Services/Audit/AuditLogService.php` · `app/Support/Models/{BelongsToCompany,TracksUserAudit}.php` · `routes/api.php`.

**Backend — dados:** `database/migrations-core/` (97 arquivos; foco em `create_audit_log_table`, `add_security_columns_to_audit_log_table`, `create_commercial_demands_table`, `sanitize_graphics_business_domains`, `create_customers_table`, `create_catalog_*`, `align_clients_commercial_flow`) · `database/seeders/CoreModuleSeeder.php` · `.env.example`.

**Backend — testes:** `tests/Feature/{CustomerCrudTest,CatalogModuleTest,TechnicalSheetCostCalculationTest,TechnicalSheetsModuleTest,MaterialsModuleTest,ProductiveProcessesModuleTest,ProductiveResourcesModuleTest,PermissionsModuleTest,ProductiveMenuIntegrationTest}.php`.

**Frontend:** `app/(main)/**` · `components/{layout/AppHeader.tsx,super-agent/*,ui/DataGrid.tsx,shared/*}` · `lib/{superAgent.ts,superAgentDemo.ts,superAgentVoice.ts,navigation.ts,contextualNavigation.ts}` · `services/{technicalSheetService.ts,materialService.ts,auditLogService.ts,customerService.ts,catalogItemService.ts,catalogCategoryService.ts,productiveResourceService.ts,productiveProcessService.ts,productiveOperationService.ts}`.

**Documentação:** `AGENTS.md` · `docs/{ARCHITECTURE_GUIDE,DOMAIN_MODEL,EXECUTION_ROADMAP,PRODUCT_BRIEF}.md` · `docs/reports/{GRAF-AUD-01,GRAF-AUD-02,GRAF-COR-R3-A,GRAF-COR-R3-B,GRAF-COM-01,GRAF-COM-01-R1,GRAF-COM-02,GRAF-COM-02.1,GRAF-BASE-04.C1,GRAF-BASE-04.C1.H01,GRAF-BASE-04.R13-F*}.md`.

**Infraestrutura:** `infrastructure/tests/run-suites.sh` · `infrastructure/dev/env.example`.

**Ferramentas:** CodeGraph (`codegraph_explore`, índice verificado como atualizado) · leitura direta · busca por regex · comandos somente leitura (`grep`, `find`, `ls`, `wc`, `sed -n`, `git status`).

---

*Fim do relatório GRAF-COM-01-A — documento de diagnóstico, sem implementação e sem alteração de produto.*
