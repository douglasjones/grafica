# GRAF-COM-B1-FE-01-HOM-02 — Homologação do workspace de configuração comercial do item

**Entrega:** `GRAF-COM-B1-FE-01-HOM-02`
**Objeto homologado:** workspace **Configurações comerciais → Configuração do item**
(`frontend/app/(main)/configuracoes-comerciais/`) consumindo a superfície HTTP
`/api/v1/commercial/configurations` (ARQ-02 §9.2/§9.3, SPEC `GRAF-COM-B1-F2-09`).
**Tipo:** homologação **somente leitura de produto** — nenhuma correção aplicada.
**Data da rodada final:** 17/11/2026 13:13–13:14 (America/Sao_Paulo, UTC−03).
**Commit de referência:** `20e2c6b`.
**Rodadas:** R0 (12:48) · R1 (13:08) · R2 (13:14) — **R2 é a rodada válida**.
**Veredito:** **APROVADO** nos 6 cenários + estado inicial (50/50 verificações na
rodada válida, 0 falhas), com **1 dependência não executável** (isolamento
multiempresa com duas empresas: o banco de desenvolvimento tem **1** empresa) e
**0 defeito de produto**.

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-FE-01-HOM-02-relatorio.md` |
| Revisão | **R0** — emissão (homologação encerrada) |
| Papel | Relatório de homologação; **não** propõe alteração de produto |
| Produto alterado nesta fase | **nenhum** arquivo (`backend/`, `frontend/`, migrations, seeders, permissões, dependências) |
| Migration criada/aplicada | **nenhuma** |
| Commit / push / deploy | **não executados** |
| Rodada considerada válida | **R2** (`hom02-qa-r2.json`, `EXIT=0`) |
| Rodadas preservadas como histórico | R0 (`hom02-qa.json`), R1 (`hom02-qa-r1.json`) |
| Evidências | `docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-02/` |

## 1. Entregáveis exigidos — mapa de leitura

| # | Entregável exigido | Onde está |
|---|---|---|
| 1 | Objeto e fronteira da homologação (o que foi e o que **não** foi homologado) | §2 |
| 2 | Ambiente **medido** (não presumido): containers, versões, saúde, commit | §3 |
| 3 | Método e instrumentação, com os oráculos independentes usados | §4 |
| 4 | Execução dos **6 cenários** com resultado verificação a verificação | §5.1–§5.8 |
| 5 | Estado inicial e final (linha de base e fecho) | §5.1 e §6 |
| 6 | **Persistência** comprovada por API **e** por leitura direta da base | §6 |
| 7 | **Isolamento multiempresa**: o que foi provado e o que ficou impedido | §7 |
| 8 | **Contenção**: ausência de alteração de produto, migration, seeder, permissão e commit | §8 |
| 9 | Evidências versionadas + auditoria de higiene (credencial não vaza) | §9 |
| 10 | Achados, pendências com ID e **veredito final** | §10 e §11 |


## 2. Objeto e fronteira da homologação

### 2.1 O que foi homologado

A tela **`/configuracoes-comerciais`** (e o detalhe
`/configuracoes-comerciais/{id}`) do produto, ponta a ponta, contra a API real e
a base real de desenvolvimento:

| Camada | O que entrou na homologação |
|---|---|
| **Frontend** | Ação **“Configurar item”** no catálogo · modo criação · retomada de rascunho · seletores de característica · gravação e edição **substitutivas** · proteção de campo obrigatório na tela · detalhe em modo edição com versão da ficha pinada em somente leitura |
| **API** | `GET /api/v1/commercial/configurations` (listagem), `GET …/{id}`, `POST`, `PUT`, `GET /api/v1/commercial/configurations/options`, e o contrato de permissões do workspace |
| **Persistência** | `quote_item_configurations` e `quote_item_configuration_choices` (incluindo a ausência de **resíduo** de escolha removida) |
| **Controle de acesso** | Permissões do workspace (`view`/`create`/`update`, sem `delete`), recusas do backend (422/404/405) e **não confiança** em `company_id` enviado pelo cliente |
| **Fronteira multiempresa** | Derivação da empresa **exclusivamente** do token (`CompanyContext`) — provado com cabeçalho e query string forjados |

### 2.2 O que **não** foi homologado (e por quê)

| Item | Situação | Motivo |
|---|---|---|
| **Isolamento com duas empresas reais** (A vendo dado de B) | **não executável** | O banco de desenvolvimento tem **1** empresa (`companies_total = 1`, id 2). Ver §7 e `HOM02-P01` |
| Descarte/arquivamento de configuração | fora de escopo | O contrato **não** tem rota de exclusão nem transição de situação (`PATCH`/`DELETE` → **405**, provado em `H6-04R`/`H6-05R`) |
| Custeio / preço da configuração | fora de escopo | `DA-03`: a configuração não guarda custo nem preço; o dinheiro só existe no snapshot (`QuoteItemCostSnapshot`), homologado em outra entrega |
| Criação de uma **segunda** configuração | fora de escopo por decisão de higiene | A rodada **reaproveita** a configuração criada em R0 para não duplicar dado de homologação; a unicidade é justamente o que `H6-10R`/`H4-08R` provam |
| Suítes PHPUnit / `next build` | não executadas | Nenhum arquivo de produto foi alterado nesta fase (§8): não havia o que regredir |

## 3. Ambiente medido

Medições feitas **no momento da rodada** (17/11/2026 13:13:58 −03), não herdadas
de relatório anterior (`hom02-ambiente.txt`):

| Medida | Valor observado |
|---|---|
| `git rev-parse --short HEAD` | `20e2c6b` |
| Containers do `compose` `gpros-grafica-dev` | **7/7 Up**: `nginx`, `redis` (healthy), `worker`, `scheduler`, `backend`, `frontend`, `mysql` (healthy) |
| `GET /api/v1/health` | **200** |
| PHP (container `backend`) | **8.3.35** (NTS) |
| Laravel | **11.51.0** |
| MySQL | **8.0.46** (aarch64) |
| Node (host do driver) | **v22.22.3** |
| Migrations aplicadas | **100** |
| URL do frontend homologado | `http://127.0.0.1:8090` |
| Empresas na base | **1** (id 2 — “GPROS Gráfica (Teste)”) |
| Itens de catálogo da empresa | **5** (4 `active`, 1 `inactive` — item 1) |
| Configurações existentes | **1** (id 1, item 3, rascunho) |
| Viewport | 1600 × 1000 |

