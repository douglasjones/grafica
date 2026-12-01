# GRAF-IA-DEMO-02 — ASSISTENTE DE VOZ DETERMINÍSTICO NO PAINEL DO SUPER AGENTE

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-IA-DEMO-02** — assistente que **ouve, entende e responde em voz alta** sobre dados reais do produto, no painel do Super Agente já existente |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | **Somente leitura no negócio**: o assistente consome apenas `GET`s dos serviços existentes. Sem IA generativa, sem LLM, sem provedor externo, sem chave, sem migration, sem alteração de contrato de API |
| Entregável | 5 arquivos de produto + 1 teste unitário + 1 script `package.json` + este relatório + roteiro CDP, JSON/sumário e 9 capturas em `docs/reports/evidence/GRAF-IA-DEMO-02/` |
| Resultado | **10/10 verificações e 80/80 asserções aprovadas** em navegador real (1600 × 1000), em **três rodadas idênticas** (exit 0); **24/24** testes unitários; `tsc --noEmit` exit 0; `next build` exit 0 (49 rotas) |
| Veredito | **CONCLUÍDO** — aprovado tecnicamente; **STOP aguardando homologação do Gerente**. Sem commit, sem push, sem deploy. Ressalvas declaradas: captura real de microfone (**P-01**) e rótulo “Em breve” no gatilho do cabeçalho (**A-01/P-05**) |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "runSuperAgentQuestion SuperAgentDemoDeps SuperAgentReply resolveSuperAgentQuery SuperAgentAssistant speakPortuguese createSpeechRecognition describeVoiceAvailability"` | **85 símbolos em 3 arquivos** (`lib/superAgentDemo.ts`, `lib/superAgentVoice.ts`, `components/super-agent/SuperAgentAssistant.tsx`) e o caminho de chamada `SuperAgentAssistant → runSuperAgentQuestion → resolveSuperAgentQuery`; *blast radius*: `runSuperAgentQuestion` 3 chamadores + teste, `SuperAgentDemoDeps` 4, `SuperAgentReply` 16, `SuperAgentReplyStatus` 4 (o aviso “no covering tests” do índice é heurístico — `frontend/tests/superAgentDemo.test.mjs` cobre o núcleo com 24 testes) |
| Indicador de atualização | Fonte relida do disco nesta chamada (**índice atualizado**, sem pendência de `codegraph sync`) |
| Leitura direta (complemento) | `lib/superAgentDemo.ts` (contrato de deps, intenções, limites, formatadores, `runSuperAgentQuestion`), `lib/superAgentVoice.ts` (idioma, reconhecedor, síntese, escolha de voz), `SuperAgentAssistant.tsx` (estado, `deps` reais, markup acessível), `SuperAgentPanel.tsx` (selo `Demonstração` e montagem do assistente) |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| Frontend | Next.js em dev, `http://localhost:8090` (nginx `gpros_grafica_dev_nginx` → Next dev) |
| Banco | MySQL `gpros_grafica_dev_mysql`, base `gpros_grafica_dev` — usado **apenas** através da API (nenhum `SELECT` no roteiro) |
| Empresa / usuário | GPROS Gráfica (Teste) · login **real** pela tela `/login` (token em `localStorage.gpros_token`) |
| Navegador | Chrome headless via CDP, viewport **1600 × 1000**, `deviceScaleFactor 1`, Node 22.22.3 |
| Voz | Web Speech API do próprio Chrome: `SpeechRecognition`/`webkitSpeechRecognition` + `speechSynthesis` com voz **pt-BR** (`Eddy (Portuguese (Brazil))`) |
| Rede | Nenhum mock de API: as 24 chamadas registradas na rodada foram reais; o único método não seguro é o `POST /auth/login` da tela |

### 0.3 Artefatos da rodada

