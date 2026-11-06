# GRAF-COM-B1-F3-SC-R14 — rastreabilidade transacional de Perfis e Permissões

**Documento:** relatório de entrega · **Fase:** GRAF-COM-B1-F3-SC-R14
**Produto:** GPROS Gráfica · **Data:** 6 de novembro de 2026 · **Revisão:** R0
**Branch:** `main` · **HEAD:** `9ffe9ce` · **Commit nesta rodada:** não · **Push/deploy:** não

## §0 — Controle do documento

| Item | Situação |
| --- | --- |
| Objetivo | Gravar **trilha de auditoria transacional** para **todas** as operações de escrita de Perfis/Permissões (criar, editar, excluir, duplicar perfil; atualizar a matriz; gravação composta da R13), reaproveitando `AuditLogService`, com **atomicidade** nos dois sentidos |
| Tipo de entrega | **Instrumentação de produto** (2 arquivos alterados) + **artefato de teste novo** (1 arquivo) |
| Arquivo alterado | `backend/app/Modules/Permissions/Services/PermissionService.php` (**+258/−45**) · `backend/app/Modules/Permissions/Controllers/GroupController.php` (**+16/−6**) |
| Arquivo criado | `backend/tests/Feature/ProfileAuditTrailTest.php` (947 linhas, 16 testes, 172 asserções) |
| `AuditLogService.php` | **não** alterado — a R14 apenas **consome** `log()` como já existe (B0.1) |
| Migration / schema | **não** (a tabela `audit_log` e as colunas `before_json`/`after_json`/`origin` já existiam) |
| `frontend/` | **não** tocado |
| Dependências | **não** |
| Commit / push / deploy / build | **não** |
| Veredito | **CONCLUÍDO (R14)** — 6 tipos de evento gravados dentro da transação de negócio; 16 testes / 172 asserções verdes; 4 controles negativos provam que os testes não são tautológicos; suíte oficial verde |
| Documento relacionado | `docs/reports/GRAF-COM-B1-F3-SC-R13-relatorio.md` (gravação composta auditada aqui) · `docs/reports/GRAF-COM-B0-relatorio.md` (B0.1, `origin` na auditoria) |

## §1 — Objetivo e escopo

### 1.1 O que foi pedido

Toda operação de escrita de **Perfis e Permissões** precisa deixar rastro em `audit_log`, gravado
**pela infraestrutura já existente** (`AuditLogService::log`), e a gravação precisa ser **atômica**:
se a auditoria falhar, a alteração de negócio **não** persiste; se o negócio falhar, **nenhum**
evento fica órfão. Restrições da SPEC: **não** alterar `AuditLogService.php`, **não** criar
migration, **não** tocar `frontend/`.

### 1.2 O que foi entregue

| Operação | Rota | Evento | `entity` | `entity_id` | `before` | `after` |
| --- | --- | --- | --- | --- | --- | --- |
| Criar perfil | `POST /api/v1/groups` | `group.created` | `group` | id do perfil | `null` | estado do perfil |
| Criar perfil **com** matriz (R13) | `POST /api/v1/groups` | `group.created` + `group_permissions.updated` | idem | id do perfil | `null` / matriz vazia | perfil / matriz |
| Editar metadados | `PUT /api/v1/groups/{id}` | `group.updated` | `group` | id do perfil | estado anterior | estado novo |
| Excluir perfil | `DELETE /api/v1/groups/{id}` | `group.deleted` | `group` | id do perfil | estado anterior | `null` |
| Duplicar perfil | `POST /api/v1/groups/{id}/duplicate` | `group.duplicated` | `group` | id **da cópia** | estado da **origem** | estado da **cópia** |
| Atualizar matriz | `PUT /api/v1/groups/{id}/permissions` | `group_permissions.updated` | `group_permissions` | id do perfil | matriz anterior | matriz nova |
| Salvar perfil composto (R13 B1) | `PUT /api/v1/groups/{id}/profile` | `group.updated` + `group_permissions.updated` | idem | id do perfil | — | — |

Regras transversais entregues:

