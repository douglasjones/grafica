# GRAF-COM-B1-F3-SC-R06 — REVOGAÇÃO EXPLÍCITA PREVALECE SOBRE A HERANÇA DE PERMISSÕES

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | **F3-SC-R06** (pendência de §11.2 do runbook `GRAF-COM-B1-F3-SC-runbook-operacional.md`) — a revogação de um escopo em **Perfis** não produzia efeito quando o perfil mantinha o **módulo-pai** ativo |
| Módulo | `permissions` — avaliador (`PermissionService::hasPermission`) e o **único** caminho de escrita da matriz (`PermissionService::saveGroupPermissions`) |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | **Backend apenas**: 1 arquivo de produto alterado (`PermissionService.php`) + **1 teste novo** (`PermissionRevocationTest.php`). **Sem** migration, **sem** alteração de schema, **sem** dependência, **sem** arquivo de `frontend/`, **sem** commit, **sem** push, **sem** deploy |
| Entregável | Este relatório + **8 arquivos** de evidência em `docs/reports/evidence/GRAF-COM-B1-F3-SC/` (§0.3) |
| Resultado | Suíte direcionada **21 testes / 133 asserções**; suíte oficial `infrastructure/tests/run-suites.sh suites` — **unit 31/409 · feature 280/4.724 · full 311/5.133**, `steps_failed=0 suite_exit=0`; regressão comercial **29/273**; `php -l` limpo nos 2 arquivos |
| Veredito | **CONCLUÍDO (F3-SC-R06)** com **2 defeitos de projeto encontrados no caminho** (§2.2) e **1 item de documentação a sincronizar** (`R06-P01`, §8). A política de herança **não** foi decidida nem ampliada: o que mudou é que a **revogação explícita** deixou de ser um *no-op* |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "PermissionService hasPermission saveGroupPermissions hasRevokedPermission permissionMatrixModules GroupModulePermission"` | **41 símbolos em 4 arquivos**; código-fonte verbatim relido do disco na própria chamada |
| *Blast radius* de `hasPermission` | `PermissionService` tem **40 chamadores**, com destaque para `EnsureModulePermission` (middleware `module.permission:*` das 25 superfícies), `GroupController`, `ModuleController` e `GroupTemplateController` |
| *Blast radius* de `saveGroupPermissions` | **2 chamadores**, ambos em `GroupController` (`updatePermissions`/store da matriz) |
| *Blast radius* de `hasRevokedPermission` | **1 chamador** (`hasPermission`) — a alteração é folha no grafo |
| Testes que o índice associava | `CommercialRollbackTest` (`PermissionService`, `saveGroupPermissions`) e `PermissionsModuleTest`; **nenhum** cobria a revogação — daí o teste novo ser obrigatório, não opcional |
| Indicador de atualização | Índice **atualizado** (fonte relida do disco, sem `sync` pendente) |
| Leitura direta (complemento) | `PermissionService.php`, `GroupModulePermission.php` (para confirmar `$fillable`), `EnsureModulePermission.php`, `PermissionsModuleTest.php`, `2026_04_22_160005_create_group_module_permissions_table.php` (índices) |

### 0.2 Ambiente de execução

| Item | Valor |
|---|---|
| Execução de testes | runner oficial isolado `infrastructure/tests/run-suites.sh suites` — MySQL 8.0 dedicado (`gpros_grafica_tests`), rede própria `gpros_grafica_tests_network`, imagem `gpros-grafica-runtime:local`, credenciais fora do repositório (`~/.config/gpros-grafica-tests/`) |
| Banco de dev | `gpros_grafica_dev` — **somente `SELECT`** (§6). Nenhuma escrita, nenhuma migration aplicada, `dev` intocado |
| PHP | 8.3.33 · PHPUnit 11.5.55 |

### 0.3 Artefatos da rodada

| Arquivo | Papel |
|---|---|
| `evidence/GRAF-COM-B1-F3-SC/testes-direcionados.log` | `PermissionRevocationTest` + `PermissionsModuleTest` verdes no estado final (**21/133**) |
| `evidence/GRAF-COM-B1-F3-SC/suites-oficiais.log` | suíte oficial completa (unit/feature/full) |
| `evidence/GRAF-COM-B1-F3-SC/regressao-comercial.log` | `CommercialRollbackTest` + `CommercialProvisioningTest` + `CommercialManagerIdentificationTest` (**29/273**) |
| `evidence/GRAF-COM-B1-F3-SC/nc1-leitura-sem-revogacao.log` | **controle negativo 1** — leitura volta a ignorar a revogação ⇒ **5 falhas** |
| `evidence/GRAF-COM-B1-F3-SC/nc2-escrita-sem-restore.log` | **controle negativo 2** — `restore()` desativado ⇒ **1 falha** (T-RV-06) |
| `evidence/GRAF-COM-B1-F3-SC/lint.log` | `php -l` dos 2 arquivos |
| `evidence/GRAF-COM-B1-F3-SC/impacto-duplas-herdadas.sql` + `impacto-dev-select.log` | consulta **read-only** de impacto em dados existentes (resultado: **0**) |

---

## 1. Escopo e limites

**Dentro do escopo**

1. Fazer a **revogação explícita** (linha *soft-deleted* gravada pela matriz de Perfis) prevalecer sobre a **herança do módulo-pai**.
2. Garantir que o caminho de **reconcessão** documentado continue funcionando — sem ele a correção transformaria a revogação em ato **irreversível**.
3. Provar os dois comportamentos com teste de regressão + **controles negativos**.
4. Preservar integralmente o contrato de autorização do `GRAF-COM-B1-ARQ-02` (R3/R4) e a matriz de Perfis como o operador a vê.

**Fora do escopo (deliberadamente)**

| Item | Situação |
|---|---|
| Decidir **se** um escopo **nunca concedido** deve herdar do pai | **D-B1-07 / F2-07 P-01** — decisão de produto **aberta**, **não** tocada aqui. O comportamento atual (herda) está **preservado e travado por teste** (T-RV-01) |
| Regravar/limpar linhas *trashed* existentes | nenhuma escritura em dado; §6 apenas **mede** o impacto |
| Alterar `permissionMatrixModules`, presenters, `frontend/` | **não** alterado: a tela continua exibindo `is_overridden = false` para o escopo revogado, que agora é coerente com a decisão da API |
| Migrations, seeders, dependências, infraestrutura | **não** tocados |
| F4 / próximas fases | **não** iniciadas |

---

## 2. Causa-raiz

### 2.1 Faceta 1 — leitura: a revogação era invisível para o avaliador

`saveGroupPermissions` interpreta o payload da matriz como **lista completa**: todo módulo **ausente** do payload tem a linha **apagada por *soft delete*** (`whereNotIn(...)->delete()`). Ou seja, **`deleted_at` preenchido é o registro do ato administrativo de revogação**.

`hasPermission`, porém, só consultava linhas **vivas** (`findPermissionByModuleId` → `first()` sem `withTrashed()`). Quando o escopo revogado tinha `parent_id` (todos os `level 3`, como `commercial.cost_rules` e `users.perfis`), a ausência de linha viva era interpretada como *"nunca concedido"* e o avaliador **herdava do pai**:

```
hasPermission(company, group, 'commercial.cost_rules', 'view')
  -> findPermissionByModuleId(cost_rules)   == null      (linha revogada é invisível)
  -> module->parent_id == commercial
  -> findPermissionByModuleId(commercial)   == linha viva, can_view = 1
  -> true                                                  <- revogação anulada
