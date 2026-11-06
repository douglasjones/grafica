# GRAF-COM-B1 · F3-02 — FECHAMENTO DOCUMENTAL DAS DECISÕES DE SEGURANÇA

**Consolidação das decisões da F3 · registro das aprovações de classe A · avaliação das decisões de classe B**

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-F3-02-fechamento-decisoes.md` |
| SPEC de origem | **SPEC `GRAF-COM-B1-F3-02`** — fechamento documental das decisões de segurança (`DP-SC-01`…`DP-SC-07`) |
| Revisão | **R1** (R0 = primeira emissão, 2026-11-05; R1 = **registro das decisões do Gerente** e fechamento de SD-01/SD-02, §14) |
| Data | 2026-11-05 |
| Produto | GPROS Gráfica |
| Branch / commit-base | `main` · `be65f6c` — *feat(technical-sheets): consolida R13 e nucleo L3 de custos* (2026-11-04) |
| Natureza da entrega | **exclusivamente documental** — 1 arquivo Markdown criado (R0) e complementado (R1); nenhuma análise da R0 foi reescrita |
| Modo de execução | **somente leitura do código** — análise, verificação e registro |
| Arquivos de código alterados | **nenhum** |
| Migrations / banco / deploy / commit | **nenhum** (§11) |
| Suítes / build / roteiros | **nenhum** — nada executável foi alterado |
| Veredito | **R0: AGUARDANDO DECISÃO DO GERENTE** (§12) → **R1: DECISÕES RECEBIDAS E REGISTRADAS** (§14) — três decisões de classe B aprovadas, **SD-01** e **SD-02** fechadas |

---

## 0. Controle de leitura

### 0.1 Documentos consultados (e somente eles)

| # | Documento | Revisão | Uso nesta rodada |
|---|---|---|---|
| 1 | `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` | **R1** | contrato de segurança de B-1: §2 (C-01/G-4R), §3 (reversão), §4 (falha de provisionamento), §5 (riscos), §6 (testes), §7 (classes A/B/C) |
| 2 | `docs/reports/GRAF-COM-B1-F3-relatorio.md` | **R1** | entrega de M-A/M-B: escopo, 31 casos, 8 controles negativos, banco, pendências `F3-P01`…`F3-P08` |
| 3 | `docs/reports/GRAF-COM-B1-ARQ-02.md` | **R2** | dependências de homologação: §9.6 (`CoreModuleSeeder`), §10/§10.3 (fases e gate), §19 (aceite por fase) |

**Preservação:** os três documentos **não foram alterados** — `sha256` registrado antes e depois da execução (§11.3).

### 0.2 Convenção de marcadores (herdada das fases anteriores)

| Marcador | Significado |
|---|---|
| **[FATO]** | verificado nesta rodada por caminho citado (arquivo:linha) |
| **[INFERÊNCIA]** | dedução a partir de fato verificado, sem observação direta |
| **[RECOMENDAÇÃO]** | proposta da Engenharia, sujeita a aceite do Gerente |
| **DP-SC-nn** | decisão pendente do Gerente (F2-08 R1 §7) |
| **F3-Pnn** | pendência do relatório F3 R1 (§9) |
| **DV-nn** | divergência documental encontrada nesta rodada (§9) |
| **SD-nn** | STOP documental acionado (§9) |
| **H-nn** | pendência de homologação (§10) |

### 0.3 Ferramentas de análise (`AGENTS.md`)

| Ferramenta | Uso |
|---|---|
| **CodeGraph** `codegraph_explore` | índice verificado em `2026-11-04 18:01` (**posterior** às migrations de `12:00`): `GroupModulePermission`, `GroupTemplatePermission`, `Group`, `GroupTemplate`, `PermissionService::updateGroup/duplicateGroup/guardAdministratorGroup`, `GroupTemplateRequest` |
| Leitura direta | M-B integral (`2026_11_04_120100`), trechos de `PermissionService`, `CommercialManagerIdentificationTest`, `CommercialProvisioningTest`, `CommercialRollbackTest`, `PermissionsModuleTest`, `ProvisionCoreCommand` |
| `grep` | contadores do log, classes de comando que tocam `group_module_permissions`, nomes de testes |
| `sed`/`sha256sum`/`git status --porcelain` | §2 do F2-08 e §10/§19 do ARQ-02; integridade dos três documentos; estado do Git antes/depois |

---

## 1. Objetivo, escopo e limites

### 1.1 O que esta rodada faz

1. **Registra como aprovadas pelo Gerente** as três decisões de **classe A** que a F3 executou: **DP-SC-01** (G-4R), **DP-SC-05** (sem filtro de `groups.is_active`) e **DP-SC-07** (`Log::` estruturado com contadores).
2. **Encerra documentalmente a pendência `F3-P01`** do relatório F3 R1 (aceite formal das três decisões de classe A).
3. **Avalia individualmente** as três decisões de **classe B** — **DP-SC-03** (gestor renomeado), **DP-SC-04** (nome protegido com template estrangeiro) e **DP-SC-06** (remoção administrativa de permissões) — nos **seis** campos exigidos, apresentando-as como **propostas de aprovação**, nunca como decisões concedidas.

### 1.2 O que esta rodada **não** faz

| Proibição da SPEC §6 | Cumprimento |
|---|---|
| Alterar código ou testes | nenhum arquivo de `backend/` ou `frontend/` tocado |
| Executar migrations | nenhum `migrate`, `migrate:rollback`, `migrate:fresh`, `db:wipe` |
| Alterar banco de dados | nenhuma sessão de banco aberta — nem `SELECT` |
| Executar deploy | não houve |
| Commit, push ou staging | `git add`/`commit`/`push` **não** executados |
| Modificar `AGENTS.md` | `sha256` inalterado (§11.3) |
| Resolver pendências de outras fases | `F3-P02`…`F3-P08` apenas **listadas** (§10) |
| Alterar arquivos herdados | os 199 caminhos do `git status` inicial permanecem como estavam (§11) |

### 1.3 Regra de evidência desta rodada

**[FATO]** Toda afirmação sobre "comportamento implementado" abaixo foi conferida **no código em disco** — não foi deduzida do relatório F3 nem da SPEC. Onde a única evidência é o próprio relatório (porque o artefato é um log não versionado), isso está dito explicitamente.
---

## 2. Decisões de classe A — **APROVADAS PELO GERENTE**

### 2.1 Registro das aprovações

As três decisões abaixo são **registradas nesta rodada como aprovadas pelo Gerente**, conforme a SPEC `GRAF-COM-B1-F3-02` §3. **Não são reabertas** e **não são solicitadas novamente**.

| ID | Classe | Conteúdo **aprovado** | Onde está implementado | Evidência de que o código honra o aprovado |
|---|---|---|---|---|
| **DP-SC-01** | **A** | **G-4R**: o nome protegido (`Admin` ou `Administrador`, por `LOWER(name)`) é **condição necessária**; o template `admin` **ou** `NULL` apenas **restringe** — `LOWER(name) ∈ {admin, administrador}` **E** (`group_template_id` = template `admin` **OU** `group_template_id IS NULL`) | M-B, camada 3 — `2026_11_04_120100_provision_commercial_cost_rules_permissions.php:154-162` | o predicado é literal; `T-MG-01`…`T-MG-12` travam os dez cenários de §2.3 do F2-08 R1; o mutante **NC-3** (filtro de template removido) derruba `T-MG-06` e **NC-4** (filtro de `deleted_at` removido) derruba 9 casos |
| **DP-SC-05** | **A** | **Não filtrar** grupos gestores por `groups.is_active` na concessão (espelho de P-1/P-2 do produto) | M-B `:154-162` — a consulta filtra `deleted_at IS NULL` e **não** menciona `is_active` | `T-MG-01`/`T-PV-02` concedem a gestor ativo; `T-PV-07`/`T-MG-08` provam idempotência sem reativação; a ausência do filtro é verificável por leitura da consulta (não há caso dedicado a gestor **inativo** — ver **H-06**) |
| **DP-SC-07** | **A** | Aceitar **`Log::`** dentro de migration (padrão novo no diretório) com **1 `info`** por migration e **1 `warning`** apenas quando há anomalia, com os contadores de §4.4 — incluindo `managers_skipped_foreign_template` e `modules_reactivated` | M-B `:85-91` (contadores), `:249-253` (warning), `:257-260` (info); M-A registra `info` próprio | `T-PV-01` prova o silêncio em base virgem (`spyLog`); `T-MG-06`/`T-MG-07`/`T-PV-05`/`T-PV-06` provam `warning` com contador **e** anomalia nomeada; `T-PV-02`/`T-PV-10` provam os contadores no `info` |

**[FATO]** Os contadores efetivamente emitidos por M-B são: `template_rows`, `managers_total`, `managers_granted`, `managers_skipped_no_parent`, `managers_skipped_foreign_template` (`:85-91`) e `modules_reactivated` fixo em `0` no `info` (`:259`, invariante de **R6**). As anomalias nomeadas são `parent_module_absent`, `parent_level_anomalous`, `scope_modules_absent`, `no_manager_group`, `manager_without_parent_row` e `manager_foreign_template` (`:99`, `:105`, `:112`, `:237`, `:241`, `:245`).

### 2.2 Encerramento documental de **F3-P01**

| Campo | Valor |
|---|---|
| Pendência encerrada | **`F3-P01`** — *"Aceite formal das três decisões de classe A executadas"* (`GRAF-COM-B1-F3-relatorio.md:386`) |
| Status anterior | **aberta**, gravidade **alta (produto)**, bloqueando *"nada em código — só a homologação"* |
| Ato que a encerra | aprovação gerencial de **DP-SC-01**, **DP-SC-05** e **DP-SC-07**, registrada em §2.1 |
| **Status novo** | **ENCERRADA** — as três estão aprovadas **e** a implementação das três está provada (`31/31` casos verdes, relatório F3 §4) |
| Rastro | este documento passa a ser o artefato do aceite; a coluna "Riscos residuais" do veredito da F3 (`:426`) deixa de citar `F3-P01` |

**[FATO]** O relatório `GRAF-COM-B1-F3-relatorio.md` **não foi editado** nesta execução (SPEC §5: *"Não modificar o relatório F3 R1 nesta execução"*). Logo, a §9 daquele relatório **continua exibindo `F3-P01` como aberta** e o veredito `:426` continua citando-a. Até que uma revisão autorizada do relatório seja feita, a leitura correta é a **conjunta**: *relatório F3 R1 (estado da entrega) + este documento (estado das decisões)*. Isso é a pendência **H-01** (§10) e **não** uma divergência: é consequência direta da restrição da SPEC.

**[FATO — R1] `H-01` está executada.** A revisão autorizada do relatório aconteceu: `GRAF-COM-B1-F3-relatorio.md` **R2** marca **`F3-P01` como ENCERRADA** (§9, com o texto original tachado e preservado) e o veredito passou a **CONCLUÍDO (R2)** (§10), sem reescrever nenhum resultado de teste, contagem, data ou evidência. A leitura conjunta descrita acima deixa de ser necessária para `F3-P01`; continua valendo para o restante do documento, que permanece no estado da R0.

### 2.3 Ressalva de rastreabilidade

**[FATO]** Antes deste documento **não existia artefato versionado** do aceite: o relatório F3 R1 apenas **assumia** as três como aprovadas (seção *"DP-SC-01 / DP-SC-05 / DP-SC-07 — assumidas aprovadas"*, `:169-177`) e mantinha `F3-P01` aberta (`:386`) — postura **correta** em governança, porque o aceite não era dele.

**[RECOMENDAÇÃO]** Tratar o §2 como **fonte única** do aceite de classe A da F3 nas leituras futuras (MR, runbook de deploy, revisão do relatório F3), citando-o **ao lado** — nunca no lugar — de `GRAF-COM-B1-F3-relatorio.md`.

---

## 3. Metodologia de avaliação das decisões de classe B

Cada uma das três decisões é apresentada nos **seis** blocos exigidos pela SPEC §4, na mesma ordem, com o mesmo vocabulário e **sem** conclusão antecipada:

| # | Bloco | Pergunta que responde |
|---|---|---|
| 1 | **Comportamento implementado** | o que o código em disco faz **hoje**, com caminho e linha |
| 2 | **Recomendação do F2-08 R1** | o que a Engenharia propôs na fase de segurança, literalmente |
| 3 | **Evidência nos testes existentes** | quais casos provam o comportamento, com nome e arquivo |
| 4 | **Riscos de cada alternativa** | o que se perde em (a), em (b) e em não decidir |
| 5 | **Consequências da aprovação** | o que muda em código, teste, documentação e operação — e o que **não** muda |
| 6 | **Divergências / lacunas** | onde a documentação divergiu do código ou a evidência é insuficiente |

**Regra de distinção desta rodada:** *comportamento implementado* ≠ *decisão aprovada*. As três seções seguintes afirmam apenas o primeiro; a aprovação é o objeto do pedido (§8 e §12).

---

## 4. **DP-SC-03** — gestor renomeado por fora não recebe concessão automática

> *"O que acontece se a empresa renomear o grupo gestor? A concessão automática deve seguir o nome ou o template?"* (F2-08 R1 §7, classe **B**)

### 4.1 Comportamento implementado

**[FATO]** O universo "gestor" é derivado de **duas** condições simultâneas — nome protegido **necessário** e template **restritivo** (`2026_11_04_120100…:154-162`):

```php
$managers = DB::table('groups')
    ->whereNull('deleted_at')
    ->whereRaw('LOWER(name) IN (?, ?)', ['admin', 'administrador'])
    ->where(function ($query) use ($adminTemplateId) {
        $query->where('group_template_id', $adminTemplateId)
            ->orWhereNull('group_template_id');
    })
    ->orderBy('id')
    ->get(['id', 'company_id', 'name', 'group_template_id']);
