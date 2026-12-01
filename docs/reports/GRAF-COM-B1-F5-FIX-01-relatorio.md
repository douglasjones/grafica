# GRAF-COM-B1-F5-FIX-01 — relatório de correção (`F5-P07` + `F5-P04`)

**Veredito:** **CONCLUÍDO** — as duas pendências da F5 estão corrigidas e travadas
por teste novo, sem migration, sem `frontend/`, sem dependência, sem commit.
**Data:** 9 de novembro de 2026 · **base:** `GRAF-COM-B1-F5-relatorio.md` (`F5-P04`, `F5-P07`)

## 1. `F5-P07` / `DD-02` — o snapshot passa a registrar a condição **avaliada**

O defeito: `applied_rules` congelava a regra **declarada** (`condition_type`,
`catalog_item_attribute_id`, `compare_option_id`) mas não o que a avaliação
**usou** — o conjunto de apoio de `attribute_option_in`
(`item_cost_effect_rule_options`: tabela filha **mutável**, editável e apagável
depois do orçamento emitido) e o valor que a **configuração** forneceu. Um
histórico que só guarda o ponteiro para a regra reescreve o passado quando a
regra muda: `D-B1-10` pede o contrário.

Correção em `app/Modules/Commercial/Support/Cost/ItemCostEffectApplier.php`
(arquivo de F4, autorizado por esta SPEC), **aditiva** em `ruleDetail()`
(linhas 185-224), mais dois auxiliares privados:

| Chave nova | Conteúdo | Fonte |
| --- | --- | --- |
| `condition_option_ids` | ids do conjunto de apoio, **ordenados** (`sort`) | `$rule->options` (relação já carregada) |
| `condition_observed` | `{option_id, value_number, value_boolean, measure_value}` ou `null` | `$context` (escolhas da configuração + `QuoteItemMeasureResolver`, a mesma fonte que o avaliador usou) |

Decisões de contrato:

- **`[]` ≠ `null`** — "a condição não tinha conjunto de apoio" é diferente de "a
  condição não compara nada" (`always` ⇒ `condition_observed: null`).
- **Ordenação** — `ruleSetHash()` (`D-B1-10`) é `sha256` do JSON canônico de
  `applied_rules`; sem `sort()`, a ordem de retorno da tabela filha mudaria o hash
  de um snapshot sem nada ter mudado.
- **Zero consulta nova** — `loadMissing('options')` na relação que o avaliador já
  carrega por lote (`T-RL-06` preservado) e o resto vem do `$context`. Nenhuma
  reconsulta de regra: o registro é **cópia**, não segunda verdade.

## 2. `F5-P04` — o pin é revalidado antes de projetar/congelar

O defeito: a configuração guarda **ids** (`technical_sheet_id`,
`technical_sheet_version_id`) e `technical_sheets.catalog_item_id` é **mutável**;
reapontar a ficha para outro produto deixava a configuração custeando a ficha
errada em silêncio (`R-16` só acusaria se `base_unit` × `unit` divergisse).

Correção em `app/Modules/Commercial/Services/CompositionAssembler.php`:
`pinnedVersion()` (linhas 181-202) passa a chamar `versionBelongsToItem()` —
**ler só a coluna** `catalog_item_id` (`$version->sheet()->value(...)`, sem
hidratar o model) — e a recusar com `abort(404, 'Ficha técnica não encontrada.')`,
o **mesmo** `404` de `findVersion()`. Como `preview`, `snapshot` e `drift` passam
todos por `trace()`, uma guarda cobre os três caminhos.

Por que `404` e não um código novo: **§11.1 não tem código para "pin órfão"**, e
reusar a resposta de "não existe" é o comportamento correto de §8.4/§8.6 — para o
chamador, "a versão pinada não serve" e "a versão não existe" são
**indistinguíveis**, o que impede descobrir ficha de outra empresa pela diferença
do erro. Nenhum contrato de resposta mudou.

## 3. Prova

