# GRAF-COM-B1-F6-B-01 — relatório de entrega

**Fase:** **F6-B** da SPEC `GRAF-COM-B1-ARQ-02` (revisão **R7**) — **superfície
HTTP** da política de precificação (§5.7, entregável `CB1-E12`…`CB1-E16`).
**Data:** 13 de novembro de 2026.
**Escopo tocado:** `backend/app/Modules/Commercial/**` (controller, presenter,
3 requests, service, rotas), `backend/database/migrations-core/**` (**M-C**,
aditiva, *data-only*), `backend/tests/**`.
**Fora do escopo (respeitado):** `frontend/`, motor de precificação
(`PricingService`/`PricingMechanism`/`PricingHasher` — **sem alteração**),
`QuoteItemPriceSnapshotService`, schema (nenhuma tabela/coluna criada nesta
fase), seeders, dependências, permissões de custo (`commercial.cost_rules`),
B2/B3, F7.
**Veredito:** **CONCLUÍDO (F6-B)** — 6 arquivos de produto novos + **M-C** +
**1** arquivo de rotas alterado, **1 arquivo de teste novo** com
**17 testes / 207 asserções**, **4 controles negativos** (todos ✗),
suíte oficial verde; **sem** commit, push, deploy ou build.

| Item | Situação |
| --- | --- |
| Autorização específica da fase | **dada** pelo Gerente (encargo F6-B-01) |
| Migrations criadas | **1** — **M-C**, aditiva, `down()` inerte, **sem DDL** |
| Migrations executadas por esta fase | **nenhuma** — aplicação é ato de deploy |
| Arquivos de produto criados | **6** (`PricingPolicyController`, `PricingPolicyPresenter`, `StorePricingPolicyRequest`, `StorePricingPolicyVersionRequest`, `ShowPricingPolicyRequest`, `PricingPolicyService`) + **M-C** |
| Arquivos de produto alterados | **1** (`Commercial/Routes/api.php` — bloco de rotas novo) |
| Arquivos de teste criados | **1** (`PricingPolicyHttpTest.php`, 917 linhas) |
| Arquivos de teste alterados | **2** (`PricingEngineTest.php` — docblocks + `T-PZ-04`/`T-PZ-05`; `BusinessDomainLegacyRemovalTest.php` — catálogo **+1** slug) |
| Seleção da fase | `OK (17 tests, 207 assertions)` |
| Suíte oficial | `unit 36/474 · feature 434/7.814 · full 470/8.288`, `steps_failed=0 suite_exit=0` |
| Controles negativos | **4** (NC-1 ✗, NC-2 ✗, NC-3 ✗, NC-4 ✗), restauração por `sha256` |
| Rotas de preço / snapshot | **nenhuma** (superfície fechada, provada por teste) |
| Consumo pela tela | **nenhum** (B2/B3 não iniciados) |

---

## 1. Objeto da fase

A F6-A entregou a **unidade de cálculo** (motor + congelamento do preço) e
fechou, de propósito, **sem superfície HTTP**: naquele momento não existia
recurso de *configuração* de política — só cálculo. A F6-B entrega exatamente o
que faltava para a política existir como **recurso administrativo**:

1. **Configurar** uma política (nome) e sua **versão 1** em uma transação única
   (`CB1-E15`);
2. **Listar** as políticas da empresa com a versão vigente (`CB1-E13`);
3. **Consultar** uma política trazendo todas as versões e a versão pedida
   (`CB1-E14`);
4. **Criar nova versão** sem tocar a anterior — versionamento append-only, com
   número atribuído pelo servidor (`CB1-E16`);
5. **Anunciar as capacidades** do escopo `commercial.pricing_policies`
   (`CB1-E12`), com `delete` **sempre** falso.

A superfície é **fechada por contrato**: três `GET` e dois `POST`. Não existe
`PUT`, `PATCH` nem `DELETE` em nenhum nível — versão publicada não se edita nem
se apaga (§5.7, §6.5), e preço não se “ativa” por rota. Também **não** nasce
aqui nenhuma rota de precificação de item: `PricingService` continua sendo
chamado por código (§4.12), não por HTTP (`P-B1-18`/`P-B1-23`).

**[FATO]** o escopo de permissão `commercial.pricing_policies` passou a existir
por **migration** (**M-C**), não por seeder — é o mecanismo **R-1** do contrato
(§9.6): escopo de produto nasce em `migrations-core`, com `route = NULL`, para a
matriz de perfis e para o `module.permission` das cinco rotas.

---

## 2. Inventário do que foi entregue

