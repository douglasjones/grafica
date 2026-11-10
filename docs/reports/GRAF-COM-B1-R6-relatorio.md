# GRAF-COM-B1-R6 — Relatório de entrega (**contrato consolidado, 1 STOP**)

**Fase:** R6 do contrato `GRAF-COM-B1-ARQ-02` — consolidação das decisões `D-0`…`D-9` da `GRAF-COM-B1-F4-HTTP-01` no contrato HTTP de regras de custo (`CB1-E10`)
**Data:** 10 de novembro de 2026
**Branch / HEAD:** `main` / `544200d66d62b0676246916f5d316a5aa66ec861` (inalterado)
**Veredito:** **CONCLUÍDO como documento / READY para homologação**, com **1 STOP** devolvido ao Gerente (`R6-S01`, código do `404` de referência estrangeira na escrita) e **2 pendências novas** (`P-B1-15` = o STOP; `P-B1-16` = dependências `CB1-E09`/`CB1-E11` da tela B2). **Nenhuma** linha de código, teste, rota, request, presenter, migration, dependência ou `frontend/` foi tocada.

---

## 0. Controle da entrega

| Item | Valor |
| --- | --- |
| SPEC | `GRAF-COM-B1-R6` |
| Entrada | `docs/reports/GRAF-COM-B1-F4-HTTP-01-relatorio.md` (§10 lacunas `D-0`…`D-9`; §11 decisões; §12 contradições `C-1`/`C-2`/`C-3`) + `GRAF-COM-B1-ARQ-02.md` R5 + código real de `Modules/Commercial` |
| Arquivo alterado | **1** — `docs/reports/GRAF-COM-B1-ARQ-02.md` (**+326 / −40**) |
| Arquivo criado | **2** — este relatório e `docs/reports/evidence/GRAF-COM-B1-R6/check_tables.py` (verificador estrutural) |
| Código de produto (`backend/`) | **0** arquivos (`git status --porcelain backend` = **0**) |
| `frontend/` | **0** arquivos desta revisão (as **18** entradas do `git status` são herdadas) |
| Migration / seeder / dependência | **nenhuma** |
| Suíte, build, lint | **nenhum** — nada executável mudou (§8) |
| Commit / push / deploy | **nenhum** |
| Descoberta | `codegraph_explore` (MCP, chamado primeiro, 48 símbolos / 5 arquivos) + leitura direta de `CostRuleValidator` (722 linhas), `ItemCostEffectApplier`, `ItemCostCodes`, `CostRuleVocabulary`, `ItemCostEffectRule`, `ItemConfigurationController`, `ItemConfigurationException` e `Modules/Commercial/Routes/api.php` |

---

## 1. Veredito em uma frase

As **dez lacunas** que pararam a `F4-HTTP-01` estão **nove fechadas** por decisão de contrato escrita na §5.6 — cada uma com teste que a trava (`T-RL-09`…`T-RL-14`) — e **uma** devolvida ao Gerente porque exigiria **código de erro novo fora do catálogo homologado**: o `404` de referência (`technical_sheet_version_id`, `value_material_id`, `value_resource_id`) de outra empresa, registrado como **`R6-S01`**. Com isso a **F4** deixa de estar bloqueada por ambiguidade contratual e passa a depender apenas de **autorização de fase** (§10.3) e da resposta a `R6-S01` — que afeta o **texto de erro** de um caso de borda, não o desenho da superfície.

**[FATO] O que mudou no documento:** `CB1-E10` saiu de uma tabela de **seis linhas** (§5.6 da R5) para um **contrato completo** em dez subseções (§5.6.0…§5.6.9); o catálogo ganhou **um** código (`configuration.rule_not_found`, 404); `configuration.rule_conflict` foi **reclassificado** de erro de escrita para erro de **avaliação**; e a matriz cresceu **seis** linhas, todas na F4 (61 → **67**).

---

## 2. Pré-condições verificadas antes de qualquer edição

| Item | Comando | Resultado |
| --- | --- | --- |
| Branch | `git rev-parse --abbrev-ref HEAD` | `main` |
| HEAD | `git rev-parse HEAD` | `544200d66d62b0676246916f5d316a5aa66ec861` |
| `backend/` limpo | `git status --porcelain backend \| wc -l` | **0** |
| `frontend/` intocado nesta rodada | `git status --porcelain frontend \| wc -l` | **18** — todas **herdadas** (fichas técnicas R13 F2/F3 e super-agent) |
| Rotas de regra ainda ausentes | `grep -rn 'cost-rules' backend/app/Modules/Commercial/Routes/api.php \| wc -l` | **0** |
| `ItemCostCodes` intacto | `grep -c 'cost_rules' …/Support/ItemCostCodes.php` | **0** — nenhuma constante nova; o catálogo novo é **proposta** de contrato (§11.1) |
| Documento-base | `wc -l docs/reports/GRAF-COM-B1-ARQ-02.md` | **2.819** linhas, **151** títulos |

