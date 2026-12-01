# GRAF-COM-B1-C-UI-01 — ERRATA CONTRATUAL DE NAVEGAÇÃO DO COMERCIAL B1

**Produto:** GPROS Gráfica / Agiliza · **Módulo:** Comercial (B1) · **Fase:** `C-UI-01` (errata da contradição `C-UI-01` do relatório `GRAF-COM-B1-UI-READY-01`)
**SPEC de origem:** `GRAF-COM-B1-C-UI-01` — errata contratual de navegação
**Natureza desta entrega:** **documentação contratual** — nenhum código, rota, migration, seeder, permissão, dependência, configuração ou dado é criado ou alterado
**Decisão que a errata formaliza:** **H-1**, aprovada pelo Gerente em **17/11/2026**
**Data:** 17 de novembro de 2026

## §0 Controle do documento

| Campo | Valor |
| --- | --- |
| Documento | `docs/reports/GRAF-COM-B1-C-UI-01-errata.md` — **único artefato desta fase** |
| Revisão | **R1** — correção da **§6.4** (a aprovação de rota HTTP de descarte **não** revoga `H-1`) e **aplicação** das **nove** âncoras no `GRAF-COM-B1-ARQ-02` **R8** (§17.10), pela SPEC `GRAF-COM-B1-C-UI-01-FIX-R8`; **R0** — primeira emissão (17-nov-2026) |
| Entrada | `GRAF-COM-B1-ARQ-02.md` **R7**, `GRAF-COM-B1-UX-01-relatorio.md` (9-nov-2026), `GRAF-COM-B1-UI-READY-01-relatorio.md` (17-nov-2026) e a **decisão gerencial H-1** de 17-nov-2026 |
| Contradição corrigida | **`C-UI-01`** — `ARQ-02` §5.2.2 (linha **1322**) proíbe **qualquer** ponto de entrada no Catálogo, enquanto §13.8 exige o caminho **Catálogo → configuração → `preview`** (`T-HM-01`, linha **2671**) e a exibição do bloqueio real “**no caminho comercial**” (`T-HM-03`, linha **2673**) |
| Trechos substituídos/complementados | **9** âncoras — §5.2.1 (linha 1318), §5.2.2 (linha 1322 + linhas de consequência 1326, 1329, 1330, 1331), §13.8 (`T-HM-01`, linha 2671), §18 (`P-B1-14`, linha 3179) e §20.1 (critério 21, linha 3263) — inventário completo em **§4.1** |
| Decisões formalizadas | **`D-UX-01`** (exceção H-1: **uma** ação “Configurar” no item do Catálogo) e **`D-UX-02`** (rascunho sem orçamento, sem descarte) |
| Arquivos alterados | **2** — este documento (**R1**) e `docs/reports/GRAF-COM-B1-ARQ-02.md` (**R8**): as **9** âncoras de §4 foram aplicadas em 17-nov-2026 e `C-UI-01-P01` está **ENCERRADA** (§7.2) |
| Código / banco / suítes | **nenhum** — nada de `backend/`, `frontend/`, migration, banco, build, `tsc`, suíte, commit, push ou deploy |
| Veredito | **ERRATA CONCLUÍDA** — `C-UI-01` resolvida documentalmente, `D-UX-01` (exceção) e `D-UX-02` formalizadas, `T-HM-01`/`T-HM-03` compatibilizados e **preservados como gates abertos**; **nenhum STOP** disparado (§9) |

### §0.1 Método e ferramentas (AGENTS.md — CodeGraph primeiro)

| Passo | Ferramenta | O que fixou |
| --- | --- | --- |
| 1 | `codegraph_explore` — `ItemConfigurationController`, `ItemConfigurationService`, `archive`, rotas de `commercial/configurations` | **56 símbolos / 3 arquivos**; `archive()` **existe no serviço** (`findForUpdate` → `assertNotLocked` → `assertDraft` → auditoria) e **não** tem rota; índice sem aviso de desatualização (`codegraph sync` desnecessário — nenhum arquivo de código foi tocado) |
| 2 | Leitura dirigida de `backend/app/Modules/Commercial/Routes/api.php` (114–158) | bloco `configurations` = **1** `prefix` + **8** rotas (`permissions`, `options`, `index`, `store`, `show`, `update`, `preview`, `copy`); **nenhuma** `DELETE` e **nenhuma** rota de transição de estado; o próprio comentário declara “*Sem `DELETE` […] a rota de transição não é desta fase*” |
| 3 | Leitura dirigida dos contratos (sem releitura integral) | `ARQ-02` §5.2.1 (1306–1318), §5.2.2 (1320–1331), §5.6.8 (1697–1719), §13.8 (2667–2677), §18 (3159–3194), §19 (3196–3215), §20.1 (3263); `UX-01` (117–231); `UI-READY-01` §3 (117–170), §6 (266–316), §7 (320–372), §8 (376–390), §11 (426–436) |
| 4 | `git status --porcelain` | **263** entradas, todas herdadas — **53** em `backend/`, **18** em `frontend/`; nada desta fase |

**Fontes obrigatórias da §2 da SPEC consultadas:** `ARQ-02` R7 §5.2.2, §13.8 e invariantes relacionados; `UX-01` (fluxo, estados, `D-UX-01`/`D-UX-02`); `UI-READY-01` §3, §6, §7, §8 e §11. **Nenhuma auditoria geral foi executada** e nenhum documento fora dessa lista foi relido por inteiro.

### §0.2 O que esta fase **não** fez

- **Não** implementou nada: nenhuma tela, rota de frontend, serviço, componente, migration, seeder ou permissão.
- **Não** criou comportamento de interface para `preview` (`CB1-E07`) nem para `copy` (`CB1-E08`) — proibido pela §5 da SPEC.
- **Não** aplicou o texto no `ARQ-02` (produção de **um único documento**, §6 da SPEC); a aplicação ficou registrada como `C-UI-01-P01`.
- **Não** respondeu pendências alheias: `E07`/`E08`, descarte de rascunho, `GET /cost-rules/{id}`, telas de gestor e políticas de retenção continuam **como estavam** (§7).
- **Não** executou build, `tsc`, suíte, migration, `SELECT` ou deploy; **não** fez commit, push ou deploy.

---

## §1 Referências e versões

| Fonte | Versão / data | Trechos usados | O que fixou para esta errata |
| --- | --- | --- | --- |
| `GRAF-COM-B1-ARQ-02.md` | **R7** (linha 13) | §5.2 (1260–1279), §5.2.1 (1306–1318), **§5.2.2 (1320–1331)**, §5.6.8 (1697–1719), §5.7 (1767), **§13.8 (2667–2677)**, §18 (3159–3194), §19 (3196–3215), §20.1 (3263) | texto normativo **anterior** de `D-UX-01 = b`, das consequências e do gate `T-HM-01`/`T-HM-03`; `P-B1-14` como bloqueio do frontend; critério de aceite 21 |
| `GRAF-COM-B1-UX-01-relatorio.md` | 9-nov-2026 (linha 5) | §1–§5 (fluxo, estados, permissões → interface), §9 (207–217), pendências (221–230) | fluxo-alvo × fluxo-ponte; **estados** da configuração; permissões → interface; **origem** das opções `(a)`/`(b)` de `D-UX-01`/`D-UX-02` |
| `GRAF-COM-B1-UI-READY-01-relatorio.md` | 17-nov-2026 (linha 6) | §3 (117–170), §6 (266–316), §7 (320–372), §8 (376–390), §11 (426–436) | contradição `C-UI-01` (§7.2), hipóteses **H-1/H-2** (§7.3), fluxo **A** e incrementos **I-1…I-5** (§6.2), plano pronto (§8), pendências `UI-READY-P01`…`P07` |
| **Decisão gerencial H-1** | **17-nov-2026** | ato de aprovação registrado nesta errata (§3) | autoriza **exclusivamente** a ação “Configurar” e formaliza `D-UX-02` |
| Código medido (não alterado) | árvore atual | `Commercial/Routes/api.php:114–158`; `ItemConfigurationController`; `ItemConfigurationService` (`archive()`); `ItemConfigurationIndexRequest`; `QuoteItemConfigurationPresenter` | fatos que as regras de `D-UX-02` pressupõem: **8** rotas sem `DELETE`/transição, `POST` nasce `draft` com versão pinada no servidor, `PUT` recusa fora de `draft` e configuração ligada a orçamento |

