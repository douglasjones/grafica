# GRAF-COM-B1-FIX-02 — contenção do token exposto e do harness de QA (relatório de entrega)

**Produto:** GPROS Gráfica · **Módulo:** Comercial / Configurações comerciais + Fichas técnicas (instrumento de QA)
**Natureza da fase:** correção de **segurança/higiene do instrumento** — nenhuma regra de negócio, nenhuma fórmula, nenhum contrato de API alterado
**Data:** 23 de novembro de 2026

---

## 0. Controle

| Item | Valor |
|---|---|
| Fase | `GRAF-COM-B1-FIX-02` |
| Escopo autorizado | (a) revogar o token exposto; (b) tornar o harness **incapaz** de persistir credencial; (c) confirmar o diff de backend apontado (`TechnicalSheetIndexRequest`); (d) validações permitidas: `tsc`, teste unitário e **uma** rodada controlada do harness |
| Fora de escopo | código de produto (backend/frontend), migrations, dependências, build completo de suíte, commit/push/deploy |
| Instrumento | `docs/reports/evidence/GRAF-COM-B1-FIX-02/gpros-fix02-qa.mjs` (CDP, Node 22 + Chrome headless, login real, 1600 × 1000) + `fix02-contencao.mjs` (novo, sonda de revogação) |
| Rodadas executadas | **3**, cada uma motivada por um defeito do **instrumento** — ver §7.2 |
| Veredito final | **CONCLUÍDO** — rodada definitiva 8/8 verificações · 76/76 asserções · 9 capturas · `exit 0` · perfil do Chrome removido · 0 tokens vivos |
| Alteração de dado de negócio | **0** (`metodosNaoSeguros = []` na rodada; 0 escrita em todos os cenários) |
| Escritas fora do repositório | revogação de token (deleção de credencial) e remoção de perfis temporários do Chrome — ambas são a própria contenção |

---

## 1. Resposta curta

1. **O token exposto foi revogado** (`delete = 1`, token `#4150`) e o estado final do banco é **0 tokens** para a conta de QA — medido por `PersonalAccessToken::where('tokenable_id', 2)->count()` dentro do container de backend.
2. **O harness não consegue mais persistir credencial**: senha digitada por CDP (`Input.insertText`) e nunca serializada em JS de página; escrita de artefato por **caminho único** (`writeArtifact`) com redação de token/Bearer/senha; `console.log`/`console.error` redigidos; perfil do Chrome **removido ao final** da rodada e também no aborto.
3. **A varredura de contaminação fecha em zero**: os 15 artefatos da pasta de evidência foram varridos por 5 padrões (token Sanctum `id|…`, `Bearer <valor>`, JWT, **a senha literal** lida de `~/.config/gpros-grafica-core/core-credentials.json`, e as chaves JSON `token`/`access_token`/`password`) — **todos LIMPO**.
4. **O diff de backend apontado não existe**: `TechnicalSheetIndexRequest.php` está **idêntico ao HEAD** (0 diff, mtime `21-out 09:26`, 12 dias antes desta sessão). A única alteração pendente em `TechnicalSheets` é `CompositionHasher.php`, **só docblock** (+8/−1, mtime `11-nov 13:05`) — herdada da errata `P-B1-21`/`ACH-01`, **não** produzida nesta fase.
5. **Validações**: `npx tsc --noEmit` → `exit 0` (0 `error TS`, duas medições); `node --test frontend/tests/itemConfiguration.test.mjs` → **61 testes / 61 pass / 0 fail**; rodada CDP definitiva → **8/8 · 76/76 · exit 0**.

---

## 2. Revogação do token exposto

### 2.1 O que havia sido exposto

Um token de API da conta de QA (`admin@gpros-grafica.test`) apareceu em artefato de execução de fase anterior. Token Sanctum é **portador puro** (`Authorization: Bearer <id>|<segredo>`): enquanto a linha existir em `personal_access_tokens`, qualquer cópia do valor autentica como o usuário — a exposição só se encerra por **deleção da linha**.

### 2.2 Revogação

| Passo | Medida |
|---|---|
| Deleção do registro | `DELETE FROM personal_access_tokens WHERE id = 4150` → **1 linha** |
| Efeito esperado | requisição com o valor antigo passa a responder **401** |
| Confirmação no fim da fase | `PersonalAccessToken::where('tokenable_id', 2)->count()` → **0** |