**[INFERÊNCIA]** A conferência de que `backend/` está **vazio** no `git status` é o que torna este relatório verificável: a afirmação “não alterei código” é conferível com um comando, não com confiança.

---

## 3. As dez decisões consolidadas (`D-0`…`D-9`)

| ID | Lacuna (relatório `F4-HTTP-01`) | Resposta consolidada na R6 | Seção | Teste que trava |
| --- | --- | --- | --- | --- |
| **`D-0`** | escrita de regra sem gate de aprovação no produto | **A/B/C classifica ferramenta de agente**, não pessoa. O **gestor humano** com `commercial.cost_rules` escreve **direto** (`201`/`200`) com permissão + auditoria (`origin = api`); o **agente** segue **B** e fica **`deny`** até existir `AutonomyPolicy`, que **não** é escopo da F4 | §5.6.1 | §5.6.1 (tabela de atores) + §13.6 |
| **`D-1`** | origem do `technical_sheet_version_id` | **vem do corpo e é validado no servidor**: a regra é **por versão** (`D-B1-04`/`D-B1-09`); derivá-la faria toda regra apontar para a versão ativa de amanhã | §5.6.2 | T-RL-13 |
| **`D-2`** | `404` de regra sem código no catálogo | novo **`configuration.rule_not_found`** (404, L2), por `{id}`, distinto de `configuration.not_found` (configuração ≠ regra) | §8.2 linha 17, §11.1 | T-RL-13 |
| **`D-3`** | semântica do `PUT` com 23 colunas condicionais | **substituição integral**: campo opcional omitido ⇒ `null`; `code`, `catalog_item_id` e `technical_sheet_version_id` **imutáveis** (`422` na camada 1) | §5.6.3 | T-RL-12 |
| **`D-4`** | `option_ids` fora do payload normalizado | `option_ids` lido do **payload original**, pivot gravado **na mesma transação**; obrigatório em `attribute_option_in`; no `PUT`, conjunto **substituído** | §5.6.4 | T-RL-11 |
| **`D-5`** | pertença de alvo na escrita | a **superfície** confere `company_id` + alvo na versão **antes** de `validate()`; `CostRuleValidator` continua **só de forma** (docblock `:32-38` preservado) | §5.6.6 | T-RL-14 |
| **`D-6`** | insumo/versão de outra empresa | **`404`** (não revela existência entre tenants; `422` confirmaria o id alheio) — **código pendente** ⇒ **`R6-S01`** | §5.6.6 | T-RL-14 (parte da própria empresa) |
| **`D-7`** | `409 rule_conflict` no cadastro | o `409` é **da avaliação** (`ItemCostEffectApplier::assertNoConflict`, `:946`/`:965`); `POST`/`PUT` **nunca** respondem `409` | §5.6.7 | T-RL-05 (avaliação) |
| **`D-8`** | `is_active` | fora do `POST`/`PUT`: nasce `true`, é preservado no `PUT` e **rejeitado** no corpo (`422`); ligar/desligar é `CB1-E11` | §5.6.5 | T-RL-10 |
| **`D-9`** | campos de `data`, `201`/`200`, chaves desconhecidas | **whitelist fechada** no `*Request` (chave desconhecida ⇒ `422` **sem** `code`); `data` **flat** com objetos resumidos; `201` + `message` no `POST`, `200` + `message` no `PUT` | §5.6.2 | T-RL-09, T-RL-10 |

**[FATO] Três fatos de código que a consolidação converteu em contrato** (medidos, não supostos):

1. `CostRuleValidator::normalized()` percorre `self::COLUMNS` (`:611-625`) e **descarta em silêncio** chave fora da lista → a whitelist tem de existir na **camada 1** (`*Request`), não no validador (`D-9`).
2. `assertPrecedenceAvailable` (`:566-570`) e a checagem de pertença da condição fazem **`return` cedo** quando `company_id`/`catalog_item_id`/`technical_sheet_version_id` faltam no payload → a superfície **injeta** `company_id` do `company.context` **antes** de `validate()`, senão unicidade de `precedence` e pertença de condição **não** são verificadas (`T-RL-09`).
3. `normalized()` **não devolve** `option_ids` (docblock `:601-602`) → a superfície lê do **payload original**; reusar `normalized()` salvaria a regra **sem** o conjunto, em silêncio (`T-RL-11`).

