# GRAF-COM-01-B — REVISÃO R1 (DA-03, DA-07, DA-08) — RELATÓRIO

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-COM-01-B-R1** — revisar o documento de arquitetura `GRAF-COM-01-B` corrigindo **DA-03** (precificação sem parâmetros presumidos) e **DA-07/DA-08** (autonomia dos agentes classificada em **A/B/C**, no lugar da regra genérica “toda escrita exige aprovação”), **preservando** todas as demais decisões |
| Documento revisado | `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` — **1.690 linhas** ao final da revisão (R0 + R1) |
| Produto | GPROS Gráfica (Laravel 11 API `api/v1` + Next.js 14 App Router) |
| Natureza | **SOMENTE DOCUMENTAÇÃO.** Nenhum arquivo de produto, migration, tabela, API, serviço, dependência, container, integração ou agente foi criado, alterado ou removido. **Sem** commit, **sem** push, **sem** deploy, **sem** build, **sem** suíte de testes |
| Entregável | Este relatório + o documento revisado. O histórico item a item está no **Anexo D** do próprio documento |
| Resultado | 3 decisões corrigidas (DA-03, DA-07, DA-08), propagadas em **25 seções**, com **4 seções novas** (§1.3.1, §5.12, §7.9 e Anexo D); **5 decisões de arquitetura preservadas** (DA-01, DA-02, DA-04, DA-05, DA-06) e **as 12 decisões de §1.2 preservadas** (P-01..P-12); **2 DP novas** (DP-L, DP-M) e **2 riscos novos** (B-13, B-14) |
| Veredito | **CONCLUÍDO (R1)** — revisão documental fechada. **STOP mantido:** nenhuma implementação inicia antes da aprovação do Gerente (§10.3, item 1 do documento) |

### 0.1 Ferramentas de análise utilizadas (CodeGraph — `AGENTS.md`)

| Item | Resultado |
|---|---|
| Consulta ao CodeGraph nesta revisão | **Não houve** — e a razão é declarada, não omitida: a R1 **não analisou nem alterou** símbolo, arquivo de código, rota, serviço ou dependência. Não houve pergunta de arquitetura, fluxo ou impacto sobre código a responder |
| Fatos de código usados | Apenas os **já verificados e registrados** no `Anexo A` do documento (R0). Nenhum fato novo de código foi afirmado nesta revisão e nenhum foi usado como justificativa das decisões corrigidas |
| Índice CodeGraph | Não consultado nesta revisão e, portanto, **nenhum `sync` foi pedido**. Como nada de código mudou, o estado do índice é indiferente para a R1; o que o documento afirma sobre código continua ancorado no **Anexo A.2** (fatos reconferidos na R0) |
| Ferramentas efetivamente usadas | `read_files` (leitura integral do documento antes da revisão), `editor` (edição do documento e criação deste relatório), `run_commands` **somente leitura** (`grep`, `wc`, `git status`) para reconferir contagens e listas de seções |

### 0.2 Regra de escrita seguida

| Regra | Situação |
|---|---|
| Nenhuma decisão foi alterada além de DA-03, DA-07 e DA-08 | ✅ §2 e §3 |
| Nenhuma seção foi removida | ✅ §1.1 — só houve acréscimo (§1.3.1, §5.12, §7.9, Anexo D) e reescrita das linhas afetadas |
| Nenhuma promessa de implementação foi introduzida | ✅ §5 — a R1 fecha portas (bloqueio por omissão), não abre |
| Toda afirmação classificada como **[FATO]**, **[INFERÊNCIA]** ou **[RECOMENDAÇÃO]** | ✅ mantido em todas as seções novas |

---

## 1. Documento revisado (o que foi lido, o que foi escrito)

