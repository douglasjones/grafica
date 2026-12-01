# GRAF-COM-B2-DEV-01-FIX-01 — Liberação de acesso e validação funcional da Precificação no DEV

**SPEC:** GRAF-COM-B2-DEV-01-FIX-01
**Executor:** Cline + DeepSeek (`senior-fullstack-developer`)
**Ambiente:** MacBook Air M1 — DEV (`infrastructure/dev`, containers `gpros_grafica_dev_*`)
**Data:** 19 de novembro de 2026
**Veredito:** **CONCLUÍDO (opção A)** — a causa raiz foi o **provisionamento**: o escopo
`commercial.pricing_policies` **não existia** no banco do DEV porque **6 migrations estavam pendentes**
(batch 20). Com a autorização do Gerente, as migrations foram aplicadas (batch **21**), o módulo
(`id 44`) e a concessão ao grupo **Administrador** (id 2) nasceram **junto com a própria migration** e a
tela passou a abrir a listagem real: `GET /permissions` **200** com `view/create/update`, `GET /` **200**
com `data: []`. Nenhum dado de negócio foi criado e **nenhum arquivo de produto foi alterado**.

---

## §0 · Controle

| Item | Situação |
|---|---|
| Escopo e grupo identificados | **SIM** (§2) |
| Alteração necessária documentada antes da escrita | **SIM** (§5) |
| Escrita executada no DEV | **SIM** — `php artisan migrate --force`, 6 migrations, batch 21 (§13.1), após autorização **opção A** |
| Validação com sessão real | **SIM** — login real + `GET /permissions`/`GET /` + navegador CDP, 8/8 (§13.3/§13.4) |
| Código / frontend / migrations / contratos alterados | **NÃO** |
| Suíte completa / roteiro CDP integral | **NÃO executados** (proibido pela SPEC); só o roteiro mínimo desta fase |
| Dados de negócio criados | **NÃO** — `pricing_policies` com 0 linhas |
| Commit / push / deploy | **NÃO** |
| E14/E15/E16 | **NÃO iniciados** |

---

## §1 · Método

1. Descoberta de código pelo **CodeGraph** (obrigatório pelo `AGENTS.md`): `codegraph_explore` sobre
   `PermissionService hasPermission EnsureModulePermission GroupModulePermission group_template_permissions
   commercial.pricing_policies` (44 símbolos / 3 arquivos) e sobre
   `PricingPolicyController permissions routes commercial pricing-policies module.permission`
   (34 símbolos / 5 arquivos), completado por leitura direta dos arquivos apontados.
2. Leitura **somente leitura** do banco do DEV (`gpros_grafica_dev`, MySQL 8.0) por `SELECT`/`SHOW`,
   sem `INSERT`/`UPDATE`/`DELETE`.
3. Verificação do conjunto pendente de migrations por `php artisan migrate --pretend` (não grava) e
   **conferência empírica pós-`--pretend`** de que o estado do banco não mudou (§4.3).

**Ferramentas CodeGraph usadas:** `mcp__codegraph.codegraph_explore` (2 chamadas). O índice estava
atualizado (leitura *on-disk* byte a byte dos símbolos retornados).

---

## §2 · Vínculo do usuário (escopo e grupo identificados)

Medição direta no DEV (`SELECT`, §12.1):

| Objeto | Valor medido |
|---|---|
| Usuário | `id = 2` · `admin@gpros-grafica.test` · `status = active` · `role = admin` · `must_change_password = 0` |
| Empresa do usuário | `company_id = 2` → `GPROS Gráfica (Teste)` (`companies.status = active`) |
| **Grupo vinculado** | `group_id = 2` → **`Administrador`** · `company_id = 2` · `group_template_id = 2` · `is_active = 1` |
| Template do grupo | `group_templates.id = 2` → `Admin` (`slug = admin`) |
| Outros grupos da empresa | `2920 Homologação GRAF-BASE-02.2`, `3253`/`3254` QA-R11 — **sem template**, ficam fora da camada 3 |

