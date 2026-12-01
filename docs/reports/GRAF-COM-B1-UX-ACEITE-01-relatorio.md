# GRAF-COM-B1-UX-ACEITE-01 — Identificação das configurações na lista de rascunhos

**Entrega:** `GRAF-COM-B1-UX-ACEITE-01`
**Objeto:** seção **“Rascunhos deste item”** do workspace de configuração
comercial (`/configuracoes-comerciais/nova?item=<id>`) — cada configuração
passa a ser identificável pelo **`id` real** (o mesmo número da rota) e a ação
de abrir deixa de ser um ícone anônimo para virar o botão textual **Abrir**, sem
alterar backend, contrato ou comportamento de gravação.
**Tipo:** ajuste de **apresentação** em frontend + homologação em navegador real
(CDP).
**Data:** 18/11/2026 · **Rodada válida:** QA final `EXIT=0` (**11/11
verificações**), `apiErrors = []`, `consoleErrors = []`, `escritas = []`.
**Alteração de backend nesta fase:** **nenhuma**. **Migration criada/aplicada:**
**nenhuma**. **Dependência nova:** **nenhuma**. **Commit/push/deploy:** **não
executados**.
**Veredito:** **CONCLUÍDO** — a lista mostra `#12`, `#11`, `#10`, `#9`, `#8`,
`#1` para os seis rascunhos reais do item homologado, a ação é um botão textual
`Abrir` com `aria-label` por linha, duas linhas diferentes abrem duas rotas
diferentes e o detalhe confirma `Configuração #<id>`. Ver §7, §8 e §12.

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-UX-ACEITE-01-relatorio.md` |
| Revisão | **R0** (emissão) |
| Produto alterado | **frontend**: `configuracoes-comerciais/ItemConfigurationWorkspace.tsx` (colunas + ação) e `lib/itemConfiguration.ts` (formatador do identificador) |
| Teste ampliado | `frontend/tests/itemConfiguration.test.mjs` — **U1** e **U2** (núcleo puro do identificador) |
| Backend / migration / seeder / permissão / rota | **não tocados** |
| Roteiro | `docs/reports/evidence/GRAF-COM-B1-UX-ACEITE-01/gpros-uxaceite01-qa.mjs` (653 linhas, CDP próprio) |
| Saída da rodada válida | `uxaceite01-qa.json` (**11/11**, `EXIT=0`) + `uxaceite01-qa-run.txt` |
| Evidências | `docs/reports/evidence/GRAF-COM-B1-UX-ACEITE-01/` — 3 capturas, 6 logs (`*.txt`), 1 JSON, 1 roteiro, 2 arquivos de SHA-256 |
| Consulta de código | CodeGraph `codegraph_explore` (`ItemConfigurationWorkspace`, `ItemConfiguration`, `formatConfigurationIdentifier`) + leitura direta para o diff dos dois arquivos |
| Veredito | **§12 — CONCLUÍDO** |

## 1. Entregáveis — mapa de leitura

| # | Entregável | Onde está |
|---|---|---|
| 1 | O que foi entregue, arquivo por arquivo | §2 |
| 2 | O defeito de origem: antes × depois da grade | §3 |
| 3 | Decisões de tela (identificador, ação textual, “Copiada de”) | §4 |
| 4 | Contenção: o que **não** foi tocado | §5 |
| 5 | Validação executada (teste focado, tipos, CDP) | §6 |
| 6 | Medição da rodada: as 11 verificações com os valores obtidos | §7 |
| 7 | Controles negativos NC-1…NC-3 e restauração provada | §8 |
| 8 | Evidências e observações de ambiente | §9–§10 |
| 9 | Pendências com ID | §11 |
| 10 | Veredito | §12 |

## 2. O que foi entregue

| Arquivo | Papel | Situação |
|---|---|---|
| `frontend/app/(main)/configuracoes-comerciais/ItemConfigurationWorkspace.tsx` (1.001 linhas) | grade de rascunhos: nova **primeira coluna** `Configuração` e ação **textual** `Abrir` | alterado (2 blocos: `draftColumns` e o cabeçalho/descrição da seção) |
| `frontend/lib/itemConfiguration.ts` (912 linhas) | `formatConfigurationIdentifier(id)` — `#<id>` para inteiro positivo, `—` para id inválido | alterado (1 função nova, exportada) |
| `frontend/tests/itemConfiguration.test.mjs` (670 linhas) | **U1** (identificador = `id` da rota, sem zero-padding) e **U2** (id inválido não vira `#NaN`) | alterado (2 testes novos) |
| `docs/reports/evidence/GRAF-COM-B1-UX-ACEITE-01/gpros-uxaceite01-qa.mjs` (653 linhas) | roteiro CDP da homologação, com expectativa derivada da API real | **novo** |
| `docs/reports/evidence/GRAF-COM-B1-UX-ACEITE-01/*` | 3 capturas + 6 logs (`*.txt`) + `uxaceite01-qa.json` + 2 SHA-256 | **novo** |
| `docs/reports/GRAF-COM-B1-UX-ACEITE-01-relatorio.md` | este relatório | **novo** |

