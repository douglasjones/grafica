# GRAF-SAN-P0.2 — Plano de organização e versionamento das alterações pendentes (auditoria somente leitura)

- **SPEC:** GRAF-SAN-P0.2 — Preparar plano seguro de organização e versionamento das alterações pendentes, **sem executar operações de escrita no Git**.
- **Projeto:** GPROS Gráfica — `<repo>`
- **Data/hora da execução:** 16/10/2026, 14:48–15:1x (BRT, UTC−03)
- **Natureza da execução:** **100% leitura**. Nenhum `git add`/`commit`/`push`/`stash`/`reset`/`restore`/`checkout`/`clean` foi executado; nenhum arquivo de código, migration, seeder ou documento foi alterado; nenhum dado de banco foi lido ou escrito; nenhum container foi iniciado, parado ou reiniciado.
- **Artefato escrito:** **exclusivamente** este arquivo (`docs/reports/GRAF-SAN-P0.2-relatorio-entrega.md`).
- **Referências (leitura):** `docs/reports/GRAF-SAN-02A-relatorio-entrega.md`, `docs/reports/GRAF-SAN-P0-relatorio-entrega.md`, `docs/reports/GRAF-SAN-P0.1-relatorio-entrega.md`, `AGENTS.md`.
- **Decisões obrigatórias aplicadas:** (1) preservar infraestrutura e núcleo SaaS; (2) preservar Demandas Comerciais M4.1; (3) não reaproveitar módulo funcional legado; (4) Clientes, Propostas, Contratos e demais módulos herdados serão removidos integralmente; (5) código legado **não** está aprovado por existir no repositório ou em commits anteriores; (6) nenhum desenvolvimento novo de módulo foi iniciado.

---

## 0. Controle do documento — CodeGraph e contingências

### 0.1 Ordem obrigatória de análise (`AGENTS.md`) e contingência registrada

| Item | Situação |
|---|---|
| Ferramenta MCP `mcp__codegraph.codegraph_explore` | **Indisponível nesta sessão** (nenhuma ferramenta MCP exposta ao agente) |
| Contingência aplicada (prevista pelo `AGENTS.md`) | Execução do **CLI** `codegraph` no terminal |
| Ferramentas do CodeGraph efetivamente usadas | **`codegraph status`**, **`codegraph sync`**, **`codegraph explore`** (2 consultas) |
| Estado do índice (indicador de atualidade) | `codegraph status` → **296 arquivos / 3.329 nós / 6.070 arestas** (node:sqlite, 10,65 MB). `codegraph sync` → *"Synced 1 changed files / Added: 1 — 0 nodes"* (o arquivo acrescentado foi o relatório da P0.1, ainda não indexado). Após o sync, o índice está **atualizado** |
| Escopo do índice | Código (`.php`, `.ts`, `.tsx`). **Não** indexa `docs/`, backups, dumps, `.tar` nem arquivos ignorados — para esses itens usaram-se apenas comandos convencionais de leitura (`git`, `grep`, `find`, `ls`, `shasum`, `tar -xOf`) |
| Consultas `codegraph explore` executadas | (i) `CommercialDemandService CommercialDemandController rotas demands`; (ii) `Clients module ClientService rotas api.php Company routes EnsureCompanyAdmin module.permission` |
| Achados do CodeGraph usados neste relatório | `CommercialDemand` (model) → 25 callers + teste `CommercialDemandsTest`; `CommercialDemandController` → 1 caller (`Demands/Routes/api.php`); `CommercialDemandService` → 2 callers (controller); `commercialDemandService` (frontend) → 1 caller (`demandas/page.tsx`); `GroupModulePermission`/`PermissionService` → cadeia de autorização consumida por `EnsureModulePermission` (núcleo) |

**Declaração:** a descoberta de código iniciou pelo CodeGraph; a leitura direta e as buscas convencionais foram usadas apenas para **complementar** o que o índice não cobre (arquivos ignorados, documentos, listagem Git, integridade de backups e verificação de presença/ausência por caminho — que não são consultas de símbolos).

### 0.2 CONDIÇÃO DE STOP ACIONADA — artefatos posteriores ao backup, não protegidos

> **Registrado antes de qualquer proposta de operação, conforme a cláusula STOP da SPEC.**

| # | Artefato | mtime | Situação de proteção | Efeito |
|---|---|---|---|---|
| GAP-1 | `docs/reports/GRAF-SAN-P0-relatorio-entrega.md` | 16/10/2026 **13:05** | **Posterior** ao `tar` do repositório (12:48:46) e ausente do manifesto P0; **não versionado**; cópia única no disco de trabalho | Existe somente na árvore de trabalho |
| GAP-2 | `docs/reports/GRAF-SAN-P0.1-relatorio-entrega.md` | 16/10/2026 **14:02** | **Posterior** ao `tar` (12:48:46) e à segunda cópia (13:53); **não versionado**; cópia única no disco de trabalho | Existe somente na árvore de trabalho |
| GAP-3 | `docs/reports/GRAF-SAN-P0.2-relatorio-entrega.md` (este arquivo) | 16/10/2026 15:1x | Criado **depois** de todos os backups; não versionado | Mesma condição de GAP-1/GAP-2 |

**Verificação executada (leitura):** `find backend frontend docs infrastructure scripts nginx -newermt '2026-10-16 12:40:46' -type f` (excluindo `node_modules`, `vendor`, `.next`, `storage/framework`, `bootstrap/cache`) retornou **exatamente esses 2 arquivos**; o filtro adicional `-newermt '2026-10-16 13:53:00'` retornou **apenas** o relatório da P0.1. Nenhum **arquivo de código, migration, seeder, teste ou configuração** foi alterado depois do backup.

**Consequência aplicada ao plano (§5):** os documentos acima **não são incluídos em nenhum grupo autorizável hoje**. Eles integram o grupo **G-7 (Documentação)**, que fica **BLOQUEADO** até que exista uma nova proteção (arquivamento somente leitura) cobrindo artefatos posteriores a 12:40:46 — não se propõe operação de escrita do Git sobre eles antes disso.

---

## 1. Baseline Git

### 1.1 Estado medido (somente leitura)

| Item | Valor medido em 16/10/2026 14:48 (BRT) |
|---|---|
| Branch local | `main` (única local; `git branch -vv` → `* main 49f17ee [origin/main: ahead 2]`) |
| HEAD | `49f17eeb9d9e199e21cdda6cd04bbf7bf89cea25` — *"infra(grafica): consolida ambiente Docker definitivo"* — 16/10/2026 09:46:44 −03 |
| Histórico visível | `49f17ee` ← `06ed875` (*"feat(nucleo-saas): consolida M2.10–M3.3 (…)"*) ← `f2af7b1` (*"chore: baseline inicial do GPROS Grafica"*, **= `origin/main`**) |
| Posição vs. remoto | **2 à frente, 0 atrás** de `origin/main` (`f2af7b1`) |
| Índice (staging) | **vazio** — `git diff --cached --name-only` sem saída (0 arquivos) |
| Stash | **nenhum** — `git rev-parse --verify refs/stash` → *"fatal: Needed a single revision"* |
| Working tree (contagem exata) | **6 ` D` + 13 ` M` + 36 `??` = 55 entradas** (`git status --porcelain=v1 -uall`) |
| Deleções rastreadas | 6 arquivos, **todos existentes em `HEAD`** → recuperáveis por `git restore` a qualquer momento |
| Nada perdido até aqui | Nenhuma deleção sem origem em `HEAD`; nenhum estado intermediário no índice; nenhum stash oculto |
| Ignorados relevantes (`!!`) | `.codegraph/`, `backend/vendor/`, `frontend/node_modules/`, `frontend/.next/`, `frontend/tsconfig.tsbuildinfo`, `backend/bootstrap/cache/{packages,services}.php`, `backend/storage/framework/cache` e `…/views` (≈20 views compiladas), `backend/storage/logs/laravel.log`, `backend/storage/app/legacy-contracts-domain/`, `backend/.phpunit.result.cache` |
| `.env` reais no disco | **Nenhum** (`/.env`, `backend/.env`, `frontend/.env` inexistentes) — já excluídos pelo `.gitignore`; ambientes são alimentados por configuração externa/containers |
| Último toque de código | 14/10/2026 17:37 `migrations-core/…remove_contracts_legacy_domain.php`; 14/10 17:35 testes R2-D; 14/10 17:24 `CoreModuleSeeder.php` → **nenhuma escrita de código desde 14/10**; depois disso houve **apenas relatórios** |
| Versionabilidade dos pendentes | Nenhum dos 55 itens é ignorado (todos aparecem em `git status`); os 19 documentos pendentes são versionáveis |

### 1.2 Alteração desde a P0.1 (auditoria de deriva)

| Medição | SAN-01 (12:04) | SAN-02A (12:26) | P0 (12:48) | P0.1 (13:53/14:02) | **P0.2 (agora)** | Delta P0.1 → P0.2 |
|---|---|---|---|---|---|---|
| ` D` | 6 | 6 | 6 | 6 | **6** | 0 |
| ` M` | 13 | 13 | 13 | 13 | **13** | 0 |
| `??` | 32 | 33 | — | 29 (\*) | **36** | +7 |
| Total | 51 | 52–53 | — | 48 (\*) | **55** | +7 |

(\*) A P0.1 registra 48 entradas (29 `??`) — contagem **sem** `-uall`, que colapsa diretórios não rastreados em uma única linha; o conjunto de `D`/`M` é idêntico. Esta SPEC usa `-uall` (arquivo a arquivo), como o SAN-02A.

**Delta explicado:** +7 `??` = 2 relatórios novos (`GRAF-SAN-P0`, `GRAF-SAN-P0.1`) + 5 arquivos que a contagem sem `-uall` agregava em diretórios. **Confirmação objetiva de que não houve deriva de código:** o filtro `-newermt '2026-10-16 12:40:46'` (§0.2) retornou **somente os 2 relatórios** — nenhum `.php`, `.ts`, `.tsx`, migration, seeder ou teste. Logo, **o conjunto de código pendente é exatamente o mesmo medido pelo SAN-02A e congelado pelo backup P0.**

### 1.3 Backups P0 e P0.1 — existência e integridade (somente leitura)

