# GRAF-COM-B2-DEV-06 — primeira operação HTTP de preço (`PricingService::quote()`)

**Relatório de entrega — STOP técnico (implementação não iniciada)**

| Campo | Valor |
| --- | --- |
| SPEC | `GRAF-COM-B2-DEV-06` — expor `PricingService::quote()` por HTTP como primeira operação de preço |
| Produto | GPROS Gráfica (`02-products/gpros-grafica`) |
| Contrato de referência | `docs/reports/GRAF-COM-B1-ARQ-02.md` — revisão **R8** (índice de decisões) |
| Fases anteriores | F1–F5 concluídas · F6-A (motor de preço) verde · F6-B (`CB1-E12`…`CB1-E16`) verde · B2-DEV-01…DEV-05 concluídas |
| Data | 20 de novembro de 2026 |
| Natureza desta entrega | **documento único** — nenhum arquivo de produto, teste, migration, dependência, configuração ou `frontend/` alterado |
| Veredito | **STOP TÉCNICO** — a operação **não** é autorizada pelo contrato aprovado e **não** possui insumo alcançável por HTTP |
| Fase seguinte | bloqueada até decisão do Gerente sobre **PC-1/PC-2/PC-3** (§7) |

---

## §1. Veredito

**A primeira operação HTTP de preço não foi implementada.** O encargo era explícito: implementar apenas *se* o contrato aprovado permitisse a operação **independente de um orçamento/itens de orçamento persistidos**; caso contrário, **STOP** com a dependência técnica documentada e a menor proposta de contrato capaz de liberar a fase.

O contrato **não permite**, e a razão não é editorial: ela está medida no código e no banco. A operação de preço tem **um único insumo legítimo** — uma linha de `quote_item_cost_snapshots` — e **não existe nenhum caminho HTTP que produza essa linha**. Não é uma camada faltando: são **duas** (`F5-HTTP` do snapshot de custo **e** a operação de preço), e a segunda depende da primeira. Publicar a segunda sozinha exigiria escolher, por conta da engenharia, quatro coisas que o contrato não decide: **qual insumo**, **qual escopo de permissão**, **qual persistência** e **qual formato de resposta**.

O que foi entregue nesta fase é o **diagnóstico fechado** e a **menor proposta de contrato** que libera a implementação sem inventar regra (§7), com plano de execução pronto para rodar (§8).

### 1.1 Medições de contenção

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Nenhum arquivo de código tocado nesta rodada | `find backend frontend -newermt '2026-11-20 00:00' -type f \| wc -l` | **0** |
| Rotas comerciais publicadas | `php artisan route:list --path=api/v1/commercial` | **17** — nenhuma de snapshot, nenhuma de preço (§3.2) |
| `PricingService` alcançável por produção | `grep -rn 'PricingService' backend/app` | **15** linhas: **1** declaração, **1** injeção real (`QuoteItemPriceSnapshotService:51`, que **não** tem chamador de produção) e **13** menções em docblock |
| Consumidor de `QuoteItemCostSnapshotService` | `grep -rln 'QuoteItemCostSnapshotService' backend/app` | **nenhum** — os 2 arquivos externos (`CompositionHasher`, `CompositionAssembler`) só a citam em docblock |
| Snapshots de custo existentes no DEV | `SELECT COUNT(*) FROM quote_item_cost_snapshots` | **0** (com **14** configurações criadas) |
| `git status --porcelain` | contagem | **329** entradas = **328 herdadas** + **1** desta entrega (este relatório); `backend`/`frontend` = **84** (**35** `M` + **49** `??`), todas herdadas (§11) |

Nenhuma suíte foi executada — nada executável mudou. Nenhum `INSERT`/`UPDATE`/`DELETE` foi emitido: as consultas ao banco de desenvolvimento foram **somente leitura** (§9.3).

---

## §2. O que a SPEC pede e o que a SPEC condiciona

| Item do encargo | Situação |
| --- | --- |
| Expor `PricingService::quote()` por HTTP | **não feito** — bloqueado (§4) |
| Implementar **somente** se o contrato permitir a operação **independente** de orçamento/itens de orçamento persistidos | **condição reprovada** — a operação **é** definida sobre snapshots de item de orçamento (D-1/D-2, §4) |
| Caso contrário: **STOP** com dependência técnica concreta | **feito** — §4 (seis dependências medidas) |
| Menor proposta de contrato para liberar | **feito** — §7 (`PC-1`…`PC-4`) |
| Sem alteração de código, migration, permissão, `frontend/`, commit | **cumprido** — §10/§11 |

**[FATO]** A condição não é uma formalidade do encargo: é a fronteira que o próprio contrato desenha em §7.1 — o B1 entrega o **mecanismo**, e a `R7-02` separa **motor** (F6-A) de **configuração operacional** (F6-B) justamente porque uma coisa não substitui a outra. A "primeira operação HTTP de preço" cai no vão entre F6-A (pronta) e o consumo comercial do preço (orçamento, B2/B3), e o contrato **nunca** definiu esse vão.

---

## §3. Estado medido

### 3.1 Código — o motor está pronto e é de qualidade

