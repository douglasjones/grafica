# GRAF-BASE-02.1 — CAPACIDADE TÉCNICA E CUSTO FIXO DE PREPARAÇÃO DOS RECURSOS PRODUTIVOS

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-02.1 — complementar o cadastro de **Máquinas e equipamentos** com envelope de trabalho, velocidade nominal em unidade canônica, tempo de preparação e **custo fixo de preparação**, refletindo o segundo componente no histórico versionado |
| Módulo | Recursos produtivos (`productive`) > `productive.resources` |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Entregável | Este arquivo (`docs/reports/GRAF-BASE-02.1-relatorio-entrega.md`) + 4 capturas em `docs/reports/evidence/GRAF-BASE-02.1/` |
| Natureza | Evolução aditiva de schema/contrato + formulário, listagem e histórico; testes de feature e homologação em navegador real |
| Resultado | **CONCLUÍDO** — suítes verdes (177 testes), `tsc --noEmit` e `next build` sem erros, 17/17 verificações de homologação aprovadas |
| Data | 20/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor |
| `codegraph status` (CLI — contingência prevista no `AGENTS.md`) | Índice com 316 arquivos, 3.973 nós e 7.652 arestas; apontou **2 arquivos modificados pendentes** de sincronização |
| `codegraph sync` (CLI) | `Synced 13 changed files` / `Modified: 13 — 311 nodes in 728ms`; estado final **`✓ Index is up to date`** |
| `codegraph explore "ProductiveResourceService resolveCapacity ProductiveResourcePresenter ProductiveResourceCostHistoryPresenter"` | 54 símbolos em 4 arquivos; confirmou o *blast radius*: `ProductiveResourceService`, `ProductiveResourcePresenter` e `ProductiveResourceCostHistoryPresenter` têm 2 chamadores cada em `ProductiveResourceController`; `resolveCapacity` é privado com 2 chamadores internos; `productiveResourceService` (frontend) tem 4 chamadores (`page.tsx`, `ResourceForm.tsx`, `[id]/page.tsx`, `[id]/custos/page.tsx`) |
| Leitura direta / busca convencional | Somente para complementar o índice: JSX das três telas, migrations, requests, presenters e helpers de teste |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| API | `http://127.0.0.1:8090/api/v1` (frontend Next.js 14 em dev, proxy para `gpros_grafica_dev_backend`) |
| Banco | MySQL `gpros_grafica_dev_mysql` — migrations `migrations-core` no lote `[11]` |
| Empresa | GPROS Gráfica (Teste) — CNPJ 11.222.333/0001-81 |
| Usuário | Administrador de Teste (perfil **Administrador**), login **real** pela tela `/login` |
| Navegador | Chrome 155 headless controlado por CDP (driver próprio `/tmp/gpros-base021-qa.mjs`, Node 22) |
| Viewport | 1600 × 1000 (deviceScaleFactor 1); captura 03 em página inteira (1585 × 2368) |
| Testes | Ambiente isolado `gpros-grafica-tests` (MySQL 8.0 exclusivo, sem portas publicadas) via `infrastructure/tests/run-suites.sh suites` |

### 0.3 Dados de homologação criados (HML)

| Registro | Conteúdo |
|---|---|
| **HML-021A** — "Impressora digital HML 02.1" | Criada **pela interface**: tipo Impressão digital, Ricoh Pro C7200, envelope **330 × 487 mm**, velocidade nominal **3.600 folhas/hora**, preparação **15 min**, custo hora-máquina **190,5000** e custo fixo **12,2500 → 45,9000** (alteração feita pela interface, somente do componente fixo) — 2 registros de histórico |
| **HML-021B** — "Impressora offset legada HML" | Criada via API como registro legado GRAF-BASE-02: capacidade **24.000 impressões/hora** (`capacity_unit = impressions`), sem `nominal_speed`, custo hora-máquina **210,5000**, custo fixo **35,7500** — deve permanecer preservado e sinalizado para revisão |

