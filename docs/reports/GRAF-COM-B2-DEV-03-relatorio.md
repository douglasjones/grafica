# GRAF-COM-B2-DEV-03 — relatório de entrega

**SPEC:** GRAF-COM-B2-DEV-03 — `CB1-E15` (criação da política de precificação com a
**versão 1** no mesmo ato) e os CTAs de entrada na listagem `CB1-E13`, no ambiente de **DEV**.
**Produto:** GPROS Gráfica · **Ambiente:** DEV (`http://localhost:8090`)
**Usuário da homologação:** `admin@gpros-grafica.test`
**Data:** 19 de novembro de 2026
**Escopo:** frontend apenas — nenhum arquivo de `backend/`, migration, seeder, rota,
controller ou dependência. **Uma** escrita consumida: `POST /api/v1/commercial/pricing-policies`.

---

## §1. Veredito

**CONCLUÍDO E APROVADO no driver CDP** — **`22/22` verificações** aprovadas, exit `0`,
**`7` injeções** de resposta, **`12` capturas**, **`0` escritas reais de negócio**, `0` erros de
console inesperados, `0` `pageerror` e `0` quedas de sessão.

| Validação | Resultado |
|---|---|
| Driver CDP (`gpros-b2dev03-qa.mjs`) | **22/22** · exit `0` · `b2dev03-qa.json` / `b2dev03-qa-run.log` |
| `tsc --noEmit` | exit **`0`** (sem saída — `b2dev03-tsc.log` com 0 bytes) |
| `npx next build` | exit **`0`** · **54 rotas** · `○ /configuracoes-comerciais/precificacao/nova` (**8,52 kB** · 132 kB) |
| `npm run test:pricing-policy-create` | **40/40** (`node:test`, sem DOM) |
| `npm run test:pricing-policy` | **20/20** (regressão do módulo de `CB1-E13`) |

**Ressalva de ambiente, não de código:** o DEV **não tem política cadastrada**
(`GET /commercial/pricing-policies` → `{"data":[]}`, medido em `R1-01`). Por isso o `201`, o
`403` e o `422` do `POST` foram provados com **resposta injetada** via CDP
(`Fetch.fulfillRequest`), e **nenhuma** política foi criada no banco: as três escritas do
roteiro nasceram no navegador (`fulfilledByInjection: true` em todas), o que mantém o ambiente
intocado e permite medir a tela sem depender de dado de homologação.

**Ajuste de destino declarado (§5.1, `D-1`):** a confirmação de criação é consumida pela tela de
**detalhe** (`[id]/page.tsx`, `DEV-02`) em um bloco `#pricing-detail-flash`. Sem esse consumo, o
texto ficaria em `sessionStorage` e apareceria numa tela futura qualquer (`/usuarios` consome a
mesma chave). O ajuste é de **`+30` linhas** no arquivo da fase anterior, das quais **14 de
código** (import do consumo, estado, efeito único, bloco `flashBanner` e os dois pontos de
renderização) e 16 de comentário de justificativa — está registrado em `P04`.

---

## §2. O que foi entregue

### §2.1 Arquivos do produto

| Arquivo | Linhas | Papel |
|---|---:|---|
| `frontend/app/(main)/configuracoes-comerciais/precificacao/nova/page.tsx` | 1.042 | Tela `CB1-E15`: portão de acesso, formulário de política + versão 1, overrides por item, validação local, descarte com diálogo, envio único, falhas de rede/servidor |
| `frontend/lib/pricingPolicyCreate.ts` | 792 | Módulo puro: vocabulário, `parseMarkupInput` (vírgula/4 casas), `buildPricingPolicyPayload` (whitelist de 3 chaves), leitura de `201`, leitura de erro + âncoras, mapa de campos do servidor para linhas da tela |
| `frontend/services/pricingPolicyService.ts` | `create()` (20 linhas) | **Única** escrita do módulo: `POST /commercial/pricing-policies`; `201` sem `policy.id`/`version.version` devolve `null` (nunca sucesso otimista) |
| `frontend/app/(main)/configuracoes-comerciais/precificacao/page.tsx` | +2 CTAs (481) | `#pricing-list-new` no cabeçalho e `#pricing-list-empty-create` no estado vazio, ambos só com `permissions.create`; sem permissão, o hint do gestor (`PRICING_POLICY_EMPTY_OWNER_HINT`) |
| `frontend/app/(main)/configuracoes-comerciais/precificacao/[id]/page.tsx` | 830 (`+30` nesta fase, 14 de código) | Consome o aviso de retorno (`consumeFlashMessage`) e o exibe em `#pricing-detail-flash` (`role="status"`, `.alert alert-success`) |
| `frontend/tests/pricingPolicyCreate.test.mjs` | 853 | 40 testes do módulo puro (Node `node:test`, sem DOM) |
| `frontend/package.json` | +1 script | `test:pricing-policy-create` |
| `frontend/styles/ui-kit.css` | **0** | a tela reusa `form-card`, `form-group`, `alert`, `btn`, `SearchableSelect`, `AlertDialog` — **nenhuma** classe nova nesta fase |

