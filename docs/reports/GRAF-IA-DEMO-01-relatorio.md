# GRAF-IA-DEMO-01 — Diagnóstico de viabilidade: agente de voz bidirecional (demonstração de 28/10/2026)

| Campo | Valor |
|---|---|
| **Tarefa** | GRAF-IA-DEMO-01 — diagnóstico **somente leitura** |
| **Produto** | GPROS Gráfica (`/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`) |
| **Data da medição** | 27/10/2026 |
| **Objetivo** | Identificar o caminho **mais curto e seguro** para demonstrar um agente de IA conversacional **com voz nos dois sentidos** (fala → texto → resposta → voz) a investidores em **28/10/2026** |
| **Modalidade** | Somente leitura. **Nenhum** arquivo de produto foi alterado, nenhum dado foi criado/alterado, nenhum commit, nenhuma migration, nenhuma dependência instalada |
| **Classificação** | **DIAGNÓSTICO CONCLUÍDO — AGUARDANDO AUTORIZAÇÃO (STOP)** |
| **Recomendação** | **Opção A** — agente **determinístico** de intenções em português, no painel já existente do Super Agente, consumindo **apenas `GET`** dos módulos reais (Fichas técnicas, Materiais, Recursos produtivos), com **voz do próprio navegador** (`SpeechRecognition` + `speechSynthesis`) e **fallback de texto** |

---

## 0. Resumo executivo

1. **Não existe IA no produto hoje.** Não há SDK nem provedor de LLM no backend ou no frontend, não há chave de IA em `.env`, não há chamada HTTP de saída no código de aplicação e não há endpoint de IA. O `frontend/components/super-agent/` é **apenas casca de interface**: o painel abre, informa "indisponível nesta versão" e não faz requisição alguma (`SuperAgentPanel.tsx:43-45`, `172-206`).
2. **O navegador já entrega a camada de voz.** Medido em Chrome real (build 156) sobre `http://localhost:8090`: contexto seguro `true`, `SpeechRecognition`/`webkitSpeechRecognition` presentes, `speechSynthesis` com **19 vozes**, incluindo **`pt-BR` (`Google português do Brasil`)**, e `MediaRecorder` com `audio/webm;codecs=opus` disponível. Nenhum cabeçalho `Permissions-Policy`/CSP bloqueia microfone na origem local.
3. **Os dados para a demonstração já existem e o motor de custo responde.** Banco de desenvolvimento com **10 fichas técnicas / 12 versões (8 ativas, 4 rascunhos) / 5 materiais ativos / 3 recursos produtivos ativos / 8 operações ativas**. `GET /technical-sheets/{id}/versions/{v}/cost?quantity=N` devolveu **200 nas 8 fichas com status ativo (8/8)** quando a versão ativa é resolvida corretamente, com totais reais em **53–167 ms** (listagem em **31–41 ms**).
4. **O caminho mais curto é 100% frontend, somente leitura.** As cinco perguntas viáveis mapeiam para endpoints que **já existem** e já são consumidos por telas do produto (`technicalSheetService`, `materialService`, `productiveResourceService`). Não é necessário backend novo, migration, credencial de terceiro nem alteração de menu/navegação — o gatilho do Super Agente já está montado em **18 pontos** do sistema (17 telas/módulos + o cabeçalho global).
5. **O que a Opção A não é:** ela **não** é um LLM. É um roteador de intenções determinístico com voz. Isso deve ser dito com clareza na apresentação (ver **R-09**). Uma experiência com IA generativa real (Opção B) **não é viável até 28/10**: exige provedor/credencial inexistentes, endpoint novo, aprovação e revisão de segurança.

**Veredito:** a demonstração **é viável em 1 dia de trabalho dedicado** (≈14 h para o MVP, ≈9 h se cortado para 3 intenções), com um único risco material — a acústica do local — mitigado por fallback de texto e por um ensaio obrigatório na máquina da apresentação.

### 0.1 O que foi verificado (evidência real)

| Verificação | Método | Resultado |
|---|---|---|
| Ausência de IA no backend | busca por `openai`/`anthropic`/`gemini`/`whisper` no `composer.json` e por `Http::(get\|post\|withToken)` em `backend/app` | nenhuma ocorrência |
| Ausência de IA no frontend | `frontend/package.json` | nenhuma dependência de IA/voz |
| Ausência de chaves de IA | nomes de chaves em `backend/.env` (`OPENAI\|ANTHROPIC\|GEMINI\|AI_\|LLM\|WHISPER\|SPEECH`) | nenhuma chave |
| Classificação do Super Agente | leitura de `SuperAgentPanel.tsx`, `SuperAgentTrigger.tsx`, `lib/superAgent.ts` | casca de UI, sem requisição |
| Capacidade de voz | sonda CDP em Chrome real sobre `/login` | aprovada (tabela §3.2) |
| Bloqueio por cabeçalho | `curl -I http://localhost:8090/login` | sem `Permissions-Policy`/CSP |
| Saída para a internet | `curl https://www.google.com` → **200**; `…/speech-api/v2/recognize` → **400** (esperado sem parâmetros) | alcançável |
| Dados reais | `artisan tinker` com `DB::table(...)` (somente leitura) | volumes da §2.1 |
| Contrato das APIs | 4 sondas `GET` autenticadas (login real) | §2.2–§2.4 |
| Busca por nome/código | 8 buscas `q`/`search` medidas | achado **A-07** (substring livre; parâmetros distintos por módulo) |
| Latência | 5 × `/cost` + 3 × `/technical-sheets` | §2.2 |

### 0.2 O que **não** foi verificado

- **Acústica real**: a transcrição de fala não pode ser provada em Chrome *headless* sem microfone. A sonda prova **disponibilidade da API**, **contexto seguro** e **egress**; não prova a qualidade do reconhecimento no salão da apresentação (§3.3).
- **Permissão de microfone concedida** no perfil de Chrome que será usado no palco (é decisão do usuário/sistema, não do código).
- **Comportamento em outro navegador**: a Web Speech API de reconhecimento existe no Chrome/Edge; Firefox e Safari **não** a implementam de forma utilizável.
- **Valor de negócio**: este relatório não julga se a demonstração é comercialmente adequada; apenas se é tecnicamente executável e a que custo.

### 0.3 Regras respeitadas nesta rodada

- Nenhuma escrita no produto: os roteiros de sonda usam **apenas** `POST /auth/login` (autenticação) e `GET`s.
- Credenciais de desenvolvimento lidas de `~/.config/gpros-grafica-core/core-credentials.json` (fora do repositório). **Nenhum e-mail, senha ou token é transcrito neste documento.**
- Nada foi criado, ativado, descartado ou apagado no banco; nenhuma ficha, versão, material ou recurso foi tocado.

---

## 1. Arquitetura existente e pontos de extensão

### 1.1 Stack real

