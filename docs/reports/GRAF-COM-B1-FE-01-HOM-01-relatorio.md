# GRAF-COM-B1-FE-01-HOM-01 — homologação integrada do workspace de configuração comercial

**Documento:** relatório de homologação · **Fase:** GRAF-COM-B1-FE-01-HOM-01
**Produto:** GPROS Gráfica · **Data:** 17 de novembro de 2026 · **Revisão:** R0
**Branch:** `main` · **HEAD:** `20e2c6b` · **Commit nesta rodada:** não · **Push/deploy:** não
**Escopo da rodada:** **somente validação** — nenhum arquivo de `backend/` ou `frontend/` alterado

## §0 — Controle do documento

| Item | Situação |
| --- | --- |
| Objetivo | Homologar de ponta a ponta, em navegador real, a superfície de tela entregue na `GRAF-COM-B1-FE-01` (ação **"Configurar"** no Catálogo → `ItemConfigurationWorkspace` → `CB1-E01`…`CB1-E06` → Laravel), incluindo portão de permissão e isolamento multiempresa |
| Tipo de entrega | **Homologação** — 1 roteiro CDP novo, 1 JSON de resultado, 3 capturas, 1 relatório |
| Código de produto | **não** tocado (0 arquivos de `backend/`, 0 de `frontend/`) |
| Migration / seeder / dependência | **não** (nenhuma migration executada, nenhum dado criado, nenhuma permissão concedida) |
| Cenários aprovados | **1 de 8** (`HOM-08`) + **2 de 8** com o **lado negativo** aprovado (`HOM-01`, `HOM-02`) |
| Cenários não executados | **7 de 8** (`HOM-01`…`HOM-07` na direção positiva) |
| Bloqueio | **ambiente**, não código: o banco de desenvolvimento **não tem o escopo `commercial.configurations`**, as concessões e as tabelas de configuração — `CB1-E01`…`CB1-E06` respondem **403** para **todos** os perfis, inclusive o administrador |
| Veredito | **NÃO HOMOLOGADO — STOP** (a FE-01 permanece **CONCLUÍDO (R0)** como código; a homologação integrada está impedida por provisionamento do ambiente) |
| Evidências | `docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-01/` — `gpros-fe01-hom01-qa.mjs`, `hom01-qa.json`, `hom01-run.log`, `01-catalogo-sem-acao-configurar.png`, `02-workspace-acesso-restrito.png`, `03-rota-raiz-sem-listagem.png` |

## §1 — Objetivo e método

### 1.1 O que se pretendia provar

A `GRAF-COM-B1-FE-01` entregou a tela e validou-se por `tsc --noEmit`, `next build`
(51 rotas) e 45 testes de núcleo puro. O que **não** estava provado era o
comportamento **integrado**: a ação do catálogo aparecendo só para quem tem
`commercial.configurations.view`, a navegação para o item correto, o workspace
hidratando por `CB1-E02`/`CB1-E05`, a criação por `CB1-E04`, o salvamento por
`CB1-E06`, o tratamento de `403/404/409/422` vindos do Laravel, o isolamento
entre empresas e a contenção do incremento (sem E07/E08, sem exclusão, sem menu,
sem cálculo de preço).

### 1.2 Como foi conduzido

| Decisão | Motivo |
| --- | --- |
| **Navegador real** (`Chrome` headless + CDP, viewport 1600 × 1000) | a homologação exige o comportamento do React/Next em execução, não o do teste puro |
| **Login real pela tela** | a sessão, o `company_id` e o `group_id` vêm do backend; nenhum token forjado |
| **Backend real, sem interceptação** | todas as respostas observadas no §6 saíram do Laravel de desenvolvimento (`gpros-grafica-dev`); o roteiro **não** habilita mocking de `Fetch`/`Network` |
| **Nenhuma escrita no produto** | o roteiro não envia `POST`/`PUT`/`PATCH`/`DELETE`; a contagem é registrada e reportada (`HOM08-3`…`HOM08-5`) |
| **Nenhum ajuste de ambiente** | criar usuário, conceder permissão ou rodar migration alteraria o objeto homologado; a §9 registra o que ficou impedido por isso |

