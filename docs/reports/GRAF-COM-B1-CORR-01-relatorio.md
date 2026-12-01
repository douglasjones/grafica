# GRAF-COM-B1-CORR-01 — Relatório de entrega

**SPEC de origem:** `GRAF-COM-B1-CORR-01` (correção da superfície de regras de custo comercial do `GRAF-COM-B1`), sobre o contrato `GRAF-COM-B1-ARQ-02` — revisão **R6.3**.
**Data:** 11 de Novembro de 2026.
**Branch:** `main` · `HEAD` **`20e2c6b`** (anterior à fase).
**Natureza:** correção de **cinco grupos** (A/B/C/D/E) na superfície já entregue pela `F4-HTTP-02`, com fechamento de contrato na R6.3 do `ARQ-02`.

| Controle | Valor |
| --- | --- |
| Revisão do relatório | **R0** (entrega) |
| Veredito | **CONCLUÍDO com STOP no grupo C** — A, B, D e E entregues e medidos; C **não implementado** por decisão de contrato (`F5-P02`/`F5-P03`) |
| Arquivos de produto | **6** `M` + **2** `??` em `backend/app/Modules/Commercial` (12 entradas de `git status --porcelain backend`, incluindo testes) |
| Migrations | **nenhuma** |
| Dependências | **nenhuma** |
| `frontend/` | **intocado** (18 entradas, todas herdadas) |
| Suíte oficial | unit **36/473** · feature **403/7.292** · full **439/7.765** — `steps_failed=0`, `suite_exit=0`, `EXIT=0` |
| Commit / push / deploy | **nenhum** |

---

## 1. Resumo executivo

A `CORR-01` corrige o que a entrega da F4 deixou aberto **na própria superfície que ela entregou**, sem ampliar fase nem contrato:

| Grupo | Escopo | Veredito | Prova |
| --- | --- | --- | --- |
| **A** | `remove_resource` **sem** `value_resource_id` era aceito na **escrita** e recusado na **avaliação** (achado `A-1` da R6.2) | **CONCLUÍDO** (já versionado em `d699253`; **verificado** aqui) | `CostRuleValidator:347-356` + `T-RL-16` |
| **B** | `code` repetido no escopo item+versão subia como **`500`** com `SQLSTATE` no corpo (`P04-F01`) | **CONCLUÍDO** | `ItemCostCodes::RULE_CODE_DUPLICATED` + `ItemCostRuleService::saveOrConflict` + `T-RL-19`/`T-RL-20` |
| **C** | `drift`/`snapshot` por HTTP e prévia no `copy` de configuração (`F5-P02`/`F5-P03`) | **STOP — não implementado** | §3 deste relatório; `P-B1-18`/`P-B1-19` no `ARQ-02` §18 |
| **D** | `CB1-E09` (listagem) e `CB1-E11` (estado) — rotas, filtros, paginação, ordenação, `PATCH /status` idempotente | **CONCLUÍDO** | `Routes/api.php:150-200` + `ItemCostRuleIndexRequest` + `UpdateItemCostRuleStatusRequest` + `T-RL-21`…`T-RL-25` |
| **E** | guarda `DD-01` — remover opção de catálogo usada por configuração **ou** por conjunto de opção de regra | **CONCLUÍDO** | `CatalogItemService::assertOptionsNotReferenced`/`assertAttributesNotReferenced` + `T-DD-01`…`T-DD-06` + `NC-D1` |

O contrato foi fechado na **R6.3** do `GRAF-COM-B1-ARQ-02` (§2.4 e §4 deste relatório), com as pendências `P-B1-16`/`P-B1-17` **encerradas** e três novas registradas como **STOP** de decisão (`P-B1-18`…`P-B1-20`).

---

## 2. O que foi corrigido

### 2.1 Grupo A — `remove_resource` exige o recurso na escrita

**Defeito.** O efeito `remove_resource` retira **um** recurso de uma etapa da composição. Sem `value_resource_id` a regra não diz **qual** recurso retirar: o aplicador já recusava essa forma na **avaliação** (`Support/Cost/ItemCostEffectApplier.php:616-624`), mas o **cadastro** aceitava — produzindo uma regra que o motor jamais aprovaria.

