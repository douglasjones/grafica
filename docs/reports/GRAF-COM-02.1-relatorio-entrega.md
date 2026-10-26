# GRAF-COM-02.1 — Relatório de entrega (menu comercial sem duplicidade + tipagem de características)

**Data:** 20/10/2026
**Executor:** Cline (Skill `senior-fullstack-developer`)
**Resultado:** **CONCLUÍDO sem STOP** — ajuste de navegação, tipagem de características do catálogo,
validação por tipo, testes e verificação em ambiente de desenvolvimento
**Escopo:** SPEC GRAF-COM-02.1 §2 (menu comercial e destaque único) e §3 (tipos de valor das
características técnicas do catálogo)

---

## 1. Objetivo

Fechar duas pendências abertas pela GRAF-COM-02:

1. **Navegação comercial sem duplicidade.** “Categorias” deixa de ser item autônomo do menu lateral,
   permanecendo como *escopo de permissão* e como tela acessível por URL (`/catalogo/categorias`) e pela
   aba interna de Catálogo. Em paralelo, o menu passa a ter **um único item ativo por rota**, eliminando o
   duplo destaque (`Catálogo` + `Categorias`) observado em `/catalogo/categorias`.
2. **Tipagem das características técnicas.** Cada característica de item de catálogo passa a declarar
   `value_type` entre `text`, `number`, `single_select` e `boolean`, com **validação por tipo** — em
   especial o contrato de opções, que só existe em `single_select`.

Princípios preservados: nenhuma rota, permissão ou dado foi removido; todo o comportamento anterior
(payload legado sem `value_type`) continua aceito por inferência.

---

## 2. Entregas

### 2.1 Banco de dados (`backend/database/migrations-core`)

| Migration | Conteúdo |
| --- | --- |
| `2026_10_20_150000_add_value_type_to_catalog_item_attributes.php` | Adiciona `value_type` (`string(20)`, `default 'text'`, `after is_required`) em `catalog_item_attributes` e faz **backfill**: características que já possuíam registro em `catalog_attribute_options` viram `single_select`; as demais permanecem `text`. `down()` remove a coluna. |
| `2026_10_20_150100_hide_commercial_categories_from_navigation.php` | Zera `route` do módulo `commercial.categories` (`whereNotNull('route')`, idempotente). `down()` restaura `/catalogo/categorias`. |

Ambas são **aditivas e idempotentes**, criadas no caminho único de migrations do produto
(`migrations-core`), conforme a regra M3.2 — nenhuma migration foi escrita em `backend/database/migrations`.

### 2.2 Backend (`backend/app`)

| Arquivo | Alteração |
| --- | --- |
| `Modules/Commercial/Models/CatalogItemAttribute.php` | Constantes `VALUE_TYPE_TEXT/NUMBER/SINGLE_SELECT/BOOLEAN`, `VALUE_TYPES`, `VALUE_TYPE_LABELS`, `valueTypeLabel()` (fallback seguro) e `supportsOptions()` (verdadeiro apenas em `single_select`). |
| `Modules/Commercial/Requests/StoreCatalogItemRequest.php` | `attributes.*.value_type` validado com `nullable` + `Rule::in(CatalogItemAttribute::VALUE_TYPES)`; mensagem de erro em pt-BR. `nullable` (em vez de `sometimes`) mantém a inferência do serviço quando o cliente envia a chave nula. |
| `Modules/Commercial/Requests/UpdateCatalogItemRequest.php` | Mesmo contrato do store (doc block sincronizado). |
| `Modules/Commercial/Services/CatalogItemService.php` | `resolveValueType()` (inferência legada), `assertAttributeContract()` (opções obrigatórias em `single_select`, proibidas nos demais tipos), persistência de `value_type`, limpeza de opções fora de `single_select` e envio do tipo no diff de sincronização. |
| `Modules/Commercial/Presenters/CatalogItemPresenter.php` | Expõe `value_type` e `value_type_label` em cada característica. |
| `database/seeders/CoreModuleSeeder.php` | `commercial.categories` passa a ser provisionado com `route = null` (continua `is_permissionable = true`, `is_active = true`). |

### 2.3 Frontend (`frontend`)