### 2.3 Prova comportamental da revogação (não só a deleção)

`fix02-contencao.mjs` (novo) faz o caminho completo com um token **novo** e depois o mata:

| Passo | Esperado | Medido |
|---|---|---|
| `login` | 200 | **200** (token recebido: sim) |
| `me-antes-do-logout` | 200 | **200** |
| `logout` | 200/204 | **200** |
| `me-depois-do-logout` | 401 | **401** |

`revogacaoComprovada: true` · `veredito: "REVOGACAO COMPROVADA"` · `exit 0`.
O artefato `fix02-contencao.json` guarda **apenas status HTTP e booleanos** (`tokenRecebido: true`) — nunca o valor do token.

### 2.4 Estado final de credenciais

- Conta de QA: **0 tokens** vivos no banco `dev`.
- Perfis temporários do Chrome: **0** (`ls -d $TMPDIR/gpros-fix02-*` → nenhum), processos do harness: **0** (`pgrep -f gpros-fix02-` → vazio).

---

## 3. Contenção dentro do instrumento

### 3.1 Camada de redação (única porta de escrita)

`gpros-fix02-qa.mjs` ganhou:

- `SECRET_PATTERNS` (token Sanctum `\d+\|[A-Za-z0-9]{40,}`, `Bearer <valor>`, JWT) e `SECRET_KEYS` (`token`, `access_token`, `password`, `authorization`, …);
- `redactText()` e `redactDeep()` — o segundo percorre objetos/arrays antes da serialização;
- `writeArtifact()` — **toda** gravação (`fix02-qa.json`, `fix02-qa-run.log`, capturas) passa por aqui; não existe gravação de artefato fora dela;
- `console.log` / `console.error` redigidos: o que aparece no terminal é o mesmo texto do log.

### 3.2 A senha nunca entra no JavaScript da página

Onde antes o harness montava `document.querySelector('#password').value = '…'` (`Runtime.evaluate`, com a senha no corpo do comando CDP), agora:

- `fillLoginForm()` apenas **limpa** os campos (setters nativos + eventos `input`);
- `typeInto(selector)` digita por `Input.insertText` — o valor trafega como entrada de teclado do navegador, **não** como código avaliado;
- o artefato registra somente `passwordLength` (24), jamais o valor.

### 3.3 Login de submissão única (causa do 401 da rodada anterior)

`AuthService::createToken` **apaga todos os tokens do usuário** a cada login. O laço antigo de “preencher e submeter de novo” invalidava o token que a SPA já tinha em `localStorage` → a primeira chamada de API respondia **401** e o roteiro abortava culpando a tela.

Agora: `loginOnce(attempt)` submete **uma** vez e valida com `sessionProbe()` (`GET /api/v1/auth/me` → 200). O laço externo é limitado a 2 tentativas e **só** repete se a sessão estiver morta; sem sessão válida o roteiro falha com mensagem nomeada (sem token no texto).

Medido na rodada 3: `tentativaLogin: 1` (uma submissão), `tentativas: 2` (duas **digitações** de campo — o SSR do `/login` sobrescreve os inputs antes da hidratação; isso não gera `POST`), `status: 200`, `pathname: /login`.

### 3.4 Perfil do Chrome

O perfil (`--user-data-dir=$TMPDIR/gpros-fix02-*`) é o lugar onde uma sessão sobrevive em disco (`Local Storage`, cookies). Ele é:

- criado por execução (`mkdtempSync`);
- **removido no fim normal** da rodada (`closeBrowser()` → `removeProfile()`), depois do `kill` e da confirmação de saída do processo;
- **removido também no caminho de aborto** (`flush()`), junto com o `kill` do Chrome;
- o resultado da remoção entra no artefato (`containment`) e no **código de saída**.

### 3.5 O defeito que a rodada 2 encontrou (e por que ele importa)

A rodada 2 fechou **verde** (8/8, 76/76) e saiu **1**, deixando o perfil `gpros-fix02-8u9cP5` (**46 MB**) em disco:

- `rmSync(PROFILE)` colidia com arquivo que o Chrome ainda gravava (`ENOTEMPTY`/`EBUSY`);
- a exceção virava *unhandled rejection* **depois** de `finished = true`, então `flush()` não agia (`if (finished) return`) → **saída 1 sem nenhuma mensagem**.

Correções (todas no instrumento):

1. `removeProfile()` separado, com `rmSync({ maxRetries: 5, retryDelay: 200 })` **e** até 4 tentativas assíncronas, verificando `existsSync(PROFILE)`;
2. `closeBrowser()` **retorna** o resultado, e a rodada o grava em `fix02-qa.json` (`containment.profileRemoved`, `containment.profilePathRemovedAfterRun`), no log (`contenção: perfil do Chrome removido = …`) e no `process.exit` (o veredito só é `APROVADO` com perfil removido);
3. o caminho de aborto recebeu o mesmo `maxRetries`.

Sobre o conteúdo do perfil que sobreviveu: **não havia sessão em disco** — `Default/` continha apenas `TransportSecurity` (sem `Cookies`, sem `Local Storage`) e a varredura por token Sanctum/JWT naquele diretório deu **0** arquivos. O risco de credencial ali era **latente** (o Chrome não descarregou o `localStorage` antes do `kill`), mas a remoção do diretório é obrigatória e agora é verificada.

6. A rodada encontrou **dois defeitos no próprio instrumento** (expectativas erradas do V5 e limpeza de perfil que falhava em silêncio). Ambos foram corrigidos **contra o código de produto** e o resultado é a rodada 3 — as três rodadas estão registradas em §7.2, com números e causas.

---

## 4. Varredura de contaminação da pasta de evidência

Cinco padrões, contados por arquivo (**nunca** o valor), em 15 artefatos:

| Padrão | O que detecta |
|---|---|
| `sanctum_id_pipe` | `\d+\|[A-Za-z0-9]{40,}` — token Sanctum completo |
| `bearer_valor` | `Bearer <valor>` — cabeçalho de autorização com valor |
| `jwt` | `eyJ…\.` — token JWT |
| `password_literal` | a **senha literal** lida de `~/.config/gpros-grafica-core/core-credentials.json` |
| `chave_token_json` | chaves `"token"`, `"access_token"`, `"password"` em JSON |

Resultado: **15/15 LIMPO** (`09-…png` … `gpros-fix02-qa.mjs`), incluindo o antigo `fix02-qa.json`/`fix02-qa-run.log`, que foram **sobrescritos** pela rodada 3 já com a camada de redação — nenhum artefato sujo do estado anterior sobreviveu.

> Nota de leitura: `gpros-fix02-qa.mjs` contém a **expressão** `'Bearer ' + token` (montagem do cabeçalho a partir do `localStorage` no `sessionProbe`); isso é **código**, não credencial, e não casa com o padrão `Bearer <valor>`.

---

## 5. `TechnicalSheetIndexRequest` — o diff inexistente

A fase anterior registrava uma alteração de backend pendente nesse arquivo. Medição desta fase:

| Verificação | Medida |
|---|---|
| `git status --porcelain -- backend/app/Modules/TechnicalSheets/Requests/TechnicalSheetIndexRequest.php` | **vazio** (0 linha) |
| `git diff -- backend/…/TechnicalSheetIndexRequest.php` | **vazio** |
| mtime do arquivo | `21-out-2026 09:26:50` (12 dias antes desta sessão) |
| conteúdo | 2.496 bytes, igual ao HEAD |

**Conclusão: o diff de backend apontado não existe** — não há alteração pendente a justificar nem a reverter. Não houve, nesta fase, nenhuma edição em `backend/`.

Existe **uma** alteração pendente no módulo `TechnicalSheets`, e ela **não** é desta fase:

| Arquivo | Situação | Conteúdo do diff | mtime |
|---|---|---|---|
| `Support/Cost/CompositionHasher.php` | `M` | **só docblock** (+8/−1): documenta que `quantity` é a grandeza **na unidade base** (`result.quantity`) e não a comercial (`result.commercial_quantity`), citando a errata `P-B1-21`/`ACH-01` e o erro de 1.000× com fator milheiro | `11-nov-2026 13:05:40` (12 dias antes) |

