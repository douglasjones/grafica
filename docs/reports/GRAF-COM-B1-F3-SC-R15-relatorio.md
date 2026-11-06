# GRAF-COM-B1-F3-SC-R15 — homologação de Perfis & Permissões em navegador real

**Documento:** relatório de homologação · **Fase:** GRAF-COM-B1-F3-SC-R15
**Produto:** GPROS Gráfica · **Data:** 6 de novembro de 2026 · **Revisão:** **R1** (R0 = homologação; R1 = consolidação documental `GRAF-COM-B1-F3-SC-R15-DOC01`)
**Branch:** `main` · **HEAD desta revisão:** `cd88134d885fcaa83ca31ef4c6ff88b397f3d7f6` · **Commit nesta rodada:** não · **Push/deploy:** não
**Ambiente:** stack isolada `gpros-grafica-r15` (Next.js + Laravel + MySQL 8) em `http://127.0.0.1:8199`
**Artefato de homologação:** `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/r15-qa.mjs` (driver CDP próprio)

## §0 — Controle do documento

| Item | Situação |
| --- | --- |
| Objetivo | Homologar **ponta a ponta** a tela de Perfis & Permissões (R06 · R07 · R13 · R14) em navegador real, contra backend real e banco isolado, com expectativa **externa** ao código do produto |
| Tipo de entrega | **Homologação / verificação** — driver CDP novo + evidências. **Nenhuma alteração de código de produto nesta rodada** |
| Arquivo criado | `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/r15-qa.mjs` (driver, 64.947 bytes) + `reset-fixtures.sh`, `summary.py`, `dump_checks.py`, `fixtures.php`, `docker-compose.r15.yml`, 13 capturas, `summary.out`, `assercoes-por-cenario.txt` |
| Arquivo alterado | nenhum |
| Migration / seeder / dependência | **não** (schema intocado; banco de dev nunca consultado) |
| `frontend/` | **não** tocado (somente lido) |
| Commit / push / deploy / build | **não** |
| Resultado medido (R0) | **10/11 cenários aprovados · 144/144 asserções · 13 capturas · 208 s** |
| Status final (após FIX01) | **11/11 cenários aprovados · 144/144 asserções · 0 defeitos** — reexecução registrada em `GRAF-COM-B1-F3-SC-R15-FIX01-relatorio.md`; este documento mantém, em §2–§6, o estado **histórico** medido em R0 |
| Achados | **1 defeito de produto** (`D-R15-01`, **corrigido** no FIX01) + **2 observações** (`O-R15-01`, `O-R15-02`) |
| Veredito (R0, histórico) | **HOMOLOGADO COM 1 DEFEITO BLOQUEANTE EM `/perfis/novo`** — os outros 9 cenários e a higiene da rodada passam integralmente; a criação de perfil pela tela produz matriz parcial (`1` de `24` módulos) e vaza mensagem técnica de JavaScript para o usuário |
| Veredito (R1, final) | **HOMOLOGADO** — `D-R15-01` corrigido e re-homologado (11/11 · 144/144 · 0 defeitos); `R15-P01`/`R15-P02` fechadas no FIX01; pendências remanescentes apenas de **processo** (§9.2) |
| Documentos relacionados | `GRAF-COM-B1-F3-SC-R06-relatorio.md` (revogação explícita) · `GRAF-COM-B1-F3-SC-R07-relatorio.md` (re-verificação) · `GRAF-COM-B1-F3-SC-R15-FIX01-relatorio.md` (correção do `D-R15-01`) · `GRAF-COM-B1-F3-SC-R15-DOC01-relatorio.md` (consolidação documental) · `GRAF-COM-B1-ARQ-02.md` (R3/R4 de autorização) |
| Revisão | **R0** = rodada de homologação (texto de §2–§6 preservado como registro histórico). **R1** = consolidação documental `GRAF-COM-B1-F3-SC-R15-DOC01`: referencia a evidência **sanitizada** que será versionada, corrige o manifesto da §7, corrige a citação da mensagem de erro implementada (§9.1), fixa o status final 11/11 após o FIX01 (§10.2) e atualiza o status das pendências (§9). **Nenhum resultado medido foi reescrito.** |

## §1 — Objetivo, escopo e limites

### 1.1 O que foi pedido

Homologar, em **navegador real**, o ciclo completo de Perfis & Permissões contra o backend real,
cobrindo os dez cenários contratuais da fase (R15-01…R15-10) mais a higiene da rodada:

1. criação de perfil **com matriz** pela tela;
2. edição pelo **contrato composto** `PUT /groups/{id}/profile`;
3. **desativação** e 4. **reativação** do perfil, preservando a matriz;
5. **revogação** de permissão com efeito real no usuário do perfil (R06);
6. **reconcessão** devolvendo o acesso (R06, faceta de escrita);
7. **auditoria** de todas as operações do perfil e da matriz (B0.1 `origin`);
8. **isolamento multiempresa** do contrato de Perfis;
9. **falha de validação** sem escrita parcial;
10. **contratos legados** (`GET/PUT /groups/{id}`, `POST/PUT /groups/{id}/permissions`,
    duplicação, exclusão protegida) ainda funcionando.

### 1.2 O que foi feito

1. Stack **isolada e descartável** montada para a rodada (`§2`), com banco próprio e fixtures
   determinísticas — o banco de `dev` **não** foi consultado.
2. Driver **CDP próprio** (`r15-qa.mjs`), sem Playwright/Puppeteer: Chrome headless, **login real**,
   viewport 1600 × 1000, leitura de banco **somente leitura** via `docker exec … mysql -N -B`
   (guarda que aborta qualquer SQL não-`SELECT`).
3. **Expectativa externa**: cada asserção compara o observado com o valor esperado do contrato
   (HTTP, estado persistido, DOM, auditoria, menu), nunca com a saída do próprio produto.
4. Achados classificados em **defeito** (bloqueia o cenário) × **observação** (registro, não
   bloqueia), com separação explícita no `summary.out`.
5. Evidências versionadas em `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/` (`§7`).

### 1.3 O que **não** foi feito (limites explícitos)

- **Nenhuma** linha de código de produto, teste, migration, seeder, dependência ou configuração foi
  alterada: a rodada é de **homologação**, não de correção.
- **Nenhum** commit, push, deploy ou build.
- O defeito `D-R15-01` **não** foi corrigido nesta rodada — ele está diagnosticado até a linha de
  código e com correção recomendada (`§5.4`), para decisão do Gerente.
- A suíte oficial de backend/frontend **não** foi executada: não houve alteração de código a
  regredir; o objeto da verificação é o comportamento em navegador.

## §2 — Ambiente de homologação

| Componente | Configuração |
| --- | --- |
| Orquestração | `docker-compose.r15.yml` (projeto `gpros-grafica-r15`, isolado da stack de `dev`: rede `r15_network` e volumes próprios) |
| Entrada HTTP | `nginx:alpine` publicando **`127.0.0.1:8199`** (mesma origem para página e `/api/v1` — o frontend usa `NEXT_PUBLIC_API_URL=/api/v1`) |
| Frontend | Next.js em modo desenvolvimento (`npm run dev`, porta `3000`) sobre o **código do working tree** montado como *volume* |
| Backend | `php-fpm` + Laravel sobre `backend/` montado como *volume*; MySQL `8.0` com banco `gpros_r15` e migrations de `migrations-core` |
| Navegador | Chrome headless via **CDP** na porta `9351` (processo morto a cada rodada antes do *run*) |
| Viewport | 1600 × 1000 |
| Sessão | **Login real** por formulário (`POST /api/v1/auth/login`), sem token injetado |
| Fixtures | `fixtures.php` + `reset-fixtures.sh`: empresa **A** (administrador) e empresa **B** (administrador), usuário limitado `id 3`, perfil-alvo limpo a cada rodada |
| Leitura de banco | `docker exec … mysql -N -B` com **guarda** que aborta SQL não-`SELECT` (nenhuma escrita pelo driver) |
| Higiene | `node --check` no driver, `ast.parse` no `summary.py`, `curl 127.0.0.1:8199/login` e `docker ps \| grep r15` antes de cada rodada |

**Determinismo.** `reset-fixtures.sh` remove o perfil homólogo e as concessões dele antes de cada
execução, de modo que os `ids` de perfil avançam a cada rodada (nesta: perfil `13`, cópia `14`) sem
afetar as asserções — todas comparam **estado**, não `id` fixo.

## §3 — Matriz de cenários e resultado

| Cenário | Objetivo | Asserções | Situação |
| --- | --- | --- | --- |
| **R15-01** | Criação de perfil com matriz pela tela | 17/17 | **NÃO OK** — bloqueado por `D-R15-01` |
| **R15-02** | Edição pelo contrato composto (metadados + matriz) | 17/17 | **APROVADO** |
| **R15-03** | Desativação de perfil pela tela | 10/10 | **APROVADO** |
| **R15-04** | Reativação de perfil pela tela | 9/9 | **APROVADO** |
| **R15-05** | Revogação de permissão tem efeito real para o usuário do perfil | 16/16 | **APROVADO** |
| **R15-06** | Reconcessão devolve o acesso ao usuário do perfil | 7/7 | **APROVADO** |
| **R15-07** | Auditoria das operações de perfil e matriz | 14/14 | **APROVADO** |
| **R15-08** | Isolamento multiempresa do contrato de Perfis | 11/11 | **APROVADO** |
| **R15-09** | Falha de validação não deixa escrita parcial | 14/14 | **APROVADO** |
| **R15-10** | Contratos legados de Perfis continuam funcionando | 23/23 | **APROVADO** |
| **HIGIENE** | Higiene da rodada | 6/6 | **APROVADO** |