O roteiro mede também o **lado negativo** do portão (ação escondida, ausência de
menu e de listagem global, nenhuma chamada a prévia/cópia) — é o que o ambiente
atual permite observar com valor probatório.

## §2 — Ambiente medido (não presumido)

### 2.1 Stack

| Componente | Estado observado |
| --- | --- |
| Entrada única | `http://127.0.0.1:8090` (nginx 1.31.8 → Next + `/api/v1` → PHP 8.3.35) |
| Containers `gpros_grafica_dev_*` | 7 em execução: `nginx`, `frontend`, `backend`, `worker`, `scheduler`, `mysql` (healthy), `redis` (healthy) |
| `GET /api/v1/health` | **200** |
| Banco | MySQL 8.0.46, schema `gpros_grafica_dev` — consultado **somente leitura** (`SELECT`) |
| Origem da stack | estava parada (containers `Exited (255)`); foi iniciada para esta rodada e **mantida em execução** ao final |

### 2.2 Identidade usada

| Atributo | Valor observado |
| --- | --- |
| E-mail | `admin@gpros-grafica.test` (credencial de provisionamento local, fora do repositório) |
| `user.id` / `company_id` / `group_id` | `2` / `2` / `2` |
| `role` | `admin` |
| Login pela tela | concluído — redirecionou para `/meu-trabalho`, token em `localStorage` |
| Resultado em `CB1-E01` | **403** |

**O administrador do tenant é recusado** — o que já indica que a falha não é de
concessão por perfil, e sim de existência do escopo.

### 2.3 Banco de desenvolvimento — o que existe para o Comercial

```sql
SELECT slug, is_active FROM modules WHERE slug LIKE 'commercial%' ORDER BY slug;
```

| `slug` | `is_active` |
| --- | --- |
| `commercial` | 1 |
| `commercial.catalog` | 1 |
| `commercial.categories` | 1 |
| `commercial.customers` | 1 |

`commercial.configurations` e `commercial.cost_rules` **não existem**.

```sql
SELECT m.slug, COUNT(*) FROM group_module_permissions gmp
  JOIN modules m ON m.id = gmp.module_id
 WHERE m.slug LIKE 'commercial%' GROUP BY m.slug;
```

| `slug` | concessões |
| --- | --- |
| `commercial` / `commercial.catalog` / `commercial.categories` / `commercial.customers` | 3 cada |
| `commercial.configurations` | **0** (o escopo não existe para ser concedido) |

```sql
SELECT table_name FROM information_schema.tables
 WHERE table_schema='gpros_grafica_dev' AND table_name LIKE 'quote_item%';
```

**0 linhas** — `quote_item_configurations` e `quote_item_configuration_choices`
não foram criadas.

```sql
SELECT migration FROM migrations
 WHERE migration LIKE '2026_11_04_1200%' OR migration LIKE '2026_11_05_1200%';
```

**0 linhas.** Os quatro arquivos **existem** em `backend/database/migrations-core/`
(`2026_11_04_120000_provision_commercial_cost_scopes_navigation.php`,
`2026_11_04_120100_provision_commercial_cost_rules_permissions.php`,
`2026_11_05_120000_create_quote_item_configurations_table.php`,
`2026_11_05_120100_create_quote_item_configuration_choices_table.php`) e **não
foram aplicados** no banco de desenvolvimento.

### 2.4 Volume de dados

| Medida | Valor |
| --- | --- |
| `companies` | **1** |
| `users` | **1** |
| `groups` | **4** |
| Itens de catálogo visíveis na tela | **5** |

## §3 — Causa-raiz do bloqueio (localizada no código e confirmada na resposta)

O portão das rotas `CB1-E*` é `module.permission:commercial.configurations,<ability>`
(`backend/app/Modules/Commercial/Routes/api.php:116-149`). O middleware resolve o
escopo **antes** de consultar a concessão:

```php
$module = Module::query()
    ->where('slug', $moduleSlug)
    ->where('is_active', true)
    ->first();

if (!$module || !$this->userCanAccessRole($user, $module->role_required)) {
    return response()->json(['message' => 'Forbidden'], 403);
}
```

`backend/app/Http/Middleware/EnsureModulePermission.php:23-31`

Os dois ramos de `403` têm corpos distintos, o que permite separar as causas sem
instrumentar o backend:

| Ramo | Corpo |
| --- | --- |
| escopo inexistente/inativo **ou** papel incompatível | `{"message":"Forbidden"}` |
| escopo existe, mas o grupo não tem a permissão | `{"message":"Você não possui permissão para acessar esta funcionalidade."}` |

**Observado em `CB1-E01`: `{"message":"Forbidden"}`** — portanto a falha é a
**ausência da linha `commercial.configurations` em `modules`**, coerente com o
`SELECT` do §2.3. Não é falta de concessão por perfil (o corpo seria o outro) e
não há bypass de administrador nesse middleware.

**Controle positivo do mesmo token e do mesmo tenant** (mesma sessão, outra rota
protegida por `module.permission:commercial.catalog,view`):

```
GET /api/v1/catalog/items?per_page=1  ->  200   (meta.total = 5)
```

Ou seja: sessão válida, empresa válida, portão funcionando — o único elemento
ausente é o escopo de configurações.

### 3.1 O que aconteceria mesmo com o escopo concedido

| Cenário | Consequência medida |
| --- | --- |
| `CB1-E01` com escopo e concessão | responderia `200` com o conjunto de habilidades |
| `CB1-E03`/`CB1-E04`/`CB1-E05`/`CB1-E06` | falhariam no **banco**: `quote_item_configurations` não existe (§2.3), logo `500` e não o `404`/`409`/`422` do contrato |
| `HOM-03`/`HOM-04`/`HOM-05` | continuariam não executáveis |

O bloqueio é, portanto, **duplo** (escopo + schema) e só se resolve com as
migrations de `migrations-core` aplicadas e o escopo concedido — ato de
provisionamento/deploy, **não** de homologação.

## §4 — Roteiro executado

| Item | Valor |
| --- | --- |
| Roteiro | `docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-01/gpros-fe01-hom01-qa.mjs` (507 linhas) |
| Driver | Node 22 (`WebSocket` nativo) + `Google Chrome --headless=new`, viewport 1600 × 1000 |
| Interceptação | **nenhuma** (`Fetch` desabilitado; `Network` só observa) |
| Sintaxe | `node --check` → **OK** |
| Execução | `node gpros-fe01-hom01-qa.mjs` → **EXIT=0** |
| Verificações | **14/14 aprovadas** (`totals.failed = 0`) |
| Erros de console | **0** |
| Métodos não seguros | **0** (apenas o `POST /auth/login` do login real) |
| Saídas | `hom01-qa.json`, `hom01-run.log`, 3 capturas PNG |

As chamadas a `GET /api/v1/commercial/configurations/permissions` aparecem **duas
vezes por tela** no JSON: é o duplo disparo de efeitos do `StrictMode` do
`next dev`, ambos recusados com `403` (nenhuma resposta foi reaproveitada).

## §5 — Resultado por cenário

### 5.1 Quadro-resumo

| Cenário | Objeto homologado | Resultado | Base |
| --- | --- | --- | --- |
| **HOM-01** | Entrada pelo Catálogo: ação **"Configurar"** só com `commercial.configurations.view`, navegação para o item correto, ausência de menu/listagem global | **NÃO EXECUTADO** (direção positiva) — **lado negativo aprovado 5/5** | §5.2 |
| **HOM-02** | Carregamento do workspace por `CB1-E01`/`CB1-E02` com o item e as características | **NÃO EXECUTADO** — **lado negativo aprovado 4/4** | §5.3 |
| **HOM-03** | Criação da configuração (`CB1-E03`/`CB1-E04`), rascunho pinado na versão ativa | **NÃO EXECUTADO** | §9 |
| **HOM-04** | Atualização/salvamento por `CB1-E05`/`CB1-E06` com payload substitutivo | **NÃO EXECUTADO** | §9 |
| **HOM-05** | Releitura após salvar (persistência real, `area_m2` derivado no servidor) | **NÃO EXECUTADO** | §9 |
| **HOM-06** | Tratamento de `403`/`404`/`409`/`422` do backend real | **NÃO EXECUTADO** — `403` real observado e classificado; `404`/`409`/`422` inalcançáveis | §9 |
| **HOM-07** | Isolamento multiempresa (empresa A não lê/grava dado de B) | **NÃO EXECUTADO** | §9 |
| **HOM-08** | Contenção do incremento: sem E07/E08, sem exclusão, sem menu, sem listagem, sem cálculo de preço | **APROVADO 5/5** | §5.4 |

