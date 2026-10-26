# GRAF-BASE-04.C1 — CUSTO ESTIMADO DA FICHA TÉCNICA (§9.5): PAINEL, CONTRATO E HOMOLOGAÇÃO

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-04.C1 — homologar o bloco **Custo estimado** (§9.5) da ficha técnica: consumo do endpoint de custo da versão, apresentação dos números do backend na Visão geral, tratamento de bloqueio (D-2) e fallback para a versão ativa (D-5) |
| Módulo | `productive.technical_sheets` — rota `GET /api/v1/technical-sheets/{id}/versions/{versionId}/cost` e tela `/fichas-tecnicas/[id]?tab=visao-geral` |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Entregável | Este arquivo + 6 capturas e o resultado consolidado em `docs/reports/evidence/GRAF-BASE-04.C1/` (`c1-qa.json` + driver `gpros-base04c1-qa.mjs`) |
| Natureza | Homologação em navegador real (Chrome headless + CDP) **não destrutiva**, mais testes de backend do motor de custo e verificação técnica (`tsc`, `next build`) |
| Resultado | **CONCLUÍDO** — **6/6 verificações** e **39/39 asserções** aprovadas, **0 escritas de negócio**, `tsc --noEmit` exit 0, `next build` exit 0 (49 rotas), suítes de backend verdes (`TechnicalSheetCostCalculationTest` 7/7 · 108 asserções; `TechnicalSheetsModuleTest` 11/11 · 163 asserções) |
| Data | 22/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "TechnicalSheetCostPanel TechnicalSheetBlockerList technicalSheetService.cost TechnicalSheetCostService"` | 39 símbolos em 2 arquivos; fluxo confirmado `TechnicalSheetCostPanel → technicalSheetService.cost → GET /technical-sheets/{id}/versions/{versionId}/cost → TechnicalSheetController::versionCost → TechnicalSheetCostService` |
| *Blast radius* retornado | `technicalSheetService` (frontend) com **5 chamadores** (`fichas-tecnicas/page.tsx`, `nova/page.tsx`, `TechnicalSheetVersionEditor.tsx`, `[id]/page.tsx` + serviço) e `TechnicalSheetCostService`/`TechnicalSheetCostRequest`/`TechnicalSheetService` com **3 chamadores** em `TechnicalSheetController` — a integração do painel não alterou assinatura existente, apenas **acrescentou** um método (`cost`) e tipos ao serviço |
| Índice | Sem pendências de sincronização nesta rodada; leitura direta usada apenas para conferir detalhes de JSX, request e comentários de contrato |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| Frontend | Next.js 14 em dev, `http://localhost:8090` (nginx `gpros_grafica_dev_nginx` → `gpros_grafica_dev_backend` / Next dev) |
| Banco | MySQL `gpros_grafica_dev_mysql` (desenvolvimento) |
| Empresa / usuário | GPROS Gráfica (Teste) · `admin@gpros-grafica.test` com login **real** pela tela `/login` |
| Navegador | Chrome headless controlado por CDP, viewport **1600 × 1000** (deviceScaleFactor 1), Node 22 |
| Fichas usadas | **#33** (somente versão ativa `v1` — id 38) e **#30** (rascunho `v2` em foco + ativa `v1`) |
| Testes de backend | `docker exec gpros_grafica_dev_backend php vendor/bin/phpunit tests/Feature/...` (PHP 8.3.35, PHPUnit 11.5.55) |

> O roteiro **não cria, ativa ou descarta** ficha alguma: os caminhos de sucesso foram provados por **interceptação de resposta** (`Fetch.fulfillRequest`) e o caminho de bloqueio rodou contra o backend real (as versões ativas de desenvolvimento têm materiais com `reference_cost` zerado, o que produz **422** legítimo). Nenhuma escrita de negócio foi executada.

### 0.3 Alvos de homologação

| Ficha | Situação | Para que serviu |
|---|---|---|
| **#33** | Versão ativa `v1` (id 38), sem rascunho | C1 (painel em foco), C2 (bloqueio real 422), C4 (apresentação do contrato via mock de resposta), C5 (validação local), C6 (zero escritas) |
| **#30** | Rascunho `v2` em foco + ativa `v1` | C3 (fallback D-5: painel precifica a **ativa**, explica a troca e oferece CTA "Abrir versão ativa") |

