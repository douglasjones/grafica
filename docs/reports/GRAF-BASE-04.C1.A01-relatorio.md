# GRAF-BASE-04.C1.A01 — APTIDÃO ESTRUTURAL × CONDIÇÃO DE CUSTO: FIM DA CONTRADIÇÃO "PRONTO PARA CÁLCULO"

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-04.C1.A01 — corrigir o **risco A-01** registrado no relatório 04.C1: a ficha técnica exibia selo de **"pronto para cálculo"/"Estrutura apta"** ao mesmo tempo em que o motor de custo devolvia **422** por material/recurso com custo zero (**D-2**) |
| Módulo | `productive.technical_sheets` — telas `/fichas-tecnicas`, `/fichas-tecnicas/[id]?tab=visao-geral`, `/fichas-tecnicas/[id]?tab=versao` |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | Correção **de apresentação** (frontend). Nenhum contrato de API, migration, seeder, regra de custo ou de aptidão foi alterado |
| Entregável | Este relatório + 7 capturas e resultado consolidado em `docs/reports/evidence/GRAF-BASE-04.C1.A01/` (`a01-qa.json` + driver `gpros-base04c1a01-qa.mjs`) |
| Resultado | **CONCLUÍDO** — **7/7 verificações** e **45/45 asserções** aprovadas em navegador real, **0 escritas de negócio**, `tsc --noEmit` exit 0, `next build` exit 0 (49 rotas), `TechnicalSheetCostCalculationTest` 7/7 (108 asserções) e `TechnicalSheetsModuleTest` 11/11 (163 asserções) |
| Data | 22/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "technicalSheetReadinessCopy READINESS_READY_LABEL COST_READINESS_GATE_NOTE TechnicalSheetCostPanel TechnicalSheetBlockerList isTechnicalSheetCostZeroCostOnly technicalSheetService cost TechnicalSheetReadinessService"` | 28 símbolos em 2 arquivos do índice; confirmou que o vocabulário novo é **folha** da árvore (`COST_READINESS_GATE_NOTE` com **1** chamador, em `TechnicalSheetCostPanel`) e que `technicalSheetService` tem **5** chamadores |
| *Blast radius* retornado | `technicalSheetService` → `nova/page.tsx`, `page.tsx`, `[id]/page.tsx`, `TechnicalSheetCostPanel`, `TechnicalSheetVersionEditor`; `TechnicalSheetService` (backend) com 3 chamadores em `TechnicalSheetController` e `TechnicalSheetCostService` — **nenhuma assinatura mudou**, apenas constantes de texto e helpers de apresentação foram acrescentados |
| Cobertura | Índice **atualizado** nesta rodada (sem pendência de `codegraph sync`); os símbolos marcados como “sem teste de cobertura” são de **frontend**, cuja verificação é feita pelo roteiro CDP descrito na §5 |
| Leitura direta (complemento) | Usada apenas para conferir JSX e textos exatos em `TechnicalSheetCostPanel.tsx`, `TechnicalSheetVersionEditor.tsx`, `[id]/page.tsx`, `page.tsx`, `TechnicalSheetBlockerList.tsx` e `technicalSheetService.ts` |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| Frontend | Next.js 14.2.3 em dev, `http://localhost:8090` (nginx `gpros_grafica_dev_nginx` → Next dev) |
| Banco | MySQL `gpros_grafica_dev_mysql` (desenvolvimento) |
| Empresa / usuário | GPROS Gráfica (Teste) · login **real** pela tela `/login` |
| Navegador | Chrome headless via CDP, viewport **1600 × 1000** (deviceScaleFactor 1), Node 22 |
| Testes de backend | `docker exec gpros_grafica_dev_backend vendor/bin/phpunit --filter=...` (PHP 8.3.35, PHPUnit 11.5.55) |
| Verificação estática | `docker exec gpros_grafica_dev_frontend npx tsc --noEmit` (exit 0) |
| Build de produção | `NODE_ENV=production npx next build` executado **no host** (`frontend/`) — ver §6.2 sobre por que não se roda o build dentro do container de dev |

### 0.3 Alvos de homologação

