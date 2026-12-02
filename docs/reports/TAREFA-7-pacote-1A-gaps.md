# TAREFA 7 — Lacunas de cobertura e achado `A-01` do Pacote 1A

**Branch:** `feat/comercial-medida-linha` · **HEAD final:** `b28e014` · **Push:** **sim** (branch nova no remoto)
**Data:** 2026-12-01 · **Veredito:** **CONCLUÍDO** — achado `A-01` corrigido, 3 lacunas de cobertura fechadas, suíte oficial verde e migration aplicada no DEV.

| Item | Medido |
|---|---|
| Commits desta tarefa | `ea84aee` (correção), `b28e014` (testes) |
| Remoto | `refs/heads/feat/comercial-medida-linha` = `b28e01417037ee758ab720e25dc9fdb5bc457fd3` |
| `git status --porcelain` | 1 entrada: `?? docs/reports/TAREFA-6-pacote-1A-suites.md` (herdada da tarefa anterior) |
| `frontend/` | **nenhum** arquivo tocado |
| Dependências / `composer.json` / `package.json` | **nenhum** |
| Migrations novas | **nenhuma** (a `2026_12_01_120000` já existia e foi só aplicada no DEV) |

---

## 1. Achado `A-01` — o `drift` recomparava com a medida de hoje

**Causa.** `QuoteItemCostSnapshotService::drift()` (§6.4) refazia o rastro com
`CompositionAssembler::trace($companyId, $configuration, $quantity)` — **sem** as
medidas da linha. Como `trace()` resolve `linha > configuração > ausente` a partir
do estado **atual**, um snapshot congelado a partir de uma linha que declarou
`1,5000 × 0,5000` (com a configuração em `0,9000`) era recomparado com `0,9000`:
a regra de largura deixava de ser aplicada, a estrutura mudava e o `drift` acusava
`composition_changed` **e** `cost_changed`, com `delta_total` de −R$ 31,90, num
snapshot que ninguém tocou. O mesmo valia para qualquer edição posterior da
medida da configuração (compartilhável entre linhas).

**Correção (3 arquivos, +187/−8).**

| Arquivo | O que muda |
|---|---|
| `Support/Cost/QuoteItemMeasureResolver.php` | novo modo **congelado** `forSnapshot(?array $measures)`: lê `width_m`/`height_m` do bloco, **sem consultar a configuração e sem fallback**. `area_m2` continua **derivada** do par (`D-B1-08`, nenhum `float`), nunca copiada do JSON. Bloco sem `source` (legado) é válido e lê `configuration`, como `QuotePresenter`/`T-LM-07`; valor fora do vocabulário cai na mesma leitura |
| `Services/CompositionAssembler.php` | `trace()` passou a delegar ao corpo único `traceWithMeasures()`; nova porta `traceFromSnapshot()` resolve a medida congelada e usa **o mesmo** caminho (versão pinada, portões de L3, regras, efeitos, insumos, envelope) |
| `Services/QuoteItemCostSnapshotService.php` | `drift()` chama `traceFromSnapshot(..., $snapshot->measures)`; docblock explica a decisão e o legado |

**O que não mudou:** `CompositionHasher`, o motor de custo
(`TechnicalSheetCostService`), os contratos HTTP, o `CostSnapshotPresenter` e a
forma de retorno do `drift` (mesmas 7 chaves). Nenhuma coluna, migration ou
dependência.

**Trade-off declarado.** O `drift` deixa de reagir a mudança da medida da
configuração/linha. É intencional: a pergunta é *"a execução congelada, refeita
hoje, dá o mesmo número?"*, e a medida é **entrada** do snapshot congelado —
trocá-la descreve **outro** orçamento. O que continua sendo detectado é o que §6.4
quer separar: material (dinheiro) e ficha/regras (estrutura).

---

## 2. Testes acrescentados

### 2.1 `drift` e portão de medida — `QuoteItemLineMeasureTest` (`T-LM-09…14`)

