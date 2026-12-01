# GRAF-COM-B1 F4-P02/P03/P04 — condições de regra e dado de apoio (relatório)

**Veredito: CONCLUÍDO** para **F4-P03** e **F4-P04**; **FECHADO COM RESSALVA**
para **F4-P02** (a condição continua sem fonte de dado, mas deixou de ser
ambígua: agora é **recusada** nos dois lados). Sem migration, sem schema, sem
`frontend/`, sem dependência, sem commit/push/deploy; **F5 não iniciado**.

Fase anterior: `docs/reports/GRAF-COM-B1-F4-01-relatorio.md`.

## 1. O que estava aberto

| ID | Pendência herdada do F4-01 | Situação agora |
| --- | --- | --- |
| **F4-P02** | `has_customer_material` sem fonte de schema (coluna/flag inexistente); condição documentada e não avaliável | **Recusa explícita** com `422 configuration.rule_condition_invalid` em `condition_type`, na leitura **e** no cadastro. Nenhum campo inventado. Implementação real continua dependendo de decisão do Gerente. |
| **F4-P03** | condição por atributo e por medida não era exercitada nesta porta | **Fechada** com `T-RL-09` (atributo/opção) e `T-RL-10` (medida na condição × medida exigida pelo efeito, `T-CF-09`), sobre configuração real do item. |
| **F4-P04** | nenhum código próprio para "valor ausente" e para precedência de faixa | **Fechada** com a validação de leitura `assertConditionData()`: faixa sem limite, faixa invertida, medida fora do vocabulário, atributo ausente, conjunto de apoio vazio, opção/booleano de comparação ausentes — todos `422` com o **campo** culpado, sem alargar o envelope congelado. |

## 2. O defeito que a P04 escondia

`withinRange()` comparava só o que existia: com `compare_number_max` nulo, a
condição `attribute_number_between` era satisfeita por **qualquer** valor — regra
"para todo mundo", aplicando efeito de custo em toda configuração. No sentido
oposto, `measure_field` fora do vocabulário tornava a condição **nunca**
satisfeita (regra muda). Os dois são erros de dado que não podem ser tratados
como `false`: o motor passou a levantar `422 configuration.rule_condition_invalid`
**antes** de avaliar, com o `field` que o validador de escrita devolve.

Como o motor é chamado a partir da versão (sem `Request` no meio), essa é a única
barreira para regra gravada por importação, seed ou edição manual.

## 3. Código de produto

### 3.1 `backend/app/Modules/Commercial/Support/Cost/CostRuleConditionEvaluator.php`

- `assertConditionData()` — barreira de leitura, espelho do validador: atributo
  presente nas condições que o exigem, `compare_option_id` presente, conjunto de
  apoio **não vazio**, `compare_boolean` presente (booleano, sem coerção),
  `measure_field` dentro de `MEASURE_FIELDS` e faixa com **os dois** limites;
- `assertRange()` — `min` e `max` obrigatórios e `min <= max` via
  `BcMath::compare` (decimal exato, sem `float` — D-B1-08);
- `rejectCondition()` — um só ponto de recusa (`ItemCostCodes::RULE_CONDITION_INVALID`
  + coluna), para leitura e escrita falarem a mesma língua;
- `allowedOptionsOf()` — `loadMissing('options')`: sem consulta nova quando o
  matcher carrega em lote (`T-RL-06` preservado), no máximo uma por regra;
- `withinRange()`/`measureBetween()`/`numberBetween()` passaram a exigir os dois
  limites.

### 3.2 `backend/app/Modules/Commercial/Services/CostRuleValidator.php`

- `assertConditionBelonging()` — o atributo tem de ser **do item e da empresa**
  (`company_id` + `catalog_item_id` + `find`), a opção tem de ser **do atributo**
  (`optionBelongsTo()`), e cada id do conjunto de apoio é conferido;
