# GRAF-COM-B2-ORC-AUD-01 — auditoria (somente leitura) do fluxo comercial aprovado × implementação de `/orcamentos`

**Veredito: AUDITORIA CONCLUÍDA — nenhuma correção aplicada.** A implementação existente (`quotes` + `quote_items` + `/orcamentos`) está **correta e testada dentro do que se propôs** (abrir rascunho → incluir item → reler por identificação interna) e **não fecha** o fluxo comercial aprovado: dos **6 passos** do fluxo-alvo, **2** estão completos (3 e 4), **2** parciais (2 e 5) e **2** ausentes (1 e 6). Foram registrados **3 defeitos não declarados** (`D-AUD-01`…`D-AUD-03`, **um** deles S1), **9 lacunas de escopo declarado ou contratual** (`D-AUD-04`…`D-AUD-12`, **sete** S1) e **5 rastros documentais** (`R-01`…`R-05`). **Nenhum** arquivo de produto, migration, dependência, banco, teste ou `frontend/` foi alterado; **sem** commit, push ou deploy.

---

## §0. Controle do documento

| Item | Valor |
| --- | --- |
| **Objeto** | Fluxo aprovado `cliente → itens → cálculo → gravação` × implementação vigente de `/orcamentos` |
| **Natureza** | Auditoria **somente leitura** (nenhuma correção, nenhuma escrita de negócio) |
| **Pergunta de aceite** | “O que a operação comercial aprovada exige **não** está implementado, e o que **trava** o uso real da tela hoje?” |
| **Autoridade do “aprovado”** | `GRAF-COM-01-B-ARQUITETURA.md` §9.4 (B2 — Proposta); `GRAF-COM-B1-ARQ-02.md` §7.5 e §7.6; `GRAF-COM-B2-UX-01-proposta-experiencia-formacao-preco.md` §1–§7 |
| **Autoridade do “implementado”** | Código em `backend/app/Modules/Commercial/` e `frontend/app/(main)/orcamentos/`, medido nesta rodada |
| **Contenção** | Sem alteração de código, schema, seeder, dependência, banco ou configuração; sem commit/push/deploy |
| **Ferramentas** | `mcp__codegraph.codegraph_explore` (blast radius de `QuoteService`/`QuoteController`/`QuotePresenter`/`Quote`/`QuoteItem`, fonte relida do disco na chamada) + leitura direta, `grep` e execução do teste de frontend do módulo |

### §0.1 O que esta auditoria **não** faz

- **Não** decide regra comercial: desconto, validade, numeração, alçada, condição de pagamento e formato de documento seguem **decisão do Gerente** (mesma fronteira da `DA-03` de `GRAF-COM-01-B`: nenhum parâmetro presumido).
- **Não** implementa nada: cada divergência tem **correção proposta** com arquivos, sem patch.
- **Não** afirma comportamento não medido: toda afirmação sobre código traz **arquivo:linha**; toda afirmação sobre ambiente traz **evidência versionada**.

### §0.2 Convenção de classificação

| Tipo | Significado |
| --- | --- |
| **Defeito** | O código **contradiz uma garantia que ele mesmo declara** (ou o contrato que cita) — corrigível sem decisão de produto |
| **Lacuna** | Ausência **declarada** como “fora desta fase”: não é bug, é **escopo** — exige decisão do Gerente para virar fase |
| **Atrito** | Funciona, mas custa trabalho/entendimento desnecessário |

| Severidade | Significado |
| --- | --- |
| **S1** | **Trava** a operação comercial real (impede ou inviabiliza orçar de verdade) |
| **S2** | Atrito alto, com contorno manual custoso ou risco de número errado |
| **S3** | Cosmético/rastro, sem efeito no resultado |

---

## §1. Veredito em números

| Medida | Valor medido |
| --- | --- |
| Rotas de orçamento publicadas | **3** (`POST /commercial/quotes`, `GET /commercial/quotes/{id}`, `POST /commercial/quotes/{id}/items`) — `Routes/api.php:285-301` |
| Estados de orçamento no modelo | **1** (`draft`) — `Models/Quote.php:37-45` |
| Escritas no serviço | **2** (`create`, `addItem`) — `Services/QuoteService.php:80`, `:156` |
| Leituras no serviço | **1** (`find`) — `QuoteService.php:119` |
| Rotas de edição/remoção/descarte/listagem | **0** — declarado em `frontend/services/quoteService.ts:35-36` |
| Passos do fluxo-alvo completos | **2 de 6** (passo 3 composição, passo 4 custo) — ver §2 |
| Testes do agregado implementado | **12** de rota (`QuoteHttpTest` T-OR-01…12) + **5** de serviço (`QuoteItemPriceSnapshotTest`) + **29** de frontend (executados nesta rodada: `29/29`, exit 0) |
| Divergências **S1** | **8** (1 defeito + 7 lacunas) |
| Divergências **S2/S3** | **4** (3 S2 + 1 S3) |
| Arquivos de produto alterados por esta auditoria | **0** |

---

## §2. O fluxo **aprovado** (com citação)

### §2.1 Os seis passos (`GRAF-COM-B2-UX-01` §6, linhas 280-300)

```text
1 PEDIDO      cliente descreve a necessidade (texto, voz, e-mail)
2 CONTEXTO    dados do cliente + histórico + condições
3 COMPOSIÇÃO  item do catálogo → configuração → ficha técnica → custo
4 CUSTO       motor L3 devolve totals.total + pendências
5 POLÍTICA    versão escolhida aplica markup → total_price
6 PROPOSTA    itens + preços + condições → documento comercial
```

| # | Passo | Estado **declarado no documento aprovado** | Citação |
| --- | --- | --- | --- |
| 1 | Pedido | **[NÃO EXISTE]** na data da proposta | §6, linha 293 |
| 2 | Contexto comercial | **[PARCIAL]** — cliente existe, orçamento não consome | §6, linha 294 |
| 3 | Composição técnica | **[EXISTE]** — configuração + `preview` + ficha ativa | §6, linha 295 |
| 4 | Custo | **[EXISTE]** — motor L3 com bloqueios D-2/D-5 | §6, linha 296 |
| 5 | Política de preço | **[PARCIAL]** — motor existe, **sem rota** | §6, linha 297 |
| 6 | Proposta | **[NÃO EXISTE]** — envio é categoria B | §6, linha 298 |

### §2.2 O passo 5 é o coração do fluxo aprovado (§6.1, linhas 302-328)

| Regra de apresentação aprovada | Exigência |
| --- | --- |
| o custo é **entrada**, não saída | mostrar o custo **usado**, com a data do snapshot |
| o markup efetivo é **explicado** | “markup do item (12,0000%)” × “markup padrão (10,0000%)” — origem vem de `PriceResult::markupSource` |
| o total é **autoritativo** | unitários em linha secundária, com nota “derivados do total” |
| a versão usada é **nomeada** | “Política X · versão 3”, com link para o detalhe |

