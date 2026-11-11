# GRAF-COM-B1-F4-FIX-04 — correção `A-1` (`remove_resource` sem `value_resource_id`)

**Veredito:** **CONCLUÍDO** — o único caminho que ainda aceitava uma regra
inavaliável foi fechado no validador de escrita, com `T-RL-15` e `T-RL-16`
travando os dois lados (a matriz de insumos e a recusa do valor), prova por
**2 controles negativos** e suíte oficial verde. Sem migration, sem `frontend/`,
sem dependência nova, sem commit.
**Data:** 10 de novembro de 2026
**Base:** contrato `GRAF-COM-B1-ARQ-02` **R6.2** (`P-B1-17(a)`, `P-B1-17(b)`),
`docs/reports/GRAF-COM-B1-ARQ-02-R6.2-relatorio.md` §4 (achado `A-1`) e
`docs/reports/GRAF-COM-B1-F4-HTTP-02-relatorio.md` (entrega da superfície HTTP).

## 0. Resumo do que mudou

| Arquivo | Natureza | Linhas |
| --- | --- | --- |
| `backend/app/Modules/Commercial/Services/CostRuleValidator.php` | **correção**: `case` de `remove_resource` em `assertEffectValues()` + docblock do método | 282-294 (docblock), 347-356 (`case`) |
| `backend/app/Modules/Commercial/Services/ItemCostRuleService.php` | **texto**: o bloco `[LIMITE DECLARADO]` virou a matriz vigente de `R6.2` (`P-B1-17(a)`) | 417-436 |
| `backend/tests/Feature/ItemCostRuleHttpTest.php` | **teste**: `T-RL-15` (768-898), `T-RL-16` (900-1160), `ruleAppliedComposition` (1167) e `ruleResourceIds` (1190), além das linhas `T-RL-15`/`T-RL-16` e da seção `R6.2` no docblock de classe (51-63) | 1.197 linhas (antes 964) |

Nenhum código do motor, nenhuma rota, controller, request, presenter, model,
migration ou arquivo de `frontend/` foi tocado.

## 1. O defeito (`A-1`)

`CostRuleValidator::assertEffectValues()` é o portão de **forma do valor** de
§4.4: ele já exigia `value_material_id` em `replace_material`, `value_minutes`
em `set_run_time`/`set_setup_time`, `value_resource_id` em `add_resource` — e
**não tinha caso para `remove_resource`**. O `switch` terminava sem `case` e o
método retornava em silêncio, de modo que o cadastro aceitava a regra e o
cálculo a recusava. O par, medido na R6.2:

| Caminho | Comportamento antes da correção |
| --- | --- |
| `POST /api/v1/commercial/cost-rules` sem `value_resource_id` | **`201`** — regra persistida |
| `ItemCostEffectApplier::removeResource()` com a mesma regra | **`422 configuration.rule_effect_unsupported`** (`sem value_resource_id`) |

A consequência não é cosmética: a regra nasce **impossível de calcular**, e com
ela o item inteiro — todo orçamento que use aquele item + versão cai em `422`,
com a causa apontada em `effect_type` e não no campo que o usuário deixou em
branco. O `remove_resource` depende do valor de um jeito que `remove_stage` não
depende: o alvo diz **de onde** o recurso sai (a etapa), e só o valor diz
**qual** recurso sai. Alvo sem valor é regra muda — não é “remover nada”, é
“remover algo que ninguém sabe o que é”.

## 2. Correção no validador

`assertEffectValues()` ganhou o `case` que faltava, com a mesma forma dos
irmãos (`A-1`, `P-B1-17(b)`):

```php
case CostRuleVocabulary::EFFECT_REMOVE_RESOURCE:
    if ($this->integer($payload['value_resource_id'] ?? null) === null) {
        $this->rejectValue($effect, 'value_resource_id');
    }

    return;
```

Três decisões de contrato preservadas:

- **Código de erro:** continua `422 configuration.rule_effect_unsupported`, via
  o `rejectValue()` que já existia — **nenhum `code` novo**. §8.2/§11.1 fecham o
  catálogo de `ItemCostCodes`, e “valor faltando” não é um erro diferente de
  “efeito sem o valor que ele exige”; o motivo viaja no rótulo
  (`{effect_type}` → `remove_resource (falta value_resource_id)`), que é a
  convenção que o aplicador já usa (`(sem value_resource_id)`). A âncora em
  `errors.value_resource_id` é a mesma dos outros efeitos.