- sem `company_id`/`catalog_item_id`/`catalog_item_attribute_id` no payload, ou
  condição não baseada em atributo, **nenhuma consulta** é feita (é o `Request` da
  F7 que torna esses campos obrigatórios);
- recusa com `422 configuration.rule_condition_invalid` e `field`
  `catalog_item_attribute_id` / `compare_option_id` / `option_ids`.

Motivo: atributo de outro item — ou de outro tenant (§8.4) — produz regra que
**nunca** se aplica; entrar em silêncio é pior do que recusar no cadastro.

### 3.3 Alcance confirmado no índice (`codegraph_explore`)

- `CostRuleConditionEvaluator::matches()` tem **2 chamadores, ambos em
  `ItemCostRuleMatcher`** (aplicabilidade da regra), e `ItemCostRuleMatcher` é
  usado **só** por `TechnicalSheetCostService` (4 pontos). Nenhum outro módulo
  avalia condição de custo — a barreira nova não tem efeito colateral fora do
  motor de custo da ficha técnica.
- `CostRuleValidator` tem 2 chamadores e o único teste que o exercita é
  `ItemCostRuleEvaluationTest` (T-VL-01…03).
- O índice marca `assertConditionData()`/`assertConditionBelonging()` como
  "private, no covering tests" — **correto por construção**: são métodos privados,
  cobertos indiretamente por T-RL-11 e T-VL-03 e provados pelos controles
  negativos NC-1/NC-2 (que falham ao neutralizar cada um).

## 4. Prova

### 4.1 Artefato de teste — `backend/tests/Feature/ItemCostRuleEvaluationTest.php`

`1.790` linhas, `DatabaseTransactions`, **16 testes / 179 asserções**. Os quatro
novos:

| Teste | O que prova |
| --- | --- |
| **T-RL-09** | duas configurações do **mesmo item** com escolhas opostas e o **mesmo** conjunto de regras: `attribute_option_is` aplica e leva o total de `1238.1000` a `1270.0000` (troca de chapa R$ 85,50 → R$ 100,00, dinheiro externo do `T-RL-01`); `attribute_option_in` (conjunto de apoio em `item_cost_effect_rule_options`, Couché vs Sulfite), `attribute_boolean_is` e `attribute_number_between` (faixa 2–3 inclusiva, bordas `2.0000 / 1.9999 / 3.0000 / 3.0001`) — ordem de aplicação = `precedence`; sem escolha do atributo, ausência **não** é satisfação. |
| **T-RL-10** | a **mesma** ausência de medida tem dois desfechos: na **condição** → regra não aplica, o cálculo segue e `materials` fica `188.1000`, **sem** `422`; no **efeito** (`consumption_source = area` com largura e sem altura) → `422 configuration.measure_missing`, `field = measures` (`T-CF-09`). Com as duas medidas o mesmo cenário calcula e `materials` muda. |
| **T-RL-11** | oito dados incompletos gravados **direto no model** (import/seed/edição manual) → `422 configuration.rule_condition_invalid` com o `field` culpado: faixa sem limite superior (`compare_number_max`), faixa invertida (`compare_number_min`), `measure_field` fora do vocabulário, atributo ausente (`catalog_item_attribute_id`), conjunto de apoio vazio (`option_ids`), `compare_option_id` ausente, `compare_boolean` ausente e `has_customer_material` sem fonte de dado (`condition_type`). Cada linha ruim é apagada no `finally` (recusa provada sozinha) e, sem ela, a mesma ficha volta a calcular `1238.1000`. |
| **T-VL-03** | escrita: atributo de **outro item** → `422` em `catalog_item_attribute_id`; atributo de **outra empresa** → idem (isolamento §8.4); opção de **outro atributo** em `compare_option_id` e em `option_ids` → `422`; os caminhos positivos dos mesmos payloads são aceitos; `measure_between` **não** dispara consulta de catálogo (condição não baseada em atributo). |

### 4.2 Seleção direcionada (`testes-direcionados.txt`)