| Alvo | Situação | Para que serviu |
|---|---|---|
| **Ficha #33** · versão ativa `v1` (id 38) | Estrutura apta, material com `reference_cost` zero | C1 (vocabulário da Visão geral), C2 (**422 real** de D-2), C3 (custo disponível via interceptação), C4 (422 estrutural simulado), C6 (zero escritas), C7 (listagem) |
| **Ficha #30** · rascunho `v2` (id 44) sem etapas | Estrutura **inapta** (`version.no_stages`) | C5 (selo "Pendente" na Visão geral e no editor, checklist preservado, fallback D-5 do painel de custo) |

> O roteiro **não cria, ativa, edita ou descarta** nenhuma ficha: os caminhos de sucesso e o 422 estrutural foram provados por **interceptação de resposta** (`Fetch.fulfillRequest`), e o bloqueio de custo zero rodou contra o **backend real**.

---

## 1. O problema (risco A-01) e a correção aplicada

**Sintoma.** Na ficha #33, a Visão geral mostrava o selo **"Pronto para cálculo"** (verde) no card de aptidão e, logo abaixo, o painel **Custo estimado** respondia com **422** e a mensagem *"A versão não está pronta para o cálculo de custo"*. Duas afirmações opostas sobre o mesmo objeto, na mesma tela.

**Causa-raiz.** São duas condições distintas e ambas corretas:

| Condição | Quem avalia | Onde chega à tela | Cobre custo de cadastro? |
|---|---|---|---|
| **Aptidão estrutural** (R-16, 04.B §4.6) | `TechnicalSheetReadinessService` | campo `calculation_ready` + `calculation_blockers` (payload da versão) | **Não** |
| **Estimativa de custo** (§9.5, D-2) | `TechnicalSheetCostService::calculate` | **422** de `GET /technical-sheets/{id}/versions/{version}/cost` | **Sim** — `material.zero_cost` / `stage.resource_zero_cost` |

O rótulo da interface prometia mais do que a primeira condição entrega. A correção é de **vocabulário + explicitação do segundo portão** — não de regra: o backend continua devolvendo os mesmos campos, e o custo continua bloqueado por D-2 até o cadastro ser corrigido.

**Correção.** Três movimentos, todos de apresentação:

1. O selo passou a se chamar **"Estrutura apta"** (curto: **"Apta"**), com `title` que declara o que ele **não** garante.
2. O card de aptidão ganhou **nota de escopo** permanente: a aptidão é estrutural, derivada pelo backend (R-16), e **não confere custo de cadastro**; material ou recurso com custo zero bloqueia a estimativa (D-2).
3. O painel de custo declara as **duas condições** (`#cost-readiness-gate`) **antes** de qualquer clique, e o 422 passou a ter **duas mensagens distintas** — pendência de custo zero (cadastro, fora da ficha) × pendência estrutural (roteiro/lote, na aba Versão) — com orientação contextual.

---

## 2. Vocabulário único (`technicalSheetReadinessCopy.ts`)

Novo módulo de textos compartilhados — **nenhuma regra**, apenas strings, para que listagem, Visão geral, editor e painel de custo não divergirem de novo:

| Constante | Texto | Onde é usada |
|---|---|---|
| `READINESS_READY_LABEL` | `Estrutura apta` | card da Visão geral; selo do editor (`#version-readiness-badge`) |
| `READINESS_READY_SHORT_LABEL` | `Apta` | coluna **Cálculo** da listagem e coluna de versões |
| `READINESS_READY_TITLE` | `Estrutura apta para cálculo — o custo depende do cadastro de custo de cada material e recurso` | `title` dos selos (listagem e editor) |
| `READINESS_PENDING_LABEL` | `Pendente` | selo negativo da Visão geral / listagem |
| `READINESS_SCOPE_NOTE` | `Aptidão estrutural derivada pelo backend (R-16): os dados declarados bastam para calcular. Não confere custo de cadastro — material ou recurso com custo zero bloqueia a estimativa (D-2).` | `#readiness-scope-note` |
| `READINESS_EMPTY_NOTE` | `Sem pendências estruturais. O custo estimado ainda depende de todos os materiais e recursos terem custo cadastrado.` | estado vazio do card e do checklist do editor |
| `COST_READINESS_GATE_NOTE` | `A estimativa exige duas condições: estrutura apta e custo cadastrado em todos os materiais e recursos. Custo zero bloqueia o cálculo (D-2).` | `#cost-readiness-gate` (painel de custo, sempre visível) |

