# TAREFA 12 — Pacote 1C: prova do custo por área (m²)

| | |
| --- | --- |
| **Data** | 02/12/2026 |
| **Base** | `1cf31c4` (`feat/comercial-regra-area`, *working tree* limpo, `== origin`) |
| **Escopo** | fechar o item **1C** e provar o custo por **área (m²)**, somente leitura em DEV |
| **Ambiente** | DEV (`gpros_grafica_dev_backend`, `company_id = 2`), MySQL do contêiner |
| **Escrita em banco** | **0** `INSERT`/`UPDATE`/`DELETE` — derivação em memória pelas portas públicas do motor |
| **Código de produto** | **0** arquivo alterado (backend e `frontend/`), **0** migration, **0** dependência |
| **Motor** | `TechnicalSheetCostService`, projector, resolver e `ItemCostEffectApplier` **intactos** |

## 1. Veredito

**1C fechado com 2 erratas e 1 lacuna de rótulo.**

1. **O custo por área funciona e é derivado sem escrita.** A regra `set_material_consumption` + `consumption_source = area` grava `value_quantity × area_m2` em 4 casas e o motor propaga isso para o material, mantendo tempo e preparação pelos lotes (§5.4).
2. **Duas erratas na Tarefa 11** — de **aritmética do relatório**, não de código (§5.6): `unit_cost` de `Q = 8,4` (`309,073107` → **`309,073149`**) e a tabela de `Q = 1,08` m² de §5.4, que aplicou a quantidade da peça de `1,08` m² mas resolveu a aritmética de `Q = 1` (`308,6850` / `308,684967`, **1** lote). Medida em `Q = 1,08` de verdade, a mesma regra devolve **`2` lotes** e `414,4318` / `383,733115` (§5.6) — que é exatamente a armadilha 2 de §5.7 da própria Tarefa 11.
3. **`BQ = 1 m²` em item cotado por área duplica a preparação na fronteira**: 1,08 m² compram **2** preparações (`2 × 40,00`) e o unitário sobe de `302,780292` para `377,828440` **antes** de qualquer regra (§5.2). Com `BQ = 100 m²` o mesmo 1,08 m² cai para `296,254366` (§5.3).
4. **`set_run_time` não lê medida**: `90 min` vale igual para 0,20 m² e 1,50 m². Variar tempo por tamanho exige **faixas** com condição `measure_between` (§5.5).
5. **Lacuna de apresentação (T12-A1):** o formulário já envia e **exige** `value_quantity` na origem `area` e já mostra `422` por campo, mas o rótulo continua “Quantidade consumida” — não diz “por m²” (§4). **Nada foi alterado** (tarefa somente leitura).

## 2. Estado do repositório

| Branch | HEAD | Remoto |
| --- | --- | --- |
| `feat/comercial-medida-linha` | `b28e0141` | publicado (`origin`) |
| `feat/comercial-fluxo-orcamento` | `05b2448` | publicado (`origin`) |
| `feat/comercial-regra-area` | `1cf31c4` | publicado (`origin`) e é o HEAD local |

As três branches estão no remoto — a leitura vazia de `git ls-remote` da rodada anterior era falha de sessão, não ausência de publicação.

## 3. AT-15 — comentário do catálogo

**Corrigido, não pendente.** O comentário dos atalhos em `frontend/app/(main)/catalogo/page.tsx:424-432` já descreve o estado real: `commercial.quotes` nasce com `route = NULL` em `2026_11_25_120100_*` e **ganha item de menu** em `2026_11_25_120200_*`, que publica `/orcamentos` — o atalho **não** é a única entrada. A correção entrou em `b750857` (`feat(comercial): listagem consolidada de configuracoes comerciais (CB1-E03)`), commitada e publicada. Nenhuma ação devida.

## 4. Formulário da regra — o que a tela já garante

Os arquivos estão hoje em `frontend/app/(main)/configuracoes-comerciais/` (o componente tem **1.522** linhas; a versão anterior deste relatório citava `catalogo/`, caminho que não existe mais).