### §2.3 O entregável B2 aprovado (`GRAF-COM-01-B` §9.4, linhas 1381-1390)

| Item | Contrato aprovado |
| --- | --- |
| **Entregáveis** | `proposals`, `proposal_versions`, `proposal_items`; snapshot de custo; estados `draft`/`sent`/`approved`/`rejected`; endpoints; tela com `DataGrid` e navegação `cpanel-tabs` |
| **Aceite** | `sent` **imutável**; `technical_sheet_version_id` **congelado**; **revalidação** de C-03 na emissão; PDF (se decidido) |
| **Testes** | imutabilidade de `sent`; custo bloqueado impede envio; isolamento; snapshot não muda quando o material muda |

### §2.4 Fronteiras que o aprovado impõe ao B2

| Fronteira | Citação | Consequência para a tela de orçamento |
| --- | --- | --- |
| **Registro × compromisso** — enviar/prometer é **compromisso** | `ARQ-02` §7.5, linhas 2064-2071 | o rascunho pode ser categoria A; **enviar** exige categoria B (gate de aprovação) |
| **O B2 não reimplementa custo nem preço** | `ARQ-02` §7.6, linhas 2073-2084 | o B2 **deve** chamar `preview` e congelar com `snapshot` |
| **A tela nunca calcula preço** (`I-1`) | `B2-UX-01` §2.3, linha 153 | todo número vem do servidor |
| **A tela nunca inventa versão** (`I-4`) | §2.3, linha 156 | toda versão exibida tem `id`/`version` do envelope, sem seleção automática silenciosa |
| **A regra é visível no momento da decisão** (`P-UX-2`) | §3, linha 165 | markup efetivo e **origem** aparecem onde se decide |
| **Falha bloqueante vira próximo passo** (`P-UX-7`) | §3, linha 170 | `policy_missing` → CTA “Criar política”; `policy_incomplete` → “Completar versão” |
| **Frases proibidas** | §2.2, linhas 139-147 | não existe “preço provisório”, “política vigente”, “margem” |

---

## §3. O fluxo **implementado** (medido no código)

### §3.1 Superfície HTTP existente

| Rota | Permissão | Efeito | Arquivo |
| --- | --- | --- | --- |
| `POST /api/v1/commercial/quotes` | `commercial.quotes,create` | insere cabeçalho `draft`, BRL, `subtotal = total = 0.00` | `Routes/api.php:289-290`; `QuoteService.php:80-109` |
| `GET /api/v1/commercial/quotes/{id}` | `commercial.quotes,view` | cabeçalho + linhas + snapshots (404 de outra empresa) | `Routes/api.php:292-294`; `QuoteService.php:119` |
| `POST /api/v1/commercial/quotes/{id}/items` | `commercial.quotes,create` | congela custo (`snapshot`) + preço (`freeze`) na mesma transação, grava a linha e **recalcula os totais do cabeçalho** | `Routes/api.php:296-298`; `QuoteService.php:156-230` |

### §3.2 Rotas que **existem** e não são usadas por esta tela

| Rota | Permissão exigida | Por que importa aqui |
| --- | --- | --- |
| `POST /api/v1/commercial/configurations/{id}/preview` | `commercial.configurations,`**`update`** | é o `preview` do motor (`CB1-E07`) que `ARQ-02` §7.6 manda o B2 consumir — não persiste nada (`Routes/api.php:146-148`) |
| `POST /api/v1/commercial/cost-snapshots/{id}/price` | `commercial.pricing,`**`create`** | cálculo de preço **sem gravar** (`PC-3 = A`) — é a única prévia de preço existente (`Routes/api.php:190-192`) |
| `GET /api/v1/commercial/cost-snapshots/{id}` | `commercial.configurations,view` | custo congelado; **é** usado pela coluna “Custos” (`Routes/api.php:186-188`) |

### §3.3 Modelo de dados implementado

| Tabela | Papel | Colunas que **não** existem |
| --- | --- | --- |
| `quotes` | cabeçalho comercial: cliente opcional, `status`, `currency`, `subtotal`, `total`, autoria | `number`, `valid_until`, `discount_total`, `version`, `sent_at`, `approved_at`, `approval_id` |
| `quote_items` | ponteiro: catálogo + configuração + snapshot de custo + snapshot de preço | `quantity`, custo e preço — **de propósito**: os números moram nos snapshots (decisão `FINAL-01`/`D-F6-02`, `QuoteItem.php`) |

Fonte: `backend/database/migrations-core/2026_11_25_120000_create_commercial_quotes_tables.php`, `Models/Quote.php:37-45`, `Models/QuoteItem.php`.

### §3.4 O que a tela faz hoje (estados reais)

| Bloco | Comportamento | Evidência |
| --- | --- | --- |
| Abertura | `#quote-open` cria **sempre um rascunho novo**; cliente é opcional | `page.tsx` (form de abertura); `lib/commercialQuote.ts:474-476` |
| Consulta | `#quote-lookup` recebe **identificação interna** digitada (`Ex.: 12`) | `lib/commercialQuote.ts:496-503` |
| Inclusão | seleciona **configuração** (`#quote-item-configuration`) + **política** (`#quote-item-policy`) + **quantidade** (`#quote-item-quantity`) → `POST .../items` | `page.tsx:1016-1188` |
| Política sem `view` | cai para campo de **versão por identificador interno** (`Ex.: 3`) | `lib/commercialQuote.ts:557-566`; `page.tsx:1096-1130` |
| Grade de itens | `DataGrid` com item, quantidade, custo (lido por linha), markup, preço, total | `page.tsx:693-697` |
| Situação exibida | `Rascunho` (único estado) + nota “sem desconto, vigência, numeração comercial ou aprovação” | `lib/commercialQuote.ts:440-443` |
| Sem acesso | card `#quote-restricted` explica e manda falar com o gestor | `lib/commercialQuote.ts:459-467` |

### §3.5 Situação do menu (medida em ambiente DEV)

| Nó publicado em `/me/modules` | Rota |
| --- | --- |
| Comercial → Clientes, Catálogo, **Orçamentos** | `/clientes`, `/catalogo`, `/orcamentos` |
| **Configurações comerciais / Precificação** | **ausentes** — `commercial.configurations`, `commercial.cost_rules` e `commercial.pricing` têm `route = NULL` (`2026_11_20_120000_provision_commercial_pricing_scope.php:183,200`; F3 idem por decisão) |

Evidência: `docs/reports/evidence/GRAF-COM-B2-ORC-FIX-02/orcfix02-me-modules.json` e `orcfix02-dev-estado.txt` (módulo 46 `commercial.quotes` com `route = /orcamentos`).

---

## §4. Divergências (fluxo aprovado × implementado)

