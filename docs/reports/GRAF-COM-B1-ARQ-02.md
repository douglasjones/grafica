# GRAF-COM-B1-ARQ-02 — CONTRATO DE INTEGRAÇÃO DO MOTOR DE CUSTOS COM OS ITENS COMERCIAIS

**Produto:** GPROS Gráfica · **Módulo:** Comercial (B1) × Fichas Técnicas (motor L3)
**SPEC de origem:** GRAF-COM-B1-ARQ-02 (contrato de integração L2 × L3), revisada por **GRAF-COM-B1-ARQ-03** (R1: escopo de precificação, consistência documental e governança), por **GRAF-COM-B1-ARQ-04** (R2: gate de implementação, dependências por fase, sequência F1–F7 e responsabilidade dos hashes), por **GRAF-COM-B1-F3-03** (R3: mecanismo **R-1** de criação dos escopos de permissão — migration, não seeder) e por **GRAF-COM-B1-F3-CF-02A** (R4: contrato de erro para item com mais de uma ficha técnica com versão ativa) e por **GRAF-COM-B1-R5** (R5: estabilização do contrato HTTP de configuração comercial — ratificação de `D02`, emenda de `D03`, errata de `D04` e higiene de identificadores `D05`) e por **GRAF-COM-B1-R6** (R6: consolidação das decisões `D-0`…`D-9` do relatório `GRAF-COM-B1-F4-HTTP-01` no contrato HTTP de regras de custo — `CB1-E10`) e por **GRAF-COM-B1-R6-FIX-01** (R6.1: encerramento do STOP `R6-S01`/`P-B1-15` com o código **`configuration.reference_not_found`** — 404, L2 —, com resposta indistinguível entre referência inexistente e de outra empresa) e por **GRAF-COM-B1-F4-CF-03** (R6.2: **matriz de validação por `effect_type`** — a segunda metade da linha 1552 de §5.6.6, “insumo **usado pela versão**”, é **retirada** do contrato, mantida apenas a pertença à **empresa**, porque `replace_material`/`add_resource` existem para trazer insumo que a composição **ainda não usa** e `remove_resource` trata a ausência como *no-op* legítimo; §13.4 ganha `T-RL-15` e §18 ganha `P-B1-17`) e por **GRAF-COM-B1-CORR-01** (R6.3: fechamento do contrato da superfície de regras depois da entrega — `CB1-E09`/`CB1-E11` passam de dependência a **contrato entregue**, `configuration.rule_code_duplicated` entra em §8.2/§11.1, `P-B1-17` é **encerrada** em código e a matriz ganha `T-RL-16`…`T-RL-25` e a guarda `DD-01` com `T-DD-01`…`T-DD-06`; registro em §17.7) e por **GRAF-COM-B1-ARQ-DEC-01** (R6.4: registro das **três decisões aprovadas pelo Gerente** — `P-B1-18` `snapshot`/`drift` com **exposição HTTP adiada para o B2**, `P-B1-19` `copy` × `preview` como **operações independentes** e `P-B1-20` **herança de permissões preservada** —, com as três pendências **encerradas**; registro em §17.8) e por **GRAF-COM-B1-F6-ARQ-R7-01** (R7: consolidação do contrato da **F6 — Precificação** em sete pontos — governança **humano × agente** com `D-F6-01`, arredondamento como **mecânica** com `D-F6-02`, **fórmula única**, seleção **exclusiva por id** da versão de política, **modelo de dados mínimo** (§9.7) e **superfície operacional mínima** (§5.7, `CB1-E12`…`CB1-E16`), canonicalização de `policy_hash`/`price_hash` (§6.3.2), catálogo de **seis** `pricing.*` (§11.5), separação dos entregáveis **F6-A (motor) × F6-B (configuração)** e gates **H1/H2/H3** (§19.1); registro em §17.9) e por **GRAF-COM-B1-C-UI-01-FIX-R8** (R8: **aplicação** da errata contratual `C-UI-01` — decisão **H-1**, aprovada pelo Gerente em **17-nov-2026** —, com as **nove** âncoras `A-1`…`A-9` aplicadas em §5.2.1 (complemento), §5.2.2 (substituição da decisão e das consequências, com `R-1`…`R-6`), §13.8 (`T-HM-01`), §18 (`P-B1-14` reescrita e **mantida aberta**) e §20.1 (critério **21**): a exceção é **uma única** ação contextual “Configurar” no item do Catálogo, o descarte de rascunho **não** a revoga e **nenhum** escopo, permissão, `route`, contrato `CB1-*`, fórmula, gate ou identificador histórico muda; registro em §17.10) e por **GRAF-COM-B2-DEV-07** (R9: **exposição HTTP do custo congelado** — `PC-1` do relatório `GRAF-COM-B2-DEV-06` aprovada e implementada —, com as **duas** rotas `CB1-E17`/`CB1-E18` em **§5.8**, o escopo **`commercial.pricing`** provisionado por migration para a operação de **preço** (DEV-08) e a matriz `T-PC-01`…`T-PC-10` em §13.11; `P-B1-18` fica **parcialmente cumprida** — `snapshot` exposto, `drift` ainda sem rota — e `PC-3 = A` (**custo não publica preço**) é a decisão que a rota respeita; registro em §17.11)
**Natureza desta entrega:** **especificação** — nenhum código, migration, dependência ou dado é alterado
**Data:** 11 de novembro de 2026

## 0. Controle do documento

| Campo | Valor |
| --- | --- |
| Documento | `docs/reports/GRAF-COM-B1-ARQ-02.md` |
| Revisão vigente | **R9** — **exposição HTTP do custo congelado** (SPEC `GRAF-COM-B2-DEV-07`), com **implementação já entregue** e **documentada depois do código**: rota `POST /api/v1/commercial/configurations/{id}/cost-snapshots` (**`CB1-E17`**, `201`) e rota `GET /api/v1/commercial/cost-snapshots/{id}` (**`CB1-E18`**, `200`), ambas sob `commercial.configurations` (`update` para congelar, `view` para ler) — é o **único** caminho HTTP da superfície de custo e ele **lê** o motor de L3, não o altera (§5.8). A revisão **(1)** transforma em **contrato** o que o `DEV-06` chamou de `PC-1` (leitura do `POST`/`GET` de snapshot), **(2)** registra `PC-2` com a opção **(a)** — escopo **dedicado `commercial.pricing`** provisionado por migration `2026_11_20_120000_*` (mecanismo **R-1**, três camadas, idempotente), **sem** rota de preço nesta fase: a rota de preço é o `DEV-08` e **não** é antecipada aqui, **(3)** registra `PC-3 = A` — **custo não publica preço**: nenhuma chave de preço no corpo, nenhuma escrita em `quote_item_price_snapshots` e `201`/`200` sem campo monetário de venda, **(4)** resolve as duas contradições apontadas pelo `DEV-06` — `C-1` (o snapshot **não** é recusa quando o motor bloqueia: `201` com `result`/`cost_hash`/`calculated_at` nulos, decisão `DEV-07-D01`) e `C-2` (o `POST` **congela** a versão `update` da configuração e **nunca** a altera), **(5)** registra as três limitações declaradas — `blockers` **não** são devolvidos (`DEV-07-P01`), `supersedes_id` **não** é aceito e o histórico é **append-only** (`DEV-07-P03`), e a leitura é **por id**, sem listagem —, e **(6)** acrescenta a matriz `T-PC-01`…`T-PC-10` (§13.11), que trava tudo isso em teste. **Nada** do contrato anterior muda: `CB1-E01`…`CB1-E16`, fórmulas, escalas, hashes, códigos de §11, gates e prazos F1–F7 seguem intactos, e `P-B1-18` passa a **parcialmente cumprida** (snapshot exposto; `drift` continua sem rota) — §17.11 |
| Revisão anterior | **R8** — **aplicação** da errata contratual **`C-UI-01`** (SPEC `GRAF-COM-B1-C-UI-01-FIX-R8`), **exclusivamente documental**: nenhum código, rota, migration, seeder, permissão, dependência, configuração ou dado é criado ou alterado. Ela consolida neste contrato a decisão **H-1**, aprovada pelo Gerente em **17-nov-2026**, e corrige a contradição entre §5.2.2 (proibição de **qualquer** ponto de entrada no Catálogo, R5) e §13.8 (`T-HM-01`/`T-HM-03` exigindo caminho comercial navegável): **(1) exceção nominal e posicional** — fica autorizada **uma única** ação contextual **“Configurar”**, no **item do Catálogo**, que **navega** para a tela de configuração daquele item, limitada por **seis** condições (`R-1` **sem menu**, `R-2` **sem aba**, `R-3` **sem lista/contador**, `R-4` **sem módulo**, `R-5` **sem permissão nova**, `R-6` **destino preservado**), sem área administrativa, sem `route` publicada e sem módulo independente (§5.2.2); **(2) destino definitivo intacto** — a configuração continua sendo usada **dentro do processo comercial**, no **item do orçamento (B2)**, e a ação é **ponte declarada**, nunca destino (§5.2.2, `R-6`); **(3) frontend liberado sob a exceção** — `P-B1-14` **deixa de bloquear** o frontend da configuração e passa a **limite de escopo**, permanecendo **aberta** porque o destino (**B2**) continua inexistente (§18); **(4) rascunho sem orçamento** — `D-UX-02` (`D-1`…`D-6`) permanece em vigor: a tela identifica o estado de rascunho, retoma pelas APIs existentes e **não** oferece descarte, expiração, arquivamento ou vínculo com orçamento (§5.2.2); **(5) gates compatibilizados, não encerrados** — `T-HM-01` passa a nomear a **ação autorizada** no passo de abertura do item e `T-HM-03` fica **intocado**; **ambos continuam abertos** até execução integrada real (§13.8); **(6) descarte × revogação** — a aprovação de endpoint HTTP de descarte **não** revoga a exceção e **nenhuma** revogação, exclusão de rascunhos ou mudança de navegação ocorre automaticamente (errata **R1**, §6.4); **(7) preservação** — escopos, permissões, `route = NULL`, contratos `CB1-E01`…`CB1-E16`, regras de custo/precificação/cálculo, isolamento multiempresa, estados e transições de configuração, `T-HM-02`…`T-HM-05`, gates **F7** e homologação **numérica** e **todos** os identificadores históricos ficam **inalterados**. A **R7**, herdada integralmente, é — consolidação do **contrato da F6 — Precificação** (SPEC `GRAF-COM-B1-F6-ARQ-R7-01`), **exclusivamente documental**: nenhum código, migration, rota executável, permissão provisionada ou teste novo. Ela fecha sete pontos que a F6 tinha como lacuna **de contrato**, sem presumir nenhum **número** (DA-03): **(1) governança** — `D-F6-01`, opção **B**: a escrita de política é **humana**, restrita ao gestor com `commercial.pricing_policies`, **auditada** (origem humana identificável) e **versionada** (cada alteração produz versão **imutável** nova); a **ferramenta de agente** é **categoria B** e fica **`deny`** enquanto não existir `AutonomyPolicy` + aprovação vinculada — **permissão não substitui aprovação** para agente (§7.4, §8.5, §15.2.2); **(2) arredondamento é mecânica** — `D-F6-02`: **HALF_UP, escala 2, uma única vez** sobre `totals.total`; `unit_price`/`commercial_unit_price` são **derivados e informativos** (6 casas); **nenhum** modo ou escala configurável (§4.12.2, §13.9); **(3) fórmula única** — `total_price = HALF_UP(snapshot.result.totals.total × (1 + markup_efetivo / 100), 2)`, com markup **padrão da empresa** substituível por **item**, override `0.0000` **válido**, ausência de markup **bloqueante** e markup **negativo proibido** (§4.12.2); **(4) política por id explícito** — só `pricing_policy_version_id`, **sem** `context_key`, vigência, canal ou "versão ativa" (§4.12.1); **(5) modelo e superfície** — §9.7 (M6–M9, precisões, FKs e isolamento **entre tabelas relacionadas**) e §5.7 (`CB1-E12`…`CB1-E16`: permissões, auditoria, validações e aceite); **(6) hashes** — canonicalização determinística de `policy_hash`/`price_hash` em §6.3.2, **sem** tocar `composition_hash` nem snapshots F5 (`P-B1-22`); **(7) erros, testes e gates** — **seis** códigos em §11.5 (com `pricing.quantity_mismatch` **inexistente**), `T-PZ-01…09` reescritos **sem alterar a contagem** (F6 = **9**; total **84**) e **três** gates distintos **H1/H2/H3** em §19.1, com a F6 **proibida** de ser declarada concluída apenas com H1. A **R6.4**, herdada integralmente, é — registro de **três decisões aprovadas pelo Gerente** (SPEC `GRAF-COM-B1-ARQ-DEC-01`), todas de **fechamento** e nenhuma de desenho novo: **(a) `P-B1-18`** — a **exposição HTTP** de `snapshot`/`drift` fica **adiada para o B2**: os serviços existentes são **preservados**, a B1 **não** cria endpoint de snapshot nem de `drift`, o **contrato HTTP** de `drift` será definido no **B2** e o adiamento **não** autoriza remover funcionalidade existente (§6.4, §17.8 `R6.4-1`); **(b) `P-B1-19`** — `POST /configurations/{id}/copy` (`CB1-E08`) e `POST /configurations/{id}/preview` (`CB1-E07`) permanecem **operações independentes**: o `copy` **copia e revalida** a configuração **sem** executar `preview` automaticamente e a resposta de `copy` **não** recebe campo adicional de prévia de custo (§5.2, §5.4, §17.8 `R6.4-2`); **(c) `P-B1-20`** — o comportamento de **herança de permissões** implementado na B1 é **preservado integralmente**, **inclusive para escopo nunca concedido explicitamente**, com os **testes existentes mantidos** e **nenhuma** alteração em regra de autorização, migration ou provisionamento; qualquer mudança futura exige **decisão contratual específica** (§8.5, §17.8 `R6.4-3`). As três pendências passam a **encerradas** em §18 (dezessete vivas → **quatorze**; **cinco** bloqueios inalterados) e **nenhuma** delas permanece como STOP. A **R6.3**, herdada integralmente, é — fechamento do **contrato da superfície de regras** depois da entrega (SPEC `GRAF-COM-B1-CORR-01`): (a) **`CB1-E09`** (`GET /api/v1/commercial/cost-rules`, filtros por item/versão, paginação com teto de `per_page`) e **`CB1-E11`** (`PATCH /api/v1/commercial/cost-rules/{id}/status`) deixam de ser **dependência declarada** e passam a **contrato entregue** (§5.6.8; `P-B1-16` **encerrada**), com permissão por operação — `view` na leitura, `update` no `PATCH` — e transição **idempotente** que **não** apaga a regra nem libera a precedência (§5.6.5); (b) **`configuration.rule_code_duplicated`** (**422**, L2, “Já existe regra com este código nesta versão do item.”) entra em **§8.2 (linha 19)** e **§11.1**, com âncora em `errors.code`, para fechar **`P04-F01`**: o índice `item_cost_effect_rules_company_item_version_code_unique` já garantia a unicidade, mas a violação subia como `500` com `SQLSTATE` no corpo, contra §8.1; (c) **`P-B1-17` encerrada** — o comentário `[LIMITE DECLARADO]` de `ItemCostRuleService` foi corrigido (texto) e `remove_resource` **sem** `value_resource_id` passou a ser recusado **na escrita** (`case EFFECT_REMOVE_RESOURCE` em `CostRuleValidator::assertEffectValues`), com `T-RL-16` verde; (d) **guarda `DD-01`** implementada em `CatalogItemService` (`assertOptionsNotReferenced`/`assertAttributesNotReferenced`, `422` antes do `DELETE`) e registrada no contrato em **§13.4.1** com `T-DD-01`…`T-DD-06`; (e) matriz de testes com **16** linhas novas — `T-RL-16`…`T-RL-25` (§13.4) e `T-DD-01`…`T-DD-06` (§13.4.1) —, §13.10 (F4 **19 → 29**, guarda **6**, total **68 → 84**, novos **63 → 79**), §19 (gate da F4), §20.1 (critérios 35–39), §21 e anexos; (f) **§17.7** novo com o registro `R6.3-1`…`R6.3-7`. As três lacunas de contrato que **não** foram fechadas — `drift` **sem rota** (`F5-P02`), resposta do `copy` **sem** prévia (`F5-P03`) e a política de herança de escopo nunca concedido (`R06-P03`) — ficam registradas em §18 (`P-B1-18`/`P-B1-19`/`P-B1-20`) com a decisão que as destrava, e **nenhuma** delas foi decidida por esta revisão. A **R6.2**, herdada integralmente, é — correção pontual da **R6.1** (SPEC GRAF-COM-B1-F4-CF-03): substitui, em **§5.6.6**, a dimensão “`value_material_id`/`value_resource_id` … **usado pela versão**” pela **matriz de validação por `effect_type`** (§5.6.6, matriz `R6.2`; registro em §17.6) — a escrita exige do **insumo de valor** apenas **existência na empresa** (`404 configuration.reference_not_found`, `D-6`), e a pertença à **composição** continua exigida **só** do **alvo estrutural** (`422 configuration.rule_target_foreign`, `D-5`). Motivo, medido no código: `replace_material` (`ItemCostEffectApplier:328-356`) troca o `material_id` de um vínculo existente e `add_resource` (`:589-599`) **anexa** recurso ausente — os dois existem para trazer insumo que a versão **ainda não usa** —, `remove_resource` (`:628-640`, docblock `:609`) é *no-op* quando o recurso não está na etapa, e o alvo persistido **não** é reconferido porque a composição pode ser reescrita depois do cadastro (`ItemCostRuleService:186-188`). Propagação: §5.6.6 (linha 1552 + matriz nova), §5.6.9 (etapa 4), §8.2 (linha 18), §11.1 (aplicação), §13.4 (`T-RL-15`), §13.10 (19 na F4 / **68** no total), §17.5 (nota de recorte), §17.6 (novo), §18 (`P-B1-17`), §19, §20.1 (critérios 32–34), §20.2, §21 e anexos. **Nenhum** arquivo de produto, teste, migration ou dependência foi tocado; nenhuma das decisões `D-0`…`D-9` é reaberta e o **código já implementa** a matriz (§17.6). A **R6.1**, herdada integralmente, é — correção pontual da **R6** (SPEC GRAF-COM-B1-R6-FIX-01): **encerra `R6-S01`** acrescentando ao catálogo L2 o código **`configuration.reference_not_found`** (**404**, mensagem “Referência não encontrada.”), aplicável a referência inexistente **ou** inacessível por isolamento multiempresa — versão técnica, material e recurso —, com resposta **idêntica** nos dois casos. Propagação: §5.6.2/§5.6.6 (tabela e decisão `D-6`), §8.2 (linha **18**), §8.6, §11.1, §11.3, `T-RL-14` reescrito (§13.4), §13.10, gate §10.3, STOP §15.4 (14), §15.2.1, §15.3, §15.5, §17.5 (novo), §18 (`P-B1-15` **encerrada**), §19, §20.1 (critérios 29–31), §21 e anexos. **Nenhuma** das dez decisões `D-0`…`D-9` é reaberta e **nenhuma** linha de código, migration ou dependência foi tocada. A **R6**, herdada integralmente, é — consolidação das decisões `D-0`…`D-9` do relatório `GRAF-COM-B1-F4-HTTP-01` no contrato HTTP de regras de custo (**`CB1-E10`**): §5.6 reescrita como contrato completo (payload, `PUT` integral, `option_ids` transacional, estado, validação de escrita × aplicabilidade de cálculo, envelope `201`/`200` e whitelist de chaves); `configuration.rule_not_found` (**404**) entra no catálogo (§8.2, §11.1) por **`D-2`**; `configuration.rule_conflict` é **reclassificado** como erro de **avaliação** — `D-7` (§4.6, §4.13.2, §8.2, §11.1, §11.3, §19); `D-0` fixa a autoridade (gestor humano escreve com auditoria; **agente** segue categoria **B** e, sem mecanismo de aprovação, fica **`deny`**); as contradições `C-1`/`C-2`/`C-3` são corrigidas (§17.4). **Um STOP** foi registrado na R6 (`R6-S01`, §15.2/§18) — o `404` de **referência** não resolvida na escrita (`technical_sheet_version_id`, `value_material_id`, `value_resource_id`) não tinha **código** no catálogo homologado — e **encerrado na R6.1** (§17.5), que o define como `configuration.reference_not_found`. **Nenhuma** linha de código, migration ou dependência |
| Revisões anteriores | **R7** — consolidação do contrato da **F6 — Precificação** (SPEC `GRAF-COM-B1-F6-ARQ-R7-01`, §17.9); **R6.4** — registro das decisões `P-B1-18`/`P-B1-19`/`P-B1-20` (§17.8); **R6.2** — correção pontual da **R6.1** (SPEC GRAF-COM-B1-F4-CF-03): matriz de validação por `effect_type` em §5.6.6, `T-RL-15`, `P-B1-17` e §17.6; **R6** — consolidação das decisões `D-0`…`D-9` no contrato de `CB1-E10` (§5.6 reescrita), com `configuration.rule_not_found` (§8.2/§11.1), a reclassificação de `configuration.rule_conflict` como erro de **avaliação** e as erratas `C-1`/`C-2`/`C-3` (§17.4) — o STOP `R6-S01` que ela devolveu foi **encerrado pela R6.1** (§17.5); **R5** — estabilização do contrato HTTP de configuração comercial (SPEC GRAF-COM-B1-R5): `D02` ratifica a forma **plana** das medidas (`width_m`/`height_m`/`area_m2` em `data`) e `choices[].catalog_item_attribute_id`; `D03` transfere `T-CF-09` ao gate da **F4**; `D04` documenta `GET /commercial/configurations` como listagem; `D05` fecha a numeração `CB1-*` (§17.3); **R4** — contrato de erro da ambiguidade de versão ativa (SPEC GRAF-COM-B1-F3-CF-02A): código aditivo `configuration.item_multiple_active_versions` (**422**, L2) em §8.2 e §11.1, **sem** seleção automática da versão técnica e **preservando** o mecanismo **R-1** da R3; **R3** — alinhamento ao mecanismo **R-1**: os escopos de permissão do B1 nascem por **migration de provisionamento** em `migrations-core`, não por `CoreModuleSeeder` (SPEC GRAF-COM-B1-F3-03); **R2** — gate de implementação, dependências por fase, sequência F1–F7 e responsabilidade dos hashes (SPEC GRAF-COM-B1-ARQ-04); **R1** — escopo de precificação do B1, consistência documental e governança (SPEC GRAF-COM-B1-ARQ-03, 4-nov-2026); **R0** — primeira emissão do contrato (3 de novembro de 2026) |
| Entrada | SPEC **GRAF-COM-B1-C-UI-01-FIX-R8** + `docs/reports/GRAF-COM-B1-C-UI-01-errata.md` (revisão **R1** — decisão **H-1** de 17-nov-2026, as **nove** âncoras `A-1`…`A-9` e a §6.4 corrigida) + **histórico:** SPEC **GRAF-COM-B1-F6-ARQ-R7-01** + R6.4 deste documento + `docs/reports/GRAF-COM-B1-F6-RECON-FINAL-01-relatorio.md` (reconciliação `FINAL-01`…`FINAL-04`) + `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` R1 (§7.9 e §8.3) + `docs/reports/GRAF-COM-B1-F6-UNIT-01-relatorio.md` (`ACH-01`/`F6U-P01`) + índice de código (§0.1); **histórico:** SPEC **GRAF-COM-B1-R6** + R5 deste documento + `docs/reports/GRAF-COM-B1-F4-HTTP-01-relatorio.md` (§10/§11 — as dez lacunas `D-0`…`D-9` e as três contradições `C-1`/`C-2`/`C-3`) + código real de `Modules/Commercial` (`CostRuleValidator` 1-722, `ItemCostEffectRule`, `ItemCostCodes`, `CostRuleVocabulary`, `ItemCostEffectApplier`, `Routes/api.php`) + `ItemConfigurationController`/`ItemConfigurationException` como padrão de envelope; base histórica: SPEC **GRAF-COM-B1-R5** + R4/R3/R2/R1/R0 deste documento + `docs/reports/GRAF-COM-B1-F3-CF-04A-relatorio.md` + `docs/reports/GRAF-COM-B1-UX-01-relatorio.md` + `docs/reports/GRAF-COM-B1-DIAG-01.md` + `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` **R1** (inclui §9.3, §7.9 e o registro **DP-A…DP-M**) |
| Saída | Contratos de composição, fluxo ponta a ponta, estruturas mínimas, validação/erros, compatibilidade, matriz de testes, impacto, riscos/pendências e sequência recomendada — com as decisões `D-B1-01`…`D-B1-09` incorporadas (§16), as inconsistências da R0 corrigidas (§17), o **gate único de implementação** (§10.3, R2), a **fase única dos hashes** (§6.3.1, R2), o envelope real de §5.3 e a listagem de §5.2 (R5) e, na **R6**, o **contrato completo de `CB1-E10`** (§5.6), o código `configuration.rule_not_found` (§8.2/§11.1), a **reclassificação** de `rule_conflict` (§4.6/§4.13.2/§11.3) e as correções `C-1`/`C-2`/`C-3` (§17.4), com os critérios de aceite 23–28 (§20.1) e, na **R6.1**, o código `configuration.reference_not_found` (§8.2 linha 18 / §11.1) que encerra `R6-S01`/`P-B1-15`, com `T-RL-14` cobrindo referência inexistente **e** estrangeira sob resposta indistinguível (§13.4), o registro em §17.5 e os critérios 29–31 (§20.1) e, na **R6.2**, a **matriz de validação por `effect_type`** (§5.6.6) que **retira** de `value_material_id`/`value_resource_id` a exigência “insumo usado pela versão” — mantida **apenas** a pertença à **empresa** —, com `T-RL-15` (§13.4), `P-B1-17` (§18) e os critérios 32–34 (§20.1) |
| Executado nesta rodada | **[R6]** leitura integral de `CostRuleValidator` (722 linhas), `ItemCostCodes` (22 constantes públicas = **16** códigos + 3 HTTP + 3 tabelas), `ItemCostEffectRule` (29 colunas), `CostRuleVocabulary` e `ItemCostEffectApplier` (conflict check em `:940-966`), confrontando cada uma das **dez** lacunas do relatório `F4-HTTP-01` com o código **real** e com as decisões do Gerente; `grep` de `cost-rules` em `Routes/api.php` = **0** (superfície inexistente) e no contrato (dispersão mapeada). Correção **somente** de prosa e tabelas — nenhuma alteração de código. A **R5** conferiu quatro pontos contra o código; a **R4** redigiu `I-18`…`I-20`; a **R3** redigiu `I-13`…`I-17`; a **R2** executou C1–C6; a **R1** leu código via CodeGraph. **[R6.2]** releitura dirigida de `ItemCostEffectApplier` (`replaceMaterial:328-356`, `addResource:547-604`, `removeResource:616-641`/docblock `:609`, `removeStage:653`), `CostRuleVocabulary` (`:82`, `:98-105`), `ItemCostRuleService` (`:186-188`, `:435-464`) e `ItemCostCodes` (**18** constantes de `code`), para decidir o destino da segunda metade de §5.6.6; nenhum arquivo de código foi escrito. **[R6.3]** verificação, no código que a `CORR-01` entregou, das quatro rotas (`Routes/api.php:150-200`), do catálogo de L2 (**19** constantes de `code`), do tradutor por nome de índice (`ItemCostRuleService::saveOrConflict`/`violatesIndex`) e da guarda `DD-01` (`CatalogItemService::assertOptionsNotReferenced`/`assertAttributesNotReferenced`), mais a matriz de §13.4/§13.4.1 e a suíte oficial de §20.4 — nenhuma linha de código escrita pela revisão |
| **NÃO executado nesta rodada** | Nenhum build, suíte, migration, seed, commit, push ou deploy. Nenhuma alteração de `backend/`, `frontend/`, migration ou dependência |
| Estado | **AGUARDANDO HOMOLOGAÇÃO DA ENGENHARIA (R9)** — *(histórico R6.4:)* `D-B1-01`…`D-B1-09` **aprovadas**; `D-B1-10`, `D-B1-11` e `D-B1-12` (§15.2) seguiam **pendentes** na R6.4 e **não** bloqueiam F1–F4 (§10.3). As decisões `D-0`…`D-9` estão **incorporadas** (§17.4) **integralmente**: o único ponto que a R6 devolveu ao Gerente como **`R6-S01`** foi **encerrado na R6.1** com `configuration.reference_not_found` (§17.5). **[R6.3] A superfície de regras está contratada sobre código entregue e medido** — `CB1-E10` (R6), `CB1-E09`/`CB1-E11` (§5.6.8) e a guarda `DD-01` (§13.4.1) descrevem o que a `CORR-01` executou, com `P-B1-16`/`P-B1-17` **encerradas** (§18); **[R6.4]** as três decisões que faltavam foram **aprovadas pelo Gerente** e estão **encerradas** (§17.8): `P-B1-18` (**`snapshot`/`drift`** com **exposição HTTP adiada ao B2**, serviços preservados), `P-B1-19` (**`copy` × `preview` independentes**) e `P-B1-20` (**herança de permissões preservada**); o registro de §18 fica em **quatorze** pendências vivas, com os **cinco** bloqueios inalterados. A **F5** (snapshot/hash) e o trabalho de frontend (FE-02/B2) continuam parados até a homologação desta revisão **e** a autorização específica da fase (§10.3). O desvio contratual que a **F4-HTTP** declarara como `P01` (“insumo usado pela versão”) foi **encerrado no contrato** na **R6.2** (§5.6.6/§17.6) e a `CORR-01` o cumpriu em código. **[R7]** O contrato da **F6** está fechado nos sete pontos da revisão vigente, com **dois entregáveis** (**F6-A motor** × **F6-B configuração operacional**) e **três gates** (**H1/H2/H3**, §19.1); `D-B1-12` passa a **homologada na opção (a)** (§15.2.2) e `P-B1-12` é **encerrada**, enquanto `P-B1-11` (o **valor** do markup) **continua aberta** e é o que impede **H2/H3**. A F6 **não** foi iniciada, nada executável mudou nesta revisão e o registro de §18 fica em **dezessete** pendências vivas, com **quatro** bloqueios (`P-B1-01`, `P-B1-07`, `P-B1-09`, `P-B1-11`). **[R8]** A contradição `C-UI-01` está **resolvida no contrato**: a §5.2.2 autoriza **uma única** ação contextual **“Configurar”** no **item do Catálogo**, sob as condições `R-1`…`R-6`, com o **destino (B2) preservado**; `P-B1-14` **deixa de bloquear** o frontend da configuração e **continua aberta** como **limite de escopo** (§18); `T-HM-01` é **compatibilizado** e o critério **21** **complementado** — `T-HM-01`/`T-HM-03` seguem **abertos** até execução integrada real, `P-B1-07` continua sendo o bloqueio da homologação **numérica** e **nada executável** mudou nesta revisão (registro em §17.10). **[R9]** A superfície de **custo congelado** está **entregue em código e em contrato**: `CB1-E17` (`POST …/configurations/{id}/cost-snapshots`, `201`) e `CB1-E18` (`GET …/cost-snapshots/{id}`, `200`) documentadas em **§5.8** sobre a implementação real (`CostSnapshotController`, `StoreCostSnapshotRequest`, `CostSnapshotPresenter`, `QuoteItemCostSnapshotService::find`), com a matriz `T-PC-01`…`T-PC-10` (§13.11) verde e os controles negativos `NC-1`…`NC-4` executados (as três primeiras reexecutadas no runner oficial e a quarta acrescentada na revisão final, §13.11); `P-B1-18` passa a **parcialmente cumprida** (o `snapshot` ganhou rota, o `drift` **não**) e **três** pendências novas entram em §18 — `P-B1-25` (`blockers` fora da resposta, `DEV-07-P01`), `P-B1-26` (`supersedes_id` recusado, histórico *append-only*, `DEV-07-P03`) e `P-B1-27`, que registra que o escopo `commercial.pricing` existe **provisionado e sem rota**: ele é pré-requisito do `DEV-08` e **não** autoriza nenhuma escrita de preço agora. A **F5** deixa de ser pré-requisito da leitura de custo — ela segue pendente apenas para `drift` e para a **persistência canônica** dos hashes (§6.3.1), que o `DEV-07` **não** reimplementou (reusa `QuoteItemCostSnapshotService`) |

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

**[R7]** A revisão de 11 de novembro de 2026 refez a descoberta para conferir os contratos de precificação **contra o código real**, com uma única consulta: `codegraph_explore` em `QuoteItemCostSnapshotService QuoteItemCostSnapshot CompositionHasher BcMath ItemCostCodes AuditLogService` (**60 símbolos / 5 arquivos**). O que ela fixou, e que a R7 usa como base de evidência:

| Fato medido no índice | Consequência na R7 |
| --- | --- |
| `compositionHash` com **4** chamadores e `hash` com **3**, **nenhum** de precificação (todos em `QuoteItemCostSnapshotService`/`TechnicalSheetCostService`) | `policy_hash`/`price_hash` **não podem** reusar a classe de custo para o payload de preço, mas **devem** reusar a **disciplina** de canonicalização (§6.3.2) |
| `AuditLogService::log(..., string $origin = self::ORIGIN_API)` com `origin` **no fim** da assinatura (B0.1) | a auditoria de `CB1-E15`/`CB1-E16` é **chamada existente**, sem parâmetro novo e sem migration (§5.7) |
| `ItemCostCodes` com **96** chamadores e **19** constantes `configuration.*` | os `pricing.*` **não** entram nessa classe: são de outra camada de decisão e nascem na **F6** (§11.5) |
| nenhum símbolo de `PricingService`/`PriceResult`/`PricingPolicy` no índice | a F6 é **contrato**: nada de precificação existe hoje, e a R7 **não** implementa nada |

