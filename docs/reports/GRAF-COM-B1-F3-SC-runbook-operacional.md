# GRAF-COM-B1 · F3-SC — RUNBOOK OPERACIONAL DAS PERMISSÕES DO CUSTO COMERCIAL

**Produto:** GPROS Gráfica · **Módulo:** Comercial × Permissões (Perfis/matriz) · **Fase:** **F3-SC** (segurança e provisionamento dos escopos comerciais)
**SPEC de origem:** **GRAF-COM-B1-F3-03** (§5) — alinhamento documental das cinco decisões gerenciais
**Natureza desta entrega:** **documentação operacional** — nenhum código, migration, dependência, banco ou dado é alterado por este documento
**Público:** suporte técnico, operação (deploy) e revisão gerencial
**Data:** 5 de novembro de 2026

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-F3-SC-runbook-operacional.md` |
| Revisão | **R1** — correção documental dos defeitos **D-01…D-11** da auditoria **F3-SC-R01** (2026-11-05), sob a SPEC **F3-SC-R02**. R0 preservado em §0.3 |
| Entrada | `GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` (**R2**: §2.3, §3.3 R1–R8, §3.4/A2, §4.2 P2–P7, §4.3, §4.4), `GRAF-COM-B1-F3-02-fechamento-decisoes.md` (**R1**: §2, §5–§8, §14), `GRAF-COM-B1-F3-relatorio.md` (**R2**), as duas migrations de provisionamento em `backend/database/migrations-core/` e, na R1, a **auditoria F3-SC-R01** (D-01…D-11) |
| Escopo funcional | os dois escopos **`commercial.configurations`** ("Configurações de item") e **`commercial.cost_rules`** ("Regras de custo"), provisionados por **M-A** (`2026_11_04_120000_provision_commercial_cost_scopes_navigation.php`) e **M-B** (`2026_11_04_120100_provision_commercial_cost_rules_permissions.php`) |
| Saída | **9 fichas operacionais** (§1–§9), incluindo **§1.6** (herança de permissões), **§7.5** (grupo travado na UI), **§7.6** (grupo inativo) e **§7.7** (autorização da API de permissões); gabarito de valores esperados (§10) e limites explícitos (§11) |
| Estado | **R1 EMITIDA** — D-01…D-11 corrigidos, com §1.6, §7.6 e §7.7 acrescentadas; aguardando homologação do Gerente (pendência **F3-SC-R01** de §11.2, que é *homologação* e não se confunde com a auditoria de mesmo nome) |

### 0.1 Regras de segurança — valem para **todas** as fichas

| Regra | Conteúdo |
|---|---|
| **R-0.1** | **Todo diagnóstico é somente leitura.** Todas as consultas de diagnóstico deste documento são `SELECT` (com `LEFT JOIN`/`COUNT`/subconsulta). As **duas únicas** instruções de escrita do texto são os `UPDATE` de **§6.3** e **§6.5**, marcados **ESPECIFICADO** — não são rotina de suporte e só se executam como ato gerencial autorizado, com snapshot (§8.3) e registro (§9). A lista de comandos proibidos aparece em **§8.1** apenas como proibição. Nenhuma ficha contém `INSERT`, `DELETE`, `ALTER`, `DROP` ou `TRUNCATE` para o operador executar |
| **R-0.2** | **`migrate:rollback` não é reversão funcional.** O `down()` de M-A e de M-B é **vazio de propósito** (F2-08 §3.3/R1): reverter o *batch* não desfaz nada e, no caso de M-A, apagar os módulos destruiria por FK as concessões feitas por ato administrativo. `migrate:fresh`, `migrate:refresh` e `db:wipe` são **proibidos** |
| **R-0.3** | **Proibido apagar linhas** de `group_module_permissions`, `group_template_permissions` ou `modules`. O unique `uq_group_module_permissions_group_module` **não inclui `deleted_at`**: uma linha removida logicamente continua ocupando a chave e bloqueia qualquer reinserção da mesma dupla `(group_id, module_id)` |
| **R-0.4** | **`saveGroupPermissions` interpreta o payload como lista completa.** Toda gravação em Perfis revoga (*soft delete*) as permissões do grupo **que não vierem** no payload. **Exceção importante:** payload **vazio** (`{"permissions": []}`) ou sem a chave `permissions` é **rejeitado com 422** pela validação e **nada** é gravado — "revogar tudo" não é possível por omissão (§7.1). Capturar o snapshot (ficha 7) **antes** de qualquer alteração de perfil é obrigatório |
| **R-0.5** | **Os logs de M-A/M-B são globais** e **não contêm `company_id`** (L-DP04-1). Eles provam *que* o provisionamento rodou e *quantas* linhas tratou; **não identificam** empresa, grupo nem usuário. Para atribuir a uma empresa, use as consultas de banco (§1–§3) |
| **R-0.6** | Os dois escopos nascem com **`route = NULL`** de propósito: **não** publicam item de menu. **Ausência de item no menu não é sintoma** de permissão faltando |
| **R-0.7** | Toda escrita em ambiente real (aplicar migration, desativar escopo, conceder, revogar, alterar `groups`/`group_templates`) é **ato gerencial autorizado** — ver **§9**. Suporte executa apenas `SELECT` |
| **R-0.8** | Nunca colar credenciais de banco, `APP_KEY`, tokens ou dumps em chamados, tickets ou neste documento (`AGENTS.md`: credenciais geradas ficam fora do repositório) |
| **R-0.9** | Preferir um usuário MySQL **somente leitura** para as consultas; se usar o usuário da aplicação, **não** encadear comandos e **não** usar `--force`. As consultas têm `LIMIT` para não varrer bases grandes |

### 0.2 Como executar as consultas

Qualquer cliente MySQL 8 serve (as consultas usam `LOWER()`, `LEFT JOIN` e `COUNT`). Exemplos de invocação — **somente leitura**.

**Sempre nomeie o projeto (`-p`) e o arquivo de compose (`-f`) do ambiente.** O Compose deriva o nome do projeto do diretório se `-p` for omitido; sem nomear, o comando pode atingir **outro** container do mesmo host e ler o **banco errado**:

| Ambiente | Projeto (`-p`) | Compose (`-f`) | Serviço / container do banco |
|---|---|---|---|
| **dev** (referência: `infrastructure/dev/README.md:98`) | `gpros-grafica-dev` | `infrastructure/dev/docker-compose.dev.yml` | `mysql` / `gpros_grafica_dev_mysql` |
| **produto** (raiz do repositório) | `gpros-grafica` | `docker-compose.yml` | `mysql` / `gpros_mysql` |
| **testes** (suítes oficiais) | `gpros-grafica-tests` | `infrastructure/tests/docker-compose.tests.yml` | `mysql` |

> No ambiente de **produto**, as credenciais vêm de um `.env` **local ao host** (`DB_ROOT_PASS`/`DB_PASS`, nunca versionado — comentário em `docker-compose.yml:50-57`); no **dev**, do `--env-file` fora do repositório. Nunca misture os dois projetos numa mesma sessão de diagnóstico.

```bash
# cliente local (host/porta expostos pelo compose)
mysql --host=<host> --user=<leitor> --database=<banco> --table -e "SELECT ..."

# ambiente de dev — projeto e compose oficiais; o arquivo de segredos fica FORA do repositório
export DC="docker compose -p gpros-grafica-dev -f infrastructure/dev/docker-compose.dev.yml \
  --env-file $HOME/.config/gpros-grafica-core/dev/env.dev"

# container do compose (MYSQL_PWD evita senha na linha de comando e o aviso do cliente)
$DC exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u"$MYSQL_USER" -D "$MYSQL_DATABASE" -e "SELECT ..."'
```

> **Nunca** rode `down -v` (§ `infrastructure/dev/README.md`): o volume `gpros_grafica_dev_mysql_data` carrega o banco de desenvolvimento. Diagnóstico não altera o ciclo de vida dos containers.

**[FATO]** Trocando os slugs nas consultas abaixo, as mesmas fichas servem ao terceiro escopo previsto (**`commercial.pricing_policies`**, F6) quando ele existir.

### 0.3 Histórico de revisões

| Revisão | Data | Conteúdo | Situação |
|---|---|---|---|
| **R0** | 2026-11-05 | primeira emissão: 9 fichas (§1–§9), gabarito (§10) e limites (§11), a partir de F2-08/R2, F3-02/R1, F3/R2 e das duas migrations | substituída pela R1 |
| **R1** | 2026-11-05 | **correção documental** dos defeitos **D-01…D-11** da auditoria **F3-SC-R01**, sob a SPEC **F3-SC-R02**. Onde a R0 descrevia **errado** o comportamento existente, o texto foi corrigido; onde o comportamento existente é um **risco**, ele foi registrado como risco (§1.6) — nenhuma decisão funcional nova e nenhuma alteração de código, teste, migration ou permissão | substituída pela R2 |
| **R2** | 2026-11-16 | **errata** `ERRATA ERR-01 — C-04`/`C-07` (SPEC `GRAF-COM-B1-F7-H2-D3-ERR-01`): **§4.4** e **§10** passam a descrever o comportamento **pós-`FIX-01`** (M-A bootstrappa a raiz e loga; M-B **lança** sem a raiz; gabarito dos cenários 3/4/5 corrigido) e **§5.4** ganha o conflito norma × seeder (`CoreProvisionSeeder` revive concessões revogadas). **Nenhuma** decisão funcional nova, **nenhum** código, migration ou permissão tocados; **§1.6** e **§11.2** **não** foram revisados (pertencem a `F3-SC-R06`/`R06-P01`, outra autorização) | vigente |

**IDs que não se confundem:** `F3-SC-R01` e `F3-SC-R02` identificam, aqui, **revisões do documento** (auditoria do R0 e esta correção). As pendências de §11.2 mantêm os IDs da R0 (`F3-SC-R01…R05`), ampliados com `R06…R08` na R1 — são **pendências**, não revisões.

**Mapa das correções (D-n → onde aparece na R1):**

| # | Defeito apontado na auditoria F3-SC-R01 | Correção na R1 |
|---|---|---|
| **D-01** | §7.5 afirmava que a matriz do gestor "normal" era editável; ela é **travada** sempre que o template é `admin` — que é o caso normal produzido por M-B | **§7.5** reescrita (predicado do cliente + tabela por caso); §3.4, §6.5, §7.3, §8.6 e §9 alinhados; **API de permissões** documentada como caminho existente, condicionado às autorizações que ela própria exige (**§7.7**) |
| **D-02** | a **herança de permissões** não estava documentada | **§1.6 nova** (ordem de resolução, 5 consequências e o risco **F3-SC-R06**); referências em §5.1 e §7.7 |
| **D-03** | grupos **inativos** não podem ser gerenciados por nenhum endpoint, e o runbook não dizia isso | **§7.6 nova** (todos os endpoints respondem **404**), §2.5 e §9/A-11 |
| **D-04** | §7.1 dizia que `payload vazio` "revoga todas"; a validação **rejeita com 422** e não grava nada | §7.1 (linha da tabela) e R-0.4 |
| **D-05** | a **autorização da API de permissões** não estava descrita | **§7.7 nova** (7 portões: sessão, empresa do token, senha, `users.perfis,update`, política de grupos, grupo ativo, payload) |
| **D-06** | fórmulas dos contadores de M-B erradas/incompletas | §4.3 (fórmulas, invariantes e a natureza **independente** de `managers_skipped_foreign_template`), §4.6 item 4 e §10 (notas de contagem + cenário 7) |
| **D-07** | condições de **adoção** de escopo pré-existente descritas pela metade | §4.5 (as **duas** condições de `assertCompatibleParent` e o que o `update` **não** reescreve) |
| **D-08** | R-0.1 dizia "sem exceção", mas o documento contém dois `UPDATE` especificados | R-0.1 (exceções nomeadas: §6.3 e §6.5) |
| **D-09** | comando Docker sem **projeto** nem arquivo de compose oficiais | §0.2 (tabela por ambiente + `-p`/`-f`/`--env-file`, conforme `infrastructure/dev/README.md:98`) |
| **D-10** | referência de linha errada para `isLocked` (`:55`) | §7.5 (`:54`; matriz desabilitada em `:194`, botão Salvar em `:204`) |
| **D-11** | `is_permissionable` não era verificado | §1.1 (coluna no `SELECT`, valor esperado e leitura do sintoma) e §4.5 |

---

## 1. Verificação dos dois escopos e das permissões concedidas

**Objetivo:** responder "os dois escopos existem, estão ativos, e quem os recebeu?".
**Efeito:** nenhum (somente leitura).

### 1.1 Camada 1 — catálogo de módulos (o que M-A criou)

```sql
-- somente leitura
SELECT m.id,
       m.slug,
       m.name,
       m.level,
       m.`order`,
       m.route,
       m.is_active,
       m.is_permissionable,
       p.slug  AS parent_slug,
       p.level AS parent_level
