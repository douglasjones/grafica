# GRAF-COM-B1-ARQ-DEC-01 — Relatório de entrega

**SPEC de origem:** `GRAF-COM-B1-ARQ-DEC-01` — registro, no contrato `GRAF-COM-B1-ARQ-02`, das **três decisões aprovadas pelo Gerente** que a R6.3 havia deixado em aberto como STOP (`P-B1-18`, `P-B1-19`, `P-B1-20`).
**Data:** 11 de Novembro de 2026.
**Branch:** `main` · `HEAD` **`20e2c6b`** (11-nov 07:50, anterior a esta revisão).
**Natureza:** **exclusivamente documental** — nenhuma linha de código, teste, migration, seeder, rota, permissão ou `frontend/` é tocada.

| Controle | Valor |
| --- | --- |
| Revisão do relatório | **R0** (entrega) |
| Veredito | **CONCLUÍDO** — as três decisões estão **registradas e encerradas** no contrato; nenhum STOP de decisão remanescente no grupo C |
| Contrato revisado | `docs/reports/GRAF-COM-B1-ARQ-02.md` — **R6.3 → R6.4** |
| Arquivos alterados | **1** de contrato (`M`) + **1** novo (este relatório, `??`) |
| Migrations / dependências / `frontend/` | **nenhuma** / **nenhuma** / **intocado** |
| Suíte / build | **nenhum** — nada executável mudou |
| Commit / push / deploy | **nenhum** |

---

## 0. Cobertura dos itens exigidos

| # | Item exigido | Onde está respondido |
| --- | --- | --- |
| 1 | Identificação da entrega (SPEC, revisão de origem → destino, data, `HEAD`) | cabeçalho + §1 |
| 2 | Arquivo revisado e revisão aplicada | §2 |
| 3 | As **três** decisões registradas (o que muda, o que **não** muda, onde está) | §3 |
| 4 | Mapa das seções alteradas | §4 |
| 5 | O que **não** foi alterado, com âncoras medidas | §5 |
| 6 | Validação executada (comando → resultado) | §6 |
| 7 | Contenção (arquivos tocados e ausências obrigatórias) | §7 |
| 8 | Não escopo, pendências e próximo passo | §8 + §9 |
| — | Declarações finais | §10 |

---

## 1. Resumo executivo

A R6.3 fechou o contrato da superfície de regras de custo (`CB1-E10`) e, no mesmo movimento, deixou **três** lacunas registradas como **STOP de decisão alheia** (`R6.3-7`): `drift`/`snapshot` sem rota, `copy` de configuração sem prévia calculada e a política de herança de escopo nunca concedido. O Gerente respondeu às três — **aprovadas como recomendadas** — e esta revisão as **registra como encerradas**, sem desenho novo.

| Pendência | Decisão aprovada | Efeito no contrato |
| --- | --- | --- |
| **`P-B1-18`** (= `F5-P02`) | **`snapshot`/`drift`: exposição HTTP adiada para o B2** | §6.4 ganha cabeçalho próprio e fixa o **adiamento**; o serviço `QuoteItemCostSnapshotService::drift` **permanece** e segue provado por `T-SN-04`. Nenhuma rota nasce agora |
| **`P-B1-19`** (= `F5-P03`) | **`copy` × `preview` independentes** | §5.2 (`CB1-E08`) declara que o `copy` **não** devolve prévia de custo; §5.4 fixa o `preview` como operação **independente**. Nenhum campo, `code` ou rota muda |
| **`P-B1-20`** (= `R06-P03`) | **herança de permissões preservada integralmente** | §8.5 ganha a linha explícita: escopo **nunca concedido** continua **herdando** do módulo-pai; qualquer mudança futura exige **decisão contratual específica** (§15.4 STOP 17). Nenhuma migration, permissão ou seeder |

