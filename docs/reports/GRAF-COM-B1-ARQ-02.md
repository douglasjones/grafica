# GRAF-COM-B1-ARQ-02 — CONTRATO DE INTEGRAÇÃO DO MOTOR DE CUSTOS COM OS ITENS COMERCIAIS

**Produto:** GPROS Gráfica · **Módulo:** Comercial (B1) × Fichas Técnicas (motor L3)
**SPEC de origem:** GRAF-COM-B1-ARQ-02 (contrato de integração L2 × L3), revisada por **GRAF-COM-B1-ARQ-03** (R1: escopo de precificação, consistência documental e governança), por **GRAF-COM-B1-ARQ-04** (R2: gate de implementação, dependências por fase, sequência F1–F7 e responsabilidade dos hashes), por **GRAF-COM-B1-F3-03** (R3: mecanismo **R-1** de criação dos escopos de permissão — migration, não seeder) e por **GRAF-COM-B1-F3-CF-02A** (R4: contrato de erro para item com mais de uma ficha técnica com versão ativa) e por **GRAF-COM-B1-R5** (R5: estabilização do contrato HTTP de configuração comercial — ratificação de `D02`, emenda de `D03`, errata de `D04` e higiene de identificadores `D05`) e por **GRAF-COM-B1-R6** (R6: consolidação das decisões `D-0`…`D-9` do relatório `GRAF-COM-B1-F4-HTTP-01` no contrato HTTP de regras de custo — `CB1-E10`) e por **GRAF-COM-B1-R6-FIX-01** (R6.1: encerramento do STOP `R6-S01`/`P-B1-15` com o código **`configuration.reference_not_found`** — 404, L2 —, com resposta indistinguível entre referência inexistente e de outra empresa) e por **GRAF-COM-B1-F4-CF-03** (R6.2: **matriz de validação por `effect_type`** — a segunda metade da linha 1552 de §5.6.6, “insumo **usado pela versão**”, é **retirada** do contrato, mantida apenas a pertença à **empresa**, porque `replace_material`/`add_resource` existem para trazer insumo que a composição **ainda não usa** e `remove_resource` trata a ausência como *no-op* legítimo; §13.4 ganha `T-RL-15` e §18 ganha `P-B1-17`)
**Natureza desta entrega:** **especificação** — nenhum código, migration, dependência ou dado é alterado
**Data:** 10 de novembro de 2026

## 0. Controle do documento

| Campo | Valor |
| --- | --- |
| Documento | `docs/reports/GRAF-COM-B1-ARQ-02.md` |
| Revisão vigente | **R6.2** — correção pontual da **R6.1** (SPEC GRAF-COM-B1-F4-CF-03): substitui, em **§5.6.6**, a dimensão “`value_material_id`/`value_resource_id` … **usado pela versão**” pela **matriz de validação por `effect_type`** (§5.6.6, matriz `R6.2`; registro em §17.6) — a escrita exige do **insumo de valor** apenas **existência na empresa** (`404 configuration.reference_not_found`, `D-6`), e a pertença à **composição** continua exigida **só** do **alvo estrutural** (`422 configuration.rule_target_foreign`, `D-5`). Motivo, medido no código: `replace_material` (`ItemCostEffectApplier:328-356`) troca o `material_id` de um vínculo existente e `add_resource` (`:589-599`) **anexa** recurso ausente — os dois existem para trazer insumo que a versão **ainda não usa** —, `remove_resource` (`:628-640`, docblock `:609`) é *no-op* quando o recurso não está na etapa, e o alvo persistido **não** é reconferido porque a composição pode ser reescrita depois do cadastro (`ItemCostRuleService:186-188`). Propagação: §5.6.6 (linha 1552 + matriz nova), §5.6.9 (etapa 4), §8.2 (linha 18), §11.1 (aplicação), §13.4 (`T-RL-15`), §13.10 (19 na F4 / **68** no total), §17.5 (nota de recorte), §17.6 (novo), §18 (`P-B1-17`), §19, §20.1 (critérios 32–34), §20.2, §21 e anexos. **Nenhum** arquivo de produto, teste, migration ou dependência foi tocado; nenhuma das decisões `D-0`…`D-9` é reaberta e o **código já implementa** a matriz (§17.6). A **R6.1**, herdada integralmente, é — correção pontual da **R6** (SPEC GRAF-COM-B1-R6-FIX-01): **encerra `R6-S01`** acrescentando ao catálogo L2 o código **`configuration.reference_not_found`** (**404**, mensagem “Referência não encontrada.”), aplicável a referência inexistente **ou** inacessível por isolamento multiempresa — versão técnica, material e recurso —, com resposta **idêntica** nos dois casos. Propagação: §5.6.2/§5.6.6 (tabela e decisão `D-6`), §8.2 (linha **18**), §8.6, §11.1, §11.3, `T-RL-14` reescrito (§13.4), §13.10, gate §10.3, STOP §15.4 (14), §15.2.1, §15.3, §15.5, §17.5 (novo), §18 (`P-B1-15` **encerrada**), §19, §20.1 (critérios 29–31), §21 e anexos. **Nenhuma** das dez decisões `D-0`…`D-9` é reaberta e **nenhuma** linha de código, migration ou dependência foi tocada. A **R6**, herdada integralmente, é — consolidação das decisões `D-0`…`D-9` do relatório `GRAF-COM-B1-F4-HTTP-01` no contrato HTTP de regras de custo (**`CB1-E10`**): §5.6 reescrita como contrato completo (payload, `PUT` integral, `option_ids` transacional, estado, validação de escrita × aplicabilidade de cálculo, envelope `201`/`200` e whitelist de chaves); `configuration.rule_not_found` (**404**) entra no catálogo (§8.2, §11.1) por **`D-2`**; `configuration.rule_conflict` é **reclassificado** como erro de **avaliação** — `D-7` (§4.6, §4.13.2, §8.2, §11.1, §11.3, §19); `D-0` fixa a autoridade (gestor humano escreve com auditoria; **agente** segue categoria **B** e, sem mecanismo de aprovação, fica **`deny`**); as contradições `C-1`/`C-2`/`C-3` são corrigidas (§17.4). **Um STOP** foi registrado na R6 (`R6-S01`, §15.2/§18) — o `404` de **referência** não resolvida na escrita (`technical_sheet_version_id`, `value_material_id`, `value_resource_id`) não tinha **código** no catálogo homologado — e **encerrado na R6.1** (§17.5), que o define como `configuration.reference_not_found`. **Nenhuma** linha de código, migration ou dependência |
| Revisões anteriores | **R6** — consolidação das decisões `D-0`…`D-9` no contrato de `CB1-E10` (§5.6 reescrita), com `configuration.rule_not_found` (§8.2/§11.1), a reclassificação de `configuration.rule_conflict` como erro de **avaliação** e as erratas `C-1`/`C-2`/`C-3` (§17.4) — o STOP `R6-S01` que ela devolveu foi **encerrado pela R6.1** (§17.5); **R5** — estabilização do contrato HTTP de configuração comercial (SPEC GRAF-COM-B1-R5): `D02` ratifica a forma **plana** das medidas (`width_m`/`height_m`/`area_m2` em `data`) e `choices[].catalog_item_attribute_id`; `D03` transfere `T-CF-09` ao gate da **F4**; `D04` documenta `GET /commercial/configurations` como listagem; `D05` fecha a numeração `CB1-*` (§17.3); **R4** — contrato de erro da ambiguidade de versão ativa (SPEC GRAF-COM-B1-F3-CF-02A): código aditivo `configuration.item_multiple_active_versions` (**422**, L2) em §8.2 e §11.1, **sem** seleção automática da versão técnica e **preservando** o mecanismo **R-1** da R3; **R3** — alinhamento ao mecanismo **R-1**: os escopos de permissão do B1 nascem por **migration de provisionamento** em `migrations-core`, não por `CoreModuleSeeder` (SPEC GRAF-COM-B1-F3-03); **R2** — gate de implementação, dependências por fase, sequência F1–F7 e responsabilidade dos hashes (SPEC GRAF-COM-B1-ARQ-04); **R1** — escopo de precificação do B1, consistência documental e governança (SPEC GRAF-COM-B1-ARQ-03, 4-nov-2026); **R0** — primeira emissão do contrato (3 de novembro de 2026) |
| Entrada | SPEC **GRAF-COM-B1-R6** + R5 deste documento + `docs/reports/GRAF-COM-B1-F4-HTTP-01-relatorio.md` (§10/§11 — as dez lacunas `D-0`…`D-9` e as três contradições `C-1`/`C-2`/`C-3`) + código real de `Modules/Commercial` (`CostRuleValidator` 1-722, `ItemCostEffectRule`, `ItemCostCodes`, `CostRuleVocabulary`, `ItemCostEffectApplier`, `Routes/api.php`) + `ItemConfigurationController`/`ItemConfigurationException` como padrão de envelope; base histórica: SPEC **GRAF-COM-B1-R5** + R4/R3/R2/R1/R0 deste documento + `docs/reports/GRAF-COM-B1-F3-CF-04A-relatorio.md` + `docs/reports/GRAF-COM-B1-UX-01-relatorio.md` + `docs/reports/GRAF-COM-B1-DIAG-01.md` + `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` **R1** (inclui §9.3, §7.9 e o registro **DP-A…DP-M**) |
| Saída | Contratos de composição, fluxo ponta a ponta, estruturas mínimas, validação/erros, compatibilidade, matriz de testes, impacto, riscos/pendências e sequência recomendada — com as decisões `D-B1-01`…`D-B1-09` incorporadas (§16), as inconsistências da R0 corrigidas (§17), o **gate único de implementação** (§10.3, R2), a **fase única dos hashes** (§6.3.1, R2), o envelope real de §5.3 e a listagem de §5.2 (R5) e, na **R6**, o **contrato completo de `CB1-E10`** (§5.6), o código `configuration.rule_not_found` (§8.2/§11.1), a **reclassificação** de `rule_conflict` (§4.6/§4.13.2/§11.3) e as correções `C-1`/`C-2`/`C-3` (§17.4), com os critérios de aceite 23–28 (§20.1) e, na **R6.1**, o código `configuration.reference_not_found` (§8.2 linha 18 / §11.1) que encerra `R6-S01`/`P-B1-15`, com `T-RL-14` cobrindo referência inexistente **e** estrangeira sob resposta indistinguível (§13.4), o registro em §17.5 e os critérios 29–31 (§20.1) e, na **R6.2**, a **matriz de validação por `effect_type`** (§5.6.6) que **retira** de `value_material_id`/`value_resource_id` a exigência “insumo usado pela versão” — mantida **apenas** a pertença à **empresa** —, com `T-RL-15` (§13.4), `P-B1-17` (§18) e os critérios 32–34 (§20.1) |
| Executado nesta rodada | **[R6]** leitura integral de `CostRuleValidator` (722 linhas), `ItemCostCodes` (22 constantes públicas = **16** códigos + 3 HTTP + 3 tabelas), `ItemCostEffectRule` (29 colunas), `CostRuleVocabulary` e `ItemCostEffectApplier` (conflict check em `:940-966`), confrontando cada uma das **dez** lacunas do relatório `F4-HTTP-01` com o código **real** e com as decisões do Gerente; `grep` de `cost-rules` em `Routes/api.php` = **0** (superfície inexistente) e no contrato (dispersão mapeada). Correção **somente** de prosa e tabelas — nenhuma alteração de código. A **R5** conferiu quatro pontos contra o código; a **R4** redigiu `I-18`…`I-20`; a **R3** redigiu `I-13`…`I-17`; a **R2** executou C1–C6; a **R1** leu código via CodeGraph. **[R6.2]** releitura dirigida de `ItemCostEffectApplier` (`replaceMaterial:328-356`, `addResource:547-604`, `removeResource:616-641`/docblock `:609`, `removeStage:653`), `CostRuleVocabulary` (`:82`, `:98-105`), `ItemCostRuleService` (`:186-188`, `:435-464`) e `ItemCostCodes` (**18** constantes de `code`), para decidir o destino da segunda metade de §5.6.6; nenhum arquivo de código foi escrito |
| **NÃO executado nesta rodada** | Nenhum build, suíte, migration, seed, commit, push ou deploy. Nenhuma alteração de `backend/`, `frontend/`, migration ou dependência |
| Estado | **AGUARDANDO HOMOLOGAÇÃO DO GERENTE (R6.2)** — `D-B1-01`…`D-B1-09` **aprovadas**; `D-B1-10`, `D-B1-11` e `D-B1-12` (§15.2) seguem **pendentes** e **não** bloqueiam F1–F4 (§10.3). As decisões `D-0`…`D-9` estão **incorporadas** (§17.4) **integralmente**: o único ponto que a R6 devolveu ao Gerente como **`R6-S01`** (código do `404` de **referência** não resolvida na escrita, §15.2/§18) foi **encerrado na R6.1** com `configuration.reference_not_found` (§17.5), sem pendência de contrato remanescente. A **F4-HTTP** continua **não iniciada** e a F4 só começa com a homologação desta revisão **e** a autorização específica da fase (§10.3). A **F4** e qualquer trabalho de frontend (FE-02) continuam parados até a homologação **e** a autorização específica da fase (§10.3). **[R6.2]** A dimensão contratual que a **F4-HTTP** havia declarado como **desvio** (`P01` do relatório `GRAF-COM-B1-F4-HTTP-02`: “insumo **usado pela versão**”) está **encerrada no contrato**: §5.6.6 passa a ter **matriz por `effect_type`** (§17.6) e a entrega **já a cumpre** — a única obrigação aberta é **um teste** (`T-RL-15`, §13.4), sem alteração de código, e o comentário `[LIMITE DECLARADO]` de `ItemCostRuleService:424-429` fica registrado em `P-B1-17` (§18) para correção textual na F4 |

### 0.1 Descoberta de código (CodeGraph)

Conforme `AGENTS.md`, a descoberta começou pelo índice de código:

| Consulta | Objetivo |
| --- | --- |
| `TechnicalSheetCostService calculate zeroCostBlockers buildResult` | contrato público e núcleo aritmético do motor L3 |
| `TechnicalSheetController versionCost TechnicalSheetCostRequest` | superfície HTTP e envelope de resposta do custo |
| `TechnicalSheetReadinessService evaluate stageBlockers materialBlockers` | portão de aptidão R-16 (15 códigos) |
| `TechnicalSheetVersion TechnicalSheetStage TechnicalSheetStageMaterial TechnicalSheetStageResource` | modelo de dados que o motor consome |
| `CatalogItem CatalogItemService CatalogItemPresenter Commercial Routes` | superfície comercial existente (L2) |

**[R1]** A revisão de 4 de novembro de 2026 refez a descoberta com as mesmas consultas, acrescentando `TechnicalSheetStage setupCostMode chargesDeclaredSetupCost chargesResourceSetupCost` e `UnitVocabulary DIMENSIONS LABELS` para conferir os itens de consistência de §17. Nenhuma consulta retornou índice desatualizado; `codegraph sync` não foi necessário.

Complementos por leitura direta (apenas para linhas e trechos que o índice não detalha): `TechnicalSheetService::find/findVersion`, `TechnicalSheetCostCalculationTest`, `CoreModuleSeeder`, `BcMath`, `UnitVocabulary`, `AuditLogService`, `VerifiesCompanyIsolation`, `frontend/services/technicalSheetService.ts` e as migrations de `migrations-core`.

O índice estava atualizado (nenhum arquivo de código foi alterado nesta rodada); `codegraph sync` não foi necessário.

### 0.2 Escopo

**Dentro do escopo desta especificação**

1. Contratos propostos e responsabilidades entre L2 (Comercial) e L3 (motor de custo).
2. Fluxo ponta a ponta do cálculo de custo de um item comercial configurado.
3. Estruturas de dados mínimas necessárias (sem `migration` executada).
4. Regras de validação e erros.
5. Estratégia de compatibilidade com o motor e os contratos atuais.
6. Matriz de testes necessária.
7. Impacto nos módulos existentes.
8. Riscos e pendências.
9. Sequência recomendada de implementação (**não executada**).
10. **[R1]** O **escopo funcional de precificação do B1** — mecanismo de formação de preço sobre o custo apurado, política configurável, estados/erros e snapshot (§4.12 e §7). A R0 tratava precificação como assunto exclusivo de B2/B3; a correção está registrada em §17 (item I-01).

**Fora do escopo**

- Implementar qualquer contrato, tabela, rota, service, tela ou teste.
- **Escolher** parâmetros de precificação: valor de margem/markup, percentual de despesa (fixa, financeira, tributária), piso de venda, alçada de desconto, regra de arredondamento comercial, tabela de preço por cliente/segmento/volume e vigência (**DP-A…DP-F**, **DP-L**, **DP-M**). A **mecânica** é especificada; o **número** é decisão do Gerente (DA-03, `GRAF-COM-01-B` §7.9).
- Emissão de orçamento/proposta (B2), aprovação comercial (B3) e agentes de IA executando venda.
- Imposição, cálculo de aproveitamento de corte, nesting, sangria ou qualquer otimização de plano de corte.
- Alterar `calculate()`, `TechnicalSheetCostRequest`, o envelope `ready/status/blockers/result`, as escalas decimais, as fórmulas do motor ou o significado de `waste_percent` (§4.3).

### 0.3 Convenção de classificação das afirmações

Todo parágrafo com carga técnica relevante é marcado:

| Marca | Significado |
| --- | --- |
| **[FATO]** | Verificado no código ou nos documentos citados, com arquivo e linha quando aplicável |
| **[INFERÊNCIA]** | Dedução a partir dos fatos, sem confirmação direta no código |
| **[RECOMENDAÇÃO]** | Proposta desta especificação, sujeita a aprovação |
| **[DECISÃO]** | Escolha de produto/engenharia que **exige** aprovação do Gerente antes de implementar (registrada em §15.2) |

### 0.4 Base de evidência (o que esta especificação leu)

| Fonte | Papel |
| --- | --- |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php` | motor L3 — núcleo e portões |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php` | aptidão R-16 (15 códigos) |
| `backend/app/Modules/TechnicalSheets/Controllers/TechnicalSheetController.php` | `versionCost` (:207-247) e mapeamento de erros |
| `backend/app/Modules/TechnicalSheets/Requests/TechnicalSheetCostRequest.php` | validação de `quantity` |
| `backend/app/Modules/TechnicalSheets/Models/*` | `TechnicalSheetVersion`, `Stage`, `StageMaterial`, `StageResource`, `Variable` |
| `backend/app/Modules/TechnicalSheets/Routes/api.php` | rota de custo (:47-50) e gate de módulo |
| `backend/app/Modules/Commercial/*` | `CatalogItem` + service/controller/presenter/rotas (superfície L2) |
| `backend/database/seeders/CoreModuleSeeder.php` (:168-208) | slugs de funcionalidade existentes |
| `backend/database/migrations-core/*` | estado do schema (96 migrations, incluindo `2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages`) |
| `backend/app/Modules/TechnicalSheets/Support/BcMath.php`, `backend/app/Modules/TechnicalSheets/Support/UnitVocabulary.php` | aritmética decimal e vocabulário de dimensões (ambos em L3, não em `App\Support`) |
| `backend/tests/Feature/TechnicalSheetCostCalculationTest.php` | 19 testes que fixam o comportamento do motor |
| `backend/tests/Support/VerifiesCompanyIsolation.php` | harness de isolamento multiempresa (B0.3) |
| `docs/reports/GRAF-COM-B1-DIAG-01.md` | diagnóstico das lacunas (C-01…C-10, A-01…A-25) |
| `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` R1 | camadas, autonomia A/B/C, proibições e STOPs |

### 0.5 Como esta especificação honra as decisões já aprovadas

| # | Decisão aprovada | Onde é honrada |
| --- | --- | --- |
| 1 | Alternativa **A-2** (configuração comercial sobre ficha técnica versionada, sem novo motor) | §1.1, §2, §3 (motor único), §5.6 |
| 2 | **P-01** habilitada: extensão **aditiva e controlada** do motor | §3.2-§3.4, §12.2 (refatoração interna sem mudar fórmula) |
| 3 | Preservar `calculate()` e seus contratos públicos | §3.9, §12.1, §13.1 (teste de equivalência) |
| 4 | Reutilizar a aritmética de L3; revalidar R-16 e D-2; manter D-5 | §3.5-§3.8 |
| 5 | Persistir os valores usados no cálculo (snapshot) | §6 |
| 6 | Isolamento multiempresa em todas as entradas | §2.4, §8, §13.6 |
| 7 | Custos produtivos independentes da formação de preço (`DA-05`) | §4.10, §7 |
| 8 | Autoridade única de escrita e restrições de agentes de IA | §8.5 |
| 9 | Sem percentuais/políticas não aprovadas | §7.3 (sem `PricingPolicy` ⇒ `422`) |

### 0.6 Histórico de revisões

| Revisão | Data | Objeto | O que mudou | Situação |
| --- | --- | --- | --- | --- |
| **R0** | 3-nov-2026 | Contrato de integração L2 × L3 (SPEC GRAF-COM-B1-ARQ-02) | Emissão inicial: composição, núcleo compartilhado, configuração declarativa, snapshot, contrato HTTP, matriz de testes, riscos | Substituída pela R1 |
| **R1** | 4-nov-2026 | Revisão de escopo, consistência e governança (SPEC GRAF-COM-B1-ARQ-03) | (a) precificação passa a integrar o escopo do B1 como **mecanismo** (§4.12, §7); (b) `D-B1-01`…`D-B1-09` incorporadas e rastreadas (§16); (c) 12 inconsistências da R0 corrigidas (§17); (d) três decisões **novas** abertas (§15.2: `D-B1-10`, `D-B1-11`, `D-B1-12`); (e) seções finais de entrega: matriz de decisões, inconsistências, pendências, sequência, aceite e declaração de ausência de implementação (§16-§21) | Substituída pela R2 |
| **R2** | 4-nov-2026 | Correção documental final: gate de implementação, dependências por fase, sequência e hashes (SPEC GRAF-COM-B1-ARQ-04) | (a) **C1** — gate único de implementação em **§10.3**, referenciado por §0, §14.3, §15.2, §15.5, §15.6, §19 e §21, eliminando a afirmação de bloqueio integral (`D-B1-10…12` **não** bloqueiam F1–F4); (b) **C2** — dependências por fase revistas em §10, §15 e §19 (F5 ← `D-B1-10`; efeito `add_stage` ← `D-B1-11`; F6 ← `D-B1-12` + política; F7 ← fases anteriores + evidências); (c) **C3** — “seis fases” corrigido para **sete fases (F1–F7)** em §10; (d) **C4** — fase única dos hashes em **§6.3.1** (implementados em **F4**, persistidos em **F5**), com §10.1, §13.4, §13.10, §16.1 e §19 alinhados e a divergência da R1 registrada em `P-B1-13`; (e) **C5** — precificação **preservada** sem nenhum parâmetro acrescentado, F6 bloqueada por `D-B1-12` + política aprovada; (f) **C6** — rastreabilidade em §0.6, §16.1, §18, §19 e §20.1 | Substituída pela R3 |
| **R3** | 5-nov-2026 | Alinhamento ao **mecanismo R-1** de criação dos escopos de permissão do B1 (SPEC GRAF-COM-B1-F3-03) | (a) **`I-13`** — `D-B1-07` passa a prescrever criação por **migration de provisionamento** em `migrations-core` (**M-A**/**M-B**), com `commercial.pricing_policies` criado por migration própria na **F6**; (b) **`I-14`** — §9.6 sem `CoreModuleSeeder` e com M-A nascendo com `route = NULL` (não publica menu); (c) **`I-15`** — §10.1 deixa de listar `CoreModuleSeeder.php` como arquivo alterado em F2/F6; (d) **`I-16`** — mapa de impacto §14.1 troca a linha do seeder por "escopos + concessões por migration"; (e) **`I-17`** — gate de F3 (§19) exige `D-B1-07` **por migration**; (f) **§17.1** novo com a tabela de correções e o porquê técnico (`gpros:provision-core` bloqueado fora de local/development/testing e `updateOrCreate(..., ['is_active' => true])` reativando módulo desativado) | Substituída pela R4 |
| **R4** | 5-nov-2026 | Contrato de erro para **item com mais de uma ficha técnica com versão ativa** (SPEC GRAF-COM-B1-F3-CF-02A), desbloqueio de `F3-CF-02` (`F3-CF-02-P02`) | (a) **`I-18`** — linha **16** em **§8.2** (`422 configuration.item_multiple_active_versions`, erro ancorado em `errors.catalog_item_id`) e linha correspondente em **§11.1**, com a **mesma string**, o mesmo HTTP e a mesma camada; (b) **`I-19`** — registro de que **não existe seleção automática** da versão técnica (0 fichas com versão ativa ⇒ `item_without_active_version`; 1 ⇒ derivada no servidor; 2+ ⇒ erro nomeado), por **P12**/`P3`; (c) **`I-20`** — **múltiplas fichas por item** permanecem estruturalmente possíveis (índice **não único** `technical_sheets_company_item_index`), sem migration, unicidade ou regra nova; (d) **§17.2** novo com a rastreabilidade `I-18`…`I-20`. Nenhum código anterior renomeado, nenhuma decisão reaberta, nenhuma regra de cálculo, persistência ou segurança tocada | Substituída pela R5 |
| **R5** | 9-nov-2026 | Estabilização do contrato **HTTP** de configuração comercial (SPEC GRAF-COM-B1-R5), sobre o que já está implementado e homologado em `F3-CF-04A` e `UX-01` | (a) **`I-21`/`D02`** — §5.3 passa a mostrar o envelope **real**: medidas **planas** (`width_m`, `height_m`, `area_m2`) dentro de `data`, `choices[].catalog_item_attribute_id`, `catalog_item`/`technical_sheet` resumidos e `message` nas respostas de escrita — **não existe** objeto `measures`; (b) **`I-22`/`D03`** — `T-CF-09` sai do gate da **F3** e passa ao gate da **F4** (§13.3, §13.4, §13.10, §19), sem eliminar a cobertura (61 linhas preservadas); (c) **`I-23`/`D04`** — `GET /commercial/configurations` documentado em §5.2 como **listagem paginada** com filtros, ordenação e envelope `data`+`meta`; (d) **`I-24`/`D05`** — numeração `CB1-*` fechada: `CB1-01`…`CB1-15` = contratos (§1.2), superfície HTTP = `CB1-E01`…`CB1-E11`, `CB1-16` declarado **vago**, `CB1-17` resolvido como o endpoint de **cópia** (`CB1-E08`, F5); (e) **`I-25`** — decisão de UX registrada: a configuração é usada **dentro do processo comercial**, **sem** ponto de entrada, aba ou ação no **Catálogo** (`D-UX-01` = **b**); (f) **§17.3** novo com a tabela das cinco correções e o que a R5 **não** fez; (g) critérios de aceite **17–22** em §20.1. Nenhum identificador de contrato renumerado, nenhuma decisão reaberta, nenhuma regra de cálculo, persistência ou segurança tocada, **nenhuma linha de código alterada** | Substituída pela R6 |
| **R6** | 10-nov-2026 | Consolidação das decisões `D-0`…`D-9` do relatório `GRAF-COM-B1-F4-HTTP-01` no contrato **HTTP** de regras de custo (`CB1-E10`) (SPEC GRAF-COM-B1-R6) | (a) **§5.6 reescrita** como contrato completo de `CB1-E10`: autoridade (`D-0`), payload com **escopo explícito** (`D-1`), `PUT` de **substituição integral** (`D-3`), `option_ids` **transacional** (`D-4`), validação de escrita × aplicabilidade de cálculo (`D-5`), `404` para referência de outra empresa (`D-6`), `is_active` fora da superfície (`D-8`), envelope `201`/`200` e **whitelist** de chaves (`D-9`); (b) **`D-2`** — `configuration.rule_not_found` (**404**, L2) entra em §8.2 e §11.1; (c) **`D-7`** — `configuration.rule_conflict` **deixa de ser erro de escrita** e passa a **erro de avaliação** (§4.6, §4.13.2, §8.2, §11.1, §11.3, §13.4, §19); (d) **`C-1`/`C-2`/`C-3`** corrigidas (§17.4): pertença de alvo na escrita, `Request` da **F4** (não da F7) e conflito × escrita; (e) `CB1-E09`/`CB1-E11` registrados como **dependência** da tela do gestor (B2) (§5.6.8, §18 `P-B1-16`); (f) matriz com **6** linhas novas `T-RL-09`…`T-RL-14` (§13.4/§13.10) e critérios de aceite **23–28** (§20.1). **Um STOP** devolvido ao Gerente (`R6-S01`): o `404` de **referência** não resolvida na escrita não tem código no catálogo homologado | Substituída pela R6.1 |
| **R6.1** | 10-nov-2026 | Correção contratual pontual da **R6** — encerramento de `R6-S01`/`P-B1-15` (SPEC GRAF-COM-B1-R6-FIX-01) | (a) **código novo** `configuration.reference_not_found` (**404**, L2, “Referência não encontrada.”) em **§11.1**, aplicável a referência inexistente **ou** inacessível por isolamento multiempresa — `technical_sheet_version_id`, `value_material_id`, `value_resource_id`; (b) **linha 18** em **§8.2** com a mesma string, o mesmo HTTP e a mesma camada, mais a nota de **indistinguibilidade** entre inexistente e estrangeira; (c) §5.6.2/§5.6.6 deixam de citar `R6-S01` e passam a citar o código, com a distinção **alvo** (`422 rule_target_foreign`, `D-5`) × **referência** (`404 reference_not_found`, `D-6`); (d) **§8.6**, **§11.3** e **§13.10** alinhados; (e) **`T-RL-14` reescrito** para cobrir referência inexistente **e** de outra empresa exigindo resposta **indistinguível** (contagem da matriz **inalterada**: 67 linhas / 62 novos); (f) gate **§10.3**, STOP **§15.4 (14)**, **§15.2.1**, **§15.3**, **§15.5**, **§17.5** (novo), **§18** (`P-B1-15` encerrada), **§19**, **§20.1** (critérios 29–31), **§21** e anexos atualizados. **Nenhuma** decisão `D-0`…`D-9` reaberta; nenhuma alteração de código, migration, dependência ou teste | Substituída pela R6.2 |
| **R6.2** | 10-nov-2026 | Correção pontual da **R6.1** — **matriz de validação por `effect_type`**: a distinção entre **alvo estrutural** e **insumo de valor** na escrita de `CB1-E10` (SPEC GRAF-COM-B1-F4-CF-03), resposta ao `P01` do relatório `GRAF-COM-B1-F4-HTTP-02` | (a) **§5.6.6 (linha 1552)** — a dimensão “`value_material_id`/`value_resource_id` … **usado pela versão**” é **retirada** do contrato: do **insumo de valor** a escrita exige apenas **existência na empresa** (`404 configuration.reference_not_found`, `D-6`), e a pertença à **composição** continua exigida **só** do **alvo estrutural** (`422 configuration.rule_target_foreign`, `D-5`), porque `replace_material`/`add_resource` existem para trazer insumo que a versão **ainda não usa** e `remove_resource` trata a ausência como *no-op* legítimo; (b) **matriz `R6.2`** `effect_type` × alvo exigido × insumo de valor × o que o motor faz, com os **oito** efeitos ativos + o desabilitado + o vocabulário; (c) **§17.6** novo — `R6.2-1`…`R6.2-6` e achado `A-1` (`remove_resource` sem `value_resource_id` é gravável, mas inavaliável); (d) propagação em §5.6.9, §8.2 (linha 18), §11.1, §13.4 (`T-RL-15`), §13.10 (F4 **19** / total **68**), §17.5, §18 (`P-B1-17`), §19, §20.1 (critérios 32–34), §20.2, §20.3, §21 e anexos; (e) **§0.6** — registro desta revisão (linha do histórico + parágrafo de preservação `[R6.2]`), acrescentado pela `GRAF-GIT-14-FIX-01`. **Nenhuma** decisão `D-0`…`D-9` reaberta; nenhum `code`, HTTP, camada ou `message` alterado; nenhuma linha de código, migration, teste ou `frontend/` tocada | **Vigente** |

**[R1] O que a R1 preserva da R0, sem reabrir:** a alternativa **A-2**, a extensão aditiva do motor (P-01), o motor único de custo, a projeção da versão para DTO, a configuração declarativa com vocabulário fechado de efeitos, o snapshot append-only com dois hashes, as cinco migrations, a matriz de testes e a sequência de fases. A R1 **não** reescreve o documento: corrige pontos localizados e acrescenta o que faltava, registrando cada correção em §17.

**[R2] O que a R2 preserva da R1, sem reabrir:** todas as decisões aprovadas (`D-B1-01`…`D-B1-09`, incluindo `D-B1-06` — dois hashes — e `D-B1-08`), as **três decisões pendentes** (`D-B1-10`, `D-B1-11` e `D-B1-12` continuam **pendentes**), o escopo funcional de precificação do B1 como **mecanismo** (§4.12/§7, sem nenhum parâmetro presumido), as cinco migrations, o vocabulário fechado de efeitos, a matriz de testes (§13, 61 linhas) e a ordem técnica F1→F7. A R2 é uma correção **de sequência, dependência e governança**: nenhuma seção de contrato foi reescrita, nenhuma decisão aprovada foi reaberta e nenhuma decisão nova foi tomada — a única divergência que a documentação não resolvia por si foi registrada como pendência (`P-B1-13`, §18).

**[R3] O que a R3 preserva da R2, sem reabrir:** todas as decisões aprovadas (`D-B1-01`…`D-B1-09`), as **três decisões pendentes** (`D-B1-10`, `D-B1-11`, `D-B1-12`), o gate único de implementação (§10.3) e a sequência F1→F7, o escopo de precificação como **mecanismo** (§4.12/§7, sem parâmetro presumido), o vocabulário fechado de efeitos, o snapshot com dois hashes e a matriz de testes (§13). A R3 corrige **um único ponto factual** — o **mecanismo** de criação dos escopos (seeder → migration) — e suas cinco consequências de rastreabilidade (`I-13`…`I-17`, §17.1); nenhuma outra seção foi reescrita e nenhuma decisão nova foi tomada.

**[R4] O que a R4 preserva da R3, sem reabrir:** todas as decisões aprovadas (`D-B1-01`…`D-B1-09`), as **três decisões pendentes** (`D-B1-10`, `D-B1-11`, `D-B1-12`), o gate único de implementação (§10.3) e a sequência F1→F7, o mecanismo **R-1** da R3 (§9.6, `D-B1-07`), o escopo de precificação como **mecanismo** (§4.12/§7, sem parâmetro presumido), o vocabulário fechado de efeitos, o snapshot com dois hashes e a matriz de testes (§13, **61** linhas — a R4 **não** acrescenta caso de teste). A R4 mexe **apenas no contrato de erros**: **um** código aditivo, presente em §8.2 e §11.1 com a mesma string, os parágrafos de leitura obrigatória que o acompanham e a rastreabilidade em §17.2. Nenhum código anterior mudou de string, HTTP ou camada; nenhuma fórmula, escala, portão, migration, permissão, seeder ou regra de cálculo foi tocada.

**[R5] O que a R5 preserva da R4, sem reabrir:** todas as decisões aprovadas (`D-B1-01`…`D-B1-09`), as **três decisões pendentes** (`D-B1-10`, `D-B1-11`, `D-B1-12`), o gate único de implementação (§10.3) e a sequência F1→F7, o mecanismo **R-1** da R3 (§9.6, `D-B1-07`), o contrato de erro da R4 (§8.2/§11.1), o escopo de precificação como **mecanismo** (§4.12/§7, sem parâmetro presumido), o vocabulário fechado de efeitos, o snapshot com dois hashes, a matriz de testes (§13, **61** linhas) e o vocabulário de erro (§8.2, sem código novo). A R5 é **fidelidade ao código já entregue**: os quatro pontos que ela corrige (envelope de §5.3, gate de `T-CF-09`, listagem de §5.2, numeração `CB1-*`) são divergências **entre o documento e a API real**, não mudanças de requisito. Nenhum endpoint, campo, filtro, permissão, código de erro, fórmula ou fase teve o **comportamento** alterado; nenhuma decisão de produto foi tomada — a única decisão registrada (`I-25`) é a **confirmação** da decisão de UX já tomada no `UX-01`, restringindo (não ampliando) a superfície de frontend.

**[R6] O que a R6 preserva da R5, sem reabrir:** todas as decisões aprovadas (`D-B1-01`…`D-B1-09` — inclusive `D-B1-05`, cujo `409` de conflito **continua valendo**, apenas no lugar correto: a **avaliação**, não a escrita), as **três decisões pendentes** (`D-B1-10`, `D-B1-11`, `D-B1-12`), o gate único de implementação (§10.3) e a sequência F1→F7, o mecanismo **R-1** (§9.6), o contrato de erro da R4, o envelope real de §5.3, a série `CB1-E01`…`CB1-E11` (§5.2), o vocabulário fechado de efeitos, o snapshot com dois hashes e o escopo de precificação como **mecanismo**. A R6 **não** altera nenhuma **string** de código existente, nenhum **HTTP** já homologado e nenhuma **camada** de código entregue: `Rule_effect_unsupported`, `rule_target_foreign`, `rule_condition_invalid`, `rule_conflict`, `rule_money_forbidden` e `rule_precedence_duplicated` continuam, em `ItemCostCodes`, com as mesmas 16 constantes de erro, os mesmos status (`STATUSES`) e as mesmas mensagens (`MESSAGES`) — a **R6.1** não muda esse número: o código que ela acrescenta é **contrato** e só vira constante na **F4** (§11.1). O que a R6 corrige é a **classificação documental** desses códigos (a que camada do fluxo cada um pertence) e o que elas **acrescentam** é contrato — §5.6 e **dois** códigos novos: `configuration.rule_not_found` (`D-2`) e `configuration.reference_not_found` (`D-6`, **R6.1**) —, sempre em cima do que o `CostRuleValidator` e o `ItemCostEffectApplier` **já fazem**. Nenhuma fórmula, escala, portão do motor, migration, permissão, seeder ou regra de cálculo foi tocada; nenhuma decisão de produto foi tomada além das que o Gerente respondeu (`D-0`…`D-9`).

**[R6.1] O que a R6.1 preserva da R6, sem reabrir:** **todas** as dez decisões `D-0`…`D-9` — inclusive `D-6`, cuja *política* (`404` sem revelar existência) continua **idêntica**: o que a R6.1 acrescenta é o **código** que faltava, não a decisão —, a §5.6 como contrato completo de `CB1-E10`, `configuration.rule_not_found` (`D-2`), a reclassificação de `configuration.rule_conflict` como erro de **avaliação** (`D-7`), as erratas `C-1`/`C-2`/`C-3` (§17.4), o gate único de implementação (§10.3), a sequência F1→F7, o mecanismo **R-1** (§9.6), o envelope real de §5.3, a série `CB1-E01`…`CB1-E11`, o vocabulário fechado de efeitos, o snapshot com dois hashes e o escopo de precificação como **mecanismo**. A R6.1 é **um código novo e a sua propagação**: nenhuma string de código existente mudou de nome, HTTP ou camada; **nenhuma** linha de `backend/`, `frontend/`, migration ou teste foi tocada; nenhuma decisão de produto foi tomada além da que o Gerente deu ao responder `R6-S01` (opção **b** da `P-B1-15`, com o nome `configuration.reference_not_found`). A contagem da matriz de testes **não** muda: `T-RL-14` foi **reescrito**, não acrescentado (67 linhas / 62 testes novos, §13.10).

**[R6.2] O que a R6.2 preserva da R6.1, sem reabrir:** **todas** as dez decisões `D-0`…`D-9` — em particular `D-5` (`422 configuration.rule_target_foreign` para o **alvo estrutural**) e `D-6` (`404 configuration.reference_not_found`, sem revelar existência e **indistinguível** entre referência inexistente e de outra empresa) —, `configuration.rule_not_found` (`D-2`), a reclassificação de `configuration.rule_conflict` como erro de **avaliação** (`D-7`), as erratas `C-1`/`C-2`/`C-3` (§17.4), o gate único de implementação (§10.3), a sequência F1→F7, o mecanismo **R-1** (§9.6), o envelope real de §5.3, a série `CB1-E01`…`CB1-E11`, o vocabulário fechado de efeitos, o snapshot com dois hashes e o escopo de precificação como **mecanismo**. A R6.2 é **um recorte de §5.6.6 e a sua propagação**: nenhuma string de código mudou de nome, HTTP ou camada; **nenhuma** linha de `backend/`, `frontend/`, migration ou teste foi tocada; nenhuma decisão de produto foi tomada. A matriz de testes **cresce em uma única linha** — `T-RL-15`, só na **F4** (18 → **19** na fase; 67 → **68** no total) —, porque a errata **acrescenta** um caso que a R6.1 não cobria (insumo **fora** da composição é aceito na escrita) em vez de reescrever um caso existente. `D-5` **não** foi reaberta: o que a R6.2 corrige é a **dimensão do campo** — pertença à composição é exigência do **alvo**, não do **insumo de valor** —, e `D-6` continua sendo o **único** portão do insumo de valor.

---

## 1. Contratos propostos e responsabilidades

### 1.1 Princípios que governam o contrato

**[RECOMENDAÇÃO]** Os princípios abaixo são a base de todas as decisões deste documento. P1–P8 vêm do diagnóstico `GRAF-COM-B1-DIAG-01`; P9–P12 são próprios desta especificação.

| ID | Princípio | Consequência prática |
| --- | --- | --- |
| P1 | **Motor único de custo** | Nenhuma fórmula monetária nova. L2 descreve a composição; L3 calcula. |
| P2 | **Composição, não preço** | L2 nunca envia custo unitário, total ou preço. Insumos monetários são resolvidos por L3 no banco. |
| P3 | **Versionamento explícito** | A configuração comercial referencia uma versão **específica** da ficha; trocar de versão é ato explícito. |
| P4 | **Sem confiança na entrada** | Toda referência (material, recurso, operação, item, versão, empresa) é revalidada por L3 no momento do cálculo. |
| P5 | **Snapshot imutável** | O que foi calculado é gravado e nunca reescrito; recalcular cria novo snapshot. |
| P6 | **Isolamento por empresa** | Toda consulta e toda referência carregam `company_id`; nada atravessa empresas. |
| P7 | **Compatibilidade total** | `calculate()` e o envelope `ready/status/blockers/result` permanecem byte a byte iguais. |
| P8 | **Sem política presumida** | Nenhum percentual, margem, piso ou vigência é inventado. |
| P9 | **Núcleo aritmético único** | Um só caminho de cálculo serve a ficha e o item comercial; não há segunda implementação. |
| P10 | **Composição imutável e determinística** | A composição é um objeto somente-leitura, com `hash` canônico; mesma entrada ⇒ mesma saída. |
| P11 | **Fronteira explícita de camada** | L2 não calcula dinheiro; L3 não conhece orçamento, margem, markup ou preço. |
| P12 | **Falha explícita e determinística** | Conflito, ambiguidade ou referência quebrada geram erro nomeado — nunca "o último vence". |



### 1.2 Mapa de contratos

**[RECOMENDAÇÃO]** Quinze contratos compõem a integração. Nenhum deles existe hoje no código; os nomes são propostas desta especificação.

| ID | Contrato | Camada | Responsabilidade | Proibições |
| --- | --- | --- | --- | --- |
| CB1-01 | `TechnicalSheetCostComposition` (DTO `readonly`) | L3 | Representar **estruturalmente** o que será custeado: identificação da versão/ficha/item, `base_quantity`, `base_unit`, fator comercial, etapas, materiais e recursos declarados | Não contém dinheiro, preço, margem, total nem Eloquent |
| CB1-02 | `CompositionStage` (DTO `readonly`) | L3 | Uma etapa: `sequence`, operação, tempos, custo de preparação e modalidade, terceirização, materiais e recursos | Não calcula nada |
| CB1-03 | `CompositionMaterialLink` (DTO `readonly`) | L3 | Um vínculo material↔etapa: `material_id`, quantidade **declarada**, unidade, fator para unidade do material, fator para unidade base, `waste_percent`, `consumption_mode` | Não calcula consumo final, não multiplica por quantidade |
| CB1-04 | `CompositionResourceLink` (DTO `readonly`) | L3 | Um vínculo recurso↔etapa: `productive_resource_id`, multiplicidade, `is_primary` | Não calcula custo de hora |
| CB1-05 | `CostInsumoMap` | L3 | Mapa resolvido `id ⇒ {code, name, unit, status, reference_cost \| hourly_cost, fixed_setup_cost}` obtido **do banco** com `forCompany` | Não aceita valores vindos de L2 |
| CB1-06 | `TechnicalSheetCostService::calculateFromComposition()` | L3 | Novo ponto de entrada público: valida, aplica R-16 e D-2 sobre a composição e devolve o **mesmo envelope** de `calculate()` | Não grava nada, não conhece orçamento, não altera `calculate()` |
| CB1-07 | `TechnicalSheetCostCompositionProjector` | L3 | Projeta uma `TechnicalSheetVersion` persistida (com relações carregadas) no DTO CB1-01 — caminho que `calculate()` usa internamente | Não lê dados de outra empresa, não faz consultas extras |
| CB1-08 | `QuoteItemConfiguration` (agregado L2) | L2 | Configuração comercial de um item: item do catálogo, versão da ficha **congelada**, medidas, estado, `config_hash` | Não guarda custo, preço nem margem |
| CB1-09 | `QuoteItemConfigurationChoice` (L2) | L2 | Escolha de atributo do catálogo (`catalog_item_attribute_id` + valor tipado) | Não guarda rótulo/valor livre fora do vocabulário do atributo |
| CB1-10 | `ItemCostEffectRule` (L2) | L2 | Regra **declarativa** de efeito de custo: condição sobre escolha/medida ⇒ efeito sobre a composição | Não executa código, não calcula dinheiro, não define preço |
| CB1-11 | `ItemCostRuleMatcher` (L2) | L2 | Seleciona regras aplicáveis, ordena por precedência e **detecta conflito** | Não aplica efeito, não "resolve no último" |
| CB1-12 | `ItemCostEffectApplier` (L2) | L2 | Aplica os efeitos ordenados gerando **nova** composição (imutável) | Não inventa valores, não calcula custo |
| CB1-13 | `QuoteItemMeasureResolver` (L2) | L2 | Converte medidas informadas em **quantidade declarada por unidade** dos vínculos de material | Não calcula dinheiro, não faz imposição/aproveitamento, não altera `base_quantity` |
| CB1-14 | `QuoteItemCostService` (L2) | L2 | Orquestra: resolve composição → chama L3 → grava snapshot → devolve resposta comercial | Não reimplementa portão nem fórmula de L3 |
| CB1-15 | `QuoteItemCostSnapshot` (L2) | L2 | Registro append-only do cálculo: entrada resolvida, hashes e o `result` de L3 | Não é atualizado nem apagado |

**[R5 / `D05`] Esta série é de contratos, não de rotas.** `CB1-01`…`CB1-15` designam **contratos, serviços, DTOs, migrations e regras**; a **superfície HTTP** tem série própria em §5.2 (`CB1-E01`…`CB1-E11`), com a coluna “Rótulo histórico” mapeando os antigos `CB1-08`…`CB1-15` de §5.2. `CB1-16` está **vago** e `CB1-17` é apelido histórico do endpoint de **cópia** (`CB1-E08`). Nenhum número desta tabela mudou de significado na R5.

**[FATO]** O motor atual tem **um único método público** além do construtor: `calculate(int $companyId, int $sheetId, int $versionId, mixed $quantity): array` (`TechnicalSheetCostService.php:73`). Portanto **acrescentar** um método público (`calculateFromComposition`) é mudança aditiva; nenhuma assinatura pública existente muda.

**[FATO]** O motor já importa `App\Modules\Commercial\Models\CatalogItem` (`TechnicalSheetCostService.php:5`) e o usa em `calculate()` (:85) e em `buildResult()` (:178-251) para ler `unit`/`id`. **[INFERÊNCIA]** Logo, o princípio "DTO de L3 não referencia L2" **já não vale** para `CatalogItem`, e não é objetivo desta especificação "corrigir" isso: o `CatalogItem` continua sendo o **modelo real e persistido** em ambos os caminhos (nunca um DTO), porque a unidade comercial e o estado do item precisam ser os vigentes (R-16 `item.inactive` e `version.base_unit_mismatch` dependem disso).

### 1.3 Regras de dependência

**[RECOMENDAÇÃO]** A direção das dependências é única e verificável:

```
HTTP/Controller (L2)  →  QuoteItemCostService (L2)  →  QuoteItemCostCompositionResolver (L2)
                                                       ├─ ItemCostRuleMatcher   (L2)
                                                       ├─ ItemCostEffectApplier (L2)
                                                       └─ QuoteItemMeasureResolver (L2)
                                                              ↓
                                            TechnicalSheetCostComposition (DTO L3)
                                                              ↓
                                      TechnicalSheetCostService::calculateFromComposition (L3)
                                                              ↓
                                         envelope {ready, status, blockers, result}
```

| Regra | Enunciado | Como se verifica |
| --- | --- | --- |
| D-1 | L2 pode importar classes de L3 (`TechnicalSheetCostComposition`, `TechnicalSheetCostService`) | teste de arquitetura com reflexão sobre os namespaces |
| D-2 | L3 **não** pode importar `QuoteItemConfiguration`, `ItemCostEffectRule`, `QuoteItemCostSnapshot` nem nada de `Modules/Commercial` além de `CatalogItem` | teste de arquitetura: varredura de `use` em `Modules/TechnicalSheets` |
| D-3 | Nenhuma classe de L2 faz aritmética monetária (`bcmul`/`bcadd` sobre custo) fora de `QuoteItemMeasureResolver` (que só faz geometria) | teste de arquitetura + revisão |
| D-4 | `QuoteItemConfiguration` e `QuoteItemCostSnapshot` nunca são lidos por L3 | [FATO] hoje verdadeiro: L3 só recebe id de ficha/versão |

**[INFERÊNCIA]** D-1 e D-2 formam um ciclo proibido apenas em um sentido: L3 não conhece L2. Manter essa direção é o que permite continuar usando o motor em telas de ficha técnica (que não têm noção de orçamento) sem `if` de contexto comercial.

### 1.4 Matriz de responsabilidades (quem faz o quê)

| Atividade | L2 Comercial | L3 Motor | Observação |
| --- | --- | --- | --- |
| Guardar escolhas do vendedor | **Sim** | Não | Tabelas `quote_item_configurations*` |
| Guardar regra declarativa de efeito | **Sim** | Não | `item_cost_effect_rules` (administrativa) |
| Validar escolha contra o vocabulário do catálogo | **Sim** | Não | `catalog_item_attributes`/`_options` |
| Detectar conflito de regras | **Sim** | Não | `ItemCostRuleMatcher` |
| Converter medida em quantidade declarada | **Sim** (uma única fórmula geométrica) | Não | §5 |
| Atribuir custo unitário a insumo | **Não** | **Sim** | `CostInsumoMap` (`reference_cost`, `hourly_cost`, `fixed_setup_cost`) |
| Validar aptidão (R-16) | **Não** | **Sim** | 15 códigos; sem duplicação |
| Bloquear insumo de custo zero (D-2) | **Não** | **Sim** | `zeroCostBlockers` |
| Calcular consumo, tempos, preparação, terceirização, totais | **Não** | **Sim** | `computeStage`/`computeMaterial`/`computeOutsourced` |
| Garantir versão ativa (D-5) | **Não** | **Sim** | `version.status` |
| Isolamento multiempresa | **Sim** (pré-filtro) | **Sim** (revalidação) | defesa em profundidade |
| Persistir snapshot | **Sim** | **Não** | L3 é stateless |
| Formar preço (margem/markup/tabela) | **Sim** — `PricingService` do B1 (§4.12, §7), alimentado **pelo custo** de L3 | **Nunca** | L3 não conhece preço; o número depende de política aprovada |

---

## 2. Contrato de composição (`TechnicalSheetCostComposition`)

### 2.1 Estrutura proposta

**[RECOMENDAÇÃO]** Quatro DTOs `final readonly` em `backend/app/Modules/TechnicalSheets/Support/Cost/` (namespace novo dentro do módulo existente; sem `Model`, sem `Eloquent`, sem `Collection` do Laravel — ver §3.3, que fixa a pasta e justifica não haver `Dto/`). Todos os números são **strings decimais** — nunca `float` — para entrar em `BcMath` sem perda.

```php
final readonly class TechnicalSheetCostComposition
{
    /** @param list<CompositionStage> $stages */
    public function __construct(
        public ?int $sourceSheetId,
        public ?int $sourceVersionId,
        public ?int $sourceVersionNumber,
        public string $baseQuantity,        // decimal, escala 4
        public string $baseUnit,            // slug de UnitVocabulary
        public ?string $commercialUnitFactor,
        public array $stages,
    ) {}
}

final readonly class CompositionStage
{
    /**
     * @param list<CompositionMaterialLink> $materials
     * @param list<CompositionResourceLink> $resources
     */
    public function __construct(
        public ?int $sourceStageId,
        public int $sequence,
        public ?string $label,
        public ?int $productiveOperationId,
        public ?string $runTimeMinutes,
        public ?string $setupTimeMinutes,
        public ?string $setupCost,          // custo declarado da etapa (preparação)
        public string $setupCostMode,       // stage | resource | stage_plus_resource
        public bool $isOutsourced,
        public ?string $outsourcedCost,
        public ?string $outsourcedCostBasis,
        public array $materials,
        public array $resources,
    ) {}
}

final readonly class CompositionMaterialLink
{
    public function __construct(
        public ?int $sourceLinkId,
        public ?int $materialId,
        public string $declaredQuantity,     // consumo por unidade/lote, conforme $consumptionMode
        public string $unit,
        public ?string $materialUnitFactor,
        public ?string $baseUnitFactor,
        public string $wastePercent,
        public string $consumptionMode,      // per_unit | per_batch
        public ?string $originRuleCode,      // rastreabilidade da substituição (null = veio da ficha)
    ) {}
}

final readonly class CompositionResourceLink
{
    public function __construct(
        public ?int $sourceLinkId,
        public ?int $productiveResourceId,
        public string $multiplicity,         // "quantidade" de recursos iguais na etapa
        public bool $isPrimary,
        public ?string $originRuleCode,
    ) {}
}
```

**[FATO]** Os quatro DTOs espelham **exatamente** o que o núcleo aritmético consome hoje. Conferido campo a campo:

| Campo do DTO | Consumido hoje em | Uso no núcleo |
| --- | --- | --- |
| `baseQuantity` | `buildResult` :180-183 (lotes por `ceilDiv`), :224 | `ceilDiv($quantity, $baseQuantity)` ⇒ lotes |
| `baseUnit` | `buildResult` :178-251 (payload `base_unit`) | unidade base do resultado |
| `commercialUnitFactor` | `buildResult` :214-233 | `commercial_unit = base_quantity × fator` |
| `sequence`, `label`, `sourceStageId` | `buildResult` :370, :509 (`defaultStageLabel`) | payload `stages[]` |
| `productiveOperationId` | `buildResult` :373 (`operation?->code`); R-16 `stage.operation_inactive` | payload + aptidão |
| `runTimeMinutes` | `computeStage` :269 | minutos e custo de tempo |
| `setupTimeMinutes` | `computeStage` :272 | minutos de preparação por lote |
| `setupCost`, `setupCostMode` | `computeStage` :292, :387-401 + `TechnicalSheetStage::chargesDeclaredSetupCost/chargesResourceSetupCost` | custo de preparação por etapa/recurso |
| `isOutsourced`, `outsourcedCost`, `outsourcedCostBasis` | `buildResult` :375-378, :415; `computeOutsourced` :491-498 | parcela terceirizada |
| `declaredQuantity`, `unit`, `materialUnitFactor`, `baseUnitFactor`, `wastePercent`, `consumptionMode` | `computeMaterial` :431-476 | consumo, perda e custo do material |
| `multiplicity` | `computeStage` :305 (`$link->quantity`) | fator de mão de obra e de preparação por recurso |
| `isPrimary` | R-16 `stage.primary_resource_missing` | aptidão |
| `materialId`, `productiveResourceId` | `CostInsumoMap`; hoje `:158`, `:304`, `:310` | resolução de custo unitário **no banco** |

**[INFERÊNCIA]** Como todos os campos acima já existem no schema (`technical_sheet_versions`, `technical_sheet_stages`, `technical_sheet_stage_materials`, `technical_sheet_stage_resources`), a projeção "versão → DTO" não precisa de nenhuma coluna nova. **Nenhuma migration é necessária** para CB1-01…CB1-07.

### 2.2 O que a composição **não** carrega (fronteira dura)

**[RECOMENDAÇÃO]** A lista abaixo é proibitiva e verificável por teste de arquitetura/inspeção do construtor:

| Proibido no DTO | Motivo | Onde o dado vive |
| --- | --- | --- |
| `reference_cost`, `hourly_cost`, `fixed_setup_cost` | preço de insumo é resolvido por L3 no banco (P2/P4) | `CostInsumoMap` (CB1-05) |
| Qualquer total, subtotal, `unit_cost`, `total_cost` | resultado de cálculo, não entrada | envelope de saída |
| Margem, markup, desconto, imposto, preço, tabela de preços | fora da fronteira de custo (§7) | componente comercial separado |
| `company_id` de negócio | a empresa vem por parâmetro e é revalidada em toda consulta | `calculateFromComposition($companyId, …)` |
| `status` da versão | D-5 é verificado no banco, não no DTO | `TechnicalSheetVersion.status` |
| `unit`/`status` de material, recurso ou operação (como afirmação de verdade) | não se aceita auto-declaração de aptidão | `CostInsumoMap` (`is_active`, `unit`) |
| Modelos Eloquent, coleções Eloquent, IDs de orçamento/proposta | acoplamento invertido (D-2) | — |
| Percentuais de política (ex.: "margem padrão") | P8 / DA-03 | `PricingPolicy` (não aprovada) |

**[INFERÊNCIA]** A consequência prática é que L2 **não consegue** forjar preço, nem "esconder" um material inativo, nem "promover" uma versão em rascunho: tudo o que é verificação vem do banco, por L3.

### 2.3 Imutabilidade, construção e determinismo

**[RECOMENDAÇÃO]**

1. As quatro classes são `final readonly`: sem setters, sem alteração pós-construção.
2. Toda transformação (`ItemCostEffectApplier`, `QuoteItemMeasureResolver`) devolve **nova** instância; nenhum `with…()` mutável.
3. `stages` é reindexado com `array_values()` na construção, garantindo ordem estável.
4. A composição expõe `canonicalJson(): string` (chaves ordenadas recursivamente, números como string decimal já normalizada por `BcMath::of`, sem espaços) e `hash(): string` = `hash('sha256', canonicalJson())`.
5. **Determinismo exigido:** mesma composição + mesmo mapa de insumos + mesma quantidade ⇒ mesmo envelope **e** mesmo hash, independentemente da ordem de carregamento do banco. Nenhuma ordenação pode depender de ordem implícita do MySQL: etapas ordenam por `sequence`; vínculos por `sourceLinkId` e, quando nulo, pela ordem declarada.

**[DECISÃO] D-B1-06 — estabilidade do hash.** O hash da composição cobre **apenas a estrutura**: um recálculo com o mesmo insumo e o mesmo custo gera o **mesmo** hash; a mudança do custo de um insumo **não** muda o hash da composição e, por isso, o snapshot precisa registrar também um `cost_hash` do envelope (§6.3). Fica pendente confirmar que essa separação é a desejada para a aprovação de proposta (B3), que precisa detectar "o custo mudou depois da aprovação".

### 2.4 Resolução de insumos (`CostInsumoMap`) e validação de referências

**[RECOMENDAÇÃO]** `CostInsumoMap` é produzido por um serviço **read-only de L3** (`TechnicalSheetCostInsumoResolver`) que, a partir da composição, executa no máximo **três consultas em lote** (materiais, recursos, operações), sempre com escopo de empresa explícito:

```php
$materials = Material::query()
    ->forCompany($companyId)
    ->whereIn('id', $materialIds)
    ->get()
    ->keyBy('id');
```

| Verificação | Quando falha | Resultado |
| --- | --- | --- |
| ID existe | insumo removido entre a configuração e o cálculo | `422 composition.reference_unresolved` |
| ID pertence à empresa | tentativa de usar insumo de outra empresa | **mesma resposta** de "ID não existe": `422 composition.reference_unresolved`, com o mesmo corpo (§4.13) |
| Insumo inativo | material/recurso/operação inativo | **bloqueio R-16**: `stage.material_inactive`, `stage.resource_inactive`, `stage.operation_inactive` |
| Unidade do insumo disponível | necessária para validar fator e exibir rótulo | `422 composition.reference_unresolved` |

**[R1 — uniformidade das respostas externas]** A R0 tinha dois códigos distintos para "não existe" e "é de outra empresa" (`composition.reference_unresolved` × `composition.reference_forbidden`), o que **revela a existência** de um registro de outra empresa a quem sonda a API. A partir da R1 existe **um único** código externo (`composition.reference_unresolved`) com **um único** formato de corpo, para os três casos: inexistente, de outra empresa e sem unidade resolvível. A distinção é feita **internamente**, sem aparecer na resposta:

| Camada | O que vê | Onde |
| --- | --- | --- |
| Resposta HTTP (vendedor, agente, Super Agente) | código único + mensagem orientativa + `path` do campo na **própria** configuração | §8.4 |
| Log de auditoria (`AuditLogService`) | motivo classificado (`not_found` \| `foreign_company` \| `unit_unavailable`), empresa solicitante, empresa do registro, `actor_id` | §4.13 |
| Teste automatizado | prova que os três casos produzem **bytes idênticos** de resposta e **motivos distintos** na auditoria | §13.9 (T-SEC-02) |

**[FATO]** O escopo `forCompany(...)` existe e é aplicado em 68 pontos do backend (relatório `GRAF-COM-B0`). **[RECOMENDAÇÃO]** reutilizar a mesma construção, sem SQL manual.

**[DECISÃO — APROVADA] D-B1-01 — insumo inativo no caminho comercial.** No caminho da ficha técnica, insumo inativo é **bloqueio de aptidão** (serviço devolve `ready=false` + `blockers`; o HTTP responde `422 cost.blocked` com `errors.calculation_blockers`), não erro 4xx de *entrada* (`TechnicalSheetReadinessService` :144-155, :199-205; `TechnicalSheetController::versionCost` :232-241). **Decisão do Gerente (aprovada em 4-nov-2026):** manter o comportamento **idêntico** no caminho comercial — o vendedor precisa ver *o que* está inativo e *onde* — com três consequências obrigatórias:

| # | Regra aprovada | Como o contrato a cumpre |
| --- | --- | --- |
| 1 | **Bloquear novos cálculos e recálculos** que dependam de insumo inativo | R-16 roda sobre a composição **antes** da aritmética (§3.5); sem exceção para o caminho comercial |
| 2 | **Preservar a consulta de históricos sem recálculo** | snapshot é append-only e é lido **como está gravado**; nenhuma leitura de histórico chama o motor nem revalida insumo (§6.5) |
| 3 | **Revalidar insumos ao reutilizar configuração** | "copiar configuração para outra versão/quantidade" não reaproveita o snapshot: executa o pipeline completo (§4.11) e, portanto, revalida material, recurso e operação |

### 2.5 Unidades, dimensões e conversões

**[FATO]** `UnitVocabulary` expõe as dimensões em `UnitVocabulary::DIMENSIONS` (:57) e as funções `dimensionOf()` (:100) e `sameDimension()` (:125). `BcMath` opera com `INTERNAL_SCALE = 12` (:22) e **nunca** com `float`.

**[RECOMENDAÇÃO]** O DTO **transporta** os fatores; não os calcula:

| Campo | Regra |
| --- | --- |
| `unit` (material) | precisa ser slug válido de `UnitVocabulary`; senão `422 composition.unit_unknown` |
| `materialUnitFactor` | obrigatório **se e somente se** `unit !== material.unit`; ausência ⇒ bloqueio R-16 `material.material_unit_factor_missing` (regra existente, não nova) |
| `baseUnitFactor` | obrigatório **se** `unit !== base_unit` **e** mesma dimensão; ausência ⇒ bloqueio R-16 `material.base_unit_factor_missing` |
| dimensão distinta | fator **deve** ficar `null` (regra R-05 já implementada no editor): L3 não converte entre dimensões |
| `setupCostMode` | vocabulário fechado `stage \| resource \| stage_plus_resource` (`TechnicalSheetStage::SETUP_COST_MODES`); valor fora ⇒ `422 composition.setup_cost_mode_invalid` |
| `consumptionMode` | `per_unit \| per_batch` (`TechnicalSheetStageMaterial::CONSUMPTION_MODE_PER_BATCH`) |
| `outsourcedCostBasis` | vocabulário de `TechnicalSheetStage::OUTSOURCED_BASIS_*` |

**[INFERÊNCIA]** Como a composição apenas transporta fatores declarados e L3 já bloqueia fator faltante, **nenhuma regra de unidade nova é necessária** — vantagem direta de reutilizar o motor em vez de criar outro.

#### 2.5.1 [R1] D-B1-08 — unidades, conversões e precisão (aprovada)

**[DECISÃO — APROVADA] D-B1-08** passa a governar toda a conversão de unidade do B1, inclusive a das medidas informadas (§4.3):

| # | Regra aprovada | Efeito no contrato |
| --- | --- | --- |
| 1 | **Metros para dimensões lineares** | medidas informadas e vínculos de comprimento usam `linear_meter`; não há `cm`/`mm` no vocabulário |
| 2 | **m² para áreas** | área calculada sai em `square_meter`; nenhuma unidade de área intermediária é criada |
| 3 | **Preservar as unidades comerciais e de consumo existentes** | `base_unit`, unidade comercial do item (`CatalogItem::unit`) e `unit` do vínculo **não** são reinterpretadas; `UnitVocabulary` (`:37-69`) é a fonte única |
| 4 | **Conversões explícitas e declaradas** | `material_unit_factor` e `base_unit_factor` são **declarados** (nunca inferidos); fator só dentro da mesma dimensão (`sameDimension`) |
| 5 | **Precisão controlada** | entrada `DECLARED_QUANTITY_SCALE = 4`, intermediária `QUANTITY_SCALE = 6`, dinheiro `MONEY_SCALE = 4`, tudo em `BcMath` (`INTERNAL_SCALE = 12`), **sem `float`** |
| 6 | **Não ampliar `UnitVocabulary` sem justificativa** | qualquer unidade nova exige decisão própria (revisão de R-05, `DIMENSIONS` e rótulos) e **não** faz parte do B1 |

**[FATO]** `UnitVocabulary` tem **uma** unidade de comprimento (`linear_meter`), **uma** de área (`square_meter`), **quatro** de contagem (`unit`, `thousand`, `sheet`, `ream`), duas de massa (`kilogram`, `gram`), duas de volume (`liter`, `milliliter`) e `service` (`:37-69`). **[INFERÊNCIA]** Portanto "lote" **não é unidade**: é conceito de quantidade base da versão (`base_quantity`) e de arredondamento de preparação (`D-3`, `ceilDiv`). Nenhum efeito do B1 pode declarar `unit = "lote"` — ver proibição 3 de §4.9.

**[R1] Precisão de dimensões pequenas (limitação declarada, não resolvida por invenção).** Uma peça de 30 × 50 mm = 0,0015 m²; com 4 casas o valor exato é representável, mas 30 × 51 mm = 0,00153 m² perde 0,000003 m² (~0,2%) e uma peça de 13 × 13 mm = 0,000169 m² arredonda para 0,0002 m² (~18%). Mitigações permitidas, **todas sem tocar no motor**: (a) declarar o consumo em unidade de contagem com `material_unit_factor` (consumo por milheiro, por resma); (b) declarar fator comercial na versão; (c) aceitar a perda e registrá-la. Mitigação **proibida**: mudar `DECLARED_QUANTITY_SCALE` (quebraria §3.9 e o envelope congelado). A escolha de mitigação é decisão de cadastro do usuário, não do sistema — o contrato apenas garante que **o que é gravado é o que é exibido**.

### 2.6 Validações estruturais (antes de qualquer cálculo)

**[RECOMENDAÇÃO]** Aplicadas na ordem abaixo; as de ordem 4-6 exigem a versão persistida e por isso rodam dentro de `calculateFromComposition`, não no construtor do DTO:

| Ordem | Verificação | Código |
| --- | --- | --- |
| 1 | `stages` não vazio | bloqueio `version.no_stages` (não 4xx, para manter paridade) |
| 2 | `sequence` inteiro > 0, único e estritamente crescente na ordem declarada | `422 composition.stage_sequence_invalid` |
| 3 | `baseQuantity > 0` | `422 composition.base_quantity_invalid` |
| 4 | `baseQuantity` idêntica à da versão persistida | `409 composition.base_quantity_mismatch` |
| 5 | `baseUnit` idêntica à da versão persistida | `409 composition.base_unit_mismatch` |
| 6 | `commercialUnitFactor` idêntico ao da versão persistida | `409 composition.commercial_unit_factor_mismatch` |
| 7 | no máximo **um** recurso com `isPrimary = true` por etapa | `422 composition.primary_resource_duplicated` |
| 8 | `declaredQuantity >= 0`, `wastePercent` em `[0, 100]`, `multiplicity > 0` | `422 composition.quantity_invalid` |
| 9 | `sourceVersionId` (quando informado) igual ao `versionId` recebido | `422 composition.version_mismatch` |
| 10 | cada `materialId` aparece no máximo uma vez por etapa | `422 composition.material_duplicated` |

**[INFERÊNCIA]** Os itens 4-6 são a defesa central contra "reescrever a ficha pelo orçamento": sem eles, um item comercial poderia declarar `base_quantity` ou `base_unit` diferentes e produzir custo unitário incomparável com a ficha (R-01 do diagnóstico). O custo é baixo: `calculateFromComposition` já precisa carregar a versão persistida para D-5 e para o `CatalogItem`.

**[FATO]** Nenhuma dessas validações existe hoje no motor porque a entrada atual é `(companyId, sheetId, versionId, quantity)` — a estrutura vem sempre do banco. Elas são **exclusivas do novo caminho** e não alteram `calculate()`.

---

## 3. `calculateFromComposition()` e o núcleo aritmético compartilhado

### 3.1 Assinatura proposta

**[RECOMENDAÇÃO]**

```php
/**
 * Custo de uma composição comercial. Não grava nada e devolve o mesmo
 * envelope de `calculate()`.
 *
 * @return array{
 *     ready: bool,
 *     status: string,
 *     blockers: array<int, array{code: string, message: string, path: string}>,
 *     result: array<string, mixed>|null
 * }
 */
public function calculateFromComposition(
    int $companyId,
    int $sheetId,
    int $versionId,
    TechnicalSheetCostComposition $composition,
    mixed $quantity
): array
```

| Decisão de assinatura | Motivo |
| --- | --- |
| Recebe `sheetId` e `versionId` **além** da composição | permite repetir D-5, resolver o `CatalogItem` real e detectar composição "de outra versão" (`composition.version_mismatch`) |
| `quantity` como `mixed`, igual a `calculate()` | preserva a conversão feita por `BcMath::of()` (:83) e a mensagem de validação idêntica |
| Devolve `array` com o mesmo envelope | zero mudança de contrato para o consumidor (frontend/testes) |
| **Não** recebe `CatalogItem` | evita que L2 escolha o item: ele é derivado da ficha (`$sheet->item`, :101), como hoje |
| **Não** recebe snapshot nem callback | L3 é stateless e não grava (§1.4) |

**[FATO]** O envelope tem hoje exatamente quatro chaves — `ready`, `status`, `blockers`, `result` — documentadas no docblock de `calculate()` (:63-72) e replicadas em três `return` (:94-102, :117-123, :126-131). Nada é acrescentado.

### 3.2 Como compartilhar a aritmética sem duplicar fórmula

**[RECOMENDAÇÃO]** Foram avaliados três mecanismos. O veredito é **M-1**.

| Mecanismo | Como funciona | Veredito |
| --- | --- | --- |
| **M-1 — extração do núcleo para operar sobre o DTO** | Os métodos privados passam a receber `CompositionStage`/`CompositionMaterialLink` + `CostInsumoMap`; `calculate()` projeta a versão (CB1-07) e chama o **mesmo** núcleo | **Recomendado** |
| M-2 — hidratar modelos Eloquent em memória e reusar `buildResult()` intocado | L2/L3 monta `TechnicalSheetVersion`/`Stage`/`Link` não persistidos com `setRelation(...)` | **Rejeitado** (§3.2.1) |
| M-3 — segunda implementação das fórmulas dentro de L2 | L2 replica `computeStage`/`computeMaterial` para o caminho comercial | **Proibido** (P1, P9) |

**[INFERÊNCIA]** Por que M-1 e não M-2: com M-2, uma relação não hidratada (`setRelation` esquecido) **não falha** — o Eloquent consulta o `material_id` no banco e devolve o material **persistido**, ignorando semanticamente a substituição. O erro não apareceria em teste feliz, e a mesma armadilha existe para `$stage->id` (nulo ⇒ `0` no payload). Com M-1, os insumos chegam por um mapa explícito: o que não foi resolvido **vira erro**, não vira consulta silenciosa.

**[RECOMENDAÇÃO]** M-1 exige apenas mover corpos de métodos privados e trocar a origem dos valores. A prova de preservação está em §3.2.2.

#### 3.2.1 Extrato do mecanismo rejeitado (M-2), para registro

| Risco | Consequência |
| --- | --- |
| `setRelation` ausente | consulta ao banco por `material_id` ⇒ usa o material persistido, não o substituído (**resultado silenciosamente errado**) |
| `$stage->id`/`$link->id` nulos | `stages[].id` e `resources[].id` do payload viram `0` |
| Modelos "fantasma" | `isActive()` responde sobre estado inventado, não sobre o banco (quebra P4) |
| Semântica de `->values()`/`->count()` | depende de `Collection`, acoplando o DTO a Eloquent (quebra §2.1) |

#### 3.2.2 Prova de que a fórmula não muda

**[FATO]** Nos trechos abaixo, o que muda é **somente a origem do valor** (accessor Eloquent → campo do DTO/mapa). A expressão, a ordem das operações, as escalas e as chamadas a `BcMath` são idênticas.

**Tempo de etapa** (`computeStage` :269-274, hoje):

```php
$runMinutes   = BcMath::mul($stage->run_time_minutes, $quantity);
$setupMinutes = BcMath::mul($stage->setup_time_minutes, $batches);
$totalMinutes = BcMath::add($runMinutes, $setupMinutes);
$hours        = BcMath::div($totalMinutes, '60');
```

**Tempo de etapa** (núcleo M-1, depois):

```php
$runMinutes   = BcMath::mul($stage->runTimeMinutes, $quantity);
$setupMinutes = BcMath::mul($stage->setupTimeMinutes, $batches);
$totalMinutes = BcMath::add($runMinutes, $setupMinutes);
$hours        = BcMath::div($totalMinutes, '60');
```

**Recurso** (`computeStage` :304-310, hoje → depois):

| Hoje | Depois |
| --- | --- |
| `BcMath::of($link->resource?->hourly_cost)` | `$insumos->hourlyCost($link->productiveResourceId)` |
| `BcMath::of($link->quantity)` | `BcMath::of($link->multiplicity)` |
| `BcMath::of($link->resource?->fixed_setup_cost)` | `$insumos->fixedSetupCost($link->productiveResourceId)` |

**Material** (`computeMaterial` :431-448, hoje → depois):

| Hoje | Depois |
| --- | --- |
| `BcMath::of($link->quantity)` | `BcMath::of($link->declaredQuantity)` |
| `$link->consumption_mode === TechnicalSheetStageMaterial::CONSUMPTION_MODE_PER_BATCH` | `$link->consumptionMode === TechnicalSheetStageMaterial::CONSUMPTION_MODE_PER_BATCH` |
| `BcMath::of($link->material_unit_factor)` | `BcMath::of($link->materialUnitFactor)` |
| `BcMath::of($link->waste_percent)` | `BcMath::of($link->wastePercent)` |
| custo unitário: `$link->material?->reference_cost` | `$insumos->referenceCost($link->materialId)` |

**Totais/identificação** (`buildResult` :178-251, hoje → depois):

| Hoje | Depois |
| --- | --- |
| `$version->base_quantity` (:180) | `$composition->baseQuantity` |
| `$version->commercial_unit_factor` (:214) | `$composition->commercialUnitFactor` |
| `$version->stages->values()` (:199) | `$composition->stages` (já `list`) |
| `$stage->sequence` (:370) | `$stage->sequence` (mesmo nome) |
| `$stage->operation?->code` / `->name` (:373) | `$insumos->operation($stage->productiveOperationId)['code']` / `['name']` |
| `$this->stageLabel($stage)` (:505) | `$this->stageLabel($stage)` sobre `CompositionStage` |

**[RECOMENDAÇÃO]** `money()` (:512) e as constantes de escala (:37-55) permanecem **intocadas**. Nenhum `round`/`ceil`/`add` novo é introduzido; nenhuma escala muda.

### 3.3 Inventário da extração (escopo exato da mudança em L3)

| Método hoje | Linha | Núcleo novo | Chama o núcleo |
| --- | --- | --- | --- |
| `zeroCostBlockers(TechnicalSheetVersion)` | :138 | `zeroCostBlockersFrom(TechnicalSheetCostComposition, CostInsumoMap)` | `calculate()` e `calculateFromComposition()` |
| `buildResult(TechnicalSheetVersion, CatalogItem, string)` | :178 | `buildResultFrom(TechnicalSheetCostComposition, CostInsumoMap, CatalogItem, string)` | idem |
| `computeStage(TechnicalSheetStage, string, string, string)` | :262 | `computeStageFrom(CompositionStage, CostInsumoMap, string, string, string)` | `buildResultFrom` |
| `computeMaterial(TechnicalSheetStageMaterial, string, string)` | :426 | `computeMaterialFrom(CompositionMaterialLink, CostInsumoMap, string, string)` | `computeStageFrom` |
| `computeOutsourced(TechnicalSheetStage, …)` | :486 | `computeOutsourcedFrom(CompositionStage, …)` | `computeStageFrom` |
| `stageLabel(TechnicalSheetStage)` | :505 | `stageLabelFrom(CompositionStage)` | `buildResultFrom` |
| `money(mixed)` | :512 | **sem mudança** | todos |
| `calculate(int,int,int,mixed)` | :73 | **sem mudança de assinatura/comportamento**; corpo passa a projetar + chamar o núcleo | controller |

**[RECOMENDAÇÃO]** Cinco arquivos novos + dois alterados em L3:

| Arquivo | Ação |
| --- | --- |
| `TechnicalSheets/Support/Cost/TechnicalSheetCostComposition.php` | novo |
| `TechnicalSheets/Support/Cost/CompositionStage.php` | novo |
| `TechnicalSheets/Support/Cost/CompositionMaterialLink.php` | novo |
| `TechnicalSheets/Support/Cost/CompositionResourceLink.php` | novo |
| `TechnicalSheets/Support/Cost/TechnicalSheetCostCompositionProjector.php` | novo |
| `TechnicalSheets/Support/Cost/TechnicalSheetCostInsumoResolver.php` | novo (produz `CostInsumoMap`) |
| `TechnicalSheets/Services/TechnicalSheetCostService.php` | alterado (extração + método público aditivo) |
| `TechnicalSheets/Services/TechnicalSheetReadinessService.php` | alterado (extração + `evaluateComposition()` aditivo — §3.5) |

**[FATO]** Não existe (nem se propõe) pasta `Dto/` no projeto: as pastas reais do módulo são `Models`, `Presenters`, `Requests`, `Support`, `Controllers`, `Routes` e `Services` (`backend/app/Modules/TechnicalSheets/`), e os utilitários sem estado já vivem em `Support/` (`BcMath.php`, `UnitVocabulary.php`). Os DTOs vão em `Support/Cost/` para não misturar com esses utilitários.

**[DECISÃO — APROVADA] D-B1-02 — superfície de mudança em L3.** Esta especificação **toca dois** serviços de L3 (custo e aptidão), ainda que de forma aditiva e sem mudar fórmula nem contrato público. Alternativa restrita: limitar a extração ao serviço de custo e **duplicar** as 15 regras de aptidão no caminho comercial — o que violaria P1/P9 e o item "sem duplicar as regras de negócio" da SPEC. **Decisão do Gerente (aprovada em 4-nov-2026):** extensão **aditiva e controlada**, condicionada a **duas provas obrigatórias**, ambas bloqueantes da fase F1:

| # | Prova exigida por D-B1-02 | Onde | Critério de aceite |
| --- | --- | --- | --- |
| 1 | **Teste de equivalência** entre `calculate()` e `calculateFromComposition()` sobre a projeção da mesma versão | §3.8 e §13.1 (T-EQ-01) | igualdade profunda do envelope, `calculated_at` normalizado, **incluindo** versões com bloqueio R-16, bloqueio D-2 e `waste_percent > 0` |
| 2 | **Teste de regressão** da suíte existente do módulo | §13.7 | `TechnicalSheetCostCalculationTest` (19 testes) e `TechnicalSheetsModuleTest` (13 testes) verdes **sem alteração de asserção** |

**[INFERÊNCIA]** D-B1-02 é o que autoriza a refatoração de duas classes que **não têm cobertura direta** de `TechnicalSheetCostService::calculate()` isolado: hoje a garantia é a suíte de feature, que exercita o caminho HTTP. Por isso a prova 1 não substitui a 2 — as duas são exigidas.

### 3.4 Cadeia de portões do novo ponto de entrada

**[RECOMENDAÇÃO]** A ordem replica `calculate()` (:73-131) e acrescenta apenas os portões que a composição precisa:

| # | Portão | Implementação | Saída |
| --- | --- | --- | --- |
| 1 | Ficha da empresa | `sheetService->find($companyId, $sheetId)` ⇒ 404 ✓ (existente) | `404` |
| 2 | Versão da empresa **e** da ficha | `sheetService->findVersion(...)` ⇒ 404 ✓ | `404` |
| 3 | Quantidade > 0 | `BcMath::compare(BcMath::of($quantity), '0') <= 0` ⇒ `ValidationException('quantity')` ✓ | `422` |
| 4 | Versão ativa (D-5) | `$version->status !== STATUS_ACTIVE` ⇒ envelope com `version.not_active` ✓ (o **controller** de L3 converte em `409`, :220-230) | `409` no HTTP; envelope no serviço |
| 5 | Item da ficha existe | `$sheet->item === null` ⇒ `abort(404)` ✓ | `404` |
| 6 | Coerência composição↔versão | §2.6 itens 4-6 e 9 | `409` / `422` |
| 7 | Estrutura da composição | §2.6 itens 2, 3, 7, 8, 10 | `422` |
| 8 | Resolução de insumos | §2.4 (`CostInsumoMap`) | `422` |
| 9 | Aptidão (R-16) sobre a composição | `evaluateComposition(...)` (§3.5) | `200` com bloqueios |
| 10 | Custo zero (D-2) sobre a composição | `zeroCostBlockersFrom(...)` (§3.6) | `200` com bloqueios |
| 11 | Aritmética | `buildResultFrom(...)` | `200` com `result` |

**[FATO]** Os portões 1-5 são literalmente os de hoje (:78-105) e continuam sendo executados **na mesma ordem**; nenhum deles foi movido ou removido.

**[FATO]** A coluna "Saída" dos portões 4, 9 e 10 descreve o retorno do **serviço** (envelope com `blockers`). A conversão para HTTP é do controller e **não muda**: `version.not_active` ⇒ `409` (:220-230); demais bloqueios ⇒ `422 cost.blocked` com `errors.calculation_blockers` (:232-241); sucesso ⇒ `200` com `data`/`message` (:243-246).

**[DECISÃO — APROVADA] D-B1-03 — R-16 e D-2 são alternativos ou cumulativos?** Em `calculate()` eles são **alternativos**: se a aptidão acusa algo, D-2 não é avaliado (:110-114). **Decisão do Gerente (aprovada em 4-nov-2026):** **manter a alternância** no caminho comercial, exatamente como hoje, para que "mesma composição ⇒ mesmo envelope" valha inclusive nos casos de bloqueio (é o teste de equivalência de §3.8). A alternativa — cumular os dois conjuntos de bloqueios no caminho comercial — foi **rejeitada** porque criaria dois comportamentos de bloqueio diferentes para a mesma composição e porque o caminho comercial **não pode contornar** nenhum bloqueio aplicável (o portão D-2 só deixa de ser avaliado quando R-16 já bloqueou, nunca por escolha do caminho).

| Regra derivada de D-B1-03 | Como se prova |
| --- | --- |
| O caminho comercial **não** relaxa nem substitui R-16 | teste com composição que viola R-16 devolve os mesmos `blockers`, na mesma ordem, que `calculate()` |
| O caminho comercial **não** pula D-2 | teste com composição apta e material/recurso de custo zero devolve `material.zero_cost` / `stage.resource_zero_cost` idênticos |
| Bloqueio nunca é "resolvido" por default, conversão ou zero silencioso | teste negativo: nenhum campo numérico da composição é preenchido por L2 para escapar de um bloqueio |
| Diagnóstico incompleto continua sendo achado conhecido (H01-F02) | registrado em §18 (P-B1-03); **não** é motivo para divergir os caminhos |

### 3.5 Aptidão (R-16) sobre a composição

**[RECOMENDAÇÃO]** Método **aditivo** em `TechnicalSheetReadinessService`:

```php
public function evaluateComposition(
    TechnicalSheetCostComposition $composition,
    TechnicalSheetVersion $version,   // persistida: base_unit, base_quantity, status
    CatalogItem $item,                // persistido: unit, status
    CostInsumoMap $insumos
): array;   // mesma forma de evaluate(): ['ready' => bool, 'blockers' => [...]]
```

E `evaluate(TechnicalSheetVersion $version, CatalogItem $item): array` (:26) passa a ser um adaptador fino:

```php
return $this->evaluateComposition(
    $this->projector->project($version),
    $version,
    $item,
    $this->insumos->fromRelations($version)   // sem consulta nova: usa as relações já carregadas
);
```

**[FATO]** Os 15 códigos de aptidão e suas entradas:

| # | Código | Entrada necessária | Disponível na composição? |
| --- | --- | --- | --- |
| 1 | `version.no_stages` | `stages` vazio | sim |
| 2 | `version.base_unit_mismatch` | `base_unit` × `item.unit` × dimensão | sim (versão persistida + item) |
| 3 | `version.commercial_unit_factor_missing` | `commercial_unit_factor` | sim (validado em §2.6 item 6) |
| 4 | `item.inactive` | `item.status` | sim (item real) |
| 5 | `stage.operation_inactive` | operação + `isActive()` | mapa |
| 6 | `stage.setup_time_missing` | `setup_time_minutes` | sim |
| 7 | `stage.setup_cost_missing` | `setup_cost` quando a modalidade cobra | sim |
| 8 | `stage.run_time_missing` | `run_time_minutes` | sim |
| 9 | `stage.primary_resource_missing` | `resources[].isPrimary` (e `is_outsourced`) (:135) | sim |
| 10 | `stage.resource_inactive` | recurso + `isActive()` (:144) | mapa |
| 11 | `stage.material_inactive` | material + `status` (:199) | mapa |
| 12 | `material.material_unit_factor_missing` | `unit` × `material.unit` × fator (:207-211) | composição + mapa |
| 13 | `material.base_unit_factor_missing` | `unit` × `base_unit` × `sameDimension` × fator (:225-229) | composição + versão |
| 14 | `outsourced.cost_missing` | `outsourced_cost` (:164) | sim |
| 15 | `outsourced.basis_missing` | `outsourced_cost_basis` (:172) | sim |

**[INFERÊNCIA]** Nenhuma regra nova é criada e nenhuma é relaxada: a extração consiste em trocar `$stage->x` por `$stage->x` do DTO e `$materialModel->y` por `$insumos->material($id)['y']`; `blocker()` (:248) e a ordem de emissão dos bloqueios (:26-80) são preservadas, o que mantém o **mesmo array na mesma ordem** para a mesma entrada.

#### 3.5.1 [R1] `add_stage` contém informação suficiente para a aptidão?

A pergunta é obrigatória porque uma etapa criada por regra **não existe no banco**: ela nasce na composição, sem `technical_sheet_stages.id` e sem nenhum dos defaults de coluna. Conferência regra a regra, contra o payload de §4.4:

| # | Código de aptidão | Informação exigida | `add_stage` fornece? | Observação |
| --- | --- | --- | --- | --- |
| 1 | `version.no_stages` | `stages` não vazio | **n/a** | o efeito **cria** etapa |
| 2 | `version.base_unit_mismatch` | versão + item | **n/a** | vem da versão persistida (§2.6 itens 4-6) |
| 3 | `version.commercial_unit_factor_missing` | versão | **n/a** | idem |
| 4 | `item.inactive` | item | **n/a** | idem |
| 5 | `stage.operation_inactive` | operação + `isActive()` | **sim** | `operation_id` é validado ativo no cadastro **e** revalidado no cálculo |
| 6 | `stage.setup_time_missing` | `setup_time_minutes` | **sim** | `setup_time_minutes` obrigatório no payload |
| 7 | `stage.setup_cost_missing` | `setup_cost` **quando a modalidade cobra** (`TechnicalSheetStage::chargesDeclaredSetupCost`, :114) | **NÃO** | ver abaixo — é a única lacuna real |
| 8 | `stage.run_time_missing` | `run_time_minutes` | **sim** | `run_time_minutes` obrigatório no payload |
| 9 | `stage.primary_resource_missing` | `!is_outsourced` + recurso com `isPrimary` (:135) | **sim** | etapa criada por regra não é terceirizada e o payload exige ≥ 1 recurso, com no máximo um `is_primary` |
| 10 | `stage.resource_inactive` | recurso + `isActive()` | **sim** | `CostInsumoMap` (`forCompany`) |
| 11 | `stage.material_inactive` | material + `status` | **sim** | idem |
| 12 | `material.material_unit_factor_missing` | `unit` × unidade do material | **sim** | `material_unit_factor` no payload |
| 13 | `material.base_unit_factor_missing` | `unit` × `base_unit` × dimensão | **sim** | `base_unit_factor` no payload |
| 14 | `outsourced.cost_missing` | `is_outsourced = true` | **n/a** | etapa criada por regra **nunca** é terceirizada (não há campo e não haverá default) |
| 15 | `outsourced.basis_missing` | idem | **n/a** | idem |

**[FATO] A lacuna é a #7.** No modelo, modalidade ausente é lida como `stage` (`TechnicalSheetStage::SETUP_COST_MODE_LEGACY = 'stage'`, :36). Nessa modalidade `chargesDeclaredSetupCost()` é verdadeiro e `setup_cost` **nulo** produz `stage.setup_cost_missing` (`TechnicalSheetReadinessService` :114-125). Como o payload de `add_stage` **não pode carregar dinheiro** (P2/§2.2/§4.4), uma etapa criada por regra nasceria **sempre** com esse bloqueio — e um efeito que sempre bloqueia não serve para nada.

**[INFERÊNCIA]** O problema **não** é do motor: é da composição, que hoje não expressa "esta etapa cobra preparação a partir dos recursos". A modalidade `resource` já existe no schema (`2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages`) e é exatamente a que dispensa valor declarado na etapa (o custo vem de `fixed_setup_cost` dos recursos vinculados).

**[DECISÃO NOVA — D-B1-11, PENDENTE DO GERENTE]** Como resolver a lacuna #7. Alternativas completas, com impacto, em §18 (P-B1-01) e §15.2. Resumo: **(a)** payload passa a exigir `setup_cost_mode` restrito a `resource` (recomendada — nenhum dinheiro na regra, nenhum default inventado, nenhum bloqueio inevitável); **(b)** aceitar `stage` + `setup_cost` no payload (proibida por P2/DA-03); **(c)** remover `add_stage` do vocabulário do B1 (reduz escopo funcional); **(d)** manter `stage` implícito e aceitar o bloqueio permanente (torna o efeito inútil). Até a decisão, **F1-F4 podem ser implementadas sem `add_stage`**; o efeito fica **desabilitado por configuração** (`commercial.cost_rules.effects.add_stage = false`) e o cadastro de regra que tente usá-lo recebe `422 configuration.rule_effect_disabled`.

**[RECOMENDAÇÃO]** A ordem de emissão deve ser estável e testada: os bloqueios de versão, depois por etapa em ordem de `sequence`, e dentro da etapa operação → preparação → execução → recursos → materiais → terceirização, exatamente como hoje.

### 3.6 Custo zero (D-2) sobre a composição

**[FATO]** `zeroCostBlockers()` (:138-173) bloqueia quando `reference_cost` do material (:147-157) ou `hourly_cost` do recurso (:158-171) são zero, produzindo bloqueios com `sequence`, nome do insumo e `path` apontando ao campo.

**[RECOMENDAÇÃO]** `zeroCostBlockersFrom(TechnicalSheetCostComposition $composition, CostInsumoMap $insumos)`:

- mesmos códigos (`material.zero_cost`, `stage.resource_zero_cost`), mesmas mensagens, mesma ordem (etapa por etapa, materiais antes de recursos);
- nome do insumo vem do `CostInsumoMap` (não do DTO);
- `path` continua `stages.{i}.materials.{j}.material_id` / `stages.{i}.resources.{j}.productive_resource_id`, onde `i`/`j` são os índices da composição — o link com a tela é o mesmo.

**[INFERÊNCIA]** No caminho comercial, o D-2 ganha um papel extra: uma substituição de material só é aceitável se o material substituto **tem custo**. Como o substituto é resolvido do banco, um material cadastrado com custo zero cai no mesmo bloqueio — sem necessidade de regra nova.

### 3.7 D-5, quantidade e isolamento no novo caminho

| Regra | Comportamento | Garantia |
| --- | --- | --- |
| D-5 (versão ativa) | idêntico: `calculate()` devolve `status` da versão + bloqueio `version.not_active`; o HTTP de L3 converte em **`409`** (`TechnicalSheetController::versionCost` :220-230) | portão 4, antes de qualquer resolução |
| Bloqueio de cálculo | idêntico: `calculate()` devolve `ready=false` + `blockers`; o HTTP de L3 converte em **`422 cost.blocked`** com `errors.calculation_blockers` (:232-241) | mesmo envelope do serviço |
| Quantidade | idêntico: `ValidationException('quantity')` ⇒ `422` | mesmo `BcMath::of`/`compare` |
| Ficha/versão de outra empresa | `404` em `find`/`findVersion` | `forCompany` + vínculo `technical_sheet_id` |
| Insumos de outra empresa | **mesma resposta** de insumo inexistente: `422 composition.reference_unresolved` (§2.4 [R1]) | `CostInsumoResolver` com `forCompany`; motivo real só na auditoria |
| Configuração de outra empresa | `404` no controller (L2), antes de chamar L3 | `forCompany` em `QuoteItemConfiguration` |
| Empresa da configuração ≠ empresa da ficha | `422 composition.company_mismatch` | comparação explícita no controller/service L2 |

**[DECISÃO — APROVADA] D-B1-09 — configuração presa a uma versão.** A configuração guarda `technical_sheet_version_id`. Se a versão deixar de ser ativa (nova versão publicada), o cálculo devolve `409 version.not_active` (paridade D-5), e o vendedor precisa decidir explicitamente: **criar nova configuração** para a versão nova (novo snapshot) ou manter a antiga como registro histórico. **Decisão do Gerente (aprovada em 4-nov-2026):** (1) vinculação a uma **versão específica**; (2) **preservação dos históricos**; (3) **proibição de migração automática**; (4) **cópia autorizada** para nova versão, seguida de **revalidação de materiais, recursos, regras e custos**. Consequências no contrato:

| # | Regra aprovada por D-B1-09 | Onde está especificada |
| --- | --- | --- |
| 1 | Vínculo a versão específica, imutável após o primeiro snapshot | §9.2 (`technical_sheet_version_id` + `snapshot_*`), §5.5 |
| 2 | Histórico preservado e legível mesmo com a versão inativa | §6.5 (leitura do snapshot não recalcula) |
| 3 | Nenhuma migração automática (nem por job, nem por "usar a versão ativa atual") | §5.5, §8.2 |
| 4 | Cópia autorizada (`POST /configurations/{id}/copy`) com revalidação completa de insumos, regras e custo | §4.11 (pipeline inteiro), §5.2 (`CB1-E08` — apelido histórico `CB1-17`) |

### 3.8 Invariante de equivalência (a prova central de compatibilidade)

**[RECOMENDAÇÃO]** Enunciado formal, que vira teste automatizado:

> Seja `P(v)` a projeção da versão `v` (CB1-07). Para toda versão `v` e toda quantidade `q > 0`:
> `calculate(c, s, v, q)` **deve ser idêntico** a `calculateFromComposition(c, s, v, P(v), q)`,
> exceto pelo campo volátil `result.calculated_at`.

| Aspecto | Regra |
| --- | --- |
| Igualdade | comparação profunda (`assertSame`) do array inteiro, com `calculated_at` normalizado |
| Escopo do teste | todas as versões das fixtures (ativas e não ativas), incluindo bloqueios de R-16, bloqueios de D-2 **e pelo menos uma versão com `waste_percent > 0`** (§4.3 [R1]) |
| `calculated_at` | **[FATO]** `buildResult` grava `calculated_at` com `now()` (:249) — é o único campo não determinístico |
| Se falhar | a extração introduziu divergência: **STOP** antes de qualquer código de L2 |

**[INFERÊNCIA]** Este invariante é mais forte do que "os 19 testes continuam verdes", porque compara o caminho novo com o antigo **na mesma execução**, versão por versão, cobrindo também os casos de bloqueio.

### 3.9 O que permanece intocado

| Item | Estado |
| --- | --- |
| Assinatura e comportamento de `calculate()` | intocados (só o corpo passa a projetar + chamar o núcleo) |
| `TechnicalSheetController::versionCost` (:207-247) | intocado |
| `TechnicalSheetCostRequest` (validação de `quantity`) | intocado |
| Rota `GET /api/v1/technical-sheets/{id}/versions/{versionId}/cost` (:47-50) | intocada |
| Envelope `ready/status/blockers/result` | intocado |
| Escalas (`DECLARED_QUANTITY_SCALE`, `QUANTITY_SCALE`, `PERCENT_SCALE`, `UNIT_COST_SCALE`, `MONEY_SCALE`, :37-55) | intocadas |
| Fórmulas (C1…C6, D-3, R-13 F1/F2/F3) | intocadas |
| Frontend `technicalSheetService.cost` | intocado |
| `TechnicalSheetVariable` (descritiva, DA-05) | intocado |

**[RECOMENDAÇÃO]** Se, durante a implementação, qualquer alteração exigir **mudar** um item da tabela acima, a implementação para e volta ao Gerente (condição de STOP, §15.4).









---

## 4. Configuração comercial do item (L2) — regras declarativas

### 4.1 Fronteira do agregado

**[RECOMENDAÇÃO]** Três tabelas em L2, todas `forCompany`, nenhuma em L3:

| Agregado | Papel | Dono |
| --- | --- | --- |
| `quote_item_configurations` | cabeçalho: item do catálogo, versão da ficha **pinada**, medidas, estado | L2 (Comercial) |
| `quote_item_configuration_choices` | valor escolhido por atributo do catálogo | L2 |
| `item_cost_effect_rules` | regra declarativa: **condição → efeito** sobre a composição | L2 (consumida pelo resolvedor) |

**[FATO]** Não existe hoje nenhuma dessas tabelas: o módulo Comercial tem apenas `catalog_categories`, `catalog_items`, `catalog_item_attributes` (`name`, `is_required`, `value_type`, `position` — `value_type` ∈ `text|number|single_select|boolean`) e `catalog_attribute_options` (`value`, `position`). **[FATO]** Portanto **todo** o B1 depende de migrations novas em L2; L3 não recebe migration nenhuma (§3.9).

**[DECISÃO — APROVADA] D-B1-04 — referência ao alvo do efeito: id persistido ou sequência?** **Decisão do Gerente (aprovada em 4-nov-2026):** **id persistido como identificador principal**, com `stage_key` como complementar para etapas criadas por regra, **validação do vínculo com a versão** e **bloqueio de referências removidas ou substituídas**. A regra referencia `target_stage_id` (`technical_sheet_stages.id`) e `target_material_link_id` (`technical_sheet_stage_materials.id`) — e não `sequence`/índice. Razões: (a) a sequência é reordenável na edição da ficha, e a regra passaria a apontar para outra etapa sem qualquer erro visível; (b) o id permite validar **propriedade** (a etapa pertence à versão pinada; o vínculo pertence à etapa) e devolver `422` em vez de efeito silencioso; (c) o id é o que o DTO de composição já carrega (`CompositionStage::$sourceStageId`, §2.1 — a R0 citava `CompositionStage::$id`, que não existe; §17, item I-03).

| Regra derivada de D-B1-04 | Comportamento |
| --- | --- |
| Identificador principal | `target_stage_id` / `target_material_link_id` (inteiro, persistido) |
| Identificador complementar | `stage_key` (slug declarado na regra) **somente** para etapas criadas por `add_stage`, que não têm id |
| Validação do vínculo com a versão | o alvo precisa pertencer à `technical_sheet_version_id` da configuração; etapa de outra versão ⇒ `422 configuration.rule_target_foreign_version` |
| Referência **removida** | alvo não existe mais ⇒ `422 configuration.rule_target_missing` (nunca "ignora a regra") |
| Referência **substituída** | a ficha foi versionada e o alvo mudou de id ⇒ a configuração antiga continua presa à versão antiga (D-B1-09); ao copiar para a versão nova, a regra **não** é remapeada automaticamente: exige revisão explícita e devolve `422 configuration.rule_target_requires_review` até ser confirmada |
| Dois alvos no mesmo efeito | `target_stage_id` **ou** `stage_key`, nunca ambos ⇒ `422 configuration.rule_target_ambiguous` |

### 4.2 Escolhas do cliente (atributos do catálogo)

| Regra | Comportamento |
| --- | --- |
| Um valor por atributo | único `(configuration_id, catalog_item_attribute_id)` |
| Atributo obrigatório | `is_required = true` sem escolha ⇒ `422 configuration.required_choice_missing` |
| Tipo do valor | `text` → `value_text`; `number` → `value_number`; `single_select` → `option_id`; `boolean` → `value_boolean`; exatamente uma coluna preenchida, conforme `value_type` |
| `single_select` | `option_id` deve pertencer ao atributo (`catalog_item_attribute_id` + `company_id`) |
| Atributo de outro item | `422 configuration.choice_foreign_attribute` |
| Atributo inativo/removido | não existe coluna de status em `catalog_item_attributes` ⇒ escolha órfã não ocorre (cascade) |

**[INFERÊNCIA]** `single_select` é o único tipo que serve de condição **estável** para regra de custo: `text` e `number` são livres e mudariam o custo por texto digitado. Por isso as condições de §4.4 usam `option_id` para seleção e valores numéricos apenas para faixas (com limite declarado).

### 4.3 Medidas informadas e consumo por geometria

**[FATO]** `UnitVocabulary` tem **uma** unidade de área (`square_meter`) e **uma** de comprimento (`linear_meter`) — não há `cm`, `mm`, `cm²` nem `mm²` (:37-69). **[FATO]** `technical_sheet_stage_materials.quantity` é `decimal(12,4)` (escala 4).

**[RECOMENDAÇÃO]** Guardar medidas **em metros** (`decimal(10,4)`, resolução 0,1 mm) para que a área saia em `square_meter` **sem nenhum fator inventado**:

```
area_m2 = width_m × height_m            (BcMath, sem float)
declaredQuantity = round(area_m2, 4)    (paridade com decimal(12,4))
```

| Regra | Comportamento |
| --- | --- |
| Unidade da medida | fixa em metros; não é escolha do usuário (evita conversão de área fora do vocabulário) |
| Medida ausente | `422 configuration.measure_missing` quando alguma regra aplicável usa geometria |
| Dimensão do vínculo | link em `square_meter` ou com `material_unit_factor` declarado para a unidade do material |
| Quantidade de peças | **não** é da configuração: é a quantidade do item de orçamento (B2), que vira `quantity` do motor |
| Normalização | o resolvedor já entrega a quantidade com 4 casas, para que "o que é usado" = "o que é exibido" (`DECLARED_QUANTITY_SCALE = 4`) |

**[RISCO]** Áreas muito pequenas perdem precisão na escala 4 (peça de 30 × 50 mm = 0,0015 m²; 0,00154 m² vira 0,0015 m², ~2,5%). Mitigação sem tocar no motor: declarar o consumo em unidade menor via `material_unit_factor` da ficha (p. ex. consumo por milheiro) ou aceitar o arredondamento. **[RECOMENDAÇÃO]** registrar como limitação conhecida do B1; mudar a escala do motor é proibido por §3.9.

**[DECISÃO — APROVADA] D-B1-08 — unidade das medidas informadas: metros (fixo) ou escolhida pelo usuário?** **Decisão do Gerente (aprovada em 4-nov-2026): metros, fixo e não configurável.** O vocabulário (`UnitVocabulary` :37-69) tem **uma única** unidade de área (`square_meter`) e **uma** de comprimento (`linear_meter`): não existe `cm²`/`mm²`. Guardar em metros faz a área sair em `square_meter` **sem fator**, e qualquer outra escolha exigiria inventar conversões fora do vocabulário (proibido por DA-07). A tela pode exibir mm/cm em **rótulo**, mas o payload e o banco ficam em metros. Alternativa rejeitada: ampliar o vocabulário com `square_centimeter` (mudaria vocabulário global de L3 e obrigaria a rever R-05). As seis regras derivadas (metros, m², preservação das unidades existentes, conversões explícitas, precisão controlada e proibição de ampliar o vocabulário sem justificativa) estão consolidadas em **§2.5.1**.

#### 4.3.1 [R1] Quantidade comercial, peças, quantidade base e lotes

**[FATO]** O motor recebe **uma** quantidade (`quantity`) e a converte em lotes por `ceilDiv(Q, base_quantity)` (`buildResult` :182-183). O item de orçamento (B2) informa a quantidade; a configuração **não** guarda quantidade. **[R1]** Os quatro conceitos precisam ficar explicitados para não serem confundidos no contrato:

| Conceito | Onde vive | Fórmula / regra | Quem informa |
| --- | --- | --- | --- |
| **Quantidade comercial** (`Q`) | requisição de `preview` (B1) e item de orçamento (B2) | número decimal > 0, na unidade de `quantity_unit` | vendedor (B1/B2) |
| **Peças** | não é campo do B1 | quando o produto é unitário, `Q` **é** o número de peças; quando `Q` está em milheiro/resma, peças = `Q × fator` (informativo, não entra na conta) | — |
| **Quantidade base** (`base_quantity`) | versão da ficha (persistida) | define o "lote base": consumo `per_batch` e preparação são calculados sobre ela | ficha (L3) |
| **Lotes** (`setup_batches`) | resultado do motor | `ceilDiv(Q, base_quantity)` — **arredonda para cima** e vale uma vez por lote | motor (L3) |
| **Quantidade comercial convertida** | resultado do motor | `Q ÷ commercial_unit_factor` (`:235-237`), só para exibição | motor (L3) |

**[INFERÊNCIA]** Três confusões são proibidas por este contrato: (a) tratar "peça" como unidade de `UnitVocabulary` (não existe — a contagem é `unit`); (b) tratar "lote" como unidade (`base_quantity` é quantidade, não unidade); (c) recriar em L2 o arredondamento de lotes (§1.4: L2 não faz aritmética monetária nem de lote). O B1 **transporta** `Q` e **exibe** `setup_batches`; quem arredonda é o motor.

**[FATO — correção da R0] `waste_percent` TEM efeito aritmético hoje.** O comentário da migration `2026_10_21_100400` registra "`waste_percent` é armazenado e NÃO aplicado nesta fase (04.C)", e a R0 repetiu esse comentário aqui e na proibição 6 de §4.9. **O código diz o contrário:** `TechnicalSheetCostService::computeMaterial` aplica a perda em três passos —

```php
$wasteFactor       = 1 + ($waste_percent / 100);          // :448-449
$consumedWithWaste = $consumedMaterial * $wasteFactor;    // :450
$cost              = $consumedWithWaste * $unitCost;      // :454
```

— e devolve `consumed_with_waste_quantity` (:475) e `waste_percent` (:476) no payload do material. Portanto **a perda entra no custo** e o comentário da migration está desatualizado (§17, item I-04; pendência P-B1-05 para corrigi-lo quando a migration for tocada por outro motivo).

| Consequência da correção | Efeito no B1 |
| --- | --- |
| `wastePercent` é **entrada com efeito**, não metadado | a composição o transporta (§2.1) e valida `[0, 100]` (§2.6 item 8); o teste de equivalência **precisa** de uma versão com `waste_percent > 0` (§3.8) |
| Um efeito que alterasse a perda teria efeito **observável** | o vocabulário de §4.4 **continua** sem esse efeito: mudar a perda por regra criaria comportamento comercial novo, que exige aprovação própria (pendência P-B1-02) |
| A proibição 6 de §4.9 muda de justificativa | não é "perda não tem efeito"; é "o B1 não cria efeito de perda" |


### 4.4 Vocabulário de efeitos (fechado)

**[RECOMENDAÇÃO]** Nove efeitos, nenhum deles monetário. `effect_type` é validado contra a lista; tipo desconhecido ⇒ `422 configuration.rule_effect_unsupported` (nunca "ignora").

| # | `effect_type` | Alvo | Valor | Campos usados |
| --- | --- | --- | --- | --- |
| 1 | `replace_material` | `target_material_link_id` | `value_material_id` (+ `factor_material_unit`, `factor_base_unit` opcionais) | vínculo + material substituto |
| 2 | `set_material_consumption` | `target_material_link_id` | `consumption_source` = `fixed` \| `area`; `value_quantity` (fixed) ou medidas (area) | quantidade/unidade do vínculo |
| 3 | `set_material_unit` | `target_material_link_id` | `value_unit` (+ fatores) | unidade de consumo |
| 4 | `set_run_time` | `target_stage_id` | `value_minutes` | `run_time_minutes` |
| 5 | `set_setup_time` | `target_stage_id` | `value_minutes` | `setup_time_minutes` |
| 6 | `add_stage` | `stage_key` | `effect_payload` (JSON validado) | nova etapa na composição |
| 7 | `remove_stage` | `target_stage_id` ou `stage_key` | — | remove etapa |
| 8 | `add_resource` | `target_stage_id` | `value_resource_id` + `quantity` + `is_primary` | recurso adicional |
| 9 | `remove_resource` | `target_stage_id` + `value_resource_id` | — | remove vínculo de recurso |

**[RECOMENDAÇÃO] `add_stage.payload`** — schema fechado, validado por `ItemCostEffectRuleRequest` **e** por um validador de domínio reaplicado no cálculo:

```json
{
  "operation_id": 12,
  "label": "Iluminação",
  "run_time_minutes": "2.5000",
  "setup_time_minutes": "5.0000",
  "materials": [
    {"material_id": 21, "quantity": "0.0200", "unit": "square_meter",
     "material_unit_factor": null, "base_unit_factor": null}
  ],
  "resources": [
    {"productive_resource_id": 7, "quantity": "1.0000", "is_primary": true}
  ]
}
```

| Regra do payload | Motivo |
| --- | --- |
| **Sem** `setup_cost`, `reference_cost`, `hourly_cost`, `fixed_setup_cost`, preço ou margem | P2 — a regra não carrega dinheiro (§2.2) |
| `operation_id` ativo | `stage.operation_inactive` de R-16 já bloqueia; validado antes para erro claro |
| `materials[].material_id` e `resources[].productive_resource_id` da empresa | `CostInsumoResolver` (`forCompany`) |
| `resources[]` com **no máximo um** `is_primary` | `stage.primary_resource_missing` de R-16 |
| `stage_key` único por `(rule set, versão)` | dois `add_stage` com o mesmo `stage_key` ⇒ conflito (§4.6) |
| Fatores só dentro da mesma dimensão | R-05/DA-07 preservados (`sameDimension`) |
| **Sem** `waste_percent` no payload | a perda **tem** efeito no custo (§4.3.1); deixá-la ser alterada por regra criaria comportamento comercial novo, sem aprovação (D-B1-10 não cobre isso; pendência P-B1-02) |
| `setup_cost_mode` — **pendente (D-B1-11)** | sem ele a etapa criada por regra nasce na modalidade legada `stage` e cai **sempre** em `stage.setup_cost_missing` (§3.5.1); o payload **não** carrega `setup_cost` |

**[DECISÃO NOVA — D-B1-11, PENDENTE DO GERENTE] `add_stage` fica desabilitado no B1 até a decisão.** Enquanto D-B1-11 não for aprovada, `commercial.cost_rules.effects.add_stage = false`: cadastrar regra com esse efeito responde `422 configuration.rule_effect_disabled` e o efeito não aparece no vocabulário aceito. Nada mais do vocabulário depende dessa decisão — os oito efeitos restantes não criam etapa e não tocam a modalidade de preparação.

### 4.5 Condições (quando a regra se aplica)

| `condition_type` | Campos | Semântica |
| --- | --- | --- |
| `always` | — | sempre aplicável |
| `attribute_option_is` | `catalog_item_attribute_id` + `compare_option_id` | escolha = opção |
| `attribute_option_in` | tabela de apoio `item_cost_effect_rule_options` | escolha ∈ conjunto |
| `attribute_number_between` | `compare_number_min` / `compare_number_max` | valor numérico no intervalo fechado |
| `attribute_boolean_is` | `compare_boolean` | booleano |
| `measure_between` | `compare_number_min` / `compare_number_max` + `measure_field` (`width_m` \| `height_m` \| `area_m2`) | faixa de medida |
| `has_customer_material` | — | item exige material do cliente (atributo `boolean` marcado no item) |

| Regra | Comportamento |
| --- | --- |
| Condição sobre atributo inexistente no item | `422 configuration.rule_condition_invalid` (validação no cadastro da regra) |
| Condição não satisfeita | regra não se aplica; **não** é erro |
| `compare_number_min > max` | `422` no cadastro |
| Faixas sobrepostas com efeitos iguais | resolvido por §4.6 |

**[INFERÊNCIA]** Condições são avaliadas **só** sobre escolhas e medidas — nunca sobre custo, preço, margem ou resultado. Isso mantém a regra independente do motor (P4: nenhuma realimentação `resultado → regra`).


### 4.6 Aplicação determinística: ordem, precedência e conflito

**[DECISÃO — APROVADA] D-B1-05 — ordem e resolução de conflito entre regras.** **Decisão do Gerente (aprovada em 4-nov-2026): conflito explícito (`409`), nunca "último vence".** As regras aplicáveis são executadas em ordem **total e estável**:

```
ORDER BY precedence ASC, effect_type, id ASC
```

e o resultado é **verificado** ao final:

| Situação | Resultado |
| --- | --- |
| Dois efeitos com **mesmo `effect_type` + mesmo alvo** e **mesmos valores** | idempotente: aplica uma vez, **sem erro** |
| Dois efeitos com **mesmo `effect_type` + mesmo alvo** e **valores diferentes** | `409 configuration.rule_conflict` (não há "último vence") |
| Efeitos sobre **alvos diferentes** | aplicam-se todos (independentes) |
| `remove_stage` + efeito sobre a mesma etapa | `409 configuration.rule_conflict` |
| `remove_stage` de etapa que contém `add_resource` da mesma configuração | `409 configuration.rule_conflict` |
| `add_stage` + `remove_stage` com o mesmo `stage_key` | `409 configuration.rule_conflict` |

**[INFERÊNCIA]** Um "último vence" por precedência funcionaria hoje e falharia silenciosamente no futuro (bastaria alguém acrescentar uma regra nova para mudar custos já orçados). O conflito explícito troca conveniência por **determinismo auditável** (P5/P8) — e `precedence` continua útil para ordenar efeitos **independentes** e para a leitura humana na tela.

**[R6 / `D-7`] Onde este `409` acontece — e onde ele **não** acontece.** A tabela acima é a **avaliação**: ela roda no cálculo (`CB1-E07`, F5), sobre as regras que **casam** com a configuração concreta. O cadastro de regra (`CB1-E10`, §5.6) **nunca** responde `409 configuration.rule_conflict` — nem no `POST`, nem no `PUT`. Duas razões: (a) o cadastro não conhece o conjunto **aplicável** (depende da configuração), então checaria uma coisa e reportaria outra; (b) o gestor precisa conseguir **salvar** uma regra que conflita para depois corrigi-la — bloquear a escrita no conflito travaria a própria correção. A verificação continua sendo **uma só**, no motor (`ItemCostEffectApplier::assertNoConflict`); a R6 apenas corrige a documentação da **camada** a que ela pertence (§17.4, `C-3`).

**[RECOMENDAÇÃO]** `precedence` é `unsignedSmallInteger` com `unique (company_id, catalog_item_id, technical_sheet_version_id, precedence)` — a numeração explícita evita empate e é o que a tela mostra ("regra 10 antes da regra 20").

### 4.7 Substituição de material

| Regra | Comportamento |
| --- | --- |
| Substituição | troca `material_id` **do vínculo**, preservando etapa, quantidade, unidade, fatores e `waste_percent` |
| Mesma unidade | nada mais a fazer |
| Unidade de dimensão diferente | exige `factor_material_unit`/`factor_base_unit` na regra **ou** cai em `material.material_unit_factor_missing` / `material.base_unit_factor_missing` (R-16) |
| Dimensão distinta sem fator | R-16 bloqueia; **nunca** converte "adivinhando" (DA-07) |
| Material inativo | `stage.material_inactive` (R-16) |
| Material de outra empresa | **mesma resposta** de material inexistente: `422 composition.reference_unresolved` (§4.13) |
| Custo zero do substituto | `material.zero_cost` (D-2) |
| Substituição não pode mudar a **quantidade** | para isso existe `set_material_consumption`; dois efeitos no mesmo alvo com valores diferentes ⇒ `409` (§4.6) |

**[INFERÊNCIA]** Como o material substituto é resolvido **do banco** (nunca do payload), a substituição não abre caminho para injetar `reference_cost`: o custo continua sendo o cadastrado, e o snapshot (§6) guarda o valor usado para auditoria.


### 4.8 Inclusão e remoção de etapas e recursos

| Caso de uso | Efeito | Observação |
| --- | --- | --- |
| Iluminação/laminação eventual | `add_stage` | etapa nova entra **depois** das existentes, com `sequence` calculada na composição (não persistida) |
| Cliente fornece material | `replace_material` + `set_material_consumption` | o material do cliente continua sendo **cadastro** da empresa (nunca preço do cliente) |
| Recurso alternativo (máquina menor) | `add_resource` + `remove_resource` | `is_primary` explícito; sem primário ⇒ R-16 bloqueia |
| Etapa que não se aplica | `remove_stage` | se a remoção deixar a versão sem etapas ⇒ `version.no_stages` (R-16) |

| Proibição | Motivo |
| --- | --- |
| `add_stage` sem `operation_id` | `stage.operation_inactive`/`primary_resource_missing` já bloqueariam; erro claro antes |
| `add_stage` com custo declarado de preparação | dinheiro na regra (P2) |
| `add_resource` com `productive_resource_id` de outra empresa | isolamento (§3.7) |
| `remove_stage` da etapa que originou a quantidade base | não é proibido tecnicamente, mas altera o custo de forma ampla; **[RECOMENDAÇÃO]** exigir `effect_payload.confirm_destructive = true` |

**[R1] `add_stage` está desabilitado no B1 até a decisão D-B1-11** (§3.5.1): sem `setup_cost_mode` explícito, a etapa criada por regra nasce na modalidade legada `stage` e cai **sempre** em `stage.setup_cost_missing`. Enquanto a decisão não existir, `commercial.cost_rules.effects.add_stage = false` e o cadastro responde `422 configuration.rule_effect_disabled`. Os demais efeitos (§4.4 #1-#5, #7-#9) não dependem dessa decisão.

**[RECOMENDAÇÃO]** `remove_stage` e `remove_resource` são os únicos efeitos "destrutivos"; ambos entram no registro de decisão do orçamento (§7.6) para que a exclusão seja rastreável.

### 4.9 Proibições do agregado (lista fechada)

Uma configuração, uma escolha e uma regra **nunca**:

| # | Proibição | Defesa |
| --- | --- | --- |
| 1 | alteram `reference_cost`, `hourly_cost`, `fixed_setup_cost` | não há coluna de custo em L2; insumo vem do banco |
| 2 | alteram `setup_cost` declarado da etapa ou `outsourced_cost` | efeito inexistente no vocabulário (§4.4) |
| 3 | criam material, recurso, operação ou unidade | só referenciam ids existentes (`forCompany`) |
| 4 | escrevem em `technical_sheet_*` | L2 só **lê**; `TechnicalSheetCostService` é puro |
| 5 | definem preço, margem, desconto, imposto ou arredondamento comercial **diretamente** | preço só existe via `PricingPolicy` aprovada (§4.12, §7.3) — **nenhum** desses campos existe em tabela de configuração/regra |
| 6 | alteram `waste_percent` esperando criar efeito novo no custo | a perda **já** entra na aritmética (§4.3.1); mudá-la por regra exigiria decisão própria (pendência P-B1-02) |
| 7 | alteram `base_unit`, `base_quantity` ou `commercial_unit_factor` da versão | §2.6 itens 4-6 |
| 8 | ignoram bloqueio de R-16 ou D-2 | motor roda integralmente (§3.4/§3.8) |
| 9 | criam, ativam, descartam ou versionam ficha | rotas de ficha exigem permissão de ficha (§8.5) |
| 10 | dependem de `TechnicalSheetVariable` para geometria | DA-05 preservada (§4.10) |

### 4.10 DA-05 preservada: variáveis continuam descritivas

**[FATO]** `TechnicalSheetVariable` é descritiva e **não** participa do cálculo (`TechnicalSheetCostService` não a consome).

**[RECOMENDAÇÃO]** Nenhum efeito, condição ou medida do B1 lê ou escreve `technical_sheet_variables`. Geometria vive em `quote_item_configurations` (L2), nunca em variável da ficha. Assim DA-05 continua verdadeira depois do B1 e não há duas fontes para a mesma medida.

### 4.11 Pipeline de montagem da composição efetiva

**[RECOMENDAÇÃO]** Ordem fixa, cada passo determinístico e testável isoladamente. O pipeline inteiro (passos 1-9) é implementado por **uma** classe de L2, `App\Modules\Commercial\Services\CompositionAssembler` (§10.1), que **não** calcula custo: entrega a composição efetiva ao motor (passo 10).

| # | Passo | Entrada | Saída |
| --- | --- | --- | --- |
| 1 | Projeção | versão persistida (CB1-07) | `TechnicalSheetCostComposition` base |
| 2 | Seleção de regras | configuração + item + versão | regras aplicáveis ordenadas (§4.6) |
| 3 | Conflito | regras aplicáveis | `409` se houver conflito |
| 4 | Medidas | medidas + regras `consumption_source = area` | quantidades normalizadas (4 casas) |
| 5 | Substituições | `replace_material` | composição com material trocado |
| 6 | Quantidade/unidade/tempo | efeitos 2, 3, 4, 5 | composição ajustada |
| 7 | Estrutura | `add_stage`/`remove_stage`/`add_resource`/`remove_resource` | composição final |
| 8 | Validação estrutural | §2.6 | `422` se inválida |
| 9 | Resolução de insumos | `CostInsumoMap` (`forCompany`) | insumos com custo **do banco** |
| 10 | Cálculo | `calculateFromComposition(...)` | envelope de §3.4 |
| 11 | Snapshot | §6 | registro do que foi usado |

**[INFERÊNCIA]** Os passos 1-9 são **puros** (sem escrita, sem auditoria). A única escrita do fluxo comercial é o snapshot/registro de decisão (passo 11), em L2 e sob permissão comercial — o motor continua sem escrever nada.

### 4.12 [R1] Mecanismo de precificação (escopo do B1)

**[FATO — correção da R0]** A R0 tratava preço como assunto **exclusivo** de B2/B3 (§7.1 dizia "o B1 não pode calcular preço de venda"). A revisão **R1** de `GRAF-COM-01-B-ARQUITETURA` (§7.9 e §9.3, Anexo D) coloca o **mecanismo** de precificação no B1: o que o B1 entrega é o **contrato, os estados, os erros e o snapshot**; os **números** continuam sendo decisão do Gerente (DA-03). A separação precisa ser dita com precisão, porque é ela que evita repetir o defeito que DA-03 corrigiu:

| É **mecanismo** (o B1 especifica e implementa) | É **regra** (decisão do Gerente, DA-03 — `DP-A`…`DP-F`, `DP-L`, `DP-M`) |
| --- | --- |
| contrato de `PricingService` (entrada/saída, escalas, determinismo) | qual margem, markup ou tabela usar |
| exigência de política **versionada** e explícita | piso de preço / preço mínimo |
| estados de erro (`pricing.policy_missing`, `pricing.policy_incomplete`, `pricing.policy_version_invalid`) | percentual de despesa, imposto e comissão |
| snapshot de preço (`policy_version_id` + `policy_hash`) | modo e escala de arredondamento comercial |
| auditoria e categoria de autonomia (**B** para editar política) | vigência e reajuste |
| proibição de valor literal no código | qualquer valor "provisório" |

**[RECOMENDAÇÃO] Contrato mínimo** (assinatura ilustrativa — a implementação é da fase **F6**, §10):

```php
interface PricingService
{
    public function quote(
        QuoteItemCostSnapshot $snapshot,  // custo congelado, já apurado por L3
        PricingPolicy $policy,            // versão EXPLÍCITA, nunca "a vigente"
        string $quantity                  // decimal string (MONEY/QUANTITY por BcMath)
    ): PriceResult;
}
```

| Regra do contrato | Consequência | Defesa |
| --- | --- | --- |
| **Toda** constante vem da política | o serviço não contém `0.3`, `1.3`, `0.15`, `2` nem qualquer número de negócio | teste de arquitetura (T-PZ-04) |
| Política ausente | `422 pricing.policy_missing` (§7.3) | nunca heurística, nunca `× 1,3` |
| Política incompleta | `422 pricing.policy_incomplete` com a **lista de campos** faltantes | nada de default silencioso |
| Política de versão inexistente/inativa | `422 pricing.policy_version_invalid` | versão explícita na entrada |
| Aritmética | `BcMath` com `MONEY_SCALE = 4`; arredondamento **uma única vez**, no ponto final, no modo e escala que a política declarar | §2.5.1 (precisão controlada) |
| Determinismo | mesmo `(snapshot_id, policy_version_id, quantity)` ⇒ mesmo `price_hash` | teste T-PZ-03 |
| Sem realimentação | preço **não** entra em condição de regra de custo, e custo **não** é recalculado a partir do preço (P4, §7.9 do `GRAF-COM-01-B`) | proibição 5 de §4.9 |
| Imutabilidade | editar política = **nova versão**; o snapshot de preço guarda `policy_version_id` + `policy_hash` | auditoria de B3 |
| Autonomia | **calcular** preço = A (leitura/registro); **criar/editar política** = **B** (aprovação humana com `payload_fingerprint`) | DA-07/DA-08 (§7.4) |
| Permissão | funcionalidade nova `commercial.pricing_policies` — **só gestor** | §8.5 |

**[FATO] Hoje não existe `PricingPolicy`, nem tabela, nem coluna de preço.** Por isso o B1 entrega o mecanismo **sem números**: `PricingService` nasce com o contrato acima e responde `422 pricing.policy_missing` em qualquer chamada real até que a política exista e seja aprovada. Criar a tabela de política é a fase **F6** e está **bloqueada por D-B1-12** (§15.2), que fixa o **schema mínimo** e a proibição explícita de defaults.

**[INFERÊNCIA]** Essa é a única forma de "precificar no B1" sem violar DA-03: o mecanismo é testável **agora** (contrato, estados, determinismo, hash, auditoria) com uma política **de teste** criada em fixture — nunca em produção e nunca com valor apresentado ao usuário como se fosse regra aprovada.

### 4.13 [R1] Uniformidade das respostas externas e contrato de conflito

#### 4.13.1 Uma única resposta para "não resolvido"

**[FATO]** A R0 (§2.4 e §8.3) usava **dois** códigos: `composition.reference_unresolved` (não existe) e `composition.reference_forbidden` (é de outra empresa). A R1 unifica: **um** código (`composition.reference_unresolved`), **um** formato de corpo, para os três casos — inexistente, de outra empresa e sem unidade resolvível. A motivação é de segurança: dois códigos distintos transformam o `422` em oráculo de existência de registros alheios (basta sondar ids e ler o código).

| Caso | Resposta externa | Registro interno |
| --- | --- | --- |
| insumo/registro inexistente | `422 composition.reference_unresolved` | `reason = missing` |
| registro de outra empresa | **idêntica** (mesmo corpo, mesma mensagem, mesmo `code`) | `reason = foreign_company` + `subject_company_id` na auditoria |
| unidade do insumo não resolvível | **idêntica** | `reason = unit_unavailable` |
| referência de regra a alvo de outra empresa | `404` do recurso de L2 (não chega ao motor) | `reason = foreign_company` na auditoria |

| Regra de implementação | Detalhe |
| --- | --- |
| Corpo idêntico | mesma string de `message`, mesmo `code`, mesma estrutura de `errors` — nada que permita diferenciar |
| Nada do registro alheio | nem nome, nem código, nem id do outro tenant |
| Auditoria | `AuditLogService::log(...)` com `origin` (B0.1) grava `reason` + ids sondados; é a **única** distinção |
| `configuration.rule_target_foreign` | continua existindo, mas **só** para alvo da **mesma** empresa em versão errada (é erro de cadastro do dono da regra, não revelação) |
| Auditoria acessível só ao gestor | a tela de configuração não exibe o motivo interno da sondagem |

#### 4.13.2 Contrato de conflito (`409`) e mensagem ao usuário

**[FATO]** Conflito de regras é `409` **internamente** (§4.6, D-B1-05). **[R1]** O corpo exposto ao usuário **não** pode conter código HTTP, id interno, nome de tabela/coluna, stack trace nem texto técnico — o `409` é do transporte, não da conversa.

**[R6 / `D-7`] Este `409` é da **avaliação**.** Quem o produz é `ItemCostEffectApplier::assertNoConflict` (`:946`, `:965`), no cálculo — não o cadastro de regra. O `errors` vem ancorado no campo **`rules`** (o motor não elege uma regra culpada quando o conflito é entre duas) e a mensagem ao usuário segue a tabela abaixo, com o `code` legível das regras citadas no texto quando ele as conhece; o `code` de máquina é sempre `configuration.rule_conflict`.

| Elemento | Permitido na mensagem | Proibido |
| --- | --- | --- |
| Identificação da regra | `code` legível da regra (ex.: `"Acabamento premium"`) | `item_cost_effect_rules.id = 41`, `SQLSTATE`, nome de classe |
| Natureza do conflito | "duas regras mudam a mesma quantidade de forma diferente" | `rule_conflict`, `409`, `unique constraint` |
| Ação esperada | "ajuste a precedência ou inative uma das regras" | "contate o administrador do banco" |
| Caminho técnico | apenas em campo separado (`code`) para a tela | nunca dentro de `message` |

| Regra | Detalhe |
| --- | --- |
| `message` | pt-BR, orientada à ação, sem código HTTP e sem identificador interno |
| `code` | `configuration.rule_conflict` (contrato de máquina, não texto de tela) |
| `errors` | por regra (`rules.{code}`), com o `code` legível — nunca o id numérico |
| Logs/auditoria | podem (e devem) conter id, tabela e fingerprint; é o oposto do corpo HTTP |
| Ajuda | a tela mostra o vínculo "regra → etapa → campo" usando o `path` de §8.4 |

#### 4.13.3 Super Agente não tem privilégio irrestrito

**[FATO]** DA-07/DA-08 valem para **toda** ferramenta: A executa com gate + categoria, B exige aprovação humana vinculada a ação + sujeito + `payload_fingerprint`, C é proibida, e **sem classificação ⇒ `deny`**.

| Regra | Consequência no B1 |
| --- | --- |
| Nenhum "modo administrador" para agente | o agente não recebe bypass de permissão, de categoria nem de isolamento de empresa |
| Mesmas permissões do usuário | `module.permission` (`commercial.configurations`, `commercial.cost_rules`, `commercial.pricing_policies`) vale igual para humano e agente |
| Mesma empresa | `forCompany` é aplicado no backend, independentemente de quem chama |
| Decisão de autonomia no backend | `AutonomyPolicy` + `ToolExecutor` revalidam a categoria; o agente **não** concede permissão a si mesmo |
| Escrita em L3 proibida | o agente não cria/ativa/descarta ficha nem altera custo de insumo (proibição 9 de §4.9) |
| Auditoria com origem | toda escrita registra `origin` = `agent` (B0.1) e o `payload_fingerprint` aprovado |

**[INFERÊNCIA]** Sem essas três uniformidades o B1 teria três canais de vazamento/inconsistência: a sondagem de ids (§4.13.1), o texto técnico vazando para o vendedor (§4.13.2) e o agente como atalho de permissão (§4.13.3). Nenhum deles é hipotético — os três já apareceram em fases anteriores do produto (`GRAF-COM-01-B` R1, §5.6/§5.11).


---

## 5. Contrato HTTP do B1 (L2)

### 5.1 Convenções herdadas (verificadas no código)

**[FATO]** Todas as rotas comerciais usam exatamente esta pilha (`Commercial/Routes/api.php`):

```php
->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
// por rota: ->middleware('module.permission:{slug},{view|create|update}')
```

| Convenção | Regra |
| --- | --- |
| Prefixo | `api/v1/commercial/...` (novo grupo; não colide com `customers`, `catalog/items`, `catalog/categories`) |
| `/permissions` e `/options` | declarados **antes** de `/{id}` (senão viram id) |
| Sem `DELETE` | encerramento é `PATCH .../status` ou `discard` |
| `{id}` numérico | `->whereNumber('id')` |
| Multiempresa | `company.context` + `forCompany` em toda consulta |
| Presenter | `*Presenter` com campos explícitos (nunca `Model::toArray()`) |
| Request | `*Request` com `authorize()`/`rules()`; nenhuma validação inline no controller |

### 5.2 Endpoints novos

| ID do endpoint | Método | Rota | Permissão | Função | Rótulo histórico |
| --- | --- | --- | --- | --- | --- |
| `CB1-E01` | `GET` | `/api/v1/commercial/configurations/permissions` | `commercial.configurations,view` | capacidades do usuário | `CB1-08` |
| `CB1-E02` | `GET` | `/api/v1/commercial/configurations/options` | `commercial.configurations,view` | itens com ficha ativa + atributos/opções | `CB1-08` |
| `CB1-E03` | `GET` | `/api/v1/commercial/configurations` | `commercial.configurations,view` | **listagem paginada** (§5.2.1, `D04`) | — (novo na R5) |
| `CB1-E04` | `POST` | `/api/v1/commercial/configurations` | `commercial.configurations,create` | cria configuração (rascunho) | `CB1-09` |
| `CB1-E05` | `GET` | `/api/v1/commercial/configurations/{id}` | `commercial.configurations,view` | detalhe + escolhas + medidas | `CB1-10` |
| `CB1-E06` | `PUT` | `/api/v1/commercial/configurations/{id}` | `commercial.configurations,update` | atualiza rascunho | `CB1-11` |
| `CB1-E07` | `POST` | `/api/v1/commercial/configurations/{id}/preview` | `commercial.configurations,update` | **executa o motor** e devolve envelope + prévia | `CB1-12` |
| `CB1-E08` | `POST` | `/api/v1/commercial/configurations/{id}/copy` | `commercial.configurations,create` | **cópia autorizada** para versão nova, com revalidação (§4.11 item 4, `D-B1-09`); entrega em **F5** (§19) | `CB1-17` |
| `CB1-E09` | `GET` | `/api/v1/commercial/cost-rules` | `commercial.cost_rules,view` | lista regras do item/versão | `CB1-13` |
| `CB1-E10` | `POST`/`PUT` | `/api/v1/commercial/cost-rules[/{id}]` | `commercial.cost_rules` (`create`/`update`) | cadastro de regra (gestor) — contrato completo em **§5.6** (R6) | `CB1-14` |
| `CB1-E11` | `PATCH` | `/api/v1/commercial/cost-rules/{id}/status` | `commercial.cost_rules,update` | ativa/inativa regra | `CB1-15` |

**[FATO — R5 / `D05`] Dois namespaces de identificador, sem colisão.** A R0 usou a **mesma** série `CB1-nn` para duas coisas diferentes — **contratos/classes** (§1.2) e **endpoints HTTP** (este §5.2) — e daí saíram quatro defeitos de leitura, todos reais nesta revisão: `CB1-13`, `CB1-14` e `CB1-15` designavam ao mesmo tempo um contrato de §1.2 e uma rota daqui; `CB1-08` aparecia **duas vezes** no mesmo quadro (`/permissions` e `/options`); `CB1-16` não era definido em lugar nenhum; e `CB1-17` era citado em §4.11 sem existir neste §5.2. A R5 fecha a série **sem renumerar nenhum requisito funcional**:

| Série | O que designa | Dono | Situação após a R5 |
| --- | --- | --- | --- |
| `CB1-01`…`CB1-15` | contratos, serviços, DTOs, migrations e regras de negócio | §1.2 e §3 | **inalterada** — nenhum número desta série mudou de significado |
| `CB1-E01`…`CB1-E11` | endpoints HTTP (a superfície deste §5.2) | §5.2 | **nova** série; substitui o uso antigo de `CB1-08`…`CB1-15` na coluna “#” |
| `CB1-16` | — | — | **vago**: declarado e **não** reutilizado; não atribuir `CB1-16` a nada novo sem registrar antes o que ele designa |
| `CB1-17` | endpoint de **cópia** da configuração (`CB1-E08`, §4.11 item 4) | §5.2 | **resolvido**: mantido como apelido histórico do endpoint de cópia |

**[FATO]** As citações `CB1-08`…`CB1-11` no **código já entregue** (`ItemConfigurationController`, `Modules/Commercial/Routes/api.php`, `QuoteItemConfigurationPresenter`, comentários de `F3-CF-04A`) permanecem **válidas como rótulos históricos** — é exatamente o que a coluna “Rótulo histórico” preserva. Portanto **nenhuma** alteração de código, comentário ou teste é necessária por causa de `D05`.

**[INFERÊNCIA]** A fase da **cópia** de configuração (`CB1-E08`) é **F5**, e não F4: a revalidação exigida por `D-B1-09` precisa do snapshot de custo, que nasce em F5 (§19). O `copy` que aparece na linha de **F4** em §10 é o **copy de regras** (`POST /cost-rules/copy`, §5.6), não este. Se o Gerente preferir antecipar `CB1-E08` para F4, o impacto documental é apenas esta linha e §19.

#### 5.2.1 [R5 / `D04`] `CB1-E03` — listagem `GET /commercial/configurations`

**[FATO]** A rota **existe e está implementada** (`Modules/Commercial/Routes/api.php` → `ItemConfigurationController@index`, request `ItemConfigurationIndexRequest`, serviço `ItemConfigurationService::paginate`) e **não** estava documentada neste contrato. A R5 a documenta **como ela é**, sem propor mudança.

| Item | Contrato verificado no código |
| --- | --- |
| Filtros aceitos | `catalog_item_id` (inteiro) e `status` (`draft`/`ready`/`archived`) — opcionais, combináveis; o escopo do filtro é o **item**, não uma configuração específica |
| Paginação | `page` (≥ 1) e `per_page` (padrão **15**, teto **100**); `per_page > 100` é **recusado** pelo request (`422`, `"O limite por página é de 100 registros."`) e o serviço ainda limita por segurança — nunca ilimitado |
| Ordenação | fixa no servidor: `created_at DESC`, `id DESC` (desempate estável); **não** há parâmetro de ordenação |
| Escopo multiempresa | `forCompany(company_id)` da sessão; `company_id` enviado pelo cliente é **ignorado** (não é chave validada) — §8.6 |
| Envelope | `200` + `data[]` (o **mesmo** objeto de §5.3, um por configuração) + `meta{current_page, per_page, total, last_page, from, to}`; **sem** `message` |
| Conjunto vazio | `200` + `data: []` + `meta.total = 0` — nunca `404` |
| O que **não** faz | não filtra por usuário/criador, **não** esconde `archived` por padrão (o filtro é explícito), não calcula custo e não devolve registro de outra empresa em nenhuma página |
| Permissão | `commercial.configurations,view` — a mesma do detalhe (`CB1-E05`) |

```json
{
  "data": [ { "id": 31, "catalog_item": { "id": 14 }, "status": "draft", "area_m2": "0.4500" } ],
  "meta": {"current_page": 1, "per_page": 15, "total": 1, "last_page": 1, "from": 1, "to": 1}
}
```

*Exemplo **abreviado**: cada elemento de `data` é o objeto **completo** de §5.3 (`catalog_item`, `technical_sheet`, medidas, `choices`, `status`, `linked_to_quote_item`, `archived_at`, `created_at`, `updated_at`) — a listagem reusa `QuoteItemConfigurationPresenter::toArray`.*

**[FATO]** Nenhuma tela consome esta listagem hoje: o `UX-01` navegou por `CB1-E01`…`CB1-E06` a partir do **item**. **[INFERÊNCIA]** Ela existe para o **deep link** e para o painel do item em B2 — **não** para uma tela administrativa de “todas as configurações”, que este contrato não autoriza (§5.2.2).

#### 5.2.2 [DECISÃO — R5] Onde a configuração comercial é usada (`D-UX-01` = **b**)

**[DECISÃO]** A configuração de item comercial é usada **dentro do processo comercial** (orçamento/item — **B2**). **Não** existe ponto de entrada no **Catálogo**: nenhuma aba, nenhuma ação de linha, nenhum item de menu e **nenhum acesso temporário** em forma de ponte. É a opção **(b)** de `D-UX-01` no `GRAF-COM-B1-UX-01`; a ponte descrita naquele relatório fica **rejeitada** para este produto.

| Consequência | Efeito no B1 |
| --- | --- |
| Frontend da configuração | existe **somente após B2**; nenhuma entrega de tela antes disso (`P-B1-14`, §18) |
| `CB1-E01`…`CB1-E07` | continuam especificados e implementados; ficam **sem consumidor de tela** até B2 — o contrato não muda |
| Permissão e menu | `commercial.configurations` continua sendo o escopo e **`route = NULL`** (M-A) permanece correto: não há menu a publicar |
| `CB1-E03` (listagem) | serve ao deep link e ao painel do item em B2, **não** a uma tela de catálogo |
| Rascunhos órfãos | deixam de ser dívida de UX da ponte: quando houver interface, a configuração já nasce vinculada ao item do orçamento |
| Proibição | é **proibido** criar aba, lista, contador ou ação de configuração no Catálogo “para não perder o trabalho já feito” — a existência do código `CB1-*` não é motivo para furar esta decisão |

**[DECISÃO] D-B1-07 — slugs de permissão.** **[RECOMENDAÇÃO — atualizada em R3 pelo mecanismo R-1]** duas funcionalidades novas **sob o módulo `commercial`**: `commercial.configurations` ("Configurações de item") e `commercial.cost_rules` ("Regras de custo"). Vendedor recebe `configurations`; só o gestor recebe `cost_rules` — porque uma regra muda o custo de **todos** os orçamentos futuros daquele item. Alternativa rejeitada: reutilizar `commercial.catalog` (daria a quem edita catálogo o poder de mudar custo por regra sem nova decisão gerencial).

**[FATO — R3]** A **criação** desses escopos **não** é feita pelo `CoreModuleSeeder`: é feita por **migration de provisionamento** em `migrations-core` (**mecanismo R-1**, aprovado em `GRAF-COM-B1-F3-02` e **entregue** em F3-SC):

| Migration | Papel |
| --- | --- |
| `2026_11_04_120000_provision_commercial_cost_scopes_navigation.php` (**M-A**) | cria/atualiza os dois escopos **level 3** sob `commercial` (`order` 4 e 5, **`route = NULL`** — sem item de menu), com *early return* em base sem catálogo e **sem reativar** `is_active = 0` |
| `2026_11_04_120100_provision_commercial_cost_rules_permissions.php` (**M-B**) | camada 2 (`group_template_permissions` do template `admin`, *insert-if-absent*) e camada 3 (**G-4R**: nome protegido **e** template `admin` ou nulo), com contadores em `Log::` |

Motivo da troca: o seeder é **ferramenta de provisionamento de desenvolvimento** (`gpros:provision-core` aborta fora de `local`/`development`/`testing`) e um `updateOrCreate(..., ['is_active' => true])` **reativaria** um módulo desativado em produção; a migration roda no deploy, é idempotente e não reativa. O terceiro escopo (`commercial.pricing_policies`, **F6**) segue **o mesmo mecanismo**, com migration própria autorizada na SPEC do F6.

### 5.3 `POST /configurations` — payload e resposta

**Request** (`StoreQuoteItemConfigurationRequest`):

```json
{
  "catalog_item_id": 14,
  "width_m": "0.9000",
  "height_m": "0.5000",
  "choices": [
    {"catalog_item_attribute_id": 5, "option_id": 12},
    {"catalog_item_attribute_id": 6, "value_number": "3.0000"}
  ]
}
```

| Campo | Regra |
| --- | --- |
| `catalog_item_id` | existe, ativo, `forCompany`; precisa ter **versão ativa** (`422 configuration.item_without_active_version`) |
| `technical_sheet_version_id` | **derivado** no servidor (versão ativa do item no momento da criação); nunca vem do cliente |
| `width_m` / `height_m` | `decimal`, `> 0`, até 4 casas, `required` se alguma regra aplicável usar geometria (validado no serviço, não no Request) |
| `choices[].*` | §4.2 (um por atributo, tipo coerente, opção do atributo) |
| `status` | sempre `draft` na criação (nunca aceito do cliente) |

**Response `201`** — envelope **real** de `QuoteItemConfigurationPresenter` (`D02`, R5):

```json
{
  "data": {
    "id": 31,
    "catalog_item": {"id": 14, "code": "CART-01", "name": "Cartão de visita", "unit": "thousand", "unit_label": "Milheiro", "status": "active"},
    "technical_sheet": {"id": 28, "code": "FT-0028", "name": "Cartão de visita 9×5", "version_id": 32, "version": 3, "version_label": "v3", "version_status": "active", "base_quantity": "1000.0000", "base_unit": "thousand"},
    "width_m": "0.9000",
    "height_m": "0.5000",
    "area_m2": "0.4500",
    "choices": [{"id": 77, "catalog_item_attribute_id": 5, "attribute": "Acabamento", "value_type": "single_select", "value_type_label": "Seleção única", "option_id": 12, "option": "Fosco", "value": "Fosco"}],
    "status": "draft",
    "linked_to_quote_item": false,
    "archived_at": null,
    "created_at": "2026-11-03T12:00:00-03:00",
    "updated_at": "2026-11-03T12:00:00-03:00"
  },
  "message": "Configuração de item criada com sucesso."
}
```

**[FATO — R5 / `D02`] Não existe objeto `measures`.** A redação anterior deste §5.3 mostrava `"measures": {"width_m": …}` e `choices[].attribute_id` — **nenhuma das duas chaves existe**. O presenter devolve `width_m`, `height_m` e `area_m2` na **raiz de `data`**, e a escolha se identifica por `catalog_item_attribute_id`. `ItemConfigurationHttpTest` assere exatamente `data.width_m`, `data.height_m` e `data.area_m2` (`:96-98`, `:458-459`, `:521-523`) e **nunca** `data.measures` (`grep` = 0 no arquivo de teste); o `QuoteItemConfigurationPresenter` (`:49-65`, `:184-200`) é a fonte. Esta é uma correção de **fidelidade ao código**: nenhum campo, nome ou valor foi alterado por causa da R5. **Escopo do `D02`:** o objeto `measures` continua sendo **proposta** (não implementada) no bloco `composition` de §5.4 e como **coluna** do snapshot em §6.2 — o que a R5 corrige é **apenas** a resposta de **configuração** (§5.3), que já está implementada e em uso.

| Campo | Regra / origem (verificado no código) |
| --- | --- |
| `width_m`, `height_m` | `decimal(12,4)` **planos** em `data`; saem como **string** (`"0.9000"`), nunca número; `null` quando a configuração não tem medida |
| `area_m2` | derivado `round(width_m × height_m, 4)` por `bcmul`/`bcdiv` (§4.3) — **leitura**, não persistido; `null` se faltar uma das medidas |
| `choices[]` | `id`, `catalog_item_attribute_id`, `attribute` (nome), `value_type`, `value_type_label`, `option_id`, `option` (valor da opção), `value` (o valor na coluna do tipo: opção, texto, número ou booleano — nunca duas) |
| `catalog_item` | `id`, `code`, `name`, `unit`, `unit_label`, `status` (os rótulos vêm de `CatalogItem::unitLabel`) |
| `technical_sheet` | `id`, `code`, `name`, `version_id`, `version`, `version_label`, `version_status`, `base_quantity`, `base_unit` — é a versão **pinada** na criação (§5.5, `D-B1-09`) |
| `status`, `linked_to_quote_item`, `archived_at` | `draft` na criação; `linked_to_quote_item` é `false` nesta fase (vínculo com orçamento é B2); `archived_at` só existe após descarte |
| `message` | **só** nas respostas de escrita: `201` “Configuração de item criada com sucesso.” e `200` “Configuração de item atualizada com sucesso.” — `GET` de item, `GET` de listagem, `/options` e `/permissions` **não** têm `message` |
| Fora do envelope | `company_id`, `created_by`, `updated_by` e `technical_sheet_version_id` **não** saem: empresa é contexto (§8.4/§8.6), autoria é auditoria e a versão pinada aparece dentro de `technical_sheet` |

**[INFERÊNCIA] Contrato para o frontend comercial (quando B2 existir):** ler `width_m`/`height_m`/`area_m2` na **raiz de `data`** é obrigatório; ler `data.measures` é **erro de contrato** e não deve ser acomodado com fallback. `area_m2` é geometria declarada, **não** custo e **não** preço (§5.3, DA-03).



### 5.4 `POST /configurations/{id}/preview` — o ponto de contato com o motor

**Request**: `{"quantity": "1000.0000"}` — idêntico em semântica ao `TechnicalSheetCostRequest` (quantidade da peça no item de orçamento).

**Response `200`** — **[RECOMENDAÇÃO]** envelope L3 **integralmente preservado** + bloco de contexto L2, sem renomear nem recalcular nada:

```json
{
  "data": {
    "composition": {
      "configuration_id": 31,
      "catalog_item_id": 14,
      "technical_sheet_id": 28,
      "technical_sheet_version_id": 32,
      "applied_rules": [{"code": "R-LAM", "name": "Laminação quando fosca", "precedence": 10}],
      "substitutions": [{"stage_sequence": 2, "from_material_id": 21, "to_material_id": 25, "rule_code": "R-LAM"}],
      "measures": {"width_m": "0.9000", "height_m": "0.5000", "area_m2": "0.4500", "consumption_source": "area"}
    },
    "ready": true,
    "status": "active",
    "blockers": [],
    "result": {
      "technical_sheet_id": 28,
      "technical_sheet_version_id": 32,
      "version": 3,
      "status": "active",
      "status_label": "Ativa",
      "base_quantity": "1000.0000",
      "base_unit": "thousand",
      "base_unit_label": "Milheiro",
      "quantity": "1000.0000",
      "setup_batches": 1,
      "commercial_unit": "thousand",
      "commercial_unit_label": "Milheiro",
      "commercial_unit_factor": "1.000000",
      "commercial_quantity": "1000.000000",
      "totals": {
        "materials": "0.0000", "time": "0.0000", "setup": "0.0000",
        "setup_stage": "0.0000", "setup_resource": "0.0000",
        "outsourced": "0.0000", "total": "0.0000", "unit_cost": "0.000000"
      },
      "stages": [],
      "calculated_at": "2026-11-03T12:00:00-03:00"
    }
  }
}
```

| Regra | Detalhe |
| --- | --- |
| `ready`/`status`/`blockers`/`result` | **byte a byte** o que `calculateFromComposition()` devolve (§3.8) |
| Campos monetários | só os que o motor já calcula; L2 **acrescenta zero** ao resultado |
| `composition` | bloco **novo**, apenas descritivo (auditoria/UX): regras aplicadas, substituições, medidas |
| `blockers[]` | mesma forma de hoje (`code`, `message`, `stage_sequence`/`path`); o `path` continua apontando o campo da ficha |
| Sem preço | não há `price`, `margin`, `discount`, `total_with_tax` — §7.3 |
| Escrita | **nenhuma**: o preview não persiste, não audita e não altera a configuração |
| Escalas | preservadas: `quantity`/`base_quantity` com 4 casas, `commercial_quantity` com 6, dinheiro com 4, `unit_cost` com 6 (`DECLARED_QUANTITY_SCALE`, `QUANTITY_SCALE`, `MONEY_SCALE`, `UNIT_COST_SCALE`, :45-55) |
| `status` do envelope × `status` do resultado | o envelope traz o `status` da **versão** e o resultado repete `status`/`status_label` — ambos vêm do motor, nenhum é recalculado |

**[INFERÊNCIA]** Chamar `preview` é o único caminho pelo qual o Comercial toca o motor, e ele é **read-only por construção**: reusa `TechnicalSheetService::find`/`findVersion` (leitura) e um método puro. Não existe endpoint comercial que grave em `technical_sheet_*`.

**[RECOMENDAÇÃO]** `preview` reproduz **exatamente** a conversão HTTP de L3, para que a tela use o mesmo componente de pendências e nenhum consumidor veja duas semânticas para o mesmo estado:

| Resultado do motor | HTTP do `preview` | Corpo |
| --- | --- | --- |
| `ready=true` | `200` | `{data: {composition, …envelope}, message}` (§5.4) |
| `blockers` de R-16/D-2 | `422` | `code: cost.blocked` + `errors.calculation_blockers[]` (códigos de §11.2 intactos) |
| `version.not_active` | `409` | `code: version.not_active` + `errors.status` |
| entrada inválida de L2 | `404`/`422`/`409` | códigos de §11.1 |

**[INFERÊNCIA]** Escolher `200` com bloqueios no `preview` seria uma segunda convenção para o mesmo estado e obrigaria a tela comercial a tratar pendência de forma diferente da tela da ficha — o oposto do que `GRAF-BASE-04.C1` decidiu.

### 5.5 `GET /configurations/{id}` e `PUT /configurations/{id}`

| Aspecto | Regra |
| --- | --- |
| `GET` | detalhe + escolhas + medidas + `technical_sheet` pinada + **estado da versão** (`version_status`) |
| `PUT` | só em `status = draft`; configuração já usada por orçamento ⇒ `409 configuration.locked` (`linked_to_quote_item = true`) |
| `PUT` não recalcula | o custo é sempre derivado; não há coluna de custo em L2 |
| `PUT` não troca `technical_sheet_version_id` | versão é pinada na criação (D-B1-09); trocar é criar outra configuração |
| `PATCH /status` | `draft` → `ready` (validado) → `archived`; nunca reabre para `draft` |

**[RECOMENDAÇÃO]** `quote_item_configurations` guarda `company_id`, `catalog_item_id`, `technical_sheet_version_id`, `status`, medidas, `created_by`/`updated_by` (`TracksUserAudit`) e `archived_at`; **nenhum** campo monetário.

### 5.6 `CB1-E10` — cadastro de regra de custo (gestor)

**[R6] Esta subseção foi reescrita.** Até a R5 ela era uma tabela de **seis linhas**; o relatório `GRAF-COM-B1-F4-HTTP-01` mostrou que ela era a **única superfície do B1** sem contrato de entrada e saída, e que a F4 não podia começar por isso (dez lacunas `D-0`…`D-9`). A R6 consolida as dez decisões do Gerente aqui, e **somente** aqui: as demais seções receberam apenas as emendas de rastreabilidade que a consolidação exigiu (§4.6, §4.13.2, §7.4, §8.2, §8.5, §8.6, §11.1, §11.3, §13.4, §13.10, §19, §20.1, §17.4).

**[FATO] O que já existe e o que não existe (medido, não presumido):**

| Elemento | Estado em 10-nov-2026 | Evidência |
| --- | --- | --- |
| Tabela `item_cost_effect_rules` + pivot `item_cost_effect_rule_options` | **existem** (F2, migrations em `migrations-core`) | `ItemCostEffectRule` espelha **29** colunas |
| `CostRuleValidator` (validação de domínio) | **existe**, 722 linhas, **16** códigos de erro usados, nenhum literal solto | `validate(array $payload, ?int $ignoreRuleId = null)` (`:143`) |
| Vocabulário de efeitos/condições | **existe e é fechado** (`add_stage` reconhecido e **recusado**) | `CostRuleVocabulary`, §4.4/§4.5 |
| Conflito (409) | **existe**, mas **na avaliação** | `ItemCostEffectApplier::assertNoConflict` (`:946`, `:965`) |
| Escopo de permissão `commercial.cost_rules` | **existe** (migrations **M-A**/**M-B**, F3-SC) | §9.6 |
| `ItemCostRuleController` | **não existe** | `Controllers/` de `Modules/Commercial` |
| `StoreItemCostRuleRequest` / `UpdateItemCostRuleRequest` | **não existem** | `Requests/` de `Modules/Commercial` |
| Rotas `cost-rules` | **não existem** (`grep -c 'cost-rules' Routes/api.php` = **0**) | `Modules/Commercial/Routes/api.php` |
| Chamador de produção do `CostRuleValidator` | **nenhum**: só o `ItemCostRuleEvaluationTest` (16 testes) o exercita | `grep` no módulo |

Por isso o escopo da **F4-HTTP** é **superfície**, não motor: nenhuma regra de validação é criada — a superfície **usa** o `CostRuleValidator` que já existe, acrescenta a **pertença por consulta** que ele deixou de propósito para a camada de cima (`D-5`) e persiste o pivot de `option_ids` (`D-4`).

#### 5.6.0 Escopo do recurso

| Aspecto | Regra |
| --- | --- |
| Escopo | a regra é `(company_id, catalog_item_id, technical_sheet_version_id)` — muda com a versão (`D-B1-04`/`D-B1-09`); o **escopo é imutável** depois de criado (`D-3`) |
| `POST` | cria regra **ativa**; valida vocabulário (§4.4/§4.5), pertença por consulta (`D-5`) e `precedence` única (§5.6.2) |
| `PUT` | **substituição integral** dos campos editáveis (`D-3`); regra **não** versionada nesta fase (histórico no `AuditLogService`) |
| `PATCH /status` | `CB1-E11` — `is_active = false` desliga sem apagar (auditoria preservada). **Fora da F4** (§5.6.8) |
| `GET` (lista/detalhe) | `CB1-E09` — **fora da F4** (§5.6.8) |
| Duplicar ao publicar versão nova | **[RECOMENDAÇÃO — inalterada]** `POST /cost-rules/copy` (`from_version_id` → `to_version_id`), explícito, sem cópia automática |
| Sem `DELETE` | coerente com o resto do módulo (inativação, nunca exclusão física) |

#### 5.6.1 Autoridade de escrita (`D-0`)

**[DECISÃO — `D-0`, respondida pelo Gerente em 10-nov-2026] Quem escreve a regra.**

| Ator | Exigência | Efeito |
| --- | --- | --- |
| **Gestor humano** com `commercial.cost_rules` (`create`/`update`) | permissão de módulo (§8.5) + `company.context` | **escreve direto** (`201`/`200`), com **auditoria automática** (`TracksUserAudit` + `AuditLogService`, `origin = api`). **Nenhuma** aprovação no caminho |
| Humano **sem** a permissão | — | `403` do `module.permission` (comportamento existente, §8.5) |
| **Agente de IA** | ferramenta em **categoria B** (`ToolDef.category` + `AutonomyPolicy`, `GRAF-COM-01-B` R1 §5.6) | **`deny`** hoje: o mecanismo de aprovação **não existe** (`grep -rln 'approval' backend/app` = **0**) e **não** é escopo da F4 |
| Qualquer ator | `company_id` no corpo | **ignorado** — empresa vem do `company.context` (§8.4/§8.6) |

**[R6 / correção `D-0`] O que a R5 dizia e o que vale agora.** A R5 classificava “criar/editar/inativar regra” como **B** para **todo** ator (§8.5 linha 1673) e, com isso, o cadastro de regra ficava **inexequível** — não porque houvesse gate, mas porque **não existe** gate de aprovação para honrar. `D-0` separa os dois sujeitos: **A/B/C** é classificação de **ferramenta de agente**, não de usuário humano; o humano é governado por **permissão + auditoria** e o agente continua **B** — logo `deny` por omissão, até existir o mecanismo de aprovação. Consequência: a F4 implementa **só** o caminho humano.

#### 5.6.2 `POST /api/v1/commercial/cost-rules` — payload (`D-1`, `D-9`)

**[DECISÃO — `D-1`] O escopo vem do cliente, validado no servidor.** Diferente da configuração (§5.3, onde `technical_sheet_version_id` é **derivada** do item), a regra exige `catalog_item_id` **e** `technical_sheet_version_id` no corpo. A razão é técnica, não preferência: a configuração **pina** a versão ativa do momento, mas a regra é **por versão** — derivá-la faria toda regra cadastrada hoje apontar silenciosamente para a versão que estiver ativa **amanhã**, e o conjunto de regras de uma versão publicada mudaria sozinho (`D-B1-04`). O servidor **valida** o par em vez de adivinhar:

| Verificação do escopo | Falha | Código |
| --- | --- | --- |
| `catalog_item_id` existe e é da empresa | item inexistente **ou** de outra empresa | `404` `configuration.item_not_found` (§8.2 linha 1 — código existente) |
| `technical_sheet_version_id` existe, é da empresa e **é versão daquele item** | versão inexistente, de outra empresa ou de outro item | `404` `configuration.reference_not_found` (§8.2 linha 18 — **`R6-S01` encerrada na R6.1**) |
| `status` da versão | **não** é portão de escrita: a regra pode ser preparada para uma versão que ainda não está ativa; quem decide se ela se aplica é o cálculo, contra a versão **pinada** da configuração (§5.4) | — |

**Chaves aceitas (`D-9`): 29 — whitelist fechada, idêntica no `POST` e no `PUT`.** São exatamente as colunas que o `CostRuleValidator` normaliza (`COLUMNS`, 29 entradas) **menos** `company_id` e `is_active` (`D-8`), **mais** `precedence` (validada à parte, `:155`) e `option_ids` (`D-4`, que não é coluna — §5.6.4):

| Grupo | Chaves | Obrigatória? |
| --- | --- | --- |
| Escopo | `catalog_item_id`, `technical_sheet_version_id` | **sim** (e **imutáveis** no `PUT`, §5.6.3) |
| Identificação | `code`, `name`, `notes` | `code` e `name` **sim**; `notes` opcional |
| Condição | `condition_type`, `catalog_item_attribute_id`, `compare_option_id`, `option_ids`, `compare_number_min`, `compare_number_max`, `compare_boolean`, `measure_field` | por `condition_type` (§4.5); `option_ids` só em `multi_select` (§5.6.4) |
| Efeito | `effect_type`, `target_stage_id`, `target_material_link_id`, `stage_key` | por `effect_type` (§4.4) |
| Valores do efeito | `value_material_id`, `value_resource_id`, `consumption_source`, `value_quantity`, `value_unit`, `factor_material_unit`, `factor_base_unit`, `value_minutes`, `quantity`, `is_primary`, `effect_payload` | por `effect_type` |
| Ordem | `precedence` | **sim**, `1…65535` (`CostRuleValidator::MIN_PRECEDENCE`/`MAX_PRECEDENCE`) |

| Chave **rejeitada** | Resposta | Por quê |
| --- | --- | --- |
| `company_id` | `422` `errors.company_id` | empresa é contexto, nunca entrada (§8.4/§8.6) |
| `is_active` | `422` `errors.is_active` | estado é de `CB1-E11` (`D-8`, §5.6.5) |
| `id`, `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at`, qualquer outra | `422` `errors.<chave>` | **whitelist fechada** (`D-9`): chave desconhecida **nunca** é descartada em silêncio |

**[FATO — pré-condição para tudo] `company_id` não vem do cliente, mas **entra** no payload.** O `CostRuleValidator` só confere por consulta o que depende de escopo **quando o escopo está no payload**: `assertPrecedenceAvailable` (`:566-570`) e a checagem de pertença da condição (`:33-40` do docblock) fazem `return` cedo se `company_id`, `catalog_item_id` ou `technical_sheet_version_id` estiverem ausentes. Logo a superfície **injeta** `company_id` do `company.context` no payload **antes** de chamar `validate()` — e por isso `company_id` é coluna normalizada e ao mesmo tempo **proibida no corpo**. Sem essa injeção, a unicidade de `precedence` e a pertença da condição seriam **silenciosamente não verificadas**: a regra gravaria e falharia só no cálculo. É o ponto mais fácil de errar na F4 e o `T-RL-09` (§13.4) existe para travá-lo.

**[FATO — por que isto é contrato novo] `D-9`.** `CostRuleValidator::normalized()` percorre `self::COLUMNS` (`:611-625`): qualquer chave fora da lista é **descartada sem erro**. Hoje um `is_active` ou um `company_id` enviados pelo cliente sumiriam do payload e a regra nasceria com o default do banco — silêncio, que é justamente o que §4.4 proíbe. A recusa por chave desconhecida pertence à **camada 1** (§8.1, `*Request`), devolve o envelope padrão de validação do Laravel (`message` + `errors`) **sem** `code` — não é preciso código novo.

**[R6 / correção `C-2`] `Request` da **F4**, não da F7.** O docblock de `CostRuleValidator::assertPrecedenceAvailable()` (`:555-557`) diz “o `Request` da **F7** torna essas três colunas obrigatórias”. F7 é **homologação**; o `Request` nasce na **F4** (§10.1). Errata em §17.4; a correção é de **comentário**, a ser feita na F4 — nenhuma linha de código muda nesta revisão.

**Resposta de escrita: `201` no `POST`, `200` no `PUT` — mesmo envelope.** Segue §5.3 (a configuração de item) e não inventa forma nova: `message` **e** `data` na escrita, só `data` na leitura (§5.2). O `data` é **flat** (mesmos nomes das colunas, como em §5.3, onde `width_m`/`height_m`/`area_m2` são planos), com os objetos resumidos de escopo e a lista de opções:

| Campo de `data` | Origem | Observação |
| --- | --- | --- |
| `id` | `item_cost_effect_rules.id` | inteiro |
| `catalog_item` | resumo do item | `{ id, code, name, unit, unit_label, status }` — mesmo formato de §5.3 |
| `technical_sheet` | resumo da versão | `{ id, code, name, version_id, version, version_label, version_status }` — `technical_sheet_version_id` **não** vaza como campo solto (§5.3) |
| `code`, `name`, `notes` | colunas | `code` imutável depois do `POST` (§5.6.3) |
| `condition_type`, `catalog_item_attribute_id`, `compare_option_id`, `compare_number_min`, `compare_number_max`, `compare_boolean`, `measure_field` | colunas | `null` quando não se aplicam à condição |
| `options` | pivot `item_cost_effect_rule_options` | `[ { id, label } ]` — espelho de leitura de `option_ids` (`D-4`); `[]` quando não há |
| `effect_type`, `target_stage_id`, `target_material_link_id`, `stage_key` | colunas | `null` quando não se aplicam ao efeito |
| `value_material_id`, `value_resource_id`, `consumption_source`, `value_quantity`, `value_unit`, `factor_material_unit`, `factor_base_unit`, `value_minutes`, `quantity`, `is_primary`, `effect_payload` | colunas | decimais como **string** (`D-B1-08`); `effect_payload` como objeto |
| `precedence` | coluna | inteiro `1…65535` |
| `is_active` | coluna | **somente leitura** na resposta — é o que `CB1-E09`/`CB1-E11` e a tela precisam exibir (`D-8`) |
| `created_at`, `updated_at` | carimbo | ISO-8601 |

**`message`:** `"Regra de custo criada com sucesso."` (`201`) e `"Regra de custo atualizada com sucesso."` (`200`) — mesmo padrão literal da configuração (§5.3).

**[DECISÃO — `D-9`] O que a resposta **não** contém:** `company_id` (é contexto, §8.4), autoria (`created_by`/`updated_by` — fica na auditoria), hash/snapshot (é da configuração, §6), cálculo e conflito (é da avaliação, §5.6.7). A tela não recalcula nada: mostra o que a API devolve.

#### 5.6.3 `PUT /api/v1/commercial/cost-rules/{id}` — substituição integral (`D-3`)

**[DECISÃO — `D-3`] `PUT` é substituição, não mescla — e isto é obrigatório, não estilístico.** `ItemCostEffectRule` tem **29** colunas e **23** delas são **condicionais**: o mesmo campo é obrigatório para um `condition_type`/`effect_type` e proibido para outro. Num `PUT` parcial, `null` e “ausente” são **indistinguíveis** no corpo (`{"compare_number_min": null}` × `{}`), e a regra não tem como saber se o cliente quis **limpar** um valor herdado do efeito anterior ou **preservá-lo**. Misturar as duas leituras produziria regra válida na forma e errada no significado. Regras:

| Regra | Detalhe |
| --- | --- |
| Corpo | **conjunto completo** das chaves da whitelist (§5.6.2) que o `condition_type`/`effect_type` **de destino** exigem |
| Campo opcional **omitido** | gravado como `null` (limpo). Omitir **nunca** significa “mantém o anterior” |
| Campos **imutáveis** | `code`, `catalog_item_id`, `technical_sheet_version_id`: **só** o valor já persistido é aceito (eco idempotente); qualquer alteração ⇒ `422` `errors.<campo>` (camada 1, sem `code`). O escopo muda de item/versão? é **outra** regra |
| `precedence` | **obrigatória** no corpo; a checagem de unicidade **ignora a própria regra** (`validate($payload, $ignoreRuleId)`, `:143`/`:579-581`) — sem isso, todo `PUT` colidiria consigo mesmo |
| `is_active` | **preservado** do banco, nunca vem do corpo (`D-8`, §5.6.5) |
| `options` (`option_ids`) | **substituição do conjunto** dentro da mesma transação (§5.6.4) |
| Regra inexistente / de outra empresa / descartada | `404` `configuration.rule_not_found` (`D-2`, §8.2/§11.1) |
| Versionamento | **não** nesta fase: o histórico é o `AuditLogService`; `PUT` não cria versão de regra (§5.6.0) |
| Resposta | `200` com o `data` completo e `message`, idênticos ao `POST` (§5.6.2) |

**[FATO] Por que a imutabilidade do `code` importa aqui.** O código da regra é a **chave de endereçamento** do erro: o envelope devolve `errors.rules` e o snapshot de §4.13.2 aponta a regra **pelo `code`** (`errors.rules.{code}`). Se o `PUT` pudesse renomear, um conflito apontado num diagnóstico ficaria sem âncora depois de uma edição trivial. Escopo e `code` ficam; o resto é editável.

**[R6 / correção `C-3`] Conflito não é assunto do `PUT`.** A R5 sugeria `409 rule_conflict` no cadastro (§4.13.2); o código mostra que o conflito só existe na **avaliação** (§5.6.7). O `PUT` **nunca** responde `409`: respondendo, ou duplicaria a semântica do motor (duas implementações de “conflito”, P1 violado), ou impediria o gestor de corrigir uma regra que conflita hoje — que é exatamente o caso em que ele precisa salvar.

#### 5.6.4 `option_ids` — o conjunto de apoio é transacional (`D-4`)

**[DECISÃO — `D-4`] `option_ids` é parte do contrato de escrita e é gravado na mesma transação.** A condição `attribute_option_in` (§4.5) não cabe numa coluna: o conjunto vive em `item_cost_effect_rule_options` (M4/F2), uma linha por opção. Hoje **nenhum** caminho de produção grava essa tabela — o modelo `ItemCostEffectRuleOption` existe e o motor a lê (`ItemCostEffectApplier::conditionOptionIds`, `ItemCostRuleMatcher::with('options')`), mas o cadastro não existe. Sem esta decisão, `attribute_option_in` **não seria criável por HTTP**: o gestor escolheria a condição e ela nunca se aplicaria.

| Regra | Detalhe |
| --- | --- |
| Nome canônico | `option_ids`: **array de inteiros**, com pelo menos 1 elemento |
| Alias | `compare_option_ids` é aceito pelo **validador** (`:390`, `:486`) por compatibilidade com o motor; a **superfície aceita só `option_ids`** — `compare_option_ids` no corpo ⇒ `422` `errors.compare_option_ids` (whitelist de `D-9`) |
| Obrigatório quando | `condition_type = attribute_option_in`; conjunto vazio ⇒ `422` `configuration.rule_condition_invalid` em `option_ids` (comportamento **já implementado**, `:388-394`) |
| Proibido quando | `condition_type ≠ attribute_option_in` ⇒ `422` `configuration.rule_condition_invalid` (o validador já recusa os demais campos de condição; a superfície estende a mesma recusa a `option_ids`) |
| Pertença | cada opção precisa ser **do atributo** (`catalog_item_attribute_id`) **e da empresa** ⇒ `422` `configuration.rule_condition_invalid` em `option_ids` (`optionBelongsTo`, `:483-500`). **Não** é `404`: a semântica de campo de condição já tem código homologado e `D-6` trata de **insumo**, não de condição (§5.6.6) |
| Persistência | `INSERT` da regra **e** das linhas do pivot na **mesma transação**; falha em qualquer etapa ⇒ **nada** persiste (nem a regra) |
| `PUT` | **substituição do conjunto**: apaga as linhas da regra e regrava as recebidas; `[]`/ausente ⇒ conjunto vazio (`D-3`, §5.6.3) |
| Leitura | volta como `options: [{ id, label }]` (§5.6.2) — o `id` é o mesmo de `option_ids`, o `label` é o rótulo da opção no catálogo |

**[FATO] O validador valida `option_ids` e **não** o devolve.** `normalized()` percorre apenas `self::COLUMNS` (`:611-625`) e o próprio docblock explica por quê (`:601-602`: “`option_ids` fica **fora**: o conjunto de apoio é `item_cost_effect_rule_options`, gravado em tabela própria depois da regra”). A superfície, portanto, lê `option_ids` do **payload original**, não do retorno de `validate()` — e é isso que `T-RL-11` (§13.4) precisa provar, porque um `normalized()` reusado por engano faria o gestor salvar a regra **sem** o conjunto, em silêncio.

#### 5.6.5 Estado: `is_active` é de `CB1-E11`, não daqui (`D-8`)

| Momento | `is_active` | Por quê |
| --- | --- | --- |
| `POST` | nasce **`true`** | regra criada já vale; não existe “rascunho de regra” no contrato |
| `PUT` | **preservado** (lido do banco, nunca do corpo) | editar não liga nem desliga; ligar/desligar é `PATCH /status` (`CB1-E11`) |
| Corpo | **rejeitado** (`422` `errors.is_active`) | `D-8`: pertence a `CB1-E11`; e o `CostRuleValidator` **normalizaria** o campo se ele chegasse (`COLUMNS` linha `:72`) |
| Resposta | **presente**, somente leitura | a tela precisa exibir o estado (`D-8`, §5.6.2) |

**[FATO] Desativar não libera `precedence`.** `assertPrecedenceAvailable` (`:571-588`) filtra por empresa, item, versão e `precedence` — **sem** filtrar `is_active`. A unicidade vale para o escopo **inteiro**, inclusive regras desligadas: uma regra inativa continua ocupando sua ordem, e a colisão é legítima — religar (`CB1-E11`) produziria duas regras na mesma ordem. Regras descartadas por *soft delete* **não** colidem (o `SoftDeletes` do model as esconde da consulta).

#### 5.6.6 Escrita × cálculo: quem verifica o quê (`D-5`, `D-6`, `D-7`)

**[R6 / correção `C-1`] A contradição e o que vale agora.** O §5.6 da R5 dizia “alvo pertencente à versão” na escrita; o `CostRuleValidator` faz **o contrário** de propósito — o docblock (`:32-38`) diz que a verificação de pertença do alvo é **só de forma** e que “o pertencimento real é conferido onde a composição existe, e isso é **intencional**”. As duas coisas não podem valer. `D-5` decide: **a escrita valida vínculo estrutural por consulta**; o validador continua sendo só de forma (é a camada de baixo) e a **superfície** passa a fazer a checagem que faltava. Nenhuma linha do validador muda; o docblock recebe errata na F4 (§17.4).

| Verificação | Na **escrita** (`CB1-E10`, F4) | No **cálculo** (`CB1-E07`/preview, F5) |
| --- | --- | --- |
| `catalog_item_id` da empresa | `404 configuration.item_not_found` | não se aplica (a config pina item e versão, §5.4) |
| `technical_sheet_version_id` da empresa **e** do item | `404 configuration.reference_not_found` (§8.2 linha 18) | não se aplica (versão vem da configuração) |
| `target_stage_id` **existe** na versão | `422 configuration.rule_target_foreign` — **novo por `D-5`** (consulta); a forma já era do validador (`:242-269`) | `422 configuration.rule_target_foreign` se o alvo **deixou** de existir (regra gravada antes da reescrita da versão, `D-B1-04`); `:746` |
| `target_material_link_id` **existe** na versão **e** pertence à `target_stage_id` | `422 configuration.rule_target_foreign` — **novo por `D-5`** (consulta) | idem, `:770` |
| `catalog_item_attribute_id` do item e da empresa; `compare_option_id`/`option_ids` do atributo | `422 configuration.rule_condition_invalid` | `422 configuration.rule_condition_invalid` (`CostRuleConditionEvaluator:124/139/232`) |
| `value_material_id` / `value_resource_id` insumo **da empresa** — **[R6.2] a exigência “usado pela versão” foi retirada do contrato** (matriz por `effect_type` abaixo) | `404 configuration.reference_not_found` (`D-6`, §8.2 linha 18) | não se aplica: o insumo é resolvido pelo projeto da versão (§5.5); insumo ausente não vira erro de regra |
| Vocabulário de `effect_type`/`condition_type` | `422 rule_effect_unsupported` / `rule_condition_invalid` | `422 rule_effect_unsupported` (`:698`, `:914` — regra fora do contrato) |
| Chave monetária em qualquer profundidade | `422 configuration.rule_money_forbidden` | não se aplica (já barrada na escrita) |
| `precedence` única no item+versão | `422 configuration.rule_precedence_duplicated` (`:571-588`) | não verifica: a escrita garante a unicidade e o motor ordena por `precedence` |
| **Conflito entre regras** | **não verifica — por decisão** (`D-7`) | `409 configuration.rule_conflict` (`:946`, `:965`) |
| Aptidão `R-16`, `D-2`, custo zero | **não verifica** — não é assunto da regra | `422` com `calculation_blockers` (F1/`CB1-E07`) |

**[DECISÃO — `D-6`] Referência de outra empresa na escrita fecha em `404`, não em `422`.** Um insumo (ou versão) de outro tenant não é um erro de **forma** do corpo: é um alvo **inexistente** do ponto de vista desta empresa — e responder `422` confirmaria a existência do id alheio (enumeração entre tenants). `404` é a mesma escolha que o módulo já faz na configuração (§8.3) e em toda leitura por id. **`R6-S01` encerrada na R6.1**: o código que faltava é **`configuration.reference_not_found`** (§11.1; §8.2 linha 18), escolhido porque `configuration.item_not_found` fala de **item** e `configuration.rule_not_found` (`D-2`) fala da **regra** — nenhum dos dois descreve “versão/insumo inexistente ou de outro tenant”. O `code` novo é usado **também** para a referência inexistente **na própria empresa**: os dois casos respondem **exatamente** o mesmo corpo — mesmo `code`, mesmo HTTP (`404`), mesma `message` (“Referência não encontrada.”) e a mesma âncora em `errors` (o campo do payload que falhou) —, de modo que a resposta **não** distingue, não enumera e não confirma existência de registro alheio. A F4 implementa a checagem **sem STOP**.

**[R6.1] Alvo × referência — duas famílias de `code`, por natureza do campo.** `target_stage_id` e `target_material_link_id` são **alvo estrutural** da versão pinada: se não pertencem a ela, o erro é `422 configuration.rule_target_foreign` (`D-5`, §8.2 linha 11), porque a regra **existe** e o que está fora é o alvo. `technical_sheet_version_id`, `value_material_id` e `value_resource_id` são **referências de valor/escopo**: se não existem para esta empresa, o erro é `404 configuration.reference_not_found` (`D-6`) — a pertença ao **vínculo** da versão **não** é exigida (**[R6.2]**; a matriz por `effect_type` abaixo diz o que cada efeito exige). Nenhuma das famílias responde `422` para referência estrangeira nem `404` para alvo fora da versão: a distinção é **do campo**, não do tenant, e é o que mantém a semântica de `D-5` e `D-6` coerente entre si.

**[DECISÃO — `R6.2`] Matriz de validação por `effect_type` — a única forma que o motor sustenta.** A linha de `value_material_id`/`value_resource_id` da tabela acima exigia “insumo da empresa **e usado pela versão**”. A segunda metade é **impossível de cumprir sem quebrar o contrato do motor**: `replace_material` (`ItemCostEffectApplier::replaceMaterial:328-356`) troca **só** o `material_id` do vínculo localizado — o material novo **não precisa** estar em parte alguma da versão; `add_resource` (`:589-599`) **anexa** um `CompositionResourceLink` novo, com `sourceLinkId = null`, exatamente quando o recurso **não** está na etapa; e `remove_resource` (`:628-640`) trata “recurso que não está lá” como **no-op legítimo** (`:609`: “Remover algo que não está lá é **no-op** (não é erro)”). Exigir o vínculo prévio **reprovaria o caso de uso central dos três efeitos** e tornaria `add_resource` **incriável por HTTP** — o que a entrega da F4-HTTP mediu e declarou como `P01`. A R6.2 substitui a dimensão “usado pela versão” por uma **tabela explícita por efeito**, que é a regra que o motor **de fato** aplica:

| `effect_type` | Alvo estrutural (`D-5`) — **pertença à composição** | Insumo de valor (`D-6`) — **só pertença à empresa** | O que o motor faz com o insumo |
| --- | --- | --- | --- |
| `replace_material` | `target_material_link_id` **da versão** e **da etapa** alvo ⇒ `422 rule_target_foreign` | `value_material_id` existe na empresa ⇒ `404 reference_not_found`; **não** precisa estar na versão | troca só o `material_id` do vínculo (`:328-356`) |
| `set_material_consumption` | `target_material_link_id` (idem) | — (o valor vem de `value_quantity`/`consumption_source`) | recalcula a quantidade consumida (`:388`) |
| `set_material_unit` | `target_material_link_id` (idem) | — (`value_unit` + fatores) | troca unidade e fatores do vínculo (`:454`) |
| `set_run_time` | `target_stage_id` **da versão** ⇒ `422 rule_target_foreign` | — (`value_minutes`) | ajusta o tempo de execução (`:510`) |
| `set_setup_time` | `target_stage_id` (idem) | — (`value_minutes`) | ajusta o tempo de preparação (`:510`) |
| `add_resource` | `target_stage_id` (idem) | `value_resource_id` existe na empresa; **o insumo novo é a razão de ser** | anexa o recurso à etapa se ausente, rebaixa o principal anterior, idempotente (`:547-604`) |
| `remove_resource` | `target_stage_id` (idem) | `value_resource_id` existe na empresa; **ausência do vínculo não é erro** | filtra a lista de recursos; ausente ⇒ `changed = false` (`:616-641`) |
| `remove_stage` | `target_stage_id` (idem) | — | remove a etapa (`:653`) |
| `add_stage` | **desabilitado** (`D-B1-11`) ⇒ `422 rule_effect_unsupported` | — | `DISABLED_EFFECTS` (`CostRuleVocabulary:82`) |
| **vocabulário** | `CostRuleVocabulary::targetOf()` (`:98-105`): os **oito** efeitos ativos exigem alvo — **nenhum** é “sem alvo” | — | o validador já recusa alvo duplo ou de outra família (`CostRuleValidator:243-269`) |

**[FATO — `R6.2`] Por que a pertença à empresa continua obrigatória (e é o que `D-6` protege).** O motor resolve insumo **sempre** por `company_id` (`TechnicalSheetCostInsumoResolver`), e insumo que não entra no mapa é tratado como **custo zero**: `CostInsumoMap::referenceCost`/`hourlyCost` devolvem `null` (`:139-160`), `BcMath::of(null)` devolve `'0'` (`BcMath:31-36`) e `zeroCostBlockers` (`TechnicalSheetCostService:538-566`) emite `material.zero_cost`/`stage.resource_zero_cost` ⇒ `422 cost.blocked` no cálculo. Sem a checagem de empresa na escrita, o gestor só descobriria o id errado **quando o cálculo bloqueasse**, com mensagem de custo zero em vez de referência inválida. A checagem da escrita é, portanto, o ponto mais cedo em que o erro pode ser recusado — e é **exatamente** o que `D-6` fixa.

**[INFERÊNCIA — `R6.2`] Por que a presença na composição não pode ser conferida na escrita.** Além de desmentida pelo motor, ela seria **instável**: a versão pinada pode ser **reescrita depois** do cadastro da regra (é o que `D-B1-04` já reconhece e o que `ItemCostRuleService:186-188` documenta ao **não** reconferir o alvo persistido — “o que já está persistido não é reconferido”). Uma checagem de presença no `POST` certificaria um fato que a próxima edição do rascunho pode desfazer, enquanto o motor continuaria correto (ele resolve por empresa e aplica o efeito). A presença é propriedade **da composição**, não da regra: quem a garante é o cálculo.

**[DECISÃO — `D-7`] `rule_conflict` é erro de **avaliação**, nunca de escrita.** Detalhe em §5.6.7; a consequência para esta tabela é que a escrita **não** varre o conjunto de regras para procurar conflito.

#### 5.6.7 Conflito: `409` na avaliação (`D-7`)

**[FATO] O que o código faz.** `ItemCostEffectApplier::assertNoConflict` (`:934-969`) recebe o conjunto **aplicável** e recusa duas situações: (a) duas regras com a mesma **identidade de campo** (`conflictKey`) e **assinaturas diferentes** (`:945-948`); (b) `remove_stage` sobre uma etapa que outra regra também toca (`:964-966`). O código é `configuration.rule_conflict`, ancorado em **`rules`** — não numa regra específica — e o status é **`409`** (`ItemCostCodes::STATUSES`). É o **único** `409` do domínio de regra.

| Aspecto | Regra |
| --- | --- |
| Onde ocorre | **avaliação** (`CB1-E07`, `F5`), sobre as regras **aplicáveis** à configuração — não sobre o cadastro |
| Status/código | `409` `configuration.rule_conflict`, `errors.rules` com a explicação de §4.13.2 |
| Efeito no resultado | **nenhum custo é devolvido** — nem parcial, nem total; o motor não “escolhe” a regra vencedora (`D-B1-05`) |
| Na escrita | **nunca**: `POST`/`PUT` não devolvem `409` (ver `C-3`, §5.6.3) |
| Consequência editorial | o gestor pode salvar regras que conflitam; o conflito aparece no **preview** com o conjunto, e ele corrige pela tela |
| Por que a escrita não antecipa | seria uma **segunda** implementação da mesma semântica (P1) e, pior, sobre um conjunto **diferente**: a aplicabilidade depende de quais regras casam com a configuração concreta, que a escrita não conhece |

**[R6] Reclassificação registrada.** A R5 tratava `rule_conflict` como erro de **escrita** (`§4.13.2` e `§11.3`), o que colocava no cadastro um diagnóstico que só a avaliação tem informação para produzir. A R6 corrige a **classificação documental** — o código, a mensagem, o status e o ponto de origem **não** mudam (§8.2/§11.1/§11.3/§19).

#### 5.6.8 Dependências declaradas: `CB1-E09` e `CB1-E11` (§5.2)

**[R6] A regra é operável por HTTP depois da F4 — mas não pela tela.** O `CB1-E10` cobre criar e editar. Sem **listar** (`CB1-E09`) e sem **inativar** (`CB1-E11`), a tela do gestor (B2) não tem o que exibir antes de editar e não tem como desligar uma regra — e regra que não se desliga é regra que se apaga, o que o contrato proíbe (`§5.6.0`, sem `DELETE`). Registro explícito:

| Endpoint | Escopo | Estado em 10-nov-2026 | Consequência |
| --- | --- | --- | --- |
| `GET /api/v1/commercial/cost-rules` (+ filtros por item/versão) | `CB1-E09` | **não implementado** (`grep -c 'cost-rules'` = 0) | **B2 bloqueada**: a tela não lista regras |
| `PATCH /api/v1/commercial/cost-rules/{id}/status` | `CB1-E11` | **não implementado** | **B2 incompleta**: sem ligar/desligar; `is_active` só muda por escrita direta no banco (proibido) |
| `POST /api/v1/commercial/cost-rules` · `PUT /api/v1/commercial/cost-rules/{id}` | `CB1-E10` — **esta subseção** | **não implementado** (F4) | é o que a F4 entrega |

Ordem recomendada, sem reabrir a sequência de fases (§19): **E10** (F4) → **E09** + **E11** → **B2**. Nenhuma das duas é pré-requisito **técnico** de E10, mas ambas são pré-requisito **funcional** da tela — e a F4 não pode ser declarada “tela pronta” por isso.

#### 5.6.9 Sequência de escrita, transação e auditoria

| Etapa | O que acontece | Falha ⇒ |
| --- | --- | --- |
| 1. autorização | `module.permission:commercial.cost_rules,create\|update` (§8.5) | `403` |
| 2. contexto | `company_id` do `company.context` (nunca do corpo) | — |
| 3. `*Request` | whitelist fechada (§5.6.2), tipos, campos imutáveis no `PUT` (§5.6.3) | `422` sem `code` (§8.1) |
| 4. escopo por consulta | item / versão / alvo estrutural / insumo **da empresa** (`D-5`, `D-6`; **matriz `R6.2`** em §5.6.6) | `404 configuration.reference_not_found` para referência (`D-6`) / `422 configuration.rule_target_foreign` para alvo estrutural (`D-5`) — §5.6.6, §8.2 linhas 18 e 11 |
| 5. `CostRuleValidator::validate()` | forma, vocabulário, chave monetária, `precedence` (`D-9`/`D-B1-08`) | `422` com `code` (§8.2) |
| 6. transação | `INSERT`/`UPDATE` da regra **+** pivot de `option_ids` (`D-4`) | rollback total |
| 7. auditoria | `TracksUserAudit` + `AuditLogService` (`origin = api`) | — |
| 8. resposta | `201`/`200` com `data` + `message` (§5.6.2) | — |

**[FATO] A auditoria já é automática.** `ItemCostEffectRule` usa `TracksUserAudit` e o `AuditLogService` grava com `origin = api` (B0.1); a F4 **não** escreve auditoria à mão. É o que sustenta `D-0`: o caminho humano não tem gate de aprovação porque tem **permissão + rastro**, e o rastro já existe.

**[R6] O que a F4 faz e o que ela não faz.** Faz: `ItemCostRuleController` (`store`/`update`), `StoreItemCostRuleRequest`/`UpdateItemCostRuleRequest`, `ItemCostRulePresenter` (ou presenter equivalente ao de §5.3), o serviço de escrita com a transação do pivot, as checagens de pertença de `D-5`/`D-6` e as duas rotas. **Não** faz: `GET`, `PATCH /status`, `copy`, conflito, cálculo, alteração do `CostRuleValidator` além do comentário de `C-2`, e nenhuma migration.

**[R6.1] O código novo é contrato; a constante entra na F4.** `ItemCostCodes` tem hoje **16** códigos (§11.1, medido no arquivo: seis deles do domínio de regra — `rule_effect_unsupported`, `rule_target_foreign`, `rule_condition_invalid`, `rule_conflict`, `rule_money_forbidden`, `rule_precedence_duplicated`). **Nem** `configuration.rule_not_found` (R6) **nem** `configuration.reference_not_found` (R6.1) existem na classe: com os dois, o catálogo de §11.1 passa a ter **18** entradas, e as duas constantes nascem na **F4**, junto com as linhas de `STATUSES` (`404`) e `MESSAGES` (“Referência não encontrada.”), **sem** tocar o `CostRuleValidator`. A F4 emite o código na etapa **4** acima — **antes** de `validate()` —, e a resposta é montada com a mensagem fixa e `errors` ancorado no **nome do campo** que falhou, sem ecoar id; é o que torna inexistente e estrangeira **indistinguíveis** (`T-RL-14`).

**[R6.2] Medição posterior (10-nov-2026): as duas constantes já existem.** A **F4-HTTP-02** implementou a superfície de `CB1-E10` e a classe passou a ter **18** constantes de `code` — `RULE_NOT_FOUND` em `ItemCostCodes.php:93` e `REFERENCE_NOT_FOUND` em `:105` —, com `STATUSES`/`MESSAGES` correspondentes; `ItemCostRuleService::assertValueReferences` (`:439-463`) emite o `404` com âncora no nome do campo e sem ecoar id. O parágrafo acima permanece como **registro histórico da R6.1** (o que a F4 *deveria* fazer); o que a **R6.2** verifica é que a etapa 4 desta sequência — escopo por consulta — está implementada **conforme a matriz** de §5.6.6, e não conforme a redação anterior dela. `T-RL-14` (§13.4) segue pendente de execução, e `T-RL-15` é a linha que a R6.2 acrescenta.


---

## 6. Snapshot de custo do item

### 6.1 Por que existe

**[FATO]** O motor é derivado a cada leitura ("a conta é derivada a cada leitura a partir do que está declarado na versão", docblock :16-18) e `reference_cost`/`hourly_cost` mudam com histórico append-only. **[INFERÊNCIA]** Logo, o custo de um item **já orçado** mudaria retroativamente se nada fosse congelado. O snapshot é o que impede um orçamento aprovado de "mudar de valor" porque alguém reajustou um material.

| Regra | Detalhe |
| --- | --- |
| Quem grava | L2 (`QuoteItemCostSnapshotService`), **nunca** L3 |
| Quando | no vínculo configuração → item de orçamento (B2); em B1 o serviço é entregue e testado por unidade |
| O que congela | composição efetiva + insumos usados (com custo) + envelope do motor |
| Depois de gravado | é a **verdade do orçamento**; o motor nunca é reconsultado para "atualizar" o valor |

### 6.2 Estrutura do snapshot

**[RECOMENDAÇÃO]** tabela append-only `quote_item_cost_snapshots`:

| Coluna | Tipo | Conteúdo |
| --- | --- | --- |
| `id` | bigint | — |
| `company_id` | FK | isolamento |
| `quote_item_configuration_id` | FK | origem |
| `catalog_item_id` / `technical_sheet_id` / `technical_sheet_version_id` | FK | rastreabilidade |
| `quantity` | `decimal(12,4)` | quantidade calculada |
| `composition_hash` | `char(64)` | hash da **estrutura** (§6.3) |
| `cost_hash` | `char(64)` | hash dos **custos + resultado** (§6.3) |
| `applied_rules` | JSON | `[{id, code, name, precedence}]` |
| `substitutions` | JSON | `[{stage_sequence, from_material_id, to_material_id, rule_id}]` |
| `measures` | JSON | `{width_m, height_m, area_m2, consumption_source}` |
| `insumos` | JSON | `[{type: material\|resource, id, code, name, unit, unit_cost}]` — **custo congelado** |
| `blockers` | JSON | bloqueios do momento (vazio quando `ready`) |
| `result` | JSON | envelope de `result` do motor (§5.4) |
| `calculated_at` | timestamp | do motor |
| `created_by` | FK | `TracksUserAudit` |
| `supersedes_id` | FK nullable | correção explícita (§6.5) |

**[RECOMENDAÇÃO]** índices: `(company_id, quote_item_configuration_id)`, `(company_id, catalog_item_id)`, `(company_id, composition_hash)`.

### 6.3 Dois hashes (D-B1-06)

**[FATO]** O hash de composição **não pode** incluir custos, senão todo reajuste de material invalidaria a decisão aprovada — e a aprovação de B3 é vinculada a `payload_fingerprint` (DA-07/DA-08 de `GRAF-COM-01-B`).

**[RECOMENDAÇÃO]** dois hashes independentes, ambos `sha256` de JSON canônico (chaves ordenadas, sem espaços, decimais como **string** fixa na escala do domínio, sem `calculated_at`):

| Hash | Inclui | Usado por |
| --- | --- | --- |
| `composition_hash` | itens/etapas/vínculos, quantidades, unidades, fatores, medidas, regras aplicadas, substituições | prova de "mesma estrutura"; detecção de drift estrutural |
| `cost_hash` | `insumos[].unit_cost` + `result.totals` + `quantity` | prova de "mesmo dinheiro"; revalidação antes de aprovar (B3) |

| Regra | Detalhe |
| --- | --- |
| Canonicalização | `ksort` recursivo; decimais serializados como string (nunca `float`); `null` explícito |
| Estabilidade entre ambientes | proibido incluir `calculated_at`, `now()`, ordem de `IN` não determinística, ou nomes de arquivo |
| Teste obrigatório | "mesma composição, custos diferentes ⇒ `composition_hash` igual e `cost_hash` diferente" (§13.4) |

**[INFERÊNCIA]** Sem essa separação, um simples reajuste de `reference_cost` faria a aprovação de B3 parecer "adulterada" — falso positivo que destruiria a confiança no gate.

#### 6.3.1 [R2] Em que fase cada hash é implementado (C4)

**[FATO — divergência da R1]** A R1 dizia **duas** coisas incompatíveis sobre a fase dos hashes: §10 registrava `+ hashes` na entrega de **F5** (`preview` + `QuoteItemCostSnapshotService`), enquanto §13.4 (“**F4** — regras e hashes”), §13.10 (contagem `F4 (T-RL + T-HS) = 11`) e §19 (gate de saída de **F4**: “T-RL + T-HS”) colocavam `T-HS-01…03` em **F4**. A R2 fixa uma única resposta, sem tocar em `D-B1-06`:

| Objeto | Onde é **implementado** | Onde é **consumido/persistido** | Prova |
| --- | --- | --- | --- |
| `composition_hash` | **F4** — canonicalização + hash sobre `TechnicalSheetCostComposition` (DTO criado em F1) | **F5** — gravado na coluna `composition_hash` do snapshot (§6.2) e comparado no `drift` (§6.4) | `T-HS-01…03` (§13.4) |
| `cost_hash` | **F4** — hash sobre `insumos[].unit_cost` + `result.totals` + `quantity`, calculado a partir do envelope devolvido por `calculateFromComposition()` (disponível desde **F1**) | **F5** — gravado na coluna `cost_hash` do snapshot e comparado no `drift` | `T-HS-01…03` (§13.4) |
| `policy_hash` / `price_hash` | **F6** — pertencem à política de precificação (§4.12), **não** a este núcleo | snapshot de preço (F6) | `T-PZ-03` (§13.9) |

**Critério usado para escolher F4 (explicitado, não implícito):**

1. **Dependência técnica real:** o snapshot de F5 grava `composition_hash` e `cost_hash` (§6.2) — logo os hashes **precisam existir antes** de F5 poder persistir. O contrário (implementar em F5) faria a entrega de F5 conter o próprio pré-requisito, sem fase anterior que o provasse.
2. **Independência de `preview`:** o hash é função pura de (composição, resultado do motor). Ambos existem desde **F1** (`TechnicalSheetCostComposition` + `calculateFromComposition()`), portanto F4 pode implementar e provar `T-HS-01…03` **sem** `preview`, **sem** `CompositionAssembler` (criado em F5, §10.1) e **sem** escrita em banco.
3. **Coerência com a matriz já aprovada na R1:** §13.4, §13.10 e §19 já contavam `T-HS` em F4; corrigir §10 (que era o único ponto divergente) mantém a contagem de aceite de §13.10 em **61** linhas sem alterar nenhum teste.

**Responsabilidade por camada (preservada de `D-B1-06`):** o hash é **L2** — calculado e persistido no Comercial (`QuoteItemCostSnapshotService`, §6.1 “Quem grava: L2, **nunca** L3”; §1.4 “Persistir snapshot: L2”). **L3 não conhece hash**: a composição não carrega hash (§2.2) e o motor continua sem saber que existe snapshot. Os dois hashes continuam sendo **dois** (`composition_hash` = estrutura; `cost_hash` = dinheiro), com a separação exigida por `D-B1-06` e o teste `T-HS-01`.

**[PENDÊNCIA]** A R2 escolheu F4 com o critério acima, mas **não** decide contra o Gerente: se ele preferir F5, o único ponto a mudar é esta subseção + a linha de F4/F5 de §10 e §10.1 (a matriz §13 e a contagem não mudam). Registro: `P-B1-13` (§18).



**[RECOMENDAÇÃO]** `GET /configurations/{id}/snapshots/{snapshotId}/drift` (ou bloco em `preview`):

```json
{"data": {"composition_changed": false, "cost_changed": true,
          "composition_hash": "...", "current_composition_hash": "...",
          "cost_hash": "...", "current_cost_hash": "...",
          "delta_total": "12.3400"}}
```

| Situação | Efeito |
| --- | --- |
| `composition_changed = true` | a ficha/regras mudaram: exige **novo snapshot** e nova decisão (não é erro, é aviso obrigatório) |
| só `cost_changed = true` | aviso; a aprovação (B3) decide se revalida |
| ambos `false` | nada a fazer |
| Nunca | sobrescrever o snapshot existente |

### 6.5 Imutabilidade

| Regra | Detalhe |
| --- | --- |
| append-only | sem `PUT`/`DELETE`; model sem `update` exposto |
| correção | novo snapshot com `supersedes_id` apontando o anterior; o anterior permanece |
| quem lê | orçamento (B2) e aprovação (B3) leem **o snapshot**, não o motor |
| auditoria | criação registrada no `AuditLogService` com `origin` (B0.1 disponível para uso) |


---

## 7. Fronteira comercial: custo vem do motor, preço só com política

### 7.1 Regra de ouro

**[FATO]** O motor entrega **custo** (`totals.total`, `totals.unit_cost`); não conhece cliente, margem, imposto, desconto ou comissão. **[R1]** Preço de venda existe no B1 **apenas** como saída do mecanismo de §4.12 sobre uma `PricingPolicy` aprovada — nunca como conta feita dentro do motor nem como constante no código.

| O B1 pode (**R1**) | O B1 **continua** sem poder |
| --- | --- |
| ler o custo da versão ativa | inventar margem, markup, piso, alíquota, arredondamento ou vigência |
| congelar o custo em snapshot | calcular preço **sem** `PricingPolicy` aprovada |
| listar bloqueios ao vendedor | decidir se pode vender |
| registrar a decisão de configuração | emitir/enviar proposta (B2/B3) |
| calcular preço **pelo mecanismo** da política aprovada (§4.12) | alterar política sem aprovação humana (categoria **B**) |
| devolver `422 pricing.policy_missing` | apresentar valor "provisório" como se fosse regra |

**[INFERÊNCIA — R1]** A R0 dizia "o B1 não pode calcular preço de venda" e tratava preço como assunto exclusivo de B2/B3. A R1 corrige o **escopo** sem afrouxar a fronteira: o B1 especifica o **mecanismo** (§4.12) — contrato, estados, erros, snapshot, auditoria — e **não** os **números**, que continuam dependendo de decisão gerencial ainda não tomada (DA-03). A matemática comercial (margem, imposto, arredondamento de preço, vigência) nunca é presumida: ela é **dado da política**, e sem política o B1 responde `422`, não um número.

### 7.2 DA-03 — nenhum parâmetro de precificação presumido

**[FATO]** A decisão DA-03 de `GRAF-COM-01-B` R1 determina: nenhuma fórmula, margem, piso, percentual de despesa, arredondamento ou vigência pode ser presumido; a **mecânica** é especificável, a **regra** é decisão do Gerente.

| Consequência no B1 | Detalhe |
| --- | --- |
| Nenhuma coluna de margem | `quote_item_configurations` e `quote_item_cost_snapshots` não têm `margin`, `markup`, `price` |
| Nenhum default | se um parâmetro não foi aprovado, ele não existe — não há "provisório" |
| `unit_cost` é custo | nunca é chamado de "preço unitário" em payload, rótulo ou tela |
| Percentuais são **resultado** | nenhum efeito de §4.4 aceita percentual de despesa |

### 7.3 Sem `PricingPolicy` aprovada ⇒ `422 pricing.policy_missing`

**[RECOMENDAÇÃO]** Qualquer endpoint que **precise** de preço (fora do escopo do B1, previsto para B2/B3) responde:

```json
{"message": "Política de precificação não configurada.", "code": "pricing.policy_missing"}
```

com `422` — nunca um preço calculado por heurística, nunca `total × 1,3` como "padrão". O B1 **não** cria a política, não sugere valores e não bloqueia o cálculo de **custo** por causa dela.

### 7.4 Autonomia A/B/C (DA-07/DA-08)

**[FATO]** A classificação por categoria vale para **toda** ferramenta de escrita: A executa com gate e categoria; B exige aprovação humana vinculada a ação + sujeito + `payload_fingerprint`; C é proibida; sem categoria ⇒ `deny`.

| Ação do B1 | Categoria | Motivo |
| --- | --- | --- |
| criar/editar **configuração** (rascunho) | **A** | não gera compromisso; reversível; custo derivado |
| `preview` de custo | **A** | leitura pura |
| criar/editar **regra de custo** | **B** para **ferramenta de agente**; **gestor humano** com `commercial.cost_rules` **não** passa por aprovação (`D-0`, §5.6.1) | a regra muda o custo de **todos** os orçamentos futuros do item: o agente precisa de aprovação de gestor com `payload_fingerprint`; o humano é contido por **permissão + auditoria** |
| criar **snapshot** | **A** (automático no vínculo) | registro, não compromisso |
| qualquer envio de proposta | **B** | fora do B1 (B2/B3) |

**[R6 / `D-0`] A tabela acima classifica **ferramentas**, não **pessoas**.** A leitura da R5 — “criar/editar regra é B” para todo ator — tornava o cadastro **inexequível**, porque o mecanismo de aprovação **não existe** no produto (`grep -rln 'approval' backend/app` = **0**). `D-0` fixa: **B** é o teto da **ferramenta de agente** que escreve regra, e ela fica **`deny`** até haver `AutonomyPolicy` + aprovação (fora do escopo do B1); o **gestor humano** autorizado escreve **direto**, contido por `commercial.cost_rules` (D-B1-07) e pelo rastro de `AuditLogService` (`origin = api`, B0.1). Classificá-la como B **para o agente** é a leitura correta de DA-07; exigir aprovação **de si mesmo** do gestor não seria controle, seria bloqueio.

**[INFERÊNCIA]** A regra de custo continua sendo o ponto mais sensível do B1: ela é dado de cadastro com efeito financeiro amplo — e é o que justifica a permissão separada `commercial.cost_rules` (D-B1-07), independentemente de quem a exerce.

### 7.5 Registro × compromisso (B-13/B-14 de `GRAF-COM-01-B`)

| Conceito | Exemplo no B1 | Efeito |
| --- | --- | --- |
| **Registro** | configuração salva, snapshot, log de auditoria | não cria obrigação com cliente |
| **Compromisso** | proposta enviada, preço prometido, prazo aceito | exige categoria B e aprovação |

**[RECOMENDAÇÃO]** O B1 só produz **registro**. Nada no B1 envia, publica ou promete nada a ninguém — por isso o vendedor pode trabalhar inteiramente em categoria A, sem gate de aprovação, e o custo congelado continua auditável.

### 7.6 O que o B1 entrega para B2 e B3

| Artefato | Consumidor | Contrato |
| --- | --- | --- |
| `preview` (envelope + composição) | B2 (montagem do orçamento) | §5.4 |
| `QuoteItemCostSnapshotService::snapshot($configuration, $quantity)` | B2 | grava §6.2; devolve o snapshot |
| `composition_hash` / `cost_hash` | B3 (aprovação) | §6.3 |
| `drift` | B3 (revalidação) | §6.4 |
| Códigos de erro | B2/B3 | §11 |
| Ausência de preço | B2/B3 | `422 pricing.policy_missing` (§7.3) |

**[RECOMENDAÇÃO]** O B2 não deve reimplementar nada disso: se precisar de custo, chama `preview` e congela com `snapshot`. Duas implementações da mesma conta é o defeito que P1 (§1) proíbe.


---

## 8. Validação, erros e permissões

### 8.1 Três camadas, sem sobreposição

| Camada | Onde | Valida o quê |
| --- | --- | --- |
| 1. Transporte | `*Request` (L2) | tipos, presença, faixas numéricas, existência de ids por `Rule::exists` **com escopo de empresa** |
| 2. Domínio L2 | `ItemConfigurationService` / `CostRuleValidator` | coerência entre campos (tipo do atributo × coluna preenchida, alvo pertence à versão, geometria necessária, conflito de regras) |
| 3. Motor L3 | §2.6 + R-16 + D-2 | estrutura da composição, aptidão, custo zero |

**[INFERÊNCIA]** As camadas 1-2 recusam **antes** de tocar o motor; a camada 3 nunca é "pré-validada" em L2 (duplicaria regra e criaria divergência). O motor devolve `ready=false` + `blockers`; a conversão HTTP de L3 (`409`/`422 cost.blocked`) é **reaproveitada** pelo B1 sem alteração (§5.4).

### 8.2 Validações de L2 (códigos em §11)

| # | Situação | HTTP | Código |
| --- | --- | --- | --- |
| 1 | item inexistente / de outra empresa | 404 | `configuration.item_not_found` |
| 2 | item sem versão ativa de ficha | 422 | `configuration.item_without_active_version` |
| 3 | atributo obrigatório sem escolha | 422 | `configuration.required_choice_missing` |
| 4 | valor incompatível com `value_type` | 422 | `configuration.choice_type_mismatch` |
| 5 | opção não pertence ao atributo | 422 | `configuration.choice_foreign_option` |
| 6 | atributo não pertence ao item | 422 | `configuration.choice_foreign_attribute` |
| 7 | geometria necessária e medida ausente/zero | 422 | `configuration.measure_missing` |
| 8 | configuração de outra empresa | 404 | `configuration.not_found` |
| 9 | configuração já vinculada a orçamento | 409 | `configuration.locked` |
| 10 | regra com `effect_type` fora do vocabulário | 422 | `configuration.rule_effect_unsupported` |
| 11 | alvo da regra fora da versão pinada | 422 | `configuration.rule_target_foreign` |
| 12 | condição inválida (faixa invertida, atributo inexistente) | 422 | `configuration.rule_condition_invalid` |
| 13 | duas regras com mesmo alvo e valores diferentes — **na avaliação** (`D-7`), **nunca** no cadastro | 409 | `configuration.rule_conflict` |
| 14 | regra com campo monetário no payload | 422 | `configuration.rule_money_forbidden` |
| 15 | `precedence` duplicada no escopo | 422 | `configuration.rule_precedence_duplicated` |
| 16 | **[R4]** item possui mais de uma ficha técnica com versão ativa | 422 | `configuration.item_multiple_active_versions` |
| 17 | **[R6]** regra inexistente, de outra empresa ou descartada (leitura e escrita por `{id}`) | 404 | `configuration.rule_not_found` — **`D-2`** |
| 18 | **[R6.1 / R6.2]** referência da regra na escrita — `technical_sheet_version_id`, `value_material_id`, `value_resource_id` — inexistente ou de outra empresa (**[R6.2]**: a alternativa “não resolvível na versão informada” **não** é exigida do insumo — matriz de §5.6.6) | 404 | `configuration.reference_not_found` — **`D-6`** (`R6-S01` encerrada) |

**[R6] Notas a esta tabela — o que `D-2`, `D-5`, `D-6` e `D-7` mudaram nela.**

| Nota | Efeito |
| --- | --- |
| **Linha 17 é nova** (`D-2`) | `configuration.not_found` fala de **Configuração**, não de regra: usá-la no `PUT /cost-rules/{id}` seria mensagem falsa. O `code` novo é **404**, camada **L2**, só de leitura e escrita **por id** — não de conflito |
| **Linha 13 é de avaliação** (`D-7`) | pertence ao cálculo (`CB1-E07`/F5), onde o conjunto aplicável existe; o cadastro (`CB1-E10`) **não** a produz (ver §5.6.7) |
| **Linha 11 vale nos dois lados** (`D-5`) | na escrita, pela **consulta** que a superfície faz (`D-5`); no cálculo, quando o alvo **deixou** de existir na versão (`:746`/`:770`) |
| **As linhas 10, 12, 14 e 15 são só de escrita** | vocabulário, condição, chave monetária e `precedence` são decididos no payload; o motor não as repete (`§5.6.6`) |
| **Referência de outra empresa na escrita** (`D-6`) | fecha em **`404`** com **`configuration.reference_not_found`** (linha 18, **R6.1**): resposta **idêntica** para referência inexistente **e** para referência de outra empresa — mesmo `code`, mesmo HTTP, mesma `message`, mesma âncora de `errors` —, sem confirmar existência de registro alheio (§11.1). `configuration.item_not_found` cobre o **item**; `configuration.rule_not_found` cobre a **regra** (`{id}`) |

**[R4] Item com mais de uma ficha técnica com versão ativa — o erro é do item, não da versão.** A linha 16 fecha a lacuna que o `GRAF-COM-B1-F3-CF-02` registrou como **bloqueante** (`F3-CF-02-P02`): sem ela, a única saída para o caso seria reutilizar `configuration.item_without_active_version`, cuja mensagem é **falsa** nessa situação ("o item não possui ficha técnica com versão ativa", quando possui duas) e cuja ação corretiva sugerida — criar mais uma ficha — **pioraria** o estado.

A condição **existe** no schema e não é caso de borda:

| # | Fato | Evidência |
| --- | --- | --- |
| 1 | `technical_sheets.catalog_item_id` é **índice**, não unicidade — nada impede **N** fichas para o mesmo item de catálogo | `2026_10_21_100000_create_technical_sheets_table.php:32-45` (`technical_sheets_company_item_index`; a única unicidade é `company_id` + `code`) |
| 2 | Cada **ficha** admite **uma única** versão ativa | `2026_10_21_100100_create_technical_sheet_versions_table.php:59-62` (`technical_sheet_versions_sheet_active_unique` sobre `technical_sheet_id` + `active_guard`) |
| 3 | Logo, "mais de uma versão ativa para o item" só pode vir de **fichas diferentes** do mesmo item — exatamente o caso de um item com duas variantes produtivas ativas | **[INFERÊNCIA]** de 1 + 2 |

| Contagem de fichas com versão ativa para o `catalog_item_id` | Resposta |
| --- | --- |
| **0** | linha 2 — `422 configuration.item_without_active_version` |
| **1** | `201`, com `technical_sheet_version_id` **derivada no servidor** (§5.3, D-B1-09) |
| **2 ou mais** | linha 16 — `422 configuration.item_multiple_active_versions` |

| Regra | Detalhe |
| --- | --- |
| **Não existe seleção automática da versão técnica** | o B1 **não** escolhe "a mais recente", "a principal", "a de maior `version`" nem a primeira encontrada, e o cliente **não** envia `technical_sheet_version_id` (§5.3). Quem resolve a ambiguidade é o usuário, regularizando as versões; decidir por conta própria violaria **P12** (§1.1) e o versionamento explícito (**P3**), e uma escolha errada muda o custo de **todos** os orçamentos daquele item |
| **Campo do erro** | `errors.catalog_item_id` — o sujeito do erro é o **item** (o mesmo campo que ancora a validação da linha 2); o `code` vai em `code` (§11.3), então a tela destaca o seletor do item sem depender do texto da mensagem |
| **Multiplicidade de fichas por item preservada** | a estrutura continua permitindo **N** fichas para um item (fato 1 acima); esta revisão **não** cria restrição, unicidade, migration nem regra de "uma ficha por item". O que a R4 acrescenta é só a **recusa em adivinhar** qual versão vale quando há mais de uma ativa |
| **Onde vale** | na **criação** (`POST /configurations`, §5.3). `PUT` não troca a versão pinada (§5.5, D-B1-09) e `preview` já recebe a versão fixada (§5.4), logo a condição não reabre em edição nem em cálculo |
| **Não reutiliza código herdado** | nenhum código de §11.2 (`version.not_active`, `cost.blocked`, R-16, D-2) é reaproveitado: são erros do **motor** sobre uma versão já escolhida, não erros de L2 sobre a **escolha** da versão |
| **Numeração** | a linha entra como **16**, no fim da tabela, e **não** ao lado da linha 2 para não renumerar as linhas `10-15`, citadas por número em §10 (F3/F4) e cobertas por `T-CF`/`T-RL`; por consequência, a coluna de aceite de **F3** em §10 passa de “itens 1-9” para “itens 1-9 **e 16**” |

### 8.3 Validações de composição (motor, `422`)

| Situação | Código |
| --- | --- |
| quantidade ≤ 0 | `quantity` (validação existente, sem código novo) |
| empresa da configuração ≠ empresa da ficha | `composition.company_mismatch` |
| `base_quantity`/`base_unit`/`commercial_unit_factor` divergentes da versão | `composition.version_mismatch` |
| referência a insumo de outra empresa / inexistente / sem unidade resolvível | `composition.reference_unresolved` (código único — §4.13; a R0 tinha um segundo código, ver I-02) |
| etapa/vínculo sem id ou repetido | `composition.structure_invalid` |
| unidade fora do vocabulário | `composition.unit_unknown` |
| quantidade negativa em vínculo | `composition.quantity_invalid` |

**[RECOMENDAÇÃO]** Cada `422` de composição traz `errors` no formato Laravel (`campo → [mensagens]`) **e** `code`, para que a tela destaque o campo sem depender do texto da mensagem.

### 8.4 Mensagens

| Regra | Detalhe |
| --- | --- |
| Idioma | pt-BR, igual ao resto do produto |
| Não vazar | mensagem de outro tenant nunca cita código/nome do registro alheio (isolamento ⇒ 404 genérico) |
| Bloqueio do motor | mantém a mensagem existente (ex.: `"Material sem custo unitário declarado."`), não é reescrita em L2 |
| `blockers[].path` | caminho da **ficha** (ex.: `stages.1.materials.0.material_id`) para o CTA "Corrigir na ficha" continuar funcionando |
| Semântica de `422` | erro de **entrada**; bloqueio de cálculo é `422 cost.blocked` com `errors.calculation_blockers` (códigos de §11.2 intactos) — a distinção não muda no B1 |

### 8.5 Permissões e autorização

| Ação | Permissão | Categoria (DA-07) |
| --- | --- | --- |
| ver configurações | `commercial.configurations,view` | leitura |
| criar/editar configuração | `commercial.configurations` (`create`/`update`) | **A** |
| `preview` de custo | `commercial.configurations,update` | **A** |
| ver regras de custo | `commercial.cost_rules,view` | leitura |
| criar/editar/inativar regra | `commercial.cost_rules` (`create`/`update`) | **gestor humano: escreve com permissão + auditoria** (`D-0`, §5.6.1); **ferramenta de agente: B** ⇒ `deny` sem aprovação (mecanismo inexistente) |
| ver política de precificação | `commercial.pricing_policies,view` | leitura |
| criar/editar/versionar política de precificação | `commercial.pricing_policies` (`create`/`update`) | **B** (muda preço de **todos** os orçamentos futuros — §4.12) |
| calcular preço de item (diagnóstico) | `commercial.pricing_policies,view` | **A** (leitura pura, sem escrita) |
| ver/editar ficha técnica | `technical.sheets` (existente) | inalterado |

| Regra | Detalhe |
| --- | --- |
| Sem permissão | `403` do `module.permission` (comportamento existente) |
| `permissions()` | `GET .../permissions` devolve as capacidades do usuário, como nos outros grupos |
| Regra de custo × ficha | quem só tem `commercial.cost_rules` **não** ganha escrita em ficha, e vice-versa |
| Sem escalada | nenhum endpoint do B1 altera permissões, papéis ou `GroupModulePermission` |

### 8.6 Isolamento multiempresa (prova exigida)

| Regra | Detalhe |
| --- | --- |
| Toda consulta | `forCompany($companyId)` (convenção §2.7 do `GRAF-COM-B0`) |
| `company_id` do cliente | **ignorado**; vem do `company.context` |
| Insumo de outra empresa | `422 composition.reference_unresolved` — **mesma** resposta de insumo inexistente (§4.13); nada na resposta distingue os dois casos |
| Configuração/regra de outra empresa | `404` — `configuration.not_found` / `configuration.rule_not_found` (`D-2`); a resposta é **idêntica** à do registro inexistente |
| Referência da regra de outra empresa | `404` — `configuration.reference_not_found` (**R6.1**, `D-6`): `technical_sheet_version_id`, `value_material_id` e `value_resource_id` estrangeiros respondem o **mesmo** corpo de uma referência inexistente, sem expor identificador nem existência |
| Prova | `VerifiesCompanyIsolation` (`tests/Support/VerifiesCompanyIsolation.php`, B0.3) aplicado a `/commercial/configurations` e `/commercial/cost-rules` — §13.6 |


---

## 9. Estruturas de dados (só L2) e migrations

### 9.1 Cinco migrations novas, todas em `migrations-core`

**[FATO]** O caminho operacional é `backend/database/migrations-core` (`php artisan make:migration` já grava lá); `backend/database/migrations` está congelado (`CoreMigrationPaths`). **Nenhuma** migration toca tabela existente de ficha, material, recurso ou catálogo — todas são `Schema::create`.

| # | Migration | Tabela | Observação |
| --- | --- | --- | --- |
| M1 | `create_quote_item_configurations_table` | `quote_item_configurations` | cabeçalho + medidas + versão pinada |
| M2 | `create_quote_item_configuration_choices_table` | `quote_item_configuration_choices` | um valor por atributo |
| M3 | `create_item_cost_effect_rules_table` | `item_cost_effect_rules` | condição → efeito |
| M4 | `create_item_cost_effect_rule_options_table` | `item_cost_effect_rule_options` | apoio de `attribute_option_in` |
| M5 | `create_quote_item_cost_snapshots_table` | `quote_item_cost_snapshots` | append-only (§6.2) |

### 9.2 `quote_item_configurations`

```
id, company_id → companies, catalog_item_id → catalog_items,
technical_sheet_version_id → technical_sheet_versions,
status (varchar 20, default 'draft')          -- draft | ready | archived
width_m decimal(10,4) null, height_m decimal(10,4) null,
linked_to_quote_item boolean default false,
created_by → users, updated_by → users, archived_at nullable, timestamps
unique (company_id, id)                        -- apoio a FKs compostas não usado; só index
index (company_id, catalog_item_id), index (company_id, status)
```

| Regra | Detalhe |
| --- | --- |
| Sem dinheiro | nenhuma coluna de custo/preço (§4.9 proibição 1) |
| Versão obrigatória | `technical_sheet_version_id` sempre preenchido (pinada na criação) |
| Medidas opcionais no schema | obrigatoriedade é regra de domínio (§8.2 item 7), porque depende das regras do item |
| `status` | nunca aceito do cliente na criação |

### 9.3 `quote_item_configuration_choices`

```
id, company_id, quote_item_configuration_id → quote_item_configurations (cascade),
catalog_item_attribute_id → catalog_item_attributes,
catalog_attribute_option_id → catalog_attribute_options null,
value_text varchar(255) null, value_number decimal(15,4) null, value_boolean bool null,
timestamps
unique (quote_item_configuration_id, catalog_item_attribute_id)
index (company_id, catalog_item_attribute_id)
```

**[RECOMENDAÇÃO]** exatamente uma das quatro colunas de valor preenchida, conforme `value_type` — invariante garantido pelo serviço e coberto por teste (não há `CHECK` no padrão do projeto).

### 9.4 `item_cost_effect_rules`

```
id, company_id, catalog_item_id → catalog_items,
technical_sheet_version_id → technical_sheet_versions,
code varchar(40), name varchar(120), is_active boolean default true,
precedence unsignedSmallInteger,
condition_type varchar(40),
catalog_item_attribute_id nullable, compare_option_id nullable,
compare_number_min decimal(15,4) null, compare_number_max decimal(15,4) null,
compare_boolean bool null, measure_field varchar(20) null,
effect_type varchar(40),
target_stage_id → technical_sheet_stages null, target_material_link_id → technical_sheet_stage_materials null,
stage_key varchar(40) null,
value_material_id nullable, value_resource_id nullable,
consumption_source varchar(10) null, value_quantity decimal(12,4) null,
value_unit varchar(20) null, factor_material_unit decimal(16,6) null, factor_base_unit decimal(16,6) null,
value_minutes decimal(10,4) null, quantity decimal(10,4) null, is_primary bool null,
effect_payload json null, notes varchar(255) null,
created_by, updated_by, timestamps
unique (company_id, catalog_item_id, technical_sheet_version_id, code)
unique (company_id, catalog_item_id, technical_sheet_version_id, precedence)
index (company_id, catalog_item_id, technical_sheet_version_id, is_active)
```

| Regra | Detalhe |
| --- | --- |
| Sem coluna monetária | não existe `value_cost`, `value_price`, `margin` (§4.9) |
| `effect_payload` só para `add_stage` | `422 configuration.rule_effect_unsupported` se usado com outro efeito |
| Alvo duplo não permitido | `target_stage_id` **ou** `stage_key`, nunca os dois |
| `is_active` | desligar não apaga (auditoria) |

### 9.5 `quote_item_cost_snapshots`

Ver §6.2 (colunas completas). Append-only: sem `updated_at` significativo (não há `PUT`), com `supersedes_id`.

### 9.6 Seeder e navegação

**[R3 — mecanismo R-1]** Os dois escopos **não** são criados pelo `CoreModuleSeeder`; nascem das migrations **M-A**/**M-B** (§5.2, `D-B1-07`), que rodam no deploy e são idempotentes.

| Item | Ação |
| --- | --- |
| Migrations de provisionamento | **M-A** (`…_120000_provision_commercial_cost_scopes_navigation.php`) — escopos `commercial.configurations` e `commercial.cost_rules`, `level 3` sob `commercial`, `route = NULL`; **M-B** (`…_120100_provision_commercial_cost_rules_permissions.php`) — camada 2 do template `admin` + camada 3 (G-4R para o gestor). **Entregues em F3-SC** |
| `CoreModuleSeeder` | **não** é alterado: seeder é provisioning de desenvolvimento e reativaria `is_active` (regra **R6**); em F3 o seeder ficou intocado (relatório F3 §3.4) e o catálogo de slugs de teste foi ajustado para 24 |
| Menu lateral | **[RECOMENDAÇÃO]** **nenhum** item novo: a configuração é aberta a partir do item de catálogo (evita migrar `modules.order` e evita decisão de IA/menu como a DP-01 do `GRAF-UX-03`) — por isso `route = NULL` |
| Migration de navegação | **M-A** é a única migration de navegação e nasce **sem rota**: ajustar `modules.order`/menu só em F3-CF, se houver decisão de produto |
| `php artisan gpros:provision-core` | idempotente, roda o seeder de dev; **não** cria os escopos de custo (papel da migration) |


---

## 10. Sequência de implementação (fases do B1)

**[RECOMENDAÇÃO]** **sete fases (F1–F7)** — a R1 dizia “seis fases” por erro de contagem (C3) —, cada uma com entrega verificável e **sem** big bang. A ordem existe por um motivo técnico: F1 é a única que toca L3 e precisa ficar verde **antes** de existir qualquer código comercial, senão um defeito de extração e um defeito de L2 chegam juntos e não se distinguem. As **condições para iniciar** cada fase estão em **§10.3** (gate único) e repetidas, como dependência, em §19.

| Fase | Entrega | Toca L3? | Migration | Critério de aceite |
| --- | --- | --- | --- | --- |
| **F1** | Extração do núcleo: `TechnicalSheetCostComposition` + 3 DTOs de etapa, `…Projector`, `CostInsumoResolver`, `CostInsumoMap`, `calculateFromComposition()`, `evaluateComposition()` | **sim** (só aditivo) | nenhuma | §3.8 verde + 19 testes de `TechnicalSheetCostCalculationTest` intactos |
| **F2** | Migrations M1-M5, models, presenters, factories | não | **5** | `php artisan migrate` + suíte existente verde |
| **F3** | Configuração: service, `Store/UpdateQuoteItemConfigurationRequest`, controller, rotas, `/options`, `/permissions` | não | — | §8.2 itens 1-9 **e 16** (R4) cobertos por feature test |
| **F4** | Regras de custo: `CostRuleValidator`, controller, rotas, `copy` + **núcleo de hash** (`composition_hash`/`cost_hash`, §6.3.1) | não | — | §8.2 itens 10-15 + conflito §4.6 + `T-HS-01…03` |
| **F5** | `preview` (wiring motor) + `QuoteItemCostSnapshotService` + **persistência dos hashes (§6.3.1)** + `drift` | não | — | §5.4, §6.3, §6.4 |
| **F6** | Precificação (mecanismo): `PricingService` + `PricingPolicy` (model/migration **após** D-B1-12) + `PriceResult` + **hashes de preço** (`policy_hash`/`price_hash`) + erros `pricing.*` + permissão `commercial.pricing_policies` | não | **1** (bloqueada por D-B1-12) | T-PZ-01…09 (§13.9) verdes **com política de fixture**; sem política real ⇒ `422 pricing.policy_missing` |
| **F7** | Homologação: feature tests completos, isolamento (§13.6), roteiro de navegador, relatório | não | — | matriz §13 toda verde + evidências |

### 10.1 Arquivos previstos

| Fase | Criados | Alterados |
| --- | --- | --- |
| F1 | `TechnicalSheets/Support/Cost/TechnicalSheetCostComposition.php`, `CompositionStage.php`, `CompositionMaterialLink.php`, `CompositionResourceLink.php`, `TechnicalSheetCostCompositionProjector.php`, `TechnicalSheetCostInsumoResolver.php`, `CostInsumoMap.php` | `TechnicalSheetCostService.php`, `TechnicalSheetReadinessService.php` |
| F2 | 5 migrations, `Models/QuoteItemConfiguration.php`, `QuoteItemConfigurationChoice.php`, `ItemCostEffectRule.php`, `QuoteItemCostSnapshot.php` + presenters/factories | — (**sem** `CoreModuleSeeder`: escopos por migration, §9.6) |
| F3 | `Services/ItemConfigurationService.php`, `Requests/StoreQuoteItemConfigurationRequest.php`, `Requests/UpdateQuoteItemConfigurationRequest.php`, `Controllers/ItemConfigurationController.php`, `Routes/api.php` (grupo novo) | — |
| F4 | `Services/CostRuleValidator.php`, `Support/Cost/CompositionHasher.php` (canonicalização §6.3: `composition_hash` + `cost_hash`), `Controllers/ItemCostRuleController.php`, `Requests/*RuleRequest.php` | `Routes/api.php` |
| F5 | `Services/QuoteItemCostSnapshotService.php` (grava os dois hashes, §6.3.1), `Services/CompositionAssembler.php` (pipeline §4.11) | `Controllers/ItemConfigurationController.php` |
| F6 | `Services/PricingService.php`, `Support/Pricing/PriceResult.php`, `Models/PricingPolicy.php`, `Requests/*PricingPolicyRequest.php`, `Controllers/PricingPolicyController.php`, migration `create_pricing_policies_table`, migration de provisionamento do escopo `commercial.pricing_policies` (**mecanismo R-1**, §9.6) | `Routes/api.php` (**sem** `CoreModuleSeeder`) |
| F7 | `tests/Feature/CommercialItemConfigurationTest.php`, `ItemCostRuleTest.php`, `ItemCostPreviewTest.php`, `ItemCostSnapshotTest.php`, `PricingPolicyTest.php`, `tests/Unit/TechnicalSheetCostCompositionProjectorTest.php` | — |

**[FATO]** Todos os arquivos criados ficam em `app/Modules/Commercial/**` (L2), exceto os de F1, que ficam em `app/Modules/TechnicalSheets/**` (L3).

### 10.2 Regra de corte

| Se durante a fase… | Então |
| --- | --- |
| F1 exigir mudar contrato público ou fórmula | **STOP** (é a condição de §3.9) |
| F1 não fechar §3.8 | **STOP**: não iniciar F2 |
| F3 descobrir necessidade de campo de preço | **STOP**: é decisão de `PricingPolicy` (§7.3) |
| F4 precisar de efeito monetário | **STOP**: §4.9 proibição 1 |
| F5 precisar de versão nova da ficha automaticamente | **STOP**: D-B1-09 |
| F6 exigir **qualquer** parâmetro de precificação (alíquota, margem, piso, arredondamento, vigência) | **STOP**: DA-03 — o parâmetro é decisão do Gerente (D-B1-12/§18), nunca default de código |
| F6 exigir política "provisória" para os testes | **STOP**: usa-se política de **fixture**; política provisória em produção é proibida (§4.12) |
| qualquer fase (F1–F7) for iniciada sem **homologação desta revisão** e **autorização específica** do Gerente | **STOP**: §10.3 |

### 10.3 [R2] Gate de implementação (regra única)

**Esta subseção é a fonte única** das condições para iniciar qualquer fase. §0, §14.3, §15.2, §15.5, §15.6, §19 e §21 apenas a referenciam — se algum desses pontos divergir dela, **vale esta tabela** e o ponto divergente é defeito documental.

| Etapa | Dependência para **iniciar** |
| --- | --- |
| **F1–F4** | **Homologação desta arquitetura** (R4) **e autorização específica do Gerente para a fase**. `D-B1-10`, `D-B1-11` e `D-B1-12` **não** impedem F1–F4, desde que não alterem seus contratos |
| **F5** | F4 verde **+ `D-B1-10` aprovada** (o snapshot precisa registrar o conjunto de regras aplicado) + autorização específica |
| **Efeito `add_stage`** (dentro de F4) | **`D-B1-11` aprovada**. Sem ela o efeito permanece **desabilitado por configuração** (§3.5.1/§4.8) e F4 segue com os demais efeitos |
| **[R6] `CB1-E10`** (dentro de F4) | **`R6-S01` respondida — cumprida na R6.1** (`P-B1-15` **encerrada**): o `404` de referência tem código próprio, `configuration.reference_not_found` (§8.2 linha 18 / §11.1 / §17.5), e a escrita com referência **inexistente ou de outra empresa** responde de forma **indistinguível**. Condição remanescente: a **autorização específica** da F4 (§10.3, regra 1) — nenhum outro pré-requisito de contrato pendente |
| **F6** | **`D-B1-12` aprovada + política comercial aplicável aprovada** + autorização específica. Sem política, `PricingService` responde `422 pricing.policy_missing` (§7.3) e **nenhum** parâmetro é presumido (DA-03) |
| **F7** | **Fases anteriores concluídas**, **evidências** produzidas (§13) **e homologação** do Gerente + autorização específica |

**[FATO] Regras que valem para todas as fases:**

1. **Nenhuma** fase começa sem **autorização específica** do Gerente — a homologação da arquitetura autoriza a *sequência*, não a execução de cada fase.
2. **Nenhuma** fase começa sem a fase anterior **verde** por seu gate de saída (§19): F1 é a prova que autoriza as demais.
3. `D-B1-10`, `D-B1-11` e `D-B1-12` **não bloqueiam** F1–F4; bloqueiam, respectivamente, **F5**, o **efeito `add_stage`** e **F6**. Aqui não há bloqueio integral da implementação: o que existe é dependência por contrato.
4. Se uma das decisões pendentes for aprovada de forma que **mude contrato** de uma fase já iniciada, vale §15.4 (STOP 1) — não se adapta a fase em curso por conta própria.


---

## 11. Catálogo de códigos de erro

### 11.1 Códigos novos (L2)

**[RECOMENDAÇÃO]** constantes em `App\Modules\Commercial\Support\ItemCostCodes` (uma classe, sem strings soltas), no padrão de `TechnicalSheetCostService::CODE_*`:

| Código | HTTP | Camada | Mensagem (pt-BR) |
| --- | --- | --- | --- |
| `configuration.item_not_found` | 404 | L2 | Item de catálogo não encontrado. |
| `configuration.item_without_active_version` | 422 | L2 | O item não possui ficha técnica com versão ativa. |
| `configuration.item_multiple_active_versions` | 422 | L2 | O item possui mais de uma ficha técnica com versão ativa. Inative as versões excedentes antes de configurá-lo. |
| `configuration.required_choice_missing` | 422 | L2 | Escolha obrigatória não informada: {atributo}. |
| `configuration.choice_type_mismatch` | 422 | L2 | Valor incompatível com o tipo do atributo {atributo}. |
| `configuration.choice_foreign_option` | 422 | L2 | A opção não pertence ao atributo {atributo}. |
| `configuration.choice_foreign_attribute` | 422 | L2 | O atributo não pertence ao item. |
| `configuration.measure_missing` | 422 | L2 | Informe largura e altura: a regra {regra} consome por área. |
| `configuration.not_found` | 404 | L2 | Configuração não encontrada. |
| `configuration.rule_not_found` | 404 | L2 | **[R6 / `D-2`]** Regra de custo não encontrada. |
| `configuration.reference_not_found` | 404 | L2 (escrita de regra) | **[R6.1 / `D-6`]** Referência não encontrada. |
| `configuration.locked` | 409 | L2 | Configuração já usada por um orçamento e não pode ser alterada. |
| `configuration.rule_effect_unsupported` | 422 | L2 | Efeito de custo não suportado: {effect_type}. |
| `configuration.rule_target_foreign` | 422 | L2 (escrita e avaliação) | O alvo da regra não pertence à versão da ficha. |
| `configuration.rule_condition_invalid` | 422 | L2 | Condição da regra inválida. |
| `configuration.rule_conflict` | 409 | L2 (**avaliação**) | Duas regras alteram o mesmo alvo com valores diferentes. |
| `configuration.rule_money_forbidden` | 422 | L2 | Regra de custo não pode declarar valor monetário. |
| `configuration.rule_precedence_duplicated` | 422 | L2 | Já existe regra com a precedência {n}. |
| `composition.company_mismatch` | 422 | L3 | A configuração e a ficha pertencem a empresas diferentes. |
| `composition.version_mismatch` | 422 | L3 | A composição não corresponde à versão informada. |
| `composition.reference_unresolved` | 422 | L3 | Insumo ou referência de composição não resolvida. |
| `composition.structure_invalid` | 422 | L3 | Estrutura da composição inválida. |
| `composition.unit_unknown` | 422 | L3 | Unidade desconhecida: {unidade}. |
| `composition.quantity_invalid` | 422 | L3 | Quantidade inválida na composição. |
| `pricing.policy_missing` | 422 | L2 (F6) | Política de precificação não configurada. |
| `pricing.policy_incomplete` | 422 | L2 (F6) | Política de precificação incompleta: informe {campos}. |
| `pricing.policy_version_invalid` | 422 | L2 (F6) | Versão de política inexistente ou inativa. |

**[R6.1 / `D-6`] `configuration.reference_not_found` — aplicação, segurança e fronteira de sujeito.** O código foi acrescentado na R6.1 para encerrar `R6-S01` (§17.5). Contrato fechado:

| Item | Definição |
| --- | --- |
| **Aplicação** | **referência** do payload de `CB1-E10` — `technical_sheet_version_id`, `value_material_id`, `value_resource_id` — **inexistente** ou **inacessível por isolamento multiempresa** (§8.6). **[R6.2]** A resolubilidade **na versão informada** vale **só** para `technical_sheet_version_id` (é escopo, §5.6.2): do **insumo de valor** (`value_material_id`/`value_resource_id`) **não** se exige que a composição daquela versão já o use — matriz de §5.6.6 —, porque `replace_material`/`add_resource` recebem insumo **novo** e `remove_resource` aceita insumo **ausente** da etapa |
| **HTTP / camada** | `404`, camada **L2** (superfície de escrita, `POST`/`PUT` de regra); **nunca** `422` — `422` confirmaria a existência do id alheio (enumeração entre tenants) |
| **Mensagem** | **“Referência não encontrada.”** — string fixa, sem interpolar id, campo, empresa ou causa |
| **Segurança multiempresa** | a resposta é **idêntica** para referência inexistente **e** para referência de outra empresa: mesmo `code`, mesmo HTTP, mesma `message` e a mesma âncora em `errors` (o campo do payload que falhou, igual nos dois cenários). A resposta **não** expõe identificador, existência, contagem ou qualquer atributo de registro estrangeiro (§8.6) |
| **Fronteira de sujeito** | vale **só** para **referência**; `configuration.rule_not_found` (`D-2`) continua sendo **exclusivamente** a própria regra de custo (leitura/escrita por `{id}`), e `configuration.item_not_found` continua sendo o **item** do escopo. Os três não se substituem |
| **Alvo estrutural** | **não** usa este código: `target_stage_id`/`target_material_link_id` fora da versão pinada continuam `422 configuration.rule_target_foreign` (`D-5`, linha 11 de §8.2) |
| **Estado da implementação** | **[R6.1]** era **contrato** apenas: a constante entraria em `ItemCostCodes` na **F4** (§5.6.9). **[R6.2] Medido no código (10-nov-2026):** `ItemCostCodes::REFERENCE_NOT_FOUND = 'configuration.reference_not_found'` **já existe** (`Commercial/Support/ItemCostCodes.php:105`; **18** constantes de `code` — exatamente as **18** entradas que esta seção cataloga, já realizadas no código) e é **emitido** por `ItemCostRuleService::assertValueReferences` (`:446` e `:462`). A **R6.2 não gravou nenhuma linha de código**: ela ajusta o **contrato** ao que a F4-HTTP-02 já implementa |

### 11.2 Códigos herdados (não renomeados)

| Código | Origem | Onde continua | HTTP |
| --- | --- | --- | --- |
| `version.not_active` | `TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE` (:37) | `blockers[]` do serviço | `409` (:220-230) |
| `material.zero_cost` | `CODE_MATERIAL_ZERO_COST` (:40) | `blockers[]` do serviço | `422 cost.blocked` |
| `stage.resource_zero_cost` | `CODE_RESOURCE_ZERO_COST` (:43) | `blockers[]` do serviço | `422 cost.blocked` |
| 15 códigos de R-16 | `TechnicalSheetReadinessService` (§3.5) | `blockers[]` do serviço | `422 cost.blocked` |
| `cost.blocked` | `TechnicalSheetController::versionCost` (:238) | envelope de erro | `422` |

| Regra | Detalhe |
| --- | --- |
| Proibido renomear | qualquer código de §11.2 mantém string exata |
| Proibido mudar a conversão | o B1 reusa `409` para `version.not_active` e `422 cost.blocked` para os demais bloqueios; nenhum código de bloqueio vira código de validação de L2 |
| Novos códigos de bloqueio | só se o motor ganhar regra nova — fora do B1 |

### 11.3 Formato da resposta de erro

**[RECOMENDAÇÃO]** igual ao padrão do produto:

```json
{
  "message": "Duas regras alteram o mesmo alvo com valores diferentes.",
  "code": "configuration.rule_conflict",
  "errors": {"rules": ["Duas regras alteram o mesmo alvo com valores diferentes."]}
}
```

`code` é aditivo (não substitui `message`/`errors`), para não quebrar o tratamento atual do frontend.

**[R6 / `D-7`] O exemplo acima é de **avaliação**, e é o único `409` do domínio de regra.** Ele sai do `preview`/cálculo (`ItemCostEffectApplier::assertNoConflict`), com `errors.rules`. O cadastro (`CB1-E10`) responde `422` (forma) ou `404` (`item_not_found`, `rule_not_found`, `reference_not_found`) — **nunca** `409`: ver §5.6.3 (`C-3`) e §5.6.7. Para o `404` de regra o corpo é o mesmo formato, com `code = configuration.rule_not_found` e `message = "Regra de custo não encontrada."` (`D-2`).

**[R6.1 / `D-6`] O `404` de referência também é deste formato, e é indistinguível por construção.** `code = configuration.reference_not_found`, `message = "Referência não encontrada."` e `errors` ancorado **no campo do payload que falhou** — a mesma âncora para referência inexistente e para referência de outra empresa, o que impede inferir existência alheia pela forma do erro. Nenhum id, nem o recebido nem o esperado, aparece na resposta; a âncora é o **nome do campo**, não o valor.

---

### 11.4 [R1] Correspondência com os códigos **sugeridos** no `GRAF-COM-B1-DIAG-01`

O diagnóstico (§6.6) sugeriu nomes de código; esta especificação é o contrato **vinculante**. A correspondência abaixo evita que a implementação invente um terceiro nome:

| Situação (`DIAG-01` §6.6) | Código sugerido no diagnóstico | Código **adotado** aqui |
| --- | --- | --- |
| configuração obrigatória incompleta | `item.configuration_incomplete` | `configuration.required_choice_missing` / `configuration.measure_missing` (separados por natureza) |
| escolha fora do vocabulário | `item.configuration_invalid_choice` | `configuration.choice_type_mismatch` / `configuration.choice_foreign_option` / `configuration.choice_foreign_attribute` |
| composição derivada inapta | `cost.blocked` + `calculation_blockers` | **igual** (herdado, §11.2) |
| insumo com custo zero | `material.zero_cost` / `stage.resource_zero_cost` | **igual** (herdado, §11.2) |
| versão não ativa | `version.not_active` (409) | **igual** (herdado, §11.2) |
| registro de outra empresa | 404 | 404 na L2; `composition.reference_unresolved` (422, corpo uniforme) no motor — §4.13.1 |
| quantidade inválida | `quantity` (422) | **igual** (request existente) |

**[INFERÊNCIA]** A única divergência de nome é intencional e está justificada: os dois códigos "genéricos" do diagnóstico escondiam naturezas diferentes de erro (falta de escolha × falta de medida; tipo × opção × atributo) e um deles (`item.configuration_invalid_choice`) misturava erro de entrada com erro de vínculo. Separar melhora a mensagem ao vendedor sem ampliar o número de conceitos.

## 12. Compatibilidade — o que não pode quebrar

### 12.1 Contratos preservados (verificação obrigatória)

| Contrato | Origem | Risco no B1 | Defesa |
| --- | --- | --- | --- |
| `GET /api/v1/technical-sheets/{id}/versions/{versionId}/cost` | `GRAF-BASE-04.C1` | alteração de envelope | §3.9 + `TechnicalSheetCostCalculationTest` |
| 15 códigos de aptidão | `GRAF-BASE-04.B` R-16 | relaxamento acidental | §3.5 (extração, não reescrita) |
| D-2 (`material.zero_cost`, `stage.resource_zero_cost`) | `GRAF-BASE-04.C1` | remoção ao refatorar | §3.6 |
| D-5 (`version.not_active`) | `GRAF-BASE-04.B` | mudança de portão | §3.4 portão 4 |
| DA-05 (variável descritiva) | `GRAF-BASE-04.B` | geometria em variável | §4.10 |
| DA-07/R-05 (dimensão) | `GRAF-BASE-04.B` | conversão inventada | §4.3/§4.7 |
| D-3 (`ceil(Q/BQ)`) | `GRAF-BASE-04.C1` | recálculo em L2 | §2.1 (L2 não recalcula) |
| R-13 F1/F2/F3 (modalidade de preparação) | `GRAF-BASE-04.R13` | efeito de preparação | §4.4 (#5 só tempo; dinheiro proibido) |
| Módulos Comercial existentes | `GRAF-COM-02` | colisão de rotas/permissões | §5.1 prefixo novo, §5.2 slugs novos |
| Isolamento multiempresa | `GRAF-COM-B0` | vazamento | §8.6 + §13.6 |

### 12.2 Compatibilidade do envelope (contrato congelado)

| Situação | Antes do B1 | Depois do B1 |
| --- | --- | --- |
| Ficha com ficha ativa e custos | `200` + `data` (envelope com `result`) | idêntico |
| Ficha com pendência (R-16/D-2) | `422 cost.blocked` + `errors.calculation_blockers` | idêntico |
| Versão não ativa | `409 version.not_active` + `errors.status` | idêntico |
| Item inexistente | `404` | idêntico |
| Quantidade inválida | `422` (`quantity`) | idêntico |
| Caminho comercial | não existia | mesma conversão HTTP + bloco `composition` no `200` |

**[INFERÊNCIA]** O bloco `composition` é **aditivo e exclusivo do caminho comercial**: a resposta do endpoint de ficha não ganha campo novo, então nenhum consumidor existente (tela da ficha, testes, `technicalSheetService.ts`) percebe o B1.

### 12.3 Versionamento de ficha durante o B1

| Cenário | Comportamento |
| --- | --- |
| Nova versão publicada após criar configuração | configuração continua na versão antiga; `preview` devolve `409 version.not_active` (§3.7) |
| Regras da versão antiga | continuam válidas para a versão antiga; `copy` é explícito (§5.6) |
| Ficha sem versão ativa | `422 configuration.item_without_active_version` na criação |


---

## 13. Matriz de testes

### 13.1 F1 — equivalência (o teste que autoriza o resto)

| ID | Teste | Arquivo | Asserção central |
| --- | --- | --- | --- |
| T-EQ-01 | `calculate()` ≡ `calculateFromComposition()` para **todas** as versões das fixtures | `tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php` | array idêntico, `calculated_at` normalizado |
| T-EQ-02 | mesma equivalência com `blockers` de R-16 (versão com pendência) | idem | bloqueios na mesma ordem |
| T-EQ-03 | mesma equivalência com bloqueios de D-2 (material/recurso custo zero) | idem | `code` e `path` idênticos |
| T-EQ-04 | versão não ativa ⇒ `version.not_active` nos dois caminhos | idem | `status` igual |
| T-EQ-05 | `q` em `["0.0001","1","1000","1000.5"]` | idem | aritmética idêntica (BCMath) |

**[RECOMENDAÇÃO]** T-EQ-01 deve rodar contra **todas** as versões retornadas por `TechnicalSheetVersion::query()` da empresa de teste, e não contra fixtures escolhidas a dedo — assim uma versão nova no banco de dev nunca passa despercebida.

### 13.2 F1 — projeção e resolução de insumos

| ID | Teste | Asserção |
| --- | --- | --- |
| T-PR-01 | `project($version)` preserva ids, sequências, tempos, quantidades, unidades e fatores | igualdade campo a campo |
| T-PR-02 | modo de preparação (`stage`/`resource`/`stage_plus_resource`) projetado corretamente | 3 casos |
| T-PR-03 | `CostInsumoResolver` busca **só** da empresa | insumo de outra empresa ⇒ ausente |
| T-PR-04 | segunda resolução não gera consulta nova (mapa em memória) | contador de queries |
| T-PR-05 | projeção não dispara lazy load (relações já carregadas) | `preventLazyLoading` no teste |

### 13.3 F3 — configuração

| ID | Teste | Asserção |
| --- | --- | --- |
| T-CF-01 | criar configuração fixa a versão ativa | `technical_sheet_version_id` correto |
| T-CF-02 | item sem versão ativa ⇒ `422` | código exato |
| T-CF-03 | atributo obrigatório ausente ⇒ `422` | código + atributo na mensagem |
| T-CF-04 | valor incompatível com `value_type` ⇒ `422` | 4 tipos |
| T-CF-05 | `PUT` em configuração vinculada ⇒ `409` | `configuration.locked` |
| T-CF-06 | `PUT` não troca versão | campo imutável |
| T-CF-07 | `/options` lista só itens com versão ativa | contagem |
| T-CF-08 | `company_id` do payload é ignorado | cria na empresa do token |

**[R5 / `D03`] `T-CF-09` está no gate da **F4**, não da F3.** A obrigação (`422 configuration.measure_missing`) só é **observável** quando existe uma **regra de área** aplicável — e regras nascem em F4 (§13.4). Em F3 nenhuma regra existe, logo a linha não tinha como ficar vermelha por motivo próprio: manter `T-CF-09` no gate da F3 criava um **gate impossível**. A obrigação **não** é eliminada nem o identificador renumerado: a linha migra para §13.4, continua contando **uma** linha da matriz (total de §13.10 permanece **61** na R5 — **67** na R6, pelas seis linhas novas) e a cobertura de geometria passou a ser exigida no gate da F4 (§19). `T-CF-01`…`T-CF-08` continuam sendo o gate da F3.

### 13.4 F4 — regras e hashes (`composition_hash`/`cost_hash`, §6.3.1)

| ID | Teste | Asserção |
| --- | --- | --- |
| T-RL-01 | `effect_type` desconhecido ⇒ `422` | `rule_effect_unsupported` |
| T-RL-02 | alvo de outra versão ⇒ `422` | `rule_target_foreign` |
| T-RL-03 | alvo de outra empresa ⇒ `422`/`404` | isolamento |
| T-RL-04 | duas regras, mesmo alvo, **valores iguais** ⇒ aplica uma vez | sem erro |
| T-RL-05 | duas regras, mesmo alvo, **valores diferentes** ⇒ `409` | `rule_conflict` |
| T-RL-06 | `precedence` duplicada ⇒ `422` | `rule_precedence_duplicated` |
| T-RL-07 | payload com campo monetário ⇒ `422` | `rule_money_forbidden` |
| T-RL-08 | regra inativa não altera a composição | resultado igual ao sem-regra |
| T-HS-01 | mesma composição + custos diferentes ⇒ `composition_hash` igual, `cost_hash` diferente | §6.3 |
| T-HS-02 | hashes estáveis entre duas execuções | determinismo |
| T-HS-03 | hash não inclui `calculated_at` | mudança de relógio não muda hash |
| T-CF-09 | geometria exigida sem medida ⇒ `422` | `configuration.measure_missing` — **movido da F3 na R5 (`D03`)** |
| T-RL-09 | **[R6]** `POST` sem `company_id` no corpo, com regra de `precedence` já existente ⇒ `422` | `rule_precedence_duplicated` — prova que a superfície **injeta** `company_id` do contexto antes de `validate()` (§5.6.2) |
| T-RL-10 | **[R6]** `POST`/`PUT` com `is_active`, `company_id` ou chave desconhecida ⇒ `422` **sem** `code` | whitelist fechada (`D-9`/`D-8`); `errors.<chave>` presente |
| T-RL-11 | **[R6]** `POST` de `attribute_option_in` com `option_ids` ⇒ `201` e pivot gravado; falha forçada no pivot ⇒ **regra não existe** | `D-4` + transação (rollback total) |
| T-RL-12 | **[R6]** `PUT` que altera `code` ou o escopo ⇒ `422`; `PUT` que **omite** campo opcional ⇒ campo gravado `null` | `D-3` (imutabilidade + substituição integral) |
| T-RL-13 | **[R6]** `PUT` de regra de outra empresa/inexistente ⇒ `404` `configuration.rule_not_found` | `D-2` (§8.2 linha 17) |
| T-RL-14 | **[R6 / R6.1]** referências do payload **inexistentes** e **de outra empresa** — `technical_sheet_version_id`, `value_material_id`, `value_resource_id` — no `POST` e no `PUT` ⇒ `404` `configuration.reference_not_found`, com resposta **indistinguível** entre os dois cenários; alvo (`target_stage_id`/`target_material_link_id`) inexistente na versão ⇒ `422` **na escrita** | `D-6` + `D-5` (§8.2 linhas 18 e 11): mesmo `code`, mesmo HTTP, mesma `message` e mesma âncora de `errors` para referência inexistente **e** estrangeira (nenhum id na resposta); o alvo fora da versão continua `422 rule_target_foreign` |

**[R5 / `D03`] `T-CF-09` é obrigação da F4.** A linha veio de §13.3 porque é aqui que a condição se torna **produzível**: sem regra de área aplicável (`effect_type` de geometria) o `422 configuration.measure_missing` não tem gatilho, e a regra só existe a partir da F4. A linha **não** foi apagada, renumerada nem duplicada: é a **mesma** asserção, agora no gate em que pode ser executada (§19, F4), e a contagem total da matriz (§13.10) permanece **61** — **[R6]** passou a **67** pelas seis linhas `T-RL-09`…`T-RL-14`, sem tocar esta linha. A cobertura de área na **execução do cálculo** continua em `T-PV-06` (F5), que verifica o uso de `area_m2` no valor, não a sua ausência.

| T-RL-15 | **[R6.2]** cada `effect_type` aceita **insumo de valor fora da composição**: `replace_material` com `value_material_id` **não usado** pela versão ⇒ `201`/`200` e o motor troca o `material_id` do vínculo; `add_resource` com `value_resource_id` **ausente** da etapa ⇒ `201`/`200` e o recurso é **anexado** à etapa; `remove_resource` com `value_resource_id` **ausente** da etapa ⇒ `200` com `changed = false` (**não** `404`) | matriz `R6.2` de §5.6.6: o insumo de valor exige **só** pertença à **empresa** (`D-6`); pertença à **composição** é exigida **apenas** do alvo estrutural (`D-5`) |

**[R6.1] `T-RL-14` foi reescrito, não acrescentado — a matriz continua com 18 linhas na F4.** A linha já existia (R6) para travar a pertença de **alvo** na escrita (`D-5`). A R6.1 a **ampliou** para cobrir também as **referências** (`D-6`), que na R6 estavam sem código: o teste agora exige que a referência **inexistente** e a referência de **outra empresa** produzam resposta **indistinguível** (`404 configuration.reference_not_found`, mesma `message`, mesma âncora de `errors`, nenhum id ecoado) e, no mesmo caso, que o **alvo** fora da versão continue fechando em `422 rule_target_foreign`. São duas famílias de `code` na mesma linha de matriz, uma asserção cada — nenhuma linha nova, nenhuma renumeração e nenhuma mudança no total de §13.10 (**67** linhas / **62** testes novos).

**[R6.2] `T-RL-15` é a única linha nova desta errata, e ela também é da F4.** A matriz de §13.4 passa de 18 para **19** linhas na F4 e o total de **67** para **68** (63 testes novos + 5 regressões reexecutadas). A linha trava a **correção contratual** da R6.2: se a superfície for “consertada” para exigir o vínculo prévio — a forma de §5.6.6 na R6.1 —, os três casos do `T-RL-15` **falham**; é o controle negativo permanente da decisão, e não uma observação de prosa. Nenhuma linha anterior foi reescrita, renumerada ou dividida: `T-RL-14` continua cobrindo a **família** `404` de referência (inexistente × estrangeira, indistinguíveis) e o `T-RL-15` cobre a **liberdade** que a R6.2 restaura nos três efeitos que dependem dela.


### 13.5 F5 — preview e snapshot

| ID | Teste | Asserção |
| --- | --- | --- |
| T-PV-01 | `preview` devolve envelope do motor + bloco `composition` | campos presentes |
| T-PV-02 | `preview` não escreve nada | snapshot de tabelas antes/depois |
| T-PV-03 | substituição de material altera o custo do material e nada mais | totais por etapa |
| T-PV-04 | `add_stage` acrescenta etapa ao total e mantém as demais | soma |
| T-PV-05 | `remove_stage` remove a etapa do total | soma |
| T-PV-06 | configuração com regra de área usa `area_m2` na quantidade | valor exato (4 casas) |
| T-SN-01 | snapshot grava composição + insumos + resultado | campos completos |
| T-SN-02 | snapshot é imutável (sem `PUT`) | rota inexistente + model |
| T-SN-03 | `supersedes_id` encadeia correção | 2 snapshots |
| T-SN-04 | `drift` detecta mudança de custo sem mudança de composição | flags |
| T-SN-05 | snapshot não pede preço | sem campo monetário além de custo |

### 13.6 Isolamento (harness B0.3)

| ID | Teste | Trait |
| --- | --- | --- |
| T-IS-01 | `GET /commercial/configurations/{id}` de outra empresa ⇒ `404` | `assertForeignRecordIsNotAccessible` |
| T-IS-02 | `GET /commercial/configurations` só traz as da empresa | `assertIndexIsScopedToOwnCompany` |
| T-IS-03 | `POST /commercial/configurations` ignora `company_id` do cliente | `assertStoreIgnoresClientCompanyId` |
| T-IS-04 | item de outra empresa ⇒ `404` | `assertClientCompanyIdIsNotAuthoritative` |
| T-IS-05 | regra com alvo de outra empresa ⇒ recusa | `assertForeignRecordIsNotAccessible` |
| T-IS-06 | insumo de outra empresa no preview ⇒ `422` **idêntico** ao de insumo inexistente | `composition.reference_unresolved` (corpo comparado byte a byte com o do caso "inexistente") |

### 13.7 Regressão do que não pode mudar

| ID | Teste | Asserção |
| --- | --- | --- |
| T-RG-01 | `TechnicalSheetCostCalculationTest` (19 testes) | inalterado e verde |
| T-RG-02 | `TechnicalSheetsModuleTest` (13 testes) | inalterado e verde |
| T-RG-03 | `GET .../cost` não ganha campo novo | shape do JSON |
| T-RG-04 | `tsc --noEmit` | exit 0 |
| T-RG-05 | `next build` | exit 0 |

### 13.8 Homologação em navegador

| ID | Cenário | Evidência |
| --- | --- | --- |
| T-HM-01 | abrir item do catálogo → criar configuração → `preview` com dados reais | captura + JSON do roteiro |
| T-HM-02 | regra de área altera consumo (expectativa derivada da API, não escrita à mão) | JSON comparado |
| T-HM-03 | bloqueio real do motor (D-2) exibido no caminho comercial | captura do `blockers` |
| T-HM-04 | zero escrita: contagem de métodos não seguros = só `POST` de login | `unexpectedWrites = 0` |
| T-HM-05 | `consoleErrors = 0` / `unexpectedApiErrors = 0` | log do roteiro |

**[FATO]** O runner oficial é `infrastructure/tests/run-suites.sh suites` (ambiente MySQL 8.0 exclusivo em Docker, rede `internal`, execução serial por lock). **[RECOMENDAÇÃO]** as evidências de T-HM seguem o padrão das fases anteriores (Chrome headless + CDP, 1600 × 1000, login real, saída em `docs/reports/evidence/GRAF-COM-B1/`).

### 13.9 [R1] F6 — precificação (mecanismo)

| ID | Teste | Asserção |
| --- | --- | --- |
| T-PZ-01 | política ausente ⇒ `422 pricing.policy_missing` | **nenhum** valor numérico na resposta; nada de heurística |
| T-PZ-02 | política incompleta ⇒ `422 pricing.policy_incomplete` | lista dos campos faltantes, sem default silencioso |
| T-PZ-03 | determinismo | mesmo `(snapshot_id, policy_version_id, quantity)` ⇒ mesmo `price_hash` em duas execuções |
| T-PZ-04 | nenhum literal de negócio no serviço | teste de arquitetura: `PricingService` não contém constante monetária/percentual (grep do fonte) |
| T-PZ-05 | política versionada e imutável | editar gera **nova** versão; o snapshot de preço continua apontando a antiga |
| T-PZ-06 | arredondamento declarado pela política | 4 modos × 4 casas, aplicado **uma vez** no fim (sem duplo arredondamento) |
| T-PZ-07 | política de outra empresa ⇒ `404` | `assertForeignRecordIsNotAccessible` (harness B0.3) |
| T-PZ-08 | sem realimentação | preço **não** é lido por condição de regra de custo e não altera `cost_hash` |
| T-PZ-09 | categoria B | criar/editar política sem aprovação ⇒ `deny` (DA-07/DA-08), com `payload_fingerprint` na aprovação |

**[INFERÊNCIA]** T-PZ-01 e T-PZ-02 são os testes que provam DA-03 na prática: se algum deles passar a devolver número, a especificação foi violada — nenhum outro teste precisa falhar para o defeito ser detectado.

### 13.10 Contagem de aceite

| Grupo | Testes previstos |
| --- | --- |
| F1 (T-EQ + T-PR) | 10 |
| F3 (T-CF-01…08) — 9 até a R5 | 8 |
| F4 (T-RL + T-HS + T-CF-09 — hashes em F4, §6.3.1) — 12 até a R5, 18 na R6, **19 na R6.2** | 19 |
| F5 (T-PV + T-SN) | 11 |
| F6 (T-PZ) | 9 |
| Isolamento (T-IS) | 6 |
| Regressão (T-RG) | 5 (execução, não código novo) |
| **Total de linhas da matriz** | **68** — sendo **63 testes novos** + **5 regressões reexecutadas**, mais **5 verificações de navegador** (T-HM) |

**[R6] A R6 acrescenta seis linhas, e só na F4:** `T-RL-09`…`T-RL-14` (12 → **18** na F4; total 61 → **67**). Cada uma trava uma decisão que, sem teste, se perde na implementação: injeção de `company_id` no payload (`D-9`/`D-5`), whitelist fechada (`D-9`/`D-8`), pivot transacional (`D-4`), `PUT` integral e imutável (`D-3`), `404` de regra (`D-2`) e pertença de alvo na escrita (`D-5`). Nenhuma linha anterior foi apagada, renumerada ou dividida — a matriz só **cresceu**, e o crescimento é integralmente atribuível à consolidação das dez decisões (§17.4).

**[R6.1] A R6.1 não altera nenhuma contagem.** `T-RL-14` foi **reescrito** para cobrir as duas famílias de `code` (`404 configuration.reference_not_found` para referência, `422 rule_target_foreign` para alvo estrutural) e continua sendo **uma** linha: F4 permanece com **18**, o total permanece **67** (62 testes novos + 5 regressões) e as 5 verificações de navegador (`T-HM`) não mudam. A soma de §13.10 é **idêntica** à da R6 (8 + 18 + 10 + 11 + 9 + 6 + 5 = **67**).

**[R6.2] A R6.2 acrescenta exatamente uma linha, e só na F4.** `T-RL-15` (§13.4) trava a matriz `R6.2` de §5.6.6: F4 passa de 18 para **19**, o total de **67** para **68** (8 + 19 + 10 + 11 + 9 + 6 + 5 = **68**) e os testes novos de **62** para **63**. As demais oito linhas da F4 — incluindo `T-RL-14` — permanecem com o mesmo conteúdo e a mesma numeração.

**[R5 / `D03`] A redistribuição não muda o total:** `T-CF-09` saiu de **F3** (9 → **8**) e entrou em **F4** (11 → **12**), porque é na F4 que existe regra de área para exigir a medida. São **as mesmas 61 linhas** e os **mesmos 56 testes novos** (na R5; **67** e **62** na R6); nenhuma linha foi apagada ou renumerada.

**[INFERÊNCIA]** 56 é o piso de testes **novos** (**62** depois das seis linhas da R6): cada linha da matriz é uma asserção obrigatória, mas um teste pode cobrir várias. Se a implementação chegar ao fim com menos casos, algum item da matriz foi pulado.


---

## 14. Impacto e riscos

### 14.1 Mapa de impacto

| Área | Impacto | Natureza |
| --- | --- | --- |
| `TechnicalSheetCostService` | +2 métodos (`calculateFromComposition`, núcleo); `calculate()` vira adaptador | **aditivo**, fórmula intacta |
| `TechnicalSheetReadinessService` | +1 método (`evaluateComposition`); `evaluate()` vira adaptador | **aditivo**, 15 regras intactas |
| Novas classes de domínio em L3 | 7 arquivos (`Support/Cost/*`) | aditivo |
| `Modules/Commercial` | tabelas, models, services, controllers, rotas, requests | novo |
| Escopos de permissão do B1 | 2 escopos + 2 concessões de template por migration (**M-A**/**M-B**, mecanismo **R-1**) | aditivo em `migrations-core` |
| Frontend | telas de configuração (B2 consumirá) | fora do B1 |
| Migrations | 5 (`create` apenas) | aditivo em `migrations-core` |
| `technical_sheets`, `materials`, `productive_resources` | **nenhuma alteração** | zero |

### 14.2 Riscos

| # | Risco | Prob. | Impacto | Mitigação |
| --- | --- | --- | --- | --- |
| R1 | Extração muda aritmética sutil (escala/ordem) | média | alto | T-EQ-01…05 comparando os dois caminhos na mesma execução |
| R2 | `calculate()` ganha N+1 por resolver insumos novamente | média | médio | T-PR-04/T-PR-05 (contador de queries + `preventLazyLoading`) |
| R3 | Regra de custo vira porta de entrada para "preço" | baixa | alto | §4.9 proibição 1 + `rule_money_forbidden` + revisão de §7 |
| R4 | Geometria por área perde precisão em peças pequenas | alta | baixo | §4.3 risco registrado + mitigação por fator |
| R5 | Configuração fica "presa" a versão antiga após nova versão | média | médio | D-B1-09 (decisão explícita) + aviso na tela |
| R6 | Duas regras em conflito mudando custo silenciosamente | média | alto | §4.6 `409` + T-RL-04/T-RL-05 |
| R7 | Snapshot sem hash de custo deixa B3 cego | média | alto | D-B1-06 (`composition_hash` + `cost_hash`) |
| R8 | Vazamento entre empresas nas rotas novas | baixa | crítico | §8.6 + T-IS-01…06 (harness B0.3) |
| R9 | Permissão de regra replicada a quem não deveria | média | alto | D-B1-07 (slug próprio, sem reuso de `commercial.catalog`) |
| R10 | Escopo cresce para "precificação" durante o B1 | média | alto | §7.1/§7.3 + §10.2 (regra de corte) |
| R11 | Precificação virar precificação "de fato" com números inventados | média | **alto** | §4.12 + T-PZ-01/02/04 (DA-03) |
| R12 | `add_stage` implementado antes de D-B1-11 e gerar etapa permanentemente bloqueada | média | médio | efeito **desabilitado** por configuração (§3.5.1/§4.8) |

### 14.3 Dependências externas ao B1

| Dependência | Situação | Efeito no B1 |
| --- | --- | --- |
| `PricingPolicy` aprovada (DA-03) | **não existe** | não bloqueia custo; bloqueia preço (`422`, §7.3) |
| Aprovação de `D-B1-10…12` | **pendente** | dependência **por fase** (§10.3): `D-B1-10` bloqueia **F5**, `D-B1-11` bloqueia o **efeito `add_stage`**, `D-B1-12` bloqueia **F6**; **não** bloqueiam F1–F4 |
| B0 (`VerifiesCompanyIsolation`, `origin`) | **disponível** | usado em §13.6 |
| Frontend de configuração | fora do B1 | B2 |
| Homologação numérica (E-01 de `GRAF-BASE-04.C1.H01`) | pendente no dev (D-2: materiais com custo zero) | T-HM-03 usa bloqueio real; homologação numérica exige material custeado |


---

## 15. Registro de decisões e encerramento

### 15.1 O que esta especificação **não** decidiu

| Assunto | Onde está | Por que não aqui |
| --- | --- | --- |
| **Valores** de preço (margem, markup, imposto, piso, percentual de despesa, arredondamento comercial, vigência) | §4.12/§7.3 + §18 | DA-03: decisão do Gerente (`DP-A`…`DP-F`, `DP-L`, `DP-M` do `GRAF-COM-01-B` R1) — o B1 entrega só o **mecanismo** |
| Telas de configuração | — | B2 |
| Aprovação de proposta e autonomia B na prática | §7.4 | B3 |
| Migração automática de configurações para nova versão | D-B1-09 (aprovada: não migrar) | decisão já tomada |
| Ampliação do vocabulário de unidades | D-B1-08 (aprovada: não ampliar) | decisão já tomada |
| Mecanismo de versionamento do **conjunto de regras** aplicadas | **D-B1-10** (§18) | decisão nova, pendente |
| Viabilidade de `add_stage` (modalidade de preparação da etapa criada por regra) | **D-B1-11** (§3.5.1/§18) | decisão nova, pendente |
| Schema mínimo e proibição de defaults da `PricingPolicy` | **D-B1-12** (§18) | decisão nova, pendente |

### 15.2 Decisões de `GRAF-COM-B1-ARQ-02`

**Aprovadas e incorporadas (4-nov-2026)** — detalhe completo com consequências em §16:

| ID | Decisão aprovada | Incorporada em |
| --- | --- | --- |
| **D-B1-01** | insumo inativo no caminho comercial = bloqueio de aptidão (`422 cost.blocked`), não erro de entrada; resposta **uniforme** para referência não resolvida | §2.4, §4.13 |
| **D-B1-02** | tocar **dois** serviços de L3 (custo + aptidão), aditivo, com **duas provas** obrigatórias | §3.3, §3.8, §13.1/§13.7 |
| **D-B1-03** | R-16 e D-2 continuam **alternativos** | §3.4 |
| **D-B1-04** | alvo da regra por **id persistido** + `stage_key` complementar; vínculo com a versão validado; referência removida/substituída bloqueada | §4.1 |
| **D-B1-05** | conflito de regras ⇒ `409` (nunca "último vence") | §4.6, §4.13.2 |
| **D-B1-06** | `composition_hash` (estrutura) + `cost_hash` (dinheiro) | §6.3/§6.3.1 |
| **D-B1-07** | permissões novas `commercial.configurations` e `commercial.cost_rules` | §5.2, §8.5 |
| **D-B1-08** | medidas em **metros**, fixas e não configuráveis | §2.5.1, §4.3 |
| **D-B1-09** | configuração presa à versão; históricos preservados; sem migração automática; `copy` explícito com revalidação | §3.7, §5.5 |

**Pendentes (bloqueiam F5, o efeito `add_stage` e F6; não bloqueiam F1–F4 — §10.3):**

| ID | Decisão pendente | Alternativas | Bloqueia |
| --- | --- | --- | --- |
| **D-B1-10** | como versionar/registrar o **conjunto de regras** aplicado no snapshot (pendência `P-B1-09`, ex-`B1-P05`) | (a) hash do conjunto + cópia das regras aplicadas no snapshot (recomendada); (b) tabela de versão de conjunto de regras; (c) só auditoria | F5 (auditoria de B3) |
| **D-B1-11** | `add_stage` + modalidade de preparação da etapa criada por regra | (a) payload exige `setup_cost_mode = resource` (recomendada); (b) aceitar `setup_cost` no payload (proibida por P2); (c) remover o efeito do B1; (d) manter bloqueio permanente | efeito `add_stage` (§3.5.1) |
| **D-B1-12** | schema mínimo da `PricingPolicy`: **quais** campos são obrigatórios e o que acontece sem eles | (a) obrigatórios, sem default, `422 pricing.policy_incomplete` (recomendada); (b) defaults de sistema (rejeitada por DA-03); (c) política única global (rejeitada: cada empresa decide) | F6 (§4.12) |

#### 15.2.1 Decisões consolidadas na **R6** (`D-0`…`D-9`)

A `F4-HTTP-01` parou em **STOP contratual** com **dez lacunas** abertas na superfície HTTP de `CB1-E10` (relatório `GRAF-COM-B1-F4-HTTP-01-relatorio.md` §6/§11). A R6 **fecha nove delas por consolidação** — cada resposta está escrita em §5.6 e travada por teste em §13.4 — e devolve **uma** ao Gerente (`R6-S01`), porque exige código de erro novo fora do catálogo homologado.

| ID | Lacuna | Resposta adotada na R6 | Onde fica |
| --- | --- | --- | --- |
| **`D-0`** | categoria A/B da escrita de regra sem mecanismo de aprovação no produto | **B** é o **teto da ferramenta de agente** (fica `deny` até existir `AutonomyPolicy`); o **gestor humano** com `commercial.cost_rules` escreve **direto**, contido por permissão + auditoria | §5.6.1, §4.6, §4.13.2, §8.5, §13.4 |
| **`D-1`** | origem de `technical_sheet_version_id` | **vem do corpo e é validado no servidor** — a regra é **por versão** (`D-B1-04`/`D-B1-09`), ao contrário da configuração (§5.3), onde a versão é derivada; derivar faria a regra apontar para a versão ativa de amanhã | §5.6.2 |
| **`D-2`** | `404` de regra sem código no catálogo | novo `configuration.rule_not_found` (**404**, L2), só por `{id}` | §8.2 linha 17, §11.1, §13.4 (`T-RL-13`) |
| **`D-3`** | semântica do `PUT` com 23 colunas condicionais | **`PUT` integral** (substituição completa): ausente ⇒ `null`; `code`/escopo **imutáveis** (`422`) | §5.6.3 |
| **`D-4`** | `option_ids` fora do payload normalizado | `option_ids` lido do **payload original** e gravado no pivot **na mesma transação**; obrigatório em `attribute_option_in` (vazio/ausente ⇒ `422`); no `PUT`, o conjunto é **substituído** | §5.6.4, §13.4 (`T-RL-11`) |
| **`D-5`** | pertença de alvo na escrita | a **superfície** confere `company_id` + pertença à versão **antes** de `validate()`; falha ⇒ `422 rule_target_foreign` | §5.6.6, §13.4 (`T-RL-14`) |
| **`D-6`** | insumo/versão de outra empresa na escrita | **`404`** (não revela existência) com o código **`configuration.reference_not_found`** (`R6-S01` **encerrada na R6.1**) | §5.6.6, §8.2 linha 18, §11.1, §13.4 (`T-RL-14`), §17.5 |
| **`D-7`** | `409 rule_conflict` no cadastro | o `409` é **da avaliação**; o cadastro **nunca** responde `409` | §5.6.7, §8.2, §11.1, §11.3 |
| **`D-8`** | `is_active` é de `CB1-E11` | fora do `POST`/`PUT` (§5.6.5): chave recusada na whitelist (`D-9`) | §5.6.5, §13.4 (`T-RL-10`) |
| **`D-9`** | campos de `data`, `201`/`200` e chaves desconhecidas | whitelist **fechada** no `*Request`; chave desconhecida ⇒ `422` **sem** `code`; `201` no `POST` com o recurso hidratado, `200` no `PUT` | §5.6.2 |

**`R6-S01` — encerrada na R6.1.** Não era lacuna de engenharia: era **código de erro novo**. Fechar `D-6` em `404` exigia um `code` que o catálogo de §11.1 não tinha (`configuration.not_found` fala de **configuração**; `rule_not_found` fala de **regra**), e a R6 não inventa código fora do catálogo homologado — por isso devolveu a decisão. O Gerente respondeu criando **`configuration.reference_not_found`** (**404**, L2, “Referência não encontrada.”), que a R6.1 registra em §8.2 (linha 18) e §11.1, propaga para §5.6.6/§8.6/§11.3/§19 e trava em `T-RL-14` (§13.4). O código cobre **referência inexistente e referência de outra empresa com resposta idêntica**, e **não** se confunde com `configuration.rule_not_found` (a regra por `{id}`) nem com `configuration.rule_target_foreign` (o alvo estrutural, `D-5`). Nada no desenho da superfície mudou: só o texto de erro deixou de ser genérico. Isso **não bloqueia** F3 nem F4 — a F4 agora implementa a checagem **sem STOP**.

**[R6] O que a consolidação mudou no contrato — e o que não mudou.** Mudou: a §5.6 (reescrita como contrato completo de `CB1-E10`), uma linha nova no catálogo de erros (§8.2), uma linha nova na §11.1, seis testes novos na F4 (§13.4) e três erratas de §17.4 (`C-1`/`C-2`/`C-3`). Não mudou: nenhum requisito `CB1-01`…`CB1-15`, nenhuma fórmula, nenhuma permissão nova (`commercial.cost_rules` já vinha de `D-B1-07`), nenhum código, teste ou migration, e nenhuma fase nova — `CB1-E10` continua na **F4**.

**[R6.1] O que a R6.1 mudou — e o que não mudou.** Mudou: **uma** linha nova no catálogo (§8.2 linha 18 / §11.1), `configuration.reference_not_found`, que encerra `R6-S01`; a propagação em §5.6.6/§8.6/§11.3/§19; a reescrita de `T-RL-14` (§13.4) e os critérios 29–31 (§20.1). Não mudou: nenhuma das decisões `D-0`…`D-9` (todas preservadas — a `D-6` só ganhou o `code`), nenhum requisito `CB1-01`…`CB1-15`, nenhuma fórmula, nenhuma permissão, nenhuma fase, nenhuma contagem de matriz e nenhuma linha de código, teste ou migration.

### 15.3 Pendências registradas

As pendências técnicas foram consolidadas no registro único de **§18** (IDs `P-B1-01`…`P-B1-16`, sendo `P-B1-13` a divergência de fase dos hashes aberta pela R2, `P-B1-15` **encerrada na R6.1** (`R6-S01` respondida: `configuration.reference_not_found`) e `P-B1-16` as dependências `CB1-E09`/`CB1-E11`), com o mapeamento dos IDs da R0 (`B1-P01`…`B1-P06`) para rastreabilidade. **[R6.2]** O registro passa a **dezesseis** vivas com `P-B1-17` (dívidas de código da F4: comentário desatualizado e `remove_resource` sem valor obrigatório na escrita); a contagem de **bloqueios** continua **cinco**. Nenhuma delas bloqueia a aprovação das decisões de §15.2 — são observações, riscos residuais e dívidas herdadas; e nenhuma bloqueia **F1–F4** (§10.3).

### 15.4 Condições de STOP (parar e voltar ao Gerente)

| # | Condição |
| --- | --- |
| 1 | surgir decisão arquitetural **nova** não coberta por §15.2/§16 (as `D-B1-01…09` já estão aprovadas; `D-B1-10…12` são as abertas) |
| 2 | F1 exigir mudar fórmula, escala, contrato público ou código de bloqueio (§3.9) |
| 3 | T-EQ-01…05 não fecharem sem alterar §3.8 |
| 4 | surgir necessidade de **valor** de preço/margem no B1 (§4.12/§7.3) |
| 5 | surgir necessidade de efeito monetário em regra (§4.9) |
| 6 | reordenar etapas na ficha virar requisito (quebraria D-B1-04) |
| 7 | ampliar o vocabulário de unidades (quebraria D-B1-08) |
| 8 | F6 exigir parâmetro de precificação presumido (DA-03) — inclusive para "fazer o teste passar" |
| 9 | qualquer implementação de `add_stage` antes da decisão D-B1-11 |
| 10 | T-PZ-01/02 (política ausente/incompleta) passarem a devolver número |
| 11 | **[R2]** qualquer fase (F1–F7) iniciada sem **homologação desta revisão** e **autorização específica** do Gerente (§10.3) |
| 12 | **[R2]** tratar `D-B1-10…12` como bloqueio de F1–F4, ou tratar F5/o efeito `add_stage`/F6 como liberados sem as decisões correspondentes (§10.3) |
| 13 | **[R2]** mudar a fase de implementação dos hashes sem decisão do Gerente sobre `P-B1-13` (§6.3.1) |
| 14 | **[R6.1]** qualquer escrita de regra (`POST`/`PUT`) com `code` de erro **novo** fora do catálogo homologado de §11.1 — que desde a R6.1 inclui `configuration.rule_not_found` (linha 17) e `configuration.reference_not_found` (linha 18) —, ou que responda `422` a referência de outra empresa (deve ser `404` indistinguível) |
| 15 | **[R6]** implementar `CB1-E10` com aprovação de agente (categoria B) — o mecanismo **não existe** no produto (`D-0`) e criá-lo é outra fase |
| 16 | **[R6.1]** usar `configuration.reference_not_found` para a **regra** em si (`{id}`) ou para o **alvo** estrutural (`D-5`) — os três sujeitos (`rule_not_found`, `reference_not_found`, `rule_target_foreign`) não se substituem (§11.1) |

### 15.5 Estado do repositório nesta entrega

| Verificação | Resultado |
| --- | --- |
| Arquivos de produto alterados | **nenhum** |
| Migrations criadas | **nenhuma** |
| Dependências novas | **nenhuma** |
| Suítes executadas | **nenhuma** (entrega documental) |
| Commit / push / deploy | **nenhum** |
| Arquivo entregue | `docs/reports/GRAF-COM-B1-ARQ-02.md` (**R6.1**) |
| **[R6]** Código, testes, migrations, `frontend/` | **nenhum** — a R6 é documental; a §5.6 descreve a superfície, não a implementa |
| **[R6.1]** Código, testes, migrations, `frontend/`, dependências | **nenhum** — a R6.1 acrescenta **um código de erro ao catálogo do contrato** (`configuration.reference_not_found`), não à constante `ItemCostCodes`, que só é tocada na **F4** (§5.6.9) |
| **[R6.1]** Decisões `D-0`…`D-9` | **preservadas integralmente**, inclusive `D-6` (a política de `404` não muda; muda só o `code`) |

**[FATO]** Esta entrega é **exclusivamente documental**: nenhum arquivo de `backend/` ou `frontend/` foi tocado, logo não há build, suíte ou migration a executar. A implementação do B1 **não foi iniciada**. `D-B1-01…09` estão **aprovadas** e incorporadas; **F1** depende da **homologação desta revisão (R6.1)** e da **autorização específica** do Gerente — e `D-B1-10`, `D-B1-11` e `D-B1-12` **não** bloqueiam F1–F4 (§10.3). O que essas decisões bloqueiam é: **F5** (`D-B1-10`), o **efeito `add_stage`** (`D-B1-11`) e **F6** (`D-B1-12`).

### 15.6 Próximo passo

1. Gerente **homologa esta R6.1** (§10.3). A homologação fixa a **sequência** e as **dependências por fase**; ela **não** autoriza, sozinha, a execução de nenhuma fase. Com `R6-S01`/`P-B1-15` encerradas (§17.5), **não resta pendência de contrato** na superfície de `CB1-E10`: a F4 está **pronta para ser autorizada**.
2. Autorizada **F1**, executa-se a extração do núcleo em L3 com `T-EQ-01…05` verdes e **zero** código comercial.
3. F1 verde → **F2** (migrations), **F3** (configuração) e **F4** (regras + `T-HS-01…03`), sempre com autorização específica por fase. O **efeito `add_stage`** só entra depois de `D-B1-11`.
4. **F5** (preview + snapshot + persistência dos hashes + `drift`) só começa após `D-B1-10` aprovada.
5. **F6** (precificação) só começa após `D-B1-12` **e** a política comercial aplicável aprovadas; **F7** fecha a matriz §13 inteira, com evidências e homologação.
6. Relatório de entrega em `docs/reports/GRAF-COM-B1-relatorio.md`, com evidências em `docs/reports/evidence/GRAF-COM-B1/`.

---

## 16. Matriz de decisões (`D-B1-01`…`D-B1-12`)

### 16.1 Visão consolidada

| ID | Decisão (uma linha) | Status | Onde está especificada | Prova exigida |
| --- | --- | --- | --- | --- |
| `D-B1-01` | insumo inativo = bloqueio de aptidão no caminho comercial; resposta **uniforme** para referência não resolvida | **APROVADA** (4-nov-2026) | §2.4, §4.13.1 | T-EQ-02, T-IS-06 |
| `D-B1-02` | extensão **aditiva** a dois serviços de L3 | **APROVADA** | §3.3, §3.8 | T-EQ-01…05 + T-RG-01/02 |
| `D-B1-03` | R-16 e D-2 **alternativos** (nunca cumulativos) | **APROVADA** | §3.4 | T-EQ-02, T-EQ-03 |
| `D-B1-04` | alvo do efeito por **id persistido** (+ `stage_key` complementar) | **APROVADA** | §4.1 | T-RL-02, T-RL-03 |
| `D-B1-05` | conflito ⇒ `409` explícito, nunca "último vence" | **APROVADA** | §4.6, §4.13.2 | T-RL-04, T-RL-05 |
| `D-B1-06` | dois hashes (`composition_hash` + `cost_hash`) | **APROVADA** | §6.3 + §6.3.1 (implementados em **F4**, persistidos em **F5**) | T-HS-01…03 |
| `D-B1-07` | permissões `commercial.configurations` / `commercial.cost_rules` | **APROVADA** | §5.2, §8.5, §9.6 | T-CF-08 + testes de permissão |
| `D-B1-08` | medidas em **metros**, fixas; conversões explícitas | **APROVADA** | §2.5.1, §4.3 | T-PV-06 |
| `D-B1-09` | configuração presa à versão; sem migração automática; `copy` com revalidação | **APROVADA** | §3.7, §5.5 | T-CF-05, T-CF-06 |
| `D-B1-10` | versionamento/registro do **conjunto de regras** aplicado | **PENDENTE** | §15.2, §18 (`P-B1-09`) | — (bloqueia **F5** — §10.3) |
| `D-B1-11` | `add_stage` + modalidade de preparação da etapa criada por regra | **PENDENTE** | §3.5.1, §4.4, §4.8 | — (efeito `add_stage` **desabilitado**; bloqueia só o efeito — §10.3) |
| `D-B1-12` | schema mínimo da `PricingPolicy` (sem defaults) | **PENDENTE** | §4.12, §18 (`P-B1-11`/`P-B1-12`) | — (bloqueia **F6** — §10.3) |

**[R2] Fase de implementação por decisão:** a matriz acima diz **o que** cada decisão obriga; **quando** cada uma passa a valer é §10.3 — `D-B1-10` → F5; `D-B1-11` → efeito `add_stage` (dentro de F4); `D-B1-12` → F6. Nenhuma das três bloqueia F1–F4, e nenhuma delas foi reaberta ou respondida nesta revisão: as três continuam **PENDENTES**.

### 16.2 O que cada aprovação obriga

| Decisão | Obrigação criada (não é recomendação: é requisito) |
| --- | --- |
| `D-B1-01` | código **único** `composition.reference_unresolved`; auditoria guarda o motivo real; nenhum teste pode exigir dois códigos |
| `D-B1-02` | as **duas** provas (equivalência + regressão sem alterar asserção) são bloqueantes de F1 |
| `D-B1-03` | o caminho comercial não relaxa R-16 nem pula D-2; nenhum default para escapar de bloqueio |
| `D-B1-04` | `target_stage_id`/`target_material_link_id` validados contra a versão; referência removida/substituída nunca é ignorada |
| `D-B1-05` | `409` + mensagem sem texto técnico (§4.13.2) |
| `D-B1-06` | os dois hashes entram no snapshot; `cost_hash` cobre dinheiro; implementados em **F4** e gravados em **F5** (§6.3.1) |
| `D-B1-07` | os dois escopos (`commercial.configurations`, `commercial.cost_rules`) são criados por **migration de provisionamento** em `migrations-core` (**mecanismo R-1**), sem reuso de `commercial.catalog` e **sem** `CoreModuleSeeder` |
| `D-B1-08` | nenhuma conversão fora de `UnitVocabulary`; nenhuma ampliação de vocabulário no B1 |
| `D-B1-09` | `PUT` não troca versão; `copy` revalida insumos, regras e custo; nada de migração automática |

## 17. Inconsistências da R0 corrigidas nesta revisão

| ID | Inconsistência (R0) | Correção (R1) | Onde |
| --- | --- | --- | --- |
| `I-01` | precificação tratada como assunto **exclusivo** de B2/B3 (§0 "fora do escopo", §1.4, §7.1), contra `GRAF-COM-01-B` R1 §7.9/§9.3 | precificação entra no escopo do B1 como **mecanismo** (`PricingService`, política versionada, erros, snapshot); os **números** seguem com o Gerente (DA-03) | §0 item 10, §1.4, §4.12, §7.1 |
| `I-02` | **dois** códigos para referência não resolvida (`reference_unresolved` × `reference_forbidden`) — oráculo de existência de registro de outra empresa | código **único** + corpo idêntico nos três casos; motivo só na auditoria | §2.4, §4.7, §4.13.1, §8.3, §8.6, §11.1, §13.6 |
| `I-03` | §4.1 citava `CompositionStage::$id` — propriedade **inexistente** no DTO | `CompositionStage::$sourceStageId` (§2.1) | §4.1 |
| `I-04` | `waste_percent` descrito como "armazenado e **não** aplicado" (comentário da migration `2026_10_21_100400`); o motor **aplica** a perda (`:448-450`) | fato corrigido, com trecho de código como evidência; comentário da migration fica como pendência `P-B1-05` | §4.3.1, §4.9 (proibição 6) |
| `I-05` | caminho do DTO oscilava entre `Dto/` e `TechnicalSheets/Support/Cost/`, enquanto o desenho aprovado e o `DIAG-01` usam o segundo (e não existe pasta `Dto/` no módulo) | caminho único em todo o documento | §2, §10.1 |
| `I-06` | `add_stage` sem `setup_cost_mode`: a etapa criada por regra cairia **sempre** em `stage.setup_cost_missing` | lacuna explicitada regra a regra; efeito **desabilitado** até `D-B1-11` | §3.5.1, §4.4, §4.8 |
| `I-07` | matriz de testes (§13) sem nenhum caso de precificação, apesar de o mecanismo passar a integrar o escopo | `T-PZ-01…09` + contagem de aceite revista (52 → **61**; novos 47 → **56**) | §13.9, §13.10 |
| `I-08` | `D-B1-01…09` ainda apresentadas como **pendentes** (§15.2, §14.3) depois da aprovação | status atualizado: **aprovadas e incorporadas**; pendentes são `D-B1-10…12` | §14.3, §15.2, §16 |
| `I-09` | IDs de pendência da R0 (`B1-P01…P06`) e a numeração usada nas seções novas (`P-B1-xx`) podiam colidir | registro único em §18 (`P-B1-01…12`) com coluna de mapeamento para os IDs da R0 | §15.3, §18 |
| `I-10` | quantidade comercial, peças, `base_quantity` e **lotes** sem definição explícita — risco de L2 arredondar lote por conta própria | quatro conceitos separados em tabela, com quem informa e quem calcula | §4.3.1 |
| `I-11` | tabelas de autonomia (§7.4) e de permissões (§8.5) sem a ação de **política de precificação**, que passou a existir com `I-01` | política = categoria **B**, permissão `commercial.pricing_policies`; cálculo = **A** | §7.4, §8.5, §4.12 |
| `I-12` | nenhuma regra para o **texto** do `409` de conflito (risco de mensagem com código HTTP/id interno) | contrato de mensagem: `message` sem código/id/termo técnico; `code` e `errors` separados | §4.13.2 |

**[INFERÊNCIA]** `I-02`, `I-04` e `I-06` são as três correções que mudam **comportamento esperado**, não apenas redação: a primeira evita vazamento entre empresas, a segunda evita uma decisão errada sobre perda de material, a terceira evita um efeito inútil por construção. As demais são consistência documental e rastreabilidade.

### 17.1 Alinhamento da R3 — mecanismo **R-1** na criação dos escopos

**[FATO — R3]** A R2 atribuía a criação dos escopos ao `CoreModuleSeeder`. Isso foi **substituído** pelo mecanismo **R-1** (migration de provisionamento), aprovado em `GRAF-COM-B1-F3-02` e entregue em F3-SC. Pontos corrigidos nesta revisão:

| ID | O que a R2 dizia | Correção (R3) | Onde |
| --- | --- | --- | --- |
| `I-13` | `D-B1-07` → "duas funcionalidades novas no `CoreModuleSeeder`" | criação por **M-A**/**M-B** em `migrations-core`; seeder **intocado** | §5.2, §9.6, §16 |
| `I-14` | §9.6 listava `CoreModuleSeeder` + "migration de navegação desnecessária" | M-A é a migration (sem `route`, logo sem menu) e o seeder sai da lista | §9.6 |
| `I-15` | F2 e F6 tinham `CoreModuleSeeder.php` como arquivo **alterado** | F2 não altera seeder; F6 cria o escopo `commercial.pricing_policies` por migration própria | §10.1 |
| `I-16` | mapa de impacto (§14.1) contava "`CoreModuleSeeder` \| 2 linhas" | linha trocada por "escopos + concessões por migration" | §14.1 |
| `I-17` | gate de F3 exigia "`D-B1-07` no `CoreModuleSeeder`" | gate exige `D-B1-07` **por migration** | §19 |

**Razão técnica (não estilística):** o seeder é exclusivo de desenvolvimento (`gpros:provision-core` aborta fora de `local`/`development`/`testing`) e o padrão `updateOrCreate(..., ['is_active' => true])` do produto **reativaria** módulo desativado; a migration roda no deploy, é idempotente e respeita `is_active` (regra **R6** do F2-08). O que **não** mudou: slugs, nível (`level 3` sob `commercial`), quem recebe (`configurations` = vendedor; `cost_rules` = gestor) e a alternativa rejeitada (reutilizar `commercial.catalog`).

### 17.2 [R4] Contrato de erro da ambiguidade de versão ativa

**[FATO — R4]** A SPEC `GRAF-COM-B1-F3-CF-02A` fecha a lacuna registrada em `GRAF-COM-B1-F3-CF-02` como **`F3-CF-02-P02`**: o catálogo de §11.1 **não** tinha código para *item com mais de uma ficha técnica com versão ativa*, e reutilizar `configuration.item_without_active_version` produziria mensagem **falsa** para esse caso (§8.2). Correções desta revisão:

| ID | O que faltava | Correção (R4) | Onde |
| --- | --- | --- | --- |
| `I-18` | §8.2 cobria **0** versões ativas (linha 2) e **1** (derivação silenciosa em §5.3), mas não **2+** | linha **16**: `422 configuration.item_multiple_active_versions`, com o erro ancorado em `errors.catalog_item_id` | §8.2, §11.1 |
| `I-19` | nenhuma linha proibia explicitamente escolher uma das versões ativas ("a mais recente") | registro explícito de que **não há seleção automática**: 0 ⇒ linha 2, 1 ⇒ derivada, 2+ ⇒ linha 16; a escolha é ato do usuário (**P12**/`P3`) | §8.2 |
| `I-20` | risco de "um item, uma ficha" virar restrição estrutural por leitura do novo erro | **preservação explícita** da multiplicidade de fichas por item: `technical_sheets.catalog_item_id` é índice **não único** (`2026_10_21_100000:32-45`) e cada ficha mantém **uma** versão ativa (`2026_10_21_100100:59-62`); nenhuma migration, unicidade ou regra nova | §8.2 |

**O que a R4 deliberadamente não fez** (para não ampliar o escopo desta rodada):

| # | Não feito | Motivo |
| --- | --- | --- |
| 1 | criar `ItemCostCodes` | é artefato de código e continua apenas **especificado** em §11.1 (classe `ItemCostCodes`, sem arquivo — `F3-CF-02-P06`). **[R6.2] superado:** o arquivo existe (`Commercial/Support/ItemCostCodes.php`, **18** constantes de `code`), criado pela `F4-HTTP-02` |
| 2 | alterar §5.3 (linha do campo `catalog_item_id`) | a linha continua correta para o caso de **0** versões ativas; o código novo entra pelo **§8.2**, e o §5.3 não perde validade — a especificação desta rodada limita a mudança a §8.2 + §11.1 |
| 3 | acrescentar caso em §13.3 | a R4 é mudança de **contrato**, não de matriz: `T-CF-01…09` e a contagem de §13.10 (**61** linhas) permanecem. **`[R5]` superado apenas no gate:** `T-CF-09` passou para §13.4 (gate da F4) sem mudar a contagem — ver §17.3 (`I-22`). O caso *item com 2+ versões ativas* (o nº 3 da tabela de testes do `F3-CF-02`) **não** tem linha `T-CF` própria e deve ser acrescentado na revisão que abrir a matriz — registrar como pendência de F3-CF, não desta revisão |
| 4 | tocar §12.3, §13.10, §19 ou §20 | nenhuma contagem ou gate é afetado por um código **aditivo** de validação de L2 |
| 5 | acrescentar o cenário irmão em §12.3 (versionamento de ficha) | a tabela de §12.3 já registra “ficha sem versão ativa ⇒ `422` na criação”; o caso 2+ versões ativas entra por §8.2 e §11.1, e replicá-lo em §12.3 ficaria fora do par de seções autorizado nesta rodada |
| 6 | reescrever as citações absolutas `:NNNN` existentes | a R4 **não** criou nenhuma citação absoluta nova (a que existia no rascunho foi trocada por referência de seção), mas as inserções desta revisão deslocam as citações posteriores — **+3** a partir de §0.6 e **+29** a partir de §8.2. Corrigi-las exigiria tocar dezenas de linhas fora do contrato de erro; fica registrado como defeito conhecido (§7 da entrega R4) para a revisão que abrir o documento por inteiro |

**[INFERÊNCIA]** `I-18` é a única correção da R4 que muda **comportamento esperado** — de "escolher uma versão por conta própria" (proibido por `P3`/`P12`) para "recusar com erro nomeado". `I-19` e `I-20` apenas tornam explícito o que já era implícito no contrato: não se adivinha versão e não se restringe a quantidade de fichas por item.

### 17.3 [R5] Estabilização do contrato HTTP de configuração comercial

**[FATO — R5]** A SPEC `GRAF-COM-B1-R5` nasce de duas homologações do que **já foi entregue** (`GRAF-COM-B1-F3-CF-04A` e `GRAF-COM-B1-UX-01`) e registra apenas divergências entre **este contrato** e o **código em produção de F3**. Nenhuma delas exigia alteração de código: em todas, o documento descrevia algo diferente do que a API faz. Correções desta revisão:

| ID | O que o documento dizia | Correção (R5) | Onde |
| --- | --- | --- | --- |
| `I-21` (`D02`) | §5.3 com `"measures": {width_m, height_m, area_m2}` e `choices[].attribute_id` — **chaves inexistentes** | envelope **real**: medidas **planas** em `data`, `choices[].catalog_item_attribute_id`, `catalog_item`/`technical_sheet` completos, `archived_at`/`updated_at` e `message` **só** nas respostas de escrita | §5.3 |
| `I-22` (`D03`) | `T-CF-09` cobrado no gate da **F3**, onde nenhuma regra de área existe e o caso é impossível de produzir | linha **movida** para §13.4 (gate da **F4**), sem apagar, renumerar ou duplicar; §13.3 passa a `T-CF-01…08`, §13.4 a 12, total de §13.10 **mantido em 61** e os dois gates de §19 reescritos | §13.3, §13.4, §13.10, §19 |
| `I-23` (`D04`) | §5.2 sem `GET /commercial/configurations`, que **existe desde F3** | §5.2.1 nova, com filtros (`catalog_item_id`, `status`), paginação (padrão 15, teto 100), ordenação fixa (`created_at DESC, id DESC`), envelope `data`+`meta` sem `message` e escopo `forCompany` (`company_id` do cliente ignorado) | §5.2, §5.2.1 |
| `I-24` (`D05`) | a mesma série `CB1-nn` para **contratos** e para **rotas** (com `CB1-08` repetido em duas linhas); `CB1-16` sem definição; `CB1-17` citado em §4.11 sem existir em §5.2 | séries separadas (`CB1-01`…`CB1-15` = contratos; `CB1-E01`…`CB1-E11` = endpoints), `CB1-16` declarado **vago**, `CB1-17` resolvido como o endpoint de **cópia** (`CB1-E08`) e coluna “Rótulo histórico” preservando `CB1-08`…`CB1-15` — inclusive as citações do código entregue | §1.2, §5.2, §4.11 |
| `I-25` (UX) | §5.2 não dizia **onde** a tela vive; o `UX-01` previa uma **ponte** no Catálogo | decisão registrada: a configuração é usada **dentro do processo comercial** (**B2**), **sem** aba, ação, menu ou acesso temporário no **Catálogo**; frontend da configuração **só depois de B2** (`P-B1-14`) | §5.2.2, §18 |

**O que a R5 deliberadamente não fez** (para não ampliar o escopo desta rodada):

| # | Não feito | Motivo |
| --- | --- | --- |
| 1 | alterar código, comentário de código ou teste | a API é a **fonte** e já está correta; as citações `CB1-08`…`CB1-11` no código continuam válidas como rótulos históricos (§5.2) |
| 2 | renumerar `CB1-01`…`CB1-15` | a série de **contratos** não mudou de significado; a série nova é dos **endpoints** — renumerar contrato seria quebrar rastreabilidade sem motivo |
| 3 | atribuir `CB1-16` a alguma coisa | o número está **vago** de propósito: preenchê-lo agora seria inventar requisito que ninguém pediu |
| 4 | “consertar” o `measures` de §5.4 e a coluna `measures` de §6.2 | ali são **propostas** (F5 e F2), não código: o `D02` corrige **apenas** a resposta de configuração de §5.3, que está em uso |
| 5 | acrescentar caso de teste à matriz | a R5 não cria requisito: `T-CF-09` só **mudou de gate**, e o total continua 61 (§13.10) |
| 6 | tocar `D-B1-10`…`D-B1-12` | seguem **pendentes** e intocadas (§15.2); nenhuma delas se cruza com os quatro pontos desta revisão |
| 7 | anexar os relatórios de homologação | `F3-CF-04A` e `UX-01` continuam as **evidências externas**; aqui fica só o delta documental |
| 8 | reescrever as citações absolutas `:NNNN` herdadas | defeito conhecido desde a R4 (item 6 de §17.2); a R5 só cita linhas **novas** que conferiu no código |

**[INFERÊNCIA]** `I-21`, `I-23` e `I-24` são **higiene de contrato** (o documento passa a descrever a API e a numeração que já existem); `I-22` muda o **gate** de uma obrigação, não a obrigação; e `I-25` **reduz** a superfície prevista (elimina a ponte no Catálogo), o que é restrição de escopo, nunca requisito novo. Nenhuma linha de código, migration, permissão, fórmula ou fase foi alterada por esta revisão.

**[FATO — R5] Evidência usada e lacuna registrada.** A conferência desta revisão foi feita direto no código: `QuoteItemConfigurationPresenter` (campos de `data`, `choices`, `message`), `ItemConfigurationController` (`index`/`store`/`show`/`update` e envelopes), `Modules/Commercial/Routes/api.php` (permissões por rota), `ItemConfigurationIndexRequest` + `ItemConfigurationService::paginate` (filtros, `DEFAULT_PER_PAGE = 15`, `MAX_PER_PAGE = 100`, ordenação e `meta`) e `ItemConfigurationHttpTest` (asserções de `data.width_m`/`data.height_m`/`data.area_m2`). O relatório **`GRAF-COM-B1-FE-01`**, citado no `GRAF-COM-B1-UX-01`, **não existe** em `docs/reports/` (busca por nome: **0** ocorrências) — nenhuma afirmação desta revisão depende dele, e a ausência fica registrada.


### 17.4 [R6] Erratas da superfície de `CB1-E10` — `C-1`, `C-2` e `C-3`

O relatório `GRAF-COM-B1-F4-HTTP-01` (§12) identificou **três contradições** entre o contrato (R5) e o código real. Elas **não** são defeitos de implementação: são pontos em que o documento mandava fazer o que o código deliberadamente não faz, ou citava uma decisão de forma que a implementação futura herdaria errada. Cada errata abaixo tem a decisão que a fecha — e a §5.6 já está escrita na forma corrigida.

| # | Contradição (como estava na R5) | Código que a desmente | Errata na R6 | Decisão |
| --- | --- | --- | --- | --- |
| **`C-1`** | §5.6 mandava validar a **pertença** do alvo (`target_stage_id`, `target_material_link_id`) como se fosse dever do validador | `CostRuleValidator:32-38` **omite de propósito** (“o pertencimento real é conferido onde a composição existe”); o validador não consulta o banco | §5.6.6 atribui a checagem à **superfície**, **antes** de `validate()`, junto com a injeção de `company_id` | `D-5` |
| **`C-2`** | o docblock do validador cita “o `Request` da **F7**” — e a §5.6 da R5 repetia o rótulo | a superfície de `CB1-E10` é da **F4** (§5.2, §19); F7 é homologação em navegador | §5.6.2 nomeia `StoreCostRuleRequest`/`UpdateCostRuleRequest` da **F4**; a citação do docblock fica registrada como **imprecisão histórica do código** (§17.3, proibição 1 preservada: não se altera comentário de código nesta revisão) | `D-9` |
| **`C-3`** | a R5 listava `409` de conflito entre os erros que a **escrita** poderia devolver | `ItemCostEffectApplier::assertNoConflict` (`:946`/`:965`) roda na **avaliação**; `POST`/`PUT` não têm caminho para `409` | §5.6.7 declara que o cadastro **nunca** responde `409`; §4.6/§4.13.2/§8.2/§11.1/§11.3 dizem a mesma coisa | `D-7` |

**[INFERÊNCIA]** As três erratas têm a mesma natureza: o documento descrevia **intenção** e o código descreve **mecanismo**. Em `C-1` a intenção era correta e o **lugar** errado; em `C-2` o lugar estava certo e o **rótulo de fase** errado; em `C-3` o mecanismo estava certo e a **camada** errada. Nenhuma delas exige tocar código — exigem que o contrato passe a descrever o que o produto faz, não o que seria elegante que fizesse.

**[FATO]** Nenhuma das três altera requisito: `CB1-10` continua sendo “regras declarativas por item/versão”, o `409` continua existindo (na avaliação) e a pertença do alvo continua sendo validada (na superfície). O que muda é **onde** cada obrigação mora — e é exatamente isso que a F4 precisa saber antes de escrever a primeira linha.


### 17.5 [R6.1] Encerramento de `R6-S01` — `configuration.reference_not_found`

`R6-S01` (§15.2.1/§18) devolveu ao Gerente **um** ponto: a escrita de `CB1-E10` com referência **inexistente ou de outra empresa** (`technical_sheet_version_id`, `value_material_id`, `value_resource_id`) fechava em `404`, mas o catálogo de §11.1 **não tinha** `code` para isso — `configuration.not_found` fala de **configuração** e `configuration.rule_not_found` (`D-2`) fala da **regra**, não da referência que ela aponta. A R6 não inventou código fora do catálogo homologado; devolveu a decisão. Esta revisão a **encerra**.

| # | Item | Decisão da R6.1 |
| --- | --- | --- |
| **`R6.1-1`** | **código novo** | `configuration.reference_not_found` — **404**, camada **L2** (escrita de regra), mensagem **“Referência não encontrada.”** (§11.1) |
| **`R6.1-2`** | **aplicação** | `technical_sheet_version_id`, `value_material_id`, `value_resource_id` **inexistentes**, **de outra empresa** ou **não resolvíveis na versão informada** (§5.6.6) |
| **`R6.1-3`** | **indistinguibilidade** | referência inexistente **e** referência estrangeira respondem **o mesmo corpo**: mesmo `code`, mesmo HTTP, mesma `message` e a mesma âncora em `errors` (o campo do payload). Não há id, contagem, existência nem atributo de registro alheio na resposta (§11.1/§11.3) |
| **`R6.1-4`** | **fronteira de sujeito** | **não** substitui `configuration.rule_not_found` (`D-2`, a regra por `{id}`) nem `configuration.rule_target_foreign` (`D-5`, o alvo estrutural da versão) — §11.1 e STOP 16 (§15.4) |
| **`R6.1-5`** | **teste que a trava** | `T-RL-14` **reescrito** (§13.4): referência inexistente **e** estrangeira sob resposta indistinguível + alvo fora da versão em `422`; uma linha, nenhuma contagem alterada |
| **`R6.1-6`** | **rastreabilidade** | `P-B1-15` **encerrada** (§18); `R6-S01` deixa de ser pendência e passa a **histórico** da decisão; gate da F4 (§19) perde a condição `R6-S01 respondida` |

**[R6.2] Recorte da aplicação de `R6.1-2`.** A expressão “não resolvíveis **na versão informada**” da linha `R6.1-2` vale **só** para `technical_sheet_version_id` (escopo da regra, §5.6.2). Para `value_material_id`/`value_resource_id` a presença na composição **não** é exigida: a exigência foi **retirada** pela R6.2 (§5.6.6, matriz por `effect_type`; §17.6). Do insumo de valor a escrita continua exigindo **existência + `company_id`** — nada mais —, e insumo ausente da etapa só é **no-op** em `remove_resource`.

**[FATO]** A decisão **não** é nova em substância: `D-6` já fixava `404` **sem revelar existência**. O que faltava era o **identificador do erro** — e é exatamente isso que a R6.1 acrescenta, com o nome homologado pela resposta do Gerente. Por construção, a R6.1 **não** pode alterar comportamento: o `code` só é emitido quando a checagem de referência falha, e a checagem já estava prescrita em §5.6.6 (`D-6`). Nenhum código foi escrito — a constante entra em `ItemCostCodes` na **F4** (§5.6.9), sob `T-RL-14`.


### 17.6 [R6.2] Matriz de validação por `effect_type` — resposta ao `P01` da F4-HTTP-02

**[FATO] De onde vem a correção.** A entrega `GRAF-COM-B1-F4-HTTP-02` declarou, no §6.1 do seu relatório, o **único desvio contratual** da fase: §5.6.6 (linha 1552) prescrevia *“insumo da empresa **e usado pela versão**”* e a superfície implementou apenas “insumo **da empresa**”, porque a segunda metade tornaria `replace_material` e `add_resource` **incriáveis por HTTP**. A pendência **`P01`** daquela entrega devolveu a decisão ao contrato com três opções — **(a)** amarrar a exigência só aos efeitos que consomem insumo já vinculado, **(b)** restringi-la por `effect_type` em tabela explícita, **(c)** remover a exigência — e esta revisão **responde (b)**, com a matriz de §5.6.6.

| Item | Natureza | Conteúdo |
| --- | --- | --- |
| **`R6.2-1`** | **decisão de contrato** | §5.6.6 linha 1552 passa a exigir do **insumo de valor** (`value_material_id`/`value_resource_id`) **apenas** a pertença à **empresa** (`404 configuration.reference_not_found`, `D-6`). A pertença à **composição** fica exigida **só** do **alvo estrutural** (`422 configuration.rule_target_foreign`, `D-5`) — é a **opção (b)** do `P01` |
| **`R6.2-2`** | **matriz nova** | tabela `effect_type` × (alvo exigido × insumo de valor × o que o motor faz) em §5.6.6, com os **oito** efeitos ativos + o desabilitado + o vocabulário |
| **`R6.2-3`** | **evidência no motor** | `replaceMaterial:328-356` (troca só `material_id`), `addResource:589-599` (anexa com `sourceLinkId = null`), `removeResource:628-640` (`:609`: ausência é *no-op*), `CostRuleVocabulary:82` (`add_stage` desabilitado) e `:98-105` (`targetOf` dos oito) |
| **`R6.2-4`** | **evidência na escrita** | `ItemCostRuleService::assertValueReferences:435-464` confere **existência + `company_id`** de material e recurso, com `isNewReference:466-…` aplicando a regra do eco do `PUT` (§5.6.3) — é exatamente a matriz corrigida |
| **`R6.2-5`** | **teste que a trava** | `T-RL-15` (§13.4): insumo **fora da composição** é aceito em `replace_material`/`add_resource` e a ausência de vínculo em `remove_resource` é *no-op* |
| **`R6.2-6`** | **rastreabilidade** | `P01` da F4-HTTP-02 **encerrada**; `P-B1-17` (§18) registra as duas dívidas **de código** que a errata revelou (comentário desatualizado e `remove_resource` sem valor obrigatório na escrita) |

**[INFERÊNCIA] Por que (b), e não (a) nem (c).** A opção (a) é **inaplicável como escrita**: nos dois efeitos que consomem insumo **já vinculado** — `set_material_consumption` e `set_material_unit` — o insumo não é nomeado por `value_material_id`, e sim pelo **vínculo** (`target_material_link_id`), que `D-5` **já** obriga a pertencer à versão **e** à etapa alvo (`CostRuleVocabulary::targetOf():98-105`, `T-RL-14`). Não há, portanto, em qual campo aplicar a exigência sem duplicar `D-5`; e `value_material_id`/`value_resource_id` só existem nos **três** efeitos que justamente precisam de insumo novo ou ausente. A opção (c) sozinha apagaria a dimensão sem dizer **o que** cada efeito aceita, e é dessa diferença que a tela do gestor (**B2**) depende para oferecer o seletor de material/recurso. A (b) mantém a dimensão de `D-6` (empresa) **e** documenta, efeito por efeito, o que o motor faz — que é a única forma de o contrato não voltar a divergir do código.

**[INFERÊNCIA — achado `A-1`] `remove_resource` sem `value_resource_id`: gravável, mas inavaliável.** A matriz acima diz que a **ausência do vínculo** não é erro em `remove_resource` — o que **não** se confunde com a **ausência do campo**. Medido: `CostRuleValidator::assertEffectValues:292-341` **não** tem `case` para `EFFECT_REMOVE_RESOURCE` (o docblock `:284` declara “`remove_resource` e `remove_stage` dispensam valor: o alvo basta”), enquanto `ItemCostEffectApplier::removeResource:620-624` **exige** o campo e, sem ele, lança `invalidRule('sem value_resource_id')` ⇒ `422 configuration.rule_effect_unsupported` **na avaliação**. Como a escrita não o exige, uma regra criada por `POST` sem `value_resource_id` é **aceita no cadastro** e **recusada no cálculo** — exatamente o cenário que o próprio applier declara impossível (`:907-909`: “A validação de escrita (F4 `CostRuleValidator`) impede que a regra chegue a este ponto”). Não é divergência de §5.6.6 (a matriz continua correta), é **lacuna de validação de escrita**: fica registrada como `P-B1-17(b)` (§18), para a F4, com teste próprio. Nenhuma linha de código é tocada por esta errata.

## 18. Pendências (`P-B1-01`…`P-B1-17`)

Registro único. Os IDs da R0 (`B1-P01…B1-P06`) foram remapeados para evitar colisão com a numeração usada nas seções novas (`I-09`). Pendências **não bloqueiam** a aprovação das decisões de §16 — o que bloqueia está marcado na coluna "Impacto".

| ID | Origem (R0) | Pendência | Impacto | Encaminhamento |
| --- | --- | --- | --- | --- |
| `P-B1-01` | novo | `add_stage` cria etapa cuja modalidade de preparação não está definida ⇒ `stage.setup_cost_missing` permanente | **bloqueia o efeito** | decisão **D-B1-11**; efeito desabilitado até lá |
| `P-B1-02` | `B1-P01` | a regra comercial **não** pode sobrescrever `waste_percent` (P2/§4.9) — a perda que vale é a do vínculo material↔etapa | não bloqueia | manter P2; reavaliar só se o Gerente pedir perda por item |
| `P-B1-03` | novo | `422 cost.blocked` traz `message` genérico; a causa só aparece em `calculation_blockers` (achado `H01-F02`) | não bloqueia | o B1 **preserva** o formato atual; melhoria de mensagem seria mudança de L3 (fora do escopo) |
| `P-B1-04` | novo | D-2 cobre material com custo zero, **não** recurso com `fixed_setup_cost = 0.0000` — preparação pode custar zero sem bloqueio | não bloqueia | registrar; decisão de produto futura (não alterar R-16 no B1) |
| `P-B1-05` | novo | comentário da migration `2026_10_21_100400_*` afirma que `waste_percent` não entra na aritmética — **falso** (`I-04`) | não bloqueia | corrigir em revisão futura de comentário; **nada funcional** muda |
| `P-B1-06` | `B1-P02` | área em escala 4 pode perder precisão em peças pequenas (mm²) | não bloqueia | manter escala 4 (D-B1-08); se aparecer erro sistemático, nova decisão |
| `P-B1-07` | `B1-P03` | homologação **numérica** no dev depende de material custeado (`E-01`/D-2) | **bloqueia F7** | pedir `E-01` ao Gerente antes de F7 |
| `P-B1-08` | `B1-P04` | `TechnicalSheetCostService` continua **sem** endpoint comercial de escrita (por desenho) | não bloqueia | o B1 escreve só em tabelas próprias (`commercial_*`) |
| `P-B1-09` | `B1-P05` | o **conjunto de regras** aplicado não é versionado; histórico fica só no `AuditLogService` | **bloqueia F5** (§10.3) | decisão **D-B1-10** |
| `P-B1-10` | `B1-P06` | `BelongsToCompany` segue sem uso (herdado de `B0-P03`) — L2 usará `forCompany` explícito | não bloqueia | manter `forCompany`; não "consertar" o trait no B1 |
| `P-B1-11` | novo | **nenhum** parâmetro de precificação existe aprovado (DA-03: `DP-A`…`DP-F`, `DP-L`, `DP-M` do `GRAF-COM-01-B` R1) | **bloqueia F6** | decisão **D-B1-12**; F6 não começa sem política |
| `P-B1-12` | novo | `PricingPolicy` **não existe** no schema: sem migration, sem model, sem seeder | **bloqueia F6** | migration nova em `migrations-core` só em F6, após D-B1-12 |
| `P-B1-13` | **[R2]** | a R1 indicava **duas** fases para os hashes: §10 dizia **F5** (`preview` + snapshot `+ hashes`) e §13.4/§13.10/§19 contavam `T-HS-01…03` em **F4** | não bloqueia | a R2 fixou **F4** para implementar e **F5** para persistir, com critério em §6.3.1; **ratificação do Gerente** na homologação — se preferir F5, mudam apenas §6.3.1, §10 e §10.1 |

| `P-B1-14` | **[R5]** | a **tela** de configuração do item não existe: o `UX-01` previa ponte no Catálogo e a R5 decidiu que o uso é **dentro do processo comercial** (§5.2.2, `I-25`) | **bloqueia o frontend da configuração** (não bloqueia B2 nem a API) | construir só **depois** de B2, consumindo `CB1-E02`/`CB1-E03`/`CB1-E04`/`CB1-E06`/`CB1-E07`/`CB1-E08`/`CB1-E11`; **nenhum** ponto de entrada no Catálogo |
| `P-B1-15` | **[R6]** = **`R6-S01`** | **ENCERRADA na R6.1** — a escrita com referência **inexistente ou de outra empresa** (`technical_sheet_version_id`, `value_material_id`, `value_resource_id`) responde `404` `configuration.reference_not_found` (§8.2 linha 18 / §11.1 / §17.5) | **não bloqueia** (era texto de erro, não desenho) | **decisão do Gerente, aplicada**: código próprio com resposta **indistinguível** entre referência inexistente e estrangeira; `T-RL-14` reescrito (§13.4) e STOP 16 (§15.4) delimita o sujeito |
| `P-B1-16` | **[R6]** | `CB1-E10` só é **operável pela tela** com `CB1-E09` (listagem de regras) e `CB1-E11` (ativar/inativar): sem elas o gestor cria regra e não a vê nem a desliga | não bloqueia a **F4**; **bloqueia a tela do gestor (B2)** | implementar `CB1-E09`/`CB1-E11` na própria F4 ou declarar B2 dependente delas (§5.6.8) |
| `P-B1-17` | **[R6.2]** duas dívidas de **código** que a matriz de §5.6.6 revelou, ambas na F4: **(a)** o docblock `[LIMITE DECLARADO]` de `ItemCostRuleService:424-429` declara “§5.6.6 pede insumo **e usado pela versão** … a divergência está registrada no relatório da fase” — depois da R6.2 **não existe divergência** a declarar, e o comentário passa a descrever um contrato que não é mais o vigente; **(b)** `remove_resource` **sem** `value_resource_id` é aceito na escrita e recusado na avaliação (achado `A-1`, §17.6) | **não bloqueia** a homologação desta errata (é texto e validação de escrita, não desenho de `CB1-E10`); **bloqueia** o fechamento da conformidade da F4 | corrigir (a) como **texto** (sem comportamento): o comentário passa a citar a matriz `R6.2`; e (b) acrescentando `case EFFECT_REMOVE_RESOURCE` em `CostRuleValidator::assertEffectValues` exigindo o campo, espelhando `add_resource`. (b) traz **uma** linha nova de matriz (`T-RL-16`), levando a F4 a **20** e o total a **69** — contagem declarada aqui para não mudar por omissão |

**[INFERÊNCIA]** **Cinco** pendências bloqueiam fase ou homologação — `P-B1-01` (efeito `add_stage`), `P-B1-09` (**F5**), `P-B1-11`/`P-B1-12` (**F6**) e `P-B1-07` (**F7**) — e as **onze** restantes são observações que devem sobreviver à implementação sem virar bloqueio silencioso. **[R2]** Nenhuma delas bloqueia **F1–F4** (§10.3): o bloqueio é por contrato de fase, não integral. **[R5]** `P-B1-14` é a única acrescentada nesta revisão e restringe **interface**, não contrato: a API de F3 já está entregue e testada. **[R6]** As duas acrescentadas na R6 são delegações explícitas ao Gerente e **não** ampliam o bloqueio de F3/F4: `P-B1-16` é dependência de **tela** (`CB1-E09`/`CB1-E11`), não de contrato — a §5.6 foi escrita para ser implementável **sem** elas. **[R6.1]** `P-B1-15` (`R6-S01`) está **encerrada**: o Gerente respondeu com código próprio (`configuration.reference_not_found`), a resposta foi propagada (§5.6.6/§8.2/§8.6/§11.1/§11.3/§13.4/§19) e **não resta** pendência de contrato na superfície de `CB1-E10` — o registro passa a ter **quinze** pendências vivas (`P-B1-01`…`P-B1-14`, `P-B1-16`), com `P-B1-15` mantida na lista apenas para rastreabilidade histórica. **[R6.2]** `P-B1-17` é acrescentada e o registro passa a **dezesseis** pendências vivas (`P-B1-01`…`P-B1-14`, `P-B1-16`, `P-B1-17`); a contagem de **bloqueios** não muda — continuam **cinco** —, porque as duas dívidas de `P-B1-17` são de texto e de validação de escrita, não de desenho do contrato.

## 19. Sequência de implementação

**[R2]** A coluna “Pré-requisito” abaixo é a forma resumida do **gate único de §10.3**; se houver divergência, **vale §10.3**.

| Fase | Entrega | Pré-requisito | Gate de saída |
| --- | --- | --- | --- |
| **F1** | núcleo aritmético compartilhado em L3 + `TechnicalSheetCostComposition` | **homologação desta R4** + **autorização específica** do Gerente (§10.3) | T-EQ-01…05 **verdes** + regressão T-RG sem asserção alterada; **zero** código comercial |
| **F2** | migrations de L2 (`commercial_*`) em `migrations-core` | F1 verde + **autorização específica** | `php artisan migrate` limpo + `down()` testado |
| **F3** | configuração do item (serviços, requests, rotas, permissões) | F2 verde + **autorização específica** | `T-CF-01`…`T-CF-08` + testes de permissão; `D-B1-07` por **migration de provisionamento** (mecanismo **R-1**), **não** por `CoreModuleSeeder` |
| **F4** | regras declarativas + **núcleo de hash** (`composition_hash`/`cost_hash`, §6.3.1) + **superfície HTTP de `CB1-E10`** (`D-0`…`D-9`, §5.6) | F3 verde + **autorização específica**; `D-B1-11` **apenas** para o efeito `add_stage`; *(a condição `R6-S01` respondida foi **cumprida na R6.1** — `configuration.reference_not_found`, §17.5)* | T-RL + T-HS + **`T-CF-09`** (R5) + **`T-RL-09`…`T-RL-14`** (R6/R6.1, com `T-RL-14` cobrindo `404 reference_not_found` **e** `422 rule_target_foreign`); `409` de conflito **só na avaliação** (§4.13.2) |
| **F5** | preview e snapshot de custo (**persistência dos hashes** + `drift`) | F4 verde + **autorização específica** + **`D-B1-10` aprovada** | T-PV + T-SN; `copy` com revalidação |
| **F6** | **mecanismo** de precificação | **`D-B1-12` aprovada + política comercial aplicável aprovada** + **autorização específica** | T-PZ-01…09; nenhum literal monetário no serviço |
| **F7** | homologação em navegador | **fases anteriores concluídas + evidências + homologação** + `P-B1-07` (`E-01`) + **autorização específica** | T-HM (5 verificações) + suíte completa verde |

**[FATO]** Nenhuma fase pode inverter a ordem: F1 é a prova que autoriza as demais (se a equivalência falhar, todo o resto herda o erro). **[R2]** F1–F4 não dependem de nenhuma decisão pendente; **F5** depende de `D-B1-10`, o **efeito `add_stage`** depende de `D-B1-11` e **F6** depende de `D-B1-12` + política aprovada — logo F5, F6 e F7 podem ficar pendentes sem travar F1–F4 (§10.3).

**[R6] O que a R6 acrescentou à F4.** A F4 passa a entregar, na mesma fase, a **superfície HTTP de `CB1-E10`** (`POST`/`PUT /api/v1/commercial/cost-rules[/{id}]`, §5.6) — não é fase nova nem escopo novo: `CB1-E10` sempre foi da F4 (§5.2); o que faltava era o **contrato** de como escrevê-la. O gate pedia **`R6-S01` respondida** (`P-B1-15`), que a R6 registrou como condição de **contrato de erro**, não de desenho. `CB1-E09` (listagem) e `CB1-E11` (ativar/inativar) **não** entram na F4 por esta revisão — ficam em `P-B1-16`, como dependência declarada da **tela** (B2).

**[R6.1] A condição de contrato da F4 está cumprida.** O Gerente respondeu `R6-S01` com **`configuration.reference_not_found`** (**404**, L2, §11.1; registro em §17.5), e a R6.1 propagou a decisão para §5.6.6, §8.2 (linha 18), §8.6, §11.3 e §13.4. Para a F4 isso significa **uma** obrigação nova de implementação — emitir o `code` na checagem de referência e **não** distinguir referência inexistente de referência estrangeira (`D-6`) —, travada por `T-RL-14`. Nada mais muda na fase: nenhum requisito novo, nenhum endpoint novo, nenhuma permissão nova, nenhuma migration nova além das já previstas em F2. A F4 **continua dependendo de autorização específica** do Gerente (§10.3); o que deixou de existir é a pendência de contrato que a R6 havia devolvido.

**[R6.2] A superfície já foi entregue; a F4 não ganha requisito novo.** A `F4-HTTP-02` implementou `POST`/`PUT /api/v1/commercial/cost-rules[/{id}]` com `T-RL-09`…`T-RL-14` verdes e deixou **um** desvio declarado (`P01`, §17.6). A R6.2 o encerra **no contrato**, sem alterar código: do lado da F4 restam (i) `T-RL-15` (§13.4), que trava a matriz de §5.6.6, e (ii) as duas dívidas de `P-B1-17` (§18) — comentário desatualizado em `ItemCostRuleService:424-429` e `remove_resource` sem valor obrigatório na escrita. Nenhum endpoint, permissão, migration ou decisão `D-0`…`D-9` é acrescentado; `CB1-E09`/`CB1-E11` continuam fora da fase (`P-B1-16`).

## 20. Critérios de aceite

### 20.1 Aceite **desta revisão** (documento)

| # | Critério | Como é verificado |
| --- | --- | --- |
| 1 | `D-B1-01…12` aparecem com **status** explícito (9 aprovadas, 3 pendentes) | §16.1 + contagem por `grep` |
| 2 | precificação está no escopo como **mecanismo**, sem nenhum parâmetro presumido | §4.12 + §7.1 + `T-PZ-01/02` |
| 3 | existe **um único** código externo para referência não resolvida | 0 ocorrências como código **ativo**; as **3** menções restantes são registro histórico da correção (§2.4, §4.13.1, §17 `I-02`) |
| 4 | `reference_unresolved` aparece em catálogo, seção de uniformidade, matriz e testes | §4.13.1, §11.1, §13.6 |
| 5 | `waste_percent` descrito como **aplicado**, com evidência de código | §4.3.1 (citação `:448-450`) |
| 6 | `add_stage` tem efeito **desabilitado** declarado e lacuna registrada | §3.5.1, §4.8, §18 (`P-B1-01`) |
| 7 | matriz de testes fecha em **61** linhas (56 novos + 5 regressões) — **[R6]** passou a **67** (62 novos + 5 regressões), ver critério 24 | soma de §13.10 |
| 8 | pendências em **registro único**, com mapeamento dos IDs da R0 | §18 |
| 9 | sequência F1→F7 com gate de saída e pré-requisito por fase | §19 |
| 10 | consistência com `GRAF-COM-B1-DIAG-01` (arquivos, DTOs, contagens de teste, códigos) | conferência item a item |
| 11 | nenhuma decisão nova inventada; nenhuma decisão aprovada reaberta | §16.2 × §15.2 |
| 12 | declaração explícita de ausência de implementação | §21 |
| **13** | **[R2]** gate de implementação **uniforme**: §0, §10 (`§10.3`), §14.3, §15.2, §15.5, §15.6, §19 e §21 dizem a mesma coisa — nenhuma afirmação vigente de bloqueio integral da implementação | conferência `grep`/`sed` dos 8 pontos × §10.3; as únicas menções que restam a bloqueio integral são **negações explícitas** (§10.3 regra 3, §20.1 e §21) |
| **14** | **[R2]** sequência com **sete** fases (F1–F7) em todas as menções, sem nenhuma referência vigente a “seis fases” | §10 e §19 com 7 fases cada; `grep` por “seis fases” = **3** menções, todas **histórico** da correção (§0.6, §10 e esta linha) |
| **15** | **[R2]** `composition_hash` e `cost_hash` com **fase única** declarada (implementação **F4**; persistência **F5**) e coerente entre §6.3.1, §10, §10.1, §13.4, §13.10, §16.1 e §19; divergência da R1 registrada | §6.3.1 + `P-B1-13` (§18) |
| **16** | **[R2]** `D-B1-10`, `D-B1-11` e `D-B1-12` permanecem **pendentes**, sem nenhum parâmetro de precificação acrescentado | §15.2, §16.1, §18; §4.12/§7.3 sem valor novo |
| **17** | **[R5]** o envelope de configuração de §5.3 bate **campo a campo** com o `QuoteItemConfigurationPresenter` (medidas planas em `data`, `catalog_item_attribute_id`, sem objeto `measures` e sem `attribute_id`) | conferência §5.3 × presenter × asserções de `ItemConfigurationHttpTest`; `grep` por `measures`/`attribute_id` em §5.3 = **0** |
| **18** | **[R5]** os **onze** endpoints de §5.2 têm série própria (`CB1-E01`…`CB1-E11`) e **cada** um o rótulo histórico correspondente; `CB1-16` está **vago** e `CB1-17` resolve para `CB1-E08` | tabela de §5.2 (11 linhas + coluna “Rótulo histórico”) + §1.2 (`D05`) + §4.11 item 4 |
| **19** | **[R5]** `GET /commercial/configurations` está documentado com filtros, paginação, ordenação, envelope e escopo de empresa iguais aos do código | §5.2.1 × `ItemConfigurationController@index`/`ItemConfigurationIndexRequest`/`ItemConfigurationService::paginate` |
| **20** | **[R5]** `T-CF-09` é cobrado **no gate da F4** e **não** no da F3, sem alterar o total da matriz (**61** na R5; **67** na R6 — critério 24) nem a contagem de testes novos (**56** na R5; **62** na R6) | §13.3, §13.4, §13.10, §19; soma de §13.10 = 8 + 18 + 10 + 11 + 9 + 6 + 5 = **67** |
| **21** | **[R5]** o uso da configuração está decidido **dentro do processo comercial**, com proibição explícita de ponto de entrada no Catálogo, e o frontend da configuração registrado como pendência (`P-B1-14`) | §5.2.2 + §18 (`P-B1-14`) + §17.3 (`I-25`) |
| **22** | **[R5]** nenhuma alteração funcional foi introduzida: nenhum requisito `CB1-01…CB1-15` mudou de significado, nenhum código/migration/teste foi tocado | §17.3 (tabela “o que a R5 não fez”) + status Git da entrega |
| **23** | **[R6]** `CB1-E10` tem **contrato completo** em §5.6: escopo, autoridade, payload/whitelist, `PUT` integral, transação do pivot, `is_active` fora da superfície, escrita × cálculo, ausência de `409` no cadastro, dependências e sequência | §5.6 (§5.6.0…§5.6.9) — conferência de que **cada** das dez lacunas `D-0`…`D-9` aparece resolvida ou devolvida ao Gerente |
| **24** | **[R6]** as nove lacunas fechadas têm **teste que as trava**; a décima (`D-6`) está registrada como STOP com o desenho preservado — **[R6.1] a décima também passou a ter teste**, porque o código que faltava foi criado (`configuration.reference_not_found`) | §13.4 (`T-RL-09`…`T-RL-14`) + §15.2.1 + §17.5 |
| **25** | **[R6]** `configuration.rule_not_found` (**404**) está no catálogo e na §11.1 e **não** se confunde com `configuration.not_found` (configuração ≠ regra) | §8.2 linha 17 + §11.1 + `T-RL-13` |
| **26** | **[R6]** `configuration.rule_conflict` aparece **exclusivamente** como erro de **avaliação** — nenhuma seção vigente afirma que o cadastro responde `409` | `grep` por `rule_conflict` nas §4.6, §4.13.2, §5.6.7, §8.2, §11.1, §11.3, §19; conferência com `ItemCostEffectApplier::assertNoConflict` |
| **27** | **[R6]** as três contradições do relatório `F4-HTTP-01` estão corrigidas, cada uma com a **decisão de contrato** correspondente | §17.4 (`C-1` → §5.6.6/`D-5`; `C-2` → §17.4; `C-3` → §5.6.7/`D-7`) |
| **28** | **[R6]** nenhuma fase mudou de lugar, nenhuma permissão nova foi criada e o TOTAL de testes só **cresceu** (61 → 67), com as seis linhas novas integralmente na F4 | §19 (F4) + §13.4/§13.10 + §8.5 (`commercial.cost_rules` já vinha de `D-B1-07`) |
| **29** | **[R6.1]** `configuration.reference_not_found` está em **§11.1** com HTTP `404`, camada **L2** e a mensagem exata **“Referência não encontrada.”**, e em **§8.2 linha 18** com a **mesma string** e o **mesmo HTTP** (`404`) — a camada L2 é declarada em §11.1, única fonte do catálogo | `grep -n 'reference_not_found'` → §0, §5.6.6, §8.2, §8.6, §11.1, §11.3, §13.4, §17.5, §18, §19, §20.1, §21; conferência de string/HTTP entre §8.2 e §11.1 |
| **30** | **[R6.1]** referência **inexistente** e referência de **outra empresa** produzem resposta **indistinguível** (mesmo `code`, mesmo HTTP, mesma `message`, mesma âncora em `errors`, nenhum id ecoado) e o `code` **não** é usado para a regra por `{id}` nem para o alvo estrutural | §5.6.6 (`D-6`) + §11.1 (tabela de aplicação/fronteira) + §11.3 + `T-RL-14` (§13.4) + STOP 16 (§15.4) |
| **31** | **[R6.1]** `R6-S01`/`P-B1-15` estão **encerradas** e a matriz de testes **não** mudou de contagem (`T-RL-14` reescrito: 67 linhas / 62 testes novos / 18 na F4) | §17.5 + §18 (`P-B1-15`) + §13.4/§13.10 + §19 (F4) |
| **32** | **[R6.2]** §5.6.6 **não** exige mais do insumo de valor (`value_material_id`/`value_resource_id`) que ele seja “**usado pela versão**”: a linha 1552 foi reescrita, a matriz por `effect_type` cobre os **oito** efeitos ativos + `add_stage` desabilitado + o vocabulário, e cada linha cita o trecho do motor que a sustenta | §5.6.6 (tabela + `[DECISÃO — R6.2]` + `[FATO]`/`[INFERÊNCIA]`) + §17.6 (`R6.2-1`…`R6.2-4`); `grep -c 'usado pela versão'` → **9** ocorrências, **todas** citando-a como **retirada/histórica** (cabeçalho, §5.6.6, §17.6, `P-B1-17`); **nenhuma** célula de contrato a prescreve |
| **33** | **[R6.2]** a correção **não reabre** `D-0`…`D-9` e **não** muda `code`, HTTP, camada, `message` nem âncora de `errors`: `D-6` continua `404 configuration.reference_not_found` e `D-5` continua `422 configuration.rule_target_foreign`; §8.2 linha 18 e §11.1 foram ajustadas na **mesma** direção | §5.6.6 + §8.2 (linha 18) + §11.1 (aplicação/estado) + §17.6 (`R6.2-1`) + §20.3 |
| **34** | **[R6.2]** a errata **não** altera comportamento: `git status --porcelain backend` não muda, `T-RL-15` é a **única** linha nova de matriz (F4 18 → **19**, total 67 → **68**) e `P-B1-17` é a **única** pendência nova (quinze → **dezesseis** vivas, **cinco** bloqueios inalterados) | §13.4/§13.10 + §18 + §21 + `git status` da fase (§20.3) |

### 20.2 Aceite da **implementação** (quando as fases rodarem)

O aceite da implementação **não** é uma opinião: é a matriz de §13 executada — **68 linhas** (61 até a R5 + as seis `T-RL-09`…`T-RL-14` da R6 + `T-RL-15` da R6.2), sendo 63 testes novos e 5 regressões reexecutadas **sem alterar asserção** (`D-B1-02`), mais 5 verificações de navegador (`T-HM`). Se uma linha for removida para "ficar verde", o aceite falha por definição (§15.4 STOP 2/3).

### 20.3 Aceite documental da **R6.2** — o que foi **medido**, não afirmado

| # | Verificação | Medição | Resultado |
| --- | --- | --- | --- |
| **1** | nenhum arquivo de **código** tocado | `git status --porcelain backend` | **9** entradas, **todas herdadas** de `GRAF-COM-B1-F4-HTTP-02`: `M` em `Routes/api.php`, `Support/ItemCostCodes.php` e `tests/Feature/ItemConfigurationServiceTest.php`; `??` em `Controllers/ItemCostRuleController.php`, `Presenters/ItemCostRulePresenter.php`, `Requests/StoreItemCostRuleRequest.php`, `Requests/UpdateItemCostRuleRequest.php`, `Services/ItemCostRuleService.php` e `tests/Feature/ItemCostRuleHttpTest.php`. **Zero** criadas ou alteradas por esta revisão |
| **2** | nenhum arquivo de **frontend** tocado | `git status --porcelain frontend` | **18** entradas, **todas herdadas** (fichas técnicas R13 F2/F3 e super-agent) |
| **3** | único arquivo de produto alterado | `git status --porcelain docs/reports` | `M docs/reports/GRAF-COM-B1-ARQ-02.md` (esta errata) + o relatório **novo** da fase |
| **4** | o motor **exige** o insumo onde a matriz diz que exige | leitura de `ItemCostEffectApplier` | `replace_material` `:332-335`; `add_resource` `:551-554` (campo) e `:589-599` (anexa com `sourceLinkId = null`); `remove_resource` `:620-624`; `add_stage` fora do vocabulário ativo (`CostRuleVocabulary:82`) |
| **5** | a escrita **não** exige presença na composição | `ItemCostRuleService:435-464` | confere `Material::where('company_id', …)` e `ProductiveResource::where('company_id', …)` para o **insumo de valor**; a pertença à composição só é checada para o **alvo estrutural** (`:400-434`, `D-5`) |
| **6** | “usado pela versão” deixou de ser exigência | `grep -c 'usado pela versão'` | **9** ocorrências, **todas** citando-a como retirada/histórica (cabeçalho, §5.6.6 com a marca de retirada, §17.6 e `P-B1-17`); **nenhuma** célula de contrato a prescreve |
| **7** | contagens internas coerentes entre si | `grep -n 'T-RL-15'` e `'P-B1-17'` | `T-RL-15` aparece em §13.4, §13.10, §17.6 e §20.1; `P-B1-17` em §18, §17.6 e §20.1; **F4 = 19**, **total = 68**, **dezesseis** pendências vivas em **todos** os pontos que os citam — nenhum ponto ficou com a contagem anterior |
| **8** | nada foi executado | suítes, `php -l`, `tsc`, `next build`, migration, banco | **não houve** (§21): nenhum artefato executável mudou, logo não havia o que validar além da leitura do contrato contra o código, registrada nas linhas 4–6 acima |

**[FATO]** `HEAD` = `544200d` (`refactor(commercial): isolate cost rules from technical engine (GRAF-GIT-12)`), branch `main`. A revisão **não** fez commit, push nem deploy, e não há artefato de evidência a versionar além dos dois arquivos de `docs/reports/` citados na linha 3.



## 21. Declaração de ausência de implementação

Esta revisão é **exclusivamente documental** e não implementa nada: corrige, no contrato, uma exigência de §5.6.6 que a superfície HTTP já entrega de **outro** modo. Nenhum endpoint, campo, tabela, permissão, `code`, HTTP, mensagem, fórmula, portão ou fase nasce da **R6.2**; o que existe é **texto** — a linha 1552 reescrita, a matriz por `effect_type`, o registro de §17.6, a pendência `P-B1-17` e o aceite documental de §20.3. O motor (`ItemCostEffectApplier`), o validador de escrita (`CostRuleValidator`), o serviço HTTP (`ItemCostRuleService`) e o vocabulário (`CostRuleVocabulary`) foram **lidos**, não alterados.

| Item | Estado |
| --- | --- |
| Arquivos de produto alterados (`backend/`, `frontend/`) | **nenhum** |
| Migrations criadas | **nenhuma** |
| Dependências novas | **nenhuma** |
| Seeder, rota, permissão ou model criado | **nenhum** |
| Build, suíte ou roteiro executado | **nenhum** (entrega documental) |
| Commit, push ou deploy | **nenhum** |
| Arquivo entregue | `docs/reports/GRAF-COM-B1-ARQ-02.md` (**R6.2**) + `docs/reports/GRAF-COM-B1-ARQ-02-R6.2-relatorio.md` (**relatório da R6.2**) |

**[FATO]** Esta revisão é **exclusivamente documental**: altera um único arquivo Markdown. Nada de `backend/` ou `frontend/` foi tocado, portanto não existe build, suíte, migration ou homologação a executar — e nada do que já estava verde pode ter regredido por causa dela. A implementação do **B1 não foi iniciada**; **F1** só começa após a homologação desta **R6.1** **e** a autorização específica do Gerente, e as dependências de **F5** (`D-B1-10`), do efeito `add_stage` (`D-B1-11`) e de **F6** (`D-B1-12` + política aprovada) estão em §10.3 — **não** há bloqueio integral da implementação.

**[FATO — R6.1]** A R6.1 acrescenta **um** código ao catálogo de L2 (`configuration.reference_not_found`, §11.1) e **uma** linha à validação de §8.2 (linha 18), com a **mesma string**, o mesmo HTTP (`404`) e a mesma camada (L2) nos dois pontos. Nenhum código de §11.1/§11.2 foi renomeado ou removido; `configuration.item_not_found`, `configuration.rule_not_found` (`D-2`) e `configuration.rule_target_foreign` (`D-5`) permanecem intactos e com o mesmo sujeito. Nenhuma decisão de §15.2/§16 foi reaberta e nenhuma contagem de §13.10 mudou (`T-RL-14` reescrito, não acrescentado). O que **fica** para a **F4**, sem bloquear esta revisão nem a homologação: (a) criar a constante em `ItemCostCodes` (§5.6.9) e emiti-la na checagem de referência, com resposta **idêntica** para inexistente e estrangeira; (b) executar `T-RL-14` na forma reescrita (§13.4); (c) manter `CB1-E09`/`CB1-E11` fora da fase, como dependência de tela (`P-B1-16`).

**[FATO — R6.2]** A R6.2 **não** acrescenta código ao catálogo nem linha à validação: remove de §5.6.6 a exigência de que o insumo de valor seja “usado pela versão”, substituindo-a pela **matriz por `effect_type`** (§5.6.6) e pela resposta formal ao `P01` da F4-HTTP-02 (§17.6). O que ela **deixa** para a F4, sem bloquear a homologação desta errata: (i) executar `T-RL-15` (§13.4), a única linha nova de matriz; (ii) as duas dívidas de `P-B1-17` (§18) — comentário `[LIMITE DECLARADO]` desatualizado em `ItemCostRuleService:424-429` e `remove_resource` aceito na escrita **sem** `value_resource_id` e recusado na avaliação (achado `A-1`), cuja correção acrescenta `T-RL-16` (F4 20 / total 69). `P-B1-15`/`R6-S01` **permanecem encerradas** e nenhuma decisão `D-0`…`D-9` é reaberta.

**[FATO — R3]** A R3 registra que as migrations **M-A**/**M-B** e o runbook operacional existem **fora** deste documento (entregues em `GRAF-COM-B1-F3` e `GRAF-COM-B1-F3-SC`); citá-los aqui **não** transfere implementação para esta especificação: o único arquivo desta revisão continua sendo este `.md`.

**[FATO — R4]** A R4 acrescenta **um** código ao catálogo (§11.1) e **uma** linha à matriz de validação de L2 (§8.2), com a **mesma string**, o mesmo HTTP (`422`) e a mesma camada (L2); a mensagem pt-BR é a aprovada pela SPEC `GRAF-COM-B1-F3-CF-02A`. Nenhum código de §11.1/§11.2 foi renomeado ou removido, nenhuma conversão HTTP de L3 mudou e nenhuma decisão de §15.2/§16 foi reaberta. O que **fica** para a fase `F3-CF`, sem bloquear esta revisão: (a) criar `ItemCostCodes` com a constante do código novo (`F3-CF-02-P06`); (b) acrescentar o caso de teste *item com 2+ versões ativas* em §13.3 quando a matriz for aberta (§17.2, item 3); (c) decidir o critério de `/options` para item ambíguo (`F3-CF-02-P03`), que **não** é alterado por esta revisão.

**[FATO — R5]** A R5 **não** acrescenta código, teste ou requisito: reescreve **§5.3** (envelope real de configuração), **§5.2** (série `CB1-E*` + rótulos históricos), cria **§5.2.1** (listagem já existente) e **§5.2.2** (decisão de UX), **move** `T-CF-09` de §13.3 para §13.4 e atualiza as contagens/gates (§13.10, §19) e os critérios de aceite (§20.1, 17–22). O total da matriz continua **61** linhas e **56** testes novos; `D-B1-01`…`D-B1-12` e as pendências `P-B1-01`…`P-B1-13` estão **intocadas**, com **uma** pendência nova (`P-B1-14`, frontend da configuração). Nada em `backend/` ou `frontend/` foi tocado, logo não há build, suíte, migration ou homologação a executar por causa desta revisão.

## Anexo A — Rastreabilidade de decisões anteriores

| Fonte | O que esta especificação respeita |
| --- | --- |
| `GRAF-BASE-04.B` (§5.3, R-05, R-16, D-5, DA-05, DA-07) | 15 códigos de aptidão, dimensão de unidades, versão ativa, variável descritiva |
| `GRAF-BASE-04.C1` (D-2, D-3, D-5) | custo zero bloqueia, `ceil(Q/BQ)`, 409 de versão não ativa |
| `GRAF-BASE-04.R13` (F1/F2/F3) | decomposição de preparação, `setup_cost_mode` |
| `GRAF-BASE-04.C1.H01` (H01-F02, E-01) | mensagem genérica do 422, homologação numérica pendente |
| `GRAF-COM-01-B` R1 (DA-03, DA-07, DA-08, B-13/B-14) | sem precificação presumida; autonomia A/B/C; registro × compromisso |
| `GRAF-COM-B0` (B0.1, B0.2, B0.3) | `origin` na auditoria, convenções de módulo, harness de isolamento |
| `GRAF-COM-02` | padrão de rotas, permissões, presenters e requests do Comercial |
| `GRAF-UX-03` (DP-01) | não acrescentar item de menu sem decisão |
| `GRAF-COM-B1-F4-HTTP-02` (`P01`) | superfície de `CB1-E10` entregue; desvio declarado em §5.6.6 **encerrado** pela R6.2 (§17.6) — a matriz passa a descrever o que a fase já faz |

## Anexo B — Índice de seções

| § | Título |
| --- | --- |
| 1 | Princípios e escopo do contrato |
| 2 | DTO de composição e fronteira com L3 |
| 3 | Extração do núcleo de cálculo (F1) |
| 4 | Configuração comercial e regras declarativas |
| 5 | Contrato HTTP do B1 |
| 6 | Snapshot de custo do item |
| 7 | Fronteira comercial (custo vem do motor, preço só com política) |
| 8 | Validação, erros e permissões |
| 9 | Estruturas de dados e migrations |
| 10 | Sequência de implementação |
| 11 | Catálogo de códigos de erro |
| 12 | Compatibilidade |
| 13 | Matriz de testes |
| 14 | Impacto e riscos |
| 15 | Registro de decisões e encerramento |
| 16 | Matriz de decisões (`D-B1-01`…`D-B1-12`) |
| 17 | Inconsistências da R0 corrigidas (`I-01`…`I-12`) — e, nas revisões seguintes, `I-13`…`I-17` ([R3] §17.1), `I-18`…`I-20` ([R4] §17.2), `I-21`…`I-25` ([R5] §17.3), `C-1`…`C-3` ([R6] §17.4), `R6.1-1`…`R6.1-6` ([R6.1] §17.5) e `R6.2-1`…`R6.2-6` ([R6.2] §17.6) |
| 18 | Pendências (`P-B1-01`…`P-B1-17`) |
| 19 | Sequência de implementação (F1…F7) |
| 20 | Critérios de aceite (revisão × implementação) |
| 21 | Declaração de ausência de implementação |

### Anexo B.1 — Subseções [R1]/[R2]/[R5]/[R6]/[R6.1]/[R6.2] acrescentadas ou reescritas

| Subseção | Natureza |
| --- | --- |
| §2.5.1 | unidades e precisão (`D-B1-08`) |
| §3.5.1 | suficiência de `add_stage` (15 códigos × modalidade de preparação) |
| §4.3.1 | quantidade comercial × peças × quantidade base × lotes + efeito real de `waste_percent` |
| §4.12 | mecanismo de precificação (contrato `PricingService`) |
| §4.13.1 | `composition.reference_unresolved` único |
| §4.13.2 | contrato de conflito `409` e do texto da mensagem |
| §4.13.3 | Super Agente sem privilégio irrestrito |
| §11.4 | correspondência com os códigos sugeridos no `DIAG-01` |
| §13.9 | F6 — testes de precificação (`T-PZ-01…09`) |
| §20.1/§20.2 | aceite da revisão × aceite da implementação |
| **§6.3.1** | **[R2]** fase de implementação dos hashes (`composition_hash`/`cost_hash` em F4, persistidos em F5) |
| **§10.3** | **[R2]** gate único de implementação e dependências por fase |
| **§5.2** | **[R5]** superfície HTTP com série própria `CB1-E01`…`CB1-E11` + coluna “Rótulo histórico” (`D05`) |
| **§5.2.1** | **[R5]** listagem `GET /commercial/configurations` — filtros, paginação, ordenação e envelope reais (`D04`) |
| **§5.2.2** | **[R5]** decisão de UX: configuração usada dentro do processo comercial, **sem** ponte no Catálogo (`I-25`) |
| **§5.3** | **[R5]** reescrita do envelope real de configuração (`D02`) |
| **§13.3 / §13.4 / §13.10 / §19** | **[R5]** `T-CF-09` no gate da **F4**, não da F3 (`D03`) |
| **§17.3** | **[R5]** rastreabilidade `I-21`…`I-25` e o que a revisão **não** fez |
| **§5.6** (+ §5.6.0…§5.6.9) | **[R6]** reescrita como contrato completo de `CB1-E10` — autoridade (`D-0`), payload e whitelist (`D-1`/`D-9`), `PUT` integral (`D-3`), pivot transacional (`D-4`), estado (`D-8`), escrita × cálculo (`D-5`/`D-6`/`D-7`), dependências e sequência |
| **§15.2.1** | **[R6]** consolidação das dez decisões `D-0`…`D-9` e registro do STOP `R6-S01` |
| **§17.4** | **[R6]** erratas `C-1`/`C-2`/`C-3` (pertença de alvo na escrita, `Request` da F4, conflito × escrita) |
| **§8.2 / §11.1 / §13.4 / §20.1** | **[R6]** `configuration.rule_not_found` (404), `T-RL-09`…`T-RL-14` e critérios 23–28 |
| **§11.1** | **[R6.1]** `configuration.reference_not_found` (**404**, L2) + tabela de aplicação, segurança multiempresa e fronteira de sujeito |
| **§8.2 (linha 18) / §8.6 / §11.3** | **[R6.1]** propagação do `404` de referência com resposta **indistinguível** entre inexistente e estrangeira |
| **§5.6.6** | **[R6.1]** `D-6` deixa de citar `R6-S01` e passa a citar o código; novo recorte **alvo** (`422 rule_target_foreign`) × **referência** (`404 reference_not_found`) |
| **§13.4 / §13.10** | **[R6.1]** `T-RL-14` **reescrito** (referência inexistente **e** estrangeira), com contagem **inalterada** (18 na F4 / 67 no total — contagem vigente após a R6.2: **19** na F4 / **68** no total, com `T-RL-15`) |
| **§17.5** | **[R6.1]** encerramento de `R6-S01` — `R6.1-1`…`R6.1-6` |
| **§10.3 / §15.4 / §18 / §19 / §20.1 / §21** | **[R6.1]** gate sem `R6-S01` pendente, STOP 14 reescrito + STOP 16 novo, `P-B1-15` encerrada, critérios 29–31 |
| **§5.6.6** | **[R6.2]** retirada da exigência “insumo **usado pela versão**” + matriz `effect_type` × alvo exigido × insumo de valor × o que o motor faz (`R6.2-1`/`R6.2-2`) |
| **§5.6.9 / §8.2 (linha 18) / §11.1** | **[R6.2]** propagação na **mesma** direção da matriz: nota de medição (constantes já existentes, **18** `code`) e catálogo sem exigência de presença na composição |
| **§13.4 / §13.10 / §19 / §20.2** | **[R6.2]** `T-RL-15` nova (F4 **19** / total **68**) e `[R6.2]` no gate da F4 |
| **§17.6** | **[R6.2]** resposta formal ao `P01` da F4-HTTP-02 — `R6.2-1`…`R6.2-6` + achado `A-1` (`remove_resource` sem valor na escrita) |
| **§18 / §20.1 / §20.3 / §21** | **[R6.2]** `P-B1-17` nova (dezesseis vivas), critérios 32–34, aceite **documental** medido e declaração de ausência atualizada |