### §4.1 Quadro resumo

| ID | Tipo | Sev | Divergência | Passo afetado |
| --- | --- | --- | --- | --- |
| `D-AUD-01` | Defeito | S2 | Configuração **arquivada** continua selecionável e é **precificada** | 3/4 |
| `D-AUD-02` | Defeito | **S1** | Pré-requisitos ausentes (“Crie uma configuração/política”) **sem caminho** — nem CTA na tela, nem nó no menu | 3/5 |
| `D-AUD-03` | Defeito | S2 | Seletor de configuração truncado em **100** linhas; a busca é **local** e as mais antigas ficam inalcançáveis | 3 |
| `D-AUD-04` | Lacuna | **S1** | **Não existe lista/busca** de orçamentos: só se alcança um rascunho pela **identificação interna** digitada | 2 |
| `D-AUD-05` | Lacuna | **S1** | **Não há edição/remoção de linha** nem troca de cliente: item errado é permanente | 3 |
| `D-AUD-06` | Lacuna | **S1** | **Não há descarte nem transição** de estado: rascunho é imortal | 6 |
| `D-AUD-07` | Lacuna | **S1** | **Grava antes de mostrar**: não há prévia de custo/preço antes de decidir (contraria `P-UX-2` e `ARQ-02` §7.6) | 4/5 |
| `D-AUD-08` | Lacuna | **S1** | Nenhuma rota de prévia sob a permissão do vendedor (`quotes`) — pré-requisito técnico de `D-AUD-07` | 4/5 |
| `D-AUD-09` | Lacuna | **S1** | Sem **número, validade, desconto e condição de pagamento**: não é documento comercial | 6 |
| `D-AUD-10` | Lacuna | **S1** | Sem **proposta/versões/envio**: `proposals`, `proposal_versions`, `proposal_items` e a imutabilidade de `sent` não existem | 6 |
| `D-AUD-11` | Lacuna | S2 | Custo congelado exibido **sem data/`drift`**: preço pode estar sobre custo velho | 4 |
| `D-AUD-12` | Atrito | S3 | `markup_source` não exibido; versão da política não é **nomeada** na grade | 5 |

### §4.2 `D-AUD-01` — configuração arquivada é precificável (Defeito · S2)

**Evidência.** `QuoteItemConfiguration` declara três estados (`draft`, `ready`, `archived`) e `archived` é **terminal** — “`archive` é a única transição implementada e **não há reabertura**” (`Services/ItemConfigurationService.php:53-55`; `Models/QuoteItemConfiguration.php:22-23,37`). Mesmo assim:

| Verificação | Resultado medido |
| --- | --- |
| `paginate` filtra `archived` por padrão? | **Não** — só filtra quando o filtro `status` **é enviado** (`ItemConfigurationService.php:214-238`) |
| A tela envia `status`? | **Não** — envia `per_page: 100` e mapeia **todos** os itens para opções, com o rótulo de situação no texto da opção (`page.tsx:230-272`, `:610-624`) |
| `QuoteItemCostSnapshotService` / `QuoteItemPriceSnapshotService` recusam configuração arquivada? | **Não** — `grep -c 'archived'` = **0** nos dois arquivos |
| `QuoteService::addItem` verifica `status` da configuração? | **Não** — o único estado checado é o **do orçamento** (`QuoteService.php:174`, `NOT_DRAFT`) |

**Efeito comercial.** O vendedor pode congelar custo e preço de uma configuração **descartada** e o orçamento sai com número aparentemente válido. Como a lista mostra o rótulo “Arquivada”, o operador **vê** que é descartada e mesmo assim pode escolhê-la — a tela informa e não impede. É o único ponto em que o sistema aceita um insumo que ele mesmo declara encerrado.

**Correção proposta (sem decisão de produto pendente).** Rejeitar na **escrita** (fonte da verdade) e esconder na leitura:
- `backend/app/Modules/Commercial/Services/QuoteService.php` — antes de congelar, ler a configuração e recusar `archived` com código novo no catálogo de `QuoteCodes` (padrão `configuration.*` de §11.1), devolvendo `422`.
- `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` — `paginate` com exclusão padrão de `archived` (ou parâmetro explícito `include_archived`), preservando o filtro por `status` quando enviado.
- `frontend/app/(main)/orcamentos/page.tsx` — filtrar `archived` das opções (defesa em profundidade; a regra real fica no backend).

### §4.3 `D-AUD-02` — pré-requisito ausente sem caminho (Defeito · **S1**)

**Evidência.** A tela diz literalmente “Nenhuma configuração disponível. **Crie uma configuração comercial** antes de incluir itens.” (`lib/commercialQuote.ts:542`) e “Nenhuma política publicada. **Crie uma política de precificação** antes de incluir itens.” (`:557`), e **não oferece nenhum link**:

| Verificação | Resultado medido |
| --- | --- |
| `href=` / `<Link` em `page.tsx` de `/orcamentos` | **0 ocorrências** |
| As telas de pré-requisito existem? | **Sim** — `configuracoes-comerciais/nova`, `/[id]`, `/precificacao`, `/precificacao/nova`, `/precificacao/[id]/nova-versao` |
| Elas estão no menu? | **Não** — `commercial.configurations`, `commercial.cost_rules` e `commercial.pricing` têm `route = NULL`, logo o `MenuService` não publica nó (§3.5) |
| Há precedente de CTA no produto? | **Sim** — `/catalogo` e `/fichas-tecnicas` navegam para `.../configuracoes-comerciais/nova?item=` e `.../precificacao` (`catalogo/page.tsx:342,418`; `fichas-tecnicas/page.tsx:614`; `fichas-tecnicas/nova/page.tsx:359`; `fichas-tecnicas/[id]/page.tsx:631`) |

**Efeito comercial.** Para o operador novo, `/orcamentos` é um **beco sem saída**: a tela manda criar um pré-requisito que **não está em lugar nenhum do menu** e não aponta para onde ir. A saída existe, mas exige adivinhar a URL `/configuracoes-comerciais/precificacao`. É a divergência que mais custa na operação real, porque acontece **antes** de qualquer item ser incluído — e `P-UX-7` do documento aprovado exige exatamente o contrário (“toda falha bloqueante oferece o próximo passo”).

**Correção proposta.**
- `frontend/app/(main)/orcamentos/page.tsx` — CTA nas duas mensagens vazias e no estado `unavailable`: `router.push('/configuracoes-comerciais/nova')` e `router.push(PRICING_POLICY_CREATE_LIST_PATH)` (constante já existente em `frontend/lib/pricingPolicyCreate.ts:46`), seguindo o padrão de `/catalogo`.
- `frontend/lib/commercialQuote.ts` — rótulos dos CTAs como constantes (convenção do arquivo).
- Nó de menu: **decisão pendente** (`P-AUD-01`) — publicar `route` para os três escopos é mudança de provisionamento (migration aditiva); o CTA resolve a operação **sem** tocar no menu.