| Verificação | Resultado |
|---|---|
| Diretório P0 — `~/.config/gpros-grafica-core/backups/gpros-grafica-san-p0/` | **Existe**; 22 arquivos; diretório `700`, dados `600`; manifesto de 12:59 |
| Integridade P0 — `shasum -a 256 -c manifest-sha256.txt` | **21 OK / 0 FAILED** |
| Diretório P0.1 — `/Volumes/<VOLUME>/backups/gpros-grafica-san-p0.1/` | **Existe** (volume externo APFS/USB, dispositivo físico distinto do P0); 22 arquivos |
| Integridade P0.1 — `shasum -a 256 -c manifest-sha256.txt` | **21 OK / 0 FAILED** |
| `tar` do repositório P0 | `gpros-grafica_repo_20261016_124046.tar` (12.721.664 bytes) + `.sha256` + listagem + inventário |
| Dump do banco P0 | `gpros_grafica_dev_20261016_124046.sql` (76.154 bytes) + `.sha256` + `.err` = **0 bytes** (execução limpa) |
| Artefato de rollback do domínio Contratos | `backend/storage/app/legacy-contracts-domain/metadata-snapshot.json` (142 bytes, 15/10 12:23) — **presente no disco e no `tar`**, com SHA-256 **idêntico** nos dois lados: `5d41b2933410342f225e2c4dd6a6768262cf85707d2c3728a832aac35b4305d2` (`tar -xOf … | shasum -a 256`, sem extrair nada para o repositório) |
| Uso dos backups nesta SPEC | **Apenas leitura** (`ls`, `shasum -c`, `tar -xOf`, `grep` no inventário). Nenhum arquivo de backup foi criado, alterado, movido, renomeado ou removido |

**Conclusão da Etapa 1:** branch, HEAD e working tree **confirmados**; backups P0 e P0.1 **existentes e íntegros**; **nenhuma mudança de código após a P0.1**; a única deriva é a de **documentos produzidos pelas próprias SPECs de proteção**, registrada como GAP-1/GAP-2/GAP-3 (§0.2).

---

## 2. Inventário classificado

### 2.1 Critérios de classificação usados

| Cat. | Significado (SPEC) | Critério operacional aplicado nesta auditoria |
|---|---|---|
| **A** | Infraestrutura e núcleo SaaS | Arquivo do núcleo (auth, autorização, bootstrap, provisionamento, migração estrutural) cuja alteração **não** depende de decisão de negócio e **não** amplia funcionalidade de módulo herdado |
| **B** | Desenvolvimento novo aprovado da Gráfica | Arquivo exclusivo da **M4.1 — Demandas Comerciais** (módulo novo, rota nova, tela nova, serviço novo) |
| **C** | Remoção de funcionalidades herdadas | Artefato cujo efeito **exclusivo** é remover, deixar de expor ou deixar de provisionar o domínio legado **Contratos** (R2-D) |
| **D** | Documentação e relatórios | `docs/reports/*.md` |
| **E** | Código funcional legado ainda presente | Arquivo de módulo herdado (Clientes/Propostas) que **continua funcional** e foi tocado para sustentar estado transitório |
| **F** | Indeterminado — requer decisão | Arquivo que **mistura** categorias no mesmo hunk/arquivo, ou cujo destino depende de decisão de negócio |

**Regra aplicada (Decisões 3 e 5 da SPEC):** classificar como **B** não é aprovar código legado. Nenhum arquivo do módulo herdado `Clients` foi classificado como A ou B; eles foram para **C** (quando o efeito é remoção), **E** (quando permanecem funcionais) ou **F** (quando o destino depende de decisão). O `Sidebar.tsx` é núcleo de layout, mas a **única** alteração nele é a chave do módulo novo → classificado B pelo efeito.

### 2.2 Quadro-resumo (55 entradas, arquivo a arquivo, `-uall`)

| Cat. primária | Qtd | Arquivos | Observação |
|---|---|---|---|
| **A — Infra/núcleo SaaS** | **6** | `EnsureCompanyAdmin.php` (??), `bootstrap/app.php` (M), `Company/Routes/api.php` (M), `CompanyServiceAuthorizationTest.php` (??), `DatabaseSeeder.php` (M), `DatabaseSeederNeutralizationTest.php` (??) | 4 novos + 2 modificados |
| **B — M4.1 Demandas** | **12** | 11 arquivos do módulo `Demands` + tela/service + migration + `Sidebar.tsx` (M) | 11 `??` + 1 `M` |
| **C — Remoção de Contratos (R2-D)** | **13** | 6 ` D` + 5 ` M` correlatos + migration `remove_contracts_legacy_domain` (??) + `ContractsLegacyRemovalTest.php` (??) | |
| **D — Documentação** | **19** | 19 relatórios em `docs/reports/` | 17 anteriores ao backup + 2 posteriores (**GAP-1/2**) |
| **E — Legado funcional tocado** | **2** | `Clients/Services/ClientService.php` (M), `ClientCreationTest.php` (??) | Ver §3 (têm categoria secundária A/B) |
| **F — Mistos/indeterminados** | **3** | `CoreModuleSeeder.php` (M), `CoreSaasBootstrapTest.php` (M), `CoreContractStructureTest.php` (M) | Misturam B+C — ver §3 |
| **Total** | **55** | 6+12+13+19+2+3 | Fecha exatamente com o `git status --porcelain -uall` do baseline da P0.1 |

**Nota de contagem (verificada agora):** uma nova execução de `git status --porcelain -uall` retorna **56** entradas — a 56ª é **este próprio relatório** (`docs/reports/GRAF-SAN-P0.2-relatorio-entrega.md`, criado depois do baseline). Ou seja: **55 artefatos pendentes de código/produto/documentação + 1 artefato de auditoria gerado por esta SPEC**. Nenhuma outra entrada apareceu, confirmando que **não houve deriva de código** (§1.2).

**Distribuição por status Git:** ` D` = 6 (todos C) · ` M` = 13 (A 3, B 1, C 5, E 1, F 3) · `??` = 36 (A 4, B 11, C 2, D 19).

### 2.3 Categoria A — Infraestrutura e núcleo SaaS (6 arquivos)

| # | Caminho | Status | Justificativa (com evidência) |
|---|---|---|---|
| A-1 | `backend/app/Http/Middleware/EnsureCompanyAdmin.php` | `??` | Middleware novo (SPEC GRAF-COR-R3-B). Exige vínculo **ATIVO** do usuário autenticado com a empresa corrente, lendo o papel do banco (`user_company_access.role`) a cada requisição; documenta que empresa/usuário **nunca** vêm do cliente e que **não há bypass para `superadmin`**. É núcleo de autorização, não funcionalidade de módulo |
| A-2 | `backend/bootstrap/app.php` | `M` | 1 linha: alias `'company.admin' => EnsureCompanyAdmin::class` no bloco de middlewares do núcleo. Sem efeito colateral em rotas que não usem o alias |
| A-3 | `backend/app/Modules/Company/Routes/api.php` | `M` | 2 linhas: `GET /services` e `PUT /services/{id}` passam a exigir `company.admin` (antes **sem autorização administrativa**) — fecha a exposição reportada na R3-A |
| A-4 | `backend/tests/Feature/CompanyServiceAuthorizationTest.php` | `??` | 652 linhas; cobre R3-B com autenticação real via `/api/v1/auth/login` e `switch-company` (sem `actingAs`), com papel lido do banco |
| A-5 | `backend/database/seeders/DatabaseSeeder.php` | `M` | Seeder raiz **neutralizado** (R1): `run()` passa a *no-op*. O docblock registra que ele acionava 16 seeders herdados com `DELETE FROM modules`/`group_module_permissions`/`user_company_access`, destruindo permissões e reintroduzindo herança. Provisionamento oficial passa a ser `gpros:provision-core` |
| A-6 | `backend/tests/Feature/DatabaseSeederNeutralizationTest.php` | `??` | 226 linhas; prova que `db:seed` e `migrate --seed` não escrevem nada e que `gpros:provision-core` permanece funcional e independente |

**Por que A e não B:** nenhum desses arquivos cria módulo, tela ou regra de negócio de produto; todos corrigem autorização/provisionamento do núcleo — exatamente a Decisão 1 da SPEC ("preservar infraestrutura e núcleo SaaS").

### 2.4 Categoria B — Desenvolvimento novo aprovado da Gráfica (M4.1) — 12 arquivos

| # | Caminho | Status | Objetivo |
|---|---|---|---|
| B-1 | `backend/app/Modules/Demands/Controllers/CommercialDemandController.php` | `??` | Controller REST (index/store/show/update/conclude/reopen) sob `auth:sanctum`, `company.context`, `password.changed` e `module.permission:demands.levantamento,<ação>` |
| B-2 | `backend/app/Modules/Demands/Models/CommercialDemand.php` | `??` | Modelo da demanda; `CONCLUSION_REQUIRED_FIELDS` inclui `client_id` (dependência viva — §4.1) |
| B-3 | `backend/app/Modules/Demands/Requests/StoreCommercialDemandRequest.php` | `??` | Validação de criação |
| B-4 | `backend/app/Modules/Demands/Requests/UpdateCommercialDemandRequest.php` | `??` | Validação de atualização parcial ("salvar aos poucos") |
| B-5 | `backend/app/Modules/Demands/Routes/api.php` | `??` | Rotas do módulo novo (único caller do controller, conforme CodeGraph) |
| B-6 | `backend/app/Modules/Demands/Services/CommercialDemandService.php` | `??` | Regra de negócio; contém `resolveClient()` (linha 246) e `orWhereHas('client')` (linha 91) → dependência do legado (§4.1) |
| B-7 | `backend/database/migrations-core/2026_10_12_162929_create_commercial_demands_table.php` | `??` | Migration na pasta correta (`migrations-core`), conforme regra do `AGENTS.md` |
| B-8 | `backend/tests/Feature/CommercialDemandsTest.php` | `??` | Cobertura funcional do módulo (única cobertura do controller/service, segundo o CodeGraph) |
| B-9 | `frontend/app/(main)/comercial/demandas/page.tsx` | `??` | Tela do grid/formulário M4.1 (usa `DataGrid`, conforme padrão obrigatório do `AGENTS.md`) |
| B-10 | `frontend/app/(main)/comercial/demandas/DemandasPage.module.css` | `??` | Estilos da tela |
| B-11 | `frontend/services/commercialDemandService.ts` | `??` | Client HTTP do módulo (1 caller: a tela) |
| B-12 | `frontend/components/layout/Sidebar.tsx` | `M` | +2 linhas: `ClipboardDocumentListIcon` e a chave `demands` no `iconMap`, para o item de menu do módulo novo; nenhuma outra chave alterada |

