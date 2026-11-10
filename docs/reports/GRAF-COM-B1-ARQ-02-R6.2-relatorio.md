# GRAF-COM-B1-ARQ-02 — Relatório da errata **R6.2** (SPEC `GRAF-COM-B1-F4-CF-03`)

**Produto:** GPROS Gráfica · **Módulo:** Comercial (B1) × Fichas Técnicas (L3)
**Documento alterado:** `docs/reports/GRAF-COM-B1-ARQ-02.md` (R6.1 → **R6.2**)
**Data:** 10 de novembro de 2026 · **Natureza:** **documental** — nenhuma linha de código, migration, dependência ou `frontend/` foi tocada
**Base de partida:** `HEAD` = `544200d` · branch `main` · árvore com trabalho **não commitado** herdado (`backend/` = 9 entradas, `frontend/` = 18 entradas)

---

## 0. Controle

| Campo | Valor |
| --- | --- |
| Encargo | Corrigir, **só no contrato**, a contradição entre §5.6.6 (R6.1) e o comportamento real do motor na escrita de regras de custo (`CB1-E10`), respondendo à pendência `P01` do relatório `GRAF-COM-B1-F4-HTTP-02` |
| Escopo autorizado | texto do contrato + **um** teste novo na matriz (§13.4) + registro/pendências/aceite; **sem** código, **sem** migration, **sem** `frontend/`, **sem** commit |
| Ferramenta de descoberta | **CodeGraph** — `codegraph_explore` com `ItemCostEffectApplier replaceMaterial addResource removeResource CostRuleVocabulary targetOf ItemCostRuleService assertValueReferences CostRuleValidator assertEffectValues` → **82 símbolos / 3 arquivos** (fonte verbatim relida do disco na chamada, incluindo `assertEffectValues:290-342` e o `switch` de efeitos que **não** tem `case remove_resource` — confirmação direta de `A-1`), complementado por leitura direta de faixas específicas |
| Veredito | **CONCLUÍDO — errata aplicada; aguardando homologação do Gerente** (a errata **não** implementa nada e **não** reabre `D-0`…`D-9`) |

---

## 1. O que estava errado (e por que isso é medição, não opinião)

A R6.1 fechou §5.6.6 com a linha:

> `value_material_id` / `value_resource_id` — insumo **da empresa** *e* **usado pela versão**.

A superfície HTTP entregue em `GRAF-COM-B1-F4-HTTP-02` implementou **metade** dessa linha (pertença à empresa) e declarou o resto como desvio (`P01`, §6.1 do relatório daquela fase), porque a segunda metade **impediria a criação** de regras nos dois efeitos que existem justamente para **trazer** insumo novo. O contrato, portanto, prescrevia algo que o motor não sustenta — e que, se fosse implementado na escrita, quebraria `CB1-E10`.

Cinco medições sustentam a retirada — **todas no código, nenhuma em prosa**:

| # | Evidência | O que ela prova |
| --- | --- | --- |
| **E-1** | `ItemCostEffectApplier::replaceMaterial:328-356` | o efeito **troca** o `material_id` de um vínculo que **já existe** (`locateLink`); ele **precisa** de um material que a etapa ainda **não** usa |
| **E-2** | `ItemCostEffectApplier::addResource:547-604` (anexo em `:589-599`, `sourceLinkId = null`) | o efeito **cria** o vínculo: o recurso é, por definição, **ausente** da etapa antes da regra |
| **E-3** | `ItemCostEffectApplier::removeResource:616-641` + docblock `:609` | a ausência do recurso na etapa **não é erro** — é *no-op* legítimo |
| **E-4** | `CostRuleVocabulary::targetOf():98-105` + `DISABLED_EFFECTS:82` | os **oito** efeitos ativos exigem **alvo**; nenhum é “sem alvo”, e `add_stage` está desabilitado |
| **E-5** | `ItemCostRuleService:186-188` | o **alvo persistido** não é reconferido: “o que já está persistido não é reconferido” — a composição pode ser reescrita depois do cadastro (`D-B1-04`) |

**Consequência lógica:** exigir “usado pela versão” na escrita é exigir uma propriedade da **composição**, não da **regra** — e uma propriedade que a próxima edição do rascunho pode desfazer. É a mesma razão pela qual o alvo não é reconferido (`E-5`).

---


## 2. A matriz adotada (§5.6.6, `R6.2-1`/`R6.2-2`)