1. **Dentro da transação.** Todas as chamadas de auditoria ficam **antes do commit**, na mesma
   `DB::transaction` da escrita de negócio. É o que dá as duas direções da atomicidade sem
   nenhum mecanismo novo (sem fila, sem `afterCommit`, sem tabela de pendências).
2. **Sem evento onde não houve mudança.** `PUT` idêntico ao estado atual (metadados **ou**
   matriz) **não** gera evento — a auditoria registra **mudança**, não tráfego. Isso é essencial
   porque a tela de Perfis reenvia a **matriz completa** a cada salvamento.
3. **Ator e empresa do contexto autorizado.** `user_id` vem do usuário autenticado e
   `company_id` do `company.context` (lido pelo controlador), **nunca** do payload.
4. **Estado de domínio, não de tabela.** `before_json`/`after_json` carregam só o que define o
   perfil (`name`, `description`, `is_active`, `group_template_id`); `company_id`, `created_by`,
   `updated_by` e `deleted_at` ficam de fora porque já estão no próprio evento — repeti-los daria
   a falsa impressão de que o ator pode ser outro.
5. **Matriz inteira no retrato, inclusive revogados.** O payload da matriz usa `withTrashed()` e
   um campo `revoked`, então **revogação** (soft delete, R06) e **negação pela tela** (linha viva
   com os quatro flags em `false`) aparecem **distintas** no mesmo evento — antes essa diferença
   só existia no banco.
6. **Retrato determinístico.** Módulos ordenados por `module_id` crescente e `module_slug`
   copiado para o JSON, para o evento continuar legível se o módulo for renomeado depois.

### 1.3 O que **não** foi feito (limites explícitos)

- **`AuditLogService.php` intocado**, conforme a SPEC; nenhuma mudança de assinatura, de
  comportamento ou de formato de evento.
- **Nenhuma migration, seeder, dependência, configuração ou infraestrutura.**
- **Nenhum arquivo de `frontend/`** — a tela de Perfis **não** foi alterada nem exercitada nesta
  rodada (pendência **R14-P01**).
- **Fora do escopo desta fase** (por decisão da SPEC e pela natureza dos fluxos): Cpanel
  (templates L2, `GroupTemplateController`), alteração de perfil **de usuário** e provisionamento
  automático (`cloneActiveTemplatesToCompany`). São **lacunas de cobertura conhecidas**, em
  **R14-P04**.
- **Nenhum commit, push, deploy ou build.**

## §2 — Contrato entregue (lido do código, não da intenção)

### 2.1 Onde a auditoria foi colocada, operação por operação

| Operação (método) | Posição da chamada | Guarda de “sem mudança” |
| --- | --- | --- |
| `createGroup` | após `Group::create`, **antes** de aplicar a matriz | não (criação é sempre ato) |
| `updateGroup` | após `save()`, com `$before` lido **antes** do `fill` | **sim** (`$before !== $after`) |
| `deleteGroup` | `$before` lido antes; evento gravado **após** remover a matriz, zerar `users.group_id` e o `$group->delete()` | não (exclusão é sempre ato) |
| `duplicateGroup` | após copiar perfil **e** matriz | não |
| `applyPermissionPayload` | após `whereNotIn(...)->delete()` (núcleo usado por criação, matriz e composto) | **sim** (`$before !== $after`) |
| `saveGroupPermissions` | **herda** o evento do núcleo (não duplica) | herdada |
| `saveGroupProfile` | **herda** os dois eventos (metadados + matriz) na **mesma** transação | herdada |

As transações de `saveGroupPermissions` e `saveGroupProfile` já existiam desde a R13; a R14 **não**
criou transação nova no controlador — apenas colocou o evento dentro das que existem.
`saveGroupProfile` continua lendo a matriz **depois** do commit (`permissionMatrixForGroup`), o que
não interfere: o evento já está gravado e commitado junto com o negócio.

Linhas de referência em `PermissionService.php`: constantes em 35/38, evento de criação em **107**,
de atualização em **146**, de exclusão em **213**, de duplicação em **260** e da matriz em **372**.


