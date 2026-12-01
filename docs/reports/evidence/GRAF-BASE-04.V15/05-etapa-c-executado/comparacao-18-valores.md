# GRAF-BASE-04.V15 — Etapa C EXECUTADA: motor E8 × 18 valores independentes

> **STATUS: EXECUTADO.** Cenário sintético AM-01 criado pela API do 04.B e calculado pelo motor
> E8 no **banco isolado de testes** (`gpros_grafica_tests`), dentro do runner efêmero oficial.
> **18/18 valores independentes conferidos, 0 divergências**, 4 testes e **113 asserções** verdes.
> O banco de desenvolvimento (`gpros_grafica_dev`) não recebeu escrita (ver §7).

## 1. Ambiente da execução

| Item | Valor |
|---|---|
| Imagem | `gpros-grafica-runtime:local` (container efêmero, `--rm`) |
| Rede | `gpros_grafica_tests_network` (interna dos testes) |
| Env | `--env-file ~/.config/gpros-grafica-tests/runner.env` + `APP_ENV=testing` |
| Banco | `DB_HOST=gpros_grafica_tests_mysql`, `DB_DATABASE=gpros_grafica_tests` |
| PHP | 8.3.33 |
| PHPUnit | 11.5.55 (`/var/www/html/phpunit.xml`) |
| Comando | `php vendor/bin/phpunit --filter=TmpV15Am01CostTest --colors=never` |
| Veículo | teste de feature **temporário** `backend/tests/Feature/TmpV15Am01CostTest.php` (removido em seguida; ver §8) |
| Resultado | `OK (4 tests, 113 assertions)` — exit 0 |
| Log bruto | `am01-execucao.log` |
| Evidências JSON | `am01-evidencias.jsonl` (4 linhas `V15-EVIDENCE`) |

Isolamento adicional: o próprio teste aborta se a conexão não for `gpros_grafica_tests`
(`guardTestDatabase()`), e usa `DatabaseTransactions` — nada do cenário sobrevive ao rollback,
mesmo dentro do banco de testes.

## 2. Massa criada (tudo sintético, dentro da transação)

Todos os valores abaixo são **confirmados pela saída do motor** (§3: cada número só fecha com estes
coeficientes). Os identificadores são gerados pelo próprio teste (`uniqid`) para não colidir com o
banco de testes e **não sobrevivem ao rollback** — por isso não aparecem como evidência: a evidência
é o resultado numérico.

| Entidade | Valores que participam do cálculo |
|---|---|
| Item de catálogo (E4) | `unit = square_meter`, `status = active`, com o atributo obrigatório `Dimensão` (mesmo desenho do `TechnicalSheetCostCalculationTest`) |
| Material 1 (etapa 1) | `unit = square_meter`, `reference_cost = 32.5000` |
| Material 2 (etapa 2) | `unit = square_meter`, `reference_cost = 14.2500` |
| Recurso 1 (etapa 1) | `hourly_cost = 180.0000`, `fixed_setup_cost = 45.0000` |
| Recurso 2 (etapa 2) | `hourly_cost = 120.0000`, `fixed_setup_cost = 30.0000` |
| Operação 1 | `Impressao UV`, `sequence = 1` |
| Operação 2 | `Laminacao`, `sequence = 2` |
| Ficha/versão (E8) | `base_quantity = 1`, `base_unit = square_meter`, 2 etapas, ativada por `PATCH …/status` |
| Etapa 1 (impressão) | `setup_time_minutes = 12`, `setup_cost = 45`, `run_time_minutes = 0.08`; material `per_unit` `quantity = 1.02` m², `waste_percent = 0`, fator de material `NULL`; recurso `quantity = 1` |
| Etapa 2 (laminação) | `setup_time_minutes = 10`, `setup_cost = 30`, `run_time_minutes = 0.05`; material `per_unit` `quantity = 1.05` m², `waste_percent = 0`, fator de material `NULL`; recurso `quantity = 1` |
| Quantidade | `Q = 18.15` m² → `lotes = ceil(18.15 / 1) = 19` |

> Nota de codificação: os nomes de operação usados nas asserções são ASCII (`Impressao UV`,
> `Laminacao`) para não introduzir variável de encoding no comparativo — não é observação de produto.

## 3. Os 18 valores — comparação direta

Expectativa **externa** (documento de planejamento §3–§4, reconferida em Node); `esperado` e `motor`
abaixo são os arrays literais impressos pelo teste (`am01-evidencias.jsonl`, linha `am01-18-valores`).

