# TAREFA 9 — Orçamento real de 3 linhas no navegador (Pacote 1B, sem injeção)

**Branch:** `feat/comercial-fluxo-orcamento` · **HEAD:** `a740849` · **Push:** não
**Data:** 2026-12-02 · **Roteiro:** `docs/reports/evidence/TAREFA-9/gpros-tarefa9-qa.mjs`
**Execução:** `2026-12-02T12:47:42.168Z` → `2026-12-02T12:47:54.053Z` (11,9 s)
**Veredito:** **12/12 verificações aprovadas · 0 falhas · exit 0 · zero injeção de resposta**

---

## 1. O que esta tarefa provou — e o que a anterior não provava

O Pacote 1B (commit `a740849`) foi harmonizado em navegador real, mas com as respostas de
custo e preço **inventadas** pelo roteiro via `Fetch.fulfillRequest`. Aquilo provou que a
tela **apresenta** o contrato; não provou que o caminho inteiro — formulário → API →
motor de custo → snapshot → grade → totais — funciona com dado real, nem que a escrita
acontece.

Esta rodada fecha essa lacuna: **nenhum `Fetch.enable`, nenhum `Fetch.fulfillRequest`**
(§8). Toda resposta veio do backend do ambiente, e toda escrita foi a escrita real do
produto:

| Escrita | Rota | Ocorrências |
| --- | --- | --- |
| login | `POST /api/v1/auth/login` | 1 (`200`) |
| abrir rascunho | `POST /api/v1/commercial/quotes` | 1 (`201`) |
| simular — **expectativa**, antes de qualquer clique | `POST /api/v1/commercial/quotes/preview` | 3 (`200`) |
| simular — **pela tela**, uma por linha | `POST /api/v1/commercial/quotes/preview` | 3 (`200`) |
| incluir linha | `POST /api/v1/commercial/quotes/92/items` | 3 (`201`) |
| descartar | `PATCH /api/v1/commercial/quotes/92/discard` | 1 (`200`) |

Total: **12 escritas**, todas na lista de permitidas (V10).

## 2. Ambiente e ator

- Frontend local `http://localhost:8090` (`next dev`), backend no mesmo host sob `/api/v1`,
  MySQL 8 em `gpros_grafica_dev_mysql`.
- Operador lido de fora do repositório
  (`~/.config/gpros-grafica-core/core-credentials.json`), mascarado na evidência como
  `a****@gpros-grafica.test`; a senha nunca é gravada (o corpo do `POST /auth/login` sai
  redigido no JSON).
- Empresa 2 · cliente 1 (Douglas Jones Lopes) · 14 configurações não arquivadas ·
  1 política publicada (`HOMOLOG B2-DEV-05 - 20/11/2026 11:30` v1, id 1) · 2 rascunhos
  antes da rodada.
- Nenhum seeder, fixture, migration ou dependência: os dados são os do ambiente.

## 3. Por que a verificação não é tautológica

1. **A expectativa nasce antes do clique.** O roteiro chama `pricing-policies`,
   `customers`, `configurations?exclude_archived=1` e a contagem de rascunhos; depois
   monta o payload **igual ao do produto** (`buildQuoteItemPayload`) e chama
   `POST /quotes/preview` ele mesmo. Os números esperados de cada linha (custo, preço,
   medida resolvida, procedência) são esses — a tela só passa se pintar exatamente eles.
2. **A configuração de cada linha é descoberta por tentativa, com rastro.** `findLine`
   testa candidatas até achar uma com `cost.ready = true`, sem bloqueios, preço total
   numérico e a procedência de medida pretendida; **cada candidata recusada fica no
   JSON** (`tried`). Nesta rodada a primeira candidata serviu nas três linhas
   (`tried = 1`), e as três linhas usaram origens diferentes:
   `configuration` (herdada), `line` (`1,5 × 0,5 m`) e `none` (sem medida).
3. **O vocabulário é cópia local.** `medida da linha`, `medida da configuração`,
   `sem medida`, `Rascunho`, `Descartado` são constantes do roteiro, não importadas de
   `lib/commercialQuote.ts`: se a tela mudasse a cópia, a verificação quebraria.