| Caso | Prova |
|---|---|
| **T-LM-09** | snapshot de linha `1,5000 × 0,5000` (R$ 1.270,00) × configuração `0,9000`: `composition_changed`/`cost_changed` **falsos**, `delta_total` `0.0000`, hashes atuais iguais aos congelados; snapshot não é reescrito |
| **T-LM-10** | configuração passa de `0,9000` para `1,5000` **depois** do snapshot: `drift` continua limpo; execução **nova** prova que a mudança é real (R$ 1.410,75, `cost_hash` diferente) e não contamina o snapshot antigo |
| **T-LM-11** | reajuste da chapa aplicada pela regra (R$ 100,00 → R$ 130,00): `composition_changed=false`, `cost_changed=true`, `delta_total = 66.0000` |
| **T-LM-12** | regra de substituição criada depois do snapshot: os dois hashes mudam |
| **T-LM-13** | bloco legado **sem** `source` (`T-LM-07` no `drift`): continua limpo |
| **T-LM-14** | `422 configuration.measure_missing` **nas duas rotas** (`POST .../items` e `POST .../preview`), com a mesma mensagem (`… a regra RUB-LM-AREA consome por área.`) e `errors.measures`; nada é gravado. Com a medida declarada **na linha** o mesmo corpo calcula: material **R$ 846,45** |

### 2.2 Resolução congelada — `tests/Unit/QuoteItemMeasureResolverTest.php` (`T-MR-01…04`)

Bloco congelado manda (procedência preservada, área derivada do par, `area_m2`
gravada em desacordo é ignorada); legado sem `source` e valor fora do vocabulário
leem `configuration`; **bloco vazio não cai na configuração** (o contrato sem
fallback, contraposto a `forConfiguration()` na mesma empresa); medida numérica é
normalizada em 4 casas.

### 2.3 Famílias de unidade — `QuoteItemUnitFamilyCostRegressionTest` (`T-UR-01/02`)

Item `square_meter` (Q = 2,5 m²) e item `linear_meter` (Q = 3,75 m), versão com
`base_unit` coerente, sem regra de geometria, material **sem rendimento**
(dimensões diferentes recusam `base_unit_factor` com `422`). Cada caso confere
totais e **os dois hashes** contra os valores medidos em `f1b2680` e, na mesma
execução, que a medida declarada **na linha** reproduz totais e hashes do caminho
da configuração (muda só a procedência).

> Os insumos do cenário têm **id fixo** (`987001+`/`987011+`): `composition_hash`
> hasheia `material_id`, `productive_resource_id` e `productive_operation_id`, e
> `cost_hash` hasheia o `id` de cada insumo. Sem id fixo o hash mediria o
> auto-incremento da execução e nenhuma comparação — entre pontas ou entre duas
> rodadas — seria possível.

---

## 3. Expectativas externas (`f1b2680` + banco scratch)

**Procedimento.** `git worktree add` em `f1b2680` (fora do repositório), banco
`gpros_grafica_scratch7` criado no MySQL exclusivo de testes, `php artisan migrate`
e `gpros:provision-core` executados **com o código daquela ponta**, e a mesma sonda
(o trait `BuildsItemCostFixtures` é byte a byte igual entre as duas pontas) rodada
nos dois lados.

| Item | Q | materials | time | setup | total | unit_cost | `composition_hash` | `cost_hash` |
|---|---|---|---|---|---|---|---|---|
| `square_meter` | 2,5 | 0,4703 | 32,5000 | 20,0000 | **52,9702** | 21,188100 | `410f8779…2f6647a13ece` | `00e2441a…cfff7b479cc64` |
| `linear_meter` | 3,75 | 0,7054 | 33,7500 | 20,0000 | **54,4554** | 14,521433 | `0ea058c9…d99cd07569c78` | `38f6abba…2cbb16ff8675e3` |

`f1b2680` e a ponta atual produziram **os mesmos 8 totais e os mesmos 4 hashes**
(a sonda só diferiu em `measures.source`, campo novo do bloco, que não entra em
hash nenhum). É a prova do cenário 6 da TAREFA 6: a 1A não tocou o motor nem os
hashes das famílias de unidade.

---

## 4. Suítes

### 4.1 Banco scratch (isolado, `gpros_grafica_scratch7`)

