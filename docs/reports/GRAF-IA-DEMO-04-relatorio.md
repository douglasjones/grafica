# GRAF-IA-DEMO-04 — FALA NATURAL DO SUPER AGENTE E RÓTULO “DEMONSTRAÇÃO”

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-IA-DEMO-04** — a voz do Super Agente passa a soar como português de gente: **escolha da melhor voz** (não a primeira da lista) e **texto preparado para ser falado** (dinheiro por extenso, código sem “traço”, unidade sem símbolo). O texto **exibido** não muda |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | **Somente apresentação no cliente**: nenhuma mudança de API, de contrato, de banco, de migration, de motor de custo ou de dado. A voz continua sendo a `speechSynthesis` do próprio navegador — sem TTS externo, sem LLM, sem chave, sem dependência nova |
| Entregável | 3 arquivos de produto (`lib/superAgentVoice.ts` novo, `lib/superAgent.ts`, `components/super-agent/SuperAgentAssistant.tsx`) + 1 comentário de rastreio em `SuperAgentPanel.tsx` + 1 arquivo de teste + este relatório + roteiro CDP, JSON, 2 logs e 8 capturas em `docs/reports/evidence/GRAF-IA-DEMO-04/` |
| Resultado | **9/9 verificações e 88/88 asserções aprovadas** em navegador real (1600 × 1000), em **duas rodadas idênticas** (exit 0); **45/45** testes unitários; **prova diferencial** produto × roteiro com **0 divergências** (10 textos + 12 valores); `tsc --noEmit` exit 0; `next build` exit 0 (**49 rotas**) |
| Veredito | **CONCLUÍDO** — aprovado tecnicamente; **STOP aguardando homologação do Gerente**. Sem commit, sem push, sem deploy. Ressalvas declaradas: conferência **auditiva** manual (**P-01**) e lista de vozes simulada no Chrome de automação (**P-03**) |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "pickPortugueseVoice scorePortugueseVoice prepareSuperAgentSpeechText speakPortuguese SUPER_AGENT_STATUS_LABEL SuperAgentAssistant"` | **49 símbolos em 5 arquivos** e o caminho de chamada `SuperAgentAssistant → speakPortuguese → pickPortugueseVoice → scorePortugueseVoice`; *blast radius*: `speakPortuguese` 2 chamadores, `pickPortugueseVoice` 3, `scorePortugueseVoice` 2, `SUPER_AGENT_STATUS_LABEL` 2 (ambos em `SuperAgentTrigger.tsx`); testes associados pelo índice: `frontend/tests/superAgentVoice.test.mjs` |
| Indicador de atualização | Fonte relida do disco nesta consulta (**índice atualizado**, sem pendência de `codegraph sync`) |
| Leitura direta (complemento) | `frontend/lib/superAgentVoice.ts` (ranking, conversores, regras de preparação, `speakPortuguese`), `frontend/lib/superAgent.ts` (rótulo), `frontend/components/super-agent/SuperAgentAssistant.tsx` (estado e prontidão sem síntese), `SuperAgentPanel.tsx`/`SuperAgentTrigger.tsx` (selo), `SuperAgent.module.css` (`.badge` com `text-transform: uppercase`) |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| Frontend | Next.js 14 em dev, `http://localhost:8090` (nginx `gpros_grafica_dev_nginx` → container `gpros_grafica_dev_frontend`) |
| API | Laravel em `http://localhost:8090/api/v1` — usada **apenas** por `GET` (e o `POST /auth/login` da tela) |
| Banco | MySQL `gpros_grafica_dev_mysql` — **não** tocado pelo roteiro (nenhum `SELECT`, nenhum `UPDATE`) |
| Empresa / usuário | GPROS Gráfica (Teste) · login **real** pela tela `/login` (credenciais fora do repositório, em `~/.config/gpros-grafica-core/core-credentials.json`) |
| Navegador | Google Chrome headless via CDP, viewport **1600 × 1000**, `deviceScaleFactor 1`, Node 22.22.3 |
| Voz | `speechSynthesis` do Chrome desta máquina (**208 vozes** expostas); voz escolhida na rodada: **`Luciana` (pt-BR, local)** |
| Rota da prova | `/fichas-tecnicas` — página em que o cabeçalho **e** a própria página têm entrada do agente |
| Rede | Nenhum mock: **20 requisições** registradas, **1** método não seguro (`POST /auth/login`), **0** escritas inesperadas, **0** erros de API, **0** erros de console |

