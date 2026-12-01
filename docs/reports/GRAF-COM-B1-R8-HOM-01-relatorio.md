# GRAF-COM-B1-R8-HOM-01 — Homologação técnica da revisão **R8** do contrato `GRAF-COM-B1-ARQ-02`

| Campo | Conteúdo |
| --- | --- |
| Objeto homologado | `docs/reports/GRAF-COM-B1-ARQ-02.md` — revisão **R8** (**3.567** linhas) |
| Norma de confronto | `docs/reports/GRAF-COM-B1-C-UI-01-errata.md` — revisão **R1** (**572** linhas; a R0 tinha 568) |
| Decisão de origem | **H-1**, aprovada pelo Gerente em **17-nov-2026** |
| Relatório da fase aplicadora | `docs/reports/GRAF-COM-B1-C-UI-01-FIX-R8-relatorio.md` |
| Evidência da fase aplicadora | `docs/reports/evidence/GRAF-COM-B1-C-UI-01-R8/validacao-documental.md` |
| Data | **17-nov-2026** |
| Revisão deste relatório | **R0** — primeira emissão |
| Natureza da tarefa | **somente leitura** (nenhum contrato, errata, código, teste, migration, configuração ou dependência alterado; nenhum commit) |
| Veredito | **STOP** — a **aplicação documental** da `H-1` está tecnicamente consistente, mas a **liberação do frontend** fica bloqueada por **1 divergência material** (`D-HOM-01`) e **1 divergência documental de correção obrigatória** (`D-HOM-02`); registra-se ainda **1 resíduo não bloqueante** (`D-HOM-03`) |

---

## §0 Escopo, fontes e método

### §0.1 Fontes obrigatórias (apenas estas quatro)

| # | Fonte | Papel nesta homologação |
| --- | --- | --- |
| F1 | `docs/reports/GRAF-COM-B1-ARQ-02.md` (R8) | contrato sob homologação |
| F2 | `docs/reports/GRAF-COM-B1-C-UI-01-errata.md` (R1) | norma que a R8 aplica, inclusive precedência (§1) |
| F3 | `docs/reports/GRAF-COM-B1-C-UI-01-FIX-R8-relatorio.md` | o que a fase declara ter feito |
| F4 | `docs/reports/evidence/GRAF-COM-B1-C-UI-01-R8/validacao-documental.md` | evidência que a fase apresenta (V1…V7) |

Nenhuma outra fonte foi consultada para firmar veredito. A ordem obrigatória de análise foi cumprida com **uma** consulta a `codegraph_explore` (“`GRAF-COM-B1-ARQ-02` contrato comercial item configuration P-B1-14”), que retornou **83 símbolos em 5 arquivos PHP** — `QuoteItemConfiguration`, `QuoteItemConfigurationChoice`, `QuoteItemConfigurationPresenter`, os dois `Request`s e `ItemConfigurationException` — e **nenhum documento**: o índice não cobre Markdown. Confirmado isso, a homologação seguiu por leitura dirigida das quatro fontes e por medição em comando próprio, sem consulta a código de produto, banco, rota, teste ou ambiente — o objeto é **documental**. Registro a contingência de forma explícita, conforme a regra de uso obrigatório do CodeGraph.

### §0.2 Método

1. **Contagem e índice**: `wc -l` nas quatro fontes; `grep -n` dos identificadores citados (`A-1`…`A-9`, `R8-1`…`R8-5`, `R-1`…`R-6`, `T-HM-01/03`, `P-B1-14`, `critério 21`, `H-1`, `D-1`…`D-6`).
2. **Leitura dirigida por faixa** (`read_files` com `start_line`/`end_line`) das seções normativas, sem leitura integral cega.
3. **Reprodução independente da evidência**: cada verificação V1…V7 foi **reexecutada** por comando próprio — não aceita por declaração.
4. **Diferencial contra a linha de base**: `diff -u` entre o arquivo atual e a cópia íntegra da revisão anterior preservada em `/tmp/r8-baseline/` (criada às 09:48 de 17-nov-2026, antes da edição), com contagem de hunks, de linhas `+`/`-` e extração **por cabeçalho** (não por número de linha) para as seções históricas.
5. **Contenção**: verificação de `mtime` em `backend/` e `frontend/` posterior ao início da fase aplicadora, e estado do Git.

### §0.3 Limites declarados

- A linha de base está em `/tmp/r8-baseline/` — **não versionada**. Reproduzível apenas enquanto a pasta existir nesta máquina; o contrato anterior não é recuperável por `git` porque a R8 foi aplicada sobre uma árvore já modificada e não commitada. Registro como limite de auditabilidade (não como divergência do contrato).
- Não foi medido consumo de tokens/custo: o ambiente desta sessão não expõe medidor (ver §8).
- Nenhum `T-HM` foi executado e nenhuma homologação de produto é emitida aqui; o objeto é **documental**.

---

## §1 Veredito

**STOP.** A revisão **R8** está **corretamente identificada**, **aplicou as nove âncoras** e **preservou** o histórico, as permissões, as rotas, os contratos `CB1-*` e as contagens. A substância da decisão `H-1` está fielmente transposta. **Duas divergências**, porém, impedem o aceite:

| ID | Divergência | Natureza | Efeito |
| --- | --- | --- | --- |
| `D-HOM-01` | `P-B1-14` (§18, linha 3222) manda entregar a tela **consumindo `CB1-E01`…`CB1-E08`**, sem a condição de que `E07`/`E08` dependem de UX própria | **material** | autoriza, como norma, a interface de prévia e cópia que a `H-1` expressamente **não** autoriza e que a errata põe **fora do incremento** |
| `D-HOM-02` | §5.2.2 (linha 1345) cita `D-2`…`D-6` com **numeração trocada** em relação a `D-UX-02` da errata (§3.3) | **documental** | proibições preservadas na substância, **rastreabilidade quebrada** |

