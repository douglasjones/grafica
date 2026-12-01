# GRAF-IA-DEMO-04B — TERMO CURTO DITADO NÃO ESCOLHE MAIS A FICHA NO CHUTE

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-IA-DEMO-04B** — tornar **à prova de falha** a identificação de ficha por voz/texto no Super Agente: um termo curto e ambíguo (ex.: `mu`) deve **pedir esclarecimento** em vez de escolher em silêncio uma ficha (era o ACM) e responder custo sem aviso |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | **Somente cliente**: `frontend/lib/superAgentDemo.ts` (núcleo determinístico) e `frontend/tests/superAgentDemo.test.mjs`. **Nenhuma** mudança de reconhecimento de voz, de UI, de API, de contrato, de banco, de migration, de motor de custo ou de dado. Sem dependência nova, sem LLM, sem chave |
| Entregável | 2 arquivos alterados + 1 roteiro de prova em API real (`gpros-ia04b-qa.mjs`) + `ia04b-qa.json` + 4 logs (`ia04b-qa-run.log`, `ia04b-tests.log`, `ia04b-tsc.log`, `ia04b-build.log`) em `docs/reports/evidence/GRAF-IA-DEMO-04B/` + este relatório |
| Resultado | **13/13 verificações aprovadas** no roteiro real (exit 0) · **81/81** testes automáticos (49 do núcleo, sendo **17** novos da 04B, + 32 de voz) · `tsc --noEmit` exit 0 · `next build` exit 0 (**49 rotas**) · **0 escritas de negócio** |
| Veredito | **CONCLUÍDO** — defeito corrigido e provado no observável (API real, dados reais); **STOP aguardando homologação do Gerente**. Sem commit, sem push, sem deploy, sem migration |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "resolveSpokenSheetReference scoreSheetTermEvidence spokenFragmentCandidates runSheetCost buildSpokenUncertainReply runSuperAgentQuestion"` | **57 símbolos em 5 arquivos** e o caminho de chamada `runSuperAgentQuestion → runSheetCost → resolveSpokenSheetFromCatalog → resolveSpokenSheetReference → spokenFragmentCandidates`; *blast radius*: `scoreSheetTermEvidence` **2 chamadores** (com teste em `superAgentDemo.test.mjs`), `runSheetCost`/`spokenFragmentCandidates`/`buildSpokenUncertainReply` **1 chamador cada** (o índice não liga o teste `.mjs` porque a cobertura entra por `runSuperAgentQuestion`) |
| Indicador de atualização | Fonte **relida do disco nesta consulta** (índice atualizado; sem pendência de `codegraph sync`) |
| Leitura direta (complemento) | `frontend/lib/superAgentDemo.ts` (`runSheetCost`, `scoreSheetTermEvidence`, `spokenFragmentCandidates`, `resolveSpokenSheetReference`, `buildSheetAmbiguousReply`, `buildSpokenUncertainReply`, `answerSheetCost`), `frontend/components/super-agent/SuperAgentAssistant.tsx` (as `deps` de produção), `frontend/services/technicalSheetService.ts` (`list`/`find`/`cost`), `frontend/tests/superAgentDemo.test.mjs` |

### 0.2 Ambiente da prova

| Item | Valor |
|---|---|
| API | `http://localhost:8090/api/v1` (Laravel em dev) — **apenas `GET`** + o `POST /auth/login` do roteiro |
| Banco | MySQL de dev — **nenhuma escrita**: o roteiro não chama nenhuma rota de gravação |
| Empresa / usuário | GPROS Gráfica (Teste) · login **real** (credenciais fora do repositório, em `~/.config/gpros-grafica-core/core-credentials.json`) |
| Acervo no momento da prova | **8 fichas ativas** — `HML-R13F42-MOA` (v211), `-MOB` (v212), `-MOC` (v213), `HML04B-DIG-407447` (v44), `HML04B-407447` (v43), `HML04B-ADE-407447` (v38), `HML04B-ACM-407447` (v36), `HML04B-LUM-407447` (v37) |
| Node | 22.22.3 (`node --test`; `.ts` importado por *type stripping*, sem transpilador) |
| Rede do roteiro | **24 requisições do agente** (23 `GET` + 1 `POST /auth/login`) e **3 `GET`** de expectativa derivada — além do login, **`métodos não seguros = 0`** (o roteiro conta as escritas fora do `POST /auth/login`, que é a autenticação) |

