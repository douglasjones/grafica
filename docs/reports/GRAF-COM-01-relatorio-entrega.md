# GRAF-COM-01 — Relatório de entrega

**Produto:** GPROS Gráfica
**Entrega:** Núcleo Comercial — cadastro de clientes (PF/PJ) com endereço e contatos
**Data:** 20/10/2026
**Status:** Implementado. Frontend validado (`next build` + `tsc --noEmit`); **suíte de backend não executada** por bloqueio de infraestrutura local (ver §7.3); **sem commit/push**
**Escopo:** backend (migrations, models, requests, presenter, service, controller, rotas, seeders, testes) + frontend (serviço, utilitários, listagem, formulário, menu/ícone)

---

## 1. Objetivo

Entregar o cadastro de clientes do GPROS Gráfica conforme a SPEC GRAF-COM-01:

- cliente como **raiz independente** do núcleo comercial (sem vínculo com propostas, orçamentos ou pedidos);
- suporte a **pessoa física (CPF)** e **pessoa jurídica (CNPJ)**, com documento normalizado (apenas dígitos) e **único por empresa**;
- **um endereço comercial principal** por cliente;
- **contatos** vinculados (até 10), com **no máximo um principal**;
- **encerramento de vínculo por inativação** (`active`/`inactive`), nunca por exclusão física na interface;
- isolamento **multiempresa** em todas as consultas (`company_id` vindo do token, nunca do payload) e **auditoria** de toda mutação.

---

## 2. Entregas

### 2.1 Banco de dados (`backend/database/migrations-core`)

Três migrations novas, todas no diretório operacional do produto (o diretório `database/migrations` permanece congelado):

| Arquivo | Tabela | Pontos relevantes |
| --- | --- | --- |
| `2026_10_20_120000_create_customers_table.php` | `customers` | `company_id` (FK `companies`, cascade), `person_type` enum `pf/pj`, `name` 150, `trade_name` 150 null, `document` 14 (só dígitos), `email` 150, `phone` 20, `status` enum `active/inactive` (default `active`), `notes` text, `created_by`/`updated_by` (FK `users`, nullOnDelete), timestamps + `softDeletes`; **unique** `customers_company_document_unique` (`company_id`+`document`); índices `company_id`+`status`, `company_id`+`person_type`, `company_id`+`name` |
| `2026_10_20_120100_create_customer_addresses_table.php` | `customer_addresses` | FK `companies`/`customers` (cascade), `zip_code` 8, `street` 150, `number` 20, `complement` 100 null, `district` 100, `city` 100, `state` char(2), `is_primary` default `true`, timestamps + `softDeletes`; índices `company_id`+`customer_id` e `company_id`+`customer_id`+`is_primary` |
| `2026_10_20_120200_create_customer_contacts_table.php` | `customer_contacts` | FK `companies`/`customers` (cascade), `name` 150, `role` 100 null, `email` 150, `phone` 20, `is_primary` default `false`, `created_by`/`updated_by`, timestamps + `softDeletes`; índices `company_id`+`customer_id` e `company_id`+`email` |

Decisões estruturais: a unicidade do documento é **por empresa** (não global); a unicidade de contato principal e de endereço principal é garantida na **camada de serviço, dentro da mesma transação** do cliente; a exclusão lógica (`deleted_at`) preserva histórico de contatos e endereços.

### 2.2 Backend (`backend/app`)

