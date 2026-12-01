# GRAF-COM-B2-DEV-08 — Primeira operação de preço (`POST /api/v1/commercial/cost-snapshots/{id}/price`)

| Campo | Valor |
| --- | --- |
| Fase | `GRAF-COM-B2-DEV-08` |
| Objeto da SPEC | primeira operação de preço por HTTP — `POST /api/v1/commercial/cost-snapshots/{id}/price`, permissão `commercial.pricing,create`, reutilizando snapshot de custo, motor de precificação e `quote_item_price_snapshots` |
| Contrato aplicável | `docs/reports/GRAF-COM-B1-ARQ-02.md` **R9** — §4.12.1 (1118–1136), §5.8 (1795–1851), §6.5 (1982–1991), §9.7 (2333–2350), §11.5 (2538–2557), registro `R9-5` (3320) |
| Contratos anteriores consultados | `GRAF-COM-B2-DEV-06-relatorio.md` §6 (`D-5`/`D-6`) e §7 (`PC-2`/`PC-3`); `GRAF-COM-B2-DEV-07-relatorio.md` §2, §3.2 e §12 |
| Revisão | **R0** — primeira e única leitura da fase |
| Veredito | **STOP contratual — implementação não iniciada** |
| Código de produção escrito | **nenhum** |
| Migration nesta fase | **nenhuma** (o escopo `commercial.pricing` já foi provisionado no `DEV-07`) |
| `frontend/` | **intocado** |
| Fase anterior | `DEV-07` concluída — custo congelado (`PC-1`) com `201`/`200`, escopo de preço provisionado **sem rota** |
| Fase seguinte (`DEV-09`) | **não iniciada** |

---

## §0. Resumo executivo

**A fase foi interrompida antes da primeira linha de código, por lacuna de contrato — e não por dificuldade técnica.** Todo o insumo de implementação existe e está entregue: `PricingService::quoteForCompany()` resolve o custo congelado e a versão de política **por id**, com `company_id` em toda consulta (`PricingService.php:158-183`); `QuoteItemPriceSnapshotService::freeze()` grava o preço append-only com auditoria `quote_item_price_snapshot.created` (`QuoteItemPriceSnapshotService.php:65-102`); a tabela `quote_item_price_snapshots` (§9.7 **M9**) está migrada; o escopo `commercial.pricing` está ativo e concedido ao gestor (`batch 22` em `gpros_grafica_dev`, `DEV-07-P05`); e o catálogo de erros `pricing.*` renderiza o envelope de §11.3 por si (`PricingException::render()`).

**O que falta não é código: é a decisão que define o que a rota significa.** A R9 contratou, em §5.8.1, **três** coisas — URL, permissão e escopo — e registrou, na mesma tabela, `PC-3 = A`: *"sem persistência de preço"* (ARQ-02:1849). A SPEC do `DEV-08` pede **persistência** em `quote_item_price_snapshots`, que é exatamente a **opção B** de `PC-3` — a opção que o `DEV-06` recomendou **não** tomar antes de o item de orçamento existir (`DEV-06`:342-351), porque B *"cria linhas sem `quote_item_id`"*, *"duas chamadas = duas linhas para o mesmo preço"* e *"exige regra de `supersedes_id` e de idempotência"*. A coluna de vínculo com o orçamento continua inexistente: `grep -rn 'quote_item_id' backend/app backend/database/migrations-core` → **0** ocorrências.

**Consequência prática:** o único contrato de **resposta** escrito para esta rota é o da **opção A** — `200` com `data` contendo "exatamente" os 17 campos de `PriceResult`, e com a regra explícita *"nenhum campo volátil: `calculated_at`/`request_id` fora"* (`DEV-06`:297-332). Uma resposta que devolva o **registro gravado** é incompatível com essa regra por construção, porque `calculated_at` é `NOT NULL` na tabela e `id` é o identificador que o chamador precisa para referenciar o preço. Ou seja: **o ramo do contrato que a SPEC exige é justamente o ramo que não foi escrito.**

**Decisão:** cumpri o §6 do encargo — registrei a lacuna objetiva, sua localização e a decisão mínima necessária, e **não** criei interpretação própria. Nada foi alterado em `backend/`, `frontend/`, migrations, rotas, testes ou bancos. As duas decisões pedidas cabem em uma errata de três parágrafos na ARQ-02 (§6 deste relatório) e liberam a fase inteira.

---

## §1. Pré-condições verificadas (medidas, não presumidas)

