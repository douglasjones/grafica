# GRAF-COM-B1-F2-07 — Autorização comercial: herança de permissões, escopo sensível e provisionamento

> **Tipo deste documento:** análise arquitetural **somente leitura**. Nenhum arquivo de produto, seeder, migration, teste, configuração ou banco foi alterado nesta rodada. Nenhum comando `git` de escrita foi executado. Nenhuma migration foi criada ou rodada.

| Campo | Valor |
| --- | --- |
| **ID** | `GRAF-COM-B1-F2-07` |
| **Resolve** | pendência **F2-D05-P02** do relatório `GRAF-COM-B1-F2-06-seeder-permissoes.md` (§11.2, §12) |
| **Contrato de origem** | `GRAF-COM-B1-ARQ-02` (R2) — **D-B1-07** (`:1162`), §5.2 (`:1148-1160`), §9.6 (`:1668-1675`), §19 (`:2217`) |
| **Fase impactada** | **F3** (configuração do item) e **F4** (regras de custo) — a decisão precede as duas |
| **Natureza** | decisão de arquitetura + plano de provisionamento (nenhuma execução) |
| **Data** | 4 de novembro de 2026 |
| **Base de código analisada** | `backend/` (Laravel) — sem `frontend/` no caminho de autorização |
| **Veredito** | 🟨 **APTO PARA DECISÃO DO GERENTE** — recomendação **alternativa B-1** (§4); **7 decisões** abertas (§9); **nenhuma** alteração executada |


## 0. Sumário executivo

1. **A herança existe e tem um único ponto de decisão.** `PermissionService::hasPermission()` (`:245-274`) cai para a linha do **pai imediato** quando o grupo não tem linha específica (`:266-272`); é o **único** lugar do produto que decide acesso por herança — middleware, matriz de Perfis e futuros endpoints de capacidades passam todos por ali.
2. **A herança atual viola D-B1-07 no cenário nominal, não apenas no patológico.** Conceder `commercial` a um grupo de vendedor — que é exatamente o uso previsto (“vendedor recebe `configurations`”) — passa a conceder **também** `commercial.cost_rules` com `create`/`update`, sem nenhuma concessão nova. Não é preciso existir um grupo “errado”: basta existir o grupo **certo**.
3. **Três camadas de provisionamento**, não uma: (i) linha em `modules`; (ii) linha em `group_template_permissions` do template `admin`; (iii) linha em `group_module_permissions` do grupo. O caminho de produção (`php artisan migrate`, `migrations-core`) só alcança (i) e (ii) por migration; `db:seed` é **no-op** (`DatabaseSeeder.php:41-55`) e `gpros:provision-core` se recusa a rodar fora de `local/development/testing` (`ProvisionCoreCommand.php:30,45-48`).
4. **“Gestor” não é o nome do grupo.** `UserController` infere papel pelo nome do grupo (`:209-215`) e `PermissionService::guardAdministratorGroup()` (`:355-364`) usa template **ou** nome; grupos duplicados herdam `group_template_id` (`:97-99`). A âncora mais estável para identificar o gestor é **`group_template_id` → template `admin`**, e mesmo ela precisa ser combinada com o conjunto de nomes protegidos (§4.5).
5. **Recomendação: alternativa B-1** — lista de escopos **não herdáveis** em `PermissionService` contendo apenas `commercial.cost_rules` (~12 linhas, 2 regiões), **mais** as três camadas de provisionamento idempotentes. `commercial.configurations` continua herdando: o vendedor a recebe sem ato administrativo, como D-B1-07 quer.
6. **Empresas e grupos existentes:** com B-1 **não** dependem de ato administrativo para o gestor — a concessão do gestor é **materializada por migration** com predicado restrito (template `admin` + nome protegido), reproduzindo o que uma empresa nova recebe automaticamente pelo *clone* do template. Os **demais** grupos dependem de ato administrativo em Perfis, **por desenho**.
7. **Custo honesto de B-1:** sai de “só seeder” e passa a incluir **`PermissionService` (produto)** — como o próprio F2-06 antecipou (`:544`) —, **duas** migrations e a **reescrita de T-PM-08** (que hoje espera **200** por herança e passaria a esperar **403**). Se o Gerente não quiser abrir `PermissionService` no B1, a alternativa de menor dano é **A-prov** (§3.1: A + as três camadas de provisionamento, **mantendo** a herança) com o risco declarado e um teste que o documenta — aceitando que “só o gestor” fica **operacional**, não garantido.

## 0.1 Como ler este documento

| Marcador | Significado |
| --- | --- |
| **[FATO]** | verificado no código/arquivo citado nesta rodada (ou em leitura anterior registrada em relatório, quando a citação remete a ele) |
| **[MEDIDO]** | número lido de código, de seeder ou de relatório de medição — origem indicada |
| **[INFERÊNCIA]** | conclusão do autor a partir dos fatos, sem execução |
| **[RECOMENDAÇÃO]** | proposta, sujeita à decisão do Gerente (§9) |
| **[DECISÃO PENDENTE]** | só o Gerente fecha |

Convenção de citação: `arquivo:linha` ou `arquivo:linha-linha`. Citações a `GRAF-COM-B1-ARQ-02.md` e `GRAF-COM-B1-F2-06-seeder-permissoes.md` usam `documento:linha`.

---

## 1. Encargo e critérios de aceitação

### 1.1 O que a pendência pede

**[FATO]** `F2-D05-P02` foi registrada pelo F2-06 em três lugares: no veredito (`:9`, “uma de segurança”), na tabela de riscos (**R-01**, `:514`) e na conclusão de §11.2 (`:621`, “Decidir **F2-D05-P02** (herança × empresas existentes) antes do **aceite** da F3”).

O texto de R-01 é preciso (`:514`):

> **Herança do pai** concede os dois escopos a **todo** grupo que já tenha o agrupador `commercial` — inclusive `can_create`/`can_update` de `cost_rules`, contra a intenção “só o gestor” … hoje o único grupo do dev é o gestor (§2.8); declarar no aceite; decidir **F2-D05-P02**.

E a consequência técnica já estava antecipada (`:544`):

> Se o Gerente aprovar **F2-D05-P02** restringindo a herança, T-PM-08 deve ser reescrito para esperar **403** — e nesse caso o escopo deixa de ser “só seeder” e passa a incluir `PermissionService` (produto, outro encargo).

**[FATO]** O F2-06 também registrou a proibição que limita as soluções (`:516` **R-03**, §4.2): quem “resolve” a concessão replicando permissões na **migration de navegação** contraria D-B1-07. Portanto qualquer concessão precisa ser (a) separada do registro do módulo e (b) restrita ao gestor.

### 1.2 Critérios de aceitação desta análise (CA-1 … CA-8)

| # | Critério | Origem | Verificação |
| --- | --- | --- | --- |
| **CA-1** | Grupo autorizado no **agrupador** `commercial` acessa `commercial.configurations` **sem** ato administrativo adicional | D-B1-07 (“vendedor recebe `configurations`”) | T-AU-02 |
| **CA-2** | `commercial.cost_rules` **não** é alcançável por herança do agrupador, em nenhuma ação (`view/create/update/delete`) | D-B1-07 (“só o gestor recebe”) | T-AU-01, T-AU-05 |
| **CA-3** | O **gestor** de empresa existente acessa `cost_rules` sem depender de ato administrativo impossível (o perfil `Administrador` é bloqueado na UI) | F2-D05-P02 (“empresas/grupos existentes”) | T-AU-08 |
| **CA-4** | Isolamento multiempresa preservado: concessão na empresa A nunca vale na B | `PermissionService:261-262` já filtra `company_id` | T-AU-10 |
| **CA-5** | Nenhuma concessão indevida a grupos existentes (nenhum grupo não-gestor recebe `cost_rules` pelo provisionamento) | F2-06 R-01/R-03 | T-AU-08, T-AU-09 |
| **CA-6** | Sem regressão nos contratos do núcleo: middleware, matriz, menu e testes existentes | `CoreContractStructureTest:154-177`, `PermissionsModuleTest:143-238`, `CoreSaasBootstrapTest:208-217` | §6.1 |
| **CA-7** | Provisionamento de produção **idempotente** e **reversível**, sem depender de seeder avulso | `CoreMigrationPaths`, `DatabaseSeeder:41-55`, `ProvisionCoreCommand:30-48` | T-AU-07, T-AU-09, §5 |
| **CA-8** | Autorização **granular por grupo** (não por papel global inferido), para conceder `cost_rules` a um grupo de custos sem promover usuários a admin | §2.4 | matriz §3.2 |

**[FATO]** CA-8 não é preferência estética: `modules.role_required` é **coluna global** (sem `company_id`) e o papel do usuário é **inferido do nome do grupo** (`UserController.php:209-215`). Um gate por papel impediria conceder `cost_rules` a um “Gerente de Custos” cujo usuário tem papel `user`, e permitiria a qualquer grupo chamado “Administrador”. Isso praticamente elimina a alternativa **D** (§3.3).