| Peça | Arquivo | O que já entrega |
| --- | --- | --- |
| Motor | `backend/app/Modules/Commercial/Services/PricingService.php` | `quote()` (:85) puro sobre `(QuoteItemCostSnapshot, PricingPolicyVersion)`; `quoteForCompany()` (:158) resolve os dois por id com `forCompany` |
| Resultado | `.../Support/Pricing/PriceResult.php` | **17** propriedades `readonly`; **15** chaves canônicas de `price_hash` (`HASH_PAYLOAD_KEYS`) |
| Erros | `.../Support/Pricing/PricingException.php` | herda `ValidationException`, carrega `pricing.*` + âncora e **já** tem `render()` no envelope §11.3 |
| Catálogo | `.../Support/Pricing/PricingCodes.php` | **6** códigos `pricing.*` com `status` por código |
| Mecânica | `.../Support/Pricing/PricingMechanism.php` | `HALF_UP`, escala 2, moeda, versão do algoritmo — sem literal de negócio no serviço |
| Persistência | `.../Services/QuoteItemPriceSnapshotService.php` | `freeze()` (:65) chama `quoteForCompany()` **uma** vez, grava append-only com auditoria e `supersedes_id` |
| Insumo | `.../Services/QuoteItemCostSnapshotService.php` | congela o custo da configuração e é a **única** origem de `cost_snapshot_id` |

**[FATO] A camada de preço é uma ilha de duas pontas.** `PricingService` só é instanciado por `QuoteItemPriceSnapshotService`; `QuoteItemPriceSnapshotService` não é chamado por **nenhum** controller, rota ou job; `QuoteItemCostSnapshotService` idem — as menções em `backend/app` são docblocks. Traduzindo: **nada em produção consegue produzir o preço hoje**, e o motivo não é falta de código de preço, é falta do **elo anterior**.

| Cobertura existente | Testes |
| --- | --- |
| `backend/tests/Feature/PricingEngineTest.php` | **9** testes (fórmula, arredondamento único, hashes, determinismo, semântica de quantidade) |
| `backend/tests/Feature/QuoteItemPriceSnapshotTest.php` | **5** testes (append-only, `supersedes_id`, auditoria, recusa) |
| `backend/tests/Support/BuildsPricingFixtures.php` | fixture de política e de snapshot de custo |
| `backend/tests/Feature/PricingPolicyHttpTest.php` | superfície F6-B (`CB1-E12`…`CB1-E16`) |

Ou seja: o **motor** tem prova; o que não tem prova — porque não tem contrato — é a **rota de preço**.

### 3.2 Rotas — 17 URIs comerciais, nenhuma de snapshot, nenhuma de preço

```
GET    /api/v1/commercial/configurations                 POST  /api/v1/commercial/configurations
GET    /api/v1/commercial/configurations/options         GET   /api/v1/commercial/configurations/permissions
GET    /api/v1/commercial/configurations/{id}            PUT   /api/v1/commercial/configurations/{id}
POST   /api/v1/commercial/configurations/{id}/copy       POST  /api/v1/commercial/configurations/{id}/preview
GET    /api/v1/commercial/cost-rules                     POST  /api/v1/commercial/cost-rules
PUT    /api/v1/commercial/cost-rules/{id}                PATCH /api/v1/commercial/cost-rules/{id}/status
GET    /api/v1/commercial/pricing-policies               POST  /api/v1/commercial/pricing-policies
GET    /api/v1/commercial/pricing-policies/permissions   GET   /api/v1/commercial/pricing-policies/{id}
POST   /api/v1/commercial/pricing-policies/{id}/versions
```

| Ausência medida | Consequência |
| --- | --- |
| rota de `cost-snapshots` (criar/ler) | o insumo do preço **não** é obtenível por HTTP (§4.1) |
| rota de preço | é exatamente o que a SPEC pediria — e o contrato não descreve (§4.3) |
| rota de orçamento/itens de orçamento | não existe entidade de orçamento (§4.2) |

### 3.3 Banco de desenvolvimento — custo existe, insumo de preço não

```sql
SELECT (SELECT COUNT(*) FROM pricing_policies)             AS policies,            -- 2
       (SELECT COUNT(*) FROM pricing_policy_versions)      AS versions,            -- 3
       (SELECT COUNT(*) FROM pricing_policy_item_markups)  AS markups,             -- 0
       (SELECT COUNT(*) FROM quote_item_configurations)    AS configurations,      -- 14
       (SELECT COUNT(*) FROM quote_item_cost_snapshots)    AS cost_snapshots,      -- 0
       (SELECT COUNT(*) FROM quote_item_price_snapshots)   AS price_snapshots,     -- 0
       (SELECT COUNT(*) FROM materials
         WHERE reference_cost IS NULL OR reference_cost = 0) AS materials_sem_custo, -- 0
       (SELECT COUNT(*) FROM materials)                    AS materials;           -- 5
```

| Leitura | Interpretação |
| --- | --- |
| **2** políticas e **3** versões | o gate **H3** tem configuração **real** (DEV-05) — não é fixture |
| **14** configurações | há itens configurados à espera de custo e de preço |
| **0** snapshots de custo | **o insumo do preço não existe**, apesar de 14 configurações |
| **0** snapshots de preço | a tabela de destino está vazia e sem produtor |
| **0** materiais sem custo | **H2** está desimpedido por dado — o bloqueio desta fase **não** é D-2/`E-01` |
| **0** overrides de markup | a política real usa só `default_markup_percent` (caso `policy_default`) |

Colunas conferidas:

| Tabela | Colunas |
| --- | --- |
| `quote_item_configurations` | `id company_id catalog_item_id technical_sheet_version_id status width_m height_m linked_to_quote_item created_by updated_by archived_at created_at updated_at` |
| `quote_item_price_snapshots` | `id company_id quote_item_cost_snapshot_id pricing_policy_version_id markup_percent markup_source total_price unit_price commercial_unit_price policy_hash price_hash calculated_at created_by supersedes_id created_at` |