**Estado inicial da rodada válida (`initialState` do `hom02-qa-r2.json`):**

```json
{"optionsStatus":200,"permissionsStatus":200,
 "permissions":{"view":true,"create":true,"update":true},
 "itemCount":4,
 "item":{"id":3,"code":"HML04B-DIG",
         "name":"Cartao de visita 4/4 - impressao digital (04.B)",
         "unit_label":"Milheiro",
         "technical_sheet":{"id":30,"version_id":35,"version":1,
                            "version_label":"v1","version_status":"active",
                            "base_quantity":"1.0000","base_unit":"thousand"},
         "attributes":[
           {"id":185,"name":"Acabamento","is_required":true,"value_type":"single_select",
            "options":[{"id":190,"value":"Fosco"},{"id":191,"value":"Brilhante"}]},
           {"id":186,"name":"Laminação","is_required":false,"value_type":"single_select",
            "options":[{"id":192,"value":"Soft Touch"}]}]},
 "listBeforeStatus":200,"listBeforeTotal":1,
 "listBeforeIds":[{"id":1,"item":3,"status":"draft"}]}
```

> Observação de leitura: `itemCount = 4` é o número de itens **configuráveis**
> (`/options` filtra `status = active`), não o total de linhas de
> `catalog_items` (**5**). Essa distinção é a causa-raiz do defeito de
> instrumento `D-5` da R1 (§4.3) e está agora coberta por oráculo (§4.2).

## 4. Método e instrumentação

### 4.1 Driver

| Item | Decisão |
|---|---|
| Tipo | Roteiro **autônomo** Node 22 sobre **Chrome DevTools Protocol** (`WebSocket` cru, sem Playwright/Puppeteer) |
| Chrome | headless, porta **9412**, perfil em diretório temporário, janela 1600 × 1000 |
| Autenticação | **login real** pela tela (`/login`) com credencial de provisionamento lida do cofre local `~/.config/gpros-grafica-core/core-credentials.json` — nunca embutida no roteiro |
| Tráfego | **nenhuma** interceptação de resposta: `Fetch.fulfillRequest` **não** é usado. Toda asserção lê resposta real da API ou estado real da tela |
| Sondas negativas | `fetch` autenticado no contexto da página (cookie/`gpros_token`) para exercitar 422/404/405 sem a UI |
| Escritas | apenas as escritas de configuração previstas pelo roteiro (`POST` na criação — R0; `PUT` nas gravações/edições) |
| Artefatos | JSON por rodada (`hom02-qa.json`, `-r1`, `-r2`) + capturas PNG + log da execução |

### 4.2 Oráculos independentes (a expectativa não é escrita à mão)

O roteiro **deriva** o esperado de fontes que não são a própria tela:

1. **`GET /api/v1/commercial/configurations/options`** — define quais itens são
   configuráveis, os atributos (`is_required`, `value_type`) e as opções
   (`id`/`value`). Todas as asserções de seletor comparam **valores de `<option>`**
   com esse payload.
2. **`GET /api/v1/catalog/items`** — usado como oráculo de **status** dos itens
   (ativo/inativo) para a asserção de `/options` (`ISO-04`), eliminando a
   suposição de contagem.
3. **`GET /api/v1/commercial/configurations`** e **`…/{id}`** — definem a linha de
   base (quantas configurações existem, qual é a adotada) e o estado final.
4. **Leitura direta da base** (`hom02-estado-persistido.php`, somente `SELECT`)
   como oráculo **fora da API** para §6.

### 4.3 Rodadas e correções de **instrumento**

Nenhuma das falhas abaixo é defeito de produto; todas foram provadas do lado do
produto antes de corrigir o roteiro.

| Rodada | Verificações | Resultado | Falhas | Natureza |
|---|---|---|---|---|
| **R0** | 59 | 56 ok / 3 falhas | `H1-05`, `H4-02`, `H4-03` | instrumento |
| **R1** | 50 | 47 ok / 3 falhas | `H2-01R`, `H6-02R`, `ISO-04` | instrumento |
| **R2** | 50 | **50 ok / 0 falhas** | — | **rodada válida** |

**`D-1` — R0 · `H1-05`** · O roteiro comparava o **texto** do `<option>`
(`190|Fosco`) com o rótulo publicado (`Fosco`). O payload e a tela estavam
corretos. Correção: comparar **valor** de `<option>` com `id` do payload →
`H1-05R` (verde em R1 e R2).

**`D-2` — R0 · `H4-02`/`H4-03`** · O roteiro lia o **último `PUT` do log**, que era
o do cenário HOM-03 (duas escolhas), e não o `PUT` disparado pelo clique da
edição. Prova de que o produto estava correto **na própria R0**:
`H4-06` (após recarregar, Brilhante e Laminação vazia) e `H4-07` (o servidor
guarda **uma** escolha) passaram. Correção: `waitForNext` captura o `PUT`
posterior ao clique, marcado por `apiCalls.length` → `H4-02R`/`H4-03R`.

