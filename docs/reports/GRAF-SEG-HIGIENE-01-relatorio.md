# TAREFA 4 — Higiene de segurança: credenciais em artefatos de evidência

| Campo | Valor |
| --- | --- |
| **Identificador** | TAREFA 4 (série de tarefas de higiene/segurança) |
| **Branch de trabalho** | `backup/comercial-2026-11-30` |
| **Base da série** | `f36cbb8` (= `main`) |
| **Natureza** | Somente documentação e artefatos de evidência. **Nenhum** código de produto, migration, seeder, dependência ou `frontend/` foi alterado. **Nenhuma** suíte de testes e **nenhuma** migration foi executada. |
| **Veredito** | **CONCLUÍDO** — 7 redações aplicadas, varredura de segredos em **0 achados** no novo HEAD, os 2 commits da branch refeitos a partir de `f36cbb8` e `main`/`origin/main` intocadas. |
| **Commit da higiene** | `d1f5a7f` — redações + `.gitignore` + relatórios (cadeia `f36cbb8` ← `5df184e` ← `f23b00d` ← `d1f5a7f`) |

---

## 1. Pergunta de rastreabilidade: os arquivos chegaram a `main`?

**Não.** Nenhum dos 5 arquivos com token em claro aparece em `origin/main` nem em qualquer
commit que não seja da própria branch de backup.

Comandos e resultado (todos retornaram **vazio**):

```
git log origin/main -- docs/reports/evidence/GRAF-COM-B1-FUNC-01/smoke.txt             # (vazio)
git log origin/main -- docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-02/hom02-qa.json    # (vazio)
git log origin/main -- docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-02/hom02-qa-r1.json # (vazio)
git log origin/main -- docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-02/hom02-qa-r2.json # (vazio)
git log origin/main -- docs/reports/evidence/GRAF-COM-B2-ORC-02-HOM-01/hom01-qa.json   # (vazio)
```

| Arquivo | Existe em `f36cbb8` (`main`)? | Existe em `origin/main` (`f2af7b1`)? | Commit que o introduziu |
| --- | --- | --- | --- |
| `GRAF-COM-B1-FUNC-01/smoke.txt` | **não** | **não** | `69a129c` |
| `GRAF-COM-B1-FE-01-HOM-02/hom02-qa.json` | **não** | **não** | `69a129c` |
| `GRAF-COM-B1-FE-01-HOM-02/hom02-qa-r1.json` | **não** | **não** | `69a129c` |
| `GRAF-COM-B1-FE-01-HOM-02/hom02-qa-r2.json` | **não** | **não** | `69a129c` |
| `GRAF-COM-B2-ORC-02-HOM-01/hom01-qa.json` | **não** | **não** | `69a129c` |

Observações de contexto:

- `main` aponta para `f36cbb8`; `origin/main` aponta para `f2af7b1` ("chore: baseline inicial do
  GPROS Grafica"), que **não** é descendente de `f36cbb8` (`git merge-base --is-ancestor` → falso).
  São linhagens independentes.
- Os 5 arquivos foram introduzidos em **`69a129c`** ("feat(comercial): backup do Comercial e das
  Fichas Tecnicas"), o 1º dos 2 commits da branch de backup, e permaneceram inalterados em
  **`e83279f`** (o 2º).
- Portanto o vazamento **nunca esteve em `main`**, mas **esteve publicado** em
  `origin/backup/comercial-2026-11-30` (`e83279f`) até o `push --force-with-lease` desta tarefa.


---

## 2. Varredura de segredos

Artefato reproduzível: `docs/reports/evidence/GRAF-SEG-HIGIENE-01/seg-higiene-scan.mjs`
(varre todos os arquivos versionados de um commit, lendo os blobs por `git cat-file` — o alvo é o
**commit**, não a árvore de trabalho). O script nunca imprime o valor do segredo, apenas
arquivo, linha, regra e tamanho.

Regras:

| Regra | O que detecta | Escopo |
| --- | --- | --- |
| `R1-sanctum-token` | token Laravel Sanctum/Passport no formato `id\|segredo` (segredo de 40+ caracteres) | todo o repositório |
| `R2-bearer-token` | `Authorization: Bearer <segredo>` | todo o repositório |
| `R3-jwt` | JWT de três segmentos (`eyJ…`) | todo o repositório |
| `R4-senha-em-evidencia` | `"password"`/`"senha"` com valor **não** mascarado | `docs/reports/**` |
| `R5-credencial-em-url` | `?password=`/`&senha=`/`&token=` com valor literal ou percent-encoded | todo o repositório |

Valores reconhecidos como mascarados e **não** contados: `***`, `•••`, `…`, `<redacted>`,
`<QUALQUER_COISA>`, qualquer valor contendo `redacted`, `${variavel}` e o próprio nome da chave.

### 2.1 Linha de base (commit `e83279f`, antes da higiene)

`seg-higiene-scan-antes.txt` — **7 achados em 7 arquivos** (exit 1):

| # | Regra | Arquivo | Linha | Tamanho do achado |
| --- | --- | --- | --- | --- |
| 1 | `R1-sanctum-token` | `GRAF-COM-B1-FUNC-01/smoke.txt` | 2 | 54 |
| 2 | `R1-sanctum-token` | `GRAF-COM-B1-FE-01-HOM-02/hom02-qa.json` | 1266 | 53 |
| 3 | `R1-sanctum-token` | `GRAF-COM-B1-FE-01-HOM-02/hom02-qa-r1.json` | 1203 | 53 |
| 4 | `R1-sanctum-token` | `GRAF-COM-B1-FE-01-HOM-02/hom02-qa-r2.json` | 1176 | 53 |
| 5 | `R1-sanctum-token` | `GRAF-COM-B2-ORC-02-HOM-01/hom01-qa.json` | 226 | 53 |
| 6 | `R4-senha-em-evidencia` | `GRAF-COM-B1-HOM-B1-FLUXO-01/hom-b1-fluxo.json` | 108 | 37 |
| 7 | `R5-credencial-em-url` | `GRAF-COM-B1-UX-ACEITE-01/uxaceite01-qa.json` | 194 | 46 |

Os achados 1–5 são **exatamente** os 5 arquivos indicados no encargo. Os achados 6 e 7 são
**dois vazamentos adicionais da mesma senha** do usuário de teste `admin@gpros-grafica.test`,
descobertos por esta varredura: o **valor em claro** (achado 6) e o **mesmo valor
percent-encoded** numa URL de login registrada em log de QA (achado 7). O achado 7 só apareceu
depois de a regra `R5` ser acrescentada — a varredura inicial, limitada a formato de token,
não o via. Ambos foram tratados nesta tarefa (ver §3).

> Nenhum outro achado `R1`/`R2`/`R3` existe em qualquer arquivo versionado do repositório.

### 2.2 Resultado no novo HEAD

`seg-higiene-scan-depois.txt` — `arquivos_com_achado=0 achados=0` (exit 0).
Idem para o 1º commit reescrito (`seg-higiene-scan-depois-commit1.txt`).

Prova complementar, por busca literal da parte **não mascarada** de cada segredo (ids e meio da
senha) em todos os commits da nova linhagem — `a117c76`, `d1f5a7f`, `f23b00d`, `5df184e`,
`f36cbb8`: **nenhuma ocorrência**. Nos commits antigos (`e83279f`, `69a129c`) as mesmas buscas
retornam 1 ocorrência por arquivo, documentando o estado anterior.

Saída final sobre o HEAD publicado (`seg-higiene-scan-final.txt`): `arquivos_com_achado=0
achados=0`, exit 0, com 2.236 arquivos versionados e 1.750 efetivamente varridos.

### 2.3 Achado no próprio instrumental (encontrado e corrigido)

A primeira execução da varredura contra o HEAD **já com os scripts versionados** acusou **1
achado** — dentro do próprio `seg-higiene-scan.mjs`. O comentário de exemplo da regra `R5`
reproduzia um **fragmento do valor percent-encoded real** (o mesmo do achado 7) para ilustrar o
formato. Não era falso positivo do ponto de vista da regra: era resíduo de segredo em texto, no
lugar mais improvável. O comentário foi reescrito sem nenhum fragmento do valor e o commit
refeito (`--amend`); a varredura final ficou em 0 achados e `git grep -F` pelo fragmento não
encontra nada em nenhum commit da nova linhagem.

Lição registrada: a varredura precisa rodar **também sobre o instrumental**, e sempre sobre o
commit final — não sobre a árvore de trabalho antes de versionar os scripts.


---

## 3. Redações aplicadas

Substituição **somente do valor** por `<redacted>`, preservando chaves, escape de JSON,
indentação e todo o restante do arquivo. Ferramenta:
`docs/reports/evidence/GRAF-SEG-HIGIENE-01/seg-higiene-redigir.mjs`, que **aborta** se o número de
ocorrências não for exatamente o esperado (impede redação parcial silenciosa).

| Arquivo | Tipo de credencial | Ocorrências | Bytes antes → depois |
| --- | --- | --- | --- |
| `GRAF-COM-B1-FUNC-01/smoke.txt` | token `R1` | 1 | 778 → 734 |
| `GRAF-COM-B1-FE-01-HOM-02/hom02-qa.json` | token `R1` | 1 | 146.008 → 145.965 |
| `GRAF-COM-B1-FE-01-HOM-02/hom02-qa-r1.json` | token `R1` | 1 | 101.758 → 101.715 |
| `GRAF-COM-B1-FE-01-HOM-02/hom02-qa-r2.json` | token `R1` | 1 | 101.961 → 101.918 |
| `GRAF-COM-B2-ORC-02-HOM-01/hom01-qa.json` | token `R1` | 1 | 24.617 → 24.574 |
| `GRAF-COM-B1-HOM-B1-FLUXO-01/hom-b1-fluxo.json` | senha em claro `R4` | 1 | 27.298 → 27.284 |
| `GRAF-COM-B1-UX-ACEITE-01/uxaceite01-qa.json` | mesma senha, percent-encoded `R5` | 1 | 27.510 → 27.484 |

Validação estrutural: os 5 arquivos `.json` redigidos — mais `uxaceite01-qa.json` — continuam
parseáveis (`JSON.parse` OK em todos os 6). O diff entre o commit antigo e o novo é de **1 linha
por arquivo**; nenhuma outra linha foi tocada.

**Nada além dos valores foi alterado**: nem nomes de usuário, nem e-mails, nem `company_id`,
nem respostas de API, nem cabeçalhos de relatório.

---

## 4. Reescrita dos 2 commits

Requisito: os 2 commits da branch refeitos **a partir de `f36cbb8`**, carregando os arquivos já
higienizados. A reescrita usou apenas plumbing (`read-tree` + `hash-object` + `update-index` +
`write-tree` + `commit-tree`), de modo que a árvore resultante é **idêntica** à original exceto
pelos 7 arquivos redigidos.

| Item | Antes | Depois |
| --- | --- | --- |
| 1º commit | `69a129c` (tree `c0ab093`) | **`5df184e`** (tree `af04020`) |
| 2º commit | `e83279f` (tree `4df0200`) | **`f23b00d`** (tree `0b71897`) |
| Pai do 1º | `f36cbb8` | `f36cbb8` (inalterado) |
| Pai do 2º | `69a129c` | `5df184e` |

Preservados: **mensagem** (byte a byte), **autor**, **committer**, **author date** e
**committer date** de cada commit — `Douglas Jones <douglas.jones.lopes@gmail.com>`,
`2026-12-01T07:43:26-03:00` no 1º e `2026-12-01T07:43:38-03:00` no 2º.

`git diff --stat e83279f f23b00d` → **7 files changed, 7 insertions(+), 7 deletions(-)**: a
reescrita não introduziu nem removeu nenhum outro conteúdo.

O 3º commit da branch (§5) é **novo** e não faz parte da reescrita — reúne `.gitignore`,
os 2 relatórios de medição e as evidências desta tarefa.

---

## 5. Versionamento e `.gitignore`

Bloco aditivo anexado ao `.gitignore` (11 linhas, nenhuma regra anterior alterada,
`git diff --stat` → `1 file changed, 11 insertions(+)`):

```
# ============================================================================
# TAREFA 4 — Higiene de segurança (bloco aditivo)
# Nenhum arquivo foi removido do disco: apenas regras de versionamento.
# ============================================================================

# --- Dumps SQL de evidência (levantamentos de banco que podem conter sessão/token) ---
docs/reports/evidence/**/*.sql

# --- Exportações de tokens de sessão para conferência manual ---
*tokens*.tsv
```

Efeito medido com `git check-ignore -v`:

- `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42-snapshot.sql` → ignorado por
  `.gitignore:124` (idem para os demais `.sql` de evidência);
- `docs/reports/evidence/GRAF-COM-B1-FE-02-FIX-01/fix01-tokens-da-sessao.tsv` → ignorado por
  `.gitignore:127`.

Nenhum arquivo foi removido do disco: as regras apenas impedem o versionamento.

Conjunto efetivamente alcançado pelas regras novas (medido com
`git status --ignored`): **7 arquivos** — os 6 dumps `.sql` de
`GRAF-BASE-04.R13-F4.2` (`r13f42-snapshot`, `r13f42b-b2b-inventory`,
`r13f42b-b2b-inventory2`, `r13f42b-b2b-verificacao`, `r13f42b-b3-inventory`,
`r13f42b-snapshot`) e o `GRAF-COM-B1-FE-02-FIX-01/fix01-tokens-da-sessao.tsv`
(o único que traz `personal_access_tokens.id`, inclusive o `3845`). Todos
estavam como `??` — **nunca** entraram em nenhum commit, logo não houve
necessidade de reescrever história por causa deles.

Ressalva importante (as regras **não** desversionam nada): alguns `.sql`/`.tsv`
já estavam versionados antes desta tarefa e continuam versionados —

| Arquivo | Situação | Credencial? |
| --- | --- | --- |
| `docs/reports/evidence/GRAF-COM-B1-F3-SC-R11/snapshot.sql` | herdado de `main` (`f36cbb8`) | não (SELECT de permissões) |
| `docs/reports/evidence/GRAF-COM-B1-F3-SC/impacto-duplas-herdadas.sql` | herdado de `main` (`f36cbb8`) | não (SELECT somente-leitura) |
| `GRAF-COM-B1-FE-02-FIX-01/fix01-dev-after.tsv` | 1º commit da branch | não (contagem de `audit_log`; 0 sequências ≥40 caracteres, 0 hash bcrypt) |
| `GRAF-COM-B1-FE-02-FIX-01/fix01-linhas-antes-da-limpeza.tsv` | 1º commit da branch | não (ids de regra; nenhum valor longo) |
| `GRAF-COM-B1-FE-02-FIX-01/fix01-linhas-persistidas.tsv` | 1º commit da branch | não (dump de `item_cost_effect_rules`, 3 linhas) |

Esses 5 arquivos foram conferidos um a um: nenhum contém token, senha, hash ou
sequência longa que possa ser credencial (a varredura `R1`–`R5` também não acusa
nada neles). Ficaram como estão porque remover arquivo já versionado seria
alterar conteúdo herdado de `main`/do backup — fora do escopo desta tarefa.


Versionados nesta tarefa:

- `docs/reports/GRAF-COM-B2-MEDIDA-PRECO-RESPOSTA-01.md`;
- `docs/reports/GRAF-COM-B2-MEDIDA-PRECO-RESPOSTA-02.md`;
- `docs/reports/GRAF-SEG-HIGIENE-01-relatorio.md` (este relatório);
- `docs/reports/evidence/GRAF-SEG-HIGIENE-01/` (2 scripts + 4 saídas de varredura).

Os 2 relatórios de medição foram varridos antes do versionamento (regras `R1`–`R5`): **0 achados**.

---

## 6. Push e confirmação de que `main` não foi tocada

Push realizado **somente** da branch de backup, com `--force-with-lease` (a *lease* garante que o
remoto ainda estava em `e83279f`, o valor esperado; nenhuma outra ponta foi reescrita):

| Ref | Antes | Depois |
| --- | --- | --- |
| `backup/comercial-2026-11-30` (local) | `e83279f` | `f23b00d` (+ commit desta tarefa) |
| `origin/backup/comercial-2026-11-30` | `e83279f` | idem acima |
| `main` | `f36cbb8` | **`f36cbb8` (inalterada)** |
| `origin/main` | `f2af7b1` | **`f2af7b1` (inalterada)** |

Nenhum `push` foi feito para `main`/`origin/main`; nenhum merge, rebase ou cherry-pick entre
linhagens.

---

## 7. Ação manual obrigatória (fora do repositório)

A reescrita **remove** as credenciais da história do Git, mas **não** as invalida: os valores já
estiveram publicados em `origin/backup/comercial-2026-11-30` e podem ter sido copiados. A única
mitigação real é a **revogação** (§8). Esta tarefa não revoga tokens nem troca senhas — o
repositório não tem acesso aos ambientes dev/homologação.

---

## 8. Credenciais expostas e o que revogar

| # | Credencial | `personal_access_tokens.id` | Origem / ambiente | Ação |
| --- | --- | --- | --- | --- |
| 1 | token de sessão | **32787** | smoke `GRAF-COM-B1-FUNC-01` (usuário 38692, empresa 42725 — "FUNC-01 Admin Alfa") | revogar |
| 2 | token de sessão | **3817** | homologação `GRAF-COM-B1-FE-01-HOM-02` (usuário `admin@gpros-grafica.test`) | revogar |
| 3 | token de sessão | **3825** | homologação `GRAF-COM-B1-FE-01-HOM-02` (r1) | revogar |
| 4 | token de sessão | **3826** | homologação `GRAF-COM-B1-FE-01-HOM-02` (r2) | revogar |
| 5 | token de sessão | **4158** | homologação `GRAF-COM-B2-ORC-02-HOM-01` (`127.0.0.1:8090`) | revogar |
| 6 | **senha** do usuário `admin@gpros-grafica.test` (em claro e percent-encoded) | — | homologação (`hom-b1-fluxo`, `uxaceite01`) | **trocar a senha** |

O `id` **3845** citado no encargo pertence a outra sessão e **não** foi encontrado entre os
arquivos desta tarefa: é o token registrado como metadado em
`docs/reports/evidence/GRAF-COM-B1-FE-02-FIX-01/fix01-tokens-da-sessao.tsv` (agora ignorado pelo
Git) e mencionado em `docs/reports/GRAF-COM-B1-FE-02-relatorio.md` — o segredo em si **não** está
lá. Entra na mesma revogação.

Nenhum dos 7 achados tem indício de produção: todos são de `gpros-grafica.test`, `127.0.0.1` ou
`localhost`. **Se** algum dos ids acima existir em produção, o caso deve ser tratado como
incidente (revogação + troca de senha + revisão de `personal_access_tokens`).

Ordem recomendada: (1) revogar os ids e trocar a senha; (2) confirmar que a redação não quebrou
nenhuma automação que lia esses artefatos; (3) só então encerrar o assunto.

---

## 9. Pendências

| ID | Pendência | Observação |
| --- | --- | --- |
| `SEG-P01` | Revogar 32787/3817/3825/3826/4158/3845 e trocar a senha do usuário de teste (§8) | ação manual, fora do repositório — **bloqueia o encerramento** |
| `SEG-P02` | Commits antigos (`69a129c`, `e83279f`) seguem no **reflog local** e como objetos soltos no remoto | rodar `git reflog expire --expire=now --all && git gc --prune=now` quando não houver mais nada a recuperar; no GitHub os objetos tornam-se inacessíveis após o `force-push`, mas a revogação continua sendo a única garantia real |
| `SEG-P03` | Roteiros de QA continuam gravando a resposta crua do `POST /auth/login` | correção estrutural recomendada: mascarar `token`/`password` **na gravação**, não na revisão |
| `SEG-P04` | A varredura cobre arquivos de texto versionados, não prints (`.png`) | capturas de telas autenticadas podem conter dados de sessão |
| `SEG-P05` | Regras novas do `.gitignore` validadas só neste clone | conferir `git check-ignore` após um `clone` limpo |
| `SEG-P06` | 5 `.sql`/`.tsv` já versionados seguem versionados (2 herdados de `main`, 3 do 1º commit da branch) | nenhum tem credencial (conferido em §5); se a política passar a exigir **zero** dumps versionados, remover em tarefa própria, com `git rm --cached` e decisão sobre o histórico |

---

## 10. Declarações

- **Não** houve alteração de código de produto, migration, seeder, `composer.json`,
  `package.json`, configuração de infraestrutura ou `frontend/`.
- **Não** houve execução de migrations, suítes de teste, build ou deploy — nada executável mudou.
- Alterações desta tarefa: 7 arquivos de evidência redigidos (valor → `<redacted>`), `.gitignore`
  (+11 linhas), 2 relatórios de medição versionados e 6 arquivos novos em
  `docs/reports/evidence/GRAF-SEG-HIGIENE-01/`.
- Os 2 commits da branch foram refeitos a partir de `f36cbb8` preservando mensagem, autoria e
  datas; a única diferença de conteúdo são as 7 redações.
- `main` (`f36cbb8`) e `origin/main` (`f2af7b1`) **não** foram tocadas.
- Os valores dos segredos **não** aparecem neste relatório nem em nenhum arquivo versionado.

---

## 11. Verificação pós-push (o que está no remoto agora)

Push executado com lease explícita no valor antigo
(`--force-with-lease=backup/comercial-2026-11-30:e83279f3a9…`):

```
To https://github.com/douglasjones/grafica.git
 + e83279f...d1f5a7f backup/comercial-2026-11-30 -> backup/comercial-2026-11-30 (forced update)
```

| Ref | Antes do push | Depois do push |
| --- | --- | --- |
| `refs/heads/backup/comercial-2026-11-30` | `e83279f3a9…` | **`d1f5a7fc0d…`** |
| `refs/heads/main` | `f2af7b155a…` | **`f2af7b155a…` (inalterada)** |

Varredura feita **sobre o ref do remoto** (`origin/backup/comercial-2026-11-30`, após `fetch`):

```
revisao=origin/backup/comercial-2026-11-30
arquivos_versionados=2237 varridos=1751 binarios_ignorados=0 grandes_ignorados=0
arquivos_com_achado=0 achados=0
```

Três agulhas conferidas diretamente no remoto (`git grep -F -l … origin/backup/…`):
id `32787`, meio da senha e fragmento percent-encoded — **ausentes** nos três casos.

Estado local após tudo: `git status --porcelain` **vazio** (os `.sql`/`.tsv` de evidência passaram
a ser ignorados pelas regras novas, não aparecem nem como `??`).

**Pontas após o fechamento:** depois do `force-push` a branch recebeu apenas commits de
**documentação** (`38b7d02` — §11; `a117c76` — correção do alcance das regras de ignore; e o
commit que introduz este parágrafo), todos por *fast-forward*, sem novo `force-push` e sem tocar
em nada além deste relatório. Por isso a ponta não é fixada aqui — a verificação final é:

```
git ls-remote origin refs/heads/main refs/heads/backup/comercial-2026-11-30
```

| Ref | Hash | Situação |
| --- | --- | --- |
| `backup/comercial-2026-11-30` | = `origin/backup/comercial-2026-11-30` (conferido) | só recebeu commits de documentação desde o `force-push` |
| `main` | `f36cbb848186bdc257ee969bff7e29ab1555d57b` | **inalterada** do início ao fim |
| `origin/main` | `f2af7b155a34e6e81ced118adf7394024200e632` | **inalterada** do início ao fim |



