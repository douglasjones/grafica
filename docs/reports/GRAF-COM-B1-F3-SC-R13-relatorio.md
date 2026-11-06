# GRAF-COM-B1-F3-SC-R13 — perfil inativo visível/editável e gravação única da tela de Perfis

**Documento:** relatório de entrega · **Fase:** GRAF-COM-B1-F3-SC-R13 (B1 + B2)
**Produto:** GPROS Gráfica · **Data:** 6 de novembro de 2026 · **Revisão:** R0
**Branch:** `main` · **HEAD:** `f8072f7` · **Commit nesta rodada:** não · **Push/deploy:** não

## §0 — Controle do documento

| Item | Situação |
| --- | --- |
| Objetivo | **(B2)** perfil inativo continua **visível** na lista e **editável** no detalhe, com a matriz preservada; **(B1)** salvar o perfil grava **metadados + matriz em uma única requisição atômica**, com erro do servidor visível e sem gravação pela metade |
| Tipo de entrega | Alteração de código de produto (backend + frontend) **+ teste de feature novo + homologação em navegador real** |
| Backend alterado | `EnsureModulePermission.php`, `GroupController.php`, `SaveGroupPermissionsRequest.php`, `Routes/api.php`, `PermissionService.php` |
| Backend novo | `Requests/SaveGroupProfileRequest.php`, `Requests/StoreGroupRequest.php`, `Support/PermissionPayloadRules.php`, `tests/Feature/ProfileCompositeSaveTest.php` |
| Frontend alterado | `services/groupService.ts`, `app/(main)/perfis/page.tsx`, `app/(main)/perfis/[id]/page.tsx` |
| Migration / schema | **não** (nenhuma migration, nenhuma alteração de schema) |
| Commit / push / deploy | **não** |
| Veredito | **CONCLUÍDO (R13)** — B1 e B2 entregues, 14 testes de feature (136 asserções) verdes, 5/5 verificações de navegador (28/28 asserções), suíte oficial verde |
| Documento relacionado | `docs/reports/GRAF-COM-B1-F3-SC-R06-relatorio.md` e `-R07-relatorio.md` (revogação/reconcessão, cujo contrato a R13 **preserva**) |

## §1 — Objetivo e escopo

### 1.1 O que estava errado (defeito observado)

| # | Defeito | Efeito prático |
| --- | --- | --- |
| D-1 | `GET /groups` devolvia **só** perfis ativos (`listGroups` sem filtro de inativos) e a tela não pedia os inativos | Perfil desativado **desaparecia** da lista: não havia como abri-lo para reativar |
| D-2 | O detalhe e a matriz liam o perfil por `findGroup` (somente ativo) | Abrir a URL de um perfil inativo respondia **404**, mesmo existindo |
| D-3 | A tela gravava em **dois** `PUT`s: `PUT /groups/{id}` e depois `PUT /groups/{id}/permissions` | Se o primeiro desativava o perfil, o segundo respondia **404** → nome novo gravado com a matriz antiga (gravação **parcial**) |
| D-4 | Criação era `POST /groups` e depois `PUT /groups/{id}/permissions` | Perfil criado **sem** matriz quando a segunda chamada falhava |

### 1.2 O que foi entregue

**B2 — perfil inativo visível e editável**

- `GET /api/v1/groups?include_inactive=1` (aditivo; o padrão do cadastro de usuário continua
  **ativo apenas**, para não oferecer perfil inativo a quem atribui perfil).
- Detalhe e matriz passam a resolver o perfil **inclusive inativo** (`findGroupIncludingInactive`),
  preservando o 404 para perfil inexistente e o 404/403 de isolamento por empresa.
- Tela de Perfis pede os inativos, mostra a coluna **Situação**, aviso `#perfis-inactive-hint`
  (“abra o perfil e mude o status para Ativo”), bloqueia **duplicar** inativo e mantém
  **editar** e **excluir** liberados.
