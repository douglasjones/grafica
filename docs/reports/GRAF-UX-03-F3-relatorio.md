# GRAF-UX-03 — F3 (ETAPA EM DUAS CAMADAS, SELETOR AGRUPADO POR PROCESSO E ACESSIBILIDADE)

## 0. Controle do documento

| Item | Valor |
| --- | --- |
| SPEC | `docs/reports/GRAF-UX-03-proposta-simplificacao.md` — §5.8 (F3), itens P-3.1…P-3.4, DP-05, CA-UX-12, CA-UX-13 |
| Fase | **F3** (F0, F1 e F2 já homologadas) |
| Escopo | reorganização do cartão da etapa em duas camadas, seletor de operação agrupado por processo produtivo, rótulos/unidades e acessibilidade dos recolhíveis |
| Fora de escopo | F4 (criação contextual, DP-06/DP-07/DP-08), backend, migrations, contratos de API |
| Situação | **CONCLUÍDO** — aguardando homologação. Sem commit, sem push, sem deploy |
| Data | 21/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

O MCP `codegraph` não estava disponível nesta sessão; a consulta foi feita pelo
CLI, registrando a contingência:

- `codegraph explore "TechnicalSheetOptions process_name productive operations options"` —
  confirmou que o presenter de opções já entrega `process_id`/`process_name`
  (`TechnicalSheetService.php:165-171`) e que `ProductiveProcessController::options`
  já existe. Conclusão: **nenhum endpoint novo** é necessário (DP-05 é extensão do
  seletor, não do backend).
- Leitura direta complementar (para o que o índice não cobre): `TechnicalSheetStageCard.tsx`,
  `TechnicalSheetVersionEditor.tsx`, `technicalSheetBlockerTargets.ts`,
  `SearchableSelect.tsx`, `styles/ui-kit.css`, `services/technicalSheetService.ts`.

### 0.2 Ambiente de homologação

| Item | Valor |
| --- | --- |
| Stack | `docker compose` de desenvolvimento (`gpros_grafica_dev_*`), `next dev --turbo` no container `frontend` |
| URL | `http://localhost:8090` (nginx → frontend 3000 / backend 9000) |
| Navegador | Chrome headless via CDP próprio, viewport **1600 × 1000** |
| Login | credenciais reais de desenvolvimento (`~/.config/gpros-grafica-core/core-credentials.json`) |
| Roteiro | `docs/reports/evidence/GRAF-UX-03/gpros-ux03-f3-qa.mjs` |
| Saída | `docs/reports/evidence/GRAF-UX-03/f3-qa.json` + capturas `22-…` a `29-…` |

### 0.3 Dados de homologação: o que foi lido, o que foi escrito

| Alvo | Uso | Escrita? |
| --- | --- | --- |
| Ficha `HML04B-407447` (id 28), **rascunho v7** | etapa completa: 1 recurso principal + 2 materiais | **nenhuma** |
| Ficha `HML04B-DIG-407447` (id 30), rascunho sem etapas | etapa recém-adicionada (`id === null`) | **nenhuma** |
| Ficha `HML04B-ADE-407447` (id 33), versão **ativa** | leitura (`is_editable = false`) | **nenhuma** |

- O roteiro **não envia POST/PUT/PATCH/DELETE**: `unexpectedWrites = 0` (o logger
  registra qualquer método diferente de `GET/OPTIONS` que não seja `auth/login`).
- As interações na tela (trocar a operação, digitar quantidade de material,
  recolher/expandir) alteram **apenas estado local** e são descartadas ao
  recarregar.
- A pendência usada no teste de foco na camada 2 é **injetada na resposta** do
  `GET /technical-sheets/28/versions/43` com `Fetch` do CDP (somente leitura no
  navegador); `Fetch.disable` é chamado ao final. Nenhum registro do banco muda.
- Nenhum dado de teste ficou no ambiente: nada foi criado, nada foi descartado.

## 1. Escopo entregue: requisito → implementação → prova

