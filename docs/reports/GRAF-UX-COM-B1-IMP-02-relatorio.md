# GRAF-UX-COM-B1-IMP-02 — Relatório de entrega (onda W2)

`/configuracoes-comerciais/<id>` deixa de ser uma coluna única e passa a ser um **workspace de
duas colunas**: à esquerda o que se **edita**, à direita a **leitura de custo** — com estado do
preenchimento explícito, consulta **sob demanda** e marca de **resultado anterior**. Nenhuma linha
de backend foi tocada.

| Item | Valor |
| --- | --- |
| SPEC | **GRAF-UX-COM-B1-IMP-02** — onda **W2** |
| Produto | GPROS Gráfica (`/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`) |
| Fase entregue | **W2** (workspace “Dados e prévia” em duas colunas) |
| Revisão deste documento | **R0** (entrega) |
| Data | 19/11/2026 |
| Natureza da mudança | **somente frontend** — sem backend, sem API, sem rota, sem migration, sem dependência |
| Veredito | **CONCLUÍDO** — **11/11** verificações em navegador real, **212/212** testes de unidade, `tsc` **0**, `next build` **0** |
| Commit | **nenhum** (pendência `P-W2-04`) |

---

## 1. Problema e decisão

**Antes.** A tela de edição era uma **coluna única** longa: o formulário de medidas e
características ocupava a página inteira e a leitura de custo ficava **abaixo** dele (fora da
primeira dobra em 1600 × 1000). Três consequências práticas:

1. **não havia estado visível do preenchimento** — o gestor não sabia se o que estava na tela já
   tinha sido gravado, e “salvar” podia ser confundido com “recalcular o custo”;
2. a prévia **não dizia quando consultar**: sem uma ação nomeada, o número na tela parecia
   automático e sempre atual — mesmo depois de o formulário mudar;
3. para conferir custo e corrigir um campo era preciso **rolar a página** para cima e para baixo a
   cada iteração.

**Depois (W2).** A **mesma rota** passa a ser um workspace com duas áreas declaradas
(`.config-workspace`, seção `[19]` do `ui-kit.css`):

1. **Coluna de dados** (esquerda, `minmax(0, 1fr)` — 788 px medidos em 1600 × 1000): identificação
   derivada do servidor + medidas e características;
2. **Coluna de custo** (direita, `minmax(340px, 420px)` — 420 px medidos, `position: sticky`
   com `top: 16px`): cartão **“Prévia de custo”** com quantidade a produzir, ação explícita
   **“Consultar custo”**, dica fixa de que a tela **não recalcula sozinha**, destaques por parcela,
   total, custo unitário e a fronteira **“Custo calculado não é preço de venda.”**;
3. **Selo de estado do preenchimento** no cabeçalho, ao lado das ações: **“Dados salvos”**,
   **“Alterações não salvas”** ou **“Nada preenchido ainda”**, sempre com a frase que separa
   **gravar dados** de **calcular custo**;
4. **Marca “Resultado anterior”** (`role="status"`, `alert alert-warning`) quando o formulário, a
   gravação ou as regras de custo mudam **depois** de uma consulta — sem refazer a conta;
5. **Atalho “Regras de custo”** no cabeçalho, ancorado em `#configuration-cost-rules`;
6. **Coluna única quando não há configuração aberta** (`.is-single-column`, 1 track de 1232 px):
   o preenchimento novo **não** exibe prévia — não há registro para consultar.

A decisão central é de **responsabilidade**: a tela **não calcula**. Ela pede o custo ao motor
(`POST …/preview`), exibe o envelope como veio e **avisa** quando o que está exibido já não
corresponde ao formulário. Nenhum total é somado na tela, nenhuma regra é reavaliada e nenhum
valor é arredondado além da formatação de apresentação.

---

## 2. O que foi entregue