| # | Pré-condição da SPEC | Situação medida | Evidência |
| --- | --- | --- | --- |
| 1 | Reutilizar o snapshot de custo existente | **satisfeita** — `QuoteItemCostSnapshot` + `GET /api/v1/commercial/cost-snapshots/{id}` (`CB1-E18`) entregues no `DEV-07` | `route:list --path=api/v1/commercial` → **19** rotas, incluindo `GET cost-snapshots/{id}` |
| 2 | Reutilizar o motor de precificação | **satisfeita** — `PricingService::quoteForCompany(int $companyId, int $costSnapshotId, ?int $policyVersionId): PriceResult` | `PricingService.php:158-183` |
| 3 | Persistir em `quote_item_price_snapshots` | **tecnicamente possível, contratualmente não decidido** — `QuoteItemPriceSnapshotService::freeze()` existe e é testado, sem chamador de produção | `QuoteItemPriceSnapshotService.php:65-102`; `QuoteItemPriceSnapshotTest` (5 testes) |
| 4 | Permissão `commercial.pricing,create` | **satisfeita** — escopo provisionado, ativo e concedido ao grupo gestor | migration `2026_11_20_120000_provision_commercial_pricing_scope.php`; `DEV-07-P05` (batch 22) |
| 5 | Rota não existe hoje (não colidir) | **confirmada ausente** | `route:list` não lista `…/cost-snapshots/{id}/price`; `grep -n 'cost-snapshots' Routes/api.php` → só `:156` (`POST …/configurations/{id}/cost-snapshots`) e `:171` (prefixo do `GET`) |
| 6 | Nenhum consumidor do escopo novo | **confirmado** — no **escopo exato**: `grep -rn 'commercial\.pricing[^_]' backend/{app,tests,database} \| grep -vc 'pricing_policies'` → **3** ocorrências (catálogo de slugs em `BusinessDomainLegacyRemovalTest.php:77` e a própria migration, `:21` e `:68`). **Nenhuma** rota, middleware ou serviço usa `commercial.pricing` | idem. **Armadilha registrada:** `commercial.pricing_policies` é **outro** escopo — político-precificação, com **24** ocorrências e **7** rotas em `Routes/api.php:232-250`; um `grep` só com `'commercial.pricing'` casa os dois e produz leitura falsa de "já tem consumidor" |
| 7 | Sem `PriceSnapshotController`/`Request`/`Presenter` a reaproveitar | **confirmado** — os três diretórios não têm arquivo de preço | `ls backend/app/Modules/Commercial/{Controllers,Requests,Presenters}` |
| 8 | Vínculo com item de orçamento (`C-3`) | **continua aberto** — a tabela não tem `quote_item_id` e o texto não existe em código | `grep -rn 'quote_item_id'` → **0** |
| 9 | Árvore de trabalho limpa para separar o commit | **não** — `git status --porcelain \| wc -l` → **337** entradas herdadas (`Routes/api.php` já vinha `M`; os serviços de precificação vinham `??`) | `git status --porcelain` |

**Nenhuma pré-condição técnica falhou.** A fase parou na nº 3 — que é de contrato, não de engenharia.

---

## §2. Inventário do que já existe (e do que a rota pode usar sem escrever motor)

| Peça | Arquivo | O que faz hoje | O que a rota precisaria dela |
| --- | --- | --- | --- |
| Resolução por id | `Services/PricingService.php:158-183` | snapshot **da empresa** (`forCompany`) ou `422 pricing.cost_unavailable` ancorado em `cost_snapshot_id`; `$policyVersionId === null` ⇒ `422 pricing.policy_missing`; versão inexistente/de outra empresa ⇒ `404 pricing.policy_not_found` | é a **única** tradução de erro necessária — o `DEV-06` (`:299`) já registrou que não há "uma linha de tradução nova" |
| Cálculo | `PricingService::quote()` + `PriceResult::toArray()` | 17 campos, decimais como **string** na escala do domínio; `price_hash` determinístico | corpo da resposta, **se** o contrato escolher expô-los |
| Persistência | `Services/QuoteItemPriceSnapshotService.php:65-102` | `DB::transaction`: resolve `supersedes` → `quoteForCompany` → `persist` → auditoria `quote_item_price_snapshot.created` | gravação append-only, `created_by` do ator, `calculated_at` do servidor |
| Recusa de correção | `Support/Pricing/PriceSnapshotRefused.php` | `409 pricing_snapshot.chain_closed` quando `supersedes_id` já foi corrigido | **não** entra nesta rota (a SPEC proíbe `supersedes_id`) |
| Catálogo de erros | `Support/Pricing/PricingCodes.php` | **6** códigos + `STATUSES`/`MESSAGES` (§11.5) | mapeamento HTTP pronto |
| Envelope de erro | `Support/Pricing/PricingException.php` (`render`) | `{message, code, errors}` com o status do código | **nada** a inventar |
| Tabela | `migrations-core/2026_11_11_120300_create_quote_item_price_snapshots_table.php` | 15 colunas; **sem** `updated_at`, **sem** moeda, **sem** `quote_item_id` | destino da gravação, se houver |
| Modelo | `Models/QuoteItemPriceSnapshot.php` | `UPDATED_AT = null`, `forCompany`, casts de escala | idem |
| Ausências | `Controllers/`, `Requests/`, `Presenters/`, `Routes/api.php` | **nenhum** arquivo ou rota de preço | é o que a fase escreveria |