4. **A frase de procedência é reconstruída, não raspada.** O roteiro monta
   “Este orçamento mistura medida própria e medida herdada. Procedência da medida nas
   linhas: 1 com medida da linha · 1 herdando a medida da configuração · 1 sem medida.”
   a partir da expectativa e compara com o texto renderizado — e a comparação bateu
   caractere a caractere.
5. **Números comparados com tolerância `5e-5`**, não com `===`, para sobreviver ao
   ida-e-volta `decimal(18,4) ↔ float ↔ string` do JSON.

## 4. Cenários verificados

| # | Verificação | O que ficou provado |
| --- | --- | --- |
| V0 | `login` | login real com sessão **utilizável** (`GET /auth/me` 200), redirecionamento para fora de `/login`, token não nulo |
| V1 | `expectativa` | expectativa derivada da API antes de qualquer clique: política `HOMOLOG B2-DEV-05 …` v1 (id 1), cliente 1, 14 configurações (8 medidas / 6 sem medida), 2 rascunhos, e as 3 linhas com custo `456.5600` / `913.1200` / `91.4011` e preço `570.70` / `1141.40` / `114.25`; subtotal esperado `1826.35` |
| V2 | `rascunho-aberto` | o caminho do operador (cliente no `SearchableSelect` → “Abrir rascunho”) abriu **um** rascunho (`#92`), painel “Orçamento #92”, situação `Rascunho`, grade vazia com estado inicial, **sem** barra de bloqueio e **sem** nota de procedência (não há linha ainda) |
| V3 | `politica-preselecionada` | o seletor já vem na política **publicada** e na **versão vigente**: o controle renderiza `HOMOLOG B2-DEV-05 - 20/11/2026 11:30v1▾` (o separador entre título e versão é CSS, não texto), idêntico ao `pricing-policies` da API, e o aviso de fallback **não** aparece |
| V4 | `linha-1-configuration` | linha 1 (`#18`, `HML04B-LUM · Letreiro luminoso em LED (04.B)`) pela **medida da configuração** (`0,85 × 0,45 m` = `0,3825 m²`): a prévia pintou `R$ 456,56` de custo e `R$ 570,70` de preço — os mesmos do `POST /preview` —, com `25% · markup padrão` e `Política v1`; a inclusão criou a linha e limpou o formulário |
| V5 | `linha-2-line` | linha 2, mesma configuração, com **medida declarada na linha** (`1,5 × 0,5 m` = `0,75 m²`, Q = 2): `R$ 913,12` / `R$ 1.141,40`, custo e preço **unitários** iguais aos da linha 1 (`456,56` / `570,70`) — a medida muda, a conta por unidade não |
| V6 | `linha-3-none` | linha 3 (`#12`, `HML04B-DIG · Cartao de visita 4/4 - impressao digital (04.B)`) **sem medida**: `R$ 91,40` / `R$ 114,25`, com o unitário mostrando as 4 casas (`R$ 91,4011`) |
| V7 | `grade-procedencia` | depois de `#quote-page-reload`, a grade tem **3 linhas**, cada uma com `data-measure-source` próprio (`configuration`, `line`, `none`), medida/área/selo exatamente como a expectativa, e a frase de procedência **idêntica** à reconstruída |
| V8 | `persistencia` | `GET /quotes/92`: 3 itens; por linha, `measure_source`, `quantity`, `unit_price`, `total_price`, `width_m`, `height_m`, `area_m2` iguais à expectativa (tolerância `5e-5`) e **3 snapshots novos** de custo e de preço; `subtotal`/`total` da API `1826.35`; na tela `R$ 1.826,35` nos dois lugares; situação `draft` |
| V9 | `descarte` | descarte em dois passos (proposta → confirmação): situação `Rascunho` → `Descartado` na tela e `discarded` na API, formulário de inclusão removido, aviso “O orçamento sai da lista e não aceita mais itens…”, contagem de rascunhos **2 → 2** |
| V10 | `sem-injecao-sem-escrita-extra` | **zero** métodos do domínio `Fetch` no CDP; 12 escritas, todas na lista esperada; **zero** escrita inesperada, **zero** `5xx`, **zero** requisição falhada |
| V11 | `medida-ux` | **10 cliques** do clique em “Abrir rascunho” até a 3ª linha persistida, em **4,5 s**; sem promessa não tratada |