| Requisito (SPEC) | Implementação | Prova no navegador |
| --- | --- | --- |
| **P-3.3 / D-05 / CA-UX-12** — etapa em duas camadas | Camada 1 = “O que esta etapa faz”: operação, rótulo, preparação, custo fixo de preparação, execução por unidade e **recurso principal** (recurso + quantidade). Camada 2 = “Complementos desta etapa”. | `camadaUmSempreVisivel` (7 controles essenciais no DOM **sem nenhum clique**) e `onlyPrimaryResourceInLayer1` |
| **P-3.3** — camada 2 recolhida por padrão | `<button aria-expanded aria-controls>` + container renderizado sob demanda. Etapa completa abre recolhida. | `camadaDoisRecolhida` (0 campos de material e 0 de observações com o cartão fechado) |
| **P-3.3** — etapa nova e etapa com pendência abrem expandidas | `useState(() => blockers.length > 0 || stage.id === null)` no cartão | `novaEtapaExpandida` (etapa criada por “Adicionar etapa”) e `pendenciaAbreComplementos` |
| **P-3.3** — pendência da camada 2 abre a camada e foca o campo | `revealToken` por etapa (`BlockerTarget.stageKey` + `inComplements`) + retry de foco por quadro no editor | `resolverPendenciaFocaCampo` (foco em `stage-material-material-29`) |
| **P-3.3** — resumo no cabeçalho sem chamada nova | Resumo derivado do formulário: “preparação 30 min · 1 recurso · 2 materiais” | `camadaDoisRecolhida.summaryShowsCounters` |
| **DP-05 / P-3.2 / CA-UX-13** — seletor agrupado por processo produtivo | `SearchableSelect` com `group?: string` e `description?: string`; grupos na ordem de `options.operations`, cabeçalho `role="group"` + `aria-label` **não selecionável** | `dp05Agrupamento`: 8 operações em 5 grupos (1/1/1/1/4) idênticos aos processos da API |
| **P-3.2** — busca por nome **e** código preservada | Busca sem acento/caixa sobre `label` + `description` (código); normalização igual à do `DataGrid` | `buscaPreservada`: nome → mesmos resultados da API; código → 1; sem resultado → mensagem; limpar → 8 |
| **P-3.2** — seleção por teclado | Setas/Home/End/Enter/Escape, `aria-activedescendant`, rolagem mínima, foco de volta ao gatilho | `selecaoPorTeclado` |
| **P-3.3** — nada é perdido ao recolher | Estado controlado no editor; recolher só desmonta o DOM, não o formulário | `dadosPreservados` (7,5 digitado → recolhido → 7,5 de volta, “Salvar rascunho” habilitado) |
| **Acessibilidade (§3.9 / R-7)** | Alternador com `aria-expanded`/`aria-controls` e `min-height: 44px`; `role="group"` + `aria-labelledby` no painel; `fieldset/legend` nas conversões; rótulos `form-label`; hierarquia `h4`/`h5` | `tecladoAlterna` (Enter abre, Espaço fecha, Enter reabre; foco não sai do botão) e `ariaControlsPointsToContainer` |
| **Leitura não recolhe (CA-UX-10)** | Em versão ativa não há alternância: a camada 2 é estática e os campos ficam desabilitados | `leituraSemRecolher` |
| **P-3.4 (marcação)** | Material com bloco próprio: nome no título, resumo (“Por unidade produzida · 1,05 Metro quadrado (m²)”), quantidade/perda à vista e conversões em `fieldset` separado | `tecladoAlterna.blocks`/`conversions` + captura `23-…` |
| **Rótulos do checklist (P-2.4)** | `blockerFieldLabel` passou a cobrir `materials.*` e `resources.quantity`, `notes` (antes caíam em “Campo da versão”) | `pendenciaAbreComplementos.checklistHasResolveButton` (“Ir para o campo Material consumido”) |


## 2. Mudanças por arquivo