### 2.2 Contrato de serviço (assinaturas)

`PermissionService` recebeu **um** parâmetro opcional no fim de cada operação de escrita:

```php
public function createGroup(int $companyId, array $data, ?int $userId, ?array $permissions = null, ?Request $request = null): Group
public function updateGroup(int $companyId, int $id, array $data, ?int $userId, ?Request $request = null): Group
public function deleteGroup(int $companyId, int $id, ?int $userId = null, ?Request $request = null): void
public function duplicateGroup(int $companyId, int $id, ?int $userId, ?Request $request = null): Group
public function saveGroupPermissions(int $companyId, int $id, array $permissions, ?int $userId, ?Request $request = null): Collection
public function saveGroupProfile(int $companyId, int $id, array $data, array $permissions, ?int $userId, ?Request $request = null): array
```

O parâmetro é **opcional** e vem **no fim**: nenhum chamador existente (testes, console, Cpanel)
quebra. Quando ausente, `audit()` resolve `app(Request::class)` e o evento sai com a origem padrão
da infraestrutura (`api`) e `ip`/`user_agent` vazios — **sem inventar dado**. O caso está travado
pelo **T-AU-16**.

Injeção de dependência: `PermissionService` ganhou
`__construct(private readonly AuditLogService $auditLogService)`. Não existe
`new PermissionService()` em nenhum lugar do produto nem dos testes (todos usam
`app(PermissionService::class)`), então o container resolve as dependências e o `GroupController`
(que já recebia `PermissionService` por assinatura) não precisou mudar de construtor.

### 2.3 Controlador

`GroupController` passou a repassar o `Request` da operação em seis chamadas (store, update,
destroy, duplicate, updatePermissions, saveProfile). Nada mais mudou: autorização
(`module.permission:users.perfis`), códigos HTTP, validação (`GroupRequest`,
`SaveGroupPermissionsRequest`) e envelopes de resposta são exatamente os de antes — garantido por
`ProfileCompositeSaveTest`, `PermissionsModuleTest` e `PermissionMatrixRevocationTest`, todos
verdes nesta rodada.

### 2.4 Por que a auditoria **não** pode ficar fora da transação

Se o evento fosse escrito depois do commit (ou em `DB::afterCommit`), a falha da auditoria deixaria
o negócio gravado **sem rastro** — o oposto do que a R14 pede. Com o evento dentro da transação, a
falha da auditoria propaga a exceção e o `ROLLBACK` leva os dois: negócio **e** eventos já escritos
na mesma transação (é o **T-AU-12**, em que o evento dos metadados é gravado de verdade e volta
atrás quando o evento da matriz falha). O custo aceito é que uma indisponibilidade de `audit_log`
**derruba** a escrita de Perfis (HTTP 500) — comportamento desejado quando a trilha é obrigatória.

## §3 — Mapa de arquivos

### 3.1 Backend — produto

| Arquivo | Linhas | Diff | O que mudou |
| --- | --- | --- | --- |
| `app/Modules/Permissions/Services/PermissionService.php` | 773 | **+258/−45** | `AuditLogService` por DI; constantes `AUDIT_ENTITY_GROUP` / `AUDIT_ENTITY_GROUP_PERMISSIONS`; helper privado `audit()`; `groupAuditPayload()` e `permissionsAuditPayload()`; 5 chamadas de auditoria (create, update, delete, duplicate, matriz) e `DB::transaction` em `updateGroup` e `deleteGroup`; parâmetro opcional `?Request` nas 6 operações de escrita |
| `app/Modules/Permissions/Controllers/GroupController.php` | 179 | **+16/−6** | repassa `$request` em 6 chamadas de serviço; nada mais |

`AuditLogService.php`: **não** aparece no diff desta fase. Migrations, seeders, rotas, requests,
models, `composer.json`, `package.json`, `infrastructure/` e `frontend/`: **não** tocados.

### 3.2 Backend — teste