---

## 1. Defeito relatado

| # | Relato | Como aparecia |
|---|---|---|
| **D-01** | “Falei `mu` e ele respondeu o custo de **outra** ficha.” | Ditando um pedaço curto do código (`mu`), o painel devolvia `A ficha HML04B-ACM-407447 ... custa R$ ...` — sem aviso, sem pergunta e **sem** que o termo ditado existisse no cadastro daquela ficha. Quem ouve conclui que o assistente “entendeu” o pedido |

O defeito não é de transcrição: é de **identificação**. O assistente tratava “a busca devolveu um registro” como prova de que aquele registro era o dono do termo ditado.

## 2. Causa-raiz (com sonda em API real)

| Constatação | Evidência |
|---|---|
| A busca de fichas compara o termo literalmente no meio do texto (`LIKE %termo%`) em código, nome **e observações** (`TechnicalSheetService::applySearch`) | `q=mu` devolve **1** ficha: `HML04B-ACM-407447` — nome “Comunicação visual — placa ACM 3mm 407447”; “co**mu**nicação” contém `mu` **no meio da palavra** |
| O ranking do agente (`scoreSuperAgentCandidate`) dava peso a `name.includes(termo)` e, com um único candidato, `pickUnambiguousSuperAgentMatch` o aceitava sem alternativa | `mu` → 1 candidato, nota 2 (substring do nome), nenhum concorrente ⇒ resposta direta com o custo do ACM |
| O termo ditado não aparece **inteiro** em nada do cadastro do ACM: nem como palavra do código, nem como palavra do nome | Código `HML04B-ACM-407447`, nome com `ACM` — nunca `mu`. A “evidência” era acidente de substring |
| A busca literal **perde** termos que existem no acervo — por isso o acervo precisa continuar sendo a segunda opinião | `q=lmu` → `[]` e `q=mll` → `[]`, mas o acervo tem `HML04B-LUM-407447`; `q=r13f42` → 4 fichas (as três `-MO*` ativas **e** a `-MOD`, em rascunho); `q=555999` → `[]` |
| A busca literal **contamina** o resultado com observações | `q=acm` → `[181, 182, 183, 180, 31]`: as três `HML-R13F42-*` e a `-MOD` entram pelas **observações** (dado de homologação que cita “ACM”); só `31` casa por **código** |

**Conclusão:** o defeito era **tratar resultado de busca como evidência**. Devolver registro prova que o termo aparece no texto — não que ele identifique a ficha. A correção precisou de duas coisas juntas: (a) régua de evidência que só aceite **código** ou **palavra inteira**; (b) caminho de **pergunta** quando a evidência for fraca, sem nunca calcular custo nesse caso.

## 3. Correção (`frontend/lib/superAgentDemo.ts`)

### 3.1 Régua de evidência — `scoreSheetTermEvidence` (linha 773)

| Situação do termo ditado | `kind` | `score` | Responde? |
|---|---|---|---|
| Código inteiro, com ou sem separador (`hml04blum407447`) | `code` | 4 | **sim** (`decisive`) |
| Todas as palavras do termo são **palavras inteiras do código** (`lum`, `acm`) | `code` | 3 | **sim** |
| Todas as palavras do termo são **palavras inteiras do nome/observação** (`comunicacao`, `led`) | `word` | 2,5 | **sim** |
| Termo aparece **dentro** do código ou do nome (`mu` ⊂ co**mu**nicação) | `substring` | 2 | não |
| Termo aparece dentro do código de catálogo/observação | `substring` | 1,5 | não |
| Várias palavras, cada uma em algum lugar do texto | `substring` | 1 | não |
| Nada | `none` | 0 | não |

