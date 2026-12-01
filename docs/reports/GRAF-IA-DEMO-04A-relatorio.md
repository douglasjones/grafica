# GRAF-IA-DEMO-04A — A FALA SAI EM PORTUGUÊS E O CÓDIGO DITADO CHEGA À FICHA CERTA

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-IA-DEMO-04A** — corrigir dois defeitos da demonstração do Super Agente: **(D-01)** a fala caía na voz padrão do sistema, em inglês, e às vezes ficava presa sem começar; **(D-02)** o reconhecimento de voz entregava `lmu`/`mll` e o assistente não chegava à ficha do LUM |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | **Somente cliente**: `lib/superAgentVoice.ts`, `lib/superAgentDemo.ts` e `components/super-agent/SuperAgentAssistant.tsx`. Nenhuma mudança de API, de contrato, de banco, de migration, de motor de custo ou de dado. Voz continua sendo a `speechSynthesis` do navegador — sem TTS externo, sem LLM, sem chave, sem dependência nova |
| Entregável | 3 arquivos de produto + 2 arquivos de teste (`tests/superAgentVoice.test.mjs`, `tests/superAgentDemo.test.mjs`) + `package.json` (script `test:super-agent`) + este relatório + 1 roteiro CDP (`gpros-ia-demo-04a-qa.mjs`), 1 sonda de catálogo (`probe-shared-segments.mjs`), 4 logs de sonda (`probe-voices.log`, `probe-literal-search.log`, `probe-shared-segments.log`, `probe-cost-engine.log`), 3 logs de rodada (`04a-qa-run*.log`), 1 JSON e 6 capturas em `docs/reports/evidence/GRAF-IA-DEMO-04A/` |
| Resultado | **6/6 verificações e 40/40 asserções aprovadas** em navegador real (1600 × 1000), em **três rodadas idênticas** (exit 0); **64/64** testes unitários (32 de voz + 32 do núcleo do agente); sonda de catálogo refaz as 8 perguntas pela API real com **0 escritas de negócio**; `next build` exit 0 (**49 rotas**) |
| Veredito | **CONCLUÍDO** — corrigido e provado no observável; **STOP aguardando homologação do Gerente**. Sem commit, sem push, sem deploy, sem migration. Ressalvas declaradas: a automação prova **qual voz**, **qual texto** e **que o `start` do navegador aconteceu**, mas não o som audível (**P-01**) |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "speakPortuguese resolveSpeechVoice SuperAgentAssistant resolveSpokenSheetReference scoreSpokenToken runSuperAgentQuestion answerSheetCost"` | **117 símbolos em 5 arquivos** e o caminho de chamada `SuperAgentAssistant → runSuperAgentQuestion → runSheetCost → answerSheetCost`; *blast radius*: `speakPortuguese` **3 chamadores** (todos em `SuperAgentAssistant.tsx`) com testes em `superAgentVoice.test.mjs`, `resolveSpeechVoice` **3 chamadores** (internos) com testes, `answerSheetCost`/`scoreSpokenToken` 1 chamador cada (o índice não liga o teste porque a cobertura entra por `runSuperAgentQuestion`) |
| Indicador de atualização | Fonte **relida do disco nesta consulta** (índice atualizado; sem pendência de `codegraph sync`) |
| Leitura direta (complemento) | `lib/superAgentVoice.ts` (resolução de voz, dreno, vigias, `prepareSuperAgentSpeechText`), `lib/superAgentDemo.ts` (`scoreSpokenToken`, `spokenSheetSegments`, `resolveSpokenSheetReference`, `answerSheetCost`), `components/super-agent/SuperAgentAssistant.tsx` (assinatura de `voiceschanged`, `data-super-agent-voice-quality`), `tests/*.mjs`, `package.json` |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| Frontend | Next.js 14 em dev, `http://localhost:8090` (nginx `gpros_grafica_dev_nginx` → container `gpros_grafica_dev_frontend`) |
| API | Laravel em `http://localhost:8090/api/v1` — usada **apenas** por `GET` (e o `POST /auth/login` da tela) |
| Banco | MySQL `gpros_grafica_dev_mysql` — **nenhuma escrita** (`INSERT`/`UPDATE`/`DELETE`): a rodada é só de leitura |
| Empresa / usuário | GPROS Gráfica (Teste) · login **real** pela tela `/login` (credenciais fora do repositório, em `~/.config/gpros-grafica-core/core-credentials.json`) |
| Navegador | Google Chrome headless via CDP, viewport **1600 × 1000**, `deviceScaleFactor 1`, Node 22.22.3 |
| Voz | `speechSynthesis` do Chrome de automação: **19 vozes**, **10** com tag `pt-BR`; voz escolhida na rodada: **`Luciana` (pt-BR, local)** |
| Síntese na automação | `SpeechSynthesisUtterance` real com `volume = 0` (o Chromium emite `start` sem tocar áudio no dispositivo; nesta máquina **não** veio `end` — ver R-02) |
| Rota da prova | `/fichas-tecnicas` — página com entrada do agente no cabeçalho e na própria página |
| Rede | Nenhum mock: **30 requisições** registradas, **1** método não seguro (`POST /auth/login`) |

---

## 1. Defeitos relatados

| # | Relato | Como aparecia |
|---|---|---|
| **D-01** | “A voz fala em inglês.” | A resposta era exibida em português, mas o áudio saía na voz padrão do sistema (en-US). Em algumas sequências a fala **não começava** e o painel ficava em “Respondendo” até o usuário fechar |
| **D-02** | “Eu falo o código e ele não acha.” | Ditando `lmu` (LUM) ou `mll` (transcrição errada de “lum”), a resposta virava “mais de uma ficha poderia ser a certa” com as três fichas da série `HML-R13F42-*` — ou “não encontrei”. O custo do LUM nunca aparecia |

## 2. Causa-raiz (com sonda)

### 2.1 D-01 — voz resolvida uma vez, cedo demais, e fila presa

| Constatação | Evidência |
|---|---|
| No macOS o Chrome entrega `getVoices()` **vazio** na primeira leitura e só anuncia as vozes em `voiceschanged` | `probe-voices.log`: `firstReadCount: 0` · `total: 19` · `currentVoice: Google português do Brasil (pt-BR)` |
| A utterance era criada **sem voz** (`voiceAtStart: null`), então o Chrome usa a voz padrão do sistema, em inglês | `probe-voices.log`: `sequence[0..2].voiceAtStart = null` e `langAtStart = null` |
| `cancel()` + `speak()` no mesmo ciclo deixava a utterance **aceita, sem `start` e sem erro** | `probe-voices.log`: `sequence[2].started = false`, `error: null`, `speakingAfter: true` |
| O objeto de voz antigo continua aceito; o problema é **não ter voz nenhuma** no momento da fala | `probe-voices.log`: `staleAccepted.sameObjectAsFresh = true` |
| O painel consultava a disponibilidade de voz **uma vez**, na montagem, e não assinava `voiceschanged` | `probe-voices.log` (`firstReadCount: 0` contra `total: 19`): qualquer leitura feita nesse instante dava “sem voz portuguesa” mesmo com **10** vozes `pt-BR` disponíveis |

**Conclusão:** o defeito não era “falta de voz no sistema”; era **resolver a voz uma única vez, antes de a lista existir**, e **não ter vigia** para o caso de o Chrome aceitar a fala sem começar.

### 2.2 D-02 — trecho compartilhado tratado como se fosse distintivo

| Constatação | Evidência |
|---|---|
| O backend procura o termo como **substring** do código/nome: `lum` acha o LUM, mas `lmu` e `mll` — exatamente o que a transcrição entrega — devolvem zero | `probe-literal-search.log`: `q=lmu 200 total 0` · `q=mll 200 total 0` · `q=lum 200 total 1 HML04B-LUM-407447` |
| Logo, quem repara o que foi ditado é o cliente — e ele precisa saber **qual trecho identifica uma ficha** | `resolveSpokenSheetReference` (`lib/superAgentDemo.ts`) |
| `hml` aparece em **4** fichas, `407447` em **5**, `r13f42` em **4** | `probe-shared-segments.log`: `hml → 4` · `407447 → 5` · `r13f42 → 4` |
| `mll` está a **1 edição** de `hml` (typo, 0,90) e `lmu` tem cobertura de letras com `hml` (similar, 0,60) | `scoreSpokenToken`: `spokenTokenDistance ≤ 1` → `typo`; `spokenLetterCoverage ≥ 0,6` → `similar` |
| A regra antiga aceitava esses trechos na 1ª passada → `mll`/`lmu` casavam com `hml` nas fichas da série e a resposta virava lista de desambiguação | **relato de campo D-02** (lista das fichas `HML-R13F42-*` em vez do custo do LUM) + `probe-literal-search.log` (`lmu`/`mll` = 0 no backend) |

**Conclusão:** um trecho presente em mais de uma ficha **não identifica nenhuma delas**. Sem essa regra, a distância de uma letra (`mll`→`hml`) vencia o trecho distintivo (`lum`) e a pergunta morria numa lista inútil.

---

## 3. Correções

### 3.1 `lib/superAgentVoice.ts` (1.080 linhas) — a fala em pt-BR de ponta a ponta

| Peça | O que faz | Por que resolve o D-01 |
|---|---|---|
| `resolveSpeechVoice(timeoutMs = SUPER_AGENT_VOICE_WAIT_MS = 2500)` | Lê `getVoices()` agora; se a lista estiver **vazia** ou **sem voz portuguesa**, espera `voiceschanged` (até 2,5 s) e relê. A voz lembrada da fala anterior só é reusada se ainda existir | a voz deixa de ser escolhida “cedo demais”: ela é resolvida **no momento de falar** |
| `speechLangForVoice` + `SUPER_AGENT_SPEECH_LANG = 'pt-BR'` | A utterance **nunca** declara outro idioma: sem voz → `pt-BR`; voz `pt-PT` → a tag da própria voz | o Chrome não cai na voz padrão do sistema, em inglês |
| `releaseSpeechSynthesis` + `waitForSpeechSilence(…)` + `SUPER_AGENT_SPEECH_DRAIN_MS = 600` | `cancel()`, `resume()` se ficou `paused`, e espera a fila esvaziar **antes** do próximo `speak()` | mata a fila travada (`cancel()` + `speak()` no mesmo ciclo) |
| `runSpeechAttempt` | Vigia de início (`SUPER_AGENT_SPEECH_START_TIMEOUT_MS = 1600`), vigia de fim (`SUPER_AGENT_SPEECH_END_GUARD_MIN_MS = 4000` + 110 ms/caractere) e **uma** nova tentativa | utterance aceita e nunca iniciada deixa de travar o painel |
| `speechGeneration` (token) | Uma fala nova invalida a anterior; a antiga **não** reporta nada à interface | interromper e perguntar de novo não deixa áudio nem estado órfão |
| `SUPER_AGENT_SPEECH_TIMEOUT_MESSAGE` / `SUPER_AGENT_SPEECH_ERROR_MESSAGE` | Erro **honesto** no painel quando a síntese falha de fato | nunca mais “Respondendo” eterno |
| `describeVoiceAvailability` | Usa a **mesma** resolução (espera `voiceschanged`) e devolve a qualidade da voz | o rótulo “sem voz” deixou de aparecer com as vozes a caminho |
| `scorePortugueseVoice` / `pickPortugueseVoice` / `classifyVoiceQuality` | Ranking que evita voz de novidade e prefere voz brasileira nomeada (`Luciana`) | peça herdada do GRAF-IA-DEMO-04: agora recebe a lista certa |
| `prepareSuperAgentSpeechText` | Dinheiro por extenso, código sem hífen, unidade sem símbolo, travessão em vírgula | é o texto que vai ao alto-falante (o da tela não muda) |


### 3.2 `lib/superAgentDemo.ts` (1.283 linhas) — trecho compartilhado não identifica ficha

| Peça | O que faz | Por que resolve o D-02 |
|---|---|---|
| `spokenSheetSegments` | Trechos que identificam uma ficha: pedaços do código + palavras do nome (≥ 3 letras, sem palavras vazias; trecho final ≥ 2) | base do reparo |
| **`segmentFrequency` + `isSharedSegment`** (novo) | Conta em quantas fichas **ativas** cada trecho aparece | separa o que **identifica** do que é **ruído de série** (`hml`, `407447`, `r13f42`) |
| **`rankSheets(false)` → `rankSheets(true)`** (novo) | 1ª passada: trecho compartilhado só vale em casamento **exato**. Se nada distintivo servir, a 2ª passada aceita os compartilhados — e aí a resposta correta é **perguntar qual ficha** | `mll`/`lmu` deixam de casar com `hml` e chegam ao trecho `lum` |
| `scoreSpokenToken` (inalterado) | Recusa token sem letra e **número puro** (`/^\d+$/`) | `555999` continua pedindo o código: nada de chute |
| `answerSheetCost` com `interpretation` | A interpretação é falada **antes** do número e citada no rodapé de origem | quem ouve sabe que `mll` virou `HML04B-LUM-407447` |

### 3.3 `components/super-agent/SuperAgentAssistant.tsx` (491 linhas)

| Peça | Efeito |
|---|---|
| Assinatura de `voiceschanged` (enquanto não houver voz portuguesa) | o painel reconsulta a disponibilidade quando as vozes chegam → rótulo real (`Voz: Luciana (pt-BR)`) |
| `data-super-agent-voice-quality` / `data-super-agent-voice` / `data-super-agent-voice-notice` / `data-super-agent-speech-error` | o estado da voz fica **observável** para a automação (foi o que permitiu provar “voz brasileira escolhida” sem ouvir) |
| `speechSeqRef` + cancelamento no desmonte | fala antiga não altera o estado da conversa; fechar o painel **cala** o áudio |

Nada disso toca API, contrato, banco, motor de custo ou dado. Nenhuma dependência nova.

---

## 4. Testes unitários (Node puro, sem dependência nova)

`npm run test:super-agent` → `node --test tests/superAgentDemo.test.mjs tests/superAgentVoice.test.mjs`

| Arquivo | Testes | Foco |
|---|---|---|
| `tests/superAgentVoice.test.mjs` | **32/32** | sequência de fala: voz resolvida com lista vazia primeiro, espera de `voiceschanged`, dreno antes do `speak()`, token de geração, vigia de início + **uma** retentativa, erro honesto, `pt-PT`/sem voz/número puro no texto falado |
| `tests/superAgentDemo.test.mjs` | **32/32** | roteamento e reparo: catálogo **real** (8 fichas ativas) com `mll` → LUM ×2 lotes, `lmu` → LUM ×3 lotes e `r13f42` → pergunta de desambiguação; `555999` não reparado; dinheiro/unidade no texto falado |
| **Total** | **64/64** | `# fail 0` · `# cancelled 0` · `# skipped 0` |

---

## 5. Prova em navegador real — `gpros-ia-demo-04a-qa.mjs`

Chrome headless por CDP, login **real** pela tela, viewport 1600 × 1000, `Fetch`/`Runtime`/`Network` instrumentados. A **expectativa é derivada da API real** na largada da rodada (token, total de fichas ativas, ficha/versão do LUM, custos de 3 e 2 lotes, material ACM e busca literal de `lmu`/`mll`/`555999`), não escrita à mão:

```
[expectativa] ativas 8 | LUM 32 HML04B-LUM-407447 versão 37 | custo 3 200 R$ 1.369,68 | custo 2 200 R$ 913,12
[expectativa] busca literal: lmu = 0 | mll = 0
```

| Verificação | Asserções | O que prova |
|---|---|---|
| **V1** primeira fala em pt-BR | 9 | Painel aberto pela entrada real; Chrome expõe **10 vozes `pt-BR`**; painel anuncia qualidade `preferred` e rótulo `Voz: Luciana (pt-BR)`; pergunta respondida pela **API real**; utterance com **`lang: pt-BR`** e **voz resolvida antes de falar** (`Luciana`, `pt-BR` — antes era `null`); **`start` real** do navegador; painel volta a `ready` sozinho; nenhum erro de síntese |
| **V2** lista de vozes vazia na 1ª leitura | 6 | Com `getVoices()` devolvendo **vazio** em **2** leituras e o roteiro só liberando `voiceschanged` **1,6 s** depois: o produto **esperou** (`armedAt` → `releasedAt` = **2021 ms**) e falou **1 ms** depois da liberação, ainda com **voz brasileira** (`Luciana`, `pt-BR`), `lang: pt-BR` e `start` real |
| **V3** cancelar e perguntar de novo | 8 | “Parar leitura” devolve o painel a `ready`; `speechSynthesis.cancel()` chamado; a nova fala sai **648 ms** depois do último cancelamento (**≥ dreno de 600 ms**), com `start` real e voz/lang preservados |
| **V4** `lmu` chega ao LUM | 7 | API real: `/technical-sheets?q=lmu` = **0**; a busca foi feita **pelo painel**; a resposta **começa** anunciando `Interpretei "lmu" como HML04B-LUM-407447`; custo do motor real para **3 lotes** = **R$ 1.369,68**; rodapé cita a interpretação; a **fala** também começa pela interpretação, em `pt-BR`, com `start` |
| **V5** `mll` chega ao LUM e número puro não é reparado | 5 | API real: `q=mll` = **0**; `mll` é interpretado como `HML04B-LUM-407447` (**não** como o prefixo `hml`); custo de **2 lotes** = **R$ 913,12**; `q=555999` = 0 e o assistente devolve `not_found` (“Diga o código ou o nome do produto.”) |
| **R1** rodada só de leitura | 5 | Única requisição não segura: `POST /api/v1/auth/login`; `consoleErrors = 0`; `apiErrors = 0`; erros de síntese apenas `interrupted` (cancelamentos **pedidos pelo roteiro**); painel termina em `ready` |
| **Total** | **40/40** | **6/6** verificações · exit 0 em **três rodadas idênticas** (`04a-qa-run.log`, `04a-qa-run2.log`, `04a-qa-run3.log`) |

Números da rodada (`ia-demo-04a-qa.json`): `requests: 30` · `writes: 1` (só o login) · `consoleErrors: []` · `apiErrors: []` · `speech: 7 utterances, 7 started, 0 ended, 13 cancels, 24 reads` · `voice: 10 vozes pt-BR, escolhida Luciana (preferred)` · `totals: 6/6 checagens, 40/40 asserções`.

Capturas: `01-primeira-fala-ptbr.png`, `02-vozes-tardias.png`, `03-cancelar-e-falar.png`, `04-lmu-interpretado.png`, `05-mll-interpretado.png`, `06-rodada-final.png`.

> **Nota de evidência:** `06-rodada-final.png` é o **mesmo quadro** de `05-mll-interpretado.png` (byte a byte): o roteiro captura a 06 logo em seguida, e a R1 não altera a tela. Está mantida para registrar o fim da rodada na ordem em que o script executa; as capturas de **estados distintos** são 01–05, e cada uma corresponde a uma verificação (V1–V5).

---

## 6. Sonda de catálogo — `probe-shared-segments.mjs`

Mesmo caminho do painel (`runSuperAgentQuestion`), porém direto na API real: `POST /auth/login` + **apenas `GET`**. Refaz 8 frases ditadas e imprime os trechos compartilhados (`probe-shared-segments.log`).

| Frase ditada | Resultado | Custo |
|---|---|---|
| `custo de 3 lotes da ficha lmu` | `answered` · **Interpretei "lmu" como HML04B-LUM-407447** | 3 lotes · **R$ 1.369,68** (R$ 456,56/lote) |
| `custo de 2 lotes da ficha mll` | `answered` · **Interpretei "mll" como HML04B-LUM-407447** | 2 lotes · **R$ 913,12** |
| `quanto custa 1 lote da ficha lum` | `answered` (busca literal acerta) | 1 lote · **R$ 456,56** |
| `custo de 2 lotes da ficha r13f42` | `needs_refinement` — **4** fichas, “Qual delas você quer?” | — (não chuta) |
| `custo de 2 lotes da ficha mob` | `answered` (literal) | 2 lotes · **R$ 901,40** |
| `quanto custa 1 lote da ficha acm` | `answered` — o `q=acm` devolve **5** fichas; o painel escolheu o **HML04B-ACM-407447** pelos trechos | 1 lote · **R$ 302,78** |
| `quanto custa 3 m² de placa ACM` | `answered` — material **HML04B-ACM** | **R$ 187,45 por Metro quadrado (m²)** |
| `quanto custa 2 lotes da ficha 555999` | `not_found` | — (número puro não é reparado) |

Trechos compartilhados medidos no acervo real (9 fichas): `407447` e `hml04b` em **5**; `hml`, `r13` e `r13f42` em **4**; `custo`, `etapa` e `recursos` em **2**. Nenhum deles pode decidir uma ficha na 1ª passada — é exatamente a regra nova.

A busca do backend é por **substring** e às vezes devolve vizinhança: `q=acm` devolveu **5** fichas (`MOA`, `MOB`, `MOC`, `MOD` e o próprio `ACM`), `q=mob` devolveu **1**, e `q=LUM 407447` — duas palavras — devolveu **0**. Ou seja, a busca sozinha não decide: no caso do ACM ela trouxe quatro fichas erradas junto (e uma delas é rascunho). Quem decide é a pontuação dos trechos, e o painel chegou ao ACM correto (`#31`) mesmo com a busca “suja”.

---

## 7. Limitações e riscos declarados

| # | Limitação | O que isso significa | Mitigação |
|---|---|---|---|
| **R-01** | A automação **não ouve** | O roteiro prova `lang: pt-BR`, a voz resolvida (`Luciana`, tag `pt-BR`), o **`start` real** do navegador e o texto preparado — não o som no alto-falante | Homologação auditiva manual (**P-01**, Anexo C) |
| **R-02** | Neste Chrome de automação o `end` **não foi emitido** (0 `end` em 7 utterances) | O painel voltou a “pronto” pelo **vigia de fim** (4 s + 110 ms/caractere), que é justamente um dos anteparos da correção. Em navegador com dispositivo de áudio o caminho normal é o `end` | Declarado; o vigia é determinístico e não deixa o painel preso |
| **R-03** | A lista de vozes do Chrome de automação tem **19** vozes (10 `pt-BR`), e não a mesma lista do navegador do Gerente | A voz escolhida aqui (`Luciana`) pode não ser a mesma na máquina do usuário; o **ranking** é determinístico sobre o que existir | O critério é “melhor voz `pt-BR` disponível”, nunca “a primeira da lista” |
| **R-04** | O **reconhecimento** de voz (microfone) não é automatizável | `lmu`/`mll` entram no roteiro como **texto transcrito**, que é exatamente o que o painel consome; a etapa Web Speech API não é coberta por teste | Transcrições reais do usuário viraram casos do catálogo real (V4/V5 + 3 testes unitários) |
| **R-05** | Não há runner de teste de frontend no pipeline | A suíte da voz/agente roda por `npm run test:super-agent` (`node --test`) | Mesma pendência das fases anteriores (F3-R02 etc.) |
| **R-06** | A regra de trecho compartilhado depende do **acervo ativo do momento** | Um trecho único hoje pode ficar compartilhado quando outra ficha nascer; e ficha inativa não entra na conta | O cálculo é **por pergunta** (sem cache), com fallback declarado para a 2ª passada |
| **R-07** | A demonstração continua sendo **demonstração** | Nenhum número é inventado, mas o escopo é o de GRAF-IA-DEMO (fichas ativas, custo por lote, custo de material) | Fora do escopo responde “não tenho esse dado no sistema” |

---

## 8. Pendências

| # | Pendência | Dono | Observação |
|---|---|---|---|
| **P-01** | Homologação **auditiva** (5 passos do Anexo C, 3 perguntas, com som ligado) | Gerente / produto | Único item que a automação não cobre |
| **P-02** | Levar `npm run test:super-agent` para o pipeline | Engenharia | Hoje roda só manualmente |
| **P-03** | Confirmar em máquina com áudio que o `end` fecha a fala (sem depender do vigia) | Engenharia | Observação de R-02 |
| **P-04** | Cobrir a transcrição do microfone (Web Speech API) quando houver ambiente com permissão de áudio | Engenharia | R-04 |

---

## 9. Veredito

**CONCLUÍDO.** Os dois defeitos relatados deixaram de existir no observável:

- **D-01** — a fala é resolvida **no momento de falar** (esperando `voiceschanged` quando a lista chega vazia), sempre com voz `pt-BR` e `lang: pt-BR`; a fila é drenada antes de cada `speak()`, há vigias de início/fim com **uma** retentativa e, se ainda falhar, o painel recebe **erro honesto** — nunca mais inglês silencioso nem “Respondendo” eterno. Na rodada: `Voz: Luciana (pt-BR)`, `quality: preferred`, **7 utterances / 7 `start`**, e o caso “lista vazia primeiro” falou **1 ms** depois do `voiceschanged`.
- **D-02** — trecho presente em **mais de uma** ficha não identifica nenhuma na 1ª passada: `lmu` e `mll` chegam ao **LUM** anunciando a interpretação, com o custo do motor real (R$ 1.369,68 para 3 lotes; R$ 913,12 para 2 lotes), enquanto `r13f42` continua virando **pergunta** e `555999` continua **pedindo o código** — nada de chute.

Números: **6/6 verificações**, **40/40 asserções**, **64/64** testes unitários, **0** escritas de negócio, **0** erros de API, **0** erros de console; `next build` exit 0 (49 rotas). Prova em **três rodadas idênticas** (exit 0), além da sonda de catálogo com a API real.

**STOP aguardando homologação do Gerente.** Sem commit, sem push, sem deploy, sem migration, sem alteração de dado.


---

## Anexo A — Rastreio defeito → correção → evidência

| Requisito | Correção | Evidência |
|---|---|---|
| Falar **sempre** em português do Brasil | `resolveSpeechVoice` + `speechLangForVoice` + espera de `voiceschanged` | V1 (`pt-BR`, `Luciana`, `start`), V2 (`emptyReads`, espera de 2021 ms), `probe-voices.log` |
| Não ficar preso em “Respondendo” | dreno (`600 ms`) + vigia de início (`1600 ms`) + **uma** retentativa + erro honesto | V2/V3 (`start` real), teste “utterance aceita e nunca iniciada é retentada uma vez e depois avisa o painel” |
| Interromper e falar de novo | `releaseSpeechSynthesis` (`cancel` + `resume`) | V3 (dreno **648 ms** ≥ 600 ms, `start` real, voz preservada) |
| Painel não mentir sobre a voz | assinatura de `voiceschanged` + `describeVoiceAvailability` | V1 (`quality: preferred`, rótulo `Voz: Luciana (pt-BR)`) |
| `lmu` chegar ao LUM | regra de trecho compartilhado (1ª passada sem compartilhados) | V4 + `probe-shared-segments.log` + teste do catálogo real |
| `mll` chegar ao LUM | idem (o typo `mll`→`hml` deixa de vencer o trecho `lum`) | V5 + sonda + teste do catálogo real |
| Não inventar ficha | `scoreSpokenToken` recusa número puro; `r13f42` continua pergunta | V5 (`555999` → `not_found`), sonda (`r13f42` → 4 fichas) |
| Interpretação anunciada (texto **e** fala) | `answerSheetCost` com `interpretation` | V4 (“começa anunciando a interpretação” + fala em `pt-BR`) |
| Nada escrito no negócio | roteiro só faz `POST /auth/login` | R1 (`writes` = 1 login, `consoleErrors = 0`, `apiErrors = 0`) |

## Anexo B — Dados reais da rodada

| Item | Valor |
|---|---|
| Fichas | **9** no acervo · **8** ativas |
| Ficha/custo do LUM | id **32** · `HML04B-LUM-407447` · versão ativa **37** (nº 1) · lote base `1 unit` |
| Custo do LUM (motor real) | 3 lotes → **R$ 1.369,68** (R$ 456,56/lote) · 2 lotes → **R$ 913,12** · 1 lote → **R$ 456,56** · `setup_batches = 3` |
| Ficha/custo do ACM | id **31** · `HML04B-ACM-407447` · versão **36** · 1 lote → **R$ 302,78** · `square_meter` |
| Sonda do motor (`probe-cost-engine.log`) | ficha 32 → versão ativa **37**; ficha 31 → versão ativa **36**; `setup_batches` = **3** para `quantity=3` e **1** para `quantity=1` (é a origem das parcelas de preparação por lote no valor) |
| Material ACM | id **3** · `HML04B-ACM` · `Placa ACM 3mm (04.B)` · `R$ 187,45` por `Metro quadrado (m²)` |
| Ficha MOB (R13F42) | id **182** · versão **212** · 2 lotes → **R$ 901,40** |
| Vozes do Chrome de automação | **19** no total · **10** `pt-BR` · escolhida: **`Luciana`** (local) |
| Requisições observadas em tela | **30** na rodada inteira; a R1 prova que **a única não segura** é `POST /api/v1/auth/login` (todo o resto é `GET`); as de negócio são as da demonstração — busca de fichas (`/technical-sheets?q=…`, incl. `q=lmu&per_page=100`), ficha (`/technical-sheets/32`), custo (`/technical-sheets/32/versions/37/cost`) e materiais |

## Anexo C — Roteiro de homologação manual (auditiva)

Com som ligado, em `/fichas-tecnicas`, abrindo o Super Agente (cabeçalho ou página):

| # | Ação | Esperado |
|---|---|---|
| 1 | Perguntar **“Quanto custa 3 lotes da ficha LUM?”** | Voz **brasileira** (não inglesa), lendo exatamente: “A ficha **HML04B LUM 407447**, versão 1, custa **mil trezentos e sessenta e nove reais e sessenta e oito centavos** para 3 lotes, **quatrocentos e cinquenta e seis reais e cinquenta e seis centavos** por lote.” (texto falado conferido com `prepareSuperAgentSpeechText`); painel volta a “pronto” |
| 2 | **Ditar** (microfone) **“custo de 2 lotes da ficha lum”** — a transcrição costuma sair `lmu`/`mll` — ou digitar **`mll`** | Se a transcrição vier `lmu`/`mll`, a resposta **começa** por “**Interpretei `lmu`/`mll` como HML04B-LUM-407447** (Letreiro luminoso em LED 407447)” e informa **R$ 913,12**; se vier `lum`, responde o **mesmo valor** sem anunciar interpretação. Em nenhum caso aparece a lista das fichas `HML-R13F42-*` |
| 3 | Perguntar **“Quanto custa 3 m² de placa ACM?”** | “Placa ACM 3mm está a **cento e oitenta e sete reais e quarenta e cinco centavos** por **Metro quadrado**” (o `(04.B)` e o símbolo `m²` saem do texto falado, permanecem na tela) |
| 4 | Durante a fala do item 1, clicar em **“Parar leitura”** e repetir a pergunta | A fala para; a nova começa (não fica presa) e continua em voz brasileira |
| 5 | Fechar o painel durante uma fala | O áudio **cala** e, ao reabrir, não há fala pendente |

Se algum item falhar, o painel é a evidência: `Voz: …`, “Parar leitura”, aviso de voz e mensagem de erro de síntese aparecem no próprio cartão do assistente.