| Arquivo | Linhas | Conteúdo |
| --- | --- | --- |
| `tests/Feature/ProfileAuditTrailTest.php` | 947 | 16 testes (T-AU-01…T-AU-16) + 11 helpers privados; `DatabaseTransactions`; login **real** e HTTP de produto |

Helpers: `companyWithActor()` (empresa + perfil gestor + `user_company_access` + **token por login
real**), `actorWith()` (perfil com matriz arbitrária → token), `group()`, `moduleId()`, `flags()`,
`asActor()` (com `Auth::forgetGuards()`, ver §4.4), `groupAuditRows()` (recorte por **entidade**,
não por empresa), `actionsOf()`, `decode()`, `modulesById()` e `assertSnapshot()`/`snapshot()`/
`normalize()` (ver **D-R14-1** em §4.5).

## §4 — Testes automatizados

### 4.1 Mapa requisito → teste

| # | Teste | O que prova |
| --- | --- | --- |
| T-AU-01 | `creation_audits_actor_company_and_state` | `group.created`, `entity`/`entity_id`, empresa do contexto, ator, `before = null`, `after` exato, `origin = api` |
| T-AU-02 | `creation_with_matrix_audits_profile_and_matrix` | criação composta = **2 eventos** na ordem perfil → matriz, mesmo ator/empresa/perfil; matriz `before` vazia e `after` com `module_slug` |
| T-AU-03 | `update_audits_before_and_after_metadata` | `group.updated` com antes ≠ depois, inclusive **desativação** (`is_active`) |
| T-AU-04 | `unchanged_update_writes_no_event` | dois `PUT` idênticos ao estado atual → **zero** eventos |
| T-AU-05 | `deletion_keeps_the_previous_state_in_the_event` | `group.deleted` com estado anterior preservado e `after = null`; perfil sai por soft delete |
| T-AU-06 | `duplication_audits_origin_state_and_copy_state` | `group.duplicated` **único**, `entity_id` = **cópia**, `before` = origem, `after` = cópia `(Cópia)`; matriz copiada |
| T-AU-07 | `matrix_events_distinguish_revocation_from_explicit_denial` | ciclo concessão → revogação → negação da tela gera **3** eventos; `revoked = true` (soft delete, flags preservados) × `revoked = false` com 4 flags em `false`; ordem determinística por `module_id` |
| T-AU-08 | `composite_save_audits_metadata_then_matrix` | `PUT /profile` = `group.updated` + `group_permissions.updated`, ator/empresa/perfil idênticos |
| T-AU-09 | `repeated_identical_matrix_writes_one_event` | três `PUT` da **mesma** matriz → **1** evento |
| T-AU-10 | `denied_or_missing_operations_write_no_event` | 403 (sem `update`) e 404 (perfil inexistente) em `PUT`, `PUT /profile`, `DELETE` → **zero** eventos |
| T-AU-11 | `audit_failure_rolls_back_the_created_profile` | `AuditLogService::log` lança → HTTP **500** e o perfil **não** existe |
| T-AU-12 | `matrix_audit_failure_rolls_back_metadata_and_previous_event` | 1º evento real, 2º lança → HTTP 500, metadados e matriz intactos e o **evento já gravado** desaparece |
| T-AU-13 | `business_failure_writes_no_event` | módulo inativo no payload → 404 em `POST` **e** em `PUT /profile`; nada persiste, **nenhum** evento |
| T-AU-14 | `events_stay_inside_the_actor_company` | duas empresas: evento na empresa do contexto; 404 nos 4 contratos de escrita cruzada; cada empresa vê só o próprio evento |
| T-AU-15 | `reads_write_no_event_and_writes_capture_request_metadata` | `GET` (lista, detalhe, matriz) **não** audita; `PUT` grava `origin = api`, `ip` preenchido e `created_at` |
| T-AU-16 | `service_callers_without_request_still_audit` | chamada de serviço **sem** `$request` (console/teste) ainda audita, com origem padrão e sem dado inventado |

Cobertura dos 6 eventos: `group.created`, `group.updated`, `group.deleted`, `group.duplicated`,
`group_permissions.updated` e o par composto. Os dois sentidos da atomicidade: T-AU-11/T-AU-12
(auditoria → negócio) e T-AU-13 (negócio → auditoria).

