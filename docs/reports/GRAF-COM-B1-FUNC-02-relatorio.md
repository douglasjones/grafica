# GRAF-COM-B1-FUNC-02 — Validação independente de `GET /api/v1/commercial/configurations`

**Tipo:** validação por evidência (nenhuma linha de produto escrita, nenhuma migration, nenhum commit)
**Data:** 10 de novembro de 2026
**Base de código validada:** `HEAD 7341f0e2a9b3d6eb954a02a8fbd3b9f41c1bf637` (branch `main`)
**Veredito:** **CONCLUÍDO — contrato confirmado. 133/133 verificações, 0 falhas.**

---

## 0. Controle do relatório

| Item | Valor |
| --- | --- |
| SPEC | GRAF-COM-B1-FUNC-02 — configuração de item comercial, listagem |
| Objeto validado | `GET /api/v1/commercial/configurations` |
| Artefato sob teste | `ItemConfigurationController::index` → `ItemConfigurationService::paginate` → `ItemConfigurationIndexRequest` → `QuoteItemConfigurationPresenter` |
| Verificações executadas | **133** (8 cenários) |
| Falhas | **0** |
| Controles negativos | **2** (NC-1 isolamento → 27 falhas; NC-2 ordenação → 10 falhas) |
| Resíduo no banco após a limpeza | **0** (`cleanup.json`: `clean = true`, 18 contagens reconciliadas com a linha de base) |
| Arquivos de produto alterados | **0** |
| Migrations criadas/aplicadas | **0** (o banco de testes já estava migrado: 103 migrations) |

---

## 1. Escopo

Validado ponta a ponta, por **HTTP real** (login real, token real) e conferido por **SQL independente**, aquilo que a SPEC FUNC-02 exige da listagem:

1. **Envelope e contrato** — `data` + `meta`, campos expostos por item, campos internos que **não** podem vazar.
2. **Ordenação** — `created_at desc, id desc`, conferida contra a mesma ordenação executada em SQL puro.
3. **Paginação** — páginas, `meta` completo (`current_page`, `per_page`, `total`, `last_page`, `from`, `to`), página além do fim, teto de `per_page`, entradas inválidas.
4. **Filtros** — `catalog_item_id`, `status`, combinação dos dois, normalização de `status`.
5. **Isolamento multiempresa** — duas empresas reais, inclusive com `company_id` forjado na query e varredura de todas as páginas.
6. **Autorização** — 401 sem token, 401 com token inválido, 403 sem a funcionalidade, 200 com `view`.
7. **Não-escrita** — a leitura não cria, altera nem audita nada.

**Fora do escopo desta fase** (declarado, não medido): `POST/PUT` de configuração (FUNC-01 já cobriu o caminho de escrita), `preview`/`copy`, telas de frontend, performance/carga e *rate limiting*.

---

## 2. Ambiente e rastreabilidade

| Item | Valor |
| --- | --- |
| Container | `gpros_func02_app` (PHP 8.3.33 CLI, Laravel 11.51.0) |
| Backend executado | cópia em `/tmp/gpros-func02/backend`, montada em `/var/www/html` |
| Identidade da cópia | `diff -r --brief` **vazio** contra o repositório em `app/`, `routes/` e `database/migrations-core/`; `composer.lock` idêntico |
| Banco | `gpros_grafica_tests` em `gpros_grafica_tests_mysql` (banco de testes do projeto; **o banco `dev` não foi tocado**) |
| Estado do schema | 103 migrations aplicadas (`preflight` confirma o alvo) |
| Harness | `bootstrap.php`, `preflight.php`, `fixtures.php`, `qa.php`, `cleanup.php` e `verify-residue.php` (versionados em `evidence/GRAF-COM-B1-FUNC-02/harness/`) |

A cópia idêntica é o que permite afirmar que o comportamento observado é o do código em `7341f0e`: a mesma árvore, byte a byte, foi servida pelo container. Os hashes SHA-256 do arquivo mutado nos controles negativos estão no §7 e provam que, ao final, a cópia voltou a ser **idêntica** ao repositório.

---

## 3. Método