### 2.1 Schema e provisionamento

| Arquivo | Linhas | Natureza |
| --- | --- | --- |
| `migrations-core/2026_11_11_120100_provision_commercial_pricing_policies_permission.php` (**M-C**) | 389 | **sem DDL** — só linhas em `modules`, `group_template_permissions` e `group_module_permissions` |

A **M-C** replica, para o escopo de **preço**, a estrutura de três camadas da
**M-A/M-B** do F3: (1) módulo `level 3` sob `commercial` com **`route = NULL`**
(não há item de menu antes do B2 — `P-B1-23`); (2) template `admin`
(*insert-if-absent*); (3) grupos gestores **vivos** (`LOWER(name) IN
('admin','administrador')` **e** `group_template_id` do template admin **ou**
`NULL`), com a consulta de **concessão existente sem filtro de `deleted_at`** —
uma concessão revogada é linha *trashed* e o unique `(group_id, module_id)` não
considera `deleted_at`, então reinserir estouraria. `can_delete` é **sempre
falso** — conceder `delete` na matriz abriria uma capacidade que a API recusa
com `405` por construção. `down()` é **inerte**: apagar o módulo destruiria, por
FK, concessões feitas por ato administrativo que o `up()` não sabe reconstituir.
As tabelas de política
(`pricing_policies`, `pricing_policy_versions`, `pricing_policy_item_markups`)
são da **F6-A** e **não** foram tocadas.

### 2.2 Superfície HTTP (`app/Modules/Commercial`)

| Arquivo | Linhas | Papel |
| --- | --- | --- |
| `Controllers/PricingPolicyController.php` | 174 | cinco ações (`permissions`, `index`, `show`, `store`, `storeVersion`); **nenhuma** recalcula valor |
| `Presenters/PricingPolicyPresenter.php` | 184 | contrato de resposta explícito, nunca `toArray()` |
| `Requests/StorePricingPolicyRequest.php` | 69 | camada 1 do `POST /` — **`name`** apenas |
| `Requests/StorePricingPolicyVersionRequest.php` | 204 | camada 1 do `POST /{id}/versions` — whitelist `default_markup_percent` + `item_markups` |
| `Requests/ShowPricingPolicyRequest.php` | 64 | `?version=` do detalhe (inteiro ≥ 1, opcional) |
| `Services/PricingPolicyService.php` | 581 | camada 2 (domínio): criação transacional, numeração de versão, isolamento por empresa, hashing, auditoria |
| `Routes/api.php` (alterado) | **+39** (docblock de 18 linhas + `use` + 5 rotas) | bloco `Route::prefix('api/v1/commercial/pricing-policies')` (linhas 187–224) |

Cinco rotas, todas sob `module.permission:commercial.pricing_policies,<ação>` e
`company.context`:

| Método | URI | Ação exigida |
| --- | --- | --- |
| `GET` | `/api/v1/commercial/pricing-policies/permissions` | `view` |
| `GET` | `/api/v1/commercial/pricing-policies` | `view` |
| `GET` | `/api/v1/commercial/pricing-policies/{id}` | `view` |
| `POST` | `/api/v1/commercial/pricing-policies` | `create` |
| `POST` | `/api/v1/commercial/pricing-policies/{id}/versions` | `update` |

**[DECISÃO]** `POST /{id}/versions` exige **`update`**, não `create`: criar
versão é **alterar a política** (o recurso pai já existe); `create` governa o
nascimento da política. Está travado por
`test_nova_versao_exige_update_e_nao_atravessa_a_empresa`.

**[DECISÃO]** `/permissions` fica **antes** de `/{id}` no arquivo de rotas —
senão `permissions` seria capturado como identificador. O teste de superfície
compara a lista **ordenada** de URIs e a de métodos, então tanto a ordem quanto
a ausência de rotas de escrita são observáveis.

### 2.3 Alterações em código existente

| Arquivo | Alteração | Por quê |
| --- | --- | --- |
| `Routes/api.php` | **+39** (bloco novo) | registrar as cinco rotas |
| `tests/Feature/PricingEngineTest.php` | docblocks de cabeçalho/`T-PZ-05` + corpo de `T-PZ-04` e `T-PZ-05` | a F6-A afirmava “superfície inexistente” e “escopo não provisionado”; com a F6-B isso deixou de ser verdade — `T-PZ-04` agora congela as **cinco** rotas fechadas e `T-PZ-05` virou `assertTrue` em `class_exists` |
| `tests/Feature/BusinessDomainLegacyRemovalTest.php` | +2 linhas (catálogo `+1` slug) | `T-SC-08` congela o catálogo de escopos do núcleo: o 25º slug (`commercial.pricing_policies`) precisa ser declarado **de propósito** |