**Totais:** `10/11` cenários · `144/144` asserções · `13` capturas · `208 s` ·
`36` escritas (`POST`/`PUT`/`DELETE`) todas esperadas · `12` respostas 4xx (`403` ×2, `404` ×4,
`422` ×6) todas intencionais · `0` erros 5xx · `0` erros fatais de console.

> **Leitura do `R15-01`:** as **17 asserções passam** — inclusive as que provam que o `POST` foi
> enviado, que o perfil nasceu ativo, com autor e persistido. O cenário é marcado **NÃO OK** por uma
> asserção de **estado de tela + payload**: era esperado `24` módulos no payload e `24` linhas
> persistidas, e o observado foi **`1`** — exatamente o tamanho da matriz que o usuário conseguiu
> tocar. É o defeito `D-R15-01` (`§5`).

## §4 — O que cada cenário provou

### 4.1 R15-02 — edição pelo contrato composto

Um único `PUT /api/v1/groups/{id}/profile` → `200`, **sem** `PUT /groups/{id}` legado e **sem**
`PUT /groups/{id}/permissions` (`0` e `0` chamadas por rota). Metadados persistidos (nome
`R15 Perfil Operacao (editado)`, descrição), matriz **inteira preservada** (`24` linhas vivas — sem
revogação por omissão), `Clientes` ganhou `can_create` e **manteve** `can_view`, e a API devolve
`is_overridden = true` para o escopo concedido.

### 4.2 R15-03 / R15-04 — ciclo de vida do perfil

Desativar grava `is_active = 0` **sem tocar a matriz** (`24` linhas antes e depois, concessões
intactas), `GET /groups?include_inactive=1` devolve o perfil com `is_active = false`,
`GET /groups` **sem** o parâmetro não o devolve, e a lista mostra o selo **Inativo** com aviso
`1 perfil inativo`. Reativar devolve `is_active = 1`, a matriz e a concessão de `Clientes`
sobrevivem ao ciclo, a lista volta a **Ativo** e o aviso de inativos desaparece.

### 4.3 R15-05 / R15-06 — revogação e reconcessão com efeito real (R06)

É o cenário de regressão do **F3-SC-R06** rodado pela **interface**, e não pelo serviço:

| Prova | Observado |
| --- | --- |
| Tela desmarca as 4 colunas de `Clientes` | `[false, false, false, false]` (via `clearRow`, ordem 3 → 0) |
| `PUT /groups/{id}/profile` | exatamente `1`, resposta `200` |
| Linha do escopo continua **viva** | `4` (negação gravada, **não** *soft delete*) |
| `can_view` / `can_create` no banco | `0` / `0` |
| Matriz não perdeu linhas | `24` |
| Usuário do perfil em `GET /customers` | **`403`** |
| Usuário do perfil em `GET /groups` | **`403`** (perfil não tem `users.perfis`) |
| `/me/modules` e menu lateral | `commercial.customers` **deixa** de aparecer; `/clientes` **sai** do menu |
| Administrador na mesma chamada | **`200`** (a negação é do perfil, não global) |

A reconcessão (`R15-06`) remarca `Visualizar`, grava `can_view = 1` e devolve `200` em
`GET /customers`, o módulo em `/me/modules` e o link `/clientes` no menu — provando a faceta de
**escrita** da correção do R06 (`restore()` explícito) **pela tela**, não só pela API.

### 4.4 R15-07 — auditoria

`8` eventos para o perfil: `1` `group.created` + `3` `group.updated` (edição, desativar, reativar) +
`4` `group_permissions.updated` (criação + 3 gravações). Todos com `company_id` da empresa A,
`user_id` do administrador, `origin = api` (B0.1) e IP registrado. A criação não tem estado anterior
e registra o posterior; as alterações registram **antes e depois**; todos os eventos de matriz citam
o escopo de `Clientes`; **`3`** com o escopo concedido e **`1`** com a **revogação explícita**
registrada — a negação fica auditada. O `after_json` é comparado **estruturalmente**
(`JSON.parse` + `modules.find(module_slug === 'commercial.customers')`), nunca por substring, porque
o JSON do MySQL usa `": "` e o substring daria falso positivo.

### 4.5 R15-08 — isolamento multiempresa

