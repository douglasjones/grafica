# GRAF-COM-B1 — relatório de homologação integrada (F7)

**Fase:** **F7** da SPEC `GRAF-COM-B1-F7-01` — homologação integrada do
Comercial B1 (F1–F6-B).
**Referência normativa:** `docs/reports/GRAF-COM-B1-ARQ-02.md` — revisão **R7**.
**Data:** 13 de novembro de 2026.
**Natureza:** homologação integrada, **sem desenvolvimento funcional**.
**Veredito:** **BLOQUEADO** — pré-requisito `P-B1-07` / `E-01` **aberto**, mais
dois impedimentos de ambiente/contrato registrados. As verificações `T-HM`
**não foram executadas**. **STOP** acionado.

| Item | Situação |
| --- | --- |
| Autorização da fase | **recebida** (encargo `GRAF-COM-B1-F7-01`), porém **condicionada** pelo próprio gate ao item `P-B1-07` / `E-01` (§10.3, §19) |
| Pré-requisito `P-B1-07` / `E-01` | **NÃO ATENDIDO** — nenhum documento o encerra; §18 do `ARQ-02` o classifica como “**bloqueia F7**” |
| Verificações `T-HM` (§13.8) | **0 de 5 executadas** — gate não atingido (§2 da SPEC) |
| Suíte oficial nesta rodada | **não executada** (motivo no §5); último registro oficial medido: F6-B, 13-nov-2026 13:09 |
| Arquivos de código/teste/migration/frontend alterados | **nenhum** |
| Arquivos alterados | **apenas documentação** — este relatório + **8** arquivos em `docs/reports/evidence/GRAF-COM-B1/` |
| Banco de `dev` | **não consultado**, **não migrado** |
| Commit / push / deploy / build | **nenhum** |
| B2 / B3 | **não iniciados** |

---

## 0. Método desta rodada

A SPEC restringe a consulta a cinco fontes (§2): arquitetura R7 §10.3/§13/§19/
§19.1, relatórios finais das fases F1–F6-B, registro de `P-B1-07`/`E-01` e
evidências de homologação disponíveis. Esta rodada **não** saiu desse conjunto:

| Etapa | O que foi feito | Ferramenta |
| --- | --- | --- |
| 1 | mapa dos símbolos do módulo comercial (superfície de configuração, regras, preview, snapshot, preço) para confirmar **o que existe em código** | **CodeGraph** — `codegraph_explore` (consulta “GRAF-COM-B1 commercial configuration cost rules preview snapshot pricing quotation”) |
| 2 | leitura dos gates aplicáveis: §10.3 (linha F7), §13.8 (`T-HM`), §18 (`P-B1-07`), §19 (linha F7), §19.1 (H1/H2/H3) | leitura direta de `ARQ-02` (linhas 2315-2333, 2624-2705, 3163-3177, 3194-3233) |
| 3 | leitura dos vereditos finais de F1, F2, F3, F4, F5, F6-A, F6-B | `grep`/`sed` sobre os relatórios de fase (transcrito em `f7-pre-04`) |
| 4 | pesquisa do registro de `P-B1-07` / `E-01` em **todos** os relatórios | `grep -rn` (transcrito em `f7-pre-01`/`f7-pre-02`) |
| 5 | verificação de existência de evidência `T-HM` | `ls` / `grep` / `find` (transcrito em `f7-pre-05`) |
| 6 | estabilidade da árvore desde a última suíte oficial | `find -newermt` + leitura da evidência da F6-B (transcrito em `f7-pre-07`) |
| 7 | estado do Git, sem escrita | `git log` / `git status` (transcrito em `f7-pre-06`) |

**[FATO] Nada foi executado além de leitura.** Não houve conexão com banco,
não houve chamada HTTP à API, não houve navegador, não houve build. O mapa do
CodeGraph foi usado para confirmar que a superfície comercial existe **em
código** (é o que as fases entregaram) — e não para substituir a homologação.

**[FATO] Árvore de trabalho íntegra, sem escrita no Git:** `HEAD` = `20e2c6b`
(“docs(commercial): consolidate cost rule HTTP and fixes evidence (C2)”).