Os registros foram criados como um usuário faria (formulário e API autenticada, sem SQL direto) e permanecem no banco de desenvolvimento para reprodução das capturas.

---

## 1. Objetivo e critérios de aceite

A SPEC GRAF-BASE-02.1 completa o cadastro de recursos produtivos com os atributos exigidos pelo cálculo de operações gráficas, sem romper o modelo entregue em GRAF-BASE-02. Critérios de aceite adotados:

1. O cadastro passa a aceitar **largura máxima**, **altura máxima**, **velocidade nominal**, **unidade de velocidade**, **tempo de preparação** e **custo fixo de preparação**.
2. A capacidade legada (`capacity_per_hour` / `capacity_unit`) é **preservada integralmente**, sem conversão automática; registros com unidade sem equivalência (`impressions`) são **sinalizados para revisão**.
3. O histórico registra **os dois componentes** (hora-máquina e preparação fixa) em **uma linha por operação**, com `changed_components` identificando o que mudou.
4. Os contratos de API expõem os novos campos com os padrões já vigentes (`decimal` como string) e os rótulos derivados (`speed_unit_label`).
5. Listagem, formulário e histórico refletem os novos dados sem regressão visual; suítes, `tsc` e `build` verdes.

---

## 2. Backend — implementação

### 2.1 Migrations (aditivas, `backend/database/migrations-core`)

| Migration | Efeito |
|---|---|
| `2026_10_20_180000_add_capacity_and_setup_cost_to_productive_resources` | Adiciona `max_width_mm`, `max_height_mm`, `nominal_speed`, `speed_unit` (`string(30)`, validada na aplicação), `setup_time_minutes`, `capacity_review_required` (default `false`) e `fixed_setup_cost` (default `0`) em `productive_resources`; executa a **ponte determinística** dos registros legados |
| `2026_10_20_180100_add_fixed_setup_cost_to_productive_resource_cost_history` | Adiciona `previous_fixed_setup_cost` e `new_fixed_setup_cost` (**NULLABLE, sem backfill**) em `productive_resource_cost_history` |

Ponte de legado (executada uma única vez, sem converter unidade):

- unidade legada já pertencente à lista canônica (`sheets`, `units`, `linear_meters`, `square_meters`) → copia valor e unidade idênticos para `nominal_speed` / `speed_unit`, mantendo `capacity_review_required = false`;
- unidade sem equivalência explícita (`impressions`) ou capacidade sem unidade → **nada é convertido**; os dados originais permanecem em `capacity_per_hour` / `capacity_unit` e `capacity_review_required` passa a `true`.

As colunas novas do histórico são nullable de propósito: linhas anteriores não possuem informação de preparação fixa e **não recebem backfill** (seria histórico artificial).

### 2.2 Modelos

- `ProductiveResource`: novos campos em `$fillable`, casts decimais (`max_width_mm`, `max_height_mm`, `nominal_speed`, `setup_time_minutes`, `fixed_setup_cost`), `capacity_review_required` como `boolean` e a constante `SPEED_UNITS` (unidades com equivalência direta), usada por validação, ponte e presenter.
- `ProductiveResourceCostHistory`: `previous_fixed_setup_cost` / `new_fixed_setup_cost` em `$fillable` e cast decimal.

### 2.3 Serviço (`ProductiveResourceService`)

- `resolveCapacity()` centraliza a decisão: campos legados só são sobrescritos quando **enviados** (`array_key_exists`), o que distingue “chave ausente” de “null explícito”; quando `nominal_speed` não é enviado e o par legado tem unidade canônica, o valor é exposto em `nominal_speed`/`speed_unit` sem conversão.
- `capacity_review_required` é recalculado a cada escrita: **true** apenas quando a capacidade legada não tem leitura determinística **e** ainda não existe `nominal_speed`. Informar a velocidade nominal resolve a pendência **sem apagar nem converter** o valor legado.
- O histórico grava **uma linha por operação** com os dois componentes (valores anterior e novo) e `changed_components`.