### 0.3 Artefatos da rodada

| Arquivo | Papel |
|---|---|
| `evidence/GRAF-IA-DEMO-04/gpros-ia-demo-04-qa.mjs` (1.580 linhas) | Roteiro CDP (driver próprio, login real) com 9 verificações; **a expectativa de cada resposta é derivada do payload real da API** e o **texto falado esperado é calculado no próprio roteiro** aplicando as seis regras de apresentação — nada é importado do módulo do produto |
| `evidence/GRAF-IA-DEMO-04/ia-demo-04-qa.json` | Resultado consolidado (verificações, asserções, ranking de vozes, textos exibido/falado, contadores de API, capturas) |
| `evidence/GRAF-IA-DEMO-04/r13d04-qa-run.log` | Log da 1ª rodada aprovada (expectativas, textos exibido/falado, vereditos, total) |
| `evidence/GRAF-IA-DEMO-04/r13d04-qa-run2.log` | Log da 2ª rodada aprovada (mesmo resultado, exit 0) |
| `evidence/GRAF-IA-DEMO-04/01-entrada-demonstracao.png` … `08-painel-reaberto.png` | 8 capturas: entrada com o selo novo, painel com a voz escolhida, Q1, Q2, Q4, “Parar leitura”, painel fechado durante a fala, painel reaberto |

---

## 1. Escopo entregue

| # | Item | Situação |
|---|---|---|
| 1 | A voz escolhida é a **melhor disponível**, não a primeira `pt-BR` da lista do navegador | ✅ V2 (10 asserções) |
| 2 | Voz de **novidade** do macOS (`Eddy`, `Flo`, …) **nunca** é escolhida enquanto houver voz de qualidade | ✅ V2 + V3/V4/V5 (voz de cada fala conferida) |
| 3 | `pt-PT` entra como **última opção**, nunca como `null` nem vencendo `pt-BR` | ✅ V2 (`Joana` 5 pontos × `Luciana` 155) |
| 4 | **Dinheiro por extenso** na fala (`R$ 1.369,68` → “mil trezentos e sessenta e nove reais e sessenta e oito centavos”) | ✅ V4/V5 |
| 5 | **Código sem “traço”** na fala (`HML04B-LUM-407447` → “HML04B LUM 407447”) | ✅ V3/V4 |
| 6 | **Unidade sem símbolo** (`(m²)` sai; a palavra “Metro quadrado” já aparece antes) | ✅ V5 |
| 7 | **Travessão vira vírgula** (pausa curta, sem “traço” falado) | ✅ V4 |
| 8 | **Texto exibido permanece intacto**: a tela continua com `R$ 1.369,68` e com o código original | ✅ V3/V4/V5 (asserção que exige o token original no texto da tela) |
| 9 | “Parar leitura” interrompe a fala e devolve o painel a “Pronto para ouvir” | ✅ V6 (5 asserções) |
| 10 | Fechar o painel durante a fala **cancela o áudio** (nada continua falando sozinho) | ✅ V7 (4 asserções) |
| 11 | Reabrir o painel volta ao estado inicial, **sem fala pendente** | ✅ V8 (5 asserções) |
| 12 | A entrada do agente anuncia **“Demonstração”** (era “Em breve”), nas duas origens, e o rótulo antigo não existe mais na tela | ✅ V1 (9 asserções) |
| 13 | Rodada **somente leitura**: só o login usou método não seguro | ✅ R1 (5 asserções) |

---


## 2. O que foi construído

| Arquivo | Linhas | Papel |
|---|---|---|
| `frontend/lib/superAgentVoice.ts` | 727 | Ganhou **ranking de vozes** (`SUPER_AGENT_PREFERRED_VOICES`, `SUPER_AGENT_NOVELTY_VOICES`, `scorePortugueseVoice`, `pickPortugueseVoice`) e a camada de **texto falado** (`numberToPortugueseWords`, `brazilianMoneyInWords`, `prepareSuperAgentSpeechText`), aplicada dentro de `speakPortuguese` (linha 635: `const content = prepareSuperAgentSpeechText(text)`) |
| `frontend/lib/superAgent.ts` | 84 | `SUPER_AGENT_STATUS_LABEL = 'Demonstração'` (linha 28) — antes “Em breve” |
| `frontend/components/super-agent/SuperAgentAssistant.tsx` | 454 | Prontidão imediata quando o navegador **não** tem síntese (`voice?.synthesis === false` → `setState('ready')`, linhas 207-208): sem a mudança o painel ficava em “Respondendo” esperando um áudio que nunca viria |
| `frontend/tests/superAgentVoice.test.mjs` | 298 | **21 testes** de unidade: ranking (7), conversores (3), regras de preparação por caso real (7) e guardas (4) |

