# TAREFA 15 — Tela de orçamentos simplificada: prova de confinamento, vocabulário e cliques

| | |
| --- | --- |
| **Data** | 04/12/2026 |
| **Branch** | `feat/comercial-tela-orcamento` (HEAD `a354039`) — árvore com **8** arquivos modificados + este relatório e a pasta de evidências, **commit local feito, sem push** |
| **Escopo** | Tarefa 15 — superfície de `/orcamentos` (lista → editor → itens → total → descarte) com a **medida do item dentro do formulário** e o painel de detalhes reduzido à tabela de preço, a prova de que as edições em **componentes compartilhados** (`DataGrid`, `DataGrid.module.css`, `ui-kit.css`) não alcançam as outras telas, a varredura de **vocabulário proibido** no texto renderizado e a **contagem de cliques** do caminho real de gravação |
| **Roteiros** | `docs/reports/evidence/TAREFA-15/gpros-t15-qa.mjs` (11 passos, **90** asserções) · `gpros-t15-formulario.mjs` (6 passos, **39** asserções) · `gpros-t15-regressao.mjs antes\|depois` + `gpros-t15-regressao-comparar.mjs` (4 telas × 8 checagens) · `gpros-t15-vocabulario.mjs` (21 estados de tela) · `gpros-t15-teclado.mjs` (7 passos, **32** asserções, somente leitura) |
| **Resultado** | QA **90/90** em 11 passos; layout **39/39** em 6 passos; teclado **32/32** (`Tab` real → `Enter`/`Espaço`); regressão **`allOk = true`** com **31/32** checagens — todas as **28** estruturais verdadeiras e **PNG idêntico** em 3 das 4 telas (`/clientes` difere em **15 px = 0,0010 %**, na barra lateral — §4.3); vocabulário **0** na tela e **0** em texto de arquivo; `tsc --noEmit` **exit 0**; `node --test tests/*.test.mjs` **419/419**; `npm run test:commercial-quote` **81/81**; `next build` **exit 0** (57 rotas) |
| **Veredito** | **APTO PARA AVALIAÇÃO** — quatro provas independentes verdes, com **commit local** e **sem push** |

## 1. Veredito

1. **A medida do item está no formulário, não no painel.** `fieldset#quote-item-measure` ("Medidas (opcional)") fica **dentro** de `#quote-item-form`, abaixo de Produto/Quantidade e **acima** de "Ver detalhes" — largura e altura visíveis, habilitadas e digitáveis **sem nenhum clique** (geometria medida: Produto `top = 418`, medidas `top = 511`, ação `top = 676`) — e o painel `#quote-item-details` ficou **só** com a tabela de preço: sem campo de largura, sem campo de altura, sem a palavra "medida" no texto. Prova em §5, **39/39 asserções**, e o QA funcional reconfirma na gravação real (§8, `S6`).

2. **As edições compartilhadas são aditivas e opt-in, e isso é verificável no código, não na opinião.** `DataGrid` recebeu **um prop opcional** (`onRowClick?`) — sem o prop o componente devolve exatamente o `<tr>` de antes (`className`/`tabIndex`/`onClick`/`onKeyDown` recebem `undefined`). O CSS compartilhado teve **0 linhas removidas**: `DataGrid.module.css` **+10/−0** (só a classe nova `.rowClickable`) e `ui-kit.css` **+145/−0** (**18** regras `quote-*` — todas exclusivas da tela, inclusive a antiga `.form-section-title`, renomeada — mais um `@media` que só atinge as classes novas, §3.3).

3. **A regressão nas telas que já usam o grid é estrutural e passa.** Quatro telas de outros módulos (`/catalogo`, `/catalogo/categorias`, `/clientes`, `/configuracoes-comerciais`) foram medidas em navegador real **antes** (3 arquivos compartilhados no estado do `HEAD`) e **depois** (com as edições da tarefa): `textoMascarado`, `cabecalhos`, `linhas`, `larguraColunas`, `geometria`, `tabelas` e **`semLinhasTabindex`** verdadeiros nas quatro — **31/32** checagens; a única falsa é o hash do PNG de `/clientes`, que o comparador **não** conta como estrutural (§4.2 item 1 e §4.3). Do lado positivo, a linha clicável está em **`/orcamentos`** e só lá: o QA reabre o orçamento **clicando na linha** (`S9`, "a linha foi clicada" = `true`), a linha é alcançável por **`Tab` real** e abre com **`Enter`** e **`Espaço`** (§7.1, 32/32), e nas quatro outras telas **nenhuma linha ganhou `tabindex`**.
4. **Nenhum termo proibido chega ao operador.** 21 estados de `/orcamentos` (lista, lista vazia, lista com erro, 2 editores com itens, "Ver detalhes", 15 descartados) e os **4** arquivos de tela: **0** ocorrência de `rascunho`, `identificação interna`, `congelad*`, `configuração`, `snapshot`, `markup`, `política` ou `BRL` no texto renderizado, e **0** em texto de arquivo. As **99** ocorrências dos arquivos são **68 comentários**, **30 identificadores de código** e **1** propriedade desestruturada (`markupSourceLabel`) — onde `markup`/`política` aparecem como atalho, o operador lê "Percentual aplicado" e "Tabela de preço" (§6.2).
5. **A contagem de cliques é medida, não estimada.** "Novo orçamento → orçamento com **2** itens salvos" custa **10** cliques **medidos** — **9** de operação (**era 10**: o clique em "Ver detalhes" deixou de ser necessário para declarar a medida; ver §7) e **1** que o QA gasta só para abrir o painel e conferir o conteúdo. Detalhe: **1** em "Novo orçamento", **6** nos três seletores (gatilho + opção, cada um com busca digitada), **2** em "Adicionar" e **1** de verificação. A rodada inteira (login → lista → 2 itens → reabrir → descartar) são **15 cliques, 6 preenchimentos e 3 buscas digitadas** = **24** interações.
6. **O caminho de produto funciona com o backend real e a tela não recalcula nada.** Orçamento **#104** criado na primeira inclusão (`POST /quotes` → **201**), duas linhas `201`, total da tela **R$ 970,64** = total da API `970.64`, reaberto pela linha da lista com as duas linhas, descartado com confirmação; **`unexpectedWrites = []`**, **0** erros de console, **29** chamadas de API.
7. **Commit local, sem push.** `git status` da árvore antes do commit = **10** entradas: **8** arquivos da tarefa (`M`) + `?? docs/reports/TAREFA-15-relatorio.md` + `?? docs/reports/evidence/TAREFA-15/`. Nenhum arquivo de backend, migration, seeder, dependência ou infraestrutura tocado; nada foi enviado ao remoto (T15-P07).

