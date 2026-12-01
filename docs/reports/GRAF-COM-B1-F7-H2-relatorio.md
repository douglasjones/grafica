# GRAF-COM-B1-F7 / H2 — Prova numérica isolada (custo → preço) em schema dedicado

**Fase:** GRAF-COM-B1-F7-H2
**Revisão:** R0 (entrega)
**Data:** 13 de novembro de 2026
**Escopo:** provisionar um schema de homologação isolado (`gpros_grafica_f7h2`), semear o cenário **E-01**, executar o **H2** (conta numérica de custo e preço, com hashes) contra o código de produção e provar que o resultado **não é tautológico** por controles negativos — **sem** tocar o banco de desenvolvimento, **sem** deploy, **sem** commit e **sem** executar a homologação F7 completa.
**Veredito:** **CONCLUÍDO (H2 APROVADO)** — 6/6 comparações de custo e 7/7 de preço, em schema dedicado, com dois controles negativos que reprovam a mesma conta. Uma ressalva de ambiente (achado **A-1**) e uma pendência de hash (**P-01**) ficam registradas.

---

## §0 Controle

| Item | Situação |
| --- | --- |
| Código de produto alterado | **Não** (2 arquivos foram editados temporariamente para os controles negativos e **restaurados**; `sha256` idêntico e `git diff` vazio) |
| Migration nova | **Não** (as 108 migrations foram apenas **aplicadas** no schema novo) |
| `frontend/` | **Não tocado** |
| Dependência nova / `composer.json` / `package.json` | **Não** |
| Banco de desenvolvimento | **Não consultado e não alcançável** (§2) |
| Deploy / commit / push | **Não** |
| Homologação F7 completa | **Não executada** (esta fase é só o H2) |
| Artefatos entregues | `harness/` (5 arquivos, 1.441 linhas) + `out/` (23 arquivos, mais 12 superados em `out/historico-schema-compartilhado/`) + este relatório |

---

## §1 Objetivo e limites

O H2 responde a uma pergunta estreita: **o motor de custo e o motor de precificação, rodando sobre dados reais persistidos, produzem exatamente os números que uma reimplementação independente prevê?**

Para isso a fase:

1. cria um **schema MySQL dedicado** (`gpros_grafica_f7h2`) dentro do container de testes já existente, aplicando as 108 migrations oficiais e o provisionamento do Core;
2. semeia o cenário **E-01** (empresa, grupo com as três concessões comerciais, material, processo/operação/recurso, item de catálogo, ficha técnica ativa com etapa e vínculo de material, regra de custo, configuração de item, política de preço com versão e markup padrão) — tudo por **serviços de produção**, não por `INSERT` manual;
3. calcula a expectativa **à mão** (harness independente: SQL puro + `bcmath`, sem chamar os serviços de cálculo);
4. executa os serviços reais (`QuoteItemCostSnapshotService::snapshot` e `QuoteItemPriceSnapshotService::freeze`), relê as linhas por SQL e compara campo a campo;
5. prova que a comparação **detecta** desvio (controles negativos NC-1/NC-2).

Fora de escopo: B2 (tela), homologação F7 completa, aprovação humana (categoria B), F5/F6, qualquer ajuste de produto.

---

## §2 Isolamento do ambiente (prova)

O H2 **não** roda no schema compartilhado dos testes (`gpros_grafica_tests`). Motivo medido: **15 asserções** das suítes oficiais contam linhas **globais** (`SELECT COUNT(*)` sem filtro de empresa) para provar “nada foi escrito”; um fixture persistente de 1 empresa + 17 entidades quebra essas contagens. Em vez de afrouxar as suítes, o fixture foi movido para um schema próprio.

Isolamento em três camadas, todas verificadas:

| Camada | Prova | Evidência |
| --- | --- | --- |
| Rede | container de testes em `gpros_grafica_tests_network` (192.168.240.2); **sem** DNS para `gpros_grafica_dev_mysql`, `gpros_grafica_mysql`, `mysql`, `host.docker.internal`; porta 3306 do host **FECHADA** | `out/isolation-probe.log` |
| Schema | `DB_DATABASE=gpros_grafica_f7h2` injetado por `run-e01.sh` **depois** do `--env-file`; o harness imprime `database=` e **aborta** se o alvo não for o esperado ou se `migrations != 108` | `out/*.log` (linha `[boot]`) |
| Dados | banco de dev com o container **parado há 4 dias** (`Exited (255)`), logo nem existe caminho de rede para ele; o schema compartilhado terminou a fase **na linha de base** (0 linhas de domínio) | `out/isolation-probe.log`, `out/estado-final-bancos.log` |