Nada além disso: `backend/`, migrations, seeders, permissões, `services/`,
rotas, `ui-kit.css` e as demais telas ficaram intactos (§5).

## 3. O defeito de origem: antes × depois da grade

A grade de retomada nasceu no `GRAF-COM-B1-UX-01` como “data · versão ·
medidas · **Continuar**” e, na implementação do workspace, ficou com a **data de
criação como primeira coluna** e a ação como **ícone isolado**
(`IconActionButton`, sem rótulo visível). Consequência prática: seis rascunhos
do mesmo item — todos com a mesma ficha fixada e, com frequência, as mesmas
medidas — eram **indistinguíveis** antes do clique, e o identificador que a
rota usa não aparecia em lugar nenhum da lista.

| Coluna (antes) | Coluna (depois) | Efeito |
|---|---|---|
| ~~(não existia)~~ | **Configuração** — `#<id>` em negrito | identifica a configuração com o **mesmo número da rota** `/configuracoes-comerciais/<id>` |
| Criado em | Criado em | inalterado (`formatConfigurationDateTime`) |
| Ficha técnica fixada | Ficha técnica fixada | inalterado |
| Medidas | Medidas | inalterado (`formatConfigurationMeasures`) |
| Características | Características | inalterado (contagem de escolhas) |
| Ações — ícone sem rótulo | **Ações** — botão `btn btn-secondary btn-sm` com texto **Abrir** e `aria-label="Abrir configuração #<id>"` | a ação passa a ser legível por leitura e por leitor de tela |

A descrição da seção continua sendo a frase aprovada — “Configurações salvas
deste produto. Abra uma configuração para consultar ou continuar seu
preenchimento.” — e o comportamento de navegação é o mesmo (`router.push` para
`/configuracoes-comerciais/<id>`); portanto **nenhum comportamento mudou**: o
que mudou é o que a tela **diz**.

## 4. Decisões de tela

### 4.1 O identificador é o `id` da rota — não uma numeração de exibição

`formatConfigurationIdentifier(id)` devolve `#<id>` **sem zero-padding, sem
truncamento e sem reordenar**. A razão é rastreabilidade: o que a lista mostra é
exatamente o segmento que a URL usa para abrir (`/configuracoes-comerciais/12`
⇔ `#12`) e exatamente o número do título do detalhe (`Configuração #12`,
padrão herdado do `GRAF-COM-B1-FE-01-HOM-02`). Id nulo/inválido (`0`, negativo,
`NaN`, fracionário) renderiza `—`, para que um payload inesperado não produza
`#NaN` na tabela (**U2**). Nenhum “código amigável” foi inventado: não existe
campo de código na configuração, e inventar um exigiria backend.

### 4.2 A ação é textual: **Abrir**, com o identificador no rótulo acessível

O ícone isolado não dizia o que fazia nem qual linha abriria. O botão agora tem
texto visível **Abrir** (classe `btn btn-secondary btn-sm`, o mesmo padrão de
ação secundária de linha usado nas demais listagens) e `aria-label="Abrir
configuração #<id>"`, de modo que a leitura por tecnologia assistiva não depende
de contexto posicional. O `onClick` é o mesmo de antes e continua sendo
**navegação**, não gravação.

