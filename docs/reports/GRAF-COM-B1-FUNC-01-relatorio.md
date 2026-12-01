# GRAF-COM-B1-FUNC-01 — Validação funcional dos endpoints de configuração de item (Comercial B1)

**Produto:** GPROS Gráfica · **Módulo:** Comercial (B1) · **SPEC:** GRAF-COM-B1-FUNC-01
**HEAD validado:** `57d70c3` (branch `main`) · **Data da execução:** 10/11/2026 · **Revisão do relatório:** R0
**Natureza:** validação funcional **somente leitura sobre o código de produto** — nenhum arquivo de produto, migration, seeder, dependência, configuração ou `frontend/` foi alterado; **sem commit, push, deploy ou build**.

---

## 0. Veredito

> **APROVADO — 143 verificações, 0 falhas, 9/9 cenários PASS.**

A superfície HTTP do Comercial B1 (F1…F5) responde **exatamente** como a SPEC exige no caminho real de produto: login de verdade, `module.permission` de verdade, banco MySQL de verdade e motor de custo de verdade. Os números do motor reproduzem, pela API, os valores homologados do `GRAF-BASE-04.C1`; o isolamento multiempresa responde **404** (não 403) nos quatro verbos; a prévia **não grava** nada; e a cópia registra auditoria com a origem. Nenhum defeito de produto foi encontrado.

O aparato de medição foi **provado não tautológico** por um controle negativo que altera o banco (desliga a regra `FUNC01-R1`) e verifica que a **mesma** expectativa passa a falhar (`NC-1`), com reversão e retorno byte a byte ao valor original.

Ressalvas (nenhuma bloqueante, detalhadas na §11): (a) um check é **informativo** por desenho (`S9-05`), logo de 143 checks **142 são assertivos**; (b) a execução é **não transacional** por exigência do cenário (servidor HTTP em outro processo) e por isso existe `cleanup.php`, cujo resíduo final foi verificado como **vazio**; (c) `preview` e `copy` aparecem sem cobertura direta no índice do CodeGraph, embora estejam cobertos por `ItemConfigurationHttpTest`/`ItemCostPreviewTest`.

---

## 1. Escopo

### 1.1 Dentro do escopo

| Item | Requisito da SPEC | Cenário |
| --- | --- | --- |
| Sessão + autorização por funcionalidade | CB1-08, D-B1-07 | S1 |
| Listagem e opções de configuração | CB1-08 | S2 |
| Criação e *pin* da versão ativa | CB1-09 | S3 |
| Detalhe da configuração | CB1-10 | S4 |
| Alteração do rascunho | CB1-11 | S5 |
| Prévia de custo pelo motor | CB1-E07 | S6 |
| Isolamento multiempresa | §8.4 | S7 |
| Cópia da configuração | CB1-E06 | S8 |
| Superfície de rotas | §5.2 | S9 |

### 1.2 Fora do escopo (declarado e verificado)

- `snapshot`, `drift` e `DELETE` de configuração — **não** são endpoints desta fase; a própria API responde **404** para eles (`S9-02`…`S9-04`, `S9-06`).
- Escrita a partir de orçamento e vínculo `linked_to_quote_item` (o campo é sempre `false` no fluxo, `S3-03`/`S8-07`).
- Interface (`frontend/`) — a validação é de contrato HTTP e de banco.
- Correção de qualquer defeito: a SPEC é de **validação**, não de correção.

---

## 2. Método

A validação não usou `phpunit` com `DatabaseTransactions`: o alvo é o **caminho de produto completo** (`request → middleware → controller → service → motor → banco`), com servidor HTTP real em outro processo. Por isso o desenho foi:

1. **`preflight.php`** — confirma ambiente e contrato antes de medir (conexão, 103 migrations, colunas exigidas pelas fixtures, *alias* `module.permission → EnsureModulePermission`, planos e funcionalidades `commercial.*`, e a **superfície real de rotas** com métodos e middleware).
2. **`fixtures.php`** — cria duas empresas **descartáveis** (A/B) com usuários reais (senha definida pelo próprio fluxo de produto), grupos com concessões dirigidas (`view`, `view+create`, `update`, `nenhuma`), itens de catálogo com atributos/opções, fichas técnicas com versão **ativa** e **rascunho**, materiais, recursos, operações e a regra condicional `FUNC01-R1`. Registra tudo em `manifest.json` — os scripts seguintes só usam IDs do manifesto, nunca busca heurística.
3. **`qa.php`** — 9 cenários (S1…S9), **143 checks**, 42 chamadas HTTP registradas com método, payload (segredos redigidos) e status; grava `qa-report.json`.
4. **`dbstate.php`** — leitura **direta** do banco (SELECT puro) do que a API deixou gravado, para não depender da resposta da própria API como prova.
5. **`negcontrol.php`** — controle negativo **NC-1** da medição (ver §9).
6. **`cleanup.php`** — remoção das fixtures e conferência de resíduo por tabela (ver §10).

Cada check é da forma `(id, descrição, esperado, observado)` e o veredito é `esperado === observado` com igualdade estrita de tipo após normalização numérica. Nada é comparado com "qualquer valor".


---

## 3. Ambiente e pré-condições

| Item | Valor medido |
| --- | --- |
| HEAD / branch | `57d70c3` / `main` |
| *Worktree* antes e depois | **174 entradas não commitadas** (idênticas — nenhuma tocada) |
| Backend executado | cópia `rsync` em `/tmp/gpros-func01/backend` montada em `/var/www/html` (o repositório **não** é servido nem alterado) |
| Container da aplicação | `gpros_func01_app` — imagem `gpros-grafica-runtime:local`, PHP **8.3.33**, `APP_ENV=testing`, `http://127.0.0.1:8099` |
| Banco | `gpros_grafica_tests` em `gpros_grafica_tests_mysql`, **103 migrations** aplicadas |
| Rede | `gpros_grafica_tests_network` |
| `preflight.php` | `[preflight] falhas=0` |
| Middleware | `module.permission` resolvido para `App\Http\Middleware\EnsureModulePermission` (alias verificado, não presumido) |
| Funcionalidades `commercial.*` | `commercial.catalog`, `commercial.categories`, `commercial.configurations`, `commercial.cost_rules`, `commercial.customers` |

O `bootstrap.php` **aborta** se o host/banco deixar de ser o de testes — nenhuma consulta foi feita no banco `dev`.

### 3.1 Fixtures (manifesto)

| Recurso | IDs | Observações |
| --- | --- | --- |
| Empresa A / B | `42725` / `42726` | CNPJs e e-mails únicos por execução |
| Itens | `13862` (A) · `13863` (sem aptidão) · `13864` (só rascunho) · `13865` (sem ficha) · `13866` (empresa B) | Códigos `FUNC01-A/Z/D/…/B` |
| Fichas | `11220`…`11223` | A tem **v1 ativa `15883`** e **v2 rascunho `15884`** |
| Materiais | `10414` (R$ 85,50) e `10415` (R$ 100,00) | consumo 0,002/un × fator 1.000 × perda 10% |
| Operação / recurso | `OP-…` / `RS-…` | setup 15 min, custo fixo R$ 50,00, capacidade 30 m²/h |
| Regra condicional | `943` — `FUNC01-R1` | `attribute_option_is(Brilhante)` → substitui a chapa pela de R$ 100,00 |
| Atores | `admin_a` (view/create/update), `view_a` (view), `none_a` (nenhuma), `admin_b` | login real; senha **não** versionada |

---

## 4. Superfície de rotas publicada (§5.2)

Extraída do roteador com os métodos e o middleware aplicado (`preflight.txt`):