Comparação sobre texto normalizado (sem acento, minúsculo) e por **palavra inteira** (`wholeWordsOf`); o compactado do código serve só ao caso “código inteiro ditado”.

### 3.2 `runSheetCost` (linha 1449) — busca é candidata, não veredito

1. Consulta a API (`q=termo`) e avalia **cada** candidato com `scoreSheetTermEvidence`.
2. Se **um** candidato for o melhor `decisive` → responde o custo (`answerSheetCost`).
3. Se houver **empate** no topo → pergunta (`buildSheetAmbiguousReply`). Ficha em **rascunho** fica fora da pergunta quando há ao menos uma ativa (rascunho não tem versão ativa, logo não tem custo); se **todas** as empatadas forem rascunho, elas são listadas — aí a resposta honesta é “não tem versão ativa”, melhor do que “não encontrei”.
4. Se **nenhum** candidato tiver evidência → resolve pelo **acervo de ativas** (`resolveSpokenSheetFromCatalog` → `resolveSpokenSheetReference`).

### 3.3 Política de confiança — `resolveSpokenSheetReference` (linha 916)

| Confiança | Quando | Comportamento |
|---|---|---|
| `exact` | O trecho ditado é literalmente um trecho do cadastro e **só uma** ficha o tem | responde |
| `interpretation` | Variante reconhecida (troca/omissão de letra) com evidência **distintiva** e **nenhum** concorrente dentro de `SUPER_AGENT_SPOKEN_SAFE_MARGIN` (0,35) | responde **anunciando** a interpretação: `Interpretei "lmu" como HML04B-LUM-407447 (...)` |
| `uncertain` | `competitors` (trecho em mais de uma ficha), `fragment` (termo curto com pista) ou `short_term` (nada a sugerir) | **pergunta**; **nunca** calcula custo |
| `none` | Nada no acervo | `not_found` com pedido do código |

Duas regras sustentam a tabela:

* **Trecho compartilhado não identifica.** A primeira passada ignora trechos presentes em mais de uma ficha (`hml`, `407447`, `r13f42`). Sem isso, `mll` casaria com `hml` (uma letra de diferença) nas três fichas da série, em vez de chegar ao `lum`, que é o único com o trecho distintivo.
* **Termo curto só sugere, nunca decide.** `spokenFragmentCandidates` (linha 850) aceita termos de 2 letras apenas como **pista** para a frase de esclarecimento, e só quando todas as letras ditadas estão dentro de um trecho do cadastro **e** cobrem ≥ 60% dele: `mu ⊂ lum` (2/3 = 67%) sugere o LUM; `mu ⊂ comunicação` (2/8 = 25%) é descartado. A função devolve candidatas para a pergunta — nunca uma resposta.

### 3.4 Frase de esclarecimento — `buildSpokenUncertainReply` (linha 1270)

Uma única frase, em pt-BR, com origem auditável (`source`) e **sem** número de custo:

> “Não tenho certeza de qual ficha é `mu`. Pelo que foi ditado, poderia ser `HML04B-LUM-407447` (Letreiro luminoso em LED 407447). Repita o código completo ou o nome do produto — eu não calculo custo sem ter certeza da ficha.”

A pista é citada para a pessoa **reconhecer** o nome; o pedido do código é explícito, porque o assistente não adivinha.

### 3.5 Tipos e constantes novas

`SuperAgentSheetEvidence`; `SuperAgentSpokenConfidence` (`exact` | `interpretation` | `uncertain` | `none`); `SuperAgentSpokenUncertainty` (`competitors` | `fragment` | `short_term`); `SuperAgentSpokenResolution.confidence`/`.uncertain`; `SUPER_AGENT_SPOKEN_FRAGMENT_LENGTH` (2) e `SUPER_AGENT_SPOKEN_SAFE_MARGIN` (0,35). Nada muda contrato externo, payload, UI ou motor de custo.

---

## 4. Testes automáticos (Node puro, sem dependência nova)

`npm run test:super-agent` → `node --test tests/superAgentDemo.test.mjs tests/superAgentVoice.test.mjs`.