Concessões vivas do grupo 2 na raiz comercial (`group_module_permissions`, todas `deleted_at IS NULL`):

| Módulo | id | view | create | update | delete |
|---|---|---|---|---|---|
| `commercial` (raiz) | 31 | 1 | 1 | 1 | 1 |
| `commercial.customers` | 32 | 1 | 1 | 1 | 1 |
| `commercial.catalog` | 33 | 1 | 1 | 1 | 1 |
| `commercial.categories` | 34 | 1 | 1 | 1 | 1 |
| `commercial.configurations` | 42 | 1 | 1 | 1 | 1 |
| `commercial.cost_rules` | 43 | 1 | 1 | 1 | 1 |
| `commercial.pricing_policies` | — | **módulo inexistente** | — | — | — |

Módulos comerciais existentes no DEV: `31 commercial` (level 2), `32 customers`, `33 catalog`,
`34 categories`, `42 configurations`, `43 cost_rules`. **Não existe** linha com
`slug = 'commercial.pricing_policies'`.

---

## §3 · Como o escopo é concedido (arquitetura vigente)

A cadeia é de **três** camadas, e **nenhuma delas é escrita manual de permissão**:

1. **Camada 1 — o módulo nasce por *migration*, nunca por seeder** (mecanismo **R-1** do ARQ-02 §9.6).
   `2026_11_11_120100_provision_commercial_pricing_policies_permission.php` (**M-C**) cria
   `commercial.pricing_policies` como `level 3`, filho de `commercial`, com **`route = NULL`** e
   `icon = NULL` de propósito (§5.7 / `P-B1-23`: não há item de menu; a entrada é o atalho do Catálogo),
   `is_permissionable = true`, `role_required = NULL`, `order = 6`.
2. **Camada 2 — template `admin`**: `group_template_permissions` recebe `view/create/update = 1` e
   **`can_delete = 0`** (*insert-if-absent*; não sobrescreve decisão de template).
3. **Camada 3 — gestor (G-4R)**: para todo grupo **não excluído** com
   `LOWER(name) ∈ {'admin','administrador'}` **e** (`group_template_id` = template `admin` **ou** `NULL`),
   grava uma linha em `group_module_permissions` com as flags **herdadas do pai `commercial`** e
   `can_delete = 0`. *Insert-if-absent*, enxergando inclusive linhas *trashed* (o *unique*
   `(group_id, module_id)` não inclui `deleted_at`). Não filtra `groups.is_active`.

**Resolução em runtime** (`PermissionService::hasPermission`, linhas 546-585):

```
módulo ativo por slug  →  ausente ⇒ false (403 no middleware)
concessão viva do grupo no escopo  →  decide (a linha explícita vence)
revogação explícita (linha trashed)  →  nega (F3-SC-R06)
herança do pai (commercial)  →  aplica as flags do pai
```

**Mecanismo humano existente** (para depois da camada 1): a matriz de perfis
(`PUT /api/v1/groups/{id}/permissions`, exigindo `users.perfis,update`) lista o escopo e permite
ligar/desligar `view/create/update`. **Mas a matriz apenas edita concessões de módulos que já existem** —
ela **não cria** o módulo. É exatamente esse o bloqueio atual.

**Consequência para o caso do Gerente:** o grupo `Administrador` (id 2) **já seria** o destinatário da
camada 3 (nome + template batem) e ainda herdaria do pai `commercial` (1/1/1). Logo, **aplicada a
migration M-C, a concessão aparece sozinha** — não é preciso escrever permissão à mão em nenhum grupo.

---

## §4 · Estado medido do DEV (causa raiz)

### 4.1 · Migrations pendentes — **6**, não apenas o escopo

`php artisan migrate --pretend` no container `gpros_grafica_dev_backend` (batch máximo aplicado = **20**):