---

## 4. O contrato resultante — `§5.6` (`CB1-E10`), linha 1.392

| Subseção | O que fixa |
| --- | --- |
| **§5.6.0** Escopo do recurso | o recurso é a **regra de efeito de custo** por **item × versão**; sem `DELETE` (encerramento por status, `CB1-E11`) |
| **§5.6.1** Autoridade de escrita (`D-0`) | gestor humano escreve direto sob `commercial.cost_rules`; **agente** é categoria **B** e fica `deny` sem `AutonomyPolicy` — nenhuma tabela, flag ou `payload_fingerprint` novo nesta fase |
| **§5.6.2** `POST` (`D-1`, `D-9`) | payload com **whitelist fechada** de 29 colunas + `option_ids`; `company_id`/`is_active` **proibidos**; injeção de `company_id` antes de `validate()`; `technical_sheet_version_id` **do corpo**, validado; `201` + `data` flat |
| **§5.6.3** `PUT` (`D-3`) | **substituição integral** (omitido ⇒ `null`); `code`/`catalog_item_id`/`technical_sheet_version_id` **imutáveis** (`422` na camada 1); `200` |
| **§5.6.4** `option_ids` (`D-4`) | pivot `item_cost_effect_rule_options` gravado **na mesma transação**; obrigatório em `attribute_option_in`; no `PUT`, **substituído** |
| **§5.6.5** `is_active` (`D-8`) | nasce `true`, preservado no `PUT`, **recusado** no corpo (`422`); mudança é `CB1-E11` |
| **§5.6.6** Escrita × cálculo (`D-5`, `D-6`) | superfície valida `company_id` + pertença do alvo **antes** de `validate()`; referência de outra empresa ⇒ `404` (**código em `R6-S01`**) |
| **§5.6.7** Conflito (`D-7`) | `409 configuration.rule_conflict` é da **avaliação**; escrita **nunca** devolve `409` |
| **§5.6.8** Dependências | `CB1-E09` (listagem) e `CB1-E11` (status) são **declaradas** como necessárias à tela B2 — não são desta fase |
| **§5.6.9** Sequência, transação e auditoria | ordem de escrita, transação única cobrindo regra + pivot e trilha de auditoria com `origin = api` |

**[FATO]** A §5.6 **não** antecipa implementação: todas as afirmações sobre o hoje são sobre o que **não** existe (`grep -c 'cost-rules' Routes/api.php` = **0**) e sobre o que o validador **já faz** (`CostRuleValidator`, 722 linhas, referenciado por linha). O que a seção acrescenta é **decisão**, não código.

---

## 5. Erratas registradas — `§17.4`, linha 2.636 (`C-1`, `C-2`, `C-3`)

| # | Como estava na R5 | Código que a desmente | Errata na R6 |
| --- | --- | --- | --- |
| **`C-1`** | a §5.6 mandava o **validador** conferir pertença do alvo | `CostRuleValidator:32-38` omite de propósito (“o pertencimento real é conferido onde a composição existe”) | a checagem passa à **superfície**, antes de `validate()` (`D-5`) |
| **`C-2`** | docblock citava “o `Request` da **F7**” e a §5.6 repetia | a superfície de `CB1-E10` é da **F4** (§5.2/§19); F7 é homologação | §5.6.2 nomeia `StoreCostRuleRequest`/`UpdateCostRuleRequest` da **F4**; o comentário do código fica **intocado** (imprecisão histórica registrada) |
| **`C-3`** | a R5 listava `409` entre os erros da **escrita** | `ItemCostEffectApplier::assertNoConflict` (`:946`/`:965`) roda na **avaliação** | §5.6.7 + §4.6/§4.13.2/§8.2/§11.1/§11.3: `409` **só** na avaliação |

---

## 6. Emendas fora da §5.6 (rastreabilidade da consolidação)