| Camada | Tecnologia | Observação para a demo |
|---|---|---|
| Frontend | Next.js **14.2.3** (App Router), React **18**, TypeScript **5.4** | `next dev` em **:3000**; hoje o produto é servido pelo nginx em **:8090** |
| Estilo | `frontend/styles/ui-kit.css` (≈400 regras de topo) + CSS Modules por componente | Reaproveitar `btn`, `btn-primary`, `form-*` e o módulo `SuperAgent.module.css` |
| HTTP | `axios` em `frontend/services/api.ts` (`baseURL: '/api/v1'`, `Authorization: Bearer` de `localStorage['gpros_token']`) | O assistente **reaproveita** o mesmo cliente: herda token, 401 → flash de sessão e redirect |
| Backend | Laravel **11.31** / PHP **8.2** | Rotas por módulo em `backend/app/Modules/*/Routes/api.php` |
| Autorização | `token.expiration`, `auth:sanctum`, `company.context`, `password.changed` + `module.permission:<slug>,<ability>` | O assistente **não precisa** de middleware novo: herda o do usuário logado |
| Banco | MySQL 8 (container `gpros_grafica_dev_mysql`) | — |
| Infra | Docker Compose (nginx :8090, backend, frontend, redis, mysql, worker, scheduler) | 7 containers de dev ativos (+1 MySQL de testes) |

### 1.2 Fluxo de uma requisição autenticada

```
Navegador (Next)                       API (Laravel)
──────────────────                     ─────────────────────────────────────────────
componente / serviço
   └─ axios (api.ts)
        ├─ header Authorization: Bearer <localStorage.gpros_token>
        └─ GET /api/v1/technical-sheets/31/versions/36/cost?quantity=3
                                        │
                                        ├─ token.expiration        (sanctum)
                                        ├─ auth:sanctum
                                        ├─ company.context         (empresa do usuário)
                                        ├─ password.changed
                                        └─ module.permission:productive.technical_sheets,view
                                                │
                                                └─ TechnicalSheetCostService::calculate
                                                     (404 descartada → 409 estado → aptidão → D-2 → 422)
```

**Consequência para a demo:** qualquer resposta do agente herda **exatamente** o que aquele usuário pode ver. Não há superfície nova de dados, nem necessidade de credencial adicional.

### 1.3 Onde um assistente pode entrar (e por que ali)

| Ponto de entrada | Alcance | Custo de adoção | Veredito |
|---|---|---|---|
| **Painel do Super Agente** (`#super-agent-panel`, `SuperAgentTrigger` usado em **18 pontos** — 17 telas/módulos + o cabeçalho global; o CodeGraph reporta 36 referências porque conta import **e** uso) | global (cabeçalho) e contextual (por tela) | **zero** navegação nova; o diálogo já tem foco preso, `Escape`, retorno de foco e `z-index: 1150` | **Recomendado** |
| Rota nova `/assistente` | 1 tela | exige item de menu/migration (`modules.order`) e nova navegação | rejeitado (custo e risco sem ganho) |
| Widget flutuante novo | global | CSS/`z-index`/a11y novos, concorre com o gatilho existente | rejeitado |
| Trocar a tela de Fichas técnicas por um chat | 1 tela | perde a demonstração do produto real | rejeitado |

O painel atual é declaradamente provisório (`SuperAgentPanel.tsx:43-45`: *"Diálogo central provisório desta fase"*), o que dá **respaldo documental** para evoluí-lo sem contradizer a fase anterior (`GRAF-UI-02.3` / `GRAF-UI-02.3.1`).

### 1.4 Arquivos relevantes

| Arquivo | Papel | Uso na demo |
|---|---|---|
| `frontend/components/super-agent/SuperAgentTrigger.tsx` | botão de abertura (global/contextual) | **não alterar** |
| `frontend/components/super-agent/SuperAgentPanel.tsx` | diálogo (`role="dialog"`, foco preso, `Escape`, restaura foco) | receber o assistente no corpo |
| `frontend/components/super-agent/SuperAgent.module.css` | layout do painel (`max-width: 520px`, `z-index: 1150`) | receber estilos de mensagem/estado |
| `frontend/lib/superAgent.ts` | `SUPER_AGENT_NAME`, `SUPER_AGENT_PANEL_ID`, contexto | manter contrato |
| `frontend/services/technicalSheetService.ts` | `list`, `find`, `cost` (`:898-904`) | intenções de ficha e custo |
| `frontend/services/materialService.ts` | materiais (`reference_cost`, `unit`, `unit_label`) | intenção de material |
| `frontend/services/productiveResourceService.ts` | recursos (`hourly_cost`, `fixed_setup_cost`) | intenção de recurso |
| `frontend/services/api.ts` | axios + interceptor 401 | herdado, sem mudança |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetCostPanel.tsx` | painel "Custo estimado" | referência de formatação pt-BR |
| `backend/app/Modules/TechnicalSheets/Routes/api.php` | rotas + permissões | somente leitura |
| `backend/app/Modules/TechnicalSheets/Controllers/TechnicalSheetController.php` | `index`, `show`, `cost` | contrato usado pelo agente |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php` | busca (`code`/`name`/produto) e status derivado | base da resolução por nome |

---

## 2. Dados e APIs disponíveis (todos somente leitura)

### 2.1 Volumes reais no banco de desenvolvimento (27/10/2026)

Consultado por `artisan tinker` com `DB::table(...)` — nenhuma escrita.

| Entidade | Quantidade | Observação |
|---|---|---|
| `technical_sheets` | **10** | 1 descartada (`id 29`, "Ficha descartavel 407447") — não aparece na listagem |
| `technical_sheet_versions` | **12** | **8 ativas** + **4 rascunhos** |
| `materials` | **5** | todas ativas, **todas com custo > 0** |
| `productive_resources` | **3** | todos ativos, todos com `hourly_cost` > 0 |
| `productive_operations` | **8** | todas ativas |
| `catalog_items` | **5** | — |
| `companies` | **1** | contexto único (não há troca de empresa na demo) |

**Leitura importante:** não há mais pendência de custo zero (D-2) nos dados de desenvolvimento — o que antes impedia a homologação numérica do motor hoje **não bloqueia a demonstração**.

### 2.2 Endpoints usados pela demonstração (medidos agora)

| Endpoint | Permissão | Resposta real | Latência medida |
|---|---|---|---|
| `GET /api/v1/technical-sheets?per_page=100` | `productive.technical_sheets,view` | **200**, `meta.total = 9` (10 − 1 descartada) | 31 / 33 / 41 ms |
| `GET /api/v1/technical-sheets?status=active&per_page=100` | idem | **200**, `meta.total = 8` | — |
| `GET /api/v1/technical-sheets/{id}` | idem | **200**, traz `versions[]` com `id`, `version`, `status`, `calculation_ready`, `calculation_blockers[]` | — |
| `GET /api/v1/technical-sheets/{id}/versions/{vid}/cost?quantity=N` | idem | **200** com `totals` (`materials`, `time`, `setup`, `outsourced`, `total`, `unit_cost`) · **409** se a versão não está ativa (D-5) · **422** se houver pendência | **53 / 54 / 78 / 80 / 167** ms |
| `GET /api/v1/materials?per_page=5` | `productive.materials,view` | **200**, `meta.total = 5` | — |
| `GET /api/v1/productive-resources?per_page=5` | `productive.resources,view` | **200**, `meta.total = 3` | — |
| `GET /api/v1/materials?search=ACM` | idem | **200**, `total = 1` → `HML04B-ACM` / R$ 187,4500 / `square_meter` | — |
| `GET /api/v1/productive-resources?search=digital` | idem | **200**, `total = 2` → `HML-BASE02` R$ 192,4000 e `HML-021A` R$ 190,5000 | — |
| `GET /api/v1/technical-sheets?q=LUM` | `productive.technical_sheets,view` | **200**, `total = 1` → ficha 32 | — |
| `GET /api/v1/technical-sheets?q=ADE` | idem | **200**, `total = 3` → 33 (código), 28 e 180 (casamento em outro campo) | exige ranking (§2.5 A-07) |