| Momento | `git status --porcelain` | Composição |
| --- | --- | --- |
| início da rodada | **229** | herdadas de F1–F6-B (`backend` 37, `frontend` 18, `docs` 173, `AGENTS.md` 1) |
| após criar a pasta de evidências | **230** | + 1 `??` (`docs/reports/evidence/GRAF-COM-B1/` — o Git agrega diretório novo numa linha) |
| estado final | **231** | + 1 `??` (este relatório) |

**Delta desta rodada = 2 entradas**, ambas de documentação. Nenhuma das 229
herdadas foi tocada.

---

## 1. Situação dos pré-requisitos

### 1.1 O gate aplicável, no texto da R7

| Fonte | Texto literal | Leitura |
| --- | --- | --- |
| §10.3 (linha **F7**) | “**Fases anteriores concluídas**, **evidências** produzidas (§13) **e homologação** do Gerente + autorização específica” | quatro condições: fases concluídas, evidências, homologação, autorização |
| §19 (linha **F7**) | “**fases anteriores concluídas + evidências + homologação** + `P-B1-07` (`E-01`) + **autorização específica**”; gate de saída: “`T-HM` (5 verificações) + suíte completa verde” | `P-B1-07` é **condição nomeada** do gate, não observação |
| §18 (`P-B1-07`) | “homologação **numérica** no dev depende de material custeado (`E-01`/D-2)” · Impacto: “**bloqueia F7**” · Encaminhamento: “pedir `E-01` ao Gerente **antes** de F7” | o registro **manda** pedir `E-01` antes desta fase |
| §19.1 (**H2 — custo real**) | pré-requisito: “**F5** verde + `E-01`/`P-B1-07` **resolvidos** (material custeado, sem bloqueio de D-2)” | H2 é impossível enquanto `E-01` existir |
| §19.1 (regra) | “**Sem H2, sem número oficial** — enquanto `E-01`/`P-B1-07` não forem resolvidos, **nenhum** valor de preço pode ser apresentado como homologado” | qualquer número apresentado nesta rodada seria **inválido por contrato** |
| §19.1 (regra) | “cada gate entra no relatório da F6 com evidência e data; ‘**F6 concluída**’ exige **os três**” | “F6 concluída” **não** pode ser declarada sem H1+H2+H3 |

**[FATO] O gate da F7 não é a suíte verde.** Ele nomeia `P-B1-07` (`E-01`)
explicitamente, e a §19.1 proíbe tratar valor de preço como homologado sem H2.
É por isso que a SPEC `GRAF-COM-B1-F7-01` §2 manda **parar** — e não “seguir
com ressalva”.

### 1.2 Pré-requisito a pré-requisito

| # | Pré-requisito (fonte) | Evidência consultada | Situação |
| --- | --- | --- | --- |
| **P1** | Fases anteriores **concluídas** (§10.3, §19) | F1 `CONCLUÍDO (F1) com 1 ressalva de rastreabilidade` · F2 “**F2 IMPLEMENTADA — AGUARDANDO HOMOLOGAÇÃO**” · F3 `CONCLUÍDO (R2)` · F4 `CONCLUÍDO` (+ `F4-FIX-04`, `F4-FIX-05`, `F4-HTTP-02` com desvio `P01` **encerrado no contrato** na R6.2 e cumprido pela `CORR-01`) · F5 `CONCLUÍDO (F5)` · F6-A `CONCLUÍDO (F6-A)` · F6-B `CONCLUÍDO (F6-B)` | **ATENDIDO na implementação**, com **duas ressalvas documentais**: F2 sem registro de homologação/ratificação de `F2-P01`/`F2-P02`/`F2-P05`, e nenhum relatório da F6 registra os gates `H1`/`H2`/`H3` (ver **I-04** e **I-05**) |
| **P2** | **Evidências** produzidas (§13) | `evidence/GRAF-COM-B1-F1…F6-B` presentes (suítes, lint, controles negativos, SHA-256). Matrizes cobertas por fase: `T-EQ`/`T-PR` (F1), `T-CF` (F3), `T-RL`/`T-HS`/`T-DD` (F4), `T-PV`/`T-SN` (F5), `T-PZ` (F6); `T-IS` e `T-RG` verdes nas suítes | **PARCIAL** — as matrizes das fases têm evidência; **`T-HM` não tem nenhuma** (`f7-pre-05`: a pasta `evidence/GRAF-COM-B1/` **não existia**); `T-PV-04` segue **suspenso** por `D-B1-11` (`F5-P05`) |
| **P3** | **`P-B1-07` / `E-01` encerrada com evidência** (§19, §18) | `f7-pre-01`/`f7-pre-02`: todas as ocorrências de `P-B1-07` e de `E-01` em `docs/reports/` **pedem, bloqueiam ou descrevem** — **nenhuma** encerra. Origem: `GRAF-BASE-04.C1.H01` §7 `E-01` — “Autorizar `reference_cost` em **um** material já vinculado … Ambiente de desenvolvimento; **registro explícito da autorização**”. O relatório da F6-B (13-nov-2026 13:14, o mais recente) **não** menciona `E-01` nem H1/H2/H3 | **NÃO ATENDIDO** — é o **bloqueio primário** (ver **I-01**) |
| **P4** | **Homologação do Gerente** das fases anteriores (§10.3, §19) | F1: “aguarda homologação do Gerente”; F2: “AGUARDANDO HOMOLOGAÇÃO”; F3: aceite gerencial **registrado** (`GRAF-COM-B1-F3-02-fechamento-decisoes.md` §2.1, :88 — “registradas nesta rodada como aprovadas pelo Gerente”); F6-A: “apto para homologação da Engenharia”; F6-B: “**CONCLUÍDO (F6-B)** — apto para homologação” | **PARCIAL / não consolidada** — há encargo autorizando cada fase, mas **não** há registro único de homologação formal de F1/F2/F5/F6 (ver **I-05**) |
| **P5** | **Autorização específica** da fase (§10.3 regra 1) | encargo `GRAF-COM-B1-F7-01` endereçado ao Cline + DeepSeek | **RECEBIDA**, porém **condicionada** pelo próprio §19 ao item `P3` — autorização não **substitui** pré-requisito (mesma lógica de “pedir `E-01` **antes** de F7”) |