| # | Campo | Esperado | Motor E8 | Veredito |
|---|---|---|---|---|
| 1 | `setup_batches` | `19` | `19` | ✅ |
| 2 | `totals.materials` | `873.2419` | `873.2419` | ✅ |
| 3 | `totals.time` | `1070.1710` | `1070.1710` | ✅ |
| 4 | `totals.setup` | `1425.0000` | `1425.0000` | ✅ |
| 5 | `totals.outsourced` | `0.0000` | `0.0000` | ✅ |
| 6 | `totals.total` | `3368.4129` | `3368.4129` | ✅ |
| 7 | `totals.unit_cost` | `185.587486` | `185.587486` | ✅ |
| 8 | `stages[0].total` | `2145.0285` | `2145.0285` | ✅ |
| 9 | `stages[0].materials_cost` | `601.6725` | `601.6725` | ✅ |
| 10 | `stages[0].time_cost` | `688.3560` | `688.3560` | ✅ |
| 11 | `stages[0].setup_cost` | `855.0000` | `855.0000` | ✅ |
| 12 | `stages[0].total_minutes` | `229.4520` | `229.4520` | ✅ |
| 13 | `stages[1].total` | `1223.3844` | `1223.3844` | ✅ |
| 14 | `stages[1].materials_cost` | `271.5694` | `271.5694` | ✅ |
| 15 | `stages[1].time_cost` | `381.8150` | `381.8150` | ✅ |
| 16 | `stages[1].setup_cost` | `570.0000` | `570.0000` | ✅ |
| 17 | `stages[1].total_minutes` | `190.9075` | `190.9075` | ✅ |
| 18 | `commercial_unit_factor` / `commercial_quantity` | `NULL` / `NULL` | `NULL` / `NULL` | ✅ |

**Divergências: 0.** Além dos 18, o teste fixa `status = active`, `quantity = 18.1500` e
`base_quantity = 1.0000`.

## 4. Casos V15-C01 a V15-C08 — veredito objetivo

| Caso | Como foi exercitado | Resultado observado | Veredito |
|---|---|---|---|
| **V15-C01** | `GET /api/v1/technical-sheets/{id}/versions/{v}/cost?quantity=18.15` | `200` + os 18 valores da §3 | ✅ |
| **V15-C02** | duas etapas (impressão + laminação) | `stages` com 2 entradas, `sequence = [1,2]`, operações `Impressao UV` / `Laminacao` (`am01-estrutura`) | ✅ |
| **V15-C03** | `fixed_setup_cost` 45 + 30 declarados nos recursos | `totals.setup = 1425.0000` (75 × 19), **não** `2850.0000`; o payload de custo não devolve `fixed_setup_cost` — **R13 confirmado** | ✅ |
| **V15-C04** | unidades da base, do material e da saída | `base_unit = square_meter`, `commercial_unit = square_meter`, `commercial_unit_factor = NULL`, `commercial_quantity = NULL`; fatores de material `NULL` (sem conversão) e `waste_percent = 0` não altera a quantidade | ✅ |
| **V15-C05** | casas decimais de dinheiro × `unit_cost` | todos os montantes com **4** casas; `unit_cost` com **6** casas; `stages[1].time_cost = 381.8150` só aparece assim porque a aritmética é feita com precisão e arredondada **uma vez** na saída (§5.1) | ✅ |
| **V15-C06** | `reference_cost = 0` no material da etapa 2; depois `hourly_cost = 0` no recurso da etapa 1 | `422` `cost.blocked`, `material.zero_cost` em `stages.1.materials.0.material_id`; `422` `stage.resource_zero_cost` em `stages.0.resources.0.productive_resource_id`; nenhum total devolvido; **após restaurar os valores, o total volta a `3368.4129`** | ✅ |
| **V15-C07** | `/cost` em versão rascunho; depois ativação, clone e descarte | rascunho → `409 version.not_active`; após ativar → `200`; clone em rascunho → `409`; versão anterior após ativar a nova → `409`; nova ativa → `200`; ficha nunca ativada descartada → `404` | ✅ |
| **V15-C08** | fingerprint do banco **de dev** antes/depois | `dev-fingerprint-antes.txt` × `dev-fingerprint-depois.txt` → **`FINGERPRINT IDENTICO`** (44 tabelas, checksums das 10 tabelas do domínio, `MAX(updated_at)`, contagem de migrations) | ✅ |

