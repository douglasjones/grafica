# GRAF-COM-B2-DEV-04 — relatório de entrega

**SPEC:** GRAF-COM-B2-DEV-04 — `CB1-E16` (**nova versão da política de precificação**, o
único caminho de alteração das regras) e a ação que leva até ela no detalhe (`CB1-E14`), no
ambiente de **DEV**.
**Produto:** GPROS Gráfica · **Ambiente:** DEV (`http://localhost:8090`)
**Usuário da homologação:** `admin@gpros-grafica.test`
**Data:** 19 de novembro de 2026
**Escopo:** frontend apenas — nenhum arquivo de `backend/`, migration, seeder, rota, controller,
model, request ou dependência. **Zero** escritas de negócio: as três respostas de `POST
/commercial/pricing-policies/{id}/versions` desta rodada foram cumpridas **no navegador**
(`Fetch.fulfillRequest`), e o ambiente DEV terminou a homologação com **`0` políticas, `0`
versões e `0` markups por item** (medido por leitura).

---

## §1. Veredito

**CONCLUÍDO E APROVADO no driver CDP** — **`36/36` verificações** aprovadas, exit `0`,
**`35` injeções** de resposta (`32` `GET` + `3` `POST`), **`12` capturas**, **`0` escritas reais
de negócio**, `0` exceções de página, `0` avisos de console e `4` erros de console **esperados**
(os `422`, `403`, `500` e `404` que o próprio roteiro injetou para provar tratamento de falha).

| Validação | Resultado |
|---|---|
| Driver CDP (`gpros-b2dev04-qa.mjs`, 1.646 linhas) | **36/36** · exit `0` · `b2dev04-qa.json` / `b2dev04-qa-run.log` |
| `npx tsc --noEmit` | exit **`0`** (sem saída — `b2dev04-tsc.log` só com a linha de controle) |
| `npm run build` (`next build`) | exit **`0`** · **54 rotas** · `ƒ /configuracoes-comerciais/precificacao/[id]/nova-versao` (**9,18 kB** · 137 kB) |
| `npm run test:pricing-policy-version` | **29/29** (exit `0`) |
| `npm run test:pricing-policy` (regressão `CB1-E13`) | **20/20** (exit `0`) |
| `npm run test:pricing-policy-detail` (regressão `CB1-E14`) | **23/23** (exit `0`) |
| `npm run test:pricing-policy-create` (regressão `CB1-E15`) | **40/40** (exit `0`) |
| `node --test tests/*.test.mjs` (10 arquivos) | **328/328** · `fail 0` · exit `0` |
| `find backend -newermt '2026-11-19 00:00' -type f` | **0** arquivos (nenhum toque em `backend/`) |
| DEV ao final da rodada (leitura) | `pricing_policies=0` · `pricing_policy_versions=0` · `pricing_policy_item_markups=0` |

**Ressalva de ambiente, não de código:** o DEV **não tem política cadastrada**. A política
`id = 7` usada pelo roteiro é **fictícia** — nasce do envelope injetado, não do banco. Por isso
o `201`, o `422` de numeração, o `403` do `POST`, o `500` e o `404` da leitura da origem foram
provados com **resposta injetada**, e a não-escrita é medida em dois eixos independentes: o
contador de escrita real do próprio roteiro (`Z1` → `realWrites = []`) e a leitura do banco ao
final (`0`/`0`/`0`).

**Ajuste de portão declarado (§8.6):** o detalhe (`CB1-E14`) passou a oferecer a ação
`[Nova versão]` **somente** com `permissions.update = true`; sem `update`, a ação não existe e
a nota do painel troca para `PRICING_POLICY_VERSION_READONLY_NOTE`. É `+57` linhas no arquivo
da fase anterior (`[id]/page.tsx`, 830 → 887), das quais ~20 de código (estado `versionAccess`,
efeito de leitura de `permissions()`, o `Link` condicional e a nota), mais dois ajustes de
consequência: o texto de abertura da criação de versão saiu de `lib/pricingPolicyDetail.ts`
(que ficou com o ponteiro para o módulo do `E16`) e o teste do detalhe foi atualizado,
seguindo **23/23** — registrado em `P04`.

---

## §2. O que foi entregue

### §2.1 Arquivos do produto

