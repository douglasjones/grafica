# GRAF-COM-B2-DEV-01 — relatório de entrega

**SPEC:** GRAF-COM-B2-DEV-01 — `CB1-E12` (porta de entrada da Precificação) e `CB1-E13`
(listagem de políticas de precificação), no ambiente de **DEV**.
**Produto:** GPROS Gráfica · **Ambiente:** DEV (`http://localhost:8090`)
**Usuário da homologação:** `admin@gpros-grafica.test`
**Data:** 19 de novembro de 2026
**Escopo:** frontend apenas — nenhum arquivo de `backend/`, migration, seeder ou dependência

---

## §1. Veredito

**CONCLUÍDO E APROVADO no driver CDP** — `15/15` verificações aprovadas em **duas
execuções consecutivas**, com `tsc --noEmit` exit `0`, `next build` exit `0` (51 rotas) e
`node --test tests/pricingPolicy.test.mjs` **20/20**.

**Uma ressalva de ambiente, não de código:** o usuário de DEV **não tem** o escopo
`commercial.pricing_policies` (o portão responde `403`). O estado real observado é o
**restrito**; a listagem, os selos de situação e a busca local foram provados com
**resposta injetada** via CDP (`Fetch.fulfillRequest`), sem escrita alguma. Para homologar
lista e busca com dado real, o escopo precisa ser concedido ao gestor (§9, `P01`).

---

## §2. O que foi entregue

### §2.1 Arquivos do produto

| Arquivo | Linhas | Papel |
|---|---:|---|
| `frontend/app/(main)/configuracoes-comerciais/precificacao/page.tsx` | 438 | Tela `CB1-E12` + `CB1-E13`: portão de acesso, estado restrito, falha fechada, listagem `DataGrid`, busca local, vazio e erro |
| `frontend/lib/pricingPolicy.ts` | 480 | Vocabulário (§8.1–§8.3), normalização de envelope, ordenação sem acento/caixa, formatação de markup/versão/data, leitura de erro |
| `frontend/services/pricingPolicyService.ts` | 66 | Cliente HTTP somente leitura: `GET /commercial/pricing-policies[/permissions]` |
| `frontend/tests/pricingPolicy.test.mjs` | 417 | 20 testes do módulo puro (Node `node:test`, sem DOM) |
| `frontend/app/(main)/catalogo/page.tsx` | +60/−4 | Atalho `#catalog-pricing-link` no cabeçalho do Catálogo (`route = NULL` no escopo ⇒ não há item de menu) |
| `frontend/package.json` | +7/−1 | Script `test:pricing-policy` |

A tela usa o padrão obrigatório do produto: `DataGrid`
(`frontend/components/ui/DataGrid.tsx`) para a listagem e `ContextualBreadcrumbBar`
(trilha `Comercial / Precificação`) para a navegação contextual.

### §2.2 Comportamento entregue

**`CB1-E12` — porta de entrada (dois portões, nesta ordem)**

1. `GET /permissions` primeiro. `403` **é** o estado restrito (§8.2): a tela mostra o card
   `#pricing-restricted` e **não** chama a lista. `200` com `view: false` cai no mesmo card,
   em vez de provocar um `403` previsível.
2. Falha de rede/`5xx` é **falha fechada**: `#pricing-gate-error`, mensagem
   “Não foi possível verificar suas permissões.”, botão `#pricing-gate-retry` e **nenhuma**
   política em tela.

**`CB1-E13` — listagem**

- cinco colunas do §8.3 (`Política`, `Última versão`, `Markup padrão`, `Situação`,
  `Publicada`), markup em 4 casas com vírgula, ausência como `—` (nunca `0 %`);
- situação derivada de `latest_version.default_markup`, sem chamada por linha
  (`badge badge-active` “Completa” / `badge badge-suspended` “Incompleta” / “Sem versão”);
- busca **local** por nome, sem requisição, com `#pricing-list-search` e a mensagem
  “Nenhuma política corresponde à busca.”;
- `403` na lista (permissão revogada no meio da sessão) volta ao estado restrito e
  **descarta** o que estava em tela;
- erro de lista: `#pricing-list-error` com o `code` do servidor preservado e
  `#pricing-list-retry`.

**O que a tela não faz (por desenho):** nenhum cálculo (`I-1`), nenhuma chamada por linha,
nenhuma escrita — `CB1-E14`/`E15`/`E16` são etapa seguinte, então não existe botão
“Nova política” (`P-B1-23`, `CA-UX-12`); a linha não navega; nenhum valor monetário é
formatado (a política não contém preço).


