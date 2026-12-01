# SPEC GRAF-COM-B1-F7-H3 — Prévia de custo do item comercial (`CB1-E07`)

**Relatório de entrega — frontend do Comercial B1**

| Campo | Valor |
| --- | --- |
| SPEC | `GRAF-COM-B1-F7-H3` — `CB1-E07`, prévia de custo da configuração de item |
| Contrato de origem | `GRAF-COM-B1-ARQ-02` §5.4 (`POST /api/v1/commercial/configurations/{id}/preview`) |
| Natureza da fase | **Frontend apenas** (`frontend/`): nenhum arquivo de `backend/` alterado |
| Veredito | **CONCLUÍDO** — 17/17 testes unitários, 7/7 verificações e 53 asserções de navegador, `tsc` e `next build` limpos |
| Data | 17 de Novembro de 2026 |
| Commit / push / deploy | **não executados** (proibidos pela fase) |
| Migration / dependência nova | **nenhuma** |
| B2 / FE-02 refeito | **não** — B2 não iniciado, FE-02 preservado |

---

## §0 Veredito

A `CB1-E07` está implementada no frontend do Comercial: a tela de configuração de item
(`/configuracoes-comerciais/[id]`) passou a exibir o painel **“Prévia de custo”**, que chama
`POST /api/v1/commercial/configurations/{id}/preview` e renderiza o envelope do motor **sem
calcular nada**. O painel é um espelho: nenhum total é somado, nenhuma regra é reavaliada,
nenhum bloqueio é reinterpretado e nenhum campo monetário fora do envelope de custo é
publicado.

O que foi provado:

- **núcleo puro** (`lib/itemConfigurationPreview.ts`) — 17 testes / `node --test`, sem
  dependência nova, cobrindo leitura com lista fechada de chaves, bloqueios, `422 cost.blocked`,
  `409 version.not_active`, `403`/`404`, validação local da quantidade espelhando
  `PreviewItemCostRequest`, default do lote base e formatação de apresentação;
- **navegador real** (Chrome headless + CDP, login de verdade) — 7 verificações e 53 asserções,
  com o caminho feliz validado contra o **mesmo envelope lido da API** (não contra valor escrito
  à mão), 4 chamadas `POST .../preview`, `unexpectedWrites = []` e `consoleErrors = []`;
- **gates** — `npx tsc --noEmit` exit 0 (duas vezes), `npm run build` exit 0 com **50 rotas**.

Uma correção de produto nasceu da própria homologação em DEV: o rótulo da quantidade anunciava
o **código** cru da unidade (`thousand`) antes da primeira resposta e passou a anunciar a
unidade base só depois que o motor rotula (`Milheiro`) — registrado como **`F7-H3-D1`** no §6.

---

## §1 O que a fase entregou

### §1.1 Arquivos de produto

| Arquivo | Linhas | Situação |
| --- | --- | --- |
| `frontend/lib/itemConfigurationPreview.ts` | 555 | **novo** — núcleo puro do painel |
| `frontend/app/(main)/configuracoes-comerciais/ItemConfigurationPreviewPanel.tsx` | 482 | **novo** — painel |
| `frontend/app/(main)/configuracoes-comerciais/ItemConfigurationWorkspace.tsx` | +7 | import do painel e montagem acima de `ItemCostRulesSection` |
| `frontend/services/itemConfigurationService.ts` | +29 | `import` do leitor e método `previewItemCost` (`CB1-E07`) |
| `frontend/package.json` | +1 | script `test:item-configuration-preview` |

O painel é montado com `canPreview={permissions.update}`: a rota `POST /{id}/preview` é
protegida por `module.permission:commercial.configurations,update`
(`backend/app/Modules/Commercial/Routes/api.php:143-145`), então a tela **não oferece** o botão
a quem não pode alterar a configuração — o `403` do middleware não é provocado de propósito.

### §1.2 Arquivos de prova

