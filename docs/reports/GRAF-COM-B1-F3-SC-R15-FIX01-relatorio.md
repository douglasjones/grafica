# GRAF-COM-B1-F3-SC-R15-FIX01 — correção do contrato `GET /api/v1/modules` (D-R15-01)

**Documento:** relatório de entrega · **Fase:** GRAF-COM-B1-F3-SC-R15-FIX01
**Produto:** GPROS Gráfica · **Data:** 6 de novembro de 2026 · **Revisão:** **R1** (R0 = correção; R1 = consolidação documental `GRAF-COM-B1-F3-SC-R15-DOC01`)
**Branch:** `main` · **HEAD de R0:** `a6fbaea5395e524903191af73b6df4ebf3cb6ecb` · **HEAD desta revisão:** `cd88134d885fcaa83ca31ef4c6ff88b397f3d7f6` · **Commit nesta rodada:** não · **Push/deploy:** não
**Ambiente de teste:** container oficial `gpros-grafica-runtime:local` (rede `gpros_grafica_tests_network`) · **Homologação:** stack isolada `gpros-grafica-r15` em `http://127.0.0.1:8199`
**Defeito corrigido:** `D-R15-01` — `/perfis/novo` não inicializa a matriz e grava **1** de **24** módulos
**Documento de origem:** `docs/reports/GRAF-COM-B1-F3-SC-R15-relatorio.md` (§5, `R15-P01`/`R15-P02`)

## §0 — Controle do documento

| Item | Situação |
| --- | --- |
| Objetivo | Fechar **`D-R15-01`**: fazer o `GET /api/v1/modules` devolver o catálogo **no formato da matriz de permissões**, de modo que a criação de Perfil pela tela inicialize a matriz inteira e o `POST /groups` persista **uma linha por módulo do catálogo** |
| Tipo de entrega | **Correção de produto** (contrato de API) + **testes de contrato/regressão** + **reexecução do `R15-01`** como critério de aceite |
| Arquivo criado | `backend/app/Modules/Permissions/Support/PermissionMatrixModulePresenter.php` (70 linhas) |
| Arquivos alterados | `ModuleController.php` (+25/−) · `GroupTemplateController.php` (−41 de duplicação) · `frontend/app/(main)/perfis/[id]/page.tsx` (+61/−) · `PermissionsModuleTest.php` (+181) · `CpanelGroupTemplateTest.php` (+60) |
| `git diff --stat` dos 5 alterados | **5 files changed, 322 insertions(+), 46 deletions(-)** |
| Migration / seeder / schema | **não** — nenhuma migration, nenhum `UPDATE` de dados, `dev` nunca consultado |
| Dependência nova | **não** (`composer.json` / `package.json` intocados) |
| Contrato público | **aditivo no que importa**: `GET /api/v1/modules` passa a emitir `permissions{4 flags}` + `is_overridden` por módulo (mesmo envelope de `GET /groups/{id}/permissions`); os campos crus do model (`created_at`, `updated_at`, `route`, `order`, …) deixam de ser publicados — **nenhum consumidor os lia** (§3.5) |
| Semântica de autorização | **intocada** — `PermissionService` **não** foi modificado nesta rodada (SHA-256 idêntico antes/depois dos controles negativos, `restauracao-sha.txt`) |
| Testes | **15/502** (`PermissionsModuleTest`) + **4/430** (`CpanelGroupTemplateTest`); suíte oficial **unit 31/409 · feature 317/5.963 · full 348/6.372**, `steps_failed=0 suite_exit=0` |
| Controles negativos | **NC-1** e **NC-2** — ambos falham de forma inequívoca; código restaurado **byte a byte** (SHA-256 idêntico) |
| Homologação em navegador | `R15-01` **17/17**; rodada completa **11/11 cenários · 144/144 asserções · 0 defeitos** |
| `tsc --noEmit` | exit **0** (reexecutado ao final da fase) |
| Commit / push / deploy / build | **não** |
| Veredito | **CONCLUÍDO (FIX01)** — `D-R15-01` corrigido, `R15-P01` e `R15-P02` fechadas; **STOP** para homologação da Engenharia |
| Revisão | **R0** = correção do contrato (§1–§6 preservados como registro histórico). **R1** = consolidação documental `GRAF-COM-B1-F3-SC-R15-DOC01`: corrige a **mensagem de erro implementada** (§3.4 — o texto real é `"Não foi possível carregar o perfil. Verifique sua conexão e tente novamente."` e a `message` do backend é preservada), troca a evidência de registro pelo **JSON sanitizado** (§7, `FIX01-P09`), atualiza a contagem do *working tree* (§8, `FIX01-P08`), corrige o **estado do repositório** e a **mensagem de commit efetiva** (§9.2/§9.3). **Nenhum resultado de teste ou de homologação foi reescrito.** |