## 5. Medida de UX (o número que a tarefa pedia)

Contador instalado por `Page.addScriptToEvaluateOnNewDocument` num listener de `click`
em fase de captura: conta clique do operador **e** clique do driver, porque o driver
chama `el.click()` de verdade.

| Métrica | Medido |
| --- | --- |
| Cliques: “Abrir rascunho” → 3ª linha persistida | **10** |
| Sequência | `quote-open-submit` · `quote-item-configuration` × 3 (gatilho) · opção do `SearchableSelect` × 3 (`#18`, `#18`, `#12`) · `quote-item-submit` × 3 |
| Tempo total do mesmo trecho | **4.511 ms** (`elapsed_seconds: 4.5`) |
| Primeira prévia pintada | **1.040 ms** após o clique de abrir |
| 1ª linha: prévia → persistida | 294 ms |
| 2ª linha: prévia → persistida | 282 ms |
| 3ª linha: prévia → persistida | 286 ms |
| Promessas não tratadas / erro de console | **0 / 0** |

Cronologia medida (`timeline`, ms desde a expectativa): `open-click` 1.795 · `draft-opened`
1.905 · `line1-preview-shown` 2.835 · `line1-persisted` 3.129 · `line2-preview-shown`
4.436 · `line2-persisted` 4.718 · `line3-preview-shown` 6.020 · `line3-persisted` 6.306.

Leitura: três linhas com origens de medida diferentes custam **10 cliques** (1 de abertura
+ 2 por linha de seleção + 1 de inclusão) e **4,5 s** do clique em “Abrir rascunho” até a
terceira linha gravada, em ambiente local — a primeira linha absorve o aquecimento do
`next dev` (1.040 ms até a primeira prévia); da segunda em diante o ciclo
prévia → gravação estabiliza em **~285 ms**.

## 6. Prova independente no banco (SQL somente-leitura)

`docker exec gpros_grafica_dev_mysql mysql … -e "SELECT …"` — nenhum `INSERT`,
`UPDATE` ou `DELETE`. O orçamento `#92` e os snapshots:

| Item | `quote_id` | `cfg` | `width_m` | `height_m` | custo (`result.totals.total`) | `measures.source` | `area_m2` | preço (`total_price`) | snapshots custo/preço |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 39 | 92 | 18 | `NULL` | `NULL` | `456.5600` | `configuration` | `0.3825` | `570.70` | 227 / 47 |
| 40 | 92 | 18 | `1.5000` | `0.5000` | `913.1200` | `line` | `0.7500` | `1141.40` | 228 / 48 |
| 41 | 92 | 12 | `NULL` | `NULL` | `91.4011` | `none` | `NULL` | `114.25` | 229 / 49 |

Detalhes que só o banco mostra e que confirmam o desenho:

- `quote_items.width_m/height_m` são **`NULL` na linha 1** porque ali a medida é
  **herdada** da configuração — a medida efetiva viaja no bloco `measures` do snapshot
  (`0.8500 × 0.4500`, `source: configuration`). É a separação “o que a linha declarou” ×
  “o que foi usado no cálculo”.
- `quote_item_price_snapshots` guarda `pricing_policy_version_id = 1` e
  `markup_percent = 25.0000` nas três linhas; `unit_price` `570.700000` nas duas
  primeiras (mesma configuração, quantidade 1 e 2) e `114.250000` na terceira.
- `result.setup_batches` = `1`, `2` e `1`: a preparação foi recalculada por lote em
  função da quantidade, não copiada.
- `quotes` `#92`: `status = discarded`, `subtotal = total = 1826.35` — o descarte
  **preserva** o valor calculado e não apaga as linhas (3 itens vivos).

## 7. Delta de banco antes/depois (`/tmp/t9-baseline.sql`, 13 `SELECT`)

Linha de base tirada **depois** da primeira execução válida (`#91`) e comparada após a
segunda (`#92`); o formato do delta é o mesmo em cada rodada.

