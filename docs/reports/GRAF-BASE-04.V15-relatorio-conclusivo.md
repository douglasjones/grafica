# GRAF-BASE-04.V15 — Relatório conclusivo (numérico AM-01 + correção C1)

**Data:** 2026-10-26 (UTC) · **Branch:** `main` @ `30a1704` · **Pacote de evidências:** `docs/reports/evidence/GRAF-BASE-04.V15/`
**Veredito:** **HOMOLOGADA COM RESSALVA DE PRODUTO (R13/V15-F02).** O motor de custo **E8 reproduz os 18 valores independentes do cenário AM-01 sem uma única divergência** (4 testes, 113 asserções, `OK`), os bloqueios **D-2** e **D-5** e as regras de **unidade e arredondamento** estão provados contra o backend real, a correção **C1** foi aplicada **e reexecutada com sucesso** (6/6 verificações, 39/39 asserções) e a **regressão oficial completa fechou 219 testes / 3.727 asserções** sem falha. A ressalva é de **produto, não de motor**: `fixed_setup_cost` do recurso (E6) continua **não cobrado** pelo E8 (assimetria R13), agora com **prova numérica** — decisão de produto pendente.

> **Duas rodadas.** A rodada 1 (manhã, 11:22–11:25 UTC) parou na Etapa A por **indisponibilidade do engine Docker** (`input/output error`); o registro histórico dela permanece em §1.2 e na nota de §6. A rodada 2 — com o ambiente restaurado — executou as Etapas C, D, E e F. Este documento descreve o **estado final verificado**.

---

## 0. Controle de escopo

| Item | Situação |
|---|---|
| Código de produto (`backend/`, `frontend/`) | **intacto** — 0 arquivos rastreados modificados (`git status` sem entradas fora de `docs/`) |
| Migrations | **nenhuma** criada ou alterada; banco de dev com 95 migrations antes e depois |
| Banco de desenvolvimento | **intacto e comprovado** — `FINGERPRINT IDENTICO` antes × depois da Etapa C e × depois da regressão (V15-C08) |
| Banco isolado de testes | usado para o cenário (Etapa C) e para a regressão (Etapa F), com rollback e runner efêmero |
| Testes permanentes | **nenhum criado**; o teste temporário da Etapa C foi **removido** após a execução (contagem de volta a 219) |
| Correção C1 | **aplicada** (1 linha em `docs/reports/evidence/GRAF-BASE-04.C1/gpros-base04c1-qa.mjs`) e **reexecutada com sucesso** |
| `next build` / `tsc` | não executados nesta rodada — **nenhum arquivo de frontend foi tocado** |
| Commit / push / deploy | **não realizados** |
| Dados da AM Fachadas | **não copiados** (sem cliente, sem preço de venda; R$ 2.178,00 não é usado como expectativa) |

## 1. Etapa A — guardas e estado do ambiente

### 1.1 Rodada 2 (execução) — ambiente saudável

Verificado antes de qualquer escrita:

| Container | Estado |
|---|---|
| `gpros_grafica_tests_mysql` | `Up (healthy)` |
| `gpros_grafica_dev_mysql` | `Up (healthy)` |
| `gpros_grafica_dev_backend` / `_frontend` / `_nginx` / `_redis` / `_worker` / `_scheduler` | `Up` |

Fingerprint do banco **de dev** capturado **antes** de qualquer execução
(`05-etapa-c-executado/dev-fingerprint-antes.txt`): 44 tabelas, 6 fichas, 8 versões, 8 materiais de
etapa, 6 recursos de etapa, 5 materiais, 3 recursos, 8 operações, 10 processos, 95 migrations,
`MAX(updated_at)` das versões `2026-10-21 16:50:03`.

### 1.2 Rodada 1 (histórico) — ambiente inoperante

- `00-guardas/01-git-inicial.txt`: `main` @ `30a1704`, 0 modificações rastreadas, 0 stash.
- `00-guardas/02-docker-containers.txt` / `00-guardas/03-docker-diagnostico-io.txt`: **falha de I/O**
  em todo o content store do engine — `docker images`, `docker exec … php -v`, `docker exec … ls`,
  `docker logs` → `input/output error`; `Docker.raw` ausente em
  `~/Library/Containers/com.docker.docker/Data/vms/0`.
- `00-guardas/05-rechecagem-engine.txt`: `docker ps` respondia **de cache** enquanto `exec`/`images`/
  `logs` falhavam — o “healthy” era estado residual.
- Consequência registrada: nenhum banco lido ou escrito, nenhum teste executado, nenhum arquivo
  alterado. **Nada dessa rodada precisou ser desfeito.**