## §1 — Objetivo, escopo e limites

### 1.1 O que foi pedido

Corrigir **apenas** `D-R15-01`, o defeito que a rodada `GRAF-COM-B1-F3-SC-R15` classificou como bloqueante: a
tela `/perfis/novo` **não inicializa a matriz de permissões**, exibe uma mensagem técnica de JavaScript ao
usuário e o `POST /groups` leva **somente** os módulos tocados à mão — no cenário medido, **1** de **24**. O
critério de aceite é a **reexecução do `R15-01`** no mesmo driver CDP da rodada original.

### 1.2 O que ficou fora do escopo (por decisão)

| Item | Situação |
| --- | --- |
| `O-R15-01` (desmarcar "Visualizar" é revertido sem aviso) | **aberto** — decisão de produto (`R15-P03`) |
| `O-R15-02` (mensagem de validação em inglês) | **aberto** — `lang/pt_BR` ou mapa no frontend (`R15-P05`) |
| `R15-P04` / `R15-P07` (`.log` não versionados · runbook da stack) | **aberto** — sem impacto nesta correção |
| `R06` / `R07` (revogação explícita, `restore()`) | **intocados** — nenhuma linha de `PermissionService` alterada |
| F4 do GRAF-COM-B1 | **não iniciado** |

### 1.3 Regra de trabalho aplicada

Toda alteração de produto foi acompanhada de **prova independente**:

1. teste de contrato que olha o **shape** do item, não apenas a presença de `data`;
2. teste de integração que reproduz o caminho da tela (catálogo → payload → persistência → matriz de edição);
3. **dois controles negativos** com restauração provada por **SHA-256**;
4. **homologação em navegador real** no mesmo banco isolado da rodada original (`groups.id = 15`).

## §2 — Causa-raiz confirmada

O defeito é de **contrato entre endpoint e tela**, não do editor de matriz. Cadeia completa, rastreada até a linha:

| # | Arquivo | Papel no defeito |
| --- | --- | --- |
| 1 | `backend/app/Modules/Permissions/Controllers/ModuleController.php` (estado em `HEAD`) | `GET /api/v1/modules` devolvia `permissionMatrixModules($companyId, true)` **cru** — model Eloquent, **sem** `permissions` e **sem** `is_overridden` |
| 2 | `frontend/services/groupService.ts` (`PermissionMatrixModuleItem`) | o tipo declara `permissions` (`can_view`/`can_create`/`can_update`/`can_delete`) e `is_overridden` como **obrigatórios**; o *cast* implícito de `response.data.data` impedia o TypeScript de acusar a divergência |
| 3 | `frontend/app/(main)/perfis/[id]/page.tsx` (`emptyPermissionState`) | lia `module.permissions.can_view` **sem guarda** → `TypeError` |
| 4 | idem, ramo `id === 'novo'` | `setModules()` executava; `setPermissionState(emptyPermissionState(...))` **lançava** → `permissionState` permanecia `{}` |
| 5 | idem, `catch` + `<div className="alert alert-danger">` | publicava `err.message` cru: `Cannot read properties of undefined (reading 'can_view')` |
| 6 | idem, `permissionList` | deriva o payload de `Object.values(permissionState)` → com `{}`, só entram os módulos alternados à mão: **1** |

**Por que a edição funcionava:** o ramo `isEdit` usa `GET /groups/{id}/permissions`, cujo envelope
(`group` + `modules`) é produzido por `PermissionService::permissionMatrixForGroup()` e **já inclui** os quatro
flags e `is_overridden`. Existiam, portanto, **três formatos do mesmo catálogo**: o do tenant
(`ModuleController`, cru), o do Cpanel (`GroupTemplateController::modules()`, projetado à mão) e o da matriz por
grupo (`permissionMatrixForGroup`, o único correto). A correção elimina a divergência na **fonte**.

### 2.1 Evidência do defeito (antes)

`summary.out` da rodada R0 e `assercoes-por-cenario.txt` (`docs/reports/evidence/GRAF-COM-B1-F3-SC-R15/`):

| Observável | Valor medido em R0 |
| --- | --- |
| Cenários aprovados | **10/11** |
| `R15-01` | **reprovado** — 16/17 asserções |
| Mensagem na tela | `Cannot read properties of undefined (reading 'can_view')` |
| Módulos no payload do `POST /groups` | **1** (esperado 24) |
| Linhas em `group_module_permissions` para o grupo criado | **1** |
| Defeitos de produto | **1** (`D-R15-01`) |