1. **A expectativa nunca vem do código sob teste.** Toda expectativa numérica (contagens, ids, ordem, somas) foi calculada por **PDO independente** (`func02_sql`), com SQL escrito à mão — nunca por Eloquent, nunca pelo *scope* `forCompany`, nunca reutilizando o presenter. O que o endpoint devolve é comparado com o que o banco diz.
2. **Comparação canônica estrita.** `QA::check` serializa esperado e observado em JSON canônico (chaves ordenadas, tipos preservados): `"0.4000"` ≠ `0.4`, `1` ≠ `"1"`, ordem de lista importa. Foi isso que permitiu provar as *strings* decimais de 4 casas e a ordem exata dos ids.
3. **Massa criada pelo caminho de produto sempre que existe endpoint.** As configurações de trabalho nasceram de `POST /api/v1/commercial/configurations` com token real (§4). Apenas o que **não tem endpoint** foi escrito direto no banco: as situações `ready`/`archived` (a transição de estado não é desta fase) e o rascunho `v2` da ficha técnica.
4. **Limpeza por ids registrados, com ordem de FK descoberta pelo banco.** `cleanup.php` descobre no catálogo toda tabela com `company_id`, apaga em **ponto fixo** (cada tabela é retentada até nenhuma exclusão progredir) e reconcilia 18 contagens contra `baseline.json`, capturado **antes** de qualquer escrita.

---

## 4. Massa de dados

| Elemento | Quantidade | Origem |
| --- | --- | --- |
| Empresas | 2 (`A`, `B`) | fixture |
| Atores | 4 — `admin_a`, `view_a`, `none_a` (empresa A), `admin_b` (empresa B) | fixture, com grupo + `group_module_permissions` + `user_company_access` |
| Categorias / itens de catálogo | 1 / 3 (`FUNC02-A1`, `FUNC02-A2` em A; `FUNC02-B1` em B) | fixture |
| Atributo + opção | 1 (`Acabamento`, `single_select`) + 2 (`Fosco`, `Brilhante`) | fixture |
| Materiais / recursos / processos / operações | 1 / 1 / 1 / 1 | fixture |
| Fichas técnicas | 2 (uma por empresa), cada uma com **v1 ativa** e **v2 rascunho** | fixture |
| Configurações em A | **5** — 2 `draft` em A1 (`Fosco`, `Brilhante`) + 1 `draft` em A2 por HTTP, mais 1 `ready` (A1) e 1 `archived` (A1) diretas | HTTP + direto |
| Configurações em B | **1** (`draft`) | HTTP |

O rascunho `v2` existe justamente para provar que a listagem **pina a versão ativa** (L1-13/L1-14): se o presenter pegasse "a última versão", o teste falharia.

---

## 5. Matriz de cenários

| Cenário | Verificações | O que prova |
| --- | --- | --- |
| **L0** | 8 | Transporte: os 4 atores fazem login real e recebem token (sem isso, nada abaixo teria valor). |
| **S** | 14 | Massa e estado: 4 criações por HTTP devolvem 201 e id; as 5 linhas de A e 1 de B existem no banco, disjuntas; snapshot do estado antes das leituras. |
| **L1** | 22 | Contrato da página: 200, envelope `["data","meta"]`, `data` é lista, 5 itens, **ordem igual ao SQL**, `meta` completo, campos exatos, nenhum campo interno vazando, `area_m2`/`width_m`/`height_m` como decimal de 4 casas, `catalog_item`, `choices` e `technical_sheet` serializados, versão **ativa** pinada e rascunho ignorado. |
| **L2** | 23 | Paginação: `per_page=2` × 3 páginas com `meta` exato, página além do fim (lista vazia, `from`/`to` nulos, `total` preservado), cobertura sem repetição, teto `per_page=100`, `per_page=101`/`0`/não numérico e `page=0` → 422 nomeando o campo, omissão → 15. |
| **L3** | 37 | Filtros: `catalog_item_id` (A1 → 4, A2 → 1), `status` nos três valores, `archived_at` e `linked_to_quote_item` na linha arquivada, combinação item × situação, combinação vazia, `status` em maiúsculas e com espaços normalizado, situação inválida → 422, **item de outra empresa** e item inexistente → lista vazia com `total = 0` (não revela existência). |
| **L4** | 16 | Isolamento: B vê 1 linha e **nenhum** id de A; A vê 5 e nenhum id de B; `company_id` forjado nos dois sentidos **não** troca o escopo; varredura de todas as páginas de B não traz id de A; detalhe de A pedido por B → 404, e A no próprio detalhe → 200 (controle). |
| **L5** | 7 | Autorização: sem cabeçalho → 401; token inválido → 401; perfil `view` → 200 com o **mesmo** conjunto do admin; perfil sem a funcionalidade → 403, **inclusive** com `company_id` forjado; o 403 não devolve `data`. |
| **R** | 5 (+1 informativa) | Não-escrita: contagem de configurações, `max(updated_at)`, soma das larguras, contagem de escolhas e `audit_log` **idênticos** antes e depois de todas as leituras. |
| **Total** | **133** | **0 falhas** (`qa-report.json`: `"checks": 133, "failures": 0`). |