### 4.2 Execução direcionada

| Seleção | Resultado |
| --- | --- |
| `tests/Feature/ProfileAuditTrailTest.php` | **OK (16 testes, 172 asserções)** |
| `ProfileAuditTrailTest` + `ProfileCompositeSaveTest` + `PermissionRevocationTest` + `PermissionMatrixRevocationTest` + `PermissionsModuleTest` + `AuditLogOriginTest` + `CommercialRollbackTest` | **OK (66 testes, 600 asserções)** |
| `tests/Feature` **sem** o artefato novo (`--exclude-filter ProfileAuditTrailTest`) | **OK (299 testes, 4.942 asserções)** |
| **Reexecução final independente** sobre a árvore atual, depois das 4 restaurações e da correção do teste | **OK (16 testes, 172 asserções)**, `EXIT=0` — `07-validacao-final.txt` |

Delta atribuível à R14: **+16 testes / +172 asserções** (315 − 299 e 5.114 − 4.942), exatamente o
tamanho do artefato novo.

### 4.3 Suíte oficial (`infrastructure/tests/run-suites.sh suites`)

| Suíte | Resultado |
| --- | --- |
| unit | `EXIT=0` — **OK (31 testes, 409 asserções)** |
| feature | `EXIT=0` — **OK (315 testes, 5.114 asserções)** |
| full | `EXIT=0` — **OK (346 testes, 5.523 asserções)** |
| resumo | `steps_failed=0 suite_exit=0 suites_ran=1` |

`php -l` limpo nos três arquivos PHP desta fase.

### 4.4 Armadilhas de teste tratadas

| Armadilha | Tratamento |
| --- | --- |
| `RequestGuard` guarda o usuário já resolvido: trocar o token em `withToken()` **não** troca o ator e o isolamento multiempresa vira falso verde | `asActor()` chama `Auth::forgetGuards()` **antes** de cada requisição (herança da R06/R07) |
| `PUT`/`DELETE` de Perfis são barrados pelo middleware `module.permission:users.perfis,<ability>` — se o ator não tiver a ação, o 403 vem **antes** do serviço e o teste mediria a coisa errada | o ator do T-AU-10 nasce com `users.perfis` só em `can_view`, e o teste comprova que o 403 **não** gera evento; os demais testes usam ator com a matriz completa |
| `entity_id` da matriz é o **id do perfil**, não um id de linha da matriz | decisão registrada em **R14-P06** e amarrada nos testes (T-AU-02/07/08) |
| Mock de `AuditLogService` apagaria o evento real de criação do teste seguinte | `DatabaseTransactions` isola; no T-AU-12 o mock delega para a **instância real** na 1ª chamada e lança na 2ª |

### 4.5 Defeito de teste encontrado e corrigido na fase (D-R14-1)

As primeiras asserções de estado usavam `assertSame(array, json_decode(...))` e falharam “do nada”:
o MySQL grava coluna `JSON` em formato binário e **devolve as chaves em ordem própria**
(`can_delete, can_create, can_update, can_view, module_id, …`), não na ordem em que o
`json_encode` escreveu. O defeito era **do teste**, não do produto — mas mascararia uma mudança
real de formato se fosse “resolvido” afrouxando a comparação. Correção: `snapshot()` +
`normalize()` ordenam as chaves de arrays associativos **recursivamente** (preservando a ordem das
listas, para a asserção de ordem determinística do T-AU-07 continuar valendo) e `assertSnapshot()`
compara esperado e gravado **já normalizados**, mantendo `assertSame` (tipos e valores estritos).

## §5 — Controles negativos (prova de que os testes não são tautológicos)

Cada controle altera **uma** linha da instrumentação, roda a classe inteira, guarda o log de falha
**antes** de restaurar (protocolo aprendido no F3/D-2) e restaura por cópia byte a byte.