| Fato | Detalhe |
| --- | --- |
| `linked_to_quote_item` existe, o orçamento **não** | a coluna é um **booleano sem FK**; em `backend/app` só é escrita como `false` (`ItemConfigurationService:160/425`) e só é `true` em teste (`ItemConfigurationServiceTest:75`); ela serve para **travar** a configuração (`ItemConfigurationService:961-962` → `configuration.linked_to_quote_item`) |
| `quote_item_price_snapshots` sem `quote_item_id` | não há vínculo persistido com item de orçamento; as FKs vão para o snapshot de **custo** e para a versão de política, mais `supersedes_id` |
| Não existe tabela de orçamento | varredura de `information_schema.tables` por `quote%`/`%orcament%` retorna apenas as **4** tabelas `quote_item_*` |

### 3.4 Contrato — o que a ARQ-02 diz e o que ela **não** diz

| Linha | Texto | O que estabelece |
| --- | --- | --- |
| §6.1 (1798) | o snapshot de custo é escrito "no vínculo configuração → item de orçamento (B2)" | o insumo do preço nasce **no item de orçamento** |
| §6.4 (1895) | `drift` do snapshot: "exposição HTTP adiada para o B2 (`P-B1-18`)" | exposição HTTP do snapshot é **pendência aberta**, não contrato |
| §6.5 (1919-1922) | append-only; correção por `supersedes_id`; "quem lê: orçamento (B2) e aprovação (B3) leem **o snapshot**"; auditoria com `origin` | o preço é consumido **pelo orçamento**, via snapshot |
| §6.3.2 (1875) | `price_hash` reprodutível "a partir do registro gravado" | a prova do preço pressupõe **registro** |
| §5.4 (1480) | `preview` da configuração: "Sem preço — não há `price`, `margin`, `discount`, `total_with_tax`" | o preview **não** é a operação de preço |
| §5.7 (1773) | a superfície de `pricing_policies` termina em `CB1-E16`; "precificar item" **não** está na lista | **não existe** rota de preço no contrato |
| §5.7 (1784) | "para a tela do gestor no B2 (`P-B1-23`)" | a tela do gestor é a de **política**, não a de preço |
| §4.12.2 (1098c) | "o endpoint que precificar … **não** aceita quantidade e **não** recalcula custo" | afirma a **forma** de um endpoint que **não** define |

**[FATO]** A ARQ-02 fala da operação de preço **como se ela existisse** (1098) e, ao mesmo tempo, **não** a inclui na superfície (§5.7). Essa é a contradição **C-1** (§6) e é a razão de o STOP ser contratual, não técnico.

---

## §4. As seis dependências medidas

### D-1 — O insumo do preço não é obtenível por HTTP

| Fato | Evidência |
| --- | --- |
| `quote()` recebe `QuoteItemCostSnapshot` **já persistido** | `PricingService:85-94`; `quoteForCompany:158` faz `QuoteItemCostSnapshot::forCompany()->find($costSnapshotId)` |
| Não há rota que crie esse snapshot | 17 URIs comerciais (§3.2); `grep -rn 'QuoteItemCostSnapshotService' backend/app` → **0** chamadores de produção |
| O DEV tem **14** configurações e **0** snapshots de custo | §3.3 |
| O contrato **adia** a exposição HTTP do snapshot para o B2, **sem** defini-la | §6.4 / `P-B1-18` (linhas 1893-1895) |

**Por que bloqueia:** sem snapshot não há preço. Um endpoint de preço teria de **aceitar o custo** — `totals.total`, `base_quantity`, `base_unit`, `commercial_factor`, `cost_hash`, `composition_hash` —, ou seja, aceitar do cliente exatamente os números que o preço deve **provar**. Isso destrói a propriedade central de §6.3.2 ("reprodutível a partir do registro gravado") e permitiria ao chamador escolher o próprio custo. É a pior forma de implementar a fase.

### D-2 — A entidade de orçamento não existe, e o contrato a nomeia como origem do snapshot

| O contrato diz | O que existe no código |
| --- | --- |
| §6.1:1798 — snapshot de custo é gravado "no vínculo configuração → **item de orçamento** (B2)" | nenhuma tabela `quotes`/`quote_items`; **4** tabelas `quote_item_*` e nenhum model `Quote` |
| §6.5:1921 — "orçamento (B2) e aprovação (B3) leem **o snapshot**" | `quote_item_price_snapshots` sem `quote_item_id`; FK só para snapshot de custo + versão de política + `supersedes_id` |
| §6.2:1810 — `quote_item_configuration_id` como "origem" | coluna `linked_to_quote_item` é **booleano sem FK**, escrita somente como `false` em produção (`ItemConfigurationService:160/425`) |

**Por que bloqueia:** o contrato define **quando** o insumo nasce (o vínculo com o item de orçamento) e esse "quando" **não tem onde acontecer**. Implementar a operação de preço antes do orçamento significaria escolher *outro* momento de congelamento — decisão de contrato, não de engenharia.

### D-3 — O contrato HTTP da operação de preço não existe