**[NOTA — a árvore mistura fases]** `git status` do backend traz **11 `M`**
herdados de fases anteriores **não commitadas**: `ItemCostRuleController`,
`ItemCostRulePresenter`, `ItemCostRuleService`, `ItemCostCodes`,
`CatalogItemService`, `QuoteItemCostSnapshotService`, `CompositionHasher`
(F4/F4-HTTP/F5), `ItemConfigurationServiceTest`,
`ItemCostRulePrecedenceConflictTest` e — único `M` **desta** fase —
`BusinessDomainLegacyRemovalTest` (**+2** linhas, catálogo **+1** slug), além de
`Routes/api.php`, cujo diff contra `HEAD` é **+56/−4** mas do qual só **39**
linhas são desta fase (o resto é o bloco `cost-rules` da F4-HTTP). Nenhum dos
arquivos herdados foi tocado aqui; separar isso no histórico é `F6B-P05`.

**[NOTA]** `PricingEngineTest.php` estava **untracked** (F6-A não commitada), por
isso a alteração não aparece em `git diff --stat`; o arquivo foi lido por
`grep`/`wc`. A alteração é de **teste**, não de produto: nenhum arquivo do
motor (`PricingService`, `PricingMechanism`, `PricingHasher`,
`QuoteItemPriceSnapshotService`) foi tocado nesta fase.

### 2.4 Testes

`backend/tests/Feature/PricingPolicyHttpTest.php` — **917 linhas**, **14
métodos** → **17 testes** (o método com `#[DataProvider('markupsInvalidos')]`
expande em **4** casos) e **207 asserções**. Suporte:
`tests/Support/BuildsPricingFixtures.php` (da F6-A, reusado **sem alteração**).

---

## 3. Decisões de contrato aplicadas (e como foram travadas)

| # | Decisão | Fundamento | Onde está travada |
| --- | --- | --- | --- |
| **D-1** | Duas camadas de erro **distintas**: camada 1 (transporte) devolve o envelope de validação do Laravel (`message` + `errors.<campo>`) **sem** `code`; camada 2 (domínio) devolve `422` com `code: pricing.policy_version_invalid` e a âncora em `errors.<caminho pontuado>` | §11.5 — falha de transporte não é falha de domínio; juntar as duas faria o cliente tratar como “contrato” o que é digitação | `test_escrita_recusa_markup_invalido_sem_politica_orfa` (assere **ausência** de `code` na camada 1), `test_escrita_recusa_item_repetido`, `assertDomainAnchor()` |
| **D-2** | Markup inválido **não** cria política órfã: a validação de domínio roda **dentro** da transação e o rollback é total | §6.3.2 — política sem versão é estado impossível | `test_escrita_recusa_markup_invalido_sem_politica_orfa` conta `pricing_policies` antes/depois |
| **D-3** | `policy_hash` calculado pelo servidor, **nunca** aceito no corpo; o teste o recalcula por JSON canônico **escrito à mão** | §6.3.2 + §4.4 (nada é derivado do cliente) | `test_cb1_e15_...` compara com o canonical hard-coded (`ksort`, sem espaços, 4 casas, `null` explícito, `hash_version: 1`) |
| **D-4** | Whitelist **fechada** de chaves: `company_id`, `pricing_policy_id`, `version`, `policy_hash` têm mensagem própria; qualquer outra chave é recusada **pelo nome** | §4.4 — descarte silencioso é proibido | `test_escrita_recusa_chaves_de_contexto_e_desconhecidas`, `test_camada_um_recusa_numero_escrito_com_virgula` |
| **D-5** | Número da versão é do **servidor** (`max + 1`) e a versão publicada é **imutável** | §6.5 — não se reescreve o passado de um preço | `test_cb1_e16_...` (v2 sem tocar v1, `updated_at`/`policy_hash` de v1 idênticos) |
| **D-6** | Item inexistente e item de **outra empresa** respondem **igual** (`422`, mesma âncora e mesma mensagem) | §8.6 — distinguir vaza existência de dado alheio | `test_escrita_nao_distingue_item_inexistente_de_item_alheio` |
| **D-7** | Empresa é **contexto** (`company.context`), nunca payload; `404` para política de outra empresa | §8.4/§8.6 | `test_cb1_e14_...`, `test_nova_versao_exige_update_e_nao_atravessa_a_empresa` |
| **D-8** | `delete` **sempre falso** e rotas de escrita **inexistentes** (`405`) | §5.7 — a tela não pode oferecer o que a API recusa | `test_cb1_e12_capacidades_com_delete_sempre_falso`, `test_superficie_nao_tem_rota_de_edicao_nem_de_ativacao` |
| **D-9** | Auditoria é **obrigatória** e participa da transação: falha de auditoria desfaz a escrita inteira | §5.7 (`audit_log` é o rastro da fase) | `test_auditoria_obrigatoria_desfaz_a_escrita_inteira` |
| **D-10** | Resposta **sem** `company_id`, **sem** `created_by`, **sem** `message` na leitura; decimais como **string** na escala 4. Nada do motor (preço, custo, `price_hash`) é exposto — garantia **de construção** do presenter, não asserção (ver `F6B-O02`) | §5.1 + `D-B1-08` | `assertJsonMissingPath('data.policy.company_id')`, `…created_by`, `assertJsonPath('data.version.default_markup_percent', '12.5000')` nos testes de E13/E14/E15 |

