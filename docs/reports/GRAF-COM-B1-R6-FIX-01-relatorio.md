# GRAF-COM-B1-R6-FIX-01 — Relatório de entrega (**R6.1: encerramento de `R6-S01`**, entrega documental)

**Tipo:** correção contratual pontual (documentação apenas; nenhum código de produto, migration, dependência, teste ou `frontend/`; nenhum commit)
**Data:** 10 de novembro de 2026
**Documento alterado:** `docs/reports/GRAF-COM-B1-ARQ-02.md` (**R6.1** vigente)
**Veredito:** **CONCLUÍDO — `R6-S01`/`P-B1-15` encerradas com o código `configuration.reference_not_found` (404, L2); propagado em 20 seções, `T-RL-14` reescrito sem alterar contagem (67/62/18) e nenhum STOP novo.**

---

## 0. Controle do relatório

| Item | Valor |
| --- | --- |
| SPEC | `GRAF-COM-B1-R6-FIX-01` |
| STOP de origem | `R6-S01` (§15.2.1/§15.4/§18 da R6) = `P-B1-15` — o `404` de **referência** não resolvida na escrita de regra não tinha `code` no catálogo homologado |
| Decisão aplicada | **`configuration.reference_not_found`** — HTTP **404**, camada **L2** (escrita de regra), mensagem fixa **“Referência não encontrada.”** |
| Arquivo alterado | **1** — `docs/reports/GRAF-COM-B1-ARQ-02.md` (`git diff --numstat` = **+392 / −44**, dos quais **+326/−40** são a R6 herdada e não commitada ⇒ delta da R6.1 = **+66/−4**) |
| Arquivo criado | **1** — este relatório |
| Código de produto (`backend/`) | **0** arquivos (`git status --porcelain backend` = **0**) |
| `frontend/` | **0** arquivos desta revisão (as **18** entradas são herdadas) |
| Migration / seeder / dependência / teste | **nenhum** |
| Suíte, build, lint | **nenhum executado** — nada executável mudou (§8) |
| Commit / push / deploy | **nenhum** |
| Documento após a edição | **2.881** linhas, **130** títulos (a R6 tinha **129**; o acréscimo é a subseção **§17.5**) |

---

## 1. Veredito em uma frase

O Gerente respondeu o STOP `R6-S01` com **um código de erro próprio**; a R6.1 o gravou no catálogo de L2 (§11.1), na tabela de validação (§8.2 linha 18), no exemplo de resposta (§11.3), na matriz de isolamento (§8.6) e no teste que o trava (`T-RL-14`), **sem** criar constante em `ItemCostCodes`, **sem** tocar o `CostRuleValidator` e **sem** reabrir nenhuma das dez decisões `D-0`…`D-9`.

---

## 2. Pré-condições verificadas antes de qualquer edição

| Item | Verificação | Resultado |
| --- | --- | --- |
| Branch | `git rev-parse --abbrev-ref HEAD` | `main` |
| HEAD | `git rev-parse HEAD` | `544200d66d62b0676246916f5d316a5aa66ec861` |
| `backend/` limpo | `git status --porcelain backend \| wc -l` | **0** |
| `frontend/` intocado nesta rodada | `git status --porcelain frontend \| wc -l` | **18** — todas **herdadas** |
| Árvore suja (herdada) | `git status --porcelain \| wc -l` | **183** — a R6.1 altera **1** arquivo (`M docs/reports/GRAF-COM-B1-ARQ-02.md`) |
| `ItemCostCodes` sem os dois códigos novos | leitura do arquivo (214 linhas) | **16** códigos; `grep -c 'rule_not_found\|reference_not_found'` = **0** ⇒ os dois são **contrato**, não código |
| Rotas de regra | `grep -c 'cost-rules' backend/app/Modules/Commercial/Routes/api.php` | **0** — a superfície continua não implementada (F4) |
| Documento-base | `wc -l` ao final | **2.881** linhas |

---

## 3. A decisão da R6.1 (o que foi acrescentado ao contrato)

