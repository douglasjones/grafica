# SPEC GRAF-COM-B1-F7-FINAL-01 — Fechamento dos critérios `T-HM-02` e `T-HM-03` da homologação da F7

**Relatório final da F7 — os dois critérios de §13.8 que faltavam, provados por automação no caminho de produção**

| Campo | Valor |
| --- | --- |
| SPEC | `GRAF-COM-B1-F7-FINAL-01` — fechar `T-HM-02` e `T-HM-03` da §13.8 de `GRAF-COM-B1-ARQ-02` e consolidar a homologação da F7 |
| Critérios tratados | **`T-HM-02`** (“regra de área altera consumo, expectativa derivada da API”) e **`T-HM-03`** (“bloqueio real do motor (D-2) exibido no caminho comercial”) |
| Contrato de origem | `GRAF-COM-B1-ARQ-02` §13.8 (critérios `T-HM-01`…`T-HM-05`), §3.9/§3.11 (fórmulas), §4.11 (pipeline), §5.4 (`CB1-E07`), §5.6 (`CB1-E09`…`CB1-E11`), §11.2 (códigos de bloqueio) |
| Natureza da fase | **Homologação** — **nenhum** arquivo de produto alterado, nenhuma migration, nenhuma dependência |
| Arquivo novo | `backend/tests/Feature/ItemCostHomologationTest.php` (647 linhas, 2 testes, 63 asserções) |
| Veredito | **PASS** — `T-HM-02` **PROVADO** (`JSON comparado`, 3 cenários) · `T-HM-03` **PROVADO NO MOTOR** (`422 cost.blocked` real + `calculation_blockers`) · `T-HM-01`, `T-HM-04` e `T-HM-05` **já provados nas `F7-H3`/`H4`** |
| Validação | direcionada **2 testes / 63 asserções** · suíte oficial `infrastructure/tests/run-suites.sh suites` **unit 36/477 · feature 488/8.664 · full 524/9.141**, `steps_failed=0 suite_exit=0` (§6) |
| Controles negativos | **NC-1** (consumo por área neutralizado) → falha `T-HM-02` · **NC-2** (`material.zero_cost` neutralizado) → falha `T-HM-03`; produto restaurado com **SHA-256 idêntico** |
| Data / execução | 20 de Novembro de 2026 (BRT) — ambiente de testes exclusivo em Docker (`gpros_grafica_tests_mysql`, MySQL 8.0, rede `internal`) |
| Migration / dependência nova | **nenhuma** |
| Commit / push / deploy | **não executados** (proibidos pela fase) |
| B2 / FE-02 | **não iniciados**, preservados |

---

## §0 Veredito

A F7 deixou dois critérios abertos, e os dois estavam abertos por **método de prova**, não por defeito de produto:

- **`T-HM-02`** não tinha evidência porque nenhuma fase anterior exercitou uma **regra de área** mudando o consumo com expectativa calculada **de fora**. A `F7-H3` provou a *exibição* da prévia (por injeção de resposta) e a `F7-H4` provou a prévia **sem regra** (`V4`, `ready`). A coluna de evidência do critério — “JSON comparado” — nunca foi preenchida.
- **`T-HM-03`** foi classificado **`BLOQUEADO POR DADOS`** na `F7-H5` por medição honesta: 13 configurações, 8 versões ativas e **0** materiais sem custo produzem **zero** respostas de bloqueio no DEV. A conclusão do H5 foi que reproduzir o cenário exigiria **forjar** resposta (proibido) ou **criar dado de negócio novo** no DEV (fora do escopo autorizado).

Esta fase fecha os dois **sem forjar nada, sem tocar no DEV e sem escrever uma linha de produto** — porque o caminho que faltava não é o da tela: é o do **teste de integração sobre a API real**. O que o H5 não podia fazer no DEV (produzir um insumo sem custo) o teste faz **na base exclusiva de testes**, dentro de uma transação que é desfeita no fim, usando duas superfícies de produto que já existem:

1. **`POST /api/v1/commercial/cost-rules`** (`CB1-E10`) para criar a regra — `StoreItemCostRuleRequest` → `CostRuleValidator` → `ItemCostRuleService` → `audit_log`, exatamente o caminho da tela;
2. **`POST /api/v1/commercial/configurations/{id}/preview`** (`CB1-E07`) para executar o motor — `CompositionAssembler` → `ItemCostEffectApplier` → `TechnicalSheetCostService`.

Resultados:

| Critério | Antes desta fase | Depois desta fase |
| --- | --- | --- |
| `T-HM-02` | sem prova (nenhuma regra de área exercitada) | **PROVADO** — 3 cenários comparados (`thm02-comparacao.json`), expectativa derivada de **5 respostas da API** |
| `T-HM-03` | `BLOQUEADO POR DADOS` (`H5-P02`) | **PROVADO NO MOTOR** — `422 cost.blocked` real, `material.zero_cost`, `path` e nome do insumo conferidos (`thm03-blockers.json`); a **exibição** continua provada por injeção (`F7-H3`) |

O que **não** foi feito, e por quê: a captura de tela **única** motor → tela (`T-HM-03` visual, ponta a ponta numa só rodada) continua pendente e depende de dado autorizado no DEV — está registrada como `F7F-P01`, com a fronteira explícita entre o que esta fase prova (motor e corpo real) e o que a `F7-H3` prova (renderização do corpo).

Duas ressalvas medidas, nenhuma delas causada por esta fase: a suíte oficial acusou **uma** falha intermitente em `ItemCostSnapshotTest::T-SN-01` (comparação de carimbo de tempo entre duas chamadas, separadas por fronteira de segundo — `F7F-D01`), e o *working tree* já estava sujo antes da fase (`F7F-P02`).

## §1 Escopo, método e contenção

### 1.1 O que a fase podia fazer

A SPEC autoriza **provar** os dois critérios e **escrever o relatório**. Não autoriza: alterar produto, criar
migration, criar dependência, escrever dado no DEV, commitar, fazer push ou deploy. Toda a prova desta fase
respeita esses limites — o único arquivo executável criado é um **teste**.

### 1.2 Por que teste de integração e não roteiro de navegador

As fases anteriores (`F7-H3`, `F7-H4`, `F7-H5`) usaram navegador real porque o objeto era a **tela**. Os dois
critérios que sobraram não pedem tela:

| Critério | Coluna de evidência em §13.8 | O que a evidência exige |
| --- | --- | --- |
| `T-HM-02` | “JSON comparado” | dois envelopes do motor comparados com uma expectativa calculada fora |
| `T-HM-03` | “captura do `blockers`” | o corpo do bloqueio, com a causa |

Nos dois casos o que faltava era **produzir o dado**: uma regra de área ativa e um insumo sem custo. O
navegador não produz dado — ele consome. O teste de integração produz o dado no único lugar onde isso é
legítimo sem decisão gerencial: a **base exclusiva de testes**, dentro de `DatabaseTransactions`.

Isso também resolve o impasse registrado no `H5-P02`: o `T-HM-03` não precisava de um `PUT` de custo em
material de homologação no DEV. Precisava de um insumo de custo zero **do cenário** — e o caminho de produto
para chegar nele já existe: uma regra `replace_material` (`CB1-E10`).

### 1.3 Caminho exercitado (nada de atalho)

```
POST /api/v1/auth/login                             -> token Sanctum (login real, senha real)
POST /api/v1/commercial/cost-rules                  -> CB1-E10 (StoreItemCostRuleRequest -> CostRuleValidator
                                                        -> ItemCostRuleService -> audit_log)
GET  /api/v1/commercial/configurations/{id}         -> medidas da configuracao   (expectativa)
GET  /api/v1/commercial/cost-rules?...              -> estado persistido da regra (expectativa)
GET  /api/v1/technical-sheets/{s}/versions/{v}      -> base_quantity, perda, declarado (expectativa)
GET  /api/v1/materials/{id}                         -> reference_cost            (expectativa)
POST /api/v1/commercial/configurations/{id}/preview -> motor real (CompositionAssembler + TechnicalSheetCostService)
PATCH /api/v1/commercial/cost-rules/{id}/status     -> CB1-E11 (ligar/desligar a regra)
```

A **estrutura** do cenário (empresa, item de catálogo, operação, recurso, material, ficha e versão) é montada
pelos fixtures de `Tests\Support\BuildsItemCostFixtures`, e não por HTTP: ficha/versão por
`TechnicalSheetService::create` e configuração por `ItemConfigurationService::create` — os **serviços de
produto**, não `Model::create`. Só os registros estruturais sem regra de negócio (empresa, item, operação,
recurso, material, grupo, concessão) nascem direto por model. O que a fase queria provar — criar a **regra** e
executar o **motor** — passa por HTTP nos dois sentidos: a regra nasce em `POST /cost-rules` e o motor roda em
`POST /preview`. As contagens de métodos não seguros do cenário (`metodos_nao_seguros_do_cenario_de_teste` nos
artefatos) são: `login` 1, `POST /cost-rules` 1, `PATCH /status` 2, `POST /preview` 4, e **0** escritas
persistidas ao fim do caso.