FROM modules m
LEFT JOIN modules p ON p.id = m.parent_id
WHERE m.slug IN ('commercial.configurations', 'commercial.cost_rules')
ORDER BY m.`order`;
```

**Esperado (saudável):** **2 linhas**, `parent_slug = commercial`, `parent_level = 2`, `level = 3`, `route IS NULL`, `is_active = 1`, `is_permissionable = 1`, `order` = 4 (`commercial.configurations`) e 5 (`commercial.cost_rules`).

| Sintoma | Leitura | Ação |
|---|---|---|
| 0 linhas | M-A não foi aplicada neste banco | conferir `migrations` (§1.5); aplicar é **ato de deploy** (§9) |
| 1 linha só | aplicação interrompida no meio — **não** deveria ocorrer: `up()` roda em `DB::transaction` | escalar para engenharia; **não** inserir a linha faltante à mão |
| `route` preenchida | alguém publicou menu para o escopo — não é o desenho de F3-SC | registrar; a UI só nasce em F3-CF (`F3-P03`) |
| `is_active = 0` | escopo **funcionalmente desativado** (reversão de §6) | **não** reativar por SQL: reexecutar M-A **não** reativa (`R6`, `modules_reactivated = 0`). Ver §6 e §9 |
| `parent_slug` ≠ `commercial` | inconsistência de catálogo — M-A **falharia** aqui (`assertCompatibleParent`, P5b) | escalar; ver §4.6 |
| `is_permissionable = 0` | dois cenários possíveis: (a) a linha foi **adotada** por M-A e o `update` **não** reescreve a coluna (§4.5), (b) a coluna ficou `0` por outra origem | registrar e escalar para engenharia; **não** corrigir por SQL. **Não revoga acesso**: `hasPermission` não lê a coluna e `permissionMatrixModules` só a usa em módulos de **nível 2** (`:228`) — a exibição de um `level 3` depende do **pai** (`commercial`), não desta coluna (`:231-241`) |

**[FATO]** M-A grava `is_permissionable = true` **somente na inserção** (`up()`, ramo `else`); o ramo de atualização escreve apenas `name`, `route`, `icon`, `order` e `updated_at`. Por isso a coluna integra esta ficha de verificação: um escopo **adotado** pode chegar aqui com `0` e passar despercebido se não for consultado.

### 1.2 Camada 2 — template `admin` (`group_template_permissions`)

```sql
-- somente leitura
SELECT t.slug AS template_slug,
       t.name AS template_name,
       m.slug AS module_slug,
       gtp.can_view, gtp.can_create, gtp.can_update, gtp.can_delete
FROM group_template_permissions gtp
JOIN group_templates t ON t.id = gtp.group_template_id
JOIN modules m ON m.id = gtp.module_id
WHERE t.slug = 'admin'
  AND m.slug IN ('commercial.configurations', 'commercial.cost_rules')
ORDER BY m.slug;
```

**Esperado:** **2 linhas**, todas as flags `= 1` (M-B insere `can_* = true` nas quatro).

**[FATO]** Esta camada é *insert-if-absent* (**R5**): se a linha já existir, M-B **não** a altera. Uma linha com flag `0` **sobrevive** a novas execuções — reaplicar a migration **não** "conserta" a camada 2.

**[FATO]** Esta camada **não** é consultada em tempo de autorização: `PermissionService::hasPermission` (`:245-274`) lê **somente** `group_module_permissions` (linha do próprio módulo e, na falta dela, a do **pai**). O papel da camada 2 é outro: é o **modelo do template** usado por (a) `cloneActiveTemplatesToCompany` (`:276-306`), que **materializa** as linhas do template em `group_module_permissions` ao criar grupos a partir dele, e (b) o editor de templates do CPanel. Logo, ter a camada 2 correta **não** significa que um gestor existente enxerga o escopo — quem concede a ele é a **camada 3** (§1.3).

> **Achado operacional (F3-SC-A01):** se o template de slug `admin` **não existir** no banco, M-B **pula** a camada 2 **sem** anomalia nomeada (o `if ($adminTemplateId !== null)` não tem ramo `else`). O único sinal é **`template_rows = 0`** na linha `info` (§4). Diagnóstico: §1.2 sem linhas **+** `template_rows = 0` no log **+** nenhum registro com `slug = 'admin'` em `group_templates` ⇒ causa é a ausência do template, **não** falha de M-B.

### 1.3 Camada 3 — concessão ao gestor (G-4R), por empresa

```sql
-- somente leitura
SELECT c.id   AS company_id,
       c.name AS company,
       g.id   AS group_id,
       g.name AS group_name,
       g.is_active AS group_is_active,
       m.slug AS module_slug,
       gmp.can_view, gmp.can_create, gmp.can_update, gmp.can_delete,
       gmp.created_by,
       gmp.deleted_at
FROM groups g
JOIN companies c ON c.id = g.company_id
JOIN group_module_permissions gmp ON gmp.group_id = g.id
JOIN modules m ON m.id = gmp.module_id
WHERE g.deleted_at IS NULL
  AND m.slug IN ('commercial.configurations', 'commercial.cost_rules')