---

## 4. Matriz de aceite — requisito → teste

### 4.1 Entregáveis `CB1-E12`…`CB1-E16` (§5.7)

| Requisito | Caso de teste | Asserções-chave |
| --- | --- | --- |
| **`CB1-E12`** capacidades do escopo, `delete` sempre falso | `test_cb1_e12_capacidades_com_delete_sempre_falso` | `401` sem token; envelope **exato** `view/create/update/delete` na ordem; `can_delete = 1` na matriz **não** vira `delete: true`; `create: false` implica `403` no `POST` |
| **`CB1-E13`** listagem com a versão vigente | `test_cb1_e13_lista_politicas_da_empresa_com_a_ultima_versao` | só a empresa do contexto; `latest_version` presente; sem paginação/`message` |
| **`CB1-E14`** detalhe com todas as versões + versão pedida | `test_cb1_e14_detalhe_traz_todas_as_versoes_e_a_pedida` | `?version=` respeitado; `404` para política alheia e para inexistente; `latest_version` só na leitura |
| **`CB1-E15`** política + versão 1 na mesma transação | `test_cb1_e15_cria_politica_e_versao_um_na_mesma_transacao` | `201`; `version = 1`; `policy_hash` do canonical escrito à mão; `audit_log` com ator, empresa e `origin` |
| **`CB1-E16`** nova versão sem editar a anterior | `test_cb1_e16_cria_versao_nova_sem_editar_a_anterior` | `201`; número `2`; v1 intacta (`policy_hash`, `updated_at`); hash diferente |

### 4.2 Regras de superfície e de isolamento

| Regra | Caso de teste |
| --- | --- |
| `create` exigido na criação de política | `test_criacao_exige_a_capacidade_create` (`403`) |
| `update` exigido na criação de versão **e** isolamento por empresa | `test_nova_versao_exige_update_e_nao_atravessa_a_empresa` |
| Camada 1 recusa chaves de contexto e desconhecidas **pelo nome** | `test_escrita_recusa_chaves_de_contexto_e_desconhecidas` |
| Número com vírgula (`"12,5"`) é recusado na camada 1 | `test_camada_um_recusa_numero_escrito_com_virgula` |
| Markup negativo / com 5 casas é recusado pela camada 2, sem órfã | `test_escrita_recusa_markup_invalido_sem_politica_orfa` (**4** casos do provider) |
| Item inexistente × item alheio: indistinguíveis | `test_escrita_nao_distingue_item_inexistente_de_item_alheio` |
| Item repetido é recusado | `test_escrita_recusa_item_repetido` |
| Auditoria participa da transação | `test_auditoria_obrigatoria_desfaz_a_escrita_inteira` |
| Superfície fechada: 5 rotas, `405` em `PUT`/`PATCH`/`DELETE` | `test_superficie_nao_tem_rota_de_edicao_nem_de_ativacao` |
| Motor **sem** rota e escopo **provisionado** (atualização da F6-A) | `T-PZ-04`/`T-PZ-05` em `PricingEngineTest.php` |
| Catálogo de escopos do núcleo com o 25º slug | `T-SC-08` em `BusinessDomainLegacyRemovalTest.php` |

---

## 5. Resultados medidos

Execução no runner oficial (`gpros-grafica-runtime:local`, PHP 8.3.33, PHPUnit
11.5.55, banco de testes migrado), estado de árvore final da fase.

