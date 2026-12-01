# GRAF-COM-B2-DEV-02 — relatório de entrega

**SPEC:** GRAF-COM-B2-DEV-02 — `CB1-E14` (detalhe da política de precificação com
histórico de versões), no ambiente de **DEV**.
**Produto:** GPROS Gráfica · **Ambiente:** DEV (`http://localhost:8090`)
**Usuário da homologação:** `admin@gpros-grafica.test`
**Data:** 19 de novembro de 2026
**Escopo:** frontend apenas — nenhum arquivo de `backend/`, migration, seeder, rota,
controller ou dependência. Consome **somente** `GET /api/v1/commercial/pricing-policies[/{id}]`.

---

## §1. Veredito

**CONCLUÍDO E APROVADO no driver CDP** — **`42/42` verificações** aprovadas, exit `0`,
`286` requisições observadas, `13` injeções de resposta, **`6` capturas**, `0` métodos não
seguros (fora o `POST /auth/login` da sessão), `0` chamadas de motor de custo, `0` respostas
reais de erro não provocadas e `0` quedas de sessão.

| Validação | Resultado |
|---|---|
| Driver CDP (`gpros-b2dev02-qa.mjs`) | **42/42** · exit `0` · `b2dev02-final.out` |
| `tsc --noEmit` | exit **`0`** (sem saída) |
| `npx next build` | exit **`0`** · **52 rotas** · `ƒ /configuracoes-comerciais/precificacao/[id]` (3,81 kB) |
| `npm run test:pricing-policy-detail` | **23/23** (`node:test`, sem DOM) |
| `npm run test:pricing-policy` | **20/20** (regressão do módulo de `CB1-E13`) |

**Ressalva de ambiente, não de código:** o DEV **não tem política cadastrada**
(`GET /commercial/pricing-policies` → `{"data":[]}`, medido no `V0`). O detalhe com histórico,
a troca de versão e os três estados de falha de versão foram provados com **resposta injetada**
via CDP (`Fetch.fulfillRequest`), sem escrita alguma. O único estado medido com **resposta real
do servidor** é o `404` de política inexistente (`pricing.policy_not_found`), o que também prova
que a tela exibe a cópia do servidor quando ela existe (§9, `P01`).

---

## §2. O que foi entregue

### §2.1 Arquivos do produto

| Arquivo | Linhas | Papel |
|---|---:|---|
| `frontend/app/(main)/configuracoes-comerciais/precificacao/[id]/page.tsx` | 800 | Tela `CB1-E14`: identificação, histórico, conteúdo da versão, `404`/`403`, falhas de versão com histórico preservado, somente leitura |
| `frontend/lib/pricingPolicyDetail.ts` | 701 | Leitura do envelope de `E14`, vocabulário (§8.4), `?version=` → número, ordenação do histórico, formatação de markup/versão/data/hash, leitura de erro e cópia de falha |
| `frontend/tests/pricingPolicyDetail.test.mjs` | 538 | 23 testes do módulo puro (Node `node:test`, sem DOM) |
| `frontend/styles/ui-kit.css` | seção `[21]` (1851–2013) | Bloco `.pricing-detail-*`: layout de duas colunas, fatos da identificação (`dl` sem recuo), lista de versões, hash, cópia, `aria-busy` e *breakpoint* |
| `frontend/package.json` | +1 script | `test:pricing-policy-detail` |

A tela usa os padrões obrigatórios do produto: `DataGrid`
(`frontend/components/ui/DataGrid.tsx`) para a grade de markups por item e
`ContextualBreadcrumbBar` (trilha `Comercial / Precificação / Política`) para a navegação
contextual. Nenhuma tabela ad hoc, nenhuma cor/medida fora dos tokens do `ui-kit.css`.

### §2.2 Comportamento entregue

**Identificação (`#pricing-detail-identification`)**

- quatro fatos derivados do payload, sem cálculo: **Nome**, **Versões registradas**
  (`2 versões`), **Última versão** (`v2 · 18/11/2026`) e **Identificador interno** (`#77`),
  com a nota de que o nome é o identificador humano e o número é interno;