| # | Mutação aplicada | Falhas observadas | Leitura |
| --- | --- | --- | --- |
| **NC-1** | chamada de auditoria da **criação** comentada em `createGroup` | **3** — T-AU-01 (`actual size 0 matches expected size 1`), T-AU-02 (`1` × `2`) e T-AU-11 (`201` em vez de `500`) | o evento de criação é **observado** e é ele que sustenta a atomicidade da criação |
| **NC-2** | guarda `if ($before !== $after)` do evento da **matriz** trocada por `if (false)` | **5** — T-AU-02, T-AU-07, T-AU-08, T-AU-09 e T-AU-12 | o evento da matriz é observado nas 4 portas (criação, matriz, composto) e na atomicidade |
| **NC-3** | guarda de “sem mudança” do `updateGroup` trocada por `if (true)` | **1** — T-AU-04 | a regra “não auditar *no-op*” é observada, não presumida |
| **NC-4** | falha da auditoria **silenciada** com `try/catch` em `audit()` | **2** — T-AU-11 (`201` em vez de `500`) e T-AU-12 (`200` em vez de `500`) | a atomicidade **direção 1** quebra quando o erro é engolido: o teste detecta |

Contagem por controle (do log bruto de cada rodada): NC-1 **16 testes / 152 asserções / 3 falhas**;
NC-2 **16 / 119 / 5**; NC-3 **16 / 172 / 1**; NC-4 **16 / 164 / 2**. O número de asserções **cai**
em relação às 172 verdes justamente porque os testes abortam no primeiro `assert` violado — sinal de
que a falha é do comportamento observado, não de erro de execução. Os logs de NC-1…NC-4 e das
rodadas verdes (`02`, `05`) trazem o `RuntimeException: auditoria indisponível` esperado dos testes
T-AU-11/T-AU-12 (a exceção é **produzida** pelo mock e capturada pelo handler), não é defeito.


Restauração: `PermissionService.php` voltou de `/tmp/r14-PermissionService.bak` com
**SHA-256 idêntico** nas quatro vezes —
`31a9623b244c80ed64b5d57bc138083df9f76f1a4006993e69afcc9c335f00d3` — `diff -q` vazio e
`git diff --stat` inalterado (**+258/−45**). Sequência pós-restauração: **OK (16 testes, 172
asserções)** e suíte oficial verde (§4.3).

## §6 — Regressão e gates

| Gate | Comando | Resultado |
| --- | --- | --- |
| Suíte oficial completa | `infrastructure/tests/run-suites.sh suites` | unit 31/409 · feature 315/5.114 · full 346/5.523 · `steps_failed=0 suite_exit=0` |
| Teste direcionado da fase | `phpunit tests/Feature/ProfileAuditTrailTest.php` | **16/172 OK** |
| Regressão das fases vizinhas | 7 classes (Perfis, revogação R06/R07, R13, auditoria B0) | **66/600 OK** |
| Linha de base (feature sem R14) | `phpunit tests/Feature --exclude-filter ProfileAuditTrailTest` | **299/4.942 OK** |
| Sintaxe | `php -l` nos 3 arquivos | limpo |
| Migration | — | **nenhuma** criada ou executada; banco de testes já estava migrado |
| `frontend/` | — | **não** tocado; `tsc`/`next build` **não** se aplicam |

## §7 — Superfície verificada × não verificada

| Superfície | Situação |
| --- | --- |
| 6 operações de escrita via **HTTP de produto** (login real, banco de testes) | **verificado** (T-AU-01…T-AU-16) |
| Atomicidade nos **dois** sentidos | **verificado** (T-AU-11/12/13) + **NC-4** |
| Isolamento multiempresa do evento | **verificado** (T-AU-14) |
| Leitura **não** audita | **verificado** (T-AU-15) |
| Chamada de serviço **sem** `Request` (console) | **verificado** (T-AU-16) |
| **Tela** de Perfis consumindo/exibindo a trilha | **não verificado** — nenhuma tela lê `audit_log` nesta fase (**R14-P01/R14-P05**) |
| Cpanel (templates L2 em `group_template_permissions`) | **não auditado** — fora do escopo (**R14-P04**) |
| Alteração de perfil **de usuário** e provisionamento de empresa | **não auditados** — fora do escopo (**R14-P04**) |
| Consulta/`EXPLAIN` de `audit_log` em volume | **não medido** (**R14-P07**) |
| Produto `dev`/produção | **não tocados** — só o banco **de testes** |

