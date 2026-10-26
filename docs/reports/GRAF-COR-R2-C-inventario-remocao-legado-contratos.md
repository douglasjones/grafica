# GRAF-COR-R2-C — Inventário para remoção integral do legado **Contratos**

| Item | Valor |
|---|---|
| SPEC | **GRAF-COR-R2-C** — Inventário de remoção integral do legado Contratos |
| Natureza desta entrega | **Documento de inventário, somente leitura.** Nenhum arquivo de código, migration, seeder, banco, container ou configuração foi criado, alterado, movido ou removido |
| Entregável único | `docs/reports/GRAF-COR-R2-C-inventario-remocao-legado-contratos.md` |
| Produto | GPROS Gráfica |
| Data da execução | 14 de outubro de 2026 |
| Branch / HEAD (before) | `main` @ `06ed875a3d2ad824e5d0a12d12842691ff06ae32` — *feat(nucleo-saas): consolida M2.10–M3.3 (ambiente descartável, banco limpo, provisão e navegação)* (2026-10-12 14:07:22 -0300) |
| Árvore de trabalho (before) | **Suja, 26 entradas** (`git status --porcelain`), decorrentes das entregas R1, R2, R3-A/B e M4.1 — nenhuma delas commitada |
| Ambientes consultados | Banco descartável `gpros_sanit` (contêiner `gpros_sanit_mysql`, MySQL 8.0.46) — somente `SELECT`; filesystem do repositório — somente leitura |
| Precedentes | `GRAF-AUD-01` (inventário de herança), `GRAF-COR-R1` (seeder raiz neutralizado), `GRAF-COR-R2` (exposição da navegação) — o R2 foi **rejeitado** por apenas ocultar a navegação, mantendo o legado vivo |
| Status | Inventário concluído. **STOP respeitado**: nenhuma SPEC de remoção foi iniciada e R1/R3/M4.1 não foram tocadas |

---

## 0. Natureza e limites desta entrega

1. Esta entrega é **diagnóstica**. Ela não executa, propõe em detalhe nem autoriza a remoção: entrega o **inventário completo**, a **classificação de dependências**, a **sequência proposta**, os **riscos** e as **decisões pendentes** para que a SPEC de remoção possa ser escrita com escopo fechado.
2. Nada foi escrito fora deste arquivo. Não houve `migrate`, `seed`, `provision`, `docker restart`, `npm`, `git add/commit/push` nem edição de código.
3. Todas as leituras de banco foram `SELECT` contra o banco descartável `gpros_sanit`. Nenhum `DELETE`, `UPDATE`, `INSERT` ou DDL foi emitido.
4. O documento **não decide** o destino do domínio "proposta fechada que vira acompanhamento contratual". Essa é uma decisão de produto e está isolada na §12.

---

## 1. Método, ferramentas e rastreabilidade

### 1.1 CodeGraph (obrigatório pelo AGENTS.md)

| Passo | Resultado |
|---|---|
| MCP `codegraph_explore` | **Indisponível nesta sessão** — contingência registrada |
| `codegraph status` (CLI) | Índice **up-to-date**, 299 arquivos indexados (169 `php`, 81 `tsx`, 41 `typescript`, 5 `javascript`, 2 `yaml`, 1 `xml`); 46 campos, 30 rotas, 3 traits, 1 componente |
| `codegraph explore 'ContractService syncContractFromProposal Contract'` | 50 símbolos em 4 arquivos; blast radius: `ContractService` (3 chamadores), `syncContractFromProposal` (2 chamadores internos), `ClientContractService` (2 chamadores), `ClientContract` (1 chamador) — **nenhum símbolo com teste de cobertura** |

O CodeGraph foi a **primeira** ferramenta de descoberta usada, conforme a ordem obrigatória do AGENTS.md. As demais consultas (`grep`, leitura direta e `information_schema`) foram usadas apenas para complementar o índice — em especial para **seeders, migrations, permissões e dados de banco**, que o índice não cobre.

### 1.2 Ferramentas complementares

- `git --no-pager diff/log/show/status` — para distinguir o que já foi removido na árvore de trabalho do que ainda existe em `HEAD` (essencial: a página `/comercial/contratos` **já não existe** no working tree, apenas em `HEAD`).
- `information_schema` (tabelas, colunas, `KEY_COLUMN_USAGE`) — para fechar o mapa de FKs, incluindo FKs **inversas** (quem aponta para `contracts`).
- Leitura direta dos arquivos de código, seeders, migrations e testes.

---

## 2. Objeto inventariado: o que é o "legado Contratos"

O legado Contratos no GPROS Gráfica **não é um módulo**: é um **domínio paralelo** ao módulo Propostas, herdado do projeto-base Facilities e nunca convergido. Ele se materializa em **quatro superfícies independentes** que precisam ser removidas em conjunto:

| Superfície | Descrição | Estado atual |
|---|---|---|
| **S1 — Modelo de dados** | Tabelas `contracts` (31 colunas) e `contract_services` (18 colunas), com 11 FKs internas/externas | Criadas e aplicadas (batch 1) |
| **S2 — API de contratos do cliente** | `ClientContractController` + `ClientContractService` + 3 rotas em `Clients/Routes/api.php` + 2 models em `app/Models` | Ativas e funcionais |
| **S3 — Sincronização automática proposta → contrato** | `ProposalService::syncContractFromProposal()` grava `contracts`/`contract_services` ao fechar uma proposta | Ativa, com 2 pontos de chamada |
| **S4 — UI/navegação/permissões** | Página placeholder `/comercial/contratos` (**já removida** no working tree), helper `clientContractService.ts`, aba `contratos` da página do cliente (código morto parcial), módulo `contracts` + 3 funcionalidades + permissões de grupo/template | Parcialmente removida pelo R2 |

**Distinção decisiva herdada do R2 e confirmada neste inventário:** a **aba de contratos do cliente** (S2) **não depende** do módulo `contracts` — seus endpoints usam `module.permission:clients.cadastro`. Porém, para uma **remoção integral**, S2 também deixa de existir, e essa é a diferença central entre o R2 (ocultar) e o R2-C (remover).

---

## 3. Classificação de dependências (A / B / C / D)

- **A — Exclusivo de Contratos**: o arquivo/registro só existe por causa do legado. Remoção = apagar o artefato inteiro.
- **B — Compartilhado com pontos de acoplamento**: o artefato continua existindo depois da remoção, mas possui trechos que precisam ser **cirurgicamente excisados**.
- **C — Banco, dados, migrations, seeds e permissões**: artefatos de persistência/provisionamento.
- **D — A decidir / falso positivo**: referência textual ou coincidência de nomenclatura que **não** é o legado Contratos.

### 3.1 Classe A — artefatos 100 % exclusivos do legado Contratos

#### A1 — Backend: models

| # | Arquivo | Linhas | Evidência de exclusividade |
|---|---|---|---|
| A1.1 | `backend/app/Models/Contract.php` | 124 | `$table = 'contracts'` (L23); `fillable` (L25); `casts()` (L55); accessor `status()` (L80); 7 relações: `client()` L90, `sourceProposal()` L95, `linkedCompany()` L100, `responsibleCompanyDocument()` L105, `parentContract()` L110, `childContracts()` L115, `services()` L120. Únicos consumidores: `ClientContractService` e `ProposalService` |
| A1.2 | `backend/app/Models/ContractService.php` | 63 | `$table = 'contract_services'` (L19); `contract()` L50. Consumidores: `ClientContractService`, `ProposalService`, `Contract` |

> Observação de nomenclatura: `App\Models\ContractService` (model) **não deve ser confundido** com `App\Modules\Clients\Services\ClientContractService` (service). Ambos desaparecem na remoção.

#### A2 — Backend: controller, service e rotas