Nenhuma frase da interface usa mais **"pronto para cálculo"** — verificado por asserção nas três telas (C1, C5, C7).

---


## 3. Arquivos alterados (7 arquivos de produto + evidências)

| Arquivo | Alteração |
|---|---|
| `frontend/app/(main)/fichas-tecnicas/technicalSheetReadinessCopy.ts` | **novo** — constantes de vocabulário da §2 |
| `frontend/app/(main)/fichas-tecnicas/page.tsx` | coluna **Cálculo**: selo passa a `Apta` (via `READINESS_READY_SHORT_LABEL`) com `title` `READINESS_READY_TITLE`; `Pendente` mantido (contador segue fora de escopo — **DP-03 não aprovada**) |
| `frontend/app/(main)/fichas-tecnicas/[id]/page.tsx` | card `#readiness-card` com título **"Aptidão para cálculo"**, `#readiness-scope-note`, selos `Estrutura apta`/`Pendente` e `READINESS_EMPTY_NOTE`; coluna de versões com cabeçalho **"Aptidão estrutural"** e célula `Apta`/`Pendente` |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx` | `#version-readiness-badge` com `Estrutura apta` + `title`, estado vazio com `READINESS_EMPTY_NOTE` e rodapé do checklist explicando R-16 × D-2 (itens e CTAs do 04.B preservados) |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetCostPanel.tsx` | `#cost-readiness-gate` antes do formulário; mensagem do 422 separada em **custo zero** × **estrutural**; título da lista com contagem (`Pendências que impedem a estimativa (n)`); `#cost-blockers-hint` contextual (cadastro de Materiais/Recursos × aba Versão) |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetBlockerList.tsx` | texto padrão do estado vazio passou a falar do checklist estrutural (`Sem pendências para cálculo.`), sem prometer custo |
| `frontend/services/technicalSheetService.ts` | **acréscimo** de `TECHNICAL_SHEET_COST_CODE_MATERIAL_ZERO_COST` (`material.zero_cost`), `TECHNICAL_SHEET_COST_CODE_RESOURCE_ZERO_COST` (`stage.resource_zero_cost`), `isTechnicalSheetCostZeroCostBlocker` e `isTechnicalSheetCostZeroCostOnly` — espelho **de códigos** para a tela classificar a mensagem |

### 3.1 O que **não** mudou

| Item | Situação |
|---|---|
| Contratos de API | `calculation_ready`, `calculation_blockers`, `GET .../cost`, payloads e códigos de erro **inalterados** |
| Backend | **nenhum** arquivo PHP alterado — `TechnicalSheetReadinessService`, `TechnicalSheetCostService`, requests e presenters intactos |
| Regra de custo | nenhum valor recalculado, reordenado ou reinterpretado no frontend; formatação pt-BR preservada |
| Banco | sem migration, sem seeder, sem dados de teste criados |
| Modo somente leitura | painel de custo continua `GET` puro; pendências de custo zero seguem **sem** CTA de edição (corrigem-se no cadastro de material/recurso) |

---

## 4. Comportamento entregue por tela

| Tela | Antes | Depois |
|---|---|---|
| Listagem `/fichas-tecnicas` | selo verde **"Pronto para cálculo"** | selo **"Apta"** com `title` que declara a segunda condição; `Pendente` + **Ver pendências** inalterados |
| Detalhe › Visão geral | "Pronto para cálculo" + painel dizendo o contrário | **"Estrutura apta"** + nota de escopo + estado vazio qualificado + painel declarando as duas condições antes do clique |
| Detalhe › Versão (editor) | selo "Pronto para cálculo" | **"Estrutura apta"** (com `title`), pendências com contagem e rodapé explicando D-2 |
| Painel de custo | uma mensagem genérica para qualquer 422 | **duas** mensagens: custo zero (`D-2`, cadastro) × pendências estruturais (roteiro/lote), com orientação e contagem |

