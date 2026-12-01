# GRAF-COM-B1 — evidências do gate de homologação (F7)

**Fase:** F7 da SPEC `GRAF-COM-B1-F7-01` — homologação integrada do Comercial B1.
**Data:** 13 de novembro de 2026.
**Relatório:** `docs/reports/GRAF-COM-B1-relatorio.md`.

**Natureza desta pasta:** evidência **documental e somente leitura**. Não há
captura de navegador, JSON de roteiro CDP nem log de suíte produzido pela F7 —
porque a F7 **não foi executada**: o pré-requisito `P-B1-07` / `E-01` está
aberto e a SPEC manda registrar **BLOQUEADO** e acionar **STOP** antes de
qualquer verificação `T-HM` (§2 da SPEC).

## Índice

| Arquivo | O que prova | Como foi obtido |
| --- | --- | --- |
| `f7-pre-01-pesquisa-p-b1-07.txt` | toda ocorrência de `P-B1-07` nos relatórios: onde o registro está declarado e onde ele é citado como bloqueio de F7 — nenhuma ocorrência o **encerra** | `grep -rn 'P-B1-07' docs/reports/*.md` |
| `f7-pre-02-registro-e-01.txt` | toda ocorrência de `E-01` nos relatórios do produto: o pedido ao Gerente (`GRAF-BASE-04.C1.H01` §7), o bloqueio declarado (`ARQ-02` §18/§14.3/§19.1) e a dependência da F7 (`F5`) — nenhuma autorização registrada | `grep -rn 'E-01' docs/reports/*.md` |
| `f7-pre-03-arquitetura-gates.txt` | o texto **literal** dos gates aplicáveis: §10.3 (linha F7), §18 (`P-B1-07`), §19 (linha F7), §19.1 (H1/H2/H3) e §13.8 (T-HM-01…05) | `sed -n` sobre `GRAF-COM-B1-ARQ-02.md` |
| `f7-pre-04-vereditos-fases.txt` | o veredito **literal** de cada relatório final de fase (F1, F2, F3, F4, F5, F6-A, F6-B) e a contagem de menções aos gates `H1`/`H2`/`H3` nos relatórios da F6 (**0** em ambos) | `sed -n` + `grep -c` |
| `f7-pre-05-evidencias-t-hm.txt` | a pasta `evidence/GRAF-COM-B1/` **não existia** antes desta rodada e nenhum roteiro/captura `T-HM` existe no repositório ⇒ as cinco verificações nunca foram executadas | `ls` + `grep` + `find` |
| `f7-pre-06-arvore-git.txt` | `HEAD`, as contagens de `git status --porcelain` ao longo da rodada (**229** herdadas → **230** com a pasta → **231** final) e a ausência de qualquer escrita no Git | `git log` / `git status` |
| `f7-pre-07-arvore-estavel-e-suites.txt` | nenhum arquivo de `backend/app`, `backend/tests`, `backend/database`, `backend/routes` ou `frontend/**` mudou depois da suíte oficial da F6-B ⇒ o último registro oficial medido descreve a árvore atual | `find -newermt` + `cat` da evidência da F6-B |

## O que estas evidências **não** são

- **Não** são a matriz `T-HM`: nenhuma verificação de navegador foi executada.
- **Não** substituem a suíte oficial: a contagem transcrita em `f7-pre-07` é o
  **registro herdado** da F6-B (13-nov-2026 13:09), não uma rodada da F7.
- **Não** consultam o banco de `dev`: a F7 **não** abriu conexão com `dev`,
  homologação ou produção. A situação das migrations do B1 no `dev` é reportada
  a partir do que as próprias fases declararam (`F2-P08`, `F3-P02`, `F6B-P02`).

## Declarações

1. Nenhum arquivo de código, teste, migration, seeder, rota, configuração ou
   `frontend/` foi criado, alterado ou removido nesta rodada.
2. Nenhum `add`, `commit`, `push`, `deploy` ou `build` foi executado.
3. Nenhuma escrita foi feita em banco de dados — nem em `dev`, nem no banco de
   testes da suíte.
4. Os comandos usados foram de leitura: `ls`, `find`, `grep`, `sed`, `wc`,
   `cat`, `git log`, `git status`.
5. Os arquivos desta pasta são `.txt`/`.md` (não `.log`) de propósito: `.log` é
   ignorado pelo `.gitignore` do repositório e a evidência precisa ser
   versionável.