ORDER BY c.id, g.id, m.slug
LIMIT 500;
```

**Esperado:** uma linha por (grupo gestor **esperado** × escopo).

- `created_by IS NULL` ⇒ linha criada por **M-B** (a migration não tem ator humano).
- `created_by NOT NULL` ⇒ linha (re)gravada por **ato administrativo em Perfis** (§5.2).
- `deleted_at IS NULL` ⇒ concessão **viva**.
- **Gestor esperado** = `LOWER(g.name) IN ('admin','administrador')` **E** (`g.group_template_id` = template de slug `admin` **OU** `g.group_template_id IS NULL`) **E** `g.deleted_at IS NULL` (DP-SC-01, aprovada).
- Concessão **nunca** cruza tenants: `gmp.company_id` vem do próprio grupo.

### 1.4 Leitura pela API (o que a tela de Perfis mostra)

`GET /api/v1/groups/{id}/permissions` → `GroupController::permissions` (`:76-87`) devolve **a matriz** (`PermissionService::permissionMatrixForGroup`) — não a lista crua de linhas. A resposta de **escrita** (`saveGroupPermissions`) é que devolve `groupPermissions()`: **apenas linhas vivas** (`forCompany` + `SoftDeletes`), de **todos** os módulos do grupo, não só dos escopos de custo.

- **A API não enxerga concessões revogadas** (§5): ausência na resposta **não** prova que a linha nunca existiu.
- A matriz lista **somente módulos com `is_active = 1` e `level <= 3`** (`:184-192`) — escopo desativado **desaparece da tela** (sintoma de §6, não perda de dado).
- **A matriz não distingue linha própria de herança:** quando **não** existe linha viva do módulo, cada flag vem de `hasPermission` — isto é, do **pai** — com `is_overridden = false` (`:336-342`). Marcação na tela ≠ linha própria; a prova é §1.3 ou §7.2 (§1.6).

### 1.5 A migration está registrada?

```sql
-- somente leitura
SELECT migration, batch
FROM migrations
WHERE migration LIKE '%provision_commercial_cost%'
ORDER BY migration;
```

**Esperado:** **2 linhas** (`..._120000_provision_commercial_cost_scopes_navigation` e `..._120100_provision_commercial_cost_rules_permissions`), no **mesmo** batch do deploy.

### 1.6 Herança de permissões — o que a autorização realmente lê (**risco funcional pendente**)

**[FATO]** A autorização de um escopo **não** depende só da linha daquele módulo. `PermissionService::hasPermission` (`:245-274`) resolve nesta ordem:

| # | Condição | Resultado |
|---|---|---|
| 1 | módulo do slug **inativo** ou inexistente (o lookup filtra `is_active = 1`) | `false` — o escopo **não** autoriza, independentemente de linhas |
| 2 | linha **viva** do próprio módulo para o grupo (`findPermissionByModuleId`, escopo `SoftDeletes` ⇒ `deleted_at` fica **fora**) | a flag da linha — inclusive `false`, que **bloqueia** a herança |
| 3 | sem linha viva própria **e** o módulo tem `parent_id` | a flag da linha **viva do pai** (`modules.parent_id`) |
| 4 | nada disso (sem linha própria viva e sem pai resolvido) | `false` |

**Consequências operacionais** (registradas como risco, **não** como garantia):

1. **Ausência ou *soft delete* da linha específica ⇒ *fallback* ao pai.** Revogar `commercial.cost_rules` em Perfis (que grava `deleted_at` na linha específica) **não** revoga o acesso se o grupo mantiver linha viva em **`commercial`** com as mesmas flags: `hasPermission('commercial.cost_rules', …)` cai no pai e continua `true`.
2. **Acesso pode continuar autorizado por herança** mesmo sem **nenhuma** linha dos escopos — inclusive em grupo que nunca recebeu a concessão de M-B, desde que tenha o pai ativo.
3. **Negar só o escopo exige linha própria viva com `can_* = 0`**: é o único caminho, pelo produto, para barrar quem tem o pai (passo 2 vence o passo 3).
4. **Desativar o módulo impede a autorização pelo escopo** (passo 1), com ou sem linhas e com ou sem herança — é o que sustenta §6.
5. **A matriz pode exibir permissão herdada como marcada.** Em `permissionMatrixForGroup`, quando **não** existe linha viva do módulo a matriz chama `hasPermission` e mostra o valor **herdado**, com `is_overridden = false`. Marcação na tela, portanto, **não** prova linha própria: a prova é §1.3/§7.2 (**SQL**) — a resposta da API é uma **matriz**, não a lista de linhas (§1.4).

> **Risco registrado (F3-SC-R06):** a revogação de um escopo em Perfis pode **não** produzir efeito quando o perfil mantém o módulo-pai (`commercial`) ativo. Este runbook **não** corrige nem mitiga o comportamento: a política de autorização não foi alterada em F3-SC. Antes de prometer revogação a um gestor, confira a linha do **pai** (§7.2) e registre a limitação no chamado. Tratar como **risco funcional pendente de avaliação do Gerente** — não como correção de segurança concluída.

---

## 2. Identificação de gestores sem concessão automática

**Objetivo:** responder "quais grupos **deveriam** ter recebido os escopos e não têm a concessão viva?".
**Efeito:** nenhum (somente leitura).

### 2.1 Quem **deveria** ter recebido (predicado G-4R em SQL)

```sql
-- somente leitura
SELECT g.company_id,
       c.name AS company,
       g.id   AS group_id,
       g.name AS group_name,
       g.group_template_id,
       t.slug AS template_slug,
       g.is_active
FROM groups g
JOIN companies c ON c.id = g.company_id
LEFT JOIN group_templates t ON t.id = g.group_template_id
WHERE g.deleted_at IS NULL
  AND LOWER(g.name) IN ('admin', 'administrador')
  AND (g.group_template_id IS NULL OR t.slug = 'admin')
ORDER BY g.company_id, g.id
LIMIT 500;
```

Esta é a **mesma** condição de M-B (o predicado de DP-SC-01, aprovada): nome protegido por `LOWER()` **e** (template `admin` **ou** `NULL`), sem filtro de `is_active` (**DP-SC-05**: gestor desativado **recebe** e apenas não autentica).

### 2.2 Quem **tem** a concessão (viva, revogada ou ausente)

```sql
-- somente leitura
SELECT g.company_id,
       g.id   AS group_id,
       g.name AS group_name,
       MAX(CASE WHEN m.slug = 'commercial.configurations' AND gmp.deleted_at IS NULL     THEN 1 ELSE 0 END) AS configurations_viva,
       MAX(CASE WHEN m.slug = 'commercial.cost_rules'     AND gmp.deleted_at IS NULL     THEN 1 ELSE 0 END) AS cost_rules_viva,
       MAX(CASE WHEN m.slug = 'commercial.configurations' AND gmp.deleted_at IS NOT NULL THEN 1 ELSE 0 END) AS configurations_revogada,
       MAX(CASE WHEN m.slug = 'commercial.cost_rules'     AND gmp.deleted_at IS NOT NULL THEN 1 ELSE 0 END) AS cost_rules_revogada
FROM groups g
JOIN group_module_permissions gmp ON gmp.group_id = g.id
JOIN modules m ON m.id = gmp.module_id
WHERE g.deleted_at IS NULL
  AND m.slug IN ('commercial.configurations', 'commercial.cost_rules')
GROUP BY g.company_id, g.id, g.name
ORDER BY g.company_id, g.id
LIMIT 500;
```

Três estados possíveis por (grupo × escopo) — **não confundir**:

| Estado | `group_module_permissions` | Significado |
|---|---|---|
| **viva** | linha com `deleted_at IS NULL` | concedida (por M-B **ou** por ato administrativo) |
| **revogada** | linha com `deleted_at` preenchido | alguém revogou em Perfis (DP-SC-06). M-B **não** ressuscita (R3) |
| **ausente** | nenhuma linha | nunca concedida **ou** grupo criado depois do deploy de M-B (§2.4) |

### 2.3 A lacuna (esperado **sem** concessão viva)

```sql
-- somente leitura
SELECT g.company_id,
       c.name AS company,
       g.id   AS group_id,
       g.name AS group_name,
       g.group_template_id,
       (SELECT COUNT(*) FROM group_module_permissions p
         WHERE p.group_id = g.id
           AND p.module_id = (SELECT id FROM modules WHERE slug = 'commercial.configurations')
           AND p.deleted_at IS NULL)     AS configurations_viva,
       (SELECT COUNT(*) FROM group_module_permissions p
         WHERE p.group_id = g.id
           AND p.module_id = (SELECT id FROM modules WHERE slug = 'commercial.cost_rules')
           AND p.deleted_at IS NULL)     AS cost_rules_viva,
       (SELECT COUNT(*) FROM group_module_permissions p
         WHERE p.group_id = g.id
           AND p.module_id IN (SELECT id FROM modules
                                WHERE slug IN ('commercial.configurations', 'commercial.cost_rules'))
           AND p.deleted_at IS NOT NULL) AS revogadas
FROM groups g
JOIN companies c ON c.id = g.company_id
LEFT JOIN group_templates t ON t.id = g.group_template_id
WHERE g.deleted_at IS NULL
  AND LOWER(g.name) IN ('admin', 'administrador')
  AND (g.group_template_id IS NULL OR t.slug = 'admin')
ORDER BY g.company_id, g.id
LIMIT 500;
```

**Gabarito:** cada linha deve ter `configurations_viva = 1` **e** `cost_rules_viva = 1`. Qualquer `0` é lacuna — leia a causa em §2.5 **antes** de qualquer ação.

### 2.4 Reexecutar a migration **não** resolve lacuna nova

**[FATO]** Depois de registrada em `migrations`, M-B **nunca** roda de novo: `php artisan migrate` a considera aplicada. Consequências operacionais:

1. **Grupo gestor criado depois do deploy** (tenant novo, perfil recriado) **não** recebe concessão automática — a concessão passa a ser **ato administrativo** em Perfis (§9).
2. **Grupo renomeado depois do deploy** deixa de ser gestor esperado; a concessão eventualmente existente **permanece** (M-B não remove linha e nada no produto remove por renomeação) — efeito de **DP-SC-03 (a)**, decisão aprovada.
3. Reexecutar "à força" exigiria apagar o registro em `migrations` (**proibido**, R-0.2/R-0.7) ou escrever nova migration (ato de engenharia/deploy).

### 2.5 Catálogo de causas

| Sintoma observado | Causa provável | Evidência no log (§4) | Encaminhamento |
|---|---|---|---|
| lacuna **em todos** os gestores | M-B não aplicada | ausência da linha `migration = M-B` | deploy (§9) |
| lacuna **em todos** | M-B rodou **antes** de M-A | anomalia `scope_modules_absent` | aplicar na ordem M-A → M-B (§9) |
| lacuna em **alguns** | gestor **sem linha** em `commercial` (pai) | `manager_without_parent_row` + `managers_skipped_no_parent > 0` | conceder `commercial` ao perfil em Perfis (§9) |
| lacuna em **alguns** | gestor com template **estrangeiro** | `manager_foreign_template` + `managers_skipped_foreign_template > 0` | §3 (**DP-SC-04**) |
| lacuna **pontual**, grupo novo | criado após o deploy | — | conceder em Perfis (§9) |
| linha **revogada** (`revogadas > 0`) | ato administrativo (DP-SC-06) | — | **não** reverter por SQL; reavaliar com o gestor (§5) |
| escopo **ausente** do catálogo | M-A não aplicada | `modules_created`/`modules_updated` ausentes | §1.1 |
| gestor **inativo** sem acesso | concessão existe; autenticação não | `is_active = 0` no grupo | não é falha (DP-SC-05). **Atenção (R1/D-03):** grupo inativo **não** é gerenciável por nenhum endpoint do produto (**404** em todos) — ver §7.6 |

---

## 3. Diagnóstico de nome protegido com template estrangeiro (DP-SC-04)

**Objetivo:** localizar o caso de **falha fechada** — grupo com nome protegido (`Admin`/`Administrador`) e template **diferente** de `admin` — que o produto **trava** (P-1/P-2) e M-B **não** concede (G-4R).
**Efeito:** nenhum (somente leitura).

### 3.1 Consulta

```sql
-- somente leitura
SELECT c.id   AS company_id,
       c.name AS company,
       g.id   AS group_id,
       g.name AS group_name,
       g.group_template_id,
       t.slug AS template_slug,
       g.is_active
FROM groups g
JOIN companies c ON c.id = g.company_id
LEFT JOIN group_templates t ON t.id = g.group_template_id
WHERE g.deleted_at IS NULL
  AND LOWER(g.name) IN ('admin', 'administrador')
  AND g.group_template_id IS NOT NULL
  AND t.slug <> 'admin'