**Correção.** `CostRuleValidator::assertEffectValues` ganhou o `case CostRuleVocabulary::EFFECT_REMOVE_RESOURCE` (`:347-356`), exigindo `value_resource_id` inteiro, espelhando o que `add_resource` já fazia com o campo. O `rejectValue()` (`:363-370`) reusa o caminho de erro existente — `422 configuration.rule_effect_unsupported` com âncora no **campo** (`errors.value_resource_id`) e `{effect_type}` = `remove_resource (falta value_resource_id)` —, logo **nenhum código novo** nasceu daqui.

**Efeito colateral declarado.** Nenhuma regra existente muda de comportamento na **leitura**: só a **escrita** passa a exigir o campo. Regras já gravadas sem o campo continuam respondendo como antes no cálculo (`422 rule_effect_unsupported`), porque a avaliação não foi tocada.

**Prova.** `T-RL-16` (`ItemCostRuleHttpTest:900`) — `remove_resource` sem valor ⇒ `422` com a âncora no campo; com valor válido ⇒ `201`.

**Estado do versionamento.** Esta correção **não** está no `git diff` desta fase: ela já consta do commit `d699253` (`feat(commercial): implement cost rule HTTP API with FIX-04 and FIX-05`, 10-nov 15:14), junto com `T-RL-16`. A `CORR-01` a **verificou** (teste verde na seleção de §6) e a **fechou no contrato** (`R6.3-1`/`R6.3-2` do `ARQ-02` §17.7); `git diff HEAD -- CostRuleValidator.php` nesta fase é **vazio**. O grupo A entra no relatório como fechamento de rastreabilidade, não como código novo de hoje.

### 2.2 Grupo B — duplicidade de `code` deixa de ser `500`

**Defeito.** O índice `item_cost_effect_rules_company_item_version_code_unique` é a garantia real da unicidade de `code` no escopo empresa+item+versão. A corrida de duas escritas concorrentes (ou um `POST` com `code` já usado) estourava `UniqueConstraintViolationException` **sem tradução**: o cliente recebia `500` com `SQLSTATE` no corpo, contrariando §8.1 (envelope fechado em `422` com `code` de domínio).

**Correção, em duas partes.**

1. **Catálogo** — `ItemCostCodes::RULE_CODE_DUPLICATED = 'configuration.rule_code_duplicated'` (`:103`), `HTTP_UNPROCESSABLE` em `STATUSES` (`:158`) e mensagem pt-BR `'Já existe regra com este código nesta versão do item.'` (`:185`). O catálogo de L2 fecha em **19** constantes e o docblock deixa de dizer 18.
2. **Tradução** — `ItemCostRuleService::saveOrConflict` (`:689-708`) passou a traduzir `UniqueConstraintViolationException` **por nome de índice**: `…_precedence_unique` ⇒ `errors.precedence` (comportamento anterior preservado) e `…_code_unique` ⇒ `errors.code` (novo). Qualquer outro `23000` continua subindo — não se inventa tradução genérica, e a âncora escolhida é o **campo que o cliente enviou**, o mesmo critério de `rule_precedence_duplicated`.

**Por que `422` e não `409`.** As duas violações são de **forma do cadastro** (dois campos únicos no escopo), não de estado do recurso: `409` neste módulo está reservado ao **conflito de avaliação** (§4.13.2 / `ItemCostEffectApplier:946/965`). Manter `422` preserva a fronteira escrita × cálculo que a R6.2 fixou.

### 2.3 Grupo C — `STOP`: nada implementado (decisão de contrato)

O grupo C pedia **duas** coisas que **não existem no contrato** e que esta fase **não** podia decidir:

| Item | O que pedia | Por que parou | Registro |
| --- | --- | --- | --- |
| **F5-P02** | `GET .../snapshots/{id}/drift` (e consulta de snapshot) | Não há rota, não há superfície de snapshot no contrato de §5 e não há consumidor (B2/B3) — o serviço existe e é testado só por unidade. Criar rota seria **inventar contrato**; escolher entre rota própria e bloco em `preview` é decisão do Gerente | `P-B1-18` (`ARQ-02` §18) |
| **F5-P03** | `copy` de configuração devolvendo a prévia de custo na resposta | O contrato de resposta de `CB1-E08` não está em §5.2/§5.3; sem isso, devolver `cost_preview` exigiria inventar campo, custo de cálculo dentro do `POST` e semântica de erro — e o cliente atual resolve com **uma chamada extra** | `P-B1-19` (`ARQ-02` §18) |

Também **não** foi tocada a política de **herança de escopo nunca concedido** (`R06-P03`), que segue aberta no `F3-SC-R06` e **travada por teste** (`T-RV`, escopo nunca concedido ⇒ herda). Ela virou `P-B1-20` no `ARQ-02` para que o registro seja único: enquanto não houver decisão, **vale o comportamento atual** e nenhuma fase pode alterá-lo por conta própria.

**Consequência declarada:** dos cinco grupos da SPEC, **quatro** foram entregues e **um** permanece bloqueado por decisão alheia — não por impedimento técnico, não por falta de teste e não por dívida de código.

### 2.4 Grupo D — `CB1-E09` (listagem) e `CB1-E11` (estado)

**Rotas** (`Routes/api.php:150-200`, quatro no total, **sem** `DELETE`):

| Método | Caminho | Permissão (`module.permission:commercial.cost_rules,…`) | Efeito |
| --- | --- | --- | --- |
| `GET` | `/api/v1/commercial/cost-rules` | `view` | listagem paginada (`CB1-E09`) |
| `POST` | `/api/v1/commercial/cost-rules` | `create` | criação (`CB1-E10`, já existente) |
| `PUT` | `/api/v1/commercial/cost-rules/{id}` | `update` | substituição integral (`CB1-E10`, já existente) |
| `PATCH` | `/api/v1/commercial/cost-rules/{id}/status` | `update` | ligar/desligar (`CB1-E11`) |

`whereNumber('id')` nas duas rotas com `{id}`: id não numérico é `404` de rota, não consulta ao banco.

**Listagem.** `ItemCostRuleIndexRequest` aceita **exatamente** dois filtros (`catalog_item_id`, `technical_sheet_version_id`), `page` e `per_page` (`min:1`, `max:100` — acima do teto é **recusado**, não truncado) e **ignora** `company_id` de query: o escopo vem de `company.context` (`ItemCostRuleService::paginate` aplica `forCompany($companyId)`). Ordenação **fixa** `precedence asc, id asc` — não é parâmetro, é contrato; `withQueryString()` preserva os filtros na paginação. Envelope: `data[]` + `current_page`/`per_page`/`total`/`last_page`/`from`/`to` (`ItemCostRulePresenter::paginated`), e cada linha é o **mesmo** `toArray()` do detalhe (sem presenter paralelo).

**Estado.** `UpdateItemCostRuleStatusRequest` exige `is_active` booleano (`required|boolean`), com mensagens pt-BR próprias. `ItemCostRuleService::updateStatus` (`:391-419`) roda em transação, faz `find()` com escopo de empresa (`404 configuration.rule_not_found`), e é **idempotente de propósito**: se o estado pedido é o atual, devolve `200` com o corpo e **não** grava auditoria (não houve transição); havendo transição, grava `item_cost_rule.status_changed` com antes/depois. Desligar **não** apaga e **não** libera a `precedence` — a unicidade vale para a linha viva, ativa ou não.

**Fronteira com o `CB1-E10`.** `is_active` **não** é aceito em `POST`/`PUT` (a whitelist de `D-9` recusa a chave): o estado só muda por esta rota. É essa separação que `T-RL-10` (recusa no E10) e `T-RL-23` (aceite + idempotência no E11) travam em par.

### 2.5 Grupo E — guarda `DD-01` no Catálogo

