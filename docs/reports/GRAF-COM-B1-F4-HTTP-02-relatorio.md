# GRAF-COM-B1-F4-HTTP-02 — Relatório de entrega (**CONCLUÍDO**, com 1 desvio declarado)

**Fase:** F4 — superfície HTTP de gestão das regras de custo (`CB1-E10`, `GRAF-COM-B1-ARQ-02` R6.1 §5.6)
**Data:** 10 de novembro de 2026
**Branch / commit:** `main` / `544200d66d62b0676246916f5d316a5aa66ec861`
**Veredito:** **CONCLUÍDO com 1 desvio contratual declarado** — `POST`/`PUT /api/v1/commercial/cost-rules[/{id}]` entregues com 10 testes / 214 asserções verdes, regressão do módulo verde (155/2.097), suíte oficial verde (unit 36/473 · feature 386/7.012 · full 422/7.485) e 3 controles negativos provando que o artefato não é tautológico. O desvio é a dimensão “insumo **usado pela versão**” de §5.6.6 (linha 1552), **não** implementada por colidir com os efeitos `replace_material`/`add_resource` — ver §6.1 e a decisão pendente **P01**.

---

## 0. Controle da entrega

| Item | Valor |
| --- | --- |
| SPEC | `GRAF-COM-B1-F4-HTTP-02` (executa as decisões `D-0`…`D-9` abertas em `GRAF-COM-B1-F4-HTTP-01`) |
| Contrato-base | `GRAF-COM-B1-ARQ-02` **R6.1**: §5.1, §5.6.1–§5.6.6, §7.4, §8.1, §8.2 (linhas 10–18), §8.4, §8.6, §11.1, §11.3 |
| Pré-requisitos | `F4-01` (`CostRuleValidator`, camada 2), `F3` (escopos `commercial.cost_rules` provisionados), `B0.1` (`origin` na auditoria), `F4-P02` (motor de efeitos) |
| Arquivos de produto | **6** — 1 controller, 1 presenter, 2 requests, 1 service, 1 rota (**novos**: 5; **alterado**: `Routes/api.php`) |
| Arquivos de catálogo | **1** alterado — `Support/ItemCostCodes.php` (16 → **18** códigos de L2) |
| Arquivos de teste | **2** — `ItemCostRuleHttpTest.php` (novo, 865 linhas) e `ItemConfigurationServiceTest.php` (contagem do catálogo 16 → 18, L3 com nove itens) |
| Migration / seeder / dependência / `frontend/` | **0** |
| Commit / push / deploy / build | **nenhum** |
| Descoberta de código | `codegraph_explore` (MCP) sobre `ItemCostRuleService`/`CostRuleValidator`/`ItemCostRuleController`/rotas do Comercial, complementado por leitura direta dos requests, do presenter, do `ItemCostCodes` e do trait de fixtures |
| Evidências | `docs/reports/evidence/GRAF-COM-B1-F4-HTTP-02/` (**14** arquivos + `evidencias.md`) |

---

## 1. Veredito em uma frase

A superfície HTTP que faltava desde a `F4-HTTP-01` **existe e está coberta**: duas rotas sob `commercial.cost_rules` (`create`/`update`), camada 1 de transporte com **whitelist fechada de 29 chaves** (nada de descarte silencioso), camada 2 delegada ao `CostRuleValidator` já existente, persistência transacional com auditoria `origin = api`, `404` **indistinguível** para regra/referência inexistente ou de outra empresa e resposta completa em `data`. O catálogo congelado §11.1 cresceu **dois** códigos por decisão explícita (`configuration.rule_not_found`, `configuration.reference_not_found`) — o único acréscimo de contrato desta fase, registrado em §4 (`D-2`) e replicado no teste de catálogo. Um ponto fica **declarado como desvio**: §5.6.6 exige insumo “usado pela versão” e a entrega confere existência e empresa, não o vínculo com a composição (§6.1, decisão **P01**).

---

## 2. Pré-condições verificadas antes da implementação

