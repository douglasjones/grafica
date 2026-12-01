# GRAF-BASE-04.R13-F2 — SELETOR DA MODALIDADE DO CUSTO DE PREPARAÇÃO NO EDITOR DA ETAPA

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-04.R13-F2 — dar ao usuário do editor da ficha técnica a escolha de **onde nasce o custo de preparação do lote**, por etapa (`stage` · `resource` · `stage_plus_resource`), com prévia **por lote** antes de salvar |
| Módulo | `productive.technical_sheets` — editor da versão (`TechnicalSheetStageCard`), serviço de contrato (`technicalSheetService`) e `/technical-sheets/options` |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | **Evolução aditiva de interface** (1 arquivo novo de frontend + 5 arquivos de frontend alterados + 1 arquivo de backend alterado + 1 arquivo de teste). **Sem migration**, sem commit, sem push, sem deploy, sem escrita de dado |
| Entregável | Este relatório + 7 capturas, `r13f2-qa.json`, logs de teste/build e `f2-db-pos-qa.txt` em `docs/reports/evidence/GRAF-BASE-04.R13-F2/` |
| Resultado | QA em navegador real: **8/8 verificações e 50/50 asserções aprovadas**; suíte completa **231 testes / 3.904 asserções / 0 falhas** (exit 0); `tsc --noEmit` exit 0; `next build` exit 0 (49 rotas) |
| Veredito | **CONCLUÍDO (F2)**. A modalidade é escolhível na tela, o vocabulário vem do servidor, o default continua sendo o legado `stage` e **nada** foi gravado fora do navegador. F3 (apresentação da decomposição no painel de custo) **não iniciado** |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "technicalSheetSetupCost readSetupCostResources setupCostModeOptions TechnicalSheetStageCard TechnicalSheetVersionEditor buildVersionPayload setup_cost_mode"` | **29 símbolos em 2 arquivos**; caminho confirmado: `TechnicalSheetStageCard` → `readSetupCostResources` (custo por lote) e → `setupCostModeOptions`/`normalizeSetupCostMode`; `TechnicalSheetVersionEditor` → `buildFormState` (hidratação) e `buildVersionPayload` (envio) |
| *Blast radius* retornado | `setupCostModeOptions` — 3 chamadores; `readSetupCostResources` — 2 chamadores (ambos no cartão da etapa); `buildVersionPayload` — 1 chamador; `TechnicalSheetSetupCostMode` — 7 chamadores (helper, cartão, serviço) |
| Indicador de atualização | Índice **atualizado** (nenhum `sync` pendente foi reportado na consulta) |
| Observação sobre o índice | O *blast radius* marca os símbolos como “no covering tests found”: o repositório **não possui runner de teste de frontend** (`package.json` só expõe `dev`, `build`, `start`, `lint`). A cobertura do F2 é feita por **driver CDP em navegador real** (§5) + teste de contrato no backend (§6) |
| Leitura direta (complemento) | `TechnicalSheetStageCard.tsx` (bloco “Custo de preparação do lote”), `TechnicalSheetVersionEditor.tsx` (hidratação/payload), `technicalSheetBlockerTargets.ts`, `technicalSheetService.ts`, `TechnicalSheetService.php` (`options`), `TechnicalSheetsModuleTest.php`, `ui-kit.css` |

### 0.2 Ambiente de execução

| Item | Valor |
|---|---|
| Frontend de dev | `next dev` no container `gpros_grafica_dev_frontend`, servido em `http://localhost:8090` |
| Navegador | Google Chrome headless + CDP (porta 9352), viewport **1600 × 1000**, perfil temporário descartável |
| Login | **real** pela tela (`admin@gpros-grafica.test`), credenciais em `~/.config/gpros-grafica-core/core-credentials.json` (fora do repositório) |
| Backend de testes | runner oficial isolado `infrastructure/tests/run-suites.sh suites` (banco `gpros_grafica_tests`, rede própria, frontend montado em `/var/www/frontend`) |
| Banco de dev | MySQL `gpros_grafica_dev`, consultado **apenas** por `SELECT` (§7) |
| Node | 22 (driver sem dependências do projeto; `node --check` OK) |

### 0.3 Artefatos da rodada