| Arquivo | Linhas | Papel |
|---|---:|---|
| `frontend/app/(main)/configuracoes-comerciais/precificacao/[id]/nova-versao/page.tsx` | 1.360 (**novo**) | Tela `CB1-E16`: portão de `update`, leitura da origem (`CB1-E14`), **ponto de partida** (`Copiar da vN` × `Em branco`), markup padrão, linhas de markup por item, validação local com foco no primeiro inválido, diálogo de confirmação, envio único, falhas (`422` de numeração, `403`, `500`, `404`, rede, `201` sem identificação) e saída sem gravar |
| `frontend/lib/pricingPolicyVersion.ts` | 815 (**novo**) | Módulo puro (sem React, sem serviço de API): rotas, vocabulário fechado, `readPricingPolicyVersionSource` / `describePricingPolicyVersionSource` / `describePricingPolicyVersionHeader`, `pricingPolicyVersionCopyForm` / `BlankForm` / `InitialForm`, `buildPricingPolicyVersionPayload` (whitelist de **2** chaves), `pricingPolicyVersionHasContent` / `MatchesSource` / `HasNoMarkup`, `readPricingPolicyVersionCreated`, `describePricingPolicyVersionFailure`, `versionFieldErrorsFromFailure` |
| `frontend/tests/pricingPolicyVersion.test.mjs` | 856 (**novo**) | **29** testes `node:test` (sem DOM) — ver §2.3 |
| `frontend/services/pricingPolicyService.ts` | 161 (`createVersion`, linhas 145–155) | **Única** escrita nova: `POST /commercial/pricing-policies/{id}/versions`; o `201` é lido pelo **mesmo** leitor do `create` (`policy` + `version`); `201` sem ids devolve `null` e a tela trata como falha, nunca como sucesso otimista |
| `frontend/app/(main)/configuracoes-comerciais/precificacao/[id]/page.tsx` | 887 (`+57`, ~20 de código) | Portão de escrita (`versionAccess`: `unknown`/`allowed`/`denied`), ação `#pricing-detail-new-version` só com `update`, nota `#pricing-detail-version-access-note` (painel × somente leitura) |
| `frontend/lib/pricingPolicyDetail.ts` | 1 bloco de comentário + remoção da nota "não disponível" | O texto de abertura da criação de versão deixou de ser constante do **detalhe** e passou para o módulo do `E16`; o arquivo agora aponta explicitamente para `PRICING_POLICY_VERSION_READONLY_NOTE` |
| `frontend/tests/pricingPolicyDetail.test.mjs` | ajuste correspondente | Deixa de referenciar a nota removida; a suíte permanece **23/23** |
| `frontend/package.json` | 1 linha | Script `test:pricing-policy-version` (linha 18) |

**Nenhuma classe CSS nova.** A tela reusa o `ui-kit.css` existente (`pricing-detail-*`,
`pricing-version-*`, formulários e `[12] Alerts`): o arquivo de estilo **não** foi alterado
nesta fase — seu *mtime* (`15:46`) é anterior ao início desta entrega (`17:51`).

### §2.2 Contrato dos módulos puros (o que a tela **não** decide)

- **Duas chaves, nada mais.** `buildPricingPolicyVersionPayload` devolve exatamente
  `default_markup_percent` e `item_markups`. `name` é da **política** (renomear não cria
  versão), e `pricing_policy_id`, `version`, `policy_hash`, `company_id`, `created_by` são do
  servidor — a whitelist do `Request` recusa cada um, então enviá-los seria erro de cliente.
- **Copiar é preencher o formulário.** Não existe `GET` de modelo na rota: a cópia lê a
  **versão exibida** do detalhe e nenhuma chamada de escrita é disparada ao trocar o ponto de
  partida. Trocar recarrega (não mescla) os campos; voltar para "copiar" devolve o estado
  intacto (`S1-02` → `S1-03` → `S1-04`).
- **`0` não é ausência.** Vazio vai como `null` (versão sem markup padrão); `0` vai como `0`
  (vender pelo custo, `P-UX-5`).
- **Nada de arredondar.** A 5ª casa decimal é recusada no campo; o texto digitado viaja como
  está e a escala é do servidor.
- **A tela não escolhe número.** `version` nunca é enviada; o servidor numera e, na corrida de
  numeração, responde `422` com `errors.version` — que tem frase própria.
- **Publicar sem alterar é permitido.** O contrato não deduplica `policy_hash`, então a tela
  **avisa** (`Esta versão tem as mesmas regras da vN.`) e **não bloqueia** — bloquear seria
  inventar regra.

### §2.3 Testes do módulo puro (`29/29`)