| Arquivo | Conteúdo |
| --- | --- |
| `frontend/tests/itemConfigurationPreview.test.mjs` | 427 linhas, **17 testes** |
| `docs/reports/evidence/GRAF-COM-B1-F7-H3/gpros-f7h3-qa.mjs` | 27.412 bytes — roteiro CDP V1…V7 |
| `docs/reports/evidence/GRAF-COM-B1-F7-H3/f7h3-qa.json` | resultado estruturado (asserções, envelope, chamadas) |
| `docs/reports/evidence/GRAF-COM-B1-F7-H3/01-…06-*.png` | 6 capturas (1600 × 1000) |
| `docs/reports/evidence/GRAF-COM-B1-F7-H3/f7h3-qa-run.log`, `f7h3-qa-run2.log` | as duas execuções (pré e pós-`build`) — `*.log` é ignorado pelo repositório, ficam na pasta local |

---

## §2 Contrato consumido

### §2.1 Rota e permissão

| Item | Valor |
| --- | --- |
| Rota | `POST /api/v1/commercial/configurations/{id}/preview` |
| Corpo | `{ "quantity": "<decimal com até 4 casas>" }` |
| Permissão | `commercial.configurations,update` |
| Efeito | **somente leitura** — não grava, não cria snapshot, não altera a versão pinada |

### §2.2 Envelope real medido em DEV (configuração 1)

Leitura direta da API (`GET /commercial/configurations/1` + `POST .../preview`) no mesmo
ambiente do roteiro:

| Campo | Valor observado |
| --- | --- |
| ficha / versão | ficha **30** (`HML04B-DIG-407447`), versão **35** = `v1`, `active` |
| `technical_sheet.base_quantity` / `base_unit` | `1.0000` / `thousand` |
| `result.base_unit_label` | `Milheiro` |
| `result.quantity` | `1.0000` (= 1 Milheiro, a unidade base) |
| `result.totals` | `materials 24.1741` · `time 64.2937` · `setup 35.0000` (`setup_stage 35.0000`, `setup_resource 0.0000`) · `outsourced 0.0000` · `total 123.4678` · `unit_cost 123.467767` |
| `result.stages` | 1 etapa |
| `composition.applied_rules` / `substitutions` | vazios nesta configuração |
| `composition.measures` | vazio (item sem largura/altura) |
| `blockers` / `ready` | `[]` / `true` |

O envelope tem 21 chaves em `result`; o painel publica **17** (as que o contrato da prévia
descreve) e **descarta** `applied_rules`, `rule_substitutions`, `composition_hash` e `cost_hash`
do nível do resultado — a lista de chaves é fechada de propósito (§5.4, §7.3).


---

## §3 Decisões de implementação

1. **Passthrough puro.** Nenhum cálculo no cliente. `readCostPreview` devolve `ready`,
   `status`, `blockers`, `result` e `composition`; os totais chegam prontos do servidor e são
   apenas formatados. O painel não soma etapas, não deriva `unit_cost` e não recalcula
   quantidade comercial — `commercial_quantity` e o fator são exibidos como vieram.
2. **Sem preço, por construção.** `price`, `margin` e `discount` não existem nos tipos, e a
   leitura por lista fechada descarta chave desconhecida: um campo novo no corpo **não**
   aparece na tela por acidente (§7.3). O teste pendura `price`/`margin`/`discount` no fixture
   (`result` **e** dentro de cada etapa) e prova que não sobrevivem; a nota fixa do painel
   afirma que a prévia é de custo e que precificação é outra operação.
3. **Bloqueio é causa, não resumo** (`T-HM-03`, `P-B1-03`). O `422 cost.blocked` chega **como
   erro** e é exibido com `code`, `message` e o caminho **como o motor enviou** — nada é
   traduzido. O `409 version.not_active` explica a versão pinada e orienta sem prometer
   correção automática (“a prévia não altera a configuração”).
4. **Quantidade inicial = lote base.** `defaultPreviewQuantity` usa
   `configuration.technical_sheet.base_quantity` normalizado (`'1.0000'` → `'1'`). Sem versão
   pinada o campo nasce vazio: a tela não escolhe número por conta própria.
5. **Validação local espelha o `Request`.** `previewQuantityFromInput` aceita a vírgula
   decimal do teclado pt-BR, exige `/^\d{1,10}(\.\d{1,4})?$/` e `> 0`, com as mesmas mensagens
   de `PreviewItemCostRequest` — e **nenhuma** requisição é disparada quando a entrada é
   inválida (V3).
