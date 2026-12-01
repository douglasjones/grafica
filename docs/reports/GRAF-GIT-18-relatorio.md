# GRAF-GIT-18 — Preparação documental de C1 (staging, sem commit)

**Fase:** GRAF-GIT-18 — preparação de staging dos documentos de `F4-HTTP-02`, `FIX-04` e `FIX-05`, já homologados e consolidados no commit `d699253`
**Data:** 10 de novembro de 2026
**Ambiente:** macOS (RODE NO MAC) · executor Cline + DeepSeek · skill `senior-fullstack-developer`
**Veredito:** **READY para homologação, com 1 critério de aceite não atendido** — o grupo documental está encenado, isolado e íntegro (12 arquivos, todos `A`), mas `git diff --cached --check` sai com **EXIT=2** por **3 avisos cosméticos** (`new blank line at EOF`) nos **próprios relatórios**, cuja correção exigiria **edição de conteúdo** — proibida por esta SPEC (§Restrições). Sem commit, push, reset, restore ou clean.

---

## 0. Controle da entrega

| Item | Valor |
| --- | --- |
| SPEC | `GRAF-GIT-18` — preparação documental de C1 (modalidade: preparação de staging, sem commit) |
| Branch / HEAD | `main` / `d6992536068f53d21681d5a8a461b5da7f3a3f7f` — **inalterado** |
| Arquivos encenados | **12** (3 relatórios + 9 evidências), todos `A` |
| Linhas / bytes encenados | **1.206 linhas** / **101.490 bytes** (99,1 KiB) |
| Arquivos deliberadamente **fora** do staging | **22** (18 `.log` ignorados + 4 por higiene de espaço em fim de linha) |
| `git diff --cached --check` | **EXIT=2** — 3 avisos `new blank line at EOF` (§6.1) |
| Alterações em `backend/`, `frontend/`, `AGENTS.md` | **0** encenadas; **0** modificadas por esta fase |
| Commit / push / deploy / build / suíte / migration | **nenhum** |
| Operações proibidas executadas | `git add -A`, `git add .`, `git add -f`, `reset`, `restore`, `clean`, `commit`, `push` — **nenhuma** |
| Arquivos apagados do disco | **0** |

---

## 1. Pré-condições verificadas (todas atendidas)

| # | Condição | Comando | Resultado |
| --- | --- | --- | --- |
| 1 | Branch e HEAD | `git rev-parse --abbrev-ref HEAD` · `git rev-parse HEAD` | `main` · `d6992536068f53d21681d5a8a461b5da7f3a3f7f` ✔ |
| 2 | Staging vazio | `git diff --cached --name-only \| wc -l` | `0` ✔ |
| 3 | Sem operação Git concorrente | `ls .git \| grep -iE 'index.lock\|MERGE_HEAD\|rebase\|CHERRY\|REVERT'` | nenhum ✔ |
| 4 | 11 arquivos de C1 no HEAD | `git show --stat d699253` | **11 arquivos**, `+2996 / −10` ✔ |
| 5 | Relatórios e evidências localizados | `ls` + `git ls-files` | 3 relatórios e 3 diretórios, todos **não rastreados** ✔ |

Os 11 arquivos de C1 confirmados no HEAD: `ItemCostRuleController.php` (+101), `ItemCostRulePresenter.php` (+135), `StoreItemCostRuleRequest.php` (+283), `UpdateItemCostRuleRequest.php` (+55), `Routes/api.php` (+24), `CostRuleValidator.php` (+18/−…), `ItemCostRuleService.php` (+685), `Support/ItemCostCodes.php` (+26/−…), `ItemConfigurationServiceTest.php` (±19), `ItemCostRuleHttpTest.php` (+1197) e `ItemCostRulePrecedenceConflictTest.php` (+463). **Nenhum STOP de pré-condição.**

---

## 2. Inventário (somente os três grupos autorizados)