**[INFERÊNCIA]** Quatro dos cinco pré-requisitos estão satisfeitos ou
parcialmente satisfeitos; **um** (`P3`) é **condição nomeada do gate** e está
**integralmente aberto**. Como a §19.1 declara que “nenhum gate pode ser
**declarado** sem a evidência própria”, a F7 **não pode** ser declarada
concluída nesta rodada — e a SPEC §2 determina o veredito: **BLOQUEADO + STOP**.

**[FATO] O bloqueio não é uma leitura desta rodada.** Ele está **escrito** em
três lugares independentes do repositório: §18 (“bloqueia F7”), §19 (condição
da linha F7) e `GRAF-COM-B1-F5-relatorio.md` (:329-331): “A **F7** (homologação)
depende das fases concluídas, das evidências e de `P-B1-07` (`E-01`) — sem
material custeado no dev, a homologação **numérica** segue impedida.”

---


## 2. Impedimentos identificados

Nenhum impedimento foi **criado** por esta rodada; todos estão **declarados**
em documento do próprio B1. A novidade aqui é apenas reuni-los no ponto de
decisão do gate.

| ID | Impedimento | Fonte (verificável) | Efeito na F7 | Bloqueante? |
| --- | --- | --- | --- | --- |
| **I-01** | **`P-B1-07` / `E-01` aberto** — não há material custeado em uso nas fichas ativas do `dev`; a autorização exigida é do Gerente e precisa de **registro explícito** | §18 (`P-B1-07`: “bloqueia F7”), §19 (linha F7), §19.1 (H2 e “sem H2, sem número oficial”), `GRAF-BASE-04.C1.H01` §7 (`E-01`), `F5-relatorio` :329-331, `G-09`/`R-09`/`S-04`/`B1-d` do `GRAF-COM-B1-DIAG-01` | impede `T-HM-03` no modo numérico, impede **H2** e impede qualquer valor de preço ser apresentado como homologado | **SIM — primário** |
| **I-02** | **Migrations do B1 não aplicadas no `dev`**: as 5 tabelas de L2 (F2), os escopos `commercial.configurations`/`commercial.cost_rules` (M-A/M-B, F3) e o escopo `commercial.pricing_policies` (M-C, F6-B) | `F2-P08` (“aplicar as 5 migrations no `dev` no deploy”), `F3-P02` (“aplicação em deploy conferindo os contadores do log”), `F6B-P02` (“**M-C não aplicada** fora do banco de testes … as cinco rotas respondem `403`”), `F6B-O08` | sem schema e sem escopo, o caminho comercial **não existe** no ambiente de desenvolvimento: `T-HM-01..05` ali mediriam `403`/erro de banco, não o produto | **SIM — de ambiente** |
| **I-03** | **`T-HM-01`/`T-HM-02` como roteiro de navegador dependem de tela que não existe**: a tela de configuração do item só existe **depois do B2** | §5.2.2 (`I-25`), §18 `P-B1-14` (“a **tela** de configuração do item não existe … construir só **depois** de B2”), `F5-P08` (“`T-HM-01…05` são do gate da F7, e a tela da configuração só existe depois de B2”) | os cenários “abrir item do catálogo → criar configuração → `preview`” e “regra de área altera consumo” **não** têm caminho de interface no B1 | **SIM — contratual**, exige decisão da Engenharia |
| **I-04** | **Gates `H1`/`H2`/`H3` não registrados**: nenhum dos dois relatórios da F6 cita os gates (`grep -c` = **0** em ambos, `f7-pre-04`) | §19.1 (“cada gate entra no relatório da F6 com evidência e data; ‘F6 concluída’ exige **os três**”) | “F6 concluída” **não** está documentalmente fechada; H2 é impossível por **I-01** | **NÃO isoladamente** — impede declarar o pré-requisito `P1` como pleno |
| **I-05** | **Homologação formal das fases não consolidada**: F1 “aguarda homologação do Gerente”, F2 “AGUARDANDO HOMOLOGAÇÃO”, com `F2-P01`/`F2-P02`/`F2-P05` sem ratificação registrada | vereditos de F1 (:15) e F2 (:15); `GRAF-COM-B1-F2-09-relatorio.md` §9 (:457-461) e §10 (:484) | o §10.3 exige “homologação do Gerente” como condição da F7 | **NÃO isoladamente** — registrar para o aceite |
| **I-06** | **A R7 não foi atualizada depois da F6**: `ARQ-02` tem mtime **11-nov-2026 12:26**; F6-A é de **11-nov 16:08** e F6-B de **13-nov 13:14** | `ls -l` do `ARQ-02` × dos relatórios | o registro de §18 ainda descreve o mundo **antes** da F6; nenhuma decisão muda, mas falta errata | **NÃO** — documental |

