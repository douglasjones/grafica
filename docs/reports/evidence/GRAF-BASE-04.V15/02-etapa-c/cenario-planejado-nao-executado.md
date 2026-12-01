# GRAF-BASE-04.V15 — Etapa C: cenário numérico isolado (PLANEJADO, **NÃO EXECUTADO**)

> **STATUS: NÃO EXECUTADO.** O ambiente Docker está inoperante (`input/output error` em todo o content store; `gpros_grafica_dev_mysql` com `ExitCode=2`). Nenhum dado foi criado, lido ou alterado em qualquer banco. Este documento registra (a) o cenário sintético definido, (b) a **fórmula independente** e (c) os valores esperados, prontos para execução quando o ambiente for restaurado.

## 1. Regras respeitadas

- Nenhum dado pessoal/comercial da AM Fachadas foi copiado (sem cliente, sem preço de venda).
- O valor comercial de **R$ 2.178,00 não é** resultado esperado do motor.
- Todos os valores abaixo são **sintéticos**, marcados com o prefixo `HML-V15-` e explicitamente fictícios.
- Dimensão de referência preservada: **5,50 × 3,30 m = 18,15 m²**.

## 2. Massa sintética (a criar no banco isolado de testes)

| Entidade | Identificador | Campos |
|---|---|---|
| Item de catálogo (E4) | `HML-V15-IMPLAM` — "Impressão + laminação (homologação V15)" | `unit = square_meter`, `status = active`, `modality = standardized` |
| Material (E5) | `HML-V15-LONA` — "Lona frontlight (homologação)" | `unit = square_meter`, `type = flexible_substrate`, `reference_cost = 32.5000` |
| Material (E5) | `HML-V15-FILME` — "Filme de laminação brilho (homologação)" | `unit = square_meter`, `type = flexible_substrate`, `reference_cost = 14.2500` |
| Recurso (E6) | `HML-V15-IMP` — "Impressora UV grande formato (homologação)" | `type = large_format`, `hourly_cost = 180.0000`, `fixed_setup_cost = 45.0000` |
| Recurso (E6) | `HML-V15-LAM` — "Laminadora (homologação)" | `type = finishing`, `hourly_cost = 120.0000`, `fixed_setup_cost = 30.0000` |
| Operação (E7) | "Impressão digital UV (homologação)" | `sequence = 1`, `setup_time_minutes = 12.00`, `run_time_minutes = 0.0800` |
| Operação (E7) | "Laminação (homologação)" | `sequence = 2`, `setup_time_minutes = 10.00`, `run_time_minutes = 0.0500` |
| Ficha (E8) | `HML-V15-FT` vinculada ao item | versão **ativa**: `base_quantity = 1.0000`, `base_unit = square_meter`, `commercial_unit_factor = NULL` |
| Etapa 1 | `sequence = 1`, operação de impressão | `run_time_minutes = 0.0800`, `setup_time_minutes = 12.00`, `setup_cost = 45.0000`; material `HML-V15-LONA` `per_unit` `quantity = 1.0200` `square_meter`, `waste_percent = 0`, `f_m = NULL`; recurso `HML-V15-IMP` `quantity = 1` |
| Etapa 2 | `sequence = 2`, operação de laminação | `run_time_minutes = 0.0500`, `setup_time_minutes = 10.00`, `setup_cost = 30.0000`; material `HML-V15-FILME` `per_unit` `quantity = 1.0500` `square_meter`, `waste_percent = 0`, `f_m = NULL`; recurso `HML-V15-LAM` `quantity = 1` |

**Quantidade do caso principal:** `Q = 18.1500` (m²).

> `fixed_setup_cost` dos recursos é **declarado de propósito** (45,00 e 30,00). Se o motor o ignorar — como a leitura de código indica (`CostService:301` usa apenas `stage.setup_cost`) —, o `setup` calculado será `75,00 × 19 = 1.425,0000`, e não `(75,00 + 75,00) × 19`. Isso torna **V15-C03** uma prova objetiva da lacuna R13.

## 3. Fórmula independente (derivada da norma, não do código)