| Seção | Linha | Emenda |
| --- | --- | --- |
| Cabeçalho / tabela de revisão | 116 | linha **R6** com (a)…(f) e o STOP |
| §4.6 / §4.13.2 | — | `409` de conflito passa a ser **só** da avaliação (`D-7`) |
| §5.2 | 1.179 | `CB1-E10` aponta para o contrato completo em §5.6 |
| §8.2 | linha 17 + notas | **`configuration.rule_not_found`** (404, L2) — `D-2` |
| §11.1 / §11.3 | — | catálogo com o código novo; `rule_conflict` como erro de **avaliação**; `rule_target_foreign` anotado como escrita **+** avaliação |
| §13.4 | 2.264–2.269 | **`T-RL-09`…`T-RL-14`** (12 → 18 na F4) |
| §13.10 | 2.352–2.356 | total **67** linhas (62 novas + 5 regressões); notas R5 anotadas com o valor da R6 |
| §15.2.1 | 2.445 | tabela `D-0`…`D-9` + registro do STOP `R6-S01` |
| §15.4 | — | STOPs 14/15 (código fora do catálogo; fase sem decisão) |
| §17.4 | 2.636 | erratas `C-1`/`C-2`/`C-3` |
| §18 | 2.651 | `P-B1-15` (= `R6-S01`) e `P-B1-16` (dependências de tela) |
| §19 | 2.686–2.693 | F4 com a superfície HTTP no escopo e o gate `R6-S01` |
| §20.1 | 2.724–2.732 | critérios **23–28** |
| Anexo B / B.1 | 2.787–2.818 | índice e subseções novas da R6 |

---

## 7. O STOP devolvido ao Gerente — `R6-S01` (= `P-B1-15`)

| Item | Estado |
| --- | --- |
| Pergunta | qual `code` devolver quando `technical_sheet_version_id`, `value_material_id` ou `value_resource_id` existe, mas pertence a **outra** empresa? |
| Decisão de engenharia já tomada | **`404`** (não revela existência entre tenants; `422` confirmaria o id alheio) — §5.6.6 |
| O que falta | o **texto do `code`**: o catálogo homologado (§11.1) não tem código para isso — `configuration.not_found` fala de **configuração**, `rule_not_found` fala de **regra**, `rule_target_foreign` fala de alvo **na própria versão** |
| Por que não resolvo sozinho | criar código novo é **decisão de contrato** (R6 §17.4 e §15.4 STOP 14): a R6 não inventa código fora do catálogo homologado |
| O que já está garantido | a escrita com referência de outra empresa fica **fechada por padrão** (`404` genérico, sem `code` novo) e `T-RL-14` cobre alvo inexistente **na própria empresa**; o **desenho** da superfície não depende da resposta — só o `code` depende |
| Bloqueia F3/F4? | **não** (§10.3 e §19): é contrato de **erro** de caso de borda, não de fluxo |

**`P-B1-16`** — `CB1-E09` (listagem) e `CB1-E11` (ativar/inativar) **não** entram na F4 por esta revisão: ficam registrados como dependência declarada da **tela do gestor** (B2). A §5.6 foi escrita para ser implementável **sem** eles.

---

## 8. Validação da própria entrega

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Integridade das tabelas Markdown | `python3 docs/reports/evidence/GRAF-COM-B1-R6/check_tables.py docs/reports/GRAF-COM-B1-ARQ-02.md` (células × cabeçalho, todas as tabelas) | **156 tabelas, 0 linhas divergentes**, `EXIT=0` (o mesmo script no próprio relatório: **11 tabelas, 0 divergentes**) |
| Subseções da §5.6 | `grep -c '^#### 5.6\.[0-9]'` | **10** (§5.6.0…§5.6.9) |
| Soma da matriz (§13.10) | `8 + 18 + 10 + 11 + 9 + 6 + 5` | **67** — igual ao total declarado em §13.10, §20.1 nº 7/20/24 e §20.2 |
| `rule_not_found` | `grep -c` no documento | **15** menções, todas em §8.2/§11.1/§13.4/§15.2.1/§17.4/§19/§20.1 |
| `rule_conflict` | `grep` em §4.6/§4.13.2/§5.6.7/§8.2/§11.1/§11.3/§19 | **só** como erro de **avaliação** (nenhuma afirmação de `409` na escrita) |
| `R6-S01` | `grep -c` | **20** menções, sempre com “não bloqueia F3/F4” ou “devolvida ao Gerente” |
| `T-RL-09`…`T-RL-14` | `grep` em §13.4/§13.10/§19/§20.1 | 6 linhas, contadas **uma** vez cada |
| Critérios 23–28 | `grep -c '^\| \*\*2[3-8]\*\*'` | **6** |
| STOPs §15.4 | linhas 14/15 presentes | **2** (código fora do catálogo; fase sem decisão) |
| `P-B1-15`/`P-B1-16` | `grep -c` | **13** menções (**6** + **7**), em §0 (linha R6), §10.3, §15.2.1, §18, §19 e Anexo A |
| `backend/` intocado | `git status --porcelain backend \| wc -l` | **0** |
| `frontend/` intocado nesta rodada | `git status --porcelain frontend \| wc -l` | **18** (herdadas) |
| Delta do documento | `git diff --stat` | **1 arquivo, +326 / −40** |
| Suíte / build / lint | — | **não executados**: nenhum arquivo executável mudou; não há o que regredir |