| O que existe | O que **não** existe |
| --- | --- |
| forma do payload (§4.12.2:1098c: "não aceita quantidade e não recalcula custo") | rota, método, permissão, payload, envelope de resposta, status codes, idempotência, semântica de persistência |
| erros (`6` códigos `pricing.*` com `status` e âncora em §11.5) | a linha que declara **qual** recurso é o sujeito da rota (snapshot? configuração? política?) |
| isolamento decidido (§5.7:1781: versão de outra empresa no cálculo ⇒ `404 pricing.policy_not_found`) | a decisão de **quem** pode calcular (escopo de permissão) |

**[FATO]** §5.7:1773 enumera explicitamente o que **não** existe e inclui "rota de 'precificar item'". O contrato, portanto, **não autoriza** esta fase — e a omissão é deliberada: F6-B fechou em `CB1-E16`, e precificar item pertence ao consumo comercial (B2/B3), que ainda não tem contrato.

### D-4 — Não existe escopo de permissão para formar preço

| Medição | Resultado |
| --- | --- |
| Escopos comerciais provisionados | **7**: `commercial`, `commercial.catalog`, `commercial.categories`, `commercial.configurations`, `commercial.cost_rules`, `commercial.customers`, `commercial.pricing_policies` |
| Escopo de preço/orçamento | **nenhum** — não há `commercial.pricing`, `commercial.quotes` nem equivalente |
| Mecanismo para criar escopo | migration de provisionamento (**R-1**, §9.6), como `M-C` fez para `pricing_policies` |

**Por que bloqueia:** escolher entre (a) criar escopo novo por migration, (b) reusar `commercial.pricing_policies,*` ou (c) reusar `commercial.configurations,*` **muda o modelo de autorização do produto**. É exatamente o tipo de decisão que a `R7-02` colocou sob o Gerente — e criar escopo por conta própria violaria o fluxo de provisionamento homologado (F3 / M-A / M-B).

### D-5 — A decisão de persistir não está tomada

| Fato | Consequência |
| --- | --- |
| `QuoteItemPriceSnapshotService::freeze()` existe, é append-only e é testado — mas **não é chamado** por ninguém | persistir o preço é possível tecnicamente, não contratualmente |
| §6.5 1919-1922 manda ler o **snapshot**, com auditoria e correção por `supersedes_id` | o consumo legítimo do preço é **pelo orçamento** |
| Nada define o que acontece em **duas** chamadas seguidas | persistir sem orçamento criaria N linhas órfãs para o mesmo preço; não persistir deixa a tabela sem produtor (hoje **0** linhas) |
| O encargo proíbe persistir sem exigência expressa do contrato | persistir sem decisão seria violação direta do encargo |

**Por que bloqueia:** "calcular" e "gravar" são atos diferentes, com contratos diferentes. A fase não pode escolher por conta própria qual dos dois está entregando.

### D-6 — O contrato de resposta não existe

| Ambiguidade | Por que não é trivial |
| --- | --- |
| **quais** dos **17** campos de `PriceResult` saem no JSON | os hashes são prova e podem ser expostos; mas publicar `commercial_unit_price` como número "de venda" colide com ARQ-02 §7.2 (nenhum rótulo de preço sobre derivado informativo) |
| envelope | os recursos comerciais existentes respondem `{data: …}` (presenters) e os erros `{message, code, errors}`; o preço não é recurso persistido, então `data` pode não ser a forma correta |
| status de sucesso | `200` (cálculo) × `201` (registro criado) — depende de **D-5** |
| idempotência | `T-PZ-03` prova determinismo do **número**; nada diz sobre repetição da **chamada** |
| escalas na serialização | `total_price` 2 casas, `unit_price` 6, quantidade 4/6 (`PricingMechanism`) — não há decisão sobre string × número no JSON |

**Por que bloqueia:** inventar o envelope criaria um contrato de fato que as telas do B2 herdariam, e desfazê-lo depois custaria compatibilidade. A fase inteira depende de uma decisão de contrato de poucas linhas (§7, `PC-2`/`PC-3`).

### 4.7 O que **não** é bloqueio (para não diagnosticar errado)

| Item | Situação medida |
| --- | --- |
| Motor de preço | **pronto** — `PricingService`, `PriceResult`, `PricingCodes`, `PricingMechanism`, `PricingException::render()` |
| Prova do motor | **verde** — `PricingEngineTest` (9), `QuoteItemPriceSnapshotTest` (5) |
| Política real (H3) | **existe** — 2 políticas, 3 versões no DEV (DEV-05) |
| Custo real (H2) | **desimpedido** — 5 materiais, **0** sem custo (§3.3) |
| Permissão de política | **provisionada** — `commercial.pricing_policies` (F6-B) |
| Proposta de UX do B2 | **corrobora o STOP por escrito**: `GRAF-COM-B2-UX-01` §9 (linha 781) declara o bloco de formação de preço "**não implementável nesta fase** … a rota de precificação não existe (`P-B1-18`) e o orçamento não existe (sem tabela `quotes`, sem página)" |
| Frontend | irrelevante aqui: a fase é backend; `D-UX-01` (menu comercial) segue aberto e **não** afeta API |
| Banco/migration | nada a migrar: as tabelas de snapshot **já existem** desde F5 |

**Conclusão do §4:** o bloqueio é **contratual e de sequência** — falta decidir a superfície e falta o elo de montante (snapshot de custo / orçamento). Nenhuma das seis dependências se resolve escrevendo código "óbvio".

---

## §5. Contradições internas encontradas