### 2.4 Requests (`Store` / `Update`)

Validação e normalização dos novos campos: `max_width_mm`/`max_height_mm` (`numeric`, `min:0`), `nominal_speed` (par obrigatório com `speed_unit`, via `required_with`), `speed_unit` restrito às unidades canônicas (**`impressions` é rejeitada** com 422), `setup_time_minutes` e `fixed_setup_cost` (`numeric`, `min:0`), com mensagens de erro em pt-BR e normalização de `''` → `null`.

### 2.5 Presenters

- `ProductiveResourcePresenter`: expõe `max_width_mm`, `max_height_mm`, `nominal_speed`, `speed_unit`, `speed_unit_label`, `setup_time_minutes`, `fixed_setup_cost`, `capacity_review_required` e mantém `capacity_per_hour`/`capacity_unit` no contrato.
- `ProductiveResourceCostHistoryPresenter`: expõe `previous_fixed_setup_cost`, `new_fixed_setup_cost`, `changed_components` e `variation_percent` (calculado apenas sobre o custo hora-máquina; `0` quando não há variação e `null` quando não há base de comparação).

---

## 3. Frontend — implementação

### 3.1 Serviço (`frontend/services/productiveResourceService.ts`)

Novos tipos (`SpeedUnit`, `SPEED_UNIT_OPTIONS`) e campos em `ProductiveResource`, payloads e entradas de histórico; helpers de apresentação:

- `speedUnitLabel()` — rótulo pt-BR da unidade (`sheets` → “Folhas por hora”);
- `formatSpeed()` — velocidade nominal com unidade em texto único (`3.600 folhas por hora`), com **preferência por `speed_unit`** e fallback para a capacidade legada;
- `formatDimensions()` — envelope `330 × 487 mm`;
- `formatCapacity()` — número pt-BR (mantido também para a leitura legada).

### 3.2 Formulário (`ResourceForm.tsx`)

- Card **“Capacidade nominal e envelope de trabalho”** com `max_width_mm`, `max_height_mm`, `nominal_speed`, `speed_unit` (select com as unidades canônicas, hint explícito de que impressões/hora não é aceita) e `setup_time_minutes`.
- Capacidade legada (GRAF-BASE-02) exibida em campo **somente leitura** com a legenda “Preservada e somente leitura: não é convertida para a velocidade nominal”; o formulário **não envia** as chaves legadas, preservando o valor armazenado.
- Campo **“Custo fixo de preparação”** (opcional, vazio = zero) ao lado do custo hora-máquina.
- Alerta de revisão (`alert-warning`) para `capacity_review_required`, com conteúdo em um único contêiner textual (correção de layout descrita em §7.1).

### 3.3 Listagem (`recursos-produtivos/page.tsx`)

- Coluna **Capacidade** passa a exibir `formatSpeed()` (velocidade nominal com unidade canônica, fallback legado) e aplica o selo **“Revisar”** (`badge badge-suspended`) quando `capacity_review_required` é `true`.

### 3.4 Histórico (`recursos-produtivos/[id]/custos/page.tsx`)

- Novas colunas **Componentes**, **Custo fixo de preparação** e reequilíbrio de larguras; `COST_COMPONENT_LABELS` traduz `hourly_cost`/`fixed_setup_cost` e `changedComponentsSummary()` renderiza “Hora-máquina + Preparação fixa” ou **“Cadastro inicial”** quando `changed_components` está vazio (linhas migradas).
- Cabeçalho, alerta e rodapé atualizados para explicar que cada operação gera **um** registro com os dois componentes, sem sobrescrever valores anteriores.

### 3.5 Página de edição (`recursos-produtivos/[id]/page.tsx`)

A rota de detalhe reutiliza `ResourceForm` em modo `edit`; nenhuma alteração adicional foi necessária — os novos campos e o alerta de revisão aparecem automaticamente.