---

## 1. Escopo entregue e regra de negócio

| Requisito | Regra verificada |
|---|---|
| **§9.5 (painel)** | O bloco **Custo estimado** vive na aba **Visão geral**, imediatamente após a aptidão para cálculo — o mesmo lugar onde o usuário confere se a versão está pronta. |
| **D-5 (somente versão ativa)** | O motor precifica apenas a versão **ativa**. Com rascunho em foco, o painel **não** estima o rascunho: precifica a ativa, declara a troca em nota visível (`#cost-fallback-note`) e oferece o CTA **Abrir versão ativa**. |
| **D-2 (custo zero bloqueia)** | Material com `reference_cost` zerado (ou ausente) e recurso com `hourly_cost`/custo fixo zerado **bloqueiam** o cálculo. O painel apresenta a mensagem do backend e a lista de pendências, **sem** exibir totais parciais. |
| **C1/C2/C3/C5 (fórmulas)** | Custo de material = consumo na unidade do material × `reference_cost`; tempo = (minutos / 60) × `hourly_cost` × multiplicidade; preparação/custo fixo valem uma vez **por lote** (`ceil(Q / BQ)`, D-3); terceirizado é **aditivo** e não soma preparação de recurso. O **frontend não recalcula nada**: só formata o que recebe. |
| **C6 (`f_b` fora da conta)** | Apenas `f_m` converte consumo; `f_b` aparece como dado de leitura, nunca na multiplicação. |
| **C7 (sem `float`)** | Toda a aritmética é BCMath no backend; na tela, dinheiro com **4 casas** e quantidades com **6** são apenas **reimpressos** por `Intl.NumberFormat` em pt-BR. |
| **R-05 (unidade base)** | A quantidade digitada é sempre na **unidade base** da versão; o rótulo do campo cita a unidade (`Quantidade a produzir (Unidade (un))`) e o fator comercial é explicado em `#cost-commercial` quando existir. |
| **Somente leitura** | O cálculo é um `GET`: o painel não grava, não audita e não altera a versão (provado em C6 por contagem de métodos não-seguros). |

---

## 2. Contrato consumido (sem alteração de contrato nesta fase)

`technicalSheetService.cost(id, versionId, quantity)` → `GET /api/v1/technical-sheets/{id}/versions/{versionId}/cost?quantity=<decimal>`

| Item | Comportamento |
|---|---|
| **Entrada** | `quantity` obrigatório, `numeric`, `> 0`, regex `^\d{1,10}(\.\d{1,4})?$` (`TechnicalSheetCostRequest`) — mesma precisão das colunas do 04.B; notação científica é recusada porque o motor trabalha com string decimal (C7). A tela aceita vírgula e converte para ponto antes de enviar (`technicalSheetCostQuantityFromInput`). |
| **200** | `{ data: TechnicalSheetCostResult, message: "Custo estimado calculado." }` com `version`, `base_unit`, `base_unit_label`, `quantity`, `setup_batches`, `commercial_unit(_label)`, `commercial_unit_factor`, `commercial_quantity`, `totals { materials, time, setup, outsourced, total, unit_cost }`, `stages[]`, `materials[]`, `calculated_at`. |
| **422** | `{ message: "A versão não está pronta para o cálculo de custo.", code: "cost.blocked", errors: { calculation_blockers: [...] } }` — reaproveita o envelope da ativação e o **mesmo** componente de pendências do 04.B (`TechnicalSheetBlockerList`). |
| **409** | `{ message: "Somente versões ativas podem ser usadas no cálculo de custo.", code: "version.not_active", errors: { status: [...] } }` — defesa de servidor (D-5). A UI nunca chega a esse estado porque escolhe a versão ativa antes de chamar; o painel ainda assim trata o caso por segurança (`isTechnicalSheetCostVersionNotActiveError`). |
| **Permissão** | Rota sob `module.permission:productive.technical_sheets` + habilidade `view` (mesmo middleware das demais leituras). |

