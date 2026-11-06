# GRAF-COM-B1-F3 — M-A/M-B · ESCOPOS DE CUSTO COMERCIAL E CONCESSÃO AO GESTOR — RELATÓRIO

## 0. Controle do documento

| Campo | Conteúdo |
|---|---|
| Fase | **F3** do `GRAF-COM-B1` — implementação de **M-A** e **M-B** |
| SPEC | `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` (**R2**; implementado sobre a **R1**) — §2.4 (G-4R), §3.3 (R1–R8), §4.2 (P2–P7), §4.3, §4.4 e §6 (31 casos) |
| Revisão deste relatório | **R2** (R0 = entrega de 2026-11-04; R1 = validação final independente, §5.5; **R2 = encerramento das pendências documentais** após `GRAF-COM-B1-F3-02` (decisões de classe A/B) e `GRAF-COM-B1-F3-03` (runbook + alinhamentos) — **nenhum resultado de teste, contagem ou evidência da R0/R1 foi alterado**) |
| Branch / commit-base | `main` · `be65f6c` (2026-11-04 11:13:24 -0300) — **nenhum commit** desta fase |
| Natureza da entrega | **2 migrations novas** (`migrations-core`) + **3 classes de teste novas** + **2 testes existentes ajustados** |
| Escopo negativo | sem `frontend/`, sem seeder, sem controller/rota/request/model, sem dependência, sem migration aplicada em `dev`/produção |
| Veredito | **APTO PARA AVALIAÇÃO** na R1 → **CONCLUÍDO (R2)**: 31/31 casos verdes, 8 controles negativos, **F3-P01 encerrada** (aceite gerencial registrado em `GRAF-COM-B1-F3-02` §2.1) e **SD-01** fechada pelo mecanismo **R-1** (§10) |

### 0.1 Ferramentas de análise utilizadas (`AGENTS.md`)

| Ferramenta | Uso |
|---|---|
| **CodeGraph** `codegraph_explore` | confirmação do caminho de escrita e do portão de permissão antes dos ajustes de teste: `PermissionService` (`saveGroupPermissions` em `:135`, `withTrashed()->updateOrCreate`), `GroupModulePermission` (`SoftDeletes`, `forCompany`), `GroupTemplatePermission` (sem soft delete) e `EnsureModulePermission` (nega sem `is_active`) |
| Leitura direta | as duas migrations, as 3 classes novas, `PermissionsModuleTest`, `BusinessDomainLegacyRemovalTest`, `TestCase.php`, `phpunit.xml`, `infrastructure/tests/run-suites.sh`, `docker-compose.tests.yml` e a SPEC F2-08 |
| `grep` | contagem de casos (`public function test_`), localização de `Log::warning`/`throw`/`down()` nas migrations e verificação de que M-A/M-B não referenciam `frontend/` |
| `docker` + MySQL (somente `SELECT`) | banco de testes (`gpros_grafica_tests`): `migrations` (batch 12), `modules` (nível/ordem/`route`/`is_active`); banco de dev: confirmação de **não aplicação** (§5.4) |
| `git` (somente leitura) | `rev-parse`, `log -1`, `status --porcelain` (§8) |

### 0.2 Convenção de marcadores

| Marcador | Significado |
|---|---|
| **[FATO]** | verificado no código/banco/execução pelo caminho citado |
| **[INFERÊNCIA]** | dedução a partir de fato verificado, sem observação direta |
| **[RECOMENDAÇÃO]** | proposta desta rodada, sujeita a aceite do Gerente |
| **T-xx-nn** | caso de teste da SPEC F2-08 §6 |
| **NC-n** | controle negativo desta entrega (§6) |
| **F3-Pnn** | pendência (§9) |
| **D-n** | defeito encontrado na própria entrega (§7) |

---

## 1. Escopo executado

**[FATO]** A SPEC F2-08 §10.3 condicionava o início de F3 a três decisões de **classe A** (DP-SC-01 G-4R, DP-SC-05 filtro de `is_active`, DP-SC-07 `Log::`/contadores). Esta entrega **implementa literalmente as recomendações da R1** para as três e registra a confirmação formal como pendência (**F3-P01**, §9) — nenhuma delas foi reinterpretada. **[R2]** A confirmação formal chegou: `F3-P01` está **ENCERRADA** (§9) com o aceite registrado em `GRAF-COM-B1-F3-02` §2.1.

| Entregue | Arquivo | Tamanho |
|---|---|---|
| **M-A** — catálogo de navegação dos dois escopos | `backend/database/migrations-core/2026_11_04_120000_provision_commercial_cost_scopes_navigation.php` | 209 linhas |
| **M-B** — template `admin` + concessão ao gestor (G-4R) | `backend/database/migrations-core/2026_11_04_120100_provision_commercial_cost_rules_permissions.php` | 279 linhas |
| **T-MG-01…12** | `backend/tests/Feature/CommercialManagerIdentificationTest.php` | 672 linhas |
| **T-RB-01…06** | `backend/tests/Feature/CommercialRollbackTest.php` | 546 linhas |
| **T-PV-01…11** | `backend/tests/Feature/CommercialProvisioningTest.php` | 850 linhas |
| **T-SC-08** (ajuste) | `backend/tests/Feature/BusinessDomainLegacyRemovalTest.php` — catálogo de **22 → 24** slugs | 406 linhas |
| **T-SC-09** (novo caso em classe existente) | `backend/tests/Feature/PermissionsModuleTest.php` — `test_permission_matrix_exposes_commercial_cost_scopes` (`:496`) | 647 linhas |

**[FATO]** Total de casos da SPEC cobertos: **11 (T-PV) + 12 (T-MG) + 6 (T-RB) + 2 (T-SC) = 31** — exatamente a lista de §6.1, §6.2, §6.3 e §6.4.