| ID | Contradição | Onde | Consequência para esta fase |
| --- | --- | --- | --- |
| **C-1** | a ARQ-02 descreve a **forma** do endpoint de preço ("não aceita quantidade e não recalcula custo") e, na mesma revisão, declara que "rota de precificar item" **não existe** | 1098c × 1773 | o contrato acredita ter um endpoint que não tem: qualquer implementação "conforme 1098" seria invenção |
| **C-2** | a exposição HTTP do snapshot de custo é adiada para o B2 "quando houver consumidor" — e o **consumidor declarado** do snapshot é justamente o preço | 1895 × 1921 × 1098c | circularidade: a fase que consome o snapshot é a mesma que precisa dele exposto; sem ordem, nenhuma começa |
| **C-3** | o snapshot nasce "no vínculo configuração → item de orçamento", mas não há entidade de orçamento nem coluna de vínculo no snapshot de preço | 1798 × 1810 × `quote_item_price_snapshots` (sem `quote_item_id`) | o "quando" contratual não é representável no banco: falta schema, não código |
| **C-4** | `linked_to_quote_item` existe como se o orçamento existisse (e trava a configuração), mas nada em produção a torna `true` | `ItemConfigurationService:961` × `:160/425` | o produto já **cobra** uma trava cujo gatilho não existe: ou o orçamento chega, ou a coluna é prematura |

**[RECOMENDAÇÃO]** C-1 e C-2 se resolvem na mesma errata (R9) e devem ser decididos juntos: **expor o snapshot** e **definir a operação de preço** na mesma revisão, na ordem snapshot → preço. C-3/C-4 só se resolvem com a fase do orçamento.

---

## §6. O que teria sido inventado se a fase prosseguisse

Este é o teste que justifica o STOP: para escrever o endpoint **hoje**, sem decisão, seria necessário **escolher oito coisas** que o contrato não decide — cada uma viraria contrato de fato, herdado por todas as telas e fases seguintes.

| # | Decisão inventada | Onde ela apareceria |
| --- | --- | --- |
| 1 | aceitar custo vindo do cliente (para contornar D-1) | payload da rota; destrói `cost_hash` como prova |
| 2 | congelar o custo em nome do chamador, sem orçamento (para contornar D-1/D-2) | `quote_item_cost_snapshots` com `quote_item_configuration_id` e sem vínculo |
| 3 | o sujeito da rota (configuração × snapshot × versão de política) | URL e semântica de autorização |
| 4 | o escopo de permissão (novo × reuso) | `Modules/Commercial/Routes/api.php` + provisionamento |
| 5 | persistir × não persistir o preço | `QuoteItemPriceSnapshotService` no fluxo; `0` → N linhas |
| 6 | `200` × `201`, com ou sem `data` | contrato de resposta consumido pela tela |
| 7 | quais dos **17** campos de `PriceResult` são públicos | presenter/JSON; risco de publicar derivado como preço de venda |
| 8 | idempotência de repetição | semântica de "recalcular ao salvar a mesma linha" |

**[FATO]** Nenhuma dessas escolhas é reversível de graça: (4) exige migration de provisionamento, (5) exige decisão de auditoria, (6)/(7) criam expectativa de consumidor. É exatamente o padrão que a F4-HTTP-01 já pagou uma vez neste produto — dez lacunas contratuais antes de uma linha de código.

---

## §7. Menor proposta de contrato para liberar a fase

Quatro decisões. Nenhuma delas exige escrever código para ser aprovada, e todas cabem em **uma** errata da ARQ-02 (R9). A recomendação está marcada; a alternativa fica registrada para que o Gerente possa escolher com o custo à vista.

### PC-1 — Superfície do custo congelado (`F5-HTTP`) — **pré-requisito de tudo**

| Item | Proposta mínima |
| --- | --- |
| Rotas | `POST /api/v1/commercial/configurations/{id}/cost-snapshots` e `GET /api/v1/commercial/cost-snapshots/{id}` |
| Permissão | `commercial.configurations,update` no `POST` (congelar custo **muda** o estado comercial do item) e `,view` no `GET` |
| Payload | `{ "quantity": "1000.5000" }` — string decimal, 4 casas, `> 0`; whitelist fechada (nada de `company_id`, `totals`, `unit_cost`) |
| Resposta | `201` `{ "data": { "id", "quote_item_configuration_id", "technical_sheet_version_id", "quantity", "result", "cost_hash", "composition_hash", "calculated_at" } }`; `GET` `200` com o mesmo `data` |
| Erros | reusa o que já existe: `404 configuration.not_found`, `409 version.not_active`, `422` com os **15** códigos de R-16 em `calculation_blockers` (motor), `403` de permissão |
| Imutabilidade | append-only: **sem** `PUT`/`DELETE`; correção = novo snapshot (`QuoteItemCostSnapshotService` já garante) |
| Migrations | **nenhuma** — `quote_item_cost_snapshots` existe desde F5, com `result`, `cost_hash`, `composition_hash` |

| Alternativa | Por que **não** recomendar |
| --- | --- |
| rota sob a ficha técnica (`/technical-sheets/versions/{id}/cost-snapshots`) | cruza a fronteira de módulo: o domínio técnico não conhece item comercial (ARQ-02 §7.1) |
| deixar o preço criar o snapshot internamente | funde dois atos com contratos distintos (§4, D-1) e esconde o `cost_snapshot_id` que a prova exige |

**Libera:** D-1 e C-2. É a fase que o `P-B1-18` chama de "exposição HTTP adiada para o B2".

### PC-2 — A operação de preço