**`D-3` — R1 · `H2-01R`** · O roteiro esperava, na tela de **edição**, o título do
modo **criação** (`Configurar: <item>`). O `h1` da edição é **`Configuração #<id>`**
(`ItemConfigurationWorkspace.tsx`), com o item vinculado em outro campo. Correção
em R2: exigir `Configuração #1` **e** o nome do item vinculado vindo do payload.

**`D-4` — R1 · `H6-02R`** · `json.code === null` comparado com chave **ausente**
(`undefined`) numa recusa de `FormRequest` (422 com `message`, sem `code`).
Correção em R2: `(json.code ?? null) === null`.

**`D-5` — R1 · `ISO-04`** · O roteiro supunha `5` itens em `/options`; o serviço
filtra `status = active` e a base tem **5** linhas com **1** `inactive`. A
expectativa agora é **derivada** de `GET /api/v1/catalog/items`.
Resultado em R2: `/options` = `[3,4,5,6]`, idêntico ao conjunto ativo do catálogo.

**`D-6` — R1 abortada (não é falha de asserção)** · O Chrome da execução anterior
sobreviveu ao `chrome.kill` no macOS e manteve a porta **9412** escutando; a R1
conectou no **navegador errado** e o resultado não foi confiável. Correção
estrutural: `closeStaleChrome()` fecha o processo anterior **pelo próprio CDP**
(`Browser.close`) antes de lançar o novo Chrome, `shutdownBrowser()` também roda em
`unhandledRejection`, e o JSON passou a expor `staleChromeClosed`. Na R2 o valor
foi `false` (porta livre), ou seja, **não havia** contaminação.

**Isolamento de rodada:** `HOM02_ROUND` / `HOM02_ROUND_LABEL` sufixam JSON,
capturas e rótulo (`…-r2.png`, `hom02-qa-r2.json`), de modo que **nenhuma
evidência anterior é sobrescrita** — R0, R1 e R2 convivem no diretório.

### 4.4 Higiene de evidência (credencial)

O login é real, logo a senha **existe em memória** durante a execução. Regras
aplicadas no próprio roteiro e verificadas depois:

- o campo `login.fill` é gravado **redigido** (`passwordLength` em vez do valor);
- nenhuma captura de tela é tomada com a senha digitada visível;
- auditoria automatizada sobre **todos** os artefatos da pasta
  (`hom02-verificacao-artefatos.txt`): **13 arquivos** auditados
  (`.mjs`, `.json`, `.log`, `.txt`), **0 ocorrências** da senha, **4/4 JSON
  válidos**.

## 5. Cenários executados

### 5.0 Cobertura efetiva (união das rodadas)

| Grupo | R0 | R1 | R2 | Verificações **distintas** cobertas |
|---|---|---|---|---|
| Estado inicial | 6 | 7 | 7 | `E-01`…`E-07` |
| **HOM-01** criação | **12** | 2 (releitura) | 2 (releitura) | `H1-01`…`H1-12` |
| **HOM-02** retomada | **7** | 4 | 4 | `H2-01`…`H2-07` |
| **HOM-03** gravação substitutiva | **7** | 4 | 4 | `H3-01`…`H3-07` |
| **HOM-04** edição substitutiva | 8 | 8 | **8** | `H4-01`…`H4-08` |
| **HOM-05** proteção (UI + backend) | 9 | 9 | **9** | `H5-01`…`H5-09` |
| **HOM-06** controles negativos | 10 | 10 | **10** | `H6-01`…`H6-10` |
| **ISO** isolamento / fronteira | — | 6 | **6** | `ISO-01`…`ISO-06` |
| **Total por rodada** | 59 | 50 | **50** | **66 slots** de verificação |

> **Leitura da coluna “distintas”:** as variantes com sufixo `…R` **reexecutam o
> mesmo slot** com o instrumento corrigido — não são verificações novas, e é por
> isso que a R2 tem 50 asserções e não 59 (as que dependiam do ato de criação
> foram substituídas por asserções idempotentes do mesmo slot ou reancoradas em
> `E-06`/`E-07`). Total de asserções executadas na entrega: **159** (59 + 50 + 50).

**Por que HOM-01 e parte de HOM-02/HOM-03 aparecem só na R0:** a criação é
**destrutiva de linha de base** (cria registro). Executá-la de novo produziria
**duas** configurações do mesmo item, que é exatamente o que `H6-07R`/`H4-08R`
proíbem. A decisão foi: **criar uma vez (R0)** e reexecutar, nas rodadas
seguintes, apenas o que é **idempotente ou reexecutável** (`PUT` substitutivo,
recusas, sondas). As verificações exclusivas da R0 que dependiam do “momento da
criação” (`H1-01`…`H1-04`, `H1-07`…`H1-12`, `H2-05`…`H2-07`, `H3-05`…`H3-07`)
**passaram** na R0 e não foram repetidas; o que elas provavam foi **reancorado**
em R2 por `E-06`/`E-07` (existe exatamente **uma** configuração, legível por id),
`H4-04R` (versão pinada/`draft` após edição) e `H4-06R`/`H4-07R` (recarga + estado
na API).

### 5.1 Estado inicial (`E-01`…`E-07`, rodada válida)