| Grupo | Arquivos no disco | Encenados | Fora do staging |
| --- | --- | --- | --- |
| `GRAF-COM-B1-F4-HTTP-02-relatorio.md` | 1 | 1 | 0 |
| `GRAF-COM-B1-F4-FIX-04-relatorio.md` | 1 | 1 | 0 |
| `GRAF-COM-B1-F4-FIX-05-relatorio.md` | 1 | 1 | 0 |
| `evidence/GRAF-COM-B1-F4-HTTP-02/` | 15 | 2 | 13 (12 `.log` + `summary.txt`) |
| `evidence/GRAF-COM-B1-F4-FIX-04/` | 7 | 1 | 6 (6 `.log`) |
| `evidence/GRAF-COM-B1-F4-FIX-05/` | 9 | 6 | 3 (`patch` + 2 `.txt` de suíte) |
| **Total** | **34** | **12** | **22** |

Nenhum outro caminho do repositório foi inventariado; os **463 arquivos não rastreados** globais não foram tocados, conforme a restrição da SPEC.

---

## 3. Classificação (documentação permanente × evidência útil × artefato temporário)

**Permanente — os 3 relatórios de entrega.** São o registro contratual da fase: veredito, decisões, desvios declarados e pendências. Sem substituto; entram no versionamento integralmente.

**Evidência útil — 9 arquivos.** Curados e não voláteis: índices de evidência em Markdown (o que fica versionado quando o bruto é ignorado), estado do repositório da fase e as provas primárias que **não** são reprodutíveis depois (RED antes da correção, controles negativos, hash de restauração, validação final).

**Temporário / redundante — 22 arquivos.** (a) **18 `.log`** brutos, ignorados por `.gitignore:62` (`*.log`): não podem ser encenados sem `git add -f`, proibido; (b) **4 artefatos** com espaço em fim de linha, cuja transcrição fiel é incompatível com o gate de whitespace (§5.2).

---

## 4. Verificação de referências (contrato R6.2, testes, SHA do código consolidado)

### 4.1 Contrato `GRAF-COM-B1-ARQ-02` **R6.2** (arquivo rastreado, sem modificação pendente)

| Referência citada | Onde é citada | Verificação no contrato |
| --- | --- | --- |
| §5.6.6, linha 1552 (matriz de validação por `effect_type`) | `FIX-04` §1/§3; `FIX-05` §1 | **linha 1552 exata** — matriz `[R6.2]` com `value_material_id`/`value_resource_id` só por existência ✔ |
| `P-B1-17(a)` / `P-B1-17(b)` | `FIX-04` §Base e §2 | `§18`, linha 2772 — dívida (a) texto do docblock, (b) `remove_resource` sem valor ✔ |
| `§17.6` — `R6.2-1`…`R6.2-6` + achado `A-1` | `FIX-04` §1 | presente; `A-1` descreve exatamente o defeito corrigido ✔ |
| `§13.4` — `T-RL-15` | `FIX-04` | **linha 2321** ✔ (`T-RL-16` ainda **não** está no contrato: é a errata pendente `FIX-04-P04`, declarada no próprio relatório) |
| `§8.2` item 15 (`rule_precedence_duplicated`) | `FIX-05` §Base | conteúdo confirmado em **linha 1854** — o relatório cita `1851` (**desvio de +3**, observação **F-03**) ✔ |
| `§11.1` (`configuration.rule_precedence_duplicated` · 422) | `FIX-05` §Base | conteúdo confirmado em **linha 2141** — o relatório cita `2138` (**desvio de +3**, idem) ✔ |
| `§5.6` linha 1555 | `FIX-05` §Base | unicidade de `precedence` no item+versão, na região da linha 1558 ✔ |

Duas observações de leitura, **sem reescrita** (SPEC: não reescrever medições históricas):

- **F-01 — `F4-HTTP-02` declara como desvio o que a R6.2 já encerrou.** O relatório da F4 registra §5.6.6 (“insumo **usado pela versão**”) como desvio `P01`; a R6.2 **retirou** essa dimensão do contrato (linha 1552). O relatório descreve corretamente o contrato **vigente à época** — é história, não erro. Nenhuma linha foi alterada.
- **F-02 — `F4-HTTP-02` §8.2 afirma que os três logs de falha “estão versionados”**, mas `*.log` é ignorado por `.gitignore:62` (os arquivos existem no disco e **não** entram no commit). `FIX-04` e `FIX-05` tratam o mesmo fato com a redação correta (“`*.log` é gitignored; os números ficam no índice”). Registrado como errata documental sugerida (§9, `GIT-18-P02`).