**Por que B:** é o único desenvolvimento novo aprovado a preservar (Decisão 2). Os 11 arquivos `??` existem **apenas no disco de trabalho** (sem lastro em commit). Eles **estão** dentro do `tar` da P0 (mtime 12/10–14/10, anterior às 12:48 de 16/10), mas continuam sem rede de segurança no Git — dependem da atualização de proteção de §5 (G-0) e do risco R-1 de §6.

### 2.5 Categoria C — Remoção de funcionalidades herdadas (Contratos, R2-D) — 13 arquivos

**C.1 — Exclusões rastreadas (existem em `HEAD`, reversible por `git restore`):**

| # | Caminho | Conteúdo removido |
|---|---|---|
| C-1 | `backend/app/Models/Contract.php` | 124 linhas — model do domínio Contratos |
| C-2 | `backend/app/Models/ContractService.php` | 63 linhas — itens do contrato |
| C-3 | `backend/app/Modules/Clients/Controllers/ClientContractController.php` | 72 linhas — endpoints de contrato por cliente |
| C-4 | `backend/app/Modules/Clients/Services/ClientContractService.php` | 269 linhas — serviço do domínio |
| C-5 | `frontend/app/(main)/comercial/contratos/page.tsx` | 7 linhas — placeholder sem funcionalidade (diretório `…/contratos/` também não existe mais) |
| C-6 | `frontend/services/clientContractService.ts` | 89 linhas — client HTTP do domínio |

**C.2 — Modificados cujo efeito é a remoção de Contratos:**

| # | Caminho | Delta | Efeito |
|---|---|---|---|
| C-7 | `backend/app/Modules/Clients/Routes/api.php` | −6/+1 | Remove import do `ClientContractController` e as 3 rotas `clients/{clientId}/contracts` e `client-contracts/{id}` |
| C-8 | `backend/app/Modules/Clients/Services/ProposalService.php` | −82 | Remove `use App\Models\Contract`, `use …ContractService`, `use …Role` e o método `syncContractFromProposal()` + auxiliares; as chamadas em `create()`/`update()` deixam de existir |
| C-9 | `backend/database/seeders/GroupTemplateSeeder.php` | −1/+1 | Template "Financeiro" deixa de conceder `viewOnly` de `contracts*` (mantém `clients*` — resíduo herdado, §4.2 D-7) |
| C-10 | `frontend/services/proposalService.ts` | −1/+1 | Comentário do campo `type` passa a registrar que o valor 2 (contrato) não existe mais |
| C-11 | `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx` | −458/+77 | Remove a aba "Contratos", estados, carga, cards de resumo e o service de contrato da tela legacy do cliente; **a tela em si é legado** (§3, arquivo C×E) |
| C-12 | `backend/database/migrations-core/2026_10_14_172439_remove_contracts_legacy_domain.php` | `??` 10.218 bytes | Migration `up()`: `dropIfExists('contract_services')` e `dropIfExists('contracts')`, **com guardas** `guardAgainstDataLoss()` (conta linhas e aborta) e `guardAgainstExternalDependencies()` (consulta FKs dependentes) antes de qualquer `drop`; `down()` restaura módulos/permissões e tabelas a partir do snapshot `storage/app/legacy-contracts-domain/metadata-snapshot.json` |
| C-13 | `backend/tests/Feature/ContractsLegacyRemovalTest.php` | `??` 322 linhas | Cobertura **inversa**: prova a ausência do domínio, da API, dos models, da persistência, do provisionamento, do menu e da superfície de UI; documenta o resíduo deliberado `ClientService::validateContractClosing()` (decisão D1 da R2-D) |

**Por que C:** o efeito exclusivo é extinguir o domínio herdado Contratos — a Decisão 4 da SPEC aplicada ao que já está em curso. **Nenhum** desses arquivos pode ser lido como aprovação do restante do legado (Decisão 5).

### 2.6 Categoria D — Documentação e relatórios (19 arquivos)

Todos `??`, todos em `docs/reports/`: `GRAF-AUD-01-inventario-heranca.md`, `GRAF-AUD-02-aderencia-modulos-grafica.md`, `GRAF-COR-CORE-P1-baseline.md`, `GRAF-COR-R1-relatorio-entrega.md`, `GRAF-COR-R2-relatorio-entrega.md`, `GRAF-COR-R2-C-inventario-remocao-legado-contratos.md`, `GRAF-COR-R2-D-relatorio-entrega.md`, `GRAF-COR-R3-A-diagnostico-autorizacao.md`, `GRAF-COR-R3-B-relatorio-entrega.md`, `GRAF-INF-DEF-01-relatorio-entrega.md`, `GRAF-INF-DEF-03-relatorio-entrega.md`, `GRAF-INF-P1-isolamento-testes.md`, `GRAF-INF-P2-A-backup-preservacao.md`, `GRAF-INF-P2-diagnostico-ambientes.md`, `GRAF-SAN-01-relatorio-entrega.md`, `GRAF-SAN-02A-relatorio-entrega.md`, `GRAF-SAN-P0-relatorio-entrega.md`, `GRAF-SAN-P0.1-relatorio-entrega.md`, `M4.1-relatorio-entrega.md`.

| Subgrupo | Qtd | Situação de proteção |
|---|---|---|
| Relatórios com mtime **≤ 12:26** (SAN-01, SAN-02A e os 15 anteriores) | 17 | **Dentro** do `tar` da P0 (12:48) |
| Relatórios com mtime **> 12:48** (P0 13:05, P0.1 14:02) | 2 | **Fora** do `tar` e da cópia — **GAP-1/GAP-2** (§0.2) |
| Este relatório (P0.2) | 1 | **Fora** de tudo até agora — **GAP-3** (é a 56ª entrada do `git status`, ver §2.2) |

**Categoria D não é ativo funcional:** são documentos de auditoria/entrega; não afetam build, runtime, banco ou testes. Seu versionamento é desejável por rastreabilidade, mas **não é pré-requisito** de nenhum grupo A/B/C — por isso pode ser tratado por último (a urgência aqui é apenas de **proteção**, não de integração).

### 2.7 Categoria E — Código funcional legado ainda presente (2 arquivos)

| # | Caminho | Status | Situação |
|---|---|---|---|
| E-1 | `backend/app/Modules/Clients/Services/ClientService.php` | `M` (+18) | Módulo **herdado**. A alteração adiciona `clientsColumnCache` + o método privado `clientsTableHasColumn()` com `Schema::hasColumn()`. Motivo registrado no teste E-2: o método **não existia** e era chamado por `sanitizeClientPayload()`, causando **HTTP 500** no `POST /api/v1/clients`, o que impedia o vínculo do cliente novo à demanda |
| E-2 | `backend/tests/Feature/ClientCreationTest.php` | `??` (140 linhas) | Teste do endpoint **legado** `POST /api/v1/clients`, no fluxo usado pelo formulário **da demanda** M4.1 (criação inline de cliente) |

**Regra aplicada:** por serem código do módulo herdado `Clients` — que a Decisão 4 manda remover integralmente —, **não são classificados como B** (desenvolvimento novo aprovado) mesmo sendo necessários ao funcionamento atual da M4.1. São **legado funcional** (E) que **sustenta estado transitório** — exatamente a hipótese que a SPEC proíbe de promover a "aprovável": *"Não incluir código legado funcional em um grupo aprovável apenas por ser dependência temporária"* → ver §3 (conflitos MX-4/MX-5) e §5 (grupo **G-8 não autorizável**).

### 2.8 Categoria F — Mistos e indeterminados (3 arquivos)

`backend/database/seeders/CoreModuleSeeder.php` (B+C), `backend/tests/Feature/CoreSaasBootstrapTest.php` (B+C), `backend/tests/Unit/CoreContractStructureTest.php` (B+C). O hunk **não é divisível** por `git add -p`: a linha `'slug' => 'contracts'` e a linha `'slug' => 'demands'` pertencem ao **mesmo** bloco alterado. Detalhamento em §3.

### 2.9 Ignorados relevantes (não versionáveis, mas com valor de recuperação)

| Item ignorado | Relevância para esta SPEC |
|---|---|
| `backend/storage/app/legacy-contracts-domain/metadata-snapshot.json` | **Ativo de rollback** da migration C-12. Existe no disco, é ignorado pelo Git e **está presente no `tar` da P0 com hash idêntico** (§1.3). Não pode ser versionado (regra de `storage`); sua proteção depende do `tar` |
| `backend/storage/logs/laravel.log`, views compiladas, `bootstrap/cache/*.php`, `.phpunit.result.cache` | Artefatos de runtime, regeneráveis; corretamente fora do versionamento |
| `frontend/.next/`, `frontend/node_modules/`, `backend/vendor/` | Build/dependências, recomponíveis por `npm install` / `composer install` |
| `.env` reais | **Não existem no disco**; nenhum segredo pendente de versionamento (e nenhum deve ser versionado) |

---

## 3. Arquivos mistos ou conflitantes