| Item | Verificação | Resultado |
| --- | --- | --- |
| Rotas existentes | `grep -c 'cost-rules' backend/app/Modules/Commercial/Routes/api.php` | `0` antes da fase (superfície vazia, como a `F4-HTTP-01` mediu) |
| Validador de camada 2 | `CostRuleValidator` (722 linhas) | Existe e cobre 5 dos 6 códigos de §8.2 linhas 10–15; chamado **apenas** por 1 teste até então |
| Escopos de permissão | `migrations-core/2026_11_04_1200*` (F3) | `commercial.cost_rules` provisionado e concedido ao grupo gestor |
| Catálogo de códigos | `ItemCostCodes::CODES` | **16** códigos de L2, sem `rule_not_found`/`reference_not_found` (§7 da `F4-HTTP-01`) |
| Motor de efeitos | `ItemCostEffectApplier` / `ItemCostRuleEvaluationTest` | 16 testes verdes — nenhuma alteração nesta fase |
| Ambiente de teste | `infrastructure/tests/run-suites.sh` | Único caminho executável: contêiner `gpros-grafica-runtime:local`, rede `gpros_grafica_tests_network`, MySQL de testes |

---

## 3. O que foi entregue — arquivo a arquivo

| Arquivo | Linhas | Papel |
| --- | --- | --- |
| `app/Modules/Commercial/Routes/api.php` (**M**, +24) | — | `Route::prefix('api/v1/commercial/cost-rules')` com `token.expiration`, `auth:sanctum`, `company.context`, `password.changed`; `POST /` com `module.permission:commercial.cost_rules,create` e `PUT /{id}` (`whereNumber`) com `…,update`. Prefixo **próprio** (não sob `configurations`) porque o escopo de permissão é outro (`CB1-E10` × `CB1-E08`). Sem `GET`, sem `DELETE` (§5.1/§5.6.2). |
| `app/Modules/Commercial/Controllers/ItemCostRuleController.php` (**novo**) | 101 | Controller **fino**: sem regra de negócio e sem `try/catch` de domínio (o `ItemConfigurationException` se renderiza com `code` + `errors` + status de §11.3). `companyId()` lê `$request->attributes->get('company_id')` — **nunca** o corpo (§8.4/§8.6). `store` → `201`, `update` → `200`, ambos com `data` + `message`. |
| `app/Modules/Commercial/Requests/StoreItemCostRuleRequest.php` (**novo**) | 283 | Camada 1 de §8.1: presença, tipo, formato decimal (`DECIMAL_15_4`/`12_4`/`16_6`/`10_4`) e faixa. `COLUMN_KEYS` (27) + `ACCEPTED_KEYS` (29, com `precedence` e `option_ids`), `REJECTED_KEYS` (`company_id`, `is_active`) com mensagem própria, `unknownKeys()` recusando **pelo nome** no envelope de camada 1 (`message` + `errors.<chave>`, **sem** `code`), `rulePayload()` sempre completo (ausente → `null`) e `optionIds()` lendo do **payload original** — porque o `normalized()` do validador descarta `option_ids` de propósito (`D-4`). |
| `app/Modules/Commercial/Requests/UpdateItemCostRuleRequest.php` (**novo**) | 55 | Herda a whitelist e relaxa três coisas de §5.6.3: imutáveis opcionais (eco idempotente; divergência → `422` **sem** `code`, camada 1), `precedence` continua obrigatória e `is_active` continua rejeitada (`D-8`). |
| `app/Modules/Commercial/Services/ItemCostRuleService.php` (**novo**) | 587 | Camada 2 + persistência, com os portões nesta ordem (`404` de escopo → forma/pertença de opções → referências → alvos estruturais). `create`/`update` transacionais com `syncOptions()` e `AuditLogService->log(...)` na **mesma** transação; `find()` isolado por empresa; `applyImmutables()`, `assertStructuralTargets()`, `assertValueReferences()`, `assertOptionSet()`, `isNewReference()`. Única correção de compilação da fase: `use App\Modules\Commercial\Support\CostRuleVocabulary;`. |
| `app/Modules/Commercial/Presenters/ItemCostRulePresenter.php` (**novo**) | 135 | Corpo de §5.6.2: `catalog_item` (id/unit/nome), `technical_sheet` (id/code/version_id/version_label/version_status), campos da regra com **decimais como string** na escala da coluna (`D-B1-08`), `options` ordenadas, `precedence`, `is_active`. Fora do corpo: `company_id`, `created_by`, carimbos (`D-9`). |
| `app/Modules/Commercial/Support/ItemCostCodes.php` (**M**, +24/−2) | — | `RULE_NOT_FOUND = 'configuration.rule_not_found'` e `REFERENCE_NOT_FOUND = 'configuration.reference_not_found'` com status `404` e mensagens no mapa; docblock 16 → **18** códigos de L2 (R6.1). |
| `tests/Feature/ItemCostRuleHttpTest.php` (**novo**) | 865 | 10 testes / 214 asserções — ver §5. |
| `tests/Feature/ItemConfigurationServiceTest.php` (**M**, +19/−9) | — | Contagem do catálogo **16 → 18**, lista de L3 ampliada para **nove** códigos e comentários reescritos: o catálogo deixou de ser “16 fixos” por decisão de contrato, não por descuido. |