### 4.2 Resultados de testes — consistência aritmética entre as três fases

| Medição | `F4-HTTP-02` | `FIX-04` | `FIX-05` | Delta verificado |
| --- | --- | --- | --- | --- |
| Suíte oficial — unit | 36 / 473 | 36 / 473 | 36 / 473 | 0 ✔ |
| Suíte oficial — feature | 386 / 7.012 | 388 / 7.067 | 391 / 7.104 | +2/+55 · +3/+37 ✔ |
| Suíte oficial — full | 422 / 7.485 | 424 / 7.540 | 427 / 7.577 | +2/+55 · +3/+37 ✔ |
| Artefato direcionado | 10 / 214 | 12 / 269 | 3 / 37 | `T-RL-15/16` · `T-RL-17/18/19` ✔ |

Os deltas fecham com a contagem de testes declarada em cada relatório (`+2` testes em `FIX-04`; `+3` em `FIX-05`, com 37 asserções somadas na `full`). **Nenhuma medição foi reescrita ou recalculada.**

### 4.3 SHA do código consolidado — conferência bloco a bloco contra o HEAD

| Arquivo | SHA-256 citado na evidência | `shasum -a 256` (working tree) | blob do HEAD | Situação |
| --- | --- | --- | --- | --- |
| `CostRuleValidator.php` | `538b5631…f5d1a67` (`FIX-04`) | `538b5631…f5d1a67` | idêntico | ✔ |
| `Support/Cost/ItemCostEffectApplier.php` | `1da51bc8…d5e6` (`FIX-04`) | `1da51bc8…d5e6` | idêntico | ✔ |
| `ItemCostRuleService.php` | `145dadc5…2e13923` (`FIX-05`) | `145dadc5…2e13923` | idêntico | ✔ |
| `ItemCostRuleHttpTest.php` | — | `400161ad…a5a79a69` | idêntico | ✔ |
| `ItemCostRulePrecedenceConflictTest.php` | — | `093b38fa…099b7c` | idêntico | ✔ |

Conclusão: **os três arquivos de código citados nas evidências estão byte a byte iguais ao que foi consolidado em `d699253`** — as evidências descrevem o código que está no HEAD, não um estado intermediário. Os relatórios, por fidelidade histórica, citam `544200d` como HEAD **do momento da entrega** (commit anterior à consolidação); `d699253` não é citado por nenhum deles, o que é esperado.

---

## 5. Grupo encenado (12 arquivos) e exclusões justificadas (22)

### 5.1 Incluídos no staging — todos por caminho individual

| # | Arquivo | Bytes | Linhas | Classificação | Justificativa |
| --- | --- | --- | --- | --- | --- |
| 1 | `docs/reports/GRAF-COM-B1-F4-HTTP-02-relatorio.md` | 28.382 | 212 | Permanente | Relatório da superfície HTTP `CB1-E10`; única fonte do desvio §5.6.6/`P01` e das 7 pendências |
| 2 | `docs/reports/GRAF-COM-B1-F4-FIX-04-relatorio.md` | 19.933 | 333 | Permanente | Relatório da correção `A-1` (`remove_resource`); registra `FIX-04-P01…P06` |
| 3 | `docs/reports/GRAF-COM-B1-F4-FIX-05-relatorio.md` | 20.005 | 285 | Permanente | Relatório da correção `P04` (corrida de `precedence`) |
| 4 | `evidence/…F4-HTTP-02/evidencias.md` | 4.896 | 84 | Evidência útil | Índice versionado; transcreve **todos** os números dos `.log` ignorados |
| 5 | `evidence/…F4-HTTP-02/f4http-02-git-status.txt` | 856 | 13 | Evidência útil | Inventário real da fase (3 `M` + 6 `??`) e `diff --stat` — não reprodutível depois |
| 6 | `evidence/…F4-FIX-04/FIX-04-evidencias.md` | 3.095 | 56 | Evidência útil | Único registro versionável da fase (os 6 brutos são `.log`) |
| 7 | `evidence/…F4-FIX-05/fix05-evidencias.md` | 2.984 | 29 | Evidência útil | Índice da fase, com a nota de que o bruto fica em `/tmp` |
| 8 | `evidence/…F4-FIX-05/fix05-red-antes-da-correcao.txt` | 9.598 | 84 | Evidência útil | **RED** antes da correção (`422` esperado × `500` recebido) — prova não reproduzível |
| 9 | `evidence/…F4-FIX-05/fix05-nc1-traducao-neutralizada.txt` | 10.460 | 88 | Evidência útil | **NC-1**: tradução neutralizada → `T-RL-17/18` voltam a `500` |
| 10 | `evidence/…F4-FIX-05/fix05-nc2-sem-nome-do-indice.txt` | 393 | 10 | Evidência útil | **NC-2**: `T-RL-19` prova a **estreiteza** da tradução |
| 11 | `evidence/…F4-FIX-05/fix05-sha256-servico.txt` | 483 | 3 | Evidência útil | Restauração provada por hash idêntico em 3 medições |
| 12 | `evidence/…F4-FIX-05/fix05-validacao-final.txt` | 405 | 9 | Evidência útil | Estado entregue: `php -l` limpo + `OK (3/37)` + `OK (31/485)` |
| | **Total** | **101.490** | **1.206** | | Nenhum arquivo acima de 30 KB |

