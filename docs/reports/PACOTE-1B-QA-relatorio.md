# Pacote 1B — Verificação de ponta a ponta da simulação de orçamento

Roteiro: `docs/reports/evidence/PACOTE-1B/gpros-pacote1b-qa.mjs` (1.298 linhas)
Saída: `docs/reports/evidence/PACOTE-1B/pacote1b-qa.json` + 7 capturas
Execução registrada: 2026-12-02T11:38:21Z → 2026-12-02T11:38:32Z
Branch: `feat/comercial-fluxo-orcamento`
Veredito: **12/12 verificações aprovadas · 0 falhas · exit 0**

---

## 1. Escopo

Harmonização em navegador real (Chrome headless + CDP) do que os commits 3, 4 e 5
entregaram na tela de orçamento:

| Commit | Entrega verificada aqui |
| --- | --- |
| `2251f5e` | simulação com debounce, `AbortController` e descarte de resposta velha |
| `45328f3` | procedência da medida na linha (própria × herdada da configuração) |
| `fd5b428` | política publicada pré-selecionada e barra de inclusão bloqueada |

Nada de produto foi alterado nesta rodada: o artefato é **somente observação**.

## 2. Ambiente e atores

- Frontend local em `http://localhost:8090` (`next dev`), backend no mesmo host via `/api/v1`.
- Operador único, lido do arquivo fora do repositório
  `~/.config/gpros-grafica-core/core-credentials.json` (e-mail e senha mascarados na
  evidência como `a****@gpros-grafica.test` / `***`).
- Empresa do operador: 1 cliente ativo, 14 configurações não arquivadas, 2 políticas
  de preço, 2 rascunhos de orçamento antes da rodada.
- Nenhum seeder, migration ou fixture: os dados usados são os do ambiente.

## 3. Como o roteiro evita uma verificação tautológica

1. As respostas usadas nas asserções de número são **inventadas pelo roteiro** e
   devolvidas por `Fetch.fulfillRequest`: custo `1238.1000`, preço `1485.72`,
   quantidade ecoada, linhas de procedência e o `422` da inclusão. A tela do
   ambiente não produz esses valores; se a tela não os pintasse, a asserção falha.
2. Os rótulos esperados são **cópias locais** do vocabulário do produto, não
   importados de `lib/commercialQuote.ts`: se a tela mudasse a cópia, a verificação
   quebra — e não o contrário.
3. As expectativas que dependem de dado real (política publicada, política sem
   versão, configuração alvo, contagem de rascunhos, cliente ativo) vêm da **API do
   próprio ambiente** no início da rodada, não de constantes escritas à mão.
4. Toda a interação usa o caminho do operador: login pelo formulário,
   `SearchableSelect` aberto por clique no gatilho e escolhido por clique na opção
   `role="option"`, `#quote-page-reload` para reler o orçamento, `#quote-discard`
   seguido de confirmação.

## 4. Cenários verificados

| # | Verificação | O que ficou provado |
| --- | --- | --- |
| V0 | `login-e-expectativa` | login real com sessão **utilizável** (`GET /auth/me` 200, token de 53 caracteres), redirecionamento para `/meu-trabalho` e expectativas vindas da API: política `HOMOLOG B2-DEV-05 …` v1, configuração 18 (item 5), 2 rascunhos |
| V1 | `rascunho-aberto` | abrir o rascunho pelo caminho do operador cria **exatamente um** rascunho (`#90`), contagem `2 → 3`, painel em 118 ms |
| V2 | `politica-pre-selecionada` | o seletor já vem com a política **publicada** na versão vigente (`… v1`) e **não** com a política sem versão publicada; seletor habilitado |
| V3 | `procedencia-mista` | com uma linha de medida própria (`0,9 × 0,5 m` = `0,45 m²`, `measure_source: line`) e uma herdada (`1,2 × 2 m` = `2,4 m²`, `configuration`), a nota diz “mistura” e conta `1 … linha · 1 … configuração`; cada célula ganha o selo da sua origem |
| V4 | `procedencia-homogenea` | com duas linhas herdadas a nota perde a primeira frase e conta `2 herdando a medida da configuração` |
| V5 | `custo-bloqueado-barra-inclusao` | com `cost.status = blocked` e dois bloqueios reais (`material.zero_cost`, `stage.resource_zero_cost`) a barra mostra os dois motivos **com o código**, a simulação repete os 2 bloqueios, `#quote-item-submit` fica desabilitado com o `title` de indisponibilidade, o preço total fica em `—` e **não** aparece o aviso de simulação anterior |
| V6 | `rajada-um-unico-pedido` | digitar `300 → 600 → 900` em 120 ms produz **1 único** `POST /preview` com `quantity: "900"` e a versão de política correta; o bloqueio anterior desaparece, o botão de inclusão habilita e a tela pinta `R$ 1.238,10` / `R$ 1.485,72` em 310 ms |
| V7 | `resposta-atrasada-nao-pinta` | com a resposta de `1500` segurada 900 ms e o operador digitando `1800`, o pedido velho é **cancelado**, o novo pinta `1.800` e a resposta atrasada **não** repinta `1.500`; nenhum erro na tela |
| V8 | `resultado-velho-nao-bloqueia` | apagar a quantidade mantém o resultado anterior visível com a nota “Esta simulação é de uma seleção anterior…”, **sem** barra de bloqueio e com o botão de inclusão habilitado |
| V9 | `falha-nao-descarta-rascunho` | com `422` na inclusão a tela mostra a mensagem e o código (`material.zero_cost`), mantém o aviso “O rascunho continua aberto e a seleção foi mantida…”, o botão vira “Tentar incluir de novo”, a quantidade `900` e a configuração continuam escolhidas, o orçamento segue `Rascunho` e **só um** `POST /items` foi enviado |
| V10 | `descarte-do-rascunho` | descarte em dois passos devolve a contagem a `2` (`3 → 2` a partir da linha de base), a situação passa a `Descartado`, o botão de descarte desaparece e houve **um** `PATCH …/discard` `200` em 113 ms |
| V11 | `higiene` | 110 requisições observadas; 8 métodos não seguros, **todas** na lista esperada (1 `POST /quotes` 201, 5 `POST /preview` — uma delas cancelada pelo agendador —, 1 `POST /items` 422, 1 `PATCH /discard` 200); zero escrita inesperada, zero erro de console, zero promessa não tratada, nenhum alerta de simulação ao final |