**[FATO] `I-02` não foi medido por consulta ao banco.** A F7 **não abriu
conexão com o `dev`** — a SPEC §4 proíbe executar migrations no banco de
desenvolvimento e auditoria de infraestrutura está fora do escopo. O
impedimento é reportado **como as próprias fases o declararam**, e é suficiente
para o gate porque “não improvisar implantação” é regra explícita da SPEC.

**[INFERÊNCIA] `I-03` é o impedimento mais delicado dos três.** `I-01` e `I-02`
se resolvem com **decisão + deploy** (dado custeado e migrations aplicadas).
`I-03` é de **contrato**: a §13.8 descreve `T-HM` como homologação **em
navegador** e a `[RECOMENDAÇÃO]` fixa “Chrome headless + CDP, 1600 × 1000,
login real” — mas o B1 **não** tem tela comercial (é B2, por decisão da R5).
Ou seja: mesmo com `E-01` e as migrations resolvidos, `T-HM-01`/`T-HM-02`
**não** podem ser executados como cenário de interface sem violar “não
modificar frontend” e “não implementar B2”. A saída exige direção da
Engenharia — não é decisão de execução.

---


## 3. Verificações `T-HM` executadas e resultados

| ID (§13.8) | Cenário previsto | Executado? | Resultado | Impedimento |
| --- | --- | --- | --- | --- |
| **T-HM-01** | abrir item do catálogo → criar configuração → `preview` com dados reais | **NÃO** | — | **I-01**, **I-02**, **I-03** |
| **T-HM-02** | regra de área altera consumo (expectativa derivada da API) | **NÃO** | — | **I-01**, **I-02**, **I-03** |
| **T-HM-03** | bloqueio real do motor (D-2) exibido no caminho comercial | **NÃO** | — | **I-02** e **I-03**; o D-2 **já** está provado por caminho de produto em `GRAF-BASE-04.C1` (`422` real, 6/6 verificações), mas **não** pelo caminho comercial em navegador |
| **T-HM-04** | zero escrita: métodos não seguros = só `POST` de login | **NÃO** | — | depende de o roteiro de `T-HM-01…03` existir |
| **T-HM-05** | `consoleErrors = 0` / `unexpectedApiErrors = 0` | **NÃO** | — | depende do roteiro existir |