### 5.2 HOM-01 — entrada pelo Catálogo (lado negativo)

Passo `hom-01-catalogo`, tela `/catalogo`, 5 linhas de catálogo renderizadas.

| ID | Verificação | Esperado | Observado | Situação |
| --- | --- | --- | --- | --- |
| `HOM01-1` | item ativo listado para o perfil | ≥ 1 linha | **5 linhas** (1ª: `Adesivacao veicular completa (04.B)` · `HML04B-ADE` · `Ativo`) | aprovado |
| `HOM01-2` | ação **"Configurar"** não aparece sem permissão efetiva | 0 botões | **0** `[aria-label^="Configurar item"]` · `CB1-E01` → **403** | aprovado |
| `HOM01-3` | catálogo continua operável nas demais ações | ≥ 1 ação | **5** botões `[aria-label^="Editar item"]` | aprovado |
| `HOM01-4` | ausência de entrada de menu | 0 menções a "Configurações comerciais" | **nenhuma menção** | aprovado |
| `HOM01-5` | catálogo não exibe cálculo monetário | 0 ocorrências de `R$` | **0** | aprovado |

O que **não** foi possível provar: que a ação **aparece** para quem tem a
permissão e que o clique **leva ao item correto**. Sem a linha do escopo em
`modules`, `CB1-E01` responde `403` para qualquer perfil e o conjunto de
habilidades resolve vazio — o ramo positivo do componente nunca é exercitado.
Aprovado apenas o requisito "ação disponível **somente** quando autorizada"
(direção negativa), o que **não** substitui o critério completo.

### 5.3 HOM-02 — carregamento do workspace (lado negativo)

Passo `hom-02-workspace`, rota `/configuracoes-comerciais/nova?item=3`.

| ID | Verificação | Esperado | Observado | Situação |
| --- | --- | --- | --- | --- |
| `HOM02-1` | `CB1-E01` é chamado e recusado pelo backend real | `403` | `GET /api/v1/commercial/configurations/permissions` → **403** | aprovado |
| `HOM02-2` | tela cai no estado de acesso restrito | título + escopo citado | `Acesso restrito` = `true`, menção a `commercial.configurations.view` = `true` | aprovado |
| `HOM02-3` | nenhum formulário de medidas sem permissão | 0 campos, 0 submit | `width=false`, `height=false`, `submit=0` | aprovado |
| `HOM02-4` | estado restrito não exibe cálculo monetário | 0 `R$` | **0** | aprovado |

Consequência direta: `CB1-E02` (options) e os demais `CB1-E*` **nunca foram
chamados** — não há como homologar hidratação, criação ou salvamento.

### 5.4 HOM-08 — contenção do incremento (aprovado)

| ID | Verificação | Esperado | Observado | Situação |
| --- | --- | --- | --- | --- |
| `HOM08-1` | `/configuracoes-comerciais` não é listagem administrativa | sem tabela | `pathname=/configuracoes-comerciais`, `tabela=false`, página **404** do Next | aprovado |
| `HOM08-2` | nenhuma chamada a `CB1-E07` (prévia) / `CB1-E08` (cópia) | 0 | **0** | aprovado |
| `HOM08-3` | nenhuma escrita na superfície de configurações | 0 | **0** | aprovado |
| `HOM08-4` | nenhum `DELETE` em rota alguma | 0 | **0** | aprovado |
| `HOM08-5` | nenhum método não seguro fora do login | 1 (`POST /auth/login`) | apenas o login | aprovado |

Conferência estática complementar nos 5 arquivos da FE-01 (o navegador não
exercita os caminhos, então o código é a evidência primária aqui):

