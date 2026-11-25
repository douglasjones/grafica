# GRAF-FT-MODELO-F2-CONC-01 — Execução da prova de concorrência (publicação × abertura de revisão)

| Campo | Valor |
|---|---|
| **SPEC** | `GRAF-FT-MODELO-F2-CONC-01` |
| **Contrato de referência** | `docs/reports/GRAF-FT-MODELO-F2-CONTRATO-01.md` §7.2/§7.3 (casos `T-F2-18`/`T-F2-19`, invariantes `F2-E-06`/`F2-E-07`) |
| **Fase anterior** | `docs/reports/GRAF-FT-MODELO-F2-FIX-01-EXEC.md` (achado `F-01`, pendência `FIX01-P01`) |
| **Data** | 25 de novembro de 2026 |
| **Revisão** | **R0** — primeira execução da prova de concorrência |
| **Veredito** | **CONCLUÍDO** — serialização provada nos três casos, `NC-F2-01` falsifica o mecanismo, **1 defeito de teste encontrado e corrigido** (contaminação do catálogo global `modules`) |
| **Arquivos de produto alterados** | **nenhum** (`SHA-256` do serviço mutado e restaurado ao baseline `5d2f4646…6641`) |
| **Commit / push / deploy** | **não executados** |
| **F3** | **não iniciado** |

---

## §0 Sumário executivo

| Item | Resultado |
|---|---|
| Casos entregues | `T-CONC-01` (60 asserções), `T-CONC-02` (111–139 asserções), `T-CONC-03` (42 asserções) — classe `OK (3 tests, 241 assertions)` |
| Prova em nível de processo | 3 processos independentes por cenário (teste + 2 chamadores HTTP concorrentes), `assertTransactionsOverlapped()` exigindo sobreposição real de janela |
| `T-CONC-02` — 5 repetições / 10 corridas | `publish = 200` em **10/10**; abertura `201` em 3, `409` em 7; `revisions = [1,2,3]` **sse** `201` |
| `NC-F2-01` — mutação `lockModel()` | original: **0 de 67–68** amostras com revisão travada; mutante: **62/63** leituras travadas (janela de `1,387 s` e `1,403 s`); `publish = 200` em **ambos** → falsifica **mecanismo**, não desfecho |
| Reversão | `sha256` idêntico ao baseline, `diff` vazio, `grep -c '->lockForUpdate()'` = 3, `php -l` limpo, classe verde (`241/227/213`) |
| Suíte oficial | `unit` **36/479**, `feature` **544/9.973**, `full` **580/10.438** — `steps_failed=0 suite_exit=0` |
| Delta vs `FIX-01` | **+3 testes** e **+241 asserções** (`feature`); **+3 / +227** (`full`) — a diferença de 14 asserções é o ramo `201` de `T-CONC-02` |
| Defeito encontrado e corrigido | helper `technicalSheetsModule()` escrevia `modules.order = 6` **fora de transação** num **catálogo global**, derrubando `ProductiveMenuIntegrationTest` → agora *insert-only* com `order = 1` |

---

## §1 Objetivo, escopo e o que estava em aberto

O `FIX-01` entregou 8 testes de correção (`T-F2-11`…`T-F2-19`) e provou por **duas cadeias
completas de controle negativo** que os consertos de publicação/abertura são falsificáveis. Sobrou
um ponto aberto, registrado como **`FIX01-P01` / achado `F-01`**:

> `NC-F2-01` — remover o `lockForUpdate()` de `lockModel()` — **não falsificou nada**. O contrato
> (§7.3, linha 872) manda aplicar essa mutação e esperar falha de `T-F2-19`, mas `T-F2-19` mede
> **desfecho** (`409` / nenhuma revisão duplicada), e o desfecho é segurado pelas **vagas únicas**
> (`draft_guard`, `published_guard`), não pela trava do modelo.

Esta fase tinha, portanto, dois objetivos declarados:

1. **Provar a serialização em nível de processo** entre *publicar* e *abrir a próxima revisão*
   (a promessa do `F2-E-07`: a trava do **modelo** é adquirida antes de tocar a **revisão**), com
   dois processos de banco concorrentes de verdade — não dois `Http` calls no mesmo processo PHP.
2. **Reexecutar `NC-F2-01`** e apontar o caso que de fato falsifica o mecanismo.

Fora de escopo (mantido): nenhuma alteração de código de produção, nenhuma migration, nenhuma
tela, nenhuma decisão de contrato, `F3` não iniciado.

---

## §2 O que foi entregue

| Artefato | Caminho | Natureza |
|---|---|---|
| Classe de prova | `backend/tests/Feature/ProductionModelsConcurrencyTest.php` (1.646 linhas) | **teste novo** |
| Worker de concorrência | `backend/tests/Support/ProductionModelsConcurrencyWorker.php` (134 linhas) | **novo** — processo-filho com conexão própria (§3.1); são os **dois únicos** arquivos PHP desta fase |
| Evidências | `docs/reports/evidence/GRAF-FT-MODELO-F2-CONC-01/` | logs, JSONs de runtime, distribuição, dossiê do `NC-F2-01` |
| Relatório | este arquivo | documentação |