- o cabeçalho deixou de exibir o id interno solto: mostra `Política criada em {data}` e o
  botão **Atualizar** (o contador de versões, que aparecia duplicado ali, passou a existir
  só na identificação).

**Histórico de versões (`#pricing-detail-versions`)**

- lista **decrescente** por número de versão (a API devolve crescente), com o **markup padrão**
  ao lado do número (`—` quando não há, nunca `0 %`) e marcadores **`última`** e **`exibida`**
  derivados do número da versão, não da posição na lista;
- clique na versão grava `?version=N` e faz **uma** chamada; clicar na versão já exibida
  **não** chama a rede;
- o histórico é `append-only` e a nota fixa diz que não existe versão “vigente” nem criação
  de versão nesta entrega (a tela **não** cria, edita ou ativa nada).

**Conteúdo da versão (`#pricing-detail-content`)**

- situação da versão com o **mesmo vocabulário da listagem** (`Completa`/`Incompleta`);
- **Markup padrão** e **Itens com markup próprio**, com nota de cobertura que acompanha o que
  a versão realmente precifica (“Estas linhas substituem o markup padrão…”, “Sem markup padrão:
  somente as linhas abaixo…”, ou nenhuma linha);
- grade `DataGrid` `Item · Código · Markup` em 4 casas com vírgula; item removido do catálogo
  continua na linha com `Item removido do catálogo · 501`; nota de que `0 %` significa vender
  pelo custo;
- **Publicação da versão**: `Publicada em` (data e hora), `policy_hash` abreviado com o valor
  completo no `title`, botão **Copiar policy_hash** (`navigator.clipboard`, com aviso de
  sucesso/recusa) e a nota de imutabilidade.

**Falhas — três situações distintas, cada uma com a cópia certa**

| Situação | Tela | Chamadas |
|---|---|---|
| `404`/`403` da política | página inteira `#pricing-detail-not-found`, **mesma** resposta nos dois casos (não revela existência de dado de outra empresa), `Código: <code>` do servidor + **Voltar para a precificação** | 1 |
| versão `404`/`422`/`5xx` ou falha de rede | aviso `#pricing-detail-version-error` dentro do painel de conteúdo, **histórico preservado** em tela, conteúdo da versão anterior **oculto** (nada antigo é rotulado como atual) e ações **Abrir a última versão** / **Tentar novamente** | 2 (versão + releitura sem `version`) |
| id de rota não numérico | nenhuma chamada; mesmo estado de “política não encontrada” | 0 |

- a **mensagem do servidor** sempre vence a cópia local; o texto do cliente HTTP
  (`Request failed with status code 500`) **nunca** é exibido;
- `?version=abc` é encaminhado **cru** ao backend (`422` de validação, mensagem do servidor
  em tela) em vez de ser adivinhado/convertido no cliente;
- **“Abrir a última versão”** devolve a versão mais recente com **uma** chamada, sem perder a
  política nem o histórico.

**Somente leitura (medido, não prometido)**

- `0` métodos não seguros em 286 requisições (o único `POST` é o `auth/login` do roteiro);
- `0` chamadas de motor de custo — a tela de política não calcula preço;
- `0` botões de escrita (regex com limite de palavra: `nova|novo|criar|salvar|editar|excluir|remover|ativar|publicar`);
- `0` quedas de sessão (`401` fora de `auth/*`) e `0` reautenticações.

---

## §3. Roteiro CDP (`gpros-b2dev02-qa.mjs`, 1.405 linhas)