### §4.4 `D-AUD-03` — seletor truncado em silêncio (Defeito · S2)

**Evidência.** `page.tsx:246` pede `per_page: 100`; `ItemConfigurationService::MAX_PER_PAGE = 100` (`:60-63`) e a ordem é `created_at desc, id desc` (`:236-238`). O seletor **é** um `SearchableSelect` com busca (`page.tsx:1040-1053`), mas a busca é **local** — filtra as 100 linhas já carregadas; não há paginação nem busca no servidor. Não existe listagem própria de configurações — `SavedItemConfigurationsPanel` vive embutido em `ItemConfigurationWorkspace` (`:985`), usado por `nova`/`[id]`.

**Efeito comercial.** A partir da **101ª** configuração, as mais antigas **desaparecem do seletor sem aviso** — e a busca não as encontra, porque só varre o que foi baixado. O operador não consegue orçar um produto cuja configuração existe; a leitura natural é “essa configuração não existe” e o reflexo é **criar outra** — duplicando o cadastro que `linked_to_quote_item` e o arquivamento existem para evitar.

**Correção proposta.** O filtro `catalog_item_id` no servidor já existe (`ItemConfigurationService.php:222-224`); o caminho barato é o seletor passar a buscar por item de catálogo (ou por termo) **no servidor**, com paginação explícita, e — como alternativa mínima — aviso de truncamento quando `total > per_page`. Arquivos: `frontend/app/(main)/orcamentos/page.tsx`, `frontend/services/itemConfigurationService.ts` e, se o filtro for textual, `backend/app/Modules/Commercial/Requests/ItemConfigurationIndexRequest.php`.

### §4.5 `D-AUD-04` — sem lista/busca de orçamentos (Lacuna · **S1**)

**Evidência.** Não existe `GET /commercial/quotes` (lista) em `Routes/api.php:285-301`, nem método de listagem em `QuoteService` (só `create` `:80`, `find` `:119`, `addItem` `:156`). O único acesso é `#quote-lookup`, que pede **identificação interna** — “`Ex.: 12`” (`lib/commercialQuote.ts:496-503`), com a ressalva de que não é número comercial (`:450`).

**Efeito comercial.** O vendedor **não consegue retomar** um orçamento que começou: o `id` aparece **uma vez**, no ato da criação, e depois depende de ele ter anotado. Se a aba fechar, o rascunho fica inalcançável para o usuário — embora continue gravado. Para um fluxo de venda real (cliente liga de volta, pedido pela metade), isso é **trava**, não atrito.

**Correção proposta.** `GET /api/v1/commercial/quotes` com filtros (`customer_id`, `status`, período) + `QuoteService::paginate` sob `commercial.quotes,view` + grade `DataGrid` em `/orcamentos` (padrão obrigatório do produto), com “Continuar” abrindo o rascunho. Arquivos: `Routes/api.php`, `Controllers/QuoteController.php`, `Services/QuoteService.php`, `Presenters/QuotePresenter.php`, `Requests/QuoteIndexRequest.php` (novo), `frontend/services/quoteService.ts`, `frontend/app/(main)/orcamentos/page.tsx`. **Sem migration.** Depende de `P-AUD-02` só para decidir se a lista mostra também propostas enviadas (`D-AUD-10`).

### §4.6 `D-AUD-05` — item errado é permanente (Lacuna · **S1**)

**Evidência.** `frontend/services/quoteService.ts:35-36` declara: “*não há `PUT`, `PATCH` ou `DELETE` de orçamento nesta fase*”. Confirma-se no backend: 3 rotas, nenhuma de mutação de linha (`Routes/api.php:285-301`); `quote_items` não tem coluna de estado; o total do cabeçalho é recalculado **por soma** das linhas (`QuoteService.php:156-230`).

**Efeito comercial.** Errar a quantidade — ou escolher a configuração errada — **invalida o orçamento inteiro**: não há como corrigir nem remover a linha, e o cabeçalho não pode ser reaproveitado. O único caminho é abrir outro rascunho e descartar o primeiro — que também não pode ser descartado (`D-AUD-06`). O resultado no DEV é medido: rascunho residual `quotes.id = 1`, `total = 118821.43`, sem uso e sem remoção possível (`evidence/GRAF-COM-B2-ORC-FIX-02/orcfix02-dev-estado.txt` para a contagem `quotes_count = 1`; `orcfix02-qa.json` para o `total`).

**Correção proposta.** `DELETE /commercial/quotes/{id}/items/{item}` (ou `PUT` de quantidade), com recálculo do cabeçalho na mesma transação. **Exige decisão** (`P-AUD-02`): alterar linha em `draft` é registro (categoria A) ou compromisso (B)? Pela `ARQ-02` §7.5, rascunho é **registro** ⇒ categoria A, mas a reversão de totais precisa de teste de consistência (`subtotal`/`total` = soma exata das linhas). Arquivos: `Routes/api.php`, `Controllers/QuoteController.php`, `Services/QuoteService.php` (novo `removeItem`), `frontend/services/quoteService.ts`, `frontend/app/(main)/orcamentos/page.tsx`.

### §4.7 `D-AUD-06` — rascunho imortal (Lacuna · **S1**)

**Evidência.** `Quote::STATUSES = [STATUS_DRAFT]` (`Models/Quote.php:37-45`); nenhuma transição implementada; nenhuma rota de descarte, arquivamento ou expiração (`Routes/api.php:285-301`); `QuoteService` só insere (`:80`), lê (`:119`) e inclui item (`:156`). O texto da tela admite a ausência de numeração e de aprovação (`lib/commercialQuote.ts:440-443`), mas **não** menciona que o rascunho não pode ser encerrado.

**Efeito comercial.** Todo ensaio vira registro **permanente**: a base acumula rascunhos sem uso e cada teste de operador polui o comercial. No DEV o efeito já está medido (1 rascunho órfão com `R$ 118.821,43`, `D-AUD-05`). Em produção isso vira ruído em relatório e, quando `D-AUD-10` chegar, base falsa para indicadores de conversão.

**Correção proposta.** Transição mínima `draft → discarded` (ou `archived`, seguindo o vocabulário de `QuoteItemConfiguration`) com `discarded_at`/`status` + `PATCH/DELETE /commercial/quotes/{id}` sob `commercial.quotes,create`. **Sem migration** se `status` for reaproveitado; **com migration aditiva** se a decisão for por coluna de descarte lógico. Decisão: `P-AUD-03` (quem pode descartar e se o descarte apaga ou apenas marca).

### §4.8 `D-AUD-07` e `D-AUD-08` — grava antes de mostrar, e sem rota de prévia (Lacuna · **S1**)