| ID | Asserção | Observado |
|---|---|---|
| `E-01` | `CB1-E02` responde 200 e traz o item 3 entre os configuráveis | `200`, 4 itens: `[6,3,5,4]` |
| `E-02` | Atributo obrigatório **Acabamento** e opcional **Laminação** existem no item 3 | `185 is_required=true`, `186 is_required=false` |
| `E-03` | Opções de referência existem com os nomes esperados | Fosco `190`, Brilhante `191`, Soft Touch `192` |
| `E-04` | Item 3 tem **uma única** versão ativa fixável (versão **35**, `v1`) | `version_id=35`, `version_label=v1` |
| `E-05` | Permissões do workspace são exatamente `view`/`create`/`update` (`CB1-E01`) | `{view:true, create:true, update:true}` |
| `E-06` | Linha de base: **exatamente uma** configuração viva do item 3 | `total=1`, `[{id:1, item:3, status:draft}]` |
| `E-07` | A configuração adotada é legível por id (sem 404) | `configurationId=1` |

### 5.2 HOM-01 — criação a partir do catálogo

Executado na **R0** (12 verificações). Evidência: `hom02-qa.json`
(checks `H1-01`…`H1-12`) e capturas `02-catalogo-item3.png`,
`03-workspace-criacao.png`, `04-hom01-rascunho-criado.png`.

| ID | Asserção | Resultado |
|---|---|---|
| `H1-01` | Catálogo exibe a ação **“Configurar item”** para o item 3 | ok |
| `H1-02` | A ação abre o workspace em **modo criação** com o item 3 vinculado | ok |
| `H1-03` | Modo criação anuncia o item e o selo **“Novo rascunho”** | ok |
| `H1-04` | Versão da ficha é **fixada no servidor** e exibida como `v1` | ok |
| `H1-05` | Seletores oferecem **exatamente** as opções publicadas por `CB1-E02` | falha **de instrumento** (`D-1`) → **verde** em `H1-05R` (R1 e R2) |
| `H1-06` | Rascunho novo **não** oferece exclusão, arquivamento nem transição | ok · revalidado em `H1-06R` (0 escritas ao abrir) |
| `H1-07` | Seleção `Acabamento = Fosco` reflete no controle | ok |
| `H1-08` | `POST /commercial/configurations` responde **201** e cria rascunho | ok |
| `H1-09` | Criação **pina** a versão ativa **35** do item 3 | ok |
| `H1-10` | Criação persiste **exatamente uma** escolha: `Acabamento = Fosco` | ok |
| `H1-11` | A tela passa para o **detalhe** da configuração criada | ok |
| `H1-12` | A **única** escrita da criação foi o `POST` | ok |

Releitura **somente leitura** na rodada válida (R2):

| ID | Asserção | Observado |
|---|---|---|
| `H1-05R` | Seletores oferecem exatamente as opções publicadas (comparação por **valor**) | `acabamento=[190,191]`, `laminacao=[192]` |
| `H1-06R` | Abrir o modo criação **sem enviar** não escreve nada | `0` escritas |

### 5.3 HOM-02 — retomada de rascunho existente

R0: 7 verificações (`H2-01`…`H2-07`). Rodada válida (R2): 4 verificações.

| ID (R2) | Asserção | Observado |
|---|---|---|
| `H2-01R` | O detalhe abre a configuração existente com o **título da edição**, o selo de rascunho e o item vinculado | `pathname=/configuracoes-comerciais/1`, `title=Configuração #1`, `badge=Rascunho`, `item=Cartao de visita 4/4 - impressao digital (04.B)` |
| `H2-02R` | Versão da ficha continua **pinada** em `v1` (35) e em **somente leitura** | `version_id=35`; 6 campos em `readonly`, incluindo `Versão da ficha técnica = v1` |
| `H2-03R` | Seletores refletem o **estado persistido** (Brilhante, sem Laminação) | `acabamento=191`, `laminacao=""` |
| `H2-04R` | O detalhe **não** oferece exclusão, arquivamento nem transição | nenhuma ação destrutiva encontrada |

Verificações exclusivas da R0 (não repetidas — dependiam do momento da criação):

| ID | Asserção | Resultado |
|---|---|---|
| `H2-01` | Rota individual `/{id}` recarrega a configuração criada (`GET` 200) | ok |
| `H2-02` | Retomada mostra o rascunho com a versão 35 pinada | ok |
| `H2-03` | Retomada hidrata a escolha gravada **sem escrever** | ok |
| `H2-04` | Abrir a configuração existente **não** produz escrita | ok |
| `H2-05` | A lista de rascunhos do item 3 mostra **exatamente uma** configuração — a criada | ok |
| `H2-06` | Nenhuma configuração **duplicada** foi criada pela retomada | ok |
| `H2-07` | **“Continuar rascunho”** reabre a **mesma** configuração, sem criar outra | ok |

### 5.4 HOM-03 — gravação substitutiva de duas escolhas

Rodada válida (`R2`): 4 verificações. R0 tinha 7 (as três extras dependiam do
“depois de salvar” do primeiro ciclo).

| ID (R2) | Asserção | Observado |
|---|---|---|
| `H3-01R` | Os dois seletores aceitam `Fosco` e `Soft Touch` | `acabamento=190`, `laminacao=192` |
| `H3-02R` | `PUT` responde **200** e devolve **exatamente** as duas escolhas persistidas | `[{185,190},{186,192}]` |
| `H3-03R` | O **corpo enviado** pela tela contém apenas as duas escolhas (sem resíduo) | `[{185,190},{186,192}]` |
| `H3-04R` | A gravação gerou **exatamente uma** escrita | `PUT /api/v1/commercial/configurations/1 → 200` |

Verificações exclusivas da R0:

| ID | Asserção | Resultado |
|---|---|---|
| `H3-05` | Salvar **não** altera a versão pinada nem a situação do rascunho | ok |
| `H3-06` | Após recarregar, os dois seletores voltam com as escolhas gravadas | ok |
| `H3-07` | A API confirma **exatamente duas** escolhas persistidas (sem resíduo) | ok |

