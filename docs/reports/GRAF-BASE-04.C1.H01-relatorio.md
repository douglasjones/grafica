# GRAF-BASE-04.C1.H01 — MOTOR DE CUSTO DA FICHA TÉCNICA: PROVA PONTA A PONTA COM DADOS REAIS

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-04.C1.H01 — provar, ponta a ponta (**banco → API → interface**), que o motor de custo da ficha técnica (SPEC GRAF-BASE-04.C1 §9.5) opera sobre **dados reais**, usando uma **reimplementação independente** das regras aprovadas como expectativa externa |
| Módulo | `productive.technical_sheets` — `GET /api/v1/technical-sheets/{id}/versions/{version}/cost` e a aba **Visão geral** de `/fichas-tecnicas/[id]` |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | **Verificação somente leitura.** Nenhum arquivo de produto foi alterado; nenhum dado foi criado, alterado, ativado ou descartado; nenhuma migration, seeder, commit ou deploy |
| Entregável | Este relatório + 2 roteiros, 2 JSONs de resultado e 5 capturas em `docs/reports/evidence/GRAF-BASE-04.C1.H01/` |
| Resultado | **9/9 verificações e 81/81 asserções aprovadas** em navegador real, **0 escritas** e banco idêntico antes/depois; **homologação numérica impedida** porque **nenhuma das 5 versões ativas** tem material com custo declarado (D-2) |
| Veredito | **APROVADO no que é observável / NUMÉRICO IMPEDIDO (D-2)** — o motor foi exercitado com dados reais e respondeu exatamente como a reimplementação independente previu em **todas** as 8 versões; a produção de números reais exige cadastro de custo de material, o que **não foi autorizado** nesta rodada (**STOP**) |
| Data | 22/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "TechnicalSheetReadinessService readinessBlockers TechnicalSheetCostService calculate …"` | **85 símbolos em 5 arquivos**: `TechnicalSheetCostService` (3 chamadores, todos em `TechnicalSheetController`), `TechnicalSheetReadinessService` (4 chamadores em `TechnicalSheetVersionPresenter`, `TechnicalSheetCostService` e `TechnicalSheetService`), `TechnicalSheetCostRequest` (2 chamadores), `TechnicalSheetCostStage` (3 chamadores no *service* e no painel do frontend) |
| `codegraph_explore "TechnicalSheetReadinessService evaluate TechnicalSheetPresenter readiness blockers callers"` | **54 símbolos em 5 arquivos**, confirmando que `TechnicalSheetPresenter` (2 chamadores no controller) também consome a aptidão — ou seja, o selo “pronto para cálculo” da tela e o motor de custo leem a **mesma** regra, o que explica o resíduo H01-F01 |
| *Blast radius* retornado | `TechnicalSheetCostService::calculate` é chamado **apenas** pelo controller; `readinessBlockers` aparece com 1 chamador no próprio roteiro independente — confirma que a expectativa externa está **fora** da árvore de chamadas do produto |
| Indicador de atualização | Índice **atualizado** (sem pendência de `codegraph sync`); os avisos de “sem teste de cobertura” são de símbolos de apresentação, cuja verificação é feita pelo roteiro CDP (§6) |
| Leitura direta (complemento) | `TechnicalSheetReadinessService.php` (regras e **ordem** dos blockers), `TechnicalSheetCostService.php` linhas 70–200 (portões), `TechnicalSheetController.php` (envelopes 404/409/422), `[id]/page.tsx` (seletor de versão da aba **Versão**) |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| Frontend | Next.js 14.2.3 em dev, `http://localhost:8090` (nginx `gpros_grafica_dev_nginx` → Next dev) |
| Banco | MySQL `gpros_grafica_dev_mysql`, base `gpros_grafica_dev` (desenvolvimento) — acesso **somente leitura** por `mysql -N -B` dentro do container |
| Empresa / usuário | GPROS Gráfica (Teste) · login **real** pela tela `/login` (token em `localStorage.gpros_token`) |
| Navegador | Chrome headless via CDP, viewport **1600 × 1000**, `deviceScaleFactor 1`, Node 22 |
| Rede | Nenhuma interceptação nos caminhos de bloqueio (o 422/409/404 são **reais**); nenhum mock de API |

### 0.3 Artefatos da rodada

| Arquivo | Papel |
|---|---|
| `evidence/GRAF-BASE-04.C1.H01/gpros-base04c1h01-independent.mjs` | Lê o MySQL em SELECT puro e **reimplementa do zero** R-16/04.B §4.6, D-2/04.C1, D-5/§6.5 e o isolamento por *soft delete*; grava `h01-expected.json` |
| `evidence/GRAF-BASE-04.C1.H01/h01-expected.json` | Expectativa **externa** (status HTTP e códigos de bloqueio por versão) |
| `evidence/GRAF-BASE-04.C1.H01/gpros-base04c1h01-qa.mjs` | Roteiro CDP (login real) que compara API e interface contra a expectativa e prova a não-escrita |
| `evidence/GRAF-BASE-04.C1.H01/h01-qa.json` | Resultado consolidado (9 verificações, 81 asserções, snapshots, chamadas, capturas) |
| `evidence/GRAF-BASE-04.C1.H01/h01-qa.log` | Saída do console do roteiro (`exit=0`) |
| `evidence/GRAF-BASE-04.C1.H01/ui-ficha-{28,30,31,32,33}-bloqueio.png` | 5 capturas da aba **Visão geral** com o painel **Custo estimado** e o bloqueio real |

