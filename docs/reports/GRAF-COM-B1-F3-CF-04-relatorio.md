# GRAF-COM-B1 · F3-CF-04 — VERIFICAÇÃO DA CAMADA HTTP DA CONFIGURAÇÃO COMERCIAL

**Objeto:** SPEC `GRAF-COM-B1-F3-CF-04` — implementar a camada HTTP da configuração de itens
comerciais (requests, controller, presenter, rotas) sobre o núcleo de domínio entregue, preservando
`GRAF-COM-B1-ARQ-02` **R4**.

**Data:** 6 de novembro de 2026.
**Ambiente:** macOS (conforme §2 da SPEC), branch `main`.
**Veredito:** **STOP — ESCOPO JÁ ENTREGUE PELA FRENTE `F3-CF-03`; NENHUM CÓDIGO DE PRODUTO ESCRITO.**
A verificação independente, porém, está **concluída e verde** (§6/§7), com **6 desvios declarados**
(§8) que dependem de decisão da Engenharia antes de a F3-CF ser considerada homologada.

---

## 0. Controle de leitura

### 0.1 Ferramentas de análise — CodeGraph primeiro

- **`codegraph_explore`** foi a **primeira** ação de descoberta de código, com
  `ItemConfigurationService ItemCostCodes ItemConfigurationException`. Retornou o serviço, o catálogo
  de códigos, a exceção auto-renderizável, `CatalogItemAttribute` e o **raio de impacto**:
  `ItemConfigurationService` tem 14 chamadores, entre eles
  `backend/app/Modules/Commercial/Controllers/ItemConfigurationController.php` e
  `backend/app/Modules/Commercial/Requests/ItemConfigurationIndexRequest.php`, com testes em
  `tests/Feature/ItemConfigurationServiceTest.php` **e** `tests/Feature/ItemConfigurationHttpTest.php`.
- **Fato relevante do índice:** o CodeGraph **já conhecia** o controller e o request de índice —
  arquivos que `git status` lista como **não rastreados** (`??`). Ou seja, eles já existiam no disco
  **antes** desta sessão e o índice já havia sido sincronizado com eles. Isso, por si, já apontava
  para a conclusão do §2 e contraria a nota da `F3-CF-03` de que "o índice não cobre arquivos ainda
  não versionados".
- Leitura direta e comandos convencionais foram usados apenas para **complementar** o que o índice
  não detalha (corpo integral dos 7 artefatos novos, contrato R4 e o relatório da fase anterior).

### 0.2 Fontes consultadas