Nenhum arquivo de `frontend/`, migration, seeder, `composer.json`/`package.json`, model ou outro presenter foi tocado. `git status --porcelain backend` = **9 entradas** (3 `M` + 6 `??`); `git diff --stat backend` = `3 files changed, 60 insertions(+), 9 deletions(-)`. Em `docs/`, esta fase acrescenta **um** arquivo novo (`GRAF-COM-B1-F4-HTTP-02-relatorio.md`) e a pasta de evidências; o `M` em `docs/reports/GRAF-COM-B1-ARQ-02.md` é **herdado** das fases **R6/R6.1** (consolidação das decisões `D-0`…`D-9` no contrato), não desta entrega.


---

## 4. As 10 decisões abertas na `F4-HTTP-01` — como ficaram

| # | Lacuna (F4-HTTP-01) | Decisão implementada | Onde se prova |
| --- | --- | --- | --- |
| `D-0` | Gate de aprovação de **categoria B** com `payload_fingerprint` (§7.4) | **Resolvido pelo contrato, e implementado como escrito:** a R6 fixa a autoridade — **gestor humano** escreve com auditoria; **agente** é categoria B e, **sem** mecanismo de aprovação, fica **`deny`**. A entrega é a superfície **humana** (`auth:sanctum` + `commercial.cost_rules:create/update` + auditoria), e não existe caminho de agente para burlar: `grep -rn 'ToolDef\|AutomationTool\|tool_registry' app` → **0**. Nenhum gate a implementar nesta fase; ele volta a ser obrigatório **se** e **quando** a escrita for exposta a agente (**P02**). | `Routes/api.php`, `grep` acima, auditoria com `origin = api` (§5) |
| `D-1` | Origem do `technical_sheet_version_id` | **Vem do payload** (é a 2ª de `COLUMN_KEYS`) e é **validada**: a versão precisa existir na empresa **e** pertencer ao item informado; senão `404 configuration.reference_not_found`. Nada é derivado no servidor para regras (`CB1-E09` endereça por item/versão). | `resolveVersion()`/`resolveVersionById()`, `T-RL-14` (alvo estrutural) e `404` de escopo |
| `D-2` | Qual código para “regra inexistente” | **`configuration.rule_not_found`** (novo, `404`), porque `configuration.not_found` fala da **configuração de item** e não descreve o sujeito “regra”. Catálogo de L2: **16 → 18**. | `ItemCostCodes:93,138,164`; `ItemConfigurationServiceTest` (18/nove); `T-RL-13` |
| `D-3` | Semântica do `PUT` (23 colunas condicionais) | **Substituição integral**: o corpo é o conjunto completo e **omitido = `null`** (limpo), porque em `PUT` parcial “ausente” e “nulo” seriam indistinguíveis. `rulePayload()` materializa as 29 chaves sempre; imutáveis (`catalog_item_id`, `technical_sheet_version_id`, `code`) só aceitam o valor persistido. | `UpdateItemCostRuleRequest`, `rulePayload()`, `T-RL-12` |
| `D-4` | `option_ids` fora do `normalized()` | **Aceito como 29ª chave** e persistido em `item_cost_effect_rule_options`; `optionIds()` lê do payload original (o validador descarta de propósito) e `syncOptions()` **apaga e regrava** dentro da transação — `attribute_option_in` passa a ser criável por HTTP. | `T-RL-11` (persistência/substituição) e `T-RL-11` (rollback); `NC-2` |
| `D-5` | Pertença de alvo na escrita (§5.6 vs `CostRuleValidator:32-38`) | **Conferida no serviço**, apenas para referências **novas**: `target_stage_id`/`target_material_link_id` devem pertencer à versão da regra → `422 configuration.rule_target_foreign`. Referência já persistida (no `PUT`) não é revalidada — o alvo permanece na versão de origem por construção. | `assertStructuralTargets()` + `isNewReference()`, `T-RL-14` (alvo estrutural) |
| `D-6` | Insumo estrangeiro: `422` ou `404` | **`404 configuration.reference_not_found`**, com corpo **idêntico** para inexistente e de outra empresa (mesma `message`, mesmo status, mesma âncora `errors.<campo>`) — §8.6: `403`/`422` diferenciado enumeraria registro alheio. Cobre `technical_sheet_version_id`, `value_material_id` e `value_resource_id`. **Desvio parcial declarado:** §5.6.6 linha 1552 pede também “insumo **usado pela versão**”, não implementado — §6.1. | `assertValueReferences()`, `T-RL-14` (referências de valor) e `NC-1` |
| `D-7` | `409 rule_conflict` na escrita | **Não existe na escrita.** Conflito é semântica de **avaliação** (`ItemCostEffectApplier`), e duplicá-la no cadastro criaria duas verdades (P1). O cadastro recusa apenas o que é dele: `422 rule_precedence_duplicated`. | `T-RL-09`; nenhuma menção a `rule_conflict` nas rotas |
| `D-8` | `is_active` no corpo | **Rejeitado** no `POST` **e** no `PUT` (`REJECTED_KEYS`, mensagem própria, camada 1 sem `code`); o estado é do servidor — `true` na criação e preservado do banco na edição. Ligar/desligar é `CB1-E11`. | `T-RL-10`; corpo com `is_active: true` |
| `D-9` | Corpo de resposta, `201`/`200` e chaves desconhecidas | Envelope `{ data, message }`; `201` no `POST` e `200` no `PUT`; **whitelist fechada** de 29 chaves com recusa **pelo nome** (nada de descarte silencioso do `normalized()`); `company_id`/`created_by` **não** voltam no corpo. | `ItemCostRulePresenter`, `StoreItemCostRuleRequest::unknownKeys()`, `T-RL-10`, teste de envelope |