| Método | Rota | Middleware |
| --- | --- | --- |
| GET | `api/v1/commercial/configurations` | `module.permission:commercial.configurations,view` |
| GET | `api/v1/commercial/configurations/options` | `module.permission:commercial.configurations,view` |
| GET | `api/v1/commercial/configurations/permissions` | `module.permission:commercial.configurations,view` |
| GET | `api/v1/commercial/configurations/{id}` | `module.permission:commercial.configurations,view` |
| POST | `api/v1/commercial/configurations` | `module.permission:commercial.configurations,create` |
| POST | `api/v1/commercial/configurations/{id}/copy` | `module.permission:commercial.configurations,create` |
| POST | `api/v1/commercial/configurations/{id}/preview` | `module.permission:commercial.configurations,update` |
| PUT | `api/v1/commercial/configurations/{id}` | `module.permission:commercial.configurations,update` |

**Exatamente 8 rotas** — `S9-01` compara a lista ordenada completa (não um subconjunto) e `S9-06` confirma a ausência de `snapshot`, `drift` e `DELETE`. A escolha de qual capacidade protege `preview` (**`update`**) foi validada no comportamento: `view_a` recebe **403** em `preview` (`S1-10`) e **200** em `GET /permissions` (`S1-06`).

---

## 5. Matriz de cenários

| Cenário | Requisito | Checks | Falhas | Veredito |
| --- | --- | --- | --- | --- |
| S1 — Sessão e autorização por funcionalidade | CB1-08, D-B1-07 | 15 | 0 | **PASS** |
| S2 — Listagem e opções de configuração | CB1-08 | 10 | 0 | **PASS** |
| S3 — Criação e *pin* da versão ativa | CB1-09 | 25 | 0 | **PASS** |
| S4 — Detalhe da configuração | CB1-10 | 9 | 0 | **PASS** |
| S5 — Alteração do rascunho | CB1-11 | 10 | 0 | **PASS** |
| S6 — Prévia de custo pelo motor | CB1-E07 | 46 | 0 | **PASS** |
| S7 — Isolamento multiempresa | §8.4 | 12 | 0 | **PASS** |
| S8 — Cópia da configuração | CB1-E06 | 10 | 0 | **PASS** |
| S9 — Superfície de rotas | §5.2 | 6 | 0 | **PASS** |
| **Total** | — | **143** | **0** | **9/9 PASS** |

`S9-05` é um check **informativo** (esperado `"(observado)"`, devolve a lista de rotas para o relatório): ele documenta e nunca reprova, portanto **142 dos 143 checks são assertivos**.

---

## 6. Detalhamento por cenário

### S1 — Sessão e autorização por funcionalidade (15/15)

- Sem token: **401** (`S1-01`).
- `GET /permissions` espelha a concessão do **perfil**, não do usuário: `admin_a` devolve `view/create/update = true` (`S1-02`…`S1-05`); `view_a` devolve `view = true` e `create/update = false` (`S1-06`…`S1-08`); `none_a` recebe **403** (`S1-09`).
- Negação **no servidor** para cada verbo: `POST /configurations` com `view_a` → **403** (`S1-08`); `GET /configurations` com `none_a` → **403** (`S1-09`); `POST /{id}/preview` com `view_a` → **403** (`S1-10`); `POST /{id}/copy` com `none_a` → **403** (`S1-11`); `GET /options` com `none_a` → **403** (`S1-12`).

### S2 — Listagem e opções (10/10)

- Listagem vazia **antes** de criar (`S2-01`…`S2-03`: `200`, `meta.total = 0`, `data = []`) — evidência de que o banco de testes estava limpo, sem resíduo de execução anterior.
- `GET /options` lista **apenas** itens com versão ativa: `["FUNC01-A","FUNC01-D","FUNC01-Z"]` (`S2-05`); o item **sem ficha** (`13865`) e o item **só com rascunho** (`13864`) ficam de fora — `FUNC01-D` aparece porque tem ficha, mas é recusado no `POST` (`S3-15`).
- Item A expõe **1** versão ativa (`S2-06`), a **`15883`** — a mesma que o `POST` vai pinar (`S2-07`), e **5** atributos (`S2-08`), com `Acabamento` obrigatório e opções `["Fosco","Brilhante"]` (`S2-09`/`S2-10`).

