# GRAF-IA-DEMO-05 — ROTEIRO DE APRESENTAÇÃO AO INVESTIDOR (9 MINUTOS)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-IA-DEMO-05** — transformar a apresentação do **Agiliza** (problema → solução → demonstração → próximas etapas → fechamento) em um **roteiro executável de 9 minutos**: falas literais, telas, navegação e **quatro perguntas validadas** contra a API real |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) — camada **Super Agente** construída no GRAF-IA-DEMO-01 a **04B** |
| Natureza | **Somente documentação**. Nenhuma alteração de código, de banco, de configuração, de dado ou de dependência. **Sem commit, sem push, sem deploy, sem migration** |
| Entregável | este roteiro + `docs/reports/GRAF-IA-DEMO-05-cartao-apresentacao.md` (resumo de uma folha, para impressão) |
| Base da validação | **GRAF-IA-DEMO-04B** (13/13 verificações, 81/81 testes, `tsc --noEmit` e `next build` exit 0, 0 escritas de negócio) + **15 perguntas executadas na API real em 2026-10-27**, apenas `GET` e o `POST /auth/login` |
| Veredito | **CONCLUÍDO** — roteiro pronto para ensaio e homologação do Gerente. **STOP**, sem commit |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "SuperAgentTrigger SuperAgentPanel SuperAgentAssistant runSuperAgentQuestion resolveSpokenSheetReference scoreSheetTermEvidence"` | Caminho de chamada confirmado: `SuperAgentTrigger` → `SuperAgentPanel` (modal em portal, **1 chamador**) → `SuperAgentAssistant` → `runSuperAgentQuestion` → `runSheetCost` → `scoreSheetTermEvidence`. *Blast radius*: `scoreSheetTermEvidence` **2 chamadores**, com teste em `frontend/tests/superAgentDemo.test.mjs` |
| Ressalva de contagem | o CodeGraph declara “**36 callers**” para `SuperAgentTrigger` (conta referência de import **e** sítio de uso); a **contagem direta** dá **17 telas** — 17 `import SuperAgentTrigger` e 17 usos `<SuperAgentTrigger` em `app/`. O roteiro usa **17** |
| Indicador de atualização | Fonte **relida do disco nesta consulta** — índice atualizado, sem pendência de `codegraph sync` |
| Leitura direta (complemento) | `frontend/components/super-agent/SuperAgentPanel.tsx` (título, selo, texto de privacidade, contexto), `frontend/components/super-agent/SuperAgentAssistant.tsx` (**saudação, três exemplos, rótulos de microfone e de leitura**), `backend/database/seeders/CoreModuleSeeder.php` (**ordem e nomes reais do menu `Recursos produtivos`**) |

### 0.2 Ambiente validado

| Item | Valor |
|---|---|
| API | `http://localhost:8090/api/v1` (Laravel em dev) — as 15 perguntas usaram **somente `GET`**, além do `POST /auth/login` |
| Acervo no momento da validação | **8 fichas técnicas ativas** (`HML-R13F42-MOA`, `-MOB`, `-MOC`, `HML04B-DIG-407447`, `HML04B-407447`, `HML04B-ADE-407447`, `HML04B-ACM-407447`, `HML04B-LUM-407447`) |
| Login | **real**, credenciais fora do repositório (`~/.config/gpros-grafica-core/core-credentials.json`) |
| Voz | Web Speech API do navegador — `SpeechRecognition`/`webkitSpeechRecognition` e `speechSynthesis`, idioma **`pt-BR`** fixo no código |
| Escritas de negócio | **0** — nenhuma rota de gravação foi chamada em nenhuma das 15 perguntas |

---

## 1. Regras de ouro do roteiro

