# TAREFA 10 — Pacote 1B (relatório de entrega)

**Branch:** `feat/comercial-fluxo-orcamento`
**Base de partida:** `a740849` (`test(comercial): verifica a simulacao do orcamento ponta a ponta no navegador`)
**Escopo:** tela consolidada de configurações comerciais (`CB1-E03`), correção do filtro de situação, prova de QA em navegador real e **plano de leitura** do consumo por m² da "Placa ACM 3mm sob medida".
**Não escopo (respeitado):** backend, migrations, motor de custo, `item_cost_effect_rules`, dados de DEV, alteração do `DataGrid` compartilhado.

---

## 1. Veredito por item

| # | Item do pacote | Veredito |
| --- | --- | --- |
| 1 | Listagem consolidada `/configuracoes-comerciais` (`CB1-E03`), somente leitura | **ENTREGUE** |
| 2 | Correção do filtro de situação que abria em branco (`ALL_CONFIGURATIONS_STATUS_FILTER_ALL`) | **ENTREGUE** |
| 3 | Roteiro CDP ponta a ponta (login real → catálogo → listagem → filtro → busca → não escrita) | **ENTREGUE** — 8/8 verificações |
| 4 | Plano **somente leitura** do consumo por m² da Placa ACM (ficha/versão 36) | **ENTREGUE** (§5) — **nada criado em DEV** |
| 5 | Correção da cópia da medida da configuração no orçamento (não prometer recusa) | **ENTREGUE** |
| 6 | `tsc --noEmit`, suítes de teste unitárias e `next build` | **ENTREGUE** (§4) |
| 7 | `npm run lint` | **NÃO ENTREGUE — impossível no repositório** (sem configuração de ESLint; `next lint` abre prompt interativo) — condição pré-existente |
| 8 | Guardas de base (`HEAD`, `git status`, `backend` intocado) | **ENTREGUE** (§6) |
| 9 | Varredura de segredos no commit `a740849` | **ENTREGUE** — 0 achados (§6) |
| 10 | Commits pequenos | **ENTREGUE** (§7) |

---

## 2. O que foi entregue

### 2.1 Tela consolidada de configurações (`CB1-E03`)

- `frontend/app/(main)/configuracoes-comerciais/page.tsx` (582 linhas, novo): cabeçalho `Configurações de item`, cartão `Configurações salvas da empresa`, badge de contagem (`14 configurações`), busca por item/código/configuração, filtro de situação, `DataGrid` com as colunas **Item · Configuração · Situação · Medidas · Área · Ficha fixada · Criada em · Ações**, estado restrito explicado pelo escopo `commercial.configurations`, estado de erro com nova tentativa e estado vazio com caminho para o catálogo.
- `frontend/lib/itemConfiguration.ts` (+185 linhas): bloco consolidado de vocabulário e de leitura da resposta (`ALL_CONFIGURATIONS_*`, contagem singular/plural, nota de truncamento, estados de vazio/restrito/erro) e `ALL_CONFIGURATIONS_STATUS_FILTER_ALL = 'Todas as situações'`.
- `frontend/app/(main)/catalogo/page.tsx`: entrada `#catalog-configurations-link` (`Configurações salvas`) no cabeçalho do catálogo — o escopo `commercial.configurations` nasce **sem item de menu**, então a porta fica na tela onde a configuração nasce.
- **Somente leitura**: não existe ação de editar, criar, copiar, prévia ou congelar na tela; a coluna **Ações** apenas leva ao contexto existente.

### 2.2 Defeito real encontrado e corrigido

`DataGrid` semeia **todo** filtro em `'all'`, mas só emite `<option>` para os valores declarados em `statusOptions`. A tela declarava apenas `draft`/`ready`, então o `<select>` de situação:

1. abria em **branco** (valor `all` sem rótulo correspondente);
2. **não voltava** a "todas" depois de filtrar — a única saída era recarregar.