| Métrica (`company_id = 2`) | Antes | Depois | Δ |
| --- | --- | --- | --- |
| `quotes` | 13 | 14 | **+1** |
| `quotes` `draft` | 2 | 2 | **0** |
| `quotes` `discarded` | 11 | 12 | **+1** |
| `quote_items` | 9 | 12 | **+3** |
| `quote_item_cost_snapshots` | 14 | 17 | **+3** |
| `quote_item_price_snapshots` | 14 | 17 | **+3** |
| `audit_log` | 280 | 291 | **+11** |
| `quote_item_configurations` | 14 | 14 | **0** |
| `quote_item_configurations` arquivadas | 0 | 0 | **0** |
| `MAX(quotes.id)` / `MAX(quote_items.id)` / `MAX(cost_snapshot.id)` | 91 / 38 / 226 | 92 / 41 / 229 | +1 / +3 / +3 |

Leitura: o roteiro **não encostou** em configuração, cliente, política, ficha técnica,
recurso, material ou permissão. As 11 linhas de `audit_log` são exatamente
1 orçamento + 3 itens + 3 snapshots de custo + 3 de preço + 1 descarte — nenhuma escrita
fora do caminho, o que confirma por terceira via (a auditoria do próprio produto) o que
o `V10` mediu na rede.

## 8. Prova de que não houve injeção

O contador de métodos CDP registra **todo** comando enviado ao navegador. Ele é gravado na
verificação `V10` (`checks[10].cdp_methods`, `fetch_domain_methods`):

| Método CDP | Chamadas |
| --- | --- |
| `Target.createTarget` / `Target.attachToTarget` | 1 / 1 |
| `Page.enable` / `Network.enable` / `Runtime.enable` | 1 / 1 / 1 |
| `Network.setCacheDisabled` / `Page.addScriptToEvaluateOnNewDocument` | 1 / 1 |
| `Page.navigate` | 2 (`/login`, `/orcamentos`) |
| `Runtime.evaluate` | 174 |
| `Page.captureScreenshot` | 7 |
| **domínio `Fetch`** | **0** (`fetch_domain_methods: []`) |

`injection_used: false`. Sem `Fetch.enable` não há intercepção; logo **toda** resposta que a
tela recebeu veio do backend. O JSON guarda **116 requisições** observadas (método, caminho,
status, `failure`, etapa e `postData` com a senha redigida) e, dentro do `V10`, as 12
escritas com `method`/`path`/`status`/`step` — todas dentro da lista permitida
(`auth/login`, `quotes`, `quotes/preview`, `quotes/{id}/items`, `quotes/{id}/discard`),
`5xx` = 0 e requisições falhadas = 0.

## 9. Regressão do frontend do Pacote 1B (sem tocar em código)

| Verificação | Resultado |
| --- | --- |
| `npm run test:commercial-quote` | **79 testes · 79 pass · 0 fail** (`duration_ms` 408) |
| `npx tsc --noEmit` | **exit 0** |

Nada de produto foi alterado nesta tarefa: o artefato é evidência + relatório.

## 10. Achados

**Do roteiro (2, corrigidos na fase):**

1. **`discard_hint` lia o aviso depois de ele desaparecer.** O `#quote-discard-hint`
   existe só enquanto a confirmação está em tela; lido após o clique de confirmar vinha
   `null` — e a verificação passava pela presença anterior, registrando um campo vazio.
   Corrigido: o texto é lido **antes** de confirmar
   (“O orçamento sai da lista e não aceita mais itens; o registro continua consultável
   pela identificação interna.”).
2. **As capturas 05 e 06 saíam idênticas** (mesmo SHA-256): a 06 era tirada logo após a
   05, sem mudança de estado. Corrigido com `scrollIntoView({ block: 'center' })` no
   `#quote-total` antes da captura, para que a 06 mostre o bloco de totais — agora as
   duas provam coisas diferentes (`7ad4d03…` × `1eb786d…`).

**De produto (1, cópia — não corrigido nesta tarefa):**