| Arquivo | Situação nesta fase | Conteúdo do W2 |
| --- | --- | --- |
| `frontend/app/(main)/configuracoes-comerciais/ItemConfigurationWorkspace.tsx` | alterado — 983 → **1.181** linhas | `.config-workspace` com duas colunas e `is-single-column` quando não há configuração; `<aside id="configuration-cost-aside" aria-label="Leitura de custo">`; **linha de base** do formulário (assinatura do último estado lido/gravado) e `previewContextKey`; selo `#configuration-save-state` (`data-save-state`) + dica `#configuration-save-state-hint`; atalho **“Regras de custo”** → `#configuration-cost-rules` |
| `frontend/app/(main)/configuracoes-comerciais/ItemConfigurationPreviewPanel.tsx` | alterado — 482 → **572** linhas (herdado da `F7-H3`, `CB1-E07`) | prop `contextKey` e estado `calculatedContextKey` (chave do instante da consulta); ação `#preview-submit` **“Consultar custo”** com dica `#preview-action-hint` e `#preview-clear` **“Limpar”**; aviso `#preview-stale` (`role="status"`); grade de destaques `#preview-highlights`, cartão de total `#preview-total-card` (`#preview-highlight-total`, `#preview-highlight-unit-cost`) e fronteira `#preview-not-sale-price`; bloqueio de permissão `#preview-forbidden` |
| `frontend/lib/itemConfiguration.ts` | alterado — **1.243** linhas | Bloco W2 (a partir da linha 552): `configurationFormSignature` (normaliza espaço, vírgula decimal, zeros à direita e ordem dos atributos), `hasUnsavedConfigurationChanges`, `configurationSaveState` (6 situações com precedência declarada), `SAVE_ONLY_DATA_NOTE`, `COST_RULES_ANCHOR_LABEL`, `IDENTITY_CARD_TITLE = 'Identificação'`, `configurationPreviewContextKey` (`assinatura@gravadoEm#regras`) |
| `frontend/lib/itemConfigurationPreview.ts` | alterado — 555 → **652** linhas (herdado da `F7-H3`) | Vocabulário e leitores do W2: `PREVIEW_ACTION_LABEL`/`_BUSY_LABEL`/`_HINT`, `PREVIEW_NOT_SALE_PRICE_NOTE`, `PREVIEW_STALE_LABEL`/`PREVIEW_STALE_NOTE`, `PREVIEW_TECHNICAL_DETAILS_LABEL`, `previewIsStale`, `previewHighlightRows`/`previewHighlightSummary` (reorganizam os totais do envelope, **sem somar**), `previewQuantityWithUnit` |
| `frontend/styles/ui-kit.css` | alterado — **+143** linhas (seção `[19]`, 1.638–1.780) | `.config-workspace` (+`.is-single-column`), `.config-workspace-main`, `.config-workspace-aside` (sticky, `top: var(--sp-md)`), `.config-highlight-grid`/`-card`/`-label`/`-value`, `.config-total-card`/`-value`/`-value-secondary`, `.config-not-sale-price`, `.config-technical-details` — só apresentação, nenhuma regra de negócio |
| `frontend/tests/itemConfiguration.test.mjs` | alterado — 785 → **978** linhas, 53 → **59** testes | Casos **W2-1 … W2-6** |
| `frontend/tests/itemConfigurationPreview.test.mjs` | alterado — 427 → **517** linhas, 17 → **21** testes | Casos **W2-7 … W2-10** |

> Ressalva de rastreabilidade: o módulo comercial inteiro continua **não rastreado** pelo git
> (`?? frontend/app/(main)/configuracoes-comerciais/`, `?? frontend/lib/itemConfiguration*.ts`,
> `?? frontend/services/itemConfigurationService.ts`), criado em fases anteriores sem commit.
> “Alterado” acima é relativo ao **início desta fase**; as linhas de partida vêm dos relatórios
> `GRAF-COM-B1-F7-H3` (painel 482, núcleo 555, testes 427/17) e `GRAF-UX-COM-B1-IMP-01`
> (`ItemConfigurationWorkspace.tsx` 983, `lib/itemConfiguration.ts` 1.041, testes 785/53).

**Não houve**: endpoint novo, campo novo em payload, alteração de `itemConfigurationService.ts`,
migration, seeder, dependência (`frontend/package.json` não foi tocado nesta fase), rota nova ou
qualquer arquivo de `backend/`.

### 2.1 Comportamento por caminho