Nenhuma consulta retornou índice desatualizado; `codegraph sync` não foi necessário.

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
| **[R7]** `docs/reports/GRAF-COM-B1-F6-RECON-FINAL-01-relatorio.md` | reconciliação `FINAL-01`…`FINAL-04` da precificação: assinatura sem `$quantity`, seleção de política, arredondamento único e catálogo de erros |
| **[R7]** `docs/reports/GRAF-COM-B1-F6-UNIT-01-relatorio.md` | contrato unitário de `PriceResult` e o achado `ACH-01`/`F6U-P01` (docblocks de `result.quantity`) |
| **[R7]** `backend/app/Modules/TechnicalSheets/Support/Cost/CompositionHasher.php`, `backend/app/Modules/Commercial/Routes/api.php` | disciplina de hash canônico reusada por `policy_hash`/`price_hash` (§6.3.2) e forma real do grupo de rotas `commercial` (§5.7) |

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
| **R6.2** | 10-nov-2026 | Correção pontual da **R6.1** — **matriz de validação por `effect_type`**: a distinção entre **alvo estrutural** e **insumo de valor** na escrita de `CB1-E10` (SPEC GRAF-COM-B1-F4-CF-03), resposta ao `P01` do relatório `GRAF-COM-B1-F4-HTTP-02` | (a) **§5.6.6 (linha 1552)** — a dimensão “`value_material_id`/`value_resource_id` … **usado pela versão**” é **retirada** do contrato: do **insumo de valor** a escrita exige apenas **existência na empresa** (`404 configuration.reference_not_found`, `D-6`), e a pertença à **composição** continua exigida **só** do **alvo estrutural** (`422 configuration.rule_target_foreign`, `D-5`), porque `replace_material`/`add_resource` existem para trazer insumo que a versão **ainda não usa** e `remove_resource` trata a ausência como *no-op* legítimo; (b) **matriz `R6.2`** `effect_type` × alvo exigido × insumo de valor × o que o motor faz, com os **oito** efeitos ativos + o desabilitado + o vocabulário; (c) **§17.6** novo — `R6.2-1`…`R6.2-6` e achado `A-1` (`remove_resource` sem `value_resource_id` é gravável, mas inavaliável); (d) propagação em §5.6.9, §8.2 (linha 18), §11.1, §13.4 (`T-RL-15`), §13.10 (F4 **19** / total **68**), §17.5, §18 (`P-B1-17`), §19, §20.1 (critérios 32–34), §20.2, §20.3, §21 e anexos; (e) **§0.6** — registro desta revisão (linha do histórico + parágrafo de preservação `[R6.2]`), acrescentado pela `GRAF-GIT-14-FIX-01`. **Nenhuma** decisão `D-0`…`D-9` reaberta; nenhum `code`, HTTP, camada ou `message` alterado; nenhuma linha de código, migration, teste ou `frontend/` tocada | Substituída pela R6.3 |
| **R6.3** | 11-nov-2026 | Fechamento do **contrato da superfície de regras de custo** depois da entrega da F4 (SPEC `GRAF-COM-B1-CORR-01`) | (a) **`CB1-E09`/`CB1-E11` de dependência a contrato entregue** — §5.6.8 deixa de declarar a listagem e a ativação/inativação como “fora da fase” e passa a fixar o contrato observado no código: `GET /api/v1/commercial/cost-rules` com filtros `catalog_item_id`/`technical_sheet_version_id`/`effect_type`/`is_active`, paginação com teto de `per_page`, ordenação fixa e envelope de lista; `PATCH …/{id}/status` com `is_active` **obrigatório** (`boolean`), transição **idempotente**, `200` com o recurso atualizado, `422` para corpo inválido e `404 configuration.rule_not_found`, **sem** apagar a regra e **sem** liberar a precedência (`D-3`, §5.6.5); permissão por operação — `commercial.cost_rules.view` na leitura, `commercial.cost_rules.update` na escrita —, coerente com `D-0`; **`P-B1-16` encerrada**; (b) **`P04-F01`** — `configuration.rule_code_duplicated` (**422**, L2, âncora `errors.code`, mensagem “Já existe regra com este código nesta versão do item.”) em **§8.2 (linha 19)** e **§11.1**, com nota de que a unicidade **já era garantida** pelo índice `item_cost_effect_rules_company_item_version_code_unique` e o que faltava era **não** deixar a violação virar `500` com `SQLSTATE` (§8.1) — `I-21`; (c) **`P-B1-17` encerrada**: comentário `[LIMITE DECLARADO]` de `ItemCostRuleService` corrigido (texto) e `remove_resource` **sem** `value_resource_id` recusado na escrita por `CostRuleValidator::assertEffectValues` (`case EFFECT_REMOVE_RESOURCE`), espelhando `add_resource` — `I-22`, `T-RL-16` verde; (d) **guarda `DD-01` documentada** em **§13.4.1**: `CatalogItemService::assertOptionsNotReferenced`/`assertAttributesNotReferenced` respondem `422` **antes** do `DELETE` e o catálogo protege `item_cost_effect_rule_options` (FK-23) e as escolhas de configuração (FK-09), ambas `restrictOnDelete` — `I-23`; (e) matriz com **16** linhas novas — `T-RL-16`…`T-RL-25` (§13.4: `P-B1-17(b)`, a corrida `T-RL-17`/`T-RL-18` da F4-FIX-05 e a unicidade/listagem/estado da CORR-01) e `T-DD-01`…`T-DD-06` (§13.4.1) —, §13.10 (F4 **29**, guarda **6**, total **84**, novos **79**), §19, §20.1 (critérios 35–39), §20.2, §20.3, §21 e anexos; (f) **§17.7** novo com `R6.3-1`…`R6.3-7`; (g) **STOPs** de contrato registrados em §18: `P-B1-18` (`F5-P02` — `drift` **sem rota**), `P-B1-19` (`F5-P03` — resposta do `copy` **sem** prévia) e `P-B1-20` (`R06-P03` — política de herança de escopo nunca concedido), **nenhum** deles decidido por esta revisão. **Nenhuma** decisão `D-0`…`D-9` reaberta; nenhum `code`, HTTP, camada ou `message` da R6/R6.1/R6.2 alterado; nenhuma migration, permissão, seeder, rota nova ou `frontend/` tocado | Substituída pela R6.4 |
| **R6.4** | 11-nov-2026 | Registro de **três decisões aprovadas pelo Gerente** (SPEC `GRAF-COM-B1-ARQ-DEC-01`): `P-B1-18` (**`snapshot`/`drift`**), `P-B1-19` (**`copy` × `preview`**) e `P-B1-20` (**herança de permissões**) | (a) **`P-B1-18`** — a **exposição HTTP** de `snapshot`/`drift` fica **adiada para o B2**: serviços existentes **preservados**, **nenhum** endpoint novo na B1, **contrato HTTP** de `drift` definido no B2 e o adiamento **não** autoriza remover funcionalidade existente (§6.4 + `R6.4-1`); (b) **`P-B1-19`** — `POST /copy` (`CB1-E08`) **copia e revalida** sem executar `preview`, `POST /preview` (`CB1-E07`) **calcula o custo quando solicitado** e a resposta de `copy` **não** recebe campo de prévia (§5.2, §5.4 + `R6.4-2`); (c) **`P-B1-20`** — **herança de permissões preservada integralmente**, **inclusive para escopo nunca concedido explicitamente**, com os **testes existentes mantidos** e **nenhuma** mudança em autorização, migration ou provisionamento; mudança futura exige **decisão contratual específica** (§8.5 + `R6.4-3`); (d) as três pendências passam a **ENCERRADAS** em §18 (dezessete vivas → **quatorze**; **cinco** bloqueios inalterados) e **nenhuma** permanece como STOP; (e) **§17.8** novo com o registro `R6.4-1`…`R6.4-3`, e §15.3/§20.1 (critérios 40–42)/§21/anexos alinhados. **Nenhuma** outra regra, pendência ou decisão foi tocada; **nenhum** arquivo de `backend/`, `frontend/`, migration, teste ou infraestrutura alterado | Substituída pela R7 |
| **R7** | 11-nov-2026 | Consolidação do **contrato da F6 — Precificação** (SPEC `GRAF-COM-B1-F6-ARQ-R7-01`): governança, arredondamento, fórmula, seleção de política, modelo de dados, superfície operacional, hashes, erros, testes e gates | (a) **governança** — `D-F6-01`, opção **B**: escrita **humana** restrita ao gestor com `commercial.pricing_policies`, **auditada** e **versionada**; **ferramenta de agente** = **categoria B** e **`deny`** sem `AutonomyPolicy` + aprovação vinculada; (b) **`D-F6-02`** — arredondamento é **mecânica** (HALF_UP, escala 2, **uma vez** sobre `totals.total`) e **deixa de ser regra da política**; (c) **fórmula única** com `markup_efetivo` (padrão da empresa, override por item, `0.0000` válido, ausência bloqueante, negativo proibido) e preços unitários **derivados/informativos**; (d) **seleção exclusiva por `pricing_policy_version_id`** — sem contexto, vigência, canal ou "versão ativa"; (e) **modelo mínimo** (§9.7, M6–M9, precisões e FKs) + **superfície operacional mínima** (§5.7, `CB1-E12`…`CB1-E16`); (f) **`policy_hash`/`price_hash`** canonicalizados (§6.3.2), **sem** tocar `composition_hash` nem snapshots F5 (`P-B1-22`); (g) **seis** códigos `pricing.*` (§11.5), com `pricing.quantity_mismatch` **inexistente**; (h) **`T-PZ-01…09` reescritos sem alterar a contagem** (F6 = **9**; total **84**) e **três gates H1/H2/H3** (§19.1); (i) **§17.9** novo com `R7-1`…`R7-8`, `§15.2.2`, `§20.6` e Anexos | Substituída pela R8 |
| **R8** | 17-nov-2026 | **Aplicação** da errata contratual **`C-UI-01`** (SPEC `GRAF-COM-B1-C-UI-01-FIX-R8`): decisão **`H-1`** aprovada pelo Gerente, com as **nove** âncoras `A-1`…`A-9` e a §6.4 da errata corrigida | (a) **`A-1`** — §5.2.2 **substituída**: o destino continua sendo o **item do orçamento (B2)** e passa a existir **uma única** exceção nominal e posicional, a ação contextual **“Configurar”** no **item do Catálogo**, limitada por **seis** condições (`R-1` sem menu, `R-2` sem aba, `R-3` sem lista/contador, `R-4` sem módulo, `R-5` sem permissão nova, `R-6` destino preservado); (b) **`A-2`…`A-5`** — linhas de consequência reescritas (frontend **liberado sob `H-1`** com `P-B1-14` aberta; `CB1-E01`…`CB1-E08` sem mudança de endpoint/payload/`code`/permissão; `CB1-E03` complementada com a retomada de rascunho; `D-UX-02` preservada e **proibição remanescente** mantida para aba, lista, contador, menu e módulo); (c) **`A-6`** — §5.2.1 ganha **complemento** (uso de `CB1-E03` para retomada por item), sem repetir a exceção; (d) **`A-7`** — `P-B1-14` **reescrita** e **mantida aberta**: deixa de bloquear o frontend e passa a **limite de escopo**, porque o **destino (B2)** continua inexistente; (e) **`A-8`** — `T-HM-01` nomeia a **ação autorizada** no passo de abertura e `T-HM-03` fica **intocado**, **ambos abertos**; (f) **`A-9`** — critério **21** complementado; (g) **§17.10** novo com `R8-1`…`R8-5`; (h) a **separação** fica registrada: a aprovação de endpoint HTTP de **descarte** (errata **R1 §6.4**) **não** revoga `H-1` e **nenhuma** revogação, exclusão de rascunho ou mudança de navegação é automática. **Preservados**: escopos, permissões, `route = NULL`, `CB1-E01`…`CB1-E16`, regras de custo/precificação/cálculo, isolamento multiempresa, estados e transições, `T-HM-02`…`T-HM-05`, gates `H1/H2/H3`/F7, homologação numérica, contagem de §13.10 (**84**/**79**/**5**) e todos os identificadores históricos | Substituída pela R9 |
| **R9** | 20-nov-2026 | **Exposição HTTP do custo congelado** — `PC-1`/`PC-2`/`PC-3` do `GRAF-COM-B2-DEV-06` (SPEC `GRAF-COM-B2-DEV-07`), documentada **depois** do código e **sem** alterá-lo | (a) **§5.8** nova — `CB1-E17` (`POST`, `201`) e `CB1-E18` (`GET`, `200`) sob `commercial.configurations` (`update`×`view`), corpo **fechado em `quantity`**, oito campos ordenados, `409 version.not_active` como única recusa de estado e `DEV-07-D01` (custo bloqueado **grava** e responde `201`); (b) **§5.8.1** nova — `PC-2(a)` com o escopo **`commercial.pricing`** provisionado por migration `2026_11_20_120000_*` (três camadas, `route = NULL`, `can_delete = 0`), **sem** rota nesta fase, e `PC-3 = A` (custo **não** publica preço); (c) **§5** — linhas `CB1-E17`/`CB1-E18` e série estendida a `CB1-E01`…`CB1-E18`, **sem** renumerar nada; (d) **§6.4** — adiamento de `P-B1-18` consumido para `snapshot` e mantido para `drift`; (e) **§13.5/§13.10/§13.11** — emenda de `T-SN-02`, F5 **11 → 21**, total **84 → 94** e a matriz `T-PC-01`…`T-PC-10` com `NC-1`…`NC-4`; (f) **§17.11** — `R9-1`…`R9-7`; (g) **§18** — `P-B1-25`…`P-B1-27` e `P-B1-18` **parcialmente cumprida** (vivas **20**, bloqueios **4**); (h) **§19/§20.1/§20.2/§20.7/§21** — F5 deixa de ser pré-requisito da leitura, critérios **57–64**, aceite **medido** e declaração que distingue “documenta” de “implementa”. **Único** arquivo alterado: este contrato | **Vigente** |


**[R1] O que a R1 preserva da R0, sem reabrir:** a alternativa **A-2**, a extensão aditiva do motor (P-01), o motor único de custo, a projeção da versão para DTO, a configuração declarativa com vocabulário fechado de efeitos, o snapshot append-only com dois hashes, as cinco migrations, a matriz de testes e a sequência de fases. A R1 **não** reescreve o documento: corrige pontos localizados e acrescenta o que faltava, registrando cada correção em §17.

**[R2] O que a R2 preserva da R1, sem reabrir:** todas as decisões aprovadas (`D-B1-01`…`D-B1-09`, incluindo `D-B1-06` — dois hashes — e `D-B1-08`), as **três decisões pendentes** (`D-B1-10`, `D-B1-11` e `D-B1-12` continuam **pendentes**), o escopo funcional de precificação do B1 como **mecanismo** (§4.12/§7, sem nenhum parâmetro presumido), as cinco migrations, o vocabulário fechado de efeitos, a matriz de testes (§13, 61 linhas) e a ordem técnica F1→F7. A R2 é uma correção **de sequência, dependência e governança**: nenhuma seção de contrato foi reescrita, nenhuma decisão aprovada foi reaberta e nenhuma decisão nova foi tomada — a única divergência que a documentação não resolvia por si foi registrada como pendência (`P-B1-13`, §18).

**[R3] O que a R3 preserva da R2, sem reabrir:** todas as decisões aprovadas (`D-B1-01`…`D-B1-09`), as **três decisões pendentes** (`D-B1-10`, `D-B1-11`, `D-B1-12`), o gate único de implementação (§10.3) e a sequência F1→F7, o escopo de precificação como **mecanismo** (§4.12/§7, sem parâmetro presumido), o vocabulário fechado de efeitos, o snapshot com dois hashes e a matriz de testes (§13). A R3 corrige **um único ponto factual** — o **mecanismo** de criação dos escopos (seeder → migration) — e suas cinco consequências de rastreabilidade (`I-13`…`I-17`, §17.1); nenhuma outra seção foi reescrita e nenhuma decisão nova foi tomada.

**[R4] O que a R4 preserva da R3, sem reabrir:** todas as decisões aprovadas (`D-B1-01`…`D-B1-09`), as **três decisões pendentes** (`D-B1-10`, `D-B1-11`, `D-B1-12`), o gate único de implementação (§10.3) e a sequência F1→F7, o mecanismo **R-1** da R3 (§9.6, `D-B1-07`), o escopo de precificação como **mecanismo** (§4.12/§7, sem parâmetro presumido), o vocabulário fechado de efeitos, o snapshot com dois hashes e a matriz de testes (§13, **61** linhas — a R4 **não** acrescenta caso de teste). A R4 mexe **apenas no contrato de erros**: **um** código aditivo, presente em §8.2 e §11.1 com a mesma string, os parágrafos de leitura obrigatória que o acompanham e a rastreabilidade em §17.2. Nenhum código anterior mudou de string, HTTP ou camada; nenhuma fórmula, escala, portão, migration, permissão, seeder ou regra de cálculo foi tocada.

**[R5] O que a R5 preserva da R4, sem reabrir:** todas as decisões aprovadas (`D-B1-01`…`D-B1-09`), as **três decisões pendentes** (`D-B1-10`, `D-B1-11`, `D-B1-12`), o gate único de implementação (§10.3) e a sequência F1→F7, o mecanismo **R-1** da R3 (§9.6, `D-B1-07`), o contrato de erro da R4 (§8.2/§11.1), o escopo de precificação como **mecanismo** (§4.12/§7, sem parâmetro presumido), o vocabulário fechado de efeitos, o snapshot com dois hashes, a matriz de testes (§13, **61** linhas) e o vocabulário de erro (§8.2, sem código novo). A R5 é **fidelidade ao código já entregue**: os quatro pontos que ela corrige (envelope de §5.3, gate de `T-CF-09`, listagem de §5.2, numeração `CB1-*`) são divergências **entre o documento e a API real**, não mudanças de requisito. Nenhum endpoint, campo, filtro, permissão, código de erro, fórmula ou fase teve o **comportamento** alterado; nenhuma decisão de produto foi tomada — a única decisão registrada (`I-25`) é a **confirmação** da decisão de UX já tomada no `UX-01`, restringindo (não ampliando) a superfície de frontend.

**[R6] O que a R6 preserva da R5, sem reabrir:** todas as decisões aprovadas (`D-B1-01`…`D-B1-09` — inclusive `D-B1-05`, cujo `409` de conflito **continua valendo**, apenas no lugar correto: a **avaliação**, não a escrita), as **três decisões pendentes** (`D-B1-10`, `D-B1-11`, `D-B1-12`), o gate único de implementação (§10.3) e a sequência F1→F7, o mecanismo **R-1** (§9.6), o contrato de erro da R4, o envelope real de §5.3, a série `CB1-E01`…`CB1-E11` (§5.2), o vocabulário fechado de efeitos, o snapshot com dois hashes e o escopo de precificação como **mecanismo**. A R6 **não** altera nenhuma **string** de código existente, nenhum **HTTP** já homologado e nenhuma **camada** de código entregue: `Rule_effect_unsupported`, `rule_target_foreign`, `rule_condition_invalid`, `rule_conflict`, `rule_money_forbidden` e `rule_precedence_duplicated` continuam, em `ItemCostCodes`, com as mesmas 16 constantes de erro, os mesmos status (`STATUSES`) e as mesmas mensagens (`MESSAGES`) — a **R6.1** não muda esse número: o código que ela acrescenta é **contrato** e só vira constante na **F4** (§11.1). O que a R6 corrige é a **classificação documental** desses códigos (a que camada do fluxo cada um pertence) e o que elas **acrescentam** é contrato — §5.6 e **dois** códigos novos: `configuration.rule_not_found` (`D-2`) e `configuration.reference_not_found` (`D-6`, **R6.1**) —, sempre em cima do que o `CostRuleValidator` e o `ItemCostEffectApplier` **já fazem**. Nenhuma fórmula, escala, portão do motor, migration, permissão, seeder ou regra de cálculo foi tocada; nenhuma decisão de produto foi tomada além das que o Gerente respondeu (`D-0`…`D-9`).

**[R6.1] O que a R6.1 preserva da R6, sem reabrir:** **todas** as dez decisões `D-0`…`D-9` — inclusive `D-6`, cuja *política* (`404` sem revelar existência) continua **idêntica**: o que a R6.1 acrescenta é o **código** que faltava, não a decisão —, a §5.6 como contrato completo de `CB1-E10`, `configuration.rule_not_found` (`D-2`), a reclassificação de `configuration.rule_conflict` como erro de **avaliação** (`D-7`), as erratas `C-1`/`C-2`/`C-3` (§17.4), o gate único de implementação (§10.3), a sequência F1→F7, o mecanismo **R-1** (§9.6), o envelope real de §5.3, a série `CB1-E01`…`CB1-E11`, o vocabulário fechado de efeitos, o snapshot com dois hashes e o escopo de precificação como **mecanismo**. A R6.1 é **um código novo e a sua propagação**: nenhuma string de código existente mudou de nome, HTTP ou camada; **nenhuma** linha de `backend/`, `frontend/`, migration ou teste foi tocada; nenhuma decisão de produto foi tomada além da que o Gerente deu ao responder `R6-S01` (opção **b** da `P-B1-15`, com o nome `configuration.reference_not_found`). A contagem da matriz de testes **não** muda: `T-RL-14` foi **reescrito**, não acrescentado (67 linhas / 62 testes novos, §13.10).

**[R6.2] O que a R6.2 preserva da R6.1, sem reabrir:** **todas** as dez decisões `D-0`…`D-9` — em particular `D-5` (`422 configuration.rule_target_foreign` para o **alvo estrutural**) e `D-6` (`404 configuration.reference_not_found`, sem revelar existência e **indistinguível** entre referência inexistente e de outra empresa) —, `configuration.rule_not_found` (`D-2`), a reclassificação de `configuration.rule_conflict` como erro de **avaliação** (`D-7`), as erratas `C-1`/`C-2`/`C-3` (§17.4), o gate único de implementação (§10.3), a sequência F1→F7, o mecanismo **R-1** (§9.6), o envelope real de §5.3, a série `CB1-E01`…`CB1-E11`, o vocabulário fechado de efeitos, o snapshot com dois hashes e o escopo de precificação como **mecanismo**. A R6.2 é **um recorte de §5.6.6 e a sua propagação**: nenhuma string de código mudou de nome, HTTP ou camada; **nenhuma** linha de `backend/`, `frontend/`, migration ou teste foi tocada; nenhuma decisão de produto foi tomada. A matriz de testes **cresce em uma única linha** — `T-RL-15`, só na **F4** (18 → **19** na fase; 67 → **68** no total) —, porque a errata **acrescenta** um caso que a R6.1 não cobria (insumo **fora** da composição é aceito na escrita) em vez de reescrever um caso existente. `D-5` **não** foi reaberta: o que a R6.2 corrige é a **dimensão do campo** — pertença à composição é exigência do **alvo**, não do **insumo de valor** —, e `D-6` continua sendo o **único** portão do insumo de valor.

**[R6.3] O que a R6.3 preserva da R6.2, sem reabrir:** **todas** as dez decisões `D-0`…`D-9` — inclusive `D-3` (`PUT` de **substituição integral**), que a **ausência** de `PUT` na superfície de estado **não** toca: `CB1-E11` só liga e desliga, e uma regra desligada **continua** ocupando a precedência dela (§5.6.5), logo reativar é reversível e **não** é reedição —, `D-5` (`422 configuration.rule_target_foreign` para o **alvo estrutural**), `D-6` (`404 configuration.reference_not_found`, indistinguível entre inexistente e de outra empresa) e `D-7` (`configuration.rule_conflict` só na **avaliação**) —, a **matriz de validação por `effect_type`** da R6.2 (§5.6.6), `configuration.rule_not_found` (`D-2`), as erratas `C-1`/`C-2`/`C-3` (§17.4), o gate único de implementação (§10.3), a sequência F1→F7, o mecanismo **R-1** (§9.6), o envelope real de §5.3, a série `CB1-E01`…`CB1-E11`, o vocabulário fechado de efeitos, o snapshot com dois hashes e o escopo de precificação como **mecanismo**. A R6.3 é **fechamento de contrato sobre código já entregue e nenhuma decisão de produto**: ela **descreve** `CB1-E09`/`CB1-E11` como estão implementados (§5.6.8), acrescenta **um** código de erro para uma violação que já era impossível de persistir (`configuration.rule_code_duplicated`), **encerra** as duas dívidas de `P-B1-17` (texto e validação de escrita) e **documenta** a guarda `DD-01` que a fase já escreveu; a matriz cresce em **16** linhas porque esses pontos **não tinham caso nomeado**, não porque o contrato mudou de tamanho. Nenhum `code`, HTTP, camada ou `message` da R6/R6.1/R6.2 foi renomeado; nenhuma migration, permissão, seeder, rota nova ou `frontend/` foi tocado; nenhuma das dez decisões foi reaberta. O que a R6.3 **não** fecha — e registra como STOP em §18 — são as três lacunas que exigem decisão do Gerente: `drift` **sem rota** (`P-B1-18`), resposta do `copy` **sem** prévia (`P-B1-19`) e a política de herança de escopo nunca concedido (`P-B1-20`).

**[R6.4] O que a R6.4 preserva da R6.3, sem reabrir:** **todo** o contrato da R6.3 — `CB1-E10` (§5.6), `CB1-E09`/`CB1-E11` (§5.6.8), `configuration.rule_code_duplicated` (§8.2/§11.1), a guarda `DD-01` (§13.4.1), a matriz de §13 (84 linhas, sem alteração), o gate único de §10.3, a sequência F1→F7, o mecanismo **R-1**, o envelope de §5.3 e a série `CB1-E01`…`CB1-E11` —, e **nenhuma** das dez decisões `D-0`…`D-9` é reaberta. A R6.4 é **registro de decisão do Gerente, não desenho novo**: ela **encerra** as três pendências que a R6.3 houvera aberto (`P-B1-18`, `P-B1-19`, `P-B1-20`) **sem** acrescentar rota, `code`, permissão, campo, migration ou teste, e **sem** tocar em §5.6, §8.2, §11.1, §13.4 ou §13.10. O que a R6.4 **deixa aberto** é só o que a própria decisão remete ao **B2**: a escolha entre rota própria e bloco em `preview` para o `drift` (§6.4) e a definição do contrato HTTP de `snapshot`/`drift`.

**[R7] O que a R7 preserva da R6.4, sem reabrir:** **todo** o contrato herdado — §5.6 (`CB1-E10`), §5.6.8 (`CB1-E09`/`CB1-E11`), `configuration.rule_code_duplicated`, a guarda `DD-01`, a matriz de §13 nas **84** linhas, o gate único de §10.3, a sequência F1→F7, o mecanismo **R-1**, o envelope de §5.3 e as séries `CB1-E01`…`CB1-E11` —, e **nenhuma** das dez decisões `D-0`…`D-9` nem das três decisões da R6.4 (`P-B1-18`/`P-B1-19`/`P-B1-20`) é reaberta. A R7 é **fechamento de contrato da F6, não desenho de números**: ela fixa **mecânica** (fórmula, arredondamento, hashes, erros, modelo, superfície) e **continua sem presumir valor** — o markup é **dado** da política, criado por gestor humano. Ela **não** toca `composition_hash`, snapshots F5, motor L3, código de regra, permissão de configuração nem frontend; acrescenta **um** modelo de dados de precificação e **cinco** rotas de política (que **não existem** em código), e mantém `pricing.quantity_mismatch` **fora** do catálogo. O que ela deixa **aberto** é só o que depende do Gerente: o **valor** do markup (`P-B1-11`), o **piso**/preço mínimo (`DP-C`) e qualquer **contexto comercial** (`DP-F`/`DP-M`) — cada um exigiria decisão própria, não coluna "preparada".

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
| snapshot de preço (`pricing_policy_version_id` + `policy_hash` + `price_hash`) | ~~modo e escala de arredondamento comercial~~ — **[R7 / `D-F6-02`] deixou de ser regra**: é **mecânica fixa** (HALF_UP, escala 2, uma única vez), decidida em §4.12.2 e registrada em §17.9 `R7-2` |
| auditoria e categoria de autonomia (**B** para editar política) | vigência e reajuste |
| proibição de valor literal no código | qualquer valor "provisório" |

**[RECOMENDAÇÃO] Contrato mínimo** (assinatura ilustrativa — a implementação é da fase **F6**, §10):

```php
interface PricingService
{
    public function quote(
        QuoteItemCostSnapshot $snapshot,        // custo congelado (a QUANTIDADE está dentro dele)
        PricingPolicyVersion $policyVersion     // versão EXPLÍCITA por id (§4.12.1) — nunca "a vigente"
    ): PriceResult;
}
```

**[DECISÃO — R7 / `FINAL-01`] A assinatura não tem `$quantity`.** A versão anterior deste contrato recebia `string $quantity` **ao lado** de um snapshot que **já** carrega a quantidade congelada (`base_quantity`, §6.2). As duas fontes podiam divergir — e a única saída para detectar a divergência era um código de erro (`pricing.quantity_mismatch`) que existia **só** para resolver um problema que o próprio contrato criou. A R7 remove a causa: **a quantidade é a do snapshot**, ponto final. Consequências, todas verificáveis: (a) `pricing.quantity_mismatch` **deixa de existir** (§11.5); (b) o `price_hash` fica reprodutível a partir do registro gravado, sem depender de um parâmetro que ninguém auditou (seção seguinte do hash, §6.3.2); (c) o endpoint que precificar **não** aceita quantidade e **não** recalcula custo — se a quantidade do orçamento mudou, o caminho é um **novo snapshot de custo** na F5, não um preço sobre custo velho.

| Regra do contrato | Consequência | Defesa |
| --- | --- | --- |
| **Todo parâmetro de negócio vem da política** | o serviço não contém margem, alíquota, piso, percentual de despesa nem vigência — **nem** o arredondamento, que passou a ser mecânica (§4.12.2) | teste de arquitetura (T-PZ-04) |
| Política ausente para a empresa/item | `422 pricing.policy_missing` (§7.3, §11.5) | nunca heurística, nunca `× 1,3` |
| Política existente e incompleta para o item | `422 pricing.policy_incomplete` com `errors.markup_percent` | nada de default silencioso (§4.12.2) |
| Versão pedida inexistente **ou de outra empresa** | `404 pricing.policy_not_found` — **mesmo** corpo nos dois casos (§4.12.1, §8.6) | versão explícita na entrada |
| Entrada inválida ao **criar versão** | `422 pricing.policy_version_invalid` (§5.7) | validação na escrita, nunca no cálculo |
| Custo indisponível | `422 pricing.cost_unavailable` (motor bloqueado, D-2/R-16, ou snapshot ausente) | preço nunca nasce sobre custo inválido |
| Aritmética | `BcMath` sobre **string decimal**; precisão de trabalho **6** casas; **nenhum** `float` e **nenhum** arredondamento intermediário | §2.5.1 + `T-PZ-06` |
| Arredondamento | **`HALF_UP`, escala `2`, uma única vez**, no `total_price` (§4.12.2) | `T-PZ-06` (borda `1.0050 → 1.01`) |
| Determinismo | mesmo `(cost_snapshot_id, pricing_policy_version_id)` ⇒ mesmo `price_hash` | `T-PZ-03` |
| Sem realimentação | preço **não** entra em condição de regra de custo, e custo **não** é recalculado a partir do preço (P4, §7.9 do `GRAF-COM-01-B`) | proibição 5 de §4.9 |
| Imutabilidade | alterar política = **nova versão**; o snapshot de preço guarda `pricing_policy_version_id` + `policy_hash` + `price_hash` | auditoria de B3 + `T-PZ-05` |
| Autonomia | **calcular** preço = **A**; **criar/editar política** = **humano autorizado escreve direto** (permissão + auditoria + versão); **ferramenta de agente** = **B** e `deny` sem aprovação (`D-F6-01`, §7.4) | DA-07/DA-08 + `T-PZ-09` |
| Permissão | `commercial.pricing_policies` — **só gestor**, criada por migration (R-1) | §8.5, §9.6 |

#### 4.12.1 [R7] Seleção da política — por **id explícito**, sem contexto

**[DECISÃO — R7 / `FINAL-02`]** A versão da política é escolhida **exclusivamente** por `pricing_policy_version_id`, informado por quem chama (orçamento/B2). O contrato **proíbe**, nominalmente:

| Proibido | Por quê |
| --- | --- |
| "a versão **ativa**" / "a mais recente" | precificar um orçamento em andamento com a política de hoje mudaria o preço sem que **ninguém** decidisse isso — e sem deixar rastro de decisão |
| `context_key`, segmento, canal, região ou "tabela de preço" | contexto comercial é `DP-F`/`DP-M` do `GRAF-COM-01-B`, **não decidido**; criar a coluna seria decisão presumida, exatamente o que DA-03 proíbe |
| **vigência** por data (`valid_from`/`valid_to`) | vigência é **regra** do Gerente (DA-03); o schema de §9.7 **não** tem coluna de data |
| política "padrão da empresa" implícita | a empresa pode ter **N** políticas e **N** versões (§9.7); "padrão" é **escolha do chamador**, não do serviço |

| Regra | Detalhe |
| --- | --- |
| Múltiplas políticas por empresa | **permitido e esperado** (§9.7): uma por tabela/canal **quando** o Gerente decidir; a B1 **não** as distingue nem elege uma |
| Múltiplas versões por política | **permitido**: versão nova é `POST /pricing-policies/{id}/versions` (§5.7); versões antigas permanecem legíveis e **nunca** são editadas |
| Versão inexistente | `404 pricing.policy_not_found` (§11.5) |
| Versão de **outra empresa** | **mesmo** `404 pricing.policy_not_found`, mesma `message`, mesma âncora — indistinguível (§8.6) |
| Versão imutável | **não existe** `PUT`/`PATCH`/`DELETE` de versão (§5.7); corrigir = nova versão |
| Empresa **sem** política | `422 pricing.policy_missing` — "não há configuração" é **diferente** de "a versão pedida não existe" (§11.5) |

#### 4.12.2 [R7] Cálculo e arredondamento (`D-F6-02`)

**[DECISÃO — `D-F6-02`, homologada em 11-nov-2026]** A fórmula é **uma só** e **não é parâmetro**:

```
total_price = HALF_UP(snapshot.result.totals.total × (1 + markup_efetivo / 100), 2)
```

| Regra | Detalhe | Defesa |
| --- | --- | --- |
| `markup_efetivo` | **markup padrão da empresa** (§9.7, `pricing_policy_versions.default_markup_percent`) **substituído** pelo markup do **item** quando existe linha em `pricing_policy_item_markups` para o `catalog_item_id` do snapshot; a **origem** viaja no resultado (`policy_default` / `item_override`) e entra no `price_hash` | `T-PZ-03`, `T-PZ-06` |
| Override `0.0000` é **válido** | o item pode **anular** o markup padrão (venda pelo custo). O que significa "usa o padrão" é a **ausência** de linha — `NULL` **não** é override, e `0` não pode ser tratado como "vazio" | `T-PZ-06` |
| Ausência de markup é **bloqueante** | política sem `default_markup_percent` **e** sem override para o item ⇒ `422 pricing.policy_incomplete` com `errors.markup_percent`. **Não** existe default de sistema, nem `1.3`, nem "provisório" | `T-PZ-02` |
| Markup negativo é **proibido** | `< 0` ⇒ `422 pricing.policy_version_invalid` **na escrita da versão** (§5.7). O cálculo **não** revalida: ele só lê versão já aceita | `T-PZ-05` |
| Aritmética decimal | `BcMath` sobre **string** — `totals.total` vem do motor na escala dele, `(1 + markup/100)` é calculado na precisão de trabalho (**6** casas) e a multiplicação é exata nessa precisão. **Nenhum** `float` em nenhum passo | `T-PZ-04` |
| **Um único** arredondamento | `HALF_UP` na **escala 2**, aplicado **uma vez**, no `total_price`. **Nenhum** arredondamento intermediário (nem em `markup/100`, nem no fator, nem no unitário) | `T-PZ-06`, borda `1.0050 → 1.01` |
| `total_price` é **autoritativo** | é o valor `decimal(12,2)` já arredondado; é o que o snapshot de preço grava, o que entra no `price_hash` e o que a proposta usa | `T-PZ-03`, `T-PZ-06` |
| `unit_price` e `commercial_unit_price` | **derivados** do total **já arredondado** e **informativos** (6 casas): `unit_price = total_price / quantity_base`; `commercial_unit_price = total_price / (quantity_base / commercial_factor)`. **Nunca** são autoritativos, **nunca** são arredondados para 2 e **nunca** realimentam o total | `T-PZ-06` |
| Quantidade | **exclusivamente** a do snapshot F5 (`base_quantity` congelada); o serviço **não** recebe quantidade (assinatura acima) e o endpoint **não** a aceita | `T-PZ-03` |
| Sem tributos, descontos, comissões e despesas percentuais | **nenhum** percentual automático entra na fórmula. Quem os tiver decidirá **depois** da política, em fase própria — incluí-los aqui seria presumir regra (DA-03) | `T-PZ-04` |
| Sem modo/escala configurável | **não existe** campo de arredondamento na política (§9.7) nem parâmetro no serviço: `HALF_UP`/2 é **constante de código** documentada, e a única forma de mudá-la é **decisão contratual nova** (STOP 18, §15.4) | `T-PZ-06` + `grep` de §11–§20 |

**[INFERÊNCIA]** O arredondamento era o último parâmetro que a política podia declarar — e era o único cuja variação **não** muda o preço "de verdade", só o valor exibido. Transformá-lo em mecânica elimina uma combinação inteira de casos (4 modos × 4 escalas) sem tirar nenhuma decisão do Gerente: o que ele decide é o **markup**, não a régua com que se arredonda centavo.

#### 4.12.3 [R7] Dois entregáveis: motor × configuração operacional

**[DECISÃO — R7-02]** Criar política **não** é detalhe de implementação: sem superfície, a F6 não é **operável** e a homologação numérica é impossível. Por isso a F6 passa a ter **dois entregáveis contados separadamente** (§19), sem virar fase nova — §10 e §19 fixam **sete** fases (F1–F7) e a F6 continua sendo **uma**:

| Entregável | Conteúdo | Depende de |
| --- | --- | --- |
| **F6-A — motor** | `PricingService`, `PriceResult`, `policy_hash`/`price_hash`, os seis `pricing.*`, persistência do snapshot de preço, testes `T-PZ` | `D-B1-12` **(a)** homologada (§15.2.2) + docblocks de quantidade corrigidos (`P-B1-21`) |
| **F6-B — configuração operacional** | as cinco rotas de §5.7 (`CB1-E12`…`CB1-E16`), escopo `commercial.pricing_policies` por **migration R-1**, auditoria obrigatória e validações de escrita | F6-A verde (o `POST` versiona sobre o serviço existente) |

**[FATO]** Sem **F6-B**, a F6-A é homologável (**H1**) apenas com política de **fixture** — e **H3 nunca acontece**, porque não existe caminho legítimo para o gestor criar a política que o cálculo vai usar. Fixture prova o motor; **não** prova a operação (§19.1).

#### 4.12.4 [R7] Hashes de preço

`policy_hash` e `price_hash` são **canonicalizados** em **§6.3.2**, com a mesma disciplina dos hashes de custo (`ksort` recursivo, decimais como **string** na escala do domínio, `null` explícito, `sha256`, nenhum campo volátil) e com **versão do algoritmo** dentro do payload. Esta revisão **não** altera `composition_hash` nem snapshots F5; a precisão deles fica registrada como pendência própria (`P-B1-22`, §18).

**[FATO] Hoje não existe `PricingPolicy`, nem tabela, nem coluna de preço.** Por isso o B1 entrega o mecanismo **sem números**: `PricingService` nasce com o contrato acima e responde `422 pricing.policy_missing` em qualquer chamada real até que a política exista. **[R7]** O **schema mínimo deixou de ser pendência de contrato**: `D-B1-12` está **homologada na opção (a)** (§15.2.2), o modelo está em §9.7 (M6–M9, sem defaults e sem coluna especulativa) e a superfície mínima de criação está em §5.7. O que **continua** faltando — e é **decisão do Gerente**, não de engenharia — é o **valor** do markup (`P-B1-11`, §18), que é o que separa **H1** de **H2/H3** (§19.1).

