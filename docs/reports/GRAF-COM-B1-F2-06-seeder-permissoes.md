# GRAF-COM-B1-F2-06 — Seeder de permissões: F2, F3 ou dividido

**Produto:** GPROS Gráfica · **Módulo:** Comercial (B1) — fase **F2** (migrations M1–M5)
**SPEC de origem:** GRAF-COM-B1-F2-06 (decisão **F2-D05** — fase responsável pelo seeder das permissões comerciais)
**Documentos de entrada:** `GRAF-COM-B1-ARQ-02.md` **R2** (§9.6 :1672, §10 :1686-1692, §10.1 :1694-1703, §14.1 :2013, §15.2 :1162 e :2164, §19 :2217) · `GRAF-COM-B1-F2-01-preparacao.md` (§2.0, §2.1, §4.3) · `GRAF-COM-B1-F2-05-indices-multiempresa.md` (§0.4, §11)
**Natureza desta entrega:** **decisão documental somente leitura** — nenhum código, migration, seeder, schema, dependência ou dado é alterado
**Data:** 4 de novembro de 2026

> **Veredito deste documento:** 🟩 **F2-D05 APTA PARA APROVAÇÃO** — fase responsável: **F3** (alternativa **B**), isto é, **o seeder não pertence à F2**. A R2 tem **contradição interna** explícita entre §10.1 (que atribui `CoreModuleSeeder.php` à **F2**) e §19 (que exige `D-B1-07` no `CoreModuleSeeder` como **gate de saída da F3**) — resolvida por **uma** emenda textual ratificada pelo Gerente (**F2-D05-P01**). Ficam registradas **3** pendências adicionais, sendo **uma de segurança** (**F2-D05-P02**, herança do agrupador) que **não** bloqueia esta atribuição porque o risco é **invariante à fase**. **A implementação da F2 não foi iniciada.**

---

## 0. Escopo, método e limites

### 0.1 O que esta rodada faz e o que não faz

| Faz | Não faz |
| --- | --- |
| Decide **F2-D05** com evidência medida: **F2**, **F3** ou **dividido** | **Não** edita `CoreModuleSeeder.php`, nenhum seeder, migration, model, controller, rota ou request |
| Prova **como** o registro de permissões funciona hoje (cadeia de seeders, gate de rota, herança, templates, idempotência) | **Não** roda `db:seed`, `gpros:provision-core`, `migrate`, suíte, build, roteiro ou `git commit` |
| Define o **contrato** de identificadores, rótulos, ordem e forma de registro, pronto para a F3 executar | **Não** decide a **atribuição de flags por grupo** (é ato administrativo em Perfis, não de seeder) |
| Entrega os **testes mínimos** e os **comandos de verificação** da F3 | **Não** altera a R2 (`docs/reports/GRAF-COM-B1-ARQ-02.md` fica intacta) |
| Registra riscos residuais, divergências e pendências do Gerente | **Não** abre F2-D01/D02/D03/D04/D06/D07 nem qualquer fase do B1 |

### 0.2 Método de descoberta (ordem obrigatória do `AGENTS.md`)

| Etapa | Ferramenta | Resultado |
| --- | --- | --- |
| 1 | `mcp__codegraph.codegraph_explore` — “`PermissionService hasPermission EnsureModulePermission Module`” | **alto sinal**: `hasPermission`, `permissionMatrixModules`, `saveGroupPermissions`, `cloneActiveTemplatesToCompany`, `EnsureModulePermission::handle` |
| 2 | `mcp__codegraph.codegraph_explore` — “`CoreModuleSeeder CoreProvisionSeeder GroupTemplateSeeder DatabaseSeeder`” | **alto sinal**: `run()` dos seeders e a cadeia `PlanSeeder → CoreModuleSeeder → CoreAvailableServicesSeeder → GroupTemplateSeeder` |
| 3 | `mcp__codegraph.codegraph_explore` — “`ProvisionCoreCommand CompanyController store GroupController permissions`” | **alto sinal** para o comando; **médio** para `CompanyController::store` (a clonagem de templates aparece como chamada, sem o corpo) |
| 4 | Complemento por leitura direta (permitido pelo `AGENTS.md` para linhas exatas) | `read_files`/`grep -n`/`sed -n` em seeders, migrations-core, middleware, `PermissionService`, rotas comerciais e `tests/` — todo número deste documento tem comando no **Anexo A** |
| 5 | Medição em banco **somente leitura** | `SELECT` por PDO dentro do container de dev (`modules_total`, `gmp_total`, linhas por escopo, grupos existentes) — §2.8; **nenhuma** escrita |

**[FATO]** Todas as chamadas ao CodeGraph **executaram** (o MCP não falhou); o índice devolveu símbolos de aplicação com boa densidade. A leitura direta foi usada para **linhas exatas** (o índice não devolve número de linha) e a medição em banco foi **estritamente `SELECT`**. Nenhuma conclusão depende de execução de código de produto.

### 0.3 Ambiente preservado

| Item | Estado |
| --- | --- |
| Arquivos de produto alterados (`backend/`, `frontend/`) | **nenhum** |
| Seeders, migrations, models, rotas | **nenhum** |
| Schema, seed, `provision-core`, dado | **nenhum** (apenas `SELECT`, §2.8) |
| Suíte, build, `migrate`, roteiro | **nenhum** |
| Commit / push / deploy | **nenhum** |
| Arquivo entregue | `docs/reports/GRAF-COM-B1-F2-06-seeder-permissoes.md` (este) |
| Arquivo temporário criado e removido | `/tmp/f2d05-q.php` (consulta intermediária) e `/tmp/f2d05.sql` (medição final do §2.8) — ambos apagados do host; nenhum sobrou no container |

### 0.4 Convenção de classificação (herdada da R2 §0.3)

| Marca | Significado |
| --- | --- |
| **[CÓDIGO]** | lido no repositório, com arquivo e linha |
| **[FATO]** | verdade lógica ou decorrência direta de definição |
| **[MEDIDO]** | resultado de `SELECT` somente leitura no banco de dev (§2.8) |
| **[INFERÊNCIA]** | conclusão sobre comportamento **não executado** nesta rodada |
| **[RECOMENDAÇÃO]** | proposta desta rodada, pendente de aprovação do Gerente |

### 0.5 O que muda no estado do contrato

**[FATO]** `D-B1-07` já está **APROVADA** ([R2 §15.2 :2164]) e fixa **o que** criar: duas funcionalidades novas — `commercial.configurations` (“Configurações de item”) e `commercial.cost_rules` (“Regras de custo”) — sob o módulo `commercial`, com a intenção declarada de que “Vendedor recebe `configurations`; só o gestor recebe `cost_rules`” ([R2 :1162]). **Os identificadores não são objeto desta rodada**; o que está em aberto é **quem executa** a alteração, e a R2 responde **duas coisas diferentes**:

| Fonte | O que diz | Efeito |
| --- | --- | --- |
| [R2 §9.6 :1672] | “`CoreModuleSeeder` — duas linhas novas após :183-185” | **não atribui fase** |
| [R2 §10.1 :1699] | F2 → **Alterados:** `CoreModuleSeeder.php` | atribui à **F2** |
| [R2 §10.1 :1700] | F3 → **Alterados:** `—` | nega a F3 |
| [R2 §19 :2217] | F3 → gate de saída: “`D-B1-07` no `CoreModuleSeeder`” | atribui à **F3** |
| [R2 §14.1 :2013] | “`CoreModuleSeeder` — 2 linhas — **aditivo**” | não atribui fase |
| [R2 §10.1 :1703] | F6 → **Alterados:** `Routes/api.php`, `CoreModuleSeeder.php` | atribui `commercial.pricing_policies` à **F6** |

**[FATO]** A contradição é **interna e literal** (§10.1 × §19) e **não** foi objeto da R1/R2 — logo fechar F2-D05 **não** reabre nenhuma decisão aprovada: **corrige texto de uma revisão ainda não homologada** (a R2 está em `AGUARDANDO HOMOLOGAÇÃO DO GERENTE`), e essa correção é exatamente o que o Gerente ratifica em **F2-D05-P01**. A última linha da tabela (§10.1 :1703) é a evidência mais forte de que a **intenção do autor** é “cada fase registra a permissão que ela mesma introduz” — e não “a F2 registra tudo de uma vez”.

**Emenda proposta — `F2-D05-P01` (texto exato para ratificação):**

| Onde na R2 | Hoje | Passa a ser |
| --- | --- | --- |
| §10.1, linha da **F2** (`:1699`) | `Alterados:` `migrations-core/…` (5), `Models/…` (4), `Presenters/…`, factories — **incluindo `CoreModuleSeeder.php`** | `Alterados:` `migrations-core/…` (5), `Models/…` (4), `Presenters/…`, factories — **sem `CoreModuleSeeder.php`** |
| §10.1, linha da **F3** (`:1700`) | `Alterados:` `—` | `Alterados:` `CoreModuleSeeder.php` (**2 linhas** — `D-B1-07`), `tests/Feature/BusinessDomainLegacyRemovalTest.php` (`CORE_MODULE_SLUGS` 22 → 24), `Routes/api.php`, `permissions` |
| §19 (gate de saída da F3, `:2217`) | já correto | **sem alteração** — passa a ser o texto **consistente** com §10.1 |