| # | Arquivo / endpoint | Linhas | Evidência |
|---|---|---|---|
| A2.1 | `backend/app/Modules/Clients/Controllers/ClientContractController.php` | 72 | `index()` L14, `store()` L21, `update()` L47; valida `contract_category in:fixed_contract,contract_addendum,extra_service_period` e `status in:em_implantacao,paused,active,ended` |
| A2.2 | `backend/app/Modules/Clients/Services/ClientContractService.php` | 269 | 15 métodos: `listByClient` L22, `create` L31, `update` L67, `resolveProposalId` L104, `generateCode` L124, `resolveLinkedCompanyId` L129, `syncClientStatus` L159, `resolveClientStatusValue` L168, `getClientStatusValues` L188, `syncItems` L202, `resolveService` L227, `resolveRole` L243, `nullableString` L263 |
| A2.3 | `backend/app/Modules/Clients/Routes/api.php` L46 | — | `GET clients/{clientId}/contracts` → `module.permission:clients.cadastro,view` |
| A2.4 | `backend/app/Modules/Clients/Routes/api.php` L47 | — | `POST clients/{clientId}/contracts` → `module.permission:clients.cadastro,create` |
| A2.5 | `backend/app/Modules/Clients/Routes/api.php` L48 | — | `PUT client-contracts/{id}` → `module.permission:clients.cadastro,update` |
| A2.6 | `backend/app/Modules/Clients/Routes/api.php` L3 | — | `use App\Modules\Clients\Controllers\ClientContractController;` (import a remover no mesmo passo) |

#### A3 — Frontend

| # | Arquivo | Linhas | Evidência |
|---|---|---|---|
| A3.1 | `frontend/services/clientContractService.ts` | 89 | Interfaces `ClientContractServiceItem` L3, `ClientContract` L26, `ClientContractPayload` L54; chamadas `GET /clients/{clientId}/contracts` L73, `POST` L78, `PUT /client-contracts/{id}` L83. **Único consumidor**: página de detalhe do cliente |
| A3.2 | `frontend/app/(main)/comercial/contratos/page.tsx` | 7 (em `HEAD`) | **Já removido na árvore de trabalho** (`git status` = ` D`). Em `HEAD` era um placeholder de 7 linhas, sem imports, sem consumidores e sem função de negócio |
| A3.3 | `frontend/app/(main)/comercial/contratos/` (diretório) | — | Já removido no working tree; a ausência do diretório é o que faz o App Router devolver 404 |

#### A4 — Migrations curadas (`backend/database/migrations-core/`) — 11 arquivos

| # | Arquivo | Objeto |
|---|---|---|
| A4.1 | `2026_04_22_160015_create_contracts_table.php` | cria `contracts` |
| A4.2 | `2026_04_22_160017_create_contract_services_table.php` | cria `contract_services` |
| A4.3 | `2026_07_10_182000_add_client_links_to_contracts_table.php` | `client_id`, `source_proposal_id`, `linked_company_id` |
| A4.4 | `2026_07_10_193000_expand_contract_services_for_client_contracts.php` | colunas de serviço e valores |
| A4.5 | `2026_07_10_194000_add_contract_category_and_linked_company_to_contracts.php` | `contract_category` |
| A4.6 | `2026_08_14_120000_expand_contracts_for_work_site_contracts.php` | campos de obra, contrato-pai e aplicações |
| A4.7 | `2026_08_14_120100_expand_contract_services_for_work_site_contracts.php` | `shift_info`, `scale_info`, `service_name` |
| A4.8 | `2026_08_14_130000_make_role_id_nullable_on_contract_services.php` | `role_id` nullable |
| A4.9 | `2026_08_14_131000_make_unit_and_total_value_nullable_on_contract_services.php` | `unit_value` / `total_value` nullable |
| A4.10 | `2026_09_04_120000_normalize_contract_status_case.php` | normaliza `status` |
| A4.11 | `2026_09_04_130000_add_closing_fields_to_contracts_table.php` | `closed_at`, `closing_notes`, `term_months` |

Todas estão **aplicadas no banco descartável, batch 1** (evidência na §5.3). O `README.md` de `migrations-core` define que cada arquivo deste diretório é **cópia fiel** (`sha256` idêntico) ou **cópia adaptada** (com cabeçalho `M3.1 — CÓPIA ADAPTADA`) de uma migration histórica, ou uma migration **nova do próprio núcleo** — o que **proíbe editar** um arquivo já aplicado e obriga que a remoção de tabelas aconteça por uma **migration nova e destrutiva** (ver §7.4).

#### A5 — Testes

| # | Arquivo | Linhas | Situação |
|---|---|---|---|
| A5.1 | `backend/tests/Feature/ContractsExposureRemovalTest.php` | 731 | Teste **criado pelo R2** para provar que os contratos **permanecem** (módulo, permissões, tabelas, APIs e aba do cliente). É exatamente o **oposto** do objetivo do R2-C: precisa ser **removido ou reescrito** |
| A5.2 | `backend/tests/Unit/CoreContractStructureTest.php` | — | Já modificado pelo R2: método renomeado para `test_contracts_module_keeps_the_contratos_label_outside_the_navigation()` e novo `test_contracts_placeholder_page_was_removed_and_has_no_replacement()`. Contém asserções que **serão invalidadas** pela remoção |

### 3.2 Classe B — artefatos compartilhados com acoplamento ao legado

#### B1 — `backend/app/Modules/Clients/Services/ProposalService.php`

| Ponto | Linhas | Conteúdo | Ação necessária |
|---|---|---|---|
| Import do model `Contract` | L5 | `use App\Models\Contract;` | remover |
| Import do model `ContractService` | L6 | `use App\Models\ContractService;` | remover |
| Chamada de sincronização no `store` | L75 | `$this->syncContractFromProposal($proposal->fresh(['items']));` | remover a chamada |
| Chamada de sincronização no `update` | L156 | `$this->syncContractFromProposal($freshProposal);` | remover a chamada |
| Método `syncContractFromProposal()` | L378–L426 | cria/atualiza `contracts` + `ContractService` a partir dos itens da proposta; usa `Contract::updateOrCreate`, `generateCode`, `syncClientStatus` | remover o método inteiro (~49 linhas) |
| Método `normalizeContractServiceNotes()` | L448–L453 | higieniza `notes` para gravar em `contract_services` | remover (uso exclusivo do método acima) |

**Risco associado:** remover a chamada em L75/L156 altera o comportamento observável de `POST/PUT /proposals` — deixa de existir o efeito colateral de criação de contrato. Como `contracts` está vazio no banco descartável (§5.1), não há dado a migrar.

#### B2 — `backend/app/Modules/Clients/Models/ClientProposal.php`

| Ponto | Linhas | Conteúdo | Natureza |
|---|---|---|---|
| Constante `TYPE_PROPOSAL = 1` | L49 | proposta comercial | **Preservar** |
| Constante `TYPE_CONTRACT = 2` | L50 | **"Contrato"** — vocabulário do legado | **Decidir (B/D crítico)** |
| Array de status de contrato | L61–L65 | `em_implantacao`, `paused`, `active`, `ended` para o tipo contrato | Vinculado a `TYPE_CONTRACT` |
| Constante `CONTRACT_STATUSES` | L77–L83 | espelho do array acima | Vinculado a `TYPE_CONTRACT` |
| Método `isContract()` | L122–L125 | `return $this->type === self::TYPE_CONTRACT;` | Vinculado a `TYPE_CONTRACT` |
| Accessor `getTypeLabelAttribute()` | L158–L161 | `return $this->type === self::TYPE_CONTRACT ? 'Contrato' : 'Proposta';` | Vinculado a `TYPE_CONTRACT` |