ORDER BY c.id, g.id
LIMIT 500;
```

**Esperado em base saudável:** **0 linhas**.
**Se retornar linhas:** é exatamente `managers_skipped_foreign_template > 0` no log (§4) e a anomalia `manager_foreign_template`.

### 3.2 O que **é** e o que **não é** este caso

- **É uma falha fechada:** o grupo tem o poder de gestor (`LOWER(name)` protegido) e **não** recebe os escopos de custo. Não é vazamento; é **indisponibilidade** para aquele perfil.
- **Não** é beco sem saída no produto: a concessão é alcançável pela **API de permissões** do grupo (`PUT /api/v1/groups/{id}/permissions`) — a gravação de permissões **não** passa pelo guard (ver §3.3) —, como **ato autorizado** (§9), e não como rotina de suporte.
- **Não** se corrige por SQL: trocar `group_template_id` "para ficar bonito" é escrita em `groups` sem autorização (§9) e fora do que M-B faz por desenho.

### 3.3 Por que o grupo é travado mas a concessão é possível (`guardAdministratorGroup`)

| Ato | Caminho | Bloqueado? |
|---|---|---|
| **criar** grupo com nome protegido + template `admin` | `POST /api/v1/groups` → `createGroup` | **não** — não há guard na criação |
| **duplicar** um gestor | `POST /api/v1/groups/{id}/duplicate` → `duplicateGroup` | **não** — copia `group_template_id` **e** as linhas de permissão do original |
| **renomear**/editar o grupo | `PUT /api/v1/groups/{id}` → `updateGroup` | **sim** → **422** quando o grupo tem template `admin` **ou** nome protegido |
| **excluir** o grupo | `DELETE /api/v1/groups/{id}` → `deleteGroup` | **sim** → **422** (mesmo predicado) |
| **gravar permissões** do grupo | `PUT /api/v1/groups/{id}/permissions` → `saveGroupPermissions` | **não** — `saveGroupPermissions` **não** chama o guard |

**[FATO]** Logo, um grupo "Gestor" com template `admin` (nome livre, criado por `POST /groups` ou por duplicação) **não** consegue ser renomeado/excluído pela API, **mas** recebe permissões normalmente pela **API de permissões** (o guard de §3.3 não roda nesse caminho). Na **UI**, porém, esse mesmo grupo aparece **travado** (`isLocked`) e o botão **Salvar** da matriz fica desabilitado — ver **§7.5**. É a base documental de **DP-SC-03 (a)**: não há beco sem saída **técnico**; o que existe é **paridade imperfeita** entre tenants e a necessidade de **ato autorizado** para conceder.

### 3.4 Ação recomendada

1. Registrar o achado com `company_id`, `group_id` e `template_slug` (§3.1).
2. **Conceder** os dois escopos ao perfil (**ato administrativo**, §9) — caminho suportado e que **não** depende de M-B. **Atenção (R1/D-01):** o grupo deste cenário tem **nome protegido**, logo a matriz da UI está **sempre travada** (§7.5) — o caminho de escrita é a **API de permissões** (§7.7), sob as autorizações que ela própria exige. A tela de Perfis só serve a grupo **não** travado.
3. Se a intenção for normalizar o cadastro (template `admin` nesse grupo), isso é **ato gerencial** em §9, com registro — nunca `UPDATE` improvisado.

---

## 4. Interpretação dos contadores e anomalias de M-A/M-B

**Objetivo:** ler as duas linhas estruturadas que cada deploy emite e decidir se o provisionamento foi **saudável**, **parcial** ou **falhou**.
**Efeito:** nenhum (somente leitura).

### 4.1 Onde procurar

| Item | Valor |
|---|---|
| Canal | `LOG_CHANNEL` (padrão do `.env.example`: `stack` → canal `single`) |
| Arquivo | `backend/storage/logs/laravel.log` (driver `single`); com `daily`, `laravel-AAAA-MM-DD.log` |
| Nível | `LOG_LEVEL` (padrão `debug` no `config/logging.php`) |
| Filtro | `grep -n 'gpros.provision.commercial_navigation' backend/storage/logs/laravel.log \| tail -10` |

**[FATO — armadilha]** `Log::info` **não** é gravado se `LOG_LEVEL` for `warning`, `error` ou superior, e `Log::warning` **não** é gravado com `LOG_LEVEL=error`. Em produção com nível restritivo, **a ausência da linha não prova que a migration não rodou** — confirme por §1.5 (`migrations`) e §1.1 (catálogo). Ausência de log **não** é diagnóstico por si só.

Formato das linhas (exemplo):

```
[2026-11-05 09:14:02] production.INFO: gpros.provision.commercial_navigation {"migration":"M-A","modules_created":2,"modules_updated":0,"modules_reactivated":0}
[2026-11-05 09:14:02] production.INFO: gpros.provision.commercial_navigation {"migration":"M-B","modules_reactivated":0,"template_rows":2,"managers_total":3,"managers_granted":6,"managers_skipped_no_parent":0,"managers_skipped_foreign_template":0}
```

**Chaves dos dois logs:** M-A e M-B emitem o **mesmo** nome de evento (`gpros.provision.commercial_navigation`) e a **mesma** anomalia (`gpros.provision.commercial_navigation_anomaly`); a distinção é a chave **`migration`** (`"M-A"` / `"M-B"`). Ler a linha errada é o erro de interpretação mais provável nesta ficha.

### 4.2 Contadores de **M-A** (catálogo de navegação)

| Contador | Significado | Valor esperado | Valor de risco |
|---|---|---|---|
| `modules_created` | escopos **inseridos** | `2` no primeiro deploy; `0` em reexecução | `1` → aplicação interrompida (§1.1) |
| `modules_updated` | escopos **atualizados** (nome/`order`/`route`/`icon`) | `0` no primeiro deploy; `2` em reexecução | `> 2` → catálogo com slug duplicado (impossível: `slug` é `unique`) |
| `modules_reactivated` | **invariante de R6** — sempre `0` | `0` **sempre** | `> 0` ⇒ `up()` está errado: **escale**, não "conserte" o dado |

**Anomalias de M-A** (linha `WARNING … commercial_navigation_anomaly`): `parent_level_anomalous` — o módulo `commercial` existe, mas com `level ≠ 2` (catálogo mexido à mão). M-A **segue** e registra. Ação: registrar e revisar o catálogo com a engenharia; nada a corrigir em M-A.

### 4.3 Contadores de **M-B** (camada 2 + concessão ao gestor)

| Contador | Significado | Valor esperado | Valor de risco |
|---|---|---|---|
| `template_rows` | linhas **inseridas** em `group_template_permissions` | `2` na primeira execução; `0` em reexecução | `0` na primeira execução ⇒ template `admin` ausente (**F3-SC-A01**, §1.2) ou flags já existentes (R5) |
| `managers_total` | grupos que passaram no predicado G-4R | ≥ `1` quando há grupos | `0` com `groups` não vazio ⇒ anomalia `no_manager_group` |
| `managers_granted` | **linhas** de concessão **inseridas** | `2 × (managers_total − managers_skipped_no_parent) − E`, com `E` = linhas **já existentes** (vivas **ou** revogadas) para as duplas gestor elegível × escopo | `> 2 × (managers_total − managers_skipped_no_parent)` ⇒ **impossível**: escale (§4.6 item 4) |
| `managers_skipped_no_parent` | gestores **pulados** por não ter linha viva em `commercial` — contado **uma vez por gestor**, não por escopo | `0` | `> 0` ⇒ anomalia `manager_without_parent_row` (§2.5) |
| `managers_skipped_foreign_template` | nome protegido com template **não nulo** e ≠ `admin` (contagem **independente** do laço de concessão) | `0` | `> 0` ⇒ anomalia `manager_foreign_template` (§3) |
| `modules_reactivated` | **invariante** — sempre `0` | `0` **sempre** | `> 0` ⇒ `up()` errado: **escale** |

**Fórmulas exatas (R1/D-06)** — confira o log por elas, não por intuição:

1. `managers_granted = 2 × (managers_total − managers_skipped_no_parent) − E`, onde `E` conta também as linhas **revogadas**: a consulta de existência **ignora** `deleted_at` (R3), então uma concessão revogada conta como existente e **não** é inserida de novo.
2. **Invariante:** `managers_granted + E = 2 × (managers_total − managers_skipped_no_parent)`.
3. **Invariante:** `managers_granted ≤ 2 × (managers_total − managers_skipped_no_parent)`; `template_rows ≤ 2`; `modules_reactivated = 0`.
4. `managers_skipped_no_parent` **não** é multiplicado por 2: o gestor é pulado antes do laço dos dois escopos.
5. `managers_skipped_foreign_template` é medido em **consulta separada** (§3.1) e **não** é subconjunto de `managers_total` — são exatamente os grupos que o predicado G-4R **excluiu**. Por isso ele pode ser `> 0` com `managers_total = 0`.
6. Se o template `admin` **não existir**: `managers_total` conta apenas nome protegido com `group_template_id IS NULL` e `managers_skipped_foreign_template` conta **todo** nome protegido com template não nulo (qualquer template) — ver F3-SC-A01 (§1.2).

**Atenção ao contar:** `managers_granted` conta **linhas**, não gestores. `managers_total = 3` com `managers_granted = 6` significa 3 gestores × 2 escopos (`E = 0`). Já `managers_granted = 4` com `managers_total = 3` significa `E = 2`: 1 gestor já tinha as **duas** linhas (concessão anterior, por Perfis) — M-B **não** as sobrescreve nem as reativa (§5.4).

### 4.4 Anomalias de M-B e o que fazer

| Anomalia | Significado | M-B continua? | Ação |
|---|---|---|---|
| ~~`parent_module_absent`~~ **`RuntimeException`** | o módulo `commercial` **não existe** quando a M-B roda: ela **lança** `RuntimeException` e o `migrate` aborta (`2026_11_04_120100:103-110`) — **não** há retorno silencioso | **sim** (aborta o deploy) | corrigir a causa (M-A é a dona da raiz) e reaplicar (§4.5, §9) — `[ERRATA ERR-01 — C-04]` |
| `parent_level_anomalous` | `commercial` com `level ≠ 2` | sim | registrar; revisar catálogo |
| `scope_modules_absent` | M-A **não** aplicada (ou escopos ausentes) | **não** (nenhuma concessão órfã) | aplicar **M-A antes** de M-B (§9) |
| `no_manager_group` | existem grupos, nenhum passou no predicado | sim | conferir nomes/templates (§2.1) |
| `manager_without_parent_row` | ≥ 1 gestor sem linha viva em `commercial` | sim (pula o gestor) | conceder `commercial` ao perfil; ver §2.5 |
| `manager_foreign_template` | ≥ 1 nome protegido com template ≠ `admin` | sim (pula o gestor) | §3 (**DP-SC-04**) |

**[FATO] Silêncio proposital — revisto na R2 (`ERRATA ERR-01 — C-04`, 2026-11-16):** o *early return* **sem log** só existe para `modules` com **zero** registros, e esse estado **não é alcançado por `migrate`**: a migration `2026_10_20_160300` roda antes e já deixou `productive` no catálogo. No fluxo real (`migrate` em base nova) a **M-A cria** a raiz `commercial` + os dois escopos (§4.3) e emite **duas** linhas — `INFO gpros.provision.commercial_navigation` com `modules_created = 2` e `parent_module_created = 1`, **e** `WARNING … commercial_navigation_anomaly` com `["parent_module_bootstrapped"]` (`2026_11_04_120000:193-214`). Depois dela os escopos **existem**; não há “catálogo sem os dois escopos esperando nova rodada”. A **M-B** não tem desfecho silencioso: sem a raiz ela **lança** (§4.5); com a raiz e sem os escopos, retorna com a anomalia `scope_modules_absent`. *Texto anterior preservado em `GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md` §5.4.*

### 4.5 Quando a migration **falha** (`throw`) — o deploy para

| Falha | Mensagem (prefixo) | Efeito |
|---|---|---|
| `commercial` ausente com catálogo **não** vazio | `GRAF-COM-B1 (M-A): o catálogo de módulos não está vazio, mas não contém "commercial". Provisione o catálogo comercial antes de aplicar esta migration…` | `RuntimeException` → `up()` aborta, transação revertida, **migration não registrada** |
| slug existente em **outro** pai | `GRAF-COM-B1 (M-A): o slug "…" já existe vinculado a outro módulo-pai (parent_id=…, level=…). Resolva o conflito de catálogo antes de aplicar esta migration…` | idem |

**Leitura correta:** as duas falhas são **classe C** (falhar alto, com instrução) e são **seguras para repetir** — como a migration não é registrada e o `DB::transaction` desfaz o parcial, corrigir o catálogo e rodar `php artisan migrate` de novo **não** deixa estado meio-criado. **Não** "resolva" apagando o registro de `migrations` nem inserindo módulo à mão (R-0.2/R-0.3/R-0.7).

**[FATO] Adoção legítima (as **duas** condições — R1/D-07):** `assertCompatibleParent` (`:190-208`) **aceita** escopo pré-existente **somente** quando:

1. o `parent_id` da linha existente é **igual** ao de `commercial` — qualquer que seja o `level` da linha; ou
2. o `parent_id` é **`NULL`** **e** o `level` é `3` (base antiga criada por seeder, sem hierarquia).

Nesses dois casos M-A **atualiza** (`modules_updated`) em vez de falhar. Qualquer outra combinação — `parent_id` de **outro** pai, ou `NULL` com `level ≠ 3` — cai no `throw` da tabela acima (P5b).

**[FATO] A adoção é atualização não estrutural:** o `update` de M-A escreve **apenas** `name`, `route` (`= NULL`), `icon` (`= NULL`), `order` e `updated_at`. Ficam de fora, de propósito: `parent_id`, `level`, `is_permissionable` e `is_active`. Consequências a registrar:

- escopo adotado pelo caso 2 permanece com `parent_id` nulo ⇒ §1.1 mostra `parent_slug = NULL` (observação de catálogo, **não** falha);
- escopo adotado que esteja com `is_permissionable = 0` **continua** `0` — M-A só grava `true` na inserção (§1.1).

### 4.6 Sinais invariantes (se aparecerem, escale)

1. `modules_reactivated > 0` em qualquer das duas linhas (§4.2/§4.3).
2. `parent_row.can_*` diferente de `can_*` da concessão criada — M-B **copia** as flags do pai; divergência indica edição manual posterior.
3. Linha de M-A emitida **depois** da de M-B no mesmo deploy (ordem de batch errada).
4. `managers_granted > 2 × (managers_total − managers_skipped_no_parent)` — impossível: cada dupla (gestor, escopo) recebe no máximo 1 linha e o índice `(group_id, module_id)` impede repetição (§4.3).

---

## 5. Leitura de permissões existentes e revogadas

**Objetivo:** não confundir "nunca concedida" com "revogada" e saber **quem** gravou cada linha.
**Efeito:** nenhum (somente leitura).

### 5.1 O que cada superfície enxerga

| Superfície | Vê linha viva | Vê linha revogada (`deleted_at`) | Observação |
|---|---|---|---|
| Banco (`SELECT`) | sim | **sim** (único lugar onde a revogação é visível) | use `gmp.deleted_at` |
| API `GET /groups/{id}/permissions` | sim | **não** | devolve a **matriz** (`permissionMatrixForGroup`); flags herdadas aparecem com `is_overridden = false` (§1.4) |
| Tela Perfis (matriz) | sim | **não** | e só módulos `is_active = 1`, `level <= 3` |
| Autorização de rota (`EnsureModulePermission`) | sim | **não** | linha revogada = sem permissão **própria**; o acesso pode **herdar** do pai (§1.6) |

**[FATO]** Portanto: **"não aparece na tela" ≠ "nunca existiu"**. Antes de concluir qualquer coisa, rode §2.2.

**[FATO]** E "não existe linha viva do escopo" **não** significa "sem acesso": a autorização cai no módulo-pai quando não há linha viva do próprio módulo (§1.6). As linhas desta ficha descrevem **registros**, não o resultado de `hasPermission`.

### 5.2 Quem gravou a linha (`created_by`)

| Origem | `created_by` | `updated_by` |
|---|---|---|
| **M-B** (provisionamento) | `NULL` — migration não tem ator humano | `NULL` |
| **Perfis** (`saveGroupPermissions`) | o usuário que salvou | o usuário que salvou |

**[FATO]** `saveGroupPermissions` usa `updateOrCreate` **com `withTrashed()`** e grava `deleted_at = null`: salvar a matriz **reatribui** `created_by`/`updated_by` ao usuário e **revive** uma linha revogada daquele módulo. Logo, `created_by IS NULL` só se sustenta enquanto ninguém re-salvar aquele módulo para aquele grupo.

### 5.3 Concessão revogada: onde ver e o que **não** fazer

```sql
-- somente leitura — concessões revogadas dos dois escopos
SELECT g.company_id, g.id AS group_id, g.name AS group_name,
       m.slug AS module_slug, gmp.deleted_at, gmp.updated_by