### 2.1 `frontend/app/(main)/fichas-tecnicas/TechnicalSheetStageCard.tsx` (784 → 1.295 linhas)

Reescrita do cartão em duas camadas, sem componente de acordeão novo:

- **Camada 1 (“O que esta etapa faz”)** — operação (seletor agrupado), rótulo,
  preparação (min), custo fixo de preparação (R$), execução por unidade (min) e
  recurso principal (recurso + quantidade). Quando não existe principal, a
  camada 1 explica a consequência (“a etapa fica pendente para cálculo”) e
  oferece `+ Definir recurso principal` (`#stage-add-primary-resource-…`), que
  mantém a exclusividade de INV-08.
- **Camada 2 (“Complementos desta etapa”)** — comportamento (paralelo /
  terceirizado), terceirização (fornecedor, custo, base), recursos adicionais,
  materiais consumidos e observações. Agrupada em `.stage-block` com título
  próprio e resumo (`2 materiais`, `0 recursos`).
- **Bloco de materiais (P-3.4)** — cada material virou um bloco com nome no
  título, resumo de consumo e unidade por extenso; quantidade/perda no primeiro
  `form-grid` e as conversões (fator do material / fator do lote base) em um
  `<fieldset>` “Conversões de unidade”, com as mesmas regras de dimensão de
  R-05/DA-07 (nenhum campo removido).
- **Resumo do cabeçalho** — `preparação 30 min · 1 recurso · 2 materiais`
  (acrescenta `terceirizada` e `em paralelo` quando marcados), derivado do
  formulário: **nenhuma chamada nova**.
- **Pendências da etapa** — `.stage-blockers` lista o que falta para a etapa
  ser calculável, reaproveitando `blocker.message` do backend (a interface não
  recalcula nada — 04.C).
- **IDs preservados** — `stage-card-`, `stage-operation-`, `stage-label-`,
  `stage-setup-time-`, `stage-setup-cost-`, `stage-run-time-`,
  `stage-resource-`, `stage-resource-qty-`, `stage-material-`,
  `stage-material-factor-`, `stage-material-base-factor-`, `stage-notes-`,
  `stage-add-*`: os alvos de foco do F2 continuam válidos.
- **Estado novo** `operationName`/`operationIsActive` em `StageFormState` —
  espelho de leitura do vínculo salvo; um vínculo com operação inativa continua
  legível no campo (aparece no grupo “Vínculo atual”) em vez de virar campo
  vazio. Não vai ao payload (`toPayload` continua enviando só o id).

### 2.2 `frontend/app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx` (1.321 → 1.412 linhas)

- `buildFormState` e `addStage` preenchem `operationName`/`operationIsActive`
  (form **e** snapshot, para `isDirty` continuar confiável).
- `blockersByStageKey`: pendências por etapa a partir do `path`
  (`stages.{i}.…`), passadas ao cartão — sem chamada nova.
- `stageRevealTokens` + `revealComplements(target)`: quando o alvo tem
  `inComplements`, o cartão abre a camada 2 **antes** do foco (nunca fecha o que
  o usuário abriu). Tokens zerados na troca de versão.
- Efeito de foco passou a **retentar por quadro** (até 24 quadros) e só aceita o
  alvo quando `complementsReady(target)` — evita “focar o cartão” e desistir
  quando o campo está na camada 2 recém-aberta.
- `complementsReady` (helper de módulo) lê `aria-expanded` do alternador; em
  leitura não há alternador, logo o alvo já está pronto.

### 2.3 `frontend/app/(main)/fichas-tecnicas/technicalSheetBlockerTargets.ts` (187 → 215 linhas)

- `BlockerTarget` ganhou `stageKey?: string` e `inComplements?: boolean`
  (aditivos, documentados) e os `return` de etapa passaram por um helper
  `insideStage(ids, inComplements)`. Recursos, materiais e terceirização são
  marcados como camada 2; operação/tempos/rótulo ficam na camada 1.