Correção na **página** (opção `all` declarada com rótulo próprio), **sem tocar** no componente compartilhado: alterar o `DataGrid` mudaria o comportamento de todas as listagens em um pacote de homologação de tela. `T-LC-04b` trava o rótulo e verifica que ele **não** pertence a `ALL_CONFIGURATION_STATUS_FILTERS` (senão viraria um filtro de negócio selecionável).

### 2.3 Cópia da medida no orçamento

`frontend/lib/commercialQuote.ts`: `quoteConfigurationMeasureReference` passou a distinguir **três** estados do servidor (par ausente, par incompleto, par completo). A frase de ausência afirmava `422 configuration.measure_missing` **incondicionalmente**, mas `QuoteItemMeasureResolver::requireArea()` só é chamado quando uma regra de custo consome geometria (`measure_field`): para item sem regra de área a tela prometia uma recusa que não ocorre. Agora diz o **risco**, nomeia a dimensão que falta no par incompleto e mantém o código do `422` no texto.

---

## 3. Prova em navegador real (item 3)

Roteiro: `docs/reports/evidence/TAREFA-10/gpros-tarefa10-cb1e03-qa.mjs` (login real, Chrome headless, 1600 × 1000, sem `Fetch.enable`).
Evidência: `tarefa10-cb1e03-qa.json` + 5 capturas (`01-catalogo-entrada.png` … `05-busca-sem-resultado.png`).

**Resultado: 8/8 verificações, `EXIT=0`, duas execuções consecutivas idênticas.**

| Verificação | Prova |
| --- | --- |
| V0 login | login real, `POST /auth/login` **200**, redireciona para `/meu-trabalho`, token presente. `login_attempts_to_hydrate = 2`: o formulário é **repreenchido** depois da hidratação do SSR (sem isso o próprio `POST` volta `422`) |
| V1 entrada | clique real em `#catalog-configurations-link` (`Configurações salvas`) → `/configuracoes-comerciais` |
| V2 cabeçalho e portão | `h1 = Configurações de item`, cartão `Configurações salvas da empresa`, nenhum bloco restrito nem erro de listagem |
| V3 grade contra a API | 8 cabeçalhos **idênticos** aos esperados; **14 linhas na tela = 14 na API**, mesmos ids na mesma ordem (`1,10,11,…,18,6,7,8,9`); badge `14 configurações`; placeholder de busca conferido; `row_mismatches = []` |
| V4 filtro | valor inicial `all`, opções `[all=Todas as situações, draft=Rascunho, ready=Pronta]`; `draft` → 14/14; `ready` → **0 na API**, e a tela mostra **a mensagem de vazio** (`ready_filter_shows_empty_message = true`), não uma linha fantasma; `draft` esconde as prontas e vice-versa (0/0); limpar volta a `14 configurações` |
| V5 busca sem resultado | 1 linha, célula `Nenhuma configuração corresponde aos filtros.`, **0 botões de abrir**; limpar devolve 14 |
| V6 truncamento | `meta.total = 14 = data.length` ⇒ nota **ausente** na tela (a expectativa é derivada do payload, não escrita à mão) |
| V7 higiene | 101 requisições, **todas 200**; `writes_attempted = []`; `response_injection_used = false`; 68 comandos CDP, **nenhum `Fetch.*`**; `console_errors = []`. Única escrita não segura de toda a sessão: `POST /api/v1/auth/login` (corpo com senha mascarada) |

Notas de método (defeitos do próprio roteiro, corrigidos):

- seleção **estrutural** (`thead th` / `tbody tr`) em vez de classes hash do CSS Modules;
- índices de célula em `COL = {item:0, identifier:1, status:2, measures:3, area:4, sheet:5, createdAt:6}`, em vez de números soltos (o deslocamento de uma coluna fazia o V3 comparar situação com medidas);
- `applyFilter()` espera o React **assentar** antes de ler a grade;
- `cdp_commands_sent` é derivado de `Object.keys(cdpCalls)` + soma por comando (o contador anterior não refletia os envios);
- a nota de truncamento é julgada por `meta.total × data.length`, então rodar com 14 ou 200 registros produz a expectativa correta sem reescrever o teste.