6. **Apresentação, não aritmética.** `formatPreviewMoney` usa a mesma máscara da tela da ficha
   técnica (`formatTechnicalSheetMoney`, 2–4 casas, C7) e `formatPreviewQuantity` usa 0–6
   casas. `decimalToInput` é duplicado de `lib/itemConfiguration.ts` **de propósito**: o módulo
   fica sem dependência de runtime para rodar em `node --test` (mesma razão de
   `lib/itemCostRule.ts`), e a única importação que resta é `import type`, apagada pelo Node.
7. **Troca de configuração invalida o resultado.** Um custo de A exibido sobre B seria pior do
   que nenhum custo: o efeito zera prévia, erro e mensagem de validação.
8. **`DataGrid` obrigatório.** A tabela de etapas usa `components/ui/DataGrid` com
   `rowKey`/`showToolbar={false}`/`paginate`/`initialPageSize={10}`/`emptyMessage` — nenhuma
   `<table>` ad hoc.

---

## §4 Testes unitários (núcleo puro)

**Comando:** `npm run test:item-configuration-preview`
(→ `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/itemConfigurationPreview.test.mjs`)

**Resultado:** `# tests 17 · # pass 17 · # fail 0` — **`TEST_RC=0`** (log em `/tmp/f7h3_test.log`).

| # | Teste | O que prova |
| --- | --- | --- |
| 1 | `readCostPreview publica o envelope de §5.4 e descarta chave fora do contrato` | lista fechada; `price`/`margin`/`discount` não sobrevivem (nem na etapa) |
| 2 | `readCostPreview lê o bloco composition` | regras aplicadas, substituições e medidas |
| 3 | `readCostPreview recusa corpo sem ready booleano e aceita result: null` | corpo inválido vira `null` (o serviço lança) e `ready: false` é válido |
| 4 | `readPreviewBlockers exige code+message e preserva o caminho` | bloqueio sem `code`/`message` é descartado; `path`/`stage_sequence` preservados |
| 5 | `describePreviewError interpreta o 422 cost.blocked` | `code`, `status` 422 e bloqueios de `errors.calculation_blockers` |
| 6 | `describePreviewError interpreta o 409 version.not_active` | código e mensagem do contrato |
| 7 | `describePreviewError marca 403 e 404 sem inventar bloqueio` | `forbidden`/`not_found` sem pendência fabricada |
| 8 | `describePreviewError cai no texto padrão sem resposta HTTP` | falha de rede não vira erro de negócio |
| 9 | `previewQuantityFromInput espelha as regras de PreviewItemCostRequest` | vírgula pt-BR, casas, `> 0`, vazio |
| 10 | `PREVIEW_QUANTITY_PATTERN é o mesmo formato aceito pelo servidor` | regex idêntica à do `Request` |
| 11 | `defaultPreviewQuantity usa o lote base da versão pinada` | default e ausência de versão |
| 12 | `previewTotalRows segue a ordem do contrato e não soma nada` | ordem das linhas de total, sem aritmética |
| 13 | `formatPreviewMoney e formatPreviewQuantity são só apresentação` | 2–4 e 0–6 casas, `—` para ausente |
| 14 | `previewQuantityWithUnit usa o rótulo do servidor quando existe` | rótulo do motor no texto |
| 15 | `previewAppliedRuleLabel, previewSubstitutionLabel e previewMeasuresLabel` | rótulos de composição |
| 16 | `formatPreviewInstant trata calculated_at e valor inválido` | data local pt-BR / `—` |
| 17 | `os textos fixos do painel não prometem preço` | `PREVIEW_*_NOTE` sem promessa de preço/margem |


---

## §5 Homologação em navegador (CDP)

**Roteiro:** `docs/reports/evidence/GRAF-COM-B1-F7-H3/gpros-f7h3-qa.mjs`
(Node 22 + Chrome headless, CDP na porta 9351, viewport 1600 × 1000, **login real**).

**Ambiente:** DEV em `http://localhost:8090` (`/login` 200, `/api/v1/health` 200),
ficha 30 / versão 35 / configuração 1.

**Resultado:** `verificações: 7/7 · asserções: 53` — exit 0. Executado **duas vezes**: antes
(`f7h3-qa-run.log`) e depois do `next build` (`f7h3-qa-run2.log`), com o mesmo resultado; o
`build` não quebrou o servidor de DEV (reconferido por `curl`: `login=200 health=200`).