---

## 2. Diagnóstico — como a autorização funciona hoje

### 2.1 O avaliador: um ponto único, três níveis

**[FATO]** `backend/app/Modules/Permissions/Services/PermissionService.php:245-274`:

| Linhas | Comportamento |
| --- | --- |
| `:247-250` | ação inexistente (`$column` nulo) ⇒ `false` |
| `:252-256` | módulo inexistente por `slug` ⇒ `false` |
| `:261-264` | **linha específica** do grupo (`group_module_permissions` com `company_id` + `group_id` + `module_id`) ⇒ devolve exatamente as flags dela |
| `:266-272` | **sem linha específica** ⇒ se o módulo tem `parent_id`, busca a linha do **pai** e, se existir, devolve as flags **do pai** |
| `:273` | nada encontrado ⇒ `false` |

Três propriedades que a decisão precisa respeitar:

1. A herança é do **pai imediato** (um nível), não recursiva.
2. A herança copia **as quatro flags** — `can_view`, `can_create`, `can_update`, `can_delete`. Não há herança parcial por ação.
3. A herança só é consultada **depois** da linha específica. Logo, uma linha específica com `can_view = false` **nega** o escopo mesmo com o pai concedido — o mecanismo de “negar explicitamente” já existe e não precisa ser inventado (§4.2).

**[FATO]** `permissionMatrixForGroup()` (`:315-346`) usa `hasPermission()` como *fallback* quando não há linha específica (`:332-335`), marcando `is_overridden = false`. Consequência direta: **qualquer mudança em `hasPermission` aparece automaticamente na matriz de Perfis**, sem tocar no frontend.

### 2.2 Quem consome a decisão

| Consumidor | Arquivo:linha | Efeito de restringir `cost_rules` |
| --- | --- | --- |
| Gate HTTP por rota | `EnsureModulePermission.php:18-48` (`$this->permissionService->hasPermission(...)`, `:165-167` do teste de contrato) | `403` no grupo sem concessão explícita — é o efeito desejado |
| Gate por papel | `EnsureModulePermission.php:50-67` (`userCanAccessRole`) | não é tocado por B-1 |
| Matriz de Perfis | `PermissionService.php:315-346` | `cost_rules` passa a aparecer **desmarcado** para grupos que só têm o pai |
| Menu lateral | `MenuService` (consulta `modules.route`) | nulo em `cost_rules` ⇒ **nenhum** efeito (R2 §9.6 `:1673-1674`) |
| Capacidades futuras (`/permissions` do F4) | contrato R2 §5.2 (`:1152`, CB1-08) | herda o comportamento automaticamente |

### 2.3 Como a concessão acontece (e onde ela é bloqueada)

**[FATO]** `saveGroupPermissions()` (`PermissionService.php:135-174`) grava as linhas explícitas do grupo: faz `updateOrCreate` por módulo submetido e, em `:164-167`, **remove** (soft delete) as linhas dos módulos **não** submetidos. Ou seja: salvar a matriz de um grupo **materializa o estado efetivo** — inclusive o que estava sendo herdado. Comportamento pré-existente, relevante para a operação (§8, AU-OB-03), não é efeito de B-1.

**[FATO]** O perfil `Administrador` é **bloqueado na UI**: `frontend/app/(main)/perfis/[id]/page.tsx` marca `isLocked` quando o grupo tem template `admin` ou nome `Admin`/`Administrador`, e o backend recusa `updateGroup`/`deleteGroup` pelo mesmo predicado (`guardAdministratorGroup()`, `:355-364`).

**[FATO]** O bloqueio **não** alcança `saveGroupPermissions` — o guard não é chamado nesse caminho. Via API é tecnicamente possível alterar as permissões do Administrador; pela UI, **não**. Registrado como observação **AU-OB-01** (§8), fora do escopo desta pendência.

**[INFERÊNCIA]** Consequência para CA-3: em B-1, se a concessão do gestor dependesse de “ato administrativo em Perfis”, a empresa existente não teria **caminho de UI** para fazê-lo — o perfil está travado. Isso torna o *bootstrap* por migration não um conforto, mas **condição de viabilidade** de B (§4.3, §9 P-03).

### 2.4 Quem é o “gestor” — três definições concorrentes no código

| Definição | Onde | Fragilidade |
| --- | --- | --- |
| Papel do **usuário** (`users.role`) | `UserController.php:64,112,209-215` (`inferRoleFromGroup`) | inferido do **nome do grupo**; renomear o grupo muda o papel |
| **Nome** do grupo (`Admin`/`Administrador`) | `PermissionService.php:355-364`; `frontend/.../perfis/[id]/page.tsx` | depende de string; “Administrador (cópia)” escapa |
| **Template** do grupo (`groups.group_template_id` → `admin`) | `PermissionService.php:287-289`; `CoreProvisionSeeder.php:77` (default `admin`); `CompanyController.php:197-240` (usuário gestor nasce `role = 'admin'`) | é a mais estável, **mas** `duplicateGroup()` copia `group_template_id` (`:97-99`) — uma cópia também “é template admin” |

**[RECOMENDAÇÃO]** O provisionamento deve usar **template `admin` E nome no conjunto protegido** (`Admin`, `Administrador`), na mesma forma do `guardAdministratorGroup()`. O predicado combinado é o único que exclui a cópia (§4.5).

**[FATO]** `groups.group_template_id` foi adicionada por `database/migrations-core/2026_05_06_150000_add_group_template_id_to_groups_table.php`; a tabela tem soft delete (o serviço usa `withTrashed()`), o que obriga o provisionamento a considerar linhas excluídas.

### 2.5 As três camadas de provisionamento

```
CoreModuleSeeder ──► modules (slug, parent_id, is_permissionable, route)
        │
GroupTemplateSeeder ──► group_template_permissions (template admin = "all" ⇒ permissionáveis, exceto Cpainel)
        │
CompanyController (Cpainel: criar empresa) ──► cloneActiveTemplatesToCompany() ──► group_module_permissions
        │
Perfis (UI) ──► group_module_permissions (concessão/negação explícita)
```

| Camada | Arquivo:linha | Quando é escrita | Alcançada em produção por |
| --- | --- | --- | --- |
| 1. `modules` | `CoreModuleSeeder.php:168-208` (bloco `commercial` `:182-186`, tuplas `:183-185`), gravação `:240-254` | `gpros:provision-core` (dev) ou migration-espelho | **migration** em `migrations-core` (precedentes: `2026_10_20_140400_provision_commercial_catalog_navigation.php`, `2026_10_21_100600_provision_technical_sheets_navigation.php`) |
| 2. `group_template_permissions` | `GroupTemplateSeeder.php:39` (limpa), `:42-52` (`'all'` expande **na execução** sobre `Module::where(is_active, is_permissionable)` menos `CPANEL_SLUGS`), `:63-69` (`updateOrCreate`) | só quando o seeder roda | **nada hoje** — nem migration, nem comando autorizado em produção |
| 3. `group_module_permissions` | `PermissionService.php:276-313` (`cloneActiveTemplatesToCompany`), copiando o template **no momento do clone** | criação de empresa pelo Cpainel | consequência da camada 2 |

**[FATO] — a armadilha da camada 2.** Como `'all'` é **materializado** em `group_template_permissions` (`:42-52`), registrar os dois módulos **sem** reexecutar `GroupTemplateSeeder` deixa o template `admin` **desatualizado**. Numa empresa criada depois disso, o grupo Administrador nasce **sem** linha para `commercial.cost_rules`; sob B-1 (que bloqueia a herança) o gestor receberia **403**. Sob A o defeito fica invisível, porque a herança cobre.

**[INFERÊNCIA]** Essa é a diferença operacional decisiva entre A e B, e ela **não** aparece em desenvolvimento: lá o gestor já tem 18 concessões explícitas (`F2-06:258`) e `gpros:provision-core` reescreve os templates a cada execução. Em produção, sem a camada 2, B-1 quebra CA-3 para empresas **novas**.

### 2.6 Medição de referência (dev, herdada do F2-06)

| Item | Valor | Origem |
| --- | --- | --- |
| Módulos declarados no `CoreModuleSeeder` | **22** slugs (9 agrupadores + 13 funcionalidades) ⇒ **24** após D-B1-07 | `CoreModuleSeeder.php:168-208`; `BusinessDomainLegacyRemovalTest.php:59-84` |
| Permissionáveis | **20** (22 − `global-settings` e `manage-companies`, nível 1 sem pai) ⇒ **22** após D-B1-07 | `F2-06:258` |
| Concessões explícitas do gestor no dev | **18** para 20 permissionáveis (faltam os 2 do Cpainel, por desenho); ficaria **18 para 22** se nada fosse feito na camada 3 | `F2-06:258`; `GroupTemplateSeeder.php:42-52` |
| Grupos no dev | **1** — o gestor (template `admin`, 4 flags verdadeiras) | `F2-06:256` |
| Empresas no dev | **1** | `F2-06:256` |