FROM group_module_permissions gmp
JOIN groups g ON g.id = gmp.group_id
JOIN modules m ON m.id = gmp.module_id
WHERE gmp.deleted_at IS NOT NULL
  AND m.slug IN ('commercial.configurations', 'commercial.cost_rules')
ORDER BY gmp.deleted_at DESC
LIMIT 200;
```

- **M-B nunca ressuscita** linha revogada (R3): a consulta de existência **ignora** o soft delete, encontra a linha e não faz nada para aquela dupla.
- **Não** "limpe" a linha revogada por SQL: o `unique (group_id, module_id)` **não inclui `deleted_at`**, então apagá-la definitivamente é justamente o que permitiria reinserir — e reinserir é (re)conceder, um ato (§9). O caminho suportado para reconceder é **Perfis** — tela (§7.3) para grupo **não** travado, **API de permissões** (§7.7) para grupo travado (§7.5) —, nunca `DELETE`+`INSERT`.
- A revogação **não** é registrada em `audit_logs` por este fluxo: `updated_by` é o único rastro de autoria.

### 5.4 Reexecutar M-B (rodada autorizada) é idempotente — mas não conserta revogação

| Efeito em reexecução | Ocorre? |
|---|---|
| inserir concessão **ausente** de gestor esperado | **sim** |
| **não** duplicar o que existe (inclusive revogado) | **sim** (R3) |
| **não** sobrescrever flags de linha existente | **sim** |
| **não** reativar módulo `is_active = 0` | **sim** (R6) |
| **não** ressuscitar concessão revogada | **sim** (R3) |
| **não** tocar a camada 2 já existente | **sim** (R5) |

Sem um novo deploy (ou rodada autorizada de migration), **nada disso acontece**: `migrate` não reexecuta (§2.4).

**[ERRATA ERR-01 — C-07 — 2026-11-16]** O quadro acima descreve a **M-B**, e nele a revogação é respeitada (R3). **O `gpros:provision-core` não respeita.** `CoreProvisionSeeder::provisionGroupPermissions` (`:226-257`) usa `withTrashed()->updateOrCreate([...], ['deleted_at' => null])` e, com isso, **revive toda concessão revogada** do grupo — o **oposto** de `F3-SC-R06`/`R07` e do invariante `I-3`. **Norma vigente:** a revogação **prevalece**; nada é ressuscitado por provisionamento, e “reviver” é ato explícito e auditável. **Consequência operacional imediata em desenvolvimento:** rodar `gpros:provision-core` **desfaz** revogações feitas por Perfis/API — registre a revogação **depois** do provisionamento, ou reaproveite a rodada. Em produção o problema não existe pelo caminho de catálogo (`DG-01`), mas qualquer comando que rode esse seeder herda o defeito. O ajuste (`firstOrCreate` **sem** tocar `deleted_at`) pertence à fase de implementação (`ERR-01-P03`) e **não** é feito aqui: esta é uma entrega documental.

---

## 6. Desativação funcional dos escopos sem apagar registros

**Objetivo:** tirar o efeito do escopo **sem** apagar módulo, concessões ou histórico — a única reversão aceita (F2-08 §3.3/§3.4-A2).
**Efeito deste documento:** **nenhum** — os comandos abaixo são **especificados**, não executados. Execução exige **autorização gerencial** (§9) e snapshot prévio (§8.3).

### 6.1 O que muda quando `modules.is_active = 0`

| Ponto | Efeito |
|---|---|
| `PermissionService::hasPermission` | retorna `false` (módulo inativo) → rota gated responde **403** |
| Matriz de Perfis (`permissionMatrixModules`) | o escopo **desaparece** da tela (`is_active = 1` é filtro) |
| Menu (`MenuService`) | **nada muda**: `route` já era `NULL` |
| `group_module_permissions` | **intactas** — nenhuma linha apagada |
| `group_template_permissions` | **intactas** |
| Reexecutar M-A/M-B | **não** reativa (`modules_reactivated = 0`) e **não** reescreve `is_active` |

### 6.2 Verificação do estado atual

Use §1.1 (`is_active`) e §1.3 (`deleted_at IS NULL`) para registrar o **antes** — guarde os resultados: são o "antes" do snapshot de §8.3.

### 6.3 Procedimento especificado (execução = §9)

1. **Autorização** gerencial registrada (quem, quando, por quê, escopo, duração prevista) — §9.
2. **Snapshot** de §8.3 coletado e anexado ao chamado.
3. Comando **especificado** (não executar sem 1–2):

   ```sql
   -- ESPECIFICADO — não executar sem autorização (§9) e sem snapshot (§8.3)
   UPDATE modules SET is_active = 0, updated_at = NOW() WHERE slug = 'commercial.cost_rules';
   ```
4. **Validação** pós-ação (somente leitura): §1.1 com `is_active = 0`; §1.3 com as concessões **vivas**; acesso autenticado ao escopo deve resultar **403**.
5. **Registro** do efeito colateral de §6.4 no chamado.

### 6.4 Efeito colateral crítico (L-2)

**[FATO]** Com o escopo desativado:

- `saveGroupPermissions` **não consegue** citá-lo: resolve o módulo com `Module::where('is_active', true)->findOrFail(...)` → **404** se alguém enviar aquele `module_id`.
- A matriz **não** o exibe → o payload natural da tela **não** o inclui.
- Como o payload é **lista completa** (R-0.4), salvar Perfis daquele grupo **revoga** (*soft delete*) as concessões dos escopos desativados.
- M-B **não** as ressuscita depois (§5.3) ⇒ **reativar exige reconcessão**: tela de Perfis (§7.3) para grupo não travado; **API de permissões** (§7.7) para grupo travado (§7.5).

**Regra operacional:** enquanto um escopo estiver desativado, **não** salve a matriz de perfis gestores sem snapshot e sem plano de reconcessão — ou aceite explicitamente que a concessão será revogada.

### 6.5 Reativação (também §9)

1. Autorização + registro.
2. `UPDATE modules SET is_active = 1, updated_at = NOW() WHERE slug = '…';` (**especificado**).
3. **Reconceder** — M-A/M-B **não** refazem a concessão. Grupo **travado** (o caso do gestor com template `admin`, §7.5): **somente pela API de permissões** (§7.7); grupo **não** travado: tela de Perfis (§7.3). Módulo reativado volta a aparecer na matriz — mas, se o grupo estiver travado, nem a matriz nem o botão Salvar ficam utilizáveis.
4. Validar por §1.1 + §1.3 e registrar.

---

## 7. Preservação de concessões durante alterações em Perfis

**Objetivo:** alterar um perfil **sem** perder as permissões que não estavam em jogo.
**Efeito:** este documento não altera nada; as ações abaixo são da tela/API de Perfis, por usuário autorizado.

### 7.1 A regra que causa perda silenciosa

**[FATO]** `saveGroupPermissions` (`PermissionService:135`) percorre **apenas** o que veio no payload e, ao final, executa `whereNotIn('module_id', $submittedModuleIds)->delete()` no escopo do grupo. Ou seja: **o payload é a lista completa e autoritativa**. Consequências:

| Situação | Resultado |
|---|---|
| payload traz os 2 escopos com as flags | mantém/atualiza |
| payload **omite** um escopo | **revoga** (*soft delete*) aquele escopo |
| payload traz `module_id` de módulo inativo | **404** (o request falha; nada é gravado) |
| payload vazio (`{"permissions": []}`) ou sem a chave `permissions` | **422** da validação (`SaveGroupPermissionsRequest:18`, regra `required\|array`) — **nada** é gravado. A regra de "revogar o que não veio" só vale com **ao menos 1 item** no payload (R1/D-04) |

### 7.2 Snapshot obrigatório antes de salvar

```sql
-- somente leitura — snapshot das permissões do grupo alvo
SELECT g.id AS group_id, g.name AS group_name,
       m.id AS module_id, m.slug AS module_slug,
       gmp.can_view, gmp.can_create, gmp.can_update, gmp.can_delete,
       gmp.created_by, gmp.updated_at, gmp.deleted_at
