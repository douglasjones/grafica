# GRAF-COM-B1 · F3-CF-03 — CAMADA HTTP DA CONFIGURAÇÃO DE ITEM COMERCIAL (CB1-08…CB1-11)

**Objeto:** entregar a **camada HTTP** da configuração de item comercial prevista em
`GRAF-COM-B1-ARQ-02` **R4** (§5.1, §5.2, §5.3, §5.5, §8.1, §8.6, §11.3) sobre o núcleo de
domínio já entregue e corrigido (`F3-CF-02B` / `F3-CF-02D`, `ItemConfigurationService`):
`*Request` de camada 1, controller fino, presenter, rotas com permissão própria
(`commercial.configurations`, D-B1-07) e o serviço de leitura de `/options`.

**Fora do escopo (não iniciado):** F4 (regras de custo / `CostRuleValidator`), precificação (F6),
qualquer tela de `frontend/`, migration, seeder, dependência nova, `DELETE`/transição de estado.

**Data:** 6 de novembro de 2026.
**Veredito:** **F3-CF-03 CONCLUÍDA — AGUARDANDO HOMOLOGAÇÃO** (§11).

---

## 0. Controle de leitura

### 0.1 Fontes consultadas

| Fonte | Uso |
| --- | --- |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` (R4) §5.1–§5.5, §8.1, §8.6, §11.1, §11.3 | contrato obrigatório (rotas, envelope, códigos, camadas) |
| `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` | autoridade de escrita consumida **sem alteração** |
| `backend/app/Modules/Commercial/Support/ItemCostCodes.php` | catálogo único dos `configuration.*` (§11.1) |
| `backend/app/Modules/Commercial/Support/ItemConfigurationException.php` | auto-renderização `code` + `errors` + status |
| `backend/app/Modules/Commercial/Controllers/CatalogItemController.php` + `Routes/api.php` | padrão de controller fino, permissão por habilidade e ordem de rotas |
| `backend/tests/Feature/ItemConfigurationServiceTest.php` (1.986 linhas) | fixtures de domínio espelhadas no teste HTTP |
| `backend/app/Modules/Auth/Middleware/CompanyContext.php` | origem de `company_id` (token, nunca payload/query) |

### 0.2 Marcadores de verificação

- **`[T]`** teste automatizado — `backend/tests/Feature/ItemConfigurationHttpTest.php`
  (**20 testes / 240 asserções**), no **caminho de produto** (login real → token Sanctum →
  `CompanyContext` → `module.permission` → controller → presenter);
- **`[S]`** suíte oficial `infrastructure/tests/run-suites.sh suites` (§6.4);
- **`[NC]`** controle negativo por mutação de código de produto (**3/3**, §7);
- **`[H]`** prova de restauração por `sha256` + `diff` (§7.2);
- **`[R]`** `php artisan route:list --path=commercial/configurations` (§2.2);
- **`[G]`** estado Git (`git log -1`, `git status --porcelain`) (§9).

### 0.3 Ferramentas de análise

- **CodeGraph** — consultado no início da linha de trabalho para mapear
  `ItemConfigurationService`, `ItemCostCodes`, `ItemConfigurationException` e o par
  `CatalogItemController`/`Routes/api.php` (padrão de controller fino e de middleware). O índice
  **não cobre** arquivos ainda não versionados (`git status` os lista como `??`), então a
  varredura dos seis arquivos novos foi feita por leitura direta do arquivo inteiro — o
  complemento previsto no protocolo.
- **PHPUnit 11.5.55 / PHP 8.3.33** em `gpros-grafica-runtime:local` (container efêmero `--rm`,
  anexado só à rede de testes, com as mesmas montagens e o mesmo `runner.env` do runner oficial);
- **MySQL 8.0 exclusivo de testes** (`gpros_grafica_tests_mysql`); o banco `dev` **não** foi
  consultado.

---

## 1. Escopo entregue

| Camada | Artefato | Papel |
| --- | --- | --- |
| **L1 — transporte** | `StoreQuoteItemConfigurationRequest` (138 linhas) | presença, tipo, formato decimal, faixa; nada que o serviço já decida |
| **L1 — transporte** | `UpdateQuoteItemConfigurationRequest` (41 linhas) | herda as regras do `store` **sem** `catalog_item_id` (imutável) |
| **L1 — transporte** | `ItemConfigurationIndexRequest` (73 linhas) | filtros `catalog_item_id`/`status`, `page`/`per_page ≤ 100` |
| **Leitura** | `ItemConfigurationOptionsService` (96 linhas) | modelo de leitura de `/options`; **somente leitura**, 4 consultas fixas |
| **Apresentação** | `QuoteItemConfigurationPresenter` (283 linhas) | envelope de §11.3 (`data`, `meta`, `message`) e normalização decimal |
| **Transporte** | `ItemConfigurationController` (169 linhas) | 6 ações finas; **sem** `try/catch` de domínio |
| **Rotas** | `backend/app/Modules/Commercial/Routes/api.php` (**+36 linhas**) | `api/v1/commercial/configurations`, permissão por habilidade |

O núcleo de domínio **não foi tocado**: `ItemConfigurationService` permanece com as 859 linhas de
`F3-CF-02D` e as 24 provas de `ItemConfigurationServiceTest` continuam verdes (§6.3).

---

## 2. Endpoints e permissões

### 2.1 Tabela de rotas

| Método | URI | Ação | Habilidade exigida |
| --- | --- | --- | --- |
| `GET` | `/api/v1/commercial/configurations/permissions` | `permissions` | `commercial.configurations,view` |
| `GET` | `/api/v1/commercial/configurations/options` | `options` | `commercial.configurations,view` |
| `GET` | `/api/v1/commercial/configurations` | `index` | `commercial.configurations,view` |
| `POST` | `/api/v1/commercial/configurations` | `store` | `commercial.configurations,create` |
| `GET` | `/api/v1/commercial/configurations/{id}` | `show` | `commercial.configurations,view` |
| `PUT` | `/api/v1/commercial/configurations/{id}` | `update` | `commercial.configurations,update` |

**Não existe `DELETE`.** §5.1 fecha a convenção em "sem exclusão"; o encerramento de uma
configuração é **transição de estado** (`archive`, já no serviço), e a rota de transição não é
desta fase — inventá-la aqui seria abrir contrato sem SPEC.

### 2.2 Cadeia de middleware `[R]`

`php artisan route:list --path=commercial/configurations` devolve **6 rotas**
(`cf03-route-list.log`); a cadeia declarada no grupo (`git diff` de `Routes/api.php`) é:

```
api → App\Http\Middleware\EnsureTokenNotExpired → auth:sanctum → CompanyContext
    → App\Http\Middleware\EnsurePasswordChanged → EnsureModulePermission:commercial.configurations,<habilidade>