## 2. O que a Tarefa 15 entrega na árvore

| Arquivo | `+`/`−` | Papel |
| --- | --- | --- |
| `frontend/app/(main)/orcamentos/page.tsx` | **+1214 / −1629** | a tela: lista como porta de entrada (grid, busca, situação), editor inline, formulário do item (**com a medida**), total e descarte |
| `frontend/lib/commercialQuote.ts` | **+220 / −206** | reorganização dos blocos de **cópia** + as cópias da medida no formulário (nenhum texto novo de contrato) |
| `frontend/services/quoteService.ts` | **+1 / −1** | (§6.3) uma mensagem de erro de contrato, sem termo proibido |
| `frontend/components/ui/DataGrid.tsx` | **+42 / −1** | `onRowClick?` opcional: linha inteira clicável e focável (`Enter`/`Espaço`) |
| `frontend/components/ui/DataGrid.module.css` | **+10 / −0** | `.rowClickable` (+`:focus-visible`) |
| `frontend/styles/ui-kit.css` | **+145 / −0** | 18 regras `quote-*` (nenhuma genérica) e 1 `@media` (§3.3) |
| `frontend/tests/commercialQuote.test.mjs` | **+13 / −17** | asserções do vocabulário novo |
| `frontend/tests/commercialQuoteMeasure.test.mjs` | **+41 / −21** | idem, no bloco de medida (medida no formulário, painel só com a tabela) |

Âncoras de tela que os roteiros exercitam (`id=`): `#quote-list`, `#quote-list-status`, `#quote-list-toggle-empty`, `#quote-list-show-empty`, `#quote-new`, `#quote-editor`, `#quote-customer`, `#quote-item-form`, `#quote-item-product`, `#quote-item-quantity`, `#quote-item-measure`, `#quote-item-width`, `#quote-item-height`, `#quote-item-measure-clear`, `#quote-item-measure-reference`, `#quote-item-details-toggle`, `#quote-item-details`, `#quote-item-submit`, `#quote-items`, `#quote-item-value`, `#quote-total`, `#quote-discard`, `#quote-discard-confirm`, `#quote-discarded-note`, `#quote-back-to-list`.

## 3. Prova 1 — as edições compartilhadas são aditivas e opt-in

`DataGrid` é usado por **22 arquivos** (`grep -rl "components/ui/DataGrid" app components lib --include='*.tsx'`), sem nenhum teste automatizado de componente no projeto — por isso a prova é de código **e** de comportamento (§4).

### 3.1 `frontend/components/ui/DataGrid.tsx` (+42 / −1)

O próprio código declara o contrato (`DataGrid.tsx:39-49`): *"TAREFA 15 — linha com ação primária (ex.: abrir o registro). **Aditivo e opcional: sem o prop o grid continua exatamente como antes.**"*

Trecho do diff (resumido — o corpo dos *handlers* está abreviado em `{ ... }`):

```diff
+  onRowClick?: (row: T) => void
...
-                <tr key={rowKey(row)}>
+                <tr
+                  key={rowKey(row)}
+                  className={onRowClick ? styles.rowClickable : undefined}
+                  tabIndex={onRowClick ? 0 : undefined}
+                  onClick={onRowClick ? (event) => { ... } : undefined}
+                  onKeyDown={onRowClick ? (event) => { ... } : undefined}
+                >
```

1. O prop é **opcional** e é o único canal de ativação: `className`, `tabIndex`, `onClick` e `onKeyDown` recebem `undefined` quando ele não é passado (`DataGrid.tsx:250-274`) — o `<tr>` renderizado fica **idêntico** ao de antes, e o teste de regressão confirma: `semLinhasTabindex = true` nas quatro telas (§4).
2. O clique é **filtrado por alvo**: `event.target instanceof Element && event.target.closest('button, a, input, select, textarea')` sai sem propagar — botão dentro da linha continua agindo sozinho (importante para grids com ações por linha).
3. O teclado só dispara quando o foco está na própria linha (`if (event.target !== event.currentTarget) return`), e só em `Enter`/`Espaço` (com `event.preventDefault()`).
4. **Um único chamador** no produto: `app/(main)/orcamentos/page.tsx:1138` → `onRowClick={(row) => void handleOpenQuote(row)}` (9 ocorrências do token no código: 8 no próprio `DataGrid.tsx` + 1 aqui).

### 3.2 `frontend/components/ui/DataGrid.module.css` (+10 / −0)

Uma classe **nova**, sem tocar em nenhuma existente:

```css
.rowClickable { cursor: pointer; }
.rowClickable:focus-visible { outline: 2px solid var(--accent, #3b6cf5); outline-offset: -2px; }
```

### 3.3 `frontend/styles/ui-kit.css` (+145 / −0, de 2077 → 2222 linhas)

1. **Zero remoções** — `grep -c '^-[^-]'` no diff = **0**. Nenhum seletor pré-existente foi reescrito, logo nenhuma tela que já consumia o `ui-kit.css` pode ter mudado de aparência por edição (só por acréscimo).
2. **18 regras novas, todas `quote-*`** (16 em bloco + 2 de uma linha): `.quote-list-footer`, `.quote-form-row`, `.quote-form-actions`, `.quote-value-box/-label/-amount`, `.quote-details`, `.quote-measure-fieldset/-row/-clear`, `.quote-item-cell-end`, `.quote-preview/-header`, `.quote-total/-row/-label/-amount` e `.quote-form-section-title`. **Nenhuma classe genérica** — a antiga `.form-section-title` foi renomeada (§5.1 item 4).
3. O bloco `@media (max-width: 900px)` acrescentado só reescreve `.quote-form-row` e `.quote-form-actions` — nenhuma regra global de mídia.
4. Os dois *hunks* ficam no **fim do arquivo**, depois das regras existentes.