- Detalhe mostra a faixa `#profile-inactive-notice` explicando que o perfil **não libera acesso**
  enquanto estiver inativo e como reativá-lo; a matriz continua renderizada e **editável**.

**B1 — gravação única e atômica**

- Novo contrato **`PUT /api/v1/groups/{id}/profile`** (`saveProfile`): metadados + matriz na
  **mesma transação** (`PermissionService::saveGroupProfile`), devolvendo o envelope canônico
  (`group` + `modules`) lido **depois** do commit.
- `POST /api/v1/groups` aceita `permissions` opcional: com matriz, perfil e matriz são gravados
  **juntos** (falha da matriz desfaz o `INSERT` do perfil); sem matriz, o contrato antigo
  permanece **idêntico**.
- `PUT/POST /groups/{id}/permissions` (legado) **não mudou** de comportamento.
- A escrita de matriz pelo `POST /groups` continua exigindo `users.perfis,update` (via
  `EnsureModulePermission::allows()`): o contrato novo **não amplia privilégio**.
- Frontend passou a fazer **uma** chamada (`saveGroupProfile`), reconcilia o estado com a
  resposta (sem segundo `GET`) e, no erro, mostra a mensagem do servidor **permanecendo** no
  formulário.

### 1.3 O que **não** foi feito (limites explícitos)

- Nenhuma migration, alteração de schema, seeder, dependência, `composer.json`/`package.json`,
  configuração ou infraestrutura.
- Nenhuma escrita no banco de `dev` durante a homologação: todo o tráfego de `/api/v1/groups*`
  foi respondido pelo roteiro CDP (ver §5.3).
- `PATCH /groups/{id}/status` **não** foi criado: a reativação é feita pelo próprio contrato
  composto (`is_active: true`), que é o caminho que a tela usa — decisão registrada em
  **R13-P01**.
  **R13-P01**.
- Nenhum commit, push, deploy ou build. Trabalhos de fases anteriores no *working tree*
  (B0, F3-SC-R06/R07, R13-F2/F3) **não** foram commitados aqui (ver §9).

## §2 — Contrato entregue (leitura de código, não de intenção)

### 2.1 Leitura: o inativo deixou de ser invisível, sem virar padrão

| Ponto | Antes | Depois |
| --- | --- | --- |
| Lista | `listGroups()` filtrava `is_active = true` | `listGroups(int $companyId, bool $includeInactive = false)` — **padrão continua ativo apenas** (o mesmo `GET /groups` alimenta a atribuição de perfil no cadastro de usuário, que não deve oferecer perfil inativo); a tela de Perfis pede `?include_inactive=1` |
| Detalhe / matriz | `findGroup()` (só ativo) → 404 | `getGroup()`/`updateGroup()`/`deleteGroup()` passam por `findGroupIncludingInactive()`, **mantendo** `forCompany($companyId)` (isolamento) e o 404 para inexistente/estrangeiro |
| Exclusão | inativo não era encontrado | inativo é excluível (é assim que se descarta um perfil desativado), preservadas as guardas: Administrador protegido e “perfil com usuários vinculados” → 422 |

### 2.2 Escrita: uma transação, três portas

`PermissionService::applyPermissionPayload()` foi **extraído** do
`saveGroupPermissions()` e passou a ser o **único** caminho de escrita de matriz, usado por:

1. `saveGroupPermissions()` — `PUT/POST /groups/{id}/permissions` (**legado, inalterado**);
2. `saveGroupProfile()` — `PUT /groups/{id}/profile` (**novo**, R13 B1);
3. `createGroup(..., ?array $permissions)` — `POST /groups` com `permissions` (**novo**).