| Ordem | Migration | O que escreve |
|---|---|---|
| 1 | `2026_11_05_120400_create_quote_item_cost_snapshots_table` | tabela `quote_item_cost_snapshots` (resíduo da fase de custo, **não** aplicada) |
| 2 | `2026_11_11_120000_create_pricing_policies_table` | tabela `pricing_policies` |
| 3 | `2026_11_11_120100_create_pricing_policy_versions_table` | tabela `pricing_policy_versions` |
| 4 | `2026_11_11_120100_provision_commercial_pricing_policies_permission` | **escopo** + template `admin` + **concessão ao grupo 2** |
| 5 | `2026_11_11_120200_create_pricing_policy_item_markups_table` | tabela `pricing_policy_item_markups` |
| 6 | `2026_11_11_120300_create_quote_item_price_snapshots_table` | tabela `quote_item_price_snapshots` (FK → `quote_item_cost_snapshots`) |

A #1 não é dependência do E12/E13, mas a **#6** depende dela; a #6 fecha o snapshot de preço (E15/E16) e
entra no mesmo `migrate`.

### 4.2 · O que a ausência do módulo produz hoje

- `EnsureModulePermission:27-34` busca `Module::where('slug')->where('is_active', true)->first()`;
  **nulo ⇒ `{"message": "Forbidden"}`, HTTP 403**, antes de qualquer checagem de concessão.
- `PermissionService::hasPermission:553-560` também devolve `false` quando o módulo não existe.
- No frontend (`precificacao/page.tsx:104-124`), `403` **é** o estado restrito: a tela mostra
  “Acesso restrito” e **não** chama a listagem (§8.2). O sintoma relatado é consequência direta do §4.1,
  **não** de uma permissão faltando no grupo.

### 4.3 · Confirmação de que `--pretend` não gravou nada

```
modules com slug='commercial.pricing_policies' = 0
tabelas 'pricing%'                              = 0
tabelas 'quote_item_%snapshot%'                 = 0
MAX(batch) em `migrations`                      = 20
```

---

## §5 · Alteração necessária (apresentada **antes** de qualquer escrita)

**Uma única escrita de infraestrutura**, pelo caminho operacional documentado
(`infrastructure/dev/README.md` §5, linha 141 — “somente com autorização”):

```bash
docker exec gpros_grafica_dev_backend php artisan migrate --force
```

Efeitos exatos, todos derivados do código já existente (nenhum arquivo alterado):

| Camada | Escrita | Destino |
|---|---|---|
| Schema | 5 tabelas: `quote_item_cost_snapshots`, `pricing_policies`, `pricing_policy_versions`, `pricing_policy_item_markups`, `quote_item_price_snapshots` | banco `gpros_grafica_dev` |
| Camada 1 | `modules`: `commercial.pricing_policies`, `level 3`, `parent_id 31`, `route NULL`, `icon NULL`, `order 6`, `is_permissionable 1`, `role_required NULL`, `is_active 1` | 1 linha nova |
| Camada 2 | `group_template_permissions`: template `admin` (id 2) × escopo novo → `view/create/update 1`, `can_delete 0` | 1 linha nova |
| Camada 3 | `group_module_permissions`: **somente** grupos com nome protegido + template admin ⇒ hoje **apenas o grupo 2 (`Administrador`)** → `view/create/update 1` (herdados de `commercial`), `can_delete 0`, `created_by NULL` | 1 linha nova |

Cuidados já embutidos na migration (verificados no código): *insert-if-absent* nas três camadas; `is_active`
fora do `UPDATE`; `down()` **inerte** (reversão funcional = `is_active = 0`); sem tocar empresas, grupos ou
concessões de terceiros (**os grupos 2920/3253/3254 não recebem nada**).

**Não é necessária nenhuma escrita manual de permissão** e **nenhuma alteração de código, contrato ou
política de acesso**: a concessão ao gestor é consequência prevista do próprio provisionamento.

---

## §6 · “Dados reais” na listagem (E13)

Depois da migration, `GET /api/v1/commercial/pricing-policies` responde **200 com `data: []`** — não há
seeder nem fixture de política de precificação no repositório (`grep PricingPolicy` em
`backend/database/seeders` e `backend/app/Console` → **0** ocorrências). Consequências para o aceite:

- **E12 (acesso)** e **E13 (listagem real vazia)** são comprováveis só com a migration;
- **colunas, ordenação, indicador “Situação” e busca** só são observáveis com **≥ 1 política** — a busca é
  **local** (§8.3.1) e o grid só aparece com linhas;
- criar a política exige `POST /api/v1/commercial/pricing-policies` (permissão `create`, concedida pela
  camada 3) e é **dado novo**: a SPEC proíbe “criar dados artificiais sem autorização”.

Portanto o aceite completo depende de uma **segunda autorização** (opção **B** do §7).

---

## §7 · STOP — decisão do Gerente

> **Decisão recebida em 2026-11-19: opção A** — aplicar as 6 migrations no DEV (executado às 15:02:11) e
> validar a listagem **vazia**, sem criar dado. A execução autorizada está registrada no **§13**; a tabela
> abaixo fica como registro da decisão solicitada.

| Opção | O que autoriza | O que fica comprovado |
|---|---|---|
| **A** | `docker exec gpros_grafica_dev_backend php artisan migrate --force` (6 migrations) | E12 (200 + `view/create/update`, `delete:false`), E13 com resposta real **vazia**, fim do estado restrito, navegação pelo atalho do Catálogo |
| **B** *(recomendada)* | A **+** criar **1** política real pela própria API (`POST`, nome declaradamente de homologação) | A **+** colunas, ordenação, indicador “Situação” e busca operando sobre dado real, sem resposta injetada |
| **C** | Nada | Bloqueio permanece registrado; E12/E13 seguem não verificáveis no DEV |

Riscos declarados: (i) as 6 migrations estão **não commitadas** (`??` no `git status`) — aplicá-las no DEV
antecede o commit (DEV ≠ produção, mas fica registrado); (ii) o conjunto inclui as migrations #1 e #6, de
escopo vizinho (snapshot de custo/preço), necessárias por FK e **sem expor rota nova**; (iii) não há backup
do banco DEV nesta fase.

---

## §8 · Plano de execução (somente após autorização)

1. `docker exec gpros_grafica_dev_backend php artisan migrate --force` e captura do log estruturado
   `gpros.provision.commercial_navigation` (M-C) com os contadores.
2. Conferir por `SELECT`: módulo criado (`level 3`, `route NULL`, `is_active 1`), linha do template `admin`,
   linha do grupo 2 (`1/1/1/0`) e **zero** linhas novas para os grupos 2920/3253/3254.
3. Sessão real com `admin@gpros-grafica.test` (credenciais do Gerente; o arquivo
   `~/.config/gpros-grafica-core/core-credentials.json` **não está** presente no container atual):
   `GET /api/v1/commercial/pricing-policies/permissions` → `200 {view,create,update,delete:false}`;
   `GET /api/v1/commercial/pricing-policies` → `200 {data: []}` (A) ou 1 linha (B).
4. Só na opção B: `POST /api/v1/commercial/pricing-policies` com 1 política de homologação e nova leitura da
   lista para comprovar colunas/ordenação/busca (busca **local**, sem novo request).
5. Aceite visual do Gerente na URL do §9. Sem suíte completa, sem roteiro CDP integral.


---

## §9 · URL e instruções mínimas para aceite

- **URL:** `http://127.0.0.1:8090/configuracoes-comerciais/precificacao`
- **Atalho oficial:** Catálogo (`/catalogo`) → botão **“Precificação”** (`#catalog-pricing-link`).
- **Login:** `admin@gpros-grafica.test` (senha do Gerente; `must_change_password = 0`).
- **Esperado (A):** título **Precificação**, subtítulo “Defina markup sobre o custo. A política não contém
  preço.”, botão **Atualizar** e o estado vazio honesto “Nenhuma política de precificação ainda.”
  O card **“Acesso restrito” não deve mais aparecer**.
- **Esperado (B):** `DataGrid` com as 5 colunas **Política · Última versão · Markup padrão · Situação ·
  Publicada**, ordenação por cabeçalho e busca **“Buscar por nome”** filtrando localmente (sem chamada de
  rede), com badge de Situação derivado de `latest_version` (`pricingPolicyCompleteness`).