| # | Caminho | Categorias | Evidência (verificada no diff) | Tratamento proposto |
|---|---|---|---|---|
| MX-1 | `backend/database/seeders/CoreModuleSeeder.php` | **B + C** | O **mesmo** bloco substitui a entrada `'slug' => 'contracts'` (rota `/comercial/contratos`, ordem 3) por `'slug' => 'demands'` (rota `/comercial/demandas`, ordem 2) e troca o mapa de funcionalidades `'contracts' => [...]` por `'demands' => [...]`; o docblock cita **as duas** SPECs (M4.1 e R2-D). `git add -p` **não** separa (mesmo hunk) | Isolar em **commit próprio de arquivos mistos (G-6)**, executado **depois** de G-3 (M4.1) e G-4 (remoção de Contratos), evitando estado intermediário em que o menu aponte para tela inexistente |
| MX-2 | `backend/tests/Feature/CoreSaasBootstrapTest.php` | **B + C** | Remove 3 asserções de `contracts`/`/comercial/contratos` e acrescenta `assertNotContains('contracts')` + `assertNull(Module where slug like 'contracts%')` **e** `assertSame(['clients','demands'], menuChildSlugs(...,'comercial'))` + `assertContains('/comercial/demandas')`; também adiciona helpers `menuRoutes()`/`menuChildSlugs()` | Isolar em **G-6** (mesmo commit dos mistos) |
| MX-3 | `backend/tests/Unit/CoreContractStructureTest.php` | **B + C** | Renomeia o teste para *"contracts module is fully removed from the core seeder"*, acrescenta asserções de **ausência** de `contracts`, `contracts.cadastro`, `contracts.servicos`, `contracts.aditivos`, `/comercial/contratos` **e** `assertStringContainsString("'slug' => 'demands'")`; acrescenta `assertFileDoesNotExist` para os 6 artefatos removidos e para o diretório `frontend/app/(main)/comercial/contratos` | Isolar em **G-6** |
| MX-4 | `backend/app/Modules/Clients/Services/ClientService.php` | **E (efeito) + A (natureza do defeito)** | A correção trata defeito de qualidade (método privado inexistente → HTTP 500), mas o arquivo pertence ao módulo herdado condenado à remoção pela Decisão 4 | **Não autorizável isoladamente.** Depende de decisão de negócio (PN-1/PN-8, §7). Grupo **G-8**, marcado como **não aprovável** enquanto a origem substituta do cliente não for decidida |
| MX-5 | `backend/tests/Feature/ClientCreationTest.php` | **E + B (consumo)** | Testa `POST /api/v1/clients` (endpoint **legado**) porque o formulário **da demanda** cria cliente inline (`demandas/page.tsx:447` → `clientService.create`), e o SAN-02A confirma que os 5 pontos F1–F5 seguem vivos | Mesmo destino de MX-4 (G-8 / PN-1) |
| MX-6 | `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx` | **C + E** | O delta é **exclusivamente remoção** de Contratos (−458/+77: aba, estados, carga, cards, service), mas a tela inteira é herdada (Clientes) | Incluir em **G-4** (C) com nota explícita; **não** usar como evidência de aprovação da tela |
| MX-7 | `backend/database/migrations-core/2026_10_14_172439_remove_contracts_legacy_domain.php` + `backend/tests/Feature/ContractsLegacyRemovalTest.php` | **C + A (estado de banco)** | A migration **já foi aplicada** no banco de desenvolvimento (60 migrations, §4.3) → existe **estado de banco sem lastro em commit**; `down()` depende do snapshot ignorado | Grupo **G-5** separado de G-4, por alterar estado de banco e por ter `down()` dependente do snapshot |
| MX-8 | `backend/database/seeders/GroupTemplateSeeder.php` | **C + resíduo herdado** | Remove `contracts*` do `viewOnly` do template "Financeiro", mas **mantém** `clients*` — herança do módulo condenado (divergência DV-8 do SAN-02A) | Incluir em **G-4**; a permanência de `clients*` é **resíduo declarado** do escopo futuro de remoção de Clientes, não deste plano |

**Garantia de método:** nenhum arquivo misto ficou "escondido" em grupo de propósito único. Os três mistos B+C vão para um commit explicitamente rotulado (**G-6**); os dois mistos E (A/B secundários) ficam **retidos** em **G-8**. Nenhum arquivo legado funcional foi colocado em grupo marcado como aprovado.

---

## 4. Dependências e bloqueios

### 4.1 Dependência estrutural crítica: M4.1 (B) → módulo legado Clientes (E)

Este é **o** achado que impede tratar o conjunto como "M4.1 autônoma". A M4.1 foi construída **em cima** do módulo herdado `Clients`, que a Decisão 4 manda remover:

| Ponto | Artefato | Dependência do legado | Evidência |
|---|---|---|---|
| F-1 | `CommercialDemand::CONCLUSION_REQUIRED_FIELDS` (B-2) | inclui `client_id` → exige registro em `clients` para **concluir** uma demanda | CodeGraph + leitura do model |
| F-2 | `CommercialDemandService::resolveClient()` / `orWhereHas('client')` (B-6, linhas 246 e 91) | consulta a relação `client` do model legado `Client` | CodeGraph (relação apontada como dependente) |
| F-3 | `frontend/app/(main)/comercial/demandas/page.tsx:447` (B-9) | criação **inline de cliente** via `clientService.create` → `POST /api/v1/clients` | leitura da tela + SAN-02A (F1–F5 vivos) |
| F-4 | `ClientService::validateContractClosing()` (E-1, resíduo declarado) | permanece no código por decisão D1 da R2-D | `ContractsLegacyRemovalTest` documenta o resíduo |
| F-5 | `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx` (MX-6) | tela de Clientes **continua** sendo rota viva do produto | `git status` mantém o arquivo modificado, não deletado |

**Consequência direta:** a remoção do módulo `Clients` **quebra a conclusão de demandas** (F-1/F-2) e **quebra o cadastro de cliente inline** (F-3). Portanto:

1. **M4.1 não é "desenvolvimento novo aprovado" autocontido** — ela tem dependência funcional declarada com legado condenado.
2. Não se pode, hoje, nem (a) remover `Clients` sem antes resolver a origem do cliente na M4.1, nem (b) declarar o legado "aprovado" só por ser dependência da M4.1 (proibido pela SPEC).
3. Isso **não invalida** os grupos A/C (núcleo e remoção de Contratos), mas **condiciona** o destino final de E (MX-4/MX-5) a uma decisão de negócio — PN-1 (§7).
4. Efeito colateral de risco: o teste `ClientCreationTest` (MX-5) **blinda** um endpoint legado; deixar a suíte verde com ele ativo cria a falsa impressão de que o legado está homologado.

### 4.2 Dependências entre artefatos (o que quebra se a ordem for errada)

| # | Dependência | Efeito se violada |
|---|---|---|
| D-1 | `ContractsLegacyRemovalTest` (C-13) afirma **ausência** de `Contract`/`ContractService` | Executado antes de G-4 em ambiente restaurado do `HEAD`, falha — o teste cobre arquivos deletados **só no working tree** |
| D-2 | `CoreContractStructureTest` (MX-3) faz `assertFileDoesNotExist` dos 6 artefatos de C.1 e do diretório `contratos/` | Mesma condição de D-1: só passa com as exclusões efetivadas |
| D-3 | `CoreSaasBootstrapTest` (MX-2) afirma `['clients','demands']` e `/comercial/demandas` | Exige **os dois** efeitos simultâneos (demanda **presente** + contrato **ausente**) → coerente apenas no ponto de junção (G-6) |
| D-4 | Migration `remove_contracts_legacy_domain` (C-12) referencia o snapshot `storage/app/legacy-contracts-domain/metadata-snapshot.json` | Entrada `??` mas **já aplicada** no banco (§4.3); `down()` **quebra** se o `tar` for perdido (snapshot é ignorado pelo Git) |
| D-5 | `GroupTemplateSeeder` (MX-8) removendo `contracts*` mas mantendo `clients*` | Provisiona perfis apontando para módulo **presente mas condenado** — estado transitório declarado, não definitivo |
| D-6 | `Sidebar.tsx` (B-12) ganha a chave `demands` | Commitado antes do `CoreModuleSeeder` (G-6), o item de menu existe no frontend sem módulo/permissão no banco |
| D-7 | `ClientService` (E-1) + `ClientCreationTest` (E-2) | Sem eles, `POST /api/v1/clients` retorna **500** → F-3 (criação inline na demanda) fica inoperante |
| D-8 | `EnsureCompanyAdmin` (A-1) ↔ `bootstrap/app.php` (A-2) ↔ `Company/Routes/api.php` (A-3) ↔ `CompanyServiceAuthorizationTest` (A-4) | Trio/quarto indivisível: commit parcial cria alias sem rotas, rotas com classe ausente ou middleware sem teste |
| D-9 | `DatabaseSeeder` neutralizado (A-5) ↔ `DatabaseSeederNeutralizationTest` (A-6) | Idem: neutralizar sem teste deixa a neutralização sem prova; o teste sem a neutralização falha |

### 4.3 Estado de banco ≠ estado do repositório (bloqueio operacional)

**Verificação ao vivo (somente leitura, feita nesta SPEC).** O banco oficial `gpros_grafica_dev` roda no container `gpros_grafica_dev_mysql` (**Up há 7h, healthy**) e foi consultado via `docker exec … mysql -N -B -e "SELECT …"` (nenhum `INSERT/UPDATE/DELETE/DDL`):

| Consulta (leitura) | Resultado | Comparação com o baseline da P0.1 |
|---|---|---|
| `COUNT(*) information_schema.tables WHERE table_schema='gpros_grafica_dev'` | **32** | **32** → idêntico (§1.4 da P0.1) |
| `COUNT(*) FROM gpros_grafica_dev.migrations` | **60** | **60** → idêntico |
| `MAX(batch) FROM gpros_grafica_dev.migrations` | **4** | **4** → idêntico |
| `table_name IN ('commercial_demands','contracts','contract_services')` | **`commercial_demands`** (só) | `contracts`/`contract_services` **ausentes** |

**Leitura dos dados:** o banco oficial **não mudou** desde o baseline das 12:48 (32/60/batch 4 conferem exatamente) e está **à frente do Git**: a tabela `commercial_demands` existe e as tabelas do domínio Contratos **já não existem**, enquanto as duas migrations correspondentes (`2026_10_12_162929_create_commercial_demands_table`, `2026_10_14_172439_remove_contracts_legacy_domain`) continuam como `??` — **nunca commitadas**. Consequências:

- **O banco está à frente do repositório.** Reverter o working tree para `HEAD` (`git restore .`) deixa o **código antigo** contra um **banco novo** (`commercial_demands` presente; `contracts`/`contract_services` ausentes) → o `HEAD` passa a rodar com schema que não conhece.
- A migration de remoção **não é reversível pelo Git**, porque seu `down()` depende de arquivo **ignorado** (D-4).
- O único caminho de recuperação "completo" (código + banco) é o `tar`/cópia da P0, cuja integridade foi verificada (§1.3), somado ao dump MySQL da P0.1 (`gpros_grafica_dev_20261016_124046.sql`, 76.154 B, SHA-256 conferido). Motivo adicional para **não** haver operação Git destrutiva antes de nova proteção — permanece a limitação já registrada na P0/P0.1 (backup de arquivos, não de banco).