Com isso, o registro único de §18 volta a **quatorze pendências vivas** (`P-B1-01`…`P-B1-14`), com `P-B1-15`…`P-B1-20` mantidas **apenas** para rastreabilidade histórica. Os **bloqueios** continuam **cinco** (`P-B1-01`, `P-B1-07`, `P-B1-09`, `P-B1-11`, `P-B1-12`) — nenhuma das três era bloqueio de fase — e **não resta STOP de decisão** no grupo C da `CORR-01`.

---

## 2. Arquivo revisado

| Item | Valor |
| --- | --- |
| Arquivo | `docs/reports/GRAF-COM-B1-ARQ-02.md` |
| Revisão anterior | **R6.3** (11-nov-2026, fechamento do contrato da superfície de regras de custo) |
| Revisão entregue | **R6.4** (11-nov-2026, registro das três decisões) |
| Linhas antes desta revisão | **3.092** |
| Linhas depois | **3.156** |
| `HEAD` do arquivo | **2.963** linhas — o arquivo **já estava alterado** no working tree (trabalho não commitado anterior), logo o diff acumulado contra `HEAD` **não** é atribuível só a esta revisão |
| Estado declarado no cabeçalho | **AGUARDANDO HOMOLOGAÇÃO DO GERENTE (R6.4)** — `D-B1-01`…`D-B1-09` aprovadas; `D-B1-10`, `D-B1-11` e `D-B1-12` seguem pendentes (§15.2) e **não** bloqueiam F1–F4 (§10.3) |

**[FATO]** A revisão é **de ratificação**, não de desenho: cada uma das três decisões já tinha resposta escrita pelo Gerente e cada uma já tinha **prova** no que está entregue (`T-SN-01`…`T-SN-05` para `drift`, `T-PV-01`…`T-PV-06` para `preview`, `F3-SC-R06`/`F3-SC-R07` para a herança com revogação explícita). O que faltava era o contrato **dizer** isso em vez de listar as três como STOP.

---

## 3. As três decisões registradas

### 3.1 `P-B1-18` — `snapshot`/`drift`: exposição HTTP adiada para o B2

| Aspecto | Registro no contrato |
| --- | --- |
| Onde está | §6.4 (cabeçalho próprio), §17.8 `R6.4-1`, §13.5 (nota serviço × rota), §10.3 e §19 (gate da F5), §18 |
| O que **muda** | a **exposição HTTP** de `snapshot` e `drift` fica **adiada para o B2**: nenhum endpoint de snapshot ou de `drift` é criado na B1 e a superfície de §5.2 continua exatamente `CB1-E01`…`CB1-E11`; o contrato HTTP (rota, payload, permissão, envelope) será definido no **B2**, quando houver consumidor |
| O que **não** muda | os serviços: `QuoteItemCostSnapshotService` e o cálculo de `composition_hash`/`cost_hash` (§6.3.1) **continuam como estão**; o `drift` **de serviço** segue entregue e provado por unidade em `T-SN-01`…`T-SN-05` (a `T-SN-04` é explicitamente teste de **serviço**, não de rota) |
| Por que adiamento, e não remoção | remover apagaria código testado que a F5 usa; inventar rota sem consumidor criaria contrato HTTP sem prova de uso. O **bloco de proposta** de §6.4 permanece como **referência para o B2** — e a escolha entre **rota própria** e **bloco dentro de `preview`** continua **aberta ao B2**, não decidida aqui |

### 3.2 `P-B1-19` — `copy` e `preview` independentes

| Aspecto | Registro no contrato |
| --- | --- |
| Onde está | §5.2 (`CB1-E08`), §5.4 (`POST /configurations/{id}/preview`), §17.8 `R6.4-2`, §18, §19 |
| O que **muda** | `CB1-E08` declara que o `copy` **copia e revalida** a configuração por conta própria e **não devolve prévia de custo**; §5.4 fixa o `preview` como operação **independente**, disparada quando (e se) o cliente pedir |
| O que **não** muda | nenhum campo, `code`, envelope, permissão ou regra de arredondamento; a resposta do `preview` (§5.4) continua **integralmente preservada** (envelope L3 + bloco de contexto L2) |
| Por que separados | têm **autorização diferente** (o `copy` exige `commercial.configurations,create`; o `preview` é cálculo) e **efeito diferente** — o `copy` **grava** uma configuração nova, o `preview` **não grava nada**. Acoplar faria uma falha de cálculo (`422`, pendência de ficha) bloquear uma **cópia estrutural** válida por si, e obrigaria quem copia a pagar por um cálculo que não pediu |