A tela usa os padrões obrigatórios do produto: `SearchableSelect`
(`frontend/components/ui/SearchableSelect.tsx`) para o item do catálogo, `AlertDialog`
(`frontend/components/ui/AlertDialog.tsx`) para o descarte e `ContextualBreadcrumbBar` com a
trilha `Comercial / Precificação / Nova política`. A lista de overrides é um conjunto de linhas
de formulário (não uma grade de consulta) — o `DataGrid` continua sendo o padrão de **listagem**,
e a listagem de políticas (`DEV-01`) já o usa.

### §2.2 Comportamento entregue

**Entrada pela listagem (`CB1-E13`)**

- `#pricing-list-new` no cabeçalho da listagem — **só** quando `permissions.create` é
  verdadeiro; `create` falso não esconde a tela, some apenas o CTA (`E15` §8.2);
- no estado vazio, `#pricing-list-empty-create` (“Criar a primeira política”) é **acrescentado** ao
  CTA do cabeçalho — um empurrão para o primeiro cadastro dentro do card de vazio; quem não pode
  criar recebe o **motivo** (“Peça ao gestor comercial para criar a política.”) no lugar do botão;
- os dois CTAs navegam para `/configuracoes-comerciais/precificacao/nova` (`router.push`), sem
  query string — o destino é a própria tela de criação.

**Portões, nesta ordem (medidos)**

1. **Acesso** — `GET /commercial/pricing-policies/permissions`. `403` **é** o estado restrito
   (`#pricing-create-restricted`), não erro; `200` com `view: false` cai no mesmo card em vez de
   provocar um `403` previsível; falha de rede/`5xx` é **falha fechada**
   (`#pricing-create-gate-error` com “Tentar novamente” em `#pricing-create-gate-retry`).
2. **Capacidade** — `create` falso não é erro de preenchimento: o formulário **não existe** e o
   card diz qual permissão falta (`commercial.pricing_policies, create` no escopo “Precificação”).
   Um `403` **no `POST`** (revogação no meio da sessão) leva ao **mesmo** card.
3. **Catálogo** (`commercial.catalog,view`) — o seletor de item consome o catálogo; sem acesso, o
   bloco de overrides fica indisponível (`#pricing-create-catalog-unavailable`) e a política
   **ainda é criável** só com markup padrão: o catálogo é conveniência, não pré-requisito de
   escrita.

**Formulário (`#pricing-create-form`, `noValidate`)**

- `#pricing-create-policy` — **Nome da política** (`pricing_policy_name`, obrigatório, ≤ 120
  caracteres, dica de reconhecimento — *“Como você vai reconhecer esta política depois. Não é
  código único.”*) e o aviso **não bloqueante** de nome já usado
  (`pricingPolicyNameAlreadyUsed`, comparação sem acento/caixa/espaço colapsado, porque o `name`
  não tem unicidade no schema).
- `#pricing-create-version` — **Markup padrão (%)**: aceita vírgula decimal, recusa 5ª casa,
  recusa negativo, recusa mais de 5 dígitos inteiros, `0` é **vender pelo custo** (`0 significa
  vender pelo custo.`) e vazio é ausência (`null`), nunca zero.