| Arquivo | Linhas | Papel |
| --- | --- | --- |
| `Modules/Commercial/Models/Customer.php` | 91 | Modelo com `softDeletes`, escopo `forCompany`, constantes de tipo/status, relações `primaryAddress`/`contacts` |
| `Modules/Commercial/Models/CustomerAddress.php` | 50 | Endereço do cliente, escopo por empresa |
| `Modules/Commercial/Models/CustomerContact.php` | 51 | Contato do cliente, escopo por empresa |
| `Modules/Commercial/Requests/CustomerIndexRequest.php` | 62 | Filtros (`search`, `status`, `person_type`), ordenação restrita (`sort` em `name/created_at/status`, `direction` em `asc/desc`), `page`/`per_page` (1–100) |
| `Modules/Commercial/Requests/StoreCustomerRequest.php` | 197 | Validação + normalização (documento, telefone, CEP, e-mail minúsculo, UF maiúscula, contatos) com mensagens em português |
| `Modules/Commercial/Requests/UpdateCustomerRequest.php` | 15 | PUT completo reaproveitando as regras do cadastro |
| `Modules/Commercial/Requests/UpdateCustomerStatusRequest.php` | 41 | `status` obrigatório em `active/inactive`, normalizado em minúsculas |
| `Modules/Commercial/Presenters/CustomerPresenter.php` | 99 | Contrato de resposta: `document_formatted` para exibição, `address`, `contacts`, `contacts_count`; não expõe `company_id`/`created_by`/`deleted_at` |
| `Modules/Commercial/Services/CustomerService.php` | 453 | Regras de negócio e transações (detalhado em §3) |
| `Modules/Commercial/Controllers/CustomerController.php` | 127 | 6 endpoints; `company_id` sempre de `$request->attributes` |
| `Modules/Commercial/Routes/api.php` | 36 | `/api/v1/customers` com `token.expiration`, `auth:sanctum`, `company.context`, `password.changed` + `module.permission:commercial.customers,<ability>` |
| `Support/Documents/BrazilianDocument.php` | — | Utilitário **pré-existente**, reaproveitado: `digits`, `isValidCpf`, `isValidCnpj`, `isValidFor`, `format` |

### 2.3 Rotas publicadas

`php artisan route:list --path=customers` → **6 rotas**:

| Método | URI | Ação | Permissão exigida |
| --- | --- | --- | --- |
| GET/HEAD | `/api/v1/customers` | `index` | `commercial.customers` / `view` |
| POST | `/api/v1/customers` | `store` | `commercial.customers` / `create` |
| GET/HEAD | `/api/v1/customers/permissions` | `permissions` | `commercial.customers` / `view` |
| GET/HEAD | `/api/v1/customers/{id}` (`whereNumber`) | `show` | `commercial.customers` / `view` |
| PUT | `/api/v1/customers/{id}` (`whereNumber`) | `update` | `commercial.customers` / `update` |
| PATCH | `/api/v1/customers/{id}/status` (`whereNumber`) | `updateStatus` | `commercial.customers` / `update` |

**Não existe rota de exclusão** — o encerramento de vínculo é a inativação (`PATCH .../status`).

### 2.4 Frontend

| Arquivo | Linhas | Papel |
| --- | --- | --- |
| `frontend/services/customerService.ts` | 186 | Tipos (`Customer`, `CustomerAddress`, `CustomerContact`, `CustomerPayload`, filtros/meta, `CustomerPermissions`) e cliente HTTP `list/get/create/update/updateStatus/permissions` |
| `frontend/lib/brazilianDocument.ts` | 43 | `onlyDigits`, `formatCpf`, `formatCnpj`, `formatDocument`, `formatDocumentByLength`, `formatPhone`, `formatZipCode` (reaproveita o `formatCnpj` já existente no projeto) |
| `frontend/app/(main)/clientes/page.tsx` | 484 | Listagem com `Suspense`, permissões (`customerService.permissions()` + fallback pelo menu), busca com *debounce*, filtros de status/tipo de pessoa, paginação, `DataGrid`, alternância de status via `AlertDialog`, mensagem de sucesso (`?status=created`) e recarga da lista |
| `frontend/app/(main)/clientes/CustomerForm.tsx` | 1022 | Formulário compartilhado de criação/edição: abas `dados`/`endereco`/`contatos` (`Tabs<FormTab>`), gate de permissão com `ForbiddenAccess`, erros mapeados para a aba correspondente, máscaras de CPF/CNPJ/telefone/CEP, busca de CEP, contatos (máx. 10, rádio de principal) e *payload* normalizado |
| `frontend/app/(main)/clientes/novo/page.tsx` | 12 | Rota `/clientes/novo` (`Suspense` + `CustomerForm mode="create"`) |
| `frontend/app/(main)/clientes/[id]/page.tsx` | 100 | Rota `/clientes/{id}` (carrega cliente, trata id inválido/404/erro, renderiza `CustomerForm mode="edit"`) |
| `frontend/components/layout/Sidebar.tsx` | — | Ícone `clientes: UsersIcon` e mapeamento da rota `/clientes` |

### 2.5 Menu e provisionamento