FROM groups g
JOIN group_module_permissions gmp ON gmp.group_id = g.id
JOIN modules m ON m.id = gmp.module_id
WHERE g.id = <GROUP_ID>
ORDER BY m.level, m.`order`, m.slug;
```

Guarde o resultado **no chamado** (não no repositório, não em planilha compartilhada sem controle). É o "antes" que permite provar o que existia.

### 7.3 Checklist de alteração de perfil

1. Snapshot (§7.2) coletado.
2. Conferir na tela se os **dois escopos** aparecem na matriz do grupo (se não aparecerem, ver §6.4 — provável escopo desativado ou módulo `commercial` indisponível para o tenant).
3. Salvar mantendo o estado desejado dos dois escopos **explicitamente**.
4. Reexecutar §7.2 **depois** e comparar: nenhuma linha viva a menos do que se pretendia revogar.
5. Se algo desapareceu sem intenção: **reconceder** como ato autorizado (§9) — pela **tela** se o grupo **não** for travado, pela **API de permissões** (§7.7) se for o caso de §7.5 (gestor com template `admin`). **Nunca** por `INSERT` manual (R-0.3).

### 7.4 Duplicação de perfil copia as concessões

**[FATO]** `duplicateGroup` (`:89`) copia `group_template_id` e as linhas de permissão do original — inclusive, se já existirem, `commercial.configurations` e `commercial.cost_rules`. Logo, **duplicar um gestor cria outro perfil com acesso a regras de custo**. Não é efeito de M-B; é o comportamento do produto para duplicação. Registre no chamado quando ocorrer e revise o perfil copiado.

### 7.5 Grupo travado: a matriz **não** é editável na UI

**[FATO]** O predicado de P-1 (template `admin` **ou** nome protegido) existe em **duas** camadas, com efeitos diferentes:

| Camada | Referência | Efeito |
|---|---|---|
| Servidor — `guardAdministratorGroup` | `PermissionService.php:355-363` | **422** em `updateGroup`/`deleteGroup`; **não** roda em `saveGroupPermissions` (§3.3) |
| Cliente — `isLocked` | `frontend/app/(main)/perfis/[id]/page.tsx:54` | `PermissionMatrixEditor` recebe `disabled={isLocked}` (`:194`) **e** o botão **Salvar** recebe `disabled={saving \|\| isLocked}` (`:204`) |

**[FATO]** A condição do cliente, literal: `(matrix.group.template?.slug || '').toLowerCase() === 'admin' || ['admin','administrador'].includes(matrix.group.name.toLowerCase())`. Ou seja: **basta o template `admin`** para travar — o nome não precisa ser protegido.

**Tabela corrigida (R1/D-01):**

| Grupo | Matriz na tela de Perfis | Concessão/revogação dos escopos |
|---|---|---|
| **template `admin`** — qualquer nome, **inclusive** `Admin`/`Administrador` **com** template `admin`, que é o **caso normal** produzido por M-B | **travada** (matriz e Salvar desabilitados) | **somente pela API de permissões** (§7.7) — ato autorizado (§9, A-3/A-4) |
| nome protegido **+** template **estrangeiro** (§3) | **travada** | **somente pela API** (§7.7) |
| template ≠ `admin` **e** nome livre (ex.: "Gestor de custos") | editável | pela **tela** (§7.3) |
| template `NULL` **+** nome protegido (base só `migrate` — §2.1) | editável | pela **tela** (§7.3) |

> **Correção da R0 (D-01):** a versão anterior classificava o "gestor de nome protegido com template `admin`" como **editável na tela**. Isso está **errado** — ele é **travado** (primeira linha). Como M-B concede justamente a grupos com template `admin` (ou `NULL`), o caminho **rotineiro** para o gestor provisionado é a **API de permissões**, não a tela.

**[FATO]** A API de permissões é o **mesmo endpoint** que a tela usa (`PUT`/`POST /api/v1/groups/{id}/permissions`) e está sujeita aos **mesmos** portões de autorização (§7.7). O que difere é só a interface: a UI desabilita o botão; a API não. Logo, **não** é atalho de privilégio — e a autorização gerencial de §9 continua obrigatória porque conceder custo a um perfil é **decisão de negócio**, não porque a API burle controle algum.

**Regra:** se o botão Salvar estiver desabilitado, **não** procure outro caminho na UI e **jamais** use `UPDATE`/`INSERT` em `group_module_permissions` (R-0.3): registre o caso (§9) e trate a concessão como **ato gerencial via API** (§7.7), com snapshot (§7.2) **antes** e **depois**.

### 7.6 Grupo inativo (`groups.is_active = 0`): nenhum endpoint gerencia

**[FATO]** `PermissionService::findGroup` (`:348-353`) resolve o grupo como `Group::forCompany($companyId)->where('is_active', true)->findOrFail($id)`. Grupo inativo é, portanto, **inexistente** para todos os endpoints do módulo:

| Rota | Efeito com grupo inativo |
|---|---|
| `GET /api/v1/groups` | o grupo **não** aparece: `listGroups` (`:23-32`) filtra `is_active = true` e exclui `INTERNAL_GROUP_NAMES` (`superadmin`, `master gpros`, `gpros master`, `usuario master gpros`, `usuário master gpros`) |
| `GET /api/v1/groups/{id}` | **404** |
| `GET /api/v1/groups/{id}/permissions` | **404** — a tela de Perfis não abre o perfil |
| `PUT /api/v1/groups/{id}` | **404** (é também o caminho de "reativar") |
| `DELETE /api/v1/groups/{id}` | **404** |
| `POST /api/v1/groups/{id}/duplicate` | **404** |
| `POST`/`PUT /api/v1/groups/{id}/permissions` | **404** — **não** é possível conceder nem revogar por aqui |

**Consequências operacionais (R1/D-03):**

1. Grupo inativo **recebe** a concessão de M-B normalmente (o predicado não filtra `is_active` — DP-SC-05), mas **não** usa o escopo: não autentica, porque o login exige grupo ativo.
2. **Não existe caminho de produto para reativar** um grupo (`updateGroup` exige grupo ativo). Reativar é ato de **engenharia/gerência**, registrado (§9, **A-11**) — nunca `UPDATE` improvisado em `groups.is_active`.
3. Diagnóstico de grupo inativo é **por SQL** (§2.1, coluna `is_active`): perfil "sumido" da lista de Perfis pode ser inatividade (ou nome interno), **não** exclusão.

### 7.7 Autorização da API de permissões — os sete portões

Rota de escrita: `POST` **e** `PUT /api/v1/groups/{id}/permissions` (`app/Modules/Permissions/Routes/api.php:17-18`), ambas para `savePermissions`, com o **mesmo** middleware de rota. A pilha, na ordem em que executa:

| # | Portão | Implementação | Falha |
|---|---|---|---|
| 1 | token válido | `token.expiration` (`EnsureTokenNotExpired`: token vencido é **apagado**) + `auth:sanctum` — grupo de rotas, `api.php:8` | **401** |
| 2 | empresa definida **no token** | `company.context` → `App\Modules\Auth\Middleware\CompanyContext`: exige `token.company_id`, `user_company_access.is_active = 1` e `companies.status = 'active'` | **403** |
| 3 | senha já trocada | `password.changed` → `EnsurePasswordChanged` | **423** (`needsPasswordChange: true`) |
| 4 | permissão de módulo | `module.permission:users.perfis,update` (`api.php:17-18`) → `EnsureModulePermission`: exige `user.group_id`, módulo `users.perfis` **ativo**, papel compatível com `modules.role_required` **e** `hasPermission(company, group, 'users.perfis', 'update')` — que **herda** do pai `users` quando não há linha viva própria (§1.6) | **403** |
| 5 | política de grupos | `GroupController::savePermissions` (`:91`) chama `BasePolicy::authorize`: `GroupPolicy` — `user.role ∈ {admin, superadmin}` — **e** `user_company_access` ativa para a empresa do token | **403** |
| 6 | grupo alvo existe e está **ativo** | `findGroup` (`:348-353`): escopo da empresa + `is_active = true` (§7.6) | **404** |
| 7 | payload válido | `SaveGroupPermissionsRequest` (`:18-38`): `permissions` `required`/`array`; cada item precisa de `module_id` (`exists:modules,id`) **ou** `slug` (`exists:modules,slug`) | **422** |

**[FATO]** Consequências que mudam a operação:

- A empresa **nunca** vem do corpo da requisição: vem do **token** (atributo `company_id`, portão 2). Mandar `company_id` no payload **não** troca o tenant da operação.
- **Gravar permissões de grupo travado funciona** por este caminho: `guardAdministratorGroup` (P-1) **não** roda em `saveGroupPermissions` (§3.3) — valem os portões 1–5.
- O módulo citado no **payload** precisa estar **ativo** (`Module::where('is_active', true)` em `saveGroupPermissions`); escopo desativado ⇒ **404** e **nada** gravado (§6.4).
- Snapshot (§7.2) **antes** e comparação **depois** são obrigatórios — o payload é **lista completa** (R-0.4).

Forma da chamada — **execução é ato de §9**; nunca colar token em chamado (R-0.8):

```bash
# monte a lista a partir do snapshot (§7.2): TODOS os módulos que devem permanecer concedidos
curl -X PUT "https://<host>/api/v1/groups/<GROUP_ID>/permissions" \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
        "permissions": [
          {"module_id": <ID_CFG>,   "can_view": true, "can_create": true, "can_update": true, "can_delete": true},
          {"module_id": <ID_RULES>, "can_view": true, "can_create": true, "can_update": true, "can_delete": true}
        ]
      }'