Chrome *headless* via `Runtime.evaluate`/`Page.captureScreenshot`, **login real**
(`admin@gpros-grafica.test`, `POST /auth/login` + sonda `GET /auth/me`), *viewport*
`1600 × 1000`. A sessão é reconferida a cada troca de contexto (`ensureSession()` com
`GET /auth/me`); nenhum token é forjado. A **expectativa é externa ao código da tela**:
formatação de markup (4 casas com vírgula), de versão (`v{n} · dd/mm/aaaa`), de data/hora,
contagem de versões e a **ordem** do histórico são reimplementadas em Node a partir do corpo
injetado (`expectedMarkup`, `expectedVersion`, `expectedDate`, `expectedVersionsCount`,
`expectedVersions`), sem importar `lib/pricingPolicyDetail.ts`.

| Grupo | Qtd. | O que mede |
|---|---:|---|
| `V0` | 8 | **estado real do DEV**: lista `200` com `data: []`, política inexistente **com resposta real** do servidor (título, descrição e `pricing.policy_not_found` em tela, nenhum texto de transporte), nenhum histórico/grade inventado, `0` botões de escrita, trilha `Comercial / Precificação / Política`, título reserva e id não numérico sem chamada |
| `V1` | 11 | detalhe com duas versões injetadas: `h1`, identificação (nome/versões/última/id), histórico decrescente com marcadores, versão exibida, grade `Item · Código · Markup` (incluindo item removido do catálogo e markup `0,0000 %`), nota do markup zero, nota de cobertura, hash abreviado (64 caracteres no `title`), publicação, inventário de botões e chamadas do passo |
| `V2` | 6 | troca de versão pela lista: `?version=1` na URL, **uma** chamada, versão sem markup padrão (`—` + cobertura própria), grade/hash da v1, marcadores atualizados e clique repetido **sem** chamada |
| `V3` | 6 | versão inexistente (`404 pricing.version_not_found`): aviso com a mensagem do servidor, **histórico preservado**, conteúdo da versão anterior **ausente** (`título=null`, `linhas=0`) e recuperação por **“Abrir a última versão”** com **uma** chamada |
| `V4` | 3 | `?version=abc`: parâmetro enviado **cru**, `422` de validação com a mensagem do servidor, histórico preservado e ação de recuperação disponível |
| `V5` | 2 | `500` **sem** envelope: cópia própria (“Não foi possível carregar a política.”), texto do cliente HTTP (`Request failed…`) ausente, histórico preservado e conteúdo oculto |
| `V6` | 6 | higiene: métodos não seguros, chamadas de motor de custo, respostas de erro não provocadas, erros de console inesperados, quedas de sessão/reautenticações e as cinco etapas com injeção efetivamente exercitadas |

Estados injetados (o DEV não tem política): `77` com `v1`+`v2` (histórico), `77?version=1`
(troca), `77?version=9` → `404`, `77?version=abc` → `422` e `77?version=5` → `500` sem `code`.
Fora das injeções o roteiro faz **uma** requisição real de erro de propósito —
`GET /pricing-policies/999999` → `404`, registrada em `PROVOKED_REAL_ERRORS` — o que prova que
o texto exibido é o **do servidor**, não o da tela.

---

## §4. Resultado medido (`b2dev02-qa.json` / `b2dev02-final.out`)

`aborted: null` · `requests: 286` · `injecoes: 13` · `capturas: 6` · `erros de console: 9`
(todos esperados, §4.2) · **veredito: APROVADO — 42/42**.

### §4.1 As 42 verificações (detalhe registrado pelo driver)