| Garantia | Onde | Situação |
| --- | --- | --- |
| Envia `value_quantity` em `set_material_consumption` | `ItemCostRulesSection.tsx:1384-1403` (bloco do campo); `lib/itemCostRule.ts:825` | **OK** — o campo independe da origem |
| Exige o número também quando a origem é `area` | `lib/itemCostRule.ts:727-736` (`consumed` nulo → “Informe a quantidade consumida.”; `<= 0` → “deve ser maior que zero.”) | **OK** |
| Erro por campo | `ItemCostRulesSection.tsx:927-937` (`.form-error` por `errors[key]`) e `:550-551` (o `422` do servidor entra em `info.fieldErrors`) | **OK** |
| Explica a semântica | `:1379-1382` (“Fixo vale por unidade; área multiplica pela área da configuração.”) e `lib/itemCostRule.ts:944-946` (“Consumo de …: N (por m²)”) | **OK** |
| Rótulo diz “por m²” | `:1387` — rótulo fixo **“Quantidade consumida”** e *hint* só de formato (`COST_RULE_DECIMAL_HINTS.value_quantity`, `:1398`) | **lacuna (T12-A1)** |

**Decisão desta tarefa:** não alterar o produto. A lacuna é **de rótulo** (a função está correta e travada pela validação e pelo erro por campo), e a tarefa é de prova e fechamento. Fica registrada como `T12-P01` com o ajuste sugerido: rótulo “Consumo por m²” e *hint* “unidade de consumo por m² da peça” quando `consumption_source = 'area'`, preservando o texto atual em `fixed`.

## 5. Parte B — derivação de custo (somente leitura)

### 5.1 Como foi medido

Script efêmero (`/private/tmp/t12verify.php`, copiado para `/tmp` do contêiner, `php artisan tinker` com `HOME=/tmp`) usando **só as portas públicas** do motor, na mesma sequência da Tarefa 11:

| Passo | Chamada | Papel |
| --- | --- | --- |
| 1 | `TechnicalSheetCostCompositionProjector::project($version)` | projeta a versão **real** (uma rodada de carga) |
| 2 | `TechnicalSheetCostInsumoResolver::fromRelations($version)` | insumos das relações já carregadas |
| 3 | `TechnicalSheetCostService::calculateFromComposition(...)` | aritmética do motor (bcmath), sem portão de versão e sem escrita |
| 4 (regra de área) | `ItemCostEffectApplier::apply($composition, [$rule], ['width_m'=>…,'height_m'=>…])` | efeito **real** do aplicador, com `ItemCostEffectRule` **não persistida** |
| 5 (BQ) | `new TechnicalSheetCostComposition(..., baseQuantity: '100.0000', ...)` | troca **apenas** o lote base, em memória |

Nenhuma regra foi criada (a base segue com **1** regra, `TESTE-CUSTO-01` / `set_setup_time` na etapa 28, herdada de rodada anterior; `consumption_source = 'area'` = **0**) e nenhuma versão foi criada (`technical_sheet_versions` = **13**). O script foi removido do contêiner e do host ao final.

> **Nota de medição.** Todas as tabelas de §5.2–§5.6 e as conferências de §5.6 foram **reconferidas nesta rodada** por execução *read-only* às `17:58` (`/private/tmp/t12verify.php` → `docker exec -e HOME=/tmp … tinker --execute`; JSON de **28.723** bytes, `sha256 4878a156…277e7`, `exit=0`) e batem valor por valor. A primeira versão deste relatório trazia a divisão entre **material** e **tempo** trocada e três linhas de `Q` com a aritmética de `Q = 1` — `T12-P06`; a causa é operacional: `php artisan tinker` no contêiner falha em silêncio (`Writing to directory /var/www/.config/psysh is not allowed`) e devolve saída **vazia** quando roda sem `HOME` gravável. Saída vazia foi tratada como **não coletada**, nunca como evidência.

Ficha/versão medidas: **item 4** ficha **31** / v**36** (BQ `1,0000` m², etapa 29: `2,5` min/un, `15` min de preparação, `40,00` modo `stage`; material `1,0500` m² de `187,4500`, perda 5%); **item 5** ficha **32** / v**37** (BQ `1,0000` un, etapa 30: `45` min/un, `30` min, `60,00` modo `stage`; material `12,0000` un de `12,7500`, perda 2%).