<span></span>

> **Nuance descoberta na execução (D-5).** O descarte da ficha **não** é liberado ao inativar a
> versão: `TechnicalSheetService::delete` bloqueia com `409` qualquer ficha que **já tenha tido**
> versão ativada (`activated_at IS NOT NULL`, 04.B §6.6 — o histórico não se apaga). Por isso o
> `404` de “ficha descartada” foi provado no caminho realmente permitido: uma segunda ficha do mesmo
> item, **nunca ativada**, criada e excluída em seguida. A primeira asserção escrita nesse ponto
> (`inativar → delete 200`) era premissa errada do roteiro, não do produto, e foi corrigida antes da
> execução válida.

## 5. Notas técnicas confirmadas pelo comportamento observado

### 5.1 Um único arredondamento na saída

`stages[1].time_cost` é `190.9075 / 60 × 120 = 381.814999…`; o motor calcula com 12 casas
(`BcMath::div` em `TechnicalSheetCostService`) e arredonda **apenas na serialização**, resultando
`381.8150`. O total global (`3368.4129`) e o `unit_cost` (`185.587486`) derivam dos valores **não
arredondados** (`3368.412875`). Consequência prática, já registrada como V15-C05: **nunca** comparar
o total com a soma dos subtotais exibidos — em particular `stages[1].materials_cost` (`271.5694`) é
arredondamento de exibição de `271.569375`.

### 5.2 Preparação: só o `setup_cost` da etapa é cobrado

Os recursos declaram `fixed_setup_cost` 45,00 e 30,00, `setup_cost` das etapas é 45,00 e 30,00, e o
`totals.setup` é exatamente `(45 + 30) × 19 = 1425,0000`. A execução **prova numericamente** que
`fixed_setup_cost` do recurso não entra no cálculo — é a lacuna **R13**, agora com evidência
aritmética em vez de leitura de código.

### 5.3 Bloqueio D-2 é do motor, não do cadastro

`reference_cost = 0` e `hourly_cost = 0` passam pelo cadastro (o 04.B não os impede) e são barrados
em `/cost` com `422 cost.blocked` e `path` apontando o campo exato. Confirma o risco **A-01** já
registrado no relatório da 04.C1: a aptidão do 04.B não considera custo zero.

## 6. Achados desta etapa

| ID | Achado | Gravidade | Encaminhamento |
|---|---|---|---|
| **V15-C06** | `fixed_setup_cost` do recurso (R13) é aceito no cadastro, aparece no formulário e **não** é cobrado pelo motor | Média (produto) | Já mapeado como R13/A-01; decisão de produto pendente — esta etapa entrega a prova numérica |
| **V15-C07** | Descarte de ficha com versão **já ativada** é bloqueado para sempre (04.B §6.6) — inclusive se todas as versões estiverem inativas | Baixa (regra de negócio, intencional) | Documentado nesta evidência; nenhuma mudança de código |
| **V15-C08** | Mensagem do `422` de exclusão usa o canal `errors.status.0` (não `message`) | Informativo | Sem impacto; só afeta a forma de asserção |

## 7. Isolamento do banco de desenvolvimento

| Verificação | Antes | Depois | Veredito |
|---|---|---|---|
| Tabelas | 44 | 44 | ✅ |
| `technical_sheets` / `technical_sheet_versions` | 6 / 8 | 6 / 8 | ✅ |
| `material_cost_history` | 0 | 0 | ✅ |
| Checksums (10 tabelas do domínio) | ver arquivo | idênticos | ✅ |
| `MAX(updated_at)` versões / materiais / recursos | `2026-10-21 16:50:03` / `2026-10-21 10:20:48` / `2026-10-20 16:15:18` | idênticos | ✅ |
| Migrations aplicadas | 95 | 95 | ✅ |

Nenhuma escrita no dev: o cenário viveu no banco de testes, dentro de `DatabaseTransactions`, e o
rollback apagou tudo — o teste temporário foi então **removido do repositório**.

**Prova criptográfica:** `dev-fingerprint-antes.txt`, `dev-fingerprint-depois.txt` e
`06-etapa-f-regressao/dev-fingerprint-pos-regressao.txt` têm **o mesmo SHA-256**
(`45364a8ae826394a64bb873c0315a3662b8021c53411bc9660b37bb964ecab6f`, ver
`manifesto-sha256-execucao.txt`) — os três snapshots são byte a byte idênticos.

