# GRAF-PROC-01 — Levantamento do primeiro processo operacional

| Campo | Valor |
|---|---|
| Identificador | GRAF-PROC-01 |
| Produto / repositório | GPROS Gráfica — `<repo>` |
| Origem | Engenharia GPROS |
| Referências declaradas | GRAF-UX-02 e GRAF-UI-01 a GRAF-UI-02.3.1 |
| Data | 20/10/2026 |
| Natureza | **Levantamento documental** — nenhuma implementação |
| Status | Levantamento entregue; **aguardando decisão do Gerente** |
| Branch / HEAD observados | `main` @ `49f17ee` (somente leitura; nenhum `git add/commit/push`) |

**O que este documento NÃO fez:** não criou código funcional, migration, model, controller, rota, tela, seeder ou permissão; não alterou banco, Docker ou `.env`; não executou testes ou builds; não restaurou módulo do legado; não iniciou GRAF-PROC-02.

---

## 0. Controle do documento — CodeGraph (regra obrigatória do projeto)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **Indisponível** no conjunto de ferramentas desta sessão — contingência aplicada conforme `AGENTS.md` |
| Ferramenta aplicada | `codegraph explore 'processo operacional implantacao proposta comercial producao Meu Trabalho'` (CLI), **antes** de qualquer leitura direta |
| Resultado | **22 símbolos em 5 arquivos**; a ferramenta devolveu o fonte corrente do disco (*"verbatim, current on-disk source… NOT a summary, outline, or stale cache"*), o que confirma índice **atualizado** — `codegraph sync` não foi necessário |
| Blast radius retornado | `CONTEXTUAL_ORIGIN_MEU_TRABALHO`, `DEFAULT_AUTHENTICATED_ROUTE`, `ContextualBreadcrumbBar`, `resolveContextualOrigin` — todos de navegação/UI, nenhum de domínio operacional |
| Leitura complementar | Somente onde o índice não alcança: documentação (`docs/**`), migrations e `CoreModuleSeeder` |

**Ferramentas do CodeGraph utilizadas:** `codegraph explore` (via CLI, em contingência ao MCP).

---

## 1. Resumo executivo

| # | Conclusão | Base |
|---|---|---|
| 1 | O produto, neste HEAD, é **exclusivamente núcleo SaaS estrutural**. Não existe nenhum domínio de negócio implementado: nem Comercial, nem Contratos, nem Operacional/Implantação, nem Financeiro | §3.1 a §3.3 |
| 2 | Foram identificados **10 processos** na documentação; **8 deles são herança (Facilities/projeto-base)** e **apenas 2 são específicos da Gráfica** | §4 |
| 3 | **Apenas 1 processo** possui especificação consolidada, com decisões de negócio encerradas e modelagem física oficial: **Operacional > Implantação** (`T2.1` + `T3.1`) | §5 e §6 |
| 4 | **Processo inicial recomendado: P-04 — Operacional > Implantação** | §6 |
| 5 | Foram encontradas **3 divergências estruturais** entre a especificação física aprovada (`T3`) e o estado atual do repositório, todas verificáveis no código. Elas **não invalidam o processo**, mas obrigam uma adaptação de escopo antes da primeira migration | §6.3 |
| 6 | Existem **11 decisões/pendências** que dependem do Gerente; **4 bloqueiam o início** (D-01 a D-04) e 1 é pré-requisito da etapa de API (D-05) | §9 |
| 7 | A arquitetura não linear (ramificações, paralelismo, bloqueio, retorno) é representável no processo recomendado, **com uma exceção relevante**: dependência automática entre atividades está **explicitamente fora da V1** | §7.4 e §9 (D-02) |

---

## 2. Método e classificação

### 2.1 Ordem de consulta

1. **CodeGraph** (obrigatório, primeiro).
2. Documentos funcionais e de arquitetura do repositório (`docs/**`), priorizando: `PRODUCT_BRIEF`, `DOMAIN_MODEL`, `ARCHITECTURE_GUIDE`, `EXECUTION_ROADMAP`, relatórios `T2.1`, `T3`, `GRAF-AUD-01`, `GRAF-AUD-02`, `M4.1`, `GRAF-SAN-EXEC-01`, `GRAF-UI-02.1` a `GRAF-UI-02.3.1`.
3. Verificação do **estado real** do código e do schema (somente leitura) para não tratar documento como fato consumado.
4. Nenhuma execução de teste, build, migration ou container — desnecessária para levantamento documental.

### 2.2 Classes usadas em todo o documento

| Classe | Definição |
|---|---|
| **CONFIRMADO** | Documentado **e** com fonte identificada (ou verificável no repositório) |
| **INFERIDO** | Interpretação técnica plausível, **não aprovada** |
| **NÃO DEFINIDO** | Informação ausente que depende de decisão do Gerente |

### 2.3 Regra de prova aplicada

Adotada a mesma regra da revisão `GRAF-AUD-02-R1` (§9.6): **código herdado, teste de código herdado, relatório de desacoplamento ou docstring não constituem aprovação de desenvolvimento**. Só conta como aprovado o que tem SPEC/report de entrega da Gráfica ou decisão explícita do Gerente registrada.

### 2.4 Limites do levantamento

| Limite | Efeito |
|---|---|
| **`GRAF-UX-02` não existe como arquivo no repositório** (citado apenas em `GRAF-UI-02.1.1`, linha 6) | Os princípios de UX são considerados aprovados por referência, mas **não puderam ser lidos**; qualquer afirmação sobre eles aqui é indireta |
| Especificações `GRAF-UI-01` / `GRAF-UI-02` / `02.3` **não versionadas**; existem apenas os **relatórios de entrega** `02.1`, `02.1.1`, `02.2`, `02.3`, `02.3.1` | O que se afirma sobre Meu Trabalho vem dos relatórios e do código atual |
| `docs/migrations` (87 migrations) é diretório **congelado** e não é o caminho operacional | Não foi usado como fonte de regra |
| Não houve entrevista com usuário nem validação de campo | Nenhuma afirmação de pesquisa, métrica ou teste de usuário é feita |

---

## 3. Estado atual verificado (baseline de leitura)

> Esta seção é **CONFIRMADA** — medida no repositório, não em documentação.

### 3.1 Backend

| Item | Estado medido |
|---|---|
| Módulos em `backend/app/Modules` | **5**: `Auth`, `Company`, `Cpanel`, `Diagnostic`, `Permissions` |
| Rotas declaradas em `backend/routes/api.php` | 3 estruturais: `GET /v1/health`, `GET /v1/diagnostic` (gate `admin`), `GET /v1/me/modules`; as demais vêm da descoberta `glob(app_path('Modules/*/Routes/api.php'))` (`GRAF-AUD-02` §4.4) |
| Domínios de negócio | **Nenhum.** `Clients`, `Settings`, `Demands`, `Contracts` foram **removidos fisicamente** (`GRAF-SAN-EXEC-01` §3.1) |
| Seeders | 6 preservados: `CoreAvailableServicesSeeder`, `CoreModuleSeeder`, `CoreProvisionSeeder`, `DatabaseSeeder` (no-op), `GroupTemplateSeeder`, `PlanSeeder` |
| Árvore de módulos seedada | `dashboard`; `adm → users / settings`; `cpanel → manage-companies / global-settings` (`CoreModuleSeeder::MODULES`) |
| Funcionalidades seedadas | `users.cadastro`, `users.perfis`, `settings.empresa`, `settings.cnpjs` |

### 3.2 Banco (caminho operacional `migrations-core`)

| Item | Estado medido |
|---|---|
| Migrations no caminho operacional | **61** (+ `README.md`) |
| Tabelas de negócio existentes após `migrate` | **Nenhuma.** `sanitize_graphics_business_domains` (16/10/2026) faz `dropIfExists` de `client_proposal_items`, `client_proposals`, `client_occurrences`, `client_contacts`, `client_addresses`, `client_groups`, `client_segments`, `commercial_demands`, `services`, `roles`, `clients` |
| Contratos | `remove_contracts_legacy_domain` (14/10/2026) faz `dropIfExists` de `contract_services` e `contracts` |
| `work_sites` | **Nunca existiu neste produto.** Não há migration que crie essa tabela; aparece apenas em comentário de `create_contracts_table` e em `README.md` |
| Tabelas estruturais preservadas | `companies`, `users`, `user_company_access`, `groups`, `group_templates`, `group_module_permissions`, `group_template_permissions`, `modules`, `plans`, `available_services`, `company_module_settings`, `company_documents`, `audit_log`, tokens/cache/sessões/jobs |