## §3 — Correção aplicada

### 3.1 Projeção única — `PermissionMatrixModulePresenter` (novo, 70 linhas)

`backend/app/Modules/Permissions/Support/PermissionMatrixModulePresenter.php` passa a ser a **única** definição
do formato "módulo do catálogo na matriz":

```php
[
    'id' => …, 'name' => …, 'slug' => …, 'parent_id' => …, 'level' => …,
    'is_permissionable' => …,
    'permissions' => ['can_view' => false, 'can_create' => false,
                      'can_update' => false, 'can_delete' => false],
    'is_overridden' => false,
]
```

- **Neutro por definição**: o catálogo **não tem concessão** — os quatro flags nascem `false` e
  `is_overridden` nasce `false` ("nada concedido, nada sobrescrito"). A concessão real continua sendo lida em
  `GET /groups/{id}/permissions` (`PermissionService::permissionMatrixForGroup`), que preenche os mesmos campos.
- `collection()` faz `map` + `values()`, **preservando** a ordem decidida em
  `PermissionService::permissionMatrixModules` (nível → ordem → nome) e garantindo lista JSON (nunca objeto
  indexado por id).
- `final`, sem estado, sem dependência de request/OAuth: testável e reutilizável pelos dois contratos.

### 3.2 `ModuleController::index` — tenant

```php
return response()->json([
    'data' => PermissionMatrixModulePresenter::collection(
        $this->permissionService->permissionMatrixModules(
            (int) $request->attributes->get('company_id'),
            true
        )
    ),
]);
```

**Nada mais mudou**: `BasePolicy::authorize($request)` continua sendo o portão (403 preservado), o recorte por
empresa continua vindo de `permissionMatrixModules($companyId, true)` (entitlement + `is_active` + nível ≤ 3) e
o envelope continua `{ data: [...] }`.

### 3.3 `GroupTemplateController` — Cpanel

`show()` e `modules()` passaram a **delegar** ao presenter; a projeção manual duplicada (bloco de 41 linhas que
montava o mesmo array com os quatro flags fixos) foi **removida**. Efeito: os dois contratos que devolvem o
catálogo **sem concessão** não podem mais divergir — a regressão `CpanelGroupTemplateTest`
(`test_group_template_contract_keeps_the_permission_matrix_projection`) trava exatamente isso.

### 3.4 `frontend/app/(main)/perfis/[id]/page.tsx` — defesa em profundidade

A tela não podia depender só do backend corrigido (cache/versão antiga da API, resposta parcial, contrato
futuro). Três mudanças, todas locais ao arquivo:

| Item | Antes | Depois |
| --- | --- | --- |
| Estado inicial da matriz | `module.permissions.can_view` direto | `emptyPermissionState()` tolerante: usa `permissions` quando existe e cai em `NO_PERMISSIONS` (4 flags `false`) quando não existe |
| Leitura de flags | acesso direto | helper `readPermissionFlags(module)` com fallback tipado — **nunca** lança |
| Mensagem de erro | `err.message` cru na tela | `loadErrorMessage(err)` (`page.tsx:56-64`): se a resposta trouxer `message` não vazia, **preserva a mensagem do backend**; qualquer outra falha (rede, `TypeError`) vira o texto de produto **`"Não foi possível carregar o perfil. Verifique sua conexão e tente novamente."`** — o detalhe técnico não chega ao usuário |

Sem mudança de comportamento de negócio: o payload continua sendo `modules: [{ module_id, can_view, … }]`
com **todos** os módulos do catálogo.

### 3.5 O que deliberadamente **não** mudou

| Item | Por quê |
| --- | --- |
| `PermissionService` (leitura ou escrita) | o defeito não estava na autorização; mexer ali colocaria em risco `R06`/`R07` (revogação explícita, `restore()`). O arquivo **não** aparece no `git status` desta rodada |
| `permissionMatrixForGroup()` | já estava correto e é a referência de formato |
| Payload de `POST /groups` e `PUT /groups/{id}/permissions` | contrato estável, consumido por `R15-02`/`R15-07` |
| Campos crus do model no `GET /modules` (`created_at`, `updated_at`, `route`, `order`, `is_active`, `company`…) | **auditoria de consumidores**: `grep` por `/modules` no `frontend/` → só dois pontos; `listPermissionModules` (tipado com os 8 campos do presenter) e `moduleService.getModules()` (tipagem legada, **sem nenhum consumidor** no app). Nenhum código lia os campos removidos. Registrado como `FIX01-P06` (candidato a remoção do método morto, fora do escopo) |
| `frontend/services/groupService.ts` | a tipagem **já** descrevia o formato correto; era o backend que divergia |