| Arquivo | Alteração |
| --- | --- |
| `lib/navigation.ts` | Novo `findActiveNavigation(items, pathname)`: resolve **um único** item ativo (rota mais específica vence) e devolve a cadeia de agrupadores (`ancestors`) para o destaque. |
| `components/layout/Sidebar.tsx` | `activeItemId`, `activeAncestorIds` e o ramo aberto derivam de `findActiveNavigation` — fim do duplo destaque. |
| `services/catalogService.ts` | Tipos `CatalogAttributeValueType`, campos `value_type`/`value_type_label` no contrato e helpers `CATALOG_ATTRIBUTE_VALUE_TYPE_OPTIONS`, `catalogAttributeValueTypeLabel`, `catalogAttributeValueTypeHint`. |
| `app/(main)/catalogo/CatalogItemForm.tsx` | Seletor de tipo por característica com dica contextual; lista de opções só é exibida em `single_select`; troca de tipo que descartaria opções é confirmada em `AlertDialog` (`applyAttributeTypeChange` aplica a mudança e limpa os erros do índice). |

### 2.4 Menu e provisionamento

- `MenuService` não foi alterado: continua publicando apenas funcionalidades de nível 3 **com rota**.
  Como a rota de `commercial.categories` passou a ser nula, o item desaparece do menu sem tocar no
  serviço, na matriz de perfis ou no gate `module.permission:commercial.categories`.
- `commercial.customers` e `commercial.catalog` permanecem inalterados; o agrupador `commercial`
  continua sem rota própria.

---

## 3. Regras implementadas

### 3.1 Menu comercial e destaque único

1. `commercial.categories` continua existindo como **funcionalidade de permissão** (`is_permissionable`),
   com as mesmas permissões já concedidas aos perfis; apenas deixa de ser publicada no menu (rota nula).
2. `/catalogo/categorias` continua acessível por URL e pela aba interna do Catálogo; o gate
   `module.permission:commercial.categories` segue aplicado às rotas de API.
3. O menu lateral marca **um único item** por rota: `findActiveNavigation` escolhe a rota mais específica
   que casa com o `pathname` e devolve, junto, a cadeia de agrupadores. Nenhum outro item do menu é
   marcado — nem agrupadores irmãos, nem rotas-prefixo mais curtas.
4. A correção é **defensiva**: mesmo que uma instalação ainda tenha `commercial.categories` com rota
   `/catalogo/categorias` (banco não migrado), apenas `Categorias` fica ativo em `/catalogo/categorias`
   e apenas `Catálogo` fica ativo em `/catalogo` ou `/catalogo/{id}`.

### 3.2 Tipos de valor das características

| `value_type` | Rótulo | Opções | Uso |
| --- | --- | --- | --- |
| `text` | Texto livre | proibidas | valor digitado livremente |
| `number` | Numérico | proibidas | quantidade, medida, peso |
| `single_select` | Seleção única | **obrigatórias** (≥ 1) | escolha entre opções cadastradas |
| `boolean` | Sim/Não | proibidas | presença/ausência da característica |

- `value_type` inválido é rejeitado na validação (`422`) com mensagem
  “O tipo de valor da característica deve ser texto, numérico, seleção única ou sim/não.”.
- `single_select` sem opção preenchida → `422` em `attributes.{i}.options`
  (“Informe ao menos uma opção para características do tipo seleção única.”).
- Tipo sem opções que receba opções preenchidas → `422` em `attributes.{i}.options`
  (“Características do tipo {rótulo} não aceitam lista de opções.”).
- Ao trocar um tipo com opções para tipo sem opções, o serviço **descarta** as opções persistidas; o
  formulário pede confirmação explícita antes de perder a lista já cadastrada.

### 3.3 Compatibilidade e tenancy

- Payload legado (sem a chave `value_type`) continua aceito: o serviço infere `single_select` quando há
  opções e `text` quando não há. O mesmo vale para a chave enviada com valor `null`.
- `value_type` está no escopo do tenant: características são lidas/gravadas sempre pela
  `catalog_item_id` da empresa do token; nenhuma query foi afrouxada.
- Nenhum endpoint mudou de rota, verbo ou middleware: a entrega é estritamente aditiva no contrato.

---

## 4. Contrato da API (delta)

### 4.1 `POST` / `PUT` `/api/v1/catalog/items`

```json
{
  "attributes": [
    { "name": "Observação", "is_required": false, "value_type": "text" },
    { "name": "Gramatura", "is_required": true, "value_type": "number" },
    { "name": "Acabamento", "is_required": true, "value_type": "single_select",
      "options": ["Fosco", "Brilhante"] },
    { "name": "Corte especial", "is_required": false, "value_type": "boolean" }
  ]
}
```