### 5.2 Item 4 (`HML04B-ACM`, ficha 31 v36) — `BQ = 1 m²`

| `Q` (m²) | Lotes | Material | Tempo | Preparação | Total | `unit_cost` |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 206,6636 | 56,1167 | 40,0000 | 302,7803 | **302,780292** |
| 1,08 | **2** | 223,1967 | 104,8580 | **80,0000** | 408,0547 | **377,828440** |
| 2 | 2 | 413,3273 | 112,2333 | 80,0000 | 605,5606 | 302,780292 |
| 8,4 | 9 | 1735,9745 | 500,2400 | 360,0000 | 2596,2145 | 309,073149 |
| 20 | 20 | 4133,2725 | 1122,3333 | 800,0000 | 6055,6058 | 302,780292 |

O `unit_cost` só volta a `302,780292` quando `Q` é **múltiplo exato** do lote. `1,08` m² paga duas preparações de `1 m²` — capacidade ociosa virando **custo**. (Tempo = `run × Q + setup × lotes`; em `Q = 1,08` são `2,7 + 30 = 32,7` min, contra `17,5` min em `Q = 1`.)

### 5.3 Item 4 — `BQ = 100 m²` (em memória, nada gravado)

| `Q` (m²) | Lotes | Total | `unit_cost` |
| --- | --- | --- | --- |
| 1 | 1 | 302,7803 | 302,780292 |
| 1,08 | 1 | 319,9547 | **296,254366** |
| 2 | 1 | 517,4606 | **258,730292** |
| 8,4 | 1 | 1891,4145 | **225,168387** |
| 20 | 1 | 4381,7058 | **219,085292** |
| 100 | 1 | 21556,1292 | 215,561292 |
| 100,01 | 2 | 21646,3760 | 216,442115 |

Com `BQ = 100`, os `40,00` de preparação deixam de ser cobrados **a cada 1 m²** e passam a ser cobrados **uma única vez por pedido de até 100 m²** (`100,01 m²` já abre o 2º lote e cobra outros `40,00`) — o custo unitário passa a **cair** com o tamanho (`302,780292 → 215,561292` até o lote cheio) e só sobe quando entra o 2º lote (`100,01 m²` ⇒ `216,442115`). A queda é **diluição do valor fixo**: quem compra `1 m²` e quem compra `100 m²` pagam os **mesmos** `40,00` de preparação — não existe uma tarifa de `0,40/m²` sendo aplicada. É a prova de que **`base_quantity` é a variável de controle do custo por área**, não a regra de consumo.

### 5.4 Item 5 (ficha 32 v37) com a regra de área — `12 un/m²`

Peça de referência: configuração **18** do item 5, na v37 (`0,85 × 0,45 = 0,3825 m²`). Regra derivada **em memória**: `set_material_consumption`, `consumption_source = 'area'`, `value_quantity = 12`, alvo o vínculo **37** (material 4, declarado `12,0000 un`, perda 2%).

| Peça (m²) | Declarado após a regra | Consumido com perda (2%) | Custo do material | `Q = 1` total / unit | `Q = 3` total | `Q = 3` unit |
| --- | --- | --- | --- | --- | --- | --- |
| 0,20 | 2,4000 | 2,448000 | 31,2120 | 331,7120 / 331,712000 | 995,1360 | 331,712000 |
| 1,60 | 19,2000 | 19,584000 | 249,6960 | 550,1960 / 550,196000 | 1650,5880 | 550,196000 |
| 1,50 | 18,0000 | 18,360000 | 234,0900 | 534,5900 / 534,590000 | 1603,7700 | 534,590000 |

- O consumo declarado (`12,0000 un`) é **substituído** por `2,4 / 19,2 / 18,0` — `12 × área_m2`, arredondado em **4 casas** (`ItemCostEffectApplier::setMaterialConsumption`, `:405-417`, com `CostRuleVocabulary::MEASURE_SCALE = 4`; `requireArea` falha se `width_m`/`height_m` não vierem); a perda de 2% continua sendo aplicada **depois** pelo motor (`2,448 / 19,584 / 18,36`).
- **`1,60 m²` reproduz exatamente `550,1960 / 550,196000`** da Tarefa 11 §5.6, o que valida a pipeline de derivação (e `Q = 2` da mesma peça reproduz `1100,3920 / 550,196000`).
- Tempo e preparação **não** sentem a área: `Q = 1` mantém `240,5000` de tempo (`45` min) e `60,0000` de preparação nos três tamanhos; `Q = 3` mantém `721,5000` / `180,0000`. A área move **só o material**.
- A ficha 32 tem `BQ = 1 un`, então `Q = 3` são 3 lotes e o unitário não muda com o tamanho — coerente com §5.5.