| Arquivo | `preview` | `copy` | `delete`/excluir | `R$` |
| --- | --- | --- | --- | --- |
| `frontend/services/itemConfigurationService.ts` | 1 (comentário que **nega** E07) | 1 (idem, E08) | 0 | 0 |
| `frontend/lib/itemConfiguration.ts` | 0 | 0 | 1 (comentário "`delete` **não** existe") | 0 |
| `.../configuracoes-comerciais/ItemConfigurationWorkspace.tsx` | 0 | 0 | 2 (comentário + `delete next[key]` de objeto JS) | 0 |
| `.../configuracoes-comerciais/nova/page.tsx` | 0 | 0 | 0 | 0 |
| `.../configuracoes-comerciais/[id]/page.tsx` | 0 | 0 | 0 | 0 |

Nenhuma ocorrência é chamada HTTP, ação de tela, formatação monetária ou cálculo:
a contenção declarada no relatório da FE-01 (§1.3) se sustenta no código e no
tráfego observado.

## §6 — Evidência HTTP (backend real, sem interceptação)

| Passo | Método | Rota | Status | Corpo |
| --- | --- | --- | --- | --- |
| `hom-01-catalogo` | `GET` | `/api/v1/commercial/configurations/permissions` | **403** | `{"message":"Forbidden"}` |
| `hom-01-catalogo` | `GET` | `/api/v1/commercial/configurations/permissions` | **403** | idem (duplo efeito do `StrictMode`) |
| `hom-02-workspace` | `GET` | `/api/v1/commercial/configurations/permissions` | **403** | idem |
| `hom-02-workspace` | `GET` | `/api/v1/commercial/configurations/permissions` | **403** | idem |
| controle | `GET` | `/api/v1/catalog/items?per_page=1` | **200** | `meta.total = 5` |

Reprodução fora do navegador (mesma sessão, mesmo tenant):

```
$ curl -s -o /dev/null -w '%{http_code}\n' \
    -H "Authorization: Bearer $TOKEN" -H 'Accept: application/json' \
    http://127.0.0.1:8090/api/v1/commercial/configurations/permissions
403
$ # corpo: {"message":"Forbidden"}

$ curl -s -o /dev/null -w '%{http_code}\n' \
    -H "Authorization: Bearer $TOKEN" -H 'Accept: application/json' \
    'http://127.0.0.1:8090/api/v1/catalog/items?per_page=1'
200
```

Nenhuma resposta `404`, `409` ou `422` de configuração foi produzida — nem por
interceptação: o roteiro não simula backend, e simular aqui daria um verde sem
valor probatório.

## §7 — Evidência de navegador

| Arquivo | Tela | O que prova |
| --- | --- | --- |
| `01-catalogo-sem-acao-configurar.png` | `/catalogo` | 5 linhas de catálogo sem nenhuma ação "Configurar"; "Editar" presente — a diferença entre as duas é exatamente o portão de permissão |
| `02-workspace-acesso-restrito.png` | `/configuracoes-comerciais/nova?item=3` | estado "Acesso restrito" com o escopo citado, sem campos de medida e sem `submit` |
| `03-rota-raiz-sem-listagem.png` | `/configuracoes-comerciais` | 404 do Next — não existe listagem administrativa de configurações |

Conferência visual das capturas: o grupo **Comercial** da navegação traz apenas
**Clientes** e **Catálogo** (nenhuma entrada de configurações); a coluna **Ações**
do catálogo tem somente editar e alternar status — o ícone de configuração
simplesmente não é renderizado. (O `innerText` do grid perde o kerning do CSS em
alguns nomes; as capturas mostram os rótulos íntegros.)

Resultado agregado do roteiro (`hom01-qa.json`): `totals = { checks: 14, passed: 14,
failed: 0 }`, `consoleErrors = 0`, `unsafe = []`, `login.pathname = "/meu-trabalho"`.

## §8 — Divergências e achados

