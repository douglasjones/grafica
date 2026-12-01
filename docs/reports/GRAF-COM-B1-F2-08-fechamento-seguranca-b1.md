# GRAF-COM-B1 · F2-08 — Fechamento de segurança de B-1

**C-01 identificação do gestor · C-02 segurança de rollback de M-A/M-B · C-03 tratamento de falha de provisionamento**

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` |
| Revisão | **R3** (correção de **H2-P02/A1** — bootstrap do agrupador `commercial` em **catálogo inicial** e falha alta de M-B/M-C sem a raiz; **contrato G-4R e decisões R1–R8 preservados**) |
| Revisão anterior | **R2** (alinhamento documental a `GRAF-COM-B1-F3-03` — premissa do cenário 4 e semântica do guard) · **R1** (correção do contrato de segurança B-1, 2026-11-04) · **R0** (primeira emissão, 2026-11-04 16:54) — corrigida em §0.5 |
| Data | 2026-11-04 (**R2**: 2026-11-05 · **R3**: 2026-11-16) |
| Produto | GPROS Gráfica |
| Branch / commit base | `main` · `be65f6c` — *feat(technical-sheets): consolida R13 e nucleo L3 de custos* (2026-11-04) · **R3**: `20e2c6b` (2026-11-11) |
| Entrada | SPEC `GRAF-COM-B1` · F2-08 (fechamento das condições de segurança de B-1) · **SPEC `GRAF-COM-B1-F2-08-R1`** (correção do contrato) · **FIX-01 / H2-P02/A1** (R3) |
| Antecessores | **F2-06** (`GRAF-COM-B1-F2-06-seeder-permissoes.md`), **F2-07** (`GRAF-COM-B1-F2-07-autorizacao-comercial.md`) — **ambos intocados** |
| Modo de execução | **R3: implementação** de M-A/M-B/M-C e dos testes T-PV-12…T-PV-15 (§4.6). **R0–R2: somente leitura** — análise, correção documental e registro |
| Ferramentas usadas | CodeGraph (`codegraph_explore`: `GroupModulePermission`, `GroupTemplatePermission`, `Module`, `GroupTemplate`, `Group`) + leitura direta + `grep`/`sed` direcionados + `git status`/`git log`/`stat` (somente leitura) + PHPUnit em runner efêmero (R3) |
| Arquivos de código alterados | **R3**: 3 migrations (`M-A`, `M-B`, `M-C`) e 1 arquivo de teste (§8) — nenhuma decisão de contrato alterada. **R0–R2**: nenhum |
| Migrations executadas | **R3**: `migrate --force` **apenas** em schemas descartáveis (`gpros_fix01_probe`, `gpros_fix01_defect`), para provar o defeito e a correção — **nenhuma** no banco `dev`, de homologação ou de produção, e **nenhuma** no banco dos testes oficiais (lá as classes são carregadas e `up()` chamado dentro de `DatabaseTransactions`). **R0–R2**: nenhuma |
| Escritas no banco | **R3**: apenas nos dois schemas descartáveis acima, criados e descartados na própria rodada. **R0–R2**: nenhuma |
| Suítes / seeders / build | **R3**: `CommercialProvisioningTest` completo (**15 testes / 194 asserções**) e suíte oficial `infrastructure/tests/run-suites.sh suites`. **R0–R2**: nenhum |
| Veredito | **R3: H2-P02/A1 CORRIGIDO** (§4.6) — o `migrate` em banco vazio conclui criando o agrupador `commercial`, e M-B/M-C passam a falhar alto sem a raiz; contrato C-01/C-02/C-03 e G-4R preservados. O veredito de contrato da **R2** permanece: B-1 **recomendada** e **não homologada**, com as decisões de classe A/B já aprovadas (§7) |

---

## 0.5 Correções desta revisão (R1)

A R0 estava **tecnicamente correta em três das quatro frentes** que abriu (C-02 na política não destrutiva, C-03 na matriz determinística, C-01 na escolha de predicado por exclusão) e **defeituosa em quatro pontos de contrato**. Esta revisão **não refaz a auditoria**: corrige apenas os quatro pontos, com rastreabilidade `defeito → fato verificado → correção → teste`.

| ID | Defeito na R0 | Classe | Correção | Onde |
|---|---|---|---|---|
| **R1-01** | o SQL de §2.4 concedia a **qualquer** grupo vinculado ao template `admin` (`OR` com `group_template_id = admin` sem exigir nome), contradizendo os cenários 3 (`Administrador (Cópia)`) e 4 (`Gestor` renomeado) da §2.3, que dizem "não recebe" | **contrato de autorização (CA-5)** | predicado **G-4R**: nome protegido é **obrigatório**; template deve ser `admin` **ou** nulo. Grupo gestor com nome personalizado **não** recebe (§2.2–§2.4) | §2.2, §2.3, §2.4, §2.5, §6.1, §7 (DP-SC-01/03/04) |
| **R1-02** | o procedimento de reversão (§3.4) não demonstrava que `is_active = false` sobrevive à **reaplicação** de M-A/M-B; e o `up()` de M-A não estava obrigado a preservá-lo | **segurança operacional** | regras **R6** (nunca escrever `is_active` em linha existente), **R7** (M-B sem *early-return* por ausência de template) e **R8** (nunca ressuscitar `deleted_at`); separação explícita entre **reversão funcional** e **rollback de migration**; risco de editar perfis com módulo desativado elevado a L-1/A | §3.3, §3.4, §3.5, §4.2, §4.5, §6.2, §6.3 |
| **R1-03** | P5 aceitava seguir com `updateOrCreate` (`Log::warning`) quando o slug existente apontava para **outro módulo-pai**, produzindo migration **concluída com sucesso** sobre hierarquia alheia | **integridade estrutural** | P5 dividida em **P5a** (registro existente válido → atualização não estrutural) e **P5b** (colisão estrutural → `throw` dentro da transação, sem correção automática) | §4.2, §4.3, §4.5 (S8), §6.3 (T-PV-09), §5 (RK-13) |
| **R1-04** | §7, §10.3 e o veredito diziam coisas diferentes sobre o que bloqueia o quê ("nenhuma bloqueia F3" × "todas antes do merge" × "APTO com 1 condição"), e o relatório tratava recomendações como se fossem decisões aprovadas | **governança** | DP-SC-01…07 classificadas em **A** (antes de implementar), **B** (antes de homologar/integrar) e **C** (fora do escopo), com veredito único e coerente | §7, §10.3, §10.4 |
| **R1-05** *(correção derivada, exigida pela §3 da SPEC R1: "estrutura e restrições de `modules`")* | a R0 filtrava `modules` por `deleted_at` (§4.2/P4, §4.3, §4.5/S4) — coluna **inexistente**; esse SQL não executaria | **erro de fato** | removido todo filtro de soft delete em `modules`; registrado que a tabela **não tem** `deleted_at` (fato já correto no F2-07 §4.4) | §4.2, §4.3, §4.5, §5 (RK-15) |

**[FATO] Verificações direcionadas executadas nesta revisão** (sem executar migration, seeder, suíte ou escrita):

| Verificação exigida pela SPEC R1 §3 | Evidência `arquivo:linha` | Resultado para a correção |
|---|---|---|
| predicados existentes de gestor | `PermissionService.php:355-363` (guard, P-1); `perfis/[id]/page.tsx:55` (P-2); `UserController.php:209-215` (P-3); `CompanyController.php:204-212` (P-4) | confirmados; `mb_strtolower` em P-1/P-3, comparação literal no SQL |
| criação e duplicação de grupos | `PermissionService.php:40-51` (`createGroup`: nome livre + `group_template_id` livre); `:89-119` (`duplicateGroup` copia `group_template_id` em `:98`, nome `+ ' (Cópia)'` via `:365-380`); `Permissions/Requests/GroupRequest.php:27`; `Cpanel/Requests/GroupTemplateRequest.php:19-20` (nome livre) e `:43-50` (só `slug` é único) | cenários 3, 4 e 6 são **alcançáveis pelo produto**, não hipóteses — logo o SQL **tem** de exigir nome |
| semântica de `updateOrCreate` nos provisionamentos | `CoreModuleSeeder.php:217-234` e `:241-260` (`Module::updateOrCreate(['slug' => …], [… 'is_active' => true])`); `2026_10_20_140400:38-52` e `2026_10_21_100600:27-42` (`updateOrInsert(…, ['is_active' => true, …])`); `2026_10_21_100600:121-134` (`updateOrInsert(…, ['deleted_at' => null, …])`) | `updateOrCreate`/`updateOrInsert` **sobrescrevem** `is_active` e ressuscitam concessão — daí R6/R8 |
| tratamento de módulos inativos | `EnsureModulePermission.php:27-30` e `:43-45` (nega por `is_active`); `PermissionService.php:245-259` (`hasPermission` exige `is_active`); `:143-144` (salvar permissões só aceita módulo ativo); `:169-170` (soft delete do que não veio no payload); `:186-190` (matriz só ativos) | `is_active = false` é o **único** interruptor funcional → desativar é reversão segura **desde que** ninguém edite perfis no intervalo (L-1/R1-02) |
| estrutura e restrições de `modules` | `2026_04_22_160004:12-20` (`slug` **unique**; **sem** soft delete); `2026_04_23_210000:12-35` (`parent_id` FK → `modules`, `cascadeOnDelete`); `2026_05_06_140000:12-18` (`level` default 1, `is_permissionable` default false); `grep 'deleted_at'` nas migrations que tocam `modules` → **0** | **R1-05**: `modules` **não tem** `deleted_at`; `slug` é único **global** → colisão entre produtos é o caso real de R1-03 |
| cobertura dos testes propostos | `BusinessDomainLegacyRemovalTest.php:59-84` (**22** slugs) e `:135-143` (`assertSame`); `PermissionsModuleTest.php:339-357` (matriz) e `:439-458` (único teste do guard) | 22 → 24 slugs está correto (faixa corrigida para `:59-84`); **nenhum** teste cobre concessão — T-MG-* é cobertura nova |

**[FATO] O que esta revisão deliberadamente não mudou** (decisões da R0 preservadas): `down()` **não destrutivo** em M-A/M-B (R1), `up()` idempotente *insert-only-when-absent* na camada 3 (R3), `throw` transacional em catálogo parcial (P3), `return` silencioso em base virgem (P2), matriz **S0–S7 preservada** (ampliada para **S0–S10** com S8/S9/S10; a R3 acrescenta **S11/S12** — §0.7), `Log::` estruturado com contadores (DP-SC-07), ausência de filtro por `groups.is_active` na concessão (DP-SC-05), `ManagerGroups` fora do escopo (DP-SC-02) e comando auditado de remoção fora do escopo (DP-SC-06).

**[FATO]** As medições de ambiente da §1.7 são de **2026-11-04 (R0)** e **não foram refeitas**: esta revisão não abriu sessão de banco (restrição da SPEC R1 §4). Nenhum número de §1.7 é premissa das correções — todas se apoiam em **schema e código**, verificáveis por leitura.

---

## 0.6 Correções desta revisão (R2)

Esta revisão **não** refaz a auditoria e **não** altera nenhuma decisão de contrato: G-4R (DP-SC-01), R1–R8, P2–P7 e os testes T-* permanecem **exatamente** como na R1. Ela corrige **duas premissas factuais** que sustentavam a *justificativa* de DP-SC-03 — e registra o achado que as originou.

| ID | Defeito na R1 | Classe | Correção | Onde |
|---|---|---|---|---|
| **R2-01** | §1.2 e §2.3/cenário 4 afirmavam que, para o grupo "`Gestor` com template `admin`", **"P-1/P-2 não travam (não é nome protegido)"**. **Falso**: o guard bloqueia por `template.slug === 'admin'` **ou** nome protegido (`PermissionService.php:355-363`), e P-2 replica o mesmo `OR` no cliente (`perfis/[id]/page.tsx:55`) | **erro de fato** | a premissa "não travado" é substituída pela correta: o grupo **é travado** (edição/exclusão → 422 pela API; matriz e botão Salvar desabilitados na UI). O que **continua** verdadeiro é que `saveGroupPermissions` **não** chama o guard — logo a concessão é alcançável **pela API**, com autorização | §1.2, §2.3 (cenário 4), §7 (DP-SC-03) |
| **R2-02** | a consequência registrada de DP-SC-03 ("paridade empresa nova × existente fica ambígua") **subestimava** o efeito: com a UI travada (P-2) **e** sem concessão automática, o cenário 4 cai na **mesma classe operacional** do cenário 6 (falha fechada + intervenção autorizada), e não numa simples diferença de documentação | **governança/efeito operacional** | DP-SC-03 mantém a decisão **(a)** (não conceder), mas a consequência passa a remeter ao procedimento único de intervenção (runbook `GRAF-COM-B1-F3-SC-runbook-operacional.md` §3) e fica **convergente** com DP-SC-04 (a) | §2.3, §7 (DP-SC-03, DP-SC-04) |

**[FATO] Precisão adicional (R2-03), sem mudança de decisão:** o guard tem **um** teste — `test_cannot_update_or_delete_administrator_profile` (`backend/tests/Feature/PermissionsModuleTest.php:439-458`) — mas ele exercita **os dois ramos do `OR` ao mesmo tempo** (grupo `Admin` **e** template `admin`); não existe teste que isole "somente template `admin`" nem "somente nome protegido". A semântica aqui corrigida vem, portanto, de **leitura de código** (`:355-363`), não de teste dedicado — registrado como **F2-08-P08**.

**Caminhos de escrita de perfil (fato verificado, base da correção):**

| Ato | Rota | Guard? | Observação |
|---|---|---|---|
| criar grupo | `POST /api/v1/groups` → `createGroup` (`:41-58`) | **não** | aceita nome protegido com qualquer template |
| duplicar grupo | `POST /api/v1/groups/{id}/duplicate` → `duplicateGroup` (`:89-119`) | **não** | copia `group_template_id` (`:98`) **e** as linhas de permissão |
| renomear/editar grupo | `PUT /api/v1/groups/{id}` → `updateGroup` (`:60-…`) | **sim** | 422 quando template `admin` **ou** nome protegido; `findGroup` exige `is_active = 1` (grupo inativo → 404) |
| excluir grupo | `DELETE /api/v1/groups/{id}` → `deleteGroup` | **sim** | mesmo predicado |
| **gravar permissões** | `PUT /api/v1/groups/{id}/permissions` → `saveGroupPermissions` (`:135`) | **não** | é o caminho que resta quando a UI está travada |

---

## 0.7 Correções desta revisão (R3 — FIX-01 / H2-P02/A1)

A R3 nasce de um defeito **de execução**, encontrado fora do contrato: em **banco vazio**, `php artisan migrate` **abortava** na M-A. O código estava fiel a §4.2/P3 ("`modules` não vazia e sem `commercial`" ⇒ `RuntimeException`), mas a P3 pressupunha que **todas** as linhas de `modules` vêm do `CoreModuleSeeder` — e não vêm: a árvore `productive` é criada por migrations anteriores, logo, no `migrate` do zero, `modules` **não** está vazia (P2 não vale) e `commercial` **ainda não existe** (ele nasce no seeder, que só roda em `gpros:provision-core`). Resultado: P3 disparava **sempre**, e nenhum ambiente novo (CI, cliente novo, restauração de base) saía do zero.

| ID | Defeito | Classe | Correção | Onde |
|---|---|---|---|---|
| **R3-01** | §4.2 tratava "sem `commercial`" como **um** estado (P3, falhar), quando há **dois** com desfechos opostos: catálogo **inicial** (falta porque o seeder não rodou → criar) e catálogo **provisionado inconsistente** (falta porque alguém apagou → falhar) | **contrato de provisionamento (C-03)** | estado dividido por **testemunhas de provisionamento** (`dashboard`, `adm`, `cpanel` — criadas **exclusivamente** pelo `CoreModuleSeeder`): **sem nenhuma** ⇒ **P3a/classe B'**, M-A cria a raiz canônica dentro da transação e conta em `parent_module_created`; **com qualquer** ⇒ **P3**, `RuntimeException` com a lista de testemunhas na mensagem | §4.2 (P3/P3a), §4.3, §4.5 (**S11**), §4.6 |
| **R3-02** | M-B e M-C, sem a raiz, registravam `parent_module_absent`, logavam `warning` e **retornavam** — a migration ficava gravada como aplicada com o escopo obrigatório ausente: exatamente o "deploy verde, zero permissões" que C-03 proíbe | **contrato de provisionamento (C-03)** | `RuntimeException` **dentro** da transação nas duas migrations, com instrução para aplicar M-A antes. Depois do bootstrap de R3-01 esse estado só é alcançável em catálogo provisionado que **perdeu** a raiz | §4.6 |
| **R3-03** | nenhum teste cobria "catálogo inicial" (o caminho real de todo `migrate` do zero) nem a ordem invertida M-B/M-C sem raiz | **cobertura** | **T-PV-12** (S11 completo: raiz canônica + 2 escopos + contadores + ausência de gestor), **T-PV-13** (reaplicação sem duplicar raiz/escopos), **T-PV-14** (M-C sobre o catálogo inicial, com gestor), **T-PV-15** (M-B/M-C falham alto sem a raiz, nada escrito) | §6.3 |
| **R3-04** | o bootstrap **não** resolve **D-3** (base já migrada cujo `modules` ficou **vazio**): P2 continua retornando em silêncio e essa base segue sem os escopos | **limite conhecido** | registrado como pendência **F2-08-P09**: fechar D-3 exige decidir se o `migrate` de uma base vazia *provisionada* deve criar catálogo — fora do escopo de A1 | §4.6, §7 |

**[FATO] O que a R3 não mudou:** G-4R (DP-SC-01), R1–R8, P1–P2, P4–P7, o `down()` inerte das três migrations, a matriz S0–S10 (ampliada para **S0–S12**) e todos os IDs de teste existentes. Nos contadores de §4.4 houve **apenas acréscimo** (`parent_module_created`) e nos asserts de log de M-B apenas a **exigência explícita** de `template_rows`/`managers_total`/`managers_granted`. **Nenhuma decisão do Gerente foi reaberta.**

**[FATO] Como o defeito foi provado (schema descartável `gpros_fix01_defect`):** com as migrations no estado anterior, `migrate --force` **aborta** em M-A com `GRAF-COM-B1 (M-A): o catálogo de módulos não está vazio, mas não contém "commercial"` (a árvore `productive` já aplicada deixa `modules` com 7 linhas); com a correção, o mesmo `migrate` **conclui** e o catálogo resultante tem a raiz `commercial` (`level 2`, sem rota, `order 2`) mais `commercial.configurations` e `commercial.cost_rules`. Detalhes e contagens em §4.6.

---

## 1. Diagnóstico com evidências arquivo:linha

### 1.1 Existem quatro definições de "gestor" no produto — e nenhuma é a do F2-07

| # | Predicado real (hoje) | Onde | Para que serve | Efeito |
|---|---|---|---|---|
| **P-1** | `template.slug === 'admin'` **ou** `mb_strtolower(name) ∈ {admin, administrador}` | `backend/app/Modules/Permissions/Services/PermissionService.php:355-362` | bloqueia `updateGroup`/`deleteGroup` do perfil Administrador | proteção **ampla**: alcança também o grupo de nome protegido **sem** template `admin` |
| **P-2** | mesmo `OR`, calculado no cliente | `frontend/app/(main)/perfis/[id]/page.tsx:55` (uso em `:146`, `:164`, `:168`, `:175`, `:194`, `:204`) | trava a tela do perfil (`isLocked`) | trava a **UI inteira**, inclusive o botão de salvar permissões |
| **P-3** | `mb_strtolower(name) === 'admin'` (**não** reconhece `administrador`) | `backend/app/Modules/Auth/Controllers/UserController.php:209-216` | infere `users.role` quando o payload não traz `role` | usuário salvo no grupo "Administrador" recebe papel `user` |
| **P-4** | `firstWhere('group_template_id', $adminTemplateId) ?? firstWhere('name', 'Administrador')`, e, se nada, **cria** `Administrador` com `template_id = null` | `backend/app/Modules/Cpanel/Controllers/CompanyController.php:203-215` | escolhe o grupo que recebe o administrador da empresa recém-criada | cria grupo gestor **sem template** em bases sem templates |
| **P-5** | `group_template_id = admin` **E** `name ∈ {Admin, Administrador}` | **proposta do F2-07** §4.5 (`GRAF-COM-B1-F2-07-autorizacao-comercial.md:392-397`) | concede `cost_rules` na camada 3 (M-B) | é a **interseção** de todas as anteriores — a mais estreita |

**[FATO]** P-5 não é a "definição do produto": é a mais restritiva das cinco e foi escolhida no F2-07 por conservadorismo (não inventar gestor a partir do template). O problema é assimétrico: existem grupos que o produto **protege e trava** (P-1/P-2) e que P-5 **não** reconhece. Para tais grupos, a UI fica bloqueada **e** a migration não concede nada — um beco sem saída, não um furo de segurança (falha fechada, mas quebra **CA-3**).

### 1.2 O grupo `Administrador` **sem template** é caminho de produto, não anomalia teórica

**[FATO]** Nenhuma migration do diretório operacional insere em `group_templates`. As únicas ocorrências de `group_templates` em `backend/database/migrations-core/` são a criação das tabelas (`2026_05_06_140100_create_group_templates_tables.php`), a coluna em `groups` (`2026_05_06_150000_add_group_template_id_to_groups_table.php`), a preservação de linhas no saneamento (`2026_10_16_100000_...:43`) e uma citação no `README.md`. **Os templates nascem exclusivamente do `GroupTemplateSeeder`** — isto é, do provisionamento de desenvolvimento (`ProvisionCoreCommand.php:30` define `ALLOWED_ENVIRONMENTS`; `:45-52` aborta fora de `local`/`development`/`testing`).

Consequência: numa base instalada **apenas por `migrate`** (o caminho oficial, `migrations-core/README.md:19-36`), `group_templates` está **vazia**. Toda empresa criada nessa base cai no fallback de `CompanyController.php:209-213` e recebe `Administrador` com `group_template_id = null`.

**[FATO — corrigido em R2 (R2-01)]** O caminho do *clone* também pode produzir um gestor fora do conjunto de nomes: `CompanyController.php:203-206` usa o **template** como âncora primária, e o nome do grupo clonado vem do **nome do template** (`PermissionService.php:285-296`, `'name' => $template->name`). Como `GroupTemplateRequest.php:19-20` aceita `name` livre (só `slug` é único, `:43-50`), um template `admin` renomeado para "Gestor" gera grupo "Gestor" com `template = admin`: **P-5 exclui** (nome fora do conjunto) e **P-1/P-2 travam** o grupo — o guard bloqueia por `template.slug === 'admin'`, **não** por nome (`PermissionService.php:355-363`; espelho no cliente em `perfis/[id]/page.tsx:55`). A R1 afirmava o contrário ("P-1/P-2 não travam") e por isso classificava o caso como simples "quebra de paridade"; o efeito real é o de **falha fechada**: sem concessão automática **e** com a edição do grupo bloqueada (422) e a matriz/botão Salvar desabilitados na UI. O único caminho de concessão que resta é a **API de permissões** (`PUT /groups/{id}/permissions` → `saveGroupPermissions`), que **não** chama o guard — ato autorizado, não rotina de suporte.

### 1.3 Nenhuma migration cria o agrupador `commercial` — até a R3 (e por isso o `migrate` do zero abortava)

**[FATO]** Buscas em `backend/database/migrations-core/`:

- `grep "'slug' => 'commercial'"` → **0 ocorrências** em todo o diretório, inclusive na R3 (M-A usa a constante `PARENT_SLUG`, `:84`); `grep -E "'dashboard'|'settings'|'adm'|'cpanel'"` → nenhum **insert** de módulo: as únicas ocorrências são `companies.settings` (coluna JSON), a lista `CORE_MODULE_SLUGS` de `2026_10_16_100000_sanitize_graphics_business_domains.php:67-79` — que **preserva** esses slugs numa poda, não os cria — e, desde a R3, a constante `PROVISIONING_WITNESSES` de M-A (`:109`), que apenas **lê** os slugs;
- `grep "table('modules')->insert|insertGetId|updateOrInsert"` → só os provisionamentos de `productive.*` (`2026_10_20_160300:34`, `2026_10_20_170200:33`, `2026_10_20_190500:46`, `2026_10_21_100600:27`) e o `commercial.catalog`/`commercial.categories` de `2026_10_20_140400:38`, que **dependem** de `commercial` já existir e **saem em silêncio** se não existir (`:33-35`).

Consequências para as migrations M-A/M-B:

1. **[FATO — corrigido em R3]** Numa base recém-migrada, `modules` **não** fica vazia: as quatro migrations de provisionamento da árvore `productive` (`2026_10_20_160300`, `2026_10_20_170200`, `2026_10_20_190500`, `2026_10_21_100600`) inserem **7** linhas antes de M-A, e o `CoreModuleSeeder` — que cria `dashboard`, `adm`, `cpanel` e `commercial` — só roda em `gpros:provision-core`. A R1/R2 afirmavam o contrário nesta seção, e era exatamente essa premissa falsa que fazia P3 disparar em todo `migrate` do zero (H2-P02/A1). O correto: **catálogo inicial** (7 linhas, sem testemunhas) → M-A **cria** a raiz (**P3a**); **catálogo provisionado** sem a raiz → `RuntimeException` (**P3**). Ver §4.6.
2. **[FATO]** O que é inaceitável é o **mesmo silêncio** numa base já provisionada, onde a ausência de `commercial` é **inconsistência de catálogo**. É esse o recorte de C-03 (§4) — e é o que separa P3a de P3 desde a R3.
3. **[FATO]** Há dois padrões vivos no diretório: **criar o pai quando ausente** (`2026_10_20_160300:30-47` cria `productive`; `2026_10_21_100600` faz o mesmo em `ensureProductiveParent()`) e **só atualizar, sem sinal** (`2026_10_20_120300:22-25`, `2026_10_20_140400:33-35`). Nenhum dos dois distingue "base vazia" de "base inconsistente" — a distinção é a contribuição desta rodada.

### 1.4 O template `admin` é **derivado do catálogo**, não decisão administrativa

**[FATO]** `GroupTemplateSeeder.php:39-52` **apaga todas** as linhas do template (`GroupTemplatePermission::...->delete()`, `:39`) e recria a partir de `Module::where('is_active', true)->where('is_permissionable', true)` (`:46-51`), removendo os slugs do Cpainel (`:49`). Portanto:

- qualquer linha que M-B escrever em `group_template_permissions` é **volátil em desenvolvimento** — a próxima execução de `gpros:provision-core` a recria (ou a apaga, se o módulo estiver inativo, ver §3.6);
- um `down()` destrutivo na camada 2 **não** destrói decisão humana: o seeder reconstitui a partir do catálogo. O mesmo **não** vale para a camada 3 (`group_module_permissions`), que expressa atos administrativos.

**[FATO — medido]** No banco de desenvolvimento, o template `admin` tem **15** linhas e o grupo `Administrador` tem **18**: o template **não** tem `productive.processes`, `productive.operations` nem `productive.technical_sheets`, que o grupo tem. É a prova empírica de que o template é um retrato do catálogo no instante em que o seeder rodou — *drift* de 3 escopos, sem nenhum ato administrativo envolvido.

### 1.5 Reversibilidade praticada hoje: três padrões conviventes, nenhum uniforme

| Padrão | Exemplo | Comportamento |
|---|---|---|
| `down()` vazio (tabelas estruturais) | `2026_04_22_160003_create_groups_table.php`, `2026_04_22_160004_create_modules_table.php`, `2026_04_22_160005_create_group_module_permissions_table.php:30-33` (`// Handled by migrate:fresh in reverse order.`) | irreversível por `rollback`; reversão só por `migrate:fresh` |
| `down()` **destrutivo** (provisionamentos) | `2026_10_20_140400:59-69` (apaga `group_module_permissions` dos módulos e depois os módulos), `2026_10_21_100600:47-57` (idem) | apaga **todas** as concessões daqueles módulos, de **todos** os grupos e empresas |
| `down()` que só desfaz o *layout* | `2026_10_20_120300:38-47`, `2026_10_20_150100:29-34` | preserva módulo e permissões |

