# GRAF-COM-01-B — ARQUITETURA MODULAR E CONTRATOS DO COMERCIAL — RELATÓRIO

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Documento | **GRAF-COM-01-B** — arquitetura modular, contratos de integração e sequência de implementação do módulo **Comercial** — **revisão R1** |
| Produto | **GPROS Gráfica** — backend Laravel 11 (API `api/v1`) + frontend Next.js 14 |
| Etapa | COM-01-B — **arquitetura**, sem implementação |
| Revisão vigente | **R1 — 3 de novembro de 2026** (SPEC `GRAF-COM-01-B-R1`): correção pontual de **DA-03**, **DA-07** e **DA-08**; identificação do documento e demais decisões preservadas; **nenhuma implementação** |
| Natureza | **SOMENTE LEITURA.** Nenhum arquivo de produto foi criado, alterado ou removido. Os **únicos** arquivos escritos são documentais: este relatório (R0) e, na revisão **R1**, este mesmo documento + `docs/reports/GRAF-COM-01-B-R1-relatorio.md` |
| Proibições cumpridas | Sem código de produto; sem migrations/tabelas/services/endpoints; sem dependências instaladas; sem testes, seeders, builds ou comandos que alterem estado; sem infraestrutura; sem commit/push/deploy; funcionalidades legadas descartadas **não** reativadas; os **175** arquivos pendentes de entregas anteriores **não** foram tocados |
| Referência principal | `docs/reports/GRAF-COM-01-A-DIAGNOSTICO.md` (651 linhas) — inventário e evidências **não** repetidos; somente os contratos e dependências específicos deste desenho foram reconferidos no código |
| Entregável | Este arquivo (`docs/reports/GRAF-COM-01-B-ARQUITETURA.md`) |
| Próximo passo | **STOP obrigatório**: aguardar avaliação e aprovação do Gerente do Projeto. **Nenhuma implementação deve ser iniciada** — regra mantida na revisão **R1** (§10.3) |

**Índice:** 0. Controle · 1. Resumo executivo e decisões preservadas · 2. Mapa modular e fronteiras · 3. Contratos de integração · 4. Arquitetura de agentes · 5. Autorização e aprovação · 6. Arquitetura do canal WhatsApp · 7. Precificação e integração com custos · 8. Riscos e decisões pendentes · 9. Faseamento revisado (B0–B7) · 10. Critérios de aceite e próximos passos · Anexo A. Evidências · Anexo B. Glossário · Anexo C. Controle de versão · Anexo D. Histórico da revisão R1.

### 0.1 CodeGraph (obrigatório — `AGENTS.md`)

| Item | Resultado |
|---|---|
| Consulta prévia obrigatória | `mcp__codegraph.codegraph_explore` executado **antes** de qualquer leitura convencional ou comando |
| Chamada 1 | `TechnicalSheetCostService calculate TechnicalSheet technical sheet cost pricing margins commercial` → **33 símbolos / 4 arquivos**, com o código vigente de `TechnicalSheetCostService::calculate` |
| Chamada 2 | `CustomerService CatalogItemService Customer CatalogItem CatalogCategory Commercial routes api customer contact` → **53 símbolos / 5 arquivos**; blast radius de `CatalogItem`: **43 chamadores** (inclui `TechnicalSheets`); de `CatalogCategory`: **19** |
| Chamada 3 | `CatalogItem commercial_unit commercial_unit_factor unit_vocabulary CatalogItemPresenter fillable` → **70 símbolos / 5 arquivos**, com `CatalogItemPresenter::toArray` e o contrato de unidades do item |
| Frescor do índice | Cada chamada retornou **fonte verbatim relida do disco** no ato da consulta. `codegraph status`: **444 arquivos / 8.434 nós / 19.724 arestas** |
| Limitações conhecidas | (a) `codegraph.json` exclui `database/` → migrations e `CoreModuleSeeder` exigem leitura direta; (b) o índice atribui “no covering tests found” a classes que **têm** teste de feature (limitação já registrada em `GRAF-COR-R3-A` e em `GRAF-COM-01-A` §0.1) |

Ferramentas CodeGraph usadas: **`codegraph_explore`** (MCP, 3 chamadas) e **`codegraph status`** (CLI, somente leitura). Complementos convencionais, apenas para lacunas específicas: leitura direta de trechos, `grep`/`sed`/`ls`/`find`/`wc` e `git status` — todos somente leitura.

### 0.2 Escopo e não-escopo

**Dentro do escopo (executado):** mapa modular com fronteiras e dependências; contratos conceituais de domínio; arquitetura de agentes (orquestrador × especialistas); contrato de autorização e aprovação; arquitetura de canal independente de fornecedor; precificação sobre o motor de custo existente; riscos e decisões pendentes; revisão do faseamento e sequência de SPECs.

**Fora do escopo (respeitado):** implementação de qualquer espécie; definição de fórmula de preço, margem, desconto ou condição comercial; escolha de provedor WhatsApp, de modelo de IA ou de fornecedor; desenho de telas; criação de endpoints/schemas definitivos; conversão de proposta em pedido/ordem de serviço; alteração de qualquer valor ou dado.

### 0.3 Classificação das afirmações

| Marcador | Significado |
|---|---|
| **[FATO]** | Verificado no código/dado nesta etapa ou decisão **previamente aprovada** (registrada em SPEC/relatório aprovado) |
| **[INFERÊNCIA]** | Conclusão técnica derivada dos fatos, com o raciocínio explicitado — contestável com nova evidência |
| **[RECOMENDAÇÃO]** | Proposta desta etapa, **não aprovada**, para decisão do Gerente |

### 0.4 Base de evidência desta etapa

| Origem | Uso |
|---|---|
| `GRAF-COM-01-A-DIAGNOSTICO.md` | Inventário, contagens, dependências entre módulos, riscos A-01..A-12, faseamento B1–B6 |
| Código reconferido nesta etapa | Rotas e gates dos 10 `Modules/*/Routes/api.php`; `TechnicalSheetCostService::calculate` + `buildResult`; `TechnicalSheetController::versionCost`; `AuditLogService::log`; `CatalogItem`; `CatalogItemPresenter`; `Customer`; `CoreModuleSeeder`; `frontend/lib/superAgent.ts` |
| Ausências reconferidas | `margin`, `markup`, `preco_venda`, `sale_price` → **0**; `approval`, `approval_request` → **0**; `twilio`, `whatsapp`, `evolution`, `zapi`, `meta_cloud` em `backend/app`, `backend/config`, `backend/routes` → **0**; `BelongsToCompany` → **2** ocorrências, ambas na própria declaração do trait |

### 0.5 Histórico de revisões do documento

| Revisão | Data | Escopo | Alteração de código de produto |
|---|---|---|---|
| **R0** | 3 de novembro de 2026 | Arquitetura original do módulo Comercial: camadas L1–L6, contratos C-01..C-09, arquitetura de agentes, autorização e aprovação, canal WhatsApp, precificação sobre o motor de custo e faseamento B0–B7 | **Nenhuma** |
| **R1** | 3 de novembro de 2026 | **Revisão documental pontual** (SPEC `GRAF-COM-01-B-R1`): correção de **DA-03** (política de precificação sem parâmetros presumidos), **DA-07** (autonomia dos agentes classificada em **A/B/C**, no lugar da regra genérica “toda escrita exige aprovação”) e **DA-08** (alçada desligada por padrão, agora subordinada à classificação). Propagação da correção em §2.2, §3.6, §3.11, §4.4, §4.6, §4.7, §4.12, §5.2, §5.3, §5.5, §5.6, §5.7, §5.11, §5.12, §7.1, §7.5, §7.6, §7.9, §8.1, §8.2, §8.3, §9.3, §9.5, §9.9 e §10. Demais decisões (**DA-01, DA-02, DA-04, DA-05, DA-06** e **P-01..P-12**) **preservadas** integralmente | **Nenhuma** |

**[FATO]** A revisão R1 é **estritamente documental**: nenhum arquivo de produto, migration, tabela, API, serviço, dependência, container, integração de WhatsApp ou agente foi criado, alterado ou removido; nenhum commit, push ou deploy foi executado. O detalhe item a item está no **Anexo D — Histórico da revisão R1** e no relatório `docs/reports/GRAF-COM-01-B-R1-relatorio.md`.

**[INFERÊNCIA — por que a R1 não reabre o desenho]** As três correções alteram **quem decide** (classificação de permissões) e **o que não pode ser presumido** (parâmetros de precificação). Nenhuma delas muda fronteira de camada, contrato de integração, arquitetura de canal ou faseamento; por isso a revisão é pontual e não substitui o documento.

---

## 1. Resumo executivo e decisões preservadas

### 1.1 O desenho em uma página

**[INFERÊNCIA]** O Comercial do Agiliza não deve ser construído como “um módulo com telas”, e sim como **duas naturezas de software distintas**:

| Natureza | O que é | Por que separar |
|---|---|---|
| **Domínio comercial** | Clientes, oportunidades, orçamentos, propostas, negociações, precificação | Tem regra de negócio e estado próprio; precisa existir **sem** agente e **sem** WhatsApp |
| **Plataforma de execução autônoma** | Orquestração de agentes, ferramentas, contexto, canais, aprovação | Não contém regra comercial; serve a qualquer domínio e a qualquer vertical |

**[FATO]** Hoje só a primeira natureza existe parcialmente (clientes e catálogo) e a segunda **não existe no backend**: `agent` → **0** ocorrências; `approval` → **0**; `whatsapp`/`twilio` → **0**. O Super Agente é **somente interface** no navegador (`frontend/lib/superAgent*.ts` + `components/super-agent/*`).

**[RECOMENDAÇÃO]** A consequência prática que governa todo o desenho: **o valor comercial (preço → proposta) e a segurança (aprovação verificada no backend) vêm antes do agente e antes do canal.** O agente é a última camada ligada, porque apenas **chama** contratos existentes. O canal é a penúltima, porque expõe o produto a terceiros.

### 1.2 Decisões preservadas (não reabertas nesta etapa)

| # | Decisão | Origem | Como este desenho a preserva |
|---|---|---|---|
| **P-01** | `TechnicalSheetCostService` **não é alterado** | A §3.3; homologado por `TechnicalSheetCostCalculationTest` (7 testes/108 asserções) | §7.1 — o Comercial consome custo por **porta** (`ProductionCostProvider`); nunca reimplementa nem modifica o motor |
| **P-02** | O catálogo comercial é **upstream** do domínio gráfico | [FATO] `TechnicalSheets → Commercial` em 7 pontos (A §3.1) | §2.4 — a seta é mantida; mudança de contrato do catálogo exige regressão de fichas (risco A-05) |
| **P-03** | `BelongsToCompany` **não** é usado por nenhum model: isolamento é explícito por parâmetro | [FATO] 2 ocorrências, ambas na declaração do trait | §2.6 — `company_id` sempre derivado de `company.context`; R-T1..R-T5 como critério de aceite de **toda** entidade nova |
| **P-04** | Registro de outra empresa responde **404** | [FATO] `CustomerCrudTest`, `CatalogModuleTest`, `TechnicalSheetCostCalculationTest` | Repetido em cada contrato de §3 |
| **P-05** | Não ressuscitar o legado (`clients`, `client_*`, `commercial_demands`, propostas antigas) | [FATO] `CoreModuleSeeder.php:26–27`; A §3.5 | §2.7 — nomes e tabelas novas, sem reuso de artefato legado |
| **P-06** | Migrations nascem **somente** em `backend/database/migrations-core` | `AGENTS.md` §“Fluxo obrigatório de migrations” | §9.11 — exigência em toda SPEC da sequência |
| **P-07** | Gate é `module.permission:slug,ability` sobre `view/create/update/delete` | [FATO] `EnsureModulePermission`; **13** slugs em uso | §5.1 — nenhuma ferramenta de agente existe sem par `slug+ability` válido |
| **P-08** | Auditoria de escrita existe; leitura **não** | [FATO] `AuditLogService::log`; `grep 'audit-log' backend/` → 0 | §5.10 e §9 — `GET /audit-log` é pré-requisito de agente que age |
| **P-09** | O Super Agente atual é **interface reutilizável**, não plataforma | [FATO] 5 funções de leitura injetadas em `SuperAgentAssistant.tsx:108–118` | §4.10 — a interface atual permanece e passa a chamar um contrato único |
| **P-10** | O produto **não tem** pedido/OS | [FATO] A §8.2 — nenhuma migration/model/rota/página | §2.2 — o Comercial **termina na proposta aprovada**; conversão em OS é fase futura explícita |
| **P-11** | Multiempresa em todos os contratos; empresa **nunca** vem do cliente | [FATO] `CompanyContext` grava `company_id` em `$request->attributes` | §3 e §6.4 — inclusive no canal, onde a empresa é resolvida **antes** de qualquer processamento |
| **P-12** | Não criar agente separado para cada operação simples | Decisão aprovada (SPEC §3.3) | §4.3 — especialistas classificados em **necessários** e **opcionais**, com justificativa de custo/manutenção |


### 1.3 Decisões de arquitetura propostas nesta etapa

| # | Decisão | Fundamento | Consequência |
|---|---|---|---|
| **DA-01** | **Três módulos físicos novos** (`Agents`, `Messaging`, `Approvals`) + **extensão** de `Commercial` com subcontextos (`Pricing/`, `Quotes/`, `Opportunities/`) — sem mover código existente | Mover `Customers`/`Catalog*` quebraria os **43** chamadores de `CatalogItem` e o gate `commercial.*` (refatoração antecipada, proibida) | Extensão aditiva; nenhum arquivo atual muda de lugar |
| **DA-02** | Desacoplamento Comercial ↔ gráfico por **porta e adaptador** (`ProductionCostProvider`), com **um único** arquivo autorizado a importar `TechnicalSheets` | Atende “não criar dependência obrigatória de domínio gráfico no Comercial genérico” **sem** tocar no motor (P-01) | O Comercial compila sem o domínio gráfico; a ligação acontece em `ServiceProvider` |
| **DA-03** | Política de preço é **porta** (`PricingPolicy`) **sem fórmula embutida**, com separação expressa entre **custo técnico** (motor gráfico), **formação de preço comercial** e **descontos, margens, despesas e condições comerciais** | A fórmula é decisão de produto não tomada (SPEC §5 de A; SPEC `GRAF-COM-01-B-R1` §3) | A implementação entrega o contrato e a política declarada — nunca um número inventado. **Nenhuma** fórmula comercial, margem mínima, piso, percentual de despesa ou arredondamento é presumido; parâmetros dependem de definição e aprovação do Gerente (**§7.9**) |
| **DA-04** | Aprovação é **motor genérico de plataforma**, consumido por domínio | Serve a desconto comercial, compras e RH (A §4.3) | Um módulo `Approvals`, N consumidores |
| **DA-05** | Canal é **adaptador substituível** (`ChannelAdapter`) | Provedor WhatsApp não escolhido (SPEC §5) | Nenhuma regra comercial conhece provedor; troca = novo adaptador |
| **DA-06** | Ferramentas de agente são **registro declarativo em código**, com par `módulo+habilidade` obrigatório | [INFERÊNCIA] registro em banco permitiria ferramenta inventada em runtime | O agente não cria capacidade; só usa capacidade já autorizada |
| **DA-07** | **Autonomia classificada por categoria de permissão** — substitui a regra genérica anterior (“toda operação de escrita exige aprovação”). **Categoria A — execução automática:** operação rotineira, previamente autorizada pelo backend (registrar mensagem e histórico de atendimento; criar rascunho de orçamento/proposta; atualizar atividade e informação operacional autorizada; registrar acompanhamento e pendência). **Categoria B — aprovação humana obrigatória:** operação que **estabelece ou altera compromisso comercial** (aprovar orçamento/proposta; liberar envio de proposta comercial vinculante; conceder desconto não previamente autorizado; alterar preço, margem ou condição comercial fora dos limites aprovados; assumir compromisso de prazo ou condição contratual; converter proposta em pedido quando isso representar compromisso não autorizado). **Categoria C — proibida:** ação não autorizada para o agente, usuário ou empresa; dado de outro tenant; ferramenta não registrada ou não permitida; tentativa de contornar aprovação obrigatória. **Operação sem classificação ou autorização explícita permanece bloqueada** | A §6.5; SPEC §3.4; SPEC `GRAF-COM-01-B-R1` §2 (R1) | Cada ferramenta de escrita declara `category ∈ {A, B}`; **B** exige aprovação humana vinculada ao payload; **não classificada ⇒ `deny`**; a decisão de autorização ocorre **sempre no backend**, independentemente do modelo de IA (**§1.3.1, §5.2, §5.6, §5.12**) |
| **DA-08** | **Alçada automática desligada por padrão**, agora **subordinada à classificação da DA-07**: nada vira automático por valor, por herança de permissão de módulo ou por conveniência do agente. Enquanto não existir **pré-autorização explícita por empresa** (`approval_policies`, DP-E), desconto, alteração de preço e condição comercial são **Categoria B** | SPEC §3.4 (“não presumir limites automáticos de desconto ou valor”); SPEC `GRAF-COM-01-B-R1` §2 | A configuração de políticas por empresa é **prevista** como evolução (**requisito 5**), **sem** motor completo de políticas nesta fase; sem configuração ⇒ aprovação humana obrigatória; sem classificação ⇒ bloqueio (**§5.6**) |

#### 1.3.1 Classificação de permissões dos agentes (DA-07/DA-08 — revisão R1)

**[RECOMENDAÇÃO — correção R1]** A regra genérica de R0 (“toda ferramenta de escrita exige aprovação humana individual”) é **substituída** por classificação explícita, porque tratava como iguais duas coisas diferentes: **registrar** um fato operacional e **assumir** um compromisso comercial. Na prática, a regra antiga enviava ao aprovador humano um volume de aprovações que não é decisão de negócio — e é exatamente esse ruído que faz um controle real ser abandonado.

| Categoria | Definição | Exemplos no escopo do Comercial | Aprovação | Efeito prático |
|---|---|---|---|---|
| **A — Execução automática** | Operação rotineira, **previamente autorizada pelo backend**, executada dentro das permissões concedidas | Registrar mensagem e histórico de atendimento; criar rascunho de orçamento e de proposta; atualizar atividade e informação operacional autorizada; registrar acompanhamento e pendência | **Não** exige aprovação individual | Executa com gate `module.permission` válido **e** categoria declarada |
| **B — Aprovação humana obrigatória** | Operação que **estabelece ou altera compromisso comercial** | Aprovar orçamento ou proposta; liberar envio de proposta comercial vinculante; conceder desconto **não** previamente autorizado; alterar preço, margem ou condição comercial fora dos limites aprovados; assumir compromisso de prazo ou condição contratual; converter proposta em pedido quando representar compromisso não autorizado | **Sempre** aprovação humana, vinculada ao payload | Só executa após `approved`, com fingerprint revalidado |
| **C — Proibida** | Ação não autorizada para o agente, o usuário ou a empresa; acesso a dado de outro tenant; ferramenta não registrada ou não permitida; tentativa de contornar aprovação obrigatória | As proibições fechadas de §4.12 e §5.7 | Irrelevante | `deny` — recusa, **sem** abrir pedido de aprovação |

**[FATO — regra de segurança]** Operação **sem classificação** ou **sem autorização explícita** permanece **bloqueada**. Não existe execução “provisória” e não existe aprovação compensatória para operação não classificada: aprovar algo que não se sabe classificar seria contornar o próprio controle.

**Requisitos arquiteturais impostos pela DA-07/DA-08 corrigidas — e onde cada um é atendido:**

| # | Requisito | Como o desenho atende |
|---|---|---|
| 1 | Autorização decidida **no backend**, independente do modelo de IA | `AutonomyPolicy` (§4.2) decide **antes** da execução e `ToolExecutor` **revalida** permissão a cada chamada (§4.6, passos 5–6). O modelo **não** classifica nada: apenas escolhe ferramentas do registro já filtrado (§4.5) |
| 2 | Classificação considera **tenant + identidade executora + operação + contexto** | Empresa vem de `company.context` ou da conta de canal, nunca do payload (§6.4); identidade é o usuário da sessão ou o usuário de serviço do canal (§5.3); operação é a ferramenta declarada no registro (§4.4); o contexto distingue **rascunho** de **compromisso** — ex.: `commercial.quote_draft` (**A**) × `commercial.quote_send` (**B**) |
| 3 | O Super Agente **não** concede permissão a si mesmo | §5.3 — não existe “permissão do agente”; §5.7, proibições **8** e **9** — proibido criar/alterar ferramenta, categoria, alçada ou política, inclusive por parâmetro de chamada ou configuração |
| 4 | Aprovações **rastreáveis e vinculadas à operação autorizada** | §5.5 — `approval_requests` guarda `action`, `subject_type`/`subject_id`, `payload_fingerprint`, `requested_by`, `decided_by`; o passo do agente carrega `agent_run_steps.approval_id` (§4.8); trilha `approval_decisions` é append-only |
| 5 | Política configurável **por empresa** no futuro, **sem motor completo agora** | `approval_policies` permanece como **porta** (alçada por ação) e é a semente da configuração por empresa; nesta fase **nada** é pré-autorizado por valor (DA-08). Motor completo (múltiplos níveis, delegação, matriz por papel) fica **explicitamente fora** desta arquitetura (§5.12) |
| 6 | **Rascunho ≠ compromisso** | `createDraft` (C-06) é **A**; `send`, `approve` e concessão de desconto são **B** (§5.2, §5.11). Nenhuma ferramenta converte rascunho em compromisso sem passar por **B** |