| ID | Achado | Classificação |
| --- | --- | --- |
| `A-01` | O banco de desenvolvimento **não tem** `commercial.configurations` em `modules`, nem concessões, nem `quote_item_configurations` — as migrations de `2026_11_04_1200*` e `2026_11_05_1200*` existem em `migrations-core` e **não** foram aplicadas | **bloqueante** da homologação; não é defeito da FE-01 |
| `A-02` | `EnsureModulePermission` **não** tem bypass de administrador: sem a linha do escopo, o `role: admin` também recebe `403` | comportamento correto do portão; consequência prática é que o provisionamento é obrigatório para **todos** os perfis |
| `A-03` | `403` do middleware devolve `{"message":"Forbidden"}`, sem código de erro de contrato; o `403` de permissão devolve outra mensagem | **observação de contrato**: em HOM-06 a tela não distingue "escopo ausente" de "sem permissão" — para o usuário final é o mesmo bloqueio, então não se abre defeito aqui |
| `A-04` | `/configuracoes-comerciais` (raiz) responde a página **404 em inglês** do Next | esperado (não há listagem no incremento); registrar como observação de UX para quem digitar a URL errada |
| `A-05` | Drift entre `backend/database/migrations-core` e a tabela `migrations` no banco de dev | **pré-existente**, medido, não tocado (nenhuma migration executada) |

Nenhuma divergência de **produto** foi observada: nos caminhos que o ambiente
permitiu exercitar, a tela respondeu exatamente como o relatório da FE-01
descreve (portão fechado → conjunto vazio → ação oculta; estado restrito
explicativo; nenhuma promessa de ação impossível).

## §9 — Justificativa dos cenários não executados

A regra da rodada é **validar sem alterar**: criar usuário, conceder permissão,
aplicar migration ou semear dado mudaria o objeto homologado. Como o ambiente
não tem o escopo, nenhum cenário positivo é alcançável.

| Cenário | O que falta para executar | Por que não foi contornado |
| --- | --- | --- |
| **HOM-01** (positivo) | `modules.commercial.configurations` (ativo) + concessão de `view` ao grupo + item `active` com versão única | conceder permissão é escrita em `group_module_permissions`; a linha do módulo só nasce pela migration `2026_11_04_120000_*` |
| **HOM-02** | `CB1-E01` = 200 e `CB1-E02` devolvendo item, atributos e `active_versions_count` | `CB1-E02` também está atrás do middleware e o item só é resolvido com o escopo existente |
| **HOM-03** | `create` + tabela `quote_item_configurations` | além do 403, a tabela **não existe**: mesmo liberando a rota, o `POST` cairia em erro de banco |
| **HOM-04** | `update` sobre configuração existente | depende de HOM-03 (não há registro para editar) |
| **HOM-05** | releitura de um registro persistido | idem |
| **HOM-06** | `404`/`409`/`422` do backend real | `404` exige escopo/rota liberados e id inexistente; `409` exige estado de versão (rascunho/ativa) que depende de HOM-03; `422` exige payload inválido chegando ao `Request`. Os três pressupõem o portão aberto. O `403` **foi** observado e classificado (§3, §6) |
| **HOM-07** | segunda empresa e segundo usuário **com** a permissão, no mesmo item | exige criar empresa/usuário/concessão — proibido nesta rodada. O ambiente tem `companies = 1` e `users = 1`, então nem o lado negativo do isolamento é observável (não há "empresa B") |

Registro honesto: nenhum desses cenários foi marcado como aprovado por
inferência. O que se sabe do produto nos caminhos não exercitados vem dos 45
testes puros e do `next build` da FE-01 — **não** desta homologação.

## §10 — Integridade da árvore

| Medida | Antes da rodada | Depois da rodada |
| --- | --- | --- |
| `git rev-parse --short HEAD` | `20e2c6b` | `20e2c6b` (**nenhum commit**) |
| `git status --porcelain` (total) | **273** | **275** (+2: o relatório e a pasta de evidências) |
| Entradas desta fase | — | `?? docs/reports/GRAF-COM-B1-FE-01-HOM-01-relatorio.md`, `?? docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-01/` |
| `git status --porcelain -- backend/app` | 27 | **27** (herdados, não tocados) |
| `git status --porcelain -- frontend` | 22 | **22** (herdados, não tocados) |
| Migrations executadas | — | **0** |
| Linhas de produto escritas | — | **0** |
| Build / suíte de testes | — | `node --check` apenas (o roteiro é a ferramenta da rodada) |

## §11 — Pendências