| Grupo | Testes |
|---|---|
| Rotas e vocabulário | subrota do detalhe + destino da publicação já na versão criada; copy sem promessa de vigência/ativação/exclusão/preço; notas do detalhe e do formulário |
| Leitura da origem | origem `null` sem detalhe ou sem versão publicada; cópia lê o detalhe inteiro e marca item que saiu do catálogo; resumo conta itens/padrão/data; cabeçalho nomeia a política e a versão de origem (nunca a futura); markup publicado vira texto preservando a escala |
| Ponto de partida | linha nova nasce vazia; `branco` sem herança e `cópia` com os valores da origem |
| Payload | exatamente duas chaves e nenhum campo do servidor; vazio é ausência e `0` é decisão; texto digitado viaja como está |
| Linhas | linha vazia descartada e `rowIndexes` reconduz a âncora; erros na linha certa (não em faixa genérica); item fora do catálogo bloqueia a publicação; markup fora da faixa recusado sem arredondar |
| Estado | `hasContent` (cópia intocada sai sem confirmação, edição pede); conta texto inválido e ignora linha vazia; ordem das linhas não muda a assinatura; `matchesSource` compara regra, não o texto; falso sem origem/inválido/linha pendente; `hasNoMarkup` e `count` descrevem o envio |
| Resposta e falha | `201` com os dois ids (envelope sem ids **não** navega); falha sem resposta diz que nada foi publicado; `422` com `errors.version` é corrida de numeração; `422` sem `errors.version` **não** é; `422` de campo reancora no índice da linha; `403` usa o texto do servidor e o fallback pertence a esta tela |

### §2.4 Evidências (`docs/reports/evidence/GRAF-COM-B2-DEV-04/`)

`gpros-b2dev04-qa.mjs` (driver, 1.646 linhas) · `b2dev04-qa.json` (36 verificações, 35 injeções,
`realWrites`) · `b2dev04-qa-run.log` · `b2dev04-tsc.log` · `b2dev04-build.log` ·
`b2dev04-tests-version.log` (29 + 20 + 23 + 40 com os quatro exits) · `b2dev04-node-full.log`
(328/328) · **revalidação de fechamento:** `b2dev04-close-tsc.log`, `b2dev04-close-tests.log`
(29 + 23 = 52) e `b2dev04-close-full.log` (328) · **12 capturas**:

| # | Captura | Prova visual |
|---:|---|---|
| 01 | `01-detalhe-acao-nova-versao.png` | detalhe com `update`: ação "Nova versão" + nota de imutabilidade |
| 02 | `02-detalhe-sem-permissao.png` | detalhe sem `update`: sem ação, nota de somente leitura |
| 03 | `03-nova-versao-copia.png` | tela nascendo com a **cópia** da v3 (25,5000 / 45,0000 / 12,7500) |
| 04 | `04-ponto-de-partida-em-branco.png` | "Em branco": campos recarregados, nada herdado |
| 05 | `05-nova-versao-copia-restaurada.png` | voltar a copiar devolve o estado intacto |
| 06 | `06-validacao-local.png` | erro ancorado no campo + foco no primeiro inválido, sem `POST` |
| 07 | `07-confirmacao-publicar.png` | diálogo "Publicar nova versão?" (Cancelar / Publicar) |
| 08 | `08-detalhe-apos-publicar.png` | detalhe em `?version=4` com a confirmação levada por *flash* |
| 09 | `09-erro-de-numeracao.png` | `422` de numeração: frase própria, formulário preservado |
| 10 | `10-acesso-restrito.png` | `403` no `POST`: card de acesso restrito no lugar do formulário |
| 11 | `11-falha-de-leitura-da-origem.png` | `500` da origem: card de erro, sem inventar "não encontrada" |
| 12 | `12-politica-nao-encontrada.png` | `404`: mesmo card de `404`/`403`/empresa alheia |

---

## §3. Contrato aplicado, item por item

| Regra do contrato | O que a entrega faz | Onde está medido |
|---|---|---|
| **§5.7 — a versão publicada não muda** (histórico *append-only*) | Não existe `PUT`/`PATCH`/`DELETE` de versão na tela nem no serviço: o único caminho é o `POST` de criação da próxima | `S1-05`, `S2-04`, `N1-06` (zero escritas em toda a exploração) |
| **§6.5 — rota da próxima versão** | `POST /commercial/pricing-policies/{id}/versions`; `id` é o da **política**, nunca o da versão | `S3-03` (`envios = 1`, chaves exatas), `Z1` |
| **§11.2 — somente duas chaves no corpo** | `default_markup_percent` + `item_markups`; nenhum campo do servidor | `S3-03` (payload lido da requisição real do navegador, não do módulo) |
| **§8.5 — vocabulário da tela** | Título, subtítulo, `Ponto de partida`, `A próxima versão`, `Markups por item (n)`, `Publicar nova versão`, nota de permanência, nota de imutabilidade | `D1-02`, `N1-01`…`N1-05` |
| **§8.6 — portão de escrita** | Sem `update`, o detalhe **não** oferece "Nova versão" e a nota passa a "consulta, mas não publica"; a tela também se recusa a abrir o formulário | `D2-01`, `S5-01` |
| **§8.6.1 — a alteração é a próxima versão** | A frase é dita **antes** de qualquer clique, no próprio bloco do ponto de partida | `N1-02` |
| **§11.4 — âncora de `item_markups`** | Erro de linha aparece **na linha**, com o foco no primeiro inválido; o bloco só recebe erro quando não há linha a ancorar | `S2-03` (`linha0` com erro, `linha1` limpa, foco em `pricing_version_item_version-row-9_markup`) |
| **Numeração é do servidor** | A tela não envia `version`; `422` com `errors.version` recebe frase própria ("Nada foi gravado: publique novamente"), e o formulário continua preenchido | `S4-01`…`S4-03` |
| **`201` precisa identificar o criado** | Envelope sem `policy.id`/`version.version` não navega; a tela mostra aviso de não confirmado | coberto por teste de módulo (`201` sem ids) e por `S3-04` no caminho feliz |
| **`404`/`403`/empresa alheia têm a mesma resposta** | O mesmo card, sem revelar qual dos três casos ocorreu | `S7-01` |
| **Falha de leitura da origem ≠ política inexistente** | `500` da origem tem título/mensagem próprios e **não** afirma que a política não existe | `S6-01` |