```

> **Atenção:** o que **não** vier no payload é **revogado** (`whereNotIn('module_id', $submittedModuleIds)->delete()`). Inclua todos os módulos que devem permanecer — montar a lista a partir do snapshot é o que evita a perda silenciosa de §7.1. Se o grupo for **inativo**, a resposta é **404** (§7.6) e nada é gravado.

---

## 8. Reversão operacional controlada

**Objetivo:** desfazer o **efeito** do provisionamento de forma auditável, sem destruir dado e sem depender de `rollback`.
**Efeito deste documento:** **nenhum** — a sequência é uma especificação de operação, sob §9.

### 8.1 O que **não** é reversão

| Comando | Por que não serve |
|---|---|
| `php artisan migrate:rollback` | o `down()` de M-A e M-B é **vazio**: nada é desfeito; o batch apenas "volta" no controle |
| `migrate:fresh` / `migrate:refresh` | **destrói** a base — proibido (R-0.2) |
| `db:wipe` | idem |
| `DELETE FROM group_module_permissions …` | quebra o unique sem `deleted_at` (§5.3), apaga histórico e não é reversível |
| `DELETE FROM modules WHERE slug IN (…)` | **destruiria por FK** as concessões administrativas e o histórico de uso |
| editar `migrations` para "forçar" nova execução | corrompe o controle de schema (R-0.2) |

### 8.2 O que **é** reversão (o desenho aprovado)

1. **Desativar funcionalmente** os escopos (`is_active = 0`, §6) — o efeito de autorização cessa, tudo o mais permanece.
2. **Preservar** módulo, camada 2 e concessões (nada é apagado).
3. **Registrar** a decisão e o snapshot (§8.3) para permitir a volta.
4. **Reativar** com reconcessão planejada (§6.5), quando decidido.

### 8.3 Snapshot antes de qualquer ação (somente leitura)

Coletar e anexar ao chamado **três** resultados:

| # | Consulta | O que prova |
|---|---|---|
| S-1 | §1.1 (catálogo dos escopos) | `is_active` e `route` de partida |
| S-2 | §1.2 (camada 2 no template `admin`) | o que existe na herança |
| S-3 | §1.3 (concessões por empresa, com `created_by`/`deleted_at`) | o que existe de concreto por tenant |

Opcional e recomendado: §1.5 (`migrations`) para provar o **batch** de origem.

**Não** versionar dumps completos do banco; o snapshot é o **resultado dessas três consultas**, com data/hora e responsável.

### 8.4 Sequência operacional (com responsável)

| Passo | Ação | Responsável | Evidência a guardar |
|---|---|---|---|
| 1 | Abrir chamado com motivo, escopo(s) e janela | Gestor (solicitante) | link do chamado |
| 2 | Coletar S-1/S-2/S-3 | Suporte | saída das consultas + horário |
| 3 | Autorizar formalmente (§9) | Gerente | registro da autorização |
| 4 | Executar a desativação (§6.3) | Operação/deploy | comando aplicado + horário |
| 5 | Validar (§6.3 passo 4) e registrar o efeito colateral | Suporte | saída das consultas + nota sobre L-2 |
| 6 | Comunicar quem perdeu acesso | Gestor | lista de perfis afetados (de §1.3) |

### 8.5 Validação de que reaplicar não altera o que foi decidido

Após qualquer novo deploy que contenha M-A/M-B (ex.: a mesma base recebendo outro lote), conferir — **somente leitura**:

1. §1.1: `is_active` continua `0` nos escopos desativados (M-A **não** reescreve `is_active`).
2. §1.3: nenhuma concessão **nova** apareceu para escopos desativados (M-B **não** reativa; ela não olha `is_active` do módulo, mas só concede a gestor com pai — e a concessão em si não viola a decisão de desativar, porque o efeito de autorização já está bloqueado por `is_active = 0`).
3. Log (§4): `modules_reactivated = 0` nas duas linhas.

### 8.6 Volta ao estado anterior

1. Autorização → reativar (§6.5) → **reconceder** (tela §7.3 para grupo não travado; **API de permissões** §7.7 quando o grupo for travado — §7.5) → validar por §1.3 e por um acesso autenticado com sucesso.
2. Comparar com o snapshot S-3: o objetivo é **reproduzir** as linhas vivas originais (a reconcessão pela tela recria a linha; o `created_by` passa a ser o usuário, o que é esperado e preferível a um `INSERT`).

---

## 9. Operações que exigem autorização gerencial

**Regra:** suporte **diagnostica** (§1–§5, §8.3). Tudo o que **escreve** é ato gerencial autorizado, com registro.

| # | Operação | Por que exige autorização | Ferramenta suportada |
|---|---|---|---|
| A-1 | Aplicar M-A/M-B em dev/homologação/produção | é **ato de deploy** (`F3-P02`) e cria os dois escopos em todas as empresas | `php artisan migrate` no pipeline |
| A-2 | Desativar / reativar escopo (`modules.is_active`) | muda o que o produto permite fazer (§6; F2-08 §3.4/A2) | SQL especificado (§6.3/§6.5), sob autorização |
| A-3 | Conceder os escopos a um perfil | confere poder de alterar **custo** de todos os orçamentos futuros | **API de permissões** (§7.7) quando o grupo é **travado** — o caso do gestor com template `admin` (§7.5); tela de Perfis (§7.3) quando não é |
| A-4 | Revogar os escopos de um perfil | idem, no sentido inverso (DP-SC-06); **risco de herança**: confira o pai antes (§1.6) | **API de permissões** (§7.7) para grupo travado; tela de Perfis (§7.3) para grupo não travado |
| A-5 | Criar/duplicar perfil com template `admin` | duplicação **copia** as concessões (§7.4) | tela de Perfis (ou API) |
| A-6 | Alterar `groups.group_template_id` ou o nome de um grupo | muda o que o produto reconhece como gestor (P-1/P-2) | **nada** por SQL; avaliar com engenharia |
| A-7 | Editar `group_templates` / `group_template_permissions` | muda a herança de **todos** os grupos daquele template | nada por SQL; avaliar com engenharia |
| A-8 | Apagar linhas de permissão ou módulos | irreversível na prática (§8.1) | **proibido** |
| A-9 | Editar o registro em `migrations` | corrompe o controle de schema | **proibido** |
| A-10 | Rodar `migrate:rollback` "para desfazer" | não desfaz (§8.1) e pode confundir o histórico | **proibido** |
| A-11 | Reativar grupo **inativo** (`groups.is_active = 0`) | **nenhum** endpoint do produto gerencia grupo inativo (§7.6) — sem isso, o perfil não aparece e não recebe concessão | **nada** por SQL; ato de engenharia/gerência, com registro |

**Registro mínimo de qualquer A-n:** data/hora, solicitante, autorizador, escopo, empresa(s)/perfil(is) afetados, motivo, comandos/rotas executados, resultado e snapshot (§8.3).

---

## 10. Gabarito de valores esperados (por cenário)

| # | Cenário | M-A (`modules_*`) | M-B (`template_rows` / `managers_*`) | Anomalia | Leitura |
|---|---|---|---|---|---|
| 1 | **Primeiro deploy saudável** (catálogo com `commercial`, 1 gestor **com linha viva em `commercial`**, sem concessão prévia nos escopos) | `created 2`, `updated 0`, `reactivated 0` | `2` / `total 1`, `granted 2` (`E = 0`), `skipped_no_parent 0`, `skipped_foreign_template 0` | nenhuma | provisionamento completo |
| 2 | **Reexecução** (rodada autorizada, nada mudou) | `created 0`, `updated 2`, `reactivated 0` | `0` / `total 1`, `granted 0`, `skipped 0` | nenhuma | idempotente (R5/R6) |
| 3 | **Primeira instalação por `migrate`** (catálogo só com o que as migrations criam: `productive`, sem testemunhas) | `created 2`, `updated 0`, `reactivated 0`, `parent_module_created 1` | `0` / `total 0` (sem templates e sem grupos) | `parent_module_bootstrapped` | **os escopos são criados aqui** — `[ERRATA ERR-01 — C-04]`; o catálogo comercial **completo** só depois do seeder (`DG-05`) |
| 4 | **Catálogo provisionado que perdeu `commercial`** (testemunhas `dashboard`/`adm`/`cpanel` presentes) | `RuntimeException` — migration **não** registrada, nada escrito | não chega a rodar (batch para) | — | §4.5 |
| 4b | **Catálogo sem `commercial` e sem testemunhas** (≠ cenário 4) | bootstrappa a raiz: `created 2`, `parent_module_created 1` | `0` / `total 0` | `parent_module_bootstrapped` | mesmo desfecho do cenário 3 — a distinção é feita pelas **testemunhas**, não pelo “catálogo não vazio” |
| 5 | **M-B executada antes de M-A** | — | **`RuntimeException`** (não retorna sem conceder) | — | `2026_11_04_120100:104-111` — `[ERRATA ERR-01 — C-04]` |
| 5b | **`commercial` existe e os escopos não** (único silêncio real da M-B) | — | `0` / depende do catálogo | `scope_modules_absent` | `2026_11_04_120100:120-124`; provisionar o catálogo e reaplicar (§4.4, §9) |
| 6 | **Gestor sem linha em `commercial`** | normal | `granted 0`, `skipped_no_parent 1` | `manager_without_parent_row` | §2.5 |
| 7 | **Nome protegido + template estrangeiro** (único grupo da base) | normal | `total 0`, `granted 0`, `skipped_foreign_template 1` | `manager_foreign_template` **e** `no_manager_group` (porque `managers_total = 0` com `groups` não vazio) | §3 (DP-SC-04) + §4.3 item 5 |
| 8 | **Base sem nenhum grupo** | normal | `total 0`, `granted 0` | **nenhuma** (`no_manager_group` só aparece com `groups` não vazio) | nada a fazer |
| 9 | **Escopo desativado** (`is_active = 0`) antes do deploy | `created 0`, `updated 2`, `reactivated 0` | normal | — | `is_active` **permanece** `0` (R6) |
| 10 | **Concessão revogada** por Perfis | — | `granted 0` para aquele gestor/escopo | — | M-B **não** ressuscita (§5.3) |

**Notas de contagem (R1/D-06):** as fórmulas de §4.3 são a referência; nesta tabela, `granted` é sempre **linhas inseridas**, nunca gestores.

- Cenário 2: `granted 0` significa `E = 2` (as duas linhas já existiam); `template_rows 0` é a regra *insert-if-absent* (R5).
- Cenário 6: `skipped_no_parent 1` é contado **uma vez por gestor** — não vira `2` pelos dois escopos.
- Cenário 7: o grupo não entra em `managers_total` (template ≠ `admin`), por isso `total 0` convive com `skipped_foreign_template 1`.
- Cenário 8 vs. 7: `no_manager_group` só aparece quando **existe** grupo vivo na base (`groups` não vazio); base sem grupos = `total 0` **sem** anomalia.
- Cenário 10: a linha revogada conta como existente (`E`), logo `granted 0` e **nada** é ressuscitado (R3).

**Assinatura de um deploy saudável:** duas linhas `INFO` com `migration` `"M-A"` e `"M-B"` (nessa ordem), `modules_reactivated = 0` nas duas, nenhuma linha `WARNING … commercial_navigation_anomaly`, e §1.1/§1.2/§1.3 fechando exatamente com o gabarito. **Exceção — primeira instalação (cenário 3):** o `WARNING` com `["parent_module_bootstrapped"]` é **esperado** e é o registro de que a raiz `commercial` nasceu ali (M-A `2026_11_04_120000:193-205`), não um sinal de catálogo inconsistente — `[ERRATA ERR-01 — C-04]`.

---

## 11. Limites deste runbook e pendências

### 11.1 O que este documento **não** faz

| Proibição | Situação |
|---|---|
| Executar código, migrations ou seed | **nenhum** comando foi executado |
| Alterar banco ou dado | **nenhuma** sessão de banco aberta (nem `SELECT`) |
| Reverter funcionalmente | os procedimentos de §6/§8 são **especificados**, com autorização obrigatória (§9) |
| Substituir a tela de Perfis | conceder/revogar é sempre pela tela/API (A-3/A-4) |
| Identificar empresa por log | impossível por desenho (§4.1, R-0.5) |
| Cobrir `commercial.pricing_policies` | é F6, com SPEC própria; o mecanismo será o mesmo (R-1) |
| Resolver a **herança de permissões** | comportamento existente do produto, documentado como **risco** em §1.6 (F3-SC-R06); **nenhuma** política de autorização foi alterada nesta revisão |
| Gerenciar grupo **inativo** | nenhum endpoint do produto faz isso (§7.6); reativação é ato de engenharia/gerência (§9, A-11) |

### 11.2 Pendências registradas

| ID | Pendência | Gravidade | Bloqueia |
|---|---|---|---|
| **F3-SC-R01** | Homologação deste runbook (**R1**) pelo Gerente — inclusive o aceite das correções **D-01…D-11** (§0.3) | média | uso operacional formal |
| **F3-SC-R02** | Definir **usuário de banco somente leitura** para suporte (§0.2); hoje a instrução depende do usuário da aplicação | média | execução segura de §1–§8.3 |
| **F3-SC-R03** | O exemplo de log de §4.1 é **sintético** (formato verificado em `config/logging.php`), não uma captura de deploy real — `F3-P02` continua sendo o item que fecha essa prova | baixa | evidência de deploy real |
| **F3-SC-R04** | A descrição de §3.3/§7.5/§7.6/§1.6 vem de **leitura de código**: `guardAdministratorGroup`, `hasPermission`, `findGroup` e `GroupController` **não** têm teste direto de cobertura (F2-08 §2.5; verificado também no índice CodeGraph desta revisão) | baixa | rigor da prova |
| **F3-SC-R05** | Validar §1–§3 em **homologação** antes de operar em produção (nomes de coluna/tabela conferidos no schema, mas nunca executados contra base real nesta entrega) | média | uso em produção |
| **F3-SC-R06** | **Risco funcional — herança:** revogar um escopo em Perfis pode **não** revogar o acesso quando o perfil mantém o módulo-pai (`commercial`) ativo (§1.6). Não é falha de M-A/M-B e **não** foi corrigido em F3-SC | **alta** | prometer **revogação efetiva** a um gestor (§7.3, §9/A-4) |
| **F3-SC-R07** | Grupos **inativos** não são gerenciáveis por nenhum endpoint (§7.6) e não há caminho de produto para reativá-los | média | concessão/revogação em perfil inativo; suporte a "perfil sumiu" |
| **F3-SC-R08** | `modules.is_permissionable = 0` em escopo **adotado** não é corrigido por M-A (§1.1, §4.5) — exige ato de engenharia | baixa | integridade do catálogo (não revoga acesso) |

### 11.3 Rastreabilidade documental

| Documento | Papel |
|---|---|
| `GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` (**R2**) | decisões R1–R8, P2–P7, §3.3/§3.4-A2 (reversão) e §4.4 (contadores) |
| `GRAF-COM-B1-F3-02-fechamento-decisoes.md` (**R1**) | aprovações de classe A e B, SD-01 (mecanismo = R-1) e SD-02 (nomenclatura F3-SC/F3-CF) |
| `GRAF-COM-B1-F3-relatorio.md` (**R2**) | estado da entrega M-A/M-B (31 casos, 8 controles negativos, evidências) |
| `GRAF-COM-B1-ARQ-02.md` (**R3**) | mecanismo R-1 no contrato de integração (escopos por migration, não por seeder) |
| **Auditoria `F3-SC-R01`** (defeitos **D-01…D-11**) | origem das correções desta revisão — mapa D-n → seção em **§0.3** |
| `GRAF-COM-B1-F3-SC-runbook-operacional.md` (**R0**) | primeira emissão; substituída pela **R1** (§0.3) |

**Veredito deste documento (R1):** **CORRIGIDO E EMITIDO** — **D-01…D-11 endereçados**, com três seções novas (§1.6 herança de permissões, §7.6 grupo inativo, §7.7 autorização da API de permissões) e nenhum procedimento de escrita executado por ele. A homologação formal do texto permanece pendente (**F3-SC-R01** de §11.2). **Ressalva registrada:** a herança de permissões é **risco funcional** (F3-SC-R06) — ***não*** uma correção de segurança concluída.