### 3.3 Frontend

| Item | Estado medido |
|---|---|
| Páginas (`app/**/page.tsx`) | **24** |
| Páginas de negócio | **Nenhuma.** Sobram: autenticação (3), Meu Trabalho (1), Dashboard legado (1), administração SaaS (usuários, perfis, configurações, CNPJ), Cpainel (7) e 2 stubs (`adm/controle`, `adm/controle/modulos`) |
| `Meu Trabalho` (`/meu-trabalho`) | 4 seções: **Pendências** (100%), **Minhas atividades** / **Processos em acompanhamento** (2 colunas), **Acessos rápidos**. As três primeiras são **estados vazios estáticos** — nenhuma é alimentada por API (`GRAF-UI-02.1.1` §3 e §5.1) |
| Navegação contextual | Só `/usuarios` e `/configuracoes` aceitam `?from=%2Fmeu-trabalho` (`frontend/lib/contextualNavigation.ts:25`) |
| Super Agente | Gatilho contextual presente em Meu Trabalho; painel sem escopo operacional definido (`GRAF-UI-02.3` / `02.3.1`) |

### 3.4 Consequência para este levantamento

Qualquer processo escolhido será **greenfield**: não há tabela, rota, tela ou permissão de negócio reaproveitável. Isso **elimina** a hipótese de "evoluir o que existe" e obriga a escolher o processo cuja **documentação** esteja mais pronta — não o que tem código mais pronto, porque não há código.

---

## 4. Processos identificados na documentação

Foram identificados **10 processos**. Nenhum está implementado. A coluna **Origem** distingue o que nasceu para a Gráfica do que foi herdado do projeto-base (Facilities/CRM).

| ID | Processo | Origem | Documento-fonte | Situação |
|---|---|---|---|---|
| **P-01** | Demanda comercial / levantamento de necessidade | Gráfica | SPEC M4.1 + relatório M4.1 | Especificado, implementado e **removido** (`GRAF-SAN-EXEC-01`) |
| **P-02** | Proposta comercial / orçamento | Herança | `GRAF-AUD-02` §C2, `GRAF-COR-R2-C` | Só análise de legado; **sem** SPEC da Gráfica |
| **P-03** | Contrato / aditivo | Herança | `GRAF-COR-R2-C`, `GRAF-COR-R3` | Explicitamente **descartado** (`m2_5_desacoplamento_comercial`) |
| **P-04** | **Operacional > Implantação** | Gráfica | `T2.1` + `T3.1` | **Especificação física oficial**, decisões encerradas, **não implementado** |
| **P-05** | Mesa operacional do ponto / ocorrências | Herança | `GRAF-AUD-02` §C3 | Só inventário de legado |
| **P-06** | Supervisor mínimo / cobertura de posto | Herança | `DEMO_SUPERVISOR_FLOW`, `GRAF-AUD-02` §C4 | Roteiro de demo; **sem** SPEC |
| **P-07** | Wizard de primeiro acesso (5 de 7 etapas) | Herança | `ImplantationController`, `WizardService`, `EnsureWizardComplete` | Código existe (tabela `implantations` do wizard — domínio **isolado**) |
| **P-08** | Fechamento operacional / folha | Herança | `GRAF-AUD-02` §C5 | Fora de escopo declarado |
| **P-09** | Kanban de oportunidades | Herança | `GRAF-AUD-01` §7 | Stub de tela vazia; **cancelado** |
| **P-10** | Financeiro | Herança | `PRODUCT_BRIEF` (fora de escopo) | Fora de escopo |

### 4.1 P-01 — Demanda comercial (levantamento de necessidade)

**Classificação geral: CONFIRMADO** no que está documentado — porém o artefato foi **removido do código**.

| Aspecto | Conteúdo | Classe |
|---|---|---|
| **Evento que inicia** | Registro **manual** de uma demanda por usuário com permissão `demands.levantamento.create`, a partir de uma necessidade do cliente | CONFIRMADO |
| **Resultado esperado** | Demanda com situação `levantamento_concluido` (`concluded_at` preenchido), pronta para virar orçamento | CONFIRMADO |
| **O que acontece depois** | O consumo da demanda pelo orçamento **não foi especificado** | NÃO DEFINIDO |
| **Participantes** | Perfil com `demands.levantamento.{view,create,update}`. Papéis de negócio (vendedor, orçamentista, aprovador) **não** foram definidos | CONFIRMADO / NÃO DEFINIDO |
| **Atividades e decisões** | (1) escolher `type` = `padronizado` **ou** `projeto_especial`; (2) preencher campos comuns; (3) preencher o bloco de campos do tipo escolhido; (4) salvar progressivamente; (5) concluir o levantamento | CONFIRMADO |
| **Dependências / paralelismo** | Depende de **cliente existente** (`client_id` FK → `clients`) e de **empresa** (`company_id`). **Sem paralelismo**: um registro linear por demanda | CONFIRMADO |
| **Revisões / retrabalho** | Apenas edição por `PUT`. **Não há revisão formal, aprovação, devolução ou versionamento** | CONFIRMADO (ausência) |
| **Acompanhamento** | `status` (`em_levantamento` / `levantamento_concluido`), `responsible_user_id`, `desired_deadline`, grid com filtros + busca + paginação + `AuditFooter`, rota `comercial/demandas`, gate de módulo `comercial.demanda` | CONFIRMADO |
| **Relação com Meu Trabalho** | Potencial para "Minhas atividades" (responsável + prazo), mas **nunca foi integrado**: Meu Trabalho é posterior à remoção | INFERIDO |
| **Problema estrutural** | Depende de `clients`, tabela **removida do produto** (§3.2). Reimplementar P-01 exige reimplementar Clientes antes | CONFIRMADO |


### 4.2 P-02 — Proposta comercial / orçamento

**Classificação geral: NÃO DEFINIDO para a Gráfica.**

| Aspecto | Conteúdo | Classe |
|---|---|---|
| **Evento que inicia** | Criação de proposta para um cliente | INFERIDO |
| **Resultado esperado** | Proposta `type = 1` enviada/aceita | INFERIDO |
| **Participantes** | Vendedor / orçamentista / aprovador — **nenhum perfil definido para a Gráfica** | NÃO DEFINIDO |
| **Atividades e decisões** | No legado: cliente → contatos → serviços → proposta; construtor de cartões de serviço (`ServiceCardBuilder`) | CONFIRMADO (legado) — **não aprovado** |
| **Dependências / paralelismo** | Depende de Clientes, Serviços e tabela de preços. Nenhuma dessas entidades existe hoje | CONFIRMADO |
| **Revisões / retrabalho** | Status de proposta existe no legado; fluxo de aprovação **não** formalizado | NÃO DEFINIDO |
| **Acompanhamento** | Desconhecido para a Gráfica | NÃO DEFINIDO |
| **Relação com Meu Trabalho** | Não definida | NÃO DEFINIDO |
| **Observação decisiva** | `AGENTS.md` e `GRAF-UI-02.1` §1.2 tratam o **construtor de proposta como fluxo especial**, com exceção explícita aos padrões de grid e de abas. Isso indica **complexidade reconhecida e não resolvida**, não prontidão | CONFIRMADO |

### 4.3 P-03 — Contrato / aditivo

**Classificação geral: NÃO DEFINIDO — e explicitamente descartado como entidade.**

| Aspecto | Conteúdo | Classe |
|---|---|---|
| **Evento que inicia** | Fechamento comercial gerando contrato | CONFIRMADO (legado) |
| **Resultado esperado** | Contrato ativo com serviços vinculados | CONFIRMADO (legado) |
| **Participantes** | Comercial / jurídico / administrador | NÃO DEFINIDO |
| **Atividades e decisões** | Dois caminhos concorrentes no legado: `contracts` (tabela própria, 11 migrations) e `client_proposals.type = 2` | CONFIRMADO |
| **Dependências / paralelismo** | Clientes, serviços, vigência, reajuste | CONFIRMADO (legado) |
| **Revisões / retrabalho** | `validateContractClosing()` exigia proposta `type = 2` ativa — regra hoje **inalcançável** e sem caminho de escrita | CONFIRMADO |
| **Acompanhamento** | Removido integralmente em 14/10/2026 | CONFIRMADO |
| **Relação com Meu Trabalho** | Não definida | NÃO DEFINIDO |
| **Veredito** | `m2_5_desacoplamento_comercial` decide **desacoplar o comercial do operacional**; `contracts` foi eliminado do produto. Escolher P-03 significaria **reverter decisão já tomada** | CONFIRMADO |