**Defeito.** A FK-23 (`item_cost_effect_rule_options.catalog_attribute_option_id`) nasceu na F4. A partir dela, uma opção de catálogo pode estar **em uso** por um conjunto de opção de regra — e o Catálogo só conferia o uso por **escolha de configuração** (`quote_item_configuration_choices`, FK-09). Remover a opção (ou o atributo inteiro, cujas opções caem por cascata) com a FK-23 em uso termina em `1451` (`restrictOnDelete`): erro **de banco** virando `500` sem mensagem de negócio, no lugar de uma recusa explicável.

**Correção.** `CatalogItemService` ganhou duas guardas privadas e uma mensagem:

- `assertOptionsNotReferenced(int $companyId, array $optionIds)` (`:551-576`) — antes do `DELETE` de opções (em `store` e `update`), conta referências **da empresa** em `quote_item_configuration_choices` (FK-09) **e** em `item_cost_effect_rule_options` (FK-23); havendo qualquer uma, lança `ValidationException` com `422` e âncora em `errors.attributes` (o campo que o formulário já exibe).
- `assertAttributesNotReferenced(CatalogItem $item, $existing, array $removableIds)` (`:586-603`) — a remoção da característica inteira coleta as opções que cairiam por `cascadeOnDelete` e passa pela **mesma** conferência, para não haver caminho que escape.
- `optionInUseMessage(int $choices, int $rules)` (`:605`) — mensagem pt-BR com contagens **por origem** (“em uso por **N** escolha(s) de configuração e por **M** regra(s) de custo…”), porque o usuário precisa saber **onde** desvincular.

As duas guardas rodam **dentro** da transação de `store`/`update`: a recusa não deixa escrita parcial, e o escopo é o da empresa da característica (`company_id` explícito nas duas contagens) — referência de **outra** empresa não bloqueia a minha remoção (`T-DD-06`).

**Por que isso é `CORR-01` e não fase nova.** A guarda não cria conceito, endpoint, tabela ou código de erro de domínio — ela impede que a superfície entregue na F4 **quebre** o Catálogo. O `422` com `errors.attributes` é o mesmo formato que o Catálogo já devolve para validação de atributo; nenhum `code` novo foi inventado (o catálogo de L2 continua em **19**, com a décima nona vinda do grupo B).



---

## 3. Fechamento do contrato — `GRAF-COM-B1-ARQ-02` R6.3

A correção **não** podia ficar só no código: três das cinco entregas mudam o que o contrato **diz** sobre a superfície. A R6.3 fechou isso no `ARQ-02`, com sete registros `R6.3-1`…`R6.3-7` (§17.7) e propagação em quinze seções:

| Seção | O que mudou | Registro |
| --- | --- | --- |
| **§5.6.8** | `CB1-E09`/`CB1-E11` deixam de ser “dependência declarada” e passam a **contrato entregue**: filtros, `per_page` (padrão 15 / teto 100), ordenação fixa, envelope, `PATCH` idempotente, `404 rule_not_found` e a fronteira “estado só por `PATCH`” | `R6.3-3` |
| **§8.2 (linha 19)** | `configuration.rule_code_duplicated` — `422`, L2, âncora `errors.code`, com linha explicativa do índice que a origina | `R6.3-4` |
| **§11.1 (linha 19)** | mesma string/HTTP/camada + tabela de aplicação (quando, como é detectada, segurança multiempresa, fronteira com `rule_precedence_duplicated`) | `R6.3-4` |
| **§13.4** | `T-RL-16`…`T-RL-25` (dez linhas) | `R6.3-5` |
| **§13.4.1** | guarda `DD-01`: `T-DD-01`…`T-DD-06` + nota do controle negativo `NC-D1` | `R6.3-5` |
| **§13.10** | matriz consolidada: F3 8 · **F4 29** · guarda 6 · F1 10 · F5 11 · F6 9 · isolamento 6 · regressão 5 = **84** (**79** novos + **5** reexecutados) | `R6.3-5` |
| **§17.7** | o que a fase fechou, item por item, com código e teste | `R6.3-1`…`R6.3-7` |
| **§18** | `P-B1-16` e `P-B1-17` **encerradas**; `P-B1-18`/`P-B1-19`/`P-B1-20` abertas como **STOP** | `R6.3-6`/`R6.3-7` |
| **§19 / §20.1 / §20.2 / §20.4 / §21 / Anexo B** | gate da F4 reescrito; critérios **35–39**; contagem 84; **aceite medido** da R6.3; declaração de ausência com a distinção revisão × entrega; índice e rastreabilidade atualizados | `R6.3-5`/`R6.3-6` |