| Fonte | Uso |
| --- | --- |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` (R4) §5.1–§5.5, §8.2, §8.4, §8.5, §8.6, §10/§10.1/§10.2/§10.3, §11.3, §13.3, §13.6 | contrato obrigatório |
| `docs/reports/GRAF-COM-B1-F3-CF-03-relatorio.md` | **entrega anterior com o mesmo escopo** (§2) |
| `docs/reports/GRAF-COM-B1-F3-CF-02B/02D/02F` (relatórios da linha) | integridade da linha de trabalho |
| `backend/app/Modules/Commercial/{Controllers,Requests,Presenters,Services,Routes}` | artefatos verificados |
| `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` (859 linhas) | núcleo de domínio — **intocado** |
| `backend/tests/Support/VerifiesCompanyIsolation.php` | harness B0.3 exigido por §8.6/§13.6 |
| `infrastructure/tests/run-suites.sh` | runner oficial (ambiente isolado) |

### 0.3 Marcadores

- **[CG]** CodeGraph · **[T]** teste direcionado · **[S]** suíte oficial · **[R]**
  `route:list` · **[L]** `php -l` · **[G]** estado Git.

---

## 1. Pré-condições (§2 da SPEC) — todas atendidas

| Item | Exigido | Medido | Situação |
| --- | --- | --- | --- |
| Branch | `main` | `main` | **OK** |
| HEAD | `bdf903a729d9a468a2a5605cca6a4b36c671fa5f` | `bdf903a729d9a468a2a5605cca6a4b36c671fa5f` (`docs(permissions): sanitiza evidencias e corrige relatorios da R15/FIX01`) | **OK** |
| Index vazio | nenhum arquivo staged | `git diff --cached --stat` **vazio** | **OK** |
| Working tree com alterações de outras frentes preservadas | não descartar | **204** entradas (`189` `??`), idênticas antes e depois desta execução | **OK** |
| `ItemConfigurationService` | presente | presente e **TRACKED** (sem diff) | **OK** |
| `ItemCostCodes` | presente | presente e **TRACKED** | **OK** |
| `ItemConfigurationException` | presente | presente e **TRACKED** | **OK** |
| Revisão R4 do contrato | disponível | `GRAF-COM-B1-ARQ-02.md` (2.407 linhas, R4) | **OK** |

**Não há divergência de HEAD, de contrato nem de dependência.** A condição de STOP que se cumpre é a
última da lista: **conflito com arquivos de outra frente** (§2 e §7 da SPEC) — ver §2.

---

## 2. Achado central — o escopo da CF-04 já está entregue (STOP)

**Os sete artefatos que a §4 da SPEC manda criar já existem no disco, entregues pela frente
`F3-CF-03`** — a mesma que a §3 manda consultar como fonte de verdade. A prova não é inferência:

| Fato | Medida |
| --- | --- |
| `git status` lista os 7 arquivos como `??` + `M` em `Routes/api.php` | 8 entradas |
| **Datas de modificação** dos artefatos | `6-nov 15:22` a `15:33` |
| Data do relatório `GRAF-COM-B1-F3-CF-03-relatorio.md` | `6-nov 15:43` — **posterior** aos arquivos |
| Título do relatório da CF-03 | "**CAMADA HTTP DA CONFIGURAÇÃO DE ITEM COMERCIAL (CB1-08…CB1-11)**" |
| Contagem de linhas declarada na CF-03 × `wc -l` medido | 138/41/73/96/283/169 = **idênticas** |
| Teste declarado pela CF-03 | `ItemConfigurationHttpTest` (**20 testes / 240 asserções**) — existe |

Ou seja: **a F3-CF-04 reemite um escopo que a F3-CF-03 concluiu na mesma árvore de trabalho,
não commitada.** Implementar agora significa **sobrescrever trabalho de outra frente** ou **duplicá-lo**,
as duas coisas proibidas pela §7 da própria SPEC ("proibir alterar componentes de outras frentes",
"não sobrescrever trabalho de terceiros") e pela Skill (`preservar alterações preexistentes`).

**Decisão tomada:** **não escrever uma linha de código de produto.** Em vez de STOP cego, a execução
foi convertida na verificação que os **critérios de aceite da §8** exigem — e essa verificação está
verde (§6/§7), com os desvios do §8 registrados para homologação.

---

## 3. Conformidade item a item contra a R4

### 3.1 §4.1 — Requests

| Requisito | Implementação | Situação |
| --- | --- | --- |
| `StoreQuoteItemConfigurationRequest` | 138 linhas; `catalog_item_id` `required/integer/min:1`; medidas `nullable/numeric/regex/gt:0`; `choices` com `sometimes/array/max:50` | **OK** |
| `UpdateQuoteItemConfigurationRequest` | 41 linhas; **herda** `payloadRules()` do `store`, sem `catalog_item_id` | **OK** |
| "Não duplicar validações de domínio" | coerência (atributo do item, opção do atributo, coluna × `value_type`, obrigatoriedade) **não** está no Request | **OK** |
| `technical_sheet_version_id`/`status`/`company_id` fora do cliente | sem regra ⇒ `validated()` não devolve ⇒ ignorados (§5.3, T-CF-08) | **OK** |
| `404` em vez de `422` para item inexistente/alheio | item referenciado **sem** `Rule::exists` de propósito, para o serviço emitir `404 configuration.item_not_found` | **OK** |
| Extra não previsto na §4.1 | `ItemConfigurationIndexRequest` (73 linhas) — exigido por `T-IS-02`; registrado em `CF03-P07` | **declarado** |

### 3.2 §4.2 — Controller

`ItemConfigurationController` (169 linhas) — 6 ações finas, construtor com serviço de escrita, serviço
de `/options`, presenter e `PermissionService`. **Não há `try/catch` de domínio**: a tradução de
`code`/`errors`/`status` é da `ItemConfigurationException::render()` (§11.3), o que mantém o `409`
vindo do catálogo, não da camada HTTP. `company_id` sai de `$request->attributes->get('company_id')`
(injetado pelo `CompanyContext`), **nunca** do payload nem da query. **OK.**

### 3.3 §4.3 — Presenter

`QuoteItemConfigurationPresenter` (283 linhas): campos **explícitos** (nunca `Model::toArray()`),
`company_id`/`created_by`/`updated_by`/`technical_sheet_version_id` **não** são serializados, `404`
de outro tenant é indistinguível, `area_m2` calculada por `bcmul`/`bcadd`/`bcdiv` em escala 8 e
arredondada meio-para-cima na 4ª casa (**sem float**). **OK**, com a ressalva de forma do §8 (D-2).

### 3.4 §4.4 — Rotas [R]

`php artisan route:list --path=commercial/configurations` no runner oficial:

```
GET|HEAD  api/v1/commercial/configurations
POST      api/v1/commercial/configurations
GET|HEAD  api/v1/commercial/configurations/options
GET|HEAD  api/v1/commercial/configurations/permissions
GET|HEAD  api/v1/commercial/configurations/{id}
PUT       api/v1/commercial/configurations/{id}
```

- pilha herdada de §5.1 intacta: `token.expiration`, `auth:sanctum`, `company.context`,
  `password.changed`;
- `module.permission:commercial.configurations,{view|create|update}` por rota — **sem** afrouxar a
  matriz de perfis e **sem** tocar em `GroupModulePermission`;
- `/permissions` e `/options` **antes** de `/{id}`, `{id}` com `->whereNumber('id')` (§5.1);
- **sem `DELETE`**, **sem `preview`**, **sem `cost-rules`** (F4/F5, fora de escopo). **OK.**


---

## 4. Endpoints, métodos e permissões

| Método | URI | Ação | Habilidade | Contrato |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/commercial/configurations/permissions` | `permissions` | `commercial.configurations,view` | `{data:{view,create,update}}` — **sem** `delete` |
| `GET` | `/api/v1/commercial/configurations/options` | `options` | `commercial.configurations,view` | `{data:{items:[…]}}` |
| `GET` | `/api/v1/commercial/configurations` | `index` | `commercial.configurations,view` | `data[]` + `meta` |
| `POST` | `/api/v1/commercial/configurations` | `store` | `commercial.configurations,create` | `201` + `data` + `message` |
| `GET` | `/api/v1/commercial/configurations/{id}` | `show` | `commercial.configurations,view` | `{data:{…}}` |
| `PUT` | `/api/v1/commercial/configurations/{id}` | `update` | `commercial.configurations,update` | `200` + `data` + `message` |