**[RECOMENDAÇÃO]** Com essa emenda, §10.1, §14.1, §19 e §9.6 passam a dizer **a mesma coisa** e a dúvida não reabre em F4/F5/F6. Sem ela, este relatório continua válido como **recomendação**, mas a atribuição fica dependendo da mesma leitura de §19 que a F2 pode não ter.

---

## 1. A lacuna F2-D05

### 1.1 O que ela cobria

| Pergunta do encargo | Onde é respondida |
| --- | --- |
| Qual fase (F2, F3, dividida) é responsável pelo seeder das permissões comerciais | §3 (alternativas e matriz), §11.3 (resposta) |
| O que o seeder deve conter (identificadores, rótulos, escopo, ordem) | §4.1, §4.2, §4.6 |
| Como se garante idempotência e atualização do registro central | §4.3, §4.5 |
| Comportamento para empresas e roles já existentes | §4.4, §2.5, §2.8 |
| Quais testes a fase responsável precisa entregar | §8 (T-PM-01…T-PM-10) |
| Quais são os limites entre as fases | §6 |
| Riscos de conceder acesso a quem já existe | §7 (**R-01**), §2.5, §2.8 |
| Pendências para decisão do Gerente | §11.2 (**F2-D05-P01…P04**) |

### 1.2 Por que é decisão de **seeder** e não de schema ou de serviço

Três razões independentes, todas verificáveis no código:

| # | Razão | Evidência |
| --- | --- | --- |
| 1 | **A linha de módulo é dado, não estrutura.** `modules` não tem `company_id` nem FK para empresa; a linha nasce por `updateOrCreate` por `slug` | [CÓDIGO] `migrations-core/2026_04_22_160004_create_modules_table.php` (tabela global, `slug` único) · `CoreModuleSeeder.php:217-229` e `:241-254` |
| 2 | **Sem a linha de módulo a rota é 403 para todos** — inclusive para o superadmin — porque o middleware resolve o módulo **antes** de olhar permissão | [CÓDIGO] `EnsureModulePermission.php:27-34` |
| 3 | **O provisionamento do núcleo é medido por teste de conjunto exato**, portanto o número de linhas de `modules` é contrato, não detalhe | [CÓDIGO] `tests/Feature/BusinessDomainLegacyRemovalTest.php:128-142` (`assertSame` com `CORE_MODULE_SLUGS`, 22 slugs hoje) |

**[FATO]** Consequência: a F3 **não pode** entregar rota + middleware sem que a linha exista — a dependência é funcional, não cosmética. E a F2 **pode** entregar suas 5 migrations sem que a linha exista, sem nenhum efeito colateral (§3.1).

### 1.3 O que **não** é decisão desta rodada

| Assunto | Por que não | Onde fica |
| --- | --- | --- |
| **Quais** são os slugs e rótulos | `D-B1-07` aprovada ([R2 :2164] e texto em `:1162`) | contrato fechado; esta rodada só o reproduz (§4.1) |
| **Quem** recebe cada escopo (vendedor × gestor) | é ato administrativo em Perfis/Matriz, por empresa; o seeder **não** concede nada | §2.4, §4.4 |
| **Herança do agrupador** `commercial` | o comportamento atual herda o pai; mudá-lo é alteração de `PermissionService` (produto, fora do B1) | §2.5, **R-01**, **F2-D05-P02** |
| `commercial.pricing_policies` | pertence à **F6** ([R2 §10.1 :1703]) | §4.6, **F2-D05-P03** |
| Seeder de **dados** comerciais (fixtures) | a F2 é `create` de tabelas; nenhuma fixture é pedida | fora de escopo |

### 1.4 Números desta rodada (fechamento)

| Grandeza | Valor | Fonte |
| --- | --- | --- |
| Módulos-pai em `CoreModuleSeeder::MODULES` | **9** | [CÓDIGO] `:45-157` |
| Funcionalidades em `CoreModuleSeeder::FUNCTIONALITIES` | **13** | [CÓDIGO] `:168-208` |
| Linhas de `modules` provisionadas | **22** (`9 + 13`) | [MEDIDO] `modules_total=22` · [CÓDIGO] `CORE_MODULE_SLUGS` (:59-84, 22 itens) |
| Linhas após `D-B1-07` | **24** | [FATO] `22 + 2` |
| Funcionalidades sob `commercial` hoje | **3** | [CÓDIGO] `:183-185` |
| Seeders no diretório | **6** | [CÓDIGO] `backend/database/seeders/` |
| Migrations de **navegação** precedentes (precedente da casa) | **2** | [CÓDIGO] `2026_10_21_100600_provision_technical_sheets_navigation.php`, `2026_10_21_152812_reorder_productive_technical_sheets_navigation.php` |
| Empresas / grupos / linhas de permissão no dev | **1 / 1 / 18** | [MEDIDO] §2.8 |
| Grupos que herdariam os 2 escopos novos hoje (dev) | **1** — o `Administrador`, que é o próprio gestor | [MEDIDO] §2.8 |
| Testes que precisam mudar de conteúdo | **1** (`CORE_MODULE_SLUGS`) | §5.1 |
| Testes de contrato que **não** quebram | **5** verificações em **4** arquivos de teste | §5.2 |

---

## 2. Fatos medidos

### 2.1 A cadeia de provisionamento — quem chama quem

| # | Componente | Papel | Evidência |
| --- | --- | --- | --- |
| 1 | `DatabaseSeeder` | **no-op deliberado**: `run()` vazio, `db:seed`/`migrate --seed` não provisionam nada | [CÓDIGO] `DatabaseSeeder.php:47-50` (comentário-guarda em `:42-45`: “No-op deliberado: nenhum seeder é executado por este caminho.”) |
| 2 | `CoreProvisionSeeder` | **orquestrador**: `PlanSeeder` → `CoreModuleSeeder` → `CoreAvailableServicesSeeder` → `GroupTemplateSeeder`, depois cria grupo/admin e **concede** permissões ao grupo administrativo da empresa provisionada | [CÓDIGO] `CoreProvisionSeeder.php:83-86` (ordem) e `:94` + `:226-257` (`provisionGroupPermissions`) |
| 3 | `CoreModuleSeeder` | **única fonte de verdade** das linhas de `modules`: 9 pais (`:45-157`) + 13 funcionalidades (`:168-208`) | [CÓDIGO] docblock `:33-36` (“Idempotente: cada módulo é resolvido pelo `slug`”) |
| 4 | `GroupTemplateSeeder` | templates `Administrador` (`permissions => 'all'`) e `Colaborador` (`permissions => []`); regrava as linhas do template a cada execução | [CÓDIGO] `:19`, `:25`, `:30`, `:39` (`delete()` antes de recriar), `:42-52`, `:74-83` |
| 5 | `gpros:provision-core` | **único** caminho operacional de provisionamento; **bloqueado fora de `local`/`development`/`testing`** | [CÓDIGO] `ProvisionCoreCommand.php:30` (`ALLOWED_ENVIRONMENTS`) e `:45-53` (erro + `FAILURE`) |

**[FATO]** O caminho de produção **não** é esse: `db:seed` é no-op (item 1) e o comando (item 5) se recusa a rodar fora de ambiente de desenvolvimento. Logo, em produção, a linha nova de módulo chega por **migration** (o caminho oficial `migrations-core`) ou por **seeder executado explicitamente em deploy** — este documento não presume qual; o mecanismo está em §3.4 e a decisão sobre empresas existentes em **F2-D05-P02** (§11.2).

### 2.2 A tabela `modules` é **global** — a linha nova aparece para todas as empresas

| Fato | Evidência |
| --- | --- |
| `modules` não tem `company_id`, `tenant_id` e não referencia empresa | [CÓDIGO] `migrations-core/2026_04_22_160004_create_modules_table.php` |
| `slug` é único globalmente | [CÓDIGO] idem (`unique` no `slug`) |
| `level` (1/2/3) e `is_permissionable` entram por migration posterior | [CÓDIGO] `2026_05_06_140000_add_permission_hierarchy_fields_to_modules_table.php` |
| A matriz de permissões devolve **todos** os módulos ativos com `level <= 3` | [CÓDIGO] `PermissionService::permissionMatrixModules` `:184-242` |

**[FATO]** Três consequências que a F3 precisa declarar no aceite:

1. as duas linhas novas passam a **existir na matriz de todas as empresas** no instante em que o seeder roda — sem conceder nada (§2.3);
2. **não** há “seeder por empresa”: não existe laço de empresa no `CoreModuleSeeder` e não deve passar a existir (criaria N linhas duplicadas por `slug`);
3. o **rollback** de uma linha global é global — por isso a alternativa “migration de navegação” (§2.7) exige `down()` que apague também as linhas de `group_module_permissions` do módulo.

### 2.3 A concessão é por **grupo × empresa** — e o seeder não cria nenhuma