---

## §3. Roteiro CDP (`gpros-b2dev01-qa.mjs`)

Login real, Chrome headless, viewport `1600 × 1000`, navegação por `router.push` e cliques
reais. A expectativa **não é escrita à mão**: `V0` lê a própria API
(`/permissions` e `/`) e as etapas seguintes derivam dela.

| Verificação | O que prova |
|---|---|
| `V0.contrato-real` | Sessão **provada** por `/auth/me` (`200`) e os dois estados legítimos do contrato: `200` com `delete: false` **ou** `403` (escopo ausente) |
| `V1.atalho-do-catalogo` | `#catalog-pricing-link` presente no Catálogo, rótulo “Precificação”, clique navega para a rota, cabeçalho (`h1`, subtítulo, trilha) confere |
| `V2.estado-real-de-acordo-com-a-api` | A tela concorda com a API **sem injeção**: com `403` não há lista, não há grade e **zero** chamadas da lista |
| `V3.listagem-injetada` | Lista injetada renderiza **5 colunas** e as linhas na ordem esperada |
| `V3.selos-da-situacao` | Selos “Completa”/“Incompleta”/“Sem versão” com as classes do UI kit |
| `V4.busca-local-sem-requisicao` | Filtro por “acab”, mensagem de busca sem correspondência, restauração da lista e `0` requisições durante a busca |
| `V5.restrito-por-403` | `403` no portão: card `#pricing-restricted` com a permissão nomeada, CTA “Voltar ao catálogo”, **nenhuma** chamada da lista |
| `V6.falha-fechada` | `500` no portão: `#pricing-gate-error` + “Tentar novamente”, sem lista e sem estado restrito (não assume acesso) |
| `V6.recuperacao-apos-falha` | “Tentar novamente” refaz a chamada e sai da falha para o estado que o **backend real** devolver |
| `V7.403-na-lista-volta-ao-restrito` | `403` na lista descarta grade e linhas e volta ao card restrito |
| `V8.erro-da-lista` | `500` na lista: `#pricing-list-error` com o `code` (`pricing.policy_unavailable`) preservado |
| `V8.recuperacao-da-lista` | “Tentar novamente” da lista recupera sem deixar resíduo de erro |
| `V9.somente-leitura` | Único método não seguro do roteiro é `POST /auth/login`; **0** escritas na precificação |
| `V9.higiene` | Nenhum erro de console inesperado, nenhuma resposta real com erro, ≥ 8 injeções registradas |
| `V9.sessao-estavel` | **0** quedas de sessão (`401`) e **1** submissão de login em toda a execução |

### §3.1 Estados injetados (e por quê)

`403` no portão, portão `500`, `200` com `create/update/delete: false`, listas com
`1.234,5000 %`, markup ausente, item sem versão, `403` na lista e `500` na lista — todos
por `Fetch.fulfillRequest` restrito ao padrão `*pricing-policies*`, registrados em
`result.steps.injecoes` (URL + status). Nada disso altera o produto nem o banco.

---

## §4. Resultado das execuções

| Execução | Data/hora (UTC) | Verificações | Requisições | Injeções | Capturas |
|---|---|---:|---:|---:|---:|
| 1 | 2026-11-19T17:35:51Z | **15/15** | 412 | 20 | 5 |
| 2 | 2026-11-19T17:42:01Z | **15/15** | 413 | 20 | 5 |

Duas execuções consecutivas verdes, sem aborto (`aborted: null`) e com o mesmo resultado —
a estabilidade não é sorte de uma rodada.

### §4.1 Medições registradas no JSON

- **Sessão:** `submissoesDeLogin: 1`, `sonda: { status: 200, ok: true }`,
  `quedas401: []`, `reautenticacoes: 0`.
- **Estado real do DEV (`V0`/`V2`):** `estadoDoPortao: "restrito (403)"`;
  `permissoes.status: 403`; `lista.status: 403`; a tela fez `2` chamadas do portão
  (StrictMode do `next dev`) e **`0`** chamadas da lista.
- **Atalho (`V1`):** `rotulo: "Precificação"`, `caminhoFinal:
  "/configuracoes-comerciais/precificacao"`, `tentativaRepetida: false`.