3. **`QUOTE_ITEM_MEASURE_REFERENCE_NONE` promete uma recusa incondicional que o backend
   não pratica.** Para a configuração `#12` (sem medida) o formulário exibiu
   “A configuração #12 não tem medida informada: sem medida na linha, a inclusão é
   **recusada** (`configuration.measure_missing`).”; o `POST .../items` real respondeu
   **`201`** e a linha foi gravada com `measure_source: none` — porque
   `configuration.measure_missing` só é emitido quando **uma regra aplicável consome
   área** (`QuoteItemMeasureResolver::requireArea`, único chamador em
   `ItemCostEffectApplier::setMaterialConsumption`), e essa configuração não tem regra
   geométrica: a própria mensagem do catálogo é “Informe largura e altura: **a regra
   {regra} consome por área**.” (`ItemCostCodes::MESSAGES`). O texto está correto no
   código-fonte (`frontend/lib/commercialQuote.ts:604-607` reconhece a condicional), mas a
   cópia na tela perdeu a condição. Sugestão: “a inclusão é recusada **se alguma regra de
   custo consumir área**”. Não corrigido aqui para manter a rodada sem alteração de produto.

**Artefato de evidência (1, cosmético):** o JSON sai com `"steps": {}`; o detalhe por
verificação está em `checks[]` (é de lá que saem todos os números deste relatório).
Nada se perdeu — o mapa `steps` simplesmente não é populado pelo roteiro.

---

## 11. Matriz ENTREGUE / NÃO ENTREGUE (Tarefa 8)

Cada linha é o que o Pacote 1B se propôs a entregar (escopo dos commits `2251f5e`,
`45328f3`, `fd5b428`, `a740849` + o que a 1A entregou e o 1B consome). O estado é o
**medido agora**, com a fonte declarada; onde a prova desta rodada não alcança, a linha
diz exatamente o que falta.

| # | Entregável | Estado | Evidência desta rodada | O que falta, se não fechado |
| --- | --- | --- | --- | --- |
| 1 | Abrir rascunho pelo caminho do operador | **ENTREGUE** | V2: 1 `POST /quotes` `201`, painel `#92`, grade vazia, sem bloqueio | — |
| 2 | Política publicada pré-selecionada na versão vigente | **ENTREGUE** | V3: controle renderiza `HOMOLOG B2-DEV-05 - 20/11/2026 11:30v1` = `pricing-policies` da API; fallback oculto | — |
| 3 | Declaração da medida na linha (1A) | **ENTREGUE** | V5 + banco: `1.5000 × 0.5000` em `quote_items`, `measures.source = line` no snapshot | — |
| 4 | Procedência da medida no orçamento (própria × herdada × ausente) | **ENTREGUE** | V7: 3 linhas com `data-measure-source` distintos + frase de procedência idêntica à reconstruída; V8 confirma no `GET` | — |
| 5 | Custo e preço por linha com snapshot congelado | **ENTREGUE** | V4–V6 (prévia = servidor) e snapshots `227/47`, `228/48`, `229/49`, todos com `composition_hash`/`cost_hash`/`price_hash` de 64 caracteres | — |
| 6 | Preço pela política publicada (markup aplicado) | **ENTREGUE** | banco: `pricing_policy_version_id = 1`, `markup_percent = 25.0000` nas 3 linhas; `unit_price` coerente | — |
| 7 | Grade com as linhas + totais após recarregar a página | **ENTREGUE** | V7/V8: 3 linhas, `R$ 1.826,35` na tela e `1826.35` na API | — |
| 8 | Descarte do rascunho sem deixar resíduo | **ENTREGUE** | V9: `Descartado`/`discarded`, itens preservados (3), rascunhos `2 → 2`, `audit_log +1` | — |
| 9 | Simulação com debounce, `AbortController` e descarte de resposta velha | **PARCIAL** | 3 prévias pela tela (uma por linha) + 3 da expectativa, todas `200`; `quotePreviewScheduler` coberto por teste unitário (dentro dos 79) | A **corrida** (rajada + resposta atrasada) não foi exercitada no fluxo real: cada linha teve **uma** prévia. A prova existente é a do 1B, com resposta segurada por injeção |
| 10 | Inclusão bloqueada quando o custo não está pronto (barra com códigos) | **PARCIAL** | caminhos felizes provados nas 3 linhas; `#quote-item-blocked` nunca apareceu porque **nenhuma** das 3 configurações escolhidas recusou (`tried = 1`) | Falta um caso **real** de `cost.status = blocked` (configuração com material de custo zero) no ambiente de DEV para provar a barra sem injeção |
| 11 | Falha de inclusão preserva o rascunho e a seleção (1B V9) | **NÃO ENTREGUE** nesta rodada | nenhum `422` real ocorreu: as 3 inclusões foram `201` | Precisa de uma configuração que gere `422` (regra que consome área sem medida, ou custo bloqueado) para reexecutar o cenário sem injeção |
| 12 | Zero injeção de resposta / zero escrita inesperada | **ENTREGUE** | V10: `fetch_domain_methods: []`, 12 escritas na lista esperada, 0 `5xx`, 0 falha de rede; `audit_log +11` confirma | — |
| 13 | Medida de UX (cliques e tempo até a 3ª linha) | **ENTREGUE** | V11: **10 cliques**, **4.511 ms**, 0 promessa não tratada | — |
| 14 | Regressão unitária do frontend comercial | **ENTREGUE** | `npm run test:commercial-quote` → **79/79**, `tsc --noEmit` → exit 0 | — |
| 15 | Suíte oficial do backend | **NÃO EXECUTADA** nesta tarefa | nenhum arquivo de backend, motor ou contrato foi tocado aqui | Último resultado registrado é o da Tarefa 6 (Pacote 1A): **618 testes / 11.083 asserções**, exit 0. Reexecutar antes do push se o pacote for fechado |
| 16 | `next build` | **NÃO EXECUTADA** nesta tarefa | nenhum arquivo de `frontend/` alterado | Rodar antes do push do pacote (a Tarefa anterior registrou 49 rotas) |
| 17 | Publicação do Pacote 1B no remoto | **NÃO ENTREGUE** | `git status` com 4 entradas não commitadas; `ls-remote` mostra `main`, `backup/comercial-2026-11-30` e `feat/comercial-medida-linha`, **sem** a branch do fluxo | Commit da evidência + relatório e push de `feat/comercial-fluxo-orcamento` (sem `--force`) |
| 18 | Cópia do formulário condiz com o que o backend faz | **NÃO ENTREGUE** | §10.3: a tela diz “a inclusão é recusada” e o `POST` devolveu `201` para a configuração sem medida e sem regra geométrica | Reescrita condicional da constante `QUOTE_ITEM_MEASURE_REFERENCE_NONE` (1 linha + teste de cópia) |