| Fato | Evidência |
| --- | --- |
| `group_module_permissions` tem `company_id` **obrigatório**, `unique (group_id, module_id)` e soft delete | [CÓDIGO] `2026_04_22_160005_create_group_module_permissions_table.php` |
| Quem escreve nessas linhas: (a) a matriz em Perfis, (b) a clonagem de templates na criação da empresa, (c) o provisionamento de dev | [CÓDIGO] `PermissionService::saveGroupPermissions` `:135-174` · `cloneActiveTemplatesToCompany` `:276-313` · `CoreProvisionSeeder::provisionGroupPermissions` `:226-257` |
| `saveGroupPermissions` **apaga** (soft delete) as linhas não submetidas | [CÓDIGO] `PermissionService.php:167-170` |

**[FATO]** O `CoreModuleSeeder` **não** contém uma única referência a `group_module_permissions`, `Group` ou `company_id`: ele só escreve `modules`. Portanto “incluir o seeder na F2” **não** concede acesso a ninguém — o risco de escalada está em outro lugar (§2.5 e §2.7), e é por isso que ele é **invariante à fase**.

### 2.4 O gate de rota: módulo ausente ⇒ 403 (a dependência funcional da F3)

| Passo do middleware | Comportamento | Evidência |
| --- | --- | --- |
| 1 | sem usuário, sem `group_id` ou sem `company_id` no request → **403** | [CÓDIGO] `EnsureModulePermission.php:20-25` |
| 2 | resolve `Module` por `slug` **e** `is_active = true`; se não existir → **403** (mensagem genérica `Forbidden`) | [CÓDIGO] `:27-34` |
| 3 | `role_required` incompatível → **403** | [CÓDIGO] `:32` + `userCanAccessRole` `:50-67` |
| 4 | sem permissão efetiva → **403** com mensagem acionável (“Você não possui permissão para acessar esta funcionalidade.”) | [CÓDIGO] `:36-46` |

**[FATO]** Consequência direta para F2-D05: **a F3 não fecha** sem a linha de módulo. Se a F2 registrasse os dois módulos e a F3 não tocasse no seeder, a F3 ficaria numa situação **pior** que a oposta — porque a F2 teria alterado um contrato (o conjunto exato de `modules`, §5.1) para servir código que só existe duas fases depois, e a matriz passaria a exibir dois escopos **sem nenhum endpoint**. Essa é a assimetria que decide a atribuição (§3.5, critério 3).

### 2.5 A herança do agrupador — o fato de segurança mais importante

| Passo de `hasPermission(companyId, groupId, slug, action)` | Comportamento | Evidência |
| --- | --- | --- |
| 1 | coluna de permissão inválida → `false` | [CÓDIGO] `PermissionService.php:245-250` |
| 2 | módulo inexistente ou inativo → `false` | [CÓDIGO] `:252-256` |
| 3 | existe linha **do próprio módulo** para o grupo → devolve **aquela** flag | [CÓDIGO] `:261-264` |
| 4 | **não existe linha do módulo, mas existe linha do `parent_id`** → devolve a flag **do pai** | [CÓDIGO] `:266-271` |
| 5 | nenhuma das duas → `false` | [CÓDIGO] `:273` |

**[FATO]** A herança é do **pai imediato** e vale para qualquer ação (`view`, `create`, `update`, `delete`). Aplicada a `D-B1-07`: um grupo que hoje tenha **apenas** a linha do agrupador `commercial` passa a ter `commercial.configurations` **e** `commercial.cost_rules` — inclusive `can_create`/`can_update` — **sem nenhuma concessão nova**. Isso **não** contradiz o código, mas contradiz a frase do contrato “só o gestor recebe `cost_rules`” ([R2 :1162]) se houver grupos não-gestores com o pai concedido.

| Cenário | Efeito depois do seeder | Classificação |
| --- | --- | --- |
| Grupo com linha do **agrupador** `commercial` | herda **os dois** escopos com as mesmas flags | **R-01** (decisão do Gerente: **F2-D05-P02**) |
| Grupo com linha **só** de `commercial.customers` | **não** herda nada (a herança sobe para o pai, não desce para os irmãos) | comportamento desejado |
| Grupo **sem** nenhuma linha comercial | **403** nos dois escopos | comportamento desejado (“ninguém por padrão”) |

### 2.6 Templates e criação de empresa — por onde a concessão realmente entra

| Fato | Evidência |
| --- | --- |
| Template `Administrador` = `permissions => 'all'`; `Colaborador` = `permissions => []` | [CÓDIGO] `GroupTemplateSeeder.php:19`, `:25` |
| `'all'` expande para **todos** os módulos permissionáveis **exceto** `CPANEL_SLUGS = ['cpanel','manage-companies','global-settings']` — o agrupador `commercial` **está incluído** | [CÓDIGO] `GroupTemplateSeeder.php:42-52` e `:74-83` · `CoreProvisionSeeder.php:44` |
| Empresa criada pelo Cpainel **clona** os templates ativos no momento da criação | [CÓDIGO] `CompanyController.php:204` (`cloneActiveTemplatesToCompany`) |
| `cloneActiveTemplatesToCompany` copia as linhas do template para o grupo novo | [CÓDIGO] `PermissionService.php:276-313` |

**[INFERÊNCIA]** Como o grupo `Administrador` (gestor) recebe o agrupador `commercial`, o efeito prático esperado é: **gestor ganha os dois escopos por herança** e **demais grupos só ganham com concessão explícita** — que é exatamente a intenção de `D-B1-07`. Não houve execução para provar isso ponta a ponta (nenhuma rota nova existe); a prova fica para a F3 (§8, T-PM-06).

### 2.7 O precedente da casa — e por que ele **não** se aplica aqui

Existe no repositório **um** caso em que uma funcionalidade de nível 3 entrou por **migration** em `migrations-core`, e não apenas pelo seeder: `productive.technical_sheets` (GRAF-BASE-04.B).

| O que a migration de navegação fez | Evidência |
| --- | --- |
| `updateOrInsert` da linha em `modules` por `slug` (idempotente, docblock “Idempotente (`updateOrInsert` por slug)” em `:17`) | [CÓDIGO] `2026_10_21_100600_provision_technical_sheets_navigation.php:27` |
| **Replicou permissões por grupo** a partir de um escopo-fonte, com fallback em cascata | [CÓDIGO] idem — `replicateProductivePermissions()` `:90` e `sourceModuleIds()` `:148`; a cascata é literalmente `['productive.processes', 'productive.resources', 'productive.materials', 'commercial.catalog', 'commercial.customers']` (`:152-158`), sem filtro de grupo |
| `down()` apaga as linhas de `group_module_permissions` do módulo **e** a linha do módulo | [CÓDIGO] idem, `:47-58` (`delete()` em `:55`) |
| Também garante o módulo-pai por código (`ensureProductiveParent()`) | [CÓDIGO] idem, `:63` |

**[FATO]** Esse precedente **concede** acesso automaticamente a todo grupo que já tinha o escopo-fonte. Aplicado ao B1, `commercial.cost_rules` seria concedido a quem tem `commercial.catalog` — precisamente a alternativa que a `D-B1-07` **rejeitou explicitamente** (“Alternativa rejeitada: reutilizar `commercial.catalog` (daria a quem edita catálogo o poder de mudar custo por regra sem nova decisão gerencial)”, [R2 :1162]). Logo: **replicar permissões na F2/F3 está fora de contrato** — não por preferência, mas porque reproduz a alternativa já rejeitada.

| Comparação | `productive.technical_sheets` (BASE-04.B) | `commercial.configurations` / `cost_rules` (B1) |
| --- | --- | --- |
| Natureza do escopo | cadastro técnico neutro | **custo** (impacto financeiro indireto em todo orçamento futuro) |
| Decisão de produto sobre concessão | “quem já vê o produtivo deve ver a ficha” | “**só o gestor** recebe `cost_rules`” |
| Replicar é compatível? | sim | **não** — contraria `D-B1-07` |
| Conclusão | migration de navegação justificada | **seeder sem concessão** (nem replicação) |

### 2.8 Medição em banco (somente leitura) — o estado real hoje

Consulta por PDO dentro do container de dev (`SELECT` apenas; comando no Anexo A, item 12). **Números reconsultados e confirmados na revisão final deste documento** — 10 `SELECT` em `gpros_grafica_dev_mysql`, nenhuma escrita:

| Grandeza | Valor medido |
| --- | --- |
| Empresas ativas (não excluídas) | **1** (`GPROS Gráfica (Teste)`, id 2) |
| Grupos ativos | **1** (`Administrador`, id 2, da empresa 2) |
| Linhas em `modules` | **22** (idêntico ao `CORE_MODULE_SLUGS` de §5.1) |
| Linhas ativas em `group_module_permissions` | **18** (18 no total — nenhuma excluída) |
| Linhas do escopo `commercial` (agrupador) | **1** — o `Administrador`, com `can_view=1, can_create=1, can_update=1, can_delete=1` |
| Linhas de `commercial.customers` / `catalog` / `categories` | **1 / 1 / 1** |
| Linhas de `productive` / `productive.processes` | **1 / 1** |
| Módulos ativos e permissionáveis | **20** (de 22; `adm` e `cpanel` ficam fora — é a base de `CoreProvisionSeeder::provisionGroupPermissions()`, §4.4) |
| Concessões com as **4** flags ligadas | **15** de 18 |