A classe **não** usa `DatabaseTransactions` de propósito (ver §3.2) e por isso **não pode** confiar
no rollback: toda empresa criada é registrada e purgada por `purgeCompanies()` no `tearDown()`, e o
único resíduo possível fora do escopo de empresa (o catálogo global `modules`) passou a ser
**somente leitura** (§7).

---

## §3 Desenho da prova

### §3.1 Processos separados, não chamadas sequenciais

`DB::transaction()` **não** compartilha transação entre conexões, e duas chamadas `Http` dentro do
processo do PHPUnit usariam o mesmo PDO — seriam apenas sequenciais e não provariam concorrência.
Por isso cada requisição concorrente roda em
`backend/tests/Support/ProductionModelsConcurrencyWorker.php`, um processo PHP com **a sua própria**
conexão MySQL: o `CONNECTION_ID()` diferente entre os workers é **asserção** do caso, não
suposição.

O worker é um kernel HTTP completo (token real, middleware de permissão, `FormRequest`, serviço);
**não** há chamada direta a `ProductionModelPublicationService`. O caminho exercitado é o de
produto.

### §3.2 Sem `DatabaseTransactions`, com limpeza explícita

A prova exige que os filhos **vejam** as fixtures, e isso só acontece com `COMMIT` de verdade.
A classe, então, não usa a trait do resto da suíte: cada empresa criada entra em `$companyIds` e é
removida por `purgeCompanies()` — que percorre as tabelas com `company_id` — seguido de
`assertNoResidue()`, que falha o caso se sobrar qualquer linha.

Consequência aceita e tratada: **tudo que não tem `company_id` escapa da limpeza**. O catálogo
`modules` é global e foi exatamente por aí que apareceu o defeito do §7.

### §3.3 Como a sobreposição é garantida (e não torcida)

Protocolo fixo de `raceOnModel()`:

1. o teste abre transação na conexão principal e trava a linha do modelo
   (`SELECT id FROM production_models WHERE id = ? FOR UPDATE`) — a **mesma** linha que
   `lockModel()` trava;
2. os workers são iniciados e cada um é esperado pelo marcador `ready` (gravado **antes** de
   `$kernel->handle()`);
3. confere que **nenhum** worker terminou — se um concluísse com a trava na mão, ele não disputava
   a trava e a corrida seria falsa;
4. ponto de observação opcional (`$whileBlocked`), ainda com a trava presa;
5. `COMMIT` — a trava cai e os workers correm de fato em paralelo;
6. coleta de saída, `status`, `pid`, `connection_id`, `booted_at`, `finished_at` e
   `waited_after_release_ms`.

`assertTransactionsOverlapped()` exige, para **cada** worker, `started_at < released_at` **e**
`finished_at > released_at`: os dois estavam dentro do serviço durante a janela e só terminaram
depois da liberação. Sem isso a asserção de desfecho ficaria tautológica — e é por isso que ela é
asserção, não comentário.

### §3.4 A sonda de travas (`F2-E-07`)

Terceira conexão (`f2_conc_probe`, cópia em memória da configuração `mysql`; nenhuma configuração
de produto é alterada), em autocommit, perguntando durante toda a janela bloqueada:

```sql
SELECT id FROM production_models          WHERE id = ?                      FOR UPDATE NOWAIT
SELECT id FROM production_model_revisions WHERE company_id = ? AND id IN (?, ?) FOR UPDATE NOWAIT
```

`NOWAIT` devolve na hora ou falha com **`3572`** (`ER_LOCK_NOWAIT`), sem deixar trava para trás.
Duas leituras por amostra, intervalo de `BLOCKED_SAMPLE_INTERVAL_US`, janela
`BLOCKED_SAMPLE_WINDOW`:

* **controle positivo** — a linha do **modelo** tem de responder `3572` em **todas** as amostras
  (a trava é do teste): prova que a sonda olha a linha certa no momento certo;
* **a prova** — as linhas de **revisão** têm de responder `null` (livres) em **todas** as
  amostras: a publicação não travou revisão nenhuma antes do modelo.

### §3.5 Evidência gravada pelo próprio teste

`recordEvidence()` escreve um JSON por caso — conexão e nível de isolamento do detentor, marcas de
tempo, `blocked`, filhos com `connection_id`/`elapsed_ms` e o bloco `extra` do caso. O destino é
configurável (`F2_CONC_EVIDENCE_DIR`), porque no runner oficial só `backend/` é montado;
para versionar, aponta-se para o diretório desta entrega. O arquivo é reescrito a cada chamada:
caso que falhe no meio **ainda deixa** o que foi observado.

---

## §4 Os três casos