---

## §3. O contrato aplicável, linha a linha

| Local | Texto (literal ou parafraseado fiel) | O que **determina** | O que **não** determina |
| --- | --- | --- | --- |
| ARQ-02 §4.12.1 (1118–1136) | versão escolhida **exclusivamente** por `pricing_policy_version_id`, "informado por quem chama"; proibido "a ativa"/"a mais recente"/vigência/padrão implícito; versão inexistente ou de outra empresa ⇒ **`404 pricing.policy_not_found`** indistinguível; empresa sem política ⇒ **`422 pricing.policy_missing`** | o **campo de entrada** e a **tradução de erro** | o **nome** do campo no JSON (`pricing_policy_version_id` é o nome da coluna), se é obrigatório ou opcional, e o que acontece se ausente |
| ARQ-02 §11.5 (2538–2557) | **6** códigos `pricing.*` com status e âncoras; `cost_unavailable` cobre "snapshot ausente/inconsistente, resultado bloqueado"; `policy_version_invalid` **só** na escrita da política | **todos** os erros de domínio da rota | nada relevante — é o único bloco completo |
| ARQ-02 §5.8 (1795–1838) | superfície do **custo**: `{ "data": {…}, "message": "…" }`; `201` no `POST`, `200` no `GET`; `/{id}` numérico; pilha de middleware de §5.1; corpo fechado com `ACCEPTED_KEYS` e **`422` sem `code`** para chave desconhecida; append-only **sem** dedup ("dois `POST` idênticos produzem duas linhas") | o **padrão** que a rota de preço deve seguir por analogia | nada disso foi escrito **para o preço** — a §5.8 é, por título, a superfície do custo (`CB1-E17`/`CB1-E18`) |
| ARQ-02 §5.8.1 (1840–1851) | **só** três coisas: (i) rota `POST …/cost-snapshots/{id}/price`; (ii) permissão `commercial.pricing,create`; (iii) escopo provisionado por migration, `route = NULL`, `can_delete = 0`. Mais: **`PC-3 = A` — sem persistência de preço** (1849) e "o que **não** existe: rota de preço (é o `DEV-08`), `PUT`/`DELETE`, listagem, tela e parâmetro de markup" (1850) | **URL, método e autorização** | **corpo, resposta, persistência e status** — a seção se declara "contratada aqui", mas o conteúdo dela é o escopo, não a operação |
| ARQ-02 §6.5 (1982–1991) | append-only; correção = novo snapshot com `supersedes_id`; **"quem lê: orçamento (B2) e aprovação (B3) leem o snapshot"**; auditoria com `origin` | a **imutabilidade** e o **consumidor legítimo** | que a rota do `DEV-08` seja esse consumidor — o orçamento não existe |
| ARQ-02 §9.7 M9 (2342) | 15 colunas; `append-only`; `index(company_id, quote_item_cost_snapshot_id)` e `(company_id, price_hash)`; **sem** `quote_item_id`, **sem** moeda | a **forma do registro** | se a rota grava, e o que devolve depois de gravar |
| `DEV-06` §7 `PC-2` (291–303) | payload `{ "pricing_policy_version_id": 3 }` **obrigatório**, sem `quantity`/`markup_percent`/`price`/`company_id`, chave desconhecida ⇒ `422` sem `code`; **"Resposta (Opção A)"** = `200` + `data` com **exatamente** os 17 campos; erros = os 6 `pricing.*` | o **corpo** (fechado e explícito) e a lista de erros | a resposta **fora** da opção A — o rótulo "(Opção A)" é literal |
| `DEV-06` §7 `PC-2` (303–332) | "todos os decimais como **string**"; `total_price` autoritativo; 4 hashes expostos; **"nenhum campo volátil: `calculated_at`/`request_id` fora — o preço é determinístico"** (332) | a **serialização** dos 17 campos | qualquer forma que devolva **registro gravado**: `calculated_at` e `id` são justamente os campos que a regra exclui |
| `DEV-06` §7 `PC-3` (342–351) | **A** = não grava, devolve `PriceResult` e hashes, "**RECOMENDADA** para a primeira operação"; **B** = grava via `freeze()` a cada chamada, "cria linhas **sem** `quote_item_id`", "duas chamadas = duas linhas", "exige regra de `supersedes_id` e de idempotência", "só quando o item de orçamento existir"; **[DECISÃO NECESSÁRIA]** *"a diferença não é de implementação, é de significado"* | que **houve** uma escolha a fazer, com consequências nomeadas | **qual** das duas a R9 ratificou para o `DEV-08` — a R9 registrou `PC-3 = A` (1849) |
| `DEV-06` §6 `D-6` (207–217) e §7.5 (369) | o contrato de resposta **não existia**; "status de sucesso: `200` (cálculo) × `201` (registro criado) — **depende de D-5**" (213), sendo `D-5` a decisão de persistir; na ordem de aprovação, o **2º** item é `PC-3` (A × B), que "define `200` × `201`, o **envelope** e o **papel** do endpoint" | que status, envelope e papel ficam **pendentes de `PC-3`**, e não de preferência de quem implementa | **que a pendência tenha sido fechada para o `DEV-08`** — a R9 fechou `PC-1` e `PC-2` e registrou `PC-3 = A` |
| `DEV-07` §2 (linha 27) e a migration `2026_11_20_120000` (docblock) | o relatório registra `PC-2 = (a)` como "escopo dedicado `commercial.pricing`", **provisionado** por migration, idempotente e **sem rota**; a própria migration afirma "`PC-3 = A`, sem persistência" e, por isso, fixou `can_delete = 0` | que o escopo nasceu **pronto e sem consumidor**, com `can_delete` falso porque "não há `DELETE` de preço" | a persistência que o `DEV-08` agora exige — o documento entregue diz o **contrário** dela |