### 4.4 P-04 — Operacional > Implantação

**Classificação geral: CONFIRMADO.** É o único processo com especificação física oficial e **zero decisões abertas** (`T3` §0, §W.1, §W.2).

| Aspecto | Conteúdo | Classe |
|---|---|---|
| **Evento que inicia** | **Criação manual** de uma implantação vinculada a contrato/cliente/posto. O **gatilho automático é explicitamente fora de escopo** (`T2.1` §1.2) | CONFIRMADO |
| **Resultado esperado** | Implantação `concluida`, com todas as áreas e tarefas aplicáveis concluídas ou canceladas | CONFIRMADO |
| **Participantes** | Responsável da **implantação**, responsável de **área** e responsável de **tarefa** — três níveis, todos com `responsible_user_id` validado no Service. Perfis/permissões ficam para tarefa futura (`T2.1` §3) | CONFIRMADO / NÃO DEFINIDO (permissões) |
| **Atividades e decisões** | Estrutura em 3 níveis: implantação (raiz) → áreas → tarefas; sequência de estados; bloqueio/desbloqueio; cancelamento de área/tarefa; conclusão com pré-condições; reabertura | CONFIRMADO |
| **Dependências / paralelismo** | **Paralelismo real**: áreas e tarefas coexistem e avançam independentemente. **Dependência automática entre atividades está FORA da V1** (`T2.1` §10.2) — o bloqueio é manual | CONFIRMADO (paralelismo) / NÃO DEFINIDO (dependências) |
| **Revisões / retrabalho** | Reabertura de implantação `concluida → em_andamento` e de tarefa `concluida → em_andamento`, com registro em histórico; conclusão **não** é automática por 100% | CONFIRMADO |
| **Acompanhamento** | Progresso **calculado** (sem coluna), atraso **calculado** (sem coluna e sem status), histórico append-only, visão "Minhas" por responsabilidade atual (D9), timeline | CONFIRMADO |
| **Relação com Meu Trabalho** | **Direta, porém parcialmente definida**: D9 (visão "Minhas") e `T2.1` §18 (visões aprovadas "Em andamento / Minhas / Atrasadas / Concluídas / Todas") fornecem a base conceitual. O **mapeamento para as 3 seções de Meu Trabalho não foi especificado** | CONFIRMADO (base) / NÃO DEFINIDO (mapeamento) |

### 4.5 P-05 — Mesa operacional do ponto / ocorrências

| Aspecto | Conteúdo | Classe |
|---|---|---|
| **Evento que inicia** | Abertura de ocorrência em um posto | CONFIRMADO (legado) |
| **Resultado esperado** | Ocorrência resolvida | INFERIDO |
| **Participantes** | Supervisor, fiscal, atendente | NÃO DEFINIDO |
| **Atividades** | Registro e tratamento de ocorrências | CONFIRMADO (legado) |
| **Dependências / paralelismo** | Depende de Postos e de Pessoas — ambos inexistentes | CONFIRMADO |
| **Revisões** | Não documentadas | NÃO DEFINIDO |
| **Acompanhamento** | Não documentado para a Gráfica | NÃO DEFINIDO |
| **Veredito** | `client_occurrences` foi **removida** na sanitização. Sem SPEC, sem modelagem e sem entidade de cliente. Inviável como primeiro processo | CONFIRMADO |


### 4.6 P-06 — Supervisor mínimo / cobertura de posto

| Aspecto | Conteúdo | Classe |
|---|---|---|
| **Evento que inicia** | Posto descoberto (ausência de supervisor) | CONFIRMADO (`DEMO_SUPERVISOR_FLOW`) |
| **Resultado esperado** | Cobertura normalizada | INFERIDO |
| **Participantes** | Supervisor, inspetor, RH | NÃO DEFINIDO |
| **Atividades** | Alocação de cobertura, troca de turno | INFERIDO |
| **Dependências / paralelismo** | Postos + Pessoas + Escalas — **nenhuma existe** | CONFIRMADO |
| **Revisões** | Não documentadas | NÃO DEFINIDO |
| **Acompanhamento** | Roteiro de demo apenas; **sem** modelagem | NÃO DEFINIDO |
| **Veredito** | `DEMO_SUPERVISOR_FLOW` é **roteiro de apresentação**, não SPEC. Não há entidade, tabela nem regra aprovada | CONFIRMADO |

### 4.7 P-07 — Wizard de primeiro acesso

| Aspecto | Conteúdo | Classe |
|---|---|---|
| **Evento que inicia** | Primeiro login do usuário | CONFIRMADO (`EnsureWizardComplete`) |
| **Resultado esperado** | Wizard `completed` | CONFIRMADO |
| **Participantes** | Próprio usuário | CONFIRMADO |
| **Atividades** | 5 de 7 etapas obrigatórias; cada etapa grava progresso | CONFIRMADO |
| **Dependências / paralelismo** | **Sequencial** por desenho | CONFIRMADO |
| **Revisões** | Nenhuma | CONFIRMADO |
| **Acompanhamento** | Tabela `implantations` (domínio do wizard, **isolado** do domínio Operacional) | CONFIRMADO |
| **Veredito** | **Já está implementado.** Não é candidato a "primeiro processo a implementar"; é processo **de suporte** já existente. Reutilizar ou alterar a tabela `implantations` do wizard é **PROIBIDO** — `T2.1` §3, reforçado por `T3` §3 (domínio separado de `operational_implantations`) | CONFIRMADO |

### 4.8 P-08 — Fechamento operacional / folha

| Aspecto | Classe |
|---|---|
| **Documentação** | Apenas menção em `GRAF-AUD-02` §C5 como domínio do legado |
| **Entidades** | Inexistentes; removidas na sanitização |
| **Regras** | Nenhuma aprovada |
| **Veredito** | **NÃO DEFINIDO** — fora de escopo declarado do produto Gráfica |

### 4.9 P-09 — Kanban de oportunidades

| Aspecto | Classe |
|---|---|
| **Documentação** | `GRAF-AUD-01` §7 identifica tela stub vazia |
| **Estado** | Cancelado/descartado; nenhuma regra, nenhuma entidade |
| **Veredito** | **NÃO DEFINIDO** — não há processo a implementar |

### 4.10 P-10 — Financeiro

| Aspecto | Classe |
|---|---|
| **Documentação** | `PRODUCT_BRIEF` declara **fora de escopo** |
| **Veredito** | **NÃO DEFINIDO** — excluído por decisão de produto |

### 4.11 Quadro consolidado de prontidão documental

| ID | Entidade modelada | Regras aprovadas | Fluxo não linear documentado | Depende de entidade inexistente | Pronto para implementar? |
|---|---|---|---|---|---|
| P-01 | Sim (removida) | Sim (M4.1) | **Não** | **Sim** (`clients`) | **Não** (exige Clientes + autorização de retorno) |
| P-02 | Parcial (legado) | **Não** | Não | **Sim** (Clientes, Serviços, preços) | **Não** |
| P-03 | Removida por decisão | **Não** | Não | Sim | **Não** (decisão contrária vigente) |
| **P-04** | **Sim — `T3` oficial** | **Sim — D1–D9** | **Sim** | **Sim** (`clients`, `work_sites`, `contracts`) → ver §6.3 | **Sim, com adaptação de contexto** |
| P-05 | Removida | **Não** | Não | Sim | **Não** |
| P-06 | **Não** | **Não** | Não | Sim | **Não** |
| P-07 | Sim (implementada) | Sim | Não | Não | Já implementado |
| P-08 | **Não** | **Não** | Não | Sim | **Não** |
| P-09 | **Não** | **Não** | Não | Não | **Não** |
| P-10 | **Não** | **Não** | Não | Sim | **Não** (fora de escopo) |

---

## 5. Comparação objetiva dos processos viáveis

### 5.1 Critérios e pesos