**Precedência normativa declarada.** Enquanto o `ARQ-02` não receber a revisão **R8** (`C-UI-01-P01`): (i) o **texto anterior** de §5.2.2 / `P-B1-14` / `T-HM-01` / critério 21 permanece **registrado e citável** — o histórico **não** foi reescrito; (ii) o **texto substitutivo da §4** desta errata é a **norma vigente** para a navegação do B1; (iii) em caso de divergência entre os dois, **prevalece esta errata**, e a divergência é **defeito de aplicação**, não decisão nova.

---

## §2 Contradição original (`C-UI-01`)

### §2.1 As cláusulas em conflito — citação literal

| # | Âncora | Texto vigente até esta errata |
| --- | --- | --- |
| 1 | `ARQ-02` §5.2.2, linha **1322** | “A configuração de item comercial é usada **dentro do processo comercial** (orçamento/item — **B2**). **Não** existe ponto de entrada no **Catálogo**: nenhuma aba, nenhuma ação de linha, nenhum item de menu e **nenhum acesso temporário** em forma de ponte. É a opção **(b)** de `D-UX-01` no `GRAF-COM-B1-UX-01`; a ponte descrita naquele relatório fica **rejeitada** para este produto.” |
| 2 | `ARQ-02` §13.8, linha **2671** (`T-HM-01`) | “**abrir item do catálogo** → criar configuração → `preview` com dados reais” |
| 3 | `ARQ-02` §13.8, linha **2673** (`T-HM-03`) | “bloqueio real do motor (D-2) **exibido no caminho comercial**” |
| 4 | `ARQ-02` §18, linha **3179** (`P-B1-14`) | “construir só **depois** de B2 […] **nenhum** ponto de entrada no Catálogo” |

### §2.2 Por que não era resolvível por interpretação

- A cláusula 1 veda **duas** coisas distintas, e ambas são necessárias ao gate: “**nenhuma ação de linha**” e “**nenhum acesso temporário em forma de ponte**”. `T-HM-01` começa exatamente por “abrir item do catálogo” e precisa de uma ação que **saia** do Catálogo em direção à configuração.
- `T-HM-03` exige o bloqueio do motor “**no caminho comercial**” — e o único caminho comercial existente é o do Catálogo, porque o orçamento (**B2**) **não existe** (`UI-READY-01` §7.1, **F-2**: sem rota `/quotes`, sem model, sem tabela).
- Consequência medida: `T-HM-01` e `T-HM-03` eram **inexecutáveis por construção**, e o gate de homologação do B1 (`ARQ-02` §19, fase **F7**) não fechava — não por falta de código, mas por **conflito de texto**.

### §2.3 Alcance do bloqueio (antes desta errata)

| Efeito | Estado anterior |
| --- | --- |
| Frontend da configuração (`CB1-E01`…`CB1-E06`) | **bloqueado** (`P-B1-14`: “bloqueia o frontend da configuração”) |
| `T-HM-01` / `T-HM-03` | **inexecutáveis** (`UI-READY-01` §7.2) |
| Fase **F7** (`ARQ-02` §19) | dependia de gates que o próprio contrato impedia |
| API `CB1-E01`…`CB1-E08` | **íntegra e homologada** — sem consumidor de tela (o problema nunca foi de backend) |

### §2.4 O que **não** era contradição (e continua valendo)

- **Destino** da configuração: dentro do processo comercial (**B2**) — cláusula preservada, não derrogada.
- **Proibição de área administrativa**: aba no Catálogo, lista de “todas as configurações”, contador e módulo independente seguem **proibidos**.
- **Nenhum item de menu**: os três escopos (`commercial.configurations`, `commercial.cost_rules`, `commercial.pricing_policies`) continuam com **`route = NULL`** (M-A/M-B/M-C) — a errata **não** publica menu.
- **Regras de custo** (`E09`…`E11`) e **precificação** (`E12`…`E16`): continuam **sem tela** (`§5.6.8`, `§5.7` linha 1767, `P-B1-23`) — fora desta errata.
- **Permissões**: `D-B1-07` e os escopos provisionados **não mudam**.

---

## §3 Decisões gerenciais aprovadas (17/11/2026)

### §3.1 H-1 — o ato aprovado

| Campo | Conteúdo |
| --- | --- |
| Decisão | **H-1** — **manter** `D-UX-01 = b` como regra geral e abrir **uma exceção controlada** à proibição anterior, formalizando `D-UX-02` na mesma decisão |
| Data | **17/11/2026** |
| Origem | `UI-READY-01` §7.3 (hipóteses H-1/H-2) e §11 (`UI-READY-P01`/`P02`) |
| Objeto | autorizar **uma única** ação contextual **“Configurar”** no item do **Catálogo** e responder `D-UX-02` |
| Efeito sobre `D-UX-01` | **não** é adoção da opção **(a)** da `UX-01` (linha 214): a regra geral continua **`b`**; o que passa a existir é a **exceção `H-1`**, nominal e posicional, sem alterar o **destino** definitivo (item do orçamento — **B2**) |
| Efeito sobre `T-HM-01`/`T-HM-03` | a **premissa de navegação** deixa de ser contraditória; **os dois gates continuam abertos** (§5) |
| Efeito sobre `P-B1-14` | deixa de ser bloqueio total do frontend; passa a **limite de escopo** (§4.3) |
| Não autoriza | menu, aba, lista, contador, módulo independente, alteração de permissões, descarte de rascunho, vínculo com orçamento, interface de `preview`/`copy` |

**[FATO] O que a H-1 não fez.** Não alterou `D-B1-07`, não provisionou escopo, não publicou `route`, não criou rota de backend, não respondeu `E07`/`E08` e não converteu a `UX-01` em documento aprovado por inteiro (`UI-READY-P06` segue aberto — a `UX-01` continua, na linha **14**, como “PROPOSTA ENTREGUE — AGUARDANDO ENGENHARIA E GERENTE”).

### §3.2 `D-UX-01` — exceção controlada H-1 (regra geral `b` + exceção)

**Redação anterior de `D-UX-01` (literal, preservada).**

> `UX-01` §9, linha **214**: “A ação contextual no Catálogo viola ‘não criar aba administrativa no Catálogo’? **(a)** não — ação que navega, sem aba/lista/contadores (recomendado; viabiliza a ponte); **(b)** sim — então nenhuma entrega de frontend antes de B2”.

> `ARQ-02` §5.2.2, linha **1322** (registro vigente até esta errata): “**Não** existe ponto de entrada no **Catálogo**: nenhuma aba, nenhuma ação de linha, nenhum item de menu e **nenhum acesso temporário** em forma de ponte. É a opção **(b)** de `D-UX-01` no `GRAF-COM-B1-UX-01`; a ponte descrita naquele relatório fica **rejeitada** para este produto.”

**Decisão (exceção).** A regra geral **continua `b`**: não há aba, não há área, não há menu. Autoriza-se **exclusivamente** uma ação contextual **“Configurar”**, no **item do Catálogo**, que **navega** para a tela de configuração daquele item — exceção nominal e posicional, não adoção de `(a)`.