| Caso | Cenário | O que assere | Asserções medidas |
|---|---|---|---|
| **`T-CONC-01`**<br>`test_duas_publicacoes_simultaneas_publicam_a_revisao_uma_unica_vez` | dois revisores publicam a **mesma** revisão ao mesmo tempo | um vence (`200`), o outro recebe `409` com a mensagem congelada de §5.5; nunca `500`; uma única revisão publicada; `published_revision_id` coerente; **um** evento `production_model.published`, do vencedor | **60** |
| **`T-CONC-02`**<br>`test_publicacao_e_abertura_da_proxima_revisao_concorrentes_nas_duas_ordens` | publicar a revisão em análise × abrir a próxima revisão, nas **duas** ordens de disparo | publicação `200` sempre; abertura em `{201, 409}` — `201` ⇒ revisão aberta **depois** (`revs = [1,2,3]`), `409` ⇒ recusada pela regra de análise com delta de auditoria `0` (`revs = [1,2]`); numeração sem duplicata nem buraco | **111 / 125 / 139** |
| **`T-CONC-03`**<br>`test_publicacao_trava_o_modelo_antes_de_tocar_a_revisao` | publicação concorrente com sonda de travas durante a janela bloqueada | `F2-E-07`: modelo travado em todas as amostras (controle positivo `3572`) e **nenhuma** revisão travada; publicação `200` ao fim | **42** |

Sobre a contagem de `T-CONC-02`: as asserções são **por caminho**. Cada abertura que vence com
`201` acrescenta catorze verificações (revisão nova, origem, numeração e auditoria de abertura),
então o total do caso varia em passos de 14 — `111`, `125` ou `139` — conforme quantas das suas
corridas internas abrem em vez de serem recusadas. Medido nas rodadas desta fase:

| Execução | `T-CONC-02` | Total da classe |
|---|---|---|
| classe, rodada A | 111 | **213** = 60 + 111 + 42 |
| classe, rodada B | 125 | **227** |
| classe, rodada C (última) | 139 | **241** |

O total da classe **não** é constante, e isso é assinatura de que os dois ramos são exercitados —
não ruído. As três rodadas de estabilidade (§8.2) caíram em `213`, `227` e `213`; a rodada
individual que fechou em `241` é a de `caso-classe-completa.txt`. Em nenhuma delas houve falha.

---

## §5 `T-CONC-02` em 5 repetições — a corrida é real, não um caminho fixo

Um único `OK` num teste de corrida pode significar que o teste sempre caiu no mesmo ramo. Por isso
o caso foi executado **cinco vezes** (uma por processo), com as duas ordens de disparo em cada uma:
**10 corridas** observadas. Fontes: `tconc-02-reps/rep{1..5}.log` (phpunit) e
`tconc-02-reps/rep{1..5}.json` (evidência gravada pelo próprio caso).

| REP | Asserções | `publicacao-primeiro` | `abertura-primeiro` |
|---|---|---|---|
| 1 | 125 | `publish 200` · `open 409` · revs `[1,2]` | `publish 200` · `open 201` · revs `[1,2,3]` |
| 2 | 111 | `publish 200` · `open 409` · revs `[1,2]` | `publish 200` · `open 409` · revs `[1,2]` |
| 3 | 125 | `publish 200` · `open 409` · revs `[1,2]` | `publish 200` · `open 201` · revs `[1,2,3]` |
| 4 | 111 | `publish 200` · `open 409` · revs `[1,2]` | `publish 200` · `open 409` · revs `[1,2]` |
| 5 | 125 | `publish 200` · `open 201` · revs `[1,2,3]` | `publish 200` · `open 409` · revs `[1,2]` |

Agregado (10 corridas): **3 `201`** e **7 `409`**; `publish = 200` em **10/10**; `revisions =
[1,2,3]` **se e somente se** a abertura venceu, `[1,2]` quando foi recusada. Delta de auditoria de
`production_model.revision_created`: `1` no caminho aberto, `0` no recusado (asserção do caso).
Distribuição consolidada em `tconc-02-branch-distribution.txt`.

**Leitura.** O desfecho **não é função do rótulo da ordem**: `201` apareceu em `abertura-primeiro`
(REP1, REP3) e em `publicacao-primeiro` (REP5); `409` apareceu nas duas ordens também. É o esperado —
os dois processos são liberados no mesmo `COMMIT` e quem chega primeiro à trava é o escalonador do
sistema operacional, não a etiqueta do teste. O que se assere não é *qual* desfecho sai, e sim que
o desfecho **cabe em uma ordem serial**: ou a abertura rodou depois da publicação (e aí existe
revisão 3 coerente), ou rodou antes, viu a revisão em análise e recusou com a mensagem congelada de
§5.6. Não existe estado híbrido — e nenhuma das 10 corridas produziu `500`, timeout ou revisão
duplicada.

---

## §6 `NC-F2-01` — o controle negativo que faltava

Dossiê completo em `evidence/GRAF-FT-MODELO-F2-CONC-01/nc-f2-01-mutant.md`. Resumo:

**Mutação** (contrato §7.3, linha 872): remover o `->lockForUpdate()` de `lockModel()`
(`ProductionModelPublicationService.php:728`).