**[MEDIDO] + [INFERÊNCIA]** Há **exatamente um** grupo no ambiente medido, e ele é o **gestor**. Portanto, hoje, a herança de §2.5 produz o efeito **desejado** (gestor recebe; ninguém mais existe para receber indevidamente). O **R-01** permanece um risco **estrutural** — real para bases que criem grupos não-gestores com o agrupador concedido — e **não** um dano presente no ambiente de desenvolvimento.

**[MEDIDO]** Detalhe que fecha o raciocínio: **18 concessões explícitas para 20 módulos permissionáveis** — as duas ausências são `global-settings` e `manage-companies` (nível 1, **sem pai** de quem herdar). Ou seja, o efeito prático das duas linhas novas é **exatamente** o previsto em §2.5: o gestor **acessa** `configurations` e `cost_rules` por **herança** do agrupador `commercial` que já possui — sem nenhuma linha nova em `group_module_permissions` —, e nenhum outro grupo recebe nada enquanto não houver concessão em Perfis. O seeder continua **sem conceder nada** (é o que T-PM-10 prova).

---

## 3. As quatro alternativas

### 3.1 A — seeder **na F2** (o que §10.1 :1699 diz)

| Aspecto | Consequência |
| --- | --- |
| O que a F2 faria | 5 migrations + 4 models + presenters/factories **+ 2 linhas em `CoreModuleSeeder`** + atualização de `CORE_MODULE_SLUGS` |
| Efeito imediato | `modules` passa de 22 → 24; a matriz de **todas** as empresas exibe dois escopos sem endpoint nenhum |
| Vantagem | concentra em uma fase tudo que a R2 lista em §10.1; a F3 nasce “só código” |
| Custo | a F2 (fase cujo aceite é `migrate` + `down()` + suíte verde) passa a **alterar o contrato de provisionamento** e a **editar um teste de contrato do núcleo** (`BusinessDomainLegacyRemovalTest`), sem ter nenhuma rota para justificar |
| Risco de retrabalho | se a F3 renomear um rótulo/ordem, mexe no seeder **de novo** (duas fases escrevendo no mesmo arquivo para a mesma linha) |

**[FATO]** Nada **impede** tecnicamente A — é aditivo e idempotente. O problema é de **escopo de fase**: a F2 teria que editar um teste de contrato do **núcleo** (§5.1) para validar duas linhas que nada no sistema usa ainda.

### 3.2 B — seeder **na F3** (recomendação desta rodada)

| Aspecto | Consequência |
| --- | --- |
| O que a F2 faria | **nada de seeder**: só migrations + models + presenters/factories — 100% aditivo em `migrations-core` e `Models/` |
| O que a F3 faria | `CoreModuleSeeder` **+2 tuplas** no bloco `'commercial' =>`, atualização de `CORE_MODULE_SLUGS` (22 → 24), service/requests/controller/rotas/`/options`/`/permissions` |
| Efeito imediato | módulo e endpoint **nascem na mesma fase**: a matriz ganha escopo que **já funciona**, e o teste de contrato muda junto do motivo da mudança |
| Vantagem decisiva | resolve a assimetria de §2.4: o gate de rota **exige** a linha; entregá-la antes cria contrato sem consumidor, entregá-la depois quebra a F3 |
| Alinhamento | é o que §19 :2217 (gate de saída da F3) e §9.6 (sem fase) já dizem; é o padrão de §10.1 :1703 para a F6 |
| Custo | a F3 fica com um arquivo a mais (o seeder) e um teste a atualizar — nenhum risco novo |

### 3.3 C — **dividido** (slugs na F2, seeder na F3)

| Aspecto | Consequência |
| --- | --- |
| Como seria | F2 define as constantes de slug (ex.: em `ItemCostEffectRule` ou num `Support/Permissions/CommercialPermissions.php`) **sem** tocar o seeder; F3 consome |
| Vantagem | os identificadores ficam “nas mãos” da fase que cria as tabelas |
| Custo real | cria **duas fontes de verdade** para o mesmo dado (constante de aplicação × `CoreModuleSeeder`), o que **não existe** em nenhum módulo do repositório hoje; exigiria um teste de sincronia entre constante e seeder |
| Veredito | **rejeitada** — o slug já é contrato de `D-B1-07` e a §9.6 já manda literalmente onde escrever (`CoreModuleSeeder`, bloco `'commercial' =>`, após :183-185); dividir adiciona um arquivo novo sem resolver nenhum dos problemas de A |

### 3.4 D — **migration de navegação** na F2 (precedente de §2.7)

| Aspecto | Consequência |
| --- | --- |
| Como seria | migration em `migrations-core` que faz `updateOrInsert` das 2 linhas + replica permissões por grupo a partir de um escopo-fonte, com `down()` |
| Vantagem | funciona **em produção** sem depender de seeder (que hoje é dev-only, §2.1) e é o único caminho que **chega às empresas já existentes** |
| Custo | concede acesso a quem tem o escopo-fonte — **exatamente** a alternativa que `D-B1-07` **rejeitou** ([R2 :1162]); contradiz §9.6 (“Migration de navegação: **desnecessária**”, [R2 :1674]) |
| Veredito | **rejeitada** para o B1. Fica registrada porque é o **único** mecanismo que resolve “empresa existente”, e isso é matéria de **F2-D05-P02** (§11.2) — decisão do Gerente, não desta rodada |

### 3.5 Matriz comparativa A × B × C × D

| # | Critério (peso) | **A** F2 | **B** F3 | **C** dividido | **D** migration |
| --- | --- | --- | --- | --- | --- |
| 1 | Compatível com `D-B1-07` (aprovada) (3) | ✅ sim | ✅ sim | ✅ sim | ❌ **não** (replica acesso) |
| 2 | Compatível com §19 :2217 (gate da F3) (3) | ⚠️ antecipa | ✅ **literal** | ✅ sim | ⚠️ antecipa |
| 3 | Resolve a dependência funcional do gate de rota (§2.4) (3) | ⚠️ antes do consumidor | ✅ **junto** | ✅ junto | ✅ junto |
| 4 | Não altera contrato de núcleo cedo demais (§5.1) (2) | ❌ muda na F2 | ✅ muda na F3 | ⚠️ muda na F3 | ❌ muda na F2 |
| 5 | Não concede acesso automático a quem já existe (§2.5, §2.7) (3) | ✅ não concede | ✅ não concede | ✅ não concede | ❌ **concede** |
| 6 | Chega a **empresas existentes** sem ato administrativo (1) | ❌ não | ❌ não | ❌ não | ✅ sim |
| 7 | Uma única fonte de verdade para o slug (2) | ✅ | ✅ | ❌ duas | ✅ (mas duplica o seeder) |
| 8 | Menor número de arquivos tocados por fase (1) | ⚠️ F2 +3 | ✅ F3 +2 | ⚠️ +1 arquivo novo | ⚠️ F2 +1 migration |
| 9 | Não cria padrão inédito no repositório (2) | ✅ | ✅ | ❌ constante de slug paralela ao seeder | ✅ (já existe) |
| — | **Total ponderado** (soma dos pesos dos ✅; escala 0–20) | **10** | **19** | **12** | **8** |

> **Como ler:** ✅ = peso cheio, ⚠️/❌ = zero; a escala é a soma dos pesos (3+3+3+2+3+1+2+1+2 = **20**). A nota serve para expor o **trade-off**, não para “provar” a decisão — e ela **não** é unânime: **C** chega perto de **B** (12 × 19) porque os critérios 1–3 e 5 são iguais nas duas (12 pontos idênticos). A diferença real (**7 pontos**) vem exatamente dos critérios 4, 7, 8 e 9 (2+2+1+2 = 7): C muda o contrato na F3 como B, mas **paga** com uma constante de slug paralela ao seeder e um padrão que nenhum módulo do repositório usa, além de exigir um teste de sincronia que hoje não existe. **D** é o **único** vencedor do critério 6 — e é justamente o critério que **contraria** `D-B1-07`; **A** perde por antecipar o contrato de provisionamento sem consumidor.

### 3.6 Por que B, e não A

**[RECOMENDAÇÃO]** B, por **quatro** razões em ordem de força:

1. **Contradição resolvida a favor do gate, não da listagem.** §19 é a seção que define *quando a fase está pronta* (§19 chama-se “Sequência de implementação” e a coluna é “Gate de saída”); §10.1 é lista de arquivos. Quando os dois divergem, o que vale é o gate — e §19 põe `D-B1-07` na **F3** ([R2 :2217]).
2. **A F2 fica 100% aditiva e reversível.** O aceite da F2 é `php artisan migrate` limpo + `down()` testado + suíte verde. Editar o seeder faz a F2 mexer em um teste de contrato do **núcleo** (`CORE_MODULE_SLUGS`), isto é, faz uma fase de *schema* alterar o contrato de *provisionamento* — e nenhuma das 5 migrations precisa disso.
3. **Nenhuma fase perde trabalho.** O seeder é aditivo e idempotente: levá-lo para a F3 **não** gera retrabalho na F2 (que ainda não foi implementada) nem na F3.
4. **Consistência com a própria R2 para a F6.** §10.1 :1703 atribui `CoreModuleSeeder.php` à F6 junto de `commercial.pricing_policies`. Se a regra fosse “a F2 registra tudo”, a F6 não precisaria tocar o seeder. A regra implícita e coerente é: **cada fase registra o escopo que ela introduz** — logo a F3 registra `configurations` e `cost_rules`, e a F6 registra `pricing_policies`.