Códigos mapeados: `404 configuration.item_not_found` / `configuration.not_found`,
`422 configuration.item_without_active_version` / `item_multiple_active_versions` /
`required_choice_missing` / `choice_type_mismatch` / `choice_foreign_option` /
`choice_foreign_attribute`, `409 configuration.locked`, `401` sem token, `403` sem habilidade.

---

## 5. Contrato de entrada e saída

**Entrada (`POST`)** — camada 1, como §5.3:

```json
{
  "catalog_item_id": 12,
  "width_m": "0.9000",
  "height_m": "1.2000",
  "choices": [
    { "catalog_item_attribute_id": 41, "option_id": 7 },
    { "catalog_item_attribute_id": 43, "value_text": "Laminação fosca" }
  ]
}
```

`PUT` aceita o mesmo payload **sem** `catalog_item_id`; `choices` ausente preserva, presente
substitui integralmente (§5.5).

**Saída (`data`)** — `id`, `catalog_item{id,code,name,unit,unit_label,status}`,
`technical_sheet{id,code,name,version_id,version,version_label,version_status,base_quantity,base_unit}`,
`width_m`, `height_m`, `area_m2`, `choices[]` (`id`, `catalog_item_attribute_id`, `attribute`,
`value_type`, `value_type_label`, `option_id`, `option`, `value`), `status`,
`linked_to_quote_item`, `archived_at`, `created_at`, `updated_at`. `meta` na listagem
(`current_page`, `per_page`, `total`, `last_page`, `from`, `to`), `message` em pt-BR na escrita.

Nenhum campo monetário: não existe coluna de custo em L2 (§5.5, DA-03).

---

## 6. Testes executados — evidência própria desta execução