| Arquivo | Testes | Resultado |
|---|---|---|
| `tests/superAgentDemo.test.mjs` | 49 (**17 novos** da 04B, linhas 686-991) | 49/49 |
| `tests/superAgentVoice.test.mjs` | 32 | 32/32 |
| **Total** | **81** | **81/81 — exit 0** |

Matriz nova da 04B (acervo real embutida no teste, `LIVE_CATALOG`/`LIVE_SEARCH`/`LIVE_COST`; `createLiveDeps` simula a API sem HTTP):

| # | Cenário | O que fica provado |
|---|---|---|
| 1 | `mu` (3 lotes) | `needs_refinement`, **sem** `R$`, sem citar o ACM |
| 2 | `lum` (3 lotes) | responde `R$ 1.369,68` sem aviso |
| 3 | `lmu` (2 lotes) | chega ao LUM e **anuncia** a interpretação |
| 4 | `mll` (2 lotes) | idem (transcrição errada de “lum”) |
| 5 | `acm` (3 lotes) | continua respondendo o ACM: 5 candidatos, **1** evidência |
| 6 | `r13f42` (2 lotes) | pergunta qual das três ativas; **rascunho fora da pergunta** |
| 7 | `555999` | `not_found`, sem inventar |
| 8 | `mo` | para nas três `-MO*` em vez de escolher |
| 9 | `ac` | sugere o ACM como **pista**, sem calcular |
| 10 | `hml04b` | prefixo comum a 5 fichas: pergunta |
| 11 | termo curto sem pista (`zz`) | “é curto demais”, pede o código |
| 12 | `led` | responde o LUM: `LED` é **palavra** do nome, não substring |
| 13 | três faixas de confiança + `none` sobre o acervo real | `mu`/`mo` → `fragment`; `lum`/`acm` → `exact`; `lmu`/`mll` → `interpretation`; `r13f42` → `competitors`; `555999` → `none` |
| 14 | concorrente sintético a 0,3 (< margem) | interpretação vira pergunta |
| 15 | `scoreSheetTermEvidence` puro | `mu` → `substring`/2/**não**; `lum`/`acm` → `code`/3/**sim**; `comunicacao` → `word`/2,5/**sim** |
| 16 | duas perguntas simultâneas (`mu` e `lum`) | decisões **não** se contaminam |
| 17 | mesma pergunta repetida | resposta idêntica e **nenhuma** chamada de custo (`sheetCost`) nem `findSheet` |

---

## 5. Prova em API real — `docs/reports/evidence/GRAF-IA-DEMO-04B/gpros-ia04b-qa.mjs`

O roteiro importa o **núcleo de produção** (`runSuperAgentQuestion`) e o executa com as **mesmas** `deps` que o painel monta em `SuperAgentAssistant.tsx` (`technicalSheetService.list/find/cost` e `materialService.list`) apontadas para a API real. Não há mock de resposta: busca, acervo, ficha e custo vêm do banco de homologação. **Expectativa derivada**: os totais “esperados” são lidos pelo **mesmo** endpoint de custo e formatados por `formatSuperAgentMoney` — nenhum valor é digitado à mão.

| # | Pergunta | Status | Resposta real |
|---|---|---|---|
| A1 | carga do acervo | — | 8 ativas · LUM `v37` (ficha 32) · ACM `v36` (ficha 31) |
| P1 | “Quais fichas técnicas estão ativas?” | `answered` | “São 8 fichas técnicas ativas. As três primeiras são HML-R13F42-MOA, HML-R13F42-MOB e HML-R13F42-MOC.” |
| **P2** | “Qual o custo de 3 lotes da ficha **mu**?” | **`needs_refinement`** | “Não tenho certeza de qual ficha é "mu". Pelo que foi ditado, poderia ser HML04B-LUM-407447 (Letreiro luminoso em LED 407447). Repita o código completo ou o nome do produto — eu não calculo custo sem ter certeza da ficha.” · origem `q=mu · 1 resultado(s) · identificação incerta (fragment)` — **sem `R$` e sem citar o ACM** |
| P2b | idem (auditoria) | — | a pista é o **LUM** e o pedido do código é explícito; a ficha do ACM não é citada |
| P3 | “3 lotes da ficha **lum**” | `answered` | “A ficha HML04B-LUM-407447, versão 1, custa **R$ 1.369,68** para 3 lotes — R$ 456,56 por lote.” — igual à API, sem aviso |
| P4 | “2 lotes da ficha **lmu**” | `answered` | “**Interpretei "lmu" como HML04B-LUM-407447** (Letreiro luminoso em LED 407447). A ficha ... custa **R$ 913,12** para 2 lotes — R$ 456,56 por lote.” — igual à API |
| P5 | “2 lotes da ficha **mll**” | `answered` | mesmo resultado de P4 (transcrição de “lum”), com anúncio da interpretação |
| P6 | “3 lotes da ficha **acm**” | `answered` | “A ficha HML04B-ACM-407447, versão 1, custa **R$ 908,34** para 3 lotes — R$ 302,78 por lote.” — igual à API |
| P7 | “2 lotes da ficha **r13f42**” | `needs_refinement` | “Encontrei **3** fichas para "r13f42": HML-R13F42-MOA (...), HML-R13F42-MOB (...) e HML-R13F42-MOC (...). Qual delas você quer?” — a `-MOD` (rascunho) **não** aparece |
| P8 | “2 lotes da ficha **555999**” | `not_found` | “Não encontrei ficha técnica para "555999". Diga o código ou o nome do produto.” |
| P9 | “Qual o custo do material **ACM**?” | `answered` | “Placa ACM 3mm (04.B) está a **R$ 187,45** por Metro quadrado (m²).” — igual à API |
| R1 | higiene da rede | — | **24** requisições do agente: 23 `GET` + o `POST /auth/login`; escritas fora do login: **`[]`** (0) |
| R2 | custo só com identificação | — | **4** chamadas `/cost` para as 4 respostas com número · **0** nas três incertas (`mu`, `r13f42`, `555999`) |

Distribuição real: `6 × GET /technical-sheets?status=active` (acervo), `7 × GET /technical-sheets?q=…` (`mu`, `lum`, `lmu`, `mll`, `acm`, `r13f42`, `555999`), `3 × GET /technical-sheets/32` + `3 × …/versions/37/cost` (LUM), `1 × GET /technical-sheets/31` + `1 × …/versions/36/cost` (ACM), `2 × GET /materials`. **Nenhum `PUT`/`POST` de negócio, nenhum `PATCH`, nenhum `DELETE`.**

**Resultado: 13/13 verificações, 0 falhas — exit 0** (`ia04b-qa-run.log`, `ia04b-qa.json`).

**Prova complementar de não-escrita (banco de dev, `SELECT` puro):** `10` fichas (8 ativas), `12` versões e `MAX(updated_at)` = **2026-10-26 16:30:14** em `technical_sheets` e `technical_sheet_versions` — timestamps **anteriores** à execução do roteiro (27/10, 14:56–15:00), logo nenhuma linha foi criada ou alterada pela prova.

```bash
docker exec gpros_grafica_dev_mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -B \
  -e "SELECT COUNT(*) FROM gpros_grafica_dev.technical_sheets;
      SELECT COUNT(*) FROM gpros_grafica_dev.technical_sheet_versions;
      SELECT MAX(updated_at) FROM gpros_grafica_dev.technical_sheets;"'
```

## 6. Defeitos encontrados durante a própria rodada

| # | Onde | O que era | Ação |
|---|---|---|---|
| **F-01** | Produto (`runSheetCost`) | A pergunta de ambiguidade listava a `-MOD` em **rascunho** junto das três ativas (“Encontrei 4 fichas”) | **corrigido**: ativas têm preferência no empate; rascunho só aparece quando é a única evidência (caso em que “não tem versão ativa” é a informação útil) |
| F-02 | Roteiro | A expectativa lia o corpo bruto em vez de `body.data` e comparava `null` com o total | corrigido no roteiro (`.then(body => body?.data)`); **não** toca produto |
| F-03 | Teste | `alternatives` é limitado por `SUPER_AGENT_MAX_MATCHES` (3) e a asserção esperava 5 | corrigido no teste, com o motivo escrito na linha |
| F-04 | Ambiente | `tsc --noEmit` rodou **em paralelo** ao `next build`, que apaga `.next/types` → `TS6053` (arquivos ausentes), exit 2 | repetido **após** o build: **exit 0**, log vazio |

## 7. Limitações e riscos declarados

| # | Risco | Situação |
|---|---|---|
| **R-01** | `buildSheetAmbiguousReply` exibe no máximo 3 fichas, mas anuncia o total real (ex.: `hml04b` casa com 5) | **pré-existente** e inalterado (teto de exibição de `SUPER_AGENT_MAX_MATCHES`); o número anunciado é o real |
| **R-02** | Dois universos: o caminho de **evidência** considera rascunhos; o de **acervo** só ativas | herdado da 04A; agora o rascunho só entra na pergunta quando não há ativa empatada. Escolher um rascunho pelo código completo responde “não tem versão ativa”, que é a orientação correta |
| **R-03** | A pista de 2 letras é **heurística** (continência + cobertura ≥ 60%) | pode sugerir o nome errado (`ac` → ACM); ela **nunca** responde nem calcula custo — só aparece na frase que pede o código |
| **R-04** | Reconhecimento de voz não foi tocado | termo mal transcrito que caia **exatamente** num código (`lum`) é aceito — é evidência legítima; variantes são **anunciadas**; o resto vira pergunta |
| **R-05** | Q4 (custo de material) continua no ranking legado | fora do escopo da 04B (o defeito era de ficha); registrado como pendência |
| **R-06** | Não há runner de teste de frontend além de `node --test` | os testes são `.mjs` puros, sem Jest/Vitest, seguindo a 04A |
| **P-01** | A prova é de **texto** (a mesma frase que a voz entrega ao núcleo) | a transcrição depende do navegador/pessoa — o roteiro do Anexo C é o fechamento auditivo |

## 8. Pendências

| # | Pendência | Encaminhamento |
|---|---|---|
| **04B-01** | Q4 (material) usa o ranking antigo e aceita substring | avaliar a mesma régua de evidência para materiais em rodada própria |
| **04B-02** | Teto de exibição (3) contra total anunciado (5) na pergunta de ambiguidade | decisão de produto: listar todas ou não anunciar o total |
| **04B-03** | Homologação **manual auditiva** (falar, não digitar) | Anexo C |
| **04B-04** | Sem commit/push | aguardando o Gerente |

## 9. Veredito

**CONCLUÍDO (GRAF-IA-DEMO-04B).** O termo curto e ambíguo **não escolhe mais ficha no chute**: `mu` pergunta e nunca calcula custo; `lum`/`acm` continuam respondendo; `lmu`/`mll` chegam ao LUM anunciando a interpretação; `r13f42` pergunta sem listar rascunho; `555999` não inventa. Provado em **API real** (13/13, 0 falhas, 0 escritas) e em **81/81** testes automáticos, com `tsc` e `next build` limpos. **STOP** para homologação do Gerente — sem commit, sem push, sem deploy, sem migration, sem dado alterado.

---


## Anexo A — Rastreio defeito → correção → evidência

| Defeito / risco | Causa | Correção | Evidência |
|---|---|---|---|
| **D-01** (`mu` → ACM) | resultado de `LIKE %termo%` tratado como evidência | `scoreSheetTermEvidence` + `runSheetCost` com filtro de evidência | testes 1 e 15 · P2/P2b · `ia04b-qa.json` |
| Cegar acertos legítimos | régua nova poderia exigir “código completo” sempre | evidência por **palavra inteira** (`lum`, `acm`, `led`) | testes 2, 5, 12 · P3/P6 |
| Transcrição errada ainda útil | `lmu`/`mll` não existem no cadastro | `interpretation` com margem **e** anúncio | testes 3, 4, 14 · P4/P5 |
| Trecho compartilhado | `hml`, `407447`, `r13f42` em várias fichas | 1ª passada ignora trecho compartilhado | testes 6 e 10 · P7 |
| Silêncio no termo curto | nada a sugerir | `short_term` pede o código | testes 8, 9, 11 · P2/P8 |
| Rascunho na pergunta | candidatos sem filtro de situação | ativas preferidas no empate (F-01) | teste 6 · P7 |
| Contaminação (04B não escopo) | busca inclui observações | registrada, sem alteração | seção 2 · `q=acm` |

## Anexo B — Dados reais da rodada

| Item | Valor |
|---|---|
| Acervo | 8 ativas: `HML-R13F42-MOA` (f. 181/v211), `-MOB` (182/212), `-MOC` (183/213), `HML04B-DIG-407447` (v44), `HML04B-407447` (v43), `HML04B-ADE-407447` (v38), `HML04B-ACM-407447` (f. 31/v36), `HML04B-LUM-407447` (f. 32/v37) |
| Custos derivados da API | LUM 3 lotes = **R$ 1.369,68** (R$ 456,56/lote) · LUM 2 lotes = **R$ 913,12** · ACM 3 lotes = **R$ 908,34** (R$ 302,78/lote) · lote base LUM = 1 `unit`; ACM = 1 `square_meter` |
| Material | `Placa ACM 3mm (04.B)` (material 3) = **R$ 187,45** por m² |
| Rede | 24 requisições do agente + 3 de expectativa · 1 método não seguro (login) · 0 escritas |
| Suítes | 81/81 testes · `tsc --noEmit` exit 0 · `next build` exit 0 (49 rotas) |
| Arquivos | `frontend/lib/superAgentDemo.ts` (1.584 linhas) · `frontend/tests/superAgentDemo.test.mjs` (991 linhas) · `frontend/tests/superAgentVoice.test.mjs` (648 linhas, inalterado) · roteiro `gpros-ia04b-qa.mjs` |
| Artefatos | `ia04b-qa.json`, `ia04b-qa-run.log`, `ia04b-tests.log`, `ia04b-tsc.log`, `ia04b-build.log` |

## Anexo C — Roteiro de homologação manual

1. Abrir `/login`, entrar com o usuário de homologação e abrir o painel do **Super Agente** em `/fichas-tecnicas` (aba do assistente).
2. Falar **“qual o custo de 3 lotes da ficha mu”** → deve **perguntar** qual é a ficha, citar o LUM apenas como possibilidade e **não** mostrar valor.
3. Falar **“qual o custo de 3 lotes da ficha lum”** → deve responder **R$ 1.369,68** sem aviso.
4. Falar **“qual o custo de 2 lotes da ficha lmu”** (o reconhecedor costuma trocar o `u`) → deve **anunciar** “Interpretei "lmu" como HML04B-LUM-407447” e responder **R$ 913,12**.
5. Falar **“qual o custo de 2 lotes da ficha r13f42”** → deve perguntar qual das três `-MO*`, sem citar a `-MOD`.
6. Falar **“quanto custa 2 lotes da ficha 555999”** → deve pedir o código, sem valor.
7. Conferir que **nenhuma** resposta acima cita ficha diferente da pedida e que nenhuma pergunta incerta exibe `R$`.

## Anexo D — Arquivos da entrega

| Caminho | Situação |
|---|---|
| `frontend/lib/superAgentDemo.ts` | **alterado** (evidência, política de confiança, pista de fragmento, frase de esclarecimento, `runSheetCost` evidência-primeiro) |
| `frontend/tests/superAgentDemo.test.mjs` | **alterado** (fixtures reais + 17 testes 04B) |
| `docs/reports/evidence/GRAF-IA-DEMO-04B/gpros-ia04b-qa.mjs` | **novo** (prova em API real, somente leitura) |
| `docs/reports/evidence/GRAF-IA-DEMO-04B/ia04b-qa.json` + 4 logs | **novos** (evidência da execução) |
| `docs/reports/GRAF-IA-DEMO-04B-relatorio.md` | **novo** (este documento) |
| Backend / migrations / motor de custo / UI | **intocados** |