### 4.3 “Copiada de #ID”: **não exibido** (limite do contrato)

Uma configuração pode nascer de “Copiar para rascunho” (`CB1-E08`), mas o
contrato **não expõe a origem da cópia**: `QuoteItemConfigurationPresenter::toArray`
devolve `id`, item, ficha fixada, medidas, escolhas, situação, vínculo e datas, e
`quote_item_configurations` não tem coluna de configuração de origem. Exibir
“Copiada de #ID” exigiria campo, presenter, migration e mudança de contrato —
**fora do escopo autorizado**. O roteiro registra isso em **V7**, que confirma a
**ausência** da informação na tela em vez de presumi-la. A decisão está tomada e
documentada em comentário no ponto de composição; se o Gerente quiser o dado, é
uma fase de backend (§11, `UXA-P02`).

### 4.4 Nada de backend, nada de comportamento

O ajuste é de apresentação. As escolhas acima foram feitas para **não** tocar:
payload (`buildItemConfigurationPayload`), leituras (`GET`), escrita (`POST`/
`PUT`), permissões (`view/create/update`), estados (vazio, carregando, erro,
somente leitura) e navegação contextual (`?from=`). O roteiro prova isso medindo
as requisições e o estado persistido antes/depois (**R1**).

## 5. Contenção — o que **não** foi tocado

| Categoria | Situação medida |
|---|---|
| `backend/` (código, rotas, presenter, requests, migrations, seeders) | **0 arquivo desta fase**. `git status --porcelain backend` → **54** entradas, **todas herdadas**: os arquivos mais recentes de backend têm mtime de **17/11/2026** (`ItemConfigurationService.php` 14:17:46), anteriores a esta rodada |
| Migrations criadas / aplicadas | **0 / 0** |
| Dependências (`package.json`, `composer.json`) | **não tocados**; o script `test:item-configuration` já existia |
| Contrato HTTP / permissões / menus | **não tocados** |
| CSS (`ui-kit.css`) | **não tocado** — o botão reusa `btn btn-secondary btn-sm` |
| Textos de outras telas / outros estados | **não tocados** |
| Dados do ambiente | **nenhuma configuração criada, copiada, salva ou descartada** (`R1`: `escritas = []`, ids antes = ids depois) |
| Separação do commit | **não trivial**: a tela (`app/(main)/configuracoes-comerciais/`, `??`), o núcleo (`lib/itemConfiguration.ts`) e os testes (`tests/`) estão **untracked** desde as fases `FE-01`/`FE-02` do B1 — o delta desta fase vive dentro deles, e o commit terá de incluir o conjunto (`UXA-P05`) |
| Commit / push / deploy | **não executados** |

## 6. Validação executada

| Passo | Comando | Resultado |
|---|---|---|
| Sintaxe do roteiro | `node --check gpros-uxaceite01-qa.mjs` | ok (sem saída), antes e depois da rodada |
| Núcleo puro (unitário) | `node --test tests/itemConfiguration.test.mjs` | **47 testes / 47 pass / 0 fail**, `TESTS_EXIT=0` (inclui **U1**, **U2**) |
| Tipos | `npx tsc --noEmit` (em `frontend/`) | `TSC_EXIT=0`, nenhuma saída |
| Homologação em navegador real | `node docs/reports/evidence/GRAF-COM-B1-UX-ACEITE-01/gpros-uxaceite01-qa.mjs` | **11/11 verificações**, `QA_EXIT=0`, `apiErrors = []`, `consoleErrors = []` |
| Controles negativos | NC-1, NC-2, NC-3 (§8) | cada mutação derrubou **exatamente** a verificação que a cobre; restauração provada por SHA-256 |
| Robustez do instrumento | embutida no roteiro | preenchimento do login **conferido por leitura do DOM** antes de enviar; `api()` repete `401`/`5xx` até 3× e registra em `steps.apiRetries`; a varredura registra `status` por item e `V0.expectativa-da-api` **falha** se alguma leitura não for `200` (§10, `O-3`) |