### S3 — Criação e *pin* da versão ativa (25/25)

- `POST` devolve **201** e a configuração nasce em **`draft`**, sem vínculo com orçamento (`S3-01`…`S3-03`).
- **A versão pinada é a ativa `15883` (v1)** — não a v2 em rascunho `15884` (`S3-04`/`S3-05`), com `version = 1` e `status = active` no envelope (`S3-06`/`S3-07`).
- Área derivada `0,9000 × 0,5000 = 0,4500` (`S3-09`), 4 escolhas gravadas (`S3-10`) e o valor textual vindo da opção (`S3-11`).
- **Persistência conferida no banco**, não só na resposta: `company_id = 42725`, `technical_sheet_version_id = 15883`, `status = draft` (`S3-12`…`S3-14`).
- Recusas com o código de contrato (§11.1): item sem versão ativa → **422 `configuration.item_without_active_version`** (`S3-15`/`S3-16`); item de outra empresa → **404 `configuration.item_not_found`** (`S3-17`/`S3-18`); escolha obrigatória ausente → **422 `configuration.required_choice_missing`** (`S3-19`/`S3-20`); **opção de outro atributo** do mesmo item → **422 `configuration.choice_foreign_option`** (§8.2 linha 4) (`S3-21`/`S3-22`); medida inválida na camada 1 → **422** com o erro apontando `width_m` (`S3-23`/`S3-24`).
- Depois de **cinco** recusas o banco continua com **1** configuração (`S3-25`): nenhuma escrita parcial.

### S4 — Detalhe (9/9)

`GET /{id}` devolve `200` com id, 4 escolhas, área `0,4500`, versão pinada `15883` e as medidas `0,9000 × 0,5000` (`S4-01`…`S4-07`); inexistente → **404 `configuration.not_found`** (`S4-08`/`S4-09`).

### S5 — Alteração do rascunho (10/10)

- `PUT` devolve **200** com a mensagem de contrato (`S5-01`/`S5-02`) e **substitui as escolhas por inteiro** (4 → 2, `S5-03`).
- Item e versão pinada **não** mudam nem quando o payload tenta enviá-los (`S5-04`/`S5-05`, banco em `S5-09`), e a situação continua `draft` (`S5-06`).
- Escolha incoerente → **422 `configuration.choice_foreign_option`** (`S5-07`/`S5-08`) e as 2 escolhas persistidas permanecem intactas (`S5-10`).

### S6 — Prévia de custo pelo motor (46/46)

Ver a tabela da §7. Além dos números: `ready = true`, `status = active`, `blockers = []`, `version = 1` (`S6-03`…`S6-06`); a prévia **não grava nada** — 5 contadores (`configurations`, `choices`, `snapshots`, `audit`, `stage_materials`) e 2 *digests* (`version_digest`, `configuration_digest`) idênticos antes/depois, incluindo `snapshots = 0` (`S6-38-*`); e a configuração segue `draft` com as escolhas intactas (`S6-39`/`S6-40`).

### S7 — Isolamento multiempresa (12/12)

- Token da empresa **B** sobre a configuração de **A**: **404** em `GET` (`S7-01`), `PUT` (`S7-03`), `preview` (`S7-04`) e `copy` (`S7-05`) — **404, não 403**, para não vazar existência.
- Listagem de B continua **vazia** (`S7-06`/`S7-07`), inclusive com `company_id` na *query* (`S7-08`).
- `POST` com `company_id` **forjado** no corpo devolve **201**, mas a configuração é gravada na empresa **do token** (`42725`) e a empresa B segue com **0** configurações (`S7-09`…`S7-11`); as escolhas de A ficam intactas (`S7-12`).

### S8 — Cópia (10/10)