---


## 5. Verificação em navegador real (7 verificações / 45 asserções)

Roteiro: `docs/reports/evidence/GRAF-BASE-04.C1.A01/gpros-base04c1a01-qa.mjs` (Chrome headless + CDP, login real, 1600 × 1000). Saída: `a01-qa.json`.

| Verificação | O que prova | Asserções |
|---|---|---|
| **C1** — Visão geral nomeia a aptidão como estrutural | card presente e intitulado **"Aptidão para cálculo"**; selo **"Estrutura apta"**; nota de escopo citando **D-2**; estado vazio exato; **nenhuma** ocorrência de "pronto para cálculo" no texto da página; `#cost-readiness-gate` visível declarando "duas condições" e "custo zero bloqueia" | 8 |
| **C2** — 422 **real** de custo zero | clique em **Calcular custo** → `#cost-blockers` com a pendência real (`custo unitário zero`); mensagem nomeia **custo zero (D-2)** e **não** diz "não está pronta para o cálculo de custo"; título da lista com contagem; orientação para **Materiais/Recursos produtivos**; **0** botões de "ir ao campo" (somente leitura); **nenhum** total exibido; selo estrutural **mantido**; exatamente **1** HTTP **422** em `/cost` | 9 |
| **C3** — custo disponível (resposta interceptada) | totais exibidos, `R$ 1.094,50` e unitário `R$ 1,0945`, 1 linha de composição, **nenhuma** pendência, **nenhum** erro, nota do portão ainda visível; vírgula pt-BR convertida (`1000,5` → `quantity=1000.5`) | 8 |
| **C4** — 422 **estrutural** (resposta interceptada) | mensagem diz **"pendências estruturais que impedem a estimativa"** e **não** menciona custo zero; item `version.no_stages` listado; orientação aponta a **aba Versão**; nenhum total exibido | 6 |
| **C5** — ficha #30 / v2 sem etapas (real) | Visão geral: **Pendente**, pendência real listada, **sem** estado vazio, painel cai na versão ativa (**D-5**); editor: selo **"1 pendência(s)"**, checklist com CTA de foco preservado e nenhuma ocorrência de "pronto para cálculo" | 6 |
| **C6** — homologação somente leitura | **0** `POST/PUT/PATCH/DELETE` depois do login (meta 200 no `GET /cost`) e sessão real validada | 2 |
| **C7** — listagem | linha da ficha #33 presente, coluna **Cálculo** preservada, selo **"Apta"** com `title` "Estrutura apta para cálculo…", **nenhuma** ocorrência de "pronto para cálculo" | 5 |

**Totais do `a01-qa.json`:** `checks 7/7` · `assertions 45/45` · `costRequests 3` · **`writes 0`** · `unexpectedApiErrors 0` · `consoleErrors 2`.

> Os **2** erros de console são os dois **422 esperados** do próprio roteiro (`c2-zero-cost` = bloqueio real de D-2 e `c4-structural-422` = resposta estrutural interceptada) — são a prova do bloqueio, não falha de aplicação.

---

## 6. Verificação técnica

| Comando | Resultado |
|---|---|
| `docker exec gpros_grafica_dev_frontend npx tsc --noEmit` | **exit 0** |
| `NODE_ENV=production npx next build` (host, `frontend/`) | **exit 0** — 49 rotas, *Compiled successfully*, sem *type error* |
| `docker exec gpros_grafica_dev_backend vendor/bin/phpunit --filter=TechnicalSheetCostCalculationTest` | **OK (7 testes, 108 asserções)** |
| `docker exec gpros_grafica_dev_backend vendor/bin/phpunit --filter=TechnicalSheetsModuleTest` | **OK (11 testes, 163 asserções)** |

### 6.1 Por que o backend entrou na verificação