---

## 1. Escopo e os sete itens exigidos

| # | Item exigido | Como foi cumprido | Situação |
|---|---|---|---|
| **1** | Ler o dado **real** de produção de custo no banco | Inventário completo por SELECT (§3) de `technical_sheets`, `technical_sheet_versions`, `technical_sheet_stages`, `technical_sheet_stage_materials`, `technical_sheet_stage_resources`, `materials`, `productive_resources` | ✅ |
| **2** | Reimplementar as regras aprovadas **sem importar código do produto** | Roteiro independente recalcula aptidão (R-16/04.B §4.6), custo zero (D-2/04.C1), portão de estado (D-5/§6.5) e isolamento, com vocabulário de unidades próprio (`DIMENSIONS`) e comparação decimal própria | ✅ |
| **3** | Provar **banco → API**: status HTTP, envelope e códigos de bloqueio por versão | **M1** — matriz das 8 versões comparada campo a campo contra `h01-expected.json` | ✅ 18/18 |
| **4** | Provar **API → interface**: o painel consome o endpoint real e não inventa números | **U1** — 5 fichas com versão ativa, painel aberto na Visão geral, pendências idênticas à API, sem totais | ✅ 50/50 |
| **5** | Provar os demais portões do motor (estado e validação de entrada) | **M2** (D-5: 409 `version.not_active`) e **M3** (quantidade 0 → 422 de formulário, sem `calculation_blockers`) | ✅ 6/6 + 4/4 |
| **6** | Provar que a homologação **não escreve** e não altera o dado real | **R1** — snapshot do banco antes/depois, contagem de métodos não seguros, console | ✅ 3/3 |
| **7** | Veredito por versão, impedimento e encaminhamento | §5 e §8–§10: **todas** as expectativas conferiram; a produção de números está **impedida por D-2** e o caso é **STOP** | ✅ |

> **Nota de escopo.** Os dois roteiros foram reescritos do zero nesta rodada porque as tentativas anteriores não produziam saída. A primeira execução limpa revelou duas divergências **da expectativa**, não do produto — ver §9 (H01-F03) —, corrigidas no roteiro independente antes do resultado final.

---

## 2. Método: expectativa externa, produto como caixa-preta

```
MySQL (SELECT puro)  ──►  h01-independent.mjs  ──►  h01-expected.json
                                                        │  (status + códigos)
                                                        ▼
API real  ◄── CDP/browser ──  h01-qa.mjs  ──►  comparação + UI + snapshot
```

1. **Independência.** `gpros-base04c1h01-independent.mjs` não importa nada do backend nem do frontend: abre o MySQL por `docker exec … mysql -N -B`, com uma guarda que **aborta qualquer SQL que não comece com `SELECT`**, monta as estruturas de versão/etapa/material/recurso e recalcula as regras. O vocabulário de dimensões (`unit`/`count`, `kilogram`/`mass`, …) e a comparação “é zero?” são cópias próprias do contrato publicado, não do código.
2. **Ordem dos portões respeitada** (a mesma de `TechnicalSheetCostService::calculate`): validação de `quantity` (`gt:0` do `TechnicalSheetCostRequest`, com a guarda `BcMath` do serviço como segunda barreira) → resolve ficha → confere vínculo → **404** se a ficha está descartada → **409** se a versão não é `active` → aptidão do 04.B → **D-2** (só quando a aptidão está limpa) → **422**.
3. **Comparação.** O roteiro de navegador faz login real, chama `GET …/cost?quantity=<lote base>` para **todas** as versões do banco, lê `errors.calculation_blockers` e compara **status** e **sequência de códigos** com o JSON externo. Depois abre a mesma ficha na interface e repete a conferência do que a tela exibe.
4. **Nada de escrita.** O único método não-GET é o `POST /api/v1/auth/login` (autenticação), explicitamente fora da contagem de escrita de negócio; qualquer outro método não seguro em `/api/` seria reportado como `unexpectedWrites`.

---

## 3. O dado real: inventário do banco (leitura pura)

`gpros-base04c1h01-independent.mjs` fotografou a base de desenvolvimento no instante da rodada:

| Entidade | Registros | Observação |
|---|---|---|
| `technical_sheets` | **6** (ids 28–33) | 5 vivas + **1 descartada** (#29, `deleted_at` preenchido) |
| `technical_sheet_versions` | **8** | 5 `active` · 2 `draft` (43 e 44) · 1 `draft` em ficha descartada (34) |
| `technical_sheet_stages` | **6** | 1 etapa por versão com etapas; a versão 44 está sem etapas |
| `technical_sheet_stage_materials` | **8** | 6 vínculos nas 5 versões ativas (2 na ficha 28) + 2 no rascunho `#43` |
| `technical_sheet_stage_resources` | **6** | 1 recurso por etapa |
| `materials` | **5** | soma de `reference_cost` = **1,8590**; **4 dos 5 com custo 0,0000** |
| `productive_resources` | **3** | soma de `hourly_cost` = **593,4000**; **nenhum** com custo zero (192,40 / 210,50 / 190,50) |
| `MAX(technical_sheet_versions.updated_at)` | `2026-10-21 16:50:03` | Marca usada para provar que nenhuma versão foi tocada |

**O ponto decisivo.** As 5 versões ativas estão **estruturalmente prontas** (`readinessBlockers = 0` em todas), mas **todas** consomem pelo menos um material com `reference_cost = 0,0000`. Como o único material com custo declarado (`R$ 1,8590`) não é usado por nenhuma versão, **D-2 dispara em 100% dos casos ativos**. Os recursos nunca são a causa (todos têm custo/hora > 0).

### 3.1 Matriz real por versão (fonte: banco, não a API)

| Ficha | Versão | Situação | Etapas / materiais / recursos | Lote base | Aptidão (04.B) | Esperado | Bloqueio previsto |
|---|---|---|---|---|---|---|---|
| 28 · Ficha homologacao 04.B | v1 `#32` | `active` | 1 / 2 / 1 | 1.000 `unit` | limpa | **422** | `material.zero_cost` ×2 (`HML04B-ADESIVO`, `HML04B-PAPEL`) |
| 28 | v7 `#43` | `draft` | 1 / 2 / 1 | 1.000 `unit` | limpa | **409** | — (`version.not_active`) |
| 29 · Ficha descartavel | v1 `#34` | `draft` + ficha descartada | 0 / 0 / 0 | 100 `unit` | limpa | **404** | — (ficha descartada vence o 409) |
| 30 · Impressao digital – cartao de visita 4/4 | v1 `#35` | `active` | 1 / 1 / 1 | 1 `thousand` | limpa | **422** | `material.zero_cost` (`HML04B-PAPEL`) |
| 30 | v2 `#44` | `draft` | 0 / 0 / 0 | 1 `thousand` | limpa | **409** | — |
| 31 · Comunicacao visual – placa ACM 3mm | v1 `#36` | `active` | 1 / 1 / 1 | 1 `square_meter` | limpa | **422** | `material.zero_cost` (`HML04B-ACM`) |
| 32 · Letreiro luminoso em LED | v1 `#37` | `active` | 1 / 1 / 1 | 1 `unit` | limpa | **422** | `material.zero_cost` (`HML04B-LED`) |
| 33 · Adesivacao veicular completa | v1 `#38` | `active` | 1 / 1 / 1 | 1 `unit` | limpa | **422** | `material.zero_cost` (`HML04B-ADESIVO`) |

> Nenhuma versão ativa tem pendência estrutural. Isso descarta a hipótese “o bloqueio é de estrutura” e isola a causa em **cadastro de custo de material (D-2)** — exatamente o que o motor deve bloquear.

---

## 4. Regras reimplementadas na expectativa (independente do produto)

| Regra | Origem | Como a expectativa decide |
|---|---|---|
| **Aptidão estrutural** | R-16 / 04.B §4.6 | `version.no_stages`; `version.base_unit_mismatch`; `version.commercial_unit_factor_missing`; `item.inactive`; `stage.operation_inactive`; `stage.setup_time_missing`; `stage.setup_cost_missing`; `stage.run_time_missing`; `stage.primary_resource_missing`; `stage.resource_inactive`; `stage.material_inactive`; `material.material_unit_factor_missing`; `material.base_unit_factor_missing`; `outsourced.cost_missing`; `outsourced.basis_missing` |
| **D-2 — custo zero** | 04.C1 §9.5 / decisão D-2 | Material com `reference_cost` **decimalmente zero** → `material.zero_cost` (com `path` do vínculo e `materialCode`); recurso com `hourly_cost` zero → `stage.resource_zero_cost`. Avaliada **somente** quando a aptidão está limpa |
| **D-5 — versão não ativa** | 04.C1 / 04.B §6.5 | Versão `status ≠ active` → **409** `version.not_active`, **antes** de qualquer avaliação de custo |
| **Isolamento por *soft delete*** | padrão do módulo | Ficha com `deleted_at` → **404**, mesmo que a versão exista e esteja ativa; versões de fichas descartadas saem do conjunto de versões ativas |
| **Sucesso** | §9.5 | Sem blockers → status esperado **200** (com `total_cost`, `unit_cost`, `setup_batches`). **Nesta rodada nenhum caso alcança 200**, por isso a expectativa **não** reimplementa a aritmética — ver §8.1 |

A comparação final usa **código** e **ordem** dos blockers, não texto — o texto é conferido à parte, na interface (§6), para não misturar contrato com redação.

---

## 5. Resultado da API (banco → HTTP real)

**Comando:** `GET /api/v1/technical-sheets/{sheet}/versions/{version}/cost?quantity=<lote base da versão>`, autenticado com o token da sessão real — **8 versões** consultadas, **15** chamadas de `/cost` na rodada inteira (8 da matriz + 1 do D-5 em detalhe + 1 da quantidade + 5 da interface).

### 5.1 M1 — matriz banco × API · **18/18 asserções**

| Versão | HTTP real | HTTP esperado | Códigos reais | Códigos esperados | Veredito |
|---|---|---|---|---|---|
| `#32` ficha 28 v1 | 422 | 422 | `material.zero_cost`, `material.zero_cost` | idem | ✅ |
| `#43` ficha 28 v7 | 409 | 409 | — | — | ✅ |
| `#34` ficha 29 v1 (descartada) | **404** | 404 | — | — | ✅ |
| `#35` ficha 30 v1 | 422 | 422 | `material.zero_cost` | idem | ✅ |
| `#44` ficha 30 v2 | 409 | 409 | — | — | ✅ |
| `#36` ficha 31 v1 | 422 | 422 | `material.zero_cost` | idem | ✅ |
| `#37` ficha 32 v1 | 422 | 422 | `material.zero_cost` | idem | ✅ |
| `#38` ficha 33 v1 | 422 | 422 | `material.zero_cost` | idem | ✅ |

Duas asserções de fecho, também aprovadas:

- **“nenhuma versão produziu resultado calculado” = 0** — nenhum dos 8 envelopes trouxe `total_cost`/`unit_cost`; o motor **não** devolve número parcial quando bloqueia (nada de “custo 0” disfarçado de resultado).
- **“ficha descartada responde 404” = `["34:404"]`** — o isolamento por *soft delete* vence o conflito de estado, provando a **ordem** dos portões: ficha antes de versão.

### 5.2 M2 — D-5, versão não ativa · **6/6 asserções**

| Asserção | Valor real |
|---|---|
| Versões não ativas na base | `[43, 44]` |
| Todas responderam 409 | `["43:409", "44:409"]` |
| `errors.code` | `version.not_active` (nas duas) |
| Lista de pendências no 409 | **ausente** (`0`, `0`) — 409 não é 422 |
| `errors.status` | “Somente versões ativas podem ser usadas no cálculo de custo.” |

> A versão `#43` (rascunho da ficha 28) tem **exatamente** a mesma estrutura da `#32` (1 etapa, 2 materiais, 1 recurso). Só o estado muda — e o motor muda de portão: **409 em vez de 422**. É a prova mais limpa de que o portão de estado é avaliado antes do de custo.

### 5.3 M3 — validação de entrada · **4/4 asserções**

`quantity=0` na versão ativa `#32` → **422 de formulário** com `errors.quantity = ["A quantidade deve ser maior que zero."]`, **sem** `calculation_blockers`. Prova que a validação do `TechnicalSheetCostRequest` acontece antes do serviço e que a UI/consumidor distingue os dois 422 pelo envelope, não pelo status.

### 5.4 Forma do envelope de bloqueio observada

| Campo | Conteúdo real (ficha 28, v1) |
|---|---|
| `message` | “A versão não está pronta para o cálculo de custo.” |
| `errors.code` | `cost.blocked` |
| `errors.calculation_blockers[]` | `{ code, message, path, material_code }` — ex. `path = stages.0.materials.0.material_id`, `code = material.zero_cost`, `message` = “Etapa 1: o material "Adesivo vinilico (04.B)" está com custo unitário zero. Atualize o custo do material para calcular.” |
| `errors.status` | texto de apoio (aptidão/estado) |
| `total_cost` / `unit_cost` | **ausentes** (`hasCalculatedResult = false` em todas as 8 versões) |

> Observação de contrato: o `message` do envelope é **genérico** (“não está pronta para o cálculo”) e o motivo específico vem **somente** em `calculation_blockers`. Quem consumir o endpoint sem ler a lista perde a causa — por isso o painel usa a lista, e não o `message`, para explicar o bloqueio ao usuário.

---

## 6. Resultado da interface (API → tela real)

**Método:** para cada uma das 5 fichas vivas, abre `/fichas-tecnicas/{id}?tab=visao-geral` em navegador real, espera o painel **Custo estimado** chamar `/cost` (contagem de requisições própria) e compara o que está na tela com o payload real daquela versão.

### 6.1 U1 — 5 fichas × 10 asserções = **50/50**

| Ficha | Selo do painel | Quantidade inicial | Pendências na tela / API / expectativa | Totais | Chamadas `/cost` |
|---|---|---|---|---|---|
| 28 | `v1 · versão ativa` | `1000` (= lote base) | **2 / 2 / 2** | ausentes | 1 |
| 30 | `v1 · versão ativa` | `1` (= 1 milheiro) | 1 / 1 / 1 | ausentes | 1 |
| 31 | `v1 · versão ativa` | `1` (= 1 m²) | 1 / 1 / 1 | ausentes | 1 |
| 32 | `v1 · versão ativa` | `1` | 1 / 1 / 1 | ausentes | 1 |
| 33 | `v1 · versão ativa` | `1` | 1 / 1 / 1 | ausentes | 1 |

As 10 asserções de cada ficha (rótulos do JSON, traduzidos):

| # | Asserção | Ficha 28 (real) |
|---|---|---|
| 1 | painel presente na Visão geral | `true` |
| 2 | painel declara a versão ativa que precifica | `v1 · versão ativa` |
| 3 | quantidade aceita pelo campo | `1` digitado, sem perder o valor |
| 4 | lista de pendências exibida | `true` |
| 5 | quantidade de pendências = **expectativa independente** | `2` |
| 6 | quantidade de pendências = **resposta da API** | `2` |
| 7 | **todas** as mensagens da API aparecem na tela | `true` (comparação item a item) |
| 8 | mensagem de bloqueio do motor | “O custo não pode ser estimado enquanto houver material ou recurso com custo zero cadastrado (D-2).” |
| 9 | nenhum total inventado na tela | `false` |
| 10 | uma única chamada de custo por cálculo | `1` |

### 6.2 Texto como o usuário vê (ficha 28)

> **O custo não pode ser estimado enquanto houver material ou recurso com custo zero cadastrado (D-2).**
> O custo unitário dos materiais e o custo/hora dos recursos são mantidos nos cadastros de Materiais e de Recursos produtivos.
> *A estimativa exige duas condições: estrutura apta e custo cadastrado em todos os materiais e recursos. Custo zero bloqueia o cálculo (D-2).*
>
> - Etapa 1: o material **"Adesivo vinilico (04.B)"** está com custo unitário zero. Atualize o custo do material para calcular. — *Campo: Material consumido*
> - Etapa 1: o material **"Papel couche 300g (04.B)"** está com custo unitário zero. Atualize o custo do material para calcular. — *Campo: Material consumido*

**Origem de cada pedaço do texto** (conferida no payload + componentes): a frase “Etapa 1: o material … está com custo unitário zero. Atualize o custo do material para calcular.” vem **inteira do backend** (`calculation_blockers[].message`); o rótulo “Campo: Material consumido” é **apresentação** derivada de `literal path` (`stages.N.materials`); a mensagem-título do D-2, a dica de cadastros e a nota do duplo portão são textos fixos do painel (`technicalSheetReadinessCopy`). A tela **não** reordena, resume nem acrescenta pendências.

### 6.3 Comparação com a rodada 04.C1

| Item | 04.C1 (ficha 33) | H01 (5 fichas reais) |
|---|---|---|
| Pendências exibidas | 1 | **2 na ficha 28** — confirma que a lista é completa, não “primeiro item” |
| Totais | ausentes | ausentes em todas |
| Consumo do endpoint | 1 chamada | 1 chamada por ficha, sem duplicidade e sem *polling* |
| Fallback D-5 | coberto | reconfirmado em M2 (o painel nunca pede versão não ativa) |
| Quantidade inicial | lote base | lote base nas 5, inclusive `1 thousand` (ficha 30) e `1 square_meter` (ficha 31) |

### 6.4 Evidências visuais

`ui-ficha-28-bloqueio.png` (2 pendências), `ui-ficha-30-bloqueio.png`, `ui-ficha-31-bloqueio.png`, `ui-ficha-32-bloqueio.png`, `ui-ficha-33-bloqueio.png` — todas em 1600 × 1000, painel **Custo estimado** aberto na aba **Visão geral**, sem nenhum valor monetário renderizado.

---

## 7. Prova de não-escrita e integridade do dado real (R1 · **3/3**)

| Asserção | Resultado | Como foi medido |
|---|---|---|
| Snapshot do banco **idêntico** antes/depois | `true` | 8 contadores + `MAX(updated_at)` + somas de custo, lidos antes do login e depois da última captura |
| Nenhuma requisição não-GET em `/api` | `[]` | Coleta de todos os `Network.requestWillBeSent`; o `POST /auth/login` é a autenticação e fica fora da contagem de escrita de negócio |
| Erros de console são **apenas** os 4xx esperados do `/cost` | `true` | 15 mensagens, todas `Failed to load resource` de `GET /cost`: **11 × 422**, **3 × 409**, **1 × 404** — zero erros de JS, zero 5xx |

### 7.1 Snapshot (antes = depois, campo a campo)

| Medida | Antes | Depois |
|---|---|---|
| `technical_sheets` | 6 | 6 |
| `technical_sheet_versions` | 8 | 8 |
| `technical_sheet_stages` | 6 | 6 |
| `technical_sheet_stage_materials` | 8 | 8 |
| `technical_sheet_stage_resources` | 6 | 6 |
| `materials` | 5 | 5 |
| `productive_resources` | 3 | 3 |
| `MAX(versions.updated_at)` | `2026-10-21 16:50:03` | `2026-10-21 16:50:03` |
| Soma `materials.reference_cost` | `1.8590` | `1.8590` |
| Soma `productive_resources.hourly_cost` | `593.4000` | `593.4000` |

> A soma das duas colunas de custo é a prova mais sensível: qualquer “ajuste para destravar o cálculo” teria mudado `1.8590` ou `593.4000`. Nada mudou. **Nenhuma ficha foi criada, ativada, editada ou descartada.**
>
> Transparência sobre o método: a asserção compara **os 10 campos medidos** listados acima (contagens, `MAX(updated_at)` e as duas somas). Os dois snapshots no JSON diferem **apenas** em `label` (“antes”/“depois”) e `at` (instante da leitura) — metadados do próprio snapshot, não dados de negócio.

---

## 8. O que **não** foi possível homologar, e por quê

O objetivo central da tarefa — ver o motor **produzir números reais** de custo — **não foi atingido**, e a razão é de **dado**, não de código:

| Fato | Consequência |
|---|---|
| As 5 versões ativas usam **4 materiais distintos**, e **todos** têm `reference_cost = 0.0000` | D-2 dispara em **100%** das versões ativas → 422 em todas |
| O único material com custo (`R$ 1,8590`) **não é usado** por nenhuma versão | Não existe caminho ativo que chegue ao cálculo |
| Todos os recursos têm custo/hora > 0 | `stage.resource_zero_cost` **nunca** é a causa — o bloqueio é sempre de material |
| Nenhuma versão ativa tem pendência estrutural | O 422 é **exclusivamente** do portão de custo (D-2), não da aptidão do 04.B |

**Portanto:** a cadeia **banco → API → interface** está provada para todos os caminhos de **bloqueio** (422 de D-2, 409 de D-5, 404 de ficha descartada, 422 de validação de quantidade) e o motor respondeu **exatamente** como a reimplementação independente previu em **8/8 versões**. O que **não** está provado com dado real é a **aritmética** (total, unitário, `setup_batches`, decomposição por etapa) — essa parte continua provada apenas por teste de integração e por interceptação de resposta na rodada 04.C1.

### 8.1 Por que a rodada para aqui (STOP)

1. **Produzir números reais exige alterar dados de negócio**: informar `reference_cost` em um material usado por uma versão ativa (ou criar uma versão ativa com material já custeado). O escopo desta tarefa é **somente leitura** — “nenhuma criação de dado sem autorização”.
2. **Simular por interceptação não serviria ao objetivo**: a tarefa pede prova **com dados reais**; resposta falsa já foi usada na 04.C1 e continua registrada lá como apresentação de contrato, não como aritmética real.
3. **Nenhum defeito foi encontrado que justifique correção agora**: todas as 81 asserções passaram; não há divergência entre motor e expectativa independente.

**Encaminhamento para destravar (decisão do Gerente / produto):** autorizar, em ambiente de desenvolvimento, **uma** das duas alternativas — (a) informar o custo de **um** material já vinculado (`HML04B-PAPEL` na ficha 30, por exemplo) e reexecutar os dois roteiros; ou (b) cadastrar uma ficha/versão nova com material custeado, criando e **descartando** ao final. Em qualquer caso, o roteiro atual já passaria a **exigir 200** (a expectativa deriva o status do banco, não de uma constante), mas duas coisas **faltam** e precisariam ser acrescentadas nesta próxima rodada:

1. **aritmética na expectativa** — `gpros-base04c1h01-independent.mjs` hoje **não** calcula `total_cost`/`unit_cost`/`setup_batches` (existem apenas `readinessBlockers` e `zeroCostBlockers`); sem isso não há valor externo para comparar;
2. **comparação de valores no roteiro de navegador** — `gpros-base04c1h01-qa.mjs` compara status HTTP e códigos de bloqueio; para 200 seria preciso comparar os campos monetários e a decomposição por etapa/material/recurso.

Nenhuma das duas foi feita agora, porque sem caminho para 200 elas seriam código morto — e porque esta rodada é **somente leitura**.

---

## 9. Achados

| # | Achado | Severidade | Situação |
|---|---|---|---|
| **H01-F01** | **Resíduo do vocabulário do risco A-01 no seletor de versão.** A aba **Versão** monta o texto de cada opção como `v{versão} · {situação}` + `' · pronta para cálculo'` quando `calculation_ready` é verdadeiro (`frontend/app/(main)/fichas-tecnicas/[id]/page.tsx`, linha 869). Nas 5 fichas reais `calculation_ready = true` e o custo está bloqueado por D-2, então o seletor ainda anuncia “pronta para cálculo” — a mesma contradição que a correção **04.C1.A01** eliminou do selo da Visão geral, do editor e da listagem | **Baixa** (só texto; nenhuma regra, nenhum número) | **Registrado, não corrigido** — esta rodada é somente leitura. Correção sugerida para rodada própria: usar o mesmo vocabulário de `technicalSheetReadinessCopy` (ex. “estrutura apta”), como já feito nos outros três pontos |
| **H01-F02** | **O `message` do 422 é genérico.** `errors.code = cost.blocked` e `message = "A versão não está pronta para o cálculo de custo."` mesmo quando o motivo é exclusivamente D-2. A causa real só existe em `errors.calculation_blockers[]` | **Baixa** — o painel lê a lista, então o usuário não é prejudicado | **Sem ação** — mudar o `message` alteraria contrato já homologado no 04.C1 |
| **H01-F03** | **Duas divergências da própria expectativa**, encontradas na primeira execução e corrigidas no roteiro independente **antes** do resultado final: (1) a expectativa marcava D-2 para versões `draft`, mas o motor devolve **409 primeiro** (o portão de estado vem antes do de custo); (2) a ficha descartada `#29` aparecia como versão ativa, quando o motor devolve **404**. Ambas eram erros da reimplementação, não do produto | — | **Corrigido nos roteiros** (o `h01-expected.json` publicado já é o pós-correção; 8/8 versões conferem) |
| **H01-F04** | Cada 422/409/404 do `/cost` gera uma mensagem `Failed to load resource` no console do navegador | **Baixa** — ruído esperado, sem erro de JS | **Sem ação**; o R1 classifica as 15 mensagens e aprova o resultado |
| **H01-F05** | Os roteiros anteriores “não produziam saída” no terminal integrado: o comando era ecoado **sem `cd`** (o *prompt* do shell foi reescrito no meio da linha), gerando `ReferenceError: cd is not defined`. Não era falha dos scripts | **Baixa** (ferramental) | **Contornado**: execução com saída redirecionada para `h01-qa.log`; ver §11 |

---

## 10. Veredito e encaminhamento

### 10.1 Veredito

> **APROVADO no que é observável — HOMOLOGAÇÃO NUMÉRICA IMPEDIDA POR D-2.**

- **9/9 verificações** e **81/81 asserções** aprovadas em navegador real (Chrome headless + CDP, 1600 × 1000, login real).
- O motor respondeu, nas **8 versões reais**, **exatamente** o que a reimplementação independente previu: **5 × 422** (`material.zero_cost`), **2 × 409** (`version.not_active`), **1 × 404** (ficha descartada) — nenhum desvio de status, nenhum desvio de código, nenhuma reordenação.
- A interface reproduziu o bloqueio em **5/5 fichas**, com as mesmas pendências da API e **sem exibir nenhum total**.
- **0 escritas**: snapshot do banco idêntico (contagens, `MAX(updated_at)`, somas de custo), nenhum método não seguro em `/api` além do login, apenas 4xx esperados no console.

### 10.2 Por que não é “CONCLUÍDO”

O item central da tarefa — o motor **calcular** com dados reais — não pôde ser exercitado: **100%** das versões ativas têm material com `reference_cost = 0,0000`, e D-2 bloqueia antes da aritmética. Fechar como concluído exigiria alterar dado de negócio, o que está **fora do escopo autorizado**. A entrega é, portanto, uma **prova de bloqueio e de integridade**, não de cálculo.

### 10.3 Encaminhamentos

| # | Encaminhamento | Responsável | Pré-requisito |
|---|---|---|---|
| **E-01** | Autorizar `reference_cost` em **um** material já vinculado (ex. `HML04B-PAPEL`) **ou** criar uma ficha/versão custeada e descartá-la ao final | Gerente / produto | Ambiente de desenvolvimento; registro explícito da autorização |
| **E-02** | Acrescentar a **aritmética independente** (`total_cost`, `unit_cost`, `setup_batches`, decomposição) ao `gpros-base04c1h01-independent.mjs` e a **comparação de valores** ao `gpros-base04c1h01-qa.mjs` | Desenvolvimento | E-01 (sem caminho para 200 não há o que comparar) |
| **E-03** | Alinhar o texto do seletor de versão ao vocabulário de `technicalSheetReadinessCopy` (fim do resíduo do A-01) | Desenvolvimento (rodada própria) | Aprovação de escopo — **não** é bloqueante de negócio |
| **E-04** | Decidir o risco **A-01** original (aptidão do 04.B × condição de custo): manter dois conceitos explícitos (situação atual) ou unificar | Produto | — |

### 10.4 Declaração de escopo (o que esta rodada **não** fez)

- Nenhum arquivo de **backend** ou **frontend** foi alterado. Os arquivos do módulo mantêm apenas as alterações das rodadas anteriores do mesmo dia (**04.C1**, **04.C1.A01** e **ESTAB-02.D2**), que **não** foram tocadas aqui; nesta rodada os arquivos foram apenas lidos. Também não houve *checkout*, *stash* ou reset — a árvore de trabalho foi deixada exatamente como estava.
- Nenhum **dado** foi inserido, atualizado, ativado ou descartado — nem em `materials`/`productive_resources`, nem em fichas/versões.
- Nenhuma **migration**, seeder, commit, push ou deploy.
- Nenhum **teste** de backend foi executado (não havia código alterado a validar); a validação foi `node --check` nos dois roteiros + execução real.

---

## 11. Reprodução

### 11.1 Pré-requisitos

| Item | Verificação |
|---|---|
| Frontend respondendo | `curl -s -o /dev/null -w '%{http_code}' http://localhost:8090/login` → `200` |
| Containers | `docker ps --format '{{.Names}}' \| grep gpros_grafica_dev` → `…_mysql`, `…_backend`, `…_frontend`, `…_nginx` |
| MySQL | o roteiro usa `docker exec … mysql -uroot -p"$MYSQL_ROOT_PASSWORD"`, ou seja, **a credencial vive no container** — nada é lido do repositório |
| Chrome | caminho detectado pelo roteiro (headless); Node 22 |

### 11.2 Execução

```bash
cd "$(git rev-parse --show-toplevel)"/docs/reports/evidence/GRAF-BASE-04.C1.H01

node --check gpros-base04c1h01-independent.mjs
node --check gpros-base04c1h01-qa.mjs

# 1) expectativa externa (só SELECT) → grava h01-expected.json
node gpros-base04c1h01-independent.mjs  > h01-independent.log 2>&1; echo "exit=$?"

# 2) verificação real (CDP + login) → grava h01-qa.json + 5 capturas
node gpros-base04c1h01-qa.mjs            > h01-qa.log         2>&1; echo "exit=$?"
```

Saída esperada do passo 2 (últimas linhas de `h01-qa.log`):

```
Chamadas GET /cost: 15
Escritas inesperadas: 0
Resultado do motor produziu números? false
Veredito: APROVADO
exit=0
```

**Duração observada:** ~40 s para a expectativa e ~2 min para o roteiro de navegador (8 versões + 5 fichas + capturas).

> **Nota de ferramental (H01-F05).** Rodar os comandos no terminal integrado pode falhar de forma silenciosa: o *prompt* é reescrito no meio da linha e o `cd` acaba interpretado pelo Node (`ReferenceError: cd is not defined`), sem nada em stdout. Por isso a execução canônica redireciona a saída para arquivo (`> h01-qa.log 2>&1; echo "exit=$?"`) e a leitura é feita depois — foi assim que esta rodada produziu resultado. Os dois roteiros passam em `node --check` (executado após a rodada: `independent OK` / `qa OK`).

### 11.3 O que conferir no `h01-qa.json`

| Campo | Valor esperado nesta rodada |
|---|---|
| `assertionCount` / `assertionTotal` | `81` / `81` |
| `verdict` | `APROVADO` |
| `engineProducedNumbers` | `false` (impedimento D-2) |
| `unexpectedWrites` | `[]` |
| `costCalls` | `15` |
| `snapshotBefore` ≡ `snapshotAfter` (fora `at`/`label`) | `true` |
| `consoleErrors` | 15, **todas** `Failed to load resource` de `/cost` (11 × 422, 3 × 409, 1 × 404) |

---

## 12. Anexo — mapa dos arquivos desta entrega

| Caminho | Conteúdo |
|---|---|
| `docs/reports/GRAF-BASE-04.C1.H01-relatorio.md` | Este relatório |
| `evidence/GRAF-BASE-04.C1.H01/gpros-base04c1h01-independent.mjs` | Expectativa independente (SELECT puro; guarda contra SQL não-SELECT) |
| `evidence/GRAF-BASE-04.C1.H01/h01-expected.json` | Expectativa por versão (status + códigos + inventário) |
| `evidence/GRAF-BASE-04.C1.H01/gpros-base04c1h01-qa.mjs` | Roteiro CDP de verificação (M1/M2/M3/U1/R1) |
| `evidence/GRAF-BASE-04.C1.H01/h01-qa.json` | Resultado consolidado (81 asserções, snapshots, chamadas, capturas) |
| `evidence/GRAF-BASE-04.C1.H01/h01-qa.log` | Saída do roteiro (`exit=0`) |
| `evidence/GRAF-BASE-04.C1.H01/ui-ficha-{28,30,31,32,33}-bloqueio.png` | 5 capturas do painel **Custo estimado** com o bloqueio real |

**Encerramento:** rodada **somente leitura**, sem correção de código e sem alteração de dado. O motor de custo está **provado nos portões** (422 de D-2, 409 de D-5, 404 de ficha descartada, 422 de formulário) com dado real e **não está provado na aritmética**, por ausência de custo de material. Prosseguir exige autorização de dado (**E-01**).