## §4 — Testes automatizados

### 4.1 Contrato do `GET /api/v1/modules`

`PermissionsModuleTest::test_modules_endpoint_returns_permission_matrix_catalog_for_active_company_modules`
(linha 349) — antes só asseria `data` como array. Agora valida o **shape completo** de **cada** item via o novo
helper `assertPermissionMatrixCatalog($catalog, $companyId)` (linha 692):

- `id`, `name`, `slug`, `parent_id`, `level`, `is_permissionable` presentes e tipados;
- `permissions` **existe** e tem exatamente as **4** chaves, todas `false` (`Módulo sem a chave permissions.` é
  a mensagem de falha do helper — ver NC-1);
- `is_overridden === false`;
- nenhum item sem `permissions`;
- contagem **igual à do recorte por empresa** (`permissionMatrixModules($companyId, true)`), **sem** número
  hardcoded (o teste acompanha o catálogo crescer — hoje 24);
- **ordem preservada** (`array_column($catalog,'id')` idêntico à fonte), garantindo o `values()` do presenter;
- chamada com **outra empresa** devolve **outro** recorte (isolamento + escopo).

### 4.2 Caminho da tela: criação com matriz completa

`PermissionsModuleTest::test_group_creation_persists_the_full_permission_matrix_from_the_modules_catalog`
(linha 590) reproduz **o que a tela faz**, no caminho de produto (login real + HTTP):

1. `GET /api/v1/modules` → monta o payload **a partir da resposta**, exatamente como
   `emptyPermissionState()` (nenhum módulo escrito à mão);
2. `POST /api/v1/groups` com `modules` = catálogo inteiro;
3. assere **uma linha viva por módulo do catálogo** (`assertSame(count($catalog), …)` → mensagem
   `A criação deve gravar uma linha de permissão por módulo do catálogo.`);
4. assere que `GET /groups/{id}/permissions` devolve **o mesmo tamanho** de matriz que o catálogo — ou seja, a
   tela de edição reabre com a matriz completa;
5. assere que módulos **não** tocados continuam semeados com os quatro flags `false` (persistidos, não omitidos).

### 4.3 Regressão do Cpanel

`CpanelGroupTemplateTest::test_group_template_contract_keeps_the_permission_matrix_projection` (linha 115) trava
a projeção de `GroupTemplateController::show()`/`modules()`: mesmas chaves, quatro flags `false`,
`is_overridden === false`, mesmos `id` na mesma ordem do catálogo do tenant. É o teste que impede a volta da
duplicação divergente.

### 4.4 Resultado dos testes direcionados (estado final, pós-restauração)

| Arquivo | Resultado |
| --- | --- |
| `tests/Feature/PermissionsModuleTest.php` | **OK (15 tests, 502 assertions)** |
| `tests/Feature/CpanelGroupTemplateTest.php` | **OK (4 tests, 430 assertions)** |

Evidência: `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/testes-direcionados.txt`.

### 4.5 Controles negativos

Nenhuma das duas mutações toca o `PermissionService` de forma permanente: ambas foram **restauradas por cópia do
backup** e conferidas por `diff -q` + `shasum -a 256`.

#### NC-1 — presenter ausente (reproduz o estado de `HEAD`)

`ModuleController.php` revertido ao estado do `HEAD` (grep confirmou **zero** ocorrências de
`PermissionMatrixModulePresenter` no arquivo), filtro
`test_modules_endpoint_returns_permission_matrix_catalog_for_active_company_modules`:

```
F                                                                   1 / 1 (100%)
1) Tests\Feature\PermissionsModuleTest::test_modules_endpoint_returns_permission_matrix_catalog_for_active_company_modules
Módulo sem a chave permissions.
Failed asserting that an array has the key 'permissions'.
/var/www/html/tests/Feature/PermissionsModuleTest.php:698
/var/www/html/tests/Feature/PermissionsModuleTest.php:369
FAILURES!
Tests: 1, Assertions: 10, Failures: 1.
```

**Leitura**: o teste **não é tautológico** — sem o presenter ele falha na primeira chave que o editor de matriz
exige. Evidência: `nc1-contrato.txt`.

#### NC-2 — perda silenciosa na escrita (reproduz `D-R15-01` no outro lado)

Mutante em `PermissionService::applyPermissionPayload`: módulo com os quatro flags `false` sofre `continue`
(não é persistido). Filtro `test_group_creation_persists_the_full_permission_matrix_from_the_modules_catalog`:

```
F                                                                   1 / 1 (100%)
1) Tests\Feature\PermissionsModuleTest::test_group_creation_persists_the_full_permission_matrix_from_the_modules_catalog
A criação deve gravar uma linha de permissão por módulo do catálogo.
Failed asserting that 1 is identical to 24.
/var/www/html/tests/Feature/PermissionsModuleTest.php:624
FAILURES!
Tests: 1, Assertions: 5, Failures: 1.
```

**Leitura**: `1 is identical to 24` é **a assinatura exata** do defeito reportado em `R15-01` — o teste de
integração pega a regressão mesmo que alguém "otimize" a escrita no futuro. Evidência: `nc2-escrita.txt`.

#### Restauração

| Arquivo | SHA-256 antes | SHA-256 depois |
| --- | --- | --- |
| `ModuleController.php` | `ca3c1976…ff87415d` | `ca3c1976…ff87415d` |
| `PermissionService.php` | `31a9623b…335f00d3` | `31a9623b…335f00d3` |
| `PermissionMatrixModulePresenter.php` | `82b05b4e…4d63a8e9` | `82b05b4e…4d63a8e9` |

`diff` entre os arquivos de hash: **vazio** (`SHA-IDENTICO`); `diff -q` contra os backups: **vazio**.
Evidência: `restauracao-sha.txt`. Depois da restauração os dois arquivos de teste voltaram a **15/502** e
**4/430** (§4.4).

#### Condição ambiental registrada (`FIX01-P07`)

A primeira execução do NC-1 rodou **dois** filtros de uma vez e o segundo quebrou por **deadlock do rate
limiter** no banco de testes:

```
testing.ERROR: SQLSTATE[40001]: Serialization failure: 1213 Deadlock found when trying to get lock;
SQL: insert ignore into `cache` (`key`, `value`, `expiration`) values (…:timer, …)
```

Não é efeito do mutante (o teste isolado falha em NC-1 e passa verde no estado final) e não há correção de
produto para isso nesta fase: é contenção do `cache` compartilhado do banco de testes. Registrado em
`nc1-matriz-completa-ambiente.txt` para não ser confundido com falha de contrato.

## §5 — Suíte oficial, lint e typecheck

### 5.1 Suíte oficial (`infrastructure/tests/run-suites.sh suites`)

| Suíte | Resultado |
| --- | --- |
| `unit` | **EXIT=0** · 22 s · **OK (31 tests, 409 assertions)** |
| `feature` | **EXIT=0** · 133 s · **OK (317 tests, 5.963 assertions)** |
| `full` | **EXIT=0** · 49 s · **OK (348 tests, 6.372 assertions)** |
| Fechamento | `steps_failed=0 suite_exit=0 suites_ran=1` |

Evidência: `suite-oficial.txt` (o `.log` bruto não é versionado — `FIX01-P02`).

### 5.2 Lint e tipos

| Verificação | Resultado |
| --- | --- |
| `php -l` nos 6 arquivos PHP tocados/criados | **No syntax errors detected** |
| `npx tsc --noEmit` (frontend) | **exit 0** |

### 5.3 Relação entre a suíte e o estado validado

A suíte foi executada **antes** dos controles negativos e os dois arquivos mutados foram restaurados byte a byte
(§4.5, SHA-256 idêntico). Portanto os **348/6.372** correspondem exatamente aos bytes que estão no *working tree*
agora — não a um estado intermediário.

## §6 — Homologação em navegador real

### 6.1 Como foi executada

- **Driver**: o **mesmo** da rodada R0 (`/tmp/gpros-r15/r15-qa.mjs`), Chrome headless via CDP, viewport
  **1600 × 1000**, login real, banco **isolado** da stack `gpros-grafica-r15`
  (`http://127.0.0.1:8199`), empresa/perfil da rodada original (`groups.id = 15`).
- **Critério de aceite**: o cenário `R15-01` (criação de perfil pela tela) — o que reprovava em R0.
- **Nenhum dado de negócio foi injetado por SQL**: tudo passou pela interface, como um usuário faria.
- Saídas: `r15-qa.json` (99 KB), `summary.out`, `assercoes-por-cenario.txt` (170 linhas), **13 capturas**
  (`01-…` a `13-…`) e 1 `.log` de execução (não versionado).

### 6.2 Resultado por cenário