Os códigos `material.zero_cost` e `stage.resource_zero_cost` (D-2) chegam **dentro** de `calculation_blockers` e são renderizados como pendências com `path`/`campo` — o painel não os reinterpreta.

---

## 3. Arquivos entregues

| Camada | Arquivo | Conteúdo |
|---|---|---|
| Backend — motor | `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php` | Serviço puro de cálculo (C1/C2/C3/C5/C6/C7, D-2, D-5), sem escrita e sem auditoria |
| Backend — validação | `backend/app/Modules/TechnicalSheets/Requests/TechnicalSheetCostRequest.php` | Regra e mensagens de `quantity` |
| Backend — rota/controller | `backend/app/Modules/TechnicalSheets/Routes/api.php`, `Controllers/TechnicalSheetController.php` (`versionCost`) | `GET .../cost`, 200 / 422 `cost.blocked` / 409 `version.not_active` |
| Backend — teste | `backend/tests/Feature/TechnicalSheetCostCalculationTest.php` | 7 testes cobrindo fórmulas, D-2, D-3, C5, C6, C7 e o contrato HTTP |
| Frontend — contrato | `frontend/services/technicalSheetService.ts` | Tipos `TechnicalSheetCostResult/Material/Resource/Stage/Totals`, método `cost()`, formatadores (`formatTechnicalSheetMoney/Quantity/Minutes`) e auxiliares de erro (`technicalSheetCostErrorStatus`, `isTechnicalSheetCostVersionNotActiveError`, `technicalSheetCostBlockersFromError`, `technicalSheetCostQuantityFromInput`, `isTechnicalSheetCostQuantityZero`, `TECHNICAL_SHEET_COST_QUANTITY_PATTERN`) |
| Frontend — painel | `frontend/app/(main)/fichas-tecnicas/TechnicalSheetCostPanel.tsx` (650 linhas) | Bloco **Custo estimado**: quantidade na unidade base, botão *Calcular custo*, totais, fator comercial, composição por etapa, materiais consumidos, recursos e tempo, procedência do cálculo, validação local, pendências e fallback D-5 |
| Frontend — integração | `frontend/app/(main)/fichas-tecnicas/[id]/page.tsx` | `<TechnicalSheetCostPanel>` na aba **Visão geral**, logo após o card de aptidão (§9.5), recebendo `sheetId`, `version`, `versions` e `onSelectVersion` |
| Evidências | `docs/reports/evidence/GRAF-BASE-04.C1/` | Driver `gpros-base04c1-qa.mjs`, `c1-qa.json` e 6 capturas |

Nada foi commitado, publicado ou migrado nesta rodada. Não houve migration nova.

---

## 4. Decisões de implementação

| # | Decisão | Motivo |
|---|---|---|
| **I-01** | O painel **não calcula**: envia a quantidade e apresenta `totals`/`stages`/`materials` como vieram | C7 exige BCMath e arredondamento só na saída; recriar a conta no cliente criaria divergência de centavos |
| **I-02** | Alvo do cálculo é a versão em foco **quando ativa**; com rascunho/inativa em foco, o alvo é a ativa e a UI declara a troca | D-5 + DP: esconder o custo faria o usuário achar que a ficha não tem custo; precificar o rascunho violaria D-5 |
| **I-03** | Fallback traz **nota explicativa** + **CTA "Abrir versão ativa"**, que troca a versão em foco na própria tela | Fecha o laço de navegação sem sair da Visão geral; comprovado em C3 (nota desaparece e rótulo passa a `v1 · versão em foco`) |
| **I-04** | Bloqueio (422) reutiliza `TechnicalSheetBlockerList` **sem CTA "Ir para o campo"** | O painel é somente leitura por definição; o caminho de correção é o checklist da versão, que já existe na aba *Versão* |
| **I-05** | Validação de quantidade é **local primeiro** (`TECHNICAL_SHEET_COST_QUANTITY_PATTERN`), com a mesma regra do request | Evita ida ao servidor para erro de formato e mantém mensagem idêntica à do backend |
| **I-06** | Entrada digitada é preservada após o cálculo (`1000,5` continua `1000,5`) | O usuário compara cenários de quantidade sem redigitar; a API recebe `1000.5` (ponto) — asserção dedicada em C4 |
| **I-07** | Procedência do cálculo declarada em `#cost-calculated-at` ("versão v1 (Ativa) em ... — não é preço de venda") | Separa **custo** de **preço**; evita leitura comercial equivocada |
| **I-08** | Composição por etapa/materiais/recursos usa `DataGrid` | Padrão obrigatório de grid do produto (`AGENTS.md`), com `showToolbar={false}` e paginação só acima de 10 linhas |
| **I-09** | Estado inicial pede o cálculo ("Informe a quantidade e clique em Calcular custo...") e nada é buscado no *mount* | Custo depende de quantidade: disparar o cálculo com o lote base na abertura seria um número sem intenção do usuário e uma requisição desnecessária |