| Verificação | Resultado |
| --- | --- |
| **H-01** Identificação e integridade da R8 | **OK** |
| **H-02** Coerência entre §5.2.1 / §5.2.2 / `P-B1-14` / `T-HM-01`/`T-HM-03` / critério 21 / `R8-1`…`R8-5` | **NOK** — `D-HOM-01` + `D-HOM-02` |
| **H-03** Limites preservados (menu, aba, lista/contador, módulo, permissão, segunda porta) | **OK** |
| **H-04** `D-UX-02` em vigor (rascunho sem orçamento; retomada; sem descarte; sem vínculo; sem expiração; descarte não revoga `H-1`) | **OK na substância** — ressalva de numeração (`D-HOM-02`) |
| **H-05** Preservação do que não podia mudar (R5–R7, `CB1-*`, permissões, gates, contagens) | **OK** — reproduzido por `diff` independente |
| **H-06** Evidência da fase (V1…V7) reproduzível | **OK** — 7/7 reproduzidas; **escopo incompleto** em V3 (não cobre a fronteira `E07`/`E08`) |

O que o **STOP** significa na prática: **nada de implementação de frontend citando `P-B1-14` como está escrito**. A correção é **textual e pontual** (duas linhas), mas é **ato do dono do contrato** — não desta homologação e não da Engenharia de produto.

---

## §2 Método, reprodutibilidade e limites

### §2.1 O que foi medido, e com quê

| # | Medição | Comando (forma exata) | Uso |
| --- | --- | --- | --- |
| M1 | tamanho das fontes | `wc -l` nas quatro fontes | 3.567 / 572 / 210 / 75 |
| M2 | identificação da revisão | `grep -n` de `Revisão vigente`, `R8`, `A-n`, `R8-n` | H-01 |
| M3 | âncoras e decisões | `grep -n '^| \*\*`A-[1-9]`\*\*'` e `grep -n 'DECISÃO] `R8-[1-5]`'` | H-01, H-02 |
| M4 | confronto normativo | `read_files` por faixa em §5.2.1, §5.2.2, §13.8, §18, §20.1, §17.10 e errata §3.1–§3.5, §4.2–§4.4, §5.5, §6.1, §6.2, §7.2, §8.1–§8.3, §10.5 | H-02…H-05, §5 |
| M5 | diferencial contra a revisão anterior | `diff -u /tmp/r8-baseline/<arquivo> docs/reports/<arquivo>` + `grep -c '^@@'` + `grep -c '^+'`/`'^-'` | H-05, H-06 (V5/V6) |
| M6 | preservação das seções históricas | extração **por cabeçalho** (`awk '/^### 17\.3 /{f=1} /^## 18\. /{f=0} f'`) + `diff` + `grep -vc '^$'` | H-05 (V5 refinada) |
| M7 | contenção | `find backend frontend -newermt '2026-11-17 09:48'` | H-05 |
| M8 | estado do repositório | `git rev-parse --short HEAD`, `git status --porcelain`, `git diff --stat` | §7 |

### §2.2 Correções dos próprios erros (registradas, não escondidas)

A primeira tentativa de conferir §17.3…§17.9 comparou **o mesmo intervalo de linhas** (3027–3173) nos dois arquivos e devolveu “DIFERENTE”. O resultado era **falso negativo**: a R8 desloca o conteúdo em +16 linhas antes de §17.3, de modo que a comparação por número de linha alinha seções diferentes. A verificação foi **refeita por cabeçalho** (M6) e o resultado correto está em §3.5. Registro o episódio porque o método errado teria produzido exatamente o veredito oposto.

**Segunda correção, já na redação deste relatório.** A primeira versão de §3.2 afirmava que a expressão `CB1-E01`…`CB1-E06` aparecia **“0 vez no contrato”**. A medição literal (`grep -c 'CB1-E01`…`CB1-E06'`) devolveu **1** — em `ARQ-02:1320`, dentro de um `[FATO]` descritivo sobre a `UX-01`, **não** em superfície normativa. A frase foi reescrita para o número exato (**1 ocorrência, descritiva; 0 em norma**) e o veredito **não mudou**. Registro porque um relatório que mede números não pode publicar contagem aproximada sem corrigi-la — e porque o erro sobreviveu até a etapa de conferência final das citações.

### §2.3 Limites

- A linha de base (`/tmp/r8-baseline/`, criada às 09:48 de 17-nov-2026) **não é versionada** e não é recuperável por `git`: o `ARQ-02` está `M` contra `HEAD` desde revisões anteriores, e as 698 inserções/94 remoções do `git diff --stat` **não** são a R8 — a R8 é apenas `+76/−19` desse total (§7.2). Auditoria futura do delta da R8 depende de preservar esse baseline fora de `/tmp`.
- Não houve execução de suíte, `tsc`, `next build`, banco, rota ou navegador: o objeto é documental e nada executável foi tocado (§3.5, M7 = **0**).
- A evidência F4 mede **documento**, não produto: nenhum `T-HM` muda de estado por este relatório.

---

## §3 Resultado das verificações H-01…H-06

### §3.1 H-01 — Identificação e integridade da R8 — **OK**

| Evidência | Local | Constatação |
| --- | --- | --- |
| Revisão vigente declarada | `ARQ-02:13` | “**R8** — **aplicação** da errata contratual **`C-UI-01`** … **exclusivamente documental**”, com sete consequências numeradas (1)…(7) |
| Origem da revisão | `ARQ-02:4` | SPEC `GRAF-COM-B1-C-UI-01-FIX-R8`, com as **nove** âncoras `A-1`…`A-9` e o registro em §17.10 |
| Linha de histórico | `ARQ-02:136` | revisão **R8** datada **17-nov-2026**, itens (a)…(h), status **Vigente** |
| Cadeia de substituição | `ARQ-02:124-136` | 12 linhas: `R0→R1`, `R1→R2`, `R2→R3`, `R3→R4`, `R4→R5`, `R5→R6`, `R6→R6.1`, `R6.1→R6.2`, `R6.2→R6.3`, `R6.3→R6.4`, `R6.4→R7`, `R7→R8` — nenhuma lacuna, nenhuma revisão apagada |
| Âncoras aplicadas | `ARQ-02:3180-3188` | **9** linhas, uma por âncora `A-1`…`A-9` (contagem por `grep` = **9**) |
| Desambiguação de identificadores | `ARQ-02:3190` | nota que distingue as âncoras `A-1`…`A-9` do “achado `A-1`” da R6.2 e preserva `I-25` como histórico literal |
| Decisões da revisão | `ARQ-02:3192-3200` | `R8-1` (ação, não destino), `R8-2` (seis condições), `R8-3` (descarte × revogação), `R8-4` (gates), `R8-5` (o que a R8 não faz) — **5** |
| Critérios de aceite | `ARQ-02:3336-3341` | critérios **51**…**56** — **6** linhas |
| Índice do Anexo B.1 | `ARQ-02:3566` | §17.10 registrada como `[R8]` |
| Coerência de tamanho | `wc -l` | **3.567** linhas; §17.10 acrescenta **26** linhas brutas (**19** com conteúdo), compatível com `+76/−19` |