### 5.5 Item 5 — `BQ = 100 un` e independência de `set_run_time`

| Cenário (`Q = 3`) | Lotes | Tempo | Preparação | Total | `unit_cost` |
| --- | --- | --- | --- | --- | --- |
| `BQ = 1`, peça 0,20 m² | 3 | 721,5000 | 180,0000 | 995,1360 | 331,712000 |
| `BQ = 100`, peça 0,20 m² | 1 | 529,1000 | 60,0000 | 682,7360 | **227,578667** |
| `BQ = 100`, peça 1,50 m² | 1 | 529,1000 | 60,0000 | 1291,3700 | **430,456667** |
| `BQ = 100`, peça 1,60 m² | 1 | 529,1000 | 60,0000 | 1338,1880 | **446,062667** |

`set_run_time = 90` min/un com `Q = 1`, aplicado a **0,20 m²** e a **1,50 m²** (sem a regra de área, para isolar o tempo): `Tempo = 384,8000`, preparação `60,0000`, material `156,0600` e `Total = 600,8600` **idênticos** nos dois casos — o tempo não tem acesso à medida. Portanto:

- `set_run_time` **não** serve para “cobrar mais tempo em peça maior”, mesmo com `consumption_source = 'area'`;
- o caminho é **faixa** (`min_value`/`max_value` + `measure`), que o avaliador já suporta: `CostRuleConditionEvaluator::evaluate` → `measure_between` compara `context.measures[measure]` com o intervalo;
- `per_batch` é **por lote do item** (`BQ`), nunca por peça — em item de peça única (`BQ = 1 un`) `per_batch` e `per_unit` coincidem.

### 5.6 Erratas medidas na Tarefa 11

| # | Onde | Publicado | Medido | Causa |
| --- | --- | --- | --- | --- |
| **E-1** | §5.3, `Q = 8,4`, `unit_cost` | `309,073107` | **`309,073149`** | o motor divide o **total exato** (`2596,21445` ⇒ `309,0731488`); dividir o total já arredondado (`2596,2145 ÷ 8,4`) daria `309,073155` — o valor publicado não sai de nenhuma das duas contas |
| **E-2** | §5.4, “Com regra de área”, peça `0,90 × 1,20 = 1,08 m²` | `56,1167` / `40,0000` / `308,6850` / `308,684967` (**1** lote) | **`104,8580` / `80,0000` / `414,4318` / `383,733115`** (**2** lotes) | a tabela declarou a quantidade da peça de `1,08 m²` (`212,5683` de material, sim) mas resolveu tempo/preparação com `Q = 1`; em `Q = 1,08` são `ceil(1,08 ÷ 1) = 2` lotes e a área entra **duas** vezes (`1,08 × 1,08 = 1,1664` m² ⇒ `229,5738`), exatamente a armadilha 2 de §5.7 |

**Conferidos sem errata** na Tarefa 11: §5.3 (material `1735,9745`, tempo `500,2400`, preparação `360,0000`, total `2596,2145`), §5.5 (`Q = 2` ⇒ `913,1200` / `456,560000`), §5.6 (`550,1960` / `550,196000` e `1100,3920` em `Q = 2`) e §5.7 armadilha 2 (`414,4318` / `383,733115`) — todos reproduzidos pelo motor.