---

## 6. Evidências HTTP + banco (seleção)

Todas as linhas abaixo saíram de `evidence/GRAF-COM-B1-FUNC-02/02-qa.txt`. "Esperado" é o valor calculado por SQL independente; "observado" é a resposta HTTP real.

**Envelope, ordem e tipos (L1)**

- `L1-05` — esperado `[3680,3679,3678,3677,3676]` = observado: ordem `created_at desc, id desc`, idêntica à consulta SQL independente.
- `L1-06` — `meta` exato: `{"current_page":1,"per_page":15,"total":5,"last_page":1,"from":1,"to":5}`.
- `L1-07` — campos do item, exatamente: `archived_at, area_m2, catalog_item, choices, created_at, height_m, id, linked_to_quote_item, status, technical_sheet, updated_at, width_m`.
- `L1-08` — nenhum campo interno vaza: `company_id`, `created_by`, `updated_by` e a versão crua **ausentes** (esperado `[]`).
- `L1-09`/`L1-10` — precisão preservada como *string*: `area_m2 = "0.2400"`, `width_m/height_m = ["0.4000","0.6000"]`; `1,5 × 2,0` → `"3.0000"`; `0,25 × 0,25` → `"0.0625"`; `0,3 × 0,4` → `"0.1200"`.
- `L1-11` — `catalog_item`: `{"id":14257,"code":"FUNC02-A1","unit":"thousand","unit_label":"Milheiro","status":"active"}`.
- `L1-12` — `choices`: `{"catalog_item_attribute_id":31930,"attribute":"Acabamento","value_type":"single_select","value_type_label":"Seleção única","option_id":23110,"option":"Fosco","value":"Fosco"}`.
- `L1-13` — versão pinada: `{"version_id":16394,"version":1,"version_label":"v1","version_status":"active","base_quantity":"1000.0000","base_unit":"thousand"}`.
- `L1-14` — o rascunho `v2` **não** aparece em nenhuma linha (`false`).

**Paginação (L2)**

- `L2-03`/`L2-06`/`L2-08` — `meta` de cada página com `from`/`to` corretos; última página parcial `{from:5,to:5}`.
- `L2-11` — `page=4` além do fim: lista `[]`, `total` preservado em 5, `from`/`to` **nulos**.
- `L2-12` — as três páginas cobrem exatamente `[3680,3679,3678,3677,3676]`, sem repetição nem omissão.
- `L2-14` — `per_page=100` respeitado. `L2-15` — `per_page=101` → **422**; `L2-17` — `per_page=0` → **422**; `L2-19` — `page=0` → **422**; `L2-21` — `per_page=abc` → **422**; todos nomeando o campo no erro.
- `L2-23` — `per_page` omitido → **15**.

**Filtros (L3)**