| Arquivo | Papel |
|---|---|
| `evidence/GRAF-BASE-04.R13-F2/gpros-r13f2-qa.mjs` | Driver CDP do F2 (8 verificações / 50 asserções), expectativa derivada da API real |
| `evidence/GRAF-BASE-04.R13-F2/r13f2-qa.json` | Resultado estruturado (alvo, expectativa da API, respostas injetadas, payload capturado, totais, erros) |
| `evidence/GRAF-BASE-04.R13-F2/01-v1-modalidade-stage.png` … `07-v5b-antes-de-salvar.png` | 7 capturas de 1600 × 1000 dos estados provados |
| `evidence/GRAF-BASE-04.R13-F2/f2-qa-run.log` | Saída do driver (totais + lista de checagens com falha, vazia) |
| `evidence/GRAF-BASE-04.R13-F2/f2-tests-full-suite.log` · `f2-tests-feature.log` · `f2-tests-resumo.txt` | Suíte completa no runner isolado oficial |
| `evidence/GRAF-BASE-04.R13-F2/f2-phpunit-fichas.log` | `TechnicalSheetsModuleTest` isolado (container de dev) |
| `evidence/GRAF-BASE-04.R13-F2/f2-tests-dev-container.log` | Suíte completa pelo container de dev — registra as 5 falhas **ambientais** descritas em §6.3 |
| `evidence/GRAF-BASE-04.R13-F2/f2-next-build.log` | `npm run build` (exit 0, 49 rotas) |
| `evidence/GRAF-BASE-04.R13-F2/f2-db-pos-qa.txt` | `SELECT` pós-QA: 6 etapas, **0** com `stage_plus_resource`, etapa 36 intacta |

---

## 1. Escopo

| # | Item | Situação |
|---|---|---|
| 1 | Seletor “De onde sai o custo de preparação” na etapa, com as 3 modalidades | ✅ §2.2/§2.3 |
| 2 | Rótulos vindos do servidor (`/options.setup_cost_modes`), sem duplicar vocabulário | ✅ §2.1/§2.2 |
| 3 | Campo “Custo fixo da etapa” **condicional** à modalidade (`resource` dispensa) | ✅ §2.3 |
| 4 | Prévia do custo fixo **por lote** do recurso antes de salvar (`fixed_setup_cost` no `/options`) | ✅ §2.4 |
| 5 | Aviso quando o recurso vinculado tem custo fixo **zero** (não acrescenta nada ao lote) | ✅ §2.4 |
| 6 | Versão ativa (somente leitura) não permite trocar a modalidade | ✅ §2.3 |
| 7 | `setup_cost_mode` sempre explícito no payload; etapa nova nasce em `stage` | ✅ §2.5 |
| 8 | Pendência de `setup_cost_mode` navegável no checklist da versão | ✅ §2.6 |
| 9 | Nenhuma escrita de dado, nenhuma migration | ✅ §3/§7 |

Fora do escopo (não iniciado): **F3** — apresentar `setup_breakdown`/`setup_cost_charged` no painel “Custo estimado” da aba Visão geral (o backend já os devolve desde o F1).

---

## 2. Regra entregue

### 2.1 Contrato: `/technical-sheets/options` cresceu de forma **aditiva**

| Campo novo | Forma | Consumidor |
|---|---|---|
| `setup_cost_modes` | `[{ value: 'stage' \| 'resource' \| 'stage_plus_resource', label }]`, mapeado de `TechnicalSheetStage::SETUP_COST_MODES` + `SETUP_COST_MODE_LABELS` (a tela não duplica rótulos) | seletor da etapa (`setupCostModeOptions`) |
| `resources[].fixed_setup_cost` | decimal em string de 4 casas (`"45.9000"`, `"0.0000"`) ou `null` | prévia por lote (`readSetupCostResources`) |

Nada foi removido nem renomeado; os campos antigos de `/options` continuam idênticos. O teste de contrato em `TechnicalSheetsModuleTest` (§6) trava as duas adições — e só elas.

### 2.2 Vocabulário e normalização (`technicalSheetSetupCost.ts`, arquivo novo)