**[FATO]** O `down()` destrutivo é tolerável nos dois precedentes porque a concessão que ele apaga é **derivada** e o próprio `up()` a reconstitui (`replicateCustomerPermissions()` em `2026_10_20_140400:75-113`; `replicateProductivePermissions()` em `2026_10_21_100600:110-140`). Para `cost_rules` a premissa **não se sustenta inteira**: o `up()` reconstitui a concessão **do gestor**, mas **não** as concessões que o administrador fez depois a **outros** grupos (§3.1).

### 1.6 Como o produto já falha em silêncio (calibragem de C-03)

| Onde | Silêncio | Sinal |
|---|---|---|
| `2026_10_20_120300:22-25` | `update()` sem verificar linhas afetadas | nenhum |
| `2026_10_20_140400:33-35` | `return` se `commercial` ausente | nenhum |
| `2026_10_20_140400:76-86` | `return` se o módulo-fonte não existe ou não tem permissões | nenhum |
| `2026_10_20_160300:30-47` | **não** é silencioso: cria o pai ausente | efeito colateral observável |
| F2-07 §4.3 (`:310-312`, `:364-366`) | `return` se `commercial`/template/escopos ausentes | nenhum |

**[FATO]** `grep 'Log::' database/migrations-core/` → **0 ocorrências**. Log dentro de migration seria **padrão novo** no produto (§4.4 registra a decisão e a alternativa).

### 1.7 Ambiente medido (SELECT somente leitura, 2026-11-04)

Executado em `gpros_grafica_dev_mysql` (MySQL 8.0) com o cliente `mysql`, sem nenhum comando de escrita:

| Medida | Valor | Relevância |
|---|---|---|
| `groups` | **2** linhas: `id=2 Administrador` (`group_template_id=2` → template `admin`, `is_active=1`, sem exclusão) e `id=2920 Homologação GRAF-BASE-02.2` (`group_template_id=NULL`, `deleted_at=2026-10-20 14:53:06`) | o F2-07 (`:157`) registrava **1** grupo; hoje são 2 linhas, das quais só **1** não está excluída (`deleted_at IS NULL`) — P-5 continua devolvendo 1 |
| `group_templates` | **3**: `id=2 admin/Admin`, `id=3 financeiro/Financeiro`, `id=4 colaborador/Colaborador` — o `financeiro` **não** é criado por seeder | templates são criáveis/editáveis pela UI (`GroupTemplateController:100-124`) → "template" não é conjunto fechado |
| `modules` | **22** (9 de níveis 1–2, 13 de nível 3); `commercial` presente; **sem** `commercial.configurations`/`commercial.cost_rules` | confirma que M-A ainda não existe |
| `group_module_permissions` | **18**, todas do grupo `id=2` | não há grupo não-gestor no dev → o furo de herança continua **estrutural**, como o F2-06 registrou |
| linha do grupo `id=2` em `commercial` | `can_view=1, can_create=1, can_update=1, can_delete=1` | é a linha-pai de onde M-B copiaria as flags (§3.3) |

### 1.8 Lacunas do F2-07 que esta rodada fecha

1. **§4.4 (`:457-465`)** aceita `down()` destrutivo com a justificativa "o rollback remove o módulo, então o efeito é desabilitar o recurso". A justificativa **não cobre** `migrate:rollback --step=1` (que reverte **só** M-B, deixando o módulo ativo) nem o caso em que o código do F4 permanece no ar. → §3.
2. **§4.3 (`:310-312`)** faz M-A sair calada quando `commercial` não existe, sem distinguir base vazia (legítima) de catálogo inconsistente. → §4.
3. **§4.5 (`:468-475`)** compara P-5 apenas consigo mesmo; não confronta com P-1/P-2/P-4. → §2.

### 1.9 O que **não** é problema (verificado para não gastar decisão do Gerente)

| Hipótese | Verificação | Veredito |
|---|---|---|
| "`down()` destrutivo quebra FK" | `group_module_permissions.module_id` é `constrained('modules')` (`2026_04_22_160005:16`); os precedentes apagam os dependentes antes (`:66-67`), inclusive `group_template_permissions` | FK não é obstáculo; a perda de dados é (§3.1) |
| "`insert` duplicado estoura unique" | unique `uq_group_module_permissions_group_module` (`2026_04_22_160005:25`) e `uq_template_module` (`2026_05_06_140100:29`), ambos **sem** `deleted_at` na chave | exige checagem via `DB::table` (sem escopo de soft delete) — já previsto no F2-07 §4.4 (`:446`) |
| "o seeder reativa um módulo desativado no rollback" | `CoreModuleSeeder` usa `updateOrCreate` com `is_active => true` (`:228`, `:252`), mas **só** nos slugs que declara (`:217-235`, `:240-260`); `gpros:provision-core` o executa via `CoreProvisionSeeder:84` | **não procede** para os escopos criados por migration: `commercial.configurations`/`cost_rules` não estão no seeder, logo sobrevivem à desativação. **Ressalva R1:** se o `up()` de M-A **copiar** esse padrão para atualizar os dois módulos, ele reativa — por isso a regra **R6** (§3.3) e o contador `modules_reactivated` (§4.4) |
| "`/api/v1/modules` quebra com 2 escopos novos" | `PermissionsModuleTest:339-358` afirma apenas `assertOk()->assertJsonStructure(['data'])` | sem impacto |
| "`BusinessDomainLegacyRemovalTest` quebra com 2 escopos novos" | `:59-84` lista **22** slugs e `:135-143` exige igualdade exata | **quebra de propósito** — é o teste que congela o catálogo; entra no pacote (§6, T-SC-08) |

---

## 2. C-01 — Identificação do gestor

### 2.1 O que a condição exige (critérios de aceitação do predicado)