---

## §4. Roteiro CDP: cenários e como a expectativa foi obtida

**Princípio:** o driver **não importa** nada de `frontend/lib/` nem de
`frontend/services/`. Todos os textos esperados estão copiados à mão no topo do roteiro
(`BREADCRUMB`, `TITLE`, `PANEL_NOTE`, `READONLY_NOTE`, `START_COPY_LABEL`, `NUMBERING_RACE`,
`MARKUP_SCALE`, …). Se a tela e o contrato divergirem, o roteiro falha — a prova não é
tautológica.

**Dados:** política `7` **fictícia**. As respostas de `GET /commercial/pricing-policies/7`,
`GET …/permissions` e `GET /catalog/items` são servidas por `Fetch.fulfillRequest`; as de
escrita (`POST …/versions`) idem. Nada é lido nem gravado no banco de DEV.

| Cenário | O que prova |
|---|---|
| `S0` | login real (`admin@gpros-grafica.test`, **1** submissão) e sonda `200` antes de qualquer asserção |
| `D1` | detalhe com `permissions.update = true`: a ação existe, o texto é `Nova versão` e o `href` é `/configuracoes-comerciais/precificacao/7/nova-versao`; a nota do painel é a de escrita; **e** o cenário não escreve (`D1-03`) |
| `D2` | detalhe com `update = false`: ação **ausente** e nota de somente leitura |
| `N1` | a tela nasce com a **cópia** da v3: cabeçalho `Padrão 2026 · versão atual v3`, resumo da origem (`2 itens com markup · markup padrão 25,5000 % · publicada em 12/11/2026 — Copiar só preenche o formulário. A v3 não é alterada.`), campos `25,5000` / `45,0000` / `12,7500`, aviso de regras idênticas, rótulos de envio e de permanência; `N1-06` fecha com zero escritas |
| `S1` | trocar o ponto de partida **recarrega**: em branco (0 linhas, nota de "nenhum markup por item", aviso de versão sem regra) descarta o `77,0000` digitado; voltar a copiar devolve `25,5000` + 2 linhas |
| `S2` | validação local antes do `POST`: 5ª casa decimal e valor negativo recusados no próprio campo, com foco em `pricing_version_default_markup`; na linha, o erro aparece **só** na linha 0 (`1,23456`), a linha 1 fica limpa, o foco vai para ela e o diálogo de confirmação **não** abre; zero escritas |
| `S3` | confirmação → `201` injetado: diálogo com título/texto/botões exatos; cancelar não envia (`S3-02`); publicar gera **1** envio com as duas chaves e os valores na escala do contrato; navega para `/configuracoes-comerciais/precificacao/7?version=4` com a confirmação levada por *flash*; o detalhe abre na v4 (`30,0000 %`, 2 itens com markup) |
| `S4` | `422` de numeração: frase própria + código `pricing.policy_version_invalid`, formulário intacto na mesma rota, **1** envio |
| `S5` | `403` no próprio `POST`: card "Acesso restrito" substitui o formulário, com o texto do servidor e o caminho de volta |
| `S6` | `500` da leitura da origem: título/mensagem próprios, formulário não renderiza |
| `S7` | `404`: "Política não encontrada." com a mensagem de isolamento |
| `Z1` | **nenhuma escrita real**: as escritas contadas são comparadas com a **cota injetada** por `MÉTODO url`; excedente = escrita real |
| `Z2` | higiene de console: nenhum erro inesperado, nenhuma exceção de página, nenhum aviso |
| `Z3` | assinatura dos envios: exatamente `S3:201`, `S4:422`, `S5:403` |

