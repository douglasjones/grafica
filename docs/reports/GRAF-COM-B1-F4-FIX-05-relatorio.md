# GRAF-COM-B1-F4-FIX-05 — correção `P04` (a corrida de `precedence` respondia `500`)

**Veredito:** **CONCLUÍDO** — a violação do índice único de `precedence` que
escapava da validação deixou de sair como `500` e passou a responder o `422
configuration.rule_precedence_duplicated` que §8.2 (linha 15) e §11.1 já
nomeiam, no **mesmo** envelope do caminho sequencial. Correção concentrada em um
único serviço, com `T-RL-17`/`T-RL-18`/`T-RL-19` travando os dois lados (a
tradução e a **estreiteza** da tradução), prova por **2 controles negativos** e
suíte oficial verde **no estado final**. Sem migration, sem `frontend/`, sem
dependência nova, sem commit.

**Data:** 10 de novembro de 2026
**Base:** `docs/reports/GRAF-COM-B1-F4-HTTP-02-relatorio.md` §7 item 6 e §9
(`P04`), contrato `GRAF-COM-B1-ARQ-02` **R6.2** — §5.6 (linha 1555), §8.2
(linha 1851, item 15), §11.1 (linha 2138) e §13 (`T-RL-09`, linha 2309).

## 0. Resumo do que mudou

| Arquivo | Natureza | Linhas |
| --- | --- | --- |
| `backend/app/Modules/Commercial/Services/ItemCostRuleService.php` | **correção**: `QueryException` no import (16), seção `P04` no docblock de classe (81-103), constante `PRECEDENCE_UNIQUE_INDEX` (116-122), `saveOrPrecedenceConflict()` (523-555), `isPrecedenceUniqueViolation()` (557-576) e a troca de `$rule->save()` pelos dois pontos de escrita (163, 236) | 593 → **685** |
| `backend/tests/Feature/ItemCostRulePrecedenceConflictTest.php` | **teste**: `T-RL-17` (99), `T-RL-18` (162), `T-RL-19` (258), `armRace()` (315) e o bloco “o listener se desarma” no docblock (65-74) | novo, **463 linhas** |
| `docs/reports/evidence/GRAF-COM-B1-F4-FIX-05/` | **evidência**: `RED`, `NC-1`, `NC-2`, validação final, suíte oficial, hashes, o patch reconstruído e o índice (`fix05-evidencias.md`) | 9 arquivos |
| `docs/reports/GRAF-COM-B1-F4-FIX-05-relatorio.md` | **este relatório** | — |

Nenhum outro arquivo de produto foi tocado: **nenhum** controller, request,
presenter, model, migration, rota, seeder, `CostRuleValidator` ou arquivo de
`frontend/`. O `CostRuleValidator` continua **intacto** — inclusive a docblock de
`assertPrecedenceAvailable()` (`CostRuleValidator.php:566-571`), que declara
exatamente a intenção que o `P04` mostrou não se cumprir sob corrida: “em vez de
deixar estourar `UniqueConstraintViolationException` (500)”.

## 1. O defeito (`P04`)

O caminho de escrita de `CB1-E10` confere a precedência em **duas etapas**, e a
primeira não é garantia:

| Etapa | Onde | Natureza |
| --- | --- | --- |
| 1. Conferência | `CostRuleValidator::assertPrecedenceAvailable()` (`:579-599`) | `SELECT ... EXISTS` **sem lock** — janela aberta entre a leitura e a escrita |
| 2. Garantia | índice `item_cost_effect_rules_company_item_version_precedence_unique` sobre `(company_id, catalog_item_id, technical_sheet_version_id, precedence)` (`migrations-core/2026_11_05_120200_…:108-111`) | o banco recusa |

Duas requisições simultâneas podem **ambas passar** na etapa 1; a segunda
esbarra na etapa 2, o MySQL devolve `1062`, o Laravel embrulha em
`Illuminate\Database\UniqueConstraintViolationException` (subclasse de
`QueryException`) e o serviço não traduzia nada:

| Caminho | Antes | Contrato (§8.2 linha 15, §11.1 linha 2138) |
| --- | --- | --- |
| Escrita **sequencial** com precedência repetida | `422 configuration.rule_precedence_duplicated` (validador) | `422` |
| Escrita **simultânea** (perdeu a corrida no índice) | **`500`** com `SQLSTATE`/nome do índice no corpo | `422`, o mesmo código |