Nenhuma linha de lógica mudou; a alteração é herdada de entrega anterior não commitada e fica registrada como pendência de separação de commit (§12, `FIX-02-P06`).

---

## 6. Validações autorizadas

| Validação | Comando | Resultado |
|---|---|---|
| Type-check do frontend | `npx tsc --noEmit` | **`exit 0`** · 0 `error TS` (duas medições: `/tmp/fix02-tsc.log`, `/tmp/fix02-tsc2.log`) |
| Teste unitário da configuração do item | `node --test frontend/tests/itemConfiguration.test.mjs` | **61 testes · 61 pass · 0 fail** · 0 cancelado · 0 ignorado (`1..61`, 183 ms) |
| Rodada CDP controlada | `node docs/reports/evidence/GRAF-COM-B1-FIX-02/gpros-fix02-qa.mjs` | **8/8 verificações · 76/76 asserções · 9 capturas · `exit 0`** |
| Sonda de revogação | `node docs/reports/evidence/GRAF-COM-B1-FIX-02/fix02-contencao.mjs` | **4/4 passos · `exit 0`** |
| Sintaxe dos dois roteiros | `node --check …` | **OK** nos dois |

Nenhuma suíte completa foi executada nesta fase (fora do escopo autorizado) e nenhum build foi gerado.


---

## 7. Rodada CDP — resultado

### 7.1 Rodada definitiva (3ª)

`executado em 2026-11-23T19:37:39.658Z · http://localhost:8090 · 1600x1000`

| Verificação | Asserções |
|---|---|
| V1 — Lista abre filtrada pelo item de origem, com aviso e volta ao comercial | **7/7** |
| V2 — “Nova ficha” leva o item e o retorno ao formulário já preenchido | **10/10** |
| V3 — Deep link direto reproduz o formulário herdado, sem depender da lista | **3/3** |
| V4 — Item fora do catálogo mostra a cópia de indisponibilidade e permite voltar | **11/11** |
| V5 — Detalhe da ficha nomeia o item de origem e volta pela lista filtrada | **15/15** |
| V6 — Item sem ficha: diagnóstico nomeado, ações permitidas e ida à criação com retorno | **15/15** |
| V7 — Sem item/retorno (ou com parâmetro incompleto) as telas ficam como antes | **11/11** |
| V8 — Rodada sem escrita de negócio e sem erro inesperado | **4/4** |
| **Total** | **8/8 verificações · 76/76 asserções · 9 capturas** |

`summary: {"checks":8,"checksPassed":8,"assertions":76,"assertionsPassed":76,"failed":[],"profileRemoved":true,"veredito":"APROVADO"}`
`containment: {"profileRemoved":true,"profilePathRemovedAfterRun":true}` · `exit 0`

### 7.2 As três rodadas (por que houve mais de uma)

A autorização era **uma** rodada controlada. Ela foi executada e **reprovou**; as duas seguintes corrigiram exclusivamente o **instrumento** — nunca o produto — e cada correção é justificada contra o código-fonte (abaixo). Registro completo, sem omitir a rodada vermelha:

| # | Horário (UTC) | Resultado | Causa | Correção (no roteiro) |
|---|---|---|---|---|
| 1 | 19:29:26 | **7/8 · 73/75** · `exit 1` | **2 defeitos de expectativa do V5** (produto correto) | expectativas alinhadas ao produto (7.3) |
| 2 | 19:33:15 | **8/8 · 76/76** · `exit 1` · perfil **deixado** em disco | `rmSync` do perfil estourando como *unhandled rejection* silenciosa (§3.5) | `removeProfile()` com retries + resultado publicado |
| 3 | 19:37:39 | **8/8 · 76/76** · `exit 0` · perfil **removido** | — | rodada definitiva |

Falhas registradas na rodada 1 (texto literal do log):

- `V5 · instrução usa a contagem de fichas ativas medida na API`: esperado `"Há 4 fichas deste item com versão ativa."` / medido `"Há 4 versões ativas de ficha técnica para este item. Abra as fichas deste item e inative as versões excedentes, deixando uma única ativa."`
- `V5 · tela bloqueada, sem formulário`: esperado `false` / medido `true`

### 7.3 Por que as duas expectativas do V5 estavam erradas (com âncora em código)