| Caminho | Colunas | Prévia de custo | Selo do preenchimento | Grava? |
| --- | --- | --- | --- | --- |
| `/configuracoes-comerciais/<id>` | **2** (788 px + 420 px) | `<aside>` sticky com “Consultar custo” | `Dados salvos` / `Alterações não salvas` / `Salvando...` / `Falha ao salvar` / `Somente leitura` | só no salvamento explícito |
| `/configuracoes-comerciais/nova?item=<id>` → aba **Configurações salvas** | **1** (`is-single-column`, 1.232 px) | **ausente** (nenhuma configuração aberta) | não se aplica | não |
| `/configuracoes-comerciais/nova?item=<id>` → aba **Preencher nova** | **1** (1.232 px) | **ausente** | `Nada preenchido ainda` (`badge badge-inactive`) | só no clique em “Criar rascunho” |

### 2.2 O que decide cada estado (precedência declarada, não improvisada)

`configurationSaveState` resolve, **nesta ordem**: `read-only` → `saving` → `failure` → `dirty` →
`saved` → `empty`. Cada estado traz **rótulo, dica e classe de `.badge` do kit** — a tela não
inventa token de cor (`badge-active`, `badge-suspended`, `badge-info`, `badge-danger`,
`badge-inactive`, todas preexistentes no `ui-kit.css`).

- **`dirty`** é decidido **contra a linha de base**: `configurationFormSignature` do formulário atual
  comparada à assinatura do último estado lido/gravado. Digitar `0,9000` onde o servidor tem `0.9`
  **não** é alteração; reordenar atributos **não** é alteração.
- **Gravar** redefine a linha de base com o que o servidor devolveu — é isso que faz o selo voltar a
  `saved` sem depender de `setTimeout`.
- **`previewIsStale`** é puro: compara a chave guardada no instante da consulta com a chave atual
  (`assinatura@updated_at#regras`). Chave guardada `null` significa **“não consultado”** — e não
  “desatualizado”.

---

## 3. Contrato de rede observado

Nenhuma chamada nova: a tela usa **os endpoints que já existiam** (`CB1-E01`…`E07`).

| Método | Rota | Quando | Observação |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/login` | login real do roteiro | método não seguro **fora** do fluxo de negócio |
| `GET` | `/api/v1/commercial/configurations/permissions` | ao abrir a tela | portão de `commercial.configurations.view` |
| `GET` | `/api/v1/commercial/configurations/options` | ao abrir a tela | 4 itens configuráveis |
| `GET` | `/api/v1/commercial/configurations?catalog_item_id=<id>&status=draft&per_page=100` | varredura da amostra (W1, aba “Configurações salvas”) | 4 itens varridos |
| `GET` | `/api/v1/commercial/configurations/<id>` | ao abrir `/configuracoes-comerciais/<id>` | registro `#12` |
| `POST` | `/api/v1/commercial/configurations/<id>/preview` | **só** no clique em “Consultar custo” | `CB1-E07`, `read-only`; **1 por clique** |

Medido na sessão do roteiro: **146 requisições** no total (incluindo estáticos), **3 métodos não
seguros** — `POST /auth/login` + **2** `POST …/preview` (uma por clique em “Consultar custo”) — e
**0** gravações de negócio. A prévia **não** foi disparada ao abrir a tela, ao digitar ou ao
reverter a digitação: `previasAoAbrir = 0` e `previasAoDigitar = 0`.

---

## 4. Homologação em navegador real (CDP)

Roteiro: `docs/reports/evidence/GRAF-UX-COM-B1-IMP-02/gpros-uxcomb1imp02-qa.mjs` (1.122 linhas;
Chrome headless via DevTools Protocol, viewport **1600 × 1000**, login real com credenciais
provisionadas **fora** do repositório). A expectativa **não é escrita à mão**: identificadores,
labels da identificação, medidas, unidade e a própria escolha da amostra são **derivados da API**.

**Amostra escolhida pelo dado** (varredura dos 4 itens configuráveis):

| Item | Versões ativas | Rascunhos | Uso no roteiro |
| --- | --- | --- | --- |
| **3** (`HML04B-DIG · Cartao de visita 4/4 - impressao digital (04.B)`) | **1** | **6** | edição (`#12`) **e** preenchimento novo |
| 5 (`HML04B-LUM`) | 1 | 8 | — |
| 4 (`HML04B-ADE`) | 4 | 0 | — (criação bloqueada) |
| 6 | 2 | 0 | — (criação bloqueada) |