**Consequência:** o tempo de resposta é compatível com uma conversa por voz (o gargalo real será a transcrição, não a API).

> **Atenção de contrato:** o parâmetro de busca **não é uniforme** entre módulos. Fichas técnicas usam **`q`**; materiais e recursos usam **`search`**. Usar o parâmetro errado devolve a **lista completa sem erro** — falha silenciosa perigosa em demo.

### 2.3 Achado A-01 — `current_version` **não** é a versão ativa

Este é o achado técnico mais importante para a implementação, e ele **já se manifestou na medição**:

| Ficha | `current_version` na listagem | Versão realmente ativa | Resultado ao usar `current_version` |
|---|---|---|---|
| 28 `HML04B-407447` | id **43** / nº 7 / **rascunho** | id **32** / nº 1 | **409** `version.not_active` |
| 30 `HML04B-DIG-407447` | id **44** / nº 2 / **rascunho** | id **35** / nº 1 | **409** `version.not_active` |
| 181/182/183, 31/32/33 | id ativo | mesma | **200** |

O detalhe da ficha (`GET /technical-sheets/{id}`) devolve `versions[]` com `id`, `version`, `status` e `calculation_ready`, e **não possui** o campo `active_version` (verificado: a chave **não existe** na resposta — `undefined`). O campo `current_version` **existe, mas é a versão corrente do ponto de vista da ficha** — na ficha 28 ele aponta para o **rascunho id 43 / nº 7**, enquanto a versão ativa é `id 32 / nº 1`. Portanto a regra obrigatória do agente é:

```
1) GET /technical-sheets?q=<nome ou código>          → localiza a ficha
2) GET /technical-sheets/{id}                        → versions[]
3) versaoAtiva = versions.find(v => v.status === 'active')
4) GET /technical-sheets/{id}/versions/{versaoAtiva.id}/cost?quantity=<N>
```

Se o passo 3 falhar → responder **"esta ficha não tem versão ativa; o custo só é calculado sobre a versão ativa"** (é o caso da ficha 180, que só tem rascunho).

### 2.4 Números reais de ensaio (Q = 1 e Q = 3)

Lidos agora do motor, resolvendo a versão ativa pelo detalhe. **Valores reais — não são maquete.**

| Ficha | Código | Versão | Q=1 (total) | Custo unitário | Q=3 (total) | `setup_batches` |
|---|---|---|---|---|---|---|
| 31 | `HML04B-ACM-407447` | 36 | **R$ 302,7803** | R$ 302,780292 | **R$ 908,3409** | 3 |
| 32 | `HML04B-LUM-407447` | 37 | **R$ 456,5600** | R$ 456,560000 | **R$ 1.369,6800** | 3 |
| 33 | `HML04B-ADE-407447` | 38 | **R$ 580,6447** | R$ 580,644667 | **R$ 1.741,9340** | 3 |
| 181 | `HML-R13F42-MOA` | 211 | **R$ 302,7803** | R$ 302,780292 | **R$ 908,3409** | 3 |
| 182 | `HML-R13F42-MOB` | 212 | **R$ 450,7000** | R$ 450,700000 | **R$ 1.352,1000** | 3 |
| 183 | `HML-R13F42-MOC` | 213 | **R$ 705,2167** | R$ 705,216667 | **R$ 2.115,6500** | 3 |

Decomposição disponível na resposta (exemplo real, ficha 183 / Q=3): `materials 1.124,7000` + `time 817,7000` + `setup 173,2500` (`setup_stage 105,0000` + `setup_resource 68,2500`) + `outsourced 0,0000` = **R$ 2.115,6500**.

As outras duas fichas com status ativo — cujo `current_version` é rascunho — também calculam pela **versão ativa** (verificado agora): **ficha 28 → R$ 195,1747** e **ficha 30 → R$ 123,4678** para Q=1 (200). Total: **8/8 fichas ativas calculáveis**.

**Atenção de roteiro:** as fichas **31 e 181 têm totais idênticos** (mesma composição de dados). Para a plateia, escolher **32, 33 e 183**, que têm valores distintos e cobrem separação de preparação (etapa × recursos).

**Cadastros reais disponíveis para as perguntas de custo unitário:**

| Material | Custo | Unidade |
|---|---|---|
| `HML04B-PAPEL` — Papel couche 300g (04.B) | **R$ 2,3470** | folha |
| `HML04B-ACM` — Placa ACM 3mm (04.B) | **R$ 187,4500** | m² |
| `HML04B-LED` — Módulo LED branco (04.B) | **R$ 12,7500** | un |
| `HML04B-ADESIVO` — Adesivo vinílico (04.B) | **R$ 38,9000** | m² |
| `HML-BASE01` — Papel couché 300g (homologação) | **R$ 1,8590** | folha |

| Recurso | Custo/hora | Preparação fixa |
|---|---|---|
| `HML-BASE02` — Impressora digital HML | R$ 192,4000 | R$ 22,7500 |
| `HML-021B` — Impressora offset legada HML | R$ 210,5000 | R$ 35,7500 |
| `HML-021A` — Impressora digital HML 02.1 | R$ 190,5000 | R$ 45,9000 |

### 2.5 Anomalias de dados que precisam entrar no roteiro do apresentador

| ID | Anomalia | Impacto | Tratamento |
|---|---|---|---|
| **A-02** | 2 das 8 fichas ativas respondem **409** se o consumidor usar `current_version` (fichas 28 e 30, cujo `current_version` é rascunho) | Se a pergunta cair nessas fichas, o agente precisa responder a verdade em vez de errar | Resolução pela versão ativa (§2.3) — **com ela as 8 fichas respondem 200** (28 → R$ 195,1747; 30 → R$ 123,4678 em Q=1) |
| **A-03** | Todos os registros são de **homologação** e carregam `HML`/`407447` no código e no nome | A plateia vê códigos técnicos; pode parecer "ambiente de teste" | Decisão de produto: dizer a verdade ("base de homologação, mesma do motor em produção") **ou** autorizar renomeação (exige escrita — fora do escopo desta rodada) |
| **A-04** | Duas fichas com total idêntico (31 e 181) | Pergunta repetida devolve o mesmo número e parece "resposta pronta" | Usar 32 / 33 / 183 no roteiro |
| **A-05** | Dois materiais com nome quase igual ("Papel couché 300g (homologação)" × "Papel couche 300g (04.B)") e duas impressoras digitais (R$ 192,40/h × R$ 190,50/h) | Ambiguidade real: o agente precisa **escolher** ou **listar as duas** | Regra: se houver mais de um resultado, listar até 3 com código e valor e pedir refinamento — **sem inventar** |
| **A-06** | Ficha 180 sem versão ativa (só rascunho) e ficha 29 descartada (fora da listagem) | Perguntas sobre elas não têm custo | Mensagem própria para "sem versão ativa"; ficha descartada nem aparece na busca |
| **A-07** | A busca é **substring livre sobre vários campos** e isso gera falsos positivos: `?q=ADE` devolve **3** fichas (33 pelo código, 28 e 180 porque `HML04B-ADESIVO` / "modalidades" casam em outro campo) e `?q=ACM` devolve **5** (as quatro fichas R13-F4.2 cujo *produto* é `HML04B-ACM` + a ficha 31) | Sem ranking, o agente pode responder o custo da **ficha errada** — o pior erro possível em palco | **Ranking obrigatório no cliente**: (1) código idêntico, (2) código contém o termo, (3) nome contém, (4) `catalog_item_code`/`notes`; se o topo não for inequívoco, **listar 2–3 e pedir confirmação** |
| **A-08** | Fichas 180–183 compartilham o **mesmo produto** (`HML04B-ACM`) e nomes "HML R13-F4.2 — MO-A/B/C/D" | Uma pergunta sobre "placa ACM" casa com 5 fichas | Usar essa ambiguidade **de propósito** como demonstração de honestidade (ou evitar no roteiro) |