---

## 5. Roteiro de homologação (CDP, navegador real)

Driver: `docs/reports/evidence/GRAF-BASE-04.C1/gpros-base04c1-qa.mjs` (Node 22, Chrome headless via CDP, login real, viewport 1600 × 1000). Saída: `c1-qa.json`. O processo só retorna exit 0 se **todas** as asserções de **todas** as verificações passarem (`record()` exige `every(ok)`).

**Resultado: 6/6 verificações · 39/39 asserções · 2 requisições ao endpoint de custo · 0 escritas.**

### 5.1 C1 — painel "Custo estimado" na Visão geral com a versão em foco (8 asserções)

| Asserção | Valor observado |
|---|---|
| Painel presente (`#cost-estimated`) | `true` |
| Título do bloco | `Custo estimado` |
| Rótulo da versão em foco | `v1 · versão em foco` |
| Quantidade inicial = lote base (`1.0000` → `1`) | `1` |
| Rótulo do campo cita a unidade base | `Quantidade a produzir (Unidade (un))` |
| Estado inicial pede o cálculo | `Informe a quantidade e clique em Calcular custo para ver a estimativa.` |
| Sem nota de fallback | `null` |
| Sem totais antes de calcular (`#cost-totals` ausente) | `false` |

### 5.2 C2 — pendências reais do motor (422) apresentadas no painel (6 asserções)

Ficha #33, versão ativa #38, `quantity=1` → **422** real do backend (material com custo zero).

| Asserção | Valor observado |
|---|---|
| Lista de pendências exibida (`#cost-blockers`) | `true` |
| Mensagem de bloqueio | `A versão não está pronta para o cálculo de custo. Resolva as pendências abaixo.` |
| Pendência de custo zero do material (D-2) | `Etapa 1: o material "Adesivo vinilico (04.B)" está com custo unitário zero. Atualize o custo do material para calcular.` · `Campo: Material consumido` |
| Reuso somente leitura (contagem de CTA "Ir para o campo") | `0` |
| Nenhum total exibido com pendência | `false` |
| HTTP 422 registrado em `/cost` | `1` |

### 5.3 C3 — versão em foco não ativa: painel precifica a ativa e explica (D-5) — 6 asserções

Ficha #30 (rascunho `v2` em foco, ativa `v1`).

| Asserção | Valor observado |
|---|---|
| Rótulo declara a versão ativa | `v1 · versão ativa` |
| Nota de fallback explica a troca | `A versão em foco não está ativa e somente versões ativas entram no cálculo. Os números abaixo são da versão ativa v1.` |
| CTA "Abrir versão ativa" presente | `true` |
| CTA leva a tela para a versão ativa | `true` |
| Após a troca, versão em foco é a ativa | `v1 · versão em foco` |
| Nota de fallback desaparece | `null` |

### 5.4 C4 — painel apresenta os números do backend sem recalcular (13 asserções)

Caminho de sucesso provado por **interceptação de resposta** (`Fetch.fulfillRequest`) no `GET .../cost`, com payload fiel ao contrato e `quantity = 1000.5` — assim o eco do backend casa com a entrada digitada e **nada é gravado**.

