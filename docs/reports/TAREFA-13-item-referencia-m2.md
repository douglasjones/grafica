# TAREFA 13 — Item de referência em m² no DEV e fecho do pacote 1C

| | |
| --- | --- |
| **Data** | 02/12/2026 |
| **Branch** | `feat/comercial-regra-area` (base `1cf31c4`, *working tree* limpo, `== origin`) |
| **Escopo** | versão do item 4 com `base_quantity = 100 m²`, custo/primeiro ponta a ponta em DEV, rótulo da regra de área e fecho documental do pacote 1C |
| **Veredito** | **PARCIAL — passos 1–4 e 8 concluídos; PASSOS 5–7 BLOQUEADOS por dado de DEV**, não por código |

## 1. Veredito

1. **`base_quantity = 100` está correto e medido no caminho de produto.** A versão **1300** (item 4 / ficha 31 / v2, `origin_version_id = 36`) foi criada por `POST /technical-sheets/31/versions`, gravada por `PUT` com o documento completo — só `base_quantity` mudou (`1,0000` → `100,0000`), `base_unit = square_meter` preservado — e ativada. As três conferências de custo pela rota HTTP batem **dígito por dígito** com a previsão da Tarefa 12 §5.3 (§3).
2. **O passo 5 não pôde ser executado**: `POST /commercial/configurations` com `catalog_item_id = 4` responde **`422 configuration.item_multiple_active_versions`** porque o item 4 tem **4 versões ativas** em DEV — a 1300 (ficha 31) e mais **três fichas herdadas da homologação R13-F4.2** (`181`/`182`/`183`, criadas em 26/10), todas vivas (§4). A recusa é **de projeto** (`ItemConfigurationService::resolveActiveVersion`, `:578`): o serviço não escolhe “a mais recente”.
3. **Passos 6–7 (navegador e preço) ficam bloqueados pelo mesmo motivo**: a linha do orçamento exige `quote_item_configuration_id` **required** (`StoreQuoteItemRequest:114`), e não existe configuração para o item 4. Sem ela, não há linha 1 nem linha 2 para precificar.
4. **Rótulo da regra de área entregue** (era `T12-P01`): com `consumption_source = 'area'` o campo passa a **“Consumo por m²”** com a dica “Em unidades de consumo por m² da peça.”; em `fixed` o texto continua exatamente o anterior (§5). Testes `33/33`, `tsc` exit 0, `next build` exit 0.
5. **Nenhuma escrita fora do autorizado**: versão criada/gravada/ativada (passos 3–4) e nada mais; configurações, orçamentos, itens, snapshots e regras **inalterados** (§6). Nenhum arquivo de backend tocado.

## 2. Passo 2 — `preview` não grava (confirmado)

`POST /commercial/configurations/{id}/preview` foi exercitado antes de qualquer escrita: `quote_item_cost_snapshots` de **17 → 17**, `MAX(id)` **229** antes e depois, última linha `02/12 09:47:51`. A decisão de **não** gravar está em `ItemConfigurationController.php:181-212` + `CompositionAssembler.php:316-330` — nenhum caminho chama `QuoteItemCostSnapshotService`. Nenhum snapshot nasceu dos passos 3–5.

## 3. Passos 3–4 — versão 1300 do item 4 (`base_quantity = 100 m²`)

| Passo | Chamada | Resultado |
| --- | --- | --- |
| Clone | `POST /api/v1/technical-sheets/31/versions` `{"origin_version_id": 36}` | **201** — versão **1300**, `version = 2`, `status = draft` |
| Estrutura | `GET /api/v1/technical-sheets/31` | contagens **idênticas** à v36 (etapas/materiais/recursos/variáveis) |
| Gravação | `PUT /api/v1/technical-sheets/31/versions/1300` com o **documento completo** (`base_quantity = 100`, `base_unit = square_meter`, `commercial_unit_factor` nulo como na v36) | **200** — `base_quantity = "100.0000"` |
| Releitura | `GET /api/v1/technical-sheets/31` | estrutura **ainda** idêntica à v36, só o lote base mudou |
| Ativação | `PATCH /api/v1/technical-sheets/31/versions/1300/status` `{"status":"active"}` | **200** — v1300 **ativa** (`activated_at 2026-12-02 18:12:02`); v36 **inativa** no mesmo instante |

### 3.1 Custo pela rota HTTP vs. previsão da Tarefa 12 §5.3

