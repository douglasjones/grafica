# GRAF-BASE-04.R13-F4.2-B2 — Validação numérica real das cinco fichas (somente leitura)

**Data:** 27 de outubro de 2026
**Escopo:** conferir, em navegador real e contra o banco real de desenvolvimento, os totais de
**cinco fichas técnicas** depois da atualização controlada R1 (`fixed_setup_cost` do recurso
`HML-BASE02` = R$ 22,7500), provando que a preparação **não é cobrada duas vezes** quando a
modalidade da etapa é `Somente custo da etapa`. Rodada **somente leitura**: nenhuma criação,
alteração, ativação, descarte, commit, push ou deploy.
**Classificação:** **CONCLUÍDO (B2)** — 8/8 verificações, 126/126 asserções, `exit 0`.

---

## 1. Resultado em uma linha

As cinco versões ativas devolvem **exatamente** os valores previstos na Etapa A, a parcela dos
recursos aparece como **informativa (R$ 22,7500 por lote, fora do total)** e o banco permanece
igual ao estado anterior à rodada (10 fichas, 12 versões, 9 etapas, nenhum evento de auditoria em
27/10).

| Ficha | Versão | Etapa | Lote base | Total (API) | Total (tela) | `setup_stage` | `setup_resource` | Informativo |
|---|---|---|---|---|---|---|---|---|
| 31 `HML04B-ACM-407447` | 36 | 29 | 1 m² | **302,7803** | R$ 302,7803 | 40,0000 | 0,0000 | 22,7500 |
| 32 `HML04B-LUM-407447` | 37 | 30 | 1 un | **456,5600** | R$ 456,56 | 60,0000 | 0,0000 | 22,7500 |
| 33 `HML04B-ADE-407447` | 38 | 31 | 1 un | **580,6447** | R$ 580,6447 | 35,0000 | 0,0000 | 22,7500 |
| 30 `HML04B-DIG-407447` | 35 | 28 | 1 mil | **123,4678** | R$ 123,4678 | 35,0000 | 0,0000 | 22,7500 |
| 28 `HML04B-407447` | 32 | 26 | 1000 un | **73.596,3833** | R$ 73.596,3833 | 25,5000 | 0,0000 | 22,7500 |

Decomposição conferida parcela a parcela (`materials + time + setup + outsourced = total`):

| Ficha/versão | Q | S | Materiais | Tempo | Preparação | Terceiros | Total | Custo unitário |
|---|---|---|---|---|---|---|---|---|
| f31 v36 | 1 | 1 | 206,6636 | 56,1167 | 40,0000 | 0,0000 | 302,7803 | 302,780292 |
| f32 v37 | 1 | 1 | 156,0600 | 240,5000 | 60,0000 | 0,0000 | 456,5600 | 456,560000 |
| f33 v38 | 1 | 1 | 273,0780 | 272,5667 | 35,0000 | 0,0000 | 580,6447 | 580,644667 |
| f30 v35 | 1 | 1 | 24,1741 | 64,2937 | 35,0000 | 0,0000 | 123,4678 | 123,467767 |
| f28 v32 | 1000 | 1 | 67.061,3500 | 6.509,5333 | 25,5000 | 0,0000 | 73.596,3833 | 73,596383 |

Todos os cinco totais coincidem com a previsão independente registrada em
`GRAF-BASE-04.R13-F4.2-EtapaA-relatorio.md` (tabela “com R1”) — ou seja, o custo fixo de
preparação do recurso entrou no contrato **sem inflar** o total.

---

## 2. Credencial encontrada em artefato local (T1)

**Vetor.** O corpo do `POST /auth/login` era gravado em claro no campo `writes[].payload` dos
artefatos de QA — é uma **string com JSON escapado**, não um objeto; por isso o saneamento
desserializa, substitui `password` e re-serializa antes de recolar no arquivo.

**Extensão.** 7 artefatos da pasta de evidências, cada um com **1** ocorrência:
`r13f42b-b1-verify.json`, `r13f42b-b1-qa.json`, `r13f42b-b2.json`, `r13f42b-b3.json`,
`r13f42b-b3b.json`, `r13f42b-b4.json`, `r13f42b-b4b.json`.