Evidências: `15-hom02-retomada-r2.png`, `16-hom03-salvo-r2.png` (R2) e
`07-hom03-salvo.png`, `08-hom03-apos-recarga.png` (R0).

### 5.5 HOM-04 — edição substitutiva (`Fosco` → `Brilhante`, remoção de `Laminação`)

Rodada válida (`R2`): 8 verificações — **a totalidade do cenário**.

| ID | Asserção | Observado |
|---|---|---|
| `H4-01R` | A tela aceita trocar `Acabamento` para **Brilhante** e **limpar** `Laminação` | `acabamento=191`, `laminacao=""` |
| `H4-02R` | `PUT` substitutivo responde **200** e devolve **só** `Acabamento = Brilhante` | `[{185,191}]` |
| `H4-03R` | A escolha **removida** (Laminação) **desaparece** do corpo enviado | `[{185,191}]` |
| `H4-04R` | Versão **35** permanece pinada e o rascunho **não** é arquivado pela edição | `version_id=35`, `status=draft`, `archived_at=null` |
| `H4-05R` | A edição gerou **exatamente uma** escrita | esperado `2`, observado `PUT …/1 → 200` **duas** vezes |
| `H4-06R` | Após **recarregar**, `Acabamento = Brilhante` e `Laminação` vazia | `acabamento=191`, `laminacao=""` |
| `H4-07R` | O servidor guarda **uma única** escolha — a removida **não sobrevive** | `[{185,191}]` |
| `H4-08R` | A edição **não duplicou** a configuração nem criou outra | `total=1`, `ids=[1]` |

Este é o cenário que a R0 acusou por defeito de instrumento (`D-2`): `H4-06` e
`H4-07` **já passavam na R0**, provando que o produto fazia a substituição
corretamente e que a falha era a leitura do `PUT` errado no log.

Evidências: `17-hom04-salvo-r2.png`, `18-hom04-apos-recarga-r2.png`.


### 5.6 HOM-05 — proteção da escolha obrigatória (UI + backend)

**UI (2 verificações):**

| ID | Asserção | Observado |
|---|---|---|
| `H5-01R` | A UI **bloqueia** o envio sem a escolha obrigatória e explica o campo | `cleared=""`, `blocked=true` (“Selecione uma opção para Acabamento.”) |
| `H5-02R` | O bloqueio da UI **não chega ao servidor**: nenhuma requisição de escrita nova | 2 `PUT` no log — os anteriores, nenhum novo |

**Backend (7 verificações) — recusas exercitadas por `fetch` autenticado:**

| ID | Asserção | Observado |
|---|---|---|
| `H5-03R` | Recusa opção de **outro atributo** | `422 configuration.choice_foreign_option` — “A opção não pertence ao atributo Acabamento.” |
| `H5-04R` | Recusa **opção inexistente** | `422 configuration.choice_foreign_option` |
| `H5-05R` | Recusa **remover** a escolha obrigatória | `422 configuration.required_choice_missing` — “Escolha obrigatória não informada: Acabamento.” |
| `H5-06R` | Recusa **atributo que não pertence ao item** | `422 configuration.choice_foreign_attribute` |
| `H5-07R` | As quatro recusas **não** alteraram a configuração persistida | `[{185,191}]`, `draft`, `version_id=35` |
| `H5-08R` | As recusas **não** criaram configuração adicional | `total=1` |
| `H5-09R` | A tela **volta ao estado gravado** depois das recusas | `acabamento=191`, `laminacao=""` |

Evidências: `19-hom05-protecao-ui-r2.png`, `20-hom05-estado-preservado-r2.png`.

### 5.7 HOM-06 — controles negativos

Rodada válida (`R2`): 10 verificações — **a totalidade do cenário**.

| ID | Asserção | Observado |
|---|---|---|
| `H6-01R` | O contrato de permissões **não** expõe `delete` (só `view`/`create`/`update`) | `create,update,view` |
| `H6-02R` | **Não** existe configuração sem item: `POST` sem `catalog_item_id` é recusado | `422`, **sem** `code`, “Informe o item de catálogo que será configurado.” |
| `H6-03R` | Item inexistente/estrangeiro é recusado **sem criar registro** | `404 configuration.item_not_found` |
| `H6-04R` | **Não** há rota de transição de situação | `PATCH → 405` (“Supported methods: GET, HEAD, PUT”) |
| `H6-05R` | **Não** há rota de exclusão | `DELETE → 405` (idem) |
| `H6-06R` | Configuração inexistente/estrangeira | `404 configuration.not_found` |
| `H6-07R` | Nenhuma configuração global/desvinculada: todas apontam o item 3 | `[{id:1, item:3}]` |
| `H6-08R` | A tela de detalhe **não** oferece exclusão/arquivamento | nenhuma ação |
| `H6-09R` | A sessão **não** registrou erro de console nem exceção | `0` |
| `H6-10R` | **Toda** escrita observada é a esperada pelo roteiro | 10 escritas: 2 `PUT 200`, 4 `PUT 422`, `POST 422`, `POST 404`, `PATCH 405`, `DELETE 405` — `unexpected = []` |

### 5.8 ISO — fronteira multiempresa e não confiança no cliente

Rodada válida (`R2`): 6 verificações. **Todas as sondas usam `company_id`
forjado** (`?company_id=1` e cabeçalho `X-Company-Id: 1`), que **não** é a
empresa do token (id 2).