**Total: 0 de 5.** E **nenhuma evidência `T-HM` prévia existe**: a pasta
`docs/reports/evidence/GRAF-COM-B1/` **não existia** antes desta rodada, **zero**
ocorrências de `T-HM-0` fora da arquitetura e **zero** artefato de roteiro
(`f7-pre-05`). A pasta mais recente de fase terminal — `GRAF-COM-B1-F6-B-01` —
tem 14 arquivos (suítes, lint, baseline, 4 controles negativos, pós-restauração)
e **nenhum** deles é homologação de navegador: é prova de **suíte**, não de
`T-HM`.

**[DECISÃO DE CONTENÇÃO] Não foi escrito roteiro CDP “para provar o que dá”.**
Duas razões: (a) a SPEC §3 condiciona as verificações aos pré-requisitos
satisfeitos e a §2 manda STOP **antes** delas; (b) um roteiro rodando contra um
`dev` sem schema/escopo mediria **`403` e erro de banco**, não o produto — e
evidência de `T-HM` obtida assim seria **falsa por construção**, além de
contrariar `P-B1-07` (§19.1: nenhum valor pode ser homologado sem H2).

---

## 4. Resultados da integração

A integração **não foi executada**: nenhum eixo do §3 da SPEC foi verificado
ponta a ponta nesta rodada — mesmo gate (**I-01**) e impedimentos
**I-02**/**I-03**.

| Eixo a validar (SPEC — integração) | Executado na F7? | O que **já** está provado, por fase | O que **falta** para a integração |
| --- | --- | --- | --- |
| configuração comercial → regras | **NÃO** | `T-CF-01…09` (F3/F4) — configuração por HTTP; `409` de conflito só na avaliação | exercício **integrado** config→regra sobre dado real no `dev` (**I-02**) |
| regras → cálculo | **NÃO** | `T-RL-01…25` + `T-EQ`/`T-PR` (F1/F4) — efeitos, precedência, conflito e equivalência aritmética | idem, com material custeado (**I-01**) |
| cálculo → `preview` | **NÃO** | `T-PV-01…06` + `T-SN-01…05` (F5); `preview` não escreve (`T-PV-02`) | `preview` real no caminho comercial, em navegador (**I-02**/**I-03**) |
| `preview` → snapshots/hashes | **NÃO** | `composition_hash`/`cost_hash` (F4); persistência e `drift` por serviço (F5); exposição HTTP adiada ao B2 (`P-B1-18`) | verificação de preservação **entre fases** sobre dado real |
| snapshots → precificação | **NÃO** | `T-PZ-01…09` (F6-A) com política de **fixture**; `CB1-E12…E16` (F6-B), 17 testes | **H2** (custo real) — impossível sem **I-01** |
| isolamento multiempresa (integrado) | **NÃO** | `T-IS-01…06` (F3–F5) + harness B0.3; `P-B1-15` (`404` `configuration.reference_not_found` para referência estrangeira) coberto por teste | repetir **na integração** sobre o caminho comercial completo |
| autorização (integrada) | **NÃO** | escopos `commercial.configurations`, `commercial.cost_rules` e `commercial.pricing_policies` provisionados por migration (M-A/M-B/M-C) e cobertos por teste de permissão | `403` real por perfil — exige **M-C aplicada** (**I-02**) |
| preservação de versões, hashes e resultados históricos | **NÃO** | imutabilidade do snapshot (`T-SN-02`: “snapshot é imutável (sem `PUT`)”); versionamento **imutável pela superfície** da política (`T-PZ-05`: v1/v2, `PUT`/`PATCH`/`DELETE` de versão ⇒ `405/404`, snapshot antigo ainda aponta a v1) | verificação encadeada com dado real (**I-01**) |

**[FATO] Isto não é regressão de fase.** Cada matriz tem seu verde registrado
no relatório da fase correspondente; o que **não** existe é a **execução
integrada** — exatamente o objeto da F7.

---


## 5. Resultado da suíte oficial