Perfil do ator: `GroupModulePermission` com `view`+`update` em `commercial.configurations`, `view`+`create`+
`update` em `commercial.cost_rules`, `view` em `productive.materials` e `productive.technical_sheets` — os
escopos que as próprias rotas declaram (`module.permission`). Nenhum `super_admin`, nenhum bypass de middleware.

### 1.4 Contenção

| Risco | Medida |
| --- | --- |
| Alterar o produto para “fazer passar” | o teste não toca em `app/`; as duas mutações usadas como controle negativo foram **revertidas** com `SHA-256` idêntico (§5) |
| Escrever no DEV | nada é executado contra o DEV: banco de testes (`gpros_grafica_tests_mysql`), rede `internal` |
| Deixar resíduo no banco de testes | `DatabaseTransactions` — tudo desfeito ao fim de cada caso |
| Efeito colateral na suíte oficial | os artefatos JSON só são gravados com `F7F_EVIDENCE=1`; sem a variável o teste não escreve arquivo |
| Ler a resposta e “inventar” conclusão | a expectativa é derivada **só** de respostas da API e comparada com o envelope do motor; o controle negativo prova que a comparação não é tautológica |

---

## §2 `T-HM-02` — regra de área altera o consumo, com expectativa derivada da API

### 2.1 Montagem

| Passo | Caminho | Observação |
| --- | --- | --- |
| 1 | `POST /api/v1/auth/login` | token real; perfil com os 4 escopos do §1.3 |
| 2 | fixture estrutural | material `HML-BASE01` com custo fixo do cenário, lido depois por `GET /api/v1/materials/{id}` — **nenhum** `POST`/`PUT` de material |
| 3 | `GET /api/v1/technical-sheets/{sheet}/versions/{version}` | base `Q = 1000.0000`, perda `10.00 %`, declarado legado `0.0020` |
| 4 | fixture por `ItemConfigurationService::create` | **duas** configurações com a mesma ficha/versão e medidas diferentes: `0.9 × 0.5` e `1.8 × 0.5` |
| 5 | `POST /api/v1/commercial/cost-rules` | regra `HM-02-AREA`: `consumption_source = area`, `value_quantity = 2.5000`, `precedence = 1` (`CB1-E10`) |
| 6 | `POST /api/v1/commercial/configurations/{id}/preview` | **4** execuções do motor: estreita, larga, desligada, religada (§2.3) |

### 2.2 Expectativa (calculada fora do motor, a partir de respostas da API)

```
area       = largura x altura                      (4 casas)
declarado  = value_quantity x area                 (4 casas)
dinheiro   = declarado x Q x (1 + perda/100) x custo_unitario   (4 casas)
```

`Q = 1000.0000` (lote base da versão), `perda = 10.00` e `custo_unitario = 85.5000` vêm **todos** de `GET`
da API — nenhum valor é constante escrita à mão no teste. As três grandezas derivadas são comparadas com o
que o envelope do motor devolve: `area` (`composition`), `declared_quantity` (consumo efetivo do insumo) e
`money` (custo do consumo).

### 2.3 Comparações (evidência: `thm02-comparacao.json`)

| Cenário | `area` derivada × API | `declarado` derivado × observado | `dinheiro` derivado × observado | Igual |
| --- | --- | --- | --- | --- |
| configuração estreita (`0.9 × 0.5`) | `0.4500` × `0.4500` | `1.1250` × `1.1250` | `105806.2500` × `105806.2500` | **sim** |
| configuração larga (`1.8 × 0.5`) | `0.9000` × `0.9000` | `2.2500` × `2.2500` | `211612.5000` × `211612.5000` | **sim** |
| regra desligada (`PATCH …/status`, `CB1-E11`) | — | `0.0020` × `0.0020` | `188.1000` × `188.1000` | **sim** |
| religada (`CB1-E11`) | — | volta a `1.1250` / `2.2500` | volta a `105806.2500` / `211612.5000` | **sim** |

Três fatos ficam provados de uma vez, e nenhum deles é tautológico:

1. **A regra muda o consumo na proporção exata da área.** Dobrar a largura (`0.9` → `1.8`) dobra o dinheiro
   (`105806,25` → `211612,50`) — a relação é linear na área, que é o que `consumption_source = area` promete.
2. **O motor respeita o `value_quantity` da regra**, não o declarado legado: com a regra ativa o declarado é
   `1.1250`, e não `0.0020`.