| Símbolo | Papel |
|---|---|
| `setupCostModeOptions(options)` | Rótulos **do servidor**; se `/options` vier de cache antigo sem `setup_cost_modes`, cai em `TECHNICAL_SHEET_SETUP_COST_MODE_FALLBACK_OPTIONS` (mesmos 3 rótulos de `SETUP_COST_MODE_LABELS`) |
| `normalizeSetupCostMode(mode)` | Valor desconhecido/ausente → `'stage'`, espelhando `TechnicalSheetStage::normalizeSetupCostMode()`. O editor **não inventa** cobrança de recurso para dado que não a declarou |
| `setupCostModeLabel(mode, options)` | Rótulo exibível da modalidade (usado na etapa e nos textos de retorno) |
| `setupCostModeChargesDeclaredCost(mode)` | `true` exceto em `resource` — é a mesma pergunta da aptidão do servidor (`chargesDeclaredSetupCost`) |
| `setupCostModeChargesResourceCost(mode)` | `true` em `resource` e `stage_plus_resource` |
| `readSetupCostResources(resources)` | Leitura **por lote**: `fixed × multiplicidade` na escala de 4 casas (`SCALE = 10000`), total dos vínculos conhecidos, `zeroCostRows` (custo fixo conhecido e igual a zero) e `hasUnknownCost` (recurso fora da lista de ativos) |
| `declaredSetupCostMoney(raw)` | Normaliza o texto pt-BR do campo (`25,5` → `"25.5"`) **antes** de `formatTechnicalSheetMoney`; `null` quando vazio/inválido |

Contrato explícito no cabeçalho do arquivo: **este módulo não recalcula custo**. As fórmulas do motor (`TechnicalSheetCostService`, F1) continuam sendo a única autoridade sobre `setup`/`setup_stage`/`setup_resource`; a leitura por lote é **só de apresentação** e nunca é enviada à API (provado em §5, V5b).

### 2.3 Editor da etapa (`TechnicalSheetStageCard.tsx`)

Bloco novo “Custo de preparação do lote”, entre preparação e execução:

| Controle | `id` | Comportamento |
|---|---|---|
| Seletor “De onde sai o custo de preparação” | `stage-setup-cost-mode-<key>` | Abre na modalidade **gravada**; desabilitado em somente leitura; dica sob o seletor muda com a modalidade (`resource` → “Soma o custo fixo cadastrado em cada recurso vinculado, multiplicado pela quantidade do vínculo.”) |
| Campo “Custo fixo da etapa (R$)” | `stage-setup-cost-<key>` | Com `*` (obrigatório) em `stage`/`stage_plus_resource` e dica “Exigido nesta modalidade: sem ele a etapa fica pendente de cálculo.”; em `resource` sai de cena e o valor é anunciado como informativo em `stage-setup-cost-not-charged-<key>` — **sem apagar** o que o usuário digitou |

O bloco de recursos passa a ter dois modos, marcados no subtítulo `stage-setup-cost-subtitle-hint`:

| Modalidade | Bloco de recursos |
|---|---|
| `stage` | **informativo — não cobrado nesta modalidade**: as linhas por lote continuam visíveis (para o usuário comparar antes de trocar) e nenhum total é somado; sem vínculo, a dica é “Vincule o recurso principal para ver o custo fixo de preparação dele por lote.” |
| `resource` / `stage_plus_resource` | **soma cobrada nesta modalidade**: linhas por lote, total a partir de 2 vínculos e aviso de custo zero; sem vínculo, “Nenhum recurso vinculado: esta modalidade não soma custo de preparação de recurso ao lote.” |

Versão ativa (somente leitura) mantém seletor e campo desabilitados, mas as linhas por lote continuam legíveis — é informação derivada, não edição.

### 2.4 Leitura por lote — o que o usuário vê antes de salvar

| Situação | Renderização |
|---|---|
| Custo fixo conhecido | `R$ 45,90 × 2 = R$ 91,80` (nome do recurso na linha) |
| Custo fixo **zero** | `role="status"`: “*<recurso(es)>*: custo fixo de preparação R$ 0,00 no cadastro do recurso — …” |
| Custo fixo desconhecido (recurso inativo fora de `/options`) | “custo fixo de preparação não disponível” + nota “Recurso sem custo fixo conhecido (possivelmente inativo no cadastro): confira o cadastro…” |
| Dois ou mais vínculos | total `stage-setup-cost-total` somando os vínculos **conhecidos** (um vínculo só não exibe total parcial) |
| Recurso trocado no seletor de busca | o espelho de `fixedSetupCost` da versão é **descartado** para não exibir custo do recurso anterior (§2.4.1) |