| Verificação | Asserções | Resultado |
| --- | --- | --- |
| **V1** painel montado, sem chamar o motor | 12 | ok |
| **V2** clique real → motor real → envelope exibido | 17 | ok |
| **V3** quantidade inválida recusada na tela, sem requisição | 3 | ok |
| **V4** `422 cost.blocked` com código e caminho | 8 | ok |
| **V5** `409 version.not_active` sem prometer correção | 5 | ok |
| **V6** `403` explicitando a habilidade exigida | 4 | ok |
| **V7** nenhuma escrita, nenhuma chamada inesperada | 4 | ok |

### §5.1 V1 — estado ocioso

`#configuration-cost-preview` presente com título **“Prévia de custo”**, nota de somente
leitura, selo **`v1`** da versão pinada, rótulo `Quantidade a produzir (unidade base)`
(ver §6, `F7-H3-D1`), quantidade inicial **`1`** (lote base), botão **“Calcular prévia”**,
**sem** `#preview-ready`, **sem** `#preview-error`, **sem** botão “Limpar” ocioso e com a nota
fixa de ausência de preço.

### §5.2 V2 — caminho feliz contra a API, não contra valor escrito à mão

O roteiro busca o envelope **direto da API** e compara a tela com ele: `1` chamada de prévia,
`#preview-ready` visível, sem alerta de erro, `v1 · Ativa`, `Ficha 30 · versão 35`,
`1 Milheiro`, **Total `123,4678`**, **Custo unitário `123,4678`**, `Materiais 24,1741`,
`Preparação 35,00`, **1 linha** em `#preview-stages tbody tr` (1 etapa no servidor), medidas
`— × — m · área — m²` (o item não tem medidas), nota “Calculado pelo servidor em 17/11/2026,
17:35. Nenhum valor desta prévia foi gravado na configuração.”, `#preview-clear` disponível e o
rótulo do campo **promovido** para `Quantidade a produzir (Milheiro)` — exatamente o
`base_unit_label` do motor.

### §5.3 V3 — validação local, zero requisição

Campo vazio → `#preview-quantity-error` = “Informe a quantidade a produzir.”; `previewCalls`
**não** incrementa e o resultado anterior é descartado.

### §5.4 V4 — `422 cost.blocked`

Resposta injetada por `Fetch.fulfillRequest` (o DEV não produz esse `422` sem escrita):
`#preview-error` visível, **`cost.blocked`** em `#preview-error-code`, `· HTTP 422` no alerta,
**1** pendência com `material.zero_cost` e caminho `stages.0.materials.0.material_id`, mensagem
do motor preservada e **sem** seção de totais.

### §5.5 V5 — `409 version.not_active`

Código `version.not_active`, `· HTTP 409` e a orientação “A versão pinada desta configuração não
está mais ativa. Ative a versão ou pine outra na ficha técnica — a prévia não altera a
configuração.” — sem inventar pendência do motor e sem totais.

### §5.6 V6 — `403`

Código `authorization.forbidden`, `· HTTP 403` e a habilidade citada na mensagem
(`commercial.configurations`) — o painel nunca esconde o código do servidor.

### §5.7 V7 — higiene

`nonSafeRequests` = **5**: `POST /auth/login` + **4** `POST .../configurations/1/preview`
(V2 real; V4/V5/V6 injetados no navegador). `unexpectedWrites = []`, `consoleErrors = []` e
nenhuma API `4xx` inesperada.

### §5.8 Capturas

`01-f7h3-idle.png` · `02-f7h3-ready.png` · `03-f7h3-validacao.png` · `04-f7h3-bloqueado.png` ·
`05-f7h3-versao-inativa.png` · `06-f7h3-sem-permissao.png`.


---

## §6 Defeitos encontrados e corrigidos

### `F7-H3-D1` — o rótulo da quantidade anunciava o **código** da unidade

O painel usava `result?.base_unit_label ?? pinnedSheet?.base_unit`, e a versão pinada guarda
apenas o **código** (`thousand`): antes da primeira resposta o campo exibia
`Quantidade a produzir (thousand)`. Duas saídas — inventar um mapa código→rótulo na tela
(vocabulário paralelo ao do servidor) ou não anunciar rótulo nenhum até o motor rotular.
Escolhida a segunda: antes da resposta o campo anuncia `(unidade base)`; a partir dela, o
rótulo é o **`base_unit_label` do motor** (`Milheiro`). Quem expôs o problema foi a homologação
em DEV — o teste unitário não podia vê-lo, porque o fixture já traz o rótulo.