O roteiro roda em Chrome headless (`--headless=new`, 1600 × 1000, perfil
temporário), com login **real** (`POST /api/v1/auth/login` com as credenciais de
provisionamento) e sem interceptar nenhuma resposta: todos os números exibidos
vêm da API do ambiente. Na rodada válida: `camposDoLogin = { emailConfere: true,
passwordLength: 24, tentativasDePreenchimento: 1 }`, `apiRetries = []` e
`scan = [{item 6: 200/0}, {item 3: 200/6}, {item 5: 200/2}, {item 4: 200/0}]`.

## 7. Medição da rodada válida (11/11)

Item escolhido pelos dados reais: **3** — `HML04B-DIG · Cartao de visita 4/4 -
impressao digital (04.B)`, com **6 rascunhos** (`ids = [12, 11, 10, 9, 8, 1]`,
`meta.total = 6`).

| # | Verificação | O que foi medido |
|---|---|---|
| `V0.login-real` | sessão real | token em `localStorage` **e** `GET /commercial/configurations/permissions` = **200** (ver §10, `O-1`) |
| `V0.expectativa-da-api` | expectativa derivada do servidor | `itemId = 3`, `drafts = [12, 11, 10, 9, 8, 1]`, `total = 6`, `itensVarridos = 4`, `errosDeVarredura = []`, `retentativas = []` — **nada escrito à mão** |
| `V1.descricao-da-secao` | frase da seção | obtido **=** esperado: “Configurações salvas deste produto. Abra uma configuração para consultar ou continuar seu preenchimento.” |
| `V2.colunas-preservadas` | cabeçalhos | `["Configuração","Criado em","Ficha técnica fixada","Medidas","Características","Ações"]` — ordem e rótulos exatos |
| `V3.ids-distintos` | coluna 1 × `id` da API | `["#12","#11","#10","#9","#8","#1"]` **=** `expectedLabels`, todos distintos, 6 linhas; exemplos conferidos: `#12 · 18/11/2026 08:46 · HML04B-DIG-407447 · v1 · Medidas não informadas · 1 preenchida` |
| `V4.acao-textual-abrir` | ação | 6 botões, todos `text = "Abrir"`, `aria-label = "Abrir configuração #<id>"`, `hasIcon = false`, classe `btn btn-secondary btn-sm`; `iconOnlyButtons = 0` |
| `V5.abrir-leva-ao-id-correto` | clique → rota | linha `#1` → `/configuracoes-comerciais/1` |
| `V6.detalhe-titulo-configuracao` | detalhe coerente | `h1 = "Configuração #1"`, com “Ficha técnica”, “Medidas informadas” e “Área calculada pelo servidor” |
| `V7.sem-copiada-de` | limite do contrato | texto “Copiada de” **ausente** da tela |
| `V8.duas-linhas-duas-rotas` | duas linhas ≠ duas rotas | `#1 → /configuracoes-comerciais/1` **e** `#12 → /configuracoes-comerciais/12` (ids distintos) |
| `R1.nao-escreve-e-dados-preservados` | contenção | `escritas = []` (nenhum método não seguro além do `POST /auth/login`); ids antes **=** depois `[12, 11, 10, 9, 8, 1]`; `total = 6` nas duas leituras |

Capturas: `01-lista-rascunhos-configuracao.png` (grade com `#12…#8` e os botões
`Abrir`), `02-detalhe-titulo-configuracao.png` (`Configuração #1`) e
`03-detalhe-outra-configuracao.png` (`Configuração #12`).

## 8. Controles negativos — o roteiro não é tautológico

Cada controle foi aplicado por **edição temporária** do arquivo de produto, rodado
e revertido; o arquivo revertido foi conferido por `diff` vazio e por SHA-256.

| NC | Mutação temporária | Assinatura da falha | Restauração |
|---|---|---|---|
| **NC-1** | formatador do identificador alterado para um formato diferente de `#<id>` | **6/11** — falham `V3` (coluna ≠ `expectedLabels`), `V4` (`aria-label` fora do padrão), `V5` (a linha procurada pelo rótulo esperado não existe mais), `V8` e, por consequência do `V5`, `V6`; `QA_EXIT=1` | `shasum -a 256` idêntico a `uxaceite01-sha256-antes.txt`; `diff` vazio |
| **NC-2** | frase da descrição da seção alterada | **10/11** — falha **só** `V1`; `QA_EXIT=1` | idem |
| **NC-3** | ação voltou a ser ícone (sem texto/rótulo) | **10/11** — falha **só** `V4` (`text ≠ "Abrir"`, `hasIcon = true`); `QA_EXIT=1` | idem |