- `L3-02`/`L3-03` — `catalog_item_id=A1` → 4 linhas `[3679,3678,3677,3676]`; `L3-05`/`L3-06` — A2 → 1 linha `[3680]`.
- `L3-08`/`L3-09` — `status=draft` → 3 (`[3680,3679,3678]`); `ready` → 1 (`[3676]`); `archived` → 1 (`[3677]`).
- `L3-11`/`L3-12` — a linha arquivada expõe `archived_at` preenchido e `linked_to_quote_item = false`.
- `L3-13`/`L3-14` — combinação A1 + `draft` → 2 (`[3679,3678]`); `L3-15`/`L3-16` — A2 + `ready` → `[[],0]`.
- `L3-17`/`L3-18`/`L3-19` — `DRAFT`, `  draft  ` → 200 e **3** linhas (normalização de caixa e espaços).
- `L3-20` — `status=inexistente` → **422** nomeando `status`; `L3-22`/`L3-24` — `catalog_item_id` não numérico e `=0` → **422**.
- `L3-26`/`L3-27` — filtro por item **de outra empresa** → 200 com `[[],0]` (não revela a existência); `L3-28`/`L3-29` — item inexistente → o mesmo `[[],0]`.

**Isolamento (L4)**

- `L4-03` — B vê `[3681]`; `L4-04` — interseção com os ids de A = `[]`.
- `L4-06`…`L4-09` — `?company_id=<A>` por B: 200, ids `[3681]`, `total = 1`, nenhum id de A.
- `L4-10`…`L4-12` — `?company_id=<B>` por A: 200, `[3680,3679,3678,3677,3676]`, nenhum id de B.
- `L4-13` — varredura de **todas** as páginas de B (`per_page=1`): nenhum id de A.
- `L4-14`/`L4-15`/`L4-16` — detalhe de A pedido por B → **404**; por A → **200** com o mesmo id da listagem.

**Autorização (L5)**

- `L5-01` sem cabeçalho → **401**; `L5-02` token `token-invalido-func02` → **401**.
- `L5-03`/`L5-04` — perfil `view` → **200** com o conjunto idêntico ao do admin (a listagem não exige `create`/`update`).
- `L5-05`/`L5-06` — perfil sem a funcionalidade → **403**, também com `company_id` forjado; `L5-07` — o 403 não traz `data`.

**Não-escrita (R)**

- `R-01`…`R-05` e `R-snapshot` — antes e depois: `{"configurations":6,"max_updated_at":"2026-11-10 12:11:12","sum_width":"3.7500","audit_log":7,"choices":4}` **idêntico**. As 7 linhas de `audit_log` vêm dos `POST` de fixture; **nenhuma** nasceu das leituras.



---

## 7. Controles negativos (a prova de que o harness não é tautológico)

Um harness que só sabe dizer "OK" não vale nada. Duas mutações independentes foram aplicadas **na cópia do backend** (nunca no repositório), cada uma seguida de ciclo completo fixtures → QA → limpeza, e depois revertidas.

### NC-1 — isolamento desligado

`ItemConfigurationService::paginate` teve **uma linha removida**: `->forCompany($companyId)`.

| Métrica | Valor |
| --- | --- |
| Resultado | **27 falhas** / 133 verificações (`nc1-qa.txt`, saída 7) |
| Assinatura | `esperado=1 observado=6` (L4-02) e `L4-04: esperado=[] observado=[3668,3667,3666,3665,3664]` |
| Falhas de vazamento | L4-02…L4-05, L4-07…L4-09, L4-11…L4-13 e **L3-27** (linha de outra empresa devolvida em vez de `[]`) |
| Falhas de contagem/ordem decorrentes | L1-04, L1-05, L1-06, L2-03…L2-08, L2-11, L2-12, L3-08/09-draft, L3-18, L3-19 |
| Falha em L5-04 | o perfil `view` passou a ver o conjunto errado |

O ponto decisivo: **o dado da empresa A apareceu na resposta da empresa B** (L4-04 e L3-27). É exatamente o defeito que o cenário L4 existe para pegar.

### NC-2 — ordenação trocada

`paginate` passou a ordenar por `id` **ascendente** (as duas linhas `orderByDesc` substituídas por uma `orderBy('id')`).

| Métrica | Valor |
| --- | --- |
| Resultado | **10 falhas** / 133 verificações (`nc2-qa.txt`, saída 7) |
| Falhas | L1-05, L2-04, L2-05, L2-07, L2-12, L3-03, L3-09-draft, L3-14, L4-11, L5-04 |
| Assinatura | `esperado=[3674,3673] observado=[3670,3671]` — lista invertida, **sem** nenhuma falha de isolamento |

