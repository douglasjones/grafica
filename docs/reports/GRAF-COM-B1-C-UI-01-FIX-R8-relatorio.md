# GRAF-COM-B1-C-UI-01-FIX-R8 — RELATÓRIO DE ENTREGA

**Produto:** GPROS Gráfica / Agiliza · **Módulo:** Comercial (B1)
**Fase:** `C-UI-01-FIX-R8` — aplicação da errata contratual `C-UI-01` e correção da §6.4
**SPEC de origem:** `GRAF-COM-B1-C-UI-01-FIX-R8` (decisão gerencial **H-1**, 17-nov-2026)
**Natureza:** **exclusivamente documental** — nenhum código, rota, migration, seeder, permissão, dependência, configuração, banco ou dado criado/alterado
**Data:** 17 de novembro de 2026

---

## §0 Controle do documento

| Campo | Valor |
| --- | --- |
| Documento | `docs/reports/GRAF-COM-B1-C-UI-01-FIX-R8-relatorio.md` |
| Revisão | **R0** — primeira (e única) emissão desta fase, 17-nov-2026 |
| Contrato alterado | `docs/reports/GRAF-COM-B1-ARQ-02.md` — **R7 → R8** |
| Errata alterada | `docs/reports/GRAF-COM-B1-C-UI-01-errata.md` — **R0 → R1** (§6.4 corrigida) |
| Evidência | `docs/reports/evidence/GRAF-COM-B1-C-UI-01-R8/validacao-documental.md` (+ `.log` brutos, ignorados por `*.log`) |
| Veredito | **CONCLUÍDO** — as **9** âncoras aplicadas, a §6.4 corrigida, **6** validações documentais aprovadas, `CB1-E01`…`CB1-E16` e todos os invariantes preservados; **nenhum STOP** disparado |

### §0.1 Método e ferramentas (AGENTS.md — CodeGraph primeiro)

| Passo | Ferramenta | O que fixou |
| --- | --- | --- |
| 1 | **CodeGraph** | **Não aplicável nesta fase tal como está**: o índice não cobre `.md` (nenhum dos dois arquivos-alvo é símbolo de código). A consulta de código que sustenta a errata já estava registrada na **§0.1 da própria errata** (`codegraph_explore` com `ItemConfigurationController`, `ItemConfigurationService`, `archive` e as rotas de `commercial/configurations`: **56 símbolos / 3 arquivos**; índice sem aviso de desatualização, `codegraph sync` desnecessário porque **nenhum** arquivo de código foi tocado). **Contingência registrada:** a descoberta nesta fase foi feita por leitura dirigida e `grep`/`diff` sobre os dois `.md`, conforme a exceção do AGENTS.md para material não indexado |
| 2 | Leitura dirigida | `GRAF-COM-B1-ARQ-02.md` §0/§0.6, §5.2.1, §5.2.2, §13.8, §17.3…§17.10, §18, §20.1, §21 e Anexo B.1; `GRAF-COM-B1-C-UI-01-errata.md` §0, §3.1/§3.2, §4, §6.4 e §7 |
| 3 | Baseline | cópia dos dois arquivos em `/tmp/r8-baseline/` **antes** de qualquer edição, para medir o `diff` da fase separado das revisões anteriores não commitadas |
| 4 | Validação | seis verificações documentais reproduzíveis (V1…V6), registradas em `docs/reports/evidence/GRAF-COM-B1-C-UI-01-R8/validacao-documental.md` |
| 5 | Estado do repositório | `git rev-parse --short HEAD` → `20e2c6b`; `git status --porcelain` → **264** entradas, todas herdadas (**53** em `backend/`, **18** em `frontend/`) |

---

## §1 O que foi pedido e o que foi entregue

**Pedido.** Aplicar no `GRAF-COM-B1-ARQ-02` as **nove âncoras** `A-1`…`A-9` da errata `C-UI-01` — já corrigida na §6.4 —, promovendo o contrato de **R7** para **R8**, sem tocar em código.