| Item | Proposta mínima |
| --- | --- |
| Rota | `POST /api/v1/commercial/cost-snapshots/{id}/price` — o **sujeito** é o custo congelado, porque o preço é função de `(custo congelado, versão de política)` |
| Payload | `{ "pricing_policy_version_id": 3 }` — **obrigatório** e explícito (§4.12.1 proíbe "a vigente"); **não** aceita `quantity`, `markup_percent`, `price`, `company_id`; chave desconhecida ⇒ `422` sem `code` |
| Resposta (Opção A) | `200` com `{ "data": { … } }` contendo **exatamente** os campos públicos listados abaixo |
| Erros | os **6** `pricing.*` já mapeados por `PricingException::render()`: `policy_missing` 422 · `policy_incomplete` 422 · `policy_not_found` 404 · `cost_unavailable` 422 · `invalid_result` 500 · (`policy_version_invalid` só na **escrita** da política); mais `403` de permissão e `404 configuration.not_found` **nunca** aparece aqui |
| Isolamento | snapshot de outra empresa ⇒ `422 pricing.cost_unavailable` ancorado em `cost_snapshot_id`; versão de outra empresa ⇒ `404 pricing.policy_not_found` — **ambos já implementados** em `quoteForCompany:160-180`, sem uma linha de tradução nova |
| Idempotência | não há chave: a mesma dupla `(snapshot, versão)` devolve o **mesmo** `price_hash` (`T-PZ-03`), por construção |
| Contrato de resposta | ver `PC-3` e o bloco abaixo |

Campos públicos propostos (17 = todos os de `PriceResult`, todos os decimais como **string** na escala do domínio):

```json
{ "data": {
    "cost_snapshot_id": 12,
    "pricing_policy_version_id": 3,
    "base_quantity": "1000.0000",
    "base_unit": "unidade",
    "commercial_factor": "1.000000",
    "markup_percent": "30.0000",
    "markup_source": "policy_default",
    "total_price": "1234.56",
    "unit_price": "1.234560",
    "commercial_unit_price": "1234.560000",
    "currency": "BRL",
    "rounding_mode": "half_up",
    "rounding_scale": 2,
    "cost_hash": "…",
    "composition_hash": "…",
    "policy_hash": "…",
    "price_hash": "…"
} }
```

| Regra do bloco | Por que |
| --- | --- |
| `total_price` é o **único** autoritativo | §4.12.2; `unit_price`/`commercial_unit_price` são derivados informativos (6 casas) e **não** entram no hash |
| `markup_source` explícito | o mesmo `0.0000` pode vir de override legítimo (§6.3.2) |
| os **quatro** hashes expostos | são a prova do número; sem eles o B3 não audita |
| nenhum campo volátil | `calculated_at`/`request_id` fora: o preço é determinístico |

| Permissão — opções | Custo | Efeito |
| --- | --- | --- |
| (a) escopo novo `commercial.pricing` (migration R-1) | +1 migration, +2 constantes, +1 concessão ao gestor | separa "configurar política" de "formar preço" — o modelo definitivo |
| (b) reusar `commercial.pricing_policies,view` | **zero** migration | quem vê a política pode calcular com ela; dá transparência de markup ao vendedor — é decisão de negócio, não técnica |
| (c) reusar `commercial.configurations,update` | zero migration | quem edita o item calcula o preço; não expõe a política, mas exige escrita para ler preço |

**[RECOMENDAÇÃO]** (b) **nesta fase**, com a nota explícita de que o escopo definitivo nasce junto do orçamento — é a opção que não cria escopo nem concede escrita para uma leitura, e é reversível com uma migration de provisionamento quando a tela do vendedor chegar. Se o Gerente preferir decidir o escopo definitivo **agora**, (a) é a escolha limpa e custa uma migration.

### PC-3 — Persistir ou não o preço

| Opção | O que é | Consequências | Recomendação |
| --- | --- | --- | --- |
| **A — cálculo** | não grava nada: devolve o `PriceResult` e os hashes | `quote_item_price_snapshots` continua **0** até o orçamento existir; nenhuma auditoria; o número **não** é "verdade do orçamento"; repetir a chamada não cria lixo | **RECOMENDADA** para a primeira operação |
| **B — registro** | grava via `QuoteItemPriceSnapshotService::freeze()` a cada chamada | cria linhas **sem** `quote_item_id` (a coluna não existe); duas chamadas = duas linhas para o mesmo preço; exige regra de `supersedes_id` e de idempotência; §6.5 diz que quem lê é o orçamento | só quando o item de orçamento existir |

**[DECISÃO NECESSÁRIA]** A diferença não é de implementação, é de **significado**: em A o endpoint é *"quanto custaria pela política X"*; em B é *"o preço deste item está fechado"*. O contrato (§6.5) só descreve B — e B não tem onde acontecer hoje (C-3). Por isso A é a única leitura de curto prazo que **não** contradiz o contrato: ela não cria o compromisso que §6.5 disciplina.

**[RECOMENDAÇÃO de copy]** se A for aprovada, a tela **não** pode chamar o número de "preço do orçamento" nem de "estimativa/provisório": `UX-01` §2.2 e §7.2 proíbem rótulo provisório. O rótulo correto é **"preço calculado pela política"**, com a versão da política visível.

### PC-4 — Orçamento (entidade) — **não bloqueia a operação em A**