### 2.6 Dados reais × dados demonstrativos

| Item | Classificação | Observação |
|---|---|---|
| Fichas 28/30/31/32/33/180/181/182/183 e suas versões | **REAL** (banco de desenvolvimento) | criadas por rodadas anteriores de homologação (GRAF-BASE-04.B, 04.C1, R13-F2/F3/F4.2) |
| Materiais, recursos e operações | **REAL** | idem |
| Totais de custo (§2.4) | **REAL** — calculados pelo motor E8 na hora da consulta | o relatório apenas transcreve a resposta |
| Falas do agente, rótulos e mensagens de erro | **A CONSTRUIR** (IA-DEMO-02) | texto determinístico, versionado no código |
| Reconhecimento de fala e síntese | **REAL** (API do navegador) | sem serviço contratado |
| Qualquer "resposta de IA generativa" | **INEXISTENTE** | não há provedor integrado |

> **Regra de honestidade desta demonstração:** nenhum número será "decorado" na interface. Todo valor exibido/falado virá de uma resposta de API no momento da pergunta — por isso as perguntas precisam ser montadas de forma que o número possa ser lido em voz alta como "o motor respondeu X", e não como um roteiro fixo.

---

## 3. Estado da infraestrutura de IA e de voz

### 3.1 Inteligência artificial: **nada existe** (confirmado)

| Verificação | Comando/arquivo | Resultado |
|---|---|---|
| Dependências PHP de IA | busca em `backend/composer.json` por `openai\|anthropic\|gemini\|whisper\|llm` | **0 ocorrências** |
| Chamadas HTTP de saída no domínio | busca em `backend/app` por `Http::(get\|post\|put\|withToken)` | **0 ocorrências** |
| Chaves de IA no ambiente | chaves de `backend/.env` com padrão de IA | **0 chaves** |
| Dependências JS de IA/voz | `frontend/package.json` | nenhuma (`next`, `react`, `axios`, `date-fns`, `lucide-react`, `recharts`…) |
| Uso de voz no frontend | busca por `SpeechRecognition\|speechSynthesis\|MediaRecorder\|getUserMedia` | **0 ocorrências** |
| Endpoint de IA | `routes/api.php` + `Modules/*/Routes/api.php` | **nenhum** |
| Natureza do Super Agente | `SuperAgentPanel.tsx` | casca visual; `aria-disabled` no campo; sem `fetch`/`axios` |

**Conclusão:** qualquer "IA" da demonstração nasce nesta rodada. Não há nada a reutilizar além do **painel** (que resolve a parte visual e de acessibilidade) e dos **serviços de dados** (que resolvem a parte factual).

### 3.2 Voz no navegador: **disponível e medido**

Sonda CDP em Chrome real (HeadlessChrome/156, macOS 10.15.7) navegando em `http://localhost:8090/login`:

| Capacidade | Resultado | Consequência |
|---|---|---|
| `window.isSecureContext` | **`true`** | a Web Speech API não é bloqueada por origem insegura |
| `SpeechRecognition` / `webkitSpeechRecognition` | **`true` / `true`** | entrada de voz disponível **sem** serviço externo |
| `SpeechSynthesis` + `SpeechSynthesisUtterance` | **`true` / `true`** | saída de voz disponível |
| Vozes disponíveis | **19** (após o evento `voiceschanged`; **0** se lidas imediatamente — armadilha real de implementação) | é obrigatório esperar `voiceschanged` antes de falar |
| Voz pt-BR | **`pt-BR` → "Google português do Brasil"** (`localService: false`) | a síntese em português depende de rede, mas **funciona** (egress verificado) |
| Idiomas distintos | **18** | há alternativa pt-PT (não recomendada) |
| `navigator.mediaDevices.getUserMedia` | **`true`** | caminho de gravação existe |
| `MediaRecorder` | **`true`**, com `audio/webm;codecs=opus` | fallback de áudio existe (não necessário no MVP) |
| Cabeçalhos da origem | `curl -I http://localhost:8090/login` **sem** `Permissions-Policy` e **sem** CSP | microfone não é bloqueado por header |
| Egress para reconhecimento | `www.google.com` → **200**; `speech-api/v2/recognize` → **400** (esperado sem parâmetros) | o serviço de reconhecimento do Chrome é alcançável |

Configuração padrão do reconhecedor no Chrome (a ser ajustada no código): `lang` **vazio** (precisa ser `pt-BR`), `continuous: false`, `interimResults: false`, `maxAlternatives: 1`.

### 3.3 O que a sonda **não** prova (e como mitigar)

| Lacuna | Risco na demo | Mitigação |
|---|---|---|
| Transcrição com microfone físico | ruído de salão, eco, sotaque | **fallback de texto sempre visível** + ensaio no local (§7.6) |
| Permissão de microfone já concedida | popup do Chrome no palco quebra o ritmo | conceder antes, no perfil usado; o agente **detecta** `not-allowed` e cai para texto com mensagem clara |
| Vozes remotas dependem de rede | falha de internet no evento | checar `voices.length` antes; se 0, o agente responde por texto e avisa; opção de voz `pt-PT`/local como 2ª tentativa |
| Chrome ≠ Firefox/Safari | se o palco usar outro navegador | **exigir Chrome/Edge** no computador da apresentação |

### 3.4 Checklist de ambiente para o dia 28/10

1. Chrome (ou Edge) atualizado no computador da apresentação, **mesmo perfil** do ensaio.
2. Acesso a `http://localhost:8090` (ou ao host da demo) com backend e frontend de dev no ar — 7 containers de dev (+1 MySQL de testes).
3. **Microfone** conectado/testado e permissão de microfone concedida para a origem antes de começar.
4. Internet disponível (necessária para as vozes remotas `pt-BR` e para o reconhecimento do Chrome).
5. Volume do sistema em nível audível e **não** em mudo; janela do navegador em 1600 × 1000 (mesmo enquadramento das evidências).
6. Sessão já autenticada (a demo não deve gastar tempo com login) — ou login preparado com as credenciais de dev fora do repositório.

---

## 4. As cinco perguntas viáveis (≤5, todas com dado real)

Critério de escolha: **cada pergunta precisa (a) ter endpoint existente, (b) devolver um número ou lista real, (c) poder ser dita em voz alta em ≤ 2 frases, (d) não depender de dado inexistente.**