| Arquivo | Papel |
|---|---|
| `evidence/GRAF-IA-DEMO-02/gpros-ia-demo-02-qa.mjs` | Roteiro CDP (login real) com 10 verificações; **a expectativa de cada pergunta é calculada no próprio roteiro a partir das respostas reais da API** (formatadores pt-BR próprios, sem importar o código do produto) |
| `evidence/GRAF-IA-DEMO-02/ia-demo-02-qa.json` | Resultado consolidado (10 verificações, 80 asserções, expectativas derivadas, contadores, capturas) |
| `evidence/GRAF-IA-DEMO-02/ia-demo-02-qa-summary.txt` | Sumário legível da mesma rodada |
| `evidence/GRAF-IA-DEMO-02/01-…` a `09-…png` | 9 capturas: painel aberto, Q1, Q2, Q4, ambiguidade, não encontrado, guardas locais, leitura interrompida, microfone |

---

## 1. Escopo entregue

| # | Item | Situação |
|---|---|---|
| 1 | Perguntar **por texto** dentro do painel do Super Agente e receber resposta com dado real | ✅ V2/V3/V4 |
| 2 | Perguntar **por voz** (reconhecimento do navegador em pt-BR) e ter a pergunta transcrita no campo | ✅ V9 (caminho de erro/recovery; áudio real não é capturável em headless — §7.1) |
| 3 | **Ouvir** a resposta em voz alta em pt-BR, com botão para interromper | ✅ V8 |
| 4 | **Q1** — quais fichas técnicas estão ativas (total + três primeiros códigos) | ✅ V2 |
| 5 | **Q2** — custo estimado de uma ficha por lote, com quantidade dita em voz alta | ✅ V3 |
| 6 | **Q4** — custo de referência de um material (ACM), por unidade de referência | ✅ V4 |
| 7 | Ambiguidade **não escolhe sozinha**: pede refinamento citando até três candidatos | ✅ V5 |
| 8 | Termo inexistente e pergunta fora do escopo recebem **recusa honesta**, sem inventar número | ✅ V6/V7 |
| 9 | Nenhuma pergunta do assistente gera escrita, migration ou chamada a serviço externo | ✅ V10 |
| 10 | Painel continua declarando o que é: **Demonstração** (sem prometer IA generativa) | ✅ V1 |

---

## 2. O que foi construído

| Arquivo | Linhas | Papel |
|---|---|---|
| `frontend/lib/superAgentDemo.ts` | 912 | **Núcleo determinístico**: contrato `SuperAgentDemoDeps` (só `GET`), roteador de intenções (`resolveSuperAgentQuery`), leitura de quantidade/unidade, ranking e desambiguação, construtores de resposta (lista, custo de ficha, custo de material, ambiguidade, não encontrado, sem termo, fora de faixa, erro) e o ponto de entrada `runSuperAgentQuestion` |
| `frontend/lib/superAgentVoice.ts` | 401 | Camada de voz: disponibilidade (`recognition`/`synthesis`/`secureContext`/voz pt), reconhecedor **abortável** em `pt-BR`, tradução de `SpeechRecognitionErrorCode` para frase em português, escolha de voz (pt-BR → pt → local) e `speakPortuguese` com *handle* de cancelamento |
| `frontend/components/super-agent/SuperAgentAssistant.tsx` | 445 | Interface do assistente: log da conversa, campo de pergunta, microfone, botão “Parar leitura”, estado (`ready`/`listening`/`querying`/`responding`), avisos honestos de indisponibilidade e ligação das `deps` aos serviços reais |
| `frontend/components/super-agent/SuperAgentPanel.tsx` | 215 | Passa a montar o assistente (`<SuperAgentAssistant />`, linha 195) mantendo o selo **`Demonstração`** (`PANEL_BADGE_LABEL`, linha 25) e o texto de escopo do painel |
| `frontend/components/super-agent/SuperAgent.module.css` | 636 | Estilos do assistente (log com `white-space: pre-line`, linha 301; microfone, selos de estado, exemplos, avisos) |
| `frontend/tests/superAgentDemo.test.mjs` | 394 | 24 testes de unidade do núcleo (intenção, quantidade, ranking, textos, erros) |
| `frontend/package.json` | — | Script `test:super-agent` (linha 10) para rodar o teste acima |

Nenhum outro arquivo de produto foi tocado. Não há dependência nova: a voz é API do navegador e o HTTP usa o `axios` já existente (`services/api.ts`, mesmo token e mesmo tratamento de 401).

### 2.1 Fluxo de uma pergunta

