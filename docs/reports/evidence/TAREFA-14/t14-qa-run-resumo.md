# TAREFA 14 — resumo versionado da rodada real (03/12/2026)

`*.log` é ignorado pelo `.gitignore` (`.gitignore:62`), então a saída da rodada fica registrada aqui, ao lado de `t14-qa.json` (as 166 asserções com `actual`/`expected`), `t14-baseline.json` e as 6 capturas.

## 1. Saída integral de `node gpros-t14-qa.mjs`

```
[S1] o item 4 está pinado na versão 1300 (banco) — 13/13 OK

Banco: {"item4":{"code":"HML04B-ACM","name":"Placa ACM 3mm sob medida (04.B)"},"sheet4":{"code":"HML04B-ACM-407447","name":"Comunicacao visual ? placa ACM 3mm 407447"},"activeVersionsItem4":[["1300","2","100.0000"]],"config4":["570","2","4","1300","draft","NULL","NULL","0","2026-12-03 07:58:58"],"config5":["18","2","5","37","draft","0.8500","0.4500"],"policies":["1","HOMOLOG B2-DEV-05 - 20/11/2026 11:30","1","1","25.0000"]}

[S2] Login real na aplicação — 2/2 OK

[S3] a linha 570 mostra o pino "HML04B-ACM-407447 · v2" — 5/5 OK

[S4] Abrir o rascunho pela tela — 6/6 OK

[S5] Linha 1 — item 4 pinado na v2, Q = 1.08 m² — 50/50 OK

[S6] Linha 2 — mesmo item 4, Q = 8.4 m² — 28/28 OK

[S7] Linha 3 — item 5 (config 18), 1,5 × 0,5 m, Q = 1 — 30/30 OK

[S8] As três linhas no banco (validação tripla fechada) — 10/10 OK

[S9] Descartar o rascunho — 9/9 OK

[S10] Higiene: nada fora do produto, nada além das três linhas — 13/13 OK

=== TAREFA 14 — resultado ===
S1 o item 4 está pinado na versão 1300 (banco): 13/13
S2 Login real na aplicação: 2/2
S3 a linha 570 mostra o pino "HML04B-ACM-407447 · v2": 5/5
S4 Abrir o rascunho pela tela: 6/6
S5 Linha 1 — item 4 pinado na v2, Q = 1.08 m²: 50/50
S6 Linha 2 — mesmo item 4, Q = 8.4 m²: 28/28
S7 Linha 3 — item 5 (config 18), 1,5 × 0,5 m, Q = 1: 30/30
S8 As três linhas no banco (validação tripla fechada): 10/10
S9 Descartar o rascunho: 9/9
S10 Higiene: nada fora do produto, nada além das três linhas: 13/13

Total: 166/166 asserções em 10 verificações
Interações: 26 cliques/preenchimentos · orçamento #96 descartado
API: 42 chamadas · erros 0 · escritas inesperadas 0
Console: 0 erros · tempo por linha {"line1":4092,"line2":4172,"line3":4026}
EXIT=0
```

## 2. Componentes congelados no snapshot (a prova da diluição da preparação)

`SELECT id, JSON_EXTRACT(result, '$.totals') FROM quote_item_cost_snapshots WHERE id IN (239,240,241)`:

| Snapshot | Linha | `materials` | `time` | `setup` (`setup_stage` / `setup_resource`) | `total` | `unit_cost` |
| --- | --- | --- | --- | --- | --- | --- |
| **239** | 4 / v1300, `Q = 1,0800` | `223,1967` | `56,7580` | `40,0000` (`40,0000` / `0,0000`) | `319,9547` | `296,254366` |
| **240** | 4 / v1300, `Q = 8,4000` | `1735,9745` | `115,4400` | `40,0000` (`40,0000` / `0,0000`) | `1891,4145` | `225,168387` |
| **241** | 5 / v37, `Q = 1,0000` | `156,0600` | `240,5000` | `60,0000` (`60,0000` / `0,0000`) | `456,5600` | `456,560000` |

Os snapshots 239 e 240 pagam **os mesmos `40,0000`** de preparação — um lote de `100 m²` — e o unitário cai porque o material e o tempo crescem com `Q` enquanto a preparação é fixa. Não existe tarifa por m²: é diluição do valor fixo.

## 3. Como reproduzir

```bash
cd docs/reports/evidence/TAREFA-14
node --check gpros-t14-qa.mjs
node gpros-t14-qa.mjs > t14-qa-run.log 2>&1; echo "EXIT=$?"
```

Pré-requisitos: stack de DEV no ar (nginx `:8090` → backend `:8000`), Chrome em `/Applications/Google Chrome.app`, container `gpros_grafica_dev_mysql`, credenciais em `~/.config/gpros-grafica-core/core-credentials.json`. Cada execução cria **1** orçamento, **3** itens, **3** snapshots de custo e **3** de preço, e descarta o orçamento no fim.