**[INFERÊNCIA]** Essa é a única forma de "precificar no B1" sem violar DA-03: o mecanismo é testável **agora** (contrato, estados, determinismo, hash, auditoria) com uma política **de teste** criada em fixture — nunca em produção e nunca com valor apresentado ao usuário como se fosse regra aprovada. **[R7]** Fixture é suficiente para **H1** e **insuficiente** para **H2/H3**: a homologação **operacional** exige política **real**, criada pelo **gestor autorizado** pela superfície de §5.7, com auditoria — é o que a `R7-02` chama de "configuração real; fixtures não são suficientes" (§19.1).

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
| `CB1-E08` | `POST` | `/api/v1/commercial/configurations/{id}/copy` | `commercial.configurations,create` | **cópia autorizada** para versão nova, com revalidação (§4.11 item 4, `D-B1-09`); **não** executa `preview` e **não** devolve prévia de custo (`P-B1-19`, §5.4); entrega em **F5** (§19) | `CB1-17` |
| `CB1-E09` | `GET` | `/api/v1/commercial/cost-rules` | `commercial.cost_rules,view` | lista regras do item/versão | `CB1-13` |
| `CB1-E10` | `POST`/`PUT` | `/api/v1/commercial/cost-rules[/{id}]` | `commercial.cost_rules` (`create`/`update`) | cadastro de regra (gestor) — contrato completo em **§5.6** (R6) | `CB1-14` |
| `CB1-E11` | `PATCH` | `/api/v1/commercial/cost-rules/{id}/status` | `commercial.cost_rules,update` | ativa/inativa regra | `CB1-15` |
| `CB1-E12` | `GET` | `/api/v1/commercial/pricing-policies/permissions` | `commercial.pricing_policies,view` | **[R7]** capacidades do usuário em precificação (§5.7) | — (novo na R7) |
| `CB1-E13` | `GET` | `/api/v1/commercial/pricing-policies` | `commercial.pricing_policies,view` | **[R7]** lista as políticas da empresa com a **última versão** de cada uma (§5.7) | — (novo na R7) |
| `CB1-E14` | `GET` | `/api/v1/commercial/pricing-policies/{id}` | `commercial.pricing_policies,view` | **[R7]** detalhe: cabeçalho + **todas** as versões + markups do item da versão pedida (§5.7) | — (novo na R7) |
| `CB1-E15` | `POST` | `/api/v1/commercial/pricing-policies` | `commercial.pricing_policies,create` | **[R7]** cria a política **e a versão 1** na **mesma transação** (§5.7) | — (novo na R7) |
| `CB1-E16` | `POST` | `/api/v1/commercial/pricing-policies/{id}/versions` | `commercial.pricing_policies,update` | **[R7]** cria **nova versão imutável** — nunca edita a anterior (§5.7) | — (novo na R7) |
| `CB1-E17` | `POST` | `/api/v1/commercial/configurations/{id}/cost-snapshots` | `commercial.configurations,update` | **[R9]** **congela** o custo da versão ativa e responde **`201`**; custo bloqueado **grava** com `result` nulo (`DEV-07-D01`) — contrato em **§5.8** | — (novo na R9) |
| `CB1-E18` | `GET` | `/api/v1/commercial/cost-snapshots/{id}` | `commercial.configurations,view` | **[R9]** **lê** o snapshot gravado por id, **sem** recalcular; `404` idêntico para inexistente e de outra empresa (§5.8) | — (novo na R9) |

**[R7] A série continua em `CB1-E12`…`CB1-E16`, sem colidir com `D05`.** São as **cinco** rotas da **política de precificação** (§5.7, entregável **F6-B**), não da configuração de item: nenhuma delas reusa `CB1-16` (que segue **vago**) nem altera o significado de `CB1-01`…`CB1-15`, e nenhuma delas publica item de menu (`route = NULL`, §9.6). A série de **endpoints** da B1 passa a ser `CB1-E01`…`CB1-E16`; os endpoints de `snapshot`/`drift` **não** entram nela (`P-B1-18`, §6.4).

**[R9] A série é estendida — e a frase acima é **parcialmente** revista, não apagada.** O `snapshot` **entra** na série como `CB1-E17`/`CB1-E18` (§5.8), porque o B2 chegou: era exatamente o consumidor cuja ausência justificava o adiamento de `P-B1-18` (R6.4). O `drift` **continua fora** — segue **sem rota**, provado por serviço (`T-SN-04`, §6.4) —, de modo que a série de **endpoints** passa a ser `CB1-E01`…`CB1-E18` e o **único** endpoint de snapshot/drift é o de snapshot de **custo**. Nenhuma linha anterior é renumerada: `CB1-E12`…`CB1-E16` (R7) e `CB1-16` (vago, §5.2) ficam **intocados**, e `P-B1-18` passa a **parcialmente cumprida** (§18).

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

**[COMPLEMENTO — §5.2.1 · R8 / errata `C-UI-01`]** A listagem `CB1-E03` é usada para **retomada por item** (`catalog_item_id` + `status=draft`), para o deep link e para o painel do item em B2 — **não** para uma tela administrativa de “todas as configurações”, que este contrato continua não autorizando.

#### 5.2.2 [DECISÃO — R5 · errata `C-UI-01`] Onde a configuração comercial é usada (`D-UX-01` = **b com exceção H-1**)

**[DECISÃO — destino, preservada da R5]** A configuração de item comercial é usada **dentro do processo comercial** (orçamento/item — **B2**), que é o seu **destino definitivo**. **Não** existe área administrativa de configuração: nenhuma aba no **Catálogo**, nenhuma lista de todas as configurações, nenhum contador, nenhum item de menu e nenhum módulo independente.

**[DECISÃO — exceção H-1, aprovada em 17-nov-2026]** Fica autorizada **uma única** entrada contextual, com o rótulo **“Configurar”**, no **item do Catálogo**, que **navega** para a tela de configuração daquele item. A entrada é **provisória** e **controlada**: não altera o destino definido acima e deixa de ser necessária quando a configuração passar a ser aberta do **item do orçamento** (B2). A derrogação da proibição anterior é **exclusiva desta ação** e está limitada pelas seis condições abaixo, que são parte da decisão:

| # | Condição da exceção (normativa) |
| --- | --- |
| **R-1** | **sem menu** — nenhum item de menu Comercial é publicado; os escopos permanecem com `route = NULL` |
| **R-2** | **sem aba** — o Catálogo não ganha aba, seção, painel, modal ou formulário de configuração |
| **R-3** | **sem lista/contador** — nenhuma tela lista configurações de todos os itens e nenhum contador é exibido |
| **R-4** | **sem módulo** — a configuração comercial não vira módulo, escopo ou árvore independente |
| **R-5** | **sem permissão nova** — `commercial.configurations` continua sendo o único escopo, com `view`/`create`/`update` inalterados |
| **R-6** | **destino preservado** — o uso definitivo é o **item do orçamento** (B2); a ação no Catálogo é ponte declarada, nunca destino |

| Consequência | Efeito no B1 |
| --- | --- |
| Frontend da configuração | **liberado sob a exceção `H-1`**: a tela pode existir e ser aberta **apenas** pela ação contextual **“Configurar”** do item do Catálogo, com `R-1`…`R-6` respeitadas; o que **não** é liberado é a configuração ser **destino** de si mesma, lista administrativa ou módulo — o destino definitivo continua **B2** (`P-B1-14` permanece **aberta**, §18). A tela consome `CB1-E01`…`CB1-E06` na primeira entrega; `CB1-E07`/`CB1-E08` dependem de UX própria (`C-UI-01-P02`/`P03`) |
| `CB1-E01`…`CB1-E08` | continuam especificados e implementados; **nenhum** endpoint, payload, código de erro ou permissão muda |
| Permissão e menu | `commercial.configurations` continua sendo o escopo e **`route = NULL`** (M-A) permanece correto: não há menu a publicar |
| `CB1-E03` (listagem) *(complemento)* | serve ao deep link, ao painel do item em B2 **e à retomada de rascunho do item no fluxo provisório** (`?catalog_item_id={id}&status=draft`); **não** a uma tela de catálogo nem a uma lista administrativa |
| Rascunhos órfãos | **`D-UX-02` continua em vigor dentro da exceção**: a tela identifica o estado de rascunho (`D-1`), retoma pelas APIs existentes (`D-2`: `CB1-E03` filtrado por `catalog_item_id` + `status=draft`, e `CB1-E05`) e **não** oferece descarte (`D-3`), vínculo automático com orçamento (`D-4`) nem expiração, exclusão, arquivamento ou conversão (`D-5`); a tela **exibe** as validações e transições que o servidor devolve, sem “corrigi-las” (`D-6`). O rascunho só deixa de ser órfão quando houver **B2**, e essa pendência **não** é resolvida pela exceção |
| Proibição remanescente | continua **proibido** criar aba, lista, contador, item de menu ou módulo de configuração no Catálogo “para não perder o trabalho já feito”, e continua **proibido** transformar a ação “Configurar” em destino: a existência do código `CB1-*` e da própria tela **não** autoriza nenhuma dessas formas. A exceção é **uma ação nominal**, não uma porta aberta |

**[NOTA DE MUDANÇA — R8 · errata `C-UI-01`, âncoras `A-1`…`A-6`]** Esta seção foi **substituída** pela revisão **R8**: o texto anterior (§5.2.2 na R5) proibia **qualquer** ponto de entrada no Catálogo — “nenhuma aba, nenhuma ação de linha, nenhum item de menu e **nenhum acesso temporário** em forma de ponte”. A decisão **H-1**, aprovada pelo Gerente em **17-nov-2026**, derroga essa proibição **exclusivamente** para **uma** ação contextual “Configurar” no **item do Catálogo**, sob as condições **`R-1`…`R-6`** acima. O **destino** não mudou (**B2**), a **proibição remanescente** continua valendo para todo o resto — aba, lista, contador, menu e módulo —, e a §5.2.1 recebeu o complemento correspondente (retomada de rascunho por item em `CB1-E03`). Nada além desta seção, de §13.8 (`T-HM-01`), de §18 (`P-B1-14`) e de §20.1 (critério 21) é alterado pela R8.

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

**[DECISÃO — `P-B1-19`, aprovada pelo Gerente em 11-nov-2026]** O `preview` é operação **independente**: **calcula o custo quando solicitado** e **não** é disparado por `POST /configurations/{id}/copy` (`CB1-E08`), que **copia e revalida** a configuração por conta própria e **não** devolve campo de prévia de custo (§5.2, §17.8 `R6.4-2`). Quem quiser custo **depois** de copiar faz a chamada explícita a este endpoint. Nenhum campo, `code`, envelope ou regra de arredondamento desta seção muda por causa da decisão.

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

#### 5.6.8 `CB1-E09` e `CB1-E11`: de dependência declarada a contrato entregue (`P-B1-16` encerrada)

**[R6] Registro histórico — a dependência que a R6 declarou.** O `CB1-E10` cobre criar e editar. Sem **listar** (`CB1-E09`) e sem **inativar** (`CB1-E11`), a tela do gestor (B2) não tem o que exibir antes de editar e não tem como desligar uma regra — e regra que não se desliga é regra que se apaga, o que o contrato proíbe (`§5.6.0`, sem `DELETE`). Em 10-nov-2026 as duas rotas não existiam (`grep -c 'cost-rules'` = 0) e a dependência foi registrada como **`P-B1-16`** (§18).

**[R6.3] O que mudou: a dependência virou contrato e `P-B1-16` está encerrada.** A `GRAF-COM-B1-CORR-01` implementou as duas superfícies; esta subseção passa a fixar o **contrato observado no código**, para que B2 seja construída sobre ele sem reabrir §5.6:

| Endpoint | Escopo | Permissão (`module.permission`) | Contrato |
| --- | --- | --- | --- |
| `GET /api/v1/commercial/cost-rules` | `CB1-E09` | `commercial.cost_rules` + **`view`** | filtros **`catalog_item_id`** e **`technical_sheet_version_id`** (inteiros ≥ 1, opcionais); `page` ≥ 1; `per_page` padrão **15** e teto **100** — acima do teto é **`422`**, nunca truncamento silencioso; ordenação fixa `precedence` **asc**, `id` **asc**; envelope de lista do presenter (`data` + `meta`), cada linha com `is_active` publicado em leitura |
| `PATCH /api/v1/commercial/cost-rules/{id}/status` | `CB1-E11` | `commercial.cost_rules` + **`update`** | corpo `{"is_active": <boolean>}` — **obrigatório** (`422` se ausente ou não booleano); `200` com o recurso atualizado no envelope de escrita; `404 configuration.rule_not_found` para id inexistente, de outra empresa ou descartado |
| `POST` · `PUT /api/v1/commercial/cost-rules[/{id}]` | `CB1-E10` | `commercial.cost_rules` + **`create`**/**`update`** | §5.6.2 / §5.6.3 |

| Regra de `CB1-E09`/`CB1-E11` | Detalhe (e por quê) |
| --- | --- |
| **`is_active` não entra no `E10`** | `StoreItemCostRuleRequest`/`UpdateItemCostRuleRequest` **recusam** a chave; o estado só muda pela rota de estado (`D-8`, §5.6.5). É o que `T-RL-10` (recusa no E10) e `T-RL-23` (aceite no E11) travam |
| **Desligar não é apagar** | a linha continua viva (`deleted_at` nulo) e **continua ocupando a `precedence`**: a unicidade do índice vale para a linha viva, ativa ou não (§5.6.5). `T-RL-24` prova que a regra desligada não é reaplicável com a mesma precedência |
| **Desligar não é reeditar** | `D-3` fala do `PUT` de **substituição integral**; o estado tem rota própria e **não** reescreve corpo, efeito, alvo ou condição — logo a ausência de `PUT` aqui não reabre `D-3` |
| **Transição idempotente** | `updateStatus` compara o valor atual: valor **igual** não grava, não audita e responde `200` com o recurso; valor **diferente** grava e audita `item_cost_rule.status_changed` com `before`/`after` de `is_active` (`T-RL-23`) |
| **Quem passa a ignorar a regra é a avaliação** | `ItemCostRuleMatcher::load` filtra `is_active = true` (`:76`); nada muda de significado na coluna nem no motor (§5.6.6, `D-7`) |
| **Escopo de empresa na listagem** | `paginate()` usa `forCompany($companyId)` e um `company_id` na query é **ignorado** (§8.6, `T-IS-02`): a listagem nunca publica regra de outra empresa nem revela a existência dela |
| **Permissão por operação** | `view` na leitura, `create` no `POST`, `update` no `PUT` **e** no `PATCH` — ligar/desligar é **alteração**, não criação (mesma convenção dos demais recursos do Comercial). Coerente com `D-0`: escrita é de gestor humano com auditoria; **agente** segue categoria **B** e, sem mecanismo de aprovação, fica **`deny`** |

Ordem recomendada, sem reabrir a sequência de fases (§19): **E10** (F4) → **E09** + **E11** (CORR-01) → **B2**. As duas não eram pré-requisito **técnico** de E10, mas eram pré-requisito **funcional** da tela — e são exatamente o que `T-RL-21`…`T-RL-25` passaram a travar.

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

### 5.7 [R7] `CB1-E12`…`CB1-E16` — superfície mínima de política de precificação (entregável **F6-B**)

**[DECISÃO — R7-02]** A precificação **não é operável sem configuração**: o motor sozinho só sabe responder `422 pricing.policy_missing`. A superfície abaixo é o **mínimo** que permite ao **gestor autorizado** criar e versionar política — e **nada além disso**.

| ID | Método | Rota | Permissão | Função |
| --- | --- | --- | --- | --- |
| `CB1-E12` | `GET` | `/api/v1/commercial/pricing-policies/permissions` | `commercial.pricing_policies,view` | capacidades do usuário, no padrão dos outros grupos |
| `CB1-E13` | `GET` | `/api/v1/commercial/pricing-policies` | `commercial.pricing_policies,view` | políticas da empresa + **última versão** de cada uma (id, número, markup padrão, `policy_hash`, `created_at`) |
| `CB1-E14` | `GET` | `/api/v1/commercial/pricing-policies/{id}` | `commercial.pricing_policies,view` | cabeçalho + **todas** as versões + markups por item da versão pedida (`?version=`) |
| `CB1-E15` | `POST` | `/api/v1/commercial/pricing-policies` | `commercial.pricing_policies,create` | cria a política **e a versão 1** na **mesma transação** |
| `CB1-E16` | `POST` | `/api/v1/commercial/pricing-policies/{id}/versions` | `commercial.pricing_policies,update` | cria **nova versão imutável** — nunca edita a anterior |

| Regra | Detalhe |
| --- | --- |
| O que **não** existe | `PUT`/`DELETE` de política; `PUT`/`PATCH`/`DELETE` de versão; rota de "ativar"; rota de "precificar item"; rota de seleção por contexto (§4.12.1) |
| Numeração de versão | atribuída **pelo servidor** (`max(version) + 1`), com `unique(pricing_policy_version_id, version)`; corrida resolvida pela **unicidade**, nunca por "última grava" |
| Cabeçalho da política | apenas `name` (rótulo livre, **sem** unicidade e **sem** `code` — não há campo especulativo, §9.7) |
| Payload da versão | `default_markup_percent` (string decimal, **4 casas**, `>= 0`) + `item_markups[]` (`catalog_item_id`, `markup_percent`). **Não** aceita `company_id`, `pricing_policy_id`, `version`, `policy_hash` nem chave desconhecida (whitelist fechada, como em §5.6.2) |
| Markup do item | `catalog_item_id` inexistente **ou** de **outra empresa** ⇒ **mesma** resposta `422 pricing.policy_version_invalid` com âncora `errors.item_markups.{n}.catalog_item_id` — sem revelar existência (§8.6); item repetido ⇒ mesmo código |
| Markup negativo ou escala excedida | `422 pricing.policy_version_invalid` (§11.5); o valor recebido **nunca** é arredondado para caber |
| `company_id` do cliente | **ignorado**; vem do `company.context` (`assertStoreIgnoresClientCompanyId`, B0.3) |
| Auditoria | **obrigatória** em cada `POST`: `AuditLogService::log` com `entity = 'pricing_policy'`, `entityId`, `after_json` = cabeçalho + versão (markups incluídos) e `origin` humano. **Sem** registro de auditoria a transação **não** comita |
| Isolamento | política de outra empresa em `GET`/`POST` ⇒ `404 pricing.policy_not_found`; versão de outra empresa no cálculo ⇒ idem (§8.6, T-PZ-07) |
| Respostas | `201` no `POST` com o recurso hidratado (política + versão criada); `200` no `GET`; nenhum `204` |
| Escopo de permissão | `commercial.pricing_policies`, criado por **migration de provisionamento** (**M-C**, mecanismo **R-1**, §9.6) na F6, com **`route = NULL`** — não publica item de menu |
| Sem tela nesta fase | nenhum frontend: a superfície existe para tornar a F6 **operável** por API autenticada e para a tela do gestor no **B2** (`P-B1-23`) |


---

### 5.8 [R9] `CB1-E17`/`CB1-E18` — superfície HTTP do **custo congelado** (`PC-1`)

**[DECISÃO — R9-01 · `PC-1`]** O `GRAF-COM-B2-DEV-06` entregou a **leitura** do custo congelado como `PC-1` — *“duas rotas, nenhuma escrita nova no motor”* — e a R9 a **converte em contrato** aqui, descrevendo **o que o código já faz**. O `QuoteItemCostSnapshotService` **existia** desde a `F5` e não tinha rota: `P-B1-18` (R6.4) previa exposição **adiada para o B2**, e este é exatamente o B2. A superfície **não** reimplementa o motor, **não** altera fórmula, escala ou hash: ela **chama** o serviço, **grava** o snapshot e **lê** o registro por id.

| ID | Método | Rota | Permissão | Função |
| --- | --- | --- | --- | --- |
| `CB1-E17` | `POST` | `/api/v1/commercial/configurations/{id}/cost-snapshots` | `commercial.configurations,update` | congela o custo da **versão ativa** da configuração e devolve **`201`** com o registro |
| `CB1-E18` | `GET` | `/api/v1/commercial/cost-snapshots/{id}` | `commercial.configurations,view` | devolve o snapshot **já gravado**, sem recalcular nada — **`200`** |

| Regra | Detalhe (verificado no código) |
| --- | --- |
| Pilha de middleware | a mesma de §5.1 (`token.expiration`, `auth:sanctum`, `company.context`, `password.changed`) + `module.permission` por rota; **`/{id}` numérico** (`whereNumber('id')`) nas duas |
| Por que `update` no `POST` | congelar **muda** o estado comercial do item — a partir dali o snapshot é a verdade do orçamento (§6.1) —, como em `CB1-E07` (`preview`, §5.4). **Não** há permissão nova: `PC-2` trata de **preço**, não de custo |
| Por que prefixo próprio no `GET` | o snapshot é endereçado pelo **próprio id**; a leitura **não** exige a configuração e continua possível quando ela deixa de ser reproduzível — que é exatamente quando alguém precisa ler o registro (§6.4) |
| Corpo do `POST` | **fechado em uma chave**: `{ "quantity": "1000.5000" }`. `ACCEPTED_KEYS = ['quantity']`; qualquer outra chave é **`422` sem `code`** (`StoreCostSnapshotRequest::unknownKeys`), com mensagem própria para as **15** do registro (`company_id`, ids de origem, saída do motor, `supersedes_id`) — chave desconhecida é erro de **transporte**, não de domínio (§5.6.2) |
| Contrato da quantidade | `required`, `numeric`, `gt:0`, `regex:/^\d{1,10}(\.\d{1,4})?$/` — **até 4 casas**, **sem** notação científica, porque o motor trabalha com string decimal e nunca com `float` (C7). Unidade: a **unidade-base** da versão pinada |
| Custo bloqueado **não** é recusa | `DEV-07-D01`: quando o motor não calcula (D-2/`material.zero_cost`), o snapshot **é gravado** com `result`, `cost_hash` e `calculated_at` **nulos em conjunto** e `composition_hash` presente, e a resposta é **`201`**. O motivo da pendência é público em `CB1-E07`; publicá-lo aqui criaria um nono campo fora de `PC-1`. O plano do `DEV-06` previa `422` — **corrigido** e travado em `T-PC-05` |
| Quando **é** recusa | versão pinada que deixou de ser ativa ⇒ **`409 version.not_active`** com `errors.status`, **sem** gravar (é a diferença contratual que o cliente precisa ver, `T-PC-06`); configuração inexistente **ou** de outra empresa ⇒ **`404 configuration.not_found`**, idêntico nos dois casos (§8.6) |
| Append-only | `POST` + `GET` e nada mais: **sem** `PUT`/`PATCH`/`DELETE` e **sem** listagem. Correção é **snapshot novo** (§6.5); dois `POST` idênticos produzem **duas linhas** com hashes iguais — não há deduplicação nem `upsert` (`T-PC-09`) |
| Custo × preço | **nenhuma** chave de preço no corpo e **nenhuma** escrita em `quote_item_price_snapshots` — `PC-3 = A`: o custo **não** publica preço, e a operação de preço é a de §5.8.1 (`T-PC-09`, `T-PC-10`) |
| Multiempresa | `company_id` do `company.context` (`$request->attributes->get('company_id')`), **nunca** do corpo; `find()` aplica `forCompany` **na consulta**, então snapshot de outra empresa é `404` **sem** revelar existência (§8.6, `T-PC-08`) |
| Nada é recalculado na leitura | `result`/hashes saem como o serviço gravou; `quantity` sai da coluna (`decimal(12,4)`); o `GET` **não** chama o motor (`T-PC-02`) |
| Escopo de permissão | **nenhum** escopo novo para custo: `commercial.configurations` cobre congelar e ler. O escopo `commercial.pricing` (§5.8.1) **não** é usado por estas duas rotas |
| Envelope de sucesso | `201` no `POST` com `{ "data": {...}, "message": "Custo do item congelado com sucesso." }`; `200` no `GET` com `{ "data": {...} }` — **sem** `message` (leitura não é ato). Nunca `204` |
| Campos de `data` (8, ordenados) | `id`, `quote_item_configuration_id`, `technical_sheet_version_id`, `quantity` (**string**, escala 4), `result` (envelope do motor **byte a byte**), `cost_hash`, `composition_hash`, `calculated_at` (ISO-8601). Presenter explícito, nunca `Model::toArray()` (§5.1) |
| Fora da resposta | `company_id` (contexto, §8.4), `catalog_item_id`/`technical_sheet_id` (alcançáveis pela configuração e pela versão), `created_by` (auditoria, §8.6), `insumos`/`applied_rules`/`substitutions`/`measures` (prova interna do número, insumo de `drift`/`ruleSetHash` — forma ainda não contratada), **`blockers`** (`DEV-07-P01`, `P-B1-25`) e `supersedes_id` (`DEV-07-P03`, `P-B1-26`) |

```json
{
  "data": {
    "id": 12,
    "quote_item_configuration_id": 31,
    "technical_sheet_version_id": 32,
    "quantity": "1000.0000",
    "result": { "totals": { "material": "188.1000", "resource": "1030.0000", "setup": "20.0000", "total": "1238.1000" }, "unit_cost": "1.238100" },
    "cost_hash": "9f2c…",
    "composition_hash": "41ab…",
    "calculated_at": "2026-11-20T15:18:52+00:00"
  },
  "message": "Custo do item congelado com sucesso."
}
```

*Exemplo **abreviado** em `result` (o envelope do motor é o de §5.4, sem alteração) e com snapshot **calculado**; no estado bloqueado (`DEV-07-D01`) `result`, `cost_hash` e `calculated_at` vêm `null` e `composition_hash` permanece.*

#### 5.8.1 [R9 · `PC-2`/`PC-3`] A operação de **preço** — contratada aqui, entregue no `DEV-08`

**[DECISÃO — R9-02 · `PC-2` = opção (a)]** A operação de preço terá **escopo próprio**: `POST /api/v1/commercial/cost-snapshots/{id}/price` com permissão **`commercial.pricing,create`** — *“criar escopo novo por migration: separa **configurar política** de **formar preço** — o modelo definitivo”* (`DEV-06` §7). Consequência **executada** nesta entrega: o escopo `commercial.pricing` (`name = 'Formação de preço'`) é provisionado pela migration **`2026_11_20_120000_provision_commercial_pricing_scope.php`** em **três camadas** (módulo `level 3` sob `commercial`, `order = 7`, **`route = NULL`**; template `admin`; concessão G-4R), idempotente e **não destrutiva** (`down()` inerte, reversão funcional = `is_active = 0`), com **`can_delete` sempre falso**.

| Regra | Detalhe |
| --- | --- |
| Por que provisionar **antes** da rota | mecanismo **R-1** (§9.6): escopo nasce por **migration**, na fase que **decide**; provisionar junto com a rota faria a permissão aparecer para o gestor no mesmo commit da capacidade, sem janela para o administrador decidir quem vê o quê |
| Risco assumido | **nenhuma** rota usa o escopo hoje ⇒ reverter é `is_active = 0`, sem quebrar chamada alguma; o inverso (rota viva pedindo escopo inexistente) seria `403` para todos. Registrado em `P-B1-27` |
| `route = NULL` | §5.8 não define item de menu para preço nesta fase (`P-B1-23`/`DEV-07-P04`); o escopo existe para a **matriz de perfis** e para o `module.permission` da rota do `DEV-08` |
| `PC-3 = A` — sem persistência de preço | o preço **não** é gravado nesta fase: o `DEV-07` não escreve em `quote_item_price_snapshots` e nenhuma rota devolve valor de venda. `cost_hash`/`composition_hash` continuam sendo o registro do **custo**; `price_hash` só existe quando a precificação existir (§6.3.2) |
| O que **não** existe | rota de preço (é o `DEV-08`), `PUT`/`DELETE` de preço, listagem de preços, tela e parâmetro de markup nesta superfície — `D-B1-12`/`P-B1-11` seguem valendo |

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



#### 6.3.2 [R7] `policy_hash` e `price_hash` — canonicalização determinística

**[DECISÃO — R7-05]** Os dois hashes de precificação seguem a **mesma** disciplina de §6.3 — JSON canônico, `ksort` recursivo, decimais serializados como **string** na escala do domínio, `null` explícito, `sha256` —, com **versão do algoritmo** dentro do próprio payload (`hash_version = 1`) e **nenhum** campo volátil (`now()`, `calculated_at`, `request_id`, id de requisição, ordem não determinística de `IN`).

| Hash | Payload canônico (chaves, em ordem) | O que prova |
| --- | --- | --- |
| `policy_hash` | `hash_version`, `pricing_policy_id`, `policy_version`, `default_markup_percent` (string de 4 casas **ou** `null`), `item_markups[]` ordenado por `catalog_item_id` (`{catalog_item_id, markup_percent}`) | "mesma **regra** de preço": muda a cada versão nova e **não** muda por reedição de linha de markup |
| `price_hash` | `hash_version`, `cost_snapshot_id`, `cost_hash`, `composition_hash`, `pricing_policy_version_id`, `policy_hash`, `markup_percent` (efetivo), `markup_source` (`policy_default`/`item_override`), `base_quantity`, `base_unit`, `commercial_factor`, `rounding_mode`, `rounding_scale`, `total_price`, `currency` | "mesmo **preço**": reprodutível a partir do registro gravado, sem recalcular custo nem consultar catálogo |

| Regra | Detalhe |
| --- | --- |
| `cost_hash` **dentro** do `price_hash` | sem ele, dois preços iguais sobre custos diferentes teriam o mesmo hash e a auditoria de B3 não distinguiria "preço igual" de "custo igual" |
| Snapshot de custo **identificado** | `cost_snapshot_id` + `cost_hash` + `composition_hash` (este último **lido**, nunca recalculado) |
| Política **identificada e hasheada** | `pricing_policy_version_id` + `policy_hash`: um id sozinho não prova **conteúdo** |
| `markup_source` explícito | o mesmo `0.0000` pode vir de override legítimo: a **origem** faz parte da prova |
| Quantidade congelada | `base_quantity` é a do **snapshot**; a quantidade do chamador **não** existe no contrato (`FINAL-01`) |
| Unidade e fator normalizados | `base_unit` do vocabulário fechado (`D-B1-08`) e `commercial_factor` na escala do domínio, com o mesmo valor usado no cálculo |
| Modo e escala de arredondamento | vão no hash **mesmo sendo fixos** (`HALF_UP`/2): se um dia forem decididos de outro modo, o hash antigo **não** colide com o novo |
| `total_price` autoritativo | entra o `decimal(12,2)` **já arredondado**. `unit_price`/`commercial_unit_price` **não** entram: são derivados e incluí-los criaria dois hashes para o mesmo preço |
| `currency` | `BRL` por enquanto; entra no hash para que uma moeda futura **não** reuse hashes antigos |
| Imutabilidade do que já existe | esta subseção **não** altera `composition_hash`/`cost_hash` nem snapshots F5 históricos; a precisão deles é pendência **separada** (`P-B1-22`, §18) |
| Prova | mesmo `(cost_snapshot_id, pricing_policy_version_id)` ⇒ mesmo `price_hash`, em duas execuções **e** em dois bancos (`T-PZ-03`, §13.9) |



#### 6.4 [R6.4] `drift` do snapshot — exposição HTTP adiada para o B2 (`P-B1-18`)

**[DECISÃO — `P-B1-18`, aprovada pelo Gerente em 11-nov-2026]** A **exposição HTTP** de `snapshot` e de `drift` fica **adiada para o B2**. Para a B1 isso significa, sem exceção: (a) os **serviços existentes são preservados** — `QuoteItemCostSnapshotService` e o cálculo de `composition_hash`/`cost_hash` (§6.3.1) continuam exatamente como estão; (b) **nenhum endpoint** de snapshot nem de `drift` é criado na B1 — a superfície de §5.2 continua **sem rota de snapshot/`drift`** (as rotas `CB1-E12`…`CB1-E16` que a R7 acrescenta são de **política de precificação**, §5.7, e não de snapshot); (c) o **contrato HTTP** de `drift` (rota, payload, permissão e envelope) será definido no **B2**, quando houver consumidor; (d) o adiamento **não** autoriza **remover** nem reduzir funcionalidade existente — o serviço continua entregue e provado por unidade em §13.5 (`T-SN-01`…`T-SN-05`). Registro completo em §17.8 (`R6.4-1`).

**[R9] O adiamento foi **consumido** para `snapshot` e **continua** para `drift`.** O B2 chegou: a decisão (b) descrevia a **B1**, e a R9 expôs a **leitura de custo** por duas rotas — `CB1-E17` (congelar, `201`) e `CB1-E18` (ler, `200`) — em **§5.8**. Preservado da decisão, sem exceção: (a) o **serviço não foi reimplementado** — `QuoteItemCostSnapshotService::snapshot`/`find` são os mesmos, e `find` ganhou apenas o escopo `forCompany` da leitura (item (d) do `§17.11`); (c) o **contrato de `drift`** continua **aberto ao B2** e **sem rota** — a escolha entre rota própria e bloco em `preview` **não** foi decidida pela R9, e `T-SN-04` segue sendo a prova por serviço; (d) nada foi removido. É por isso que `P-B1-18` passa a **parcialmente cumprida** (§18) e não a encerrada.

**[FATO]** O bloco abaixo permanece como **proposta de contrato de referência para o B2** — **não** é obrigação da B1 —, e a escolha entre **rota própria** e **bloco em `preview`** continua **aberta ao B2**: esta revisão **não** a decide.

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
| ler o custo da versão ativa | inventar margem, markup, piso, alíquota ou vigência (**[R7]** o **arredondamento** deixou de ser regra e não está nesta lista: é mecânica fixa, `D-F6-02`/§4.12.2) |
| congelar o custo em snapshot | calcular preço **sem** `PricingPolicy` aprovada |
| listar bloqueios ao vendedor | decidir se pode vender |
| registrar a decisão de configuração | emitir/enviar proposta (B2/B3) |
| calcular preço **pelo mecanismo** da política aprovada (§4.12) | alterar política sem aprovação humana (categoria **B**) |
| devolver `422 pricing.policy_missing` | apresentar valor "provisório" como se fosse regra |

**[INFERÊNCIA — R1]** A R0 dizia "o B1 não pode calcular preço de venda" e tratava preço como assunto exclusivo de B2/B3. A R1 corrige o **escopo** sem afrouxar a fronteira: o B1 especifica o **mecanismo** (§4.12) — contrato, estados, erros, snapshot, auditoria — e **não** os **números**, que continuam dependendo de decisão gerencial ainda não tomada (DA-03). A matemática comercial (margem, imposto, vigência) nunca é presumida: ela é **dado da política**, e sem política o B1 responde `422`, não um número. **[R7]** A exceção é o **arredondamento**, que deixou de ser parâmetro e passou a **mecânica** (`D-F6-02`, §4.12.2): fixá-lo não presume regra de negócio — presume apenas a régua com que o produto sempre apresentou centavo, e a decisão do Gerente continua sendo o **markup**.

### 7.2 DA-03 — nenhum parâmetro de precificação presumido

**[FATO]** A decisão DA-03 de `GRAF-COM-01-B` R1 determina: nenhuma fórmula, margem, piso, percentual de despesa, arredondamento ou vigência pode ser presumido; a **mecânica** é especificável, a **regra** é decisão do Gerente.

| Consequência no B1 | Detalhe |
| --- | --- |
| Nenhuma coluna de margem | `quote_item_configurations` e `quote_item_cost_snapshots` não têm `margin`, `markup`, `price` |
| Nenhum default | se um parâmetro não foi aprovado, ele não existe — não há "provisório" |
| `unit_cost` é custo | nunca é chamado de "preço unitário" em payload, rótulo ou tela |
| Percentuais são **resultado** | nenhum efeito de §4.4 aceita percentual de despesa |
| **[R7] Arredondamento não é parâmetro** | `HALF_UP`/escala 2 são **mecânica fixa** (§4.12.2, `D-F6-02`): não há campo de modo/escala na política (§9.7) nem argumento no serviço — mudá-los exige decisão contratual nova (STOP 18, §15.4) |

### 7.3 Sem `PricingPolicy` aprovada ⇒ `422 pricing.policy_missing`

**[RECOMENDAÇÃO]** Qualquer endpoint que **precise** de preço (fora do escopo do B1, previsto para B2/B3) responde:

```json
{"message": "Política de precificação não configurada.", "code": "pricing.policy_missing"}
```

com `422` — nunca um preço calculado por heurística, nunca `total × 1,3` como "padrão". O B1 **não** cria a política, não sugere valores e não bloqueia o cálculo de **custo** por causa dela.

**[R7] Ausência de configuração ≠ versão inexistente.** Os dois casos eram indistinguíveis no contrato anterior e passam a ter respostas próprias, com ações corretivas diferentes: `pricing.policy_missing` (**422**) significa "a empresa **não tem** política utilizável para este item — crie ou complete uma"; `pricing.policy_not_found` (**404**) significa "a versão **pedida** não existe ou não é desta empresa — escolha outra" (§11.5). Nenhum dos dois devolve número, e nenhum dos dois revela existência de registro de outra empresa (§8.6).

### 7.4 Autonomia A/B/C (DA-07/DA-08)

**[FATO]** A classificação por categoria vale para **toda** ferramenta de escrita: A executa com gate e categoria; B exige aprovação humana vinculada a ação + sujeito + `payload_fingerprint`; C é proibida; sem categoria ⇒ `deny`.

| Ação do B1 | Categoria | Motivo |
| --- | --- | --- |
| criar/editar **configuração** (rascunho) | **A** | não gera compromisso; reversível; custo derivado |
| `preview` de custo | **A** | leitura pura |
| criar/editar **regra de custo** | **B** para **ferramenta de agente**; **gestor humano** com `commercial.cost_rules` **não** passa por aprovação (`D-0`, §5.6.1) | a regra muda o custo de **todos** os orçamentos futuros do item: o agente precisa de aprovação de gestor com `payload_fingerprint`; o humano é contido por **permissão + auditoria** |
| criar **snapshot** | **A** (automático no vínculo) | registro, não compromisso |
| **[R7]** criar/versionar **política de precificação** | **humano autorizado: escreve direto** (permissão `commercial.pricing_policies` + auditoria + versão imutável); **ferramenta de agente: B** ⇒ `deny` sem `AutonomyPolicy` + aprovação vinculada | a política muda o preço de **todos** os orçamentos que a usarem; o humano é contido por permissão e rastro, o agente **não** pode conceder a si mesmo (`D-F6-01`, §17.9 `R7-1`) |
| qualquer envio de proposta | **B** | fora do B1 (B2/B3) |

**[R6 / `D-0`] A tabela acima classifica **ferramentas**, não **pessoas**.** A leitura da R5 — “criar/editar regra é B” para todo ator — tornava o cadastro **inexequível**, porque o mecanismo de aprovação **não existe** no produto (`grep -rln 'approval' backend/app` = **0**). `D-0` fixa: **B** é o teto da **ferramenta de agente** que escreve regra, e ela fica **`deny`** até haver `AutonomyPolicy` + aprovação (fora do escopo do B1); o **gestor humano** autorizado escreve **direto**, contido por `commercial.cost_rules` (D-B1-07) e pelo rastro de `AuditLogService` (`origin = api`, B0.1). Classificá-la como B **para o agente** é a leitura correta de DA-07; exigir aprovação **de si mesmo** do gestor não seria controle, seria bloqueio.

**[INFERÊNCIA]** A regra de custo continua sendo o ponto mais sensível do B1: ela é dado de cadastro com efeito financeiro amplo — e é o que justifica a permissão separada `commercial.cost_rules` (D-B1-07), independentemente de quem a exerce.

**[DECISÃO — R7 / `D-F6-01`, opção B] A política de preço segue a mesma leitura, com uma diferença de grau.** A política **não** é dado de item: ela é o **parâmetro comercial** que multiplica o custo, e por isso acumula os dois riscos — muda preço de muitos orçamentos **e** é o único lugar onde um número de negócio vive. O contrato fixa, sem meio-termo:

| Regra | Conteúdo |
| --- | --- |
| **Escrita humana** | restrita ao **gestor autorizado** por `commercial.pricing_policies` (`create` no `POST` de política, `update` no `POST` de versão) — §8.5 |
| **Auditoria obrigatória** | cada criação/versão grava `audit_log` com **origem humana identificável** (`origin` + `user_id` + `company_id`) **na mesma transação**; sem auditoria, não comita (§5.7) |
| **Versão imutável** | **cada** alteração produz **versão nova**; não existe `PUT`/`PATCH` de versão (§5.7) e o `policy_hash` muda a cada versão (§6.3.2) |
| **Escrita por agente** | classificada como **categoria B**: exige `AutonomyPolicy` + aprovação humana vinculada a **ação + sujeito + `payload_fingerprint`** |
| **Sem L6 ⇒ `deny`** | o mecanismo de aprovação **não existe** no produto (`grep -rln 'approval' backend/app` = **0**, medido na reconciliação). Enquanto ele não existir, **qualquer** ferramenta de agente que tente escrever política é **negada** — não "pendente", não "provisória" |
| **Permissão ≠ aprovação** | `commercial.pricing_policies` concede **capacidade** ao humano; **não** substitui a aprovação exigida do agente, e o agente **não** pode criar permissão, política nem aprovação para si |
| **L6 fora desta fase** | a R7 **não** implementa L6; criar o mecanismo de aprovação é **fase própria**, com decisão e contrato próprios |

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
| 19 | **[R6.3]** regra com `code` já usado por **outra regra** da mesma empresa, item de catálogo e versão técnica (`POST` e `PUT`) | 422 | `configuration.rule_code_duplicated` — âncora `errors.code` |
| **[R7] 20** | política inexistente, **de outra empresa** ou já removida (leitura e escrita por `{id}`) | 404 | `pricing.policy_not_found` (§11.5) |
| **[R7] 21** | versão nova com entrada inválida: markup **negativo**, escala acima de 4, `catalog_item_id` repetido, inexistente ou **de outra empresa**, chave fora da whitelist | 422 | `pricing.policy_version_invalid` (§11.5) |
| **[R7] 22** | cálculo pedido para item **sem** política utilizável (empresa sem política/versão) **ou** com política sem markup aplicável ao item | 422 | `pricing.policy_missing` / `pricing.policy_incomplete` (§11.5) |
| **[R7] 23** | cálculo pedido sobre snapshot de custo ausente, inconsistente ou com resultado bloqueado (D-2/R-16) | 422 | `pricing.cost_unavailable` (§11.5) |

**[R6] Notas a esta tabela — o que `D-2`, `D-5`, `D-6` e `D-7` mudaram nela.**

| Nota | Efeito |
| --- | --- |
| **Linha 17 é nova** (`D-2`) | `configuration.not_found` fala de **Configuração**, não de regra: usá-la no `PUT /cost-rules/{id}` seria mensagem falsa. O `code` novo é **404**, camada **L2**, só de leitura e escrita **por id** — não de conflito |
| **Linhas 20–23 são novas** (**R7**) | catálogo de **precificação** (§11.5): `404` próprio para política/versão, `422` de escrita de versão, `422` de ausência/incompletude e `422` de custo indisponível. Nenhuma delas reusa código de configuração, e **nenhuma** devolve `409` |
| **Linha 13 é de avaliação** (`D-7`) | pertence ao cálculo (`CB1-E07`/F5), onde o conjunto aplicável existe; o cadastro (`CB1-E10`) **não** a produz (ver §5.6.7) |
| **Linha 11 vale nos dois lados** (`D-5`) | na escrita, pela **consulta** que a superfície faz (`D-5`); no cálculo, quando o alvo **deixou** de existir na versão (`:746`/`:770`) |
| **As linhas 10, 12, 14 e 15 são só de escrita** | vocabulário, condição, chave monetária e `precedence` são decididos no payload; o motor não as repete (`§5.6.6`) |
| **Referência de outra empresa na escrita** (`D-6`) | fecha em **`404`** com **`configuration.reference_not_found`** (linha 18, **R6.1**): resposta **idêntica** para referência inexistente **e** para referência de outra empresa — mesmo `code`, mesmo HTTP, mesma `message`, mesma âncora de `errors` —, sem confirmar existência de registro alheio (§11.1). `configuration.item_not_found` cobre o **item**; `configuration.rule_not_found` cobre a **regra** (`{id}`) |
| **Linha 19 é nova** (`P04-F01`, **R6.3**) | a unicidade **já existia** no schema — índice `item_cost_effect_rules_company_item_version_code_unique` sobre `company_id` + `catalog_item_id` + `technical_sheet_version_id` + `code` —, logo o código **não** cria regra nova: ele impede que uma violação **já impossível de persistir** vire `500` com `SQLSTATE` no corpo, contra §8.1. A resposta é `422` com âncora em `errors.code` e a mensagem de §11.1, sem nome de índice e sem SQL |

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
| criar/editar/versionar política de precificação | `commercial.pricing_policies` (`create` no `POST` de política; `update` no `POST` de versão) | **[R7 / `D-F6-01`] humano autorizado escreve direto** (permissão + auditoria + versão imutável); **ferramenta de agente: B** ⇒ `deny` sem `AutonomyPolicy` + aprovação — permissão **não** substitui aprovação para agente (§7.4, §17.9 `R7-1`) |
| calcular preço de item (diagnóstico) | `commercial.pricing_policies,view` | **A** (leitura pura, sem escrita) |
| ver/editar ficha técnica | `technical.sheets` (existente) | inalterado |

| Regra | Detalhe |
| --- | --- |
| Sem permissão | `403` do `module.permission` (comportamento existente) |
| `permissions()` | `GET .../permissions` devolve as capacidades do usuário, como nos outros grupos |
| Regra de custo × ficha | quem só tem `commercial.cost_rules` **não** ganha escrita em ficha, e vice-versa |
| Sem escalada | nenhum endpoint do B1 altera permissões, papéis ou `GroupModulePermission` |
| Herança de permissões | **preservada integralmente** (`P-B1-20`, §17.8 `R6.4-3`): escopo **nunca concedido explicitamente** continua **herdando** do módulo-pai, exatamente como implementado na B1 (`PermissionService`, ordem `super_admin` → concessão viva → **revogação explícita** → herança) — os testes existentes **permanecem**, e **nenhuma** regra de autorização, migration ou provisionamento muda nesta revisão; mudança futura exige **decisão contratual específica** |

### 8.6 Isolamento multiempresa (prova exigida)

| Regra | Detalhe |
| --- | --- |
| Toda consulta | `forCompany($companyId)` (convenção §2.7 do `GRAF-COM-B0`) |
| `company_id` do cliente | **ignorado**; vem do `company.context` |
| Insumo de outra empresa | `422 composition.reference_unresolved` — **mesma** resposta de insumo inexistente (§4.13); nada na resposta distingue os dois casos |
| Configuração/regra de outra empresa | `404` — `configuration.not_found` / `configuration.rule_not_found` (`D-2`); a resposta é **idêntica** à do registro inexistente |
| Referência da regra de outra empresa | `404` — `configuration.reference_not_found` (**R6.1**, `D-6`): `technical_sheet_version_id`, `value_material_id` e `value_resource_id` estrangeiros respondem o **mesmo** corpo de uma referência inexistente, sem expor identificador nem existência |
| **[R7]** Política/versão de **outra empresa** | `404 pricing.policy_not_found` — **mesma** `code`, HTTP, `message` e âncora do caso "versão inexistente" na própria empresa (`T-PZ-07`) |
| **[R7]** Item de catálogo de **outra empresa** em `item_markups[]` | `422 pricing.policy_version_invalid`, **idêntico** ao de item inexistente, ancorado no **nome do campo** (`errors.item_markups.{n}.catalog_item_id`), **sem** ecoar id (§5.7) |
| **[R7]** Isolamento **entre tabelas relacionadas** | a consulta de markups filtra **`company_id` E `pricing_policy_version_id`** (§9.7): um `pricing_policy_version_id` correto **não** basta para ler linha de outra empresa, e nenhuma linha estrangeira entra no `price_hash` |
| Prova | `VerifiesCompanyIsolation` (`tests/Support/VerifiesCompanyIsolation.php`, B0.3) aplicado a `/commercial/configurations` e `/commercial/cost-rules` — §13.6 |


---

## 9. Estruturas de dados (só L2) e migrations

### 9.1 Migrations novas, todas em `migrations-core`

**[FATO]** O caminho operacional é `backend/database/migrations-core` (`php artisan make:migration` já grava lá); `backend/database/migrations` está congelado (`CoreMigrationPaths`). **Nenhuma** migration toca tabela existente de ficha, material, recurso ou catálogo — todas são `Schema::create`.

| # | Migration | Tabela | Observação |
| --- | --- | --- | --- |
| M1 | `create_quote_item_configurations_table` | `quote_item_configurations` | cabeçalho + medidas + versão pinada |
| M2 | `create_quote_item_configuration_choices_table` | `quote_item_configuration_choices` | um valor por atributo |
| M3 | `create_item_cost_effect_rules_table` | `item_cost_effect_rules` | condição → efeito |
| M4 | `create_item_cost_effect_rule_options_table` | `item_cost_effect_rule_options` | apoio de `attribute_option_in` |
| M5 | `create_quote_item_cost_snapshots_table` | `quote_item_cost_snapshots` | append-only (§6.2) |
| **M6–M9** | **[R7]** `create_pricing_policies_table`, `create_pricing_policy_versions_table`, `create_pricing_policy_item_markups_table`, `create_quote_item_price_snapshots_table` | `pricing_policies`, `pricing_policy_versions`, `pricing_policy_item_markups`, `quote_item_price_snapshots` | **F6**: política versionada, markups por item e snapshot de preço — detalhe em **§9.7** |

**[R7] O B1 passa de cinco para nove migrations de estrutura** (M1–M5 na **F2**, M6–M9 na **F6**), fora as **três** de provisionamento de escopo do mecanismo **R-1** (M-A/M-B entregues na F3-SC e **M-C** na F6, §9.6). Nenhuma delas toca tabela existente: todas são `Schema::create`, e nenhuma altera as tabelas de ficha, material, recurso ou catálogo.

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

> **[ERRATA ERR-01 — C-02 — 2026-11-16]** O parágrafo acima está incompleto desde o **FIX-01** (`GRAF-COM-B1-F7-H2-P10-VAL`): em base **migrada** o catálogo comercial **não é zero**. `migrate` cria (i) a raiz `commercial` (`resolveParentModule`, `2026_11_04_120000:134`, com `parent_module_bootstrapped` no log), (ii) os dois escopos `commercial.configurations` e `commercial.cost_rules` (M-A) e (iii) `commercial.pricing_policies` (M-C). **Fonte única de cada slug:** M-A = raiz + 2 escopos · M-C = `pricing_policies` · `migrate` = **11** slugs no total · `CoreModuleSeeder` = **22** slugs, **sem** nenhum dos três. `commercial.customers`/`catalog`/`categories` **continuam** vindo só do seeder (`DG-05`, em **fase própria** — não é promessa de `migrate`). Em produção o caminho de catálogo é `gpros:provision-instance` (`DG-01`) e **módulo novo não é concedido a tenant existente** (`DG-07`). Detalhe e critérios em `docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md` §5.2.

| Item | Ação |
| --- | --- |
| Migrations de provisionamento | **M-A** (`…_120000_provision_commercial_cost_scopes_navigation.php`) — escopos `commercial.configurations` e `commercial.cost_rules`, `level 3` sob `commercial`, `route = NULL`; **M-B** (`…_120100_provision_commercial_cost_rules_permissions.php`) — camada 2 do template `admin` + camada 3 (G-4R para o gestor). **Entregues em F3-SC** |
| `CoreModuleSeeder` | **não** é alterado: seeder é provisioning de desenvolvimento e reativaria `is_active` (regra **R6**); em F3 o seeder ficou intocado (relatório F3 §3.4) e o catálogo de slugs de teste foi ajustado para 24 |
| Menu lateral | **[RECOMENDAÇÃO]** **nenhum** item novo: a configuração é aberta a partir do item de catálogo (evita migrar `modules.order` e evita decisão de IA/menu como a DP-01 do `GRAF-UX-03`) — por isso `route = NULL` |
| Migration de navegação | **M-A** é a única migration de navegação e nasce **sem rota**: ajustar `modules.order`/menu só em F3-CF, se houver decisão de produto |
| `php artisan gpros:provision-core` | idempotente, roda o seeder de dev; **não** cria os escopos de custo (papel da migration) — e, por `DG-01`, **não é caminho de produção**: ver `[ERRATA ERR-01 — C-01]` |


---

### 9.7 [R7] Modelo de dados da precificação (`F6`)

**[DECISÃO — R7-04]** Quatro tabelas novas em `migrations-core`, **M6–M9**, todas `Schema::create`, com `down()` simétrico, e **sem nenhum campo especulativo**: não há `context_key`, `valid_from`, `valid_to`, `is_active`, `code`, moeda estrangeira, piso, tributo ou "observação". Cada um desses seria **decisão** do Gerente (DA-03), não preparação de schema.

| # | Tabela | Colunas | Restrições |
| --- | --- | --- | --- |
| **M6** | `pricing_policies` | `id`, `company_id` → `companies`, `name` (varchar 120), `created_by`, `created_at`, `updated_at` | `index(company_id)`; **sem** unicidade de `name`; FK `company_id` com `restrictOnDelete` |
| **M7** | `pricing_policy_versions` | `id`, `company_id`, `pricing_policy_id` → `pricing_policies`, `version` (unsigned int), `default_markup_percent` (**decimal(9,4) nullable**), `policy_hash` (char 64), `created_by`, `created_at` | `unique(pricing_policy_id, version)`; `index(company_id, pricing_policy_id)`; **append-only** (sem `updated_at`) |
| **M8** | `pricing_policy_item_markups` | `id`, `company_id`, `pricing_policy_version_id` → `pricing_policy_versions`, `catalog_item_id` → `catalog_items`, `markup_percent` (**decimal(9,4) not null**), `created_at` | `unique(pricing_policy_version_id, catalog_item_id)`; `index(company_id, catalog_item_id)`; `cascadeOnDelete` na versão |
| **M9** | `quote_item_price_snapshots` | `id`, `company_id`, `quote_item_cost_snapshot_id` → `quote_item_cost_snapshots`, `pricing_policy_version_id` → `pricing_policy_versions`, `markup_percent` (decimal(9,4)), `markup_source` (varchar 20), `total_price` (**decimal(12,2)**), `unit_price` (decimal(16,6)), `commercial_unit_price` (decimal(16,6) nullable), `policy_hash` (char 64), `price_hash` (char 64), `calculated_at`, `created_by`, `supersedes_id` (self FK, nullable) | **append-only** (§6.5 por analogia); `index(company_id, quote_item_cost_snapshot_id)`; `index(company_id, price_hash)`; `restrictOnDelete` nas duas FKs de origem |

**[FATO] `company_id` repetido em M7, M8 e M9 é redundante por normalização e obrigatório por contrato.** Ele é derivável por `JOIN`, mas só confiando na cadeia inteira — e o `forCompany($companyId)` (§2.7 do `GRAF-COM-B0`) filtra por **coluna**, em toda consulta. A redundância controlada é o que permite provar isolamento **entre tabelas relacionadas**: a leitura de markups filtra `company_id` **e** `pricing_policy_version_id`, então um id de versão correto **não** dá acesso a linha de outra empresa (§8.6, `T-PZ-07`).

| Precisão | Escala | Por quê |
| --- | --- | --- |
| `markup_percent` | `decimal(9,4)` | 4 casas é a granularidade de decisão do Gerente; `0.0000` é **valor legítimo** de override e não pode ser confundido com ausência (§4.12.2) |
| `total_price` | `decimal(12,2)` | é o **autoritativo** e já vem arredondado (`HALF_UP`, 2); é o que entra no `price_hash` |
| `unit_price`, `commercial_unit_price` | `decimal(16,6)` | derivados **informativos**; 6 casas evitam perda visual em itens de preço baixo e não são usados em conta |
| quantidade e fator comercial | **não** são copiados | ficam no snapshot de **custo** (F5), que é a **fonte única** — copiá-los criaria uma segunda verdade (`FINAL-01`) |
| `policy_hash`, `price_hash` | `char(64)` | `sha256` hexadecimal: tamanho fixo, índice estável |

**[PENDÊNCIA] O que este modelo deliberadamente não tem** — e que exige decisão própria antes de virar coluna: **vigência** (não decidida em nenhum `DP-*`), **contexto comercial** (`DP-F`/`DP-M`), **piso/preço mínimo** (`DP-C`), tributos e comissões, e `is_active` de política. Registro: §18 (`P-B1-24`).



## 10. Sequência de implementação (fases do B1)

**[RECOMENDAÇÃO]** **sete fases (F1–F7)** — a R1 dizia “seis fases” por erro de contagem (C3) —, cada uma com entrega verificável e **sem** big bang. A ordem existe por um motivo técnico: F1 é a única que toca L3 e precisa ficar verde **antes** de existir qualquer código comercial, senão um defeito de extração e um defeito de L2 chegam juntos e não se distinguem. As **condições para iniciar** cada fase estão em **§10.3** (gate único) e repetidas, como dependência, em §19.

| Fase | Entrega | Toca L3? | Migration | Critério de aceite |
| --- | --- | --- | --- | --- |
| **F1** | Extração do núcleo: `TechnicalSheetCostComposition` + 3 DTOs de etapa, `…Projector`, `CostInsumoResolver`, `CostInsumoMap`, `calculateFromComposition()`, `evaluateComposition()` | **sim** (só aditivo) | nenhuma | §3.8 verde + 19 testes de `TechnicalSheetCostCalculationTest` intactos |
| **F2** | Migrations M1-M5, models, presenters, factories | não | **5** | `php artisan migrate` + suíte existente verde |
| **F3** | Configuração: service, `Store/UpdateQuoteItemConfigurationRequest`, controller, rotas, `/options`, `/permissions` | não | — | §8.2 itens 1-9 **e 16** (R4) cobertos por feature test |
| **F4** | Regras de custo: `CostRuleValidator`, controller, rotas, `copy` + **núcleo de hash** (`composition_hash`/`cost_hash`, §6.3.1) | não | — | §8.2 itens 10-15 + conflito §4.6 + `T-HS-01…03` |
| **F5** | `preview` (wiring motor) + `QuoteItemCostSnapshotService` + **persistência dos hashes (§6.3.1)** + `drift` (serviço; **exposição HTTP adiada ao B2** — `P-B1-18`, §6.4) + `copy` (sem prévia — `P-B1-19`, §5.4) | não | — | §5.4, §6.3, §6.4 |
| **F6** | **Dois entregáveis** — **F6-A (motor)**: `PricingService` + `PricingPolicy`/`PricingPolicyVersion` + `PriceResult` + **hashes de preço** (`policy_hash`/`price_hash`) + os seis `pricing.*` + snapshot de preço; **F6-B (configuração operacional)**: `CB1-E12`…`CB1-E16` (§5.7) + permissão `commercial.pricing_policies` por migration (R-1) | não | **4** (M6–M9, §9.7) **+ 1** de provisionamento (M-C) | T-PZ-01…09 (§13.9) verdes **com política de fixture** (H1); superfície de §5.7 com política **real** criada por gestor (H3); sem política real ⇒ `422 pricing.policy_missing` |
| **F7** | Homologação: feature tests completos, isolamento (§13.6), roteiro de navegador, relatório | não | — | matriz §13 toda verde + evidências |

### 10.1 Arquivos previstos

| Fase | Criados | Alterados |
| --- | --- | --- |
| F1 | `TechnicalSheets/Support/Cost/TechnicalSheetCostComposition.php`, `CompositionStage.php`, `CompositionMaterialLink.php`, `CompositionResourceLink.php`, `TechnicalSheetCostCompositionProjector.php`, `TechnicalSheetCostInsumoResolver.php`, `CostInsumoMap.php` | `TechnicalSheetCostService.php`, `TechnicalSheetReadinessService.php` |
| F2 | 5 migrations, `Models/QuoteItemConfiguration.php`, `QuoteItemConfigurationChoice.php`, `ItemCostEffectRule.php`, `QuoteItemCostSnapshot.php` + presenters/factories | — (**sem** `CoreModuleSeeder`: escopos por migration, §9.6) |
| F3 | `Services/ItemConfigurationService.php`, `Requests/StoreQuoteItemConfigurationRequest.php`, `Requests/UpdateQuoteItemConfigurationRequest.php`, `Controllers/ItemConfigurationController.php`, `Routes/api.php` (grupo novo) | — |
| F4 | `Services/CostRuleValidator.php`, `Support/Cost/CompositionHasher.php` (canonicalização §6.3: `composition_hash` + `cost_hash`), `Controllers/ItemCostRuleController.php`, `Requests/*RuleRequest.php` | `Routes/api.php` |
| F5 | `Services/QuoteItemCostSnapshotService.php` (grava os dois hashes, §6.3.1), `Services/CompositionAssembler.php` (pipeline §4.11) | `Controllers/ItemConfigurationController.php` |
| F6 | `Services/PricingService.php`, `Support/Pricing/PricingHasher.php` (§6.3.2), `Support/Pricing/PricingCodes.php` (§11.5), `Support/Pricing/PriceResult.php`, `Support/Pricing/PricingException.php`, `Models/PricingPolicy.php`, `PricingPolicyVersion.php`, `PricingPolicyItemMarkup.php`, `QuoteItemPriceSnapshot.php`, `Requests/StorePricingPolicyRequest.php`, `Requests/StorePricingPolicyVersionRequest.php`, `Controllers/PricingPolicyController.php`, migrations **M6–M9** (§9.7), migration de provisionamento do escopo `commercial.pricing_policies` (**M-C**, mecanismo **R-1**, §9.6) | `Routes/api.php` (**sem** `CoreModuleSeeder`) |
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
| F6 exigir **qualquer** parâmetro de negócio de precificação (alíquota, margem, piso, percentual de despesa, vigência, contexto) | **STOP**: DA-03 — o parâmetro é decisão do Gerente (D-B1-12/§18), nunca default de código |
| **[R7]** F6 tentar tornar **configurável** o arredondamento (campo na política, argumento no serviço, `enum` de modo) | **STOP**: `D-F6-02` fixa `HALF_UP`/2 como **mecânica** (§4.12.2); mudá-la exige decisão contratual nova (STOP 18) |
| **[R7]** F6 iniciar sem os docblocks de `result.quantity` corrigidos (`P-B1-21`) | **STOP**: risco de erro **1.000×** silencioso entre a quantidade do envelope e a do snapshot (`ACH-01`) |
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
| **F6** — **F6-A** (motor) e **F6-B** (configuração operacional) | **`D-B1-12` homologada — opção (a), §15.2.2** + **`D-F6-01` e `D-F6-02` homologadas (R7)** + **docblocks de `result.quantity` corrigidos** (`P-B1-21`) + **autorização específica**. A **F6-A** começa **sem** valor aprovado (política de **fixture**, H1) e responde `422 pricing.policy_missing` (§7.3); a **F6-B** começa com F6-A verde. **Nenhum** parâmetro é presumido (DA-03) e **nenhum** valor vai a produção sem decisão do Gerente (`P-B1-11`) |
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
| `configuration.rule_code_duplicated` | 422 | L2 (escrita de regra) | **[R6.3]** Já existe regra com este código nesta versão do item. |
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

**[R6.3] `configuration.rule_code_duplicated` — aplicação, âncora e fronteira com a precedência.** A **décima nona** constante de L2 (`ItemCostCodes::RULE_CODE_DUPLICATED`, `:103`) fecha a lacuna **`P04-F01`**:

| Item | Definição |
| --- | --- |
| **Aplicação** | `POST`/`PUT` de `CB1-E10`, quando o `code` enviado já pertence a **outra regra** da mesma empresa, item de catálogo e versão técnica. O escopo é exatamente o do índice `item_cost_effect_rules_company_item_version_code_unique`; `T-RL-20` prova que o mesmo `code` em **outro item** continua escrita legítima (`201`) |
| **HTTP / camada** | `422`, camada **L2** (escrita de regra), âncora **`errors.code`**. **Não** é `409`: §11.1 reserva `409` a `locked` (versão ativa) e a `rule_conflict`, que é de **avaliação** (`D-7`) |
| **Como é detectado** | **Não há conferência sequencial nova.** A unicidade é do índice; `ItemCostRuleService::saveOrConflict` (`:689-708`) traduz a `UniqueConstraintViolationException` por **nome de índice** (`violatesIndex`, `SQLSTATE 23000` **e** `for key '…'` na mensagem): precedência ⇒ `rule_precedence_duplicated` em `errors.precedence`; `code` ⇒ `rule_code_duplicated` em `errors.code`; **qualquer** outro `23000` (inclusive o `uq_` do pivot de opções) continua subindo intacto |
| **Por que não vira `500`** | antes, o `UniqueConstraintViolationException` subia sem tradução e a resposta era **`500` com `SQLSTATE` no corpo** — contra §8.1. A violação **nunca** foi persistível; o que faltava era o envelope |
| **Por que o nome do índice é a chave** | sem a segunda condição (`for key`), qualquer chave duplicada viraria “precedência repetida” e a tela apontaria o **campo errado** — exatamente o `P04-F01`. A tradução por índice mantém os dois conflitos separados |
| **Estado da implementação** | **[R6.3] Entregue e verde** (`T-RL-19`, §13.4); `ItemCostCodes` passa a **19** constantes `configuration.*` — o teste de fronteira de `ItemConfigurationServiceTest` foi ajustado de 18 para 19 e a fronteira de fase continua a mesma (configuração **não** emite código de regra) |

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

**[R6.3] O `422` de `rule_code_duplicated` segue este mesmo formato**, com `errors` ancorado em **`code`** (`{"errors": {"code": ["Já existe regra com este código nesta versão do item."]}}`) e **sem** nome de índice, `SQLSTATE` ou SQL no corpo: a tradução da violação é do serviço (§11.1, `saveOrConflict`), não do handler, e o cliente recebe o mesmo envelope dos demais `422` de escrita.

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

### 11.5 [R7] Catálogo de precificação (`pricing.*`)

**[DECISÃO — R7-06]** Os códigos de precificação são **seis** e vivem em classe própria — `App\Modules\Commercial\Support\Pricing\PricingCodes` —, **não** em `ItemCostCodes`. Motivo medido: `ItemCostCodes` é o catálogo de **configuração** de item (**19** constantes `configuration.*`, **96** chamadores) e o próprio docblock da classe declara que `cost.*`/`pricing.*` pertencem ao F6; misturá-los faria a fronteira de fase (teste de `ItemConfigurationServiceTest`) medir a coisa errada.

| Código | HTTP | Camada | Mensagem (pt-BR) | Quando é emitido (e o que **não** é) |
| --- | --- | --- | --- | --- |
| `pricing.policy_missing` | `422` | L2 | Política de precificação não configurada. | a empresa **não tem** política utilizável para o item (nenhuma política/versão). **Não** é "versão inexistente" (404) nem "entrada inválida" (422 de escrita) |
| `pricing.policy_incomplete` | `422` | L2 | Política de precificação incompleta para este item. | a política **existe e foi escolhida**, mas falta campo exigido: sem `default_markup_percent` **e** sem override do item (`errors.markup_percent`) |
| `pricing.policy_version_invalid` | `422` | L2 | Versão de política de precificação inválida. | **escrita**: markup negativo, escala > 4, item repetido, item inexistente/de outra empresa, chave fora da whitelist (§5.7). Nunca emitido no cálculo |
| `pricing.policy_not_found` | `404` | L2 | Política de precificação não encontrada. | a **versão/política pedida** não existe **ou** é de outra empresa — **mesma** resposta nos dois casos (§8.6). **Não** é ausência de configuração (422) |
| `pricing.cost_unavailable` | `422` | L2 | Custo do item indisponível para precificação. | o **custo** não está disponível: snapshot ausente/inconsistente, resultado bloqueado (D-2/R-16) ou `totals.total` não numérico. `errors` traz `cost_snapshot_id` ou os `calculation_blockers` herdados |
| `pricing.invalid_result` | `500` | L2 | Resultado de precificação inválido. | **invariante interno** violado: `total_price` não fecha com a fórmula, hash não reproduz, `unit_price` inconsistente. É erro de **programação**, não de entrada — e **falha** o teste em vez de "consertar" o número |

| Regra | Detalhe |
| --- | --- |
| **`pricing.quantity_mismatch` não existe** | `FINAL-01`: a quantidade vem **só** do snapshot. O código foi **eliminado** do contrato, e nenhuma seção da R7 o reintroduz |
| Fronteira de camada | `pricing.*` é **L2** e **não** substitui `cost.blocked`, `material.zero_cost`, `stage.resource_zero_cost`, `version.not_active` nem os 15 de R-16 (§11.2): quando o motor bloqueia, a resposta continua sendo a do **motor**, e `pricing.cost_unavailable` apenas **encaminha** o bloqueio |
| `code` aditivo | como em §11.3, o `code` **não** substitui `message`/`errors` |
| Sem vazamento | nenhuma mensagem cita id, nome de índice, `SQLSTATE` ou registro de outra empresa (§8.1, §8.6) |
| Fonte única | o catálogo é **este**; os nomes acima são constantes de `PricingCodes` a partir da **F6** |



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


| T-RL-16 | **[R6.3]** `remove_resource` **sem** `value_resource_id` ⇒ `422 configuration.rule_effect_unsupported`, **sem** gravar, no `POST` **e** no `PUT`; `remove_resource` **com** valor continua `201`/`200` e avaliável | `P-B1-17(b)` / achado `A-1`: a escrita passou a espelhar o aplicador (`ItemCostEffectApplier:620-624`), que já recusava a regra no cálculo — cadastro que o cálculo jamais aprova é defeito, não tolerância |
| T-RL-17 | **[R6.3]** corrida de `precedence` no `POST`: a segunda escrita perde o `EXISTS` e bate no índice ⇒ `422 rule_precedence_duplicated` com `errors.precedence`, **sem** linha órfã e **sem** pivot | `F4-FIX-05`: `saveOrConflict` traduz `UniqueConstraintViolationException` **por nome de índice**; a transação desfaz tudo |
| T-RL-18 | **[R6.3]** a mesma corrida no `PUT` ⇒ `422` e a regra **anterior** continua íntegra (corpo, `option_ids` e auditoria) | `D-3`: substituição integral só vale quando a transação commita — falha não deixa metade aplicada |
| T-RL-19 | **[R6.3]** `code` duplicado no escopo item+versão ⇒ `422 configuration.rule_code_duplicated` com `errors.code`, **sem** `SQLSTATE` e **sem** virar conflito de precedência | `P04-F01` / §8.2 linha 19: a tradução é por **nome de índice**, não por `SQLSTATE` — é o que mantém `code` e `precedence` separados |
| T-RL-20 | **[R6.3]** o `code` é único **só** dentro de empresa+item+versão: o mesmo `code` em **outro item** é `201`, sem sobrescrever nem recusar | escopo exato do índice `…_code_unique` (4 colunas) |
| T-RL-21 | **[R6.3]** `GET` filtra por `catalog_item_id`/`technical_sheet_version_id`, ordena por `precedence` e `id`, publica `meta` de paginação, devolve o **corpo completo** (§5.6.2) e **não** publica regra de outra empresa | `CB1-E09` (§5.6.8) + `T-IS-02`; `options` resolvido prova `D-4` na leitura |
| T-RL-22 | **[R6.3]** `per_page` — padrão, valor válido, **acima do teto**, zero e não numérico — é **recusado**, nunca truncado em silêncio | §5.2.1 / `D04`: o `Request` é a camada que **informa** o erro |
| T-RL-23 | **[R6.3]** `PATCH /status` inativa, **repete** o mesmo valor (`200`, sem gravar e sem auditoria nova), reativa e **não** libera a `precedence` | `CB1-E11` / `D-8` (§5.6.8): transição idempotente, desligar ≠ apagar |
| T-RL-24 | **[R6.3]** `PATCH /status` de regra inexistente **e** de outra empresa ⇒ `404 configuration.rule_not_found` idêntico; forma inválida (`status` textual, corpo vazio, booleano inválido) ⇒ `422`; `is_active` **não** entra no `E10` | `D-2` + `D-8`: o estado tem rota própria e o escopo é o do `company.context` |
| T-RL-25 | **[R6.3]** permissão **por operação**: sem `view` a listagem é `403`; sem `update` o `PATCH` é `403` **e nada muda** | `D-0` + §5.6.8: leitura e escrita exigem habilidades distintas no mesmo escopo `commercial.cost_rules` |

**[R6.3] Por que dez linhas novas, e não uma reescrita.** As linhas `T-RL-09`…`T-RL-15` continuam **intactas**: elas travam o contrato de `CB1-E10` e o resultado da R6.2. O que faltava era **caso nomeado** para o que a `CORR-01` fechou — `T-RL-16` para a dívida `P-B1-17(b)`, `T-RL-17`/`T-RL-18` para a corrida de `F4-FIX-05`, `T-RL-19`/`T-RL-20` para a unicidade de `code` (`P04-F01`) e `T-RL-21`…`T-RL-25` para `CB1-E09`/`CB1-E11` (§5.6.8). A F4 passa de **19** para **29** linhas e o total de **68** para **78**; com a guarda de §13.4.1 fecha em **84** (§13.10). Nenhuma linha anterior foi renumerada, dividida ou removida.

#### 13.4.1 Guarda `DD-01` — remoção de opção/atributo do catálogo (obrigatória antes da F4)

**[R6.3] A guarda existe porque a FK já existia.** Duas FKs apontam para `catalog_attribute_options` e ambas são `restrictOnDelete`: `quote_item_configuration_choices` (FK-09, `catalog_attribute_option_id`) e `item_cost_effect_rule_options` (FK-23, `catalog_attribute_option_id`). Sem guarda, apagar uma opção **em uso** terminava em `1451` — erro de banco que vira **`500`** sem mensagem de negócio, contra §8.1. `DD-01` foi declarada **obrigatória antes da F4** (`F2-02`/`F2-03`) e a `CORR-01` a implementou em `CatalogItemService`:

| Item | Definição |
| --- | --- |
| **Onde roda** | `assertOptionsNotReferenced(companyId, optionIds)` (`:551-576`) e `assertAttributesNotReferenced()` (`:586-603`), chamadas **antes** do `DELETE` em `syncOptions` (`:529`) e em `syncAttributes` (`:466`), **dentro** de `DB::transaction` (`:153`) — a recusa não deixa escrita parcial, embora a característica já tenha sido gravada e as opções sincronizadas antes do cálculo do que sai |
| **O que conta** | as duas referências, por `count()` e **no escopo da empresa** da característica: `quote_item_configuration_choices` e `item_cost_effect_rule_options` |
| **Recusa** | `ValidationException::withMessages(['attributes' => [ … ]])` ⇒ **`422`** com `errors.attributes` — **sem** `code` de §11.1, porque é erro de forma do recurso de catálogo (mesmo padrão dos demais `422` do `UpdateCatalogItem`), não código do domínio comercial |
| **Mensagem** | `CatalogItemService::optionInUseMessage` (§DD-01): `Não é possível remover esta opção: ela está em uso por {N} itens de proposta configurados e por {M} regras de custo. Mantenha a opção ou desvincule-a antes de salvar.` — com as partes no singular quando valem 1 (`1 item de proposta configurado`, `1 regra de custo`) e só as que não zeraram |
| **Característica inteira** | o mesmo portão: as opções caem por `cascadeOnDelete`, então `assertAttributesNotReferenced` reúne as opções removíveis e aplica `assertOptionsNotReferenced` antes de apagar |
| **Isolamento** | a contagem é **por empresa** (`where company_id`): referência de outra empresa **não** bloqueia a minha remoção — e não é lida |

| ID | Teste | Asserção |
| --- | --- | --- |
| T-DD-01 | opção referenciada por **escolha de configuração** (`quote_item_configuration_choices`) ⇒ `422` | opção **preservada** no banco e `errors.attributes` com a frase da contagem de configurações |
| T-DD-02 | opção referenciada por **conjunto de regra de custo** (`item_cost_effect_rule_options`, FK-23) ⇒ `422` | opção preservada; é a FK que a F4 introduziu e que a guarda passou a respeitar |
| T-DD-03 | **as duas** referências ao mesmo tempo ⇒ `422` | a frase soma as **duas** contagens (“… e por …”), em vez de esconder uma delas |
| T-DD-04 | opção **livre** ⇒ `200` | opção removida e o resto do item intacto — a guarda não bloqueia o caminho legítimo |
| T-DD-05 | remoção da **característica inteira** com opção em uso ⇒ `422` | nenhuma opção e nenhuma característica apagada: o `cascade` não contorna o portão |
| T-DD-06 | referência de **outra empresa** ⇒ remoção **permitida** | `200`; a contagem é `where company_id` e não lê registro alheio (§8.6) |

**[R6.3] Controle negativo exigido.** `NC-D1`: neutralizar `assertOptionsNotReferenced` (retorno imediato) tem de **derrubar** os seis casos — e derrubou os seis —; o arquivo foi restaurado **byte a byte** (`shasum -a 256` idêntico) antes da rodada oficial. Sem esse controle, os seis casos seriam compatíveis com “a guarda nunca foi chamada”.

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
| T-SN-02 | snapshot é imutável (sem `PUT`/`PATCH`/`DELETE`) | **[R9]** as **duas** rotas de §5.8 existem, e **só** elas: `POST …/configurations/{id}/cost-snapshots` e `GET …/cost-snapshots/{id}` (antes da R9: rota inexistente) + model |
| T-SN-03 | `supersedes_id` encadeia correção | 2 snapshots |
| T-SN-04 | `drift` detecta mudança de custo sem mudança de composição | flags |
| T-SN-05 | snapshot não pede preço | sem campo monetário além de custo |

**[R6.4]** `T-SN-04` continua sendo teste de **serviço** — compara `composition_hash`/`cost_hash` diretamente e **não** depende de rota de `drift`, que a B1 **não** expõe por HTTP (`P-B1-18`, §6.4). `T-SN-05` verifica a **forma** do registro de snapshot (nenhum campo monetário além de custo) e também **não** exige endpoint próprio. A matriz **não** pode exigir rota inexistente.

**[R9] A exceção acima vale para `drift`, e deixou de valer para o snapshot.** `T-SN-02` foi **emendado**: afirmar “rota inexistente” para o snapshot seria falso desde que `CB1-E17`/`CB1-E18` existem (§5.8), então a linha passou a exigir **exatamente** as duas rotas e a ausência de `PUT`/`PATCH`/`DELETE` — asserção mais **forte**, não mais fraca. `T-SN-01`/`T-SN-03` continuam de **serviço** (o `supersedes_id` de `T-SN-03` segue **sem rota**, `P-B1-26`) e `T-SN-04`/`T-SN-05` continuam como a R6.4 registrou. A cobertura **de rota** do custo congelado está em §13.11 (`T-PC-01`…`T-PC-10`).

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
| T-HM-01 | **[R8]** abrir item do catálogo → **acionar a ação contextual “Configurar”** (a única entrada autorizada por `H-1`, §5.2.2) → criar configuração → `preview` com dados reais | captura + JSON do roteiro, com o passo de abertura registrado (controle acionado, rota de destino e ausência de menu, aba, lista e contador) |
| T-HM-02 | regra de área altera consumo (expectativa derivada da API, não escrita à mão) | JSON comparado |
| T-HM-03 | bloqueio real do motor (D-2) exibido no caminho comercial | captura do `blockers` |
| T-HM-04 | zero escrita: contagem de métodos não seguros = só `POST` de login | `unexpectedWrites = 0` |
| T-HM-05 | `consoleErrors = 0` / `unexpectedApiErrors = 0` | log do roteiro |

**[FATO]** O runner oficial é `infrastructure/tests/run-suites.sh suites` (ambiente MySQL 8.0 exclusivo em Docker, rede `internal`, execução serial por lock). **[RECOMENDAÇÃO]** as evidências de T-HM seguem o padrão das fases anteriores (Chrome headless + CDP, 1600 × 1000, login real, saída em `docs/reports/evidence/GRAF-COM-B1/`). **[R8]** `T-HM-01` e `T-HM-03` foram **compatibilizados** com a exceção `H-1` (§5.2.2) e **permanecem abertos** até a execução integrada real: a decisão remove um impedimento de **método** (antes não havia caminho comercial navegável autorizado), **não** substitui a evidência. `T-HM-02`, `T-HM-04` e `T-HM-05` estão **intocados**.

### 13.9 [R1] F6 — precificação (mecanismo)

| ID | Teste | Asserção |
| --- | --- | --- |
| T-PZ-01 | **ausência de configuração** ⇒ `422 pricing.policy_missing` | **nenhum** valor numérico na resposta; `code` é `policy_missing` (**não** `not_found`) e a mensagem orienta criar/completar política — nada de heurística |
| T-PZ-02 | **política incompleta** ⇒ `422 pricing.policy_incomplete` | `errors.markup_percent` presente; **nenhum** default aplicado; e o caso de **override `0.0000`** calcula preço **igual ao custo** (prova que `0` ≠ ausente, §4.12.2) |
| T-PZ-03 | **determinismo e hash** | mesmo `(cost_snapshot_id, pricing_policy_version_id)` ⇒ **mesmo** `price_hash` em duas execuções **e** em dois bancos; o payload canônico contém os **15** campos de §6.3.2 (inclui `cost_hash`, `markup_source`, `base_quantity`, `rounding_mode`, `rounding_scale`); **nenhuma** quantidade é passada ao serviço |
| T-PZ-04 | **nenhum literal de negócio** e **nenhum arredondamento configurável** | teste de arquitetura sobre o fonte: `PricingService` não contém constante monetária/percentual, **nem** modo/escala de arredondamento variável (`HALF_UP`/`2` são constantes documentadas e únicas), **nem** uso de `float` |
| T-PZ-05 | **versionamento imutável pela superfície** (operação) | `CB1-E15` cria política + **versão 1**; `CB1-E16` cria **versão 2**; `PUT`/`PATCH`/`DELETE` de versão ⇒ **405/404**; o snapshot de preço feito na v1 **continua** apontando a v1; markup negativo na escrita ⇒ `422 policy_version_invalid`; **cada** `POST` grava `audit_log` com `origin`, `user_id` e `company_id` |
| T-PZ-06 | **arredondamento único** (`D-F6-02`) | `HALF_UP` na escala 2, aplicado **uma vez**: borda `1.0050 → 1.01`; **sem** duplo arredondamento em nenhum caminho; `unit_price`/`commercial_unit_price` calculados **do total já arredondado** (6 casas) e **não** usados para recompor o total; `rounding_mode`/`rounding_scale` iguais nos dois registros comparados |
| T-PZ-07 | **política/versão de outra empresa** ⇒ `404`; **item de outra empresa** ⇒ `422` idêntico | `assertForeignRecordIsNotAccessible` (harness B0.3) no `GET` por id; `422 policy_version_invalid` **byte a byte igual** ao de item inexistente; markups de outra empresa **não** entram no `price_hash` (filtro por `company_id` **e** versão) |
| T-PZ-08 | **sem realimentação** | preço **não** é lido por condição de regra de custo; criar/versionar política **não** altera `cost_hash` nem `composition_hash` (mesmos valores antes e depois) |
| T-PZ-09 | **governança humano × agente** (`D-F6-01`) | humano com `commercial.pricing_policies` cria (201) **e** aparece na auditoria; humano **sem** permissão ⇒ `403` e **zero** escrita; **ferramenta de agente** sem `AutonomyPolicy` ⇒ **`deny`** e **zero** escrita — permissão **não** substitui aprovação para agente |

**[R7] A cobertura de governança e de operação entra nas duas linhas que já tratavam desses assuntos, sem identificador novo.** `T-PZ-05` passa a cobrir a **superfície** de versionamento (`CB1-E15`/`CB1-E16`, imutabilidade e auditoria) e `T-PZ-09` passa a cobrir a **governança** completa (humano autorizado, humano sem permissão e agente negado). Decisão de contenção registrada em §17.9 `R7-6`: a F6 continua com **9** linhas e o total de §13.10 continua **84** — nenhum identificador nasce, nenhum é renumerado. *(A "contagem contratual de 67" citada nas revisões anteriores é o total da **R6**; ela foi superada pela R6.2 — 68 — e pela R6.3 — **84**. A R7 **não** a altera: apenas registra qual número vale.)*

**[INFERÊNCIA]** T-PZ-01 e T-PZ-02 são os testes que provam DA-03 na prática: se algum deles passar a devolver número, a especificação foi violada — nenhum outro teste precisa falhar para o defeito ser detectado. **[R7]** T-PZ-06 e T-PZ-09 são os que provam `D-F6-02` e `D-F6-01`: um arredondamento a mais aparece como centavo diferente na borda `1.0050`, e uma aprovação ausente aparece como escrita de agente bem-sucedida.

### 13.10 Contagem de aceite

| Grupo | Testes previstos |
| --- | --- |
| F1 (T-EQ + T-PR) | 10 |
| F3 (T-CF-01…08) — 9 até a R5 | 8 |
| F4 (T-RL + T-HS + T-CF-09 — hashes em F4, §6.3.1) — 12 até a R5, 18 na R6, 19 na R6.2, **29 na R6.3** | 29 |
| Guarda de catálogo (T-DD-01…06, §13.4.1) — **nova na R6.3** | 6 |
| F5 (T-PV + T-SN) — 11 até a R8, **21 na R9** (com `T-PC-01…10`, §13.11) | 21 |
| F6 (T-PZ) | 9 |
| Isolamento (T-IS) | 6 |
| Regressão (T-RG) | 5 (execução, não código novo) |
| **Total de linhas da matriz** | **94** — sendo **89 testes novos** + **5 regressões reexecutadas**, mais **5 verificações de navegador** (T-HM) |

**[R6] A R6 acrescenta seis linhas, e só na F4:** `T-RL-09`…`T-RL-14` (12 → **18** na F4; total 61 → **67**). Cada uma trava uma decisão que, sem teste, se perde na implementação: injeção de `company_id` no payload (`D-9`/`D-5`), whitelist fechada (`D-9`/`D-8`), pivot transacional (`D-4`), `PUT` integral e imutável (`D-3`), `404` de regra (`D-2`) e pertença de alvo na escrita (`D-5`). Nenhuma linha anterior foi apagada, renumerada ou dividida — a matriz só **cresceu**, e o crescimento é integralmente atribuível à consolidação das dez decisões (§17.4).

**[R6.1] A R6.1 não altera nenhuma contagem.** `T-RL-14` foi **reescrito** para cobrir as duas famílias de `code` (`404 configuration.reference_not_found` para referência, `422 rule_target_foreign` para alvo estrutural) e continua sendo **uma** linha: F4 permanece com **18**, o total permanece **67** (62 testes novos + 5 regressões) e as 5 verificações de navegador (`T-HM`) não mudam. A soma de §13.10 é **idêntica** à da R6 (8 + 18 + 10 + 11 + 9 + 6 + 5 = **67**).

**[R6.2] A R6.2 acrescenta exatamente uma linha, e só na F4.** `T-RL-15` (§13.4) trava a matriz `R6.2` de §5.6.6: F4 passa de 18 para **19**, o total de **67** para **68** (8 + 19 + 10 + 11 + 9 + 6 + 5 = **68**) e os testes novos de **62** para **63**. As demais oito linhas da F4 — incluindo `T-RL-14` — permanecem com o mesmo conteúdo e a mesma numeração.

**[R6.3] A R6.3 acrescenta dezesseis linhas, e a soma passa a fechar em 84.** São **dez** na F4 — `T-RL-16` (forma de `remove_resource`, `P-B1-17(b)`) e `T-RL-17`…`T-RL-25` (corrida de precedência, unicidade de `code` e o contrato de `CB1-E09`/`CB1-E11`) — **mais seis** na guarda de catálogo `DD-01` (`T-DD-01`…`T-DD-06`, §13.4.1), que até a R6.2 era **requisito declarado sem linha de matriz**. F4 vai de 19 para **29**, o total de **68** para **84** (8 + 19 + … → 8 + 29 + 6 + 10 + 11 + 9 + 6 + 5 = **84**) e os testes novos de **63** para **79**. As dezenove linhas anteriores da F4 e todas as demais fases permanecem com o mesmo conteúdo e a mesma numeração.

**[INFERÊNCIA]** 79 é o piso de testes **novos** depois da R6.3: cada linha da matriz é uma asserção obrigatória, mas um teste pode cobrir várias. As **25** linhas de `T-RL` (`T-RL-01`…`T-RL-25`) e as **6** de `T-DD` já estão **todas** nomeadas em código (`ItemCostRuleEvaluationTest` 16, `ItemCostRuleHttpTest` 12, `ItemCostRulePrecedenceConflictTest` 4, `ItemCostRuleListStatusTest` 5, `CatalogOptionReferenceGuardTest` 6) — nenhuma fase futura pode reivindicá-las como novas.

**[R5 / `D03`] A redistribuição não muda o total:** `T-CF-09` saiu de **F3** (9 → **8**) e entrou em **F4** (11 → **12**), porque é na F4 que existe regra de área para exigir a medida. São **as mesmas 61 linhas** e os **mesmos 56 testes novos** da R5; nenhuma linha foi apagada ou renumerada.

**[R7] A R7 também não altera nenhuma contagem.** A F6 continua com **9** linhas (`T-PZ-01…09`, das quais `T-PZ-05` e `T-PZ-09` foram **reescritas** para cobrir operação e governança) e o total continua **84** — `8 + 29 + 6 + 10 + 11 + 9 + 6 + 5`, com **79** testes novos e **5** regressões reexecutadas. **Nenhuma** linha nasce para a superfície de §5.7: a cobertura dela entra em duas linhas que **já existiam** (§13.9, §17.9 `R7-6`). O gate da F6 em §19 e os critérios de §20.1 usam **84**, e não os totais históricos **67** (R6) ou **68** (R6.2), que foram superados pela R6.3.

**[R9] A R9 acrescenta dez linhas, e a soma passa a fechar em 94.** São as **dez** de `T-PC-01`…`T-PC-10` (§13.11), a matriz da superfície de custo congelado: F5 vai de **11** para **21** (o `T-SN-05` existente passou a exigir **exatamente** as duas rotas novas — emenda registrada em §13.5 e no relatório `DEV-07`), o total de **84** para **94** (`8 + 29 + 6 + 10 + 21 + 9 + 6 + 5 = 94`) e os testes novos de **79** para **89**. Nenhuma linha anterior é apagada, renumerada ou dividida — inclusive `T-SN-01`…`T-SN-05`, cujo conteúdo permanece o mesmo salvo a emenda de rota do `T-SN-02`. A execução medida está em §20.5 (`R9`).


---

### 13.11 [R9] `T-PC-01`…`T-PC-10` — matriz da superfície de custo congelado (`CB1-E17`/`CB1-E18`)

**[FATO]** As dez linhas abaixo estão **implementadas e verdes** em `backend/tests/Feature/CostSnapshotHttpTest.php` (`OK (10 tests, 176 assertions)`), e cada uma trava um ponto de §5.8 que, sem teste, se perderia na manutenção.

| Linha | O que trava | Prova exigida |
| --- | --- | --- |
| `T-PC-01` | `POST` congela e devolve `201` com os **oito** campos, na ordem do contrato, sem chave extra | `201` + `array_keys` exato + `data.result` igual ao envelope do motor + **uma** linha em `quote_item_cost_snapshots` |
| `T-PC-02` | `GET` devolve **exatamente** o mesmo `data` do `POST`, **sem** recalcular | comparação canônica `POST.data` × `GET.data` + nenhuma chamada ao motor na leitura |
| `T-PC-03` | Corpo **fechado**: chave inventada é `422` **sem** `code`; `company_id` no corpo é recusado com mensagem própria | `422` + `errors` por chave + **zero** escrita |
| `T-PC-04` | Contrato da **quantidade**: `0`, negativo, 5 casas, notação científica e ausência ⇒ `422`; `1000`, `250.5`, `0.0001` ⇒ `201` | matriz de entradas + estado do banco após cada recusa |
| `T-PC-05` | **`DEV-07-D01`**: custo bloqueado por D-2 **grava** e responde **`201`**, com `result`/`cost_hash`/`calculated_at` nulos e `composition_hash` presente | `201` + nulos em conjunto + linha persistida; **contra** o `422` do plano do `DEV-06` |
| `T-PC-06` | Versão pinada inativa ⇒ **`409 version.not_active`** com `errors.status` e **nenhuma** linha gravada | `409` + `errors.status` + contagem do banco inalterada |
| `T-PC-07` | Permissões **separadas**: `update` congela (`201`), `view` **só** lê (`200`); ator sem `update` recebe `403` no `POST` e `200` no `GET` do próprio snapshot | dois atores reais + `403`/`200`/`201` |
| `T-PC-08` | **Isolamento** (§8.6): snapshot de outra empresa é `404` **idêntico** ao inexistente; `GET` de outro tenant não revela existência | `404` nos dois casos, corpos iguais módulo `trace`/`file`/`line` |
| `T-PC-09` | **Append-only** e **custo × preço**: `POST` + `GET` e nada mais; dois `POST` idênticos ⇒ **duas** linhas com hashes iguais; **zero** escrita em `quote_item_price_snapshots` | contagem de rotas + duas linhas + contagem da tabela de preço |
| `T-PC-10` | **Contrato publicado**: as duas rotas existem (e só elas) com as permissões de §5.8, `/{id}` numérico, corpo fechado e `PC-1` respeitado | `Route::getRoutes()` filtrado + `ACCEPTED_KEYS` + `REJECTED_KEYS` |

**[FATO — emenda de `T-SN-02`]** A `T-SN-02` (§13.5) afirmava que o snapshot **não** tinha rota (`assertSame([], …)`). Com `CB1-E17`/`CB1-E18` essa asserção ficaria **falsa por construção**, então ela passa a exigir **exatamente** `POST …/configurations/{id}/cost-snapshots` e `GET …/cost-snapshots/{id}` — nenhum outro `path` de rota é aceito. É a **única** linha da matriz anterior alterada pela R9, e a alteração **endurece** a asserção (de “nenhuma rota” para “estas duas, e só estas”).

**[FATO — controles negativos]** Quatro provas de não-tautologia foram executadas contra a suíte real, cada uma revertida com `diff` vazio. As **três** primeiras (abaixo) foram reexecutadas no runner oficial; a **quarta** (`NC-4`) está no parágrafo seguinte: `NC-1` (`forCompany` removido de `find`) ⇒ **1 falha** (`T-PC-08`, *Expected 404 but received 200*); `NC-2` (`blockers` publicado no presenter) ⇒ **3 falhas** (`T-PC-01`/`05`/`10`); `NC-3` (`company_id` em `ACCEPTED_KEYS`) ⇒ **2 falhas** (`T-PC-03`/`10`).

**[FATO — reexecução e `NC-4`]** As três foram **reexecutadas** no runner oficial (`gpros-grafica-runtime:local`, MySQL de testes, `APP_ENV=testing`) na revisão final, reproduzindo **exatamente** os mesmos números (1, 3 e 2 falhas), e uma **quarta** prova foi acrescentada: `NC-4` (`store` respondendo `200` em vez de `201`) ⇒ **8 falhas** (`T-PC-01`/`02`/`04`/`05`/`07`/`08`/`09`/`10`), o que mostra que o status `201` é asserido pela matriz inteira e não por um caso isolado. Cada reversão foi conferida por `shasum -a 256` + `diff` vazio nos **quatro** arquivos tocados (`CostSnapshotController`, `CostSnapshotPresenter`, `StoreCostSnapshotRequest`, `QuoteItemCostSnapshotService`), e depois dela o caso alvo voltou a `OK (10 tests, 176 assertions)`. Evidência: `docs/reports/evidence/GRAF-COM-B2-DEV-07/nc1.log`…`nc4.log`.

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

**Pendentes (bloqueiam F5 e o efeito `add_stage`; a F6 deixou de depender de `D-B1-12` — homologada na R7, §15.2.2; não bloqueiam F1–F4 — §10.3):**

| ID | Decisão pendente | Alternativas | Bloqueia |
| --- | --- | --- | --- |
| **D-B1-10** | como versionar/registrar o **conjunto de regras** aplicado no snapshot (pendência `P-B1-09`, ex-`B1-P05`) | (a) hash do conjunto + cópia das regras aplicadas no snapshot (recomendada); (b) tabela de versão de conjunto de regras; (c) só auditoria | F5 (auditoria de B3) |
| **D-B1-11** | `add_stage` + modalidade de preparação da etapa criada por regra | (a) payload exige `setup_cost_mode = resource` (recomendada); (b) aceitar `setup_cost` no payload (proibida por P2); (c) remover o efeito do B1; (d) manter bloqueio permanente | efeito `add_stage` (§3.5.1) |
| **D-B1-12** | schema mínimo da `PricingPolicy`: **quais** campos são obrigatórios e o que acontece sem eles | **(a) HOMOLOGADA na R7** — obrigatórios, sem default e `422 pricing.policy_incomplete`; schema completo em §9.7 (M6–M9) e superfície de escrita em §5.7 (§15.2.2, `R7-4`); (b) defaults de sistema — **rejeitada** por DA-03; (c) política única global — **rejeitada**: cada empresa decide | **não bloqueia mais** a F6 (§10.3) |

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

#### 15.2.2 [R7] Decisões de precificação homologadas (`D-F6-01`, `D-F6-02`, `D-B1-12(a)`)

**[FATO]** As três decisões abaixo chegam **já tomadas** — são o conteúdo vinculante da SPEC `GRAF-COM-B1-F6-ARQ-R7-01`. A revisão **não** as reinterpreta: registra-as, propaga-as e trava-as por teste.

| ID | Decisão | Conteúdo normativo | Onde está | Prova |
| --- | --- | --- | --- | --- |
| **`D-F6-01`** | **Governança da política** — opção **B** | escrita **humana** restrita ao gestor com `commercial.pricing_policies`, **auditada** com origem identificável e **versionada** (versão imutável por alteração); **ferramenta de agente** = **categoria B**, `deny` sem `AutonomyPolicy` + aprovação vinculada; **permissão não substitui aprovação** para agente; **L6 não é implementado** nesta fase | §7.4, §8.5, §5.7 | `T-PZ-09`, `T-PZ-05` (§13.9) |
| **`D-F6-02`** | **Arredondamento é mecânica, não regra** | `HALF_UP`, escala **2**, **uma única vez**, sobre `totals.total`; `total_price` **autoritativo**; `unit_price`/`commercial_unit_price` **derivados e informativos** (6 casas); **nenhum** modo/escala configurável e **nenhum** arredondamento intermediário | §4.12.2, §9.7 | `T-PZ-06`, `T-PZ-04` (§13.9) |
| **`D-B1-12(a)`** | **Schema mínimo, sem defaults** | quatro tabelas (M6–M9) com as colunas e precisões de §9.7, **sem** campo especulativo (contexto, vigência, piso, tributos, `is_active`); sem `default_markup_percent` e sem override do item ⇒ `policy_incomplete` | §9.7, §5.7 | `T-PZ-02`, `T-PZ-07` (§13.9) |

| O que **muda** com estas decisões | O que **não** muda |
| --- | --- |
| `D-B1-12` sai de **pendente** para **homologada (a)** (§16.1) e `P-B1-12` é **encerrada** (§18) | `D-B1-10` e `D-B1-11` continuam **pendentes** e com os mesmos bloqueios (F5 e efeito `add_stage`) |
| O gate da F6 (§10.3) deixa de citar "`D-B1-12` aprovada + política aprovada" e passa a exigir `D-B1-12(a)` + `D-F6-01`/`D-F6-02` + `P-B1-21` corrigida | A F6 **continua** exigindo autorização específica do Gerente, e **continua** sem presumir valor (DA-03) |
| A política passa a ter **superfície** de criação/versionamento (`CB1-E12`…`CB1-E16`) | Nenhum endpoint de `snapshot`/`drift` nasce (`P-B1-18`), nenhum frontend nasce (`P-B1-23`) e o escopo de configuração não muda |
| O arredondamento **sai** da lista de parâmetros da política | O **markup** continua sendo decisão do Gerente e **não** existe default (`P-B1-11` aberta) |

**[PENDÊNCIA] O que estas decisões não resolvem** e fica explicitamente com o Gerente: o **valor** do markup (`P-B1-11`), o **piso/preço mínimo** (`DP-C`), qualquer **contexto comercial** (`DP-F`/`DP-M`), **vigência** e a superfície de **aprovação** por agente (L6, fase própria). Nenhum deles é pré-requisito de **código** da F6-A; todos são pré-requisito de **H2/H3** (§19.1).



### 15.3 Pendências registradas

As pendências técnicas foram consolidadas no registro único de **§18** (IDs `P-B1-01`…`P-B1-24`, sendo `P-B1-13` a divergência de fase dos hashes aberta pela R2, `P-B1-15` **encerrada na R6.1** (`R6-S01` respondida: `configuration.reference_not_found`) e `P-B1-16` as dependências `CB1-E09`/`CB1-E11`), com o mapeamento dos IDs da R0 (`B1-P01`…`B1-P06`) para rastreabilidade. **[R6.2]** O registro passou a **dezesseis** vivas com `P-B1-17` (dívidas de código da F4: comentário desatualizado e `remove_resource` sem valor obrigatório na escrita); a contagem de **bloqueios** continuou **cinco**. **[R6.3]** O registro fecha em **dezessete vivas** — `P-B1-15`, `P-B1-16` e `P-B1-17` estão **encerradas** — e ganha três **STOP** de decisão (`P-B1-18`=`F5-P02`, `P-B1-19`=`F5-P03`, `P-B1-20`=`R06-P03`), sem mexer nos **cinco** bloqueios. Nenhuma delas bloqueia a aprovação das decisões de §15.2 — são observações, riscos residuais e dívidas herdadas; e nenhuma bloqueia **F1–F4** (§10.3). **[R6.4]** As **três** pendências abertas pela R6.3 (`P-B1-18`, `P-B1-19`, `P-B1-20`) estão **encerradas** por decisão do Gerente (§17.8): o registro passa a **quatorze vivas** (`P-B1-01`…`P-B1-14`), com `P-B1-15`…`P-B1-20` mantidas apenas para **rastreabilidade histórica**. Os **bloqueios** continuam **cinco**, porque nenhuma das três era bloqueio de fase, e **não resta STOP de decisão** no grupo C. **[R7]** A R7 **encerra `P-B1-12`** (o schema mínimo deixou de ser pendência: §9.7) e acrescenta **quatro** pendências novas — `P-B1-21` (docblocks de `result.quantity`, **pré-requisito** da F6), `P-B1-22` (precisão de `composition_hash`/`cost_hash`/snapshots F5, **não** tocada pela R7), `P-B1-23` (tela do gestor da política, no **B2**) e `P-B1-24` (campos de precificação deliberadamente ausentes: contexto, vigência, piso, tributos). Com isso o registro fica em **dezessete vivas** (`P-B1-01`…`P-B1-11`, `P-B1-13`, `P-B1-14`, `P-B1-21`…`P-B1-24`) e os **bloqueios** passam de cinco para **quatro**: `P-B1-01` (efeito `add_stage`), `P-B1-07` (**H2/F7**), `P-B1-09` (**F5**) e `P-B1-11` (**H2/H3**). `P-B1-12` sai da lista de vivas.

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
| 17 | **[R6.4]** reverter, "corrigir" ou reinterpretar por conta própria qualquer das três decisões aprovadas em 11-nov-2026 (§17.8) — alterar a **herança de permissões** (`P-B1-20`, inclusive fazer escopo **nunca concedido** deixar de herdar do módulo-pai), **expor** `snapshot`/`drift` por HTTP **antes** do **B2** (`P-B1-18`, §6.4) ou fazer o `copy` de configuração devolver **prévia de custo** (`P-B1-19`, §5.4) — sem **decisão contratual nova** do Gerente que reabra expressamente a decisão |
| 18 | **[R7]** transformar o **arredondamento** em parâmetro (campo na política, argumento no serviço, `enum` de modo, "escala configurável") ou aplicar **mais de um** arredondamento no caminho — `D-F6-02` fixa `HALF_UP`/2, uma única vez (§4.12.2, §17.9 `R7-2`) |
| 19 | **[R7]** selecionar política por **contexto**, **vigência**, canal ou "versão ativa", ou aceitar `context_key`/`valid_from` no schema — a seleção é **exclusiva por `pricing_policy_version_id`** (§4.12.1, §9.7) |
| 20 | **[R7]** implementar escrita de política por **agente** sem `AutonomyPolicy` + aprovação, ou tratar `commercial.pricing_policies` como se **substituísse** a aprovação exigida do agente (`D-F6-01`, §7.4, §8.5) |
| 21 | **[R7]** declarar a **F6 concluída** com **H1** apenas — motor homologado com política de **fixture** —, sem **H2** (custo real) e sem **H3** (configuração humana real, auditada e versionada) (§19.1) |


### 15.5 Estado do repositório nesta entrega

| Verificação | Resultado |
| --- | --- |
| Arquivos de produto alterados | **nenhum** |
| Migrations criadas | **nenhuma** |
| Dependências novas | **nenhuma** |
| Suítes executadas | **nenhuma** (entrega documental) |
| Commit / push / deploy | **nenhum** |
| Arquivo entregue | `docs/reports/GRAF-COM-B1-ARQ-02.md` — revisão vigente **R6.4** — e `docs/reports/GRAF-COM-B1-ARQ-DEC-01-relatorio.md` |
| **[R6]** Código, testes, migrations, `frontend/` | **nenhum** — a R6 é documental; a §5.6 descreve a superfície, não a implementa |
| **[R6.1]** Código, testes, migrations, `frontend/`, dependências | **nenhum** — a R6.1 acrescenta **um código de erro ao catálogo do contrato** (`configuration.reference_not_found`), não à constante `ItemCostCodes`, que só é tocada na **F4** (§5.6.9) |
| **[R6.1]** Decisões `D-0`…`D-9` | **preservadas integralmente**, inclusive `D-6` (a política de `404` não muda; muda só o `code`) |
| **[R6.4]** Código, testes, migrations, `frontend/`, dependências | **nenhum** — a R6.4 **encerra três decisões** (`P-B1-18`/`P-B1-19`/`P-B1-20`, §17.8) e trava a herança de permissões como está; não acrescenta rota, campo, `code`, permissão, migration, seeder nem teste |
| **[R6.4]** Regras fora das três decisões | **nenhuma** — §5.6, §6.3, §8.2, §11.1, §13.4 e §13.10 seguem **como na R6.3** (contagens reconferidas nesta revisão: matriz de §13.10 em **84** linhas, `T-RL` **25** e `T-DD` **6**), e as três provas das decisões (`T-SN-01`…`T-SN-05`, `T-PV-01`…`T-PV-06`, `F3-SC-R06`) já existiam |
| **[R7]** Código, testes, migrations, `frontend/`, dependências | **nenhum** — a R7 é **documental**: acrescenta contrato (§4.12.1–§4.12.4, §5.7, §6.3.2, §9.7, §11.5), reescreve `T-PZ-01…09` **sem mudar a contagem** e encerra apenas `P-B1-12` |
| **[R7]** Arquivos alterados | **um** — `docs/reports/GRAF-COM-B1-ARQ-02.md` (este arquivo). Nenhum outro documento foi editado; as erratas externas ficam **registradas** em §17.9 `R7-8` e não aplicadas |
| **[R7]** Regras fora da F6 | **nenhuma** — `CB1-E01`…`CB1-E11`, §5.6, `CB1-E09`/`CB1-E11`, a guarda `DD-01`, o motor L3, `composition_hash`/`cost_hash`, os snapshots F5 e as três decisões da R6.4 seguem intactos |

**[FATO]** Esta entrega é **exclusivamente documental**: nenhum arquivo de `backend/` ou `frontend/` foi tocado, logo não há build, suíte ou migration a executar. A implementação do B1 **não foi iniciada**. `D-B1-01…09` estão **aprovadas** e incorporadas; **F1** depende da **homologação desta revisão (R6.1)** e da **autorização específica** do Gerente — e `D-B1-10`, `D-B1-11` e `D-B1-12` **não** bloqueiam F1–F4 (§10.3). O que essas decisões bloqueiam é: **F5** (`D-B1-10`), o **efeito `add_stage`** (`D-B1-11`) e **F6** (`D-B1-12`).

### 15.6 Próximo passo

1. Gerente **homologa esta R6.1** (§10.3). A homologação fixa a **sequência** e as **dependências por fase**; ela **não** autoriza, sozinha, a execução de nenhuma fase. Com `R6-S01`/`P-B1-15` encerradas (§17.5), **não resta pendência de contrato** na superfície de `CB1-E10`: a F4 está **pronta para ser autorizada**.
2. Autorizada **F1**, executa-se a extração do núcleo em L3 com `T-EQ-01…05` verdes e **zero** código comercial.
3. F1 verde → **F2** (migrations), **F3** (configuração) e **F4** (regras + `T-HS-01…03`), sempre com autorização específica por fase. O **efeito `add_stage`** só entra depois de `D-B1-11`.
4. **F5** (preview + snapshot + persistência dos hashes + `drift`) só começa após `D-B1-10` aprovada. **[R6.4]** Com `P-B1-18` decidida, a F5 entrega `preview` + `snapshot` + persistência dos hashes + `drift` **de serviço**, e a **exposição HTTP** de `snapshot`/`drift` fica para o **B2** (§6.4); com `P-B1-19`, `copy` e `preview` são **independentes** e o `copy` de configuração **não** devolve prévia calculada (§5.4).
5. **[R7] F6** (precificação) tem **dois entregáveis**: **F6-A** (motor, com política de **fixture** → gate **H1**) e **F6-B** (superfície de configuração, `CB1-E12`…`CB1-E16` → gate **H3**). Ela começa com `D-B1-12(a)` homologada (§15.2.2) + `D-F6-01`/`D-F6-02` + `P-B1-21` corrigida + autorização específica, e **não** começa com valor de markup presumido: **H2** (custo real) depende de `E-01`/`P-B1-07` e **H3** de política real criada por gestor (§19.1). **F7** fecha a matriz §13 inteira, com evidências e homologação.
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
| `D-B1-12` | schema mínimo da `PricingPolicy` (sem defaults) | **[R7] HOMOLOGADA (opção a)** em 11-nov-2026 | §4.12, §9.7, §15.2.2 | `T-PZ-02`, `T-PZ-07`; `P-B1-12` **encerrada** |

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

### 17.7 [R6.3] Fechamento da superfície de regras e da guarda de catálogo — `CORR-01`

**[FATO] De onde vem a correção.** A entrega `GRAF-COM-B1-F4-HTTP-02` implementou `POST`/`PUT` de `CB1-E10` e deixou, no próprio relatório, pendências de contrato e de código que a R6.2 não fechava: `P-B1-16` (a tela do gestor exigia `CB1-E09`/`CB1-E11`), `P-B1-17` (duas dívidas de código) e `P04-F01` (violação de índice único saindo como `500` com `SQLSTATE`). A `CORR-01` executou o fechamento **no código e no contrato**, e esta revisão registra o que passou a ser **vigente** — não o que se pretende fazer.

| Item | Natureza | Conteúdo |
| --- | --- | --- |
| **`R6.3-1`** | **código + matriz** | `P-B1-17(b)` **encerrada**: `CostRuleValidator::assertEffectValues` ganhou `case EFFECT_REMOVE_RESOURCE` (`:347-356`) exigindo `value_resource_id`, espelhando `add_resource` e o aplicador (`ItemCostEffectApplier:620-624`). A recusa usa `rejectValue:363-370` ⇒ **`422 configuration.rule_effect_unsupported`** ancorado em `errors.value_resource_id`, com `{effect_type}` = `remove_resource (falta value_resource_id)`. Trava por `T-RL-16` (§13.4), no `POST` **e** no `PUT`, com o caminho válido ainda avaliável |
| **`R6.3-2`** | **texto** | `P-B1-17(a)` **encerrada**: o docblock `[LIMITE DECLARADO]` de `ItemCostRuleService` deixou de declarar uma divergência que a R6.2 eliminou do contrato. **Nenhum** comportamento mudou — só o comentário |
| **`R6.3-3`** | **contrato entregue** | `CB1-E09`/`CB1-E11` deixam de ser “fora da fase” e passam a contrato **observado**: `GET /api/v1/commercial/cost-rules` (filtros `catalog_item_id`/`technical_sheet_version_id`/`effect_type`/`is_active`, `per_page` padrão **15** e teto **100**, ordenação `precedence asc, id asc`, envelope de lista com o corpo **completo** de §5.6.2) e `PATCH /api/v1/commercial/cost-rules/{id}/status` (`is_active` **obrigatório** `boolean`, **idempotente**, `200` com o recurso, `422` de forma, `404 configuration.rule_not_found`, auditoria `item_cost_rule.status_changed` só quando o estado **muda**, sem apagar a regra e sem liberar a `precedence`). Permissão por operação na rota (`Routes/api.php:168-186`): `view` no `GET`, `create` no `POST`, `update` no `PUT` **e** no `PATCH` |
| **`R6.3-4`** | **catálogo de erro** | `P04-F01` **fechado**: `ItemCostRuleService::saveOrConflict` traduz `UniqueConstraintViolationException` **por nome de índice** (`:689-708`) — `…_code_unique` ⇒ **`422 configuration.rule_code_duplicated`** (§8.2 linha 19, §11.1 linha 19, âncora `errors.code`) e `…_precedence_unique` ⇒ `rule_precedence_duplicated`; qualquer outro `23000` continua subindo **intacto** (o `uq_` do pivot não é reinterpretado). É o que substitui o `500` com `SQLSTATE` por resposta de negócio, sem tocar §8.1 |
| **`R6.3-5`** | **guarda implementada** | `DD-01` implementada em `CatalogItemService` (`assertOptionsNotReferenced:551-576`, `assertAttributesNotReferenced:586-603`, chamadas **antes** do `DELETE` em `:529`/`:466`, dentro de `DB::transaction:153`) e documentada em **§13.4.1**, com `T-DD-01`…`T-DD-06` e o controle negativo `NC-D1` |
| **`R6.3-6`** | **pendência encerrada** | `P-B1-16` **encerrada** (§18): a dependência da **tela** (B2) deixou de existir porque as duas operações passaram a ser contrato entregue. Nenhuma permissão nova foi criada — as duas continuam no escopo `commercial.cost_rules` (`D-B1-07`) |
| **`R6.3-7`** | **STOPs registrados** | três lacunas de contrato **não** fechadas por esta revisão, todas com decisão alheia: `P-B1-18` (`F5-P02` — `drift` **sem rota**), `P-B1-19` (`F5-P03` — resposta do `copy` **sem** prévia calculada) e `P-B1-20` (`R06-P03` — política de herança de escopo **nunca concedido**). Nenhuma foi decidida aqui; as três estão em §18 com o encaminhamento que as destrava |

**[INFERÊNCIA] Por que `rule_code_duplicated` é `422`, e não `409`.** As duas violações são de **forma do cadastro** — precedência e código são únicos no par item+versão e o cliente pode corrigir o payload sem qualquer mudança de estado —, exatamente o critério de `422` em §8.1; `409` continua reservado a `locked` (versão ativa) e a `rule_conflict`, que é da **avaliação** (`D-7`). Manter `409` fora do cadastro também evita que a tela trate “código repetido” como conflito de concorrência.

**[INFERÊNCIA] Por que a guarda de catálogo entra no contrato, e não só no código.** A FK-23 (`item_cost_effect_rule_options`) foi criada pela F4 e é `restrictOnDelete`: a partir dela, apagar uma opção usada por **regra** passou a ser um caminho de `500` do **domínio comercial** dentro do Catálogo. Sem a linha de matriz (`T-DD-01`…`T-DD-06`), o requisito `DD-01` ficaria declarado em `F2-02`/`F2-03` e **sem prova** — que é precisamente o tipo de lacuna que a R6.3 existe para fechar.



### 17.8 [R6.4] Registro das decisões `P-B1-18`, `P-B1-19` e `P-B1-20` (aprovadas pelo Gerente)

**[FATO]** Esta revisão nasce de **três respostas do Gerente** às lacunas que a R6.3 deixou abertas como **STOP** de decisão (§18): `P-B1-18` (`F5-P02` — `drift` **sem rota**), `P-B1-19` (`F5-P03` — resposta do `copy` **sem prévia**) e `P-B1-20` (`R06-P03` — herança de escopo **nunca concedido**). As três foram **aprovadas como recomendadas** e passam a **encerradas**. A revisão **não** decidiu nada por iniciativa própria, **não** reabriu nenhuma das dez decisões `D-0`…`D-9` e **não** tocou em código, teste, migration, rota, permissão ou `frontend/`. Origem: SPEC **`GRAF-COM-B1-ARQ-DEC-01`**.

| ID | Decisão (aprovada) | O que muda no contrato | O que **não** muda | Onde está |
| --- | --- | --- | --- | --- |
| `R6.4-1` | **`P-B1-18` — `snapshot`/`drift`: exposição HTTP adiada para o B2** | §6.4 deixa de tratar `drift` como superfície da B1: **nenhum** endpoint de `snapshot`/`drift` é criado, e o contrato HTTP (rota, payload, permissão, envelope) será definido no **B2** | `QuoteItemCostSnapshotService` (`snapshot()` e `drift()`) segue **preservado**, a persistência dos hashes (§6.3.1) segue na F5 e `T-SN-01`…`T-SN-05` (§13.5) continuam valendo **por unidade**; a superfície de §5.2 continua `CB1-E01`…`CB1-E11` | §6.4, §10 (F5), §13.5, §19 |
| `R6.4-2` | **`P-B1-19` — `copy` × `preview` independentes** | §5.2 (`CB1-E08`) e §5.4 fixam que `copy` **copia e revalida** e **não** executa `preview`; a resposta de `copy` **não** ganha campo de prévia de custo | contrato de resposta de `CB1-E07` (`preview`), regras de arredondamento, códigos de erro e a revalidação de §4.11 item 4 | §5.2, §5.4, §10 (F5), §19 |
| `R6.4-3` | **`P-B1-20` — herança de permissões preservada** | §8.5 ganha a linha explícita: escopo **nunca concedido** continua **herdando** do módulo-pai | `PermissionService` (ordem `super_admin` → concessão viva → **revogação explícita** → herança), `F3-SC-R06` e **todos** os testes existentes; **nenhuma** migration, seeder ou provisionamento | §8.5, §10, §19 |

**[FATO] Por que `P-B1-18` é adiamento, e não remoção.** O `drift` **já existe** como serviço (`QuoteItemCostSnapshotService::drift`, §6.4) e é exercitado por unidade (`T-SN-04`); o que **falta** é apenas a **rota**. Adiar a rota para o B2 evita inventar contrato HTTP **sem consumidor** — quem vê o desvio entre o snapshot do item e o custo de hoje é o operador da B2 — e, ao mesmo tempo, **preserva** o que está entregue: a alternativa “apagar o serviço” reduziria funcionalidade e contrariaria o princípio de não destruir entrega aprovada.

**[FATO] Por que `copy` não devolve prévia.** `copy` (`CB1-E08`) e `preview` (`CB1-E07`) têm **autorizações e efeitos diferentes**: `copy` **escreve** uma versão nova e `preview` **não escreve nada** (`T-PV-02`). Acoplar os dois faria de `copy` uma operação de cálculo com custo de motor, contra a separação de §4.10 e a promessa de que `preview` é “sem escrita”; e o `422` de cálculo indisponível (D-2/R-16) passaria a **impedir a cópia**, que é operação **estrutural**.

**[FATO] Por que a herança fica como está.** A política de herança **não** é detalhe de infraestrutura: mudá-la altera **quem acessa o quê** em toda a matriz de perfis. A decisão do Gerente é **não** mudar agora — o comportamento atual (`F3-SC-R06`: a **revogação explícita** prevalece; escopo **nunca concedido** herda) está **travado por teste** e é o que a B1 usou. Fica registrado que **qualquer** alteração futura exige **decisão contratual específica**, com revisão própria e impacto medido.

**[FATO] O que esta revisão não faz.** Não cria rota, campo, `code`, permissão, migration ou teste; não altera a matriz de §13, a contagem de §13.10, os bloqueios de §15.4 nem a ordem de fases de §10; e **não** decide a escolha entre **rota própria** e **bloco em `preview`** para o `drift` do B2 (§6.4), que continua **aberta ao B2**.

### 17.9 [R7] Consolidação do contrato da F6 — o que mudou e por quê

**[FATO]** A F6 chegou a esta revisão com **quatro** inconsistências registradas na reconciliação `GRAF-COM-B1-F6-RECON-FINAL-01` (`FINAL-01`…`FINAL-04`) e **zero** linha de código de precificação (`PricingService`, `PriceResult`, `PricingPolicy`, `pricing.*` e rota: **0 ocorrências** em `backend/app`). A R7 resolve as quatro **no contrato** e fecha as lacunas que elas expunham.

| ID | Inconsistência (reconciliação) | Resolução na R7 | Onde |
| --- | --- | --- | --- |
| `R7-1` | **`FINAL-01` — quantidade em dois lugares**: assinatura com `$quantity` **e** snapshot com quantidade congelada, "resolvida" por um código de erro (`pricing.quantity_mismatch`) | `$quantity` **removido** da assinatura; quantidade **só** do snapshot; o código **deixa de existir**; risco silencioso de **1.000×** (docblocks de `result.quantity`, `ACH-01`) vira **pré-requisito** `P-B1-21` | §4.12, §11.5, §18 |
| `R7-2` | **`FINAL-02` — seleção de política implícita** ("a vigente", contexto, `context_key`) | seleção **exclusiva** por `pricing_policy_version_id`; `context_key`, vigência e "versão ativa" **proibidos** por contrato; `policy_not_found` separado de `policy_missing` | §4.12.1, §7.3, §11.5 |
| `R7-3` | **`FINAL-03` — dois arredondamentos** (modo/escala "da política" × arredondamento no ponto final) | **um** arredondamento: `HALF_UP`, escala 2, **uma vez**, sobre `totals.total`; `total_price` autoritativo; unitários **derivados e informativos**; **nenhum** modo/escala configurável (`D-F6-02`) | §4.12.2, §9.7, §13.9 |
| `R7-4` | **`FINAL-04` — catálogo de erros incompleto/ambíguo** (`cost_unavailable` e `invalid_result` citados fora do catálogo; ausência de 404 próprio) | **seis** códigos em §11.5, com distinção explícita entre **ausência** (422 `policy_missing`), **versão inexistente/estrangeira** (404 `policy_not_found`), **política incompleta** (422 `policy_incomplete`) e **entrada inválida** (422 `policy_version_invalid`); `cost_unavailable` (422) e `invalid_result` (500) entram no catálogo | §11.5, §8.2 (linhas 20–23) |

| ID | Lacuna de contrato que a R7 fecha | Conteúdo | Onde |
| --- | --- | --- | --- |
| `R7-5` | **governança** (`D-F6-01`) e **modelo de dados** (`D-B1-12(a)`) | humano autorizado escreve direto, auditado e versionado; agente = **B** e `deny`; **quatro** tabelas com precisões, FKs e isolamento entre tabelas relacionadas | §7.4, §8.5, §9.7, §15.2.2 |
| `R7-6` | **superfície operacional** e **contagem de testes** | **cinco** rotas mínimas (`CB1-E12`…`CB1-E16`, §5.7) com permissões, auditoria e validações; a cobertura delas entra em `T-PZ-05`/`T-PZ-09`, **sem** identificador novo — F6 = **9**, total **84** | §5.2, §5.7, §13.9, §13.10 |
| `R7-7` | **hashes de preço** | canonicalização com **versão do algoritmo** e os campos exigidos (snapshot + `cost_hash`, política + `policy_hash`, markup **e origem**, quantidade, unidade/fator, modo/escala, total, moeda); `composition_hash`/F5 **intocados** (`P-B1-22`) | §6.3.2 |
| `R7-8` | **gates de homologação** e **erratas externas** | **H1** (motor), **H2** (custo real), **H3** (operação humana) definidos em §19.1; erratas **registradas e não aplicadas** nos documentos externos (ver abaixo) | §19.1, §17.9 (esta tabela) |

**[FATO] Erratas externas registradas nesta revisão — nenhuma aplicada.** A R7 altera **somente** este arquivo (restrição da SPEC). Os pontos abaixo continuam **desatualizados** nos documentos de origem e precisam de revisão própria:

| Documento | Ponto a corrigir | Motivo |
| --- | --- | --- |
| `GRAF-COM-01-B-ARQUITETURA.md` R1 — §7.9 e §8.3 | tratam "arredondamento" como item a ser **definido pela política** e a precificação como mecanismo **sem** superfície de configuração | `D-F6-02` (arredondamento é mecânica) e §5.7 (superfície mínima existe na F6-B) |
| `GRAF-COM-B1-F6-UNIT-01-relatorio.md` §9/§13 | descreve contrato unitário com quantidade de entrada e/ou usa `pricing.quantity_mismatch` | `FINAL-01`: quantidade só do snapshot; o código não existe |
| `GRAF-COM-B1-F6-RECON-FINAL-01-relatorio.md` §6/§11 | lista `cost_unavailable`/`invalid_result` como "fora do catálogo" e o total de testes como 67 | os dois códigos entram em §11.5 e o total vigente é **94** (**[R9]**; era **84** na R6.3–R8 — §13.10); 67 é histórico da R6 |
| `GRAF-COM-B1-ARQ-02` §13.10 (histórico) | menções a 61/67/68/84 como "total" | são **histórico** de R5/R6/R6.2/R6.3–R8; o número vigente é **94** (§13.10 `[R9]`) |

**[INFERÊNCIA] Por que a R7 não "só ajusta texto".** As quatro inconsistências não eram de redação: `FINAL-01` produzia um erro de **1.000×** silencioso, `FINAL-02` tornava o preço dependente de uma escolha que ninguém auditava, `FINAL-03` permitia dois arredondamentos no mesmo caminho e `FINAL-04` misturava "não configurado" com "não encontrado" — o que manda o usuário para a ação corretiva errada. Cada uma exigia **decisão de contrato**, não sinônimo melhor. Por isso a revisão mexe em fórmula, assinatura, schema, superfície e catálogo — e **não** mexe em nenhum valor de negócio.

### 17.10 [R8] Aplicação da errata `C-UI-01` — a exceção `H-1` e a separação do descarte

**[FATO] De onde vem esta revisão.** A entrega do frontend da configuração comercial chegou ao gate com uma **contradição contratual** que ela não podia resolver: a **§5.2.2** da R5 proibia **qualquer** ponto de entrada no **Catálogo** — literalmente “nenhuma aba, nenhuma ação de linha, nenhum item de menu e **nenhum acesso temporário** em forma de ponte” —, enquanto a **§13.8** cobrava `T-HM-01` (“abrir item do catálogo → criar configuração”) e `T-HM-03` (“bloqueio real do motor exibido **no caminho comercial**”), isto é, um caminho comercial **navegável**. A errata **`GRAF-COM-B1-C-UI-01`** registrou a contradição, a decisão **`H-1`** foi **aprovada pelo Gerente em 17-nov-2026** e esta revisão **aplica** a decisão **neste contrato** — nada além dele.

| Âncora | O que a R8 aplicou | Onde |
| --- | --- | --- |
| **`A-1`** | **§5.2.2 substituída**: destino preservado (**B2**) **+** exceção nominal e posicional (“Configurar” no item do Catálogo) com as seis condições `R-1`…`R-6` | §5.2.2 (decisão + tabela) |
| **`A-2`** | linha **“Frontend da configuração”** reescrita: **liberado sob `H-1`**, com `P-B1-14` **aberta** | §5.2.2 (consequências) |
| **`A-3`** | linha **`CB1-E01`…`CB1-E08`**: **nenhum** endpoint, payload, código de erro ou permissão muda | §5.2.2 (consequências) |
| **`A-4`** | linha **`CB1-E03`** complementada: retomada de rascunho por item no fluxo provisório | §5.2.2 (consequências) |
| **`A-5`** | linha **“Rascunhos órfãos”** com `D-UX-02` (`D-1`…`D-6`) **preservada** e linha **“Proibição remanescente”** | §5.2.2 (consequências) |
| **`A-6`** | **§5.2.1** com o **complemento** do uso de `CB1-E03` — **sem** repetir a exceção | §5.2.1 |
| **`A-7`** | **`P-B1-14` reescrita**: deixa de **bloquear** o frontend, passa a **limite de escopo** e permanece **ABERTA** | §18 |
| **`A-8`** | **`T-HM-01`** passa a nomear a **ação autorizada** no passo de abertura; `T-HM-03` **intocado**; ambos **abertos** | §13.8 |
| **`A-9`** | **critério 21** complementado com a exceção, as seis condições e o estado **aberto** da pendência | §20.1 |

**[NOTA — desambiguação de identificadores]** Duas colisões de nome existem no documento e **não** são resolvidas por renomeação, para não reescrever histórico: (i) `A-1`…`A-9` aqui são as **âncoras da errata `C-UI-01`** — distintos do `achado A-1` da **R6.2** (§17.6), que trata de `remove_resource` sem `value_resource_id`; (ii) `I-25` (§17.3) registra o estado da **R5** (“sem aba, ação, menu ou acesso temporário no Catálogo”) e permanece **literal** como histórico — a **decisão vigente** é esta §5.2.2 na forma da R8. Da mesma forma, as menções à proibição anterior em §5.2.2 (nota de mudança) e nesta seção são **citação do que foi substituído**, nunca norma vigente.

**[DECISÃO] `R8-1` — a exceção é uma ação, não um destino.** A entrada contextual **“Configurar”** existe no **item do Catálogo**, **navega** para a tela de configuração **daquele** item e **não** exibe nem edita dado de configuração no Catálogo. Ela é **provisória** por declaração: deixa de ser necessária quando o **B2** abrir a configuração a partir do **item do orçamento**, que continua sendo o **destino definitivo**. A ação respeita a permissão existente (`commercial.configurations`, verbo `view` para abrir) e **não** cria verbo, escopo ou `code` novo.

**[DECISÃO] `R8-2` — seis condições normativas, verificáveis por inspeção.** `R-1` nenhum item de menu Comercial publicado e os dois escopos com `route = NULL` (como a **M-A** os criou); `R-2` nenhuma aba, seção, painel, modal ou formulário de configuração no Catálogo; `R-3` nenhuma listagem agregada de configurações e nenhum contador; `R-4` nenhum módulo, escopo ou árvore independente; `R-5` nenhuma permissão nova — `commercial.configurations` e `commercial.cost_rules` com os mesmos verbos de `D-B1-07`; `R-6` o uso pretendido continua sendo o **item do orçamento** (**B2**). Cada condição é falsificável por leitura de rota, de menu e de matriz de permissões — não por opinião de tela.

**[DECISÃO] `R8-3` — o descarte continua fora da tela, e isso é independente da exceção.** `D-UX-02` permanece **em vigor**: a tela identifica o estado de rascunho, retoma pelas APIs existentes e **não** oferece descarte, expiração, arquivamento automático ou vínculo com orçamento. A aprovação de um **endpoint HTTP de descarte** — tratada na errata `C-UI-01` **R1 §6.4** — é decisão de **outra** superfície e **não** revoga `H-1`, **não** autoriza a tela a apagar rascunho e **não** altera navegação. As duas coisas são **independentes** e assim ficam registradas: uma é **onde** a configuração é aberta; a outra é **quem** pode eliminá-la, por qual canal.

**[DECISÃO] `R8-4` — gates compatibilizados, não encerrados.** `T-HM-01` e `T-HM-03` continuam **abertos** até a execução integrada real: `H-1` remove um impedimento de **método**, não a necessidade de **evidência**. `T-HM-02`, `T-HM-04` e `T-HM-05` estão **intocados**, o gate da **F7** não muda e a **homologação numérica** continua impedida por `P-B1-07` (`E-01`).

**[DECISÃO] `R8-5` — o que a R8 não faz.** Não cria rota, campo, `code`, permissão, migration, seeder, dependência, teste ou arquivo de `frontend/`; **não** altera a matriz de §13 nem a contagem de §13.10 (**84** linhas — **79** novos + **5** regressões); **não** mexe nos bloqueios de §15.4, na ordem de fases de §10, nos gates `H1/H2/H3` de §19.1, na contagem de pendências de §18 (`P-B1-14` continua **uma** linha, agora **aberta com limite de escopo**); **não** reabre `D-0`…`D-9`, `D-B1-01…12`, `R6.4-1`…`R6.4-3` nem `R7-1`…`R7-8`; e **não** reescreve §17.3…§17.9 — o histórico das revisões anteriores permanece **literal**.

**[NOTA DE CORREÇÃO PÓS-HOMOLOGAÇÃO — `GRAF-COM-B1-R8-HOM-01-FIX-01`, 17-nov-2026]** A homologação técnica da R8 (`GRAF-COM-B1-R8-HOM-01`) confirmou as nove âncoras `A-1`…`A-9` e a integridade do histórico, e registrou **duas** divergências de redação: uma **material** (`D-HOM-01` — o encaminhamento de `P-B1-14` mandava consumir `CB1-E01`…`CB1-E08`, contra a fronteira `CB1-E01`…`CB1-E06` que a errata `C-UI-01` R1 e a decisão `H-1` fixam) e uma de **rastreabilidade** (`D-HOM-02` — a linha “Rascunhos órfãos” citava `D-2`…`D-6` com a numeração trocada em relação à `D-UX-02` da errata). As duas foram corrigidas **nesta revisão**, sem criar revisão nova e sem reescrever histórico:

| Identificador corrigido | Onde | Correção aplicada |
| --- | --- | --- |
| `P-B1-14` | §18 | o encaminhamento limita a **primeira entrega** a `CB1-E01`…`CB1-E06` e condiciona `CB1-E07`/`CB1-E08` a **UX própria** (`C-UI-01-P02`/`P03`, errata `§8.2`); a pendência **continua ABERTA** como limite de escopo |
| linha “Frontend da configuração” | §5.2.2 | acrescenta que a tela consome `CB1-E01`…`CB1-E06` na primeira entrega e que `CB1-E07`/`CB1-E08` dependem de UX própria |
| critério 21 | §20.1 | idem, no critério que a homologação de escopo consulta antes de liberar a entrega |
| linha “Rascunhos órfãos” | §5.2.2 | `D-1`…`D-6` realinhados à `D-UX-02` da errata: `D-2` = retomada pelas APIs existentes (`CB1-E03` + `CB1-E05`), `D-3` = **sem descarte**, `D-4` = **sem vínculo automático** com orçamento, `D-5` = **sem** expiração, exclusão, arquivamento ou conversão, `D-6` = **preservar** validações e transições do servidor |

**[FATO] O que esta nota não altera.** A decisão **`H-1`** e as seis condições `R-1`…`R-6` permanecem **como aprovadas**; as decisões `R8-1`…`R8-5` acima continuam **literais**; o **destino definitivo** continua **B2** e a tela continua **provisória**; `P-B1-14` **não** é encerrada e `T-HM-01`/`T-HM-03` continuam **abertos** (§13.8); **nenhum** contrato HTTP (`CB1-E01`…`CB1-E11`), payload, código de erro, permissão, rota, matriz de §13 ou contagem de §13.10 (**84**) muda; e esta correção **não** cria a revisão **R9** — a revisão vigente continua sendo a **R8**. **[R9]** A revisão que **criou** a R9 é a `GRAF-COM-B2-DEV-07`: em 20-nov-2026 a revisão vigente **passou a ser a R9** (§0.6, §17.11), com o snapshot HTTP de custo contratado em §5.8. Os resíduos documentais da homologação (`D-HOM-03`) foram corrigidos na própria errata `C-UI-01` (`C-1` do checklist §8 e `§10.5`), que passa a registrar a R8 **aplicada** — **sem** declarar a homologação concluída.

### 17.11 [R9] Exposição HTTP do custo congelado — `PC-1` cumprida, `PC-2` e `PC-3` registradas

**[FATO] Esta revisão é de natureza diferente das anteriores: ela documenta código já entregue.** A `GRAF-COM-B2-DEV-06` parou em **STOP técnico** porque a operação de preço não tinha insumo alcançável por HTTP (§1 do relatório dela). A saída aprovada foi implementar **primeiro** a superfície do **custo** (`PC-1`) e provisionar o escopo do **preço** (`PC-2`), deixando a operação de preço para o `DEV-08`. A R9 **contrata** o que foi entregue — não propõe nada que o código não faça.

| ID | Decisão registrada | Situação |
| --- | --- | --- |
| `R9-1` | **`PC-1` cumprida**: duas rotas somente — `CB1-E17` (`POST …/configurations/{id}/cost-snapshots`, `201`) e `CB1-E18` (`GET …/cost-snapshots/{id}`, `200`), sem listagem, sem `PUT`/`PATCH`/`DELETE` (§5.8) | **executada** |
| `R9-2` | **Custo bloqueado é registro, não recusa** (`DEV-07-D01`): `201` com `result`/`cost_hash`/`calculated_at` nulos e `composition_hash` presente; o `422` previsto no plano do `DEV-06` **não** vale | **executada**, travada por `T-PC-05` |
| `R9-3` | **C-1 resolvida**: a contradição “snapshot recusa × snapshot registra” deixa de existir — a única recusa do `POST` é `409 version.not_active` (estado do item), não a pendência de custo | **executada**, `T-PC-06` × `T-PC-05` |
| `R9-4` | **C-2 resolvida**: o `POST` **congela** a versão ativa e **nunca** altera a configuração, o motor ou a ficha; a leitura não recalcula nada (`T-PC-02`) | **executada** |
| `R9-5` | **`PC-2` = (a)**: escopo dedicado `commercial.pricing` (`'Formação de preço'`), por migration `2026_11_20_120000_*`, três camadas, `route = NULL`, `can_delete = 0`; a rota que o usará (`POST …/cost-snapshots/{id}/price`, `commercial.pricing,create`) é do **`DEV-08`** e **não** existe hoje | **provisionada**, sem rota (`P-B1-27`) |
| `R9-6` | **`PC-3` = A**: **custo não publica preço** — nenhuma chave de preço no corpo, nenhuma escrita em `quote_item_price_snapshots`, nenhum valor de venda em `201`/`200` (`T-PC-09`) | **executada** |
| `R9-7` | **Permissões separadas por operação**: `update` congela, `view` lê — sem escopo novo para custo; um ator pode ler o snapshot sem poder congelar outro (`T-PC-07`) | **executada** |

**Duas limitações declaradas, não escondidas.** `blockers` **não** é publicado (`DEV-07-P01` → `P-B1-25`): o motivo da pendência é público em `CB1-E07` e publicá-lo aqui criaria um nono campo fora de `PC-1`. E `supersedes_id` **não** é aceito (`DEV-07-P03` → `P-B1-26`): a correção encadeada de §6.5 não tem rota nesta entrega, então o histórico é estritamente *append-only* e dois `POST` idênticos produzem duas linhas com hashes iguais — **sem** deduplicação.

**[FATO] Emenda de teste, declarada por transparência.** O `T-SN-02` (§13.5) afirmava que o snapshot **não** tinha rota. A asserção passou a exigir **exatamente** as duas rotas novas — é a **única** linha da matriz anterior tocada pela R9 e ela **endurece** a prova (“estas duas, e só estas” em vez de “nenhuma”). Detalhe em §13.11.

**[FATO — errata de medição na R9, corrigida antes do fechamento]** A linha **2** de §20.7 registrava `OK (54 tests, 740 assertions)` para o filtro de vizinhança. Esse número **não se reproduz**: o par explícito `ItemCostSnapshotTest|ItemCostRuleEvaluationTest` dá **24/319** (`8/140` + `16/179`), o filtro agregado `ItemCostSnapshot|ItemCostRule` dá **45/746** e `ItemCost` sozinho dá **60/892** — todos `OK`, nenhum em `54/740`. A linha foi **substituída** pela medição de 20-nov-2026 (`45/746`, reexecutada duas vezes no runner oficial) e o texto registra a correção em vez de apagá-la. Junto com ela, §13.11 e a linha **7** de §20.7 passaram a citar também o **`NC-4`** (`201` → `200` ⇒ **8 falhas**), que já estava medido e não estava registrado. **Nenhuma** decisão `R9-1`…`R9-7`, contrato, rota, permissão ou contagem de teste **muda** — é correção de número, não de desenho.


## 18. Pendências (`P-B1-01`…`P-B1-27`)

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
| `P-B1-11` | novo | **nenhum** parâmetro de precificação existe aprovado (DA-03: `DP-A`…`DP-F`, `DP-L`, `DP-M` do `GRAF-COM-01-B` R1) | **[R7] bloqueia H2/H3** — **não** bloqueia mais o **código** da F6-A | decisão do **Gerente** sobre o **valor** do markup; até lá, só política de **fixture** e `422 pricing.policy_missing` em produção (§19.1) |
| `P-B1-12` | novo | **ENCERRADA na R7** — `PricingPolicy` **não existia** no schema (sem migration, model ou seeder); o schema mínimo foi **homologado** (`D-B1-12(a)`, §15.2.2) e está em **§9.7** (M6–M9), com a superfície de escrita em **§5.7** | **não bloqueia** mais nada (era bloqueio de contrato da F6) | **aplicada**: criar as quatro tabelas e as cinco rotas na **F6**; `T-PZ-02`/`T-PZ-07` provam o modelo |
| `P-B1-13` | **[R2]** | a R1 indicava **duas** fases para os hashes: §10 dizia **F5** (`preview` + snapshot `+ hashes`) e §13.4/§13.10/§19 contavam `T-HS-01…03` em **F4** | não bloqueia | a R2 fixou **F4** para implementar e **F5** para persistir, com critério em §6.3.1; **ratificação do Gerente** na homologação — se preferir F5, mudam apenas §6.3.1, §10 e §10.1 |

| `P-B1-14` | **[R5]** · reescrita na **R8** | **ABERTA (limite de escopo, não bloqueio)** — a **tela** de configuração do item pode ser **entregue sob a exceção `H-1`** (§5.2.2), aberta **somente** pela ação contextual **“Configurar”** do item do Catálogo; o que **continua pendente** é o **destino definitivo**, isto é, a configuração ser usada **dentro do processo comercial**, no **item do orçamento (B2)** | **não bloqueia** o frontend da configuração sob `R-1`…`R-6`; **bloqueia** apenas a declaração de que a configuração “está onde deve ser usada” | entregar a tela consumindo `CB1-E01`…`CB1-E06` na primeira entrega — `CB1-E07`/`CB1-E08` só depois de UX própria (`C-UI-01-P02`/`P03`, errata `§8.2`) —, com **uma única** porta de entrada (ação “Configurar” no item do Catálogo), **sem** menu, aba, lista, contador, módulo ou permissão nova; **reabrir como destino** — ou criar **qualquer** segunda porta — exige **nova decisão do Gerente**, e a tela deixa de ser necessária quando **B2** existir (`R-6`) |
| `P-B1-15` | **[R6]** = **`R6-S01`** | **ENCERRADA na R6.1** — a escrita com referência **inexistente ou de outra empresa** (`technical_sheet_version_id`, `value_material_id`, `value_resource_id`) responde `404` `configuration.reference_not_found` (§8.2 linha 18 / §11.1 / §17.5) | **não bloqueia** (era texto de erro, não desenho) | **decisão do Gerente, aplicada**: código próprio com resposta **indistinguível** entre referência inexistente e estrangeira; `T-RL-14` reescrito (§13.4) e STOP 16 (§15.4) delimita o sujeito |
| `P-B1-16` | **[R6]** | **ENCERRADA na R6.3** — `CB1-E09` (listagem) e `CB1-E11` (ativar/inativar) deixaram de ser dependência declarada e passaram a **contrato entregue** (§5.6.8, `R6.3-3`): a tela do gestor (B2) já pode criar, **ver** e **desligar** regra | **não bloqueia** mais nada (era dependência da tela do gestor) | **decisão do Gerente, aplicada**: as duas operações foram implementadas na `CORR-01` e o contrato observado foi escrito em §5.6.8, sem permissão nova (o escopo continua `commercial.cost_rules`) |
| `P-B1-17` | **[R6.2]** | **ENCERRADA na R6.3** — as duas dívidas foram pagas: **(a)** o docblock `[LIMITE DECLARADO]` de `ItemCostRuleService` foi reescrito (texto, sem comportamento); **(b)** `remove_resource` **sem** `value_resource_id` passou a ser recusado **na escrita** (`case EFFECT_REMOVE_RESOURCE` em `CostRuleValidator::assertEffectValues`, `:347-356`), com `T-RL-16` verde | **não bloqueia** mais o fechamento da conformidade da F4 | **aplicada**: `R6.3-1`/`R6.3-2` (§17.7). A linha de matriz que a dívida (b) anunciava (`T-RL-16`) existe em §13.4 e a contagem declarada na R6.2 — F4 **20** / total **69** — foi **substituída** pela contagem consolidada da R6.3 (F4 **29** / total **84**), porque a mesma revisão acrescentou as outras nove linhas de `T-RL` e as seis de `T-DD` |
| `P-B1-18` | **[R6.3]** = `F5-P02` | **ENCERRADA na R6.4** — **`snapshot`/`drift`: exposição HTTP adiada para o B2**. A B1 **não** cria endpoint de snapshot nem de `drift`; o **contrato HTTP** (rota, payload, permissão, envelope) será definido no **B2**, quando houver consumidor; os serviços (`QuoteItemCostSnapshotService::snapshot`/`drift`), a persistência dos hashes (§6.3.1) e `T-SN-01`…`T-SN-05` §13.5 **permanecem** (§6.4, §17.8 `R6.4-1`) | **não bloqueia** mais nada (o adiamento é decisão, não lacuna) | **decisão do Gerente, aplicada**: adiar **sem** remover nem reduzir funcionalidade existente; a escolha entre **rota própria** e **bloco em `preview`** continua **aberta ao B2** — esta revisão **não** a decide · **[R9] PARCIALMENTE CUMPRIDA, não encerrada de novo**: o `snapshot` de **custo** foi exposto (`CB1-E17`/`CB1-E18`, §5.8, §17.11) porque o B2 chegou; o **`drift`** continua **sem rota** e a escolha de contrato dele segue **aberta** |
| `P-B1-19` | **[R6.3]** = `F5-P03` | **ENCERRADA na R6.4** — **`copy` × `preview` independentes**: `POST /configurations/{id}/copy` (`CB1-E08`) **copia e revalida** a configuração e **não** executa `preview`; a resposta de `copy` **não** recebe campo de prévia de custo, e a prévia continua **sob demanda** por `CB1-E07` (§5.2, §5.4, §17.8 `R6.4-2`) | **não bloqueia** mais nada | **decisão do Gerente, aplicada**: contrato de resposta de `CB1-E08` **sem** `cost_preview`; quem quiser custo depois de copiar faz a chamada explícita (`CB1-E07`); nenhum campo, `code` ou envelope muda |
| `P-B1-20` | **[R6.3]** = `R06-P03` | **ENCERRADA na R6.4** — **herança de permissões preservada integralmente**, **inclusive para escopo nunca concedido explicitamente** (que **herda** do módulo-pai): os testes existentes **permanecem** e nenhuma regra de autorização, migration ou provisionamento muda (§8.5, §17.8 `R6.4-3`) | **não bloqueia** mais nada (era o fechamento da política de permissões do módulo) | **decisão do Gerente, aplicada**: vale o comportamento atual (`F3-SC-R06`: revogação explícita prevalece; escopo nunca concedido herda), **travado por teste**; **qualquer mudança futura exige decisão contratual específica** |
| `P-B1-21` | **[R7]** = `ACH-01`/`F6U-P01` | os docblocks de `result.quantity` do envelope de custo não distinguem **quantidade-base** de **quantidade comercial** (e do fator), o que permite ler `milheiro` como unidade e produzir erro silencioso de **1.000×** | **bloqueia a F6-A** (pré-requisito declarado) | corrigir os docblocks (e os tipos, se preciso) **antes** de implementar `PricingService`; nenhuma fórmula muda, nenhum valor é tocado |
| `P-B1-22` | **[R7]** | a **precisão/canonicalização** de `composition_hash`/`cost_hash` e dos snapshots de custo da F5 **não** foi revista pela R7 (por decisão: não alterar histórico) | não bloqueia | revisão própria, com migração de dados se necessário — nunca "consertar" hash gravado (§6.3.2) |
| `P-B1-23` | **[R7]** | a **tela** de política de precificação não existe; a superfície de §5.7 é API | **bloqueia o frontend da precificação** (não bloqueia a F6-B nem o B2) | construir no **B2**, consumindo `CB1-E12`…`CB1-E16`; nenhum item de menu antes disso (`route = NULL`) |
| `P-B1-24` | **[R7]** | **campos de precificação deliberadamente ausentes** do schema (§9.7): contexto comercial, vigência, piso/preço mínimo, tributos/comissões e `is_active` de política | não bloqueia | cada um exige **decisão própria** do Gerente (`DP-C`, `DP-F`, `DP-M` e o que a decisão de tributos vier a definir); entrar por migração nova, nunca como coluna "preparada" |
| `P-B1-25` | **[R9]** = `DEV-07-P01` | a leitura do snapshot **não** publica `blockers`: o estado bloqueado é legível pelos nulos (`result`/`cost_hash`/`calculated_at`), mas a **causa** só é pública em `CB1-E07`; um cliente que lê apenas o snapshot não sabe *por que* não há custo | não bloqueia | publicar exigiria um **nono** campo fora de `PC-1`; reavaliar no `DEV-08`/tela do item, com contrato próprio e não por acréscimo silencioso ao presenter |
| `P-B1-26` | **[R9]** = `DEV-07-P03` | a correção encadeada de snapshot (§6.5) **não** tem rota: `supersedes_id` é recusado no corpo e o histórico é estritamente *append-only* — dois `POST` idênticos gravam **duas** linhas com hashes iguais | não bloqueia | a rota de correção (`supersedes`/`revisão`) exige decisão de contrato sobre **qual snapshot vale** para o item; até lá, `supersedes_id` continua fora de `ACCEPTED_KEYS` |
| `P-B1-27` | **[R9]** = `DEV-07-P04` | o escopo **`commercial.pricing`** existe **provisionado e sem rota**: criado por migration, concedido ao gestor (G-4R), `route = NULL`, `can_delete = 0`; nenhuma permissão é exercida hoje | não bloqueia | é **pré-requisito** do `DEV-08` (rota de preço). Reverter = `is_active = 0`; **não** conceder `can_delete` nem publicar menu antes de existir rota |


**[INFERÊNCIA]** **Cinco** pendências bloqueiam fase ou homologação — `P-B1-01` (efeito `add_stage`), `P-B1-09` (**F5**), `P-B1-11`/`P-B1-12` (**F6**) e `P-B1-07` (**F7**) — e as **onze** restantes são observações que devem sobreviver à implementação sem virar bloqueio silencioso. **[R2]** Nenhuma delas bloqueia **F1–F4** (§10.3): o bloqueio é por contrato de fase, não integral. **[R5]** `P-B1-14` é a única acrescentada nesta revisão e restringe **interface**, não contrato: a API de F3 já está entregue e testada. **[R6]** As duas acrescentadas na R6 são delegações explícitas ao Gerente e **não** ampliam o bloqueio de F3/F4: `P-B1-16` é dependência de **tela** (`CB1-E09`/`CB1-E11`), não de contrato — a §5.6 foi escrita para ser implementável **sem** elas. **[R6.1]** `P-B1-15` (`R6-S01`) está **encerrada**: o Gerente respondeu com código próprio (`configuration.reference_not_found`), a resposta foi propagada (§5.6.6/§8.2/§8.6/§11.1/§11.3/§13.4/§19) e **não resta** pendência de contrato na superfície de `CB1-E10` — o registro passa a ter **quinze** pendências vivas (`P-B1-01`…`P-B1-14`, `P-B1-16`), com `P-B1-15` mantida na lista apenas para rastreabilidade histórica. **[R6.2]** `P-B1-17` é acrescentada e o registro passa a **dezesseis** pendências vivas (`P-B1-01`…`P-B1-14`, `P-B1-16`, `P-B1-17`); a contagem de **bloqueios** não muda — continuam **cinco** —, porque as duas dívidas de `P-B1-17` são de texto e de validação de escrita, não de desenho do contrato. **[R6.3]** Com `P-B1-16` e `P-B1-17` **encerradas** e três pendências novas (`P-B1-18`/`P-B1-19`/`P-B1-20`, todas **STOP** de decisão alheia), o registro passa a **dezessete** pendências vivas (`P-B1-01`…`P-B1-14`, `P-B1-18`, `P-B1-19`, `P-B1-20`), com `P-B1-15`/`P-B1-16`/`P-B1-17` mantidas apenas para rastreabilidade histórica. Os **bloqueios** continuam **cinco** — nenhuma das três novas bloqueia a **F4**, a `F5` ou o contrato de `CB1-E10` —, e a R6.3 **não** decidiu nenhuma delas. **[R6.4]** As **três** (`P-B1-18`=`F5-P02`, `P-B1-19`=`F5-P03`, `P-B1-20`=`R06-P03`) foram **decididas pelo Gerente** e estão **encerradas** (§17.8, `R6.4-1`…`R6.4-3`): o registro volta a **quatorze** pendências vivas (`P-B1-01`…`P-B1-14`), com `P-B1-15`…`P-B1-20` mantidas apenas para rastreabilidade histórica. Os **bloqueios** seguem **cinco** — nenhuma das três era bloqueio de fase —, e **não há STOP de decisão remanescente** no grupo C.

**[R7] A contagem muda por encerramento, não por acúmulo: vivas = dezessete, bloqueios = quatro.** `P-B1-12` **encerrada** (schema homologado, §9.7) e quatro novas (`P-B1-21`…`P-B1-24`), das quais **uma só** bloqueia fase (`P-B1-21`, pré-requisito da F6-A). Os bloqueios passam de **cinco** para **quatro** — `P-B1-01` (efeito `add_stage`), `P-B1-07` (**H2/F7**), `P-B1-09` (**F5**) e `P-B1-11` (**H2/H3**) —, e `P-B1-11` muda de **natureza**: deixou de ser bloqueio de **código** e passou a ser bloqueio de **valor** (o markup é decisão do Gerente, não default de engenharia).

**[R9] A contagem muda por acréscimo, e por um motivo diferente das revisões anteriores: esta é a primeira em que uma pendência **cumpriu-se por implementação**, não por decisão.** Três novas (`P-B1-25`…`P-B1-27`, vindas do `DEV-07`) e **nenhum** encerramento: `P-B1-18` passa a **parcialmente cumprida** — o `snapshot` de custo tem rota, o `drift` não. Vivas = **vinte**, bloqueios = **quatro, inalterados** (`P-B1-01`, `P-B1-07`, `P-B1-09`, `P-B1-11`). Nenhuma das três novas bloqueia: `P-B1-27` é **pré-requisito do `DEV-08`**, mas o que falta lá é a **rota**, não a permissão — o escopo já existe concedido, e é justamente por isso que ele não pode ser contado como bloqueio: não há o que decidir, há o que construir.

## 19. Sequência de implementação

**[R2]** A coluna “Pré-requisito” abaixo é a forma resumida do **gate único de §10.3**; se houver divergência, **vale §10.3**.

| Fase | Entrega | Pré-requisito | Gate de saída |
| --- | --- | --- | --- |
| **F1** | núcleo aritmético compartilhado em L3 + `TechnicalSheetCostComposition` | **homologação desta R4** + **autorização específica** do Gerente (§10.3) | T-EQ-01…05 **verdes** + regressão T-RG sem asserção alterada; **zero** código comercial |
| **F2** | migrations de L2 (`commercial_*`) em `migrations-core` | F1 verde + **autorização específica** | `php artisan migrate` limpo + `down()` testado |
| **F3** | configuração do item (serviços, requests, rotas, permissões) | F2 verde + **autorização específica** | `T-CF-01`…`T-CF-08` + testes de permissão; `D-B1-07` por **migration de provisionamento** (mecanismo **R-1**), **não** por `CoreModuleSeeder` |
| **F4** | regras declarativas + **núcleo de hash** (`composition_hash`/`cost_hash`, §6.3.1) + **superfície HTTP completa de `CB1-E10`** (`D-0`…`D-9`, §5.6) + **`CB1-E09`/`CB1-E11`** (§5.6.8, R6.3) + **guarda `DD-01`** (§13.4.1, R6.3) | F3 verde + **autorização específica**; `D-B1-11` **apenas** para o efeito `add_stage`; *(a condição `R6-S01` respondida foi **cumprida na R6.1** — `configuration.reference_not_found`, §17.5)* | T-RL (25) + T-HS + **`T-CF-09`** (R5) + **`T-DD-01`…`T-DD-06`** (R6.3), com `T-RL-14` cobrindo `404 reference_not_found` **e** `422 rule_target_foreign`; `409` de conflito **só na avaliação** (§4.13.2); nenhum `500` com `SQLSTATE` no cadastro (`T-RL-19`) |
| **F5** | preview e snapshot de custo (**persistência dos hashes** + `drift`, **sem rota** — `P-B1-18`, §6.4) | F4 verde + **autorização específica** + **`D-B1-10` aprovada** | T-PV + T-SN; `copy` com revalidação e **sem** prévia (`P-B1-19`, §5.4) |
| **F6** | **[R7] dois entregáveis** — **F6-A**: `PricingService` (mecanismo) + `PriceResult` + `policy_hash`/`price_hash` + os seis `pricing.*` + snapshot de preço; **F6-B**: superfície de política `CB1-E12`…`CB1-E16` (§5.7) + escopo `commercial.pricing_policies` (M-C) | **[R7]** `D-B1-12(a)` homologada + `D-F6-01` + `D-F6-02` + `P-B1-21` corrigida + **autorização específica**; F6-B após F6-A verde | **H1:** `T-PZ-01`…`09` verdes com política de **fixture**, nenhum literal monetário no serviço; **H3:** política **real** criada por gestor pela superfície de §5.7, auditada e versionada (§19.1) |
| **F7** | homologação em navegador | **fases anteriores concluídas + evidências + homologação** + `P-B1-07` (`E-01`) + **autorização específica** | T-HM (5 verificações) + suíte completa verde |

**[FATO]** Nenhuma fase pode inverter a ordem: F1 é a prova que autoriza as demais (se a equivalência falhar, todo o resto herda o erro). **[R2]** F1–F4 não dependem de nenhuma decisão pendente; **F5** depende de `D-B1-10`, o **efeito `add_stage`** depende de `D-B1-11` e **F6** depende de `D-B1-12` + política aprovada — logo F5, F6 e F7 podem ficar pendentes sem travar F1–F4 (§10.3).

**[R6] O que a R6 acrescentou à F4.** A F4 passa a entregar, na mesma fase, a **superfície HTTP de `CB1-E10`** (`POST`/`PUT /api/v1/commercial/cost-rules[/{id}]`, §5.6) — não é fase nova nem escopo novo: `CB1-E10` sempre foi da F4 (§5.2); o que faltava era o **contrato** de como escrevê-la. O gate pedia **`R6-S01` respondida** (`P-B1-15`), que a R6 registrou como condição de **contrato de erro**, não de desenho. `CB1-E09` (listagem) e `CB1-E11` (ativar/inativar) **não** entram na F4 por esta revisão — ficam em `P-B1-16`, como dependência declarada da **tela** (B2).

**[R6.1] A condição de contrato da F4 está cumprida.** O Gerente respondeu `R6-S01` com **`configuration.reference_not_found`** (**404**, L2, §11.1; registro em §17.5), e a R6.1 propagou a decisão para §5.6.6, §8.2 (linha 18), §8.6, §11.3 e §13.4. Para a F4 isso significa **uma** obrigação nova de implementação — emitir o `code` na checagem de referência e **não** distinguir referência inexistente de referência estrangeira (`D-6`) —, travada por `T-RL-14`. Nada mais muda na fase: nenhum requisito novo, nenhum endpoint novo, nenhuma permissão nova, nenhuma migration nova além das já previstas em F2. A F4 **continua dependendo de autorização específica** do Gerente (§10.3); o que deixou de existir é a pendência de contrato que a R6 havia devolvido.

**[R6.2] A superfície já foi entregue; a F4 não ganha requisito novo.** A `F4-HTTP-02` implementou `POST`/`PUT /api/v1/commercial/cost-rules[/{id}]` com `T-RL-09`…`T-RL-14` verdes e deixou **um** desvio declarado (`P01`, §17.6). A R6.2 o encerra **no contrato**, sem alterar código: do lado da F4 restam (i) `T-RL-15` (§13.4), que trava a matriz de §5.6.6, e (ii) as duas dívidas de `P-B1-17` (§18) — comentário desatualizado em `ItemCostRuleService:424-429` e `remove_resource` sem valor obrigatório na escrita. Nenhum endpoint, permissão, migration ou decisão `D-0`…`D-9` é acrescentado; `CB1-E09`/`CB1-E11` continuam fora da fase (`P-B1-16`).

**[R6.3] A F4 deixa de ter dívida aberta na superfície de regras.** A `CORR-01` executou o que as duas revisões anteriores haviam apenas contratado, e a fase passa a ter **quatro** entregas verificáveis, todas com teste nomeado: (i) `POST`/`PUT` de `CB1-E10` com a matriz de §5.6.6 (`T-RL-09`…`T-RL-16`); (ii) **`CB1-E09`/`CB1-E11`** com filtros, paginação, ordenação e transição idempotente (`T-RL-21`…`T-RL-25`); (iii) **unicidade de `code`** traduzida para `422 configuration.rule_code_duplicated` em vez de `500` (`T-RL-19`/`T-RL-20`); e (iv) **guarda `DD-01`** no Catálogo, que só existe porque a FK-23 nasceu na F4 (`T-DD-01`…`T-DD-06`). `P-B1-16` e `P-B1-17` estão **encerradas**; a fase continua **sujeita à autorização específica** do Gerente (§10.3) e **nenhuma** permissão, migration, seeder ou rota fora de `commercial.cost_rules` foi acrescentada. O efeito `add_stage` continua desabilitado (`D-B1-11`) e F5/F6/F7 não foram tocadas.

**[R9] A F5 deixa de ser pré-requisito declarado da leitura de custo — porque a leitura foi entregue.** A frase da tabela acima (`F5 … sem rota — P-B1-18`) descrevia a **B1**; a R9 a supersede **neste ponto**: `CB1-E17`/`CB1-E18` (§5.8) existem, com `T-PC-01`…`T-PC-10` verdes (§13.11) e **quatro** controles negativos (`NC-1`…`NC-4`, §13.11). O que **não** mudou: (i) o `drift` continua **sem rota** (`P-B1-18` parcialmente cumprida, §18); (ii) a **F6-B** e a operação de **preço** seguem intocadas — a R9 entrega **custo**, e custo **não** publica preço (`PC-3 = A`, `T-PC-09`); (iii) o gate **H2** continua dependendo de `E-01`/`P-B1-07` (custo real com material custeado) e **não** é satisfeito por esta entrega — `T-PC-05` prova justamente o caso bloqueado por D-2, que é o **oposto** de homologação numérica.


### 19.1 [R7] Gates de homologação da F6 — **H1**, **H2** e **H3**

**[DECISÃO — R7-07]** A F6 tem **três** gates **distintos** e eles **não** se substituem. Declarar a fase concluída com apenas um deles é violação expressa (STOP 21, §15.4).

| Gate | O que homologa | Pré-requisito | Evidência exigida | O que **não** prova |
| --- | --- | --- | --- | --- |
| **H1 — motor** | o **mecanismo**: fórmula, arredondamento único, hashes, erros, determinismo e isolamento | **F6-A** implementada + `T-PZ-01…09` verdes com política de **fixture** + `P-B1-21` corrigida | suíte da fase verde, `T-PZ-*` nomeados e teste de arquitetura (`T-PZ-04`) | **não** prova operação: fixture não é configuração real e nenhum gestor criou política |
| **H2 — custo real** | o cálculo sobre **custo real** do motor, com número conferido contra o envelope de custo | **F5** verde + `E-01`/`P-B1-07` resolvidos (material custeado, sem bloqueio de D-2) | execução real com `cost_snapshot_id` rastreável, `total_price` reproduzido por cálculo manual e `price_hash` estável | **não** prova configuração: o número pode ter sido obtido com política de teste |
| **H3 — operação** | **configuração humana** completa: criação, versionamento, auditoria e precificação operacional | **F6-B** implementada + **H1** verde + política **real** criada pelo gestor com `commercial.pricing_policies` | `CB1-E15`/`CB1-E16` exercitados por API/navegador com auditoria gravada (`origin`, `user_id`, `company_id`), versão antiga ainda referida por snapshot, `403` de permissão e `deny` de agente | **não** dispensa H2: operação com custo bloqueado não é precificação |

| Regra | Detalhe |
| --- | --- |
| Ordem | **H1 → H2 → H3** é a ordem natural, mas **H2** pode rodar antes de H3 quando já existir política real; nenhum gate pode ser **declarado** sem a evidência própria |
| Fixtures não bastam para H3 | é a `R7-02`: configuração **real** é pré-requisito da homologação **operacional** |
| Sem H2, sem número oficial | enquanto `E-01`/`P-B1-07` não forem resolvidos, **nenhum** valor de preço pode ser apresentado como homologado |
| Registro | cada gate entra no relatório da F6 com evidência e data; "**F6 concluída**" exige **os três** |

## 20. Critérios de aceite

### 20.1 Aceite **desta revisão** (documento)

| # | Critério | Como é verificado |
| --- | --- | --- |
| 1 | `D-B1-01…12` aparecem com **status** explícito (**dez aprovadas** — `D-B1-12` homologada na R7 — e **duas pendentes**: `D-B1-10`, `D-B1-11`) | §16.1 + contagem por `grep` |
| 2 | precificação está no escopo como **mecanismo**, sem nenhum parâmetro presumido | §4.12 + §7.1 + `T-PZ-01/02` |
| 3 | existe **um único** código externo para referência não resolvida | 0 ocorrências como código **ativo**; as **3** menções restantes são registro histórico da correção (§2.4, §4.13.1, §17 `I-02`) |
| 4 | `reference_unresolved` aparece em catálogo, seção de uniformidade, matriz e testes | §4.13.1, §11.1, §13.6 |
| 5 | `waste_percent` descrito como **aplicado**, com evidência de código | §4.3.1 (citação `:448-450`) |
| 6 | `add_stage` tem efeito **desabilitado** declarado e lacuna registrada | §3.5.1, §4.8, §18 (`P-B1-01`) |
| 7 | matriz de testes fecha em **61** linhas (56 novos + 5 regressões) — **[R6]** passou a **67** (62 novos + 5 regressões), ver critério 24; **[R7] vigente: 84** (79 novos + 5 regressões), §13.10 — **[R9] vigente: 94** (89 novos + 5 regressões) | soma de §13.10 |
| 8 | pendências em **registro único**, com mapeamento dos IDs da R0 | §18 |
| 9 | sequência F1→F7 com gate de saída e pré-requisito por fase | §19 |
| 10 | consistência com `GRAF-COM-B1-DIAG-01` (arquivos, DTOs, contagens de teste, códigos) | conferência item a item |
| 11 | nenhuma decisão nova inventada; nenhuma decisão aprovada reaberta | §16.2 × §15.2 |
| 12 | declaração explícita de ausência de implementação | §21 |
| **13** | **[R2]** gate de implementação **uniforme**: §0, §10 (`§10.3`), §14.3, §15.2, §15.5, §15.6, §19 e §21 dizem a mesma coisa — nenhuma afirmação vigente de bloqueio integral da implementação | conferência `grep`/`sed` dos 8 pontos × §10.3; as únicas menções que restam a bloqueio integral são **negações explícitas** (§10.3 regra 3, §20.1 e §21) |
| **14** | **[R2]** sequência com **sete** fases (F1–F7) em todas as menções, sem nenhuma referência vigente a “seis fases” | §10 e §19 com 7 fases cada; `grep` por “seis fases” = **3** menções, todas **histórico** da correção (§0.6, §10 e esta linha) |
| **15** | **[R2]** `composition_hash` e `cost_hash` com **fase única** declarada (implementação **F4**; persistência **F5**) e coerente entre §6.3.1, §10, §10.1, §13.4, §13.10, §16.1 e §19; divergência da R1 registrada | §6.3.1 + `P-B1-13` (§18) |
| **16** | **[R2]** `D-B1-10` e `D-B1-11` permanecem **pendentes**; **[R7]** `D-B1-12` está **homologada na opção (a)** (§15.2.2) e **nenhum** *valor* de precificação foi acrescentado (o markup continua sem default) | §15.2, §16.1, §18; §4.12/§7.3 sem valor novo |
| **17** | **[R5]** o envelope de configuração de §5.3 bate **campo a campo** com o `QuoteItemConfigurationPresenter` (medidas planas em `data`, `catalog_item_attribute_id`, sem objeto `measures` e sem `attribute_id`) | conferência §5.3 × presenter × asserções de `ItemConfigurationHttpTest`; `grep` por `measures`/`attribute_id` em §5.3 = **0** |
| **18** | **[R5]** os **onze** endpoints da B1 de §5.2 têm série própria (`CB1-E01`…`CB1-E11`) e **cada** um o rótulo histórico correspondente; **[R7]** os **cinco** endpoints da política (`CB1-E12`…`CB1-E16`, §5.7) completam a série sem reuso de `CB1-16`; `CB1-16` está **vago** e `CB1-17` resolve para `CB1-E08` | tabela de §5.2 (16 linhas + coluna “Rótulo histórico”) + §5.7 + §1.2 (`D05`) + §4.11 item 4 |
| **19** | **[R5]** `GET /commercial/configurations` está documentado com filtros, paginação, ordenação, envelope e escopo de empresa iguais aos do código | §5.2.1 × `ItemConfigurationController@index`/`ItemConfigurationIndexRequest`/`ItemConfigurationService::paginate` |
| **20** | **[R5]** `T-CF-09` é cobrado **no gate da F4** e **não** no da F3, sem alterar o total da matriz (**61** na R5; **67** na R6; **84** desde a R6.3 — critério 24) nem a contagem de testes novos (**56** na R5; **62** na R6; **79** desde a R6.3) | §13.3, §13.4, §13.10, §19; soma **vigente** de §13.10 = 8 + 29 + 6 + 10 + 21 + 9 + 6 + 5 = **94** (**[R9]**; era **84** na R6.3–R8) |
| **21** | **[R5] · complementado na [R8]** o uso da configuração está decidido **dentro do processo comercial** (**destino definitivo**: item do orçamento, **B2**), com **uma única** exceção nominal e posicional — a ação contextual **“Configurar”** no **item do Catálogo**, que **navega** para a tela daquele item — limitada por **seis** condições normativas (`R-1` **sem menu**, `R-2` **sem aba**, `R-3` **sem lista/contador**, `R-4` **sem módulo**, `R-5` **sem permissão nova**, `R-6` **destino preservado**); a **proibição remanescente** continua explícita (sem área administrativa, `route` publicada ou módulo independente) e o frontend da configuração segue em `P-B1-14`, **aberta** como **limite de escopo**; a tela consome, na primeira entrega, apenas `CB1-E01`…`CB1-E06` (`CB1-E07`/`CB1-E08` dependem de UX própria) | §5.2.2 (decisão + tabela `R-1`…`R-6`) + §5.2.1 (complemento) + §13.8 (`T-HM-01`) + §18 (`P-B1-14`) + §17.3 (`I-25`) + §17.10 (`R8-1`/`R8-2`) |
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
| **34** | **[R6.2]** a errata **não** altera comportamento: `git status --porcelain backend` não muda, `T-RL-15` é a **única** linha nova de matriz da R6.2 (F4 18 → **19**, total 67 → **68**) e `P-B1-17` é a **única** pendência nova daquela revisão (quinze → **dezesseis** vivas, **cinco** bloqueios inalterados) — **superada na R6.3**, que encerra `P-B1-17` e recontabiliza a matriz (critério 38) | §13.4/§13.10 + §18 + §21 + `git status` da fase (§20.3) |
| **35** | **[R6.3]** `CB1-E09` (listagem) e `CB1-E11` (estado) estão em **§5.6.8** como **contrato entregue**, com filtros, `per_page` (padrão 15 / teto 100), ordenação fixa, corpo completo e `PATCH` idempotente — e **não** como dependência declarada | §5.6.8 + §17.7 (`R6.3-3`) + `Routes/api.php:168-186` + `T-RL-21`…`T-RL-25` (§13.4) |
| **36** | **[R6.3]** `configuration.rule_code_duplicated` aparece em **§8.2 (linha 19)** e **§11.1 (linha 19)** com a **mesma string**, o **mesmo HTTP** (`422`) e a mesma camada (**L2**), ancorado em `errors.code`; o catálogo de `ItemCostCodes` fecha em **19** constantes de L2 e o teste de fronteira de `ItemConfigurationServiceTest` foi ajustado de 18 para **19** | §8.2 (linha 19) + §11.1 (linha 19) + `ItemCostCodes::codes()` + `ItemConfigurationServiceTest` |
| **37** | **[R6.3]** `P-B1-16` e `P-B1-17` estão **encerradas** com o que as fechou nomeado (`R6.3-3`/`R6.3-1`/`R6.3-2`), e as três lacunas que **não** foram decididas por esta revisão estão registradas como **STOP** (`P-B1-18`=`F5-P02`, `P-B1-19`=`F5-P03`, `P-B1-20`=`R06-P03`) — **[R6.4] as três estão decididas pelo Gerente e encerradas** (§17.8) | §18 (tabela completa) + §17.7 (`R6.3-6`/`R6.3-7`) + §17.8 |
| **38** | **[R6.3]** a matriz de §13.10 soma **84** linhas (8 F3 + 29 F4 + 6 guarda + 10 F1 + 11 F5 + 9 F6 + 6 isolamento + 5 regressão), com **79** testes novos e **5** regressões reexecutadas, e o acréscimo é **integralmente** atribuível à R6.3 (16 linhas: `T-RL-16`…`T-RL-25` + `T-DD-01`…`T-DD-06`) — **[R9] a soma vigente é 94** (F5 = **21**), ver critérios **57–64** | §13.10 + §13.4 + §13.4.1; `grep -c 'T-RL-'` = **25** linhas nomeadas, `T-DD-` = **6** |
| **39** | **[R6.3]** a revisão **não** altera comportamento além do que a `CORR-01` já entregou: nenhuma migration, seeder, permissão, rota nova, dependência ou arquivo de `frontend/`; a suíte oficial roda **verde** com as contagens absolutas registradas em §20.4 | §20.4 + `git status --porcelain backend`/`frontend` (§20.4) + `infrastructure/tests/run-suites.sh suites` |
| **40** | **[R6.4]** `P-B1-18`, `P-B1-19` e `P-B1-20` aparecem em **§17.8** como **ENCERRADAS**, com a decisão aprovada, o que muda e o que **não** muda, e **não** aparecem mais como `STOP` em §18 | §17.8 (`R6.4-1`…`R6.4-3`) + §18 + `grep -c 'STOP'` nas três linhas = **0** |
| **41** | **[R6.4]** a revisão **não** altera regra além das três decisões: nenhuma linha de §5.6, §6.3, §8.2, §11.1, §13.4 ou §13.10 muda; nenhuma rota, `code`, permissão, migration, seeder, dependência ou arquivo de `frontend/` é tocada; o único arquivo alterado é este contrato + o relatório da revisão | `git status --porcelain` + `git diff --check` + §20.5 |
| **42** | **[R6.4]** as três decisões são **compatíveis com o que está entregue**: `drift` segue provado por unidade (`T-SN-04`), `copy`/`preview` seguem separados por autorização e efeito, e a herança de permissões continua com os testes de `F3-SC-R06` **intactos** | §6.4 + §13.5 + §8.5 (`R6.4-1`…`R6.4-3`) |
| **43** | **[R7]** a revisão está identificada como **R7** no cabeçalho, no §0 (revisão vigente + histórico) e no Anexo B.1; a R6.4 aparece como **substituída** | §0 + §0.6 + Anexo B.1 |
| **44** | **[R7]** **fórmula, assinatura e catálogo** são consistentes: a fórmula de §4.12.2 é a mesma de §13.9 (`T-PZ-06`) e de §4.12.3; `PricingService::quote` **não** tem `$quantity` em nenhuma menção vigente; os **seis** `pricing.*` de §11.5 são os mesmos citados em §4.12/§5.7/§8.2/§13.9 e `pricing.quantity_mismatch` **não** aparece como código vigente | §4.12, §4.12.2, §5.7, §11.5, §13.9 + `grep` de `quantity_mismatch` |
| **45** | **[R7]** **nenhuma** referência normativa a arredondamento **configurável**: §4.12/§4.12.2/§7.1/§7.2/§9.7/§10.2/§13.9/§15.2.2/§15.4 dizem `HALF_UP`/escala 2/uma única vez, e as menções a "4 modos × 4 casas" restam **apenas** como histórico do que foi retirado | `grep -n 'HALF_UP'` (**17**, todas coerentes) e `grep -n '4 modos'` (**2**, ambas **históricas**: a inferência de §4.12.2 e este critério) |
| **46** | **[R7]** **governança humano × agente inequívoca**: §7.4 (`D-F6-01`), §8.5 e §5.7 dizem, na mesma direção, que humano autorizado **escreve direto** com auditoria + versão e que **agente** é **categoria B** e fica `deny` sem `AutonomyPolicy` + aprovação, e que **permissão não substitui aprovação** | §7.4 + §8.5 + §5.7 + `T-PZ-09` |
| **47** | **[R7]** **integridade multiempresa especificada**, inclusive **entre tabelas relacionadas**: `company_id` em M6–M9, filtro por empresa **e** versão na leitura de markups, `404 policy_not_found` indistinguível e `422` idêntico para item inexistente/estrangeiro | §8.6 + §9.7 + §5.7 + `T-PZ-07` |
| **48** | **[R7]** **testes e contagens consistentes**: `T-PZ-01…09` = **9** identificadores (nenhum novo, nenhum renumerado), F6 = **9**, total = **84** (79 novos + 5 regressões) — o mesmo número em §13.10, §19 e §20.1 — **[R9] a contagem vigente passa a 94** (89 novos) com as dez de `T-PC` (§13.11), e `T-PZ` continua **9** | §13.9 + §13.10 + §19 + soma de §13.10 |
| **49** | **[R7]** os **três gates** estão definidos e **distintos**, com pré-requisito, evidência e o que cada um **não** prova, e há STOP explícito para "F6 concluída só com H1" | §19.1 + STOP 21 (§15.4) |
| **50** | **[R7]** **decisões e pendências** estão coerentes: `D-F6-01`/`D-F6-02`/`D-B1-12(a)` em §15.2.2 e §16.1; `P-B1-12` **encerrada** e `P-B1-21`…`P-B1-24` registradas em §18, com vivas = **17** e bloqueios = **4** ditas do mesmo jeito em §0, §15.3 e §18 | §0 + §15.2.2 + §15.3 + §16.1 + §18 |
| **51** | **[R8]** a revisão está identificada como **R8** no cabeçalho (§0, revisão vigente **e** entrada), no histórico (§0.6, com a **R7** marcada como **substituída**), em **§17.10** e no **Anexo B.1** | leitura dos quatro pontos + `grep -n 'R8'` no cabeçalho/§0.6/§17.10/Anexo B.1 |
| **52** | **[R8]** as **nove** âncoras `A-1`…`A-9` estão aplicadas, **cada uma no seu ponto** (§5.2.1, §5.2.2, §13.8, §18 e §20.1) e **sem duplicação** da decisão (§5.2.1 recebe **complemento**, não a exceção) | tabela de §17.10 + §5.2.1 + §5.2.2 + §13.8 + §18 (`P-B1-14`) + §20.1 (critério 21) |
| **53** | **[R8]** §5.2.2, `P-B1-14`, `T-HM-01` e o critério **21** dizem a **mesma** coisa: **uma** entrada (“Configurar” no **item do Catálogo**), **destino B2** preservado, **seis** condições e pendência **aberta**; **nenhum** dos quatro afirma que existe menu, aba, lista, contador, módulo ou permissão nova, nem que `P-B1-14` está encerrada | conferência das quatro âncoras; `grep` por “nenhum ponto de entrada” (**1**) e “nenhum acesso temporário” (**3**) ⇒ **todas históricas** — nota de mudança de §5.2.2, §17.10 e `I-25` (§17.3) —, **nenhuma** vigente |
| **54** | **[R8]** `R-1`…`R-6` aparecem **seis** vezes na tabela normativa de §5.2.2, uma por condição, e **nenhuma** delas cria permissão, `route`, aba, lista, contador, módulo ou código de erro | contagem das **seis** linhas da tabela de §5.2.2 que abrem com `R-n` = **6**; §5.2.2 + §17.10 (`R8-2`) |
| **55** | **[R8]** a história **não** foi reescrita: §17.3…§17.9 permanecem **íntegras** e continuam valendo `D-0`…`D-9`, `D-B1-01…12`, `R6.4-1`…`R6.4-3`, `R7-1`…`R7-8`, `T-HM-02`…`T-HM-05`, gates `H1/H2/H3`, séries `CB1-E01`…`CB1-E16` e a contagem de §13.10 (**84** linhas / **79** novos / **5** regressões) | `diff` contra o baseline da revisão + §13.10 + §19.1 + §17.3…§17.9 |
| **56** | **[R8]** o `diff` está **confinado** a este contrato **e** à errata `C-UI-01`, e **nada executável** mudou: `git status --porcelain backend frontend` **idêntico** ao baseline, `HEAD` inalterado, **nenhum** commit, push ou deploy | `git status --porcelain` + `git diff --stat` + `git rev-parse --short HEAD` + `diff -u` contra as cópias de baseline |
| **57** | **[R9]** a revisão está identificada como **R9** no cabeçalho (§0, revisão vigente **e** entrada), no histórico (§0.6, com a **R8** marcada como **substituída**), em **§17.11** e no **Anexo B.1** | leitura das linhas 10–16 + `grep -c '§17.11'` + `grep -c 'R9'` no índice |
| **58** | **[R9]** a série **não** foi renumerada: `CB1-E17`/`CB1-E18` entram **depois** de `CB1-E16` e a série passa a `CB1-E01`…`CB1-E18`, com `CB1-16` (vago) e `CB1-E12`…`CB1-E16` **intocados** | §5 (tabela de rotas) + §5.2 |
| **59** | **[R9]** o contrato de §5.8 diz **exatamente** o que o código faz: corpo fechado (`quantity` e nada mais), `201` com oito campos na ordem do presenter, `200` sem recálculo, `409 version.not_active`, `404` indistinguível entre empresas | §5.8 × `T-PC-01`…`T-PC-10` (§13.11) × §20.7 linha 1 |
| **60** | **[R9]** **custo não publica preço**: nenhuma chave de preço em §5.8, nenhuma escrita em `quote_item_price_snapshots`, `PC-3 = A` declarado e provado | §5.8.1 + `T-PC-09` + §17.11 `R9-6` |
| **61** | **[R9]** a decisão `PC-2(a)` está registrada **com a limitação junto**: escopo `commercial.pricing` provisionado, `route = NULL`, `can_delete = 0`, **sem** rota, e o risco nomeado em `P-B1-27` | §5.8.1 + §17.11 `R9-5` + §18 |
| **62** | **[R9]** a matriz **fecha**: `T-PC-01…T-PC-10` = **10** identificadores, F5 = **21**, total = **94** (89 novos + 5 regressões) — o mesmo número em §13.10, §19.1, §20.2 e §20.7 | §13.10 + §13.11 + §20.2 linha 1 |
| **63** | **[R9]** a emenda de `T-SN-02` está **declarada** e é a **única** linha anterior alterada; ela **endurece** a asserção em vez de afrouxá-la | §13.5 + §13.11 + §17.11 |
| **64** | **[R9]** **pendências coerentes**: `P-B1-25`…`P-B1-27` registradas, `P-B1-18` **parcialmente cumprida** (e **não** reencerrada), vivas = **20**, bloqueios = **4** inalterados | §18 + nota `[R9]` de contagem |



### 20.2 Aceite da **implementação** (quando as fases rodarem)

O aceite da implementação **não** é uma opinião: é a matriz de §13 executada — **94 linhas** (61 até a R5, + as seis `T-RL-09`…`T-RL-14` da R6, + `T-RL-15` da R6.2, + `T-RL-16`…`T-RL-25` e `T-DD-01`…`T-DD-06` da R6.3, + `T-PC-01`…`T-PC-10` da R9), sendo 89 testes novos e 5 regressões reexecutadas **sem alterar asserção** (`D-B1-02`), mais 5 verificações de navegador (`T-HM`). Se uma linha for removida para "ficar verde", o aceite falha por definição (§15.4 STOP 2/3).

**[R9] O que já está executado, e o que não está.** As **dez** linhas de `T-PC` **já foram executadas** e estão verdes (§13.11, §20.7), e o `T-SN-02` foi emendado — é a única linha da matriz anterior tocada pela R9. As demais **84** continuam no estado que as revisões anteriores registraram: as da **F6** não têm o que executar (a fase não foi iniciada), as de `T-HM` seguem abertas (`P-B1-14`) e as de F1–F5 são as que as entregas anteriores já provaram. O aceite da implementação **não** é declarado cumprido por esta revisão.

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

### 20.4 Aceite documental da **R6.3** — o que foi **medido**, não afirmado

A R6.3 **fecha contrato sobre código executável** (a entrega da `CORR-01`), portanto **tudo** abaixo foi medido, não inferido. As evidências brutas estão em `docs/reports/evidence/GRAF-COM-B1-CORR-01/` e os comandos são reproduzíveis na ordem.

| # | Afirmação | Verificação | Resultado medido |
| --- | --- | --- | --- |
| **1** | o recurso de regras tem **exatamente** as quatro rotas do contrato | `php artisan route:list --path=commercial/cost-rules` | **4** rotas: `GET`/`POST` em `api/v1/commercial/cost-rules`, `PUT` em `/{id}`, `PATCH` em `/{id}/status`; **nenhuma** `DELETE` (inativação é `PATCH`, `CB1-E11`) — `route-list-cost-rules.txt` |
| **2** | o catálogo de erro de L2 fecha em **19** códigos, com o novo código no `422` | leitura de `ItemCostCodes` + `ItemConfigurationServiceTest` | `RULE_CODE_DUPLICATED = 'configuration.rule_code_duplicated'` (`:103`), `HTTP_UNPROCESSABLE` (`:158`), mensagem pt-BR (`:185`); `ItemCostCodes::codes()` = **19** chaves de `STATUSES`; o teste de fronteira (`ItemConfigurationServiceTest:1109`) foi corrigido de **18** para **19** e afirma a contagem — `item-configuration-boundary-19-codes.txt` |
| **3** | a matriz de §13 tem as **84** linhas declaradas | `grep -c 'T-RL-'` / `grep -c 'T-DD-'` no próprio documento | **25** linhas `T-RL` (`01`…`25`, sem lacuna) e **6** `T-DD` (`01`…`06`); soma de §13.10 = 8 + **29** + 6 + 10 + 11 + 9 + 6 + 5 = **84** = **79** novos + **5** regressões |
| **4** | os testes novos passam **juntos** | `phpunit --filter='(ItemCostRuleHttpTest\|ItemCostRulePrecedenceConflictTest\|ItemCostRuleListStatusTest\|CatalogOptionReferenceGuardTest)' tests/Feature` | **OK (27 tests, 479 assertions)**, `EXIT=0` — `regras-direcionadas-27-479.txt` |
| **5** | a suíte oficial fecha **verde** e sem regressão | `infrastructure/tests/run-suites.sh suites` | unit **36 / 473**, feature **403 / 7.292**, full **439 / 7.765**; `steps_failed=0`, `suite_exit=0`, `EXIT=0` — `suites-2026-11-11.txt` |
| **6** | o que a fase tocou está **contido** em `backend/app/Modules/Commercial` + `backend/tests` | `git status --porcelain backend` | **12** entradas: **8** `M` (`Routes/api.php`, `Controllers/ItemCostRuleController.php`, `Presenters/ItemCostRulePresenter.php`, `Services/ItemCostRuleService.php`, `Services/CatalogItemService.php`, `Support/ItemCostCodes.php`, `tests/Feature/ItemConfigurationServiceTest.php`, `tests/Feature/ItemCostRulePrecedenceConflictTest.php`) e **4** `??` (`Requests/ItemCostRuleIndexRequest.php`, `Requests/UpdateItemCostRuleStatusRequest.php`, `tests/Feature/ItemCostRuleListStatusTest.php`, `tests/Feature/CatalogOptionReferenceGuardTest.php`) |
| **7** | nenhuma **migration**, **seeder**, **dependência** ou arquivo de **`frontend/`** foi acrescentado | `git status --porcelain` de `backend/database/migrations-core`, `backend/composer.json`, `backend/composer.lock`, `frontend/package-lock.json` + `git status --porcelain frontend` | migrations/composer/lock: **zero** alterações; `frontend` com **18** entradas **todas herdadas**; o único `M` de manifesto é `frontend/package.json` (`script test:super-agent`, mtime de 27-out, **sem** dependência nova e anterior a esta fase) |
| **8** | nada foi commitado, publicado ou implantado | `git rev-parse --short HEAD` | `20e2c6b` — **anterior** ao início da fase (o `544200d` citado em §20.3 é o `HEAD` no momento da R6.2, não um commit desta revisão); sem `git commit`, `git push` ou deploy |

**[INFERÊNCIA] Por que a linha 5 importa mais que a linha 4.** Os 27 testes direcionados provam que o que a CORR-01 escreveu passa; a suíte oficial prova que **nada anterior** quebrou — inclusive `ItemConfigurationServiceTest` (que teve a fronteira de códigos alterada de 18 para 19) e as 5 regressões declaradas em §13.10, reexecutadas **sem alterar asserção** (`D-B1-02`). É essa segunda linha que sustenta o adjetivo **CONCLUÍDO** no relatório da fase para os grupos A/B/D, e é ela que **não** existe para o grupo C: `F5-P02`/`F5-P03`/`R06-P03` (`P-B1-18`…`P-B1-20`) são **STOP** de decisão, não lacunas de medição. **[R6.4]** Os três **foram decididos pelo Gerente** e estão **encerrados** (§17.8, `R6.4-1`…`R6.4-3`): com isso a lacuna de medição do grupo C passa a ser **apenas** a execução da F5 e da homologação — **não** existe mais STOP de decisão pendente para explicá-la.

### 20.5 Aceite documental da **R6.4** — o que foi **medido**, não afirmado

A R6.4 **não fecha contrato sobre código novo**: ela registra três decisões já aprovadas e trava uma política que já está em produção. Por isso o aceite dela é **de fechamento** — mede que as pendências fecharam, que nenhuma regra fora das três mudou e que nada foi tocado.

| # | Afirmação | Verificação | Resultado medido |
| --- | --- | --- | --- |
| **1** | as **três** pendências deixaram de ser **STOP** | `grep -n 'ENCERRADA na R6.4'` + `sed -n '2902,2904p' \| grep -c 'STOP'` | as três linhas de §18 (`P-B1-18`, `P-B1-19`, `P-B1-20`) começam com **ENCERRADA na R6.4** e a contagem de `STOP` nelas é **0** (`grep` sai com `1`, isto é, nenhuma ocorrência) |
| **2** | o registro único tem **quatorze** vivas e **cinco** bloqueios | §18 (tabela completa) + nota `[R6.4]` logo abaixo | vivas = `P-B1-01`…`P-B1-14`; `P-B1-15`…`P-B1-20` mantidas **só** para rastreabilidade; bloqueios inalterados (`P-B1-01`, `P-B1-09`, `P-B1-11`, `P-B1-12`, `P-B1-07`) |
| **3** | nenhuma regra fora das três decisões mudou | `grep -c '^\| T-RL-'` / `grep -c '^\| T-DD-'` / soma de §13.10 / `grep -c 'configuration.rule_code_duplicated'` | `T-RL` = **25**, `T-DD` = **6**, §13.10 = **84** linhas e **14** menções ao `code` da R6.3 — **idênticos** aos valores que a R6.3 registrou (§20.4, linhas 2 e 3) |
| **4** | as tabelas acrescentadas estão **íntegras** | contagem de `\|` por linha nas regiões novas | §17.8 = **3** linhas × **5** colunas; §15.4 = **17** condições (STOP 1…17, na mesma tabela de 2 colunas); §15.5 = **11** linhas de conteúdo (2 novas `[R6.4]`); §20.5 = **8** verificações; Anexo B.1 = **2** colunas em **todas** as linhas, inclusive a nova |
| **5** | o Markdown não tem espaço em branco em fim de linha nem marcador de conflito | `git diff --check -- docs/reports/GRAF-COM-B1-ARQ-02.md` | **exit 0**, nenhuma saída |
| **6** | o único **arquivo de contrato** alterado é este | `git status --porcelain docs/reports` | **`M docs/reports/GRAF-COM-B1-ARQ-02.md`** é o único `M`; as demais entradas são relatórios `??` de fases anteriores, herdados |
| **7** | nada foi commitado, publicado ou implantado | `git rev-parse --short HEAD` | `20e2c6b` (11-nov 07:50) — **anterior** a esta revisão |
| **8** | nada fora de `docs/reports/` foi tocado | `git status --porcelain` (total), recortes por diretório | **199** entradas no total — **198 herdadas** + **este relatório** (`??`); recortes: **12** em `backend` e **18** em `frontend/`, **todas herdadas**, com mtime anterior a 11-nov 09:00; nenhuma migration, seeder, rota, permissão, dependência ou manifesto novo |

**[FATO] O que a R6.4 acrescenta de medição é o próprio fechamento, não uma prova nova.** As provas das três decisões já existiam e continuam sendo elas: `T-SN-01`…`T-SN-05` (§6.4, `drift` por serviço), `T-PV-01`…`T-PV-06` (§5.4, `preview` independente) e `F3-SC-R06`/`F3-SC-R07` (§8.5, herança com revogação explícita decisiva). Nenhuma foi reexecutada nesta revisão porque **nada executável mudou** — reexecutá-las seria medir o mesmo código e chamar de novidade.

**[INFERÊNCIA] Por que a linha 3 é a mais importante.** Uma revisão de fechamento só é segura se provar que **não** mexeu no que não devia: o risco real de uma errata documental não é errar a decisão, é arrastar junto uma regra. As contagens de `T-RL` (25), `T-DD` (6), da matriz de §13.10 (84) e do catálogo do `code` da R6.3 (14 menções) são **âncoras independentes** de que §5.6, §6.3, §8.2, §11.1, §13.4 e §13.10 seguem intactos.



### 20.6 Aceite documental da **R7** — o que foi **medido**, não afirmado

A R7 é **documental**, mas as suas afirmações são verificáveis — e foram verificadas por **comando**, não por leitura. Reproduzível na ordem:

| # | Afirmação | Verificação | Resultado medido |
| --- | --- | --- | --- |
| **1** | a revisão vigente é a **R7** e a **R6.4** está substituída | leitura das linhas 12–14 + `grep -c 'Substituída pela R7'` + `grep -c '^| \*\*R7\*\*'` | §0 linha 13 = **R7**; §0.6 tem **1** linha `R7` (11-nov-2026) e **1** ocorrência de `Substituída pela R7` (na linha da R6.4) |
| **2** | a **fórmula** aparece igual nos pontos em que é citada | `grep -c 'HALF_UP'` | **17** ocorrências, todas coerentes com `total_price = HALF_UP(totals.total × (1 + markup_efetivo / 100), 2)`; **nenhuma** outra fórmula de preço no documento |
| **3** | a assinatura **não** tem quantidade | `grep -c '$quantity'` | **11** ocorrências: **4** são assinaturas/snippets **pré-existentes de L3** (§2.x, §3.x e `QuoteItemCostSnapshotService::snapshot`), **4** são menções **negativas** da R7 (§0, §4.12, §17.9, §20.1) e as demais são trechos de código de ficha. **Nenhuma** em `PricingService::quote` |
| **4** | o catálogo tem **seis** códigos e nenhum a mais | `grep -o 'pricing\.[a-z_]*'` + `sort`/`uniq -c` | `policy_missing` **17**, `policy_version_invalid` **9**, `policy_not_found` **8**, `policy_incomplete` **8**, `cost_unavailable` **4**, `invalid_result` **1** — **nenhum** `pricing.*` fora dos seis de §11.5 |
| **5** | `pricing.quantity_mismatch` **não** é código vigente | `grep -c 'quantity_mismatch'` + inspeção linha a linha | **9** linhas: **todas** declaram a **eliminação** (R7) ou são o código **pré-existente** `composition.base_quantity_mismatch` (§3.4); **zero** em §11.5 como código de precificação |
| **6** | nenhuma referência **normativa** a arredondamento configurável | `grep -c '4 modos'` | **2** linhas, **ambas** históricas (a inferência de §4.12.2 e o critério 45); nenhuma seção vigente oferece modo/escala |
| **7** | os **nove** identificadores de `T-PZ` foram preservados | `grep -c '^| T-PZ-'` | **9** (`T-PZ-01`…`T-PZ-09`), sem lacuna e sem renomeação; §13.10 continua com **84** |
| **8** | Markdown sem espaço em branco em fim de linha e sem marcador de conflito | `git diff --check -- docs/reports/GRAF-COM-B1-ARQ-02.md` | **exit 0**, nenhuma saída |
| **9** | só **um** arquivo de contrato foi alterado | `git status --porcelain docs/reports` + filtro de `M` | **1** linha: `M docs/reports/GRAF-COM-B1-ARQ-02.md`; nenhum outro `.md` de contrato editado |
| **10** | nada fora de `docs/reports/` foi tocado | `git status --porcelain` recortado por diretório | **200** entradas (**22** `M`), sendo **12** em `backend` e **18** em `frontend/` — **todas herdadas**; nenhuma migration, rota, permissão, model, teste ou dependência nova |
| **11** | nada foi commitado, publicado ou implantado | `git rev-parse --short HEAD` | `20e2c6b` — **o mesmo** do início da sessão; sem `git commit`, `git push` ou deploy |
| **12** | a alteração é **atribuível à R7** | `wc -l` antes/depois + `git diff --stat` | o arquivo passa de **3.156** para **3.508** linhas; no diff acumulado, **+227/−34** são **herdados** de R6.2–R6.4 e o restante (**≈ +400/−48**) é **desta revisão** |

**[FATO] O que esta revisão NÃO mediu, porque não há o que medir.** Não existe suíte, build, migration ou homologação a executar: nenhum arquivo executável foi alterado (§15.5). As provas de `T-PZ-01…09`, das cinco rotas de §5.7 e dos gates **H1/H2/H3** pertencem à **F6**, que **não** foi iniciada.

**[INFERÊNCIA] Por que a linha 12 é a mais importante.** Uma revisão documental grande é fácil de confundir com "revisão que mexeu em muito" — e o risco real seria arrastar, junto com a F6, alguma regra herdada. A separação medida (**+227/−34** herdados × **≈ +400/−48** da R7) e as âncoras independentes de `T-RL` (**25**), `T-DD` (**6**), matriz (**84**) e `T-PZ` (**9**) provam que §5.6, §6.3, §8.2, §11.1, §13.4 e §13.10 seguem **intactos**.

### 20.7 [R9] Aceite da **R9** — o que foi **medido**, não afirmado

A R9 é a primeira revisão que **contrata código existente**: tudo abaixo foi medido **depois** da implementação do `DEV-07`, não projetado. Reproduzível na ordem.

| # | Afirmação | Verificação | Resultado medido |
| --- | --- | --- | --- |
| **1** | a matriz de `T-PC` está **verde** | `phpunit --filter=CostSnapshotHttpTest` | `OK (10 tests, 176 assertions)` — as dez linhas de §13.11 |
| **2** | nada em volta regrediu | `phpunit --filter='ItemCostSnapshot|ItemCostRule'` | `OK (45 tests, 746 assertions)` — inclui `T-SN-02` **emendado** (§13.5), os **16** testes do motor de regra (`ItemCostRuleEvaluationTest`: 16/179) e os **8** do snapshot (`ItemCostSnapshotTest`: 8/140). **[R9 — correção de medição]** esta linha registrava `54 tests, 740 assertions`, número que **não se reproduz** com nenhum filtro (o par exato dá **24/319**); a medição acima foi reexecutada **duas** vezes no runner oficial, com o mesmo resultado |
| **3** | a suíte oficial está **verde** no estado final | `infrastructure/tests/run-suites.sh suites` (serial) | unit **36/477**, feature **486/8601**, full **522/9078**; `steps_failed=0 suite_exit=0` (delta do `DEV-07`: **+10** testes / **+176** asserções em *feature*) |
| **4** | a superfície comercial cresceu **exatamente duas rotas** | `php artisan route:list --path=api/v1/commercial --json` | **19** rotas (17 medidas no `DEV-06` + **2**), e as únicas com `cost-snapshots` são `POST configurations/{id}/cost-snapshots` (`EnsureModulePermission:commercial.configurations,update`) e `GET cost-snapshots/{id}` (`…,view`) |
| **5** | `PC-2(a)` foi provisionada **idempotentemente** | `up()` **duas vezes** + leitura das três camadas | `idempotent: true`: **1** linha em `modules` (`commercial.pricing`, `level 3`, `parent 9`, `order 7`, `route NULL`, `is_active 1`, id **1851**), **1** em `group_template_permissions` e **1** concessão em `group_module_permissions` (`can_delete 0`), **idênticas** antes e depois |
| **6** | a superfície **não** publica preço | `T-PC-09` + presença de `quote_item_price_snapshots` | **0** escritas na tabela de preço; nenhuma chave de preço em `201`/`200` |
| **7** | os testes **não** são tautológicos | `NC-1`/`NC-2`/`NC-3` executados e revertidos | `NC-1` (`forCompany` fora de `find`) ⇒ **1** falha (`T-PC-08`); `NC-2` (`blockers` no presenter) ⇒ **3** falhas (`T-PC-01/05/10`); `NC-3` (`company_id` em `ACCEPTED_KEYS`) ⇒ **2** falhas (`T-PC-03/10`); `git diff` **vazio** nas três reversões. **[R9 — reexecução]** os três números foram reproduzidos no runner oficial, e `NC-4` (`201` → `200`) acrescentou **8** falhas (`T-PC-01/02/04/05/07/08/09/10`), com `shasum -a 256` + `diff` vazio nos **quatro** arquivos revertidos (`docs/reports/evidence/GRAF-COM-B2-DEV-07/nc1.log`…`nc4.log`) |
| **8** | a matriz de §13.10 **fecha** com as dez novas | soma das colunas | `8 + 29 + 6 + 10 + 21 + 9 + 6 + 5 = **94**` (**89** novos + **5** regressões), F5 **11 → 21** |
| **9** | o contrato continua sendo **um** arquivo | `git status --porcelain docs/reports` | **3** `M` na pasta: **este** contrato + **2 herdados** (`GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md`, `GRAF-COM-B1-F3-SC-runbook-operacional.md`); nenhum outro `.md` de contrato tocado |
| **10** | Markdown íntegro | `git diff --check -- docs/reports/GRAF-COM-B1-ARQ-02.md` | **exit 0**, sem espaço em branco em fim de linha e sem marcador de conflito |
| **11** | nada fora de `docs/` foi tocado **nesta revisão** | `git status --porcelain`, recortes | **335** entradas: **22** `M` + **38** `??` em `backend`, **30** em `frontend/` — **todas herdadas** (`mtime` anterior a 20-nov 12:00); nenhuma migration, rota, model, teste ou dependência **nova por esta revisão** |
| **12** | nada foi commitado, publicado ou implantado | `git rev-parse --short HEAD` | `20e2c6b` — **o mesmo** do início da sessão; **nenhum** `migrate` no banco de desenvolvimento (§11 do relatório `DEV-07`) |

**[FATO] A linha 12 é uma decisão, não um esquecimento.** A migration de `PC-2` foi aplicada e provada **duas vezes** no banco de **teste** (o log registra `modules_updated: 1` nas duas passagens, sem duplicar linha) e **não** foi aplicada no banco de **desenvolvimento**: ali a aplicação é **ato de deploy**, como já decidido na `GRAF-COM-B1-F3` (§`F3-P02`). Fica registrada como `DEV-07-P05`, com a conferência dos contadores do log exigida no deploy.

**[INFERÊNCIA] Por que a linha 7 é a mais importante nesta revisão.** As outras nove medem o que **existe**; a sétima mede se o que existe **prova alguma coisa**. Uma suíte que passa com presenter fechado, `forCompany` presente e corpo fechado pode passar exatamente igual com o presenter aberto, o `forCompany` ausente e o `company_id` aceito — e foi o que os **quatro** controles mostraram: **quatorze** falhas distribuídas entre **oito** linhas da matriz (`NC-1`: 1, `NC-2`: 3, `NC-3`: 2, `NC-4`: 8), todas na asserção que a mutação ataca.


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
| Arquivo entregue | **[R9]** `docs/reports/GRAF-COM-B1-ARQ-02.md` (**revisão vigente: R9**) + `docs/reports/GRAF-COM-B2-DEV-07-relatorio.md` (relatório da implementação documentada). *(histórico R8:)* este contrato (**R8**, então vigente) + o relatório da R8 + `docs/reports/GRAF-COM-B1-C-UI-01-errata.md` (**revisão R1**, com a §6.4 corrigida) |

**[FATO]** Esta revisão é **exclusivamente documental**: altera um único arquivo Markdown. Nada de `backend/` ou `frontend/` foi tocado, portanto não existe build, suíte, migration ou homologação a executar — e nada do que já estava verde pode ter regredido por causa dela. A implementação do **B1 não foi iniciada**; **F1** só começa após a homologação desta **R6.1** **e** a autorização específica do Gerente, e as dependências de **F5** (`D-B1-10`), do efeito `add_stage` (`D-B1-11`) e de **F6** (`D-B1-12` + política aprovada) estão em §10.3 — **não** há bloqueio integral da implementação.

**[FATO — R6.1]** A R6.1 acrescenta **um** código ao catálogo de L2 (`configuration.reference_not_found`, §11.1) e **uma** linha à validação de §8.2 (linha 18), com a **mesma string**, o mesmo HTTP (`404`) e a mesma camada (L2) nos dois pontos. Nenhum código de §11.1/§11.2 foi renomeado ou removido; `configuration.item_not_found`, `configuration.rule_not_found` (`D-2`) e `configuration.rule_target_foreign` (`D-5`) permanecem intactos e com o mesmo sujeito. Nenhuma decisão de §15.2/§16 foi reaberta e nenhuma contagem de §13.10 mudou (`T-RL-14` reescrito, não acrescentado). O que **fica** para a **F4**, sem bloquear esta revisão nem a homologação: (a) criar a constante em `ItemCostCodes` (§5.6.9) e emiti-la na checagem de referência, com resposta **idêntica** para inexistente e estrangeira; (b) executar `T-RL-14` na forma reescrita (§13.4); (c) manter `CB1-E09`/`CB1-E11` fora da fase, como dependência de tela (`P-B1-16`).

**[FATO — R6.2]** A R6.2 **não** acrescenta código ao catálogo nem linha à validação: remove de §5.6.6 a exigência de que o insumo de valor seja “usado pela versão”, substituindo-a pela **matriz por `effect_type`** (§5.6.6) e pela resposta formal ao `P01` da F4-HTTP-02 (§17.6). O que ela **deixa** para a F4, sem bloquear a homologação desta errata: (i) executar `T-RL-15` (§13.4), a única linha nova de matriz; (ii) as duas dívidas de `P-B1-17` (§18) — comentário `[LIMITE DECLARADO]` desatualizado em `ItemCostRuleService:424-429` e `remove_resource` aceito na escrita **sem** `value_resource_id` e recusado na avaliação (achado `A-1`), cuja correção acrescenta `T-RL-16` (F4 20 / total 69). `P-B1-15`/`R6-S01` **permanecem encerradas** e nenhuma decisão `D-0`…`D-9` é reaberta.

**[FATO — R3]** A R3 registra que as migrations **M-A**/**M-B** e o runbook operacional existem **fora** deste documento (entregues em `GRAF-COM-B1-F3` e `GRAF-COM-B1-F3-SC`); citá-los aqui **não** transfere implementação para esta especificação: o único arquivo desta revisão continua sendo este `.md`.