| Item | Valor |
|---|---|
| Arquivo | `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` |
| Revisão anterior | **R0** — 3 de novembro de 2026 (arquitetura completa, 1ª emissão) |
| Revisão entregue | **R1** — 3 de novembro de 2026 |
| Extensão final | **1.690 linhas** |
| Escopo da leitura prévia | documento **integral**: controle, decisões (§1), camadas (§2), contratos C-01..C-09 (§3), agentes (§4), autorização (§5), canal (§6), precificação (§7), riscos (§8), faseamento (§9), critérios (§10) e anexos A–C |
| Arquivo de código lido ou escrito | **Nenhum** |
| Migration criada ou alterada | **Nenhuma** |
| `git status` após a revisão | `?? docs/reports/GRAF-COM-01-B-ARQUITETURA.md` (não versionado, como em R0) e `?? docs/reports/GRAF-COM-01-B-R1-relatorio.md` (este relatório) — **nada além de documentação** |

### 1.1 Seções alteradas (25) e seções novas (4)

| Tipo | Seções |
|---|---|
| **Novas** | **§1.3.1** Classificação de permissões dos agentes · **§5.12** Fronteira entre autonomia operacional e compromisso comercial · **§7.9** Limites explícitos da política de precificação · **Anexo D** Histórico da revisão R1 |
| **Reescritas (conteúdo da decisão)** | §1.3 (linhas de DA-03/DA-07/DA-08) · §4.4 · §4.7 · §4.12 · §5.2 · §5.6 · §5.11 · §7.5 · §8.3 |
| **Ajustadas (propagação)** | Cabeçalho/§0.5 · §2.2 · §3.6 · §3.11 · §4.6 · §5.3 · §5.5 · §5.7 · §7.1 · §7.6 · §8.1 · §8.2 · §9.3 · §9.5 · §9.9 · §10.1 · §10.2 · §10.3 · §10.4 · Anexo B · Anexo C |


---

## 2. Decisões alteradas (texto anterior × texto atual)

| Decisão | Antes (R0) | Depois (R1) | Por que mudou |
|---|---|---|---|
| **DA-03** — política de precificação | Previa “**uma** política default declarada e explícita (`markup` único parametrizado), substituível” e recomendava bloquear venda abaixo do custo **por default** | **Nenhuma** fórmula, margem, piso, percentual de despesa, arredondamento ou vigência é presumido. Sem `PricingPolicy` aprovada ⇒ `422 pricing.policy_missing`. A **mecânica** (contrato, estados, erros, snapshot, portas) continua especificável; a **regra** depende do Gerente. `is_below_cost` **calcula** o fato; **bloquear** é decisão pendente (DP-C) | Uma “política default” seria decisão de negócio disfarçada de arquitetura — e contradizia o próprio §3.6, que já mandava responder `pricing.policy_missing` em vez de inventar default |
| **DA-07** — autonomia dos agentes | Toda ferramenta `write` exigia aprovação humana individual (`requires_approval` nascia `true` para toda escrita) | Classificação explícita **A / B / C**: **A** executa com gate e categoria (registrar mensagem/atividade, abrir oportunidade, criar **rascunho**); **B** exige aprovação humana vinculada ao payload (enviar proposta, desconto não pré-autorizado, preço/margem/condição, prazo); **C** é proibida. **Sem classificação ⇒ bloqueio** | A regra genérica tratava como iguais **registrar um fato** e **assumir um compromisso**, e enviava ao aprovador um volume de aprovações que não é decisão de negócio — o ruído que faz um controle real ser abandonado |
| **DA-08** — alçada automática | Desligada por padrão, tratada como decisão independente | **Subordinada à classificação**: `requires_approval` é **derivado** da categoria (**A** ⇒ `false`, **B** ⇒ `true`); divergência é falha de registro. Nada vira automático por valor, por herança de `module.permission` ou por conveniência do agente. Pré-autorização por empresa (`approval_policies`, DP-E) é **prevista**, não implementada | Sem a classificação, “alçada desligada por padrão” era uma regra solta; agora é consequência dela — e o default continua conservador: **sem configuração ⇒ aprovação humana**, **sem classificação ⇒ bloqueio** |

### 2.1 Como a R1 atende aos 7 requisitos da SPEC