**O que a R6.3 preservou.** Todas as dez decisões `D-0`…`D-9` da R6 continuam valendo, inclusive `D-3` (`PUT` de **substituição integral**) e `D-9` (whitelist fechada): a nova linha 19 de §8.2 **não** reabre campo, `code` não virou opcional, `is_active` **não** entrou na whitelist, e `409` continua exclusivo da avaliação (`§4.13.2`). Nenhum `code` de §11.1/§11.2 foi renomeado ou removido.

**O que a R6.3 não decidiu.** As três lacunas do grupo C e da política de herança (`P-B1-18`…`P-B1-20`) seguem **STOP**: o contrato registra a lacuna, aponta de quem é a decisão e **não** escolhe por ela.

---

## 4. Testes entregues

| Teste | Arquivo | O que trava |
| --- | --- | --- |
| `T-RL-16` | `ItemCostRuleHttpTest:900` | `remove_resource` **sem** `value_resource_id` ⇒ `422 configuration.rule_effect_unsupported` + `errors.value_resource_id`; **omitido** e **nulo** produzem corpo idêntico (`D-3`); nenhuma regra gravada; o mesmo no `PUT`, com o corpo anterior intacto |
| `T-RL-17` | `ItemCostRulePrecedenceConflictTest:100` | corrida de `precedence` no `POST` traduzida (`errors.precedence`) e **rollback** completo |
| `T-RL-18` | `ItemCostRulePrecedenceConflictTest:163` | corrida de `precedence` no `PUT` mantém regra **e** conjunto de opções |
| `T-RL-19` | `ItemCostRulePrecedenceConflictTest:263` | `code` duplicado ⇒ `422 configuration.rule_code_duplicated`, ancorado em `errors.code`, **sem** `SQLSTATE` e **sem** `500` |
| `T-RL-20` | `ItemCostRulePrecedenceConflictTest:304` | `code` é único **só** no escopo empresa+item+versão — o mesmo `code` em outra versão/empresa é aceito |
| `T-RL-21` | `ItemCostRuleListStatusTest:73` | listagem filtra por item/versão, ordena `precedence,id` e **isola por empresa** (nunca devolve regra alheia) |
| `T-RL-22` | `ItemCostRuleListStatusTest:151` | `per_page` padrão 15, teto 100 e **recusa** acima do teto (não trunca em silêncio) |
| `T-RL-23` | `ItemCostRuleListStatusTest:216` | `PATCH /status` audita `item_cost_rule.status_changed` com antes/depois e é **idempotente** (reenvio não duplica rastro) |
| `T-RL-24` | `ItemCostRuleListStatusTest:279` | corpo do `PATCH` é fechado: `is_active` obrigatório/booleano, chave estranha recusada; desligar **não** apaga nem libera `precedence` |
| `T-RL-25` | `ItemCostRuleListStatusTest:324` | `GET` exige `view` e `PATCH` exige `update` — permissões **separadas**, cada uma negando `403` sem a sua |
| `T-DD-01` | `CatalogOptionReferenceGuardTest:66` | opção usada por **escolha de configuração** não é removida (`422 errors.attributes`) |
| `T-DD-02` | `CatalogOptionReferenceGuardTest:102` | opção usada por **conjunto de opção de regra** (FK-23) não é removida |
| `T-DD-03` | `CatalogOptionReferenceGuardTest:135` | mensagem reporta **as duas** contagens quando há as duas origens |
| `T-DD-04` | `CatalogOptionReferenceGuardTest:170` | opção **sem** referência continua removível (a guarda não fecha o caminho legítimo) |
| `T-DD-05` | `CatalogOptionReferenceGuardTest:199` | remoção da **característica** inteira é bloqueada enquanto uma opção dela está em uso |
| `T-DD-06` | `CatalogOptionReferenceGuardTest:229` | referência de **outra empresa** não bloqueia a minha remoção (escopo correto) |