| ID | Detalhe medido |
|---|---|
| `V0-01` | `GET /pricing-policies` → `200` (lista real vazia) |
| `V0-02` | tela cheia “Política não encontrada.” |
| `V0-03` | `Política não encontrada.` + `Política de precificação não encontrada.` + `Código: pricing.policy_not_found` + `Voltar para a precificação` |
| `V0-04` | sem histórico, conteúdo ou grade inventados |
| `V0-05` | retorno presente, botões de escrita = `0` |
| `V0-06` | trilha `Comercial / Precificação / Política` |
| `V0-07` | título sem política carregada = `Política de precificação` |
| `V0-08` | id inválido: `0` chamada(s), tela cheia = `true` |
| `V1-01` | `h1 "Política Padrão 2026"` · `{nome, "2 versões", "v2 · 18/11/2026", "#77"}` |
| `V1-02` | histórico `[v2 · 18/11/2026 → 22,5000 %, v1 · 10/02/2026 → —]` |
| `V1-03` | marcadores `["última · exibida", —]` |
| `V1-04` | versão `v2 · 18/11/2026` · padrão `22,5000 %` · `2` itens |
| `V1-05` | grade `[Item, Código, Markup]` · `[[Item removido do catálogo · 501, —, 5,0000 %], [Papel couché 250g, PAP-250, 0,0000 %]]` |
| `V1-06` | nota `0 significa vender pelo custo.` |
| `V1-07` | cobertura: “Estas linhas substituem o markup padrão; os demais itens usam o padrão.” |
| `V1-08` | hash `a1b2c3d4e5f6…` (64 caracteres) |
| `V1-09` | publicada em `18/11/2026 16:45` |
| `V1-10` | botões: versões, cabeçalhos de ordenação e `Copiar policy_hash` — **nenhum** de escrita |
| `V1-11` | `2` chamadas ao detalhe no passo (duplo efeito do `StrictMode` em `next dev`, §4.2) |
| `V2-01` | URL `?version=1` · título `v1 · 10/02/2026` |
| `V2-02` | chamadas na troca: **1** (`/pricing-policies/77?version=1`) |
| `V2-03` | padrão `—` · `1` item · cobertura “Sem markup padrão: somente as linhas abaixo são precificadas por esta versão.” |
| `V2-04` | linha `[Papel couché 250g, PAP-250, 35,0000 %]` · hash `ffeeddccbbaa…` |
| `V2-05` | marcadores `[última: false, exibida: true]` |
| `V2-06` | clique repetido: `0` chamada(s) |
| `V3-01` | aviso “Esta versão não existe nesta política.” |
| `V3-02` | aviso com a mensagem do servidor (“Versão 9 não encontrada nesta política.”) + as duas ações |
| `V3-03` | histórico preservado com `v2` ainda marcada como `última` |
| `V3-04` | `título = null` · `padrão = null` · `hash = null` · `linhas = 0` |
| `V3-05` | ações do aviso: `Abrir a última versão`, `Tentar novamente` |
| `V3-06` | recuperação: `v2 · 18/11/2026` · padrão `22,5000 %` · `1` chamada |
| `V4-01` | parâmetro enviado cru: `version=abc`, `version=abc`, uma leitura sem query |
| `V4-02` | aviso “Número de versão inválido.” com a mensagem do servidor (“O campo version deve ser um número inteiro maior ou igual a 1.”) |
| `V4-03` | histórico `2` · `título = null` · ação “Abrir a última versão” disponível |
| `V5-01` | aviso “Não foi possível carregar a política.” — sem `Request failed with status code 500` |
| `V5-02` | histórico preservado = `true` · `título = null` |
| `V6-01` | métodos não seguros: `[]` |
| `V6-02` | chamadas de motor de custo: `0` |
| `V6-03` | respostas de erro não provocadas: `[]` |
| `V6-04` | erros de console inesperados: `[]` |
| `V6-05` | quedas de sessão `0` · reautenticações `0` |
| `V6-06` | cinco passos com injeção efetivamente exercitados |

### §4.2 Leitura dos números que não são “zero”

- **`2` chamadas por montagem** (`V1-11`, `V4-01`): em `next dev` o React executa o efeito
  duas vezes (`StrictMode`). Não é duplicidade de código: a troca de versão medida em `V2-02`
  é **uma** chamada e o clique repetido é **zero**.
- **`9` erros de console**: são os `4xx`/`5xx` **esperados** de cada cenário — `404` real em
  `V0` (3 registros), `404` injetado em `V3` (2), `422` injetado em `V4` (2) e `500` injetado
  em `V5` (2). O `Fetch` do Chrome não suprime o log de rede quando a resposta é cumprida;
  nenhum deles é erro de aplicação (`V6-04` = `[]`, `V6-03` = `[]`).