`POST /{id}/copy` → **201** com a mensagem de contrato (`S8-01`/`S8-02`); é um **registro novo** (`S8-03`), em `draft` (`S8-04`), com as **mesmas escolhas** (`S8-05`), a **mesma versão pinada `15883`** (`S8-06`) e **sem** vínculo com orçamento (`S8-07`). O banco ganha exatamente **uma** linha (`S8-08`) e a auditoria registra `quote_item_configuration.copied` com a **origem `3494`** (`S8-09`/`S8-10`).

### S9 — Superfície de rotas (6/6)

8 rotas, na ordem, iguais à lista esperada (`S9-01`); `POST /{id}/snapshot`, `GET /{id}/snapshot` e `GET /{id}/drift` → **404** (`S9-02`…`S9-04`); nenhuma rota de `snapshot`, `drift` ou `DELETE` publicada (`S9-06`); `S9-05` apenas lista as rotas para o relatório.



---

## 7. Números do motor pela API (`POST /{id}/preview`)

Todas as colunas vêm do envelope de resposta (`data.result.totals`), sem recontagem na tela ou no roteiro.

| Quantidade | Lotes | Material | Tempo | Preparação | Total | Custo unitário | Regra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 500 | 1 | `94.0500` | `530.0000` | `20.0000` | `644.0500` | `1.288100` | — |
| 1.000 | 1 | `188.1000` | `1030.0000` | `20.0000` | `1238.1000` | `1.238100` | — |
| 2.000 | 2 | `376.2000` | `2060.0000` | `40.0000` | `2476.2000` | `1.238100` | — |
| 1.000 (Brilhante) | 1 | `220.0000` | `1030.0000` | `20.0000` | `1270.0000` | `1.270000` | `FUNC01-R1` |

Leituras que a rodada autoriza:

1. **Escala exata com a quantidade** — material e tempo dobram de 1.000 para 2.000, a preparação passa a **2 lotes** (`40 = 2 × 20`) e o custo unitário **converge** (`1.288100` no lote parcial de 500 → `1.238100` em lote cheio).
2. **Os números homologados do `GRAF-BASE-04.C1` são reproduzidos pela API do Comercial**: `188,1000 / 1030,0000 / 20,0000 / 1238,1000` e `unit_cost 1,238100` (`S6-09`…`S6-13`), o que fecha a ponta "ficha técnica → configuração comercial" do lado do motor.
3. **A regra condicional decide de verdade** (não aplica sempre): no lado `Fosco` não há regra nem substituição (`S6-14`/`S6-15`); no lado `Brilhante` a regra aparece em `composition.applied_rules`, **um** material é substituído (`10414` → `10415`, `S6-31`…`S6-33`), o material vira `220,0000` (`2,2 × R$ 100,00`) e o total `1270,0000` (`S6-34`…`S6-36`). A substituição também vem no `result` do motor (`S6-37`).
4. **A prévia é pura**: nenhum `snapshot` gravado, contadores e *digests* de versão/configuração idênticos antes e depois (`S6-38-*`).

---

## 8. Evidência independente de banco (`dbstate.json`)

Lida por `SELECT` depois da rodada, **sem** passar pela API:

| Configuração | Empresa | Item | Versão pinada | Situação | Medidas | Vínculo |
| --- | --- | --- | --- | --- | --- | --- |
| `3494` | `42725` | `13862` | `15883` | `draft` | 0,9000 × 0,5000 | 0 |
| `3495` (Brilhante) | `42725` | `13862` | `15883` | `draft` | 0,9000 × 0,5000 | 0 |
| `3496` (`company_id` forjado) | `42725` | `13862` | `15883` | `draft` | 0,9000 × 0,5000 | 0 |
| `3497` (cópia de `3494`) | `42725` | `13862` | `15883` | `draft` | 0,9000 × 0,5000 | 0 |
| `3498` (controle negativo) | `42725` | `13862` | `15883` | `draft` | 0,9000 × 0,5000 | 0 |