`GET /api/v1/technical-sheets/31/versions/1300/cost?quantity=…` (v1300 ativa):

| `Q` (m²) | Lotes | Material | Tempo | Preparação | Total | `unit_cost` | Previsto (§5.3) | |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `1,0000` | 1 | `206,6636` | `56,1167` | `40,0000` | `302,7803` | **`302,780292`** | `302,780292` | ✅ |
| `1,0800` | 1 | `223,1967` | `56,7580` | `40,0000` | `319,9547` | **`296,254366`** | `296,254366` | ✅ |
| `8,4000` | 1 | `1735,9745` | `115,4400` | `40,0000` | `1891,4145` | **`225,168387`** | `225,168387` | ✅ |

### 3.2 O que a troca de lote base faz (v36 × v1300, mesmo `Q`)

| `Q` (m²) | v36 — `BQ = 1 m²` | v1300 — `BQ = 100 m²` | Efeito |
| --- | --- | --- | --- |
| `1,0000` | `302,7803` / `302,780292` | `302,7803` / `302,780292` | idêntico (1 lote nos dois) |
| `1,0800` | `408,0547` / `377,828440` (**2** lotes) | `319,9547` / **`296,254366`** (1 lote) | `−21,6%` no unitário |
| `8,4000` | `2596,2145` / `309,073149` (**9** lotes) | `1891,4145` / **`225,168387`** (1 lote) | `−27,2%` no unitário |

Os valores de `BQ = 1` são os da Tarefa 12 §5.2 — inclusive o `309,073149` da **errata E-1**, agora corroborado pela rota HTTP no mesmo motor. A conclusão de `T11-P03`/`T12-P03` fica confirmada com dado persistido: em item cotado por área, `BQ = 1 m²` faz a preparação dominar o preço.

## 4. Passo 5 — **STOP**: item 4 tem 4 versões ativas em DEV

```
POST /api/v1/commercial/configurations   {"catalog_item_id": 4}
http=422
{"code":"configuration.item_multiple_active_versions",
 "message":"O item possui mais de uma ficha técnica com versão ativa. Inative as versões excedentes antes de configurá-lo."}
```

Causa medida (`SELECT`, somente leitura):

| Ficha | Código | Item | Versão | `status` | Criada em | Origem |
| --- | --- | --- | --- | --- | --- | --- |
| 31 | `HML04B-ACM-407447` | 4 | 36 | `inactive` | 21/10 11:37 | ficha de referência (04.B) |
| 31 | `HML04B-ACM-407447` | 4 | **1300** | **`active`** | 02/12 18:12 | **esta tarefa** |
| 180 | `HML-R13F42-MOD` | 4 | 210 | `draft` | 26/10 16:00 | homologação R13-F4.2 |
| 181 | `HML-R13F42-MOA` | 4 | **211** | **`active`** | 26/10 16:30 | homologação R13-F4.2 |
| 182 | `HML-R13F42-MOB` | 4 | **212** | **`active`** | 26/10 16:30 | homologação R13-F4.2 |
| 183 | `HML-R13F42-MOC` | 4 | **213** | **`active`** | 26/10 16:30 | homologação R13-F4.2 |

- A regra é a do contrato (`GRAF-COM-B1-ARQ-02` §8.2 linha 16) e está implementada em `ItemConfigurationService::resolveActiveVersion` (`:560`, recusa em `:578`; mensagem em `ItemCostCodes::ITEM_MULTIPLE_ACTIVE_VERSIONS`). **Não é defeito**: adivinhar a versão mudaria o custo de todos os orçamentos do item.
- As três fichas `HML-R13F42-*` são **dado de homologação de outra frente** (aparecem nas evidências das frentes F4.2/IA). Inativá-las é **escrita em DEV fora dos itens 3–7 autorizados** e invalidaria as evidências daquelas tarefas — por isso a rodada parou em vez de “limpar” o item.
- **Consequência**: passos 6 e 7 não executados. A linha do orçamento exige `quote_item_configuration_id` (`StoreQuoteItemRequest:114`, `required`) e o `POST` de configuração é recusado antes de existir configuração. Os números de `unit_price`/`total_price` e a aplicação de markup (política 2 / v2 / 30%) **não foram medidos** nesta rodada.

**Caminhos de desbloqueio (decisão do Gerente, nenhum executado):**

