# GRAF-COM-B1-F6-A — relatório de entrega

**Fase:** **F6-A** da SPEC `GRAF-COM-B1-ARQ-02` (revisão **R5**) — **motor de
precificação** (unidade de cálculo) + **`QuoteItemPriceSnapshotService`**
(congelamento do preço), sem superfície HTTP.
**Data:** 11 de novembro de 2026.
**Escopo tocado:** `backend/app/Modules/Commercial/**`,
`backend/database/migrations-core/**`, `backend/tests/**`.
**Fora do escopo (respeitado):** `frontend/`, controllers, requests, rotas,
seeders, permissões, dependências, L3 (`app/Modules/TechnicalSheets/**` **sem
alteração de lógica** — só dois docblocks), F6-B (`CB1-E12`…`CB1-E16`), B2/B3.
**Veredito:** **CONCLUÍDO (F6-A)** — 19 arquivos novos + 2 docblocks corrigidos,
**14 testes novos / 190 asserções**, **4 controles negativos** (1 mutante
equivalente declarado), suíte oficial verde; **sem** commit, push, deploy ou
build.

| Item | Situação |
| --- | --- |
| Autorização específica da fase | **dada** pelo Gerente (encargo de execução da F6-A) |
| Migrations criadas | **4**, todas aditivas em `migrations-core` (`down()` vazio) |
| Migrations executadas por esta fase | **nenhuma** — aplicação é ato de deploy |
| Arquivos de produto criados | **16** (4 migrations + 4 models + 2 services + 6 em `Support/Pricing/`) |
| Arquivos de produto alterados | **2**, ambos **docblock** (`QuoteItemCostSnapshotService`, `CompositionHasher`) |
| Arquivos de teste criados | **3** (`PricingEngineTest`, `QuoteItemPriceSnapshotTest`, `BuildsPricingFixtures`) |
| Suíte oficial | `unit 36/473 · feature 417/7.542 · full 453/8.015`, `steps_failed=0` |
| Controles negativos | **4** (NC-1 ✗, NC-2 ✗, NC-3 = mutante equivalente, NC-3b ✗) |
| Rotas de preço | **nenhuma** (provado por `T-PZ-04` e `T-PZ-09`) |
| Escopo de permissão `commercial.pricing_policies` | **não provisionado** (provado por `T-PZ-09`) |

---

## 1. Objeto da fase

A F6-A entrega, em **uma camada de unidade**, o que o contrato chama de
precificação (§4.12, §6.3.2, §9.7):

1. **`PricingService`** — dado o snapshot de **custo** já congelado (F5) e a
   **versão da política escolhida pelo chamador**, devolve um `PriceResult`
   imutável com `total_price`, `unit_price`, `commercial_unit_price`,
   `markup_percent`, `markup_source`, `policy_hash` e `price_hash`.
2. **`PricingPolicy*`** — a regra versionada: política → versões (append-only,
   `policy_hash`) → overrides por `catalog_item_id`.
3. **`QuoteItemPriceSnapshotService`** — grava o preço **exatamente** como o
   motor devolveu, append-only, com correção encadeada por `supersedes_id`.

**O que a fase explicitamente não faz** (§10 da SPEC e encargo):

- **não** abre endpoint (`CB1-E12`…`CB1-E16` são F6-B), logo não há controller,
  request, rota, presenter, permissão nem `data` de envelope;
- **não** escolhe política: `$policyVersionId` nulo é ausência **declarada**
  pelo chamador e vira `422 pricing.policy_missing` (§4.12.1) — o motor não
  arbitra preço;
- **não** calcula custo nem relê a ficha: consome o snapshot de custo de F5;
- **não** reescreve o passado: corrigir preço é **novo** snapshot.


---

## 2. Inventário do que foi entregue

### 2.1 Schema (`migrations-core`, aditivas, `down()` vazio)

| Migration | Tabela | Papel |
| --- | --- | --- |
| `2026_11_11_120000_create_pricing_policies_table.php` | `pricing_policies` | cabeçalho estável da regra (`company_id` + nome), sem percentual |
| `2026_11_11_120100_create_pricing_policy_versions_table.php` | `pricing_policy_versions` | **versão append-only** da regra: `default_markup_percent` (`decimal(9,4)`, **nulo = ausente**) e `policy_hash char(64)` |
| `2026_11_11_120200_create_pricing_policy_item_markups_table.php` | `pricing_policy_item_markups` | override por `catalog_item_id` dentro da versão (**nunca** global) |
| `2026_11_11_120300_create_quote_item_price_snapshots_table.php` | `quote_item_price_snapshots` | preço congelado: ponteiro para o snapshot de custo, regra aplicada, `policy_hash`, `price_hash`, `supersedes_id` |