---

## §5. Resultado por verificação (`36/36`)

| # | ID | Verificação | Resultado |
|---:|---|---|---|
| 1 | `S0-01` | login real + sonda `/auth/me` | `200`, **1** submissão |
| 2 | `D1-01` | ação "Nova versão" existe e aponta para a subrota da política 7 | `href` idêntico ao esperado |
| 3 | `D1-02` | nota do painel = nota de escrita (`…alterar as regras é criar a próxima versão.`) | igual |
| 4 | `D1-03` | detalhe não escreve ao abrir; leituras de `permissions`/`detail` ocorrem | `escritas = []`; 2+2 leituras (StrictMode) |
| 5 | `D2-01` | sem `update`: ação ausente + nota de somente leitura | ausente / nota igual |
| 6 | `N1-01` | título, subtítulo e cabeçalho `Padrão 2026 · versão atual v3` | iguais |
| 7 | `N1-02` | `Ponto de partida` + `A próxima versão` + "o número é atribuído ao publicar" | iguais |
| 8 | `N1-03` | cópia selecionada, rótulo `Copiar da v3`, descrição e resumo da origem | iguais |
| 9 | `N1-04` | campos `25,5000` / `45,0000` / `12,7500` + `Markups por item (2) opcional` + aviso de regras idênticas | iguais |
| 10 | `N1-05` | rótulo de envio, nota de permanência, nota de markup × margem, nota de cobertura | iguais |
| 11 | `N1-06` | nenhuma escrita ao explorar a tela | `escritas = []`, `detail` `200` |
| 12 | `S1-01` | "Em branco": 0 linhas, nota de vazio, aviso de versão sem regra | estado esperado |
| 13 | `S1-02` | copiar de novo substitui o `77,0000` digitado pelos valores da origem | substituiu |
| 14 | `S1-03` | voltar a "em branco" **recarrega** (sem mesclar) | vazio, sem revisão, sem falha |
| 15 | `S1-04` | copiar devolve `25,5000` + 2 linhas | idêntico |
| 16 | `S1-05` | trocar o ponto de partida não escreve | `escritas = []` |
| 17 | `S2-01` | `25,50001` recusado: erro no campo, aviso de revisão, foco no campo, sem diálogo | erro `Use no máximo 4 casas decimais.` |
| 18 | `S2-02` | valor negativo recusado com foco | `O markup não pode ser negativo.` |
| 19 | `S2-03` | erro por linha: só a linha 0 acusa, a linha 1 fica limpa, foco na linha 0 | exatamente |
| 20 | `S2-04` | validação local não envia nada | `escritas = []` |
| 21 | `S3-01` | diálogo de confirmação: título, texto e os dois botões | iguais |
| 22 | `S3-02` | cancelar fecha o diálogo e preserva o formulário, sem envio | diálogo fechado |
| 23 | `S3-03` | **1** `POST` com exatamente 2 chaves e valores `25.5000` / `45.0000` / `12.7500` | payload esperado |
| 24 | `S3-04` | navega para `?version=4` e a confirmação é consumida pela tela de destino | destino + texto iguais |
| 25 | `S3-05` | detalhe abre na v4 criada (`v4 · 19/11/2026`, `30,0000 %`, 2 itens) | iguais |
| 26 | `S3-06` | a única escrita do cenário é a injetada | `POST …(201)`, 1 injetada |
| 27 | `S4-01` | `422` de numeração: frase própria + código, sem aviso de "não confirmado" | iguais |
| 28 | `S4-02` | formulário permanece na mesma rota com os valores digitados | intacto |
| 29 | `S4-03` | **1** envio, resposta `422` | `[422]` |
| 30 | `S5-01` | `403` no `POST`: card "Acesso restrito", formulário fora de tela | iguais |
| 31 | `S5-02` | **1** envio, resposta `403` | `[403]` |
| 32 | `S6-01` | `500` da origem: título/mensagem próprios, formulário fora de tela | iguais |
| 33 | `S7-01` | `404`: "Política não encontrada." + mensagem de isolamento | iguais |
| 34 | `Z1` | escritas reais de negócio | **`[]`** (cota injetada absorve `S3`/`S4`/`S5`) |
| 35 | `Z2` | higiene de console | 4 erros **esperados**, `inesperados = []`, `pageErrors = []` |
| 36 | `Z3` | assinatura dos envios | `S3:201, S4:422, S5:403` |

---

## §6. Provas de não-escrita, injeções e ambiente

### §6.1 Como `Z1` mede escrita real (e por que mudou)