**Saneamento.** `r13f42b-b2b-sanitize.mjs` (substitui → revalida) gerou cópias em `sanitized/`:

| Artefato | segredos | substituídos | JSON preservado | `writes` preservadas | resíduo |
|---|---|---|---|---|---|
| r13f42b-b1-verify.json | 1 | 1 | sim | sim | 0 |
| r13f42b-b1-qa.json | 1 | 1 | sim | sim | 0 |
| r13f42b-b2.json | 1 | 1 | sim | sim | 0 |
| r13f42b-b3.json | 1 | 1 | sim | sim | 0 |
| r13f42b-b3b.json | 1 | 1 | sim | sim | 0 |
| r13f42b-b4.json | 1 | 1 | sim | sim | 0 |
| r13f42b-b4b.json | 1 | 1 | sim | sim | 0 |

O valor foi trocado por `***REDACTED***` e a contagem de escritas de cada roteiro continua a
mesma — as evidências seguem auditáveis sem reexecutar as rodadas.

**Confirmação de ausência de resíduo (quatro universos):**

| Universo | Ferramenta | Resultado |
|---|---|---|
| Árvore de trabalho | `r13f42b-b2b-leak-scan.mjs` | `arquivos_com_ocorrencia=0` |
| Artefatos (raiz) | `r13f42b-b2b-residual-check.mjs` | 8 arquivos, `arquivos_com_residuo=0 payloads_invalidos=0` |
| Artefatos (`sanitized/`) | `r13f42b-b2b-residual-check.mjs sanitized` | 7 arquivos, `arquivos_com_residuo=0 payloads_invalidos=0` |
| Objetos/commits do Git | `r13f42b-b2b-git-ref-scan.mjs` | **2** commits com ocorrência (`64e6217`, `7b89eaa`), **0** alcançáveis por `origin/main`; `HEAD` e `origin/main` com 0 arquivos; **0** commits inalcançáveis com o segredo |

O artefato desta fase (`r13f42b-b2b.json`) já nasce **sem** o vetor: `writes[0].payload` é `null`
e a contagem de `password` no arquivo é **0**.

**Situação do histórico.** Os dois commits com o segredo são **checkpoints locais** do
assistente (`refs/cline/checkpoints/...`), não existem em `origin/main`
(`f2af7b1 chore: baseline inicial do GPROS Grafica`) e não são alcançáveis a partir dele
(`de_origin_main=false` nos 14 pares commit × arquivo). **Nada foi reescrito.**

**Pendente de autorização:** expurgo das refs de checkpoint (`git update-ref -d` das refs que
apontam para `64e6217`/`7b89eaa` + `git gc --prune=now`), que altera metadados locais do
repositório e por isso **não** foi executado nesta rodada. A cópia temporária usada como agulha
(`/tmp/cp64-b2.json`) foi removida ao final; para reproduzir a varredura, recrie-a com
`git cat-file blob 64e6217:docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42b-b2.json`.

---

## 3. Estado real conferido antes de medir (T2)

Consultas **somente leitura** (`r13f42b-b2b-inventory.sql`, `…-inventory2.sql`; guarda que aborta
qualquer SQL que não seja `SELECT`):

- **Recurso 1 `HML-BASE02`** — `hourly_cost` 192,4000; `fixed_setup_cost` **22,7500** (R1 aplicado
  em 26/10 15:31:17, auditoria `productive_resource.updated` id 1738); 5 vínculos como recurso
  primário, todos com multiplicidade **1,0000**.
- **Cinco fichas com versão ativa** e **uma etapa cada**, todas em modalidade `stage`:

| Etapa | Versão | Preparação por lote (etapa) | Modalidade | `setup_time_minutes` | `run_time_minutes` |
|---|---|---|---|---|---|
| 26 | 32 | 25,5000 | `stage` | 30,00 | 2,0000 |
| 28 | 35 | 35,0000 | `stage` | 20,00 | 0,0500 |
| 29 | 36 | 40,0000 | `stage` | 15,00 | 2,5000 |
| 30 | 37 | 60,0000 | `stage` | 30,00 | 45,0000 |
| 31 | 38 | 35,0000 | `stage` | 25,00 | 60,0000 |