Os três controles são **independentes**: cada um derruba apenas as verificações
que dependem do que foi mutado, e nenhum deles derruba `V2`, `V7` ou `R1`. Após a
restauração e o reinício do container do frontend, a rodada voltou a **11/11**
com `EXIT=0` (§7).

**Versão do roteiro nas NC:** as três rodadas de controle foram feitas com a
versão do roteiro **anterior** aos ajustes de robustez descritos em §10/`O-3`
(conferência do preenchimento de login e retentativa de leitura). As verificações
e asserções são exatamente as mesmas — `V1`, `V3`, `V4`, `V5`, `V6`, `V8` e `R1`
não mudaram —, mas os logs de NC não trazem `steps.apiRetries`/`steps.scan`.
Repetir as NC com a versão final é a pendência `UXA-P07`; as SHA-256
`uxaceite01-sha256-antes.txt`/`-depois.txt` continuam **idênticas** aos arquivos
hoje em `frontend/`.

## 9. Evidências

Pasta `docs/reports/evidence/GRAF-COM-B1-UX-ACEITE-01/`:

| Arquivo | Conteúdo |
|---|---|
| `gpros-uxaceite01-qa.mjs` | roteiro CDP (653 linhas), com a expectativa derivada da API |
| `uxaceite01-qa.json` | resultado completo da rodada válida: 11 verificações, tabela lida, detalhe, requisições, `apiErrors`, `consoleErrors` |
| `uxaceite01-qa-run.txt` | saída do terminal da rodada válida (`QA_EXIT=0`) |
| `uxaceite01-nc1-identificador.txt` | NC-1 — `6/11`, `QA_EXIT=1` |
| `uxaceite01-nc2-descricao.txt` | NC-2 — `10/11`, `QA_EXIT=1` |
| `uxaceite01-nc3-acao-textual.txt` | NC-3 — `10/11`, `QA_EXIT=1` |
| `uxaceite01-tsc.txt` | `npx tsc --noEmit` → `TSC_EXIT=0` |
| `uxaceite01-tests-itemConfiguration.txt` | `node --test` → `# tests 47 / # pass 47 / # fail 0`, `TESTS_EXIT=0` |
| `uxaceite01-sha256-antes.txt` / `-depois.txt` | SHA-256 dos dois arquivos de produto antes/depois das mutações — **idênticos** |
| `01-lista-rascunhos-configuracao.png` · `02-detalhe-titulo-configuracao.png` · `03-detalhe-outra-configuracao.png` | capturas da rodada válida |

**Formato das evidências:** as saídas foram gravadas como **`.txt`** (e não
`.log`) de propósito — `*.log` cai em `.gitignore:62` e não seria versionado.
Nesta pasta, os **13** arquivos entram no `git status` como `??` e podem ser
commitados junto com o relatório.

## 10. Observações de ambiente e do instrumento