A entrega não toca PHP, mas o roteiro roda contra o motor real: repetir as duas suítes garante que o **422 de D-2** observado em C2 é o comportamento de contrato vigente (e não um artefato de dados locais) e que aptidão/pendências do 04.B continuam com a mesma saída.

---


### 6.2 Incidente controlado durante a verificação (registro de transparência)

A primeira tentativa de `next build` foi executada **dentro do container de desenvolvimento** (`docker exec ... npx next build`), cujo `NODE_ENV=development` e cujo volume `.next` são compartilhados com `next dev`: o build falhou na pré-renderização (`Cannot read properties of null (reading 'useContext')`, mistura de runtimes dev/prod) e deixou o portal respondendo **500**.

Contenção e recuperação, na ordem executada:

1. Build repetido **no host** com `NODE_ENV=production` → **exit 0**, 49 rotas (resultado válido, §6).
2. Volume `.next` do container limpo (`rm -rf /app/.next/*`) e container reiniciado.
3. Portal verificado: `GET /login` → **200** (*Ready in 1104 ms*).
4. Roteiro CDP **reexecutado do zero** já com o ambiente recuperado → **7/7 verificações e 45/45 asserções** (é este o resultado registrado em `a01-qa.json`).

Conclusão operacional: **o build de produção deste produto deve ser executado no host** (ou em container sem `next dev` concorrente), nunca dentro do container de desenvolvimento.

---

## 7. Evidências (`docs/reports/evidence/GRAF-BASE-04.C1.A01/`)

| Arquivo | Conteúdo |
|---|---|
| `gpros-base04c1a01-qa.mjs` | driver CDP do roteiro (C1–C7), com helpers `scrollTo`/`readPanel`/`readReadiness` |
| `a01-qa.json` | totais, asserções por verificação, erros de API/console, capturas e escritas |
| `01-visao-geral-estrutura-apta.png` | card "Aptidão para cálculo" + **Estrutura apta** + nota de escopo + `#cost-readiness-gate` |
| `02-custo-bloqueio-custo-zero.png` | 422 real de D-2: mensagem de custo zero, lista com contagem, orientação de cadastro, sem totais |
| `03-custo-disponivel-apresentacao.png` | custo disponível: `R$ 1.094,50`, unitário `R$ 1,0945`, 3 lotes de preparação, composição por etapa |
| `04-custo-pendencia-estrutural.png` | 422 estrutural: mensagem e orientação distintas (aba Versão) |
| `05-aptidao-pendente-visao-geral.png` | ficha #30 / v2: selo **Pendente**, pendência `version.no_stages`, painel em D-5 |
| `06-aptidao-pendente-editor.png` | editor: selo "1 pendência(s)", checklist com CTA, estado vazio qualificado |
| `07-listagem-aptidao.png` | listagem: selo **Apta** (com `title`) e **Pendente + Ver pendências** na mesma grid |

---

## 8. Pendências e riscos residuais

| Item | Situação | Encaminhamento |
|---|---|---|
| **DP-03** — contador de pendências na coluna **Cálculo** da listagem | **não aprovada**; a coluna segue com `Apta`/`Pendente` | depende de o payload da listagem expor a contagem (decisão de produto/04.B) |
| Dados de desenvolvimento com custo zero | mantidos como estão (é o cenário que reproduz D-2) | corrigir no cadastro quando o cenário de homologação não precisar mais do bloqueio |
| 422 misto (custo zero **e** estrutural) | cai na mensagem **estrutural**, porque `isTechnicalSheetCostZeroCostOnly` exige *todas* as pendências de custo zero | comportamento deliberado: o item estrutural é o que exige ação na própria ficha; se o produto preferir o inverso, é ajuste de uma linha |
| Build em container de dev | documentado na §6.2 | rodar build no host; não repetir `npx next build` no container com `next dev` |

---

## 9. Classificação da entrega

**CONCLUÍDO** — risco **A-01** encerrado na camada de apresentação, com vocabulário único, portão de custo explícito antes do clique e mensagens distintas para os dois tipos de bloqueio. Nenhuma alteração de contrato, banco ou regra de negócio. Aguardando homologação do Gerente; **sem migration, commit, push ou deploy** nesta rodada.