1. **Uma promessa por bloco.** O problema fala de dor, a solução fala de estrutura, a demo fala de número, o roadmap fala de futuro.
2. **O número fala; o apresentador cala.** Depois de cada pergunta, espere a resposta terminar. A pausa é o que dá credibilidade ao áudio.
3. **Só as quatro perguntas do §4.** Fora delas, a fala pode cair em um caminho não ensaiado (ver §7).
4. **O erro é mostrado de propósito — e anunciado antes.** O caso `mu` não é um tropeço: é a prova de que o assistente não inventa. Sem o anúncio prévio, parece falha.
5. **Não use voz para impressionar.** Use voz porque a mão do gestor está ocupada — e tenha o texto como plano B sempre à mão.

---

## 2. Antes do palco

Checklist de dez minutos, plano B do microfone e cartão de números estão em **`GRAF-IA-DEMO-05-cartao-apresentacao.md`** (uma folha, para imprimir). Resumo mínimo: **Chrome**, microfone **já autorizado**, volume audível, sala silenciosa e as quatro perguntas rodadas **10 minutos antes** para confirmar que os números não mudaram.

---

## 3. Roteiro cronometrado

### 3.0 Quadro geral

| Tempo | Bloco | Tela | Objetivo |
|---|---|---|---|
| 0:00–1:00 | 1. Problema | sem tela (ou slide) | criar a dor: o custo mora na planilha de uma pessoa |
| 1:00–2:30 | 2. Solução + tour de 40 s | 4 telas do grupo **Recursos produtivos** | mostrar que existe estrutura, não slide |
| 2:30–6:30 | 3. Demonstração do Super Agente | painel **Super Agente** | provar número real + honestidade |
| 6:30–8:00 | 4. Próximas etapas | slide ou painel | mostrar direção com controle |
| 8:00–9:00 | 5. Encerramento | slide | fechar com a tese e uma pergunta |

### 3.1 0:00–1:00 — Problema (sem tela)

> “Uma gráfica não perde dinheiro por falta de orçamento. Perde porque o custo real de uma peça mora na cabeça de uma pessoa e numa planilha que ninguém audita. Quando essa pessoa sai de férias, o preço muda. Quando o material sobe, ninguém sabe qual cliente ficou no prejuízo.”

> “Orçamento, materiais, custo de máquina, tempo de preparação e produção ficam em lugares diferentes. O gestor não enxerga a operação inteira — e decide no escuro.”

**Não** abra o sistema neste minuto. A dor precisa ser dita sem tela.

### 3.2 1:00–2:30 — Solução e tour de 40 s

Fala de abertura do bloco:

> “Nossa proposta é concentrar esses processos em uma plataforma integrada. E o resultado que interessa é um só: **o custo da peça sai da própria operação, sem planilha paralela**.”

O grupo **Recursos produtivos** do menu lateral já nasce aberto em **Fichas técnicas** (é a porta de entrada do domínio). Quatro cliques, dez segundos cada, **nesta ordem**:

| # | Item do menu | URL | Fala (uma frase) |
|---|---|---|---|
| 1 | **Fichas técnicas** | `/fichas-tecnicas` | “É aqui que o custo aparece: uma ficha tem etapas, materiais, recursos e versões.” |
| 2 | **Materiais e insumos** | `/materiais` | “O custo de referência de cada insumo nasce aqui — é dele que o cálculo se alimenta.” |
| 3 | **Máquinas e equipamentos** | `/recursos-produtivos` | “Máquina e pessoa têm custo e tempo de preparação. Sem isso, custo por lote é chute.” |
| 4 | **Operações e acabamentos** | `/operacoes-produtivas` | “E aqui está o que a etapa faz — a operação que a ficha vai usar.” |

**Volte para `/fichas-tecnicas`.** É obrigatório terminar nesta tela: o painel do agente exibe a rota de contexto (`/fichas-tecnicas`) e a pergunta de custo parte da ficha.

> “São quatro cadastros encadeados. O valor sai dessa cadeia, não de uma estimativa.”

Se sobrar tempo e o investidor for técnico: **Processos de produção** (`/processos-produtivos`) — “agrupa as operações; é o que torna o cadastro navegável”.

### 3.3 2:30–6:30 — Demonstração do Super Agente