| Asserção | Valor observado |
|---|---|
| Quantidade digitada com vírgula | `1000,5` |
| Vírgula convertida para ponto na API | `.../technical-sheets/33/versions/38/cost?quantity=1000.5` |
| Total formatado em pt-BR | `R$ 1.094,50` |
| Custo unitário com 4 casas | `R$ 1,0945` |
| Lotes de preparação (D-3) | `3` |
| Quantidade calculada reapresentada com a unidade do backend | `1.000,5 Unidade (un)` |
| Entrada digitada preservada após o cálculo | `1000,5` |
| Unidade comercial explicada | `Unidade comercial: 1 Milheiro = 1.000 Unidade (un) · quantidade equivalente: 1,0005.` |
| Procedência do cálculo declarada | `Custo calculado sobre a versão v1 (Ativa) em 22/10/2026, 12:00. Estimativa derivada dos cadastros — não é preço de venda` |
| Composição por etapa | `2` etapas |
| Materiais consumidos | `1` |
| Recursos e tempo | `2` |
| Chamadas ao endpoint de custo no cálculo | `1` |

### 5.5 C5 — quantidade inválida é barrada na tela sem chamar o backend (4 asserções)

| Asserção | Valor observado |
|---|---|
| Mensagem de validação exibida | `true` |
| Texto orienta o formato aceito | `Informe a quantidade a produzir na unidade base: número decimal maior que zero, com até 4 casas (ex.: 1000 ou 250,5).` |
| Totais anteriores descartados | `false` |
| Requisições ao endpoint de custo | `0` |

### 5.6 C6 — cálculo é somente leitura (2 asserções)

| Asserção | Valor observado |
|---|---|
| POST/PUT/PATCH/DELETE após o login | `0` |
| Login real validado (`loggedIn` / `hasToken`) | `true` / `true` |

### 5.7 Console e rede

| Item | Valor |
|---|---|
| `consoleErrors` | 1 — `Failed to load resource: the server responded with a status of 422 (Unprocessable Content)` no passo `c2-422` (o 422 é **intencional**: é a prova do bloqueio D-2) |
| `apiErrors` | 1 — `GET /api/v1/technical-sheets/33/versions/38/cost?quantity=1` → **422** (mesmo passo) |
| `writes` | `[]` |

### 5.8 Evidências

| Arquivo | Conteúdo |
|---|---|
| `01-custo-painel-versao-em-foco.png` | Visão geral da ficha #33 com o painel, rótulo `v1 · versão em foco` e estado inicial |
| `02-custo-bloqueio-422.png` | Bloqueio real (D-2) com pendência do material de custo zero e sem totais |
| `03-custo-fallback-versao-ativa.png` | Ficha #30 com rascunho em foco: nota de fallback + CTA "Abrir versão ativa" |
| `04-custo-apos-abrir-versao-ativa.png` | Após o CTA: painel passa a `v1 · versão em foco`, nota desaparece |
| `05-custo-apresentacao-contrato.png` | Totais, composição por etapa, materiais, recursos e unidade comercial (resposta interceptada) |
| `06-custo-validacao-quantidade.png` | Validação local da quantidade, sem requisição ao backend |
| `c1-qa.json` | Resultado estruturado das 6 verificações e 39 asserções |
| `gpros-base04c1-qa.mjs` | Driver reproduzível do roteiro (login real + CDP, saída `c1-qa.json`) |

---

## 6. Verificação técnica

| Item | Comando | Resultado |
|---|---|---|
| Motor de custo | `php vendor/bin/phpunit tests/Feature/TechnicalSheetCostCalculationTest.php --colors=never` (PHP 8.3.35 / PHPUnit 11.5.55, no container `gpros_grafica_dev_backend`) | **OK (7 testes, 108 asserções)** |
| Regressão do módulo | `php vendor/bin/phpunit tests/Feature/TechnicalSheetsModuleTest.php --colors=never` | **OK (11 testes, 163 asserções)** |
| Tipos do frontend | `npx tsc --noEmit` (em `frontend/`) | **exit 0** (sem saída de erro) |
| Build de produção | `npx next build` | **exit 0** — `✓ Compiled successfully`, **49 rotas** |
| Lint | `eslint` | **Não aplicável**: o projeto `frontend/` não possui configuração de ESLint (`.eslintrc*` / `eslint.config.*` ausentes) e `next lint` não está configurado — mesma situação das fases anteriores |