#### 2.4.1 Precedência do custo fixo (guarda contra custo velho)

Três fontes possíveis, nesta ordem:
1. `fixedSetupCost` **espelhado na versão carregada** (o contrato da versão já devolve o valor do vínculo como foi gravado) — vence sempre;
2. `resources[].fixed_setup_cost` de `/options` (cadastro atual do recurso ativo) — usado para vínculos novos ou após troca de recurso;
3. `null` → “não disponível”, nunca zero por omissão.

Qualquer troca de recurso (principal ou adicional) zera o espelho daquele vínculo antes de aplicar a fonte 2, porque o custo do recurso anterior não vale para o novo.

### 2.5 Hidratação e payload (`TechnicalSheetVersionEditor.tsx`)

| Momento | Comportamento |
|---|---|
| Leitura da versão (`buildFormState`) | `setup_cost_mode` vem do contrato da versão; ausente/desconhecido → `normalizeSetupCostMode` → `'stage'` (versões gravadas antes do R13 continuam abrindo no legado) |
| Etapa nova (`addStage`) | nasce em `setupCostMode: 'stage'`, com `setupCost` vazio — comportamento anterior preservado |
| Envio (`buildVersionPayload`) | `setup_cost_mode` **sempre explícito** por etapa, inclusive quando é `stage`; `setup_cost` sai como número (`25.5000` → `25.5`) e **nada** da leitura por lote (nem `fixed_setup_cost`) entra no corpo |

### 2.6 Pendências navegáveis (`technicalSheetBlockerTargets.ts`)

O caminho de pendência `stages.<n>.setup_cost_mode` passou a ter alvo próprio e foca `stage-setup-cost-mode-<stageKey>`. Diferente de `outsourced_*`/`notes`, esse campo vive na **camada 1** do cartão (sempre visível, junto da preparação), então o alvo **não** marca `inComplements` — não há recolhível a abrir. `stages.<n>.setup_cost` continua focando o campo declarado, agora **só** nas modalidades que o cobram: em `resource` o servidor não emite essa pendência e o editor não a inventa. O rótulo humano do caminho é “Modalidade do custo de preparação” (`FIELD_LABELS`).

### 2.7 Estilos (`frontend/styles/ui-kit.css`)

Seção nova dentro do bloco de fichas técnicas: `stage-setup-cost-resources`, `-subtitle`, `-subtitle-hint`, `-list`, `-row`, `-name`, `-math`, `-total` e `-warning` (mais um `@media` que empilha a linha em telas estreitas). O contêiner do bloco reaproveita `stage-block`/`stage-block-header`/`stage-block-title` já existentes, e o campo informativo usa `id="stage-setup-cost-not-charged-<key>"` sem classe própria. Todas as regras usam os tokens existentes (`var(--border)`, `var(--text-primary)`, `var(--text-secondary)`, `var(--warning)`, `var(--fs-sm)`, `tabular-nums`), sem cor literal — nenhum estilo paralelo foi criado.

---

## 3. Nenhuma migration, nenhuma escrita

| Verificação | Resultado |
|---|---|
| `backend/database/migrations-core` — **nesta rodada (F2)** | **nenhum arquivo criado ou alterado** |
| `backend/database/migrations-core` — estado da árvore | contém a migration do **F1** (`2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php`), ainda **não commitada**; ela pertence ao F1 e não foi tocada aqui |
| `backend/database/migrations` (congelado) | intocado |
| `POST`/`PUT`/`PATCH`/`DELETE` reais do roteiro | **0** (o único `PUT` foi respondido no navegador por `Fetch.fulfillRequest` e nunca chegou ao servidor) |
| Banco de dev antes/depois | idêntico (§7) |
| Commit / push / deploy | nenhum |

---

## 4. Arquivos

### 4.1 Backend (1 alterado)

