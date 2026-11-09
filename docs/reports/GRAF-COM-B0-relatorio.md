# GRAF-COM-B0 — FUNDAÇÃO TRANSVERSAL — RELATÓRIO

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-COM-B0** — fundação transversal anterior ao Comercial: **B0.1** origem parametrizável na auditoria · **B0.2** convenções de módulo (§2.7) · **B0.3** mecanismo reutilizável de prova de isolamento multiempresa |
| Produto | GPROS Gráfica (Laravel `^11.31` API `api/v1` + Next.js `14.2.3` App Router) |
| Escopo permitido | **Somente** B0.1, B0.2 e B0.3. **Nenhum** B1, **nenhuma** alteração de schema, **nenhuma** migration, **nenhuma** dependência nova |
| Resultado | **B0.1 CONCLUÍDO** (código + 4 testes) · **B0.2 CONCLUÍDO como conformidade verificada, sem código novo** (decisão registrada do Gerente) · **B0.3 CONCLUÍDO** (mecanismo + autoteste + controle negativo) |
| Suíte oficial | `infrastructure/tests/run-suites.sh suites` → **unit 19/294** · **feature 219/3.708** · **full 238/4.002**, `steps_failed=0`, `suite_exit=0` |
| Revisão do documento | **R0** — relatório da entrega (3-nov-2026, 13:01) · **R1** — fechamento documental pela **SPEC GRAF-COM-B0-FECHO** (3-nov-2026): **somente documentação**, **sem** reexecução de teste, suíte ou build · **R2** — arquivamento da **SPEC integral** fornecida pelo Gerente (3-nov-2026): **B0-S02 resolvido**, testes direcionados e suíte oficial **reexecutados** (§5.4) |
| Veredito da entrega (R0) | **CONCLUÍDO** — com **2 STOPs registrados** (§7): escopo do B0.2 e ausência de spec própria do B0 no repositório |
| Veredito após o FECHO (R1) | **STOP** — o rótulo **“B0 encerrado documentalmente”** estava condicionado a **B0-S01** *e* **B0-S02**. **B0-S01 RESOLVIDO**; **B0-S02 ABERTO**, porque a SPEC integral do B0 **não** está no contexto desta tarefa e **não** existe cópia no repositório. Texto a solicitar ao Gerente — **não reconstruído** por memória ou inferência (§7.1) |
| Veredito após o arquivamento da SPEC (R2) | **B0 ENCERRADO DOCUMENTALMENTE** — **B0-S01 RESOLVIDO** (R1) e **B0-S02 RESOLVIDO** (R2): a SPEC integral, fornecida pelo Gerente, foi arquivada em `docs/reports/GRAF-COM-B0-SPEC.md` com conferência de integridade item a item (§7.2). Implementação **intacta**, testes direcionados e suíte oficial **verdes** (§5.4). **B1 não iniciado** |
| Sem commit / push / deploy | **Sim** — nada foi commitado, enviado ou publicado; nenhum dado de produção tocado |

### 0.1 Ferramentas de análise utilizadas (CodeGraph — `AGENTS.md`)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` | **Utilizado na fase de descoberta**, antes de qualquer `grep`/`find`: consultas sobre `AuditLogService`, `CompanyContext`, `TestCase`, testes de feature e middleware de permissão, para mapear os **11 arquivos chamadores** de `AuditLogService::log` (39 chamadas) e a cadeia de tenancy (`user_company_access` → `AuthService::resolveAccess` → `CompanyContext`) |
| Índice | Retornou atualizado para os símbolos consultados; **nenhum `codegraph sync` foi necessário** |
| Ferramentas convencionais usadas **depois** do CodeGraph (complementação) | `read_files` (migrations de `audit_log`, `StoreCustomerRequest`, `CustomerCrudTest`, `AuthModuleTest`, `run-suites.sh`), `search_codebase`/`grep` para contagens da §2.7, `run_commands` para `php -l`, PHPUnit e `git status` |
| Ferramentas de escrita | `editor` (4 arquivos de código/teste + este relatório) |

### 0.2 Fatos que delimitaram a execução

| # | Fato | Consequência |
|---|---|---|
| F1 | **A coluna `origin` já existe** — `audit_log` é criada com `$table->string('origin')->nullable()` (`database/migrations-core/2026_04_22_160006_create_audit_log_table.php:22`) e a migration de segurança apenas insere `ip` “após `origin`” (`2026_04_28_150000_...:13`) | **B0.1 não exigiu migration nem alteração de schema** — a condição de STOP não foi atingida |
| F2 | `AuditLogService::log` tem **39 chamadas** em **11 arquivos** de `app/` (o serviço aparece em 12 arquivos: os 11 chamadores + a própria classe) | O parâmetro novo só podia entrar **no fim** da assinatura, como opcional, preservando chamadas posicionais e nomeadas |
| F3 | A §2.7 (“Convenções para módulos novos”) define **convenções**, não classes utilitárias | **B0.2 sem código novo** — decisão confirmada pelo Gerente (§3) |
| F4 | `Origin` é `string` sem `CHECK`/`ENUM` | `'api'` (padrão), `'human'`, `'agent'`, `'whatsapp'` cabem sem migration |

