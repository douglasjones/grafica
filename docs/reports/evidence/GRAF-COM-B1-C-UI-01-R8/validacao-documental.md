# Validação documental — `GRAF-COM-B1-C-UI-01` / `ARQ-02` **R8**

**Data:** 17-nov-2026 · **Natureza:** documental (nenhum código executado) · **Baseline:** `/tmp/r8-baseline/` (cópia dos dois arquivos antes das edições)

> Os `.log` brutos desta pasta são ignorados por `.gitignore` (`*.log`, linha **62**); este `.md` é a evidência versionada, com os mesmos resultados.

## V1 — Separação entre `H-1` e o descarte (errata `C-UI-01` §6.4)

| Verificação | Comando | Resultado |
| --- | --- | --- |
| §6.4 afirma a independência | `grep -n 'A aprovação de endpoint HTTP de descarte não revoga H-1' GRAF-COM-B1-C-UI-01-errata.md` | linha **384** — “A aprovação de endpoint HTTP de descarte **não** revoga H-1. Apenas permite reavaliar, em decisão própria, a restrição de descarte prevista em `D-UX-02`.” |
| §6.4 nega automatismo | `grep -n 'Nenhuma revogação, exclusão de rascunhos'` | linha **386** — “Nenhuma revogação, exclusão de rascunhos ou mudança de navegação ocorrerá automaticamente.” |
| `ARQ-02` registra a mesma separação | `grep -c 'revoga \`H-1\`' GRAF-COM-B1-ARQ-02.md` | **2** — cabeçalho (linha **136**) e `R8-3` (linha **3196**) |

## V2 — Nove âncoras aplicadas

| Âncora | Ocorrências da linha de tabela em §17.10 |
| --- | --- |
| `A-1` … `A-9` | **1** cada (**9** linhas ao todo) |

`grep -c '^| \*\*\`A-[1-9]\`\*\*'` → **9**.

## V3 — Coerência entre §5.2.2, `P-B1-14`, `T-HM-01` e critério 21

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Seis condições normativas em §5.2.2 | `grep -c '^\| \*\*R-[1-6]\*\*'` | **6** |
| `P-B1-14` reescrita e **aberta** | `grep -c 'P-B1-14\` \*\*reescrita\*\* e \*\*mantida aberta\*\*'` | **1** |
| `T-HM-01` nomeia a ação autorizada | `grep -c 'T-HM-01 \| \*\*\[R8\]\*\*.*Configurar'` | **1** |
| Critério 21 complementado | `grep -c '^\| \*\*21\*\* \| \*\*\[R5\] · complementado na \[R8\]\*\*'` | **1** |

## V4 — `R8` no cabeçalho, no histórico, em §17.10 e no Anexo B.1

| Ponto | Linha |
| --- | --- |
| `Revisão vigente` = **R8** | **13** |
| Histórico §0.6, linha **R8** (17-nov-2026) | **136** |
| `### 17.10 [R8]` | **3174** |
| Anexo B.1, linha `§17.10` | **3566** |

Critérios **51–56**: **6** linhas · `R8-1`…`R8-5`: **5** decisões.

## V5 — R5 a R7 preservados

| Verificação | Resultado |
| --- | --- |
| §17.3…§17.9 comparadas ao baseline (ignorando linhas em branco) | **idênticas** — 101 linhas com conteúdo em ambos os lados, `diff` vazio |
| Linhas de histórico `R5`/`R6`/`R6.1`/`R6.2`/`R6.3`/`R6.4` (§0.6) | **intactas** |
| Contagem de §13.10 (**84** = **79** novos + **5** regressões) | **preservada** |

## V6 — `diff` confinado e contenção

| Verificação | Resultado |
| --- | --- |
| Blocos de mudança no `ARQ-02` | **22** (13 hunks `@@`) |
| Linhas no `ARQ-02` | **+76 / −19** (3.510 → 3.567) |
| Linhas na errata | **+12 / −8** (568 → 572) |
| Arquivos de `backend/` e `frontend/` com `mtime` posterior ao início da sessão | **0** |
| `git rev-parse --short HEAD` | **20e2c6b** (inalterado) |

> **Correção de medição registrada:** a primeira contagem usou `grep -c '^+[^+]'`, que **não conta linhas vazias adicionadas** e reportou **+61/−19**. A contagem correta (`grep -c '^+'` descontando o cabeçalho `+++`) é **+76/−19**, coerente com a diferença de `wc -l` (**+57**).

## V7 — Rechecagem final (após as correções C-1…C-4)

| Verificação | Resultado |
| --- | --- |
| Âncoras `A-1`…`A-9` | **9** |
| Condições `R-1`…`R-6` | **6** |
| Critérios **51–56** | **6** |
| Decisões `R8-1`…`R8-5` | **5** |
| Integridade da tabela do critério **53** | **4** separadores (correto para 3 colunas) |
| Linhas do `ARQ-02` | **3.567** |
| Hunks do `ARQ-02` vs baseline | **13** |
| §17.3…§17.9 | **idênticas** ao baseline |