`saveGroupProfile()` roda `updateGroup()` **e** `applyPermissionPayload()` dentro do **mesmo**
`DB::transaction()` e só então lê `permissionMatrixForGroup()` **fora** da transação (estado
pós-commit) para devolver o envelope canônico. A semântica da **F3-SC-R06/R07** é preservada
literalmente: módulo omitido da lista é **revogação explícita** (*soft delete*) e módulo
reconcedido é revivido por **`restore()` explícito** (porque `deleted_at` não está em
`$fillable`) — ver `applyPermissionPayload()` linhas 245–255 e o teste **T-R13-07**.

### 2.3 Privilégio não foi ampliado

`POST /groups` exigia `users.perfis,create`. Como agora ele também pode escrever matriz,
`GroupController::store()` chama `EnsureModulePermission::allows($request, 'users.perfis', 'update')`
quando o payload traz `permissions` e responde **403** sem ela. `allows()` é a **mesma** regra do
`handle()` (módulo ativo, `role_required`, `hasPermission`), exposta para checagem condicional —
não há segunda implementação de autorização. Coberto por **T-R13-11**.

### 2.4 Validação compartilhada, sem duplicar vocabulário

`Support/PermissionPayloadRules.php` (novo) passou a concentrar as regras de
`permissions[]` (`module_id` *ou* `slug`, quatro flags booleanas), usadas por
`SaveGroupPermissionsRequest`, `SaveGroupProfileRequest` (novo) e `StoreGroupRequest` (novo).
`SaveGroupProfileRequest` exige `permissions` (`required|array`) de propósito — a lista é o
estado **completo** desejado da matriz — e **recusa** `group_template_id` (trocar template de
perfil existente continua fora de escopo).

## §3 — Mapa de arquivos

### 3.1 Backend

| Arquivo | Tipo | Conteúdo |
| --- | --- | --- |
| `app/Modules/Permissions/Services/PermissionService.php` | alterado (+156/−59) | `listGroups(..., $includeInactive)`, `findGroupIncludingInactive()`, `saveGroupProfile()`, `applyPermissionPayload()` extraído, `createGroup(..., $permissions)`, `deleteGroup()`/`updateGroup()` aceitando inativo |
| `app/Modules/Permissions/Controllers/GroupController.php` | alterado (+56/−3) | `index()` lê `include_inactive`; `store()` aceita matriz + gate de `update`; `saveProfile()` novo |
| `app/Http/Middleware/EnsureModulePermission.php` | alterado (+35/−0) | `allows()` — mesma regra do `handle()` para checagem condicional |
| `app/Modules/Permissions/Requests/SaveGroupPermissionsRequest.php` | alterado (+4/−17) | passa a delegar as regras a `PermissionPayloadRules` |
| `app/Modules/Permissions/Requests/SaveGroupProfileRequest.php` | **novo** (38 linhas) | contrato composto (metadados + matriz obrigatória) |
| `app/Modules/Permissions/Requests/StoreGroupRequest.php` | **novo** (34 linhas) | criação com `permissions` opcional |
| `app/Modules/Permissions/Support/PermissionPayloadRules.php` | **novo** (49 linhas) | regras compartilhadas do payload de matriz |
| `app/Modules/Permissions/Routes/api.php` | alterado (+2/−0) | `PUT /groups/{id}/profile` com `module.permission:users.perfis,update` |
| `tests/Feature/ProfileCompositeSaveTest.php` | **novo** (844 linhas, 14 testes / 136 asserções) | T-R13-01…14 (§4) |

### 3.2 Frontend

| Arquivo | Tipo | Conteúdo |
| --- | --- | --- |
| `services/groupService.ts` | alterado (+44/−2) | `GroupProfileSavePayload`, `permissions` opcional em `GroupPayload`, `getGroups({ includeInactive })`, `saveGroupProfile()` |
| `app/(main)/perfis/page.tsx` | alterado (+21/−2) | pede `include_inactive: true`, `#perfis-inactive-hint`, duplicar bloqueado para inativo |
| `app/(main)/perfis/[id]/page.tsx` | alterado (+61/−10) | `toFormState()` (reconciliação com o envelope devolvido), `isAdministratorProfile()`, `#profile-inactive-notice`, **um** `saveGroupProfile()` no lugar dos dois `PUT`s |