**[INFERÊNCIA]** Com **um** grupo, sendo ele o gestor, A e B produzem **o mesmo resultado observável no dev** — exatamente o que o F2-06 registrou (`:256`). Nenhuma das duas pode ser discriminada por medição de ambiente: a discriminação tem de vir de teste (§7) ou de base com grupo não-gestor.

### 2.7 O furo nominal de A (por que “hoje está tudo bem” não se sustenta)

**[FATO]** A configuração pretendida por D-B1-07 é: **vendedor** recebe `commercial.configurations`; **gestor** recebe `commercial.cost_rules`. Como não existe grupo de vendedor no dev, o F2-06 registrou apenas o risco **estrutural** (`:256`).

**[INFERÊNCIA]** O cenário de operação normal **cria** o furo:

1. A empresa cria o grupo `Vendedor` e concede `commercial` (o agrupador, porque “Comercial” é o menu que ele usa).
2. Sob A, `hasPermission('commercial.configurations', '*')` ⇒ **verdadeiro** (desejado) **e** `hasPermission('commercial.cost_rules', '*')` ⇒ **verdadeiro com as quatro flags** (indesejado).
3. O vendedor passa a poder criar/editar regra de custo — o dado que “muda o custo de **todos** os orçamentos futuros daquele item” (R2 `:1162`) — sem que ninguém tenha concedido isso.

Ou seja: **A não falha num cenário patológico; falha no cenário que D-B1-07 existe para permitir.** É esse fato, e não elegância, que sustenta a recomendação de B (§3.2, §4).

---

## 3. Alternativas

### 3.1 As quatro famílias de solução

| ID | Mecanismo | O que muda | O que **não** muda |
| --- | --- | --- | --- |
| **A** | Aceitar a herança do agrupador | **nada** — o código fica como está | tudo |
| **B** | Lista de **escopos não herdáveis** em `PermissionService` contendo só `commercial.cost_rules` | ~12 linhas em `PermissionService` + provisionamento (3 camadas) | `configurations` continua herdando; middleware, matriz e menu intocados |
| **C** | Lista de não herdáveis com **os dois** slugs (`configurations` **e** `cost_rules`) | igual a B, com dois itens na lista | — |
| **D** | `modules.role_required = 'admin'` na linha de `cost_rules` | 1 tupla no seeder + migration-espelho; nenhum código de produto | `PermissionService` intocado |

**Sub-variantes de B** (o eixo é “como o gestor existente recebe”):

| Sub | Como o gestor recebe | Custo |
| --- | --- | --- |
| **B-1** *(recomendada)* | **bootstrap** por migration: linha explícita para grupos template `admin` + nome protegido, replicando as flags do pai `commercial` | 1 migration adicional; a concessão nasce registrada e auditável |
| **B-2** | herança excepcional: para slug não herdável, o avaliador consulta `group_template_permissions` do template do grupo antes de negar | `hasPermission` passa a depender de `groups.group_template_id` (novo acoplamento no caminho quente); “quem é o gestor” vira decisão do avaliador |

**[RECOMENDAÇÃO]** **B-1**. B-2 evita uma migration de concessão, mas paga com um acoplamento permanente: hoje `template` é conceito de **provisionamento** (template → linhas clonadas) e não de **avaliação**; B-2 transforma o avaliador em uma segunda autoridade sobre “quem é gestor”. Além disso B-2 mantém a dependência da camada 2 (template atualizado) sem torná-la visível em SQL.

**A-prov — a entrega que o F2-06 presumia.** Existe uma quinta possibilidade, usada como **plano B** em §9 (**P-02**): **A-prov** = A **mais** as três camadas de provisionamento (M-A + M-B), **sem** tocar `PermissionService`. Ela registra os escopos e concede ao gestor, mas **mantém a herança** — portanto **não** satisfaz CA-2 nem CA-5: o grupo de vendedor que recebe `commercial` continua recebendo `cost_rules` com as quatro flags (§2.7). Serve apenas para destravar F3/F4 com o furo **declarado e aceito por escrito**; é o cenário que o F2-06 descrevia como “só seeder” (`:544`).


### 3.2 Matriz de comparação

Cada critério tem peso; a nota é **franca** (✅ atende integralmente = peso cheio; ⚠️/❌ = 0). Não há nota parcial para não esconder falha de segurança atrás de média.

| Critério | Peso | **A** (herança) | **B-1** (só `cost_rules`) | **C** (ambos) | **D** (`role_required`) |
| --- | --- | --- | --- | --- | --- |
| **CA-1** vendedor recebe `configurations` sem ato administrativo | 3 | ✅ 3 | ✅ 3 | ❌ 0 (perde a herança; exige concessão por grupo) | ✅ 3 |
| **CA-2** `cost_rules` só por concessão explícita | 3 | ❌ 0 | ✅ 3 | ✅ 3 | ⚠️ 3 (só para papel ≠ admin; ver CA-3) |
| **CA-3** gestor existente acessa sem ato impossível | 3 | ✅ 3 | ✅ 3 (com bootstrap) | ✅ 3 (com bootstrap nos dois slugs) | ❌ 0 (papel do usuário é inferido do nome; gestor com papel `user` é barrado) |
| **CA-4** isolamento multiempresa | 2 | ✅ 2 | ✅ 2 | ✅ 2 | ✅ 2 |
| **CA-5** nenhuma concessão indevida no provisionamento | 3 | ❌ 0 | ✅ 3 (predicado restrito) | ✅ 3 | ✅ 3 |
| **CA-6** sem regressão de contrato do núcleo | 2 | ✅ 2 | ✅ 2 | ✅ 2 | ✅ 2 |
| **CA-7** provisionamento idempotente, reversível, sem seeder avulso | 2 | ✅ 2 (nada a provisionar) | ⚠️ 0 (2 migrations + 3 camadas) | ⚠️ 0 (2 migrations + 3 camadas) | ✅ 2 (1 migration-espelho) |
| **CA-8** autorização granular por grupo | 2 | ✅ 2 | ✅ 2 | ✅ 2 | ❌ 0 (coluna global, sem `company_id`) |
| **Total** | **20** | **12** | **18** | **15** | **15** |

**[INFERÊNCIA]** Dois resultados merecem leitura explícita:

- **D empata com C (15)** e é a alternativa **mais barata** — e é justamente a que tem **dois** zero em critérios de segurança/expressividade (CA-3, CA-8). Uma matriz que só somasse custo escolheria D; a matriz com pesos de segurança não escolhe.
- **A (12) é a única que zera CA-2 e CA-5** — os dois critérios de maior peso. A vantagem de A é exclusivamente de custo (CA-7 = 2), e essa vantagem está superestimada: A não tem custo de provisionamento **porque não entrega** o requisito.

### 3.3 Por que C e D não são recomendadas (e quando voltariam à mesa)

| Alternativa | Argumento a favor | Motivo da não recomendação | Quando voltaria |
| --- | --- | --- | --- |
| **C** | máxima uniformidade: nenhum escopo novo herda | `configurations` é **categoria A** (R2 §4.4/§5.2): não move dinheiro, é o trabalho do vendedor; exigir concessão explícita por **cada** grupo transforma uma configuração operacional em tarefa de administração — e quebra CA-1 | se o Gerente decidir que **nem** `configurations` pode nascer concedido (ex.: cobrança por módulo no futuro) |
| **D** | custo mínimo, sem tocar produto | (i) `role_required` é **global** (sem `company_id`) — a mesma política para todas as empresas; (ii) bloqueia o gestor legítimo cujo `users.role` é `user` (inferência de nome); (iii) impede conceder `cost_rules` a um grupo de custos sem promover o usuário; (iv) não distingue ação (`view` × `update`) | se o Gerente quiser **dupla barreira** (`role_required` **e** B-1) — ver AU-R05 (§8) |

**[FATO]** A observação (ii) não é hipotética: `CoreProvisionSeeder.php:75` cria o usuário gestor com `role = 'admin'`, mas `UserController.php:209-215` **recalcula** o papel a partir do nome do grupo quando o usuário é editado. Um gestor renomeado de “Administrador” para “Diretoria” e re-salvo em Usuários perde o papel `admin` — e, sob D, perderia `cost_rules` junto.

---

## 4. Recomendação — alternativa B-1

### 4.1 Mecanismo no avaliador (2 regiões, ~12 linhas)

**Região 1** — junto das demais constantes de `PermissionService` (perto da classe, antes de `hasPermission`):

```php
/**
 * Escopos que NÃO herdam do agrupador: exigem concessão explícita do grupo.
 *
 * SPEC GRAF-COM-B1 — D-B1-07: uma regra de custo altera o custo de todos os
 * orçamentos futuros do item, por isso não pode ser alcançada apenas por o
 * grupo ter o agrupador `commercial` (o vendedor precisa do agrupador, não
 * desta permissão).
 *
 * @var list<string>
 */
private const NON_INHERITABLE_SLUGS = [
    'commercial.cost_rules',
];
```