| # | Pergunta (como o apresentador fala) | Intenção | Chamadas de API | Resposta esperada (real) | Lacunas |
|---|---|---|---|---|---|
| **Q1** | "Quais fichas técnicas estão ativas?" | `sheets.list` | `GET /technical-sheets?status=active&per_page=100` | **"São 8 fichas ativas. As três primeiras: LUM, ADE e ACM."** | a lista traz 8; a ficha 180 (só rascunho) **não** aparece — não prometer custo das 8 sem checar, mas todas as 8 calculam |
| **Q2** | "Qual o custo de 3 lotes da ficha LUM?" | `sheets.cost` | `GET /technical-sheets?q=LUM` → `GET /{id}` → `GET /{id}/versions/{ativa}/cost?quantity=3` | **"R$ 1.369,68 no total, R$ 456,56 por lote, com preparação em 3 lotes."** | depende de a fala ser transcrita com "LUM" reconhecível — o agente deve aceitar também "luminoso"/código |
| **Q3** | "E da ADE?" (continuação) | `sheets.cost` (contexto) | reaproveita a intenção e troca a entidade | **"R$ 1.741,93 no total, R$ 580,64 por lote."** | `?q=ADE` devolve **3** fichas → só o **ranking** (código idêntico/contém) chega à ficha 33 (A-07) |
| **Q4** | "Quanto custa o metro quadrado da placa ACM?" | `materials.cost` | `GET /materials?search=ACM` (**`total = 1`**, verificado) | **"A placa ACM 3 mm da base 04.B está a R$ 187,45 o metro quadrado."** | resposta sem ambiguidade; cuidado com o parâmetro `search` (não é `q`) |
| **Q5** | "Qual o custo por hora da impressora digital?" | `resources.cost` | `GET /productive-resources?search=digital` (**`total = 2`**, verificado) | **"A impressora digital HML 02.1 custa R$ 190,50 por hora; a HML base, R$ 192,40 por hora."** | **ambíguo de propósito**: 2 digitais → o agente lista as duas e pede refinamento (demonstra honestidade, não invenção) |

**Por que essas cinco:** cobrem três módulos diferentes (fichas, materiais, recursos), exibem **aritmética real** do motor (§2.4), mostram **contexto conversacional** (Q2→Q3) e terminam em uma **ambiguidade tratada corretamente** (Q5) — que é o que diferencia um assistente confiável de um gerador de texto plausível.

### 4.1 Perguntas descartadas (e por quê)

| Pergunta tentadora | Por que **não** entra |
|---|---|
| "Crie uma ficha técnica para o cliente X" | exige **escrita** (`POST`) — risco alto e fora do escopo somente leitura |
| "Qual foi meu faturamento no mês?" | não há módulo financeiro com dados neste ambiente |
| "Qual a margem dessa ficha?" | não há preço de venda/negociação nos dados |
| "Quando esse pedido será entregue?" | não há módulo de produção/prazo com dados |
| "Quanto gastei de papel em outubro?" | não há consumo real; só custo de referência |
| "Ative a versão 3 da ficha LUM" | escrita + regras de versão (409/ativa) — risco desnecessário |
| "Explique a diferença entre offset e digital" | seria texto genérico de LLM — **não existe** e não pode ser inventado |

### 4.2 Perguntas de segurança (fora do roteiro, mas prontas)

Se a plateia arriscar uma pergunta fora das cinco, o agente **não pode** alucinar. Mensagem padrão:

> "Não tenho esse dado no sistema. Posso mostrar o custo de uma ficha, o custo de um material ou o custo por hora de um recurso."

Isso é uma **decisão de projeto**, não um efeito colateral: o agente só responde o que veio de API.

---

## 5. Abordagem recomendada

### 5.1 Opção A — agente determinístico de intenções + APIs reais + voz do navegador

**Como funciona:** a fala é transcrita pelo Chrome; o texto passa por uma **normalização** (minúsculas, remoção de acentos, sinônimos de domínio: *custo → custo/preço/valor*, *lote → lote/tiragem*, *"por hora" → hora*) e por um **conjunto ordenado de padrões** (intenções). Cada intenção sabe **qual endpoint chamar**, **como resolver a entidade** (nome/código) e **qual frase montar** com o número devolvido. A resposta é exibida e falada por `speechSynthesis`.

```
voz ──▶ SpeechRecognition (pt-BR)
          └─▶ texto ──▶ normalizador ──▶ roteador de intenções (ordem fixa, sem LLM)
                                            ├─ sheets.list  → GET /technical-sheets?status=active
                                            ├─ sheets.cost  → GET /technical-sheets?q=… → /{id} → /cost
                                            ├─ materials.cost → GET /materials?search=…
                                            ├─ resources.cost → GET /productive-resources?search=…
                                            └─ (nenhuma)     → "não tenho esse dado"
                                                     │
                                    frase pt-BR montada com o valor REAL da API
                                                     └─▶ tela + speechSynthesis (pt-BR)
```

**Vantagens:** previsível (mesma fala → mesma ação), auditável (a resposta cita o endpoint), sem credencial externa, sem backend, sem dependência nova, latência dominada por 50–170 ms de API, testável por CDP com texto (sem microfone).
**Limites:** não entende fala fora dos padrões; não gera texto novo; o vocabulário precisa ser declarado (≈150 linhas de dados).

### 5.2 Opção B — LLM real (function calling / RAG)

**Como funcionaria:** endpoint novo no backend (`POST /assistant/ask`) que envia a pergunta + definições de ferramentas ao provedor; o modelo escolhe a ferramenta, o backend executa as consultas e devolve a frase.

**O que exige, hoje inexistente:** provedor escolhido + **credencial/contrato**, dependência nova (`openai-php`/`google`), endpoint + middleware + testes, política de PII/registro de prompt, revisão de segurança e custo por minuto de demo. **Nenhum desses itens existe** (§3.1) e nenhum é autorizável + implementável + testado até 28/10 com o nível de evidência que o produto exige.

### 5.3 Opção C — roteiro "maquete" (respostas pré-gravadas, sem API)

**Como funcionaria:** as cinco respostas são constantes no código; a voz é real, os dados não.

**Por que rejeitar:** quebra a regra de honestidade (§2.6), é frágil a pergunta fora do roteiro (a plateia percebe), e **desperdiça** o ativo mais forte da empresa — um motor de custo que responde de verdade em <200 ms. Também é desnecessária: a Opção A custa o mesmo esforço e entrega dado vivo.

### 5.4 Comparativo

| Critério | **A — intenções + API** | **B — LLM** | **C — maquete** |
|---|---|---|---|
| Viável até 28/10 | **Sim** (≈14 h) | **Não** | Sim (≈6 h) |
| Fidelidade ao produto | **Alta** (motor real) | Alta | **Nula** |
| Previsibilidade em palco | **Alta** (determinística) | Média (variação de resposta) | Alta, mas frágil fora do roteiro |
| Dependência externa | **Nenhuma** | Provedor + chave + custo | Nenhuma |
| Backend/migration | **Não** | Sim | Não |
| Risco de alucinação | **Zero** (por construção) | Real | N/A |
| Voz bidirecional | **Sim** (navegador) | Sim | Sim |
| Evidência verificável (CDP) | **Sim**, com texto | Difícil (resposta não determinística) | Sim, mas irrelevante |
| Esforço | **14 h** | ≥40 h + aprovações | 6 h |

### 5.5 Recomendação

**Opção A**, com fallback de texto, e **fala explícita** na apresentação: *"este é um assistente de voz com intenções de domínio — ele não inventa; ele consulta o motor de custo do produto e nos diz o que voltou"*.

Justificativa ancorada em fatos medidos nesta rodada:

1. **Não há nada de IA a reutilizar** (§3.1) — qualquer caminho "generativo" começa do zero.
2. **A voz já é nativa no navegador** (§3.2) — não há serviço a contratar.
3. **Os dados são reais e rápidos** (§2.2, §2.4) — a demonstração vende o produto, não o truque.
4. **O painel já existe em 18 pontos** (§1.3) — não há navegação/menu/migration a tocar.
5. **Zero escrita**: o pior defeito em uma demo com investidores é alterar dados; a Opção A só faz `GET`.