- **9 escolhas** no total, coerentes com o histórico da rodada: `3494` com `Fosco` + texto `"alterado pela validação"` (após o `PUT` integral); `3495`/`3498` com `Brilhante`; `3497` cópia fiel de `3494`.
- **`quote_item_cost_snapshots = 0`** — confirmação, no banco, de que `preview` não persiste.
- **10 linhas de auditoria**, todas com `origin = api`: 4 × `technical_sheet.created` (fixtures), `quote_item_configuration.created` para `3494`, `updated` para `3494` (o `PUT`), `created` para `3495` (`Brilhante`), `3496` (`company_id` forjado) e `3498`, e **`quote_item_configuration.copied`** para `3497` — a ação de cópia só aparece na cópia, não no original.
- **Nenhuma linha** em `company_id = 42726` (empresa B) em nenhuma tabela (§11.1).

---

## 9. Controle negativo NC-1 — a medição não é tautológica

`negcontrol.php` prova que o caminho **banco → motor → HTTP → expectativa** está sendo medido de fato, sem tocar em código de produto:

| Passo | Ação | Resultado |
| --- | --- | --- |
| 1 | `POST` configuração `Brilhante` | **201** |
| 2 | `preview` Q=1.000 | regra `["FUNC01-R1"]`, total **`1270.0000`**, 1 substituição |
| 3 | `UPDATE item_cost_effect_rules SET is_active = 0 WHERE id = 943` | mutação aplicada |
| 4 | `preview` Q=1.000 | regras **`[]`**, total **`1238.1000`**, 0 substituições |
| 5 | **A mesma expectativa do roteiro** reavaliada contra o mutante | **reprova** (`false`) — é isto que impede o *falso verde* |
| 6 | `UPDATE ... is_active = 1` | reversão aplicada |
| 7 | `preview` Q=1.000 | regra `["FUNC01-R1"]`, total **`1270.0000`**, 1 substituição — **idêntico ao passo 2** |

`[nc] falhas=0`: a expectativa original volta a passar **somente** depois da reversão. O controle cobre também o lado "não-escrita" da prévia (contadores `configurations=5`, `choices=9`, `snapshots=0` ao final).

---

## 10. Limpeza do ambiente

| Tabela | Antes | Depois |
| --- | --- | --- |
| `quote_item_configurations` | 5 | **0** |
| `quote_item_configuration_choices` | 9 | **0** |
| `quote_item_cost_snapshots` | 0 | **0** |
| `technical_sheets` / `technical_sheet_versions` | 4 / 8 | **0 / 0** |
| `technical_sheet_stage_materials` | 4 | **0** |
| `item_cost_effect_rules` | 1 | **0** |
| `catalog_items` | 5 | **0** |
| `users` / `groups` / `companies` | 5 / 5 / 3 | **1 / 1 / 1** (as pré-existentes) |

24 tabelas sofreram deleção dirigida por `company_id ∈ {42725, 42726}` mais `companies`; **resíduo por tabela = `[]`** e `empresas restantes com os ids = 0`. O banco de testes volta ao estado anterior à rodada (sobram apenas as linhas pré-existentes).

---

## 11. Achados, defeitos e pendências

### 11.1 Defeitos de produto

**Nenhum.** Nenhuma resposta divergiu do contrato, nenhum código de erro divergiu de §11.1 do `GRAF-COM-B1-ARQ-02`, e nenhuma escrita indevida foi observada (§8).

### 11.2 Observações (não são defeitos)