- **Marcas de não-escrita** (antes × depois da rodada): `10` fichas, `12` versões, `9` etapas,
  `MAX(updated_at)` de ficha/versão/etapa `2026-10-26 16:30:14`, `MAX(updated_at)` de recurso
  `2026-10-26 15:31:17`, `MAX(id)` de auditoria `1748` — **idênticos**; auditoria de 27/10 para
  fichas e recursos = **0 eventos**.

---

## 4. Validação em navegador real (T3)

Roteiro `r13f42b-b2b-validacao.mjs` (Chrome headless via CDP, login real, viewport 1600 × 1000,
7 capturas). Para cada ficha: abre `/fichas-tecnicas/{id}?tab=visao-geral&version={v}`, espera o
painel **Custo estimado** calcular com o lote base e compara **três camadas**:

1. **API** — corpo real do `GET …/versions/{v}/cost` capturado passivamente
   (`Network.getResponseBody`, sem interceptar nem alterar a resposta);
2. **DOM** — `#cost-total`, `#cost-setup-stage`, `#cost-setup-resource`,
   `#cost-setup-breakdown`, `#cost-setup-informative-note`;
3. **Expectativa externa** — os valores previstos na Etapa A.

Cada ficha é aprovada em **21 asserções**: cálculo sem erro, quantidade inicial = lote base, selo
“versão em foco” (sem fallback de D-5), `/cost` 200, resposta da **versão solicitada**, total real
= esperado, `setup_stage` esperado, `setup_resource` = 0, preparação total = só a parcela da
etapa, 1 lote, modalidade `stage`, parcela da etapa `charged=true`, parcela dos recursos **não
cobrada**, informativo = 22,7500, “fora do total” = 22,7500, e os cinco espelhos na tela (total,
preparação da etapa, preparação dos recursos, selo “Informativo” e aviso da parcela informativa).

### 4.1 Preparação por lote iniciado (sondas M1/M2)

Duas leituras extras, na mesma sessão, provam a semântica **C3/D-3** (preparação vale por lote
**iniciado**) e a ausência de cobrança dupla quando o número de lotes cresce:

| Sonda | Quantidade | Lotes | `setup_stage` | `setup_resource` | Informativo | Fora do total | Total | Custo unitário |
|---|---|---|---|---|---|---|---|---|
| M1 f31 v36 | 3 m² | 3 | 120,0000 | 0,0000 | 68,2500 | 68,2500 | 908,3409 | 302,780292 |
| M2 f28 v32 | 2000 un | 2 | 51,0000 | 0,0000 | 45,5000 | 45,5000 | 147.192,7667 | 73,596383 |

`40,0000 × 3 = 120,0000` e `22,7500 × 3 = 68,2500`; `25,5000 × 2 = 51,0000` e
`22,7500 × 2 = 45,5000`. O **custo unitário permanece idêntico** ao do lote base nas duas sondas
(302,780292 e 73,596383), confirmando que tudo escala linearmente e que a parcela informativa
nunca entra no total.

---

## 5. Escritas, erros e higiene

| Item | Resultado |
|---|---|
| Escritas de negócio | **0** |
| `writes` registradas | 1 — `POST /auth/login` 200, com `payload: null` |
| Chamadas `/cost` | **7** (5 fichas + 2 sondas), todas 200 |
| `apiErrors` | `[]` |
| `consoleErrors` | 0 |
| Capturas | 7 (`01-`…`05-` fichas, `06-`/`07-` sondas) |
| Banco antes × depois | idêntico (§3) |
| Auditoria 27/10 | 0 eventos de ficha/recurso |

---

## 6. Achados e pendências