| # | Requisito da SPEC `GRAF-COM-01-B-R1` | Onde foi atendido no documento |
|---|---|---|
| 1 | Autorização decidida **no backend**, independente do modelo de IA | §1.3.1 (mapa requisito → seção), §4.2 (`AutonomyPolicy`), §4.6 (passo 5 classifica, passo 6 revalida), §5.6 (“onde a decisão acontece”) |
| 2 | Classificação considera **tenant + identidade + operação + contexto** | §1.3.1, §5.6 (parágrafo do requisito 2), §5.2 (categoria por ferramenta) |
| 3 | Agente **não concede permissão a si mesmo** | §1.3.1, §2.2 (L4 e L6), §4.12 (proibição 9), §5.3 (invariante), §5.7 (proibição 8) |
| 4 | Aprovação **vinculada à operação autorizada** | §5.5 (ação + sujeito + payload), §5.7, §9.5 (aceite de B3) |
| 5 | Configuração por empresa **prevista**, sem motor completo | §5.6 (matriz + “limite explícito desta fase”), §5.12 (fora de escopo), §10.2 |
| 6 | Precificação **sem parâmetros presumidos** | §3.6, §7.1, §7.5, §7.9, §8.3 (DP-L/DP-M), §9.3 |
| 7 | **Demais decisões preservadas** | §1.2 (P-01..P-12) e §1.3 (DA-01/02/04/05/06 intocadas) — ver §3 deste relatório |

---

## 3. Decisões preservadas (não tocadas pela R1)

### 3.1 Decisões de arquitetura

| Decisão | Redação | Situação na R1 |
|---|---|---|
| **DA-01** | Três módulos físicos novos (`Agents`, `Messaging`, `Approvals`) + **extensão** de `Commercial` com subcontextos (`Pricing/`, `Quotes/`, `Opportunities/`), sem mover código existente | **Intacta** — nenhuma linha alterada |
| **DA-02** | Desacoplamento Comercial ↔ gráfico por **porta e adaptador** (`ProductionCostProvider`), com **um único** arquivo autorizado a importar `TechnicalSheets` | **Intacta** — §3.5 continua com o mesmo texto de R0 (a R1 só acrescentou o parágrafo de resultado em §3.6, que **não** é DA-02) |
| **DA-04** | Aprovação é **motor genérico de plataforma**, consumido por domínio | **Intacta** — a R1 não mudou o motor; mudou **quem** entra nele (DA-07) |
| **DA-05** | Canal é **adaptador substituível** (`ChannelAdapter`) | **Intacta** — nenhuma linha alterada |
| **DA-06** | Ferramentas de agente são **registro declarativo em código**, com par `módulo+habilidade` obrigatório | **Intacta** — reforçada, não alterada: §4.4 acrescentou `category` ao mesmo registro |

### 3.2 Decisões preservadas (P-01..P-12)

| # | Situação |
|---|---|
| **P-01..P-12** | **Todas preservadas**, com a mesma redação de R0. Nenhuma foi removida, renumerada ou reescrita. A R1 só **referenciou** P-12 (§4.1, especialistas) e P-06 (migrations) sem alterá-las |

### 3.3 Contratos, seções e anexos não afetados

| Item | Situação |
|---|---|
| Contratos **C-01, C-02, C-03, C-05, C-06, C-07, C-08** | **Intocados** — a R1 tocou apenas C-04 (nota de DA-03) e C-09 (categoria no `ToolDef`), ambos em linhas de propagação |
| §3.1–§3.4, §3.7–§3.10, §3.12, §3.13 | **Intocados** |
| §4.1, §4.3, §4.5, §4.8–§4.11 | **Intocados** |
| §5.1, §5.4, §5.8–§5.10 | **Intocados** |
| §6 (todos os subitens: adaptador de canal, assinatura, resolução de tenant, conversas) | **Intocado** |
| §7.2, §7.3, §7.4, §7.7, §7.8 | **Intocados** |
| Anexos **A** (fatos de código) e **B/C** (glossário) | **A** intocado; **B/C** apenas com as entradas novas de vocabulário (Categoria A/B/C, `PricingPolicy` sem default, autonomia) |
| §9.1, §9.2, §9.4, §9.6–§9.8 | **Intocados** |