---

## 1. Escopo executado

| Item | Entrega | Status |
|---|---|---|
| **B0.1** | `origin` opcional em `AuditLogService::log`, padrão `api` preservado | **CONCLUÍDO** |
| **B0.2** | Conformidade com a §2.7 medida e documentada; **nenhuma** classe/helper novo | **CONCLUÍDO (sem código novo)** — por decisão do Gerente |
| **B0.3** | `Tests\Support\VerifiesCompanyIsolation` + autoteste `CompanyIsolationHarnessTest` + controle negativo | **CONCLUÍDO** |
| B1+ | Fora de escopo — **não iniciado** | — |

---

## 2. B0.1 — Origem da auditoria parametrizável

### 2.1 Arquivo alterado

| Item | Valor |
|---|---|
| Arquivo | `backend/app/Services/Audit/AuditLogService.php` |
| Diff | **+19 / −2** (`git diff --stat`) |
| Migration | **Nenhuma** (coluna `origin` já existia — F1) |
| Schema | **Inalterado** |

### 2.2 Antes × depois

| Aspecto | Antes | Depois |
|---|---|---|
| Assinatura | `log(?int $userId, ?int $companyId, string $action, Request $request, string $entity = 'auth', ?int $entityId = null, ?array $before = null, ?array $after = null)` | mesma assinatura **+** `string $origin = self::ORIGIN_API` **no fim** |
| Valor gravado em `origin` | literal `'api'` fixo no `insert` | `$origin` (padrão `'api'`) |
| Chamadores existentes | 39 chamadas | **39 chamadas inalteradas** — nenhuma precisou ser editada |
| Constante | não existia | `AuditLogService::ORIGIN_API = 'api'` (evita literal repetido) |
| Resto do `insert` | `company_id`, `tenant_cnpj`, `user_id`, `entity`, `entity_id`, `before_json`, `after_json`, `ip`, `user_agent`, `created_at` | **idêntico, byte a byte** |

### 2.3 Comportamento garantido

1. **Chamada sem `$origin`** → grava `api` (retrocompatível, inclusive para chamadas **nomeadas** que pulem o parâmetro).
2. **Chamada com `$origin` explícito** → grava exatamente o valor recebido; **nada mais muda** (antes/depois, ip, user agent, entity, entity_id).
3. **`null`/vazio não é coagido** — o parâmetro é `string` com padrão; a validação de domínio das origens (`human`, `agent`, `whatsapp`) é da **SPEC do agente/aprovação**, não deste serviço. O B0 apenas prepara o ponto de extensão (§5.9 do GRAF-COM-01-B).

### 2.4 Testes do B0.1 (`backend/tests/Feature/AuditLogOriginTest.php`, 4 testes)

| Teste | Prova |
|---|---|
| `test_origin_defaults_to_api_when_parameter_is_omitted` | chamada **sem** `$origin` grava `api`; demais colunas intactas (company, user, entity, entity_id, ip, user_agent, payloads nulos) |
| `test_origin_defaults_to_api_for_the_full_legacy_positional_call` | chamada **legada completa** (8 argumentos posicionais, com `before`/`after`) continua `api` e preserva o JSON |
| `test_explicit_origin_is_persisted_preserving_the_other_fields` | `origin = 'agent'` é gravado como recebido e **não** contamina os outros campos |
| `test_existing_caller_keeps_api_origin_end_to_end` | **chamador real** (`AuthService` no `switch-company`, via HTTP com login real) grava `api` — prova de retrocompatibilidade em produção, não só em chamada direta |

> **Defeito do próprio teste corrigido na fase:** a primeira execução falhou em `...full_legacy_positional_call` porque o MySQL normaliza o número JSON `10.0` para `10` na coluna `after_json`. O produto estava correto; a asserção é que era frágil. Passou a usar `10.5/20.75` (não integráveis), o que testa **preservação de payload** sem depender da normalização numérica do MySQL JSON.

---

## 3. B0.2 — Convenções de módulo (§2.7): conformidade, sem código novo

### 3.1 Decisão

A §2.7 do `GRAF-COM-01-B-ARQUITETURA.md` (linhas 321–335) prescreve **convenções**: estrutura de pastas do módulo, migrations em `migrations-core` via `make:migration`, registro em `CoreModuleSeeder`, `company_id` como primeiro argumento do service, **404** (nunca 403) para registro de outra empresa, `TracksUserAudit` nos models novos e `AuditLogService` em toda escrita. Ela **não define** classe base, trait ou helper novo.

**Decisão do Gerente nesta execução:** **B0.2 = sem código novo**, entregando **conformidade verificada** e registrando **STOP por escopo indefinido**. Criar `CompanyScopedController`/`ScopesByCompany` sem texto que os autorize seria código especulativo atravessando o B1 — exatamente o que o STOP evita.

### 3.2 Conformidade medida (não declarada)

Todas as linhas foram **contadas no código** em 3 de novembro de 2026, não estimadas:

| Convenção da §2.7 | Medida | Situação |
|---|---|---|
| `Modules/<Nome>/{Controllers,Models,Presenters,Requests,Routes,Services}` | **10 módulos** em `app/Modules/`; **9** têm ao menos `Controllers`+`Models`+`Requests`+`Services`+`Routes` (com `Presenters` em 5: Commercial, Materials, ProductiveProcesses, ProductiveResources, TechnicalSheets). O módulo `Diagnostic` tem só `Controllers` — exceção **pré-existente**, fora do escopo do B0 | ✅ (9/10) |
| Migrations em `database/migrations-core` via `make:migration` | **96 migrations** em `migrations-core`; **87** em `database/migrations` (congelado) | ✅ |
| Funcionalidades e slugs em `CoreModuleSeeder` | **9 módulos** (`MODULES`) + **13 funcionalidades** (`FUNCTIONALITIES`), das quais **3 comerciais**: `commercial.customers`, `commercial.catalog`, `commercial.categories` | ✅ |
| `company_id` como primeiro argumento do service | **62 métodos públicos** com `int $companyId` como 1º parâmetro em `app/Modules` (ex.: `CustomerService::create(int $companyId, ...)`, `TechnicalSheetService::paginate(int $companyId, ...)`) | ✅ |
| **404** (nunca 403) para registro de outra empresa | **0** ocorrências de `abort(403` nos `Controllers` de módulo; escopo por empresa via `forCompany(...)` em **68** pontos de service | ✅ |
| `TracksUserAudit` nos models novos | **12 models** usam o trait (`Customer`, `CustomerContact`, `CatalogItem`, `CatalogCategory`, `Material`, `MaterialCategory`, `ProductiveProcess`, `ProductiveOperation`, `ProductiveProcessCategory`, `ProductiveResource`, `TechnicalSheet`, `TechnicalSheetVersion`) | ✅ |
| `AuditLogService` em toda escrita | **39** chamadas `auditLogService->log(...)` em `app/` | ✅ |

### 3.3 O que já existia (e **não** foi duplicado)

| Artefato | Caminho | Uso hoje |
|---|---|---|
| `TracksUserAudit` | `app/Support/Models/TracksUserAudit.php` | 12 models (§3.2) |
| `BelongsToCompany` | `app/Support/Models/BelongsToCompany.php` | **[FATO] definido e usado por 0 models** — o escopo por empresa é feito por `scopeForCompany` nos models e por services com `company_id` como 1º argumento. Fato **pré-existente**, registrado aqui para não ser confundido com entrega do B0 |
| `CoreMigrationPaths` | `app/Support/Migrations/CoreMigrationPaths.php` | guarda-corpo do fluxo de migrations (M3.2) |

**Nenhum arquivo de `app/` foi criado ou alterado pelo B0.2.**

---

## 4. B0.3 — Mecanismo reutilizável de isolamento multiempresa

### 4.1 Arquivos

| Arquivo | Papel | Extensão | Resultado |
|---|---|---|---|
| `backend/tests/Support/VerifiesCompanyIsolation.php` | **mecanismo** (trait reutilizável) | **301 linhas** | usado por 1 autoteste |
| `backend/tests/Feature/CompanyIsolationHarnessTest.php` | **autoteste** do mecanismo sobre contrato real (`/api/v1/customers`) | **111 linhas** | **1 teste / 26 asserções** ✅ |

### 4.2 O que o mecanismo faz

| Método | Função |
|---|---|
| `createIsolationCompany(string $label): Company` | empresa ativa com plano válido (fixture padrão dos testes de módulo) |
| `createIsolationActor(string $label, array $moduleAbilities): array` | empresa + perfil (`Group`) + usuário + `user_company_access` + `GroupModulePermission` por slug/abilidade e **token obtido por login real** (`POST /api/v1/auth/login`). Devolve `['user','company','group','token']` |
| `asIsolationActor(string $token): static` | troca o ator da requisição **descartando os guards** (`forgetGuards`) — sem isso o `RequestGuard` do Sanctum devolveria o usuário da requisição anterior e o isolamento seria **mascarado** |
| `assertOwnRecordIsAccessible(...)` | invariante 1 — a empresa lê o próprio registro (`data.id` confere) |
| `assertForeignRecordIsNotAccessible(..., int $expectedStatus = 404)` | invariantes 2 e 3 — registro de outra empresa **não** é acessível; **404 por padrão** (contrato da §2.7), com status explícito permitido se o contrato aprovado do módulo exigir outro |
| `assertIndexIsScopedToOwnCompany(...)` | invariante 2 — listagem com `meta.total` esperado e **nenhum** id da outra empresa em `data[]` |
| `assertClientCompanyIdIsNotAuthoritative(...)` | invariante 4 (leitura) — `company_id` do cliente **não** amplia a listagem e **não** abre o registro alheio |
| `assertStoreIgnoresClientCompanyId(...)` | invariante 4 (escrita) — `company_id` alheio em payload **e** query não define a empresa gravada (confere no banco, na tabela informada) |

O mecanismo **não substitui** o `CompanyContext` nem cria caminho paralelo de tenancy: ele autentica pelo login real e exercita os endpoints do produto. O `company_id` continua vindo exclusivamente do token resolvido no backend.

### 4.3 O que o autoteste prova (26 asserções)

Dois atores de **empresas diferentes**, ambos com permissão `view/create/update` em `commercial.customers`, autenticados por login real:

| # | Invariante | Verificação |
|---|---|---|
| 1 | Próprio registro acessível | `GET /customers/{id}` das duas empresas → `200` + `data.id` correto |
| 2 | Registro alheio inacessível | `A` lê registro de `B` → **404**; `B` lê registro de `A` → **404** |
| 3 | Contrato de status | o **404** é o status observado, não presumido (asserção de status exato) |
| 4 | Listagem escopada | `meta.total = 1` e o id da outra empresa **fora** de `data[]` nos dois sentidos |
| 5 | `company_id` não é autoridade (leitura) | `GET /customers?company_id={empresa B}` com token de `A` → `meta.total` continua `1`; `GET /customers/{de B}?company_id={B}` com token de `A` → **404** |
| 6 | `company_id` não é autoridade (escrita) | `POST /customers?company_id={B}` com payload contendo `company_id = {B}` e token de `A` → `201` gravado com `company_id = {A}`; **0** registros na empresa `B` |
| 7 | Integridade final | `customers`: 2 registros em `A` (1 criado + 1 do teste de escrita), 1 em `B` |

### 4.4 Controle negativo — o mecanismo **detecta** regressão (não é decorativo)

Prova executada nesta fase, com o ambiente oficial de testes:

| Passo | Ação | Resultado |
|---|---|---|
| 1 | Neutralizar **temporariamente** o escopo de empresa em `CustomerService`: remover `->forCompany($companyId)` de `paginate()` e de `find()` | — |
| 2 | Rodar `CompanyIsolationHarnessTest` | **FALHOU** como esperado: `Expected response status code [404] but received 200. Failed asserting that 200 is identical to 404.` — em `VerifiesCompanyIsolation.php:197` (`assertStatus`), chamado por `CompanyIsolationHarnessTest.php:41` (asserção de registro alheio) |
| 3 | Reverter as duas remoções | `git diff --stat backend/app/Modules/Commercial/Services/CustomerService.php` → **vazio** (arquivo idêntico ao original) |
| 4 | Rodar novamente os dois arquivos do B0 | **OK (5 testes, 56 asserções)** |

Conclusão: o mecanismo falha **no ponto certo** (a invariante violada) quando o isolamento é quebrado, e o produto ficou **byte a byte** como estava. Nenhum resíduo da mutação permaneceu.

---

## 5. Evidências de execução

### 5.1 Suíte oficial (`infrastructure/tests/run-suites.sh suites`)

Ambiente exclusivo da SPEC GRAF-INF-P1: MySQL 8.0 em rede `internal` sem portas publicadas, runner efêmero `--rm` na imagem `gpros-grafica-runtime:local` (PHP 8.3.33, PHPUnit 11.5.55), credenciais fora do repositório.

| Suíte | Comando | Resultado |
|---|---|---|
| unit | `php vendor/bin/phpunit tests/Unit` | **EXIT=0** — OK (19 testes, 294 asserções) |
| feature | `php vendor/bin/phpunit tests/Feature` | **EXIT=0** — OK (**219** testes, **3.708** asserções) |
| full | `php vendor/bin/phpunit` | **EXIT=0** — OK (**238** testes, **4.002** asserções) |
| Resumo do runner | `steps_failed=0 suite_exit=0 suites_ran=1` | ✅ Logs preservados em `docs/reports/evidence/GRAF-COM-B0/` (`unit.log`, `feature.log`, `full.log`, `suites-final.log`) |

> **Estado final conferido**: esta suíte foi **reexecutada depois da reversão** do controle negativo (§4.4), já com `CustomerService` restaurado, e o resultado foi **idêntico** — `unit EXIT=0 (19/294)` · `feature EXIT=0 (219/3.708)` · `full EXIT=0 (238/4.002)` · `steps_failed=0 suite_exit=0` · `EXIT=0`. Ou seja, o verde é do código final, não de um estado intermediário.

> **Linha de base medida**, não inferida: a mesma suíte com `--exclude-filter 'AuditLogOriginTest|CompanyIsolationHarnessTest'` → **OK (214 testes, 3.652 asserções)**. Logo a suíte `feature` passou de **214 → 219** testes e de **3.652 → 3.708** asserções exatamente pelos **5 novos** testes do B0 (4 do B0.1 + 1 do B0.3). Nenhum teste existente foi alterado, removido ou desabilitado.

### 5.2 Execuções focadas

| Comando | Resultado |
|---|---|
| `phpunit tests/Feature/AuditLogOriginTest.php tests/Feature/CompanyIsolationHarnessTest.php` | **OK (5 testes, 56 asserções)** |
| `phpunit tests/Feature/AuditLogOriginTest.php` (isolado) | 4 testes / **30** asserções ✅ |
| `phpunit tests/Feature/CompanyIsolationHarnessTest.php` (isolado) | 1 teste / **26** asserções ✅ |
| `php -l` nos **5** arquivos (4 do B0 + `CustomerService` após a reversão) | **nenhum erro de sintaxe** |

### 5.3 Infraestrutura de teste