```
Painel (SuperAgentPanel)
  └─ SuperAgentAssistant  ── texto ou voz (SpeechRecognition, pt-BR)
        └─ runSuperAgentQuestion(texto, deps)            ← lib/superAgentDemo.ts:884
              ├─ resolveSuperAgentQuery(texto)            ← intenção + termo + quantidade
              ├─ guardas locais (fora de escopo / faixa / sem termo) → 0 requisição
              └─ deps.*  (technicalSheetService / materialService — só GET)
                    └─ resposta { text, speech, status, source, intent }
                          ├─ log na tela  (frase + rodapé de origem)
                          └─ speakPortuguese(speech)      ← voz pt-BR do navegador
```

`runSuperAgentQuestion` **nunca lança**: falha de API vira resposta `status: 'error'` com frase em português (teste 24 da suíte unitária).

---


## 3. Como a pergunta vira resposta

### 3.1 Intenções (roteador determinístico)

Normalização sem acento/minúscula e tokenização alfanumérica (`normalizeSuperAgentText`, `tokenizeSuperAgentText`), depois regras de palavra-chave em `resolveSuperAgentQuery` (`lib/superAgentDemo.ts:356-396`):

| Condição | Intenção | Exemplo que cai aqui |
|---|---|---|
| “ficha(s)” **e** (“custo/custa/preço/valor” **ou** unidade dita: lote/tiragem/milheiro) | `sheets.cost` | “Qual o custo de **3 lotes** da ficha LUM?” |
| “material/placa/papel/adesivo/lona/vinil/led/insumo” **e** custo | `materials.cost` | “Quanto custa o metro quadrado da **placa ACM**?” |
| “ficha(s)” **e** (“quais/listar/mostrar…” **ou** “ativa(s)”) | `sheets.list` | “**Quais fichas técnicas estão ativas**?” |
| nenhuma das combinações | `unknown` | “Qual a previsão do tempo?” |

### 3.2 Quantidade

- Aceita algarismo (`3`) e palavra (`três`, `dois`… `dez`); ausência → **1**.
- Faixa aceita: **1 a 99** (`SUPER_AGENT_MAX_QUANTITY`, linha 150). Fora da faixa → pedido de repetição, **sem** chamar a API.
- Um número **logo depois** de “ficha” é identificador de ficha (`ficha 32`), não quantidade.
- Unidade dita (`lote`/`tiragem`/`milheiro`) é reconhecida e ecoada; o cálculo usa o lote base declarado pela versão.

### 3.3 Escolha da ficha/material (ranking e ambiguidade)

`scoreSuperAgentCandidate` + `rankSuperAgentCandidates` pontuam correspondência de código e nome; `pickUnambiguousSuperAgentMatch` só devolve um item quando há **um melhor colocado inequívoco**. Havendo mais de um candidato com o mesmo peso, a resposta é `needs_refinement`, cita no máximo **três** (`SUPER_AGENT_MAX_MATCHES`, linha 147) e pergunta qual — o assistente **nunca** escolhe sozinho.

### 3.4 Respostas e guardas locais (texto real, provado na rodada)

| Situação | `status` | Texto |
|---|---|---|
| Fora do escopo | `unsupported` | “Não tenho esse dado no sistema. Posso mostrar as fichas técnicas ativas, o custo de uma ficha por lote e o custo de um material.” (`SUPER_AGENT_OUT_OF_SCOPE_MESSAGE`, linha 143) |
| Quantidade fora da faixa | `needs_refinement` | “Consigo calcular de 1 a 99 lotes por pergunta. Quantos lotes você quer?” |
| Custo de ficha sem termo | `needs_refinement` | “Qual ficha você quer consultar? Diga o código ou o nome do produto, como LUM.” |
| Termo sem resultado | `not_found` | “Não encontrei ficha técnica para "ZZZNAOEXISTE". Diga o código ou o nome do produto.” |
| Ambiguidade | `needs_refinement` | “Encontrei 5 fichas para "407447": … Qual delas você quer?” |
| Resposta com dado | `answered` | frase com o número **e** rodapé de origem (`source`) |
| Falha de API | `error` | frase em português explicando o que aconteceu |