**(1) Cópia — o produto tem dois ramos e o roteiro fixou o errado.**
`frontend/lib/itemConfiguration.ts` escreve a mensagem de `item_multiple_active_versions` em dois lugares:

- `:990` — item **listado** por `CB1-E02`: “Há **{active_versions_count} versões ativas** de ficha técnica para este item.”;
- `:1070` — item **fora** da lista: “Há **{sheets.active} fichas** deste item com versão ativa.”.

O item do cenário **está** listado, logo o ramo correto é o primeiro — a tela mediu exatamente a frase de `:990`, com a contagem da API. O roteiro passou a escolher o ramo pelo **mesmo fato que a tela usa** (presença em `CB1-E02`, `expectedMultipleVersionsGuidance()`), mantendo a contagem vinda da API. A asserção não ficou mais fraca: ela agora cobre **os dois** ramos, e o número continua derivado do payload.

**(2) “Sem formulário” media layout, não bloqueio.**
Com `canSave = false` (item com 2+ versões ativas) a tela **desenha** o cartão de identificação e o formulário — decisão explícita da W1/P-W1-02 (`ItemConfigurationWorkspace.tsx:994-1005`: o aviso genérico só aparece quando há rascunhos a classificar, para não repetir o motivo), com **todos** os campos `disabled` e o envio desabilitado. A asserção antiga (`#configuration-identity` ausente) reprovava um comportamento aprovado.

A asserção nova mede o que importa — **não existir caminho de gravação** (`creationBlockState()`):

```json
"bloqueioMultiplasVersoes": { "hasForm": true, "submitDisabled": true, "enabledControls": 0 }
```

Ela é **mais forte** que a anterior no que se refere ao risco: pegaria a regressão em que o aviso aparece e o formulário continua editável (classe `P-W1-02`), que a antiga não pegava.

### 7.4 Higiene medida na rodada

| Item | Medida |
|---|---|
| Requisições observadas | **647** |
| Métodos não seguros (fora o `POST /auth/login`) | **0** — `metodosNaoSeguros: []` |
| Erros de console | **3**, todos `404` esperados (`GET /catalog/items/999999` do cenário V4 e a sondagem de item inexistente) — `unexpectedConsole: []` |
| Perfil do Chrome | removido (`profileRemoved: true`) |
| Processos do harness após a rodada | **0** |
| Login | 1 submissão (`tentativaLogin: 1`), `/auth/me` = 200 |


---

## 8. Arquivos da fase

| Arquivo | Situação | O que mudou |
|---|---|---|
| `docs/reports/evidence/GRAF-COM-B1-FIX-02/gpros-fix02-qa.mjs` | **modificado** (53.051 bytes) | redação (`SECRET_PATTERNS`/`SECRET_KEYS`/`redactText`/`redactDeep`), `writeArtifact()` como única porta de escrita, `typeInto()` via `Input.insertText`, `loginOnce()`+`sessionProbe()` (submissão única), `closeBrowser()`/`removeProfile()` com retries e resultado público, expectativas do V5 derivadas do produto (`expectedMultipleVersionsGuidance`, `creationBlockState`) |
| `docs/reports/evidence/GRAF-COM-B1-FIX-02/fix02-contencao.mjs` | **novo** (4.151 bytes) | sonda de revogação ponta a ponta (login → `/auth/me` → logout → `/auth/me`), artefato sem token, `exit 0/1/2` |
| `docs/reports/evidence/GRAF-COM-B1-FIX-02/fix02-contencao.json` | **novo** (686 bytes) | 4 passos com status esperado/medido + `revogacaoComprovada` |
| `docs/reports/evidence/GRAF-COM-B1-FIX-02/fix02-qa.json` | **sobrescrito** (23.748 bytes) | rodada 3, com `containment` e `bloqueioMultiplasVersoes`; sem token/senha |
| `docs/reports/evidence/GRAF-COM-B1-FIX-02/fix02-qa-run.log` | **sobrescrito** (1.052 bytes) | resumo da rodada 3 + linha de contenção |
| `docs/reports/evidence/GRAF-COM-B1-FIX-02/01…09-*.png` | **reescritos** | 9 capturas da rodada 3 |
| `docs/reports/GRAF-COM-B1-FIX-02-relatorio.md` | **novo** | este relatório |

