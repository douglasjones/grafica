# SPEC GRAF-COM-B1-F7-H4 — Homologação integrada do fluxo comercial B1

**Relatório de homologação — fluxo Catálogo → configuração → prévia → retorno → retomada**

| Campo | Valor |
| --- | --- |
| SPEC | `GRAF-COM-B1-F7-H4` — homologação integrada ponta a ponta do Comercial B1 |
| Contrato de origem | `GRAF-COM-B1-ARQ-02` §5.2 (`CB1-08`…`CB1-11`) e §5.4 (`CB1-E07`) |
| Natureza da fase | **Homologação** — nenhum arquivo de produto alterado (`backend/` e `frontend/` intocados) |
| Veredito | **PASS** — 9/9 vereditos, **158/158 asserções**, `EXIT=0`, 6 capturas (2 asserções de auditoria mediram nada na rodada e foram provadas por leitura direta — §3.3 / `H4-P07`) |
| Data / execução | 18 de Novembro de 2026, 12:35 (BRT) — `2026-11-18T15:35:19.115Z` |
| Ambiente | DEV — `http://localhost:8090`, Chrome headless 1600 × 1000, empresa 2 |
| Escrita de negócio | **1** (`POST /api/v1/commercial/configurations` → rascunho **#15**) |
| Escrita de leitura computada | **1** (`POST …/configurations/15/preview` — provada sem efeito) |
| Migration / dependência nova | **nenhuma** |
| Commit / push / deploy | **não executados** (proibidos pela fase) |
| B2 / FE-02 refeito | **não** — B2 não iniciado, FE-02 preservado |

---

## §0 Veredito

O fluxo comercial do B1 foi executado **inteiro em navegador real**, com login de verdade,
sem mock e **sem nenhuma interceptação de rede** (`Fetch.enable` não é usado em momento
algum). O usuário entra pelo **catálogo**, usa a ação **“Configurar item”**, cria o rascunho
pela tela, roda a **prévia de custo** pelo motor de verdade, **volta ao catálogo** pelo
`Cancelar` e **retoma o rascunho** pela grade contextual — e cada passo foi conferido contra
a **própria resposta da API**, não contra valor escrito à mão.

O que foi provado:

- **9 vereditos / 158 asserções aprovadas**, `RESULTADO PASS · EXIT=0`
  (`f7h4-qa-run.txt`) — com a ressalva 3 sobre `2` asserções de auditoria (§4.8), provadas por
  leitura direta (§3.3);
- **uma única escrita de negócio** em toda a rodada
  (`POST /api/v1/commercial/configurations` → **#15**); a prévia é `POST` mas foi provada
  **sem efeito** (§3);
- **prévia pronta** (`200`, `ready`) com o envelope real do motor —
  `materiais 156,0600 · tempo 240,5000 · preparação 60,0000 · terceirizado 0,0000 ·
  total 456,5600 · unitário 456,560000` — e **nenhuma chave de preço** (§5);
- **retomada** abriu `#15` pela grade “Rascunhos deste item” com as medidas gravadas
  (`0,9000 × 0,5000 m`) e **sem criar nem salvar nada** (só `GET`);
- **contenção medida de fora**: baseline MySQL antes/depois com delta restrito a
  `quote_item_configurations` (+1 linha) e `audit_log` (+1 linha), rascunhos pré-existentes
  **byte a byte** idênticos, `PUT/PATCH/DELETE = 0`, nenhum `5xx`, `consoleErrors = []`;
- **R8 preservado**: nenhum item de menu, nenhuma aba, nenhuma coluna e nenhum link global
  para configurações — o fluxo continua entrando **pelo item**.

Três ressalvas, declaradas e não maquiadas:

1. **V7 (T-HM-03) = SKIP justificado por medição.** O cenário “bloqueio do motor exibido como
   causa” exige um bloqueio **real** e a versão pinada (32/37) está **pronta para cálculo**
   (`ready = true`, **0** insumos de custo zero). Reproduzi-lo exigiria forjar resposta — o que
   a fase proíbe. A exibição do bloqueio permanece coberta por injeção de resposta apenas na
   `F7-H3`; aqui ela é **pendência declarada** (`H4-P03`).
2. **Três rascunhos no DEV** (#13, #14, #15). As rodadas 1 e 2 foram **descartadas por
   defeitos do próprio roteiro** (§7) e cada uma já havia criado seu rascunho antes de falhar;
   a rodada válida criou #15. Não existe rota de encerramento/`DELETE` de configuração no B1
   (`backend/app/Modules/Commercial/Routes/api.php` — “Sem `DELETE`”), logo **nada foi
   removido**: a limpeza seria ato de dados, fora do contrato do roteiro (`H4-P02`).
3. **A sonda de auditoria do V8 mediu nada** (`audit: []`): o piso da consulta era o `id` máximo
   **depois** da criação, então `id > max` nunca casa. As duas asserções de auditoria estavam,
   nessa rodada, **vazias** — e isso está declarado, não contado como prova. O `+1` de
   `audit_log` é real e a linha foi lida por fora (`§3.3`: `quote_item_configuration.created`,
   `entity_id 15`, `origin api`); o roteiro já foi corrigido (`H4-P07`, `§7` item 7).

O produto **não** precisou de nenhuma correção nesta fase: todos os defeitos encontrados
foram de **expectativa do roteiro** (calibração do artefato de prova), não de comportamento.

---

## §1 Entregáveis

| Arquivo | Tamanho / conteúdo |
| --- | --- |
| `docs/reports/evidence/GRAF-COM-B1-F7-H4/gpros-f7h4-qa.mjs` | **1.437 linhas** (89.692 bytes) — roteiro CDP V1…V9, driver próprio, sem dependência nova (`node --check` `EXIT=0`); inclui a correção da sonda de auditoria, feita **depois** da rodada (`§7` item 7) |
| `…/f7h4-qa.json` | 40.011 bytes — asserções, envelope da prévia, escritas, deltas, inventário |
| `…/f7h4-diff.json` | 917 bytes — delta do baseline (antes → depois) |
| `…/f7h4-baseline-antes.tsv` · `…/f7h4-baseline-depois.tsv` | 20.598 / 20.910 bytes — sonda somente-leitura no MySQL de DEV |
| `…/01-catalogo-configurar.png` … `…/06-rascunho-retomado.png` | 6 capturas (1600 × 1000) |
| `…/f7h4-qa-run.txt` | saída integral da rodada válida (`EXIT=0`) — cópia versionada do `.log` (ignorado pelo repositório) |
| `…/f7h4-frontend-tests.txt` | resultado dos três `npm run test:*` reexecutados (§8) |

O roteiro é **autocontido**: abre o Chrome, faz login, valida o inventário, executa os nove
vereditos, mede o banco por `docker exec … php artisan tinker` (somente `SELECT`) e grava tudo
na pasta de evidências. Se o inventário divergir (item 5 → ficha 32 → **versão 37 ativa**), ele
**para antes de escrever qualquer coisa**.

---

## §2 Ambiente e inventário

| Item | Valor medido |
| --- | --- |
| Frontend / API | `http://localhost:8090` (`GET /api/v1/health` → `200`) |
| Navegador | Chrome `--headless=new`, janela 1600 × 1000, perfil temporário |
| Credenciais | `~/.config/gpros-grafica-core/core-credentials.json` (fora do repositório) |
| Empresa do contexto | `2` |
| Item do catálogo | **5** — `HML04B-LUM` · “Letreiro luminoso em LED (04.B)” |
| Ficha técnica | **32** |
| Versão pinável | **37** (`v1`), situação **`active`**, **única ativa** da ficha |
| Lote base da versão | `1.0000` (vem do servidor, não da tela) |
| Características do item | **0** (item só com medidas) — nenhuma escolha a gravar |
| Medidas digitadas | `0.9 × 0.5 m` → gravadas em `decimal(12,4)` como `0.9000 / 0.5000` |

O inventário foi conferido **contra a API em execução** (`/commercial/configurations/options`
e `/technical-sheets/…`), não contra esta tabela: V1 aprovou 21 asserções de pré-condição
antes de qualquer escrita — `item 5 → ficha 32 → versão 37 → active` e “uma única versão
ativa”, o que garante que a pinagem feita pelo servidor é determinística.

---

## §3 Escritas e contenção

### §3.1 Requisições não seguras da rodada

| Método e rota | Papel | Efeito medido |
| --- | --- | --- |
| `POST /api/v1/auth/login` | sessão | nenhum dado de negócio |
| `POST /api/v1/commercial/configurations` | **única escrita de negócio** | 1 linha nova (`#15`) + 1 linha de auditoria |
| `POST /api/v1/commercial/configurations/15/preview` | prévia de custo | **nenhum** — delta `sinceCreate = []` |

`PUT`, `PATCH` e `DELETE` **não** aparecem na rodada (V8: `actual = ["POST"]`).

### §3.2 Delta do baseline (MySQL de DEV, sonda somente-leitura)

| Chave | Antes | Depois |
| --- | --- | --- |
| `totais.quote_item_configurations` | `10` | `11` |
| `totais.audit_log` | `194` | `195` |
| `agregados.quote_item_configurations_updated_at_max` | `2026-11-18 12:28:01` | `2026-11-18 12:35:03` |
| `agregados.audit_log_id_max` | `1788` | `1789` |
| `linha.quote_item_configurations.15` | `null` | `{status: draft, catalog_item_id: 5, technical_sheet_version_id: 37, width_m: 0.9000, height_m: 0.5000, linked_to_quote_item: 0, created_by: 2, archived_at: null, …}` |

Mais nada mudou: `sinceCreate = []` (nada aconteceu **depois** da criação — prévia, retorno e
retomada são inertes), nenhum `quote_item_cost_snapshot` foi criado (§5.4 — a prévia não
persiste), `quote_item_configuration_choices` continua com `6` linhas, materiais com
`soma = 243.3060` e `custoZero = 0` intactos, e as linhas `#6`, `#7`, `#13`, `#14` seguem
**byte a byte** iguais ao baseline. Nenhum `5xx` em toda a sessão e `consoleErrors = []`.

### §3.3 Auditoria da criação — linha real lida por fora do roteiro

A sonda de auditoria do roteiro devolveu `[]` nesta rodada por defeito **do próprio roteiro**
(`§7`, item 7 / `H4-P07`). O `+1` de `audit_log` do §3.2 é real e foi conferido por leitura
direta no MySQL de DEV (`SELECT` por `id = 1789`, a única linha nova):

| Campo | Valor |
| --- | --- |
| `id` / `created_at` | `1789` · `2026-11-18 12:35:03` |
| `company_id` / `user_id` | `2` / `2` |
| `action` / `entity` | `quote_item_configuration.created` / `quote_item_configuration` |
| `entity_id` | `15` |
| `origin` | `api` |
| `after_json` | `{status: draft, choices: [], width_m: "0.9000", height_m: "0.5000", archived_at: null, catalog_item_id: 5, linked_to_quote_item: false, technical_sheet_version_id: 37}` |

Ou seja: **um** registro de auditoria, da **criação**, com os valores efetivamente gravados e
`origin = api` — nenhuma ação de `update`/`delete`/`archive`. Isso satisfaz o que as duas
asserções do V8 pretendiam medir; o que faltou foi a medição automática.

---

## §4 Verificação por veredito

| # | Veredito | Requisito | Asserções | Situação |
| --- | --- | --- | --- | --- |
| V1 | Acesso pelo catálogo e navegação contextual | T-HM-01 · R8 R-1/R-2/R-3 | 21/21 | **PASS** |
| V2 | Criação do rascunho pela tela | T-HM-01 | 30/30 | **PASS** |
| V3 | Rascunho persistido e devolvido pela API | contrato §5.5 | 22/22 | **PASS** |
| V4 | Prévia de custo do rascunho | T-HM-04 · §7.3 | 38/38 | **PASS** (`200`) |
| V5 | Retorno ao catálogo pelo `Cancelar` | T-HM-05 | 11/11 | **PASS** |
| V6 | Retomada pela grade contextual | T-HM-05 | 13/13 | **PASS** |
| V7 | Bloqueio do motor exibido como causa | T-HM-03 | 3/3 | **SKIP** justificado |
| V8 | Contenção da rodada | — | 14/14 | **PASS** |
| V9 | Síntese do fluxo | — | 6/6 | **PASS** |
| | **Total** | | **158/158** | **PASS** |

### §4.1 V1 — o fluxo entra pelo item, não por um menu (21/21)

Login real saiu de `/login` para `/meu-trabalho` com token; `/api/v1/health` `200`;
`POST /auth/login` `200`. O grid do catálogo renderizou **5 linhas** — os **5 itens** da empresa
2 no MySQL (`ids 1, 3, 4, 5, 6`) — e a linha do item 5 apareceu completa
(`HML04B-LUM · Item de homologacao da SPEC GRAF-BASE-04.B.teste · Padronizado · Unidade ·
Sem características · Ativo`) com a ação
**“Configurar item Letreiro luminoso em LED (04.B)”** habilitada. O clique levou a
`/configuracoes-comerciais/nova?item=5` — rota correta **e** item de origem carregado na URL.

A ação só é publicada para `item.status === 'active'`
(`frontend/app/(main)/catalogo/page.tsx:338`), e o item 1 está `inactive`: por isso o catálogo
mostra **4** ações para **5** itens — ausência correta, não regressão.

As quatro asserções de **R8** fecharam o requisito de que configuração de item **não** vira
navegação: `0` itens de menu para `/configuracoes-comerciais` (R-1), `0` rótulos
“Configurações de item” na navegação (R-2), `0` abas de configuração na página e `0` links
globais para o recurso (R-3).

### §4.2 V2 — a tela cria o rascunho e diz o que fez (30/30)

Tela em modo de criação (“Novo rascunho”), cabeçalho com o item, código e unidade
(`HML04B-LUM · Unidade`), ficha e versão da **API** (`—` e `v1` — o item do inventário não tem
código de ficha cadastrado, então a tela mostra o travessão em vez de inventar rótulo) e o
aviso de que “a versão ativa é fixada na criação do rascunho e não muda depois”.

Antes do clique: **nenhuma escrita**, grade “Rascunhos deste item” com **exatamente os 4
pré-existentes** (`#14, #13, #7, #6`) e nenhuma confirmação de criação. As medidas `0.9` e
`0.5` foram **digitadas** e refletidas nos campos; o `POST` devolveu **201** com o recurso
criado, a tela exibiu a confirmação e o rascunho passou a aparecer na grade como **`#15`**.

### §4.3 V3 — o que a API devolve é o que o banco gravou (22/22)

O `GET /api/v1/commercial/configurations/15` devolveu o envelope do contrato §5.5: item `5`,
ficha `32`, versão `37` **ainda `active` na leitura**, lote base `1.0000` vindo da versão,
medidas `0.9000 / 0.5000`, **área `0.4500` derivada no servidor**, `status = draft`,
`linked_to_quote_item = false`, `archived_at = null`, datas em ISO 8601 e **nenhuma escolha**
(item sem características). A linha correspondente no MySQL tem a mesma empresa (`2`), o
mesmo item, a versão pinada `37` decidida **pelo servidor**, as medidas em `decimal(12,4)` e a
situação `draft`; o total de configurações cresceu **exatamente 1** (`10 → 11`) e os
pré-existentes ficaram intactos.

### §4.4 V4 — a prévia roda o motor de verdade e não forma preço (38/38)

`POST /api/v1/commercial/configurations/15/preview` respondeu **`200`** com `ready = true` e
**sem bloqueios**; a tela renderizou os seis valores **idênticos ao envelope** (§5) e o rodapé
declarou “Nenhum valor desta prévia foi gravado na configuração”. Nenhuma chave de preço,
margem, desconto ou `markup` no corpo **nem** no texto da tela (`§7.3`), nenhuma escrita além
dessa chamada, versão calculada `Ficha 32 · versão 37` (`v1 · Ativa`), quantidade
`1 Unidade (un)` com a unidade base rotulada **pelo motor**, medidas `0,9 × 0,5 m · área
0,45 m²`, uma linha de etapa por etapa do envelope, regras e substituições na mesma quantidade
e ação de limpar resultado disponível.

### §4.5 V5 — voltar ao catálogo não deixa rastro (11/11)

`Cancelar` foi encontrado no formulário do rascunho **já salvo**, não abriu diálogo de
alteração não salva, levou a `/catalogo` e o grid voltou com as 5 linhas. As **4** ações
“Configurar item” continuaram presentes, **uma por item elegível, sem duplicata** (5 itens na
empresa, 4 `active`; o item 1 é `inactive` e por contrato não oferece configuração), sem coluna
de configuração (cabeçalhos: `Item, Categoria, Modalidade, Unidade, Característica, Status,
Ações`), sem link paralelo para o recurso e **sem nenhuma escrita** — o retorno só emitiu
`GET`s.

### §4.6 V6 — retomar é ler o que ficou gravado (13/13)

A grade “Rascunhos deste item” voltou com **5 linhas** (`#15, #14, #13, #7, #6` — os
pré-existentes + o criado, em `created_at desc, id desc`), todas com abertura individual por
`aria-label` (“Abrir configuração #15”). A abertura levou a `/configuracoes-comerciais/15`, o
formulário hidratou o **estado do servidor** (`GET /{id}` `200`) e os campos vieram do banco —
largura `0.9` e altura `0.5`. A retomada **não criou nem salvou nada**: 22 chamadas, todas
`GET` (`/auth/me`, `/me/modules`, `/commercial/configurations{,/permissions,/options,/15}`,
`/commercial/cost-rules`, `/technical-sheets/32/versions/37`, `/technical-sheets/options`).

### §4.7 V7 — T-HM-03 não é reproduzível no DEV sem mock (3/3, **SKIP**)

Prévia **pronta** (`ready = true`) e **0** insumos de custo zero na versão pinada: o cenário
não existe no ambiente. O roteiro **não** forjou resposta (`Fetch`/`Network` sem uso) e
registrou a cobertura da exibição do bloqueio como **pendência declarada** (`H4-P03`). A via
alternativa existe no artefato: se a prévia voltar bloqueada por causa real, o mesmo roteiro
passa a verificar a causa exibida — sem alteração de código.

### §4.8 V8 — contenção (14/14)

Delta restrito a configurações e auditoria; total `10 → 11`; `updated_at_max` da configuração
igual ao `created_at` de `#15` (nada foi atualizado depois de criado); **nenhum** snapshot de
custo; escolhas intactas (`6`); materiais intactos; pré-existentes byte a byte; **nenhuma
escrita fora das três autorizadas**; métodos `["POST"]`; auditoria sem alteração/exclusão e com
no máximo o registro da criação.

**Ressalva de medição:** `12` das `14` asserções medem estado real do banco/da API. As `2` de
auditoria passaram **vaziamente** nesta rodada (sonda com piso errado → `audit: []`, `§7` item 7 /
`H4-P07`); o fato que elas cobrem foi provado **por fora** (`§3.3`: uma linha,
`quote_item_configuration.created`, `entity_id 15`, `origin api`). O `PASS` não depende delas
estar verdes por acaso: a contagem de `audit_log` (`194 → 195`) e a leitura da linha são medidas
independentes.

### §4.9 V9 — síntese (6/6)

Todos os vereditos aprovados; **exatamente uma** criação de configuração na rodada; **seis**
capturas gravadas; nenhum erro de console fora do esperado; **zero** respostas `5xx`; e o
`SKIP` de V7 declarado — o roteiro só encerra `PASS` se o `SKIP` for justificado por medição.

---

## §5 Envelope real da prévia (medido em DEV)

| Campo do envelope | Valor | Exibido na tela |
| --- | --- | --- |
| `totals.materials` | `156.0600` | `156,06` |
| `totals.time` | `240.5000` | `240,50` |
| `totals.setup` | `60.0000` | `60,00` |
| `totals.setup_stage` / `totals.setup_resource` | `60.0000` / `0.0000` | — (decomposição não publicada nesta tela) |
| `totals.outsourced` | `0.0000` | `0,00` |
| `totals.total` | `456.5600` | `456,56` |
| `totals.unit_cost` | `456.560000` | `456,56` |
| `quantity` | `1.0000` (`Unidade (un)`) | `1 Unidade (un)` |
| `measures` | `0.9000 × 0.5000 m` · área `0.4500 m²` | `0,9 × 0,5 m · área 0,45 m²` |
| `blockers` | `[]` | nenhum |
| `forbiddenKeys` (`price`, `margin`, `discount`, `markup`, `sale_price`, `unit_price`, `preco`) | `[]` | nenhum vocabulário de preço no texto |

O total fecha por aritmética do próprio envelope (`156,06 + 240,50 + 60,00 + 0,00 = 456,56`) e
o custo unitário é o total na quantidade de `1` — a tela **não** recalcula nada: cada célula é
comparada com o campo correspondente da resposta (`tela = API` em todas as seis linhas).

---

## §6 Divergência de pré-condição — **D-H4-01**

O roteiro exige como pré-condição “nenhuma configuração existente para o item homologado”, e
ela **não se verificou** no DEV:

| ID | Pré-condição | Medido | Origem | Tratamento |
| --- | --- | --- | --- | --- |
| `D-H4-01` | Nenhuma configuração comercial do item 5 | **4 rascunhos**: `#6`, `#7`, `#13`, `#14` | `#6`/`#7`: rodadas anteriores do B1 no DEV (`HOM-B1-FLUXO-01`, `UX-ACEITE-01`), preservadas por contrato. `#13`/`#14`: **rodadas descartadas de calibração deste roteiro** (§7) — cada uma criou seu rascunho antes de falhar na asserção defeituosa | Identificação por **id novo** (V2/V3), comparação **byte a byte** das linhas antigas (V3/V8) e delta **+1** na grade e no total (V6/V9) |

A divergência **não invalida** nenhuma prova: o rascunho homologado é `#15`, criado pela tela,
com id que não existia no baseline (`linha.quote_item_configurations.15: null → {…}`), e as
quatro linhas antigas foram conferidas campo a campo antes e depois. O que a divergência
**impede** é apenas a leitura “o item nunca teve configuração” — que não é requisito de
produto, só do cenário ideal.

---

## §7 Defeitos encontrados e corrigidos — todos **do próprio roteiro**

Nenhum defeito de produto foi encontrado nesta fase. As correções abaixo são de
**expectativa do artefato de prova**: as seis primeiras foram feitas durante a calibração
(rodadas 1 e 2, descartadas) e a sétima é posterior à rodada válida. O produto não foi tocado em
nenhuma delas.

| # | Defeito | Efeito | Correção |
| --- | --- | --- | --- |
| 1 | `CONFIGURE_LABEL` já continha o nome do item | expectativa virava `… (04.B) (04.B)` e falhava | comparação passou a usar o rótulo real (`catalogo/page.tsx:341`) |
| 2 | Ids da grade comparados **sensíveis à ordem** | grade ordena por `created_at desc, id desc`; a lista esperada vinha do banco em outra ordem | comparação por conjunto ordenado **desc** (mais recente primeiro) |
| 3 | Rótulo da quantidade lido do elemento errado | `textContent` pegava o texto do container | passou a ler `label[for="preview-quantity"]` |
| 4 | Totais lidos do container `#preview-total-*` | valor monetário vinha com o rótulo colado | helper `totalOf(key)` lê o `div` interno do cartão |
| 5 | `previewNonSafe` fatiada do índice **0** | contava `POST /auth/login` e a própria prévia como escrita indevida | fatiada de `nonSafeBeforePreview`, excluindo `POST …/{id}/preview` |
| 6 | V5 comparava ações (`4`) com **linhas** do grid (`5`) | falha falsa: o catálogo tem 5 itens e só 4 são `active` | passou a exigir **presença** da ação do item + **unicidade** por item |

A rodada 1 também produziu um **falso positivo de escrita** que a correção 5 eliminou: o
`POST /auth/login` era contado como escrita de negócio. Com a correção, a rodada válida mede
**exatamente** as três chamadas do §3.1.

Correção cosmética **não aplicada** (registrada em `H4-P04`): a asserção do V1 rotulada
“Ação ‘Configurar item’ habilitada” publica `actual = false` / `expected = false` porque compara
o flag **`disabled`** — o rótulo é ambíguo, o resultado é correto. Foi mantida para que o
`f7h4-qa.json` desta rodada continue idêntico ao artefato que o produziu.

**7 — sonda de auditoria vazia (defeito de expectativa, corrigido depois da rodada).** O V8 lê as
linhas de `audit_log` criadas na rodada com piso em `agregados.audit_log_id_max`, mas o valor
usado era o máximo **de depois** da criação (`gpros-f7h4-qa.mjs:1306` na versão que rodou) — logo
a consulta `id > max` devolvia sempre `[]` e as duas asserções de auditoria passavam
**vaziamente** (`audit: []` no `f7h4-qa.json`, `actual = 0` na asserção de quantidade). O produto
está correto: a linha existe e foi lida por fora (§3.3). O piso passou a ser o `id` máximo do
**baseline**; a correção é posterior à rodada válida, e por isso o `f7h4-qa.json` preserva o
`audit: []` — divergência declarada em `H4-P07`, com o valor real medido à mão.

---

## §8 Testes de frontend reexecutados

Nenhum arquivo de `frontend/` foi alterado, mas as três suítes unitárias do Comercial foram
reexecutadas para provar que o estado homologado é o estado testado
(`…/f7h4-frontend-tests.txt`):

| Script | Arquivo | Resultado |
| --- | --- | --- |
| `npm run test:item-configuration` | `tests/itemConfiguration.test.mjs` | **47/47** · `fail 0` |
| `npm run test:item-cost-rule` | `tests/itemCostRule.test.mjs` | **28/28** · `fail 0` |
| `npm run test:item-configuration-preview` | `tests/itemConfigurationPreview.test.mjs` | **17/17** · `fail 0` |
| **Total** | | **92/92** · `fail 0` |

---

## §9 Pendências

| ID | Pendência | Impacto | Encaminhamento |
| --- | --- | --- | --- |
| `H4-P01` | O texto da SPEC `GRAF-COM-B1-F7-H4` **não está versionado** em `docs/` (é o encargo congelado da fase) | rastreabilidade: o relatório cita requisitos (`T-HM-01`…`T-HM-05`, `R8 R-1…R-3`, `§7.3`) sem documento de origem no repositório | com o texto integral fornecido, arquivar em `docs/reports/GRAF-COM-B1-F7-H4-SPEC.md` (precedente `B0-S02`) |
| `H4-P02` | **3 rascunhos no DEV**: `#13` e `#14` (rodadas descartadas de calibração) e `#15` (rodada válida) | ruído no ambiente; não há rota de encerramento/`DELETE` de configuração no B1 | mantidos por decisão (limpeza seria ato de dados, fora do contrato); se o Gerente autorizar, remover por SQL com registro de evidência |
| `H4-P03` | **T-HM-03** não coberto em navegador: não existe bloqueio real no DEV (prévia `ready`, `0` insumos de custo zero) | a exibição “causa do bloqueio” só está provada por injeção (`F7-H3`) | depende de material/uso real sem custo (`E-01`/`D-2`); o roteiro já tem a via `record(...)` pronta para quando existir |
| `H4-P04` | Rótulo ambíguo do V1 (“habilitada” com `actual = false`, que é o flag `disabled`) | só leitura do relatório/JSON | corrigir o rótulo numa próxima rodada, junto com a regeneração do `f7h4-qa.json` |
| `H4-P05` | Suíte de **backend** não reexecutada nesta fase | nenhum arquivo de `backend/` foi alterado (as 78 entradas de `backend/`+`frontend/` no `git status` são herdadas; ver §11) | se a fase exigir carimbo de suíte, rodar `infrastructure/tests/run-suites.sh suites` antes do commit |
| `H4-P06` | *Working tree* com **299** entradas não commitadas (298 herdadas de fases anteriores + o relatório e as evidências desta) | risco de commit misto | separar o commit desta fase (apenas `docs/reports/GRAF-COM-B1-F7-H4-relatorio.md` + `docs/reports/evidence/GRAF-COM-B1-F7-H4/`) |
| `H4-P07` | **Sonda de auditoria do roteiro passou vaziamente** na rodada válida (`audit: []`), por usar o `id` máximo **depois** da criação como piso | as duas asserções de auditoria do V8 mediram nada; a linha real foi lida **manualmente** (§3.3) | corrigido no artefato (piso = `id` máximo do **baseline**); o `f7h4-qa.json` preserva o `audit: []` — reexecutar quando o ambiente permitir, aceitando **+1** rascunho |

Observação de fidelidade: `f7h4-qa-run.log` foi mantido na pasta de evidências, mas `*.log` é
**ignorado** pelo repositório (`.gitignore:62`); a cópia versionável é `f7h4-qa-run.txt`, com o
mesmo conteúdo.

---

## §10 Não escopo (respeitado)

| Proibição da fase | Situação |
| --- | --- |
| Alterar código de produto | **nada alterado** — `backend/` e `frontend/` sem modificação desta fase (§11) |
| Mockar ou interceptar rede | **nenhuma** chamada a `Fetch.enable`/`Network.setRequestInterception`; só leitura por `Network.getResponseBody` |
| Escrita além do rascunho | **1** escrita de negócio (`POST /commercial/configurations`); prévia provada inerte |
| Migration, seeder ou dependência | **nenhuma** |
| Commit, push, deploy, build | **não executados** |
| Avançar para B2 / refazer FE-02 | **não** — B2 não iniciado |
| Apagar/arquivar dados no DEV | **não** — nenhum registro removido ou arquivado |
| Publicar preço, margem, desconto ou `markup` | **não** — envelope e tela limpos (`§7.3`) |

---

## §11 Validação final

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Rodada de homologação | `node gpros-f7h4-qa.mjs` | `TOTAL 158/158 asserções · veredictos=9 · escritas=3 · capturas=6` · `CRIADO #15 · prévia 200 (ready) · deltas desde a criação=0` · **`RESULTADO PASS · EXIT=0`** |
| Resultado estruturado | `f7h4-qa.json` | `"result": "PASS"`, `totals = {verdicts: 9, assertions: 158, passed: 158}`, `consoleErrors: []` |
| Suítes unitárias do Comercial | `npm run test:item-configuration` · `test:item-cost-rule` · `test:item-configuration-preview` | **47/47 · 28/28 · 17/17** (`fail 0`) |
| Produto intocado | `git status --porcelain -- backend frontend` + `stat` | **78** linhas (**34** `M` + **44** `??`), todas herdadas de fases anteriores; o arquivo modificado mais recente é `frontend/package.json` (`2026-11-18 08:27`), **anterior** ao início da rodada (12:34) |
| Escopo do commit | `git status --porcelain` | **299** entradas; as duas novas são `docs/reports/GRAF-COM-B1-F7-H4-relatorio.md` e `docs/reports/evidence/GRAF-COM-B1-F7-H4/` |
| Auditoria da criação | `SELECT` por `audit_log.id = 1789` (tinker, somente leitura) | `quote_item_configuration.created` · `entity_id 15` · `origin api` · `after_json` com `0.9000 × 0.5000`, `catalog_item_id 5`, `technical_sheet_version_id 37` (§3.3) |
| Roteiro compila | `node --check gpros-f7h4-qa.mjs` | `EXIT=0` (verificado após a correção da sonda de auditoria) |

---

## §12 Declarações

1. **O fluxo do B1 foi homologado ponta a ponta em navegador real**, pela interface, com login
   de verdade e sem mock: catálogo → “Configurar item” → criação do rascunho → prévia de custo →
   retorno ao catálogo → retomada pela grade contextual.
2. **Nenhum arquivo de produto foi alterado** nesta fase (`backend/` e `frontend/` intocados,
   comprovado por `git status` e por mtime anterior à execução). As sete correções feitas foram
   no **roteiro** de prova — seis na calibração e a sétima (sonda de auditoria) depois da rodada.
3. **Uma única escrita de negócio** foi produzida (`POST /api/v1/commercial/configurations`,
   rascunho `#15`); a prévia, o retorno e a retomada foram provados **sem efeito** por delta de
   baseline medido de fora do produto.
4. **A prévia não forma preço**: nenhuma chave ou texto de preço, margem, desconto ou `markup`
   no envelope nem na tela (`§7.3`), e nenhum valor de prévia foi persistido.
5. **T-HM-03 não foi homologado em navegador** — ausência de bloqueio real no DEV — e está
   registrado como pendência (`H4-P03`), **não** como aprovação silenciosa.
6. **D-H4-01** (4 rascunhos pré-existentes, dois deles das rodadas descartadas) está declarado,
   medido e neutralizado por id novo + comparação byte a byte.
7. **Sem** commit, push, deploy, build, migration, seeder, dependência nova ou remoção de dados.
8. **Nenhuma prova foi contada duas vezes**: a auditoria da criação é a única exigência cuja
   medição automática desta rodada ficou vazia, e ela aparece declarada (§0.3, §3.3, §7-7,
   `H4-P07`) com a linha real medida por fora — não como asserção aprovada.
9. **B2 permanece não iniciado**; esta fase não abre, fecha ou altera escopo de nenhuma outra.