## §8 — Riscos e pendências

| ID | Pendência | Avaliação |
| --- | --- | --- |
| **R14-P01** | Nenhuma rodada em **navegador real** (CDP) nesta fase: a trilha é de backend e a tela de Perfis não foi exercitada | Sem impacto no contrato (a tela não foi alterada); se o Gerente quiser prova ponta a ponta, é uma rodada curta sobre a tela Perfis |
| **R14-P02** | `PermissionService` passou a **exigir** `AuditLogService` no construtor | Nenhum `new PermissionService()` existe no produto/testes; o container resolve. Se algum código futuro instanciar manualmente, precisa passar a dependência |
| **R14-P03** | Chamador **sem** `Request` (console/teste) gera evento com `ip`/`user_agent` vazios e `origin = api` | É o comportamento documentado da infraestrutura (B0.1); não inventa dado. Coberto por T-AU-16 |
| **R14-P04** | **Lacunas de cobertura** por escopo: Cpanel (templates L2), alteração de perfil de **usuário** e provisionamento automático **não** auditam | Fora do escopo da SPEC; registrar como próximo bloco se a trilha precisar cobrir Cpanel |
| **R14-P05** | Nenhuma tela **consome** `audit_log` — a trilha existe, mas não é exibida ao administrador | Fase de leitura/UI separada (não pedida nesta rodada) |
| **R14-P06** | No evento da matriz, `entity = group_permissions` e `entity_id` = **id do perfil** (não há id de linha da matriz) | Decisão de modelagem: a matriz é atributo do perfil; permite reconstruir o estado inteiro pelo par `before`/`after` |
| **R14-P07** | O payload da matriz cresce com o número de módulos (24 slugs no catálogo atual) e `audit_log` não tem índice específico para `entity` + `entity_id` | Volume atual é irrelevante; **medição/`EXPLAIN` pendente** antes de qualquer política de retenção |
| **R14-P08** | *Working tree* com **199** entradas não commitadas (B0, R06/R07, R13, esta fase) | O commit da R14 deve ser **separado**; mensagem sugerida no §9 |
| **R14-P09** | `.gitignore:62` ignora `*.log` | Mitigado: cada log da rodada tem cópia espelhada em **`.txt`** na pasta de evidências |

## §9 — Estado do Git e confirmações

- **HEAD:** `9ffe9ce`. **Nenhum** commit, push, deploy ou build nesta rodada.
- **Arquivos da fase:** 2 alterados de produto + 1 teste novo, **todos no *working tree***, não
  commitados. Diff agregado: **+274/−51**.
- **Não tocados:** `AuditLogService.php`, `migrations-core/`, `backend/database/migrations/`,
  seeders, `routes/`, `Requests/`, models, `composer.json`, `package.json`, `infrastructure/`,
  `.env*`, `frontend/`.
- **Banco:** só o **banco de testes** (`DatabaseTransactions`); nenhuma migration aplicada,
  nenhuma escrita em `dev`/produção.
- **Mensagem de commit sugerida:**
  `feat(permissions): audita transacionalmente as operacoes de Perfis e Permissoes (GRAF-COM-B1-F3-SC-R14)`

## §10 — Veredito

**CONCLUÍDO (R14).** As seis operações de escrita de Perfis/Permissões gravam trilha em
`audit_log` pela infraestrutura existente, **dentro** da transação de negócio, com ator e empresa do
contexto autorizado, estado de domínio determinístico e **sem evento para requisição que não muda
nada**. A atomicidade é simétrica e provada pelos dois lados: auditoria que falha desfaz o negócio
(T-AU-11/T-AU-12, com o evento já escrito voltando atrás) e negócio que falha não deixa evento
(T-AU-13).