**Achado de ambiente (relevante para a fase de execução):** `backend/.env` **não existe** no disco (só `.env.example`, com `DB_CONNECTION=sqlite`) e `backend/database/database.sqlite` também não existe; `config/database.php` cai em `env('DB_CONNECTION','sqlite')`. Por isso, **`php artisan` no host falha** ao tocar o banco:

```
Illuminate\Database\QueryException
Database file at path [.../backend/database/database.sqlite] does not exist.
(Connection: sqlite, SQL: select exists (select 1 from sqlite_master where name = 'migrations' …))
```

O aplicativo roda em Docker (`gpros_grafica_dev_backend`, `_nginx`, `_frontend`, `_worker`, `_scheduler`, `_redis`, `_mysql`). **Implicação prática para §5:** qualquer validação de banco/teste deve ser executada **dentro do ambiente Docker**, nunca por `php artisan` direto no host — caso contrário o resultado é um falso negativo de ambiente. O `phpunit.xml` está com `DB_CONNECTION=sqlite` / `DB_DATABASE=:memory:` **comentados** (linhas 25–26), o que faz os testes dependerem da configuração de ambiente em vigor.

### 4.4 Grafo de ordem obrigatório

```
G-0 (nova proteção: cobrir artefatos de 16/10 após 12:48)  ──►  pré-requisito de TODOS os grupos
   │
   ├─ G-1 / G-2  núcleo SaaS (A) ............ independente; sem pré-requisito de código
   ├─ G-4        remoção de Contratos (C.2) . independente
   │        └─ G-5  migration + teste de remoção (C-12/C-13)  ... requer G-4 (D-1/D-2)
   ├─ G-3        M4.1 (B) ................... independente, mas DEPENDE funcionalmente de E (F-1..F-3)
   ├─ G-6        mistos B+C (MX-1..MX-3) ..... requer G-3 **e** G-4  (D-3)
   ├─ G-7        documentação (D) ............ requer G-0  →  **BLOQUEADO** (BL-1)
   └─ G-8        E / legado funcional ........ **NÃO AUTORIZÁVEL** até PN-1 (BL-2)
```

Regra de leitura: nada abaixo de G-0 pode ser autorizado antes de G-0; G-5 só faz sentido depois de G-4; G-6 é o ponto de junção obrigatório dos dois efeitos.

### 4.5 Bloqueios formais

| # | Bloqueio | O que impede | Como é removido |
|---|---|---|---|
| **BL-1** | **GAP-1/GAP-2/GAP-3** — artefatos posteriores a 12:48 sem proteção (§0.2) | Autorizar **qualquer** grupo (inclusive o G-7 de documentação) e autorizar a fase de execução | Execução de **nova proteção read-only** cobrindo os artefatos de 16/10 após 12:48 (**incluindo este relatório**) |
| **BL-2** | Ausência de decisão sobre o módulo herdado `Clients` (§4.1) | Autorizar **G-8** (E-1/E-2) e planejar a remoção futura de Clientes | Decisão **PN-1/PN-2** (§7) |
| **BL-3** | Banco à frente do Git (§4.3: `commercial_demands` presente, `contracts*` ausente, 60 migrations) | Qualquer "reset" de working tree como estratégia de rollback | Nova proteção que inclua o banco **ou** confirmação de que o banco de desenvolvimento é descartável e reprovisionável |
| **BL-4** | `down()` da migration C-12 depende de artefato **ignorado** (D-4) | Reversão segura da migration após o commit | Declarar que o rollback da migration **depende do `tar` da P0**; versionar snapshot sanitizado fica fora do escopo read-only desta SPEC |
| **BL-5** | Execução da suíte completa **não** é requisito desta SPEC (read-only) | Afirmar "tudo verde" nos grupos propostos | Rodar as suítes por grupo na fase de execução (§5, "testes exigidos"), **dentro do Docker** (§4.3) |
| **BL-6** | Gates de qualidade da SAN-01 §6 (Fase 6) **nunca** rodados de forma consolidada sobre este working tree: suíte completa `php artisan test`, `npm run build`/`npm run lint` no frontend e `php artisan gpros:provision-core` em banco limpo | Tratar os grupos como "prontos para merge" | Rodar os três gates correspondentes ao grupo antes do commit |
| **BL-7** | `php artisan` no host quebra (sem `.env`, fallback sqlite inexistente) | Validação de banco/testes fora do container | Executar tudo via o ambiente Docker (§4.3) |
| **BL-8** | **Ambiente de dev aponta para o banco OFICIAL e 16 arquivos de teste usam `RefreshDatabase`.** `docker exec gpros_grafica_dev_backend printenv` devolve `DB_CONNECTION=mysql`, `DB_HOST=mysql`, `DB_DATABASE=gpros_grafica_dev`; `phpunit.xml` tem `DB_CONNECTION=sqlite`/`DB_DATABASE=:memory:` **comentados**. Um `php artisan test` no container de desenvolvimento rodaria `RefreshDatabase` **contra `gpros_grafica_dev`** | **Autorizar qualquer execução de teste** (risco de destruição do banco oficial de desenvolvimento) | Rodar **somente** pelo ambiente isolado da GRAF-INF-P1 (`infrastructure/tests/run-suites.sh`, projeto `gpros-grafica-tests`, schema `gpros_grafica_tests`). O container `gpros_grafica_tests_mysql` **não está em execução** agora (`docker ps` confirma) → subir com `run-suites.sh infra` antes de qualquer suíte |

---

## 5. Plano de grupos de commit proposto

### 5.0 Regras gerais do plano

1. **Esta SPEC não executa nada**: nenhum `git add/commit/push/stash/restore/checkout/reset`, nenhum arquivo do produto alterado. O plano é **proposta para autorização**.
2. **Autorização por grupo, explícita.** A autorização de um grupo não autoriza os demais. Sugestão: autorizar **um grupo por vez**, validando gates entre eles.
3. **G-0 é pré-requisito de tudo** (BL-1). Enquanto G-0 não for executado, nenhum grupo abaixo pode ser commitado.
4. **Testes e migrations só pelo ambiente isolado** (`infrastructure/tests/run-suites.sh`, schema `gpros_grafica_tests`), **nunca** por `php artisan test` no container de desenvolvimento (BL-8). O container de testes **não está rodando** → `run-suites.sh infra` antes; `run-suites.sh` (modo `all`) para o fluxo completo; `run-suites.sh suites` para apenas as suítes.
5. **Um grupo = um commit**, com `git add` de **caminhos explícitos**. **Proibido `git add .` / `git add -A`** — ambos arrastariam o G-8 (legado funcional) e os documentos posteriores às 12:48.
6. **Mensagens no padrão já usado no repositório** (`tipo(escopo): descrição` em português; exemplos existentes: `infra(grafica): …`, `feat(nucleo-saas): …`).
7. **Falha em gate = abortar o restante.** Se um grupo falhar build/lint/suíte/teste específico, os grupos seguintes não devem ser commitados até correção — o objetivo é nunca empilhar estado quebrado.
8. **Push é autorização separada (PN-3).** O remoto `origin/main` está em `f2af7b1`; `main` local já está **+2 commits** (`06ed875`, `49f17ee`). Enviar os grupos ao remoto é decisão posterior e distinta — a SPEC atual **não** a cobre.
9. **Ordem recomendada:** G-0 → G-1 → G-2 → G-3 → G-4 → G-5 → G-6 → (decisão PN-1) → G-8 → G-7.

### 5.1 G-0 — Proteção (não é commit; é pré-requisito)

| Campo | Conteúdo |
|---|---|
| **Objetivo** | Fechar GAP-1/GAP-2/GAP-3: garantir cópia fora do repositório (e, idealmente, fora do disco) para **todos** os artefatos com mtime posterior a 16/10 12:48 — os relatórios `GRAF-SAN-P0`, `GRAF-SAN-P0.1`, este `GRAF-SAN-P0.2` — e revalidar o `tar` da P0 por extração (o método que já detectou a falha F-1 da P0) |
| **Natureza** | **Somente leitura sobre o repositório**; escrita apenas fora dele. Não cria commit |
| **Arquivos** | nenhum do produto |
| **Dependências** | nenhuma |
| **Risco** | Nenhum risco para o produto; risco de **não fazer** é perder os 3 relatórios de auditoria que documentam todo o estado atual |
| **Teste exigido** | Extração do novo backup + `git status` comparado ao baseline (mesmo método da P0 §V-3); `sha256` dos artefatos incluídos |
| **Condição de autorização** | Autorização do responsável por proteção de dados (mesma natureza das SPECs P0/P0.1) |
| **Bloqueia** | **Todos** os grupos abaixo (BL-1) |

### 5.2 G-1 — Núcleo SaaS: autorização administrativa dos serviços da empresa (A-1..A-4)

| Campo | Conteúdo |
|---|---|
| **Objetivo** | Fechar a exposição relatada na GRAF-COR-R3-A: `GET /services` e `PUT /services/{id}` passam a exigir vínculo **ATIVO** com papel administrativo da empresa, lido do banco a cada requisição, sem bypass de `superadmin` |
| **Arquivos (4)** | `backend/app/Http/Middleware/EnsureCompanyAdmin.php` (`??`), `backend/bootstrap/app.php` (`M`), `backend/app/Modules/Company/Routes/api.php` (`M`), `backend/tests/Feature/CompanyServiceAuthorizationTest.php` (`??`) |
| **Categoria** | **A** — infraestrutura/núcleo SaaS |
| **Dependências** | G-0. Nenhuma dependência de M4.1 ou de legado (D-8 exige os 4 juntos) |
| **Risco de regressão** | Rotas de serviço da empresa passam a **negar** usuários sem papel administrativo — pode quebrar telas administrativas usadas por perfis não-admin. Mitigação: o teste A-4 cobre os casos de aceitação e negação com login real |
| **Teste exigido** | `infrastructure/tests/run-suites.sh infra` e depois suíte com filtro em `CompanyServiceAuthorizationTest`; também `CompanyServiceControllerTest` (regressão do mesmo controller) |
| **Condição de autorização** | Aprovação do responsável de núcleo/autorização + gates verdes (BL-6) |
| **Mensagem sugerida** | `fix(nucleo-saas): exige vinculo administrativo ativo nos servicos da empresa` |