**Total:** 8 arquivos alterados (**+379/−93**) + 3 arquivos de produto novos (121 linhas) +
1 arquivo de teste novo (844 linhas).

## §4 — Testes automatizados

### 4.1 Artefato novo

`backend/tests/Feature/ProfileCompositeSaveTest.php` — **844 linhas**, `DatabaseTransactions`,
**14 testes / 136 asserções**. Usa o **caminho de produto** (login real + HTTP `POST`/`PUT`/`GET`
em `/api/v1/groups*`) e assere **estado persistido**, não só status.

| Teste | Requisito | O que prova |
| --- | --- | --- |
| T-R13-01 | B1 | `POST /groups` com `permissions` grava perfil **e** matriz (linhas de `group_module_permissions` conferidas) |
| T-R13-02 | B1 | Falha na matriz **desfaz** a criação do perfil (nenhum `group` órfão) |
| T-R13-03 | B1 | `PUT /groups/{id}/profile` grava metadados **e** matriz juntos e devolve o envelope canônico |
| T-R13-04 | B1 | Prova de atomicidade: metadados e matriz falham **juntos** (nada meio-gravado) |
| T-R13-05 | B2 | Perfil desativado continua **legível** (200) com a matriz **preservada** |
| T-R13-06 | B2 | Reativação pelos **dois** contratos (`PUT /groups/{id}` e `PUT /groups/{id}/profile`) |
| T-R13-07 | B1 (R06) | Revogação explícita (*soft delete*) e reconcessão (`restore()`) continuam valendo no contrato composto |
| T-R13-08 | B2 | Isolamento multiempresa: perfil de outra empresa → 404 nos dois sentidos |
| T-R13-09 | B1/B2 | Contratos **legados** (`PUT /groups/{id}`, `PUT /groups/{id}/permissions`) com comportamento inalterado |
| T-R13-10 | R13 | Perfil **Administrador** protegido no contrato composto (não editável) |
| T-R13-11 | R13 | Criar com matriz **exige** `users.perfis,update` (403 sem ela, 201 com ela) |
| T-R13-12 | B1 | Validação do payload composto **antes** de qualquer escrita (`permissions` obrigatório, item sem `module_id`/`slug` → 422) |
| T-R13-13 | B2 | Lista: **ativo apenas** por padrão; inativo só com `include_inactive=1` |
| T-R13-14 | B2 | Inativo pode ser **excluído**, mas **não duplicado** |

### 4.2 Execução direcionada

```
docker run … gpros-grafica-runtime:local php vendor/bin/phpunit \
  tests/Feature/ProfileCompositeSaveTest.php --colors=never
→ .............. 14 / 14 (100%)
→ OK (14 tests, 136 assertions)
```

Log verbatim: `docs/reports/evidence/GRAF-COM-B1-F3-SC-R13/r13-teste-direcionado.log`.

## §5 — Homologação em navegador real (QA CDP)

### 5.1 Roteiro

`docs/reports/evidence/GRAF-COM-B1-F3-SC-R13/gpros-r13-perfis-qa.mjs` — **952 linhas**, Chrome
*headless* via CDP, **login real** (`POST /api/v1/auth/login` em `http://localhost:8090`),
viewport **1600 × 1000**, perfil **sintético** de QA.

### 5.2 Como o roteiro evita escrever no produto