**Este é o único acoplamento "semântico" real do inventário.** Três usos de `TYPE_CONTRACT` foram localizados em todo o backend:

```
backend/app/Modules/Clients/Models/ClientProposal.php:50   const TYPE_CONTRACT = 2;
backend/app/Modules/Clients/Models/ClientProposal.php:124  return $this->type === self::TYPE_CONTRACT;
backend/app/Modules/Clients/Models/ClientProposal.php:160  $this->type === self::TYPE_CONTRACT ? 'Contrato' : 'Proposta'
backend/app/Modules/Clients/Services/ClientService.php:217 ->where('type', ClientProposal::TYPE_CONTRACT)
```

Nenhum outro arquivo, teste, seeder ou migration usa `TYPE_CONTRACT`, `isContract()` ou `CONTRACT_STATUSES`.

#### B3 — `backend/app/Modules/Clients/Services/ClientService.php`

| Ponto | Linhas | Conteúdo | Ação |
|---|---|---|---|
| Guard `validateContractClosing()` | L157–L166 | bloqueia a mudança de status do cliente para fechado/contratado exigindo uma proposta **do tipo contrato** ativa | **Decidir** |
| Consulta `->where('type', ClientProposal::TYPE_CONTRACT)` | L217 | única query que filtra `type = 2` em todo o backend | **Decidir** |

Comportamento atual: ao mudar o status do cliente para `em_implantacao` / `implantado`, o serviço exige que exista uma `client_proposals` com `type = 2` e status ativo; caso contrário lança exceção de validação.

**Achado relevante:** `ProposalService::create()` **força** `type = TYPE_PROPOSAL` (L57–L58) e nenhum outro ponto do código cria `type = 2`. Portanto, na prática, **não existe caminho de escrita** que produza `type = 2` — a regra `validateContractClosing()` é hoje **inalcançável** e o dado correspondente está **zerado** no banco descartável (§5.1). Se a decisão da §12 for "remover o vocabulário de contrato", esta é a **única regra de negócio** que perde efeito.

#### B4 — `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx` (2.575 linhas)

| Ponto | Linhas | Conteúdo | Classificação |
|---|---|---|---|
| Import do serviço | bloco de imports | `import { clientContractService, type ClientContract, type ClientContractPayload } from '@/services/clientContractService'` | **Remover junto com A3.1** |
| Tipos `ContractStatus` / `ContractCategory` | L69–L70 | `'em_implantacao' \| 'paused' \| 'active' \| 'ended'` e `'fixed_contract' \| 'contract_addendum' \| 'extra_service_period'` | Legado exclusivo |
| `CONTRACT_STATUS_OPTIONS` | L83–L88 | 4 opções de status de contrato | Legado exclusivo |
| `CONTRACT_CATEGORY_OPTIONS` | L90–L94 | 3 opções de categoria de contrato | Legado exclusivo |
| `formatContractStatusLabel()` | L182–L185 | rótulo de status de contrato | Legado exclusivo |
| `resolveContractBadgeClass()` | L187–L192 | badge de status de contrato | **Código morto** (1 ocorrência — nunca chamado) |
| `resolveContractBadgeVariant()` | L194–L201 | variante de badge de contrato | Legado exclusivo |
| Estado de contratos | L367–L372 | `contracts`, `showContractModal`, `isSavingContract`, `editingContract`, `contractMonthlyValueInput`, `contractItems` | Legado exclusivo |
| Array `tabs` | L374–L380 | **não contém** a chave `'contratos'` — a aba já é órfã da navegação | Achado |
| `contractSummaryCards` | L411–L438 | 4 cards de resumo contratual (`Contratos ativos`, `Último contrato`, `Início mais recente`, `Valor mensal total`) | Legado exclusivo |

**Confirmado neste inventário:** a aba `contratos` já **não** está no array `tabs` (L374–L380), cujo tipo é `TabsItem<'visao' | 'dados' | 'contatos' | 'ocorrencias' | 'propostas'>` — ou seja, **não há rota de UI que renderize o conteúdo contratual** da página do cliente. O que permanece no arquivo é: estado, tipos, helpers, cards e o serviço importado, todos **sem ponto de renderização alcançável**. Isso reduz drasticamente o risco da remoção em B4: é limpeza de massa morta, não amputação de tela viva.

#### B5 — `frontend/services/proposalService.ts` e telas comerciais

| Ponto | Linhas | Conteúdo | Classificação |
|---|---|---|---|
| Comentário de enum | `proposalService.ts` L9 | `// 1=Proposta, 2=Contrato` | **Classe D** — descreve `ClientProposal::type`; ajustar conforme a decisão da §12 |
| Status de cliente | `comercial/clientes/page.tsx` L542 | `contrato_fechado: 'fechado'` — status do **cliente**, não do legado Contratos | **Classe D — falso positivo** |
| Textos de UI | `comercial/demandas/page.tsx` L665 | menção textual em descrição de tela | **Classe D — falso positivo** |
| Textos de UI | `configuracoes/page.tsx` L1108 | "propostas, contratos" em texto informativo | **Classe D — falso positivo** |
| Docblock | `Clients/Controllers/ProposalController.php` L68 | comentário sobre o endpoint de propostas | **Classe D — falso positivo** |

#### B6 — Seeders (fluxo oficial)

| Ponto | Linhas | Conteúdo | Ação |
|---|---|---|---|
| `backend/database/seeders/CoreModuleSeeder.php` | ~L92–L104 | registro do módulo `contracts` (`slug`, `name` = "Contratos", `parent_id` = `comercial`, `level` = 2, `route` = `/comercial/contratos`, `icon` = `file-text`, `order` = 3, `is_permissionable` = `true`) — **já com `'active' => false`** pelo R2 | **Remover o registro** (o R2-C vai além do R2) |
| `backend/database/seeders/CoreModuleSeeder.php` | ~L193–L197 | funcionalidades `contracts.cadastro`, `contracts.servicos`, `contracts.aditivos` | **Remover as 3 funcionalidades** |
| `backend/database/seeders/GroupTemplateSeeder.php` | L28 | template `financeiro` concede permissão **somente leitura** a `contracts.*` | **Remover a linha** |
| `backend/database/seeders/ModuleFunctionalitySeeder.php` | L20–L24, L78 | seeder legado (`contracts`) — **não acionado** pelo fluxo oficial | Classe C/D |
| `backend/database/seeders/ModuleSeeder.php` | L25 | módulo legado id 5 `contracts` | Legado |
| `backend/database/seeders/ModuleFixSeeder.php` | L67 | `'contracts' => '/comercial/contratos'` | Legado |

**Achado operacional relevante:** `CoreProvisionSeeder::provisionGroupPermissions()` (L234–L252) concede permissões apenas a módulos com `is_active = true`. Como o seeder pós-R2 grava `contracts` com `active => false`, a permissão de `contracts` **deixa de ser concedida em provisionamentos novos** — mas **permanece concedida** em bancos já provisionados (4 registros para o grupo 2 no banco descartável, §5.5). Uma remoção integral precisa, portanto, tratar explicitamente **o legado já instalado**, e não apenas o provisionamento futuro.

#### B7 — Testes que atravessam o legado

| Arquivo | Conteúdo | Ação |
|---|---|---|
| `backend/tests/Feature/CoreSaasBootstrapTest.php` L222–L236 | verifica que o módulo `contracts` existe e está fora da navegação | **Reescrever** para "não existe" |
| `backend/tests/Unit/CoreContractStructureTest.php` | verifica módulo, página placeholder e rótulos de contrato | **Reescrever/reduzir** |

### 3.3 Classe C — banco, dados, migrations aplicadas e permissões

Dados brutos na §5. Resumo dos artefatos de persistência:

| Artefato | Objeto | Observação |
|---|---|---|
| Tabela `contracts` | 31 colunas | 6 FKs de saída (ver §4.2) |
| Tabela `contract_services` | 18 colunas | 5 FKs de saída (ver §4.2) |
| Migrations aplicadas | 11 registros na tabela `migrations` (batch 1) | arquivos em `migrations-core` (A4) |
| Módulo `modules` | `slug = contracts` (id 5), `parent_id` = `comercial` (id 3), `level` 2 | `is_active = 1` **no banco** — divergente do seeder pós-R2 |
| Funcionalidades (linhas de `modules` nível 3) | ids 15, 16, 17 (parent_id = 5) → `contracts.cadastro`, `contracts.servicos`, `contracts.aditivos` | `is_active = 1`. **Não existe tabela `module_functionalities`** no schema do núcleo: funcionalidades são linhas de `modules` com `level = 3` |
| Permissões `group_module_permissions` | 4 registros para o grupo id 2 ("Administrador") | concedidas no provisionamento pré-R2 |
| Permissões `group_template_permissions` | 8 registros ligados aos 4 registros `contracts*` | templates de perfil (ex.: `financeiro`) |

### 3.4 Classe D — a decidir ou falso positivo

1. **Falsos positivos confirmados** (não remover): `Illuminate\Contracts\*` em `User.php`, `ClientGroupService.php`, `CommercialDemandService.php`, `CoreMigrationServiceProvider.php` e `CoreSaasBootstrapTest` L16; `contrato_fechado` (status de cliente); menções textuais em Demandas e Configurações; docblock de `ProposalController`.
2. **A decidir**: `ClientProposal::TYPE_CONTRACT` e o vocabulário "Contrato" dentro de propostas (§12, decisão D1).
3. **Artefato de build a tratar**: `frontend/.next/types/app/(main)/comercial/contratos/page.ts` e correlatos ainda existem no disco. Estão **fora do Git** (`.gitignore` L7 = `/frontend/.next`), mas um `next build` incremental pode manter rota fantasma enquanto o cache não for limpo. A validação da remoção deve prever `rm -rf frontend/.next` antes do build.

---

## 4. Mapa de dependências (visão consolidada)

### 4.1 Cadeia de acoplamento

```
                      ┌──────────────────────────── seeders (fluxo oficial) ───────────────────────────┐
                      │ CoreModuleSeeder: módulo `contracts` + funcionalidades contracts.cadastro/     │
                      │ servicos/aditivos        GroupTemplateSeeder: template `financeiro` (read-only) │
                      └───────────────────────────────────┬────────────────────────────────────────────┘
                                                          │ grava
                                                          ▼
   modules (nivel 2: contracts)  ──parent──▶  modules (nivel 3: contracts.*)
                                                          │
                                                          ▼
                                            group_module_permissions / group_template_permissions
                                                          │  (consumidas por)
                                                          ▼
   MenuService::getUserMenu ──▶ Sidebar.tsx ──▶ /comercial/contratos  [PÁGINA JÁ REMOVIDA NO WT]

   ─────────────────────────────── API de contratos do cliente (S2) ───────────────────────────────
   frontend/services/clientContractService.ts
        │ GET/POST /clients/{clientId}/contracts, PUT /client-contracts/{id}
        ▼
   Clients/Routes/api.php (L46-L48, middlewares module.permission:clients.cadastro)
        │
        ├─▶ ClientContractController (index/store/update)
        │        │
        │        ▼
        │   ClientContractService ──▶ App\Models\Contract ──▶ tabela `contracts`
        │        │                ──▶ App\Models\ContractService ──▶ tabela `contract_services`
        │        └── syncClientStatus() ──▶ altera `clients.status`
        │
        └─▶ frontend/app/(main)/comercial/clientes/[clientId]/page.tsx
                 (import do serviço, tipos, opções, helpers, estado, contractSummaryCards)
                 └── a aba `'contratos'` NÃO está no array `tabs` (L374-L380) → massa morta

   ────────────────── Sincronização automática proposta → contrato (S3) ──────────────────
   ProposalService::store (L75) ─┐
   ProposalService::update (L156)┴─▶ syncContractFromProposal() (L378-L426)
                                        ├─▶ Contract::updateOrCreate + generateCode()
                                        ├─▶ ContractService (upsert de itens)
                                        └─▶ normalizeContractServiceNotes() (L448-L453)

   ────────────────── Vocabulário "contrato" dentro de propostas (acoplamento semântico) ──────────────────
   ClientProposal::TYPE_CONTRACT (L50)
        ├─▶ isContract() (L122-L125)
        ├─▶ getTypeLabelAttribute() (L158-L161)
        ├─▶ CONTRACT_STATUSES (L77-L83) + status array (L61-L65)
        └─▶ ClientService::validateContractClosing() (L157-L166, L217)   ← único efeito de negócio
```

### 4.2 FKs mapeadas (fonte: `information_schema.KEY_COLUMN_USAGE`, banco `gpros_sanit`)

**Saída de `contracts` (6 FKs — a tabela é dependente, pode ser dropada antes das tabelas-referência):**

| Constraint | Coluna | Referencia |
|---|---|---|
| `contracts_client_id_foreign` | `client_id` | `clients.id` |
| `contracts_company_id_foreign` | `company_id` | `companies.id` |
| `contracts_linked_company_id_foreign` | `linked_company_id` | `companies.id` |
| `contracts_responsible_company_document_id_foreign` | `responsible_company_document_id` | `company_documents.id` |
| `contracts_source_proposal_id_foreign` | `source_proposal_id` | `client_proposals.id` |
| `fk_contracts_parent_contract` | `parent_contract_id` | `contracts.id` (auto-referência) |

**Saída de `contract_services` (5 entries/4 constraints — inclui FK composta):**

| Constraint | Coluna(s) | Referencia |
|---|---|---|
| `contract_services_company_id_foreign` | `company_id` | `companies.id` |
| `contract_services_contract_id_foreign` | `contract_id` | `contracts.id` |
| `contract_services_service_id_foreign` | `service_id` | `services.id` |
| `fk_contract_services_role_company` | `company_id`, `role_id` | `roles.company_id`, `roles.id` (**FK composta**) |

**Entrada (FKs inversas — quem aponta para `contracts`/`contract_services`):** nenhuma tabela além de `contract_services` e da própria `contracts` (auto-referência). Consulta executada em `KEY_COLUMN_USAGE` filtrando `REFERENCED_TABLE_NAME IN ('contracts','contract_services')` retorna **exclusivamente** essas linhas.

> **Consequência para o plano de remoção:** como não há dependentes externos, a ordem correta é `contract_services` → `contracts`, com `dropForeign` de `fk_contract_services_role_company` antes (por causa da FK composta com `roles`).

### 4.3 Inventário quantitativo (contagem de artefatos)

| Camada | Artefatos exclusivos | Artefatos com acoplamento |
|---|---|---|
| Models backend | 2 | 1 (`ClientProposal`) |
| Controllers backend | 1 | 0 |
| Services backend | 1 | 2 (`ProposalService`, `ClientService`) |
| Rotas (endpoints) | 3 + 1 import | 0 |
| Frontend (arquivos) | 2 (1 já removido) | 1 (`[clientId]/page.tsx`) |
| Frontend (serviços) | 1 | 0 |
| Migrations | 11 | 0 |
| Seeders | 0 (são linhas dentro de seeders vivos) | 2 (`CoreModuleSeeder`, `GroupTemplateSeeder`) |
| Testes | 2 (a remover/reescrever) | 2 (`CoreSaasBootstrapTest`, `CoreContractStructureTest`) |
| Tabelas | 2 | 0 |
| Registros de metadados | 4 (`modules`) + 12 (`permissions`) + 11 (`migrations`) | 0 |
| **Total estimado de arquivos tocados** | **20 exclusivos** | **6 compartilhados** |