**Evidência (`D-AUD-07`).** A tela não tem prévia: o único caminho é `POST .../items`, que **congela** custo e preço na mesma transação (`QuoteService.php:156-230`) e devolve o cabeçalho com os totais. A UX declara isso como decisão — o servidor “congela custo e preço no mesmo ato”. O documento aprovado, porém, exige o oposto no passo 5: “o custo é **entrada**, não saída” e “a regra é **visível no momento da decisão**” (`B2-UX-01` §6.1, linhas 306-313; `P-UX-2`, linha 165), e a `ARQ-02` §7.6 (linhas 2073-2084) manda o B2 **consumir `preview`** e congelar com `snapshot`.

**Evidência (`D-AUD-08`) — por que 07 não é “só tela”.** As duas rotas de prévia existentes exigem permissões que **não** são as do vendedor:

| Rota de prévia | Permissão exigida | O vendedor (`commercial.quotes`) tem? |
| --- | --- | --- |
| `POST /commercial/configurations/{id}/preview` | `commercial.configurations,update` | **Não** — e não deveria: `update` permite alterar a configuração |
| `POST /commercial/cost-snapshots/{id}/price` | `commercial.pricing,create` | **Não** — e `create` é escrita de política |

Ou seja: **o vendedor consegue congelar preço mas não consegue simular preço**. A assimetria é do contrato de permissões, não da tela — daí ser lacuna com decisão, e não defeito.

**Efeito comercial.** O vendedor descobre o preço **depois** de gravar. Se o número não servir, não há como desfazer (`D-AUD-05`/`D-AUD-06`) e ele tende a criar outro rascunho, repetindo o ciclo. Na prática, o fluxo aprovado (“ver custo → decidir → ver preço → então registrar”) chega ao operador invertido (“registrar → ver → reclamar”).

**Correção proposta.** Rota de leitura sob a permissão do vendedor — `POST /commercial/quotes/preview` (`commercial.quotes,view`) recebendo `configuration_id` + `quantity` + `pricing_policy_version_id`, chamando o **mesmo** serviço de custo e o **mesmo** `QuoteItemPriceSnapshotService` em modo dry-run, devolvendo o envelope **sem persistir**. Regra de ouro: a prévia **não** reimplementa cálculo (`ARQ-02` §7.6) — tem de delegar. Arquivos: `Routes/api.php`, `Controllers/QuoteController.php`, `Services/QuoteService.php` (novo `preview`), `Requests/PreviewQuoteItemRequest.php` (novo), `frontend/services/quoteService.ts`, `page.tsx`. Depende de `P-AUD-04`.

### §4.9 `D-AUD-09` — não é documento comercial (Lacuna · **S1**)

**Evidência.** `quotes` não tem `number`, `valid_until`, `discount_total`, `payment_terms` nem `version`; o cabeçalho guarda apenas cliente, `status`, `currency`, `subtotal`, `total` e autoria (`migrations-core/2026_11_25_120000_create_commercial_quotes_tables.php`; `Presenters/QuotePresenter.php` não apresenta nenhum desses campos). A tela **declara** a ausência: “sem desconto, vigência, numeração comercial ou aprovação” (`lib/commercialQuote.ts:440-443`).

**Efeito comercial.** O que existe é um **registro de cálculo**, não um orçamento: não tem identificador para o cliente citar, não tem prazo (“válido até”), não tem desconto negociado, não tem condição de pagamento. Não é possível enviar ao cliente nem arquivar como proposta — o que transforma os passos 5 e 6 do fluxo aprovado em **cálculo interno**.

**Correção proposta.** **Todas as regras são decisão do Gerente** (`P-AUD-05`) — nenhuma pode ser presumida (fronteira `DA-03`): formato/série do número e quando ele é atribuído (na emissão ou na aprovação?); prazo de validade padrão e por cliente; desconto por item × desconto global, com ou sem alçada; vocabulário de condição de pagamento. Depois da decisão: migration aditiva em `quotes` + presenter + validação (números positivos, validade ≥ hoje) + tela.

### §4.10 `D-AUD-10` — proposta, versões e envio não existem (Lacuna · **S1**)

**Evidência.** `GRAF-COM-01-B` §9.4 (linhas 1381-1390) aprova `proposals`, `proposal_versions`, `proposal_items`, estados `draft`/`sent`/`approved`/`rejected`, `sent` **imutável** e revalidação na emissão. No código: **nenhuma** dessas tabelas, **nenhum** desses estados (`Quote::STATUSES` = `[draft]`), **nenhuma** rota de envio/aprovação. O gate de aprovação (categoria B) tampouco existe — o `GRAF-COM-B1-F4-HTTP-01` já registrou que não há model/tabela/serviço/rota de aprovação (`D-0`).

**Efeito comercial.** Sem esse bloco o sistema **não entrega o entregável aprovado do B2**: não há versão do que foi prometido, não há imutabilidade de `sent` e não há como provar ao cliente o que foi oferecido quando o custo muda. O `quotes` atual é, na melhor leitura, o **rascunho interno** que antecederia a proposta — e é assim que a própria tela se descreve.

**Correção proposta.** **Fase própria**, com decisão prévia (`P-AUD-06`): (a) `quotes` evolui para `proposal_versions`, ou `proposals` nasce como agregado separado; (b) o envio é **categoria B** — sem `AutonomyPolicy`/`ToolDef.category` (pendência `P04` de `F4-HTTP-01`) o gate não existe e a escrita por agente cairia em `deny`; (c) PDF entra só se decidido. Não é ajuste de tela.

### §4.11 `D-AUD-11` — custo congelado sem data nem `drift` (Lacuna · S2)

**Evidência.** A grade lê o custo por linha via `GET /commercial/cost-snapshots/{id}` e mostra `total`, devolvendo `—` com nota quando o snapshot está bloqueado por D-2 (`services/quoteService.ts:100-112`; `page.tsx:682-690`). O snapshot é imutável por desenho, mas: (a) a tela **não exibe a data** do congelamento; (b) o `QuotePresenter` **não expõe** `created_at` do snapshot — só `id`, `quantity`, `cost_hash`, `price_hash`, markup, preço e `pricing_policy_version_id` (`QuotePresenter.php:92-107`); (c) não há `drift` de orçamento (o `drift` existe para configuração).

**Efeito comercial.** Um rascunho de três semanas atrás mostra preço calculado sobre custo de três semanas atrás **com a mesma aparência** de um cálculo de hoje. Como o rascunho é imortal (`D-AUD-06`) e o material muda de preço, o número pode ir ao cliente desatualizado sem nenhum aviso. O passo 5 aprovado exige justamente mostrar o custo **usado, com a data**.

**Correção proposta.** `Presenters/QuotePresenter.php` — expor `created_at` do snapshot de custo e de preço por linha (aditivo, sem migration); `frontend/lib/commercialQuote.ts` + `page.tsx` — coluna/nota “custo de dd/mm/aaaa” e aviso acima da grade quando o snapshot mais antigo passar do limite que o Gerente definir (`P-AUD-07`).