**[INFERÊNCIA]** A única verificação “de máquina” possível nesta entrega é **estrutural** (tabelas, contagens, somas, greps). Ela foi feita porque um contrato de 2.819 linhas com 156 tabelas quebra por detalhe — uma tabela com uma célula a menos já embaralha a leitura da fase que a usar.

---

## 9. Checklist de contenção (o que **não** foi feito)

| Item | Estado |
| --- | --- |
| Código de produto (`backend/app/**`) | **não alterado** |
| Testes (`backend/tests/**`) | **não alterados/criados** |
| Rotas, `*Request`, `*Presenter`, controllers, services | **não criados** — `grep 'cost-rules' Routes/api.php` = **0** |
| `CostRuleValidator`, `CostRuleVocabulary`, `ItemCostCodes` | **intactos** (nenhuma constante nova, nenhum comentário “corrigido” — `C-2` fica como imprecisão histórica) |
| Migration / seeder / `composer.json` / `package.json` | **nenhum** |
| `frontend/` | **não alterado** nesta revisão |
| Banco de dados | **não consultado, não alterado** |
| Execução de `CB1-E09`, `CB1-E11`, `preview`, F5, F6, F7, B2 | **não iniciadas** |
| Efeito `add_stage` | segue **desabilitado** (`D-B1-11` pendente) |
| Commit / push / deploy / build | **nenhum** |
| Inventar código de erro, campo, rota ou permissão | **não** — é exatamente o que gerou `R6-S01` em vez de uma decisão inventada |

---

## 10. Cobertura dos nove itens obrigatórios de relatório

| # | Item | Onde está |
| --- | --- | --- |
| 1 | Resultado e veredito | §1 |
| 2 | Pré-condições verificadas (branch, HEAD, staging, escopo) | §2 |
| 3 | Decisão consolidada para cada uma das dez lacunas, com seção e teste | §3 |
| 4 | Contrato resultante, subseção por subseção (`D-0`…`D-9`) | §4 |
| 5 | Contradições resolvidas (`C-1`, `C-2`, `C-3`) | §5 |
| 6 | Rastreabilidade das emendas fora da §5.6, com linha | §6 |
| 7 | STOP devolvido ao Gerente e pendências novas | §7 |
| 8 | Validação da própria entrega (comandos e resultados) | §8 |
| 9 | Contenção explícita: o que **não** foi feito | §9 + §11 |

---

## 11. Declarações finais

| Item | Estado |
| --- | --- |
| Contrato alterado | **sim** — `docs/reports/GRAF-COM-B1-ARQ-02.md` (**+326 / −40**) |
| Arquivos criados | **2** — este relatório e `docs/reports/evidence/GRAF-COM-B1-R6/check_tables.py` |
| Código de produto alterado | **não** (`git status --porcelain backend` = **0**) |
| Testes criados/alterados | **não** |
| Migration / seeder / dependência | **nenhuma** |
| `frontend/` alterado | **não** nesta revisão |
| Banco consultado | **não** |
| Suíte / build / lint | **não executados** (nada executável mudou) |
| Commit / push / deploy | **nenhum** |
| Fases F3/F4/F5/F6/F7/B2 iniciadas | **não** |
| Decisão de negócio tomada sem o Gerente | **não** — `R6-S01` foi devolvida em vez de resolvida por conveniência |

**[FATO] Situação da F4 depois desta revisão.** A F4 deixa de ter **ambiguidade contratual** como impedimento: as dez lacunas estão **nove decididas** (com teste) e **uma** devolvida com o desenho preservado. O que resta é **autorização de fase** (§10.3) e a resposta a `R6-S01` — que muda **o `code`** de um `404` de borda, não a superfície. **[INFERÊNCIA]** Se o Gerente responder `R6-S01` com “`404` sem `code` novo”, nenhuma linha deste contrato precisa mudar: a §5.6.6 já é a forma fechada dessa resposta.