**Prova:** V1 passou a exigir `Quantidade a produzir (unidade base)` **e** a recusar
`(thousand)`; V2 passou a exigir `Quantidade a produzir (Milheiro)` derivado de
`envelopeFromApi.result.base_unit_label`. As duas asserções passam nas duas execuções.

### Defeitos do próprio roteiro (corrigidos, não são de produto)

- corrida de compilação de rota em `next dev`: passou a haver espera explícita de hidratação
  (`__reactProps`/`onChange` em `#email`) antes do login e `waitHydrated('#preview-submit')`
  antes de ler o estado ocioso;
- leitura do estado ocioso em **um único round-trip** (`PANEL_STATE`), para não fotografar o DOM
  no meio de um re-render do React;
- saída do processo redirecionada para arquivo (`f7h3-qa-run.log`), por instabilidade do
  terminal integrado.

---

## §7 Pendências e observações

| ID | Assunto | Situação |
| --- | --- | --- |
| `F7-H3-P01` | `unit_cost` `123.467767` é exibido como `123,4678`: é a máscara de dinheiro do C7 (2–4 casas), **a mesma** da tela da ficha técnica (`formatTechnicalSheetMoney`). Nenhum valor é recalculado; a 6ª casa do motor não é mostrada. | decisão de apresentação herdada do 04.C1; revisar só se o Gerente quiser precisão de 6 casas no unitário |
| `F7-H3-P02` | `#preview-applied-rules` e `#preview-substitutions` **não** foram exercitados no navegador: a configuração 1 do DEV não tem regra aplicada nem substituição (`composition.applied_rules = []`, `substitutions = []`). A formatação está coberta pelos testes 15 e 12. | pendente de configuração com regra ativa em DEV |
| `F7-H3-P03` | `measures` vazio nessa configuração → `— × — m · área — m²`; o caminho com medidas reais não foi visto no navegador. | idem, depende do item ter largura/altura |
| `F7-H3-P04` | Sem `ESLint` configurado no repositório (não existe `.eslintrc*` em `frontend/`; `npx eslint` responde “couldn't find a configuration file”). Gate de estilo coberto por `tsc --noEmit` + `next build`. | estrutural (pré-existente) |
| `F7-H3-P05` | Árvore com **290** entradas não commitadas (`git status --porcelain`), herdadas das fases F1…F7 anteriores + esta. O commit do F7-H3 precisa ser separado. | ação do Gerente |

---

## §8 Não escopo (respeitado)

- **B2 não iniciado**; nenhuma tela nova além do painel no workspace existente;
- **FE-02 não refeito**: `ItemCostRulesSection` e `lib/itemCostRule.ts` intactos nesta fase;
- nenhuma regra de negócio alterada, nenhum cálculo novo, nenhum preço/margem/desconto;
- nenhum arquivo de `backend/`, nenhuma migration, nenhum seeder, nenhuma dependência nova;
- `POST /{id}/copy` (`CB1-E08`) continua fora (grava, e `C-UI-01-P02` não foi decidida);
- **sem** commit, push, deploy ou alteração de dados.

---

## §9 Validação final (comandos e saídas)

| Comando | Resultado |
| --- | --- |
| `node --check docs/reports/evidence/GRAF-COM-B1-F7-H3/gpros-f7h3-qa.mjs` | `SYNTAX_OK` |
| `npm run test:item-configuration-preview` | `# tests 17 · # pass 17 · # fail 0` — `TEST_RC=0` |
| `npx tsc --noEmit` (antes e depois de `F7-H3-D1`) | `TSC_RC=0` nas duas |
| `npm run build` | `✓ Compiled successfully` · **50 rotas** · `BUILD_RC=0` |
| `node gpros-f7h3-qa.mjs` (1ª execução) | `verificações: 7/7 · asserções: 53` |
| `node gpros-f7h3-qa.mjs` (2ª execução, pós-`build`) | `verificações: 7/7 · asserções: 53` |
| `curl /login` e `/api/v1/health` (pós-`build`) | `login=200 health=200` |
| `find backend -name '*.php' -newermt '2026-11-17 17:00'` | **vazio**: o arquivo de backend mais recente é de **14:17** (fase anterior); esta rodada escreveu só em `frontend/` e `docs/` (17:13–17:43) |

---