Um predicado que: **(i)** seja **determinístico** — mesma base, mesmo resultado, sem depender de ordem de criação, sessão ou ambiente; **(ii)** seja **auditável em SQL puro**, para o deploy provar quantos gestores existem antes e depois; **(iii)** **nunca** conceda a grupo não-gestor (**CA-5**); **(iv)** alcance o gestor em **toda** base em que o produto o trate como "Administrador" (**CA-3**), porque o caminho administrativo está fechado pela UI (P-2) e pelo backend (P-1) — **com uma exceção declarada** (cenário 6, §2.3): grupo de **nome protegido** vinculado a um template **que não é `admin`** é anomalia de base; nele o predicado **falha fechado** e registra, porque conceder ali seria inventar gestor a partir de dado inconsistente; **(v)** use **apenas dados existentes** — sem coluna, flag ou tabela nova (restrição da SPEC e do F2-07 §4.7).

**[FATO — precisão R2-04]** "Caminho administrativo fechado" em (iv) vale para a **UI** (P-2 trava a matriz e o botão Salvar, `perfis/[id]/page.tsx:204`) e para a **edição/exclusão do grupo** (P-1 → 422), **não** para a API de permissões: `PUT /api/v1/groups/{id}/permissions` → `saveGroupPermissions` (`PermissionService.php:135`) **não** chama o guard. Consequência para a leitura dos cenários 4 e 6: eles são falha fechada **na operação assistida** (UI) e permanecem alcançáveis por **ato autorizado via API**. A decisão **G-4R (DP-SC-01)** não muda: quem concede automaticamente continua sendo só o grupo de nome protegido com template `admin` ou nulo.

### 2.2 Alternativas

| Alt. | Predicado | Alcança o gestor canônico (`Administrador` + template `admin`) | Alcança o gestor **sem template** (base só `migrate`) | Exclui `Administrador (Cópia)` | Exclui grupo inventado com template `admin` | Risco principal |
|---|---|---|---|---|---|---|
| **G-1** | `group_template_id = admin` | sim | **não** | **não** — a cópia herda o template (`PermissionService.php:98`) | **não** (concede a qualquer grupo que receba o template) | concede a grupo **não-gestor** nos cenários 3 e 4 → viola **CA-5** |
| **G-2** | `name ∈ {Admin, Administrador}` | sim | sim | sim | sim | ignora o dado mais estável (o vínculo ao template) e depende de string |
| **G-3** | `template = admin` **E** `name ∈ {…}` (F2-07) | sim | **não** | sim | sim | **beco sem saída** no cenário 5 (§2.3): travado na UI (P-2) e no backend (P-1) e sem concessão → viola **CA-3** |
| **G-4** *(R0 — **descartado** nesta revisão)* | `template = admin` **OU** (`template_id IS NULL` **E** `name ∈ {…}`) | sim | sim | **não** | **não** | **defeito R1-01**: o ramo do template **não exige nome**, então concede a `Administrador (Cópia)` (cenário 3) e a `Gestor` renomeado (cenário 4) — o oposto do que a §2.3 prescreve |
| **G-4R** *(R1 — **recomendado**)* | `name ∈ {Admin, Administrador}` **E** (`template = admin` **OU** `template_id IS NULL`) | sim | **sim** | **sim** | **sim** | nome protegido passa a ser **condição necessária** e o template só **restringe**; exclui de propósito o cenário 6 (nome protegido + template estranho) → **falha fechada** registrada, nunca concessão indevida |
| **G-5** | `users.role ∈ {admin, superadmin}` (alternativa **D** do F2-07) | parcial | parcial | n/a | n/a | `modules.role_required` é global; papel é inferido do **nome** (`UserController:209-215`, que nem reconhece `administrador`) → barra gestor legítimo e libera quem se chame "Administrador" |
| **G-6** | P-1 literal: `name ∈ {admin, administrador}`, template indiferente | sim | sim | sim | sim | igual a **G-4R** nos cenários 1–5; difere **só** no cenário 6, onde concederia a grupo com template estranho — **G-4R** prefere falhar fechado |

### 2.3 Cenários decididos

| # | Grupo na base | G-3 (F2-07) | **G-4R (recomendado)** | G-4 (R0, descartado) | Por que |
|---|---|---|---|---|---|
| 1 | `Administrador`, template `admin` — **é o dev** (`groups.id=2`) | recebe | **recebe** | recebe | caso canônico |
| 2 | `Admin`, template `admin` | recebe | **recebe** | recebe | nome alternativo aceito por P-1 |
| 3 | `Administrador (Cópia)`, template `admin` (`PermissionService.php:89-119` copia o `group_template_id` em `:98`) | não | **não** | **recebe** ← defeito | cópia **não** é gestor (**CA-5**); recebe só por ato administrativo em Perfis |
| 4 | `Gestor` (template `admin`) **renomeado** (`Cpanel/Requests/GroupTemplateRequest.php:19-20`: nome é livre) | não | **não** | **recebe** ← defeito | renomear o template não cria gestor — e o grupo **é travado**: o guard dispara por `template.slug === 'admin'` (`PermissionService.php:355-363`), então editar/excluir dá **422** e a UI fica `isLocked` (matriz e Salvar desabilitados, `perfis/[id]/page.tsx:55`, `:204`). A R1 dizia "P-1/P-2 não travam" — **premissa corrigida em R2 (R2-01)**. Concessão só pela **API de permissões** (sem guard) ⇒ mesma classe do cenário 6: **falha fechada + intervenção autorizada** (**DP-SC-03 (a)** mantida; runbook §3) |
| 5 | `Administrador` **com `group_template_id = NULL`** (base instalada só por `migrate`; `CompanyController.php:204-212`) | **não → beco** | **recebe** | recebe | é a razão de existir do fallback por nome (**CA-3**) |
| 6 | `Administrador` com template `financeiro` (catálogo de templates mutável, medido em §1.7) | não | **não** (falha fechada registrada) | não | anomalia de base: travado por P-1/P-2 **e** sem concessão → **falha fechada** com registro obrigatório (§4.4). Decisão de produto em **DP-SC-04** |
| 7 | `Vendedor` com o pai `commercial` | não | **não** | não | é **CA-2**; o vendedor recebe `configurations` por ato administrativo |
| 8 | Qualquer grupo com `groups.deleted_at` (`groups.id=2920` no dev) | não | **não** | não | `whereNull('groups.deleted_at')` — única tabela do predicado que tem soft delete (R1-05) |
| 9 | `administrador` **em minúsculas**, sem template (nome digitado à mão em Perfis) | não | **recebe** | recebe | paridade com P-1/P-3, que comparam com `mb_strtolower` → o SQL usa `LOWER(name)` |
| 10 | `Administrador` **da empresa B** consumindo módulo da **empresa A** | n/a | **não** | não | escopo por `company_id` obrigatório no `INSERT` (isolamento multiempresa, F2-07 §4.6) |

**[FATO]** G-4R **não** afrouxa CA-5: o conjunto de nomes protegidos é minúsculo e **único por empresa** (`groups` tem unique `(company_id, name)`, `2026_04_22_160003:22`), de modo que o filtro por nome devolve **no máximo 2** grupos por empresa (`Administrador` + `Admin`, se ambos existirem) e o filtro por template só **reduz** esse conjunto. Nenhum caminho concede a grupo de nome não protegido.

**[FATO]** G-4R **satisfaz** a §2.1 (i)–(v) com **uma** exceção declarada — o cenário 6, onde prefere falhar fechado a inventar gestor a partir de dado inconsistente (item (iv) já atualizado).

### 2.4 Recomendação

**[RECOMENDAÇÃO] G-4R**, materializado como uma única consulta em M-B (camada 3). O nome protegido é **condição necessária**; o template apenas **restringe** — é essa inversão que corrige R1-01:

```php
// M-B · camada 3 — "quem é o gestor" (C-01 fechado por G-4R)
$guardians = DB::table('groups')
    ->whereNull('deleted_at')
    ->whereRaw('LOWER(name) IN (?, ?)', ['admin', 'administrador'])   // condição NECESSÁRIA
    ->where(function ($query) use ($adminTemplateId) {
        $query->where('group_template_id', $adminTemplateId)          // template admin: aceito
            ->orWhereNull('group_template_id');                       // base só `migrate`: aceito
    })
    ->orderBy('id')
    ->get(['id', 'company_id', 'name', 'group_template_id']);
```

Com quatro cuidados de implementação obrigatórios:

1. **contar e registrar** os desfechos (`managers_total`, `managers_granted`, `managers_skipped_foreign_template`) — sem o terceiro contador o cenário 6 fica invisível (§4.4); ele é obtido por consulta separada com o **mesmo** filtro de nome e `group_template_id NOT NULL AND group_template_id <> $adminTemplateId`, nunca por dedução;
2. **não** filtrar por `is_active` do grupo: o produto não filtra em P-1/P-2, e um gestor desativado temporariamente não deixa de ser gestor — apenas não autentica. *(Filtrar por `is_active` é decisão de produto registrável em **DP-SC-05**; o efeito prático seria um gestor reativado depois do deploy ficar sem a linha.)*
3. **`LOWER(name)` no SQL**, e nunca `whereIn('name', ['Admin', 'Administrador'])`: P-1 e P-3 comparam com `mb_strtolower` (`PermissionService.php:357`, `UserController.php:211`), e o cenário 9 só é alcançado com *case folding*. **Limitação declarada**: `LOWER()` do MySQL opera na collation (`utf8mb4_unicode_ci` no dev) e `mb_strtolower` em PHP é Unicode-aware; para os dois nomes protegidos (sem acentos) os resultados coincidem — qualquer nome protegido futuro com acento exigiria revisão desta linha;
4. **nunca** `->first()`: a consulta pode devolver **2** grupos por empresa (`Administrador` e `Admin`); o `INSERT` é por grupo e a unique `(group_id, module_id)` impede duplicidade — devolver só o primeiro deixaria o segundo sem linha, reproduzindo o beco do cenário 5 por outro caminho.

### 2.5 Por que **não** harmonizar os quatro predicados nesta rodada

**[INFERÊNCIA]** Unificar P-1/P-2/P-3/P-4 exigiria tocar `PermissionService::guardAdministratorGroup` (`:355-362`, chamado em `:56` e `:70`), `UserController::inferRoleFromGroup` (papel do usuário) e o `isLocked` do frontend — três caminhos de **produto**, com efeito em telas já homologadas. A cobertura é mínima: o CodeGraph aponta **31** pontos de chamada a `PermissionService` em **16** arquivos de `app/` (e sinaliza "no covering tests found"), e o guard só é exercitado por um caso, `PermissionsModuleTest:439-458` (`test_cannot_update_or_delete_administrator_profile`), que cobre **apenas** o predicado do `guard` para update/delete — e só com as duas condições verdadeiras (template `admin` **e** nome `Admin`). Não existe nenhum teste para o predicado de **concessão** nem para o ramo `name`-only. O custo/risco é desproporcional ao ganho de B-1, que precisa apenas de **um** predicado correto para **conceder** — nunca para **negar**.

**[RECOMENDAÇÃO]** Manter **G-4R** **local a M-B**, documentado como definição canônica de "gestor" para efeito de concessão, e registrar **DP-SC-02** com a proposta de um `Permissions\Support\ManagerGroups` (escopo único, reutilizado por guard, inferência de papel e migration) em rodada própria. Enquanto isso, a divergência de P-3 (`administrador` não reconhecido) permanece como **observação herdada**, fora do escopo de B-1.

**[FATO]** G-4R é **mais restritivo** que a R0 em dois cenários (3 e 4) e **igual** nos demais — logo a correção R1-01 **reduz** o conjunto de grupos que recebem e **não** amplia nenhum risco de CA-5. O custo é o cenário 6 continuar em falha fechada, que já era decisão da R0 (**DP-SC-04**).

---

## 3. C-02 — Segurança de rollback de M-A/M-B

### 3.1 O que o `down()` destrutivo previsto no F2-07 §4.4 apagaria

| # | Linha afetada | Reconstituível por um novo `up()`? | Consequência |
|---|---|---|---|
| 1 | `group_module_permissions` do **gestor** em `commercial.cost_rules` (camada 3) | **sim** — o `up()` é *insert-if-absent* e recalcula as flags da linha-pai (`commercial`) | reversão/reaplicação segura |
| 2 | `group_module_permissions` de **outros** grupos em `cost_rules` (concessão por ato administrativo) | **não** — o `up()` só conhece gestores | **perda definitiva** e silenciosa |
| 3 | `group_module_permissions` de `commercial.configurations` de outros grupos | **não** | idem |
| 4 | `group_template_permissions` do template `admin` (camada 2) | **em dev sim** (o `GroupTemplateSeeder:39-52` recria do catálogo); **em produção não** (nenhuma migration cria templates, §1.2) — ver `[ERRATA ERR-01 — C-03]`: **ausência é indisponibilidade, não proteção** | perda de decisão de template sem trilha |
| 5 | as linhas de `modules` `commercial.configurations`/`cost_rules` | **sim**, mas com **`id` novo** (`insertGetId`) | todas as permissões antigas ficam órfãs e são apagadas antes por FK; a matriz de Perfis perde o vínculo |
| 6 | `audit_logs` | n/a — **nenhum `down()` do diretório toca `audit_logs`** | a trilha sobrevive, mas registra um ato que não pode ser desfeito |

**[FATO]** A justificativa do F2-07 §4.4 ("o rollback remove o módulo, então o efeito é desabilitar o recurso") só vale para as linhas 1, 5 e 6. As linhas 2, 3 e 4 são **dados de decisão humana** sem reconstituição — e é exatamente esse o recorte de C-02.

**[FATO — medido]** No dev o risco é **0**: as 18 linhas de `group_module_permissions` pertencem todas ao grupo `id=2` (o gestor). Isso **não** valida a política: a base de homologação/produção é onde existem grupos não-gestores. O dev mede o código, não o risco.

### 3.2 Por que **não** dá para apagar "só o que a migration criou"

A tabela tem `created_at`, `created_by`, `updated_by` e `deleted_at` (`2026_04_22_160005:12-22`), mas nenhum campo de **origem**. Três fatos fecham a porta:

1. **[FATO]** `PermissionService::saveGroupPermissions` grava `'created_by' => $userId` e `'updated_by' => $userId` em **todo** `withTrashed()->updateOrCreate` (`PermissionService.php:149-164`, campos em `:160-161`). Logo `created_by` é **sobrescrito** na primeira edição: uma linha criada pela migration e depois salva por um administrador passa a ter `created_by = <admin>` e fica **indistinguível** de uma linha concedida por ele.
2. **[FATO]** `grep -rn 'AuditLog|audit' app/Modules/Permissions/` → **0 ocorrências**: o módulo de permissões **não audita** concessões. Não existe trilha paralela para reconstruir o que foi concedido à mão.
3. **[FATO]** `saveGroupPermissions` **apaga** (soft delete) toda linha do grupo cujo `module_id` não veio no payload (`:167-170`). Portanto uma concessão revogada por um administrador também é uma linha *trashed* — indistinguível de uma linha removida por migration.

**[INFERÊNCIA]** Qualquer heurística ("apagar onde `created_by IS NULL`", "apagar onde `created_at` = data do deploy") erra nas duas direções: apaga concessão humana editada após a migration (que tem `created_by` de admin — então até *preservaria*, mas por sorte) e — pior — **não** distingue uma linha do gestor editada de uma linha de outro grupo editada. A conclusão é que **a política tem de ser não destrutiva por construção**, não por heurística (§3.3).

### 3.3 Política recomendada de rollback (**R-C02**)

**[RECOMENDAÇÃO]** Nenhum `down()` de M-A ou M-B apaga dados. Os dois `down()` são *no-op* documentados, e a reversão passa a ser um **passo operacional explícito e auditável**:

```php
public function down(): void
{
    // Reversão NÃO destrutiva — ver docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md §3.3.
    // Apagar módulos/concessões destruiria atos administrativos que este up() não sabe reconstituir.
    // Para reverter o efeito funcional, desative os módulos (is_active = 0) conforme §3.4.
}
```

Com as seguintes regras vinculantes:

| Regra | Conteúdo | Por quê |
|---|---|---|
| **R1** | `down()` de M-A e de M-B **sem `delete()`** | linhas 2, 3 e 4 da §3.1 são irrecuperáveis |
| **R2** | reversão funcional = `is_active = false` nos dois módulos, em passo próprio | `EnsureModulePermission` bloqueia o endpoint sem apagar nada; reativação é `is_active = true` |
| **R3** | `up()` de M-B **idempotente** e *insert-only-when-absent*, via `DB::table(...)->whereNull('deleted_at')` (sem escopo de soft delete) | evita unique violation (`uq_group_module_permissions_group_module`) e evita ressuscitar concessão revogada |
| **R4** | se algum dia for imprescindível apagar: comando artisan com `--dry-run` obrigatório, `--force`, soft delete (`deleted_at`) e uma linha em `audit_logs` por grupo afetado | mantém a única trilha que o produto tem |
| **R5** | o `down()` de M-B **não** apaga `group_template_permissions`; a camada 2 é responsabilidade do seeder | o seeder já é a fonte da verdade do template (§1.4) |
| **R6** *(nova em R1 — R1-02)* | o `up()` de M-A **nunca** escreve `is_active` em linha **existente**: `commercial` é apenas *insert-if-absent*; os dois módulos-filho, se já existirem, são atualizados **sem** `is_active` | `updateOrCreate`/`updateOrInsert` com `is_active => true` no array de valores **reativam** o que o operador desativou (`CoreModuleSeeder.php:217-234`; `2026_10_20_140400:38-52`) — é exatamente o defeito que R1-02 corrige |
| **R7** *(nova em R1 — R1-02)* | o `up()` de M-B **não** pode ter *early-return* por "template `admin` ausente": a camada 3 roda mesmo com 0 linhas de template | o *early-return* da R0 (§4.4 original) existia antes de G-4R e, em base sem template, suprimiria a concessão ao gestor — **CA-3** voltaria pela porta dos fundos |
| **R8** *(nova em R1 — R1-02)* | o `up()` **não** escreve `deleted_at = null` em `modules`: módulo com soft delete (se um dia houver) não é ressuscitado pela migration | contrapartida de R3 para o lado de `modules`; hoje a tabela **não tem** `deleted_at` (R1-05), a regra existe para o futuro e para simetria com R3 |