**[INFERÊNCIA — o que a R1 não muda]** Aprovação continua sendo motor genérico (DA-04); fingerprint continua obrigatório; autoaprovação continua proibida; o canal continua sem poder aprovar nada (§5.8, §6.11). O que muda é **quem entra na fila de aprovação**: apenas o **compromisso comercial**, não o registro operacional.

### 1.4 Veredito de viabilidade

**[INFERÊNCIA]** A arquitetura é viável **sem refatoração** e **sem alteração de produto** nesta etapa, porque as seis camadas aprovadas se apoiam em artefatos existentes e testados:

| Camada aprovada | Situação física hoje | Esforço de arquitetura |
|---|---|---|
| Núcleo SaaS | **Existe e está pronto** (`Auth`, `Company`, `Permissions`, `Cpanel`, `audit_log`) | Nenhum |
| Comercial reutilizável | **Parcial** — clientes e catálogo prontos; preço/proposta/negociação inexistentes | Extensão aditiva (DA-01) |
| Domínio gráfico | **Existe e está homologado** (materiais, recursos, operações, fichas, custo) | Nenhum — apenas exposto por porta (DA-02) |
| Plataforma de agentes | **Não existe** (0 no backend) | Módulo novo (DA-06) |
| Comunicação | **Não existe** (0 vestígio) | Módulo novo (DA-05) |
| Autorização/aprovação | Autorização **existe** (módulo+habilidade); aprovação **não existe** | Módulo novo de aprovação (DA-04) |

**[FATO — bloqueio de homologação, não de desenho]** **E-01**: as 5 versões ativas usam 4 materiais distintos, todos com `reference_cost = 0.0000`, e o único material custeado (`HML-BASE01`, R$ 1,8590) não é usado por nenhuma. Classificação de impacto em §7.7.

### 1.5 O que permanece **não** decidido

Registrado em §8.3 e §8.4, sem bloquear o desenho: fórmula de preço e margem; **parâmetros comerciais** (margem mínima, piso, percentual de despesas, arredondamento — DA-03/R1); pré-autorizações (alçadas) de desconto e de condição comercial; condições comerciais por empresa; provedor WhatsApp; número por empresa × compartilhado; retenção de conversas; modelo/fornecedor de IA; pedidos/ordens de serviço. **Nenhuma dessas decisões foi presumida** em R0 nem na revisão **R1**.

---


## 2. Mapa modular e fronteiras

### 2.1 As seis camadas e sua materialização física

**[RECOMENDAÇÃO — DA-01]** As camadas aprovadas são **conceituais**. A materialização física evita mover código existente:

| Camada | Módulos físicos | Estado | Reutilizável fora do Agiliza |
|---|---|---|---|
| **L1 — Núcleo SaaS** | `Modules/Auth`, `Modules/Company`, `Modules/Permissions`, `Modules/Cpanel`, `Modules/Diagnostic`, `App\Services\Audit`, `App\Support\Models` | **Existe** (86 arquivos) | **Total** — nenhuma linha de gráfica |
| **L2 — Comercial reutilizável** | `Modules/Commercial` (29 arquivos) + subcontextos novos `Pricing/`, `Quotes/`, `Opportunities/` | **Parcial** | **Alta** — genérico; o que é gráfico fica atrás de porta |
| **L3 — Domínio gráfico** | `Modules/Materials`, `Modules/ProductiveResources`, `Modules/ProductiveProcesses`, `Modules/TechnicalSheets` + `UnitVocabulary`/`BcMath` | **Existe** (83 arquivos) | **Baixa** — específico da vertical |
| **L4 — Plataforma de agentes** | `Modules/Agents` (**novo**) | **Não existe** | **Total** |
| **L5 — Comunicação** | `Modules/Messaging` (**novo**) | **Não existe** | **Total** |
| **L6 — Autorização e aprovação** | Autorização em `Http/Middleware` + `Modules/Permissions` (existe); **aprovação** em `Modules/Approvals` (**novo**) | **Parcial** | **Total** |

**[FATO]** A soma das camadas existentes é **167 arquivos / 21.235 linhas** em `backend/app/Modules/*` (A §0.4); as camadas L4, L5 e a aprovação de L6 são **obra nova**.

### 2.2 Mapa detalhado por camada

#### L1 — Núcleo SaaS (existente, sem alteração de contrato)

| Dimensão | Conteúdo |
|---|---|
| **Responsabilidade** | Identidade e sessão; empresa e documentos; permissões/grupos/menu; console da plataforma; auditoria; UI kit e padrões de tela |
| **Componentes existentes** | `Auth` (13 arq.): login, `/auth/me`, `switch-company`, `CompanyContext`; `Company` (11): perfil, CNPJs, serviços; `Permissions` (15): `PermissionService`, `MenuService`, `group_module_permissions`; `Cpanel` (15); `AuditLogService` + tabela `audit_log`; `TracksUserAudit` (**12 models**); `BelongsToCompany` (**não usado**); `ui-kit.css`, `DataGrid.tsx` |
| **Componentes novos** | `GET /api/v1/audit-log` (leitura de auditoria com escopo de empresa) e `origin` **parametrizável** no `AuditLogService` |
| **Interface exposta** | `company.context` → `company_id`; `module.permission:slug,ability`; `company.admin`; `auth:sanctum`; `audit_log` |
| **Interface consumida** | Nenhuma de L2..L6 — **proibido** o núcleo conhecer domínio |

**[FATO — lacuna de implementação da auditoria]** `AuditLogService::log()` grava `'origin' => 'api'` **literal** (linha 34 do arquivo). Portanto, para distinguir agente (`agent`) de humano (`human`) e de canal (`whatsapp`) — requisito de §5.10 — será necessário **ampliar a assinatura** do serviço (parâmetro opcional com default `'api'`, aditivo e retrocompatível). **Não é migration**: a coluna `origin` já existe.

#### L2 — Comercial reutilizável (existente + extensão aditiva)

| Dimensão | Conteúdo |
|---|---|
| **Responsabilidade** | Cliente e contato; catálogo (item, categoria, características); **oportunidade**; **precificação**; **orçamento/proposta e versões**; **negociação e acompanhamento** |
| **Componentes existentes** | `Customer`, `CustomerAddress`, `CustomerContact` + controller/service/presenter/requests; `CatalogCategory`, `CatalogItem`, `CatalogItemAttribute`, `CatalogAttributeOption`; **23 rotas** em 3 grupos; gates `commercial.customers`, `commercial.catalog`, `commercial.categories`; telas `/clientes` e `/catalogo` (+`/catalogo/categorias`) |
| **Componentes novos** | `Pricing/` (tabela de preço, política, preço sugerido, snapshot), `Quotes/` (orçamento, proposta, versão da proposta, itens, estados), `Opportunities/` (oportunidade e histórico de negociação), `ProductionCostProvider` (porta) + `TechnicalSheetCostAdapter` (adaptador único) |
| **Interface exposta** | Contratos **C-01..C-09** de §3 (serviços de domínio; superfície HTTP em §3.12) |
| **Interface consumida** | L1 (contexto, permissão, auditoria); L3 **somente** pela porta `ProductionCostProvider` |
| **Proibições** | Importar model/service de L3 fora do adaptador; expor `company_id` no payload; aceitar `company_id` do cliente; criar listagem paralela de fichas técnicas |

#### L3 — Domínio gráfico (existente, **intocado**)

| Dimensão | Conteúdo |
|---|---|
| **Responsabilidade** | Materiais e custo de referência; recursos produtivos e capacidade; processos e operações; fichas técnicas, versões, aptidão e **motor de custo** |
| **Componentes existentes** | `Materials` (20), `ProductiveResources` (12), `ProductiveProcesses` (28), `TechnicalSheets` (23); `TechnicalSheetCostService` (motor); `TechnicalSheetReadinessService` (aptidão R-16); 15 rotas de fichas com gate `productive.technical_sheets` |
| **Componentes novos** | **Nenhum** |
| **Interface exposta** | `GET /api/v1/technical-sheets/{id}/versions/{vid}/cost?quantity=` (gate `productive.technical_sheets,view`); demais contratos de leitura de §3 de A |
| **Interface consumida** | L1 (contexto/permissão/auditoria) e **L2** (catálogo como insumo — dependência existente e preservada) |
| **Proibições** | Conhecer agente, canal, aprovação ou proposta; calcular preço; ceder models internos ao Comercial |


#### L4 — Plataforma de agentes (**nova**)

| Dimensão | Conteúdo |
|---|---|
| **Responsabilidade** | Registrar ferramentas autorizadas; orquestrar turnos; manter contexto por empresa/cliente/conversa; persistir estado e passos; aplicar limites de autonomia; escalonar para humano; registrar auditoria e telemetria |
| **Componentes existentes** | **Somente frontend**: `frontend/lib/superAgent.ts` (contexto de apresentação), `superAgentDemo.ts` (roteador determinístico), `superAgentVoice.ts` (voz), `components/super-agent/*` (gatilho, painel, assistente) |
| **Componentes novos** | `Modules/Agents`: `Tools/` (registro declarativo + executor), `Orchestration/` (turno, plano, retry, timeout), `Context/` (montagem de contexto), `Runs/` (persistência de execução), `Specialists/` (definições de especialista), `Policies/` (autonomia) |
| **Interface exposta** | `POST /api/v1/agents/turns` (turno de conversa), `GET /api/v1/agents/runs/{id}` (estado/observabilidade), `GET /api/v1/agents/tools` (ferramentas disponíveis para o usuário) |
| **Interface consumida** | L2 (contratos **C-01, C-02, C-04, C-05, C-06**, sempre por meio de **C-09**), L1 (permissão, contexto, auditoria), L6 (aprovação), L5 (envio de mensagem) |
| **Proibições** | Importar model de L2/L3 diretamente (só contratos); montar consulta SQL; executar ação sensível; **conceder a si mesmo permissão, categoria, alçada ou política** (DA-07/R1); conhecer detalhe de provedor de canal |

#### L5 — Comunicação (**nova**)

| Dimensão | Conteúdo |
|---|---|
| **Responsabilidade** | Receber e normalizar mensagens; resolver empresa e identidade; persistir conversa e mensagem; enfileirar saída; controlar entrega, falha e reprocessamento; transferir para humano |
| **Componentes existentes** | **Nenhum.** Fila `database` (`QUEUE_CONNECTION`) e `RateLimiter` de `AppServiceProvider:25–28` são infraestrutura reaproveitável |
| **Componentes novos** | `Modules/Messaging`: `Channels/` (contas de canal por empresa), `Adapters/` (um por provedor), `Conversations/`, `Messages/` (entrada, saída, recibo), `Jobs/` (envio, retry, dead-letter), `Webhooks/` (ingress) |
| **Interface exposta** | `ChannelAdapter` (porta), `POST /api/v1/channels/{channel}/webhook` (ingress), `GET /api/v1/conversations` (acompanhamento humano) |
| **Interface consumida** | L1 (contexto/permissão/auditoria), L4 (turno do agente). **Nunca** L2/L3 |
| **Proibições** | Responder antes de resolver a empresa; importar regra comercial; conhecer preço; aceitar payload sem verificação de assinatura |

#### L6 — Autorização e aprovação (**parcial: autorização existe, aprovação é nova**)

| Dimensão | Conteúdo |
|---|---|
| **Responsabilidade** | Verificar permissão por módulo+habilidade (existe); autorizar **por ferramenta** e por **categoria declarada** (A/B/C — DA-07/R1) sobre o par módulo+habilidade; verificar **ação sensível**; solicitar, decidir e executar **aprovação**; registrar decisão em auditoria |
| **Componentes existentes** | `EnsureModulePermission` (403 com mensagem genérica), `EnsureCompanyAdmin` (papel `admin` lido do banco), `PermissionService::hasPermission`, `group_module_permissions` (`can_view/create/update/delete`) |
| **Componentes novos** | `Modules/Approvals`: `ApprovalRequest`, `ApprovalDecision`, `ApprovalPolicy` (porta), `Execution/` (claim, fingerprint, idempotência) |
| **Interface exposta** | `ApprovalPolicy` (autoriza ou exige aprovação), `ApprovalService.request()/decide()/claimForExecution()` |
| **Interface consumida** | L1 (contexto, permissão, auditoria). **Não** conhece L2/L3: recebe `action`, `subject` e `payload_fingerprint` opacos |
| **Proibições** | Aprovar a si mesmo; **conceder permissão, categoria, alçada ou política a si mesmo** (DA-07/R1); executar sem revalidar fingerprint; executar duas vezes; **executar operação sem classificação** |


### 2.3 Matriz de dependências

**Legenda:** ✅ permitida · ⚠️ condicionada (só pelo contrato indicado) · ⛔ proibida.

| Origem ↓ / Destino → | L1 Núcleo | L2 Comercial | L3 Gráfico | L4 Agentes | L5 Comunicação | L6 Aprovação |
|---|---|---|---|---|---|---|
| **L1 Núcleo** | ✅ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ |
| **L2 Comercial** | ✅ | ✅ | ⚠️ **só** `ProductionCostProvider` | ⛔ | ⛔ | ⚠️ `ApprovalPolicy` |
| **L3 Gráfico** | ✅ | ✅ (existente: catálogo como insumo) | ✅ | ⛔ | ⛔ | ⛔ |
| **L4 Agentes** | ✅ | ⚠️ **só** C-01, C-02, C-04, C-05, C-06 (por meio de C-09) | ⛔ | ✅ | ⚠️ `ChannelAdapter` | ⚠️ `ApprovalService` |
| **L5 Comunicação** | ✅ | ⛔ | ⛔ | ⚠️ contrato de turno | ✅ | ⛔ |
| **L6 Aprovação** | ✅ | ⛔ (recebe dados opacos) | ⛔ | ⛔ | ⛔ | ✅ |

**[INFERÊNCIA]** As duas proibições que mais importam: (a) **L2 → L3 direto** — é a que impede o Comercial de depender do domínio gráfico; (b) **L5 → L2** — é a que impede o canal de conter regra comercial, condição necessária para trocar de provedor sem tocar em negócio.

**[RECOMENDAÇÃO — tornar as proibições verificáveis]** Duas barreiras de baixo custo:

1. **Teste de arquitetura** (feature test que varre `app/Modules/*`): falha se houver `use App\Modules\TechnicalSheets` fora de `Modules/TechnicalSheets` **e** do adaptador declarado; falha se houver `use App\Modules\Commercial` dentro de `Modules/Messaging`.
2. **Revisão de código**: nenhum PR de L2/L5 introduz `use` cruzado sem atualizar a lista de adaptadores permitidos.

### 2.4 Dependências existentes preservadas e contratos de desacoplamento

**[FATO]** Acoplamentos cruzados atuais (reconferidos nesta etapa): `TechnicalSheets → Commercial` **7**; `ProductiveProcesses → Materials` **5**; `TechnicalSheets → Materials` **3**; `TechnicalSheets → ProductiveResources` **2** e `→ ProductiveProcesses` **2**; `ProductiveProcesses → ProductiveResources` **3**; `Commercial → Permissions` **3** e `→ Auth` **3**.

| Acoplamento | Ação nesta arquitetura | Justificativa |
|---|---|---|
| `TechnicalSheets → Commercial` (7 pontos) | **Preservar.** Tratar como **contrato de insumo congelado** do catálogo | Direção correta (produto → ficha). Desacoplar exigiria refatorar 4 classes homologadas — proibido nesta etapa |
| `Commercial → Permissions/Auth` (6) | **Preservar** | Uso normal do núcleo |
| Acoplamentos internos a L3 (13) | **Preservar** | Mesma camada, mesma fronteira |
| **`Commercial → TechnicalSheets`** (hoje inexistente) | **Criar apenas por porta**, com **um** adaptador | É a nova dependência que precisa nascer desacoplada |
| `Messaging → Commercial` | **Proibida** | O canal não decide preço nem proposta |
| `Approvals → Commercial` | **Proibida** | Motor genérico não conhece domínio |

**[RECOMENDAÇÃO] Contrato mínimo do insumo de catálogo** (o que o Comercial promete manter estável para o gráfico): `CatalogItem{ id, code, name, unit, status, modality }`; `CatalogItemAttribute{ id, name, is_required, value_type, position, options[] }`; `CatalogCategory{ id, name, status }`. Mudança em qualquer um destes campos exige rodar `TechnicalSheetCostCalculationTest` e `TechnicalSheetsModuleTest` (risco **A-05**).

**Três alternativas de desacoplamento avaliadas:**

| Alternativa | Custo | Risco | Veredito |
|---|---|---|---|
| **A. Porta + adaptador em processo** (`ProductionCostProvider` implementado por 1 classe que injeta `TechnicalSheetCostService`) | 2 arquivos | Dependência de compilação existe, mas isolada em 1 ponto | **[RECOMENDAÇÃO]** |
| **B. Read model próprio/materializado** (custo congelado no Comercial) | migration + sincronização | Duplica a verdade sobre custo | **Rejeitada** — duplica o motor (contra P-01) |
| **C. Chamada HTTP interna** ao endpoint de custo | auth de serviço, latência, timeouts | Novo ponto de falha operacional | **Rejeitada** — a porta em processo cobre o caso |


### 2.5 O que pode ser reutilizado fora do Agiliza

| Componente | Portabilidade | Observação |
|---|---|---|
| Núcleo SaaS (identidade, empresa, permissões, menu, auditoria, UI kit, `DataGrid`) | **Total** | Já é genérico hoje |
| `Approvals` (L6) | **Total** | Motor por `action` + `subject` opacos; serve compras e RH |
| `Agents` (L4) | **Total** | Registro de ferramentas é declarativo por domínio — o produto pluga as suas |
| `Messaging` (L5) | **Total** | `ChannelAdapter` não conhece domínio |
| `Commercial` — clientes, catálogo, preço, proposta | **Alta** | Genérico; o vínculo com ficha técnica fica **atrás** da porta `ProductionCostProvider`, único ponto específico |
| Domínio gráfico (L3) | **Baixa** | Específico da vertical (materiais com dimensão, recursos com preparação, fichas) |

**[RECOMENDAÇÃO]** Critério para manter a portabilidade: **nenhum texto de contrato do Comercial genérico deve citar “gráfica”, “ficha técnica” ou “milheiro”**. Rótulos de vertical entram por configuração/tradução na camada de apresentação, nunca no serviço de domínio.

### 2.6 Fronteira de dados (quem escreve o quê)

| Dado | Dono (escrita) | Leitores permitidos |
|---|---|---|
| `customers`, `customer_addresses`, `customer_contacts` | L2 | L4 (via contrato), telas |
| `catalog_categories`, `catalog_items`, `catalog_item_attributes`, `catalog_attribute_options` | L2 | **L3** (existente), L4 |
| Preço, política de preço, snapshot de custo | L2 | L4, telas |
| Oportunidade, orçamento, proposta, versão da proposta, item | L2 | L4, L5 (só leitura de estado para responder), telas |
| Materiais, recursos, operações, fichas, versões, custo | **L3** | L2 (via porta), telas |
| `approval_requests`, decisões | L6 | L2 (consulta de estado), L4, telas |
| Conta de canal, conversa, mensagem, recibo | L5 | L4 (contexto da conversa), telas |
| Execução de agente (`agent_runs`, passos, ferramenta usada) | L4 | telas, auditoria |
| `audit_log` | **L1** (todos escrevem por `AuditLogService`) | leitura nova via `GET /audit-log` (escopo de empresa) |

**[RECOMENDAÇÃO — regra invariante]** Nenhuma camada **escreve** em tabela de outra; leitura cruzada só por contrato. Isso mantém o isolamento multiempresa como responsabilidade do dono do dado (**R-T1..R-T5**) e é o que permite extrair o Comercial para outro produto sem carregar o gráfico.

### 2.7 Convenções para módulos novos

**[RECOMENDAÇÃO]** Manter exatamente o padrão vigente (comprovado por 10 módulos): `Modules/<Nome>/{Controllers,Models,Presenters,Requests,Routes,Services}`; migrations em `backend/database/migrations-core` via `make:migration` (P-06); funcionalidades e slugs registrados em `CoreModuleSeeder` (ponto único de provisionamento); `company_id` como primeiro argumento de todo service; **404** (nunca 403) para registro de outra empresa; `TracksUserAudit` nos models novos; `AuditLogService` em toda escrita.

**Slugs propostos** (a confirmar em cada SPEC, pois dependem de decisão de produto — §8.4):