Consequência da **E-2**: a Tarefa 11 §5.7 concluía que corrigir o lote base “importa pouco” no item 4; a conta medida mostra o contrário. Em `Q = 1,08 m²` **sem** regra: preparação `40,0000 → 80,0000` (`+40,0000`), tempo `56,1167 → 104,8580` (`+48,7413`) e material `206,6636 → 223,1967` (`+16,5331`) — o 2º lote custa **`+88,7413`** de tempo e preparação contra **`+16,5331`** do próprio material que se queria cobrar: o total sobe `+105,2744` (`+34,77%`) e o unitário `302,780292 → 377,828440` (`+24,79%`). Com `BQ = 100 m²` o mesmo `Q = 1,08` cai para `296,254366` (§5.3). A conclusão correta continua sendo a de §5.3: em item cotado por área, **`BQ` deve ser a peça (`un`) ou um lote comercialmente grande (ex.: `100 m²`)**.

## 6. `base_quantity` (Parte A.6)

### 6.1 Aceite: validação e escala

| Camada | Onde |
| --- | --- |
| Coluna | `migrations-core/2026_10_21_100100_create_technical_sheet_versions_table.php:38` — `decimal(12,4)` ⇒ `0,0001` a `99.999.999,9999` |
| Requisição | `Requests/Concerns/ValidatesVersionPayload.php:44` — `['required','numeric','gt:0','max:99999999.9999']` |
| Mensagens | `UpdateTechnicalSheetVersionRequest.php:32-33` — “Informe a quantidade do lote base.” / “…deve ser maior que zero.” |
| Serviço | grava **como enviado**; as 4 casas vêm da coluna, **sem** arredondar a aritmética — o `ceil` de lotes acontece sobre o valor decimal exato |

`100` é aceito — **nenhuma** regra especial, tabela de referência ou unidade canônica: `base_unit` é validado contra `UnitVocabulary::codes()` (linha 45) e **não é convertido** para a unidade do material.

### 6.2 Fluxo de mutação: versão ativa **não** se edita

| Ato | Rota / código | Regra |
| --- | --- | --- |
| Editar | `PUT /api/v1/technical-sheets/{sheetId}/versions/{versionId}` (`TechnicalSheets/Routes/api.php:52-55`, `productive.technical_sheets,update`) | **só rascunho** — `TechnicalSheetService.php:682` (“Versão ativa ou inativa não pode ser alterada…”, 409) |
| Versionar | `POST /api/v1/technical-sheets/{sheetId}/versions` (`TechnicalSheets/Routes/api.php:38-40`, `update`) | item inativo bloqueia (`:494-498`); **2º rascunho** bloqueia (`:500-509`); `origin_version_id` ausente ⇒ clona a **ativa/última** (`resolveOriginVersion`, `:571-596`); copia `base_quantity`/`base_unit`/`f_c` do origin (`:524-533`) e os filhos (`cloneChildren`, `:597`; chamada em `:538`) |
| Gravar | o `PUT` é **sincronização de documento inteiro** | `syncStages` (`:1051`) **apaga** etapas ausentes do corpo (`:1188`) — enviar só `base_quantity` derruba as etapas |
| Ativar | `PATCH /api/v1/technical-sheets/{sheetId}/versions/{versionId}/status` (`TechnicalSheets/Routes/api.php:57-63`, `update`) | `changeVersionStatus` → `activate()` (`:750`): exige **aptidão** (`:776-780`), **inativa a anterior** (`:782-800`) e fixa `effective_from` |
| Custo | `GET /api/v1/technical-sheets/{sheetId}/versions/{versionId}/cost` (`TechnicalSheets/Routes/api.php:47-50`) | porta read-only (`D-5`: 409 fora da ativa) |

### 6.3 Efeitos de `BQ` sobre fator comercial, custo e hash

| Alvo | Efeito | Onde |
| --- | --- | --- |
| `commercial_unit_factor` | **independente** — `commercial_quantity = Q ÷ f_c` (o fator é a razão comercial, não o lote base) | `TechnicalSheetCostService.php:642` |
| `unit_cost` | `total ÷ Q` sobre o total **não arredondado** | `:653` |
| `composition_hash` | **muda** com `BQ` — `baseQuantity` entra no payload | `CompositionHasher.php:110` |
| `cost_hash` | muda **só se o dinheiro mudar** (quantidade + totais + insumos) | `CompositionHasher.php:83` (`hash(money(...))` é a **única** entrada) e `:67` (regra documentada) |
| Snapshots congelados | **imunes** — guardam `composition_hash`/`cost_hash`/`result` do momento | `quote_item_cost_snapshots` (17 linhas; 6 em `02/12 09:46–09:47`, máx. `229`) |