**[FATO]** R2 tem precedente direto no produto: é o que `hide_commercial_categories_from_navigation` faz com a navegação (`is_active = false`, `2026_10_16_100000`-família) e o que `EnsureModulePermission` espera encontrar. Não é padrão novo.

**[FATO]** R3 é obrigatório porque `saveGroupPermissions` usa `withTrashed()->updateOrCreate` (`:149`): a consulta de M-B **precisa** ver linhas *trashed*, senão tentará inserir e estourará o unique, que não inclui `deleted_at` (`2026_04_22_160005:25`). Já previsto no F2-07 §4.4 (`:446`), aqui elevado a regra.

### 3.4 Procedimento de reversão (o que o deploy faz, em ordem)

São **duas operações independentes**, e confundi-las é exatamente o defeito que R1-02 corrige: **reversão funcional** (parar de exigir a permissão) **não** é **rollback de migration** (mexer no registro de `migrations`).

**(A) Reversão funcional — o que o negócio quer**

| Passo | Comando / SQL | Efeito | `modules.is_active` resultante | Reversível? |
|---|---|---|---|---|
| **A1** | `SELECT group_id, module_id, can_view, can_create, can_update, can_delete FROM group_module_permissions WHERE module_id IN (<ids dos 2 módulos>) ORDER BY group_id` — **antes** de qualquer coisa | fotografia das concessões, anexada à evidência do deploy | inalterado | n/a |
| **A2** | `UPDATE modules SET is_active = 0 WHERE slug IN ('commercial.configurations','commercial.cost_rules')` | `EnsureModulePermission` passa a negar; módulos somem da matriz de Perfis (`permissionMatrixForGroup(..., $onlyActiveCompanyModules = true)`, `PermissionService.php:315`) | **0** | **sim**, com `is_active = 1` |
| **A3** | **nada** — não executar migration | nenhuma linha de `group_module_permissions` é tocada | **0** (preservado) | n/a |

**(B) Rollback de migration — registro, não efeito**

| Passo | Comando | Efeito sobre dados | Efeito sobre `modules.is_active` |
|---|---|---|---|
| **B1** | `php artisan migrate:rollback --step=1` (reverte **só** M-B) | `down()` é *no-op* → **nada** é apagado (R1) | **0** — `down()` não escreve `is_active` |
| **B2** | `php artisan migrate` (reaplica M-A/M-B, quando for o caso) | `up()` idempotente (R3): reconcede ao gestor o que estiver ausente e **não** ressuscita concessão revogada | **0** — **R6**: M-A não escreve `is_active` em linha existente |

**[FATO] A preservação de `is_active = false` através de B1→B2 é requisito, não observação.** A R0 não a demonstrava porque o `up()` de M-A copiava o padrão do produto (`updateOrCreate(…, ['is_active' => true])`, `CoreModuleSeeder.php:217-234`), que reativaria os dois módulos na reaplicação e **desfaria silenciosamente** a reversão funcional. A R6 fixa o comportamento: em linha existente, `is_active` **não** é campo escrito pela migration.

| Estado de partida | Sequência | `modules.is_active` esperado | Coberto por |
|---|---|---|---|
| base nova (só `migrate`) | B2 | `1` (linhas criadas com `is_active = true` — criação, não reativação) | T-PV-01 |
| base provisionada | B2 | `1` (idempotente, sem alteração) | T-PV-02 |
| reaplicação sobre base íntegra | B2 ×2 | `1` → `1` (nenhuma escrita) | T-PV-07 |
| **reversão funcional já aplicada** | **B1 → B2** | `0` → **`0`** | **T-RB-05** *(novo)* |
| desativado + concessão revogada | B1 → B2 | `0` e linha *trashed* continua *trashed* | T-RB-06 *(novo)* + T-MG-09 |

**[FATO]** Como `down()` é *no-op*, o estado funcional é revertido em **A2** e o rollback **não** o desfaz nem o refaz. `migrate:fresh`, `migrate:refresh` e `db:wipe` **reativam** (na verdade recriam) os módulos e estão **proibidos** como caminho de reversão (§3.5, L-6).

### 3.5 Limites conhecidos da política (o que ela **não** resolve)

| # | Limite | Evidência | Mitigação |
|---|---|---|---|
| L-1 | o passo **A2** tem **efeito colateral em Perfis**: `saveGroupPermissions` só aceita módulo **ativo** (`:143-144`), a matriz nunca oferece o módulo desativado (`:186-190`) e, ao gravar um grupo, **soft-deleta** toda linha cujo `module_id` não veio no payload (`:167-170`). Editar permissões de **qualquer** grupo durante a janela de reversão **remove** a linha daquele grupo em `cost_rules` | `PermissionService.php:143-144`, `:167-170`, `:186-190` | **Risco A (alto) desde R1.** Mitigação obrigatória: (a) tratar A2 como janela curta e **não editar perfis** nela; (b) se algum perfil for editado, restaurar as linhas a partir da fotografia **A1** e só então reexecutar **B2**; (c) declarar no runbook que a restauração é **manual** — nenhum passo automatizado a faz |
| L-2 | desativar o módulo **não** apaga a linha do gestor (ele é travado em P-1/P-2, a UI nem envia payload) — mas a linha fica invisível na matriz, o que pode parecer "concessão perdida" ao suporte | `PermissionService.php:355-362`, `frontend .../perfis/[id]/page.tsx:55` | incluir na evidência do passo 1 a contagem esperada de linhas do gestor |
| L-3 | `gpros:provision-core` **não** reativa os dois módulos (não estão no `CoreModuleSeeder`), mas também **não** recria a concessão do gestor | `CoreProvisionSeeder:84`, `CoreModuleSeeder:217-260` | reaplicar **B2** após provisionar |
| L-4 | `group_template_permissions` da camada 2 é reconstituído apenas pelo `GroupTemplateSeeder` (dev) | `GroupTemplateSeeder:39-52` | aceitável: em produção o template não existe e o `up()` de M-B não depende dele para a camada 3 (**R7**) |
| L-5 | não há auditoria de concessão de permissão no produto | §3.2, item 2 | **DP-SC-06**: decidir se R4 (comando auditado) entra em F3 |
| **L-6** *(nova em R1)* | `migrate:fresh`, `migrate:refresh` e `db:wipe` **recriam** `modules` com `is_active = true` (e apagam tudo o mais) — são o oposto de reversão, ainda que "resolvam" o problema na aparência | `2026_04_22_160004:12-20` (default), `CoreMigrationPaths` (só `migrations-core`) | **proibidos** como caminho de reversão; a política (§3.4) não os usa em nenhum passo e o runbook deve dizer isso explicitamente |
| **L-7** *(nova em R1)* | a reversão é **global**: `modules` é catálogo único (uma linha por `slug`, sem `company_id`) e `is_active = 0` desliga o módulo para **todas** as empresas | `2026_04_22_160004:12-20`; `EnsureModulePermission.php:27-30` | aceitável — o produto já não tem desligamento por empresa e B-1 não introduz um; registrar como limitação de escopo (**DP-SC-05** relacionada) |
| **L-8** *(nova em R1)* | rollback **não** restaura concessões perdidas antes dele (linhas 2, 3 e 4 da §3.1) — só a fotografia **A1** restaura, e só se tiver sido tirada | §3.1, §3.2 | a fotografia A1 é **obrigatória** e faz parte da evidência do deploy; sem ela a política é irreversível na prática |

**[RECOMENDAÇÃO]** Registrar o runbook da §3.4 (**A1–A3** + **B1–B2**) no mesmo MR de M-A/M-B (comentário no topo das migrations), porque a política só é segura se quem reverte **souber** que o `down()` é intencionalmente inerte e que o A2 é o único passo com efeito funcional.

**[ERRATA ERR-01 — C-03 — 2026-11-16]** A conclusão de **L-4** — o `up()` de M-B **não** depende do template para a camada 3 (**R7**) — **permanece**. O que **não** permanece é o uso da **ausência** do template como razão de “aceitável”: em produção **sem** `group_templates` + `group_template_permissions` o tenant nasce **sem nenhuma permissão** e **não opera** (`PermissionService::hasPermission` e `MenuService::getUserMenu` filtram por concessão viva). Ausência de template é **indisponibilidade**, não contenção. Logo o degrau **G-2** (`gpros:provision-instance`, `DG-01`) é **pré-requisito obrigatório** de produção — não etapa opcional —, e a camada 2 precisa existir **antes** do primeiro tenant (`I-4`/`I-8`). Texto anterior preservado em `docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md` §5.3.

---

## 4. C-03 — Tratamento de falha de provisionamento

### 4.1 O que a condição exige

Uma regra **determinística** que responda, para cada estado possível da base, se o provisionamento **pula**, **segue** ou **falha** — e que nunca produza o pior desfecho: *deploy verde, zero permissões, nenhum sinal*. A dificuldade é que o produto **precisa** dos dois comportamentos ao mesmo tempo (§1.3):

- **silêncio obrigatório** quando `modules` está vazia (base recém-migrada, CI/`RefreshDatabase`);
- **falha alta** quando o catálogo existe mas está **incompleto** (base provisionada).

O erro do F2-07 §4.3 (`:310-312`) é aplicar o silêncio aos dois casos.

### 4.2 Pré-condições, classificação e ação

| # | Pré-condição verificada | Classe | Ação definida | Justificativa |
|---|---|---|---|---|
| **P1** | tabelas `modules`, `groups`, `group_module_permissions`, `group_template_permissions` existem | **A** — infraestrutura | exceção **nativa** (`QueryException`) | o Laravel já falha alto; não há o que acrescentar |
| **P2** | `SELECT COUNT(*) FROM modules` = **0** | **B** — base virgem | `return` **silencioso, sem log** | é o estado de todo teste (`RefreshDatabase` → `migrate`); logar aqui poluiria a suíte inteira. *(R3: o silêncio só vale para `modules` **realmente** vazia — "não vazia e sem `commercial`" foi partido em P3/P3a.)* |
| **P3** | `modules` **não vazia**, **sem** o módulo `commercial` **e com ao menos uma testemunha** de provisionamento (`dashboard`, `adm`, `cpanel` — criadas só pelo `CoreModuleSeeder`) | **C** — catálogo **provisionado** que perdeu a raiz | **`throw new RuntimeException`** dentro de `DB::transaction()`, citando as testemunhas encontradas | seguir em silêncio é exatamente o defeito que C-03 existe para corrigir; com testemunha presente, a raiz **existiu** e foi removida — criar de novo mascararia a perda |
| **P3a** *(nova em R3 — H2-P02/A1)* | `modules` **não vazia**, **sem** `commercial` e **sem nenhuma** testemunha de provisionamento: só os módulos que as **migrations** criam (árvore `productive`) | **B'** — catálogo **inicial** | M-A **cria** a raiz `commercial` canônica (nome "Comercial", ícone `commercial`, `order 2`, `level 2`, `is_permissionable`, sem rota, ativa) **dentro da transação**; conta em `parent_module_created` e emite a anomalia `parent_module_bootstrapped` | é o estado de **todo** `migrate` do zero (CI, cliente novo, restauração): sem a criação o `migrate` aborta e nenhum ambiente novo sai do zero. A raiz nasce **espelhando** o `CoreModuleSeeder`, para que o seeder posterior a encontre e não a duplique |
| **P3b** *(nova em R3 — H2-P02/A1)* | (M-B e M-C) `commercial` ausente no momento em que a migration roda — ordem invertida ou catálogo que perdeu a raiz | **C** — provisionamento sem pai | **`throw new RuntimeException`** dentro da transação, instruindo a aplicar M-A antes; nada é escrito e a migration **não** é registrada | antes, as duas registravam `parent_module_absent`, logavam `warning` e **retornavam**: a migration ficava aplicada com o escopo obrigatório ausente — o "deploy verde, zero permissões" de C-03 (R3-02) |
| **P4** | `commercial` existe, mas `level <> 2` | **C'** — catálogo mexido | `Log::warning` + segue | indica catálogo editado à mão; bloquear o deploy por isso é desproporcional, mas precisa de rastro. *(A R0 filtrava também `deleted_at IS NOT NULL`: **corrigido em R1-05** — `modules` não tem soft delete.)* |
| **P5a** | slug `commercial.configurations`/`commercial.cost_rules` já existe **com o mesmo `parent_id`** (ou com `parent_id` nulo e `level` compatível) | **D** — registro existente válido | atualização **não estrutural** (nome, rota, ordem, ícone), **sem** tocar `is_active` nem `parent_id`; conta em `modules_updated` | é a idempotência normal (S1/S7); reescrever `parent_id` de um registro consistente seria mudança de estrutura disfarçada de idempotência |
| **P5b** | slug já existe **apontando para outro `parent_id`** (colisão entre produtos — `modules.slug` é único **global**, `2026_04_22_160004:18`) | **E** — colisão estrutural | **`throw new RuntimeException`** dentro da transação: nenhuma escrita é confirmada | seguir com `updateOrCreate` (o que a R0 fazia, com `Log::warning`) deixaria a migration **verde** sobre uma hierarquia alheia, e o `cascadeOnDelete` do `parent_id` (`2026_04_23_210000:19-22`) transformaria a divergência em perda de módulos de outro produto |
| **P6** | (M-B) gestor existe **sem** linha em `commercial` para copiar flags | **C'** — herança impossível | **não** concede `cost_rules` a esse gestor; conta em `managers_skipped_no_parent` + `Log::warning` | inventar flags violaria o princípio de herdar do pai (F2-07 §4.3); fail-closed com visibilidade |
| **P7** | (M-B) `managers_total = 0` com `groups` não vazia | **C'** — base anômala | `Log::warning` + contadores; **não** falha | pode ser legítimo (grupos só não-gestores); falhar bloquearia deploy sem risco de segurança |

**[RECOMENDAÇÃO]** Só **P3**, **P3b** e **P5b** interrompem o deploy. Todas as demais ou são nativas (P1), obrigatoriamente silenciosas (P2/P2 vazia), **criam o que a instalação exige** (P3a — único caminho com escrita nova, e só em catálogo sem nenhuma testemunha) ou **observáveis sem bloquear** (P4, P5a, P6, P7). É a menor superfície de falha compatível com C-03 — e as duas em que "seguir em silêncio" produziria estado **estruturalmente errado** (P3b deixaria escopo ausente com migration aplicada; P5b sobrescreveria hierarquia alheia) estão fechadas.

### 4.3 Onde a falha acontece (e por que dentro de transação)

```php
public function up(): void
{
    // Classe B — base recém-migrada: nada a provisionar, e isso NÃO é erro (§4.2/P2).
    if (DB::table('modules')->count() === 0) {
        return;
    }

    DB::transaction(function () {
        // P3 × P3a (H2-P02/A1): `commercial` ausente tem **duas** leituras, decididas
        // pelas testemunhas de provisionamento (`dashboard`, `adm`, `cpanel`):
        //   • sem testemunha  → catálogo inicial: cria a raiz canônica e conta em
        //                       `parent_module_created` (§4.2/P3a, §4.6);
        //   • com testemunha  → catálogo provisionado que perdeu a raiz: falha alto,
        //                       com a lista de testemunhas na mensagem (§4.2/P3).
        // A busca da raiz não filtra soft delete: `modules` não tem `deleted_at` (R1-05).
        $commercial = $this->resolveParentModule($bootstrap);

        // ... insere/atualiza os dois escopos-filho e registra contadores (§4.4)
    });
}
```

**[FATO — R3]** M-B e M-C usam o **mesmo** contrato para a raiz ausente, sem a etapa de bootstrap: quem cria é **só** M-A. Nas duas, `parent === null` ⇒ `RuntimeException` dentro da transação (§4.2/P3b), porque depois de M-A esse estado deixou de ser "instalação nova" e passou a significar ordem invertida ou catálogo mutilado — em ambos os casos a migration **não** pode ser registrada com o escopo ausente.

**[FATO]** `DB::transaction()` é necessário porque as operações de M-A/M-B são **DML** (`INSERT`/`UPDATE`), não `DDL`: sem transação, o `throw` deixaria metade dos módulos criados e a migration **não registrada** — o pior dos mundos, porque um novo `migrate` cairia em P5b. O mesmo vale para o bootstrap de P3a: ou a raiz e os dois escopos entram juntos, ou nada é escrito. Com transação, o estado é *tudo ou nada*.