| Funcionalidade nova | Slug proposto | Gate |
|---|---|---|
| Tabela de preço e política | `commercial.pricing` | `view`, `update` |
| Orçamentos | `commercial.quotes` | `view`, `create`, `update` |
| Oportunidades e negociação | `commercial.opportunities` | `view`, `create`, `update` |
| Aprovações de desconto/proposta | `commercial.approvals` | `view`, `update` (decidir) |
| Conversas (acompanhamento humano) | `commercial.conversations` | `view`, `update` |

**[FATO]** Estes 5 slugs **não existem** hoje (`CoreModuleSeeder` registra 13 slugs, dos quais 3 são `commercial.*`: `customers`, `catalog`, `categories`). Criá-los exige nova migration **aditiva** em `migrations-core` com UPDATE-only e `down()` restaurando o estado anterior — o mesmo padrão da `2026_10_21_152812_*` (DP-01).

---


## 3. Contratos de integração

### 3.1 Como ler os contratos

Cada contrato é descrito em **nove dimensões fixas**, para que a SPEC de implementação de cada um seja derivada sem reinterpretação:

| Dimensão | Pergunta que responde |
|---|---|
| **Responsável** | Qual camada/módulo possui a regra |
| **Operação** | Serviço/porta e assinatura conceitual |
| **Entrada** | O que o consumidor entrega (e o que **não** pode entregar) |
| **Saída** | Contrato de retorno, estável |
| **Origem dos dados** | De onde o dado vem fisicamente |
| **Autorização** | Gate e verificação adicional |
| **Estados** | Máquina de estados e transições válidas |
| **Idempotência** | Como evitar duplicidade/execução dupla |
| **Falhas** | Códigos e semântica de erro |

**Regras transversais a todos os contratos** (não repetidas em cada um):

| Regra | Conteúdo |
|---|---|
| **T-1** | `company_id` é **sempre** primeiro argumento do serviço e vem de `company.context`; **nunca** do payload |
| **T-2** | Registro de outra empresa → **404**, nunca 403 (P-04) |
| **T-3** | Dinheiro é `string` decimal com escala fixa (`BcMath`), nunca `float` |
| **T-4** | Toda escrita chama `AuditLogService::log` com `origin` explícito |
| **T-5** | Nenhum contrato devolve `company_id` no corpo |
| **T-6** | Erro é `{"message": string, "errors": {campo: [string]}}` (padrão Laravel já usado no produto) |

### 3.2 Índice de contratos

| # | Contrato | Camada dona | Consumidores | Existe hoje? |
|---|---|---|---|---|
| **C-01** | Consulta de cliente | L2 | L4 (agente), L5 (canal), telas | **Parcial** — `CustomerService` + 6 rotas existem; falta leitura por telefone |
| **C-02** | Consulta de catálogo | L2 | L3 (já usa models direto), L4, telas | **Sim** — 9 rotas de item e 8 de categoria |
| **C-03** | Custo de produção (**porta**) | L2 (porta) → L3 (regra) | L2 (preço), L4 | **Motor sim**; **porta não** |
| **C-04** | Preço sugerido | L2 | L4, telas | **Não** (0 ocorrências de preço) |
| **C-05** | Oportunidade e negociação | L2 | L4, telas | **Não** |
| **C-06** | Orçamento/proposta/versão | L2 | L4, L5 (estado), telas | **Não** |
| **C-07** | Aprovação | L6 | L2, L4, telas | **Não** (0 ocorrências) |
| **C-08** | Conversa e mensagem | L5 | L4, telas | **Não** (0 vestígio de canal) |
| **C-09** | Ferramenta de agente | L4 | Agente (runtime) | **Não** (agente é só UI) |

### 3.3 C-01 — Consulta de cliente

| Dimensão | Conteúdo |
|---|---|
| **Responsável** | **L2** — `Commercial/Services/CustomerDirectory` (leitura; escrito sobre o `CustomerService` existente) |
| **Operação** | `search(int $companyId, array $filters): array` · `find(int $companyId, int $customerId): ?CustomerSnapshot` · `findByPhone(int $companyId, string $digits): ?CustomerSnapshot` |
| **Entrada** | `filters`: `term` (nome, documento, e-mail), `status`, `person_type`, `limit`. **Proibido:** `company_id` |
| **Saída** | `CustomerSnapshot{ id, person_type, name, trade_name, document, email, phone, status, primary_contact: {name, role, phone, email}, address_count }` |
| **Origem dos dados** | `customers` — `fillable` confirmado: `person_type`, `name`, `trade_name`, `document`, `email`, `phone`, `status`, `notes`; contatos em `customer_contacts` (`name`, `role`, `email`, `phone`, `is_primary`); endereço primário via `primaryAddress()` |
| **Autorização** | Gate `module.permission:commercial.customers,view`; agente usa o gate **do usuário em execução** (não do agente) |
| **Estados** | `active` ⇄ `inactive` (via `PATCH /{id}/status`, já existente); `deleted_at` só por exclusão lógica |
| **Idempotência** | Leitura — naturalmente idempotente |
| **Falhas** | `find` inexistente/outra empresa → `null` no serviço, **404** na borda HTTP; `findByPhone` sem correspondência → `null` (não é erro) |

**[FATO]** `Customer::scopeForCompany` já existe e é o único filtro de empresa do model; `document` é armazenado só com dígitos e é único por empresa (comentário da classe). O contrato **reaproveita** isso — não cria caminho de consulta paralelo (**risco A-09** evitado).

**[INFERÊNCIA — ponto sensível]** `findByPhone` é o que o canal vai usar para reconhecer o interlocutor (§6.5) e é, portanto, o **único** ponto em que um número de telefone externo vira identidade de cliente. Duas exigências: (a) normalizar para dígitos **antes** de consultar, exatamente como o `document`; (b) **nunca** resolver cliente por nome ou por aproximação.

### 3.4 C-02 — Consulta de catálogo

| Dimensão | Conteúdo |
|---|---|
| **Responsável** | **L2** — `Commercial/Services/CatalogReader` (leitura sobre `CatalogItemService`/`CatalogCategoryService`) |
| **Operação** | `items(int $companyId, array $filters): array` · `item(int $companyId, int $id): ?ItemSnapshot` · `categories(int $companyId): array` |
| **Entrada** | `filters`: `term`, `catalog_category_id`, `modality`, `unit`, `status`, `limit`. **Proibido:** `company_id`, `technical_sheet_id` |
| **Saída** | `ItemSnapshot{ id, code, name, description, modality, modality_label, unit, unit_label, status, category: {id, name} \| null, attributes: [{id, name, is_required, value_type, position, options: [{id, value, position}]}] }` |
| **Origem dos dados** | `catalog_items` (`fillable` confirmado: `catalog_category_id`, `code`, `name`, `description`, `modality`, `unit`, `status`, `notes`), `catalog_item_attributes`, `catalog_attribute_options`, `catalog_categories` |
| **Autorização** | `module.permission:commercial.catalog,view` (categorias: `commercial.categories,view`) |
| **Estados** | `active` ⇄ `inactive`; modalidade **imutável após criação** no uso comercial (`standardized` = padronizado, `customizable` = personalizável) |
| **Idempotência** | Leitura |
| **Falhas** | 404 na borda; item inativo **é** retornado com `status` (o consumidor decide), nunca 404 silencioso |

**[FATO]** `CatalogItem` define 5 unidades de medida: `unit` (Unidade), `thousand` (Milheiro), `square_meter` (m²), `linear_meter` (m linear), `service` (Serviço) — **este é o vocabulário comercial**, distinto do vocabulário dimensional de `UnitVocabulary` usado em fichas. O contrato **não converte** um no outro: a conversão é responsabilidade de quem conhece a dimensão (L3).

**[INFERÊNCIA — armadilha a evitar]** Usar `CatalogItem::UNITS` para aritmética de custo produz erro de dimensão (milheiro × unidade). A separação já está correta no produto; o risco é a camada de preço **reintroduzir** a confusão. Mitigação: o preço só é calculado sobre quantidade **já na unidade de `base_unit` da versão da ficha** (§7.3).


### 3.5 C-03 — Custo de produção (**porta** — o único ponto que toca L3)

| Dimensão | Conteúdo |
|---|---|
| **Responsável** | **Porta em L2**, implementada por **um adaptador** que delega a **L3**. A regra continua sendo de L3 |
| **Operação** | `ProductionCostProvider::forVersion(int $companyId, int $technicalSheetId, int $versionId, string $quantity): ProductionCostResult` |
| **Entrada** | `companyId`, `technicalSheetId`, `versionId`, `quantity` (string decimal > 0, **na unidade base da versão**) |
| **Saída** | `ProductionCostResult{ ready: bool, status: string, blockers: [Blocker], cost: CostSnapshot \| null }`, com `Blocker{code, message, path}` e `CostSnapshot{ technical_sheet_version_id, version, base_quantity, base_unit, quantity, setup_batches, totals: {materials, time, setup, setup_stage, setup_resource, outsourced, total, unit_cost}, calculated_at }` |
| **Origem dos dados** | `TechnicalSheetCostService::calculate()` — **fonte única**; campos `totals` **verbatim** do motor |
| **Autorização** | Gate `module.permission:productive.technical_sheets,view` **do usuário em execução**; empresa por `company.context` |
| **Estados** | Espelha o motor: versão não ativa → `ready=false` + `version.not_active`; inaptidão de R-16 → `ready=false` + `calculation_blockers`; custo zero (D-2) → `ready=false` + `material.zero_cost`/`stage.resource_zero_cost` |
| **Idempotência** | Leitura — porém **não determinística no tempo** (`calculated_at` muda) — ver §7.4 (snapshot) |
| **Falhas** | 404 (ficha/versão de outra empresa ou inexistente); 422 (`quantity ≤ 0`); nunca 500 por dado ausente |

**[FATO — contrato do motor, reconferido nesta etapa]** `calculate(int $companyId, int $sheetId, int $versionId, mixed $quantity): array` devolve **envelope**: `{ready, status, blockers[], result | null}`. Quando `ready = true`, `result` contém `technical_sheet_id`, `technical_sheet_version_id`, `version`, `status`, `status_label`, `base_quantity`, `base_unit`, `base_unit_label`, `quantity`, `setup_batches`, `commercial_unit`, `commercial_unit_label`, `commercial_unit_factor`, `commercial_quantity`, `totals` (`materials`, `time`, `setup`, `setup_stage`, `setup_resource`, `outsourced`, `total`, `unit_cost`), `stages[]`, `calculated_at`.

**[RECOMENDAÇÃO — decisão de fronteira]** A porta **não** expõe `stages[]` ao Comercial. Motivo: a proposta comercial não itemiza etapa de produção; expor `stages` acoplaria o documento comercial ao detalhe fabril e criaria pressão para “mostrar a etapa ao cliente”. Se uma fase futura precisar disso, é novo contrato — não ampliação silenciosa deste.

**[RECOMENDAÇÃO — implementação do adaptador]** `TechnicalSheetCostAdapter` é o **único** arquivo fora de `Modules/TechnicalSheets` autorizado a conter `use App\Modules\TechnicalSheets\...`. Ele: (a) injeta `TechnicalSheetCostService`; (b) traduz `ValidationException`/`ModelNotFoundException` para o vocabulário da porta; (c) **não** arredonda, **não** soma e **não** reordena nada. A ligação é feita por `bind` em `ServiceProvider` do Comercial — se o domínio gráfico não estiver instalado, o `bind` aponta para uma implementação que responde `ready=false` com `code: production.unavailable`.

### 3.6 C-04 — Preço sugerido

| Dimensão | Conteúdo |
|---|---|
| **Responsável** | **L2** — `Commercial/Services/PricingService`, apoiado na porta `PricingPolicy` (DA-03) |
| **Operação** | `suggest(int $companyId, PriceRequest $request): PriceSuggestion` |
| **Entrada** | `PriceRequest{ item_id, quantity, cost: CostSnapshot \| null, price_table_id?, policy_code?, requested_discount_percent? }` — o custo **entra pronto**, não é obtido aqui |
| **Saída** | `PriceSuggestion{ unit_price, total_price, cost_basis: {unit_cost, total}, applied_policy: {code, label, version}, margin_percent, markup_percent, discount_percent, is_below_cost, requires_approval, approval_reason_code \| null, currency: "BRL", rounding: {scale, mode} }` |
| **Origem dos dados** | `PriceRequest.cost` (de C-03) + tabela de preço vigente da empresa + `PricingPolicy` |
| **Autorização** | `module.permission:commercial.pricing,view` para sugerir; `...,update` para gravar tabela/política |
| **Estados** | Sugestão é **efêmera** até ser aceita; ao entrar numa proposta, é **congelada em snapshot** (§7.4) |
| **Idempotência** | Determinística em (item, quantidade, custo, política vigente). Mesma entrada + mesma política → **mesma** saída |
| **Falhas** | Sem política vigente → `422` `pricing.policy_missing` (**não** inventar default); custo indisponível → `422` `pricing.cost_unavailable`; nunca devolver preço 0 |

**[RECOMENDAÇÃO — o que a porta `PricingPolicy` promete]** `PricingPolicy::quote(PricingContext $context): PricingOutcome`, com `PricingContext{ companyId, itemId, quantity, cost: CostSnapshot, priceTable: ?PriceTable, requestedDiscountPercent }` e `PricingOutcome{ unitPrice, totalPrice, marginPercent, markupPercent, appliedPolicyCode }`. **A fórmula não está neste contrato** — é o que a SPEC de precificação decidir (§8.3). O contrato existe para que a decisão seja **uma** implementação trocável, não um `if` espalhado.

**[FATO — DA-03/R1: os campos percentuais são resultado, não parâmetro]** Em `PriceSuggestion`, `margin_percent`, `markup_percent`, `discount_percent` e `rounding` **refletem apenas a política aplicada** (`applied_policy`) e são registrados para rastrear de onde veio o número. **Nenhum** desses campos tem valor padrão, constante de código, default de configuração ou preenchimento “provisório”: sem política vigente o contrato **não é chamado** (`422 pricing.policy_missing`). O mesmo vale para `requires_approval`/`approval_reason_code`, que descrevem o estado da sugestão — não criam alçada (§7.9).

**[FATO — ausência que a decisão precisa preencher]** `margin`, `markup`, `preco_venda`, `sale_price` → **0** ocorrências no backend. Não há fórmula, campo, tabela ou tela de preço de venda hoje. Isso é **ausência de decisão**, não dívida técnica.


### 3.7 C-05 — Oportunidade e negociação

| Dimensão | Conteúdo |
|---|---|
| **Responsável** | **L2** — `Commercial/Services/OpportunityService` (novo subcontexto `Opportunities/`) |
| **Operação** | `open(int $companyId, array $data): Opportunity` · `append(int $companyId, int $id, array $event): Opportunity` · `find(int $companyId, int $id): ?Opportunity` |
| **Entrada** | `data`: `customer_id`, `title`, `origin` (`manual`/`agent`/`channel`), `expected_close_at?`, `notes?`. `event`: `kind` (`contact`, `quote_sent`, `follow_up`, `negotiation`, `lost_reason`), `summary`, `occurred_at`, `payload?` |
| **Saída** | `Opportunity{ id, customer_id, title, stage, origin, opened_at, last_activity_at, events_count }` — **sem valor monetário**: o valor mora na proposta (C-06) |
| **Origem dos dados** | Tabelas novas em `migrations-core`; `customer_id` validado contra `customers` **da mesma empresa** |
| **Autorização** | `module.permission:commercial.opportunities,{view,create,update}` |
| **Estados** | `open` → `quoted` → `won`/`lost`; `won`/`lost` são **terminais**; reabrir = nova oportunidade (rastreabilidade preservada) |
| **Idempotência** | `append` aceita `external_event_id` opcional; repetição com o mesmo valor **não** duplica (necessário porque canal pode reentregar webhook — §6.7) |
| **Falhas** | `customer_id` de outra empresa → **404**; transição inválida → `422` `opportunity.invalid_transition` |

**[RECOMENDAÇÃO]** Oportunidade **não** contém preço nem desconto; quem contém valor é a proposta. Isso elimina por construção o clássico problema de CRM com **duas verdades** sobre “quanto vale a venda”.

### 3.8 C-06 — Orçamento, proposta e versão da proposta

| Dimensão | Conteúdo |
|---|---|
| **Responsável** | **L2** — `Commercial/Services/QuoteService` (novo subcontexto `Quotes/`) |
| **Operação** | `createDraft(int $companyId, array $data): Quote` · `addItem(int $companyId, int $quoteId, array $item): Quote` · `submit(int $companyId, int $quoteId): Quote` · `approve(int $companyId, int $quoteId, int $approvalId): Quote` · `send(int $companyId, int $quoteId): Quote` · `find(int $companyId, int $id): ?Quote` |
| **Entrada** | `data`: `customer_id`, `opportunity_id?`, `currency`, `valid_until?`, `notes?`. `item`: `catalog_item_id`, `description`, `quantity`, `unit`, `unit_price`, `discount?`, `cost_snapshot?` (de C-03) |
| **Saída** | `Quote{ id, number, customer_id, opportunity_id, status, version, currency, subtotal, discount_total, total, valid_until, items[], cost_snapshot_ref, approval_id?, sent_at?, created_by }` |
| **Origem dos dados** | Tabelas novas; `customer_id` de `customers`; `catalog_item_id` de `catalog_items`; custo de C-03 **congelado** na versão da proposta |
| **Autorização** | `module.permission:commercial.quotes,{view,create,update}`; **aprovar** exige `commercial.approvals,update` (§5) |
| **Estados** | `draft` → `pending_approval` → `approved` → `sent` → `accepted`/`rejected`/`expired`. **`sent` é imutável**: alteração gera **nova versão** (mesmo padrão já usado em fichas técnicas: ativa × rascunho) |
| **Idempotência** | `createDraft` aceita `client_reference` (chave de idempotência da interface/agente); `send` é idempotente por `(quote_id, version)` já enviada |
| **Falhas** | Item de outra empresa → 404; mudar item após `sent` → `409` `quote.immutable`; enviar sem aprovação exigida → `409` `quote.approval_required` |

**[RECOMENDAÇÃO — o padrão de versionamento reaproveitado]** O produto já resolve imutabilidade com versões na ficha técnica (`TechnicalSheetVersion`, rascunho × ativa). A proposta **repete o padrão**, não inventa outro: documento enviado é histórico; correção é nova versão. Reduz curva de aprendizado e evita “proposta que muda depois de enviada”.

**[INFERÊNCIA — numeração]** `number` deve ser sequencial **por empresa**, gerado em transação com `lockForUpdate` no contador da empresa — nunca por `max(id)+1`, que produz buraco e corrida. Detalhe obrigatório na SPEC.


### 3.9 C-07 — Aprovação (motor genérico)

| Dimensão | Conteúdo |
|---|---|
| **Responsável** | **L6** — `Approvals/Services/ApprovalService` + `ApprovalPolicy` |
| **Operação** | `request(int $companyId, ApprovalIntent $intent): ApprovalRequest` · `decide(int $companyId, int $id, string $decision, ?string $note): ApprovalRequest` · `claimForExecution(int $companyId, int $id): ApprovalExecution` |
| **Entrada** | `ApprovalIntent{ action, subject_type, subject_id, requested_by, origin, payload_fingerprint, amount?, reason_code? }` — **opacos**: o motor não interpreta `subject_type` |
| **Saída** | `ApprovalRequest{ id, action, subject_type, subject_id, amount, status, requested_by, requested_at, decided_by?, decided_at?, note?, payload_fingerprint }` |
| **Origem dos dados** | Tabelas novas em `migrations-core` |
| **Autorização** | Quem **solicita**: permissão da ação original. Quem **decide**: `commercial.approvals,update` ou regra de alçada; **nunca** o próprio solicitante |
| **Estados** | `pending` → `approved`/`rejected`/`expired`/`cancelled`; `approved` → `executed`/`failed`. Terminais: `rejected`, `expired`, `cancelled`, `executed` |
| **Idempotência** | `claimForExecution` marca “em execução” com token; segunda chamada → **409** `approval.already_claimed`; concluída → `executed` (não reexecuta) |
| **Falhas** | Decidir duas vezes → `409` `approval.already_decided`; decidir o próprio pedido → `403` `approval.self_decision_forbidden`; fingerprint divergente na execução → `409` `approval.payload_changed` |

**[RECOMENDAÇÃO — o que `payload_fingerprint` protege]** Hash estável do payload aprovado (valores, itens, desconto). Sem ele, o aprovador autoriza “10%” e o sistema executa “15%”. É a **única** defesa contra o intervalo entre aprovar e executar — obrigatório porque o agente pode reconstruir a proposta entre os dois momentos.

### 3.10 C-08 — Conversa e mensagem (canal)