| Cenário | Descrição | Asserções | R0 | FIX01 |
| --- | --- | --- | --- | --- |
| `R15-01` | Criação de perfil com matriz pela tela | **17/17** | **reprovado** (16/17) | **APROVADO** |
| `R15-02` | Edição pelo contrato composto (metadados + matriz) | 17/17 | aprovado | **APROVADO** |
| `R15-03` | Desativação de perfil pela tela | 10/10 | aprovado | **APROVADO** |
| `R15-04` | Reativação de perfil pela tela | 9/9 | aprovado | **APROVADO** |
| `R15-05` | Revogação de permissão tem efeito real para o usuário do perfil | 16/16 | aprovado | **APROVADO** |
| `R15-06` | Reconcessão devolve o acesso | 7/7 | aprovado | **APROVADO** |
| `R15-07` | Auditoria das operações de perfil e matriz | 14/14 | aprovado | **APROVADO** |
| `R15-08` | Isolamento multiempresa do contrato de Perfis | 11/11 | aprovado | **APROVADO** |
| `R15-09` | Falha de validação não deixa escrita parcial | 14/14 | aprovado | **APROVADO** |
| `R15-10` | Contratos legados de Perfis continuam funcionando | 23/23 | aprovado | **APROVADO** |
| `R15-HIGIENE` | Higiene da rodada | 6/6 | aprovado | **APROVADO** |

**Total: 11/11 cenários · 144/144 asserções · `DEFEITOS DE PRODUTO: 0`.**

### 6.3 O `R15-01` linha a linha (o defeito, agora)

```
== R15-01 Criacao de perfil com matriz pela tela | passed=True blockedBy=None
   [ok] tela "Novo Perfil" abriu com a matriz carregada -> true
   [ok] matriz desenha 1 linha por modulo de nivel 2/3 -> 22
   [ok] checkbox "Visualizar" de Clientes tinha 4 colunas -> 4
   [ok] "Visualizar" de Clientes marcado -> true
   [ok] exatamente 1 POST /groups -> 1
   [ok] POST /groups responde 201 -> 201
   [ok] payload concedeu somente Clientes (visualizar) -> 1
   [ok] payload carrega can_view=true para Clientes -> true
   [ok] payload carrega can_create=false para Clientes -> false
   [ok] tela voltou para /perfis -> true
   [ok] perfil persistido na empresa A -> 1
   [ok] perfil nasce ativo -> 1
   [ok] perfil registra o autor (created_by) -> 1
   [ok] linhas gravadas acompanham o payload enviado -> 24 (esperado 24)
   [ok] matriz persiste 1 concessao -> 1
   [ok] listagem mostra o perfil como Ativo -> "Ativo"
   [ok] listagem mostra 0 usuarios vinculados -> "0"
   nota: Matriz enviada inteira (24 entradas).
```

Os quatro observáveis que reprovavam em R0 e agora passam:

| Observável | R0 | FIX01 |
| --- | --- | --- |
| Mensagem técnica na tela (`Cannot read properties of undefined…`) | presente | **ausente** (`12-r15-erro-na-tela.png` é do `R15-09`, erro proposital de nome duplicado, não do catálogo) |
| Entradas de matriz no payload do `POST /groups` | 1 | **24** |
| Linhas em `group_module_permissions` do perfil criado | 1 | **24** (1 concessão + 23 semeadas em `false`) |
| `GET /groups/{id}/permissions` reabre a matriz completa | não | **sim** (`R15-02`: `matriz continua inteira (sem revogacao por omissao) -> 24`) |

### 6.4 Observações da rodada (não bloqueiam)

- `O-R15-01` — desmarcar "Visualizar" é revertido sem aviso (regra de produto da tela). **Segue aberta**
  (`R15-P03`): o comportamento atual preserva a integridade da matriz (não grava concessão órfã), mas não
  informa o usuário.
- `O-R15-02` — mensagens de validação em inglês (`The … field is required.`). **Segue aberta** (`R15-P05`).
- **12 erros de console**, todos de rede e todos **esperados** pelo roteiro: `403` (2, de revogação real no
  `R15-05`), `404`/`422` do cenário de erro (`R15-08`/`R15-09`) e `404` de isolamento (`R15-10`). Nenhum
  `TypeError` ou erro de aplicação.

## §7 — Evidências

Pasta: `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/`