---

## §4. A lacuna objetiva

Duas lacunas, no mesmo ponto do contrato e anteriores a qualquer decisão de engenharia. **Este relatório não audita o B1/B2**: são as duas únicas que impedem esta rota.

### L-1 — Persistir ou não (`PC-3`): o contrato registrou **A**, a SPEC pede **B**

| Fonte | O que diz | Consequência |
| --- | --- | --- |
| ARQ-02 §5.8.1 (1849) | **"`PC-3 = A` — sem persistência de preço"**; "o preço **não** é gravado nesta fase: o `DEV-07` não escreve em `quote_item_price_snapshots`" | o estado ratificado da decisão é **A** |
| Migration `2026_11_20_120000` (docblock) | "`can_delete` é sempre falso… o preço nasce de cálculo e é **imutável** por construção (`PC-3 = A`, sem persistência)" | a entrega anterior **documentou** A como decisão vigente |
| `DEV-06` §7 `PC-3` (346) | **A** = não grava nada, devolve `PriceResult` + hashes, "**RECOMENDADA** para a primeira operação"; repetir a chamada "não cria lixo" | A foi a recomendação técnica aceita pela R9 |
| `DEV-06` §7 `PC-3` (347) | **B** = grava `freeze()` a cada chamada; "só quando o item de orçamento existir" | B foi **condicionada** a uma entidade que **não existe** |
| SPEC do `DEV-08` | "Persistência do resultado em `quote_item_price_snapshots`"; "persistir o snapshot de preço conforme as regras aprovadas" | pede **B** |

**Por que não é equivalência:** `DEV-06`:349 é literal — *"a diferença não é de implementação, é de **significado**: em A o endpoint é 'quanto custaria pela política X'; em B é 'o preço deste item está fechado'"*. São dois produtos diferentes servidos pela mesma URL, e o segundo cria compromisso que §6.5 disciplina — com um consumidor (orçamento/aprovação) que não existe.

**As quatro consequências de B que continuam sem contrato** (todas nomeadas pelo `DEV-06`, nenhuma decidida):