| `effect_type` | Alvo estrutural (`D-5`) — pertença à composição | Insumo de valor (`D-6`) — só pertença à empresa | O que o motor faz com o insumo |
| --- | --- | --- | --- |
| `replace_material` | `target_material_link_id` **da versão** e **da etapa** | `value_material_id` na empresa; **não** precisa estar na versão | troca só o `material_id` do vínculo (`:328-356`) |
| `set_material_consumption` | `target_material_link_id` (idem) | — (`value_quantity`) | recalcula a quantidade consumida (`:388`) |
| `set_material_unit` | `target_material_link_id` (idem) | — (`value_unit` + fatores) | troca unidade e fatores (`:454`) |
| `set_run_time` | `target_stage_id` **da versão** | — (`value_minutes`) | ajusta o tempo de execução (`:510`) |
| `set_setup_time` | `target_stage_id` (idem) | — (`value_minutes`) | ajusta o tempo de preparação (`:510`) |
| `add_resource` | `target_stage_id` (idem) | `value_resource_id` na empresa; **o insumo novo é a razão de ser** | anexa o recurso se ausente, idempotente (`:547-604`) |
| `remove_resource` | `target_stage_id` (idem) | `value_resource_id` na empresa; **ausência do vínculo não é erro** | ausente ⇒ `changed = false` (`:616-641`) |
| `remove_stage` | `target_stage_id` (idem) | — | remove a etapa (`:653`) |
| `add_stage` | **desabilitado** (`D-B1-11`) | — | `DISABLED_EFFECTS` (`CostRuleVocabulary:82`) ⇒ `422 rule_effect_unsupported` |

Regra geral fixada no contrato:

- **alvo estrutural** (`target_stage_id`/`target_material_link_id`) ⇒ pertence à versão/composição, senão **`422 configuration.rule_target_foreign`** (`D-5`);
- **insumo de valor** (`value_material_id`/`value_resource_id`) ⇒ **existe na empresa**, senão **`404 configuration.reference_not_found`** (`D-6`) — **nada** sobre a composição.

---

## 3. Conformidade da superfície HTTP já entregue

`ItemCostRuleService::assertValueReferences:435-464` confere **existência + `company_id`** de `Material` e `ProductiveResource` e **não** consulta `technical_sheet_stage_materials`/`technical_sheet_stage_resources` para o insumo de valor (a pertença à composição só é checada para o **alvo**, `:400-434`). A superfície **já cumpre** a matriz; a errata **descreve** o que ela faz. O eco do `PUT` (`isNewReference`) segue §5.6.3 — valor reenviado não é revalidado.

**A pertença à empresa continua obrigatória, e não é zelo:** insumo fora do mapa é custo zero (`CostInsumoMap::referenceCost/hourlyCost` → `null`; `BcMath::of(null)` → `'0'`; `zeroCostBlockers` → `material.zero_cost`/`stage.resource_zero_cost`) ⇒ `422 cost.blocked` **no cálculo**, com mensagem que não fala de referência. A escrita é o ponto mais cedo em que o erro pode ser recusado — e é o que `D-6` fixa.


## 4. Achado `A-1` (novo, registrado — **não** corrigido aqui)

`remove_resource` **sem** `value_resource_id`:

- **escrita:** `CostRuleValidator::assertEffectValues:292-341` **não** tem `case` para esse efeito (docblock `:284`: “dispensam valor: o alvo basta”) ⇒ a regra é **aceita** [FATO];
- **avaliação:** `ItemCostEffectApplier::removeResource:620-624` **exige** o campo ⇒ `invalidRule('sem value_resource_id')` ⇒ `422 configuration.rule_effect_unsupported` [FATO];
- o próprio applier declara esse cenário impossível (`:907-909`: “A validação de escrita (F4 `CostRuleValidator`) impede que a regra chegue a este ponto”) [FATO].

[INFERÊNCIA] Logo, uma regra criada por `POST` sem `value_resource_id` é **aceita no cadastro** e **recusada no cálculo** — a inferência é a composição das duas leituras acima, e ganha teste próprio na correção. É **lacuna de validação de escrita**, não divergência da matriz; registrada em **`P-B1-17(b)`** (§18) com `T-RL-16`, que levará a F4 a **20** e o total a **69** (contagem declarada antecipadamente para não mudar por omissão).

Achado adicional, **textual**: `ItemCostRuleService:424-429` (`[LIMITE DECLARADO]`) ainda afirma que §5.6.6 pede “insumo **e usado pela versão**” e que a divergência está registrada no relatório da fase. Depois da R6.2 **não há divergência** a declarar ⇒ `P-B1-17(a)`.

---

## 5. Testes

| Item | Estado |
| --- | --- |
| `T-RL-15` (§13.4) | **novo** — trava a matriz: insumo **fora da composição** aceito em `replace_material`/`add_resource`; ausência de vínculo em `remove_resource` é *no-op*; insumo de **outra empresa** ⇒ `404 reference_not_found` |
| Contagens | F4 **18 → 19**; total **67 → 68**; `T-RL-16` reservada para `P-B1-17(b)` (**20/69** quando executada) |
| Execução nesta rodada | **nenhuma** — nada executável foi alterado (§7) |