**[FATO — R4]** A R4 acrescenta **um** código ao catálogo (§11.1) e **uma** linha à matriz de validação de L2 (§8.2), com a **mesma string**, o mesmo HTTP (`422`) e a mesma camada (L2); a mensagem pt-BR é a aprovada pela SPEC `GRAF-COM-B1-F3-CF-02A`. Nenhum código de §11.1/§11.2 foi renomeado ou removido, nenhuma conversão HTTP de L3 mudou e nenhuma decisão de §15.2/§16 foi reaberta. O que **fica** para a fase `F3-CF`, sem bloquear esta revisão: (a) criar `ItemCostCodes` com a constante do código novo (`F3-CF-02-P06`); (b) acrescentar o caso de teste *item com 2+ versões ativas* em §13.3 quando a matriz for aberta (§17.2, item 3); (c) decidir o critério de `/options` para item ambíguo (`F3-CF-02-P03`), que **não** é alterado por esta revisão.

**[FATO — R5]** A R5 **não** acrescenta código, teste ou requisito: reescreve **§5.3** (envelope real de configuração), **§5.2** (série `CB1-E*` + rótulos históricos), cria **§5.2.1** (listagem já existente) e **§5.2.2** (decisão de UX), **move** `T-CF-09` de §13.3 para §13.4 e atualiza as contagens/gates (§13.10, §19) e os critérios de aceite (§20.1, 17–22). O total da matriz continua **61** linhas e **56** testes novos; `D-B1-01`…`D-B1-12` e as pendências `P-B1-01`…`P-B1-13` estão **intocadas**, com **uma** pendência nova (`P-B1-14`, frontend da configuração). Nada em `backend/` ou `frontend/` foi tocado, logo não há build, suíte, migration ou homologação a executar por causa desta revisão.