| Dimensão | Conteúdo |
|---|---|
| **Responsável** | **L5** — `Messaging/Services/ConversationService` + `ChannelAdapter` |
| **Operação** | `ingest(int $companyId, int $channelId, InboundMessage $msg): ?Message` · `reply(int $companyId, int $conversationId, OutboundMessage $msg): Message` · `transferToHuman(int $companyId, int $conversationId, int $userId, string $reason): Conversation` |
| **Entrada** | `InboundMessage{ external_id, channel_account_id, from, to, body, media?, received_at, raw }`; `OutboundMessage{ body, media?, reply_to? }` |
| **Saída** | `Conversation{ id, customer_id?, contact_phone, channel_id, state, assigned_user_id?, last_message_at }` e `Message{ id, conversation_id, direction, external_id, body, status, occurred_at }` |
| **Origem dos dados** | Tabelas novas; `customer_id` resolvido por C-01 (`findByPhone`) — nunca por nome |
| **Autorização** | Ingress: assinatura de webhook + conta de canal **ativa da empresa**; leitura humana: `commercial.conversations,view` |
| **Estados** | Conversa: `new` → `identified` → `agent_active` → `awaiting_human` → `human_active` → `closed`. Mensagem: `received`, `queued`, `sent`, `delivered`, `read`, `failed` — **estados do provedor mapeados para este vocabulário neutro** |
| **Idempotência** | `external_id` é **único por conta de canal**; reentrega de webhook devolve a mensagem existente e **não** cria turno novo |
| **Falhas** | Canal inativo → `404` (não 403, não confirma existência); assinatura inválida → `401`; provedor indisponível → mensagem fica `queued` com retry exponencial, depois `failed` + alerta |

**[RECOMENDAÇÃO — vocabulário neutro obrigatório]** `received/sent/delivered/read/failed` são vocabulário **do produto**, não do fornecedor. Nenhum `status` de provedor pode vazar para tabela, API ou tela; a tradução acontece no adaptador (DA-05). Sem isso, trocar de provedor exigiria migração de dados.


### 3.11 C-09 — Ferramenta de agente (metacontrato)

| Dimensão | Conteúdo |
|---|---|
| **Responsável** | **L4** — `Agents/Tools/ToolRegistry` (declarativo em código) |
| **Operação** | `forUser(int $companyId, int $userId): array` · `execute(int $companyId, int $userId, string $toolName, array $args): ToolResult` |
| **Entrada** | `toolName` (nome declarado) e `args` validados pelo schema declarado na própria ferramenta |
| **Saída** | `ToolDef{ name, label, description, module, ability, mode (read/write), category (A\|B — obrigatório em write), requires_approval, input_schema, output_schema }` e `ToolResult{ ok, data, error_code?, approval_id? }` |
| **Origem dos dados** | **Nenhuma tabela própria**: cada ferramenta é um invólucro fino sobre um contrato C-01..C-07 |
| **Autorização** | `module.permission:{module},{ability}` **revalidado no backend a cada execução**, com o usuário em execução — a lista de `forUser` é conveniência de interface, **não** autorização |
| **Estados** | Sem estado próprio; ferramenta `write` **Categoria B** (`requires_approval = true`) **sempre** devolve `approval_id` e **não** executa; ferramenta **Categoria A** executa com gate válido e devolve `data`; **`write` sem categoria ⇒ `deny`** (`tool.not_classified`, DA-07/R1 — §5.6) |
| **Idempotência** | Herdada do contrato invocado (C-05 `external_event_id`, C-06 `client_reference`) |
| **Falhas** | Ferramenta inexistente para o usuário → `404` `tool.not_available` (não revela existência); argumento inválido → `422`; permissão perdida entre listar e executar → `403` |

**[RECOMENDAÇÃO — por que registro em código e não em banco]** Registro em banco permite que um dado cadastrado (ou um bug de seed) crie ferramenta que ninguém revisou. Em código, ferramenta nova é **PR revisado** e validada por teste de arquitetura. Custo: cada ferramenta exige deploy. Benefício: a superfície de ação do agente é **auditável no repositório**.

**[FATO]** O Super Agente atual **não** executa escrita: `frontend/lib/superAgent.ts` monta contexto de apresentação e `superAgentDemo.ts` responde por regras determinísticas, com 5 funções de leitura injetadas em `SuperAgentAssistant.tsx:108–118`. Portanto **não há** capacidade de escrita a desativar — há capacidade a **criar com trava**.

### 3.12 Superfície HTTP proposta

**[RECOMENDAÇÃO]** Rotas seguem o padrão vigente (`Route::prefix('api/v1/...')` + `middleware('module.permission:slug,ability')`), como nos 23 endpoints atuais do Comercial:

| Contrato | Rota proposta | Gate |
|---|---|---|
| C-04 | `POST /api/v1/pricing/suggestions` (cálculo, sem persistência) | `commercial.pricing,view` |
| C-04 | `GET`/`PUT /api/v1/pricing/tables` | `commercial.pricing,view` / `update` |
| C-05 | `GET`/`POST /api/v1/opportunities`, `PATCH /{id}` | `commercial.opportunities,{view,create,update}` |
| C-06 | `GET`/`POST /api/v1/quotes`, `GET`/`PUT /{id}`, `POST /{id}/submit`, `POST /{id}/send` | `commercial.quotes,{view,create,update}` |
| C-07 | `GET /api/v1/approvals`, `POST /{id}/decisions` | `commercial.approvals,{view,update}` |
| C-08 | `GET /api/v1/conversations`, `POST /{id}/reply`, `POST /{id}/transfer` | `commercial.conversations,{view,update}` |
| C-08 | `POST /api/v1/channels/{channel}/webhook` | **sem** `module.permission` — autenticada por **assinatura** (§6.3) |
| C-09 | `POST /api/v1/agents/turns`, `GET /api/v1/agents/runs/{id}` | `commercial.conversations,update` |
| L1 | `GET /api/v1/audit-log` | `cpanel.empresas,view` ou `company.admin` (**decisão de §5.10**) |

**[INFERÊNCIA — única exceção consciente]** O webhook é o **único** endpoint sem `module.permission`, porque quem chama é o provedor, não um usuário. A proteção é a assinatura; a empresa vem da **conta de canal** identificada na rota/assinatura, **nunca** do corpo. Qualquer outra exceção seria furo.

### 3.13 Idempotência, concorrência e erros (transversal)

| Situação | Regra |
|---|---|
| Reentrega de webhook | `messages.external_id` único por conta de canal → devolve existente, não cria turno |
| Duplo clique em “enviar proposta” | `QuoteService::send` idempotente por `(quote_id, version)`; segunda chamada devolve o mesmo estado |
| Agente repete ferramenta de escrita | `client_reference` propagado do turno → `createDraft` devolve o mesmo rascunho |
| Duas aprovações simultâneas | `decide` em transação com `lockForUpdate`; a segunda recebe `409` |
| Numeração de proposta | `lockForUpdate` no contador por empresa |
| Execução de aprovação | `claimForExecution` com token + fingerprint; nunca duas execuções |
| Erro de validação | `422` + `{message, errors}` (T-6) |
| Recurso de outra empresa | `404` (T-2) |
| Estado inválido / imutabilidade | `409` com código estável |

---


## 4. Arquitetura de agentes

### 4.1 Princípio estruturante

**[RECOMENDAÇÃO]** **Um orquestrador obrigatório + especialistas opcionais por domínio.** Não é “um agente por tela” nem “um agente faz tudo”:

| Elemento | Existe sempre? | Papel |
|---|---|---|
| **Orquestrador** (`SuperAgent`) | **Sim** | Entende o pedido, escolhe ferramentas, mantém o fio da conversa, decide quando não sabe |
| **Especialista** | **Não** | Conjunto de ferramentas + instruções de um domínio (comercial, catálogo, produção) |

**Racional [INFERÊNCIA]:** especialista separado **multiplica** custo de manutenção (prompt, avaliação, depuração) e **não** aumenta segurança — segurança vem do registro de ferramentas e da aprovação, não da segmentação do modelo. Portanto especialista só se justifica quando: (a) o conjunto de ferramentas é grande a ponto de degradar a escolha; (b) as instruções de domínio conflitam entre si; (c) há exigência de isolamento de contexto. **P-12 preservado.**

### 4.2 Camadas internas do runtime (L4)

| Camada | Responsabilidade | Não faz |
|---|---|---|
| **Turno** (`Orchestration/TurnRunner`) | Recebe o pedido, monta contexto, chama o modelo, executa ferramentas, devolve resposta | Não conhece regra de negócio |
| **Plano** (`Orchestration/Planner`) | Traduz intenção em sequência de ferramentas com limite de passos | Não inventa ferramenta fora do registro |
| **Executor** (`Tools/ToolExecutor`) | Valida args por schema, **revalida permissão**, executa contrato, normaliza erro | Não decide política de aprovação |
| **Contexto** (`Context/ContextBuilder`) | Monta o que o modelo vê: empresa, usuário, permissões, resumo da conversa, dados já consultados | Não despeja tabela inteira (**§4.5**) |
| **Autonomia** (`Policies/AutonomyPolicy`) | Decide `allow` / `require_approval` / `deny` por ferramenta | Não executa |
| **Execução** (`Runs/RunRepository`) | Persiste turno, passos, ferramenta, tokens, duração, erro | Não guarda segredo nem conteúdo sensível sem política |
| **Escalonamento** (`Orchestration/Escalation`) | Decide transferir para humano e com qual motivo | Não promete ao cliente o que não pode cumprir |

### 4.3 Especialistas: necessários × opcionais

**[RECOMENDAÇÃO]** Classificação inicial, derivada do inventário de A (§2) e da regra P-12:

| Especialista | Classificação | Ferramentas que agruparia | Justificativa |
|---|---|---|---|
| **Comercial** (cliente + catálogo + preço) | **Necessário** na fase B4 | C-01 `search/find`, C-02 `items/item`, C-04 `suggest` | É o núcleo da conversa de venda; o volume de ferramentas ainda é baixo, mas as **instruções** são distintas das de produção |
| **Proposta** (orçamento/proposta) | **Opcional** — só quando C-06 existir | C-06 `createDraft/addItem/send` | Enquanto não há proposta, não há especialista. Criar antes seria agente sem ferramenta |
| **Produção** (custo/aptidão) | **Opcional, somente leitura** | C-03 `forVersion`, aptidão R-16 | O agente **consulta** custo; nunca altera ficha. Ferramenta de escrita em produção **não** está no escopo do Comercial |
| **Atendimento/canal** | **Não é especialista** — é o **canal** (L5) chamando o orquestrador | C-08 | Segmentar aqui duplicaria o orquestrador sem ganho |
| **Aprovação** | **Não é especialista** — é **motor** (L6) | C-07 | Aprovar não é conversar |

**[INFERÊNCIA]** O número de especialistas deve crescer **depois** de existir volume de ferramentas e conjunto de avaliação. Antes disso, cada especialista novo é custo sem evidência de necessidade.

### 4.4 Registro declarativo de ferramentas

**[RECOMENDAÇÃO — DA-06]** Cada ferramenta é uma classe que declara o próprio contrato:

| Campo | Obrigatório | Regra |
|---|---|---|
| `name` | ✅ | `dominio.acao` (ex.: `commercial.customer_search`) — único no registro |
| `module` + `ability` | ✅ | Par válido de `module.permission`; **sem ele a ferramenta não é registrada** (falha na inicialização) |
| `mode` | ✅ | `read` ou `write` |
| `category` | ✅ **quando `write`** | `A` (execução automática) ou `B` (aprovação humana obrigatória) — **DA-07/R1**. `write` **sem** categoria declarada **não é registrada** (falha na inicialização) |
| `requires_approval` | ✅ | **Derivado** da categoria: `true` **somente** para `B`; `A` ⇒ `false`. Divergência entre `category` e `requires_approval` é falha de registro (DA-07/DA-08 — R1) |
| `input_schema` | ✅ | Tipos, campos obrigatórios, limites (ex.: `limit ≤ 50`, `quantity > 0`) |
| `output_schema` | ✅ | O que o modelo pode ver — **não** o payload inteiro da API |
| `handler` | ✅ | Chamada a **um** contrato C-0x; sem SQL, sem model |

**[RECOMENDAÇÃO — teste de arquitetura do registro]** Um teste percorre o diretório `Agents/Tools` e falha se: (a) alguma ferramenta não declarar `module`/`ability`; (b) algum `ability` não existir entre as 4 permitidas (`view/create/update/delete`); (c) alguma ferramenta importar model de L2/L3; (d) alguma ferramenta `write` estiver **sem `category`** declarada ou com `requires_approval` divergente da categoria (`A` ⇒ `false`, `B` ⇒ `true`); (e) a categoria declarada não constar da classificação aprovada em §5.2. **Isso é o que impede a ferramenta inventada.**

### 4.5 Montagem de contexto — o que entra e o que **não** entra

| Entra | Não entra |
|---|---|
| Empresa (id, nome), usuário (id, nome), papéis | `company_id` como campo manipulável pelo modelo |
| Lista de ferramentas **do usuário** (já filtrada por permissão) | Lista completa de ferramentas do sistema |
| Resumo da conversa (últimas N mensagens + fatos consolidados) | Histórico completo ilimitado |
| Dados **já consultados** por ferramenta (cliente, itens, custo) | Tabelas, dumps ou listagens indiscriminadas |
| Política de tom/idioma e limites de atuação | Credenciais, tokens, chaves, dados de outra empresa |

**[RECOMENDAÇÃO — limite e descarte]** Contexto tem **teto de itens e de caracteres**; ao estourar, descarta-se o **mais antigo**, preservando sempre: identidade, permissões, fatos consolidados (cliente atual, propostas em aberto) e a última mensagem. Sem teto explícito, custo e latência crescem de forma invisível.

**[INFERÊNCIA — vazamento entre empresas]** O maior risco de contexto não é tamanho, é **escopo**: um resumo de conversa reaproveitado entre empresas vazaria cliente de A para B. Mitigação obrigatória: contexto é **montado por turno** a partir de `company_id` da sessão/canal e **nunca** cacheado entre empresas.


### 4.6 Ciclo de um turno

**[RECOMENDAÇÃO]** Sequência fixa, com um único ponto de decisão de autonomia:

| # | Passo | Saída | Falha |
|---|---|---|---|
| 1 | Receber `POST /agents/turns` (ou mensagem do canal) | `turn_id`, `company_id`, `user_id` ou `channel_id` | `401`/`404` |
| 2 | **Verificar permissão do usuário** para o turno | — | `403` |
| 3 | Montar contexto (§4.5) | contexto com teto | — |
| 4 | Modelo escolhe ferramenta(s) do registro **filtrado** | plano | ferramenta inexistente → ignora e informa |
| 5 | `AutonomyPolicy` classifica cada passo **no backend** — Categoria **A** ⇒ `allow`; **B** ⇒ `require_approval`; **C** ou **sem classificação** ⇒ `deny` (DA-07/R1) | `allow`/`require_approval`/`deny` | `deny` → resposta de recusa |
| 6 | `ToolExecutor` valida schema e **revalida permissão** | resultado normalizado | `422`/`403` viram **dado** para o modelo, não erro 500 |
| 7 | Se `require_approval` | cria C-07 e devolve “aguarda aprovação” | `approval_id` no turno |
| 8 | Compor resposta (texto/estrutura) | resposta | fallback genérico |
| 9 | Persistir execução + `AuditLogService` (origin `agent`) | `agent_runs` | turno marcado como `audit_failed` |
| 10 | Enviar pelo canal (se vier de canal) | mensagem `queued` | retry (§6.7) |

**[INFERÊNCIA — o passo 6 é o mais importante do desenho]** Erro de ferramenta **não** pode virar 500: se a ferramenta falhar, o modelo precisa **saber** que falhou para responder honestamente (“não consegui consultar agora”). Transformar falha de ferramenta em exceção não tratada gera o pior comportamento possível: o agente inventa.

### 4.7 Limites de autonomia e escalonamento

| Situação | Comportamento | Base |
|---|---|---|
| Ferramenta `read` | Executa direto (com gate válido) | DA-07/DA-08 — R1 |
| Ferramenta `write` **Categoria A** (rotina previamente autorizada) | Executa **sem** aprovação individual, dentro das permissões concedidas | DA-07 — R1 |
| Ferramenta `write` **Categoria B** (compromisso comercial) | **Exige aprovação humana** vinculada ao payload | DA-07 — R1 |
| Operação **sem classificação** ou de **Categoria C** | **Bloqueada** (`deny`) — não gera pedido de aprovação | DA-07/DA-08 — R1 |
| Pedido de desconto, condição especial ou exceção | Encaminha para aprovação humana (é **B** por definição, enquanto não houver pré-autorização por empresa) | DA-07/DA-08 — R1; §5 |
| Pergunta fora do escopo do domínio | Recusa educada + oferece transferir | — |
| Cliente pede para falar com pessoa | Transfere imediatamente | §6.6 |
| Duas falhas consecutivas de ferramenta | Transfere para humano | [RECOMENDAÇÃO] |
| Assunto sensível (reclamação, cobrança, jurídico) | Transfere para humano | [RECOMENDAÇÃO] |

**[RECOMENDAÇÃO — escalonamento é estado, não mensagem]** `transferToHuman` grava `conversation.state = awaiting_human` e `assigned_user_id`, dispara notificação no produto e **desliga o agente** naquela conversa até reativação explícita. Sem isso, o agente continua respondendo por cima do humano — falha clássica e grave de confiança.

### 4.8 Persistência da execução

| Entidade | Campos essenciais | Retenção |
|---|---|---|
| `agent_runs` | `id`, `company_id`, `origin` (`ui`/`channel`), `user_id?`, `conversation_id?`, `status`, `started_at`, `finished_at`, `steps_count`, `error_code?` | Definir em §8.3 |
| `agent_run_steps` | `run_id`, `sequence`, `tool_name`, `mode`, `args_digest`, `result_status`, `duration_ms`, `approval_id?` | Idem |

**[RECOMENDAÇÃO — guardar digest, não conteúdo]** `args_digest` é hash/extrato dos argumentos, não o payload bruto. Motivo: o payload pode conter dado pessoal de cliente; a auditoria precisa provar **qual ferramenta** rodou e **com que resultado**, não arquivar conversa. Conteúdo de conversa fica em L5, com política própria (§8.3).

### 4.9 Observabilidade

| Métrica | Por que |
|---|---|
| Turnos por dia, por empresa | Custo e adoção |
| Ferramenta mais usada / mais recusada | Calibragem do registro |
| Taxa de `require_approval` | Aferir se a política está apertada ou frouxa |
| Taxa de erro por ferramenta | Detectar contrato quebrado |
| Latência p95 por turno | Percepção do cliente |
| Taxa de escalonamento | Qualidade do agente |
| Custo por turno | Sustentabilidade comercial |

**[RECOMENDAÇÃO]** Sem essas sete métricas não é possível julgar o agente — só “parece que funciona”. Elas devem nascer **com** o módulo, não depois.


### 4.10 Relação com o Super Agente atual (frontend)

| Hoje [FATO] | Depois [RECOMENDAÇÃO] |
|---|---|
| `SuperAgentAssistant.tsx` injeta 5 funções de leitura e `superAgentDemo.ts` responde por regras | As mesmas telas passam a chamar `POST /agents/turns`; o roteador determinístico vira **fallback de demonstração** |
| Contexto montado no navegador (`superAgent.ts`) | Contexto montado no **backend**; o navegador envia apenas a mensagem |
| Sem persistência de execução | `agent_runs` + auditoria |
| Sem ferramenta de escrita | Registro com `mode`/`requires_approval` |

**[INFERÊNCIA — não é reescrita]** A interface atual é preservada: gatilho flutuante, painel, voz e apresentação continuam. O que muda é **de onde vem a resposta**. Isso evita refazer UI já homologada em `GRAF-IA-DEMO-01/02/04A/04B/05`.

### 4.11 Determinismo e testabilidade

**[RECOMENDAÇÃO]** Três níveis de teste, sem chamar provedor de IA em suíte:

| Nível | O que testa | Como |
|---|---|---|
| **Ferramenta** | Schema, permissão, contrato, erro | Feature test direto no `ToolExecutor` com usuário real |
| **Política** | `allow`/`require_approval`/`deny` por ferramenta | Unit test na `AutonomyPolicy` |
| **Turno** | Fluxo completo com modelo **substituído** por dublê determinístico | Fake de `LlmClient` injetado no container |

**[INFERÊNCIA]** Sem o dublê de modelo a suíte fica não determinística, cara e dependente de rede — e o produto exige suíte verde como critério de entrega (231 testes / 3.908 asserções na última rodada registrada). Portanto: **nenhum teste de CI chama LLM**.

### 4.12 O que o agente **nunca** faz (lista fechada)