## 2. Etapa B — diagnóstico E4–E8 (concluída na rodada 1)

Matriz completa em `01-etapa-b/matriz-e4-e8-am01.md` (20 requisitos AM-01 × módulo × evidência `arquivo:linha` × situação). Ferramentas CodeGraph usadas: `codegraph_explore` sobre `TechnicalSheetCostService`, `TechnicalSheetReadinessService`, `TechnicalSheetVersion`, `UnitVocabulary`, `ProductiveResource`, `ProductiveResourceCostHistory`, `CatalogItem`, `Material`, `ProductiveResourceType`.

**Resultado:** o cenário “impressão + laminação” é representável. Dos 20 requisitos: **15 SUPORTADOS** por código (m², metro linear, unidade; item↔ficha; `reference_cost`; perda (`waste_percent`); `per_unit`/`per_batch`; N etapas; custo/hora × multiplicidade; recurso de grande formato; D-2; D-5; BcMath 12/4/6 casas; versionamento), **1 parcial** (R12), **1 não suportado** (R13), **1 recusado por decisão de projeto** (R18) e **2 não comprováveis sem banco** (R19/R20, agora cobertos pela Etapa C). Achados:

| ID | Achado | Situação após a execução |
|---|---|---|
| **V15-F01** | `technical_sheet_stages.run_time_minutes`/`setup_time_minutes`/`setup_cost` são **declarados na etapa**; `productive_operations` **não é herdada** (`TechnicalSheetService:1127-1129`) | Confirmado na prática: o cenário declarou os tempos etapa a etapa, como o editor faz. Comportamento esperado, sem impacto |
| **V15-F02** | `productive_resources.fixed_setup_cost` **existe e é historicizado** (E6 / 02.1) mas **nenhum ponto do E8 o consome** (`CostService:301` cobra apenas `stage.setup_cost`) | **Fechado como provado numericamente** (V15-C03): `totals.setup = 1425.0000` e não `2850.0000`. **Não é bug do E8** (a SPEC do E8 não prevê o campo); é **assimetria E6→E8 — decisão de produto pendente** |
| **V15-F03** | Conversão entre **dimensões diferentes** (m² ↔ m linear) recusada por projeto (`UnitVocabulary::sameDimension`, DA-07) | Coerente com R-05; cenário AM-01 (tudo em m²) não afetado |
| **V15-F04** | Evidências V13/V14 **ausentes** do repositório (`find`/`grep` vazios) | **Confirmado e mantido**: não existe `docs/reports/evidence/GRAF-BASE-04.V14/`. Não é possível reconstruir; a trilha rastreável começa em V15 |

**Fórmula implementada (verbatim, `TechnicalSheetCostService`):** `lotes = ceil(Q/BQ)`; `custo_material = (consumo ÷ f_m) × (1+perda) × reference_cost`; `minutos = preparação×lotes + execução×Q`; `custo_tempo = minutos/60 × hourly_cost × multiplicidade`; `custo_preparação = stage.setup_cost × lotes`; `total = Σ etapas`; `unit_cost = total/Q` com 6 casas. Ordem de portões: 404 ficha → 422 quantidade → 409 versão não ativa → 422 aptidão 04.B → 422 D-2.

## 3. Etapa C — cenário numérico **EXECUTADO** (18/18)

Detalhamento completo e comparação linha a linha em **`05-etapa-c-executado/comparacao-18-valores.md`**.

| Item | Valor |
|---|---|
| Veículo | teste de feature **temporário** `backend/tests/Feature/TmpV15Am01CostTest.php` (`DatabaseTransactions` + guarda que aborta fora de `gpros_grafica_tests`), **removido após a execução** |
| Comando | `php vendor/bin/phpunit --filter=TmpV15Am01CostTest --colors=never` no container efêmero oficial |
| Resultado | **`OK (4 tests, 113 assertions)`** — exit 0 |
| Log / evidências | `05-etapa-c-executado/am01-execucao.log`, `am01-evidencias.jsonl` |
| Divergências | **0** nos 18 valores |

```
Etapa 1: 601,672500 + 688,356000 + 855,000000 = 2.145,028500
Etapa 2: 271,569375 + 381,815000 + 570,000000 = 1.223,384375
TOTAL   = 3.368,412875 → 3368.4129     unit_cost = 185,5874862… → 185.587486
```

Pontos provados que vão além dos 18 números:

1. **Um único arredondamento na saída** — `stages[1].time_cost = 381.8150` nasce de
   `190.9075/60 × 120 = 381.814999…` calculado com 12 casas; total e `unit_cost` derivam do valor
   **não arredondado** (`3368.412875`). Comparar o total com a soma dos subtotais exibidos é erro de
   método (V15-C05).
2. **Preparação só pela etapa** — `fixed_setup_cost` 45 + 30 declarados nos recursos e
   `totals.setup = (45+30) × 19 = 1425,0000`: prova aritmética de R13/V15-F02.
3. **D-2 é do motor, não do cadastro** — `reference_cost = 0` e `hourly_cost = 0` passam pelo
   cadastro do 04.B e são barrados em `/cost` com `422 cost.blocked` e `path` exato; ao restaurar os
   valores, o total volta a `3368.4129` (risco A-01 confirmado).

## 4. Etapa D — matriz de casos V15 (resultado real)

| Caso | Execução | Resultado observado | Veredito |
|---|---|---|---|
| **V15-C01** `GET /cost` Q=18,15 | backend real | `200`, `totals.total = 3368.4129`, `unit_cost = 185.587486` | ✅ |
| **V15-C02** duas etapas | backend real | `stages` = 2, `sequence = [1,2]`, operações `Impressao UV` / `Laminacao` | ✅ |
| **V15-C03** `fixed_setup_cost` | backend real | `totals.setup = 1425.0000` (não `2850.0000`) → **R13 confirmado** | ✅ |
| **V15-C04** unidades m² | backend real | `base_unit = commercial_unit = square_meter`, `commercial_unit_factor = NULL`, `commercial_quantity = NULL`, fatores de material `NULL`, `waste_percent = 0` inócuo | ✅ |
| **V15-C05** precisão 4/6 casas | backend real | dinheiro com 4 casas; `unit_cost` com 6; `271.5694` / `381.8150` só na serialização | ✅ |
| **V15-C06** D-2 (`zero_cost`) | backend real | `422 cost.blocked` — `material.zero_cost` em `stages.1.materials.0.material_id`; `422` — `stage.resource_zero_cost` em `stages.0.resources.0.productive_resource_id`; **sem totais**; total volta a `3368.4129` ao restaurar | ✅ |
| **V15-C07** D-5 / 404 | backend real | rascunho → `409 version.not_active`; ativar → `200`; clone em rascunho → `409`; versão anterior após ativar a nova → `409`; ficha nunca ativada descartada → `404` | ✅ |
| **V15-C08** dev intacto | snapshot MySQL | `dev-fingerprint-antes.txt` × `depois` × `pos-regressao` → **idênticos** | ✅ |

**Nuance de D-5 registrada (V15-C07).** O descarte da ficha **não** é liberado ao inativar a versão:
`TechnicalSheetService::delete` bloqueia com `409` qualquer ficha que **já tenha tido** versão ativada
(`activated_at IS NOT NULL`, 04.B §6.6 — o histórico não se apaga). O `404` foi, portanto, provado no
caminho realmente permitido: uma segunda ficha do mesmo item, **nunca ativada**, criada e excluída em
seguida. A primeira asserção escrita nesse ponto (`inativar → delete 200`) era **premissa errada do
roteiro**, não do produto, e foi corrigida **antes** da execução válida — registrada aqui por
transparência.

## 5. Etapa E — asserção obsoleta do roteiro C1 (**corrigida e reexecutada**)

**Diagnóstico** (`03-etapa-e/c1-assercao-obsoleta.txt`): `docs/reports/evidence/GRAF-BASE-04.C1/gpros-base04c1-qa.mjs:497` esperava `/não está pronta para o cálculo de custo/i`, texto que a correção **A01** substituiu em `TechnicalSheetCostPanel.tsx:208` por *“O custo não pode ser estimado enquanto houver material ou recurso com custo zero cadastrado (D-2).”*

Precisão da varredura (reconferida agora): o texto antigo tem **0 ocorrências no frontend**. No
backend existe **uma** frase parecida — `TechnicalSheetController.php:237`, *“A versão não está pronta
para o cálculo de custo.”* —, mas ela é a mensagem do portão de **aptidão (04.B)**, distinta do
bloqueio **D-2** e **não** é o alvo desta correção: era justamente o que tornava a asserção antiga
enganosa (ela “passaria” por semelhança de texto, não por comportamento correto). Os outros roteiros
que citam a frase não estão obsoletos: `gpros-base04c1a01-qa.mjs:558` faz asserção **negativa**
(exige que o texto antigo esteja ausente) e `gpros-base04c1h01-qa.mjs:528` usa **alternância**
(aceita as duas mensagens).