**Entregue.**

1. **`ARQ-02` R8** — a §5.2.2 foi **substituída** pela aplicação de `H-1`: destino **preservado** (item do orçamento, **B2**) **+ uma única** exceção nominal e posicional — a ação contextual **“Configurar”** no **item do Catálogo** —, limitada por **seis condições normativas** (`R-1`…`R-6`), com nota de mudança explícita e sem reescrever histórico.
2. **Cinco pontos de apoio coerentes** com a exceção: §5.2.1 (complemento de `CB1-E03`), §13.8 (`T-HM-01`), §18 (`P-B1-14`), §20.1 (critério **21**) e §17.10 (registro `R8-1`…`R8-5`).
3. **Cabeçalho e rastreabilidade** — revisão vigente **R8**, entrada da SPEC, linha de histórico **R8** (com a **R7** passando a “Substituída pela R8”), Estado “**AGUARDANDO HOMOLOGAÇÃO DA ENGENHARIA (R8)**”, critérios de aceite **51–56** e Anexo B.1 com as quatro linhas da revisão.
4. **Errata `C-UI-01` R1** — §6.4 reescrita (a rota de descarte **não** revoga `H-1`), `C-UI-01-P01` **ENCERRADA** e as linhas de controle atualizadas.

**Não entregue, por não ser escopo:** qualquer implementação. Não há rota, campo, `code`, permissão, migration, seeder, teste, tela ou dependência nova nesta fase.


---

## §2 Arquivos alterados