**Conclusão:** a R8 está **identificada sem ambiguidade**, datada de forma consistente (cabeçalho, histórico e errata), e a cadeia de revisões está **intacta**. Não há identificador duplicado nem âncora órfã.

### §3.2 H-02 — Coerência entre §5.2.1 / §5.2.2 / `P-B1-14` / `T-HM-01` / `T-HM-03` / critério 21 / `R8-1`…`R8-5` — **NOK**

Sete frentes foram confrontadas, uma por uma:

| # | Frente | O que foi conferido | Resultado |
| --- | --- | --- | --- |
| 1 | Entrada **única** “Configurar” no item do Catálogo | `ARQ-02:1328` (decisão) × `3222` (`P-B1-14`) × `3306` (critério 21) × `2688` (`T-HM-01`) × `3192` (`R8-1`) | **consistente** — as cinco superfícies dizem “uma única ação/entrada contextual” |
| 2 | Destino definitivo = **B2** (item do orçamento) | `1326` × `3222` × `3306` × `3192` | **consistente** — nenhuma promove a tela a destino |
| 3 | As **seis** condições `R-1`…`R-6` | tabela `1332-1337` × `R8-2` `3194` × critério 21 `3306` | **consistente** — mesmos seis conteúdos (sem menu / sem aba / sem lista-contador / sem módulo / sem permissão nova / destino preservado) |
| 4 | Estado de `P-B1-14` | `1341` (“permanece **aberta**”) × `3222` (“**ABERTA** (limite de escopo, não bloqueio)”) × `3306` (“aberta como limite de escopo”) × `3200` (“continua **uma** linha, agora aberta”) | **consistente** |
| 5 | Gates `T-HM` | `2688` (`T-HM-01` nomeia a ação) × `2690` (`T-HM-03` sem selo de revisão) × `2694` (ambos **abertos**) × `3198` (`R8-4`) | **consistente** |
| 6 | `D-UX-02` (rascunho sem orçamento) | `1345` × errata `§3.3:136-141` | **divergente na numeração** → `D-HOM-02` (§4.2) |
| 7 | **Fronteira de endpoints do frontend** | `3222` (“consumindo `CB1-E01`…`CB1-E08`”) × errata `§4.3:228`, `§4.2:212`, `§6.1:351` (“`CB1-E01`…`CB1-E06`”; `E07`/`E08` só depois de UX própria) | **DIVERGENTE** → `D-HOM-01` (§4.1) |

**Onde exatamente está a incoerência da frente 7.** A R8 **não** contém a fronteira `CB1-E01`…`CB1-E06` em **nenhuma superfície normativa**: a expressão aparece **1 única vez** em todo o contrato — `ARQ-02:1320`, um `[FATO]` descritivo (“o `UX-01` navegou por `CB1-E01`…`CB1-E06` a partir do **item**”), **não uma norma** — e **0** vezes em `P-B1-14` (`3222`), no critério 21 (`3306`), em `T-HM-01` (`2688`), em `R8-2` (`3194`) ou na tabela de §5.2.2 (`1341-1346`). Em contrapartida, há **27** linhas com `CB1-E07`/`CB1-E08` (**35** menções no total), todas **descritivas** (contrato HTTP de §5.2, independência `copy` × `preview`, critério 18) e **nenhuma** restritiva. O resultado é que o único texto contratual que governa a entrega da tela — a coluna “Encaminhamento” de `P-B1-14` — autoriza **mais** do que a decisão que a R8 diz aplicar.

**O `[FATO]` da linha `1320` agrava, e não atenua:** ele registra que a própria `UX-01` — a especificação que a tela da exceção deve seguir — navegou **apenas** `CB1-E01`…`CB1-E06`. O contrato, portanto, **sabe** que o universo de UX é de seis endpoints (declara isso como fato) e ainda assim manda, na linha normativa, entregar oito.

**Agravante de método (não de conteúdo):** a evidência da fase afirma, em V3, “ausência de contradição entre §5.2.2 / `P-B1-14` / `T-HM-01` / critério 21”. As quatro medições de V3 — 6 condições, 1 ocorrência da frase de `P-B1-14`, 1 de `T-HM-01`, 1 do critério 21 — são **todas reproduzíveis** (§3.6), mas **nenhuma delas compara o conjunto de endpoints**. A verificação mediu **presença**, não **coerência**: a frente 7 não estava coberta. É lacuna de escopo, não erro de medição — e é a razão pela qual este relatório não pode simplesmente subscrever V3.

### §3.3 H-03 — Limites preservados — **OK**

| Limite | Contrato (R8) | Errata (R1) | Resultado |
| --- | --- | --- | --- |
| **Sem menu Comercial** | `R-1` (`1332`: “nenhum item de menu Comercial é publicado; os escopos permanecem com `route = NULL`”); `1343`; `1346`; `R8-2` (`3194`) | `N-1` (`359`); `§3.4` (`148`: “Item de **menu** Comercial e qualquer publicação de `route`”) | **preservado** |
| **Sem aba / seção / painel / modal / formulário no Catálogo** | `R-2` (`1333`); `1346` (“continua **proibido** criar aba, lista, contador, item de menu ou módulo”) | `N-2` (`360`); `§3.4` (`147`) | **preservado** — e a R8 é mais restritiva que a errata ao incluir `modal` e `formulário` |
| **Sem lista agregada nem contador** | `R-3` (`1334`); `§5.2.1` (`1320` e complemento `1322`: a listagem serve a deep link, painel do item e retomada — “**não** para uma tela administrativa”) | `§3.4` (`149`); `§8.3` `S-3` (`457`) | **preservado** |
| **Sem módulo / escopo / árvore independente** | `R-4` (`1335`); `1346`; `R8-5` (`3200`: não cria rota, campo, `code`, permissão, migration, seeder, dependência, teste ou arquivo de `frontend/`) | `§3.4` (`150`); `§2.4` (`90`) | **preservado** |
| **Sem permissão nova** | `R-5` (`1336`: `commercial.configurations` com `view`/`create`/`update` inalterados); `1343` | `R-5` (`127`); `§2.4` (`90`) | **preservado** — ver observação `O-HOM-01` abaixo |
| **Sem segunda porta de entrada** | `1346` (“A exceção é **uma ação nominal**, não uma porta aberta”); `3222` (“criar **qualquer** segunda porta exige **nova decisão do Gerente**”) | `§3.4` (`151`: “Ação ‘Configurar’ **fora** do item do Catálogo (orçamento, pedido, ‘Meu trabalho’, atalhos)”) | **preservado** |