| # | Consequência de B | O que existe hoje | O que falta decidir |
| --- | --- | --- | --- |
| 1 | Linhas **sem** `quote_item_id` | a coluna não existe: `grep -rn 'quote_item_id'` → **0**; §6.5 diz que quem lê o snapshot é o orçamento (B2) e a aprovação (B3) | se a linha órfã é **aceitável** até o orçamento nascer (`C-3` aberto) ou se a rota não deve gravar |
| 2 | **Duas chamadas = duas linhas** | precedente do custo: §5.8 (1813) — "dois `POST` idênticos produzem duas linhas… não há deduplicação nem `upsert`" (`T-PC-09`) | se o preço repete o precedente (duas linhas com o mesmo `price_hash`) ou se exige idempotência por `(custo, versão)` |
| 3 | Regra de `supersedes_id` | `PriceSnapshotRefused` existe (`409 pricing_snapshot.chain_closed`), mas a SPEC **proíbe** implementar correção nesta fase | o que a rota faz quando o preço "já existe": grava de novo (sem correção possível) e a lacuna fica registrada |
| 4 | `resolveSuperseded()` usa `abort(404, 'Snapshot de preço não encontrado.')` | fora do envelope de §11.3 (`{message, code, errors}`) | nada nesta fase — só quando a correção tiver rota (`DEV-08-P03`) |

### L-2 — Contrato de resposta: o único escrito pertence ao ramo que a SPEC não usa

| Decisão de resposta | O que está escrito | Estado |
| --- | --- | --- |
| Status de sucesso | *"`200` (cálculo) × `201` (registro criado) — **depende de** persistir"* (`DEV-06`:213) | **aberto** — a SPEC força o ramo "registro criado", mas o número não foi ratificado |
| Envelope | `{ "data": {…}, "message": "…" }` existe **para o custo** (§5.8:1822-1836, `201`); para o preço, `data` aparece só na "Resposta (Opção A)" (`DEV-06`:297) | **meio-determinado** — o padrão do módulo é `data`; a presença de `message` e o `id` não |
| Campos | "**exatamente** os 17 campos" de `PriceResult` (`DEV-06`:303-325), com a regra *"nenhum campo volátil: `calculated_at`/`request_id` fora"* (`:332`) | **incompatível com B** — o registro gravado tem `id`, `calculated_at` (`NOT NULL`) e `created_at`; devolver o registro exige incluir **exatamente** o que a regra exclui, e não devolvê-lo deixa o preço gravado **irreferenciável** pelo cliente |
| Escalas | decimais como **string** na escala do domínio; `total_price` 2 casas, `unit_price`/`commercial_unit_price` 6 (`DEV-06`:303; §9.7:2346-2350) | **determinado** |
| `created_by` | auditoria, não contrato de leitura (§8.6, por analogia ao `CostSnapshotPresenter`) | **determinado** |

**O que já está inequívoco e será executado como está** (não é lacuna): a URL e o método; a permissão `commercial.pricing,create`; o corpo fechado `{ "pricing_policy_version_id": <int> }` com chave desconhecida ⇒ `422` sem `code`; `422 pricing.cost_unavailable` (snapshot ausente, de outra empresa ou com `result` nulo por D-2 — com `errors.calculation_blockers` encaminhados, `PricingService.php:252-270`); `404 pricing.policy_not_found` (versão inexistente **ou** de outra empresa, indistinguível); `422 pricing.policy_missing`; `422 pricing.policy_incomplete` (item sem override e versão sem markup padrão, `effectiveMarkup`, `PricingService.php:283-307`); `500 pricing.invalid_result`; nada de `quantity`, `markup_percent` ou `company_id` no corpo; nada de `drift`, listagem, `PUT`/`DELETE` ou `supersedes_id`.

---

## §5. Por que STOP e não interpretação própria

O §6 do encargo é literal: *"Se o contrato R9 e os contratos anteriores não definirem de forma inequívoca o corpo, a resposta, a persistência ou os erros da operação, não criar uma interpretação própria… registrar a lacuna objetiva, sua localização e a decisão mínima necessária."* Aqui a lacuna atinge **duas** das quatro células — a persistência e a resposta. Três razões tornam a interpretação própria inaceitável:

1. **Escolher B executa uma decisão que o contrato registrou como A.** A R9 (1849) e a entrega anterior (docblock da migration) afirmam `PC-3 = A`. Implementar gravação seria **alterar unilateralmente** o estado ratificado — exatamente o que o encargo proíbe no §"Não fazer".
2. **Escolher A contraria a SPEC.** A SPEC lista "Persistência do resultado em `quote_item_price_snapshots`" e "persistir o snapshot de preço". Entregar sem gravar seria decidir, por conta própria, que o requisito não vale.
3. **Inventar a resposta criaria um contrato de fato.** O `DEV-06` (217) já nomeou o custo disso: *"inventar o envelope criaria um contrato de fato que as telas do B2 herdariam, e desfazê-lo depois custaria compatibilidade"*. Como a "Resposta (Opção A)" está amarrada a "nenhum campo volátil" (`:332`), qualquer resposta compatível com B é, por definição, uma **forma nova** — e forma nova é contrato novo.

**Isto não é STOP técnico.** Nada falta em código: motor, resolução por id, persistência, catálogo de erros, permissão e escopo estão entregues e testados. Faltam **três parágrafos de decisão**. O precedente é o próprio `DEV-06`, que parou pelo mesmo motivo, e a observação dele vale aqui sem alteração: *"É exatamente o padrão que a F4-HTTP-01 já pagou uma vez neste produto — dez lacunas contratuais antes de uma linha de código."*

---

## §6. Decisão mínima necessária

Três decisões, nenhuma exigindo código para ser aprovada. Cabem em uma errata de §5.8.1 na ARQ-02, no mesmo formato da R9.

### D-1 — `PC-3` para a operação de preço (bloqueia tudo)

| Opção | O que a rota passa a ser | Consequências já conhecidas |
| --- | --- | --- |
| **(a) B ratificada — RECOMENDADA** | **grava** e devolve o registro; significado: *"o preço deste item está fechado"* | aceita linha **sem** `quote_item_id` até o orçamento nascer (`C-3`); repetição = **nova linha** (precedente §5.8:1813); `supersedes_id` continua **fora** do HTTP, logo o preço gravado **não é corrigível** por rota nesta fase (`DEV-08-P03`); auditoria `quote_item_price_snapshot.created` já existe |
| (b) A preservada | **calcula e devolve**, sem gravar; significado: *"quanto custaria pela política X"* | `quote_item_price_snapshots` continua vazia; a SPEC perde o item "Persistência" (correção de escopo a registrar); nenhuma das consequências 1–4 de L-1 aparece |

**Por que recomendo (a):** é a única leitura que satisfaz a SPEC como escrita, e a gravação é **prova**, não compromisso comercial — a linha carrega `cost_snapshot_id`, `pricing_policy_version_id`, markup com origem e os dois hashes, e §6.5 a torna imutável. O risco apontado pelo `DEV-06` (linhas órfãs) é real, mas **contido**: append-only, sem consumidor até o orçamento, e reversível por `is_active = 0` no escopo.

### D-2 — Contrato de resposta (depende de D-1)

| Se D-1 = | Status | Corpo | Campos |
| --- | --- | --- | --- |
| **(a) B** | **`201`** (registro criado — precedente `CB1-E17`, §5.8:1801) | `{ "data": {…}, "message": "Preço do item calculado e registrado." }` | **recomendado:** os **11** campos públicos do registro (`id`, `quote_item_cost_snapshot_id`, `pricing_policy_version_id`, `markup_percent`, `markup_source`, `total_price`, `unit_price`, `commercial_unit_price`, `policy_hash`, `price_hash`, `calculated_at`) — mesmo desenho do `CostSnapshotPresenter`; alternativa: os **17** de `PriceResult` **mais** `id` e `calculated_at` |
| (b) A | **`200`** | `{ "data": {…}, "message": "Preço do item calculado." }` | os **17** de `PriceResult`, exatamente como `DEV-06`:303-325 |

**O que a decisão precisa conter, em qualquer ramo:** (i) o status; (ii) se `id` e `calculated_at` são publicados — **incompatíveis com a regra "nenhum campo volátil"** (`DEV-06`:332), que por isso precisa ser explicitamente revogada no ramo B; (iii) se `message` existe.

### D-3 — Repetição da chamada (só se D-1 = a)

| Opção | Efeito | Custo |
| --- | --- | --- |
| **nova linha por chamada — RECOMENDADA** | duas chamadas idênticas ⇒ duas linhas com o mesmo `price_hash` | nenhum código novo; é o precedente do custo (§5.8:1813, `T-PC-09`) |
| recusar repetição | exigiria recusa nova (`409`/`422`) | **não** existe código em §11.5 para isso ⇒ criar código contratual novo, fora do escopo desta fase |