1. Executar escrita **Categoria B** sem aprovação humana, ou qualquer operação **sem classificação** declarada (tratada como **Categoria C** — DA-07/R1).
2. Criar, alterar ou descartar ficha técnica, versão, material, recurso ou operação.
3. Alterar preço de tabela, política de preço ou alçada.
4. Enviar proposta sem aprovação quando exigida (é **B** — DA-07/R1).
5. Consultar dado de outra empresa (contexto sempre por `company_id` da sessão/canal).
6. Revelar conteúdo interno: custo de produção, margem, nome de ferramenta, mensagem de erro técnica.
7. Prometer prazo de produção, disponibilidade ou desconto não aprovado.
8. Continuar respondendo depois de transferir para humano.
9. **Conceder a si mesmo permissão, ferramenta, categoria, alçada ou política** — nem por configuração, nem por parâmetro de chamada (DA-07/R1, requisito 3).
10. **Converter rascunho em compromisso comercial** (envio, aprovação, desconto, prazo) sem passar pela Categoria **B**.

---


## 5. Autorização e aprovação

### 5.1 Como a autorização funciona hoje (fato reconferido)

| Mecanismo | Comportamento confirmado | Consequência para o desenho |
|---|---|---|
| **Gate por rota** | `module.permission:{slug},{ability}`, com `ability ∈ {view, create, update, delete}` | Toda ferramenta nova precisa de um **par válido**; não existe gate por nome de ação |
| **Pré-condições do gate** | Usuário com `group_id`, `company_id > 0` e módulo `is_active`; senão **403** com mensagem genérica | Agente sem grupo/permissão **não** executa nada |
| **Verificação de papel** | `userCanAccessRole()`: papel do token (`abilities['role']`) ou do usuário; `superadmin` cobre `admin` | Um agente **não** herda papel de superadmin |
| **Herança de permissão** | `PermissionService::hasPermission` cai para a **permissão do módulo pai** quando não há linha específica | Permissão de `commercial` pode autorizar `commercial.catalog` por herança — detalhe que qualquer matriz nova precisa respeitar |
| **Escrita implica leitura** | `normalizePermissionFlags`: `can_create/can_update/can_delete` forçam `can_view = true` | Não é possível “criar sem ver” |
| **13 funcionalidades** | `users` 2, `settings` 2, `commercial` 3, `productive` 6 | Qualquer slug novo entra em `CoreModuleSeeder` + migration aditiva |

**[FATO — lacuna]** Os 403 do gate usam **duas** mensagens distintas: `Forbidden` (sem grupo/empresa/módulo inativo) e `Você não possui permissão para acessar esta funcionalidade.` (sem permissão). Nenhuma diz **qual** módulo/habilidade faltou. Para o agente isso é irrelevante (ele não deve expor detalhe ao cliente), mas para o humano em acompanhamento é ruim — registrado em §8.6 como melhoria opcional.

### 5.2 Mapeamento ferramenta → gate

**[RECOMENDAÇÃO]** Nenhuma ferramenta existe sem este mapeamento declarado (DA-06). Proposta inicial:

| Ferramenta | `module` | `ability` | `mode` | Categoria (DA-07/R1) | Aprovação |
|---|---|---|---|---|---|
| `commercial.customer_search` | `commercial.customers` | `view` | read | — | não |
| `commercial.customer_find` | `commercial.customers` | `view` | read | — | não |
| `commercial.catalog_search` | `commercial.catalog` | `view` | read | — | não |
| `commercial.catalog_item` | `commercial.catalog` | `view` | read | — | não |
| `commercial.price_suggest` | `commercial.pricing` | `view` | read | — | não |
| `commercial.opportunity_open` | `commercial.opportunities` | `create` | write | **A** | não (registro de oportunidade, não é compromisso) |
| `commercial.opportunity_log` | `commercial.opportunities` | `update` | write | **A** | não (registro de atividade / acompanhamento) |
| `commercial.quote_draft` | `commercial.quotes` | `create` | write | **A** | não (rascunho **não** é compromisso) |
| `commercial.quote_send` | `commercial.quotes` | `update` | write | **B** | **sim** (liberar envio de proposta comercial vinculante) |
| `production.cost_preview` | `productive.technical_sheets` | `view` | read | — | não |

**[FATO — DA-07/R1 aplicada ao registro]** `read` não tem categoria (não escreve); `write` **sempre** tem. Operações de **Categoria B** que **não** são ferramentas de agente nesta arquitetura: **aprovar** orçamento/proposta, conceder desconto não pré-autorizado, alterar preço/margem/condição comercial, assumir prazo ou condição contratual e converter proposta em pedido. `QuoteService::approve` (§3.8) exige `approval_id` de decisão **humana** e é sempre ato humano no produto (§5.8). Se alguma delas virar ferramenta em fase futura, entra como **B**, com aprovação obrigatória.

**[INFERÊNCIA — por que `cost_preview` é `read` e ainda assim restrito]** O custo é a informação mais sensível do produto: revela margem por subtração. Duas travas: (a) o gate é o **mesmo da ficha técnica** (quem não vê ficha não vê custo); (b) o agente **não** devolve custo ao cliente final — o texto de resposta é gerado a partir de `PriceSuggestion`, nunca de `CostSnapshot` (§4.12, item 6).

### 5.3 Regra: o agente não tem permissão própria

**[RECOMENDAÇÃO — invariante]** O agente executa **em nome de um usuário** (na interface) ou **em nome de um canal com usuário de serviço declarado** (no WhatsApp). Não existe “permissão do agente”:

| Origem do turno | Identidade efetiva | Permissões |
|---|---|---|
| Interface (`/agents/turns` com sessão) | Usuário autenticado | As do usuário |
| Canal (WhatsApp) | **Usuário de serviço** da empresa, definido na conta de canal | **Subconjunto explícito** — só `view` + ferramentas listadas na política do canal |

**[INFERÊNCIA — o risco real]** Um usuário de serviço com `update` genérico transformaria o bot em ferramenta de escrita irrestrita. Por isso o canal **não** recebe as 4 habilidades: recebe uma **lista de ferramentas permitidas** (§5.6) e apenas as habilidades que elas exigem.

**[RECOMENDAÇÃO — invariante R1, requisito 3]** O agente **não** cria, amplia nem concede permissão a si mesmo: não altera o próprio grupo, não adiciona habilidade, não declara categoria, não configura alçada, não edita a lista de ferramentas do canal e não cria ferramenta. Qualquer pedido nesse sentido — inclusive vindo do modelo ou do texto do cliente — é **Categoria C** (`deny`) e não gera aprovação. A única origem legítima de permissão é o núcleo (L1) operado por humano, e a única origem legítima de classificação é o registro declarativo (§4.4).

### 5.4 Por que o gate atual não resolve aprovação

| Gate atual responde | Aprovação responde |
|---|---|
| “Este usuário **pode** executar esta ação?” | “Esta **execução específica**, com **este payload**, está autorizada?” |
| Binário e permanente | Transitória, por caso, com valor e decisor |
| Sem valor, sem histórico de decisão | Valor, motivo, decisor, carimbo de tempo |
| Não distingue “10%” de “40%” | Distingue — é o **motivo** de existir |

**[RECOMENDAÇÃO]** São complementares e **nessa ordem**: o gate é pré-condição; a aprovação é decisão sobre o caso. Nunca se substitui um pelo outro.


### 5.5 Modelo de aprovação (L6)

| Entidade | Campos | Regra |
|---|---|---|
| `approval_requests` | `id`, `company_id`, `action`, `subject_type`, `subject_id`, `amount`, `status`, `requested_by`, `requested_at`, `origin`, `payload_fingerprint`, `reason_code`, `decided_by?`, `decided_at?`, `note?`, `expires_at?` | `company_id` sempre da sessão; `subject_*` opacos ao motor |
| `approval_decisions` | `id`, `approval_request_id`, `decision`, `decided_by`, `decided_at`, `note` | Trilha append-only — decisão não é editada, é refeita (nova linha com estado novo) |
| `approval_policies` | `id`, `company_id`, `action`, `threshold_amount`, `required_role`, `is_active` | **Alçada** — decisão de produto (§8.3) |

**[RECOMENDAÇÃO — por que trilha append-only]** Auditoria de aprovação deve mostrar “quem decidiu o quê, quando, com que informação”. `UPDATE` em decisão destrói essa garantia.

**[RECOMENDAÇÃO — requisito 4 da R1: aprovação vinculada à operação autorizada]** Toda aprovação é amarrada a **(ação, sujeito, payload)** — `action` + `subject_type`/`subject_id` + `payload_fingerprint` — e o `approval_id` resultante é gravado no passo do agente (`agent_run_steps.approval_id`, §4.8) e no registro de execução. Consequências: (a) aprovar “enviar a proposta 12 versão 2” **não** autoriza outra proposta, outra versão ou outro valor; (b) qualquer alteração no payload invalida a decisão (fingerprint divergente ⇒ `409`, nunca reexecução); (c) a trilha mostra quem pediu, quem decidiu, com qual informação e qual execução consumiu a aprovação. Aprovação de **Categoria B** nunca é convertida em permissão permanente — cada compromisso exige a sua.

### 5.6 Política de autonomia (porta)

| Situação | Resultado | Como |
|---|---|---|
| Ferramenta `read` com gate válido | `allow` | Fixo |
| Ferramenta `write` **Categoria A** com gate válido | `allow` | Classificação declarada (DA-07/R1) |
| Ferramenta `write` **Categoria B** | `require_approval` | Classificação declarada (DA-07/R1) — **sempre**, independentemente de valor |
| Ferramenta `write` **sem categoria declarada** | `deny` | **Bloqueio seguro** (DA-07/DA-08/R1) |
| Operação de **Categoria C** (tenant externo, ferramenta não registrada ou não permitida, contorno de aprovação) | `deny` | Fixo |
| Operação **B** com **pré-autorização explícita por empresa** (`approval_policies`, DP-E) e execução **dentro** do limite | `allow` | Configuração por empresa — **evolução prevista**, não implementada nesta fase |
| Operação **B** **acima** do limite pré-autorizado | `require_approval` | `approval_policies` |
| Ferramenta fora da lista do canal / fora das habilidades do usuário de serviço | `deny` | Política do canal |
| Usuário sem o gate | `deny` | Verificação do gate |
| Herança de permissão do módulo pai (§5.1) | **não** cria categoria nem pré-autorização | Só `module.permission` é herdado; categoria é declarada por ferramenta |

**[FATO — DA-08 preservada e subordinada à DA-07]** O default continua “sem configuração ⇒ aprovação humana”, e agora com um passo adiante de rigor: **sem classificação ⇒ bloqueio**. Como `approval_policies` **não existe** hoje (DP-E não decidida), **nenhuma** operação de Categoria B está pré-autorizada — nenhum valor, teto, percentual, margem ou prazo é presumido.

**[RECOMENDAÇÃO — requisito 2 aplicado]** A decisão **não** olha apenas a ferramenta: considera **tenant** (empresa da sessão ou da conta de canal), **identidade executora** (usuário da sessão ou usuário de serviço do canal), **operação** (ferramenta declarada no registro) e **contexto** (rascunho × enviado, valor × limite, dentro × fora da lista do canal). Nenhum desses quatro elementos vem do payload do modelo.

**[FATO — requisito 1: onde a decisão acontece]** Classificação e `deny` são resolvidos **no backend**, em `AutonomyPolicy` + `ToolExecutor` (§4.2, §4.6, passos 5–6). O modelo **não** recebe a categoria como instrução e não pode alterá-la: prompt não é mecanismo de autorização, e nenhuma decisão de autorização depende do fornecedor ou do modelo de IA.

**[FATO — requisito 5: limite explícito desta fase]** A configuração por empresa é **prevista**, não implementada. `approval_policies` é a **porta** (ação + limite + papel exigido) e é o ponto onde a política por empresa nascerá; o motor completo — múltiplos níveis de aprovação, delegação, matriz por papel, política por tipo de operação — **não** pertence a esta arquitetura (§5.12).

**[RECOMENDAÇÃO — a lista fechada do canal]** Conta de canal declara `allowed_tools[]`. Vazio = nenhuma ferramenta (bot não responde nada além de saudação/transferência). Lista explícita evita que uma ferramenta nova, criada depois, passe a valer automaticamente no WhatsApp — **falha de segurança silenciosa** que este desenho fecha por construção.

### 5.7 Proibições do motor de aprovação

| # | Proibição | Motivo |
|---|---|---|
| 1 | Autoaprovação (`requested_by == decided_by`) | Elimina o controle |
| 2 | Aprovação sem `payload_fingerprint` | Executaria payload mutável |
| 3 | Reuso de aprovação para outro `subject_id` | Escopo indefinido |
| 4 | Execução após `expires_at` | Decisão vencida |
| 5 | Duas execuções da mesma aprovação | Duplicidade financeira |
| 6 | Aprovação por usuário sem a habilidade de decidir | Bypass do gate |
| 7 | Aprovação por outro tenant | Violação de isolamento |
| 8 | **Concessão de permissão, categoria, alçada ou política pelo próprio agente** | Autoelevação de privilégio (DA-07/R1, requisito 3) |
| 9 | **Execução de operação não classificada “com aprovação”** | Aprovar o que não se classifica é contornar o controle — operação sem classificação é **Categoria C** |

### 5.8 Aprovação quando o pedido nasce no WhatsApp

**[INFERÊNCIA — o caso mais delicado do desenho]** O cliente pede desconto pelo WhatsApp; o agente **não pode** aprovar nem prometer. Fluxo correto:

| # | Passo |
|---|---|
| 1 | Agente cria C-07 com `amount`/`reason_code` e responde: “vou verificar com a equipe e retorno” |
| 2 | Dono/aprovador recebe **notificação no produto** (não no WhatsApp do cliente) |
| 3 | Aprova ou rejeita com a sessão dele — nunca pelo canal do cliente |
| 4 | Sistema executa (C-06) com fingerprint revalidado |
| 5 | Agente **retoma** a conversa com a resposta final |

**[RECOMENDAÇÃO]** A aprovação **não** trafega pelo canal do cliente. Motivo: link/token de aprovação em conversa de terceiro é vetor de vazamento e de engenharia social. Se a fase futura quiser aprovação por WhatsApp do **aprovador** (outro número, usuário do sistema), isso é **outro** canal e outra conta — não o do cliente.

### 5.9 Auditoria: o que precisa existir

| Evento | Registrado hoje? | Necessário |
|---|---|---|
| Escrita via API por humano | **Sim** (`AuditLogService::log`, `origin = 'api'` literal) | `origin = 'human'` |
| Escrita executada por agente | **Não** (nem existe agente) | `origin = 'agent'` + `agent_run_id` |
| Escrita executada por canal | **Não** | `origin = 'whatsapp'` (ou nome neutro do canal) |
| Aprovação solicitada/decidida | **Não** | Evento próprio com `approval_id` |
| Transferência para humano | **Não** | Evento próprio |
| **Leitura** de auditoria | **Não** (`grep 'audit-log' backend/` → 0 rotas) | `GET /api/v1/audit-log` |

**[FATO]** `AuditLogService::log()` fixa `'origin' => 'api'` (linha 34). Ampliar para parâmetro opcional com default `'api'` é **aditivo e retrocompatível** — não altera nenhuma chamada existente e não exige migration (a coluna `origin` já existe).

### 5.10 Pré-requisito: auditoria legível antes do agente que age

**[RECOMENDAÇÃO — ordem obrigatória]** `GET /api/v1/audit-log` (com escopo de empresa, filtros por entidade/período/origem e paginação por `DataGrid`) deve existir **antes** da primeira ferramenta de escrita do agente. Três razões:

1. **Verificação**: sem leitura não há como provar, em homologação, que o agente gravou o que disse que gravou.
2. **Contenção**: quando houver incidente, a primeira pergunta é “o que o bot fez nas últimas duas horas?”.
3. **Confiança**: aprovador precisa ver o histórico da própria decisão.

**[INFERÊNCIA]** Ordem prática de implementação: (a) ampliar `origin`; (b) criar a rota de leitura; (c) só então ligar ferramentas de escrita. Inverter isso produz agente que grava sem trilha observável — estado inaceitável em produto multiempresa.

### 5.11 Matriz de decisão resumida

| Ação | Categoria (DA-07/R1) | Quem solicita | Quem decide | Executa |
|---|---|---|---|---|
| Consultar cliente/catálogo/custo | — (leitura) | Agente (usuário ou canal) | — (gate) | Agente |
| Registrar mensagem, histórico de atendimento, atividade, acompanhamento ou pendência | **A** | Agente | — (gate + categoria) | Agente |
| Abrir/registrar oportunidade | **A** | Agente | — (gate + categoria) | Agente |
| Criar rascunho de proposta | **A** | Agente | — (gate + categoria) | Agente |
| Aprovar orçamento/proposta | **B** | Humano no produto | Aprovador com `commercial.approvals,update` | Humano — **não é ferramenta de agente** |
| Enviar proposta (compromisso vinculante) | **B** | Humano **ou** agente | Aprovação obrigatória | Humano ou agente após `approved` |
| Aplicar desconto não pré-autorizado | **B** | Humano ou agente | Aprovador com `commercial.approvals,update` | Quem executou a proposta, após `approved` |
| Alterar preço, margem ou condição comercial | **B** | Humano | Aprovador (`commercial.pricing,update` para gravar) | Humano |
| Assumir prazo ou condição contratual | **B** | Humano (ou agente, com aprovação) | Aprovação obrigatória | Após `approved` |
| Converter proposta em pedido (quando for compromisso não autorizado) | **B** | — (fora de escopo: não existe pedido/OS — **P-10**) | — | — |
| Transferir para humano | — | Agente | — | Sistema |
| Qualquer operação **sem classificação** | **C** | — | — | **Nada executa (`deny`)** |

### 5.12 Fronteira entre autonomia operacional e compromisso comercial (R1)

**[RECOMENDAÇÃO — critério de classificação]** Uma operação é **Categoria A** quando o pior resultado de executá-la é **informação registrada, corrigível sem efeito para terceiros**; é **Categoria B** quando o resultado **cria obrigação, expectativa de preço ou promessa de prazo perante o cliente**, ainda que reversível no sistema. Esse é o teste que a SPEC de cada ferramenta deve aplicar — e ele vem antes de qualquer conveniência do agente.

| Par que ilustra a fronteira | **A** (registro) | **B** (compromisso) |
|---|---|---|
| Proposta | Criar/editar **rascunho** (`quote_draft`) | **Enviar** (`quote_send`) — documento vinculante |
| Aprovação | Registrar o **pedido** de aprovação (C-07) | **Decidir** a aprovação |
| Preço | **Sugerir** preço internamente (`price_suggest`) | **Aplicar** desconto, alterar tabela/política, afirmar preço com compromisso ao cliente |
| Prazo | Registrar acompanhamento sobre prazo | **Assumir** prazo de produção ou entrega |
| Atendimento | Registrar mensagem e histórico | Prometer condição especial ou exceção |

**[FATO — como a classificação é declarada nesta fase]** A categoria é **código declarado no registro de ferramentas** (§4.4), revisada em PR — **não** é dado editável em banco, tela de configuração ou parâmetro de chamada. Isso é deliberado: enquanto não existir política por empresa (requisito 5), categoria configurável seria porta aberta para “promover” uma operação de B para A sem revisão.

**[FATO — o que fica fora desta revisão]** (a) motor completo de políticas (níveis, delegação, matriz por papel); (b) interface de configuração de alçadas por empresa; (c) classificação automática por modelo de IA; (d) classificação inferida de permissão herdada de módulo (§5.1); (e) qualquer “aprovação antecipada” genérica que valha para mais de uma operação.

**Critérios de aceite que a correção R1 impõe às fases futuras:** (1) ferramenta `write` sem categoria **não** inicializa o registro; (2) ferramenta de Categoria **A** executa com gate válido e **sem** criar `approval_request`; (3) ferramenta de Categoria **B** **sempre** cria `approval_request` com fingerprint e **não** executa antes de `approved`; (4) operação sem classificação ou de Categoria **C** resulta em `deny` **sem** pedido de aprovação; (5) nenhuma execução altera permissão, categoria, alçada ou lista de ferramentas do canal; (6) toda decisão de autorização é provada por teste de feature **no backend**, sem chamar provedor de IA.

---


## 6. Arquitetura do canal WhatsApp

### 6.1 Princípio: o canal é transporte, não domínio

**[RECOMENDAÇÃO — DA-05]** WhatsApp é **um** canal entre outros (hoje o prioritário). O produto conhece **`ChannelAdapter`**, não “WhatsApp”:

| O canal faz | O canal **não** faz |
|---|---|
| Recebe, valida assinatura, normaliza payload | Calcular preço, margem ou desconto |
| Resolve empresa e conta de canal | Decidir proposta |
| Identifica interlocutor (telefone → cliente) | Guardar regra comercial |
| Persiste conversa e mensagem | Conhecer nome de ferramenta |
| Enfileira e entrega resposta | Aprovar nada |
| Transfere para humano | Falar com tabela de L2/L3 |

**[INFERÊNCIA — o teste do desenho]** Se amanhã entrar Instagram DM ou Telegram, o que muda deve ser **um arquivo novo** (adaptador) e **zero** linhas de domínio comercial. Se isso não se sustentar na implementação, o desenho foi violado.

