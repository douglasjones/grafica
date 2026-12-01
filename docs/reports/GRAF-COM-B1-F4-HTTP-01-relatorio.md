# GRAF-COM-B1-F4-HTTP-01 — Relatório de entrega (**STOP contratual**)

**Fase:** F4 — superfície HTTP de gestão das regras de custo (`CB1-E10`, `GRAF-COM-B1-ARQ-02` R5)
**Data:** 10 de novembro de 2026
**Branch / commit:** `main` / `544200d66d62b0676246916f5d316a5aa66ec861`
**Veredito:** **STOP contratual** — implementação **não iniciada**; nenhum arquivo de produto, teste, rota, request, presenter ou migration criado ou alterado.

---

## 0. Controle da entrega

| Item | Valor |
| --- | --- |
| SPEC | `GRAF-COM-B1-F4-HTTP-01` |
| Contrato-base | `docs/reports/GRAF-COM-B1-ARQ-02.md` (R5): `CB1-E10` (§5.2, linha 1172), §5.6, §7.4, §8.2, §8.5, §8.6, §11.1, §13.4 |
| Pré-requisito declarado | fase **F4-01** concluída (`GRAF-COM-B1-F4-01-relatorio.md`), que entregou `CostRuleValidator` |
| Arquivos de produto criados/alterados | **0** |
| Arquivos de teste criados/alterados | **0** |
| Migration / seeder / dependência / `frontend/` | **0** |
| Suíte, build, lint | **nenhum** (nada executável mudou — ver §9) |
| Commit / push / deploy | **nenhum** |
| Arquivo entregue | **este relatório** |
| Descoberta de código | `codegraph_explore` (MCP, índice local, 48 símbolos / 5 arquivos, fonte relida do disco) + leitura direta e `grep` para os pontos que o índice não cobre (documento Markdown) |

---

## 1. Veredito em uma frase

O contrato fixa **rotas, permissão e vocabulário** da escrita de regra, mas **não** fixa o **payload**, o **corpo de resposta**, o **código de `404` da regra**, a **origem do `technical_sheet_version_id`**, a **semântica do `PUT`**, a **gravação do conjunto `attribute_option_in`** — e exige, para esta mesma escrita, um **gate de aprovação de categoria B com `payload_fingerprint`** que **não existe** em nenhuma camada do produto. Com as três lacunas menores de §10 (`D-6`…`D-8`), são **10 decisões** (§11). Implementar qualquer uma delas por inferência equivaleria a **inventar campos de API e um código de erro novo no catálogo congelado §11.1**, o que a SPEC proíbe no item 5 do §3 (“Não inventar endpoints, campos, permissões ou códigos de erro”) e volta a proibir no §7 (STOP por ambiguidade contratual).

O **trabalho preparatório está concluído**: a superfície HTTP é hoje o **único** vazio da fase F4 (§3), o validador de domínio já cobre 5 dos 6 erros de §8.2 linhas 10–15 (§4), e o desenho de implementação está pronto para execução **assim que as 10 decisões de §11 forem respondidas** (§12).

---

## 2. Pré-condições verificadas antes de qualquer análise

| Item | Comando | Resultado |
| --- | --- | --- |
| Branch | `git rev-parse --abbrev-ref HEAD` | `main` |
| HEAD | `git rev-parse HEAD` | `544200d66d62b0676246916f5d316a5aa66ec861` |
| Staging | `git diff --cached --name-only \| wc -l` | `0` — nada preparado |
| Modificados fora do escopo | `git status --porcelain \| grep -c '^ M'` | `13` — `AGENTS.md` + 12 arquivos de `frontend/` (herdados de entregas anteriores) |
| Não versionados | `git status --porcelain \| grep -c '^??'` | `167` — `166` herdados **+ este relatório** |
| Escopo competitivo em `backend/` | `git status --porcelain backend/app/Modules/Commercial backend/tests backend/database \| wc -l` | **`0`** — árvore comercial, testes e migrations **limpos** |
| Rota já registrada | `grep -c 'cost-rules' backend/app/Modules/Commercial/Routes/api.php` | **`0`** |
| Controller/Request de regra | `ls backend/app/Modules/Commercial/Controllers \| grep -i rule` e `…/Requests \| grep -i rule` | **vazio nos dois** |
| Service de regra | `ls …/Services \| grep -i rule` | apenas `CostRuleValidator.php` (validação pura, sem persistência) |