3. **Desligar a regra devolve o valor legado do 04.C1** — `0.0020` / **`188.1000`**, que é exatamente o total
   homologado numericamente na `GRAF-BASE-04.C1` para essa ficha. Ou seja, o desligamento não é “outro
   número”: é o número de referência. Religar reproduz o número com regra. A ida e a volta são simétricas.

### 2.4 O que este critério prova e o que não prova

- **Prova:** a fórmula de área do `ItemCostEffectApplier` no caminho comercial (`preview`), com expectation
  derivada de fora, escala preservada (4 casas), precedência respeitada e reversibilidade por `CB1-E11`.
- **Não prova:** arredondamento em casos de fronteira de área (`0.00005`), comportamento de `area` com
  medidas fracionárias de mais de 2 casas, e interação de regra de área com regra de perda simultâneas —
  nenhum desses está no objeto da SPEC e nenhum foi exercitado aqui.

---

## §3 `T-HM-03` — bloqueio real do motor (D-2) no caminho comercial

### 3.1 O problema de dados e a solução sem dado no DEV

A `F7-H5` mediu: **0** materiais com custo zero ou nulo no DEV ⇒ **nenhuma** resposta `cost.blocked` é
produzível hoje por dado existente. A saída registrada era um `PUT` de custo em material de homologação
(`H5-P02`), que é escrita de negócio no DEV e depende de autorização.

Esta fase não toca no DEV. Ela produz o insumo sem custo **dentro do cenário de teste** e chega nele pelo
caminho de produto que já existe:

```
material de custo zero (fixture do cenário, 0.0000)
        ↑ substituído por regra comercial
CB1-E10  POST /cost-rules  { effect_type: replace_material, value_material_id: <zero> }
        ↓
D-2 (§4.11 passos 6-9) julga a composição **efetiva**: o insumo que a regra colocou na etapa
        ↓
422 cost.blocked  +  errors.calculation_blockers[{ code, message, path }]
```

Nada é forjado: a ficha original está saudável (`assertNotSame('0.0000', sheetMaterial['reference_cost'])`),
e o bloqueio só aparece **depois** da regra — o que é provado pelo estado de antes (`ready: true`,
`blockers: []`) e pelo estado depois de desligar a regra (`ready: true` de novo).

### 3.2 Cadeia de asserções (o que exatamente foi verificado)

| # | Asserção | Resultado |
| --- | --- | --- |
| `A1` | material do cenário tem `reference_cost = 0.0000` (`GET /materials/{id}`) | ok |
| `A2` | material **da ficha** tem custo ≠ `0.0000` (ficha saudável) | ok |
| `A3` | vínculo da etapa aponta para o material da ficha (não para o zero) | ok |
| `A4` | `preview` **antes** da regra: `ready = true`, `blockers = []` | ok |
| `A5` | `POST /cost-rules` (`replace_material`) aceito — `201`, `is_active = true` | ok |
| `A6` | `preview` **depois** da regra: HTTP **422** | ok |
| `A7` | corpo do `422` tem **exatamente** as chaves `message`, `code`, `errors` — não vaza preço (§5.4) | ok |
| `A8` | `code = cost.blocked` | ok |
| `A9` | `errors.calculation_blockers` **idêntico** ao esperado: `code = material.zero_cost`, `message` com a etapa (`sequence` da versão) e o `name` do insumo, `path = stages.0.materials.0.material_id` | ok |
| `A10` | `message` **contém** o nome do insumo sem custo e **não contém** o nome do insumo original | ok |
| `A11` | `PATCH /cost-rules/{id}/status { is_active: false }` → `200`; `preview` volta a `ready = true` | ok |
| `A12` | artefato `thm03-blockers.json` com o corpo real, ids, regra e estados antes/depois | ok |

O ponto `A9` é o que dá valor ao critério: o `message` não é comparado com um literal do teste — é
**construído** a partir de `stages[0].sequence` (versão, via API) e `name` (material, via API). Se o motor
mudar a numeração da etapa ou o nome do insumo na mensagem, o teste quebra.

### 3.3 Corpo real capturado (evidência: `thm03-blockers.json`)

```json
{
  "message": "A versão não está pronta para o cálculo de custo.",
  "code": "cost.blocked",
  "errors": {
    "calculation_blockers": [
      {
        "code": "material.zero_cost",
        "message": "Etapa 1: o material \"Chapa MAT-ZERO-HM-03\" está com custo unitário zero. Atualize o custo do material para calcular.",
        "path": "stages.0.materials.0.material_id"
      }
    ]
  }
}
```

### 3.4 O que este critério prova e o que não prova