### 5.2 Excluídos do staging — **sem apagar nada do disco**

**(a) 18 `.log` — ignorados por `.gitignore:62` (`*.log`).** Encená-los exigiria `git add -f`, expressamente proibido. Como os números já estão transcritos nos índices versionados, a exclusão não cria lacuna documental.

| Diretório | `.log` | Bytes |
| --- | --- | --- |
| `evidence/…F4-HTTP-02/` | 12 (`unit`, `feature`, `full`, `lint`, `targeted`, `targeted-after-restore`, `regression`, `nc1`, `nc2`, `nc3`, `suites-final`, `final-validation`) | 126.636 |
| `evidence/…F4-FIX-04/` | 6 (`artefato-completo`, `direcionado`, `nc1`, `nc2`, `regressao`, `suites`) | 2.823 |
| `evidence/…F4-FIX-05/` | 0 (os brutos ficam em `/tmp/p04/`, como o índice declara) | 0 |

**(b) 4 artefatos com espaço em fim de linha — higiene de whitespace.** `git diff --cached --check` os reprovaria; normalizá-los **falsificaria a transcrição bruta** de ferramenta e, no patch, **corromperia a semântica** do diff unificado (linha de contexto vazia é `" "`).

| Arquivo | Bytes | Espaço em fim de linha | Por que não entra |
| --- | --- | --- | --- |
| `…F4-HTTP-02/summary.txt` | 225 | 3 linhas (formato do `run-suites.sh`) | Números transcritos em `evidencias.md` §3 e no relatório §8.1 |
| `…F4-FIX-05/fix05-suites-oficiais.txt` | 341 | 3 linhas | Transcrito em `fix05-evidencias.md` (linha 18) |
| `…F4-FIX-05/fix05-suites-antes-do-desarme.txt` | 352 | 3 linhas | Explicado em `fix05-evidencias.md` (linha 19) |
| `…F4-FIX-05/fix05-item-cost-rule-service.patch` | 6.534 | 8 linhas (contexto `" "`) | **Redundante após `d699253`**: o delta se obtém por `git show`; o patch só existia porque o arquivo era *untracked* |

---

## 6. Verificações executadas

### 6.1 `git diff --cached --check` — **EXIT=2** (critério não atendido, causa cosmética)

```
docs/reports/GRAF-COM-B1-F4-FIX-04-relatorio.md:333: new blank line at EOF.
docs/reports/GRAF-COM-B1-F4-FIX-05-relatorio.md:285: new blank line at EOF.
docs/reports/GRAF-COM-B1-F4-HTTP-02-relatorio.md:212: new blank line at EOF.
EXIT=2
```

**Diagnóstico:** o único problema apontado é **uma linha em branco no fim de cada um dos três relatórios** — nenhum `trailing whitespace`, nenhum marcador de conflito, nenhum aviso nos 9 arquivos de evidência. A causa é a **convenção do repositório** para relatórios (parágrafo `*Fim do relatório.*` seguido de linha vazia): medido em `git ls-tree HEAD`, **62 dos 109** `docs/reports/*.md` já commitados terminam em `\n\n` (**57%**), e **20 dos 40** da série `GRAF-COM-B1` (50%). Não há `.gitattributes` no repositório e `core.whitespace` está no padrão — logo **não existe configuração legítima** que silencie o aviso sem tocar conteúdo.