- `notes` passou a ter alvo (`stage-notes-…`).
- `FIELD_LABELS` cobriu `materials.material_id`, `materials.quantity`,
  `materials.unit`, `materials.waste_percent`, `materials.material_unit_factor`,
  `materials.base_unit_factor` e `resources.quantity` — antes esses `path`
  exibiam “Campo da versão” no checklist.

### 2.4 `frontend/components/ui/SearchableSelect.tsx` (312 → 341 linhas) e `.module.css` (101 → 164 linhas)

Extensão **aditiva e retrocompatível** (o componente só é usado nesta tela,
verificado por busca no `frontend`):

- `SearchableSelectOption` ganhou `group?: string` e `description?: string`;
  sem esses campos a lista continua plana, como antes.
- Props novas opcionais: `searchPlaceholder`, `emptyMessage`.
- Lista renderiza `role="group"` + `aria-label` por processo e cabeçalho
  `aria-hidden` (não é opção — não entra na contagem nem na navegação).
- Busca sem acento/caixa sobre rótulo **e** código (mesma normalização do
  `DataGrid`), reposicionando o destaque na primeira opção do resultado.
- Teclado: `ArrowDown`/`ArrowUp`/`Home`/`End`/`Enter`/`Escape`,
  `aria-activedescendant`, `aria-autocomplete="list"`, `role="combobox"`,
  `aria-selected` por opção, `scrollIntoView({ block: 'nearest' })` e retorno de
  foco ao gatilho ao fechar.
- Correção de contraste: `itemSelected:hover` mantém o azul (antes o hover
  deixava texto branco em fundo cinza).

### 2.5 `frontend/styles/ui-kit.css` (+137 linhas)

Nova seção **[11.1] Stage card — etapa da ficha técnica**, seguindo a regra do
próprio arquivo (“estender, não duplicar”): `.stage-card-*`, `.stage-layer-*`,
`.stage-primary-resource`, `.stage-blockers*`, `.stage-complements*`,
`.stage-block*`, `.stage-conversions*`, `.stage-checkboxes`, com breakpoints em
1024 px e 640 px. Nenhum tema, biblioteca ou sistema visual paralelo.


## 3. Roteiro CDP — 11 verificações em navegador real

`gpros-ux03-f3-qa.mjs` (Chrome headless, login real, 1600 × 1000). Cada
verificação tem asserções booleanas; o resumo do próprio roteiro reprova o passo
quando alguma delas falha.

| # | Verificação | O que é provado | Resultado |
| --- | --- | --- | --- |
| 1 | `camadaUmSempreVisivel` | 7 controles essenciais no DOM **sem clique**: operação (botão do seletor), rótulo, preparação, custo fixo, execução, recurso principal e quantidade; título “O que esta etapa faz — o essencial para o cálculo” | ✅ |
| 2 | `camadaDoisRecolhida` | Alternador é `<button>` com `aria-expanded="false"`, `aria-controls="stage-complements-stage-26"`; **0** campos de material e **0** de observações; resumo “preparação 30 min · 1 recurso · 2 materiais” | ✅ |
| 3 | `tecladoAlterna` | `Enter` abre (2 materiais, conversões, observações), `Espaço` fecha (0 materiais), `Enter` reabre; foco permanece no alternador; `aria-controls` = id do container | ✅ |
| 4 | `dp05Agrupamento` | 8 operações em **5 grupos** idênticos aos processos da API (1/1/1/1/4); cabeçalhos em caixa alta e não selecionáveis (soma dos grupos = total de opções); código como metadado à direita | ✅ |
| 5 | `buscaPreservada` | Nome “494329” → 1 resultado (igual à API) e só o grupo correspondente; código “OP1494329” → 1; “zzzz-inexistente” → 0 com “Nenhuma operação encontrada”; limpar → 8 | ✅ |
| 6 | `selecaoPorTeclado` | Destaque inicial na opção selecionada, `ArrowDown` move e `aria-activedescendant` acompanha; `Enter` escolhe, fecha o menu e o gatilho mostra nome + código; `Escape` fecha sem trocar | ✅ |
| 7 | `dadosPreservados` | Quantidade “7,5” digitada na camada 2 → recolher (0 inputs) → expandir → “7,5” de volta e “Salvar rascunho” habilitado | ✅ |
| 8 | `novaEtapaExpandida` | “Adicionar etapa” cria cartão já expandido (`aria-expanded="true"`), com camada 1 e `+ Definir recurso principal`; resumo “preparação não declarada · sem recurso · sem material” | ✅ |
| 9 | `pendenciaAbreComplementos` | Pendência injetada na resposta: cartão abre expandido e o painel lista “O que falta para esta etapa ser calculável” com a mensagem do backend | ✅ |
| 10 | `resolverPendenciaFocaCampo` | Cartão recolhido → “Ir para o campo Material consumido” → abre a camada 2 e o foco cai em `stage-material-material-29` | ✅ |
| 11 | `leituraSemRecolher` | Versão ativa: **sem** alternador, título estático “Complementos desta etapa”, material e observações visíveis, campos desabilitados, **sem** ação de salvar | ✅ |