| Arquivo | Natureza | Medição (vs baseline da sessão) |
| --- | --- | --- |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` | contrato **R7 → R8** | **+76 / −19** linhas, **22** blocos de mudança (**13** hunks); 3.510 → **3.567** linhas |
| `docs/reports/GRAF-COM-B1-C-UI-01-errata.md` | errata **R0 → R1** | **+12 / −8** linhas, **3** hunks; 568 → **572** linhas |
| `docs/reports/evidence/GRAF-COM-B1-C-UI-01-R8/validacao-documental.md` | evidência nova | 1 arquivo (`.md` versionável; os `.log` brutos ficam na mesma pasta e são ignorados por `*.log`) |
| `docs/reports/GRAF-COM-B1-C-UI-01-FIX-R8-relatorio.md` | este relatório | 1 arquivo |

**Nenhum** arquivo de `backend/`, `frontend/`, migration, seeder, configuração, dependência ou infraestrutura foi tocado — comprovado por `find backend frontend -newermt '2026-11-17 09:48' -type f` → **0** arquivos.

---

## §3 As nove âncoras — mapa de aplicação

| Âncora | Onde foi aplicada (linha final) | O que ficou escrito |
| --- | --- | --- |
| **`A-1`** | §5.2.2 — título **1324**, decisão de destino **1326**, exceção **1328**, tabela **1330–1337** | destino **preservado** (**B2**) + **uma** entrada “Configurar” no item do Catálogo, **provisória** e **controlada**, com `R-1`…`R-6` como parte da decisão |
| **`A-2`** | §5.2.2 — linha de consequência **1341** | frontend da configuração **liberado sob a exceção `H-1`**, com `P-B1-14` explicitamente **aberta**; nada de destino/lista/módulo |
| **`A-3`** | §5.2.2 — linha **1342** | `CB1-E01`…`CB1-E08` **sem** mudança de endpoint, payload, código de erro ou permissão |
| **`A-4`** | §5.2.2 — linha **1344** | `CB1-E03` serve ao deep link, ao painel do item em B2 **e à retomada de rascunho** (`?catalog_item_id={id}&status=draft`) |
| **`A-5`** | §5.2.2 — linhas **1345** e **1346** | “Rascunhos órfãos” mantém `D-UX-02` (`D-1`…`D-6`) **e** nova linha “Proibição remanescente” (proibido aba, lista, contador, menu, módulo e proibido transformar a ação em destino) |
| **`A-6`** | §5.2.1 — complemento **1322** | uso de `CB1-E03` para retomada por item — **sem** repetir a exceção |
| **`A-7`** | §18 — `P-B1-14` em **3222** | **ABERTA (limite de escopo)**: deixa de bloquear o frontend, continua registrando que **B2 não existe** |
| **`A-8`** | §13.8 — `T-HM-01` em **2688** | passo de abertura nomeia a **ação autorizada** (“Configurar”); `T-HM-03` **intocado**; ambos **abertos** |
| **`A-9`** | §20.1 — critério **21** em **3306** | exceção + seis condições + estado **aberto** da pendência, no lugar da proibição anterior |

**Registro da revisão:** §17.10 (**3174**) com a tabela âncora → aplicação, a nota de desambiguação de identificadores (**3193**) e as cinco decisões `R8-1`…`R8-5` (**3195–3203**).

**Nota de desambiguação (deliberada).** Duas colisões de nome existem no documento e foram **resolvidas por nota**, não por renomeação, para não reescrever histórico: (i) `A-1`…`A-9` são as âncoras da errata, distintos do `achado A-1` da **R6.2** (§17.6); (ii) `I-25` (§17.3) permanece **literal** como registro da **R5**, e a decisão vigente é a §5.2.2 na forma da R8.

---

## §4 A correção da §6.4 e a separação `H-1` × descarte

**Estado anterior (R0 da errata).** A §6.4 era um “gatilho de revogação”: a exceção **expirava** no primeiro de três eventos — (1) B2 entregue, (2) **rota HTTP de descarte aprovada**, (3) decisão expressa do Gerente. O evento (2) criava uma revogação **automática** por consequência, o que convertia a aprovação de um endpoint em mudança de navegação.

**Estado atual (R1).** A §6.4 passa a afirmar quatro coisas, em quatro parágrafos: a exceção **permanece válida** enquanto B2 não existir, **salvo revogação expressa**; a entrega de B2 **permite retirar** a ação provisória **mediante registro da transição**; a aprovação de endpoint de descarte **não revoga `H-1`** e **apenas** permite reavaliar, em decisão própria, a restrição de descarte de `D-UX-02`; e **nada** (revogação, exclusão de rascunhos, mudança de navegação) ocorre **automaticamente**.

**Por que isso importa para o contrato.** O `ARQ-02` reproduz a mesma separação em **`R8-3`** (§17.10): “uma é **onde** a configuração é aberta; a outra é **quem** pode eliminá-la, por qual canal”. Com isso, `D-UX-02` (`D-1`…`D-6`) continua em vigor **dentro** da exceção — a tela identifica o rascunho, retoma pelas APIs existentes e **não** oferece descarte, expiração, arquivamento automático nem vínculo ao orçamento —, e a aprovação futura de uma rota de descarte exige **decisão própria**, nunca decorre desta revisão.


---

## §5 Resultado da validação documental

Evidência versionada: `docs/reports/evidence/GRAF-COM-B1-C-UI-01-R8/validacao-documental.md` (logs brutos ao lado, ignorados por `.gitignore` linha 62 — `*.log`).

| # | Verificação | Resultado |
| --- | --- | --- |
| **V1** | Separação `H-1` × descarte: a §6.4 da errata afirma a independência e a negação de automatismo; o `ARQ-02` repete a separação em `R8-3` | **OK** — errata linhas **384** e **386**; `ARQ-02` com **2** ocorrências de “revoga `H-1`” (cabeçalho **136** e `R8-3` **3196**) |
| **V2** | As **nove** âncoras presentes | **OK** — tabela de §17.10 com **9** linhas, **1** ocorrência por âncora (`A-1`…`A-9`) |
| **V3** | Ausência de contradição entre §5.2.2 / `P-B1-14` / `T-HM-01` / critério 21 | **OK** — **6** condições normativas; `P-B1-14` **reescrita e mantida aberta** (1 ocorrência); `T-HM-01` com a **ação autorizada** (1); critério **21** complementado (1) |
| **V4** | `R8` no cabeçalho, no histórico (§0.6), em §17.10 e no Anexo B.1 | **OK** — revisão vigente **13**, histórico **136**, §17.10 **3174**, Anexo B.1 **3566**; critérios **51–56** (**6** linhas) e `R8-1`…`R8-5` (**5** decisões) |
| **V5** | R5…R7 preservados | **OK** — §17.3…§17.9 **idênticas** ao baseline (101 linhas com conteúdo em ambos, `diff` vazio); linhas de histórico `R5`/`R6`/`R6.1`/`R6.2`/`R6.3`/`R6.4` **intactas**; contagem de §13.10 (**84** = **79** + **5**) preservada |
| **V6** | `diff` confinado aos dois arquivos e contenção de código | **OK** — `ARQ-02` **+76/−19** em **22** blocos (13 hunks); errata **+12/−8** em **3** hunks; **0** arquivos de `backend/`/`frontend/` com `mtime` novo; `HEAD` **20e2c6b** inalterado |

### §5.1 Correções feitas durante a própria validação

| Achado | Correção aplicada |
| --- | --- |
| **C-1** — a linha do critério **54** continha um separador de tabela **dentro** de um *code span*, o que quebrava o markdown (5 separadores em vez de 4) | o critério passou a descrever a contagem em prosa (“contagem das **seis** linhas da tabela de §5.2.2 que abrem com `R-n` = **6**”), preservando o significado e a tabela |
| **C-2** — linhas em branco duplicadas/triplicadas nas emendas (antes de §17.10, antes de §18 e antes de `D-B1-07`) | normalizadas para uma linha |
| **C-3** — ambiguidade de identificadores (`A-1` da R6.2 × âncora `A-1`; `I-25` da R5 × decisão vigente) | **nota de desambiguação** em §17.10 (**3193**), sem renomear nem reescrever histórico |
| **C-4** — a medição inicial do `diff` subestimou as adições (**+61**) porque o padrão de contagem não incluía linhas vazias adicionadas | recálculo: **+76/−19**, coerente com `wc -l` (3.510 → 3.567); correção registrada na evidência |

---

## §6 Invariantes preservados

| Invariante | Situação |
| --- | --- |
| Destino definitivo da configuração (**B2**, item do orçamento) | **preservado** — §5.2.2, `R-6` e `R8-1` |
| Série de endpoints `CB1-E01`…`CB1-E16` | **intacta** — nenhum endpoint, payload, `code` ou permissão muda (`A-3`) |
| Escopos e permissões (`commercial.configurations`, `commercial.cost_rules`, `route = NULL`) | **intactos** — `R-1` e `R-5` reforçam; nenhuma migration de provisionamento é tocada |
| `D-UX-02` (`D-1`…`D-6`: rascunho sem orçamento, **sem descarte**) | **em vigor** — §5.2.2 e `R8-3` |
| `T-HM-02`, `T-HM-03`, `T-HM-04`, `T-HM-05` | **intocados**; `T-HM-01` apenas nomeia a ação autorizada |
| Gates `H1/H2/H3` (F6), gate da **F7**, homologação numérica | **inalterados** — `R8-4` |
| Contagens de §13.10 (**84** linhas = **79** novos + **5** regressões) | **inalteradas** |
| Decisões `D-0`…`D-9`, `D-B1-01…12`, `R6.4-1`…`R6.4-3`, `R7-1`…`R7-8` | **não reabertas** — `R8-5` |
| §17.1…§17.9 (histórico das revisões) | **literalmente preservadas** (V5) |
| Identificadores históricos (`I-*`, `CB1-*`, `P-B1-*`) | **preservados** — `P-B1-14` continua **uma** linha, agora aberta como limite de escopo |

---

## §7 Diff resumido

**`GRAF-COM-B1-ARQ-02.md` (R7 → R8): +76 / −19 em 22 blocos — 13 hunks**

| Hunk (posição no arquivo novo) | Conteúdo |
| --- | --- |
| `-1,7 +1,7` | cabeçalho: a SPEC de origem passa a citar a errata `C-UI-01` e a R8 |
| `-10,13 +10,13` | tabela de controle: revisão vigente, entrada e estado (“AGUARDANDO HOMOLOGAÇÃO DA ENGENHARIA (R8)”) |
| `-132,8 +132,10` | §0.6: linha **R7** → “Substituída pela R8”; linha **R8** nova (com o que preserva) |
| `-1317,18 +1319,34` | §5.2.1 (**complemento**) + §5.2.2 (**substituída**: decisão, exceção, `R-1`…`R-6`, consequências, nota de mudança) |
| `-2668,13 +2686,13` | §13.8: `T-HM-01` com a ação autorizada + `[FATO]` da R8 |
| `-3156,6 +3174,33` | §17.10 **novo** (âncoras, nota de desambiguação, `R8-1`…`R8-5`) |
| `-3176,7 +3221,7` | §18: `P-B1-14` reescrita (aberta, limite de escopo) |
| `-3260,7 +3305,7` | §20.1: critério **21** complementado |
| `-3290,7 +3335,15` | §20.1: critérios **51–56** |
| `-3383,7 +3436,7` | §21: arquivo entregue cita a R8 e a errata **R1** |
| `-3403,6 +3456,8` | §21: `[FATO — R8]` (declaração de ausência de implementação) |
| `-3443,7 +3498,7` | Anexo B.1: título com `[R8]` |
| `-3507,4 +3562,8` | Anexo B.1: quatro linhas da R8 (§5.2.2, §5.2.1, §13.8/§18/§20.1, §17.10) |

**`GRAF-COM-B1-C-UI-01-errata.md` (R0 → R1): +12 / −8 em 3 hunks**

| Hunk | Conteúdo |
| --- | --- |
| `-11,12 +11,12` | linha **Revisão** → **R1** (com a §6.4 corrigida e as âncoras aplicadas); linha **Arquivos alterados** → **2** arquivos (errata + `ARQ-02` R8) |
| `-375,13 +375,17` | **§6.4** — título novo e os **quatro parágrafos** (independência declarada) no lugar do gatilho de revogação; `[R1] O que mudou em relação à R0` |
| `-399,7 +403,7` | `C-UI-01-P01` → **ENCERRADA na R8** (17-nov-2026) |

**Observação de medição.** O `git diff` contra `HEAD` mostra **698 inserções / 94 remoções** no `ARQ-02` — esse número **não** é desta fase: acumula a **R7** e a **R8**, ambas ainda **não commitadas**. O número desta fase é o dos quadros acima, medido contra o baseline da sessão.


---

## §8 Estado Git e contenção

| Verificação | Resultado |
| --- | --- |
| `git rev-parse --short HEAD` | **20e2c6b** (inalterado) |
| `git status --porcelain` (total) | **264** entradas — todas herdadas |
| `backend/` | **53** entradas, **nenhuma** desta fase (`mtime` anterior a 17-nov 09:48) |
| `frontend/` | **18** entradas, **nenhuma** desta fase |
| Arquivos desta fase | `ARQ-02` (**M**), errata (**??**, arquivo novo), este relatório (**??**), a evidência (**??**) |
| Suíte / build / `tsc` | **não executados** — nada executável mudou |
| Migration / seeder / dependência / configuração | **nenhum** |
| Commit / push / deploy | **não realizados** |
| Banco de dados | **não consultado** |

---

## §9 Pendências e próximo passo

| ID | Pendência | Efeito | Responsável |
| --- | --- | --- | --- |
| **`R8-P01`** | **homologação da engenharia da R8** — o contrato está em “AGUARDANDO HOMOLOGAÇÃO DA ENGENHARIA (R8)” | nenhuma implementação que dependa da §5.2.2 começa antes | Engenharia |
| **`R8-P02`** | `T-HM-01` e `T-HM-03` **abertos**: `H-1` remove um impedimento de **método**, não a exigência de **evidência** integrada real | a homologação de UI/negócio segue pendente de execução ponta a ponta | Engenharia + QA |
| **`R8-P03`** | `P-B1-14` **aberta** como **limite de escopo** — o **destino (B2)** continua inexistente | só se encerra quando **B2** existir; até lá a ação “Configurar” é a única entrada | Gerente (B2) |
| **`R8-P04`** | `P-B1-07` continua sendo o bloqueio da **homologação numérica** (materiais com custo zero no dev, `E-01`) | impede provar a aritmética do motor no caminho comercial | Gerente (dado) |
| **`R8-P05`** | `UI-READY-P06` segue aberto: a `UX-01` permanece “PROPOSTA ENTREGUE — AGUARDANDO ENGENHARIA E GERENTE”, e `E07`/`E08` dependem de UX própria | a tela não cobre `preview`/`copy` por decisão desta fase | Engenharia + Gerente |
| **`R8-P06`** | *working tree* com **264** entradas não commitadas (inclui **R7** e **R8**) | separar o commit: contrato + errata + evidência numa alteração, sem arrastar as demais | Engenharia |
| **`R8-P07`** | evidências `*.log` não são versionadas (`.gitignore` linha **62**) | a evidência **`.md`** desta pasta é a versão registrada; os `.log` são reproduzíveis pelos comandos | Engenharia |

**Próximo passo autorizado:** homologação da **R8** pela Engenharia. Nada de implementação nesta fase; qualquer trabalho de frontend ou de fase seguinte continua exigindo autorização específica (§10.3 do contrato).

---

## §10 Declaração final

Declaro, para os fins desta entrega, que:

1. o `GRAF-COM-B1-ARQ-02` está na **R8**, com as **nove** âncoras `A-1`…`A-9` da errata `C-UI-01` **aplicadas** nos pontos declarados (§5.2.1, §5.2.2, §13.8, §18, §20.1), o registro em **§17.10** e a rastreabilidade no cabeçalho, no histórico (§0.6), nos critérios **51–56** e no Anexo B.1;
2. a §5.2.2 **substituída** preserva o **destino (B2)** e autoriza **uma única** ação contextual “Configurar” no item do Catálogo, sob **seis** condições normativas e verificáveis (`R-1`…`R-6`), com `P-B1-14` **aberta** como limite de escopo;
3. a **§6.4** da errata está **corrigida**: a aprovação de endpoint HTTP de descarte **não** revoga `H-1`, não autoriza a tela a apagar rascunho e não altera navegação; revogação, exclusão de rascunhos e mudança de navegação **não** ocorrem automaticamente;
4. **nada executável** foi alterado: **nenhum** arquivo de `backend/`, `frontend/`, migration, seeder, dependência, configuração ou infraestrutura; **nenhuma** suíte, `tsc`, build, banco, commit, push ou deploy;
5. `CB1-E01`…`CB1-E16`, escopos, permissões, `route = NULL`, `D-UX-02`, `T-HM-02`…`T-HM-05`, gates `H1/H2/H3` e F7, a contagem de §13.10 (**84**/**79**/**5**) e todos os identificadores históricos permanecem **intactos**, com §17.1…§17.9 **literalmente** preservadas;
6. esta revisão **não** homologa o B1, **não** encerra `T-HM-01`/`T-HM-03`, **não** resolve `P-B1-07`/`P-B1-14` e **não** substitui a decisão do Gerente sobre aprovação do contrato: ela **aplica** a decisão **`H-1`** já tomada.