| Item | Proposta | Por que fica para depois |
| --- | --- | --- |
| `quotes` | `id, company_id, status, customer_id?, number?, created_by/updated_by, timestamps` | o contrato não decide status, numeração, cliente nem ciclo de vida — inventar agora seria pior que esperar |
| `quote_items` | `id, quote_id, quote_item_configuration_id, sort, timestamps` | é o "vínculo configuração → item de orçamento" de §6.1:1798 |
| `quote_item_price_snapshots.quote_item_id` | FK nullable, adicionada na fase do orçamento | hoje a tabela não tem o vínculo (C-3) |
| `linked_to_quote_item` | passa a ter quem a torne `true` (C-4) | sem isso a trava de §5.5 é inalcançável |

**Libera:** D-2, C-3, C-4 e a Opção B de `PC-3`. **Não** é pré-requisito de `PC-1`/`PC-2` na Opção A.

### 7.5 Ordem recomendada de aprovação

| Ordem | Decisão | Sem ela |
| --- | --- | --- |
| 1º | **PC-1** (superfície do custo) | nada é implementável: sem insumo não há preço |
| 2º | **PC-3** (A × B) | define `200` × `201`, o envelope e o papel do endpoint |
| 3º | **PC-2** (rota + permissão) | define a URL e o escopo; (a) traz migration |
| 4º | **PC-4** (orçamento) | pode esperar, **exceto** se `PC-3 = B` |

---

## §8. Plano de execução pronto para rodar (após aprovação)

Sete passos, na ordem abaixo, com `PC-1` e `PC-3 = A` e `PC-2` na permissão (b) — o caminho de menor custo. Cada passo é verificável sozinho.

| # | Passo | Arquivos | Verificação |
| --- | --- | --- | --- |
| 1 | `StoreCostSnapshotRequest` | `Modules/Commercial/Requests/StoreCostSnapshotRequest.php` (`quantity`: string decimal, 4 casas, `> 0`; whitelist) | teste de request (422 sem `code`) |
| 2 | `CostSnapshotPresenter` | `Modules/Commercial/Presenters/CostSnapshotPresenter.php` (`id`, `quote_item_configuration_id`, `technical_sheet_version_id`, `quantity`, `result`, `cost_hash`, `composition_hash`, `calculated_at`) | teste de presenter |
| 3 | `CostSnapshotController` (`store`/`show`) | `Modules/Commercial/Controllers/CostSnapshotController.php`, reusando `QuoteItemCostSnapshotService` e `ItemConfigurationService::find` (404 por empresa) | `T-PC-01`…`T-PC-04` |
| 4 | Rotas | `Modules/Commercial/Routes/api.php` (2 linhas, `module.permission:commercial.configurations`) | `route:list` = **19** URIs |
| 5 | `PriceController::quote` | `Modules/Commercial/Controllers/PriceController.php` chamando `PricingService::quoteForCompany($companyId, $id, $policyVersionId)`; sem try/catch — `PricingException` já renderiza | `T-PZ-10`…`T-PZ-17` |
| 6 | Rota de preço | `Modules/Commercial/Routes/api.php` (1 linha, permissão aprovada em `PC-2`) | `route:list` = **20** URIs |
| 7 | Testes de fase | novo `tests/Feature/PriceHttpTest.php` | suíte oficial |

Casos de teste obrigatórios (12), com expectativa **externa**:

| ID | Caso | Espera |
| --- | --- | --- |
| `T-PC-01` | congelar custo de configuração própria | `201` + `cost_hash` presente + linha com `company_id` da empresa |
| `T-PC-02` | configuração de **outra** empresa | `404 configuration.not_found` |
| `T-PC-03` | versão da ficha não ativa | `409 version.not_active` (motor) |
| `T-PC-04` | D-2 (material sem custo) | `422` com `calculation_blockers[].code = material.zero_cost` |
| `T-PZ-10` | preço feliz com política real | `200`, `price_hash` de 64 hex, `total_price` com 2 casas |
| `T-PZ-11` | snapshot de outra empresa | `422 pricing.cost_unavailable` + âncora `cost_snapshot_id` |
| `T-PZ-12` | versão de política de outra empresa | `404 pricing.policy_not_found` |
| `T-PZ-13` | sem política utilizável | `422 pricing.policy_missing` |
| `T-PZ-14` | política sem default e sem override do item | `422 pricing.policy_incomplete` + âncora `markup_percent` |
| `T-PZ-15` | duas chamadas idênticas | mesmo `price_hash` (determinismo pela rota) |
| `T-PZ-16` | usuário sem permissão | `403`, **zero** efeito |
| `T-PZ-17` | higiene da Opção A | `SELECT COUNT(*) quote_item_price_snapshots` **igual** antes/depois |

**[RECOMENDAÇÃO]** `T-PZ-17` é o teste que **prova** a decisão `PC-3 = A`; sem ele, "não persiste" é promessa, não fato.

---

## §9. Validação desta entrega

### 9.1 O que foi executado

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Nenhum arquivo de código/teste tocado hoje | `find backend frontend -newermt '2026-11-20 00:00' -type f \| wc -l` | **0** |
| Rotas comerciais | `php artisan route:list --path=api/v1/commercial` | **17** URIs (§3.2), "Showing [17] routes" |
| Alcançabilidade do motor | `grep -rn 'PricingService' backend/app` | **15** linhas: **1** declaração + **1** injeção (`QuoteItemPriceSnapshotService:51`) + **13** docblocks; **0** chamadores de produção |
| Alcançabilidade do snapshot de custo | `grep -rln 'QuoteItemCostSnapshotService' backend/app` | **2** menções externas (`CompositionHasher`/`CompositionAssembler`, ambas docblock); **0** chamadores |
| Alcançabilidade do snapshot de preço | `grep -rn '->freeze(' backend/app` | **0** ocorrências |
| Migrations | `ls backend/database/migrations-core \| tail -1` | inalterado — **nenhuma** migration criada |
| Árvore de trabalho | `git status --porcelain` | **328** entradas, todas herdadas (§10) |