Conclusão: **não existe** e **nunca existiu** camada HTTP para `CB1-E10`; a fase é aditiva do zero, sem risco de colisão com trabalho concorrente.

---

## 3. O que já existe na fase F4 (e **não** foi tocado)

| Arquivo | Linhas | Papel hoje | Lacuna em relação a `CB1-E10` |
| --- | --- | --- | --- |
| `backend/app/Modules/Commercial/Services/CostRuleValidator.php` | 722 | valida e **normaliza** o payload da regra (vocabulário, alvo de forma, condição por consulta, precedência); devolve `array` normalizado, não grava | não é chamado por nenhum caminho de produção — só por `tests/Feature/ItemCostRuleEvaluationTest.php` (16 testes) |
| `backend/app/Modules/Commercial/Support/CostRuleVocabulary.php` | 322 | 8 efeitos ativos + `add_stage` **nomeado e desabilitado**, condições, tokens monetários | estável, sem lacuna |
| `backend/app/Modules/Commercial/Support/ItemCostCodes.php` | 214 | 16 códigos de L2 + `STATUSES` (404/409/422) + mensagens | **não tem** código de “regra não encontrada” (contrato §11.1, D-2) |
| `backend/app/Modules/Commercial/Models/ItemCostEffectRule.php` | 167 | 32 colunas `fillable`, casts decimais, `forCompany()`, `options()` | pronto para persistir |
| `backend/app/Modules/Commercial/Models/ItemCostEffectRuleOption.php` | 59 | model do conjunto `attribute_option_in` | **nenhuma** escrita o utiliza (contrato §11.1, D-4) |
| `backend/app/Modules/Commercial/Support/Cost/ItemCostEffectApplier.php` | — | detecta `rule_conflict` (`:946`, `:965`) **na avaliação**, não no cadastro | conflito de §8.2 linha 13 não é checado na escrita (contrato §11.1, D-7) |
| `backend/app/Modules/Commercial/Controllers/ItemConfigurationController.php` | 292 | padrão de controller da fase F3 (envelope, permissão, presenter) | serve de **molde**, nada a alterar |
| `backend/app/Modules/Commercial/Routes/api.php` | 149 | grupo `/api/v1/commercial` de configurações | sem grupo de regras |

**Molde de teste disponível:** `backend/tests/Feature/ItemConfigurationHttpTest.php` (20 testes) — mesmo formato de feature test HTTP que a F4-HTTP exigiria.


---

## 4. O que o contrato **efetivamente** especifica

| Fonte | Especificação literal | O que se pode implementar sem decisão |
| --- | --- | --- |
| §5.2, linha 1172 | `CB1-E10` · `POST`/`PUT` · `/api/v1/commercial/cost-rules[/{id}]` · `commercial.cost_rules` (`create`/`update`) · “cadastro de regra (gestor)” | **verbo, prefixo de rota, nomes de permissão** |
| §5.6, linha 1389 | “Escopo: regra é `(company_id, catalog_item_id, technical_sheet_version_id)` — muda com a versão (D-B1-04/D-B1-09)” | **chave de escopo** (não a origem da versão — D-1) |
| §5.6, linha 1390 | “`POST`: valida vocabulário (§4.4/§4.5), alvo pertencente à versão, `precedence` livre” | **delegação ao `CostRuleValidator`** — exceto a alça “alvo pertencente à versão” (D-5) |
| §5.6, linha 1391 | “`PUT`: permitido; regra **não** versionada nesta fase (histórico fica no `AuditLogService`)” | **existe `PUT`** e **auditoria obrigatória** |
| §5.6, linha 1392 | “`PATCH /status`: `is_active = false` desliga a regra sem apagar” | status **pertence a `CB1-E11`** ⇒ fora desta SPEC |
| §5.6, linha 1394 | “Sem `DELETE`” | nenhuma rota de exclusão |
| §8.2 linhas 10–15 | `rule_effect_unsupported`, `rule_target_foreign`, `rule_condition_invalid`, `rule_conflict` (409), `rule_money_forbidden`, `rule_precedence_duplicated` | **códigos e HTTP** — o validador já cobre 5 dos 6 |
| §8.5, linha 1673 | “criar/editar/inativar regra · `commercial.cost_rules` (`create`/`update`) · **B** (aprovação de gestor com `payload_fingerprint`)” | ⚠️ **nada** — o gate não existe (D-0) |
| §7.4, linha 1552 | “criar/editar **regra de custo** · **B** · muda o custo de **todos** os orçamentos futuros do item — precisa de aprovação de gestor com `payload_fingerprint` da regra” | ⚠️ **nada** — mesma lacuna (D-0) |
| §8.6, linha 1693 | “Configuração/regra de outra empresa ⇒ `404`” | **status**, sem código (D-2) |
| §10.1, linha 1819 | F4 cria `Controllers/ItemCostRuleController.php` e `Requests/*RuleRequest.php` | **nomes dos arquivos** |