---

## 4. Validação executada

| Comando | Resultado |
| --- | --- |
| `npm run test:item-configuration` | **68 testes / 68 OK**, `EXIT=0` |
| `npm run test:commercial-quote` | **80 testes / 80 OK**, `EXIT=0` |
| `npx tsc --noEmit` | **`EXIT=0`** (sem saída) |
| `npm run build` (`next build`) | **`EXIT=0`** — `✓ Compiled successfully`, 45 páginas, sem erro de tipo |
| `node --check` no roteiro CDP | `EXIT=0` |
| `npm run lint` | **não executável**: o `frontend/` não tem configuração de ESLint e o `next lint` abre prompt interativo (`How would you like to configure ESLint?`). Condição **pré-existente**, não introduzida por este pacote; nenhum arquivo de configuração foi criado para "resolver" isso |

`php -l`, suítes PHPUnit e migrations **não** foram executados: nenhum arquivo de `backend/` foi tocado (§6).

---

## 5. Plano (somente leitura) — consumo por m² da "Placa ACM 3mm sob medida"

> **Nada foi criado, alterado ou removido em DEV.** Toda a leitura abaixo veio de `SELECT` via `docker exec … mysql -N -B`.

### 5.1 Estado medido

| Entidade | Valor |
| --- | --- |
| Item de catálogo | **4** `HML04B-ACM` — *Placa ACM 3mm sob medida (04.B)*, `status = active` |
| Ficha técnica | **31** `HML04B-ACM-407447` — *Comunicação visual — placa ACM 3mm* |
| Versão | **36** (v1), **`active`**, `base_quantity = 1.0000`, `base_unit = square_meter` |
| Etapa | **29** (seq 1, operação 5): `setup_time_minutes = 15.00`, `setup_cost = 40.0000`, `setup_cost_mode = stage`, `run_time_minutes = 2.5000` |
| Vínculo de material | **36** → material **3** `HML04B-ACM` (*Placa ACM 3mm*), `unit = square_meter`, `reference_cost = 187.4500`, `consumption_mode = per_unit`, `quantity = 1.0500`, `waste_percent = 5.00` |
| Configurações salvas | **0** (`quote_item_configurations` vazia) |
| Regras de custo | **1** — id **11** `TESTE-CUSTO-01` (`set_setup_time`, 10 min, versão 35, item 3). **Nenhuma** regra de consumo por área |

Sem configuração e sem regra de área, **não existe hoje nenhum caminho em DEV** que calcule a placa por m²: a ficha fixa 1,05 m² por unidade e o preço da peça é sempre o mesmo, qualquer que seja o tamanho.

### 5.2 Passos para quando houver autorização (nada disto foi executado)

**Passo 1 — configuração com geometria**
`POST /api/v1/commercial/configurations` (permissão `commercial.configurations,create`):

```json
{ "catalog_item_id": 4, "width_m": "0.9000", "height_m": "1.2000", "choices": [] }
```

A versão **não** vai no corpo: o servidor deriva do item (§5.3 / D-B1-09) e resolve a versão **ativa 36**. `area_m2` resultante: `0.9000 × 1.2000 = 1.0800`.

**Passo 2 — regra de consumo por área**
`POST /api/v1/commercial/cost-rules` (permissão `commercial.cost_rules,create`):

```json
{
  "catalog_item_id": 4,
  "technical_sheet_version_id": 36,
  "code": "ACM-CONSUMO-AREA",
  "name": "Consumo da placa por área",
  "condition_type": "always",
  "effect_type": "set_material_consumption",
  "target_stage_id": 29,
  "target_material_link_id": 36,
  "consumption_source": "area",
  "value_quantity": "1.0000",
  "precedence": 100
}
```