O `500` não é cosmético: (a) a mesma condição de negócio recebia dois status
diferentes conforme o acaso da temporização; (b) o corpo expunha detalhe de
banco (`SQLSTATE[23000] … Duplicate entry … for key …`), o que §11.3 não admite;
(c) a tela de `B2` não tinha como destacar `precedence`, porque não havia
`errors.precedence` nem `code` — o gestor via “erro do servidor” para um campo
que ele pode corrigir.

## 2. Reprodução **determinística** (o teste)

`T-RL-17`/`T-RL-18` não disparam duas requisições em paralelo — isso dependeria
de temporização, que a SPEC proíbe como prova. A corrida é reproduzida no
**ponto exato** em que ela dói: o evento `eloquent.creating` / `eloquent.updating`
do model roda **depois** de todos os portões (contexto, isolamento, referências,
`CostRuleValidator`) e **imediatamente antes** do `INSERT`/`UPDATE`. O hook
insere a regra concorrente com `DB::table()` — sem model, sem evento, sem
recursão — na **mesma** transação; a escrita do serviço então viola o índice,
como violaria sob concorrência real.

O que o artefato prova e nenhum teste sequencial provava:

1. a conferência prévia **passou** — `armRace()->hits === 1` só é verdade se o
   hook rodou, e ele roda depois do validador;
2. a violação chega ao cliente no envelope de §11.3: `422` + `code` +
   `errors.precedence` + a mensagem de §11.1 (“Já existe regra com a precedência
   {n}.”, com `{n}` = a precedência **pedida**);
3. a transação **reverte** por inteiro — regra, pivot de opções e auditoria; no
   `PUT`, a regra existente mantém `precedence`, `code` e **`updated_at`**, e o
   conjunto de opções continua com as duas opções originais (sem duplicação, sem
   órfã, apesar de o payload pedir a redução para uma);
4. a tradução é **estreita**: o `23000` do índice de `code` continua saindo como
   erro de servidor e **não** é rotulado como conflito de precedência.

### 2.1 Matriz

| Caso | Cenário | Asserções |
| --- | --- | --- |
| `T-RL-17` | `POST` com a precedência ocupada **no índice** ⇒ `422 rule_precedence_duplicated`, sem `SQLSTATE` no corpo e rollback total (0 regras — nem a do serviço, nem a concorrente —, 0 auditoria, 0 opção órfã) | 13 |
| `T-RL-18` | `PUT` com a precedência ocupada **no índice** ⇒ `422`, regra e pivot **intactos**, `updated_at` inalterado, 1 auditoria de criação e nenhuma de alteração | 16 |
| `T-RL-19` | Duplicidade de **`code`** ⇒ `status >= 500`, sem `rule_precedence_duplicated` no corpo e, com `APP_DEBUG`, com o **nome do índice de `code`** — a prova de que a tradução não dispara para ele | 8 |

Contagem das asserções por caso medida no JUnit do PHPUnit (`assertions` por
`testcase`): **13 + 16 + 8 = 37**, que é o total da rodada.

O cenário de cada caso é montado no caminho **HTTP** (`/api/v1/commercial/cost-rules`),
com login real e permissão explícita de `commercial.cost_rules`: o que se mede é
a resposta que o gestor recebe, não o retorno de um serviço em isolamento.

## 3. A correção

Duas funções privadas e dois pontos de chamada.

**`saveOrPrecedenceConflict(ItemCostEffectRule $rule)`** (`:540`) é o único
`$rule->save()` do serviço: captura `QueryException`, pergunta se é *esta*
violação e, se não for, **relança a original intacta**; se for, lança
`ItemConfigurationException::forCode(RULE_PRECEDENCE_DUPLICATED, 'precedence',
['{n}' => (string) $rule->precedence])` — o mesmo `forCode` que o validador usa,
logo o mesmo `status` (`ItemCostCodes::STATUSES`) e a mesma mensagem
(`ItemCostCodes::MESSAGES`), sem duplicar catálogo.

Por que a mensagem sai do **model** e não da linha do banco: quando a exceção
chega, o validador já passou e não tem como saber que foi ele; o model é o único
que carrega a precedência **pedida**. Um id de regra concorrente na mensagem
seria, além de inútil, vazamento de isolamento.

**`isPrecedenceUniqueViolation(QueryException $exception)`** (`:566`) devolve
`true` só com **duas** condições: `SQLSTATE 23000` (lido de `errorInfo[0]`, com
recurso a `getCode()` porque `errorInfo` depende do driver) **e** o nome
`item_cost_effect_rules_company_item_version_precedence_unique` presente na
mensagem do MySQL. Sem a segunda condição, qualquer `23000` (o `code` duplicado,
por exemplo) viraria “precedência repetida” e a tela mandaria o gestor corrigir
o campo errado — é exatamente o que `T-RL-19` e `NC-2` medem.