O que **não aparece em nenhuma linha** do contrato: nome e forma dos campos do payload, JSON de resposta, `errors` por campo, mensagem de sucesso, `201` vs `200`, e o que `PUT` faz com as **23 colunas condicionais**.

---

## 5. Contradições internas entre o contrato e o código já entregue

| # | Contrato diz | Código entregue diz | Consequência |
| --- | --- | --- | --- |
| **C-1** | §5.6, linha 1390: `POST` “valida **alvo pertencente à versão**” | `CostRuleValidator.php:32-38`: “**Não** verifica pertencimento de **alvo** … por consulta … O pertencimento real é conferido onde a composição existe, e **isso é intencional**” | se a F4-HTTP implementar §5.6 ao pé da letra, **anula uma decisão de projeto documentada** da F4-01; se não implementar, **descumpre §5.6**. Precisa de decisão (D-5) |
| **C-2** | §10.1 (linha 1819) e §19 (linha 2412): controller e requests pertencem a **F4** | `CostRuleValidator.php:555-557`: “o `Request` da **F7** torna essas três colunas obrigatórias” | comentário desatualizado; a SPEC atual atribui a superfície a F4. Não bloqueia (a autorização vigente é a da SPEC), mas a documentação precisa de errata |
| **C-3** | §8.2 linha 13 exige `409 rule_conflict` como validação de **escrita** de L2 | o código só detecta conflito na **avaliação** (`ItemCostEffectApplier:946/965`) | checar conflito no cadastro exigiria reimplementar a semântica do applier fora do motor (P1 proíbe duas implementações) — decisão D-7 |

---

## 6. Por que **STOP** e não “implementar inferindo”

1. **A SPEC manda parar.** §3, item 5: “Não inventar endpoints, campos, permissões ou códigos de erro. **Se o contrato for insuficiente para implementação inequívoca: STOP**”; §7 repete a interrupção em caso de ambiguidade contratual.
2. **O catálogo §11.1 é congelado.** Qualquer `404` para regra inexistente exige **string nova** (`configuration.rule_not_found`) ou **reúso semanticamente errado** (`configuration.not_found` = “Configuração não encontrada.”). Nenhuma das duas é decisão de engenharia: a primeira altera contrato, a segunda mostra mensagem errada ao gestor.
3. **O gate de categoria B não existe.** `grep -rln 'approval' backend/app` → **vazio**; `payload_fingerprint` só aparece numa menção em docblock (`CompositionHasher.php`). Implementar `POST/PUT` de regra **sem** esse gate contraria §7.4/§8.5 e `T-PZ-09`; implementá-lo exigiria inventar um fluxo de aprovação inteiro (modelo, tabela, endpoint, expiração), o que é **outra fase**.
4. **Toda escolha feita hoje vira contrato público irreversível** consumido pela tela do gestor (B2) e por B3 — e o defeito de uma dessas escolhas se propaga para o custo de **todos** os orçamentos futuros do item (§7.4).
5. **Custo de espera é baixo, custo de retrabalho é alto.** Nada mais da fase depende da F4-HTTP: `CostRuleValidator` está verde e as fases seguintes não foram iniciadas.

---

## 7. O que **não** foi feito (checklist de contenção)

| Item | Estado |
| --- | --- |
| `ItemCostRuleController` | **não criado** |
| `StoreItemCostRuleRequest` / `UpdateItemCostRuleRequest` | **não criados** |
| service/presenter de regra, `Routes/api.php` | **não criados / não alterados** |
| feature tests de `CB1-E10` | **não escritos** |
| vocabulário (`CostRuleVocabulary`) | **intacto** — nenhum efeito, condição ou permissão adicionado/removido |
| catálogo de códigos (`ItemCostCodes`) | **intacto** — nenhuma constante criada |
| migration / seeder / `CoreModuleSeeder` | **nenhuma** |
| `frontend/` | **intocado** |
| commit / push / deploy / build | **nenhum** |