Também ajustado: `ItemConfigurationServiceTest` (fronteira do catálogo de L2 de **18** → **19** códigos, agora afirmando a constante nova) e `ItemCostRulePrecedenceConflictTest` (casos `T-RL-17`…`T-RL-19` reescritos sobre o helper de corrida, com a asserção de `500` **substituída** pela de `422` — nenhuma asserção de outra natureza foi afrouxada).

---

## 5. Controle negativo — `NC-D1`

O grupo E só vale se as seis linhas `T-DD` **falharem** quando a guarda não existe. Sem isso, os seis casos seriam compatíveis com “a guarda nunca foi chamada” — verde por omissão.

**Mutação:** `CatalogItemService::assertOptionsNotReferenced` neutralizada com retorno imediato (uma linha), **só** para a rodada de controle.

| Passo | O que foi feito | Resultado |
| --- | --- | --- |
| 1 | retorno imediato em `assertOptionsNotReferenced` | — |
| 2 | `phpunit --filter=CatalogOptionReferenceGuardTest tests/Feature` | **os seis casos falham** (`T-DD-01`…`T-DD-06`), exatamente os que dependem da recusa |
| 3 | arquivo devolvido ao conteúdo original | `shasum -a 256` **idêntico** ao de antes da mutação |
| 4 | mesma seleção, já restaurada | **OK** — os seis voltam a passar |

O ponto do passo 3 é não deixar a mutação no caminho da rodada oficial: a suíte de §6 foi executada **depois** da restauração, com o arquivo conferido por checksum. Sem o controle, a guarda poderia estar morta e o relatório diria “verde”.

---

## 6. Validação executada

Todos os comandos foram rodados a partir da raiz do repositório, com o PHP **apenas** dentro do contêiner (`docker run … gpros-grafica-runtime:local`), porque a máquina de trabalho não tem PHP local.

| # | Comando | Resultado |
| --- | --- | --- |
| 1 | `phpunit --filter='(ItemCostRuleHttpTest\|ItemCostRulePrecedenceConflictTest\|ItemCostRuleListStatusTest\|CatalogOptionReferenceGuardTest)' tests/Feature` | **OK (27 tests, 479 assertions)**, `EXIT=0` |
| 2 | `infrastructure/tests/run-suites.sh suites` | unit **36 / 473** · feature **403 / 7.292** · full **439 / 7.765**; `steps_failed=0`, `suite_exit=0`, `EXIT=0` |
| 3 | `php artisan route:list --path=commercial/cost-rules` | **4** rotas (`GET`, `POST`, `PUT /{id}`, `PATCH /{id}/status`) — nenhuma `DELETE` |
| 4 | contagem de `ItemCostCodes::STATUSES` | **19** códigos (`codes()` = chaves do mapa) |
| 5 | `git status --porcelain backend` | **12** entradas: **8** `M` + **4** `??` |
| 6 | `git status --porcelain frontend` | **18** entradas, **todas herdadas** |
| 7 | `git rev-parse --short HEAD` | `20e2c6b` |

As evidências brutas estão em `docs/reports/evidence/GRAF-COM-B1-CORR-01/`:

| Arquivo | Conteúdo |
| --- | --- |
| `suites-2026-11-11.txt` | saída integral da suíte oficial (três recortes + `== resultado ==`) |
| `regras-direcionadas-27-479.txt` | saída da seleção direcionada (27 testes / 479 asserções) |
| `route-list-cost-rules.txt` | `route:list` do recurso de regras |
| `item-configuration-boundary-19-codes.txt` | teste de fronteira do catálogo de L2 em 19 códigos |