**Consequência contratual registrada:** o catálogo §11.1 (“congelado”) cresceu **dois** códigos nesta fase. Não foi acidente de implementação — foi a única saída que respeita §8.6 (não enumerar outro tenant) e §11.1 (todo `code` tem status e mensagem). Por isso o teste de catálogo passou a exigir **18** e a lista de L3 **nove** itens (`D-B1-08`/`rule_target_foreign` inclusive): a contagem é a trava de regressão da decisão.


---

## 5. Matriz de testes — `ItemCostRuleHttpTest` (10 / 214)

Todos pelo **caminho de produto** (login real → `Authorization: Bearer` → rota real), com `BuildsItemCostFixtures` + `DatabaseTransactions`. `costAsUser()` faz `Auth::forgetGuards()` a cada troca de ator: sem isso o `RequestGuard` mantém o usuário da requisição anterior e o teste de isolamento passaria sem isolar nada.

| Teste | O que prova |
| --- | --- |
| `test_store_creates_rule_with_the_contract_envelope` | `201` + envelope completo (`catalog_item`, `technical_sheet`, `condition_type`, `effect_type`, `target_stage_id`, `value_minutes` **`"2.5000"`** como string, `options: []`, `precedence`, `is_active: true`), `company_id`/`created_by` **ausentes** do corpo, linha persistida com a empresa do contexto e a autoria do ator, auditoria `item_cost_rule.created` com `origin = api` e `before_json` nulo |
| `test_t_rl_09_precedence_is_unique_inside_the_context_company` | `precedence` única **dentro** da empresa: a segunda com o mesmo valor recebe `422 configuration.rule_precedence_duplicated` + `errors.precedence` e **não** grava; a mesma precedência em **outra** empresa é aceita |
| `test_t_rl_10_closed_whitelist_rejects_state_tenant_and_unknown_keys` | 5 chaves fora da whitelist (`is_active`, `company_id`, `id`, `compare_option_ids`, `regra_inexistente`) → `422` com mensagem **por chave** e **sem** `code`; nenhuma grava linha; `is_active` também recusado no `PUT`, que preserva o estado do banco (`D-8`/`D-9`) |
| `test_t_rl_11_option_set_is_persisted_and_replaced` | `attribute_option_in` com `option_ids` grava o pivot; um segundo `PUT` **substitui** o conjunto (o removido sai, o novo entra); `data.options` acompanha |
| `test_t_rl_11_option_set_failure_rolls_back_the_rule` | falha forçada no `creating` do pivot (`withoutExceptionHandling`): a transação reverte e a **regra não existe** — não há rastro de escrita parcial |
| `test_t_rl_12_put_replaces_the_body_and_refuses_divergent_immutables` | `PUT` substitui o corpo (`name`, `notes`, `precedence`, `effect_payload`), limpa o omitido; `code`/`catalog_item_id`/`technical_sheet_version_id` divergentes → `422` de camada 1 **sem** `code`; eco do valor persistido é aceito |
| `test_t_rl_13_put_returns_the_same_404_for_unknown_foreign_and_deleted_rule` | três sujeitos (`id` inexistente, regra de **outra** empresa, regra descartada por *soft delete*) respondem **o mesmo** `404 configuration.rule_not_found`, com o mesmo corpo — a comparação é feita entre as três respostas |
| `test_t_rl_14_value_references_are_indistinguishable_unknown_or_foreign` | em `POST` **e** `PUT`, `technical_sheet_version_id`/`value_material_id`/`value_resource_id` de outra empresa e id inexistente devolvem `404 configuration.reference_not_found` idêntico em `message`, status e âncora |
| `test_t_rl_14_structural_target_must_belong_to_the_rule_version` | `target_stage_id`/`target_material_link_id` de **outra versão** → `422 configuration.rule_target_foreign` com `errors.target_stage_id`; referência nova apenas (`isNewReference`) |
| `test_store_returns_the_same_404_for_unknown_and_foreign_item` | `catalog_item_id` inexistente e de outra empresa respondem o mesmo `404 configuration.item_not_found` — o portão de escopo vem antes de qualquer outro |