**Patch aplicado** (1 linha, exatamente o de `03-etapa-e/c1-diff-proposto.diff`):

```diff
-    ok: /não está pronta para o cálculo de custo/i.test(panelBlocked.error ?? ''),
+    ok: /não pode ser estimado enquanto houver material ou recurso com custo zero/i.test(panelBlocked.error ?? ''),
```

**Reexecução** (`03-etapa-e/c1-reexecucao-pos-patch.log`, `docs/reports/evidence/GRAF-BASE-04.C1/c1-qa.json`):

| Métrica | Valor |
|---|---|
| Verificações | **6/6 aprovadas** |
| Asserções | **39/39 aprovadas** |
| `writes` | **0** (nenhuma ficha criada, ativada ou descartada) |
| `costRequests` | 2 no total — o `422` real de D-2 (C2) e o `200` da apresentação do contrato (C5) |
| `consoleErrors` / `apiErrors` | 1 e 1 — **ambos o `422` esperado** de D-2 (`/technical-sheets/33/versions/38/cost`); nenhum erro inesperado |
| Checks com falha | `[]` |
| `node --check` | OK |

A asserção corrigida passa agora com o valor real do painel:
`"O custo não pode ser estimado enquanto houver material ou recurso com custo zero cadastrado (D-2)."`

## 6. Etapa F — regressão oficial (**EXECUTADA**)

Detalhamento em `06-etapa-f-regressao/regressao-completa.md`.

| Etapa do runner | Exit | Resultado |
|---|---|---|
| `migrate` / `migrate-status` / `provision` / `checks` | 0 | banco de testes pronto, nada pendente |
| `unit` | 0 | **19 testes / 294 asserções** |
| `feature` | 0 | **200 testes / 3.433 asserções** |
| `full` | 0 | **219 testes / 3.727 asserções** |
| `verify` | 0 | isolamento §5.6/§5.7 |

```
steps_failed=0 suite_exit=0 suites_ran=1
```

A contagem **219/219** é exatamente a linha de base anterior: **nenhum teste foi criado, alterado ou
removido** — o teste temporário da Etapa C já havia sido apagado antes da regressão. Provas de
isolamento emitidas pelo próprio runner: MySQL de testes **sem portas publicadas**, rede
`internal=true`, `gpros_grafica_backend` **ausente** da rede de testes, volume exclusivo rotulado.

> Etapa F da rodada 1 (histórico): **bloqueada** — `04-regressao/regressao-bloqueada.txt` registra que
> o runner oficial exigia Docker funcional e nenhum PHPUnit pôde rodar. Aquela rodada deixou a
> contagem 219 como **não verificada**; agora está verificada.

## 7. Evidências e integridade

Pacote `docs/reports/evidence/GRAF-BASE-04.V15/` (SHA-256 da rodada 1 em `manifesto-sha256.txt`):

| Arquivo | Conteúdo |
|---|---|
| `00-guardas/01-git-inicial.txt` | HEAD, branch, status, stash |
| `00-guardas/02-docker-containers.txt` | inventário e estado dos containers |
| `00-guardas/03-docker-diagnostico-io.txt` | diagnósticos verbatim do erro de I/O (rodada 1) |
| `00-guardas/04-git-final.txt` | HEAD/status da rodada 1 |
| `00-guardas/05-rechecagem-engine.txt` | rechecagem da rodada 1 (`ps` de cache × `exec` falhando) |
| `01-etapa-b/matriz-e4-e8-am01.md` | 20 requisitos × evidência × situação + fórmula |
| `02-etapa-c/cenario-planejado-nao-executado.md` | plano: massa sintética + fórmula independente + 18 valores |
| `02-etapa-c/verificacao-aritmetica-node.txt` | reconferência independente da expectativa (Node) |
| **`05-etapa-c-executado/comparacao-18-valores.md`** | **execução: os 18 valores, caso a caso, com veredito** |
| **`05-etapa-c-executado/am01-execucao.log`** | **saída do PHPUnit (`OK (4 tests, 113 assertions)`)** |
| **`05-etapa-c-executado/am01-evidencias.jsonl`** | **4 blocos `V15-EVIDENCE` (dados reais do motor)** |
| **`05-etapa-c-executado/dev-fingerprint-antes.txt` / `-depois.txt`** | **snapshot do dev antes/depois da Etapa C (idênticos)** |
| `03-etapa-e/c1-assercao-obsoleta.txt` | prova da asserção obsoleta e do texto atual |
| **`03-etapa-e/c1-assercao-obsoleta-addendum.txt`** | **revarredura precisa: `frontend/` = 0; `backend/` = 1 (mensagem do gate de aptidão, distinta de D-2)** |
| `03-etapa-e/c1-diff-proposto.diff` | patch de 1 linha (agora **aplicado**) |
| **`03-etapa-e/c1-reexecucao-pos-patch.log`** | **reexecução do C1 pós-patch: 6/6, 39/39, `writes=0`** |
| `04-regressao/regressao-bloqueada.txt` | pré-condições da regressão na rodada 1 |
| **`06-etapa-f-regressao/regressao-completa.md`** | **resultado da regressão oficial** |
| **`06-etapa-f-regressao/regressao-completa-219.log`** | **log íntegro do runner** |
| **`06-etapa-f-regressao/summary-oficial.txt`** | **resumo por etapa (exit codes e contagens)** |
| **`06-etapa-f-regressao/dev-fingerprint-pos-regressao.txt`** | **snapshot do dev após a regressão (idêntico ao inicial)** |
| **`manifesto-sha256-execucao.txt`** | **SHA-256 de todas as evidências desta rodada** — os 3 snapshots do dev têm o mesmo hash (`45364a8a…`) |