**[FATO — R6.3]** A R6.3 também é **exclusivamente documental**: altera este único arquivo Markdown. Mas ela é a primeira revisão que **fecha contrato sobre código já entregue**, e isso exige uma distinção explícita — **(i)** o que a R6.3 fez: reescreveu §5.6.8 (`CB1-E09`/`CB1-E11` de “dependência” para **contrato entregue**), acrescentou o `code` de unicidade em §8.2/§11.1 (linha 19), abriu §13.4 (dez `T-RL` novos) e §13.4.1 (guarda `DD-01` + seis `T-DD`), recontabilizou §13.10 (84 linhas), registrou `R6.3-1`…`R6.3-7` em §17.7 e encerrou `P-B1-16`/`P-B1-17`, abrindo `P-B1-18`…`P-B1-20` como **STOP**; **(ii)** o que a **`GRAF-COM-B1-CORR-01`** fez, fora deste documento e antes dele: `Requests/ItemCostRuleIndexRequest`, `Requests/UpdateItemCostRuleStatusRequest`, `ItemCostRuleController`, `ItemCostRulePresenter`, `ItemCostRuleService`, `CatalogItemService`, `ItemCostCodes`, `Routes/api.php` e os quatro arquivos de teste — tudo listado em §20.4, linha 6. A tabela do início desta seção continua valendo **para a revisão**: nenhum arquivo de produto foi alterado **por ela**, nenhuma migration/seeder/dependência nasceu **dela** e nenhum commit/push/deploy foi feito. A R6.3 **não** implementou, **não** corrigiu código e **não** reabriu nenhuma das dez decisões `D-0`…`D-9`.