| Item | Estado |
|---|---|
| `gpros_grafica_tests_mysql` | `status=running`, `health=healthy`, `PortBindings={}` (nenhuma porta publicada), conectado só a `gpros_grafica_tests_network` |
| `gpros_grafica_tests_network` | `internal=true`, **1** container conectado (apenas o MySQL de teste) — nenhum runner persistente |
| Container `gpros_grafica_backend` | **ausente** (nenhuma alteração de infraestrutura) |
| Stack de desenvolvimento (`dev_backend`, `dev_frontend`, `dev_mysql`, `dev_nginx`, `dev_redis`, `dev_worker`, `dev_scheduler`) | **pré-existente e intocado** — nenhum comando, restart ou rebuild nesta entrega |
| Dados de teste | `DatabaseTransactions` em todas as classes: **nada foi persistido** (rollback ao fim de cada teste) |

### 5.4 Revalidação em R2 (depois do arquivamento da SPEC)

Reexecução no **estado final do repositório**, contra o MySQL exclusivo de testes (`gpros_grafica_tests_mysql`), sem tocar em código:

| Comando | Resultado | Log |
|---|---|---|
| `phpunit tests/Feature/AuditLogOriginTest.php tests/Feature/CompanyIsolationHarnessTest.php` | **OK (5 testes, 56 asserções)** — `EXIT=0` | `docs/reports/evidence/GRAF-COM-B0/focused-r2.log` |
| `infrastructure/tests/run-suites.sh suites` | unit **EXIT=0** (19 testes/294) · feature **EXIT=0** (219/3.708) · full **EXIT=0** (238/4.002) · `steps_failed=0 suite_exit=0` | `docs/reports/evidence/GRAF-COM-B0/suites-r2.log` |

> Os números são **idênticos** aos da entrega (§5.1) — nenhuma regressão, nenhuma contagem alterada. É a prova de que as revisões **R1** (documental) e **R2** (arquivamento da SPEC) não tocaram comportamento algum: o único diff desde R0 está em `docs/`.

---

## 6. Arquivos alterados e criados

### 6.1 Deste trabalho — 6 entradas

| # | Arquivo | Tipo | Extensão | Origem |
|---|---|---|---|---|
| 1 | `backend/app/Services/Audit/AuditLogService.php` | **modificado** (`M`) | **+19 / −2** | B0.1 |
| 2 | `backend/tests/Feature/AuditLogOriginTest.php` | **novo** (`??`) | 184 linhas · 4 testes · 30 asserções | B0.1 |
| 3 | `backend/tests/Support/VerifiesCompanyIsolation.php` | **novo** (`??`) — diretório `tests/Support/` criado aqui | 301 linhas | B0.3 |
| 4 | `backend/tests/Feature/CompanyIsolationHarnessTest.php` | **novo** (`??`) | 111 linhas · 1 teste · 26 asserções | B0.3 |
| 5 | `docs/reports/GRAF-COM-B0-relatorio.md` | **novo** (`??`) | este relatório | entrega |
| 6 | `docs/reports/evidence/GRAF-COM-B0/{unit,feature,full,suites-final}.log` | **novo** | 4 logs da suíte oficial | evidência (ignorados pelo git via `.gitignore:62 *.log`, como nas entregas anteriores) |

**Código de produto alterado: exatamente 1 arquivo** (`AuditLogService`, +19/−2). Nenhum controller, model, request, presenter, rota, service de módulo, componente de frontend, seeder, migration ou arquivo de configuração foi tocado.

### 6.2 Pré-existentes × desta entrega

| Grupo | Quantidade | Identificação |
|---|---|---|
| `M` no repositório | **24** | **1 é desta entrega** (`AuditLogService`, 3-nov 12:44). **22 são pré-existentes** de 26/27-out (`Modules/TechnicalSheets/*`, `fichas-tecnicas/*`, `ui-kit.css`, `technicalSheetService.ts`, `SuperAgent*`, `package.json`) e **1 é `AGENTS.md`** (3-nov 11:17, alterado **antes** desta fase começar, fora do B0) |
| `??` no repositório | **160** | **5 são desta fase** (2 testes novos, 1 trait — que aparece como o diretório novo `backend/tests/Support/` —, 1 relatório e, a partir de **R2**, a SPEC arquivada `docs/reports/GRAF-COM-B0-SPEC.md`). **155 são pré-existentes** (relatórios das fases anteriores, evidências, artefatos de entregas não commitadas). Os logs de evidência **não entram na contagem** porque `*.log` é ignorado (`.gitignore:62`) |
| `CustomerService.php` | — | **nenhuma alteração**: não aparece em `git status` e `git diff --stat` é **vazio** (a mutação do controle negativo foi revertida byte a byte) |

### 6.3 Nada disto foi feito (e não podia ser)

| Item | Estado |
|---|---|
| Migration criada/alterada | **nenhuma** (`migrations-core` continua com 96; `database/migrations` congelado com 87) |
| Tabela/coluna criada ou alterada | **nenhuma** (`origin` já existia) |
| Dependência adicionada (`composer.json` / `package.json`) | **nenhuma** |
| `frontend/` tocado | **não** |
| `.env`, container, rede, volume, credencial | **nenhuma alteração** |
| B1 iniciado | **não** |
| Commit / push / deploy | **não** |
| Dado de produção ou de dev persistido | **não** (`DatabaseTransactions`; nenhum seeder rodado) |