Empresa B lista **apenas** os próprios perfis e lê o próprio perfil (`200`); `GET /groups/{id}` e
`GET /groups/{id}/permissions` de um perfil da empresa A respondem **`404`**, e
`PUT /groups/{id}/profile` cruzado também **`404`**. O `PUT` com matriz vazia responde **`422`** — a
validação (`required` em `permissions`) roda **antes** da checagem de escopo, e por isso a sonda de
vazamento precisa enviar payload contratualmente válido para alcançar o `404`; ambas as respostas
são asserções separadas. Ao fim: nome, `is_active`, as `24` linhas da matriz da empresa A intactos,
**`0`** eventos de auditoria cruzados e o perfil da empresa A ausente da lista de B.

### 4.6 R15-09 — validação sem escrita parcial

`module_id` inexistente → `422` apontando o item da matriz; nome duplicado → `422` apontando `name`;
matriz ausente → `422` apontando `permissions`. Depois das três tentativas: nome, `24` linhas,
`1` concessão e flags `["1","0","0","0"]` **inalterados**. A tela também foi exercitada: tentou
salvar o nome duplicado (`1`), recebeu `422`, exibiu o erro e **não** gravou o nome inválido.

### 4.7 R15-10 — contratos legados

`GET /groups/{id}` `200` com nome canônico; `PUT /groups/{id}` legado `200` atualizando o nome **sem
tocar a matriz** (`24` linhas, `1` concessão); `POST` e `PUT /groups/{id}/permissions` `200`
reenviando a matriz inteira **sem alterar** estado nem perder concessão; `POST /groups/{id}/duplicate`
`201` gerando cópia com `id` próprio, nome derivado, matriz inteira (`24`) e concessões; exclusão de
perfil com usuário vinculado **`422`** (recusa correta, com original e matriz intactos) e exclusão da
cópia `200`, seguida de `404` — com `1` evento de auditoria para a duplicação e `1` para a exclusão.

### 4.8 Higiene

Nenhuma escrita fora de `groups`/`users`/`auth`; nenhuma resposta `5xx`; nenhum erro fatal de
console; ao final, o perfil homologado tem a matriz completa (`24`) e o usuário limitado continua
vinculado (`user 3 → group 11`), permitindo reinspeção do ambiente após a rodada.

## §5 — Defeito `D-R15-01` — `/perfis/novo` não inicializa a matriz

> **Status: CORRIGIDO.** Correção aplicada e validada em `docs/reports/GRAF-COM-B1-F3-SC-R15-FIX01-relatorio.md`
> (projeção única `PermissionMatrixModulePresenter`, usada por `GET /api/v1/modules` e pelo Cpanel; defesa em
> profundidade na tela; `R15-01` reexecutado com **17/17** e **24/24** linhas persistidas). As seções 5.1–5.4
> ficam como **diagnóstico histórico** do defeito.

### 5.1 Comportamento observado × esperado

| | Observado | Esperado |
| --- | --- | --- |
| Aviso na tela | `Cannot read properties of undefined (reading 'can_view')` | nenhum aviso |
| Linhas desenhadas na matriz | `22` | `22` |
| Módulos no payload do `POST /groups` | **`1`** | `24` |
| Linhas de matriz persistidas | **`1`** | `24` |

O `POST /groups` responde **`201`**, o perfil nasce ativo, com autor (`created_by`) e aparece na
lista como **Ativo / 0 usuários** — ou seja, **o defeito é silencioso do ponto de vista de status
HTTP**: o perfil é criado com uma matriz **parcial**, contendo apenas os escopos que o usuário
tocou na tela.

**Impacto.** Um perfil criado por essa tela nasce concedendo **quase nada** (no cenário: somente
`Clientes > Visualizar`). Qualquer usuário vinculado a ele recebe `403` nos demais módulos e não vê
os itens correspondentes no menu. O defeito é **recuperável** — reabrir o perfil e salvar grava a
matriz inteira, porque o caminho de **edição** usa outro endpoint e outro formato (`§5.3`) —, mas o
estado criado está errado e o usuário foi exposto a uma mensagem técnica de JavaScript.

### 5.2 Reprodução

1. `reset-fixtures.sh`; login real como administrador da empresa A.
2. `/perfis` → **Novo Perfil**.
3. Preencher nome/descrição e marcar **`Clientes > Visualizar`**.
4. Salvar e observar: alerta de erro técnico no topo do formulário; `POST /groups` `201`.
5. No banco: `group_module_permissions` tem **1** linha para o novo perfil (esperado `24`).

### 5.3 Causa-raiz (rastreada até a linha)

O defeito é de **contrato entre endpoint e tela**, não do editor:

| # | Arquivo:linha | Papel |
| --- | --- | --- |
| 1 | `backend/app/Modules/Permissions/Controllers/ModuleController.php:19-29` | `GET /api/v1/modules` devolve `permissionMatrixModules($companyId, true)` **cru** (modelos Eloquent): **não** existe a chave `permissions` nem `is_overridden` |
| 2 | `frontend/services/groupService.ts:18-32` e `:111-113` | o tipo `PermissionMatrixModuleItem` declara `permissions` (`can_view\|can_create\|can_update\|can_delete`) e `is_overridden` como **obrigatórios**, e `listPermissionModules()` apenas repassa `response.data.data` — o *cast* implícito impede o TypeScript de acusar a divergência |
| 3 | `frontend/app/(main)/perfis/[id]/page.tsx:11-22` | `emptyPermissionState()` lê `module.permissions.can_view` **sem guarda** → `TypeError` |
| 4 | `frontend/app/(main)/perfis/[id]/page.tsx:87-89` | no caminho de **criação** (`id === 'novo'`): `setModules()` **executa**, `setPermissionState(emptyPermissionState(...))` **lança** → `permissionState` fica `{}` |
| 5 | `frontend/app/(main)/perfis/[id]/page.tsx:90-91` e `:190` | o `catch` grava `err.message` em `setError`, e o `alert alert-danger` exibe a **mensagem crua do JavaScript** ao usuário |
| 6 | `frontend/app/(main)/perfis/[id]/page.tsx:100-110` | `permissionList` deriva o payload de `Object.values(permissionState)` → com `{}`, só entram os módulos alternados na tela: **1** no cenário |

Por que a **edição** funciona: o caminho `isEdit` (`page.tsx:75-84`) usa
`groupService.getGroupPermissions()` → `GET /groups/{id}/permissions`, cujo envelope (`group` +
`modules`) **é** produzido por `PermissionService::permissionMatrixForGroup()` e **inclui**
`permissions` e `is_overridden` — por isso `R15-02` passa e a matriz de `24` linhas é regravada
corretamente.

**A prova de que o mapeamento existia e se perdeu no endpoint de tenant:** o endpoint
**equivalente** do Cpanel, `backend/app/Modules/Cpanel/Controllers/GroupTemplateController.php:71-92`,
usa o **mesmo** `permissionMatrixModules()` e projeta cada módulo no formato exato esperado pelo
editor, com os 4 flags em `false` e `is_overridden: false` — é a receita que falta em
`ModuleController::index`.

### 5.4 Correção recomendada (não aplicada nesta rodada)

**A. Contrato (preferida, obrigatória para fechar o defeito).** Fazer `ModuleController::index`
projetar cada módulo no mesmo formato de `GroupTemplateController::modules()` (flags em `false`,
`is_overridden: false`), de preferência **extraindo** essa projeção para um *presenter* único em
`PermissionService` (ou um API Resource) usado pelos **dois** controllers — elimina a duplicação e
impede que os formatos voltem a divergir. É aditivo: `listPermissionModules()` é o **único**
consumidor do endpoint e já espera este formato.

**B. Defensivo (complementar).** Trocar as 4 leituras de `emptyPermissionState`
(`page.tsx:16-19`) por `module.permissions?.can_view ?? false` etc., para que a tela degrade para
"matriz vazia" em vez de `TypeError`. Complementa A; **não** substitui — sozinho, manteria a tela
"funcionando" sobre um contrato errado.

**C. Teste de contrato (fecha a lacuna).** Nenhum dos três testes que batem no endpoint olha o
**shape do item**: `backend/tests/Feature/PermissionsModuleTest.php:339-358` assere **somente**
`assertJsonStructure(['data'])`, e `ProductiveMenuIntegrationTest.php:241-246` / `:292-297` só
verificam presença/ausência de `slug` (filtro por serviço contratado). Foi exatamente essa frouxidão
que deixou o defeito passar. O teste deve asserir `permissions.can_view`, `can_create`, `can_update`,
`can_delete`, `is_overridden`, `is_permissionable` e `level` — e o `R15-01` deve ser reexecutado como
critério de aceite da correção.

> Nenhuma dessas alterações foi feita: a rodada é de homologação (`§1.3`).

## §6 — Observações (não bloqueiam)

### 6.1 `O-R15-01` — desmarcar "Visualizar" com "Registrar" marcado é revertido sem aviso

No `PermissionMatrixEditor`, `normalizeRule()` reacende `can_view` sempre que `can_create`,
`can_update` ou `can_delete` estiver marcado. Com a linha em `[Visualizar, Registrar]`, desmarcar
**Visualizar** volta a `true` — e a regra **não é comunicada** na tela. A sonda registrou
`immediate = true` e `settled = true` (após o ciclo de render) e as flags `[true, true, false, false]`
**idênticas** antes e depois da tentativa. A única forma de chegar a
`[false, false, false, false]` é desmarcar de 3 → 0 (`clearRow`), como o `R15-05` faz.