### 3.5 Consultas reais (todas `GET`, nenhuma escrita)

| Intenção | Serviço | Endpoint |
|---|---|---|
| `sheets.list` | `technicalSheetService.list` | `GET /technical-sheets?status=active&per_page=100` |
| `sheets.cost` (busca) | `technicalSheetService.list` | `GET /technical-sheets?q=<termo>&per_page=100` |
| `sheets.cost` (detalhe) | `technicalSheetService.find` | `GET /technical-sheets/{id}` |
| `sheets.cost` (custo) | `technicalSheetService.cost` | `GET /technical-sheets/{id}/versions/{versionId}/cost?quantity=N` |
| `materials.cost` | `materialService.list` | `GET /materials?search=<termo>&per_page=50` |

O custo usa **estritamente** a versão com `status === 'active'` no detalhe da ficha; quando não existe versão ativa, a resposta explica isso em vez de calcular.

---

## 4. Voz: o que é do navegador, o que é do produto

| Peça | Origem | Detalhe no código |
|---|---|---|
| Reconhecimento (fala → texto) | `SpeechRecognition`/`webkitSpeechRecognition` | `lang = 'pt-BR'`, `continuous = false`, `interimResults = false` (`lib/superAgentVoice.ts:165-167`); uma fala por vez e **abortável** (`abort()` no *handle*, linhas 229-233) |
| Síntese (texto → fala) | `speechSynthesis` + `SpeechSynthesisUtterance` | `utterance.lang = 'pt-BR'`, `rate = 1`, `pitch = 1`, `volume = 1` (linhas 343-346); voz escolhida por preferência **pt-BR → voz local pt → primeira voz pt** (`pickPortugueseVoice`, linhas 300-313) |
| Interrupção | `cancelSpeech` + sequência de fala no componente | o botão “Parar leitura” (`data-super-agent-stop-speech`) cancela e devolve o estado `ready`; cada pergunta nova invalida callbacks atrasados (`speechSeqRef`) |
| Indisponibilidade | `describeVoiceAvailability` | painel mostra aviso quando falta `secureContext`, reconhecimento ou síntese, e o campo de texto continua funcionando |
| Erros do reconhecedor | `describeSpeechErrorCode` | código (`not-allowed`, `no-speech`, `aborted`, `language-not-supported`…) → frase em português, com convite a digitar |
| Fechar o painel | desmontagem do componente | `recognitionRef.current?.abort()` e `speechRef.current?.cancel()` no retorno do efeito (linhas 134-140) — nada fica ouvindo depois |

Nada de áudio é gravado, enviado ou persistido: o microfone alimenta apenas o campo de texto e a conversa vive no estado do componente.

---


## 5. Homologação em navegador real

Rodada: `node docs/reports/evidence/GRAF-IA-DEMO-02/gpros-ia-demo-02-qa.mjs` → **exit 0** (capturado em shell), painel aberto em `/fichas-tecnicas`, login real pela tela (8 815 ms, incluindo a compilação da rota em dev). Rodada **repetida três vezes** na mesma sessão de trabalho — `2026-10-27T14:05:19Z` (login 7 808 ms), `14:13:45Z` (7 994 ms) e `14:14:42Z` (8 815 ms) — com resultado **idêntico** em todas (10/10 · 80/80 · 24 chamadas). O JSON e o sumário do diretório de evidências correspondem à última rodada.

**Resultado: 10/10 verificações · 80/80 asserções · 24 chamadas de API · 0 erros de API · 0 erros de console · 1 método não seguro (o `POST /auth/login` da tela).** Somatório de asserções por verificação: V1 15 · V2 9 · V3 8 · V4 8 · V5 7 · V6 5 · V7 6 · V8 7 · V9 7 · V10 8 = **80**.

### 5.1 V1 — entrada global abre o painel declarado (15 asserções)