| # | Item | Definição |
| --- | --- | --- |
| **`R6.1-1`** | **código** | `configuration.reference_not_found` — **404**, camada **L2**, mensagem **“Referência não encontrada.”** (§11.1) |
| **`R6.1-2`** | **aplicação** | `technical_sheet_version_id`, `value_material_id`, `value_resource_id` **inexistentes**, **de outra empresa** ou **não resolvíveis na versão informada** (§5.6.6) |
| **`R6.1-3`** | **indistinguibilidade** | referência inexistente **e** estrangeira respondem **o mesmo corpo**: mesmo `code`, HTTP, `message` e âncora de `errors` (o campo do payload). Nenhum id, contagem ou existência de registro alheio na resposta |
| **`R6.1-4`** | **fronteira de sujeito** | **não** substitui `configuration.rule_not_found` (`D-2`, a regra por `{id}`) nem `configuration.rule_target_foreign` (`D-5`, alvo estrutural) — STOP 16 (§15.4) |
| **`R6.1-5`** | **teste** | `T-RL-14` **reescrito** (§13.4): referência inexistente **e** estrangeira sob resposta indistinguível + alvo fora da versão em `422`. **Uma** linha, contagem intacta |
| **`R6.1-6`** | **rastreabilidade** | `P-B1-15` **encerrada** (§18); `R6-S01` vira **histórico**; o gate da F4 (§10.3/§19) perde a condição “`R6-S01` respondida” |

---

## 4. Propagação — seção por seção (medida com `awk` sobre o arquivo final)

| Seção | O que recebeu | Natureza |
| --- | --- | --- |
| **Cabeçalho / §0** | linha 4 cita a SPEC `R6-FIX-01`; “Revisão vigente = **R6.1**”; linha 19 declara **sem pendência de contrato remanescente**; §0.6 ganha a linha `R6.1` (histórico) e o parágrafo “[R6.1] O que a R6.1 preserva da R6” | controle do documento |
| **§5.6.2** | `POST` — `technical_sheet_version_id`/`value_material_id`/`value_resource_id` passam a citar o `code` do `404` | payload |
| **§5.6.6** | tabela alvo × referência com código nas duas colunas; `D-6` deixa de citar `R6-S01` e cita `configuration.reference_not_found` | decisão `D-6` |
| **§5.6.9** | etapa **4** (escopo por consulta) nomeia os dois `code`s; nota nova: `ItemCostCodes` tem **16** códigos hoje e passa a **18** na F4 (as duas constantes nascem lá, sem tocar o validador) | sequência de escrita |
| **§8.2** | **linha 18** nova (404, `configuration.reference_not_found`, `D-6`) + nota de indistinguibilidade na tabela de notas | catálogo de validação |
| **§8.6** | linha “Referência da regra de outra empresa” → `404` com o `code`, sem expor id nem existência | isolamento multiempresa |
| **§10.3** | linha da F4: a condição “`R6-S01` respondida” está **cumprida** | gate de implementação |
| **§11.1** | **entrada no catálogo** (404, L2, “Referência não encontrada.”) + tabela nova de **aplicação, HTTP/camada, mensagem, segurança multiempresa, fronteira de sujeito, alvo estrutural e estado da implementação** | catálogo de erros L2 |
| **§11.3** | o `404` de referência segue o mesmo formato de resposta e é **indistinguível por construção** | formato de erro |
| **§13.4** | `T-RL-14` **reescrito** (duas famílias de `code` na mesma linha) | matriz de testes |
| **§13.10** | nota “[R6.1] A R6.1 não altera nenhuma contagem” — 18 na F4, 67 no total, 62 novos, soma conferida | contagem de aceite |
| **§15.2.1** | linha `D-6` aponta o `code`; nota “`R6-S01` — encerrada na R6.1” | decisões consolidadas |
| **§15.3 / §15.4 / §15.5** | pendências sem `R6-S01`; **STOP 14** reescrito (código novo fora do catálogo / `422` a referência estrangeira) + **STOP 16** novo (fronteira de sujeito); estado do repositório declarado | governança |
| **§17.5 (novo)** | “Encerramento de `R6-S01`” com `R6.1-1`…`R6.1-6` | rastreabilidade |
| **§18** | `P-B1-15` **ENCERRADA**; o registro passa a **15** pendências vivas (`P-B1-01`…`P-B1-14`, `P-B1-16`) | pendências |
| **§19** | gate da F4 sem a condição pendente e com a obrigação nova (emitir o `code` sem distinguir inexistente de estrangeiro) | sequência |
| **§20.1** | critérios **29–31** novos | aceite da revisão |
| **§21** | declaração: **1** código ao catálogo, **1** linha a §8.2, nenhum arquivo de produto | ausência de implementação |
| **Anexo B.1** | título passa a `[R1]/[R2]/[R5]/[R6]/[R6.1]` e recebe as linhas `[R6.1]` | rastreabilidade documental |