**Decisão mínima, em uma linha:** `D-1 = (a)`, `D-2 = 201 com os 11 campos públicos do registro + message`, `D-3 = nova linha por chamada` — e a fase executa integralmente o §11. Se o Gerente preferir **não criar contrato novo**, `D-1 = (b)` + `D-2 = 200 com os 17 campos` entrega a rota **sem** persistência e suspende o item "Persistência" da SPEC.

---

## §7. Contenção — o que **não** foi feito

| Item | Situação | Prova |
| --- | --- | --- |
| Rotas | **nenhuma** criada; a API comercial continua com **19** rotas | `php artisan route:list --path=api/v1/commercial` → `Showing [19] routes` |
| `Routes/api.php` | **não** editado nesta fase | `git status` marca `M` no arquivo, herdado do `DEV-07`; nenhuma escrita desta fase |
| Controllers / Requests / Presenters | **nenhum** arquivo criado | `ls` dos três diretórios: só os 7/24/7 pré-existentes |
| Serviços de precificação | **intocados** — `PricingService` e `QuoteItemPriceSnapshotService` sem edição | `git status` os lista como `??` (herdado da F6-A) |
| Migrations | **nenhuma** criada ou aplicada; nenhum `php artisan migrate` executado | `migrations-core` inalterado |
| `frontend/` | **intocado** | nenhum arquivo aberto ou escrito |
| Testes | **nenhum** criado ou alterado | não há comportamento novo a cobrir |
| Suítes / build | **não executados** — nada executável mudou | §8 |
| Banco de dados | **nenhuma** escrita; nenhuma consulta foi necessária | medições por `route:list`, `grep`, `ls`, `git status` |
| Arquivos PHP | **nenhum** com `mtime` desta fase — os 9 tocados hoje são do `DEV-07` (12:13–13:03), anteriores a este relatório (14:07) | `stat -f '%Sm %N'` nos 9 arquivos + no relatório |
| Commit / push / deploy | **não executados** | `HEAD` intacto |
| `DEV-09` | **não iniciado** | — |

---

## §8. Validação executada nesta fase

| Comando | Resultado medido |
| --- | --- |
| `php artisan route:list --path=api/v1/commercial` | **19** rotas; `GET cost-snapshots/{id}` presente; **nenhuma** usa o escopo exato `commercial.pricing`; **nenhuma** `…/price` (contagem de linhas com `price` no path: **0**). As **7** rotas de `pricing-policies` usam o escopo **distinto** `commercial.pricing_policies` (`Routes/api.php:232-250`) |
| `grep -n 'cost-snapshots' backend/app/Modules/Commercial/Routes/api.php` | `:156` (`POST …/configurations/{id}/cost-snapshots`) e `:171` (prefixo do `GET`) — nenhum `POST …/price` |
| `grep -rn 'commercial\.pricing[^_]' backend/{app,tests,database} \| grep -vc 'pricing_policies'` | **3** ocorrências: `BusinessDomainLegacyRemovalTest.php:77`, migration `:21` e `:68` — **zero** consumidores do escopo exato (o distinto `commercial.pricing_policies` tem **24**) |
| `grep -rn 'quote_item_id' backend/app backend/database/migrations-core` | **0** ocorrências ⇒ `C-3` continua aberto |
| `ls backend/app/Modules/Commercial/{Controllers,Requests,Presenters}` | 7 controllers, 24 requests, 7 presenters — **nenhum** de preço |
| `grep -n 'public const' PricingCodes.php` | **6** códigos + `STATUSES` + `MESSAGES` |
| `git status --porcelain \| wc -l` | **338** entradas: **337 herdadas** + **1** desta fase (este relatório, `??`) — ver `DEV-08-P05` |
| `php -l` | **não aplicável** — nenhum arquivo PHP escrito ou alterado |
| suítes (`infrastructure/tests/run-suites.sh suites`) | **não executadas** — nada executável mudou; rodar mediria o commit anterior |
| `tsc --noEmit` / `next build` | **não executados** — `frontend/` intocado |

---

## §9. Não escopo (confirmado ausente e assim mantido)

`DEV-09`; engine de precificação (não reescrita, não contornada); migrations (o escopo já existe); `frontend/`; **leitura** de preço (`GET`) — não há contrato de leitura aprovado e a SPEC só autoriza "caso já exista" ⇒ **não implementada**; listagem de snapshots de preço; `PUT`/`PATCH`/`DELETE`; `supersedes_id` e correção encadeada; `drift` de preço; `markup_percent` como parâmetro de entrada; qualquer imposição de "política vigente" ou de "política padrão".

---

## §10. Pendências abertas