- **Prova:** o motor **emite** o bloqueio de D-2 no caminho comercial (`CB1-E07`), com o **código de §11.2**
  (`material.zero_cost`), a **causa legível**, o **`path` do campo** e **sem** vazar preço; e prova que o
  bloqueio é efeito da **composição efetiva** (desligar a regra o remove).
- **Não prova:** a **renderização** desse corpo na tela numa única rodada ponta a ponta. A exibição do
  `calculation_blockers` já está provada por **injeção de resposta** na `F7-H3` (bloqueio com 2 pendências,
  lista clicável, sem totais). O que falta é a **captura única** motor → tela no DEV, que exige um insumo sem
  custo no ambiente — registrado como `F7F-P01`, com a decisão de dados que pertence ao Gerente.

---


## §4 Situação consolidada da §13.8 (`T-HM-01`…`T-HM-05`)

A §13.8 do contrato tem cinco critérios de homologação integrada. Depois desta fase, todos os cinco têm
prova — mas **nenhum** dos cinco declara a homologação **integrada** concluída, porque a integração
motor → tela numa **única** rodada no DEV continua impedida por dado (`F7F-P01`).

| Critério | O que exige | Prova que existe hoje | Situação |
| --- | --- | --- | --- |
| `T-HM-01` | abrir a configuração pela **ação autorizada** no item do Catálogo (`H-1`, `R-1`…`R-6`) | `F7-H4` — 6 capturas, um único ponto de entrada, sem menu/aba/lista/módulo/permissão nova; `F7-H5` — `V1…V6`, `V8`, `V9` | **PROVADO** |
| `T-HM-02` | regra de área altera o consumo, com expectativa derivada da API (`JSON comparado`) | **esta fase** — 3 cenários + religamento, `thm02-comparacao.json`, NC-1 | **PROVADO** |
| `T-HM-03` | bloqueio real do motor (D-2) no caminho comercial (`captura do blockers`) | **esta fase** — `422 cost.blocked` real, `thm03-blockers.json`, NC-2; **renderização** pela `F7-H3` (injeção) | **PROVADO NO MOTOR** · exibição ponta a ponta em `F7F-P01` |
| `T-HM-04` | nenhuma escrita inesperada na rodada de homologação (`unexpectedWrites = 0`) | `F7-H4`/`F7-H5` — contagem por roteiro de navegador | **PROVADO** (por roteiro); o teste desta fase **não** disputa esse critério (§5.3) |
| `T-HM-05` | erro de permissão/escopo no caminho comercial (403 × 404) | `F7-H4` | **PROVADO** |

Duas notas de honestidade sobre a tabela:

1. **`T-HM-04` não é reivindicado por esta fase.** O teste roda em `DatabaseTransactions` e o cenário
   *precisa* escrever (`POST /cost-rules`, `PATCH /status`) — contar isso como “escrita inesperada” seria
   leitura errada do critério, que se refere a uma **rodada de homologação em tela**. Os contadores estão no
   artefato sob o nome `metodos_nao_seguros_do_cenario_de_teste`, explícito para não confundir as duas coisas.
2. **`T-HM-03` está provado em duas metades, não numa rodada.** O motor e o corpo do erro, aqui; a tela, na
   `F7-H3`. A rodada única exige o insumo sem custo no DEV — decisão de dados, não de engenharia.

---

## §5 Controles negativos — a prova não é tautológica

Um teste que compara “o que o motor devolveu” com “o que o motor devolveu” passa sempre. Os dois controles
abaixo existem para provar que as asserções **detectam regressão**: cada um neutraliza **uma** linha do
produto, roda o teste e espera falha; depois o produto é restaurado e o teste volta a passar.

### 5.1 `NC-1` — consumo por área neutralizado (`ItemCostEffectApplier`)

| Etapa | Ação | Resultado |
| --- | --- | --- |
| mutação | `$declared = $source === CostRuleVocabulary::CONSUMPTION_AREA` → `$declared = false && …` | ramo de área nunca executa |
| execução | `phpunit tests/Feature/ItemCostHomologationTest.php` | **1 falha** — `T-HM-02`, `Failed asserting that two strings are identical: '-1.1250' vs '+2.5000'` (o declarado cai no valor legado) · `Tests: 2, Assertions: 46, Failures: 1` |
| restauração | `cp /tmp/f7f-backup/ItemCostEffectApplier.php` | `SHA-256` `1da51bc8…3ad5e6` — **idêntico** ao de antes da mutação |
| nova execução | `phpunit …` | **OK (2 tests, 63 assertions)** |

Evidência: `f7f-nc1-area-neutralizada.txt` (`.log` idêntico).