---

## 5. Estado do banco isolado (`gpros_sanit`) — evidências

Consulta executada: `docker exec -e MYSQL_PWD=... gpros_sanit_mysql mysql -uroot -t -e "..."` (somente `SELECT` e `information_schema`).

### 5.1 Volumetria

| Métrica | Valor |
|---|---|
| `contracts` — linhas | **0** |
| `contracts` — colunas / índices / FKs de saída | **31 / 10 / 6** |
| `contract_services` — linhas | **0** |
| `contract_services` — colunas / índices / FKs de saída | **18 / 7 / 4** (5 entradas de coluna) |
| `clients` — linhas | 1 |
| `client_proposals` — linhas | **0** |
| `client_proposals` com `type = 2` | **0** |
| Migrations `%contract%` aplicadas | **11** (todas batch 1) |

**Conclusão de impacto sobre dados:** a remoção das tabelas **não destrói nenhum registro de negócio** no ambiente descartável — ambas as tabelas estão vazias. Não há dado histórico a exportar, migrar ou arquivar neste ambiente.

### 5.2 Metadados de módulos (`modules`)

| id | slug | name | parent_id | level | route | is_active | is_permissionable |
|---|---|---|---|---|---|---|---|
| 5 | `contracts` | Contratos | 3 (`comercial`) | 2 | `/comercial/contratos` | **1** | 1 |
| 15 | `contracts.cadastro` | Cadastro de contratos | 5 | 3 | NULL | 1 | 1 |
| 16 | `contracts.servicos` | Serviços do contrato | 5 | 3 | NULL | 1 | 1 |
| 17 | `contracts.aditivos` | Aditivos | 5 | 3 | NULL | 1 | 1 |

**Divergência confirmada:** o banco está **provisionado antes do R2** (`is_active = 1`), enquanto o seeder pós-R2 (árvore de trabalho) grava `'active' => false`. Isso significa que **o R2 não teve efeito neste banco** e que qualquer verificação de "o item saiu do menu" depende de novo provisionamento (ou do valor `is_active` na tabela). Achado importante para o escopo da remoção: **a remoção não pode depender apenas de re-seed** — ela precisa tratar bancos já instalados.

### 5.3 Migrations aplicadas (batch 1)

Todas as 11 migrations de `contracts`/`contract_services` estão registradas na tabela `migrations` com **`batch = 1`** — ou seja, fazem parte da carga inicial e **não** de um lote incremental. Consequências:

- `php artisan migrate:rollback` reverteria **o batch inteiro** (não apenas contratos) — **não é uma opção segura** neste banco.
- O caminho correto é uma **migration nova em `migrations-core`** que execute `dropIfExists` das tabelas, mantendo os arquivos históricos intactos (coerente com o `README.md` de `migrations-core`, que proíbe editar migrations já aplicadas).

### 5.4 Funcionalidades

Não existe tabela `module_functionalities`: as funcionalidades são **linhas da própria tabela `modules`** com `level = 3`. As três funcionalidades de contratos (ids 15, 16, 17) estão ativas e vinculadas ao módulo id 5.

### 5.5 Permissões

| Tabela | Registros ligados a `contracts%` |
|---|---|
| `group_module_permissions` | **4** (grupo id 2 = "Administrador", concedidos no provisionamento pré-R2) |
| `group_template_permissions` | **8** |

`CoreProvisionSeeder::provisionGroupPermissions()` (L234–L252) só concede módulos com `is_active = true`; logo, com o seeder pós-R2, a permissão de `contracts` deixa de ser concedida **em bancos novos**, mas **continua presente nos bancos antigos** — os 4 + 8 registros acima são exatamente esse resíduo. A remoção integral precisa prever a **limpeza explícita** desses registros (via migration de dados ou comando de saneamento), além de removê-los do seeder.

### 5.6 Rotas da API expostas hoje

`GET /api/v1/clients/{clientId}/contracts`, `POST /api/v1/clients/{clientId}/contracts` e `PUT /api/v1/client-contracts/{id}` estão **ativas** e não dependem do módulo `contracts` (usam `module.permission:clients.cadastro`). Ocultar o menu (R2) **não** as desligou — é essa a razão técnica pela qual o R2 foi considerado insuficiente.

---

## 6. Cobertura de testes atual (o que protege o legado)

| Teste | Arquivo | O que afirma hoje | Efeito da remoção |
|---|---|---|---|
| `ContractsExposureRemovalTest` (Feature, 731 linhas) | `backend/tests/Feature/ContractsExposureRemovalTest.php` (untracked) | que o módulo `contracts` **existe**, que as funcionalidades e permissões **permanecem**, que as tabelas `contracts`/`contract_services` **existem** e que a aba de contratos do cliente **continua funcional** | **Quebra integralmente.** Deve ser substituído por um teste de remoção (`ContractsLegacyRemovalTest`) que afirme o inverso |
| `CoreContractStructureTest` (Unit) | `backend/tests/Unit/CoreContractStructureTest.php` (modificado) | `test_contracts_module_keeps_the_contratos_label_outside_the_navigation()` + `test_contracts_placeholder_page_was_removed_and_has_no_replacement()` | **Quebra.** As asserções passam a ser "o módulo não existe mais" |
| `CoreSaasBootstrapTest` (Feature) | `backend/tests/Feature/CoreSaasBootstrapTest.php` L222–L236 (modificado) | que o bootstrap SaaS deixa `contracts` fora da navegação | **Ajuste necessário** para "não existe no bootstrap" |
| `DatabaseSeederNeutralizationTest` | untracked | que o `DatabaseSeeder` legado foi neutralizado (R1) | Provavelmente **indiferente**; precisa confirmação após a remoção |

**Conclusão:** existem **duas** suítes que hoje **exigem a presença** do legado. Nenhuma suíte cobre o comportamento novo desejado (removido). Isso significa que o R2-C precisa, obrigatoriamente, incluir a **inversão** dessas asserções — caso contrário a suíte falha e a remoção não passa no gate de qualidade.

---

## 7. Achados críticos, armadilhas e pontos de atenção

### 7.1 A remoção não é só "apagar arquivos" — há massa morta em arquivo vivo

`frontend/app/(main)/comercial/clientes/[clientId]/page.tsx` (2.575 linhas) contém **9 blocos** de código exclusivo de contratos (§3.2/B4), incluindo **um que nunca é chamado** (`resolveContractBadgeClass`, L187–L192) e a aba `'contratos'` **já ausente** do array `tabs`. Ou seja: **não existe caminho de UI que renderize nada disso hoje**. A remoção é de baixo risco funcional, mas exige cirurgia cuidadosa em um arquivo grande para não quebrar `lint`/`tsc` (imports e tipos órfãos).

### 7.2 `TYPE_CONTRACT` é o único vetor de acoplamento semântico

Remover o legado Contratos **não obriga** a remover `ClientProposal::TYPE_CONTRACT` (nenhuma tabela depende dele e `type = 2` está zerado). Porém, **se** o objetivo do R2-C é erradicar o vocabulário "contrato" do produto, então `TYPE_CONTRACT`, `isContract()`, `CONTRACT_STATUSES`, o accessor `getTypeLabelAttribute()` e o `validateContractClosing()` de `ClientService` (L157–L166) **passam a ser os últimos resquícios** — e a remoção deles altera uma **regra de negócio** (bloqueio de mudança de status do cliente). Isso está isolado como decisão D1 na §12 e **não deve ser resolvido por inferência**.

### 7.3 FKs com `roles` e `company_documents` — risco de ordem errada no DDL