**[FATO]** Existe um argumento legítimo **a favor de A**, e ele é declarado para não ser escondido: os dois escopos são decididos por `D-B1-07` e a F2 é a fase que cria as tabelas que eles governam. Se o Gerente preferir A, **não há impedimento técnico** — apenas os custos do critério 4 (contrato de núcleo alterado antes do consumidor) e o risco de a F3 escrever no mesmo arquivo de novo. O que **não** é aceitável em nenhuma das duas é a **ambiguidade atual**, porque ela permite que a F2 e a F3 se considerem isentas e a linha nunca seja criada — cenário em que a F3 falha o próprio gate por 403 em todos os endpoints.

---

## 4. Aplicação ao contrato — o que a F3 deve escrever

### 4.1 Identificadores e rótulos exatos

**[FATO]** `D-B1-07` fixa slug e rótulo; as demais colunas seguem **o padrão das tuplas existentes** ([CÓDIGO] `CoreModuleSeeder::run()` `:240-256`: `level = 3`, `is_permissionable = true`, `route` = 4º elemento da tupla, `icon = null`, `role_required = null`, `is_active = true`, `parent_id` = id de `commercial`).

| Coluna de `modules` | `commercial.configurations` | `commercial.cost_rules` | Origem |
| --- | --- | --- | --- |
| `slug` | `commercial.configurations` | `commercial.cost_rules` | [R2 :1162] (`D-B1-07`, aprovada em :2164) |
| `name` (rótulo) | `Configurações de item` | `Regras de custo` | [R2 :1162] e [R2 §9.6 :1672] |
| `parent_id` | id de `commercial` | id de `commercial` | [R2 :1162] (“ambas sob o módulo `commercial`”) |
| `level` | `3` | `3` | [CÓDIGO] `:246` |
| `is_permissionable` | `true` | `true` | [CÓDIGO] `:247` |
| `route` | **`null`** | **`null`** | [R2 §9.6 :1673] — **não** criar item de menu |
| `icon` | `null` | `null` | [CÓDIGO] `:249` |
| `order` | `4` | `5` | [RECOMENDAÇÃO] continua a sequência de `commercial` (1, 2, 3 → `:183-185`) |
| `role_required` | `null` | `null` | [CÓDIGO] `:251` |
| `is_active` | `true` | `true` | [CÓDIGO] `:252` |

**[FATO]** `route = null` tem efeito **verificável**: `MenuService` só considera nível 3 navegável quando a rota **não** é nula, e o próprio comentário do código cita `commercial.customers` (navegável) contra `users.cadastro`/`settings.cnpjs` (escopo puro) — [CÓDIGO] `app/Modules/Permissions/Services/MenuService.php:26-40` (`where('level', 3)->whereNotNull('route')` em `:37`). Portanto as duas funcionalidades **aparecem na matriz de permissões** e **não** aparecem na navegação, como `commercial.categories` (`:185`, rota `null`).

### 4.2 Forma de registro (a alteração física, para a F3 executar)

| Item | Valor |
| --- | --- |
| Arquivo | `backend/database/seeders/CoreModuleSeeder.php` |
| Onde | `FUNCTIONALITIES['commercial']`, **após** a tupla `['Categorias', 'commercial.categories', 3, null],` (`:185`), antes do `],` de `:186` |
| Forma | duas tuplas no formato das três existentes: `['{rótulo}', '{slug}', {ordem}, null]` |
| Comentário | uma linha citando `SPEC GRAF-COM-B1 §9.6 / D-B1-07`, no padrão dos blocos vizinhos (`:177-181`, `:187-195`) |
| Proibido | criar chave de agrupador nova, alterar as 3 tuplas existentes, mexer em `MODULES`, tocar `GroupTemplateSeeder` (templates derivam de `'all'`, §2.6) |
| Migration | **nenhuma** ([R2 §9.6 :1674]: “Migration de navegação: desnecessária”) |

**[FATO]** O bloco `'commercial' =>` tem hoje **3** tuplas com `order` 1–3 ([CÓDIGO] `:183-185`); com 4 e 5 não há colisão. A ordem só afeta exibição, e essas duas linhas não têm rota (§4.1) — logo a alteração é **invisível** na navegação e **visível** apenas em Perfis/Matriz.

### 4.3 Idempotência

| Mecanismo | Como funciona | Evidência |
| --- | --- | --- |
| Chave natural | `modules.slug` é `unique`; o seeder faz `updateOrCreate(['slug' => $slug], [...])` | [CÓDIGO] `:241-254` |
| Reexecução | rodar 2× deixa **2** linhas (não 4) e apenas atualiza colunas | [FATO] por definição de `updateOrCreate` sobre coluna única |
| Reativação | `is_active = true` é regravado a cada execução — desativar à mão não sobrevive a um novo `provision-core` | [CÓDIGO] `:252` |
| O que **não** é idempotente por si | as linhas de `group_module_permissions` — mas o seeder **não** as toca (§2.3) | [CÓDIGO] `PermissionService.php:135-174` |
| Efeito colateral aceito | o seeder **não** apaga linhas de `modules` que não conhece | [CÓDIGO] `run()` `:210-257` (itera apenas as constantes) |

### 4.4 Comportamento para empresas e roles **já existentes**

| Situação | O que acontece depois do seeder | Fundamento |
| --- | --- | --- |
| **Empresa nova** criada pelo Cpainel | recebe os dois escopos **via template** `Administrador` (`'all'` → pai `commercial` → herança); `Colaborador` **não** recebe nada | §2.6 [INFERÊNCIA] quanto ao efeito final |
| **Empresa existente** cujo grupo `Administrador` tem o pai `commercial` | ganha os dois escopos **por herança do pai**, sem linha nova | §2.5; **R-01** |
| **Empresa existente** com grupos sem o pai e sem os escopos | **403** nos dois endpoints até um administrador conceder em Perfis | §2.4, §2.5 |
| **Usuário existente** cujo grupo não tem nada comercial | **403** — não existe acesso “por ser admin global”: `role_required` é `null` (§4.1) | [CÓDIGO] `EnsureModulePermission.php:32` |
| **Base de desenvolvimento** após `gpros:provision-core` | o grupo `Administrador` da empresa provisionada recebe **todas** as flags em todos os módulos permissionáveis não-Cpainel, inclusive os dois novos | [CÓDIGO] `CoreProvisionSeeder.php:226-257` (`provisionGroupPermissions()`; `where('is_permissionable', true)` em `:240`) |

**[FATO]** Consequência para o aceite da F3: **não há concessão automática em produção** — e isso é **desejado** (“ninguém por padrão”), mas significa que **um administrador precisa conceder** o escopo ao grupo do vendedor para que os itens de §8.2 sejam usáveis. O seeder não faz isso e **não deve** fazer.

### 4.5 Registro central de seeders — o que **não** muda

| Artefato | Muda com `D-B1-07`? | Por quê |
| --- | --- | --- |
| `DatabaseSeeder` | **não** | é no-op e não lista seeders (`:47-50`, com o comentário-guarda em `:42-45`) |
| `CoreProvisionSeeder` | **não** | já chama `CoreModuleSeeder`; a linha nova entra pela mesma chamada |
| `GroupTemplateSeeder` | **não** | templates derivam de `'all'`/`[]`; nenhuma lista de slug é escrita à mão |
| `tests/Feature/DatabaseSeederNeutralizationTest.php` (`CORE_SEEDERS` `:56-62`, `REMOVED_SEEDERS` `:38-53`) | **não** | nenhum **seeder novo** é criado — apenas 2 linhas em um seeder **já listado** (`CoreModuleSeeder` já consta de `CORE_SEEDERS`) |
| `tests/Unit/CoreContractStructureTest.php` | **não** | verifica a cadeia e o no-op do `DatabaseSeeder`, não o conteúdo de `FUNCTIONALITIES` |
| **`tests/Feature/BusinessDomainLegacyRemovalTest.php`** — `CORE_MODULE_SLUGS` `:59-84`, `assertSame` `:138-142` | **sim — obrigatório** | é conjunto **exato** (22 slugs hoje); sem atualizar, o teste falha com 24 |

### 4.6 O que a **F6** herda (para não duplicar trabalho)

| Escopo | Fase que **registra** no seeder | Fase que cria as **rotas** | Evidência |
| --- | --- | --- | --- |
| `commercial.configurations` | **F3** | F3 | [R2 §19 :2217], [R2 §9.6 :1672] |
| `commercial.cost_rules` | **F3** | **F4** | [R2 :1701] (F4 cria `Routes/api.php` de regras) |
| `commercial.pricing_policies` | **F6** | F6 | [R2 §10.1 :1703] e [R2 §10 :1691] |