**A suíte oficial não foi executada nesta rodada.** O motivo é de **gate**, não
de defeito: o §19 condiciona a F7 a `P-B1-07` (`E-01`) e a §19.1 declara que
“nenhum valor de preço pode ser apresentado como homologado” enquanto `E-01`
existir — **suíte verde não produz H2** (`E-01` é pré-requisito nomeado do H2,
e H2 exige número conferido contra o envelope de custo com dado real). Rodar a
suíte daria um verde verdadeiro e **sem valor para o gate**.

Fixar isso é decisão explícita do §19.1: “nenhum gate pode ser **declarado** sem
a evidência própria”, e a evidência própria do H2 não é a suíte.

O que existe é o **último registro oficial medido**, produzido pela **F6-B** na
mesma árvore:

| Suíte | Registro (F6-B, 13-nov-2026 13:09) |
| --- | --- |
| `unit` | `EXIT=0` · `OK (36 tests, 474 assertions)` |
| `feature` | `EXIT=0` · `OK (434 tests, 7814 assertions)` |
| `full` | `EXIT=0` · `OK (470 tests, 8288 assertions)` |
| Resumo | `steps_failed=0 suite_exit=0 suites_ran=1` |

Fonte: `docs/reports/evidence/GRAF-COM-B1-F6-B-01/f6b-suite-summary.txt` (224
bytes, mtime 13-nov-2026 13:09).

**[FATO] A árvore não mudou desde essa medição.** `find … -newermt
'2026-11-13 13:09:00'` em `backend/app`, `backend/tests`, `backend/database`,
`backend/routes` e `frontend/{app,components,lib,services}` retornou **lista
vazia** (`f7-pre-07`). Portanto o número acima descreve os mesmos arquivos que
existem hoje — mas **continua sendo evidência da F6-B**, não da F7.

**[NÃO FOI FEITO]** Reexecutar a suíte “para ter um número da F7”. Isso daria um
verde **verdadeiro e irrelevante**: o gate não é a suíte, e apresentar `470/8.288`
sob o rótulo “F7” criaria a impressão de que a homologação avançou. Se a
Engenharia preferir a reexecução como **prova de integridade** (e não como
critério de homologação), ela é de baixo custo (~37 s) e pode ser pedida na
próxima rodada.

---

## 6. Defeitos e pendências identificados

### 6.1 Defeitos

**Nenhum defeito novo identificado nesta rodada.** Nada foi executado, logo
nada falhou; e a F7 **não** fez revisão de código além do mapa de símbolos do
módulo comercial (CodeGraph), que não aponta inconsistência — apenas confirma a
superfície que as fases entregaram.

**[FATO] Dois “não achados” relevantes, para evitar leitura errada:**

1. **Não** há defeito em `T-HM` por “falta de teste”: `T-HM` é **verificação de
   homologação**, não teste automatizado — o contrato a coloca na F7, e a F7
   não começou.
2. **Não** há divergência entre o contrato e o que as fases entregaram no que
   foi consultado: `P-B1-14` (sem tela antes de B2), `P-B1-18` (sem rota HTTP de
   `snapshot`/`drift` — adiada ao B2), `P-B1-21` (docblocks de
   `result.quantity`) e `P-B1-22`/`P-B1-23` (sem precisão revista, sem tela de
   política) estão **registrados** e as fases se comportaram como o registro
   prevê.

### 6.2 Pendências abertas por esta rodada

| ID | Pendência | Depende de | Bloqueia |
| --- | --- | --- | --- |
| **F7-P01** | encerrar `P-B1-07` / `E-01` com **registro explícito** e evidência medível (autorização de `reference_cost` em **um** material vinculado a ficha ativa, **ou** criação de versão custeada; `GRAF-BASE-04.C1.H01` §7) e capturar **H2** | **Gerente** (decisão) + Engenharia (execução) | toda a F7 |
| **F7-P02** | definir **como** as migrations do B1 chegam ao `dev` (M-A/M-B da F3, as 5 da F2, M-C da F6-B) sem violar “não executar migrations no banco de desenvolvimento”; alternativas: ato de **deploy** com conferência dos contadores de log (`F3-P02`) ou ambiente de homologação isolado | **Engenharia / Gerente** | `T-HM` em qualquer ambiente de desenvolvimento |
| **F7-P03** | decidir a forma de `T-HM-01`/`T-HM-02` sem tela (B2 não autorizado): (a) roteiro **por API** com expectativa externa, declarando explicitamente que a camada de interface fica para a homologação do B2; (b) **adiar** `T-HM-01/02` para depois do B2 e homologar na F7 só `T-HM-03/04/05`; (c) autorizar harness técnico temporário | **Engenharia** | `T-HM-01`/`T-HM-02` |
| **F7-P04** | registrar **H1/H2/H3** (§19.1) no relatório da F6 com evidência e data, ou errata que declare H2 **bloqueado** por `P-B1-07` | **Engenharia** | declarar “F6 concluída” |
| **F7-P05** | consolidar a **homologação formal** de F1/F2/F5/F6 (F2 com `F2-P01`/`F2-P02`/`F2-P05` pendentes de ratificação) | **Gerente** | pré-requisito `P4` do §10.3 |
| **F7-P06** | *working tree* com **229** entradas herdadas de F1–F6-B sem commit (**231** no total, contando as 2 desta rodada, ambas de documentação) — separar commits por fase antes do deploy | **Engenharia** | rastreabilidade do deploy |
| **F7-P07** | opcional: errata **R8** do `ARQ-02` para refletir o estado **pós-F6** (gates, `P-B1-07`, `P-B1-18`/`P-B1-14` já exercitados) e encerrar `I-06` | **Engenharia / Gerente** | nada nesta fase |