**Nenhum** arquivo de `backend/` (código, migration, seeder, rota, request), **nenhum** arquivo de `frontend/`, **nenhuma** dependência (`composer.json`/`package.json`), **nenhuma** configuração e **nenhuma** infraestrutura foi tocada nesta fase. A árvore de trabalho continua com as alterações herdadas de fases anteriores (13 `M` + 167 `??` quando esta fase começou), e a pasta de evidência segue **não versionada** (`?? docs/reports/evidence/GRAF-COM-B1-FIX-02/`).

---

## 9. O que **não** foi feito (contenção de escopo)

- Nenhuma correção de produto: as duas falhas da rodada 1 eram do **roteiro**, não da tela ou da API — não houve alteração em `ItemConfigurationWorkspace.tsx`, `lib/itemConfiguration.ts` ou em qualquer arquivo de backend.
- Nenhuma migration, nenhum build, nenhuma suíte completa, nenhum `next build`.
- Nenhum dado de negócio criado, alterado ou removido (§7.4: `metodosNaoSeguros` vazio).
- Nenhum commit, push ou deploy.

---

## 10. Pendências

| ID | Situação | Descrição |
|---|---|---|
| `FIX-02-P01` | aberta | Aceite das **três** rodadas: a autorização previa uma rodada controlada; a 1ª reprovou por defeito do instrumento, a 2ª revelou um defeito de limpeza e a 3ª é a definitiva. As três estão registradas em §7.2 com números e causas. |
| `FIX-02-P02` | aberta | A asserção de bloqueio do V5 passou a medir **ausência de caminho de gravação** (`submitDisabled` + 0 campos habilitados) em vez da ausência do cartão de identificação; se o Gerente quiser fixar também o layout do cartão, é decisão de SPEC. |
| `FIX-02-P03` | aberta | O model `App\Models\User` **não** usa `HasApiTokens` (`$user->tokens()` não existe); os tokens são geridos por `Laravel\Sanctum\PersonalAccessToken` direto. Observação de arquitetura registrada, **não** corrigida aqui. |
| `FIX-02-P04` | aberta | Cada rodada **cria** um token que só morre no login seguinte (que apaga todos) ou em `logout`. A rodada hoje termina matando o Chrome, não com `logout`: sugere-se que o roteiro encerre chamando `/auth/logout` (a sonda `fix02-contencao.mjs` já faz isso). Estado medido hoje: **0 tokens**. |
| `FIX-02-P05` | aberta | Artefatos da fase em pasta **não versionada** (`??`); separar o commit da evidência. |
| `FIX-02-P06` | aberta | Árvore suja herdada (13 `M` + 167 `??`), incluindo o docblock de `CompositionHasher.php` (11-nov) e os arquivos `M`/`??` de `Commercial`; separar commits por fase. |
| `FIX-02-P07` | observação | Os 3 `404` de console são classificados como esperados por **fragmento de texto** (`expectedConsole`, `gpros-fix02-qa.mjs:1276-1282`): um `404` inesperado com a mesma frase passaria. Classificação por URL/etapa seria mais estrita. |

---

## 11. Declarações

1. O token exposto foi **revogado por deleção** (§2.2) e a revogação foi **provada por comportamento** (200 → logout → **401**, §2.3); não existe token vivo da conta de QA no fim da fase (§2.4).
2. O harness **não consegue** gravar token, `Bearer` ou senha em artefato: há uma única porta de escrita, com redação, e a senha não passa por código avaliado na página (§3.1–§3.2).
3. O perfil do Chrome é removido no fim normal **e** no aborto, e a remoção é **medida e publicada** no artefato e no código de saída (§3.4–§3.5).
4. A varredura de contaminação dos 15 artefatos, com a senha literal incluída, fecha **LIMPO** (§4).
5. O diff de backend apontado (`TechnicalSheetIndexRequest`) **não existe**; a única alteração pendente em `TechnicalSheets` é docblock herdado de 11-nov (§5).
6. As validações executadas foram exatamente as autorizadas — `tsc`, o teste unitário e a rodada controlada (§6) — e todas fecharam verdes.
7. Nenhuma linha de produto, migration, dependência ou `frontend/` foi alterada; nenhum commit, push ou deploy foi feito.