`value_quantity = 1.0000` — **não** 1,05. A perda de 5% continua declarada no **vínculo** e o motor a aplica **depois** da quantidade (`TechnicalSheetCostService:924-926`: `consumed_with_waste = consumed × (1 + w/100)`). Usar 1,0500 na regra aplicaria a perda duas vezes (1,05 da regra × 1,05 do vínculo).

`precedence` é livre em `1…65535` e só precisa ser única no escopo (item + versão); não há outra regra para o item 4.

**Passo 3 — verificação pela prévia**
`POST /api/v1/commercial/configurations/{id}/preview` com `{ "quantity": 1 }` deve devolver:

| Grandeza | Hoje (ficha fixa) | Com a regra de área (0,90 × 1,20) |
| --- | --- | --- |
| Área da configuração | — | `1.0800` m² |
| m² consumidos | `1.0500` | `1.0000 × 1.0800 = 1.0800` |
| m² com perda (5%) | `1.1025` | `1.1340` |
| Custo do material (`187.4500`/m²) | `206.6636` | `212.5683` |

O custo de preparação da etapa (15 min / `40.0000`, modalidade `stage`) **não** muda: a regra toca só a quantidade do vínculo.

**Prova de recusa (a mesma regra, sem geometria)**
`POST /preview` numa configuração **sem** `width_m`/`height_m` deve devolver
`422 configuration.measure_missing` — *“Informe largura e altura: a regra ACM-CONSUMO-AREA consome por área.”*
(`QuoteItemMeasureResolver::requireArea()` → `ItemCostCodes::MEASURE_MISSING`).

### 5.3 Riscos e lacunas medidos

1. **Contradição entre validador e motor (bloqueante para o passo 2 sem `value_quantity`).**
   `CostRuleValidator:305-317` **não exige** `value_quantity` quando `consumption_source = area` (“Consumo por geometria não declara quantidade”), mas `ItemCostEffectApplier:399-401` **exige** e responde
   `422 configuration.rule_effect_unsupported` (“`set_material_consumption` (sem value_quantity)”) na avaliação.
   Ou seja: a regra é aceita no cadastro (`201`) e falha na prévia. O plano usa `value_quantity` explícito e o passo 3 cobre esse caso como controle negativo.
2. **Nome enganoso.** A coluna `value_quantity` é lida como **consumo por m²** quando a origem é `area` (`ItemCostEffectApplier:372-384`), não como quantidade. Quem cadastrar “1,05” achando que é a quantidade final aplica a perda em dobro.
3. **Cobertura de teste.** `set_material_consumption` com `area` **tem** cobertura de feature (`ItemCostRuleEvaluationTest:446,949`, `ItemCostPreviewTest:284`, `QuoteItemLineMeasureTest:988`, `ItemCostHomologationTest:97`) — corrigindo o diagnóstico inicial de “sem testes”. Já `QuoteItemMeasureResolver::requireArea()` e `::measure()` **não** têm teste unitário direto: `QuoteItemMeasureResolverTest` cobre apenas a leitura do bloco de medida congelado (`T-MR-01…04`).
4. **Superfície HTTP já existe.** `/api/v1/commercial/cost-rules` (GET/POST/PUT/PATCH status, escopo `commercial.cost_rules`) está roteado em `backend/app/Modules/Commercial/Routes/api.php:211-227`, junto de `/configurations` (`:119-161`) e `/cost-snapshots` (`:182-192`). O antigo STOP de “superfície HTTP ausente” **não** se aplica mais.
5. **Sem escrita em DEV nesta rodada** — por decisão do pacote. Por isso a aritmética acima é derivada do código (fórmula e escalas lidas no motor), não medida em resposta HTTP.

---

## 6. Guardas de base e segurança