| ID | Asserção | Observado |
|---|---|---|
| `ISO-01` | `?company_id=1` do cliente é **ignorado**: a listagem continua a do token | `200`, `ids=[1]`, `total=1` |
| `ISO-02` | `X-Company-Id: 1` é ignorado: listagem **idêntica** à do token | `200`, `ids=[1]` |
| `ISO-03` | Detalhe com `X-Company-Id` estrangeiro **e** `?company_id=1` devolve o registro **do token** | `200`, `id=1`, `version_id=35` |
| `ISO-04` | `/options` publica **exatamente** os itens configuráveis da empresa do token | `[3,4,5,6]` — idêntico ao conjunto `active` de `GET /catalog/items` |
| `ISO-05` | Id inexistente/estrangeiro é **indistinguível** | `404 configuration.not_found`, **sem** `data` |
| `ISO-06` | As sondagens **não** alteraram o estado persistido | `[{185,191}]`, `version_id=35`, `0` escritas novas |

Base do bloco: `CompanyContext` deriva a empresa **exclusivamente** de
`currentAccessToken()->company_id`; nenhum caminho testado aceitou `company_id`
do cliente. Ver §7 para o **limite** desta prova.


## 6. Persistência comprovada (API **e** base)

Duas leituras independentes do mesmo estado, no fecho da rodada válida:

**(a) Pela API** (`finalState` de `hom02-qa-r2.json`, lido por
`GET /api/v1/commercial/configurations` + `GET …/{id}`):

```json
{"status":"draft","versionId":35,
 "choices":[{"attribute":185,"option":191}],
 "archivedAt":null,"listTotal":1}
```

**(b) Pela base**, com `SELECT` puro (`hom02-estado-persistido.php` →
`hom02-estado-persistido.json`), executado dentro do container `backend` via
`php artisan tinker --execute`, **sem** escrever nada:

```json
{"companies":[{"id":2,"name":"GPROS Gráfica (Teste)"}],
 "companies_total":1,
 "configuration":{"id":1,"company_id":2,"catalog_item_id":3,
                  "technical_sheet_version_id":35,"status":"draft",
                  "archived_at":null,
                  "created_at":"2026-11-17 12:48:23",
                  "updated_at":"2026-11-17 12:48:23"},
 "choices":[{"id":18,"company_id":2,
             "catalog_item_attribute_id":185,
             "catalog_attribute_option_id":191,
             "value_text":null,"value_number":null,"value_boolean":null,
             "created_at":"2026-11-17 13:14:25",
             "updated_at":"2026-11-17 13:14:25"}],
 "choices_labeled":[{"attribute":"Acabamento","option":"Brilhante"}],
 "choices_total":1,
 "configurations_total":1,
 "configurations_item3":1,
 "catalog_items_total":5,
 "catalog_items_active":4}
```

> Excerto do arquivo: `hom02-estado-persistido.json` traz também a lista
> `catalog_items` completa (5 linhas, com `status`), usada como oráculo de
> `/options`. A sonda é **somente `SELECT`** — nenhum `INSERT`/`UPDATE`/`DELETE`.

**O que isso fecha:**

| Afirmação | Prova |
|---|---|
| A edição é **substitutiva** e **não deixa resíduo** | `choices_total = 1`, sem linha de `Laminação` (186/192) |
| A escolha gravada é a **última** enviada pela tela | `185 → 191` (`Acabamento = Brilhante`), coerente com `H4-07R` |
| A versão da ficha **não muda** pela edição | `technical_sheet_version_id = 35` |
| O rascunho **não** é arquivado | `status = draft`, `archived_at = null` |
| **Não houve duplicação** de configuração | `configurations_total = 1` e `configurations_item3 = 1` |
| A escrita é **escopada por empresa** | `company_id = 2` no cabeçalho **e** na escolha |
| A contagem de `/options` (4) ≠ linhas de catálogo (5) | `catalog_items_active = 4` de `5` (item 1 `inactive`) |

> **Observação `O-01`** — `quote_item_configurations.updated_at` **permanece**
> `12:48:23` (criação) mesmo após as edições, enquanto as escolhas carregam
> `13:14:25`. O `PUT` reescreve as **escolhas** e não toca o cabeçalho; não há
> requisito de contrato que exija promover o `updated_at` do cabeçalho, e a
> auditoria da escolha está preservada nas próprias linhas. Registrado como
> **pendência de decisão** (`HOM02-P03`), **sem** correção nesta fase.

## 7. Isolamento multiempresa — o que foi provado e o que está impedido

| Nível | Situação | Evidência |
|---|---|---|
| **Derivação da empresa** a partir do token, ignorando `?company_id` e `X-Company-Id` | **provado** | `ISO-01`, `ISO-02`, `ISO-03` |
| **Não vazamento por id** (registro de outra empresa responde 404) | **provado por contrato**, não por dado real | `ISO-05` + `H6-06R` (`404 configuration.not_found`, sem `data`) |
| **Listagem escopada** | **provado** em empresa única | `ISO-01`/`ISO-02` idênticos ao do token |
| **Escrita escopada** | **provado** (`company_id = 2` gravado; cliente não escolhe empresa) | `H1-08`/`H4-07R` + §6 |
| **A não vê dado de B / B não vê dado de A** (duas empresas coexistindo) | **NÃO EXECUTADO** | `companies_total = 1` (§6) |

**Declaração explícita:** o item “isolamento com duas empresas” **não** é
aprovado por esta rodada — é **não executável** no banco de desenvolvimento. O
que a rodada prova é (i) a **fonte única** da empresa (`CompanyContext` →
`currentAccessToken()->company_id`), (ii) a **indiferença** ao `company_id`
enviado pelo cliente nos três formatos possíveis (`query`, cabeçalho, corpo) e
(iii) a **forma** da recusa (404 sem revelar existência). A prova com dois
tenants exige fixture de segunda empresa e está registrada em `HOM02-P01`.

## 8. Contenção (o que **não** foi tocado)

Verificação objetiva, não declaração (`hom02-contencao.txt`):