```
Q  = 18,15 m²          BQ = 1,0000 m²         lotes = ceil(Q / BQ) = 19
Etapa 1 (impressão)
  material = 1,0200 × 18,15 ÷ 1 (f_m) × 1,00 (perda) × 32,5000 = 601,672500
  minutos  = 12,00 × 19 + 0,0800 × 18,15 = 228,0000 + 1,4520      = 229,4520
  tempo    = 229,4520 ÷ 60 × 180,0000 × 1                        = 688,356000
  prep.    = 45,0000 × 19                                        = 855,000000
  subtotal = 601,672500 + 688,356000 + 855,000000                = 2.145,028500
Etapa 2 (laminação)
  material = 1,0500 × 18,15 × 14,2500                            = 271,569375
  minutos  = 10,00 × 19 + 0,0500 × 18,15 = 190,0000 + 0,9075     = 190,907500
  tempo    = 190,9075 ÷ 60 × 120,0000 × 1                        = 381,815000
  prep.    = 30,0000 × 19                                        = 570,000000
  subtotal = 271,569375 + 381,815000 + 570,000000                = 1.223,384375
TOTAL      = 2.145,028500 + 1.223,384375                         = 3.368,412875
```

Reconferência independente (Node, `verificacao-aritmetica-node.txt`): os 18 valores da §4 reproduzem exatamente esta aritmética.


## 4. Valores esperados na API (`GET …/versions/{v}/cost?quantity=18.15`)

| Campo | Esperado | Origem do arredondamento |
|---|---|---|
| `setup_batches` | **19** | `ceil(18,15 / 1)` |
| `totals.materials` | **873.2419** | 873,241875 → 4 casas |
| `totals.time` | **1070.1710** | 1.070,171000 exato |
| `totals.setup` | **1425.0000** | 1.425,00 exato |
| `totals.outsourced` | **0.0000** | sem terceirização |
| `totals.total` | **3368.4129** | 3.368,412875 → 4 casas |
| `totals.unit_cost` | **185.587486** | 3.368,412875 ÷ 18,15 = 185,5874862… → 6 casas |
| `stages[0].total` | **2145.0285** | 2.145,028500 |
| `stages[0].materials_cost` / `time_cost` / `setup_cost` | **601.6725** / **688.3560** / **855.0000** | — |
| `stages[0].total_minutes` | **229.4520** | 4 casas |
| `stages[1].total` | **1223.3844** | 1.223,384375 → 4 casas |
| `stages[1].materials_cost` / `time_cost` / `setup_cost` | **271.5694** / **381.8150** / **570.0000** | — |
| `stages[1].total_minutes` | **190.9075** | — |
| `commercial_unit_factor` / `commercial_quantity` | **NULL / NULL** | item e base já em m² |
| `status` | **active** | — |

**Diferença de arredondamento a registrar (V15-C05):** `stages[1].materials_cost = 271.5694` e `stages[1].total = 1223.3844` são arredondamentos **de exibição**; o total global (`3368.4129`) e o `unit_cost` (`185.587486`) derivam dos valores **não arredondados** (3.368,412875). A comparação deve ser feita contra 3.368,412875 — nunca contra a soma dos subtotais já exibidos.

## 5. Casos V15 mapeados para este cenário

| Caso | Como será exercitado | Esperado |
|---|---|---|
| V15-C01 | `GET /cost` com Q=18,15 | 200 + valores da §4 |
| V15-C02 | duas etapas (impressão + laminação) | 2 entradas em `stages`, `sequence` 1 e 2 |
| V15-C03 | `totals.setup` vs `fixed_setup_cost` dos recursos | **1.425,0000** (recurso ignorado) → confirma R13 |
| V15-C04 | unidades `square_meter` no lote, no material e na saída | `base_unit = square_meter`, `commercial_unit_factor = NULL` |
| V15-C05 | 4 casas (dinheiro) e 6 casas (`unit_cost`) | §4, com a nota de composição |
| V15-C06 | `reference_cost = 0` em `HML-V15-FILME`; e `hourly_cost = 0` em `HML-V15-IMP` | 422 `material.zero_cost` / `stage.resource_zero_cost`, `result = null`, **nenhum total** |
| V15-C07 | versão em rascunho chamada por `/cost` | 409 `version.not_active`; ficha descartada → 404 |
| V15-C08 | snapshot de `MAX(updated_at)`/contagens no **dev** antes e depois | idêntico (nada é executado contra o dev por desenho) |

## 6. Veículo de execução (decisão pendente do Gerente)

O runner oficial (`infrastructure/tests/run-suites.sh`) expõe apenas `infra|migrate|provision|checks|suites|verify|teardown` — **não há modo “semear cenário”**. Caminhos possíveis:

1. **Teste de feature temporário** em `backend/tests/Feature/` (usa factories, roda no banco isolado, é removido ao final, restaurando a contagem de 219 testes). Requer autorização explícita de arquivo novo temporário.
2. **Script artisan temporário** executado no container runtime efêmero do runner (mesma rede `internal`, mesmo MySQL). Também requer arquivo novo temporário.

Ambos exigem decisão do Gerente porque a SPEC §9.3 admite testes novos apenas se **explicitamente autorizados**. Nada foi criado nesta rodada.