| # | Medição | Comando | Resultado | Log |
| --- | --- | --- | --- | --- |
| 1 | **Seleção da fase** (com deprecações exibidas) | `phpunit tests/Feature/PricingPolicyHttpTest.php --display-phpunit-deprecations` | **`OK (17 tests, 207 assertions)`** — **nenhuma** linha de deprecação/aviso | `f6b-targeted.log` |
| 2 | **Linha de base** (feature **sem** o arquivo da fase) | `phpunit tests/Feature --exclude-filter 'PricingPolicyHttpTest'` | `OK (417 tests, 7607 assertions)` | `f6b-baseline-feature-excluindo-novo.log` |
| 3 | **Delta** | (2)+seleção vs. base | **+17 testes / +207 asserções** = exatamente (1); feature `417 → 434` e `7.607 → 7.814` | — |
| 4 | **Regressão direcionada** (motor + catálogo + superfície de custo) | `phpunit --filter 'PricingEngineTest\|BusinessDomainLegacyRemovalTest\|ItemCostRuleHttpTest'` | **`OK (31 tests, 2380 assertions)`** | `f6b-regression.log` |
| 5 | **Suíte oficial** | `infrastructure/tests/run-suites.sh suites` | `unit 36/474 · feature 434/7.814 · full 470/8.288`; **`steps_failed=0 suite_exit=0`** | `f6b-suites.log`, `f6b-suite-{unit,feature,full}.log`, `f6b-suite-summary.txt` |
| 6 | **Lint** | `php -l` no controller, presenter, 3 requests, service, M-C e nos 3 arquivos de teste tocados | `No syntax errors detected` × 10 | `f6b-lint.log` |
| 7 | **Restauração após os mutantes** | `shasum -a 256` + `diff` antes/depois | 4 arquivos com **SHA idêntico** e `diff` **vazio**; seleção volta a `OK (17 tests, 207 assertions)` | `f6b-pos-restauracao.log`, `f6b-nc-summary.txt` |

**[FATO]** o delta `+17/+207` fecha exatamente: a suíte `feature` sem o arquivo
novo tinha **417** testes e o arquivo novo tem **17**; logo a fase **não**
alterou o resultado de nenhum teste preexistente — as duas alterações em testes
existentes (`T-PZ-04`/`T-PZ-05` e o catálogo de `T-SC-08`) mudaram **asserções**
dentro de testes que já existiam, sem acrescentar casos.

**[FATO]** comparado ao registro da F6-A (`feature 417/7.542`), os **mesmos 417**
testes agora somam **7.607** asserções: **+65** vieram do endurecimento de
`T-PZ-04` (cinco rotas fechadas, `405` por método) e da inversão de `T-PZ-05`
(`assertTrue`). O delta total da fase, portanto, é **+17 testes / +272
asserções** na suíte `feature` (`7.542 → 7.814`).

**[FATO]** `unit` passou de `36/473` (F6-A) para `36/474`: **um** único
`assertCount` mudou de valor com o 25º slug do catálogo — nenhum teste novo, e
`full` acompanha (`453 → 470` testes, `8.015 → 8.288` asserções).

**[LIMITAÇÃO]** a medição **2** é `--exclude-filter`, não remoção de arquivo: é
medida de **contagem**, não prova de independência entre suítes. A prova de que o
arquivo novo é carga está nos controles negativos (§6).

**[LIMITAÇÃO]** `./vendor/bin/phpunit` executado **no host** (fora do runner)
falha com `17 errors / 0 assertions` por ambiente (PHP/extensões e banco do
host, não o código): o PHPUnit da fase **só** roda no runner oficial
(`gpros-grafica-runtime:local`, PHP 8.3.33). Reexecutado pelo runner ao fim da
revisão do relatório → `OK (17 tests, 207 assertions)`.

---

## 6. Controles negativos

Protocolo (`/tmp/f6b-nc.sh`): mutação em **código de produção** → `sha256` antes
→ seleção reexecutada → log salvo → restauração do backup → `sha256` depois +
`diff` → seleção final. Nenhum teste foi alterado para “fazer o mutante falhar”.