- `#pricing-create-items` — **Markups por item** (*opcional*): linhas criadas com chave própria
  (`row-{n}`), `SearchableSelect` com busca por nome/código (catálogo de 5 itens no DEV), opções
  da linha escondendo itens já usados em outras linhas, item escolhido visível mesmo quando sai
  da busca, item inativo marcado (*Item inativo*), remoção por linha e bloco vazio com a nota de
  que todos os itens usam o markup padrão.
- `#pricing-create-no-markup` — aviso **antes** do envio quando nem padrão nem override existem
  (“…esta versão não precifica nenhum item: a precificação do item responde que falta markup.”).
- `#pricing-create-pricing-note` — **“Markup não é margem: incide sobre o custo, não sobre o
  preço.”** É a **única** ocorrência de “margem” na tela (`S11-02`), e não há `R$`, vigência,
  ativação nem publicação em lugar nenhum da criação.

**Envio, sucesso e falha**

- um único `POST` por clique (`savingRef` + botão `#pricing-create-submit` em “Criando…” com
  `disabled`/`aria-busy`), payload com **exatamente** `name`, `default_markup_percent` e
  `item_markups` — `company_id`, `pricing_policy_id`, `version`, `policy_hash` e `created_by` são
  do servidor e não são enviados (`S7-01`);
- sucesso (`201` com `data.policy.id` + `data.version.version`) grava a confirmação
  (`setFlashMessage`) e navega para `pricingPolicyDetailHref(id, version)` —
  `/configuracoes-comerciais/precificacao/999999?version=1` em `S7-02`, com o aviso **exibido** em
  `#pricing-detail-flash` e a chave **já consumida** (`gpros_flash_message` ausente);
- `422` de campo mostra a mensagem **do servidor** por campo (precedência sobre a cópia local),
  marca `aria-invalid`, foca o primeiro campo com erro e mantém o que foi digitado (`S10-01`);
  `422`/`500` sem campo usam a faixa `#pricing-create-failure` com o `code` do envelope; falha de
  rede recebe o texto de rede (`PRICING_POLICY_CREATE_NETWORK_NOTE`), nunca “erro desconhecido”;
- `#pricing-create-cancel` abre o diálogo **Descartar esta política?** (“As regras preenchidas
  serão perdidas.”) com **Continuar editando** (preserva nome e markup, `S6-01`) e **Descartar**
  (volta à listagem sem gravar, `S6-02`); sem conteúdo, o cancelamento é direto.

---

## §3. Roteiro CDP (`gpros-b2dev03-qa.mjs`, 1.290 linhas)

Chrome *headless* via `Runtime.evaluate`/`Page.captureScreenshot`, **login real**
(`admin@gpros-grafica.test`, `POST /auth/login` + sonda `GET /auth/me`), *viewport* `1600 × 1000`,
`localStorage.clear()` antes de cada tentativa. A expectativa é **externa ao código da tela**: o
roteiro não importa `lib/pricingPolicyCreate.ts` — texto, payload e destino esperados são escritos
no driver a partir do contrato (§6.3.1/§11.2).