**Conflito entre cláusulas da própria SPEC:** o critério exige `--check` com `EXIT=0`; a restrição proíbe **modificar conteúdo de arquivos**. Cumprir o critério exigiria remover **1 linha final por relatório** (sem efeito informacional, mas ainda alteração de arquivo). **A fase não alterou nenhum arquivo** e devolve a decisão (`GIT-18-P01`). Opções: **(a)** aceitar o desvio — 3 avisos cosméticos, coerentes com o histórico do diretório; **(b)** autorizar *trim* de 1 linha final em cada relatório numa rodada `GRAF-GIT-18-R1` (levaria a `EXIT=0`); **(c)** `.gitattributes` com `*.md whitespace=-blank-at-eof` — fora do escopo e com efeito global (não recomendado).

### 6.2 Demais verificações — todas aprovadas

| # | Verificação | Comando | Resultado |
| --- | --- | --- | --- |
| 1 | Lista encenada | `git diff --cached --name-status` | **12 linhas, todas `A`** — nenhuma `M`, `D` ou `R` ✔ |
| 2 | Nada fora de `docs/reports/` | `git diff --cached --name-only \| grep -v '^docs/reports/'` | **0** ✔ |
| 3 | Nenhum `backend/`, `frontend/`, `AGENTS.md` | `… \| grep -cE '(^AGENTS\.md\|^backend/\|^frontend/)'` | **0** ✔ |
| 4 | Índice × working tree sincronizados | `git diff --name-only -- docs/reports/` | **0** — nenhuma diferença não encenada ✔ |
| 5 | Integridade do conteúdo encenado | `git ls-files -s` (blob SHA-1) × `git hash-object` | **12/12 `SYNC`** ✔ |
| 6 | Nenhum arquivo volumoso | `stat -f%z` | maior **28.382 B**; total **101.490 B** ✔ |
| 7 | HEAD e branch inalterados | `git rev-parse HEAD` / `--abbrev-ref` | `main` / `d699253…` — idêntico ao início ✔ |
| 8 | Nenhum commit criado | `git log -1` | `d699253…` (*C1*) — inalterado ✔ |
| 9 | Herança preservada | `git status --porcelain` | **182** herdadas (`M`/`??`) intactas + **12** `A` desta fase = **194** no momento da validação (hoje **195**, pois este relatório é um `??` novo — ver `GIT-18-P05`) ✔ |
| 10 | Nenhum arquivo removido | `git status` (nenhum `D`) | **0** exclusões ✔ |

**Nota metodológica:** o gate de `--check` foi **medido antes de tocar no índice real**, com `GIT_INDEX_FILE=/tmp/git18-idx2` (índice descartável) sobre as mesmas 12 entradas; a medição no índice real (§6.1) é **idêntica** — mesma contagem, mesmas linhas, mesmo `EXIT=2`. Nenhuma escrita especulativa no índice de trabalho.

---

## 7. Segurança e contenção

| Item | Resultado |
| --- | --- |
| Credenciais, tokens, chaves, senhas | **0** — as únicas ocorrências de “token”/“password” são nomes de middleware (`EnsureModulePermission`) e prosa técnica; nenhum valor |
| Dados pessoais (e-mail, CPF, telefone, endereço) | **0** |
| Caminhos absolutos de host | 2 ocorrências em `fix05-sha256-servico.txt` (`/Volumes/MACWORK/...`) — **precedente versionado** (`GRAF-BASE-04.C1.H02/h02-qa.json`, `F3-SC-R15/docker-compose.r15.yml`); não identificam usuário nem host |
| Stack traces | `fix05-red`/`nc1`/`nc2` contêm caminhos de container (`/var/www/html/…`) e IDs de fixture (`57515`, `50688`, `47273`) — dados do banco de testes, sem valor de produção |
| Duplicata de relatório | **0** — cada nome existe uma única vez |
| Redundância de evidência | Só o `.patch` (§5.2b), excluído por isso |
| Operações proibidas | `add -A`, `add .`, `add -f`, `reset`, `restore`, `clean`, `commit`, `push`: **nenhuma executada** |
| Arquivos apagados/movidos | **0** |