`backend/database/seeders/CoreModuleSeeder.php` declara o domínio reintroduzido e a funcionalidade:

- módulo `commercial` — nome **Comercial**, rota `/clientes`, ícone `clientes`, `permissionable: true`;
- funcionalidade `commercial.customers` — **Clientes**, usada pelo middleware `module.permission` e pelo endpoint `/customers/permissions`.

Nenhum artefato do legado (`clients`, `client_*`, `commercial_demands`, propostas, ocorrências) foi reativado.

---

## 3. Regras implementadas

### 3.1 Documento e tipo de pessoa

- O documento trafega **somente com dígitos** e é normalizado no request e no service (`BrazilianDocument::digits`).
- `person_type=pf` aceita **CPF** válido (11 dígitos + dígitos verificadores); `person_type=pj` aceita **CNPJ** válido (14 dígitos). Documento inválido → `422` em `document`.
- Unicidade em `customers_company_document_unique`: duplicidade na mesma empresa → `422`; **outra empresa pode usar o mesmo documento**.
- `document_formatted` existe apenas na resposta, para exibição (máscara), e é derivado do `person_type`.

### 3.2 Endereço

- Um endereço principal por cliente (`is_primary = true`), sincronizado na mesma transação do cliente.
- CEP normalizado em 8 dígitos; `state` sempre `char(2)` em maiúsculas; `complement` vazio vira `null`.
- Atualização: chave `address` **ausente** preserva o endereço atual; `address: null` ou todos os campos vazios → o vínculo anterior recebe `deleted_at` (nunca exclusão física).

### 3.3 Contatos

- Limite de **10** contatos por requisição (validação de array + serviço).
- **No máximo um principal**: payload com dois `is_primary` → `422` em `contacts`.
- Sincronização por `id`: contatos com `id` são atualizados; sem `id`, criados; **ausentes no payload são inativados** (`deleted_at`), preservando histórico.
- Telefone e e-mail obrigatórios por contato; e-mail normalizado em minúsculas.

### 3.4 Ciclo de vida

- `PATCH /customers/{id}/status` alterna `active`/`inactive`; o registro **nunca** é apagado pela interface.
- Listagem e detalhe seguem `company_id` do contexto de empresa; `show` de id de outra empresa → `404` (não vaza existência).
- Toda mutação é auditada em `audit_log` com estado anterior/posterior: eventos `customer.created`, `customer.updated` e `customer.status_changed`, além de `created_by`/`updated_by` preenchidos em cada registro.
- Documento duplicado também é tratado na violação de índice (`QueryException` 23000 / `customers_company_document_unique`) → `422` amigável, sem erro 500 em corrida de concorrência.

---

## 4. Contrato da API

### 4.1 Payload de criação/atualização (`POST` / `PUT`)

```json
{
  "person_type": "pj",
  "name": "Gráfica Exemplo Ltda",
  "trade_name": "Exemplo",
  "document": "11222333000181",
  "email": "contato@exemplo.com.br",
  "phone": "11987654321",
  "status": "active",
  "notes": null,
  "address": {
    "zip_code": "01310100",
    "street": "Avenida Paulista",
    "number": "1000",
    "complement": "Sala 12",
    "district": "Bela Vista",
    "city": "São Paulo",
    "state": "SP"
  },
  "contacts": [
    { "name": "Maria Souza", "role": "Financeiro", "email": "maria@exemplo.com.br", "phone": "11999998888", "is_primary": true }
  ]
}
```

### 4.2 Resposta (`show`) — campos expostos

`id`, `person_type`, `name`, `trade_name`, `document` (dígitos), `document_formatted` (exibição), `email`, `phone`, `status`, `notes`, `address`, `contacts`, `contacts_count`, `created_at`, `updated_at`.
`company_id`, `created_by`, `updated_by` e `deleted_at` **não** são expostos.

### 4.3 Códigos de erro

| Situação | HTTP |
| --- | --- |
| Token ausente/expirado, senha vencida | `401` |
| Sem permissão na funcionalidade `commercial.customers` | `403` |
| Cliente inexistente ou de outra empresa | `404` |
| Documento inválido, duplicado na empresa, mais de um contato principal, campos inválidos | `422` |

---

## 5. Frontend

### 5.1 Listagem (`/clientes`)