| # | Critério | Peso | Como foi pontuado (0–3) |
|---|---|---|---|
| C1 | Relevância operacional para a Gráfica | 3 | 3 = núcleo do negócio; 0 = periférico/fora de escopo |
| C2 | Dependências de entidades inexistentes | 3 | 3 = nenhuma ou totalmente adaptável; 0 = exige 2+ domínios novos antes |
| C3 | Regras de negócio disponíveis e **aprovadas** | 3 | 3 = SPEC física oficial, decisões encerradas; 0 = nenhuma regra |
| C4 | Viabilidade de implementação incremental | 2 | 3 = entregável em etapas independentes; 0 = monolítico |
| C5 | Capacidade de validar a arquitetura não linear | 2 | 3 = paralelismo, bloqueio, retorno e histórico previstos; 0 = fluxo linear |

Pontuação máxima: **39**.

### 5.2 Matriz

| ID | Processo | C1 (×3) | C2 (×3) | C3 (×3) | C4 (×2) | C5 (×2) | **Total** |
|---|---|---|---|---|---|---|---|
| **P-04** | **Operacional > Implantação** | 3 → **9** | 2 → **6** | 3 → **9** | 3 → **6** | 3 → **6** | **36 / 39** |
| P-01 | Demanda comercial | 2 → 6 | 1 → 3 | 2 → 6 | 2 → 4 | 0 → 0 | 19 / 39 |
| P-02 | Proposta comercial | 3 → 9 | 0 → 0 | 1 → 3 | 1 → 2 | 1 → 2 | 16 / 39 |
| P-05 | Ocorrências / mesa do ponto | 2 → 6 | 0 → 0 | 0 → 0 | 0 → 0 | 1 → 2 | 8 / 39 |
| P-06 | Cobertura de posto | 2 → 6 | 0 → 0 | 0 → 0 | 0 → 0 | 1 → 2 | 8 / 39 |
| P-03 | Contrato / aditivo | 1 → 3 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 3 / 39 |
| P-07 a P-10 | Já implementado, cancelado ou fora de escopo | — | — | — | — | — | **não avaliados** |

### 5.3 Justificativa de cada nota decisiva

| Item | Justificativa |
|---|---|
| **P-04 · C3 = 3** | Único processo com **especificação física oficial** (`T3` §0: *"Papel atual do documento: ESPECIFICAÇÃO FÍSICA OFICIAL"*), D1–D9 encerradas (`T3` §W.1: *"Nenhuma decisão aberta do Gerente permanece neste documento"*) e `T3` §W.2: *"Nenhum bloqueio funcional conhecido… as migrações de §X podem ser redigidas sem nova descoberta estrutural"* |
| **P-04 · C5 = 3** | O modelo tem 3 níveis, estados independentes por nível, bloqueio/desbloqueio (D2), cancelamento (área/tarefa), reabertura (Q.1/Q.2), progresso e atraso calculados, histórico append-only e visão "Minhas" (D9). É o único que exercita a arquitetura não linear de ponta a ponta |
| **P-04 · C2 = 2 (não 3)** | As FKs de contexto apontam para `clients`, `work_sites` e `contracts`, que **não existem no produto atual** (§6.3). O modelo é adaptável porque o contexto é **referência, não gatilho** (`T2.1` §1.2), mas exige decisão |
| **P-04 · C4 = 3** | `T3` §X define **5 migrations independentes, nenhuma com backfill**, risco "muito baixo" a "baixo", e permite entregar em etapas (estrutura → API de leitura → escrita → Meu Trabalho) |
| **P-01 · C5 = 0** | Fluxo estritamente linear: `em_levantamento → levantamento_concluido`. **Sem** reabertura, aprovação, devolução, paralelismo ou bloqueio. Não exercita nada do que a arquitetura exige |
| **P-01 · C2 = 1** | Exige `clients` (removida) e `services` (removida) para o consumo posterior |
| **P-02 · C2 = 0** | Exige Clientes + Serviços + tabela de preços + perfis de aprovação. Três domínios completos antes da primeira linha de proposta |
| **P-03 · C3 = 0** | Não há SPEC da Gráfica; a decisão vigente é de **remoção** (`m2_5_desacoplamento_comercial`) |
| **P-05/P-06 · C3 = 0** | Somente inventário de legado e roteiro de demo. Nenhuma regra aprovada, nenhuma entidade modelada |

### 5.4 Nota sobre a ausência de "processo com menor esforço"

Pelo critério puro de esforço, P-01 seria menor **se** `clients` existisse — ela não existe. Medido no repositório, **P-01 e P-04 têm o mesmo pré-requisito bloqueante** (reconstruir a entidade de cliente/contexto), mas apenas P-04 tem modelagem, decisões e critérios de aceite prontos. Portanto **P-04 domina P-01** nos dois eixos (valor e prontidão documental).

---

## 6. Processo inicial recomendado

### 6.1 Recomendação

> **GRAF-PROC-01 = P-04 — Operacional > Implantação**, na forma definida por `T2.1` (conceitual) e `T3.1` (física), com **adaptação obrigatória do contexto de negócio** descrita em §6.3.

### 6.2 Por que este, e não outro

| Fundamento | Evidência |
|---|---|
| É o **único** processo com modelagem física oficial publicada | `T3` §0 — *"Papel atual do documento: ESPECIFICAÇÃO FÍSICA OFICIAL para as próximas tarefas de implementação"* |
| É o **único** com decisões de negócio **integralmente encerradas** | `T3` §W.1 — D1 a D9 resolvidas; §W.2 — *"Nenhum bloqueio funcional conhecido"* |
| É o processo que a **arquitetura** exige testar primeiro | `ARCHITECTURE_GUIDE` — processos não lineares, atividades paralelas, revisão/retorno, responsabilidade por perfil |
| É o processo que dá **sentido funcional ao Meu Trabalho** | `GRAF-UI-02.1.1` §3 e §5.1 (seções hoje vazias) + `T3` §H.5 (D9, visão "Minhas") + `T2.1` §18 (visões aprovadas, incluindo "Atrasadas") |
| É o único cuja **ausência de gatilho automático** já está decidida — não bloqueia a V1 | `T2.1` §1.2 — criação manual; gatilho automático fora de escopo |
| O pré-requisito bloqueante (`clients`/contexto) seria **o mesmo** de qualquer alternativa comercial | §5.4 |
| As alternativas comerciais exigiriam **reverter decisão tomada** (contratos) ou **reconstruir 3 domínios** (proposta) | `m2_5_desacoplamento_comercial`, §5.3 |

### 6.3 Divergências estruturais verificadas entre `T3` e o repositório atual

> **Todas CONFIRMADAS por leitura do código.** Não invalidam o processo, mas **invalidam parte de `T3` §X como está escrito** e exigem decisão antes da primeira migration.

| ID | Divergência | Evidência no repositório | Efeito |
|---|---|---|---|
| **DV-01** | A migration **nº 1** de `T3` §X (`UNIQUE(company_id, id)` em `contracts`) é **inexecutável**: a tabela `contracts` não existe | `2026_10_14_172439_remove_contracts_legacy_domain.php:73` → `Schema::dropIfExists('contracts')` | A **FK 4** (`contract_id`) não pode ser criada. `T3` §U.1–§U.4 perdem o objeto |
| **DV-02** | A **FK 2** (`(company_id, client_id) → clients(company_id, id)`) é **inexecutável**: `clients` foi removida | `2026_10_16_100000_sanitize_graphics_business_domains.php` (`dropIfExists('clients')`) | Contexto "cliente" sem alvo |
| **DV-03** | A **FK 3** (`(company_id, work_site_id) → work_sites(company_id, id)`) é **inexecutável**: `work_sites` **nunca existiu** neste produto | Nenhuma migration cria `work_sites`; o nome aparece só em comentários e no `README.md` | Contexto "posto" sem alvo. A afirmação de `T3` §E.2 ("verificado no banco real") refere-se ao **banco legado**, não ao schema atual |

**Ponto de atenção adicional:** as 18 FKs listadas em `T3` §Y pressupõem 5 tabelas de referência (`companies`, `users`, `clients`, `work_sites`, `contracts`). Dessas, **3 não existem**. Portanto o número "18 FKs" **não se sustenta** no estado atual.

**Agravação documentada:** a própria `T2.1` §6.1 já havia postergado a obrigatoriedade do vínculo com Posto — *"deverá ser definida antes da implementação física correspondente"*. A `T3` resolveu isso tornando `work_site_id` `NULL`, mas **sem** que a entidade `work_sites` exista no produto. Ou seja: a decisão de nulidade foi tomada corretamente e, ainda assim, a FK não tem destino.