Nenhuma migration foi criada nem executada; nenhum dado de teste foi deixado no banco (o roteiro não criou ficha, versão ou cálculo persistido — o cálculo é derivado e não grava).

---

## 7. Achados e riscos

| # | Achado | Impacto | Encaminhamento |
|---|---|---|---|
| **A-01** | **Aptidão (04.B) ≠ aptidão para custo (04.C1).** A Visão geral mostra `Pronto para cálculo.` (o `calculation_ready` do `TechnicalSheetReadinessService` não avalia `reference_cost`/`hourly_cost`), e logo abaixo o painel devolve 422 porque um material está com custo unitário zero (D-2). Observado na ficha #33. | Médio — duas mensagens contraditórias na mesma aba; o usuário descobre a pendência só ao calcular | Registrado. Exige **decisão de produto**: ou o readiness passa a incluir os bloqueios de custo (D-2) na lista de pendências do 04.B, ou o card de aptidão passa a dizer "pronto para o roteiro" com nota explícita de que o custo depende dos cadastros de custo. **Não** alterado nesta fase para não ampliar escopo (mudaria o contrato `calculation_blockers` de 04.B) |
| **A-02** | O 422 do cálculo é registrado como `consoleErrors`/`apiErrors` do navegador | Baixo — ruído esperado no roteiro, documentado; nenhum erro inesperado | Sem ação |
| **A-03** | A UI não consegue alcançar o **409** `version.not_active` (a escolha da versão ativa acontece antes) | Baixo — é defesa de servidor | Tratamento defensivo já implementado (`isTechnicalSheetCostVersionNotActiveError`) |
| **A-04** | O painel não persiste o último cálculo: ao trocar de aba ou recarregar, é preciso calcular de novo | Baixo (desejado) — evita número velho exibido como atual | Sem ação; a procedência (`#cost-calculated-at`) declara versão e horário |
| **A-05** | `quantity` limitada a 10 dígitos inteiros e 4 casas (paridade request ↔ tela) | Baixo — suficiente para o domínio gráfico atual | Se o produto passar a calcular tiragens maiores, ampliar as duas pontas juntas |

---

## 8. Pendências e próximos passos

1. **A-01 (decisão de produto)** — alinhar a mensagem de aptidão da Visão geral com o gate de custo (D-2). Recomendação: incluir `material.zero_cost`/`stage.resource_zero_cost` no `calculation_blockers` do presenter e ajustar o texto do checklist.
2. **04.C2/C3/C5 (fases seguintes)** — formação de preço, margem e simulação comercial não entram nesta entrega; o painel é explicitamente **custo**, não preço.
3. **Homologação do Gerente** — este relatório e as 6 capturas estão prontos para revisão; **sem commit/push/deploy** nesta rodada.

---

## 9. Classificação da entrega

| Critério | Situação |
|---|---|
| Painel "Custo estimado" na Visão geral (§9.5) | Entregue e homologado (C1) |
| Consumo do endpoint de custo sem recalcular no cliente (C1/C2/C3/C5/C6/C7) | Entregue e homologado (C4) |
| D-5 — somente versão ativa, com fallback explicado e CTA | Entregue e homologado (C3) |
| D-2 — custo zero bloqueia, com pendências e sem totais | Entregue e homologado (C2) |
| Validação local de quantidade | Entregue e homologado (C5) |
| Somente leitura (zero escritas) | Comprovado (C6: 0 POST/PUT/PATCH/DELETE) |
| Testes, tipos e build | Verdes (7 + 11 testes de backend, `tsc` 0, `next build` 0) |
| Riscos abertos | 1 risco médio de UX registrado em A-01 (decisão de produto) |

**Status: CONCLUÍDO** — 6/6 verificações e 39/39 asserções aprovadas em navegador real, sem escritas, aguardando homologação do Gerente. Nenhum commit, push ou deploy foi realizado.



