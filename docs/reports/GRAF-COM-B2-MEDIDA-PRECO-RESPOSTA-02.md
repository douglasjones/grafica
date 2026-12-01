# Medida × quantidade no custo — resposta de leitura de código (A–D)

**Branch:** `backup/comercial-2026-11-30` em `e83279f` (HEAD = `origin/backup/comercial-2026-11-30`).
**Método:** leitura estática de código e leitura de histórico Git. Nenhum arquivo de produto foi
alterado, nenhuma migration/suíte foi executada, nenhuma consulta ao banco de dev foi feita (não há
container em execução neste ambiente: `docker ps` devolve apenas o cabeçalho).
**Data:** 01/12/2026. Todas as referências são `arquivo:linha`.
**Relação com `GRAF-COM-B2-MEDIDA-PRECO-RESPOSTA-01.md`:** aquele arquivo (também não versionado)
responde a outro conjunto de perguntas — medida exigindo nova configuração e onde unidade/preço são
guardados. Este documento **não o repete**: cobre combinação quantidade × medida no custo, todos os
leitores da geometria, regras dependentes de medida e a auditoria dos 7 arquivos excluídos.

---

## A) Como quantidade e medida se combinam no custo

**Resposta curta: nunca se multiplicam como dois fatores independentes.** A medida só entra no custo
depois de virar **quantidade declarada de um vínculo de material**, e é essa quantidade declarada que
o motor multiplica pela `quantity` da execução.

### A.1 O motor de custo recebe um único escalar de quantidade

| Fato | Referência |
| --- | --- |
| Entrada do motor é `(companyId, sheetId, versionId, quantity)` — só um escalar de quantidade | `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php:110` |
| Núcleo puro recebe `quantity` + composição; não recebe medida | `TechnicalSheetCostService.php:437` (`calculateFromComposition`), `:502` (`calculateComposition`) |
| `quantity` e `baseQuantity` alimentam a etapa e o número de lotes | `TechnicalSheetCostService.php:588` (`ceilDiv(Q, BQ)`), `:730-736` (`computeStage`) |
| `area_m2` **não** aparece em nenhum ponto do módulo de fichas | `grep -rn 'area_m2\|width_m\|height_m' backend/app/Modules/TechnicalSheets` → **0** ocorrências |

### A.2 A medida entra por **um** ponto: o efeito `set_material_consumption` com `consumption_source = area`

| Fato | Referência |
| --- | --- |
| `declared = round(value_quantity × area_m2, 4)` | `backend/app/Modules/Commercial/Support/Cost/ItemCostEffectApplier.php:404-416` |
| Área exigida (sem largura **ou** altura ⇒ `422 configuration.measure_missing`, nunca área presumida) | `ItemCostEffectApplier.php:408-412` → `QuoteItemMeasureResolver::requireArea()` `backend/app/Modules/Commercial/Support/Cost/QuoteItemMeasureResolver.php:86-99` |
| `area_m2 = round(width × height, 4)` por bcmath, meio para cima | `QuoteItemConfigurationPresenter::areaM2()` `backend/app/Modules/Commercial/Presenters/QuoteItemConfigurationPresenter.php:280-290` (escala 4 `:31`, meio `:34`, escala do produto 8 `:37`) |
| `area_m2` é derivada e nunca persistida | `QuoteItemMeasureResolver.php:30-35`, `:48-55` |

### A.3 Fórmula efetiva no custo do material (série, não produto de dois escalares)

`TechnicalSheetCostService::computeMaterial()` — `TechnicalSheetCostService.php:901-930`:

```
declared            = link.declaredQuantity        // já pode ser value_quantity × area_m2
consumedBase        = per_batch ? declared × Q / BQ  : declared × Q      // :912-914
consumedMaterial    = consumedBase / f_m                                 // :922
consumedWithWaste   = consumedMaterial × (1 + perda/100)                 // :924-926
cost                = consumedWithWaste × unit_cost                      // :930
```

Consequências factuais:

- a **medida** nunca multiplica a `quantity` do orçamento diretamente; ela substitui a quantidade
  declarada de **um** vínculo de material e depois sofre o mesmo escalonamento de `Q` (ou `Q / BQ`)
  que qualquer vínculo sem medida;
- `unit_cost` aparece como `total ÷ Q` no envelope (`TechnicalSheetCostService.php:653`), o que é
  coerente com o custo ser sempre proporcional a `Q`;
- os demais usos de `Q` no motor são tempo de execução (`:738`), preparação por lote (`:741` e
  `:755-830`) e terceirização (`:962`) — nenhum deles lê medida.

### A.4 Onde a medida **decide**, sem entrar na aritmética

| Fato | Referência |
| --- | --- |
| Condição `measure_between` (faixa inclusiva sobre `width_m`/`height_m`/`area_m2`) | `backend/app/Modules/Commercial/Support/Cost/CostRuleConditionEvaluator.php:373-390` |
| Sem a medida a condição é `false` (não é erro) | `CostRuleConditionEvaluator.php:381-383` (comentário `:363-370`) |
| Contexto de condição carrega `width_m`/`height_m` crus da configuração | `CostRuleConditionEvaluator.php:96-97` (`contextFromConfiguration`) |

### A.5 O que o snapshot congela

| Fato | Referência |
| --- | --- |
| `quantity` do snapshot é `result.quantity` (unidade **base**) | `backend/app/Modules/Commercial/Services/QuoteItemCostSnapshotService.php:280`, `:451` (`quantityOf`) |
| Medidas viram coluna congelada `measures` (largura/altura/área) | `QuoteItemCostSnapshotService.php:292`; cast em `Models/QuoteItemCostSnapshot.php:69` |
| `composition_hash`/`cost_hash` vêm do motor, sem recálculo | `QuoteItemCostSnapshotService.php:283-285` |

---

## B) Todos os leitores de `width_m` / `height_m` / `area_m2` (backend)

Levantamento por `grep -rn 'area_m2\|width_m\|height_m' backend/app` → **14 arquivos**, dos quais:

- **9** são a geometria do item no Comercial (as linhas 1–8 abaixo, mais `CostRuleVocabulary.php`,
  que só **declara** os nomes dos campos em `MEASURE_FIELDS` — `:179-194`);
- **5** são `Modules/ProductiveResources/*` (`Models/ProductiveResource.php:159-160,179-180`,
  `Presenters/ProductiveResourcePresenter.php:41-45`,
  `Requests/{Store,Update}ProductiveResourceRequest.php`, `Services/ProductiveResourceService.php:129-130`,
  `:218-223`, `:521-522`): são `max_width_mm`/`max_height_mm` — **envelope máximo de trabalho do
  recurso** (mm, GRAF-BASE-02.1), casados apenas por conterem a substring `width_m`/`height_m`.
  Nenhum deles participa do custo do item.

| # | Leitor | Referência | Papel | Afeta hash? |
| --- | --- | --- | --- | --- |
| 1 | `StoreQuoteItemConfigurationRequest` | `Requests/StoreQuoteItemConfigurationRequest.php:82-83` (mensagens `:106-109`) | validação de entrada (decimal 4 casas, > 0) | não |
| 2 | `QuoteItemConfiguration` (model) | `Models/QuoteItemConfiguration.php:53-54` (`$fillable`), `:76-77` (cast `decimal:4`) | dado declarado | não |
| 3 | `ItemConfigurationService` | `Services/ItemConfigurationService.php:158-159`, `:291-296`, `:439-440`, `:846-852`, `:953-954` | gravação/edição e cópia de configuração | não |
| 4 | `QuoteItemConfigurationPresenter` | `Presenters/QuoteItemConfigurationPresenter.php:46-55`, `areaM2()` `:280-290` | derivação + saída HTTP | indireto (ver B.1) |
| 5 | `QuoteItemMeasureResolver` | `Support/Cost/QuoteItemMeasureResolver.php:48-55`, `:65-72`, `:86-99` | **única** derivação de área do domínio de custo | indireto |
| 6 | `CostRuleConditionEvaluator` | `Support/Cost/CostRuleConditionEvaluator.php:96-97`, `:241`, `:373-390` | condição `measure_between` | **sim**, se houver regra `measure_between` |
| 7 | `ItemCostEffectApplier` | `Support/Cost/ItemCostEffectApplier.php:284-289` (rastro `measure_value`), `:404-416` (quantidade declarada) | efeito `set_material_consumption`/`area` | **sim** |
| 8 | `CompositionAssembler` | `Services/CompositionAssembler.php:150-153` | publica `measures` no rastro (`:342` o repassa ao snapshot) | não (não entra no hash) |
| 9 | `QuoteItemCostSnapshotService` | `Services/QuoteItemCostSnapshotService.php:292` (grava), `:157` (`drift`) | persistência e comparação | compara hashes |
| 10 | `CostSnapshotPresenter` / model | `Presenters/CostSnapshotPresenter.php:23` (docblock: `measures` **não** é publicado); `Models/QuoteItemCostSnapshot.php:54`, `:69` | saída e cast | não |