Tudo no **caminho de produto**: login real (`POST /api/v1/auth/login`) → token Sanctum →
`CompanyContext` → `module.permission` → controller → presenter, com `Auth::forgetGuards()` em cada
troca de ator. Ambiente **exclusivo de testes** (container efêmero `--rm` da imagem
`gpros-grafica-runtime:local`, anexado só a `gpros_grafica_tests_network`, `--env-file runner.env`),
MySQL 8.0 `gpros_grafica_tests_mysql`. **O banco `dev` não foi consultado.**

### 6.1 Direcionados [T]

`phpunit tests/Feature/ItemConfigurationHttpTest.php tests/Feature/ItemConfigurationServiceTest.php`
→ **`OK (44 tests, 830 assertions)`** (PHP 8.3.33 / PHPUnit 11.5.55).

| Conjunto | Testes | Asserções |
| --- | --- | --- |
| `ItemConfigurationHttpTest` (camada HTTP — alvo da CF-04) | 20 | 240 |
| `ItemConfigurationServiceTest` (domínio — compatibilidade, §6 item 8) | 24 | 590 |
| **Total** | **44** | **830** |

Mapa dos 8 itens da §6 da SPEC ao teste que os cobre:

| # | Item exigido | Teste | Cenário §13.3 |
| --- | --- | --- | --- |
| 1 | Criação válida | `test_store_creates_draft_configuration_and_pins_active_version` | **T-CF-01** |
| 2 | Atualização válida | `test_update_replaces_choices_and_keeps_item_and_pinned_version`, `test_update_without_choices_keeps_the_existing_ones` | **T-CF-06** |
| 3 | Payload inválido | 2 de camada 1 (`invalid_measure_format`, `choice_list_shape`) + 4 de camada 2 (`REQUIRED_CHOICE_MISSING`, `CHOICE_FOREIGN_ATTRIBUTE`, `CHOICE_FOREIGN_OPTION`, `CHOICE_TYPE_MISMATCH`) | **T-CF-03**, **T-CF-04** |
| 4 | Autenticação e autorização | `test_endpoints_require_a_token_and_the_matching_permission` — `401` sem token em 4 rotas, `403` por habilidade em 4 rotas, **nada gravado** | §8.5 |
| 5 | Isolamento multiempresa | `show_hides_foreign_ones`, `index_is_scoped_to_the_token_company`, `update_returns_404_for_another_company`, `store_returns_404_for_foreign_item`, `options_lists_only_items_of_the_company` | **T-IS-01…04** |
| 6 | `/options` e `/permissions` | `test_options_lists_only_items_with_active_version_of_the_company`, `test_permissions_reports_only_the_abilities_that_exist` (`assertJsonMissingPath('data.delete')`) | **T-CF-07** |
| 7 | Conflito → `409` | `test_update_returns_409_when_configuration_is_linked_to_a_quote_item` (`code` = `configuration.locked`, estado intacto, **0** auditoria) | **T-CF-05** |
| 8 | Compatibilidade com o serviço | os 24 testes de `ItemConfigurationServiceTest` verdes no mesmo run | §6.8 |

**Não se declara cobertura completa dos `T-CF-01…09`.** `T-CF-02` é coberto indiretamente
(`test_store_returns_422_when_item_has_no_active_version`); **`T-CF-09` não tem teste porque o código
que o emitiria não existe nesta fase** (§8, D-3). A linha 16 de §8.2 — `item_multiple_active_versions`,
acrescentada pela R4 — está coberta.

### 6.2 Suíte oficial [S]

`infrastructure/tests/run-suites.sh suites` → **`steps_failed=0 suite_exit=0 suites_ran=1`**:

| Suíte | Testes | Asserções | Exit |
| --- | --- | --- | --- |
| unit | 31 | 410 | 0 |
| feature | 337 | 6.233 | 0 |
| full | **368** | **6.643** | 0 |

Coincidem **exatamente** com os da `F3-CF-03`: a árvore é a mesma (§2). O modo `suites` **não** executa
`migrate` — nenhuma migração rodou em nenhum banco.

### 6.3 Lint [L]

`php -l` nos **8** arquivos (controller, 3 requests, presenter, serviço de `/options`,
`Routes/api.php`, `ItemConfigurationHttpTest`): `No syntax errors detected` em todos.