| Grupo | Qtd. | O que mede |
|---|---:|---|
| `S0` | 1 | sessão: **uma** submissão de login, sonda `/auth/me` `200` |
| `S1` | 2 | listagem: CTAs presentes com `create` (`#pricing-list-new`, `#pricing-list-empty-create`, título do estado vazio) e leituras `200` (`permissions` + lista) |
| `S2` | 2 | tela de criação: título, três seções (Política · Versão 1 · Markups por item **opcional**), rótulos, nota de markup, nota de “sem nenhum markup”, catálogo com 5 opções e ausência do card restrito |
| `S3` | 1 | validação vazia: mensagem do nome, frase de revisão, `aria-invalid`, foco em `pricing_policy_name`, **`0` escritas** |
| `S4` | 2 | markup: negativo recusado com foco no campo; `35,12345` recusado por escala (5ª casa) — **`0` escritas** |
| `S5` | 2 | overrides: “Adicionar item” cria a linha com foco no seletor (5 opções, rótulo `nome + código + unidade`) e “Remover item” devolve o bloco vazio |
| `S6` | 2 | descarte: diálogo com título/corpo/2 botões; “Continuar editando” preserva nome e markup no mesmo `pathname`; “Descartar” volta à listagem sem formulário |
| `S7` | 2 | envio: **um** `POST` com as 3 chaves (`name`, `default_markup_percent: "35.5"`, `item_markups: []`) e o `201` levando a `?version=1` com a confirmação **em tela** (`#pricing-detail-flash`) e a chave de flash consumida |
| `S8` | 2 | sem `create`: listagem sem os dois CTAs **com** o hint do gestor; `/nova` em card restrito (título, texto, ajuda da permissão, sem formulário) |
| `S9` | 1 | `403` no `POST` (revogação no meio da sessão): card restrito, sem formulário, **um** `POST` |
| `S10` | 1 | `422` do servidor: faixa com a mensagem do envelope (`Os dados informados são inválidos.` + `validation.failed`), erro **do servidor** no campo (`Já existe uma política com este nome nesta empresa.`), `aria-invalid`, valor preservado e foco no nome |
| `S11` | 2 | vocabulário: nenhuma palavra proibida (`R$`, vigência, ativar, publicar, rascunho…) e “margem” **só** na nota de precificação (`noteCount = 1`) |
| `R1` | 2 | higiene: nenhuma escrita real de negócio (`escritasReaisDeNegocio = 0`) e nenhum erro de console inesperado / `pageerror` |

Injeções (`Fetch.enable` em `*commercial/pricing-policies*`, com `continueRequest` para toda
requisição que não casa): `POST` → `201` (`S7`), `GET …/permissions` → `200` com `create: false`
(`S8`, **4** vezes — `StrictMode` em `next dev`), `POST` → `403` (`S9`) e `POST` → `422` de
validação (`S10`). Fora delas, listagem, catálogo e sessão são **reais**.

---

## §4. Resultado medido (`b2dev03-qa.json` / `b2dev03-qa-run.log`)

`executedAt: 2026-11-19T20:26:30.901Z` · `baseUrl: http://localhost:8090` · `login.submissions: 1`
· `login.probe: 200` · `aborted: null` · `injeções: 7` · `capturas: 12` · **veredito:
APROVADO — 22/22**.

### §4.1 As 22 verificações (detalhe registrado pelo driver)