O tratamento dos dois escopos-filho materializa **P5a/P5b** (R1-03) e **R6** (R1-02):

```php
// Escopos-filho — colisão estrutural falha (P5b) e `is_active` nunca é reescrito (R6)
foreach ($scopes as $slug => $attributes) {
    $existing = DB::table('modules')->where('slug', $slug)->first();      // R1-05: sem soft delete

    if ($existing !== null && (int) $existing->parent_id !== (int) $commercial->id) {
        throw new RuntimeException(                                       // P5b — falha estrutural
            "GRAF-COM-B1 (M-A): o slug \"{$slug}\" já existe vinculado a outro módulo-pai "
            . "(parent_id={$existing->parent_id}). Resolva o conflito de catálogo antes de aplicar "
            . 'esta migration (ver docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md §4.2/P5b).'
        );
    }

    if ($existing === null) {
        DB::table('modules')->insert([
            'slug' => $slug,
            'parent_id' => $commercial->id,
            'is_active' => true,          // criação: aqui `is_active` É escrito (não há linha anterior)
            ...$attributes,
        ]);
        $created++;
        continue;
    }

    // P5a + R6: atualização NÃO estrutural. `is_active` e `parent_id` ficam de fora de propósito:
    // um módulo desativado pelo operador (§3.4/A2) tem de continuar desativado após a reaplicação.
    DB::table('modules')->where('id', $existing->id)->update($attributes);
    $updated++;
}
```

**[INFERÊNCIA]** Bloquear o deploy é aceitável aqui: um `migrate` que falha mantém o schema/DML anterior e o deploy para antes de servir requisições novas. O custo é um deploy parado; o benefício é nunca subir "verde" um catálogo comercial com dois escopos inalcançáveis.

### 4.4 Registro obrigatório (visibilidade sem ruído)

**[RECOMENDAÇÃO]** Ao final de M-A e de M-B, uma única linha de log estruturado:

```php
Log::info('gpros.provision.commercial_navigation', [
    'migration' => 'M-A',            // ou 'M-B'
    'modules_created' => $created,
    'modules_updated' => $updated,
    'managers_total' => $managersTotal,           // só em M-B
    'managers_granted' => $granted,               // só em M-B
    'managers_skipped_no_parent' => $skipped,     // só em M-B (§4.2/P6)
    'managers_skipped_foreign_template' => $foreign, // só em M-B (§2.3/cenário 6, §2.4)
    'template_rows' => $templateRows,             // só em M-B (camada 2)
    'modules_reactivated' => 0,                   // invariante de R6: se um dia for > 0, o up() está errado
    'parent_module_created' => $bootstrap,        // só em M-A (R3): > 0 = catálogo inicial (P3a)
]);
```

**[FATO — R3]** A criação da raiz em catálogo inicial **também** emite a anomalia, no canal já existente (`gpros.provision.commercial_navigation_anomaly`, `anomalies: ['parent_module_bootstrapped']`, com `parent_module_created = 1`): o `info` de rotina continua verde e legível, e a informação "este catálogo não veio do seeder" aparece onde o suporte já procura `parent_level_anomalous`/`managers_total = 0`. Isso atende C-03 sem transformar o caminho normal de instalação em ruído de erro.

**[FATO]** Isso é **padrão novo**: nenhuma migration do diretório usa `Log::` hoje (`grep` → 0, §1.6). Três razões para aceitar mesmo assim: (a) a alternativa (`$this->writeOut`) não existe em migration anônima sem console; (b) o SPEC exige tratamento **observável**; (c) o log é a única trilha existente hoje, já que o módulo de permissões **não audita** (§3.2). **DP-SC-07** registra a decisão para o Gerente confirmar.

**[RECOMENDAÇÃO]** O caso P2 (base vazia) **não** loga — nem `info`. É o caminho de execução de centenas de testes por rodada.

### 4.5 Matriz determinística: estado da base → desfecho

| Estado da base | P | M-A | M-B | Sinal | Deploy |
|---|---|---|---|---|---|
| **S0** `modules` **vazia** (base truncada; testes que chamam `up()` diretamente) | P2 | `return` | `return` | nenhum | verde (correto) |
| **S1** provisionada completa (`commercial` + template `admin` + grupo gestor) | — | 2 escopos criados/atualizados | camada 2 (2 linhas) + camada 3 (N gestores × 2) | 1 `info` por migration | verde |
| **S2** provisionada **sem** template (produção instalada só por `migrate`) | — | 2 escopos criados | camada 2 **pulada** (0 linhas, **sem** *early-return* — R7) + camada 3 concedida aos gestores por **G-4R** | `info` com `template_rows = 0`, `managers_granted ≥ 1` | verde |
| **S3** catálogo **provisionado** sem `commercial` (**com** testemunha de provisionamento) | **P3** | **exceção** citando as testemunhas encontradas | não chega a rodar | `RuntimeException` com instrução | **falha** (intencional) |
| **S4** `commercial` com `level` anômalo *(sem `deleted_at`: não existe — R1-05)* | P4 | segue | segue | `warning` | verde com rastro |
| **S5** gestor sem linha em `commercial` | P6 | — | concede só aos gestores com linha-pai; os demais contados | `warning` + `managers_skipped_no_parent > 0` | verde com rastro |
| **S6** grupos sem gestor | P7 | — | 0 concessões | `warning` + `managers_total = 0` | verde com rastro |
| **S7** reexecução (idempotência) | P5a | `updated`, `created = 0` | `granted = 0` (nada ausente) | `info` com zeros | verde |
| **S8** *(nova em R1)* slug-filho existente com **outro `parent_id`** | **P5b** | **exceção** na primeira divergência; nenhuma escrita confirmada | não chega a rodar | `RuntimeException` com o `parent_id` encontrado | **falha** (intencional) |
| **S9** *(nova em R1)* base com os dois módulos **desativados** (§3.4/A2) e reaplicação | — | `modules_updated` sem escrever `is_active`; `modules_reactivated = 0` | idempotente (R3/R7) | `info` com `modules_reactivated = 0` | verde — e `is_active` continua **0** |
| **S10** *(nova em R1)* gestor de **nome protegido** com template que **não é** `admin` (§2.3/cenário 6) | P6 (análoga) | — | **não** concede a esse grupo; conta em `managers_skipped_foreign_template` | `warning` + contador > 0 | verde com rastro (falha fechada registrada) |
| **S11** *(nova em R3 — H2-P02/A1)* catálogo **inicial**: `migrate` sobre banco vazio, `modules` só com a árvore `productive` das migrations e **sem nenhuma** testemunha | **P3a** | **cria** a raiz `commercial` + os 2 escopos (`created = 2`, `parent_module_created = 1`) | camada 2 conforme o template existente: **0 linhas** na instalação real (`group_templates` só nasce no seeder — medido, `template_rows = 0`) e **2 linhas** no fixture de T-PV-12, que preserva o template `admin`; camada 3 com 0 gestores | `info` com `parent_module_created = 1` + `warning` `parent_module_bootstrapped` | **verde** — é o caminho de instalação |
| **S12** *(nova em R3 — H2-P02/A1)* M-B/M-C aplicadas **sem** `commercial` (ordem invertida ou raiz removida depois de M-A) | **P3b** | — | **exceção** transacional instruindo a rodar M-A; migration **não** registrada | `RuntimeException` com `M-A` na mensagem | **falha** (intencional) |

**[RECOMENDAÇÃO]** Essa matriz é o **contrato de teste** de M-A/M-B: cada estado **S0–S12** vira um caso em `tests/Feature` (§6, **T-PV-01…T-PV-15**), e os estados introduzidos pelas revisões têm teste próprio — **S9** em T-RB-05/T-PV-10, **S10** em T-MG-06/T-RB-06, e **S11/S12** (R3) em T-PV-12/**T-PV-13**/**T-PV-14** e **T-PV-15**. Sem ela, "tratamento de falha" fica no texto.

**[FATO]** S3 e S12 são os estados que **produzem** o desfecho proibido se o código fugir do contrato: em S3, o esboço do F2-07 §4.3 (`:310-312`) simplesmente sai, o `migrate` marca a migration como aplicada e o deploy fica verde sem nenhuma permissão — e sem forma de saber, porque não há log. Em S12, o mesmo acontecia **mesmo com o P3 implementado**, porque M-B/M-C tratavam a raiz ausente como `warning` + `return` (corrigido em R3-02).

### 4.6 H2-P02/A1 — as três classes de catálogo (R3)

**[FATO]** O que faltava na R1 não era regra, era **inventário**: a §4.2 conhecia duas classes (`modules` vazia / `modules` preenchida) e o produto tem **três**. A tabela abaixo é a versão **executada** do contrato — cada linha foi medida em schema descartável, não deduzida.

| Classe | Como é reconhecida | Quem cria `commercial` | Desfecho |
|---|---|---|---|
| **Inicial** | `modules` tem **só** o que as migrations criam — a árvore `productive` com **7** linhas (`productive`, `materials`, `material_categories`, `resources`, `processes`, `operations`, `technical_sheets`) — e **nenhuma** testemunha (`dashboard`, `adm`, `cpanel`) | **M-A** (P3a), **dentro** da transação | `migrate` conclui; raiz + 2 escopos; `parent_module_created = 1`; anomalia `parent_module_bootstrapped` |
| **Provisionado íntegro** | `commercial` existe | ninguém | M-A atualiza/insere os 2 escopos (S1/S7); M-B/M-C operam normalmente |
| **Provisionado inconsistente** | há **testemunha** e `commercial` **não** existe | ninguém — falha | M-A e M-B/M-C lançam `RuntimeException` na transação; nada escrito e migration **não** registrada |

**[FATO] Por que testemunhas, e não "quantidade de módulos":** `dashboard`, `adm` e `cpanel` só existem porque o `CoreModuleSeeder` os criou (`backend/database/seeders/CoreModuleSeeder.php:48`, `:90`, `:125`) — **nenhuma** migration os insere. São a única evidência barata e estável de "este catálogo passou por `gpros:provision-core`". Contar módulos amarraria o contrato a um número que qualquer produto novo muda; `is_active` e `level` já são tratados em P4/R6.

**[FATO] Medições (schemas descartáveis no MySQL **de testes**, 2026-11-16):**

| Prova | Comando | Resultado medido |
|---|---|---|
| **defeito** | `migrate --force` **antes** da correção, banco vazio | aborta em M-A · `ERROR … GRAF-COM-B1 (M-A): o catálogo de módulos não está vazio, mas não contém "commercial"` · `modules` só com a árvore `productive` (`INITIAL_CATALOG_SIZE = 7`) |
| **correção** | `migrate --force` **depois**, mesmo schema | conclui · M-A `modules_created = 2`, `parent_module_created = 1` · M-B `template_rows = 0` (sem seeder não há template) · M-C `modules_created = 1` · catálogo final com **11** módulos |
| **seeder depois** | `gpros:provision-core` | **25** módulos ativos, **21** permissões no grupo `Administrador`, **uma única** linha `commercial` — o `updateOrCreate` do seeder encontra a raiz do bootstrap e **não** a duplica |

**[RECOMENDAÇÃO]** A trilha de auditoria da classe inicial é o par `info` (§4.4, com `parent_module_created = 1`) + `warning` de anomalia (§0.7/R3-01). Nenhum dos dois bloqueia o deploy, e ambos são pesquisáveis pelo prefixo de evento `gpros.provision.commercial_navigation`.

**[FATO] Limite declarado (D-3 — não resolvido por A1):** base **já migrada** cujo `modules` esteja **vazio** continua caindo em P2 (`return` silencioso) e sai sem os escopos. Fechar isso exige decidir se esse estado é "instalação nova" ou "base sabotada" — decisão de contrato, registrada como pendência **F2-08-P09**.

---

## 5. Matriz de riscos

Escala: **P** = probabilidade (1–5) · **I** = impacto (1–5) · **S** = P×I · severidade: **baixo** ≤ 4, **médio** 5–9, **alto** ≥ 10. Risco **residual** = depois das recomendações deste documento.

| ID | Risco | P | I | S | Severidade | Tratamento | Residual |
|---|---|---|---|---|---|---|---|
| **RK-01** | M-B concede a grupo não-gestor — **CA-5** (template `admin` em grupo **inventado** ou em **cópia**) | 1 *(seria 4 no desenho R0 de G-4)* | 5 | 5 | médio | **G-4R**: nome protegido é condição **necessária**, template só restringe; testes T-MG-03/T-MG-04/T-MG-10 | **baixo** |
| **RK-02** | M-B **não** concede ao gestor real em base sem template (G-3 do F2-07) — **CA-3** | 4 | 4 | 16 | **alto** | **G-4R** (ramo `template_id IS NULL` **com** nome protegido) + **R7** (camada 3 sem *early-return*); testes T-MG-02/T-PV-03 | **baixo** |
| **RK-03** | `down()` destrutivo apaga concessões humanas de outros grupos | 3 | 5 | 15 | **alto** | **R1** (`down()` no-op) + runbook §3.4 | **baixo** |
| **RK-04** | Concessão humana editada vira indistinguível da criada por migration, e uma "limpeza" a apaga | 3 | 4 | 12 | **alto** | **R1** elimina a limpeza; R4 exige `--dry-run` se um dia houver | **baixo** |
| **RK-05** | Deploy verde sem permissão (S3) | 3 | 4 | 12 | **alto** | **P3** `throw` + transação | **baixo** |
| **RK-06** | Migração falha no CI por base vazia e derruba a suíte | 5 | 5 | 25 | **alto** | **P2** `return` silencioso (teste T-PV-01) | **baixo** |
| **RK-07** | `unique` violation ao reconceder (`uq_group_module_permissions_group_module`) | 2 | 3 | 6 | médio | **R3** consulta sem escopo de soft delete | **baixo** |
| **RK-08** | Editar perfil durante a janela de reversão (módulo com `is_active = 0`) faz `saveGroupPermissions` **soft-deletar** a linha de concessão daquele grupo | 3 | 4 | 12 | **alto** (reclassificado em R1) | **L-1**: fotografia **A1** obrigatória antes de A2, proibição de editar perfis na janela e **restauração manual** a partir da fotografia — nenhum passo automatizado a faz | **médio** (operacional, não eliminável por código) |
| **RK-09** | `Log::` em migration é padrão novo e pode ser questionado em revisão | 3 | 1 | 3 | baixo | **DP-SC-07**; contadores limitados a 1 linha por migration | **baixo** |
| **RK-10** | Divergência entre P-3 e P-1/P-2 (papel de usuário "Administrador") mascara problema de gestor | 4 | 2 | 8 | médio | fora do escopo; **DP-SC-02** | **médio** (herdado) |
| **RK-11** | Frontend trava a tela com o mesmo `OR` de P-2 e impede o ato administrativo de conceder a um gestor não reconhecido por G-4R | 2 | 3 | 6 | médio | cenário 6 (§2.3) é fail-closed com `managers_skipped_foreign_template`; **DP-SC-04** | **médio** (aceito) |
| **RK-12** | `commercial` é desativado sem que M-A saiba, e os escopos-filho ficam inalcançáveis | 2 | 3 | 6 | médio | P4 loga; `EnsureModulePermission` nega — comportamento correto | **baixo** |
| **RK-13** *(nova em R1)* | **Colisão estrutural de slug**: o slug-filho existe apontando para outro `parent_id` (outro produto) e a migration segue verde, sobrescrevendo hierarquia alheia — com `cascadeOnDelete` no `parent_id` | 2 *(era **certeza** de seguir verde no desenho R0)* | 4 | 8 *(12 na R0)* | **alto** na R0 → médio agora | **P5b**: `throw` transacional com o `parent_id` encontrado; teste **T-PV-09** | **baixo** |
| **RK-14** *(nova em R1)* | **Reativação involuntária**: a reaplicação de M-A grava `is_active = true` em módulo desativado, e a reversão funcional (§3.4/A2) se desfaz **sem sinal** | 3 *(era o comportamento previsto no padrão do produto)* | 4 | 12 | **alto** | **R6** (linha existente nunca recebe `is_active`) + contador `modules_reactivated = 0` no log + testes **T-RB-05** e **T-PV-10** | **baixo** |
| **RK-15** *(nova em R1)* | **Erro de schema**: SQL de provisionamento/reversão citando coluna inexistente (`modules.deleted_at`) aborta o `migrate` em qualquer base | 5 *(no texto da R0)* | 3 | 15 | **alto** na R0 | **R1-05**: filtro removido; conferido contra `2026_04_22_160004` (sem soft delete) e `2026_04_23_210000`; teste **T-PV-11** | **baixo** |
| **RK-16** *(nova em R1)* | **Divergência de predicados**: P-1 trava o cenário 6 e G-4R não concede — hoje o desfecho coincide (falha fechada), mas alterar P-1 sem rever G-4R pode reabrir CA-3 | 2 | 3 | 6 | médio | **DP-SC-02** (`ManagerGroups` escopo único, rodada própria); §2.5 mantém o predicado **local a M-B** | **médio** (herdado) |