### 6.4 Como a adaptação preserva a especificação

O próprio `T2.1` §1.2 e §6.2 estabelecem que o vínculo com cliente/contrato/posto é **referência de contexto**, não origem obrigatória nem dependência de status. Em `T3`, `client_id`, `work_site_id` e `contract_id` são **NULL** (§D, tabela campo-a-campo). Logo:

- **Opção recomendada (A):** criar `operational_implantations` **com as três colunas de contexto** (`client_id`, `work_site_id`, `contract_id`) como `BIGINT UNSIGNED NULL`, **sem FK**, e adicionar as FKs quando os domínios de contexto forem reconstruídos. Preserva o DDL, preserva a semântica, não cria dependência invertida. **Requer decisão do Gerente (D-01).**
- Opção B: remover as colunas de contexto da V1 → **não recomendada**, porque quebra a rastreabilidade conceitual de `T2.1` §6 e obrigaria migration de dados depois.
- Opção C: reconstruir `clients`/`work_sites`/`contracts` antes → **não recomendada**, porque antecipa 3 domínios e contraria `m2_5_desacoplamento_comercial`.

### 6.5 Escopo da V1 (proposto, derivado de `T3`)

**Dentro:**
- 4 tabelas: `operational_implantations`, `implantation_areas`, `implantation_tasks`, `implantation_history`
- `unique (company_id, id)` nas 3 tabelas funcionais
- estados e matrizes de transição (`T3` §M.2, §M.3)
- bloqueio/desbloqueio determinístico (D2)
- cancelamento de área e de tarefa (§P.2, §P.3)
- conclusão com pré-condições (§O.2) e reabertura (§Q)
- progresso e atraso **calculados** (D4, §N)
- histórico append-only com `event_type` aprovado (D3)
- visão "Minhas" (D9)
- módulo/permissão `operacional.implantacao` (a definir — ver D-05)

**Fora:**
- dependência automática entre atividades (`T2.1` §10.2) → **ver D-02**
- gatilho automático de criação (`T2.1` §1.2)
- templates / workflow configurável (`T3` §Y: 0 tabela de template)
- edição estrutural após início sem regra explícita (§M.6 existe, mas exige confirmação de escopo)
- Super Agente operacional
- integração com `audit_log` (`T3` §S: obrigação **futura**)

---

## 7. Fluxo funcional preliminar (somente o que a documentação sustenta)

> Este fluxo **não é uma proposta nova de desenho**. Cada seta tem origem em `T2.1` ou `T3.1`, citada na coluna "Fonte". Onde não há fonte, está marcado como **INFERIDO** ou **NÃO DEFINIDO**.

### 7.1 Visão em três níveis

```
IMPLANTAÇÃO  (raiz — operational_implantations)
  ├── ÁREA 1  (implantation_areas)   ├── TAREFA 1.1  (implantation_tasks)
  │                                  ├── TAREFA 1.2
  │                                  └── TAREFA 1.3
  ├── ÁREA 2
  └── ÁREA 3
```

- Estrutura em **3 níveis** — `T3` §C/§D (4 tabelas, sendo 1 de histórico).
- **Não existe** tabela de dependência entre tarefas — `T3` §Y ("0 tabela de dependência de tarefas").
- **Não existe** coluna de progresso, de atraso, de template ou de workflow — `T3` §Y.

### 7.2 Fluxo da implantação (raiz)

```
                    ┌──────────────────────────────────────────────┐
                    │ (1) CRIAÇÃO MANUAL                           │
                    │ planejada · responsável · data prevista      │
                    └───────────────────┬──────────────────────────┘
                                        │
                     ┌──────────────────▼───────────────────┐
                     │            PLANEJADA                 │
                     └───┬──────────────┬─────────────────┘
        iniciar (pré-cond.)│              │ cancelar
                           ▼              ▼
        ┌──────────────────────────────┐  ┌────────────┐
        │        EM_ANDAMENTO          │  │ CANCELADA  │◄── de planejada/
        │  áreas e tarefas em paralelo │  │  (final)   │    em_andamento/
        └──┬────────┬──────────┬───────┘  └────────────┘    pausada (P.1)
  pausar   │        │          │
           ▼        │          │ concluir (pré-condições O.2)
     ┌──────────┐   │          ▼
     │ PAUSADA  │───┘    ┌────────────┐
     └────┬─────┘ retomar │ CONCLUIDA  │
          │     em_andamento└─────┬─────┘
          └──────────────────►    │ reabrir (Q.1)
                                  └──────► EM_ANDAMENTO
```

| Transição | Condição / regra | Fonte | Classe |
|---|---|---|---|
| *(criação)* → `planejada` | Criação **manual**; status inicial `planejada` | `T2.1` §1.2, §6; `T3` §M.2 | CONFIRMADO |
| `planejada` → `em_andamento` | Exige responsável e datas obrigatórias da transição | `T3` §M.2, §O.2, §7 | CONFIRMADO |
| `em_andamento` → `pausada` | Permitido | `T3` §M.2 | CONFIRMADO |
| `pausada` → `em_andamento` | Permitido | `T3` §M.2 | CONFIRMADO |
| `*` → `cancelada` | De `planejada`, `em_andamento` ou `pausada`; **não** de `concluida` | `T3` §P.1 | CONFIRMADO |
| `em_andamento` → `concluida` | **Somente manual**, com **todas** as pré-condições de §O.2; **não** automática por 100% | `T3` §O.1, §O.2, §N.6 | CONFIRMADO |
| `concluida` → `em_andamento` | Reabertura explícita, registrada no histórico | `T3` §Q.1 | CONFIRMADO |


### 7.3 Fluxo da tarefa (o nível que gera trabalho real)

```
   ┌───────────┐  iniciar   ┌────────────────┐  concluir  ┌────────────┐
   │ PENDENTE  │───────────►│ EM_ANDAMENTO   │───────────►│ CONCLUIDA  │
   └─────┬─────┘            └───┬────────┬───┘            └─────┬──────┘
         │ bloquear             │        │ bloquear             │ reabrir (Q.2)
         ▼                      │        ▼                      │
   ┌───────────┐                │   ┌───────────┐               │
   │ BLOQUEADA │────────────────┘   │ BLOQUEADA │               │
   └───────────┘  desbloquear       └───────────┘               │
        (D2: sempre bloqueada → em_andamento)                   ▼
                                                        ┌────────────────┐
                                                        │ EM_ANDAMENTO   │
                                                        └────────────────┘

   CANCELADA  ◄── de pendente / em_andamento / bloqueada (P.3, final)
```

| Regra | Conteúdo | Fonte | Classe |
|---|---|---|---|
| Desbloqueio | `bloqueada → em_andamento`, **sempre**, sem consultar histórico; máquina **determinística** | D2 (`T3` §M.3, §M.4) | CONFIRMADO |
| Reabertura de tarefa | `concluida → em_andamento` | `T3` §Q.2 | CONFIRMADO |
| Cancelamento de tarefa | A partir de estados não concluídos; **final** | `T3` §P.3 | CONFIRMADO |
| Tarefa atrasada | `due_date < hoje` **E** `status IN ('pendente','em_andamento','bloqueada')` — **calculado, não persistido** | D4 (`T3` §M.7) | CONFIRMADO |
| Tarefa "aplicável" ao progresso | Definição explícita de §N.2 (exclui canceladas) | `T3` §N.2 | CONFIRMADO |

### 7.4 Onde o processo é comprovadamente NÃO linear

| Característica | Situação neste processo | Fonte |
|---|---|---|
| **Atividades paralelas** | **Sim.** Áreas e tarefas não têm ordem obrigatória entre si; várias tarefas podem estar `em_andamento` ao mesmo tempo | `T3` §C/§D; ausência de tabela de dependência (§Y) |
| **Ramificações** | **Sim.** Pausa, bloqueio, cancelamento de área, cancelamento de tarefa, cancelamento de implantação | `T3` §M.2, §M.3, §M.5, §P |
| **Retorno / revisão** | **Sim, em dois níveis.** Reabertura de implantação (Q.1) e de tarefa (Q.2), ambas registradas no histórico | `T3` §Q |
| **Dependência entre atividades** | **Não na V1.** Explicitamente fora do escopo da `T2.1` §10.2. O bloqueio existe, mas é **manual** — não há "tarefa X espera tarefa Y" | `T2.1` §10.2 + `T3` §Y |
| **Estado derivado da área** | **Sim.** O status da área é **derivado** das tarefas, não gravado | `T3` §M.5 |
| **Progresso** | **Calculado** por fórmula com denominador zero tratado; conclusão pode ocorrer com progresso < 100 % | `T3` §N.1–§N.6 |
| **Histórico** | Append-only, vocabulário fixo `implantation.*` / `area.*` / `task.*`, sem `ENUM` | D3 (`T3` §R.3, §R.4) |