| Medida | Original | Mutante |
|---|---|---|
| `SHA-256` do serviço | `5d2f4646…6641` | `09596c64…6626` |
| `grep -c -- '->lockForUpdate()'` | 3 | 2 |
| `T-CONC-03` — amostras da sonda | 67–68 | 67–68 |
| `T-CONC-03` — amostras com **revisão travada** | **0** (`revisions_lock_samples = []`) | **62 / 63** |
| `T-CONC-03` — controle positivo do modelo | `[3572]` | `[3572]` |
| `T-CONC-03` — `publish_status` | `200` | `200` |
| `T-CONC-03` — desfecho | `OK (1 test, 42 assertions)` | `Tests: 1, Assertions: 22, Failures: 1` |
| `T-CONC-01` / `T-CONC-02` | `200`/`409` e `{201,409}` coerentes | **inalterados** |

A mensagem da falha é a do próprio caso (`F2-E-07 violado: a publicacao tocou/travou a revisao
antes de obter a trava do modelo`), com a lista integral das amostras no log.

**O que isso fecha.** `NC-F2-01` falsifica o **mecanismo**: com a trava do modelo, a publicação fica
parada em `lockModel()` e a revisão nunca é tocada; sem ela, escorrega para `lockRevision()` e trava
as revisões (1,387 s de janela na rodada 1; 1,403 s na rodada 2). E confirma, com medição, o achado
`F-01` do `FIX-01`: **o desfecho é idêntico** com e sem a trava, porque as vagas únicas
(`draft_guard`/`published_guard`) seguram o resultado. Portanto:

* remover `lockForUpdate()` **não** pode ser detectado por `T-F2-19`/`T-CONC-01` — o contrato aponta
  o controle para o caso errado (§7.3, linha 872) → **`CONC01-P01`**;
* o valor da trava do modelo é **ordem de aquisição** (`F2-E-07`), não desfecho, e é isso que
  `T-CONC-03` mede.

**Reversão provada** (backup tirado imediatamente antes da mutação): o `diff` entre o **backup** e o
arquivo restaurado é **vazio**, `sha256` idêntico ao baseline, `grep -c -- '->lockForUpdate()'` = 3,
`grep -c 'NC-F2-01'` = 0, `php -l` limpo; e, funcionalmente, `T-CONC-03` volta a
`OK (1 test, 42 assertions)` e a classe volta a verde. O arquivo que está na árvore é **byte a byte**
o do `FIX-01` (`5d2f4646…6641`) — atenção: ele está `untracked`, então a prova é o `SHA-256`, não o
`git diff`.

---

## §7 Defeito encontrado nesta fase — contaminação do catálogo global `modules`

### §7.1 O que aconteceu

O helper `technicalSheetsModule()` (fixture de empresa dos casos) fazia
`firstOrCreate([... 'order' => 6 ...])` e, em seguida, `forceFill(['order' => 6])->save()`. Como
`modules` é **catálogo global** (não tem `company_id`) e a classe **não** usa `DatabaseTransactions`
(não pode — §3.2), esse `save()` era **commitado** e sobrevivia ao caso. O efeito não é cosmético: o
provisionamento oficial (`CoreModuleSeeder` + migration `2026_10_21_152812_*`) fixa
`productive.technical_sheets` em **`order = 1`**, e `ProductiveMenuIntegrationTest` assere
exatamente essa ordem.

Sintoma observado na suíte oficial:

```
feature  EXIT=1  Tests: 544, Assertions: 9967, Failures: 1
full     EXIT=1  Tests: 580, Assertions: 10418, Failures: 1
```

(`suites-oficiais-antes-da-correcao.txt`)

### §7.2 Diagnóstico por reprodução, não por suposição

O log detalhado daquela rodada foi sobrescrito pela execução seguinte, então a identidade da falha
foi **reproduzida** de forma controlada, mudando **só** a coluna suspeita:

| Estado de `modules.order` | `ProductiveMenuIntegrationTest` | Suíte `feature` (via `phpunit tests/Feature`) |
|---|---|---|
| **6** | `Tests: 7, Assertions: 43, Failures: 1` | `Tests: 544, Assertions: 9335, Failures: 2` |
| **1** | `OK (7 tests, 49 assertions)` | `Tests: 544, Assertions: 9355, Failures: 1` |

Mensagem da falha reproduzida — a mesma assinatura de asserção de array:

```
Failed asserting that two arrays are identical.
-    0 => 'productive.technical_sheets',
+    5 => 'productive.technical_sheets',
```

(`catalogo-modules-reproducao-order6.txt`, `catalogo-modules-reparado-order1.txt`,
`catalogo-modules-feature-suite-order6.txt`, `catalogo-modules-feature-suite-order1.txt`)

A falha que sobra na suíte `feature` com `order = 1`
(`BusinessDomainLegacyRemovalTest::test_no_frontend_source_references_business_routes`) **não** é
regressão: ela só aparece quando o `phpunit` roda direto no container de runtime com apenas
`backend/` montado, porque o teste lê arquivos do `frontend/`. No runner oficial — que monta o
repositório — a suíte `feature` é verde (§8).