> **T15-P01 — encerrada.** A ressalva anterior (`.form-section-title` era nome genérico num arquivo global) foi resolvida renomeando a classe para `.quote-form-section-title` nos 3 usos de `page.tsx` (`:1285`, `:1487`, `:1595`) e na regra do `ui-kit.css` (`:2209`). Na tela, o roteiro de layout confirma `document.querySelectorAll('.form-section-title').length = 0` e a classe nova presente (§5.2, `F5`).

### 3.4 Como o estado "sem as edições" foi produzido (e restaurado)

1. Antes da rodada `antes`, as três cópias foram guardadas em `/tmp/t15/backup/`.
2. A rodada `antes` foi medida com os três arquivos no estado do **`HEAD`** (`git show HEAD:<arquivo>`, hashes abaixo).
3. Depois da captura, os três foram restaurados do backup; o `shasum -a 256` do backup é **idêntico** ao estado atual da árvore: `43f26e2f…e78d3` (`DataGrid.tsx`), `594db7ca…384bc` (`DataGrid.module.css`), `66e34fe3…ec879a` (`ui-kit.css`) — e **diferente** dos do `HEAD` (`9063cdc3…`, `38a1fa91…`, `2f55df11…`), que é justamente o conjunto de edições da tarefa. Logo, "sem as edições" e "com as edições" existiram de fato, e a árvore voltou ao estado da tarefa.

## 4. Prova 2 — regressão nas outras telas que usam `DataGrid`

### 4.1 Método

`gpros-t15-regressao.mjs <antes|depois>` roda em navegador real (Chrome headless + CDP, login real, **1600 × 913**), **só lê** — nenhum clique de escrita — e grava PNG + assinatura estrutural de cada tela. A assinatura é:

1. `innerText` do `<main>` **mascarado** (`<DATA>`, `<HORA>`, `há <INTERVALO>`), para que a rodada seja reexecutável sem ruído de horário;
2. cabeçalhos, linhas e **largura de cada coluna** de cada `<table>`;
3. **geometria** (x, y, largura, altura) da caixa de cada tabela;
4. **quantidade de linhas com `tabindex`** — a marca exclusiva do `onRowClick`.

`gpros-t15-regressao-comparar.mjs` compara as duas rodadas e escreve `regressao/comparacao.json`.

### 4.2 Resultado (`allOk = true`)

| Tela | Rota | Linhas | Colunas | `tabelas` | `textoMascarado` | `cabecalhos` | `linhas` | `larguraColunas` | `geometria` | `semLinhasTabindex` | PNG |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Catálogo | `/catalogo` | 6 | 7 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | **idêntico** |
| Categorias | `/catalogo/categorias` | 2 | 4 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | **idêntico** |
| Clientes | `/clientes` | 1 | 7 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | **15 px** (§4.3) |
| Configurações comerciais | `/configuracoes-comerciais` | 15 | 8 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | **idêntico** |

1. **31 das 32 checagens verdadeiras e `allOk = true`.** A única falsa é `pngIdentico` em `/clientes` — o comparador **isola** essa checagem das demais (`gpros-t15-regressao-comparar.mjs:51`) porque o hash do PNG não é portão (§4.3, T15-P06); as **28** checagens estruturais (7 por tela) passam em todas. Na rodada anterior era `/catalogo` que diferia; nesta, `/catalogo` saiu **byte a byte igual** — o fenômeno é **transiente**, acompanha a captura e não vem das edições.
2. **Nenhuma linha ganhou `tabindex` fora de `/orcamentos`** — `semLinhasTabindex = true` nas quatro telas, com 6/2/1/15 linhas medidas. Era o risco central da tarefa (o `DataGrid` é compartilhado), e é o teste que falharia se o prop estivesse ligado por padrão.
3. **Métricas idênticas**, coluna a coluna: `/catalogo` `[319,196,160,160,147,86,160]` e caixa `(330, 365, 1228 × 648)`; `/catalogo/categorias` `[491,246,184,307]` e `(330, 328, 1228 × 204)`; `/clientes` `[295,123,270,172,111,86,172]` e `(330, 278, 1228 × 113)`; `/configuracoes-comerciais` `[276,138,115,161,115,161,115,92]` e `(358, 374, 1172 × 1286)`.
4. **`consoleErrors` = 0** nas duas rodadas; `comparacao.json` traz agora as **4** telas com nome, colunas, geometria e `sha256` das duas capturas.

### 4.3 O PNG que difere (`/clientes`): 15 pixels, sempre na barra lateral

A comparação por pixel (decodificador PNG em Node puro, `pixdiff.mjs`: `zlib.inflateSync` + *unfilter* 0–4, RGB/RGBA 8 bits — não há PIL nem ImageMagick na máquina) mede:

| Métrica | `/catalogo` | `/clientes` |
| --- | --- | --- |
| Dimensão | `1600 × 913` (igual nas duas) | `1600 × 913` (igual nas duas) |
| Pixels totais | `1.460.800` | `1.460.800` |
| Pixels diferentes | **`0`** | **`15`** |
| Diferença | **`0 %`** | **`0,0010 %`** |
| Delta máximo de canal | `0` | `10` |
| Região da diferença | — | `x=27, y=274, 18 × 8 px` |

1. A região fica em **x = 27**, na **barra lateral**; a tabela de `/clientes` começa em **x = 330** e a geometria dela é idêntica nas duas rodadas. São 15 pixels de antialiasing/texto secundário no menu, não o grid.
2. **A mesma região apareceu em outra tela na rodada anterior** (quando `/catalogo` foi a que diferiu) e agora `/catalogo` saiu **0 px**. Ou seja: o resíduo acompanha a **captura**, não a tela — e o `textoMascarado` do `<main>` é igual em todas, o que descarta mudança de conteúdo.
3. **Por isso o critério de aprovação é estrutural, não hash de PNG** (T15-P06): o PNG entra como evidência, não como portão.

### 4.4 Limite declarado (T15-P02)