### 7.5 O que o usuário vê (derivação para as telas)

| Tela / seção | Conteúdo derivado da documentação | Fonte | Classe |
|---|---|---|---|
| Listagem de implantações | Grid com status, responsável, progresso e atraso calculados; busca por **cliente, posto, contrato, responsável, status e período**; visões **Em andamento / Minhas / Atrasadas / Concluídas / Todas** | `T2.1` §18 + `T3` §H, §N, §M.7 + padrão `DataGrid` (`AGENTS.md`) | CONFIRMADO |
| Detalhe da implantação | Abas: **visão geral**, **áreas/tarefas**, **contexto do Posto**, **histórico** — navegação por `cpanel-tabs` | `T2.1` §18 + `AGENTS.md` (padrão obrigatório) | CONFIRMADO |
| "Minhas" | Implantação onde o usuário é responsável da implantação **ou** de área não cancelada **ou** de tarefa não cancelada de área não cancelada | D9 (`T3` §H.5) | CONFIRMADO |
| **Meu Trabalho → Pendências** | Tarefas atrasadas / bloqueadas / com prazo próximo, por responsabilidade | `GRAF-UI-02.1.1` §3, §5.1 + D4 + D9 | INFERIDO (contrato de dados do Meu Trabalho não especificado — D-07) |
| **Meu Trabalho → Minhas atividades** | Tarefas `pendente`/`em_andamento`/`bloqueada` do usuário | `GRAF-UI-02.1.1` §3, §5.1 + D9 | INFERIDO (D-07) |
| **Meu Trabalho → Processos em acompanhamento** | Implantações onde o usuário é responsável da raiz ou de área | `GRAF-UI-02.1.1` §3, §5.1 + D9 | INFERIDO (D-07) |
| **Super Agente** | Sem escopo operacional definido | `GRAF-UI-02.3` / `02.3.1` | NÃO DEFINIDO |

### 7.6 Sequência de um caso real (exemplo derivado, não prescrito)

1. Gestor cria a implantação com responsável e data prevista → `planejada`.
2. Cadastra as áreas — **quantidade e nomes não estão definidos em nenhum documento** (ver D-05).
3. Cadastra tarefas por área e atribui responsáveis.
4. Inicia a implantação → `em_andamento`.
5. Tarefas avançam **em paralelo**; uma tarefa sem insumo é **bloqueada** manualmente e depois **desbloqueada** (D2).
6. Uma área sem aplicabilidade é **cancelada** (§P.2) — deixa de contar no progresso (§N.2).
7. Uma tarefa concluída é **reaberta** porque o resultado não foi aceito (§Q.2) — o fato fica no histórico.
8. Gestor **conclui** a implantação verificando as pré-condições (§O.2), mesmo com progresso < 100 % (§N.6).
9. Posteriormente o cliente pede ajuste → implantação é **reaberta** (§Q.1).

> **Nota:** o passo 2 é ilustrativo. **Nenhum documento do repositório define as áreas-padrão de uma implantação gráfica** — lacuna explícita (D-05).

---

## 8. Regras confirmadas (extraídas exclusivamente da documentação existente)

> Nenhuma regra abaixo foi criada neste levantamento. Todas têm documento e seção de origem. Onde a documentação é ambígua, a linha está marcada.

### 8.1 Escopo e limites do processo

| # | Regra | Fonte |
|---|---|---|
| R-01 | O vínculo da implantação com cliente/contrato/posto é **contexto de referência**; não dispara nem depende de status desses objetos | `T2.1` §1.2, §6.1, §6.2 |
| R-02 | **Não há gatilho automático**: a implantação é criada manualmente; gatilho/origem é "responsabilidade de integração futura" | `T2.1` §1.2, §3 |
| R-03 | Perfis e permissões **não** fazem parte deste domínio ("tarefa de permissões") | `T2.1` §3 |
| R-04 | **Não** há template, workflow configurável ou catálogo de áreas/tarefas; `workflow_templates`/`template_areas`/`template_tasks` são proibidos de modelar | `T2.1` §3 + `T3` §Y |
| R-05 | **Não** há dependência entre tarefas: *"O status `bloqueada` na V1 é bloqueio operacional informado pelo usuário, não dependência automatizada"* | `T2.1` §10.2 + `T3` §Y |
| R-05b | Reutilizar ou alterar a tabela `implantations` do **Wizard de primeiro acesso** é **PROIBIDO** (domínio separado) | `T2.1` §3 + `T3` §3 |

### 8.2 Estados e transições

| # | Regra | Fonte |
|---|---|---|
| R-06 | Status em `VARCHAR`, **sem `ENUM`** e **sem `CHECK`**; transições validadas no Service | D3, D7 (`T3` §M.1, §I.3) |
| R-07 | Matriz de transição da implantação é **fechada** (somente pares listados) | `T3` §M.2 |
| R-08 | Matriz de transição da tarefa é **fechada** | `T3` §M.3 |
| R-09 | Desbloqueio é `bloqueada → em_andamento`, sempre, sem consultar histórico | D2 (`T3` §M.4) |
| R-10 | Status da **área é derivado** (não persistido como decisão independente) | `T3` §M.5 |
| R-11 | Conclusão é **manual** e exige todas as pré-condições de `T3` §O.2, dentro de transação | `T3` §O.1, §O.2 |
| R-12 | Reabertura existe nos dois níveis e é registrada no histórico | `T3` §Q.1, §Q.2 |
| R-13 | Cancelamento de implantação, área e tarefa são regras distintas | `T3` §P.1, §P.2, §P.3 |
| R-14 | Edição estrutural pós-início segue tabela de permissões por estado | `T3` §M.6 — **escopo da V1 a confirmar (D-06)** |

### 8.3 Responsáveis

| # | Regra | Fonte |
|---|---|---|
| R-15 | Três níveis de responsável: implantação, área, tarefa (`responsible_user_id`) | `T3` §L.1 |
| R-16 | O responsável **precisa pertencer à empresa** (validação obrigatória no Service) | `T3` §L.2 |
| R-17 | Obrigatoriedade do responsável varia por nível e por transição | `T3` §L.3 |
| R-18 | Visão "Minhas" considera **somente responsabilidade atual**; `created_by`/`updated_by`/histórico **excluídos** | D9 (`T3` §H.5) |
| R-19 | **Não** há denormalização de responsável | D9 (`T3` §Y) |

### 8.4 Datas, progresso e atraso

| # | Regra | Fonte |
|---|---|---|
| R-20 | Datas são `NULL` no banco; obrigatórias apenas em transições específicas | `T3` §7, §15, §O.2 |
| R-21 | **Não** existe coluna de progresso; progresso é calculado | `T3` §N.1 |
| R-22 | Denominador zero é tratado explicitamente | `T3` §N.4 |
| R-23 | **Não** existe `is_overdue` nem status `atrasada`; atraso é calculado | D4 (`T3` §M.7) |
| R-24 | Conclusão com progresso < 100 % é **consequência intencional** | `T3` §N.6 |

### 8.5 Histórico e auditoria

| # | Regra | Fonte |
|---|---|---|
| R-25 | Histórico é **append-only**; nunca sofre `update`/`delete` funcional | `T3` §R.1, §R.4 |
| R-26 | `event_type` é `VARCHAR(60)` com vocabulário aprovado e extensível sem migration | D3 (`T3` §R.3) |
| R-27 | `event_type` **não** contém mensagem de interface; detalhes vão em `payload` | D3 (`T3` §R.3) |
| R-28 | Integração com `audit_log` é obrigação **futura**, com papéis distintos e regra anti-duplicação | `T3` §S.1–§S.3 |

### 8.6 Multiempresa e integridade