### 6.4 Documentação produzida nas revisões R1 e R2

| Arquivo | Tipo | Conteúdo |
|---|---|---|
| `docs/reports/GRAF-COM-B0-SPEC.md` | **novo** (`??`) | cópia fiel da SPEC integral fornecida pelo Gerente (**121 linhas**: 6 seções, 3 subseções, 9+6+7+6 itens), precedida só da nota de arquivamento — resolve **B0-S02** (§7.2) |
| `docs/reports/GRAF-COM-B0-relatorio.md` | **modificado** em R1 e R2 | R1: §0, §7.1, §8 e §9 (fechamento documental). R2: §0 (revisões e vereditos), §5.4 (revalidação), §6.4 (esta tabela), §7.2 e §9 |

**Nada além de `docs/` foi tocado em R1 nem em R2.** O único arquivo de produto alterado na fase continua sendo `AuditLogService` (§6.1), com o mesmo `+19 / −2` da entrega.

---

## 7. STOPs e pendências

> **Situação após o FECHO (R1) e o arquivamento da SPEC (R2):** a tabela abaixo é o **registro histórico** da entrega. O estado vigente de cada ID — **B0-S01 resolvido**, **B0-S02 resolvido**, **B0-P01–B0-P05 preservadas** — está nas **§7.1** e **§7.2**.

| ID | Tipo | Descrição | O que destrava |
|---|---|---|---|
| **B0-S01** | **STOP** | **Escopo do B0.2 indefinido.** A §2.7 define **convenções**, não artefatos reutilizáveis. Não há texto aprovado que autorize `CompanyScopedController`, `ScopesByCompany`, `BaseModuleService` ou similar. Criá-los seria decidir arquitetura do Comercial dentro da fundação | Decisão do Gerente: (a) manter “sem código novo” — o estado atual, ou (b) emitir o texto mínimo que define o artefato, com nome, responsabilidade e ponto de uso |
| **B0-S02** | **STOP** | **A SPEC B0 não está versionada no repositório.** Não existe `docs/reports/GRAF-COM-B0-*.md` (spec/faseamento) — a execução seguiu o escopo de B0.1/B0.2/B0.3 descrito no encargo e no `GRAF-COM-01-B-ARQUITETURA.md` (§2.7, §5.9). As numerações “B0.1/B0.2/B0.3” foram interpretadas a partir desse encargo | Arquivar a SPEC B0 em `docs/reports/` para que o aceite seja conferível contra texto versionado, não contra o histórico da conversa |
| **B0-P01** | Pendência | O `origin` é aceito como **qualquer** string — não há validação de domínio (`api`/`human`/`agent`/`whatsapp`) | SPEC do agente/aprovação (fases B5+) define o domínio. Fora do B0 por escopo |
| **B0-P02** | Pendência | **Nenhum outro módulo** usa o harness ainda: `CompanyIsolationHarnessTest` prova as 4 invariantes apenas em `customers` | Cada módulo novo (B1+) acrescenta sua própria classe de isolamento usando o trait — é o uso previsto |
| **B0-P03** | Pendência | `BelongsToCompany` existe e é usado por **0 models** (fato pré-existente) | Decisão de produto: remover o trait morto ou adotá-lo no B1. Registrado para não virar dívida silenciosa |
| **B0-P04** | Pendência | Módulo `Diagnostic` fora do padrão da §2.7 (só `Controllers`) | Pré-existente e fora do escopo do B0; nenhuma ação tomada |
| **B0-P05** | Observação | As 4 `origin` de domínio só farão sentido quando existir escrita por agente; hoje todo tráfego é `api` (ou `human` se um dia o frontend passar a declarar) | Sem ação no B0 |

### 7.1 Fechamento documental — SPEC GRAF-COM-B0-FECHO (R1)

Execução **exclusivamente documental**, em 3 de novembro de 2026: nenhum arquivo de código de produto ou de teste, migration, dependência, configuração ou infraestrutura foi tocado; **nenhuma** suíte, build ou roteiro foi executado (nada executável mudou). Os resultados, contagens, datas e evidências das §2–§6 permanecem **exatamente** como registrados na entrega.