| ID | Mutação (produção) | Resultado observado | Conclusão |
| --- | --- | --- | --- |
| **NC-1** | remover `module.permission:commercial.pricing_policies,update` da rota `POST /{id}/versions` (`Routes/api.php`) | `Tests: 1, Assertions: 4, Failures: 1` — `test_nova_versao_exige_update_e_nao_atravessa_a_empresa` | sem o middleware, o ator **sem `update`** cria versão: a negação é carga real, não decoração |
| **NC-2** | `hash_version` `1 → 2` (`Support/Pricing/PricingHasher.php`) | `Tests: 2, Assertions: 29, Failures: 2` — `test_cb1_e15_...` e `test_cb1_e16_...` | o `policy_hash` asserido é o do **contrato** (§6.3.2), não uma reexecução do próprio algoritmo no teste |
| **NC-3** | remover a chamada de auditoria (`Services/PricingPolicyService.php`) | `Tests: 2, Assertions: 24, Failures: 2` — `test_cb1_e15_...` e `test_auditoria_obrigatoria_desfaz_a_escrita_inteira` | auditoria é exigível **e** participa da transação: sem ela, a escrita não é aceita |
| **NC-4** | `$abilities['delete'] = false` → `true` (`Controllers/PricingPolicyController.php`) | `Tests: 1, Assertions: 5, Failures: 1` — `test_cb1_e12_capacidades_com_delete_sempre_falso` (arrays não idênticos) | o `delete: false` é **decisão** da superfície (§5.7), não sobra de valor: prometê-lo quebra o teste |

Restauração (SHA-256 **antes = depois**, `diff` vazio):

| Arquivo | SHA-256 | Resultado |
| --- | --- | --- |
| `Commercial/Routes/api.php` | `b5bc2f7d…f7e9f` | restaurado |
| `Support/Pricing/PricingHasher.php` | `147ebd2f…2412` | restaurado |
| `Services/PricingPolicyService.php` | `31ce7931…b573` | restaurado |
| `Controllers/PricingPolicyController.php` | `f7815c09…d90b` | restaurado |

**[FATO]** depois das quatro restaurações, a seleção da fase volta a
`OK (17 tests, 207 assertions)` — os quatro mutantes são **detectados** e a
árvore foi devolvida ao estado entregue.

---

## 7. Observações, riscos e limitações declaradas

**F6B-O01 — a âncora de erro de domínio é uma chave pontuada literal, não um
caminho.** O contrato (§11.5) exige `errors.<caminho>`, por exemplo
`item_markups.1.catalog_item_id`. O `assertJsonPath` do Laravel trata `.` como
separador de nível, então não alcança essa chave; o teste usa
`assertDomainAnchor()`, que assere a **presença** da chave literal no objeto
`errors` (`array_key_exists`) e o valor `pricing.policy_version_invalid` em
`code`. É asserção sobre a chave real, não sobre um caminho inventado.

**F6B-O02 — a ausência dos campos do motor é garantia de construção, não
asserção.** `PricingPolicyPresenter` monta arrays explícitos e não chama
`toArray()`; nada de preço, custo ou `price_hash` entra na resposta. O teste
assere a ausência de `company_id`, `created_by` e `message`, mas **não** de
campos do motor (que nunca existiram no presenter). Se um dia o presenter passar
a derivar de `toArray()`, o teste atual não detectaria a inclusão de
`price_hash`; a proteção de hoje é a forma do código.

**F6B-O03 — o teste não é tautológico quanto ao hash, por construção.** O
`policy_hash` é comparado a um JSON canônico **escrito à mão** (`ksort`, sem
espaços, decimais de 4 casas como string, `null` explícito, `policy_version`,
`hash_version: 1`), nunca a uma segunda chamada de `PricingHasher`. O **NC-2**
prova o ponto: mudar `hash_version` no hasher de produção quebra dois testes.

**F6B-O04 — a camada 1 não tem `code`, e isso é contrato, não esquecimento.**
Falhas de transporte devolvem `message` + `errors.<campo>` sem `code`; falhas de
domínio devolvem `422` com `code` e âncora. Os testes asserem a **ausência** de
`code` onde ele não deve existir (`assertJsonMissingPath('code')`), o que impede
que alguém “uniformize” os dois envelopes sem quebrar a suíte.

**F6B-O05 — `policies()` não pagina, por decisão.** §5.7 não declara paginação
para um recurso curto por natureza; a listagem devolve todas as políticas da
empresa com `latest_version`. Se o volume crescer a ponto de exigir paginação,
é mudança de contrato (errata), não ajuste silencioso — o teste de superfície
não trava a forma do envelope de lista, apenas a ausência de `message`.

**F6B-O06 — concorrência na numeração de versão não foi exercitada.** O número
é `max + 1` dentro de transação, com a unicidade `(pricing_policy_id, version)`
como autoridade final. Não há teste concorrente (dois `POST` simultâneos): o
que existe é a garantia do banco. Registrado como `F6B-P04`.