### 5.3 G-2 — Núcleo SaaS: neutralização do `DatabaseSeeder` (A-5, A-6)

| Campo | Conteúdo |
|---|---|
| **Objetivo** | Fechar a SPEC GRAF-COR-R1: `DatabaseSeeder::run()` passa a *no-op*, impedindo que `db:seed`/`migrate --seed` destruam `modules`, `group_module_permissions` e `user_company_access` e reintroduzam herança. O provisionamento oficial permanece `gpros:provision-core` |
| **Arquivos (2)** | `backend/database/seeders/DatabaseSeeder.php` (`M`), `backend/tests/Feature/DatabaseSeederNeutralizationTest.php` (`??`) |
| **Categoria** | **A** |
| **Dependências** | G-0. Independente de G-1 (compose-se bem em ordem livre, mas a ordem sugerida é G-1 → G-2). D-9 exige os 2 juntos |
| **Risco de regressão** | Ambientes que **dependiam** do `db:seed` popular dados deixam de receber dados → mitigação: o próprio teste A-6 prova que `gpros:provision-core` continua funcional; qualquer rotina de setup que use `db:seed` precisa migrar para o provisionador (verificar scripts de infra em `infrastructure/`) |
| **Teste exigido** | Suíte filtrada `DatabaseSeederNeutralizationTest` + `CoreSaasBootstrapTest`; `php artisan gpros:provision-core` **em banco limpo do ambiente isolado** (SAN-01 §6.3) |
| **Condição de autorização** | Aprovação do responsável de núcleo + gates verdes |
| **Mensagem sugerida** | `fix(nucleo-saas): neutraliza DatabaseSeeder e mantem provision-core como fonte unica` |

### 5.4 G-3 — M4.1: módulo Demandas Comerciais (B-1..B-12)

| Campo | Conteúdo |
|---|---|
| **Objetivo** | Preservar o único desenvolvimento novo aprovado da Gráfica (Decisão 2): módulo `Demands` completo (controller, model, requests, rotas, service, migration, teste) + tela `comercial/demandas` + service HTTP + item de menu (`Sidebar.tsx`) |
| **Arquivos (12)** | `backend/app/Modules/Demands/**` (6: Controller, Model, 2 Requests, Routes, Service), `backend/database/migrations-core/2026_10_12_162929_create_commercial_demands_table.php`, `backend/tests/Feature/CommercialDemandsTest.php`, `frontend/app/(main)/comercial/demandas/page.tsx`, `…/demandas/DemandasPage.module.css`, `frontend/services/commercialDemandService.ts`, `frontend/components/layout/Sidebar.tsx` |
| **Categoria** | **B** (com ressalva declarada: depende do legado `Clients` — §4.1) |
| **Dependências** | G-0. **Dependência funcional aberta de E** (F-1/F-2/F-3): commitar a M4.1 **não** torna a funcionalidade operacional de ponta a ponta se o cadastro de cliente inline continuar quebrado (D-7) → ver G-8/PN-1 |
| **Risco de regressão** | (a) `Sidebar.tsx` é arquivo de núcleo: o diff é de 2 linhas, mas qualquer mudança nele afeta o menu de **todos** os módulos → mitigação: revisar o diff completo antes de commitar (D-6); (b) a migration B-7 **já está aplicada** no banco de desenvolvimento (§4.3) — o commit alinha repo e banco, mas não altera o banco |
| **Teste exigido** | Suíte filtrada `CommercialDemandsTest` (no ambiente isolado, com migrations aplicadas pelo runner) + `npm run build` e `npm run lint` no frontend (imports órfãos e tipagem da tela nova) |
| **Condição de autorização** | Aprovação do responsável do produto Gráfica (M4.1) + gates verdes + **aceite explícito da ressalva** de que a M4.1 depende do legado `Clients` até PN-1 |
| **Mensagem sugerida** | `feat(grafica): adiciona modulo de demandas comerciais (M4.1)` |

### 5.5 G-4 — Remoção de funcionalidades herdadas: domínio Contratos (C-1..C-11)

| Campo | Conteúdo |
|---|---|
| **Objetivo** | Efetivar o R2-D no código: eliminar o domínio Contratos (models, controller, service, rotas, tela frontend, service HTTP) e retirar as amarrações em Propostas, grupos e tela legacy de Clientes |
| **Arquivos (11)** | **Exclusões (6):** `backend/app/Models/Contract.php`, `backend/app/Models/ContractService.php`, `backend/app/Modules/Clients/Controllers/ClientContractController.php`, `backend/app/Modules/Clients/Services/ClientContractService.php`, `frontend/app/(main)/comercial/contratos/page.tsx`, `frontend/services/clientContractService.ts`. **Modificados (5):** `backend/app/Modules/Clients/Routes/api.php`, `backend/app/Modules/Clients/Services/ProposalService.php`, `backend/database/seeders/GroupTemplateSeeder.php`, `frontend/services/proposalService.ts`, `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx` |
| **Categoria** | **C** (MX-6 e MX-8 mistos, com nota) |
| **Dependências** | G-0. **Não** depende de G-3, mas deve preceder G-6 (D-3). **Precede** G-5 (D-1/D-2: os testes de remoção só passam com as exclusões efetivadas) |
| **Risco de regressão** | (a) `ProposalService` perde `syncContractFromProposal()` — qualquer consumidor não mapeado de contrato via proposta passa a erro → mitigação: o CodeGraph aponta o service como removido e o teste de remoção cobre ausência de referências; (b) `GroupTemplateSeeder` deixa perfis sem `contracts*` — esperado, mas afeta provisionamento novo; (c) MX-6 é a tela legacy de Clientes: o delta é **somente remoção** |
| **Teste exigido** | Suíte filtrada `ContractsLegacyRemovalTest` **após** G-5 (ou no mesmo ciclo de validação), `CoreContractStructureTest` (após G-6) e `npm run build`/`npm run lint` (o build quebra se sobrar import de `clientContractService`) |
| **Condição de autorização** | Aprovação do responsável de arquitetura/core (R2-D) + gates verdes |
| **Mensagem sugerida** | `refactor(grafica): remove dominio legado de contratos do nucleo e do frontend` |

### 5.6 G-5 — Migration + teste da remoção do domínio Contratos (C-12, C-13)

| Campo | Conteúdo |
|---|---|
| **Objetivo** | Versionar a migration `2026_10_14_172439_remove_contracts_legacy_domain` (que **já foi aplicada** no banco oficial — §4.3) e sua cobertura de ausência, fechando o desalinhamento repo↔banco |
| **Arquivos (2)** | `backend/database/migrations-core/2026_10_14_172439_remove_contracts_legacy_domain.php` (`??`, 10.218 B), `backend/tests/Feature/ContractsLegacyRemovalTest.php` (`??`, 322 linhas) |
| **Categoria** | **C + A** (altera estado de banco — MX-7) |
| **Dependências** | G-0 **e** G-4 (D-1/D-2). Sem G-4, o teste de ausência falha em ambiente restaurado do `HEAD` |
| **Risco de regressão** | (a) `down()` depende do snapshot **ignorado** em `storage/app/legacy-contracts-domain/metadata-snapshot.json` (D-4/BL-4) → **por isso** G-5 é separado: se algo der errado, é revertível por `git revert` sem tocar o código da aplicação; (b) as guardas `guardAgainstDataLoss()`/`guardAgainstExternalDependencies()` abortam se houver dados/FKs — em ambiente com dados isso é proteção, não falha; (c) reexecutar em ambiente **já migrado** é no-op (`dropIfExists`) |
| **Teste exigido** | `ContractsLegacyRemovalTest` (suíte filtrada) **e** verificação de idempotência do `migrate` incremental, tudo no ambiente isolado; conferir `migrations` = 60 no schema de teste após provisionamento |
| **Condição de autorização** | Aprovação explícita de quem responde por banco/migrations + **aceite formal de BL-4** (rollback da migration depende do `tar` da P0) |
| **Mensagem sugerida** | `chore(nucleo-saas): versiona migration de remocao do dominio legado de contratos` |

### 5.7 G-6 — Arquivos mistos B+C (MX-1, MX-2, MX-3)

| Campo | Conteúdo |
|---|---|
| **Objetivo** | Versionar, em **um commit explicitamente rotulado**, os 3 arquivos que misturam o nascimento de `demands` com o fim de `contracts` no mesmo hunk, evitando estado intermediário incoerente de menu/provisionamento |
| **Arquivos (3)** | `backend/database/seeders/CoreModuleSeeder.php` (`M`), `backend/tests/Feature/CoreSaasBootstrapTest.php` (`M`), `backend/tests/Unit/CoreContractStructureTest.php` (`M`) |
| **Categoria** | **F** (misto) — declarado como tal na própria mensagem |
| **Dependências** | **Requer G-3 e G-4** (D-3): as asserções exigem simultaneamente `/comercial/demandas` presente e `/comercial/contratos` ausente |
| **Risco de regressão** | É o commit de **maior risco de consistência**: se commitado sozinho ou fora de ordem, o seeder aponta o menu para tela que pode não existir no commit, ou declara ausência de contrato com o módulo ainda provido. Mitigação: commitar **somente** após G-3 e G-4 verificados, e rodar os dois testes + `gpros:provision-core` em banco limpo |
| **Teste exigido** | `CoreSaasBootstrapTest`, `CoreContractStructureTest` (suíte filtrada, ambiente isolado) + `gpros:provision-core` em banco limpo com conferência do menu (`clients`, `demands` sob `comercial`) |
| **Condição de autorização** | Aprovação de núcleo **e** de arquitetura (é o ponto de junção) + G-3/G-4 já commitados |
| **Mensagem sugerida** | `chore(nucleo-saas): substitui modulo contracts por demands no provisionamento (grupo misto B+C)` |

### 5.8 G-7 — Documentação e relatórios (D — 19 arquivos) — **BLOQUEADO**