- **Negativos que devem continuar valendo:** nenhum “Nova política” (E15 fora desta entrega), nenhuma
  navegação por linha, `delete: false` no envelope de capacidades.

---

## §10 · Restrições da SPEC — cumprimento

| Restrição | Cumprimento |
|---|---|
| Não modificar backend/frontend/migrations/contratos | **cumprido** — nenhum arquivo de código tocado |
| Não usar respostas injetadas | **cumprido** — zero interceptação; medição por `SELECT`/`--pretend`/leitura de código |
| Não alterar permissões de outros grupos/empresas | **cumprido** — nada foi escrito; a migration só alcança o grupo 2 |
| Não criar dados artificiais sem autorização | **cumprido** — nenhuma política criada; §6 pede autorização |
| Não executar suíte completa / roteiro CDP integral | **cumprido** |
| Não iniciar E14/E15/E16 | **cumprido** |
| Não commit/push/deploy | **cumprido** |

---

## §11 · Pendências

| ID | Pendência |
|---|---|
| **B2DEV-P01** | ~~Autorização do Gerente para a opção A ou B~~ — **RESOLVIDO**: opção **A** autorizada e executada (§13) |
| **B2DEV-P02** | As 6 migrations estão não commitadas; o commit de E12/E13 vem depois do aceite |
| **B2DEV-P03** | Sem backup do banco DEV antes da aplicação das migrations (não solicitado nesta fase) |
| **B2DEV-P04** | Credenciais do administrador não estão no container; o aceite depende do Gerente |
| **B2DEV-P05** | `P-B1-23` permanece: sem E15/E16 não há criação de política pela tela; a opção B cria por API |
| **B2DEV-P06** | Os dois `*.log` do roteiro são **gitignored** (`.gitignore:62`); o conteúdo relevante está transcrito no §13.1/§13.4 e o veredito máquina-legível fica em `b2devfix01-qa.json` (versionado) |

---

## §12 · Evidências (comandos executados)

### 12.1 · Consultas somente leitura

```sql
SELECT u.id, u.name, u.email, u.company_id, u.group_id, u.status, u.role,
       g.name, g.group_template_id, g.is_active
FROM users u LEFT JOIN `groups` g ON g.id = u.group_id
WHERE u.email LIKE 'admin@gpros-grafica.test';   -- 2 | 2 | 2 | active | admin | Administrador | 2 | 1

SELECT id, slug, name, level, parent_id, route, is_active, is_permissionable
FROM modules WHERE slug LIKE 'commercial%';       -- 31,32,33,34,42,43 (sem pricing_policies)

SELECT p.id, p.group_id, p.module_id, m.slug, p.can_view, p.can_create, p.can_update, p.can_delete
FROM group_module_permissions p JOIN modules m ON m.id = p.module_id
WHERE p.group_id = 2;                             -- 14910..14920 + raízes users/settings

SELECT MAX(batch) FROM migrations;                -- 20
```

### 12.2 · Migrations pendentes (sem escrita)

`docker exec gpros_grafica_dev_backend php artisan migrate --pretend` → 6 migrations listadas no §4.1
(com o SQL de cada tabela), seguido da conferência de estado do §4.3 (**0** tabelas, **0** módulo, batch 20).


---

## §13 · Execução autorizada (opção A) — resultado

**Veredito: CONCLUÍDO (opção A)** — o gestor entrou na Precificação, a tela deixou de cair no estado
restrito e a listagem responde com a verdade do banco (**vazia**). Nenhum dado de negócio foi criado.

### 13.1 · Migrations aplicadas (2026-11-19 15:02:11, batch 21)