- **`286` requisições** para 42 verificações e 6 capturas, das quais `13` são respostas
  cumpridas pelo driver.

---

## §5. Defeitos encontrados e corrigidos **durante** a fase

Todos foram encontrados pelo próprio roteiro; cada linha traz a verificação que hoje o
guarda.

### §5.1 Na tela

| # | Sintoma | Correção | Prova |
|---|---|---|---|
| `D-1` | com `500` ou falha de rede na leitura da versão, a tela mostrava o aviso **e** o conteúdo da versão anterior (dado antigo rotulado como atual) | `versionFailure` deixou de ser “só `404`/`422`” e passou a ser **toda** falha que não bloqueia a página (`failure !== null && !blocksWholePage(failure)`); com falha de versão o bloco de conteúdo não é renderizado | `V5-01`/`V5-02` (título `null`, histórico preservado) |
| `D-2` | descrição do cabeçalho na ausência de política repetia a trilha (`Comercial / Precificação / Política`) | nova constante `PRICING_POLICY_DETAIL_UNAVAILABLE_DESCRIPTION` = “Detalhe da política e do histórico de versões.” | `V0-03` |
| `D-3` | a contagem de versões aparecia duas vezes (cabeçalho e identificação), com textos diferentes | o cabeçalho passou a exibir `Política criada em {data}`; a contagem existe **só** na identificação (`formatPricingPolicyVersionsCount`) | `V1-01` |

### §5.2 No roteiro

| # | Sintoma | Correção |
|---|---|---|
| `D-4` | `expectedVersions` era usado **antes** da declaração (`ReferenceError: Cannot access … before initialization`) e derrubava o `V1` | declaração movida para antes do primeiro uso (linha 875 do driver) |
| `D-5` | higiene acusava `POST /auth/login` como escrita de negócio | `isUnsafe` exclui `/auth/login` (é sessão, medida em `V0`); `V6-01` passou a medir **só** a tela |
| `D-6` | regex de botão de escrita casava `nova` dentro de `novamente` (ação do aviso de erro) e acusava escrita onde não havia | limite de palavra aplicado ao grupo de verbos (`\b(…)\b`), sem tocar na lista de palavras |
| `D-7` | a recuperação de `V3-06` media o estado antes de a resposta de recuperação chegar | passou a esperar a nova resposta no log de chamadas (`…filter(isDetailCall).length <= callsBeforeRecover`) **e** `tituloDaVersao !== null` |
| `D-8` | `V4-01` exigia exatamente duas chamadas cruas; o medido é 2 (duplo efeito do `StrictMode`) **+ 1** leitura sem `version` | verificação reescrita: `≥ 1` chamada crua, todas com `version=abc`, e `≤ 1` leitura sem versão |
| `D-9` | `reautenticacoes` (nome divergente) quebrava `V6-05` com `ReferenceError` | variável única `reauthentications`, contada junto com as quedas de sessão |
| `D-10` | uma das capturas era disparada depois do encerramento do navegador e o arquivo não era gravado | captura movida para dentro do passo; as **6** existem no diretório |

Nenhum desses ajustes mudou contrato, rota ou payload: `D-1`…`D-3` são apresentação e
os demais são medição.

---

## §6. Validações de frontend

| Comando | Resultado | Log |
|---|---|---|
| `npx tsc --noEmit` | exit **`0`**, sem saída | `b2dev02-tsc.log` |
| `npx next build` | exit **`0`** · compilação ok · **52 rotas** · `ƒ /configuracoes-comerciais/precificacao/[id]` (3,81 kB, 128 kB *first load*) | `b2dev02-build.log` |
| `npm run test:pricing-policy-detail` | **23/23** `pass`, `fail 0` | `b2dev02-node-tests.log` |
| `npm run test:pricing-policy` | **20/20** `pass`, `fail 0` (regressão de `CB1-E13`) | `b2dev02-node-tests.log` |