---

## 4. Compatibilidade com GRAF-BASE-02

| Situação | Comportamento |
|---|---|
| Recurso com capacidade legada em unidade canônica (`sheets`, `units`, `linear_meters`, `square_meters`) | Ponte copia valor e unidade para `nominal_speed`/`speed_unit`; **sem conversão**; `capacity_review_required = false` |
| Recurso com capacidade legada em `impressions` | Valor original **preservado**, `nominal_speed` permanece `null`, `capacity_review_required = true` e selo **“Revisar”** na listagem |
| Recurso legado recebe `nominal_speed` pela interface | A pendência é resolvida (`capacity_review_required = false`) **sem apagar nem converter** `capacity_per_hour`/`capacity_unit` |
| Atualização que não envia chaves legadas | Valores legados são mantidos (o frontend nunca envia `capacity_per_hour`/`capacity_unit`) |
| `speed_unit = impressions` na API | Rejeitada com **422** (`speed_unit.in`); a unidade legada só é aceita pelo campo legado, nunca como unidade canônica |
| Histórico anterior à complementação | `previous_fixed_setup_cost` / `new_fixed_setup_cost` ficam `NULL` (sem backfill) e `changed_components` vazio recebe o rótulo **“Cadastro inicial”** |

---

## 5. Testes automatizados

`backend/tests/Feature/ProductiveResourcesModuleTest.php` recebeu **5 novos testes** (o arquivo passou de 17 para 22 testes):

| Teste | Cobertura |
|---|---|
| `test_store_persists_technical_capacity_fields_and_fixed_setup_cost` | Persistência dos seis campos técnicos + `fixed_setup_cost`, normalização (`SHEETS` → `sheets`, `487.5` → `487.50`), `speed_unit_label`, ausência de capacidade legada e primeira linha de histórico com os dois componentes |
| `test_legacy_capacity_with_speed_equivalent_unit_is_bridged_without_conversion` | Ponte de legado `units` → `nominal_speed`/`speed_unit` **sem conversão**, com `capacity_review_required = false` |
| `test_impressions_capacity_is_preserved_and_flagged_until_nominal_speed_is_informed` | `impressions` preservada e sinalizada; atualização **sem as chaves legadas** mantém o valor e a velocidade nominal resolve a revisão |
| `test_nominal_speed_requires_unit_and_rejects_impressions_as_speed_unit` | `required_with` nos dois sentidos e rejeição de `impressions` como `speed_unit` (422) |
| `test_update_records_one_history_row_per_operation_with_both_cost_components` | Duas operações → **duas** linhas (total 3 com o cadastro), valores anteriores/novos dos dois componentes, `changed_components` (`['fixed_setup_cost']` e `['hourly_cost','fixed_setup_cost']`), `variation_percent` (`0` e `20`) e usuário responsável |

Execução focada no arquivo: **`OK (22 tests, 236 assertions)`**.

---

## 6. Verificação técnica

### 6.1 Suítes (ambiente isolado, execução serial)

```
infrastructure/tests/run-suites.sh suites
unit     EXIT=0 DURATION=5s  OK (19 tests, 288 assertions)
feature  EXIT=0 DURATION=25s OK (158 tests, 2568 assertions)
full     EXIT=0 DURATION=13s OK (177 tests, 2856 assertions)
steps_failed=0 suite_exit=0 suites_ran=1
```

Evidências do runner em `/private/tmp/gpros-inf-p1/out/` (`summary.txt`, `unit.log`, `feature.log`, `full.log`, `migrate.log`, `migrate-status.log`). O banco de testes foi migrado pelo fluxo oficial (`php artisan migrate --force`, somente `migrations-core`).

### 6.2 Frontend

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | **exit 0**, nenhuma saída |
| `npx next build` | **sucesso** — 35 rotas geradas; `/recursos-produtivos` (Dynamic), `/recursos-produtivos/novo` (Static) e `/recursos-produtivos/[id]` + `[id]/custos` compilados sem erro |