| Guarda | Resultado |
| --- | --- |
| Branch | `feat/comercial-fluxo-orcamento` |
| Base declarada | `a740849` |
| HEAD após os commits de código | `b750857` |
| `git diff --stat a740849..HEAD -- backend` | **vazio** — nenhum arquivo de backend, migration, seeder ou configuração tocado |
| `git diff --stat a740849..HEAD -- frontend` | 6 arquivos, **+1023 / −15** (2 novos, 4 editados) |
| Varredura de segredos | `seg-higiene-scan.mjs a740849` → `arquivos_versionados=2254 varridos=1761 binarios_ignorados=0 grandes_ignorados=0` · **`arquivos_com_achado=0 achados=0`** · `EXIT=0` |
| Dados em DEV | nenhuma escrita: só `SELECT`. Nenhuma configuração, regra, ficha ou versão criada/alterada/removida |

---

## 7. Commits

| Hash | Assunto |
| --- | --- |
| `53d54ba` | `fix(comercial): texto de medida da configuracao nao promete recusa` — `frontend/lib/commercialQuote.ts`, `frontend/tests/commercialQuoteMeasure.test.mjs` |
| `b750857` | `feat(comercial): listagem consolidada de configuracoes comerciais (CB1-E03)` — `frontend/lib/itemConfiguration.ts`, `frontend/app/(main)/configuracoes-comerciais/page.tsx`, `frontend/app/(main)/catalogo/page.tsx`, `frontend/tests/itemConfiguration.test.mjs` |
| *este relatório* | `docs(tarefa-10): relatorio e evidencias do pacote 1B` — `docs/reports/TAREFA-10-pacote-1B.md`, `docs/reports/evidence/TAREFA-10/`, mais os relatórios/evidências dos pacotes 1A anteriores que ainda estavam fora do versionamento |

Nenhum `push` foi feito. O `DataGrid` compartilhado (`frontend/components/ui/DataGrid.tsx`) **não** foi modificado.

---

## 8. Pendências

| ID | Pendência |
| --- | --- |
| **T10-P01** | **Lint**: o `frontend/` não tem ESLint configurado (`next lint` pergunta a configuração e trava em modo não interativo). Configurar ESLint é decisão de infraestrutura, fora deste pacote — até lá, `tsc --noEmit` é a única barreira estática. |
| **T10-P02** | **Contradição validador × motor** (§5.3 item 1): `area` sem `value_quantity` é aceita no cadastro e falha na avaliação com `422 configuration.rule_effect_unsupported`. Vale uma errata (exigir `value_quantity` para `area` no validador, ou aceitar a ausência no applier assumindo 1 m²/m²) — **decisão de contrato**, não de engenharia. |
| **T10-P03** | **Sem teste unitário direto** de `QuoteItemMeasureResolver::requireArea()`/`::measure()`: a recusa de medida depende de testes de feature indiretos. |
| **T10-P04** | **Plano por m² não executado**: exige `POST` em `/configurations` e `/cost-rules` em DEV, autorização explícita e teste de aceite (o passo 3 do §5.2 é o roteiro de aceite). |
| **T10-P05** | **Nota de truncamento** nunca exercitada com `meta.total > data.length` em DEV (14 configurações, `per_page` 100): a expectativa foi derivada do payload, a tela com 200+ registros não foi vista. |
| **T10-P06** | **Entrada da tela**: o escopo `commercial.configurations` não tem item de menu, então o único caminho é o catálogo. Se o menu passar a listar o escopo, o atalho do catálogo continua válido (não é duplicidade de navegação). |

---

## 9. Ferramentas CodeGraph utilizadas

`codegraph_explore` — usado para localizar a superfície HTTP comercial (`configurations`, `cost-rules`, `cost-snapshots`), o caminho do efeito `set_material_consumption` (`ItemCostEffectApplier::setMaterialConsumption`) e os resolvedores de medida (`QuoteItemMeasureResolver::measure`/`requireArea`), apontando os chamadores de cada um. A confirmação final dos números de linha, das regras do validador e da cobertura de testes foi feita por leitura direta e `grep` (as linhas citadas no §5 foram conferidas uma a uma).