Nenhuma coluna existente foi alterada, nenhum `UPDATE` de dado e nenhum
backfill. **[LIMITAÇÃO]** as migrations **não foram executadas** nesta fase — a
suíte oficial roda sobre o banco de testes já migrado pelo caminho de deploy;
aplicar em `dev`/homologação é ato de deploy (`F6A-P02`).

### 2.2 Unidade de cálculo (`app/Modules/Commercial`)

| Arquivo | Linhas | Papel |
| --- | --- | --- |
| `Services/PricingService.php` | 393 | motor: `quote(snapshot, policyVersion)` (2 entradas, **sem** quantidade) e `quoteForCompany(companyId, costSnapshotId, policyVersionId)` (porta com isolamento) |
| `Support/Pricing/PricingMechanism.php` | 193 | **toda** a régua numérica em constantes: `ROUNDING_MODE='half_up'`, `ROUNDING_SCALE=2`, `WORK_SCALE=6`, `UNIT_PRICE_SCALE=6`, `MARKUP_SCALE=4`, `CURRENCY='BRL'`, `HASH_VERSION=1`, `SOURCE_POLICY_DEFAULT`/`SOURCE_ITEM_OVERRIDE` |
| `Support/Pricing/PriceResult.php` | 119 | resultado **imutável** (`readonly`) + `HASH_PAYLOAD_KEYS` (**15** chaves) + `hashPayload()` + `toArray()` |
| `Support/Pricing/PricingHasher.php` | 115 | `policy_hash` e `price_hash` por `sha256` do JSON canônico — **reusa** `CompositionHasher::canonicalJson()` |
| `Support/Pricing/PricingCodes.php` | 138 | os **6** códigos de §11.5 com `STATUSES` e `MESSAGES` fixos |
| `Support/Pricing/PricingException.php` | 93 | `ValidationException` com `code` + `errors`, para o envelope de F6-B |
| `Support/Pricing/PriceSnapshotRefused.php` | 62 | recusa de congelamento — **só** `chain_closed` (409) |
| `Services/QuoteItemPriceSnapshotService.php` | 190 | `freeze(...)`: calcula **uma** vez, grava o que voltou, audita |
| `Models/PricingPolicy.php` | 72 | `forCompany`, relação com versões |
| `Models/PricingPolicyVersion.php` | 102 | versão imutável; `policy_hash` persistido |
| `Models/PricingPolicyItemMarkup.php` | 69 | override por item, com `forCompany` |
| `Models/QuoteItemPriceSnapshot.php` | 110 | append-only, `forCompany`, ponteiros `supersedes_id` |

### 2.3 Alterações em código existente — **dois docblocks, zero lógica**

| Arquivo | Diff | Motivo |
| --- | --- | --- |
| `Services/QuoteItemCostSnapshotService.php` | +10/−2 (comentário) | a coluna `quantity` é a quantidade **na unidade base**, não a comercial — errata `P-B1-21`/`ACH-01`. A precificação divide `total_price` por **esta** quantidade para informar `unit_price`; ler como comercial erra **1.000×** com fator milheiro, sem erro visível |
| `Support/Cost/CompositionHasher.php` (L3) | +8/−1 (comentário) | mesma errata, no parâmetro `$quantity` de `cost_hash` |

Nenhum `if`, nenhuma constante, nenhuma assinatura e nenhum contrato alterado
nesses dois arquivos — `git diff` mostra apenas linhas de comentário.

### 2.4 Testes

| Arquivo | Linhas | Testes | Asserções |
| --- | --- | --- | --- |
| `tests/Feature/PricingEngineTest.php` | 622 | 9 (`T-PZ-01…09`) | — |
| `tests/Feature/QuoteItemPriceSnapshotTest.php` | 266 | 5 | — |
| `tests/Support/BuildsPricingFixtures.php` | 213 | — (trait) | — |
| **total** | **1.101** | **14** | **190** |


---

## 3. Decisões de contrato aplicadas (e como foram travadas)