| ID | Situação após o FECHO | Fundamento e evidência |
|---|---|---|
| **B0-S01** | **RESOLVIDO** | Decisão gerencial de **não criar helpers no B0.2**, formalizada na SPEC GRAF-COM-B0-FECHO e já vigente na entrega (§3.1): a §2.7 define **convenções**, não artefatos reutilizáveis. O B0.2 fica entregue como **conformidade medida** (§3.2) e **nenhum** `CompanyScopedController`/`ScopesByCompany`/`BaseModuleService` será criado no B0 — o que evita decidir arquitetura do Comercial dentro da fundação |
| **B0-S02** | **ABERTO — STOP mantido** | A **SPEC GRAF-COM-B0 original não está disponível integralmente no contexto** desta tarefa: o encargo recebido contém apenas a própria SPEC de fechamento, não a SPEC da fase. **Não existe** `docs/reports/GRAF-COM-B0-SPEC.md` nem qualquer outro arquivo versionado com o texto integral — busca por “SPEC GRAF-COM-B0” em `docs/` e `AGENTS.md`: **0 ocorrências**; nenhum arquivo `*B0*SPEC*`/`*SPEC*B0*` em `docs/`. O `GRAF-COM-B0-relatorio.md` (§1, §3) e o `GRAF-COM-01-B-ARQUITETURA.md` (§2.7, §5.9) descrevem o **escopo executado**, não o **texto autorizador** — arquivar a partir deles seria reconstrução por inferência, proibida pela §2.1 da SPEC de fechamento. Por isso **o arquivo da SPEC não foi criado**: um documento incompleto com o nome de cópia fiel seria pior que a ausência |
| **B0-P01 … B0-P05** | **PRESERVADAS** | Permanecem como **observações e pendências futuras**, com o conteúdo original intacto na tabela acima; **nenhuma** delas foi convertida em bloqueio desta fase nem elevada a STOP |

**O que destrava B0-S02:** o Gerente fornecer o **texto integral da SPEC GRAF-COM-B0** (autorização original, escopo, passos, testes mínimos, critérios de aceite e condições de STOP). Só então será gravada cópia fiel em `docs/reports/GRAF-COM-B0-SPEC.md`, com conferência de integridade item a item (títulos e critérios do original × arquivo), e o veredito poderá passar de **STOP** para **B0 encerrado documentalmente**. → **DESTRAVADO em R2**: o texto foi fornecido pelo Gerente, arquivado e conferido na **§7.2**.

**Nesta revisão (R1) o estado é, portanto:** **B0-S01 resolvido**, **B0-S02 aberto**, **B0-P01–B0-P05 preservadas**, implementação do B0 **intacta** e **B1 não iniciado**.

### 7.2 Arquivamento da SPEC integral — SPEC GRAF-COM-B0 (R2)

Em 3 de novembro de 2026 o Gerente forneceu o **texto integral da SPEC GRAF-COM-B0**. A cópia fiel foi gravada em `docs/reports/GRAF-COM-B0-SPEC.md` (**121 linhas**), precedida **apenas** de uma nota de arquivamento delimitada (data, origem, finalidade e declaração de literalidade). O corpo da SPEC **não foi editado, resumido nem reordenado**.

**Conferência de integridade — original × arquivo** (contagens feitas por `grep`/`awk` no arquivo gravado):

| Item conferido | Original | Arquivo | Situação |
|---|---|---|---|
| Título | “SPEC GRAF-COM-B0 — Fundação transversal” | idêntico (linha 12) | ✅ |
| Cabeçalho | 5 campos (Projeto, Destinatário, Skill obrigatória, Ambiente, Idioma) | 5 campos | ✅ |
| Seções de 1º nível | **6** (§1 Objetivo → §6 Relatório final obrigatório) | **6** | ✅ |
| Subseções do §2 | **3** (B0.1, B0.2, B0.3) | **3** | ✅ |
| §3 Restrições — itens proibidos | **9** | **9** | ✅ |
| §4 Execução — passos | **6** | **6** | ✅ |
| §5 Critérios de aceite | **7** | **7** | ✅ |
| §6 Relatório final — itens numerados | **6** | **6** | ✅ |
| Condições de **STOP** | **2** (B0.1: persistência incompatível; B0.2: §2.7 impreciso) | **2** | ✅ |
| Encerramento e autoridade | “STOP após B0. Não iniciar B1” · “Gerente do Projeto” | idênticos | ✅ |

| ID | Situação após o arquivamento (R2) | Fundamento |
|---|---|---|
| **B0-S01** | **RESOLVIDO** (R1) | Decisão gerencial de **não criar helpers no B0.2**; a §2.7 define convenções, não artefatos reutilizáveis (§3.1) |
| **B0-S02** | **RESOLVIDO** (R2) | SPEC integral **arquivada e conferida** item a item nesta seção — o aceite passa a ser verificável contra texto versionado, não contra o histórico da conversa |
| **B0-P01 … B0-P05** | **PRESERVADAS** | Continuam como observações/pendências futuras, **sem** virar bloqueio (§7) |

**Conferência do aceite da SPEC (§5 do texto arquivado) contra a entrega:**

| Critério de aceite (texto arquivado) | Evidência nesta entrega | Situação |
|---|---|---|
| `origin` opcional funcionando, com padrão `api` | §2.2 (assinatura) + `AuditLogOriginTest` (4 testes/30 asserções) | ✅ |
| Compatibilidade das chamadas anteriores preservada | **39 chamadas** em **11 arquivos**, nenhuma editada; prova ponta a ponta com `AuthService` real | ✅ |
| Helpers estritamente limitados ao documento aprovado | §3: a §2.7 **não** define helper; **B0.2 sem código novo** — STOP obrigatório **honrado**, não contornado | ✅ |
| Teste-base multiempresa funcionando | §4: trait de 301 linhas + autoteste (1 teste/26 asserções) + controle negativo | ✅ |
| Nenhuma alteração de schema | §6.3: **nenhuma** migration; coluna `origin` **pré-existente** (F1) | ✅ |
| Nenhuma regressão nos testes executados | §5.1 (R0) e §5.4 (revalidação R2) | ✅ |
| Nenhuma alteração fora do escopo | §6.1/§6.2: **1 arquivo** de produto alterado; `frontend/` intocado | ✅ |