```

Dois detalhes que a ordem de declaração sustenta:

1. **`/permissions` e `/options` antes de `/{id}`** — sem isso `permissions` seria lido como
   identificador;
2. **`{id}` com `whereNumber('id')`** — um `GET /configurations/abc` não entra na rota de detalhe;
   cai em `404` de rota, não em `500` de cast.

O `401` (sem token) e o `403` (sem habilidade) são resolvidos **antes** de qualquer consulta de
recurso, o que é o que `[T]` prova em `test_endpoints_require_a_token_and_the_matching_permission`:
as rotas devolvem `401` sem token e `403` com token de perfil sem as habilidades — inclusive no caso
de `PUT /configurations/1`, cujo identificador pode nem existir: a recusa chega antes de qualquer
leitura do registro.

---

## 3. Contratos

### 3.1 `POST /configurations` — 201

Payload aceito (camada 1):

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

- `width_m`/`height_m`: `nullable`, `numeric`, `^\d{1,6}(\.\d{1,4})?$`, `gt:0` — o `numeric`
  **precede** o `gt:0` de propósito: sem regra da família numérica o `gt` do Laravel mede
  `mb_strlen` e `"0"` (1 caractere) passaria como maior que zero;
- `choices`: no máximo `MAX_CHOICES = 50` (um por atributo, com folga); `option_id` e
  `catalog_attribute_option_id` são aceitos nas duas grafias que o serviço entende (§5.3);
- **`technical_sheet_version_id`, `status`, `linked_to_quote_item` e `company_id` não têm regra** —
  logo `validated()` não os devolve e o valor enviado é **ignorado, nunca aceito**. A versão ativa
  é derivada no servidor (§5.3, D-B1-09), o estado nasce `draft`, o vínculo com orçamento é do B2 e
  a empresa vem do `CompanyContext`.

Resposta: envelope de §11.3 com `data` (id, `catalog_item`, `technical_sheet` pinada com
`version_id`/`version_label`/`version_status`, `width_m`, `height_m`, `area_m2`, `choices[]`,
`status`, `linked_to_quote_item`, timestamps) e `message` pt-BR.

### 3.2 `PUT /configurations/{id}` — 200

- regras **herdadas** de `StoreQuoteItemConfigurationRequest::payloadRules()` — sem
  `catalog_item_id`. Duas listas paralelas divergiriam na primeira alteração;
- `catalog_item_id` enviado é **ignorado** (sem regra → nunca chega ao serviço): trocar item ou
  versão é criar outra configuração (§5.5, T-CF-06);
- `choices` quando **ausente** preserva as escolhas existentes; quando **presente**, substitui
  integralmente (§5.5);
- `409 configuration.locked` quando `linked_to_quote_item` é verdadeiro; `422` (sem `code` de
  §11.1, com `errors.status`) quando o estado não é `draft`; `404 configuration.not_found`
  indistinguível para configuração de outra empresa.

### 3.3 `GET /configurations` — 200 com `meta`

`data[]` + `meta{current_page, per_page, total, last_page, from, to}`. Filtros `catalog_item_id` e
`status` (`draft|ready|archived`), paginação com `per_page ≤ 100`. **Não há filtro por empresa**: o
escopo vem do `CompanyContext` e `company_id` na query é ignorado (T-IS-02) — provado por `[T]` e
pelo `[NC-1]` (§7.1), que quebra exatamente essa asserção quando o controller passa a confiar no
cliente.

### 3.4 `GET /configurations/{id}` — 200 ou 404

Configuração de outra empresa é **indistinguível** de inexistente: `404 configuration.not_found`,
mesmo `message` e mesmo `errors`, sem citar qualquer dado do outro tenant (§8.2 linha 8, §8.4).

### 3.5 `GET /configurations/options` — 200

Lista **o que pode ser configurado**: item ativo **da empresa** com ficha técnica de versão ativa.

| Situação do item | Aparece? | `technical_sheet` | `active_versions_count` |
| --- | --- | --- | --- |
| 1 versão ativa | sim | objeto da ficha/versão | `1` |
| 2+ versões ativas | sim | `null` (**não elege**) | `2+` |
| 0 versões ativas | **não** | — | — |
| inativo ou de outra empresa | **não** | — | — |

Atributos ordenados por `position, id`, com as opções aninhadas na mesma ordem; atributo sem opção
sai com `options: []`. A escolha de **não** eleger versão para item ambíguo é deliberada: quem
recusa a criação é o serviço (`422 configuration.item_multiple_active_versions`, §8.2 linha 16). A
política de exibição para item ambíguo segue a pendência aberta `F3-CF-02-P03`, aqui **travada em
teste** em vez de decidida na tela.

### 3.6 `GET /configurations/permissions` — 200

`{"data": {"view": bool, "create": bool, "update": bool}}` — **sem `delete`**: não há operação de
exclusão em L2 (§5.1), e anunciar a habilidade seria prometer uma ação impossível. Quem autoriza de
fato é o middleware; esta rota existe para a tela esconder o que não pode ser feito. `[NC-2]` (§7.1)
mostra que a asserção pega o `delete` se ele voltar.

---

## 4. Decisões de transporte que o teste trava

| # | Decisão | Por que | Prova |
| --- | --- | --- | --- |
| D1 | Validação em **duas camadas**: L1 recusa forma (sem `code`), L2 recusa coerência (com `code`) | duplicar regra criaria duas mensagens para o mesmo defeito (§8.1) | `[T]` `test_store_rejects_invalid_measure_format_in_layer_one` × `test_store_rejects_missing_required_choice` |
| D2 | Item inexistente **não** é `Rule::exists` | `422` de `exists` revelaria existência alheia; §8.2 linha 1 exige `404 configuration.item_not_found` para os dois casos | `[T]` `test_store_returns_404_for_unknown_or_foreign_item` |
| D3 | Controller **sem** `try/catch` de domínio | `ItemConfigurationException` já carrega `code`+`errors`+status (§11.3) e se renderiza sozinha | `[NC-3]` (§7.1): achatar o mapa muda o status observado |
| D4 | `409` é **conflito de estado**, não `422` | o cliente precisa parar de tentar, não corrigir payload | `[T]` `test_update_returns_409_when_configuration_is_linked_to_a_quote_item` |
| D5 | `PUT` **ignora** `catalog_item_id` em vez de recusar | não há regra em §8.2 para "campo imutável enviado"; recusar seria inventar validação | `[T]` `test_update_replaces_choices_and_keeps_item_and_pinned_version` |
| D6 | `/options` **não** elege versão para item ambíguo | adivinhar mudaria o custo de todos os orçamentos do item | `[T]` `test_options_lists_only_items_with_active_version_of_the_company` |

### 4.1 Envelope de erro

- **L1** — `422` no formato Laravel (`message` + `errors.<campo>`), **sem** `code` de §11.1: é erro
  de forma, não de domínio;
- **L2** — `{message, code, errors}` com `code` do catálogo `ItemCostCodes`
  (`configuration.item_not_found`, `configuration.item_without_active_version`,
  `configuration.item_multiple_active_versions`, `configuration.required_choice_missing`,
  `configuration.choice_type_mismatch`, `configuration.choice_foreign_option`,
  `configuration.choice_foreign_attribute`, `configuration.not_found`, `configuration.locked`) e
  status conforme `ItemCostCodes::STATUSES` (404/409/422). O teste referencia as **constantes**, não
  as strings: renomear um código quebra o teste, e é isso que se quer.

---

## 5. Arquivos

### 5.1 Produto (7 arquivos — 6 novos, 1 alterado)

| Arquivo | Linhas | Ação |
| --- | --- | --- |
| `backend/app/Modules/Commercial/Controllers/ItemConfigurationController.php` | 169 | novo |
| `backend/app/Modules/Commercial/Presenters/QuoteItemConfigurationPresenter.php` | 283 | novo |
| `backend/app/Modules/Commercial/Services/ItemConfigurationOptionsService.php` | 96 | novo |
| `backend/app/Modules/Commercial/Requests/StoreQuoteItemConfigurationRequest.php` | 138 | novo |
| `backend/app/Modules/Commercial/Requests/UpdateQuoteItemConfigurationRequest.php` | 41 | novo |
| `backend/app/Modules/Commercial/Requests/ItemConfigurationIndexRequest.php` | 73 | novo |
| `backend/app/Modules/Commercial/Routes/api.php` | +36 | alterado (`M`) |

### 5.2 Teste e documentação

| Arquivo | Linhas | Ação |
| --- | --- | --- |
| `backend/tests/Feature/ItemConfigurationHttpTest.php` | 1.252 | novo (20 testes) |
| `docs/reports/GRAF-COM-B1-F3-CF-03-relatorio.md` | este documento | novo |
| `docs/reports/evidence/GRAF-COM-B1-F3-CF-03/` | 10 `.log` + 1 resumo `.txt` | novo |

**Nenhum** outro arquivo foi criado, alterado ou removido: o domínio (`ItemConfigurationService`,
`ItemConfigurationException`, `ItemCostCodes`, models, migrations), os demais módulos, `frontend/`,
`composer.json`/`package.json`, seeders e configuração estão no estado em que `F3-CF-02D` os deixou.

---

## 6. Testes

### 6.1 `ItemConfigurationHttpTest` — 20 testes / 240 asserções

Todos no **caminho de produto**: token obtido por **login real** (`POST /api/v1/auth/login`), porque
`CompanyContext` lê `company_id` do token — token sintético (`actingAs`) não exercitaria a origem
real do escopo. Cada troca de ator chama `Auth::forgetGuards()`: sem isso o `RequestGuard` guarda o
último usuário resolvido e um teste de isolamento pode passar por engano.

| Grupo | Testes |
| --- | --- |
| **Criação (4)** | `test_store_creates_draft_configuration_and_pins_active_version`, `test_store_returns_404_for_unknown_or_foreign_item`, `test_store_returns_422_when_item_has_no_active_version`, `test_store_returns_422_when_item_has_multiple_active_versions` |
| **Camada 1 — forma (2)** | `test_store_rejects_invalid_measure_format_in_layer_one`, `test_store_rejects_choice_list_shape_in_layer_one` |
| **Camada 2 — coerência (4)** | `test_store_rejects_missing_required_choice` (`REQUIRED_CHOICE_MISSING`), `test_store_rejects_attribute_that_is_not_from_the_item` (`CHOICE_FOREIGN_ATTRIBUTE`), `test_store_rejects_option_that_belongs_to_another_attribute` (`CHOICE_FOREIGN_OPTION`), `test_store_rejects_value_column_that_does_not_match_attribute_type` (`CHOICE_TYPE_MISMATCH`) |
| **Leitura (1)** | `test_show_returns_configuration_and_hides_foreign_ones` |
| **Atualização (5)** | `test_update_replaces_choices_and_keeps_item_and_pinned_version`, `test_update_without_choices_keeps_the_existing_ones`, `test_update_returns_409_when_configuration_is_linked_to_a_quote_item`, `test_update_returns_422_when_configuration_is_not_a_draft`, `test_update_returns_404_for_configuration_of_another_company` |
| **Listagem (1)** | `test_index_is_scoped_to_the_token_company_and_applies_filters` |
| **Contratos auxiliares (2)** | `test_options_lists_only_items_with_active_version_of_the_company`, `test_permissions_reports_only_the_abilities_that_exist` |
| **Autorização (1)** | `test_endpoints_require_a_token_and_the_matching_permission` |

Cada teste afirma **status + corpo + estado persistido**: por exemplo, `test_update_returns_409...`
confere o `code` (`configuration.locked`), que a configuração **não** mudou (`choices` e `updated_at`
intactos) e que a auditoria **não** registrou `AUDIT_UPDATED` (§6.2).

### 6.2 Defeito do próprio teste corrigido na fase

A primeira execução (`cf03-http-run1-falha-auditoria.log`) falhou **em um teste**, e a falha era do
teste, não do produto: a asserção esperava **1** linha `AUDIT_UPDATED` para o `PUT` recusado com
`409`. O comportamento real — e correto — é **0**: o serviço recusa **antes** de abrir transação,
logo nada é auditado. A asserção foi corrigida para exigir **0** e para referenciar
`ItemConfigurationService::AUDIT_UPDATED` em vez da string, de modo que renomear a constante quebre o
teste em vez de passá-lo em silêncio. Segunda execução (`cf03-http-run2-verde.log`):
`OK (20 tests, 240 assertions)`.

### 6.3 Regressão direcionada — 68 testes / 1.071 asserções

`ItemConfigurationHttpTest` + `ItemConfigurationServiceTest` (o domínio, 24 testes) + `CatalogModuleTest`
(o item de catálogo que a configuração referencia), antes e depois dos controles negativos:
`OK (68 tests, 1071 assertions)` nas duas execuções (`cf03-direcionados.log` e
`cf03-direcionados-pos-nc.log`).

### 6.4 Suíte oficial `[S]`

`infrastructure/tests/run-suites.sh suites` (`cf03-suites.log`):

| Suíte | Testes | Asserções |
| --- | --- | --- |
| unit | 31 | 410 |
| feature | 337 | 6.233 |
| full | **368** | **6.643** |

`steps_failed=0` · `suite_exit=0`. **Atribuição medida no mesmo estado da árvore**
(`cf03-baseline-feature-sem-artefato.log`, `--exclude-filter='ItemConfigurationHttpTest'`):

| Medida | Testes | Asserções |
| --- | --- | --- |
| `feature` **sem** o artefato novo | 317 | 5.993 |
| `feature` **com** o artefato novo | 337 | 6.233 |
| **delta atribuível a esta fase** | **+20** | **+240** |

O delta bate **exatamente** com o artefato (20 testes / 240 asserções): nenhum outro teste mudou de
resultado por causa da camada HTTP. Duas ressalvas de honestidade numérica:

1. `unit` está em **31/410** e não em 409, e o `feature` de base está em 5.993 e não em 5.963 — a
   última linha de base **documentada** (`F3-SC-R15-FIX01`) é 31/409 · 317/5.963 · 348/6.372. Como
   `git status` não mostra **nenhum** arquivo de teste modificado (`M`) em `backend/tests`, a
   diferença de **+1** asserção em `unit` e **+30** em `feature` vem do código **já não commitado**
   que a árvore carregava antes desta fase (204 entradas no `git status`), não de CF-03. Fica
   registrada em `CF03-P04` para o commit do lote;
2. números de suíte só são comparáveis dentro do mesmo estado da árvore — por isso a atribuição
   acima foi medida, não deduzida.


### 6.5 Lint

`php -l` nos **8** arquivos PHP tocados (6 novos de produto + rotas + teste): sem erros.

---

## 7. Controles negativos — 3/3

Um artefato que passa pode estar apenas descrevendo o acidente. Os três controles abaixo **quebram o
produto de propósito**, exigem que o teste perceba e restauram o arquivo. Todos quebraram exatamente
onde deviam, e só ali.

### 7.1 Resultado

| # | Mutação aplicada | Teste que acusou | Falha observada | Evidência |
| --- | --- | --- | --- | --- |
| **NC-1** | `index()` passou a usar `company_id` da **query** como autoridade de escopo | `test_index_is_scoped_to_the_token_company_and_applies_filters` | `Failed asserting that 1 is identical to 2` (`meta.total` vazou a configuração da outra empresa) | `cf03-nc1-company-id-cliente.log` |
| **NC-2** | `/permissions` passou a anunciar `delete` | `test_permissions_reports_only_the_abilities_that_exist` | `Failed asserting that true is false` (achou `delete = true`) | `cf03-nc2-delete-anunciado.log` |
| **NC-3** | `LOCKED` mapeado de `409` para `422` no catálogo | `test_update_returns_409_when_configuration_is_linked_to_a_quote_item` **e** `ItemConfigurationServiceTest::test_update_and_archive_fail_when_configuration_is_linked_to_quote` | `Expected response status code [409] but received 422` + `Failed asserting that 422 is identical to 409` | `cf03-nc3-409-achatado.log` |

Duas leituras que importam:

- **NC-3 falha em dois níveis** (HTTP e domínio) — confirma que o `409` não é um número escolhido na
  camada HTTP: o status vem do catálogo e a camada HTTP apenas o respeita. Se o controller tivesse um
  `try/catch` traduzindo status, o teste de domínio passaria e o de HTTP falharia;
- **NC-1 e NC-2 são asserções de contrato, não de implementação**: nenhum dos dois olha a forma do
  código, só o que a resposta diz. É por isso que eles sobrevivem a refatorações legítimas.

### 7.2 Restauração `[H]`

Depois de cada mutação o arquivo foi restaurado e conferido por **SHA-256**, comparado ao valor medido
antes dos controles (`/tmp/gpros-b1-f4/baseline-sha.txt`):

```
c193702b585faf2bbba9330e600f52f7b1ad02fa16caeebf934cc84646068041  app/Modules/Commercial/Controllers/ItemConfigurationController.php
c23449776e8b2f8b4ce9c68a3cd397b5930983298823e98f64ed21546407b26f  app/Modules/Commercial/Support/ItemCostCodes.php
```

Os hashes **antes** e **depois** dos três controles são idênticos (`diff` vazio). A tripla
direcionada foi reexecutada depois disso e voltou a `OK (68 tests, 1071 assertions)`
(`cf03-direcionados-pos-nc.log`).

---

## 8. Isolamento multiempresa — evidência

`T-IS-02` exige que a camada HTTP **nunca** aceite a empresa do cliente. O que está provado:

| Vetor | Como o teste ataca | Resultado |
| --- | --- | --- |
| **Query string** | `GET /configurations?company_id=<alheia>` com token da empresa A | só as de A; `meta.total` correto; a de B **não** aparece |
| **Payload de criação** | `company_id` de B no corpo do `POST` | campo sem regra → ignorado; grava com a empresa do token |
| **Id de recurso alheio** | `GET /{id-de-B}` × `GET /{inexistente}`, e `PUT /{id-de-B}` com token de A | `404 configuration.not_found` nas três; o `PUT` alheio **não** altera medida nem escolhas da outra empresa |
| **Item alheio** | `POST` com `catalog_item_id` de B | `404 configuration.item_not_found` (mesmo código do inexistente) |
| **`/options`** | item ativo de B na base | **não** aparece na lista |
| **Autorização** | token sem `commercial.configurations,*` | `403` **antes** de qualquer leitura de recurso |

O `404` (e não `403`) é deliberado: `403` confirmaria a existência do registro alheio (§8.4). O
teste compara a **mesma resposta** (status + `code` + campo de erro) para "id de outra empresa" e
"id inexistente", em vez de só conferir o `404` — se um dia a mensagem passar a citar algo do outro
tenant, o teste quebra.

---

## 9. Estado da árvore `[G]`

- **HEAD:** `bdf903a docs(permissions): sanitiza evidencias e corrige relatorios da R15/FIX01 (GRAF-COM-B1-F3-SC-R15-DOC01)`
- **Entradas no `git status --porcelain`:** 204 (a árvore já vinha suja de entregas anteriores — ver
  `CF03-P05`);
- **Entradas desta fase:** os 6 arquivos novos de produto, o `M` em `Routes/api.php`, o artefato de
  teste, este relatório e a pasta de evidências;
- **Sem** commit, push, deploy ou build.

---

## 10. Pendências e riscos

| ID | Descrição | Tipo | Encaminhamento |
| --- | --- | --- | --- |
| **CF03-P01** | **Sem rota de transição de estado.** `ItemConfigurationService::archive()` existe e é testado no domínio, mas não foi exposto: §5.1 só autoriza `POST`/`PUT`/`GET`. Encerrar/`ready` fica para a fase que tiver SPEC do fluxo | bloqueio de escopo | decisão do Gerente; hoje o cliente não consegue encerrar uma configuração pela API |
| **CF03-P02** | **Item com 2+ versões ativas em `/options`** — a lista mostra o item com `technical_sheet: null` e `active_versions_count ≥ 2`; a criação é que recusa (`422`). A política de exibição é a pendência aberta **`F3-CF-02-P03`** | decisão de produto | travada por teste; não decidida na camada HTTP |
| **CF03-P03** | **Sem prova de tela.** Nenhum CDP/roteiro: não existe frontend consumindo estas rotas (fora do escopo). A prova é HTTP pura, com login real | limite declarado | a tela entra na fase de frontend; o contrato já está congelado por teste |
| **CF03-P04** | **Divergência de asserções contra a linha de base documentada** (`unit` 410 × 409; `feature` base 5.993 × 5.963) — vem do código **não commitado** que a árvore já carregava, não desta fase (delta medido desta fase: +20/+240, exato) | observação | conferir no commit do lote; não bloqueia CF-03 |
| **CF03-P05** | **Working tree com 204 entradas.** O commit desta fase precisa ser separado do restante; mensagem sugerida `feat(commercial): expõe camada HTTP da configuração de item (GRAF-COM-B1 F3-CF-03)` | higiene | separar antes do commit |
| **CF03-P06** | **`linked_to_quote_item` sem caminho de produto.** O `409 LOCKED` é provado marcando o flag no fixture; quem o marca é o **B2** (orçamento), ainda não implementado | dependência de fase | o caminho real "orçamento usa a configuração → `409`" só será exercitado no B2 |
| **CF03-P07** | **Três rotas fora da tabela §5.2**: `index` (exigida por `T-IS-02`), `/options` (CB1-08) e `/permissions` (convenção de módulo). Nenhuma delas inventa capacidade nova | rastreabilidade | ratificação formal no aceite |
| **CF03-P08** | **`*.log` não versionado** (`F3-CF-01-P06` segue aberto): as evidências brutas vivem na pasta, mas só o `cf03-resumo-verificacoes.txt` entra no Git | infraestrutura de evidência | decisão sobre versionar logs |

**Riscos assumidos:** (a) `/options` faz 4 consultas fixas por chamada e não tem cache — volume de itens
grande pode pesar, sem `EXPLAIN` medido nesta fase; (b) o presenter serializa a configuração inteira no
`index` — se a lista crescer, a paginação de 100 já é o teto.

---

## 11. Veredito

**F3-CF-03 CONCLUÍDA — AGUARDANDO HOMOLOGAÇÃO.**

O que sustenta o veredito:

| Critério | Situação |
| --- | --- |
| Contrato de §5.2/§5.3/§5.5/§11.3 implementado (status, envelope, códigos) | **sim** — 6 rotas, 20 testes |
| Camadas 1 e 2 separadas; L1 sem `code`, L2 com `code` | **sim** — 6 testes (2 de forma + 4 de coerência) |
| `company_id`/`technical_sheet_version_id`/`status`/`linked_to_quote_item` **nunca** aceitos do cliente | **sim** |
| Domínio **intocado**; resposta de erro vem de `ItemConfigurationException` | **sim** — NC-3 comprova nos dois níveis |
| Isolamento multiempresa com `404` indistinguível | **sim** — 6 vetores atacados |
| Artefato não tautológico | **sim** — **3/3** controles negativos, restauração por SHA-256 |
| Suíte oficial verde | **sim** — 31/410 · 337/6.233 · 368/6.643, `steps_failed=0` |
| Escopo respeitado (sem F4, precificação, frontend, migration, dependência) | **sim** |

Ressalvas que o aceite precisa considerar: `CF03-P01` (sem rota de transição de estado), `CF03-P03`
(sem prova de tela) e `CF03-P06` (`409` só será exercitado de ponta a ponta no B2).

---

## 12. Rastreabilidade

| Exigência (ARQ-02 R4) | Onde foi entregue |
| --- | --- |
| §5.1 convenção de rotas (sem `DELETE`) | §2.1 — 6 rotas |
| §5.2 CB1-08 `/options` | `ItemConfigurationOptionsService` + §3.5 |
| §5.2 CB1-09 `POST` | `StoreQuoteItemConfigurationRequest` + `store()` + §3.1 |
| §5.2 CB1-10 `PUT` | `UpdateQuoteItemConfigurationRequest` + `update()` + §3.2 |
| §5.2 CB1-11 `GET` | `show()` + §3.4 (e `index()` por `T-IS-02`) |
| §5.3 payload/derivação da versão (D-B1-09) | §3.1 + `test_store_creates_draft_configuration_and_pins_active_version` |
| §5.5 imutabilidade de item/versão (T-CF-06) | §3.2 + `test_update_replaces_choices_and_keeps_item_and_pinned_version` |
| §8.1 duas camadas | §4 (D1) + 6 testes (2 de forma, 4 de coerência) |
| §8.2 linhas 1/2/8/16/17 | §4.1 + testes de `404`/`422`/`409` |
| §8.4 não revelar existência alheia | §8 + `test_show_returns_configuration_and_hides_foreign_ones` |
| §8.6 empresa do token | §8 (6 vetores) |
| §11.1 códigos nomeados | `ItemCostCodes` (referenciado por constante no teste) |
| §11.3 envelope `data`/`meta`/`message` | `QuoteItemConfigurationPresenter` + §3.3 |
| `T-IS-02` isolamento na listagem | `test_index_is_scoped_to_the_token_company_and_applies_filters` + `[NC-1]` |

**Evidência:** `docs/reports/evidence/GRAF-COM-B1-F3-CF-03/` (10 `.log` + `cf03-resumo-verificacoes.txt`).