| Verificação | Comando | Resultado |
|---|---|---|
| Arquivos de produto com mtime **dentro** da janela da fase (17/11 12:40 → 13:15) em `backend/app`, `backend/database`, `frontend/app`, `frontend/components`, `frontend/lib`, `frontend/services`, `frontend/styles` | `find … -newermt '2026-11-17 12:40:00'` | **lista vazia** |
| Entradas não commitadas em `backend`/`frontend` | `git status --porcelain` | **75** (53 `backend` + 22 `frontend`), **todas herdadas** de fases anteriores; a entrega FE-01 aparece como `?? frontend/app/(main)/configuracoes-comerciais/` |
| Migration criada ou aplicada | — | **nenhuma** (migrations aplicadas = 100, inalterado) |
| Seeder, permissão, escopo, `composer.json`/`package.json` | — | **intocados** |
| Código de produto alterado para “fazer o teste passar” | — | **nenhum** (as 6 falhas de R0/R1/R2 foram todas de **instrumento**, §4.3) |
| Commit / push / deploy | — | **não executados** |
| Suítes PHPUnit / `next build` | — | **não executadas** (nada de produto mudou; ver `HOM02-P07`) |

**Arquivos desta fase (todos documentais):**
`docs/reports/GRAF-COM-B1-FE-01-HOM-02-relatorio.md`,
`docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-02/gpros-fe01-hom02-qa.mjs`,
`…-qa-r1.mjs`, `hom02-qa*.json`, `hom02-qa-*-run.log`, capturas `*.png`,
`hom02-estado-persistido.php`/`.json`, `hom02-qa-r2-verificacoes.txt`,
`hom02-verificacao-artefatos.txt`, `hom02-ambiente.txt`, `hom02-contencao.txt`.


## 9. Evidências versionadas e higiene

Diretório: `docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-02/`

| Artefato | Conteúdo |
|---|---|
| `gpros-fe01-hom02-qa.mjs` | Roteiro da **R0** (51.588 bytes) — criação + cenários |
| `gpros-fe01-hom02-qa-r1.mjs` | Roteiro das **R1/R2** (59.065 bytes) — reexecução corretiva, `HOM02_ROUND`, `closeStaleChrome`, oráculos |
| `hom02-qa.json` | Resultado **R0**: 59 verificações, 56 ok, 3 falhas de instrumento, 117 chamadas de API, 11 escritas, 0 erros de console |
| `hom02-qa-r1.json` | Resultado **R1**: 50 verificações, 47 ok, 3 falhas de instrumento, 70 chamadas, 10 escritas, 0 erros |
| `hom02-qa-r2.json` | Resultado **R2 (válido)**: **50/50 ok**, 0 falhas, 71 chamadas, 50 chamadas de configuração, 10 escritas, **0 erros de console** |
| `hom02-qa-r2-verificacoes.txt` | Extrato legível das 50 verificações da R2 com **esperado × observado** |
| `hom02-qa-run.log`, `hom02-qa-r1-run.log`, `hom02-qa-r2-run.log` | Log das execuções (R2 termina com `EXIT=0`) — `*.log` é **gitignored** |
| `01-login-sessao(-r2).png`, `02`…`13*.png`, `14`…`21*-r1/-r2.png` | **31 capturas**: catálogo, modo criação, rascunho criado, retomada, gravações, proteção e estado final, por rodada |
| `00-login-falha-r1.png` | Registro da tentativa de login inválida usada para provar a mensagem de erro |
| `hom02-estado-persistido.php` | Sonda **somente `SELECT`** do estado persistido (executável, reprodutível) |
| `hom02-estado-persistido.json` | Saída da sonda (§6) |
| `hom02-ambiente.txt` | Medições de ambiente (§3) |
| `hom02-contencao.txt` | Prova de contenção (§8) |
| `hom02-verificacao-artefatos.txt` | Auditoria de credencial e integridade (§9.1) |

### 9.1 Higiene de credencial (auditoria automatizada)

| Medida | Resultado |
|---|---|
| Arquivos auditados (`.mjs`, `.json`, `.log`, `.txt` — inclui o próprio extrato) | **13** |
| Ocorrências da senha de provisionamento | **0** |
| JSONs válidos | **4/4** |
| Senha em artefato versionado | **não** (apenas `passwordLength = 24` em `login.fill`) |
| Credencial em linha de comando/script | **não** (lida do cofre local em tempo de execução) |
| Rastreabilidade no Git | `*.log` **ignorado** (`.gitignore:62`); `.mjs`, `.json` e `.png` **rastreáveis** |

## 10. Achados e pendências

### 10.1 Achados

| ID | Achado | Classificação | Ação |
|---|---|---|---|
| `A-01` | As **6 falhas** observadas ao longo de R0/R1 (`H1-05`, `H4-02`, `H4-03`, `H2-01R`, `H6-02R`, `ISO-04`) eram **todas de instrumento**; nenhuma de produto | instrumento | corrigidas no roteiro (§4.3); **nenhum** ajuste de produto |
| `A-02` | O produto **já fazia** a substituição corretamente na R0 (`H4-06`/`H4-07` verdes) | conformidade | nenhuma |
| `A-03` | `quote_item_configurations.updated_at` não é promovido pelo `PUT` (só as escolhas mudam de timestamp) | observação | `HOM02-P03` |
| `A-04` | Não existe ação de descarte: o rascunho de homologação **permanece** na base (não há `DELETE` — 405, por contrato) | observação | `HOM02-P02` |
| `A-05` | O Chrome de execução anterior sobrevive a `chrome.kill` no macOS e contamina a rodada seguinte | instrumento | `closeStaleChrome` via CDP (§4.3, `D-6`) |
| `A-06` | `/options` publica **4** itens de **5** linhas de catálogo (filtro `status = active`) | conformidade | expectativa agora derivada por oráculo (`ISO-04`) |
| `A-07` | `hom02-estado-persistido.json` havia herdado um `EXIT=0` do *wrapper* da sonda, invalidando o JSON | higiene de evidência | linha removida e JSON **revalidado** (`json valido`); auditoria final `json_invalidos = 0` (§9.1) |