`run-e01.sh` **não** tem fallback para a rede `default`: se `gpros_grafica_tests_network` não existir, ele aborta.

---

## §3 Bootstrap do schema dedicado — achado **A-1**

### §3.1 Receita que funciona (medida)

Aplicar as migrations de uma base **vazia** com o código atual **falha**, e isso é um achado, não um acidente desta fase:

```
php artisan migrate             → EXIT=1 (96 migrations aplicadas, aborta em 2026_11_04_120000)
php artisan gpros:provision-core → EXIT=0
php artisan migrate             → EXIT=0 (conclui as 108)
```

**Causa:** `2026_11_04_120000_provision_commercial_cost_scopes_navigation.php` (M-A do F3) implementa de propósito a **classe C (P3)**: se o catálogo de módulos **não está vazio** mas não contém `commercial`, ela **lança** `RuntimeException` com instrução de provisionar o catálogo comercial antes. Numa base recém-migrada, `modules` já tem 7 linhas (árvore `productive`), criadas por migrations anteriores, e `commercial` só nasce no `CoreModuleSeeder` (provisionamento). Ou seja: **`migrate` do zero não completa sem um `provision-core` no meio** — qualquer ambiente novo (CI limpo, novo cliente, disaster recovery) cai nisso.

Registro: `out/f7-bootstrap.log` (falha), `out/f7-bootstrap-2.log` (receita completa), `out/f7-schema-state.log` (108 migrations, 25 módulos, `productive,dashboard,commercial,adm,users,settings,cpanel,manage-companies,global-settings`).

### §3.2 Schema compartilhado devolvido à linha de base

A primeira tentativa do H2 rodou contra `gpros_grafica_tests` e deixou o fixture lá. Para devolver o ambiente oficial ao estado canônico **sem** inventar `DELETE`s frágeis, o schema foi **recriado pela receita oficial** (`run-suites.sh migrate` → `provision` → `migrate`), que é a mesma receita do §3.1:

| Passo | Resultado | Evidência |
| --- | --- | --- |
| `db:wipe --force` | tabelas derrubadas | `out/shared-rebuild.log` |
| `run-suites.sh migrate` | `EXIT=1` (esperado: M-A do F3) | idem |
| `run-suites.sh provision` | `EXIT=0` | idem |
| `run-suites.sh migrate` | `EXIT=0` | idem |
| Estado final | 108 migrations, 1 empresa, 1 usuário, 25 módulos, **0** linhas de domínio | `out/shared-schema-depois.log` |

Os artefatos da tentativa no schema compartilhado foram **arquivados como superados** em `out/historico-schema-compartilhado/` e **não** são usados como evidência do H2.

---

## §4 Cenário E-01 (dados semeados no schema dedicado)

`e01.php` (497 linhas) cria o fixture **por serviços de produção** (`CompanyService`, `MaterialService`, `ProductiveProcessService`, `CatalogItemService`, `TechnicalSheetService`, `ItemCostRuleService`, `ItemConfigurationService`, `PricingPolicyService`…), registra o **estado persistido** relendo por SQL e grava `out/e01-manifest.json`.

| Entidade | ID | Observação |
| --- | --- | --- |
| Empresa / grupo / usuário / plano | 2 / 2 / 2 / 3 | grupo com `commercial.configurations` (23), `commercial.cost_rules` (24), `commercial.pricing_policies` (25) |
| Categoria + material | 1 / 1 | `reference_cost = 10.0000`, unidade `unit` |
| Processo / operação / recurso | 1 / 1 / 1 | recurso: R$ 90,00/h, custo fixo de preparo 12,5000, multiplicidade 1 |
| Categoria + item de catálogo | 1 / 1 | item em `thousand`, fator comercial 1000, lote base 1000 `unit` |
| Ficha + versão | 1 / 1 | versão **ativa** |
| Etapa + vínculo de material | 1 / 1 | preparo 20 min, execução 0,5 min/un, `setup_cost = 30,0000`, modalidade `stage`; consumo 0,2500/un com 10% de perda |
| Regra de custo | 1 | `value_quantity = 0,3000`, `consumption_source = fixed` |
| Configuração de item | 1 | sobre a versão da ficha |
| Política + versão | 1 / 1 | markup padrão 12,5000%, markup do item **20,0000%** (linha do item vence o padrão, §4.12.2) |