| # | Restrição (normativa) | Como se verifica (sem interpretar) |
| --- | --- | --- |
| R-1 | **Não criar menu Comercial** | nenhum item novo em `modules`/`module_functionalities`; os **3** escopos seguem `route = NULL`; menu do usuário inalterado |
| R-2 | **Não criar aba de configurações no Catálogo** | `/catalogo` não ganha `Tabs`/abas nem seção de configuração; diff da tela limitado à **ação** |
| R-3 | **Não criar lista ou contador administrativo** | nenhuma tela lista configurações de **todos** os itens; nenhum badge com contagem; a listagem `E03` só é usada **filtrada por item** dentro do workspace |
| R-4 | **Não transformar a configuração comercial em módulo independente** | nenhum escopo/`module` novo, nenhuma árvore de módulos alterada, nenhuma permissão nova |
| R-5 | **Não modificar permissões existentes** | `commercial.configurations` permanece com `view`/`create`/`update` exatamente como está; nenhum `module.permission` novo em rota existente |
| R-6 | **Destino definitivo = configuração dentro do item do orçamento (B2)** | quando B2 existir, a entrada passa a ser o item do orçamento e a ação no Catálogo **sai** (ou vira deep link interno do orçamento); o componente é o mesmo |

### §3.3 `D-UX-02` — rascunho sem orçamento (formalizada)

**Decisão.** Autoriza-se, **temporariamente**, criar e retomar configurações em estado **`draft`** **sem vínculo com orçamento**.

| # | Regra (normativa) | Consequência obrigatória | Base medida |
| --- | --- | --- | --- |
| D-1 | Identificar **claramente** o estado de rascunho | rótulo/selo **“Rascunho”** sempre visível no workspace e na retomada; texto explícito de que **não há vínculo com orçamento** | `UX-01` §3 (estados) + `POST` nasce `draft` com `linked_to_quote_item = false` (`ItemConfigurationService`) |
| D-2 | Permitir **retomada** pelas APIs **existentes** | usar `E03` (`GET /configurations?catalog_item_id={id}&status=draft`) e `E05` (`GET /{id}`) — **nada** de endpoint novo | `ItemConfigurationIndexRequest` (filtros `catalog_item_id` + `status`) |
| D-3 | **Não** disponibilizar **descarte** enquanto não existir endpoint HTTP aprovado | **nenhum** botão/rótulo “Descartar”, “Excluir”, “Arquivar” ou “Cancelar configuração”; nenhuma chamada a `archive()` | **8** rotas, **sem** `DELETE` e **sem** `PATCH /{id}/status`; `Routes/api.php:110-112` declara “a rota de transição não é desta fase” |
| D-4 | **Não** criar vínculo automático com orçamento | nenhum campo de orçamento no payload; nenhum `linked_to_quote_item` manipulado pela tela; nenhuma escrita fora de `E04`/`E06` | `POST` fixa `linked_to_quote_item = false`; `PUT` recusa configuração ligada a orçamento (`409 configuration.locked`) |
| D-5 | **Não** inventar expiração, exclusão, arquivamento ou conversão | nenhuma cópia de “expira em”, nenhum job, nenhuma transição de estado na tela; estados exibidos = os que o servidor devolve | `QuoteItemConfiguration::STATUSES` (`draft`/`ready`/`archived`) é do backend, não da tela |
| D-6 | **Preservar** validações e transições existentes | a tela **exibe** 409/422/403/404 do servidor sem “corrigir” nada; edição só em `draft` | `PUT` recusa fora de `draft` (422) e `configuration.locked` (409) |

**[FATO] Sobrevivência do rascunho.** Não há descarte, não há expiração e não há vínculo: o rascunho **persiste** no banco até decisão futura de produto (§7, `C-UI-01-P06`). Isso é **condição aceita** da exceção, não efeito colateral esquecido.

### §3.4 O que continua proibido

- Aba, seção, lista, contador ou “área de configuração” no **Catálogo**.
- Item de **menu** Comercial e qualquer publicação de `route`.
- Tela administrativa de “todas as configurações” (inclusive usando `E03` **sem** filtro de item).
- Módulo independente, escopo novo, permissão nova ou alteração de `D-B1-07`.
- Ação “Configurar” **fora** do item do Catálogo (orçamento, pedido, “Meu trabalho”, atalhos).
- Interface de `preview` (`E07`) ou `copy` (`E08`) (§5 da SPEC e §7).
- Descarte/arquivamento de rascunho pela tela (`D-3`).
- Criação de vínculo com orçamento (`D-4`).
- Regras de expiração, limpeza, conversão ou migração de rascunho (`D-5`).

### §3.5 O que a decisão **não** afirma

- **Não** homologa o B1 (§9).
- **Não** declara a `UX-01` aprovada: `E07`/`E08` seguem **sem UX escrita** (`UI-READY-01` §3.3; `grep -n 'preview' GRAF-COM-B1-UX-01-relatorio.md` → **0**).
- **Não** encerra `T-HM-01`/`T-HM-03` (§5).
---

## §4 Redação contratual substitutiva

**Regra de aplicação.** Nenhum texto anterior é apagado: cada âncora abaixo recebe **substituição** ou **complemento** com o texto literal registrado em §2.1 ou citado na coluna “redação anterior”. A aplicação no `ARQ-02` (revisão **R8**) é `C-UI-01-P01`; até lá vale a §1 (“precedência normativa declarada”).

### §4.1 Inventário das âncoras afetadas

| # | Âncora (`ARQ-02` R7) | Redação anterior (resumo fiel) | Operação | Redação nova |
| --- | --- | --- | --- | --- |
| **A-1** | §5.2.2, linha **1322** | “**Não** existe ponto de entrada no Catálogo: nenhuma aba, nenhuma ação de linha, nenhum item de menu e **nenhum acesso temporário** em forma de ponte” | **substituição** | §4.2 (texto integral) |
| **A-2** | §5.2.2, tabela, linha **1326** | “Frontend da configuração: existe **somente após B2**; nenhuma entrega de tela antes disso (`P-B1-14`)” | **substituição** | §4.2, linha “Frontend da configuração” |
| **A-3** | §5.2.2, tabela, linha **1329** | “`CB1-E03` serve ao deep link e ao painel do item em B2, **não** a uma tela de catálogo” | **complemento** | §4.2, linha “`CB1-E03`” |
| **A-4** | §5.2.2, tabela, linha **1330** | “Rascunhos órfãos: deixam de ser dívida de UX da ponte: quando houver interface, a configuração já nasce vinculada ao item do orçamento” | **substituição** | §4.2, linha “Rascunhos sem orçamento” |
| **A-5** | §5.2.2, tabela, linha **1331** | “é **proibido** criar aba, lista, contador **ou ação de configuração** no Catálogo” | **complemento** | §4.2, linha “Proibição” |
| **A-6** | §5.2.1, linha **1318** | “Ela existe para o deep link e para o painel do item em B2 — **não** para uma tela administrativa” | **complemento** | §4.2, nota final |
| **A-7** | §18, linha **3179** (`P-B1-14`) | “construir só **depois** de B2 […] **nenhum** ponto de entrada no Catálogo” | **substituição** | §4.3 |
| **A-8** | §13.8, linha **2671** (`T-HM-01`) | “abrir item do catálogo → criar configuração → `preview` com dados reais” | **complemento** | §4.4 |
| **A-9** | §20.1, linha **3263** (critério **21**) | “proibição explícita de ponto de entrada no Catálogo” | **complemento** | §4.4 |

### §4.2 Texto substitutivo de §5.2.2 (bloco pronto para aplicação — **A-1…A-6**)

````markdown
#### 5.2.2 [DECISÃO — R5 · errata `C-UI-01`] Onde a configuração comercial é usada (`D-UX-01` = **b com exceção H-1**)