| Artefato | Conteúdo |
| --- | --- |
| `summary.out` | resumo da rodada: `checks 11/11`, `assertions 144/144`, `profile: 15 modules: 24 rows: 22`, `defects: []`, `observations: [O-R15-01, O-R15-02]`, erros de rede esperados, `writes: 36` por rota, lista das 13 capturas e o veredito por cenário |
| `assercoes-por-cenario.txt` | **170 linhas** com **todas** as asserções de **todos** os 11 cenários (valor medido × esperado) |
| `r15-qa.json` | payload completo do driver (99.978 bytes) — **bruto, com o corpo dos 9 `POST /auth/login` contendo `password`**; **não versionado** (preservado só no disco local, excluído por `.git/info/exclude`) |
| `01-…png` a `13-…png` | 13 capturas (novo perfil preenchido, criado/listado, edição, inativo, reativado, revogado, empresa B, erro na tela, estado final) |
| `suite-oficial.txt` | números da suíte oficial (§5.1) |
| `testes-direcionados.txt` | `OK (15 tests, 502 assertions)` + `OK (4 tests, 430 assertions)` (§4.4) |
| `nc1-contrato.txt` | NC-1: falha `Módulo sem a chave permissions.` (§4.5) |
| `nc2-escrita.txt` | NC-2: falha `1 is identical to 24` (§4.5) |
| `nc1-matriz-completa-ambiente.txt` | condição ambiental (deadlock do rate limiter) registrada em `FIX01-P07` |
| `restauracao-sha.txt` | SHA-256 antes/depois das 3 classes + `SHA-IDENTICO` |
| `tsc-noemit.txt` | `npx tsc --noEmit` no estado final (`TSC_EXIT=0`) |
| `r15-qa.sanitized.json` | **evidência de registro** da mesma execução (100.619 bytes): `password` substituído por `<REDACTED_BY_R15_DOC01>` nos 9 corpos de login + bloco `_sanitization` com `originalSha256`; `11` checks, `144` asserções, `0` defeitos, `36` escritas, `13` capturas, `199` `apiCalls` e `12` 4xx **idênticos** ao bruto |
| `r15-run-fix01.log` | log de execução do driver — **não versionado** (`*.log` no `.gitignore`, `FIX01-P02`) |

> **Correção R1 (`DOC01`).** Em R0 esta tabela listava apenas o `r15-qa.json`. A auditoria de `DOC01`
> encontrou **senhas de teste** nele: o bruto saiu do versionamento e a evidência de registro passou a ser
> `r15-qa.sanitized.json` (mesma execução, métricas idênticas). Nenhum JWT/`Bearer`/`Authorization`/cookie
> existia nas evidências desta pasta.

## §8 — Pendências

| ID | Pendência | Impacto | Ação sugerida |
| --- | --- | --- | --- |
| `FIX01-P01` | O `frontend/` **não tem runner de teste** (não existe Jest/Vitest no projeto). A guarda defensiva nova (`NO_PERMISSIONS`, `readPermissionFlags`, `loadErrorMessage`) é validada por `tsc --noEmit` e pela homologação em navegador, **não** por teste automatizado | baixo | avaliar runner de frontend numa fase própria; até lá, a cobertura do caminho é o `R15-01` |
| `FIX01-P02` | `*.log` é ignorado pelo `.gitignore` (linha 62) → os `.log` brutos de execução **não** são versionados; as evidências textuais foram gravadas em `.txt` | baixo | manter a convenção (`.txt` para o que precisa ser versionado) |
| `FIX01-P03` | `R15-P03`/`O-R15-01`: desmarcar "Visualizar" é revertido sem aviso | médio (UX) | decisão de produto: avisar, ou permitir "linha sem nenhum flag" |
| `FIX01-P04` | `R15-P05`/`O-R15-02`: mensagens de validação em inglês | baixo | `lang/pt_BR` ou mapa no cliente |
| `FIX01-P05` | `R15-P04`/`R15-P07`: `.log` não versionados e runbook da stack de homologação não documentado | baixo | absorver no runbook operacional da fase SC |
| `FIX01-P06` | `frontend/services/moduleService.ts::getModules()` é **código morto** (sem consumidores) e tipado com o shape **antigo** de `/modules`; ficou intocado para não ampliar escopo | baixo (risco de reuso indevido) | remover ou reescrever para o shape do presenter numa limpeza dirigida |
| `FIX01-P07` | **Deadlock** `SQLSTATE 40001` no `cache` do banco de testes quando dois filtros de feature rodam em sequência na mesma invocação | baixo (ambiental) | rodar filtros isoladamente no protocolo de NC, ou investigar contenção do store `cache` em `testing` |
| `FIX01-P08` | *Working tree* com **198** entradas não commitadas (herdadas de entregas anteriores + esta) — contagem atualizada na revisão R1 de `DOC01` (**184** não rastreadas em bloco + **14** `M`; índice **vazio**) | médio | separar o commit desta fase dos demais (`R15-P06`); manifesto exato em `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-DOC01/manifesto-candidatos.txt` |
| `FIX01-P09` | **Senhas de teste nas evidências — FECHADA** por `DOC01`: `r15-qa.json` (bruto) guardava os 9 corpos de login com `password`; bruto fora do versionamento + cópia `r15-qa.sanitized.json` como evidência de registro | — | — |