**Resumo:** 11/11 verificações aprovadas (42 asserções booleanas; 41 de veredito,
todas verdadeiras — `primaryResourceDisabled` é descritivo e vale `false` no
rascunho editável), `consoleErrors = 0`, `apiErrors = 0`,
`unexpectedWrites = 0`.

## 4. Evidências

Em `docs/reports/evidence/GRAF-UX-03/`:

| Arquivo | Conteúdo |
| --- | --- |
| `gpros-ux03-f3-qa.mjs` | roteiro CDP (1.018 linhas), reproduzível com `node …` |
| `f3-qa.json` | resultado completo: login, descoberta, 11 verificações, injeção, erros e escritas |
| `22-f3-camada-1-visivel-camada-2-recolhida.png` | etapa com a camada 1 à vista e “Complementos desta etapa” fechado |
| `23-f3-complementos-abertos-por-teclado.png` | camada 2 aberta por teclado, com materiais, conversões e observações |
| `24-f3-operacoes-agrupadas-por-processo.png` | seletor aberto: cabeçalhos por processo + código como metadado |
| `25-f3-dados-preservados-apos-recolher.png` | “7,5” mantido após recolher/expandir, com “Salvar rascunho” habilitado |
| `26-f3-etapa-nova-abre-expandida.png` | etapa recém-adicionada já expandida e com CTA de recurso principal |
| `27-f3-pendencia-abre-complementos.png` | cartão aberto por pendência + painel “o que falta” |
| `28-f3-pendencia-foca-campo-na-camada-2.png` | foco no material da camada 2 após “Ir para o campo” |
| `29-f3-versao-ativa-leitura-complementos-visiveis.png` | versão ativa: complementos visíveis, sem alternância e sem salvar |


## 5. Verificação técnica

| Gate | Resultado |
| --- | --- |
| `npx tsc --noEmit` (`frontend/`) | **exit 0**, sem saída |
| `npx next build` (`frontend/`) | **exit 0** — “✓ Compiled successfully”, 40 páginas geradas, **49 rotas**; `/fichas-tecnicas/[id]` com 22 kB |
| Lint | o repositório não possui `.eslintrc` (o comando `next lint` abre prompt interativo); o gate efetivo é o mesmo das fases anteriores: `tsc` + build. O build executou a fase “Linting and checking validity of types” sem erros |
| API/console no navegador | `consoleErrors = 0`, `apiErrors = 0` nas 11 verificações |
| Escritas no ambiente | `unexpectedWrites = 0` (nenhum POST/PUT/DELETE além de `auth/login`) |
| Regressão F2 | `gpros-ux03-f2-qa.mjs` reexecutado após o F3: 12 verificações, `consoleErrors = 0`, `apiErrors = 0`, `cleanup = {created:false}` (nada criado nem descartado) |
| Regra de negócio no cliente | nenhuma: `calculation_blockers` continua vindo de `TechnicalSheetReadinessService`; a tela só lê `path`/`message` |
| Endpoints/chamadas novas | nenhuma — os grupos usam `process_name` que já vinha em `options.operations`; o resumo do cabeçalho é derivado do formulário |