Persistido conferido em `e01-manifest.json → persisted`: `version_status = active`, `stage_setup_cost_mode = stage`, `stage_setup_cost = 30.0000`, `material_link_quantity = 0.2500`, `material_link_waste_percent = 10.00`, `policy_hash = b24277ee3cd1…`, `policy_default_markup_percent = 12.5000`.

---


## §5 H2 — a conta independente

`h2.php` (408 linhas) **não chama** `TechnicalSheetCostService`, `CompositionHasher` nem `PricingMechanism`: ele relê as linhas por SQL, refaz a aritmética em `bcmath` com canonicalização própria e só então invoca os serviços reais, comparando 13 campos.

### §5.1 Expectativa de custo (§4.6, C1–C6)

Entradas: `Q = 2000`, lote base `1000` → **L = ⌈2000/1000⌉ = 2 lotes**.

| Grandeza | Conta | Esperado | Obtido |
| --- | --- | --- | --- |
| Consumo/unidade | regra `fixed` 0,3000 (vence o vínculo 0,2500) + perda 10% = 0,3300 | — | — |
| Materiais | 2000 un × 0,3300 un/un × R$ 10,0000 | **6.600,0000** | 6.600,0000 ✔ |
| Tempo de execução | 2000 × 0,5 min = 1.000 min | — | — |
| Tempo de preparo | 20 min × 2 lotes = 40 min | — | — |
| Tempo total | 1.040 min = 17,333333 h × R$ 90,00/h | **1.560,0000** | 1.560,0000 ✔ |
| Preparo (modalidade `stage`) | R$ 30,0000 × 2 lotes | **60,0000** | 60,0000 ✔ |
| Terceirizado | sem etapa terceirizada | **0,0000** | 0,0000 ✔ |
| **Total** | 6.600 + 1.560 + 60 | **8.220,0000** | 8.220,0000 ✔ |
| **Custo unitário** | 8.220 ÷ 2.000 | **4,110000** | 4,110000 ✔ |

`setup_batches = 2`, `quantity = 2000.0000`, `base_quantity = 1000.0000`, `commercial_unit_factor = 1000.000000` — todos conferidos.

### §5.2 Expectativa de preço (§4.12.2)

| Grandeza | Conta | Esperado | Obtido |
| --- | --- | --- | --- |
| Markup | linha do item 20,0000% (`item_override`; padrão da versão é 12,5%) | 20,0000 / `item_override` | ✔ |
| Fator | 1 + 20/100 | 1,200000 | — |
| Total | 8.220,0000 × 1,200000 (HALF_UP, 2) | **9.864,00** | 9.864,00 ✔ |
| Preço unitário | 9.864,00 ÷ 2.000 (HALF_UP, 6) | **4,932000** | 4,932000 ✔ |
| Quantidade comercial | 2.000 ÷ 1.000 = 2 milheiros | — | — |
| Preço por milheiro | 9.864,00 ÷ 2 (HALF_UP, 6) | **4.932,000000** | 4.932,000000 ✔ |

O total parte do custo **esperado**, nunca do obtido: assim a cadeia inteira (entradas → custo → preço → hashes) é independente do produto e um desvio no custo aparece **também** no preço — é o que o NC-2 comprova.

### §5.3 Hashes

| Hash | Origem do esperado | Valor |
| --- | --- | --- |
| `policy_hash` | JSON canônico remontado do cabeçalho + linhas de markup lidas por SQL | `b24277ee3cd16bf50f133271fdc88f0a790afd8f653539d8a190eada7368d277` ✔ |
| `price_hash` | JSON canônico dos 15 campos de `PriceResult::hashPayload()` — payload **reimplementado** (inclui `cost_snapshot_id`, por isso muda entre execuções) | `af78779d69d5a3ea9cf31f9b212bd62afbfac1ab0c168c5594f003a9e7d5dff0` ✔ |
| `cost_hash` / `composition_hash` | **capturados**, não reproduzidos (ver **H2-P01**) | `cb2f43e6adcd…` / `68da35d03ff8…` |

O `policy_hash` estável entre execuções e o `price_hash` variável (mas sempre igual ao esperado) são coerentes: só o segundo carrega o `cost_snapshot_id`.

---

## §6 Resultado do H2

`out/h2-report.json` — `run_id 20261113T182420`, `created_at 2026-11-13T18:29:44+00:00`:

```
verdict = APROVADO
cost_comparisons  6/6 match  (materials, time, setup, outsourced, total, unit_cost)
price_comparisons 7/7 match  (markup_percent, markup_source, total_price,
                              unit_price, commercial_unit_price, policy_hash, price_hash)
failures = []
snapshots: quote_item_cost_snapshots.id = 5, quote_item_price_snapshots.id = 5
```

Log completo: `out/h2-final-run.log`. Exit code `0`.

---


## §7 Controles negativos (prova de não tautologia)

Os dois controles mutam **código de produto**, executam o H2 e restauram o arquivo — com `sha256` conferido antes/depois e `git diff` vazio.

### §7.1 NC-1 — escala do markup (`PricingMechanism`)

`bcdiv($markupPercent, '100')` → `'1000'` (markup dividido por mil).

| Resultado | Valor |
| --- | --- |
| Veredito | **REPROVADO** (exit 3) |
| Custo | **APROVADO** — 6/6 (o custo não depende do markup) |
| Preço | total `8384.40` (esperado `9864.00`), unitário `4.192200`, milheiro `4192.200000`, `price_hash` divergente |
| Falhas | 4 (`preco.total_price`, `preco.unit_price`, `preco.commercial_unit_price`, `preco.price_hash`) |

Evidência: `out/h2-nc1-run.log`. Restauração: `21fa482c…bb288c`, `git diff` vazio.

### §7.2 NC-2 — escala da perda (`TechnicalSheetCostService`)

`BcMath::div($wastePercent, '100')` → `'1000'` (perda de 10% vira 1%).

| Resultado | Valor |
| --- | --- |
| Veredito | **REPROVADO** (exit 3) |
| Custo | materiais `6060.0000` (esperado `6600.0000`), total `7680.0000`, unitário `3.840000` |
| Preço | **cascata** — total `9216.00`, unitário `4.608000`, milheiro `4608.000000`, `price_hash` divergente |
| Falhas | 7 (3 de custo + 4 de preço) |

Evidência: `out/h2-nc2-run.log`. Restauração: `34af3281…fb455`.

Isto é o que o §5.2 queria provar: o desvio injetado no **custo** atravessa a fronteira e aparece no **preço** — a expectativa de preço não foi copiada do resultado.

---

## §8 Limpeza e estado final

`cleanup-snapshots.php` (157 linhas) apaga **apenas** os snapshots da empresa do fixture, dentro de transação, e confere que o fixture continua intacto:

```
before price 4 / cost 4  →  deleted 4 / 4  →  after 0 / 0
fixture_preserved: configurações 1, regras 1, versões de política 1, versões de ficha 1
```

Evidência: `out/h2-cleanup.log`, `out/cleanup-report.json`. Depois da limpeza o H2 foi reexecutado uma vez para deixar banco e relatório coerentes (`snapshot_id = 5` no JSON **é** a linha existente).

### §8.1 Estado final dos bancos (`out/estado-final-bancos.log`)

| Schema | Snapshots custo/preço | Fixture | Migrations | Empresas |
| --- | --- | --- | --- | --- |
| `gpros_grafica_f7h2` (dedicado) | 1 / 1 | 1 config, 1 regra, 1 versão de política, 1 versão de ficha | 108 | 1 |
| `gpros_grafica_tests` (oficial) | **0 / 0** | **0** | 108 | 1 |
| dev | — | — | — | **não acessado** |

---

## §9 Testes

| Execução | Resultado | Evidência |
| --- | --- | --- |
| Suítes oficiais `run-suites.sh suites` (schema compartilhado, na linha de base) | `unit 36 / 474` · `feature 434 / 7.814` · `full 470 / 8.288`, `steps_failed=0 suite_exit=0`, todos `EXIT=0` | `out/h2-suites.log` |
| Filtro focado (`TechnicalSheetCostCalculationTest` + `ItemCostSnapshotTest` + `PricingEngineTest` + `CompanyIsolationHarnessTest`) | `OK (37 tests, 591 assertions)` | `out/h2-focus-tests-rerun.log` |
| Mesma execução anterior | `37 / 590`, **1 falha** em `ItemCostSnapshotTest::test_t_sn_01…` — comparação de timestamp na virada de segundo (`18:29:34` × `18:29:35`) | `out/h2-focus-tests.log` — ver **H2-P03** |

Nenhuma suíte foi executada contra `gpros_grafica_f7h2` (o fixture global quebraria as 15 contagens — §2).

---


## §10 Arquivos da fase

Criados (todos em `docs/reports/evidence/GRAF-COM-B1-F7-H2/`):