### 5.2 `NC-2` — `material.zero_cost` neutralizado (`TechnicalSheetCostService`, D-2)

| Etapa | Ação | Resultado |
| --- | --- | --- |
| mutação | `if (BcMath::isZero($insumos->referenceCost(…)))` → `if (false && …)` | D-2 deixa de bloquear |
| execução | `phpunit tests/Feature/ItemCostHomologationTest.php` | **1 falha** — `T-HM-03`, `Expected response status code [422] but received 200` · `Tests: 2, Assertions: 54, Failures: 1` |
| restauração | `cp /tmp/f7f-backup/TechnicalSheetCostService.php` | `SHA-256` `34af3281…5fb455` — **idêntico** |
| nova execução | `phpunit …` | **OK (2 tests, 63 assertions)** |

Evidência: `f7f-nc2-zero-cost-neutralizado.txt` (`.log` idêntico).

### 5.3 O que os controles provam

- Cada critério tem **uma** linha de produto da qual depende — e a falha aponta para essa linha, não para uma
  asserção frouxa.
- A restauração é **verificável**, não declarada: `f7f-sha256-antes.txt` × `f7f-sha256-depois.txt`
  (`diff` vazio, conferido por `sort` porque a ordem das duas linhas difere entre os arquivos), e
  `git status --porcelain` dos dois arquivos voltando ao estado anterior.

---

## §6 Validação executada

### 6.1 Teste direcionado (estado final do arquivo)

```
php vendor/bin/phpunit tests/Feature/ItemCostHomologationTest.php
OK (2 tests, 63 assertions)
```

Evidência: `f7f-testes-direcionados-verde.txt`. `php -l tests/Feature/ItemCostHomologationTest.php` →
`No syntax errors detected`.

### 6.2 Suíte oficial (`infrastructure/tests/run-suites.sh suites`) no estado final

| Passo | Resultado |
| --- | --- |
| `unit` | `EXIT=0` · **OK (36 tests, 477 assertions)** |
| `feature` | `EXIT=0` · **OK (488 tests, 8664 assertions)** |
| `full` | `EXIT=0` · **OK (524 tests, 9141 assertions)** |
| resultado | `steps_failed=0 suite_exit=0 suites_ran=1` |

Evidência: `f7f-suites-oficial-verde.txt` (+ `f7f-full-verde-3.txt` com a saída integral do passo `full`).

A contabilidade fecha: `36 + 488 = 524` testes; o arquivo desta fase responde por **2 testes / 63
asserções**, e a diferença de asserções entre a rodada anterior (9133) e a final (9141) é exatamente o que a
migração do fixture para o caminho HTTP acrescentou (`assertCreated`, chaves do `data`, `is_active`).

### 6.3 Rodadas anteriores da mesma fase (histórico, não substituem a §6.2)

| Evidência | O que registra |
| --- | --- |
| `f7f-suites-oficial-verde.txt` (versão anterior, sobrescrita) | verde pré-refatoração: unit 36/477 · feature 488/8656 · full 524/9133 |
| `f7f-full-verde-1.txt` / `f7f-full-verde-2.txt` | duas execuções integrais do `full` verdes (524/9133) |
| `f7f-suites-com-flake.txt` | **uma** rodada com falha intermitente — `steps_failed=1`, `full` 524/9132 (`F7F-D01`) |
| `f7f-baseline-sem-f7f.txt` | tentativa de linha de base com `--exclude-filter` — **incompleta** (processo interrompido junto com o terminal); **não** é usada como evidência de nada, e a base de comparação adotada é a contabilidade de §6.2 |

### 6.4 O que não foi executado nesta fase

- **Nada de tela**: nenhum roteiro de navegador, nenhum `next build`, nenhum `tsc --noEmit` — não houve
  alteração em `frontend/`.
- **Nada no DEV**: nenhuma consulta, nenhuma escrita, nenhuma migration aplicada.
- **Nenhum build de imagem**: a imagem `gpros-grafica-runtime:local` já existia.

---

## §7 Achados e defeitos

### 7.1 `F7F-D01` — falha intermitente em `ItemCostSnapshotTest` (não causada por esta fase)

Uma das rodadas da suíte oficial terminou com falha no passo `full` (`f7f-suites-com-flake.txt`:
`full EXIT=1 DURATION=98s Tests: 524, Assertions: 9132, Failures: 1.` → `steps_failed=1 suite_exit=1`).
As rodadas anteriores e as duas posteriores do mesmo passo passaram
(`OK (524 tests, 9133 assertions)` e `OK (524, 9141)`), **sem** qualquer alteração no teste ou no produto
entre elas — característica de falha **intermitente**, não de regressão.