> Se o objetivo comercial exigir *"IA generativa"* como mensagem, isso é uma decisão de posicionamento — e, tecnicamente, **não cabe até 28/10**. A Opção A pode ser apresentada como **"assistente por voz com IA de domínio"**, desde que a natureza determinística seja dita (ver **R-09**).

---

## 6. Esforço, riscos e impedimentos

### 6.1 Esforço estimado (Opção A)

| Etapa | Conteúdo | Horas |
|---|---|---|
| **A** — núcleo de intenções | `frontend/lib/superAgentDemo.ts`: normalização (acentos, sinônimos), padrões ordenados, extração de quantidade ("3 lotes", "três"), formatação pt-BR e vocabulário de resposta | **3** |
| **B** — voz | `useSpeechInput`/`useSpeechOutput`: detecção de recurso, `voiceschanged`, `pt-BR`, estados `voz ouvindo / transcrevendo / falando`, cancelamento, tratamento de `not-allowed`/`network` | **2** |
| **C** — interface | `SuperAgentAssistant.tsx` no corpo do painel existente + estilos no `SuperAgent.module.css` (mensagem do usuário, resposta com fonte, estado de "consultando", botão de microfone, área de texto) | **3** |
| **D** — integração de leitura | chamadas pelos serviços existentes, resolução de ficha → versão ativa → custo, tratamento de 409/422/vazio com frases específicas | **2** |
| **E** — verificação | roteiro CDP (6 cenários por texto, sem microfone) + capturas + `*-qa.json` + seção de evidência | **3** |
| **F** — fechamento | `tsc --noEmit`, `next build`, revisão de acessibilidade (foco, `aria-live`, teclado) e higiene (nenhuma escrita) | **1** |
| | **Total MVP (5 intenções)** | **14 h** |
| Corte enxuto | só Q1, Q2 e Q4 (3 intenções) + voz → **≈9 h** | — |
| Opcional | intenção de **navegar** ("abrir a ficha LUM") usando `router.push('/fichas-tecnicas?tab=versao&version=…')` | +1 h |

### 6.2 Janela até 28/10

| Cenário | Cabe? | O que entregar |
|---|---|---|
| **Dia 27/10 inteiro** (≈8 h focadas) | **Corte enxuto** | 3 intenções + voz + evidência; roteiro de apresentação com 3 perguntas |
| **27/10 + manhã de 28/10** (≈12–14 h) | **MVP completo** | 5 intenções, ambiguidade tratada, 6 cenários de evidência, ensaio |
| Sem disponibilidade dedicada | **Não recomendado** | usar apenas o produto atual (fichas + custo) sem voz; não improvisar no palco |

**Plano de corte (ordem de descarte, do menos ao mais crítico):** 1º Q5 (ambiguidade) → 2º Q4 (material) → 3º Q3 (continuidade) → 4º Q1 (lista). **Nunca** cortar: fallback de texto, mensagem de "não tenho esse dado" e o tratamento de 409/422.

### 6.3 Riscos

| ID | Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|---|
| **R-01** | Microfone não reconhece no salão (ruído/eco) | Média | Alto | campo de texto sempre visível e focado; ensaio no local; frases curtas no roteiro |
| **R-02** | Permissão de microfone negada no perfil do palco | Média | Médio | conceder antes; agente detecta `not-allowed` e informa "usando texto" sem quebrar |
| **R-03** | Internet indisponível → sem vozes remotas e sem reconhecimento | Baixa | Alto | checar `voices.length` na abertura; modo texto automático; opção de voz `pt-PT` se existir local |
| **R-04** | Navegador do palco não é Chrome/Edge | Baixa | Alto | exigir Chrome no checklist (§3.4); testar na máquina real |
| **R-05** | Fala transcrita erra o nome da ficha ("LUM" → "lume"/"luz") | **Alta** | Médio | sinônimos e tolerância (busca por nome **ou** código **ou** trecho) + **ranking** do A-07; se ambíguo, listar e pedir confirmação |
| **R-06** | Pergunta cai em ficha com **409** (28/30) ou sem versão ativa (180) | Média | Médio | resolução pela versão ativa (§2.3) + frase específica; **não** escolher essas fichas no roteiro |
| **R-07** | Pergunta fora do escopo na frente dos investidores | **Alta** | Médio | mensagem padrão (§4.2) + lista curta do que sabe fazer, falada |
| **R-08** | Voz de síntese cortada/lenta em frase longa | Média | Baixo | frases ≤ 2 orações; `speechSynthesis.cancel()` antes de falar; botão "parar" |
| **R-09** | **Comunicação**: apresentar determinístico como "IA generativa" | Média | **Alto** (credibilidade) | texto de apresentação escrito (IA-DEMO-02) dizendo o que é: intenções + dados reais |
| **R-10** | Tempo de implementação estoura a janela | Média | Alto | corte enxuto (§6.2) já definido; evidência mínima de 3 cenários |

### 6.4 Impedimentos e decisões pendentes

| ID | Item | Situação | Precisa de |
|---|---|---|---|
| **D-08** | Escopo do Super Agente: hoje é casca. Autorizar que ele passe a **consultar** (somente leitura) em vez de permanecer provisório | **Pendente de decisão** — este relatório recomenda a opção "consulta somente leitura" | **Autorização formal** para iniciar IA-DEMO-02 |
| **D-09** | Nomear a funcionalidade como **"assistente de voz com IA de domínio"** (não "IA generativa") | Recomendado | Concordância do responsável pela apresentação (R-09) |
| **D-10** | Base de dados é de **homologação** (`HML` nos códigos) | Aceitável tecnicamente | Decidir se diz na apresentação ou se autoriza renomear (exige escrita — **nova rodada**) |
| **D-11** | Ensaio obrigatório na máquina/local do evento | Não executado (não é o ambiente da medição) | Agendar 30 min antes da apresentação |

**Não são impedimentos** (verificados): backend no ar, dados com custo não zero, latência, contexto seguro, voz `pt-BR`, permissão de módulo do usuário, painel existente, ausência de `Permissions-Policy`.

---

## 7. Proposta mínima — IA-DEMO-02 (para autorização)

### 7.1 Escopo

**Dentro:**
- um assistente de **voz bidirecional** (fala → texto → consulta → resposta falada) no painel do Super Agente;
- **5 intenções** de leitura (Q1–Q5 da §4) sobre Fichas técnicas, Materiais e Recursos produtivos;
- fallback de **texto** completo (a demo funciona sem microfone);
- mensagens honestas para "sem versão ativa", 409, 422, lista vazia e pergunta fora do escopo;
- evidência em navegador real (roteiro CDP + capturas + relatório da fase).

**Fora (explicitamente):**
- qualquer `POST`/`PUT`/`PATCH`/`DELETE` (nenhuma escrita de negócio);
- backend novo, endpoint novo, migration, seeder, permissão nova;
- dependência npm nova (nem mesmo SDK de voz);
- LLM/provedor de IA de qualquer tipo;
- alteração de menu, `modules.order`, navegação ou `ui-kit.css`;
- troca do contrato de `SuperAgentTrigger` / `lib/superAgent.ts`;
- persistência de histórico de conversa (memória só em sessão).

### 7.2 Arquivos previstos