| **RK-17** *(nova em R3)* | **Caminho de instalação fora da suíte**: nenhum teste executa `migrate` real; o estado “catálogo inicial” só é fixado por fixture (`reduceToInitialCatalog`) e a prova do `migrate` do zero é **externa** (schemas descartáveis) | 3 *(era **certeza** de o defeito H2-P02/A1 escapar)* | 4 | 12 *(16 na R2: o defeito escapou de duas revisões)* | **alto** na R2 → médio agora | **T-PV-12…T-PV-15** + a medição de §4.6; fechar de vez é pendência **F2-08-P10** (teste que invoque a sequência real de `migrate`) | **médio** (mitigado, não eliminado) |

**[FATO]** Os riscos de severidade **alta** que existiam antes desta rodada eram cinco: **RK-02** (bloqueia CA-3 em base real), **RK-03** e **RK-04** (perda de dados), **RK-05** e **RK-06** (falha silenciosa ou explosiva). C-01, C-02 e C-03 atacam exatamente esses cinco. A revisão R1 acrescenta **quatro** riscos que a R0 não via — **RK-13** (colisão estrutural seguindo verde), **RK-14** (reativação involuntária), **RK-15** (coluna inexistente) e **RK-16** (divergência de predicados) — e **reclassifica RK-08** de médio para **alto**. Os três primeiros estão **fechados por desenho** (P5b, R6, R1-05) com residual baixo; restam como residuais declarados **RK-08** (operacional, mitigado por A1), **RK-10/RK-16** (herdados, DP-SC-02) e **RK-11** (aceito, DP-SC-04). A revisão **R3** acrescenta **RK-17** — o único risco que explica por que H2-P02/A1 atravessou R1 e R2: o caminho real de instalação nunca esteve sob teste, e a matriz de §4.5 era lida como contrato quando **nenhum** caso executava `migrate` do zero. Ele fica **médio** porque T-PV-12…T-PV-15 e a medição de §4.6 fecham o buraco conhecido, mas **não** eliminado: o teste que invoca a sequência real de `migrate` segue como pendência **F2-08-P10**.

---

## 6. Testes mínimos

**[RECOMENDAÇÃO]** Três arquivos novos + duas atualizações, todos em `backend/tests/Feature/`, cobrindo exatamente as decisões de §2, §3 e §4 — **31 casos** após a revisão R1 (**T-MG-01…12** = 12, **T-RB-01…06** = 6, **T-PV-01…11** = 11, **T-SC-08/09** = 2). Convenção observada no projeto: `RefreshDatabase`, banco dedicado, criação explícita de empresa/grupo, `assertDatabaseHas`/`assertDatabaseMissing`.

### 6.1 C-01 — identificação do gestor (`CommercialManagerIdentificationTest.php`)

| ID | Caso | Asserção central |
|---|---|---|
| **T-MG-01** | `Administrador` **com** template `admin` (cenário 1) | `assertDatabaseHas('group_module_permissions', ['group_id' => X, 'module_id' => costRulesId, 'can_view' => true])` |
| **T-MG-02** | `Administrador` **sem** template (cenário 5, `group_template_id = NULL`) | **recebe** — é a prova de que G-4R corrigiu o beco de G-3 |
| **T-MG-03** | `Administrador (Cópia)` com template `admin` (cenário 3) | `assertDatabaseMissing(...)` — cópia **não** é gestora |
| **T-MG-04** | `Vendedor` **com** template `admin` (grupo inventado) | `assertDatabaseMissing(...)` — **CA-5**: template sozinho não basta |
| **T-MG-05** | grupo com `deleted_at` preenchido | `assertDatabaseMissing(...)` |
| **T-MG-06** | grupo `Administrador` com template `financeiro` (cenário 6) | `assertDatabaseMissing(...)` + `Log::shouldReceive('warning')` → **falha fechada observável** |
| **T-MG-07** | gestor **sem** linha em `commercial` (P6) | `assertDatabaseMissing(...)` + contador `managers_skipped_no_parent = 1` |
| **T-MG-08** | duas execuções seguidas de M-B (S7) | `assertDatabaseCount('group_module_permissions', N)` — idempotência, sem `unique` violation |
| **T-MG-09** | concessão revogada antes de M-B (linha *trashed*) | permanece *trashed* (`deleted_at` não nulo) — **não ressuscita** (R3) |
| **T-MG-10** *(novo em R1 — R1-01)* | `Gestor` com template `admin` **renomeado** (cenário 4) | `assertDatabaseMissing(...)` — template + nome personalizado **não** é gestor; é o caso que a R0 concedia por engano (**DP-SC-03**) |
| **T-MG-11** *(novo em R1 — R1-01)* | `administrador` em **minúsculas**, sem template (cenário 9) | `assertDatabaseHas(...)` — paridade com o `mb_strtolower` de P-1/P-3; falha se a implementação usar `whereIn('name', [...])` |
| **T-MG-12** *(novo em R1 — R1-01)* | duas empresas, gestor só na empresa A (cenário 10) | `assertDatabaseMissing('group_module_permissions', ['company_id' => B, 'group_id' => gestorA])` — nenhuma linha cruzando empresas |

### 6.2 C-02 — política de rollback (`CommercialRollbackPolicyTest.php`)

| ID | Caso | Asserção central |
|---|---|---|
| **T-RB-01** | `down()` de M-A | módulos `commercial.configurations`/`cost_rules` **continuam existindo**; `group_module_permissions` inalterado |
| **T-RB-02** | `down()` de M-B | `assertDatabaseCount('group_module_permissions', N)` **igual** ao de antes; `group_template_permissions` inalterado |
| **T-RB-03** | `down()` + `up()` (ciclo **B1→B2** de §3.4) | concessão do gestor recriada; concessões de outros grupos preservadas |
| **T-RB-04** | concessão de outro grupo editada por `saveGroupPermissions` e depois `down()`/`up()` | `created_by` e flags do outro grupo **intactos** — prova de que `up()` só toca gestores |
| **T-RB-05** *(novo em R1 — R1-02)* | `is_active = 0` nos dois módulos (A2) + `migrate:rollback --step=1` + `migrate` (B1→B2) | `assertDatabaseHas('modules', ['slug' => 'commercial.cost_rules', 'is_active' => false])` — **preservação obrigatória**; é o teste que a R0 não tinha |
| **T-RB-06** *(novo em R1 — R1-02)* | módulos desativados **e** concessão revogada (*trashed*) + B1→B2 | `is_active` continua `false` **e** a linha continua *trashed*: reversão funcional e revogação humana sobrevivem ao ciclo |

### 6.3 C-03 — provisionamento (`CommercialProvisioningTest.php`)

| ID | Caso | Asserção central |
|---|---|---|
| **T-PV-01** | S0 — base sem módulos (estado natural do `RefreshDatabase`) | as migrations **passam** e `modules` continua vazio; nenhum `Log` emitido |
| **T-PV-02** | S1 — catálogo completo (`CoreModuleSeeder`) + template + gestor | 2 escopos criados, camada 2 com 2 linhas, camada 3 com as linhas do gestor |
| **T-PV-03** | S2 — catálogo + gestor **sem** template | camada 2 com 0 linhas **e** camada 3 ainda executada (R7: sem *early-return*); concessão feita por **G-4R** |
| **T-PV-04** | S3 — catálogo **provisionado** sem `commercial` (**com** testemunha de provisionamento) | `expectException(RuntimeException::class)` **e** `assertDatabaseMissing('modules', ['slug' => 'commercial.cost_rules'])` — **atomicidade** |
| **T-PV-05** | S4 — `commercial` com `level = 3` | não lança; `Log::warning` emitido |
| **T-PV-06** | S5/S6 — sem gestor | 0 concessões; `Log::warning` com `managers_total = 0` |
| **T-PV-07** | S7 — reexecução | `created = 0`, `granted = 0`; nenhuma linha duplicada |
| **T-PV-08** | ordem dos `up()` | rodar M-B **antes** de M-A não cria concessão órfã (nenhum `module_id` inválido) |
| **T-PV-09** *(novo em R1 — R1-03)* | S8 — slug `commercial.cost_rules` já existe com `parent_id` de **outro** módulo | `expectException(RuntimeException::class)` **e** `assertDatabaseHas('modules', ['slug' => 'commercial.cost_rules', 'parent_id' => <original>])` — nada foi reescrito; é o teste que separa P5a de P5b |
| **T-PV-10** *(novo em R1 — R1-02)* | S9 — os dois módulos com `is_active = 0` e `migrate` de novo | `is_active` continua `0` nos dois; `modules_reactivated = 0` no log (R6) |
| **T-PV-11** *(novo em R1 — R1-05)* | S4 — nenhum SQL da migration referencia `deleted_at` de `modules` | o teste roda `up()` em base íntegra e **passa**; um filtro `whereNull('deleted_at')` em `modules` produziria `QueryException` (`Unknown column`), então o caso congela o schema |
| **T-PV-12** *(novo em R3 — H2-P02/A1)* | S11 — catálogo **inicial**: só a árvore `productive` (7 linhas), **sem** testemunhas, **sem** gestor | raiz `commercial` criada **canônica** (`level 2`, `parent_id NULL`, `name "Comercial"`, `icon commercial`, `order 2`, `route NULL`, ativa), 2 escopos pendurados nela, `modules = 7 + 3`, `info` de M-A com `modules_created = 2`/`parent_module_created = 1`, `warning` `parent_module_bootstrapped`, M-B com `template_rows = 2` e `managers_granted = 0` (o fixture **preserva** o template `admin` para exercitar a camada 2; na instalação real sem seeder o mesmo caminho mede `template_rows = 0` — §4.6) |
| **T-PV-13** *(novo em R3 — H2-P02/A1)* | S11 **reaplicado** | segunda execução: `parent_module_created = 0`, nenhuma raiz duplicada, nenhum escopo duplicado, contagem de `modules` inalterada — o bootstrap é idempotente como o resto de M-A |
| **T-PV-14** *(novo em R3 — H2-P02/A1)* | S11 **+** M-C, com gestor presente | `commercial.pricing_policies` criado sob a raiz do bootstrap, camada 2 e camada 3 concedidas ao gestor, **e** reaplicação sem duplicar escopo nem concessão |
| **T-PV-15** *(novo em R3 — H2-P02/A1)* | S12 — M-B e M-C executadas **sem** a raiz | `RuntimeException` nas duas, com `M-A` citada na mensagem; contagem de `modules` inalterada, nenhum escopo criado, nenhuma concessão |

### 6.4 Catálogo e regressão existente

| ID | Arquivo | Ajuste |
|---|---|---|
| **T-SC-08** | `backend/tests/Feature/BusinessDomainLegacyRemovalTest.php` | a lista de **`:59-84`** passa de **22** para **24** slugs (`commercial.configurations`, `commercial.cost_rules`) — a contagem em `:135-143` (`assertSame`) precisa acompanhar; o teste **deve** falhar antes e passar depois, é o que congela o catálogo. *(Faixa corrigida em R1: a R0 citava `:59-80`, que não cobre os 22 itens verificados.)* |
| **T-SC-09** | `backend/tests/Feature/PermissionsModuleTest.php` | acrescentar um caso de matriz com os 2 escopos novos (visibilidade na matriz de Perfis) |

**[FATO]** T-PV-01 é o teste mais importante do pacote e o mais barato: ele **já existia de fato** — toda a suíte roda com `modules` vazia em algum momento e passaria a falhar se M-A/M-B lançassem exceção nesse estado. A asserção explícita serve para transformar acidente em contrato.

**[FATO — R3] O que T-PV-01 **não** provou (e por isso H2-P02 escapou):** os testes chamam `up()` **diretamente** sobre uma base que eles mesmos preparam — nenhum deles executava a **sequência real** de `migrate` sobre banco vazio, onde a árvore `productive` já existe e o seeder ainda não rodou. `modules` vazia não é o estado inicial de um `migrate` real; é o estado de um teste com `up()` isolado. **T-PV-12…T-PV-15** fecham essa lacuna fixando o **catálogo inicial** como fixture (7 linhas, sem testemunhas) e a falha alta de M-B/M-C sem a raiz.

**[RECOMENDAÇÃO]** Executar as migrations nas features carregando a classe anônima diretamente (`$migration = require database_path('migrations-core/<arquivo>.php'); $migration->up();`), prática compatível com `RefreshDatabase` e que não exige `Artisan::call('migrate')` dentro do teste. Registrar isso no MR, porque é o ponto onde os testes novos se diferenciam do restante da suíte.

**[RECOMENDAÇÃO]** Nenhum desses testes depende do frontend: os três predicados de UI (P-2) permanecem sem cobertura automatizada (não há runner de teste de frontend no produto — pendência herdada, registrada em **F3-R02** de `GRAF-BASE-04.R13-F3-relatorio.md`).

### 6.5 Rastreabilidade R1 → testes (o que cada correção congela)

| Correção | Cenário / estado | Testes que **falham** se a correção for revertida |
|---|---|---|
| **R1-01** (G-4R) | cenários 3, 4, 9 e 10 (§2.3) | T-MG-03, **T-MG-10**, **T-MG-11**, **T-MG-12** |
| **R1-02** (R6/R7) | S9 e ciclo B1→B2 (§4.5, §3.4) | **T-RB-05**, **T-RB-06**, **T-PV-10**; T-PV-03 para R7 |
| **R1-03** (P5a/P5b) | S8 (§4.5) | **T-PV-09** |
| **R1-04** (governança) | §7, §10 | não é testável por código — verificação é documental (§10.4) |
| **R1-05** (schema) | S4/S8 | **T-PV-11** (e T-PV-05, que roda em S4) |

**[FATO]** As correções da R1 e da R3 têm teste **implementado**; as demais linhas de §6 seguem como **proposta** de contrato a transportar para `CommercialProvisioningTest`. O critério de aceite de F3 inclui o **controle negativo**: reverter cada correção no código de M-A/M-B **precisa** derrubar o teste correspondente. Um teste que continua verde sem a correção não congela nada.

### 6.6 Rastreabilidade R3 → testes (controles negativos executados)

**Estado:** **implementado e verde** — `backend/tests/Feature/CommercialProvisioningTest.php` com **15 testes / 194 asserções** (2026-11-16), base em `DatabaseTransactions` + `forgetProvisionedScopes()`.

| Correção | Testes que a congelam | Controle negativo executado |
|---|---|---|
| **R3-01** (P3a — bootstrap da raiz) | **T-PV-12**, **T-PV-13**, **T-PV-14** | **NC-A** — M-A revertida ao texto anterior (`throw` sempre que falta `commercial`): os **três** falham com a mensagem antiga (`… não está vazio, mas não contém "commercial"`); 5 testes, **3 erros** |
| **R3-01** (P3 — falhar **com** testemunha) | **T-PV-04** | **NC-B** — lista de testemunhas neutralizada: T-PV-04 falha em *P3: catálogo inconsistente deve falhar alto* (`null` em vez de `RuntimeException`); 3 testes, **1 falha** |
| **R3-02** (P3b — M-B/M-C *fail-closed*) | **T-PV-15** | **NC-C** — `return` silencioso restaurado em M-B: T-PV-15 falha em *M-B sem a raiz deve falhar alto* (`null` em vez de `RuntimeException`); 3 testes, **1 falha** |

**[FATO]** Depois de cada controle negativo as três migrations foram **restauradas dos backups** (`/private/tmp/fix01-backup/`) e conferidas por `cmp`/`shasum`; a seleção focada voltou a **15/194** antes de seguir. Sem esse passo, o controle negativo viraria alteração de produto não declarada no relatório.

**[FATO]** Os testes **não** exercitam `Artisan::call('migrate')`: chamam `up()` sobre fixtures que reproduzem os três catálogos de §4.6. A prova de que o `migrate` **real** do zero voltou a funcionar é **externa** à suíte (schemas descartáveis, §4.6) — separação deliberada, porque `migrate` dentro de teste com `DatabaseTransactions` não é confiável no produto.

---

## 7. Decisões pendentes do Gerente

**[FATO — corrigido em R1]** A R0 afirmava, na mesma seção, que "nenhuma delas bloqueia o início de F3" e que "todas precisam estar decididas antes do merge" — as duas coisas não podem ser verdadeiras ao mesmo tempo, e o efeito prático era tratar F3 como autorizada. A classificação abaixo **substitui** aquela formulação e é a que vale:

- **Classe A — obrigatória antes de implementar**: sem ela o código de M-A/M-B não pode ser escrito, porque muda **o que é gravado**, **quem recebe** ou **se há log/falha**. Implementar antes da decisão = implementar duas vezes;
- **Classe B — obrigatória antes de homologar/integrar**: o código pode ser escrito com a recomendação, mas o merge **não** fecha sem a confirmação;
- **Classe C — fora do escopo desta entrega**: registrada para rodada futura; não bloqueia F3 nem o merge.

**Resumo:** **3** decisões de classe A (**DP-SC-01**, **DP-SC-05**, **DP-SC-07**), **3** de classe B (**DP-SC-03**, **DP-SC-04**, **DP-SC-06**) e **1** de classe C (**DP-SC-02**).