| Execução | Resultado |
|---|---|
| Novos artefatos (`LineMeasure` + `UnitFamily` + `MeasureResolver`) | **OK (20 tests, 243 assertions)** |
| Lote completo — `--filter '/(Catalog\|Commercial\|ItemConfiguration\|ItemCost\|Material\|Pricing\|Productive\|Quote\|TechnicalSheet)/'` | **OK (363 tests, 4901 assertions)** |
| Rollback da migration | `migrate:rollback --step=1` + `migrate` **OK**; colunas `width_m`/`height_m` `decimal(10,4)` de volta |

### 4.2 Suíte oficial — `infrastructure/tests/run-suites.sh suites`

DEV parado antes (`docker stop`, sem `down`/volume) e MySQL exclusivo de testes
(`run-suites.sh infra`) no ar:

| Suíte | EXIT | Resultado |
|---|---|---|
| unit | 0 | **OK (40 tests, 505 assertions)** |
| feature | 0 | **OK (590 tests, 10698 assertions)** |
| full | 0 | **OK (630 tests, 11203 assertions)** |

`steps_failed=0 suite_exit=0 suites_ran=1`. Delta exato sobre a TAREFA 6
(36/481 · 582/10602 · 618/11083): **+4 unit/+24 asserções** (T-MR-01…04) e
**+8 feature** (T-LM-09…14 e T-UR-01/02).

---

## 5. DEV — migration `2026_12_01_120000`

| Passo | Resultado |
|---|---|
| `migrate:status` antes | **1** pendente, exatamente `2026_12_01_120000_add_line_measures_to_quote_items` |
| Dump antes (fora do repo) | `/private/tmp/task7/dev-dump-before-migration.sql` (376 KB, `--single-transaction`, termina em `-- Dump completed`) |
| `php artisan migrate --force` | aplicada em 54 ms, batch **26** |
| Colunas | `width_m` e `height_m` `decimal(10,4) NULL` em `quote_items` |
| Contagens antes → depois | `quotes` 6 → **6** · `quote_items` 6 → **6** · `quote_item_configurations` 14 → **14** · `quote_item_cost_snapshots` 11 → **11** · `migrations` 113 → **114** |
| Linhas com medida | **0** (nenhum dado novo) |

**`drift()` somente leitura nos 11 snapshots do DEV** (`tinker`, sem escrita):
todos `composition_changed=false`, `cost_changed=false`, `delta_total='0.0000'` e
hash atual presente — nenhum falso desvio depois da 1A + correção. Contagens e
`audit_log` de snapshot (`11`) idênticos antes e depois da leitura.

---

## 6. Contenção

- **Sem** `frontend/`, **sem** migration nova, **sem** seeder, **sem** dependência,
  **sem** alteração de contrato HTTP ou de presenter.
- **Sem** `docker compose down`, **sem** `down -v`, **sem** remoção de volume,
  container ou rede; DEV parado por `docker stop` e religado pelos mesmos 7
  containers.
- **Sem** `push --force`: a branch não existia no remoto e foi criada
  (`* [new branch]`), com a ponta local idêntica à remota.
- Worktree de `f1b2680` e banco scratch removidos ao final; nada disso entrou no
  repositório.

---

## 7. Pendências

| ID | Pendência |
|---|---|
| **T7-P01** | O `drift` não reage mais a mudança da medida da configuração/linha (decisão da tarefa). Se o produto quiser avisar sobre isso, é **outra** informação — não `drift` de §6.4 |
| **T7-P02** | Os hashes só são comparáveis com ids fixos (`T-UR-01/02` documentam). Comparar hash entre ambientes continua exigindo fixture determinística |
| **T7-P03** | `docs/reports/TAREFA-6-pacote-1A-suites.md` segue **não versionado** (herdado); idem este relatório |
| **T7-P04** | `drift` continua **sem rota HTTP** (§6.4/`T-SN-02`): a correção foi exercitada por serviço, não por endpoint |
| **T7-P05** | Nenhuma rodada CDP nesta tarefa: a correção é de backend e não altera payload de tela |
