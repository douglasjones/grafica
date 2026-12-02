# TAREFA 6 — Suíte oficial do Pacote 1A

**Branch:** `feat/comercial-medida-linha` · **HEAD:** `470904a` · **Push:** não
**Data:** 2026-12-01 · **Veredito:** **SUÍTE VERDE** (0 falhas) — 1 lacuna de cobertura e 1 achado de código em aberto (§6).

---

## 1. Estado inicial (pré-condições) — OK

| Item | Medido |
|---|---|
| `git status --porcelain` | **0 linhas** |
| `git log --oneline -6` | `470904a`, `e1261af`, `d25a8b5`, `64cde72`, `288de84` (+ `f1b2680` como base) |
| Branch de trabalho | `feat/comercial-medida-linha` |

Os 5 commits do Pacote 1A estão na ponta, na ordem esperada, e a árvore estava limpa.

## 2. Contagens no DEV — ANTES

`gpros_grafica_dev` (MySQL 8, `docker exec` + `SELECT` somente leitura):

| Tabela | Linhas |
|---|---|
| `quotes` | 6 |
| `quote_items` | 6 |
| `quote_item_configurations` | 14 |
| `quote_item_cost_snapshots` (controle extra) | 11 |
| `migrations` | 113 (`MAX(id)=115`, `MAX(batch)=25`) |
| colunas `width_m`/`height_m` em `quote_items` | **0** (migration 1A **não** aplicada) |

## 3. Parada do DEV — OK, sem nada destrutivo

`docker compose -p gpros-grafica-dev -f docker-compose.dev.yml --env-file <fora do repo> stop`

7/7 containers `Exited` (mysql/scheduler `137` = SIGKILL após o grace period do `stop`; comportamento normal, volume intacto). **Nenhum** `down`, **nenhum** `down -v`, **nenhuma** remoção de volume, container ou rede.

## 4. Suíte oficial — `infrastructure/tests/run-suites.sh suites`

| Suíte | EXIT | Duração | Resultado |
|---|---|---|---|
| unit | 0 | 2 s | **OK (36 tests, 481 assertions)** |
| feature | 0 | 40 s | **OK (582 tests, 10602 assertions)** |
| full | 0 | 40 s | **OK (618 tests, 11083 assertions)** |

`steps_failed=0  suite_exit=0  suites_ran=1` · código de saída do runner **0**.
Consistência: 36 + 582 = 618 testes e 481 + 10602 = 11083 asserções.

**Nota de ambiente (não é falha de código).** A primeira execução de `suites` saiu `suite_exit=2` com 593 erros, todos `PDOException … getaddrinfo for gpros_grafica_tests_mysql failed` — o MySQL exclusivo de TESTE estava **parado há 5 dias**. O modo `suites` não sobe infraestrutura (`step_up` só existe em `all`/`infra`). Procedimento aplicado, na ordem:

1. `run-suites.sh infra` → container `gpros_grafica_tests_mysql` `healthy`, provas de isolamento OK (rede `internal`, sem portas, volume exclusivo).
2. `run-suites.sh migrate` → aplicou no banco **de TESTE** duas migrations pendentes: `2026_11_25_120200_publish_commercial_quotes_navigation` e `2026_12_01_120000_add_line_measures_to_quote_items` (batch 6).
3. `run-suites.sh suites` → resultado acima.

A migration da 1A foi aplicada **somente** em `gpros_grafica_tests`.

**Teste direcionado (evidência extra):** `phpunit --filter QuoteItemLineMeasureTest` → **OK (8 tests, 123 assertions)**, 8/8.

## 5. Falhas → comparação com `f1b2680` — **não aplicável**

Zero falhas nas três suítes, logo o passo 5 (worktree em `f1b2680` para classificar *preexistente* vs *regressão 1A*) **não foi acionado**. Nenhum worktree foi criado e a branch de trabalho nunca mudou.

## 6. Testes de `QuoteItemLineMeasureTest` × cenários exigidos

Os 8 testes e o que cada um cobre pelo caminho de produto (login real, `module.permission:commercial.quotes`, controller → `QuoteService` → `CompositionAssembler::trace` → motor):

| Teste | Cenário coberto |
|---|---|
| **T-LM-01** | Linha **sem** declaração herda a configuração (`0,9000 × 0,5000` → `0,4500`, `source=configuration`); colunas `width_m`/`height_m` da linha ficam **null**; total **1.238,1000**; paridade de `cost_hash`/`composition_hash` com o caminho puro da configuração. |
| **T-LM-02** | **Precedência linha > configuração** com regra `measure_between` sobre largura em `[1,2] m`: linha A herda (material 188,1000 / total 1.238,1000, nenhuma regra aplicada) × linha B declara `1,5000 × 0,5000` (material 220,0000 / total 1.270,0000, regra aplicada). Mesma configuração, **snapshots e hashes distintos**; declaração gravada em 4 casas a partir de `1.5`. |
| **T-LM-03** | Consumo **por área** com a medida efetiva (0,0090 folha/peça → 846,4500 × 0,0150 → 1.410,7500) e **paridade de geometria**: linha C declara exatamente a medida da configuração → procedência muda (`line`), `totals`, `cost_hash` e `composition_hash` **idênticos** aos da linha herdada. |
| **T-LM-04** | **Prévia == gravação**: mesmo corpo em `POST /quotes/preview` e `POST /quotes/{id}/items` → total 1.270,0000, `unit_cost` 1,270000, preço 1.651,00; `measures` da prévia igual ao congelado; a prévia **não** cria linha nem snapshot. |
| **T-LM-05** | Recusa **422** do payload: par incompleto (erro no campo que falta, nas duas direções), zero e 5 casas; a **mesma** request serve prévia e escrita; nenhuma linha/snapshot nasce. |
| **T-LM-06** | Leitura (`GET /quotes/{id}`) publica a medida **efetiva** e a procedência nas três origens: `none` (nulos, nunca `0`), `configuration` (0,9600) e `line` (0,4000). |
| **T-LM-07** | Snapshot **legado sem `source`** lido como `configuration`, **sem inferir do valor** (linha declarou 1,5, configuração 0,9, procedência publicada continua `configuration`). |
| **T-LM-08** | **Isolamento multiempresa**: configuração estrangeira → `404 configuration.not_found`; item de catálogo estrangeiro → `422 quote.catalog_item_not_found`; idem na prévia; nada gravado e orçamento intacto. |