| ID | Observação |
| --- | --- |
| OBS-01 | `S9-05` é check **informativo** por desenho (`esperado = "(observado)"`); documenta a superfície e nunca reprova. Contabilizado em 143, mas apenas **142** checks são assertivos. |
| OBS-02 | **387 × 407 explicado por inspeção:** `git ls-tree -r HEAD -- tests` soma **387** métodos `public function test`; o *worktree* soma **407**. A diferença de **20** é exatamente `backend/tests/Feature/ItemConfigurationHttpTest.php`, que está **não versionado** (`??` em `git status`). Logo 407 é a contagem do estado atual de trabalho e 387 a do HEAD — não há teste "sumido". |
| OBS-03 | `*.log` é ignorado pelo repositório (`.gitignore:62`). Por isso as saídas foram preservadas como **`.txt`/`.json`** em `docs/reports/evidence/GRAF-COM-B1-FUNC-01/` (versionáveis), mantendo os `.log` brutos apenas na pasta temporária. |
| OBS-04 | O índice do CodeGraph marca `ItemConfigurationController::preview` (linha 190) e `::copy` (225) como *"no covering tests found"* — é ausência de **aresta estática** (os testes exercitam via HTTP), não ausência de teste. Esta validação funcional cobre justamente esse caminho. |
| OBS-05 | Para que "opção de outro atributo" (§8.2 linha 4) fosse um caso **cross-attribute real**, a *fixture* ganhou o atributo de seleção única `Laminação` com a opção `Soft Touch`; o item A passou a ter **5** atributos (`S2-08`). Ajuste **na fixture**, não no produto. |
| OBS-06 | A validação é **não transacional** por exigência do alvo (servidor HTTP em outro processo exige dados *commitados*), por isso existe `cleanup.php` com resíduo verificado `[]` (§10). |
| OBS-07 | A tabela `audit_log` usa as colunas `entity` / `entity_id` (não `entity_type`); o script de evidência foi ajustado — o produto está correto. |
| OBS-08 | `S6-37` tolera `to_material_id` **ou** `material_id` no `result` do motor; na rodada veio `to_material_id` (`10415`), portanto a tolerância não foi usada para "passar por cima" de nada. |
| OBS-09 | 42 chamadas HTTP registradas com `Authorization` presente; **nenhum** token, senha ou `Bearer` aparece no `qa-report.json` (payload e resposta do login saem como `<redacted>`; `grep` por `Password#123` retorna **0**). |
| OBS-10 | O *worktree* permanece com **174** entradas não commitadas, **idênticas** antes e depois da rodada; `HEAD = 57d70c3`, branch `main`. Nenhum arquivo de produto, migration, seeder, dependência ou `frontend/` foi tocado. |

### 11.3 Pendências

| ID | Pendência | Prioridade |
| --- | --- | --- |
| FUNC01-P01 | O *harness* (`bootstrap`, `fixtures`, `preflight`, `qa`, `dbstate`, `negcontrol`, `cleanup`) está versionado apenas como **evidência** em `docs/reports/evidence/GRAF-COM-B1-FUNC-01/scripts/`, não como runner em `infrastructure/tests/`. Promover é decisão de processo. | Média |
| FUNC01-P02 | `backend/tests/Feature/ItemConfigurationHttpTest.php` (20 testes) segue **não versionado** — é a origem da diferença 387 × 407 (OBS-02). | Alta |
| FUNC01-P03 | A listagem `GET /configurations` foi validada **vazia** (`S2-02`/`S2-03`) e **escopada** (`S7-06`…`S7-08`), mas **não** foi comparada linha a linha com configurações existentes nem exercitada com paginação/filtros. | Média |
| FUNC01-P04 | `copy` foi validada uma vez por execução; **idempotência/concorrência** (duas cópias simultâneas, unicidade) não foi exercitada. | Baixa |
| FUNC01-P05 | Nenhuma rodada de **interface** (`frontend/`) nesta SPEC: o consumo do contrato pela tela do Comercial não é objeto desta validação. | Baixa |
| FUNC01-P06 | O *worktree* com 174 entradas não commitadas precisa ser **separado em commits** por entrega antes de qualquer deploy. | Alta |
| FUNC01-P07 | O controle negativo cobre a cadeia do motor e da regra condicional (`NC-1`); **não** há controle negativo dedicado a cada check de autorização/isolamento (a prova ali é comportamental: 403/404 contra 200). | Baixa |


---

## 12. Ferramentas de análise utilizadas