**[OBSERVAÇÃO `O-HOM-01` — não é divergência]** `R-5` na tabela normativa (`1336`) cita **apenas** `commercial.configurations`, enquanto `R8-2` (`3194`) acrescenta `commercial.cost_rules` “com os mesmos verbos de `D-B1-07`”. As duas afirmações são **compatíveis** — `commercial.cost_rules` existe desde a fase **F3** e nada na R8 o altera (`ARQ-02:13` item (7): permissões preservadas; errata `§2.4:90`) —, mas a tabela normativa e a decisão `R8-2` **não são literalmente idênticas**. Registro para que a próxima errata escolha uma redação só; **não** altera veredito.

### §3.4 H-04 — `D-UX-02` em vigor — **OK na substância**, ressalva de rastreabilidade

**Substância conferida (6 pontos, todos atendidos):**

| # | Exigência da `D-UX-02` | Onde está no R8 | Onde está na errata | Veredito |
| --- | --- | --- | --- | --- |
| 1 | rascunho **sem orçamento** é autorizado e registrado | `1345` (“`D-UX-02` continua em vigor **dentro** da exceção”) + `1326` | `§3.3:132`; `§4.2:216`; `§3.3:143` (sobrevivência do rascunho como **condição aceita**) | **atendido** |
| 2 | **retomada** só pelas APIs existentes | `1344` (`?catalog_item_id={id}&status=draft`) + `1345` | `D-2` (`137`: `E03` + `E05`, “**nada** de endpoint novo”) | **atendido** |
| 3 | **sem descarte** na interface | `1345` (“**não** oferece descarte”) + `3196` (`R8-3`: “**não** autoriza a tela a apagar rascunho”) | `D-3` (`errata:138`); `§7.2` `C-UI-01-P04` (`errata:409` — `archive()` existe no serviço, **nenhuma** rota o expõe) | **atendido** |
| 4 | **sem vínculo automático** com orçamento | `1345` (“nem vínculo ao orçamento”) | `D-4` (`139`) | **atendido** |
| 5 | **sem expiração / exclusão / arquivamento / conversão** inventados | `1345` (“descarte, expiração, arquivamento automático”) | `D-5` (`140`); `P06` (`416`: nenhum TTL, job ou migração existe) | **atendido** |
| 6 | aprovação de **endpoint de descarte** não revoga `H-1` e nada é automático | `136` item (h) + `3196` (`R8-3`: “é decisão de **outra** superfície e **não** revoga `H-1` … As duas coisas são **independentes**”) | `§6.4` (`384` e `386`) | **atendido** |

**Rastreabilidade `D-n` — divergente (detalhe de `D-HOM-02`, §4.2):**

| Regra na errata `§3.3` | Conteúdo normativo na errata | Como o R8 cita `D-n` (`1345`) | Veredito da citação |
| --- | --- | --- | --- |
| `D-1` | identificar claramente o estado de rascunho | “a tela identifica o estado de rascunho (`D-1`)” | **correta** |
| `D-2` | retomada pelas APIs existentes (`E03` + `E05`) | “abertura do **primeiro rascunho** do item (`D-2`)” | **parcial** — descreve um caso, não a regra |
| `D-3` | **não** disponibilizar descarte | “**filtro `status=draft`** em `CB1-E03` (`D-3`)” | **incorreta** — `D-3` na errata é proibição de descarte |
| `D-4` | **não** criar vínculo automático com orçamento | “descarte, expiração, arquivamento automático (`D-4`)” | **incorreta** — `D-4` na errata é vínculo com orçamento |
| `D-5` | **não** inventar expiração, exclusão, arquivamento ou conversão | “vínculo ao orçamento (`D-5`)” | **incorreta** — `D-5` na errata é expiração/limpeza |
| `D-6` | **preservar** validações e transições existentes | “a tela **não** inventa status próprio (`D-6`)” | **parcial** — a substância de `D-6` é exibir 409/422/403/404 sem “corrigir” |

**Conclusão H-04:** **nenhuma proibição foi perdida** — as cinco restrições materiais (descarte, expiração, arquivamento, vínculo, status inventado) estão escritas no contrato. O defeito é de **atribuição de identificador**, e é sério na sua consequência prática: quem rastrear `D-3` para provar “a tela não descarta” chega, no contrato, a uma regra sobre **filtro de listagem**. Correção obrigatória, porém **textual**.

### §3.5 H-05 — Preservação do que não podia mudar — **OK (reproduzido de forma independente)**