**[FATO — R6.4]** A R6.4 também é **exclusivamente documental**: altera este único Markdown e o relatório da revisão. Ela **não** implementa, **não** corrige código e **não** reabre nenhuma das dez decisões `D-0`…`D-9`; registra **três decisões do Gerente** que já estavam amadurecidas — `P-B1-18` (adiar a **exposição HTTP** de `snapshot`/`drift` para o B2, **preservando** serviços e testes), `P-B1-19` (`copy` e `preview` **independentes**, sem `cost_preview` em `CB1-E08`) e `P-B1-20` (**herança de permissões preservada**, inclusive para escopo nunca concedido, com mudança futura exigindo decisão contratual específica) —, e **fecha** as três pendências que a R6.3 havia aberto como STOP (§18: dezessete vivas → **quatorze**; bloqueios seguem **cinco**). Ao contrário da R6.3, esta revisão **não** fecha contrato sobre código novo: apenas **ratifica** o que já existe, de modo que nenhuma fase ganha requisito, nenhuma suíte precisa mudar e nenhum teste novo é exigido — `T-SN-01`…`T-SN-05`, `T-PV-01`…`T-PV-06` e os testes de `F3-SC-R06` continuam sendo a prova do que foi decidido.

**[FATO — R7] A R7 é **exclusivamente documental** e altera **um único** arquivo: este `.md`. Ela **não** cria `PricingService`, `PriceResult`, `PricingPolicy`, `PricingCodes`, controller, request, rota, model, migration, seeder, permissão provisionada, teste ou frontend — **nada** disso existe em código depois desta revisão, e é exatamente o que §10/§19 mandam implementar na **F6**. O que ela produz é **contrato**: fórmula e arredondamento (§4.12.2), seleção de política (§4.12.1), modelo de dados (§9.7), superfície de configuração (§5.7), hashes (§6.3.2), catálogo de erros (§11.5), testes (§13.9, sem mudar a contagem) e gates (§19.1). Nenhuma das dez decisões `D-0`…`D-9` nem das três da R6.4 foi reaberta; `D-B1-10` e `D-B1-11` seguem **pendentes**, e `P-B1-11` (valor do markup) continua **aberta** — sem ela há **H1**, nunca **H2/H3**.