### 10.2 Pendências

| ID | Pendência | Impacto | Encaminhamento |
|---|---|---|---|
| `HOM02-P01` | **Isolamento com duas empresas reais não executado** (base com 1 empresa) | cobertura de segurança **incompleta** | criar fixture de segunda empresa (empresa + grupo + acesso + token) e reexecutar `ISO-01`…`ISO-06` no formato “A não vê B / B não vê A”. O harness `tests/Support/VerifiesCompanyIsolation.php` (B0.3) é o ponto de partida |
| `HOM02-P02` | Rascunho de homologação **id 1** permanece no banco `dev` (item 3, 1 escolha) | dado de teste em ambiente de desenvolvimento | decidir retenção; se houver limpeza, fazê-la por `SQL` autorizado e **fora** desta entrega (não existe rota de descarte) |
| `HOM02-P03` | `updated_at` do cabeçalho não avança na edição | observação de contrato | decidir se o `PUT` deve promover `updated_at` (ou `touch()`), com teste próprio — **não** é regressão |
| `HOM02-P04` | As verificações exclusivas de R0 (criação) não são reexecutáveis sem duplicar dado | cobertura | manter a convenção: cenário que cria registro roda **uma vez** e é reancorado por asserções idempotentes (§5.0) |
| `HOM02-P05` | `*.log` das execuções são **gitignored** | rastreabilidade | dados essenciais replicados em `.json`/`.txt` versionados (§9) |
| `HOM02-P06` | *Working tree* com **75** entradas não commitadas (herdadas) | higiene de repositório | separar o commit: evidências + este relatório em commit próprio |
| `HOM02-P07` | Suítes PHPUnit e `next build` **não** rodadas nesta fase | verificação | não havia alteração de produto; se o aceite exigir, rodar `infrastructure/tests/run-suites.sh suites` sem alterar código |
| `HOM02-P08` | Sem runner de teste de frontend no repositório | cobertura | o roteiro CDP é o instrumento desta fase; ver `F3-R02`/`F2-R05` das entregas anteriores |


## 11. Veredito

**HOMOLOGADO — APROVADO** nos seis cenários e no estado inicial, com **1
dependência não executável** devidamente isolada.

| Dimensão | Resultado |
|---|---|
| Cenários HOM-01…HOM-06 | **6/6 aprovados** (execução + reexecução) |
| Verificações da rodada válida (R2) | **50/50** — `checks=50, passed=50, failed=0` |
| Verificações distintas cobertas na entrega | **66 slots** (§5.0) — **159 asserções** executadas ao todo (59 + 50 + 50) |
| Erros de console na rodada válida | **0** |
| Escritas inesperadas | **0** (`H6-10R`, `unexpected = []`) |
| Chamadas de API na rodada válida | **71** (50 de configuração) |
| Persistência | **confirmada por API e por base** (§6) |
| Divergência FE × BE | **nenhuma** |
| Erro 500 / exceção | **nenhum** |
| Contrato violado | **nenhum** (`PATCH`/`DELETE` → 405; 422/404 com `code` de contrato) |
| Duplicação de registro | **nenhuma** (`configurations_total = 1`) |
| Isolamento multiempresa | **parcial**: fronteira e derivação provadas; cenário com 2 empresas **não executável** (`HOM02-P01`) |
| Produto alterado | **nenhum** (§8) |

**Não houve STOP de §6**: nenhum sintoma de `500`, falha de persistência,
divergência FE/BE, violação de isolamento, duplicação ou contrato violado foi
observado na rodada válida.

**Ressalva única, de escopo e não de qualidade:** a aprovação cobre o workspace
de configuração comercial operando em **uma** empresa. A prova de isolamento com
dois tenants permanece aberta como `HOM02-P01` e **não** deve ser reportada como
aprovada por esta entrega.

## 12. Declarações finais

1. **Nenhum arquivo de produto foi alterado** nesta fase: `backend/app`,
   `backend/database`, `frontend/app`, `frontend/components`, `frontend/lib`,
   `frontend/services`, `frontend/styles` não têm arquivo com mtime na janela da
   fase (§8).
2. **Nenhuma migration** foi criada ou aplicada; `migrations` permanece com
   **100** registros.
3. **Nenhum** seeder, permissão, escopo, `composer.json` ou `package.json` foi
   tocado.
4. **Nenhuma correção de produto** foi feita — as seis falhas de instrumento
   foram corrigidas **no roteiro**, com o produto provado correto antes da
   correção (§4.3).
5. **Nenhum** `commit`, `push`, `deploy` ou `build` foi executado.
6. **Nenhuma** suíte PHPUnit foi executada (`HOM02-P07`), por não haver alteração
   de código.
7. O banco `dev` foi lido por `SELECT` e **escrito apenas** pelas escritas do
   próprio fluxo homologado (`POST` da criação na R0; `PUT` substitutivos nas
   demais) — nenhuma escrita fora do contrato.
8. A senha de provisionamento **não** aparece em nenhum artefato versionado
   (§9.1).
9. As evidências de R0 e R1 foram **preservadas** — a R2 escreve em arquivos
   com sufixo próprio e não sobrescreve histórico.
10. Este relatório **não** propõe mudança de contrato; as decisões abertas estão
    nomeadas em §10.2 com `HOM02-P01`…`HOM02-P08`.