| # | Medição | Comando | Resultado |
| --- | --- | --- | --- |
| 1 | Delta do contrato | `diff -u /tmp/r8-baseline/GRAF-COM-B1-ARQ-02.md docs/reports/GRAF-COM-B1-ARQ-02.md` | **13 hunks**; **+76/−19** (bruto `+77/−20`, que inclui os cabeçalhos `+++`/`---`); 3.510 → **3.567** linhas |
| 2 | Localização dos hunks | `grep '^@@'` sobre o mesmo `diff` | linhas **1** e **10** (cabeçalho de controle e “Revisão vigente”), **132** (§0.6 — linha da R8), **1317→1319** (§5.2.1 e §5.2.2), **2668→2685** (§13.8 — `T-HM-01`), **3154→3171** (inserção da §17.10), **3176→3219** (§18 — `P-B1-14`), **3260→3303** e **3290→3333** (§20.1 — critério 21 e critérios 51–56), **3383→3434** e **3403→3454** (§21), **3443→3496** e **3507→3560** (Anexos B.1). **Nenhum** hunk em §5.6.8, §8, §11, §13.4, §13.10 ou §19.1 — exatamente as âncoras `A-1`…`A-9` |
| 3 | §17.3…§17.9 (histórico R5…R7) | extração **por cabeçalho** + `diff` + `grep -vc '^$'` | baseline **149** linhas brutas / **101** com conteúdo; atual **175** / **120**; o `diff` contém **apenas acréscimos** e todos pertencem à §17.10 ⇒ **§17.3…§17.9 idênticas** |
| 4 | Delta da errata | `diff -u` errata R1 × baseline R0 | **3 hunks**, **+12/−8** (bruto `+13/−9`): linha **11** (§1 — precedência), **375** (§6.4 — separação `H-1` × descarte), **399** (§7.2 — `P01`/`C-1`). Nada mais foi tocado |
| 5 | Contenção de código | `find backend frontend -newermt '2026-11-17 09:48' -type f` | **0** arquivos — nenhum `mtime` novo em código após o início da fase aplicadora |
| 6 | Contagens protegidas | leitura de `3305` (critério 20) e `3200` (`R8-5`) | §13.10 = **84** linhas (**79** novos + **5** regressões) e matriz de §13 intacta |
| 7 | Identificadores históricos | `R8-5` (`3200`) declara a não reabertura de `D-0`…`D-9`, `D-B1-01…12`, `R6.4-1…R6.4-3` e `R7-1…R7-8`; conferido por ausência de hunk nas seções correspondentes | **preservados** |
| 8 | Permissões, escopos e `route` | `1336`, `1343`, `3194` e item (7) de `136` | **preservados** — `commercial.configurations`, `commercial.cost_rules`, verbos e `route = NULL` |

**Conclusão H-05:** o `diff` **está confinado** aos pontos que a própria R8 declara (`A-1`…`A-9`) e o histórico R5…R7 está **literalmente intacto**. A alegação da evidência (V5/V6) se sustenta — inclusive nos números.

### §3.6 H-06 — Evidência da fase (V1…V7) — **OK (7/7 reproduzidas)**, com duas ressalvas

| # | Declarado pela evidência | Reprodução independente | Veredito |
| --- | --- | --- | --- |
| V1 | separação `H-1` × descarte: errata `384`/`386`; **2** ocorrências de “revoga `H-1`” no contrato (cabeçalho `136`, `R8-3` `3196`) | `grep -c 'revoga .H-1.'` → **2**; leitura de `384` e `386` confirma os dois parágrafos | **OK** |
| V2 | **9** âncoras, 1 ocorrência por âncora | `grep -c '^| \*\*`A-[1-9]`\*\*'` → **9**, linhas **3180–3188** | **OK** |
| V3 | 6 condições; `P-B1-14` “reescrita e mantida aberta” (1); `T-HM-01` com a ação (1); critério 21 complementado (1) | **6** condições (`1332-1337`); frase exata → **1** (`136` — no §18 a redação é “ABERTA (limite de escopo, não bloqueio)”); `T-HM-01` → **1** (`2688`); critério 21 → **1** (`3306`) | **OK na medição**, **insuficiente no escopo** (não cobre `E07`/`E08` — §3.2) |
| V4 | R8 em `13`, `136`, `3174`, Anexo B.1 `3566`; critérios **51–56** (6); `R8-1`…`R8-5` (5) | todas as quatro linhas conferidas; `3336-3341` = **6**; `3192-3200` = **5** | **OK** |
| V5 | §17.3…§17.9 idênticas ao baseline (101 linhas com conteúdo, `diff` vazio) | **101** linhas com conteúdo no baseline; **120** no atual; diferença = **19** linhas de conteúdo da §17.10 ⇒ trecho histórico idêntico | **OK** (métrica declarada reproduzida) |
| V6 | `ARQ-02` **+76/−19** em 13 hunks; errata **+12/−8**; **0** arquivos de `backend/`/`frontend/` com `mtime` novo; `HEAD` **20e2c6b** | **+76/−19** e **+12/−8** confirmados; **13** hunks; `find` → **0**; `HEAD` = **20e2c6b** | **OK** — exceto “**22 blocos**”, cujo critério de contagem não está declarado (não reproduzido; irrelevante para o veredito) |
| V7 | 3.567 linhas; 9 âncoras; 6 condições; 6 critérios; 5 decisões; 13 hunks | todos os seis números conferidos | **OK** |

**Validação colateral da correção metodológica `C-4` da evidência.** A evidência registra que a primeira contagem usou `grep -c '^+[^+]'` e subestimou as adições em **+61**. Reproduzi exatamente esse padrão e obtive **61** — o que confirma que a errata metodológica declarada é real e que o número correto (**+76**) é o que conta linhas vazias acrescentadas. Este relatório adota **+76/−19**.

**Ressalvas de H-06:** (i) V3 mede **presença** de textos, não **coerência** entre eles — e a divergência `D-HOM-01` passou exatamente por essa lacuna; (ii) V5/V6 dependem de um baseline **não versionado** em `/tmp`, o que impede reauditoria fora desta máquina.

---

## §4 Divergências encontradas

Nenhuma correção foi aplicada — a tarefa é somente leitura e a decisão é do **dono do contrato**. Cada item traz o texto pronto para aplicação em errata futura.

### §4.1 `D-HOM-01` — `P-B1-14` autoriza `E07`/`E08` no frontend — **BLOQUEANTE**

**O que o contrato diz** (`ARQ-02:3222`, coluna “Encaminhamento”, último campo):

> “entregar a tela consumindo `CB1-E01`…`CB1-E08` com **uma única** porta de entrada (ação “Configurar” no item do Catálogo), **sem** menu, aba, lista, contador, módulo ou permissão nova; …”

**O que a norma que a R8 aplica diz** (errata R1):

| Local | Texto |
| --- | --- |
| `§4.3:228` (bloco **pronto** substitutivo de `P-B1-14`) | “consumir `CB1-E01`…`CB1-E06` na primeira entrega; `CB1-E07`/`CB1-E08` só depois de UX própria; nenhuma aba, lista, contador, menu ou módulo novo” |
| `§4.2:212` (consequência “Frontend da configuração”) | “pode ser construído **antes** de B2 **apenas** sob a exceção H-1, consumindo `CB1-E01`…`CB1-E06`; `CB1-E07`/`CB1-E08` dependem de UX própria (§13.8, `T-HM-01`)” |
| `§6.1:351` (`P-2` — fronteira **positiva**) | “tela de configuração do item consumindo `CB1-E01`…`CB1-E06` — sem alterar contrato; sem endpoint novo” |
| `§3.1:107` (limite do ato `H-1`) | “**Não autoriza**: … interface de `preview`/`copy`” |
| `§3.4:152` | “Interface de `preview` (`E07`) ou `copy` (`E08`) (§5 da SPEC e §7)” — continua **proibida** |
| `§8.2:449` | “**Fora do incremento:** prévia (`E07`), cópia (`E08`), descarte, vínculo com orçamento, regras de custo, …” |
| `§8.3:459` (`S-5`) | “a prévia aparecer como requisito de aceite do incremento → **STOP** — é `C-UI-01-P03`, fase própria” |
| `§7.2:407-408` | `C-UI-01-P02` (`E08` sem UX) e `C-UI-01-P03` (`E07` sem UX) — “nenhuma tela de cópia pode ser construída”; “sem superfície aprovada para a prévia” |