**Nenhuma pendência desta lista foi criada pela F7** — todas são **pré-condições
já registradas** que a F7 apenas encontrou abertas no momento do gate.

---


## 7. Arquivos alterados

**Apenas documentação.** Nenhum arquivo de código, teste, migration, seeder,
rota, configuração, `composer.json`/`package.json` ou `frontend/` foi criado,
alterado ou removido.

| Arquivo | Natureza |
| --- | --- |
| `docs/reports/GRAF-COM-B1-relatorio.md` | **novo** — este relatório |
| `docs/reports/evidence/GRAF-COM-B1/README.md` | **novo** — índice e declarações das evidências |
| `docs/reports/evidence/GRAF-COM-B1/f7-pre-01-pesquisa-p-b1-07.txt` | **novo** — ocorrências de `P-B1-07` |
| `docs/reports/evidence/GRAF-COM-B1/f7-pre-02-registro-e-01.txt` | **novo** — ocorrências de `E-01` |
| `docs/reports/evidence/GRAF-COM-B1/f7-pre-03-arquitetura-gates.txt` | **novo** — gates literais (§10.3, §18, §19, §19.1, §13.8) |
| `docs/reports/evidence/GRAF-COM-B1/f7-pre-04-vereditos-fases.txt` | **novo** — vereditos de F1…F6-B |
| `docs/reports/evidence/GRAF-COM-B1/f7-pre-05-evidencias-t-hm.txt` | **novo** — inexistência de evidência `T-HM` |
| `docs/reports/evidence/GRAF-COM-B1/f7-pre-06-arvore-git.txt` | **novo** — `HEAD` e `git status` |
| `docs/reports/evidence/GRAF-COM-B1/f7-pre-07-arvore-estavel-e-suites.txt` | **novo** — estabilidade da árvore × suíte da F6-B |

**Contagem no Git:** **229** entradas em `git status --porcelain` **antes** da
rodada → **230** após a pasta de evidências → **231** no estado final. O
acréscimo integral é de **2** entradas `??` (a pasta de evidências, agregada em
uma linha pelo Git, e este relatório). As **229** herdadas continuam intocadas:
são as entregas de F1–F6-B ainda sem commit (`F7-P06`).

**Nenhum commit, push, deploy ou build foi executado.**

---

## 8. Confirmação das restrições operacionais

| Restrição (SPEC §4) | Cumprida? | Como foi verificado |
| --- | --- | --- |
| não implementar código novo | **SIM** | nenhuma escrita fora de `docs/reports/` (`f7-pre-06` + leitura do `git status`) |
| não modificar `frontend/` | **SIM** | zero arquivo em `frontend/`; `find -newermt` sobre `frontend/{app,components,lib,services}` vazio (`f7-pre-07`) |
| não implementar B2/B3 | **SIM** | **B2** e **B3** não iniciados; nenhuma tela, aba, menu ou ponto de entrada criado |
| não corrigir defeitos fora do escopo | **SIM** | nenhum defeito foi corrigido — não houve correção alguma |
| não executar migrations no banco de desenvolvimento | **SIM** | nenhuma conexão aberta com o `dev`; `I-02` reportado a partir do que as fases declararam |
| não alterar schema, contratos ou dependências | **SIM** | nenhum arquivo de `backend/`; nenhuma dependência |
| não auditar infraestrutura geral | **SIM** | escopo restrito às cinco fontes da SPEC §2 |
| não repetir controles negativos | **SIM** | nenhum controle negativo executado nesta rodada |
| não iniciar B2 | **SIM** | B2 não iniciado |
| não fazer commit, push ou deploy | **SIM** | apenas `git log`/`git status` (leitura); `git status` sem `add` |
| não modificar dados reais | **SIM** | zero escrita em banco; nenhuma chamada HTTP à API |
| evidência versionável | **SIM** | arquivos `.txt`/`.md` (não `.log`), com comando de origem e data em cada um |