---

## 8. Não escopo confirmado (nada disto foi iniciado)

| Fora do escopo desta SPEC | Estado |
| --- | --- |
| `CB1-E09` — `GET /commercial/cost-rules` (listagem) | **não implementado** (é outro endpoint da série; sem ele o recurso não é operável pela tela — ver §11, observação de escopo, e `F4-HTTP-P03`) |
| `CB1-E11` — `PATCH /cost-rules/{id}/status` | **não implementado** |
| `POST /cost-rules/copy` (§5.6, linha 1393 — **`[RECOMENDAÇÃO]`**) | **não implementado** (não está na série `CB1-E*`) |
| `CB1-E07` `preview`, F5 (`snapshot`, `drift`, hashes) | **não iniciados** |
| F6 (precificação / `PricingPolicy`) | **não iniciado** |
| F7 (homologação em navegador) | **não iniciada** |
| B2 (tela do gestor) | **não iniciado** |
| efeito `add_stage` (D-B1-11) | **permanece desabilitado** — o vocabulário não foi tocado |
| migration / schema / dependência | **nenhuma** |
| `frontend/` | **intocado** |

---

## 9. Validação desta entrega

Como **nada executável foi alterado** (0 arquivos de `backend/` nesta sessão), não há build, suíte ou lint que possa ter regredido — e rodar a suíte oficial depois de um STOP documental só produziria ruído. A validação desta entrega é **de leitura e de comando não destrutivo**, toda reproduzível:

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Nada foi escrito em produto | `git status --porcelain backend \| wc -l` | **`0`** — nenhum arquivo de `backend/` alterado nesta sessão |
| `frontend/` intocado por esta fase | `git status --porcelain frontend \| wc -l` | `18` — **todos herdados** (fichas técnicas R13 F2/F3 e super-agent), nenhum criado/alterado aqui |
| Único arquivo novo desta entrega | `git status --porcelain docs/reports/GRAF-COM-B1-F4-HTTP-01-relatorio.md` | `?? docs/reports/…-relatorio.md` |
| Catálogo de códigos intacto | `grep -c 'public const' …/Support/ItemCostCodes.php` | `22` — **as mesmas** (10 de configuração + 6 de regra + 3 HTTP + 3 tabelas); nenhuma constante nova |
| Rotas de regra inexistentes | `grep -c 'cost-rules' backend/app/Modules/Commercial/Routes/api.php` | `0` |
| Gate de aprovação inexistente | `grep -rln 'approval' backend/app \| wc -l` | `0` |

---

## 10. Lacunas bloqueantes — detalhe e evidência (`D-0`…`D-9`)

### D-0 — Gate de aprovação de categoria **B** (a mais bloqueante)

**O que falta:** o contrato classifica *criar/editar regra de custo* como **categoria B**, isto é, “exige aprovação humana vinculada a ação + sujeito + `payload_fingerprint`” (§7.4, linha 1546), e repete na matriz de permissões (§8.5, linha 1673). Nenhuma linha do contrato diz **como** o `POST`/`PUT` desta fase obtém essa aprovação.

**Evidência:** `grep -rln 'approval' backend/app` → **nenhum arquivo**; `grep -rln 'payload_fingerprint' backend/` → apenas `Support/Cost/CompositionHasher.php` (menção em docblock). Não há model, tabela, serviço, middleware nem rota de aprovação.

**Opções:**
| # | Leitura | Efeito |
| --- | --- | --- |
| a | A categoria B vale para **ferramentas de agente** (DA-07/DA-08), e o gestor humano escrevendo pela própria permissão `commercial.cost_rules,create/update` **é** o aprovador | implementação normal, sem gate; **menor escopo**, coerente com o resto do módulo |
| b | A categoria B exige aprovação **também** no caminho HTTP humano | exige inventar fluxo de aprovação (tabela, endpoint, expiração, `approval_id` no payload) ⇒ **fase nova**, não esta |
| c | Aprovação fica para **B3** (aprovação de proposta), e a F4-HTTP só registra `origin`/auditoria | implementação normal + auditoria explícita |