---

## 5. Segurança multiempresa — por que `404` e por que o mesmo corpo

| Cenário | Antes da R6.1 | Depois da R6.1 |
| --- | --- | --- |
| referência **inexistente** | `404` **sem** `code` no catálogo | `404 configuration.reference_not_found` |
| referência de **outra empresa** | `404` **sem** `code` no catálogo | `404 configuration.reference_not_found` — **corpo idêntico** |

O ponto não é o status (já era `404` desde a R6): é que **o identificador do erro não podia distinguir os dois casos**. `422` foi explicitamente descartado porque confirmaria a existência do id alheio (enumeração entre tenants); um `code` exclusivo para “estrangeira” faria o mesmo por outra via. A mensagem é uma **string fixa** — sem interpolar id, campo, empresa ou causa — e `errors` ancora no **nome do campo do payload**, que é o mesmo nos dois cenários (§11.1, §11.3, `T-RL-14`).

---

## 6. Fronteira de sujeito — quatro códigos, quatro sujeitos

| `code` | Sujeito | HTTP | Origem da decisão |
| --- | --- | --- | --- |
| `configuration.item_not_found` | o **item** do escopo | 404 | §8.2 linha 1 (já existia) |
| `configuration.rule_not_found` | a **regra** por `{id}` (leitura/escrita) | 404 | **R6**, `D-2` (§8.2 linha 17) |
| `configuration.reference_not_found` | a **referência** que a regra aponta | 404 | **R6.1**, `D-6` (§8.2 linha 18) |
| `configuration.rule_target_foreign` | o **alvo estrutural** fora da versão | 422 | `D-5` (§8.2 linha 11) — **não** muda |

O **STOP 16** (§15.4) existe exatamente para impedir que a implementação use `reference_not_found` para a regra ou para o alvo — são sujeitos distintos e a mensagem de um não serve para o outro.

---

## 7. O que a R6.1 **não** mudou (verificado no arquivo)

| Item | Verificação | Resultado |
| --- | --- | --- |
| Decisões `D-0`…`D-9` | leitura das linhas de `D-6` em §5.6.6/§15.2.1 | **nenhuma reaberta** — só `D-6` passou de “código pendente” a “código definido” |
| Contagem da matriz | §13.10 + soma 8+18+10+11+9+6+5 | **67** linhas / **62** novos / **18** na F4 — **idêntico** à R6 |
| Linhas de teste | `T-RL-14` | **reescrito**, não acrescentado; nenhuma renumeração |
| Códigos de §11.1/§11.2 | catálogo completo | nenhum renomeado, removido ou com HTTP/camada alterados |
| `ItemCostCodes` | leitura do arquivo (**16** códigos, 214 linhas) | **intocado** — nem `rule_not_found` nem `reference_not_found` existem em código |
| `CostRuleValidator` | leitura | **intocado** — a checagem de referência é da **superfície** (etapa 4 de §5.6.9), antes de `validate()` |
| `409 rule_conflict` | §4.13.2/§8.2 | continua **exclusivo da avaliação** (`D-7`) |
| Erratas `C-1`/`C-2`/`C-3` | §17.4 | preservadas como na R6 |
| Fases F5/F6/F7 e tela B2 | §10.3/§18/§19 | **não** antecipadas; `P-B1-16` (`CB1-E09`/`CB1-E11`) segue fora da F4 |

---