## 6. Decisões, limitações e pendências

**Decisões**

1. **Sem acordeão novo.** A camada 2 é um `<button aria-expanded/aria-controls>`
   dentro do `form-card` existente, com classes acrescentadas ao `ui-kit.css`
   (regra do próprio arquivo: estender, não duplicar).
2. **Recolher não desmonta dados.** O estado do formulário continua no editor;
   recolher apenas remove os campos do DOM. O teste 7 prova que o valor volta.
3. **Agrupamento é apresentação.** `group` é um campo opcional da opção; nada
   muda no valor gravado (`productive_operation_id`) nem no payload.
4. **Pendência injetada, não gravada.** Para provar o foco na camada 2 sem
   poluir a base, a pendência foi injetada apenas na resposta do navegador
   (`Fetch` do CDP) e removida com `Fetch.disable`.
5. **Vínculo antigo permanece legível.** `operationName`/`operationIsActive`
   entraram no estado só para exibição (grupo “Vínculo atual”), cobrindo o caso
   de operação inativa que deixa de vir em `options.operations`.
6. **Retry de foco em vez de “focar o cartão”.** O efeito de foco tenta por até
   24 quadros e só aceita o alvo quando a camada 2 está aberta, o que mantém o
   comportamento do F2 (checklist navegável) válido para os novos campos.
7. **Seleção sem “limpar”.** O `SearchableSelect` não oferece voltar ao vazio:
   operação é obrigatória (desfazer = remover a etapa) e, para recurso/material,
   o caminho equivalente continua sendo remover a linha (lixeira), que o payload
   já filtrava quando o vínculo estava vazio. Nenhum campo foi removido; a ação
   “Limpar seleção” fica como refinamento opcional para o F4.

**Limitações conhecidas**

1. **Base pequena (8 operações).** O critério “≤ 2 digitações entre 60
   operações” (CA-UX-13) foi provado por equivalência funcional (busca por nome
   e por código devolvendo exatamente o subconjunto da API), não com 60
   operações — a base de desenvolvimento tem 8. O agrupamento e a busca não
   dependem do tamanho da lista.
2. **Operação inativa** não pôde ser exercitada com dado real (não há operação
   inativa vinculada a rascunho na base); o caminho existe e é derivado de
   `operation_is_active`, mas ficou sem prova em navegador.
3. **Alvos de toque:** o alternador da camada 2 tem 44 px de altura; os botões
   de ícone (mover/remover) seguem o padrão de 32 px já usado na tela e **não**
   foram alterados nesta fase — fica registrado para o F4, junto com os atalhos
   contextuais.
4. **`.stage-card-label`** aparece no cabeçalho somente quando a etapa tem
   rótulo próprio; sem rótulo, o título fica “Etapa N” e o resumo carrega o
   contexto.
5. **A raia do lote (F2) não foi tocada** — o F3 não mexe em lote, unidades nem
   fator comercial; a regressão do F2 confirma isso.

**Pendências para o F4 (não iniciado)**

- `+ Criar operação` dentro do seletor, `+ Criar recurso`/`+ Criar material` na
  etapa, `+ Novo processo` (DP-06/DP-07) — dependem do seletor agrupado entregue
  aqui.
- Revisão de alvos de toque dos botões de ícone do cartão.
- Nomenclatura única “Operações e acabamentos” (DP-08) e migration de rótulo.

## 7. Classificação

**CONCLUÍDO** — F3 entregue e homologada em navegador real, com 11/11
verificações aprovadas, sem erro de console/API, sem escrita no ambiente,
`tsc` e build verdes e regressão do F2 confirmada.

Aguardando **homologação do usuário**. Não houve commit, push ou deploy, e o
**F4 não foi iniciado**.