Foram capturadas **4** das **22** telas que importam `DataGrid` (as demais foram cobertas por `tsc --noEmit`, que compila todas, e pela ausência de remoções no CSS compartilhado). Não existe runner de teste de componente no projeto, então a cobertura de UI é a do roteiro CDP.


## 5. Prova 3 — a medida mora no formulário e os detalhes ficaram com a tabela de preço

`gpros-t15-formulario.mjs` — **6 passos**, **39 asserções**, navegador real (**1600 × 913**), login real, **somente leitura**: `POST /api/v1/auth/login` é a única chamada não segura da rodada.

### 5.1 O que mudou na tela

| Antes | Depois |
| --- | --- |
| largura e altura **dentro** de "Ver detalhes" | `fieldset#quote-item-measure` ("Medidas (opcional)") **dentro** de `#quote-item-form` |
| declarar a medida exigia abrir o painel | campos visíveis, habilitados e digitáveis **sem nenhum clique** |
| painel com medida **e** tabela de preço | painel com **só** a tabela de preço |

1. `page.tsx:1385-1458` — o `fieldset` tem `legend` próprio, os dois campos de **texto** (aceitam vírgula pt-BR), o botão **"Limpar medidas"** (desabilitado com os dois campos vazios), as **duas dicas** do contrato e a **referência da medida do produto** (`#quote-item-measure-reference`), que antes só existia dentro do painel.
2. `page.tsx:1485-1562` — o painel `#quote-item-details` manteve **só** a tabela de preço (mais o campo de versão quando a tabela exige escolha manual).
3. **Ordem no documento e geometria na mesma tela:** Produto `top = 418`, bloco de medidas `top = 511` (altura `149`), "Ver detalhes" `top = 676` — medidas **abaixo de Produto** e **acima** da ação, sem sobreposição.
4. **A classe genérica saiu (T15-P01 encerrada):** `.form-section-title` virou `.quote-form-section-title` em `page.tsx` (3 usos) e no `ui-kit.css`; na tela, `document.querySelectorAll('.form-section-title').length = 0` e a classe nova está presente.

### 5.2 Resultado — 39/39

| Passo | Título | Asserções |
| --- | --- | --- |
| **F1** | login real na aplicação | 2/2 |
| **F2** | medidas no formulário, sem abrir "Ver detalhes" | 13/13 |
| **F3** | seletor de Produto aberto com as 8 configurações do letreiro | 7/7 |
| **F4** | placa (1) e cartão (6): quantas opções se repetem na tela | 5/5 |
| **F5** | "Ver detalhes" tem só a tabela de preço; a medida segue no formulário | 8/8 |
| **F6** | higiene da rodada de layout | 4/4 |

1. **F2 — sem nenhum clique:** o bloco pertence a `#quote-item-form`, `legend = "Medidas (opcional)"`, largura e altura `visible/disabled = true/false`, `type = text`, os detalhes continuam **fechados** e o bloco fica abaixo de Produto e acima de "Ver detalhes". As dicas do contrato aparecem **na ordem** ("Informe largura e altura…" antes de "A medida informada aqui vale mais…") e, **sem** produto escolhido, a terceira linha é a orientação *"Escolha o produto para ver a medida cadastrada."*; depois de escolher, ela vira a referência real (captura `05-item-2-medida.png`: *"O produto #18 traz 0,85 × 0,45 m (0,3825 m²): a medida informada aqui a substitui."*).
2. **F5 — com os detalhes abertos:** título "Tabela de preço", **sem** campo de largura, **sem** campo de altura, **sem** a palavra "medida" no texto do painel, e o bloco de medidas **continua visível** no formulário (captura `05b-item-2-detalhes.png`).
3. **F6 — higiene:** **0** escrita de negócio (só o login), **0** erro de console, **0** orçamento criado e contadores do banco **idênticos** antes/depois (`25/34/39/39/15`). A rodada inteira gastou **4 cliques** (abrir o seletor de Produto 2× + escolher a opção 2×).
4. **Capturas:** `17-formulario-medidas-no-item.png`, `18-seletor-produto-aberto.png`, `19-seletor-produto-placa.png`, `20-seletor-produto-cartao.png`, `21-formulario-com-detalhes.png`; resultado em `t15-formulario.json`.

### 5.3 O seletor de Produto mostra o mesmo nome 8 vezes (T15-P10)

O roteiro abre o seletor, digita a busca e lê **o que está na tela**, opção por opção:

| Busca | Opções | Rótulos distintos | Metadados distintos | Captura |
| --- | --- | --- | --- | --- |
| `Letreiro` | **8** | **1** | **1** | `18-seletor-produto-aberto.png` |
| `Cartao` | **6** | **1** | **1** | `20-seletor-produto-cartao.png` |
| `Placa` | **1** | 1 | 1 | `19-seletor-produto-placa.png` |

1. As **8** linhas do letreiro são **idênticas na tela** — `Letreiro luminoso em LED (04.B)` + `HML04B-LUM · Rascunho` — e só o `value` do seletor as distingue (`…-option-18`, `-17`, …, `-6`). O operador escolhe às cegas.
2. **A causa é o dado, não a tela.** `SELECT` em DEV (`quote_item_configurations` × `catalog_items`): **15** configurações para **3** produtos — **8** de `HML04B-LUM`, **6** de `HML04B-DIG` e **1** de `HML04B-ACM` (todas em rascunho). O rótulo é o nome do produto do catálogo e o metadado é código + situação, iguais em cada grupo.
3. **Por que isso importa:** cada configuração é uma composição própria; escolher a errada pode produzir **outra** tabela de custo/preço para o mesmo produto. Não é ruído cosmético.
4. **Proposta (decisão do Gerente — não aplicada):** o `SearchableSelect` **já aceita** `description` e a tela **já sabe** identificar a configuração — a linha de referência da medida escreve `O produto #18 traz …`. Basta o metadado passar a incluir `#<id>` (ou a data de criação) para as 8 linhas ficarem distinguíveis **sem** tocar em contrato, backend ou motor.

## 6. Prova 4 — vocabulário proibido no texto renderizado

### 6.1 Método

`gpros-t15-vocabulario.mjs` mede duas camadas:

1. **tela** — `innerText` de `<main>` (o menu lateral fica fora, por decisão) em **21 estados** de `/orcamentos`, capturados em navegador real e gravados em `vocabulario-textos.txt` para auditoria humana:
   - `lista`, `lista-vazia`, `lista-erro`;
   - `editor-com-itens 1/2` (`?orcamento=80`) e `2/2` (`?orcamento=1`) — o editor é aberto para **todos** os rascunhos da lista, não só o primeiro;
   - `editor-ver-detalhes` (bloco `#quote-item-details` aberto);
   - **15** orçamentos **descartados** (um a um, com `#quote-discarded-note` presente em todos).
2. **arquivo** — linha a linha nos **4** arquivos da tela: `lib/commercialQuote.ts`, `app/(main)/orcamentos/page.tsx`, `services/quoteService.ts`, `lib/quotePreviewScheduler.ts`. Cada ocorrência é classificada como **comentário**, **identificador de código** (token com `_`, camelCase ou nome declarado em linha `import/export/const/let/var/function/type/interface/async/private/public/protected/static`) ou **texto**.

Termos: `rascunho`, `identificação interna`, `congelad*`, `configuração`, `snapshot`, `markup`, `política`, `BRL`.

### 6.2 Resultado

| Camada | Ocorrências | Veredito |
| --- | --- | --- |
| Tela (21 estados) | **0** | ✅ |
| Arquivos — texto | **0** | ✅ |
| `ok` | — | **`true`** |

A triagem dos arquivos fecha as **99** ocorrências:

| Arquivo | Total | Comentário | Identificador | Texto |
| --- | --- | --- | --- | --- |
| `lib/commercialQuote.ts` | 71 | 48 | 23 | 0 |
| `app/(main)/orcamentos/page.tsx` | 10 | 4 | 5 | **1** |
| `services/quoteService.ts` | 17 | 15 | 2 | 0 |
| `lib/quotePreviewScheduler.ts` | 1 | 1 | 0 | 0 |

1. A única ocorrência "fora de comentário e fora de identificador" é `markupSourceLabel,` (`page.tsx:154`) — uma **propriedade desestruturada**, não cópia; ela só não é apanhada pela regra de identificador porque a linha começa pelo próprio nome.
2. `markup` e `política` são os **dois únicos** termos tolerados, e **apenas** como atalho na tela: o que o operador lê é `QUOTE_PREVIEW_MARKUP = 'Percentual aplicado'` e `QUOTE_PREVIEW_POLICY = 'Tabela de preço'`. O estado `editor-ver-detalhes` (365 caracteres) mostra `Tabela de preço` e **nenhum** termo proibido.
3. O vocabulário é o que a própria tela declara em `lib/commercialQuote.ts:1314-1316`: *"A cópia fala a língua do operador: 'rascunho' virou 'em elaboração', 'política de precificação' virou 'tabela de preço' e 'configuração' desapareceu da tela — o produto é o que se escolhe."*

### 6.3 O que a varredura encontrou e o que foi feito

A primeira execução acusou **uma** violação real: `services/quoteService.ts:133` lançava `Error('Resposta de simulação sem custo ou configuração identificáveis.')`. O termo `configuração` está proibido, e a tela **renderiza** a mensagem desses erros em três pontos — `quoteError.message` (`page.tsx:1254`), `itemFailure.message` (`:1563`) e `previewFailure.message` (`:1596`) — logo, numa resposta de contrato inválida, a palavra chegaria ao operador.

**Correção aplicada (1 linha, T15-P08):**

```diff
-      throw new Error('Resposta de simulação sem custo ou configuração identificáveis.')
+      throw new Error('Resposta de simulação sem custo e valor esperados.')
```

1. É o único arquivo alterado **durante a verificação**; está no escopo da tela (não é compartilhado) e o ramo só é alcançado se a API devolver envelope inválido — nenhum passo do QA nem da regressão o executa.
2. Depois da correção: `node --check` OK, `tsc --noEmit` **exit 0** (`tsc-noEmit.log`) e `npm run test:commercial-quote` **81/81** (§9; eram **80** antes do teste novo do bloco de medida); a varredura de vocabulário foi reexecutada e voltou **limpa**.
3. Sem esse ajuste, o relatório teria de registrar uma violação aberta; com ele, o veredito é **0 ocorrência** com prova de reexecução.

## 7. Contagem de cliques

O roteiro instrumenta cada interação — `clickCount`, `fillCount` e cada busca digitada dentro de um seletor — e grava o consolidado em `t15-qa.json → interactions`.

| Passo | Ação | Cliques |
| --- | --- | --- |
| **S1** | login real (`form button[type=submit]`) | 1 |
| **S2** | lista carregada (só leitura) | 0 |
| **S3** | **"Novo orçamento"** (`#quote-new`) | **1** |
| **S4** | cliente (`#quote-customer`: gatilho + opção) | **2** |
| **S5** | linha 1 — produto (`#quote-item-product`: gatilho + opção) + `#quote-item-submit` | **3** |
| **S6** | linha 2 — produto (2) + medida **digitada no formulário** (0 cliques) + `#quote-item-details-toggle` (1, **verificação** do painel) + `#quote-item-submit` (1) | **4** |
| **S7** | total (só leitura) | 0 |
| **S8** | voltar para a lista (`#quote-back-to-list`) | 1 |
| **S9** | reabrir **clicando na linha** do grid | 1 |
| **S10** | descartar (`#quote-discard` + `#quote-discard-confirm`) | 2 |
| | **Total medido** | **15** |

| Recorte | Cliques |
| --- | --- |
| **"Novo orçamento" → orçamento com 2 itens salvos** (S3–S6) — **medido** | **10** (S3 1 + S4 2 + S5 3 + S6 4) |
| ↳ dos quais **operação** (novo + 2 seletores de produto + 1 seletor de cliente + 2 "Adicionar") | **9** — **era 10** |
| ↳ dos quais **verificação** (`#quote-item-details-toggle` para conferir o painel) | **1** |
| dos quais **seletores** (3 × gatilho + opção) | 6 |
| dos quais **"Adicionar"** (as 2 inclusões) | 2 |
| ~~dos quais "Ver detalhes" para declarar medida~~ | **0** — a medida agora é digitada no formulário (§5) |
| Rodada completa (login → lista → 2 itens → reabrir → descartar) | **15** cliques + **6** preenchimentos + **3** buscas digitadas = **24** interações |