- **CodeGraph** (`codegraph_explore` sobre `ItemConfigurationController`, `ItemConfigurationService`, `preview`, `copy`, `permissions`, `options` e rotas do Comercial): confirmou a cadeia `Routes/api.php → ItemConfigurationController → ItemConfigurationService / ItemConfigurationOptionsService / PermissionService / CompositionAssembler → QuoteItemConfigurationPresenter`, o *blast radius* de `ItemConfigurationService` (21 chamadores) e a ausência de aresta estática de teste para `preview`/`copy` (OBS-04). Índice **atualizado** (nenhum `codegraph sync` necessário).
- Leitura direta complementar: `backend/app/Modules/Commercial/Routes/api.php`, `Controllers/ItemConfigurationController.php`, `Services/ItemConfigurationService.php`, `Services/CompositionAssembler.php`, `Presenters/QuoteItemConfigurationPresenter.php`, `Auth/Middleware/CompanyContext.php`.

---

## 13. Rastreabilidade das evidências

Pasta `docs/reports/evidence/GRAF-COM-B1-FUNC-01/`:

| Arquivo | Conteúdo |
| --- | --- |
| `preflight.txt` | ambiente, migrations (103), colunas verificadas, *alias* do middleware, planos/funcionalidades e **superfície de rotas** — `[preflight] falhas=0` |
| `fixtures.txt` | IDs criados (`companies 42725/42726`, `items 13862…13866`, `rule 943`) |
| `qa-run.txt` | resumo da execução: `[qa] 143 checks, 0 failed` + 9 linhas `[PASS] S1…S9` |
| `qa-report.json` | relatório completo: `totals {checks:143, failed:0}`, 9 cenários com `requirement`/`verdict`, **143 checks** (`expected`/`actual`/`pass`) e **42 chamadas HTTP** com segredos redigidos |
| `checks.txt` | matriz `id \| descrição \| esperado \| observado \| resultado` |
| `dbstate.txt` / `dbstate.json` | leitura direta do banco (5 configurações, 9 escolhas, 8 versões, 10 auditorias, 0 snapshots) |
| `negcontrol.txt` / `negcontrol.json` | controle negativo NC-1 (7 passos, `falhas=0`) |
| `cleanup.txt` / `cleanup.json` | deleções por tabela, contadores antes/depois, resíduo `[]` |
| `smoke.txt` | verificação mínima de login/envelope (`data.token`) |
| `scripts/*.php` | `bootstrap`, `fixtures`, `preflight`, `smoke`, `qa`, `dbstate`, `negcontrol`, `cleanup` — reprodução integral |

---

## 14. Reprodutibilidade

```bash
# 1) pré-condições e contrato de rotas
docker exec gpros_func01_app php /opt/out/scripts/preflight.php

# 2) fixtures descartáveis (grava manifest.json)
docker exec gpros_func01_app php /opt/out/scripts/fixtures.php

# 3) validação funcional S1…S9 (grava qa-report.json)
docker exec gpros_func01_app php /opt/out/scripts/qa.php

# 4) evidência de banco, controle negativo e limpeza
docker exec gpros_func01_app php /opt/out/scripts/dbstate.php
docker exec gpros_func01_app php /opt/out/scripts/negcontrol.php
docker exec gpros_func01_app php /opt/out/scripts/cleanup.php
```

O `qa.php` **exige banco limpo de configurações** (`S2-02` espera `meta.total = 0`); portanto a ordem `fixtures → qa` é de execução única por rodada e a reexecução só é válida depois de `cleanup.php`.

---

## 15. Veredito

> **APROVADO — 143 checks, 0 falhas, 9/9 cenários PASS. Sem defeito de produto, sem alteração de código, sem commit.**

Não há **STOP** nesta entrega: as pré-condições foram satisfeitas (banco limpo, 103 migrations, middleware correto), as evidências são de **HTTP real + banco real** e o aparato foi provado não tautológico (`NC-1`). As pendências `FUNC01-P01…P07` são de **processo/cobertura**, não de comportamento observado; `FUNC01-P02` e `FUNC01-P06` (versionamento do teste HTTP e separação do *worktree*) devem ser resolvidas antes do commit/deploy, pelo mesmo motivo que já aparecem nas entregas `GRAF-COM-B1-F0/F1`.