---

## 8. Veredito

**READY para homologação — grupo documental de C1 encenado e isolado**, com **1 ressalva bloqueante de aceite formal**:

- **O que está pronto:** 12 arquivos encenados por caminho individual (3 relatórios + 9 evidências), **todos `A`**, **101.490 B / 1.206 linhas**; nenhum caminho fora de `docs/reports/`; nenhum `backend/`, `frontend/` ou `AGENTS.md`; nenhuma entrada herdada tocada (**182** intactas); índice e working tree **sincronizados** (`SYNC` 12/12); HEAD e branch **inalterados**; **sem commit nem push**. As referências contratuais (R6.2: §5.6.6 linha 1552, §13.4 `T-RL-15` linha 2321, §17.6, `P-B1-17`), os resultados de testes (deltas aritmeticamente fechados) e os SHA do código consolidado (`CostRuleValidator`, `ItemCostEffectApplier`, `ItemCostRuleService` = HEAD) foram **verificados um a um**.
- **Ressalva:** `git diff --cached --check` = **EXIT=2** por 3 avisos `new blank line at EOF` **nos próprios relatórios** — padrão de **62 dos 109** relatórios já commitados (57%); corrigir exigiria **editar conteúdo**, proibido nesta SPEC. Decisão do Gerente em `GIT-18-P01`.

O commit **não** foi executado, conforme a SPEC. Nada foi publicado.

---

## 9. Pendências

| ID | Descrição | Bloqueia? |
| --- | --- | --- |
| `GIT-18-P01` | Decidir sobre `--check` = `EXIT=2`: (a) aceitar como desvio declarado, (b) autorizar *trim* de 1 linha final nos 3 relatórios (`GRAF-GIT-18-R1`), (c) `.gitattributes` (não recomendado) | **Sim** (aceite formal) |
| `GIT-18-P02` | Errata documental em `F4-HTTP-02-relatorio.md` §8.2 (afirma que os 3 `.log` de falha “estão versionados”; são gitignored) — exigiria autorização de reescrita, vedada nesta fase | Não (cosmético) |
| `GIT-18-P03` | `F4-HTTP-02` cita `544200d` como HEAD da entrega; a consolidação ocorreu em `d699253`. Registro histórico correto, sem ação | Não |
| `GIT-18-P04` | Desvio de **+3 linhas** nas citações `§8.2` (1851→1854) e `§11.1` (2138→2141) do `FIX-05`; conteúdo confirmado | Não |
| `GIT-18-P05` | Este relatório (`docs/reports/GRAF-GIT-18-relatorio.md`) **não foi encenado** — está fora do inventário declarado na SPEC. Para incluí-lo: `git add docs/reports/GRAF-GIT-18-relatorio.md` | Não |
| `GIT-18-P06` | Os 4 artefatos excluídos por higiene (§5.2b) permanecem no disco, não versionados; os números estão nos índices | Não |
| `GIT-18-P07` | Working tree ainda com **182** entradas herdadas (`12 M` + `170 ??`) de fases anteriores — separar o commit | Não (fora do escopo) |

---

## 10. Declarações

1. **Nenhum** arquivo de código de produto, teste, migration, seeder, dependência ou configuração foi criado, alterado ou removido.
2. **Nenhum** arquivo de `frontend/`, `backend/` ou `AGENTS.md` foi encenado.
3. **Nenhum** conteúdo de relatório ou evidência foi reescrito, normalizado ou “corrigido” — inclusive os desvios `F-01`/`F-02`/`F-03`, que ficam registrados como observação.
4. **Nenhum** arquivo foi apagado do disco; as exclusões do staging são apenas de indexação.
5. **Nenhum** `git add -A`, `git add .`, `git add -f`, `reset`, `restore`, `clean`, `commit` ou `push` foi executado.
6. **Nenhuma** suíte, build ou lint foi executada nesta fase — nada executável mudou; os números do §4.2 são os **medidos nas fases de origem** e apenas conferidos quanto à consistência aritmética.
7. O índice real foi tocado **exclusivamente** pelos 12 `git add` de caminho individual; toda medição exploratória usou índice descartável em `/tmp`.

*Fim do relatório.*