### 3.3 `P-B1-20` — herança de permissões preservada

| Aspecto | Registro no contrato |
| --- | --- |
| Onde está | §8.5 (linha “Herança de permissões”), §17.8 `R6.4-3`, §15.4 (STOP 17), §18 |
| O que **muda** | o contrato passa a **dizer explicitamente** que escopo **nunca concedido** continua **herdando** do módulo-pai, com a ordem de resolução declarada: `super_admin` → concessão viva → **revogação explícita** → herança (comportamento real do produto, corrigido e provado em `F3-SC-R06`/`F3-SC-R07`) |
| O que **não** muda | **nenhuma** regra de autorização, migration, seeder ou provisionamento; `R06-P03` deixa de ser pendência aberta e passa a ser **política declarada** |
| Por que trava | a herança decide **quem acessa o quê** em toda a matriz de perfis; mudá-la em silêncio — numa fase de comercial, por conveniência de teste — seria alteração de segurança disfarçada de refatoração. Por isso a mudança futura exige **decisão contratual específica**, e agora tem guarda própria (STOP 17, §15.4) |

## 4. Mapa das seções alteradas

| # | Local | O que foi alterado |
| --- | --- | --- |
| 1 | Cabeçalho — `SPEC de origem` | a cadeia de revisões passa a citar **R6.4** / `GRAF-COM-B1-ARQ-DEC-01` |
| 2 | Cabeçalho — `Revisão vigente` | **R6.3 → R6.4**, com as três decisões nomeadas |
| 3 | Cabeçalho — `Estado` | **AGUARDANDO HOMOLOGAÇÃO (R6.4)**; `D-B1-10`…`D-B1-12` seguem pendentes |
| 4 | §0.6 — histórico de revisões | nova linha **R6.4**; a linha da R6.3 é fechada |
| 5 | §0.6 — parágrafo de preservação | `[R6.4] O que a R6.4 preserva da R6.3, sem reabrir` |
| 6 | §5.2 — `CB1-E08` | “**não** executa `preview` e **não** devolve prévia de custo (`P-B1-19`, §5.4)” |
| 7 | §5.4 | `[DECISÃO — P-B1-19]`: `preview` **independente**, sem mudar campo, `code` ou envelope |
| 8 | §6.4 | **cabeçalho próprio** (a referência existia sem título) + `[DECISÃO — P-B1-18]` + `[FATO]` de que o bloco é **referência do B2**, não obrigação da B1 |
| 9 | §8.5 | linha **“Herança de permissões”** (`P-B1-20`) |
| 10 | §10.3 — tabela de fases | linha **F5**: `preview` + `snapshot` + hashes + `drift` **sem rota** |
| 11 | §13.5 | nota **serviço × rota** para `T-SN-04` — a prova não depende de endpoint |
| 12 | §15.3 | parágrafo de consolidação ganha `[R6.4]` (dezessete → **quatorze** vivas) |
| 13 | §15.4 | **STOP 17** novo — não reverter as três decisões sem decisão contratual nova |
| 14 | §15.5 | **duas** linhas `[R6.4]` (estado documental; regras fora das três) + linha “Arquivo entregue” atualizada para **R6.4** |
| 15 | §15.6 | nota `[R6.4]` no item 4 (F5 entrega `drift` **de serviço**; HTTP no B2; `copy` sem prévia) |
| 16 | §17.8 (**nova**) | registro `R6.4-1`…`R6.4-3` em 5 colunas (ID · decisão · o que muda · o que não muda · onde) + dois `[FATO]` (adiamento ≠ remoção; por que a herança fica como está) |
| 17 | §18 | `P-B1-18`/`P-B1-19`/`P-B1-20` → **ENCERRADA na R6.4** + nota `[R6.4]` de recontagem |
| 18 | §19 | gate da F5 reescrito (`drift` sem rota; `copy` sem prévia) |
| 19 | §20.1 | critério **37** emendado com `[R6.4]` + critérios **40–42** (referência do 41 corrigida para §20.5) |
| 20 | §20.5 (**nova**) | aceite documental **medido** da R6.4 — 8 verificações com comando e resultado |
| 21 | §21 | `[FATO — R6.4]`: a revisão é documental e diz **o que** altera |
| 22 | Anexo A — itens 17 e 20 | rastreabilidade das inconsistências e dos critérios de aceite passa a incluir a R6.4 |
| 23 | Anexo B.1 | cabeçalho com `[R6.4]` + **4** linhas novas, agrupando as seções acima |