### 9.2 Nenhuma suíte executada — e por quê

Nenhum arquivo executável mudou nesta rodada; não há o que regredir. Rodar a suíte só produziria números já conhecidos (DEV-05) e daria a impressão falsa de validação de código novo.

### 9.3 Banco consultado somente para leitura

Todas as consultas (§3.3) foram `SELECT`/`SHOW COLUMNS` em `gpros_grafica_dev`, via `docker exec`. Nenhum `INSERT`, `UPDATE`, `DELETE` ou DDL. Nenhuma migration aplicada — nem no `dev`, nem no banco de testes.

---

## §10. Contenção

| Item | Estado |
| --- | --- |
| Código de produto (`backend/app`) | **intocado** |
| Testes (`backend/tests`) | **intocados** |
| Rotas | **nenhuma** criada ou alterada |
| Migrations | **nenhuma** criada ou aplicada |
| Permissões / provisionamento | **nenhum** escopo criado, **nenhuma** concessão |
| Frontend | **intocado** |
| Dependências (`composer.json`/`package.json`) | **intocadas** |
| Configuração/infraestrutura | **intocadas** |
| Build / suíte / CDP | **não executados** |
| Commit / push / deploy | **nenhum** |
| Árvore de trabalho | **329** entradas = **328** herdadas de fases anteriores + **1** desta fase (`docs/reports/GRAF-COM-B2-DEV-06-relatorio.md`); `backend`/`frontend` = **84** (**35** `M` + **49** `??`), nenhuma tocada hoje |

**[FATO]** O único artefato desta entrega é este relatório. A entrega é deliberadamente **um** arquivo: qualquer segundo arquivo (schema proposto, migration, rota) teria de ser justificado por uma decisão que ainda não existe.

---

## §11. Pendências

| ID | Pendência | Bloqueia | Responsável |
| --- | --- | --- | --- |
| **DEV-06-P01** | responder **PC-1**, **PC-3** e **PC-2** (§7) | **toda** a fase de preço por HTTP | Gerente |
| **DEV-06-P02** | errata **R9** da ARQ-02 para **C-1** (endpoint citado e inexistente) e **C-2** (circularidade snapshot ↔ preço) | rastreabilidade do contrato; o código pode ser feito, mas ficaria sem base documental | Contrato/Gerente |
| **DEV-06-P03** | decidir o escopo definitivo de permissão e provisioná-lo por migration **R-1** | apenas se a permissão escolhida for a opção (a); (b)/(c) não bloqueiam | Gerente |
| **DEV-06-P04** | **entidade de orçamento** (`quotes`/`quote_items` + `quote_item_id` no snapshot de preço) | Opção **B** de `PC-3`, a trava de `linked_to_quote_item` e a "verdade do orçamento" de §6.5 | fase do orçamento (B2/B3) |
| **DEV-06-P05** | `quote_item_price_snapshots` segue com **0** produtor e **0** linhas; `freeze()` sem chamador | cobertura de auditoria do preço | depende de DEV-06-P01/P04 |
| **DEV-06-P06** | homologação **numérica** do preço exige um snapshot de custo real — que também não tem rota | H2 do preço (`T-PZ` cobre só fixture) | depende de `PC-1` |
| **DEV-06-P07** | árvore de trabalho com **328** entradas herdadas; separar o commit desta fase (1 arquivo) | higiene do repositório | próximo commit |

| Observação | Detalhe |
| --- | --- |
| Nenhuma pendência é de engenharia | as sete são de decisão, de contrato ou de sequência de fases |
| Nenhuma exige refazer o que existe | o motor, a política e os snapshots estão prontos e testados |
| `D-UX-01` (item de menu comercial) segue aberto | não afeta API; é da camada de navegação |

---

## §12. Declarações

| Declaração | Estado |
| --- | --- |
| Implementei a operação HTTP de preço | **NÃO** — condição do encargo reprovada, com dependência documentada |
| Alterei código, teste, rota, migration, permissão ou `frontend/` | **NÃO** |
| Criei ou apliquei migration | **NÃO** — nem no `dev`, nem no banco de testes |
| Escrevi no banco (qualquer DML/DDL) | **NÃO** — apenas `SELECT`/`SHOW` |
| Executei suíte, build ou roteiro CDP | **NÃO** — nada executável mudou |
| Fiz commit, push ou deploy | **NÃO** |
| Entreguei a menor proposta de contrato para liberar | **SIM** — `PC-1`…`PC-4` (§7), com opções, custo e recomendação |
| Entreguei plano de execução pronto | **SIM** — 7 passos e 12 casos de teste (§8) |
| Iniciei fases seguintes | **NÃO** — B2/B3 e orçamento **não** iniciados |

**Veredito final:** **STOP TÉCNICO** — bloqueio contratual e de sequência, não de capacidade de implementação. A fase pode começar no dia seguinte à aprovação de `PC-1`/`PC-3`/`PC-2`, com o plano do §8 e a estimativa de **um** controller, **um** request, **um** presenter, **três** rotas e **doze** testes HTTP — sem uma única migration, se a permissão aprovada for a opção (b).