`ItemCostRuleEvaluationTest` + `ItemConfigurationServiceTest` +
`ItemConfigurationHttpTest` + `TechnicalSheetCostCalculationTest` +
`Unit/TechnicalSheetCostCompositionEquivalenceTest` + `TechnicalSheetsModuleTest`:

```
OK (104 tests, 1602 assertions)
```

### 4.3 Suítes oficiais (`suites-run.log`, `suites-resumo.txt`)

`infrastructure/tests/run-suites.sh suites`, estado final, nada mais tocado:

```
unit     EXIT=0 OK (31 tests, 410 assertions)
feature  EXIT=0 OK (353 tests, 6457 assertions)
full     EXIT=0 OK (384 tests, 6867 assertions)
steps_failed=0 suite_exit=0 suites_ran=1
EXIT=0
```

Delta exato sobre o F4-01 (`feature` 349/6.381 → **353/6.457**; `full` 380/6.791 →
**384/6.867**): **+4 testes / +76 asserções**, com `unit` **inalterado** (31/410).
Os quatro testes novos não mudaram nenhum resultado preexistente.

Depois dos controles negativos (arquivos restaurados, `sha256` provado), a mesma
rotina foi reexecutada em `suites-run-final.log` e devolveu **os mesmos números**
com `EXIT=0` — não houve interferência dos controles.

### 4.4 Controles negativos — um por vez (`controles-negativos.txt`)

| ID | Mutação (uma só, com `php -l` limpo) | Resultado | Log |
| --- | --- | --- | --- |
| **NC-1** | `CostRuleConditionEvaluator::matches()` — chamada a `assertConditionData()` comentada (linha 129) | **1 falha**: T-RL-11, "faixa sem limite superior deveria ser recusada na leitura com 422" (`Tests: 16, Assertions: 154, Failures: 1`) | `nc-1-leitura-neutralizada.log` |
| **NC-2** | `CostRuleValidator::assertConditionValues()` — chamada a `assertConditionBelonging()` comentada (linha 379) | **1 falha**: T-VL-03, atributo de outro item aceito em silêncio (`Tests: 16, Assertions: 161, Failures: 1`) | `nc-2-escrita-neutralizada.log` |

Cada mutação derruba **exatamente** o teste que a cobre e mais nenhum — a
atribuição é inequívoca. Restauração: `sha256` idêntico antes × depois
(`805e01c3…e069` / `6da6ed39…1783`) + `diff` vazio nos dois arquivos; e o estado
restaurado foi reexecutado: artefato `OK (16 tests, 179 assertions)` e suítes
oficiais `EXIT=0` outra vez (`suites-run-final.log`). Em ambos os controles o log
de falha foi coletado **antes** de restaurar (o defeito D-2 da F3 não se
repetiu).

### 4.5 Lint e impacto em dados

- `php -l` limpo nos três arquivos (`lint.txt`).
- Dados existentes: `item_cost_effect_rules`, `item_cost_effect_rule_options` e
  `quote_item_configurations` **não existem** no banco `dev` (SELECT
  somente-leitura, `impacto-dados-dev.txt`) — impacto da recusa nova em dados
  existentes é **zero** neste ambiente; a medição em homologação/produção é
  etapa de deploy.

## 5. Decisões tomadas

1. **Nenhum código novo no envelope congelado.** O `422` usa o código que já
   existia para condição inválida, com `field` apontando o campo; alargar §8.2
   exigiria decisão do Gerente.
2. **Leitura recusa, não conserta.** O motor não inventa limite de faixa nem
   normaliza `measure_field`: corrigir dado é ato de cadastro.
3. **Pertencimento é pulado sem escopo.** `company_id`/`catalog_item_id`/`attribute_id`
   ausentes no payload não geram consulta (o `Request` da F7 é quem os exige); já
   o campo presente e errado é sempre recusado.
4. **`option_ids` vazio** é recusado na escrita e na leitura, com o mesmo `field`,
   para que import/seed não criem conjunto que nunca aplica.