| # | Regra | Fonte |
|---|---|---|
| R-29 | Padrão `UNIQUE(company_id, id)` + FK composta para impedir referência cruzada entre empresas | `T3` §E.2, §I.4 |
| R-30 | Banco garante **integridade estrutural**; Service garante **domínio** | D7 (`T3` §I.3) |
| R-31 | FKs de contexto usam `RESTRICT`; o produto **não** faz `forceDelete` | `T3` §24, §T.3, §R5 |

### 8.7 UI e navegação (regras de projeto, não do domínio)

| # | Regra | Fonte |
|---|---|---|
| R-32 | Grids/listagens usam `DataGrid`; é proibida `<table>` ad hoc em página de negócio | `AGENTS.md` |
| R-33 | Navegação interna por abas usa `cpanel-tabs`/`cpanel-tab`, com estado ativo preenchido | `AGENTS.md` |
| R-34 | Meu Trabalho é o **ponto de entrada operacional** | `GRAF-UI-02.1.1` §5 |
| R-35 | Navegação contextual `?from=%2Fmeu-trabalho` existe apenas em `/usuarios` e `/configuracoes` hoje — a expansão para novas telas é **padrão a seguir, não implementado** | `frontend/lib/contextualNavigation.ts:25` |

---

## 9. Lacunas e decisões necessárias

> Nenhuma destas decisões foi tomada por este levantamento. **B = bloqueia o início da implementação.**

| ID | Lacuna | Por que importa | Opções | B | Responsável |
|---|---|---|---|---|---|
| **D-01** | **Contexto de negócio inexistente** (DV-01, DV-02, DV-03): `client_id`, `work_site_id` e `contract_id` não têm tabela de destino | Sem isso, a migration nº 2 de `T3` §X **não roda como escrita** | **A)** manter as 3 colunas `NULL` **sem FK**, criando as FKs quando os domínios voltarem *(recomendada — preserva `T2.1` §1.2)* · **B)** remover as colunas da V1 · **C)** reconstruir `clients`/`work_sites`/`contracts` antes | **B** | Gerente |
| **D-02** | **Dependência entre atividades** está fora da V1 (`T2.1` §10.2), mas o levantamento pede explicitamente tratamento de "dependências" | Define se a V1 entrega bloqueio **manual** apenas, ou se entra modelagem de dependência. Redação aprovada: *"O status `bloqueada` na V1 é bloqueio operacional informado pelo usuário, não dependência automatizada"* (`T2.1` §10.2) | **A)** V1 com bloqueio manual *(fiel ao aprovado)* · **B)** autorizar tarefa futura específica de dependências · **C)** incluir na V1 *(exige nova SPEC — contraria `T3`)* | **B** | Gerente |
| **D-03** | **Semântica de "Implantação" para a Gráfica**: o documento modela a estrutura, mas **não define** o que é uma implantação no negócio gráfico | Um fluxo sem definição de negócio não tem critério de aceite | **A)** implantação = onboarding de novo cliente/contrato · **B)** implantação = setup de um job/produção específica · **C)** outra definição do Gerente | **B** | Gerente |
| **D-04** | **Áreas e tarefas padrão** não existem em documento algum | Não se pode validar o fluxo nem popular dados | **A)** catálogo gerido pelo usuário (livre) · **B)** catálogo fixo definido pelo Gerente · **C)** sem catálogo na V1 | **B** | Gerente |
| **D-05** | **Perfis e permissões** do módulo `operacional.implantacao` (`T2.1` §3 delega para tarefa futura) | Sem gate, não há controle de acesso | **A)** criar módulo + funcionalidades no `CoreModuleSeeder` junto da V1 · **B)** entregar sem gate e abrir tarefa depois *(inseguro)* | **B** (etapa 3) | Gerente |
| **D-06** | **Edição estrutural após início** (`T3` §M.6) — a matriz existe, mas não há decisão de incluí-la na V1 | Afeta o escopo de escrita da API | **A)** incluir · **B)** restringir a V1 a leitura + transições de estado | — | Gerente |
| **D-07** | **Contrato de dados do Meu Trabalho**: as 3 seções são estados vazios; não há endpoint, DTO ou regra de agregação especificada | Sem isso, a integração com Meu Trabalho fica bloqueada mesmo com o domínio pronto | **A)** especificar endpoint agregado `GET /me/work` · **B)** cada módulo expõe `/me/*` e o front agrega | — | Engenharia + Gerente |
| **D-08** | **Super Agente**: escopo operacional não definido (`GRAF-UI-02.3`/`02.3.1` só tratam o painel) | Não pode ser prometido no fluxo | **A)** fora de escopo até SPEC · **B)** incluir consulta somente-leitura na V1 | — | Gerente |
| **D-09** | **`GRAF-UX-02` não está no repositório** (citado em `GRAF-UI-02.1.1:6`) | Impede citar princípios de UX como fonte primária | **A)** fornecer o documento · **B)** aceitar `GRAF-UI-02.1` a `02.3.1` como fonte substituta | — | Gerente |
| **D-10** | **Sequência dos processos seguintes**: P-01 (demanda) e P-02 (proposta) ficam sem lugar definido | Define o roadmap após a V1 | **A)** P-04 → contexto de clientes → P-01 → P-02 · **B)** outra ordem | — | Gerente |
| **D-11** | **Critério de aceite da V1**: não há definição de "V1 aceita" | Sem critério, não há como encerrar | **A)** aceite por checklist funcional documentado · **B)** aceite por demonstração | — | Gerente |

### 9.1 Perguntas objetivas para o Gerente (mínimo para destravar)

1. **D-01:** posso criar `operational_implantations` com as colunas de contexto **sem FK** (opção A) e registrar a dívida para quando o domínio de clientes voltar?
2. **D-03:** o que é uma "implantação" na Gráfica — onboarding de cliente/contrato ou setup de um job de produção?
3. **D-04:** as áreas/tarefas são cadastradas livremente pelo usuário ou existe um catálogo padrão definido pelo negócio?
4. **D-02:** confirma que a V1 entrega **bloqueio manual** e que dependência automática entre tarefas fica para uma tarefa posterior?

---

## 10. Proposta de divisão em etapas (para autorização futura — não executada)

> Nada desta seção foi executado. É uma proposta de sequência para que o Gerente autorize em blocos pequenos e verificáveis.

| Etapa | Objetivo | Entregável | Pré-requisito | Critério de aceite |
|---|---|---|---|---|
| **0** | Encerrar decisões | Respostas de D-01, D-02, D-03 e D-04 (mínimo) | — | Decisões registradas em documento |
| **1** | Estrutura de dados | 4 migrations em `database/migrations-core`, **sem** a migration de `contracts` (invalidada por DV-01) e **sem FKs** para `clients`/`work_sites`/`contracts` (D-01) | Etapa 0 | `migrate:fresh` + `gpros:provision-core` limpos; `migrate` sem `--path` não falha |
| **2** | Domínio (regras) | Models + Service com máquinas de estado (M.2/M.3), progresso (N), atraso (M.7), conclusão (O), reabertura (Q), cancelamento (P), histórico (R) | Etapa 1 | Testes de transição inválida, desbloqueio determinístico, denominador zero, conclusão com < 100 % |
| **3** | API + permissões | Rotas `/api/v1/operational/implantations*`, Requests, gate de módulo pela chave decidida em D-05, `CoreModuleSeeder` atualizado | Etapa 2 e D-05 | Testes de autorização por perfil + isolamento por `company_id` |
| **4** | Frontend — listagem e detalhe | Listagem com `DataGrid`; detalhe com `cpanel-tabs`; estados, progresso, atraso e histórico visíveis | Etapa 3 | Grid com filtros/busca/paginação; estado ativo de aba com destaque preenchido |
| **5** | Integração com Meu Trabalho | Preenchimento de Pendências / Minhas atividades / Processos em acompanhamento | Etapa 3 + D-07 | As 3 seções deixam de ser estados vazios |
| **6** | Super Agente (opcional) | Consulta somente-leitura contextual | D-08 | — |

### 10.1 Regras operacionais obrigatórias para as etapas 1–3

| Regra | Fonte |
|---|---|
| Toda migration nova vai para `backend/database/migrations-core`, criada por `php artisan make:migration` | `AGENTS.md` (SPEC M3.2) |
| `backend/database/migrations` **não** recebe nada | `AGENTS.md` |
| `php artisan migrate` (sem `--path`) executa somente o caminho operacional | `AGENTS.md` |
| Provisionamento por `php artisan gpros:provision-core`; credenciais fora do repositório | `AGENTS.md` |
| Timestamps das novas migrations devem ser **posteriores a `2026_10_16_100000`** (última do diretório) e estritamente crescentes | `T3` §X.2 + estado atual |
| `down()` segue o padrão do projeto (`Schema::dropIfExists` na ordem inversa) | `T3` §X.2 + padrão observado |