## 8. Validação executada (somente leitura sobre o documento)

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Ocorrências do código novo | `grep -c` / `grep -o \| wc -l` | **43 linhas** / **48 menções** |
| Distribuição por seção | `awk` (heading mais próximo de cada ocorrência) | §0 **7**, §5.6.2 **1**, §5.6.6 **4**, §5.6.9 **2**, §8.2 **2**, §8.6 **1**, §10.3 **1**, §11.1 **2**, §11.3 **2**, §13.4 **2**, §13.10 **1**, §15.2.1 **3**, §15.3 **2**, §15.4 **2**, §15.5 **1**, §17.5 **2**, §18 **2**, §19 **2**, §20.1 **2**, §21 **1**, Anexo B.1 **2** |
| Coerência §8.2 ↔ §11.1 | leitura das duas linhas | `404` e a **mesma string** nos dois pontos; a **camada L2** e a mensagem pt-BR são declaradas em **§11.1** (fonte única do catálogo); ambas citam `D-6` e a R6.1 |
| `R6-S01` sem uso como pendência | `grep -n 'R6-S01'` | **todas** as ocorrências em contexto de **encerramento/histórico** (§0, §15.2.1, §17.5, §18, §19, §20.1, §21) |
| Contagem de títulos | `grep -c '^#\{1,3\} '` | **130** (R6: **129**) — o acréscimo é a subseção **§17.5** |
| Integridade das tabelas editadas | leitura de §5.6.2/§5.6.6/§5.6.9/§8.2/§8.6/§11.1/§11.3/§13.4/§15.4/§17.5/§18/§19/§20.1/Anexo B.1 | número de células igual ao do cabeçalho em cada tabela |
| Coerências herdadas corrigidas na passagem | leitura | nota de §13.4 (`[R5]` dizia “permanece 61”) anotada com “**[R6]** passou a **67**”; §0.6 e §5.6.9 explicitam que **16 → 18** constantes só na F4 |
| Árvore de trabalho | `git status --porcelain` | **184** entradas — **182 herdadas** + **1** `M` desta revisão (`GRAF-COM-B1-ARQ-02.md`) + **1** `??` (este relatório) |
| `backend/` | `git status --porcelain backend` | **0** |

**Limite declarado:** a conferência é **documental** (leitura + `grep`/`awk`). Não existe suíte para Markdown e nenhuma foi inventada; o que era executável permaneceu intocado, logo não há regressão possível por esta revisão.

---

## 9. Declaração de ausência de implementação

| Item | Estado |
| --- | --- |
| Código de produto (`backend/`, `frontend/`) | **nenhum** |
| Constante criada em `ItemCostCodes` | **nenhuma** — `configuration.reference_not_found` entra na **F4** (§5.6.9) |
| Migration / seeder / rota / permissão / model | **nenhum** |
| Dependência nova | **nenhuma** |
| Teste criado / alterado | **nenhum** — `T-RL-14` foi reescrito **no contrato** (§13.4), não em arquivo de teste |
| Suíte / build / lint / roteiro | **nenhum executado** |
| Commit / push / deploy | **nenhum** |

**[FATO]** Esta revisão altera **um** arquivo Markdown. Nada do que já estava verde pode ter regredido por causa dela, e a implementação do B1 **não foi iniciada**: a **F4-HTTP** continua parada até a homologação desta R6.1 **e** a autorização específica da fase (§10.3).

---

## 10. Pendências e próximo passo

| ID | Pendência | Bloqueia? |
| --- | --- | --- |
| **R6.1-P01** | **Homologação da R6.1** pelo Gerente — é o que fecha o ciclo aberto pelo STOP `R6-S01` | **sim** (gate da F4, §10.3) |
| **R6.1-P02** | **Autorização específica da F4** — a homologação não autoriza execução por si só (§10.3) | **sim** |
| **R6.1-P03** | Na F4: criar as **duas** constantes (`RULE_NOT_FOUND`, `REFERENCE_NOT_FOUND`) com `STATUSES`/`MESSAGES`, emitir o `404` **indistinguível** e executar `T-RL-14` na forma reescrita | — (escopo da fase) |
| **R6.1-P04** | `D-B1-10` (F5), `D-B1-11` (`add_stage`) e `D-B1-12` (F6) continuam **abertas** e **não** bloqueiam F1–F4 | não (para F4) |
| **R6.1-P05** | `CB1-E09`/`CB1-E11` seguem como dependência de **tela** (`P-B1-16`) — não entram na F4 | não (para o contrato) |
| **R6.1-P06** | Working tree com **184** entradas não commitadas (**182** herdadas + os **2** arquivos desta revisão): separar o commit por entrega antes de publicar | não (processo) |

**Próximo passo único:** aguardar a homologação da R6.1 (`R6.1-P01`) e a autorização da F4 (`R6.1-P02`). **Não** iniciar a F4-HTTP por conta desta revisão.