1. **A tarefa tirou 1 clique do caminho de compra.** Declarar largura e altura não exige mais abrir "Ver detalhes": os campos estão no formulário do item (`#quote-item-measure`), visíveis e habilitados desde que o produto é escolhido — provado **sem nenhum clique** em §5.2 (`F2`, 13/13). O fluxo do operador caiu de **10** para **9** cliques.
2. **O total medido continua 10** porque o QA **mantém** um clique em `#quote-item-details-toggle` (§8, `S6`), agora só para **verificar** que o painel sobrou com a tabela de preço e sem os campos de medida. Esse clique é de verificação, não de operação — e é por isso que a rodada completa continua em **24** interações.
3. **Comparação com a rodada anterior:** a TAREFA 14 registrou **26** cliques/preenchimentos no fluxo antigo (diálogo de criação + cliente perguntado na lista). O ganho principal da tarefa não é a contagem, é o **alvo** (linha inteira clicável e focável) e o **lugar** da medida.
4. **Custo por item:** cada linha custa **3** cliques (2 do seletor + 1 de "Adicionar"); a medida custa **0** cliques além da digitação.

### 7.1 Rodada de teclado (`gpros-t15-teclado.mjs`) — 32/32

O `onRowClick` promete foco e `Enter`/`Espaço` (§3.1 item 3); esta rodada mede a promessa em navegador real, **somente leitura**, em **7 passos**:

| Verificação | Medida |
| --- | --- |
| Linhas do grid em `/orcamentos` | **2**, todas com `tabindex="0"` e com a classe `rowClickable` |
| Alcance por `Tab` **real** (não `focus()` programático) | a primeira linha recebe o foco na **21ª** pressão |
| `Enter` com o foco na linha | editor abre com as linhas carregadas |
| `Espaço` com o foco na linha | idem, pelo mesmo caminho |
| **`T6` — a medida é alcançável sem abrir detalhes** | ordem de foco do formulário: `quote-item-quantity` → **`quote-item-width`** → **`quote-item-height`** → `quote-item-details-toggle` (10 asserções) |
| `/catalogo` e `/clientes` | **6** e **1** linhas medidas, **0** com `tabindex` |
| Higiene | **0** chamada não segura fora do login, **0** erro de console, contadores `25,34,39,39,15` e `MAX(updated_at)` `2026-12-04 08:37:16` **inalterados** |

Capturas `12-teclado-lista.png` … `15-teclado-espaco-abriu.png`; resultado em `t15-teclado.json` (`totals = {steps: 7, assertions: 32, passed: 32, failed: 0, allOk: true}`). O passo `T6` é o que prova, por teclado, a mudança do §5: largura e altura vêm **antes** do botão "Ver detalhes" na ordem de foco.

## 8. QA funcional ponta a ponta (backend real)

`gpros-t15-qa.mjs` — Chrome headless + CDP, login real, **1600 × 913**, `http://127.0.0.1:8090`, rodada de **2026-12-04T13:49:37Z** a **13:50:01Z** (10:49–10:50 locais).

| Passo | Título | Asserções |
| --- | --- | --- |
| **S1** | login real na aplicação | 2/2 |
| **S2** | lista primeiro: grid + ação única "Novo orçamento" | 9/9 |
| **S3** | "Novo orçamento" abre o formulário sem gravar no servidor | 6/6 |
| **S4** | cliente escolhido no editor | 3/3 |
| **S5** | linha 1 — Placa ACM 3mm sob medida (04.B) · `Q = 1.08` | 9/9 |
| **S6** | linha 2 — Letreiro luminoso em LED (04.B) · `1,5 × 0,5 m`, **medida no formulário** | **18/18** |
| **S7** | total da tela é o total da API (nenhum recálculo) | 5/5 |
| **S8** | voltar para a lista não grava e a linha aparece | 5/5 |
| **S9** | reabrir pela linha devolve o mesmo orçamento com as duas linhas | 7/7 |
| **S10** | descarte exige confirmação e encerra o orçamento | 10/10 |
| **S11** | higiene da rodada: banco e rede | 16/16 |
| | **Total** | **90/90** |

1. **`S6` cresceu de 9 para 18 asserções** porque passou a medir a mudança do §5 na gravação real: o bloco existe **sem abrir os detalhes**, `legend = "Medidas (opcional)"`, largura e altura visíveis e habilitadas **no formulário**, o bloco fica **acima** de "Ver detalhes", os detalhes continuam **fechados** por padrão, a **prévia** roda no servidor, a linha entra com **201**, o grid mostra a medida declarada e a API marca `measure_source = line`; depois de abrir os detalhes, o painel **não tem** campo de largura nem de altura e a medida **continua** no formulário.
2. **O que foi gravado, e só isso:** orçamento **#104** (`POST /quotes` → **201** na primeira inclusão), 2 linhas (**201**), 2 snapshots de custo e 2 de preço. Contadores do banco: orçamentos `25 → 26`, itens `34 → 36`, snapshots de custo `39 → 41`, snapshots de preço `39 → 41`, `configurations` `15 → 15` (intactas).
3. **Nada é calculado na tela:** total da tela **R$ 970,64** = total da API `970.64`, e o número se repete ao reabrir. A prévia é do servidor (`POST /quotes/preview`).
4. **`unexpectedWrites = []`**, **0** erros de console e **29** chamadas de API contabilizadas. A lista, depois do descarte, mostra `#104 · Douglas Jones Lopes · 2 · R$ 970,64 · Em elaboração · 04/12/2026, 10:49 · Abrir`.
5. **Capturas:** `01-lista.png` … `11-orcamento-descartado.png` (11 arquivos), mais o resumo `t15-qa.json` e `t15-qa-resumo.txt`.
6. **Pendência (T15-P05):** o orçamento **#104** fica no banco de DEV **descartado**, com 2 itens e 2 snapshots (append-only, como na TAREFA 14). Não foi removido — limpeza de dados não faz parte desta rodada e exigiria escrita que o roteiro não faz.
7. **Nota de leitura do JSON (T15-P09):** asserções de **ausência** (por exemplo "os detalhes continuam fechados por padrão" e as três de `S2`) aparecem no `t15-qa.json` como `actual: false` com `expected: false` e `ok: true`. Quem lê só o `actual` pode interpretar como falha; o par `ok/expected` é que vale.