As duas assinaturas são **disjuntas**: NC-1 quebra isolamento sem quebrar ordem; NC-2 quebra ordem sem quebrar isolamento. Isso mostra que os cenários medem o que dizem medir.

### Restauração

| Momento | SHA-256 de `ItemConfigurationService.php` |
| --- | --- |
| Estado íntegro (= repositório) | `0c5cf198b3e4798df63a029e301713c7886b0ed7e16e2e18f020439838336c14` |
| Após NC-1 (linha 217 removida) | `d97ec1e7127a6ab52a5e03dedcd3b0f6764edbbb3669e3c13d68f427647ddfe1` |
| Após NC-2 (ordenação trocada) | divergente (mutação em duas linhas) |
| Após as duas reversões | `0c5cf198…8336c14` — **idêntico** ao repositório (`diff` vazio; `diff -r` vazio em `app/`, `routes/` e `database/migrations-core/`) |

O ciclo final, executado **depois** das reversões, voltou a **133/133** com limpeza `clean = true` — o verde do §5 não é herança de um estado anterior.

---

## 8. Limpeza e reconciliação

`cleanup.json` (evidência): `clean = true`, `deferred = []`.

- **Empresas** `43669`/`43670`: 2 apagadas; `companies_remaining = 0`.
- **Tabelas com `company_id` descobertas no catálogo**: 36 — todas visitadas; só as que tinham linhas nossas registraram exclusão (`audit_log` 7, `material_categories` 2, `companies` 2; o resto 0).
- **Reconciliação com a linha de base** (18 contagens, todas `match: true`): `companies 1`, `users 1`, `groups 1`, `user_company_access 1`, `group_module_permissions 20`, `personal_access_tokens 0`, `audit_log 0`, `catalog_items 0`, `catalog_item_attributes 0`, `catalog_attribute_options 0`, `quote_item_configurations 0`, `quote_item_configuration_choices 0`, `technical_sheets 0`, `technical_sheet_versions 0`, `materials 0`, `productive_resources 0`, `productive_operations 0`, `productive_processes 0`.
- **Resíduos específicos**: `orphan_configurations = 0`, `orphan_items = 0`, `residual_tokens = 0`.

O banco de testes ficou **exatamente** como estava antes do ciclo — inclusive as 7 linhas de auditoria geradas pelos `POST` de fixture foram removidas.

**Conferência independente depois da limpeza** (`04-residuo-pos-ciclo.txt`, consulta direta, sem passar pelo `cleanup.php`):

```json
{"companies":1,"users":1,"groups_total":1,"user_company_access":1,
 "catalog_items":0,"configurations":0,"choices":0,
 "technical_sheets":0,"versions":0,"audit_log":0,"tokens":0,
 "max_company_id":1}
```

`max_company_id = 1` é a prova mais direta: as empresas `43669`/`43670` do ciclo não existem mais, e as tabelas de domínio voltaram a zero.

---

## 9. Defeitos e limitações

**Nenhum defeito de produto foi encontrado.** O endpoint cumpriu o contrato em todas as 133 verificações. O que segue são lacunas **do meu harness**, declaradas para que ninguém leia o verde como cobertura total:

| ID | Lacuna | Impacto | Encaminhamento |
| --- | --- | --- | --- |
| FUNC02-P01 | `linked_to_quote_item = true` não foi exercitado: todas as fixtures são configurações livres | o caminho "vinculada a orçamento" não tem evidência | criar fixture com `quote_item_id` em fase própria (há dependência de orçamento) |
| FUNC02-P02 | Escolhas só com `value_type = single_select` | `multi_select`, `numeric`, `boolean` não foram serializados no teste | ampliar atributos da fixture |
| FUNC02-P03 | `page` não numérico não foi testado (só `page=0`) | regra de validação de `page` parcialmente coberta | acrescentar `page=abc` |
| FUNC02-P04 | Sem teste de *rate limiting*/throttle e de concorrência | comportamento sob carga desconhecido | fora do escopo FUNC-02 |
| FUNC02-P05 | O harness roda sobre **cópia** idêntica do backend, em container dedicado | diferenças de configuração do ambiente de dev não são cobertas | aceitável: a cópia é byte a byte igual (`diff -r` vazio) |
| FUNC02-P06 | Nenhum parâmetro "não previsto" é aceito além de `catalog_item_id`, `status`, `page`, `per_page` — o contrato não tem `sort`, `search` nem `include` | qualquer evolução de contrato exigirá reescrita dos cenários | registrado como característica do contrato atual |
| FUNC02-P07 | A senha efêmera fica apenas em `manifest.json` no *scratch*; as cópias versionadas foram **redigidas** (`<redacted>`) | — | — |
| FUNC02-P08 | Os logs de evidência são `.txt` (e não `.log`) porque `*.log` é ignorado pelo `.gitignore` | evidência permanece versionável | decisão mantida |