- **Recuperações (`V6`/`V8`):** `recuperou: true`, destino `restrito (403 real)` — a
  expectativa acompanha o estado real do escopo, não um desejo do roteiro.
- **Higiene:** `escritasForaDoLogin: []`, `escritasNaPrecificacao: 0`,
  `respostasReaisComErro: []`, `errosDeConsoleInesperados: []`.
- **Erros de console (16 no total):** todos são `Failed to load resource … 403/500` das
  rotas **injetadas** ou do `403` real do portão — nenhum é exceção de JavaScript.

---

## §5. Validações de frontend

| Comando | Resultado |
|---|---|
| `node --test tests/pricingPolicy.test.mjs` | **20 testes / 0 falhas**, exit `0` |
| `npx tsc --noEmit` | exit `0` (sem saída) |
| `npx next build` | exit `0`, **51 rotas**; `/configuracoes-comerciais/precificacao` 4,86 kB (estática) |
| `node --check gpros-b2dev01-qa.mjs` | exit `0` |
| `curl` nas rotas | `/configuracoes-comerciais/precificacao` 200, `/login` 200 |

Os 20 testes do módulo puro cobrem: leitura de capacidades com falha fechada, `delete`
nunca liberado, leitura da lista sem paginação, descarte de linha sem identificação,
normalização de decimal/hash, ordenação sem acento e sem caixa com desempate por `id`,
situação derivada do markup padrão, `0,0000` como política **completa** (zero não é
ausência), markup fora da escala exibido sem arredondar, `403` como estado restrito com a
mensagem do servidor preservada, vocabulário de §2.2 ausente e **nenhuma formatação
monetária**.


---

## §6. Defeito encontrado **no roteiro** e corrigido (sessão)

O primeiro ciclo de execuções falhou de forma intermitente e a causa estava no **driver**,
não no produto:

1. `AuthService::createToken` (`backend/app/Modules/Auth/Services/AuthService.php:207-213`)
   começa com `$user->tokens()->delete()`: **cada login apaga os tokens anteriores do
   usuário**.
2. O roteiro tinha dois caminhos de submissão (retry do preenchimento e fallback quando o
   token demorava). Duas submissões em sequência deixavam o `localStorage` com um token já
   apagado.
3. A requisição seguinte (`GET /api/v1/catalog/items/permissions`) voltava `401`; o
   interceptor de `frontend/services/api.ts:46-59` limpa a sessão e manda para `/login`,
   e as etapas seguintes mediam a tela de login em vez da Precificação.

**Correção aplicada no driver** (nenhuma linha do produto alterada):

- `loginWithProof()`: `localStorage.clear()` **antes** de submeter, **uma** submissão por
  tentativa e o token **provado** com `/auth/me` antes de qualquer medição; se não autenticar,
  uma segunda tentativa com recarga completa de `/login`;
- `ensureSession()` passou a decidir por **sonda de sessão** (`/auth/me`), não por
  `location.pathname`;
- nova verificação `V9.sessao-estavel` (`0` quedas `401`, `1` login) e contagem
  `quedas401`/`submissoesDeLogin` no resumo — se a sessão cair, isso aparece como falha
  nomeada em vez de virar “tela não saiu do carregamento”;
- `V1` repete o gesto **uma** vez após reparar a sessão, e registra
  `tentativaRepetida`/`caminhoFinal`.

Antes da correção: 3 execuções (12/14 abortada em `#pricing-list`, aborto em `V3`, e
`V6`/`V8` de recuperação falhando). Depois: **2 execuções 15/15** com `1` submissão de login
e `0` quedas.

### §6.1 Duas expectativas do roteiro que estavam erradas

1. **Recuperação (`V6`/`V8`)** — “Tentar novamente” vai ao backend **real**; com `403` o
   destino é o estado restrito, não a lista. A asserção passou a exigir “saiu da falha e
   chegou ao estado que a API devolve” (`lista` com escopo, `restrito` sem escopo), com o
   esperado registrado no detalhe.
2. **Captura `01`** — exigia `#pricing-list`, que não existe quando o estado real é
   restrito. Passou a capturar `#pricing-restricted` nesse caso
   (`01-estado-real-restrito.png`), sempre derivado de `V0`.

---

## §7. Estado do ambiente de DEV

