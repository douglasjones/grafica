# NC-F2-01 — remoção do `lockForUpdate()` de `lockModel()`

**Contrato `GRAF-FT-MODELO-F2-CONTRATO-01` §7.3 (linha 872):** *"remover `lockForUpdate` do
`publish()`"* → caso esperado `T-F2-19`. Na rodada `FIX-01` (`E-01`) a mutação foi executada ao
pé da letra e **não falsificou nada** (achado `F-01`, pendência `FIX01-P01`), porque `T-F2-19`
mede **desfecho** (`409`/nenhuma revisão duplicada) e o desfecho é segurado pelas vagas únicas
(`draft_guard`/`published_guard`), não pela trava do modelo.

Esta rodada reexecuta a **mesma mutação, no mesmo ponto** e aponta o caso que **de fato
falsifica** a trava do modelo: `T-CONC-03` (`test_publicacao_trava_o_modelo_antes_de_tocar_a_revisao`),
que mede **mecanismo** — a ordem de aquisição `F2-E-07` (modelo antes de revisão).

## Mutação aplicada

`backend/app/Modules/ProductionModels/Services/ProductionModelPublicationService.php`, linha
728, dentro de `lockModel()`:

```diff
         $model = ProductionModel::query()
             ->forCompany($companyId)
-            ->lockForUpdate()
+            // NC-F2-01: lockForUpdate() removido
             ->find($modelId);
```

| Medida | Valor |
|---|---|
| SHA-256 antes (baseline da fase) | `5d2f4646780216f874fe77dc28351983c6816f698bf1a8f104fc7d6797dd6641` |
| SHA-256 mutado | `09596c64907d71c2bf538c07d6fbfeee76c3a2f05fa6613e863be6a61cc26626` |
| SHA-256 após restauração | `5d2f4646780216f874fe77dc28351983c6816f698bf1a8f104fc7d6797dd6641` |
| Identidade com o baseline do `FIX-01` (§5: `5d2f464…6641`) | **idêntica** |
| `php -l` no arquivo mutado | `No syntax errors detected` |
| `grep -c -- '->lockForUpdate()'` (mutado / restaurado) | `2` / `3` |

Nota de medição: `grep -c 'lockForUpdate'` dá `3` **também** no arquivo mutado, porque o texto
do comentário contém a expressão; a contagem que distingue os dois estados é
`grep -c -- '->lockForUpdate()'` (2 no mutante, 3 no original).

A mutação foi aplicada **duas vezes** em rodadas independentes e o arquivo mutado saiu com o
**mesmo SHA-256** nas duas (`09596c64…6626`), o que mostra que a mutação é determinística.


## Execução mutada (somente `T-CONC-03`)

```
./vendor/bin/phpunit \
  --filter 'ProductionModelsConcurrencyTest::test_publicacao_trava_o_modelo_antes_de_tocar_a_revisao'
EXIT=1 ; Tests: 1, Assertions: 22, Failures: 1.
```

| Métrica | Rodada 1 (`nc-f2-01-mutant-output.txt`) | Rodada 2 (`nc-f2-01-mutant-output-repeat2.txt`) |
|---|---|---|
| Amostras da sonda na janela | **67** | **68** |
| Amostras em que a **revisão** aparecia travada | **62** | **63** |
| Código da trava observada | `3572` (NOWAIT) | `3572` (NOWAIT) |
| Intervalo entre a 1ª e a última amostra travada | **1,387 s** | **1,403 s** |
| Desfecho da publicação | `200` | `200` |

Falha observada (mensagem do próprio caso, truncada; as listas integrais estão nos dois
arquivos de log):

```
F2-E-07 violado: a publicacao tocou/travou a revisao antes de obter a trava do modelo
(amostras: 68; travas de revisao: [{"at":...,"code":3572}, ...]; ultima leitura: {"sqlstate":"HY000",
"code":3572,"message":"... 3572 Statement aborted because lock(s) could not be acquired immediately
and NOWAIT is set. (Connection: f2_conc_probe, SQL: SELECT id FROM production_model_revisions
WHERE company_id = ... AND id IN (..., ...) FOR UPDATE NOWAIT)"})
```

## Comparação original × mutante (`T-CONC-03`)

| Métrica | Original | Mutante |
|---|---|---|
| `samples` | 67–68 | 67–68 |
| `revisions_lock_samples` | **`[]`** (0 de 67–68) | **62–63 amostras** |
| `model_lock_codes_distinct` (controle positivo) | `[3572]` | `[3572]` |
| `publish_status` | `200` | `200` |
| Desfecho do caso | `OK (1 test, 42 assertions)` | `Tests: 1, Assertions: 22, Failures: 1` |

Fonte do lado original: `runtime-evidence-test_publicacao_trava_o_modelo_antes_de_tocar_a_revisao.json`
(última gravação: `extra.samples = 68`, `extra.revisions_lock_samples = []`,
`extra.model_lock_codes_distinct = [3572]`, `extra.publish_status = 200`) e
`pos-restauracao-tconc-03.txt` (`OK (1 test, 42 assertions)`). O número de amostras varia em ±1
entre execuções porque a janela é de tempo fixo; o que **não** varia é `revisions_lock_samples`
(`[]` no original) e o controle positivo do modelo (`[3572]`).

## Leitura

1. **A asserção que muda de estado é a de mecanismo.** Com a trava do modelo no lugar, a
   publicação fica **parada** em `lockModel()` e nunca chega a `lockRevision()`: **0 de 67–68**
   amostras com revisão travada. Sem a trava, ela escorrega para `lockRevision()` e a revisão
   aparece travada nas 62–63 amostras seguintes, enquanto a linha do modelo continua travada
   **pelo teste** (controle positivo `3572` em **todas** as amostras — logo a sonda estava
   olhando as linhas certas na janela certa).
2. **O desfecho (`200`) é idêntico nos dois estados.** Isso confirma, com medição, a leitura do
   `FIX-01` (`F-01`): a trava do modelo garante **ordem de aquisição** (`F2-E-07`), não
   desfecho. Por isso `NC-F2-01` não podia falsificar `T-F2-19`/`T-CONC-01` — e por isso o
   controle do contrato precisa ser reapontado para o caso de mecanismo (proposta em
   `CONC01-P01`).
3. **O controle negativo falsifica.** `T-CONC-03` sai de `OK (1 test, 42 assertions)` para
   `Failures: 1` alterando **uma linha** de produção, e volta a verde com a linha original
   restaurada byte a byte.

## Reversão provada

Restauração por cópia do backup tirado imediatamente antes da mutação
(`/tmp/pmps-nc-fresh-backup.php`), com cinco verificações independentes:

| Verificação | Resultado |
|---|---|
| `sha256` pós-restauração × baseline | **idêntico** (`5d2f4646…6641`) |
| `diff` backup × arquivo restaurado | **vazio** |
| `grep -c -- '->lockForUpdate()'` | **3** |
| `grep -c 'NC-F2-01'` | **0** |
| `php -l` | `No syntax errors detected` |

E, funcionalmente, depois de restaurar:

| Execução | Resultado |
|---|---|
| `T-CONC-03` sozinho (`pos-restauracao-tconc-03.txt`) | `OK (1 test, 42 assertions)` |
| classe completa (`pos-restauracao-classe-completa-repeat2.txt`) | `OK (3 tests, 227 assertions)` |
| classe completa, rodada anterior (`pos-restauracao-classe-completa.txt`) | `OK (3 tests, 213 assertions)` |

O `SHA-256` restaurado é o mesmo arquivo que o `FIX-01` entregou, então **nenhuma alteração
desta fase sobreviveu** no código de produção.