---

## 4. Decisões pendentes do Gerente (bloqueiam implementação, não a revisão)

| # | Pendência | Dono | Efeito de não decidir |
|---|---|---|---|
| **R1-P01** | **Aprovar DA-03, DA-07 e DA-08** na redação da R1 | Gerente/PM | Nenhuma SPEC de implementação inicia (§10.3, item 1) |
| **R1-P02** | **DP-L** (despesas na formação do preço: entram? que percentual? sobre o quê?) e **DP-M** (condição comercial e vigência: prazo, parcelamento, frete, tabela por cliente, validade) | Gerente/PM | Bloqueiam a **homologação** de B1; o **contrato** (§3.6) pode ser entregue sem elas |
| **R1-P03** | **Confirmar a categoria A/B/C** de cada ferramenta de escrita antes de B7 | Gerente/PM + responsável técnico | Classificação errada (uma **B** nascendo como **A**) desfaz o controle **sem** quebrar teste algum |
| **R1-P04** | **DP-E** — alçadas de desconto (`approval_policies`) | Gerente/PM | Enquanto não decidida, **toda** operação de Categoria B exige aprovação **individual** |
| **R1-P05** | **E-01** — autorizar custo de material vinculado a versão ativa | Gerente/PM | Continua impedindo a homologação **numérica** do motor gráfico (§7.7) |

### 4.1 Demais decisões de produto em aberto (herdadas de R0, §8.3)

| Grupo | Itens | Fase em que decidem |
|---|---|---|
| **Precificação** | **DP-A** (fórmula), **DP-B** (base da margem), **DP-C** (piso de venda), **DP-D** (arredondamento), **DP-F** (tabela por cliente/segmento/volume) + **DP-L** e **DP-M** (novas na R1) | B1 |
| **Alçadas** | **DP-E** (quem aprova qual valor) | B3 |
| **Canal** | **DP-G** (provedor), **DP-H** (escopo), **DP-I** (identidade do número), **DP-J** (autonomia de fala de preço), **DP-K** (retenção/expurgo) | B6 / B7 |

**[FATO]** Total de decisões de produto em aberto após a R1: **13** (DP-A..DP-M). A R1 **acrescentou duas** (DP-L e DP-M) e **não fechou nenhuma** — fechar decisão de negócio não era o escopo de uma revisão de arquitetura.

### 4.2 Pendências internas da revisão (Anexo D.4)

| # | Pendência | Dono | Efeito |
|---|---|---|---|
| **R1-P01..R1-P05** | Ver tabela acima | Gerente/PM (+ técnico em R1-P03) | Nenhuma delas impede o uso do documento como base de SPEC **técnica** de contrato; todas impedem a **homologação de negócio** da fase correspondente |


---

## 5. Confirmação de ausência de alteração funcional

**[FATO — verificado, não presumido]** A revisão R1 é **documental**. Não houve mudança de comportamento em nada que exista hoje, porque **nada executável foi tocado**.