### 10.2 O que precisa ser alterado em `T3` §X

| Item de `T3` | Situação | Ação proposta |
|---|---|---|
| Migration **1** (`UNIQUE(company_id,id)` em `contracts`) | **Inviável** (DV-01) | Remover da sequência |
| Migration **2**, FK **4** (`contract_id`) | **Inviável** (DV-01) | Coluna mantida sem FK (D-01) |
| Migration **2**, FK **2** (`client_id`) | **Inviável** (DV-02) | Coluna mantida sem FK (D-01) |
| Migration **2**, FK **3** (`work_site_id`) | **Inviável** (DV-03) | Coluna mantida sem FK (D-01) |
| Contagem "18 FKs" | **Não se sustenta** no schema atual | Recontar para **15 FKs** (18 − 3 de contexto), a confirmar na implementação |
| Migrations **2 a 5** | Viáveis | Manter a ordem relativa |

> **Nenhuma alteração foi feita em `T3`.** A tabela acima é recomendação registrada para decisão do Gerente (D-01).

---

## 11. Riscos e limites deste levantamento

| # | Risco | Impacto | Mitigação registrada |
|---|---|---|---|
| R1 | Escolher P-04 sem resolver D-01 → migrations travadas na etapa 1 | Alto | Etapa 0 obrigatória antes da etapa 1 |
| R2 | Assumir que `T3` está executável como escrito | Alto | §6.3 e §10.2 documentam as 3 divergências |
| R3 | Tratar P-07 (wizard, tabela `implantations`) como o mesmo domínio de `operational_implantations` | Médio | `T3` §3 já isola os domínios; reforçado em §4.7 |
| R4 | Interpretar "dependências" do enunciado como já modeladas | Médio | D-02 explícita |
| R5 | Usar regras do legado (proposta, contrato, ocorrências) como se fossem aprovadas | Médio | Regra de prova de §2.3 aplicada a todo o documento |
| R6 | `GRAF-UX-02` ausente → princípios de UX citados por referência indireta | Baixo | D-09 |
| R7 | Progresso calculado pode divergir entre listagem e detalhe se implementado em dois lugares | Baixo | `T3` §N.5 prevê consulta única de referência |
| R8 | **Este documento ser lido como autorização de implementação** | Alto | §12 declara explicitamente o contrário |

### 11.1 Limites factuais assumidos

- Não houve validação com usuários, entrevistas, métricas de uso ou teste de usabilidade.
- Não foi executada nenhuma migration, teste, build ou container nesta tarefa.
- Contagens de arquivos e tabelas foram medidas no HEAD `49f17ee`; mudam com o repositório.
- O conteúdo de `GRAF-UX-02` **não** foi lido (arquivo inexistente no repositório).


---

## 12. Conclusão

1. O produto, hoje, **não possui nenhum processo de negócio implementado** — apenas núcleo SaaS.
2. Dos **10 processos** identificados, apenas **1** tem modelagem oficial, decisões de negócio encerradas e nenhum bloqueio funcional conhecido: **Operacional > Implantação (`T2.1` + `T3.1`)**.
3. **Recomendação: adotar P-04 como GRAF-PROC-01**, com adaptação do contexto de negócio (D-01).
4. A escolha **não está livre de risco**: `T3` §X, como está escrito, **não executa** neste repositório — 3 de suas FKs não têm destino e sua migration nº 1 aponta para uma tabela removida. Essas divergências são **verificadas no código**, não suposições.
5. O processo recomendado **valida a arquitetura não linear** em 6 dimensões (paralelismo, ramificação, retorno em dois níveis, estado derivado, progresso calculado, histórico append-only), com **uma exceção declarada**: dependência automática entre atividades (D-02).
6. Existem **11 decisões** pendentes; **4 bloqueiam o início** (D-01 a D-04) e 1 é pré-requisito da etapa de API (D-05).

### 12.1 Encerramento

Este documento **para aqui**. Conforme o escopo autorizado:

- ❌ nenhum código funcional foi escrito;
- ❌ nenhuma migration, model, controller, rota, request, seeder ou permissão foi criada;
- ❌ nenhuma tela, componente ou estilo foi criado ou alterado;
- ❌ nenhum comando de banco, teste ou build foi executado;
- ❌ nenhum `git add`, `git commit` ou `git push` foi feito;
- ❌ **GRAF-PROC-02 não foi iniciado**;
- ✅ apenas este relatório foi criado.

**Próximo passo depende do Gerente:** responder D-01 a D-04 (§9.1) e autorizar (ou não) a Etapa 1 de §10.

---

## Anexo A — Rastreabilidade das fontes citadas

| Sigla / documento | Caminho | Uso neste relatório |
|---|---|---|
| `PRODUCT_BRIEF` | `docs/PRODUCT_BRIEF.md` | Escopo do produto; exclusão de Financeiro |
| `DOMAIN_MODEL` | `docs/DOMAIN_MODEL.md` | Vocabulário de domínio |
| `ARCHITECTURE_GUIDE` | `docs/ARCHITECTURE_GUIDE.md` | Exigência de processos não lineares |
| `EXECUTION_ROADMAP` | `docs/EXECUTION_ROADMAP.md` | Estado previsto das fases |
| `m2_5_desacoplamento_comercial` | `docs/m2_5_desacoplamento_comercial.md` | Decisão de desacoplar comercial × operacional (P-03) |
| `DEMO_FLOW` / `DEMO_SUPERVISOR_FLOW` | `docs/DEMO_FLOW.md`, `docs/DEMO_SUPERVISOR_FLOW.md` | P-05 / P-06 (roteiros, sem regra) |
| `T2.1` | `docs/reports/T2.1_CONSOLIDACAO_MODELAGEM_IMPLANTACAO.md` | Modelagem conceitual do P-04 |
| `T3` / `T3.1` | `docs/reports/T3_MODELAGEM_FISICA_IMPLANTACAO.md` | Modelagem física, D1–D9, matrizes, §X |
| `GRAF-AUD-01` | `docs/reports/GRAF-AUD-01-*.md` | P-09 (stub) |
| `GRAF-AUD-02` | `docs/reports/GRAF-AUD-02-aderencia-modulos-grafica.md` | Inventário de domínios herdados, descoberta de rotas |
| `GRAF-INF-CLEAN-02` | `docs/reports/GRAF-INF-CLEAN-02-relatorio-entrega.md` | Estado da infraestrutura |
| `GRAF-SAN-EXEC-01` | `docs/reports/GRAF-SAN-EXEC-01-relatorio-entrega.md` | Remoção dos domínios de negócio |
| `GRAF-COR-R2-C` | `docs/reports/GRAF-COR-R2-C-inventario-remocao-legado-contratos.md` | P-03, regra `validateContractClosing()` |
| `GRAF-UI-02.1` / `02.1.1` | `docs/reports/GRAF-UI-02.1*.md` | Meu Trabalho, navegação contextual |
| `GRAF-UI-02.2` | `docs/reports/GRAF-UI-02.2-relatorio-entrega.md` | Origem contextual em `/usuarios` e `/configuracoes` |
| `GRAF-UI-02.3` / `02.3.1` | `docs/reports/GRAF-UI-02.3*.md` | Super Agente |
| SPEC M4.1 | relatório M4.1 + migration `2026_10_12_162929` | P-01 |
| Migration de sanitização | `backend/database/migrations-core/2026_10_16_100000_sanitize_graphics_business_domains.php` | DV-02, §3.2 |
| Migration de contratos | `backend/database/migrations-core/2026_10_14_172439_remove_contracts_legacy_domain.php` | DV-01 |
| `AGENTS.md` | `AGENTS.md` (raiz) | CodeGraph, `DataGrid`, `cpanel-tabs`, M3.2 |
| Código | `backend/app/Modules`, `backend/routes/api.php`, `backend/database/seeders`, `frontend/app/**/page.tsx` | Baseline §3 |

> Documentos citados como referência mas **ausentes** do repositório: `GRAF-UX-02`, `GRAF-UI-01`, `GRAF-UI-02` (especificações). Ver D-09.

---

**Fim do documento — GRAF-PROC-01.**