**[FATO]** `cost_rules` entra na **F3** mesmo com rotas na **F4**: é o único ponto em que “cada fase registra o que introduz” é aplicado com **uma fase de antecedência** — e é o que §19 exige literalmente. A linha fica **inerte** até a F4 (escopo sem endpoint, `route = null`, fora do menu), sem risco. Se o Gerente preferir coerência estrita, a alternativa é mover `cost_rules` para a F4 — o que **quebraria** o gate de saída da F3 escrito em §19 (ver **F2-D05-P04**).

---

## 5. Impacto nos testes

### 5.1 O único teste que muda de conteúdo

`tests/Feature/BusinessDomainLegacyRemovalTest.php::test_only_structural_modules_and_no_functional_entitlement_remain`

| Aspecto | Detalhe |
| --- | --- |
| Natureza da asserção | **conjunto exato** — `assertSame($expected, $slugs)` com ambas as listas ordenadas (`:138-142`) |
| Constante | `CORE_MODULE_SLUGS`, `:59-84`, **22** entradas hoje |
| Alteração | inserir `'commercial.configurations'` e `'commercial.cost_rules'` na posição alfabética correta (`commercial.catalog`, `commercial.categories`, **`commercial.configurations`**, **`commercial.cost_rules`**, `commercial.customers`) |
| Falha sem a alteração | `assertSame` com 24 recebidos × 22 esperados — falha ruidosa e **inequívoca**, o que é bom: o contrato avisa |
| Ação na F3 | **obrigatória**; deve ser feita **no mesmo commit** do seeder |

**[FATO]** Esse teste é a **trava** do provisionamento do núcleo — e é justamente por isso que ele conta como argumento para B: alterá-lo é um ato deliberado de contrato, que faz sentido na fase em que o escopo passa a existir de verdade (§3.6, razão 2).

### 5.2 Testes vizinhos — verificados, **não** afetados

| Teste | Por que **não** quebra | Evidência |
| --- | --- | --- |
| `tests/Unit/CoreContractStructureTest.php` — `test_core_navigation_only_exposes_the_approved_core_modules` | a lista aprovada é extraída por regex `'slug' => '([^']+)'`, que só casa as entradas de `MODULES`; as funcionalidades são tuplas posicionais e **não** entram na captura | [CÓDIGO] `:340-370` (regex `:344`, `$approved` com os 9 pais `:353-363`) |
| `tests/Unit/CoreContractStructureTest.php` — presença de escopos do núcleo | usa `assertStringContainsString`/`assertMatchesRegularExpression` para uma **lista fixa** (`users.cadastro`, `users.perfis`, `settings.empresa`, `settings.cnpjs`) — acrescentar tuplas não remove nenhuma | [CÓDIGO] `:182-196` |
| `tests/Feature/CoreSaasBootstrapTest.php` | navegação e concessões são verificadas por `assertContains`/`assertNotContains` e `menuChildSlugs('adm')`; os dois escopos novos ficam sob `commercial` e têm `route = null` (fora do menu) | [CÓDIGO] `:208-235`, `:355-370`; `MenuService.php:37` |
| `tests/Feature/PermissionsModuleTest.php` | contagens derivadas em tempo de execução (`GroupTemplatePermission::...->count()`), sem número fixo de módulos | [CÓDIGO] `:365-388` |
| `tests/Feature/DatabaseSeederNeutralizationTest.php` | valida a **lista de seeders** (`CORE_SEEDERS` `:56-62`), não o conteúdo interno de cada um | [CÓDIGO] `:109`, `:117`, `:155` |

**[FATO]** Nenhum outro teste do repositório compara o **conjunto exato** de `modules` — a busca por `permissionMatrix`, `group_module_permissions` e `modules` em `tests/` retorna exatamente os **9** arquivos citados acima (os 4 da tabela + `CatalogModuleTest`, `CustomerCrudTest`, `MaterialsModuleTest`, `ProductiveProcessesModuleTest` e `ProductiveMenuIntegrationTest`, todos com asserções por **presença** em módulos que **não** são `commercial.*`).

### 5.3 Verificação a executar na fase responsável

| # | Comando | O que prova |
| --- | --- | --- |
| 1 | `php artisan test --filter=BusinessDomainLegacyRemovalTest` | conjunto exato de 24 slugs atualizado |
| 2 | `php artisan test --filter=CoreContractStructureTest` | contrato estrutural intacto (regex de pais) |
| 3 | `php artisan test --filter=CoreSaasBootstrapTest` | navegação/permissões do tenant intactas |
| 4 | `php artisan test --filter=PermissionsModuleTest` | matriz e clonagem de template intactas |
| 5 | `php artisan test --filter=DatabaseSeederNeutralizationTest` | nenhum seeder novo/legado reativado |
| 6 | `bash infrastructure/tests/run-suites.sh suites` | suíte oficial (unit · feature · full) sem regressão |

**[RECOMENDAÇÃO]** Rodar 1–5 antes da suíte completa: são os únicos cinco que podem reagir à mudança, e o ciclo fica curto.

### 5.4 Impacto da **F2** nos testes: zero

| Fato | Evidência |
| --- | --- |
| A F2 não toca seeder ⇒ `CORE_MODULE_SLUGS` permanece 22 | §3.2 |
| A F2 não cria rota ⇒ nenhum teste de middleware/`/me/modules` reage | §2.4 |
| A F2 cria tabelas novas e vazias ⇒ suítes existentes não as consultam | nenhuma das 5 migrations é referenciada por teste hoje |

**[FATO]** É esse o ganho concreto de B: a F2 tem um aceite **fechado** (`migrate` + `down()` + suíte verde, sem tocar contrato de núcleo) e a F3 tem um aceite **coerente** (escopo + endpoint + teste de contrato na mesma entrega).

---

## 6. Fronteiras entre as fases

### 6.1 O que cada fase toca (e o que **não** toca)

| Artefato | F2 | **F3** | F4 | F6 |
| --- | --- | --- | --- | --- |
| `migrations-core/*` (tabelas de configuração de item) | ✅ cria (5) | — | — | ✅ cria (política de preço) |
| `Models/…` (4 models) | ✅ cria | usa | usa | usa |
| `Presenters/…`, factories, seeders de **dados** | ✅ cria | — | — | ✅ cria (se houver) |
| `database/seeders/CoreModuleSeeder.php` | ❌ **não toca** | ✅ **+2 tuplas** | ❌ | ✅ (1 tupla, `pricing_policies`) |
| `tests/Feature/BusinessDomainLegacyRemovalTest.php` | ❌ | ✅ **22 → 24** | ❌ | ✅ (24 → 25, se aplicável) |
| `Services/…`, `Requests/…`, `Controllers/…` | ❌ | ✅ | ✅ | ✅ |
| `Routes/api.php` | ❌ | ✅ `configurations` | ✅ `cost_rules` | ✅ |
| `EnsureModulePermission` nas rotas | ❌ | ✅ | ✅ | ✅ |
| Frontend (`frontend/`) | ❌ | conforme SPEC | ✅ | ✅ |

**[FATO]** A coluna “F2” **não tem nenhuma célula** em seeder, rotas, services ou frontend. É o formato mais seguro possível para uma fase cujo aceite é schema reversível — e é a tradução operacional da decisão desta rodada.

### 6.2 O que a F3 precisa **demonstrar** no próprio aceite

| # | Demonstração | Como se prova |
| --- | --- | --- |
| 1 | as duas linhas existem e são idempotentes | rodar `gpros:provision-core` 2× e conferir 24 linhas (não 26) |
| 2 | `parent_id` correto e `route = null` | `SELECT slug, parent_id, level, route FROM modules` |
| 3 | as duas **não** aparecem no menu | `GET /api/v1/me/modules` sem os dois slugs |
| 4 | as duas **aparecem** na matriz | `GET /api/v1/modules` (catálogo) com os dois slugs |
| 5 | grupo sem concessão recebe **403** | requisição autenticada com grupo `Colaborador` |
| 6 | grupo com concessão acessa | conceder em Perfis e repetir |
| 7 | suíte oficial verde | `run-suites.sh suites` |
| 8 | nenhuma empresa/grupo existente foi alterado pela entrega | comparar contagem de `group_module_permissions` antes/depois |

### 6.3 O cenário de falha que esta decisão elimina

**[FATO]** Sem atribuição explícita, é **possível** — e o texto da R2 permite — que F2 e F3 se considerem isentas:

- a F2 lê §10.1 :1699 (“`CoreModuleSeeder.php` | duas linhas novas…”) e conclui “isso é F3, não é schema”;
- a F3 lê §10.1 :1700 (`Alterados: —`) e conclui “o seeder não está na minha lista”;
- resultado: **24 endpoints (ou quantos forem) respondendo 403 para todos**, inclusive superadmin, e o gate de saída da F3 falhando por um motivo que nenhuma das duas fases reconhece como seu.