| Arquivo | Linhas | Papel |
| --- | --- | --- |
| `harness/bootstrap.php` | 306 | boot Laravel, 3 guardas (schema dedicado, `APP_ENV=testing`, 108 migrations), helpers (`f7h2_pdo/rows/counts/round`, canonical+sha256, saída JSON, log) |
| `harness/e01.php` | 497 | semeia o cenário E-01 por serviços de produção + manifesto |
| `harness/h2.php` | 408 | expectativa independente de custo/preço/hashes + execução real + comparação + veredito |
| `harness/cleanup-snapshots.php` | 157 | remoção transacional e escopada dos snapshots, com conferência do fixture |
| `harness/run-e01.sh` | 73 | executor: `artisan` **ou** `<script.php>`, injeta `DB_DATABASE`, monta `harness/` e `out/`, sem fallback de rede |
| `out/` | 23 arquivos | logs, JSONs e provas de isolamento (mais 12 superados em `out/historico-schema-compartilhado/`) |

Nenhum arquivo de `backend/`, `frontend/`, `composer.json`/`package.json`, migration ou configuração foi alterado. `git status --porcelain backend` → **37 entradas, todas herdadas** de entregas anteriores da F7 (nenhuma desta fase); `PricingMechanism.php` e `TechnicalSheetCostService.php` **não** aparecem em `git diff`.

---

## §11 Pendências

| ID | Pendência | Impacto |
| --- | --- | --- |
| **H2-P01** | `cost_hash` e `composition_hash` foram **capturados**, não reproduzidos: refazê-los exigiria reescrever `CompositionHasher` (canonicalização da composição inteira). A prova de custo cobre totais e unitário, não a cadeia de hash de custo. | Médio — fecha com reimplementação dedicada ou teste de determinismo |
| **H2-P02 (A-1)** | `php artisan migrate` numa base vazia **aborta** na M-A do F3 (classe C) e só completa com `gpros:provision-core` no meio. Qualquer ambiente novo depende da receita `migrate → provision → migrate`. | **Alto** — decisão de contrato/provisionamento, não desta fase |
| **H2-P03** | `ItemCostSnapshotTest::test_t_sn_01…` compara timestamp na virada de segundo e falha de forma intermitente (`datetime` esperado × gravado). | Baixo — flake de teste, não de produto |
| **H2-P04** | E-01 é fixture **sintética** (1 material, 1 etapa, 1 regra). Não cobre múltiplas etapas, terceirização, `stage_plus_resource`, perda por etapa nem precedência de regras. | Médio — próxima rodada do H2 |
| **H2-P05** | Sem homologação F7 completa (B2/tela) e sem CDP: o H2 é prova de **motor**, não de superfície. | Esperado nesta fase |
| **H2-P06** | `working tree` com 37 entradas em `backend/` (herdadas). O commit desta fase deve incluir só `docs/reports/evidence/GRAF-COM-B1-F7-H2/` + este relatório. | Operacional |
| **H2-P07** | `out/historico-schema-compartilhado/` (12 arquivos) é artefato **superado**: mantido só como rastro da primeira tentativa. | Documental |

---

## §12 Restrições respeitadas

- Banco de **desenvolvimento**: não consultado, não alcançável (§2).
- Schema **oficial de testes**: devolvido à linha de base e comprovado (§3.2, §8.1).
- **Sem** commit, push, deploy, build ou alteração de dependência.
- **Sem** migration nova: as 108 existentes foram apenas aplicadas.
- **Sem** código de produto alterado: as duas edições temporárias dos controles negativos foram restauradas com `sha256` idêntico.
- **Sem** `frontend/`.
- Homologação F7 completa **não** iniciada.

---

## §13 Declarações finais

1. O H2 foi executado contra código de produção num schema **dedicado**, com o banco de dev fisicamente inalcançável.
2. A conta é **independente**: 13 campos comparados contra reimplementação em SQL + `bcmath`, com hashes de política e de preço remontados do zero.
3. A conta **detecta** desvio: NC-1 (markup) reprova 4 campos de preço; NC-2 (perda) reprova 3 de custo e **propaga** para os 4 de preço.
4. Todos os artefatos estão em `docs/reports/evidence/GRAF-COM-B1-F7-H2/`; os números citados neste relatório saem de `out/h2-report.json`.
5. **Pare** aqui: B2, aprovação humana, F5/F6 e a homologação F7 completa dependem de decisão do Gerente — em especial **H2-P02 (A-1)**, que afeta qualquer provisionamento novo.