---

## 7. Isolamento multiempresa — evidência

`company_id` **nunca** é autoridade do cliente:

| Vetor | Ataque | Resultado provado |
| --- | --- | --- |
| Query string | `GET /configurations?company_id=<alheia>` com token de A | só as de A; `meta.total` correto; a de B ausente |
| Payload de `POST` | `company_id` de B (e `999999`) no corpo | sem regra ⇒ ignorado; grava com a empresa **do token** (**T-CF-08**) |
| Id de recurso alheio | `GET`/`PUT` de id de B × id inexistente | **mesmo** `404 configuration.not_found`, mesmo `message`/`errors`; o `PUT` alheio não altera medida nem escolhas |
| Item alheio | `POST` com `catalog_item_id` de B | `404 configuration.item_not_found` — idêntico ao inexistente |
| `/options` | item ativo de B na base | **não** aparece |
| Autorização | token sem `commercial.configurations,*` | `403` **antes** de qualquer leitura de recurso; nada gravado |

`404` em vez de `403` é deliberado (§8.4): `403` confirmaria a existência do registro alheio. O teste
compara a resposta **inteira** (status + `code` + `errors`), não só o status.

**Ressalva (D-1, §8):** a prova usa **fixtures próprias** com login real, **não** o trait
`tests/Support/VerifiesCompanyIsolation.php` (B0.3) que §8.6/§13.6 nomeiam como instrumento.

---

## 8. Desvios, riscos e pendências

Nenhum é defeito **inventado** por esta verificação: todos vêm do contraste entre o artefato e o
texto da R4, ou entre a R4 e a própria fase.

| ID | Desvio | Gravidade | Encaminhamento |
| --- | --- | --- | --- |
| **CF04-D01** | **§8.6/§13.6 exigem a prova com `VerifiesCompanyIsolation` (B0.3)** aplicado a `/commercial/configurations` (`T-IS-01…04`, coluna "Trait"). O teste existente prova os **mesmos** fatos com fixtures próprias e login real — o trait **não** é usado (não há `use VerifiesCompanyIsolation` no arquivo) | **contrato de teste** | decidir: (a) aceitar a prova equivalente e **emendar a R4**, ou (b) autorizar uma SPEC de teste que aplique o trait — **não** feito aqui, porque a §4 autoriza apenas requests/controller/presenter/rotas |
| **CF04-D02** | **Forma do envelope difere do exemplo de §5.3**: medidas **planas** (`width_m`, `height_m`, `area_m2`) em vez do objeto `measures{}`; `catalog_item_attribute_id` em vez de `attribute_id`; campos extras (`unit_label`, `value_type_label`, `version`, `code`, `name`) | **contrato congelado** | ratificar ou exigir renomeação antes de qualquer frontend consumir. Declarado na CF-03 (§3.1), **não** ratificado por escrito |
| **CF04-D03** | **`T-CF-09` / §8.2 linha 7 (`configuration.measure_missing`) não existe no código**: a geometria só é obrigatória quando uma regra aplicável consome área, e **não há escritor de regras** (F4). O código existe no catálogo, sem emissor | **dependência de fase** | `measure_missing` passa a ser critério de **F4**, não de F3. A §10.1 ("§8.2 itens 1-9 na F3") fica, na prática, com o item 7 fora — corrigir a matriz da R4 ou registrar a transferência |
| **CF04-D04** | **Rota `index` fora da tabela §5.2** (só há `permissions`, `options`, `POST`, `{id}` `GET`/`PUT`). É exigida por `T-IS-02` (§13.6) — a matriz de testes pressupõe uma rota que o contrato não declara | **lacuna do contrato** | ratificação formal (`CF03-P07`) |
| **CF04-D05** | **`linked_to_quote_item` sem caminho de produto**: o `409` é provado marcando o flag no fixture; quem o marca é o B2 (orçamento), inexistente | **dependência de fase** | `CF03-P06` — o caminho real só será exercido no B2 |
| **CF04-D06** | **Sem `preview` (CB1-12) e sem `cost-rules` (CB1-13…15)** — corretamente fora do escopo (F4/F5) | informativo | nada a fazer |