**Avaliação:** a regra é **coerente** (não faz sentido conceder "Registrar" sem "Visualizar") e não
gera estado inconsistente no banco — o efeito é apenas de **percepção**: o clique parece "não
funcionar". Sugestão (produto): desabilitar "Visualizar" quando qualquer ação estiver marcada, ou
exibir a nota `Visualizar é implicado por Registrar/Editar/Excluir`.

### 6.2 `O-R15-02` — mensagem de validação chega em inglês

O `422` de nome duplicado renderiza `The name has already been taken.` na tela. O backend **não
possui** diretório de tradução (`backend/lang/` e `backend/resources/lang/` inexistentes), então o
Laravel responde no *locale* padrão (inglês), e a tela exibe `err.response.data.message` **sem
traduzir** (`page.tsx:91`). O comportamento funcional está correto — `422` antes de qualquer
escrita — e por isso é observação, não defeito. Sugestão: publicar `lang/pt_BR/validation.php`
**ou** mapear os códigos de erro no frontend.

## §7 — Evidências

| Artefato | Conteúdo | Versionável |
| --- | --- | --- |
| `r15-qa.mjs` (64.947 bytes) | driver CDP: 11 cenários, login real, banco somente leitura, expectativa externa | **sim** |
| `r15-qa.json` (97.868 bytes) | resultado estruturado **bruto**: `checks` (por cenário, com asserções e notas), `defects`, `observations`, `httpErrors`, `writes`, `screenshots` — **contém, em `apiCalls[].body`, o corpo dos 9 `POST /auth/login` com `email` + `password`** | **não** — preservado apenas no disco local e excluído por `.git/info/exclude`; SHA-256 `3abe5214896ae3d12e42a7f8c2ce7d2838b333f39c31b98506571e7ec89564e2` |
| `r15-qa.sanitized.json` (98.509 bytes) | **mesma** execução, com o valor de `password` substituído pelo marcador `<REDACTED_BY_R15_DOC01>` nos 9 corpos de login e um bloco `_sanitization` (documento, `originalSha256`, contagem de substituições, política de retenção) | **sim** — esta é a evidência de registro; cenários, requisições, status, asserções, defeitos, observações, escritas e capturas **idênticos** ao original (`11` checks, `144` asserções, `1` defeito, `2` observações, `36` escritas, `13` capturas, `200` `apiCalls`, `12` 4xx) |
| `summary.out` | resumo legível: totais, defeitos × observações, erros HTTP agrupados, escritas por rota, bloco `CHECKS` com `bloqueado por:` | **sim** |
| `assercoes-por-cenario.txt` | **todas** as 144 asserções, com observado × esperado (gerado por `dump_checks.py`) | **sim** |
| `r15-run.log` | log da execução (208 s) | **não** — `.gitignore:62:*.log` (ver `R15-P04`) |
| `reset-fixtures.sh` · `fixtures.php` | preparação determinística das empresas A/B e do usuário limitado (senha lida de variável de ambiente, sem literal) | **sim** |
| `docker-compose.r15.yml` | stack isolada `gpros-grafica-r15` (credenciais por `${VAR:?}`, sem literal no arquivo) | **sim** |
| `summary.py` · `dump_checks.py` | pós-processamento do resultado | **sim** |
| `01`…`13` `.png` | capturas 1600 × 1000: novo perfil, criado/listado, edição, editado, inativo, reativado, revogado, limitado sem `Clientes`, reconcedido, limitado com `Clientes`, empresa B, **erro na tela**, estado final | **sim** |

> **Correção R1 (`DOC01`).** Em R0 esta seção listava `r15-qa.json` como evidência versionada. A
> auditoria de `DOC01` encontrou **credenciais de teste** (9 corpos de login) nesse arquivo: o bruto
> passou a ficar **fora do versionamento** e a evidência de registro passou a ser a **cópia
> sanitizada**. A tabela de manifestos completa está em
> `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-DOC01/manifesto-candidatos.txt`.

## §8 — Higiene da rodada

| Métrica | Valor | Leitura |
| --- | --- | --- |
| Escritas (`POST`/`PUT`/`DELETE`) | `36` | todas esperadas: `PUT /groups/13/profile` ×11, `login` ×9, `logout` ×8, `POST /groups` ×1, `PUT /users/3` ×1, `PUT /groups/13` ×1, `POST`/`PUT /groups/13/permissions` ×1+1, `duplicate` ×1, `DELETE /groups/13` ×1, `DELETE /groups/14` ×1 |
| Respostas 4xx | `12` | `403` ×2 (negação provada), `404` ×4 (isolamento, exclusão, leitura pós-exclusão), `422` ×6 (validação e recusa de exclusão) — **todas intencionais** |
| Respostas 5xx | `0` | — |
| Erros fatais de console | `0` | os `12` erros de console são os *Failed to load resource* das 4xx acima |
| Escritas fora de `groups`/`users`/`auth` | `0` | banco de `dev` não consultado; `mysql` do driver apenas `SELECT` |
| Estado final | matriz `24` linhas; usuário limitado vinculado ao perfil | ambiente inspecionável após a rodada |