**[FATO]** As duas primeiras rodadas foram **reexecutadas ao final da fase**, depois de todos os ajustes de documento: a seleção direcionada voltou a **OK (27 tests, 479 assertions)** — o mesmo resultado do arquivo de evidência. Isso mostra que nada do que foi escrito em `docs/reports/` tocou o código executável.

**[FATO]** Nenhum `php -l` foi executado como etapa separada porque o *bootstrap* do PHPUnit já carrega e compila **todos** os arquivos que a suíte toca: um erro de sintaxe em qualquer um dos 12 arquivos da fase derrubaria as rodadas 1 e 2, que saíram verdes. Nenhuma migration foi executada (não há migration nesta fase) e o banco de **desenvolvimento** não foi consultado.

---

## 7. Contenção

| Item | Estado |
| --- | --- |
| Arquivos de produto alterados | **6**: `Routes/api.php`, `Controllers/ItemCostRuleController.php`, `Presenters/ItemCostRulePresenter.php`, `Services/ItemCostRuleService.php`, `Services/CatalogItemService.php`, `Support/ItemCostCodes.php` |
| Arquivos de produto criados | **2**: `Requests/ItemCostRuleIndexRequest.php` (74 linhas), `Requests/UpdateItemCostRuleStatusRequest.php` (48 linhas) |
| Arquivos de teste | **2** novos (`ItemCostRuleListStatusTest.php` 516 linhas, `CatalogOptionReferenceGuardTest.php` 474 linhas) + **2** ajustados (`ItemConfigurationServiceTest.php`, `ItemCostRulePrecedenceConflictTest.php`) |
| Diferença total em `backend/app` + `backend/tests` | **8** arquivos, `501(+) / 78(−)` |
| Migrations | **nenhuma** |
| Seeders / permissões / rotas fora de `commercial.cost_rules` | **nenhum** |
| Dependências (`composer.json`/`composer.lock`/`package-lock.json`) | **zero** alterações |
| `frontend/` | **intocado** — 18 entradas herdadas; o único `M` de manifesto é `frontend/package.json` (`script test:super-agent`, mtime de 27-out, anterior à fase e sem dependência nova) |
| `CostRuleValidator` | **sem alteração nesta fase** — o `case` do grupo A já está versionado em `d699253`; nenhuma validação anterior foi relaxada |
| Motor de cálculo (`ItemCostEffectApplier`) | **intocado** |
| Commit / push / deploy | **nenhum** |

**Estado do versionamento (`HEAD` = `20e2c6b`).** Só o **grupo A** já está versionado (`d699253`, 10-nov); os grupos **B**, **D** e **E** estão **apenas no working tree** — é exatamente o delta de `501(+) / 78(−)` em 8 arquivos rastreados mais os 4 arquivos novos. Nada desta fase foi commitado, e os dois commits no topo do log (`d699253`, 10-nov 15:14 — `F4-HTTP-02` com `FIX-04`/`FIX-05`; `20e2c6b`, 11-nov 07:50 — consolidação documental dela) são **anteriores** ao trabalho de hoje.

**Duas escolhas de contenção que valem registro.** (i) O grupo B fecha o `500` **traduzindo por nome de índice** em vez de acrescentar uma verificação sequencial de `code` antes do `INSERT` — a checagem prévia teria corrida e passaria a ser uma segunda fonte de verdade sobre unicidade. (ii) O grupo E coloca a guarda **no serviço**, não em cada `FormRequest`, para que todo caminho que apaga opção passe por ela (inclusive os futuros) e para que a recusa aconteça dentro da transação.

---

## 8. Não escopo declarado