- **Nada de semântica nova:** a recusa acontece **antes** de qualquer escrita
  (o validador roda no `Store`/`UpdateItemCostRuleRequest` e de novo no
  serviço), então não há regra criada pela metade, pivot de opções, nem
  `PUT` parcial aplicado. `POST` e `PUT` usam o mesmo portão.
- **`remove_resource` com valor continua idêntico:** o efeito segue
  **destrutivo** (§4.8), segue *no-op* quando o recurso **não está** na etapa
  (§4.4 #7) e segue sem exigir que o recurso pertença à composição (§5.6.6).

O docblock do método passou a declarar a regra: `remove_stage` dispensa valor
(o alvo basta), `remove_resource` **exige** — e cita a falta como a **mesma**
que `ItemCostEffectApplier::removeResource()` recusa, agora recusada antes.

## 3. Correção textual (`P-B1-17(a)`)

`ItemCostRuleService::assertValueReferences()` carregava um bloco
`[LIMITE DECLARADO]` que afirmava que §5.6.6 pede insumo “**e usado pela
versão**” e que a divergência estava registrada no relatório da fase. Depois da
R6.2 **não há divergência**: o contrato passou a exigir, do **insumo de valor**,
apenas existir **na empresa** (`D-6`), reservando a pertença à **composição**
para o **alvo estrutural** (`assertStructuralTargets()`). O bloco foi
substituído pela matriz vigente (§5.6.6, `R6.2`), que explica **por que** a
distinção é funcional — os três efeitos existem para mexer no que a composição
ainda não tem — e registra que a forma do valor continua sendo cobrada no
validador, inclusive `A-1`. Nenhuma linha de comportamento mudou aqui: é dívida
**textual**.

## 4. Testes novos

`T-RL-15` e `T-RL-16` entram na matriz de §13.4 da `F4` — que a `R6.2` deixou
com **19** linhas (`18 → 19`, total 68) e esta correção leva a **20** (total
**69**); `T-RL-15` já estava previsto na `R6.2` e é implementado aqui, `T-RL-16`
é a linha que faltava para o `A-1`. Os dois são de **transporte e contrato**:
caminho de produção completo (login real, token Sanctum, `company.context`,
`module.permission:commercial.cost_rules`, `Store`/`UpdateItemCostRuleRequest`,
controller, serviço e presenter), com ficha/versão montadas por
`BuildsItemCostFixtures` e concessão **explícita** do escopo (nunca por herança
do módulo-pai — `F3-SC-R06`).

### 4.1 `T-RL-15` — insumo de valor **fora da composição**

`test_t_rl_15_value_inputs_are_not_required_to_belong_to_the_composition`
prova a face **positiva** da matriz `R6.2`, a que a R6.2 fixou e que uma leitura
apressada de `A-1` poderia desfazer por excesso de zelo:

| Caso | Cenário | Esperado |
| --- | --- | --- |
| `replace_material` | `value_material_id` de material **da empresa** que a versão **não usa** | `201` |
| `add_resource` | `value_resource_id` de recurso **da empresa** que a etapa **não tem** | `201` |
| `remove_resource` | recurso **da empresa** que a etapa **não tem** | `201` (**no-op** na avaliação) |

O teste não confia no `201`: ele **aplica** a composição projetada
(`TechnicalSheetCostCompositionProjector::project()` →
`CompositionAssembler::applyCostRules()`) e afirma o efeito real — só
`replace_material` e `add_resource` aparecem em `applied_rules` **registrados**;
o `remove_resource` de recurso ausente aparece como **no-op** e **não** remove
nada (os recursos existentes seguem, mais o que o `add_resource` trouxe). É a
prova de que a dispensa da composição não é um buraco: o efeito é *avaliável* e
*faz o que promete*.

Ainda no mesmo teste, **insumo de valor estrangeiro** (material e recurso de
outra empresa) continua recusado com `404 configuration.reference_not_found`
**byte-idêntico** ao de id inexistente (asserção por comparação de JSON
normalizado, não por status) — `D-6` intacto: o caminho novo não abriu
enumeração de ids alheios.

### 4.2 `T-RL-16` — `remove_resource` **sem** o valor

`test_t_rl_16_remove_resource_requires_the_resource_on_write` é o teste do
defeito e cobre as cinco pontas em que `A-1` podia se esconder:

| Cenário | Esperado |
| --- | --- |
| `POST` com `value_resource_id: null` | `422` com `message`, `code = configuration.rule_effect_unsupported` e `errors.value_resource_id`; **nenhuma regra** persistida |
| `POST` com a chave **omitida** | resposta **idêntica** à do `null` (`D-3`: `null` e “ausente” são a mesma coisa na forma do valor) |
| `PUT` (troca de `set_run_time` para `remove_resource` sem valor) | `422` e a regra **anterior intacta** (`effect_type` continua `set_run_time`) |
| caminho válido (`remove_resource` **com** recurso) | `201`, regra **avaliável**, recurso **removido** de fato, efeito **destrutivo** |
| regra legada injetada no banco **sem** o valor | a **avaliação** segue recusando com o **mesmo** `code`/campo — a escrita agora concorda com o motor em vez de contradizê-lo |

A última linha é a que fecha o par: ela reproduz o estado pré-correção (o que o
`POST` gravava) por escrita direta na tabela e mostra que a correção **não mudou
o motor** — mudou quem **autoriza** chegar até ele. Regra antiga que já exista em
base continua sendo recusada pelo cálculo com o erro que sempre deu; a diferença
é que regra **nova** não nasce mais nesse estado.

### 4.3 Auxiliares e documentação de classe

- `ruleAppliedComposition(array $scene): AppliedCostComposition` — resolve a
  versão pelo caminho oficial (`TechnicalSheetService::findVersion`) e devolve a
  composição **aplicada**; é o que permite afirmar **efeito** em vez de status.
- `ruleResourceIds(TechnicalSheetCostComposition, int $stageIndex = 0): array` —
  ids de recurso por etapa, ordenados, para comparar antes/depois sem depender da
  ordem de retorno do banco.
- O docblock da classe ganhou as duas linhas em `## Matriz coberta (§13.4)` e a
  seção `## Insumo de valor × alvo (matriz R6.2 de §5.6.6)`, que passa a ser o
  lugar onde a distinção **fica escrita**: valor = existir na empresa (`D-6`);
  composição = só para o alvo estrutural (`T-RL-14`); forma do valor = validador
  (`T-RL-16`). Sem isso, o próximo leitor “consertaria” a dispensa de novo.

## 5. Prova

Todos os comandos rodaram no runtime de testes oficial
(`docker run --rm --network gpros_grafica_tests_network … gpros-grafica-runtime:local php vendor/bin/phpunit`),
com o log bruto arquivado em `docs/reports/evidence/GRAF-COM-B1-F4-FIX-04/`.

| # | Comando | Resultado |
| --- | --- | --- |
| 1 | `phpunit --filter '/(test_t_rl_15\|test_t_rl_16)/' tests/Feature/ItemCostRuleHttpTest.php` | **OK (2 tests, 55 assertions)** |
| 2 | `phpunit tests/Feature/ItemCostRuleHttpTest.php` (artefato completo) | **OK (12 tests, 269 assertions)** — antes: 10 / 214 |
| 3 | `phpunit` dos 7 arquivos comerciais (`ItemCostRuleHttpTest`, `ItemCostRuleEvaluationTest`, `ItemConfigurationHttpTest`, `ItemConfigurationServiceTest`, `ItemCostPreviewTest`, `ItemCostSnapshotTest`, `ItemCostTraceIntegrityTest`) | **OK (95 tests, 1.574 assertions)** |
| 4 | `infrastructure/tests/run-suites.sh suites` (suíte oficial, serial) | **unit 36/473 · feature 388/7.067 · full 424/7.540**, `steps_failed=0 suite_exit=0` |
| 5 | `php -l` em `CostRuleValidator.php`, `ItemCostRuleService.php`, `ItemCostEffectApplier.php` e `ItemCostRuleHttpTest.php` | **No syntax errors** nos quatro |

**Delta exato contra o estado entregue da `F4-HTTP-02`** (10/214 · feature
386/7.012 · full 422/7.485):

| Medida | Antes | Depois | Delta |
| --- | --- | --- | --- |
| `ItemCostRuleHttpTest` | 10 / 214 | 12 / 269 | **+2 / +55** |
| suíte oficial — feature | 386 / 7.012 | 388 / 7.067 | **+2 / +55** |
| suíte oficial — full | 422 / 7.485 | 424 / 7.540 | **+2 / +55** |
| suíte oficial — unit | 36 / 473 | 36 / 473 | 0 |

O delta da suíte é **exatamente** o das duas provas novas: nenhum teste alheio
mudou de contagem, o que confirma que a correção não alterou comportamento em
caminho já coberto. O único caminho que mudou — aceitar `remove_resource` sem
valor — **não tinha teste**: era o `A-1`.

## 6. Controles negativos

Os dois controles foram feitos **mutando o produto** (não o teste), rodando,
registrando a falha **e só então** restaurando — protocolo que a `F3` (`D-2`)
obrigou a inverter.

### 6.1 `NC-1` — validador sem a recusa

`CostRuleValidator::assertEffectValues()` teve o `case` de `remove_resource`
neutralizado (o `if` que chama `rejectValue()` removido, o `return` mantido).

```
1) ItemCostRuleHttpTest::test_t_rl_16_remove_resource_requires_the_resource_on_write
Expected response status code [422] but received 201.
Failed asserting that 201 is identical to 422.
… tests/Feature/ItemCostRuleHttpTest.php:915
FAILURES! Tests: 1, Assertions: 2, Failures: 1.
```

A falha é **exatamente** a do defeito original (`201` onde o motor recusa): o
teste mede o comportamento, não o texto do código. Restaurado e reconferido em
verde.

### 6.2 `NC-2` — no-op virou “mudou a composição”

`ItemCostEffectApplier::removeResource()` teve o cálculo de `changed` (δ de
contagem de recursos) forçado a `true`, simulando o erro oposto: tratar a
ausência como mudança.

```
1) ItemCostRuleHttpTest::test_t_rl_15_value_inputs_are_not_required_to_belong_to_the_composition
Só os efeitos que mudaram a composição entram no registro (§4.11).
Failed asserting that two arrays are identical.
Array &0 [ 0 => 'REGRA-…41', 1 => 'REGRA-…5D', + 2 => 'REGRA-…56' ]
… tests/Feature/ItemCostRuleHttpTest.php:865
FAILURES! Tests: 1, Assertions: 26, Failures: 1.
```

`T-RL-15` acusa o terceiro `rule_code` no registro: sem ele, `remove_resource`
de recurso ausente passaria a “registrar mudança” e o snapshot do orçamento
carregaria um efeito que não aconteceu (`D-B1-10`). Restaurado.

### 6.3 Restauração provada por hash

`shasum -a 256` antes e depois das duas mutações, na ordem: mutar → rodar →
**coletar o log** → restaurar → `diff` contra a cópia de segurança → hash.

| Arquivo | `sha256` final (idêntico ao anterior às mutações) |
| --- | --- |
| `CostRuleValidator.php` | `538b5631863cd0eea18ae98820484fe6a0ead1357a9d0e9a0d913ddb9f5d1a67` |
| `ItemCostEffectApplier.php` | `1da51bc821c423d597c5f5b06ac36346aea338126ad3c143b4e72a6d363ad5e6` |

`diff` vazio contra `/tmp/fix04/bkp/` nos dois arquivos, e a suíte oficial
reexecutada no estado final (§5, linha 4) — o verde é do código entregue, não de
um resíduo de mutação.

## 7. O que **não** mudou

A correção é de um caminho que não existia; tudo o mais foi conferido por
leitura e pela suíte:

| Objeto | Situação |
| --- | --- |
| Catálogo de `code` (`ItemCostCodes`, §8.2/§11.1) | **intacto** — nenhum `code` novo; `rule_effect_unsupported` reutilizado |
| Envelope de erro | **intacto** — `message`/`code`/`errors.<campo>`; a âncora é `value_resource_id`, como nos efeitos irmãos |
| `ItemCostEffectApplier` | **intacto** (hash idêntico, §6.3) — o motor já recusava; a escrita passou a concordar com ele |
| Semântica de `remove_resource` | **intacta** — destrutivo com valor, *no-op* sem o vínculo, sem exigir composição |
| `assertStructuralTargets()` / `assertValueReferences()` | **intactos** — `D-6` (existir na empresa; `404` indistinguível) e `T-RL-14` (alvo fora da versão ⇒ `422`) preservados, agora provados por `T-RL-15` |
| Rotas, controller, presenter, requests, model, migration | **intocados** — nenhuma migration nesta fase |
| Contrato `GRAF-COM-B1-ARQ-02` R6.2 | **intocado** — o texto já exigia exatamente o que agora está implementado; nada a corrigir, apenas `P-B1-17(a)`/`(b)` cumpridas |

**Sem mudança de contrato, portanto sem errata:** esta fase **fecha** duas
pendências e **não** abre nenhuma decisão nova ao Gerente. O único efeito
externo observável é a resposta `422` onde antes vinha `201` — que é o defeito.

## 8. Efeito sobre regras já gravadas

`T-RL-16` mede o caso: a regra legada (gravada antes da correção, sem o valor)
**continua** no banco e **continua** recusada pelo cálculo com o mesmo erro. A
correção não apaga, não migra e não corrige automaticamente nada — o que ela
impede é a **criação** de novas regras nesse estado. Regras antigas ficam
visíveis no cadastro (aparecem na listagem, podem ser editadas) e, ao serem
salvas, passam pelo portão novo: é a única via de saneamento, e ela é manual e
deliberada.

Nenhum dado de negócio foi criado, alterado ou apagado nos bancos de
desenvolvimento ou de teste por esta fase: os cenários rodam sob
`DatabaseTransactions` (rollback por teste) e as duas escritas diretas do
`T-RL-16` acontecem dentro da mesma transação.

## 9. Não escopo

Continuam **fora** desta correção, como declarado na SPEC:

- **`CB1-E09`** (versões/configurações de item), **`CB1-E11`** (ativação de
  regra) e a **prévia** de custo — nenhum arquivo tocado.
- **Aprovação** de escrita por categoria (categoria **B** de §7.4): criar/editar
  regra continua sem gate de aprovação; `A-1` **não** é categoria B, é forma de
  valor.
- **Tela do gestor** (`B2`) — sem `frontend/`.
- **Errata de contrato** — não necessária (§7).
- **Snapshot/hash** (`D-B1-10`) — nenhuma chave nova; `NC-2` só mostrou que o
  registro continua sendo “só o que mudou”.

## 10. Pendências

| ID | Pendência | Bloqueia? |
| --- | --- | --- |
| `FIX-04-P01` | **Regra legada órfã**: levantar em homologação/produção quantas regras `remove_resource` sem `value_resource_id` existem (`SELECT … WHERE effect_type = 'remove_resource' AND value_resource_id IS NULL`) antes do deploy, para dimensionar o saneamento manual | não (informativa; o cálculo já as recusava) |
| `FIX-04-P02` | `ItemCostRuleService` e `ItemCostRuleHttpTest` estão **não commitados** (herança da `F4-HTTP-02`, que não commitou) — separar o commit desta fase do commit da `F4` | não |
| `FIX-04-P03` | Evidências `*.log` em `docs/reports/evidence/GRAF-COM-B1-F4-FIX-04/` são **gitignored** (`.gitignore:62`) — os números ficam versionados neste relatório, os brutos ficam locais | não |
| `FIX-04-P04` | **Errata documental pendente**: registrar `T-RL-16` em §13.4/§13.10 da `R6.2` (F4 de 19 → **20**, total de 68 → **69**) e marcar `P-B1-17(a)`/`(b)` de §18 como **cumpridas** — esta fase **não** edita o contrato, só o código e o teste | não |
| `FIX-04-P05` | Cobertura de `assertEffectValues()` por **unidade** (teste de validador isolado) segue inexistente; hoje a prova é pela rota, que é o caminho que importa — registrar se o Gerente quiser a camada unitária | não |
| `FIX-04-P06` | *Working tree* com grande volume de `M`/`??` herdados de fases anteriores não commitadas — separar por fase antes de qualquer commit | não |

## 11. Declarações

- **Arquivos de produto alterados: 2** — `CostRuleValidator.php` (correção) e
  `ItemCostRuleService.php` (texto/docblock). **1 arquivo de teste** —
  `ItemCostRuleHttpTest.php`. **1 relatório** e **6 evidências**. Nada além.
- **Nenhuma** migration, seeder, dependência (`composer.json`/`package.json`),
  configuração de infraestrutura, rota, controller, request, presenter ou model
  foi tocado. **Nenhum** arquivo de `frontend/`.
- **Nenhum** dado de produção/homologação consultado; bancos `dev` e de teste
  não foram inspecionados por escrita.
- **Sem** commit, push, deploy ou build. `php -l` e a suíte oficial foram as
  únicas execuções.
- Ferramentas de análise: **CodeGraph** (`codegraph_explore` sobre
  `CostRuleValidator::assertEffectValues`,
  `ItemCostEffectApplier::removeResource` e
  `ItemCostRuleService::assertValueReferences`; índice atualizado, refletindo o
  estado final) e leitura direta para conferir linhas e docblocks. O índice
  reporta “no covering tests” para `assertEffectValues`/`removeResource` porque a
  cobertura agora é **indireta** (pela rota HTTP, em `ItemCostRuleHttpTest`) —
  é o que `T-RL-16` estabelece e o que `FIX-04-P05` registra como observação.
- **`CB1-E09`, `CB1-E11`, prévia, `B2`, `F5`, `F6` e `F7` não iniciados**; o
  efeito `add_stage` segue desabilitado.