## §9 — Pendências

| ID | Pendência | Origem |
| --- | --- | --- |
| **R15-P01** | **Corrigir `D-R15-01`** (opções A + B de `§5.4`) e **reexecutar `R15-01`** como critério de aceite — **FECHADA** pelo `GRAF-COM-B1-F3-SC-R15-FIX01` (`R15-01` 17/17) | `§5` |
| **R15-P02** | Endurecer os testes do endpoint `/api/v1/modules` para asserirem o **shape do item** (`permissions.*`, `is_overridden`) — hoje só `assertJsonStructure(['data'])` e presença de `slug` — **FECHADA** pelo `GRAF-COM-B1-F3-SC-R15-FIX01` (helper `assertPermissionMatrixCatalog` + teste de matriz completa + regressão do Cpanel) | `§5.4-C` |
| **R15-P03** | Decidir produto sobre `O-R15-01` (desabilitar "Visualizar" × nota explicativa) | `§6.1` |
| **R15-P04** | `.log` brutos não versionados (`*.log` no `.gitignore`) — mesma pendência do `R07-P02`; considerar exceção para `r15-run.log` | `§7` |
| **R15-P05** | Traduções pt-BR (`O-R15-02`) — `lang/pt_BR/validation.php` ou mapeamento no frontend | `§6.2` |
| **R15-P06** | *Working tree* com **198** entradas não commitadas (**184** não rastreadas em bloco + **14** `M`) — separar o commit desta fase do das anteriores; o índice está **vazio** (nada preparado) | `§0` |
| **R15-P07** | O driver depende da stack `gpros-grafica-r15` em `127.0.0.1:8199` e do Chrome em `:9351`; documentar o *runbook* de subida para a próxima rodada | `§2` |
| **R15-P08** | **Segredos nas evidências — FECHADA** pelo `GRAF-COM-B1-F3-SC-R15-DOC01`: o `r15-qa.json` bruto continha o corpo dos **9** `POST /auth/login` com `password`; o bruto saiu do versionamento (`.git/info/exclude`, local) e a evidência de registro passou a ser `r15-qa.sanitized.json` (mesma execução, `password` → `<REDACTED_BY_R15_DOC01>`, métricas idênticas). Nenhum JWT/`Bearer`/`Authorization`/cookie existia nas evidências | `§7` |
| **R15-P09** | O sanitizador que gerou as cópias **não está versionado** (executado a partir de `/tmp`); sem ele, uma nova rodada precisará reimplementar a redação — avaliar versionar o script como utilitário de QA (fora de `frontend/`) na próxima fase | `DOC01 §4` |
| **R15-P10** | A exclusão dos brutos vive em **`.git/info/exclude`**, que é **local do clone**: outro clone que reexecute a R15 precisa repetir a exclusão (não foi adicionada regra ao `.gitignore` versionado para não publicar o caminho das credenciais) | `DOC01 §4` |

## §10 — Veredito

**HOMOLOGADO COM 1 DEFEITO BLOQUEANTE EM `/perfis/novo` (`D-R15-01`).**

- Os **9 cenários restantes** e a **higiene** passam integralmente: **144/144 asserções**, sem erro
  5xx, sem escrita fora de escopo, sem erro fatal de console.
- O núcleo do **R06/R07 está homologado pela interface**: revogar pela tela grava **negação viva**
  (`can_view = 0`), o usuário do perfil recebe **`403`** e perde o item de menu, e a reconcessão
  devolve `200` e o menu — com a **revogação auditada** (`R15-07`).
- O **isolamento multiempresa** responde `404` nos dois sentidos e **`0`** eventos cruzados.
- O **defeito** está em outro ponto, e é de **contrato entre `GET /api/v1/modules` e a tela de
  criação**: a matriz nasce vazia, o perfil é criado com **1 de 24** módulos e o usuário vê uma
  mensagem técnica de JavaScript. Causa-raiz rastreada até a linha (`§5.3`), com correção
  recomendada em três frentes (`§5.4`) — **não aplicada** nesta rodada por ser de homologação.

**Nenhum** arquivo de código, teste, migration, seeder, dependência, configuração ou `frontend/` foi
alterado; **nenhuma** suíte/build executada; **sem** commit, push, deploy ou build. Banco de `dev`
**não** consultado. Artefatos de evidência em `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/` — o **JSON
bruto** permanece apenas local e a **evidência de registro** é `r15-qa.sanitized.json` (§7, correção R1).

### 10.1 Adendo — veredito de fechamento (pós-`FIX01`)