### 4.2 Resposta (`GET`/`POST`/`PUT` `/api/v1/catalog/items[/{id}]`)

```json
{
  "id": 12,
  "name": "Acabamento",
  "is_required": true,
  "value_type": "single_select",
  "value_type_label": "Seleção única",
  "position": 3,
  "options": [{ "id": 41, "value": "Fosco", "position": 1 }]
}
```

`value_type` é sempre devolvido (nunca nulo) e `options` vem vazio para tipos que não são
`single_select`.

---

## 5. Frontend

### 5.1 Menu lateral (`/catalogo`, `/catalogo/categorias`)

- `findActiveNavigation` (novo em `lib/navigation.ts`) percorre a árvore já filtrada
  (`filterNavigationItems`) e guarda apenas a rota de **maior** prefixo compatível com o `pathname`.
- `Sidebar.tsx` consome esse resultado único para: item ativo (`activeItemId`), agrupadores em destaque
  (`activeAncestorIds`) e ramo aberto (`activeBranchId`). Não há mais dois `isActive` independentes.
- Agrupadores (`commercial`, `adm`) não recebem destaque de item; apenas o acento de agrupador que contém
  o item ativo.

### 5.2 Formulário de item (`/catalogo/novo`, `/catalogo/{id}`)

- Cada característica tem `select` de tipo com as quatro opções e dica contextual
  (`catalogAttributeValueTypeHint`), além do rótulo exibido em modo leitura.
- A lista de opções (com incluir/remover e limite de 30) só aparece para `single_select`; nos demais
  tipos o formulário mostra apenas a dica do tipo.
- Ao trocar de `single_select` (com opções) para outro tipo, o formulário abre `AlertDialog` de aviso
  (“Remover opções desta característica?”). Confirmar aplica a troca e zera as opções; cancelar preserva
  o tipo anterior e a lista intacta.
- O payload envia sempre `value_type` e `options` coerentes com o tipo selecionado.

---

## 6. Testes automatizados escritos/atualizados

`backend/tests/Feature/CatalogModuleTest.php` (24 testes, 241 asserções), com foco desta SPEC:

| Teste | Cobertura |
| --- | --- |
| `test_menu_exposes_catalog_as_only_navigable_commercial_entry` | `/api/v1/me/modules` traz o agrupador `commercial` sem rota, com `commercial.catalog → /catalogo`, **sem** `commercial.categories` e sem qualquer item apontando para `/catalogo/categorias`; só `commercial.catalog` responde por `/catalogo*`. |
| `test_core_module_seeder_keeps_categories_permissionable_without_menu_route` | `CoreModuleSeeder` mantém `commercial.categories` ativo e permissionável com `route = null`, e `commercial.catalog` em `/catalogo`. |
| `test_store_item_accepts_each_attribute_value_type` | Persistência e resposta para `text`, `number`, `single_select` e `boolean`, incluindo rótulos. |
| `test_single_select_attribute_requires_at_least_one_option` | `422` em `attributes.{i}.options` sem opção. |
| `test_non_select_attribute_rejects_options` | `422` ao enviar opções em tipo que não aceita lista. |
| `test_invalid_attribute_value_type_is_rejected` | `422` para tipo fora do enum. |
| `test_update_item_can_change_attribute_value_type_and_discards_options` | Troca `single_select → number` preserva o id da característica e limpa `catalog_attribute_options`. |
| `test_legacy_payload_without_value_type_infers_type_from_options` | Inferência para payload legado (`single_select` com opções, `text` sem). |
| `test_null_value_type_falls_back_to_inference` | `value_type: null` explícito também cai na inferência (garantia do `nullable`). |
| `test_attribute_value_type_is_isolated_between_companies` | Tipo e opções não vazam entre empresas; acesso cruzado retorna `404`. |

Os testes anteriores da GRAF-COM-02 (categorias, itens, permissões, isolamento, paginação/filtros)
permanecem verdes, sem alteração de expectativa.

---

## 7. Validação executada

Ambiente de testes isolado `gpros-grafica-tests` (container `gpros-grafica-runtime:local`, banco
`gpros_grafica_tests_mysql`, rede `gpros_grafica_tests_network`, credenciais em
`~/.config/gpros-grafica-tests/runner.env`), sem tocar no banco de desenvolvimento.