### §7.3 Correção

`technicalSheetsModule()` passou a ser **insert-only**, com docblock explicando o motivo:

```php
return Module::query()->firstOrCreate(
    ['slug' => 'productive.technical_sheets'],
    [
        'name' => 'Fichas técnicas',
        'parent_id' => $parent->id,
        'level' => 3,
        'is_permissionable' => true,
        'route' => '/fichas-tecnicas',
        'is_active' => true,
        // Mesma ordem do catálogo oficial (`CoreModuleSeeder`), para que
        // um banco sem provisionamento não nasça divergente.
        'order' => 1,
    ]
);
```

Existindo a linha, o helper apenas a **lê**. Nenhum valor de provisionamento é reescrito por teste —
o `forceFill()->save()` saiu.

### §7.4 Prova de contenção

| Verificação | Resultado |
|---|---|
| `order` antes / depois de rodar a classe inteira | **1 / 1** |
| `companies` antes / depois | **1 / 1** |
| modelos e revisões `CONC-%` remanescentes | **0 / 0** |
| classe verde em execuções repetidas | `caso-classe-completa` = `241`; `estabilidade-classe-completa-{1,2,3}` = `227`, `213`, `213` — nenhuma falha (§8.1/§8.2) |
| empresas legadas `34125…34129` (resíduo de rodadas anteriores) | **removidas** do banco de testes |
| as 5 classes pré-existentes que escrevem `'order' => 6` (`PricingPolicyHttpTest`, `TechnicalSheetsModuleTest`, `TechnicalSheetCostCalculationTest`, `ProductionModelsModuleTest`, `ProductionModelsWorkflowTest`) | rodadas **em sequência** com a linha em `1` → `OK (102 tests, 1648 assertions)` e **a linha continua `1`**: escrevem dentro de `DatabaseTransactions`, o rollback funciona (`contencao-cinco-classes-order6.txt`) |

(`contencao-catalogo-global-modules.txt`, `contencao-cinco-classes-order6.txt`, `estado-banco-apos-fase.txt`, `estado-banco-final.txt`)

O vazamento era **desta classe** e só dela, porque é a única que escreve no catálogo global fora de
transação. O reparo da linha (`UPDATE modules SET order = 1 WHERE slug = 'productive.technical_sheets'`)
é **ato de ambiente de teste**, não código — registrado em `CONC01-P03` porque hoje ele depende de
intervenção manual.

---

## §8 Resultados direcionados e suíte oficial

### §8.1 Casos, um a um

| Execução | Resultado | Log |
|---|---|---|
| `T-CONC-01` sozinho | `OK (1 test, 60 assertions)` | `caso-tconc-01.txt` |
| `T-CONC-02` sozinho | `OK (1 test, 111 assertions)` | `caso-tconc-02.txt` |
| `T-CONC-03` sozinho | `OK (1 test, 42 assertions)` | `caso-tconc-03.txt` |
| classe inteira | `OK (3 tests, 241 assertions)` | `caso-classe-completa.txt`, `casos-individuais.txt` |

### §8.2 Estabilidade (3 execuções consecutivas da classe)

| Rodada | Resultado |
|---|---|
| 1 | `OK (3 tests, 227 assertions)` — `estabilidade-classe-completa-1.txt` |
| 2 | `OK (3 tests, 213 assertions)` — `estabilidade-classe-completa-2.txt` |
| 3 | `OK (3 tests, 213 assertions)` — `estabilidade-classe-completa-3.txt` |

Nove corridas de publicação × abertura, três de duas publicações simultâneas e três de sonda de
travas, **sem nenhuma falha e sem nenhum `500`**. A oscilação de 14 asserções entre rodadas é o ramo
`201` de `T-CONC-02` (§4).

### §8.3 Regressão do ciclo editorial

| Execução | Resultado |
|---|---|
| `ProductionModelsModuleTest` + `ProductionModelsWorkflowTest` | **`OK (53 tests, 963 assertions)`** — `regressao-production-models-module-e-workflow.txt` |

(`23/304` e `30/659`, exatamente os mesmos números do `FIX-01`: a fase não tocou produção.)

### §8.4 Suíte oficial (`infrastructure/tests/run-suites.sh suites`)

Duas execuções completas, ambas verdes, depois da correção do §7:

| Rodada | `unit` | `feature` | `full` | Resultado |
|---|---|---|---|---|
| intermediária | `36 / 479` | `544 / 9.959` | `580 / 10.452` | `steps_failed=0 suite_exit=0` (`suites-oficiais-summary.txt`) |
| **final** | **`36 / 479`** | **`544 / 9.973`** | **`580 / 10.438`** | **`steps_failed=0 suite_exit=0`** (`suites-oficiais-final.txt`) |

Delta contra a linha de base do `FIX-01` (`unit` 36/479, `feature` 541/9.732, `full` 577/10.211):