5. **Nenhum teste acrescentado em `ItemConfigurationServiceTest`.** Aquela porta
   (configuração do item) já cobre rejeição de opção estrangeira no seu escopo; a
   checagem nova é do **recurso regra**, e repeti-la ali duplicaria fixture sem
   ganhar cobertura. A dependência entre as duas portas segue provada por
   `T-RL-09`/`T-RL-10`, que avaliam sobre a configuração **real** do item.


## 6. Pendências

| ID | Pendência | Dono / bloqueio |
| --- | --- | --- |
| **F4-P02-B1** | `has_customer_material` continua **sem fonte de dado**: não há coluna nem flag que diga se o material foi informado pelo cliente. Hoje a condição é **recusada** nos dois lados, o que é honesto, mas a regra não pode ser usada. | Gerente — decidir o dado (`quote_items.use_customer_material`? marca no vínculo de material?) e autorizar a migration aditiva. |
| **F4-P03-B1** | T-RL-09/T-RL-10 chamam o motor pelo caminho de produto (`applyCostRules`), **sem HTTP**: o `422` novo ainda não é coberto por teste de rota porque o `Request` da F7 não existe. | F7 — quando o `Request` entrar, um caso de HTTP por `field` (`rule_condition_invalid`) fecha a ponta. |
| **F4-P02-B2** | `option_ids` é lido da tabela de apoio (`item_cost_effect_rule_options`); um import que grave só o JSON (se algum dia existir) precisará popular o conjunto. | F7 / importação — hoje não há caminho que grave a regra sem o conjunto. |
| **F4-P05** (herdada) | Árvore de trabalho com **218** entradas não commitadas (F3-ARQ, F4-01 e anteriores). | Separar o commit por entrega antes de qualquer `git add -A`. |
| **F4-P04-B1** | Evidências `*.log` não são versionadas (`.gitignore` linha 62: `*.log`). | Cópias `.txt` (`suites-resumo.txt`, `testes-direcionados.txt`, `controles-negativos.txt`, `lint.txt`) são o registro versionado; os `.log` ficam na pasta. |
| **F4-P04-B2** | Medição de impacto em homologação/produção segue sendo etapa de deploy (no `dev` as tabelas não existem — medido). | Deploy — rodar a consulta de impacto versionada na F3-SC antes de aplicar as migrations do comercial. |

## 7. Riscos

1. **Mudança de desfecho em regra já gravada.** Uma regra com faixa incompleta
   que hoje aplica em silêncio passa a responder `422`. É o comportamento
   correto, mas é mudança de contrato observável. Mitigação medida: as tabelas
   não existem no `dev`, logo não há regra a reavaliar; e a mensagem carrega o
   `field`, então o operador sabe o que corrigir.
2. **Custo de validação na leitura.** `assertConditionData()` não abre consulta
   para regra sem atributo/medida e reutiliza `loadMissing('options')` do matcher;
   o controle de `T-RL-06` (consultas em lote) continua verde no mesmo artefato.
3. **NC-1 falha rápido.** A mutação para no primeiro caso do laço de T-RL-11 (a
   exceção interrompe); os outros sete dados são provados por asserção própria,
   não por mutação individual.
4. **Bypass do validador é o cenário real.** Todo o desenho da P04 assume que a
   regra pode entrar no banco fora do `CostRuleValidator`; se alguém "consertar"
   o dado no banco, a recusa desaparece — é o esperado.

## 8. Arquivos

Produção (2, ambos criados no F4-01 — alterados nesta fase):

- `backend/app/Modules/Commercial/Support/Cost/CostRuleConditionEvaluator.php` (408 linhas)
- `backend/app/Modules/Commercial/Services/CostRuleValidator.php` (722 linhas)

Teste (1):

- `backend/tests/Feature/ItemCostRuleEvaluationTest.php` (1.790 linhas; 16 testes / 179 asserções)

Documentação:

- `docs/reports/GRAF-COM-B1-F4-P02-relatorio.md` (este relatório)
- `docs/reports/evidence/GRAF-COM-B1-F4-P02/` — `suites-run.log`, `suites-run-final.log`,
  `unit.log`, `feature.log`, `full.log`, `summary.txt`, `suites-resumo.txt`,
  `testes-direcionados.txt`, `controles-negativos.txt`,
  `nc-1-leitura-neutralizada.log`, `nc-2-escrita-neutralizada.log`,
  `negative-controls.log` (rodada combinada, histórica),
  `sha256-antes-dos-controles.txt`, `sha256-depois-dos-controles.txt`,
  `lint.txt`, `impacto-dados-dev.txt`

Nenhum arquivo de `frontend/`, controller, model, request, rota, presenter,
seeder, migration, `composer.json`/`package.json` ou infraestrutura foi tocado
nesta fase.


## 9. Como reproduzir

```bash
# artefato da fase
docker run --rm --network gpros_grafica_tests_network \
  --env-file "$HOME/.config/gpros-grafica-tests/runner.env" -e APP_ENV=testing \
  -v "$PWD/backend":/var/www/html -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit tests/Feature/ItemCostRuleEvaluationTest.php

# seleção direcionada (104/1602)
docker run --rm --network gpros_grafica_tests_network \
  --env-file "$HOME/.config/gpros-grafica-tests/runner.env" -e APP_ENV=testing \
  -v "$PWD/backend":/var/www/html -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit tests/Feature/ItemCostRuleEvaluationTest.php \
    tests/Feature/ItemConfigurationServiceTest.php \
    tests/Feature/ItemConfigurationHttpTest.php \
    tests/Feature/TechnicalSheetCostCalculationTest.php \
    tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php \
    tests/Feature/TechnicalSheetsModuleTest.php

# suítes oficiais
infrastructure/tests/run-suites.sh suites
```

## 10. Retorno sobre a validação (resumo para o Gerente)

- **P03 fechada:** as quatro condições por atributo e a condição por medida
  decidem aplicação sobre a configuração **real** do item, com dinheiro externo
  conferido no total (R$ 1.238,10 → R$ 1.270,00) e a separação `T-CF-09` entre
  "falta medida na condição" (não aplica) e "falta medida no efeito" (`422`).
- **P04 fechada:** dado incompleto gravado fora do cadastro agora responde
  `422 configuration.rule_condition_invalid` com o campo, em vez de virar regra
  sempre-verdadeira ou regra-muda; e a escrita recusa atributo/opção de outro
  item ou de outro tenant.
- **P02 fechada com ressalva:** a condição `has_customer_material` é recusada
  nos dois lados — não há mais ambiguidade —, mas **implementá-la exige decisão
  do Gerente** sobre onde o dado mora.
- **Prova de não-tautologia:** dois controles negativos independentes derrubam o
  artefato (NC-1 → T-RL-11; NC-2 → T-VL-03) e a restauração é byte a byte.
- **Sem regressão:** suítes oficiais `EXIT=0` (31/410 · 353/6.457 · 384/6.867),
  delta de exatamente +4 testes/+76 asserções sobre o F4-01.

## 11. Git status

**218** entradas não commitadas — **18** modificadas e **200** não rastreadas,
somando as entregas anteriores (F3-ARQ, F4-01…) e esta fase. Delas, esta fase
acrescenta:

```
?? docs/reports/GRAF-COM-B1-F4-P02-relatorio.md
?? docs/reports/evidence/GRAF-COM-B1-F4-P02/
```

As duas classes de produto alteradas vivem dentro de diretórios ainda **não
rastreados** (`?? backend/app/Modules/Commercial/Support/Cost/` e
`?? backend/app/Modules/Commercial/Services/CostRuleValidator.php`), criados no
F4-01 — por isso não aparecem como `M` isolado.

**Nada foi commitado, empurrado ou publicado.** **F5 não iniciado.**