**[INFERÊNCIA] O mapa não é cosmético.** Cada linha existe porque a decisão **precisava aparecer onde alguém a procuraria**: quem lê o gate de fase veria a F5 prometer `drift` por HTTP (§10.3/§19); quem lê o contrato de `copy` veria o `copy` sugerindo prévia (§5.2); quem lê segurança assumiria a herança “como sempre foi” (§8.5). Deixar a decisão apenas no §17.8 produziria contrato **internamente contraditório** — exatamente o defeito que a R6.3 registrou em `C-1`/`C-2`/`C-3`.

### 4.1 Duas adições que as decisões **exigiram** (declaradas)

| Adição | Por que é necessária | O que **não** acrescenta |
| --- | --- | --- |
| **STOP 17** (§15.4) | as três decisões dizem, em palavras diferentes, “mudança futura exige decisão contratual específica”. Sem uma condição de STOP, esse “exige” não tem mecanismo no documento — e as revisões anteriores (R6.1) sempre que o Gerente criou regra nova acrescentaram o STOP correspondente | nenhuma obrigação **nova** de engenharia: o texto é a **codificação** das três decisões; não cria rota, prazo ou artefato |
| **§20.5** (aceite medido) | o documento tem, para cada revisão anterior, um bloco “o que foi medido, não afirmado” (§20.3 para a R6.2, §20.4 para a R6.3). Uma revisão que fecha pendências de segurança e de superfície HTTP sem bloco de medição seria a **única** da série sem prova | nenhuma afirmação nova sobre o produto: as 8 verificações são **contagens e estados do próprio documento** |

---


## 5. O que **não** foi alterado

A revisão é de **fechamento**, e o risco real de uma revisão assim não é errar a decisão — é **arrastar junto** uma regra. Por isso a verificação é por **âncoras independentes**, não por inspeção visual.

| Âncora | Valor na R6.3 | Valor medido nesta revisão | Situação |
| --- | --- | --- | --- |
| Linhas `T-RL` da matriz de §13.4 | **25** | **25** | idêntico |
| Linhas `T-DD` da guarda `DD-01` | **6** | **6** | idêntico |
| Soma da matriz de §13.10 | **84** (8 F3 + 29 F4 + 6 guarda + 10 F1 + 11 F5 + 9 F6 + 6 isolamento + 5 regressão) | **84** | idêntico |
| Menções a `configuration.rule_code_duplicated` | **14** (fora a linha de medição de §20.5) | **14** | idêntico — o `code` da R6.3 não foi renomeado, removido nem renumerado |
| Pendências vivas em §18 | **17** | **14** (`P-B1-01`…`P-B1-14`) | muda **só** pelas três decisões |
| Bloqueios de fase | **5** | **5** (`P-B1-01`, `P-B1-07`, `P-B1-09`, `P-B1-11`, `P-B1-12`) | idêntico |
| Regras de §5.6, §6.3, §8.2, §11.1, §13.4, §13.10 | — | **intocadas** (as âncoras acima são as que provariam o contrário) | idêntico |
| Decisões `D-0`…`D-9` | dez, aprovadas | dez, preservadas — inclusive `D-3` (`PUT` integral), `D-5`/`D-6` (alvo × referência) e `D-8` (`is_active` fora da whitelist) | preservadas |
| `D-B1-10`, `D-B1-11`, `D-B1-12` | pendentes | **pendentes** — a R6.4 não decide nenhuma delas, e o efeito `add_stage` continua **desabilitado** | inalterado |
| Códigos de erro do catálogo | **19** em L2 | **19** — nenhum `code` novo | inalterado |