As linhas 9 e 10 não casam com o `grep` literal porque leem o agregado `measures` (o JSON que
congela as três medidas), não os campos soltos.

Frontend (leitura de apresentação, não de custo): `frontend/app/(main)/configuracoes-comerciais/SavedItemConfigurationsPanel.tsx:189`, `:324-326`; `ItemConfigurationWorkspace.tsx:86` (docblock) e `:1023-1069` (campos de largura/altura com erro por campo).

### B.1 Classificação por efeito sobre os hashes

- **Nenhum hash recebe a medida como campo.** `composition_hash` cobre estrutura —
  `CompositionHasher.php:107-118` (`base_quantity`, `base_unit`, `commercial_unit_factor`, etapas),
  `:139-148` (por vínculo: `material_id`, `declared_quantity` em `:142`, unidade, fatores, perda) e
  `:152-160` (por recurso: `multiplicity`, `is_primary`, `origin_rule_code`).
- **`cost_hash` cobre só dinheiro** — `quantity` (base) + `totals` + `insumos[].unit_cost`, com
  `ksort`/ordenação — `CompositionHasher.php:81` (`costHash`), docblock `:66-80`.
- Portanto a medida afeta hash **apenas por consequência**:
  1. se a regra aplicada usa `consumption_source = area`, `declared_quantity` muda ⇒
     `composition_hash` muda (`CompositionHasher.php:142`) e `totals` mudam ⇒ `cost_hash` muda;
  2. se a regra aplicada usa `measure_between`, a mudança de medida pode ligar/desligar o efeito ⇒
     idem;
  3. **sem** regra dependente de medida, alterar `width_m`/`height_m` **não** altera
     `composition_hash` nem `cost_hash`.
- **Snapshot existente preserva o `cost_hash` congelado**: o hash é gravado uma vez
  (`QuoteItemCostSnapshotService.php:283-285`) e `drift()` apenas recalcula o atual e compara
  (`:157`, par `cost_hash`/`current_cost_hash` em `:190-194`), sem reescrever o snapshot. O
  `drift()` usa a configuração **vigente**, logo mudar a medida aparece como
  `composition_changed`/`cost_changed` quando existir regra dependente de medida.
- `measures` **não** é publicado pela API do snapshot (`CostSnapshotPresenter.php:23`): é prova
  interna, junto de `insumos`, `applied_rules` e `substitutions`.

---

## C) Regras de custo dependentes de medida e tipos de efeito envolvidos

### C.1 Vocabulário

| Item | Referência |
| --- | --- |
| Condição `measure_between` | `backend/app/Modules/Commercial/Support/CostRuleVocabulary.php:122`, lista fechada `:131-139` |
| `measure_field` ∈ `{width_m, height_m, area_m2}` | `CostRuleVocabulary.php:179`, `:181`, `:183`; lista fechada `:190-194` |
| Escala da medida e da quantidade consumida = 4 | `CostRuleVocabulary.php:197` (`MEASURE_SCALE`) |
| `consumption_source` ∈ `{fixed, area}` | `CostRuleVocabulary.php:208-211` (`CONSUMPTION_SOURCES`), constantes `:199`, `:201` |
| Condições que exigem atributo do item (as demais) | `CostRuleVocabulary.php:147-152` |
| Efeitos registrados (8) e efeito desabilitado (`add_stage`) | `CostRuleVocabulary.php:66-75` (`EFFECTS`), `:82-84` (`DISABLED_EFFECTS`) |
| Alvo de cada efeito (lado estrutural) | `CostRuleVocabulary.php:97-106` |