| Ação | Arquivo | Motivo |
|---|---|---|
| **criar** | `frontend/lib/superAgentDemo.ts` | núcleo puro: normalização, intenções, extração de quantidade, formatação pt-BR (sem React) |
| **criar** | `frontend/lib/superAgentVoice.ts` | detecção de recurso + `start/stop/cancel`, fila de vozes, `pt-BR` (guarda de SSR) |
| **criar** | `frontend/components/super-agent/SuperAgentAssistant.tsx` | corpo do assistente: mensagens, microfone, campo de texto, estados |
| **alterar** | `frontend/components/super-agent/SuperAgentPanel.tsx` | renderizar o assistente no lugar do bloco "indisponível" (mantendo `role="dialog"`, foco e `Escape`) |
| **alterar** | `frontend/components/super-agent/SuperAgent.module.css` | estilos de mensagem/estado/microfone (apenas neste módulo) |
| **criar** | `docs/reports/evidence/GRAF-IA-DEMO-02/gpros-ia-demo-02-qa.mjs` | roteiro CDP com 6 cenários + capturas |
| **criar** | `docs/reports/GRAF-IA-DEMO-02-relatorio.md` | relatório da fase |

**Não tocar:** `SuperAgentTrigger.tsx`, `lib/superAgent.ts`, `services/*`, `styles/ui-kit.css`, qualquer arquivo de backend.

### 7.3 Contrato das intenções (ordem de avaliação — a primeira que casa vence)

| Ordem | Intenção | Gatilhos (normalizados, sem acento) | Entidade | Parâmetro | Endpoint |
|---|---|---|---|---|---|
| 1 | `sheets.cost` | `custo` \| `preco` \| `valor` **+** `ficha` \| `lote` \| `tiragem` | ficha (nome/código) | quantidade (default **1**) | 3 chamadas (§2.3) |
| 2 | `sheets.list` | `quais` \| `listar` \| `lista` **+** `ficha` \| `fichas` | — | `status` = `active` | `GET /technical-sheets?status=active&per_page=100` |
| 3 | `materials.cost` | `material` \| `placa` \| `papel` \| `adesivo` \| `led` **+** `custo` \| `preco` | material (nome/código) | — | `GET /materials?search=…` |
| 4 | `resources.cost` | `recurso` \| `impressora` \| `maquina` **+** `custo` \| `hora` | recurso (nome/código) | — | `GET /productive-resources?search=…` |
| — | `unknown` | qualquer outro texto | — | — | **nenhuma chamada** |

Regras de robustez obrigatórias:
- **Quantidade**: aceitar `1..99` em algarismos ou palavras (`um`, `dois`, `três`…`dez`) e as unidades `lote/lotes`, `tiragem`, `milheiro`; ausência → `1`.
- **Contexto**: depois de `sheets.cost`, "e da ADE?" reaproveita a intenção e troca a entidade (janela de 1 turno).
- **Ambiguidade**: 0 resultados → "não encontrei"; 1 → responde; 2–3 → lista com código e valor e pede refinamento; >3 → pede refinamento com os 3 primeiros.
- **Ranking (obrigatório, A-07)**: a busca é substring livre sobre código, nome, notas **e produto** — ordenar os resultados por (1) código idêntico, (2) código contém, (3) nome contém, (4) `catalog_item_code`/`notes`; só responder automaticamente se o item do topo tiver pontuação **estritamente** maior que o segundo.
- **Nunca** inferir custo, margem, prazo ou preço de venda.

### 7.4 Fluxo de uma pergunta (passo a passo)

1. Usuário aperta o microfone (ou `Enter` no campo de texto).
2. `SpeechRecognition` (`lang: 'pt-BR'`, `interimResults: false`) transcreve; o texto aparece na conversa **imediatamente** (mesmo que a intenção não exista).
3. `resolveIntent(texto)` devolve `{ intent, entity, quantity }`.
4. O assistente mostra "consultando…" (`aria-live="polite"`) e executa as chamadas pelos serviços existentes.
5. Em sucesso, monta a frase com os valores de API e mostra o **rodapé de origem** (ex.: `ficha 32 · versão 37 · Q=3`).
6. Fala a frase com `speechSynthesis` (voz `pt-BR`, `rate` ≈ 1.0) e reabilita o microfone.
7. Em erro (`409`/`422`/rede), mostra a frase específica **sem** falar número nenhum e sem repetir a pergunta como se fosse resposta.

### 7.5 Regras de resposta (formatação)

| Situação | Fala/texto |
|---|---|
| Custo de ficha | "A ficha {código}, versão {n}, fica em R$ {total} para {q} lote(s) — R$ {unit} por lote." |
| Lista de fichas | "São {n} fichas ativas: {até 3 nomes}." |
| Material | "{nome} está a R$ {custo} por {unidade}." |
| Recurso | "{nome} custa R$ {hourly} por hora, com preparação de R$ {fixo}." |
| Sem versão ativa | "Essa ficha só tem rascunho; o custo é calculado sobre a versão ativa." |
| 409 | "O custo é calculado sobre a versão ativa desta ficha — não sobre o rascunho." |
| 422 | "O motor recusou o cálculo: falta {n} pendência(s) de cadastro nesta ficha." |
| Fora do escopo | "Não tenho esse dado no sistema. Posso mostrar custo de ficha, de material ou de recurso." |

Valores monetários: `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`; **para a fala**, arredondar para centavos (nunca 4 casas — "trezentos e dois reais e setenta e oito centavos", não "trezentos e dois vírgula setenta e oito zero três").

### 7.6 Critérios de aceite (verificáveis)

| ID | Critério | Como provar |
|---|---|---|
| **CA-01** | As 5 perguntas produzem, por **texto**, exatamente os números da §2.4 | roteiro CDP compara com o valor lido da API na mesma execução |
| **CA-02** | A fala é acionada com `pt-BR` e há **voz selecionada** (`voices.length > 0`) | asserção no roteiro após `voiceschanged` |
| **CA-03** | Sem microfone/permissão, a demo continua por texto com mensagem clara | cenário com `SpeechRecognition` ausente (`--disable-features`) e com `not-allowed` |
| **CA-04** | Pergunta fora do escopo → mensagem padrão, **zero requisição** | contador de requisições no roteiro |
| **CA-05** | Ficha sem versão ativa → mensagem própria; ficha 28/30 → não gera 409 na tela | cenário dedicado |
| **CA-06** | **Nenhuma** escrita de negócio (só `GET` + `POST /auth/login`) | logger de método no roteiro + snapshot antes/depois |
| **CA-07** | Teclado: `Tab` chega ao microfone e ao campo, `Enter` envia, `Escape` fecha o painel e devolve foco ao gatilho | asserções de foco |
| **CA-08** | `tsc --noEmit` e `next build` exit 0 | log dos comandos |
| **CA-09** | Portal do painel: nada de `console.error` no caminho feliz | contador de console no roteiro |

### 7.7 Plano de verificação (evidência)

- **Roteiro**: `docs/reports/evidence/GRAF-IA-DEMO-02/gpros-ia-demo-02-qa.mjs` (Chrome headless + CDP, login real, janela **1600 × 1000**, como nas rodadas anteriores do produto).
- **Cenários (6)**: V1 lista de fichas ativas · V2 custo LUM Q=3 · V3 continuidade "e da ADE?" · V4 material ACM · V5 ambiguidade dos recursos · V6 fora do escopo (zero requisições) + V7 degradação sem voz.
- **Saídas**: `ia-demo-02-qa.json` + capturas numeradas (`01-…` a `08-…`) + `*-qa-run.log`, `*-tsc.log`, `*-next-build.log` na mesma pasta.
- **Honestidade da evidência**: os valores esperados são **lidos da API na execução** (não digitados no roteiro) — mesma disciplina das rodadas `GRAF-BASE-04.*`.