| Campo | Conteúdo |
|---|---|
| **Objetivo** | Versionar os 19 relatórios `docs/reports/*.md` para rastreabilidade das SPECs (auditoria, remoções, núcleo, backups) |
| **Arquivos (19)** | os relatórios listados em §2.6 (o 20º, este P0.2, entra depois) |
| **Categoria** | **D** |
| **Dependências** | **G-0** — os relatórios `GRAF-SAN-P0` e `GRAF-SAN-P0.1` estão **fora** do `tar` da P0 (GAP-1/GAP-2) |
| **Status** | **BLOQUEADO (BL-1).** Só passa a ser autorizável **depois** que a nova proteção cobrir os artefatos posteriores às 12:48. Commitá-lo antes seria versionar documentos cuja cópia de segurança não existe — invertendo o princípio de proteção que originou o STOP da P0.2 |
| **Risco de regressão** | Nenhum risco funcional (não afeta build/runtime/banco). Risco de processo: versionar relatório sem backup prévio torna o Git a **única** cópia |
| **Teste exigido** | Nenhum gate de código; exigir apenas a conferência de que **nenhum** arquivo de código entrou no `git add` |
| **Condição de autorização** | G-0 concluído **com evidência de cobertura dos GAP-1/2/3** + aprovação da governança de documentação |
| **Mensagem sugerida** | `docs(grafica): consolida relatorios de auditoria e saneamento (SAN/COR/INF/M4.1)` |

### 5.9 G-8 — Legado funcional que sustenta estado transitório (E) — **NÃO AUTORIZÁVEL**

| Campo | Conteúdo |
|---|---|
| **Objetivo** | **Nenhum.** O grupo existe para **explicitar o que NÃO deve ser commitado** nesta fase |
| **Arquivos (2)** | `backend/app/Modules/Clients/Services/ClientService.php` (`M`, MX-4), `backend/tests/Feature/ClientCreationTest.php` (`??`, MX-5) |
| **Categoria** | **E** (E-1: efeito E + natureza A; E-2: E + consumo B) |
| **Por que NÃO autorizar agora** | (a) é código do módulo herdado `Clients`, condenado à remoção pela Decisão 4; (b) commitá-lo cria lastro que confunde "correção de defeito" com "manutenção de legado" — vedado explicitamente pela SPEC; (c) a decisão de negócio sobre a origem do cliente nas Demandas ainda não existe (SAN-01 §7 B2/B3/B7; PN-1) |
| **Dependências** | **PN-1** (§7) — decisão sobre a origem de dados do cliente da M4.1 |
| **Risco de manter fora do Git** | Interino: `POST /api/v1/clients` permanece com **HTTP 500** no fluxo de criação inline de cliente da demanda (D-7) → a M4.1 fica parcialmente inoperante. Mitigação: o arquivo **está** no `tar` da P0 (mtime 14/10) e no working tree; nada se perde ao não commitá-lo agora |
| **Teste exigido** | Se um dia autorizado: `ClientCreationTest` + `CommercialDemandsTest` no ambiente isolado |
| **Condição de autorização** | **Decisão PN-1/PN-2** + definição de onde o cliente das Demandas passa a ser criado (dentro de `Clients` ou em nova estrutura aprovada) |
| **Mensagem sugerida** | — (não emitir commit enquanto PN-1 estiver aberta) |

### 5.10 Quadro consolidado dos grupos

| Grupo | Categoria | Arquivos | Autorizável agora? | Bloqueio | Ordem |
|---|---|---|---|---|---|
| **G-0** Proteção | — (read-only) | 0 (ações fora do repo) | **Sim** (é a condição dos demais) | — | 1º |
| **G-1** Núcleo: `company.admin` | A | 4 | Sim, após G-0 | BL-1, BL-6 | 2º |
| **G-2** Núcleo: seeder neutralizado | A | 2 | Sim, após G-0 | BL-1, BL-6 | 3º |
| **G-3** M4.1 Demandas | B | 12 | Sim, após G-0 | BL-1, ressalva §4.1 (não bloqueia commit; bloqueia operação plena) | 4º |
| **G-4** Remoção de Contratos | C | 11 | Sim, após G-0 | BL-1, BL-6 | 5º |
| **G-5** Migration + teste | C (migration com efeito de núcleo — MX-7) | 2 | Sim, após G-0 e G-4 | BL-1, BL-4 | 6º |
| **G-6** Mistos B+C | F | 3 | Sim, após G-3 e G-4 | BL-1, BL-6 | 7º |
| **G-7** Documentação | D | 19 | **NÃO** | **BL-1 (bloqueado)** | 9º |
| **G-8** Legado funcional | E | 2 | **NÃO** | **BL-2 / PN-1** | — |

**Total mapeado:** 55 artefatos (4+2+12+11+2+3+19+2 = 55), sem sobra e sem duplicidade — exatamente o inventário de §2.2.

---

## 6. Riscos de regressão e de perda

| # | Risco | Severidade | Probabilidade | Evidência / mecanismo | Mitigação proposta |
|---|---|---|---|---|---|
| **R-1** | **Perda do trabalho novo da M4.1** (11 arquivos que só existem como `??`, sem lastro em commit) | **Alta** | Baixa (há `tar` da P0) — **média** se o `tar` se perder | §2.4 + §1.3 (tar íntegro, 21 OK) | Executar G-0 e depois G-3; **nunca** rodar `git clean -fdx` / `git restore .` antes disso |
| **R-2** | **Perda dos relatórios de auditoria P0, P0.1 e P0.2** (posteriores ao `tar`) | **Alta** | **Média-Alta** | §2.6 + GAP-1/2/3 (§0.2) | G-0 obrigatório; manter cópia **fora do disco** (padrão da P0.1) |
| **R-3** | **Perda do snapshot de rollback** (`storage/app/legacy-contracts-domain/metadata-snapshot.json`) → `down()` da migration C-12 inútil | **Alta** | Média | §1.3 (hash idêntico disco × tar) + D-4 | Manter o `tar` da P0 em 2 mídias; declarar a dependência no commit de G-5 (BL-4) |
| **R-4** | **Destruição do banco oficial de desenvolvimento** por execução de testes (`RefreshDatabase` + `DB_DATABASE=gpros_grafica_dev`) | **Crítica** | Média (se alguém rodar `php artisan test` no container dev) | BL-8 (`printenv` do container; 16 arquivos com `RefreshDatabase`) | Rodar suítes **apenas** via `infrastructure/tests/run-suites.sh` (schema `gpros_grafica_tests`); registrar a proibição no início da execução |
| **R-5** | **Estado misto banco×repositório**: rollback de código para `HEAD` operando sobre banco já migrado | Média | Média | §4.3 (32/60/batch 4; `commercial_demands` presente; `contracts*` ausente) | Sequenciar G-3 → G-5 para alinhar repo e banco; **não** usar `git restore` como estratégia de rollback |
| **R-6** | **Commit parcial do trio de autorização** (alias sem rotas, rotas sem classe, middleware sem teste) | Média | Baixa | D-8 | G-1 é indivisível: `git add` dos **4** caminhos no mesmo commit |
| **R-7** | **M4.1 commitada mas inoperante** (criação inline de cliente retorna 500 enquanto E-1/E-2 ficam fora) | Média | Alta (é o estado atual) | F-3, D-7, SAN-01 §7 B7 | Ressalva explícita no commit de G-3 + decisão PN-1 antes de declarar a M4.1 "operacional" |
| **R-8** | **Arrastar o legado por staging amplo** (`git add .`) | Alta | Média | G-8 + §5.0 regra 5 | Proibir `git add .` / `git add -A`; usar caminhos explícitos em todos os grupos |
| **R-9** | **Commitar os mistos fora de ordem** e deixar menu/provisionamento incoerente | Média | Média | MX-1..MX-3, D-3, D-6 | G-6 só depois de G-3 e G-4, com `provision-core` em banco limpo |
| **R-10** | **Push prematuro** (remoto 2 commits atrás; enviar grupos não validados) | Média | Média | §5.0 regra 8 (`origin/main` = `f2af7b1`) | Push como autorização separada (PN-3), após todos os grupos aprovados e gates verdes |
| **R-11** | **Regressão funcional em telas administrativas** ao exigir `company.admin` nos serviços da empresa | Média | Média | A-1..A-4, D-8 | Rodar `CompanyServiceAuthorizationTest` **e** `CompanyServiceControllerTest` antes do commit de G-1 |
| **R-12** | **Retrabalho de documentação**: versionar 19 relatórios e depois reescrevê-los (ordenação da §5, contagens) | Baixa | Média | o próprio artefato | Aceito: documentação não é pré-requisito funcional (por isso G-7 é o penúltimo) |

---

## 7. Decisões pendentes

| # | Decisão | Por que é necessária | Opções | Impacta |
|---|---|---|---|---|
| **PN-1** | **Origem de dados do cliente das Demandas (M4.1)** | A M4.1 usa a FK `commercial_demands_client_id_foreign` e criação inline de cliente (`POST /api/v1/clients`), mas o módulo `Clients` está condenado à remoção (Decisão 4; SAN-01 §7 B2/B7; §4.1 F-1..F-3) | (a) manter `Clients` **temporariamente** como dependência declarada; (b) criar entidade/endpoint de cliente **dentro** do escopo da Gráfica (novo módulo aprovado); (c) tornar `client_id` opcional e permitir concluir demanda sem cliente | **G-8**, escopo do SAN-02, E-1/E-2 (MX-4/MX-5) |
| **PN-2** | **Destino do módulo herdado `Clients`** | SAN-01 §7 B2/B3/B4/B5/B7 e DV-8 do SAN-02A (`clients*` ainda no provisionamento) | (a) remover no SAN-02; (b) remover só o que não é compartilhado (atenção a `services` e `roles`); (c) adiar | Define quando `clients*` sai do `GroupTemplateSeeder` (MX-8) e quando a tela legacy sai |
| **PN-3** | **Estratégia de publicação** | `origin/main` está em `f2af7b1`; `main` local tem **+2** commits não publicados | (a) commits diretos em `main`; (b) branch de saneamento + PR; (c) manter local até o fim do SAN-02 | Todos os grupos (fase de execução) |
| **PN-4** | **Retenção e mídia da nova proteção (G-0)** | GAP-1/2/3 mostraram que "cópia no mesmo disco" **não** cobre artefatos criados depois do backup | (a) cópia apenas fora do repositório; (b) cópia fora do repositório **e** em mídia física independente (padrão da P0.1) | Autorização de G-0 e, por consequência, de todos os grupos |
| **PN-5** | **Rollback da migration C-12 sem o snapshot ignorado** | `down()` depende de arquivo não versionável (BL-4) | (a) aceitar a dependência do `tar` da P0 (declarada); (b) versionar snapshot **sanitizado** (nova SPEC, deixa de ser read-only); (c) tornar `down()` degradado — recria tabelas vazias e avisa da ausência do snapshot | G-5 |
| **PN-6** | **Resíduo `clients*` no `GroupTemplateSeeder`** (DV-8 do SAN-02A) | Remove Contratos mas mantém permissões de Clientes | (a) manter como resíduo declarado; (b) alinhar com PN-2 dentro do SAN-02 | G-4 |
| **PN-7** | **Cobertura de teste do defeito de 500 no cliente** | E-2 blinda endpoint legado (MX-5) | (a) manter E-2 fora do Git; (b) substituí-lo por teste do novo caminho definido em PN-1(b); (c) aceitá-lo como documentação do defeito | G-8 |
| **PN-8** | **Sequência prática de autorização** | Esta SPEC propõe; a ordem efetiva é decisão do responsável | (a) G-0 → G-1 → G-2 → G-3 → G-4 → G-5 → G-6 → G-7; (b) priorizar só o núcleo (G-1/G-2); (c) priorizar só a M4.1 (G-3) | Execução |