| ID | Classe | Decisão | Opções | Recomendação | Se não decidir |
|---|---|---|---|---|---|
| **DP-SC-01** | **A** | Adotar **G-4R** como predicado de gestor de B-1 (número protegido **obrigatório**; template `admin` **ou** nulo) | (a) manter G-3 do F2-07; (b) **G-4R**; (c) G-2 (só nome); (d) G-4 da R0 | **(b)** — é a única que fecha RK-02 sem abrir RK-01 e é a única **internamente consistente** com os cenários 3 e 4 | F3 implementa G-3 e base sem template fica sem concessão (CA-3 não cumprido); ou reimplementa G-4 e concede a cópias/renomeados (CA-5 violado) |
| **DP-SC-05** | **A** | Filtrar gestor por `groups.is_active` na concessão | (a) não filtrar; (b) filtrar | **(a)** — P-1/P-2 não filtram | gestor reativado depois do deploy ficaria sem a linha; decidir depois = mudar o `SELECT` de M-B |
| **DP-SC-07** | **A** | Aceitar `Log::` dentro de migration (padrão novo no diretório) e o formato dos contadores de §4.4 | (a) sim, 1 linha `info` por migration, com `modules_reactivated` e `managers_skipped_foreign_template`; (b) não, silêncio total | **(a)** — sem log, C-03 e a falha fechada do cenário 6 ficam **inobserváveis** | C-03 não verificável em produção e o cenário 6 fica invisível ao suporte |
| **DP-SC-03** | **B** | Template `admin` renomeado (cenário 4): o grupo deixa de ser reconhecido como gestor por G-4R | (a) aceitar (intervenção autorizada pela API de permissões); (b) incluir por `group_template_id` **sem** nome | **(a)** — (b) reabre RK-01 · **aprovada** (`GRAF-COM-B1-F3-03`) | *(corrigido em R2 — R2-02)* o grupo fica **travado na UI** (P-2) **e** sem concessão automática ⇒ mesma classe do cenário 6: suporte precisa de procedimento escrito (runbook **§3.3** — grupo travado — e **§7.5**) e a concessão é **ato autorizado via API**, não rotina |
| **DP-SC-04** | **B** | Gestor travado **e** sem concessão (cenário 6: nome protegido com template ≠ `admin`; o cenário 4 é o mesmo efeito, por template `admin` renomeado) | (a) falha fechada + contador; (b) conceder mesmo assim; (c) tratar no `ManagerGroups` futuro | **(a)** · **aprovada** (`GRAF-COM-B1-F3-03`) | suporte terá de intervir manualmente em base anômala, e a intervenção passou a estar escrita no runbook — diagnóstico **§3**, ação **§3.4** e caminho travado **§7.5** (`GRAF-COM-B1-F3-SC-runbook-operacional.md`) |
| **DP-SC-06** | **B** | Comando auditado de remoção (R4) entra em F3? | (a) sim; (b) só se houver pedido de remoção real | **(b)** · **aprovada** (`GRAF-COM-B1-F3-03`) | necessidade futura exigirá rodada nova — risco de alguém improvisar `DELETE`; o runbook §8 registra que `rollback` **não** é o caminho de reversão |
| **DP-SC-02** | **C** | Unificar os quatro predicados (P-1/P-2/P-3/P-4) num `Permissions\Support\ManagerGroups` | (a) agora, em B-1; (b) rodada própria; (c) nunca | **(b)** — B-1 não pode pagar três caminhos de produto (§2.5) | divergência herdada permanece (RK-10/RK-16), sem efeito novo em B-1 |

**[FATO — corrigido em R1]** As decisões de **classe A** (DP-SC-01, DP-SC-05, DP-SC-07) são as **únicas** que alteram o conteúdo das migrations; DP-SC-03/04/06 são de política e registro; DP-SC-02 é escopo futuro. A afirmação da R0 de que "DP-SC-01 é a única de consequência funcional imediata" estava **incompleta**: DP-SC-05 e DP-SC-07 também mudam o SQL/observabilidade de M-B.

**[FATO — R2] Estado das decisões após `GRAF-COM-B1-F3-02`/`F3-03`:** as **seis** decisões de classe A e B estão **aprovadas** — classe A (DP-SC-01/05/07) registrada em `GRAF-COM-B1-F3-02` §2.1; classe B com **DP-SC-03 (a)**, **DP-SC-04 (a)** e **DP-SC-06 (b)** aprovadas na mesma rodada e o procedimento de intervenção escrito no **runbook §3** (`GRAF-COM-B1-F3-SC-runbook-operacional.md`; grupo travado: **§7.5**). Permanece **não decidida** apenas **DP-SC-02** (classe **C** — `ManagerGroups` unificado), que não bloqueia F3 nem o merge. A coluna "Se não decidir" acima fica preservada como registro do que **não** decidir custaria.

**[FATO — R3] Pendências abertas ao fim da R3 (nenhuma é decisão nova do Gerente):**

| ID | Pendência | Efeito | Onde |
|---|---|---|---|
| **F2-08-P08** *(herdada da R2)* | o único teste do guard de perfil (`PermissionsModuleTest.php:439-458`) exercita os dois ramos do `OR` ao mesmo tempo (grupo `Admin` **e** template `admin`) | sem teste isolado, a semântica "somente template" e "somente nome" não está congelada | §1.2 |
| **F2-08-P09** *(nova na R3 — R3-04)* | **D-3** continua aberto: base **já migrada** com `modules` **vazio** cai em **P2** (`return` silencioso) e termina sem os escopos comerciais | é o único caminho em que o deploy fica verde com o escopo obrigatório ausente; fechar exige decidir se `modules` vazia em base migrada é "instalação nova" (criar catálogo) ou "base sabotada" (falhar) — **decisão de contrato**, não de engenharia | §4.6, §0.7/R3-04 |
| **F2-08-P10** *(nova na R3 — RK-17)* | nenhum teste da suíte executa a **sequência real** de `migrate`; o catálogo inicial é reproduzido por fixture e a prova do `migrate` do zero é **externa** (schemas descartáveis de §4.6) | o caminho que quebrou H2-P02/A1 continua coberto por **fixture**, não pelo `Artisan::call('migrate')`; se um dia divergirem, o teste não vê | §4.6, §5/RK-17, §6.4 |

---

## 8. Arquivos alterados

**R0, R1 e R2: nenhum arquivo de código.** A **R3** (FIX-01 / H2-P02/A1) é a primeira revisão que toca código: **3 migrations** e **1 arquivo de teste**, além deste relatório (que é sempre o **mesmo** arquivo, revisado — nunca duplicado).

| Caminho | Ação | Natureza |
|---|---|---|
| `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` | **criado em R0** (2026-11-04 16:54) | documentação (este relatório) |
| `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` | **revisado em R1** (2026-11-04 17:10) | correção dos defeitos **R1-01…R1-05** (§0.5) — mesmas seções, conteúdo corrigido; nenhuma seção removida |
| `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` | **revisado em R2** (2026-11-05) | alinhamento documental a `GRAF-COM-B1-F3-03`: correção **R2-01/R2-02** em §1.2, §2.3 (cenário 4) e §7 (DP-SC-03), precisões **R2-03/R2-04** e novo **§0.6**. **Nenhuma** decisão de contrato alterada (G-4R/DP-SC-01, R1–R8, P2–P7, T-* intactos) |
| `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` | **revisado em R3** (2026-11-16) | defeito de **execução** H2-P02/A1: **§0.7** (R3-01…R3-04), **§1.3** corrigida (a premissa falsa que originou o defeito), **§4.2** (P3/P3a), **§4.3**, **§4.4** (`parent_module_created`), **§4.5** (S0/S3/S11/S12), **§4.6** e **§6.6** (novos), **§6.3** (T-PV-12…T-PV-15), **§5** (RK-17), **§7** (F2-08-P09/P10), **§8–§10** |
| `backend/database/migrations-core/2026_11_04_120000_provision_commercial_cost_scopes_navigation.php` | **alterado em R3** | **P3a**: bootstrap da raiz `commercial` quando o catálogo é **inicial** (sem testemunhas), dentro da transação, com contador `parent_module_created` e anomalia `parent_module_bootstrapped`; **P3** mantida para catálogo **provisionado** sem a raiz. `down()` **intocado** (inerte) |
| `backend/database/migrations-core/2026_11_04_120100_provision_commercial_cost_rules_permissions.php` | **alterado em R3** | raiz ausente deixou de ser `warning` + `return` e passou a `RuntimeException` **dentro** da transação (*fail-closed*) |
| `backend/database/migrations-core/2026_11_11_120100_provision_commercial_pricing_policies_permission.php` | **alterado em R3** | mesmo *fail-closed* de M-B. **Arquivo não rastreado no Git** (`??`) — não será adicionado ao commit desta rodada |
| `backend/tests/Feature/CommercialProvisioningTest.php` | **alterado em R3** | **T-PV-12…T-PV-15** (4 casos novos, §6.3/§6.6) + constantes `INITIAL_CATALOG_SIZE`/`PROVISIONING_WITNESSES` e o fixture do catálogo inicial; T-PV-04 ajustado para o estado S3 **com** testemunha |
| `docs/reports/GRAF-COM-B1-F3-SC-runbook-operacional.md` | **criado em F3-SC** (2026-11-05) | runbook operacional citado como procedimento único de intervenção (§3) — documento **novo**, não altera este relatório |

Verificações de escopo (a coluna separa o que valia até a R2 do que a R3 mudou):

| Verificação | R0–R2 | R3 |
|---|---|---|
| arquivos em `backend/` alterados | **0** | **4** (3 migrations + 1 teste) |
| arquivos em `frontend/` alterados | **0** | **0** |
| migrations criadas | **0** | **0** (três **alteradas**; nenhuma nova) |
| migrations com `down()` alterado | **0** | **0** — o `down()` inerte das três segue idêntico |
| seeders criados/alterados | **0** | **0** |
| testes criados | **0** | **0** (4 casos **acrescentados** a um arquivo existente) |
| dependências (`composer.json`/`package.json`) | **0** | **0** |
| `migrate` executado | **0** | **0** no banco de **desenvolvimento**; **sim** em **2 schemas descartáveis** do MySQL **de testes** (`gpros_fix01_defect`, `gpros_fix01_probe`), criados e removidos na rodada |
| `gpros:provision-core` executado | **0** | **1×**, só no schema descartável `gpros_fix01_probe` |
| escrita no MySQL de **desenvolvimento** (`INSERT`/`UPDATE`/`DELETE`/`DDL`) | **0** | **0** |
| suíte executada | **0** | **sim** — seleção focada **15/194** e suíte oficial `infrastructure/tests/run-suites.sh suites` |

---

## 9. Estado do Git

**[FATO]** Snapshot **remedido ao final da R3** (2026-11-16), com comandos **somente leitura**. A tabela da R1 é **preservada** logo abaixo como histórico — os números mudaram porque o repositório recebeu commits entre as duas revisões:

| Verificação | Comando | R1 (2026-11-04) | **R3 (2026-11-16)** |
|---|---|---|---|
| branch | `git rev-parse --abbrev-ref HEAD` | `main` | `main` |
| último commit | `git log -1` | `be65f6c` · 2026-11-04 11:13:24 · *feat(technical-sheets): consolida R13 e nucleo L3 de custos* | `20e2c6b` · 2026-11-11 07:50:11 · *docs(commercial): consolidate cost rule HTTP and fixes evidence (C2)* |
| arquivos modificados (`M`) | `git status --short \| grep -c '^ M'` | **14** | **29** |
| arquivos não rastreados (`??`) | `git status --short \| grep -c '^??'` | **177** | **208** |
| arquivos em *stage* | `git status --short \| grep -c '^[MADRC]'` | **0** | **0** — nada preparado para commit |
| este relatório | `git status --short <arquivo>` | `??` (criado na R1) | ` M` (já rastreado desde `20e2c6b`) |
| `mtime` deste relatório | `stat -f '%Sm'` | `2026-11-04T17:10` | fim da R3 |

**[FATO] As 4 entradas `M` da R3** são as que esta rodada produziu (`git diff --numstat`, medido): `2026_11_04_120000_…cost_scopes_navigation.php` (**+133/−15**), `2026_11_04_120100_…cost_rules_permissions.php` (**+13/−4**), `CommercialProvisioningTest.php` (**+375/−0**) e este relatório. Há ainda uma **quinta** alteração — `2026_11_11_120100_provision_commercial_pricing_policies_permission.php` (**M-C**) — em arquivo **não rastreado** (`??`): ela **não** aparece em `git diff`, está declarada em §8 e **não** deve ser adicionada ao commit desta rodada.

**[FATO]** Os outros **25 `M`** continuam **herdados** de entregas anteriores (os 14 da R1 mais 11 que o intervalo absorveu), não tocados aqui — o `mtime` de cada um é anterior ao início desta rodada. Nenhum arquivo de `frontend/`, `backend/app`, `AGENTS.md`, `composer.json` ou `package.json` foi aberto para escrita.

| Operação proibida nesta rodada | Executada? |
|---|---|
| `git add` | **não** |
| `git commit` | **não** |
| `git push` | **não** |
| `git checkout`/`restore`/`stash` | **não** (as migrations foram restauradas por cópia de `/private/tmp/fix01-backup/`, fora do Git) |
| deploy / build | **não** |

**[FATO]** O working tree já estava sujo **antes** desta rodada — pendência herdada **F1-R04** (`GRAF-COM-B1-F1-relatorio.md`): eram 24 `M` + 164 `??` na F1, 14 `M` + 177 `??` na R1, 29 `M` + 208 `??` hoje. Quando o merge de B-1 acontecer, o comando deve ser **seletivo** (`git add` por caminho), nunca `git add -A`, sob pena de arrastar as entregas não commitadas de R13/B0 **e** os cinco arquivos de política de preço que continuam fora do controle de versão.

---

## 10. Veredito

### 10.1 Situação das três condições