**[FATO] Nada executável foi tocado.** Nenhum arquivo de `backend/` (app, tests, migrations, seeders) ou de `frontend/` foi aberto para edição nesta revisão; nenhuma suíte, `tsc` ou `next build` foi executado — **não havia o que regredir**. As entradas de `git status` em `backend` (**12**) e `frontend/` (**18**) são **herdadas** (mtimes de 11-nov 08:20–08:43 e de 26–27-out), anteriores a esta revisão.

> **Nota de rastreabilidade.** O contrato **já estava alterado** no working tree quando esta revisão começou (3.092 linhas contra **2.963** em `HEAD`). Logo o diff acumulado (`227(+) / 34(−)`, 46 hunks) **inclui** trabalho não commitado anterior; o delta **desta** revisão é a diferença de linhas do arquivo: **3.092 → 3.156**. Essa separação é declarada aqui porque `git diff` isolado não a prova.

---

## 6. Validação executada

| # | Comando | Resultado |
| --- | --- | --- |
| 1 | `grep -n 'ENCERRADA na R6.4'` | **4** linhas — **3** são o registro (`P-B1-18` 2902, `P-B1-19` 2903, `P-B1-20` 2904) e a quarta é a **própria** verificação 1 de §20.5 (3023) |
| 2 | `sed -n '2902,2904p' \| grep -c 'STOP'` | **0** (`grep` sai com `1`) — nenhuma das três linhas carrega mais `STOP` |
| 3 | `grep -c '^\| T-RL-'` / `grep -c '^\| T-DD-'` | **25** / **6** — matriz de testes sem alteração |
| 4 | `grep -c 'configuration.rule_code_duplicated'` | **15** — **14** no corpo do contrato (catálogo, propagação e anexo) e **1** na verificação 3 de §20.5; nenhuma menção nova fora disso, logo o `code` da R6.3 está intacto |
| 5 | `awk 'NR>=2866 && NR<=2868'` (§17.8) e `grep -n 'R6.4-'` | **3** linhas de registro (`R6.4-1`, `R6.4-2`, `R6.4-3`), todas com **5** colunas — o registro de §17.8 tem exatamente as três decisões |
| 6 | contagem de `\|` por linha nas regiões novas | §17.8 = **3** linhas × **5** colunas; §15.4 = **17** condições; §15.5 = **11** linhas de conteúdo; §20.5 = **8** verificações; Anexo B.1 = **2** colunas em **todas** as linhas |
| 7 | `git diff --check -- docs/reports/GRAF-COM-B1-ARQ-02.md` | **exit 0**, sem saída — nenhum espaço em branco em fim de linha, nenhum marcador de conflito |
| 8 | `git status --porcelain docs/reports` | **1** `M`: `docs/reports/GRAF-COM-B1-ARQ-02.md` (o relatório desta revisão entra como `??`) |
| 9 | `git status --porcelain` (total) / recortes | **199** entradas — **198 herdadas** + este relatório; `backend` **12**, `frontend/` **18** |
| 10 | `git rev-parse --short HEAD` | **`20e2c6b`** (11-nov 07:50) — anterior à revisão; nada commitado |
| 11 | `wc -l` / `wc -c` do contrato | **3.156** linhas / **390.293** bytes (antes: **3.092** linhas) |