**[FATO]** O `EnsureModulePermission` não distingue “módulo não registrado” de “usuário sem permissão” (§2.4 — mesma resposta 403), então o sintoma é **mudo**: a F3 veria “403 em tudo” e poderia gastar horas auditando `group_module_permissions` sem nunca suspeitar do seeder. É esse custo de diagnóstico que a correção textual **F2-D05-P01** evita.

---

## 7. Riscos

| ID | Risco | Prob. | Impacto | Mitigação | Dono |
| --- | --- | --- | --- | --- | --- |
| **R-01** | **Herança do pai** concede os dois escopos a **todo** grupo que já tenha o agrupador `commercial` — inclusive `can_create`/`can_update` de `cost_rules`, contra a intenção “só o gestor” | média | médio (expõe custo a não-gestor) | hoje o único grupo do dev é o gestor (§2.8); declarar no aceite; decidir **F2-D05-P02** | **Gerente** |
| **R-02** | Ambiguidade F2 × F3 mantida ⇒ linha nunca criada ⇒ 403 mudo em toda a F3 | **alta** (se não corrigida) | alto (bloqueia fase) | emenda textual **F2-D05-P01** (§11.2) | Gerente |
| **R-03** | Alguém “resolve” a concessão replicando permissões na migration (padrão do BASE-04.B) | baixa | **alto** (contraria `D-B1-07`) | §2.7 documenta por que **não** se aplica; proibição explícita em §4.2 | Arquiteto / revisor |
| **R-04** | `order` 4 e 5 colidir com tuplas futuras de outra fase | baixa | baixo (só exibição; sem rota) | ordem documentada em §4.1 e verificável por `SELECT` | F3 |
| **R-05** | F3 esquece de atualizar `CORE_MODULE_SLUGS` e a suíte quebra “sem motivo aparente” | média | baixo (falha ruidosa) | §5.1 lista o arquivo e a posição; §5.3 comando 1 | F3 |
| **R-06** | A linha de `cost_rules` fica inerte por uma fase inteira (F3 registra, F4 usa) | certa | **nenhum** — escopo sem endpoint não é acessível | §4.6 | — |

**[FATO]** **R-01** é o único risco que exige decisão humana e **não** é resolvido por esta rodada: ele decorre do comportamento **atual** de `PermissionService` (§2.5) e existiria em **qualquer** das quatro alternativas — inclusive em D, de forma pior. Por isso ele **não** bloqueia a atribuição de fase; ele a acompanha.

---

## 8. Testes exigidos da fase responsável (T-PM-01…T-PM-10)

**[RECOMENDAÇÃO]** Nomenclatura `T-PM-xx` (permission matrix). Todos de **backend**; nenhum exige frontend. Onde já existe teste vizinho, a coluna “Onde” indica **atualizar** em vez de criar.

| ID | Objetivo | Tipo | Asserção central | Onde |
| --- | --- | --- | --- | --- |
| **T-PM-01** | Seeder é idempotente | Feature | rodar `CoreModuleSeeder` 2× ⇒ `modules` com **24** linhas (não 26), sem duplicar slug | arquivo novo `CoreModuleProvisioningTest` (não existe teste dedicado ao seeder hoje) |
| **T-PM-02** | Estrutura correta das 2 linhas | Feature | `parent_id` = id de `commercial`, `level = 3`, `is_permissionable = 1`, `route IS NULL`, `order` 4 e 5, `is_active = 1`, `name` conforme §4.1 | idem |
| **T-PM-03** | Contrato do núcleo atualizado | Feature | `assertSame(CORE_MODULE_SLUGS, slugs)` com **24** entradas | **atualizar** `BusinessDomainLegacyRemovalTest` `:59-84` |
| **T-PM-04** | Fora do menu | Feature | `GET /api/v1/me/modules` **não** contém `commercial.configurations` nem `commercial.cost_rules` | **atualizar** `CoreSaasBootstrapTest` (asserção `assertNotContains`) |
| **T-PM-05** | Presente na matriz | Feature | catálogo de `/api/v1/modules` contém os 2 slugs, sob `commercial` | `PermissionsModuleTest` |
| **T-PM-06** | 403 sem concessão | Feature | grupo sem linha do escopo **e** sem o pai ⇒ **403** na rota de `configurations` | novo, no(s) teste(s) do módulo Comercial |
| **T-PM-07** | 403 com módulo inativo | Feature | `is_active = 0` na linha ⇒ **403** mesmo com concessão — prova que o gate lê a linha **ativa** | idem |
| **T-PM-08** | Herança do pai (documenta **R-01**) | Feature | grupo com linha só do pai `commercial` ⇒ **200** no filho, **sem** linha em `group_module_permissions` | idem |
| **T-PM-09** | Concessão explícita e isolamento | Feature | conceder ao grupo da empresa A ⇒ A acessa, **B continua 403** | idem, com `VerifiesCompanyIsolation` (B0.3) |
| **T-PM-10** | Seeder **não** concede nada | Feature | contagem de `group_module_permissions` idêntica antes/depois de rodar o seeder | novo |

**[FATO]** **T-PM-08** é deliberadamente um teste que **documenta um comportamento existente**, não um requisito novo: ele falha se alguém “consertar” a herança sem decisão, e passa hoje. **T-PM-10** é o teste que prova a afirmação de §2.3 (“o seeder não concede nada”) — sem ele, essa afirmação fica só documental.

**[RECOMENDAÇÃO]** Se o Gerente aprovar **F2-D05-P02** restringindo a herança, T-PM-08 deve ser reescrito para esperar **403** — e nesse caso o escopo deixa de ser “só seeder” e passa a incluir `PermissionService` (produto, outro encargo).

### 8.1 Ordem de execução sugerida

| Ordem | Teste | Por quê |
| --- | --- | --- |
| 1 | T-PM-01, T-PM-02 | provam o seeder isoladamente, sem HTTP |
| 2 | T-PM-10 | prova que nada foi concedido (pré-condição dos seguintes) |
| 3 | T-PM-05, T-PM-04 | catálogo × menu |
| 4 | T-PM-06, T-PM-07, T-PM-08, T-PM-09 | gate de rota, do caso mais restritivo ao mais permissivo |
| 5 | T-PM-03 + §5.3 | contrato do núcleo e suíte oficial |

### 8.2 Critério de cobertura mínima

| Escopo | Testes que o cobrem |
| --- | --- |
| `commercial.configurations` | T-PM-02, 04, 05, 06, 07, 08, 09 |
| `commercial.cost_rules` (registro apenas) | T-PM-01, 02, 03, 04, 05 |
| Idempotência e não-concessão | T-PM-01, T-PM-10 |

**[FATO]** `cost_rules` **não** tem teste de rota na F3 porque **não tem rota** na F3 (§4.6) — os testes de gate dele nascem na F4, junto do `Routes/api.php`.

---

## 9. Verificação desta rodada

### 9.1 O que foi executado

| # | Ação | Resultado |
| --- | --- | --- |
| 1 | Consulta ao CodeGraph (obrigatória pelo `AGENTS.md`) | exploração de `CoreModuleSeeder`, `PermissionService`, `EnsureModulePermission`, `CoreProvisionSeeder`, `ProvisionCoreCommand`, `CompanyController`, `GroupController` |
| 2 | Leitura direta de 12 arquivos de código e teste | citações por linha em todo este documento |
| 3 | `grep`/`sed` de confirmação de linhas citadas | todas as faixas conferidas (`CoreModuleSeeder:182-186`, `:210-257`, `MenuService:26-40`, `CoreContractStructureTest:340-374`, `BusinessDomainLegacyRemovalTest:59-84`, `:127-142`) |
| 4 | Leitura (somente `SELECT`) do banco de dev | §2.8 — **1** empresa, **1** grupo, **22** módulos, **18** concessões, **20** permissionáveis, **15** com as 4 flags; reconsultado na revisão final com resultado idêntico |
| 5 | Script temporário de consulta | `/tmp/f2d05-q.php` (consulta intermediária, cópia no container também removida) e os `.sql` de medição — **removidos** do host ao fim da rodada |

### 9.2 O que **não** foi executado (por escopo)

| Ação | Por que não |
| --- | --- |
| `php artisan migrate` / `migrate:rollback` | nenhuma migration nesta rodada |
| `gpros:provision-core` / `db:seed` | **alteraria dados** de permissão no ambiente; a decisão é documental |
| `php artisan test` / `run-suites.sh` | nenhum arquivo de produto ou teste foi tocado — não há regressão a medir |
| `INSERT`/`UPDATE`/`DELETE` no banco | rodada somente leitura (§9.1, item 4) |
| `git add`/`commit`/`push` | fora de escopo, conforme encargo |

---

## 10. Limites desta rodada

### 10.1 O que foi alterado

| Arquivo | Natureza |
| --- | --- |
| `docs/reports/GRAF-COM-B1-F2-06-seeder-permissoes.md` | **este relatório** — único artefato produzido |
| `/tmp/f2d05*.sql` | scripts temporários de consulta (`f2d05.sql`, `f2d05b.sql`, `f2d05c.sql`), todos **removidos** ao fim (§9.1, item 5) |