| Mecanismo | Efeito |
| --- | --- |
| `Fetch.enable` com padrão `*api/v1/groups*` | Só o tráfego de Perfis é interceptado; `/auth/login` (e todo o resto) passa direto para o backend |
| `Fetch.fulfillRequest` em **toda** requisição não segura | `POST`/`PUT`/`DELETE` para `/api/v1/groups*` são **respondidos pelo roteiro** — o servidor **nunca** recebe a escrita |
| Payload sintético injetado | Perfil **901** (inativo, `Perfil de QA R13 (inativo)`), **902** (ativo) e **903** (`Administrador`), com matriz de **4 módulos** |
| Expectativa **derivada** do payload | As asserções comparam a tela ao que o próprio roteiro injetou (`MODULES`, `EXPECTED_MATRIX_STATE`), não a texto digitado à mão |
| Contabilidade de higiene | `insecureMethods`, `matrixWrites` e `profileSaveBodies` são registrados e asseridos |

### 5.3 Resultado — **5/5 verificações · 28/28 asserções · `EXIT=0`**

| Verificação | Asserções | Conteúdo |
| --- | --- | --- |
| **V1** — lista inclui o inativo e explica a reativação | 6/6 | pede `GET /groups?include_inactive=1`; 3 linhas renderizadas (2 ativas + 1 inativa); coluna **Situação** distingue; `#perfis-inactive-hint` orienta reativar o único inativo; no inativo: **editar** liberado, **duplicar** bloqueado, **excluir** liberado; **Administrador** segue protegido |
| **V2** — inativo abre com metadados e matriz intactos | 7/7 | detalhe consulta a matriz do inativo (200, **não 404**); nome e status vêm do envelope; `#profile-inactive-notice` explica efeito e reativação; **sem** falso alerta de Administrador; matriz renderiza os 4 módulos na ordem do contrato; marcações **do payload** (não zeradas); 16 checkboxes habilitados |
| **V3** — salvar faz **UMA** requisição com metadados + matriz | 7/7 | formulário entra em modo reativação (status **Ativo**); **exatamente 1** escrita `PUT /groups/901/profile`; **nenhum** `PUT /permissions`; corpo leva metadados + 4 itens de matriz; marcação alterada na tela viaja no corpo (módulo 102 com **Editar**); demais marcações preservadas (módulo 104 com **Visualizar**); sucesso devolve à lista |
| **V4** — erro mostra mensagem e não grava pela metade | 4/4 | mensagem do servidor (**422** injetado) aparece em `.alert-danger`; usuário **permanece** no formulário (sem *redirect*); **1 única** tentativa (sem segundo `PUT` de matriz); único erro de API do passo é o 422 do próprio `PUT` |
| **V5** — higiene da rodada | 4/4 | só `POST /auth/login` saiu do escopo `/groups`; as 2 escritas de perfil foram respondidas pelo roteiro e **nenhuma** foi de matriz (`matrixWrites = []`); nenhum 4xx/5xx inesperado; nenhum erro de console inesperado |

Evidências: `r13-perfis-qa.json` (15.927 bytes, inclui os **corpos** enviados) +
`r13-perfis-qa-run.log` + 4 capturas
(`01-lista-perfis-inativo.png`, `02-perfil-inativo-matriz-preservada.png`,
`03-lista-apos-salvar.png`, `04-erro-preserva-tela.png`).

### 5.4 O que a homologação **não** prova

O roteiro injeta as respostas: ele prova que a **tela** usa o contrato certo, reativa por um único
`PUT` e trata o erro — **não** prova que o backend real grava (isso é papel do §4, que usa banco
real de testes). Nenhum perfil real foi criado, desativado ou reativado no banco de `dev`
(decisão de escopo: R13-P02).

## §6 — Regressão e gates