| Suíte | Antes | Depois | Delta |
|---|---|---|---|
| `unit` | 36 / 479 | 36 / 479 | **0** |
| `feature` | 541 / 9.732 | 544 / 9.973 | **+3 / +241** |
| `full` | 577 / 10.211 | 580 / 10.438 | **+3 / +227** |

Os **+3 testes** são os três casos desta fase. As asserções somam `60 + T-CONC-02 + 42`, e é por isso
que `feature` e `full` não fecham no mesmo número (as duas rodadas pegaram ramos diferentes de
`T-CONC-02`); em nenhum dos casos há teste perdido ou suíte pulada.

`php -l` limpo em `ProductionModelsConcurrencyTest.php` e em
`ProductionModelPublicationService.php`.

### §8.5 Validação final da árvore que está na entrega

Última execução, já **depois** de todas as edições de documentação e do teste, com o diretório de
evidência apontado para esta entrega:

```
docker run --rm --network gpros_grafica_tests_network \
  --env-file ~/.config/gpros-grafica-tests/runner.env -e APP_ENV=testing \
  -e F2_CONC_EVIDENCE_DIR=/var/www/evidence \
  -v "$PWD/backend":/var/www/html \
  -v ".../evidence/GRAF-FT-MODELO-F2-CONC-01":/var/www/evidence \
  -v ~/.config/gpros-grafica-tests/credentials:/run/gpros-creds \
  -w /var/www/html gpros-grafica-runtime:local \
  ./vendor/bin/phpunit --filter ProductionModelsConcurrencyTest

PHPUnit 11.5.55 by Sebastian Bergmann and contributors.
...                                                                 3 / 3 (100%)
Time: 00:04.108, Memory: 50.50 MB

OK (3 tests, 227 assertions)   EXIT=0
```

(`validacao-final-classe.txt`) — é a mesma árvore que fica para avaliação: teste novo, serviço
intocado e evidências regravadas. Nesta execução o `T-CONC-02` pegou **um `201` e um `409`**
(227 = 60 + 125 + 42); a rodada que pegou **dois `409`** fechou em **213** (60 + 111 + 42). O total
segue o ramo exercitado — é a assinatura de cobertura descrita no §5, não instabilidade.

A variável de ambiente é `F2_CONC_EVIDENCE_DIR` (lida em `recordEvidence()`), e os três JSONs
`runtime-evidence-*.json` desta entrega foram **regravados pela execução de fechamento**
(`recorded_at` = `2026-11-25T15:03:56+00:00`…`15:03:58+00:00`, rodada de contenção do §7.4), o que
prova que o caminho de evidência versionado funciona.

---

## §9 Limitações e defeitos remanescentes

| ID | Descrição | Impacto |
|---|---|---|
| `CONC01-L01` | **`T-CONC-02` é não determinístico por construção** (3 `201` / 7 `409` em 10 corridas). Um `409` a mais não é falha: o caso assere *coerência*, não *qual* ramo | Gate de CI precisa ler o resultado por coerência (`publish=200` + `revs` casando com o desfecho), nunca exigir um `open_status` fixo |
| `CONC01-L02` | A janela de amostragem do `T-CONC-03` é de **tempo fixo** (`BLOCKED_SAMPLE_WINDOW = 1.5 s`, intervalo de 20 ms); o número de amostras varia com a carga da máquina — **64, 66, 67 e 68** observados | Nenhuma asserção depende do número exato — só `samples >= 3`, `revisões sempre livres` e `modelo sempre travado` |
| `CONC01-L03` | O log detalhado da rodada que falhou (§7.1) foi sobrescrito pela execução seguinte; restou o **resumo** (`suites-oficiais-antes-da-correcao.txt`) | A identidade da falha foi provada por **reprodução controlada** (§7.2), não por leitura do log original — registrado em `CONC01-P05` |
| `CONC01-L04` | `BusinessDomainLegacyRemovalTest::test_no_frontend_source_references_business_routes` falha quando o `phpunit` roda direto no container de runtime (só `backend/` montado) | Artefato de ambiente, **não** regressão: no runner oficial a suíte `feature` é verde (§8.4) — `CONC01-P06` |
| `CONC01-L05` | A prova cobre **2 processos** por cenário; não há stress com N>2 nem medição de contenção sob carga | Fora do escopo declarado; `F3` (se houver) pode medir throughput |
| `CONC01-L06` | Evidência JSON só é versionada quando `F2_CONC_EVIDENCE_DIR` aponta para o diretório da entrega; no runner oficial o destino é `storage/` (efêmero) | Documentado no próprio teste; os JSONs desta rodada estão versionados |

---

## §10 Pendências