`contract_services` possui uma **FK composta** (`fk_contract_services_role_company` → `roles(company_id, id)`) e `contracts` referencia `company_documents`. A ordem de `DROP` deve ser: `contract_services` → `contracts`; e, ao usar `Schema::dropIfExists`, o Laravel resolve as FKs internas, mas a FK composta com `roles` exige que a migration **não** dependa de `dropForeign` implícito — recomenda-se `dropForeign(['company_id','role_id'])` explícito antes do `dropIfExists` (ou `SET FOREIGN_KEY_CHECKS=0` temporário, a ser avaliado na SPEC de remoção).

### 7.4 Migrations: arquivos históricos vs. novo artefato destrutivo

Três caminhos possíveis, com consequências distintas:

| Opção | Descrição | Prós | Contras |
|---|---|---|---|
| **M1** | Nova migration em `migrations-core` com `dropIfExists` das 2 tabelas + `delete` dos registros de `modules`/permissões; **manter** os 11 arquivos históricos | Coerente com o `README.md` de `migrations-core`; migrations continuam sendo um log fiel; `migrate` do zero cria e depois derruba (aceitável em banco vazio) | Um banco novo executa 11 migrations para depois derrubar |
| **M2** | Remover os 11 arquivos de `migrations-core` + `delete` das 11 linhas de `migrations` + `dropIfExists` por migration nova | Banco novo nasce limpo; histórico sem ruído | Viola a regra de "cópia fiel / não editar" e deixa o repositório sem rastro da decisão; exige limpeza manual da tabela `migrations` |
| **M3** | Manter tudo e apenas desativar (status quo do R2) | Zero risco | **Já rejeitado pelo Gerente** — não remove o legado |

**Recomendação técnica do inventário:** **M1**, com a migration destrutiva nomeada de forma explícita (ex.: `*_remove_contracts_legacy_domain.php`) e `down()` recriando as tabelas a partir dos arquivos históricos (garantindo reversibilidade).

### 7.5 Divergência entre banco e seeder (5.2) — o R2 não surtiu efeito no banco

O item ainda aparece **ativo** no banco apesar da correção R2 no seeder. Qualquer validação de "contratos sumiu" precisa considerar que:
- `gpros:provision-core` é **idempotente** e não rebaixa registros existentes a `is_active = false` para módulos já concedidos (o `updateOrCreate` do `CoreModuleSeeder` atualiza, mas depende da chave natural escolhida);
- a limpeza dos registros órfãos precisará ser **explícita** na remoção.

### 7.6 Artefato de build

`frontend/.next/types/app/(main)/comercial/contratos/page.ts` ainda existe no disco (fora do Git). Um build incremental pode manter uma rota fantasma. A validação da remoção deve limpar `frontend/.next` antes de buildar.

---

## 8. Sequência proposta de remoção integral (entrada para a SPEC R2-C-D)

A ordem abaixo é **proposta**, não executada. Cada fase termina com um **ponto de verificação** (gate) que precisa passar antes da fase seguinte.

### Fase 0 — Baseline e congelamento

1. Registrar `HEAD` (`06ed875`) e o estado da árvore de trabalho (27 entradas — §11).
2. Decidir e registrar a resposta às **D1–D5** da §12.
3. Criar branch dedicada (`feat/graf-cor-r2-c-remocao-contratos`) **após** commit das entregas R1/R2/R3/M4.1 pendentes — ou empilhar sobre elas conforme decisão do Gerente.
4. **Gate 0:** decisões D1–D5 registradas por escrito.

### Fase 1 — Desligar a escrita (fail-safe, sem apagar nada)

1. Remover as duas chamadas `syncContractFromProposal(...)` em `ProposalService` (L75, L156) e os métodos privados L378–L426 / L448–L453 (classe B1).
2. Remover os imports `App\Models\Contract` / `App\Models\ContractService` (L5–L6).
3. **Gate 1:** `POST/PUT /proposals` continua funcionando; `contracts` para de receber escritas; nenhuma suíte nova falha.

### Fase 2 — Remover a superfície HTTP (classe A2) e o serviço de frontend (A3.1)

1. Apagar as rotas L46–L48 e o import L3 de `Clients/Routes/api.php`.
2. Apagar `ClientContractController.php` e `ClientContractService.php`.
3. Apagar `frontend/services/clientContractService.ts`.
4. **Gate 2:** `php artisan route:list` sem `client-contracts` / `clients/{clientId}/contracts`; `tsc` acusando os pontos remanescentes (esperado: B4).

### Fase 3 — Limpar a página do cliente (classe B4)

1. Remover o import de `clientContractService` e os tipos `ClientContract`/`ClientContractPayload`.
2. Remover `ContractStatus`, `ContractCategory`, `CONTRACT_STATUS_OPTIONS`, `CONTRACT_CATEGORY_OPTIONS`, `formatContractStatusLabel`, `resolveContractBadgeClass`, `resolveContractBadgeVariant`, os 6 estados de contrato e `contractSummaryCards`.
3. **Gate 3:** `npm run lint` + `npx tsc --noEmit` limpos; a página do cliente continua renderizando as 5 abas (`visao`, `dados`, `contatos`, `ocorrencias`, `propostas`).

### Fase 4 — Remover models e persistência (classes A1 + C)

1. Apagar `backend/app/Models/Contract.php` e `backend/app/Models/ContractService.php`.
2. Criar **uma** migration nova em `migrations-core` (opção **M1**, §7.4):
   - `up()`: `dropForeign(['company_id','role_id'])` em `contract_services` → `Schema::dropIfExists('contract_services')` → `Schema::dropIfExists('contracts')` → `delete` das linhas de `modules` com `slug LIKE 'contracts%'` → `delete` de `group_module_permissions` e `group_template_permissions` dos módulos afetados;
   - `down()`: recriar as tabelas (a partir do conteúdo dos 11 arquivos históricos) e re-inserir os metadados.
3. **Gate 4:** `php artisan migrate` limpa; `SHOW TABLES LIKE 'contract%'` vazio; `migrate:rollback` da migration restaura as tabelas (reversibilidade comprovada).

### Fase 5 — Remover seeds e navegação (classe B6)

1. Remover o registro do módulo `contracts` do `CoreModuleSeeder` e as 3 funcionalidades.
2. Remover a linha `contracts.*` de `GroupTemplateSeeder` (L28).
3. Decidir o destino dos seeders legados (`ModuleSeeder`, `ModuleFixSeeder`, `ModuleFunctionalitySeeder`) — provavelmente fora do escopo, conforme §12/D4.
4. **Gate 5:** `gpros:provision-core` em banco **limpo** não cria nenhum registro `contracts*`; menu do usuário-admin não contém "Contratos".

### Fase 6 — Inverter a cobertura de testes (classes A5 + B7)

1. Substituir `ContractsExposureRemovalTest` por um teste de ausência total (nome sugerido: `ContractsLegacyRemovalTest`).
2. Reescrever as asserções de `CoreContractStructureTest` e `CoreSaasBootstrapTest` L222–L236.
3. **Gate 6:** suíte completa verde; nenhuma asserção mencionando presença de contratos.

### Fase 7 — Validação end-to-end e documentação

1. Banco limpo do zero (`migrate --force` + `gpros:provision-core`) → ausência total de contratos.
2. Banco descartável atualizado com a migration destrutiva → ausência total.
3. Frontend: `rm -rf frontend/.next`, build e smoke test das telas comerciais.
4. Publicar o relatório de entrega da remoção com a matriz de evidências.
5. **Gate 7:** parecer de QA; nenhum 404/erro de console; nenhum resíduo `contract*` em `grep -ri contract` no repositório (fora dos relatórios históricos).

---

## 9. Riscos de regressão e mitigação

| # | Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|---|
| R1 | Quebra da página de detalhe do cliente por remoção parcial de imports/tipos | Média | Alto | Cirurgia completa em B4 (§3.2) + `tsc --noEmit` no Gate 3 |
| R2 | Quebra de `POST/PUT /proposals` ao remover `syncContractFromProposal` | Baixa | Alto | Fase 1 isolada, com teste de proposta antes/depois |
| R3 | Perda de reversibilidade se as tabelas forem dropadas sem `down()` | Baixa | Alto | `down()` obrigatório recriando as tabelas (Fase 4) |
| R4 | `migrate:rollback` reverter o batch 1 inteiro em bancos existentes | **Alta** se mal executado | Alto | **Proibir** `migrate:rollback` genérico; usar apenas a migration nova |
| R5 | Resíduo de permissões (4 + 8 registros) mantendo o módulo visível para grupos antigos | Alta | Médio | `delete` explícito na migration (§5.5) |
| R6 | Rota fantasma em `frontend/.next` | Média | Baixo | `rm -rf frontend/.next` antes do build (§7.6) |
| R7 | Asserções de testes herdadas do R2 que exigem a presença do legado | **Certa** | Médio | Fase 6 obrigatória antes de declarar a entrega concluída |
| R8 | Remoção de `TYPE_CONTRACT` alterar `validateContractClosing()` (regra de negócio) | Baixa (se D1 = manter) | Médio | Decisão D1 explícita; se removido, cobrir com teste o novo comportamento do status do cliente |
| R9 | Interpretar `Illuminate\Contracts\*` como legado e quebrar o núcleo | Baixa | Alto | Lista de falsos positivos (§3.4) anexada à SPEC |
| R10 | Divergência banco × seeder mascarar a validação (§7.5) | Média | Médio | Validar em banco **limpo** e em banco **legado**, não só em um deles |

---

## 10. Testes a criar, adaptar e remover

### 10.1 Criar

| Teste | Tipo | O que deve afirmar |
|---|---|---|
| `ContractsLegacyRemovalTest` | Feature | (a) as rotas `clients/{id}/contracts` e `client-contracts/{id}` **não existem** (404); (b) as classes `App\Models\Contract` e `App\Models\ContractService` **não existem**; (c) os arquivos `ClientContractController.php`, `ClientContractService.php` e `clientContractService.ts` **não existem**; (d) `POST /proposals` **não** cria registros em `contracts` |
| `test_contracts_tables_are_removed` | Feature/DB | `Schema::hasTable('contracts')` e `hasTable('contract_services')` = `false`; nenhum registro `slug LIKE 'contracts%'` em `modules`; nenhuma permissão órfã em `group_module_permissions` / `group_template_permissions` |
| `test_core_provision_does_not_recreate_contracts` | Feature | Executar o provisionamento em banco limpo e afirmar **zero** registros `contracts*` |
| `test_client_page_has_exactly_the_five_tabs` | Unit/TS | Garantir que a remoção em B4 não derrubou nenhuma aba legítima (contrato de UI, a ser estendido) |

### 10.2 Adaptar

| Teste | Adaptação |
|---|---|
| `CoreContractStructureTest::test_contracts_module_keeps_the_contratos_label_outside_the_navigation()` | Inverter: o módulo **não** deve existir em nenhuma forma |
| `CoreContractStructureTest::test_contracts_placeholder_page_was_removed_and_has_no_replacement()` | Ampliar: além da página, garantir ausência de serviço, tipos e imports |
| `CoreSaasBootstrapTest` L222–L236 | Trocar "existe fora da navegação" por "não existe" |
| `DatabaseSeederNeutralizationTest` | Verificar se permanece válido após a remoção (R1 é independente) |

### 10.3 Remover

| Teste | Motivo |
|---|---|
| `backend/tests/Feature/ContractsExposureRemovalTest.php` (731 linhas) | Existe para **proteger** o legado que agora será removido — o inverso do objetivo |

---

## 11. Baseline Git (snapshot no momento do inventário)

### 11.1 Referência

```
HEAD   = 06ed875a3d2ad824e5d0a12d12842691ff06ae32
DATA   = Mon Oct 12 14:07:22 2026 -0300
TÍTULO = feat(nucleo-saas): consolida M2.10–M3.3 (ambiente descartável, banco limpo, provisão e navegação)
BRANCH = main
```

### 11.2 `git status --porcelain` (27 entradas — 26 antes da criação deste relatório)

**Modificados (9):**

```
 M backend/app/Modules/Clients/Services/ClientService.php
 M backend/app/Modules/Company/Routes/api.php
 M backend/bootstrap/app.php
 M backend/database/seeders/CoreModuleSeeder.php
 M backend/database/seeders/DatabaseSeeder.php
 M backend/tests/Feature/CoreSaasBootstrapTest.php
 M backend/tests/Unit/CoreContractStructureTest.php
 M frontend/app/(main)/comercial/clientes/[clientId]/page.tsx
 M frontend/components/layout/Sidebar.tsx
```

**Removidos (1):**

```
 D frontend/app/(main)/comercial/contratos/page.tsx
```

**Não rastreados (17):**

```
?? backend/app/Http/Middleware/EnsureCompanyAdmin.php
?? backend/app/Modules/Demands/
?? backend/database/migrations-core/2026_10_12_162929_create_commercial_demands_table.php
?? backend/tests/Feature/ClientCreationTest.php
?? backend/tests/Feature/CommercialDemandsTest.php
?? backend/tests/Feature/CompanyServiceAuthorizationTest.php
?? backend/tests/Feature/ContractsExposureRemovalTest.php
?? backend/tests/Feature/DatabaseSeederNeutralizationTest.php
?? docs/reports/GRAF-AUD-01-inventario-heranca.md
?? docs/reports/GRAF-COR-R1-relatorio-entrega.md
?? docs/reports/GRAF-COR-R2-C-inventario-remocao-legado-contratos.md
?? docs/reports/GRAF-COR-R2-relatorio-entrega.md
?? docs/reports/GRAF-COR-R3-A-diagnostico-autorizacao.md
?? docs/reports/GRAF-COR-R3-B-relatorio-entrega.md
?? docs/reports/M4.1-relatorio-entrega.md
?? frontend/app/(main)/comercial/demandas/
?? frontend/services/commercialDemandService.ts
```

### 11.3 Leitura obrigatória deste baseline

A árvore de trabalho **já contém** as entregas R1, R2, R3-A, R3-B e M4.1 **não commitadas**, entrelaçadas com o legado — por exemplo: `CoreModuleSeeder.php` já modificado pelo R2; `[clientId]/page.tsx` já modificado; `ContractsExposureRemovalTest.php` já criado. Portanto **não existe** um ponto de restauração isolado "antes do R2" que permita reverter apenas Contratos. A Fase 0 da §8 precisa **congelar** esse estado (commit autorizado) antes de qualquer remoção, sob pena de a remoção ficar misturada a cinco entregas distintas e irreversível na prática.

### 11.4 Estado de `docs/reports/`

`GRAF-AUD-01-inventario-heranca.md`, `GRAF-COR-R1-relatorio-entrega.md`, `GRAF-COR-R2-relatorio-entrega.md`, `GRAF-COR-R3-A-diagnostico-autorizacao.md`, `GRAF-COR-R3-B-relatorio-entrega.md`, `M4.1-relatorio-entrega.md` e (novo) `GRAF-COR-R2-C-inventario-remocao-legado-contratos.md`. Todos **não rastreados**.

---

## 12. Decisões pendentes do Gerente (bloqueiam a SPEC de remoção)