| ID | Pendência | Estado |
| --- | --- | --- |
| `DEV-08-P01` | **`PC-3` (A × B)** para a operação de preço — decide se a rota grava | **BLOQUEIA A FASE** |
| `DEV-08-P02` | **Contrato de resposta** (status, envelope, campos, `message`) — depende de `P01` | **BLOQUEIA A FASE** |
| `DEV-08-P03` | Sem `supersedes_id`, preço gravado **não é corrigível** por rota; `resolveSuperseded()` usa `abort(404)` fora do envelope de §11.3 quando a correção existir | aberto por desenho |
| `DEV-08-P04` | `quote_item_id` inexistente: sob `D-1 = (a)` a linha nasce **órfã** do orçamento (`C-3` do `DEV-06`) | aberto |
| `DEV-08-P05` | Árvore com **337** entradas não commitadas — o commit desta fase, quando houver, precisa ser separado | aberto |
| `DEV-08-P06` | Sem contrato de leitura de preço (`GET`), o valor gravado só é legível por SQL | aberto |

---

## §11. Plano de execução pronto para rodar (após `D-1`/`D-2`/`D-3`)

Vale para `D-1 = (a)`; no ramo `(b)`, o passo 5 perde a gravação e o status vira `200`.

| # | Passo | Arquivo | Verificação |
| --- | --- | --- | --- |
| 1 | `StorePriceSnapshotRequest`: corpo fechado em `pricing_policy_version_id` (`required`, `integer`, `gt:0`), `ACCEPTED_KEYS`/`REJECTED_KEYS` com mensagem própria para `quantity`, `markup_percent`, `price`, `company_id`, `supersedes_id`; chave desconhecida ⇒ `422` sem `code` | `Requests/StorePriceSnapshotRequest.php` | teste de payload fechado |
| 2 | `PriceSnapshotPresenter`: campos de `D-2`, todos como **string** na escala da coluna, nunca `Model::toArray()` | `Presenters/PriceSnapshotPresenter.php` | teste de forma |
| 3 | `PriceSnapshotController@store`: `company_id` do contexto, `user_id` do ator, `freeze()` **uma** vez; `PricingException` **não** é capturada (renderiza sozinha) | `Controllers/PriceSnapshotController.php` | cada `pricing.*` com seu status |
| 4 | Rota `Route::post('/{id}/price', …)->whereNumber('id')` sob o prefixo `api/v1/commercial/cost-snapshots`, com `module.permission:commercial.pricing,create` e a pilha de §5.1 | `Routes/api.php` | `route:list` → **20** rotas |
| 5 | Persistência e auditoria: **nenhuma** linha de código nova — `freeze()` já grava e audita | — | 1 linha por chamada em `quote_item_price_snapshots` |
| 6 | Testes de feature: sucesso com o preço do homologado; snapshot bloqueado por D-2 ⇒ `422 pricing.cost_unavailable` **sem** gravar e **com** `calculation_blockers`; versão inexistente/de outra empresa ⇒ `404 pricing.policy_not_found`; snapshot de outra empresa ⇒ `422 pricing.cost_unavailable`; versão sem markup padrão e item sem override ⇒ `422 pricing.policy_incomplete`; corpo sem `pricing_policy_version_id` ⇒ `422` de validação **sem** `code` (campo obrigatório; `pricing.policy_missing` segue como guarda do serviço para `null`, `PricingService.php:170-172`, inalcançável por esta rota); sem permissão ⇒ `403`; chave desconhecida (`quantity`, `markup_percent`, `company_id`, `supersedes_id`) ⇒ `422` **sem** `code`; repetição ⇒ 2 linhas (`D-3`) | `tests/Feature/PriceSnapshotHttpTest.php` | testes direcionados |
| 7 | Regressão: suíte oficial **uma** vez + `php -l` nos arquivos novos | — | `run-suites.sh suites` |

---

## §12. Declarações

1. **Nenhuma linha de código de produção foi escrita, alterada ou removida** nesta fase; nenhum teste, migration, seeder, rota, presenter ou configuração.
2. **`frontend/` não foi tocado**; nenhum build ou `tsc` executado.
3. **Nenhuma interpretação própria** de corpo, resposta, persistência ou erros foi adotada: a fase parou no §6 do encargo.
4. **O `DEV-09` não foi iniciado.**
5. **Sem commit, push ou deploy.**
6. O estado do banco **não** foi alterado; as medições registradas vêm de leitura de código, `route:list`, `grep`, `ls` e `git status`.
7. **Único artefato produzido:** este relatório.