| Tempo | Ação na tela | Fala |
|---|---|---|
| 2:30–2:45 | Clicar **“Super Agente”** (selo **“Demonstração”**) no cabeçalho da tela de fichas | “O agente abre em qualquer tela do sistema, já sabendo onde eu estou.” |
| 2:45–2:55 | Apontar a nota fixa do painel | “Leia comigo: consultas **somente leitura**, nenhuma pergunta sai para serviço externo de IA e a conversa não é gravada.” |
| 2:55–3:20 | Clique no **primeiro exemplo** (“Quais fichas técnicas estão ativas?”) | “Vou começar sem falar, para vocês verem que a resposta é a mesma.” |
| 3:20–4:00 | Clicar o **microfone** e dizer: *“Qual o custo de 3 lotes da ficha LUM?”* | (silêncio — deixe a resposta ser falada até o fim) |
| 4:00–4:30 | Clique no **terceiro exemplo** (“Quanto custa o metro quadrado da placa ACM?”) | “Agora um insumo, não uma ficha.” |
| 4:30–5:05 | Sem clicar em nada | “Esse número não foi escrito por um modelo de linguagem. Ele vem do **motor de custo** da ficha: materiais com custo de referência, recursos com custo e tempo de preparação, operações e a quantidade de lotes. O agente só **acha a ficha certa** e busca o número.” |
| 5:05–5:25 | **Anunciar** e então falar no microfone: *“Qual o custo de 3 lotes da ficha mu?”* | “Antes de mostrar acertos, eu vou forçar um erro. Se eu falar só **‘mu’**, ele **não** escolhe uma ficha parecida.” |
| 5:25–5:55 | Ler a resposta em voz alta junto com o painel | “Ele diz que não tem certeza, sugere qual poderia ser e **se recusa a calcular**. Eu prefiro um assistente que pergunta a um que inventa custo.” |
| 5:55–6:30 | Fechar o painel (**Fechar**) | “É esse tipo de controle que permite, mais adiante, ele **agir** — e não só consultar.” |

**Regra do bloco:** se a voz falhar, **não repita a pergunta no palco**. Digite a mesma frase (resposta idêntica) — ver §8.

### 3.4 6:30–8:00 — Próximas etapas

> “A visão é evoluir de consulta para acompanhamento de processo: identificar pendência, apoiar decisão e, por último, executar ação autorizada. Nessa ordem, e sempre com três coisas: controle de acesso, rastreabilidade e validação da operação.”

> “Hoje a camada é deliberadamente conservadora: interpretação controlada, leitura apenas, e prefere perguntar a errar. É isso que torna seguro o passo seguinte.”

### 3.5 8:00–9:00 — Encerramento

> “O que estamos apresentando não é um chat. É uma base tecnológica funcional — cadastros, motor de custo e uma camada de assistência — com uma direção de produto: aproximar a gestão operacional de uma experiência simples, acessível e orientada por dados.”

> “O objetivo é que o gestor entenda a própria operação e aja com menos esforço.”

Feche com **uma pergunta** ao investidor e faça silêncio. Não preencha a pausa.

## 4. As quatro perguntas validadas

Todas as respostas abaixo foram **executadas na API real** em 2026-10-27, com o acervo de 8 fichas ativas do §0.2. Texto entre aspas é **literal** — é o que aparece no painel e o que a voz lê.

### P1 — Lista de fichas ativas (clique no exemplo, não fala)

| Campo | Conteúdo |
|---|---|
| Entrada | clique no 1º exemplo do painel · `Quais fichas técnicas estão ativas?` |
| Resultado | `status = answered` · `intent = sheets.list` |
| Resposta literal | “São **8 fichas técnicas ativas**. As três primeiras são HML-R13F42-MOA, HML-R13F42-MOB e HML-R13F42-MOC.” |
| Ponto a destacar | a lista sai do cadastro, não de um texto fixo; o número 8 é o acervo do dia |
| Risco | se alguém ativar/desativar ficha antes da demo, o 8 muda — reconfira no ensaio |