**[FATO — R8]** A R8 também é **exclusivamente documental**: altera **este** contrato e a errata `C-UI-01`, e **nada** de `backend/` ou `frontend/`. Ela **não** cria rota, campo, `code`, permissão, migration, seeder, dependência, teste ou tela: o que existe é **decisão de contrato** — a exceção **`H-1`** escrita **uma** vez (§5.2.2), com **seis** condições normativas e `P-B1-14` mantida **aberta** como **limite de escopo** (§18) —, mais o **complemento** de §5.2.1, a **compatibilização** de `T-HM-01` (§13.8), o critério **21** (§20.1) e o registro `R8-1`…`R8-5` (§17.10). Nenhuma das dez decisões `D-0`…`D-9`, das três da R6.4, das oito da R7 nem das doze `D-B1-*` foi reaberta; escopos, permissões, `route = NULL`, séries `CB1-*`, fórmulas, estados, isolamento, gates e identificadores históricos permanecem **intactos** — e o **descarte** de rascunho continua **fora** da tela, porque a errata §6.4 trata de **endpoint**, não de navegação.

**[FATO — R9] A R9 é a **primeira** revisão desta série que **documenta código já entregue**, e a declaração precisa dizer isso sem ambiguidade.** Ela altera **um único** arquivo — este contrato — e **nenhum** arquivo de `backend/` ou `frontend/`. Mas, diferentemente das R6.4/R7/R8, o objeto da revisão **existe em código antes dela**: `CostSnapshotController`, `StoreCostSnapshotRequest`, `CostSnapshotPresenter`, `QuoteItemCostSnapshotService::find`, as duas rotas de §5.8 e a migration `2026_11_20_120000_*` foram implementados e testados pelo `DEV-07`, com relatório próprio (`docs/reports/GRAF-COM-B2-DEV-07-relatorio.md`). A R9 **não** implementou nada: ela **contrata** (`R9-1`…`R9-7`), **numera** (`CB1-E17`/`CB1-E18`), **mede** (§20.7) e **declara as três limitações** (`P-B1-25`…`P-B1-27`). Nenhuma das dez decisões `D-0`…`D-9`, das três da R6.4, das oito da R7, das cinco da R8 nem das doze `D-B1-*` foi reaberta; `D-B1-10`/`D-B1-11` seguem **pendentes**, o `drift` segue **sem rota**, a **F6** segue **não iniciada** e a operação de **preço** continua **sem implementação** — `commercial.pricing` existe **concedida e sem rota** de propósito.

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
| `GRAF-COM-B2-DEV-07` (`PC-1`/`PC-2`/`PC-3`, `DEV-07-D01`/`P01`/`P03`) | duas rotas de **custo congelado** (`CB1-E17`/`CB1-E18`, §5.8) e o escopo `commercial.pricing` provisionado por migration (§5.8.1) — contratados, medidos e limitados na R9 (§17.11, §20.7) |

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
| 17 | Inconsistências da R0 corrigidas (`I-01`…`I-12`) — e, nas revisões seguintes, `I-13`…`I-17` ([R3] §17.1), `I-18`…`I-20` ([R4] §17.2), `I-21`…`I-25` ([R5] §17.3), `C-1`…`C-3` ([R6] §17.4), `R6.1-1`…`R6.1-6` ([R6.1] §17.5), `R6.2-1`…`R6.2-6` ([R6.2] §17.6) e `R6.3-1`…`R6.3-7` ([R6.3] §17.7) e `R6.4-1`…`R6.4-3` ([R6.4] §17.8), `R7-1`…`R7-8` ([R7] §17.9), `R8-1`…`R8-5` ([R8] §17.10) e `R9-1`…`R9-7` ([R9] §17.11) |
| 18 | Pendências (`P-B1-01`…`P-B1-27`) |
| 19 | Sequência de implementação (F1…F7) |
| 20 | Critérios de aceite (revisão × implementação × **aceite medido da R6.2** × **aceite medido da R6.3** × **decisões fechadas na R6.4** × **aceite medido da R7** × **aceite medido da R9**) |
| 21 | Declaração de ausência de implementação |

### Anexo B.1 — Subseções [R1]/[R2]/[R5]/[R6]/[R6.1]/[R6.2]/[R6.3]/[R6.4]/[R7]/[R8]/[R9] acrescentadas ou reescritas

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
| **§5.6.8** | **[R6.3]** `CB1-E09` (listagem) e `CB1-E11` (estado) reescritas de “dependência declarada” para **contrato entregue** — filtros, `per_page`, ordenação, corpo, `PATCH` idempotente e `404 rule_not_found` |
| **§8.2 (linha 19) / §11.1 (linha 19)** | **[R6.3]** `configuration.rule_code_duplicated` (**422**, L2) com tabela de aplicação: âncora `errors.code`, índice que a origina e fronteira com `precedence` |
| **§13.4** | **[R6.3]** `T-RL-16`…`T-RL-25` (10 linhas: `remove_resource` sem valor, unicidade de `code`, escopo multiempresa, listagem/paginação/ordenação e transição de estado) |
| **§13.4.1** | **[R6.3]** guarda `DD-01` — `T-DD-01`…`T-DD-06` + controle negativo `NC-D1` (mutação neutralizada ⇒ falha; arquivo restaurado **byte a byte**) |
| **§13.10** | **[R6.3]** matriz consolidada: F3 8 · **F4 29** · guarda 6 · F1 10 · F5 11 · F6 9 · isolamento 6 · regressão 5 = **84** (**79** novos + **5** reexecutados) |
| **§17.7** | **[R6.3]** `R6.3-1`…`R6.3-7` — o que a fase fechou, com código, teste e evidência por item |
| **§18 / §19 / §20.1 / §20.2 / §20.4 / §21** | **[R6.3]** `P-B1-16`/`P-B1-17` **encerradas** + `P-B1-18`/`P-B1-19`/`P-B1-20` (**STOP**), gate da F4 reescrito, critérios 35–39, contagem 84, **aceite medido** da R6.3 e declaração de ausência com a distinção revisão × entrega |
| **§17.8** | **[R6.4]** `R6.4-1`…`R6.4-3` — as três decisões do Gerente, com o que muda, o que **não** muda e onde está |
| **§5.2 / §5.4 / §6.4 / §8.5** | **[R6.4]** `P-B1-19` em §5.2 (`CB1-E08` sem prévia) e §5.4 (`preview` independente); **§6.4 ganha cabeçalho próprio** (a referência existia sem título) e fixa o **adiamento da exposição HTTP** de `snapshot`/`drift` ao B2 (`P-B1-18`), com a proposta mantida como referência do B2; herança de permissões explícita em §8.5 (`P-B1-20`) |
| **§13.5 / §18 / §19 / §20.1 / §20.5 / §21** | **[R6.4]** nota serviço × rota em §13.5; `P-B1-18`/`P-B1-19`/`P-B1-20` **encerradas** e registro em **quatorze** vivas (bloqueios **cinco**); gates da F5 com `drift` **sem rota** e `copy` **sem prévia**; critérios 40–42; **aceite documental medido** da R6.4 (§20.5, oito verificações); declaração documental |
| **§15.4 / §15.5 / §15.6** | **[R6.4]** STOP **17** novo (não reverter as três decisões sem decisão contratual nova) + linhas de estado do repositório e nota de F5/B2 no próximo passo |
| **§0 / §0.6** | **[R7]** revisão vigente **R7**, linha nova no histórico e R6.4 marcada como **substituída** |
| **§4.12 / §4.12.1 / §4.12.2** | **[R7]** assinatura **sem** `$quantity`; seleção de política por **id explícito**; fórmula, `markup_efetivo` e **arredondamento único** (`D-F6-02`) |
| **§4.12.3 / §4.12.4** | **[R7]** entregáveis **F6-A** (motor) × **F6-B** (configuração) e ponte para os hashes |
| **§5.2 / §5.7** | **[R7]** `CB1-E12`…`CB1-E16` — superfície mínima de política, permissões, auditoria obrigatória e validações de escrita |
| **§6.3.2** | **[R7]** canonicalização determinística de `policy_hash`/`price_hash`, sem tocar `composition_hash` nem F5 |
| **§7.1 / §7.2 / §7.3 / §7.4 / §8.5** | **[R7]** arredondamento **fora** dos parâmetros; `policy_missing` × `policy_not_found`; governança **humano × agente** (`D-F6-01`) |
| **§8.2 / §8.6** | **[R7]** linhas **20–23** e isolamento de política, versão e item estrangeiro |
| **§9.1 / §9.7** | **[R7]** migrations **M6–M9**, precisões, FKs, índices e ausência deliberada de campo especulativo |
| **§10 / §10.1 / §10.2 / §10.3** | **[R7]** F6 com **dois entregáveis**, M6–M9, STOPs de arredondamento e de `P-B1-21`, gate reescrito |
| **§11.5** | **[R7]** os **seis** `pricing.*`, com `pricing.quantity_mismatch` **eliminado** |
| **§13.9 / §13.10** | **[R7]** `T-PZ-01…09` **reescritos** (operação em `T-PZ-05`, governança em `T-PZ-09`) **sem** mudar a contagem |
| **§15.2 / §15.2.2 / §15.3 / §15.4** | **[R7]** `D-B1-12(a)` homologada, `D-F6-01`/`D-F6-02` registradas, vivas **17** / bloqueios **4**, STOPs **18–21** |
| **§15.5 / §15.6 / §16.1** | **[R7]** estado da entrega, próximo passo e status de `D-B1-12` |
| **§17.9** | **[R7]** `R7-1`…`R7-8` (as quatro `FINAL-*` + governança/modelo, superfície/contagem, hashes, gates) e as **erratas externas** |
| **§18 / §19 / §19.1** | **[R7]** `P-B1-21`…`P-B1-24`, F6 com dois entregáveis e os gates **H1/H2/H3** |
| **§20.1 / §20.6 / §21 / Anexos** | **[R7]** critérios **43–50**, **aceite medido** da R7, declaração de ausência e índice atualizado |
| **§5.2.2** | **[R8]** **substituída** pela aplicação de `H-1` (`A-1`…`A-5`): destino **B2** preservado + **uma** ação contextual “Configurar” no item do Catálogo, com a tabela normativa `R-1`…`R-6`, o frontend **liberado sob a exceção**, `CB1-E01`…`CB1-E08` sem mudança, `CB1-E03` complementada, `D-UX-02` preservada e a **proibição remanescente** mantida |
| **§5.2.1** | **[R8]** **complemento** (`A-6`): `CB1-E03` serve à retomada de rascunho por item no fluxo provisório — sem repetir a exceção |
| **§13.8 / §18 / §20.1** | **[R8]** `T-HM-01` com a **ação autorizada** e `T-HM-03` intocado, ambos **abertos** (`A-8`); `P-B1-14` **reescrita e aberta** como limite de escopo (`A-7`); critério **21** complementado (`A-9`) e critérios **51–56** |
| **§17.10** | **[R8]** `R8-1`…`R8-5` — a exceção como **ação** e não destino, as **seis** condições verificáveis, o rascunho **sem** descarte pela tela, os gates **compatibilizados** e o que a R8 **não** faz |

| **§5 / §5.2** | **[R9]** linhas `CB1-E17`/`CB1-E18` na tabela de rotas (inseridas após `CB1-E16`, **sem** renumerar) e a série estendida para `CB1-E01`…`CB1-E18`, com `drift` ainda **fora** |
| **§5.8 / §5.8.1** | **[R9]** contrato completo do **custo congelado** — `POST` (201) / `GET` (200), regras `DEV-07-D01`/`P01`/`P03`, permissões `update`×`view`, `PC-3 = A`, isolamento, exemplo de `201` e a decisão `PC-2(a)` com o escopo `commercial.pricing` **sem rota** |
| **§6.4** | **[R9]** o adiamento de `P-B1-18` **consumido** para `snapshot` e **mantido** para `drift` |
| **§13.5 / §13.10 / §13.11** | **[R9]** emenda de `T-SN-02` (de “nenhuma rota” para “estas duas, e só estas”), F5 **11 → 21**, total **84 → 94**, e a matriz `T-PC-01…T-PC-10` com os **quatro** controles negativos (`NC-1`…`NC-4`) |
| **§17.11** | **[R9]** `R9-1`…`R9-7` — `PC-1` cumprida, `DEV-07-D01`, C-1/C-2 resolvidas, `PC-2(a)`, `PC-3 = A` e permissões por operação |
| **§18 / §19 / §20.1 / §20.7 / §21** | **[R9]** `P-B1-25`…`P-B1-27` novas e `P-B1-18` **parcialmente cumprida** (vivas **20**, bloqueios **4**); F5 deixa de ser pré-requisito da leitura; critérios **57–64**; **aceite medido** da R9 e declaração que distingue “documenta” de “implementa” |