### §4.12 `D-AUD-12` — markup sem origem e política sem nome (Atrito · S3)

**Evidência.** O presenter **já entrega** `markup_source` e `pricing_policy_version_id` (`QuotePresenter.php:101-105`), mas a coluna “Markup” renderiza **somente** `markup_percent` (`page.tsx:692-698`): o dado chega e é descartado. A versão da política também não aparece na linha; só o percentual.

**Efeito comercial.** Baixo no resultado (o número está certo), alto em confiança: quando o cliente contesta o preço, o operador não consegue dizer **de onde veio** o markup (“markup do item” × “markup padrão”) nem **qual versão** foi usada, sem abrir o banco. O passo 5 aprovado pede exatamente esses dois rótulos (`B2-UX-01` §6.1, linhas 306-313).

**Correção proposta.** **Só apresentação, sem backend**: nota de origem na célula de markup e tooltip/coluna com “versão {id}” a partir dos campos já presentes no envelope (`I-4`: nada inferido na tela). Arquivos: `frontend/app/(main)/orcamentos/page.tsx`, `frontend/lib/commercialQuote.ts`; testes em `frontend/tests/commercialQuote.test.mjs`.

### §4.13 Rastros documentais

| ID | Rastro | Efeito |
| --- | --- | --- |
| `R-01` | `Quote.php:12` cita `ARQ-02 §9.8` e `QuoteItem.php:10` cita `ARQ-02 §9.9`; o `GRAF-COM-B1-ARQ-02` **termina a §9 em `9.7`** (`grep '^#\{2,3\} 9\.[0-9]*'` → `9.1`…`9.7`) | Referência quebrada: quem audita não acha a cláusula citada. O contrato real de `quotes`/`quote_items` está em `§9.1`+`§17.11`, não em `9.8`/`9.9` |
| `R-02` | A SPEC do orçamento (`ORC-01`/`ORC-02`) **não está versionada** em `docs/reports/` — só os relatórios `HOM-01`/`FIX-01`/`FIX-02` | Mesma família de `B0-S02`: o “aprovado” do orçamento é reconstruído por relatório, não por SPEC arquivada (`P-AUD-08`) |
| `R-03` | `markup_source` e `pricing_policy_version_id` trafegam e não são exibidos (`D-AUD-12`) | Dado pago, não usado |
| `R-04` | O índice do CodeGraph aponta **ausência de teste direto** para `QuotePresenter` e `addItem`; a cobertura existe pela rota (`QuoteHttpTest`, 12 testes) e pelo serviço (`QuoteItemPriceSnapshotTest`, 5) | Não é lacuna de teste, mas o presenter não tem teste unitário próprio |
| `R-05` | O rascunho residual do DEV (`quotes.id = 1`, `R$ 118.821,43`) não pode ser removido por nenhum caminho de produto | **Prova material** de `D-AUD-05` + `D-AUD-06` |

---

## §5. Plano de correção por lote (mapa de arquivos)

> **Nada disso foi executado.** É o mapa que uma fase de correção deve seguir, na ordem em que reduz risco comercial mais rápido. Lotes **1** e **2** não dependem de decisão de produto além das indicadas; **3**, **4** e **5** dependem.

| Lote | Divergências | Arquivos | Migration | Risco |
| --- | --- | --- | --- | --- |
| **L1 — caminho e higiene** | `D-AUD-01`, `D-AUD-02`, `D-AUD-03`, `D-AUD-11`, `D-AUD-12` | `QuoteService.php`, `ItemConfigurationService.php`, `QuotePresenter.php` (aditivo), `page.tsx`, `commercialQuote.ts`, `itemConfigurationService.ts`, `QuoteHttpTest.php` | **Não** | Baixo — leitura, validação e texto; ponto de atenção: `paginate` excluir `archived` sem quebrar `ItemConfigurationWorkspace` |
| **L2 — posse do rascunho** | `D-AUD-04`, `D-AUD-05`, `D-AUD-06` | `Routes/api.php`, `QuoteController.php`, `QuoteService.php` (`paginate`, `removeItem`, `discard`), `QuotePresenter.php`, `Requests/QuoteIndexRequest.php`, `quoteService.ts`, `page.tsx` | **Condicional** — só se `discard` criar coluna | Médio — recálculo de `subtotal`/`total` e o `status` único do agregado; exige `P-AUD-02`/`P-AUD-03` |
| **L3 — prévia** | `D-AUD-07`, `D-AUD-08` | `Routes/api.php`, `QuoteController.php`, `QuoteService.php` (`preview`), `Requests/PreviewQuoteItemRequest.php`, `quoteService.ts`, `page.tsx`, `commercialQuote.ts` | Não | Médio-alto — **não pode** duplicar cálculo; teste obrigatório de igualdade `preview` × `addItem` em `total`, `unit_price` e `markup_percent` |
| **L4 — documento comercial** | `D-AUD-09` | migration aditiva em `quotes`, `Quote.php`, `QuotePresenter.php`, requests, `page.tsx` | **Sim** | Alto — regra do Gerente (`P-AUD-05`); migration aditiva com `down()` vazio, no fluxo `migrations-core` |
| **L5 — proposta e envio** | `D-AUD-10` | agregado novo (`proposals`/`proposal_versions`/`proposal_items`), serviços, rotas, presenter, tela, gate de aprovação | **Sim** | Muito alto — exige `AutonomyPolicy`/`ToolDef.category` e decisão de fase (`P-AUD-06`) |

### §5.1 Regra de sequenciamento

1. **L1 antes de tudo**: é o lote que impede número inválido (`D-AUD-01`) e devolve próximo passo ao operador (`D-AUD-02`) — custo baixo, efeito imediato.
2. **L2 antes de L3**: sem lista e sem remoção, a prévia de L3 só ensina o vendedor a criar rascunhos que ele não consegue usar nem apagar.
3. **L4 antes de L5**: número, validade e desconto são atributos do **documento**; criar `proposals` antes de decidir isso obriga a migrar duas vezes.
4. **L5 é fase própria**: não entra como “ajuste do orçamento”.

---

## §6. Critérios de aceite no navegador (roteiro CDP proposto)

Convenções herdadas dos roteiros do produto (`docs/reports/evidence/**/gpros-*-qa.mjs`): Chrome headless via CDP, **login real**, viewport **1600 × 1000**, expectativa **derivada da API/banco** (nunca escrita à mão), `unexpectedWrites = 0` e `consoleErrors = 0` como critérios de higiene.

### §6.1 L1 — `D-AUD-01`, `D-AUD-02`, `D-AUD-03`, `D-AUD-11`, `D-AUD-12`