| # | Caminho | Escrita necessária |
| --- | --- | --- |
| A | Inativar as versões 211/212/213 (ou as fichas 181–183) e refazer os passos 5–7 | `PATCH …/versions/{id}/status` em 3 versões alheias + as escritas dos passos 5–7 |
| B | Criar uma **cópia do item 4** para a prova (novo `catalog_item`, ficha própria com `BQ = 100`) | cria item + ficha + configuração — não toca nas evidências de R13 |
| C | Preparar o item 4 no *seed*/provisionamento (fora de DEV ad hoc) | migration/seeder — fora do escopo desta tarefa |

Recomendação: **B**, por não reescrever dado de outra homologação e manter o item 4 real intacto.

> **Atualização (03/12/2026, TAREFA 14).** O desbloqueio aconteceu pelo **caminho A**: as versões **211/212/213** das fichas `HML-R13F42-*` foram inativadas em DEV (as fichas ficam `draft`/`inactive`) e o item 4 voltou a ter **uma única versão ativa** — a `1300`. Com isso a configuração **570** (`catalog_item_id = 4`, `technical_sheet_version_id = 1300`, **sem** medida declarada — `width_m`/`height_m` nulos) foi criada e os **passos 6–7 foram executados pelo produto** na TAREFA 14: três linhas de orçamento (duas no item 4 em m² e uma no item 5 com medida na linha), com prévia, custo congelado, preço com markup `25,0000` da política **v1** e descarte do rascunho — `166/166` asserções em navegador real (`docs/reports/TAREFA-14-validacao-tripla-orcamento-m2.md`). A tabela acima e o `422` continuam válidos como **estado de 02/12** e como comportamento de projeto; o que mudou foi o dado de DEV.

## 5. Passo 8 — rótulo da regra de área (entrega de produto)

| Arquivo | Mudança |
| --- | --- |
| `frontend/lib/itemCostRule.ts:392-418` | novos `COST_RULE_QUANTITY_LABEL_FIXED`/`_AREA`, `COST_RULE_QUANTITY_AREA_HINT` e as funções puras `costRuleQuantityLabel` / `costRuleQuantityHint` — o texto nasce na fonte única, não na tela |
| `frontend/app/(main)/configuracoes-comerciais/ItemCostRulesSection.tsx:1389,1400` | o campo `value_quantity` passa a usar rótulo e dica derivados de `values.consumption_source` |
| `frontend/tests/itemCostRule.test.mjs` | `T13` — `fixed`/vazio/`null` mantêm “Quantidade consumida” e a dica de formato; `area` ⇒ “Consumo por m²” + “Em unidades de consumo por m² da peça.” + a restrição de 4 casas; toda origem do vocabulário tem texto |

| Prova | Resultado |
| --- | --- |
| `npm run test:item-cost-rule` | **33/33** (32 anteriores + `T13`), `# fail 0` — log em `/private/tmp/gpros-t13/build.log` |
| `npx tsc --noEmit` | **exit 0** |
| `npm run build` | **exit 0**, `Compiled successfully` |
| Texto em `fixed` | **inalterado** — nenhuma regra já cadastrada muda de leitura |

**Texto atual do campo `base_quantity` da ficha técnica (informado, não alterado):**

| Tela | Arquivo:linha | Texto hoje |
| --- | --- | --- |
| Editor da versão (campo do lote) | `frontend/app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx:1146` | **`Lote base *`** (título da seção em `:1081`: “Lote base e vigência”) |
| Criação da ficha (versão inicial) | `frontend/app/(main)/fichas-tecnicas/nova/page.tsx:496` | **`Quantidade de saída *`** |
| Erro de validação | `TechnicalSheetVersionEditor.tsx:922` | “Informe a quantidade do lote base (maior que zero).” |

Nada foi alterado nesses rótulos: `100 m²` continua sendo lido como “lote base”, o que é exato — nenhuma tela promete “peça”.

## 6. Estado de DEV e guardas

| Medição | Antes | Depois | Δ |
| --- | --- | --- | --- |
| `technical_sheet_versions` | 13 | **14** | +1 (v1300) — a única escrita de dado |
| `quote_item_configurations` | 14 | **14** | 0 (o `POST` foi recusado) |
| `quote_item_cost_snapshots` | 17 (máx. `229`) | **17** (máx. `229`) | 0 |
| `quotes` | 14 | **14** | 0 |
| `quote_items` | 12 | **12** | 0 |
| `item_cost_effect_rules` (`consumption_source = 'area'`) | 1 (0) | **1 (0)** | 0 |
| Backend / schema / dependências | — | **0** | — |