### 6.3 Banco de dados (dev)

`php artisan migrate:status` confirma as duas migrations no lote `[11]`:

```
2026_10_20_180000_add_capacity_and_setup_cost_to_productive_resources .... [11] Ran
2026_10_20_180100_add_fixed_setup_cost_to_productive_resource_cost_history  [11] Ran
```


---

## 7. Homologação em navegador real

Driver CDP próprio (`/tmp/gpros-base021-qa.mjs`, Node 22 + Chrome 155 headless), sessão real de `Administrador de Teste` na empresa `GPROS Gráfica (Teste)`, login pela tela `/login`. Resultado consolidado: **17/17 verificações aprovadas**.

| # | Verificação | Resultado |
|---|---|---|
| 1 | Tela de login renderizada (`title="Gpros - SaaS"`) | PASS |
| 2 | Login real pela interface (`admin@gpros-grafica.test` · `GPROS Gráfica (Teste)`) | PASS |
| 3 | Recurso legado (`impressions`) criado via API autenticada | PASS |
| 4 | Backend preserva `24000.00`/`impressions`, `nominal_speed = null` e `capacity_review_required = true` | PASS |
| 5 | Formulário expõe envelope, velocidade nominal e custo fixo | PASS |
| 6 | Cadastro pela interface concluído (aviso “cadastrado com sucesso”) | PASS |
| 7 | Persistência: `330.00 × 487.00`, `3600.00`/`sheets`, `setup 15.00`, `fixed_setup_cost 12.2500`, revisão `false` | PASS |
| 8 | Listagem exibe `3.600 folhas por hora` | PASS |
| 9 | Listagem exibe a capacidade legada `24.000 impressões por hora` | PASS |
| 10 | Listagem sinaliza o legado com o selo **Revisar** | PASS |
| 11 | Recurso legado: alerta “não foi convertido” + capacidade **somente leitura** (`24.000 · Impressões por hora`) | PASS |
| 12 | Alteração **apenas** do custo fixo pela interface (`12,25` → `45,90`) | PASS |
| 13 | Backend mantém `hourly_cost 190.5000`, atualiza `fixed_setup_cost 45.9000`, histórico com 2 registros | PASS |
| 14 | Histórico lista uma linha por operação | PASS |
| 15 | Histórico identifica os componentes (`Hora-máquina`, `Preparação fixa`) | PASS |
| 16 | Histórico identifica a origem (componentes na operação; “Cadastro inicial” para linhas migradas) | PASS |
| 17 | Histórico exibe os dois componentes por linha (`12,25 → 45,90` e `190,50`) | PASS |

### 7.1 Evidências visuais

| Arquivo | Conteúdo |
|---|---|
| `docs/reports/evidence/GRAF-BASE-02.1/01-listagem-capacidade-e-revisao.png` | Listagem filtrada por `HML-021`: velocidade nominal `3.600 folhas por hora`, capacidade legada `24.000 impressões por hora` e selo **Revisar** no registro legado |
| `docs/reports/evidence/GRAF-BASE-02.1/02-formulario-capacidade-tecnica.png` | Formulário de cadastro com envelope (330 × 487 mm), velocidade nominal 3600 + unidade “Folhas por hora”, preparação 15 min, custo hora-máquina 190,50 e custo fixo 12,25 |
| `docs/reports/evidence/GRAF-BASE-02.1/03-formulario-capacidade-legada-preservada.png` | Edição do recurso legado (página inteira): alerta de revisão, campo “Capacidade legada (GRAF-BASE-02)” somente leitura com `24.000 · Impressões por hora` e custo fixo 35,7500 |
| `docs/reports/evidence/GRAF-BASE-02.1/04-historico-custos-duas-componentes.png` | Histórico com 2 registros: linha da alteração (`190,50 → 190,50`, `12,25 → 45,90`, variação `0,00%`, componentes “Preparação fixa”) e linha do cadastro inicial |