- **`DataGrid`** (componente padrão de grids do produto) com colunas **Cliente** (razão social + documento formatado + nome fantasia), **Tipo**, **Contato** (e-mail/telefone), **Cidade/UF**, **Contatos** (resumo do principal), **Status** (badge) e **Ações**.
- Busca textual com *debounce* (`setTimeout`), filtros de **status** e **tipo de pessoa**, paginação servida pela API (`per_page`) e recarga após mutações.
- Ações por linha: **editar** (`/clientes/{id}`) e **ativar/inativar** com confirmação em `AlertDialog`; nenhuma ação de exclusão.
- Mensagem de sucesso ao retornar de `/clientes/novo?status=created` (parâmetro consumido via `useSearchParams` dentro de `Suspense`).
- Acesso: `customerService.permissions()` define as habilidades; como *fallback*, o acesso também é liberado quando o menu do usuário contém `commercial`, `commercial.customers` ou a rota `/clientes`. Sem acesso → `ForbiddenAccess`.

### 5.2 Formulário (`/clientes/novo` e `/clientes/{id}`)

- Componente único `CustomerForm` (`mode="create" | "edit"`) com abas **Dados cadastrais**, **Endereço** e **Contatos**.
- Erros de validação da API são mapeados para a aba correspondente (`address.*` → Endereço, `contacts*` → Contatos, demais → Dados), com troca automática para a aba do primeiro erro.
- Máscaras de CPF/CNPJ (conforme `person_type`), telefone e CEP; **busca de CEP** preenche logradouro/bairro/cidade/UF.
- Contatos: até **10** linhas, inclusão/remoção, rádio de **principal** (exclusivo), linhas vazias descartadas antes do envio.
- Normalização no envio: documento/telefone/CEP só dígitos, `state` em maiúsculas (2), e-mail em minúsculas, campos opcionais vazios → `null`; `company_id` **nunca** é enviado (vem do token).
- Pós-salvar: criação redireciona para a listagem com sinal de sucesso; edição permanece na tela e exibe a mensagem “Cliente atualizado com sucesso.”.

---

## 6. Testes automatizados escritos

| Arquivo | Testes | Cobertura |
| --- | --- | --- |
| `backend/tests/Feature/CustomerCrudTest.php` | **12** | `store` com endereço/contatos/auditoria; CPF inválido para PF → `422`; documento duplicado na mesma empresa → `422`; **outra empresa pode usar o mesmo documento**; `index`/`show` escopados por empresa; filtros de busca, status e tipo; `update` sincroniza endereço e contatos preservando histórico; remoção de contatos por *soft delete*; mais de um contato principal → `422`; alternância de status **sem apagar** o cliente; usuário sem permissão → `403`; `/customers/permissions` reporta as habilidades |
| `backend/tests/Feature/BusinessDomainLegacyRemovalTest.php` | **10** | Tabelas do domínio de negócio removidas e tabelas core preservadas; apenas módulos estruturais, sem entitlement funcional; migration de saneamento como caminho oficial; `contracts`/`contract_services` inexistentes; metadados de contratos fora de módulos/permissões; endpoints legados inexistentes; artefatos legados ausentes do repositório; `gpros:provision-core` não recria o domínio; árvores/serviços de frontend do legado ausentes; nenhum fonte de frontend referencia rotas de negócio |
| `backend/tests/Feature/DatabaseSeederNeutralizationTest.php` | — | Mantido (já existente): garante que os seeders não reativam o domínio removido |

Os métodos usam `RefreshDatabase` + MySQL, criam usuário/empresa com permissões via helper do próprio teste e autenticam por Sanctum (`withToken`).

---

## 7. Validação executada

### 7.1 Verificações concluídas