Resumo: **11 de 18 ENTREGUE**, **2 PARCIAL** (corrida da simulação e barra de bloqueio em
fluxo real), **3 NÃO ENTREGUE** (falha de inclusão em fluxo real, publicação no remoto e
cópia condicional) e **2 não executadas** por não haver código tocado (suíte do backend e
`next build`).

## 12. Limitações declaradas

- **Latência é medida de ambiente local** (`next dev` + Docker no mesmo host), não meta de
  desempenho. A primeira linha sempre paga o aquecimento do compilador.
- **A escolha da configuração é por tentativa** (`findLine`). Isso torna o roteiro
  resistente a mudança de dado, mas significa que a rodada prova o caminho para *alguma*
  configuração utilizável — não para uma configuração fixa nomeada. O JSON registra a
  candidata escolhida e as recusadas.
- **Uma única política publicada** no ambiente: a metade “não pré-seleciona política sem
  versão publicada” segue coberta apenas por teste unitário (como já registrado no 1B).
- **A linha sem medida** (`none`) tem custo por quantidade (`91.4011`), não por área; a
  rodada prova que a tela e o banco concordam, não que essa é a regra desejada.
- **A medida declarada não alterou a aritmética desta rodada.** As linhas 1 e 2 usam a
  mesma configuração e o mesmo custo unitário (`456,56`); declarar `1,5 × 0,5 m` mudou a
  área (`0,3825` → `0,75 m²`) e a **procedência**, não o valor — porque a configuração
  `#18` não tem regra que consuma área. A dependência custo × área fica provada pela
  Tarefa 6 (`T-LM-*`), não por esta rodada.
- **Sem runner de teste de frontend para CDP**: o roteiro é executado à mão
  (`node docs/reports/evidence/TAREFA-9/gpros-tarefa9-qa.mjs`) e sai `1` se qualquer
  verificação reprovar.
- **Duas execuções válidas** foram feitas (`#91` e `#92`); o JSON versionado é o da
  segunda. A primeira foi usada para a linha de base do SQL.

## 13. Não escopo