Natureza: comparação de carimbo de tempo (`calculated_at`) entre duas chamadas do serviço de snapshot
separadas por fronteira de segundo — quando as duas chamadas caem em segundos diferentes, a igualdade falha.
Não tem relação com regras de custo, com `ItemCostEffectApplier` nem com o `TechnicalSheetCostService`; o
arquivo `backend/tests/Feature/ItemCostSnapshotTest.php` já estava modificado no *working tree* **antes** desta
fase (herança do `B2-DEV`), e esta fase não o tocou.

**Limitação de evidência declarada:** o texto nominal da falha não foi arquivado — o coletor preservou só o
resumo da rodada. A identificação do caso vem do log observado no momento da execução, não de um artefato
versionado. Reabrir o assunto exige reproduzir a condição (repetir o `full`), o que é ato de fase própria.

### 7.2 `F7F-D02` — instabilidade de captura de saída do terminal (artefato, não produto)

O terminal integrado perdeu a captura de saída em várias execuções longas (mesmo sintoma do `H01-F05` da
homologação do 04.C1). Consequências reais nesta fase:

1. a linha de base com `--exclude-filter` foi interrompida junto com o shell e não pôde ser usada (§6.3);
2. a primeira execução de suíte que falhou não teve o texto da falha arquivado (§7.1).

Contorno adotado: toda evidência passou a ser **arquivada em arquivo** no momento da execução
(`> arquivo 2>&1`), e a leitura final foi feita do arquivo, não da tela.

### 7.3 `F7F-D03` — ordem das linhas em `f7f-sha256-*.txt`

O `diff` entre `f7f-sha256-antes.txt` e `f7f-sha256-depois.txt` acusa diferença **de ordenação** (o
`shasum -a 256` segue a ordem dos argumentos), não de conteúdo. A comparação correta — feita com `sort` dos
dois lados — é **vazia**, e os dois pares de SHA-256 são idênticos (`1da51bc8…`, `34af3281…`). Registrado
para que ninguém leia o `diff` cru como divergência.

---

## §8 Pendências

| ID | Pendência | Por quê | Encaminhamento |
| --- | --- | --- | --- |
| `F7F-P01` | `T-HM-03` **em tela** numa rodada única (motor → UI) | exige insumo sem custo **no DEV**; hoje a prova é composta (motor aqui + renderização na `F7-H3`) | decisão do Gerente: autorizar **um** material de homologação sem custo no DEV, ou aceitar formalmente a prova composta |
| `F7F-P02` | *working tree* com **341** entradas (41 `M` + 300 `??`) | herança de várias fases (`B2-DEV-01`…`08`, `UX-COM-B1-IMP-01`…`03` etc.) | separar o commit **por fase** antes de qualquer push; esta fase contribui com **3** entradas (teste, relatório, pasta de evidências) |
| `F7F-P03` | `ItemCostSnapshotTest` intermitente (`F7F-D01`) | comparação de carimbo de tempo entre chamadas | corrigir o teste (relógio congelado ou comparação de monotonicidade) em fase própria |
| `F7F-P04` | artefatos `.log` não versionados | `*.log` é *gitignored* | os `.txt` equivalentes foram gravados ao lado de cada `.log` — nenhuma evidência depende do `.log` |
| `F7F-P05` | regra de área + regra de perda simultâneas não exercitadas | fora do objeto da SPEC | acrescentar cenário de composição quando houver um segundo tipo de regra em uso real |
| `F7F-P06` | `T-HM-04` segue provado **só** por roteiro | esta fase usa transação e **precisa** escrever para montar o cenário | manter `F7-H4`/`F7-H5` como a prova do critério; **não** reivindicar por teste |

---

## §9 Próximo passo funcional recomendado

Com `T-HM-02` e `T-HM-03` fechados no motor, a §13.8 deixa de ter critério **sem prova** e passa a ter **uma**
pendência de **método** (`F7F-P01`). A recomendação, em ordem:

1. **B2 — destino definitivo da configuração** (item do orçamento), que é o limite de escopo declarado na
   `P-B1-14` e o que transforma a tela provisória do Catálogo em fluxo real. É a continuação natural do
   programa: o motor está provado, a superfície HTTP está entregue (`CB1-E01`…`CB1-E18`) e falta o **consumo**
   da configuração dentro do processo comercial.
2. **`F7F-P03`** (intermitência do snapshot) antes de qualquer rodada longa de homologação, para que um
   vermelho signifique regressão e não ruído.