**[DECISÃO — destino, preservada da R5]** A configuração de item comercial é usada
**dentro do processo comercial** (orçamento/item — **B2**), que é o seu
**destino definitivo**. **Não** existe área administrativa de configuração: nenhuma
aba no **Catálogo**, nenhuma lista de todas as configurações, nenhum contador, nenhum
item de menu e nenhum módulo independente.

**[DECISÃO — exceção H-1, aprovada em 17-nov-2026]** Fica autorizada **uma única**
entrada contextual, com o rótulo **“Configurar”**, no **item do Catálogo**, que
**navega** para a tela de configuração daquele item. A entrada é **provisória** e
**controlada**: não altera o destino definido acima e deixa de ser necessária quando
a configuração passar a ser aberta do **item do orçamento** (B2). A derrogação da
proibição anterior é **exclusiva desta ação** e está limitada pelas seis condições
abaixo, que são parte da decisão:

| # | Condição da exceção (normativa) |
| --- | --- |
| **R-1** | **sem menu** — nenhum item de menu Comercial é publicado; os escopos permanecem com `route = NULL` |
| **R-2** | **sem aba** — o Catálogo não ganha aba, seção, painel, modal ou formulário de configuração |
| **R-3** | **sem lista/contador** — nenhuma tela lista configurações de todos os itens e nenhum contador é exibido |
| **R-4** | **sem módulo** — a configuração comercial não vira módulo, escopo ou árvore independente |
| **R-5** | **sem permissão nova** — `commercial.configurations` continua sendo o único escopo, com `view`/`create`/`update` inalterados |
| **R-6** | **destino preservado** — o uso definitivo é o **item do orçamento** (B2); a ação no Catálogo é ponte declarada, nunca destino |

| Consequência | Efeito no B1 |
| --- | --- |
| **Frontend da configuração** *(substitui “existe somente após B2”)* | pode ser construído **antes** de B2 **apenas** sob a exceção H-1, consumindo `CB1-E01`…`CB1-E06`; `CB1-E07`/`CB1-E08` dependem de UX própria (§13.8, `T-HM-01`) |
| `CB1-E01`…`CB1-E08` | continuam especificados e implementados; **nenhum** endpoint, payload, código de erro ou permissão muda |
| **Permissão e menu** | `commercial.configurations` continua sendo o escopo e **`route = NULL`** (M-A) permanece correto: **não há menu a publicar** |
| `CB1-E03` (listagem) *(complemento)* | serve ao deep link, ao painel do item em B2 **e à retomada de rascunho do item no fluxo provisório** (`?catalog_item_id={id}&status=draft`); **não** a uma tela de catálogo nem a uma lista administrativa |
| **Rascunhos sem orçamento** *(substitui “rascunhos órfãos”)* | a exceção **cria** rascunhos sem orçamento; isso é **autorizado e registrado** (`D-UX-02`) enquanto não houver rota HTTP de descarte: a tela **identifica** o estado de rascunho, **retoma** pelas APIs existentes e **não** oferece descarte, expiração, arquivamento ou conversão |
| **Proibição** *(complemento)* | é **proibido** criar aba, lista, contador, menu ou área de configuração no Catálogo “para não perder o trabalho já feito”; a **única** exceção é a ação **“Configurar”** de R-1…R-6 |

**[COMPLEMENTO — §5.2.1]** A listagem `CB1-E03` é usada para **retomada por item**
(`catalog_item_id` + `status=draft`), para o deep link e para o painel do item em B2 —
**não** para uma tela administrativa de “todas as configurações”, que este contrato
continua não autorizando.
````

### §4.3 Texto substitutivo de `P-B1-14` (bloco pronto — **A-7**)

````markdown
| `P-B1-14` | **[R5] · errata `C-UI-01`** | a **tela** de configuração do item não tem **destino definitivo** implementado: o uso é **dentro do processo comercial** (§5.2.2) e **B2 não existe**. **[errata]** O frontend **pode** ser construído **antes** de B2 **somente** sob a exceção controlada **H-1** — **uma** ação “Configurar” no item do Catálogo, com `R-1`…`R-6` de §5.2.2 | **não bloqueia mais** o frontend da configuração (segue não bloqueando B2 nem a API) | consumir `CB1-E01`…`CB1-E06` na primeira entrega; `CB1-E07`/`CB1-E08` só depois de UX própria; nenhuma aba, lista, contador, menu ou módulo novo |
````