```
INFO  Running migrations.

  2026_11_05_120400_create_quote_item_cost_snapshots_table ........... 1s DONE
  2026_11_11_120000_create_pricing_policies_table .............. 172.06ms DONE
  2026_11_11_120100_create_pricing_policy_versions_table ....... 225.00ms DONE
  2026_11_11_120100_provision_commercial_pricing_policies_permission
     [2026-11-19 15:02:11] local.INFO: gpros.provision.commercial_navigation
     {"migration":"M-C","modules_reactivated":0,"modules_created":1,"modules_updated":0,
      "template_rows":1,"managers_total":1,"managers_granted":1,
      "managers_skipped_no_parent":0,"managers_skipped_foreign_template":0} 32.56ms DONE
  2026_11_11_120200_create_pricing_policy_item_markups_table ... 246.17ms DONE
  2026_11_11_120300_create_quote_item_price_snapshots_table .... 339.15ms DONE
```

Contadores do log coincidem com o previsto no §5: **1** módulo criado, **1** linha de template,
**1** gestor identificado e **1** gestor concedido, **0** reativações.

### 13.2 · Estado do banco depois da aplicação

| Objeto | Resultado |
|---|---|
| `modules` | `id 44 · commercial.pricing_policies · "Políticas de precificação" · level 3 · parent 31 · route NULL · icon NULL · order 6 · is_active 1 · is_permissionable 1 · role_required NULL` |
| `group_template_permissions` | 1 linha: `module 44 × template 2 (admin)` → `view 1 / create 1 / update 1 / delete 0` |
| `group_module_permissions` | **1 única linha**: `id 15619 · company 2 · group 2 (Administrador) · module 44 · 1/1/1/0 · created_by NULL · deleted_at NULL` — **nenhum outro grupo recebeu nada** |
| Tabelas novas | **5** (`pricing_policies`, `pricing_policy_versions`, `pricing_policy_item_markups`, `quote_item_cost_snapshots`, `quote_item_price_snapshots`) |
| `migrations` | `MAX(batch) = 21` |
| `pricing_policies` | **0 linhas** (nenhum dado criado) |

### 13.3 · API com sessão real (curl, `admin@gpros-grafica.test`)

| Chamada | Resultado |
|---|---|
| `POST /api/v1/auth/login` | `200` (token emitido; `company_id 2`, `group_id 2`, `role admin`) |
| `GET /api/v1/commercial/pricing-policies/permissions` | `200 {"data":{"view":true,"create":true,"update":true,"delete":false}}` |
| `GET /api/v1/commercial/pricing-policies` | `200 {"data":[]}` |
| `GET /api/v1/me/modules` | `200` (4 módulos — **sem** entrada nova: o escopo tem `route NULL`, como projetado; o menu não ganhou item) |
| `GET /api/v1/groups/2/permissions` | `200` com `commercial.pricing_policies` listado (`id 44`, `level 3`, `is_overridden true`) — a matriz de perfis passa a enxergar o escopo |

### 13.4 · Navegador real (CDP, sem injeção) — **8/8 verificações**

Roteiro novo `docs/reports/evidence/GRAF-COM-B2-DEV-01-FIX-01/gpros-b2devfix01-qa.mjs` (Node 22 +
Chrome headless, 1600 × 1000, login real, **nenhum** `Fetch.fulfillRequest`):

| Verificação | Resultado |
|---|---|
| **V1** login real | `HTTP 200 · admin@gpros-grafica.test` |
| **V2** `GET /permissions` | `200` e capacidades **exatamente** `{view:true,create:true,update:true,delete:false}` |
| **V3** `GET /` | `200`, `data.length = 0` |
| **V4** tela sem estado restrito | título e subtítulo presentes, **`Acesso restrito` ausente**, sem erro de permissões |
| **V5** estado vazio honesto | “Nenhuma política de precificação ainda.” com `0` linhas e `0` tabelas — nada inventado |
| **V6** rede da tela | `/permissions` ×3 e `/` ×2, **todas 200**, **zero** `4xx/5xx` |
| **V7** atalho do Catálogo | `#catalog-pricing-link` → `/configuracoes-comerciais/precificacao`, vazio visível, sem restrito |
| **V8** higiene | **0** escritas (só `POST /auth/login`), **0** erros de API, **0** erros de console |