| # | Decisão | Contexto | Impacto se não decidida |
|---|---|---|---|
| **D1** | **`ClientProposal::TYPE_CONTRACT` (tipo 2) e o vocabulário "Contrato" em propostas: remover ou preservar?** | `type = 2` está zerado, mas `ClientService::validateContractClosing()` (L157–L166, L217) ainda consome esse valor como **regra de negócio**. Não há caminho de escrita que produza `type = 2` hoje | Remover sem decidir quebra ou normaliza silenciosamente o bloqueio de mudança de status do cliente (`em_implantacao`/`implantado`) |
| **D2** | **Estratégia de migrations: M1 (migration destrutiva nova + arquivos históricos preservados), M2 (apagar arquivos e linhas) ou M3 (não fazer)?** | Ver §7.4. O `README.md` de `migrations-core` proíbe editar migrations aplicadas; as 11 estão no **batch 1** | Escolher M2 sem critério apaga o rastro histórico; M3 não atende ao objetivo |
| **D3** | **Bancos já instalados: a remoção precisa limpar dados de ambientes existentes, ou apenas o provisionamento futuro?** | O banco descartável tem 0 linhas contratuais, mas 4 + 8 permissões ativas e o módulo `is_active = 1` (§5.2, §5.5) | Sem decisão, permanece o resíduo de menu/permissão que motivou a rejeição do R2 |
| **D4** | **Seeders legados (`ModuleSeeder`, `ModuleFixSeeder`, `ModuleFunctionalitySeeder`) entram no escopo?** | São código legado morto no fluxo oficial (R1 neutralizou o `DatabaseSeeder`) | Escopo pode inflar ou ficar incompleto |
| **D5** | **Ordem de commit das entregas pendentes (R1, R2, R3-A/B, M4.1) antes do R2-C** | Árvore de trabalho com 27 entradas não commitadas (§11.2) | Sem congelamento prévio, a remoção se mistura a 5 entregas e perde reversibilidade |
| **D6** | **A aba de contratos do cliente desaparece por completo (S2) ou é substituída por outro recurso?** | A aba já não está no array `tabs` (L374–L380): hoje é massa morta. O R2 provou que ela é funcional via API, mas sem ponto de renderização | Se houver intenção de produto em "acompanhamento contratual", é preciso decidir antes de apagar o serviço de frontend (§3.2/A3.1) |

---

## 13. Checklist de validação final (para uso na SPEC de remoção)

- [ ] `grep -rn "clientContractService\|client-contracts\|ClientContract" frontend/ backend/` → nenhum resultado (fora de relatórios)
- [ ] `grep -rn "App\\\\Models\\\\Contract" backend/app` → nenhum resultado
- [ ] `SHOW TABLES LIKE 'contract%'` → vazio
- [ ] `SELECT * FROM modules WHERE slug LIKE 'contracts%'` → vazio
- [ ] `SELECT COUNT(*) FROM group_module_permissions WHERE module_id NOT IN (SELECT id FROM modules)` → 0 (sem permissões órfãs)
- [ ] `SELECT COUNT(*) FROM group_template_permissions WHERE module_id NOT IN (SELECT id FROM modules)` → 0
- [ ] `php artisan route:list` → sem rotas de contrato
- [ ] `php artisan migrate --force` em banco limpo → sucesso
- [ ] `php artisan migrate:rollback --step=1` → restaura as tabelas (reversibilidade comprovada)
- [ ] `php artisan gpros:provision-core` em banco limpo → nenhum registro `contracts*`
- [ ] `php artisan test` → verde
- [ ] `npm run lint` + `npx tsc --noEmit` → limpos
- [ ] `rm -rf frontend/.next && npm run build` → sem rota `/comercial/contratos`
- [ ] Smoke test: `GET /api/v1/clients/{id}/contracts` → 404; página do cliente com 5 abas

---

## 14. Rastreabilidade (ferramentas efetivamente usadas)

| Ferramenta | Uso | Situação |
|---|---|---|
| `mcp__codegraph.codegraph_explore` | descoberta inicial obrigatória | **Indisponível nesta sessão** — contingência registrada |
| `codegraph status` (CLI) | índice `up-to-date`: 299 arquivos (169 `php`, 81 `tsx`, 41 `typescript`, 5 `javascript`, 2 `yaml`, 1 `xml`), 46 campos, 30 rotas, 3 traits, 1 componente | executado |
| `codegraph explore 'ContractService syncContractFromProposal Contract'` | 50 símbolos em 4 arquivos; blast radius: `ContractService` (3 chamadores), `syncContractFromProposal` (2 chamadores), `ClientContractService` (2 chamadores), `ClientContract` (1 chamador) | contingência oficial |
| Busca por padrão (`search_codebase`) | `TYPE_CONTRACT`, `isContract`, `CONTRACT_STATUSES`, `clientContractService`, `contrato`, `Illuminate\Contracts`, `syncContractFromProposal`, `contratos` | complementar |
| `git --no-pager status/log/show/diff` | baseline, distinção `HEAD` × working tree, identificação do que o R2 já removeu | complementar |
| Leitura direta | `Contract.php`, `ContractService.php`, `ClientContractController.php`, `ClientContractService.php`, `ProposalService.php`, `ClientProposal.php`, `ClientService.php`, `CoreModuleSeeder.php`, `CoreProvisionSeeder.php`, `GroupTemplateSeeder.php`, `ModuleFunctionalitySeeder.php`, `CoreSaasBootstrapTest.php`, `ContractsExposureRemovalTest.php`, `[clientId]/page.tsx`, `Sidebar.tsx`, `clientContractService.ts`, `proposalService.ts`, `migrations-core/README.md` | complementar |
| `docker exec … mysql -uroot -t -e "SELECT …"` | consultas **somente leitura** em `gpros_sanit`: volumetria, colunas, índices, FKs (`KEY_COLUMN_USAGE`), migrations aplicadas, módulos, permissões de grupo e de template | complementar |

**Ordem obrigatória do AGENTS.md respeitada:** o CodeGraph foi a primeira ferramenta de descoberta; a contingência CLI foi registrada por indisponibilidade do MCP; leitura direta e busca convencional foram usadas apenas para complementar lacunas (seeders, migrations, permissões e dados de banco — que o índice não cobre).

**Nenhum comando de escrita foi executado.** O único efeito colateral desta entrega é a criação do presente arquivo.

---

## 15. Conclusão e STOP

O legado Contratos é um **domínio fechado e removível sem perda de dados**: as tabelas `contracts` e `contract_services` estão **vazias** (0 linhas), **não há dependentes externos por FK**, a massa de UI contratual já é **inalcançável** (a aba não está no array `tabs`) e existe **um único vetor de acoplamento semântico** — `ClientProposal::TYPE_CONTRACT` — isolado como **decisão D1**.

O inventário fechou:

- **20 artefatos exclusivos** (classe A): 2 models, 1 controller, 1 service, 3 rotas + 1 import, 3 itens de frontend (1 já removido), 11 migrations, 2 testes;
- **6 artefatos compartilhados** (classe B): `ProposalService`, `ClientService`, `ClientProposal`, `[clientId]/page.tsx`, `CoreModuleSeeder` + `GroupTemplateSeeder`, e 3 testes de estrutura;
- **7 pontos de decisão** (D1–D6 + estratégia M1/M2/M3) que precisam de resposta antes de qualquer SPEC de remoção;
- **10 riscos de regressão** mapeados com mitigação;
- **1 armadilha de infraestrutura** (batch 1 das migrations) e **1 divergência banco × seeder** que invalidariam uma validação ingênua.

**STOP.** Nenhuma SPEC de remoção foi iniciada; R1, R3 e M4.1 **não** foram tocadas; nenhum arquivo de código, migration, seeder, container ou banco foi alterado. A próxima ação depende de autorização explícita do Gerente para: (a) responder às decisões **D1–D6**; (b) congelar o baseline da §11; e (c) abrir a SPEC de remoção com base neste inventário.