## 7. Parte C — plano (não executado)

Objetivo: provar o custo por área **em DEV com dados reais**, mudando o lote base do item 4 para `100 m²`. **Nada foi criado** — nem versão, nem configuração, nem snapshot.

| # | Passo | Chamada | Observação |
| --- | --- | --- | --- |
| 0 | Base (leitura) | `GET /api/v1/technical-sheets/31` | anotar versões, `base_quantity`, `is_active` |
| 1 | Clonar | `POST /api/v1/technical-sheets/31/versions` com `{"origin_version_id": 36}` | ficha 31 tem **1** versão ⇒ não há rascunho em aberto |
| 2 | Ler o documento | `GET /api/v1/technical-sheets/31` (aba versão) | base do corpo do passo 3 |
| 3 | Gravar | `PUT /api/v1/technical-sheets/31/versions/{nova}` com o documento **completo**, mudando **só** `base_quantity` para `100` (mantendo `base_unit = square_meter` e o `commercial_unit_factor` — hoje **`NULL`** na v36) | **R-1**: corpo parcial apaga etapas |
| 4 | Conferir custo | `GET …/{nova}/cost?quantity=1.08` | esperar `319,9547` / `296,254366` (§5.3) |
| 5 | Ativar | `PATCH …/{nova}/status {"status":"active"}` | inativa a v36; snapshots na v36 = **0** (medido) |
| 6 | Configurar o item 4 | `POST /api/v1/commercial/configurations` com `catalog_item_id = 4`, `technical_sheet_version_id = {nova}`, `width_m = 0.90`, `height_m = 1.20` | item 4 **não tem** configuração hoje (a base tem **14**: ids **1** e **6–18**) |
| 7 | Provar | `POST /api/v1/commercial/configurations/{id}/preview` (quantidades 1 / 1,08 / 2) | `preview` **não grava nada** (`CB1-E07`, mesmo contrato do `POST /commercial/quotes/preview`): `CompositionAssembler::preview` não tem escrita, e o snapshot só nasce na linha de orçamento (`POST /commercial/quotes/{id}/items`) — provado na TAREFA 14 (S5–S7: contagem de snapshots idêntica antes e depois de cada prévia) |

**Riscos abertos para o aceite da Parte C**

| ID | Risco |
| --- | --- |
| **R-1** | `PUT` é documento inteiro: corpo parcial apaga etapas/recursos/materiais (`TechnicalSheetService.php:1188`) |
| **R-2** | Ativar a nova versão **inativa** a v36; as 6 linhas de snapshot de hoje apontam para **v35/v37** e não são afetadas, mas todo `preview` futuro fixado na v36 mudaria de resultado |
| **R-3** | Regras de custo apontam **link de material** da v37 (ficha 32); a Parte C mexe **só** na ficha 31, logo os alvos existentes não são invalidados |
| **R-4** | `BQ = 100 m²` muda o preço do item 4: os `40,00` de preparação, hoje cobrados **a cada 1 m²**, passariam a ser cobrados **uma vez por pedido de até 100 m²** (o 2º lote só entra em `100,01 m²`) — **decisão comercial**, não de engenharia |
| **R-5** | Nenhum passo desta sequência escreve snapshot: `preview` não persiste (0–7 são produto/documento). O snapshot append-only nasce na **linha de orçamento** (`POST /commercial/quotes/{id}/items`), fora deste roteiro — ver TAREFA 14 |

## 8. Guardas de base

| Medição | Antes | Depois da derivação |
| --- | --- | --- |
| `technical_sheet_versions` | 13 | **13** |
| `item_cost_effect_rules` (com `consumption_source = 'area'`) | 1 (**0**) — `TESTE-CUSTO-01`, `set_setup_time`, etapa 28 | **1** (**0**) |
| `quote_item_cost_snapshots` | 17 (máx. `229`, último `02/12 09:47:51`; `v35` = 13, `v37` = 4) | **17**, máx. `229`, último `02/12 09:47:51` — reconferido às `17:58` por `SELECT`, nada novo |
| `quote_item_configurations` | 14 (ids `1`, `6–18`: 6 no item 3, 8 no item 5) | **14** |
| `git status --porcelain` | limpo em `1cf31c4` | limpo + este relatório (`??`) |