---

## 2. Entregáveis técnicos

### 2.1 M-A — `2026_11_04_120000_provision_commercial_cost_scopes_navigation.php` (209 linhas)

**[FATO]** Registra os dois escopos de custo comercial como funcionalidades de **nível 3** sob o agrupador `commercial`, **sem rota** — e isso é proposital: `MenuService::getUserMenu` só deixa entrar no menu funcionalidade de nível 3 **com** `route` (`backend/app/Modules/Permissions/Services/MenuService.php:33-42`, comentário em `:26-32`), logo o menu lateral **não muda** e os escopos existem apenas para a matriz de permissões:

| Slug | Nome | `level` | `order` | `route` | `is_permissionable` |
|---|---|---|---|---|---|
| `commercial.configurations` | Configurações de item | 3 | 4 | `NULL` | `true` |
| `commercial.cost_rules` | Regras de custo | 3 | 5 | `NULL` | `true` |

`order` 4 e 5 continuam a numeração já usada pelos filhos existentes (1 `customers`, 2 `catalog`, 3 `categories`) — `2026_10_20_140400`.

| Regra da SPEC | Onde está na migration | Como foi encarnada |
|---|---|---|
| **P2** (§4.2, classe B) | `:70-72` | `modules` vazia ⇒ `return` **sem log** (base de CI/`RefreshDatabase`) |
| **P3** (§4.2, classe C) | `:88-94` | catálogo populado **sem** `commercial` ⇒ `throw RuntimeException` com instrução |
| **P4** (§4.2, classe C') | `:98-100` | `commercial` com `level ≠ 2` ⇒ anomalia `parent_level_anomalous` + segue |
| **P5a** | `:108-127` | slug existe no mesmo pai ⇒ atualização **não estrutural** (`name`, `route`, `icon`, `order`) |
| **P5b** | `:190-208` (via `:109`) | slug existe com **outro** `parent_id` ⇒ `throw` **dentro da transação** (nada é escrito) |
| **R6** | `:116-122` vs `:129-144` | `is_active` **só** no `insert` de linha nova; **nunca** no `update`; invariante `modules_reactivated => 0` no log (`:164`) |
| **R8 / R1-05** | `:84`, `assertCompatibleParent` | nenhum SQL referencia `deleted_at` (a coluna **não existe** em `modules`) |
| **Transação** (§4.3) | `:81` / `:148` | todo o DML em `DB::transaction(...)`: `throw` não deixa metade do catálogo gravado |
| **Log** (§4.4 / DP-SC-07) | `:151-157`, `:160-165` | **1** `warning` (só quando há anomalia) + **1** `info` por execução, com contadores |
| **R1** (§3.3) | `:179-182` | `down()` **intencionalmente vazio**, com o runbook no docblock (`:168-178`) |

### 2.2 M-B — `2026_11_04_120100_provision_commercial_cost_rules_permissions.php` (279 linhas)

**[FATO]** Duas camadas independentes, cada uma *insert-if-absent*:

| Camada | Alvo | Regra | Efeito |
|---|---|---|---|
| **2 — template `admin`** | `group_template_permissions` | **R5** (`:129-147`) | 2 linhas com as 4 flags verdadeiras **quando** o template existe; se já houver linha, **não** sobrescreve |
| **3 — gestor (G-4R)** | `group_module_permissions` | **R3** (`:202-227`) | 1 linha por grupo gestor existente, com as **flags do pai `commercial`** |

| Regra da SPEC | Onde está | Como foi encarnada |
|---|---|---|
| **G-4R** (§2.4) | `:154-162`, `:169-177` | `LOWER(name) ∈ {admin, administrador}` **E** (`group_template_id` = template `admin` **OU** `NULL`); nome é condição **necessária**, template apenas **restringe** |
| Cenário 6 (falha fechada) | `:169-177` | nome protegido com template **estranho** ⇒ não recebe + contador `managers_skipped_foreign_template` |
| Cenário 9 (minúsculas) | `:156` | `whereRaw('LOWER(name) IN (?, ?)')` — `whereIn` sobre `name` **não** alcançaria `administrador` |
| Dois gestores por empresa | `:154-162` | **nunca** `->first()`: `->get()` e laço |
| **DP-SC-05** (sem filtro de `is_active`) | `:154-162` | não filtra `groups.is_active` — espelho de P-1/P-2 |
| **R3** | `:202-205` | consulta **sem** filtro de soft delete: concessão revogada (linha *trashed*) **não** ressuscita e não estoura o unique `(group_id, module_id)` |
| **R7** | `:117-151` vs `:153` | ausência de template **pula** só a camada 2 — a camada 3 roda (sem *early-return*) |
| **P6** | `:183-193` | gestor sem linha no pai ⇒ `managers_skipped_no_parent`, sem flags inventadas |
| **P7** | `:235-238` | existem grupos e **nenhum** gestor ⇒ anomalia `no_manager_group` (segue, não bloqueia o deploy) |
| **Órfã** | `:110-115` | M-B antes de M-A ⇒ anomalia `scope_modules_absent` e **nenhuma** escrita |
| **Cenário 10** (não cruza empresas) | `:214` | `company_id` vem **do próprio grupo** |
| **Log** (§4.4) | `:249-260` | 1 `warning` (se houver anomalia) + 1 `info` com os 5 contadores |
| **R1 + R5** | `:275-278` | `down()` **intencionalmente vazio**: nada de `delete()`, nada em `group_template_permissions` |

### 2.3 Isolamento dos testes (`forgetProvisionedScopes`)

**[FATO]** As três classes usam `DatabaseTransactions` (`CommercialProvisioningTest.php:38`, `CommercialManagerIdentificationTest.php:38`, `CommercialRollbackTest.php:43`) e o banco oficial de testes recebe `php artisan migrate` **antes** das suítes — logo os dois escopos e as concessões de M-B **já estão gravados** quando a primeira classe roda. Exercitar `up()` como provisionamento real exige partir do catálogo **anterior** à migration.

```php
private function forgetProvisionedScopes(): void
{
    $ids = $this->scopeIds();          // ids de commercial.configurations/cost_rules

    if ($ids === []) {
        return;
    }

    // As FKs restringem o DELETE em `modules`: dependentes primeiro.
    DB::table('group_template_permissions')->whereIn('module_id', $ids)->delete();
    DB::table('group_module_permissions')->whereIn('module_id', $ids)->delete();
    DB::table('modules')->whereIn('id', $ids)->delete();

    $this->assertSame([], $this->scopeIds(), 'fixture pré-migração: escopos devem estar ausentes.');
}

protected function setUp(): void
{
    parent::setUp();

    $this->forgetProvisionedScopes();
}
```

`CommercialProvisioningTest.php:288-309`, `CommercialManagerIdentificationTest.php:217`, `CommercialRollbackTest.php:183`.

| Propriedade | Como é garantida |
|---|---|
| Escopo da limpeza | só os **dois** `module_id` — nenhuma outra linha do catálogo é tocada |
| Invisibilidade para as outras classes | DML dentro da transação de `DatabaseTransactions`, desfeita no teardown |
| Cenário válido | `assertSame([], scopeIds())` **falha alto** se a limpeza não funcionar (impede teste tautológico) |
| Ordem do `DELETE` | dependentes → `modules` (FK restritiva) |

### 2.4 Arquivos que **não** foram tocados

**[FATO]** `frontend/` (nenhum arquivo), `database/seeders/**`, `app/**` (nenhum controller, request, model, service, middleware, rota), `composer.json`, `package.json`, `docker-compose*.yml`, `phpunit.xml`, `infrastructure/tests/run-suites.sh`. As duas migrations são o único artefato de produto.

---

## 3. Decisões de implementação

### 3.1 G-4R — "nome protegido **e** template `admin`" (não "ou")

A SPEC §2.4 descreve G-4R como conjunção com precedência do **nome**:

| Grupo | `LOWER(name)` | `group_template_id` | Recebe? | Caso |
|---|---|---|---|---|
| `Administrador` | `administrador` | `admin` | **sim** | T-MG-01 |
| `admin` | `admin` | `NULL` | **sim** (template não restringe `NULL`) | T-MG-02 |
| `João Administrador` | `joão administrador` | `admin` | **não** — nome derivado | T-MG-03 |
| `Analista` | `analista` | `admin` | **não** — nome não protegido | T-MG-04 |
| `Administrador` (`deleted_at`) | — | — | **não** (soft delete fora da consulta) | T-MG-05 |
| `administrador` | `administrador` | template **estranho** | **não** — falha fechada | T-MG-06 |

**[INFERÊNCIA]** A consequência é deliberada: um grupo chamado `analista` com template `admin` **não** recebe os escopos — o privilégio é do **cargo protegido**, não do template. O contrário (dar por template) transformaria qualquer grupo criado a partir do `admin` em gestor de custo, contra §2.4.

### 3.2 DP-SC-01 / DP-SC-05 / DP-SC-07 — assumidas aprovadas

| DP | Recomendação da R1 | Implementado | Risco se o Gerente decidir o contrário |
|---|---|---|---|
| **DP-SC-01** | G-4R como acima | `:154-177` | Se virar "todo grupo com template `admin`", T-MG-02/03/04/06 precisam mudar de expectativa (4 casos) |
| **DP-SC-05** | **não** filtrar `groups.is_active` (espelha P-1/P-2) | `:154-162` | Filtrar deixaria grupo gestor desativado sem os escopos ao ser reativado |
| **DP-SC-07** | 1 `Log::info` + 1 `Log::warning` por migration, com contadores | `M-A:151-165`, `M-B:249-260` | Sem contador, NC-3/NC-8 ficariam invisíveis em produção |

**[APROVADO — R2]** As três decisões de classe A foram **aceitas pelo Gerente** e o aceite está registrado em `docs/reports/GRAF-COM-B1-F3-02-fechamento-decisoes.md` §2.1 (que encerra **F3-P01**, §2.2). A implementação **não** reinterpretou nenhuma das três; apenas as executou e as travou por teste. Nenhum caso precisou mudar de expectativa.

### 3.3 P6/P7 — falha fechada **com rastro**, nunca em silêncio

`P6` (gestor sem linha no pai) e `P7` (existem grupos, nenhum gestor) **não** interrompem o deploy: escrevem `Log::warning` com o contador e seguem. A escolha segue §4.2/§4.4: **o que não pode** é conceder *flag* inventada (P6) ou passar despercebido (P7) — o que não se pode é derrubar a migration de um cliente real por inconsistência de cadastro. `T-PV-06` prova as duas pontas: nenhuma linha criada **e** `Log::warning` presente.

### 3.4 A migration é o artefato; o seeder **não** foi estendido

**[FATO]** `CoreModuleSeeder` **não** menciona os dois escopos. A decisão é da SPEC: o catálogo comercial cresce por **migration aditiva** em `migrations-core` (§2.1 do fluxo obrigatório do `AGENTS.md`), não por seeder — o seeder provisiona o **núcleo**, e escopo comercial não é núcleo. **[INFERÊNCIA]** Consequência aceita: `migrate:fresh` produz o catálogo correto porque roda as migrations, mas um `db:seed` isolado **não** cria os escopos — mesma característica de todas as funcionalidades comerciais já existentes (mesmo padrão de `2026_10_20_140400`).

---

## 4. Matriz dos 31 casos

**[FATO]** **30 métodos novos** + **1 existente ajustado** (`T-SC-08`) + `T-SC-09` acrescentado a `PermissionsModuleTest`. Execução final (`docs/reports/evidence/GRAF-COM-B1-F3/f3-testes-direcionados.log`):

| Classe | Casos | Asserções | Resultado |
|---|---|---|---|
| `CommercialProvisioningTest` | **11** | 95 | OK |
| `CommercialManagerIdentificationTest` | **12** | 116 | OK |
| `CommercialRollbackTest` | **6** | 62 | OK |
| `PermissionsModuleTest` (inclui T-SC-09) | 14 | 75 | OK |
| `BusinessDomainLegacyRemovalTest` (inclui T-SC-08) | 10 | 1.689 | OK |

### 4.1 T-PV — provisionamento (M-A + M-B juntas)

| ID | Método (`CommercialProvisioningTest.php`) | O que fica provado |
|---|---|---|
| T-PV-01 | `test_t_pv_01_em_base_recem_migrada_nao_falha_e_nao_registra_log` (`:318`) | **S0/P2**: `modules` vazia ⇒ `up()` nas duas migrations **não** cria nada e **não** loga (`spyLog`) |
| T-PV-02 | `…t_pv_02_base_completa_registra_modulos_template_e_gestor` (`:343`) | **S1**: 2 módulos nível 3/`route NULL`/`order` 4-5 + 2 linhas no template `admin` + 1 concessão do gestor com as flags do pai |
| T-PV-03 | `…t_pv_03_sem_template_pula_camada_2_e_ainda_concede_ao_gestor` (`:420`) | **R7**: sem template `admin`, camada 2 vazia e camada 3 **concedida** |
| T-PV-04 | `…t_pv_04_catalogo_sem_commercial_falha_alto_e_nao_escreve_nada` (`:467`) | **P3**: `RuntimeException` **e** catálogo intacto (transação) |
| T-PV-05 | `…t_pv_05_nivel_anomalo_do_pai_registra_anomalia_e_provisiona` (`:497`) | **P4**: `level ≠ 2` ⇒ `warning parent_level_anomalous` + provisiona mesmo assim |
| T-PV-06 | `…t_pv_06_sem_gestor_nao_concede_e_registra_anomalia` (`:528`) | **P7**: nenhuma concessão + `warning no_manager_group` |
| T-PV-07 | `…t_pv_07_reexecucao_e_idempotente_e_nao_duplica` (`:572`) | **P5a/R3/R5**: 2ª execução não duplica módulos, template nem concessão |
| T-PV-08 | `…t_pv_08_permissions_antes_de_navigation_nao_cria_concessao_orfa` (`:646`) | **M-B antes de M-A**: `scope_modules_absent`, zero escrita |
| T-PV-09 | `…t_pv_09_slug_ocupado_por_outro_pai_falha_sem_escrever_o_outro_escopo` (`:699`) | **P5b**: slug com `parent_id` alheio ⇒ `throw` e **nenhum** dos dois escopos gravado |
| T-PV-10 | `…t_pv_10_reaplicacao_nao_reativa_modulos_desativados` (`:761`) | **R6**: `is_active = 0` sobrevive à reaplicação (`modules_reactivated = 0`) |
| T-PV-11 | `…t_pv_11_migration_nao_depende_de_deleted_at_em_modules` (`:800`) | **R8**: nenhuma referência a `deleted_at`/`withTrashed` no SQL de módulos |

### 4.2 T-MG — identificação do gestor (G-4R)

| ID | Método (`CommercialManagerIdentificationTest.php`) | O que fica provado |
|---|---|---|
| T-MG-01 | `…t_mg_01_administrador_com_template_admin_recebe_os_dois_escopos` (`:281`) | caso canônico: `administrador` + template `admin` ⇒ 2 concessões |
| T-MG-02 | `…t_mg_02_administrador_sem_template_tambem_recebe` (`:311`) | template `NULL` **não** bloqueia (o nome é a condição necessária) |
| T-MG-03 | `…t_mg_03_nome_derivado_administrador_copia_nao_recebe` (`:332`) | `Administrador (cópia)` **não** recebe — igualdade, não `LIKE` |
| T-MG-04 | `…t_mg_04_grupo_comum_com_template_admin_nao_recebe` (`:363`) | template `admin` **sem** nome protegido **não** recebe |
| T-MG-05 | `…t_mg_05_gestor_soft_deleted_nao_recebe` (`:386`) | grupo gestor com `deleted_at` **não** recebe |
| T-MG-06 | `…t_mg_06_nome_protegido_com_template_estranho_falha_fechado` (`:409`) | nome protegido + template estranho ⇒ **não** recebe + contador de pulados |
| T-MG-07 | `…t_mg_07_gestor_sem_linha_no_pai_nao_recebe_flags_inventadas` (`:440`) | **P6**: sem linha em `commercial` ⇒ zero concessão + `warning manager_without_parent_row` |
| T-MG-08 | `…t_mg_08_reexecucao_nao_duplica_concessao_do_gestor` (`:473`) | idempotência da camada 3 |
| T-MG-09 | `…t_mg_09_concessao_revogada_nao_e_ressuscitada` (`:515`) | **R3**: linha *trashed* **não** volta e o unique não estoura |
| T-MG-10 | `…t_mg_10_gestor_nao_esta_no_vocabulario_protegido` (`:573`) | `Gestor`/`Gerente` **não** são nomes protegidos (vocabulário fechado) |
| T-MG-11 | `…t_mg_11_nome_em_minusculas_e_reconhecido_pelo_lower` (`:598`) | `ADMINISTRADOR`/`Admin` reconhecidos por `LOWER(name)` no SQL |
| T-MG-12 | `…t_mg_12_concessao_nao_cruza_empresas` (`:626`) | `company_id` da concessão é o **do grupo**, nunca o de outra empresa |

### 4.3 T-RB — reversão (R1)

| ID | Método (`CommercialRollbackTest.php`) | O que fica provado |
|---|---|---|
| T-RB-01 | `…t_rb_01_down_de_ma_nao_remove_modulos_nem_concessoes` (`:235`) | `down()` de M-A é **no-op**: módulos e concessões permanecem |
| T-RB-02 | `…t_rb_02_down_de_mb_nao_altera_concessoes` (`:270`) | `down()` de M-B **não** apaga concessão nem `group_template_permissions` (R5) |
| T-RB-03 | `…t_rb_03_ciclo_down_up_reconstitui_concessao_do_gestor` (`:319`) | ciclo `down()`+`up()` reconstitui a concessão do gestor |
| T-RB-04 | `…t_rb_04_ciclo_preserva_created_by_e_flags_de_outro_grupo` (`:386`) | ciclo preserva `created_by` e **não** toca as flags de outro grupo |
| T-RB-05 | `…t_rb_05_reativacao_involuntaria_impedida_no_ciclo` (`:455`) | módulo desativado **não** é reativado pelo ciclo (R6) |
| T-RB-06 | `…t_rb_06_ciclo_preserva_modulo_desativado_e_concessao_revogada` (`:487`) | ciclo preserva `is_active = 0` **e** a concessão revogada continua revogada |

### 4.4 T-SC — segurança do catálogo e da matriz

| ID | Método | O que fica provado |
|---|---|---|
| **T-SC-08** | `BusinessDomainLegacyRemovalTest::test_only_structural_modules_and_no_functional_entitlement_remain` (`:138`) | `modules` contém **exatamente** os **24** slugs de `CORE_MODULE_SLUGS` (`:66-94`), agora incluindo `commercial.configurations` e `commercial.cost_rules`; comparação por **igualdade de conjunto** (`sort` + `assertSame`, `:145-152`), não por contagem |
| **T-SC-09** | `PermissionsModuleTest::test_permission_matrix_exposes_commercial_cost_scopes` (`:496`) | a matriz de `/permissions/modules` expõe os dois escopos como `is_permissionable` e sem rota, sob `commercial` |

---

## 5. Execução e evidências

### 5.1 Suíte oficial completa (estado final, pós-restauração)

`infrastructure/tests/run-suites.sh suites` — `docs/reports/evidence/GRAF-COM-B1-F3/f3-suites.log`:

| Suíte | Resultado | Testes | Asserções |
|---|---|---|---|
| `unit` | **EXIT=0** (36s) | 31 | 409 |
| `feature` | **EXIT=0** (130s) | 249 | 4.041 |
| `full` | **EXIT=0** (68s) | 280 | 4.450 |
| Totais do runner | `steps_failed=0` · `suite_exit=0` · `suites_ran=1` | | |

**[INFERÊNCIA]** Linha de base da fase anterior (`GRAF-COM-B1-F1`, mesma máquina): `full` 250/4.152 → agora 280/4.450 = **+30 testes / +298 asserções**, exatamente os 30 métodos novos (T-SC-08 é ajuste, não método novo). Nenhuma outra suíte mudou de contagem.

### 5.2 Testes direcionados (execução final)

`f3-testes-direcionados.log`: `CommercialProvisioningTest 11/95` · `CommercialManagerIdentificationTest 12/116` · `CommercialRollbackTest 6/62` · `PermissionsModuleTest 14/75` · `BusinessDomainLegacyRemovalTest 10/1.689` — **5/5 OK, 0 falhas**.

**[FATO]** `BusinessDomainLegacyRemovalTest` exige o `frontend/` montado no container (`-v $PWD/frontend:/var/www/frontend:ro`): ele lê `frontend/**` para provar que nenhum resíduo de domínio de negócio voltou. Sem esse *bind*, a classe falha por caminho inexistente — o `run-suites.sh` já monta; o comando manual precisa repetir o `-v`.

### 5.3 Lint

`f3-lint.log`: `php -l` **limpo** nos 7 arquivos PHP (2 migrations + 5 de teste).

### 5.4 Estado do banco (**somente `SELECT`**)

| Base | Verificação | Resultado |
|---|---|---|
| **Testes** (`gpros_grafica_tests`) | `migrations` das duas migrations | ambas no **batch 12** |
| **Testes** | `modules` de `commercial.*` | `configurations` (level 3, order 4, `route NULL`, `is_active 1`) e `cost_rules` (level 3, order 5, `route NULL`, `is_active 1`); filhos pré-existentes intactos em order 1-3 |
| **Testes** | linhas criadas pelos escopos novos | **1** `group_module_permissions` + **1** `group_template_permissions` por escopo |
| **Dev** (`gpros_grafica_dev`) | `migrations` das duas migrations | **0** — **não** aplicadas |
| **Dev** | `modules` de `commercial.*` | apenas `commercial` (2) e os 3 filhos antigos (1-3) — **sem** os dois escopos |

**[RECOMENDAÇÃO]** A não aplicação em `dev` é **intencional** nesta fase: a migration muda catálogo e permissões de clientes reais, e a aplicação é ato operacional de deploy (§9/F3-P02), não de desenvolvimento.

### 5.5 Validação final do relatório (reexecução independente)

**[FATO]** Depois de escrito este relatório, as 4 classes de código da fase foram **reexecutadas** no estado final da árvore, por dois runners: `./vendor/bin/phpunit --no-coverage` → **`OK (43 tests, 348 assertions)`**, `43 / 43 (100%)`, `Time: 00:19.439` (`docs/reports/evidence/GRAF-COM-B1-F3/f3-validacao-final-phpunit.log`); `php artisan test` sobre a mesma seleção → `Tests: 43 warnings (348 assertions)`, **0 failures, 0 errors** (`f3-validacao-final.log`). Os totais batem com a §5.2: 11+12+6+14 = 43 testes e 95+116+62+75 = 348 asserções.

**[FATO]** A diferença entre os dois é **só de apresentação** e reproduziu **D-5**: pelo *wrapper* `php artisan test` (Collision) cada caso sai como `WARN` por causa do warning de ambiente pré-existente `file_get_contents(/var/www/html/.env)` — o mesmo artefato já registrado em `GRAF-BASE-04.R13-F1-relatorio.md:200`. Por `phpunit` direto (runner do `run-suites.sh` e dos logs de evidência) a saída é **`OK`**. Nenhum dos dois tem falha ou erro.

### 5.6 Inventário de evidências (`docs/reports/evidence/GRAF-COM-B1-F3/`)

| Arquivo | Conteúdo |
|---|---|
| `f3-suites.log` | suíte oficial completa (`unit`/`feature`/`full`) no estado final |
| `f3-testes-direcionados.log` | 5 classes direcionadas (43 casos / 348 asserções) |
| `f3-lint.log` | `php -l` nos 7 arquivos PHP |
| `f3-validacao-final.log` | reexecução independente na validação do relatório por `php artisan test` (§5.5) |
| `f3-validacao-final-phpunit.log` | a mesma reexecução por `./vendor/bin/phpunit` → `OK (43 tests, 348 assertions)` (§5.5) |
| `f3-controle-negativo-nc1.log` … `nc8.log` | uma saída por mutante, com os testes que falharam (§6) |

---

## 6. Controle negativo — NC-1 a NC-8

Cada regra foi **mutada de propósito** na cópia da migration/constante, a classe relevante foi executada e a mutação **revertida**; a igualdade byte a byte foi conferida por `shasum -a 256` + `diff` (vazio) e `php -l`. Logs em `docs/reports/evidence/GRAF-COM-B1-F3/f3-controle-negativo-nc*.log`.

| NC | Mutação aplicada | Resultado | Testes que **falharam** (prova de que a regra é load-bearing) |
|---|---|---|---|
| **NC-1** | `is_active` forçado no `update` de M-A (viola R6) | 3 failed / 146 asserções | **T-PV-10**, **T-RB-05**, **T-RB-06** |
| **NC-2** | `throw` de P5b neutralizado (slug com pai alheio passa) | 1 failed / 91 | **T-PV-09** |
| **NC-3** | filtro de template do gestor ignorado (camada 3 sem restrição) | 1 failed / 114 | **T-MG-06** |
| **NC-4** | filtro de `deleted_at` removido da consulta de grupos | 9 failed / 112 | **T-MG-01, -03, -04, -05, -06, -07, -08, -09, -10** |
| **NC-5** | `CORE_MODULE_SLUGS` sem os dois slugs novos | 1 failed / 1.682 | **T-SC-08** |
| **NC-6** | `commercial.configurations` com `is_active = 0` no banco de testes | 1 failed / 3 | **T-SC-09** (`Escopo ausente da matriz de Perfis`) |
| **NC-7** | *early-return* R0 (`modules` vazia) removido de M-B | 1 failure / 93 | **T-PV-01** (`Failed asserting that a row in the table [group_module_permissions] matches…`) |
| **NC-8** | consulta de concessão existente deixou de considerar *trashed* (viola R3) | 1 **error** / 110 | **T-MG-09** (`UniqueConstraintViolationException` em `uq_group_module_permissions_group_module`) |

**[INFERÊNCIA]** O conjunto dos 8 mutantes cobre as cinco famílias de regra: catálogo (NC-1, NC-5, NC-6), hierarquia/transação (NC-2), identificação do gestor (NC-3, NC-4, NC-8) e o portão de base vazia (NC-7). Nenhum teste do conjunto é decorativo.

**[FATO]** Após cada restauração, `diff` e `shasum -a 256` voltaram a:
`M-A e63dfa5c…74e6e` · `M-B e5b3c4d5…f4c6` — e a suíte completa reexecutada no estado final (§5.1) ficou verde.

---

## 7. Defeitos encontrados **na própria entrega**

Registrados por transparência: nenhum deles alterou código de produto, mas todos custaram tempo e um deles poderia ter gerado conclusão falsa.

| ID | Defeito | Causa-raiz | Correção |
|---|---|---|---|
| **D-1** | as três classes falharam nas primeiras execuções ("módulo já existe", contagens infladas) | o banco oficial de testes recebe `php artisan migrate` **antes** da suíte: os escopos **já estavam lá** quando a classe rodava | `forgetProvisionedScopes()` no `setUp()` (§2.3) |
| **D-2** | **NC-2 falso negativo** (mutação aplicada, teste passou) | a restauração foi encadeada no **mesmo** comando, antes de o log de resultado ser gravado — o arquivo analisado era o da execução já restaurada | NC-2 reexecutado com a coleta **antes** da restauração: 1 failed (T-PV-09) |
| **D-3** | **NC-6** deixou `is_active = 0` em `commercial.configurations` no banco de testes | o mutante era **dado**, não código; o `UPDATE` de restauração não é automático | `UPDATE … SET is_active = 1` + `SELECT` de confirmação (§5.4) |
| **D-4** | `BusinessDomainLegacyRemovalTest` falhou isoladamente citando caminho de `frontend/` | o teste lê `frontend/**` e o container manual não montava o diretório | execução com `-v $PWD/frontend:/var/www/frontend:ro` (§5.2) |
| **D-5** | com `php artisan test` toda a suíte sai como **`WARN`** com `file_get_contents(/var/www/html/.env)` em vez de `OK` (0 falhas, 0 erros) | a apresentação é do *wrapper* do Artisan (Collision): qualquer PHP warning vira `WARN` por caso. O warning é **artefato de ambiente pré-existente da stack isolada**, já documentado em `docs/reports/GRAF-BASE-04.R13-F1-relatorio.md:200`, e não é produzido por nenhuma linha desta fase | rodar por `./vendor/bin/phpunit --no-coverage` (é o que `run-suites.sh` e os logs de evidência usam) sai **`OK (n tests, m assertions)`**. Os números não mudam: 43 testes / 348 asserções, **0 failures / 0 errors** |

**[INFERÊNCIA]** D-2 é o defeito mais relevante: um controle negativo "verde" por acidente é pior que nenhum controle — o protocolo passou a exigir que o log de falha exista **antes** da restauração, em todos os oito.

---

## 8. O que **não** foi feito

| Item | Motivo |
|---|---|
| **Commit / push** | aguardando aceite do Gerente (F3-P07); `git status` da fase abaixo |
| **Aplicação das migrations em `dev`** | ato operacional de deploy (F3-P02) — `migrate` em `dev` muda catálogo e permissões reais |
| `frontend/` das telas de custo | fora do escopo de F3; os escopos nascem com `route NULL` e não publicam menu |
| `CoreModuleSeeder` | decisão §3.4: escopo comercial cresce por migration, não por seeder |
| `PricingPolicy` / regras de custo (M-C em diante) | fase seguinte da SPEC — nada de cálculo nesta entrega |
| Deploy / build | não há artefato de UI nesta fase; nada a publicar |

**`git status` da fase** (`git status --porcelain` filtrado — **9 entradas**, nenhuma fora do escopo):

```
 M AGENTS.md                                                     ← histórico de atividades (F3)
 M backend/tests/Feature/BusinessDomainLegacyRemovalTest.php      ← T-SC-08 (24 slugs)
 M backend/tests/Feature/PermissionsModuleTest.php                ← T-SC-09
?? backend/database/migrations-core/2026_11_04_120000_provision_commercial_cost_scopes_navigation.php
?? backend/database/migrations-core/2026_11_04_120100_provision_commercial_cost_rules_permissions.php
?? backend/tests/Feature/CommercialManagerIdentificationTest.php
?? backend/tests/Feature/CommercialProvisioningTest.php
?? backend/tests/Feature/CommercialRollbackTest.php
?? docs/reports/GRAF-COM-B1-F3-relatorio.md
```

**[FATO]** As 13 evidências de `docs/reports/evidence/GRAF-COM-B1-F3/` **não aparecem** no `git status` porque caem em `.gitignore:62` (`*.log`) — mesma situação das fases anteriores. Elas existem na árvore local (e são citadas linha a linha neste relatório), mas não são versionadas; se o aceite exigir evidência versionada, elas precisam ser convertidas para um formato não ignorado (F3-P08).

**[FATO]** O `git status` geral tem **199 entradas** herdadas de entregas anteriores (incluindo `AuditLogOriginTest.php` e `CompanyIsolationHarnessTest.php`, da fase B0) — o commit desta fase deve ser **seletivo**, com os 9 caminhos acima.

**[RECOMENDAÇÃO]** Mensagem de commit sugerida para quando houver aceite:
`feat(commercial): provisiona escopos de custo comercial e concede ao gestor (GRAF-COM-B1 M-A/M-B)`.

---

## 9. Pendências

| ID | Pendência | Gravidade | Bloqueia o quê |
|---|---|---|---|
| **F3-P01** | ~~**Aceite formal** das três decisões de classe A executadas: **DP-SC-01** (G-4R = nome protegido **e** template `admin`/`NULL`), **DP-SC-05** (sem filtro de `groups.is_active`) e **DP-SC-07** (1 `info` + 1 `warning` com contadores)~~ | — | **ENCERRADA (R2)** — aceite registrado em `GRAF-COM-B1-F3-02` §2.1/§2.2 |
| **F3-P02** | **Aplicação das migrations** em dev/homologação/produção é ato de deploy; conferir no log `gpros.provision.commercial_navigation` os contadores esperados (2 criados, 0 reativados) | média | ativação do catálogo real |
| **F3-P03** | **Nenhuma tela** consome os dois escopos ainda (`route NULL` de propósito); a navegação nasce na fase de UI | baixa | fase de frontend |
| **F3-P04** | `CoreModuleSeeder` **não** cria os escopos (§3.4): `db:seed` isolado, sem `migrate`, deixa o catálogo sem eles | baixa — **decisão registrada (R2)** | **deixa de ser pendência**: é o mecanismo **R-1** aprovado em `GRAF-COM-B1-F3-02` §2.1 e propagado ao `GRAF-COM-B1-ARQ-02` R3 (`D-B1-07`, §9.6/§17.1) |
| **F3-P05** | Nenhum mutante atacou **explicitamente** a camada 2 (`group_template_permissions`): R5 é coberta por T-PV-03/T-PV-07/T-RB-02, não por controle negativo dedicado | baixa | rigor de NC |
| **F3-P06** | Sem teste de **concorrência** (duas aplicações simultâneas da migration) — `modules.slug` e `uq_group_module_permissions_group_module` protegem, mas não há prova de corrida | baixa | operação com deploy paralelo |
| **F3-P07** | **Sem commit** desta entrega (§8) | — | rastreabilidade |
| **F3-P08** | Evidências em `docs/reports/evidence/GRAF-COM-B1-F3/` são `*.log` e caem em `.gitignore:62` — existem localmente, não são versionadas (§8) | baixa | auditoria versionada da prova |

**[FATO — R2]** Duas divergências documentais que tramitavam como STOP em `GRAF-COM-B1-F3-02` estão **fechadas**: **SD-01** (mecanismo de criação dos escopos) pelo **R-1** — migration de provisionamento, não seeder, com o porquê do `is_active` — e **SD-02** (a sigla "F3" nomeando duas fases) pela nomenclatura fixada **F3-SC** (esta entrega: M-A/M-B) × **F3-CF** (configuração do item, fase futura). Nenhum dos dois exigiu mudança de código: o artefato entregue já era o previsto pelo R-1.

**[FATO]** Nenhuma pendência é de código: as duas migrations e os 31 casos estão fechados, verdes e provados por 8 controles negativos. Com o encerramento da R2, **F3-P01** sai da lista e **F3-P04** deixa de ser pendência (é o mecanismo **R-1** aprovado); restam **F3-P02** (ato de deploy), **F3-P03** (fase de UI), **F3-P05/P06** (rigor de NC/concorrência) e **F3-P07/P08** (rastreabilidade e versionamento das evidências).

### 9.1 Condições de STOP da SPEC — avaliação

| Condição da SPEC | Status |
|---|---|
| Migration falha em base recém-migrada | **não ocorre** — T-PV-01 |
| Migration destrutiva (`down()` que apaga) | **não ocorre** — T-RB-01/02 |
| Concessão a grupo que não é gestor | **não ocorre** — T-MG-03/04/10 |
| Concessão entre empresas | **não ocorre** — T-MG-12 |
| Reativação involuntária de módulo | **não ocorre** — T-PV-10/T-RB-05 |
| Ressurreição de concessão revogada | **não ocorre** — T-MG-09 |
| Suíte vermelha | **não ocorre** — §5.1 |

**Nenhuma condição de STOP foi atingida.**

---

## 10. Veredito

### **APTO PARA AVALIAÇÃO (R1) → CONCLUÍDO (R2)**

| Dimensão | Situação |
|---|---|
| **Escopo da SPEC** | **31/31 casos** implementados e verdes (30 métodos novos + T-SC-08 ajustado + T-SC-09) |
| **Regras R1–R8, P2–P7, G-4R** | todas encarnadas e rastreadas linha a linha (§2.1/§2.2) |
| **Prova de que os testes mordem** | **8/8 controles negativos** com falha específica e restauração verificada por `sha256` (§6) |
| **Suíte oficial** | `unit 31/409` · `feature 249/4.041` · `full 280/4.450`, `steps_failed=0`, `suite_exit=0` (§5.1) |
| **Lint** | `php -l` limpo nos 7 arquivos (§5.3) |
| **Isolamento** | `frontend/`, seeders, `app/**`, dependências: **intocados** (§2.4/§8) |
| **Banco** | migrations aplicadas **só** no banco de testes (batch 12); `dev` intacto (§5.4) |
| **Aceite gerencial (F3-P01)** | **ENCERRADO (R2)** — DP-SC-01/05/07 aceitas (`GRAF-COM-B1-F3-02` §2.1); DP-SC-03(a), DP-SC-04(a) e DP-SC-06(b) também aprovadas |
| **Divergências documentais (SD-01/SD-02)** | **FECHADAS (R2)** — R-1 (migration, não seeder) e nomenclatura **F3-SC** × **F3-CF** |
| **Procedimento operacional** | **EMITIDO** — `GRAF-COM-B1-F3-SC-runbook-operacional.md` (R0): 11 seções, com o caminho do grupo travado em **§7.5** |
| **Riscos residuais** | ausência de commit (F3-P07) e evidências `*.log` não versionadas (F3-P08) — nenhum de código |

**[FATO — R2]** O que a R1 mantinha aberto eram dois itens **fora do código**: o aceite gerencial das decisões de classe A (F3-P01) e o alinhamento documental das decisões de classe B (DP-SC-03/04/06) com o texto do F2-08 R1. Ambos foram fechados — o primeiro por aprovação registrada em `GRAF-COM-B1-F3-02` §2.1/§2.2, o segundo por `GRAF-COM-B1-F3-02` (análise e recomendação) + `GRAF-COM-B1-F3-03` (runbook operacional — §3 intervenção, **§7.5** grupo travado —, correções R2-01/R2-02 do F2-08 e propagação ao `GRAF-COM-B1-ARQ-02` R3). Nenhum resultado de teste, contagem, data ou evidência desta fase foi reescrito nesta revisão.

**[INFERÊNCIA]** O veredito muda de "apto para avaliação" para **concluído** porque a avaliação **aconteceu**: as três decisões de classe A foram aceitas, as três de classe B foram decididas, e a lacuna operacional que elas abriam (gestor travado e sem concessão em base anômala) passou a ter **procedimento escrito** no runbook. Continua **fora** desta fase, por natureza, o **ato de deploy** (F3-P02).

**[RECOMENDAÇÃO]** Ordem sugerida: (1) commit seletivo (F3-P07, mensagem sugerida `feat(commercial): provisiona escopos de custo comercial e concede ao gestor (GRAF-COM-B1 M-A/M-B)`) → (2) `php artisan migrate` em homologação conferindo o log de contadores (F3-P02) → (3) abrir a fase de UI que consome os escopos (F3-P03).

---

**Fim do relatório — GRAF-COM-B1-F3 (R2, 2026-11-05).**