### 6.2 Componentes e fronteira

| Componente | Papel | Depende de |
|---|---|---|
| `Channels/ChannelAccount` | Conta de canal por empresa: provedor, credenciais (referência), número, política de ferramentas, usuário de serviço | L1 |
| `Adapters/*Adapter` | Implementação de `ChannelAdapter`: `verify()`, `parseInbound()`, `send()`, `mapStatus()` | **Externo** |
| `Webhooks/InboundController` | Recebe, verifica e **enfileira** (resposta 200 imediata) | Adapter + L1 |
| `Conversations/ConversationService` | Estados, atribuição, transferência | L1 |
| `Messages/MessageRepository` | Persistência e idempotência por `external_id` | L1 |
| `Jobs/ProcessInboundMessage` | Orquestra: identificar → turno do agente → enfileirar resposta | **L4** (contrato de turno) |
| `Jobs/SendOutboundMessage` | Entrega com retry/backoff e dead-letter | Adapter |

**[RECOMENDAÇÃO — porta `ChannelAdapter`]** Quatro métodos bastam: `verify(Request): bool`; `parseInbound(Request): InboundMessage`; `send(ChannelAccount, OutboundMessage): SendResult`; `mapStatus(array $providerPayload): string`. **Nenhum** método de negócio.

### 6.3 Ingress: o webhook

| # | Passo | Regra |
|---|---|---|
| 1 | Rota `POST /api/v1/channels/{channel}/webhook` | **Sem** `module.permission` (§3.12) |
| 2 | Resolver conta de canal **ativa** | Inexistente/inativa → **404** e descarte (não revela existência) |
| 3 | `verify()` com segredo da conta | Falha → **401**, nada é processado |
| 4 | `parseInbound()` | Payload inválido → **422**, nada é enfileirado |
| 5 | Gravar mensagem com `external_id` | Duplicada → **200** e **não** enfileira novo turno |
| 6 | Enfileirar `ProcessInboundMessage` | — |
| 7 | Responder **200 imediatamente** | Provedor não espera o agente |

**[INFERÊNCIA — por que 200 antes de processar]** Provedores reenviam quando a resposta demora ou falha. Processar dentro do webhook criaria fila de reentrega, duplicidade de turno e custo de IA repetido. 200 rápido + fila é o único desenho estável.

### 6.4 Resolução da empresa — o ponto mais crítico

**[RECOMENDAÇÃO]** A empresa é resolvida **antes** de qualquer outro passo, e somente por **conta de canal**:

| Fonte | Aceita? | Motivo |
|---|---|---|
| Conta de canal identificada pela rota + segredo | **Sim** | Único vínculo confiável |
| Número de destino da mensagem → conta | **Sim**, como parte da conta | Resolve o caso de número compartilhado |
| `company_id` no corpo do webhook | **Nunca** | Payload de terceiro |
| Telefone de origem | **Nunca** | É do cliente; pode existir em duas empresas |
| Cabeçalho customizado | **Nunca** | Falsificável |

**[INFERÊNCIA — número compartilhado × dedicado]** Se **um número** atende várias empresas, a conta de canal precisa ser resolvida por combinação (número + segredo distinto por tenant) **ou** por regra de roteamento explícita. É decisão de produto não tomada (§8.3). O desenho suporta os dois — mas a **regra** precisa ser decidida antes da SPEC do canal.

**[RECOMENDAÇÃO]** Enquanto não houver decisão, o caminho seguro é **um número por empresa**. Número compartilhado é o cenário de maior risco de vazamento entre tenants e não deve ser implementado por suposição.


### 6.5 Identificação do interlocutor

| Situação | Comportamento |
|---|---|
| Telefone corresponde a `customer_contacts.phone` ou `customers.phone` **da empresa do canal** | `conversation.customer_id` preenchido; estado `identified` |
| Telefone existe em **outra** empresa | **Não** vincula — tratado como novo, na empresa do canal |
| Sem correspondência | `customer_id` nulo; agente pergunta o nome e oferece cadastro |
| Cliente informa CPF/CNPJ na conversa | Busca por `document` (só dígitos) → se achar, **confirma** antes de vincular |

**[RECOMENDAÇÃO — nunca vincular por aproximação]** Nome parecido, DDD parecido ou “cliente que já falou antes” **não** são identidade. Vínculo errado mistura histórico comercial de duas pessoas — dano irreversível na percepção do cliente.

**[FATO]** `customers.phone` e `customer_contacts.phone` são campos livres: **não há** normalização nem índice por dígitos hoje. A comparação exige normalizar na consulta; criar coluna/índice normalizado é decisão de implementação da SPEC do canal (**migration aditiva** em `migrations-core`).

### 6.6 Fluxo completo de uma mensagem

| # | Etapa | Componente | Falha tratada |
|---|---|---|---|
| 1 | **Recebida** | Webhook + adapter | 401/404/422 sem processamento |
| 2 | **Persistida** | `MessageRepository` (idempotente) | duplicata → 200 sem novo turno |
| 3 | **Empresa resolvida** | `ChannelAccount` | sem conta → descarte |
| 4 | **Interlocutor identificado** | C-01 `findByPhone` | sem match → conversa sem cliente |
| 5 | **Contexto montado** | L4 `ContextBuilder` (conversa + cliente + permissões do usuário de serviço) | teto de itens |
| 6 | **Turno do agente** | L4 `TurnRunner` | falha de ferramenta → resposta honesta |
| 7 | **Ferramentas** | C-01/C-02/C-04 (read) e C-05/C-06 (write → aprovação) | `deny` → recusa educada |
| 8 | **Resposta** | L5 `reply()` → `SendOutboundMessage` | falha → retry/backoff |
| 9 | **Transferência** | `transferToHuman()` | agente desligado na conversa |

**[RECOMENDAÇÃO — primeira resposta em segundos, não em minutos]** O usuário do WhatsApp espera resposta quase imediata. Se o turno passar de um limite (a definir), enviar mensagem intermediária (“já estou verificando”) — sem prometer prazo nem valor. Isso impacta o contrato: `reply()` precisa aceitar envio **sem** encerrar o turno.

### 6.7 Entrega, falha e reprocessamento

| Situação | Comportamento | Evidência |
|---|---|---|
| Provedor lento/instável | Retry exponencial (3–5 tentativas) no job | `status = queued` → `sent` |
| Falha definitiva | `failed` + alerta no produto (não silencioso) | Visível na lista de conversas |
| Reentrega do provedor (duplicata) | `external_id` único → devolve existente | Nenhum turno novo |
| Mensagem fora de ordem | Ordenar por `received_at` do provedor, não por chegada | Conversa coerente |
| Webhook com payload novo do provedor | Adapter ignora campos desconhecidos | Não quebra |
| Fila parada | `failed` com motivo `queue_unavailable` | Diagnóstico rápido |

**[RECOMENDAÇÃO — dead-letter explícito]** Mensagem que esgota retry vai para tabela de dead-letter, nunca é apagada. Sem isso, “o cliente disse que não recebeu” torna-se irrespondível.

### 6.8 Mídia

| Tipo | Tratamento proposto |
|---|---|
| Texto | Fluxo normal |
| Imagem/PDF (ex.: pedido do cliente) | Salvar referência (não o binário no banco), marcar mensagem como `has_media`, agente **não** interpreta conteúdo na fase inicial |
| Áudio | Fase futura (transcrição) — fora do escopo desta arquitetura |
| Localização/contato | Persistir, não usar |

**[RECOMENDAÇÃO]** Interpretar mídia é **outro** contrato (extração) e outro custo. Misturar isso no canal faria o módulo de comunicação depender de IA de visão/áudio. Fica explicitamente fora.

### 6.9 Conformidade e privacidade

| Exigência | Encaminhamento |
|---|---|
| Base legal e aviso de atendimento automatizado | **Decisão de produto** (§8.3) — o agente precisa poder dizer que é assistente virtual |
| Retenção de conversa | **Decisão de produto** (§8.3) |
| Exclusão a pedido do titular | Exige rotina de expurgo por cliente — **não** existe hoje |
| Dado sensível em conversa | Política de “não solicitar”: o agente não pede dado sensível |
| Segredo do provedor | Guardado como referência a variável de ambiente, **nunca** em tabela versionada |

**[INFERÊNCIA]** O produto hoje **não** tem rotina de expurgo por titular em nenhuma entidade. O canal é o primeiro ponto em que dado pessoal entra por iniciativa do titular — por isso a política de retenção precisa ser decidida **antes** do canal entrar em produção, não depois.

### 6.10 Estados da conversa

`new` → `identified` → `agent_active` → (`awaiting_human` → `human_active`) → `closed`

| Transição | Gatilho |
|---|---|
| `new` → `identified` | Telefone reconhecido |
| `identified`/`new` → `agent_active` | Primeiro turno do agente |
| `agent_active` → `awaiting_human` | Pedido do cliente, falha repetida ou assunto sensível |
| `awaiting_human` → `human_active` | Humano assume |
| `human_active` → `agent_active` | Humano devolve ao agente (explícito) |
| qualquer → `closed` | Inatividade ou encerramento |

**[RECOMENDAÇÃO]** `human_active` bloqueia o agente. Reativar é ato explícito do humano — nunca automático por timeout.

### 6.11 Lista fechada: o que o canal **não** faz

| # | Proibição | Motivo |
|---|---|---|
| 1 | Decidir tenant por dado do payload | §6.4 |
| 2 | Vincular cliente por aproximação | §6.5 |
| 3 | Calcular ou inventar preço | §7.1 |
| 4 | Aprovar desconto | §5.8 |
| 5 | Enviar proposta sem custo válido | §7.4 |
| 6 | Chamar L3 diretamente | §2.3 |
| 7 | Executar ferramenta fora da lista da conta | §5.6 |
| 8 | Falar com o banco fora dos serviços de L1/L2 | §6.2 |
| 9 | Reprocessar duplicata como turno novo | §6.7 |
| 10 | Reativar o agente sozinho após atendimento humano | §6.10 |
| 11 | Interpretar mídia na fase inicial | §6.8 |
| 12 | Guardar segredo do provedor em tabela versionada | §6.9 |

---


## 7. Precificação e integração com custos

### 7.1 A porta de custo, e o que ela **não** decide

**[RECOMENDAÇÃO — DA-02]** A camada de preço consome **um** contrato (C-03) e produz **um** contrato (C-04). Nada mais:

| Pergunta | Quem responde |
|---|---|
| Quanto custa produzir este lote? | **L3** (`TechnicalSheetCostService`) — intocado (P-01) |
| O custo está confiável? | **L3** (`ready`/`blockers` de R-16 + D-2) |
| Qual o preço? | **L2** (`PricingPolicy`) |
| O preço exige aprovação? | **L6** (`ApprovalPolicy`) |
| O preço pode ser dito ao cliente? | **L4/L5** (texto de resposta) |
| Margem, desconto, despesa e condição comercial entram no preço? | **Decisão de produto** — não respondida por esta arquitetura (DA-03/R1, **§7.9**) |

### 7.2 Entrada do preço — a forma exata do custo

**[FATO]** O motor devolve `totals` com `materials`, `time`, `setup`, `setup_stage`, `setup_resource`, `outsourced`, `total` e `unit_cost`. A camada de preço **usa apenas**:

| Campo | Uso |
|---|---|
| `totals.total` | Custo do lote solicitado |
| `totals.unit_cost` | Custo unitário |
| `quantity` | Quantidade usada como base |
| `base_unit` | Unidade da quantidade |
| `setup_batches` | Número de lotes (informativo para a proposta) |

**[RECOMENDAÇÃO]** `stages[]` **não** entra na precificação (§3.5). `setup_stage`/`setup_resource` são usados **somente** para exibição interna e para explicar um preço que pareça alto — nunca para compor a fórmula.

### 7.3 Unidade: onde o erro de dimensão acontece

**[INFERÊNCIA — o risco mais concreto desta integração]** O produto tem **dois** vocabulários de unidade:

| Vocabulário | Onde vive | Exemplo |
|---|---|---|
| Comercial | `CatalogItem::UNITS` | `thousand` = Milheiro |
| Dimensional (ficha) | `UnitVocabulary` | milheiro ↔ unidade via fator |

Se a camada de preço multiplicar custo unitário por quantidade na unidade **comercial** e a ficha usar **outra** unidade base, o preço sai errado por fator 1.000 — erro silencioso e caro.

**[RECOMENDAÇÃO — regra única]** O preço é calculado sobre a **mesma quantidade e unidade** enviadas a C-03. `commercial_quantity` (devolvido pelo motor) é usado **apenas** para exibição (“R$ X por milheiro”), nunca como base de conta. A SPEC de precificação deve incluir teste explícito de conversão com fator ≠ 1.

### 7.4 Snapshot de custo na proposta

| Decisão | Regra |
|---|---|
| O que é congelado | `totals` relevantes + `quantity` + `base_unit` + `technical_sheet_version_id` + `calculated_at` |
| Por quê | Custo muda quando material muda; proposta enviada não pode mudar de custo depois |
| Onde | Na **versão da proposta** (não no item, não na proposta “viva”) |
| Recalcular? | **Não** — recálculo é nova versão da proposta |
| Se o custo estava bloqueado | Proposta **não** pode ser enviada sem custo válido (`pricing.cost_unavailable`) |

**[RECOMENDAÇÃO]** Guardar `technical_sheet_version_id` no snapshot é o que permite, meses depois, responder “de onde veio este preço”. Sem esse campo a proposta é um número sem origem.

### 7.5 O que é decisão de produto e o que é decisão técnica

| Item | Natureza | Situação |
|---|---|---|
| Contrato `PricingPolicy` | Técnica | Definido aqui |
| Interface de precificação (contract, estados, erros, snapshot, portas) | Técnica | Definido aqui — especificável **sem** implementar as regras (DA-03/R1) |
| Fórmula de preço (markup × margem × tabela) | **Produto** | **Não decidido** (§8.3) |
| Base da margem (sobre custo ou sobre venda) | **Produto** | **Não decidido** — muda o número em casos idênticos |
| Arredondamento comercial (psicológico, faixa, centavos) | **Produto** | **Não decidido** — nenhum arredondamento presumido |
| Margem mínima / piso de venda | **Produto** | **Não decidido** — nenhum piso presumido (DA-03/R1) |
| Despesas na formação do preço (fixas, financeiras, tributárias) | **Produto** | **Não decidido** — nenhum percentual presumido (DA-03/R1) |
| Alçada de desconto | **Produto** | **Não decidido** |
| Condição comercial (prazo, parcelamento, frete, tabela diferenciada) | **Produto** | **Não decidido** (DA-03/R1) |
| Tabela de preço por cliente/segmento/volume | **Produto** | **Não decidido** |
| Vigência de tabela/política | **Produto** | **Não decidido** |
| Proibir venda abaixo do custo (`is_below_cost`) | **Produto** | **Recomendação** da arquitetura (§7.6) — **não decidida**, não implementada até aprovação |

**[RECOMENDAÇÃO — o que a implementação entrega sem a decisão]** `PricingPolicy` (porta), estrutura de tabela de preço, snapshot, `is_below_cost` e exigência de aprovação. Ou seja: **toda a mecânica** pronta e a **política pendente** — sem `PricingPolicy` aprovada, `suggest` responde `422 pricing.policy_missing` (§3.6). **Não** existe política “default” com markup, margem ou percentual inventado: inventar margem “razoável”, percentual de despesa ou arredondamento seria decisão de negócio disfarçada de código (DA-03/R1; §7.9).


### 7.6 Guarda contra preço degenerado

| Situação | Comportamento proposto |
|---|---|
| Preço calculado ≤ 0 | `422 pricing.invalid_result` — nunca gerar proposta |
| Preço < custo | `is_below_cost = true` + **aprovação obrigatória** |
| Custo bloqueado (C-03 com `ready = false`) | Não sugere preço; informa o bloqueio e o que corrigir |
| Política ausente | `422 pricing.policy_missing` |
| Custo mudou desde o snapshot | Nova versão da proposta; `sent` permanece imutável |
| Quantidade ≤ 0 | `422` (mesma regra do motor) |

**[INFERÊNCIA]** Vender abaixo do custo **sem** sinalizar é o erro mais caro possível neste domínio, porque escala com o volume. A sinalização não pode ser um aviso visual: precisa ser um **estado** que exige aprovação.

**[FATO — R1: o que é fato e o que é decisão]** `is_below_cost` **calcula** o fato (preço < custo). **Bloquear** é decisão de produto **não tomada** (§7.5, §8.3 — DP-C). Até a decisão, o estado é **sinalizado** e o envio da proposta permanece **Categoria B** (aprovação humana obrigatória, §5.11) — o que já impede venda abaixo do custo sem consentimento explícito, **sem** presumir piso, margem, limite ou percentual.

### 7.7 E-01 — por que a homologação **numérica** está impedida

| Fato | Consequência |
|---|---|
| As **5** versões ativas de ficha usam **4** materiais distintos | Amostra insuficiente para provar aritmética em cenários variados |
| **Todos** os 4 materiais têm `reference_cost = 0.0000` | O motor bloqueia por **D-2** (`material.zero_cost`) antes de calcular |
| O único material custeado (`HML-BASE01`, R$ 1,8590) **não é usado** por nenhuma versão ativa | Nenhum caminho ativo chega à aritmética |

**Classificação: bloqueio de base de dados, não de arquitetura.** Nenhum desenho desta etapa remove o bloqueio, e nenhum deve — o motor está correto ao recusar custo zero (D-2 é decisão aprovada em `GRAF-BASE-04.C1`).

**[RECOMENDAÇÃO — E-01 e o Comercial]** O Comercial **herda** o bloqueio: sem custo válido, `PricingService` devolve `pricing.cost_unavailable` e nenhuma proposta nasce. Isso é **correto** e deve ser provado em teste, não contornado. Para homologar a precificação numericamente é indispensável **autorizar custo de um material vinculado** a uma versão ativa — ação de produto, fora desta etapa.

**[INFERÊNCIA — sequência que evita retrabalho]** Se a SPEC de precificação (B1) iniciar antes de E-01 ser resolvido, ela será homologada apenas no ramo “bloqueado”. Recomendação: tratar E-01 como **pré-condição de homologação** de B1, sem bloquear o desenvolvimento do contrato.

### 7.8 Custo de oportunidade: o que **não** foi proposto

| Alternativa | Por que **não** |
|---|---|
| Guardar preço calculado no `CatalogItem` | Duas verdades sobre preço (item × proposta) e preço varia por quantidade |
| Criar tabela de “custo histórico” no Comercial | Duplicaria o motor (contra P-01); snapshot na proposta cobre a necessidade |
| Recalcular preço ao abrir a proposta enviada | Quebraria a imutabilidade do documento comercial |
| Colocar margem em campo do material (L3) | Contaminaria o domínio gráfico com política comercial (§2.3 proíbe L3 → L2) |
| Reaproveitar `TechnicalSheetCostService` para soma comercial | Mistura responsabilidades e arrisca regressão de 108 asserções homologadas |

### 7.9 Limites explícitos da política de precificação (DA-03 — revisão R1)

**[FATO — separação preservada]** Três camadas distintas, que **não** se misturam em nenhum ponto do desenho:

| Camada | O que é | Dono | Não pode |
|---|---|---|---|
| **Custo técnico** | Aritmética de produção do lote (materiais, tempo, preparação, terceirizado) | **L3** — `TechnicalSheetCostService` (P-01) | Receber margem, desconto, despesa ou preço |
| **Formação de preço comercial** | Transformação de custo em preço de venda declarado (política, tabela, vigência) | **L2** — `PricingPolicy` / `PricingService` (C-04) | Recalcular custo, alterar o motor, inventar parâmetro |
| **Descontos, margens, despesas e condições comerciais** | Parâmetros e exceções que alteram o preço praticado | **Decisão de produto** (Gerente) + `approval_policies` para o que excede limite (DP-E) | Ser **presumidos** por implementação, seed, exemplo, teste ou valor “razoável” |

**[FATO — o que a R1 registra expressamente]**

1. **Nenhuma fórmula comercial é presumida** — nem markup sobre custo, nem margem sobre venda, nem proporção fixa, nem fórmula “combinada”.
2. **Nenhum parâmetro é inventado** — margem mínima, piso de venda, percentual de despesas (fixas, financeiras, tributárias), arredondamento, faixa “psicológica” e vigência: **todos** permanecem indefinidos até decisão formal.
3. **Parâmetros comerciais dependem de definição e aprovação do Gerente** — registrados em §8.3 (DP-A..DP-F e DP-L/DP-M) e em §10.3.
4. **A interface de precificação pode ser especificada arquiteturalmente sem implementar as regras** — contract, estados, erros, snapshot e portas existem; a política entra como implementação de `PricingPolicy` quando aprovada (§7.5).
5. **A homologação funcional de precificação depende dessas definições** — sem política aprovada, B1 é homologável apenas nos ramos de **bloqueio** (`pricing.policy_missing`, `pricing.cost_unavailable`, `pricing.invalid_result`) e de **integridade** (unidade, snapshot, isolamento por empresa) — **nunca** no número final.