Os 23 testes do módulo puro cobrem, sem DOM: envelope completo (histórico + markups por
item), item removido do catálogo, linha sem identidade **descartada** (nunca completada),
versão sem `item_markups`, política sem identidade → `null`, política sem versão, `?version=`
só como inteiro positivo, parâmetro inválido **cru**, ordem do histórico sem mutar a entrada,
“última”/“exibida” pelo número da versão, hash abreviado com o completo no `title`, markup em
4 casas sem arredondar a 5ª, contadores com plural, cobertura, versão não precificadora,
`0 %` legítimo, vocabulário de situação igual ao da listagem, separação entre “versão não
existe” e “política não existe”, `404`/`403` derrubando a página, mensagem do servidor à
frente da cópia local e **nenhuma promessa de vigência/atuação/escrita** na cópia.

---

## §7. Estado do ambiente de DEV

| Item | Medição |
|---|---|
| URL | `http://localhost:8090` (frontend) · API via nginx do compose |
| Usuário | `admin@gpros-grafica.test` — login real, sessão provada por `GET /auth/me` |
| `GET /api/v1/commercial/pricing-policies` (autenticado) | **`200`** com `{"data":[]}` — **nenhuma política cadastrada** |
| `GET /api/v1/commercial/pricing-policies/999999` | **`404`** real (`pricing.policy_not_found`) |
| `GET …/pricing-policies` sem sessão | **`401`** (`Não autenticado.`) — medido fora da sessão do roteiro |
| Detalhe `/configuracoes-comerciais/precificacao/77` | `200` (página) — o estado de dado vem da API |
| Efeito na homologação | todos os cenários com dados usam **resposta injetada**; o `404` de política é **real** |

**Observação para reconciliar (`P02`):** na `GRAF-COM-B2-DEV-01` a mesma rota respondia
**`403`** para o mesmo usuário e a tela caía no estado restrito; nesta fase a leitura responde
**`200`**. A diferença **não** foi investigada aqui (fora do escopo desta tela) e precisa ser
registrada antes da homologação: ou o escopo `commercial.pricing_policies` foi concedido entre
as fases, ou o portão mudou de comportamento. Nada foi alterado, no backend, por esta entrega
(§10).

---

## §8. Evidências

Pasta `docs/reports/evidence/GRAF-COM-B2-DEV-02/`:

| Arquivo | Conteúdo |
|---|---|
| `gpros-b2dev02-qa.mjs` | Driver CDP (1.405 linhas, 42 verificações, 13 injeções, 6 capturas) |
| `b2dev02-qa.json` | Resultado completo: `checks` (42), `summary`, `consoleErrors`, `screenshots`, `aborted: null` |
| `b2dev02-final.out` | Saída da execução final — `APROVADO — 42/42`, `EXIT=0` |
| `b2dev02-qa-run.log` | Resumo textual da mesma execução (ID por ID) |
| `b2dev02-build.log` | `next build` — 52 rotas, exit `0` |
| `b2dev02-tsc.log` | `tsc --noEmit` — exit `0` |
| `b2dev02-node-tests.log` | `23/23` (detalhe) e `20/20` (lista) |
| `01-politica-inexistente.png` | `404` **real** do servidor: título, descrição, `Código: pricing.policy_not_found` e retorno |
| `02-politica-com-historico.png` | detalhe com histórico (v2 `última · exibida`, v1), identificação, grade e publicação |
| `03-versao-anterior-selecionada.png` | `?version=1`: v1 exibida, marcador migrado, `—` no markup padrão |
| `04-versao-inexistente.png` | aviso de versão inexistente **com o histórico em tela** |
| `05-recuperacao-ultima-versao.png` | recuperação por “Abrir a última versão” (v2 restaurada) |
| `06-versao-invalida.png` | `?version=abc`: mensagem do servidor (`422`) com histórico preservado |