`veredito: APROVADO — 8/8`, `exit 0`, 141 requisições observadas. Evidências na pasta
`docs/reports/evidence/GRAF-COM-B2-DEV-01-FIX-01/`: `01-precificacao-liberada.png`,
`02-catalogo-atalho.png`, `03-precificacao-via-atalho.png`, `b2devfix01-qa.json`,
`b2devfix01-qa-run.log`, `b2devfix01-execucao1.log`, `b2devfix01-execucao2.log`.

### 13.5 · Antes × depois (o roteiro não é tautológico)

- **Antes** (SPEC anterior, mesma tela, 2026-11-19 14:42): `01-estado-real-restrito.png` e
  `04-estado-restrito.png` em `evidence/GRAF-COM-B2-DEV-01/`, com o card **“Acesso restrito”** — o `403` do
  middleware porque o módulo não existia.
- **Depois** (esta execução, 15:05): a mesma rota, mesmo usuário, mostra **Precificação** com o estado
  vazio e `GET /permissions` `200`.

O que mudou foi **apenas o banco** (migration aplicada); nenhuma linha de produto foi alterada. Logo o
verde do V4/V6 não pode vir do código: ele só existe porque a concessão passou a existir.

### 13.6 · O que **não** ficou comprovado (limite declarado da opção A)

- **Colunas preenchidas, ordenação e busca com resultado**: sem nenhuma política, o `DataGrid` não é
  renderizado (`0` tabelas) e a busca local não tem o que filtrar. Continua **`B2DEV-P05`**.
- **Criação de política pela tela**: fora de escopo (`CB1-E15`/`E16`); “Nova política” não aparece, como
  esperado.
- **Negação para grupo sem o escopo**: não há segundo usuário com credencial conhecida no DEV; a prova
  negativa de isolamento é o §13.2 (uma única linha concedida, ao grupo 2).


### 13.7 · Defeito do próprio roteiro (não do produto)

A primeira execução saiu **7/8**: **V1** falhou com `HTTP 200 · null` porque o probe lia
`data.email` do `/auth/me`, mas `AuthService::authenticatedUser` devolve `data.user.email`
(`AuthService.php:103-108`). Corrigido o campo lido (`body?.data?.user?.email`), a segunda execução saiu
**8/8**. Os dois logs estão versionados (`b2devfix01-execucao1.log` e `b2devfix01-execucao2.log`) — o
primeiro fica como registro do falso negativo, não como falha do produto.

### 13.8 · Restrições da SPEC nesta execução

| Restrição | Cumprimento |
|---|---|
| Não modificar backend/frontend/migrations/contratos | **cumprido** — `git status` só com `docs/` desta fase |
| Não alterar permissões de outros grupos/empresas | **cumprido** — 1 linha, grupo 2 |
| Não criar dados artificiais | **cumprido** — opção A; `pricing_policies` = 0 linhas |
| Não usar respostas injetadas | **cumprido** — roteiro sem `Fetch.fulfillRequest` |
| Não rodar suíte completa / roteiro CDP integral | **cumprido** — só o roteiro mínimo desta fase |
| Não commit/push/deploy | **cumprido** |
| E14/E15/E16 | **não iniciados** |

### 13.9 · Próxima ação objetiva

1. **Gerente:** aceite visual em `http://127.0.0.1:8090/configuracoes-comerciais/precificacao`
   (`admin@gpros-grafica.test`) — a tela deve mostrar **Precificação** com “Nenhuma política de
   precificação ainda.” e **nenhum** card de acesso restrito; o mesmo pelo Catálogo → **Precificação**.
2. **Autorizar a opção B** (criar 1 política de homologação pela API) quando quiser fechar **colunas,
   ordenação e busca** — hoje é `B2DEV-P05`.
3. **Commit** da fase E12/E13 (as 6 migrations estão `??`): sugestão
   `feat(commercial): provisiona escopo de política de precificação e libera a tela no DEV (GRAF-COM-B2-DEV-01-FIX-01)`,
   separando os arquivos `M` herdados de entregas anteriores.