```

Resultado prático: desmarcar um escopo na matriz **não** revogava o acesso de ninguém enquanto o perfil mantivesse o módulo-pai — exatamente o risco **F3-SC-R06** registrado no runbook (§1.6 item 1 e §11.2).


### 2.2 Faceta 2 — escrita: a reconcessão nunca reviveu a linha (defeito **mascarado** pela faceta 1)

`saveGroupPermissions` já tentava reviver a linha revogada com `withTrashed()->updateOrCreate(..., ['deleted_at' => null, ...])`. **Isso nunca funcionou**: `GroupModulePermission` usa `SoftDeletes` e **`deleted_at` não está em `$fillable`**, então o `null` era **silenciosamente descartado** pelo *mass assignment* (o projeto não usa `Model::preventSilentlyDiscardingAttributes` — confirmado por `grep` em `app/`, `config/` e `bootstrap/`).

Antes desta correção o defeito era **invisível**: a linha continuava *trashed*, o avaliador não a via e — por causa da **faceta 1** — o acesso voltava pela **herança**. Corrigir apenas a faceta 1 teria produzido uma **regressão funcional**: a revogação passaria a valer e **nada** a desfaria pela tela/API de Perfis (o caminho suportado, §5.3 do runbook, viraria um *no-op* silencioso).

> As duas facetas foram encontradas nesta entrega. A faceta 2 não estava registrada em documento anterior e **só é observável** com a faceta 1 corrigida — é a razão de o T-RV-06 existir e de ele falhar no controle negativo **NC-2** (§5.3).

---

## 3. Correção aplicada

Arquivo único: `backend/app/Modules/Permissions/Services/PermissionService.php` (**+39/−2** linhas: `hasPermission` ganhou o ramo de revogação, `saveGroupPermissions` ganhou o `restore()` e a nova função privada `hasRevokedPermission`).

### 3.1 Leitura — a revogação prevalece sobre a herança

`hasPermission`, antes de herdar do pai, consulta a linha *trashed*:

```php
        if ($module->parent_id) {
            if ($this->hasRevokedPermission($companyId, $groupId, (int) $module->id)) {
                return false;
            }

            $parentPermission = $this->findPermissionByModuleId($companyId, $groupId, (int) $module->parent_id);
```

```php
    private function hasRevokedPermission(int $companyId, int $groupId, int $moduleId): bool
    {
        return GroupModulePermission::forCompany($companyId)
            ->onlyTrashed()
            ->where('group_id', $groupId)
            ->where('module_id', $moduleId)
            ->exists();
    }
```

| Propriedade da decisão | Como é garantida |
|---|---|
| **Só a revogação explícita** muda de comportamento | a checagem exige **linha *trashed* existente**; escopo **nunca concedido** continua herdando (T-RV-01) |
| **Menor privilégio** | a revogação vence a herança e não há *fallback* permissivo depois dela (T-RV-04) |
| **Isolamento multiempresa** | `forCompany($companyId)` **antes** de `onlyTrashed()` — revogação da empresa A não vaza para a B (T-RV-05) |
| **Super-admin preservado** | o *early return* de `super_admin` continua **acima** da checagem, intocado |
| **Custo** | 1 `EXISTS` adicional, só para módulos com `parent_id`, coberto pelo índice único `uq_group_module_permissions_group_module (group_id, module_id)` (§6.2) |

### 3.2 Escrita — `restore()` explícito na reconcessão

```php
                $permission = GroupModulePermission::withTrashed()->updateOrCreate(
                    [ 'group_id' => $group->id, 'module_id' => $module->id ],
                    [ /* flags, created_by, updated_by — sem 'deleted_at' */ ]
                );

                if ($permission->trashed()) {
                    $permission->restore();
                }
```

`restore()` (trait `SoftDeletes`) atribui `deleted_at = null` **direto no atributo** — fora do *mass assignment* — e salva via `newModelQuery()` (sem escopo global), logo encontra a própria linha *trashed*. A chave `'deleted_at' => null` foi **removida** do array de valores por ser *dead code* e por sugerir uma eficácia que não existia.

### 3.3 O que **não** mudou

A ordem de resolução passou a ser `super_admin` → menção explícita (linha viva) → **revogação explícita** → herança do pai, preservando R3/R4 do ARQ-02. `permissionMatrixModules`, presenters, controller, requests, policies, migrations e todo o `frontend/` ficaram **intactos**; nenhuma coluna, índice ou schema foi tocado.

---

## 4. Teste de regressão criado

`backend/tests/Feature/PermissionRevocationTest.php` (**novo**, 7 testes, 58 asserções), no mesmo estilo dos testes de feature existentes (empresa/grupo/usuário próprios + **login real** para obter token).

| ID | Cobre | Asserção central |
|---|---|---|
| **T-RV-01** | autorização **positiva** + **preservação da política em aberto** | conceder `users.perfis` libera o acesso; escopo **nunca concedido** (`users` concedido, `users.perfis` nunca mencionado) **continua herdando** — a decisão de D-B1-07/F2-07 P-01 fica **travada**, não alterada |
| **T-RV-02** | reprodução do defeito pelo **caminho HTTP real** | `GET /api/v1/groups` com `users` vivo e `users.perfis` revogado: **antes** 200, **depois** 403 |
| **T-RV-03** | **escopo comercial de B1** | `commercial.cost_rules` revogado sob `commercial` vivo ⇒ `hasPermission(..., 'commercial.cost_rules', ...)` **false** |
| **T-RV-04** | autorização **negativa** | grupo sem nenhuma concessão continua **negado** (não há *fallback* permissivo introduzido) |
| **T-RV-05** | **isolamento multiempresa** | revogação registrada na empresa A **não** afeta a empresa B (e vice-versa) |
| **T-RV-06** | **contrato de escrita / reconcessão** (faceta 2) | revogar ⇒ linha *soft-deleted* + 403; reconceder pela **matriz de produto** (por um segundo administrador, porque o primeiro perdeu o direito de editar a matriz) ⇒ `deleted_at` **nulo**, **nenhuma** linha *trashed*, 200 e `hasPermission` **true** |
| **T-RV-07** | **reflexo na tela Perfis** | a matriz do grupo expõe o escopo revogado com `is_overridden = false` e flags `false` — o operador **vê** a revogação e a UI concorda com a API |

Detalhes do harness que custaram correção durante a fase (registrados para quem reusar o padrão):

1. **O ator da matriz precisa de `users.perfis,update`** — nos cenários T-RV-02/T-RV-07 o ator foi revogado **por si mesmo** na primeira versão e recebia 403 no próprio `PUT`; passou-se a conceder o escopo ao ator **antes** de revogar o do **alvo**.
2. **`forgetGuards()` é obrigatório ao trocar de ator** em teste de feature: o `RequestGuard` mantém o usuário resolvido entre requisições do mesmo teste e **mascararia** a troca de token (a mesma armadilha já documentada no harness de B0). Sem isso, o T-RV-06 recebia **200** de um usuário que **tinha** a permissão — falso verde. Helper `asActor()` criado para isso.
3. **Reaproveitamento**: `createActor(Company, Group)` foi extraído de `companyWithActor()` para permitir **dois** administradores na mesma empresa.

---

## 5. Evidências de execução

### 5.1 Suíte direcionada (estado final, verde)

```
php vendor/bin/phpunit tests/Feature/PermissionRevocationTest.php tests/Feature/PermissionsModuleTest.php
OK (21 tests, 133 assertions)
```

### 5.2 Controle negativo **NC-1** — leitura voltando a ignorar a revogação

Mutação: `hasRevokedPermission()` forçado a `return false` (simula exatamente o código **antes** da correção).

```
Tests: 7, Assertions: 35, Failures: 5
 1) test_revoked_functionality_does_not_inherit_from_parent_over_http        (200 em vez de 403)
 2) test_revoked_commercial_cost_scope_does_not_inherit_from_commercial_module
 3) test_revocation_is_isolated_by_company
 4) test_regranting_a_revoked_scope_revives_the_row_and_the_access
 5) test_permission_matrix_reflects_revocation_instead_of_inheritance