**Por que é material (e não cosmético):** `P-B1-14` é o **único** texto que governa a entrega da tela; a coluna “Encaminhamento” é lida como instrução, não como exemplo. Escrita como está, ela **autoriza** a construção de interface de prévia e de cópia — exatamente o que `H-1` declarou **não** autorizar, o que `S-5` manda parar e o que depende de UX que **não existe** (`grep -c 'preview'` na `UX-01` → **0**, conforme a própria errata em `§5.5:328`). Se a implementação começar citando esse texto, o gate do incremento nasce **contrariando** a decisão que o abriu.

**Correção proposta `C-HOM-01` (obrigatória)** — substituir, em `3222`, o trecho:

> “entregar a tela consumindo `CB1-E01`…`CB1-E08` com **uma única** porta de entrada…”

por:

> “entregar a tela consumindo `CB1-E01`…`CB1-E06` na primeira entrega — `CB1-E07`/`CB1-E08` só depois de UX própria (`C-UI-01-P02`/`P03`, errata `§8.2`) —, com **uma única** porta de entrada…”

**Correções complementares (recomendadas, para que a fronteira exista em todas as superfícies que o implementador lê):**

- `C-HOM-01b` — em `1341` (§5.2.2, linha “Frontend da configuração”), acrescentar ao final: “A tela consome `CB1-E01`…`CB1-E06` na primeira entrega; `CB1-E07`/`CB1-E08` dependem de UX própria (`C-UI-01-P02`/`P03`).”
- `C-HOM-01c` — em `3306` (critério 21 — é o critério que homologadores usam), acrescentar: “, e a tela consome, na primeira entrega, apenas `CB1-E01`…`CB1-E06` (`CB1-E07`/`CB1-E08` dependem de UX própria)”.

### §4.2 `D-HOM-02` — citação de `D-n` fora da `D-UX-02` da errata — **não bloqueante, correção obrigatória**

**Fato:** `ARQ-02:1345` associa `D-2` a “abertura do primeiro rascunho”, `D-3` a “filtro `status=draft`”, `D-4` a “descarte, expiração, arquivamento automático”, `D-5` a “vínculo ao orçamento” e `D-6` a “não inventa status próprio”. A errata R1 (`§3.3:136-141`) fixa: `D-2` = retomada pelas APIs existentes; `D-3` = sem descarte; `D-4` = sem vínculo automático com orçamento; `D-5` = sem expiração/exclusão/arquivamento/conversão; `D-6` = preservar validações e transições.

**Por que não é bloqueante:** as cinco proibições materiais estão **presentes** no contrato (§3.4). Não há lacuna de regra; há **troca de identificadores** — provavelmente herdada de uma numeração anterior da errata, o que explica também `D-2` descrever apenas um caso.

**Correção proposta `C-HOM-02`** — substituir a linha `1345` por:

> **Rascunhos órfãos** — `D-UX-02` continua em vigor **dentro** da exceção: a tela identifica o estado de rascunho (`D-1`), retoma pelas APIs existentes (`D-2`: `CB1-E03` filtrado por `catalog_item_id` + `status=draft`, e `CB1-E05`) e **não** oferece descarte (`D-3`), vínculo automático com orçamento (`D-4`) nem expiração, exclusão, arquivamento ou conversão (`D-5`); a tela **exibe** as validações e transições que o servidor devolve, sem “corrigi-las” (`D-6`). O rascunho só deixa de ser órfão quando houver **B2**, e essa pendência **não** é resolvida pela exceção.

### §4.3 `D-HOM-03` — resíduos de estado na errata R1 — **não bloqueante**

| # | Fato | Evidência | Correção sugerida |
| --- | --- | --- | --- |
| 1 | `C-1` do checklist de início continua “**pendente** — norma vigente é a errata” | `errata:431` × `errata:406` (“`C-UI-01-P01` **ENCERRADA na R8** (17-nov-2026)”) | reescrever `C-1` como **atendido** (o §4 foi aplicado como R8) |
| 2 | §10.5 (“Próximo passo — um só”) ainda manda **aplicar** o §4 no `ARQ-02` como R8 | `errata:568-572` | substituir o passo por “decidir a fase do incremento de `E01`…`E06` (§8), com `C-HOM-01` aplicada” |

Não é divergência **entre** R8 e errata: são **resíduos internos** da errata, nascidos de ela ter sido emitida no mesmo ato que aplicou a R8. Não afetam o contrato homologado, mas afetam o **checklist** que autoriza o início do frontend — por isso ficam registrados aqui, e não só no relatório da fase.

---

## §5 Parecer sobre a liberação do frontend `E01`…`E06`

### §5.1 `E01`…`E06` — **autorizados pela decisão, tecnicamente liberáveis, com uma condição bloqueante**

| Requisito de início (errata `§8`) | Situação verificada | Fonte |
| --- | --- | --- |
| `C-1` norma vigente é a errata / `P01` aplicado | **atendido de fato** — R8 aplicada, com as 9 âncoras presentes; `P01` **ENCERRADA** | `errata:406`; `ARQ-02:3180-3188` |
| `C-2` `E01`…`E06` implementados e com teste | **atendido** por declaração da errata (`ItemConfigurationHttpTest`, `ItemConfigurationServiceTest`) | `errata:432` |
| `C-3` escopo provisionado com `view`/`create`/`update` e `route = NULL` | **atendido** (F3 / M-A / M-B) | `errata:433`; `ARQ-02:1336` |
| `C-4` `E07` fora do primeiro incremento | **atendido na errata** (`§8.2`), **não refletido** em `P-B1-14` → `D-HOM-01` | `errata:434`, `449`; `ARQ-02:3222` |
| `C-5` sem dependência de `DELETE`/transição | **atendido** | `errata:435`; `ARQ-02:1345` |
| `C-6` tela não cria vínculo com orçamento | **atendido** | `errata:436`; `ARQ-02:1345` |
| Cobertura de UX: **6 de 8** endpoints | `E01`…`E06` com UX proposta; `E07`/`E08` sem | `errata:333`, `322-329` |