| Campo | Antes | Depois |
| --- | --- | --- |
| Estado de `P-B1-14` | **bloqueia o frontend** | **viva, sem bloquear o frontend** (o destino B2 continua pendente) |
| Identificador | `P-B1-14` | `P-B1-14` — **não renumerado, não encerrado** |
| Texto anterior | preservado integralmente em §2.1 (#4) | — |

**[FATO] Por que `P-B1-14` não é encerrada.** A pendência descreve a ausência do **destino** (B2). A errata autoriza a **entrada provisória**; o destino continua não existindo, logo a pendência permanece viva — muda apenas o seu **impacto**.

### §4.4 Efeitos no gate §13.8 e no critério 21 (blocos — **A-8**, **A-9**)

````markdown
| T-HM-01 | abrir **o item** do catálogo → acionar **“Configurar”** (única entrada autorizada, §5.2.2 `R-1`…`R-6`) → criar configuração → `preview` com dados reais | captura + JSON do roteiro |
````

````markdown
| **21** | **[R5] · errata `C-UI-01`** o uso da configuração está decidido **dentro do processo comercial**, com **uma única** exceção controlada de entrada no Catálogo (ação **“Configurar”**, §5.2.2 `R-1`…`R-6`) e **nenhuma** outra; o frontend da configuração é permitido sob essa exceção e o **destino definitivo** segue em B2 (`P-B1-14` reescrita) | §5.2.2 + §18 (`P-B1-14`) + §17.3 (`I-25`, histórico) + errata `C-UI-01` |
````

| Item | Operação | Observação |
| --- | --- | --- |
| `T-HM-01` | **complemento** (o literal anterior era “abrir item do catálogo → criar configuração → `preview` com dados reais”) | o passo “abrir item” passa a nomear a **ação autorizada**; nada mais do cenário muda |
| `T-HM-03` | **intocado** — “bloqueio real do motor (D-2) **exibido no caminho comercial**” | “caminho comercial” passa a ter existência navegável; a exigência **não** diminui |
| `T-HM-02`/`T-HM-04`/`T-HM-05` | **intocados** | nenhum efeito |
| Critério 21 (§20.1) | **complemento** | a proibição permanece para **tudo**, exceto a ação; o critério deixa de ser incompatível com `T-HM-01` |
| `I-25` (§17.3) / linha 129 (histórico R5) | **intocados** | são **histórico**: a errata **não** reescreve o registro da R5 |

**[DECISÃO] Registro de revisão — texto sugerido para a R8.** Acrescentar ao `ARQ-02` a linha de revisão **R8**: “errata `C-UI-01` (SPEC `GRAF-COM-B1-C-UI-01`, decisão **H-1** de 17-nov-2026): §5.2.2 passa a autorizar **uma única** ação contextual **“Configurar”** no item do Catálogo (`R-1`…`R-6`), `P-B1-14` deixa de bloquear o frontend, `T-HM-01` é compatibilizado e o critério 21 é complementado; **nenhuma** permissão, endpoint, `route`, migration, fórmula ou gate é alterado”. A linha **não** é aplicada nesta fase (`C-UI-01-P01`).

### §4.5 Invariantes preservados (verificação de não regressão contratual)

| # | Invariante | Estado |
| --- | --- | --- |
| I-1 | `route = NULL` nos três escopos (M-A/M-B/M-C) e **nenhum** item de menu Comercial | **preservado** |
| I-2 | `commercial.configurations` com `view`/`create`/`update`; `D-B1-07` inalterado | **preservado** |
| I-3 | `CB1-E01`…`CB1-E16`: rotas, payloads, filtros, paginação e envelope | **preservado** |
| I-4 | Catálogo de erros (§8/§11.1), inclusive `configuration.not_found` e `configuration.locked` | **preservado** |
| I-5 | Isolamento multiempresa (`forCompany`, `company_id` do corpo é ignorado, estrangeiro ⇒ 404) | **preservado** |
| I-6 | `POST` pina a versão ativa no servidor; `linked_to_quote_item = false` | **preservado** |
| I-7 | `PUT` substitutivo, recusa fora de `draft` (422) e configuração ligada a orçamento (409) | **preservado** |
| I-8 | Ausência de `DELETE` e de rota de transição de estado | **preservado** (e é o que sustenta `D-3`) |
| I-9 | Regras de custo e precificação **sem tela** (`§5.6.8`, `§5.7`, `P-B1-23`) | **preservado** |
| I-10 | Sequência de fases F1→F7 e gates de §19 | **preservado** (F7 continua condicionada a `P-B1-07`/`E-01` e às evidências) |
| I-11 | `CONTEXTUAL_ORIGIN_TARGETS` com **3** rotas (`/usuarios`, `/configuracoes`, `/fichas-tecnicas`) | **preservado** — a ação “Configurar” é **navegação de rota**, não origem de modal |

---

## §5 Efeitos sobre `T-HM-01` e `T-HM-03`

### §5.1 Estado de cada gate

| Gate | Antes da errata | Depois da errata | O que ainda falta para **encerrar** |
| --- | --- | --- | --- |
| **`T-HM-01`** — “abrir item do catálogo → criar configuração → `preview` com dados reais” | **inexecutável**: o passo de navegação estava proibido por §5.2.2 | **compatível**: a navegação passa a existir na forma da ação **“Configurar”** | **execução integrada real** em navegador + **UX de `E07`** (`C-UI-01-P03`); o gate **não** é encerrado por documento |
| **`T-HM-03`** — “bloqueio real do motor (D-2) exibido no caminho comercial” | **inexecutável**: não havia “caminho comercial” navegável | **compatível**: o caminho existe | **execução real** com `blockers` vindos do servidor + **UX de `E07`**, que é onde o envelope com `calculation_blockers` aparece |
| `T-HM-02` / `T-HM-04` / `T-HM-05` | intocados | intocados | inalterados |

**[DECISÃO] Documento não homologa teste.** `T-HM-01` e `T-HM-03` **só** podem ser encerrados após **execução integrada real** com evidência (captura + JSON do roteiro, `ARQ-02` §13.8). Esta errata remove o **impedimento contratual**, não o **procedimento de prova**.

### §5.2 `T-HM-01` — caminho autorizado, passo a passo

| Passo | O que acontece | Dependência |
| --- | --- | --- |
| 1 | usuário abre `/catalogo` e localiza o **item** | tela existente; nenhuma alteração além da ação |
| 2 | aciona **“Configurar”** no item (única entrada autorizada) | ação **nova** — depende da entrega de frontend (§8) |
| 3 | o workspace abre no **contexto daquele item**: capacidades (`E01`), opções (`E02`), **rascunhos do item** (`E03?catalog_item_id&status=draft`) | `CB1-E01`…`CB1-E03` — **existem** |
| 4 | cria a configuração (`E04`, `201`) ou **retoma** um rascunho existente (`E05`) | `CB1-E04`/`CB1-E05` — **existem**; `D-UX-02` formalizada (§3.3) |
| 5 | pede a **prévia** (`E07`) e o envelope do motor aparece com os dados reais | **`CB1-E07` existe, mas a UX da prévia não** (`C-UI-01-P03`) → passo **bloqueado** até decisão de UX |

**Consequência explícita:** a errata desbloqueia **os passos 1–4** e deixa o **passo 5** condicionado. `T-HM-01` **não** pode ser executado de ponta a ponta antes de `C-UI-01-P03` — e **não** pode ser encerrado antes de execução real.

### §5.3 `T-HM-03` — bloqueio real do motor exibido no caminho comercial

| Regra | Detalhe |
| --- | --- |
| **Origem do bloqueio** | `calculation_blockers` do envelope do servidor (`422 cost.blocked` de D-2/R-16; `P-B1-03`: a `message` é genérica e a causa só aparece em `calculation_blockers`) |
| **Proibição** | a tela **não** deduz, sintetiza, traduz para código próprio nem “conserta” o bloqueio; exibe o que o servidor devolve, com o `code` e o caminho do campo |
| **Caminho** | o caminho comercial é o **autorizado na §3** (Catálogo → “Configurar” → workspace). Nenhum outro caminho vale como prova |
| **Onde aparece** | na resposta de `E07` (prévia). Sem `C-UI-01-P03` **não existe** superfície aprovada para exibi-lo → `T-HM-03` permanece **aberto** |
| **O que não vale como prova** | tela de ficha técnica, resposta de `/cost` fora do caminho comercial, roteiro com resposta injetada **apenas**, ou captura sem o `code` do bloqueio |

### §5.4 O que a errata **não** muda nos gates

- **Não** altera `T-HM-02`, `T-HM-04`, `T-HM-05` nem a forma de evidência de §13.8.
- **Não** antecipa a fase **F7** (`ARQ-02` §19): a sequência de fases e a exigência de **autorização específica** continuam.
- **Não** remove `P-B1-07` (`E-01`): a homologação **numérica** do motor segue dependente de material custeado no ambiente.
- **Não** transforma “compatível” em “aprovado”: nenhum `T-HM` muda de status por este documento.

### §5.5 Limite da homologação (o que esta errata **não** aprova)

| Endpoint | UX proposta existe? | Evidência | Situação após a errata |
| --- | --- | --- | --- |
| `E01` `GET /permissions` | **sim** | `UI-READY-01` tabela de §3.2 (linha **189**): “**sim** (UX-01 §4)” | coberto — pode compor o incremento (§8.2) |
| `E02` `GET /options` | **sim** | linha **190**: “**sim** (UX-01 §1)” | coberto |
| `E03` `GET /configurations` (filtrada) | **sim** | linha **191**: “**sim** (UX-01 §3)” — retomada `catalog_item_id` + `status=draft` | coberto |
| `E04` `POST /configurations` | **sim** | linha **192**: “**sim**” (salvar rascunho) | coberto |
| `E05` `GET /{id}` | **sim** | linha **193**: “**sim**” (detalhe + escolhas + medidas) | coberto |
| `E06` `PUT /{id}` | **sim** | linha **194**: “**sim**” (salvar rascunho) | coberto |
| **`E07` `POST /{id}/preview`** | **não** | linhas **195** e **151**: “**não** (F5 posterior à UX-01)”; `grep -c 'preview'` na `UX-01` → **0**; `UI-READY-P03` (linha **432**) | **sem UX escrita** → `C-UI-01-P03`; **nenhuma** interface criada aqui |
| **`E08` `POST /{id}/copy`** | **não** | linha **196**: “**não**”; `P-B1-19` exige operação independente da prévia | **sem UX escrita** → `C-UI-01-P02`; **nenhuma** interface criada aqui |

| Afirmação | Veredito |
| --- | --- |
| Cobertura de UX do fluxo A | **6 de 8** endpoints (**75%**) — `E01`…`E06` com UX proposta, `E07`/`E08` sem (linha **211** do `UI-READY-01`) |
| “O B1 está homologado” | **falso** — a errata **não** homologa o B1 |
| “`E07`/`E08` têm UX aprovada” | **falso** — nenhuma das duas tem UX escrita, e esta fase **não** escreveu nenhuma |
| “`T-HM-01`/`T-HM-03` estão encerrados” | **falso** — só encerram após **execução integrada real** com evidência (`C-UI-01-P08`) |
| “A `UX-01` está aprovada por inteiro” | **falso** — `UI-READY-P06` segue aberto; a `UX-01` permanece “PROPOSTA ENTREGUE — AGUARDANDO ENGENHARIA E GERENTE” (linha **14**) |

**[DECISÃO] Nenhum comportamento de interface para `preview` ou `copy` foi criado nesta tarefa** — nem protótipo, nem rótulo, nem tela, nem componente. A única superfície autorizada é a descrita em §6.1 (`P-1`…`P-4`), e ela exclui `E07`/`E08` (`N-9`).


---

## §6 Limites da exceção (o que a H-1 **não** autoriza)

### §6.1 Fronteira positiva — o que **está** autorizado

| # | Autorizado | Condição |
| --- | --- | --- |
| P-1 | **uma** ação contextual **“Configurar”** no item do Catálogo | rótulo e comportamento únicos; navega para o workspace do item |
| P-2 | tela de configuração do item consumindo `CB1-E01`…`CB1-E06` | sem alterar contrato; sem endpoint novo |
| P-3 | **retomada** de rascunho do próprio item | via `E03` filtrado por `catalog_item_id` + `status=draft` e `E05` |
| P-4 | exibição do **estado** devolvido pelo servidor (inclusive `draft`) | com selo **“Rascunho”** e aviso de ausência de vínculo com orçamento |

### §6.2 Fronteira negativa — o que **não** está autorizado

| # | Proibido | Por quê |
| --- | --- | --- |
| N-1 | menu, submenu ou item Comercial no `Sidebar` | `R-1`; `route = NULL` é decisão de M-A e não muda |
| N-2 | aba/seção/painel de configuração no Catálogo | `R-2`; a exceção é **ação**, não área |
| N-3 | lista de todas as configurações, com ou sem filtro opcional | `R-3`; `E03` só por item, dentro do workspace |
| N-4 | contador, badge, “n configurações”, indicador de pendência no item do Catálogo | `R-3`; exigiria agregação que o contrato não define |
| N-5 | escopo/`module`/`module_functionalities` novo, `route` publicado, `D-B1-07` alterado | `R-4`/`R-5` |
| N-6 | `DELETE`, `PATCH /{id}/status`, “arquivar”, “descartar”, “excluir rascunho” | `D-3`; **8** rotas medidas, nenhuma delas existe |
| N-7 | campo de orçamento, `linked_to_quote_item` na tela, “vincular ao orçamento” | `D-4`; o vínculo é de B2 |
| N-8 | expiração, TTL, job de limpeza, migração ou conversão de rascunho | `D-5` |
| N-9 | UI de `preview` (`E07`) e de `copy` (`E08`) | UX não escrita (`C-UI-01-P03`) e escopo do B1 sem tela |
| N-10 | tela de **regras de custo** (`§5.6.8`, `P-B1-23`) | fora do escopo: a exceção é **só** da configuração |
| N-11 | “Configurar” em orçamento, pedido, “Meu trabalho”, dashboard ou atalho | fora do item do Catálogo — a exceção é nominal e posicional |
| N-12 | deep link **público**/compartilhável que exponha configuração de outro item ou empresa | isolamento (§I-5) |
| N-13 | alteração de `CONTEXTUAL_ORIGIN_TARGETS` para acomodar a ação | a ação **navega**; não abre modal sobre a tela de origem |
| N-14 | interpretar a exceção como aprovação do B1, da `UX-01` ou de `T-HM-01`/`T-HM-03` | §3.5 e §5.1 |

### §6.3 Regra de leitura da exceção

> **Tudo que não está em §6.1 está fora.** A exceção não é “espírito da decisão”: é a lista **fechada** de P-1…P-4 sob R-1…R-6. Qualquer item não listado exige **nova decisão** do Gerente — e, se a leitura da `ARQ-02` R7 conflitar com esta errata, vale a errata (§1, precedência declarada).

### §6.4 Revogação da exceção — corrigido na R1 (a rota de descarte **não** revoga `H-1`)

> A exceção H-1 permanece válida enquanto o fluxo definitivo de configuração pelo item do orçamento B2 não estiver disponível, salvo revogação expressa do Gerente.
>
> A entrega e validação do fluxo definitivo em B2 permitem retirar a ação provisória “Configurar” do Catálogo, mediante registro da transição.
>
> A aprovação de endpoint HTTP de descarte não revoga H-1. Apenas permite reavaliar, em decisão própria, a restrição de descarte prevista em D-UX-02.
>
> Nenhuma revogação, exclusão de rascunhos ou mudança de navegação ocorrerá automaticamente.

**[R1] O que mudou em relação à R0.** A R0 tratava a **rota HTTP de descarte** como gatilho de expiração **automática** da exceção. Esse gatilho **deixa de existir**: o descarte de rascunho e a revogação da exceção são decisões **separadas**, e nenhuma delas se produz por consequência da outra. `D-1`…`D-6` (§3.3) e `R-1`…`R-6` (§3.2) permanecem **integralmente** em vigor — inclusive `D-3`, que mantém a tela sem descarte enquanto o descarte não for decidido.

---

## §7 Pendências

### §7.1 Resolvidas por esta errata

| ID (`UI-READY-01`) | Descrição | Como foi resolvida |
| --- | --- | --- |
| `UI-READY-P01` | `D-UX-01` contradizia “sem entrada no Catálogo” com a impossibilidade de usar a configuração antes de B2 | **fechada** por `H-1` — a entrada provisória passa a existir sob `R-1`…`R-6` (§3.2) |
| `UI-READY-P02` | `D-UX-02` (rascunho sem orçamento) não estava decidida | **fechada** — formalizada com `D-1`…`D-6` (§3.3) |
| `C-UI-01` (a contradição) | §5.2.2 × `P-B1-14` × `T-HM-01`/critério 21 | **resolvida** por substituição/complemento das **9** âncoras (§4) |

### §7.2 Pendências abertas (numeradas) — bloqueios e escopo preservados

| ID | Pendência | Efeito | Bloqueia o quê | Responsável |
| --- | --- | --- | --- | --- |
| **`C-UI-01-P01`** | **ENCERRADA na R8** (17-nov-2026) — o §4 desta errata foi **aplicado** no `GRAF-COM-B1-ARQ-02` como revisão **R8** (âncoras **A-1**…**A-9** + linha de histórico em §17.10) | o `ARQ-02` R8 **não** é mais internamente contraditório e volta a poder ser citado como contrato; o **destino definitivo** (B2) segue pendente e `P-B1-14` continua **viva**, sem bloquear o frontend | nada em produto — a exceção permanece limitada por `R-1`…`R-6` e `D-1`…`D-6` | Gerente/dono do `ARQ-02` |
| **`C-UI-01-P02`** | **`E08` (`copy`) sem UX escrita** — a `UX-01` não descreve nenhum fluxo de cópia de configuração | nenhuma tela de cópia pode ser construída | frontend de `E08`; **não** bloqueia `E01`…`E06` | Gerente + produto |
| **`C-UI-01-P03`** | **`E07` (`preview`) sem UX escrita** — é onde `calculation_blockers` aparece | sem superfície aprovada para a prévia | **passo 5** de `T-HM-01`, os gates `T-HM-01`/`T-HM-03`, e toda a UI de prévia | Gerente + produto |
| **`C-UI-01-P04`** | **descarte/arquivamento de rascunho sem rota HTTP** — `archive()` existe no serviço, **nenhuma** rota o expõe (**8** rotas, sem `DELETE` e sem `PATCH /{id}/status`) | rascunho é **permanente**; a tela não pode oferecer descarte (`D-3`) | funcionalidade “descartar rascunho” | fase de backend (SPEC própria) |

### §7.3 Pendências abertas (numeradas) — escopo, retenção e provas

| ID | Pendência | Efeito | Bloqueia o quê |
| --- | --- | --- | --- |
| **`C-UI-01-P05`** | **`GET /cost-rules/{id}`** e a superfície de **regras de custo** seguem como estavam (F4-HTTP-01 em STOP contratual, `D-0`…`D-9` não respondidas) | a exceção `H-1` **não** alcança regras de custo (`N-10`) | tela do gestor (B2) e qualquer UI de regras |
| **`C-UI-01-P06`** | **retenção/expiração/limpeza de rascunhos sem orçamento** não definida; nenhum TTL, job ou migração existe | rascunhos se acumulam por decisão adiada; `D-5` proíbe inventar regra na tela | qualquer rotina de limpeza — exige **nova SPEC** |
| **`C-UI-01-P07`** | heranças da `UX-01` ainda abertas: `UI-READY-P03` (estados de execução/erro por tela), `UI-READY-P04` (estados vazios/carregamento), `UI-READY-P05` (microcopy definitiva), `UI-READY-P06` (`UX-01` não aprovada por inteiro), `UI-READY-P07` (matriz de responsividade) | a implementação pode começar sob a decisão de §3, mas **não** tem UX “fechada” | homologação de UX; **não** bloqueia o início (§8) |
| **`C-UI-01-P08`** | **execução integrada real** de `T-HM-01` e `T-HM-03` (captura + JSON do roteiro, `ARQ-02` §13.8) | os gates seguem **abertos** — documento não homologa teste (§5.1) | encerramento de F7 / aceite do B1 |
| **`C-UI-01-P09`** | `P-B1-07` / `E-01` — homologação **numérica** do motor depende de material custeado no ambiente | nada muda com a `H-1` | prova numérica do B1 |

---

## §8 Critérios para iniciar o frontend (checklist objetivo)

**Regra.** A errata **autoriza** a construção; ela **não** a agenda. O início continua dependendo de **decisão de fase** (SPEC própria), e estes critérios existem para que essa decisão seja verificável — nenhum deles é novo: todos derivam de `ARQ-02`, `UI-READY-01` ou da medição de §2.

### §8.1 Pré-condições (todas obrigatórias)

| # | Critério | Situação em 17/11/2026 | Verificação |
| --- | --- | --- | --- |
| C-1 | `C-UI-01-P01` aplicado (ou aceite formal de que **este** documento é a norma vigente) | **atendido em 17/11/2026** — a **R8** está **aplicada** ao `ARQ-02` (§17.10, âncoras `A-1`…`A-9`); a **homologação não está concluída**: `GRAF-COM-B1-R8-HOM-01` registrou `D-HOM-01`/`D-HOM-02`, corrigidos em `GRAF-COM-B1-R8-HOM-01-FIX-01` | `ARQ-02` §17.10 (âncoras + nota de correção pós-homologação) + §1 + §7.2 |
| C-2 | `CB1-E01`…`CB1-E06` implementados e com teste | **atendido** | `ItemConfigurationHttpTest` + `ItemConfigurationServiceTest` (existem em `backend/tests/Feature`) |
| C-3 | escopo `commercial.configurations` provisionado com `view`/`create`/`update` e `route = NULL` | **atendido** | M-A/M-B (F3) |
| C-4 | `E07` **fora** do primeiro incremento (passo 5 de `T-HM-01` condicionado) | **atendido por decisão** (§8.2) | §5.2 |
| C-5 | nenhuma dependência de `DELETE`/transição de estado | **atendido** | `D-3`, §2 (8 rotas) |
| C-6 | tela não cria vínculo com orçamento | **atendido por decisão** | `D-4` |

### §8.2 Incremento autorizado (o que a primeira entrega pode conter)

| Bloco | Conteúdo | Endpoint |
| --- | --- | --- |
| B-1 | ação **“Configurar”** no item do Catálogo, visível só com `commercial.configurations.view` | nenhum |
| B-2 | cabeçalho do workspace: item, **selo “Rascunho”**, aviso “sem vínculo com orçamento” | nenhum |
| B-3 | seleção de **capacidades** e **opções** do item | `E01`, `E02` |
| B-4 | **rascunhos do item** (retomada) | `E03?catalog_item_id=&status=draft` |
| B-5 | **criar** configuração (`201`) | `E04` |
| B-6 | **abrir/editar** configuração em `draft`, com `PUT` substitutivo e exibição fiel de 409/422/403/404 | `E05`, `E06` |

**Fora do incremento:** prévia (`E07`), cópia (`E08`), descarte, vínculo com orçamento, regras de custo, seleção de versão pela tela (o servidor pina), qualquer agregação/contador.

### §8.3 Condições de parada do incremento (STOP imediato)

| # | Condição | Ação |
| --- | --- | --- |
| S-1 | faltar algum contrato de `E01`…`E06` para compor a tela | **STOP** — não improvisar campo nem “adaptar” payload |
| S-2 | for necessário `DELETE`/transição para o fluxo ficar “completo” | **STOP** — registrar em `C-UI-01-P04` |
| S-3 | for necessário contador/lista global para o usuário “achar” a configuração | **STOP** — é `N-3`/`N-4` |
| S-4 | a tentação for criar menu/aba por conveniência | **STOP** — `R-1`/`R-2` |
| S-5 | a prévia aparecer como requisito de aceite do incremento | **STOP** — é `C-UI-01-P03`, fase própria |
| S-6 | exigir número/fórmula/margem do motor na tela | **STOP** — `DA-03`/`P-B1-07` |

### §8.4 O que **não** é pré-requisito

- `UX-01` aprovada por inteiro (`UI-READY-P06`) — o incremento se apoia em `UI-READY-P01`/`P02` (fechadas) e nas decisões de §3.
- B2, orçamento ou item de pedido — são **destino**, não pré-requisito da entrada provisória.
- Migration, seeder, permissão nova, alteração de `D-B1-07` — nada disso é necessário e nada disso é permitido.
- Homologação **numérica** do motor (`P-B1-07`/`E-01`) — fora do escopo da configuração.

---

## §9 Veredito

### §9.1 Resultado desta fase

| Item | Resultado |
| --- | --- |
| Escopo da SPEC | emitir **1** documento de errata que resolva `C-UI-01` e registre `H-1` |
| Entregue | **este** arquivo (`docs/reports/GRAF-COM-B1-C-UI-01-errata.md`), §0–§10 |
| `C-UI-01` | **RESOLVIDA** no plano contratual — contradição nominalizada (§2), decisão registrada (§3), texto substitutivo pronto (§4), efeitos nos gates (§5), limites (§6), pendências (§7) |
| `D-UX-01` | **(b) com exceção controlada H-1** — `R-1`…`R-6` |
| `D-UX-02` | **FORMALIZADA** — `D-1`…`D-6` |
| `P-B1-14` | **reescrita** — deixa de bloquear o frontend, **não** é encerrada |
| `T-HM-01` / `T-HM-03` | **compatibilizados** no plano contratual; **ambos continuam ABERTOS** até execução real |
| Critério 21 (§20.1) | **complementado** — deixa de contrariar `T-HM-01` |
| Código / banco / schema / build | **intocados** |
| Commit / push / deploy | **não executados** |

**STATUS: ERRATA EMITIDA — `C-UI-01` RESOLVIDA · `H-1` REGISTRADA · IMPLEMENTAÇÃO NÃO INICIADA.**

### §9.2 O que **continua** em STOP (não confundir com o veredito acima)

| # | Continua em STOP | Base |
| --- | --- | --- |
| ST-1 | frontend da configuração (`E01`…`E06`) | autorizado, **não** agendado: exige SPEC de fase (§8) |
| ST-2 | UI de prévia (`E07`) e de cópia (`E08`) | `C-UI-01-P03`/`P02` — **sem UX escrita** |
| ST-3 | descarte/arquivamento de rascunho | `C-UI-01-P04` — **sem rota HTTP** |
| ST-4 | retenção/expiração de rascunhos | `C-UI-01-P06` — **sem decisão** |
| ST-5 | superfície HTTP de **regras de custo** (tela do gestor) | F4-HTTP-01: `D-0`…`D-9` em aberto (`C-UI-01-P05`) |
| ST-6 | homologação de `T-HM-01`/`T-HM-03` | `C-UI-01-P08` — exige execução integrada real |
| ST-7 | prova **numérica** do motor | `P-B1-07`/`E-01` |
| ST-8 | B2 (destino definitivo da configuração) | não iniciado; a exceção **não** o substitui |

**[DECISÃO] A errata não abre nenhuma frente de implementação por si.** Ela muda **o que é permitido**; **iniciar** continua sendo ato de fase, com SPEC própria — e §8 lista exatamente o que essa SPEC pode conter.

### §9.3 Autolimitação declarada

- **Não** houve leitura de banco, execução de suíte, build, migration ou alteração de código.
- **Não** houve tentativa de “provar” a decisão por implementação: a prova desta fase é **documental** (§10.2).
---

## §10 Declarações, validações e método

### §10.1 Método de trabalho

| Etapa | Ferramenta | Uso |
| --- | --- | --- |
| 1. Mapear a superfície HTTP existente das configurações | **CodeGraph** (`codegraph_explore`) — conformidade com o rito obrigatório do workspace | localizar `ItemConfigurationController`, `ItemConfigurationService`, `ItemConfigurationIndexRequest`/`StoreRequest`/`UpdateRequest`, `QuoteItemConfiguration` e o grupo de rotas `commercial/configurations` |
| 2. Confirmar o que **não** existe (descarte/transição) | leitura direta de `backend/app/Modules/Commercial/Routes/api.php` (114–158) | **8** rotas, sem `DELETE`, sem `PATCH /{id}/status`; comentário do próprio arquivo: “a rota de transição não é desta fase” |
| 3. Confirmar as âncoras contratuais | `grep -n` no `ARQ-02` R7 | linhas **1318**, **1322**, **1326**, **1329**, **1330**, **1331**, **2671**, **2673**, **3179**, **3263** — todas conferidas uma a uma (§10.2) |
| 4. Conferir ausência de UX de prévia | `grep -c 'preview'` na `UX-01` | **0** ocorrências |
| 5. Redigir a errata | este arquivo | §0–§10 |

**Nenhuma ferramenta do CodeGraph foi usada para inferir decisão** — só para localizar símbolos e rotas reais. Toda decisão de §3 vem de ato do Gerente (17/11/2026); toda restrição de §6 vem de contrato ou de medição.

### §10.2 Validações executadas (documentais — não há o que compilar)

| # | Verificação | Resultado |
| --- | --- | --- |
| V-1 | âncora **A-6** existe e diz exatamente o citado | `ARQ-02:1318` ✔ |
| V-2 | âncora **A-1** (decisão `D-UX-01 = b`) | `ARQ-02:1322` ✔ |
| V-3 | âncoras **A-2**/**A-3**/**A-4**/**A-5** (tabela de consequências de §5.2.2) | `ARQ-02:1326`, `1329`, `1330`, `1331` ✔ |
| V-4 | âncora **A-7** (`P-B1-14`) | `ARQ-02:3179` ✔ |
| V-5 | âncora **A-8** (`T-HM-01`) e contexto de `T-HM-03` | `ARQ-02:2671`, `2673` ✔ |
| V-6 | âncora **A-9** (critério 21) | `ARQ-02:3263` ✔ |
| V-7 | ausência de UX de `preview` | `grep -c 'preview'` na `UX-01` → **0** ✔ |
| V-8 | ausência de rota de descarte/transição | leitura de `Routes/api.php:114-158` — **8** rotas, nenhuma `DELETE`/`PATCH` ✔ |
| V-9 | nenhum identificador `CB1-*`, `P-B1-*`, `T-HM-*`, `D-B1-*` foi renumerado | conferência manual de §4 (operações = substituição/complemento apenas) ✔ |
| V-10 | nenhum arquivo executável alterado | `git status` (§10.3) — a única entrada nova é este `.md` ✔ |
| V-11 | redação **anterior** de `D-UX-01` citada ao pé da letra | `UX-01:214` (opções `(a)`/`(b)`) e `ARQ-02:1322` (“É a opção **(b)**”) ✔ |
| V-12 | cobertura de UX por endpoint (`E01`…`E08`) | `UI-READY-01` linhas **189–196** (`sim` ×6, `não` ×2), **211** (75%), **302** e **432** ✔ |

**Não executado — e por quê:** nenhuma suíte, `tsc`, `next build` ou migration. A fase altera **apenas** um documento; nada em `backend/`/`frontend/` mudou, logo não existe superfície a regredir. Declarar “build verde” aqui seria evidência falsa.

### §10.3 Estado do repositório

| Medição (17/11/2026) | Valor |
| --- | --- |
| `git status --porcelain` (total) | **264** entradas — **263 herdadas** + **1 nova** (este arquivo) |
| `git status --porcelain backend` | **53** — herdadas de fases anteriores; **nenhuma** desta fase |
| `git status --porcelain frontend` | **18** — herdadas; **nenhuma** desta fase |
| `git status --porcelain docs/reports` | **191** (inclui esta errata) |
| Arquivos de código/dados alterados nesta fase | **0** |
| Migration / seeder / dependência / configuração | **0** |
| Commit / push / deploy | **não executados** |

**[FATO] A árvore já estava suja antes desta fase.** As **263** entradas pré-existentes não foram criadas nem “limpas” por esta entrega — inclusive porque `docs/reports` acumula evidências de fases anteriores. Separar o commit é pendência de quem versionar (§10.5).

### §10.4 Vocabulário normativo usado

| Marcador | Significado |
| --- | --- |
| **[DECISÃO]** | ato do Gerente ou consequência normativa direta dele — vincula |
| **[FATO]** | medido no repositório/documentos, verificável por comando |
| **[INFERÊNCIA]** | leitura de engenharia sobre o material, **não** vincula |
| `R-*` / `D-*` / `P-*` / `N-*` / `S-*` / `C-*` | restrição, regra de rascunho, item permitido, item proibido, condição de parada, critério de início |
| `A-*` | âncora contratual substituída/complementada em §4 |

### §10.5 Próximo passo (um só)

**`C-UI-01-P01` — CONCLUÍDO em 17/11/2026.** A R8 está **aplicada** ao `ARQ-02` (âncoras **A-1**…**A-9** + linha de histórico de §4.4), com **nota de correção pós-homologação** em §17.10 (`GRAF-COM-B1-R8-HOM-01-FIX-01`), que corrigiu a fronteira `CB1-E01`…`CB1-E06` em `P-B1-14`, na linha “Frontend da configuração” (§5.2.2) e no critério 21, e realinhou `D-1`…`D-6` à `D-UX-02`. Com a **correção contratual** feita, o **próximo passo** é a decisão de **iniciar** o incremento de §8 — e ela compete a uma **SPEC de fase própria**, que este documento **não** emite. Este documento **não** inicia F7, B2, `E07`, `E08`, retenção de rascunho ou superfície de regras de custo, e nada aqui encerra `T-HM-01`, `T-HM-03` ou `P-B1-14`.