### 10.2 O que permaneceu intocado

| Categoria | Situação |
| --- | --- |
| `backend/database/seeders/CoreModuleSeeder.php` | **não alterado** — nenhuma tupla acrescentada (é trabalho da F3, após aprovação) |
| `backend/app/**` (services, controllers, requests, models, middleware) | **não alterado** |
| `backend/database/migrations-core/**` | **nenhuma migration criada ou executada** |
| `backend/tests/**` | **não alterado** — `CORE_MODULE_SLUGS` continua com 22 entradas |
| `frontend/**` | **não alterado** |
| Banco de dados | **somente leitura** (§2.8, comando 12 do Anexo A) |
| Suítes, build, `tsc`, `next build` | **não executados** — não há mudança executável a verificar |
| Git (`add`/`commit`/`push`), deploy | **não executados** |

**[FATO]** Não há, portanto, regressão possível a medir: o estado executável do produto é **idêntico** ao de entrada. A validade deste documento é **argumentativa** (decisão de escopo), não empírica — e por isso cada afirmação carrega marcador de origem ([FATO] / [CÓDIGO] / [MEDIDO] / [INFERÊNCIA] / [RECOMENDAÇÃO]).

### 10.3 O que precisa acontecer para destravar

| # | Passo | Dono |
| --- | --- | --- |
| 1 | Aprovar a atribuição (**F3**) e ratificar a emenda textual **F2-D05-P01** | **Gerente** |
| 2 | Decidir **F2-D05-P02** (herança × empresas existentes) antes do **aceite** da F3 | **Gerente** |
| 3 | Executar a F2 **sem seeder** (migrations + models + presenters/factories) | F2 |
| 4 | Executar a F3 **com seeder + `CORE_MODULE_SLUGS` 24 + T-PM-01…T-PM-10** | F3 |
| 5 | Registrar na R2 a correção de §10.1 :1699, para não reabrir a dúvida na F4/F5/F6 | Gerente / arquiteto |

---

## 11. Conclusão

### 11.1 Resposta objetiva à F2-D05

| Pergunta | Resposta |
| --- | --- |
| **Qual fase é responsável** pelo seeder das permissões comerciais? | **A F3** (alternativa **B**). A F2 **não** toca `CoreModuleSeeder`. |
| Há divisão? | **Não.** Uma fase, uma escrita, uma atualização de `CORE_MODULE_SLUGS`. |
| Como isso se concilia com §10.1 :1699? | Pela emenda textual **F2-D05-P01**, ratificada pelo Gerente (§11.2). |
| O que a F3 escreve? | 2 tuplas em `FUNCTIONALITIES['commercial']` (§4.1, §4.2) + `CORE_MODULE_SLUGS` 22 → 24 (§5.1). |
| O seeder concede acesso a alguém? | **Não** — ele só escreve `modules` (§2.3). Concessão é ato administrativo em Perfis, ou herança do pai (**R-01**). |
| E as empresas que já existem? | Ganham o escopo **na matriz**; acesso só por concessão ou herança (**F2-D05-P02**). |
| Quais testes a F3 entrega? | **T-PM-01…T-PM-10** (§8) + a suíte oficial (§5.3). |

### 11.2 Pendências para decisão do Gerente

| ID | Pendência | O que se pede | Bloqueia? |
| --- | --- | --- | --- |
| **F2-D05-P01** | **Correção textual da R2**: §10.1 `:1699` atribui `CoreModuleSeeder.php` à F2, mas §19 `:2217` põe `D-B1-07` como gate da F3 | ratificar a redação de §0.5 (mover `CoreModuleSeeder.php` e a atualização de `CORE_MODULE_SLUGS` da linha da F2 para a linha da **F3**) e registrar a revisão **R3** | **sim** — sem isso a ambiguidade reabre |
| **F2-D05-P02** | **Herança do pai** (**R-01**) e chegada do escopo às **empresas existentes** | decidir entre (a) **aceitar a herança** — gestor recebe, demais não (comportamento atual, §2.5) — ou (b) **restringir `cost_rules`** a concessão explícita (muda `PermissionService`, sai do B1); e definir se empresas existentes dependem de ato administrativo | **não** para iniciar a F2; **sim** para o **aceite** da F3 |
| **F2-D05-P03** | `commercial.pricing_policies` na **F6** | confirmar que a F3 **não** registra esse escopo (a R2 já diz F6 em §10.1 `:1703`) | não |
| **F2-D05-P04** | `cost_rules` registrado na **F3** com rotas na **F4** | confirmar a antecedência de uma fase (§4.6) — ou mover para a F4, aceitando **quebrar** o gate de §19 `:2217` | não |

**[RECOMENDAÇÃO]** Aprovar **F2-D05-P01** junto com a atribuição (é a mesma decisão) e deixar **F2-D05-P02** para o aceite da F3 — desde que a pendência esteja **registrada no aceite** e não vire surpresa.

### 11.3 Veredito

> **F2-D05 — APTA PARA APROVAÇÃO.** A lacuna está fechada por decisão fundamentada: o seeder pertence à **F3** (alternativa **B**; **19 × 10 × 12 × 8** de 20 na matriz ponderada de §3.5), a F2 fica **100% aditiva e sem seeder**, e a contradição §10.1 × §19 é resolvida por emenda textual (**F2-D05-P01**) em vez de interpretação livre.
>
> **Ressalvas declaradas:** (1) **R-01** — a herança do pai concede os dois escopos a quem já tem `commercial`, comportamento **pré-existente** do `PermissionService`, invariante a esta decisão e **não** bloqueante; (2) **F2-D05-P02** precisa estar decidida antes do **aceite** da F3; (3) as pendências P02–P04 ficam registradas para a próxima revisão da R2.
>
> **Sem implementação:** nenhum arquivo de produto, teste, seeder ou migration foi tocado; nenhum dado foi escrito; nenhuma suíte/build/commit foi executado.

---

## Anexo A — Comandos reprodutíveis

| # | Comando | Para quê |
| --- | --- | --- |
| 1 | `grep -n "'commercial' =>" -A 6 backend/database/seeders/CoreModuleSeeder.php` | ver as 3 tuplas atuais e onde inserir as 2 novas |
| 2 | `sed -n '208,258p' backend/database/seeders/CoreModuleSeeder.php` | ver `run()` e as colunas gravadas (`level`, `route`, `order`, `is_active`) |
| 3 | `sed -n '26,40p' backend/app/Modules/Permissions/Services/MenuService.php` | confirmar que `route = null` mantém o escopo fora do menu |
| 4 | `sed -n '240,275p' backend/app/Modules/Permissions/Services/PermissionService.php` | confirmar a herança do pai em `hasPermission` |
| 5 | `sed -n '18,48p' backend/app/Http/Middleware/EnsureModulePermission.php` | confirmar o 403 por módulo ausente/inativo |
| 6 | `sed -n '55,90p' backend/tests/Feature/BusinessDomainLegacyRemovalTest.php` | ver `CORE_MODULE_SLUGS` (22 entradas) |
| 7 | `sed -n '28,55p' backend/app/Console/Commands/ProvisionCoreCommand.php` | ver `ALLOWED_ENVIRONMENTS` (`:30`) e o bloqueio por ambiente (`:45-53`) |
| 8 | `php artisan test --filter=BusinessDomainLegacyRemovalTest` | contrato exato de `modules` |
| 9 | `php artisan test --filter=CoreContractStructureTest` | contrato estrutural (regex de módulos-pai) |
| 10 | `bash infrastructure/tests/run-suites.sh suites` | suíte oficial (unit · feature · full) |
| 11 | `php artisan gpros:provision-core` — **somente** em `local`/`development`/`testing` | reexecutar o provisionamento (idempotência) |
| 12 | `docker exec -i gpros_grafica_dev_mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -B "$MYSQL_DATABASE"' < consulta.sql` — com `consulta.sql` contendo os `SELECT` de §2.8 | medição **somente leitura** do §2.8 |

**[FATO]** O comando 12 é o único que toca o banco e é **leitura pura** (10 `SELECT`). O script temporário foi criado e **removido** ao fim da rodada; para reproduzir, o conteúdo é: `SELECT COUNT(*) FROM companies` · ``SELECT COUNT(*) FROM `groups` `` (a crase é **obrigatória** — `groups` é palavra reservada no MySQL 8) · `SELECT COUNT(*) FROM modules` · `SELECT COUNT(*) FROM group_module_permissions` (com e sem `deleted_at IS NULL`) · o `LEFT JOIN` por `slug` (`commercial`, `commercial.customers`, `commercial.catalog`, `commercial.categories`, `productive`, `productive.processes`) · `SELECT id, name, company_id FROM` `` `groups` `` · `SELECT` dos módulos `is_active = 1 AND is_permissionable = 1` · a contagem de concessões com as 4 flags · e o `LEFT JOIN` que lista os permissionáveis **sem** concessão (`global-settings`, `manage-companies`).

Os comandos 8–10 só fazem sentido **na fase responsável**, depois da alteração do seeder — executá-los hoje apenas confirma o estado atual (verde).