---

## 9. Veredito

### **BLOQUEADO**

**[FATO]** O pré-requisito nomeado do gate — `P-B1-07` / `E-01` — está **aberto**.
O §18 classifica-o como “**bloqueia F7**”; o §19 o inclui na linha da F7; o
§19.1 exige `E-01`/`P-B1-07` **resolvidos** para o gate **H2** e proíbe
apresentar qualquer valor de preço como homologado antes disso. Nenhum
documento do repositório encerra o item: as ocorrências **pedem, bloqueiam ou
descrevem** (`f7-pre-01`, `f7-pre-02`).

**[FATO]** Nenhuma verificação `T-HM` foi executada — **0 de 5** — e nenhuma
evidência `T-HM` prévia existe (`f7-pre-05`).

**[FATO]** Dois impedimentos adicionais, ambos declarados pelas próprias fases,
reforçam o bloqueio: **`I-02`** (migrations do B1 não aplicadas no `dev`:
`F2-P08`, `F3-P02`, `F6B-P02`) e **`I-03`** (`T-HM-01`/`T-HM-02` pressupõem tela
que só existe no B2 — `P-B1-14`, `F5-P08`).

**[INFERÊNCIA]** O veredito **não** é `PARCIAL`. `PARCIAL` descreveria uma F7
**executada com lacunas**; aqui **não houve execução** e a lacuna é o próprio
pré-requisito — que a SPEC manda tratar como `BLOQUEADO` com **STOP imediato**.

**[FATO]** O que **não** está em dúvida: F1–F6-B entregaram e registraram seus
verdes por matriz (`T-EQ`/`T-PR`/`T-CF`/`T-RL`/`T-PV`/`T-SN`/`T-PZ`/`T-IS`/
`T-RG`), e a árvore atual é a mesma da suíte oficial verde da F6-B
(**470/8.288**, `steps_failed=0`, `suite_exit=0`). **O bloqueio está no dado e
no ambiente, não na integração das fases.**

### STOP acionado

A F7 **para aqui**. Não se segue para `T-HM`, não se reexecuta a suíte como
“evidência da F7”, não se aplica migration, não se cria dado custeado, não se
abre o B2.

### O que destrava a próxima rodada (em ordem)

1. **`F7-P01`** — **Gerente** autoriza `E-01` com **registro explícito**
   (material custeado em ficha ativa) **ou** Engenharia cria versão custeada e
   **descarta**; em seguida **H2** é capturado com número.
2. **`F7-P02`** — Engenharia define como M-A/M-B/M-C e as 5 migrations da F2
   chegam ao `dev` (ato de deploy com conferência dos contadores de log, ou
   ambiente isolado de homologação).
3. **`F7-P03`** — Engenharia decide a forma de `T-HM-01`/`T-HM-02` sem tela
   (roteiro por API com camada de interface adiada ao B2, adiamento explícito,
   ou harness técnico autorizado).
4. **`F7-P04`/`F7-P05`** — registrar `H1`/`H2`/`H3` e consolidar a homologação
   formal das fases.
5. Só então: nova rodada **F7** com `T-HM` completo e suíte oficial.

### Declarações finais

- **Nenhum** arquivo de código, teste, migration, `frontend/` ou dependência foi
  tocado; **nenhum** commit, push, deploy ou build.
- **Nenhuma** migration executada e **nenhum** acesso ao banco de `dev`.
- **Nenhum** dado real criado, alterado ou removido.
- **B2** e **B3** **não iniciados**; nenhuma tela comercial criada.
- A implementação de **F1–F6-B permanece intacta** — esta rodada não a revisou
  nem a alterou.