**Fechadas por esta entrega:** `R15-P01` (contrato do `GET /modules` divergente do consumidor) e `R15-P02`
(criação de Perfil sem matriz completa) — as duas eram a mesma causa-raiz (§2), agora travadas por teste de
contrato, teste de integração, dois controles negativos e a reexecução do cenário de aceite.

## §9 — Veredito

### 9.1 Resultado

**CONCLUÍDO (FIX01)** — `D-R15-01` corrigido na **fonte** (contrato de API), com defesa em profundidade no
frontend e cobertura de teste em três camadas.

| Critério | Meta | Medido |
| --- | --- | --- |
| `GET /api/v1/modules` no formato da matriz | 100% dos itens com `permissions` (4 flags) + `is_overridden` | **24/24** itens (teste de contrato + presenter) |
| Criação de Perfil grava a matriz inteira | 1 linha por módulo do catálogo | **24/24** (teste de integração e `R15-01`) |
| `R15-01` aprovado em navegador real | 17/17 | **17/17** |
| Rodada R15 completa sem defeito de produto | 0 defeitos | **11/11 cenários · 144/144 · `DEFEITOS DE PRODUTO: 0`** |
| Sem regressão | suíte oficial verde | **unit 31/409 · feature 317/5.963 · full 348/6.372**, `steps_failed=0` |
| Tipos | `tsc --noEmit` | **exit 0** |
| Prova de não-tautologia | ≥ 1 controle negativo falhando | **2** (NC-1 e NC-2), com restauração por SHA-256 |
| Escopo respeitado | sem migration, seeder, dependência, `dev`, commit, push, deploy | **confirmado** |

### 9.2 Estado do repositório ao final da fase

**Atualizado na revisão R1 (`DOC01`).** O snapshot de R0 (que mostrava os 5 arquivos como `M`/`??` e
HEAD em `a6fbaea5`) foi **superado**: a fase foi de fato commitada em
**`cd88134d885fcaa83ca31ef4c6ff88b397f3d7f6`** — `fix(permissions): corrige contrato da matriz de perfis
(GRAF-COM-B1-F3-SC-R15-FIX01)`, **29 arquivos**, `1199 insertions(+)`, `46 deletions(-)`:

```
M  backend/app/Modules/Cpanel/Controllers/GroupTemplateController.php
M  backend/app/Modules/Permissions/Controllers/ModuleController.php
A  backend/app/Modules/Permissions/Support/PermissionMatrixModulePresenter.php
M  backend/tests/Feature/CpanelGroupTemplateTest.php
M  backend/tests/Feature/PermissionsModuleTest.php
M  frontend/app/(main)/perfis/[id]/page.tsx
A  docs/reports/GRAF-COM-B1-F3-SC-R15-FIX01-relatorio.md
A  docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/…   (22 artefatos: 13 PNG, 8 .txt + summary.out)
```

`PermissionService.php` **não** aparece — a semântica de autorização (`R06`/`R07`) segue intocada.
Fora do commit por decisão: `r15-qa.json` (credenciais — `FIX01-P09`) e `r15-run-fix01.log` (`*.log`).

**O que a revisão R1 acrescenta ao índice:** `docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-FIX01/r15-qa.sanitized.json`
(único artefato novo desta pasta), os documentos `GRAF-COM-B1-F3-SC-R15-relatorio.md` e
`GRAF-COM-B1-F3-SC-R15-DOC01-relatorio.md`, a pasta de evidências da R15 inteira (sem o bruto e sem o `.log`)
e a pasta `evidence/GRAF-COM-B1-F3-SC-R15-DOC01/`. O manifesto exato, com SHA-256 por arquivo, está em
`docs/reports/evidence/GRAF-COM-B1-F3-SC-R15-DOC01/manifesto-candidatos.txt`.

### 9.3 STOP

**STOP para homologação da Engenharia.** Nada foi enviado (`push`), publicado (`build`) ou aplicado em
`dev`/produção.

**Correção R1 (`DOC01`) — mensagem de commit.** Em R0 esta seção propunha a mensagem
`fix(permissions): publica o catálogo de módulos no formato da matriz de permissões (GRAF-COM-B1-F3-SC-R15-FIX01)`.
A mensagem **efetivamente usada** no commit da fase foi
**`fix(permissions): corrige contrato da matriz de perfis (GRAF-COM-B1-F3-SC-R15-FIX01)`**
(`cd88134d`, 6-nov-2026). A proposta de commit **isolado** para o que resta (documentação + evidência
sanitizada) está em `docs/reports/GRAF-COM-B1-F3-SC-R15-DOC01-relatorio.md` §5, também **não executada**.