### C.2 Validação (cadastro e execução)

| Fato | Referência |
| --- | --- |
| `measure_field` só é exigido e só é aceito quando `condition_type = measure_between`, na lista fechada | `backend/app/Modules/Commercial/Services/CostRuleValidator.php:414-419` |
| Faixa `min`/`max` obrigatória também para `measure_between` | `CostRuleValidator.php:421-425` |
| Revalidação em tempo de execução (regra gravada fora do vocabulário é recusada) | `CostRuleConditionEvaluator.php:186-191`, `measureFieldOf()` `:241` |
| `consumption_source` validado no efeito antes de calcular | `ItemCostEffectApplier.php:392-396` |

### C.3 As duas camadas de dependência

1. **Camada condição** — `measure_between` é ortogonal ao efeito: pode servir de gatilho para
   **qualquer** um dos 8 efeitos registrados (`CostRuleVocabulary.php:66-75`): `replace_material`,
   `set_material_consumption`, `set_material_unit`, `set_run_time`, `set_setup_time`,
   `remove_stage`, `add_resource`, `remove_resource`.
2. **Camada efeito** — apenas `set_material_consumption` lê medida **no efeito**, e só quando
   `consumption_source = area` (`CostRuleVocabulary.php:99`, `ItemCostEffectApplier.php:388-416`).
   O rastro aplicado copia `consumption_source`, `measure_field`, `compare_*` e `value_quantity` da
   regra (`ItemCostEffectApplier.php:192-210`) e o valor observado da medida
   (`observedCondition()` `:265-290`).

### C.4 Falhas previstas

| Situação | Resultado | Referência |
| --- | --- | --- |
| Condição `measure_between` sem a medida | condição `false` (regra não se aplica) | `CostRuleConditionEvaluator.php:381-383` |
| Efeito `area` sem largura/altura | `422 configuration.measure_missing` com o rótulo da regra | `QuoteItemMeasureResolver.php:86-99` |

### C.5 Cobertura de teste existente

Arquivos que citam `measure_between`/`MEASURE_`/`consumption_source`:
`backend/tests/Feature/ItemCostRuleEvaluationTest.php`, `backend/tests/Feature/ItemCostPreviewTest.php`,
`backend/tests/Feature/ItemCostHomologationTest.php`, `backend/tests/Feature/ItemConfigurationServiceTest.php`.

### C.6 Medida empírica de regras gravadas: **não realizada**

`docker ps` devolve apenas o cabeçalho (nenhum container, nenhum MySQL em execução), então **não**
houve inventário de `item_cost_effect_rules` nem de configurações com medida. Tudo o que está em
C.1–C.4 é contrato e código, não dados.


---

## D) Auditoria dos 7 arquivos excluídos: histórico Git e varredura de segredos

### D.1 Os 7 arquivos

| # | Arquivo | Estado na árvore | Ignorado? |
| --- | --- | --- | --- |
| 1 | `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42-snapshot.sql` | `??` (não versionado) | não |
| 2 | `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42b-b2b-inventory.sql` | `??` | não |
| 3 | `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42b-b2b-inventory2.sql` | `??` | não |
| 4 | `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42b-b2b-verificacao.sql` | `??` | não |
| 5 | `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42b-b3-inventory.sql` | `??` | não |
| 6 | `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42b-snapshot.sql` | `??` | não |
| 7 | `docs/reports/evidence/GRAF-COM-B1-FE-02-FIX-01/fix01-tokens-da-sessao.tsv` | `??` | não |

Nenhum dos 7 é ignorado: `git check-ignore` devolve vazio para os 7 caminhos.

### D.2 Histórico Git — resultado de `git log --all -- <arquivo>`