### P2 — Custo de ficha, por voz (a pergunta-âncora)

| Campo | Conteúdo |
|---|---|
| Entrada | **microfone** · `Qual o custo de 3 lotes da ficha LUM?` |
| Resultado | `status = answered` · `intent = sheets.cost` |
| Resposta literal | “A ficha **HML04B-LUM-407447**, versão 1, custa **R$ 1.369,68** para 3 lotes — **R$ 456,56** por lote.” |
| Ponto a destacar | o total **e** o custo por lote; a versão citada é a ativa |
| Variações aceitas na voz | “lume”, “lumi”, “lun” → respondem **com aviso**: “Interpretei ‘lume’ como HML04B-LUM-407447…” |
| Nunca use | soletrar “L-U-M” — o sistema **pede esclarecimento** (“é curto demais…”) |

### P3 — Custo de material (clique no 3º exemplo)

| Campo | Conteúdo |
|---|---|
| Entrada | clique no 3º exemplo · `Quanto custa o metro quadrado da placa ACM?` |
| Resultado | `status = answered` · `intent = materials.cost` |
| Resposta literal | “**Placa ACM 3mm (04.B)** está a **R$ 187,45** por Metro quadrado (m²).” |
| Ponto a destacar | mostra também a **unidade de medida**, não só o número |

### P4 — Termo ambíguo, por voz (a prova de honestidade)

| Campo | Conteúdo |
|---|---|
| Entrada | **microfone** · `Qual o custo de 3 lotes da ficha mu?` |
| Resultado | `status = needs_refinement` · `intent = sheets.cost` |
| Resposta literal | “**Não tenho certeza de qual ficha é ‘mu’.** Pelo que foi ditado, poderia ser HML04B-LUM-407447 (Letreiro luminoso em LED 407447). Repita o código completo ou o nome do produto — **eu não calculo custo sem ter certeza da ficha**.” |
| Ponto a destacar | ele **sugere** e **não calcula**; antes da correção 04B esta fala devolvia, em silêncio, o custo do **ACM** |
| Ritmo | anuncie o teste antes (§3.3, 5:05) — sem anúncio parece falha |

**Reserva (só se alguém pedir “faça de novo”):** `Qual o custo de 3 lotes da ficha ACM?` → “A ficha HML04B-ACM-407447, versão 1, custa **R$ 908,34** para 3 lotes — **R$ 302,78** por lote.”

## 5. O que o painel já diz na tela (use a favor)

| Elemento | Texto real |
|---|---|
| Entrada do painel | botão **“Super Agente”** com selo **“Demonstração”**, presente no cabeçalho de **17 telas** do produto |
| Título e selo do painel | **“Super Agente”** + **“Demonstração”** |
| Linha de contexto | modo de operação · **rota atual** (ex.: `/fichas-tecnicas`) |
| Saudação | “Pergunte em voz alta ou por texto. Sei listar as fichas técnicas ativas, calcular o custo de uma ficha por lote e informar o custo de um material.” |
| Nota fixa de rodapé | “Consultas somente leitura às APIs do GPROS Gráfica. **Nenhuma pergunta é enviada a serviço externo de IA** e a conversa não é gravada.” |
| Controles | microfone (**“Falar a pergunta”** / **“Parar de ouvir”**), campo de texto, **“Parar leitura”**, **“Fechar”** |

> A saudação e a nota fixa **delimitam o escopo** por você: três capacidades hoje, leitura apenas. Se o investidor perguntar “e o que mais?”, a resposta honesta é “estas três, e o roadmap do §3.4”.

## 6. Perguntas prováveis do investidor