| # | Decisão | Onde vive | Como o teste trava |
| --- | --- | --- | --- |
| 1 | **Nenhum parâmetro de precificação presumido** (`DA-03`): sem política, `422 pricing.policy_missing`; o motor não arbitra preço | `quoteForCompany` (null → `PricingException`) | `T-PZ-01` — a chamada falha com o código/`field` de §11.5, o `errors` traz **só** essa chave e o payload renderizado não carrega **nenhum dígito** de preço ou custo |
| 2 | **`0` ≠ ausente** (§4.12.2): `default_markup_percent = 0` é regra declarada e o preço é o custo; `null` **sem** override é `policy_incomplete` | `effectiveMarkup` compara `!== null` | `T-PZ-02` (quatro estados: ausente sem override, override `0.0000`, padrão `0.0000`, override de 10 % vencendo padrão de 20 %) + **NC-3b** |
| 3 | **Régua única e fixa** (`D-F6-02`): `half_up`, escala **2**, sem arredondamento configurável | `PricingMechanism` | `T-PZ-04` (inspeção de fonte: zero `float`, zero `round(`, zero literal fracionário, zero `ROUNDING_*=` em `PricingService`) + **NC-2** |
| 4 | **`price_hash` determinístico** com payload de **15 chaves** (§6.3.2); derivados (`unit_price`, `commercial_unit_price`) **fora** | `PriceResult::hashPayload()` | `T-PZ-03` — payload escrito à mão, `array_keys` comparado a `HASH_PAYLOAD_KEYS`, `sha256` recalculado no teste |
| 5 | **Versão imutável**: versão nova não reescreve preço já congelado | snapshot aponta `pricing_policy_version_id` | `T-PZ-05` |
| 6 | **Arredondamento uma vez na escala 2**, com `half_up` na borda | `PricingMechanism::ROUNDING_*` | `T-PZ-06`: `1.0050 → 1.01` (borda) e `1.0049 → 1.00` |
| 7 | **Isolamento multiempresa**: política, override, snapshot de custo e snapshot de preço são `company_id`-escopados | `forCompany` em todos os `query()` | `T-PZ-07` (override estrangeiro ignorado) + `PS-05` + **NC-1** |
| 8 | **Preço não realimenta custo** (P1): nenhuma escrita de preço em tabela de custo | `PricingService` só lê | `T-PZ-08` — inspeção de fonte do motor de custo e do `ItemCostEffectApplier` |
| 9 | **Append-only com correção encadeada**: sem `update`, `supersedes_id` linear | `QuoteItemPriceSnapshotService::freeze` + `PriceSnapshotRefused::chainClosed` | `PS-04` (corrigir o já corrigido → 409, sem gravar) |
| 10 | **Custo bloqueado não precifica**: sem `result`, a falha de custo sobe **antes** do `INSERT` | `quoteForCompany` | `PS-02` — `422 pricing.cost_unavailable` e **zero** linha gravada |
| 11 | **Toda escrita de preço é humana, identificada e auditada** | `AuditLogService::log(..., ORIGIN_API)` | `T-PZ-09`: `origin='api'`, `before_json` nulo, `after_json` com `price_hash` e a versão |
| 12 | **Governança — parte observável sem superfície**: nada de agente nem de superfície de escrita de política nesta fase | nenhum módulo `commercial.pricing_policies`, nenhuma ferramenta de agente, nenhuma `AutonomyPolicy` | `T-PZ-09` |

---

## 4. Matriz de aceite — requisito → teste

### 4.1 Motor de precificação