| Item | Medição |
|---|---|
| URL | `http://localhost:8090` (frontend) · API via nginx do compose |
| Contêineres | `gpros_grafica_dev_{nginx,frontend,backend,mysql,redis,worker,scheduler}` no ar |
| Usuário | `admin@gpros-grafica.test` — login real, sessão provada por `/auth/me` `200` |
| `GET /api/v1/commercial/pricing-policies/permissions` | **`403`** |
| `GET /api/v1/commercial/pricing-policies` | **`403`** |
| Efeito na tela | estado **restrito** (`#pricing-restricted`), sem lista e sem grade |

O `403` é um estado **contratual** (§8.2), não erro do roteiro: a tela o trata como acesso
restrito, sem chamar a lista. Mesmo assim, ele impede homologar **lista, selos e busca com

---

## §8. Evidências

Pasta `docs/reports/evidence/GRAF-COM-B2-DEV-01/`:

| Arquivo | Conteúdo |
|---|---|
| `gpros-b2dev01-qa.mjs` | Driver CDP (15 verificações, injeções, sonda de sessão) |
| `b2dev01-qa.json` | Resultado completo da execução 2 (`checks`, `aborted: null`, `steps`, `consoleErrors`) |
| `b2dev01-qa-run.log` | Resumo textual da execução 2 — veredito **APROVADO 15/15** |
| `b2dev01-qa-execucao1.json`, `b2dev01-execucao1.log` | Execução 1 — veredito **APROVADO 15/15** |
| `01-estado-real-restrito.png` | Estado real do DEV (`403`) na primeira abertura |
| `02-listagem-injetada.png` | Lista com 4 políticas, 5 colunas e selos |
| `03-busca-local.png` | Busca local por “acab” sem requisição |
| `04-estado-restrito.png` | `403` injetado no portão |
| `05-falha-fechada.png` | `500` injetado no portão (nada de política em tela) |

Os dois `.log` são gravados na pasta mas **não** ficam versionados (`.gitignore:62` →
`*.log`, convenção das fases anteriores); o mesmo veredito está nos `.json`, que são
versionáveis.

---

## §9. Pendências

| ID | Pendência | Impacto |
|---|---|---|
| `P01` | **O usuário de DEV não tem `commercial.pricing_policies`.** Conceder o escopo ao grupo gestor (G-4R) e reexecutar o driver: `V2`/`V3`/`V4` passam a medir lista, selos e busca com **dado real** em vez de resposta injetada | Alto — é a diferença entre “tela correta” e “tela correta com o dado do banco” |
| `P02` | Árvore de trabalho com **54** entradas de `backend/` e arquivos de fases anteriores em `frontend/` não commitados | Médio — separar o commit desta entrega |
| `P03` | Cobertura da **página** é o roteiro CDP; os 20 testes cobrem o módulo puro (`lib/pricingPolicy.ts`), sem runner de componente no projeto | Médio — herda `F3-R02` do R13 |
| `P04` | `CB1-E14`/`E15`/`E16` (detalhe, criação, nova versão) não existem nesta fase — a tela não cria nem edita, por desenho | Baixo — declarado na tela (`PRICING_POLICY_CREATE_UNAVAILABLE`) |
| `P05` | O driver **não** importa `lib/pricingPolicy.ts`: a ordem esperada das linhas é recalculada em Node (`Intl.Collator('pt-BR', { sensitivity: 'base' })` + desempate por `id`), para não testar o código com ele mesmo | — registro de método |
| `P06` | `next build` executado com o `next dev` no ar (mesmo `.next`); a rota respondeu `200` depois e o driver foi reexecutado verde | — registro de método |

---

## §10. Declarações

- **Nenhum** arquivo de `backend/` foi alterado nesta entrega: `find backend -newermt
  '2026-11-19 00:00' -name '*.php'` → **0**; as 54 entradas em `git status` de `backend/`
  são herdadas de fases anteriores.
- **Nenhuma** migration, seeder, dependência, `composer.json` de backend ou configuração de
  infraestrutura foi tocada. `frontend/package.json` recebeu apenas o script
  `test:pricing-policy`.
- **Nenhuma** escrita de negócio: o único método não seguro em 413 requisições foi
  `POST /api/v1/auth/login`; dados de DEV **não** foram criados, alterados ou removidos.
- **Sem** commit, push, deploy ou auditoria.
- `CB1-E14`/`E15`/`E16`, a precificação de item (`P-B1-18`) e o motor de custo **não**
  foram iniciados.

dado real** — ver `P01`.