O item do preenchimento novo é o **primeiro com `active_versions_count === 1`** — sem isso o
formulário nasceria em somente leitura e o `V8` mediria a tela errada.

| Verificação | O que prova | Resultado |
| --- | --- | --- |
| `V0.login-e-permissoes` | sessão real (`permissions` 200) com `view`/`create`/`update` verdadeiros; login preenchido e conferido (2 tentativas por causa da janela SSR-antes-da-hidratação) | OK |
| `V1.amostra-pelo-dado-real` | a amostra e o registro vêm da API: item 3 com 6 rascunhos, registro **`#12`** (`draft`, ficha `30 · v1`, item `HML04B-DIG · Milheiro`) | OK |
| `V2.duas-colunas` | `.config-workspace` com **`grid-template-columns: 788px 420px`** (2 tracks), `main` de 328→1.116 e `aside` de 1.140→1.560; `aside` em `position: sticky`, `top: 16px`; prévia **no aside** e **não** no main; formulário no main; atalho no cabeçalho | OK |
| `V3.identificacao-derivada` | cartão **“Identificação”** com os 6 labels na ordem do contrato (Empresa · Item do catálogo · Ficha técnica · Versão da ficha técnica · Medidas informadas · Área calculada pelo servidor), valores idênticos à API (`HML04B-DIG · Milheiro`, `HML04B-DIG-407447`, `v1`, “Medidas não informadas”, área “—”) e **0 inputs** — nada disso é digitado | OK |
| `V4.estado-do-preenchimento` | ao abrir: `data-save-state="saved"`, **“Dados salvos”** (`badge badge-active`); ao digitar largura `1.0000`: **“Alterações não salvas”** (`badge badge-suspended`) com a dica de que o custo **não acompanha**; ao reverter: volta a `saved`; `previasAoDigitar = 0` e `gravacoesAoDigitar = 0` (**digitar não consulta nem grava**) | OK |
| `V5.consulta-sob-demanda` | antes do clique não há resultado, bloqueio, erro nem marca; o clique dispara **exatamente 1** `POST …/preview` (**200**) e a tela passa a exibir os 4 destaques (`Materiais 24,1741` · `Tempo de execução 32,227` · `Preparação 35,00` · `Terceirizado 0,00`), total e custo unitário `91,4011`, a fronteira “Custo calculado não é preço de venda.”, **sem** marca de resultado anterior | OK |
| `V6.resultado-anterior` | depois de alterar o formulário, `#preview-stale` aparece (`role="status"`, `alert alert-warning`) com **“Resultado anterior”** e a nota “Os dados ou as regras de custo mudaram depois desta consulta…”; o resultado **continua na tela** (não é apagado) e o selo do preenchimento acompanha para `dirty`; a reconsulta **limpa** a marca — **2** prévias no total, **1 por clique** | OK |
| `V7.atalho-de-regras` | “Regras de custo” no cabeçalho com `href="#configuration-cost-rules"`, **1** destino na página, situado **abaixo** do workspace, sem aviso duplicado; o clique leva ao hash e a seção de regras existe | OK |
| `V8.coluna-unica-sem-previa` | “Preencher nova” no item 3: `.config-workspace.is-single-column` com **1 track de 1.232 px**, **sem** `<aside>`, **sem** prévia, **sem** atalho/seção de regras, formulário presente, selo `empty` (**“Nada preenchido ainda”**) | OK |
| `R1.nao-escreve-e-registro-preservado` | nenhum método não seguro fora do login e da prévia; registro `#12` com o **mesmo** `updated_at` (`2026-11-18T08:46:24-03:00`) e `status` `draft`; lista do item 3 idêntica antes/depois (`12, 11, 10, 9, 8, 1`) | OK |
| `R2.console-limpo` | **0** erros de console em toda a sessão | OK |