| Dimensão | O que foi verificado | Resultado |
|---|---|---|
| Código de produto (backend `app/`, `Modules/`) | `git status` em todo o repositório | **Nenhum** arquivo de `backend/` modificado por esta revisão |
| Código de produto (frontend `app/`, `components/`) | idem | **Nenhum** arquivo de `frontend/` modificado por esta revisão |
| Contratos de API existentes | leitura do documento | Nenhuma rota, payload, código de erro ou status HTTP **vigente** foi alterado; o que a R1 descreve são contratos **futuros** (C-04 e C-09), ainda não implementados |
| Migrations | `git status` + documento | **Nenhuma** migration criada, alterada ou executada; nenhuma tabela nova proposta nesta revisão (**DA-01/DA-04** já previam `Approvals`; a R1 não acrescentou schema) |
| Banco de dados (dev e testes) | ausência de qualquer comando de escrita | **Nenhuma** leitura ou escrita de banco; **nenhum** dado criado, alterado ou removido |
| Dependências (`composer.json`, `package.json`) | `git status` | **Nenhuma** alteração |
| Infraestrutura (containers, nginx, compose, CI) | `git status` | **Nenhuma** alteração |
| Testes automatizados | decisão | **Nenhum** teste executado — nada executável mudou, não há o que regredir. Não é omissão: rodar 231 testes para validar um `.md` seria evidência falsa de rigor |
| Build / `tsc` / `next build` | decisão | **Não executados** — nenhum arquivo de frontend/backend foi tocado |
| Commit / push / deploy | `git status` | **Nenhum**. Os dois arquivos envolvidos aparecem como **não versionados** (`??`) |
| Working tree já sujo antes desta revisão | `git status --porcelain` + `ls -lT` (mtime) | **23 arquivos** aparecem como modificados (`M`), **todos herdados de entregas anteriores não commitadas** (GRAF-BASE-04.R13, GRAF-UX-03, `AGENTS.md`): mtimes de **26/27 de outubro**, contra **3 de novembro, 11:13 e 11:16**, dos dois documentos desta revisão. A R1 **não escreveu nenhum** deles |
| Agentes / superfície de ação | leitura do documento | A R1 **documenta** classificação e travas; **nenhuma** ferramenta, categoria, alçada ou política foi criada em código |
| Efeito sobre o que roda hoje em dev | análise | **Zero.** O sistema continua como na R0: nada do que a R1 descreve está implementado |

### 5.1 O que muda de fato (e onde)

| Mudança | Natureza | Efeito prático imediato |
|---|---|---|
| DA-03 sem política default | **Decisão de arquitetura** | Nenhum. Não existe precificação implementada para regredir |
| DA-07 classificada em A/B/C | **Decisão de arquitetura** | Nenhum. O Super Agente atual **não executa escrita** (fato registrado em §3.11): não há capacidade a desativar — há capacidade a **criar com trava** |
| DA-08 derivada da classificação | **Decisão de arquitetura** | Nenhum. O motor de aprovação (§5) também não está implementado |
| 2 DP e 2 riscos novos | **Registro de pendência/risco** | Nenhum. Aumenta a lista de decisões a tomar, não o escopo de código |


---

## 6. Verificação final da revisão (executada após as edições)

| # | Verificação | Comando | Resultado |
|---|---|---|---|
| 1 | Extensão do documento após a revisão | `wc -l GRAF-COM-01-B-ARQUITETURA.md` | **1.690 linhas** |
| 2 | Estrutura preservada | `grep -c "^#"` | **125 títulos** — nenhuma seção perdida |
| 3 | Contagem de proibições coerente entre §5.7 e quem a cita | `grep -n "[0-9] proibições"` | **9 proibições** em §5.7, citadas como **9** em B-03 (§8.2) e §9.5 — **coerente** |
| 4 | Lista fechada de §4.12 | contagem de itens numerados | **10 itens** — inclui as proibições **9** (autoelevação) e **10** (“aprovar” o não classificado) |
| 5 | Resíduo de “política default com markup único parametrizado” | `grep -n "markup único"` | **0 ocorrências** — o texto só sobrevive na coluna “o que estava em R0” do **Anexo D.1**, onde é histórico, não regra |
| 6 | Resíduo de “toda escrita exige aprovação” como **norma** | `grep -n` da frase e de sua paráfrase | **3 ocorrências, todas legítimas**: linha 59 (o que a R1 corrigiu), linha 110 (DA-07 dizendo “substitui a regra genérica anterior”) e linha 1640 (Anexo D.1, coluna histórica). **Nenhuma** como regra vigente |
| 7 | Coerência do bloqueio por omissão | `grep -c "deny"` | **24 ocorrências** — matriz de §5.6, proibições de §5.7, riscos B-13/B-14 e aceites de §9.5 falam a mesma língua |
| 8 | Coerência de DA-03 | `grep -n "pricing.policy_missing"` | **8 ocorrências**, todas na mesma direção: §3.6 (falhas do contrato + novo [FATO]), §7.5, §7.9 (tabela de limites + item 5), §8.2 (risco B-01), §9.3 (aceite de B1) e Anexo D.1 |
| 9 | Propagação da categoria | `grep -n "Categoria A\|Categoria B\|category"` | **27 linhas** batem com o critério: 24 de propagação real (§1.3 ×2, §3.11 ×2, §4.4 ×3, §4.7 ×2, §4.12, §5.2, §5.6 ×4, §5.12, §7.6, §8.1/A-03, §9.5, §9.9, Anexo B, Anexo D ×3) e **3 falsos positivos** (`catalog_category_id` em §3.3) — declarados em vez de contados como propagação |
| 10 | Anexo D completo | leitura de D.1–D.4 | **D.1** (3 decisões, antes × depois), **D.2** (seções alteradas e origem), **D.3** (o que não mudou), **D.4** (R1-P01..R1-P05) — **completos** |
| 11 | Referência a este relatório | `grep -n "R1-relatorio"` no documento | Apontado em §0.5 e em D.4; `GRAF-COM-01-B-R1-relatorio.md` **existe** e é este arquivo |
| 12 | Nenhuma escrita fora de documentação | `git status --porcelain docs/reports` | Apenas `.md` **não versionados** (relatórios anteriores) + os dois desta revisão |