A marcação por `requestId` das respostas cumpridas **não** é confiável no CDP: o Chrome
reaproveita identificadores e o mesmo `requestId` aparece em requisições distintas do mesmo
`fetch`. A prova passou a ser **por cota**: para cada par `MÉTODO url` o roteiro registra
quantas escritas ele **se comprometeu a injetar** e compara com o total de respostas não
seguras observadas. **Excedente = escrita real.** Resultado: `escritasReais = []` com
`enviosInjetados = [S3:POST, S4:POST, S5:POST]` — três `POST`s, três respostas injetadas,
zero excedente.

Confirmação independente, fora do navegador: leitura do DEV ao final da rodada —
`pricing_policies = 0`, `pricing_policy_versions = 0`, `pricing_policy_item_markups = 0`.

### §6.2 Injeções (`35` no total)

| Método | Quantidade |
|---|---:|
| `GET` | 32 |
| `POST` | 3 |

| Status injetado | Quantidade | Para quê |
|---|---:|---|
| `200` | 30 | `permissions` (com e sem `update`), `detail` (v3, v2 e `?version=4`), `catalog/items` |
| `201` | 1 | publicação bem-sucedida (`S3`) |
| `422` | 1 | corrida de numeração (`S4`) |
| `403` | 1 | permissão revogada no meio da sessão (`S5`) |
| `500` | 1 | falha de leitura da origem (`S6`) |
| `404` | 1 | política inexistente (`S7`) |

**Nenhum** outro método não seguro foi observado: `GET` e `POST` são os únicos métodos nas
`responses` (as escritas somam exatamente as três do roteiro).

### §6.3 Console

`consoleErrors = 4`, todos `Failed to load resource` correspondentes aos `422`, `403`, `500` e
`404` **injetados** nos cenários `S4`–`S7` — são a assinatura esperada da falha simulada, não
defeito da tela. `consoleWarnings = 0` e `pageErrors = 0`.

---

## §7. Validações executadas (transcrição)

| Comando | Saída |
|---|---|
| `node docs/reports/evidence/GRAF-COM-B2-DEV-04/gpros-b2dev04-qa.mjs` | `TOTAL 36/36 verificações aprovadas` · `ENVIOS S3:201, S4:422, S5:403` · `CAPTURAS 12` · exit `0` |
| `npx tsc --noEmit` (em `frontend/`) | `TSC_EXIT=0`, nenhum diagnóstico |
| `npm run build` (em `frontend/`) | `BUILD_EXIT=0` · `Route (app)` com **54** linhas de rota · `ƒ /configuracoes-comerciais/precificacao/[id]/nova-versao` **9,18 kB** / 137 kB |
| `npm run test:pricing-policy-version` | `# tests 29 / # pass 29 / # fail 0` · exit `0` |
| `npm run test:pricing-policy` | `20/20` · exit `0` |
| `npm run test:pricing-policy-detail` | `23/23` · exit `0` |
| `npm run test:pricing-policy-create` | `40/40` · exit `0` |
| `node --test tests/*.test.mjs` | `# tests 328 / # pass 328 / # fail 0` · `FULL_EXIT=0` |
| **Revalidação de fechamento** (`node --test tests/pricingPolicyVersion.test.mjs tests/pricingPolicyDetail.test.mjs`) | `# tests 52 / # pass 52 / # fail 0` · `TESTS_EXIT=0` (`b2dev04-close-tests.log`) |
| **Revalidação de fechamento** (`npx tsc --noEmit`) | `TSC_EXIT=0` (`b2dev04-close-tsc.log`) |
| **Revalidação de fechamento** (`node --test tests/*.test.mjs`) | `# tests 328 / # pass 328 / # fail 0` · `FULL_EXIT=0` (`b2dev04-close-full.log`) |
| `find backend -newermt '2026-11-19 00:00' -type f \| wc -l` | `0` |
| `git status --porcelain \| wc -l` | **326** entradas (`40 M` + `286 ??`), todas herdadas **exceto** as desta fase — nada desta entrega aparece como `M` isolado, porque `frontend/app/(main)/configuracoes-comerciais/` inteiro ainda é `??` |
| DEV (leitura, `artisan tinker`) | `policies=0 versions=0 markups=0` |

**Sobre a árvore de trabalho:** os arquivos desta fase vivem em diretórios ainda **não
rastreados** (`?? frontend/app/(main)/configuracoes-comerciais/`), o que impede separar esta
entrega por `git diff`. A delimitação usada foi por *mtime*: o bloco desta fase está em
`17:51`–`18:12` (`pricingPolicyService.ts` 17:51, `lib/pricingPolicyVersion.ts` 17:57,
`nova-versao/page.tsx` 18:01, `[id]/page.tsx` 18:03, `tests/pricingPolicyVersion.test.mjs`
18:10, `package.json` 18:12); o `ui-kit.css` é de `15:46` e **não** foi tocado. Fica `P06`.