**Região 2** — em `hasPermission()`, **uma** condição no ramo de herança (`:266`):

```php
if ($module->parent_id && !in_array($module->slug, self::NON_INHERITABLE_SLUGS, true)) {
    $parentPermission = $this->findPermissionByModuleId($companyId, $groupId, (int) $module->parent_id);

    if ($parentPermission) {
        return (bool) $parentPermission->{$column};
    }
}

return false;
```

**[FATO]** Nada mais precisa mudar no produto:

| Ponto | Precisa mudar? | Motivo |
| --- | --- | --- |
| `EnsureModulePermission` | **não** | consome `hasPermission` (`:18-48`) |
| `permissionMatrixForGroup` | **não** | já usa `hasPermission` como fallback das quatro flags (`:337-340`) e calcula `is_overridden` por presença de linha (`:342`), então a matriz reflete a restrição |
| `sessionPermissions` / `MenuService` | **não** | `route` nula em `cost_rules` |
| `saveGroupPermissions` | **não** | a linha explícita continua sendo lida em `:261-264`; a restrição só afeta o **fallback** |
| Frontend | **não** | a matriz vem da API; caixa desmarcada é o resultado esperado |

**[INFERÊNCIA]** O ponto único de avaliação é o maior ativo desta alternativa: a restrição é aplicada **uma vez** e vale para HTTP, matriz, agentes (R2 §5.5 `:1116`) e qualquer consumidor futuro. A alternativa “checar no controller” repetiria a regra em cada rota do F4.

### 4.2 Modelo de avaliação resultante

| Situação do grupo | `commercial.configurations` | `commercial.cost_rules` |
| --- | --- | --- |
| Sem linha do pai, sem linha do escopo | `403` | `403` |
| Linha do **pai** `commercial` (view+create+update) | **`200`** (herança — CA-1) | **`403`** (herança bloqueada — CA-2) |
| Linha do pai + linha explícita `cost_rules` `can_view` | `200` | `200` em `view`; `403` em `create`/`update` |
| Linha do pai + linha explícita `cost_rules` **com `can_view = false`** | `200` | `403` (negação explícita prevalece) |
| Sem linha do pai, linha explícita `cost_rules` completa | `403` | `200` (concessão isolada é possível) |
| Módulo `is_active = 0` | `403` | `403` (gate do middleware) |

**[FATO]** A linha 4 é o que permite **negar** `cost_rules` a um grupo que já tem o pai, sem precisar de nenhuma coluna nova: a linha específica com flags falsas é lida antes do fallback (`:261-264`). O F2-06 já registrou que a matriz grava negativas explícitas ao salvar (§2.3).

**[INFERÊNCIA]** A linha 5 é a que sustenta o caso “grupo de custos sem acesso comercial amplo”: `cost_rules` pode ser concedido sozinho, o que seria **impossível** em D (que depende do papel do usuário).

### 4.3 Provisionamento em três camadas (entrega de F3)

| Camada | Onde | O que é escrito | Idempotência |
| --- | --- | --- | --- |
| **1. Registro** | `CoreModuleSeeder.php` (F3, conforme **F2-D05-P01**) + **M-A** `migrations-core` | 2 tuplas: `['Configurações de item', 'commercial.configurations', 4, null]`, `['Regras de custo', 'commercial.cost_rules', 5, null]` (rota **nula** — R2 §9.6 `:1673`) | `updateOrCreate(['slug' => ...])` no seeder; na migration, **inserir se ausente** e, se existir, atualizar só a hierarquia (§4.4) |
| **2. Template** | **M-B** `migrations-core` | 2 linhas em `group_template_permissions` para o template `admin` (4 flags verdadeiras), reproduzindo o que `GroupTemplateSeeder::run()` produziria | **inserir se ausente** (nunca sobrescreve o template) |
| **3. Concessão do gestor** | **M-B** `migrations-core` | 1 linha por grupo gestor **existente** em `group_module_permissions`, com as flags **do pai `commercial`** | **inserir se ausente** (nunca sobrescreve decisão administrativa) |

**M-A — registro (esboço):**

```php
// database/migrations-core/2026_11_04_HHMMSS_provision_commercial_cost_scopes.php
public function up(): void
{
    $commercialId = DB::table('modules')->where('slug', 'commercial')->value('id');

    if ($commercialId === null) {
        return; // base sem o agrupador: nada a fazer (será criado pelo seeder)
    }

    foreach ([
        ['Configurações de item', 'commercial.configurations', 4],
        ['Regras de custo', 'commercial.cost_rules', 5],
    ] as [$name, $slug, $order]) {
        $existing = DB::table('modules')->where('slug', $slug)->first();

        if ($existing === null) {
            DB::table('modules')->insert([
                'name' => $name,
                'slug' => $slug,
                'parent_id' => $commercialId,
                'level' => 3,
                'is_permissionable' => true,
                'route' => null,
                'icon' => null,
                'order' => $order,
                'role_required' => null,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            continue;
        }

        // já registrado: corrige apenas a hierarquia, preserva created_at
        DB::table('modules')->where('id', $existing->id)->update([
            'parent_id' => $commercialId,
            'level' => 3,
            'is_permissionable' => true,
            'route' => null,
            'order' => $order,
            'updated_at' => now(),
        ]);
    }
}
```

**[FATO]** `route` nula é o que mantém o menu lateral intacto (R2 §9.6 `:1673-1674`) e evita colisão de `modules.order` com o `productive` (`2026_10_21_152812_reorder_productive_technical_sheets_navigation.php`). Com `route = null`, `MenuService` não inclui os escopos em `/me/modules` — logo `CoreSaasBootstrapTest:208-217` (que só afirma presença de `dashboard/users/settings` e ausência dos slugs do Cpainel) continua válido.

**M-B — template + concessão do gestor (esboço do núcleo):**

```php
$modules = DB::table('modules')
    ->whereIn('slug', ['commercial.configurations', 'commercial.cost_rules'])
    ->pluck('id', 'slug');

$adminTemplateId = DB::table('group_templates')->where('slug', 'admin')->value('id');
$commercialId    = DB::table('modules')->where('slug', 'commercial')->value('id');

if ($adminTemplateId === null || $commercialId === null || !isset($modules['commercial.cost_rules'])) {
    return; // base sem template admin ou sem os escopos (M-A não aplicada): nada a conceder
}

// camada 2 — o que o GroupTemplateSeeder produziria com os módulos já registrados
foreach ($modules as $moduleId) {
    $exists = DB::table('group_template_permissions')
        ->where('group_template_id', $adminTemplateId)
        ->where('module_id', $moduleId)
        ->exists();

    if ($exists) {
        continue; // nunca sobrescreve o template
    }

    DB::table('group_template_permissions')->insert([
        'group_template_id' => $adminTemplateId,
        'module_id' => $moduleId,
        'can_view' => true,
        'can_create' => true,
        'can_update' => true,
        'can_delete' => true,
        'created_at' => now(),
        'updated_at' => now(),
    ]);
}

// camada 3 — paridade com o que uma empresa nova recebe pelo clone do template
$guardians = DB::table('groups')
    ->whereNull('deleted_at')
    ->whereIn('name', ['Admin', 'Administrador'])
    ->where('group_template_id', $adminTemplateId)
    ->orderBy('id')
    ->get(['id', 'company_id']);

$granted = 0; $skipped = 0;

foreach ($guardians as $group) {
    $parent = DB::table('group_module_permissions')
        ->where('group_id', $group->id)
        ->where('module_id', $commercialId)
        ->first();

    if ($parent === null) { $skipped++; continue; } // grupo anômalo: não inventa concessão

    $exists = DB::table('group_module_permissions')
        ->where('group_id', $group->id)
        ->where('module_id', $modules['commercial.cost_rules'])
        ->exists();

    if ($exists) { $skipped++; continue; } // nunca sobrescreve decisão administrativa

    DB::table('group_module_permissions')->insert([
        'company_id' => $group->company_id,
        'group_id' => $group->id,
        'module_id' => $modules['commercial.cost_rules'],
        'can_view' => $parent->can_view,
        'can_create' => $parent->can_create,
        'can_update' => $parent->can_update,
        'can_delete' => $parent->can_delete,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $granted++;
}

Log::info('[provision] commercial.cost_rules', ['granted' => $granted, 'skipped' => $skipped]);
```

### 4.4 Idempotência, armadilhas de schema e reversibilidade

**[FATO]** Três restrições de schema governam a escrita:

| Tabela | Restrição | Arquivo:linha | Consequência |
| --- | --- | --- | --- |
| `modules` | `slug` é **unique** e a tabela **não** tem soft delete | `2026_04_22_160004_create_modules_table.php:15` | inserir/atualizar por `slug` é seguro; as colunas `parent_id`/`route`/`icon`/`role_required` vêm de `2026_04_23_210000_alter_modules_add_hierarchy_and_roles.php:12-25` e `level`/`is_permissionable` de `2026_05_06_140000_add_permission_hierarchy_fields_to_modules_table.php:12-18` |
| `group_template_permissions` | **unique** `(group_template_id, module_id)` + `timestamps()` | `2026_05_06_140100_create_group_templates_tables.php:28-29` | `updateOrInsert` precisa de `created_at`/`updated_at` explícitos (ele **não** os preenche) |
| `group_module_permissions` | **unique** `(group_id, module_id)` **sem** `deleted_at` na chave, mas com `softDeletes()` | `2026_04_22_160005_create_group_module_permissions_table.php:24-25` | um registro **excluído** ocupa a chave: inserir sem checar estoura a constraint; e um `exists()` via Eloquent **não vê** o excluído |

**[INFERÊNCIA]** Duas armadilhas concretas, que o esboço de §4.3 evita:

1. **Soft delete × unique**: `GroupModulePermission::query()->where(...)->exists()` retorna `false` para linha excluída e o `insert` seguinte viola `uq_group_module_permissions_group_module`. Por isso o esboço usa `DB::table(...)` (sem escopo de soft delete) e **não** insere quando qualquer linha existe.
2. **Timestamps em `updateOrInsert`**: `DB::table()->updateOrInsert()` não aplica `timestamps`; omitir `created_at`/`updated_at` grava `NULL` e quebra `NOT NULL`/ordenação. O esboço passa os dois explicitamente.

**[RECOMENDAÇÃO] — divergência deliberada do precedente 04.B.** A migration `2026_10_21_100600_provision_technical_sheets_navigation.php:121-134` usa `updateOrInsert` com `deleted_at => null`, ou seja **ressuscita** e **sobrescreve** o que encontra. Para `cost_rules` isso é inadequado por dois motivos: (i) a concessão é um ato **sensível** — se um administrador revogou, uma reexecução não deve devolver o acesso; (ii) o teste de idempotência (T-AU-09) roda o `up()` duas vezes e precisa de semântica “inserir se ausente”. Portanto: **inserir apenas quando não existe linha**, registrando a contagem em log.

| Operação | Efeito de rodar 2× | Verificação |
| --- | --- | --- |
| M-A `modules` | 2 linhas (não 4) | T-AU-07 |
| M-B camada 2 (`group_template_permissions`) | 2 linhas por template | T-AU-07 |
| M-B camada 3 (`group_module_permissions`) | 1 linha por grupo gestor | T-AU-09 |

**Reversibilidade (`down()`):**

| Migration | `down()` | Observação |
| --- | --- | --- |
| M-A | apaga as 2 linhas de `modules` **depois** de apagar as linhas dependentes (`group_module_permissions` e `group_template_permissions` desses módulos) | mesma ordem do precedente (`2026_10_21_100600:47-57`) |
| M-B | apaga as linhas de template e **todas** as concessões desses dois módulos | não distingue concessão criada pela migration de concessão feita depois em Perfis — custo aceito e documentado (o precedente tem a mesma limitação) |

**[INFERÊNCIA]** A limitação do `down()` é aceitável porque o rollback remove o **módulo**: sem a linha em `modules`, nenhuma rota do F4 resolve o slug e todas respondem `403` de qualquer forma. O efeito do rollback é “desabilitar o recurso”, não “perder configuração silenciosamente”.

### 4.5 O predicado do gestor, linha a linha

| Candidato | Predicado aplicado | Entra? | Por quê |
| --- | --- | --- | --- |
| Grupo `Administrador`, template `admin` | nome ∈ {Admin, Administrador} **e** `group_template_id` → `admin` | **sim** | é o gestor canônico; recebe as flags do pai `commercial` |
| Grupo `Admin` (nome alternativo aceito pelo guard) | idem | **sim** | `guardAdministratorGroup` aceita os dois nomes (`:355-364`) |
| “Administrador (cópia)”, template `admin` via `duplicateGroup` (`:97-99`) | nome ∉ conjunto | **não** | cópia não é o gestor; recebe só por concessão explícita |
| Grupo `Gerente` com template `admin` atribuído manualmente | nome ∉ conjunto | **não** | conservador: não inventa gestor a partir do template |
| Grupo `Vendedor` com o pai `commercial` | nome ∉ conjunto | **não** | é exatamente CA-2 |
| Grupo excluído (`deleted_at`) | `whereNull('deleted_at')` | **não** | não ressuscita perfil |

**[FATO]** A unicidade `(company_id, name)` em `groups` (`2026_04_22_160003_create_groups_table.php:24`) garante que o predicado devolve **no máximo 2 grupos por empresa** — o volume do bootstrap é previsível e auditável em SQL (§5.3).

### 4.6 Paridade empresa nova × empresa existente

| Caminho | Como o gestor recebe `cost_rules` | Quando |
| --- | --- | --- |
| **Empresa nova** (Cpainel) | `CompanyController.php:197-240` → `cloneActiveTemplatesToCompany()` copia o template `admin`, que **já contém** a linha (camada 2) | no ato da criação |
| **Empresa existente** (base instalada) | M-B camada 3 insere a linha equivalente no grupo gestor | no `migrate` |
| **Base de desenvolvimento** | `gpros:provision-core` → `CoreProvisionSeeder` concede **todos** os permissionáveis; se rodar antes da migration, a linha já existe e M-B **pula** | em qualquer ordem |