**Parecer:** `E01`…`E06` são **liberáveis sob `H-1`**, com `R-1`…`R-6` respeitadas, e **não** encontrei impedimento técnico de contrato que os bloqueie — o contrato HTTP deles não foi tocado pela R8 (`ARQ-02:1342`; âncora `A-3` em `3182`) e a fronteira de UX está fechada para os seis. **Três condições** acompanham o parecer:

1. **Condição bloqueante:** a liberação só pode ser **registrada** depois de `C-HOM-01` aplicada. Enquanto `P-B1-14` disser “`CB1-E01`…`CB1-E08`”, o instrumento normativo da entrega autoriza mais do que a decisão — e um parecer favorável agora seria lido como aval àquela frase.
2. **A liberação não é ato desta homologação:** a errata é explícita — “A errata **autoriza** a construção; ela **não** a agenda” (`errata:425`) — e `ST-1` mantém o incremento “autorizado, **não agendado**” (`errata:494`). Iniciar exige **SPEC de fase própria**.
3. **O incremento é o de `§8.2`** (`B-1`…`B-6`): ação “Configurar”, cabeçalho do workspace com selo “Rascunho” e aviso de ausência de vínculo, capacidades/opções (`E01`/`E02`), retomada (`E03` filtrado), criação (`E04`), abrir/editar em `draft` (`E05`/`E06`) — e **nada além**. As seis condições de parada `S-1`…`S-6` (`errata:455-460`) continuam valendo integralmente.

### §5.2 `E07`/`E08` — **NÃO liberados**

| Fundamento | Local |
| --- | --- |
| `H-1` “**Não autoriza** … interface de `preview`/`copy`” | `errata:107` |
| “Interface de `preview` (`E07`) ou `copy` (`E08`)” continua **proibida** | `errata:152` |
| **Fora do incremento:** prévia (`E07`), cópia (`E08`) | `errata:449` |
| `C-UI-01-P02` (`E08` sem UX) e `C-UI-01-P03` (`E07` sem UX) — abertas | `errata:407-408` |
| “A única superfície autorizada é a descrita em §6.1 (`P-1`…`P-4`), e ela exclui `E07`/`E08`” | `errata:339` (`N-9`) |
| `S-5`: prévia como requisito de aceite do incremento → **STOP** | `errata:459` |

**Parecer:** **nenhuma** superfície de prévia ou de cópia pode ser construída — nem como protótipo, rótulo, tela ou componente isolado. `T-HM-01` continua com o passo de `preview` **aberto** (`ARQ-02:2688`): a superfície que o executaria não pode existir ainda, e é exatamente por isso que `T-HM-01` não encerra. `T-HM-03` (bloqueio real exibido no caminho comercial) depende da mesma superfície e também segue aberto (`errata:308`).

---

## §6 Verificação de contenção (o que esta homologação não fez)

| Item | Estado |
| --- | --- |
| Arquivos criados | **1** — este relatório |
| Arquivos modificados | **0** (nem `ARQ-02`, nem a errata, nem evidências da fase) |
| Arquivos removidos | **0** |
| Código de produto (`backend/`, `frontend/`) | **0** toques; nenhum `mtime` novo (§3.5, linha 5) |
| Migrations, seeders, dependências, configuração | **0** |
| Correções de contrato aplicadas | **0** — as de §4 estão **propostas**, não aplicadas |
| Suítes, builds, `tsc`, `php -l` | **não executados** — nada executável mudou |
| Commit / push / deploy | **nenhum** |
| Implementação de frontend | **não iniciada** |

---

## §7 Estado do Git ao final da homologação

### §7.1 Medições diretas

| Medição | Comando | Resultado |
| --- | --- | --- |
| `HEAD` | `git rev-parse --short HEAD` | **`20e2c6b`** — inalterado desde o início da fase |
| Entradas não commitadas (total) | `git status --porcelain \| wc -l` | **267** (**38** `M` + **229** `??`) |
| Entradas em `docs/` | `git status --porcelain docs \| wc -l` | **195** |
| Entradas em `backend/` + `frontend/` | `git status --porcelain backend frontend \| wc -l` | **71** — **todas herdadas** |
| Contrato homologado | `git status --porcelain docs/reports/GRAF-COM-B1-ARQ-02.md` | **`M`** — modificado e **não commitado** desde revisões anteriores; a R8 é apenas o delta mais recente (`mtime` 17-nov **09:58:56**) |
| Errata homologada | `git status --porcelain docs/reports/GRAF-COM-B1-C-UI-01-errata.md` | **`??`** — arquivo **não rastreado** (`mtime` 17-nov **09:49:20**) |
| Este relatório | `git status --porcelain docs/reports/GRAF-COM-B1-R8-HOM-01-relatorio.md` | **`??`** — único artefato produzido pela fase |

### §7.2 O delta da R8 **não** é o delta do arquivo

| Medição | Comando | Resultado |
| --- | --- | --- |
| Delta acumulado do arquivo contra `HEAD` | `git diff --shortstat HEAD -- docs/reports/GRAF-COM-B1-ARQ-02.md` | **1 file changed, 698 insertions(+), 94 deletions(-)** |
| Último commit que tocou o `ARQ-02` | `git log --oneline -3 -- docs/reports/GRAF-COM-B1-ARQ-02.md` | **`7cab241`** — “consolidate B1 architecture contract **R6.2** (C3)” |

Consequência: o arquivo **commitado** está na revisão **R6.2**; **`R6.3`, `R6.4`, `R7` e `R8` inteiras estão não commitadas**. Logo o `git diff` disponível (698/94) **não** mede a R8 — mede R6.2 → R8. A R8, isolada, é **+76/−19** (§3.5, linha 1), obtida contra o baseline de `/tmp`. Isso é o que §2.3 registra e o que torna o baseline insubstituível para qualquer auditoria futura.