---

## 6. Estado do repositório (medido)

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Código de produto | `git status --porcelain backend` | **9** entradas, **todas herdadas** da `F4-HTTP-02` (`M`: `Routes/api.php`, `Support/ItemCostCodes.php`, `tests/Feature/ItemConfigurationServiceTest.php`; `??`: controller, presenter, 2 requests, `ItemCostRuleService`, `ItemCostRuleHttpTest`) |
| Frontend | `git status --porcelain frontend` | **18** entradas, **todas herdadas** |
| Documentos | `git status --porcelain docs/reports` | `M docs/reports/GRAF-COM-B1-ARQ-02.md` + este relatório (**novo**) |
| Constantes de `code` | `grep -c "public const [A-Z_]* = '"` em `ItemCostCodes.php` | **18** — exatamente as 18 entradas de §11.1 |
| “usado pela versão” | `grep -c` no contrato | **9**, todas citando-a como **retirada/histórica**; nenhuma célula a prescreve |
| Commit/push/deploy | — | **nenhum** |
| Diff do contrato | `git diff --stat docs/reports/GRAF-COM-B1-ARQ-02.md` | **+473/−46**, **acumulado R6.1 + R6.2** — a R6.1 também não foi commitada, logo o `diff` contra `544200d` soma as duas revisões; a R6.2 isolada é o bloco de §5.6.6 (linha 1552 + matriz), §5.6.9, §8.2, §11.1, §13.4/§13.10, §17.5/§17.6, §18, §19, §20.1–§20.3, §21 e anexos |

---


## 7. O que **não** foi feito (limites declarados)

- **Não** se tocou `ItemCostEffectApplier`, `CostRuleValidator`, `ItemCostRuleService`, `CostRuleVocabulary`, `ItemCostCodes`, rotas, requests, presenters, migrations ou `frontend/`.
- **Não** se executou suíte, `php -l`, `tsc`, `next build`, migration ou consulta a banco — não havia artefato executável alterado a validar.
- **Não** se reabriu nenhuma das decisões `D-0`…`D-9`; `D-5`, `D-6` e `D-7` permanecem **exatamente** como homologadas, com o mesmo `code`, HTTP, camada, `message` e âncora.
- **Não** se acrescentou endpoint, permissão, campo, tabela, `code` ou fase; `CB1-E09`/`CB1-E11` continuam fora da fase (`P-B1-16`).

---

## 8. Pendências abertas por esta errata

| ID | Pendência | Impacto |
| --- | --- | --- |
| **R6.2-P01** | **Homologação do Gerente** da retirada da dimensão “usado pela versão” e da matriz por `effect_type` | Bloqueia o fechamento documental da revisão (não bloqueia a F4, que **já** cumpre a matriz) |
| **R6.2-P02** | Executar `T-RL-15` (§13.4) na F4 | Única obrigação de teste decorrente da errata |
| **R6.2-P03** | `P-B1-17(a)`: corrigir o comentário `[LIMITE DECLARADO]` de `ItemCostRuleService:424-429`, que ainda declara a divergência encerrada pela R6.2 | Dívida **textual** de código; não altera comportamento |
| **R6.2-P04** | `P-B1-17(b)`/`A-1`: exigir `value_resource_id` para `remove_resource` na escrita (`CostRuleValidator::assertEffectValues`) + `T-RL-16` | Dívida de **validação**; hoje a regra é gravável e inavaliável |
| **R6.2-P05** | A tela do gestor (**B2**) deve refletir a matriz (seletor de material/recurso só onde há insumo de valor) | Depende de `CB1-E09`/`CB1-E11` (`P-B1-16`) |
| **R6.2-P06** | Árvore com **9** `M`/`??` em `backend/` e **18** em `frontend/` herdados | Separar o commit da errata (só `docs/reports/`) do commit da `F4-HTTP-02` |

---

## 9. Declaração final

Esta entrega é **exclusivamente documental**. A correção foi aplicada **no contrato** (`docs/reports/GRAF-COM-B1-ARQ-02.md`, R6.2), acompanhada deste relatório. Nenhum arquivo de produto foi criado, alterado ou removido; **nenhum** build, suíte, migration, seed, commit, push ou deploy foi executado. O contrato **descreve** o comportamento que o motor e a superfície HTTP **já** têm, e o único item novo de implementação é **um teste** (`T-RL-15`), com dois débitos de código registrados em `P-B1-17` para a F4.

**Veredito: CONCLUÍDO (errata R6.2) — READY para homologação; sem commit.**

---