**[INFERÊNCIA]** Sem o item 5 escrito, existiria a tentação de “homologar com uma margem de exemplo”. Um número de exemplo homologado vira, na prática, o número de produção — e a decisão de negócio passa a ter sido tomada por omissão.

---


## 8. Riscos, lacunas e decisões pendentes

### 8.1 Riscos herdados do diagnóstico (A-01..A-12) e como este desenho os trata

| ID | Risco | Tratamento nesta arquitetura | Onde é verificado |
|---|---|---|---|
| A-01 | Preço tratado como campo do motor de custo | L3 **não** ganha preço; `PricingPolicy` vive em L2 (§7.1) | Não-regressão de `TechnicalSheetCostCalculationTest` |
| A-02 | Entidade nova sem filtro de empresa | T-1 (`company_id` como 1º argumento) + teste de isolamento por entidade (§3.13) | Suíte de feature de cada SPEC |
| A-03 | Escrita do agente sem aprovação | Classificação **A/B/C obrigatória** (DA-07/R1) + **sem classificação ⇒ bloqueio**; `ApprovalGate` mantém `require_approval` como default da Categoria B (DA-08, §5.6) | Teste de bloqueio por ferramenta **e** por categoria |
| A-04 | Vazamento entre empresas no canal | Empresa resolvida por conta de canal, **antes** de tudo (§6.4) | Teste de ingress com dois tenants |
| A-05 | Contrato de catálogo quebrando ficha/custo | C-02 é **somente leitura**; nenhum contrato de `Catalog` muda | `TechnicalSheetCostCalculationTest` + `TechnicalSheetsModuleTest` |
| A-06 | Agente falando com cinco serviços | C-09 (`CommercialToolRegistry`) como único ponto de exposição | Teste de que o registro é a única porta |
| A-07 | Auditoria ilegível | `GET /api/v1/audit-log` **antes** da primeira ferramenta de escrita (§5.10) | Teste de leitura com filtro e escopo |
| A-08 | `token.abilities['role']` é instantâneo do login | Agente lê papel do **banco** (padrão `EnsureCompanyAdmin`) | Teste de mudança de papel durante a sessão |
| A-09 | Homologação numérica impedida (D-2) | Registrado como **E-01**, pré-condição de homologação (§7.7) | Roteiro CDP com custo real |
| A-10 | Confusão `clients` × `customers` | C-01 expõe **apenas** `customers`; `clients` legado é proibido | Revisão + teste de ausência de uso |
| A-11 | Sem runner de teste de frontend | Homologação de UI por roteiro CDP (padrão do repositório) | Evidência em `docs/reports/evidence/` |
| A-12 | WhatsApp antes de preço/aprovação | Ordem do faseamento: B6 depois de B1–B5 (§9) | Revisão do faseamento |

### 8.2 Riscos novos identificados **neste** desenho

| ID | Risco | Gravidade | Mitigação desenhada |
|---|---|---|---|
| **B-01** | Fórmula de preço inventada pela implementação | **Alta** | **Nenhuma política default** (DA-03/R1): sem `PricingPolicy` aprovada ⇒ `422 pricing.policy_missing`; decisão em §7.9 e §8.3 |
| **B-02** | Erro de dimensão de unidade no preço (fator 1.000) | **Alta** | §7.3: preço na mesma unidade enviada a C-03 + teste de fator ≠ 1 |
| **B-03** | Aprovação autoaprovada ou reaproveitada | **Alta** | 9 proibições (§5.7) + fingerprint + vínculo ação/sujeito/payload (§5.5) + teste dedicado |
| **B-04** | Aprovação trafegando pelo WhatsApp do cliente | **Alta** | §5.8: aprovação só no produto, nunca no canal do cliente |
| **B-05** | Número compartilhado entre empresas no canal | **Alta** | §6.4: um número por empresa até decisão explícita |
| **B-06** | Vínculo de cliente por aproximação (telefone/nome) | **Alta** | §6.5: só correspondência exata normalizada, com confirmação |
| **B-07** | Proposta enviada mudando de custo depois | **Alta** | Snapshot na versão + imutabilidade de `sent` (§7.4) |
| **B-08** | Dead-letter silenciosa / mensagem perdida | Média | Tabela explícita + estado `failed` visível (§6.7) |
| **B-09** | Custo de IA por mensagem sem visibilidade | Média | `agent_runs` com tokens/duração + orçamento por canal — **métrica obrigatória** |
| **B-10** | Ferramenta nova entrando em produção sem revisão de segurança | Média | Lista fechada por canal + `CommercialToolRegistry` único |
| **B-11** | Auditoria com `origin` genérico (`api`) em ação de agente | Média | `origin` parametrizável com default `'api'` (§5.9) |
| **B-12** | Expurgo de conversa inexistente × LGPD | Média | Retenção e expurgo decididos **antes** do canal |
| **B-13** | Agente concedendo permissão, categoria, alçada ou política **a si mesmo** | **Alta** | Categoria declarada em código revisado em PR (§4.4, §5.12) + invariante §5.3 + proibições 8/9 (§5.7) + teste de elevação de privilégio |
| **B-14** | Operação nova classificada “por analogia” e executada sem aprovação | **Alta** | Categoria declarada **por ferramenta** (§4.4); **sem classificação ⇒ `deny`** (§5.6); teste de arquitetura do registro |

**[FATO — B-13 e B-14 nasceram da R1]** São riscos de **controle**, não de decisão ausente: nascem justamente de uma autonomia mal delimitada. Ambos estão fechados por construção — classificação obrigatória por ferramenta, revisada em PR, e `deny` por omissão.

**[INFERÊNCIA — os riscos altos têm a mesma natureza]** B-01, B-03, B-04, B-05 e B-06 são todos **decisão ausente preenchida por suposição**. Cada um está fechado por construção: existe uma regra segura que **não exige** nova decisão para ser adotada. O que ainda depende do Gerente/PM está em §8.3.


### 8.3 Decisões de produto **não tomadas** (bloqueiam escopo, não o começo)

| # | Decisão | Por que importa | Bloqueia qual fase |
|---|---|---|---|
| **DP-A** | **Fórmula de preço**: markup sobre custo × margem sobre venda × tabela fixa × combinado | Muda o número em casos idênticos; sem ela, só a mecânica pode ser entregue | Homologação de **B1** |
| **DP-B** | **Base da margem**: sobre custo ou sobre venda | Duas fórmulas “corretas” com resultados diferentes | **B1** |
| **DP-C** | **Piso de venda**: proibir abaixo do custo? | Vender abaixo do custo escala o prejuízo | **B1** — recomendação da arquitetura (§7.6); **não implementada** até decisão |
| **DP-D** | **Arredondamento comercial** (centavos, faixa, psicológico) | Valor “bonito” × valor exato muda a proposta | **B1** |
| **DP-E** | **Alçadas de desconto** (quem aprova qual valor) | Define a tabela `approval_policies` | **B3** |
| **DP-F** | **Tabela de preço por cliente/segmento/volume** | Se existir, B1 deixa de ser “uma margem” e vira “N tabelas” | **B1** |
| **DP-L** | **Despesas na formação do preço** (fixas, financeiras, tributárias): entram? com que percentual? sobre o quê? | Percentual de despesa é a variável que mais desloca o preço; **nenhum valor é presumido** (DA-03/R1, §7.9) | **B1** |
| **DP-M** | **Condição comercial e vigência**: prazo, parcelamento, frete, tabela diferenciada por cliente e validade da tabela/política | Define o envelope do que pode ser oferecido e por quanto tempo; afeta também a alçada de aprovação (DP-E) | **B1** / **B3** |
| **DP-G** | **Provedor WhatsApp** (Meta Cloud × BSP × não oficial) | Contrato, custo, SLA e política de banimento | **B6** |
| **DP-H** | **Escopo do canal**: só outbound × conversa com agente | Ordens de magnitude de esforço e de risco | **B6** |
| **DP-I** | **Identidade do número**: por empresa × compartilhado | Regra de resolução de tenant (§6.4) | **B6** |
| **DP-J** | **Autonomia de fala de preço** | Se o agente fala preço, o texto vira compromisso comercial | **B6** / **B7** |
| **DP-K** | **Retenção e expurgo de conversa** | LGPD; dado pessoal entra por iniciativa do titular | **B6** |

**[FATO — R1: decisão pendente não é preenchida por default]** Nenhuma de DP-A..DP-F, DP-L ou DP-M pode ser **substituída por suposição** da implementação. Enquanto não decididas, B1 entrega a **mecânica** (contrato, estados, erros, snapshot, bloqueios) e **nenhum número** — e nenhuma margem, percentual de despesa, piso ou arredondamento “de exemplo” é aceito como provisório (§7.9).

**[RECOMENDAÇÃO — o que dá para começar hoje]** Isso **não** atrasa o começo: DP-A..DP-D, DP-L e DP-M dependem apenas do Gerente e podem ser decididas durante a SPEC de B1, sem mudar a arquitetura. DP-E trava B3; DP-G..DP-K travam B6. Por isso o faseamento (§9) mantém B1–B3 à frente — são as fases cujas decisões estão ao alcance do Gerente sem dependência externa (provedor, jurídico).

### 8.4 Decisões **técnicas** pendentes (resolvíveis na SPEC, sem Gerente)

| # | Decisão | Opções | Recomendação |
|---|---|---|---|
| DT-01 | Síncrono × assíncrono no canal | Fila para o turno do agente | **Fila** (§6.3) |
| DT-02 | Guardar binário de mídia | Banco × storage | **Storage**, referência na tabela (§6.8) |
| DT-03 | Fingerprint da aprovação | `hash('sha256', json_canonico)` | Canônico, ordenado, sem campos voláteis |
| DT-04 | Expiração de aprovação | Fixo × por política | Por política, default 48 h |
| DT-05 | Normalização de telefone | Coluna nova × normalizar na consulta | Coluna normalizada + índice (migration aditiva) |
| DT-06 | Estados de conversa | Enum × tabela | **Enum** (conjunto pequeno e estável) |
| DT-07 | Contexto multi-turno | Sessão persistida × releitura da conversa | Releitura com janela de N mensagens (sem estado oculto) |
| DT-08 | Limite de tamanho por turno | Fixo × por canal | Por canal, com default |

### 8.5 Melhorias opcionais registradas (não são defeitos)

| # | Observação | Situação |
|---|---|---|
| **O-01** | Mensagem de `403` do gate de módulo é genérica | Comportamento correto e testado; o texto poderia indicar **qual** módulo/habilidade faltou. Melhoria de UX, **não** bloqueia nada |
| **O-02** | `AuditLogService::log` não aceita `origin` | Parâmetro opcional com default `'api'` — aditivo, sem migration (§5.9) |
| **O-03** | Telefone sem normalização nem índice | Coluna normalizada + índice (DT-05), na SPEC do canal |
| **O-04** | Sem rota de leitura de auditoria | `GET /api/v1/audit-log`, obrigatório antes de B7 (§5.10) |
| **O-05** | Sem métrica de custo/latência do agente | `agent_runs` com tokens e duração (B-09) |

### 8.6 O que este desenho **deliberadamente** não resolve

| Tema | Por quê |
|---|---|
| Fórmula de preço | Decisão de negócio (§8.3 DP-A/DP-B) |
| Margem, desconto, despesa, piso e arredondamento | Decisão de negócio — **não** presumidos em nenhum ponto (§7.9, §8.3 DP-C/DP-D/DP-L/DP-M) |
| Provedor de WhatsApp | Decisão de negócio/custo (§8.3 DP-G) |
| Conversão proposta → pedido/OS | **Não existe** módulo de pedido/OS no produto; escopo de outro domínio |
| Fiscal / nota / boleto / PIX | Domínio financeiro-fiscal, fora do Comercial |
| CRM completo (funil, campanha, automação de marketing) | Escopo cresce para um produto inteiro; este desenho entrega cliente → proposta → aprovação |
| Transcrição de áudio e leitura de imagem | Contrato e custo próprios (§6.8) |
| Substituir o Super Agente existente | P-06: ele evolui como **consumidor** do registro de ferramentas |

---


## 9. Faseamento revisado (B0–B7)

### 9.1 Como este faseamento difere do diagnóstico

O diagnóstico (§8.3 de `GRAF-COM-01-A`) propôs **B1–B6**. Esta arquitetura mantém a ordem, **divide** o contrato do agente em leitura (B4) e escrita (B7) e insere **B0** como fundação transversal:

| Fase A | Fase B | Mudança | Motivo |
|---|---|---|---|
| — | **B0 — Fundação transversal** | **Nova** | `origin` parametrizável, isolamento por entidade como critério de aceite, convenções de módulo (§2.7) |
| B1 — Preço | **B1 — Preço** | Igual | Primeira camada de valor comercial |
| B2 — Proposta | **B2 — Proposta** | Igual | Consome B1 + snapshot de custo |
| B3 — Alçada | **B3 — Alçada e aprovação** | Igual | Motor genérico C-07 |
| B4 — Contrato único | **B4 — Leitura do agente** | **Reduzida a somente leitura** | Registro de ferramentas com 5 leituras; nenhuma escrita |
| B5 — Auditoria | **B5 — Auditoria legível** | Igual | Pré-requisito de B7 (§5.10) |
| B6 — Canal | **B6 — Canal WhatsApp** | Igual | Última por custo externo |
| — | **B7 — Escrita pelo agente** | **Nova** | Só depois de B3 + B5; fecha o ciclo de autonomia |

**[RECOMENDAÇÃO — por que B7 é separada]** Em A, B4 incluía “cliente + item + custo + preço + proposta” em uma chamada, sem dizer se o agente **escreveria**. Separar leitura de escrita permite entregar valor (agente que consulta e explica) **sem** abrir a superfície de ação — e a superfície de ação é o que exige B3 e B5 prontos.

### 9.2 B0 — Fundação transversal

| Item | Detalhe |
|---|---|
| **Dependências** | Nenhuma |
| **Entregáveis** | `AuditLogService::log` com `origin` opcional (default `'api'`); helpers de módulo (§2.7); teste-base de isolamento reutilizável |
| **Aceite** | Nenhuma chamada existente alterada; `origin` default idêntico ao atual; teste de isolamento verde |
| **Testes** | `AuditLogService` (origem explícita e default); suíte completa sem regressão |
| **Riscos** | B-11 (mitigado por aqui); risco de “fase cerimônia” — por isso é pequena e sem migration |
| **Complexidade** | **Baixa** |

### 9.3 B1 — Preço

| Item | Detalhe |
|---|---|
| **Dependências** | **B0**; **E-01** apenas para homologação numérica (§7.7); **DP-A, DP-B, DP-C, DP-D, DP-L e DP-M** decididas apenas para **homologar número** — o desenvolvimento do contrato não depende delas |
| **Entregáveis** | Migration aditiva (`pricing_policies`, `price_tables` se DP-F exigir); `PricingService`; `GET /api/v1/commercial/pricing/simulate`; presenter com `is_below_cost` |
| **Aceite** | Preço derivado de `unit_cost`/`total` de C-03; **motor intocado**; unidade = mesma de C-03 (§7.3); `422 pricing.cost_unavailable` quando C-03 bloqueia; **sem política aprovada ⇒ `422 pricing.policy_missing`, sem número inventado** (DA-03/R1, §7.9) |
| **Testes** | Conversão com fator ≠ 1; custo bloqueado → 422 (prova de herança de D-2); isolamento por empresa; política ausente → 422; nenhuma margem/percentual/piso/arredondamento embutido no código |
| **Riscos** | B-01, B-02, B-07 |
| **Complexidade** | **Média** |

### 9.4 B2 — Proposta

| Item | Detalhe |
|---|---|
| **Dependências** | B1 |
| **Entregáveis** | `proposals`, `proposal_versions`, `proposal_items`; snapshot de custo (§7.4); estados `draft`/`sent`/`approved`/`rejected`; endpoints; tela com `DataGrid` e navegação `cpanel-tabs` |
| **Aceite** | `sent` imutável; `technical_sheet_version_id` congelado; revalidação de C-03 na emissão; PDF (se decidido) |
| **Testes** | Imutabilidade de `sent`; custo bloqueado impede envio; isolamento; snapshot não muda quando o material muda |
| **Riscos** | B-07 |
| **Complexidade** | **Alta** |

### 9.5 B3 — Alçada e aprovação

| Item | Detalhe |
|---|---|
| **Dependências** | B2; **DP-E** (alçadas) para configurar valores; **DA-07/R1** (classificação A/B/C) para classificar cada ferramenta |
| **Entregáveis** | `approval_requests`, `approval_decisions`, `approval_policies`; `ApprovalService`; endpoints de solicitar/decidir/listar; tela de aprovação |
| **Aceite** | Desconto acima da alçada **não** aplica sem `approved`; `requested_by ≠ decided_by`; fingerprint; expiração; execução única; **Categoria B sempre cria pedido**, **Categoria A nunca cria**, **sem classificação ⇒ `deny` sem pedido** (§5.6, §5.12) |
| **Testes** | As **9 proibições** de §5.7, uma asserção cada; decisão sem habilidade → 403; aprovação de outro tenant → 404; ferramenta sem categoria → registro não inicializa; autoelevação → `deny` |
| **Riscos** | B-03, **B-13** |
| **Complexidade** | **Alta** |


### 9.6 B4 — Leitura pelo agente (contrato único)

| Item | Detalhe |
|---|---|
| **Dependências** | B1 (para incluir preço nas leituras) |
| **Entregáveis** | `CommercialToolRegistry` com **5** ferramentas de leitura (C-01, C-02, C-03, C-04, C-06 parcial); presenter; teste de arquitetura |
| **Aceite** | Uma chamada resolve a consulta do agente; **nenhuma** ferramenta de escrita registrada; gate do §5.2 aplicado |
| **Testes** | Registro é a única porta (teste de arquitetura); `deny` para usuário sem gate; nenhuma ferramenta de escrita presente na fase |
| **Riscos** | A-06, B-10 |
| **Complexidade** | **Média** |

**[RECOMENDAÇÃO]** B4 é deliberadamente **somente leitura**. O agente consegue responder “quanto custa”, “quanto sai por milheiro”, “o que falta na ficha” — sem poder criar, alterar ou enviar nada. É o maior valor com o menor risco, e valida o registro antes de ele virar superfície de ação.

### 9.7 B5 — Auditoria legível

| Item | Detalhe |
|---|---|
| **Dependências** | B0 (`origin` parametrizável) |
| **Entregáveis** | `GET /api/v1/audit-log` com escopo de empresa, filtros (entidade, período, origem, usuário) e paginação; tela com `DataGrid` |
| **Aceite** | Ação de agente e de humano **distinguíveis** por `origin`; nenhum log de outra empresa visível |
| **Testes** | Filtro por origem; isolamento; paginação; ausência de vazamento em `payload` |
| **Riscos** | A-07, B-11 |
| **Complexidade** | **Média** |

**[INFERÊNCIA — B5 antes de B7 é regra, não preferência]** Sem B5, o agente escreve sem trilha observável. Se B7 for entregue antes, a homologação de “o que o bot fez” fica impossível — e o incidente é mais caro que a fase.

### 9.8 B6 — Canal WhatsApp

| Item | Detalhe |
|---|---|
| **Dependências** | B1, B2, B3, B4, B5; **DP-G..DP-K** decididas |
| **Entregáveis** | `channel_accounts`, `conversations`, `messages`, `message_dead_letter`; `ChannelAdapter` + adaptador do provedor; webhook; jobs de turno e envio; normalização de telefone (DT-05) |
| **Aceite** | Duplicata **não** gera resposta duplicada; tenant resolvido **antes** de qualquer processamento; transferência para humano funcional; aprovação **fora** do canal do cliente |
| **Testes** | Assinatura inválida → 401; conta inativa → 404; payload inválido → 422; duplicata → 200 sem turno; dois tenants no mesmo ambiente → sem vazamento; dead-letter após retry |
| **Riscos** | B-04, B-05, B-06, B-08, B-09, B-12 |
| **Complexidade** | **Alta** (maior risco e maior custo externo) |

### 9.9 B7 — Escrita pelo agente

| Item | Detalhe |
|---|---|
| **Dependências** | B3 (aprovação madura) + B5 (auditoria legível) + B4 (registro); **DA-07/DA-08 na revisão R1** aprovadas (classificação **A/B/C** vigente, §1.3.1) |
| **Entregáveis** | Ferramentas de escrita **Categoria A** no registro — abrir oportunidade, criar rascunho de proposta, registrar atividade/pendência — com `category = A` e `requires_approval = false`; ferramenta **Categoria B** — liberar envio de proposta — com `category = B` e aprovação vinculada; `origin = 'agent'` + `agent_run_id` |
| **Aceite** | Toda ferramenta `write` declara categoria (§4.4); **A** executa com gate válido **sem** abrir pedido; **B** só executa com `approved` + fingerprint válido; **sem classificação ⇒ `deny`**; nenhuma escrita fora do registro; **nenhuma execução altera permissão, categoria, alçada ou lista de ferramentas do canal** (DA-07/R1) |
| **Testes** | **A** sem aprovação → executa e **não** cria `approval_request`; **B** sem aprovação → bloqueada; aprovação expirada → bloqueada; execução dupla → uma só; ferramenta `write` sem categoria → registro não inicializa; tentativa de autoelevação → `deny` (proibição 8); auditoria registra `agent` |
| **Riscos** | A-03, B-03, B-10, **B-13**, **B-14** |
| **Complexidade** | **Alta** |