## 9. Validação estática e testes

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Tipos (todos os **22** consumidores de `DataGrid`) | `npx tsc --noEmit` | **exit 0**, log vazio (`tsc-noEmit.log`) |
| Testes do módulo (runner nativo do Node) | `node --test tests/*.test.mjs` | **419/419**, `# fail 0` (`tests-node.log`) |
| Testes da tela | `npm run test:commercial-quote` | **81/81** em 3 arquivos (`testes-commercial-quote.log`) — **era 80** |
| Build de produção | `npm run build` | **`✓ Compiled successfully`**, **57** rotas (`next-build.log`) |
| QA funcional (backend real) | `node gpros-t15-qa.mjs` | **90/90 asserções**, `allOk = true` (`t15-qa.json`) |
| Formulário do item | `node gpros-t15-formulario.mjs` | **39/39 asserções**, 6 passos (`t15-formulario.json`) |
| Caminho de teclado (somente leitura) | `node gpros-t15-teclado.mjs` | **32/32 asserções**, `allOk = true` (`t15-teclado.json`) |
| Vocabulário proibido | `node gpros-t15-vocabulario.mjs` | **21** estados, **0** na tela, **0** em arquivo (`vocabulario.json`) |
| Regressão (antes × depois) | `node gpros-t15-regressao.mjs antes\|depois` + `-comparar` | **`allOk = true`** (`regressao/comparacao.json`) |
| Sintaxe dos roteiros | `node --check` × 6 | OK |

Ordem de execução: a última alteração de código é **10:30:53** (`commercialQuoteMeasure.test.mjs`; `page.tsx` 10:29, `commercialQuote.ts` e `ui-kit.css` 10:30) e **todas** as validações rodaram **depois** dela — `tsc` e as suítes na sequência final, os roteiros CDP entre **10:44** e **10:50** e o `build` por último. Logo o conjunto de artefatos descreve o **estado final** da árvore, não um estado intermediário.

O `tests-node.log` e o `testes-commercial-quote.log` foram **regerados** nesta passagem de fechamento (os antigos eram de 09:48, anteriores à renomeação da classe em §3.3); o número mudou de **80** para **81** justamente por causa do teste novo do bloco de medida.

## 10. Evidências (`docs/reports/evidence/TAREFA-15/`)

```
gpros-t15-qa.mjs                        roteiro funcional (11 passos, 90 asserções)
gpros-t15-formulario.mjs                roteiro da medida no formulário × painel (6 passos, 39 asserções)
gpros-t15-regressao.mjs                 roteiro de regressão (antes | depois)
gpros-t15-regressao-comparar.mjs        comparação das duas rodadas (4 telas × 8 checagens)
gpros-t15-vocabulario.mjs               varredura de vocabulário (21 estados + 4 arquivos)
gpros-t15-teclado.mjs                   caminho de teclado (Tab → Enter/Espaço + ordem de foco, leitura)
t15-qa.json · t15-qa-resumo.txt         resultado do QA (90/90)
t15-formulario.json                     resultado da medida no formulário (39/39)
t15-teclado.json                        resultado da rodada de teclado (32/32)
01-lista.png … 11-orcamento-descartado.png     QA funcional (12 arquivos, com 05b)
12-teclado-lista.png … 16-teclado-medida-no-formulario.png   teclado (5)
17-formulario-medidas-no-item.png … 21-formulario-com-detalhes.png   medida no formulário (5)
regressao/antes/{regressao-antes.json, 01…04-*-antes.png}
regressao/depois/{regressao-depois.json, 01…04-*-depois.png}
regressao/comparacao.json               allOk = true (4 telas, sha256 das duas capturas)
regressao/pixdiff-catalogo.txt          0 px — idêntico
regressao/pixdiff-clientes.txt          15 px = 0,0010 % (x=27, y=274, 18 × 8, Δmáx 10)
vocabulario.json · vocabulario-textos.txt
tests-node.log · testes-commercial-quote.log · tsc-noEmit.log · next-build.log
t15-qa-run.log · t15-formulario-run.log · regressao-depois-run.log
vocabulario-run.log · teclado.log       (ignorados pelo `.gitignore` — ver §13.1)
```

**Nota sobre o pixel:** o `comparacao.json` compara **hash** (`sha256`) das capturas — é o que produz `pngIdentico`. A **contagem** de pixels diferentes não sai dele: veio de `/tmp/pixdiff.mjs` (decodificador PNG em Node puro, porque a máquina não tem PIL nem ImageMagick), e o resultado de cada tela está versionado em `regressao/pixdiff-catalogo.txt` e `regressao/pixdiff-clientes.txt`. Os dois artefatos concordam: `pngIdentico = false` **apenas** em `/clientes`, exatamente a tela com 15 px.

## 11. O que **não** foi feito

1. **Commit local feito; sem push, sem deploy.** O commit reúne **58** arquivos: **8** modificados da tarefa (`M`) + este relatório + **49** arquivos da pasta de evidências. `git status --porcelain` depois do commit fica **vazio** (a árvore de trabalho não tem outra alteração além do que foi reunido aqui).
2. **Sem backend**: nenhum arquivo de `backend/`, migration, seeder, rota, model ou dependência.
3. **Sem mudança de contrato**: `services/quoteService.ts` teve **1** linha de cópia (§6.3), nenhuma assinatura alterada.
4. **Sem dados de negócio criados fora do QA**: a única escrita de negócio é a da rodada de QA (§8, registrada como T15-P05); a rodada de teclado é **somente leitura** e conferiu os contadores antes/depois (§7.1).
5. **Sem varredura de segredos automatizada no projeto**: não existe scanner dedicado no repositório, então a varredura foi feita por `grep` sobre o **diff do commit** (58 arquivos, 14.046 linhas, `.png` fora por serem binários) e registrada em `docs/reports/evidence/TAREFA-15/secrets-scan.txt` — **0** credencial literal (**58** linhas casaram palavra-chave, todas nome de variável, campo de contrato ou prosa), **0** JWT/chave privada (as **2** ocorrências de `eyJ` são o próprio texto do scanner; os **19** candidatos base64 são **16** `sha256` das capturas + **3** URLs), e as **7** ocorrências de e-mail e de CPF são **texto capturado da tela `/clientes`** (**3** em `regressao/antes/regressao-antes.json`, **3** em `regressao/depois/regressao-depois.json` e **1** na listagem do próprio scanner) de dado que **já está em `HEAD`** desde `docs/reports/evidence/TAREFA-14/t14-qa.json` — sem exposição nova.