3. **`F7F-P01`** quando houver decisão sobre o dado de homologação — sem ela, `T-HM-03` continua provado em
   duas metades, e isso deve permanecer **declarado**, não maquiado.

---

## §10 Declarações

1. **Nenhum arquivo de produto foi alterado.** As duas mutações de controle negativo
   (`ItemCostEffectApplier`, `TechnicalSheetCostService`) foram revertidas e conferidas por **SHA-256
   idêntico** (`f7f-sha256-antes.txt` × `f7f-sha256-depois.txt`, comparação por `sort` vazia). Os demais
   arquivos de `app/` que aparecem modificados são **herança** de fases anteriores (`B2-DEV-01`…`08`), já
   presentes no `git status` **antes** desta fase.
2. **Nenhuma migration, seeder, dependência, rota, controller, request, presenter ou configuração** foi criada
   ou alterada; `composer.json` e `package.json` intocados.
3. **Nenhuma escrita no DEV.** Toda a fase rodou no ambiente de testes exclusivo, com `DatabaseTransactions` —
   nada permanece gravado.
4. **Nada foi forjado.** A expectativa do `T-HM-02` é derivada de **respostas da API**; o bloqueio do `T-HM-03`
   é produzido por uma **regra comercial real** criada por `CB1-E10`, não por injeção de resposta HTTP.
5. **A prova é falsificável — e foi falsificada.** Dois controles negativos independentes produziram falha
   (`NC-1` em `T-HM-02`, `NC-2` em `T-HM-03`) e ambos voltaram a verde na restauração (§5).
6. **Sem commit, push, deploy ou build.** Nenhuma imagem construída; nenhuma migration aplicada.
7. **B2 não foi iniciado**; `FE-02` preservado; nenhuma tela, contrato ou código de erro alterado.
8. **Ferramentas usadas:** `codegraph_explore` (leitura de `ItemCostEffectApplier`,
   `TechnicalSheetCostService`, `ItemCostRuleService`, `CompositionAssembler` e do fluxo
   `CB1-E07`/`CB1-E10`/`CB1-E11`), leitura direta de `Commercial/Routes/api.php`,
   `StoreItemCostRuleRequest`, `CostRuleValidator`, `ItemCostRuleController` e `BuildsItemCostFixtures`,
   execução de `phpunit` (direcionado e suíte oficial) e `shasum`/`diff` para a prova de restauração.

---

## §11 Arquivos e evidências desta fase

| Arquivo | Situação |
| --- | --- |
| `backend/tests/Feature/ItemCostHomologationTest.php` | **novo** — `T-HM-02` + `T-HM-03`, 2 testes / 63 asserções |
| `docs/reports/GRAF-COM-B1-F7-FINAL-01-relatorio.md` | **novo** — este relatório |
| `docs/reports/evidence/GRAF-COM-B1-F7-FINAL-01/` | **novo** — 18 arquivos |
| `backend/app/**`, `backend/database/**`, `backend/routes/**`, `frontend/**` | **intocados** |

Índice da pasta de evidências (18 arquivos):

| Arquivo | Conteúdo |
| --- | --- |
| `f7f-testes-direcionados-verde.txt` | `OK (2 tests, 63 assertions)` no estado final |
| `f7f-suites-oficial-verde.txt` / `f7f-suites-oficial-verde-limpo.txt` | suíte oficial final (com e sem códigos de cor ANSI) |
| `f7f-full-verde-1.txt` / `f7f-full-verde-2.txt` / `f7f-full-verde-3.txt` | execuções integrais do passo `full` (524 testes cada) |
| `f7f-suites-com-flake.txt` | rodada com a falha intermitente (`F7F-D01`) |
| `f7f-baseline-sem-f7f.txt` | tentativa de linha de base, **incompleta** — não usada (§6.3) |
| `f7f-nc1-area-neutralizada.txt` / `.log` | `NC-1`: falha em `T-HM-02` com `-1.1250` × `+2.5000` |
| `f7f-nc2-zero-cost-neutralizado.txt` / `.log` | `NC-2`: falha em `T-HM-03` com `422` × `200` |
| `f7f-sha256-antes.txt` / `f7f-sha256-depois.txt` | prova de restauração dos dois arquivos mutados |
| `thm02-comparacao.json` | comparação dos 3 cenários de consumo + religamento da regra |
| `thm03-blockers.json` | corpo real do `422 cost.blocked` com `calculation_blockers` |
| `f7f-git-delta-desde-h5.txt` | delta do *working tree* desde o fecho da `F7-H5` |
| `f7f-git-status-agora.txt` | `git status --porcelain` completo no fecho desta fase |