Decisões de desenho, com a razão:

| Decisão | Razão |
| --- | --- |
| **`422`**, não `409` | §11.1 reserva `409` para `locked` (versão ativa) e `rule_conflict` pertence à **avaliação** (`D-7`). A condição aqui é a **mesma** que o caminho sequencial já responde `422` desde o F4-HTTP-02: só muda **quem** detectou. |
| Tradução **no serviço**, não no validador | O validador não pode detectar o que só existe **depois** dele; e o serviço é o único criador de linhas dessa tabela (`grep` por `new ItemCostEffectRule` em `app/` devolve **1** ocorrência, `ItemCostRuleService:161`), então a cobertura é 100% do caminho de escrita. |
| Tradução **local**, não em handler global | Um handler global converteria *qualquer* `23000` de *qualquer* tabela em erro de precedência — a mesma armadilha do `NC-2`, em escala de aplicação. |
| `try/catch` **fino** em volta do `save()` | O `catch` não envolve a transação nem o `syncOptions()`: só a linha que pode violar o índice. O rollback continua sendo o do `DB::transaction()` de `create()`/`update()`. |
| Nome do índice em **constante** | O critério de estreiteza fica auditável em um lugar (`PRECEDENCE_UNIQUE_INDEX`) em vez de literal solto no `catch`. |

## 4. Prova

| Medição | Comando | Resultado |
| --- | --- | --- |
| **RED** (antes da correção) | `phpunit tests/Feature/ItemCostRulePrecedenceConflictTest.php` | **`Tests: 3, Assertions: 15, Failures: 2`** — `T-RL-17` e `T-RL-18` com `Expected response status code [422] but received 500`; `T-RL-19` já passava |
| **GREEN** (estado entregue) | idem | **`OK (3 tests, 37 assertions)`** |
| Validação final (lint + direcionado + combinada) | `php -l` ×2 + `phpunit` do artefato + `phpunit {ItemCostRuleHttpTest, ItemCostRuleEvaluationTest, ItemCostRulePrecedenceConflictTest}` | `No syntax errors` ×2, **`OK (3 tests, 37 assertions)`**, **`OK (31 tests, 485 assertions)`** — `EXIT=0` |
| Suíte oficial — unit | `infrastructure/tests/run-suites.sh suites` | **`OK (36 tests, 473 assertions)`** |
| Suíte oficial — feature | idem | **`OK (391 tests, 7104 assertions)`** |
| Suíte oficial — full | idem | **`OK (427 tests, 7577 assertions)`** |
| Resumo | `summary.txt` | `steps_failed=0 suite_exit=0 suites_ran=1` |

A suíte oficial rodou **cinco** vezes nesta fase: duas verdes antes do desarme do
listener (§6), uma **falha intermitente** em `full` causada exatamente por esse
vazamento (`fix05-suites-antes-do-desarme.txt`), e duas verdes **no estado final**,
a última depois dos controles negativos — para que a evidência não carregue
nenhuma janela de mutação. O caráter intermitente é a assinatura do vazamento:
as duas primeiras rodadas do mesmo artefato passaram, e só a terceira encontrou o
teste alheio na janela do listener.

Reconciliação das contagens com a linha de base do F4-HTTP-02 (unit 36/473,
feature 386/7012, full 422/7485): `+3` testes e `+37` asserções são **deste**
fix; `+2` testes e `+55` asserções vêm de `T-RL-15`/`T-RL-16`, acrescentados ao
`ItemCostRuleHttpTest` pela **F4-FIX-04** (`mtime` 10-nov 12:43), cujo relatório
já registra 388/7067 e 424/7540. A soma fecha exata: `386+3+2 = 391`,
`422+3+2 = 427`.

## 5. Controles negativos

Protocolo: cópia de segurança em `/tmp`, mutação **mínima**, coleta do log
**antes** de restaurar, restauração provada por `shasum -a 256` **e** `diff`
vazio, `php -l` limpo. SHA-256 do `ItemCostRuleService.php`:
`145dadc5ba573b2fa21a4f3c155490179282321e1fda6e8ca5bfaebcc2e13923`, **idêntico**
antes, entre e depois das duas mutações.