| ID | Detalhe medido |
|---|---|
| `S0-01` | sonda `/auth/me` `200`, **uma** submissão de login, em `/login` |
| `S1-01` | listagem com `Nova política` no cabeçalho, vazio `Nenhuma política de precificação ainda.` + `Criar a primeira política`, `0` linhas, `ownerHint: ""` (com permissão, o hint **não** aparece) |
| `S1-02` | `permissions` `200` · lista `200` |
| `S2-01` | `/nova` · `Nova política de precificação` · seções `Política` / `Versão 1` / `Markups por item opcional` · `Nome da política *` · `Markup padrão (%)` · `Criar política` · nota de “sem nenhum markup” · nota de markup · nota de bloco vazio · `Adicionar item` · `catalogLoading: false` · `restricted: false` |
| `S2-02` | catálogo `200` + as duas notas de contrato presentes no DOM |
| `S3-01` | `Informe o nome da política de precificação.` · `Revise os campos indicados e tente novamente.` · `aria-invalid` · foco `pricing_policy_name` · sem faixa de falha · **`0` escritas** |
| `S4-01` | `O markup não pode ser negativo.` · foco `pricing_policy_default_markup` · **`0` escritas** |
| `S4-02` | `35,12345` → `Use no máximo 4 casas decimais.` · **`0` escritas** |
| `S5-01` | linha `row-1` criada com foco em `#pricing_policy_item_row-1_catalog_item` · `5` opções · primeiro rótulo `Adesivacao veicular completa (04.B)HML04B-ADE · Unidade` · valor selecionado idêntico |
| `S5-02` | `#pricing_policy_item_row-1_remove` remove a linha e devolve o bloco vazio |
| `S6-01` | diálogo `Descartar esta política?` · `As regras preenchidas serão perdidas.` · botões `[Continuar editando, Descartar]` · após “Continuar editando”: nome `QA E15 — política de validação` e markup `35,5` preservados no mesmo `pathname` |
| `S6-02` | após “Descartar”: `/configuracoes-comerciais/precificacao` sem formulário |
| `S7-01` | `1` `POST` interceptado · chaves `[default_markup_percent, item_markups, name]` · payload `{name: "QA E15 — política de smoke", default_markup_percent: "35.5", item_markups: []}` |
| `S7-02` | esperado = observado = `/configuracoes-comerciais/precificacao/999999?version=1` · aviso em tela `Política de precificação criada com sucesso.` · `chaveConsumida: true` |
| `S8-01` | listagem **sem** `#pricing-list-new` e **sem** `#pricing-list-empty-create` · hint `Peça ao gestor comercial para criar a política.` · “Atualizar” presente |
| `S8-02` | `/nova`: card `Acesso restrito` · `Seu perfil não pode criar política de precificação.` · ajuda com `commercial.pricing_policies, create` · `form: false` · retorno disponível |
| `S9-01` | `403` no `POST`: `restricted: true` · `Acesso restrito` · `form: false` · `1` `POST` (nenhuma repetição automática) |
| `S10-01` | faixa `Os dados informados são inválidos. Código: validation.failed` · campo com a mensagem **do servidor** `Já existe uma política com este nome nesta empresa.` · `aria-invalid` · valor `QA E15 — 422 do servidor` preservado · foco no nome · card restrito **não** apareceu |
| `S11-01` | nenhuma palavra proibida · nota de markup presente · títulos `[Política, Versão 1, Markups por item opcional]` |
| `S11-02` | `forbidden: []` · `noteText` = nota única · `noteCount: 1` |
| `R1-01` | lista `200` · `0` políticas no DEV · escritas registradas: `POST /auth/login` (`200`, real) + `POST /commercial/pricing-policies` (`201`/`403`/`422`, **todas** `fulfilledByInjection: true`) → **`escritasReaisDeNegocio: 0`** |
| `R1-02` | `consoleErrors: []` · `pageErrors: []` · `4` erros de rede **esperados** (2 × `404`, `403`, `422` — §4.2) |

### §4.2 Leitura dos números que não são “zero”

- **`2` erros de `404` em `S7`:** o destino injetado é a política `999999`, que **não existe** no
  banco; a tela de detalhe lê duas vezes em `next dev` (`StrictMode`) e o Chrome loga o `404` de
  cada leitura. Não é falha da criação: o `201` foi cumprido pelo driver e o aviso apareceu na
  tela de destino.
- **`4` erros de rede `4xx` no total** (`404` ×2, `403`, `422`): são exatamente os cenários
  negativos de `S7`/`S9`/`S10`, filtrados para `expectedHttpErrors` por status + passo. O `Fetch`
  do Chrome não suprime o log de rede quando a resposta é cumprida; nenhum deles é erro de
  aplicação (`R1-02` = `[]`).
- **`4` injeções de `/permissions` em `S8`:** `StrictMode` do `next dev` executa o efeito duas
  vezes por montagem e o passo remonta a tela ao voltar da listagem. Não há duplicidade de código
  — `S7-01` mede **um** `POST` por clique e `S9-01` mede **um** `POST` no `403`.
- **`7` injeções** para 22 verificações e 12 capturas: só as respostas que **precisam** de dado
  controlado foram cumpridas pelo driver; listagem, catálogo e sessão vieram do servidor.

---

## §5. Defeitos encontrados e corrigidos **durante** a fase

### §5.1 Na tela

| # | Sintoma | Correção | Prova |
|---|---|---|---|
| `D-1` | a criação gravava a confirmação em `sessionStorage` (`setFlashMessage`) e navegava para o detalhe, mas **nenhuma** tela consumia a chave: o usuário não via a confirmação e o texto sobrava para aparecer numa tela futura (`/usuarios` consome a mesma chave ao montar) | o detalhe (`[id]/page.tsx`) passou a consumir o aviso no primeiro efeito (`consumeFlashMessage`, tolerante ao `StrictMode`) e a exibi-lo em `#pricing-detail-flash` (`role="status"`, `.alert alert-success`) — no estado pronto **e** no estado de erro, porque o aviso pertence à ação, não à leitura | `S7-02` (texto exato em tela + `chaveConsumida: true`) |