```

**[FATO]** Consequências verificáveis dessa forma:

1. **Renomeado não é gestor.** Um grupo cujo nome deixou de ser `Admin`/`Administrador` sai do universo de concessão **independentemente do template** — o resultado está travado por `T-MG-10` (`CommercialManagerIdentificationTest.php:573`), que cria `Gestor` **com** o template `admin` e assenta **zero** linhas novas.
2. **O nome é o único critério de entrada.** Nome não protegido com template `admin` recebe nada (`T-MG-04`, `:363`); nome protegido com template estrangeiro recebe nada (`T-MG-06`, `:409`).
3. **`LOWER(name)` é *case folding*.** `ADMINISTRADOR`/`admin` são reconhecidos (`T-MG-11`, `:598`), o que fecha o cenário 9 de §2.3. E o vocabulário é **fechado**: o nome **derivado** `Administrador (Cópia)` não recebe (`T-MG-03`, `:332`).
4. **A renomeação não revoga.** `up()` **nunca** apaga linhas de `group_module_permissions` e o `down()` é vazio (`:275-278`). Logo, se a concessão de uma execução anterior já existe, renomear o grupo **não** a remove: o efeito de DP-SC-03 é *"não conceder de novo"*, **não** *"retirar o que já foi concedido"*.
5. **`managers_total` apenas diminui.** Não existe contador `managers_skipped_renamed`: o grupo renomeado é **invisível** no log, salvo se ele era o **único** gestor — aí dispara a anomalia `no_manager_group` (`:237`).

### 4.2 Recomendação do F2-08 R1

**[RECOMENDAÇÃO — F2-08 R1 §7]** Alternativa **(a)**: **aceitar** o comportamento — *"o gestor renomeado não recebe automaticamente; a empresa pode conceder manualmente em Perfis"*. Alternativa **(b)** rejeitada: incluir por `group_template_id` sem o nome reabre **RK-01** (concessão a cópias e grupos inventados), medido naquela fase.

### 4.3 Evidência nos testes existentes

| Caso | Arquivo:linha | O que prova |
|---|---|---|
| `T-MG-10` | `CommercialManagerIdentificationTest.php:573` | `Gestor` + template `admin` → **0** concessões (equivalente direto do grupo renomeado) |
| `T-MG-04` | `:363` | nome não protegido + template `admin` → **0** concessões |
| `T-MG-03` | `:332` | nome **derivado** `Administrador (Cópia)` → **0** concessões (vocabulário fechado) |
| `T-MG-11` | `:598` | reconhecimento por *case folding*, sem depender da capitalização |
| `T-MG-06` | `:409-431` | template estrangeiro → **0** concessões + contador de anomalia (**NC-3**) |
| `T-MG-09` | `:515-565` | revogação administrativa **não** é ressuscitada por reexecução (**R3**) |

**[FATO — lacuna de evidência]** **Não existe** caso que renomeie literalmente um `Administrador` já concedido e reexecute M-B para observar o conjunto final. A equivalência é **por construção** (o predicado é *somente* nome) e está coberta por `T-MG-10`, que exercita a **mesma** condição negativa. Registrada em **H-03** como reforço desejável, não como bloqueio.

### 4.4 Riscos de cada alternativa

| Alternativa | Risco |
|---|---|
| **(a) aceitar** (recomendada) | perda **silenciosa** de concessão para gestor legítimo renomeado por fora do produto: ele continua gestor na operação, mas não recebe os dois escopos; o socorro é ato manual em Perfis. Sem contador dedicado, o caso não aparece no log |
| **(b) conceder por template sem nome** | **RK-01**: qualquer grupo criado a partir do template `admin` (cópias, grupos de teste, "grupos inventados") passa a receber os escopos de custo — ampliação de superfície **sem** decisão de produto que a sustente |
| **não decidir** | a documentação de operação fica ambígua: nem se promete paridade empresa nova × existente, nem se declara o efeito de renomear; o suporte improvisa |

### 4.5 Consequências da aprovação

| Dimensão | Se **(a)** for aprovada (recomendação) | Se **(b)** fosse aprovada (rejeitada) |
|---|---|---|
| Código de produto | **nada muda** — M-A/M-B intocadas | o predicado de M-B mudaria; mas M-B **já está aplicada** no banco de testes (batch 12) → não se reescreve migration aplicada, exige **M-C** |
| Testes | **nada muda** — `31/31` continuam válidos; `T-MG-10` passa a ser citado como **prova contratual** da decisão | `T-MG-02`, `T-MG-03`, `T-MG-04`, `T-MG-06` e `T-MG-10` teriam expectativa **invertida** (5 casos) e **RK-01** voltaria a estar aberto |
| Documentação | este §4 vira a justificativa versionada; o runbook de deploy (H-02) ganha a ficha *"gestor sem os escopos de custo"* | §2.3 do F2-08 R1 precisaria ser reescrita e o seu controle de riscos reaberto |
| Operação | socorro = **conceder em Perfis** (`commercial.configurations` + `commercial.cost_rules`) ao grupo renomeado; não existe comando | passaria a existir concessão automática a qualquer grupo de template `admin` — inclusive aos que a empresa criou sem intenção de gestão |

**[FATO]** Aprovar **(a)** não exige **nenhuma** ação de Engenharia: é a decisão que **descreve** o que o código já faz. É por isso que `DP-SC-03` está nesta rodada como **proposta** e não como pendência de implementação.

### 4.6 Divergências e lacunas encontradas

**DV-02 — premissa do cenário 4 do F2-08 R1 (divergência documental, sem impacto em código).**

**[FATO]** O F2-08 R1 afirma, no cenário 4 de §2.3, que *"P-1/P-2 não travam esse grupo"* (premissa usada para dizer que renomear o gestor é operação possível no produto). O código em disco **não sustenta** essa premissa:

```php
// PermissionService.php:355-363
private function guardAdministratorGroup(Group $group): void
{
    $templateSlug = $group->template?->slug;
    $groupName = mb_strtolower($group->name);

    if ($templateSlug === 'admin' || in_array($groupName, ['admin', 'administrador'], true)) {
        abort(422, 'O perfil Administrador não pode ser alterado ou removido.');
    }
}
```

**[FATO]** O guard é chamado por `updateGroup` (`:53-65`, guard em `:56`) e por `deleteGroup` (`:67-87`, guard em `:70`). Como a primeira condição é **`templateSlug === 'admin'`**, renomear **qualquer** grupo de template `admin` — inclusive um já renomeado para `Gestor` — pela API responde **422**. Logo:

| Caminho para "gestor renomeado" | Alcançável? |
|---|---|
| Renomear `Administrador` → `Gestor` pela API | **não** — 422 pelo guard |
| Renomear `Gestor` (template `admin`) → outro nome pela API | **não** — 422 pelo guard |
| Renomear grupo **inativo** | **não** — `findGroup` exige `is_active = true` (`:350-352`), logo 404 |
| **Criar** grupo `Gestor` com template `admin` (`createGroup`, `:40-51` — **sem** guard) | **sim** |
| `duplicateGroup` (`:89-122`) — cópia herda template e **copia as linhas** (`:106-118`) | **sim** |
| SQL direto / importação / restauração de backup | **sim** |

**[INFERÊNCIA]** A divergência **reforça** a recomendação **(a)**: no produto, o gestor não "escapa" da G-4R por renomeação — os caminhos reais são **criação de grupo com nome livre + template `admin`**, **duplicação** e **edição direta do banco**. A criação com nome livre **não** recebe escopo novo (`T-MG-10`); a **duplicação**, porém, **copia** linhas já existentes (`:106-118`) — fato que pertence ao DP-SC-03 e está registrado abaixo em **L-DP03-3**.

**[RECOMENDAÇÃO]** Corrigir a premissa na próxima revisão autorizada do F2-08 R1 (não nesta rodada: o F2-08 R1 é documento herdado e não está no escopo de edição da SPEC §5). Registrado como **DV-02** e endereçado em **H-04**.

**Demais lacunas de DP-SC-03**

| Lacuna | Descrição | Gravidade |
|---|---|---|
| **L-DP03-1** | não existe contador `managers_skipped_renamed`: o grupo renomeado some do log sem rastro (só `managers_total` menor). O log satisfaz §4.4 do F2-08 (que não pediu esse contador), mas a operação fica sem sinal | média |
| **L-DP03-2** | não há caso de teste que **renomeie** um gestor já concedido e reexecute M-B; a equivalência é **por construção** via `T-MG-10` | baixa |
| **L-DP03-3** | `duplicateGroup` copia as linhas de `group_module_permissions` (`:106-118`) **sem** o guard e **sem** registro em `AuditLogService`; a "proteção por nome" não impede a propagação por duplicação — comportamento **pré-existente ao B-1**, não introduzido pela F3 | alta (produto, herdada) |
| **L-DP03-4** | o guard só está coberto, nos testes, pelo caso de **duas** condições verdadeiras (`PermissionsModuleTest::test_cannot_update_or_delete_administrator_profile`, `:439-458`); os ramos *template-only* e *name-only* não têm teste (herdado de **DP-SC-02**) | média |

---

## 5. **DP-SC-04** — nome protegido com template estrangeiro: falhar fechado ou inferir gestor?

> *"Se o grupo `Administrador` da empresa estiver vinculado a um template diferente do `admin`, a concessão deve falhar fechada ou inferir que aquele grupo é gestor?"* (F2-08 R1 §7, classe **B**)

### 5.1 Comportamento implementado

**[FATO]** Falha **fechada**, com o desfecho **contado** e **nomeado**. Três peças encadeadas em M-B:

| Peça | Linhas | Comportamento |
|---|---|---|
| predicado de concessão | `:154-162` | `group_template_id` = template `admin` **ou** `NULL`. Template estrangeiro ⇒ o grupo **sai** do universo ⇒ **0** concessões |
| contador dedicado | `:169-177` | consulta **separada** (nunca por dedução) com o **mesmo** filtro de nome, `deleted_at IS NULL`, `group_template_id NOT NULL` e `<> $adminTemplateId` quando o template existe |
| anomalia + log | `:244-246`, `:249-253` | `manager_foreign_template` entra em `anomalies` e o `Log::warning('gpros.provision.commercial_navigation_anomaly')` carrega **todos** os contadores |

**[FATO]** Nuance verificada do contador: quando a base **não tem** o template `admin` (`$adminTemplateId === null`), o `->when(...)` (`:173-176`) **não** aplica o `<>` — logo **todo** nome protegido com `group_template_id NOT NULL` é contado como estrangeiro. É o comportamento correto: sem template de referência, qualquer template é "estranho". O predicado de concessão, na mesma base, resolve `where('group_template_id', null)` como **`IS NULL`** (o `Builder` do Laravel converte valor nulo em `whereNull` — `vendor/laravel/framework/src/Illuminate/Database/Query/Builder.php:871`), mantendo a paridade com G-4R. **[INFERÊNCIA]** O par contador/predicado é coerente nos dois ramos.

### 5.2 Recomendação do F2-08 R1

**[RECOMENDAÇÃO — F2-08 R1 §7 e §2.3 cenário 6]** Alternativa **(a)**: **falhar fechado e registrar** — *"preferir falhar fechado a inventar gestor a partir de dado inconsistente"* — com o contador `managers_skipped_foreign_template` como requisito de implementação (§2.4, cuidado 1). Inferir gestor exigiria *"inventar"* uma identidade que o dado não declara.

### 5.3 Evidência nos testes existentes

| Caso | Arquivo:linha | O que prova |
|---|---|---|
| `T-MG-06` | `CommercialManagerIdentificationTest.php:409-431` | gestor com template estrangeiro ⇒ **0** concessões **e** `managers_granted = 0` **e** `managers_skipped_foreign_template = 1` **e** `manager_foreign_template` presente nas anomalias do `warning` |
| **NC-3** | `docs/reports/evidence/GRAF-COM-B1-F3/f3-controle-negativo-nc3.log` | mutante que **remove** o filtro de template derruba `T-MG-06` ⇒ a falha fechada é **carga**, não decoração |
| `T-MG-07` | `CommercialManagerIdentificationTest.php:440` | gestor **sem** linha no pai ⇒ `managers_skipped_no_parent` + `manager_without_parent_row` (mesma mecânica de contador/anomalia) |
| `T-PV-06` | `CommercialProvisioningTest.php:528` | base com grupos e **sem** gestor ⇒ `no_manager_group` no `warning` |
| `T-PV-05` | `CommercialProvisioningTest.php:497-521` | nível anômalo do pai ⇒ `parent_level_anomalous` + provisionamento segue (falha fechada **com** contador, sem derrubar o deploy; a anomalia é emitida pela **M-A**, mesma mecânica de contador/anomalia) |
| `T-PV-02` | `CommercialProvisioningTest.php:343` (asserção em `:405`) | base completa ⇒ `managers_skipped_foreign_template === 0` **no mesmo `info`** dos demais contadores: o contador é **medido**, não estimado |
| `T-PV-03` | `CommercialProvisioningTest.php:420-458` | base **sem** template `admin` ⇒ camada 2 não escreve (`group_template_permissions = 0`), gestor de template `NULL` recebe os **2** escopos, `info` com `template_rows = 0`/`managers_granted = 2` |

**[FATO]** `T-MG-06` é o único caso que exercita o contador no valor **1** com anomalia simultânea: é a prova direta de que "falhar fechado" **não** é silencioso. Não há caso com **duas** empresas anômalas (contador `2`) — registrado em **H-03**.

### 5.4 Riscos de cada alternativa

| Alternativa | Risco |
|---|---|
| **(a) falhar fechado** (recomendada) | a empresa anômala fica **sem** os escopos até intervenção manual; a anomalia só existe no `Log::warning` do deploy, com **contadores globais** — o log **não** diz qual empresa/grupo (L-DP04-1), então o suporte precisa de consulta própria para localizar |
| **(b) inferir gestor pelo nome** | concede escopo a um grupo cujo vínculo de template o produto considera inconsistente; cria um segundo "predicado de gestor" divergente do guard (que **bloqueia** esse grupo — ver §5.6) e reabre a dúvida de RK-01 por outro caminho |
| **não decidir** | a operação não sabe se uma empresa sem os escopos é *erro de provisionamento* ou *estado esperado*, e a Engenharia não pode declarar a F3 homologada |

### 5.5 Consequências da aprovação

| Dimensão | Efeito |
|---|---|
| Código | **nada muda** — o comportamento já é o da alternativa (a) |
| Testes | **nada muda**; `T-MG-06` e **NC-3** passam a ser citados como **prova contratual** |
| Documentação | este §5 vira a justificativa versionada; o runbook (H-02) precisa da **consulta de localização** e do procedimento de correção do vínculo |
| Operação | toda empresa com `manager_foreign_template > 0` no log do deploy exige **ação corretiva manual** antes de liberar o módulo Comercial |

### 5.6 Divergências e lacunas encontradas

**[FATO]** Nenhuma divergência de **comportamento**: o cenário 6 do F2-08 R1 diz que ele está *"travado por P-1/P-2 e sem concessão"*, e o código confirma as **duas** metades — o guard aborta **422** por nome protegido (`PermissionService.php:360`, ramo `in_array($groupName, ['admin','administrador'], true)`) e M-B não concede.

| Lacuna | Descrição | Gravidade |
|---|---|---|
| **L-DP04-1** | o `Log::warning` leva **apenas contadores globais** (`:249-253`): sem `company_id`/`group_id`, não é possível saber **qual** empresa é anômala sem consultar o banco | média |
| **L-DP04-2** | o runbook de suporte **não existe versionado**; o F2-08 R1 pede que o registro fique no cabeçalho da migration, que hoje documenta contadores mas **não** o procedimento de correção | média |
| **L-DP04-3** | não há caso de teste com contador `2` (duas empresas anômalas) nem caso em que a anomalia conviva com concessões bem-sucedidas na **mesma** execução | baixa |

**[RECOMENDAÇÃO — documental, executável apenas se o Gerente autorizar]** Incluir no runbook (H-02) a consulta de localização, espelho do predicado do contador, para que a intervenção não seja improvisada:

```sql
-- Localiza empresas com gestor de template estrangeiro (espelho de M-B:169-177)
SELECT g.company_id, g.id AS group_id, g.name, g.group_template_id
FROM groups g
WHERE g.deleted_at IS NULL
  AND LOWER(g.name) IN ('admin', 'administrador')
  AND g.group_template_id IS NOT NULL
  AND g.group_template_id <> (SELECT id FROM group_templates WHERE slug = 'admin');