| ID | Observação | Efeito |
|---|---|---|
| `O-1` | `pathnameAposLogin` termina em **`/login`** simplesmente porque o laço do login retorna no instante em que o **token** é gravado — antes do `router.push` da rota de pouso (`/meu-trabalho`), que no `next dev` **compila sob demanda** (`✓ Compiled /meu-trabalho in 10.5s` no log do container, sem erro 500). | O critério de `V0.login-real` foi ajustado de “saiu de `/login`” (que, logo após o restart, estourou 60 s de espera e derrubou a verificação) para **token + `permissions` 200**, que prova a sessão de fato. Não é defeito de produto: `GET /auth/me`, `permissions`, `options` e a lista de rascunhos respondem **200** na mesma sessão. |
| `O-2` | O log de rede do alvo CDP entrega **cada requisição duas vezes** (pares idênticos em `requisicoes`). | Sem efeito nas asserções: `R1` filtra por método e o conjunto de escritas é vazio; as contagens usadas (`drafts`, `total`) vêm da **API**, não do log. |
| `O-3` | **Defeito do próprio instrumento, corrigido nesta fase.** Numa rodada intermediária (18/11, 13:41) o `POST /auth/login` respondeu **422**: o HTML de `/login` veio do SSR e os campos foram preenchidos **antes da hidratação**, o React devolveu os inputs ao estado vazio e o servidor recebeu credenciais em branco (a validação `required` do `LoginRequest`). Sem token, todas as leituras seguintes saíram **401** e a varredura — que escolhe o item com mais rascunhos — degradou a amostra **em silêncio** para o item 5 (`drafts = [7, 6]`), ainda marcando 11/11. | Corrigido em três pontos, todos no roteiro: (a) o preenchimento é **conferido por leitura do DOM** e repetido até o valor permanecer, com reenvio único se não houver token em 45 s; (b) `api()` repete `401`/`5xx` até 3× e registra as repetições; (c) a varredura grava `status` por item e `V0.expectativa-da-api` **exige** `errosDeVarredura = []` — qualquer leitura anômala invalida a rodada em vez de trocar a amostra. A rodada válida (§7) mostra `tentativasDePreenchimento = 1` e `retentativas = []`. A rodada degradada foi **descartada** e não é citada como evidência |
| `O-4` | O texto da SPEC **não está versionado** em `docs/` (`grep -rn 'ACEITE-01' --include='*.md'` → **0** ocorrência em `.md`). | O rastreio desta entrega se apoia nos artefatos (tela, teste, roteiro e este relatório). Arquivar o texto é a pendência `UXA-P01`. |

## 11. Pendências

| ID | Pendência | Bloqueia o aceite? |
|---|---|---|
| `UXA-P01` | Arquivar em `docs/reports/` o texto da SPEC `GRAF-COM-B1-UX-ACEITE-01` (hoje só existe no encargo), para conferência item a item | não |
| `UXA-P02` | “Copiada de #ID” (critério 6) exige **backend**: coluna de origem da cópia + `QuoteItemConfigurationPresenter` + contrato. Não foi implementado por estar fora do escopo autorizado | não (omitido de propósito, `V7`) |
| `UXA-P03` | Não há teste de **componente** React no projeto: a coluna e o botão são provados por CDP + núcleo puro, não por teste unitário de render | não |
| `UXA-P04` | O item 3 tem **6** rascunhos e não existe ação de arquivamento/exclusão (`D-3` do `ARQ-02`); a lista cresce sem limite e a coluna nova apenas a torna legível | não |
| `UXA-P05` | Árvore de trabalho com entradas herdadas (`frontend/` = 24, `docs/` = 217, `backend/` = 54). O commit desta fase deve ser separado e conter só os **2** arquivos de produto, o teste, o roteiro, as 13 evidências e este relatório | não |
| `UXA-P06` | O identificador aparece na lista e no detalhe, mas **não** na listagem de configurações do catálogo/ADM (telas que não fazem parte deste critério) | não |
| `UXA-P07` | Os 3 logs de NC foram gerados com a versão do roteiro anterior aos ajustes de robustez de §10/`O-3` (asserções idênticas); repeti-las com a versão final fica como melhoria do instrumento | não |

## 12. Veredito

**CONCLUÍDO.** A lista **“Rascunhos deste item”** passou a identificar cada
configuração pelo **`id` real** (`#12`, `#11`, `#10`, `#9`, `#8`, `#1` — os seis
rascunhos do item 3), com a ação **Abrir** textual e rotulada por linha; duas
linhas distintas abrem duas rotas distintas e o detalhe continua exibindo
`Configuração #<id>`. A verificação é **externa** (ids esperados derivados da API
real), a rodada válida fechou **11/11** com `EXIT=0`, `apiErrors = []`,
`consoleErrors = []` e **zero escritas**, e os três controles negativos provam que
as asserções mordem. Tipos (`TSC_EXIT=0`) e núcleo puro (**47/47**) verdes.
“Copiada de #ID” ficou **fora** por limite de contrato, registrado como
`UXA-P02`. Sem backend, sem migration, sem dependência, sem CSS novo, sem commit.