### 6.1 Defeitos encontrados e corrigidos **durante** a verificação final

| # | Defeito | Correção |
|---|---|---|
| 1 | §3.11 (C-09) descrevia `ToolDef` **sem** `category` e “ferramenta `write` com `requires_approval` **sempre** devolve `approval_id`” — resíduo da regra única | `ToolDef` passou a declarar `category` (obrigatório em `write`); a linha de **Estados** separa **B** (devolve `approval_id`, não executa), **A** (executa e devolve `data`) e **sem categoria** (`deny` / `tool.not_classified`) |
| 2 | §3.6 (C-04) listava `margin_percent`, `markup_percent`, `discount_percent` e `rounding` sem dizer que são **resultado**, não parâmetro — espaço para “default provisório” | Novo **[FATO — DA-03/R1]**: esses campos refletem **apenas** a política aplicada e **nenhum** tem valor padrão, constante de código ou preenchimento provisório |
| 3 | Cabeçalho (§0.5) e **D.2** não listavam §3.6/§3.11 entre as seções propagadas | Lista de propagação atualizada e linha **§3.6, §3.11** acrescentada ao D.2 |

**[INFERÊNCIA]** Os três defeitos são do mesmo tipo: **resíduo da decisão antiga sobrevivendo dentro de um contrato**. É exatamente o risco que a R1 fecha — um contrato que aceita `requires_approval` sem categoria reabre, na prática, a regra que a DA-07 substituiu.

---

## 7. Situação da entrega e próximo passo

| Item | Situação |
|---|---|
| Documento `GRAF-COM-01-B-ARQUITETURA.md` | Revisado (**R1**) e coerente com as 3 decisões corrigidas |
| Este relatório | Publicado junto do documento |
| Implementação | **Não iniciada — por decisão.** O documento permanece em **STOP** (§10.3, item 1) |
| Condição para sair do STOP | Aprovação de **R1-P01** (DA-03, DA-07, DA-08) pelo Gerente/PM |
| O que **não** está pronto (declarado, não escondido) | Regra de precificação (13 DPs: DP-A..DP-M), alçadas por empresa (DP-E), categoria final de cada ferramenta (R1-P03) e homologação numérica do custo (E-01) |
| Próximo passo recomendado | Gerente decide **R1-P01**; em paralelo, **R1-P02** (DP-L/DP-M) destrava o escopo de **B1**; **R1-P03** deve ser fechado **antes** de B7 |
| Risco de reputação documental | Nenhum item deste relatório foi escrito “por dedução”: cada afirmação sobre o documento tem seção, e cada número de §6 veio de comando executado |