---

## 8. Rastreabilidade — requisito → implementação → evidência

| Requisito | Implementação | Evidência |
|---|---|---|
| Envelope máximo de trabalho | Migration `180000` (`max_width_mm`/`max_height_mm`), request, presenter e card de capacidade no formulário | Evidência 02; teste `test_store_persists_technical_capacity_fields_and_fixed_setup_cost` |
| Velocidade nominal com unidade canônica | `nominal_speed` + `speed_unit` (lista `SPEED_UNITS`), `speedUnitLabel`, `formatSpeed` | Evidências 01/02; testes 1–4 |
| Tempo de preparação | `setup_time_minutes` (request, model, presenter, formulário) | Evidência 02; teste 1 |
| Custo fixo de preparação | `fixed_setup_cost` (`decimal(15,4)`, default 0) no recurso e no histórico | Evidências 02/03/04; testes 1 e 5 |
| Preservação do legado sem conversão | Ponte determinística na migration + `array_key_exists` no serviço + campo somente leitura | Evidência 03; testes 2 e 3 |
| Sinalização de revisão | `capacity_review_required` + selo “Revisar” + alerta no formulário | Evidências 01/03; teste 3 |
| Histórico com dois componentes por operação | Colunas `previous_fixed_setup_cost`/`new_fixed_setup_cost`, `changed_components`, presenter e tela de histórico | Evidência 04; teste 5 |
| Contratos e validações | Requests com `required_with`, `Rule::in`, mensagens pt-BR; presenters com rótulos | Teste 4 (`422` para `impressions`) |


---

## 9. Ressalvas e recomendações

### 9.1 Ajuste de layout aplicado durante a homologação

O alerta de revisão e o alerta de custo vigente do formulário usavam texto e `<strong>` como filhos diretos de `.alert` (que é `display: flex` com `gap: 12px`), o que transformava cada fragmento de texto em um item flex e produzia espaçamento irregular entre palavras. O conteúdo dos dois alertas foi envolvido em um único `<span>`, mantendo as classes do UI kit. Correção validada na captura 03.

### 9.2 Ressalvas cosméticas (não bloqueantes)

- Em 1600 px, o cabeçalho da tela de edição mantém três ações (`Super Agente`, `Histórico de custo`, `Voltar`); o `header-actions` usa `flex-wrap` e o botão “Voltar” desce para a segunda linha. Comportamento herdado do UI kit, sem sobreposição de elementos.
- `frontend/components/ui/Table.tsx` permanece como camada de compatibilidade; a tela usa `DataGrid` e `cpanel-tab`, conforme os padrões obrigatórios.

### 9.3 Recomendações

1. Revisar os cadastros sinalizados (`capacity_review_required = true`) informando a velocidade nominal na unidade correta; o valor legado permanece visível e intacto.
2. Ao consumir capacidade em cálculos de operação, usar **exclusivamente** `nominal_speed`/`speed_unit` e tratar `capacity_review_required` como pendência de cadastro, nunca como valor convertido.
3. Ao evoluir as unidades canônicas, manter `speed_unit` como `string` validada na aplicação (evita `ALTER` de enum) e ampliar `SPEED_UNITS` + `SPEED_UNIT_OPTIONS` em conjunto.

### 9.4 Fora de escopo (não executado)

- Conversão retroativa de `impressions` para unidade canônica (a SPEC veda conversão automática).
- Uso da capacidade e do custo fixo em motores de cálculo de operação e proposta comercial (etapas seguintes).
- Backfill de `previous_fixed_setup_cost`/`new_fixed_setup_cost` em linhas históricas anteriores.

---

## 10. Arquivos desta entrega

### 10.1 Backend (novos)