**F6B-O07 — ferramental: `sed`/editor do macOS corrompem acentos.**
Substituições em arquivos com texto acentuado foram feitas por *script* Python
com leitura/escrita `utf-8` explícita e verificação de contagem de ocorrências
(`assert s.count(old) == 1`) antes de gravar; uma tentativa por *heredoc* no shell
falhou sem gravar (arquivo verificado depois, sem alteração). Nenhuma edição
silenciosa: cada alteração foi conferida por `grep`/`php -l` e pela suíte.

**F6B-O08 — o banco de **dev** não foi tocado.** A **M-C** não foi aplicada em
`dev`, homologação ou produção por esta fase: a suíte roda no banco de testes,
que já chega migrado. Aplicar a M-C é ato de **deploy** (`F6B-P02`).

---

## 8. Pendências

| ID | Pendência | Impacto | Encaminhamento |
| --- | --- | --- | --- |
| **F6B-P01** | **Nenhuma tela consome** a superfície (B2/B3 não iniciados) | a política só é operável por HTTP; o gestor não tem UI | B2 (tela do gestor) é a fase seguinte; o contrato já está congelado para ela |
| **F6B-P02** | **M-C não aplicada** fora do banco de testes | sem a migration, nenhum perfil tem o escopo e as cinco rotas respondem `403` | aplicar no deploy e conferir os contadores do `Log::info` da M-C (mesmo procedimento da M-A/M-B do F3) |
| **F6B-P03** | **`code` único para dois `404`**: política inexistente/alheia e **versão** inexistente respondem ambos `pricing.policy_not_found`; a distinção fica só na âncora (`errors.id` × `errors.version`) | o cliente não distingue os casos pelo `code` | confirmar com o Gerente se o contrato (§11.1) quer código próprio para versão; hoje o comportamento está travado por teste (`test_cb1_e14_...`, itens (c) e (e)) |
| **F6B-P04** | **Sem prova de concorrência** na criação de versão: existe retry (`persistVersion`, `nextVersionNumber` + índice único como autoridade), mas **nenhum** teste com dois `POST` simultâneos | a garantia de hoje é a do banco, não medida | teste concorrente em fase própria; o laço de retry é o que transforma a colisão em nova tentativa |
| **F6B-P05** | **Commits acumulados**: F4, F4-HTTP, F6-A e F6-B na mesma árvore não commitada | difícil separar o que é de cada fase no histórico | separar em um commit por fase; mensagem sugerida no §11 |
| **F6B-P06** | **Sem teste de componente/tela** (não há frontend nesta fase) | regressão de contrato só é pega no backend | coberto quando B2 criar a tela |

---

## 9. Contenção — o que **não** mudou

| Área | Situação |
| --- | --- |
| `frontend/` | **nenhum** arquivo tocado |
| Motor de precificação (`PricingService`, `PricingMechanism`, `PricingHasher`, `PriceResult`, `PricingCodes`, `PricingException`) | **nenhuma** linha alterada (NC-1..NC-4 mutaram e restauraram; `diff` vazio) |
| `QuoteItemPriceSnapshotService` / `QuoteItemPriceSnapshot` | **intocados** |
| Schema (tabelas/colunas/índices) | **nenhuma** criação ou alteração nesta fase |
| `migrations-core` | **+1** arquivo (M-C), *data-only*, `down()` inerte |
| `migrations` histórico (87) | **intocado** |
| Seeders (`CoreModuleSeeder` e demais) | **intocados** |
| Permissões de custo (`commercial.configurations`, `commercial.cost_rules`) | **intocadas** |
| Dependências (`composer.json`/`package.json`) | **intocadas** |
| `PricingEngineTest`/`BusinessDomainLegacyRemovalTest` | alterados **como teste** (docblock/asserções), sem afrouxar nenhuma verificação |
| Banco `dev` | **não consultado** nesta rodada |
| Commit / push / deploy / build | **não executados** |

---

## 10. Evidências

`docs/reports/evidence/GRAF-COM-B1-F6-B-01/`:

| Arquivo | Conteúdo |
| --- | --- |
| `f6b-targeted.log` | seleção da fase — `OK (17 tests, 207 assertions)`, deprecações exibidas e **ausentes** |
| `f6b-baseline-feature-excluindo-novo.log` | `feature` sem o arquivo novo — `OK (417 tests, 7607 assertions)` |
| `f6b-regression.log` | motor + catálogo + superfície de custo — `OK (31 tests, 2380 assertions)` |
| `f6b-suites.log` + `f6b-suite-{unit,feature,full}.log` + `f6b-suite-summary.txt` | suíte oficial completa (`steps_failed=0 suite_exit=0`) |
| `f6b-lint.log` | `php -l` nos 10 arquivos |
| `f6b-nc1-permissao-update.log` … `f6b-nc4-delete-falso.log` | falhas observadas de cada mutante |
| `f6b-nc-summary.txt` | protocolo: SHA-256 antes/depois e `diff` vazio por arquivo |
| `f6b-pos-restauracao.log` | seleção da fase de volta a `OK (17 tests, 207 assertions)` |