| Asserção | Obtido |
|---|---|
| entrada global no cabeçalho / painel montado | `[data-super-agent-entry="global"]` → `data-super-agent-overlay` + assistente + 3 exemplos (`openAttempts = 1`) |
| rótulo do gatilho | “Super Agente” + **“Em breve”** — rótulo legado do cabeçalho, **fora do escopo autorizado** desta fase (o código o documenta em `SuperAgentPanel.tsx:18-24`); registrado como achado **A-01 / P-05** |
| modo e título | `global` · “Super Agente” |
| selo | `DEMONSTRAÇÃO` (uppercase é só `text-transform`) |
| contexto exibido | `Global · /fichas-tecnicas` |
| lead do painel | “Eu falo e ouço em português do Brasil e respondo com os dados do próprio sistema: …” |
| saudação do assistente | “Pergunte em voz alta ou por texto. Sei listar as fichas técnicas ativas, calcular o custo de uma ficha por lote e informar o custo de um material.” |
| três exemplos | “Quais fichas técnicas estão ativas?” · “Qual o custo de 3 lotes da ficha LUM?” · “Quanto custa o metro quadrado da placa ACM?” |
| voz | reconhecimento `true`, síntese `true`, microfone habilitado, **sem** aviso de indisponibilidade |
| acessibilidade | nota “Consultas somente leitura” e foco já dentro do painel |

### 5.2 V2 — Q1 pelo botão de exemplo (9 asserções)

| Item | Obtido |
|---|---|
| Expectativa derivada da API | `GET /technical-sheets?status=active&per_page=100` → **8** fichas |
| Resposta exibida | “São 8 fichas técnicas ativas. As três primeiras são HML-R13F42-MOA, HML-R13F42-MOB e HML-R13F42-MOC.” |
| Intenção / situação | `sheets.list` / `answered` |
| Rodapé de origem | `GET /technical-sheets?status=active&per_page=100 · 8 registro(s)` |
| Fala | texto **idêntico** ao exibido, `lang = pt-BR`, voz `Eddy (Portuguese (Brazil))` |
| Chamadas | exatamente **1**, só de leitura: `/technical-sheets?status=active&per_page=100` |
| Campo | limpo e liberado após responder |

### 5.3 V3 — Q2 por texto: custo de 3 lotes da ficha LUM (8 asserções)

| Item | Obtido |
|---|---|
| Expectativa derivada da API | busca `q=LUM` → ficha **32** `HML04B-LUM-407447`; versão ativa **37** (nº 1); `GET …/cost?quantity=3` → **200** |
| Totais reais do motor | materiais `468.1800`, tempo `721.5000`, preparação `180.0000` (etapa `180.0000`, recursos `0.0000`), terceiros `0.0000`, **total `1369.6800`**, unitário `456.560000` |
| Resposta exibida | “A ficha HML04B-LUM-407447, versão 1, custa **R$ 1.369,68** para 3 lotes — **R$ 456,56** por lote.” |
| Rodapé de origem | `ficha 32 · versão 37 (nº 1) · Q=3 · lote base 1 unit` |
| Intenção / situação | `sheets.cost` / `answered` · fala idêntica em pt-BR |
| Chamadas | **3**, só de leitura: `/technical-sheets?q=LUM&per_page=100`, `/technical-sheets/32`, `/technical-sheets/32/versions/37/cost?quantity=3` |

### 5.4 V4 — Q4 por texto: custo do material ACM (8 asserções)

| Item | Obtido |
|---|---|
| Expectativa derivada da API | `GET /materials?search=ACM` → material **3** `HML04B-ACM`, `reference_cost` `187.4500` |
| Resposta exibida | “Placa ACM 3mm (04.B) está a **R$ 187,45** por Metro quadrado (m²).” |
| Rodapé de origem | `material 3 · HML04B-ACM` |
| Intenção / situação | `materials.cost` / `answered` · fala idêntica em pt-BR |
| Chamadas | **1**, `/materials?search=ACM&per_page=50` (nenhuma ficha foi tocada) |

### 5.5 V5 — ambiguidade pede refinamento (7 asserções)