| Teste | Requisito da SPEC | Asserção-chave |
| --- | --- | --- |
| `T-PZ-01` `ausencia_de_politica_nao_arbitra_preco` | §4.12.1 · `DA-03` | `quoteForCompany(companyId, costSnapshotId, null)` → `pricing.policy_missing` (422) com `field='pricing_policy_version_id'`; o payload **renderizado** repete `code`, traz **só** essa chave em `errors` e a mensagem fixa de §11.5; `DA-03` provado no próprio payload: `message` **sem nenhum dígito** e JSON sem `1238` — a recusa não vaza preço nem custo |
| `T-PZ-02` `politica_incompleta_e_override_zero` | §4.12.2 | quatro estados: (a) versão **sem** padrão e **sem** linha do item → `policy_incomplete` (422, `field='markup_percent'`); (b) padrão ausente + override `0.0000` → `1238.10` com `markup_source='item_override'`; (c) **padrão** `0.0000` → `1238.10` com `policy_default` (ausência é só `null`); (d) override `10 %` vence padrão `20 %` → `1361.91` e `markup_percent='10.0000'` |
| `T-PZ-03` `determinismo_e_payload_do_price_hash` | §6.3.2 · `R7-05` | duas chamadas (uma com `$version->fresh()`) dão o **mesmo** `priceHash` e o **mesmo** `toArray()`; `quote()` tem **exatamente** 2 parâmetros (`snapshot`, `policyVersion`) — nenhuma quantidade; payload de 15 chaves idêntico ao escrito à mão (`20.0000`, `1000.0000`, `thousand`, `half_up`, `2`, `1485.72`, `BRL`); `sha256` do JSON canônico **reconferido no teste**; `unit_price='1.485720'`, `commercial_unit_price=null` sem fator |
| `T-PZ-04` `sem_literal_de_negocio_nem_arredondamento_configuravel` | `DA-03` · `D-F6-02` · §11.5 | inspeção de **fonte** (`token_get_all`, comentários removidos): zero `float`/`(float)`/`floatval`/`number_format`, zero `round(`, zero literal fracionário; `ROUNDING_MODE='half_up'`, `ROUNDING_SCALE=2`, `PricingHasher::ALGORITHM='sha256'`; exatamente os **6** códigos de §11.5; `Routes/api.php` **não** contém `pricing`/`price-snapshot` |
| `T-PZ-05` `versao_imutavel_e_preco_preso_na_versao` | §6.5 | v1 (20 %) congela `1485.72` em snapshot **sem `updated_at`**; v2 (35 %) é **outra linha** (`version=2`, `policy_hash` diferente) e **não** reescreve a v1 (`default_markup_percent='20.0000'`, hash e `version=1` intactos); reprecificar com a v1 devolve o **mesmo** `price_hash`; precificar com a v2 dá `1671.44` e o snapshot continua na v1; nenhuma classe de escrita de política existe (`PricingPolicyService`, `PricingPolicyVersionRequest`) |
| `T-PZ-06` `arredondamento_unico_half_up_escala_2` | §13.9 · `D-F6-02` | borda literal: `PricingMechanism::totalPrice('1.0050','0.0000') = '1.01'` e `'1.0049' → '1.00'` (**half-up**, não bancário); seis markups de uma mesma política versionada (`20 %→1485.72`, `15 %→1423.82` metade do centavo sobe, `7.5 %→1330.96` — truncar daria 1.330,95 —, `12.3456→1390.95`, `0→1238.10`, `100 %→2476.20`); com **fator milheiro** `unit_price = total ÷ 1.000` em 6 casas e `commercial_unit_price = total` (quantidade comercial 1), e o unitário **não** recompõe o total com sobra |
| `T-PZ-07` `isolamento_entre_empresas` | §8.6 | **meu** snapshot com versão **deles** → `policy_not_found` (404); **snapshot deles** com a **minha** versão → `cost_unavailable` (422); `quote()` recebendo **os dois objetos já carregados** de empresas diferentes recusa igual (404) — não há caminho de contorno; linha de markup de B (99 %) apontando para a minha versão e o meu item é **ignorada**: `policy_default`, `20.0000` e `price_hash` **idêntico** ao baseline `1485.72` (99 % daria 2.463,82), e a linha continua com `company_id` de B |
| `T-PZ-08` `preco_nao_realimenta_custo` | §10.2 · P1 | antes e depois de criar política, versionar e congelar **dois** preços (`20 %→1485.72`, `80 %→2228.58`) o custo é idêntico: `cost_hash`, `composition_hash`, `totals.total` e a contagem de `ItemCostEffectRule` não mudam; inspeção de fonte: `TechnicalSheetCostService` e `ItemCostEffectApplier` não citam `PricingService`/`PricingPolicy`/`PricingHasher`/`price_snapshot`/`price_hash`/`QuoteItemPrice` |
| `T-PZ-09` `governanca_parte_observavel_sem_superficie` | §10.2 · §17 · `DA-07` | `commercial.pricing_policies` **ausente** do catálogo de módulos (F3 provisionou só `configurations` e `cost_rules`); sem `agent_tools`, sem `AutonomyPolicy`; `freeze()` gera **um** registro em `audit_log` com `origin='api'`, `before_json` nulo e `after_json.price_hash` igual ao gravado |

### 4.2 Congelamento do preço

| Teste | Requisito | Asserção-chave |
| --- | --- | --- |
| `PS-01` `snapshot_grava_exatamente_o_preco_calculado` | §6.5 · §9.7 | a linha gravada tem `total_price='1485.72'`, `unit_price='1.485720'` e `commercial_unit_price='1485.720000'` — **iguais** ao `PriceResult`; `markup_percent`, `markup_source`, `policy_hash` e `price_hash` persistidos batem com o resultado; `supersedes_id` nulo e `calculated_at` preenchido; **`quantity`, `currency` e `updated_at` não existem** na tabela (`FINAL-01`: quantidade e moeda vivem no snapshot de custo); **1** registro em `audit_log` |
| `PS-02` `recusa_custo_bloqueado_e_nao_grava` | §11.5 | snapshot de custo com `result = null` (bloqueio D-2 real: material com `reference_cost = 0`) → `pricing.cost_unavailable` (422) com `cost_snapshot_id` **e** `calculation_blockers` não vazio em `errors`; **zero** snapshot de preço e **zero** auditoria |
| `PS-03` `recusa_politica_ausente_ou_inexistente` | §4.12.1 | `null` → `policy_missing`; id inexistente (`999999999`) → `policy_not_found`; **zero** snapshot nos dois casos |
| `PS-04` `correcao_encadeia_e_nao_ramifica` | §6.5 · `D-F6-01` | corrigir cria **segunda** linha com `supersedes_id` apontando a primeira; a primeira **não muda** (`supersedes_id` nulo, `1485.72`) e a corrigida vale `2228.58`; corrigir **o já corrigido** → `PriceSnapshotRefused::chainClosed` (409, `pricing_snapshot.chain_closed`) e a contagem continua **2** |
| `PS-05` `snapshot_nao_atravessa_empresa` | §8.6 | encadear a partir do snapshot de outra empresa → `NotFoundHttpException` (404); custo de outra empresa → `cost_unavailable`; contagem final **1** linha, **1** da minha empresa, **0** da alheia |