| # | Comando | Resultado | Evidência |
| --- | --- | --- | --- |
| 1 | `npx tsc --noEmit` (em `frontend/`) | **PASS** — `TSC_EXIT=0`, sem saída de erro | `/tmp/gpros-tsc2.log` |
| 2 | `npx next build` | **PASS** — “✓ Compiled successfully”, 27/27 páginas geradas, tipos validados no build | `/tmp/gpros-frontend-build.log` |
| 3 | `php -l` nos arquivos novos/alterados do módulo, testes e migrations | **PASS** — “No syntax errors detected” em todos | `/tmp/gpros-lint-new.txt` |
| 4 | `php artisan route:list --path=customers` | **PASS** — `Showing [6] routes` (5 endpoints + `permissions`) | `/tmp/gpros-route-list.txt` |
| 5 | `php artisan migrate` (tentativa em SQLite, para rodar a suíte sem Docker) | **NÃO VIÁVEL** — `migrations-core` usa `ALTER TABLE ... ADD CONSTRAINT` e outros statements não suportados pelo SQLite; falha em `2026_04_22_160003_create_groups_table` (`near "FOREIGN": syntax error`). 31 arquivos usam SQL incompatível | `/tmp/gpros-sqlite-migrate.log`, `/tmp/gpros-mig-count.txt` |
| 6 | `vendor/bin/phpunit --filter 'CustomerCrudTest'` sobre SQLite | **INVÁLIDO** — `Tests: 12, Errors: 12` por schema inexistente (`no such table: plans`) | `/tmp/gpros-customer-test.log` |
| 7 | `infrastructure/tests/run-suites.sh infra` | **BLOQUEADO** — falha ao obter a imagem `mysql:8.0` | `/tmp/gpros-run-infra.log` |

### 7.2 Resultado de frontend

- Compilação de produção completa (27 rotas), sem erro de tipo e sem *warning* de build além do aviso pré-existente `caniuse-lite is outdated`.
- `npx next lint` **não é executável neste repositório**: não existe configuração ESLint em `frontend/` (apenas `eslint` e `eslint-config-next` em `devDependencies`), então o comando abre o assistente interativo de configuração e não pode rodar em CI/headless. O lint efetivo de tipos foi coberto pelo `next build` + `tsc --noEmit`.

### 7.3 Bloqueio da suíte de backend (infraestrutura local)

**Nenhum teste de backend desta entrega foi executado com sucesso.** A causa é o estado do Docker Desktop na máquina, não o código:

```
unable to get image 'mysql:8.0': Error response from daemon: rpc error: code = Unknown desc =
blob sha256:7dcddc01...ae2b expected at .../containerd/content.v1.content/blobs/...:
input/output error
```

```
-- restart tests mysql --
Error response from daemon: failed to mount : mkdir /var/lib/docker/rootfs/overlayfs/8fae...:
input/output error
failed to start containers: gpros_grafica_tests_mysql
status=exited
```

```
exec /usr/local/bin/php: input/output error     # docker exec no backend de dev
HOST_3306_CLOSED                                # sem MySQL no host
```

Ou seja: **store de imagens do Docker corrompido** (blobs e overlayfs com `input/output error`), container de dev inutilizável e nenhum MySQL acessível pelo host. O `migrations-core` exige MySQL 8 — o caminho alternativo em SQLite foi descartado por incompatibilidade de DDL (§7.1, itens 5 e 6). Nenhuma limpeza/restart de Docker foi executada, por decisão explícita: containers de outros projetos estão em execução.

**Comandos exatos para concluir a validação depois** (com Docker Desktop saudável — `docker info` respondendo):

```bash
cd "$(git rev-parse --show-toplevel)"

# 1. Fluxo completo do runner exclusivo (infra -> migrate -> provision -> checks -> suites -> verify)
infrastructure/tests/run-suites.sh

# 2. Apenas a suíte (com infra/migrate/provision já executados nesta ordem)
infrastructure/tests/run-suites.sh suites

# 3. Recorte focado no GRAF-COM-01, mesmo runner efêmero do script
docker run --rm \
  --network gpros_grafica_tests_network \
  --label com.gpros.projeto-compose=gpros-grafica-tests \
  --env-file "$HOME/.config/gpros-grafica-tests/runner.env" -e APP_ENV=testing \
  -v "$PWD/backend":/var/www/html \
  -v "$PWD/frontend":/var/www/frontend:ro \
  -v "$PWD/infrastructure/tests/checks":/var/www/checks:ro \
  -v "$HOME/.config/gpros-grafica-tests/credentials":/run/gpros-creds \
  -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit --filter 'CustomerCrudTest|BusinessDomainLegacyRemovalTest' --colors=never
```

Evidência disso já coletada: `/tmp/gpros-run-infra.log`, `/tmp/gpros-customer-suites.log`, `/tmp/gpros-docker-retry.txt`, `/tmp/gpros-mysql-probe.txt`.