## 5. Evidências

`docs/reports/evidence/PACOTE-1B/`:

- `gpros-pacote1b-qa.mjs` — o roteiro (Chrome próprio em perfil temporário, porta CDP 9387,
  janela 1600 × 1000, `localhost:8090`).
- `pacote1b-qa.json` — relatório com as 12 verificações, **110 requisições** (método, caminho,
  corpo, status e etapa) e o diário de console. O corpo do `POST /auth/login` sai
  **redigido** (`email` mascarado, `password: ***`): a evidência guarda a forma do corpo,
  nunca a credencial.
- `01-politica-pre-selecionada.png` … `07-falha-inclusao.png` — 7 capturas dos estados
  afirmados (política, procedência mista, procedência homogênea, custo bloqueado,
  simulação pronta, resultado anterior, falha de inclusão).

As respostas injetadas e os corpos enviados ficam registrados no JSON, de modo que cada
asserção de número é auditável sem reexecução.

## 6. Achados da própria rodada

Nenhum defeito de produto foi encontrado nas verificações V0–V11. Três defeitos do
**roteiro** apareceram durante as iterações e foram corrigidos antes da rodada válida:

1. `GET /commercial/configurations?exclude_archived=true` devolve **422** (“The exclude
   archived field must be true or false”): o campo é booleano no `boolean` do Laravel e o
   serviço do frontend envia `1`. Com `true` o roteiro leria zero configurações por erro
   de contrato, e não por ausência de dado — corrigido para `exclude_archived=1`.
2. Token em `localStorage` **não** prova login: quando a submissão cai antes da hidratação,
   a tela guarda `"null"` e todo pedido seguinte volta `401`. A sessão passou a ser dada
   por boa só com `GET /auth/me` 200 (até três rodadas de formulário), e o log do roteiro
   passou a registrar `tokenLength` e `tokenIsNullString`.
3. Contagem de rascunhos: as iterações abortadas deixaram os rascunhos `#85` e `#86`
   abertos; foram descartados pelo mesmo `PATCH …/discard` usado pelo produto antes da
   rodada válida, que então mediu `2 → 3 → 2` e descartou o seu (`#90`). O ambiente voltou
   a ter exatamente os 2 rascunhos anteriores (`#80` e `#1`).

## 7. Limitações

- O ambiente tem **uma** política publicada e **nenhuma** política sem versão publicada
  (`politicaSemVersaoPublicada: null`): a metade “não pré-seleciona política sem versão”
  de V2 fica sem dado que a exercite. A recusa em si está coberta por teste unitário
  (`tests/commercialQuote.test.mjs`, commit `fd5b428`).
- A procedência e o bloqueio são verificados sobre orçamentos **injetados**: prova que a
  tela apresenta o contrato, não que o backend o calcule — essa parte é coberta pelos
  testes de backend e pelo commit `b30d9cb`.
- A latência (310 ms até pintar, 113 ms de descarte, 118 ms de abertura) é medida de
  ambiente local, não meta de desempenho.
- Não há runner de teste de frontend para CDP: o roteiro é executado à mão
  (`node docs/reports/evidence/PACOTE-1B/gpros-pacote1b-qa.mjs`) e falha com `exit 1` se
  qualquer verificação reprovar.

## 8. Estado do repositório após a rodada

- `npx tsc --noEmit` → exit 0.
- `npm run test:commercial-quote` → **79 testes, 79 pass, 0 fail** (`commercialQuote`,
  `commercialQuoteMeasure`, `quotePreviewScheduler`).
- `git status --porcelain` antes do commit: apenas
  `docs/reports/evidence/PACOTE-1B/` e este relatório (mais os dois documentos do Pacote 1A
  que seguem fora deste commit).
- Nenhuma migration, seeder, dependência, `package.json` ou arquivo de produto alterado
  nesta rodada.

## 9. Não escopo

- Não há push, deploy ou tag: o Pacote 1B para no commit 6.
- Não foram tocados o backend, o motor de custo, o contrato HTTP nem o Pacote 1A.
- Não foram criadas fixtures, contas ou empresas: o único dado criado (`#90`) foi
  descartado ao final.

## 10. Declarações

1. O roteiro roda contra o ambiente local já provisionado; não cria empresa, grupo,
  usuário, cliente, configuração ou política.
2. O único dado de negócio criado é o rascunho `#90`, descartado na própria execução;
  a contagem de rascunhos voltou ao valor inicial e os rascunhos `#85`/`#86` deixados
  por iterações abortadas foram descartados antes da rodada válida.
3. Nenhum arquivo de produto, teste, migration, seeder, dependência ou configuração foi
  alterado por esta verificação.
4. As asserções numéricas usam valores injetados pelo roteiro e não podem ser
  satisfeitas por uma tela que ignore o contrato.
5. Não houve push, deploy, tag ou criação de PR: o Pacote 1B encerra no commit 6.