| Verificação | Asserção observável | Derivação |
| --- | --- | --- |
| `V1` CTA de configuração | com **0** configurações, `#quote-item-configuration-unavailable` traz botão que navega para `/configuracoes-comerciais/nova` | `SELECT COUNT(*)` de configurações no MySQL |
| `V2` CTA de política | com **0** políticas, `#quote-item-policy-empty` traz botão para `/configuracoes-comerciais/precificacao` | `SELECT COUNT(*)` de políticas |
| `V3` arquivada fora do seletor | nenhuma `<option>` de `#quote-item-configuration` contém o rótulo “Arquivada” | `status = 'archived'` no banco |
| `V4` arquivada recusada na escrita | `POST .../items` com configuração arquivada devolve `422` e **não** cria linha | `SELECT COUNT(*) FROM quote_items` antes/depois |
| `V5` truncamento | com `COUNT(*) > 100` a tela **avisa** que a lista está incompleta (ou a busca passa a ser no servidor e acha a configuração antiga) | `COUNT(*) > MAX_PER_PAGE` |
| `V6` data do custo | a célula de custo mostra a data idêntica ao `created_at` do snapshot na API | `GET /commercial/quotes/{id}` |
| `V7` origem do markup | a célula exibe “markup do item”/“markup padrão” **igual** a `markup_source` | `markup_source` da API |

### §6.2 L2 — `D-AUD-04`, `D-AUD-05`, `D-AUD-06`

| Verificação | Asserção observável | Derivação |
| --- | --- | --- |
| `V8` lista | a grade lista exatamente os orçamentos da empresa; orçamento de outra empresa **não** aparece nem por busca | `SELECT id FROM quotes WHERE company_id = ?` × segunda empresa criada no teste |
| `V9` retomada | “Continuar” abre o rascunho com o mesmo `id`, `total` e itens da API | `GET /commercial/quotes/{id}` antes do clique |
| `V10` remoção de linha | remover a última linha devolve `subtotal = total = 0.00` **no servidor** (não só na tela) | `GET` após o `DELETE` |
| `V11` descarte | descartar remove o rascunho da lista padrão, mantém consulta por `id` e faz `POST items` devolver `422` | `status`/`discarded_at` no banco |

### §6.3 L3 — `D-AUD-07`, `D-AUD-08`

| Verificação | Asserção observável | Derivação |
| --- | --- | --- |
| `V12` prévia sem escrita | ao trocar configuração/quantidade, custo e preço aparecem **antes** de qualquer `POST`; `COUNT(quote_items)` e `MAX(updated_at)` de `quotes` **inalterados** | snapshot de tabelas antes/depois (padrão `H01`) |
| `V13` prévia = gravação | para o mesmo par (`configuration_id`, `quantity`), `preview.total_price` e `preview.markup_percent` são idênticos ao item criado depois | duas chamadas à API |
| `V14` permissão | sessão com **apenas** `commercial.quotes` consegue pré-visualizar e recebe `403` em `POST /configurations/{id}/preview` | token real do perfil vendedor |

### §6.4 Critério global de aceite

Uma fase de correção só é aceitável quando: `V1…V14` verdes, `unexpectedWrites = 0`, `consoleErrors = 0`, suíte oficial (`infrastructure/tests/run-suites.sh suites`) com `steps_failed = 0`, `tsc --noEmit` exit 0 e `npm run test:commercial-quote` verde.

---

## §7. Decisões que precisam do Gerente

| ID | Decisão | Por que não pode ser presumida | Recomendação |
| --- | --- | --- | --- |
| `P-AUD-01` | Publicar nó de menu para `commercial.configurations`, `commercial.cost_rules` e `commercial.pricing`? | os três têm `route = NULL` **por decisão** das fases F3/pricing; mudar é migration de provisionamento e altera a matriz de perfis | **Sim**, como fase curta: sem menu, o CTA de `D-AUD-02` é o único caminho e o gestor não descobre as telas |
| `P-AUD-02` | Alterar/remover linha de rascunho é **registro** (categoria A) ou **compromisso** (B)? | `ARQ-02` §7.5 distingue registro × compromisso, mas não classifica linha de rascunho | **A** — rascunho não foi enviado; exige apenas auditoria |
| `P-AUD-03` | Descarte: marca (`status`/`discarded_at`) ou apaga? Quem descarta? | define migration, histórico e quem pode destruir registro comercial | **Marca** (`archived`, simétrico a `QuoteItemConfiguration`), por `commercial.quotes,create` |
| `P-AUD-04` | A prévia de item (`D-AUD-07`/`08`) pode ser exposta sob `commercial.quotes,view`? | concede ao vendedor enxergar **custo** e **markup** de qualquer configuração, o que hoje exige `configurations,view`/`pricing,view` — é decisão de sigilo comercial | **Sim**, com escopo: prévia só da configuração escolhida, sem listar custo de outros itens |
| `P-AUD-05` | Regras do documento: formato/serie do número e momento de atribuição; validade padrão; desconto (item/global, com alçada?); vocabulário de condição de pagamento | nenhum parâmetro pode ser presumido (fronteira `DA-03`) e todos mudam dado persistido | responder **antes** de `L4`; sugerir: número na **emissão**, validade padrão parametrizável, desconto por item com alçada |
| `P-AUD-06` | `quotes` evolui para `proposal_versions` ou `proposals` nasce separado? Envio é categoria B? PDF? | `GRAF-COM-01-B` §9.4 aprova o agregado, mas não diz se o rascunho atual é a origem dele | agregado **separado** (`proposals`) referenciando `quotes.id`, envio **categoria B** |
| `P-AUD-07` | Limite de idade do snapshot para avisar defasagem | é regra de negócio (quanto tempo um custo continua “verdadeiro”) | definir por política, não fixo em código |
| `P-AUD-08` | Arquivar a SPEC do orçamento em `docs/reports/` (como foi feito no `GRAF-COM-B0-SPEC.md`) | hoje o “aprovado” do orçamento é reconstruído por relatórios (`R-02`) | **Sim** — sem isso, a próxima auditoria repete este trabalho |

---

## §8. O que está **correto** no que foi implementado

Auditoria que só lista defeitos é parcial. O agregado atual tem qualidades que qualquer correção deve **preservar**:

| Garantia | Evidência |
| --- | --- |
| **Isolamento multiempresa** | `forCompany($companyId)` em `create`/`find`; `404` para orçamento de outra empresa (`QuoteHttpTest` T-OR-02, T-OR-04, T-OR-08) |
| **Atomicidade** | custo, preço, linha e totais na **mesma** transação; falha de precificação desfaz o item inteiro (`T-OR-07`) |
| **Total confiável** | `subtotal`/`total` = soma exata dos preços congelados (`T-OR-06`); a tela **nunca** calcula |
| **Snapshot imutável** | `quote_items` aponta para snapshots; mudar o material **não** altera o item (`QuoteItemPriceSnapshotTest`, `test_correcao_encadeia_e_nao_ramifica`) |
| **Contrato de corpo fechado** | chave inventada é recusada com `422` **sem** código de domínio (`T-OR-03`); valor congelado no corpo também (`T-OR-11`) |
| **Só rascunho recebe item** | `409` `quote.not_draft` — `QuoteCodes.php:67` mapeia o código para **409**; o teste T-OR-12 confirma status, código, `errors.status` e **zero** linha gravada |
| **Permissão por rota** | `module.permission` com `commercial.quotes,create` na abertura e `commercial.quotes,view` na leitura (`Routes/api.php:285-301`; `T-OR-10`) |
| **Cliente opcional e não autoritativo** | `company_id`/`customer_id` de outra empresa recusados (`T-OR-02`) |
| **Tela honesta** | declara o que **não** tem (sem número, validade, desconto, aprovação) em vez de simular (`lib/commercialQuote.ts:440-443`); sem acesso → card explicativo, não erro cru |
| **README do módulo** | docblock do serviço frontend documenta método a método o contrato e as decisões de fase |

**Conclusão da §8:** o problema **não é qualidade de execução** — é **cobertura de fluxo**. O que existe foi feito com rigor; o que falta está majoritariamente **declarado como fora de fase**. As exceções são os três defeitos (`D-AUD-01`…`03`), e só `D-AUD-02` trava.

---

## §9. Contenção e validação desta auditoria

### §9.1 O que foi executado

| Ação | Resultado |
| --- | --- |
| `mcp__codegraph.codegraph_explore` sobre `QuoteService`/`QuoteController`/`QuotePresenter`/`Quote`/`QuoteItem` | 23 símbolos / 3 arquivos com fonte relida do disco; blast radius e cobertura por teste |
| Leitura direta de backend e frontend do comercial | rotas, serviço, presenter, models, migration, página, lib, serviços |
| `grep` de verificação | `href`/`<Link` em `/orcamentos` = **0**; `archived` nos dois serviços de snapshot = **0**; rotas de orçamento = **3** |
| Leitura das telas de pré-requisito | `configuracoes-comerciais/{nova,[id],precificacao,precificacao/nova,precificacao/[id]/nova-versao}` com `page.tsx` |
| Execução do teste de frontend do módulo | `npm run test:commercial-quote` → **29 testes / 29 pass / 0 fail** (exit 0) |
| Banco de dados | **não** consultado nesta rodada; os números de DEV citados vêm das evidências `GRAF-COM-B2-ORC-FIX-02` já versionadas |

### §9.2 O que **não** foi executado (e por quê)

- **Suíte de backend**: nenhum arquivo PHP mudou nesta rodada — não havia o que regredir. A cobertura existente foi **lida**, não reexecutada.
- **Roteiro CDP**: a auditoria é estática; os critérios de aceite da §6 são o roteiro **da fase de correção**, não desta.
- **Nenhuma escrita** de negócio, migration, seeder, dependência ou configuração.

### §9.3 Arquivos alterados

| Arquivo | Natureza |
| --- | --- |
| `docs/reports/GRAF-COM-B2-ORC-AUD-01-relatorio.md` | **este relatório** (único artefato criado) |

Nenhum arquivo de produto, teste, migration, `frontend/` ou configuração foi tocado. **Sem** commit, push ou deploy.

---

## §10. Pendências desta auditoria

| ID | Pendência | Bloqueia |
| --- | --- | --- |
| `AUD-P01` | Responder `P-AUD-01`…`P-AUD-08` (§7) | `L2`, `L3`, `L4`, `L5` |
| `AUD-P02` | Autorizar a fase **L1** (correções sem decisão de produto) | devolver próximo passo e parar de precificar configuração arquivada |
| `AUD-P03` | Confirmar no ambiente de homologação se existe configuração `archived` em uso por algum item já gravado (`SELECT` somente leitura antes de aplicar `D-AUD-01`) | `L1` sem quebrar dado histórico |
| `AUD-P04` | Arquivar a SPEC do orçamento (`P-AUD-08`) | rastreabilidade das próximas fases |
| `AUD-P05` | Repetir a auditoria após `L1`/`L2` (o mapa de divergências muda de estado) | — |

---

## §11. Declarações finais

### §11.1 Veredito

| Dimensão | Estado |
| --- | --- |
| O que existe está **correto**? | **Sim** — 17 testes (12 de rota + 5 de serviço) e 29 de frontend verde cobrem isolamento, atomicidade, soma de totais, imutabilidade do snapshot, corpo fechado e permissão |
| O que existe **fecha** o fluxo aprovado? | **Não** — 2 de 6 passos completos; passos 1 e 6 ausentes; 2 e 5 parciais |
| Há **defeito** que trava a operação **hoje**? | **Sim** — `D-AUD-02` (pré-requisito sem caminho) |
| Há **defeito** que produz número inválido? | **Sim** — `D-AUD-01` (configuração arquivada precificada) |
| O que trava pode ser corrigido **sem decisão de produto**? | **Parcialmente** — `L1` (`D-AUD-01`…`03`, `11`, `12`) sim; `L2`…`L5` dependem de `P-AUD-01`…`08` |
| Esta rodada alterou o produto? | **Não** — 1 arquivo criado, exclusivamente documental |

### §11.2 Recomendação de sequência (para autorização)

1. **Autorizar `L1` agora** — 5 divergências, zero migration, devolve próximo passo ao operador e impede precificar configuração descartada.
2. **Responder `P-AUD-01`…`P-AUD-04`** — libera `L2` (posse do rascunho) e `L3` (prévia), que são o que transforma `/orcamentos` de “calculadora com registro” em ferramenta de venda.
3. **Responder `P-AUD-05`/`P-AUD-06`** — só então `L4` (documento) e `L5` (proposta/envio, com gate de categoria B).

### §11.3 Mensagem de commit sugerida (somente documentação)

```text
docs(commercial): audita o fluxo aprovado de orçamento contra a implementação (GRAF-COM-B2-ORC-AUD-01)
```

### §11.4 Nada foi feito além do relatório

- **Sem** alteração de código, migration, seeder, dependência, `frontend/`, configuração ou banco de dados.
- **Sem** commit, push, deploy ou build.
- **Sem** execução de suíte de backend (nada executável mudou); o teste de frontend do módulo foi executado para confirmar o contrato documentado — **29/29**.
- **Nenhuma** correção da §5 foi aplicada; as divergências seguem **abertas** até decisão e fase própria.

**Veredito final: AUDITORIA CONCLUÍDA — 3 defeitos (1 S1), 9 lacunas (7 S1), 5 rastros; correção não iniciada; decisão do Gerente pendente em `P-AUD-01`…`P-AUD-08`.**