**[INFERÊNCIA]** A paridade é o argumento decisivo para aceitar uma concessão escrita por migration (a objeção legítima do F2-06 §4.2/**R-03**): a migration **não** cria privilégio novo em relação ao que o produto já distribui automaticamente na criação de empresa — ela **repara a diferença** entre empresas que nasceram antes e depois do registro dos módulos. Sem ela, a mesma empresa receberia tratamento diferente conforme a data de cadastro, o que é pior do que o risco de concessão.

### 4.7 O que B-1 deliberadamente **não** faz

| Não faz | Por quê |
| --- | --- |
| Não cria coluna, tabela ou enum novo | a linha explícita em `group_module_permissions` já expressa o estado |
| Não altera `EnsureModulePermission`, `MenuService`, `GroupTemplateSeeder`, `CoreProvisionSeeder`, `DatabaseSeeder` | nenhum deles precisa saber da restrição |
| Não concede nada a grupos não-gestores | CA-5; a concessão ao vendedor continua sendo ato administrativo em Perfis |
| Não impede o gestor de conceder `cost_rules` a outros grupos | é o comportamento pretendido (autorização granular, CA-8) |
| Não trata o **agente** de forma diferente do humano | R2 §5.5 (`:1116`): mesma permissão para humano e agente |
| Não mexe em `modules.order` nem em rota | R2 §9.6 (`:1673-1674`) |

---

## 5. Provisionamento em produção

### 5.1 Por que o caminho de produção é migration (e não seeder)

| Caminho | Evidência | Alcança produção? |
| --- | --- | --- |
| `php artisan migrate` | `CoreMigrationPaths` — `migrate` sem `--path` executa **só** `database/migrations-core`; pedir `--path=database/migrations` aborta | **sim** — caminho oficial |
| `php artisan db:seed` | `DatabaseSeeder.php:41-55` é **no-op** (não chama `CoreModuleSeeder`) | **não** grava nada |
| `php artisan gpros:provision-core` | `ProvisionCoreCommand.php:30` (`ALLOWED_ENVIRONMENTS`) e `:45-48` (aborta fora de local/development/testing) | **não** — por desenho |
| `php artisan db:seed --class=CoreModuleSeeder` | possível tecnicamente, mas **não** é fluxo documentado | tecnicamente sim, **não recomendado** |
| Migration em `migrations-core` | precedentes `2026_10_20_140400_*` e `2026_10_21_100600_*` (docblock: “espelha o `CoreModuleSeeder` para bancos já instalados”) | **sim** |

**[RECOMENDAÇÃO]** Manter o padrão já praticado no produto: **dois** arquivos em `backend/database/migrations-core/` (M-A e M-B), criados por `php artisan make:migration` (que já grava no diretório correto). Isso altera, na prática, a linha “Migration de navegação: desnecessária” de R2 §9.6 (`:1674`) — que tratava de **navegação**, não de **registro de escopo**. Ver **P-04** (§9).

### 5.2 Sequência de deploy (checklist)

| # | Passo | Comando/ação | Critério de parada |
| --- | --- | --- | --- |
| 1 | Backup do banco | rotina de deploy vigente | sem backup, não prosseguir |
| 2 | Conferir estado anterior | §5.3, consultas 1-3 | agrupador `commercial` existe; os 2 slugs **não** existem |
| 3 | Aplicar migrations | `php artisan migrate --force` | M-A e M-B em `migrations`; sem erro |
| 4 | Conferir camada 1 | §5.3, consulta 4 | exatamente 2 linhas, `route IS NULL`, `level = 3`, `parent_id` = `commercial` |
| 5 | Conferir camada 2 | §5.3, consulta 5 | 2 linhas para o template `admin` |
| 6 | Conferir camada 3 | §5.3, consulta 6 | 1 linha por empresa com grupo gestor; nenhuma para outro grupo |
| 7 | Deploy do código (F3/F4) | pipeline vigente | — |
| 8 | Fumaça funcional | gestor abre a lista de regras (`200`); grupo de vendedor em `configurations` (`200`) e em `cost-rules` (`403`) | ver T-AU-04 |
| 9 | Registrar evidência | saída das consultas 4-6 + captura do `403`/`200` | anexar ao relatório da fase |

### 5.3 Verificação pós-deploy (somente leitura)

```sql
-- 1) agrupador existe?
SELECT id, slug, is_active FROM modules WHERE slug = 'commercial';
-- 2) os escopos ainda não existem (antes do passo 3)?
SELECT slug FROM modules WHERE slug IN ('commercial.configurations','commercial.cost_rules');
-- 3) template admin existe?
SELECT id, slug FROM group_templates WHERE slug = 'admin';
-- 4) camada 1 — registro
SELECT slug, parent_id, level, route, `order`, is_permissionable, is_active
  FROM modules WHERE slug IN ('commercial.configurations','commercial.cost_rules');
-- 5) camada 2 — template
SELECT gtp.* FROM group_template_permissions gtp
  JOIN group_templates gt ON gt.id = gtp.group_template_id
  JOIN modules m ON m.id = gtp.module_id
 WHERE gt.slug = 'admin' AND m.slug IN ('commercial.configurations','commercial.cost_rules');
-- 6) camada 3 — concessão do gestor (e prova de que ninguém mais recebeu)
SELECT g.company_id, g.id AS group_id, g.name, gt.slug AS template, m.slug,
       p.can_view, p.can_create, p.can_update, p.can_delete, p.deleted_at
  FROM group_module_permissions p
  JOIN modules m ON m.id = p.module_id
  JOIN `groups` g ON g.id = p.group_id
  LEFT JOIN group_templates gt ON gt.id = g.group_template_id
 WHERE m.slug IN ('commercial.configurations','commercial.cost_rules')
 ORDER BY g.company_id, g.id;
```

**[INFERÊNCIA]** A consulta 6 é o **teste de CA-5 em produção**: qualquer linha cujo `template` não seja `admin` ou cujo `name` não seja `Admin`/`Administrador` é uma concessão que o provisionamento não deveria ter criado — e a evidência fica no relatório da fase.

### 5.4 Rollback

| Cenário | Ação | Efeito |
| --- | --- | --- |
| Defeito no provisionamento | `php artisan migrate:rollback --step=2` | M-B e M-A desfeitas; escopos deixam de existir; rotas do F4 respondem `403` |
| Defeito na restrição (B-1) | reverter **apenas** o código de `PermissionService` | herança volta a valer; as concessões explícitas permanecem (inofensivas) |
| Necessidade de revogar do gestor | ato administrativo em Perfis **ou** `UPDATE` em `group_module_permissions` | não exige migration |

**[FATO]** A ordem de rollback importa: M-A depende de M-B (as linhas de `group_module_permissions` referenciam `modules`), e por isso o `down()` de M-A precisa limpar dependentes antes de apagar o módulo (§4.4).

---

## 6. Impactos

### 6.1 Arquivos tocados (se B-1 for aprovada)

| Arquivo | Tipo | Mudança | Fase | Observação |
| --- | --- | --- | --- | --- |
| `backend/app/Modules/Permissions/Services/PermissionService.php` | **produto** | +`NON_INHERITABLE_SLUGS` e +1 condição em `hasPermission` (~12 linhas) | **extensão do B1** (P-02) | único arquivo de produto; nada mais muda |
| `backend/database/seeders/CoreModuleSeeder.php` | seeder | +2 tuplas no bloco `commercial` | **F3** (ratificado por **F2-D05-P01**) | conforme R2 §9.6 `:1672` |
| `backend/database/migrations-core/2026_11_04_*_provision_commercial_cost_scopes.php` (**M-A**) | migration | registra 2 módulos | F3 | espelha o seeder para bases instaladas |
| `backend/database/migrations-core/2026_11_04_*_provision_commercial_cost_scopes_authorization.php` (**M-B**) | migration | template `admin` + concessão do gestor | extensão (P-03) | separada para não violar F2-06 §4.2/R-03 |
| `backend/tests/Unit/PermissionServiceInheritanceTest.php` (novo) | teste | T-AU-01/02/03/11/12 | extensão | unit, sem HTTP |
| `backend/tests/Feature/CommercialCostPermissionTest.php` (novo) | teste | T-AU-04/05/06/08/10 | F3/F4 | feature; exige os slugs registrados |
| `backend/tests/Feature/CommercialCostScopesProvisionTest.php` (novo) | teste | T-AU-07/09 | extensão | idempotência das migrations |
| `backend/tests/Feature/BusinessDomainLegacyRemovalTest.php` | teste | `CORE_MODULE_SLUGS` 22 → 24 (`:59-84`) e asserção `:138-142` | F3 | **falha** se não for atualizado — é o teste que fixa o catálogo |

**Não tocados:** `EnsureModulePermission`, `CompanyContext`, `MenuService`, `GroupTemplateSeeder`, `CoreProvisionSeeder`, `DatabaseSeeder`, `CompanyController`, `UserController`, `GroupTemplateController`, todo o `frontend/`, `CoreContractStructureTest`, `CoreSaasBootstrapTest` e as asserções existentes de `PermissionsModuleTest`.

### 6.2 Prova de ausência de regressão (por arquivo de teste existente)

| Teste | O que ele fixa | Por que continua verde | Risco |
| --- | --- | --- | --- |
| `PermissionsModuleTest:143-171` | herança do pai: grupo com linha só de `settings` vê `settings` no menu (`adm`) | `settings` **não** está na lista de não herdáveis | **nenhum** |
| `PermissionsModuleTest:173-238` | linha específica prevalece sobre o pai: `settings.cnpjs` explícito `false` vence `settings` `true` na matriz | a ordem de leitura (`:261-264` antes de `:266-272`) não muda | **nenhum** |
| `CoreContractStructureTest:154-177` | contrato textual: `bootstrap/app.php`, `EnsureModulePermission`, os 4 mapeamentos de ação e o `403` | nenhum desses arquivos é alterado; a asserção sobre `PermissionService` cobre apenas `'view' => 'can_view'` … `'delete' => 'can_delete'` (`:170-177`) | **nenhum** — **verificado nesta rodada** por leitura do teste |
| `CoreContractStructureTest:183-195` | `CoreModuleSeeder` contém `users.cadastro`, `users.perfis`, `settings.empresa`, `settings.cnpjs` | são tuplas do bloco `users`/`settings`, intocadas | **nenhum** |
| `CoreSaasBootstrapTest:208-217` | `/me/modules` tem `dashboard/users/settings` e **não** tem os slugs do Cpainel | os novos escopos têm `route = null` ⇒ não aparecem no menu | **nenhum** |
| `BusinessDomainLegacyRemovalTest:138-142` | `/modules` contém **exatamente** `CORE_MODULE_SLUGS` | a lista precisa passar a 24 | **quebrado por desenho** — é a atualização prevista |
| **novo** em `PermissionsModuleTest` (T-PM-08 do F2-06) | herança do pai **para os escopos novos** ⇒ **200** | sob B-1 passa a esperar **403** | **reescrita obrigatória** (§7.2) |

**[FATO]** A verificação desta rodada foi por leitura: `grep -rn 'hasPermission' tests/` retorna apenas `CoreContractStructureTest:165,167` (asserção sobre o **texto do middleware**), e `grep -n 'commercial' tests/Feature/PermissionsModuleTest.php` retorna **vazio**. Ou seja: **nenhum teste existente depende da herança de `commercial.cost_rules`**, porque o escopo ainda não existe.

### 6.3 Impacto em outros artefatos

| Artefato | Impacto |
| --- | --- |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` | §9.6 (`:1674`) precisa registrar que o **registro** dos escopos usa migration, embora a **navegação** continue sem migration; §19 (`:2217`) já prevê “`D-B1-07` no `CoreModuleSeeder`” |
| `docs/reports/GRAF-COM-B1-F2-06-seeder-permissoes.md` | **R-01** e **F2-D05-P02** passam a ter decisão; **T-PM-08** muda de expectativa (`:544`) |
| Perfis (frontend) | nenhum código; a caixa “Regras de custo” passa a nascer **desmarcada** para grupos que não são o gestor |
| Menu | nenhum item novo |
| Agent/AutonomyPolicy | nenhum (R2 §5.5) |
| Suíte oficial | aumenta com os testes novos; nenhum teste existente quebra além de `CORE_MODULE_SLUGS` |

---

## 7. Testes mínimos

### 7.1 Testes da restrição e do provisionamento

| ID | Camada | Cenário | Asserção (o que prova) |
| --- | --- | --- | --- |
| **T-AU-01** | Unit | grupo com linha **só** do pai `commercial` (4 flags) | `hasPermission('commercial.cost_rules', 'view'/'create'/'update'/'delete')` ⇒ **`false`** nas quatro (CA-2) |
| **T-AU-02** | Unit | idem, para `commercial.configurations` | **`true`** nas quatro — a herança continua valendo fora da lista (CA-1); é o **controle positivo** de T-AU-01 |
| **T-AU-03** | Unit | linha explícita de `cost_rules` com `can_view = true`, `can_create = false` | `view` ⇒ `true`; `create` ⇒ `false` (concessão granular, CA-8) |
| **T-AU-04** | Feature | rota com `module.permission:commercial.cost_rules,view` (rota do F4; no F3, `…/configurations/permissions` como par) | grupo com só o pai ⇒ **`403`**; com linha explícita ⇒ **`200`** |
| **T-AU-05** | Feature | `permissionMatrixForGroup` do grupo com só o pai | `cost_rules` ⇒ `false` **e** `is_overridden = false`; `configurations` ⇒ `true` (a matriz reflete a restrição sem código novo) |
| **T-AU-06** | Feature | `saveGroupPermissions` marcando `cost_rules` | cria a linha explícita e a matriz passa a `true` com `is_overridden = true` |
| **T-AU-07** | Feature | rodar M-A (e a camada 2 de M-B) **duas vezes** | `modules` com **2** linhas (não 4); `group_template_permissions` com **2** linhas por template (CA-7) |
| **T-AU-08** | Feature | empresa existente com 3 grupos: `Administrador` (template `admin`), `Administrador (cópia)` (template `admin`), `Vendedor` (sem template) — todos com o pai `commercial` | após M-B: `Administrador` recebe `cost_rules` com as flags do pai; **cópia e vendedor não** (CA-3 + CA-5) |
| **T-AU-09** | Feature | rodar M-B **duas vezes**; depois revogar a linha do gestor e rodar de novo | 1 linha na primeira e na segunda execução; após revogação manual, a reexecução **não ressuscita** (§4.4) |
| **T-AU-10** | Feature | empresa A concede `cost_rules` ao seu grupo; empresa B tem grupo homônimo com o pai | B ⇒ `403` (CA-4); usar `VerifiesCompanyIsolation` (B0.3) |
| **T-AU-11** | Unit | enumerar `NON_INHERITABLE_SLUGS` | contém **exatamente** `['commercial.cost_rules']` — impede que alguém acrescente slugs sem decisão (AU-R04) |
| **T-AU-12** | Unit/Feature | **controle negativo** | removendo `'commercial.cost_rules'` da constante, **T-AU-01/05/08** falham; restaurando, voltam a verde |

**[INFERÊNCIA]** T-AU-02 e T-AU-12 são o que impede a tautologia: o primeiro prova que a restrição é **cirúrgica** (não desligou a herança para todo mundo); o segundo prova que os testes **detectam** a ausência da regra.

### 7.2 Reescrita obrigatória de T-PM-08 (F2-06)

**[FATO]** O F2-06 definiu T-PM-08 (`:538`) como: “grupo com linha só do pai `commercial` ⇒ **200** no filho, sem linha em `group_module_permissions`”, e registrou (`:542`) que o teste “**documenta um comportamento existente**”.

| Versão | Expectativa | Escopo |
| --- | --- | --- |
| **T-PM-08a** (mantido) | `configurations` ⇒ **200** por herança | prova CA-1 |
| **T-PM-08b** (novo, substitui o antigo para `cost_rules`) | `cost_rules` ⇒ **403** por herança bloqueada | prova CA-2 |

**[RECOMENDAÇÃO]** Não apagar T-PM-08: **dividi-lo** em 08a/08b. A divisão preserva o valor histórico do teste (documentar o que a herança faz) e acrescenta a exceção decidida.

### 7.3 Onde os testes rodam

| Teste | Precisa de | Observação |
| --- | --- | --- |
| T-AU-01/02/03/11 | banco (unit com `RefreshDatabase` já é o padrão do projeto para permissões) | `PermissionsModuleTest` é `Feature`, mas usa banco; os unitários de `PermissionService` podem seguir o padrão de `CoreContractStructureTest` (arquivo) **apenas** para T-AU-11 |
| T-AU-07/08/09 | `provisionCore()` + `artisan migrate` do arquivo isolado | rodar a migration via `require` do arquivo, como faz o teste de idempotência do `CoreModuleSeeder` |
| T-AU-04 | rota real | no F3 a rota de `cost_rules` ainda não existe ⇒ usar `/configurations` como par **ou** adiar T-AU-04 para o F4 e registrar a pendência |

**[FATO]** `infrastructure/tests/run-suites.sh suites` é o runner oficial (base medida: unit **19/294**, feature **219/3.708**, full **238/4.002** — `GRAF-COM-B0`). A entrega de F3 deve declarar a variação em relação a essa base, não apenas “verde”.

---

## 8. Riscos e observações

### 8.1 Riscos da decisão

| ID | Risco | Probabilidade | Impacto | Mitigação |
| --- | --- | --- | --- | --- |
| **AU-R01** | O gestor de empresa existente fica **sem** acesso por esquecer a camada 2 ou 3 | média | alto (CA-3) | M-B obrigatória (§4.3), teste T-AU-08, verificação §5.3 consulta 6, checklist §5.2 |
| **AU-R02** | `GroupTemplateSeeder` reescrito depois “esquece” a linha do template e empresas novas perdem o acesso | média | alto | M-B camada 2 permanente; teste T-AU-07; o docblock de M-B registra que ela é o espelho de produção do template |
| **AU-R03** | A lista `NON_INHERITABLE_SLUGS` cresce por conveniência e a herança se esvazia | baixa | médio | T-AU-11 fixa o conteúdo **exato**; qualquer inclusão exige decisão registrada |
| **AU-R04** | Alguém “resolve” o próximo escopo sensível duplicando a condição em vez de acrescentar à lista | baixa | médio | T-AU-11 e a própria constante como ponto único (§4.1) |
| **AU-R05** | Dupla barreira (`role_required` **e** B-1) é pedida depois, e a regra de papel reintroduz a fragilidade do nome do grupo | baixa | médio | registrar que a barreira de papel é **global** e inferida por nome (§2.4); B-1 sozinha já satisfaz CA-2 |
| **AU-R06** | Migration falha em bases com grupo homônimo em estado inesperado (ex.: `Administrador` sem o pai `commercial`) | baixa | baixo | M-B **não** inventa flags: sem o pai, não concede (decisão explícita no docblock, coberta por T-AU-08 na variante negativa) |

**[INFERÊNCIA]** AU-R01 é o risco operacional dominante, e ele é **assimétrico**: falhar a camada 3 produz um `403` visível e reclamável (detectado no dia 1); esquecer a camada 2 só aparece quando uma empresa **nova** é criada semanas depois. Por isso a verificação de §5.3 precisa ser executada **e anexada** ao relatório da fase, e não apenas “conferida”.

### 8.2 Observações (fatos do código que não pertencem a esta pendência)

| ID | Observação | Onde | Por que fica fora |
| --- | --- | --- | --- |
| **AU-OB-01** | `guardAdministratorGroup()` não é chamado em `saveGroupPermissions` — via API é possível alterar as permissões do Administrador | `PermissionService.php:135-174` vs. `:355-364` | endurecer o guard é mudança de contrato do módulo de permissões, não de autorização comercial |
| **AU-OB-02** | Grupos duplicados por `duplicateGroup()` herdam `group_template_id` (`:97-99`), de modo que “template `admin`” sozinho **não** identifica o gestor | `PermissionService.php:97-99` | é a razão do predicado composto (§4.5); corrigir a duplicação é outro encargo |
| **AU-OB-03** | `saveGroupPermissions` materializa o estado efetivo: salvar a matriz de um grupo **sem** marcar `cost_rules` cria a negação explícita (e a herança deixa de importar para aquele grupo) | `PermissionService.php:164-167` | comportamento pré-existente; sob B-1 ele passa a ser o caminho **normal** de conceder `cost_rules`, o que é o desejado |
| **AU-OB-04** | `modules.role_required` é global (sem `company_id`) e o papel do usuário é inferido do nome do grupo | `UserController.php:209-215` | é a razão de descartar a alternativa D (§3.3) |

**[FATO]** AU-OB-03 tem uma consequência prática que deve chegar ao manual de operação: sob B-1, conceder `cost_rules` a um grupo **não** se faz “marcando o pai `commercial`”, e sim **marcando a caixa de `commercial.cost_rules`** em Perfis. Marcar só o pai mantém o `403`.

---

## 9. Decisões pendentes do Gerente

| ID | Decisão | Opções | Recomendação | Bloqueia |
| --- | --- | --- | --- | --- |
| **P-01** | Aceitar a recomendação **B-1** (herança bloqueada **apenas** para `commercial.cost_rules`) ou escolher A/A-prov/C/D | §3.1 | **B-1** | F3 e F4 |
| **P-02** | Autorizar a alteração em `PermissionService.php` **dentro do B1** (é produto, não seeder) | (a) sim, ainda no B1; (b) não — entregar F3 com A-prov e reabrir depois | **(a)** — adiar significa entregar a F3 com o furo de §2.7 declarado | início da F3 |
| **P-03** | Autorizar a **M-B** (concessão ao gestor por migration) | (a) sim, com o predicado de §4.5; (b) não — exigir ato administrativo em Perfis | **(a)** — sem ela CA-3 fica impossível na UI (o perfil Administrador é bloqueado) | início da F3 |
| **P-04** | Confirmar que **registro de escopo por migration** não contraria R2 §9.6 (“navegação: sem migration”) | (a) sim, são coisas distintas; (b) atualizar R2 §9.6 com a distinção | **(b)** — registrar a distinção no próprio ARQ-02 | deploy |
| **P-05** | Manter `commercial.configurations` **herdável** (CA-1) ou torná-lo explícito também | (a) herdável, como D-B1-07 descreve; (b) explícito, obrigando concessão em todas as empresas | **(a)** | F3 |
| **P-06** | Definir se o gestor pode **revogar** `cost_rules` de si mesmo (o que hoje não é bloqueado pela UI) | (a) sim, é escolha da empresa; (b) bloquear a própria revogação | **(a)**, com AU-OB-01 tratado à parte | nenhuma fase |
| **P-07** | Confirmar o conjunto de nomes protegidos do gestor (`Admin`, `Administrador`) e se admite nomes localizados | §4.5 | `{Admin, Administrador}` — o mesmo par que `guardAdministratorGroup` já aceita | M-B |

**[INFERÊNCIA]** Só **P-01/P-02/P-03** são bloqueantes de fase: P-04 é documental (pode ser feita junto), P-05 é confirmação de contrato, P-06 é política e P-07 é parametrização. Se o Gerente escolher A-prov (sem tocar `PermissionService`), P-02/P-03 caem e ficam apenas M-A e o seeder — com o furo de §2.7 registrado e aceito por escrito.

---

## 10. Limites desta análise

| O que **não** foi feito | Motivo |
| --- | --- |
| Nenhum arquivo de produto alterado | o encargo é análise; `PermissionService` aparece como **proposta** (§4.1), não como mudança |
| Nenhuma migration criada ou executada | §4.3 traz **esboço** para revisão, não código de entrega |
| Nenhum seeder, teste ou configuração tocado | idem |
| Nenhum comando de escrita no Git | §11 confirma por `git status --porcelain` |
| Nenhuma consulta de escrita no banco | as consultas de §5.3 são todas `SELECT` |
| Nenhuma suíte executada | não havia código novo a validar; a base de referência é a do `GRAF-COM-B0` |
| Nenhuma medição nova em navegador | a discriminação A × B é por teste (§7), não por ambiente (§2.6) |

**[FATO]** A análise foi feita por leitura do código e dos relatórios anteriores; toda afirmação marcada **[FATO]** rastreia para `arquivo:linha` ou `documento:linha`.

---

## 11. Estado do repositório — confirmação de somente leitura

**[FATO]** `git status --porcelain` no fim da rodada:

| Situação | Contagem | Conteúdo |
| --- | --- | --- |
| `M` (modificados) | **14** | todos **pré-existentes**, herdados de entregas não commitadas: `AGENTS.md` (4-nov 10:02), `AuditLogService.php` (3-nov 12:44 — entrega **B0**), 11 arquivos de `frontend/` (26–27 out) e `frontend/package.json` (27 out) |
| `??` (não rastreados) | **176** | relatórios de fases anteriores + **este** documento (4-nov, desta rodada) |
| Criados nesta rodada | **1** | `docs/reports/GRAF-COM-B1-F2-07-autorizacao-comercial.md` |
| Alterados nesta rodada | **0** | — |
| Removidos nesta rodada | **0** | — |

**[INFERÊNCIA]** A prova é temporal e estrutural: nenhum arquivo de `backend/app`, `backend/database`, `backend/tests`, `frontend/` ou `infrastructure/` tem mtime de 4-nov na faixa desta rodada — o único arquivo de 4-nov é o `AGENTS.md`, às 10:02, anterior ao início deste trabalho. Nenhum `git add`, `commit`, `push`, `stash` ou `checkout` foi executado.

---

## 12. Referências

| Documento | Uso |
| --- | --- |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` (R2) | contrato de origem — **D-B1-07** (`:1162`), §5.2 (`:1148-1160`), §5.5 (`:1116`), §9.6 (`:1668-1675`), §19 (`:2217`) |
| `docs/reports/GRAF-COM-B1-F2-06-seeder-permissoes.md` | origem da pendência — R-01 (`:514`), R-03 (§4.2, `:516`), T-PM-08 (`:538-544`), §11.2 (`:621`), medição (`:256-258`) |
| `docs/reports/GRAF-COM-B0-relatorio.md` | base de testes oficial (§7.3) e harness de isolamento (`VerifiesCompanyIsolation`) usado em T-AU-10 |
| `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` (R1) | categorias de autonomia A/B/C e fronteira humano × agente (§4.7, §6.3) |
| `backend/app/Modules/Permissions/Services/PermissionService.php` | `hasPermission` (`:245-274`), `saveGroupPermissions` (`:135-174`), `cloneActiveTemplatesToCompany` (`:276-313`), `guardAdministratorGroup` (`:355-364`), `duplicateGroup` (`:97-99`) |
| `backend/database/seeders/CoreModuleSeeder.php` | bloco `commercial` (`:182-186`), gravação (`:240-254`) |
| `backend/database/seeders/GroupTemplateSeeder.php` | expansão de `'all'` (`:39-69`) |
| `backend/database/migrations-core/2026_10_21_100600_provision_technical_sheets_navigation.php` | precedente de migration de provisionamento (`:47-57`, `:121-134`) |
| `backend/database/migrations-core/2026_04_22_160005_create_group_module_permissions_table.php` | unique `(group_id, module_id)` (`:24-25`) |
| `backend/database/migrations-core/2026_05_06_140100_create_group_templates_tables.php` | unique + timestamps (`:28-29`) |
| `backend/tests/Feature/PermissionsModuleTest.php` | herança (`:143-238`) |
| `backend/tests/Unit/CoreContractStructureTest.php` | contrato textual do middleware (`:154-195`) |
| `backend/tests/Feature/CoreSaasBootstrapTest.php` | menu sem slugs do Cpainel (`:208-217`) |
| `backend/tests/Feature/BusinessDomainLegacyRemovalTest.php` | catálogo de 22 slugs (`:59-84`, `:138-142`) |

---

## 13. Veredito

🟨 **APTO PARA DECISÃO DO GERENTE — nenhuma alteração executada.**

| Pergunta da pendência **F2-D05-P02** | Resposta desta análise |
| --- | --- |
| A herança do agrupador pode ser restringida? | **Sim**, com um único ponto de mudança (`PermissionService::hasPermission`, ~12 linhas), sem tocar middleware, matriz, menu ou frontend (§4.1) |
| `commercial.cost_rules` deve ser restringível ao gestor? | **Sim** — hoje a herança o concede **no cenário nominal** de vendedor (§2.7), o que contraria **D-B1-07** |
| Como tratar empresas e grupos **existentes**? | Três camadas idempotentes: M-A (registro) + M-B camada 2 (template) + M-B camada 3 (concessão ao gestor com predicado `template admin` **e** nome protegido) — §4.3/§4.5/§4.6 |
| Como provisionar em **produção**? | `php artisan migrate` sobre `migrations-core`; `db:seed` é no-op e `gpros:provision-core` é dev-only (§5.1) |
| Há regressão nos contratos do núcleo? | **Não** — verificado teste a teste (§6.2); a única quebra é **prevista**: `CORE_MODULE_SLUGS` 22 → 24 e T-PM-08 dividido em 08a/08b (§7.2) |

**Próximo passo:** decisão do Gerente sobre **P-01/P-02/P-03** (§9). Com **B-1** aprovada, a F3 passa a ter escopo: 2 migrations + 2 tuplas no `CoreModuleSeeder` + `NON_INHERITABLE_SLUGS`/condição em `PermissionService` + 2 arquivos de teste novos + atualização de `CORE_MODULE_SLUGS`, e o aceite da F3 fica **condicionado** às evidências de §5.3.

**Nada foi criado, alterado, executado ou commitado** além deste documento.

---

*Documento gerado em 4 de novembro de 2026. Análise somente leitura sobre `GRAF-COM-B1-ARQ-02` (R2) e `GRAF-COM-B1-F2-06`.*