| ID | Pendência | Bloqueia |
| --- | --- | --- |
| `HOM01-P01` | **Provisionar o ambiente de homologação**: aplicar `2026_11_04_120000_provision_commercial_cost_scopes_navigation`, `2026_11_04_120100_provision_commercial_cost_rules_permissions`, `2026_11_05_120000_create_quote_item_configurations_table`, `2026_11_05_120100_create_quote_item_configuration_choices_table` e conceder `commercial.configurations.*` ao grupo do usuário de teste | **todos** os cenários positivos |
| `HOM01-P02` | **Reexecutar** o roteiro (`node gpros-fe01-hom01-qa.mjs`) depois de `P-01`; ele já mede 403/200, ação visível, navegação e contenção sem alteração de código | fechamento da homologação |
| `HOM01-P03` | **Definir a origem da segunda empresa/usuário** para `HOM-07`: criar no ambiente de homologação ou aceitar como evidência de isolamento o harness de testes `tests/Support/VerifiesCompanyIsolation.php` (B0.3) | `HOM-07` |
| `HOM01-P04` | **Decidir** se o `403` do middleware deve carregar código de erro distinguindo "escopo ausente" de "sem permissão" (`A-03`) | `HOM-06` (classificação fina) |
| `HOM01-P05` | **Sanear o drift** `migrations-core` × tabela `migrations` no banco de dev (`A-05`), antes do próximo ciclo de homologação | confiabilidade do ambiente |
| `HOM01-P06` | Árvore com **273** entradas herdadas + 2 desta fase: separar o commit da homologação do commit de produto | rastreabilidade |

## §12 — Custo e esforço da rodada

| Medida | Valor |
| --- | --- |
| Artefatos criados | 6 (1 roteiro, 1 JSON, 1 log, 3 capturas) + 1 relatório |
| Linhas escritas | 507 (roteiro) + 3 capturas + este relatório |
| Arquivos de produto lidos | 9 (FE-01 relatório/evidências, `catalogo/page.tsx`, `ItemConfigurationWorkspace.tsx`, `itemConfigurationService.ts`, `lib/itemConfiguration.ts`, `Routes/api.php`, `EnsureModulePermission.php`, `docker-compose.dev.yml`) |
| Consultas SQL | 5 — **todas** `SELECT` |
| Requisições HTTP ao backend | 1 login + 2 `CB1-E01` (curl) + 1 controle `GET /catalog/items` + as do navegador (4 em `CB1-E01`) |
| Escritas em banco | **0** |
| Migrations | **0** |
| Duração do roteiro | ≈ 70 s (execução completa, 14 verificações) |
| Tokens | não medidos pelo agente; a rodada não incluiu geração de código de produto |

## §13 — Veredito

**FE-01 (código):** permanece **CONCLUÍDO (R0)** — nada nesta rodada contradiz o
que foi entregue; `tsc`, `next build`, 45 testes e a contenção estrutural seguem
válidos.

**FE-01 (homologação integrada): NÃO HOMOLOGADO — STOP.**

1. **Nenhum caminho positivo foi exercitado.** `CB1-E01` responde `403`
   `{"message":"Forbidden"}` **para o administrador do tenant**, porque
   `commercial.configurations` não existe em `modules` (§2.3, §3). Sem escopo,
   não há `view`, não há ação "Configurar", não há workspace.
2. **O bloqueio é duplo**: mesmo concedendo o escopo, `quote_item_configurations`
   não existe, então `CB1-E03`…`CB1-E06` falhariam no banco (§3.1).
3. **O que foi provado**: o portão fecha corretamente (ação oculta, estado de
   acesso restrito, nenhuma promessa impossível), não há menu, não há listagem
   global, não há chamada a `CB1-E07`/`CB1-E08`, não há exclusão, não há cálculo
   monetário e nenhuma escrita foi disparada — `HOM-08` **aprovado (5/5)** com
   `HOM01`/`HOM02` aprovados apenas na direção negativa (9 de 14 verificações).
4. **O que falta para homologar**: `HOM01-P01` (provisionamento) e a reexecução
   de `HOM01-P02`; `HOM-07` depende ainda de `HOM01-P03`.
5. **Não se declara a FE-01 homologada.** Declarar verde com os dados atuais
   seria inferência, não medição — e o objeto da homologação é exatamente o que
   o ambiente não permite observar.

Nenhuma correção foi feita nesta rodada, conforme o escopo: os achados `A-01`…`A-05`
ficam registrados para decisão antes do próximo ciclo.