### Cobertura dos 9 cenários pedidos

| # | Cenário | Situação |
|---|---|---|
| 1 | precedência linha > configuração > ausente | **coberto** — T-LM-02 (linha), T-LM-01 (configuração), T-LM-06 (ausente nos dois) |
| 2 | mesma configuração em 2 linhas com custos distintos | **coberto** — T-LM-02 (2 linhas) e T-LM-03 (3 linhas) |
| 3 | `measure_between` | **coberto** — T-LM-02 (`RUB-LM-WIDTH`, largura `[1,2]`) |
| 4 | prévia == gravação | **coberto** — T-LM-04 |
| 5 | linha legada `null` com mesmos números e hashes | **coberto** — T-LM-01 |
| 6 | item **linear por m²** com custo e hashes idênticos aos de hoje | **NÃO COBERTO** — todos os fixtures usam `CatalogItem::UNIT_THOUSAND` / versão com `base_unit = thousand`; **nenhum** teste do módulo usa `unit = square_meter`/`linear_meter` (`grep` em `backend/tests`: 0 ocorrências fora de `ProductiveResource`) |
| 7 | drift sem falso positivo | **NÃO COBERTO** e com **achado de código** (abaixo) |
| 8 | isolamento multiempresa | **coberto** — T-LM-08 |
| 9 | `422 configuration.measure_missing` | **NÃO COBERTO neste artefato** — existe, mas fora dele: `T-RL-07` (`ItemCostRuleEvaluationTest:438`) prova o código no **nível de serviço** (`ItemCostCodes::MEASURE_MISSING`, 422). Não há prova pelo caminho HTTP do orçamento com medida de linha. |

**Achado A-01 (drift) — inferido por leitura, não executado.** `QuoteItemCostSnapshotService::drift()` (linha 174) recomputa o rastro com `assembler->trace($companyId, $configuration, $quantity)` — **sem** `$lineWidth`/`$lineHeight` (`CompositionAssembler::trace`, linhas 103–109). Um snapshot congelado a partir de uma linha que **declarou** medida diferente da configuração é, portanto, recomparado com a geometria da configuração: como T-LM-02 prova que duas linhas da mesma configuração com medidas diferentes têm `cost_hash` e totais distintos, o `drift` desse snapshot deve acusar `cost_changed = true` (e possivelmente `composition_changed = true`) **sem que nada tenha mudado**. O único teste de `drift` é `T-SN-04` (`ItemCostSnapshotTest:256`), sempre no nível da configuração; não há teste de `drift` "limpo" para snapshot de linha.

## 7. DEV religado — OK

`docker compose -p gpros-grafica-dev … start` → **7/7 containers `Up`** (mysql e redis `healthy`).

| Tabela | ANTES | DEPOIS |
|---|---|---|
| `quotes` | 6 | **6** |
| `quote_items` | 6 | **6** |
| `quote_item_configurations` | 14 | **14** |
| `quote_item_cost_snapshots` | 11 | **11** |
| `migrations` | 113 (`115`/`25`) | **113** (`115`/`25`) |
| colunas `width_m`/`height_m` | 0 | **0** |

Contagens **idênticas**. O container de TESTE foi parado (`stop`, sem volume) antes de religar o DEV, restaurando a exclusão mútua DEV × TESTE.

## 8. Migration `2026_12_01_120000` — NÃO aplicada no DEV

- **Dump** para fora do repositório: `/private/tmp/task6-pacote1a/dev-dump-20261201-125334.sql` (376 KB, 61 `CREATE TABLE`, termina em `-- Dump completed`), gerado com `--single-transaction` direto do container. Nada copiado para dentro do repositório e nada commitado.
- **`php artisan migrate --pretend`** (`docker exec gpros_grafica_dev_backend`):

```sql
-- 2026_12_01_120000_add_line_measures_to_quote_items
alter table `quote_items` add `width_m` decimal(10, 4) null after `quote_item_configuration_id`
alter table `quote_items` add `height_m` decimal(10, 4) null after `width_m`
```

Única migration pendente no DEV. `--pretend` **não** aplica: reconferido depois → `migrations` = 113 e **0** colunas de medida. **PAREI aqui**, conforme instruído.

## 9. Estado final

- `git status --porcelain`: **1 entrada**, este relatório (`?? docs/reports/TAREFA-6-pacote-1A-suites.md`). Nada mais foi criado, alterado, commitado ou enviado.
- **Sem** commit, **sem** push, **sem** deploy, **sem** troca de branch, **sem** worktree.
- **Sem** `down -v`, **sem** remoção de volume, **sem** comando destrutivo; DEV com dados idênticos ao início e sem a migration da 1A.
- Evidências brutas (logs, dump) em `/private/tmp/task6-pacote1a/` — fora do repositório.