Com a correção de `D-R15-01` (`docs/reports/GRAF-COM-B1-F3-SC-R15-FIX01-relatorio.md`), a rodada de homologação
passa a **11/11 cenários · 144/144 asserções · `DEFEITOS DE PRODUTO: 0`**, com suíte oficial
**unit 31/409 · feature 317/5.963 · full 348/6.372** (`steps_failed=0`). Veredito atualizado:
**HOMOLOGADO** — restam apenas as observações `O-R15-01` (`R15-P03`) e `O-R15-02` (`R15-P05`), que não
bloqueiam.

### 10.2 Status final consolidado (R1)

| Critério | Valor |
| --- | --- |
| Cenários aprovados | **11/11** (R15-01 aprovado após o `FIX01`, 17/17 asserções próprias) |
| Asserções | **144/144** |
| Defeitos de produto | **0** |
| Observações | **2** (`O-R15-01` → `R15-P03`; `O-R15-02` → `R15-P05`), não bloqueiam |
| Suíte oficial (após `FIX01`) | **unit 31/409 · feature 317/5.963 · full 348/6.372**, `steps_failed=0 suite_exit=0` |
| `tsc --noEmit` (após `FIX01`) | exit **0** |
| Escritas não intencionais | **0** · 5xx **0** · erros fatais de console **0** |
| Evidência de registro | `r15-qa.sanitized.json` (bruto apenas local) |

## §11 — Revisão documental R1 (`GRAF-COM-B1-F3-SC-R15-DOC01`)

Consolidação **exclusivamente documental**: nenhum resultado medido foi reescrito, nenhum arquivo de
produto, teste, migration, seeder, dependência, configuração ou `frontend/` foi tocado, e nada foi
commitado, enviado ou publicado.

### 11.1 Correções aplicadas a este documento

| # | Divergência encontrada | Correção aplicada |
| --- | --- | --- |
| 1 | §7 listava `r15-qa.json` (bruto, **com senhas de teste**) como evidência versionável | §7 passou a distinguir **bruto (não versionado)** × **`r15-qa.sanitized.json` (evidência de registro)**, com SHA-256 do original e contagem de substituições; `R15-P08` registrada como **fechada** |
| 2 | §0 declarava apenas `Revisão: R0` e um único veredito, sem o estado pós-`FIX01` | §0 ganhou **Status final (após FIX01)**, **Veredito R1** e a linha de **Revisão**, preservando os valores de R0 como históricos |
| 3 | §0 descrevia o JSON como “98 KB” e não citava `assercoes-por-cenario.txt` entre os artefatos criados | §0 corrigido com tamanhos exatos em bytes e a lista completa de artefatos |
| 4 | §10.1 registrava o adendo pós-`FIX01`, mas §10 não consolidava os números finais | nova **§10.2** com o status final medido (11/11 · 144/144 · 0 defeitos · suíte oficial · `tsc`) |
| 5 | §9 não refletia o estado real das pendências após `FIX01` e após a sanitização | `R15-P01`/`R15-P02` já constavam fechadas; `R15-P06` atualizada para **198** entradas; **`R15-P08`** (segredos, fechada), **`R15-P09`** (sanitizador não versionado) e **`R15-P10`** (exclusão local no clone) acrescentadas |
| 6 | §10 dizia “Artefatos versionados” sem ressalva sobre o bruto | §10 passou a dizer “artefatos de evidência”, com a distinção bruto × sanitizado |

### 11.2 O que **não** foi alterado

- §2–§6 (ambiente, matriz de cenários, o que cada cenário provou, o defeito `D-R15-01` e as observações)
  permanecem **byte a byte** como medidos em R0;
- §8 (higiene da rodada: 36 escritas, 12 4xx, 0 5xx, 0 erro fatal de console) intacta;
- nenhum número de teste, asserção, captura, tempo ou versão de suíte foi reescrito.

### 11.3 Rastreabilidade da sanitização

| Item | Valor |
| --- | --- |
| Bruto `r15-qa.json` | `97.868` bytes · SHA-256 `3abe5214896ae3d12e42a7f8c2ce7d2838b333f39c31b98506571e7ec89564e2` · **não versionado** |
| Sanitizado `r15-qa.sanitized.json` | `98.509` bytes · SHA-256 `9c1326a02f88cadc2603c5da1d358112b25deb5953ed7cbbf023dfd8984fd3d8` |
| Substituições | **9** (uma por corpo de `POST /auth/login`), placeholder `<REDACTED_BY_R15_DOC01>` |
| Preservação | estrutura **idêntica** ao original redigido (comparação profunda) e métricas iguais: `11` checks · `144` asserções · `1` defeito · `2` observações · `36` escritas · `13` capturas · `200` `apiCalls` · `12` 4xx |
| Segredos remanescentes na cópia | **0** |

Evidência: `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-DOC01/sanitizacao-sha.txt`.