**Recomendação:** **(a)** com auditoria obrigatória (§5.6 linha 1391) — mas a decisão é do Gerente, porque muda o contrato de escrita e pode exigir um `approval_id` no payload (o que alteraria o corpo aceito).

### D-1 — Origem do `technical_sheet_version_id` no `POST`

**O que falta:** §5.6 fixa o escopo com a versão, mas não diz se ela vem do cliente ou é derivada no servidor.

**Evidência da tensão:** para **configurações**, o contrato é explícito — “o cliente **não** envia `technical_sheet_version_id`” e a versão é “**derivada no servidor**” (§8.2, linhas 1629 e 1634, `D-B1-09`). Para **regras**, `CB1-E09` lista por “item/versão” (a versão é filtro de primeira classe) e o `CostRuleValidator:555-557` afirma que “o `Request` … torna essas três colunas obrigatórias”, o que só faz sentido se o cliente as envia.

**Opções:**
| # | Leitura | Consequência observável |
| --- | --- | --- |
| a | `catalog_item_id` + `technical_sheet_version_id` no payload | permite preparar regras para **rascunho**; exige validar que a versão pertence ao item e à empresa — e **não há código** para esse erro (ver D-6) |
| b | derivar a versão ativa única do item (espelho de §5.3/`D-B1-09`) | reusa `item_without_active_version` / `item_multiple_active_versions`, mas **impede** cadastrar regra antes de publicar a versão |

**Recomendação:** **(a)** — é a única leitura compatível com `CB1-E09` (“regras do item/versão”) e com o comentário do validador; exige D-6 resolvido junto.

### D-2 — `404` de “regra não encontrada / de outra empresa”: **qual código?**