### 7.1 Suíte do módulo de catálogo

```
php vendor/bin/phpunit tests/Feature/CatalogModuleTest.php --colors=never
PHPUnit 11.5.55 — PHP 8.3.33
........................                                          24 / 24 (100%)
Time: 00:01.802, Memory: 44.50 MB
OK (24 tests, 241 assertions)
```

### 7.2 Suíte completa do backend

```
php vendor/bin/phpunit --colors=never
...............................................................  63 / 133 ( 47%)
............................................................... 126 / 133 ( 94%)
.......                                                         133 / 133 (100%)
Time: 00:06.093, Memory: 58.50 MB
OK (133 tests, 2181 assertions)
```

Cobriu, além do catálogo: `BusinessDomainLegacyRemovalTest`, `CoreSaasBootstrapTest`,
`PermissionsModuleTest`, `CustomerCrudTest`, `DatabaseSeederNeutralizationTest` e os demais testes de
núcleo — nenhuma regressão pelo menu ou pela tipagem.

### 7.3 TypeScript

```
cd frontend && npx tsc --noEmit
(exit 0, saída vazia)
```

### 7.4 Compilação das telas no ambiente de desenvolvimento

```
GET /catalogo              → http=200 (21658 bytes)
GET /catalogo/novo         → http=200 (22173 bytes)
GET /catalogo/1            → http=200 (22222 bytes)
GET /catalogo/categorias   → http=200 (22221 bytes)
```

Nenhum marcador de `Build Error` / `Module not found` / `Unhandled Runtime Error` nas respostas — as
telas compilam com o novo `AlertDialog` e com o seletor de tipo.

### 7.5 Banco e provisionamento no ambiente de desenvolvimento

```
docker exec gpros_grafica_dev_backend php artisan migrate:status
2026_10_20_150000_add_value_type_to_catalog_item_attributes ........ [9] Ran
2026_10_20_150100_hide_commercial_categories_from_navigation ....... [9] Ran
```

Estado do módulo e das permissões:

```
{"route": null, "is_permissionable": 1, "is_active": 1}   ← commercial.categories
Administrador | commercial.catalog    | view=1 create=1 update=1
Administrador | commercial.categories | view=1 create=1 update=1
```

Nenhuma permissão foi removida do perfil Administrador; apenas a rota de menu foi zerada.

### 7.6 Menu real do perfil Administrador (`MenuService::getUserMenu`)

```
dashboard -> /dashboard
commercial -> (sem rota)
  commercial.customers -> /clientes
  commercial.catalog -> /catalogo
adm -> (sem rota)
  users -> /usuarios
  settings -> /configuracoes
ROTAS=["/dashboard","/clientes","/catalogo","/usuarios","/configuracoes"]
CATEGORIAS_NO_MENU=NAO
```

### 7.7 Backfill da coluna `value_type` (verificação descartável)

Script executado dentro de transação com `rollback` no banco de dev, replicando exatamente o `up()` da
migration (característica com opção + característica sem opção):

```
BACKFILL {"com_opcoes":"single_select","texto_livre":"text"}
APOS_ROLLBACK attributes=0 options=0 items=1 categories=1   ← nada permaneceu gravado
```

### 7.8 Navegação — verificação de execução do código real

`frontend/lib/navigation.ts` foi compilado isoladamente (`npx tsc lib/navigation.ts --outDir /tmp/navcheck`,
CJS) e exercitado por script Node fora do repositório com duas árvores de menu: a **provisionada**
(sem rota em Categorias) e a **legada** (com Categorias em `/catalogo/categorias`):

```
PASS provisionado /catalogo: {"item":"commercial.catalog","ancestors":["commercial"]}
PASS provisionado /catalogo/7/editar: {"item":"commercial.catalog","ancestors":["commercial"]}
PASS provisionado /catalogo/categorias: {"item":"commercial.catalog","ancestors":["commercial"]}
PASS provisionado /clientes: {"item":"commercial.customers","ancestors":["commercial"]}
PASS legado /catalogo/categorias: {"item":"commercial.categories","ancestors":["commercial"]}
PASS legado /catalogo: {"item":"commercial.catalog","ancestors":["commercial"]}
PASS legado /catalogo/9: {"item":"commercial.catalog","ancestors":["commercial"]}
PASS provisionado /fora-do-menu: null
PASS rotas do menu provisionado: ["/catalogo","/clientes","/dashboard"]
PASS dashboard oculto: ["commercial"]
ALL CHECKS PASSED
```