**11/11 verificações · veredito APROVADO**, em **duas execuções consecutivas** no estado final do
código (`QA_EXIT=0` nas duas; `w2-qa.json` regravado a cada execução, `generatedAt`
`2026-11-19T11:33:15.547Z`, `checks 11 / passed 11 / failed []`).

**Conferência independente do número exibido.** Além de comparar a tela com o envelope, o roteiro
soma as **parcelas exibidas** (`24,1741 + 32,227 + 35,00 + 0,00`) e exige que fechem com o **total
exibido** (`91,4011`), com tolerância de `0,0001` na quarta casa. A soma é feita **no roteiro, a
partir do texto da tela** — não é o produto se auto-verificando: `parcelasFechamComTotal = true`.

Capturas (mesma pasta, 1600 × 1000): `01-duas-colunas.png` (duas colunas, selo “Dados salvos”),
`02-estado-alteracoes-nao-salvas.png` (selo “Alterações não salvas”), `03-consulta-explicita.png`
(resultado com os 4 destaques, total e fronteira de preço), `04-resultado-anterior.png` (marca
“Resultado anterior” com o resultado preservado), `05-reconsulta-limpa-a-marca.png`,
`06-coluna-unica-preenchimento-novo.png` (coluna única, sem prévia, selo “Nada preenchido ainda”).
Dados brutos em `w2-qa.json`; saídas em `w2-qa-run.log`, `w2-tests.log`, `w2-tsc.log` (vazio = sem
erros) e `w2-next-build.log` (`*.log` é ignorado pelo `.gitignore:62`, então ficam só na pasta
local; `*.png` e `*.json` são versionáveis).

---

## 5. Testes de unidade e verificações estáticas

```
cd frontend && node --test tests/*.test.mjs
# tests 212 · pass 212 · fail 0 · skipped 0 · todo 0 · duration_ms 3.864,7   (TESTS_EXIT=0)
```

Casos do W2 (dentro dos dois arquivos do módulo):

| Caso | Arquivo | O que trava |
| --- | --- | --- |
| `W2-1` | `itemConfiguration.test.mjs` | a assinatura normaliza escala, separador decimal e ordem dos atributos (`0,9000` ≡ `0.9`; `2.0000` ≠ `2.5`) |
| `W2-2` | `itemConfiguration.test.mjs` | alteração não gravada é decidida **contra a linha de base**, não contra um booleano solto |
| `W2-3` | `itemConfiguration.test.mjs` | o estado de gravação tem **precedência declarada** (`read-only` → `saving` → `failure` → `dirty` → `saved` → `empty`), sem ambiguidade entre dois estados ao mesmo tempo |
| `W2-4` | `itemConfiguration.test.mjs` | a tela diz que **só os dados** são gravados (`SAVE_ONLY_DATA_NOTE`) e nomeia a **âncora** das regras (`COST_RULES_ANCHOR_LABEL`) |
| `W2-5` | `itemConfiguration.test.mjs` | a identidade do cabeçalho cai do **código** para o **nome** e depois para o **id** — sem inventar rótulo |
| `W2-6` | `itemConfiguration.test.mjs` | a chave da prévia muda com o **formulário**, com a **gravação** (`updated_at`) e com as **regras** de custo |
| `W2-7` | `itemConfigurationPreview.test.mjs` | a consulta é **ação explícita** e o resultado tem estado próprio (rótulo, dica, “não consultado” ≠ “anterior”) |
| `W2-8` | `itemConfigurationPreview.test.mjs` | **só** o contexto diferente marca “resultado anterior”: mesma chave não marca, chave `null` não marca |
| `W2-9` | `itemConfigurationPreview.test.mjs` | os destaques são **os mesmos totais do servidor**, sem nova aritmética (parcelas iguais a `previewTotalRows`) |
| `W2-10` | `itemConfigurationPreview.test.mjs` | o destaque repete a fronteira de custo contra preço (`PREVIEW_NOT_SALE_PRICE_NOTE`) — nenhuma linha promete preço ou margem |