- **`git log --all -- <arquivo>` → `0` commits, nos 7 casos.** `git ls-tree -r` de `main` (`f36cbb8`),
  `origin/main` (`f2af7b1`), `backup/comercial-2026-11-30` (`e83279f`) e
  `origin/backup/comercial-2026-11-30` devolve **0** ocorrências dos 7 caminhos, e
  `git cat-file -e HEAD:<arquivo>` confirma **AUSENTE** nos 7.
- Com `git log --all --full-history -- <arquivo>` o caminho aparece **somente** em commits de
  *checkpoint* da ferramenta — **454** commits para `r13f42-snapshot.sql` e **120** para
  `fix01-tokens-da-sessao.tsv`, sempre com a mesma assinatura (`cline checkpoint session=…` +
  `untracked files on cline checkpoint`). Os mais recentes: `c006750`
  (`session=1796122339835_ht83r run=1`), `a49f1d8`, `0590033`, `2626aca`, `fe9eb3b`, `020a807`,
  `6a96dd0`, `f6f1c05`, `47e3976`, `29f9f3a`.
- Esses commits são alcançáveis **exclusivamente** por `refs/cline/checkpoints/1796122339835_ht83r/1`
  (`git for-each-ref --contains c006750` devolve **só** essa ref; nenhuma `refs/remotes/*`, nenhuma
  branch). Como `--all` inclui `refs/`, o checkpoint entra no `git log --all`, mas o merge é *TREESAME*
  ao primeiro pai: o caminho só aparece combinando `--all` com `--full-history`.
- Consequência factual: os **blobs existem no banco de objetos local** — `git rev-list --all
  --objects` lista os 7 (`f68e408` = `r13f42-snapshot.sql`, `441e764` =
  `r13f42b-b2b-inventory.sql`, `48f29ba` = `…-inventory2.sql`, `9cd2e1f` = `…-b2b-verificacao.sql`,
  `45c12f9` = `r13f42b-b3-inventory.sql`, `ba604ab` = `r13f42b-snapshot.sql`, `e42eca6` =
  `fix01-tokens-da-sessao.tsv`) e **120** commits de checkpoint carregam o `.tsv` —, mas o conteúdo
  **não está em nenhuma branch publicada**.

### D.3 Varredura de segredos no conteúdo versionado (`HEAD` = branch de backup)

Padrões de alto sinal, todos com **0** ocorrências (valores reais):

| Padrão | Resultado em `HEAD` |
| --- | --- |
| `AKIA[0-9A-Z]{16}` (AWS) | 0 |
| `eyJ….eyJ….…` (JWT) | 0 |
| `AIza…` (Google), `github_pat_…` (GitHub) | 0 |
| `sk_live_…`, `ghp_…`, `xox[baprs]-…` | 1 match — **texto do próprio padrão** em `docs/m2_9_c_commit_inicial.md:39` |
| `APP_KEY=base64:` com valor | 2 matches — texto do padrão em `docs/m2_9_a_preparacao_git.md:149` e o gerador de chave dos testes `infrastructure/tests/run-suites.sh:258` (`$(random_b64 32)`, chave efêmera) |
| `-----BEGIN … PRIVATE KEY-----` | 2 matches — texto do padrão em `docs/m2_9_c_commit_inicial.md:38` e em `docs/reports/GRAF-COM-B1-F3-SC-R15-DOC01-relatorio.md:81` |

Ou seja: **nenhum** valor de chave, `.pem`, JWT ou chave de nuvem em conteúdo versionado.

Ocorrências reais encontradas (valores **nunca** impressos nesta auditoria):