- `git status` restrito a: os 3 arquivos de `frontend/`, o relatório da Tarefa 11 (errata), o relatório da Tarefa 12 (`??`) e este relatório.
- **Nenhum** `POST` de `cost-rules`, `quotes`, `preview` com escrita ou `DELETE`; nenhuma migration, seeder, `composer.json`/`package.json`.
- **Como reverter** a escrita de dado, se o aceite exigir: `PATCH /api/v1/technical-sheets/31/versions/36/status {"status":"active"}` reativa a v36 e inativa a v1300 (a v1300 fica como histórico; não é apagada). Nenhuma configuração ou snapshot aponta para a v1300, então reverter não reescreve histórico.

## 7. Commits e publicação

| Ordem | Assunto | Arquivos |
| --- | --- | --- |
| 1 | `feat(comercial): rotula consumo por m2 quando a origem e area` | `frontend/lib/itemCostRule.ts`, `frontend/app/(main)/configuracoes-comerciais/ItemCostRulesSection.tsx`, `frontend/tests/itemCostRule.test.mjs` |
| 2 | `docs(tarefa-12): relatorio do custo por area (pacote 1C)` | `docs/reports/TAREFA-12-pacote-1C-custo-por-area.md` |
| 3 | `docs(tarefa-11): corrige a aritmetica de Q=8,4 e do cenario com regra de area` | `docs/reports/TAREFA-11-regra-area-e-derivacao.md` |
| 4 | `docs(tarefa-13): versao de 100 m2 no DEV e bloqueio da configuracao do item 4` | este relatório |

Varredura de segredos antes de cada commit (`node docs/reports/evidence/GRAF-SEG-HIGIENE-01/seg-higiene-scan.mjs HEAD`) e `push` de `feat/comercial-regra-area` **sem** `--force`.

## 8. Pendências

| ID | Pendência | Bloqueia? |
| --- | --- | --- |
| **T13-P01** | Item 4 com 4 versões ativas (§4): escolher o caminho A/B/C de desbloqueio | **sim**, para os passos 6–7 e para o aceite do 1C com dado persistido |
| **T13-P02** | `unit_price`/`total_price` e aplicação de markup (política 2/v2/30%) **não medidos** — dependem de `T13-P01` | sim, para o fecho do 1C |
| **T13-P03** | `base_quantity` como decisão comercial por tipo de item (`BQ = 100 m²` muda o preço unitário em `−21,6%` a `−27,2%`) — `T11-P03`/`T12-P03` seguem abertas | sim, para produção |
| **T13-P04** | `T11-P01`/`T11-P02` intactas: com `base_unit = m²` a regra de área conta a área **duas** vezes (§5.4 da Tarefa 11, agora com a conta corrigida) | sim, para usar regra de área em ficha medida em m² |
| **T13-P05** | Sem teste de tela para o rótulo novo (não há runner de frontend) — coberto por teste do módulo puro + `tsc` + `build` | não |
| **T13-P06** | v1300 **ativa** em DEV ao fim da rodada (`v36` inativa); reverter pela via de §6 se o aceite exigir | não |

## 9. Ferramentas e declaração

`codegraph_explore` foi a primeira consulta de descoberta (`ItemConfigurationService resolveActiveVersion`, `StoreQuoteItemConfigurationRequest`, `StoreQuoteItemRequest`, `TechnicalSheetCostService calculate`, `ItemConfigurationController preview`, `CompositionAssembler`) — índice atualizado; leitura direta e `grep -n` só para conferir **cada** citação `file:line`; medições de dado por `mysql -N -B` (somente `SELECT`) e pela API real (`/private/tmp/gpros-t13/api.sh`, credenciais de `~/.config/gpros-grafica-core/core-credentials.json`, token em arquivo `600` nunca impresso), com o dump `dev-before.sql` guardado fora do repositório.

**Declaração:** a versão de 100 m² foi criada, gravada e ativada em DEV **com autorização** (passos 3–4) e o custo bate com a previsão; a configuração do item 4 **não** foi criada porque o item tem 3 versões ativas herdadas de outra homologação — e “limpar” isso seria escrita fora do escopo autorizado. O rótulo da regra de área está entregue e provado por teste, `tsc` e `build`. **Nenhum** arquivo de backend, migration, dependência ou infraestrutura foi tocado.