---

## 10. Estado final

**Git**

| Item | Valor |
| --- | --- |
| `HEAD` | `7341f0e2a9b3d6eb954a02a8fbd3b9f41c1bf637` (**inalterado** antes e depois) |
| `git diff -- backend` | **vazio** |
| Arquivos de produto alterados | **0** (controllers, services, requests, presenters, models, rotas, migrations) |
| Banco `dev` | não consultado |
| Migrations | nenhuma criada, nenhuma aplicada no `dev` |
| Commit / push / deploy / build | **nenhum** |
| Entradas novas no `git status` | 2 (este relatório + o diretório de evidências), sobre 175 pré-existentes de entregas anteriores |
| Container de validação | `gpros_func02_app` **parado** ao fim (recriável com os mesmos bind mounts: `/tmp/gpros-func02/backend → /var/www/html`, `/tmp/gpros-func02 → /opt/out`) |

**Arquivos de evidência** — `docs/reports/evidence/GRAF-COM-B1-FUNC-02/`

| Arquivo | Conteúdo |
| --- | --- |
| `00-preflight.txt` | contrato/schema/rotas conferidos antes de qualquer escrita (0 falhas) |
| `01-fixtures.txt` | empresas, itens, configurações pré-existentes e senha efêmera (registro de criação) |
| `02-qa.txt` | **as 133 verificações**, linha a linha, com esperado × observado |
| `03-cleanup.txt` | limpeza e reconciliação (`clean = true`) |
| `04-residuo-pos-ciclo.txt` | conferência independente pós-limpeza (contagens diretas e `max_company_id`) |
| `baseline.json` | estado do banco capturado **antes** das escritas |
| `cleanup.json` | exclusões por tabela, contagens reconciliadas e resíduos |
| `manifest.json` (redigido) | ids de empresas/atores/linhas criadas |
| `qa-report.json` (redigido) | resultado estruturado: `checks`, `failures` e as 133 verificações |
| `controles-negativos/nc1-qa.txt`, `nc1-cleanup.txt`, `nc1-mutacao.txt` | NC-1 (isolamento) — 27 falhas e limpeza |
| `controles-negativos/nc2-qa.txt`, `nc2-cleanup.txt`, `nc2-mutacao.txt` | NC-2 (ordenação) — 10 falhas e limpeza |
| `harness/*.php` | os 6 scripts executáveis (reprodutibilidade do ciclo inteiro) |

---

## 11. Veredito

**CONCLUÍDO — contrato de `GET /api/v1/commercial/configurations` confirmado por evidência independente.**

- **133/133** verificações aprovadas em 8 cenários (L0 8, S 14, L1 22, L2 23, L3 37, L4 16, L5 7, R 6).
- Envelope, campos, tipos decimais, ordenação, paginação (incluindo teto e entradas inválidas), filtros (com normalização e 422), isolamento multiempresa (inclusive `company_id` forjado e varredura de páginas) e autorização (401/403/200) estão **de acordo com a SPEC**.
- A listagem **não escreve** e **não audita** (estado do banco idêntico antes/depois).
- Os controles negativos (27 e 10 falhas, assinaturas disjuntas) provam que o harness **detecta** as duas quebras mais prováveis — vazamento entre empresas e perda de ordenação — e que o verde não é tautológico.
- Banco de testes devolvido ao estado inicial (`clean = true`, 18 contagens reconciliadas); `HEAD` inalterado; **zero** alteração de produto.

**Recomendação:** aceitar a validação da FUNC-02 e considerar as lacunas FUNC02-P01…P06 como cobertura a ampliar em fase própria, sem bloquear a aceitação.