**Defeito encontrado e corrigido na própria verificação.** A primeira gravação dos critérios **40–42** em §20.1 inseriu uma **linha em branco** antes da linha 40, o que **quebrava a tabela** de aceite: a partir dali as três linhas ficariam sem cabeçalho e sem delimitador, renderizando como texto com barras. Corrigido **antes** do fechamento (a tabela de §20.1 passa a ser contínua de **1** a **42**), e o caso ficou registrado na verificação **6**.

---


## 7. Contenção

| Item | Estado |
| --- | --- |
| Arquivos de contrato alterados | **1**: `docs/reports/GRAF-COM-B1-ARQ-02.md` (R6.3 → R6.4) |
| Arquivos criados | **1**: `docs/reports/GRAF-COM-B1-ARQ-DEC-01-relatorio.md` (este relatório) |
| Código de produto (`backend/app`) | **zero** alterações |
| Testes (`backend/tests`) | **zero** alterações — nenhum teste novo, nenhum ajustado |
| Migrations / seeders / permissões | **nenhuma** / **nenhum** / **nenhuma** |
| `Routes/api.php` | **intocado** — nenhuma rota nasce da R6.4 |
| Dependências (`composer.json`/`composer.lock`/`package.json`/`package-lock.json`) | **zero** alterações |
| `frontend/` | **intocado** — 18 entradas **herdadas** (mtimes de 26–27-out) |
| Suíte / `tsc` / `next build` | **nenhum** — nada executável mudou |
| Banco de dados | **não consultado** e **não alterado** |
| Commit / push / deploy | **nenhum** — `HEAD` segue `20e2c6b` |

**Estado do versionamento.** `git status --porcelain` tem **199** entradas: **198 herdadas** (12 em `backend`, 18 em `frontend/`, o restante em `docs/reports` e artefatos de fases anteriores) e **este relatório**. Em `docs/reports`, o único `M` é o contrato; todos os demais são `??` de fases anteriores. **Nenhuma** das 198 entradas herdadas foi tocada — o que a revisão alterou está listado inteiro no §4.

---

## 8. Não escopo declarado

| Item | Por que ficou de fora |
| --- | --- |
| **Implementar** `snapshot`/`drift` por HTTP | `P-B1-18` decidiu **adiar** ao **B2**; criar a rota agora contrariaria a decisão aprovada |
| Escolher entre **rota própria** e **bloco em `preview`** para `drift` | a decisão adia a escolha ao **B2**; §6.4 mantém a proposta apenas como **referência** |
| Fazer o `copy` devolver **prévia de custo** | `P-B1-19` decidiu que `copy` e `preview` são **independentes** |
| Mudar a **herança de permissões** (inclusive para escopo nunca concedido) | `P-B1-20` decidiu **preservar**; mudança futura exige decisão contratual nova (STOP 17) |
| **F5** (preview + snapshot + persistência dos hashes) | fase seguinte; continua dependente de **`D-B1-10`** e de autorização específica |
| **F6** (precificação) e **F7** (Super Agente) | fases seguintes; dependem de `D-B1-12` + política comercial e de `P-B1-07`, respectivamente |
| **B2** (tela do gestor) | próxima fase: é lá que `drift`/`snapshot` ganham consumidor e contrato HTTP |
| Efeito **`add_stage`** | continua **desabilitado** (`D-B1-11`); a revisão não o habilita |
| Qualquer alteração de **código**, teste, migration, seeder, permissão, rota ou `frontend/` | a SPEC é **documental**; nada disso é necessário para registrar decisão já aprovada |

---


## 9. Pendências e próximo passo