| Verificação estática | Comando | Resultado |
| --- | --- | --- |
| Sintaxe do roteiro CDP | `node --check …/gpros-uxcomb1imp02-qa.mjs` | **OK** |
| Tipos | `npx tsc --noEmit` (`frontend/`) | **`TSC_EXIT=0`**, sem saída |
| Build de produção | `npx next build` (`frontend/`) | **`EXIT=0`**, `✓ Compiled successfully`, **0** erros e **0** avisos de código, **51 rotas**; `/configuracoes-comerciais/[id]` dinâmica (595 B / 158 kB) e `/configuracoes-comerciais/nova` estática (571 B / 158 kB). Único ruído do log: `Browserslist: caniuse-lite is outdated` — aviso de ambiente **pré-existente**, sem relação com o W2 |
| CSS (tokens) | conferência das 18 variáveis da seção `[19]` | todas definidas em `ui-kit.css` (`--sp-sm/md/lg`, `--r-sm/md`, `--bg-body`, `--border`, `--text-primary/secondary`, `--font-heading`, `--fs-xs/sm/lg/xl/2xl`, `--accent-light`, `--warning`, `--warning-bg`) |
| CSS (selos) | conferência das classes usadas pelo `configurationSaveState` | `badge-active`, `badge-suspended`, `badge-info`, `badge-danger`, `badge-inactive` **já existiam**; nenhum token de cor novo e nenhuma variante `config-save-state-*` inventada |
| Resíduos | `grep` por `TODO`/`FIXME`/`console.log`/`debugger` nos 4 arquivos do W2 | **0** ocorrências |

---

## 6. Defeitos, contenção e pendências

### 6.1 Defeitos encontrados e tratados nesta fase

Todos no **próprio roteiro de homologação** — nenhum defeito de comportamento do produto foi
encontrado nesta rodada.

| ID | Onde | Descrição | Tratamento |
| --- | --- | --- | --- |
| `D-W2-01` | roteiro CDP | O `V3` esperava o título `Identidade`; o produto (corretamente) renderiza **`Identificação`** | a expectativa passou a ser derivada da constante `IDENTITY_CARD_TITLE` importada do produto, não de string escrita à mão |
| `D-W2-02` | roteiro CDP | A conferência dos 6 labels da identificação comparava **conjunto**, então um label fora de ordem passaria | passou a comparar **a lista na ordem** (`IDENTITY_LABELS`), com divergência explícita no JSON |
| `D-W2-03` | roteiro CDP | O preenchimento novo usava o **primeiro** item configurável (item 6, com **2 versões ativas**) — o formulário nasce em somente leitura e o `V8` mediria a tela errada | seleção passou a exigir **`active_versions_count === 1`** (item 3) |
| `D-W2-04` | roteiro CDP | Assumia-se o formulário já na abertura de `/nova`; a aba padrão com rascunhos é **“Configurações salvas”** | o roteiro passou a clicar na aba **“Preencher nova”** e a esperar o formulário antes de medir |
| `D-W2-05` | evidência | O `w2-qa.json` registrava `status: null` numa prévia ainda **em voo** no instante do snapshot | `waitForSettledPreviews()` passou a esperar toda prévia ter status antes de fotografar o estado (as duas prévias ficam registradas como **200**) |

### 6.2 Contenção — o que **não** mudou

- `backend/`: **nenhum arquivo** tocado nesta fase (as entradas de `git status` em `backend/` são
  herdadas de entregas anteriores, não commitadas).
- Nenhuma **migration**, nenhum schema, nenhum seeder.
- Nenhuma **rota**, controller, request, service ou presenter novo; nenhum **campo novo** em
  payload; `frontend/services/itemConfigurationService.ts` **intocado**.
- Nenhuma **dependência**: `frontend/package.json` não recebeu alteração nesta fase.
- Nenhum **CSS fora da seção `[19]`**: o resto do `ui-kit.css` modificado no *working tree* é
  herdado de fases anteriores.
- O `<aside>` é **apresentacional**: não soma, não arredonda (além da formatação), não reavalia
  regra, não decide bloqueio — exibe o envelope de `POST …/preview`.
- O caminho de **gravação** não mudou: o `PUT` envia exatamente o mesmo payload de antes.
- Sem `commit`, `push`, `deploy` ou `migration` aplicada. A suíte de **backend** não foi executada
  porque nada de backend mudou nesta fase.

### 6.3 Pendências