Nenhum outro arquivo de produto foi tocado nesta frente — em `SuperAgentPanel.tsx` a mudança é só de **comentário de rastreio** (o painel já usava `Demonstração` desde a DEMO-02; o gatilho é que ainda dizia “Em breve”), e `SuperAgent.module.css`/`SuperAgentPanel.tsx` carregam as alterações das fases DEMO-02/03, não desta. Sem dependência nova: a voz é API do navegador e o HTTP continua no `services/api.ts` já existente. O `package.json` ganhou apenas o script `test:super-agent` (`node --test`), que não adiciona biblioteca alguma.

### 2.1 Voz: ranking em vez de “primeira `pt-BR` da lista”

`scorePortugueseVoice` pontua **somente** voz cujo idioma começa com `pt` (o resto recebe `-Infinity`):

| Critério | Pontos | Motivo |
|---|---|---|
| `pt-BR` exato | **+50** (variante `pt-BR-*`: +40) | o produto fala português do Brasil |
| Nome na lista de preferência | **+100 − posição** | `Luciana` +100, `Google português do Brasil` +99, `Felipe` +98, … |
| Voz de **novidade** (`Eddy`, `Flo`, `Grandma`, `Jester`, …) | **−200** | efeito cômico, impróprio para ler números |
| Voz **local** (`localService`) | **+5** | não depende de rede na demonstração |

`pickPortugueseVoice` percorre as vozes portuguesas com `>` (empate mantém a ordem do navegador) e devolve a de **maior** pontuação. `rate`/`pitch` continuam neutros de propósito: a naturalidade vem da escolha da voz e do texto preparado, não de mexer na prosódia.

**Ranking real da rodada** (`ia-demo-04-qa.json → voice`):

| # | Voz | Idioma | Local | Pontos |
|---|---|---|---|---|
| 1 | **Luciana** | pt-BR | sim | **155** |
| 2 | Google português do Brasil | pt-BR | não | 149 |
| 3 | Joana (×2) | pt-PT | sim | 5 |
| 5 | Eddy, Flo, Grandma, Grandpa, Reed, Rocko, Sandy, Shelley | pt-BR | sim | −145 |

O critério **antigo** (“primeira `pt-BR` da lista”) escolheria **`Eddy`** — o painel diria “Voz: Eddy (pt-BR)”. O painel de hoje diz **`Voz: Luciana (pt-BR)`**, e o roteiro confere essa etiqueta **e** a voz de cada `speak()` (V2/V3/V4/V5).


### 2.2 Texto falado: seis regras de apresentação

`prepareSuperAgentSpeechText(text)` recebe o texto **já formatado para a tela** e devolve o que vai ao alto-falante. As regras são todas de apresentação e estão documentadas no próprio módulo (linhas 569-582):

| # | Regra | Regex | Exemplo real da rodada |
|---|---|---|---|
| 1 | Dinheiro **por extenso** (elimina `R$`, ponto de milhar e vírgula decimal) | `/R\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/g` | `R$ 1.369,68` → `mil trezentos e sessenta e nove reais e sessenta e oito centavos` |
| 2 | Hífen de **código** vira espaço (só quando o token tem letra **e** número) | `/\p{L}\p{N}+(?:-[\p{L}\p{N}]+)+/gu` | `HML04B-LUM-407447` → `HML04B LUM 407447` |
| 3 | Ponto de **milhar** fora de dinheiro sai | `/(?<![\p{L}\p{N}.,])\d{1,3}(?:\.\d{3})+(?:,\d+)?(?![\p{L}\p{N}])/gu` | `1.000` → `1000` |
| 4 | **Aspas** saem (só delimitavam o termo digitado) | `/[“”"]/g` | `a ficha "LUM"` → `a ficha LUM` |
| 5 | **Parêntese curto** de abreviação sai (a palavra já aparece antes) | `/\s*\([^()]{1,6}\)/g` | `Metro quadrado (m²)` → `Metro quadrado` |
| 6 | **Travessão** vira vírgula (pausa curta) | `/\s*[—–]\s*/g` | `3 lotes — R$ 456,56` → `3 lotes, quatrocentos e cinquenta e seis reais…` |