| ID | Pendência | Efeito |
| --- | --- | --- |
| **DEC-01-P01** | **Homologação do Gerente** desta R6.4 (§20.1 critérios 40–42) | sem ela a revisão não está aceita; não bloqueia fase alguma por si |
| **DEC-01-P02** | O contrato **já estava alterado** no working tree antes desta revisão (3.092 linhas × 2.963 em `HEAD`): separar, no commit, o que é R6.4 do que é herdado (R5/R6/R6.1/R6.2/R6.3) | rastreabilidade do commit |
| **DEC-01-P03** | `drift`/`snapshot` por HTTP ficam para o **B2** — o B2 precisa **decidir** rota própria × bloco em `preview` antes de implementar | bloqueia a exposição HTTP, **não** a B1 |
| **DEC-01-P04** | A herança de permissões está **travada por contrato e por teste** (`F3-SC-R06`/`F3-SC-R07`); qualquer mudança de política exige decisão específica | trava de segurança |
| **DEC-01-P05** | `D-B1-10` (F5), `D-B1-11` (`add_stage`) e `D-B1-12` (F6) seguem **pendentes** — a R6.4 não as toca | bloqueia F5/F6 e o efeito `add_stage` |
| **DEC-01-P06** | Nenhuma rodada de navegador nesta revisão: não há tela nem rota nova; a primeira rodada de `drift` será a do **B2** | homologação visual futura |

**Próximo passo.** (1) Gerente homologa a **R6.4**. (2) Com a homologação, o grupo C da `CORR-01` deixa de ter STOP de decisão: `drift` por HTTP e prévia no `copy` passam a ser **escopo do B2**, não dívida aberta. (3) A **F5** continua condicionada a `D-B1-10` e a autorização específica — a R6.4 **não** a libera. (4) O **B2** nasce com duas decisões a tomar (rota × bloco para `drift`) e uma política a **não** mexer (herança de permissões).

---

## 10. Declarações

1. **Somente** `docs/reports/GRAF-COM-B1-ARQ-02.md` (contrato, R6.3 → R6.4) foi alterado, e este relatório foi criado. Nenhum outro arquivo foi tocado.
2. **Nenhuma** linha de código de produto, teste, migration, seeder, permissão, rota, presenter, request, model, serviço ou `frontend/` foi criada, alterada ou removida.
3. **Nenhum** `code` de erro nasce da R6.4: o catálogo de L2 continua com **19** códigos. Nenhuma rota, campo ou envelope muda.
4. **Nenhuma** decisão `D-0`…`D-9` foi reaberta ou reinterpretada, e as três decisões `D-B1-10`…`D-B1-12` continuam **pendentes**.
5. **Nenhuma** alteração na matriz de testes: `T-RL` **25**, `T-DD` **6**, §13.10 = **84** linhas. As provas das três decisões (`T-SN-01`…`T-SN-05`, `T-PV-01`…`T-PV-06`, `F3-SC-R06`/`F3-SC-R07`) já existiam e **não** foram reexecutadas — nada executável mudou.
6. As **duas** adições além do estritamente textual — **STOP 17** (§15.4) e **§20.5** (aceite medido) — estão declaradas no §4.1: a primeira **codifica** a cláusula de imutabilidade contida nas três decisões; a segunda apenas **mede** o próprio documento.
7. O registro único de §18 passa a **quatorze** pendências vivas (`P-B1-01`…`P-B1-14`) com **cinco** bloqueios inalterados; `P-B1-15`…`P-B1-20` permanecem **apenas** para rastreabilidade histórica.
8. **Nenhuma** suíte, `tsc` ou build foi executado — não havia nada executável a validar; a validação foi documental e está inteira no §6.
9. **Nenhum** commit, push ou deploy: `HEAD` continua **`20e2c6b`**, anterior a esta revisão.
10. **F6** não foi iniciado; o efeito **`add_stage`** continua **desabilitado**; a revisão aguarda **homologação** do Gerente.

---

**Resumo em uma frase.** A R6.4 não decide nada novo: ela **fecha** as três lacunas que a R6.3 devolveu ao Gerente — `drift`/`snapshot` ficam para o B2, `copy` e `preview` seguem independentes e a herança de permissões fica como está —, com registro em §17.8, critérios 40–42, aceite medido em §20.5 e guarda em §15.4, sem tocar em uma linha de código.