**Ajuda de cenário acrescentada** (`ruleScene`/`ruleToken`/`rulePayload`/`ruleAttribute`): provisiona o módulo-pai `commercial`, o escopo `commercial.cost_rules` e a concessão explícita no grupo do ator, devolve token de **login real**; `rulePayload()` monta o corpo §5.6.2 completo com `code`/`name` únicos e aplica os *overrides* **chave a chave**, para que um `null` explícito sobreviva ao *merge*.


---

## 6. Limites e desvio contratual declarados

### 6.1 Desvio declarado — §5.6.6 exige insumo **usado pela versão**; a entrega confere só empresa e existência

§5.6.6 (linha 1552) prescreve, para `value_material_id`/`value_resource_id`: *“insumo da empresa **e usado pela versão**”* → `404 configuration.reference_not_found`. `assertValueReferences()` implementa **a primeira metade** (existe **e** é da empresa, respondendo `404` indistinguível entre inexistente e estrangeira, como §8.6 manda) e **não** implementa a segunda: não verifica se o insumo está vinculado à versão da regra.

**Por que não foi implementado:** a amarração tornaria os efeitos `replace_material` e `add_resource` **incriáveis por HTTP** — a razão de existir desses efeitos é apontar para um material/recurso que a composição daquela versão **ainda não usa**; exigir “usado pela versão” reprovaria exatamente o caso legítimo. As duas prescrições não podem valer ao mesmo tempo para todos os `effect_type`.