Ferramenta de descoberta usada nesta fase: **`codegraph_explore`** (símbolos
`PricingPolicyController PricingPolicyService PricingHasher PricingPolicyPresenter`,
`Commercial/Routes/api.php`, `StorePricingPolicyRequest`), complementada por
leitura direta de `PricingPolicyHttpTest.php`, `PricingEngineTest.php`,
`StorePricingPolicyVersionRequest.php` e `infrastructure/tests/run-suites.sh`.

**[LIMITAÇÃO do índice]** o `codegraph_explore` reportou “*no covering tests
found*” para `PricingPolicyController`, `PricingPolicyService` e
`PricingPolicyPresenter` mesmo depois de `codegraph sync` → “*Already up to
date*”. O índice **não** enxerga `tests/Feature/PricingPolicyHttpTest.php`
(arquivo **untracked**); a cobertura real é a medida no §5/§6, não a indicação
do índice.

---

## 11. Declarações da fase

1. **Escopo respeitado.** Nenhum arquivo de `frontend/` foi tocado; nenhum
   arquivo do motor de precificação foi alterado (os quatro mutantes voltaram
   com SHA-256 idêntico); nenhuma dependência, seeder, configuração ou
   infraestrutura foi modificada.
2. **Schema.** Esta fase **não** cria, altera ou remove tabela, coluna ou
   índice. A única migration (**M-C**) é *data-only*, aditiva, idempotente, com
   `down()` inerte — o mesmo padrão da M-A/M-B do F3.
3. **Migrations executadas.** **Nenhuma** por esta fase fora do banco de testes
   da suíte. O banco **`dev` não foi consultado** nem migrado nesta rodada.
4. **Contenção de escrita.** Nenhum registro de negócio foi criado, alterado ou
   apagado fora da transação dos testes (que usam `DatabaseTransactions` e
   revertem).
5. **Contrato.** As cinco rotas, os envelopes e os códigos de erro seguem §5.7 e
   §11.1/§11.5. Onde o contrato não fixa um detalhe (F6B-P03), o comportamento
   foi travado por teste e a decisão ficou **declarada**, não presumida.
6. **Verificação.** Seleção da fase, linha de base, regressão direcionada, suíte
   oficial, lint e quatro controles negativos — todos medidos e registrados em
   log, com os números transcritos no §5/§6.
7. **Deprecações.** A seleção foi executada com `--display-phpunit-deprecations`
   e **não** emitiu nenhuma deprecação — nem do arquivo novo, nem do suporte.
8. **Commit.** **Não** houve `commit`, `push`, `deploy` ou `build`. Mensagem
   sugerida, quando a árvore for separada por fase (`F6B-P05`):
   `feat(commercial): expõe a política de precificação por HTTP (GRAF-COM-B1 F6-B)`.
9. **Fases não iniciadas.** **B2** (tela do gestor), **B3**, **F7** e a
   precificação por HTTP **não** foram iniciados; o efeito `add_stage` e os
   escopos de custo permanecem como estavam.

---

## 12. Veredito

**CONCLUÍDO (F6-B)** — a superfície HTTP de §5.7 está implementada e coberta:
`CB1-E12`…`CB1-E16` com **17 testes / 207 asserções** verdes, **+17/+207** de
delta exato sobre a suíte `feature`, suíte oficial em
`unit 36/474 · feature 434/7.814 · full 470/8.288` com `steps_failed=0
suite_exit=0`, lint limpo em 10 arquivos e **quatro** controles negativos
detectados com restauração provada por SHA-256.

**Ressalvas declaradas:** a superfície **não é operável pela tela** enquanto
B2/B3 não existirem (`F6B-P01`); a **M-C** ainda **não foi aplicada** fora do
banco de testes (`F6B-P02`); existe **um** `404` com `code` compartilhado entre
política e versão (`F6B-P03`); não há prova de **concorrência** na numeração de
versão (`F6B-P04`); a árvore carrega entregas anteriores **não commitadas**
(`F6B-P05`); e a ausência de campos do motor na resposta é garantia de
construção, não asserção (`F6B-O02`).

**STOP** — nenhuma aplicação em `dev`/homologação/produção, nenhum commit e
nenhuma fase seguinte iniciada.