Evidência: **16 testes / 172 asserções** verdes no caminho de produto (login real + HTTP + banco de
testes), **4 controles negativos** independentes provando sensibilidade (3+5+1+2 falhas) com
restauração por SHA-256 idêntico, **66/600** na regressão das fases vizinhas, suíte oficial
**346/5.523** com `steps_failed=0`, `php -l` limpo — sem tocar `AuditLogService.php`, sem migration,
sem `frontend/`, sem commit.

**Próximo passo:** **homologação do Gerente** sobre esta entrega. Pendências R14-P01…R14-P09
registradas; **nenhuma** bloqueia o aceite do contrato de auditoria.

## §11 — Checklist de conformidade do relatório (10 itens obrigatórios)

| # | Item exigido | Onde está | Situação |
| --- | --- | --- | --- |
| 1 | Identificação da fase, objetivo e tipo de entrega | §0 | ✅ |
| 2 | Comportamento antes × depois, evento por operação | §1.2, §2.1 | ✅ |
| 3 | Arquivos alterados e criados, com tamanho do diff | §3.1, §3.2 | ✅ |
| 4 | Contrato de serviço/API e ponto de auditoria de cada rota | §2.1, §2.2, §2.3 | ✅ |
| 5 | Testes: mapa requisito → teste e contagem | §4.1, §4.2 | ✅ |
| 6 | Prova de que os testes **não** são tautológicos | §5 (NC-1…NC-4) | ✅ |
| 7 | Atomicidade demonstrada nos dois sentidos | §2.4, §4.1 (T-AU-11/12/13), §5 (NC-4) | ✅ |
| 8 | Regressão e gates (suíte oficial, direcionado, linha de base, lint, migrations) | §6 | ✅ |
| 9 | Pendências, riscos e limites explícitos | §1.3, §7, §8 | ✅ |
| 10 | Veredito e próximo passo explícito | §10 | ✅ |

## §12 — Índice de evidências

Pasta: `docs/reports/evidence/GRAF-COM-B1-F3-SC-R14/`. Cada rodada tem o bruto em **`.log`** (ignorado
pelo `.gitignore`) e a cópia espelhada em **`.txt`** (versionável) — ver **R14-P09**.

| Arquivo | Conteúdo |
| --- | --- |
| `00-suites.txt` | suíte oficial completa (unit 31/409 · feature 315/5.114 · full 346/5.523, `suite_exit=0`) |
| `01-feature-sem-R14.txt` | linha de base: `feature` **sem** o artefato novo — OK (299 testes, 4.942 asserções) |
| `02-regressao-direcionada.txt` | 7 classes de regressão das fases vizinhas — OK (66 testes, 600 asserções) |
| `05-pos-restauracao.txt` | `ProfileAuditTrailTest` após a última restauração — OK (16 testes, 172 asserções) |
| `06-suites-pos-restauracao.txt` | suíte oficial **no estado final**, depois das 4 restaurações — `suite_exit=0` |
| `NC-1-criacao-sem-evento.txt` | controle negativo 1 — 16 testes / 152 asserções / **3 falhas** (T-AU-01, T-AU-02, T-AU-11) |
| `NC-2-matriz-sem-evento.txt` | controle negativo 2 — 16 / 119 / **5 falhas** (T-AU-02, 07, 08, 09, 12) |
| `NC-3-put-sem-mudanca.txt` | controle negativo 3 — 16 / 172 / **1 falha** (T-AU-04) |
| `NC-4-atomicidade.txt` | controle negativo 4 — 16 / 164 / **2 falhas** (T-AU-11, T-AU-12) |
| `07-validacao-final.txt` | reexecução final do artefato sobre a árvore atual — `EXIT=0`, OK (16 testes, 172 asserções) |

Reprodutibilidade dos controles: mutação de **uma** linha em `PermissionService.php`, execução
`phpunit --filter ProfileAuditTrailTest`, log de falha salvo **antes** da restauração, restauração por
cópia de `/tmp/r14-PermissionService.bak` e conferência por `shasum -a 256` (`31a9623b…00d3`) +
`diff -q` vazio.