| # | Mutação | Falha obtida | Assinatura |
| --- | --- | --- | --- |
| `NC-1` | `if (! $this->isPrecedenceUniqueViolation($exception))` → `if (true)` (tradução neutralizada) | `T-RL-17` **e** `T-RL-18` | `Expected response status code [422] but received 500` — `Tests: 3, Assertions: 15, Failures: 2`: o defeito original volta inteiro |
| `NC-2` | `isPrecedenceUniqueViolation()` sem a condição do nome do índice (só `23000`) | `T-RL-19` | `Failed asserting that 422 is equal to 500 or is greater than 500` — `Tests: 3, Assertions: 33, Failures: 1`: a tradução **larga** mascara o `code` |

Cada mutação foi revertida **antes** da rodada seguinte, e a validação final
(`fix05-validacao-final.txt`) voltou a **3/37** e **31/485**. Os dois controles
foram refeitos com o **teste já no estado final** (com o desarme do listener,
§6), para que a prova e a entrega sejam o mesmo artefato.

## 6. Um defeito encontrado **no próprio artefato** (e corrigido)

A primeira execução da suíte `full` fechou com **1 falha** —
`ItemCostSnapshotTest::test_t_sn_01_snapshot_freezes_composition_insumos_and_result`
(`Tests: 427, Assertions: 7576, Failures: 1`) — enquanto `unit` e `feature`
passavam. Não era regressão do produto: `Eloquent` **não oferece remoção de
listener**, e o `ItemCostEffectRule::creating()` registrado por `T-RL-17`
continuava ativo até o fim do processo. Como `feature` é uma pasta e este
arquivo é o **último** dela em ordem alfabética, nada rodava depois dele; na
`full`, o primeiro `creating` de outro teste também injetava a regra concorrente.

Correção no artefato: `armRace()` devolve um estado `{armed, hits}` que o closure
consulta, e o caso o desarma **no primeiro disparo** e no `finally` — o listener
segue registrado (não há API para removê-lo), mas inerte fora do seu teste. A
`full` voltou a `427/7577` sem tocar em nenhum teste alheio. O achado está
documentado no docblock da classe (`:65-74`) e em `armRace()` (`:315`) para que
ninguém reintroduza o padrão.

## 7. O que **não** mudou

| Item | Estado |
| --- | --- |
| `CostRuleValidator` | **intacto** — `assertPrecedenceAvailable()` continua sendo o portão sequencial (`422` antes do banco) |
| Resposta do caminho sequencial | **idêntica** — mesmo `code`, mesmo `status`, mesma mensagem, mesmo `errors.precedence` (`T-RL-09` do F4-HTTP-02 segue verde) |
| Catálogo de erros | **intacto** — 18 códigos em `ItemCostCodes`, nenhuma constante nova, nenhum `STATUSES`/`MESSAGES` tocado |
| Contrato | **não** reaberto — nenhuma decisão `D-0`…`D-9`, nenhum texto de §5.6/§8.2/§11.1 alterado; a entrega **cumpre** o que já estava escrito |
| `POST`/`PUT` felizes | inalterados (`T-RL-09`…`T-RL-16` verdes; o `try/catch` não executa) |
| Motor de avaliação | **não** tocado (`ItemCostEffectApplier`, snapshot, trace) |
| Schema e dados | **nenhuma** migration, nenhum `UPDATE`, nenhuma linha de produção lida ou escrita |
| `frontend/` | **nenhum** arquivo (o `422` já é tratado pelo contrato existente) |
| Dependências | nenhuma (`QueryException` já vinha do framework) |
| Rotas/controllers/requests/presenters | **nenhum** |

## 8. Efeito sobre o comportamento existente

| Situação | Antes | Depois |
| --- | --- | --- |
| Duas escritas simultâneas com a **mesma** precedência | 1ª vence (`201`/`200`), 2ª **`500`** | 1ª vence, 2ª **`422 configuration.rule_precedence_duplicated`** com `errors.precedence` |
| Duplicidade de `precedence` **sequencial** | `422` (validador) | `422` (inalterado) |
| Duplicidade de **`code`** (índice `…_code_unique`) | `500` | `500` — **de propósito** (`P04-F01`) |
| Qualquer outra violação de integridade na tabela | `500` | `500` — o `catch` relança a original |

A única mudança observável é a da primeira linha, e ela é **estritamente** a
conformidade com §8.2: o índice continua sendo quem decide, o banco nunca fica
com precedência duplicada e o cliente recebe o código que o contrato nomeia. Não
há efeito retroativo sobre dados — nada é reprocessado, nada é migrado —, e não
há como a mudança “esconder” erro de programação: `isPrecedenceUniqueViolation()`
exige o nome do índice na mensagem, que só o MySQL produz para **aquele**
`unique`.