| ID | Pendência | Impacto | Encaminhamento |
| --- | --- | --- | --- |
| `P-W2-01` | O wireframe `GRAF-UX-COM-B1-REV-01` **não foi localizado** no repositório (busca em `docs/` por `IMP-02`/`REV-01`): a proporção 788/420, o `sticky` e a ordem dos blocos foram decididos pelo **texto da SPEC** | médio (aceite de design) | validar a composição com o Gerente/design antes de congelar a onda; ajuste é só de CSS |
| `P-W2-02` | A “atualidade” da prévia é **client-side**: assinatura do formulário + `updated_at` + versão de regras **da sessão**. Regra alterada por **outro** usuário/sessão não marca o resultado | médio (confiança no número) | avaliar devolver a versão/`calculated_at` das regras no envelope e comparar com o servidor |
| `P-W2-03` | Não existe runner de teste de **componente** no frontend (herdado `P-W1-05`): os 10 casos do W2 são de funções puras (`lib/`) | médio | avaliar harness de componente antes de telas mais complexas |
| `P-W2-04` | *Working tree* com **307** entradas não commitadas (**268** delas `??`); o módulo comercial inteiro é `??` | alto (rastreabilidade) | separar o commit do W2; sugestão: `feat(commercial): workspace de dados e prévia na configuração do item (GRAF-UX-COM-B1-IMP-02 W2)` |
| `P-W2-05` | A navegação por **teclado** no *aside* (quantidade → “Consultar custo” → “Limpar”) não foi exercitada pelo roteiro (herdado `P-W1-04`) | baixo | rodada dedicada de teclado/acessibilidade |
| `P-W2-06` | O bloqueio `#preview-forbidden` (perfil **sem** `commercial.configurations,update`) não foi exercitado: o perfil da sessão tem `update = true` | baixo | rodada com perfil restrito para provar o aviso e a ausência do botão |
| `P-W2-07` | “Limpar” (`#preview-clear`, visível só depois de uma consulta) não tem verificação dedicada no roteiro; o comportamento é **local** (`setPreview(null)` + limpar erro/contexto), sem nova requisição | baixo | acrescentar asserção de que limpar não dispara `POST` |
| `P-W2-08` | Evidências `*.log` não são versionáveis (`.gitignore:62`) | baixo | manter `.json` + `.png` versionados e o `.log` como apoio local |

---

## 7. Declarações

1. A entrega é **somente frontend** e cobre **apenas** a onda **W2** (workspace de duas colunas com
   estado do preenchimento e consulta de custo explícita); **nenhuma** outra onda foi iniciada.
2. A tela **não calcula custo**: `POST …/preview` roda o motor, o painel exibe o envelope **como
   veio** e nenhum total é somado, nenhuma regra é reavaliada e nenhum bloqueio é reinterpretado na
   interface. A única aritmética no roteiro é a **conferência independente** das parcelas exibidas
   contra o total exibido (`91,4011`).
3. A consulta é **sob demanda e explícita**: **0** prévias ao abrir a tela, **0** ao digitar e
   **1 por clique** em “Consultar custo” (2 na sessão, ambas `200`).
4. O **estado do preenchimento** é decidido por **assinatura normalizada** contra a linha de base do
   último estado lido/gravado; digitar não grava (`gravacoesAoDigitar = 0`) e salvar não recalcula
   custo (dito na tela, em `SAVE_ONLY_DATA_NOTE`).
5. “**Resultado anterior**” é **marca**, não recálculo: o resultado permanece visível, o aviso tem
   `role="status"` e a reconsulta limpa a marca. Chave nula = “não consultado”, nunca
   “desatualizado”.
6. A homologação **não criou, alterou nem removeu nenhum dado**: o registro `#12` manteve o mesmo
   `updated_at` e `status`, e a lista de rascunhos do item 3 ficou idêntica antes/depois
   (`12, 11, 10, 9, 8, 1`); os únicos métodos não seguros foram o login e as duas prévias.
7. `node --test tests/*.test.mjs` → **212/212**, `tsc --noEmit` → **0**, `next build` → **0**
   (51 rotas) e o roteiro CDP → **APROVADO 11/11** no estado final do código. **Sem** commit, push,
   deploy ou migration; **backend intocado**.