---

## §8. Defeitos encontrados e corrigidos **no próprio roteiro**

Nenhum defeito de produto foi encontrado nesta rodada. Os quatro achados abaixo eram do
**driver** e foram corrigidos com reexecução completa (`36/36`).

| ID | Defeito | Causa | Correção |
|---|---|---|---|
| `D-QA-01` | `D1-03` falhava ao exigir contagem exata de leituras | `next dev` monta o efeito duas vezes (*StrictMode*): 2× `GET …/permissions` e 2× `GET …/7` legitimos | Asserção passou a ser **"≥1 leitura de `permissions` + ≥1 leitura do `detail` + zero escritas"**, com `strictModeDuplicado: true` registrado na evidência |
| `D-QA-02` | `Z1` acusava escrita real inexistente | marcas por `requestId` não distinguem requisições homônimas | Detecção por **cota** (`MÉTODO url` injetado × observado) — §6.1 |
| `D-QA-03` | `S2-03` não encontrava o campo da linha | o `id` real é `pricing_version_item_<chave>_markup` (**underscores**), não `pricing-version-item-…`; e `fillInput` espera **seletor CSS** | Seletor `[id^="pricing_version_item_"][id$="_markup"]` e preenchimento com `#${id}` |
| `D-QA-04` | leitura enganosa do código de saída do `npm run test` | o *wrapper* do terminal reportou um `$?` de outro comando da mesma linha | Reexecução isolada por script, uma escrita por comando: `EXIT=0` nos quatro scripts |

**Nota de método (herdada das fases anteriores):** `php artisan test` marca casos como `WARN`
por um aviso de ambiente pré-existente; a medição confiável é `./vendor/bin/phpunit` ou
`node --test` direto — foi o caminho usado aqui (o backend, porém, não foi executado nesta
fase, que é de frontend).

---

## §9. Pendências

| ID | Pendência | Impacto |
|---|---|---|
| `P01` | **Nenhuma versão real foi criada.** O DEV tem `0` políticas, então o `201` é injetado: falta uma rodada com `POST` real (criar política com `CB1-E15` → publicar v1 → publicar v2) e leitura do registro gravado. Depende de autorização para escrever no DEV | Alto para a homologação — é a diferença entre "tela correta" e "registro gravado e relido" |
| `P02` | A política `7` é **fictícia** e está fixa no roteiro (`POLICY_ID`); com uma política real o driver precisa do `id` verdadeiro (ou de descobri-lo por `GET /commercial/pricing-policies`) | Baixo — ajuste de constante, não de produto |
| `P03` | Cobertura da **página** é o roteiro CDP; os 29 testes cobrem o módulo puro. O projeto não tem runner de componente (herda `F3-R02` do R13) | Médio — mesma limitação das fases anteriores |
| `P04` | Esta fase alterou **um arquivo da `DEV-02`** (`[id]/page.tsx`, `+57` linhas, ~20 de código) para o portão de escrita: é requisito do `CB1-E16` (§8.6), não ampliação de escopo, mas precisa de registro no aceite da fase anterior. Dois arquivos da `DEV-02` foram ajustados por consequência: `lib/pricingPolicyDetail.ts` (a nota de abertura da criação de versão deixou de morar no detalhe) e `tests/pricingPolicyDetail.test.mjs` (segue `23/23`) | Baixo — sem mudança de contrato, rota ou payload |
| `P05` | Em `next dev` o `StrictMode` duplica leituras (2× `permissions`, 2× `detail`). Não há duplicidade de **escrita**: `S3-03` e `S4-03` medem **1** `POST` por clique | — registro de método |
| `P06` | Árvore de trabalho com **326** entradas não commitadas (40 `M` + 286 `??`; herdadas de fases anteriores + esta entrega); `frontend/app/(main)/configuracoes-comerciais/` inteiro está `??`, e esta fase acrescentou `docs/reports/GRAF-COM-B2-DEV-04-relatorio.md` e `docs/reports/evidence/GRAF-COM-B2-DEV-04/` | Médio — separar o commit desta fase (mensagem sugerida: `feat(commercial): nova versão da política de precificação (GRAF-COM-B2-DEV-04)`) |
| `P07` | O caminho de **item removido do catálogo** é coberto pelo módulo puro (nota + bloqueio) e pelo marcador da cópia, mas não por uma interação de tela no driver (a política fictícia não tem item removido) | Baixo — lacuna de medição, não de código |
| `P08` | Todos os `.log` de evidência (`b2dev04-qa-run.log`, `b2dev04-tsc.log`, `b2dev04-build.log`, `b2dev04-tests-version.log`, `b2dev04-node-full.log` e os três `b2dev04-close-*.log`) são **ignorados** pelo `.gitignore` (linha 62: `*.log`), como nas fases anteriores. O que fica versionado da prova é `b2dev04-qa.json`, o driver e as 12 capturas | Baixo — mesma política das entregas anteriores; se o aceite exigir os logs no repositório, usar `git add -f` |