**Âncoras monetárias** (custo homologado no 04.C1, `T-RL-01`: `1.238,10`):
`+10 % → 1.361,91` · `+20 % → 1.485,72` · `+35 % → 1.671,44` ·
`+80 % → 2.228,58` · `+100 % → 2.476,20` · `+15 % → 1.423,82` ·
`+7,5 % → 1.330,96` · `+12,3456 % → 1.390,95`. Unitário sem fator
`1,485720` (÷ 1.000) e, **com** fator milheiro, unitário comercial igual ao
total (quantidade comercial 1). Nenhum número foi escolhido para "caber": todos
derivam do envelope de custo já homologado, e as expectativas estão escritas à
mão no teste.


---

## 5. Resultados medidos

Execução dentro do runner oficial (`gpros-grafica-runtime:local`, PHP 8.3.33,
PHPUnit 11.5.55, banco de testes migrado).

| # | Medição | Comando | Resultado | Log |
| --- | --- | --- | --- | --- |
| 1 | **Linha de base** (feature **sem** os arquivos da F6-A) | `phpunit --filter 'Feature' --exclude-filter 'PricingEngineTest\|QuoteItemPriceSnapshotTest'` | `OK (403 tests, 7352 assertions)` | `f6a-baseline-feature-sem-f6a.log` |
| 2 | **Seleção da fase** | `phpunit --filter 'PricingEngineTest\|QuoteItemPriceSnapshotTest'` | **`OK (14 tests, 190 assertions)`** | `f6a-phpunit-pricing.log` |
| 3 | **Suíte oficial** | `infrastructure/tests/run-suites.sh suites` | `unit 36/473 · feature 417/7.542 · full 453/8.015`, `steps_failed=0 suite_exit=0` | `f6a-suites.log` |
| 4 | **Delta** | (3) − (1) | **+14 testes / +190 asserções** — exatamente a seleção da fase; nenhuma outra suíte mudou de contagem | — |
| 5 | **Lint** | `php -l` nos 3 arquivos de teste/suporte | `No syntax errors detected` × 3 | `f6a-lint.log` |
| 6 | **Restauração** | `shasum -a 256 -c /tmp/f6a-sha-before.txt` | `PricingService.php: OK` · `PricingMechanism.php: OK`; `diff -q` contra os `.bak` **vazio** | `f6a-sha256.txt` |

**[FATO]** o delta `+14/+190` fecha exatamente: os 14 testes da seleção são os
14 testes novos, logo a fase **não** alterou o resultado de nenhum teste
preexistente.

**[LIMITAÇÃO]** `f6a-baseline-feature-sem-f6a.log` foi capturado com
`--exclude-filter`, não removendo os arquivos: é medida de contagem, não prova
de independência entre suítes.

**[RECONFERÊNCIA FINAL]** As medições **2**, **3** e **6** foram
**reexecutadas** no runner oficial depois do fechamento desta documentação, no
mesmo estado de árvore: seleção `OK (14 tests, 190 assertions)`; suíte oficial
`unit 36/473 · feature 417/7.542 · full 453/8.015` com `steps_failed=0
suite_exit=0`; `shasum -a 256 -c /tmp/f6a-sha-before.txt` → `OK` nos dois
arquivos que sofreram mutação. Os `f6a-*.log` da pasta de evidências foram
**relidos** e batem com as colunas "Resultado" desta tabela, e o `wc -l` dos 15
arquivos de código/teste confere com as colunas "Linhas" do §2. A medição **1**
é a única **não** reexecutada — é medida de contagem, como declarado acima.

---

## 6. Controles negativos

Protocolo: mutação aplicada em **código de produção** → seleção da fase
reexecutada → log salvo → arquivo restaurado da cópia de segurança → `shasum -c`
+ `diff -q`. Detalhe por asserção em
`docs/reports/evidence/GRAF-COM-B1-F6-A/f6a-controles-negativos.md`.