```

T-RV-01 e T-RV-04 **permanecem verdes** — coerente: não dependem de revogação, e é isso que prova que a suíte não é um *no-op* global. Log: `nc1-leitura-sem-revogacao.log`.

### 5.3 Controle negativo **NC-2** — escrita sem `restore()`

Mutação: bloco `if ($permission->trashed()) { $permission->restore(); }` comentado.

```
Tests: 7, Assertions: 55, Failures: 1
 1) test_regranting_a_revoked_scope_revives_the_row_and_the_access
    Failed asserting that … "deleted_at": "2026-11-05 19:48:18" … is null
```

Prova direta da **faceta 2**: sem `restore()`, a reconcessão deixa a linha *trashed* — e, com a leitura corrigida, o acesso **não** volta. Log: `nc2-escrita-sem-restore.log`.

### 5.4 Restauração provada

| Verificação | Resultado |
|---|---|
| `shasum -a 256` antes das mutações | `222dd7fe4e9891323a89146ba1dbb745eceba8d055629deb3348747501b8b27d` |
| `shasum -a 256` após a última restauração | **idêntico** |
| `diff` contra o backup (`/tmp/r06-nc/PermissionService.php.bak`) | **vazio** |
| Resíduo de mutação (`grep -c 'NC-1'`) | **0** |
| `php -l` | limpo |
| `sha256` final (estado entregue) | `PermissionService.php` **222dd7fe…8b27d** (idêntico ao pré-mutação) · `PermissionRevocationTest.php` `78191dc0…f99cc` |

### 5.5 Suíte oficial e regressão

| Execução | Resultado |
|---|---|
| `infrastructure/tests/run-suites.sh suites` | `unit EXIT=0 31/409` · `feature EXIT=0 280/4.724` · `full EXIT=0 311/5.133` · `steps_failed=0 suite_exit=0 suites_ran=1` |
| `CommercialRollbackTest` + `CommercialProvisioningTest` + `CommercialManagerIdentificationTest` | `OK (29 tests, 273 assertions)` — as negações comerciais de B1 continuam valendo |
| `php -l` nos 2 arquivos | sem erros |

---

## 6. Impacto em dados existentes (medido, não presumido)

A correção muda o **significado** de linhas *trashed* que já existiam: antes eram *no-ops*; agora são revogações **efetivas**. Por isso o impacto foi **medido** no banco de dev, com `SELECT` somente-leitura (nenhuma escrita).

### 6.1 Consulta de impacto (duplas que perderiam acesso)

`evidence/GRAF-COM-B1-F3-SC/impacto-duplas-herdadas.sql` — conta duplas `grupo × escopo revogado` em que o grupo mantém o **pai vivo com flag ligada** (isto é, exatamente os casos em que a herança "devolvia" o acesso):

```
escopo_revogado | pai_herdado | duplas
--------------------------------------
(0 linhas)
```

Complemento (`impacto-dev-select.log`):

| Métrica | Valor |
|---|---|
| linhas **vivas** em `group_module_permissions` | 18 |
| linhas **revogadas** | **0** |
| revogadas em escopo **filho** | **0** |
| grupos | 2 |
| usuários | 1 |

**Conclusão:** no estado atual do banco de dev **não existe nenhuma concessão revogada** — o impacto da correção sobre dados existentes é **zero**. A consulta fica versionada para ser reexecutada em **produção/homologação antes do deploy** (item **R06-P02**).

### 6.2 Custo da consulta adicional

`SHOW INDEX FROM group_module_permissions` (dev):

| Índice | Colunas | Papel na nova consulta |
|---|---|---|
| `uq_group_module_permissions_group_module` (único) | `group_id`, `module_id` | os **dois predicados de igualdade** da nova consulta usam exatamente esse prefixo ⇒ `EXISTS` atendido por índice |
| `idx_gmp_company_id` | `company_id` | filtro de empresa aplicado como resíduo |
| `group_module_permissions_module_id_foreign` | `module_id` | alternativa |

Nenhum índice novo foi criado (não houve migration).

---

## 7. Contrato preservado

| Referência | Como foi preservada |
|---|---|
| **ARQ-02 R3** — concessão revogada não é ressuscitada por rotina de provisionamento | M-B continua **não** inserindo linha para dupla já existente (inclusive *trashed*); nada tocado na migration |
| **ARQ-02 R4** — decisão de autorização **sempre** no backend | a correção é **inteiramente** no backend; nenhuma regra foi movida para a UI |
| **D-B1-07 / F2-07 P-01** — herança para escopo **nunca concedido** | **não** decidida; comportamento atual mantido e **travado** por T-RV-01 |
| Matriz de Perfis (`permissionMatrixModules`, `is_overridden`) | inalterada; o escopo revogado continua `is_overridden = false` — e agora a UI **concorda** com a API (T-RV-07) |
| `SaveGroupPermissionsRequest` / `GroupPolicy` / `EnsureModulePermission` | inalterados |
| Semântica de escrita (`saveGroupPermissions` = lista completa) | inalterada; só a **reconcessão** passou a ser efetiva (o que já era a intenção declarada do código e do runbook §5.2) |

---

## 8. Riscos residuais e pendências

| ID | Item | Severidade | Encaminhamento |
|---|---|---|---|
| **R06-P01** | **Deriva documental** no `GRAF-COM-B1-F3-SC-runbook-operacional.md`: §1.6 item 1 (ordem de resolução), §5 ("a API não enxerga concessões revogadas") e §11.2 (**F3-SC-R06 registrado como risco **não** corrigido**) passam a descrever comportamento que **mudou**. O texto **não** foi editado nesta entrega: é documento **homologado** (R0/R1, com revisão controlada) e a alteração merece revisão própria | **média** | Gerente autorizar a revisão **R2** do runbook: F3-SC-R06 sai de "risco pendente" para "corrigido com evidência", §1.6 item 1 passa a `… → revogação explícita → herança`, e o §5 ganha a nota de que a revogação **agora** prevalece |
| **R06-P02** | Impacto em **produção** não medido (dev = dev, 0 linhas revogadas). Em base real podem existir linhas *trashed* antigas que hoje são *no-ops* e passarão a revogar | **alta (se houver linhas)** | rodar `impacto-duplas-herdadas.sql` (read-only) em homologação/produção **antes** do deploy e anexar o resultado ao chamado; se retornar linhas, decisão gerencial caso a caso (a revogação é o comportamento **correto**, mas o efeito é sentido como perda de acesso) |
| **R06-P03** | Política de herança para escopo **nunca concedido** continua **em aberto** (D-B1-07 / F2-07 P-01) | média | mantida deliberadamente fora do escopo; T-RV-01 **trava** o comportamento atual para que uma futura decisão seja consciente |
| **R06-P04** | Custo: +1 `EXISTS` por checagem de escopo **com pai** no middleware | baixa | indexado (§6.2); medir apenas se houver regressão de latência em produção |
| **R06-P05** | **Sem** controle negativo dedicado à **tela** (a matriz é coberta por T-RV-07 via API; não há runner de teste de frontend no repositório) | baixa | mesma pendência já registrada nas fases anteriores (F3-R02 / F2-R05); reexecutar o roteiro CDP de Perfis quando houver mudança de UI |
| **R06-P06** | Armadilha de teste: `RequestGuard` mantém o usuário entre requisições do mesmo teste; qualquer teste futuro com **dois atores** precisa de `forgetGuards()` | baixa | helper `asActor()` no teste novo; registrar no padrão de testes (§4, nota 2) |

### 8.1 Defeitos corrigidos durante a própria fase

| ID | Defeito | Correção |
|---|---|---|
| **D-R06-01** | T-RV-02/T-RV-07 revogavam o escopo do **próprio ator**, que então recebia 403 no `PUT` da matriz | conceder ao ator **antes** de revogar o do alvo |
| **D-R06-02** | T-RV-06 dava **falso verde** por reutilizar o usuário do ator anterior (cache do `RequestGuard`) | helper `asActor()` com `Auth::forgetGuards()` |
| **D-R06-03** | A reconcessão documentada **nunca** funcionou (`deleted_at` fora de `$fillable`) — descoberto porque T-RV-06 falhou | `restore()` explícito (§3.2) |

---

## 9. Estado do repositório

| Item | Situação |
|---|---|
| `git log -1` | `ab5f40b feat(commercial): implementa configuracao de itens F3-CF-02` — **nenhum commit novo** |
| Arquivos desta entrega | `M backend/app/Modules/Permissions/Services/PermissionService.php` · `?? backend/tests/Feature/PermissionRevocationTest.php` · `?? docs/reports/GRAF-COM-B1-F3-SC-R06-relatorio.md` · `?? docs/reports/evidence/GRAF-COM-B1-F3-SC/` (o `impacto-duplas-herdadas.sql`; os **8** `.log` são cobertos por `.gitignore:62 *.log`) · `M AGENTS.md` (entrada do histórico de 05/11) |
| Árvore de trabalho | já vinha **suja** de entregas anteriores não commitadas — **17 `M` + 188 `??`** no total (`git status --porcelain`), dos quais esta entrega responde por **2 `M`** (`PermissionService.php`, `AGENTS.md`) e **3 `??`** (teste novo, relatório, `evidence/`). **Atenção:** `M backend/tests/Feature/PermissionsModuleTest.php` e `?? docs/reports/GRAF-COM-B1-F3-SC-runbook-operacional.md` são **pré-existentes** (F3 de 04/11) — **não** foram tocados nesta rodada |
| Migrations | **nenhuma** criada ou aplicada; `migrations-core` intocado; banco **dev** intocado (só `SELECT`) |
| Resultado do deploy pendente | aplicação é **ato de deploy**; nada foi executado em dev |
| Push / deploy / build | **nenhum** |
| `frontend/` | **nenhum** arquivo tocado |

Mensagem de commit sugerida (quando autorizado):

```
fix(permissions): revogacao explicita prevalece sobre a heranca do pai (F3-SC-R06)