**Nenhuma dessas decisões é tomada por esta SPEC.** Ela é read-only e termina no STOP (§0.3).

---

## 8. Verificação de não intervenção (prova)

### 8.1 Repositório e Git — nada escrito

| Verificação | Comando (read-only) | Resultado agora | Referência | Veredito |
|---|---|---|---|---|
| Branch e HEAD | `git branch --show-current` / `git rev-parse --short HEAD` | `main` / `49f17ee` | §1.1 (baseline) e P0.1 §7 | **Inalterado** |
| Índice (staging) | `git diff --cached --name-only \| wc -l` | **0** | §1.1 | **Inalterado** (nada em stage) |
| `stash` | `git stash list \| wc -l` | **0** | §1.1 | **Inalterado** |
| Working tree | `git status --porcelain -uall \| wc -l` | **56** = 6 `D` + 13 `M` + 37 `??` | 55 na baseline da P0.2 + **este relatório** | **Explicado**, sem deriva de código |
| `reflog` | `git reflog -3` | `49f17ee`, `06ed875` (`f2af7b1`) — somente os commits pré-existentes | §1.1 | **Nenhum commit novo** |
| Data dos commits | `git log -3 --date=iso` | `49f17ee` = **16/10 09:46:44**, `06ed875` = 12/10, `f2af7b1` = 12/10 | — | Todos **anteriores** a esta SPEC (nenhum commit feito por ela) |
| **mtime dos 56 artefatos** | `stat -f '%Sm'` em cada entrada | **12/10: 10** · **14/10: 28** · **15/10: 5** · **16/10: 7** · não aplicável: 6 (deletados) | 10+28+5+7+6 = 56 ✓ | **Nenhum arquivo de código tem mtime de 16/10** |
| Os 7 de 16/10 | `stat` ordenado | `GRAF-INF-DEF-01` 07:12, `GRAF-INF-DEF-03` 09:27, `GRAF-SAN-01` 12:04, `GRAF-SAN-02A` 12:26, `GRAF-SAN-P0` 13:05, `GRAF-SAN-P0.1` 14:02, `GRAF-SAN-P0.2` 14:55 | — | **Todos são documentos**; 6 deles criados por SPECs anteriores, o 7º por esta |

**Conclusão 8.1:** os quatro artefatos mais sensíveis (11 arquivos da M4.1, 6 exclusões de Contratos, as 2 migrations e os 2 arquivos de E) **não foram tocados** — todos com mtime de **12/10 ou 14/10**, exatamente como no `tar` da P0.

### 8.2 Banco de dados — somente leitura

| Verificação | Resultado agora | Baseline (P0/P0.1) | Veredito |
|---|---|---|---|
| Tabelas no schema `gpros_grafica_dev` | **32** | 32 | **Idêntico** |
| Migrations aplicadas | **60** | 60 | **Idêntico** |
| Batch máximo | **4** | 4 | **Idêntico** |
| `commercial_demands` / `contracts` / `contract_services` | presente / ausente / ausente | — | **Estado pré-existente**, não alterado por esta SPEC |

Todas as consultas foram `SELECT` via `information_schema`/tabelas de metadados, dentro do container oficial. **Nenhum** `INSERT`, `UPDATE`, `DELETE`, `DDL`, `migrate`, `seed`, `dump` de escrita ou restauração foi executado.

### 8.3 Containers oficiais — nenhum comando de estado

| Container | `StartedAt` agora (verificado nesta SPEC) | `estado-containers.txt` da P0 | Veredito |
|---|---|---|---|
| `gpros_grafica_dev_mysql` | `2026-10-16T10:51:10.243850208Z` | `2026-10-16T10:51:10.243850208Z` | **Idêntico** (`restarts=0`, healthy) |
| `gpros_grafica_dev_backend` | `2026-10-16T11:01:35.294390428Z` | `2026-10-16T11:01:35.294390428Z` | **Idêntico** (`restarts=0`) |

Nenhum `start`/`stop`/`restart`/`kill`/`commit`/`exec` com escrita foi executado; apenas `docker ps`, `docker inspect --format` e `docker exec … mysql -e "SELECT …"`. **Observação relevante:** o container de testes da GRAF-INF-P1 (`gpros_grafica_tests_mysql`) **não está em execução** — esta SPEC **não** o subiu e **não** executou nenhuma suíte.

### 8.4 Backups — integridade reconferida

| Artefato | Verificação | Resultado |
|---|---|---|
| `gpros-grafica_repo_20261016_124046.tar` | SHA-256 **recalculado agora** vs registrado no `.sha256` | `ffa6e5b85d12cea4a30febf4e9e4049047081fb224bbefab8c518973c7a27ba8` — **idêntico** |
| Snapshot de rollback | SHA-256 **dentro do tar** vs **no disco** | `5d41b2933410342f225e2c4dd6a6768262cf85707d2c3728a832aac35b4305d2` — **idêntico** |
| Duas mídias | `~/.config/gpros-grafica-core/backups/gpros-grafica-san-p0/` **e** `/Volumes/<VOLUME>/backups/gpros-grafica-san-p0.1/` | **Ambas existem** (21 artefatos cada) |
| Dump MySQL da P0.1 | `gpros_grafica_dev_20261016_124046.sql` (76.154 B) | presente, com `.sha256` e `.err` vazio |

### 8.5 O que esta SPEC efetivamente escreveu

| Natureza | Quantidade | Caminho |
|---|---|---|
| Relatório de entrega (único artefato de escrita) | 1 | `docs/reports/GRAF-SAN-P0.2-relatorio-entrega.md` |

Esse arquivo é o **mandato** da SPEC (relatório de entrega) e passa a ser a **56ª** entrada de `git status` (`??`), não versionada — o que o coloca na mesma condição de GAP-1/GAP-2 e é o motivo pelo qual **este relatório também integra G-7 (bloqueado)**.

**Nenhum outro arquivo do repositório foi criado, alterado, movido, renomeado ou removido.** Nenhum arquivo em `backend/`, `frontend/`, `infrastructure/`, `nginx/` ou `scripts/` recebeu escrita. Nenhum `git add`, `commit`, `push`, `fetch`, `merge`, `rebase`, `reset`, `checkout`, `stash`, `clean`, `tag`, `branch` ou `cherry-pick` foi executado.

### 8.6 Contingência CodeGraph (registro obrigatório)

| Item | Registro |
|---|---|
| Ferramenta MCP `mcp__codegraph.codegraph_explore` | **Indisponível** neste ambiente (não exposta como ferramenta MCP ao agente) |
| Contingência aplicada | `codegraph explore` **via terminal** nas duas consultas registradas em §0.1 |
| Consultas executadas | (i) `CommercialDemandService CommercialDemandController rotas demands`; (ii) `Clients module ClientService rotas api.php Company routes EnsureCompanyAdmin module.permission` |
| Estado do índice | `codegraph status` → 296 arquivos / 3.329 nós / 6.070 arestas; `codegraph sync` → índice **atualizado** após o sync |
| Ferramentas convencionais usadas | **Somente** para o que o índice não cobre: `docs/`, arquivos ignorados, listagem Git, integridade de backups, mtime e presença/ausência por caminho |

### 8.7 Declaração final

1. Esta SPEC **não alterou** o repositório (código, migrations, seeders, testes, configuração), **não alterou** o banco de dados e **não alterou** o estado dos containers.
2. Esta SPEC **não executou nenhuma operação de escrita do Git** — o repositório permanece em `main` / `49f17ee`, índice vazio, `stash` vazio, `origin/main` ainda em `f2af7b1`.
3. Todos os 55 artefatos estão **classificados** (A/B/C/D/E/F), com grupo proposto, dependências, riscos e gate de teste.
4. **4 grupos são autorizáveis somente após G-0** (G-1, G-2, G-3, G-4, G-5, G-6 — na ordem definida); **2 grupos não são autorizáveis** nesta fase (G-7 por falta de proteção; G-8 por falta de decisão de negócio).
5. A condição de STOP (GAP-1/2/3) **permanece ativa** e é a razão pela qual **nenhuma autorização de execução pode ser emitida** por esta SPEC antes de G-0.
6. **A execução para aqui.** Não há próximo comando desta SPEC.

### 8.8 O que depende de terceiros para destravar

| Destravamento | Quem decide | Desbloqueia |
|---|---|---|
| Aprovar e executar **G-0** (nova proteção) com retenção definida (PN-4) | Responsável pela SPEC | G-1 … G-7 |
| Decidir **PN-1 / PN-2** (origem do cliente das Demandas e destino do módulo `Clients`) | Decisão de negócio | G-8 e o escopo do SAN-02 |
| Decidir **PN-3** (estratégia de publicação / push) | Responsável pela SPEC | Publicação no remoto |
| Decidir **PN-5** (rollback sanitizado da migration C-12) | Arquitetura | Execução de G-5 |

> **Regra de ouro desta SPEC:** nenhum arquivo do módulo herdado entra em grupo autorizável por ser "dependência temporária" — inclusive quando a dependência é real (§4.1). Dependência estrutural **não** converte legado em desenvolvimento novo; ela apenas **agenda** a decisão de negócio (PN-1).