| ID | Mutação | Resultado | Conclusão |
| --- | --- | --- | --- |
| **NC-1** | `effectiveMarkup` perde `->forCompany((int) $snapshot->company_id)` | `Tests: 14, Assertions: 187, Failures: 1` — `T-PZ-07` em `PricingEngineTest.php:477` (`'policy_default'` × `'item_override'`) | o filtro de empresa do override **é carga**; o teste falha pelo motivo certo (fonte do markup), não por hash |
| **NC-2** | `ROUNDING_SCALE = 2` → `3` | `Tests: 14, Assertions: 106, Failures: 7` — `T-PZ-02/03/04/05/06/07` + `PS-01` | a escala é observável em **sete** pontos, incluindo a borda `1.0050 → 1.005` e o `price_hash` |
| **NC-3** | `!== null` → `! empty(...)` | `OK (14 tests, 190 assertions)` | **mutante equivalente**: `decimal(9,4)` chega como string `'0.0000'`, e `empty('0.0000') === false` — a mutação não muda comportamento em nenhum valor do domínio |
| **NC-3b** | `!== null` → `!== null && bccomp(..., '0', 4) !== 0` (zero como ausente) | `Tests: 14, Assertions: 174, Errors: 2` — `T-PZ-02` e `T-PZ-06` com `policy_incomplete` | `0` **não** é ausente; a decisão §4.12.2 é observável |

**Defeito de protocolo registrado (`F6A-D01`).** O NC-3 foi redigido como se
`!empty` fosse detectável; **não é**. O controle válido é o **NC-3b**, e é ele
que sustenta a decisão "`0` ≠ ausente" neste relatório. Nenhum teste foi
alterado para "fazer o NC-3 falhar" — mutante equivalente se declara, não se
esconde.


---

## 7. Observações, riscos e limitações declaradas

**F6A-O01 — `PricingHasher::policyHash()` não tem teste direto.** O
`codegraph_explore` (ferramenta usada nesta fase: `codegraph_explore` com os
símbolos `PricingService quote quoteForCompany effectiveMarkup policyHash
QuoteItemPriceSnapshotService freeze PriceResult hashPayload PricingHasher`) traça
o fluxo real `freeze → quoteForCompany → quote → policyHash (serviço) →
policyHash (hasher)` e, no *blast radius*, marca `policyHash` como "sem teste de
cobertura" nas duas ocorrências. Na prática ele é exercitado **de forma
indireta**: `quote()` recalcula o `policy_hash` da versão e falha com
`invalid_result` se divergir do persistido (`T-PZ-01/03/05` passam por esse
caminho). Fica registrado como lacuna de teste **unitário** (`F6A-P03`), não
como falha funcional.

**F6A-O02 — `price_hash` é provado por expectativa independente.** O `T-PZ-03`
**não** chama o `PricingHasher` para conferir: monta o payload de 15 chaves à
mão, aplica `ksort` + `json_encode` e compara com `hash('sha256', ...)`. Se a
canonicalização de produção divergisse (ordem, `null` explícito, decimal como
string), o teste falharia. É prova mais forte que "hasher contra hasher" e é a
única forma de o teste não ser tautológico — mas significa que a
**compatibilidade de canonicalização** com `CompositionHasher::canonicalJson()`
é hoje garantida por **reuso de código**, não por um teste de igualdade entre
os dois caminhos.

**F6A-O03 — a decisão `P-B1-11`/`ACH-01` vive na razão entre total e
quantidade, não numa coluna do preço.** O snapshot de preço **não** guarda
quantidade nem moeda (`FINAL-01`, provado por `PS-01`: `Schema::hasColumn` é
falso para `quantity`, `currency` e `updated_at`); quem guarda a quantidade é o
snapshot de **custo** (`result.quantity`, sempre na unidade base). Logo
`unit_price = total_price ÷ quantity_base` e, quando existe fator comercial,
`commercial_unit_price = total_price ÷ quantity_comercial` — dois números que
**não** são intercambiáveis e erram 1.000× sem erro visível se confundidos. A
regra está **documentada nos dois pontos que a podiam violar**
(`QuoteItemCostSnapshotService`, `CompositionHasher`) e **travada dos dois
lados**: `T-PZ-03` cobre o caso **sem** fator (`unit_price='1.485720'`,
`commercial_unit_price` nulo) e `PS-01`/`T-PZ-06` cobrem o caso **com** fator
milheiro (`unit_price='1.485720'` e `commercial_unit_price='1485.720000'`, total
`1485.72`). O que falta é só o fator **não divisível** (`F6A-P05`).

**F6A-O04 — a camada de envelope é F6-B.** `PricingException` já carrega
`status`/`code`/`errors` e `PriceSnapshotRefused` já carrega
`status`/`pricingSnapshotCode` prontos para tradução HTTP, mas **nenhuma rota**
foi criada. Logo: `data` do recurso, `201`/`200`, formato de
`errors.calculation_blockers` no 422 e o `409` de `chain_closed` **não** são
homologados aqui — são aceite de F6-B (`F6A-P06`).