Resultado: um único item ativo em todos os cenários, inclusive no caso legado em que duas rotas casam
com o mesmo `pathname`.

### 7.9 CodeGraph

Ferramenta MCP `codegraph_explore` indisponível nesta sessão; consulta feita pela CLI equivalente
(`codegraph 1.4.1`), registrando-se a contingência:

- `codegraph explore CatalogItemService` — consumidores: `CatalogItemController`, `CatalogItemPresenter`
  e as telas `frontend/app/(main)/catalogo/{page.tsx,CatalogItemForm.tsx,[id]/page.tsx}`.
- `codegraph explore MenuService` — consumidores: `MenuController` (rota `/me/modules`),
  `frontend/services/menuService.ts` e `frontend/contexts/AuthContext.tsx`.
- `codegraph explore findActiveNavigation` — semântica restrita a `frontend/lib/navigation.ts` +
  `Sidebar.tsx`; nenhum outro consumidor.

---

## 8. Pendências, riscos e limitações

1. **Sem validação visual em navegador nesta rodada.** Não há credencial de aplicação disponível na
   sessão para o harness CDP; a garantia do destaque único vem de (a) execução do módulo real
   `navigation.ts` compilado (7.8), (b) `tsc --noEmit`, (c) compilação das quatro telas no dev (7.4) e
   (d) teste de API do menu (7.1). Recomenda-se uma conferência visual rápida em `/catalogo/categorias`
   quando houver sessão autenticada.
2. **Consumo dos novos tipos fora do catálogo.** `number`/`boolean` já são persistidos e validados, mas
   nenhum fluxo de orçamento/proposta os consome ainda — o uso fica para a SPEC que tratar da composição
   de preço.
3. **Backfill conservador.** Só é possível inferir `single_select` (havia opções) ou `text`; não há como
   deduzir retroativamente `number`/`boolean` sem informação de negócio. Reclassificações futuras são
   feitas pela edição do item (com confirmação de descarte de opções).
4. **Nada foi commitado/pushado.** A árvore de trabalho já continha alterações não versionadas de
   SPECs anteriores; esta entrega não fez commit nem push.
5. **Ambiente de desenvolvimento intocado em dados.** Migrations aditivas aplicadas; a verificação de
   backfill rodou em transação com `rollback`. Sem `migrate:fresh`, `rollback`, `down -v` ou prune.

---

## 9. Conformidade com a ordem de execução

| Regra | Situação |
| --- | --- |
| CodeGraph antes da descoberta convencional | Atendida via CLI `codegraph explore` (MCP indisponível — contingência registrada em 7.9). |
| Migrations somente em `backend/database/migrations-core` | Atendida; nenhuma migration nova em `backend/database/migrations`. |
| Testes apenas no ambiente isolado `gpros-grafica-tests` | Atendida (7.1 e 7.2). |
| Nenhuma operação destrutiva no ambiente de desenvolvimento | Atendida (7.5 e 7.7). |
| Padrão de grids (`DataGrid`) | Não aplicável — a entrega não cria grid novo. |
| Padrão de abas internas (`cpanel-tab`) | Não aplicável — as abas do Catálogo já seguem o padrão; nenhum estilo paralelo foi criado. |
| Confirmação de ação destrutiva via UI do produto (`AlertDialog`) | Atendida — substituiu `window.confirm` no descarte de opções. |

---

## 10. Conclusão

**CONCLUÍDO sem STOP.**

- O menu comercial passou a exibir apenas **Clientes** e **Catálogo**; “Categorias” segue provisionada como
  escopo de permissão, acessível por `/catalogo/categorias` e pela aba interna do Catálogo.
- O menu lateral marca **um único item ativo por rota**, inclusive no cenário legado com rota duplicada.
- As características técnicas do catálogo passaram a ter `value_type` tipado (`text`, `number`,
  `single_select`, `boolean`), com validação de coerência das opções, descarte confirmado de opções na
  troca de tipo e compatibilidade total com payloads legados.
- Suíte completa: **133 testes / 2181 asserções verdes**; `tsc --noEmit` limpo; quatro telas compilando no
  ambiente de desenvolvimento; migrations aplicadas e menu real verificado.