Depois das regras o texto é normalizado (`\s+` → espaço, espaço antes de pontuação removido, pontuação duplicada colapsada). A função é **idempotente** (provado em teste) e devolve `''` para texto vazio — `''` nunca vira fala.

Os conversores são próprios: `numberToPortugueseWords` cobre até **999.999.999.999** (acima disso devolve o número e deixa o navegador decidir — **P-04**); `brazilianMoneyInWords` cuida de singular/plural (`1 real` / `2 reais`, `1 centavo` / `2 centavos`) e do `de` em milhão/bilhão (`um milhão de reais`, mas `mil e duzentos reais`).

**Antes e depois, na rodada real:**

| Pergunta | Texto exibido (não muda) | Texto falado |
|---|---|---|
| Q1 — fichas ativas | São 8 fichas técnicas ativas. As três primeiras são `HML-R13F42-MOA`, `HML-R13F42-MOB` e `HML-R13F42-MOC`. | São 8 fichas técnicas ativas. As três primeiras são HML R13F42 MOA, HML R13F42 MOB e HML R13F42 MOC. |
| Q2 — custo de 3 lotes | A ficha `HML04B-LUM-407447`, versão 1, custa **R$ 1.369,68** para 3 lotes — **R$ 456,56** por lote. | A ficha HML04B LUM 407447, versão 1, custa mil trezentos e sessenta e nove reais e sessenta e oito centavos para 3 lotes, quatrocentos e cinquenta e seis reais e cinquenta e seis centavos por lote. |
| Q4 — material ACM | `Placa ACM 3mm (04.B)` está a **R$ 187,45** por Metro quadrado (m²). | Placa ACM 3mm está a cento e oitenta e sete reais e quarenta e cinco centavos por Metro quadrado. |

Repare em Q4: o `(m²)` sai **e** o `(04.B)` também — é o mesmo parêntese curto, e nos dois casos a voz leria o símbolo em vez da palavra.

### 2.3 Estado do painel quando o navegador não fala

Antes da correção, um navegador sem `speechSynthesis` ficava em “Respondendo em voz alta” para sempre, esperando um `onEnd` que nunca chegaria. Agora a resposta já entra em `ready` quando `availability.synthesis === false`, e o aviso honesto aparece sob o campo (“Este navegador não fala em voz alta; a resposta fica no texto.”). É o mesmo princípio de honestidade da DEMO-02.

### 2.4 Rótulo da entrada

`SUPER_AGENT_STATUS_LABEL` deixou de prometer o futuro (“Em breve”) e passou a declarar o presente: **“Demonstração”**. O rótulo é consumido por `SuperAgentTrigger` no `title` (`Super Agente — Demonstração`) e no selo (`<span class={styles.badge}>`), com `text-transform: uppercase` no CSS — por isso a tela mostra `DEMONSTRAÇÃO` e o texto intrínseco do elemento é `Demonstração`. O roteiro confere **os dois**: o intrínseco (V1) e a caixa alta renderizada (V1), para não passar por acidente de CSS.


---

## 3. Homologação em navegador real