## 9. Não escopo

1. **`P04-F01`** — duplicidade de `code` continua `500`. Traduzi-la exige **novo**
   código de catálogo (`configuration.rule_code_duplicated`), o que é decisão de
   contrato (R6), não de engenharia; e é precisamente o caso que `T-RL-19`
   **impede** de ser mascarado por engano.
2. **Lock/`SELECT … FOR UPDATE`** na conferência de precedência: trocaria um `500`
   raro por contenção em toda escrita. O índice já garante a unicidade; o fix
   trata o **sintoma correto** (a resposta), não a janela.
3. **Teste com duas conexões realmente paralelas**: `T-RL-17`/`T-RL-18` provam a
   janela sem depender de temporização, que é o requisito da SPEC. Um teste de
   concorrência real seria complementar, não substituto (`P04-F02`).
4. **Outros índices únicos do módulo** (configuração comercial, opções): cada um
   tem o seu dono e o seu código de contrato; nenhum é chamado aqui.
5. **`B2`/`CB1-E11`/`preview`** — não iniciados; `GET /cost-rules` continua sendo
   a pendência **P03** do F4-HTTP-02.



## 10. Pendências

| ID | Pendência | Natureza / bloqueia o quê |
| --- | --- | --- |
| **P04-F01** | `code` duplicado responde `500`: falta código de contrato (`configuration.rule_code_duplicated`) e `422` com `errors.code` | Contrato (R6). Não bloqueia `B2` (o `code` é gerado/visível na tela) |
| **P04-F02** | Sem teste com duas conexões paralelas reais; a prova é o hook determinístico | Cobertura complementar. Baixo risco |
| **P04-F03** | A tradução mora no serviço: uma futura escrita por outro caminho (importação em lote, por exemplo) precisaria da mesma chamada — hoje `ItemCostRuleService` é o único criador | Robustez futura. `grep` em `app/` confirma **1** ponto de criação |
| **P04-F04** | Evidências em `.txt` (o repositório ignora `*.log`); os `*.log` originais ficam em `/tmp/p04` | Documental |
| **P04-F05** | *Working tree* com 201 entradas não commitadas — o serviço e o teste desta fase são **untracked** (o F4-HTTP-02 não foi commitado), então o delta foi provado pelo patch reconstruído (`fix05-item-cost-rule-service.patch`, que aplica limpo sobre a versão anterior) e não pelo `git diff` | Processo. Mensagem sugerida: `fix(commercial): traduz corrida de precedence em 422 no cadastro de regra (P04)` |

## 11. Declarações finais

1. **Escopo cumprido:** a violação do índice único de `precedence` no `POST`/`PUT`
   de `CB1-E10` passou a responder `422 configuration.rule_precedence_duplicated`
   — o código, o `status`, o `errors.precedence` e a mensagem que §8.2/§11.1 já
   fixavam —, com transação revertida e **nenhum** detalhe de banco no corpo.
2. **Correção mínima:** um arquivo de produto, `+94`/`−2` linhas (593 → 685), em
   duas funções privadas e dois pontos de chamada. Nenhum outro arquivo de
   produto tocado.
3. **Teste não tautológico:** `RED` medido antes da correção (`500` nos dois
   casos de corrida), dois controles negativos independentes reproduzindo o
   defeito e o mascaramento, restauração provada por SHA-256 idêntico e `diff`
   vazio.
4. **Regressão:** suíte oficial `unit 36/473 · feature 391/7104 · full 427/7577`,
   `steps_failed=0 suite_exit=0`; combinada dos três arquivos de regra
   **31/485**; `php -l` limpo nos dois arquivos.
5. **Achado corrigido no artefato:** o listener de `creating`/`updating` vazava
   para outros testes e quebrava a suíte `full`; agora se desarma no primeiro
   disparo e no `finally` (§6).
6. **Sem efeitos colaterais:** sem migration, sem seeder, sem dependência, sem
   `frontend/`, sem alteração de contrato, sem tocar o motor de avaliação.
7. **Sem commit, push, deploy ou build** nesta fase — as alterações estão no
   *working tree*, e a árvore já vinha suja de fases anteriores (`P04-F05`).
8. **F4 não é reaberta:** esta correção é de robustez sobre uma superfície já
   homologada; `B2`, `CB1-E11`, `preview` e as pendências `P01`/`P03`/`P05`
   permanecem como estavam.