| Item | Obtido |
|---|---|
| Busca real por `407447` | **5** fichas: `HML04B-DIG-407447`, `HML04B-407447`, `HML04B-ADE-407447`, `HML04B-ACM-407447`, `HML04B-LUM-407447` |
| Resposta exibida | “Encontrei 5 fichas para "407447": HML04B-DIG-407447 (Impressao digital — cartao de visita 4/4 407447), HML04B-407447 (Ficha homologacao 04.B 407447) e HML04B-ADE-407447 (Adesivacao veicular completa 407447). Qual delas você quer?” — **três** candidatos, nenhum escolhido |
| Situação | `needs_refinement` |
| Rodapé | `GET /technical-sheets?q=407447 · 5 resultado(s)` |
| Chamadas | **1** busca; **nenhuma** consulta de custo |

### 5.6 V6 — termo inexistente com recusa honesta (5 asserções)

| Item | Obtido |
|---|---|
| Resposta exibida | “Não encontrei ficha técnica para "ZZZNAOEXISTE". Diga o código ou o nome do produto.” |
| Situação / rodapé | `not_found` · `GET /technical-sheets?q=ZZZNAOEXISTE · 0 resultado(s)` |
| Chamadas | **1** busca; **nenhuma** de custo — nenhum número inventado |

---


### 5.7 V7 — guardas locais sem tocar na API (6 asserções)

| Pergunta | Resposta | Requisições |
|---|---|---|
| “Qual a cotação do dólar hoje?” | “Não tenho esse dado no sistema. Posso mostrar as fichas técnicas ativas, o custo de uma ficha por lote e o custo de um material.” (`unsupported`, `intent=unknown`, **sem** rodapé de origem) | 0 |
| “Qual o custo de 100 lotes da ficha LUM?” | “Consigo calcular de 1 a 99 lotes por pergunta. Quantos lotes você quer?” | 0 |
| “Qual o custo da ficha?” | “Qual ficha você quer consultar? Diga o código ou o nome do produto, como LUM.” | 0 |

### 5.8 V8 — voz pt-BR e leitura interrompível (7 asserções)

| Item | Obtido |
|---|---|
| Falas de Q1, Q2 e Q4 | registradas por instrumentação de `speechSynthesis.speak` (texto, `lang`, voz) |
| Fidelidade | o que é falado é **idêntico** ao que é exibido nas três respostas |
| Idioma | `pt-BR` nas três |
| Durante a fala | estado `responding` (“Respondendo em voz alta…”) com botão “Parar leitura” visível |
| Ao parar | estado volta a `ready`; `speechSynthesis.cancel` contabilizado (**17 → 19**) |
| Erros de síntese | nenhum |

### 5.9 V9 — microfone não trava o assistente (7 asserções)

| Item | Obtido |
|---|---|
| Botão do microfone | habilitado antes do clique |
| Clique | resolve em **aviso honesto** (ambiente headless sem permissão de áudio): “O navegador bloqueou o microfone. Autorize o acesso ao microfone e tente de novo, ou digite a pergunta.” |
| Estado final | `ready` (nunca preso em “Ouvindo…”), rótulo do botão de volta a “Falar a pergunta” |
| Chamadas | **0** enquanto o microfone está em jogo |
| Continuidade | a pergunta seguinte, por texto, respondeu normalmente (“Qual ficha você quer consultar? …”) |

### 5.10 V10 — higiene da rodada (8 asserções)

| Item | Obtido |
|---|---|
| Painel | fechado pelo botão de fechar; assistente e overlay desmontados; nada fica ouvindo |
| Métodos não seguros | **1**, exatamente o `POST /api/v1/auth/login` da tela (`otherUnsafe = []`) |
| Erros de API | **0** em 24 chamadas |
| Erros de console | **0** |
| Chamadas fora do sistema | nenhuma (todas em `/api/v1`) |
| Origens de recurso | `http://localhost:8090`, `https://fonts.googleapis.com`, `https://fonts.gstatic.com` — as duas últimas são as **fontes web já usadas pelo layout**, não do assistente; nenhuma origem de terceiros fora dessa allowlist |

### 5.11 Como a expectativa foi calculada (independência da prova)

O roteiro **não importa** `lib/superAgentDemo.ts`. Para cada pergunta ele: (1) chama a API real com `fetch` + token do `localStorage`; (2) monta a frase esperada com formatadores pt-BR próprios (`Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 })` e `style: 'currency'`); (3) compara **string a string** com o que a tela exibiu. Assim, uma eventual regressão de formatação no produto (troca de vírgula por ponto, arredondamento indevido, casa a mais) aparece como falha — não como “resultado esperado” copiado do próprio código.