| ID | Pendência | Bloqueia? | Encaminhamento |
|---|---|---|---|
| **`CONC01-P01`** | **Errata do contrato** (`GRAF-FT-MODELO-F2-CONTRATO-01` §7.3, linha 872): o controle negativo de `lockForUpdate` aponta `T-F2-19`, que mede desfecho e **não** falsifica. Deve apontar `T-CONC-03` (mecanismo, `F2-E-07`) | **Sim** para fechar `FIX01-P01` | Decisão de contrato do Gerente — esta fase **não** edita o contrato |
| **`CONC01-P02`** | Regra explícita: helper de teste **não** escreve em catálogo global (`modules`, `module_functionalities`) fora de transação. As 5 classes que hoje escrevem `order => 6` funcionam só porque estão em `DatabaseTransactions` | Não | Proposta: nota em `AGENTS.md` de testes + revisão no próximo ciclo |
| **`CONC01-P03`** | O reparo de `modules.order` nesta fase foi **manual** (`UPDATE` no banco de testes). Não há sanidade automática que detecte divergência do catálogo provisionado | Não | Proposta: verificação no *step* de checks do runner oficial |
| **`CONC01-P04`** | `T-CONC-02` é não determinístico (§9 `L01`): definir no CI se o caso roda N repetições e como o resultado é lido (coerência, nunca desfecho fixo) | Não | Proposta nesta entrega: ler por coerência; N repetições é decisão de infraestrutura |
| **`CONC01-P05`** | Log detalhado de rodada que falha pode ser sobrescrito pela rodada seguinte (aconteceu no §7.1) | Não | Protocolo: copiar o log de falha **antes** de qualquer reexecução |
| **`CONC01-P06`** | `BusinessDomainLegacyRemovalTest` não roda no container de runtime (sem `frontend/`); falha por ambiente e polui diagnóstico | Não | Marcar `markTestSkipped` quando `frontend/` não existir, ou restringir ao runner de repositório |
| **`CONC01-P07`** | A prova limita-se a 2 processos por cenário; não há medição de contenção com N>2 nem avaliação de `FOR UPDATE NOWAIT`/timeout no caminho de produção | Não | `F3` (se autorizado) |
| **`CONC01-P08`** | Árvore com **75** entradas não commitadas em `backend/` (**73 herdadas** + os **2** arquivos novos desta fase: a classe de teste e o worker) | Não | Separar o commit desta fase |

Mensagem de commit sugerida (quando autorizado):

```
test(production-models): prova concorrencia real de publicacao x abertura de revisao (GRAF-FT-MODELO-F2-CONC-01)
```

`FIX01-P01` — a pendência que originou esta fase — **fica encerrada na parte técnica** (o mecanismo
é falsificável e está provado), com o resíduo contratual em `CONC01-P01`.

---

## §11 Contenção e declarações

### §11.1 O que mudou

| Item | Situação |
|---|---|
| Código de produção | **nenhum** — `SHA-256` de `ProductionModelPublicationService.php` = `5d2f4646…6641` (idêntico ao baseline do `FIX-01`), `grep -c 'NC-F2-01'` = **0**, `grep -c -- '->lockForUpdate()'` = **3**, `php -l` limpo. **Atenção:** esse arquivo está `untracked` nesta árvore (o módulo `ProductionModels` ainda não foi commitado), logo `git diff` **não** serve como prova de contenção — a identidade é o `SHA-256` |
| Teste adicionado | `backend/tests/Feature/ProductionModelsConcurrencyTest.php` (1.646 linhas) e `backend/tests/Support/ProductionModelsConcurrencyWorker.php` (134 linhas, o processo-filho que dá conexão própria a cada requisição) — os **dois** `untracked` |
| Migration / seeder / model / controller / rota / request / presenter | **nenhum** |
| `frontend/` | **intocado** |
| `composer.json` / `package.json` | **intocados** (nenhuma dependência nova; usa `symfony/process`, já no projeto) |
| Banco de **desenvolvimento** | **não consultado nem alterado** — todas as operações foram em `gpros_grafica_tests_mysql` |
| Banco de testes | linha de catálogo reparada (§7.4) e resíduos de rodadas anteriores removidos; estado final **reconferido por consulta** no fechamento (`modules.order` de `productive.technical_sheets` = `1`, `companies` = `1`, `production_models` = `0`, `production_model_revisions` = `0`, `audit_log` = `0`) |
| Commit / push / deploy / build | **não executados** |
| `F3` | **não iniciado** |

(`contencao-final.txt`, `estado-banco-apos-fase.txt`, `estado-banco-final.txt`)

### §11.2 Ferramentas usadas na análise

`mcp__codegraph.codegraph_explore` (consulta `ProductionModelPublicationService lockModel lockRevision
publish ProductionModelsConcurrencyTest`, índice lido do disco na hora), que confirmou `lockModel()`
em `ProductionModelPublicationService.php:724` com **5 chamadores** (`createNextRevision`, `submit`,
`publish`, `reject`, `changeStatus`) e `lockRevision()` usado por `publish`/`submit`/`reject` — a
base de por que a ordem de aquisição é o invariante que o `T-CONC-03` mede. Leitura direta e
`grep` foram usados só para complementar (helpers do teste, seeder, logs de execução).

---

## §12 Evidências versionadas

`docs/reports/evidence/GRAF-FT-MODELO-F2-CONC-01/` — **35 entradas** (34 arquivos + o diretório
`tconc-02-reps/` com 10 arquivos; 44 arquivos no total), não rastreadas no Git (`??`), prontas para o
commit desta fase.