**F6A-O05 — schema: as tabelas existem no banco de testes, mas a origem não foi
auditada.** As 14 provas leem e escrevem nas quatro tabelas novas (inclusive
`decimal(12,2)` coalescendo `1485.72` no `PS-01` e `409` real no `PS-04`), o que
prova o schema **em uso**. Se as migrations foram aplicadas pelo runner da
suíte ou por um `migrate` anterior desta sessão **não** foi verificado nesta
rodada (`F6A-P04`).

**F6A-O06 — `commercial.pricing_policies` continua não provisionado.** Não há
escopo de permissão, logo **nenhuma** tela pode operar política hoje. É coerente
com a fase (sem superfície), mas significa que a política de preço só se torna
operável depois do provisionamento de escopo — como o F3 fez para
`commercial.configurations` e `commercial.cost_rules` —, registrado como
`F6A-P07`.

---

## 8. Pendências

| ID | Pendência | Bloqueia deploy? |
| --- | --- | --- |
| **F6A-P01** | **Homologação do Gerente/Engenharia** sobre este relatório (STOP da fase) | sim |
| **F6A-P02** | Aplicar as **4** migrations em dev/homologação no ato de deploy e conferir o batch (nenhuma foi executada nesta fase) | sim |
| **F6A-P03** | Teste **unitário** de `PricingHasher::policyHash()` / `priceHash()` (hoje só indiretos, `F6A-O01`) | não |
| **F6A-P04** | Auditar a origem do schema das 4 tabelas no banco de testes (`F6A-O05`) | não |
| **F6A-P05** | Caso com fator comercial **não divisível** (ex.: 1.500 un com fator 1.000 → quantidade comercial `1,500000` e `commercial_unit_price` arredondado em 6 casas) — hoje só se exercita lote 1.000 com fator 1.000 (quantidade comercial 1), `F6A-O03` | não |
| **F6A-P06** | Camada de envelope/superfície: `CB1-E12`…`CB1-E16` (F6-B) — `data`, `201`/`200`, 422 com `calculation_blockers`, 409 de `chain_closed` | sim (para operar) |
| **F6A-P07** | Provisionar `commercial.pricing_policies` (escopo de permissão) + tela (B2) — sem isso a política não é operável | sim (para operar) |
| **F6A-P08** | Árvore de trabalho com **218** entradas não commitadas (`24 M` + `194 ??`); separar o commit desta fase das entregas anteriores | não |
| **F6A-D01** | NC-3 declarado **mutante equivalente** (ver §6) — manter no histórico para não ser recontado como controle | não |

---

## 9. Contenção — o que **não** mudou

| Verificação | Resultado |
| --- | --- |
| `frontend/` | **18 entradas** no `git status`, **todas herdadas** (fichas técnicas F2/F3 e super-agent de entregas anteriores; mtimes anteriores a esta fase). **Zero** arquivo desta fase |
| Rotas / controllers / requests / presenters do Comercial | **nenhuma** escrita nesta fase: `Routes/api.php`, `ItemCostRuleController`, `ItemCostRuleIndexRequest`, `UpdateItemCostRuleStatusRequest`, `ItemCostRulePresenter` e `ItemCostCodes` são entradas **herdadas** (`mtime` 11-nov 08:20–08:22, antes do início da F6-A) |
| `grep -rn 'pricing'` em `Routes/api.php`, `Permissions/`, `database/seeders/` | **0 ocorrências** — nenhuma rota, nenhum escopo, nenhum seeder |
| Seeders | **nenhum** tocado |
| `database/migrations` (as 87 históricas, congeladas) | **intocado** — só `migrations-core` recebeu migrations |
| `composer.json` / `package.json` / infraestrutura | **intocados** |
| L3 (`app/Modules/TechnicalSheets/**`) | **1 docblock** (`CompositionHasher`); nenhuma linha de lógica, nenhuma fórmula, nenhuma constante |
| Migration executada | **nenhuma** |
| Banco `dev` | **não consultado** |
| Commit / push / deploy / build | **nenhum** |

---

## 10. Evidências

Pasta `docs/reports/evidence/GRAF-COM-B1-F6-A/`:

| Arquivo | Conteúdo |
| --- | --- |
| `f6a-resultados.txt` | consolidação das **9** medições (baseline, seleção, suíte, delta, lint, NCs, restauração, árvore e reconferência final) |
| `f6a-baseline-feature-sem-f6a.log` | `OK (403 tests, 7352 assertions)` |
| `f6a-phpunit-pricing.log` | `OK (14 tests, 190 assertions)` |
| `f6a-suites.log` | suíte oficial completa (`unit/feature/full`, `steps_failed=0`) |
| `f6a-lint.log` | `php -l` nos 3 arquivos |
| `f6a-nc1-isolamento-markup.log` | NC-1 — `Failures: 1` |
| `f6a-nc2-escala-arredondamento.log` | NC-2 — `Failures: 7` |
| `f6a-nc3-empty-equivalente.log` | NC-3 — `OK` (mutante equivalente) |
| `f6a-nc3b-zero-como-ausente.log` | NC-3b — `Errors: 2` |
| `f6a-sha256.txt` | SHA-256 dos dois arquivos mutados |
| `f6a-controles-negativos.md` | narrativa dos 4 controles, com arquivo:linha de cada asserção que caiu |