**Por que não foi decidido aqui:** escolher entre (a) aplicar a amarração apenas aos efeitos que **consomem** insumo já vinculado, (b) restringi-la por `effect_type` em tabela explícita, ou (c) remover a exigência do contrato é **decisão de contrato** (R6.2), não de engenharia — mesma natureza dos `D-0`…`D-9`, e a fase não tinha delegação para reabri-los. Registrado como **P01**, o item de maior prioridade desta entrega. Nenhum teste foi escrito para mascarar o desvio: `T-RL-14` cobre o que **foi** implementado.

### 6.2 Demais limites (conscientes, sem desvio de contrato)

| # | Limite | Razão |
| --- | --- | --- |
| 1 | **Sem gate de aprovação de categoria B** | `D-0` fixa a autoridade: **gestor humano** escreve com auditoria; **agente** é categoria B e, **sem** mecanismo de aprovação, fica **`deny`**. Como não há registro de ferramenta de agente no produto (`grep` em §4), o `deny` é o estado atual — nada a implementar nesta fase. O gate segue pré-requisito de exposição por agente (**P02**). |
| 2 | **Sem `GET`, sem listagem e sem rota de status** | §5.6.2 fixa `POST`/`PUT`; `CB1-E11` é quem desliga a regra. A tela do gestor (**B2**) depende de leitura — **P03**. |
| 3 | **Sem `DELETE`** | §5.1: desativar é `is_active`, e `is_active` é do servidor (`D-8`). |
| 4 | **`effect_payload` validado apenas como estrutura** (`array`) | A semântica de cada `effect_type` é do motor (`ItemCostEffectApplier`); duplicá-la no cadastro criaria duas verdades — mesma razão do `D-7`. |
| 5 | **`422` de camada 1 não tem `code`** | É o envelope padrão do Laravel (§8.1). Só erro de domínio carrega `code` + status de §11.1. |
| 6 | **Corrida em `precedence` não é traduzida** | A unicidade é conferida por consulta **e** garantida pelo índice `item_cost_effect_rules_company_item_version_precedence_unique`; numa corrida real a violação do índice não é convertida em `422 rule_precedence_duplicated` (responderia `500`). Sem teste concorrente — **P04**. |

---

## 7. Não escopo — confirmadamente intocado

| Item | Estado |
| --- | --- |
| `frontend/` (tela do gestor, B2) | **0 arquivos** — nenhuma alteração |
| `CB1-E09` (configuração de item por versão) | não iniciado |
| `CB1-E11` (`is_active` / status da regra) | não iniciado |
| `preview`, `snapshot`, herança e motor L3 | inalterados (regressão verde em §8) |
| Migration, seeder, `CoreModuleSeeder`, `migrations-core` | **0** — os escopos já vinham da F3 |
| Dependência (`composer.json`/`package.json`), configuração, infraestrutura | **0** |
| Model, presenter ou service de outra fase | **0** — só o `ItemCostRuleService` novo e o `ItemCostCodes` |
| Commit / push / deploy / build | **nenhum** |
| Banco de desenvolvimento | **não consultado** |


---

## 8. Validação

### 8.1 Execução (ambiente exclusivo de testes)