**Condições de STOP do texto arquivado × o que ocorreu:** a do **B0.1** (*“se a persistência atual não comportar a origem…”*) **não foi atingida** — a coluna `origin` já existia (F1); a do **B0.2** (*“se o §2.7 não definir os helpers com precisão suficiente…”*) **foi atingida e honrada** — nada foi implementado e a lacuna virou o STOP **B0-S01**, resolvido em R1.

**Nesta revisão (R2) o estado é, portanto:** **B0-S01 resolvido**, **B0-S02 resolvido**, **B0-P01–B0-P05 preservadas**, implementação do B0 **intacta** e **B1 não iniciado** — veredito **B0 encerrado documentalmente**.

---

## 8. Limites declarados desta entrega

1. **B0.2 não produziu código.** O que existe é **conformidade medida** (§3.2), não um framework de módulo. Se o Gerente esperava classes utilitárias, isso **não foi entregue** e está bloqueado por **B0-S01** — **resolvido no FECHO** (§7.1: decisão gerencial de não criar helpers no B0.2).
2. **B0.3 não é uma suíte de conformidade automática** que varre todos os módulos. É um **trait reutilizável** + um autoteste de referência sobre `customers`. Ele **não** impede, por si, que um módulo futuro esqueça o escopo — quem impede é o teste que cada módulo escrever com o trait.
3. **O controle negativo foi manual e temporário** (§4.4): não ficou como teste automatizado — um teste que se auto-muta não tem lugar na suíte. A prova está registrada aqui; a reversão está comprovada por `git status`/`git diff` vazios.
4. **O 404 é o padrão do harness**, mas `assertForeignRecordIsNotAccessible` aceita status explícito. Um contrato que decida 403 por segurança (mascarado ou não) **não seria detectado como violação** por essa flexibilidade — a §2.7 exige 404, e o autoteste fixa 404 por padrão.
5. **Nenhuma verificação de frontend.** O B0 é backend puro (serviço de auditoria + suíte de testes). Não houve `tsc`, `next build` ou roteiro CDP — nada de `frontend/` mudou.

---

## 9. Veredito

| Item | Resultado |
|---|---|
| **B0.1** | **CONCLUÍDO** — `origin` opcional com padrão `api`, retrocompatível com as 39 chamadas existentes, 4 testes (30 asserções) incluindo prova com chamador real |
| **B0.2** | **CONCLUÍDO como conformidade verificada, sem código novo** — 7 convenções da §2.7 medidas no código (§3.2); **STOP B0-S01** se o esperado eram artefatos reutilizáveis |
| **B0.3** | **CONCLUÍDO** — trait de 301 linhas, autoteste de 26 asserções cobrindo as 4 invariantes (próprio acessível, alheio 404, listagem escopada, `company_id` não autoritativo em leitura **e** escrita) e **controle negativo** provando que o mecanismo detecta regressão |
| Regressão | **Suíte oficial verde**: unit 19/294 · feature **219/3.708** · full **238/4.002**, `steps_failed=0`, `suite_exit=0` |
| Código de produto | **1 arquivo** (`AuditLogService`, +19/−2) — nenhuma migration, nenhuma dependência, `frontend/` intocado |
| Veredito final (R0 — entrega) | **CONCLUÍDO (B0)** com 2 STOPs e 5 pendências registradas. **Sem commit, sem push, sem deploy.** Aguardando homologação do Gerente antes de qualquer início de B1 |
| Encerramento documental (R1 — FECHO) | **B0-S01 RESOLVIDO** · **B0-S02 ABERTO (STOP)** · **B0-P01–B0-P05 PRESERVADAS**. A implementação B0.1/B0.2/B0.3 **não** foi tocada nesta revisão e os resultados da §5 continuam sendo os da entrega. O rótulo **“B0 encerrado documentalmente”** **não** pode ser aplicado enquanto a SPEC integral não estiver arquivada em `docs/reports/GRAF-COM-B0-SPEC.md` |
| Veredito final (R1 — FECHO) | **STOP** — implementação **CONCLUÍDA e preservada**; **fechamento documental pendente de um único item** (B0-S02, à espera do texto integral da SPEC pelo Gerente). **B1 não iniciado**; sem commit, push, deploy, migration, dependência, build ou suíte nesta revisão |
| Veredito final (R2 — SPEC arquivada) | **B0 ENCERRADO DOCUMENTALMENTE** — **B0-S01** (R1) e **B0-S02** (R2) **resolvidos**. A SPEC integral está em `docs/reports/GRAF-COM-B0-SPEC.md` e o aceite da §5 foi conferido item a item contra o texto arquivado (§7.2). Implementação **intacta**: suíte oficial reexecutada **verde** — unit 19/294 · feature 219/3.708 · full 238/4.002, `steps_failed=0`, `suite_exit=0` (§5.4) — e testes direcionados **5/56**. **B1 NÃO iniciado**; sem commit, push, deploy, migration, dependência, build ou alteração de infraestrutura |