---

## §10. Declarações

- **Nenhum** arquivo de `backend/` foi alterado nesta entrega:
  `find backend -newermt '2026-11-19 00:00' -type f` → **0** (nem PHP, nem JSON, nem migration),
  e `backend/database/` está incluído nessa varredura. As entradas `??`/`M` de `backend/` no
  `git status` são **herdadas** de fases anteriores.
- **Nenhuma** migration, seeder, rota, controller, model, request, `composer.json` ou
  configuração de infraestrutura foi tocada. `frontend/package.json` recebeu apenas o script
  `test:pricing-policy-version`.
- **Nenhuma** classe CSS nova e **nenhuma** alteração em `styles/ui-kit.css` (*mtime* `15:46`,
  anterior ao início desta fase).
- A tela faz **uma** escrita (`POST /commercial/pricing-policies/{id}/versions`) e **nenhuma**
  outra; nesta rodada nem essa foi real (`realWrites = []`, banco `0/0/0`).
- Dados de DEV **não** foram criados, alterados ou removidos; a leitura do banco foi
  **somente** `count()`.
- **Sem** commit, push, deploy ou auditoria.
- **Arquivos tocados por esta entrega** (todos em `frontend/`, exceto as evidências):
  `app/(main)/configuracoes-comerciais/precificacao/[id]/nova-versao/page.tsx` (novo),
  `app/(main)/configuracoes-comerciais/precificacao/[id]/page.tsx` (portão de `update`),
  `lib/pricingPolicyVersion.ts` (novo), `lib/pricingPolicyDetail.ts` (comentário + remoção da
  nota "não disponível", que passou ao módulo do `E16`), `tests/pricingPolicyVersion.test.mjs`
  (novo), `tests/pricingPolicyDetail.test.mjs` (ajuste da nota removida),
  `services/pricingPolicyService.ts` (`createVersion`) e `package.json` (1 script). As demais
  entradas `M`/`??` de `frontend/` são **herdadas**. Presença de cada uma foi confirmada por
  *mtime* (`17:51`–`18:12` desta fase), com o `ui-kit.css` em `15:46`.
- **Fora de escopo, não iniciado:** edição de política (renomear), exclusão, ativação,
  vigência, `preview`/prévia monetária, precificação de item, motor de custo comercial
  (`CB1-E09`/`CB1-E11`), telas de administração de escopos e qualquer escrita no backend. A
  tela **não** oferece rascunho nem publicação em duas etapas — a ausência é **medida**
  (`N1-02`, `S1-05`, `Z1`), não apenas declarada.
- Ferramentas CodeGraph: **não** utilizadas nesta rodada de fechamento; a verificação final foi
  feita por leitura direta dos arquivos alterados e pelo driver CDP (nenhuma consulta de
  arquitetura nova, apenas o saneamento do que já havia sido entregue).


---

## §11. Liberação e reversão

- **Sem *feature flag*.** O único portão é a permissão: `commercial.pricing_policies,update`
  (lida em `GET /permissions`). Quem não tem, não vê a ação nem abre o formulário — o estado é
  o card de acesso restrito. Não há variável de ambiente, `NEXT_PUBLIC_*` ou configuração nova.
- **Deploy é de frontend.** A rota nova é `ƒ` (dinâmica), como o detalhe; nada de migration,
  seeder, variável de servidor ou permissão nova a provisionar. O `POST` consumido já é do
  contrato do `E16` (backend), e a tela **não** depende de dado de exemplo.
- **Reversão:** remover a subrota `[id]/nova-versao/` e restaurar `[id]/page.tsx` ao estado da
  `DEV-02` (a nota volta a dizer que a criação não está disponível) + `lib/pricingPolicyDetail.ts`
  e seu teste; `createVersion` no serviço pode ficar (código morto inofensivo) ou sair junto.
  **Não há dado a reverter na aplicação**: cada versão só existe se alguém publicou, e versão
  publicada é imutável por contrato (§5.7) — reverter a tela **não** apaga histórico.
- **Risco conhecido ao liberar:** com a permissão `update` concedida a um perfil de gestor e o
  catálogo de itens populado, o primeiro uso real passa a **gravar** versões no banco. A
  homologação numérica desta rodada não exercitou isso (`P01`) — recomenda-se uma publicação
  real em DEV antes de promover.