### 7.4 Blast radius (CodeGraph)

`codegraph sync` → **21 arquivos alterados** (19 adicionados, 2 modificados; 348 nós). A exploração `codegraph_explore` (via CLI, pois a ferramenta MCP não está disponível nesta sessão) confirmou:

- `CustomerService` ← 2 chamadas em `Modules/Commercial/Controllers/CustomerController.php`;
- `CustomerController` ← 1 chamada em `Modules/Commercial/Routes/api.php`;
- `customerService` (frontend) ← 3 chamadas: `CustomerForm.tsx`, `clientes/[id]/page.tsx`, `clientes/page.tsx`.

Nenhum consumidor fora desses arquivos foi encontrado — o módulo é autocontido.

---

## 8. Pendências, riscos e limitações

| # | Item | Situação |
| --- | --- | --- |
| 1 | **Suíte de backend não executada** (`CustomerCrudTest` 12 testes, `BusinessDomainLegacyRemovalTest` 10 testes) | **Pendente** — bloqueio de infraestrutura (§7.3). Executar os comandos de §7.3 quando o Docker Desktop estiver saudável |
| 2 | `npx next lint` | **Não executável** — repositório sem configuração ESLint; validação de tipos feita pelo `next build` + `tsc` |
| 3 | `caniuse-lite` desatualizado | Aviso pré-existente do `next build`; não impacta a entrega |
| 4 | Endereço único por cliente na interface | Decisão de escopo: a tabela já suporta múltiplos endereços (`is_primary`) sem alteração estrutural futura |
| 5 | Exclusão física de clientes | Inexistente por design; `softDeletes` existe para rotinas administrativas futuras, não exposto na API |
| 6 | `migrations-core/2026_10_12_162929_create_commercial_demands_table.php` | Arquivo **pré-existente** (SPEC M4.1), não tocado nesta etapa; a tabela é removida pela migration de saneamento `2026_10_16_100000_sanitize_graphics_business_domains.php` |
| 7 | Ambiente Docker | Store de imagens corrompido; requer reinício do Docker Desktop (fora do escopo desta etapa, não executado) |

---

## 9. Conformidade com a ordem de execução

- **Sem `git add`, commit, push, stash ou reset** nesta etapa. `HEAD` permanece em `49f17ee` (*infra(grafica): consolida ambiente Docker definitivo*).
- O índice já continha alterações de etapas anteriores (91 arquivos, 10.567 remoções — remoção do domínio de negócio), **preservadas** e não modificadas por esta entrega.
- `git status --porcelain` mantém 200 entradas, sendo 63 não rastreadas (arquivos novos desta e de etapas anteriores).
- Nenhuma migration histórica alterada; nenhuma migration nova fora de `database/migrations-core`; nenhum uso de `--path=database/migrations`.
- Nenhuma limpeza/reinício de Docker executada; nenhuma alteração em containers de outros projetos.
- Nenhum arquivo de etapa seguinte foi iniciado.

---

## 10. Conclusão

O cadastro de clientes do Núcleo Comercial está implementado de ponta a ponta:

- **3 tabelas** em `migrations-core` (`customers`, `customer_addresses`, `customer_contacts`) com isolamento por `company_id`, documento único por empresa e exclusão lógica;
- **6 rotas** em `/api/v1/customers` protegidas por `auth:sanctum`, `company.context`, `password.changed` e `module.permission:commercial.customers` — sem rota de exclusão;
- **regras de negócio** validadas em código: CPF/CNPJ, unicidade por empresa, um principal de cada tipo, inativação em vez de exclusão, auditoria;
- **frontend** completo: listagem padrão `DataGrid`, formulário em três abas com máscaras, busca de CEP e contatos, gate de permissão com `ForbiddenAccess` e ícone no menu;
- **frontend validado**: `tsc --noEmit` sem erros e `next build` concluído (27 rotas).

A única pendência é a **execução da suíte de backend**, bloqueada pelo estado do Docker Desktop local (store de imagens com `input/output error`) e pela inexistência de MySQL no host — os comandos de reprodutibilidade estão em §7.3.

**Etapa GRAF-COM-01 encerrada em implementação. Nenhuma etapa seguinte iniciada.**