| Arquivo | Conteúdo |
|---|---|
| `runtime-evidence-test_duas_publicacoes_simultaneas_publicam_a_revisao_uma_unica_vez.json` | `T-CONC-01`: vencedor, `409` do perdedor, 1 revisão publicada, 1 `published_guard`, delta de auditoria |
| `runtime-evidence-test_publicacao_e_abertura_da_proxima_revisao_concorrentes_nas_duas_ordens.json` | `T-CONC-02`: as duas corridas da última execução |
| `runtime-evidence-test_publicacao_trava_o_modelo_antes_de_tocar_a_revisao.json` | `T-CONC-03`: `samples = 64` (varia por carga: `64`, `66`, `67`, `68` observados), `revisions_lock_samples = []`, `model_lock_codes_distinct = [3572]`, `publish_status = 200` |
| `tconc-02-reps/rep{1..5}.log` / `rep{1..5}.json` | as 5 repetições que alimentam o §5 |
| `tconc-02-branch-distribution.txt` | distribuição consolidada (3 `201` × 7 `409`) |
| `caso-tconc-01.txt` · `caso-tconc-02.txt` · `caso-tconc-03.txt` · `caso-classe-completa.txt` · `casos-individuais.txt` | execuções direcionadas (§8.1) |
| `estabilidade-classe-completa-{1,2,3}.txt` | 3 execuções consecutivas (§8.2) |
| `regressao-production-models-module-e-workflow.txt` | `OK (53 tests, 963 assertions)` (§8.3) |
| `nc-f2-01-mutant.md` | dossiê do controle negativo (§6) |
| `nc-f2-01-mutant-output.txt` · `nc-f2-01-mutant-output-repeat2.txt` | saídas das duas rodadas mutadas |
| `pos-restauracao-tconc-03.txt` · `pos-restauracao-classe-completa.txt` · `pos-restauracao-classe-completa-repeat2.txt` | validação após a restauração |
| `sha256-servico-pos-restauracao.txt` | `5d2f4646…6641` |
| `catalogo-modules-reproducao-order6.txt` · `catalogo-modules-reparado-order1.txt` | reprodução e reparo da falha (§7.2) |
| `catalogo-modules-feature-suite-order6.txt` · `catalogo-modules-feature-suite-order1.txt` | efeito na suíte `feature` (§7.2) |
| `contencao-catalogo-global-modules.txt` · `contencao-cinco-classes-order6.txt` · `estado-banco-apos-fase.txt` · `estado-banco-final.txt` · `contencao-final.txt` | contenção (§7.4, §11): ordem `1` antes e depois da classe; as 5 classes legadas com `order => 6` rodadas em `OK (102 tests, 1648 assertions)` e a linha **continua `1`** |
| `validacao-final-classe.txt` | última execução da classe na árvore entregue: `OK (3 tests, 227 assertions)` (§8.5) |
| `suites-oficiais-antes-da-correcao.txt` | suíte com a falha (resumo preservado) |
| `suites-oficiais.txt` · `suites-oficiais-summary.txt` · `suites-oficiais-final.txt` | suítes verdes (§8.4) |

---

## §13 Veredito

**CONCLUÍDO.** A fase entrega o que prometeu:

1. **serialização provada em nível de processo** nos três cenários — workers em processos PHP
   distintos, conexões MySQL distintas (asseridas) e sobreposição de janela exigida
   (`started_at < released_at < finished_at`);
2. **`T-CONC-02` exercitado nos dois ramos**: `publish = 200` em 10/10 corridas, abertura `201` em 3
   e `409` em 7, com `revisions` sempre coerente com o desfecho;
3. **`F2-E-07` provado por sonda**: modelo travado (`3572`) em todas as amostras, revisão livre em
   todas — a publicação não toca a revisão antes de obter a trava do modelo;
4. **`NC-F2-01` falsifica o mecanismo**, e a leitura do `FIX-01` (`F-01`) sai confirmada por medição:
   a trava do modelo é **ordem de aquisição**, não desfecho;
5. **um defeito real encontrado e corrigido** (contaminação do catálogo global `modules`), com
   diagnóstico por **reprodução controlada** e prova de contenção.

**Nada de produção foi alterado** — `SHA-256` do serviço idêntico ao baseline do `FIX-01`
(`5d2f4646…6641`), `grep -c 'NC-F2-01'` = 0 e `->lockForUpdate()` presente nos 3 pontos originais
(o `git diff` desse arquivo sai vazio porque ele está `untracked`, não porque esteja igual).
O que resta é **decisão do Gerente de Engenharia**: `CONC01-P01` (errata do contrato §7.3, que
aponta o controle negativo para `T-F2-19` em vez de `T-CONC-03`) e `CONC01-P04` (política de
repetição de `T-CONC-02` no CI). Esta entrega **não** corrige contrato, **não** faz commit, push ou
deploy e **não** inicia `F3`.