### §5.2 No roteiro

| # | Sintoma | Correção |
|---|---|---|
| `D-2` | a atribuição de escrita não funcionava: `Fetch.requestPaused` chega **antes** de `Network.requestWillBeSent` e o `requestId` **não** é o mesmo entre os domínios `Fetch` e `Network`, então marcar por id não identificava a injeção | marcas por `requestId` em um `Set` (`fulfilledIds`) e as “escritas reais” passaram a ser derivadas casando `injections[]` por passo + método + URL + status |
| `D-3` | o log de console do Chrome registra `Failed to load resource … 403/404/422` para **toda** resposta cumprida, e `R1-02` acusava erro de aplicação onde havia cenário esperado | `expectedHttpErrors` (passo + status) separado de `consoleErrors`; só o inesperado reprova |
| `D-4` | `S2-01` esperava o título `Markups por item` e a tela renderiza `Markups por item` + `<span> opcional</span>` dentro do `<h3>` | expectativa passou a `Markups por item opcional`, lida do texto do título — a tela não foi alterada |
| `D-5` | `S7-02` lia o DOM imediatamente após o redirecionamento: o efeito já havia **consumido** a chave, mas o commit do React com o banner ainda não tinha acontecido (`avisoNaTela: null` com `chaveConsumida: true`) | `waitUntil` no seletor `#pricing-detail-flash` antes da leitura; a verificação passou a exigir **texto em tela**, em vez de “banner ou chave” |

Nenhum desses ajustes mudou contrato, rota ou payload: `D-1` é apresentação de destino e
`D-2`…`D-5` são medição.

---

## §6. Validações de frontend

| Comando | Resultado | Log |
|---|---|---|
| `npx tsc --noEmit` | exit **`0`**, sem saída (log com 0 bytes) | `b2dev03-tsc.log` |
| `npx next build` | exit **`0`** · `✓ Compiled successfully` · `Generating static pages (43/43)` · **54 rotas** · `○ /configuracoes-comerciais/precificacao` 2,34 kB · `ƒ /configuracoes-comerciais/precificacao/[id]` 3,88 kB · **`○ /configuracoes-comerciais/precificacao/nova` 8,52 kB** | `b2dev03-build.log` |
| `npm run test:pricing-policy-create` | **40/40** `pass`, `fail 0` | `b2dev03-node-tests.log` |
| `node --test tests/pricingPolicy.test.mjs` | **20/20** `pass`, `fail 0` (regressão de `CB1-E13`) | `b2dev03-node-tests.log` |
| `node --check gpros-b2dev03-qa.mjs` | OK (sintaxe do driver) | — |

Cobertura dos 40 testes do módulo puro (sem DOM): rotas de entrada e destino do sucesso;
vocabulário da criação (ato, descarte, consequências) e **ausência** do vocabulário proibido de
§2.2; formulário vazio sem payload; payload mínimo; `null` para markup ausente e `0` como zero
explícito; nome com mais de 120 caracteres; linha vazia ignorada × linha incompleta como erro;
markup com vírgula, negativo, escala, inteiro longo e lixo (uma frase por caso); item repetido;
erros de campos diferentes ao mesmo tempo; `rowIndexes` do payload para a linha da tela; ordem das
linhas; `201` só com política **e** versão; `201` incompleto recusado; id numérico vindo como
texto; falha de rede sem status; mensagem da tela no lugar de “erro desconhecido”; âncoras de
campo/bloco/itens (inclusive índice fora do mapa); `item_markups.{n}` mapeado para a linha;
`403` do `POST` como portão; `422` reconhecido pelo `code`; `422` de campo inteiro; opção do
catálogo legível (nome/código/unidade, sem rótulo vazio, inativo marcado, id inválido descartado);
linha nova com chave própria; opções escondendo itens já usados; item escolhido visível fora da
busca; “há conteúdo a perder”; “sem nenhum markup”; e nome repetido comparando sem acento.