- Nenhuma alteração de produto, teste de produto, migration, seeder ou dependência.
- Nenhuma alteração no motor de custo, no contrato HTTP do orçamento ou no Pacote 1A.
- Nenhuma fixture, empresa, grupo, usuário, cliente, configuração ou política criada.
- Sem `next build`, sem suíte oficial do backend, sem deploy, sem tag, sem PR.
- Sem `git push` e sem `--force`: a publicação fica para o fechamento do pacote.

## 14. Evidências (`docs/reports/evidence/TAREFA-9/`)

| Arquivo | Conteúdo | SHA-256 |
| --- | --- | --- |
| `gpros-tarefa9-qa.mjs` | roteiro (1.231 linhas), Chrome próprio com perfil temporário, porta CDP 9388, janela 1600 × 1000 (capturas em 1600 × 913 de viewport, medido com `sips`) | `283ee597…` |
| `tarefa9-qa.json` | 12 verificações, 12 escritas com método/caminho/status/etapa, requisições e diário de console | `ec08489f…` |
| `01-orcamentos-abrir-rascunho.png` | seleção do cliente antes de abrir | `7f6f4b79…` |
| `02-linha-1-simulacao.png` | prévia da linha 1 (medida da configuração) | `8723db90…` |
| `03-linha-2-simulacao.png` | prévia da linha 2 (medida da linha) | `a99215f9…` |
| `04-linha-3-simulacao.png` | prévia da linha 3 (sem medida) | `5c6a0e60…` |
| `05-grade-tres-linhas.png` | grade após recarregar, com as 3 linhas e os selos | `7ad4d03d…` |
| `06-totais-e-linhas.png` | bloco de totais (`R$ 1.826,35`) | `1eb786d8…` |
| `07-rascunho-descartado.png` | estado `Descartado`, sem formulário de inclusão | `f8f7256d…` |

Todos os prefixos acima foram medidos com `shasum -a 256` após a rodada válida; as
capturas `05` e `06` têm hashes **distintos**, como exigido no §10.

## 15. Estado do repositório e próximo passo

| Item | Medido |
| --- | --- |
| Branch / HEAD | `feat/comercial-fluxo-orcamento` / `a740849` |
| `origin/feat/comercial-fluxo-orcamento` | **não publicada** — `git ls-remote --heads origin` devolve `main` (`f2af7b1`), `backup/comercial-2026-11-30` (`f1b2680`) e `feat/comercial-medida-linha` (`b28e014`), sem a branch do fluxo |
| `git status --porcelain` | **4 entradas**, todas documentação: `?? docs/reports/TAREFA-6-pacote-1A-suites.md`, `?? docs/reports/TAREFA-7-pacote-1A-gaps.md`, `?? docs/reports/TAREFA-9-pacote-1B-e2e-real.md`, `?? docs/reports/evidence/TAREFA-9/` |
| Arquivos de produto alterados | **nenhum** |
| Dados deixados no DEV | **nenhum**: `#92` descartado, rascunhos `2 → 2` |

Sugestão de commit (mensagem) quando o pacote for fechado:

```
test(comercial): verifica no navegador o orcamento real de tres linhas

Roteiro CDP sem injecao de resposta: abre o rascunho, inclui tres linhas com
medida da configuracao, medida da linha e sem medida, recarrega a grade,
confere custo/preco/snapshots no GET e no banco, descarta o rascunho e mede
10 cliques / 4,5 s ate a terceira linha persistida.
```

## 16. Declarações

1. O roteiro rodou contra o ambiente local já provisionado; nada foi semeado.
2. A única escrita de negócio é o orçamento `#92`, com 3 itens e 6 snapshots —
   descartado na própria execução; a contagem de rascunhos voltou ao valor inicial.
3. Nenhuma injeção de resposta foi usada: `Fetch.enable` e `Fetch.fulfillRequest` não
   aparecem no conjunto de métodos CDP enviados.
4. As asserções numéricas comparam a tela com o `POST /preview` do **próprio backend**,
   obtido antes do clique; uma tela que calculasse por conta própria reprovaria.
5. Nenhum arquivo de produto, teste, migration, seeder, dependência ou configuração foi
   alterado por esta tarefa; não houve push, deploy, tag ou PR.