**[RECOMENDAÇÃO — por que a escrita é por último]** Cada ferramenta de escrita é, na prática, uma nova permissão de negócio dada a um software. Ela só deve existir quando aprovação e auditoria estiverem homologadas **separadamente**, e ser adicionada **uma por vez**, cada uma com **categoria declarada** e o seu teste de bloqueio. A revisão **R1** acrescenta um critério a mais nessa entrada: a ferramenta precisa nascer com a categoria **certa** — nascer como **A** o que é **B** desfaz o controle sem quebrar teste nenhum (§5.12).

### 9.10 Grafo de dependências e caminho crítico

```
B0 ──> B1 ──> B2 ──> B3 ──┬──> B6 ──> (produção do canal)
      │                   │
      └──> B4 ────────────┴──> B7
B0 ──> B5 ──────────────────┘
```

| Item | Valor |
|---|---|
| **Caminho crítico** | B0 → B1 → B2 → B3 → B6 |
| **Paralelizável** | B4 e B5 depois de B1/B0, em paralelo com B2/B3 |
| **Fase de maior valor/menor risco** | **B4** (leitura pelo agente) |
| **Fase de maior risco** | **B6** (canal) |

### 9.11 Obrigatoriedade de `migrations-core` (renovada)

| Regra | Consequência prática |
|---|---|
| `php artisan migrate` executa **apenas** `backend/database/migrations-core` | Toda migration de B1+ nasce lá |
| `backend/database/migrations` (87 históricas) está **congelado** | Nunca recebe migration nova; `--path=database/migrations` **aborta** |
| Criar com `php artisan make:migration` | Grava direto no diretório correto — um único fluxo |
| Novos slugs de módulo entram no `CoreModuleSeeder` | Hoje existem 13 slugs, incluindo `commercial.customers`, `commercial.catalog`, `commercial.categories` |

**[FATO]** Os **5** slugs propostos nesta arquitetura (`commercial.opportunities`, `commercial.proposals`, `commercial.pricing`, `commercial.approvals`, `commercial.channels`) **não existem** hoje. Criá-los exige alteração do `CoreModuleSeeder` + `gpros:provision-core` reprovisionado — **não** é migration.

**[RECOMENDAÇÃO]** Toda fase B1–B7 entrega: migration aditiva em `migrations-core`, seed de módulo/funcionalidade no `CoreModuleSeeder` quando aplicável, e teste de feature que prova o gate.

---


## 10. Critérios de aceite do documento e próximos passos

### 10.1 Critérios de aceite da etapa B (arquitetura)

| # | Critério | Como este documento cumpre | Situação |
|---|---|---|---|
| 1 | Camadas, fronteiras e contratos definidos | §2 (2.1–2.7) + §3 (C-01..C-09) | **Atendido** |
| 2 | Transformação do Super Agente em camada de plataforma | §4 (4.1–4.12) + §5 | **Atendido** |
| 3 | Modelo de autorização e aprovação | §5 (5.1–5.12) + §1.3.1 (classificação **A/B/C** — R1) | **Atendido** |
| 4 | Arquitetura do canal WhatsApp | §6 (6.1–6.11) | **Atendido** |
| 5 | Integração com precificação/custos sem tocar L3 | §7 (7.1–7.9) | **Atendido** |
| 6 | Riscos e decisões pendentes explícitos | §8 (8.1–8.6) | **Atendido** |
| 7 | Faseamento em SPECs pequenas com dependência, entregável, aceite e teste | §9 (9.1–9.11) | **Atendido** |
| 8 | **Nenhuma alteração de código de produto** | Somente arquivos **documentais**: relatório R0 e a revisão R1 | **Atendido** |
| 9 | Motor de custo intocado | Nenhum arquivo de L3 aberto para escrita | **Atendido** |
| 10 | Migrations obrigatoriamente em `migrations-core` | §9.11 | **Atendido** |
| 11 | **DA-03 corrigida**: nenhuma fórmula ou parâmetro comercial presumido | §7.5, §7.9 e §8.3 (DP-A..DP-F, **DP-L**, **DP-M**) | **Atendido** |
| 12 | **DA-07/DA-08 corrigidas**: autonomia classificada em **A/B/C**, com bloqueio por omissão | §1.3.1, §4.4, §4.7, §4.12, §5.2, §5.6, §5.7, §5.12, §9.9 | **Atendido** |
| 13 | **DA-01, DA-02, DA-04, DA-05, DA-06** e **P-01..P-12** preservadas | §1.2 e §1.3 — nenhuma dessas decisões foi reescrita na R1 | **Atendido** |

### 10.2 O que NÃO é declarado pronto

| Item | Estado |
|---|---|
| Fórmula de preço | **Não decidida** (DP-A/DP-B) — mecânica desenhada, número não |
| Margem, piso, despesas, arredondamento e condição comercial | **Não decididos** (DP-C/DP-D/DP-L/DP-M) — **nenhum valor presumido** (DA-03/R1, §7.9) |
| Política de autonomia por empresa / por valor | **Não implementada** — `approval_policies` é a porta para fase futura (DA-08/R1) |
| Classificação **A/B/C** das ferramentas de escrita | **Desenhada, não implementada** — passa a vigorar em **B7** (§5.12, §9.9) |
| Alçadas de desconto | **Não decididas** (DP-E) — tabela desenhada, valores não |
| Provedor de WhatsApp | **Não decidido** (DP-G) |
| Escopo do canal (outbound × conversa) | **Não decidido** (DP-H) |
| Homologação **numérica** de preço | **Impedida** por E-01/D-2 (§7.7) |
| Conversão proposta → pedido/OS | **Fora de escopo** (não existe no produto) |

### 10.3 Próximos passos — o que depende de quem

| Ordem | Ação | Responsável | Bloqueia |
|---|---|---|---|
| 1 | Aprovar este documento (**DA-01..DA-08** na redação da **revisão R1**, **P-01..P-12**) | Gerente/PM | Início de qualquer SPEC |
| 2 | Decidir DP-A/DP-B/DP-C/DP-D/**DP-L**/**DP-M** (formação do preço) | Gerente/PM | Homologação de B1 |
| 3 | Autorizar **E-01** (custo de material vinculado a versão ativa) | Gerente/PM | Homologação numérica de B1 |
| 4 | Autorizar abertura da SPEC de **B0** | Gerente/PM | B0 |
| 5 | Decidir DP-E (alçadas) | Gerente/PM | B3 |
| 6 | Decidir DP-G..DP-K (canal) | Gerente/PM + jurídico | B6 |
| 7 | Confirmar a classificação **A/B/C** de cada ferramenta de escrita de **B7** | Gerente/PM + responsável técnico | B7 |

**[RECOMENDAÇÃO — ordem mínima para destravar]** Itens **1, 2 e 3** liberam B0 + B1 e, com eles, a primeira entrega de valor comercial real. Os itens 5 e 6 podem ser decididos durante B1/B2, sem ocioso. O item **7** é obrigatório antes de B7: a classificação é o que transforma “o agente pode escrever” em “o agente pode escrever **isto**, e só depois de aprovação” (§5.12).

### 10.4 Encerramento

**[INFERÊNCIA]** O desenho está completo no nível de arquitetura: camadas, contratos, autoridade, aprovação, canal, preço e faseamento, com riscos classificados e decisões pendentes nomeadas. O que falta **não é desenho** — é decisão de negócio (§8.3, §10.3) e uma base de dados com custo real (E-01).

**Ponto de parada (STOP):** esta etapa **não** implementa nada. Aguarda aprovação do Gerente/PM antes de qualquer SPEC de fase. Nenhum arquivo de produto foi criado, alterado ou removido. A **revisão R1** mantém o STOP: corrigiu três decisões e a propagação delas, sem antecipar implementação (§0.5, Anexo D).

---

## Anexo A — Evidências e base de verificação

### A.1 Ferramentas utilizadas (obrigatório por `AGENTS.md`)

| Ferramenta | Uso |
|---|---|
| `codegraph_explore` | **Primeira ação de descoberta**: mapa de módulos, dependências, fluxo de custo, autorização, agente atual |
| `search_codebase` | Confirmação de ausências (agente, webhook, canal, aprovação, audit-log, preço) |
| `read_files` | Leitura integral de `GRAF-COM-01-A-DIAGNOSTICO.md` e dos artefatos citados |
| `run_commands` | `grep`/`find`/`ls` somente leitura para reconferir fatos |

### A.2 Fatos reconferidos nesta etapa (arquivo → fato)

| Arquivo | Fato confirmado | Onde é usado |
|---|---|---|
| `backend/app/Services/Audit/AuditLogService.php` | `'origin' => 'api'` literal (linha 34) | §5.9, B0 |
| `backend/app/Http/Middleware/EnsureModulePermission.php` | Papel lido de `token.abilities['role']` (linha 56) | §5.1, A-08 |
| `backend/database/seeders/CoreModuleSeeder.php` | 13 slugs; `commercial.customers`, `commercial.catalog`, `commercial.categories` (linhas 183–185) | §9.11 |
| `backend/app/Modules/TechnicalSheets/Support/UnitVocabulary.php` | Vocabulário dimensional da ficha | §7.3 |
| `backend/app/Modules/Commercial/Models/CatalogItem.php` | `UNITS` comercial (`thousand` = Milheiro) | §7.3 |
| `TechnicalSheetCostService::calculate` | Envelope `{ready, status, blockers[], result}` | §3.5, §7.2 |
| `backend/app/Modules/` | 10 módulos; **não** existe `Messaging`/`Channel`/`Inbox` | §6.1 |
| Rotas de `audit-log` | **0** rotas de leitura | §5.9, O-04 |
| Migrations | `migrations-core` ativo, `migrations` congelado | §9.11 |

### A.3 Ausências verificadas (0 ocorrências)

| Busca | Resultado |
|---|---|
| Agente / `\bagent\b` em `backend/app`, `routes`, `config` | **0** |
| `webhook` em `backend/app`, `routes`, `config` | **0** |
| `twilio`/`whatsapp`/`evolution`/`zapi`/`meta_cloud` | **0** |
| Tabela de mensagem/conversa em `migrations-core` | **0** |
| `margem`/`markup` | **0** |
| Rota `audit-log` | **0** |
| Entidade de aprovação | **0** |

**[INFERÊNCIA]** Toda ausência acima é **declarada como ausência**, não como “a implementar em detalhe”. Nenhum contrato deste documento foi escrito supondo código existente que não existe.

---


## Anexo B — Glossário

| Termo | Significado neste documento |
|---|---|
| **L1..L6** | Camadas: L1 dados/tenant, L2 domínio comercial, L3 domínio gráfico-custo, L4 agente, L5 canal, L6 aprovação |
| **C-01..C-09** | Contratos de integração (§3) |
| **DA-01..DA-08** | Decisões de arquitetura propostas nesta etapa (§1.3). Na **revisão R1**: **DA-03**, **DA-07** e **DA-08** corrigidas; DA-01, DA-02, DA-04, DA-05 e DA-06 preservadas |
| **Categoria A/B/C** | Classificação de permissão de uma operação do agente: **A** executa com gate válido, **B** exige aprovação humana vinculada, **C** é proibida; sem classificação ⇒ bloqueio (§1.3.1, §5.6, §5.12) |
| **R1** | Revisão documental de 3 de novembro de 2026, restrita a DA-03/DA-07/DA-08 e à propagação delas (§0.5, Anexo D) |
| **P-01..P-12** | Decisões preservadas, não reabertas (§1.2) |
| **E-01** | Ação de produto que destrava a homologação numérica do custo (autorizar custo de material vinculado) |
| **D-2** | Decisão aprovada do motor de custo: `material.zero_cost` bloqueia o cálculo |
| **R-16** | Regra de aptidão da ficha (15 códigos de pendência) |
| **T-1..T-6** | Invariantes técnicas (company_id primeiro, 404 cross-tenant, BcMath, audit com origin, sem company_id no payload, envelope de erro) |
| **DP-A..DP-M** | Decisões de produto pendentes (§8.3) |
| **DT-01..DT-08** | Decisões técnicas pendentes (§8.4) |
| **B-01..B-14** | Riscos novos deste desenho (§8.2) — B-13 e B-14 introduzidos na **R1** |
| **A-01..A-12** | Riscos herdados do diagnóstico (§8.1) |
| **B0..B7** | Fases propostas (§9) |
| **Porta** | Interface estreita que isola uma camada de outra (ex.: C-03 é a **única** porta para L3) |
| **Registro de ferramentas** | Lista declarativa em código das ações que o agente pode executar (§4.4) |
| **Fingerprint** | Hash canônico do payload aprovado; muda se o payload mudar (§5.5) |
| **Alçada** | Limite de valor/escopo até o qual uma ação não exige aprovação (§5.6) |
| **Append-only** | Trilha em que decisão não é editada, e sim refeita (§5.5) |
| **Dead-letter** | Registro de mensagem que esgotou retry (§6.7) |
| **Snapshot de custo** | Congelamento dos totais de C-03 na versão da proposta (§7.4) |
| **`commercial.*`** | Prefixo dos slugs de módulo do Comercial |
| **`migrations-core`** | Diretório único de migrations do produto (§9.11) |
| **Super Agente** | Interface atual no frontend (`SuperAgentPanel`/`SuperAgentAssistant`), que evolui para consumidora do registro (§4.10) |

---

## Anexo C — Controle de versão e encerramento

| Campo | Valor |
|---|---|
| Documento | `GRAF-COM-01-B-ARQUITETURA.md` |
| Etapa | B — Arquitetura (design-only) |
| Antecessor | `GRAF-COM-01-A-DIAGNOSTICO.md` |
| Escopo | Desenho de camadas, contratos, autorização/aprovação, canal, precificação e faseamento |
| Revisão vigente | **R1** — 3 de novembro de 2026 (DA-03, DA-07, DA-08 + propagação) |
| Alteração de código de produto | **Nenhuma** |
| Migrations | **Nenhuma** |
| Commit | **Nenhum** |
| Situação | **Aguardando aprovação do Gerente/PM** |
| Próximo passo | Aprovação (§10.3, item 1) → SPEC de **B0** |

---

## Anexo D — Histórico da revisão R1

### D.1 O que a R1 corrigiu

| # | Decisão | O que estava em R0 | O que passa a valer (R1) |
|---|---|---|---|
| 1 | **DA-03** — política de precificação | Previa “**uma** política default declarada e explícita (`markup` único parametrizado)” (§7.5) e recomendava bloquear venda abaixo do custo como default | Política **pendente**: nenhuma fórmula, margem, piso, percentual de despesa, arredondamento ou vigência é presumido. Sem `PricingPolicy` aprovada ⇒ `422 pricing.policy_missing`. A **interface** continua especificável; a **regra** depende de decisão do Gerente (§7.5, §7.9, §8.3) |
| 2 | **DA-07** — autonomia dos agentes | Toda ferramenta `write` exigia aprovação humana individual; `requires_approval` começava em `true` para toda escrita (§4.4, §4.7, §5.2, §5.6, §5.11) | Classificação explícita **A / B / C**: **A** executa com gate e categoria, **B** exige aprovação humana vinculada ao payload, **C** é proibida. **Sem classificação ⇒ bloqueio** (§1.3.1, §5.12). A decisão continua **no backend** (`AutonomyPolicy` + `ToolExecutor`), com revalidação |
| 3 | **DA-08** — alçada automática | Desligada por padrão, tratada como decisão independente | **Subordinada à classificação**: `requires_approval` é **derivado** da categoria (`A ⇒ false`, `B ⇒ true`); nada vira automático por valor, herança de permissão de módulo ou conveniência do agente. A pré-autorização por empresa (`approval_policies`, DP-E) é **prevista**, não implementada (§5.6) |

### D.2 Seções alteradas e o motivo

| Seção | Alteração | Origem |
|---|---|---|
| Cabeçalho / §0.5 | Identificação da revisão vigente, natureza, histórico R0/R1 | R1 — rastreabilidade |
| §1.3 (tabela de decisões) | DA-03, DA-07 e DA-08 reescritas | R1 — correção |
| §1.3.1 (**nova**) | Classificação **A/B/C** + mapa requisito → onde é atendido | R1 — DA-07/DA-08 |
| §2.2 (L4, L6) | Proibição de autoelevação de privilégio; responsabilidade por categoria | Propagação |
| §3.6, §3.11 | Campos percentuais são **resultado** da política (não parâmetro); `ToolDef.category` e estado por categoria | DA-03 / DA-07 |
| §4.4 | Campo `category` obrigatório para `write`; `requires_approval` derivado; teste de arquitetura ampliado | Propagação |
| §4.6, §4.7, §4.12 | Passo 5 classifica por categoria; tabela de autonomia por categoria; proibições 9 e 10 | Propagação |
| §5.2 | Coluna **Categoria** no registro de ferramentas; `quote_draft` = **A**, `quote_send` = **B** | Propagação |
| §5.3, §5.5 | Invariante de não autoelevação; aprovação vinculada a (ação, sujeito, payload) | Propagação |
| §5.6 | Matriz de decisão reescrita + `deny` por omissão + limites da fase (requisito 5) | Propagação |
| §5.7 | Proibições 8 (autoelevação) e 9 (“aprovar” o não classificado) | Propagação |
| §5.11 | Fluxo de decisão por categoria, com operações **B** que não são ferramentas de agente | Propagação |
| §5.12 (**nova**) | Fronteira “registro × compromisso” e critérios de aceite para as fases futuras | Propagação |
| §7.1, §7.5, §7.6 | Separação custo/comercial/parâmetros; tabela de decisão de produto ampliada; `is_below_cost` (fato) × bloqueio (decisão) | DA-03 |
| §7.9 (**nova**) | Limites explícitos da política de precificação (5 registros) | DA-03 |
| §8.1, §8.2, §8.3 | A-03 e B-01/B-03 atualizados; B-13/B-14 novos; DP-L/DP-M novos; fim do “default documentado” | Propagação |
| §9.3, §9.5, §9.9 | Aceite de B1/B3/B7 por categoria; testes de A/B e de autoelevação | Propagação |
| §10.1–§10.4 | Critérios 11–13; itens “não pronto”; item 7 dos próximos passos; STOP mantido | Propagação |
| Anexo B, Anexo C, Anexo D | Glossário (categoria, R1), controle de versão e este histórico | R1 — rastreabilidade |

### D.3 O que a R1 **não** alterou

| Item | Situação |
|---|---|
| **DA-01, DA-02, DA-04, DA-05, DA-06** | Redação de R0 preservada, sem edição |
| **P-01..P-12** | Preservadas; nenhuma foi reaberta |
| Camadas L1–L6, contratos C-01..C-09 | Sem alteração de fronteira, contrato ou dependência |
| Arquitetura do canal WhatsApp (§6) | Sem alteração |
| Faseamento B0–B7 (§9) | Ordem e dependências preservadas; só aceites e testes ajustados |
| Código, migrations, dados, dependências, infraestrutura | **Nenhum** arquivo de produto tocado |
| Commit / push / deploy | **Nenhum** |

### D.4 Pendências abertas pela R1

| # | Pendência | Responsável | Observação |
|---|---|---|---|
| **R1-P01** | Aprovar DA-03, DA-07 e DA-08 na redação da R1 | Gerente/PM | Sem isso, nenhuma SPEC inicia (§10.3, item 1) |
| **R1-P02** | Decidir DP-L (despesas) e DP-M (condição comercial e vigência) | Gerente/PM | Bloqueiam **homologação** de B1, não o contrato |
| **R1-P03** | Confirmar a categoria **A/B/C** de cada ferramenta escrita antes de B7 | Gerente/PM + responsável técnico | Classificação errada (B nascendo como A) desfaz o controle sem quebrar teste |
| **R1-P04** | Decidir DP-E (alçadas) — condição para qualquer pré-autorização de Categoria B | Gerente/PM | Enquanto não decidida, **toda** operação B exige aprovação individual |
| **R1-P05** | Autorizar **E-01** (custo de material vinculado a versão ativa) | Gerente/PM | Continua impedindo homologação **numérica** (§7.7) |

**[FATO — encerramento da R1]** A revisão é **documental**: os únicos arquivos escritos foram `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` (este documento) e `docs/reports/GRAF-COM-01-B-R1-relatorio.md` (relatório da revisão). Nenhum teste foi executado porque nada executável foi alterado; nenhum dado foi criado ou modificado.