Artefato novo `backend/tests/Feature/ItemCostTraceIntegrityTest.php` (547 linhas,
`DatabaseTransactions`, fixtures por `BuildsItemCostFixtures`): **4 testes / 48
asserções**, com ficha e versão criadas por `TechnicalSheetService::create`,
configuração por `ItemConfigurationService::create` (pina a versão ativa e valida
as escolhas) e snapshot pelo serviço oficial — as três adulterações (`options`,
`catalog_item_id`, `technical_sheet_version_id`) são escritas diretas de
propósito: **são** o estado corrompido que o produto precisa recusar.

| Caso | Prova |
| --- | --- |
| `T-FX-01` | regra `attribute_option_in` registra as 3 opções e a opção escolhida; `always` registra `[]` + `null` |
| `T-FX-02` | apagar as opções e desativar a regra **não** muda um byte: JSON congelado e `ruleSetHash()` idênticos |
| `T-FX-03` | ficha reapontada é recusada em `preview` **e** `snapshot`, com `404` e **zero** escrita |
| `T-FX-04` | versão de outra empresa recusada; empresa B não lê nem congela configuração de A; controle legítimo de B segue verde |

**Controles negativos** (hashes `dd6950…` e `119301…` restaurados com `diff` vazio):

- **NC-A** — guarda de `pinnedVersion()` trocada por `if (false)` ⇒ **1 falha**
  (`T-FX-03`, "O pin inválido foi aceito em preview").
- **NC-B** — as duas chaves removidas de `ruleDetail()` ⇒ **2 erros**
  (`T-FX-01`, `T-FX-02`, `Undefined array key "condition_option_ids"`).

Logo os dois artefatos **não são tautológicos**: cada correção tem um caso que
cai quando ela é desfeita.

**Suítes** (`infrastructure/tests/run-suites.sh suites`): unit **31/410**,
feature **376/6763**, full **407/7173**, `steps_failed=0 suite_exit=0`; linha de
base medida com `--exclude-filter` em **372/6715** ⇒ delta **exato** de **+4
testes / +48 asserções**. Regressão da área (4 arquivos de custo do item)
**39 testes / 465 asserções**; `php -l` limpo nos 3 arquivos.

## 4. Impacto em hashes e em dados

`composition_hash` é hash da projeção **estrutural** do DTO
(`CompositionHasher::structure()`) e `cost_hash` é hash de
`quantity + totals + insumos[].unit_cost` (`CompositionHasher::money()`): **nenhum
dos dois lê `applied_rules`**, então as chaves novas não podem alterar hash
nenhum — `T-SN-01` (que compara os hashes do snapshot com os do motor) segue
verde. `ruleSetHash()` **é** derivado de `applied_rules` e portanto muda para
snapshots **novos**; para linhas antigas ele é recomputado sobre o JSON já
gravado (sem as chaves novas) e nada o compara entre snapshots — não há
necessidade de reprocessar nem de migração.

## 5. Pendências

| ID | Pendência | Encaminhamento |
| --- | --- | --- |
| **F5FIX-P01** | evidências `*.log` não versionadas (`.gitignore:62`) | mesma de `F5-P06`: conteúdo transcrito nos `.md` de `evidence/GRAF-COM-B1-F5-FIX-01/` |
| **F5FIX-P02** | `ruleSetHash()` de snapshots **antigos** difere do que a mesma execução produziria hoje | documentado em §4; aditivo por decisão (`DD-02`), sem consumidor que compare hashes entre snapshots |
| **F5FIX-P03** | sem homologação de navegador para a recusa de pin | `F5-P08`: a tela da configuração só existe depois de B2 |
| **F5FIX-P04** | *working tree* com as 226 entradas não commitadas da F5 (+3 desta correção) | `F5-P09`: separar o commit por fase, incluindo estes 3 arquivos |

**Arquivos desta correção:** `ItemCostEffectApplier.php` e
`CompositionAssembler.php` (produto, ambos `??` desde a F5) e
`ItemCostTraceIntegrityTest.php` (novo), além de `evidencias.md` e deste
relatório. **Sem** commit, push, deploy ou build; banco `dev` **não** consultado.