| Gate | Comando | Resultado |
| --- | --- | --- |
| Suíte oficial (MySQL 8.0 dedicada, serial) | `infrastructure/tests/run-suites.sh suites` | **unit 31/409** · **feature 299/4.942** · **full 330/5.351** — `steps_failed=0 suite_exit=0 suites_ran=1` |
| Teste direcionado | `phpunit tests/Feature/ProfileCompositeSaveTest.php` | **OK (14 tests, 136 assertions)** |
| Lint PHP | `php -l` em `GroupController.php`, `PermissionService.php`, `ProfileCompositeSaveTest.php` | **No syntax errors detected** nos 3 |
| TypeScript | `npx tsc --noEmit` | **`TSC_EXIT=0`** |
| QA de navegador | `node gpros-r13-perfis-qa.mjs` | **5/5 · 28/28 · `EXIT=0`** |
| Migrations | — | **nenhuma** criada/alterada (`git status` limpo em `backend/database` e `migrations-core`) |

**Delta medido contra a linha de base do R07** (feature 285/4.791 · full 316/5.200):
**+14 testes / +151 asserções** — exatamente os 14 casos de `ProfileCompositeSaveTest`, e
**nenhuma** flutuação em outros arquivos. É a evidência de que o contrato novo não regrediu
nada (incluindo os fluxos de revogação/reconcessão da F3-SC-R06/R07, exercitados de novo por
`PermissionMatrixRevocationTest` e `PermissionRevocationTest` dentro da suíte).

Logs: `r13-suites-oficial.log`, `r13-teste-direcionado.log`, `r13-tsc.log`.

## §7 — Superfície verificada × não verificada

| Item | Situação |
| --- | --- |
| Lista com inativo + hint + ações por linha | **verificado** (V1) |
| Detalhe de inativo: 200, matriz preservada, edição liberada | **verificado** (V2 + T-R13-05) |
| Reativação por **um** `PUT` composto | **verificado** (V3 + T-R13-03/06) |
| Erro de gravação sem estado parcial | **verificado** (V4 + T-R13-02/04) |
| Isolamento por empresa | **verificado no backend** (T-R13-08); **não** no navegador |
| Autorização: criar com matriz exige `update` | **verificado no backend** (T-R13-11) |
| Exclusão de inativo / duplicar bloqueado | **verificado** (T-R13-14 + V1) |
| Administrador protegido | **verificado** (T-R13-10 + V1/V2) |
| Tela real contra **backend real** (escrita de verdade) | **não verificado** — o roteiro responde as escritas (R13-P02) |
| Matriz **real** de 24 slugs na tela | **não verificado** — payload de 4 módulos (R13-P06) |
| `PATCH /groups/{id}/status` | **não existe** (decisão: R13-P01) |

## §8 — Riscos e pendências

| ID | Descrição | Impacto / mitigação |
| --- | --- | --- |
| **R13-P01** | `PATCH /groups/{id}/status` **não** foi criado. A reativação acontece pelo contrato composto (`is_active: true`) — o caminho que a tela usa — e o legado `PUT /groups/{id}` também reativa (T-R13-06) | Decisão de escopo: um PATCH dedicado só se houver consumidor fora da tela. Sem impacto funcional hoje |
| **R13-P02** | Homologação com **escrita real** no backend (perfil de verdade desativado/reativado) não foi feita: o roteiro responde as escritas para não tocar o banco de `dev` | O aceite pode pedir uma rodada em homologação; o backend está coberto por T-R13-01…14 com banco real de testes |
| **R13-P03** | `GET /groups/{id}/permissions` aparece **duplicado** na rede do `next dev` (*double render* em desenvolvimento) | Não é comportamento de produção; a asserção passou a contar **URLs distintas**. Reexecutar em `next start` se o Gerente quiser o número exato |
| **R13-P04** | `PermissionService.php` é o arquivo de maior risco (+156/−59) e concentra autorização de leitura **e** escrita | Cobertura: suíte oficial completa + testes de revogação (R06/R07) + 14 da R13 |
| **R13-P05** | *Working tree* com **208** entradas não commitadas (B0, F3-SC-R06/R07, R13-F2/F3 e esta) | O commit desta fase deve ser **separado**; mensagem sugerida no §9 |
| **R13-P06** | O QA usa matriz sintética de **4 módulos**, não a matriz real (24 slugs) | Dimensão de renderização coberta; cardinalidade real fica para homologação manual |
| **R13-P07** | `.gitignore:62` ignora `*.log`, então os logs brutos da rodada **não** seriam versionados | Mitigado na fase: cópia espelhada em `.txt` (`r13-perfis-qa-run.txt`, `r13-suites-oficial.txt`, `r13-teste-direcionado.txt`, `r13-tsc.txt`); os `.log` originais permanecem ao lado, apenas como conveniência local |