| ID | Achado | Situação |
|---|---|---|
| B2-A01 | Credencial em `writes[].payload` de 7 artefatos de B1/B2; presente em 2 checkpoints locais (`64e6217`, `7b89eaa`), fora de `origin/main` | **Saneado** na árvore (`***REDACTED***`, resíduo 0) e nas cópias de `sanitized/`; expurgo das refs **aguarda autorização** |
| B2-A02 | `TechnicalSheetCostService::computeStage` continua **sem teste de cobertura direto** (CodeGraph: “no covering tests found”) — a validação numérica depende de roteiros de evidência | Aberto (herdado de B1) |
| B2-A03 | As cinco fichas têm **1 etapa e 1 recurso** cada: a rodada não exercita multi-etapa/multi-recurso nem recurso secundário em produção | Coberto apenas por `TechnicalSheetCostCalculationTest`; sugerir ficha de homologação com 2 etapas |
| B2-A04 | `totals.unit_cost` tem 6 casas (302,780292) enquanto `totals.total` tem 4 — diferença de arredondamento esperada, exibida só como metadado | Aceito (documentado) |
| B2-A05 | A tela exibe o total com 4 casas (`R$ 73.596,3833`) porque o painel usa o contrato cru | Aceito (decisão de apresentação da F3) |

**Ressalvas de método:** nenhuma. A captura de corpo é passiva (a resposta não é reescrita) e as
expectativas vêm da Etapa A, não da própria interface.

---

## 7. Evidências

Pasta `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/`:

| Arquivo | Conteúdo |
|---|---|
| `r13f42b-b2b-validacao.mjs` | Roteiro CDP desta fase (5 fichas + 2 sondas de lote + higiene) |
| `r13f42b-b2b.json` | 8 verificações, 126 asserções, 7 corpos de `/cost`, 7 capturas, `writes` sem segredo |
| `r13f42b-b2b-run.log` | Saída do roteiro (`EXIT=0`) |
| `01-b2b-f31-v36.png` … `05-b2b-f28-v32.png` | Painel de custo das cinco fichas |
| `06-b2b-M1-f31-v36-q3.png`, `07-b2b-M2-f28-v32-q2000.png` | Sondas de multiplicidade por lote |
| `r13f42b-b2b-inventory.sql` / `.txt` | Inventário do estado real (R1, fichas, versões, etapas, vínculos, auditoria) |
| `r13f42b-b2b-inventory2.sql` / `.txt` | Janela de auditoria de 26/10 e marcas de não-escrita |
| `r13f42b-b2b-verificacao.sql` / `.txt` | V1–V5 (fichas/versões ativas, etapas, recursos, marcas depois da rodada, auditoria de 27/10) |
| `r13f42b-b2b-sanitize.mjs` / `.log`, `sanitized/` | Saneamento e cópias sem credencial |
| `r13f42b-b2b-leak-scan.mjs` / `.txt` | Varredura da árvore de trabalho (0 ocorrências) |
| `r13f42b-b2b-git-ref-scan.mjs` / `.txt` | Varredura de commits alcançáveis e inalcançáveis (2 checkpoints, 0 em `origin/main`) |
| `r13f42b-b2b-residual-check.mjs` / `.txt` / `-sanitized.txt` | Resíduo nos artefatos (raiz e `sanitized/`) |

---

## 8. Ferramentas utilizadas

- **CodeGraph** (`codegraph_explore`) — semântica de `TechnicalSheetCostService::computeStage`
  (preparação por lote, `chargesStageSetup`/`chargesResourceSetup`, `setup_breakdown`,
  `not_charged_total`) e o alerta de ausência de testes de cobertura (B2-A02).
- **CDP** (Chrome headless 1600 × 1000, login real) — `r13f42b-b2b-validacao.mjs`.
- **MySQL somente leitura** via `docker exec … mysql -N -B`, com guarda contra SQL não-`SELECT`.
- **Node.js** para saneamento, varredura de vazamento/resíduo e varredura de objetos do Git.

---

## 9. Recomendação

1. **Homologar** os cinco totais: R1 está ativo e **não** infla o total — a preparação cobrada é
   apenas a da etapa (`setup_stage`), e a dos recursos aparece como informativa de R$ 22,7500 por
   lote, inclusive quando há mais de um lote.
2. **Autorizar** (ou descartar formalmente) o expurgo das refs de checkpoint que ainda guardam a
   credencial em objetos do Git local.
3. **Programar** ficha de homologação com ≥ 2 etapas e ≥ 2 recursos (B2-A03) e cobrir
   `computeStage` com teste de feature (B2-A02).

---

**Encerramento da rodada:** nenhuma criação, alteração, ativação ou descarte de dado; nenhum
commit, push ou deploy; nenhuma migration. Próxima fase (B3) não iniciada.