**Integridade das evidências V13/V14: não verificável — V15-F04 mantido.** `find docs -iname '*V13*' -o -iname '*V14*'` retorna **vazio** e `grep -rl '04\.V14' docs` só encontra **este** relatório (a própria citação do achado): não existe diretório `docs/reports/evidence/GRAF-BASE-04.V14/`, nem relatório V13/V14 no repositório. Registro como **pendência de rastreabilidade**, sem tentativa de reconstrução.

**Escopo de alteração do repositório nesta rodada:** apenas `docs/` — (a) o roteiro
`docs/reports/evidence/GRAF-BASE-04.C1/gpros-base04c1-qa.mjs` (1 linha, §5), (b) este relatório e
(c) as evidências novas. `backend/` e `frontend/` **intocados**; o teste temporário foi removido.

## 8. Veredito final e pendências

**Classificação: HOMOLOGADA COM RESSALVA DE PRODUTO (R13 / V15-F02).**

| Dimensão | Veredito |
|---|---|
| Aritmética do motor E8 (AM-01) | ✅ **18/18 valores independentes reproduzidos**, 0 divergências (4 testes, 113 asserções) |
| Unidades e dimensões | ✅ base/comercial em m², fatores `NULL`, sem conversão indevida |
| Arredondamento | ✅ 4 casas (dinheiro) e 6 (`unit_cost`), **um único arredondamento** na serialização — comportamento correto, documentado |
| Bloqueio D-2 (`zero_cost`) | ✅ `422 cost.blocked` com `material.zero_cost` e `stage.resource_zero_cost`, sem totais |
| Bloqueio D-5 (versão não ativa) | ✅ `409 version.not_active`; descarte → `404` (no caminho permitido) |
| Correção C1 | ✅ aplicada **e** reexecutada: 6/6 verificações, 39/39 asserções, `writes = 0` |
| Regressão oficial | ✅ **219 testes / 3.727 asserções**, `steps_failed=0` |
| Banco de desenvolvimento | ✅ **idêntico** antes, depois da Etapa C e depois da regressão |
| Escopo | ✅ nenhum código de produto, nenhuma migration, nenhum teste permanente, nenhum commit |

**Nada foi alterado** em produto, testes permanentes, migrations ou dados. **Zero commits, zero push,
zero deploy.**

**Pendências que dependem do Gerente (decisão de produto, não de homologação):**

1. **R13 / V15-F02 — `fixed_setup_cost` do recurso não entra no custo do E8.** Provado
   numericamente nesta rodada (`1425.0000`, não `2850.0000`). Escolher: (a) **registrar como
   assimetria aceita** E6→E8 (a SPEC do E8 não prevê o campo) ou (b) **abrir item de produto** para
   somar `fixed_setup_cost` ao `setup` por lote. Atenção: (b) muda números já homologados e exige
   nova rodada de evidências.
2. **Risco A-01 (04.C1)** — a aptidão do 04.B não considera custo zero e exibe “Estrutura apta” acima
   do bloqueio D-2. Confirmado na execução; decisão de UX/produto pendente.
3. **V15-F04 — evidências V13/V14 ausentes.** Se existirem fora do repositório, arquivá-las antes de
   considerar a trilha V* rastreável.
4. **C1 permanece fora de controle de versão** (`docs/reports/evidence/…` está como `??` no
   `git status`): o patch está aplicado e comprovado, mas só será histórico quando o pacote de
   evidências for versionado.