**[LIMITAÇÃO]** os `.log` brutos são ignorados pelo `.gitignore` do repositório;
o versionamento da prova se dá por `f6a-resultados.txt` e
`f6a-controles-negativos.md`. A restauração dos dois arquivos de produção foi
reconferida **no estado final** (`shasum -a 256 -c` → `OK` nos dois;
`diff -q` contra as cópias de segurança criadas **antes** da primeira mutação →
vazio), o que fecha a cadeia: conteúdo atual **=** conteúdo pré-mutação.


---

## 11. Declarações da fase

1. **Escopo respeitado.** Nenhum arquivo de `frontend/`, rota, controller,
   request, presenter, seeder, permissão, `composer.json`, `package.json` ou
   infraestrutura foi criado ou alterado nesta fase. As únicas alterações em
   código existente são **dois docblocks** (§2.3), sem uma linha de lógica.
2. **Nada de schema destrutivo.** As 4 migrations são aditivas, com `down()`
   vazio; `backend/database/migrations` (congelado) não foi tocado e **nenhuma
   migration foi executada** por esta fase.
3. **Ferramenta de análise.** Usado `codegraph_explore` (`mcp__codegraph`) sobre
   `PricingService`, `QuoteItemPriceSnapshotService`, `PriceResult`,
   `PricingHasher`, `PricingMechanism` — fluxo e *blast radius* conferidos
   contra o fonte, que veio verbatim na resposta; leituras diretas
   (`QuoteItemPriceSnapshotService`, `PriceSnapshotRefused`, `PriceResult`,
   `PricingCodes`, `PricingMechanism`) usadas só para complementar campos que o
   índice resume (docblocks, constantes).
4. **Testes medidos, não inferidos.** Os números de §5 vêm dos logs em
   `docs/reports/evidence/GRAF-COM-B1-F6-A/`, capturados no runner oficial; o
   delta `+14/+190` fecha com a seleção da fase.
5. **Controles negativos com defeito declarado.** Quatro mutações foram
   aplicadas e revertidas; **NC-3 foi reconhecido como mutante equivalente** e
   substituído por NC-3b. A restauração é provada por `shasum -a 256 -c` **e**
   `diff -q` contra cópias criadas antes da primeira mutação.
6. **Nenhuma decisão de contrato foi inventada.** Onde o contrato não fecha —
   envelope HTTP, escopo de permissão, fator comercial não divisível — a resposta
   foi **registrar pendência**, não arbitrar (`F6A-P03`…`P07`).
7. **Sem commit, push, deploy ou build.** Árvore de trabalho com 218 entradas
   não commitadas (herdadas, em sua maioria); separar o commit é `F6A-P08`.

## 12. Veredito

**CONCLUÍDO (F6-A) — apto para homologação da Engenharia.**

Entregue: motor de precificação determinístico com régua fixa e hashes
canônicos (`PricingService`, `PricingMechanism`, `PricingHasher`, `PriceResult`,
`PricingCodes`, `PricingException`), política versionada (3 models + 3 tabelas),
snapshot de preço append-only com correção encadeada e auditoria
(`QuoteItemPriceSnapshotService`, `PriceSnapshotRefused`, 1 tabela), **14
testes/190 asserções** verdes, suíte oficial `453/8.015` com `steps_failed=0`,
`php -l` limpo e **três** controles negativos eficazes (NC-1, NC-2 e NC-3b; o
NC-3 foi declarado mutante equivalente, `F6A-D01`).

**Fica em aberto, por decisão de fase:** superfície HTTP e envelope (F6-B,
`F6A-P06`), provisionamento do escopo `commercial.pricing_policies` (`F6A-P07`),
teste unitário do hasher (`F6A-P03`), caso com fator comercial **não divisível**
(`F6A-P05`), aplicação das migrations no deploy (`F6A-P02`) e a auditoria de
origem do schema no banco de testes (`F6A-P04`).

**STOP** — aguardando homologação. `F6-B` **não iniciado**; `B2`/`B3`
**não iniciados**; nenhum dado de produção ou de `dev` tocado.

`commercial.configurations`/`commercial.cost_rules`) **e** de B2 (`F6A-P07`).