---

## §7. Estado do ambiente de DEV

| Item | Medição |
|---|---|
| URL | `http://localhost:8090` (nginx do compose `gpros_grafica_dev_*`, 7 contêineres no ar) |
| Usuário | `admin@gpros-grafica.test` — login real, sessão provada por `GET /auth/me` (`200`) |
| `GET /api/v1/commercial/pricing-policies/permissions` | **`200`** com `create: true` (`S1`, `S2`) |
| `GET /api/v1/commercial/pricing-policies` | **`200`** com `{"data":[]}` — **nenhuma política cadastrada** (`R1-01`) |
| `GET /api/v1/commercial/catalog-items` (consumido pela tela) | **`200`** — `5` itens no seletor (`S5-01`) |
| `GET /api/v1/commercial/pricing-policies/999999` (real, não injetado) | **`404`** — o contrato do detalhe é `pricing.policy_not_found` (`PricingCodes`); confirma que o destino de `S7` não existe |
| `POST /api/v1/commercial/pricing-policies` (real) | **não executado** — as três respostas foram cumpridas no navegador |
| Efeito na homologação | o caminho de sucesso foi provado **até o destino**, com o detalhe exibindo o aviso; o `404` do detalhe é real e explica os dois erros de console de `S7` |

---

## §8. Evidências

Pasta `docs/reports/evidence/GRAF-COM-B2-DEV-03/`:

| Arquivo | Conteúdo |
|---|---|
| `gpros-b2dev03-qa.mjs` | Driver CDP (1.290 linhas, 22 verificações, 7 injeções, 12 capturas) |
| `b2dev03-qa.json` | Resultado completo: `checks` (22), `summary`, `injections` (7), `writes`, `consoleErrors`, `expectedHttpErrors`, `screenshots`, `aborted: null` |
| `b2dev03-qa-run.log` | Resumo textual da execução final (`22/22`, ID por ID, capturas, injeções, `escritas reais de negócio: 0`) |
| `b2dev03-build.log` | `next build` — 54 rotas, exit `0` |
| `b2dev03-tsc.log` | `tsc --noEmit` — exit `0` (sem saída) |
| `b2dev03-node-tests.log` | `40/40` (criação) e `20/20` (regressão da listagem) |
| `01-lista-cta.png` | listagem com `Nova política` no cabeçalho e `Criar a primeira política` no estado vazio |
| `02-form-vazio.png` | formulário de criação vazio: Política · Versão 1 · Markups por item (*opcional*) |
| `03-validacao-vazia.png` | nome obrigatório: mensagem no campo, frase de revisão e foco |
| `04-markup-invalido.png` | markup recusado localmente (foco no campo, nenhuma requisição) |
| `05-seletor-item.png` | seletor de item aberto com as 5 opções do catálogo real |
| `06-linha-removida.png` | bloco de overrides vazio depois de “Remover item” |
| `07-dialogo-descarte.png` | diálogo `Descartar esta política?` com as duas ações |
| `08-detalhe-apos-201.png` | destino do `201`: `?version=1`, aviso `Política de precificação criada com sucesso.` e o `404` real da política fictícia |
| `09-acesso-restrito.png` | `/nova` sem `create`: card `Acesso restrito` com a ajuda da permissão |
| `10-403-no-post.png` | `403` no `POST` — **imagem byte-idêntica** a `09` (`md5 c5738ff4…`), o que prova que a revogação no meio da sessão cai no **mesmo** card, sem estado novo |
| `11-422-servidor.png` | `422` do servidor: faixa `validation.failed`, erro por campo **do servidor** e valor preservado |
| `12-vocabulario.png` | tela com a nota única de precificação (“Markup não é margem…”) |

Os `.log` são gravados na pasta mas **não** ficam versionados (`.gitignore` → `*.log`, convenção
das fases anteriores); o veredito completo também está no `.json`, que **é** versionável.

---

## §9. Pendências