| Arquivo | Mudança |
|---|---|
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php` | `options()` passou a devolver `setup_cost_modes` (mapeando `TechnicalSheetStage::SETUP_COST_MODES` + `SETUP_COST_MODE_LABELS`) e `fixed_setup_cost` por recurso ativo (também incluído no `select` da consulta de recursos) |

### 4.2 Backend — teste (1 alterado)

| Arquivo | Mudança |
|---|---|
| `backend/tests/Feature/Modules/TechnicalSheets/TechnicalSheetsModuleTest.php` | Asserções de contrato: `setup_cost_modes` com os 3 valores e rótulos do servidor; `fixed_setup_cost` presente em cada recurso com 4 casas |

### 4.3 Frontend (1 novo + 5 alterados)

| Arquivo | Mudança |
|---|---|
| `frontend/app/(main)/fichas-tecnicas/technicalSheetSetupCost.ts` | **novo** — vocabulário, normalização, leitura por lote e `declaredSetupCostMoney` (§2.2) |
| `frontend/services/technicalSheetService.ts` | Tipos novos `TechnicalSheetSetupCostMode`, `TechnicalSheetSetupCostModeOption`; `TechnicalSheetFormOptions.setup_cost_modes`; `fixed_setup_cost` no recurso |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetStageCard.tsx` | Bloco “Custo de preparação do lote” (seletor + campo condicional + linhas por lote + avisos); `StageFormState.setupCostMode`; espelho `fixedSetupCost` com descarte na troca de recurso |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx` | Hidratação da modalidade, default `stage` na etapa nova e `setup_cost_mode` explícito no payload |
| `frontend/app/(main)/fichas-tecnicas/technicalSheetBlockerTargets.ts` | Alvo/foco de `stages.<n>.setup_cost_mode` |
| `frontend/styles/ui-kit.css` | Tokens do bloco novo (§2.7) |

Nenhum outro módulo foi tocado: `git diff --stat` fica restrito a esses **8** arquivos (1 backend + 1 teste + 1 frontend novo + 5 frontend alterados), mais este relatório e a pasta de evidências.

> **Nota sobre o `diff`:** a árvore de trabalho carrega **F1 + F2 sem commit**. Os arquivos exclusivos do F2 são `technicalSheetSetupCost.ts` (novo, 6.920 bytes), `TechnicalSheetStageCard.tsx`, `TechnicalSheetVersionEditor.tsx`, `technicalSheetBlockerTargets.ts`, `technicalSheetService.ts`, `ui-kit.css` e `TechnicalSheetsModuleTest.php` (13 linhas). Em `TechnicalSheetService.php` o F2 acrescentou apenas o trecho de `options()`.

---

## 5. QA em navegador real

### 5.1 Método

Driver próprio `gpros-r13f2-qa.mjs` (Node 22 + Chrome headless, sem dependências do projeto):

1. **login real** pela tela (sessão de verdade, sem token injetado);
2. navega até `/fichas-tecnicas/28?tab=versao&version=43` (rascunho v7, etapa 36);
3. **a expectativa é derivada da API real**, não digitada à mão: `GET /technical-sheets/options` fornece os 3 rótulos de modalidade e o `fixed_setup_cost` de cada recurso; `GET /technical-sheets/28/versions/43` fornece a modalidade e o `setup_cost` gravados;
4. **nada é gravado**: a interceptação `Fetch` só é habilitada **depois** do login e apenas para `*technical-sheets*`. O `GET` da versão é reescrito uma vez (prova de hidratação) e o `PUT` é respondido no navegador apenas para **ler o payload** que o editor monta;
5. as alterações de tela (troca de modalidade, troca de recurso, multiplicidade `2`) são feitas **sem salvar** — o formulário é abandonado ao final.

Alvo real (dados de dev): ficha **28**, versão **43** (rascunho), etapa **36**, `setup_cost_mode = stage`, `setup_cost = 25.5000`, recurso principal **1** “Impressora digital HML” com `fixed_setup_cost = 0.0000` (caso do aviso de custo zero) e recurso **9** “Impressora digital HML 02.1” com `45.9000` (caso da aritmética por lote).

### 5.2 Verificações e asserções

| # | Verificação | Asserções | Resultado |
|---|---|---|---|
| V1 | Contrato de `/options` e modalidade gravada da etapa (3 modalidades do servidor, seletor abre em `stage`, campo exigido com `25,50`, bloco de recursos informativo, nenhum aviso falso de custo zero) | 10 | ✅ |
| V2 | Modalidade `resource`: campo declarado sai de cena, valor preservado e anunciado como informativo, bloco passa a cobrado, dica explica a soma por recurso, aviso de custo zero aparece | 6 | ✅ |
| V3 | Custo por lote: troca para o recurso 9 pelo seletor com busca, multiplicidade `2` preservada, linha `R$ 45,90 × 2 = R$ 91,80`, aviso de zero desaparece, sem total parcial para um vínculo | 7 | ✅ |
| V4 | Modalidade `stage_plus_resource`: valor declarado volta preservado, sem texto de dispensa, recursos somados ao valor declarado | 5 | ✅ |
| V4b | Etapa nova nasce em `stage` (legado), oferece as 3 modalidades, etapa existente mantém a escolhida | 5 | ✅ |
| V5a | **Hidratação**: `GET` da versão devolvendo `setup_cost_mode = resource` abre o seletor em `resource`, campo dispensado, valor gravado legível, bloco cobrado | 5 | ✅ |
| V5b | **Payload**: `PUT` capturado no navegador com `setup_cost_mode` explícito, `setup_cost` como número, vínculo principal preservado, **nenhum** `fixed_setup_cost` enviado, uma única etapa, estado anterior `stage` → escolhido | 7 | ✅ |
| V6 | Somente leitura: login real validado, única escrita é o `PUT` respondido no navegador, respostas injetadas (1 `PUT` + ≥1 `GET`), sem erro de API, console só com 4xx esperados | 5 | ✅ |

### 5.3 Resultado

| Métrica | Valor |
|---|---|
| Verificações | **8/8** |
| Asserções | **50/50** |
| `writes` reais | **0** (`writes` registra o `PUT` de `v5-payload`, que é interceptado; `unexpectedWrites = 0`) |
| `unexpectedApiErrors` / `consoleErrors` | **0** / **0** |
| `costRequests` | **0** (a tela não chama o motor de custo — a prévia é local) |
| Exit code | **0** |

**Reexecução de validação (26/10/2026, `generatedAt = 2026-10-26T15:40:49Z`):** driver rodado novamente sobre o código atual — resultado **idêntico** (8/8, 50/50, `unexpectedWrites = 0`, exit 0) e banco de dev inalterado (etapa 36 com `updated_at` de 21/10). `f2-qa-run.log` e as 7 capturas foram regravados nessa execução.

`r13f2-qa.json` guarda a expectativa derivada da API (`setupCostModes`, `zeroCostResource`, `costedResource`, `expectedNotChargedText`, `expectedZeroWarning`, `expectedPerBatchMath = "R$ 45,90 × 2 = R$ 91,80"`), as 3 respostas injetadas e o payload capturado — qualquer regressão futura é detectável por comparação, sem reescrever o roteiro.

Capturas (1600 × 1000): `01-v1-modalidade-stage.png`, `02-v2-modalidade-resource.png`, `03-v3-custo-por-lote.png`, `04-v4-modalidade-etapa-mais-recursos.png`, `05-v4b-etapa-nova-stage.png`, `06-v5a-hidratacao-resource.png`, `07-v5b-antes-de-salvar.png`.

### 5.4 Defeito encontrado e corrigido na própria rodada

| Item | Descrição |
|---|---|
| Sintoma | O texto informativo de `resource` mostrava `R$ -` em vez do valor declarado |
| Causa | `formatTechnicalSheetMoney` recebia o texto do formulário em pt-BR (`25,5`); `Number('25,5')` é `NaN` e a máscara devolve `-` |
| Correção | `declaredSetupCostMoney()` (novo, em `technicalSheetSetupCost.ts`) converte vírgula → ponto **antes** da formatação, e o cartão passou a usá-lo no lugar do texto cru |
| Prova | V2, asserção “valor declarado preservado e anunciado como informativo”, compara com `expectedNotChargedText` derivado da API: `Não cobrado nesta modalidade. Valor declarado mantido em R$ 25,50 — volta a valer se a modalidade mudar.` |

### 5.5 Correções no próprio roteiro (nenhuma linha de produto)

| Ajuste | Motivo |
|---|---|
| Asserções de `GET` de hidratação e de resposta injetada relaxadas para `>= 1` | O `next dev` repete o efeito de carga (StrictMode), gerando 2 `GET`s legítimos; exigir exatamente 1 produzia falso negativo |
| V6 passou a exigir **1 `PUT` exato** + **≥ 1 `GET`** | Mantém o rigor no ponto que importa (uma única tentativa de escrita, interceptada) sem depender do número de leituras do dev |
| `primaryTriggerId` lido do DOM (`stage-resource-<linkKey>`) | O `id` do gatilho de edição do recurso usa a chave do **vínculo**, não a da etapa — premissa inicial do roteiro estava errada |

### 5.6 O que o QA **não** prova

- **F3**: o painel “Custo estimado” da aba Visão geral continua sem exibir `setup_breakdown`/`setup_cost_charged` (o backend já os devolve; é o próximo passo).
- Não há teste de unidade de frontend — o repositório não possui runner para isso (§0.1). A função pura `readSetupCostResources` só é exercitada pelo CDP.

---

## 6. Testes e build

### 6.1 Suíte completa — runner oficial isolado

`infrastructure/tests/run-suites.sh suites` (banco `gpros_grafica_tests`, rede própria, frontend montado em `/var/www/frontend`):

| Suíte | Resultado |
|---|---|
| `unit` | **19 testes / 294 asserções** — OK, exit 0 (2 s) |
| `feature` | **212 testes / 3.610 asserções** — OK, exit 0 (13 s) |
| `full` | **231 testes / 3.904 asserções** — OK, exit 0 (13 s) |

`f2-tests-resumo.txt`: `steps_failed=0 suite_exit=0 suites_ran=1`.

### 6.2 Teste de contrato das fichas técnicas

| Arquivo | Resultado |
|---|---|
| `backend/tests/Feature/TechnicalSheetsModuleTest.php` | **11 testes / 166 asserções** — verde (`f2-phpunit-fichas.log`) |

O teste agora falha se `/options` perder `setup_cost_modes` (valores e rótulos) ou o `fixed_setup_cost` de um recurso — a adição de contrato fica travada independentemente da tela.

### 6.3 Execução pelo container de dev — falhas ambientais registradas

`docker exec gpros_grafica_dev_backend phpunit` roda contra o **banco de dev** e esse container **não monta** `/var/www/frontend`: 5 testes falham por ambiente, não por regressão (log preservado em `f2-tests-dev-container.log`):

| # | Teste | Sintoma |
|---|---|---|
| 1 | `CoreContractStructureTest::test_menu_contract_is_shared_without_freezing_module_entries` | `Expected source file to be readable: ../frontend/services/menuService.ts` — o frontend não está montado no container |
| 2 | `BusinessDomainLegacyRemovalTest::test_no_frontend_source_references_business_routes` | “A varredura de resíduos precisa encontrar arquivos.” — mesma causa |
| 3 | `CatalogModuleTest::test_single_select_attribute_requires_at_least_one_option` | contaminação do **banco de dev** (5 linhas pré-existentes; 5 ≠ 0) |
| 4 | `CatalogModuleTest::test_non_select_attribute_rejects_options` | idem |
| 5 | `ProductiveProcessesModuleTest::test_operation_rejects_more_than_one_primary_resource` | idem (8 linhas pré-existentes) |

Por isso a suíte foi executada pelo runner isolado oficial (§6.1), que roda em banco limpo com o frontend montado. **Nenhum teste foi “ajustado” para passar** e o log da execução no container de dev fica registrado como evidência da limitação.

### 6.4 Frontend

| Comando | Resultado |
|---|---|
| `npx tsc --noEmit` | **exit 0** (reexecutado ao final desta rodada), sem erros de tipo |
| `npm run build` | **exit 0**, **49 rotas** geradas, sem aviso de rota/tipo (`f2-next-build.log`) |
| `node --check gpros-r13f2-qa.mjs` | OK (reexecutado ao final desta rodada) |

---

## 7. Dados reais pós-QA (prova de não-escrita)

`SELECT` puro após a rodada (`f2-db-pos-qa.txt`):

| Etapa | Versão | `setup_cost_mode` | `setup_cost` | `updated_at` |
|---|---|---|---|---|
| 26 | 32 | stage | 25.5000 | 2026-10-21 11:36:54 |
| 28 | 35 | stage | 35.0000 | 2026-10-21 11:37:08 |
| 29 | 36 | stage | 40.0000 | 2026-10-21 11:37:08 |
| 30 | 37 | stage | 60.0000 | 2026-10-21 11:37:08 |
| 31 | 38 | stage | 35.0000 | 2026-10-21 11:37:09 |
| **36** | **43** | **stage** | **25.5000** | **2026-10-21 16:40:51** |

Conclusões:

- a etapa alvo (**36**) continua em `stage` com `25.5000` e `updated_at` **anterior** à rodada → o editor não gravou;
- **6 etapas** no banco e **nenhuma** com `stage_plus_resource` → o `PUT` interceptado nunca chegou ao servidor;
- **8 versões** e **6 fichas** — contagens idênticas às registradas antes da rodada;
- a etapa nova de V4b foi apenas de tela e não persistiu.

**Reconferência ao final da consolidação** (novo `SELECT` somente leitura em 26/10/2026): `stages = 6`, `versions = 8`, `sheets = 6`, `stage_plus_resource = 0`, etapa 36 com `setup_cost = 25.5000` — o estado do banco **não** mudou nem depois da rodada de testes/build.

---

## 8. Riscos, decisões e pendências

| ID | Tipo | Descrição | Tratamento |
|---|---|---|---|
| F2-R01 | Pendência (F3) | `setup_breakdown`/`setup_cost_charged` do motor não aparecem no painel “Custo estimado” da Visão geral; o usuário vê a prévia local da etapa, não a decomposição oficial | Escopo do **F3** |
| F2-R02 | Risco aceito | A multiplicidade da prévia vem do vínculo (`resources[].quantity`, vazio = 1); se o motor mudar a base de cálculo da preparação, a tela precisa acompanhar | Fórmula concentrada em `readSetupCostResources` (um ponto) e nenhuma autoridade sobre o custo final; teste de contrato do motor (F1) permanece a referência |
| F2-R03 | Decisão | `/options` sem `setup_cost_modes` (cache antigo) usa fallback local com os mesmos rótulos do servidor | Evita tela vazia durante deploy; o fallback é idêntico a `SETUP_COST_MODE_LABELS` |
| F2-R04 | Limitação | Recurso **inativo** não está em `/options`; seu custo fixo só é conhecido pelo espelho da versão. Sem espelho, a tela diz “não disponível” (nunca zero) | Explícito na UI e documentado em §2.4.1 |
| F2-R05 | Limitação | Sem runner de teste de frontend, a cobertura das funções puras é indireta (CDP) | Registrado em §0.1/§5.6; candidato a um *harness* de testes de frontend em rodada futura |
| F2-R06 | Ambiente | 5 falhas ambientais no container de dev (§6.3) | Suíte oficial isolada usada como referência; logs preservados |
| F2-R07 | Observação | 2 `GET`s da versão no dev por repetição de efeito (StrictMode) | Asserção do roteiro é `>= 1`; em produção o efeito roda uma vez |
| F2-R08 | Entrega | Nenhum commit, push ou deploy nesta rodada; árvore carrega **F1 + F2** sem commit | Aguardando homologação antes de qualquer commit |

---

## 9. Veredito

**CONCLUÍDO (F2).** O usuário do editor passa a escolher, por etapa, de onde sai o custo de preparação do lote — `Somente custo da etapa`, `Somente custo dos recursos` e `Etapa + recursos` — com:

1. vocabulário **vindo do servidor** (`/options.setup_cost_modes`) e fallback local apenas para cache antigo;
2. campo “Custo fixo da etapa” **condicional** à modalidade, sem apagar valor digitado;
3. prévia **por lote** (`R$ 45,90 × 2 = R$ 91,80`) alimentada por `fixed_setup_cost` do contrato, com aviso explícito de custo fixo zero ou desconhecido;
4. default **legado preservado**: versões antigas abrem em `stage`, etapa nova nasce em `stage`, valor desconhecido normaliza para `stage` dos dois lados;
5. payload com `setup_cost_mode` **sempre explícito** e prova de que a leitura de tela nunca é enviada à API.

Evidência: **8/8 verificações e 50/50 asserções** em navegador real com expectativa derivada da API, **231 testes / 3.904 asserções** verdes no runner oficial, `tsc --noEmit` e `next build` (49 rotas) com exit 0, e banco de dev **idêntico** antes e depois. Nenhuma migration, nenhum commit. Próximo passo: **F3** (decomposição no painel de custo).