| # | Onde | O que há | Situação |
| --- | --- | --- | --- |
| 1 | `docs/reports/evidence/GRAF-COM-B1-FUNC-01/smoke.txt:2` | token Sanctum em claro (`id|40 chars`) no corpo da resposta, junto do e-mail de um usuário de teste | **fora dos 7**; commitado |
| 2 | `docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-02/hom02-qa.json:1266` | token Sanctum em claro | **fora dos 7**; commitado |
| 3 | `docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-02/hom02-qa-r1.json:1203` | idem | idem |
| 4 | `docs/reports/evidence/GRAF-COM-B1-FE-01-HOM-02/hom02-qa-r2.json:1176` | idem | idem |
| 5 | `docs/reports/evidence/GRAF-COM-B2-ORC-02-HOM-01/hom01-qa.json:226` | idem | idem |
| 6 | `…/GRAF-COM-B1-FUNC-01/qa-report.json:1152,1187,1222,1257` (chave `password`) e `:1158,1193,1228,1263` (chave `token`) | valor literal **`<redacted>`** (placeholder de 10 caracteres) | já higienizado |
| 7 | `…/GRAF-COM-B1-FUNC-02/qa-report.json:1342` e `…/GRAF-COM-B1-FUNC-02/manifest.json:3` | `password` com valor `<redacted>` | já higienizado |
| 8 | `backend/tests/Feature/CreateSuperAdminCommandTest.php:310` | senha de teste gerada em execução (`bin2hex(random_bytes(4))`) | não é segredo |
| 9 | `.env.example:10-12,16-17` | `DB_HOST=db`, e placeholders textuais `DB_NAME=seu_nome_de_banco`, `DB_USER=seu_usuario`, `DB_PASS=sua_senha`, `DB_ROOT_PASS=senha_forte_de_root`; `backend/.env.example` tem `APP_KEY=` vazio (`:3`) e `AWS_ACCESS_KEY_ID=`/`AWS_SECRET_ACCESS_KEY=` vazios (`:60-61`) | não é segredo; o `.env` real **não** é versionado |

Observação factual: os 5 tokens em claro (itens 1–5) são do tipo `{id}|{40 chars}` — formato de token
pessoal Sanctum, não placeholder.

### D.4 Varredura dentro dos 7 arquivos

| Arquivo | Conteúdo sensível |
| --- | --- |
| 6 `.sql` (`r13f42*`) | **somente `SELECT`** (na ordem de D.1: 23 / 28 / 7 / 11 / 32 / 31 comandos `SELECT`; **0** `INSERT`/`UPDATE`/`DELETE`/DDL); a única menção a credencial é a referência a variável de ambiente no comentário de uso — `-p"$MYSQL_ROOT_PASSWORD"` em `r13f42b-b2b-verificacao.sql:3` e `r13f42b-b3-inventory.sql:2` |
| `fix01-tokens-da-sessao.tsv` | colunas `id, tokenable_type, tokenable_id, name, created_at, expires_at`; **1 linha de dados** (`id` 3845, `name` `auth-token`, `expires_at` NULL) — **sem** valor de token e **sem** hash |

---

## Limites desta leitura

1. Item C não inclui inventário de regras gravadas: `docker ps` retorna apenas o cabeçalho (nenhum
   container, logo nenhum MySQL) neste ambiente.
2. Os hashes foram analisados em `backend/app/Modules/TechnicalSheets/Support/Cost/CompositionHasher.php`;
   não existe segunda implementação de `composition_hash`/`cost_hash`
   (`find app -name '*Hasher*.php'` → `CompositionHasher`, `PricingHasher`,
   `ProductionModelContentHasher`).
3. A varredura de segredos usou `git grep` sobre o conteúdo versionado em `HEAD`; **não** cobre blobs
   de checkpoint locais (`refs/cline/*`) nem arquivos não versionados fora dos 7 auditados.
4. Nenhum arquivo de código, migration, teste ou configuração foi alterado nesta rodada; o único
   artefato produzido é este relatório.
5. Ferramenta usada: `codegraph_explore` (`setMaterialConsumption requireArea measure
   consumption_source ItemCostEffectApplier`) confirmou o caminho
   `applyOne → setMaterialConsumption → requireArea → areaM2` e que `ItemCostEffectApplier` é
   instanciado/usado por `CompositionAssembler` — coerente com A.2/C.3. O aviso *“no covering tests
   found”* que ela emite é heurística de cobertura por símbolo e **não** foi usado como evidência:
   C.5 vem do `grep` dos arquivos de teste.
