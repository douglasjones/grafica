# GRAF-COM-B2-UX-01 — PROPOSTA DE EXPERIÊNCIA: FORMAÇÃO DO PREÇO A PARTIR DO CUSTO

**Produto:** GPROS Gráfica · **Módulo:** Comercial (B2 — orçamento) × Precificação (F6) × Fichas Técnicas (motor L3)
**Documento de referência (contrato vinculante):** `docs/reports/GRAF-COM-B1-ARQ-02.md`, revisão vigente **R8** (17-nov-2026), §4.12, §5.7, §7.1–§7.6, §9.7, §19.1
**Disciplina:** UX/UI — **proposta** de experiência, arquitetura de informação e apresentação
**Natureza desta entrega:** **documento único**. Nenhum código, tela, rota, API, entidade, migration, dependência, configuração ou dado é criado ou alterado
**Data:** 19 de novembro de 2026
**Destino:** Engenharia (B2)

---

## 0. Controle do documento

| Campo | Valor |
| --- | --- |
| Documento | `docs/reports/GRAF-COM-B2-UX-01-proposta-experiencia-formacao-preco.md` |
| Revisão | **R0** — proposta completa de UX/UI para `CB1-E12`…`CB1-E16` e para a apresentação do resultado de precificação (seções **0–15**) |
| Status | **PROPOSTA PARA AVALIAÇÃO** — não é contrato, não é autorização de implementação |
| Escopo coberto | E12 (capacidades), E13 (lista de políticas), E14 (detalhe + histórico de versões), E15 (criação de política + versão 1), E16 (nova versão imutável); apresentação do preço formado a partir do custo congelado |
| Pré-requisitos declarados | `GRAF-COM-B1-ARQ-02` **R8** (contrato), F6-A (motor) e F6-B (superfície HTTP de política) entregues; escopo `commercial.pricing_policies` provisionado |
| O que este documento **não** faz | não implementa, não altera contrato, não decide regra de negócio, não cria endpoint, não define valor de markup |
| Verificação de código desta revisão | leitura de `PricingPolicyController`, `ShowPricingPolicyRequest`, `StorePricingPolicy*Request`, `PricingPolicyService`, `PricingPolicyPresenter`, `CatalogItemController`/`CatalogItemIndexRequest`, `Routes/api.php` e da migration **M-A**/**M-C** (19-nov-2026) |
| Correções aplicadas pela verificação | `403` no lugar de `view:false` (a `/permissions` também exige `view`); `?version=` é o **número** (§8.4.2, §11.4, §13); toasts com a `message` do servidor (§8.5.2/§8.6.2); item **descartado** recusado × **inativo** aceito (§8.6.1); numeração com **3** tentativas do servidor (§8.6.2); nome repetido sem `unique` (§8.3.1/§8.5.1); `L-UX-07` (seletor de item exige `commercial.catalog,view`) |

### 0.1 Como ler este documento

| Marca | Significado |
| --- | --- |
| **[CONTRATO]** | texto normativo de `GRAF-COM-B1-ARQ-02` R8, citado por seção/linha |
| **[CÓDIGO]** | comportamento verificado no código atual (arquivo e linha) |
| **[PROPOSTA]** | decisão de UX desta proposta — pode ser revista pela Engenharia sem quebrar contrato |
| **[LACUNA]** | ausência de contrato que **impede** a tela completa; não é decisão de UX |
| **[DECISÃO PENDENTE]** | escolha do Gerente (negócio) ou da Engenharia (arquitetura), registrada em §12 |

### 0.2 Base de evidência (o que foi consultado)

| # | Fonte | Ferramenta | Resultado relevante |
| --- | --- | --- | --- |
| 1 | `PricingPolicy`, `PricingPolicyVersion`, `PricingService`, `PricingPolicyService` | CodeGraph (`codegraph_explore`) | motor e configuração existem **separados**; o motor **não** tem superfície HTTP |
| 2 | `backend/app/Modules/Commercial/Routes/api.php` | leitura direta | **5** rotas de política (`:205-224`); **nenhuma** rota de precificar item; **nenhuma** de `snapshot`/`drift` |
| 3 | `PricingPolicyController` (`:68-83`, `:92-117`) + `ShowPricingPolicyRequest` | leitura direta | `/permissions` exige `view` (sem ela, `403`); com ela devolve `view`/`create`/`update` + `delete: false` **sempre**; `?version=` é o **número** e `404` de versão ancora em `errors.version` |
| 4 | `PricingPolicyPresenter` (`:45-53`, `:66-92`, `:169-183`) | leitura direta | envelope exato de lista (sem paginação), histórico e resumo do item |
| 5 | `PricingPolicyService` (`:209-228`, `:263-289`, `:322-345`, `:400-460`, `:501-527`) | leitura direta | `default_markup_percent` **nullable**; escala máxima **4**; valor **nunca** arredondado; item repetido recusado; `detail()` sem `?version=` traz a **última**, com `?version=` traz a pedida e ancora o `404` em `version`; numeração `max+1` com **3** tentativas antes do `422` |
| 6 | `StorePricingPolicyVersionRequest` (`:84-160`) | leitura direta | whitelist fechada; mensagens pt-BR prontas; recusa de `company_id`/`version`/`policy_hash` |
| 7 | `GRAF-COM-B1-ARQ-02` §5.7 (`:1759-1785`), §7.1–§7.6 (`:1927-2017`), §19.1 (`:3274-3290`), §18 (`:3240-3248`) | leitura direta | contrato de E12–E16, fronteira custo × preço, gates H1/H2/H3, `P-B1-18`/`P-B1-23`/`P-B1-24` |
| 8 | `frontend/services/` (23 arquivos) | listagem + busca | **não existe** serviço de precificação; **não existe** página de orçamento |
| 9 | `ItemConfigurationWorkspace.tsx` (`:1040-1080`) e `ItemConfigurationPreviewPanel.tsx` | leitura direta | precedente de painel de custo em `aside`, com a frase `Custo calculado não é preço de venda.` |
| 10 | `components/super-agent/*` + `lib/superAgentDemo` | leitura direta | Super Agente = **demonstração** com 3 intenções **somente leitura**; **nenhuma** ferramenta de escrita |
| 11 | `database/migrations-core` | listagem + leitura de M-C | `2026_11_11_120000/120100` (tabelas) e **M-C** `…120100_provision_commercial_pricing_policies_permission`: `route = NULL`, template `admin` + grupos gestor (`admin`/`administrador`), `can_delete` **nunca** concedido; **não existe** tabela `quotes` |
| 12 | `backend/tests/Feature` | listagem | `PricingEngineTest`, `PricingPolicyHttpTest`, `QuoteItemPriceSnapshotTest` — F6 com prova própria |

### 0.3 O que este documento é e o que não é

| É | Não é |
| --- | --- |
| leitura de UX do contrato vigente, com rastreio linha a linha | especificação de contrato nem errata |
| proposta de fluxo, navegação, wireframes e copy em pt-BR | código, componente, rota de frontend ou serviço |
| registro explícito das lacunas que impedem a tela completa | autorização para preencher lacuna com suposição |
| ordem de implementação recomendada, com gates | cronograma, estimativa ou compromisso de prazo |

### 0.4 Estrutura do documento

| Seção | Conteúdo | Para quem |
| --- | --- | --- |
| §1 | estado **medido** (o que existe, o que não existe, consequências) | Engenharia |
| §2 | vocabulário, frases proibidas e invariantes de tela | design + revisão de copy |
| §3 | nove princípios de experiência (`P-UX-1`…`P-UX-9`) | design |
| §4 | papéis, capacidades, autonomia do agente e especialistas | Gerente + Engenharia |
| §5 | arquitetura de informação e navegação | Engenharia |
| §6 | fluxo-alvo de 6 passos (Agiliza) e o passo 5 em detalhe | Gerente |
| §7 | fluxo manual, o que a IA muda e modo degradado | Gerente |
| §8 | wireframes `E12`…`E16`, matriz de estados e deck de textos | Engenharia (implementação) |
| §9 | bloco de preço no item de orçamento — **bloqueado** | Gerente (expectativa) |
| §10 | acessibilidade e ergonomia | implementação |
| §11 | mapa tela → contrato, campos proibidos, erros e âncoras | Engenharia |
| §12 | lacunas, decisões pendentes e riscos | **Gerente + Engenharia** |
| §13 | ordem de implementação com gates | Engenharia |
| §14 | critérios de aceite verificáveis | homologação |
| §15 | encerramento, conformidade e pendências | todos |

---

## 1. Estado medido

### 1.1 O que já existe e pode ser consumido por uma tela

| Camada | Artefato | Situação | Consequência para a UX |
| --- | --- | --- | --- |
| Motor | `PricingService::quote()` + `PriceResult` | **[CÓDIGO]** entregue (F6-A) | calcula preço, mas **não** é chamado por nenhuma rota |
| Configuração | `PricingPolicyService` + `PricingPolicyController` + `Presenter` + **3** `Request` (`Show`, `Store`, `StoreVersion`) | **[CÓDIGO]** entregue (F6-B) | **5** operações prontas para consumo |
| Permissão | `commercial.pricing_policies` (migration **M-C**) | **[CONTRATO]** §5.7, com `route = NULL` | a matriz de perfis já enxerga o escopo; **o menu não** |
| Persistência | `pricing_policies`, `pricing_policy_versions`, `pricing_policy_item_markups` | **[CÓDIGO]** M6–M8 | histórico *append-only*; sem `is_active`, vigência ou contexto |
| Custo congelado | `quote_item_cost_snapshots` (F5) | **[CÓDIGO]** tabela existe | o custo congelado é a **entrada** do preço |
| Preço congelado | `quote_item_price_snapshots` (M9) | **[CÓDIGO]** tabela existe | o preço gravado carrega `price_hash` — prova auditável |
| Padrões de tela | `DataGrid`, `cpanel-tab`, `AlertDialog`, `SearchableSelect`, painel `aside` de custo | **[CÓDIGO]** já usados em `catalogo` e `configuracoes-comerciais` | a proposta **reutiliza** em vez de inventar |

### 1.2 O que **não** existe (medido, não presumido)

| Ausência | Evidência | Efeito na experiência |
| --- | --- | --- |
| Tela/rota de precificação no frontend | `grep -rln 'pricing' frontend/app frontend/services frontend/lib` → **1** arquivo, e apenas em **comentário** (`ItemCostRulesSection.tsx:111`) | E12–E16 são **greenfield** de UI |
| Rota "precificar item" | §5.7, linha "O que **não** existe" (`:1773`); `app/Modules/Commercial/Routes/api.php` tem **só** as 5 rotas de `pricing-policies` (`:205-224`) | **[LACUNA]** a tela de **resultado** não tem contrato de leitura |
| Rota de `snapshot`/`drift` | `P-B1-18` (`:3237`): exposição HTTP **adiada para o B2** | idem |
| Módulo de orçamento | nenhuma tabela `quotes` em `migrations-core`; nenhuma página `orcamento*` em `frontend/app` | **[LACUNA]** não há **onde** o comercial forme preço hoje |
| `PUT`/`DELETE` de política; `PUT`/`PATCH`/`DELETE` de versão; rota "ativar" | §5.7 (`:1773`) + rotas `:205-224` (só `GET`/`POST`) | a UI **não** pode oferecer renomear, excluir, ativar ou editar versão |
| `is_active`, vigência, contexto, piso, tributos | `P-B1-24` (`:3243`) + §9.7 | a UI **não** pode oferecer "inativar", "vigência" nem "política do canal" |
| Autonomia de agente (`AutonomyPolicy`, aprovação) | `D-0`/`D-F6-01`: `grep -rln 'approval' backend/app` → **0**; §7.4 (`:1993`) | escrita por agente é **`deny`**; a UI não pode sugerir que o agente configura preço |

### 1.3 As cinco consequências que governam todo o desenho

1. **A configuração é construível hoje; a operação comercial não.** E12–E16 podem virar tela imediatamente; "formar preço de um item" depende do B2 (orçamento) e de uma superfície de preço/snapshot que o contrato **adiou** para o B2.
2. **Preço ≠ custo, e a tela precisa provar isso visualmente.** O produto já diz `Custo calculado não é preço de venda.` no painel de custo; a nova experiência não pode apagar essa fronteira.
3. **Não existe "versão vigente".** A seleção é **por id explícito** (§4.12.1). `latest_version` é atalho de leitura — apresentá-lo como "vigente" inventaria regra.
4. **Versionar é o único caminho de alteração.** Não há edição; logo a UX de correção é "criar a próxima versão", e a tela precisa tornar isso óbvio **antes** do clique.
5. **Salvar incompleto é permitido; precificar incompleto não.** `default_markup_percent` é `nullable` **[CÓDIGO]** e a ausência só falha no cálculo (`422 pricing.policy_incomplete`) **[CONTRATO]** §4.12.2. A tela precisa **avisar** sem bloquear.

---

## 2. Vocabulário e fronteiras

### 2.1 Glossário controlado (o que cada palavra significa **na tela**)

| Termo na interface | Significado | O que **não** é |
| --- | --- | --- |
| **Custo** | resultado do motor L3 sobre a ficha técnica (`totals.total`, `totals.unit_cost`) | não é preço, não tem markup embutido |
| **Custo congelado** (*snapshot*) | custo do item registrado com `cost_hash`, imutável | não é estimativa nem rascunho |
| **Markup** | percentual aplicado **sobre o custo**: `preço = custo × (1 + markup/100)` | **não** é margem (que se aplica sobre o preço) e não é "lucro" |
| **Política de precificação** | cabeçalho com `name` e histórico de versões | não é "tabela de preços" (não contém preço) |
| **Versão da política** | conjunto imutável `{default_markup_percent, item_markups[]}` com `policy_hash` | não é "vigência": não existe intervalo de validade |
| **Markup padrão** | `default_markup_percent`, aplicado a todo item sem linha própria | não é sugestão: é regra, se preenchido |
| **Markup do item** | linha de `pricing_policy_item_markups`, **substitui** o padrão para aquele item | não é acréscimo ao padrão |
| **Última versão** | maior `version` da política (`latest_version`) | **não** é a versão que precifica: a versão usada é escolhida por id |
| **Preço** | `total_price` do `PriceResult`, arredondado uma única vez (`HALF_UP`, 2 casas) | não é derivável na tela: o número vem do servidor |
| **Preço unitário** | `unit_price`, derivado do total **já arredondado**, 6 casas, informativo | não é autoritativo; nunca recompõe o total (`D-F6-02`, §4.12.2) |
| **Super Agente** | assistente de **demonstração**, consulta somente leitura | não é executor de configuração de preço |

### 2.2 Frases proibidas na interface

| Proibido | Por quê | Usar |
| --- | --- | --- |
| "margem", "margem de lucro", "lucro" | **[CONTRATO]** markup é acréscimo sobre custo; margem é outro conceito e não existe no contrato | "markup" |
| "política vigente", "versão atual", "versão em vigor" | **[CONTRATO]** §4.12.1: seleção por id explícito; não há vigência | "última versão" / "versão usada neste item" |
| "ativar", "desativar", "inativar política" | **[CONTRATO]** `P-B1-24`: `is_active` não existe | "escolher a versão no item" |
| "editar versão", "corrigir versão" | **[CONTRATO]** §5.7: versão publicada não se edita | "criar nova versão" |
| "preço unitário" para `unit_cost` | **[CONTRATO]** §7.2 (`:1952`): `unit_cost` é custo. `unit_price` **existe**, mas é **derivado** do total arredondado e **informativo** (`D-F6-02`, §4.12.2) | "custo unitário" para `unit_cost`; "preço unitário" só para `unit_price`, sempre marcado como informativo |
| "estimativa de preço", "preço provisório", "preço sugerido" | **[CONTRATO]** DA-03: não existe provisório | "preço calculado pela política" |
| "o agente configura a política" | **[CONTRATO]** `D-F6-01`: ferramenta de agente é **categoria B** e hoje `deny` | "somente gestor autorizado" |

### 2.3 As quatro invariantes de tela (I-1…I-4)

| ID | Invariante | Como a tela cumpre |
| --- | --- | --- |
| **I-1** | a tela **nunca** calcula preço | todo número de preço vem de resposta do servidor; nenhuma multiplicação de markup no cliente |
| **I-2** | a tela **nunca** arredonda markup | entrada aceita até 4 casas; a 5ª casa é **recusada com explicação**, não truncada |
| **I-3** | a tela **nunca** apresenta custo como preço | blocos visualmente separados, rótulos distintos e nota permanente de fronteira |
| **I-4** | a tela **nunca** inventa versão | toda versão exibida tem `id` e `version` vindos do envelope; nenhuma seleção "automática" silenciosa |

---

## 3. Princípios de experiência

| ID | Princípio | Origem | Como aparece |
| --- | --- | --- | --- |
| **P-UX-1** | **Configurar ≠ operar.** A tela de política é área de gestão; a formação de preço é área de trabalho comercial | §5.7 + §7.5 (registro × compromisso) | dois pontos de entrada distintos, nunca misturados no mesmo formulário |
| **P-UX-2** | **A regra é visível no momento da decisão.** Quem forma preço precisa ver qual markup, de onde veio e com qual versão | §4.12.2 (`markup_source`) | bloco "Justificativa do preço" com markup efetivo e origem |
| **P-UX-3** | **Imutabilidade é explicada, não escondida.** Publicou, virou história | §5.7 + §6.5 | aviso antes do `POST`, e histórico sempre à vista |
| **P-UX-4** | **Ausência é informação.** Versão sem markup padrão **é** um estado legível | `422 pricing.policy_incomplete` | selo "Incompleta — não precifica itens sem markup próprio" |
| **P-UX-5** | **Zero é decisão.** `0,0000` significa "vender pelo custo" e precisa ser digitado como escolha | §9.7 / `PricingService` docblock | campo vazio ≠ campo com `0`; cópia explicativa sob o campo |
| **P-UX-6** | **A tela não é a autoridade.** Nenhum número é recalculado, arredondado ou reconciliado no cliente | I-1…I-4 | valores renderizados como texto vindo da API |
| **P-UX-7** | **Falha bloqueante vira próximo passo.** Todo erro de precificação tem CTA que resolve | §7.3 | `policy_missing` → "Criar política"; `policy_incomplete` → "Completar versão" |
| **P-UX-8** | **Acesso negado é resposta, não tela vazia** | `403` do escopo | tela de capacidade explica o que falta e a quem pedir |
| **P-UX-9** | **Demonstração é rotulada como demonstração** | `SUPER_AGENT_STATUS_LABEL = 'Demonstração'` **[CÓDIGO]** | nenhuma tela promete autonomia de agente |

---

## 4. Papéis, permissões e autonomia

### 4.1 Quem participa do fluxo

| Papel | O que faz na experiência | Escopo/permissão | Frequência |
| --- | --- | --- | --- |
| **Gerente / Gestor comercial** | decide o **valor** do markup e cria/versiona a política | `commercial.pricing_policies` (`view` + `create` + `update`) | rara, deliberada |
| **Comercial / Vendedor** | forma o preço do item no orçamento, escolhendo **qual versão** da política usar | nenhuma permissão no escopo de política; consome o preço | alta, operacional |
| **Super Agente** | **não** escreve política nem forma preço; hoje apenas consulta | **categoria B** para escrita, `deny` sem `AutonomyPolicy` (§7.4) | — |
| **Especialistas (técnico / PCP / custos)** | garantem que o **custo** existe e não está bloqueado (ficha ativa, material custeado) | escopos de fichas técnicas e custo | conforme demanda |
| **Administrador de perfis** | concede `commercial.pricing_policies` ao gestor | `users.perfis` | pontual |

### 4.2 Matriz de capacidades → o que a tela mostra

Derivada de `GET /pricing-policies/permissions` **[CÓDIGO]** (`PricingPolicyController::permissions():64-78`). A rota é protegida por `module.permission:commercial.pricing_policies,view`: **sem `view`, ela responde `403`** em vez do envelope (ver §8.2).

| Capacidade | `view` | `create` | `update` | `delete` (sempre `false`) | Comportamento da tela |
| --- | --- | --- | --- | --- | --- |
| Abrir a área de política | ✅ | — | — | — | lista e detalhe visíveis |
| Abrir a área de política | ❌ | — | — | — | **`403` na própria `/permissions`** → **estado de acesso restrito** (§8.2), **não** lista vazia |
| Botão "Nova política" | — | ✅ | — | — | visível |
| Botão "Nova política" | — | ❌ | — | — | **ausente** (não desabilitado com *tooltip* genérico) |
| Botão "Criar nova versão" | — | — | ✅ | — | visível |
| Botão "Criar nova versão" | — | — | ❌ | — | **ausente**, com nota "seu perfil não altera política" |
| Ação "Excluir/Ativar" | — | — | — | `false` | **nunca** renderizada |

**[PROPOSTA]** *Gating* por capacidade, nunca por `role`. A tela lê o envelope de `/permissions` **uma vez** ao montar e não infere nada do perfil. **[MEDIDO]** `view = false` nunca aparece como dado: a leitura falha com `403` antes de devolver o envelope (§8.2), e é esse `403` que autoriza renderizar o estado restrito.

### 4.3 Super Agente — o que existe hoje e o que esta proposta reserva

| Aspecto | Estado hoje | O que a proposta faz |
| --- | --- | --- |
| Natureza | **[CÓDIGO]** demonstração: 3 intenções somente leitura (listar fichas ativas, custo de ficha por lote, custo de material) via `materialService`/`technicalSheetService` | exibe o rótulo `Demonstração`; **não** atribui a ele configuração de preço |
| Escrita de política | **[CONTRATO]** categoria **B**; mecanismo de aprovação **inexistente** (`approval` = 0 no backend) | a UI **não** oferece ação de agente na tela de política |
| Permissão | **[CONTRATO]** §7.4: permissão **não** substitui aprovação | nenhuma tela concede escopo ao agente |
| Reserva de UX | — | quando L6 existir, a ação de agente nasce **na mesma tela** com bloco "Aguardando aprovação" e `payload_fingerprint` visível — **fora** do escopo desta proposta |

**[LACUNA]** Não existe `AutonomyPolicy`, fila de aprovação nem `ApprovalRequest`. Qualquer wireframe de "o agente propõe a política" seria desenho de produto **sem contrato** — registrado como `P-UX-01`, **não** desenhado.

### 4.4 Especialistas — a dependência invisível do preço

O preço só existe se o custo existir. A experiência precisa nomear essa dependência:

| Situação do custo | Código | O que a tela de preço faz |
| --- | --- | --- |
| ficha sem versão ativa | `409 version.not_active` (motor) | bloqueia com "Sem versão ativa da ficha técnica" + CTA para a ficha |
| material com custo zero (D-2) | `422` `material.zero_cost` | bloqueia e lista pendências; **não** forma preço |
| composição sem pendências | `200` | permite precificar |
| sem política utilizável | `422 pricing.policy_missing` | bloqueia com CTA "Criar política" (gestor) |

---

## 5. Arquitetura de informação e navegação

### 5.1 Onde vive a tela de política (decisão em aberto)

**[CONTRATO]** §5.7 (`:1783`) fixa o escopo `commercial.pricing_policies` com `route = NULL` — "não publica item de menu" — e `P-B1-23` (`:3242`) manda construir o frontend **no B2**: "nenhum item de menu **antes disso**". Publicar menu é, portanto, **ato posterior ao B2** e exige decisão própria.

| Opção | Descrição | Prós | Contras | Veredito |
| --- | --- | --- | --- | --- |
| **A — área "Configurações comerciais"** | nova rota `/configuracoes-comerciais/precificacao`, alcançável a partir da própria área comercial | zero mudança de menu; convive com o padrão de entrada contextual | mistura "configuração de item" com "parâmetro de empresa"; o gestor precisa saber onde procurar | **recomendada** para a 1ª entrega |
| **B — item de menu sob Comercial** | escopo com `route` publicada | descoberta imediata | exige migration de navegação + decisão do Gerente; contraria o "nenhum item de menu antes do B2" se feita agora | depende de decisão |
| **C — aba em `Catálogo`** | política como aba do catálogo | perto dos itens | **proibida**: `R-2`/`R-3` (sem aba, sem lista) proíbem nova porta no Catálogo | descartada |

**[DECISÃO PENDENTE] `D-UX-01`** — publicar ou não item de menu (opção A vs B). Pertence ao Gerente; a Engenharia não deve abrir menu sem essa decisão.

### 5.2 Onde vive a formação de preço (futuro B2)

| Momento | Entrada | Contrato |
| --- | --- | --- |
| Item do orçamento | bloco "Preço" no item, abaixo do bloco "Custo" | **[LACUNA]** rota de preço não existe (`P-B1-18`) |
| Configuração do item | **não** exibe preço hoje; exibe `Custo calculado não é preço de venda.` | **[CÓDIGO]** — a proposta **mantém** |
| Política | **não** exibe preço de nenhum item | **[CONTRATO]** §5.7: "tudo que pertence ao motor" fica fora da resposta |

### 5.3 Mapa de telas proposto

| Tela | Rota proposta | Contrato | Permissão | Estado |
| --- | --- | --- | --- | --- |
| Lista de políticas (E13) | `/configuracoes-comerciais/precificacao` | `GET /pricing-policies` | `view` | construível hoje |
| Detalhe + histórico (E14) | `…/precificacao/[id]?version=N` | `GET /pricing-policies/{id}` | `view` | construível hoje |
| Nova política (E15) | `…/precificacao/nova` | `POST /pricing-policies` | `create` | construível hoje |
| Nova versão (E16) | `…/precificacao/[id]/nova-versao` | `POST /pricing-policies/{id}/versions` | `update` | construível hoje |
| Capacidades (E12) | — (gate transversal) | `GET /pricing-policies/permissions` | `view` | construível hoje |
| Formação de preço | `…/orcamentos/[id]/itens/[itemId]` (proposta) | **[LACUNA]** | — | **bloqueada** |

**[PROPOSTA]** As rotas acima são **sugestão de nomenclatura**, não contrato: o `P-B1-23` exige apenas que se consuma `CB1-E12`…`CB1-E16`. Renomear rota de frontend não exige decisão do Gerente — **publicar menu exige** (`D-UX-01`).

### 5.4 Padrões reutilizados (não inventar)

| Necessidade | Padrão existente | Observação |
| --- | --- | --- |
| lista de políticas | `components/ui/DataGrid` | colunas curtas; **sem paginação** (contrato não paginado) |
| histórico de versões | lista lateral selecionável | **[PROPOSTA]** evita aba extra e mantém "conteúdo × histórico" no mesmo olhar |
| confirmação de ato irreversível | `AlertDialog` | criar versão **é** irreversível |
| seleção de item de catálogo | `SearchableSelect` com `group`/`description` | já suporta grupos e busca sem acento; a fonte é `GET /catalog/items` (busca no servidor) — `L-UX-07` |
| painel lateral de números | `aside` de `config-workspace` | mesma linguagem visual do painel de custo |
| mensagens de erro de campo | `form-group` + `form-hint` | reutilizar as mensagens pt-BR do `Request` quando existirem |

---

## 6. Fluxo principal (Agiliza)

**[PROPOSTA]** O fluxo abaixo é o fluxo-alvo do produto, escrito na ordem em que o usuário o lê. Cada passo declara **o que já existe** e **o que falta** — nenhum passo é apresentado como pronto sem prova.

```text
  ┌──────────────────────────────────────────────────────────────────────────┐
  │ 1 PEDIDO         cliente descreve a necessidade (texto, voz, e-mail)     │
  │ 2 CONTEXTO       dados do cliente + histórico + condições               │
  │ 3 COMPOSIÇÃO     item do catálogo → configuração → ficha técnica → custo│
  │ 4 CUSTO          motor L3 devolve totals.total + pendências             │
  │ 5 POLÍTICA       versão escolhida aplica markup → total_price           │
  │ 6 PROPOSTA       itens + preços + condições → documento comercial       │
  └──────────────────────────────────────────────────────────────────────────┘
```

| # | Passo | O que o sistema faz | Estado | Evidência |
| --- | --- | --- | --- | --- |
| 1 | Pedido | recebe a necessidade do cliente e identifica item/cliente | **[NÃO EXISTE]** | nenhum módulo de orçamento no produto (sem tabela `quotes`, sem página) |
| 2 | Contexto comercial | reúne cliente, condições e histórico | **[PARCIAL]** | cadastro de clientes existe (`/clientes`); não há orçamento que o consuma |
| 3 | Composição técnica | item → configuração → ficha ativa → composição efetiva | **[EXISTE]** | `ItemConfigurationService` + `preview` (`CB1-E07`) + `Custo calculado não é preço de venda.` |
| 4 | Custo | motor calcula e devolve envelope com pendências | **[EXISTE]** | `TechnicalSheetCostService`; bloqueios D-2 e D-5 reais |
| 5 | Política de preço | aplica markup da **versão escolhida** sobre o custo congelado | **[PARCIAL]** | motor `PricingService` existe (F6-A); **não há rota** que o exponha |
| 6 | Proposta | monta e envia o documento | **[NÃO EXISTE]** | `P-B1-18` adiou `snapshot`/preço para o B2; envio é categoria B (§7.5) |

**Consequência de desenho:** a proposta de UX **não** pode ser entregue como um fluxo único hoje. Ela é um **quebra-cabeça de 4 peças prontas** (3, 4, 5-parcial, E12–E16) e 2 peças ausentes (1, 6). A Engenharia deve implementar **de trás para frente**: primeiro o que já tem contrato.

### 6.1 O passo 5 em detalhe (é o coração deste documento)

```text
┌───────────────────────────┐        ┌──────────────────────────────┐
│ CUSTO (congelado)         │        │ POLÍTICA — versão escolhida  │
│ total .............................│ default_markup_percent       │
│ unit_cost                 │        │ item_markups[item] (override)│
│ cost_hash                 │        │ policy_hash                  │
└─────────────┬─────────────┘        └───────────────┬──────────────┘
              │  markup efetivo = override ?? default │
              └──────────────────┬────────────────────┘
                                 ▼
                    ┌────────────────────────────┐
                    │ PREÇO (servidor, uma vez)  │
                    │ total_price  (autoritativo)│
                    │ unit_price   (informativo) │
                    │ price_hash   (prova)       │
                    └────────────────────────────┘
```

| Regra de apresentação | Detalhe | Base |
| --- | --- | --- |
| o custo é **entrada**, não saída | a tela mostra o custo **usado**, com a data do snapshot | `PricingService` docblock: "o snapshot é a verdade" |
| o markup efetivo é **explicado** | "markup do item (12,0000%)" vs "markup padrão (10,0000%)" | `PriceResult::markupSource` |
| o total é **autoritativo** | destacado; unitários em linha secundária, com nota "derivados do total" | `D-F6-02` |
| o arredondamento **não** é configurável na tela | sem seletor de casas, sem modo | `D-F6-02` / STOP 18 |
| a versão usada é **nomeada** | "Política X · versão 3" com link para o detalhe | `pricing_policy_version_id` |

---

## 7. Fluxo manual (sem a IA)

**[PROPOSTA]** O fluxo manual **não é o fluxo degradado**: é o **mesmo** fluxo, com o trabalho de coleta feito por pessoas. A regra de arquitetura é que a IA **acelera**, não **autoriza** — nenhum passo do fluxo manual depende de capacidade de agente.

### 7.1 Sequência manual do gestor (o único trecho implementável hoje)

```text
1  PERCEBER      "o preço não cobre o custo" / "o markup mudou"
2  ABRIR         área de precificação (E13)
3  CONFERIR      existe política? existe versão utilizável? (E14)
4  DECIDIR       markup padrão + exceções por item            ← decisão humana
5  CRIAR         nova versão (nunca editar a existente)       (E16)
6  CONFIRMAR     conferir o que foi publicado (hash, data)    (E14)
```

| Passo | Tela | Contrato consumido | Fricção atual | O que a proposta faz |
| --- | --- | --- | --- | --- |
| 1 | — | — | nada no produto aponta para a política | **[PROPOSTA]** o item de configuração exibe "política usada: —" com atalho para criar |
| 2 | E13 | `GET /pricing-policies` | a tela não existe | lista com `latest_version` e selo de completude |
| 3 | E14 | `GET /pricing-policies/{id}?version=N` | idem | histórico lateral + conteúdo da versão + selo "Incompleta" |
| 4 | — | — | **decisão fora do sistema** (planilha, conversa) | a tela **registra** a decisão; não a sugere |
| 5 | E16 | `POST /pricing-policies/{id}/versions` | não há como versionar pela UI | formulário com aviso de irreversibilidade **antes** do envio |
| 6 | E14 | `GET /pricing-policies/{id}` | não há prova visível | bloco "Publicado" com versão, `policy_hash` e data |

### 7.2 Sequência manual do comercial (bloqueada hoje)

```text
1  RECEBER     pedido do cliente (WhatsApp, e-mail, telefone)     ← fora do sistema
2  INTERPRETAR decidir o que será orçado                          ← fora do sistema
3  LOCALIZAR   item de catálogo + configuração                    ← EXISTE (Catálogo)
4  CUSTEAR     ficha técnica + quantidade                        ← EXISTE (custo)
5  PRECIFICAR  aplicar a política                                ← SEM ROTA
6  MONTAR      documento da proposta                             ← NÃO EXISTE
7  ENVIAR      entregar ao cliente                               ← NÃO EXISTE (categoria B)
```

| Passo | Estado | O que falta | Risco se improvisado |
| --- | --- | --- | --- |
| 1–2 | fora do sistema | nada a construir no B1 | planilha paralela, preço sem rastro |
| 3–4 | **[EXISTE]** | — | — |
| 5 | **[LACUNA]** | rota de precificação + `unit_price`/`price_hash` na resposta | cálculo em planilha → preço **sem** `price_hash`, impossível auditar |
| 6 | **[NÃO EXISTE]** | módulo de orçamento (B2) | proposta em Word, sem vínculo com o custo |
| 7 | **[NÃO EXISTE]** | fluxo de aprovação (categoria B) | envio sem gate — proibido por §7.5 |

### 7.3 O que a IA muda (e o que ela **não** muda)

| Dimensão | Fluxo principal (Agiliza) | Fluxo manual | Diferença |
| --- | --- | --- | --- |
| coleta do pedido | conversa interpretada | digitação humana | tempo, não regra |
| escolha do item | sugerida | humana | **sempre** confirmada por humano |
| composição/custo | automática | automática | **idêntica** — mesmo motor |
| markup | **nunca** decidido pela IA (DA-03) | humano | **idêntica** — decisão humana |
| preço | calculado pelo servidor | calculado pelo servidor | **idêntica** — mesma fonte |
| envio da proposta | **categoria B** com aprovação | idem | **idêntica** — mesmo gate |
| auditoria | `price_hash` no snapshot | idem | **idêntica** |

**Conclusão de desenho:** construir a superfície de **configuração** (E12–E16) serve aos **dois** fluxos. Construir o fluxo de IA antes do módulo de orçamento produziria uma tela sem destino.

### 7.4 Modo de operação degradado (quando a IA não está disponível)

| Situação | Comportamento | Base |
| --- | --- | --- |
| sem `AutonomyPolicy` | toda escrita de agente é `deny`; a tela **não** mostra ação de agente | §7.4 |
| agente indisponível | fluxo manual integral (7.1–7.2) | §7.1 |
| política incompleta | o manual **também** falha (`422 pricing.policy_incomplete`) | §4.12.2 |
| custo bloqueado (D-2) | o manual **também** falha (`422 pricing.cost_unavailable`) | `PricingService:246` |

---

## 8. Telas — wireframes

**[PROPOSTA]** Todos os wireframes abaixo são de **baixa fidelidade estrutural**: definem hierarquia, campos, estados, textos e âncoras de elemento (`#id`), não pixels. Nenhum campo novo de API é inventado — cada campo exibido tem origem declarada em §9.

### 8.1 Moldura comum (identidade visual já existente)

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ ‹ Comercial                                                                  │
│ Precificação                                            [Nova política]      │  ← page-header
│ Defina markup sobre o custo. A política não contém preço.                    │  ← page-subtitle
├─────────────────────────────────────────────────────────────────────────────┤
│  …conteúdo da tela…                                                          │
└─────────────────────────────────────────────────────────────────────────────┘
```

| Elemento | Conteúdo fixo | Base |
| --- | --- | --- |
| título | `Precificação` | **[PROPOSTA]** |
| subtítulo | `Defina markup sobre o custo. A política não contém preço.` | **[CONTRATO]** §5.7: a superfície é configuração, "tudo que pertence ao motor" fica fora |
| ação primária | `Nova política` | `create` do envelope **[CÓDIGO]** |
| nota de rodapé | `Markup é acréscimo sobre o custo: preço = custo × (1 + markup ÷ 100).` | **[CONTRATO]** fórmula única (§4.12) |

### 8.2 `E12` — porta de entrada e capacidades

`E12` **não é uma tela**: é o *gate* que toda tela de política atravessa. **Uma** leitura de `GET /pricing-policies/permissions` governa o que aparece — e ela é, por si só, uma rota protegida.

```text
            ┌──────────────────────────────────────────┐
            │  GET /pricing-policies/permissions       │
            │  { view, create, update, delete:false }  │
            └───────────────┬──────────────────────────┘
        403 (sem `view`)     │        200 (com `view`)
   ┌────────────────────────┴─────────────────────────┐
   ▼                                                  ▼
┌────────────────────────┐              ┌───────────────────────────────┐
│ #pricing-restricted    │              │ lista / detalhe / formulários │
│ Acesso restrito        │              │ botões por create/update      │
└────────────────────────┘              └───────────────────────────────┘
```

**[MEDIDO]** O envelope `{view:false}` **nunca chega**: `/permissions` está sob o mesmo `module.permission:commercial.pricing_policies,view` das demais rotas, então quem não tem `view` recebe **`403`** já nesta chamada. O estado restrito é detectado pelo `403`, não por um `view=false` no corpo — diferente de `commercial.customers`, onde a leitura acontece e o `view` é útil porque `create`/`update` continuam consultáveis.

**Estado de acesso restrito** (sem `view` → `403`):

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ Acesso restrito                                                             │
│                                                                             │
│ Seu perfil não tem permissão para ver a precificação desta empresa.         │
│ A política de markup é definida pelo gestor comercial.                      │
│                                                                             │
│ Precisa de acesso? Solicite ao administrador a permissão                    │
│ "Precificação" (commercial.pricing_policies).                               │
│                                                                    [Voltar]  │
└─────────────────────────────────────────────────────────────────────────────┘
```

| Regra | Detalhe | Base |
| --- | --- | --- |
| `403` **é** o estado restrito | sem `view`, a própria `/permissions` responde `403`; a tela mostra `#pricing-restricted` — não uma tela genérica de erro | `module.permission` + `Routes/api.php` **[CÓDIGO]** |
| `delete` não é usado | sempre `false`; nenhum botão "excluir" nasce | `PricingPolicyController::permissions()` **[CÓDIGO]** |
| falha ao ler `/permissions` que **não** seja `403` (5xx, timeout, rede) | mensagem `Não foi possível verificar suas permissões.` + `Tentar novamente`; **nunca** assume `view = true` | **[PROPOSTA]** falha fechada |
| cache | uma leitura por montagem; nenhuma chamada por interação | padrão dos outros grupos **[CÓDIGO]** |

**[DECISÃO PENDENTE] `D-UX-02`** — o texto sugere o nome de exibição `Precificação` para o escopo. O contrato fixa o **slug** (`commercial.pricing_policies`), não o rótulo humano. A Engenharia confirma o rótulo na matriz de perfis antes de publicar a cópia.

### 8.3 `E13` — lista de políticas

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ ‹ Comercial                                                                  │
│ Precificação                                            [+ Nova política]     │
│ Defina markup sobre o custo. A política não contém preço.                    │
├─────────────────────────────────────────────────────────────────────────────┤
│ 🔎 Buscar por nome                                        (busca local)       │  #pricing-list-search
├─────────────────────────────────────────────────────────────────────────────┤
│ Política          │ Última versão │ Markup padrão │ Situação      │ Publicada  │
│───────────────────┼───────────────┼───────────────┼───────────────┼────────────│
│ Padrão 2026  ›    │ v4            │ 12,0000 %     │ Completa      │ 12/11/2026 │
│ Linha Premium ›   │ v2            │ —             │ Incompleta ⚠  │ 10/11/2026 │
│ Terceirizados ›   │ v1            │ 0,0000 %      │ Completa      │ 03/11/2026 │
└─────────────────────────────────────────────────────────────────────────────┘
```

| Coluna | Campo da API | Formatação | Observação |
| --- | --- | --- | --- |
| Política | `name` | texto + `›` | `name` é o **único** identificador humano — não há `code` **[CONTRATO]** §5.7 |
| Última versão | `latest_version.version` | `v{n}` | **não** é "versão vigente" (frase proibida, §2.2) |
| Markup padrão | `latest_version.default_markup_percent` | `12,0000 %` (4 casas, vírgula) ou `—` | `null` mostra `—`, **nunca** `0 %` |
| Situação | derivada de `default_markup_percent` + `item_markups` | `Completa` / `Incompleta ⚠` | ver 8.3.2 |
| Publicada | `latest_version.created_at` | `dd/mm/aaaa` | data da versão, não da política |

#### 8.3.1 Regras

| Regra | Detalhe | Base |
| --- | --- | --- |
| sem paginação | a resposta não pagina: a lista renderiza tudo | `PricingPolicyPresenter::listing()` — "sem paginação" **[CÓDIGO]** |
| busca **local** | filtro no cliente por `name` (sem acento, case-insensitive); **nenhum** `?q=` é enviado | o contrato não declara parâmetro de consulta **[CONTRATO]** §5.7 |
| clique na linha | abre `E14` com `?version=` da **última** versão | atalho de leitura, não regra de precificação |
| nenhum menu de linha | sem editar, sem excluir, sem ativar | §5.7: "o que **não** existe" |
| ordenação | por `name` ascendente por padrão; ordenável por versão/publicação | `DataGrid` **[CÓDIGO]** |
| nome repetido | `name` **não** tem unicidade no schema (`2026_11_11_120000`: apenas `index(company_id)`, sem `unique`), então duas políticas podem ter o mesmo nome **[CÓDIGO]**; a lista **não** inventa identificador — diferencia pelas colunas `Última versão`/`Publicada` — e em `E15` o aviso `Já existe uma política com este nome.` é **informativo, não bloqueante** **[PROPOSTA]** (bloquear exigiria errata: o servidor aceita) | migration M-A + `StorePricingPolicyRequest` (sem `Rule::unique`) |

#### 8.3.2 "Situação" — derivada, explicitada

**[PROPOSTA]** O contrato **não** define um campo de completude; ele define o **efeito** (`422 pricing.policy_incomplete`). A tela deriva o rótulo a partir dos campos que já recebe:

| Condição | Rótulo | Nota |
| --- | --- | --- |
| `default_markup_percent !== null` | `Completa` | precifica qualquer item |
| `default_markup_percent === null` **e** existe ao menos 1 `item_markup` | `Incompleta ⚠` | precifica **só** os itens com markup próprio |
| `default_markup_percent === null` **e** `item_markups` vazio | `Incompleta ⚠` | **não** precifica nada |

**[LACUNA] `L-UX-01`** — a listagem (**E13**) devolve apenas o **resumo** da última versão, que **não** inclui `item_markups`; logo, o segundo caso não é distinguível do terceiro **sem** uma chamada por política. **[PROPOSTA]** a lista usa dois rótulos apenas (`Completa` / `Incompleta`) e a distinção fina aparece no detalhe (`E14`). Nenhuma chamada extra por linha.

#### 8.3.3 Estados

| Estado | Aparência | Texto |
| --- | --- | --- |
| carregando | esqueleto de 3 linhas | — |
| vazio | bloco educativo no lugar do grid | `Nenhuma política de precificação ainda.` / `Sem política, o sistema não forma preço: a precificação de item responde que falta política.` / `[Criar a primeira política]` (se `create`) |
| vazio sem `create` | idem, sem botão | `Peça ao gestor comercial para criar a política.` |
| erro de leitura | bloco de erro + retry | `Não foi possível carregar as políticas.` / `[Tentar novamente]` |
| restrito | §8.2 | — |

**[PROPOSTA]** O estado vazio **nomeia a consequência** ("não forma preço") em vez de apenas dizer "nada aqui" — é a tradução visual de `P-UX-4`.

### 8.4 `E14` — detalhe da política e histórico de versões

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ ‹ Precificação                                                               │
│ Padrão 2026                                                                  │
│ Criada em 03/11/2026 · 4 versões                            [+ Nova versão]   │
├──────────────────────────┬──────────────────────────────────────────────────┤
│ VERSÕES                  │ v4 · 12/11/2026  ·  ● última versão              │
│ ● v4  12/11/2026         │ ─────────────────────────────────────────────────│
│   v3  10/11/2026         │ Markup padrão                                    │
│   v2  05/11/2026         │ 12,0000 %                                        │
│   v1  03/11/2026         │ Aplicado a todo item sem markup próprio.         │
│                          │                                                  │
│ (append-only: não há     │ Markups por item (2)                    [Exportar]│
│  edição nem exclusão)    │ ┌──────────────────────────────────────────────┐ │
│                          │ │ Item                  │ Código  │ Markup      │ │
│                          │ │ Banner 4x4            │ BAN-4X4 │ 18,0000 %   │ │
│                          │ │ Cartão de visita 4x4  │ CAR-4X4 │ 11,5000 %   │ │
│                          │ └──────────────────────────────────────────────┘ │
│                          │ Itens sem linha aqui usam o markup padrão.       │
│                          │                                                  │
│                          │ ─────────────────────────────────────────────────│
│                          │ PUBLICADO                                        │
│                          │ Versão 4 · 12/11/2026 15:42                      │
│                          │ policy_hash 9f2c…7b41   [copiar]                 │
│                          │ Alterações posteriores exigem uma nova versão.   │
└──────────────────────────┴──────────────────────────────────────────────────┘
```

| Bloco | Campo da API | Formatação | Regra |
| --- | --- | --- | --- |
| cabeçalho | `policy.name` | texto | não versionado, não editável (não há `PUT`) |
| subtítulo | `policy.created_at`, `versions.length` | `dd/mm/aaaa`, `{n} versões` | 1 versão no singular |
| lista de versões | `versions[].version`, `created_at` | `v{n}` + data | ordem **decrescente** na tela (a API entrega crescente) |
| marcador | `versions[].id` vs `policy.latest_version.id` | `● última versão` | rótulo **nunca** "vigente" |
| markup padrão | `version.default_markup_percent` | `12,0000 %` ou `—` + nota | `—` acompanha nota de consequência |
| tabela de itens | `version.item_markups[]` | linha por `catalog_item_id` | mostra `catalog_item.name/code`; `null` → `Item removido do catálogo` |
| publicado | `version.created_at`, `version.policy_hash` | data/hora + hash abreviado | hash completo no `title` e no "copiar" |
| ação | `POST …/{id}/versions` | `[+ Nova versão]` | só com `update = true` |

#### 8.4.1 Regras de interação

| Regra | Detalhe | Base |
| --- | --- | --- |
| versão é escolhida por **id**, mas a URL usa o **número** | `?version=N` é o **número sequencial** (`1, 2, 3…`), nunca o `id` da linha; a tela traduz `id ↔ number` pelo `versions[]` do próprio payload | `ShowPricingPolicyRequest` docblock + `PricingPolicyService::detail():272-280` **[CÓDIGO]**; §4.12.1 (a **chave** é `pricing_policy_version_id`) |
| `latest_version` é atalho de leitura | a tela destaca, mas **não** afirma vigência | `PricingPolicyPresenter` docblock **[CÓDIGO]** |
| troca de versão = **um** `GET ?version=` | os markups por item só vêm da versão pedida; a lista lateral vem do mesmo payload e não pisca | `PricingPolicyPresenter::detail()` **[CÓDIGO]** |
| versão antiga é legível para sempre | é para ela que os preços já gravados apontam | §6.5, `PricingPolicyVersion` imutável |
| sem edição, sem exclusão, sem ativação | nenhuma affordance nasce | §5.7 |
| aviso permanente | `Alterações posteriores exigem uma nova versão.` | `P-UX-3` |

**[LACUNA] `L-UX-02` — `item_markups` só vem da versão pedida.** Ao trocar de versão na lista lateral, a tela **precisa** de um `GET ?version=` para exibir os markups daquela versão; a lista lateral não tem dados suficientes. **[PROPOSTA]** um único `GET` por troca, com esqueleto apenas na área de conteúdo (a lista lateral não pisca).

#### 8.4.2 Estados do detalhe

| Estado | Aparência | Texto |
| --- | --- | --- |
| carregando | esqueleto de duas colunas | — |
| `data.version = null` (defensivo) | estado vazio na coluna de conteúdo | `Esta política não tem versões.` — **hoje não é produzível**: `POST` cria política **e** versão na mesma transação (§6.3.1), e o `null` existe no presenter só por tipo |
| `?version=` inexistente → `404 pricing.policy_not_found` **com âncora `errors.version`** | faixa de erro **não destrutiva** + link | `Esta versão não existe nesta política.` / `[Abrir a última versão]` |
| `?version=` inválido (`422` de camada 1, `ShowPricingPolicyRequest`) | erro no campo de URL (invisível ao usuário) → faixa com a `message` do servidor | não numérico → `A versão informada deve ser um número.`; `< 1` → `A versão informada deve ser um número a partir de 1.` **[CÓDIGO]** |
| política inexistente/de outra empresa → `404 pricing.policy_not_found` | página de não encontrado | `Política não encontrada.` — **sem** revelar existência (§8.6) |
| versão incompleta | selo no topo do conteúdo | `Incompleta — não precifica itens sem markup próprio.` |
| markup padrão `0,0000` | nota neutra (não é erro) | `Markup zero: o preço é igual ao custo.` |
| versão sem markups por item | tabela vazia com nota | `Nenhum markup por item nesta versão. Todos os itens usam o markup padrão.` |

**[MEDIDO — `D-UX-03` RESOLVIDA] `errors.version` existe.** O contrato mantém o **mesmo** código (`pricing.policy_not_found`) para política e versão inexistentes, mas `PricingPolicyService::detail():277-279` ancora o `404` da versão em `errors.version` **[CÓDIGO]**. A tela pode, por isso, distinguir os dois casos: com âncora → `Esta versão não existe nesta política.`; sem âncora → `Política não encontrada.` O que a tela **não** faz, em nenhum dos dois: listar quais versões existem para "ajudar" (§11.3, sem enumeração).

### 8.5 `E15` — nova política (política **+** versão 1)

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ ‹ Precificação                                                               │
│ Nova política de precificação                                                │
│ A política guarda regras de markup. Preço só existe quando há custo.         │
├─────────────────────────────────────────────────────────────────────────────┤
│ POLÍTICA                                                                     │
│ Nome da política *                                                           │
│ [ Padrão 2026                                                    ]           │  #policy-name
│ Como você vai reconhecer esta política depois. Não é código único.           │
│                                                                              │
│ VERSÃO 1                                                                     │
│ Esta é a primeira versão. Ela não poderá ser editada depois de salva.        │
│                                                                              │
│ Markup padrão                                                                │
│ [ 12,0000 ] %                                                                │  #policy-default-markup
│ Aplicado a todo item que não tenha markup próprio. Deixe vazio para          │
│ criar uma versão que só precifica itens com markup definido.                 │
│ 0 significa vender pelo custo. Markup não é margem.                          │
│                                                                              │
│ Markups por item (opcional)                             [+ Adicionar item]   │
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ Item                                   │ Markup            │             │ │
│ │ [ Banner 4x4 · BAN-4X4          ▾ ]    │ [ 18,0000 ] %     │ [remover]   │ │
│ │ [ Cartão de visita 4x4 · CAR-4X4 ▾ ]   │ [ 11,5000 ] %     │ [remover]   │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
│ Itens sem linha aqui usam o markup padrão.                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                 [Cancelar]  [Criar política]  │
└─────────────────────────────────────────────────────────────────────────────┘
```

| Campo de tela | Payload | Tipo/limite **[CONTRATO]** | Validação de camada 1 **[CÓDIGO]** |
| --- | --- | --- | --- |
| `#policy-name` | `name` | string, `max:120`, **sem** unicidade | `Informe o nome da política de precificação.` / `…no máximo 120 caracteres.` |
| `#policy-default-markup` | `default_markup_percent` | decimal `>= 0`, **4 casas**, `null` permitido | `O markup padrão da versão deve ser um número.` |
| linha item | `item_markups[].catalog_item_id` | inteiro `>= 1`, item **da empresa** | `Informe o item de catálogo do markup.` |
| linha markup | `item_markups[].markup_percent` | decimal `>= 0`, **4 casas** | `O percentual de markup do item deve ser um número.` |

#### 8.5.1 Regras de formulário

| Regra | Detalhe | Base |
| --- | --- | --- |
| **nenhum preço é exibido** | o formulário mostra markup e fórmula; **não** há prévia monetária | `I-1` + **[LACUNA]** rota de preço (`P-B1-18`); prévia exigiria custo congelado de um item real |
| vírgula decimal | o campo aceita `12,5` e envia `12.5` (normalização de **formato**, não de valor) | `numeric` do Laravel recusa vírgula **[CÓDIGO]** |
| 5ª casa decimal | recusar **no campo** com `Use no máximo 4 casas decimais.`; **não** truncar | `422 pricing.policy_version_invalid` **[CONTRATO]** — "o valor recebido **nunca** é arredondado para caber" |
| valor negativo | recusar no campo com `O markup não pode ser negativo.` | idem |
| `0` é válido e não é ausência | placeholder `vazio` vs `0,0000` digitado; nota fixa `0 significa vender pelo custo.` | `P-UX-5` + §9.7 |
| item repetido | bloquear no cliente ao selecionar (`Este item já tem markup nesta versão.`) **e** tratar o `422` do servidor | servidor recusa com o mesmo código **[CONTRATO]** |
| **seletor de item consome o catálogo** | `GET /api/v1/catalog/items?search=…&per_page=50` (busca **no servidor**, nunca "carregar tudo"): não existe rota de *options* de **itens** — a `/catalog/items/options` devolve apenas **categorias** **[CÓDIGO]**. Exige `commercial.catalog,view`: sem ela o gestor de preço **não consegue** escolher item | `CatalogItemController::index()` + `CatalogItemIndexRequest` (`per_page` ≤ 100) + `L-UX-07` |
| item de outra empresa | o `SearchableSelect` só lista itens da empresa; o servidor recusa igual | §8.6, sem revelar existência |
| nome já usado | aviso não bloqueante `Já existe uma política com este nome.` (comparação local, sem acento, contra a lista já carregada — ela não pagina); `name` não tem `unique` no schema (§8.3.1) | **[PROPOSTA]** — bloquear exigiria errata |
| chaves proibidas | a tela **nunca** envia `company_id`, `version`, `policy_hash` | whitelist fechada + `assertStoreIgnoresClientCompanyId` (B0.3) |
| sair com dados | `AlertDialog`: `Descartar esta política?` / `As regras preenchidas serão perdidas.` | padrão já usado no produto **[CÓDIGO]** |
| envio | botão em estado `Criando…`, desabilitado durante a requisição; **sem** duplo envio | **[PROPOSTA]** |

#### 8.5.2 Resposta e destino

| Resultado | O que acontece | Base |
| --- | --- | --- |
| `201` | toast com a `message` do servidor (`Política de precificação criada com sucesso.`) → redireciona para `E14` com `?version={data.version.version}` — o **número**, nunca o `id` | `data.policy` + `data.version` **[CÓDIGO]** |
| `422` camada 1 | erros ancorados por campo (`errors.<campo>`), **sem** `code` | §8.1 |
| `422 pricing.policy_version_invalid` | erro de **domínio**: mapear âncora → campo (`item_markups.{n}.catalog_item_id`, `item_markups.{n}.markup_percent`, `default_markup_percent`); sem âncora reconhecida, faixa no topo | §11.4 |
| `403` | faixa `Seu perfil não pode criar política de precificação.` + ação oculta | `module.permission,create` |
| `404` no `POST /{id}/versions` | só em `E16` (política inexistente) | §8.6 |

**[LACUNA] `L-UX-03` — não existe "salvar rascunho".** `POST` cria política **e** versão na mesma transação (§6.3.1): ou nascem as duas, ou nada. A tela **não** pode oferecer "salvar e continuar depois" — ofereceria um estado que o contrato não tem. A cópia do botão é literalmente `Criar política`.

### 8.6 `E16` — nova versão (o único caminho de alteração)

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ ‹ Padrão 2026                                                                │
│ Nova versão da política                                                      │
│ A versão publicada não muda. Você está criando a próxima.                    │
├─────────────────────────────────────────────────────────────────────────────┤
│ PONTO DE PARTIDA                                                             │
│ ( ) Em branco                                                                │
│ (•) Copiar da v3 · 10/11/2026 — markup padrão 10,0000 %, 1 item             │
│     Copiar só preenche o formulário. Nada é alterado na v3.                  │
│                                                                              │
│ A PRÓXIMA VERSÃO                                                             │
│ O número é atribuído ao salvar.                                              │
│                                                                              │
│ Markup padrão                                                                │
│ [ 12,0000 ] %                                                                │  #version-default-markup
│ Deixe vazio para não haver padrão. Itens sem markup próprio deixarão         │
│ de ser precificados.                                                         │
│                                                                              │
│ Markups por item (1)                                    [+ Adicionar item]   │
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ Item                                   │ Markup            │             │ │
│ │ [ Banner 4x4 · BAN-4X4          ▾ ]    │ [ 18,0000 ] %     │ [remover]   │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────────────────────┤
│ ⚠ Ao salvar, a versão se torna permanente. Correções exigem outra versão.    │
│                                          [Cancelar]  [Publicar nova versão]  │
└─────────────────────────────────────────────────────────────────────────────┘
```

#### 8.6.1 Regras específicas da versão

| Regra | Detalhe | Base |
| --- | --- | --- |
| **sem campo de nome** | `name` é da política, não da versão; renomear **não** é possível (não há `PUT`) | `StorePricingPolicyVersionRequest` docblock **[CÓDIGO]** |
| **sem campo de número** | o servidor atribui `max + 1`; a tela **nunca** exibe `v{n}` antes da resposta | §5.7 + `version` na lista de chaves proibidas **[CÓDIGO]** |
| copiar é **local** | "copiar da versão X" preenche o formulário no cliente; a versão de origem **não** é enviada | `name`/`version`/`policy_hash` fora do payload |
| confirmação **antes** do envio | `AlertDialog`: `Publicar nova versão?` / `A versão atual não poderá ser editada nem excluída. Os preços já gravados continuam apontando para a versão que usaram.` / `[Publicar] [Cancelar]` | `P-UX-3`, §6.5 |
| botão chama "publicar" | a resposta é `201` com a versão criada; publicar = criar | `PricingPolicyController::storeVersion` **[CÓDIGO]** |
| duplo envio | desabilitar durante a requisição; a unicidade `(pricing_policy_id, version)` é a autoridade do servidor | §5.7, "corrida resolvida pela unicidade" |
| versão idêntica à anterior | **permitida** pelo contrato (não há deduplicação de `policy_hash`); a tela avisa `Esta versão tem as mesmas regras da v3.` **sem** bloquear | **[LACUNA]** o contrato não proíbe; bloquear seria inventar regra |
| item **removido** do catálogo (soft delete) na origem | a linha entra marcada `Item removido do catálogo` e **precisa ser substituída ou removida** antes de publicar: `CatalogItem` usa `SoftDeletes` e `assertItemsBelongToCompany` consulta só itens vivos, então o servidor recusa com `422 pricing.policy_version_invalid` em `item_markups.{n}.catalog_item_id` **[CÓDIGO]** | `PricingPolicyService::assertItemsBelongToCompany():501-527`, presenter `catalogItem():169-183` |
| item **desativado** (status `inactive`) | é **aceito**: o validador não filtra `status` (só pertença), e o preço passa a ser responsabilidade do motor; a linha mostra a etiqueta `Item inativo` | `PricingPolicyService:494-496` **[CÓDIGO]** |

**[DECISÃO PENDENTE] `D-UX-04`** — avisar sobre versão idêntica é **inferência de UX**, não contrato. Se o Gerente preferir silêncio total, remover o aviso; se preferir bloqueio, isso exige **errata contratual** (o servidor hoje aceita).

#### 8.6.2 Resposta e destino

| Resultado | O que acontece | Base |
| --- | --- | --- |
| `201` | toast com a `message` do servidor (`Nova versão da política de precificação criada com sucesso.`) → `E14` com `?version={data.version.version}` (o **número**, não o `id`) | `data.version.version` **[CÓDIGO]** |
| `404 pricing.policy_not_found` | `Política não encontrada.` + `[Voltar para a lista]` | sem revelar existência |
| `422 pricing.policy_version_invalid` | âncora → campo, como em `E15`; a **única** âncora possível fora de campo é `version` (corrida de numeração, linha abaixo) | §11.4 |
| `403` | `Seu perfil não pode alterar política de precificação.` | `update` |
| conflito de numeração (corrida) | o servidor **já renumera** sozinho (`persistVersion` repete até `MAX_VERSION_ATTEMPTS = 3`, `PricingPolicyService:322-345`); só depois disso devolve `422 pricing.policy_version_invalid` com âncora `version` — a tela mostra `Não foi possível numerar a nova versão. Nada foi gravado. Tente novamente.`, mantém o formulário preenchido e **nunca** envia `version` | `PricingPolicyService::persistVersion():322-345` **[CÓDIGO]** + §5.7 |

#### 8.6.3 O que a tela **proíbe** mesmo que o usuário peça

| Pedido do usuário | Resposta da tela | Motivo |
| --- | --- | --- |
| "editar a v3" | `Versões publicadas não são editáveis. Crie uma nova versão a partir dela.` | §5.7 |
| "excluir a v2" | ação **não existe** | sem `DELETE` |
| "tornar a v2 a atual" | ação **não existe**; explicar que a escolha acontece **no item**, ao precificar | §4.12.1 |
| "renomear a política" | ação **não existe** | sem `PUT` de política |

---

### 8.7 Matriz de estados por tela

| Estado | `E12` | `E13` | `E14` | `E15` | `E16` |
| --- | --- | --- | --- | --- | --- |
| carregando | gate | esqueleto | esqueleto | — | esqueleto de origem |
| vazio | — | onboarding | jamais "0 versões" (toda política nasce com 1) | — | — |
| erro de rede | retry | retry | retry | faixa + dados preservados | faixa + dados preservados |
| `403` | tela restrita | tela restrita | tela restrita | faixa + ação oculta | faixa + ação oculta |
| `404` | — | — | não encontrado | — | não encontrado |
| `422` camada 1 | — | — | — | por campo | por campo |
| `422` domínio | — | — | — | âncora → campo | âncora → campo |
| sucesso | — | — | — | `201` → `E14` | `201` → `E14` |
| sem permissão de escrita | — | botão ausente | botão ausente | rota não acessível | rota não acessível |

### 8.8 Deck de textos (pt-BR, pronto para implementação)

| Chave | Texto |
| --- | --- |
| `pricing.subtitle` | `Defina markup sobre o custo. A política não contém preço.` |
| `pricing.formula_note` | `Markup é acréscimo sobre o custo: preço = custo × (1 + markup ÷ 100).` |
| `pricing.default_markup.help` | `Aplicado a todo item que não tenha markup próprio. Deixe vazio para criar uma versão que só precifica itens com markup definido.` |
| `pricing.markup.zero_note` | `0 significa vender pelo custo.` |
| `pricing.markup.not_margin` | `Markup não é margem.` |
| `pricing.incomplete_badge` | `Incompleta — não precifica itens sem markup próprio.` |
| `pricing.immutability_warning` | `Ao salvar, a versão se torna permanente. Correções exigem outra versão.` |
| `pricing.published_note` | `Alterações posteriores exigem uma nova versão.` |
| `pricing.no_policy_empty` | `Sem política, o sistema não forma preço: a precificação de item responde que falta política.` |
| `pricing.restricted` | `Seu perfil não tem permissão para ver a precificação desta empresa.` |
| `pricing.copy_source_note` | `Copiar só preenche o formulário. Nada é alterado na versão de origem.` |
| `pricing.version_number_note` | `O número é atribuído ao salvar.` |
| `pricing.name_duplicate_hint` | `Já existe uma política com este nome.` (informativo, não bloqueia) |
| `pricing.version_identical_hint` | `Esta versão tem as mesmas regras da v{n}.` (informativo — `D-UX-04`) |
| `pricing.version_not_found` | `Esta versão não existe nesta política.` |
| `pricing.version_not_found_action` | `Abrir a última versão` |
| `pricing.version_invalid` | `A versão informada deve ser um número.` (`422` `version.integer` — texto do `Request`) |
| `pricing.version_invalid_min` | `A versão informada deve ser um número a partir de 1.` (`422` `version.min` — texto do `Request`) |
| `pricing.not_found_copy` | `Política não encontrada.` (texto de tela; **não** é código de erro — o código é `pricing.policy_not_found`, §11.3) |
| `pricing.version_number_conflict` | `Não foi possível numerar a nova versão. Nada foi gravado. Tente novamente.` (após as 3 tentativas do servidor) |
| `pricing.item_selector_missing_scope` | `Seu perfil não consulta o catálogo. Peça ao gestor o acesso ao catálogo para escolher itens.` |

---

## 9. Bloco de formação de preço no item de orçamento — **bloqueado**

**[PROPOSTA] — não implementável nesta fase.** Este é o trecho que o Gerente pede ("a IA analisa, reúne dados, analisa composição, calcula custo, aplica a política aprovada e monta a proposta"). Ele é desenhado aqui para que a Engenharia **não improvise** quando o B2 abrir, mas **não** pode ser construído agora: a rota de precificação não existe (`P-B1-18`) e o orçamento não existe (sem tabela `quotes`, sem página).

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ ITEM 2 · Banner 4x4 · 100 un                                    [Editar]     │
├──────────────────────────────────────────┬──────────────────────────────────┤
│ CUSTO                                    │ PREÇO                            │
│ Custo total      R$ 188,10               │ R$ 221,96        (autoritativo)  │
│ Custo unitário   R$ 1,8810               │ Unitário  R$ 2,2196  informativo │
│ Congelado em 18/11/2026 09:12            │ Markup aplicado  18,0000 %       │
│ cost_hash 3ab1…9f02                      │ Origem  markup do item           │
│                                          │ Política  Padrão 2026 · v4  ›    │
│ Ficha  Cartão 4x4 · versão 7 (ativa)     │ price_hash 9f2c…7b41             │
├──────────────────────────────────────────┴──────────────────────────────────┤
│ ⓘ Custo calculado não é preço de venda. O preço vem da política escolhida.   │
└─────────────────────────────────────────────────────────────────────────────┘
```

**[NOTA]** Os números do wireframe são **ilustrativos** (custo `188,10` × markup `18 %` = `221,958` → `221,96`). Nenhum valor é regra de produto: o markup é decisão do Gerente (DA-03).

| Bloco | Campo esperado | Origem | Estado |
| --- | --- | --- | --- |
| custo total/unitário | `totals.total`, `totals.unit_cost` | motor L3 (`/cost`) | **[CÓDIGO]** existe |
| congelado em + `cost_hash` | `quote_item_cost_snapshots.calculated_at`/`cost_hash` | F5 | **[CÓDIGO]** tabela existe, sem rota de leitura |
| ficha/versão | `technical_sheet_version_id` | F5 | **[CÓDIGO]** |
| preço total | `total_price` | `PriceResult` | **[LACUNA]** sem rota |
| preço unitário | `unit_price` (derivado) | `PriceResult` | **[LACUNA]** sem rota |
| markup aplicado + origem | `markup_percent` + `markup_source` | `PriceResult` | **[LACUNA]** sem rota |
| política/versão usada | `pricing_policy_version_id` | `quote_item_price_snapshots` | **[LACUNA]** sem rota |
| `price_hash` | `price_hash` | M9 | **[LACUNA]** sem rota |
| nota de fronteira | — | `P-UX-2` / `I-3` | **[PROPOSTA]** |

### 9.1 Erros que a tela de preço converterá em próximo passo

| Resposta do motor | Código | CTA proposto |
| --- | --- | --- |
| nenhuma política escolhida | `422 pricing.policy_missing` | `[Escolher política]` → seletor de versão; sem `create`, `[Pedir ao gestor]` |
| versão sem padrão e item sem override | `422 pricing.policy_incomplete` | `[Escolher outra versão]` + link para `E14` da versão |
| custo bloqueado (D-2/D-5) | `422 pricing.cost_unavailable` | `[Ver pendências da ficha]` → mesma lista do painel de custo |
| quantidade divergente | **[CONTRATO]** `pricing.quantity_mismatch` **não existe** | **proibido** criar CTA para código inexistente |
| versão de outra empresa | `404 pricing.policy_not_found` | `[Escolher política]`, sem revelar existência |

**[LACUNA] `L-UX-04` — não há seletor de versão.** O contrato exige escolha **explícita** de `pricing_policy_version_id`, mas **nenhuma rota** lista as versões de forma "escolhível por item" (a `E14` exige `{id}` da política). **[PROPOSTA]** o seletor usa `GET /pricing-policies` (lista) + `GET /{id}?version=` (conteúdo) — duas chamadas, sem rota nova. Isso é decisão de engenharia, não de contrato: registrar como `L-UX-04`.

### 9.2 Drift e snapshot — o que a tela fará quando existir

| Situação | Comportamento proposto | Base |
| --- | --- | --- |
| preço já gravado, custo mudou | **não** recalcular; exibir `Preço congelado em {data}. O custo atual é diferente.` com link `[Recalcular como correção]` | snapshot é a verdade (§6.1) |
| política mudou | idem: o preço gravado aponta para a versão usada | §6.5 |
| correção explícita | novo `snapshot` com `supersedes_id`; a tela mostra a cadeia | §6.5 |
| `drift` | **sem rota** (`P-B1-18` adiou para o B2); a tela **não** promete detecção | `P-B1-18` |

---

## 10. Acessibilidade e ergonomia

**[PROPOSTA]** Requisitos verificáveis em navegador, alinhados ao que o produto já exige nas telas de ficha técnica (recolhíveis por `aria-expanded`/`aria-controls`, foco devolvido ao campo de origem).

| ID | Requisito | Verificação |
| --- | --- | --- |
| **A-11** | todo campo tem `<label>` associado; o `%` é **texto** ao lado, não parte do `name` | inspeção + leitor de tela |
| **A-12** | erro de campo anunciado por `aria-live="polite"`, com o texto exato do `Request` | inspeção |
| **A-13** | a lista de versões é navegável por teclado com `aria-current` na versão aberta | `Tab` + setas |
| **A-14** | o `SearchableSelect` de item mantém `aria-activedescendant` e busca sem acento | já implementado **[CÓDIGO]** |
| **A-15** | o `AlertDialog` de publicação prende o foco e devolve ao botão de origem ao cancelar | já implementado no padrão de diálogo |
| **A-16** | nenhuma informação depende só de cor: o selo "Incompleta" tem ícone **e** texto | inspeção |
| **A-17** | `E15`/`E16` preservam os dados digitados em qualquer falha de rede | teste manual com rede desligada |
| **A-18** | copiar `policy_hash`/`price_hash` usa botão com `aria-label` explícito | inspeção |

### 10.1 Larguras de referência

| Tela | Mínimo | Observação |
| --- | --- | --- |
| `E13` | 1.280 px | grid de 5 colunas |
| `E14` | 1.280 px | duas colunas (240 px + resto); em < 1.024 px a lista de versões vira `select` |
| `E15`/`E16` | 960 px | formulário de coluna única; tabela de itens rola horizontalmente |
| bloco de preço (§9) | 960 px | custo e preço lado a lado; em < 768 px empilham (custo **acima**) |

**[PROPOSTA]** No empilhamento, o custo fica **acima** do preço de propósito: a leitura é "isto é custo; isto é preço".

---

## 11. Mapa tela → contrato (campo por campo)

### 11.1 Consumo por tela

| Tela | Chamada | Campos consumidos | Campos **ignorados** de propósito |
| --- | --- | --- | --- |
| `E12` | `GET /pricing-policies/permissions` | `view`, `create`, `update` (o `403` **é** o estado restrito) | `delete` (sempre `false`) |
| `E13` | `GET /pricing-policies` | `data[].id`, `name`, `latest_version.{version,default_markup_percent,created_at}` | `latest_version.policy_hash` (não usado na lista) |
| `E14` | `GET /pricing-policies/{id}?version=N` (`N` = **número** da versão) | `data.policy.*`, `data.versions[]`, `data.version.*` | `updated_at` da política (sem `PUT`, não muda) |
| `E15` | `POST /pricing-policies` | resposta `data.policy.id`, `data.version.id/version` | `policy_hash` (exibido só em `E14`) |
| `E15`/`E16` (auxiliar) | `GET /catalog/items?search=&per_page=50` | `data[].id/code/name/unit/unit_label/status` | `description`, `modality`, custos — o seletor só precisa identificar o item (`L-UX-07`) |
| `E16` | `POST /pricing-policies/{id}/versions` | idem | idem |
| §9 | **[LACUNA]** | — | — |

### 11.2 Campos que a tela **nunca** envia

| Campo | Por que não |
| --- | --- |
| `company_id` | vem do `company.context`; a tela não é autoridade (§8.5.1, `assertStoreIgnoresClientCompanyId` de B0.3) |
| `pricing_policy_id` | vem da rota |
| `version` | atribuído pelo servidor (`max + 1`) |
| `policy_hash` | derivado (`PricingHasher`) |
| `created_by` | auditoria, não payload |
| qualquer chave fora da whitelist | recusada com `422` nominal **[CÓDIGO]** |

### 11.3 Códigos de erro que a tela trata

| Código | HTTP | Origem | Tratamento de tela |
| --- | --- | --- | --- |
| — (validação) | `422` | camada 1 | erro por campo, texto do `Request` |
| `pricing.policy_version_invalid` | `422` | camada 2 | âncora → campo; sem âncora, faixa |
| `pricing.policy_not_found` | `404` | política/versão | não encontrado, sem revelar existência; **com** `errors.version` → "esta versão não existe"; **sem** âncora → "política não encontrada" (`D-UX-03`, §8.4.2) |
| `pricing.policy_missing` | `422` | motor | CTA "Criar política" (só em fluxo de preço) |
| `pricing.policy_incomplete` | `422` | motor | CTA "Completar versão" |
| `pricing.cost_unavailable` | `422` | motor | CTA para pendências da ficha |
| `pricing.invalid_result` | `500` | motor | renderiza a `message` do contrato (`Resultado de precificação inválido.`) + `[Falar com o suporte]`; **nada** é gravado e **nenhum** número é exibido |
| `403` (middleware) | `403` | permissão | §8.2 |

**[CONTRATO]** `pricing.quantity_mismatch` **não existe** — a tela não pode exibi-lo.

### 11.4 Âncoras de erro → campo

**[PROPOSTA]** Mapa determinístico entre `errors.<chave>` e o campo que recebe foco. Chaves não reconhecidas → faixa no topo (nunca "erro desconhecido" sem contexto).

| `errors.<chave>` | Campo / destino | Foco |
| --- | --- | --- |
| `name` | input `Nome da política` | input |
| `default_markup_percent` | input `Markup padrão` | input |
| `item_markups` (sem índice) | bloco `Markups por item` | `[+ Adicionar item]` |
| `item_markups.{n}` | bloco do item `n` | bloco |
| `item_markups.{n}.catalog_item_id` | seletor de item | `SearchableSelect` |
| `item_markups.{n}.markup_percent` | input de markup do item | input |
| `markup_percent` | `default_markup_percent` (precificação) ou o campo do item, conforme `errors` | primeiro campo citado |
| `catalog_item_id` | seletor de item | `SearchableSelect` |
| `items` | lista de itens | primeiro item com erro |
| `version` | nenhum campo visível (parâmetro de URL ou numeração do servidor) → faixa; **duas** mensagens possíveis, escolhidas pelo `code`/`message` do servidor: `404` → `Esta versão não existe nesta política.` + `[Abrir a última versão]`; `422 pricing.policy_version_invalid` → `Não foi possível numerar a nova versão. Nada foi gravado. Tente novamente.` | faixa |
| `id` | nenhum campo (vem da rota) → `404` → página `Política não encontrada.` + `[Voltar para a lista]` | página |
| chave fora da whitelist | faixa no topo (erro de cliente, não de usuário) | topo |

**[CONTRATO]** a mensagem exibida é sempre a `message` do servidor; a tela **não** reescreve texto de erro de domínio nem inventa mensagem para chave desconhecida.


---

## 12. Lacunas e decisões pendentes

### 12.1 Lacunas de contrato/código que a UX não pode resolver sozinha

| ID | Lacuna | Impacto na experiência | Quem decide |
| --- | --- | --- | --- |
| **L-UX-01** | `E13` não traz `item_markups`; "incompleta com override" × "incompleta sem nada" são indistinguíveis | selo da lista é grosseiro | Engenharia (2 chamadas) ou contrato (campo aditivo) |
| **L-UX-02** | `item_markups` só vem da versão pedida | um `GET` por troca de versão | Engenharia |
| **L-UX-03** | não existe rascunho; `POST` cria política **e** versão | sem "salvar e continuar depois" | **Contrato** (não há o que decidir na UI) |
| **L-UX-04** | não há rota "escolher versão para o item" | seletor de versão no fluxo de preço fica em 2 chamadas | Engenharia + `P-B1-18` |
| **L-UX-05** | `E12` não devolve rótulo humano do escopo | tela restrita cita o slug técnico | decisão de nomenclatura (`D-UX-02`) |
| **L-UX-06** | nenhuma rota de preço/snapshot/drift | §9 inteiro é desenho sem execução | `P-B1-18` (adiado ao B2) |
| **L-UX-07** | não há rota de *options* de **itens** e `GET /catalog/items` exige `commercial.catalog,view` | gestor de preço sem escopo de catálogo não consegue montar markup por item | Gerente (conceder os dois escopos) ou contrato (rota de options de itens) |

### 12.2 Decisões pendentes (formato de resposta única)

| ID | Pergunta | Opções | Recomendação |
| --- | --- | --- | --- |
| **D-UX-01** | publicar item de menu "Precificação"? | (a) não, entrar por Configurações comerciais; (b) sim, item sob Comercial | **(a)** agora; (b) quando o B2 abrir |
| **D-UX-02** | rótulo humano de `commercial.pricing_policies` | (a) "Precificação"; (b) "Política de preços"; (c) "Markup" | **(a)** |
| **D-UX-03** | a tela distingue `404` de versão × de política? | **(resolvida na medição)** `errors.version` existe (`PricingPolicyService::detail():277-279`) | distinguir: com âncora → "esta versão não existe"; sem âncora → "política não encontrada" — sem enumerar versões |
| **D-UX-04** | avisar quando a nova versão é idêntica à última | (a) avisar sem bloquear; (b) silêncio; (c) bloquear | **(a)**; (c) exigiria errata |
| **D-UX-05** | "copiar da versão anterior" nasce já selecionado? | (a) sim (fluxo real é ajuste); (b) não (em branco) | **(a)**, com cópia explícita no rótulo |
| **D-UX-06** | quem vê o histórico de versões | (a) todo `view`; (b) só `update` | **(a)** — é leitura, e preços gravados apontam para lá |
| **D-UX-07** | mostrar `policy_hash` na interface? | (a) sim, abreviado com copiar; (b) não | **(a)** — é a prova de "o que foi publicado" |
| **D-UX-08** | o bloco de preço (§9) exibe `price_hash`? | (a) sim, secundário; (b) só em detalhe/auditoria | **(a)** secundário; nunca em destaque |

**[RESUMO]** ficam **sete** decisões abertas — `D-UX-01`, `D-UX-02` e `D-UX-04`…`D-UX-08`; `D-UX-03` está **resolvida pela medição** e permanece na tabela apenas como registro de que a pergunta existiu e o código a respondeu.

### 12.3 Riscos de experiência

| Risco | Probabilidade | Efeito | Mitigação proposta |
| --- | --- | --- | --- |
| gestor confunde markup com margem | alta | preço errado com aparência de correto | nota permanente `Markup não é margem.` + fórmula visível (`§8.5`) |
| usuário procura "editar versão" | alta | frustração / pedido de mudança de contrato | substituto explícito: "criar nova versão a partir desta" |
| usuário procura "versão vigente" | alta | expectativa de vigência que não existe | rótulo `última versão` + explicação de que a escolha é **no item** |
| política criada sem padrão por engano | média | itens deixam de precificar | nota sob o campo; selo `Incompleta` nas duas telas |
| apresentar custo como preço | média (histórico do produto) | risco comercial real | `I-3` + nota herdada `Custo calculado não é preço de venda.` |
| expectativa de que o agente configura | média | promessa sem contrato | rótulo `Demonstração` + §4.3 |
| gestor de preço **sem** `commercial.catalog,view` | média | não consegue montar markup por item (o seletor não carrega) | aviso explícito no seletor + `L-UX-07` (`B2-UX-P07`): conceder os dois escopos ao perfil que define markup |
| dois registros com o **mesmo nome** de política | baixa | linha ambígua na lista, escolha errada | nome **não** tem `unique` no schema (§8.3.1): lista diferencia por versão/data e `E15` avisa sem bloquear |

---

## 13. Ordem de implementação recomendada

**[PROPOSTA]** Ordem de **dependência**, não cronograma. Cada passo só começa quando o anterior está verde; passos marcados **BLOQUEADO** não podem ser iniciados sem decisão registrada em §12.

| # | Passo | Pré-requisito real | Entrega de UI | Bloqueio |
| --- | --- | --- | --- | --- |
| **1** | gate de capacidade + rota | `commercial.pricing_policies` concedido na empresa (M-C aplicada) | `E12` + rota registrada **interna** (sem item de menu, `route = NULL` mantido) | **[DECISÃO PENDENTE]** `D-UX-01` (`P-B1-23`: nenhum item de menu antes de a tela existir) |
| **2** | lista de políticas | passo 1 | `E13` com `DataGrid`, selo derivado, onboarding vazio | requer decisão sobre `L-UX-01` (selo grosseiro é aceitável no 1º corte) |
| **3** | detalhe + histórico | passo 2 | `E14` com `?version=` (**número**, não `id`), painel de conteúdo, hash abreviado | `D-UX-06`, `D-UX-07` (`D-UX-03` já resolvida) |
| **4** | criação de política + v1 | passo 3 | `E15` com confirmação de imutabilidade e âncoras de erro | `D-UX-02` (rótulo do escopo) + `L-UX-07` (escolher item exige `commercial.catalog,view`) |
| **5** | nova versão | passo 4 | `E16` com copiar-da-versão e numeração pelo servidor | `D-UX-04`, `D-UX-05` |
| **6** | bloco de preço no item | passo 5 **+** B2 (orçamento) **+** rota de precificação | §9 | **BLOQUEADO** — `P-B1-18`, `L-UX-04`, `L-UX-06` |
| **7** | estados de drift/correção | passo 6 **+** rota de drift | §9.2 | **BLOQUEADO** — sem contrato |

### 13.1 Por que a ordem é esta

| Dependência | Motivo |
| --- | --- |
| lista antes de detalhe | `E14` precisa de `{id}`; sem lista o usuário só chega por URL |
| detalhe antes de criação | o gestor precisa **ver** o que existe antes de criar; e a criação termina no detalhe |
| criação antes de nova versão | `E16` exige política existente e uma versão para copiar |
| preço **depois** de tudo | preço é consumo da política; sem política publicada não há o que aplicar |
| drift por último | nem tem contrato |

### 13.2 Proibições de implementação (herdadas do contrato)

| Proibição | Base |
| --- | --- |
| **nunca** calcular preço no cliente | §7, `I-1` |
| **nunca** exibir preço a partir do custo sem política | `I-3` |
| **nunca** enviar `company_id`/`version`/`policy_hash` | §5.7 (whitelist fechada) |
| **nunca** oferecer edição/exclusão de versão publicada | §5.7 |
| **nunca** exibir campo que o schema **não** tem (vigência, piso/preço mínimo, tributos, `is_active` de política) | `P-B1-24`, §9.7 |
| **nunca** publicar item de menu antes de a tela existir | `P-B1-23` (`route = NULL`) |
| **nunca** introduzir markup, margem, imposto ou desconto padrão na UI | DA-03 |
| **nunca** gravar por agente neste fluxo | §4.12.1, categoria `deny` |

---

## 14. Critérios de aceite de UX (verificáveis)

**[PROPOSTA]** Cada critério é observável em navegador, sem inspeção de código. A Engenharia pode recusar um critério, mas não ignorá-lo em silêncio.

| ID | Critério | Como verificar | Passo (§13) |
| --- | --- | --- | --- |
| **CA-UX-01** | a tela **nunca** exibe preço calculado a partir do custo sem política aplicada | busca por valor monetário em tela sem política cadastrada → nenhum | 2 |
| **CA-UX-02** | a palavra **margem** só aparece na forma negativa (`Markup não é margem.`) | inspeção de todos os textos | 4 |
| **CA-UX-03** | toda versão publicada é **somente leitura**: nenhum input editável na `E14` | 0 campos editáveis na aba de conteúdo | 3 |
| **CA-UX-04** | criar versão **nunca** pede número: a tela não exibe `v{n}` antes da resposta | criar v2 → só aparece depois do `201` | 5 |
| **CA-UX-05** | política sem markup padrão mostra selo `Incompleta` na lista **e** no detalhe | criar política só com override → selo nas duas telas | 4 |
| **CA-UX-06** | `422` de domínio foca o campo citado em `errors` | enviar markup com 5 decimais → foco no input de markup | 4 |
| **CA-UX-07** | `404` não distingue política inexistente de política de outra empresa | trocar id na URL por id de outra empresa → mesma tela | 3 |
| **CA-UX-08** | `403` não revela conteúdo | usuário sem `view` → tela restrita, sem nome de política | 1 |
| **CA-UX-09** | o gasto na tela é **1 chamada por tela** + 1 por troca de versão | contagem de requisições na aba de rede | 3 |
| **CA-UX-10** | falha de rede em `E15`/`E16` preserva o que foi digitado | desligar rede e tentar salvar | 4/5 |
| **CA-UX-11** | nenhuma tela oferece editar, excluir ou ativar versão | busca por essas ações → ausentes | 3/4 |
| **CA-UX-12** | o fluxo de precificação não é anunciado como disponível | nenhuma promessa de "preço" fora do bloco §9 (bloqueado) | 2 |
| **CA-UX-13** | todo erro exibe a `message` do servidor, sem reescrita | comparar tela e resposta da API | 3 |
| **CA-UX-14** | `delete` nunca é usado como gate (é sempre `false`) | esconder ações por `view`/`update` apenas | 1 |
| **CA-UX-15** | `?version=` carrega o **número** da versão, nunca o `id`: abrir `?version=<id>` de uma linha real cai em `Esta versão não existe nesta política.` (nunca numa versão "parecida") | pegar `data.versions[0].id` (o `id` é sempre maior que a contagem de versões) e usar como `?version=` → faixa de erro + `[Abrir a última versão]` | 3 |
| **CA-UX-16** | o seletor de item busca **no servidor** (`search` + `per_page`), sem baixar o catálogo inteiro, e mostra estado próprio quando falta `commercial.catalog` | digitar no seletor com a aba de rede aberta → uma requisição por termo, `per_page ≤ 100`; sem o escopo → aviso, não lista vazia | 4 |

### 14.1 Não objetivos aceitos

| Não objetivo | Motivo |
| --- | --- |
| editar versão publicada | contrato proíbe (§5.7) |
| definir "versão vigente" | a escolha é **no item**, por id (§4.12.1) |
| simular preço na tela de política | simulação é do fluxo de item, não da configuração |
| aprovar política por fluxo de aprovação | não existe rota de aprovação; escrita é humana com permissão (§7) |
| configurar por agente | agente em `deny` neste escopo (§4.12.1) |

---

## 15. Encerramento

### 15.1 O que esta proposta **não** decide

| Tema | Por que não cabe aqui |
| --- | --- |
| valor de markup, margem, piso, tributo ou desconto | decisão de negócio do Gerente (DA-03, `P-B1-24`) |
| existência de vigência de política | fora do schema (§9.7) |
| contrato HTTP de `snapshot`/`drift` | adiado ao B2 (`P-B1-18`) |
| escopo `commercial.pricing_policies` no menu | `P-B1-23`, `route = NULL` |
| regras de aprovação por agente | F6 permanece `deny` para escrita |

### 15.2 Declarações de conformidade desta entrega

| Declaração | Verificação |
| --- | --- |
| nenhum código, tela, componente, serviço ou rota de frontend criado | `git status` do repositório |
| nenhuma API, entidade, tabela, migration ou permissão criada ou alterada | idem |
| nenhuma dependência adicionada | `composer.json`/`package.json` intocados |
| nenhum contrato alterado (`GRAF-COM-B1-ARQ-02` R8 preservado) | documento somente lido |
| nenhum valor de markup, margem, imposto ou desconto proposto como regra | §8.5, §9, §15.1 |
| nenhum arquivo de `frontend/` ou `backend/` tocado **nesta rodada** | `git status`: as **310** entradas da árvore são **herdadas** (entregas anteriores, não commitadas); nenhuma delas tem `mtime` desta entrega — os arquivos de `frontend/` mais recentes são de **08:07–09:18** de 19-nov, anteriores à redação deste documento |
| afirmações **[CÓDIGO]** conferidas por leitura no dia da entrega | `PricingPolicyController::permissions()` (`:68-83`), `index()` (`:92-97`), `show()` (`:108-117`, docblock `:102-106` = `?version=N` é número), `ShowPricingPolicyRequest`, `PricingPolicyService::detail()`/`assertItemsBelongToCompany()`, `PricingPolicyPresenter`, `StorePricingPolicy*Request`, `CatalogItemController::index()` (`:36-43`) / `options()` (`:51-62`, só **categorias**), `CatalogItemIndexRequest`, migration **M-C** (mtime **17-nov**) |
| o contrato `GRAF-COM-B1-ARQ-02.md` **não** foi alterado nesta rodada | `mtime` 17-nov-2026 10:19, anterior a esta entrega (o `M` do `git status` é herdado, da revisão R8) |
| nenhuma suíte, build ou roteiro executado | nada executável mudou |
| sem commit, push ou deploy | `git log` inalterado |

### 15.3 Pendências registradas

| ID | Pendência | Encaminhamento |
| --- | --- | --- |
| **B2-UX-P01** | responder `D-UX-01`…`D-UX-08` (§12.2) — **7 abertas** (`D-UX-03` já resolvida na medição) | Gerente (negócio) + Engenharia (arquitetura) |
| **B2-UX-P02** | decidir `L-UX-01` (selo da lista) | Engenharia: aceitar selo grosseiro no 1º corte ou 2 chamadas |
| **B2-UX-P03** | ~~confirmar se `errors.version` existe no `404` de versão~~ — **RESOLVIDA**: existe (`PricingPolicyService::detail():277-279`) | encerrada; `D-UX-03` fechada em §12.2 |
| **B2-UX-P04** | `L-UX-03` (sem rascunho) permanece aberta | **contrato**; esta proposta não a resolve |
| **B2-UX-P05** | `L-UX-04`/`L-UX-06` (seletor de versão e rotas de preço) | dependem do B2 e de `P-B1-18` |
| **B2-UX-P06** | os passos 6 e 7 (§13) não têm contrato | **STOP** — não implementar |
| **B2-UX-P07** | `L-UX-07` (o seletor de item depende de `commercial.catalog,view`) | Gerente concede os dois escopos ao gestor **ou** contrato cria options de itens |

### 15.4 Próximo passo recomendado

1. Gerente responde `D-UX-01`, `D-UX-02`, `D-UX-04`…`D-UX-08` (§12.2) — `D-UX-03` já está fechada pela medição **[CÓDIGO]** e não bloqueia nada.
2. Engenharia revisa `L-UX-01`…`L-UX-07` e classifica cada uma em "aceitável no 1º corte" ou "exige errata".
3. Só então abrir o passo 1 (§13) com `E12`, que é a menor unidade verificável e não depende de nenhuma lacuna.

**[FIM DO DOCUMENTO]**