O roteiro também falha se aparecer **qualquer** requisição não-`GET/HEAD/OPTIONS` em `/api/` além de um único `POST /auth/login`.

---

## 6. Testes automatizados e verificação estática

| Verificação | Comando | Resultado |
|---|---|---|
| Núcleo determinístico | `npm run test:super-agent` (em `frontend/`) | **24 testes / 24 aprovados**, 0 falhas (`node --test`) |
| Tipos | `npx tsc --noEmit` | **exit 0**, sem diagnóstico (log de 0 linhas; `TSC_EXIT=0`) |
| Build de produção | `npm run build` | **exit 0** — `Compiled successfully`, **49 rotas**; `/fichas-tecnicas` 9.91 kB / 144 kB First Load JS, `/fichas-tecnicas/[id]` 26.7 kB / 180 kB (`/tmp/gpros-ia-demo-02-build.log`) |
| Sintaxe do roteiro | `node --check …/gpros-ia-demo-02-qa.mjs` | OK |

**Lint:** o frontend tem `eslint` 8.57.0 e `eslint-config-next` 14.2.3 instalados, mas **nenhum arquivo de configuração** (`find` por `.eslintrc*`/`eslint.config.*` e por `eslintConfig` no `package.json` retorna vazio). Rodar `next lint` abriria o assistente interativo de configuração — por isso a verificação estática desta entrega é `tsc --noEmit` + `next build` (que também type-checa), e não lint. Registrado como **P-02**.

Os 24 testes cobrem: reconhecimento das três intenções e do fora de escopo; quantidade por algarismo e por palavra, de 1 a 99 e fora da faixa; “ficha 32” não virar quantidade; unidade dita; ranking/desambiguação (empate → `needs_refinement` com no máximo três); textos das respostas (lista, custo de ficha com unitário e lote base, custo de material com unidade); não encontrado; erro de API → `status: 'error'` sem lançar.

---


## 7. Limitações e riscos (declarados, não escondidos)

| # | Limitação / risco | Impacto | Mitigação atual |
|---|---|---|---|
| R-01 | **Microfone real não é verificável em headless.** A rodada automatizada prova apenas o caminho de indisponibilidade (aviso honesto, estado volta a `ready`, 0 requisições). Capturar áudio de um microfone físico exige sessão interativa | A transcrição de fala real (fala → texto) fica sem prova automatizada nesta rodada | Validação **manual** pendente (P-01) em Chrome/Edge com microfone; o produto não mascara a falha, e o texto continua funcionando |
| R-02 | Reconhecimento e síntese são **Web Speech API** (Chrome/Edge; Safari usa `webkitSpeechRecognition`; Firefox não reconhece) | Em navegador sem suporte, ouvir/falar não existe | `describeVoiceAvailability` detecta e o painel avisa; o campo de texto permanece o caminho garantido |
| R-03 | Acurácia da transcrição depende de ruído, sotaque e microfone | Pergunta transcrita errada | O assistente nunca “adivinha”: fora de escopo/sem termo vira pergunta de refinamento, sem número |
| R-04 | **Não é IA generativa.** São três perguntas (Q1/Q2/Q4) respondidas por regra determinística | Perguntas fora do escopo recebem recusa explícita | O painel mantém o selo **Demonstração** e a saudação declara exatamente o que ele sabe fazer |
| R-05 | Exibição arredonda para 2 casas (R$); o unitário vem da API com 4–6 casas | Diferença de centavos entre o texto falado e o número bruto | O cálculo é **da API**, nunca do assistente; o total e o unitário vêm do mesmo payload (V3 confere os dois) |
| R-06 | O layout já carrega **Google Fonts** | Aparece como origem externa na rede | Não é do assistente; a asserção de origens usa allowlist e uma segunda asserção proíbe qualquer terceiro fora dela |
| R-07 | O diálogo **não é persistido** (por decisão de escopo) | Recarregar a página apaga a conversa | Intencional: demonstração sem gravar dado de usuário |
| R-08 | Pronúncia depende de voz pt-BR instalada no sistema | Pode sair com sotaque | `speakPortuguese` prefere pt-BR → qualquer pt → voz local; nesta máquina a voz usada foi `Eddy (Portuguese (Brazil))` |
| R-09 | O assistente usa o cliente autenticado já existente (mesmo token, mesmo interceptor de 401) | Sessão expirada se comporta como no resto do produto | Comportamento herdado, não novo; falha vira resposta `error` em português |
| R-10 | **Achado A-01 (nomenclatura):** o gatilho do cabeçalho ainda exibe **“Em breve”** (`SUPER_AGENT_STATUS_LABEL`), embora o painel já responda | Incoerência visível: o rótulo promete “em breve” algo que funciona | O gatilho está **fora do escopo autorizado** desta fase (documentado em `SuperAgentPanel.tsx:18-24`); o painel declara `Demonstração`. Decisão de troca do rótulo fica como **P-05** |