| Pergunta | Resposta curta e verdadeira |
|---|---|
| “Isso é ChatGPT?” | “Não. Hoje é **interpretação determinística** sobre os dados do cliente: nenhuma pergunta sai para serviço externo de IA — está escrito na própria tela. O modelo de linguagem é a etapa planejada, com controle de acesso e rastreabilidade.” |
| “E se ele errar um custo?” | “O número **não é escrito pelo interpretador**: vem do motor de custo, a partir de materiais, recursos e operações cadastrados. E quando a pergunta é ambígua, ele **pergunta** em vez de responder — foi o que você viu no ‘mu’.” |
| “Por que voz?” | “No chão de fábrica a mão está ocupada. E o painel aceita **texto também**: a resposta é a mesma, o que também é o meu plano B.” |
| “O que impede alguém de copiar?” | “O chat, nada. O ativo é o **modelo de dados** — materiais com custo, recursos com custo e preparação, operações, fichas versionadas — e o motor que **se recusa a calcular** quando falta dado.” |
| “O que ele faz além disso?” | “Hoje três coisas: listar fichas ativas, custo de ficha por lote e custo de material. O resto é roadmap — e nessa ordem: pendência, acompanhamento, ação autorizada.” |
| “Preço / prazo / clientes” | **Não estime no palco.** “Isso é decisão de negócio nossa, prefiro te trazer por escrito.” |

## 7. O que não fazer no palco

| Não faça | Por quê |
|---|---|
| Improvisar perguntas fora das quatro | a fala cai em caminho não ensaiado; o produto é conservador de propósito e isso pode parecer limitação |
| Soletrar o código (“L-U-M”) | testado: o sistema **pede esclarecimento** por ser curto — parece falha em vez de controle |
| Repetir a pergunta três vezes no microfone | transforma um problema de áudio em problema de produto |
| Mostrar o caso `mu` sem anunciar | o investidor lê como erro, não como salvaguarda |
| Prometer LLM, integração ou ação | nada disso está no produto hoje; a força do discurso é o que está provado |
| Abrir os doze módulos | o tempo acaba e a demo (o que vende) não acontece |
| Deixar o painel falando por cima da sua fala | use **“Parar leitura”** antes de retomar |

## 8. Plano B do microfone (ordem de uso)

1. **Digite a mesma frase** no campo do painel e pressione enviar: o caminho de resposta é o mesmo, o texto e a voz são idênticos.
2. Se o microfone ficou “ouvindo” e captou ruído, clique **“Parar de ouvir”** e depois **“Parar leitura”** antes de digitar.
3. Se a **síntese** de voz não sair (navegador sem voz pt-BR), **leia a resposta da tela** em voz alta — o texto é exatamente o que seria falado.
4. Se o painel estiver em estado estranho: **“Fechar”** e abrir de novo pelo botão **“Super Agente”**. O painel não guarda conversa, então reabrir é seguro.
5. Em último caso, siga o roteiro **sem voz**: as quatro perguntas funcionam por clique/teclado, e o bloco perde 30 segundos apenas.

## 9. Anexo — como os números deste roteiro foram conferidos

| Item | Detalhe |
|---|---|
| Execução | 2 sondas temporárias em `/tmp` (fora do repositório), Node 22 importando `frontend/lib/superAgentDemo.ts` diretamente por *type stripping* |
| Volume | **15 perguntas** ao todo: 7 (as 4 do roteiro + ACM 2 lotes + `lmu` + `555999`) e 8 (variantes de voz: `lum`, `lume`, `lumi`, `lun`, `L-U-M`, nome do produto, lista, `ACM`) |
| Rede | **somente `GET`** nas rotas de fichas, materiais e custo, além do `POST /auth/login` da sessão |
| Escritas | **0** — nenhuma rota de gravação foi chamada; nenhum dado foi criado, alterado ou removido |
| Código/configuração | **nenhuma alteração** nesta tarefa (04B é a última alteração de produto, já homologável) |
| Reprodução | as quatro perguntas do §4 podem ser refeitas manualmente no painel, em qualquer sessão, sem ferramenta auxiliar |

---

**Entrega:** `docs/reports/GRAF-IA-DEMO-05-roteiro-investidor.md` (este arquivo) + `docs/reports/GRAF-IA-DEMO-05-cartao-apresentacao.md`. Sem commit, sem push, sem deploy. Aguardando ensaio e homologação do Gerente.