### 7.8 O que este relatório **não** autoriza

Nada é implementado até haver autorização explícita. Em particular: **não** iniciar IA-DEMO-02, **não** renomear dados de homologação, **não** instalar dependências, **não** criar endpoint, **não** commitar.

---

## 8. Anexos

### 8.1 Comandos de verificação e resultados (reproduzíveis)

| # | Comando | Resultado |
|---|---|---|
| 1 | `docker ps --format '{{.Names}}\t{{.Status}}'` | **8** containers **do GPROS** no ar: 7 de dev (`nginx`, `backend`, `frontend`, `mysql`, `redis`, `worker`, `scheduler`) + `gpros_grafica_tests_mysql`, todos `Up 25 hours` (a máquina hospeda também 2 containers de outro produto, `appcrm_*`, sem relação com esta demo) |
| 2 | `curl -s -o /dev/null -w '%{http_code}' http://localhost:8090/login` | **200** |
| 3 | `curl -sI http://localhost:8090/login` | sem CSP, sem `Permissions-Policy` |
| 4 | `curl -s -o /dev/null -w '%{http_code}' https://www.google.com` | **200** (egress OK) |
| 5 | `docker exec gpros_grafica_dev_mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -B -e "SELECT COUNT(*) FROM gpros_grafica_dev.<tabela>"'` | **10** fichas · **12** versões (**8 ativas**, **4 rascunhos**) · **5** materiais · **3** recursos · **8** operações · **5** `catalog_items` · **1** empresa |
| 6 | `node /tmp/gpros-ia-demo-sheets.mjs` | `total = 9` (lista), `total = 8` (`status=active`) |
| 7 | `node /tmp/gpros-ia-demo-detail.mjs` / `-detailkeys.mjs` | chaves do detalhe **sem** `active_version`; ficha 28: `current_version` = 43 (draft) e ativa = 32 (v1) |
| 8 | `node /tmp/gpros-ia-demo-rehearsal.mjs` | 6 × 200 com os totais da §2.4 + 2 × 409 quando `current_version` é rascunho (a rodada 17 corrige o método: resolvendo `versions[].status === 'active'`, são **8 × 200**) |
| 9 | `node /tmp/gpros-ia-demo-latency.mjs` | `cost` 167/80/54/78/53 ms · `list` 41/33/31 ms |
| 10 | `node /tmp/gpros-ia-demo-voice-probe.mjs` | `secureContext: true`, `SpeechRecognition: true`, `speechSynthesis.voices: 19`, `pt-BR` presente, `MediaRecorder: true` |
| 11 | `node /tmp/gpros-ia-demo-search.mjs` | `materials?search=ACM` → **1**; `resources?search=digital` → **2**; `sheets?q=LUM` → **1**; `sheets?q=ADE` → **3**; `sheets?q=ACM` → **5** |
| 12 | `node /tmp/gpros-ia-demo-search2.mjs` | `sheets?q=R13F42` → **4**; `sheets?q=luminoso` → **1**; `materials?search=AC` → **5** (substring livre) |
| 13 | `grep -R "SpeechRecognition\|speechSynthesis\|MediaRecorder\|getUserMedia" frontend` | 0 ocorrências no produto |
| 14 | `grep -R "openai\|anthropic\|gemini\|whisper" backend/composer.json frontend/package.json` | 0 ocorrências |
| 15 | `MaterialIndexRequest` / `ProductiveResourceIndexRequest` / `TechnicalSheetIndexRequest` | `search` (materiais/recursos) × `q` (fichas) — parâmetros **distintos** |

### 8.2 Artefatos de sonda (temporários, fora do repositório)

| Arquivo | Função |
|---|---|
| `/tmp/gpros-ia-demo-voice-probe.mjs` | sonda de capacidades de voz (Web Speech + media) |
| `/tmp/gpros-ia-demo-sheets.mjs` | listagem de fichas / status |
| `/tmp/gpros-ia-demo-detail.mjs` | detalhe de ficha e `versions[]` |
| `/tmp/gpros-ia-demo-rehearsal.mjs` | leitura de `/cost` por ficha com resolução da versão ativa |
| `/tmp/gpros-ia-demo-latency.mjs` | amostras de latência de `list` e `cost` |
| `/tmp/gpros-ia-demo-search.mjs` | busca real em materiais, recursos e fichas (`search` × `q`) |
| `/tmp/gpros-ia-demo-search2.mjs` | caracterização da busca livre (falsos positivos) |
| `/tmp/gpros-ia-demo-detailkeys.mjs` | chaves do detalhe da ficha (ausência de `active_version`) |
| `/tmp/gpros-ia-demo-activecheck.mjs` | resolução da versão ativa (`status === 'active'`) + `/cost` em todas as fichas listáveis: **8 ativas → 8 × 200**; a ficha 180 (só rascunho) não tem versão ativa |

> **Não foram versionados** porque a rodada é diagnóstica. Se a fase IA-DEMO-02 for autorizada, os scripts de evidência definitivos nascem em `docs/reports/evidence/GRAF-IA-DEMO-02/` (padrão das rodadas anteriores). Nenhuma credencial é escrita neles — a senha é lida de `~/.config/gpros-grafica-core/core-credentials.json` em tempo de execução.

### 8.3 Pendências desta rodada

| ID | Pendência | Impacto | Encaminhamento |
|---|---|---|---|
| **IA-DEMO-01-R01** | Acústica real do local não testada | Médio | ensaio de 30 min na máquina do evento (D-11) |
| **IA-DEMO-01-R02** | Base de dados só tem registros de **homologação** (`HML`) | Baixo/Médio (narrativa) | decisão D-10 |
| **IA-DEMO-01-R03** | Sondas em `/tmp` (efêmeras) | Baixo | migrar para `docs/reports/evidence/` se IA-DEMO-02 for autorizada |
| **IA-DEMO-01-R04** | Duas fichas (28/30) com `current_version` = rascunho → 409 | Baixo (contornado pela §2.3) | registrar como observação de produto (o campo `current_version` é ambíguo para consumidores externos) |
| **IA-DEMO-01-R05** | Não há provedor de IA nem política de uso de LLM no produto | Alto para a Opção B | roadmap, **não** para 28/10 |

---

## 9. Declaração de conformidade desta rodada

- **Escopo**: diagnóstico e proposta. Nenhuma linha de código de produto foi criada ou alterada.
- **Dados**: nenhuma escrita; nenhuma ficha, versão, material ou recurso criado, ativado, descartado ou apagado.
- **Credenciais**: nenhum e-mail, senha, token ou hash transcrito neste documento; a credencial de desenvolvimento permanece em `~/.config/gpros-grafica-core/core-credentials.json` (fora do repositório).
- **Commits**: nenhum. **Migrations**: nenhuma. **Dependências**: nenhuma instalada.
- **Decisão requerida para prosseguir**: autorização de **D-08** (Super Agente passa a consultar, somente leitura) e da fase **IA-DEMO-02** (§7), com a janela de tempo escolhida em **§6.2**.

**STOP — aguardando autorização.**