| Item | Por que ficou de fora |
| --- | --- |
| `drift` / `snapshot` por HTTP (`F5-P02`) | **STOP** de contrato — `P-B1-18` |
| `copy` de configuração devolvendo prévia (`F5-P03`) | **STOP** de contrato — `P-B1-19` |
| Política de herança de escopo nunca concedido (`R06-P03`) | **STOP** de decisão gerencial — `P-B1-20` |
| Efeito `add_stage` | continua **desabilitado** (`D-B1-11`); a fase não o habilitou |
| F5 (snapshot/hash persistido), F6 (precificação), F7 (Super Agente) | fases seguintes; nenhum arquivo delas foi tocado |
| B2 (tela do gestor) | depende de `CB1-E09`/`CB1-E11` agora entregues, mas a tela é outra fase |
| Frontend de qualquer natureza | a SPEC não pediu tela e o contrato não mudou de forma que exija UI |
| `DELETE` de regra | §5.1 não prevê: desligar é `PATCH /status` |

---

## 9. Pendências

| ID | Pendência | Bloqueia |
| --- | --- | --- |
| **CORR-01-P01** | `P-B1-18` (`F5-P02`) — decidir se `drift`/`snapshot` ganham rota própria ou bloco em `preview`, no `B2/B3` | operação de `drift` por HTTP |
| **CORR-01-P02** | `P-B1-19` (`F5-P03`) — decidir se o `copy` de configuração devolve `cost_preview` | resposta de `CB1-E08` (hoje válida com chamada extra) |
| **CORR-01-P03** | `P-B1-20` (`R06-P03`) — política de herança de escopo nunca concedido, **travada por teste** enquanto aberta | fechamento da política de permissões do módulo |
| **CORR-01-P04** | o grupo E protege `store`/`update` do Catálogo; **não** existe (nem no contrato) caminho de exclusão de **item** que precise da mesma guarda — se o `B2` abrir esse caminho, a guarda tem de ser reusada | futuro, sem impacto hoje |
| **CORR-01-P05** | a árvore já vinha suja antes da fase (12 entradas em `backend`, 18 em `frontend`, nada commitado): separar o commit da `CORR-01` do que é herdado (`F4-HTTP-02`, fichas técnicas R13 F2/F3, super-agent) | rastreabilidade do commit |
| **CORR-01-P06** | nenhuma rodada CDP nesta fase: as rotas novas (`GET`, `PATCH /status`) foram provadas por teste de feature, não por navegador — o `B2` fará a primeira rodada de tela | homologação visual |

---

## 10. Declarações

1. **Somente** `backend/app/Modules/Commercial` (6 arquivos alterados + 2 criados) e `backend/tests/Feature` (2 arquivos criados + 2 ajustados) foram tocados nesta fase; `CostRuleValidator` **não** foi alterado hoje (o grupo A já está em `d699253`).
2. **Nenhuma** migration, seeder, permissão, model, dependência, configuração de infraestrutura ou arquivo de `frontend/` foi tocado.
3. **Nenhum** código de erro novo além de `configuration.rule_code_duplicated` (19º de L2, autorizado por §8.2/§11.1); nenhum código existente foi renomeado ou removido.
4. **Nenhuma** decisão `D-0`…`D-9` foi reaberta ou reinterpretada: `PUT` continua integral, a whitelist continua fechada e `is_active` continua fora dela.
5. **Nenhuma** alteração no motor de cálculo (`ItemCostEffectApplier` e `TechnicalSheetCostService` intocados; `CostRuleValidator` não foi tocado nesta fase).
6. **Nenhuma** alteração no comportamento de leitura de regras já gravadas: o grupo A só endurece a **escrita**; o grupo B só traduz uma falha que antes era `500`; o grupo D só acrescenta leitura e transição de estado; o grupo E só impede remoção que hoje termina em erro de banco.
7. A suíte oficial roda **verde** (`steps_failed=0`, `suite_exit=0`) e o controle negativo `NC-D1` prova que os testes do grupo E **não** são tautológicos.
8. O contrato foi fechado em `docs/reports/GRAF-COM-B1-ARQ-02.md` **R6.3**, com sete registros `R6.3-*` e critérios de aceite **35–39**.
9. **Nenhum** commit, push ou deploy foi feito; `HEAD` continua `20e2c6b`.
10. O grupo **C não foi implementado** por decisão de contrato — o STOP está registrado em `P-B1-18`/`P-B1-19` e **não** é dívida técnica desta fase.