- hasPermission: linha revogada (deleted_at) bloqueia o fallback ao modulo-pai
- saveGroupPermissions: restore() explicito na reconcessao (deleted_at nao e fillable)
- PermissionRevocationTest: T-RV-01..07 (revogacao, heranca preservada, isolamento, reconcessao)
```

---

## 10. Veredito

**CONCLUÍDO (F3-SC-R06).** A revogação explícita de um escopo na matriz de Perfis **passa a valer** mesmo com o módulo-pai ativo, e a **reconcessão continua funcionando** — as duas metades do defeito estão corrigidas, cada uma provada por um controle negativo independente (NC-1: 5 falhas; NC-2: 1 falha) com restauração comprovada por `shasum` + `diff` vazio. O comportamento de **escopo nunca concedido** (herda) foi **preservado** e ficou **travado por teste**, mantendo intacta a decisão de produto em aberto (D-B1-07 / F2-07 P-01). Suíte oficial verde (**311 testes / 5.133 asserções**), regressão comercial verde (**29/273**), impacto em dados existentes **medido e igual a zero** no ambiente de dev.

**Ressalvas:** **R06-P01** (runbook precisa de revisão R2 para deixar de descrever o defeito como pendente) e **R06-P02** (medir o impacto em produção **antes** do deploy). Nada foi commitado, empilhado, migrado ou implantado.