**Leitura do estado (relevante para a próxima fase, não para o veredito):**

1. **O contrato homologado não está versionado** — nem o `ARQ-02` na revisão R8 (está `M` contra um `HEAD` de revisão anterior), nem a errata (untracked). A homologação vale para o **conteúdo em disco**; um `git checkout` apagaria a R8 e a errata, e este relatório perderia o objeto.
2. **A árvore já estava suja antes desta fase** (267 entradas, `backend/`+`frontend/` incluídos). Nada disso foi produzido aqui: os três arquivos PHP com `mtime` de hoje são **08:14–08:24** (fase `F7-H2-D3-ERR-01-G3`, cujas evidências têm `mtime` de hoje e estão em `docs/reports/evidence/`), anteriores ao início desta homologação. A contenção desta fase foi medida por `find backend frontend -newermt '2026-11-17 09:48'` → **0**.
3. **Sem commit, push ou deploy**, conforme o encargo.

---

## §8 Custo da homologação

| Item | Valor |
| --- | --- |
| Requisições de ferramenta | **≈ 45** — 15 leituras dirigidas, **18** comandos de medição (contagens, `diff`, `mtime`, `git`) e **≈ 14** edições neste relatório (incluindo as 2 correções de §2.2) |
| Tokens consumidos | **não medido** — o medidor de contexto/tokens **não está disponível** nesta sessão; qualquer número aqui seria estimativa. Registro a ausência em vez de inventar grandeza |
| Tempo de parede | ≈ **50 min** (09:49 — errata gravada — até o fechamento desta seção) |
| Custo de infraestrutura | **0** — sem suíte, sem build, sem `docker`, sem banco, sem rede |
| Artefatos produzidos | **1** arquivo (`GRAF-COM-B1-R8-HOM-01-relatorio.md`) |
| Risco de execução | **nenhum** — fase somente leitura; nenhuma operação de escrita fora do relatório |

**Comparação de custo com a fase aplicadora (`FIX-R8`):** aquela fase precisou de 13 hunks verificado a hunk, de medição de `mtime`, de duas rodadas de correção metodológica (`C-4`) e do log `validacao-final.log`. Esta fase **pareia** a evidência por medição independente e ainda assim **encontrou** o que a evidência não podia encontrar — não por falta de zelo, mas porque a evidência mediu **presença de texto** enquanto a homologação mede **coerência entre superfícies**. É a diferença de custo entre *verificar que aplicou* e *verificar que serve*.

---

## §9 Pendências abertas por esta homologação

| ID | Pendência | Bloqueia | Dono |
| --- | --- | --- | --- |
| `HOM-P01` | Aplicar `C-HOM-01` em `ARQ-02:3222` (`CB1-E01`…`CB1-E08` → `CB1-E01`…`CB1-E06` + ressalva de `E07`/`E08`) | **a liberação do frontend `E01`…`E06`** | dono do contrato |
| `HOM-P02` | Aplicar `C-HOM-01b` (`1341`) e `C-HOM-01c` (`3306`) para que a fronteira apareça na linha “Frontend da configuração” e no critério 21 | coerência de superfície (não bloqueia sozinho) | dono do contrato |
| `HOM-P03` | Aplicar `C-HOM-02` em `ARQ-02:1345` (realinhar `D-1`…`D-6` à errata `§3.3`) | rastreabilidade de auditoria | dono do contrato |
| `HOM-P04` | Corrigir os resíduos `D-HOM-03` na errata (`C-1` em `431`; §10.5 em `568-572`) | o checklist que autoriza o início | dono da errata |
| `HOM-P05` | Versionar o baseline da revisão anterior (hoje só em `/tmp/r8-baseline/`) ou commitar `R6.3`…`R8` | reauditoria do delta da R8 | Engenharia de produto |
| `HOM-P06` | Separar o commit da árvore suja (**267** entradas; `backend/`+`frontend/` incluídos, `HEAD` em **R6.2**) | rastreabilidade do contrato homologado | Engenharia de produto |
| `HOM-P07` | Emitir a **SPEC de fase** do incremento `E01`…`E06` — a errata **autoriza**, mas **não agenda** (`errata:425`, `ST-1`) | início do frontend | Gerente |

**`O-HOM-01`** (observação, não pendência): uniformizar a redação de permissões entre `R-5` (`1336`, só `commercial.configurations`) e `R8-2` (`3194`, inclui `commercial.cost_rules`).

---

## §10 Declarações finais

1. **Veredito: STOP.** A R8 é **tecnicamente consistente na aplicação** — 9 âncoras, histórico intacto, permissões e rotas preservadas, evidência reproduzível 7/7 — mas **não pode ser aceita como norma de entrega** enquanto `P-B1-14` autorizar `CB1-E01`…`CB1-E08`. `D-HOM-01` é material; `D-HOM-02` é documental e obrigatória.
2. **O frontend `E01`…`E06` é liberável na decisão e fica bloqueado no instrumento** até `C-HOM-01`. `E07`/`E08` **não** são liberáveis por nenhum caminho (§5.2).
3. **Nada foi alterado além deste relatório** — nem o contrato, nem a errata, nem o relatório/evidência da fase aplicadora, nem código, nem migrations, nem configuração, nem dependências (§6).
4. **Nenhuma suíte, build, `tsc`, `php -l`, banco, rota ou navegador foi executado** — nada executável mudou, logo não havia o que regredir.
5. **Nenhum commit, push ou deploy**; `HEAD` permanece **`20e2c6b`** (§7.1).
6. **CodeGraph foi consultado e o índice não cobre documentação** — `codegraph_explore` devolveu **83 símbolos em 5 arquivos PHP** e **nenhum** dos quatro documentos; a contingência está declarada em §0.1, conforme a regra de uso obrigatório.
7. **Dois erros do próprio trabalho foram registrados, não escondidos** (§2.2): a comparação por número de linha, que produzia falso negativo nas seções históricas (refeita por cabeçalho), e a contagem aproximada de §3.2 (“0 vez” → **1** ocorrência descritiva, corrigida com o número exato).
8. **Um limite de auditabilidade permanece** (`HOM-P05`): o delta da R8 só é reproduzível enquanto `/tmp/r8-baseline/` existir, porque o contrato commitado ainda é a **R6.2**.
9. **Implementação não iniciada** — nenhum arquivo de `frontend/` foi criado, alterado ou removido por esta fase.