| Condição | Situação | Fecha com | Depende de |
|---|---|---|---|
| **C-01** identificação do gestor | **RESOLVIDA (R1)** — predicado **G-4R** definido (nome protegido **obrigatório**, template `admin` ou nulo), **10** cenários decididos (§2.3), alternativas G-1…G-6 descartadas com justificativa | DP-SC-01 (**classe A**) | — |
| **C-02** segurança de rollback M-A/M-B | **RESOLVIDA (R1)** — `down()` não destrutivo + reversão em duas operações independentes (§3.4/A e B) + **8** regras vinculantes (**R1–R8**) + preservação obrigatória de `is_active` e de concessão revogada (T-RB-05/T-RB-06) | nada | — |
| **C-03** tratamento de falha de provisionamento | **RESOLVIDA (R1) e CORRIGIDA NA EXECUÇÃO (R3)** — 8 pré-condições classificadas (A/B/C/C'), matriz **S0–S12**, falham **P3** (catálogo provisionado sem a raiz), **P3a** cria a raiz em catálogo **inicial** e **P5b** (colisão estrutural), todos dentro de transação; M-B/M-C *fail-closed* desde a R3 | DP-SC-07 (**classe A**: log/contadores) — aprovada | — |

### 10.2 O que a análise mudou em relação ao F2-07

1. **[FATO]** O predicado **G-3** proposto no F2-07 §4.5 **não fecha CA-3**: em base instalada apenas por `migrate` (sem templates — o caminho de produção) o gestor real fica travado pela UI **e** sem concessão. Substituído por **G-4** na R0 e por **G-4R** na R1 (o `OR` do template sem exigir nome concedia a cópias e a grupos renomeados).
2. **[FATO]** O `down()` destrutivo aceito no F2-07 §4.4 **não** se sustenta: `created_by` é sobrescrito a cada `saveGroupPermissions` e o módulo de permissões não audita, logo não há como isolar o que a migration criou. Substituído por `down()` inerte + desativação operacional.
3. **[FATO]** O silêncio de M-A quando `commercial` está ausente precisa ser **condicional**: obrigatório em base virgem (senão o CI cai), proibido em catálogo parcial. Introduzido `throw` transacional (P3) — e, na R3, a **terceira** leitura que faltava: catálogo **inicial** (sem testemunhas) **cria** a raiz (**P3a**, §4.6).
4. **[FATO]** O limite apontado como bloqueio na análise preliminar — "o seeder reativa o módulo desativado" — **não procede** para os dois escopos novos, que vêm de migration. **Corrigido em R1:** ele **procede** para a **reaplicação de M-A**, se `up()` copiar o padrão `updateOrCreate(..., ['is_active' => true])` do produto (`CoreModuleSeeder.php:217-234`) — daí a regra **R6** e o contador `modules_reactivated`.
5. **[FATO — R1]** O predicado da R0 (**G-4**) não era o que a §2.3 decidia: `OR group_template_id = <admin>` concedia a **qualquer** grupo vinculado ao template, incluindo `duplicateGroup` (cópia com `(Cópia)` no nome, `PermissionService.php:98`) e template renomeado — exatamente os cenários 3 e 4, que dizem "não recebe". Substituído por **G-4R**, que exige o nome protegido como **condição necessária**.
6. **[FATO — R1]** O procedimento de reversão da R0 não provava **preservação**: nem `is_active = false` (§3.4/A2) nem concessão revogada sobreviviam de forma demonstrada à reaplicação. Pior: a R0 tratava "rollback" e "reversão funcional" como um só passo, quando o `down()` é **inerte** por decisão. Separados em **(A)** reversão funcional e **(B)** rollback de migration, com `migrate:fresh`/`refresh` proibidos (§3.4).
7. **[FATO — R1]** P5 da R0 seguia com `Log::warning` numa **colisão estrutural** de slug (`modules.slug` é unique **global**, `2026_04_22_160004:18`; `parent_id` é `cascadeOnDelete`, `2026_04_23_210000:19-22`), o que podia sobrescrever hierarquia de **outro produto** com a migration registrada como bem-sucedida. Dividida em **P5a** (não estrutural) e **P5b** (`throw` transacional, T-PV-09).
8. **[FATO — R1]** A R0 filtrava `modules` por `deleted_at`, coluna que **não existe** na tabela — SQL não executável. Removido (**R1-05**).
9. **[FATO — R3]** O contrato de C-03 estava **correto no texto e errado no pressuposto**: P2/P3 foram escritos supondo que `modules` só tem conteúdo depois do `CoreModuleSeeder`, e a árvore `productive` (7 linhas) é criada **por migrations anteriores**. Consequência medida: `php artisan migrate` em banco vazio **abortava sempre** em M-A — nenhum ambiente novo (CI, cliente novo, restauração) saía do zero. Corrigido por **testemunhas de provisionamento** (P3a × P3) e *fail-closed* em M-B/M-C (**R3-01/R3-02**), com 4 testes novos (**R3-03**) e o limite residual registrado (**R3-04/F2-08-P09**). É a diferença entre contrato **verificado** e contrato **executado**.

### 10.3 Requisito de aceitação para F3

**[RECOMENDAÇÃO]** As **3** decisões de **classe A** (§7) — **DP-SC-01** (G-4R), **DP-SC-05** (filtro de `is_active`) e **DP-SC-07** (`Log::`/contadores) — eram a condição de partida de F3 e estão **aprovadas** desde `GRAF-COM-B1-F3-02` (as **3** de classe B, DP-SC-03/04/06, desde `F3-03`; a de classe C, DP-SC-02, não bloqueia). Com a implementação feita, os critérios abaixo passam a ser o **aceite objetivo** do que existe. Critérios de aceite objetivos:

1. `down()` de M-A e M-B sem `delete()` e sem escrever `is_active`/`deleted_at` (verificável por inspeção e por T-RB-01/T-RB-02/**05**/**06**);
2. `up()` idempotente, consultando por `DB::table` **sem** filtro de soft delete em `modules` (**R1-05**) e **sem** gravar `is_active` em linha existente (**R6**), com `modules_reactivated = 0` (T-MG-08, T-MG-09, T-PV-07, **T-PV-10**, **T-PV-11**);
3. `throw` **dentro** de `DB::transaction` em catálogo **provisionado** sem a raiz (**P3**) — reconhecido pelas testemunhas `dashboard`/`adm`/`cpanel` — e em colisão estrutural de slug (**P5b**), provado por atomicidade (T-PV-04, **T-PV-09**); **raiz criada** (não silêncio, não falha) em catálogo **inicial** (**P3a**, T-PV-12…T-PV-14), com `migrate` do zero concluindo;
4. `return` silencioso **apenas** com `modules` realmente vazia (T-PV-01), *fail-closed* — nunca `warning` + `return` — em M-B/M-C sem a raiz (**R3-02**, T-PV-15), e ausência de *early-return* de M-B por falta de template (**R7**, T-PV-03);
5. predicado **G-4R** literal (`LOWER(name)` protegido **E** (`group_template_id` do template `admin` **OU** nulo)), sem filtro de `is_active`, com `deleted_at IS NULL` em `groups` (T-MG-01…T-MG-06, **T-MG-10…T-MG-12**);
6. contadores de log do §4.4 completos, incluindo `managers_skipped_foreign_template` e `modules_reactivated` (DP-SC-07);
7. `BusinessDomainLegacyRemovalTest` atualizado para **24** slugs na faixa `:59-84` e na contagem `:135-143` (T-SC-08);
8. suíte oficial verde (`infrastructure/tests/run-suites.sh suites`) no estado final — **medido na R3**: unit **36/474**, feature **438/7.913**, full **474/8.387**, `steps_failed=0 suite_exit=0`;
9. **controle negativo**: reverter cada correção **derrubando** o teste correspondente — os três da R3 estão **executados e registrados** (§6.6, NC-A/NC-B/NC-C); os de §6.5 seguem como critério para as correções da R1;
10. *(novo na R3)* `php artisan migrate` **conclui em banco vazio**, criando a raiz `commercial` (P3a) — provado em schema descartável e congelado por T-PV-12…T-PV-14 (§4.6).

### 10.4 Veredito final

> **H2-P02/A1 CORRIGIDO (R3) · CONTRATO PRESERVADO · HOMOLOGAÇÃO PENDENTE.**
>
> A revisão **R3** corrige o defeito de **execução** que a R1 e a R2 não podiam ver: em **banco vazio**, `php artisan migrate` **abortava** na M-A, porque P3 supunha que qualquer catálogo sem `commercial` era inconsistente — e o `migrate` do zero deixa a árvore `productive` (7 linhas) em `modules` **antes** de M-A, sem o seeder. Correção: **testemunhas de provisionamento** (`dashboard`/`adm`/`cpanel`) separam **catálogo inicial** (P3a — M-A cria a raiz canônica, `parent_module_created = 1`, anomalia `parent_module_bootstrapped`) de **catálogo provisionado sem a raiz** (P3 — `RuntimeException`); M-B/M-C deixam de registrar `warning` + `return` e passam a falhar **alto** dentro da transação (R3-02). Nenhum contrato foi reaberto: **G-4R/DP-SC-01**, **R1–R8**, **P1–P2/P4–P7**, o `down()` inerte e todas as decisões de classe A/B/C permanecem como aprovados.
>
> **Prova:** defeito e correção medidos em dois schemas descartáveis do MySQL **de testes** (§4.6); **T-PV-12…T-PV-15** novos (`CommercialProvisioningTest` **15 testes / 194 asserções**); **3 controles negativos** executados com restauração conferida (§6.6); suíte oficial **474/8.387** verde.
>
> **O que continua aberto:** **F2-08-P09** (D-3 — base já migrada com `modules` vazio segue sem os escopos, por P2), **F2-08-P10** (a prova do `migrate` do zero é **externa** à suíte), **F2-08-P08** (teste do guard sem isolar os ramos do `OR`) e o veredito de **contrato** da R2 (B-1 **recomendada** e **não homologada** até o aceite do Gerente).
>
> **Escopo executado:** 3 migrations + 1 arquivo de teste + este relatório; **nenhuma** migration no banco `dev`/homologação/produção, **nenhuma** escrita fora dos schemas descartáveis, **nenhum** commit/push/deploy, **nenhum** arquivo de `frontend/`. M-C segue **não rastreada** no Git e não entra no commit desta rodada.

**[RECOMENDAÇÃO]** Conforme a §7 da SPEC, a execução **para aqui**: o FIX-01 está entregue e o que falta é **homologação** (aceite dos critérios de §10.3 e da pendência F2-08-P09). Não iniciar F3, F4 nem F2-D06 sem aprovação explícita do Gerente.

---

## Anexo A — Rastreabilidade das evidências

| Afirmação | Evidência |
|---|---|
| P-1 | `backend/app/Modules/Permissions/Services/PermissionService.php:355-362` |
| P-2 | `frontend/app/(main)/perfis/[id]/page.tsx:55`, `:146`, `:164-204` |
| P-3 | `backend/app/Modules/Auth/Controllers/UserController.php:209-216` |
| P-4 | `backend/app/Modules/Cpanel/Controllers/CompanyController.php:203-215` |
| P-5 (proposta do F2-07) | `docs/reports/GRAF-COM-B1-F2-07-autorizacao-comercial.md:392-397` |
| clone cria o grupo com o nome do template | `PermissionService.php:285-296`; `GroupTemplateRequest.php:19-20`, `:43-50` |
| nenhuma migration cria templates | busca em `backend/database/migrations-core/` → 0 inserts em `group_templates` |
| nenhuma migration cria `commercial` *(até a R2)* | busca por `'slug' => 'commercial'` → **0** antes da R3; inserts em `modules` só em `productive.*` e `commercial.catalog` (este último **sai em silêncio** sem o pai, `2026_10_20_140400:33-35`). **Desde a R3** M-A cria a raiz **apenas** em catálogo inicial (P3a) |
| testemunhas de provisionamento *(R3)* | `CoreModuleSeeder.php:48` (`dashboard`), `:90` (`adm`), `:125` (`cpanel`); `grep -rn "'dashboard'\|'adm'\|'cpanel'" database/migrations-core/` → **2** arquivos: a própria M-A (`:109`, a lista de testemunhas) e `2026_10_16_100000_sanitize_graphics_business_domains.php:67-79` (`CORE_MODULE_SLUGS`, lista de **preservação** numa poda — não cria nada) |
| árvore `productive` criada por migrations *(R3)* | `2026_10_20_160300:34` (`productive`), `2026_10_20_170200:33`, `2026_10_20_190500:46`, `2026_10_21_100600:27` — **7** linhas ao fim de `2026_10_21_100600` (fixture `INITIAL_CATALOG_SIZE`) |
| bootstrap P3a e *fail-closed* *(R3)* | `2026_11_04_120000_provision_commercial_cost_scopes_navigation.php` (testemunhas, criação da raiz, `parent_module_created`, anomalia); `2026_11_04_120100_…cost_rules_permissions.php` e `2026_11_11_120100_…pricing_policies_permission.php` (`RuntimeException` sem a raiz) |
| testes da R3 | `backend/tests/Feature/CommercialProvisioningTest.php` — `T-PV-12`…`T-PV-15`, constantes `INITIAL_CATALOG_SIZE`/`PROVISIONING_WITNESSES` (§6.3/§6.6) |
| prova do defeito e da correção *(R3)* | `migrate --force` em schemas descartáveis `gpros_fix01_defect` (aborta antes / conclui depois) e `gpros_fix01_probe` (`+ gpros:provision-core` → 25 módulos, **uma** `commercial`); ambos **removidos** ao fim da rodada (§4.6) |
| `down()` destrutivo precedente | `2026_10_20_140400:59-69`; `2026_10_21_100600:47-57` |
| `down()` vazio precedente | `2026_04_22_160005:30-33` |
| colunas de `group_module_permissions` | `2026_04_22_160005:12-25` (unique em `:25`) |
| `created_by`/`updated_by` sobrescritos | `PermissionService.php:149-164` (`:160-161`) |
| soft delete ao salvar permissões | `PermissionService.php:167-170` |
| módulo inativo sai da matriz e do payload | `PermissionService.php:143-144`, `:315` |
| permissões **não** auditadas | `grep -rn 'AuditLog\|audit' app/Modules/Permissions/` → 0 |
| seeder deriva o template do catálogo | `database/seeders/GroupTemplateSeeder.php:39-52` |
| `provision-core` executa `CoreModuleSeeder` | `database/seeders/CoreProvisionSeeder.php:84`; `app/Console/Commands/ProvisionCoreCommand.php:30`, `:45-52` |
| seeder só reativa os slugs que declara | `database/seeders/CoreModuleSeeder.php:217-235`, `:240-260` |
| nenhuma migration usa `Log::` | `grep -rn 'Log::' database/migrations-core/` → 0 |
| catálogo congelado em teste | `backend/tests/Feature/BusinessDomainLegacyRemovalTest.php:59-84` (**22** slugs), `:135-143` |
| matriz de módulos em teste | `backend/tests/Feature/PermissionsModuleTest.php:339-358`, `:439-458` |
| cópia de grupo herda o template *(R1)* | `PermissionService.php:89-119` (`:98`); nome `+ ' (Cópia)'` em `:365-380` |
| nome de template é livre *(R1)* | `Cpanel/Requests/GroupTemplateRequest.php:19-20`; só `slug` é único (`:43-50`) |
| `modules.slug` é unique **global** e **sem** soft delete *(R1)* | `2026_04_22_160004:12-20`; `grep 'deleted_at'` nas migrations de `modules` → **0** |
| `parent_id` cascateia *(R1)* | `2026_04_23_210000:12-35` (`cascadeOnDelete`) |
| seeder grava `is_active => true` em linha existente *(R1)* | `CoreModuleSeeder.php:217-234`, `:241-260`; `2026_10_20_140400:38-52`; `2026_10_21_100600:27-42` |
| medições do ambiente de dev | `SELECT` somente leitura em `gpros_grafica_dev_mysql` (§1.7) |
| estado do Git | `git status --short`, `git log -1`, `stat -f` (§9) |

## Anexo B — Ferramentas consultadas

| Ferramenta | Uso |
|---|---|
| CodeGraph `codegraph_explore` | `PermissionService` + `GroupModulePermission` + `GroupTemplatePermission` (predicado de gestor e escrita de permissões); `CompanyController` + `inferRoleFromGroup` (criação de grupo e inferência de papel); `Group` (escopos e relacionamentos) |
| Leitura direta | migrations de `groups`/`modules`/`group_module_permissions`/`group_templates` e os 6 provisionamentos correlatos; seeders (`CoreProvisionSeeder`, `CoreModuleSeeder`, `GroupTemplateSeeder`); `ProvisionCoreCommand`; `PermissionsModuleTest`; `BusinessDomainLegacyRemovalTest`; `perfis/[id]/page.tsx`; F2-07 |
| `grep` | contagem de usos de `Log::` em migrations, de `audit` no módulo de permissões, de inserts em `modules`/`group_templates` e de `GroupModulePermission` fora do model |
| MySQL (somente `SELECT`) | §1.7 — `groups`, `group_templates`, `modules`, `group_module_permissions`, `group_template_permissions` |
| Git (somente leitura) | `rev-parse`, `log -1`, `status --short`; `stat -f` para mtime — reexecutado no fim da R1 (§9) |
| **Verificações acrescentadas na R1** | `PermissionService.php:89-119` (`:98`) e `:365-380` (cópia de grupo); `GroupTemplateRequest.php:19-20`, `:43-50` (nome livre); `2026_04_22_160004:12-20` e `2026_04_23_210000:12-35` (schema de `modules`: `slug` único global, sem soft delete, `parent_id` com `cascadeOnDelete`); `CoreModuleSeeder.php:217-234`, `:241-260` e `2026_10_20_140400:38-52` (`is_active => true` em `updateOrCreate`/`updateOrInsert`); `BusinessDomainLegacyRemovalTest.php:59-84`, `:135-143` (faixa real dos 22 slugs) |
| **Verificações acrescentadas na R3** | `grep` dos slugs `dashboard`/`adm`/`cpanel` em `database/migrations-core/` → **0** (prova de que só o seeder os cria); `CoreModuleSeeder.php:48`, `:90`, `:125`; migrations da árvore `productive` (`2026_10_20_160300:34`, `2026_10_20_170200:33`, `2026_10_20_190500:46`, `2026_10_21_100600:27`); `2026_10_20_140400:33-35` (retorno silencioso sem o pai) |
| **Execução (R3)** | PHPUnit 11.5.55 em runner efêmero (`CommercialProvisioningTest` **15/194**, seleção focada; suíte oficial `infrastructure/tests/run-suites.sh suites`); `php artisan migrate --force` e `gpros:provision-core` **somente** nos schemas descartáveis `gpros_fix01_defect`/`gpros_fix01_probe` do MySQL de testes, removidos ao fim; `git diff --numstat` para as linhas alteradas |

## Anexo C — Convenção de marcadores

| Marcador | Significado |
|---|---|
| **[FATO]** | verificado no código/banco pelo comando ou arquivo:linha citado |
| **[INFERÊNCIA]** | dedução a partir de fatos verificados, sem observação direta |
| **[RECOMENDAÇÃO]** | proposta desta rodada, sujeita a aprovação do Gerente |
| **RK-nn** | risco (§5) |
| **DP-SC-nn** | decisão pendente do Gerente (§7) — classe **A** (antes de implementar), **B** (antes do merge) ou **C** (fora do escopo) |
| **P-n** | pré-condição de provisionamento (§4.2) |
| **R-n** | regra de rollback (§3.3) — **R1–R5** na R0, **R6–R8** acrescentadas na R1 |
| **S-n** | estado de base na matriz determinística (§4.5) — **S0–S7** na R0, **S8–S10** na R1, **S11–S12** na R3 |
| **T-xx-nn** | teste mínimo (§6) |
| **R1-nn** | defeito de contrato corrigido nesta revisão (§0.5) |
| **R3-nn** | defeito de **execução** corrigido na revisão R3 (§0.7) — H2-P02/A1 |
| **NC-x** | controle negativo executado (§6.6): a correção é revertida e o teste correspondente **precisa** falhar |
| **G-n** | alternativa de predicado de gestor (§2.2) — **G-4R** é a recomendada |
| **L-n** | limite conhecido da política de reversão (§3.5) |