| Arquivo | Papel |
|---|---|
| `backend/database/migrations-core/2026_10_20_180000_add_capacity_and_setup_cost_to_productive_resources.php` | Colunas técnicas + ponte de legado |
| `backend/database/migrations-core/2026_10_20_180100_add_fixed_setup_cost_to_productive_resource_cost_history.php` | Componentes fixos no histórico |
| `backend/app/Modules/ProductiveResources/` | Módulo completo (models, requests, service, presenters, controller, rotas) |
| `backend/tests/Feature/ProductiveResourcesModuleTest.php` | 22 testes de feature (5 adicionados nesta etapa) |

### 10.2 Frontend (novos/alterados)

| Arquivo | Alteração |
|---|---|
| `frontend/services/productiveResourceService.ts` | Tipos, payloads e formatadores (`formatSpeed`, `formatDimensions`, `speedUnitLabel`) |
| `frontend/app/(main)/recursos-produtivos/ResourceForm.tsx` | Card de capacidade técnica, legado somente leitura, custo fixo, alerta de revisão (conteúdo em `<span>`) |
| `frontend/app/(main)/recursos-produtivos/page.tsx` | Coluna Capacidade com `formatSpeed` + selo “Revisar” |
| `frontend/app/(main)/recursos-produtivos/[id]/custos/page.tsx` | Colunas Componentes / Custo fixo de preparação e textos do histórico |

### 10.3 Documentação e evidências

| Arquivo | Papel |
|---|---|
| `docs/reports/GRAF-BASE-02.1-relatorio-entrega.md` | Este relatório |
| `docs/reports/evidence/GRAF-BASE-02.1/01…04*.png` | Capturas de homologação (listagem, formulário, legado, histórico) |

---

## 11. Conclusão

**CONCLUÍDO.** A capacidade técnica (envelope, velocidade nominal canônica e tempo de preparação) e o **custo fixo de preparação** estão implementados de ponta a ponta no módulo de Recursos produtivos:

- schema evoluído de forma **aditiva**, com ponte determinística do legado e **sem conversão de unidade**;
- contratos de API, validações e presenters atualizados, com rejeição explícita de `impressions` como unidade canônica;
- histórico append-only registrando **os dois componentes em uma linha por operação**, com `changed_components`;
- formulário, listagem e histórico coerentes, incluindo o selo **“Revisar”** e o campo legado somente leitura;
- **177 testes** verdes na suíte completa (22 no módulo), `tsc --noEmit` e `next build` sem erros;
- **17/17** verificações de homologação aprovadas em navegador real, com 4 capturas de evidência.

Registros legados em `impressions` permanecem funcionais e sinalizados para revisão humana, sem qualquer perda ou conversão automática de dados.

---

## Anexo A — Comandos de reprodução

```bash
# 1. Migrations no ambiente de desenvolvimento (somente migrations-core)
docker exec gpros_grafica_dev_backend php artisan migrate
docker exec gpros_grafica_dev_backend php artisan migrate:status

# 2. Suítes no ambiente isolado (MySQL 8.0 exclusivo, execução serial)
infrastructure/tests/run-suites.sh suites

# 3. Teste focado no módulo
docker run --rm --network gpros_grafica_tests_network \
  --env-file "$HOME/.config/gpros-grafica-tests/runner.env" -e APP_ENV=testing \
  -v "$PWD/backend":/var/www/html -v "$PWD/frontend":/var/www/frontend:ro \
  -v "$PWD/infrastructure/tests/checks":/var/www/checks:ro \
  -v "$HOME/.config/gpros-grafica-tests/credentials":/run/gpros-creds \
  -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit tests/Feature/ProductiveResourcesModuleTest.php --colors=never

# 4. Frontend
cd frontend && npx tsc --noEmit && npx next build

# 5. Homologação em navegador real (Chrome headless + CDP, sessão real)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
  --remote-debugging-port=9223 --remote-allow-origins='*' \
  --user-data-dir=/tmp/gpros-base021-chrome --no-first-run --disable-gpu about:blank &
node /tmp/gpros-base021-qa.mjs
```