## 8. Pendências

| # | Pendência | Bloqueia entrega? | Encaminhamento |
|---|---|---|---|
| P-01 | **Validação manual de voz real** (falar “qual o custo de 3 lotes da ficha LUM” e ouvir a resposta) em navegador com microfone | Não | Executar na homologação do Gerente; anotar transcrição obtida |
| P-02 | Repositório **sem configuração de ESLint** no frontend | Não | Decisão de infraestrutura; a verificação estática da entrega é `tsc --noEmit` + `next build` |
| P-03 | Rodada executada em **dev** (primeira compilação da rota infla tempos; ≈8 s até o painel nas três rodadas) | Não | Medir em build de produção quando houver ambiente de homologação |
| P-04 | Perguntas além de Q1/Q2/Q4 (ex.: custo de material **dentro** de uma ficha, comparação entre fichas) | Não (fora do escopo declarado) | Recebem recusa honesta; ampliação é nova spec, não ajuste desta |
| P-05 | Rótulo **“Em breve”** no gatilho do cabeçalho (achado **A-01**) | Não | Aguarda decisão do Gerente: trocar por “Demonstração”/“Beta” ou remover o selo — mudança de uma linha, mas fora do escopo autorizado desta fase |

## 9. Veredito

**CONCLUÍDO.** O assistente de voz determinístico do painel do Super Agente responde Q1, Q2 e Q4 com dados reais do sistema, fala em pt-BR, interrompe sob comando, não escolhe sozinho em ambiguidade, não inventa número, não escreve nada e não chama serviço externo — provado em navegador real (10/10 verificações, 80/80 asserções, 24 chamadas de API, 0 erros de API, 0 erros de console, 1 único `POST` que é o login da tela) e em teste automatizado (24/24), com `tsc --noEmit` e `next build` limpos.

Única lacuna de prova declarada: **captura de áudio real de microfone** (R-01/P-01), impossível em sessão headless — a rodada cobre o caminho de erro e a continuidade por texto, e a validação manual está encaminhada.

Achado de apresentação **fora do escopo desta fase**, registrado para decisão: o gatilho do cabeçalho ainda diz **“Em breve”** (A-01/P-05), enquanto o painel se anuncia como **Demonstração** e responde de verdade.

**STOP para homologação do Gerente.** Nenhum commit, push, deploy ou migration nesta rodada; a única mudança de estado do ambiente foram as requisições `GET` e o `POST /auth/login` da própria rodada.

---

### Anexo A — Rastreio requisito → evidência

| Requisito da tarefa | Evidência |
|---|---|
| Painel do Super Agente existente, declarado como demonstração | V1 (§5.1) |
| Q1 — fichas técnicas ativas | V2 (§5.2) |
| Q2 — custo de uma ficha por lote, com quantidade | V3 (§5.3) |
| Q4 — custo de material | V4 (§5.4) |
| Pergunta ambígua não escolhe sozinha | V5 (§5.5) |
| Sem invenção de número | V6 + V7 (§5.6, §5.7) |
| Resposta falada em pt-BR, interrompível | V8 (§5.8) |
| Microfone sem travar o assistente | V9 (§5.9) |
| Somente leitura, sem terceiros, sem erro | V10 (§5.10) + `test:super-agent` (24/24) |