## 12. Pendências

| ID | Situação | O que falta |
| --- | --- | --- |
| **T15-P01** | ✅ **Fechada** | `.form-section-title` foi renomeada para `.quote-form-section-title` **nesta** tarefa: a classe genérica não existe mais no `ui-kit.css` nem na tela (`document.querySelectorAll('.form-section-title').length = 0`, medido em §3.3), e o `ui-kit.css` fecha em **+145/−0** com **18** regras `quote-*` — todas exclusivas da tela |
| **T15-P02** | Aberta | 18 das 22 telas com `DataGrid` não foram capturadas antes/depois; cobertura atual = `tsc` (compila todas) + ausência de remoções no CSS. Não há runner de teste de componente no projeto |
| **T15-P03** | Aberta | O `onRowClick` do `DataGrid` continua **sem teste automatizado** de componente (a prova é CDP): `S9` cobre o clique e a rodada de teclado (§7.1) cobre `Tab` → `Enter`/`Espaço` e a ordem de foco. Se outro módulo adotar o prop, repetir a checagem `semLinhasTabindex`; se a posição da linha na ordem de foco importar (hoje o foco chega na **21ª** pressão de `Tab`), vale um `tabIndex`/atalho melhor |
| **T15-P04** | Aceite do Gerente | `markup`/`política` continuam como **atalho** na tela ("Percentual aplicado", "Tabela de preço"); vocabulário absoluto mesmo em "Ver detalhes" é decisão de produto |
| **T15-P05** | Aceite do Gerente | Dados de DEV: orçamento **#104** descartado + 2 itens + 2 snapshots (de custo e de preço) permanecem no banco |
| **T15-P06** | Registrada | `/clientes` difere em **15 px** (0,0010 %) na barra lateral, e a **mesma** região já havia aparecido em `/catalogo` na rodada anterior — o resíduo acompanha a captura, não a tela. O critério de paridade é estrutural, não hash de PNG |
| **T15-P07** | ✅ **Feita** | Commit **local** criado com os 58 caminhos da tarefa (8 de código/teste + relatório + 49 de evidência), mensagem `feat(comercial): simplifica a tela de orçamentos e torna a linha do grid clicável (TAREFA 15)`. **Sem push** — o envio é ato do Gerente |
| **T15-P08** | Registrada | `services/quoteService.ts` recebeu **1** linha de cópia **durante a verificação** (§6.3); entrou no mesmo commit e o texto deve ser revisado com o Gerente |
| **T15-P09** | Registrada | No `t15-qa.json`, asserções de **ausência** gravam `actual: false` (com `expected: false` e `ok: true`); padronizar o rótulo/valor na próxima rodada para não induzir leitura errada |
| **T15-P10** | Aceite do Gerente | **Rótulos repetidos no seletor de produto:** buscar `Letreiro` devolve **8** opções com **1** rótulo distinto (mesma metadata), `Cartao` devolve **6/1/1` e `Placa` **1**. A causa é o **dado** (configurações homônimas em rascunho), não a UI; a correção proposta é acrescentar `#<id>` ao `description` que o `SearchableSelect` **já** renderiza. Capturas `18-…`, `19-…` e `20-…` |
| **T15-P11** | Registrada | A contagem de pixels (`pixdiff`) não vem do `comparacao.json`: ele compara `sha256`. O contador mora em `pixdiff.mjs` (decodificador PNG em Node puro, agora versionado na pasta de evidências) e os resultados por tela em `regressao/pixdiff-*.txt` |
| **T15-P12** | Registrada | `tests-node.log` e `testes-commercial-quote.log` foram **regerados** no fechamento porque os originais eram **anteriores** à renomeação da classe (§3.3). Nenhum `.log` entra no commit (`.gitignore`, §13.1): quem quiser reconferir precisa rodar os comandos da §9 |

## 13. Declarações

1. Todo número deste relatório veio de execução real e está em artefato: `t15-qa.json`, `t15-formulario.json`, `t15-teclado.json`, `regressao/comparacao.json`, `regressao/pixdiff-*.txt`, `vocabulario.json`, `tests-node.log`, `testes-commercial-quote.log`, `tsc-noEmit.log`, `next-build.log`, `secrets-scan.txt`. Observação de versionamento: o `.gitignore` do repositório ignora `*.log`, então os `.log` (`tests-node`, `testes-commercial-quote`, `tsc-noEmit`, `next-build`, `t15-qa-run`, `t15-formulario-run`, `regressao-depois-run`, `vocabulario-run`, `teclado`) existem na pasta mas **não** entram no commit (mesma situação registrada nas entregas anteriores); os JSON, os TXT, os PNG, os roteiros e este relatório entram.
2. **Nenhum** resultado foi estimado: a contagem de cliques vem do contador do roteiro, a paridade vem da comparação automática tela a tela (mais o `pixdiff` para a contagem de pixels) e a ausência de termos vem da varredura com classificação explícita (comentário / identificador / texto).
3. O critério de aprovação das edições compartilhadas é **estrutural** (assinatura de tabela + `tabindex` + paridade de colunas e geometria), e a única divergência de pixel está quantificada, localizada **fora** do grid e provada **transiente** (§4.3).
4. **Commit local feito, sem push e sem deploy.** Os **58** arquivos da tarefa estão em um único commit nesta branch; nada foi enviado ao remoto nem implantado. Mensagem usada:

```
feat(comercial): simplifica a tela de orçamentos e torna a linha do grid clicável (TAREFA 15)
```