**O que falta:** §8.6 (linha 1693) exige `404` para “configuração/**regra** de outra empresa” e o `PUT` precisa de `404` para id inexistente — mas o catálogo §11.1 **não tem** código de regra: o único `404` de L2 é `configuration.not_found`, cuja mensagem é “**Configuração** não encontrada.” (§11.1, linha 1877).

**Opções:**
| # | Leitura | Custo |
| --- | --- | --- |
| a | reusar `configuration.not_found` | mensagem errada na tela do gestor (“Configuração não encontrada” ao editar uma **regra**); zero mudança de contrato |
| b | acrescentar `configuration.rule_not_found` ao §11.1 | exige **revisão do contrato** (R6) + constante em `ItemCostCodes`; correto, mas é decisão de contrato |
| c | `404` sem `code` | quebra a uniformidade de envelope (§11.3) que todas as outras rotas cumprem |

**Recomendação:** **(b)** — mas **só o Gerente** pode criar código; a SPEC proíbe inventar. Até a resposta, o `PUT` não pode ser fechado.

### D-3 — Semântica do `PUT`: substituição × parcial, e escopo imutável?

**O que falta:** §5.6 linha 1391 diz apenas “`PUT`: permitido”. Não diz (i) se o corpo é **substituição total** do corpo condição+efeito ou **parcial**; (ii) se `catalog_item_id`/`technical_sheet_version_id`/`code` podem mudar.

**Por que não é inferível:** a regra tem **23 colunas condicionais nulas por desenho** (`ItemCostEffectRule.php:26-33`, `NUL-04`). Num `PUT` parcial, `null` e “campo ausente” ficam **indistinguíveis** — logo não há como expressar “limpar `compare_number_max` ao trocar de condição”. Substituição total resolve, parcial **não**.

**Opções:** (a) substituição total do corpo (escopo imutável); (b) parcial com merge (tecnicamente incapaz de limpar); (c) escopo mutável (move a regra de item/versão).
**Recomendação:** **(a)**.

### D-4 — Conjunto `attribute_option_in` (`item_cost_effect_rule_options`)

**O que falta:** o validador aceita o conjunto pelos aliases `option_ids`/`compare_option_ids` (`CostRuleValidator.php:390`, `:486`) e **deliberadamente** o exclui do payload normalizado: “`option_ids` fica **fora**: o conjunto de apoio é `item_cost_effect_rule_options`, gravado em tabela própria depois da regra” (`:601-602`). **Nenhum** código grava essa tabela hoje (`ItemCostEffectRuleOption` existe; quem escreve, não). O contrato não diz qual é o nome do campo na API, nem se o `PUT` substitui o conjunto.

**Impacto:** sem esta decisão, a condição `attribute_option_in` **não é criável por HTTP** — a regra mais comum do vocabulário fica inacessível ao gestor.

**Opções:** (a) `option_ids` no corpo, substituição total no `POST` e no `PUT` (delete + insert na tabela de apoio); (b) `option_ids` só no `POST`, imutável no `PUT`; (c) recusar `attribute_option_in` nesta fase.
**Recomendação:** **(a)**, com `option_ids` como nome canônico — é o nome usado no traço de avaliação (`ItemCostEffectApplier:220`) e no snapshot (`GRAF-COM-B1-F5-relatorio.md:55`), e o nome que o próprio validador usa como âncora de erro.

### D-5 — Pertença de alvo na escrita (contrato × decisão da F4-01)

Ver **C-1** (§5). §5.6 linha 1390 manda validar “alvo pertencente à versão”; o `CostRuleValidator` **não** faz isso de propósito, e o docblock registra a razão: “uma regra gravada antes de a etapa ser reescrita não deve derrubar o `PUT` de outra coisa; ela é recusada no cálculo, com código próprio”.

**Opções:** (a) checar na camada HTTP (service), devolvendo `422 rule_target_foreign`, e manter o validador puro; (b) manter a decisão da F4-01 e deixar o alvo estrangeiro ser recusado **só** no cálculo.
**Recomendação:** **(a)** com teste dedicado — mas a decisão de projeto é do Gerente, porque **contradiz** a decisão documentada da fase anterior.

### D-6 — Insumo estrangeiro (`value_material_id` / `value_resource_id`) e o status do erro

**O que falta:** o contrato deixa o status **em aberto** — `T-RL-03` (§13.4, linha 2029) diz literalmente “alvo de outra empresa ⇒ **`422`/`404`**”. E o código de L2 não cobre insumo estrangeiro: §8.6 linha 1692 manda usar `422 composition.reference_unresolved`, que é **código de L3** (do motor), não de cadastro de regra.
**Opções:** (a) `404` genérico (não vaza existência, alinhado a §8.6 linha 1693); (b) `422 composition.reference_unresolved` (reusa código de outra camada); (c) `422 rule_target_foreign` (ativa o código existente com novo significado).
**Recomendação:** **(a)** — é o único que respeita simultaneamente “não vazar outro tenant” e “nenhum código novo”.

### D-7 — `409 rule_conflict` na escrita (ver **C-3**)

**O que falta:** §8.2 linha 13 põe `rule_conflict` na matriz de **validação de escrita**, com `409`; `T-RL-05` (§13.4) exige o `409`. O validador **não** checa conflito (`grep RULE_CONFLICT CostRuleValidator.php` → 0) e o único detector hoje é `ItemCostEffectApplier` (`:946`, `:965`), **dentro** do motor.

**Opções:** (a) `POST`/`PUT` recusam `409` no cadastro (exige comparar a nova regra com as existentes do escopo — duplicação do critério do applier, contra P1); (b) o `409` continua nascendo **só** na avaliação/`preview` (§5.4/F5), e o cadastro aceita regras que se anulam.
**Recomendação:** **(b)** — mantém uma única implementação do critério; exige registrar que §8.2 linha 13 é **de avaliação**, não de cadastro (errata em C-3).

### D-8 — `is_active` no corpo do `POST`/`PUT`

**O que falta:** `is_active` está entre as colunas aceitas pelo validador (`COLUMNS`, linha 71) e é normalizada — mas o dono dessa transição é `CB1-E11` (`PATCH /status`, §5.6 linha 1392).
**Opções:** (a) `POST` cria sempre ativo e `PUT` preserva o valor atual (campo não exposto); (b) `is_active` aceito no corpo (duplica `CB1-E11`).
**Recomendação:** **(a)** — “só `CB1-E10`” e “nenhum endpoint adicional” só se sustentam se o status ficar fora do corpo.

### D-9 — Corpo de resposta, `201`/`200` e rigor do payload

**O que falta:** §5.1 exige “presenter com campos explícitos (nunca `Model::toArray()`)”, mas **nenhuma** linha define quais campos a regra devolve, nem a mensagem de sucesso. Também não há regra sobre **chaves desconhecidas**: `normalized()` só percorre `COLUMNS`, logo chave inventada é **descartada em silêncio** (exceto token monetário, que estoura `rule_money_forbidden`).

**Opções:** (a) `{data, message}` com `201` no `POST` e `200` no `PUT` (padrão já homologado no módulo), `data` = as 29 colunas de `COLUMNS` + `precedence` + `option_ids` + `id`/timestamps; chaves desconhecidas ⇒ `422` de validação do `Request`; (b) `data` mínimo (só `id`, `code`, `precedence`, `is_active`); (c) sem restringir chaves (descarte silencioso).
**Recomendação:** **(a)** — é o único formato que a tela do gestor (B2) consegue consumir sem outra rodada de contrato; exige, porém, **confirmar a lista de campos**, porque é ela que congela a API.

---

## 11. Decisões necessárias — resumo para aprovação em um único retorno

| ID | Pergunta objetiva | Recomendação |
| --- | --- | --- |
| **D-0** | O `POST`/`PUT` de regra exige gate de aprovação de categoria B (`payload_fingerprint`) **agora**, ou a categoria B vale só para ferramentas de agente e o gestor com `commercial.cost_rules` é o aprovador? | (a) sem gate, com auditoria obrigatória |
| **D-1** | `technical_sheet_version_id` vem do **cliente** (permite rascunho) ou é **derivada** da versão ativa única? | (a) do cliente |
| **D-2** | `404` de regra inexistente/de outra empresa usa `configuration.not_found` ou **cria** `configuration.rule_not_found` (§11.1 + `ItemCostCodes`)? | (b) criar o código |
| **D-3** | `PUT` é **substituição total** (escopo imutável) ou parcial? `catalog_item_id`/`technical_sheet_version_id`/`code` mudam? | (a) substituição total |
| **D-4** | `option_ids` entra no corpo com substituição total do conjunto `item_cost_effect_rule_options`? | (a) sim |
| **D-5** | Validar **alvo pertencente à versão** na escrita (`422 rule_target_foreign`), contrariando a decisão da F4-01, ou manter a recusa só no cálculo? | (a) validar na escrita |
| **D-6** | Insumo de outra empresa em `value_material_id`/`value_resource_id`: `404` genérico, `422 composition.reference_unresolved` ou `422 rule_target_foreign`? | (a) `404` genérico |
| **D-7** | `409 rule_conflict` é checado no **cadastro** ou apenas na **avaliação**? | (b) só na avaliação |
| **D-8** | `is_active` sai do corpo do `POST`/`PUT` (status é `CB1-E11`)? | (a) sai |
| **D-9** | Lista fechada de campos de `data` + `201`/`200` + `422` para chave desconhecida? | (a) conforme proposto |

> **Observação de escopo:** `CB1-E09` (listagem) e `CB1-E11` (status) **não** estão nesta autorização. Respondidas as 10 decisões, a entrega fica **sem recurso operável pela tela** (não há como listar nem inativar), o que é aceitável por contrato mas deve ser registrado como pendência de produto (`F4-HTTP-P03`).

---

## 12. Plano pronto para execução (após as decisões, sem nova análise)

| Passo | Artefato | Conteúdo |
| --- | --- | --- |
| 1 | `Controllers/ItemCostRuleController.php` | `store()`/`update()` com `company.context`, injeção de `company_id` no payload, `CostRuleValidator::validate()`, persistência e presenter; códigos só via `ItemCostCodes` |
| 2 | `Requests/StoreItemCostRuleRequest.php`, `Requests/UpdateItemCostRuleRequest.php` | `precedence` `integer\|between:1,65535`; `effect_type`/`condition_type` por `Rule::in(CostRuleVocabulary::…)`; escopo conforme D-1/D-3; `option_ids` conforme D-4; sem chave monetária |
| 3 | persistência | `ItemCostEffectRule::create/update` (escopo + corpo normalizado) e sincronização de `ItemCostEffectRuleOption` (D-4), dentro de transação |
| 4 | presenter | campos de D-9, nunca `toArray()` |
| 5 | `Routes/api.php` | grupo `cost-rules` sob `auth:sanctum` + `module.permission:commercial.cost_rules` (`create`/`update`), `whereNumber('id')` |
| 6 | testes | `ItemCostRuleHttpTest` espelhando `ItemConfigurationHttpTest` (20 testes): `201`/`200`, `403` sem permissão, `404` de isolamento (`VerifiesCompanyIsolation`, B0.3), `422` de cada código de §8.2 linhas 10–15, precedência duplicada, `add_stage` recusado, `rule_money_forbidden`, precedência fora de faixa, `option_ids`, presenter, auditoria (`origin = api`, `created_by`/`updated_by`) |
| 7 | validação | suíte direcionada, depois `infrastructure/tests/run-suites.sh suites`, com controle negativo por mutação (ex.: neutralizar `assertPrecedenceAvailable`) |

Nenhum desses passos toca L3, vocabulário, migration, `frontend/`, `CB1-E09`, `CB1-E11`, `preview`/F5, F6 ou F7.

---

## 13. Pendências (`F4-HTTP-P01`…`P06`)

| ID | Pendência | Dono | Efeito se não resolvida |
| --- | --- | --- | --- |
| **F4-HTTP-P01** | Responder **D-0…D-9** (§11) | Gerente | nenhuma linha da fase F4-HTTP pode ser escrita |
| **F4-HTTP-P02** | Errata de contrato para **C-1** (§5.6 × `CostRuleValidator:32-38`), **C-3** (§8.2 linha 13 é de avaliação) e **C-2** (“o `Request` da F7”) | Gerente / documentação | a próxima fase repete a mesma contradição |
| **F4-HTTP-P03** | Sem `CB1-E09` (listagem) e `CB1-E11` (status), o recurso não é operável pela tela; decidir se entram numa SPEC própria antes de B2 | Gerente | B2 depende de um recurso que não consegue ler nem inativar |
| **F4-HTTP-P04** | Categoria A/B/C por ferramenta (DA-07/DA-08) exige, no mínimo, **registro** de `category` na ferramenta de escrita de regra — hoje não existe nenhuma `ToolDef`/`AutonomyPolicy` no produto | fase do agente (B3) | escrita de regra por agente ficaria sem classificação ⇒ `deny` por omissão; humano não é afetado |
| **F4-HTTP-P05** | `CostRuleValidator` segue **sem teste de integração com HTTP**: os 16 testes atuais chamam o validador direto; quando a fase rodar, a cobertura precisa passar pela rota (não pelo serviço) | fase F4-HTTP | “verde no serviço, quebrado na rota” — a classe de defeito que a F4-01 não podia detectar sozinha |
| **F4-HTTP-P06** | Árvore de trabalho com **13 `M` + 167 `??`** herdados de entregas anteriores (só este relatório é desta fase); separar o commit do ruído | quem commitar | commit contaminado (mesmo registro de `F1-R04`/`F4-P05`) |

---

## 14. Cobertura dos itens obrigatórios de relatório

| Item | Onde está |
| --- | --- |
| Resultado e veredito | §1 |
| Pré-condições verificadas (branch/HEAD/staging/escopo) | §2 |
| Inventário do que já existia (sem tocar) | §3 |
| Contrato efetivamente aplicável, com citação de linha | §4 |
| Contradições entre contrato e código entregue | §5 |
| Justificativa técnica do STOP | §6 |
| Lista explícita do que **não** foi feito | §7 |
| Não escopo (E09/E11/copy/F5/F6/F7/B2/`add_stage`) | §8 |
| Validação da própria entrega (comandos e resultados) | §9 |
| Lacunas com evidência, opções e recomendação | §10 |
| Decisões pedidas, em formato de resposta única | §11 |
| Plano de execução pós-decisão | §12 |
| Pendências com dono e efeito | §13 |
| Ferramentas de descoberta usadas | §0 |

---

## 15. Declarações finais

| Item | Estado |
| --- | --- |
| Código de produto alterado (`backend/`) | **nenhum** |
| Testes criados/alterados | **nenhum** |
| Migration / seeder / dependência | **nenhuma** |
| `frontend/` alterado | **não** |
| Vocabulário de regras ampliado/reduzido | **não** — `CostRuleVocabulary` intacto |
| Catálogo de códigos de erro alterado | **não** — `ItemCostCodes` intacto |
| L3 (`TechnicalSheets`) tocado | **não** |
| F5 / F6 / F7 / B2 iniciados | **não** |
| Suíte / build executados | **não** (nada executável mudou — §9) |
| Commit / push / deploy | **nenhum** |
| Banco de dados consultado ou alterado | **não** |

**[FATO]** Esta entrega **não implementa** `CB1-E10`. Ela documenta, com evidência de código e de contrato, por que a implementação não pode começar sem as 10 decisões de §11 — e deixa o plano de execução pronto (§12) para que a fase rode em uma única passada depois da resposta.