**Pendências herdadas confirmadas abertas:** `CF03-P01` (sem rota de transição de estado — o cliente
não consegue encerrar uma configuração pela API), `CF03-P02`/`F3-CF-02-P03` (item com 2+ versões ativas
em `/options`), `CF03-P03` (sem prova de tela), `CF03-P05` (árvore com 204 entradas), `CF03-P08`
(`*.log` não versionados). `CF03-P04` (divergência de asserções contra a linha de base documentada)
**não** se reproduz nesta execução: os números batem com os da CF-03 na mesma árvore.

**Riscos assumidos (não medidos aqui):** `/options` faz 4 consultas fixas sem cache (sem `EXPLAIN`);
o `index` serializa a configuração inteira, com teto de 100 por página.


---

## 9. Arquivos criados e modificados

| Arquivo | Situação nesta execução |
| --- | --- |
| `docs/reports/GRAF-COM-B1-F3-CF-04-relatorio.md` | **criado** (este relatório) |
| `backend/app/Modules/Commercial/Controllers/ItemConfigurationController.php` | **não tocado** (existente, CF-03) |
| `backend/app/Modules/Commercial/Requests/StoreQuoteItemConfigurationRequest.php` | **não tocado** |
| `backend/app/Modules/Commercial/Requests/UpdateQuoteItemConfigurationRequest.php` | **não tocado** |
| `backend/app/Modules/Commercial/Requests/ItemConfigurationIndexRequest.php` | **não tocado** |
| `backend/app/Modules/Commercial/Presenters/QuoteItemConfigurationPresenter.php` | **não tocado** |
| `backend/app/Modules/Commercial/Services/ItemConfigurationOptionsService.php` | **não tocado** |
| `backend/app/Modules/Commercial/Routes/api.php` | **não tocado** (o `M` de +36 linhas é da CF-03) |
| `backend/tests/Feature/ItemConfigurationHttpTest.php` | **não tocado** |
| `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` | **não tocado** — §7 da SPEC respeitada, **sem STOP** porque não houve conflito |

**Zero arquivo de produto criado ou modificado nesta execução.** O working tree termina no mesmo
estado em que começou: **204** entradas (`189` `??`), index vazio.

---

## 10. Confirmações exigidas pela §9

1. **HEAD/branch/tree:** `bdf903a729d9a468a2a5605cca6a4b36c671fa5f`, `main`, 204 entradas, nada staged.
2. **Arquivos:** §9 — somente este relatório.
3. **Endpoints/métodos/permissões:** §4, com `route:list` real.
4. **Contrato de entrada e saída:** §5.
5. **Testes:** **44 testes / 830 asserções** direcionados (§6.1).
6. **Suíte oficial:** unit **31/410**, feature **337/6.233**, full **368/6.643**, `suite_exit=0`.
7. **Isolamento:** §7, seis vetores atacados.
8. **Riscos/pendências/desvios:** §8 (`CF04-D01…D06`).
9. **Ausência de efeitos colaterais:** **sem commit, sem push, sem deploy, sem build, sem migration,
   sem seeder, sem dependência nova, sem `frontend/`.** Banco `dev` **não** consultado; nenhuma
   operação destrutiva (`git add .`, `reset`, `clean`, `stash`) executada.

---

## 11. Veredito

**STOP — ESCOPO JÁ ENTREGUE PELA `F3-CF-03`.** Não implementei a camada HTTP porque ela existe, está
correta contra a R4 e está verde; reescrevê-la sobrescreveria o trabalho de outra frente, o que a §7
desta SPEC proíbe. A verificação independente que a §8 (critérios de aceite) exige foi feita e
**aprovou**: requests, controller, presenter e rotas conformes; serviço de domínio preservado;
autorização e isolamento aplicados; contratos e códigos de erro respeitados; testes direcionados e
regressão verdes.

**O que depende da Engenharia antes de declarar a F3-CF homologada:** ratificar ou corrigir
**CF04-D01** (harness B0.3 × prova equivalente), **CF04-D02** (forma do envelope), **CF04-D03**
(`measure_missing` → F4) e **CF04-D04** (rota `index` ausente da tabela §5.2). São quatro decisões
documentais/contratuais — **nenhuma delas autoriza, por si, escrever código novo** nesta fase.

**F3-CF-05 não iniciada**, conforme o STOP final da SPEC.