| Medição | Comando | Resultado |
| --- | --- | --- |
| Teste direcionado | `phpunit tests/Feature/ItemCostRuleHttpTest.php` | **OK (10 tests, 214 assertions)** |
| Idem, **após** os três controles negativos | idem | **OK (10 tests, 214 assertions)** |
| **Validação final combinada** (estado entregue) | `phpunit tests/Feature/ItemCostRuleHttpTest.php tests/Feature/ItemConfigurationServiceTest.php` | **OK (34 tests, 814 assertions)** — `EXIT=0` |
| Regressão do módulo (11 arquivos) | `phpunit tests/Feature/{ItemConfigurationHttpTest,ItemConfigurationServiceTest,ItemCostPreviewTest,ItemCostRuleEvaluationTest,ItemCostSnapshotTest,ItemCostTraceIntegrityTest,CatalogModuleTest,TechnicalSheetCostCalculationTest,CommercialManagerIdentificationTest,CommercialProvisioningTest,CommercialRollbackTest}.php` | **OK (155 tests, 2097 assertions)** |
| Suíte oficial — unit | `infrastructure/tests/run-suites.sh suites` | **OK (36 tests, 473 assertions)** |
| Suíte oficial — feature | idem | **OK (386 tests, 7012 assertions)** |
| Suíte oficial — full | idem | **OK (422 tests, 7485 assertions)** |
| Resumo | `summary.txt` | `steps_failed=0 suite_exit=0 suites_ran=1` |
| Lint | `php -l` em 9 arquivos | **0 erros de sintaxe** |

A suíte oficial foi **reexecutada no estado final** (depois da restauração do `ItemCostRuleService` e da correção do catálogo 16 → 18), exatamente para que a evidência não carregue a janela em que os controles negativos estavam mutados. `ItemCostRuleService.php` está byte a byte idêntico ao backup (`diff` vazio, SHA-256 `2c868dec…bbd85`).

### 8.2 Controles negativos — o artefato não é tautológico

Protocolo: cópia de segurança em `/tmp`, mutação mínima, **coleta do log antes de restaurar**, restauração provada por `shasum -a 256` + `diff` vazio, `php -l` limpo. SHA-256 de `ItemCostRuleService.php`: `2c868dec…bbd85`, **idêntico** antes e depois das três vezes.

| # | Mutação | Teste que falhou | Assinatura |
| --- | --- | --- | --- |
| `NC-1` | remoção do filtro `company_id` na consulta de **material** de `assertValueReferences()` | `test_t_rl_14_value_references_are_indistinguishable_unknown_or_foreign` | `Expected [404] but received 201` (10 tests, 191 assertions, 1 failure) |
| `NC-2` | remoção do `delete()` em `syncOptions()` | `test_t_rl_11_option_set_is_persisted_and_replaced` | `Expected [200] but received 500` — `Duplicate entry …` no pivot (10/204, 1 failure) |
| `NC-3` | divergência de imutável deixando de recusar em `applyImmutables()` | `test_t_rl_12_put_replaces_the_body_and_refuses_divergent_immutables` | `Expected [422] but received 200` (10/199, 1 failure) |

Cada mutação foi revertida **antes** da rodada seguinte; a última rodada (`f4http-02-targeted-after-restore.log`) voltou a **10/214 verde**, e a validação final combinada (`f4http-02-final-validation.log`) fechou em **34/814**. Os três logs de falha estão versionados como `f4http-02-nc1.log`, `f4http-02-nc2.log` e `f4http-02-nc3.log`.

### 8.3 Investigação de três suspeitas de defeito de produto — **todas exoneradas**

Durante o diagnóstico, três pontos foram tratados como possível defeito **de produção**: (1) ausência de `where('company_id')` na consulta de material; (2) `syncOptions()` sem `delete()`; (3) verificação de imutável contornada. Nenhum dos três o era: **o serviço não foi alterado em nenhum momento desta fase** — as falhas iniciais estavam no **artefato de teste** (fixtures e asserções) e foram corrigidas lá. A prova de que os três guardas são **reais e exercitados** está na §8.2: mutar cada um faz o teste correspondente falhar com assinatura própria (`201`, `500` e `200` em vez de `404`, `200` e `422`). O registro é mantido porque a exoneração é **verificável nos logs** (`nc1.log`…`nc3.log`), não anedota — e porque `ItemCostRuleService.php` terminou a fase com SHA-256 idêntico ao backup (`2c868dec…bbd85`, `diff` vazio).