Os quatro `.log` (`qa-run`, `build`, `tsc`, `node-tests`) são gravados na pasta mas **não**
ficam versionados (`.gitignore:62` → `*.log`, convenção das fases anteriores); o veredito
completo também está no `.json` e no `.out`, que **são** versionáveis (`git check-ignore`
confirmou apenas os `.log`).

---

## §9. Pendências

| ID | Pendência | Impacto |
|---|---|---|
| `P01` | **O DEV não tem política cadastrada** (`{"data":[]}`). Criar uma política com duas versões (ou autorizar o seed de homologação) e reexecutar o driver: `V1`/`V2`/`V3`/`V4`/`V5` passam a medir com **dado do banco** em vez de resposta injetada | Alto — é a diferença entre “tela correta” e “tela correta com o dado do banco” |
| `P02` | **Divergência entre fases:** a `DEV-01` mediu `403` nesta mesma rota para o mesmo usuário; a `DEV-02` mede `200`. Reconciliar (escopo concedido entre as fases × mudança de portão) antes da homologação | Médio — afeta a leitura do ambiente, não o código da tela |
| `P03` | Cobertura da **página** é o roteiro CDP; os 23 testes cobrem o módulo puro. O projeto não tem runner de componente (herda `F3-R02` do R13) | Médio — mesma limitação das fases anteriores |
| `P04` | `CB1-E15`/`E16` (criar política, criar versão) **não** existem nesta fase: não há como cadastrar a política que `P01` pede pela interface. Até lá, o caminho é seeder/API | Alto para `P01` |
| `P05` | Em `next dev` o `StrictMode` executa o efeito **duas vezes** (`V1-11`: 2 chamadas por montagem; `V4-01`: 2 + 1). Não há duplicidade de código — a troca de versão medida é **1** chamada e o clique repetido é **0** —, mas quem medir em DEV deve considerar o fator 2 | — registro de método |
| `P06` | `next build` foi executado com o `next dev` no ar (mesmo `.next`); o driver foi executado **antes** do build e, depois dele, as duas rotas ainda responderam `200` | — registro de método |
| `P07` | Árvore de trabalho com **319** entradas não commitadas (herdadas de fases anteriores + esta entrega) | Médio — separar o commit desta fase |

---

## §10. Declarações

- **Nenhum** arquivo de `backend/` foi alterado nesta entrega:
  `find backend -newermt '2026-11-19 00:00' -type f \( -name '*.php' -o -name '*.json' \)` →
  **0**, e o mesmo filtro em `backend/database` → **0**.
- **Nenhuma** migration, seeder, rota, controller, model, request, `composer.json` ou
  configuração de infraestrutura foi tocada. `frontend/package.json` recebeu apenas o script
  `test:pricing-policy-detail` (e a indentação do script da fase anterior foi corrigida).
- A tela consome **somente leitura**: `GET /commercial/pricing-policies[/{id}]`. **Nenhuma**
  escrita de negócio — dos 286 registros de rede, o único método não seguro foi o
  `POST /api/v1/auth/login` do roteiro (`V6-01` = `[]`); **nenhuma** chamada de motor de custo
  (`V6-02` = `0`); dados de DEV **não** foram criados, alterados ou removidos.
- **Sem** commit, push, deploy ou auditoria.
- **Arquivos tocados por esta entrega** (todos em `frontend/`): `.../precificacao/[id]/page.tsx`,
  `lib/pricingPolicyDetail.ts`, `tests/pricingPolicyDetail.test.mjs`, `styles/ui-kit.css`
  (seção `[21]`) e `package.json` (1 script). As demais entradas `M`/`??` de `frontend/` são
  **herdadas** de fases anteriores — incluindo `tsconfig.json` (`allowImportingTsExtensions`,
  *mtime* 15:26, anterior aos arquivos desta tela), que **não** foi alterado aqui.
- `CB1-E15`/`E16` (criação de política e de versão), a edição de política, a precificação de
  item e o motor de custo **não** foram iniciados. A tela **não** oferece botão de escrita: a
  ausência é medida (`V1-10`, `V0-05`), não apenas declarada.