Nenhum arquivo de backend ou `frontend/` foi tocado; nenhuma migration, dependência ou build. Os scripts efêmeros (`/tmp/t12verify.php` no contêiner; `/private/tmp/t12verify.php`, `t12verify-out.json`, `t12verify-err.log` no host) foram **removidos**.

## 9. Pendências

| ID | Pendência | Bloqueia? |
| --- | --- | --- |
| **T12-P01** | Rótulo “Quantidade consumida” não diz “por m²” com origem `area` (`configuracoes-comerciais/ItemCostRulesSection.tsx:1387`) | **RESOLVIDO na TAREFA 13** — rótulo “Consumo por m²” e dica “Em unidades de consumo por m² da peça.” quando `consumption_source = 'area'`; `fixed` mantém o texto anterior |
| **T12-P02** | Corrigir **E-1** e **E-2** na Tarefa 11 (§5.3, §5.4 e a conclusão de §5.7) | **RESOLVIDO na TAREFA 13** — notas de errata em §1/§5.3/§5.4 e §10 da Tarefa 11, com a tabela de §5.4 refeita em `Q = 1,0800` |
| **T12-P03** | Política de `base_quantity` por tipo de item (peça `un` × lote de área) — `R-4` | sim, para a Parte C |
| **T12-P04** | Aceite da regra de área **com dado persistido** segue dependendo de autorização de `POST` em DEV (`T11-P04`) | sim, para fechar 1D |
| **T12-P05** | Sem teste automatizado de tela para o texto do rótulo (não há runner de frontend) | não |
| **T12-P06** | Primeira versão deste relatório trazia a divisão **material × tempo** trocada e três linhas de `Q` com a aritmética de `Q = 1` — `tinker` no contêiner falhava com `HOME` não gravável e devolvia saída vazia | não — **corrigido nesta revisão** (§5.1, nota de medição) |

## 10. Ferramentas

`codegraph_explore` (`ItemCostEffectApplier`, `setMaterialConsumption`, `setRunTime`, `QuoteItemMeasureResolver`, `measure`, `TechnicalSheetCostInsumoResolver.resolve`; na revisão final: `ItemCostEffectApplier`/`setMaterialConsumption`/`TechnicalSheetCostService::calculateFromComposition`/`baseQuantity` — índice atualizado, 54 símbolos em 3 arquivos); leitura direta só para complementar (`CompositionStage`, `CompositionMaterialLink`, `CompositionResourceLink`, `CompositionHasher`, `TechnicalSheetService`, `ItemCostRulesSection`, `itemCostRule.ts`) e `grep -n`/`sed -n` para conferir **cada** citação `file:line` deste relatório.

Derivação: script PHP efêmero executado por `docker exec` em `gpros_grafica_dev_backend` com `php artisan tinker --execute`, **sem escrita** (só `TechnicalSheetCostService::calculateFromComposition` e `ItemCostEffectApplier::apply` sobre uma `ItemCostEffectRule` **não persistida**, mais leitura das versões), `php -l` no script e `jq` sobre a saída (**28.723** bytes, `sha256 4878a156…277e7`, `exit=0`). Contagens de §8 por `mysql -N -B` (somente `SELECT`) e `git status --porcelain`.

**Contingência registrada:** sem `-e HOME=/tmp` o `tinker` responde **vazio** neste contêiner (`Writing to directory /var/www/.config/psysh is not allowed`). Toda saída vazia foi tratada como *não coletada* e refeita; nenhum número deste relatório veio de saída vazia.

**Sem commit, sem push, sem deploy, sem migration, sem `frontend/`.** Branch `feat/comercial-regra-area` em `1cf31c4`, com este relatório como única adição.

> **Publicação (TAREFA 13).** Este relatório foi versionado no commit `docs(tarefa-12): relatorio do custo por area (pacote 1C)`, da mesma branch, sem alteração de conteúdo além das duas pendências marcadas como resolvidas em §9.