Execução: `node gpros-ia-demo-04-qa.mjs` → **exit 0** em **duas rodadas consecutivas e idênticas** (`9/9 verificações · 88/88 asserções · escritas inesperadas: 0 · erros de API: 0 · erros de console: 0`). Sessão autenticada em **16.341 ms** e **11.477 ms**; `generatedAt` `2026-10-27T15:11:52Z` e `2026-10-27T15:24:02Z`; em ambas a voz do painel foi `Voz: Luciana (pt-BR)` e o `speakCalls`/`cancels` fechou em **4**/**7**.

Toda resposta falada passa pelas **12 asserções comuns** (`spokenAssertions`), cada uma olhando **a fala desta pergunta** (`before`), não “a última”: pergunta no log; resposta concluída com status e origem; painel em “Respondendo em voz alta” com botão de parar; **exatamente uma** fala entregue; voz escolhida = melhor do ranking **e** não é de novidade; idioma `pt-BR`; texto falado = versão preparada do exibido; texto falado **sem** `R$`, milhar com ponto e travessão; texto exibido **preserva o dado original**; valor por extenso presente (quando há dinheiro); sem erro de fala na interface nem no driver. As asserções específicas de cada pergunta entram por cima.

### 3.1 V1 — entrada do agente anuncia “Demonstração” nas duas origens (9 asserções)

| Asserção | Resultado |
|---|---|
| Entrada global presente | `global` |
| Selo (texto intrínseco) é `Demonstração` | `Demonstração` |
| `title` anuncia a demonstração | `Super Agente — Demonstração` |
| Entrada contextual da página presente | `contextual` |
| Selo (texto intrínseco) é `Demonstração` | `Demonstração` |
| `title` anuncia a demonstração | `Super Agente — Demonstração` |
| Selo exibido em caixa alta pelo CSS, mesmo rótulo | `["DEMONSTRAÇÃO","DEMONSTRAÇÃO"]` |
| Nenhum “Em breve” no DOM da tela | `false` |
| Nenhum “Em breve” no texto visível | `false` |

### 3.2 V2 — painel abre com a melhor voz portuguesa, não a primeira da lista (10 asserções)

Painel aberto com campo, **3** exemplos e **1** mensagem; lista expõe as 8 vozes de novidade (`Eddy`, `Flo`, `Grandma`, `Grandpa`, `Reed`, `Rocko`, `Sandy`, `Shelley`); a **primeira `pt-BR` da lista é uma novidade** (critério antigo); a lista simulada põe as novidades na frente e a `pt-PT` (`Joana`) no fim; a melhor voz do ranking é **`pt-BR` de qualidade**; é **voz real do navegador** (fora da lista simulada); o painel anuncia `Voz: Luciana (pt-BR)`; o painel **não** anuncia voz de novidade; navegador reconhecido como apto (sem aviso); **nenhuma fala** disparada antes da primeira pergunta (`speakCalls = 0`).

### 3.3 V3 — “Quais fichas técnicas estão ativas?” (15 asserções)

Resposta chegou; texto exibido traz o **total real** (`8`, derivado de `GET /technical-sheets?status=active&per_page=100`); cita o **código real** da primeira ficha (`HML-R13F42-MOA`); texto falado **sem números crus** (os códigos aparecem sem hífen e sem “traço”); texto exibido **preserva o código original com hífen**; e as 12 comuns.

### 3.4 V4 — “Qual o custo de 3 lotes da ficha LUM?” (18 asserções)

Motor de custo respondeu **200** para a ficha **32**; texto exibido traz o total real (`R$ 1.369,68`, de `totals.total = 1369.6800`); cita quantidade e custo por lote (`R$ 456,56`, de `unit_cost = 456.560000`); fala traz o valor **por extenso** (`mil trezentos e sessenta e nove…`, calculado pelo roteiro a partir do payload); **nenhum** `R$` sobrou na fala; a fala anterior foi **interrompida antes desta** (uma fala por vez); e as 12 comuns.

### 3.5 V5 — “Quanto custa o metro quadrado da placa ACM?” (17 asserções)

Material real encontrado no acervo (`HML04B-ACM`, id 3); texto exibido traz o custo de referência real (`R$ 187,45`, de `reference_cost = 187.4500`); cita a **unidade de cobrança** (`Metro quadrado (m²)`); fala traz `cento e oitenta e sete reais e quarenta e cinco centavos`; fala **sem parêntese de abreviação** (nem `(m²)` nem `(04.B)`); e as 12 comuns.

### 3.6 V6 — “Parar leitura” interrompe a fala e devolve o estado pronto (5 asserções)

Havia fala em curso antes do clique (`responding` + botão visível); o clique em “Parar leitura” devolveu o estado a `ready`; o botão **desapareceu**; a `speechSynthesis` recebeu **cancelamento** (`cancels` cresceu); **nenhuma fala nova** foi criada pelo cancelamento (`speakCalls` inalterado).

### 3.7 V7 — fechar o painel durante a fala cancela o áudio (4 asserções)

Uma pergunta nova voltou a falar com a mesma voz; o painel foi fechado **com `Escape`** (caminho de teclado, não clique); a síntese recebeu **cancelamento** ao fechar; **nenhuma fala nova** foi disparada no fechamento.

### 3.8 V8 — reabrir o painel volta ao estado inicial (5 asserções)

Painel reabriu; estado inicial é `ready`; o log voltou ao **cumprimento** único (`1` mensagem); a voz escolhida continua a melhor do ranking (`Voz: Luciana (pt-BR)`); o rótulo continua `Demonstração` nas duas entradas, sem legado.

### 3.9 R1 — rodada somente leitura (5 asserções)

**20** requisições em `/api/`: **1** método não seguro — `POST /api/v1/auth/login`, no passo `login-1` (a tela); **0** escritas além dele; **0** recusa de fala pela `speechSynthesis` (`speakError` nulo e sem mensagem na interface); **0** respostas 4xx/5xx não previstas; **0** erros de console; e o rótulo legado ausente na tela final.


---

## 4. Como a prova é independente do produto

Esta é a parte que dá valor ao número: **o roteiro não pergunta ao produto o que ele deveria responder**.

| Camada | Como a expectativa nasceu |
|---|---|
| Dados (Q1/Q2/Q4) | O roteiro faz as **próprias** chamadas `GET` antes de abrir o painel: `GET /technical-sheets?status=active&per_page=100` (**8** ativas, 3 primeiros códigos), `GET /technical-sheets/32` + `GET /technical-sheets/32/versions/37/cost` (`totals.total = 1369.6800`, `unit_cost = 456.560000`, `quantity = 3`), `GET /materials?search=…` (`HML04B-ACM`, `reference_cost = 187.4500`, `unit_label = Metro quadrado (m²)`). Nada foi redigitado à mão |
| Texto falado | O roteiro tem **implementação própria** das seis regras (`speakable`/`moneyInWords`/`numberToPortugueseWords` locais) e calcula o texto esperado **a partir do texto exibido**: o produto não é consultado sobre o que deveria falar |
| Voz | O roteiro tem **ranking próprio** (`voiceScore`/`rankPortugueseVoices`) com as mesmas listas declaradas e escolhe quem **deveria** vencer; depois compara com a voz do `speak()` **e** com a etiqueta do painel. Se a melhor voz do ranking fosse frágil (fabricada), o roteiro **aborta com bloqueio ambiental** em vez de passar |
| Rótulo | Espera `Demonstração` (rótulo declarado) **e** verifica que o texto legado (“Em breve”) não existe nem no DOM nem no texto visível |
| Ausência de escrita | Conta **todo** método não seguro em `/api/`, com o `POST /auth/login` da tela como única exceção esperada |

**Prova diferencial (dupla verificação das regras).** Para garantir que as regras do roteiro **não são uma reimplementação diferente** das do produto, foi executada uma sonda local (`/tmp/gpros-voice-diff.mjs`, fora do repositório) que transpila o `superAgentVoice.ts` real com o `typescript` do próprio frontend e compara:

| Comparação | Casos | Divergências |
|---|---|---|
| `prepareSuperAgentSpeechText` (produto) × `speakable` (roteiro) | 10 textos (Q1, Q2, Q4, desambiguação, aspas, parênteses longos, hífen sem dígito, vazio, idempotência, sem nada a preparar) | **0** |
| `brazilianMoneyInWords` (produto) × `moneyInWords` (roteiro) | 12 valores (centavos simples, 1 centavo, 1 real, milhar, milhão com `de`, zero, valor alto) | **0** |

Ou seja: o esperado do roteiro e o que o produto produz **coincidem**, e a coincidência foi medida, não presumida.

---

## 5. Testes automatizados e verificação estática

| Verificação | Comando | Resultado |
|---|---|---|
| Testes de unidade da voz e do painel | `npm run test:super-agent` | **45/45** (`ok 45`, `fail 0`) — 24 de `superAgentDemo.test.mjs` + **21** de `superAgentVoice.test.mjs` |
| Tipagem | `npx tsc --noEmit` | **exit 0** (sem saída) |
| Build de produção | `npm run build` | **exit 0**, `✓ Compiled successfully`, **49 rotas** |
| Sintaxe do roteiro | `node --check gpros-ia-demo-04-qa.mjs` | OK |
| Prova diferencial | `node /tmp/gpros-voice-diff.mjs` | **0 divergências** em 10 textos + 12 valores |

Cobertura dos 21 testes da voz: ranking (7 — “a escolha antiga caía em voz de novidade; a nova escolhe Luciana”, nuvem do Google vence novidades, novidade só como último recurso, `pt-PT` como última opção, sem voz portuguesa devolve `null`, `pt_BR` = `pt-BR`, ordem de preferência, novidade pontua abaixo de qualidade); conversores (3 — cardinais, dinheiro com centavos e singular, texto vazio); preparação por caso real (7 — Q1, Q2, Q4, desambiguação, nada a preparar, hífen sem dígito, idempotência, “nada que a voz leria errado sobra”, “a resposta exibida continua com `R$`”); guardas (4 — o teste do rótulo do gatilho).


---

## 6. Defeitos encontrados e corrigidos nesta rodada

Nenhum deles é regressão de produto: dois são do **próprio roteiro** (a prova estava frágil) e dois são de **ambiente**. Estão registrados porque mudaram o resultado de uma rodada para a seguinte.

| # | Onde | Sintoma | Causa | Correção | Prova |
|---|---|---|---|---|---|
| D-1 | Roteiro (V1/V8) | Selo comparado com `Demonstração` falhava com o valor `DEMONSTRAÇÃO` | `innerText` devolve a caixa **renderizada**; `.badge` tem `text-transform: uppercase` | Leitura do **texto intrínseco** (`textContent`) para o rótulo declarado + asserção própria de que a caixa alta renderizada é o mesmo rótulo (`EXPECTED_STATUS_LABEL.toUpperCase()`, derivado) | V1 9/9, V8 5/5 |
| D-2 | Roteiro (V2) | Asserção exigia que `Joana` **não** estivesse na lista simulada, mas ela é o chamariz `pt-PT` de propósito | Expectativa escrita à mão contra o desenho da simulação | Asserção passou a ser derivada da própria lista: **todas as anteriores são novidade** e **a última não é** | V2 10/10 |
| D-3 | Roteiro (login) | Rodada abortava em “login não concluiu” | Antes da hidratação do React o formulário não intercepta o envio: o Chrome fazia submit **nativo** (`GET /login?email=…`, visível no log do container) e a sessão nunca abria | Espera explícita de hidratação (`__reactProps` no `<form>`) + até **3 tentativas** com recarga | rodada aprovada, `login` 16,3 s |
| D-4 | Ambiente (dev) | Aviso de hidratação com `Em breve` × `Demonstração` na primeira rodada | **Cache SSR** do `next dev` do container, compilado antes da mudança do rótulo — não era divergência de código | `docker restart gpros_grafica_dev_frontend` e recompilação | `grep` no HTML servido: **0** ocorrências; rodada final com **0** erros de console |

Observação de método: **D-1 e D-2 falhavam para o lado seguro** (reprovavam o produto por fragilidade da prova), e **D-3** só apareceu porque a evidência é executada de verdade, com login real, várias vezes — a correção está no roteiro, não no produto.


---

## 7. Limitações e riscos (declarados, não escondidos)

| # | Limitação / risco | Impacto | Mitigação |
|---|---|---|---|
| **P-01** | **Conferência auditiva é manual.** Em headless não há saída de som, e o roteiro mantém `hold` ligado: registra texto e voz e **não** entrega ao alto-falante | O que está provado é o que **seria** falado (texto preparado + voz `Luciana` pt-BR) e todo o ciclo de estado; a **percepção** de naturalidade precisa de ouvido humano | Rodar a demonstração uma vez no Chrome com som e conferir Q1/Q2/Q4 (§2.2 tem os três textos exatos) |
| **P-03** | **Lista de vozes simulada.** O Chrome de automação expõe **208** vozes, mas a ordem do macOS com as novidades na frente foi reproduzida por injeção (8 novidades + `Joana` pt-PT) | Se a melhor voz do ranking fosse **simulada**, a escolha do produto não seria observável (objeto fabricado é recusado por `utterance.voice`) | O roteiro **aborta** nesse caso (bloqueio ambiental) em vez de passar. Nesta máquina `Luciana` é voz **real** do navegador: o vencedor veio fora da lista simulada e V2 confere isso explicitamente |
| **P-04** | `numberToPortugueseWords` cobre até **999.999.999.999**; acima disso o texto falado mantém o número | Nenhum valor do produto chega perto (o maior da rodada é `R$ 1.369,68`) | Declarado no próprio módulo (linha 513); o navegador ainda lê o número, só não por extenso |
| **P-05** | Hífen **sem** dígito não é mexido (`R-05` continua `R-05`) | Poderia ser lido “R traço zero cinco” num texto que citasse código de requisito | Regra deliberada: só código alfanumérico perde o hífen, para não estragar palavra composta |
| **P-06** | Regras são de **apresentação** e valem para o texto do assistente | Um texto novo com formato novo (ex.: porcentagem, data) não é convertido | Conversão limitada ao que as respostas produzem hoje; qualquer formato novo entra por teste (`superAgentVoice.test.mjs`) |

---

## 8. Pendências

| # | Pendência | Dono | Observação |
|---|---|---|---|
| **P-01** | Conferência auditiva da naturalidade (Q1, Q2, Q4) com som ligado | Gerente / produto | Único item que a automação não cobre |
| **P-02** | Não há runner de teste de frontend no pipeline; a suíte da voz roda por `npm run test:super-agent` (`node --test`) | Engenharia | Mesma pendência das fases anteriores (F3-R02 etc.) |
| **P-03** | Simulação da lista de vozes do macOS quando o Chrome de automação não a expõe completa | Engenharia | Já protegida por bloqueio ambiental; declarada para não confundir rodada futura em outra máquina |
| **P-04** | Faixa dos conversores (até 999.999.999.999) | Engenharia | Só relevante se o produto passar a falar valores maiores |

---

## 9. Veredito

**CONCLUÍDO.** A fala do Super Agente deixou de ser “a primeira voz `pt-BR` da lista lendo `R$`, ponto de milhar e traço”:

- a voz escolhida é a **melhor** disponível (`Luciana`, 155 pontos) e **nunca** uma de novidade (`Eddy`, −145) nem `pt-PT` (`Joana`, 5);
- o que vai ao alto-falante é **texto preparado** (dinheiro por extenso, código sem hífen, unidade sem símbolo, travessão em vírgula), com o **texto da tela intacto**;
- interromper, fechar e reabrir o painel têm comportamento determinístico e sem áudio órfão;
- a entrada anuncia **“Demonstração”**, não mais “Em breve”.

Números da rodada: **9/9 verificações**, **88/88 asserções**, **0** escritas, **0** erros de API, **0** erros de console; **45/45** testes; `tsc --noEmit` e `next build` (49 rotas) verdes.

**STOP aguardando homologação do Gerente.** Sem commit, sem push, sem deploy, sem migration, sem alteração de dado.

---

### Anexo A — Rastreio requisito → evidência

| Requisito | Evidência |
|---|---|
| Voz natural (não robótica, não de novidade) | V2 (10 asserções) + voz de **cada** fala em V3/V4/V5 + ranking em `voice` |
| Dinheiro falado por extenso | V4 (`mil trezentos e sessenta e nove reais…`), V5 (`cento e oitenta e sete reais…`) |
| Código sem “traço” | V3 (`HML R13F42 MOA`), V4 (`HML04B LUM 407447`) |
| Unidade sem símbolo | V5 (`por Metro quadrado`) |
| Texto exibido inalterado | V3/V4/V5 (asserção do token original) + teste “a resposta exibida continua com `R$`” |
| Interromper a leitura | V6 |
| Fechar o painel cala o áudio | V7 |
| Reabrir sem fala pendente | V8 |
| Rótulo “Demonstração” | V1 + captura `01-entrada-demonstracao.png` |
| Nada escrito no negócio | R1 + `unexpectedWrites: []` |

### Anexo B — Dados reais da rodada

| Item | Valor |
|---|---|
| Fichas ativas | **8** · `HML-R13F42-MOA`, `HML-R13F42-MOB`, `HML-R13F42-MOC` |
| Ficha do custo | id **32** · `HML04B-LUM-407447` · versão ativa **37** |
| Totais da versão (quantidade 3) | `total 1369.6800` · `unit_cost 456.560000` · `materials 468.1800` · `time 721.5000` · `setup 180.0000` |
| Material do custo unitário | id **3** · `HML04B-ACM` · `Placa ACM 3mm (04.B)` · `reference_cost 187.4500` · `Metro quadrado (m²)` |
| Falas entregues | **4** (`speakCalls`) · **7** cancelamentos |
| Requisições observadas | `GET /auth/me`, `/health`, `/materials`, `/me/modules`, `/technical-sheets`, `/technical-sheets/32`, `/technical-sheets/32/versions/37/cost`, `/technical-sheets/options`, `/technical-sheets/permissions`, `POST /auth/login` |