---

## 9. Pendências

| ID | Pendência | Natureza / bloqueia o quê |
| --- | --- | --- |
| **P01** | **Errata de §5.6.6 linha 1552**: decidir entre (a) amarrar “insumo usado pela versão” só aos `effect_type` que consomem insumo já vinculado, (b) tabela explícita por `effect_type`, ou (c) remover a exigência do contrato. Hoje a entrega faz existência + empresa (§6.1). | **Contrato (R6.2).** Não bloqueia `B2` (cadastro funciona); bloqueia o **fechamento formal** da conformidade da F4 |
| **P02** | Gate de aprovação de categoria B (`payload_fingerprint`) — só quando existir escrita por agente | Contrato + engenharia. Não bloqueia esta fase (`deny` é o estado atual) |
| **P03** | `B2` depende de **leitura**: `GET /commercial/cost-rules` (listagem por item/versão) e rota de status de `CB1-E11` | Fase seguinte. Sem isso o gestor não enxerga nem desliga a regra |
| **P04** | Corrida em `precedence`: violação do índice único não é traduzida em `422 rule_precedence_duplicated` (responderia `500`); sem teste concorrente | Robustez. Baixo risco, alto custo de reproduzir |
| **P05** | `T-RL-09`…`T-RL-14` cobrem a superfície, mas **não** há caso de `CostRuleValidator` chamado pelo `Request` para cada combinação `condition_type` × `effect_type` (a matriz completa é do motor) | Cobertura. Complementa `ItemCostRuleEvaluationTest` (16 testes), que é de avaliação |
| **P06** | Documentos históricos (`F3-CF-02B`, `F3-CF-02E`, `F3-CF-02F`) citam “16 códigos” — **não** foram reescritos, porque descrevem o estado da época | Documental. O contrato §11.1 (R6.1) já fixa 18 |
| **P07** | *Working tree* com alterações de fases anteriores (`docs/` e `backend/`) — separar o commit desta fase | Processo. Mensagem sugerida: `feat(commercial): superficie HTTP de regras de custo (GRAF-COM-B1-F4-HTTP-02)` |

---

## 10. Declarações finais

1. **Escopo cumprido:** `POST` e `PUT` de `CB1-E10` implementados, com camada 1 de transporte, camada 2 de domínio (validador existente reaproveitado, sem reimplementar regra), persistência transacional, auditoria e resposta de contrato.
2. **Contrato honrado:** as 10 decisões `D-0`…`D-9` foram seguidas conforme a R6/R6.1; o único acréscimo de catálogo (`rule_not_found`, `reference_not_found`) é **o que a R6/R6.1 determina**, não invenção — e o teste de catálogo passou a exigir **18** para travar o número.
3. **Um desvio, declarado e não escondido:** §5.6.6 “insumo usado pela versão” (§6.1), com o conflito demonstrado e a decisão devolvida ao contrato (**P01**). Nenhum teste foi ajustado para mascarar esse ponto.
4. **Nenhuma regra de negócio duplicada:** conflito (`D-7`), aptidão/`D-2`, semântica de `effect_payload` continuam exclusivamente no motor.
5. **Isolamento multiempresa verificado por teste**, não por inspeção: `404` indistinguível em item, regra e referências; `company_id` recusado no corpo e lido só do contexto.
6. **Qualidade executada, não presumida:** 10/214 direcionados, 155/2.097 de regressão, 36/473 + 386/7.012 + 422/7.485 na suíte oficial, `php -l` limpo em 9 arquivos e **3** controles negativos com restauração provada por SHA-256.
7. **Nada fora do escopo foi tocado:** sem migration, seeder, dependência, configuração, `frontend/` ou model; banco de desenvolvimento não consultado.
8. **Sem commit, push, deploy ou build** — a entrega para aqui, aguardando avaliação e a decisão de **P01**.

---

*Fim do relatório.*