| ID | Pendência | Impacto |
|---|---|---|
| `P01` | **O DEV não tem política cadastrada** (`{"data":[]}`). O caminho de escrita foi provado com `201` injetado; falta uma rodada com **`POST` real** e leitura do registro criado (é a diferença entre “tela correta” e “registro gravado e relido”). Depende de autorização para escrever no DEV | Alto para a homologação |
| `P02` | **Divergência entre fases:** a `DEV-01` mediu `403` nesta mesma rota para o mesmo usuário; `DEV-02` e `DEV-03` medem `200` com `create: true`. Reconciliar (escopo concedido entre as fases × mudança de portão) antes do aceite | Médio — afeta a leitura do ambiente, não o código |
| `P03` | Cobertura da **página** é o roteiro CDP; os 40 testes cobrem o módulo puro. O projeto não tem runner de componente (herda `F3-R02` do R13) | Médio — mesma limitação das fases anteriores |
| `P04` | Esta fase alterou **um arquivo da `DEV-02`** (`[id]/page.tsx`, `+30` linhas, 14 de código) para consumir o aviso de criação: é correção de defeito (`D-1`), não ampliação de escopo, mas precisa de registro no aceite da fase anterior | Baixo — sem mudança de contrato, rota ou payload |
| `P05` | O `S7` envia `item_markups: []` (política sem override). O payload **com** linhas é coberto pelos testes do módulo (`buildPricingPolicyPayload`) e pela interação do `S5`, mas não por um `201` com item | Baixo — lacuna de medição, não de código |
| `P06` | Em `next dev` o `StrictMode` duplica leituras (2 `GET` do detalhe em `S7`, 4 `GET /permissions` em `S8`). Não há duplicidade de código — `S7-01` e `S9-01` medem **um** `POST` por clique | — registro de método |
| `P07` | Árvore de trabalho com centenas de entradas não commitadas (herdadas de fases anteriores + esta entrega); `frontend/app/(main)/configuracoes-comerciais/` inteiro está `??` | Médio — separar o commit desta fase |

---

## §10. Declarações

- **Nenhum** arquivo de `backend/` foi alterado nesta entrega:
  `find backend -newermt '2026-11-19 00:00' -type f` → **0** (nem PHP, nem JSON, nem migration),
  e `find backend/database -newermt '2026-11-19 00:00' -type f` → **0**. O `git status` de
  `backend/` mostra **`54`** entradas não commitadas, **todas herdadas** de fases anteriores
  (*mtime* antes desta data) — nenhuma tocada aqui.
- **Nenhuma** migration, seeder, rota, controller, model, request, `composer.json` ou configuração
  de infraestrutura foi tocada. `frontend/package.json` recebeu apenas o script
  `test:pricing-policy-create`.
- **Nenhuma** classe CSS nova: a tela reusa o `ui-kit.css` existente (seções `[12] Alerts`,
  formulários e `[21]` do detalhe). A seção `[21]` não foi alterada nesta fase.
- A tela faz **uma** escrita (`POST /commercial/pricing-policies`) e **nenhuma** outra:
  `escritasReaisDeNegocio = 0` em `R1-01` (as três respostas de `POST` foram cumpridas no
  navegador). Dados de DEV **não** foram criados, alterados ou removidos; `0` políticas antes e
  depois.
- **Sem** commit, push, deploy ou auditoria.
- **Arquivos tocados por esta entrega** (todos em `frontend/`):
  `app/(main)/configuracoes-comerciais/precificacao/nova/page.tsx` (novo),
  `app/(main)/configuracoes-comerciais/precificacao/page.tsx` (2 CTAs),
  `app/(main)/configuracoes-comerciais/precificacao/[id]/page.tsx` (`D-1`),
  `lib/pricingPolicyCreate.ts` (novo), `services/pricingPolicyService.ts` (`create`),
  `tests/pricingPolicyCreate.test.mjs` (novo) e `package.json` (1 script). As demais entradas
  `M`/`??` de `frontend/` são **herdadas** de fases anteriores.
- `CB1-E16` (criar/editar versão), a edição de política, a precificação de item e o motor de custo
  **não** foram iniciados. A tela **não** oferece rascunho, ativação, publicação, vigência nem
  prévia monetária — a ausência é **medida** (`S11-01`/`S11-02`), não apenas declarada.