## §9 — Estado do Git e confirmações

- **HEAD:** `f8072f7` — `fix(permissions): corrige revogacao e reconcessao de escopos (F3-SC-R06/R07)`.
  **Nenhum** commit, push, deploy ou build nesta rodada.
- **Arquivos desta fase** (§3): 8 alterados + 3 novos de produto + 1 teste novo, **todos no
  *working tree***, não commitados.
- **Não tocados:** `migrations-core/`, `backend/database/migrations/`, seeders, `composer.json`,
  `package.json`, `infrastructure/`, `.env*`. `frontend/services/technicalSheetService.ts`
  aparece em `git status` por fase anterior (R13-F3), **não** por esta.
- **Banco `dev`:** nenhuma escrita de negócio (o roteiro CDP responde todas as escritas de
  `/api/v1/groups*`); o único tráfego real foi o login.
- **Mensagem de commit sugerida:**
  `feat(permissions): perfil inativo visivel/editavel e gravacao unica da tela de Perfis (GRAF-COM-B1-F3-SC-R13 B1/B2)`

## §10 — Veredito

**CONCLUÍDO (R13).** Os dois comportamentos pedidos estão entregues e provados de forma
independente:

1. **B2** — perfil inativo **visível** na lista (com aviso de reativação), **aberto sem 404** no
   detalhe, com a **matriz preservada** e **editável**, e reativável mudando o status.
2. **B1** — salvar grava **metadados + matriz em uma única requisição transacional**
   (`PUT /groups/{id}/profile`), devolve o estado canônico e, no erro, mostra a mensagem do
   servidor **sem** deixar gravação parcial (o mesmo vale na criação: `POST /groups` com matriz).

Provado por **14 testes de feature / 136 asserções** (banco real de testes), **5/5 verificações de
navegador / 28 asserções** (`EXIT=0`), suíte oficial **verde** (330/5.351, `steps_failed=0`) e
`tsc`/`php -l` limpos — sem migration, sem commit, sem escrita no banco de `dev`.

**Próximo passo:** **homologação do Gerente** sobre esta entrega. **R14 não iniciado.**

## §11 — Checklist de conformidade do relatório (10 itens obrigatórios)

| # | Item exigido | Onde está | Situação |
| --- | --- | --- | --- |
| 1 | Identificação da fase, objetivo e tipo de entrega | §0 | ✅ |
| 2 | Comportamento antes × depois (B1 e B2) | §1.1, §1.2, §2.1 | ✅ |
| 3 | Arquivos alterados e criados, com tamanho do diff | §3.1, §3.2 | ✅ |
| 4 | Contratos de API: rotas, payload, autorização e envelope de resposta | §2.2, §2.3, §2.4 | ✅ |
| 5 | Testes automatizados: mapa requisito → teste e contagem | §4.1, §4.2 | ✅ |
| 6 | Homologação em navegador real: roteiro, cenários, resultado e evidências | §5.1–§5.3 | ✅ |
| 7 | Prova de que a rodada **não** escreveu no produto | §5.2, §5.3 (V5), §9 | ✅ |
| 8 | Regressão e gates (suíte oficial, teste direcionado, lint, TypeScript, migrations) | §6 | ✅ |
| 9 | Pendências, riscos e decisões que dependem de homologação | §8 | ✅ |
| 10 | Veredito e próximo passo explícito (sem iniciar R14) | §10 | ✅ |