```

**[FATO]** Esse SQL **não** foi executado nesta rodada (proibição de tocar o banco) e é transcrição do predicado já implementado — **não** introduz regra nova.

---

## 6. **DP-SC-06** — comando administrativo de remoção das concessões: criar agora ou não?

> *"A F3 deve entregar um comando administrativo que remova as concessões dos dois escopos?"* (F2-08 R1 §7, classe **B**)

### 6.1 Comportamento implementado

**[FATO]** **Não existe** comando de remoção — e nenhuma via de remoção foi acrescentada pela F3:

| Verificação | Resultado |
|---|---|
| conteúdo de `backend/app/Console/Commands` | `ProvisionCoreCommand.php` + `Migrations/` (6 arquivos: `CoreMakeMigrationCommand`, `CoreMigrateCommand`, `CoreResetCommand`, `CoreRollbackCommand`, `CoreStatusCommand`, `ResolvesCoreMigrationPath`) |
| quem toca `group_module_permissions` em `Console/` | **apenas** `ProvisionCoreCommand.php:100`, e só para **contar** (`whereNull('deleted_at')`) |
| quem toca em `Commands/Migrations/` | **ninguém** (`grep` vazio) |
| `down()` de M-A e M-B | **vazios** ⇒ `migrate:rollback`/`migrate:reset` não removem concessão (`CoreResetCommand` estende `ResetCommand`, `:12-16`) |
| `AuditLog` em `Modules/Permissions` | **zero** ocorrências — concessão **e** revogação **não** são auditadas |

**[FATO]** As vias de remoção que existem **hoje** são todas **de produto**, não de provisionamento:

| Via | Caminho | Natureza |
|---|---|---|
| **Perfis** (tela) | `PermissionService::saveGroupPermissions` (`:135-174`) — `withTrashed()->updateOrCreate` e **soft delete** de todo módulo **não reenviado** (`:167-170`) | administrativa, reversível por *undelete* via reenvio |
| **Exclusão do grupo** | `PermissionService::deleteGroup` (`:67-87`) — apaga as linhas (`:76-80`) e o grupo | administrativa; **bloqueada** no grupo protegido pelo guard (`:70`) |
| **Desligamento funcional** | `modules.is_active = 0` (A2 do F2-08 R1 §3) | reversível, **sem** perda de linha |
| **Reset de migrations** | `down()` vazio em M-A/M-B | **não** remove nada (`T-RB-01`, `T-RB-02`) |

**[INFERÊNCIA]** A resposta à pergunta de DP-SC-06 é, portanto, **factual**: a F3 **não** entregou comando de remoção — a alternativa **(b)** do F2-08 R1 já é o estado implementado.

### 6.2 Recomendação do F2-08 R1

**[RECOMENDAÇÃO — F2-08 R1 §7]** Alternativa **(b)**: **não criar** comando de remoção nesta fase; só considerar se houver pedido real de remoção, com rodada própria, escopo e auditoria. A alternativa (a) — comando agora — foi considerada custo sem demanda.

### 6.3 Evidência nos testes existentes

| Caso | Arquivo:linha | O que prova |
|---|---|---|
| `T-RB-01` | `CommercialRollbackTest.php:235` | `down()` de M-A **não** remove módulos **nem** concessões |
| `T-RB-02` | `CommercialRollbackTest.php:270` | `down()` de M-B **não** altera concessões |
| `T-RB-03` | `CommercialRollbackTest.php:319` | ciclo *down/up* reconstitui a concessão do gestor — o *down* não é via de remoção |
| `T-RB-06` | `CommercialRollbackTest.php:487` | ciclo preserva módulo desativado **e** concessão revogada |
| `T-MG-09` | `CommercialManagerIdentificationTest.php:515-565` | **R3**: concessão revogada (linha *trashed*) **não** é ressuscitada; flags preservadas; o outro escopo é concedido normalmente |
| **NC-8** | `f3-controle-negativo-nc8.log` | mutante que ignora concessão *trashed* estoura `UniqueConstraintViolationException` ⇒ a revogação administrativa é **carga** para o provisionamento |
| `T-PV-10` | `CommercialProvisioningTest.php:761` | reaplicação **não** reativa módulos desativados (`modules_reactivated === 0`, `:788`) ⇒ M-A nunca reativa escopo desligado (o *off-switch* de A2 é estável) |

### 6.4 Riscos de cada alternativa

| Alternativa | Risco |
|---|---|
| **(a) criar comando agora** | superfície administrativa nova, **sem** demanda declarada e **sem** auditoria (o módulo `Permissions` não usa `AuditLog`) — comando de remoção em massa sem trilha é o pior cenário de governança |
| **(b) não criar** (recomendada e já implementada) | a remoção continua sendo **ato na tela de Perfis** ou edição direta do banco; **sem** auditoria (L-5 do F2-08 R1), o ato não é atribuível |
| **não decidir** | o operador procura um comando que não existe e improvisa `DELETE` em `group_module_permissions` — exatamente o que **R3** e **NC-8** mostram ser perigoso (a linha *trashed* é significativa) |

**[FATO — risco de produto adjacente, herdado]** `saveGroupPermissions` trata o payload como a **lista completa**: todo módulo **não** reenviado é *soft deleted* (`:167-170`). Uma tela que envie lista parcial **revoga** o resto — inclusive os dois escopos de custo. Não há auditoria nem confirmação no backend. Pertence a **L-5**, não à F3.

### 6.5 Consequências da aprovação

| Dimensão | Efeito |
|---|---|
| Código | **nada muda** — a alternativa (b) já é o estado |
| Testes | **nada muda**; `T-RB-02`, `T-MG-09` e **NC-8** passam a ser citados como prova contratual de que "não há via de remoção no provisionamento" |
| Documentação | o runbook (H-02) precisa dizer **onde** se revoga (Perfis) e **como** se desliga sem perda (`modules.is_active = 0`), explicitando que **não** existe comando |
| Operação | remoção passa a ser ato administrativo rastreável apenas por `created_by`/`updated_by` da linha — **não** por log de auditoria |

### 6.6 Divergências e lacunas encontradas

**[FATO]** Nenhuma divergência de **comportamento**: a F3 se comportou como a alternativa (b) recomenda, e o relatório F3 não afirma ter criado comando.

| Lacuna | Descrição | Gravidade |
|---|---|---|
| **L-DP06-1** (= **L-5** do F2-08 R1) | concessão **e** revogação não geram registro em `AuditLogService` (`grep` vazio em `Modules/Permissions`); a atribuição depende de `created_by`/`updated_by` da própria linha, que o *soft delete* do Laravel **não** reescreve | alta (produto, herdada) |
| **L-DP06-2** | o *payload* de `saveGroupPermissions` é interpretado como lista completa (`:167-170`) — envio parcial revoga em massa, sem confirmação nem auditoria | alta (produto, herdada) |
| **L-DP06-3** | **não** existe procedimento versionado de "revogar as duas concessões de uma empresa" (nem comando, nem receita no runbook) | média |

---

## 7. Matriz consolidada de avaliação

### 7.1 As três decisões lado a lado

| Decisão | Classe | Comportamento implementado hoje | Recomendação do F2-08 R1 | Evidência | Lacuna principal | **Proposta da Engenharia** |
|---|---|---|---|---|---|---|
| **DP-SC-03** — gestor renomeado | **B** | renomeado **sai** do universo de concessão (o nome é condição **necessária**); concessão anterior **não** é revogada; sem contador dedicado | **(a) aceitar** — concessão manual em Perfis *(alternativa (b) rejeitada: reabre RK-01)* | `T-MG-10` (:573), `T-MG-04` (:363), `T-MG-03` (:332), `T-MG-11` (:598) | **L-DP03-1** (sem contador) e **L-DP03-3** (`duplicateGroup` copia linhas sem guard/auditoria) | **APROVAR (a)** |
| **DP-SC-04** — nome protegido + template estrangeiro | **B** | **falha fechado**: 0 concessões + contador `managers_skipped_foreign_template` + anomalia `manager_foreign_template` no `warning` | **(a) falhar fechado e registrar** | `T-MG-06` (:409-431), **NC-3**, `T-MG-07` (:440-463), `T-PV-02` (:405), `T-PV-06` (:528) | **L-DP04-1** (log só com contadores globais, sem `company_id`) | **APROVAR (a)** |
| **DP-SC-06** — comando de remoção | **B** | **não existe** comando; `down()` vazio; remoção só por Perfis (`saveGroupPermissions`), exclusão de grupo ou `is_active = 0`; nada auditado | **(b) não criar** agora | `T-RB-01` (:235), `T-RB-02` (:270), `T-RB-03` (:319), `T-RB-06` (:487), `T-MG-09` (:515-565), **NC-8**, `T-PV-10` (:761) | **L-DP06-1** (= **L-5**: sem auditoria) e **L-DP06-2** (payload = lista completa) | **APROVAR (b)** |

**[FATO]** Nas três, o comportamento **já implementado** coincide com a alternativa recomendada pelo F2-08 R1. Nenhuma das três aberturas exige mudança de código: aprovar é **ratificar** o que existe e **fechar** a dúvida documental.

### 7.2 O que aconteceria com cada desfecho possível

| Desfecho | DP-SC-03 | DP-SC-04 | DP-SC-06 |
|---|---|---|---|
| **Aprovar a recomendação** | nada muda; runbook ganha a ficha *"gestor sem os escopos"* | nada muda; runbook ganha a consulta de localização | nada muda; runbook declara que **não há** comando |
| **Aprovar a alternativa rejeitada** | exige **M-C** (M-B já aplicada) + inversão de 5 casos + reabertura de RK-01 | exige segundo predicado de gestor, divergente do guard | exige comando novo **sem** auditoria — superfície administrativa sem demanda |
| **Não decidir** | documentação de operação fica ambígua | operação não distingue erro de estado esperado | operador improvisa `DELETE` (o que **R3**/**NC-8** mostram ser perigoso) |

---

## 8. Recomendação consolidada da Engenharia

**[RECOMENDAÇÃO — consolidada]**

1. **DP-SC-03 → aprovar a alternativa (a)**: o gestor renomeado **não** recebe concessão automática; a empresa concede em Perfis. Sustentação: o produto **já impede** renomear grupos de template `admin` (422) e o vocabulário é fechado (`T-MG-03`/`T-MG-10`). A alternativa (b) reabre **RK-01**.
2. **DP-SC-04 → aprovar a alternativa (a)**: falhar fechado **com** contador e anomalia. Sustentação: `T-MG-06` + **NC-3** provam que a falha fechada é **carga**; inferir gestor exigiria um segundo predicado divergente do guard.
3. **DP-SC-06 → aprovar a alternativa (b)**: **não** criar comando de remoção nesta fase. Sustentação: não há demanda; `down()` vazio (`T-RB-01`/`T-RB-02`) e `T-MG-09`/`NC-8` mostram que remoção tem semântica própria (linha *trashed*) que um comando improvisado violaria. Remoção continua sendo ato em Perfis + `is_active = 0`.

**[RECOMENDAÇÃO — condicional]** Aprovar as três **com três condições** de rastreabilidade, nenhuma delas de código:

| # | Condição | Motivo |
|---|---|---|
| C-1 | emitir o **runbook de falha fechada** (**H-02**) com as fichas de DP-SC-03/04/06 | as três decisões só são seguras na operação se o socorro for escrito; hoje o runbook **não existe versionado** (L-DP04-2, L-DP06-3) |
| C-2 | ratificar **DV-01 / SD-01** (mecanismo de criação dos escopos: migration × `CoreModuleSeeder`) **antes** de homologar a F3 | o ARQ-02 R2 (aprovado) prescreve `CoreModuleSeeder` e declara a "migration de navegação" desnecessária; a F3 entregou por migration e **não** tocou o seeder (`F3-P04`). Sem ratificação, o critério de aceite do ARQ-02 `:2217` fica **não cumprido** na letra, embora cumprido no comportamento |
| C-3 | autorizar **uma** revisão documental posterior do `GRAF-COM-B1-F3-relatorio.md` (§9: `F3-P01` → encerrada) e do `GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` (§2.3 cenário 4: **DV-02**) | nesta rodada ambos são **imutáveis** por SPEC §5; sem a revisão, dois documentos versionados seguem contradizendo o estado decidido |

**[INFERÊNCIA]** C-1/C-2/C-3 são **documentais**. Nenhuma delas exige migration, alteração de código ou novo teste — logo aprová-las não reabre a F3.

---

## 9. Divergências documentais e STOPs

> **[R1]** Esta seção registra o estado **da R0**. As duas divergências que viraram STOP foram **decididas e fechadas** — ver **§14.2**: **DV-01/SD-01** resolvida por **R-1** e **DV-03/SD-02** pela convenção **F3-SC** × **F3-CF**. **DV-02** foi corrigida na **R2** do `GRAF-COM-B1-F2-08` (`R2-01`/`R2-02`) e **DV-04** foi resolvida pela **R2** do `GRAF-COM-B1-F3-relatorio.md` (H-01).

**[FATO]** Cinco divergências/lacunas documentais foram encontradas nesta rodada. **Nenhuma** delas é divergência de **código**: o comportamento implementado confere com o que a F3 executou. Todas são **documentais** — documentos versionados que se contradizem entre si, ou com o código.

### 9.1 Quadro geral

| ID | Divergência | Entre | Bloqueia homologação? | Encaminhamento |
|---|---|---|---|---|
| **DV-01** | **mecanismo** de criação dos dois escopos: `CoreModuleSeeder` × migration em `migrations-core` | **ARQ-02 R2** × **F3 R1** | **SIM** → **SD-01** | decisão do Gerente (§9.2) |
| **DV-02** | premissa do cenário 4 de §2.3 (*"P-1/P-2 não travam esse grupo"*) — o guard trava por template | **F2-08 R1** × código | **não** | **H-04** (revisão autorizada) |
| **DV-03** | a sigla **"F3"** designa duas fases distintas nas duas linhagens de documento | **ARQ-02 R2** × **linhagem F2-08/F3** | **SIM** → **SD-02** | ratificação de nomenclatura (§9.3) |
| **DV-04** | `F3-P01` encerrada **aqui**, mas ainda **aberta** no relatório F3 R1 | este documento × **F3 R1** | **não** (efeito da SPEC §5) | **H-01** |
| **DV-05** | terceiro escopo `commercial.pricing_policies` (F6) não provisionado — e o catálogo de slugs congelado em **24** | **ARQ-02 R2** (§F6) × **F3 R1** | **não** (fase futura) | **H-07** |

### 9.2 **SD-01 — STOP: mecanismo de criação dos escopos (DV-01)**

**[FATO] O que o ARQ-02 R2 (documento aprovado) prescreve:**

| Ponto | Linha | Conteúdo |
|---|---|---|
| **D-B1-07** (decisão **APROVADA**) | `:1162`, `:2145` | *"duas funcionalidades novas no `CoreModuleSeeder` (no bloco `'commercial' =>` de :182-186 …)"* |
| plano de arquivos | `:1672` | *"`CoreModuleSeeder` — duas linhas novas após :183-185"* |
| decisão de mecanismo | `:1674` | *"**Migration de navegação: desnecessária**, pelas razões acima"* |
| critério de aceite | `:2217` | fase **F3** do ARQ-02: *"T-CF + testes de permissão; **`D-B1-07` no `CoreModuleSeeder`**"* |

**[FATO] O que foi entregue pela F3 R1:**

| Ponto | Evidência | Conteúdo |
|---|---|---|
| escopos criados por **migration** | M-A `2026_11_04_120000_provision_commercial_cost_scopes_navigation.php` | cria/atualiza `commercial.configurations` e `commercial.cost_rules` como **módulos** level 3 sob `commercial` |
| `CoreModuleSeeder` **não** tocado | `CoreModuleSeeder.php:182-186` (verificado: só `customers`, `catalog`, `categories`) | `grep` por `commercial.configurations`/`commercial.cost_rules` no seeder: **0** ocorrências |
| pendência declarada | **F3-P04** (`GRAF-COM-B1-F3-relatorio.md:389`) | *"`CoreModuleSeeder` **não** cria os escopos (§3.4): `db:seed` isolado, sem `migrate`, deixa o catálogo sem eles"* |

**[FATO] Consequências observáveis:**

1. `php artisan gpros:provision-core` usa `CoreProvisionSeeder` (`ProvisionCoreCommand.php:62`) ⇒ **não** cria os dois escopos; ambiente provisionado por essa via (o caminho documentado em `AGENTS.md`) fica **sem** eles até rodar `migrate`.
2. `php artisan db:seed --class=CoreModuleSeeder` isolado ⇒ **não** cria os escopos — é o próprio texto de `F3-P04`.
3. O critério de aceite `ARQ-02:2217` fica **não cumprido na letra**; o comportamento (slugs existem, gestor recebe) está cumprido.
4. **Fonte dupla de verdade para o futuro:** se a F6 seguir o ARQ-02 (`:1703`, `:1063`), o terceiro escopo (`commercial.pricing_policies`) nascerá no **seeder**, enquanto os dois primeiros nasceram por **migration** — mecanismos diferentes para o mesmo tipo de objeto no mesmo módulo.

**[INFERÊNCIA]** Não é erro de execução: a F3 argumentou o mecanismo (catálogo por migration, `F3-P04` registrado) e o ARQ-02 R2 argumentou o oposto (`:1674`). São duas decisões de engenharia **incompatíveis**, ambas registradas — logo a escolha **é do Gerente**, não da Engenharia.

**[RECOMENDAÇÃO]** Ratificar **um** dos três caminhos, com efeito declarado, **antes** de homologar a F3:

| Opção | O que exige | Efeito |
|---|---|---|
| **R-1** — manter a **migration** (estado atual) | emenda ao **ARQ-02** (`:1162`, `:1672`, `:1674`, `:2217`) + decisão de que a **F6** provisiona `commercial.pricing_policies` **também** por migration | mecanismo único; catálogo versionado. Exige revisão autorizada do ARQ-02 |
| **R-2** — seguir o **ARQ-02** (seeder) | reversão da criação por migration **ou** aceitar dupla criação idempotente (migration + seeder) + nova rodada de código | cumpre `:2217` na letra; cria risco de divergência entre os dois caminhos |
| **R-3** — dupla criação **deliberada** | rodada de código + casos novos | elimina o cenário "`db:seed` sem `migrate`"; custo: dois donos do mesmo catálogo |

**[FATO] STOP acionado:** a Engenharia **não** escolhe entre R-1/R-2/R-3 nesta rodada — a escolha altera documentos **aprovados** e, em R-2/R-3, exige código novo. Registrado como **SD-01**, **bloqueando** o fechamento da homologação da F3.

### 9.3 **SD-02 — STOP: a sigla "F3" nomeia duas fases distintas (DV-03)**

| Linhagem | O que "F3" significa | Estado |
|---|---|---|
| **ARQ-02 R2** (`:1688`, `:2217`) | *"configuração do item (serviços, requests, rotas, permissões)"* — fase do **B1 comercial** | **não iniciada** |
| **linhagem F2-08 → F3** | provisionamento dos dois escopos de custo (M-A/M-B) — fundação de permissões | **entregue** (`31/31`) |

**[INFERÊNCIA]** Com dois documentos versionados usando "F3" para coisas diferentes, existe risco real de leitura de que *"a F3 do B1 está concluída"* — quando a F3 do **ARQ-02** (configuração do item) **não começou**. O risco é de **governança de fase**, não de código.

**[RECOMENDAÇÃO]** Adotar sufixo de linhagem nas referências futuras — **F3-SC** (segurança/provisionamento, esta entrega) e **F3-CF** (configuração do item, ARQ-02) — registrando a convenção na próxima revisão do ARQ-02. **[FATO] STOP** de nomenclatura acionado (**SD-02**): não cabe à Engenharia renomear fases de documento aprovado sem ratificação.

### 9.4 DV-02, DV-04 e DV-05 (sem STOP)

| ID | Registro | Gravidade |
|---|---|---|
| **DV-02** | §4.6 — premissa do cenário 4 do F2-08 R1 não sustentada pelo código (o guard trava por **template**, não só por nome). **Reforça** a recomendação (a) de DP-SC-03 | média — corrigir em **H-04** |
| **DV-04** | §2.2 — `F3-P01` encerrada neste documento e ainda aberta no relatório F3 R1 (imutável por SPEC §5). Não é erro: é leitura conjunta obrigatória até **H-01** | baixa |
| **DV-05** | os dois escopos existem, mas o terceiro do B1 (`commercial.pricing_policies`, ARQ-02 `:1063`/`:1703`) **não**; e o catálogo está congelado em **24** slugs em `BusinessDomainLegacyRemovalTest` (T-SC-08) — precisará ir a **25** quando a F6 chegar | baixa (fase futura) |

### 9.5 Por que nenhuma divergência foi "resolvida por presunção"

**[FATO]** Esta rodada **não** editou o ARQ-02, o F2-08 nem o F3-relatório; **não** criou emenda; **não** escolheu mecanismo (R-1/R-2/R-3). Cada divergência ficou **registrada com as duas posições**, e as que exigem escolha foram elevadas a **STOP** (SD-01, SD-02). É a postura que a SPEC §6 exige — *"registrar o problema e acionar STOP, sem presumir decisões"*.

---

## 10. Pendências remanescentes para a homologação

**[FATO]** Estas pendências **não** foram resolvidas nesta rodada (SPEC §5 proíbe). Condicionam a homologação da F3 — e nenhuma é reabertura de `DP-SC-01/05/07`.

| ID | Pendência | Origem | Gravidade | Bloqueia |
|---|---|---|---|---|
| **H-01** | revisão autorizada do `GRAF-COM-B1-F3-relatorio.md` para refletir `F3-P01` **encerrada** (§2.2) e retirar a citação no veredito `:426` | DV-04 | baixa | rastreabilidade documental |
| **H-02** | **runbook de falha fechada** — socorro para DP-SC-03 (gestor sem escopos), DP-SC-04 (template estrangeiro, com a consulta de §5.6) e DP-SC-06 (onde se revoga) | L-DP04-2, L-DP06-3 | **alta** | homologação operacional |
| **H-03** | casos de reforço: renomear gestor **já concedido** e reexecutar M-B; contador de estrangeiros em `2`; anomalia convivendo com concessões na mesma execução | L-DP03-2, L-DP04-3 | baixa | rigor da prova |
| **H-04** | revisão autorizada do F2-08 R1 §2.3 cenário 4 (premissa de P-1/P-2) — DV-02 | DV-02 | média | consistência documental |
| **H-05** | **`F3-P02`** — aplicar as migrations em ambiente real é **ato de deploy**: conferir no log `gpros.provision.commercial_navigation` os contadores esperados (2 criados, 0 reativados) | F3-P02 | alta | ativação do catálogo |
| **H-06** | **`DP-SC-05` sem caso dedicado**: nenhum teste coloca gestor **inativo** na base no momento da concessão (a decisão está implementada por ausência de filtro, mas é prova **estrutural**) | DP-SC-05 | média | prova da decisão de classe A |
| **H-07** | **`commercial.pricing_policies`** (terceiro escopo, F6) não provisionado; `T-SC-08` precisará ir de **24 → 25** slugs | DV-05 | baixa | fase F6 |
| **H-08** | **`F3-P05`** — nenhum controle negativo ataca explicitamente a **camada 2** (`group_template_permissions`); **`F3-P06`** — sem teste de **concorrência** (duas aplicações simultâneas) | F3-P05, F3-P06 | baixa | rigor de NC |
| **H-09** | **`F3-P07`** — entrega **sem commit**; **`F3-P08`** — as 13 evidências de `docs/reports/evidence/GRAF-COM-B1-F3/` são `*.log` e caem em `.gitignore:62` (não versionadas) | F3-P07, F3-P08 | média | rastreabilidade/auditoria |
| **H-10** | **`F3-P03`** — nenhuma tela consome os dois escopos (`route NULL` de propósito); a navegação nasce na fase de UI | F3-P03 | baixa | fase de frontend |

**[FATO — achado novo] `H-06`**: a decisão de classe A **DP-SC-05** está implementada (a consulta não filtra `is_active`) e é **verificável por leitura**, mas **nenhum** dos 31 casos exercita gestor inativo — a prova é **estrutural**, não comportamental. Não invalida o aceite (a decisão é sobre **não** filtrar), mas reduz a cobertura declarada.

**[FATO]** `H-02` é a pendência de maior gravidade da lista: as três decisões de classe B só são **operacionalmente** seguras se o socorro estiver escrito — hoje o runbook **não existe versionado** (L-DP04-2, L-DP06-3).

---

## 11. Estado do repositório e integridade

### 11.1 O que foi criado nesta rodada

| Ação | Arquivo | Linhas |
|---|---|---|
| **criação** | `docs/reports/GRAF-COM-B1-F3-02-fechamento-decisoes.md` | **622** linhas / **57** títulos |

### 11.2 O que **não** foi tocado

**[FATO]** Nenhum arquivo de `backend/`, `frontend/`, `infrastructure/`, `docs/reports/` (além do novo), `AGENTS.md`, `composer.json`, `package.json`, `.env`, `migrations-core` ou seeder foi criado, alterado ou removido. Não houve `git add`, `git commit`, `git push`, `git checkout`, `git restore`, `php artisan`, `phpunit`, `npm`, `next build` nem qualquer comando que escreva em banco.

### 11.3 Integridade dos três documentos consultados

**[FATO]** `sha256` coletado **antes** da redação e conferido **depois** (§12.3):

| Documento | `sha256` (antes = depois) |
|---|---|
| `GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` | `26d056db97ecd8a5d983187b369f172cfeafdda952a9720f66ac09bfe8007bd8` |
| `GRAF-COM-B1-F3-relatorio.md` | `98517c4a58931f698cbd6a85f2e2631ae6c61ac9304ae28fcbb03e98642d99d8` |
| `GRAF-COM-B1-ARQ-02.md` | `da27bb4d9789d6c6b75383962811c464181dc4836fb9a61d3576e6ad2d6a6e11` |
| `AGENTS.md` (raiz do repo) | `3b37e067ad1a780b5d6da47a9781497db46e49e26dea48c0f1ef29325988f697` |

### 11.4 Estado do Git

**[FATO]** `git status --porcelain` tinha **199** entradas **antes** desta rodada (herdadas de entregas não commitadas anteriores) e passou a **200** depois, sendo a diferença exatamente **1** linha `??` — o documento novo. **Nenhuma** entrada pré-existente mudou de estado (nem `M`, nem `D`, nem `R`). **Não** foi feito commit (a SPEC não autoriza) — mesma situação de `F3-P07`.

---

## 12. Veredito

### 12.1 **AGUARDANDO DECISÃO DO GERENTE** — *estado da R0, superado por §14*

> **[R1]** Esta seção descreve o estado **no momento da R0**. As decisões foram recebidas e estão registradas em **§14**; a tabela abaixo fica preservada como registro histórico do que estava pendente, não como estado atual.

| Frente | Situação |
|---|---|
| **Registro das 3 decisões de classe A** (DP-SC-01/05/07) | **CONCLUÍDO** (§2.1) — com implementação e evidência conferidas no código |
| **Encerramento documental de `F3-P01`** | **CONCLUÍDO** (§2.2) — `ENCERRADA`; o relatório F3 R1 permanece imutável por SPEC §5 (H-01) |
| **Avaliação das 3 decisões de classe B** (DP-SC-03/04/06) | **CONCLUÍDA nos 6 campos exigidos** (§4–§6, consolidada em §7) |
| **Proposta de aprovação das 3 de classe B** | **APRESENTADA, NÃO DECIDIDA** (§8) — veredito **AGUARDANDO DECISÃO DO GERENTE** |
| **Divergências documentais** | **REGISTRADAS** (§9) — 2 elevadas a **STOP** (**SD-01**, **SD-02**) |

### 12.2 O que exatamente está pendente de decisão

| # | Item | O que o Gerente decide |
|---|---|---|
| 1 | **DP-SC-03** | aprovar **(a)** — gestor renomeado **não** recebe concessão automática (*recomendação da Engenharia*) |
| 2 | **DP-SC-04** | aprovar **(a)** — falhar fechado **com** contador e anomalia (*recomendação da Engenharia*) |
| 3 | **DP-SC-06** | aprovar **(b)** — **não** criar comando de remoção nesta fase (*recomendação da Engenharia*) |
| 4 | **SD-01 / DV-01** | escolher **R-1** (manter migration), **R-2** (seguir o seeder) ou **R-3** (dupla criação) — **bloqueia** a homologação |
| 5 | **SD-02 / DV-03** | ratificar a convenção **F3-SC** × **F3-CF** |
| 6 | **C-1** | autorizar a emissão do runbook de falha fechada (**H-02**) |
| 7 | **F3-P07 / H-09** | autorizar (ou não) o commit da F3 |

### 12.3 Confirmações desta rodada (verificadas, não presumidas)

**[FATO]** As afirmações abaixo foram **conferidas por comando** ao final da redação:

1. `sha256` dos três documentos consultados e do `AGENTS.md` **idênticos** aos coletados antes (§11.3).
2. `git status --porcelain` = **200** entradas, contra **199** antes — diferença de **exatamente 1** (`?? docs/reports/GRAF-COM-B1-F3-02-fechamento-decisoes.md`); nenhuma entrada pré-existente alterada.
3. Nenhum comando de banco, migration, suíte, build ou deploy executado — o único processo externo foi leitura (`read`/`grep`/`wc`/`sha256sum`/`git status`).
4. `CoreModuleSeeder.php:182-186` (bloco `'commercial' => [...]`) lista **3** funcionalidades — `commercial.customers` (`:183`), `commercial.catalog` (`:184`) e `commercial.categories` (`:185`) — e **não** contém os dois slugs de custo (base de **DV-01**).
5. `Modules/Permissions` **não** referencia `AuditLog` (`grep` = **0** ocorrências) (base de **L-DP06-1 = L-5**).
6. `backend/app/Console/Commands` só toca `group_module_permissions` em `ProvisionCoreCommand.php:100`, para **contar** linhas do grupo (base de **DP-SC-06 (b)**: não existe comando de remoção).
7. `PermissionService::guardAdministratorGroup` (`:355-363`) aborta **422** por template `admin` **ou** nome protegido, e é chamado em `:56`/`:70` (base de **DV-02**).

### 12.4 Ordem sugerida dos próximos passos

**[RECOMENDAÇÃO]**

1. **Decidir as três de classe B** (§12.2 itens 1–3) — não exige código nem rodada nova.
2. **Ratificar SD-01** (mecanismo dos escopos) e **SD-02** (nomenclatura de fase).
3. **Autorizar H-02** (runbook de falha fechada) e **H-01/H-04** (as duas revisões documentais).
4. **Autorizar o commit** da F3 (`F3-P07`) e a conversão das evidências `*.log` (`F3-P08`) — ou aceitar explicitamente a não versionagem.
5. **Deploy** (`F3-P02`/H-05) com conferência dos contadores no log `gpros.provision.commercial_navigation`.
6. Só então **abrir a fase de UI** que consome os dois escopos (`F3-P03`/H-10).

---

## 13. Encerramento

**[FATO]** Esta é uma entrega **exclusivamente documental**: **1** arquivo criado, **0** arquivos de código alterados, **0** migrations, **0** acessos a banco, **0** commits. As três decisões de classe **A** estão **registradas como aprovadas** e a pendência `F3-P01` está **encerrada documentalmente**; as três de classe **B** estão **avaliadas e propostas**, **não** decididas.

**[FATO]** **STOP** acionado nos itens **SD-01** e **SD-02** (§9), que exigem decisão do Gerente antes de qualquer homologação da F3. Nenhuma decisão foi presumida; nenhum documento herdado foi alterado para "acomodar" a conclusão.

**Veredito final (R0): AGUARDANDO DECISÃO DO GERENTE.**

---

## 14. Registro das decisões do Gerente (R1)

**[FATO]** As decisões pendentes em §12.2 foram **recebidas**. Esta seção apenas **registra** o que foi decidido e **fecha** os dois STOPs documentais de §9 — **não** reescreve a análise das §4–§8 (preservada como estava) nem altera qualquer conclusão da R0.

### 14.1 Aprovações registradas

| # | Decisão | Desfecho **aprovado** | Recomendação da Engenharia | Confere? | Efeito registrado |
|---|---|---|---|---|---|
| 1 | **DP-SC-03** (classe B) | **(a)** — gestor renomeado por fora **não** recebe concessão automática; a concessão é **ato autorizado via API de permissões**, não rotina | (a) | **sim** | o cenário 4 fica **falha fechada na UI** e operacionalmente coberto pelo runbook — **§3.3** (travado) e **§7.5** (caminho via API) (`GRAF-COM-B1-F3-SC-runbook-operacional.md`) |
| 2 | **DP-SC-04** (classe B) | **(a)** — nome protegido com template estrangeiro **falha fechado**, com contador e anomalia nomeada no log | (a) | **sim** | `manager_foreign_template` continua observável; o socorro é o runbook — **§3** (diagnóstico/ação) e **§7.5** (grupo travado) —, não concessão automática |
| 3 | **DP-SC-06** (classe B) | **(b)** — **não** criar comando de remoção nesta fase; remoção só com pedido real | (b) | **sim** | `rollback` **não** é caminho de reversão (runbook **§8**); reversão funcional é `is_active = 0` + snapshot (§6/§7) |
| 4 | **DP-SC-01 / DP-SC-05 / DP-SC-07** (classe A) | já registradas em **§2.1** como aprovadas | (b)/(a)/(a) | **sim** | `F3-P01` **ENCERRADA** (§2.2) |
| 5 | **SD-01 / DV-01** (STOP) | **R-1** — manter a criação dos escopos por **migration de provisionamento** em `migrations-core` (não pelo `CoreModuleSeeder`; não dupla criação) | R-1 | **sim** | mecanismo propagado ao `GRAF-COM-B1-ARQ-02` **R3** (§9.6, `D-B1-07`, §17.1) |
| 6 | **SD-02 / DV-03** (STOP) | ratificada a convenção **F3-SC** (M-A/M-B, esta entrega) × **F3-CF** (configuração do item, fase futura) | ratificar | **sim** | nenhum documento herda ambiguidade de sigla; `GRAF-COM-B1-F3-relatorio.md` passa a citar a fase como **F3-SC** |

**[FATO]** Com isso, as **seis** decisões de classe **A** e **B** de `GRAF-COM-B1-F2-08` §7 estão **decididas**. Segue **não decidida** apenas **DP-SC-02** (classe **C**, `ManagerGroups` unificado), que **não** bloqueia F3 nem o merge.

### 14.2 Encerramento dos STOPs

| STOP | Situação anterior | Situação após R1 | O que permitiu fechar |
|---|---|---|---|
| **SD-01** | ABERTO — duas posições registradas (migration vs. seeder), decisão do Gerente | **FECHADO** | escolha de **R-1**; a evidência de que o artefato entregue já era o previsto (§9.2, `DV-01`) |
| **SD-02** | ABERTO — "F3" nomeava duas fases | **FECHADO** | ratificação de **F3-SC** × **F3-CF** (§9.3, `DV-03`) |

### 14.3 Efeito sobre as pendências de homologação (§10)

| ID | Efeito da R1 |
|---|---|
| **H-01** | **EXECUTADA em R2** do `GRAF-COM-B1-F3-relatorio.md`: `F3-P01` marcada **ENCERRADA** (§9) e veredito atualizado para **CONCLUÍDO (R2)** (§10) — a citação de `:426` deixou de existir |
| **H-02** | **ATENDIDA** pelo runbook `GRAF-COM-B1-F3-SC-runbook-operacional.md` (§3 intervenção, §6 desativação funcional, §7 snapshot + **§7.5** grupo travado, §8 reversão) |
| **H-04** | **ATENDIDA em R2** do `GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md`: cenário 4 corrigido (`R2-01`/`R2-02`), com o novo §0.6 |
| **H-05 … H-10** | **inalteradas** — são de deploy, prova adicional, commit e fase de UI; nenhuma depende de decisão |
| **H-03, H-06, H-08** | **inalteradas** — continuam como rigor de prova (casos de reforço, prova comportamental de DP-SC-05, NC da camada 2/concorrência) |

### 14.4 Confirmação de escopo da R1

**[FATO]** Esta revisão **não** alterou código, teste, migration, seeder, dependência, `frontend/` ou infraestrutura; **não** executou `migrate`, banco, suíte, build, roteiro, commit, push ou deploy. Os artefatos da rodada **F3-03** são **este documento** (R1) e o runbook operacional `GRAF-COM-B1-F3-SC-runbook-operacional.md` (R0, criado na mesma rodada); o conteúdo das §1–§13 permanece o da R0, incluindo as contagens de `sha256` e o estado do Git de §11, que descrevem **aquele** momento e não foram remedidos.

**Veredito final (R1): DECISÕES RECEBIDAS E REGISTRADAS — sem pendência de decisão de classe A ou B; `F3-P01` encerrada, SD-01 e SD-02 fechadas.**

