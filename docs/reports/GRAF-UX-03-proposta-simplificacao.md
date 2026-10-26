# GRAF-UX-03 — SIMPLIFICAÇÃO DO FLUXO DE CADASTRO PRODUTIVO (ANÁLISE E PROPOSTA, SEM IMPLEMENTAÇÃO)

**Ficha Técnica como experiência central de Processos de Produção, Operações e Acabamentos e Fichas Técnicas**

---

## 0. Controle do documento

| Item | Definição |
|---|---|
| Documento | `docs/reports/GRAF-UX-03-proposta-simplificacao.md` |
| Natureza | **Análise e proposta de UX/UI**. Não implementa, não altera código, banco, migrations, configuração, navegação ou contrato |
| Objetivo | Propor a simplificação do fluxo de cadastro produtivo, tornando a **Ficha Técnica** a experiência central e os demais cadastros uma biblioteca de componentes reutilizáveis |
| Escopo funcional | `Recursos produtivos` → Fichas técnicas (`/fichas-tecnicas`), Processos de produção (`/processos-produtivos`), Operações e acabamentos (`/operacoes-produtivas`), com as dependências Recursos (`/recursos-produtivos`), Materiais (`/materiais`) e produto do catálogo comercial |
| Base de código auditada | `49f17ee` (árvore de trabalho no estado em que se encontrava na leitura; nenhum arquivo foi modificado por este documento) |
| Método | Leitura direta de telas, componentes, serviços e contratos de API; confronto com o contrato **GRAF-BASE-04.B0**; reutilização das evidências visuais já produzidas em `docs/reports/evidence/GRAF-BASE-03` e `GRAF-BASE-04.B`. O índice `codegraph` (MCP e CLI) não retornou resultado nesta sessão — a descoberta foi feita por leitura e busca convencional, conforme contingência prevista nas diretrizes do workspace |
| Status | **Aguardando** validação de aderência técnica (Engenharia) e aprovação explícita do Gerente. Nada deve ser implementado antes disso |
| Saída esperada deste ciclo | Aprovação/reprovação da proposta e, em caso positivo, abertura de SPEC de implementação fatiada (F0–F4, §5.8) |

### 0.1 Restrições respeitadas por este documento

1. **Nenhum** arquivo de `backend/`, `frontend/`, `database/` ou configuração foi criado, alterado ou removido.
2. **Nenhum** commit, push, migration, seed ou deploy foi executado.
3. **Nenhum** trabalho da GRAF-BASE-04.C (motor de custo) foi iniciado; a proposta não calcula custo, tempo ou preço.
4. Contratos preservados: GRAF-BASE-03 (processos/operações), GRAF-BASE-04.A, GRAF-BASE-04.B0 (§3, §4, §5, §6, §7) e GRAF-BASE-04.B homologada.
5. Identidade visual, `DataGrid`, `Tabs`, `AlertDialog`, `IconActionButton`, `ContextualBreadcrumbBar`, `SuperAgentTrigger`, menu lateral retrátil e Super Agente contextual permanecem como estão; a proposta **reaproveita** esses elementos, não cria um sistema paralelo.
6. Toda a proposta está limitada à camada de apresentação e às leituras já existentes na API. Onde uma melhoria exigir mudança de contrato ou de backend, isso está **explicitamente marcado** como tal.

### 0.2 Como ler este documento

- **D-xx** = achado de diagnóstico (§1.4), sempre ancorado em arquivo/linha ou evidência visual.
- **P-x** = proposta de interface (§3), com wireframe **W1–W6**.
- **E1–E4** = exemplos práticos de uso (§4).
- **F0–F4** = fases de execução propostas (§5.8).
- **CA-UX-xx** = critério de aceite verificável (§6).
- **DP-xx** = decisão pendente de aprovação; legenda completa no **Anexo B**. Nenhuma DP pode ser resolvida pelo executor da SPEC.
- **I-xx** = observação de implementação **já verificada no código**, que condiciona a execução; não é achado de UX nem decisão.
- **Contrato** = `GRAF-BASE-04.B0` (fonte das regras de negócio). Referências `§x.y` **sem prefixo** apontam para seções **deste documento**; `contrato §x.y` aponta para o GRAF-BASE-04.B0.
- Toda afirmação sobre o sistema atual tem rastreabilidade no **Anexo A**.

---

## 1. Diagnóstico

### 1.1 O que existe hoje — mapa real das telas

| Rota | Arquivo | Linhas | Papel no fluxo | Ação primária |
|---|---|---|---|---|
| `/fichas-tecnicas` | `frontend/app/(main)/fichas-tecnicas/page.tsx` | 630 | listagem de fichas | **Nova ficha** |
| `/fichas-tecnicas/nova` | `.../fichas-tecnicas/nova/page.tsx` | 593 | criação da ficha + versão 1 (rascunho) | **Criar ficha** → redireciona ao detalhe |
| `/fichas-tecnicas/[id]` | `.../fichas-tecnicas/[id]/page.tsx` | 771 | detalhe com abas `Visão geral` / `Versão` / `Histórico` | **Editar rascunho** / **Ativar versão** |
| (componente) | `.../fichas-tecnicas/TechnicalSheetVersionEditor.tsx` | 1.085 | lote base, vigência, etapas, variáveis, salvar/ativar | **Salvar rascunho** |
| (componente) | `.../fichas-tecnicas/TechnicalSheetStageCard.tsx` | 740 | cartão de etapa (operação, tempos, terceirizado, recursos, materiais) | — |
| `/processos-produtivos` | `.../processos-produtivos/page.tsx` | 903 | processo + categoria de processo (modal) | **Novo processo** |
| `/operacoes-produtivas` | `.../operacoes-produtivas/page.tsx` | 1.609 | operação (modal de formulário + modal de detalhes) | **Nova operação** |

São **6.331 linhas** apenas nos sete arquivos que sustentam o fluxo principal, distribuídas em **três telas de negócio** e **quatro formulários** (ficha, versão/etapas, processo, operação), além dos módulos de Recursos e Materiais que a ficha consome.

### 1.2 O custo de cada cadastro (medido no código)

| Cadastro | Controles no formulário | Obrigatórios | Dependência bloqueante |
|---|---|---|---|
| Recurso produtivo (`ResourceForm.tsx`) | 18 rótulos | 5 (+2 condicionais de capacidade/velocidade) | — |
| Material (`MaterialForm.tsx`) | 10 rótulos | 6 | **Categoria de material** (cadastro separado) |
| Categoria de material (`materiais/categorias`) | 3 | 2 | — |
| Processo de produção | 7 | 2 (`code`, `name`) | — (categoria de processo é opcional) |
| Operação e acabamento | 9 + N vínculos de recurso/material | 3 (`productive_process_id`, `code`, `name`) | **Processo de produção** (FK `NOT NULL`) |
| Ficha técnica (`nova`) | 9 (8 sempre visíveis; fator comercial é condicional) | 5 | Produto do catálogo comercial **ativo** |
| Etapa do roteiro (`TechnicalSheetStageCard`) | até 18 controles visíveis | 1 (`productive_operation_id`) + vínculos | **Operação** ativa |

### 1.3 O caminho real até uma ficha utilizável

**Cenário A — biblioteca técnica já existe** (o melhor caso possível hoje):

1. `/fichas-tecnicas` → **Nova ficha**
2. Preencher 8 campos (produto, código, nome, observações, lote base, unidade base, fator comercial, vigência) → **Criar ficha**
3. O sistema redireciona para **Visão geral** (`nova/page.tsx:238`) — o usuário **não** cai no editor
4. Clicar na aba **Versão**
5. Clicar em **Adicionar etapa**
6. Escolher a operação em um `select` **plano** com todas as operações da empresa, rotuladas como `código · nome`
7. Preencher tempos/custo fixo, adicionar recursos (recurso + quantidade + "principal") e materiais (material + modo + quantidade + unidade + perda + até 2 fatores)
8. **Salvar rascunho**
9. **Ativar versão**

Resultado: **3 telas**, **2 trocas de aba**, **1 redirect**, **9 ações principais** e cerca de **30 controles** preenchidos — mesmo com toda a biblioteca pronta.

**Cenário B — cadastro do zero** (situação real de uma gráfica nova):

| # | Módulo | O que precisa ser criado | Controles |
|---|---|---|---|
| 1 | Comercial → Catálogo | produto ativo com unidade comercial | (fora do escopo desta análise) |
| 2 | Recursos produtivos | máquina/equipamento | 18 |
| 3 | Recursos produtivos | categoria de material + material | 3 + 10 |
| 4 | Recursos produtivos | processo de produção | 7 |
| 5 | Recursos produtivos | operação + vínculos | 9 + N |
| 6 | Recursos produtivos | ficha técnica | 9 |
| 7 | Recursos produtivos | etapa + vínculos | 5 + N |

Ou seja: **6 contextos de módulo** e **≈47 controles fora da ficha** antes de a ficha poder ser montada. O usuário atravessa **quatro itens de menu diferentes** do mesmo grupo (`Materiais e insumos`, `Máquinas e equipamentos`, `Processos de produção`, `Operações e acabamentos`) para, só então, chegar em `Fichas técnicas` — que é o **último item (ordem 6)** do grupo.

### 1.4 Achados (D-01 a D-12)

#### Severidade alta

**D-01 — A ficha não é o ponto de partida da experiência.**
A ordem do menu coloca a ficha em último (`migrations-core/2026_10_21_100600_provision_technical_sheets_navigation.php`, `order = 6`; processos `4`, operações `5`, recursos/materiais `3`). Quem pensa em "como produzo este produto" precisa primeiro descobrir que existe uma hierarquia de cadastros e percorrê-la na ordem correta. A tela que dá sentido ao conjunto é a última a ser encontrada.

**D-02 — Encadeamento obrigatório invisível (beco sem saída de permissão).**
`productive_operations.productive_process_id` é `NOT NULL` (`migrations-core/2026_10_20_190200_create_productive_operations_table.php`) e o formulário da ficha **não cria** processos nem operações. Um usuário com permissão em `productive.technical_sheets` e sem `productive.operations.create` não consegue montar um roteiro: o `select` de operação simplesmente não tem o que oferecer, e não há mensagem explicando o motivo nem caminho de saída. As permissões são por módulo (`Modules/ProductiveProcesses/Routes/api.php`), então esse cenário é estrutural, não hipotético.

**D-03 — O seletor de operação é uma lista plana, longa e ordenada por um critério invisível.**
`GET /technical-sheets/options` devolve as operações ordenadas por `sequence` e depois por `name` (`TechnicalSheetService::formOptions`, linhas 111–117), **sem agrupamento por processo** e **sem o código do processo**. O cartão de etapa renderiza tudo em um único `select` (`TechnicalSheetStageCard.tsx:232–236`, `{code} · {name}`). Em uma gráfica com 30–60 operações, encontrar "Aplicação de vinil" exige saber em qual processo ela vive — informação que a interface não mostra. O dado **já existe** na resposta (`process_id` e `process_name`, `technicalSheetService.ts:60–66`): é um problema de apresentação, não de contrato.

**D-04 — O código é o identificador principal em todos os pontos de decisão.**
Título do detalhe, breadcrumb, primeira coluna das listagens, rótulo dos `selects` de operação e de material (`TechnicalSheetStageCard.tsx:539`), opções do formulário de operação. O código é um dado de controle interno (rastreabilidade, integração, conferência), **não** o vocabulário do dia a dia de quem produz. O resultado é uma interface que exige tradução mental constante ("HML04B-DIG-407447" → "cartão de visita 4/4").

#### Severidade média

**D-05 — A etapa é uma grade plana de até 18 controles sem hierarquia visual.**
`TechnicalSheetStageCard` organiza operação, rótulo, preparação, custo fixo, execução, terceirizado, recursos e materiais em sequência de `form-grid` de duas colunas, com apenas dois `<h4>` intermediários. Preparação e execução ficam lado a lado com o custo fixo; recursos e materiais aparecem como linhas de formulário idênticas às do cabeçalho da etapa. Não há leitura "de cima para baixo" possível: tudo tem o mesmo peso.

**D-06 — Rótulo cru de unidade exposto ao usuário.**
O detalhe imprime `catalog_item_unit` sem tradução (`[id]/page.tsx:403` e `:510`), produzindo textos como "unidade comercial **unit**" (visível na evidência `GRAF-BASE-04.B/02-detalhe-visao-geral-pendente.png`). Os rótulos já existem no backend (`UnitVocabulary::LABELS`) e chegam em `options.units`; a tela apenas não os usa.

**D-07 — As pendências de cálculo não levam ao campo.**
O painel lista `calculation_blockers` exibindo a **mensagem e o `path` técnico em fonte monoespaçada** (`TechnicalSheetVersionEditor.tsx:659–667`) e o botão "Ir para {path}" (`[id]/page.tsx:617–623`) apenas troca para a aba `versao`. O contrato §6.3 e §6.4-2 pedem "link que leva ao campo (via `path`)" e "foco no primeiro item ao tentar ativar". O `path` (`stages.0.setup_cost`, `variables.1.value`, `base_quantity`) já é suficiente para mapear âncoras — os `id`s dos campos inclusive já existem (`stage-setup-cost-{key}`, `version-notes` etc.). É uma lacuna de implementação, não de modelagem.

**D-08 — Depois de criar a ficha, o usuário cai longe do próximo passo.**
`nova/page.tsx:238` redireciona para `/fichas-tecnicas/{id}` (aba padrão = Visão geral). Montar o roteiro exige clicar em `Versão` e entender que ali está o trabalho real. A tela de criação inclusive **promete** o contrário no texto de apoio ("as etapas… são preenchidas na tela da ficha"), mas não conduz até lá. O detalhe já aceita `?tab=` (`[id]/page.tsx:89`), inclusive usado em outros fluxos (`page.tsx:248`).

**D-09 — Nomenclatura inconsistente do mesmo item de menu.**
Menu e cabeçalho do shell: **"Operações e acabamentos"** (`2026_10_20_190500_provision_productive_processes_navigation.php:35`). Título da página: **"Operações produtivas"**. Breadcrumb: **"Processos produtivos / Operações produtivas"**. Três nomes para a mesma funcionalidade, todos visíveis simultaneamente.

**D-10 — Item legado desabilitado "Processos / Em breve" convivendo com "Processos de produção".**
`Sidebar.tsx:524–546` renderiza uma seção fixa `PROCESSOS` com um botão desabilitado ("Em breve"), logo abaixo do grupo real `Recursos produtivos > Processos de produção`. Na mesma tela há dois itens "Processos", um deles inoperante. Isso dispersa a atenção exatamente no vocabulário que a proposta quer reforçar.

**D-11 — "Visão geral" e "Versão" repetem o mesmo contexto.**
A aba `Versão` repete lote, unidade, fator e vigência; a `Visão geral` repete os mesmos dados com outra diagramação, além de contagens (`stages_count`, `resources_count`, `materials_count`, `variables_count`) que o usuário interpreta melhor **no lugar onde edita**. São duas telas concorrendo para responder à mesma pergunta.

#### Severidade baixa / a confirmar

**D-12 — Indício de sobreposição dos filtros do grid.**
Na evidência `GRAF-BASE-03/04-modal-detalhes-operacao.png` os rótulos dos filtros (`Processo`, `Ordem`, `Tempo de preparação`, `Tempo de execução`) aparecem sobre a barra de ferramentas/cabeçalho do `DataGrid`. Pode ser artefato da captura headless (modal aberto por cima). **Requer confirmação em homologação visual antes de virar item de correção.**

### 1.5 O que **não** é problema (e não deve ser "simplificado")

Simplificar não pode significar apagar regra. Os pontos abaixo são deliberadamente **preservados** pela proposta:

| Elemento | Por que preservar |
|---|---|
| Versão `draft` × versão `active` imutável | Contrato §4.2–§4.5; garante histórico e impede alteração de roteiro em uso |
| Clonagem de versão e descarte de rascunho | contrato §4.4, §4.7 |
| Lote base + unidade base + fator comercial **declarado** | contrato §3.11; o sistema não infere, não converte e não arredonda |
| Regra de dimensão (R-05/DA-07) e ocultação de fatores entre dimensões diferentes | Homologada na 04.B; é regra de negócio, não detalhe de tela |
| Separação entre cadastro da operação e valores declarados na etapa | DA-03; a etapa **não herda** tempos da operação |
| "Serviço terceirizado" com fornecedor, custo e base | contrato §6.4-B.3 |
| Permissões por módulo e isolamento por empresa | contrato §5.2, §5.10 |
| Menu lateral retrátil, `DataGrid`, `Tabs`, `AlertDialog`, Super Agente contextual | Identidade visual aprovada (GRAF-UI-01/02) |
| Nenhum cálculo de custo na ficha | Fronteira com a 04.C (§9 do contrato) |

### 1.6 Diagnóstico visual

Com base nas evidências já produzidas (`GRAF-BASE-04.B/02`, `03`, `12-cenario-dig`, `GRAF-BASE-03/04`):

1. **Densidade uniforme.** Cartões brancos de mesmo peso, um após o outro (`Identificação`, `Versão em foco`, `Pendências para cálculo`, `Lote base e vigência`, `Etapas do roteiro`, `Variáveis`). Nada indica onde o trabalho começa e onde termina.
2. **Hierarquia por posição, não por intenção.** O primeiro bloco da aba `Versão` é "Versão em edição / leitura" (um seletor que na maioria dos casos tem uma única opção), enquanto o conteúdo que exige decisão (etapas) fica abaixo da dobra.
3. **Código em posição de título.** No detalhe, o `h1` é `código · nome`; o nome do produto aparece como subtítulo. A informação mais importante para reconhecimento ("cartão de visita 4/4") fica em segundo plano.
4. **Rótulos técnicos vazando.** `unit` (D-06) e `stages.0.setup_cost` (D-07) são exemplos de vocabulário de implementação na interface do usuário.
5. **Boa base reaproveitável.** Os tokens, `form-card`, `form-grid`, `badge`, `modal`, `Tabs` e a paleta atual dão conta da proposta sem criar CSS paralelo — a intervenção é de **estrutura e hierarquia**, não de reestilização.

---

## 2. Fluxo atual vs. fluxo proposto

### 2.1 Princípio norteador

> **A ficha técnica é o documento de trabalho. Processos, operações, recursos e materiais são a biblioteca de componentes que a ficha consome.**

Hoje o sistema está organizado como **cadastro por entidade**: cada coisa é um módulo com sua própria lista, e o usuário é quem faz a "cola" mental entre eles. A proposta mantém todos os cadastros e seus contratos, mas inverte o centro de gravidade da experiência:

- **Entrada padrão:** `/fichas-tecnicas` (com a listagem mostrando o que está pendente).
- **Trabalho principal:** montar o roteiro dentro da ficha.
- **Cadastros de apoio:** consultados e criados **no contexto da ficha**, sem abandonar o rascunho.
- **Administração da biblioteca:** continua acessível pelo menu, para quem cuida do cadastro técnico como atividade própria.

Nada é removido do menu; nada muda de rota; nenhuma entidade deixa de existir.

### 2.2 Comparação lado a lado

| Intenção do usuário | Hoje | Proposto | Ganho |
|---|---|---|---|
| "Preciso cadastrar como produzo este produto" | Descobrir que existe ficha, depois descobrir que a ficha depende de operação, que depende de processo, que depende de recurso/material | Começar pela ficha; a ficha informa o que falta e oferece criar o componente ali mesmo | De 6 contextos para 1 contexto (com criação contextual) |
| "Qual a etapa de acabamento?" | `select` plano com todas as operações, rótulo `código · nome` | Seletor agrupado por processo, com busca por nome e código como dado secundário | Localização por nome, sem precisar memorizar hierarquia |
| "O que falta para ativar?" | Lista de mensagens + `path` técnico; link só troca de aba | Checklist acionável, sem jargão, com âncora que abre a etapa e foca o campo | Pendência deixa de ser texto e passa a ser ação |
| "Onde eu estava?" | Listagem sem indicação de rascunho pendente | Filtro "Pendentes" + CTA "Continuar rascunho" na linha | Retomada em 1 clique |
| "Cadê o cadastro da máquina?" | Menu → Máquinas e equipamentos (contexto separado) | Mantido no menu + atalho contextual na etapa (abrir a biblioteca sem perder o rascunho) | Biblioteca acessível sem quebrar o trabalho |
| "Como identifico esta ficha?" | Código em primeiro plano | Nome do produto/variação em primeiro plano; código como metadado na mesma linha | Reconhecimento imediato |
| "Criei a ficha, e agora?" | Cai na Visão geral; precisa achar a aba Versão | Cai direto no roteiro (aba Versão), com o bloco "Lote base" já resolvido | Remove 2 cliques e 1 decisão de navegação |

### 2.3 Contagem de passos (antes × depois)

| Cenário | Ações principais hoje | Ações principais propostas | Observação |
|---|---|---|---|
| **A. Biblioteca pronta** — 1 etapa | 9 ações / 3 telas / 2 abas | **5 ações / 1 tela / 0 abas** | Criar ficha → (cai no roteiro) → adicionar etapa → preencher → salvar → ativar |
| **B. Falta só a operação** | 9 + (3 navegações até Operações + formulário de 9 campos + vínculos + volta) | **5 + 1 modal de 3 campos** | Criação contextual sem sair do rascunho |
| **C. Falta a operação e o processo** | acima + (3 navegações até Processos + 7 campos) | **5 + 2 modais encadeados** | O modal de operação oferece "novo processo" |
| **D. Do zero (1 produto, 1 material, 1 máquina, 1 processo, 1 operação)** | 6 contextos de módulo, ≈47 controles fora da ficha | **1 contexto de módulo, ≈47 controles (mas sem troca de contexto)** | Não se elimina o dado a preencher; elimina-se a desorientação e o retrabalho de navegação |

> A meta declarada não é "menos campos" — vários campos são irredutíveis (regra de negócio). A meta é **menos troca de contexto, menos decisão de navegação e nenhum beco sem saída**.

### 2.4 Garantias de compatibilidade

1. **Rotas e slugs inalterados** (`/fichas-tecnicas`, `/processos-produtivos`, `/operacoes-produtivas`, permissões `productive.*`).
2. **Nenhuma migration nova** é necessária para as fases F1–F3 (§5.8).
3. **Nenhum endpoint novo** é necessário para F1–F3; F2 pode consumir endpoints já existentes de processos/operações.
4. **Contrato de payload inalterado**: o que a tela envia e recebe continua idêntico (`PUT /technical-sheets/{id}/versions/{vid}` com o documento completo).
5. **Regras de unidade, perda, rendimento e terceirizado inalteradas** — a interface apenas as apresenta melhor.
6. **Versionamento preservado**: criar componente pela ficha **não** salva o rascunho; "Salvar rascunho" continua sendo o único ato de gravação do documento.
7. **Imutabilidade preservada**: nada da proposta funciona em versão `active`; em modo somente leitura todos os atalhos de criação ficam ocultos.

---

## 3. Proposta de interface

### 3.1 Princípios de design

| # | Princípio | Consequência prática |
|---|---|---|
| 1 | **A ficha é o começo e o fim** | Toda tarefa de cadastro produtivo pode começar em `/fichas-tecnicas` e terminar na própria ficha, sem perder o rascunho |
| 2 | **A biblioteca é reaproveitável, não obrigatória de percorrer** | Processos, operações, recursos e materiais continuam cadastráveis de forma autônoma, e passam a ser criáveis no ponto de uso |
| 3 | **Criar sem sair** | Criação contextual em modal, com o rascunho intacto; nunca navegação para outro módulo no meio da edição |
| 4 | **Divulgação progressiva sem wizard** | Uma página, seções recolhíveis; o contrato §6.4 proíbe wizard e a proposta **não** o introduz |
| 5 | **Nome antes de código** | O nome é o identificador de leitura; o código permanece visível, porém como metadado |
| 6 | **Pendência é ação, não texto** | Cada pendência abre e foca o campo que a resolve |
| 7 | **Uma linguagem de estado** | Os mesmos rótulos e badges para rascunho/ativa/pendente em lista, detalhe e editor |

### 3.2 Navegação e hierarquia

**O que muda (e o que não muda):**

- **Não muda** a árvore de menus, os slugs, as rotas, as permissões, o menu retrátil nem o Super Agente contextual.
- **Muda** o que a listagem prioriza e o que a ficha oferece depois do "salvar".
- **Rota de entrada recomendada** para o grupo: manter `Fichas técnicas` como último item da ordem atual **não é bloqueante**, mas a proposta recomenda, como decisão de produto, elevar `Fichas técnicas` para o topo do grupo (ordem 1) — é a única mudança que toca o provisionamento de navegação e, por isso, está isolada como **decisão pendente (DP-01, Anexo B)**.
- **Breadcrumb:** `Fichas técnicas / <nome do produto>` em vez do código, quando houver contexto de produto. A implementação atual usa `ContextualBreadcrumbBar` e pode receber o texto já formatado.
- **Rastro de retorno:** quando a criação contextual é feita a partir da ficha, o modal devolve o controle à mesma ficha, no mesmo bloco, com scroll preservado e foco no `select` que originou a ação.

### 3.3 Listagem de fichas (P-1)

**Mudanças propostas:**

1. **Identificação orientada ao produto.** A coluna "Ficha" passa a exibir **nome da ficha** em destaque e **produto vinculado** na segunda linha; o código migra para uma coluna de metadados compacta (ou para o fim da linha, em tipografia menor).
2. **Estado acionável.** A coluna "Cálculo" ganha o texto **"Pendente (3)"** com link direto para a aba Versão, além do ícone/tooltip já existente. O número entre parênteses é o total de `calculation_blockers` da versão corrente; como o `summary` **não** traz a lista de bloqueadores (I-06), **sem DP-03** a coluna exibe apenas **"Pendente"** — o link e a informação continuam íntegros, só o número é omitido.
3. **Retomada.** Quando a ficha tem rascunho em edição, a ação primária da linha muda de "Abrir" para **"Continuar rascunho"** — mesmo destino (`?tab=versao`), rótulo que responde à intenção real.
4. **Filtro "Pendentes" (condicional).** Um `DataGridFilter` adicional (situação = rascunho **ou** cálculo pendente). **Limite verificado (I-04):** os filtros da listagem são aplicados no **servidor** (`q`, `status`, `catalog_item_id` — `fichas-tecnicas/page.tsx:193–200`), de modo que um filtro calculado no cliente alcançaria **somente a página atual** e daria uma impressão falsa de "não há pendências". Por isso a entrega é em duas etapas: **(a)** link de pendências por linha, que não depende de filtro (F1); **(b)** filtro "Pendentes" somente se **DP-03** for aprovada (parâmetro novo no índice) — sem aprovação, o filtro **não é exibido**.
5. **Estado vazio pedagógico.** Além de "Nenhuma ficha técnica encontrada com os filtros atuais.", quando **não existe nenhuma ficha na empresa**, a mensagem passa a ser instrutiva: o que é uma ficha, o que ela precisa e o CTA primário.

**Wireframe W1 — Listagem**

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Cadastros técnicos / Fichas técnicas                    [Super Agente]        │
│ Fichas técnicas                                          [+ Nova ficha]       │
│ Roteiros produtivos por produto. Pendências aparecem primeiro.               │
├──────────────────────────────────────────────────────────────────────────────┤
│ [🔍 Buscar por nome, produto ou código]  [Produto ▾] [Situação ▾] [Pendentes]│
├──────────────────────────────────────────────────────────────────────────────┤
│ FICHA / PRODUTO                         VERSÃO      ETAPAS  CÁLCULO   AÇÕES   │
│ ──────────────────────────────────────────────────────────────────────────── │
│ Cartão de visita 4/4                    v1 Ativa      3      Pronto    ⋯     │
│ Cartão de visita · Couché 300g · milheiro                                   │
│ FT-CD-4X4                                            ⓘ atualizada 21/10     │
│ ──────────────────────────────────────────────────────────────────────────── │
│ Fachada ACM — loja padrão               v2 Rascunho   2      Pendente (2)    │
│ Fachada em ACM · chapa 3mm · m²                       [Continuar rascunho]   │
│ FT-ACM-LOJA                                          ⓘ atualizada 20/10     │
├──────────────────────────────────────────────────────────────────────────────┤
│ Mostrando 1–2 de 2 registro(s)                              [10/página ▾]    │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Acessibilidade/uso:** linha continua clicável; `IconActionButton` com `title`/`aria-label` preservados; o CTA "Continuar rascunho" é um `button` real (não link estilizado) para manter a semântica de ação.

**Colunas preservadas:** este esboço compacta a leitura (estado junto da versão, data na terceira linha). Na execução, **nenhuma coluna atual é removida** — `Situação` e `Atualização` (`fichas-tecnicas/page.tsx:322–381`) continuam no grid; o que muda é a identificação (`Ficha` + `Produto` fundidas), o conteúdo da coluna `Cálculo` e a ação primária da linha. A coluna `Etapas` já existe e usa `current_version.stages_count`, que **já vem no payload** — não depende de DP-03.

### 3.4 Detalhe da ficha (P-2)

**Mudanças propostas:**

1. **Cabeçalho orientado ao produto.** `h1` = **nome da ficha** (ex.: "Cartão de visita 4/4 — impressão digital"); subtítulo = produto + unidade comercial **com rótulo traduzido** (`options.units`, resolvendo D-06); o código aparece como metadado discreto na mesma faixa (`Código FT-CD-4X4 · copiar`).
2. **Barra de ações contextual enxuta.** No máximo **duas** ações primárias simultâneas, decididas por estado:
   - rascunho em edição → **[ Continuar rascunho ]** + `Nova versão` (desabilitado, com tooltip do contrato);
   - versão ativa sem rascunho → **[ Nova versão ]**;
   - versão pronta e não ativa → **[ Ativar versão ]**.
   `Editar ficha`, `Descartar rascunho` e `Excluir` permanecem, em segundo nível (menu "⋯" ou botões `btn-ghost`).
3. **Aba inicial inteligente.** Se existir rascunho em edição, abrir em **Versão**; caso contrário, `Visão geral`. O contrato não fixa a aba inicial (contrato §6.3 define apenas as abas e seu conteúdo), mas a mudança deve ser registrada como interpretação de UI (DP-02).
4. **Visão geral com função clara.** Deixa de repetir o editor e passa a responder três perguntas: *o que é esta ficha*, *qual versão está em uso*, *o que está pendente*. Ganha o bloco **"Resumo do roteiro"** (lista compacta: etapa → operação → nº de recursos → nº de materiais), que é leitura derivada dos dados já carregados. As contagens duplicadas do bloco "Versão em foco" migram para cá.
5. **Pendências viram checklist acionável (resolvendo D-07).**
   - Cada item: ícone de estado + mensagem em linguagem de negócio + botão **"Resolver"**.
   - "Resolver" muda para a aba `Versão`, **expande a etapa correta**, faz `scrollIntoView` e **foca o campo** mapeado pelo `path` (`stages.{i}.{campo}` → `document.getElementById` do campo já existente; `base_unit`/`commercial_unit_factor` → ids `version-*`; `catalog_item_id` → bloco de identificação).
   - O `path` técnico deixa de ser exibido; passa a existir apenas em `title` (auditoria), nunca como texto principal.
   - Ao tentar **Ativar versão** com pendências, o foco vai para o primeiro item (contrato §6.4-2).

**Wireframe W2 — Detalhe (aba Versão, com pendências)**

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Fichas técnicas / Cartão de visita 4/4            [Super Agente] [⋯]         │
│ Cartão de visita 4/4 — impressão digital           [ Continuar rascunho ]    │
│ Produto: Cartão de visita 4/4 · Milheiro · Código FT-CD-4X4   ● Rascunho v1  │
├──────────────────────────────────────────────────────────────────────────────┤
│ [ Visão geral ]  [ Versão ]  [ Histórico ]        ⚠ 2 pendências  [Ativar]   │
├──────────────────────────────────────────────────────────────────────────────┤
│ ⚠ Pendências para cálculo (2)                                    [ ocultar ] │
│   ! Etapa 1 — informe o custo fixo de preparação       [ Resolver → ]        │
│   ! Etapa 2 — selecione o recurso principal            [ Resolver → ]        │
├──────────────────────────────────────────────────────────────────────────────┤
│ ▸ Configuração do lote          1 milheiro · vigência 21/10/2026  [ editar ] │
├──────────────────────────────────────────────────────────────────────────────┤
│ Roteiro (2 etapas)                                        [ + Adicionar etapa]│
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ 1  Impressão digital 4/4            ⏱ 12 min prep · 1 recurso · 2 materiais│ │
│ │    Operação: Impressão digital 4/4 (Processo: Impressão digital)          │ │
│ │                                                        [ editar ] [ ↑↓ ]  │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ 2  Acabamento — corte e vinco       ⏱ — · 1 recurso · 1 material          │ │
│ │    Operação: Corte e vinco (Processo: Acabamentos)          ⚠ pendente    │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────────────────┤
│ Alterações não salvas                                     [ Salvar rascunho ]│
└──────────────────────────────────────────────────────────────────────────────┘
```

### 3.5 Editor da versão e da etapa (P-3)

**Escopo:** `TechnicalSheetVersionEditor.tsx` (1.085 linhas) e `TechnicalSheetStageCard.tsx` (740 linhas). **Nenhum campo é removido e nenhuma regra é reinterpretada**: a intervenção é de **ordem, agrupamento e rótulo**. Todos os `id`s atuais (`version-*`, `stage-*`) são preservados porque são a base das âncoras de pendência (§3.4-5).

**3.5.1 Lote base como bloco único e recolhível.**
Os cinco controles do topo (`version-base-quantity`, `version-base-unit`, `version-commercial-factor`, `version-effective-from`, `version-notes`) passam a viver em **uma** faixa "Configuração do lote", resumida em uma linha quando fechada (`1 milheiro · saída em milheiro · vigência 21/10/2026`) e aberta por `[ editar ]`. O fator comercial (`version-commercial-factor`) continua **condicional e declarado**: aparece apenas quando a unidade de saída difere da comercial na **mesma dimensão** (contrato §3.11 / R-05), com as duas unidades escritas por extenso a partir de `options.units` — o que também resolve o rótulo cru de unidade do detalhe (D-06). Observações (`version-notes`) permanecem no rodapé do editor, como hoje.

**3.5.2 Seletor de operação agrupado por processo (resolve D-03).**
O `<select>` plano (`TechnicalSheetStageCard.tsx:224–236`) é substituído pelo `SearchableSelect` já existente, alimentado pelas **mesmas** `options.operations` — que já trazem `process_id` e `process_name` (`technicalSheetService.ts:60–66`). Comportamento:

1. Agrupamento visual por `process_name` (`Impressão digital`, `Acabamentos`…), com o processo como cabeçalho não selecionável.
2. Busca por **nome** e por **código**; o código aparece como texto secundário na linha, nunca como rótulo principal (D-04).
3. Operação inativa permanece listada apenas quando já vinculada à etapa, marcada como **inativa** (a leitura do vínculo não pode desaparecer); nas demais, não é oferecida.
4. Rodapé do seletor: `+ Criar operação` — visível somente com `productive.operations.create` e apenas em versão `draft` (§3.6).

> **I-01 (verificado):** `SearchableSelectOption` hoje é `{ value: number; label: string }` (`components/ui/SearchableSelect.tsx:6–9`) e não modela grupo. A proposta exige uma extensão **aditiva** (`group?: string`), sem alterar a API do componente para os demais usos — registrada como **DP-05**.

**3.5.3 Etapa em duas camadas, sem wizard.**
O cartão da etapa passa a ter duas camadas dentro do **mesmo** cartão (o contrato §6.4 proíbe wizard; nada aqui é passo separado):

- **Camada 1 — "O que esta etapa faz"** (sempre visível): operação, rótulo da etapa, preparação (`min`), custo fixo de preparação (R$), execução por unidade (`min`) e o **recurso principal** com sua quantidade. É o mínimo que o contrato exige para a etapa ser calculável (§6.4).
- **Camada 2 — "Complementos desta etapa"** (recolhível): paralelismo, serviço terceirizado (fornecedor, custo, base), recursos adicionais e materiais.
- **Estado inicial da camada 2:** aberta quando a etapa tem qualquer `calculation_blocker` mapeado para ela (`stages.{i}.*`) ou quando é uma etapa recém-adicionada; fechada quando a etapa está completa — o usuário vê primeiro o que falta, não 18 controles com o mesmo peso (D-05).
- **Contadores no cabeçalho do cartão:** `⏱ 12 min prep · 1 recurso · 2 materiais`, derivados dos dados já carregados (sem chamada nova).

**3.5.4 Materiais com vocabulário de negócio.**
O bloco de materiais mantém **todos** os controles (`material`, `modo de consumo`, `quantidade`, `unidade`, `perda %`, fator material→unidade do material, fator unidade→lote base), mas os apresenta em duas colunas semânticas: **"Quantidade e perda"** e **"Conversões"**. `per_unit` / `per_batch` passam a ser exibidos como **"Por unidade produzida"** / **"Por lote"** usando o `consumption_mode_label` que a API já devolve; o valor enviado continua `per_unit`/`per_batch`. Os dois campos de fator só aparecem quando a dimensão é compatível e as unidades diferem (R-05/DA-07, homologada na 04.B) — comportamento atual preservado.

**Inventário de campos (prova de que nada se perde):**

| Campo (id atual) | Regra preservada | Mudança de apresentação |
|---|---|---|
| `version-base-quantity`, `version-base-unit` | lote e unidade de saída declarados | faixa "Configuração do lote", resumida |
| `version-commercial-factor` | só com mesma dimensão; nunca inferido | condicional, com unidades por extenso |
| `version-effective-from`, `version-notes` | vigência e observações | mesma posição, rótulos humanos |
| `stage-operation-{key}` | `productive_operation_id` obrigatório | seletor agrupado + busca (P-3.2) |
| `stage-label-{key}` | rótulo livre da etapa | sem alteração de regra |
| `stage-setup-time-{key}`, `stage-setup-cost-{key}`, `stage-run-time-{key}` | três valores declarados, sem herança da operação (DA-03) | camada 1, bloco "Tempos e custo fixo" |
| `stage-supplier-{key}`, `stage-outsourced-cost-{key}`, `stage-outsourced-basis-{key}` | terceirizado exige custo e base | sub-bloco condicional na camada 2 |
| `stage-resource-{key}`, `stage-resource-qty-{key}` | ≥ 1 recurso principal se não terceirizado | recurso principal na camada 1; demais na camada 2 |
| `stage-material-{key}`, `-mode-`, `-qty-`, `-unit-`, `-waste-`, `-factor-`, `-base-factor-` | modo, quantidade, unidade, perda e fatores declarados | blocos "Quantidade e perda" / "Conversões" |

**Salvamento:** inalterado. Criar componente contextualmente **não** grava a versão; `[ Salvar rascunho ]` continua sendo o único ato de gravação do documento (§2.4-6). Em versão `active`/`inactive`, todos os atalhos de criação e edição ficam ocultos (§2.4-7).

**Wireframe W3 — Etapa (camada 1 + camada 2 expandida)**

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ ▾ Configuração do lote     1 milheiro · saída em milheiro · 21/10/2026  [editar]│
├──────────────────────────────────────────────────────────────────────────────┤
│ Roteiro (2 etapas)                                        [ + Adicionar etapa]│
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ 1  Impressão digital 4/4                        ⏱ 12 min prep · 1 rec · 2 mat│ │
│ │ ── O que esta etapa faz ───────────────────────────────────────────────── │ │
│ │  Operação *                      Rótulo da etapa                          │ │
│ │  [ 🔍 Impressão digital 4/4    ▾]  [ Impressão frente                    ] │ │
│ │  Preparação (min)  Custo fixo (R$)  Execução/un. (min)   Recurso principal│ │
│ │  [ 12           ]  [ 35,00       ]  [ 0,18            ]  [ 🔍 Guilhotina ▾]│ │
│ │  Quantidade do recurso principal: [ 1,0000 ]                              │ │
│ │ ── Complementos desta etapa ─────────────────────────────────── [ ocultar ]│ │
│ │  ☐ Pode ocorrer em paralelo        ☐ Serviço terceirizado                 │ │
│ │  Recursos adicionais                                        [ + recurso ]  │ │
│ │   Recurso            Quantidade   Principal                              │ │
│ │   [ 🔍 Impressora digital ▾] [1,0000]  ●                                 │ │
│ │  Materiais                                                  [ + material ] │ │
│ │   Material          Modo              Qtd.    Perda  Conversões           │ │
│ │   [ 🔍 Couché 300g] [Por unidade ▾] [0,002]  [3,0 %] [—]                  │ │
│ │                                                        [ ↑ ] [ ↓ ] [ 🗑 ] │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ 2  Acabamento — corte e vinco              ⏱ — · 1 recurso · 1 material  │ │
│ │    Operação *  [ 🔍 Corte e vinco                                  ▾]     │ │
│ │    ⚠ Informe o tempo de preparação · custo fixo · recurso principal       │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────────────────┤
│ Alterações não salvas                                     [ Salvar rascunho ]│
└──────────────────────────────────────────────────────────────────────────────┘
```

**Comportamento do seletor de operação (estado aberto):**

```text
┌ Impressão digital 4/4 — selecione a operação ────────────────────────────┐
│ [ 🔍 buscar por nome ou código                                        ]  │
│ ── Impressão digital ─────────────────────────────────────────────────── │
│   Impressão digital 4/4                            DIG-407447             │
│   Impressão digital 1/0                            DIG-101010             │
│ ── Acabamentos ───────────────────────────────────────────────────────── │
│   Corte e vinco                                    ACB-000121            │
│   Aplicação de vinil                               ACB-000140            │
│   Laminação fosca                                  ACB-000155            │
│ ─────────────────────────────────────────────────────────────────────── │
│ + Criar operação          (somente com productive.operations.create)     │
└──────────────────────────────────────────────────────────────────────────┘
```

**Notas de execução de P-3**

1. A busca ignora acentos e caixa, reutilizando a normalização já aplicada por `DataGrid` e pelos seletores existentes — não se cria função de normalização nova.
2. O agrupamento é **visual**: o valor persistido continua sendo apenas `productive_operation_id`.
3. A camada 2 usa o mesmo padrão de seção recolhível já presente na ficha; não há novo componente de acordeão obrigatório.
4. O foco do campo é devolvido ao `select` de origem ao fechar o modal contextual, preservando o rascunho e a posição de rolagem (§3.2).
5. Nenhum contador do cartão exige endpoint novo: `resources` e `materials` já vêm na versão carregada.

### 3.6 Criação contextual sem sair da ficha (P-4)

**Objetivo:** eliminar o beco sem saída do D-02 e a troca de contexto do §2.1 sem tocar no modelo de dados. O usuário cria processo, operação, recurso, material ou categoria **a partir do ponto de uso**, em modal, e volta com o item já selecionado.

**3.6.1 Onde a criação é oferecida.**
Sempre no rodapé do seletor ou da lista de linhas, nunca como botão flutuante e nunca em versão somente leitura:

| Origem na ficha | Ação oferecida | Entidade criada |
|---|---|---|
| Seletor de operação da etapa | `+ Criar operação` | operação (e, dentro dela, `+ Novo processo`) |
| Lista de recursos da etapa | `+ Criar recurso` | recurso produtivo |
| Lista de materiais da etapa | `+ Criar material` | material (com `+ Nova categoria`) |
| Biblioteca de operações (F4, opcional) | `+ Nova operação` | operação |

**3.6.2 Encadeamento e retorno.**
1. O modal de criação abre **em pilha** sobre a ficha; o documento da versão permanece em memória, com o mesmo estado de `isDirty` e a mesma posição de rolagem.
2. `+ Novo processo` dentro do modal de operação abre um segundo modal; ao salvar, o processo é selecionado no modal de operação (que continua aberto) e o campo obrigatório `productive_process_id`, antes vazio, já vem preenchido.
3. Ao salvar a operação, o modal fecha, a ficha **não** é gravada e a nova operação é selecionada na etapa que originou a ação; o foco volta ao `select` de operação.
4. Fechar qualquer modal com dados digitados pede confirmação (`AlertDialog`): **Continuar editando** / **Descartar**.
5. Se a gravação do componente falhar, o erro do backend é exibido **dentro do modal** e nada do rascunho é perdido; erros de validação 422 são mapeados por campo, como já acontece nas telas de origem.

**3.6.3 Permissões (sem nova permissão, sem bypass).**
Cada atalho é renderizado somente quando a ability correspondente estiver disponível; a verificação continua sendo a do backend (`module.permission`), e o frontend apenas evita oferecer o que será negado.

| Ação | Ability | Endpoint (já existente) |
|---|---|---|
| Criar operação | `productive.operations.create` | `POST /api/v1/productive-operations` |
| Criar processo | `productive.processes.create` | `POST /api/v1/productive-processes` |
| Criar categoria de processo | `productive.processes.create` | `POST /api/v1/productive-process-categories` |
| Criar recurso | `productive.resources.create` | `POST /api/v1/productive-resources` |
| Criar material | `productive.materials.create` | `POST /api/v1/materials` |
| Criar categoria de material | `productive.material_categories.create` | `POST /api/v1/material-categories` |

**Sem permissão, o beco sem saída vira orientação:** o rodapé do seletor exibe texto curto ("Nenhuma operação disponível para o seu perfil. Solicite acesso a *Operações e acabamentos* ao administrador."), sem botão desabilitado sem explicação. Nenhuma permissão é criada, ampliada ou contornada por esta proposta.

**3.6.4 Limite de escopo desta seção.**
1. A criação contextual cobre **componente**, não documento: não cria ficha, não cria produto do catálogo e não altera o payload da versão.
2. Nenhum endpoint, request ou validação é alterado: as rotas usadas são as existentes, com os mesmos 422 e as mesmas mensagens.
3. Não existe **edição** contextual: alterar operação, material ou recurso continua sendo na biblioteca do módulo, com as telas atuais.
4. Não há salvamento automático, rascunho offline ou nova guarda de navegação — a guarda de `isDirty` existente permanece como está.
5. A pilha é limitada a **dois** níveis (§4.3); categorias sobre categorias não são propostas.
6. Depende de **DP-06** (extração dos formulários) e, para retorno amigável, de **DP-07**.

> **I-05 (verificado):** os formulários de processo e de operação **não são componentes hoje**: o modal é declarado **dentro do arquivo da página** (`processos-produtivos/page.tsx:689–885`, `operacoes-produtivas/page.tsx:927–1419`), com estado, permissões e chamadas próprias (`modal-backdrop show` no fim do JSX). Reutilizá-los a partir da ficha exige extração controlada — **DP-06**. Os formulários de recurso e material já são componentes (`recursos-produtivos/ResourceForm.tsx:132`, `materiais/MaterialForm.tsx:106`), porém orientados a **página** (`useRouter`, `useSearchParams`, `ContextualBreadcrumbBar`, redirecionamento ao salvar), o que exige um modo controlado para uso em modal (mesma extração, menor esforço).

> **I-02 (verificado):** `CONTEXTUAL_ORIGIN_TARGETS` autoriza apenas `/usuarios`, `/configuracoes` e `/fichas-tecnicas`, e o retorno só é liberado para `/meu-trabalho` (`lib/contextualNavigation.ts:25–54`). Portanto, **até a F4**, o caminho alternativo "abrir o módulo e voltar" **não** devolve o usuário à ficha com o rascunho: qualquer atalho desse tipo precisa de confirmação explícita de perda. Ampliar esse retorno é **DP-07**.

**Wireframe W4 — Criação de operação a partir da etapa (com processo em pilha)**

```text
┌ Ficha: Cartão de visita 4/4 › Etapa 1 › Operação ──────────────── [ × ] ────┐
│ Nova operação produtiva                                                     │
│ Processo *                              Código *                            │
│ [ Impressão digital              ▾]     [ ACB-000121                     ]  │
│                        + Novo processo                                      │
│ Nome *                                                                     │
│ [ Corte e vinco                                                          ]  │
│ Tempo padrão de preparação (min)        Tempo padrão de execução (min)      │
│ [ 10                                 ]  [ 0,20                            ] │
│ Recurso padrão (opcional)               Materiais padrão (opcional)         │
│ [ Guilhotina                     ▾]     [ Papel couché 300g ▾] [ 0,002 ]   │
│ ────────────────────────────────────────────────────────────────────────── │
│ A operação ficará disponível na biblioteca e já selecionada nesta etapa.    │
│                                        [ Cancelar ]  [ Cadastrar operação ] │
└────────────────────────────────────────────────────────────────────────────┘

  ┌ Novo processo (pilha) ───────────────────────────── [ × ] ┐
  │ Código *   [ ACB        ]   Nome *  [ Acabamentos      ] │
  │ Categoria  [ Acabamento ▾]                               │
  │                            [ Cancelar ] [ Cadastrar ]    │
  └──────────────────────────────────────────────────────────┘
```

**Notas de execução de P-4**
1. O modal reutiliza a marcação existente (`modal-backdrop show`, `modal modal-lg`, `form-grid`, `form-card`), sem CSS novo.
2. A pilha é resolvida por dois níveis de estado, no padrão de modal já usado no sistema; nenhuma biblioteca nova é introduzida.
3. A criação contextual é **independente** do documento: não envia nem altera o payload da versão (§2.4-6).
4. O item criado entra na lista local de opções imediatamente (sem recarregar a página) e o próximo `Salvar rascunho` persiste apenas o vínculo.
5. Se o usuário fechar a ficha com `isDirty`, a guarda de navegação atual continua valendo — a proposta não afrouxa nenhuma confirmação existente.

### 3.7 Biblioteca de componentes (P-5)

**Princípio:** a biblioteca continua existindo como atividade autônoma e **não** é redesenhada. As mudanças são as mínimas para que ela fale a mesma língua da ficha e para que o usuário reconheça o que já usa.

**3.7.1 Mudanças nas telas de Processos e Operações.**

1. **Nome antes de código** (D-04): nas listagens e no modal de detalhes, a coluna principal passa a ser **nome**; código e tempos ficam como metadados. Nenhum campo é removido do grid.
2. **Título alinhado ao menu** (D-09): `Operações e acabamentos` no `h1`, no breadcrumb e no menu — uma única nomenclatura, dependente de **DP-08** (a mudança toca título de página, breadcrumb e o texto do provisionamento de navegação).
3. **Filtros existentes preservados:** os filtros já presentes no grid de operações (busca, processo, situação) não são alterados; a proposta apenas confirma que a confirmação visual do D-12 deve ser tratada como bug de layout na fase de execução, **se confirmada** em homologação.
4. **"Onde é usado"** (coluna nova na biblioteca): número de fichas/versões que referenciam a operação ou o processo, com clique que abre a listagem de fichas filtrada. **Não é implementável só com o contrato atual**: exige consulta agregada nova. Fica como **DP-09** e, se aprovada, entra apenas na F4 (opcional). Até lá, a coluna **não** é exibida — a proposta não admite número estimado ou derivado do frontend.
5. **Item legado "Processos / Em breve"** (D-10): remoção do bloco fixo da sidebar (`Sidebar.tsx:524–546`). É a única alteração de menu além da ordem e depende de **DP-04**.

**3.7.2 O que a biblioteca ganha com a ficha (e não o contrário).**
A biblioteca não passa a criar fichas nem a editar roteiros. Ela permanece o lugar de manutenção do componente. O que muda é a **legibilidade**: nome em primeiro plano, estado explícito (ativo/inativo), e — quando DP-09 for aprovada — a noção de impacto ("esta operação é usada em 4 fichas").

**Wireframe W5 — Operações e acabamentos (biblioteca, com "onde é usado" opcional)**

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Cadastros técnicos / Operações e acabamentos             [Super Agente]      │
│ Operações e acabamentos                                  [+ Nova operação]    │
│ Etapas reutilizáveis do roteiro produtivo.                                   │
├──────────────────────────────────────────────────────────────────────────────┤
│ [🔍 Buscar por nome ou código]   [Processo ▾] [Situação ▾]                   │
├──────────────────────────────────────────────────────────────────────────────┤
│ OPERAÇÃO                         PROCESSO          TEMPOS        USO     ⋯   │
│ ──────────────────────────────────────────────────────────────────────────── │
│ Impressão digital 4/4            Impressão digital 12 min/0,18  4 fichas    │
│ DIG-407447                       padrão           min/un.       [ver fichas] │
│ ──────────────────────────────────────────────────────────────────────────── │
│ Corte e vinco                    Acabamentos      10 min/0,20  2 fichas    │
│ ACB-000121                       padrão           min/un.       [ver fichas] │
│ ──────────────────────────────────────────────────────────────────────────── │
│ Aplicação de vinil               Acabamentos      15 min/0,35  0 fichas    │
│ ACB-000140                       padrão           min/un.       —           │
├──────────────────────────────────────────────────────────────────────────────┤
│ Mostrando 1–3 de 3 registro(s)                              [10/página ▾]    │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Notas de execução de P-5**
1. A coluna **USO** só existe com DP-09 aprovada; sem ela, o grid mantém as colunas atuais e apenas a ordem interna muda.
2. `ver fichas` navega para `/fichas-tecnicas` — destino que já aceita origem contextual (`lib/contextualNavigation.ts:28`), portanto o retorno a `/meu-trabalho` continua íntegro.
3. A biblioteca não ganha wizard, drawer nem fluxo paralelo: continua `DataGrid` + `modal`, conforme o padrão obrigatório do workspace.
4. Os filtros das listagens são aplicados no **servidor** (`q`, `status`, `catalog_item_id` em fichas; processo/tempos na biblioteca). Por isso nenhuma coluna derivada de agregação pode ser filtrada no cliente sem atingir apenas a página atual — registrado em **I-04** e dependente de **DP-03/DP-09**.

### 3.8 Estados, mensagens e linguagem (P-6)

**3.8.1 Um único vocabulário de estado.**
Os mesmos conceitos recebem o mesmo rótulo na listagem, no detalhe, no editor e nos modais. Não se cria tabela de estado nova: usa-se `technicalSheetStatusLabel`/`technicalSheetStatusBadgeClass` (`technicalSheetService.ts:408–417`) para o estado da ficha e `consumption_mode_label`/`*_label` para os demais.

| Conceito | Hoje | Proposto | Onde aparece |
|---|---|---|---|
| Versão em edição | `draft` / "Rascunho" | **Rascunho v2** | listagem, detalhe, seletor de versão |
| Versão em uso | `active` / "Ativa" | **Ativa v1** | listagem, detalhe |
| Versão retirada | `inactive` | **Inativa** | histórico |
| Cálculo bloqueado | ícone + "Pendente (n)" | **Pendente (n)** com link para `?tab=versao` | listagem, detalhe |
| Cálculo liberado | "Pronto" | **Pronto para ativar** | listagem, detalhe |
| Componente desativado | "inativo" em texto solto | **badge "Inativo"** + explicação no `title` | biblioteca, etapa |

**3.8.2 Microcopy: jargão técnico sai da interface (D-06, D-07, D-09).**

| Situação | Texto atual | Texto proposto |
|---|---|---|
| Unidade comercial do produto | `unidade comercial unit` | `Unidade comercial: milheiro` (rótulo de `options.units`) |
| Pendência de etapa | `Etapa 2: informe o custo fixo de preparação` + `stages.1.setup_cost` + `Ir para stages.1.setup_cost` | `Etapa 2 — informe o custo fixo de preparação` + `[ Resolver ]` (o `path` fica só em `title`) |
| Pendência de versão | `Informe o fator entre a unidade de saída e a unidade comercial do item.` + `commercial_unit_factor` | mesmo texto de negócio + botão `Resolver` → campo `version-commercial-factor` |
| Contagem no detalhe | `2 pendências` | `2 pendências para ativar esta versão` |
| Botão "Nova versão" desabilitado | sem explicação | tooltip: `Ative ou descarte o rascunho v1 antes de criar outra versão.` |
| Título da página de operações | `Operações produtivas` | `Operações e acabamentos` (menu, `h1` e breadcrumb) |
| Rodapé de seletor sem opções | lista vazia | `Nenhuma operação disponível para o seu perfil.` + caminho de solicitação de acesso |

**Regra de escrita:** a interface não exibe nome de campo de API (`setup_cost`, `base_quantity`, `catalog_item_unit`), nem `path` de validação, nem código como rótulo principal. O código permanece disponível, em segundo plano, para conferência e suporte.

**3.8.3 Estados de tela exigidos.**
1. **Empresa sem nenhuma ficha** (estado vazio pedagógico): explica o que é a ficha, o que ela precisa (produto ativo + roteiro) e oferece `[ + Nova ficha ]`.
2. **Filtro sem resultado:** mantém a mensagem atual, com `[ Limpar filtros ]`.
3. **Rascunho pendente na listagem:** linha com `Pendente (n)` e `[ Continuar rascunho ]` (§3.3).
4. **Versão somente leitura (ativa/inativa):** editor renderizado sem ações de escrita; atalhos de criação contextual ocultos; faixa `Versão ativa — somente leitura` com `[ Nova versão ]` quando permitido.
5. **Sem permissão de criação de componente:** explicado no ponto de uso (§3.6.3), nunca em erro genérico após o clique.
6. **Carregamento:** onde a rota já usa `Suspense`/`PageSkeleton` (padrão do GRAF-ESTAB-01), o padrão é preservado; a proposta não introduz spinner novo.

**Wireframe W6 — Estados: vazio, somente leitura e sem permissão**

```text
(1) Empresa sem fichas                          (2) Versão ativa (somente leitura)
┌────────────────────────────────────────┐      ┌──────────────────────────────────────┐
│ Fichas técnicas        [+ Nova ficha]  │      │ Cartão de visita 4/4                 │
│ ┌────────────────────────────────────┐ │      │ Produto: … · Milheiro · FT-CD-4X4    │
│ │ Nenhuma ficha cadastrada ainda.    │ │      │ ℹ Versão ativa v1 — somente leitura  │
│ │ A ficha descreve como um produto   │ │      │                       [ Nova versão ] │
│ │ é produzido: lote base, etapas,    │ │      ├──────────────────────────────────────┤
│ │ tempos, recursos e materiais.      │ │      │ [ Visão geral ] [ Versão ] [ Histór. ]│
│ │ Para começar você precisa de:      │ │      │ Etapas do roteiro (somente leitura)   │
│ │  • um produto ativo no catálogo    │ │      │ 1 Impressão digital 4/4  ⏱ 12 min    │
│ │  • ao menos uma operação cadastrada│ │      │ 2 Corte e vinco          ⏱ 10 min    │
│ │ [ + Nova ficha ]  [ Ver operações ]│ │      │ ⓘ Para alterar, crie uma nova versão. │
│ └────────────────────────────────────┘ │      └──────────────────────────────────────┘
└────────────────────────────────────────┘

(3) Etapa sem permissão para criar operação
┌ Operação produtiva ────────────────────────────────────────────────┐
│ Nenhuma operação disponível para o seu perfil.                     │
│ Solicite acesso a "Operações e acabamentos" ao administrador.      │
│                                             [ Fechar ]             │
└────────────────────────────────────────────────────────────────────┘
```

**3.8.4 Mensagens de gravação e erro.**
- Sucesso: confirmação **dentro da tela** (modal ou barra do editor) com `role="status"`, sem sumir em 4 s — mesmo critério do GRAF-ESTAB-01.
- Erro 422: mensagem por campo, com o rótulo humano; resumo no topo do bloco (`Revise 2 campos`).
- Erro de cálculo na ativação: os `calculation_blockers` continuam vindo do backend (`TechnicalSheetReadinessService`) e são apresentados como checklist (§3.4-5), nunca como JSON.
- Erro 403: `Seu perfil não permite esta ação.` + nome da funcionalidade; sem detalhe técnico.
- Falha de rede: `Não foi possível concluir agora. Tente novamente.` + `[ Tentar novamente ]`, preservando o estado digitado.

### 3.9 Acessibilidade e comportamento responsivo (P-7)

**3.9.1 Foco e teclado (o núcleo da proposta depende disso).**
1. `[ Resolver ]` de uma pendência: troca de aba → `scrollIntoView` do cartão/campo → `focus()` no campo mapeado, **nesta ordem**, com `preventScroll` no foco para não “pular” duas vezes.
2. O mapeamento `path → id` é determinístico e cobre todo o vocabulário de bloqueio atual:

| `path` (backend) | Campo/âncora na tela |
|---|---|
| `stages` | bloco "Roteiro" + `[ + Adicionar etapa ]` |
| `base_unit` | `version-base-unit` |
| `commercial_unit_factor` | `version-commercial-factor` |
| `catalog_item_id` | bloco "Identificação" (produto do catálogo) |
| `stages.{i}.productive_operation_id` | `stage-operation-{key}` |
| `stages.{i}.setup_time_minutes` | `stage-setup-time-{key}` |
| `stages.{i}.setup_cost` | `stage-setup-cost-{key}` |
| `stages.{i}.run_time_minutes` | `stage-run-time-{key}` |
| `stages.{i}.resources` | primeiro `stage-resource-{key}` do cartão |
| `stages.{i}.resources.{j}.productive_resource_id` | `stage-resource-{key}` da linha `j` |
| `stages.{i}.materials.{j}.material_id` | `stage-material-{key}` da linha `j` |
| `stages.{i}.materials.{j}.material_unit_factor` | `stage-material-factor-{key}` da linha `j` |
| `stages.{i}.materials.{j}.base_unit_factor` | `stage-material-base-factor-{key}` da linha `j` |
| `stages.{i}.outsourced_cost` | `stage-outsourced-cost-{key}` |
| `stages.{i}.outsourced_cost_basis` | `stage-outsourced-basis-{key}` |
| qualquer outro | primeiro cartão de etapa com o bloco de pendências expandido |

> **I-03 (verificado):** os `id`s do cartão usam `stage.key` (chave de UI), enquanto o `path` usa o **índice** (`stages.{i}`). O mapeamento exige converter índice → `key` **na mesma ordem do array enviado** no payload. Se a reordenação de etapas mudar o array, o mapa precisa ser recalculado no momento do clique — nunca cacheado entre renders.

3. Fechar modal: `Esc` fecha o modal do topo da pilha; o foco retorna ao elemento que o abriu.
4. Recolhíveis (“Configuração do lote”, “Complementos desta etapa”): `button` com `aria-expanded` e `aria-controls`; nunca `div` clicável.
5. Contagem de pendências é anunciada por `aria-live="polite"` quando muda após salvar, sem interromper a digitação.
6. Erros de campo usam `aria-describedby` apontando para a mensagem; o resumo do bloco é `role="alert"` apenas quando a gravação falha.

**3.9.2 Leitura por tecnologia assistiva.**
- Checklist de pendências é uma lista (`ul`/`li`) com `aria-label="Pendências para ativar esta versão"`; cada botão tem rótulo completo (`Resolver pendência da etapa 2: custo fixo de preparação`), não apenas “Resolver”.
- Estado nunca é comunicado só por cor: rascunho/ativa/pendente/inativo sempre têm texto no `badge`.
- Código como metadado usa `<span>` com `title="Código interno"`, não `aria-label` que substitua o nome.
- Tabelas do `DataGrid` mantêm `th` e associação de colunas; ações de linha têm `title` **e** `aria-label` (`IconActionButton`).

**3.9.3 Responsividade e ergonomia.**
1. **≥ 1024 px:** etapa em duas colunas (camada 1 com 4 campos; camada 2 em grade de 2).
2. **< 1024 px:** uma coluna; tempos e custo fixo empilhados; botões de linha (`↑ ↓ 🗑`) agrupados à direita.
3. **< 640 px:** modal em tela cheia, com rodapé fixo (`Cancelar` / ação primária); a barra `[ Salvar rascunho ]` fica **sticky** no rodapé do editor, sem cobrir o último campo.
4. **Grids:** rolagem horizontal interna (comportamento atual do `DataGrid`), sem quebrar a linha de identificação.
5. **Alvos de toque:** mínimo 40×40 px nas ações de linha e nos botões de ícone.
6. **Zoom 200%:** nenhuma informação depende de hover; tooltips têm alternativa textual (`title` + texto no bloco).

**3.9.4 Movimento e desempenho percebido.**
- `scrollIntoView({ behavior: 'smooth' })` apenas quando `prefers-reduced-motion` não estiver ativo; caso contrário, salto imediato.
- Nenhuma chamada nova de API é introduzida por P-1…P-8 (exceto DP-03/DP-09, se aprovadas); os contadores e resumos são derivados do payload já carregado.
- A proposta não cria novo padrão de carregamento: preserva `Suspense`/`PageSkeleton` onde já existe (GRAF-ESTAB-01).

### 3.10 Inventário de componentes: reutilizado × novo (P-8)

**Regra:** nenhum componente visual novo é criado quando o padrão existente resolve. A tabela abaixo é o inventário completo do que a proposta toca.

| Elemento da proposta | Implementação existente | Situação |
|---|---|---|
| Shell, breadcrumb contextual, Super Agente | `ContextualBreadcrumbBar`, `SuperAgentTrigger` | **reutilizado** |
| Grid de fichas, processos, operações | `components/ui/DataGrid.tsx` (+ `DataGridFilter`) | **reutilizado** |
| Abas do detalhe | `components/ui/Tabs.tsx` / `cpanel-tabs` | **reutilizado** |
| Modais (contextual, pilha) | `components/ui/Dialog.tsx` + classes `modal`, `modal-lg` | **reutilizado** |
| Confirmação de descarte | `components/ui/AlertDialog.tsx` | **reutilizado** |
| Ações de linha | `components/ui/IconActionButton.tsx` | **reutilizado** |
| Badges de estado | `components/ui/Badge.tsx` + rótulos do serviço | **reutilizado** |
| Blocos de formulário | classes `form-card`, `form-grid`, `form-group` | **reutilizado** |
| Seletores com busca | `components/ui/SearchableSelect.tsx` | **extensão aditiva** (`group?: string`) — DP-05 |
| Seções recolhíveis | cabeçalho de `form-card` com estado local | **extensão** (sem componente novo obrigatório) |
| Checklist de pendências | — | **novo presentacional** `TechnicalSheetBlockerList` (usa `Button`/`Badge` existentes) |
| Resumo do roteiro (visão geral) | — | **novo presentacional** (lista simples sobre dados já carregados) |
| Modais de criação contextual | modais de processo/operação embutidos nas páginas; páginas de recurso/material | **extração** `ProcessForm`, `OperationForm`, `ResourceForm` (modo controlado), `MaterialForm` (modo controlado) — DP-06 |

**Conclusão do inventário:** a proposta introduz **2 componentes presentacionais** e **4 invólucros controlados** derivados de código existente. Não há sistema visual paralelo, tema novo, biblioteca de UI nova ou CSS estrutural novo.

**3.10.1 Matriz de rastreabilidade do diagnóstico para a proposta.**

| Achado | Proposta que responde | Fase |
|---|---|---|
| D-01 ficha é o último item do menu | entrada padrão em `/fichas-tecnicas` (§2.1) + **DP-01** | F1 |
| D-02 beco sem saída de permissão | criação contextual (P-4) + mensagem orientativa (§3.6.3) | F4 |
| D-03 seletor plano de operações | seletor agrupado com busca (P-3.2) | F3 |
| D-04 código como identificador | nome em primeiro plano em lista, detalhe, etapa e biblioteca (P-1, P-2, P-3, P-5) | F1–F3 |
| D-05 etapa com 18 controles sem hierarquia | etapa em duas camadas (P-3.3) | F3 |
| D-06 rótulo cru de unidade | unidades por extenso via `options.units` (P-2.1, P-3.1) | F2 |
| D-07 pendência não leva ao campo | checklist acionável com âncora e foco (P-2.5, P-7) | F2 |
| D-08 redirect cai na visão geral | aba inicial inteligente (P-2.3) + `?tab=versao` na criação | F2 (DP-02) |
| D-09 três nomes para operações | nomenclatura única (P-5.2) | F4 (DP-08) |
| D-10 item legado "Processos / Em breve" | remoção do bloco legado (P-5.5) | F1 (DP-04) |
| D-11 visão geral e versão repetem contexto | visão geral com função própria + resumo do roteiro (P-2.4) | F2 |
| D-12 filtros sobrepostos no grid | confirmação em homologação visual; correção pontual se confirmado | F0 |

**3.10.2 O que esta seção deliberadamente não faz.**
Não altera a árvore de menu (exceto DP-01/DP-04, se aprovadas), não muda slugs, não cria wizard (contrato §6.4), não move regra de negócio para o cliente, não calcula custo (fronteira com a 04.C) e não expõe nem mascara `path` de validação como se fosse mensagem de negócio.

---

## 4. Cenários de uso (E1–E4)

**Como ler os cenários.** Cada cenário descreve o **mesmo objetivo de negócio** pelo caminho atual e pelo caminho proposto, com dados realistas. A contagem consolidada está no §2.3; aqui o foco é **onde o usuário tropeça** e **qual regra de negócio é preservada** em cada passo. Os dados são ilustrativos e coerentes com o modelo (produto do catálogo ativo, operação vinculada a processo, lote base declarado).

**Dados comuns:** empresa *Gráfica Exemplo*; produto *Cartão de visita 4/4* (unidade comercial `milheiro`); processo *Impressão digital*; operação *Impressão digital 4/4* (`DIG-407447`); recurso *Impressora digital*; material *Papel couché 300g* (`kg`); lote base **1.000 un** (`milheiro`).

### 4.1 E1 — Biblioteca pronta, uma etapa (o melhor caso de hoje)

**Objetivo:** criar a ficha *Cartão de visita 4/4 — impressão digital* e ativá-la.

| # | Caminho atual | Caminho proposto |
|---|---|---|
| 1 | Menu lateral → **Fichas técnicas** (6º item do grupo) | Menu → **Fichas técnicas** (ou *Meu Trabalho* → atalho já existente) |
| 2 | `[ + Nova ficha ]` → 8 campos (produto, código, nome, observações, lote, unidade, fator, vigência) | `[ + Nova ficha ]` → mesmos 8 campos, com unidade comercial por extenso e fator oculto quando desnecessário |
| 3 | `[ Criar ficha ]` → **redireciona para Visão geral** | `[ Criar ficha ]` → **abre o roteiro** (`?tab=versao`), com "Configuração do lote" já resumida (`1 milheiro · 1.000 un`) |
| 4 | Aba **Versão** | (não existe) — já está no roteiro |
| 5 | `[ + Adicionar etapa ]` → `select` plano com todas as operações | `[ + Adicionar etapa ]` → seletor agrupado: *Impressão digital* → *Impressão digital 4/4* |
| 6 | Preencher preparação 12 min, custo fixo R$ 35,00, execução 0,18 min/un.; adicionar recurso principal *Impressora digital* (1,0000) e material *Papel couché 300g* (por unidade produzida, 0,002 kg, perda 3%) | Mesmos valores, na camada 1 (operação, tempos, custo, recurso principal) e na camada 2 (material) — nenhum campo novo, nenhum campo a menos |
| 7 | `[ Salvar rascunho ]` | `[ Salvar rascunho ]` (único ato de gravação, como hoje) |
| 8 | `[ Ativar versão ]` + confirmação | `[ Ativar versão ]` — checklist de pendências vazio, sem desvio |

**Ganho:** uma tela, nenhuma troca de aba, nenhum redirect para fora do trabalho, seletor de operação localizável por nome. Conforme §2.3, a redução é de **9 para 5 ações principais** (a contagem inclui a navegação inicial e a confirmação de ativação; a tabela acima omite esses dois cliques por legibilidade).

**Regras preservadas (verificáveis):**
- Lote base **1.000 un** e unidade de saída `milheiro` continuam declarados; nenhuma conversão automática.
- Fator comercial **não aparece**, porque a unidade de saída é igual à comercial; se o produto fosse vendido em `milheiro` e produzido em `un`, o campo voltaria a ser exigido (R-05).
- A etapa **não herda** os tempos da operação (DA-03): 12/35,00/0,18 foram digitados na ficha.
- Material com unidade igual à do cadastro dispensa fator; perda 3% é declarada, não calculada.
- Nenhum custo total é exibido: a ficha continua sem cálculo (fronteira com a 04.C).

**Observações de risco:** se a empresa tiver 60 operações, o agrupamento é o que salva o cenário; sem DP-05 (extensão do seletor), o agrupamento não é implementável no componente atual.

### 4.2 E2 — Falta apenas a operação

**Situação:** a ficha *Fachada ACM — loja padrão* está em rascunho v2; o roteiro precisa da etapa *Aplicação de vinil*, mas essa operação **não existe** na biblioteca. O usuário tem `productive.technical_sheets.update`, **não** tem `productive.operations.create` no perfil A e **tem** no perfil B.

**Caminho atual (perfil B):**
1. Aba **Versão** → `[ + Adicionar etapa ]` → `select` vazio ou sem a operação desejada, sem explicação.
2. O usuário sai da ficha (com alterações não salvas) → confirma descarte ou salva antes.
3. Menu → **Operações e acabamentos** → `[ + Nova operação ]` → 9 campos + vínculos de recurso/material.
4. Salva → volta pelo menu → **Fichas técnicas** → reabre a ficha → aba **Versão** → adiciona a etapa → escolhe a operação → preenche tempos.
5. `[ Salvar rascunho ]` (de novo) → `[ Ativar versão ]`.

**Caminho proposto (perfil B):**
1. Aba **Versão** → seletor agrupado → rodapé `+ Criar operação`.
2. Modal *Nova operação* abre com o processo já sugerido pelo grupo em que o usuário estava; preenche código, nome e os tempos padrão de preparação e execução (opcionais).
3. `[ Cadastrar operação ]` → modal fecha, **operação já selecionada na etapa**, foco no seletor, rascunho intacto.
4. Preenche tempos e recurso principal → `[ Salvar rascunho ]` → `[ Ativar versão ]`.

**Caminho proposto (perfil A, sem permissão de criação):**
1. O rodapé do seletor **não** mostra `+ Criar operação`; mostra a mensagem de orientação (§3.6.3) com o nome da funcionalidade e o caminho de solicitação de acesso.
2. O usuário não perde tempo procurando um botão que não existe nem recebe erro 403 depois de digitar.

**Ganho:** elimina a saída do contexto (e o risco de perder o rascunho), elimina 3 navegações e 1 recadastro de etapa. Conforme §2.3, o cenário passa de *9 + navegação e formulário completo* para *5 + 1 modal de 3 campos*.

**Regras preservadas:**
- `productive_process_id` continua `NOT NULL`: o modal **não** permite salvar operação sem processo; o campo é obrigatório e o `+ Novo processo` existe justamente para isso.
- A operação criada entra na biblioteca como qualquer outra (mesma rota, mesma permissão, mesmo contrato `POST /api/v1/productive-operations`).
- O vínculo da etapa com a operação só é persistido no `Salvar rascunho`; criar a operação **não** grava a versão.
- Tempos padrão da operação **não** são copiados para a etapa (DA-03); o usuário declara os valores na ficha.

**Observações de risco:**
- Se o usuário fechar o modal de operação após cadastrar e antes de salvar a ficha, a operação **permanece** na biblioteca (é um cadastro independente) e a etapa não é gravada — comportamento esperado e explicitado no rodapé do modal.
- A criação contextual exige extração do formulário hoje inline (**DP-06**); sem ela, o cenário não é executável em modal.

### 4.3 E3 — Falta a operação e o processo

**Situação:** gráfica nova; a ficha *Banner 3×1 — lona 440g* precisa da etapa *Laminação fosca*. Não existe a operação **nem** o processo *Acabamentos*.

**Caminho atual:** 3 navegações até *Processos de produção* (7 campos) → 3 até *Operações e acabamentos* (9 campos + vínculos) → volta à ficha → reabre → aba Versão → etapa. O usuário atravessa **dois contextos de módulo** e recria o estado mental da ficha duas vezes.

**Caminho proposto (pilha de modais):**
1. Seletor de operação → `+ Criar operação`.
2. No modal de operação, o `select` de processo está vazio ou sem *Acabamentos* → `+ Novo processo`.
3. Modal de processo em pilha: código `ACB`, nome `Acabamentos`, categoria opcional → `[ Cadastrar ]`.
4. O modal de operação continua aberto, com *Acabamentos* **já selecionado**; o usuário informa código e nome da operação (`Laminação fosca`, `ACB-000155`) e os tempos padrão.
5. `[ Cadastrar operação ]` → operação selecionada na etapa → preencher tempos/custo/recurso/material → `[ Salvar rascunho ]` → `[ Ativar versão ]`.

**Ganho:** duas criações em **um** contexto, sem abandonar a ficha. Conforme §2.3, de *9 + 3 navegações + 7 campos + 3 navegações + 9 campos* para *5 + 2 modais encadeados*.

**Regras preservadas:**
- Categoria de processo continua **opcional** (não é inventada como obrigatória).
- Categoria de material, quando necessária para o material da etapa, segue o mesmo padrão de pilha (`+ Nova categoria` dentro do modal de material) e continua sendo pré-requisito do material — não é criada automaticamente.
- Códigos continuam validados no backend, com o escopo real de cada entidade: **processo** único por empresa, **operação** única dentro do processo. Conflito retorna 422 **dentro** do modal, sem fechar a pilha.
- Nenhuma permissão nova: a categoria de processo usa a mesma ability do processo (`productive.processes`), em rota própria (`/api/v1/productive-process-categories`).

**Observações de risco:**
- Pilha de dois modais é o limite da proposta. Um terceiro nível (categoria dentro de processo) **não** é proposto: nesse caso, o modal de processo oferece o link para o cadastro de categorias com aviso de que a pilha será encerrada.
- Se o usuário tiver `productive.operations.create` mas não `productive.processes.create`, o `+ Novo processo` fica oculto e o modal explica que é preciso um processo existente — evitando o 403 tardio.

### 4.4 E4 — Primeira ficha de uma empresa nova (do zero)

**Situação:** a *Gráfica Exemplo* acabou de ser provisionada. O gestor de produção quer a primeira ficha (*Cartão de visita 4/4*) e o catálogo produtivo está vazio.

**O que precisa existir antes da ficha (12 cadastros):**

| Componente | Qtd. | Caminho atual | Caminho proposto |
|---|---|---|---|
| Recurso produtivo | 2 | `Recursos produtivos` → formulário de página inteira | modal dentro da etapa |
| Categoria de material | 1 | `Materiais` → aba de categorias → formulário | modal sobre o modal de material |
| Material | 3 | `Materiais` → formulário de página inteira | modal dentro da etapa |
| Processo | 2 | `Processos de produção` → formulário | modal em pilha (a partir da operação) |
| Operação | 4 | `Operações e acabamentos` → formulário inline | modal a partir do seletor da etapa |
| **Total** | **12** | **4 telas de módulo, ~9 navegações de ida e volta** | **1 tela (ficha), modais encadeados** |

**Caminho atual:** o usuário precisa descobrir sozinho a ordem de dependência (categoria → material; processo → operação; recurso/operação/material → etapa) e percorrer quatro módulos, reabrindo a ficha a cada cadastro. Cada volta custa reencontrar a ficha na listagem e reconstruir o contexto do roteiro.

**Caminho proposto:** o roteiro guia a dependência pelo ponto de uso — criar etapa pede operação; criar operação pede processo; adicionar material pede material; adicionar recurso pede recurso. A ficha permanece aberta e o rascunho nunca é descartado.

**O que a proposta NÃO resolve (honestidade de escopo):**
1. **Produto do catálogo comercial** não é criado por aqui: se a empresa não tem produto ativo, a ficha não pode ser criada (o `catalog_item_id` é obrigatório). A proposta trata isso como **pré-requisito declarado** no estado vazio (§3.8.3, item 1) e no formulário de identificação, com link para o catálogo — criar produto continua sendo fluxo do módulo comercial, **fora desta proposta**.
2. **Tempos reais** (preparação, execução, quantidades de material) continuam sendo conhecimento do usuário: a proposta não sugere valores nem herda da operação (DA-03).
3. **Volume de digitação** não cai: 12 cadastros continuam exigindo dezenas de campos obrigatórios. O ganho é de **contexto e navegação**, não de preenchimento.
4. **Permissões** não são simplificadas: quem não tem `productive.*.create` continua dependendo do administrador; a proposta apenas torna essa dependência visível antes do esforço.

### 4.5 Síntese dos cenários

| Cenário | Obstáculo dominante hoje | Proposta que atua | Ganho principal | Ganho secundário | Não muda |
|---|---|---|---|---|---|
| E1 | saída do contexto após criar a ficha | P-2 (aba inicial, lote resumido), P-3.2 | continuidade do trabalho | menos 4 ações principais | regras R-05/DA-03, ausência de custo |
| E2 | componente inexistente sem saída | P-4.2 (criar operação) | elimina 3 navegações e o risco de perder rascunho | seletor com busca | `productive_process_id` obrigatório |
| E3 | dependência em cascata entre módulos | P-4.2 + pilha de modais | dois cadastros em um contexto | erro 422 dentro do modal | categoria opcional, escopo de unicidade dos códigos |
| E4 | ordem de dependência invisível, 12 cadastros em 4 módulos | P-4 + P-2 + P-6 | dependência guiada pelo ponto de uso | estado vazio pedagógico | pré-requisito de produto, volume de digitação, permissões |

**Leitura gerencial:** os quatro cenários atacam o **mesmo defeito estrutural** — o sistema foi organizado por entidade, mas o trabalho é organizado por produto. A proposta não reduz a quantidade de informação que a empresa precisa declarar; reduz o número de vezes que o usuário precisa sair do lugar onde está pensando. É exatamente por isso que ela depende de P-2 e P-4 (contexto e criação) e não de um wizard.

---

## 5. Impactos, riscos e execução proposta

### 5.1 Princípio de execução

A proposta é fatiada por **valor entregue em tela**, não por componente. Cada fase termina com algo que o usuário percebe e que pode ser homologado sem depender da fase seguinte:

1. **F0** — preparação e medição (sem mudança visível).
2. **F1** — a lista deixa de identificar por código e passa a identificar por nome/produto.
3. **F2** — o detalhe para de desviar o usuário (aba inicial, lote, variáveis, pendências acionáveis).
4. **F3** — a etapa fica legível e o seletor de operação fica localizável.
5. **F4** — a criação de componentes acontece dentro da ficha (maior impacto e maior custo).

F1–F3 são estritamente de apresentação. F4 concentra as extensões de componente (DP-05, DP-06, DP-07) e é a fase que pode ser adiada sem prejuízo das anteriores.

### 5.2 Impacto por arquivo

| Arquivo | O que muda | Fase | Risco |
|---|---|---|---|
| `frontend/app/(main)/fichas-tecnicas/page.tsx` | identificação por nome/produto; coluna `Pendências` com link; ação `Continuar rascunho`; estado vazio pedagógico | F1 | baixo |
| `frontend/app/(main)/fichas-tecnicas/[id]/page.tsx` | aba inicial inteligente (DP-02); badges com número da versão; faixa "somente leitura"; `?tab=versao` na criação; foco no primeiro item ao ativar | F2 | médio |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetBlockerList.tsx` **(novo)** | checklist acionável + mapa `path → âncora` (§3.9.1) | F2 | médio |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx` | faixa "Configuração do lote" recolhível; fator comercial condicional por dimensão; variáveis em duas colunas; layout ≥1024 px | F2 | **alto** (regra R-05) |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetStageCard.tsx` | etapa em duas camadas; recolhíveis; consolidação do material (marcação) | F3 | alto |
| `frontend/components/ui/SearchableSelect.tsx` | prop aditiva `group?: string` + cabeçalho de grupo na lista (DP-05) | F3 | médio |
| `frontend/services/technicalSheetService.ts` | rótulos auxiliares e tipos de apresentação; **nenhuma rota nova** | F1–F3 | baixo |
| `frontend/app/(main)/operacoes-produtivas/page.tsx` | título "Operações e acabamentos" (DP-08); extração do modal embutido para `OperationForm` (DP-06) | F4 | alto |
| `frontend/app/(main)/processos-produtivos/page.tsx` | extração do formulário para `ProcessForm` (DP-06) | F4 | alto |
| `frontend/app/(main)/recursos-produtivos/ResourceForm.tsx` | modo controlado (`onSuccess`, abertura externa) para uso em modal | F4 | médio |
| `frontend/app/(main)/materiais/MaterialForm.tsx` | modo controlado, idem | F4 | médio |
| `frontend/lib/contextualNavigation.ts` | novos alvos de retorno para criação contextual (DP-07) | F4 | médio |
| `backend/database/migrations-core/*provision*navigation*.php` | **não editar a migration aplicada**; correção de ordem por **migration nova** (DP-01/DP-04) | F1 (condicional) | médio |

**Deliberadamente intocados:** `backend/app/Modules/TechnicalSheets/**` (exceto se DP-03/DP-09 forem aprovadas), `TechnicalSheetReadinessService.php`, `frontend/components/ui/DataGrid.tsx`, `frontend/styles/ui-kit.css` e a árvore de menu além de DP-01/DP-04.

### 5.3 Impacto em contrato de API

**Nenhum endpoint novo e nenhum payload alterado** em F1–F3. A tela passa a usar o que já recebe: `summary` (produto, código, status, `calculation_ready`), versão (`calculation_ready`, `calculation_blockers`, `options.units`, `options.operations` com `process_id`/`process_name`) e o detalhe da ficha.

Exceções, todas **opcionais e condicionadas a aprovação**:
- **DP-03** — contagem de **pendências** por linha: o `summary` já traz `current_version.calculation_ready` e `current_version.stages_count`, mas **não** os `calculation_blockers`; exibir o número exigiria campo/agregado novo. O filtro "Pendentes" exigiria parâmetro novo no índice. Se reprovada, a coluna `Cálculo` mostra "Pendente" sem número e o filtro não é exibido.
- **DP-09** — contagem de uso de operação/material na biblioteca: exigiria agregado no índice. Se reprovada, a coluna não existe.
- **DP-07** — a criação contextual usa rotas existentes; se o retorno precisar de novo alvo, é uma entrada em `CONTEXTUAL_ORIGIN_TARGETS` (frontend), não contrato de API.

### 5.4 Impacto em permissões e provisionamento

- **Nenhuma ability nova.** As abilities usadas já existem: `productive.technical_sheets`, `productive.processes` (inclui categorias de processo), `productive.operations`, `productive.resources`, `productive.materials` e `productive.material_categories`. A verificação continua no backend (`module.permission`); o frontend apenas **não oferece** o que será negado.
- **Nenhum seed novo de funcionalidade.** DP-08 (renomear "Operações produtivas" → "Operações e acabamentos") altera o **rótulo exibido**; se ele vier de `ModuleFunctionality`, a mudança é de dado de provisionamento e deve ser feita por migration idempotente em `migrations-core`, nunca editando a migration já aplicada.
- **Migrations:** ajustes de ordem/rótulo de menu (DP-01, DP-04, DP-08) seguem o fluxo do produto — `php artisan make:migration` (grava em `migrations-core`), sem `--path=database/migrations`, com provisionamento por `php artisan gpros:provision-core`. Nada é editado retroativamente.
- **Isolamento por empresa:** todas as consultas continuam escopadas por `company_id` no backend; a proposta não introduz cache de catálogo entre empresas nem estado global de opções.

### 5.5 Impacto em testes e homologação

**Não existe runner de teste unitário no frontend** (`frontend/package.json` tem apenas `dev`, `build`, `start`, `lint`). Os portões de qualidade da proposta são, portanto, os mesmos usados nas entregas recentes:

| Portão | Comando | Aplicação |
|---|---|---|
| Tipagem | `npx tsc --noEmit` (em `frontend/`) | toda fase |
| Lint | `npm run lint` (em `frontend/`) | toda fase |
| Build | `npm run build` (em `frontend/`) | toda fase |
| Backend | `php artisan test` (em `backend/`) | F1 (se DP-01/DP-04) e F4 (se DP-06 alterar rotas/requests) |
| Homologação assistida | Chrome headless + CDP, com logger de requisições ≥400 (método de GRAF-ESTAB-01/GRAF-BASE-04.B) | toda fase, evidência em `docs/reports/evidence/GRAF-UX-03/` |
| Acessibilidade | caminhada **somente teclado** nos cenários E1–E3 + leitura de pendências por leitor de tela | F2 e F3 |

**Teste de regressão obrigatório de R-05 (F2):** com produto em `milheiro` e unidade de saída em `un`, o campo de fator comercial **aparece**; com as duas iguais, **não aparece**; com unidades de dimensões diferentes, o fator não é exigido e grava `null`. Sem esse teste, a fase não passa.

**Evidência mínima por fase:** capturas dos estados de W1–W6 afetados pela fase, log de requisições sem 4xx/5xx inesperados e conferência de que nenhuma chamada nova de listagem foi introduzida (contagem de requisições por tela, como no GRAF-ESTAB-01).

### 5.6 Riscos e mitigações

| # | Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|---|
| R-1 | Quebra da regra de dimensão do fator comercial (R-05) ao tornar o campo condicional | média | alto | teste de regressão dedicado (5.5) e preservação da função de decisão já existente em `TechnicalSheetStageCard`/`TechnicalSheetVersionEditor` |
| R-2 | Extração do modal embutido de operação (DP-06) altera comportamento da página de operações | média | alto | extrair primeiro sem mudar layout, com a página consumindo o mesmo componente; homologar a página antes de usar em modal |
| R-3 | Pilha de modais com foco/Esc inconsistente | média | médio | ordem de foco definida em §3.9.1 e teste de teclado em F4 |
| R-4 | Duplicação de estado entre ficha (não salva) e criação contextual | alta | médio | criação contextual grava **apenas** o componente; a etapa só persiste no `Salvar rascunho`, com aviso no rodapé do modal |
| R-5 | Menu reordenado por migration (DP-01/DP-04) afetar permissões de outros perfis | baixa | alto | migration idempotente, sem tocar `module_permissions`; homologação com perfis A e B |
| R-6 | Crescimento do seletor (60+ operações) sem DP-05 | alta | médio | DP-05 é pré-requisito declarado de P-3.2; sem aprovação, o agrupamento não é entregue e o cenário E1 perde o ganho principal |
| R-7 | Acessibilidade incompleta em etapa com dois níveis de recolhível | média | médio | `aria-expanded`/`aria-controls` obrigatórios e checklist de teclado antes de fechar F3 |
| R-8 | Escopo escorregar para cálculo de custo (04.C) | média | alto | nenhum campo calculado é exibido; a proposta não consome `calculated_cost` nem cria contrato de motor |

> **Nota de nomenclatura:** riscos usam **um** dígito (`R-1`…`R-8`); as regras de negócio do contrato usam **dois** (`R-05`, `R-06`…). São identificadores de naturezas diferentes e não se referenciam.

### 5.7 Esforço estimado

Estimativa em **dias de trabalho de um desenvolvedor full-stack** já familiarizado com o módulo, incluindo homologação e evidências (não inclui espera por aprovação):

| Fase | Escopo | Estimativa | Confiança |
|---|---|---|---|
| F0 | medição, confirmação do D-12, roteiro de QA, baseline de requisições | 1 dia | alta |
| F1 | lista por nome/produto, pendências com link, estado vazio, `Continuar rascunho` (+ DP-01/DP-04 se aprovadas: +1 dia) | 2–3 dias | média |
| F2 | aba inicial, faixa de lote, variáveis 2D, checklist acionável, `?tab=versao`, faixa somente leitura | 4–5 dias | média |
| F3 | etapa em duas camadas, recolhíveis, seletor agrupado, acessibilidade | 4–6 dias | baixa |
| F4 | extração de 4 formulários, modais contextuais, pilha, DP-07, nomenclatura | 6–9 dias | baixa |
| **Total** | | **17–24 dias** | |

**Leitura:** F1+F2 (6–8 dias) entregam a maior parte do ganho percebido (§4.5) e não tocam componentes compartilhados. F3 e F4 concentram o risco técnico e podem ser fatiadas em entregas menores sem quebrar a narrativa da proposta.

### 5.8 Fases de execução (F0–F4)

#### F0 — Preparação e medição (sem mudança visível)

- **Objetivo:** estabelecer a linha de base e fechar as dúvidas que não podem virar achismo.
- **Entregas:** baseline de requisições por tela (lista, detalhe, biblioteca); confirmação ou descarte do **D-12** (filtros sobrepostos) em homologação visual; roteiro de QA dos cenários E1–E4; captura dos estados atuais de W1–W6 para comparação futura.
- **Pré-requisitos:** acesso a um ambiente com dados de ao menos uma ficha pendente e uma pronta.
- **Saída:** relatório curto de linha de base + decisão sobre D-12 registrada.

#### F1 — Identidade na lista e entrada padrão

- **Objetivo:** o usuário encontra a ficha pelo nome do produto, não pelo código.
- **Entregas:** coluna/linha de identificação com nome e produto (P-1); pendências com link direto para `?tab=versao` (P-1.4); ação `Continuar rascunho` (P-1.5); estado vazio pedagógico (§3.8.3, item 1); se **DP-01/DP-04** aprovadas, migration idempotente em `migrations-core` reposicionando a ficha no menu e removendo o item legado "Processos / Em breve".
- **Arquivos:** `fichas-tecnicas/page.tsx`, `technicalSheetService.ts` (rótulos), migration nova (condicional).
- **Saída:** `tsc`, `lint` e `build` verdes; comparação de requisições com F0 (sem aumento); captura de W1.

#### F2 — Detalhe: continuidade, lote e pendências acionáveis

- **Objetivo:** eliminar o desvio de aba, o fator incompreensível e a pendência que não leva a lugar nenhum.
- **Entregas:** aba inicial inteligente (DP-02); criação redirecionando para `?tab=versao`; faixa "Configuração do lote" recolhível com unidades por extenso e fator condicional por dimensão (R-05); variáveis em duas colunas com "como usar" (§3.4); `TechnicalSheetBlockerList` com `path → âncora → foco` (P-2.5, P-7); faixa de somente leitura com número da versão; visão geral com resumo do roteiro (P-2.4).
- **Arquivos:** `[id]/page.tsx`, `TechnicalSheetVersionEditor.tsx`, `TechnicalSheetBlockerList.tsx` (novo).
- **Saída:** teste de regressão de R-05 aprovado; caminhada só de teclado do E1 aprovada; capturas de W2, W3 e W6-2.

#### F3 — Etapa legível e seletor localizável

- **Objetivo:** transformar o cartão de 18 controles em duas camadas e tornar a operação encontrável.
- **Entregas:** etapa em duas camadas com recolhíveis (P-3.3); consolidação visual do material (P-3.4, marcação); seletor de operação agrupado por processo (P-3.2) — **depende de DP-05**; acessibilidade de recolhíveis e alvos de toque.
- **Arquivos:** `TechnicalSheetStageCard.tsx`, `components/ui/SearchableSelect.tsx`.
- **Saída:** E1 sem troca de aba; seletor com 60 operações localizável em ≤2 digitações; contadores sem chamada nova; captura de W4.

#### F4 — Criação contextual e nomenclatura

- **Objetivo:** cadastrar componente sem sair da ficha.
- **Entregas:** extração de `ProcessForm`, `OperationForm`, `ResourceForm` e `MaterialForm` para uso controlado (DP-06); `+ Criar operação` no seletor, `+ Criar recurso`/`+ Criar material` na etapa, `+ Novo processo` no modal de operação e `+ Nova categoria` sobre os modais correspondentes (P-4); pilha de no máximo dois níveis; retorno com item selecionado; `DP-07` (alvo contextual); nomenclatura única "Operações e acabamentos" (DP-08); mensagem de falta de permissão no ponto de uso.
- **Arquivos:** `operacoes-produtivas/page.tsx`, `processos-produtivos/page.tsx`, `ResourceForm.tsx`, `MaterialForm.tsx`, `contextualNavigation.ts`, migration de rótulo (DP-08).
- **Saída:** cenários E2, E3 e E4 executáveis sem sair da ficha; foco e Esc testados; rascunho preservado em todos os caminhos; capturas de W5 e W6-3.

**Dependências entre fases:** F1 → F2 → F3 → F4 na ordem, com uma exceção: a migration de menu (DP-01/DP-04) é independente e pode entrar em qualquer fase. F4 depende de F3 apenas para o seletor agrupado; os demais atalhos contextuais podem ser entregues isoladamente.

### 5.9 Definição de pronto (por fase)

1. `npx tsc --noEmit`, `npm run lint` e `npm run build` sem erros em `frontend/`.
2. `php artisan test` sem regressão quando a fase tocar backend/migrations.
3. Cenário(s) correspondente(s) executado(s) em navegador real, com evidência em `docs/reports/evidence/GRAF-UX-03/`.
4. Nenhuma requisição nova de listagem por tela (comparação com a linha de base de F0).
5. Nenhuma regra de negócio movida para o cliente: validação continua no backend, `calculation_blockers` continua vindo de `TechnicalSheetReadinessService`.
6. Caminhada de teclado registrada para cada tela alterada.
7. Nenhum dado de teste remanescente no ambiente após a homologação.

### 5.10 Reversibilidade

Cada fase é **reversível por arquivo**, sem migration destrutiva:
- F1–F3 alteram apenas componentes de tela; reverter é restaurar o arquivo.
- F4 adiciona componentes e mantém as páginas antigas funcionando (a extração é feita com a página consumindo o formulário extraído, não o contrário).
- DP-01/DP-04/DP-08 exigem migration **aditiva e idempotente**; a reversão é outra migration que restaura a ordem/rótulo anterior — nunca `down()` destrutivo em dado de provisionamento já distribuído.
- Nenhuma fase depende de feature flag. O controle é por **fase entregue**, com homologação antes da seguinte.

---

## 6. Critérios de aceite (CA-UX)

**Como usar:** os critérios abaixo são a única base de aceite desta proposta. Cada um é **verificável em tela** (ou por comando, quando indicado) e está amarrado a uma fase. Critério sem verificação registrada é considerado **não atendido**.

| ID | Critério | Fase | Como verificar | Origem |
|---|---|---|---|---|
| CA-UX-01 | Na listagem, cada ficha é identificada pelo **nome e produto**; o código aparece como metadado secundário, nunca como texto principal da linha | F1 | inspeção visual + captura de W1 | D-04, P-1 |
| CA-UX-02 | Linha com pendências exibe o estado `Pendente` (com o número entre parênteses quando DP-03 aprovada) e um link que abre o detalhe em `?tab=versao` com o roteiro visível | F1 | clique em ficha com pendências; URL e aba conferidas | D-07, P-1.4 |
| CA-UX-03 | A ação `Continuar rascunho` abre o editor da versão em rascunho em **um** clique, sem passar pela visão geral | F1 | clique + URL + foco no editor | D-08, P-1.5 |
| CA-UX-04 | Empresa sem fichas exibe estado vazio com a explicação, os dois pré-requisitos (produto ativo, operação) e dois caminhos de ação | F1 | ambiente com empresa recém-provisionada | §3.8.3, item 1 |
| CA-UX-05 | Após criar a ficha, o detalhe abre na aba **Versão** quando existe rascunho em edição (DP-02 aprovada) | F2 | fluxo E1 completo | D-08, P-2.3 |
| CA-UX-06 | A faixa "Configuração do lote" resume os dados em uma linha, com unidades **por extenso**, e abre/fecha por teclado | F2 | teclado + captura de W3 | D-06, P-2.1 |
| CA-UX-07 | O fator comercial é renderizado **somente** quando as unidades diferem na mesma dimensão; nos demais casos não existe na tela | F2 | três variações de produto (mesma unidade, mesma dimensão, dimensão distinta) | R-05, P-2.1 |
| CA-UX-08 | Toda pendência listada possui ação `Resolver` que leva ao campo correspondente e o foca; o mapa cobre todos os `path` de §3.9.1 | F2 | percorrer a lista com os dados de teste | D-07, P-2.5 |
| CA-UX-09 | Ativar com pendências move o foco para o **primeiro** item da lista (contrato §6.4-2) | F2 | teclado + `document.activeElement` | contrato §6.4-2 |
| CA-UX-10 | Versão ativa/inativa é renderizada em modo somente leitura: sem ações de escrita, com caminho explícito para criar nova versão (quando permitido) | F2 | abrir versão ativa com perfil de edição e sem | P-2.2, W6-2 |
| CA-UX-11 | A visão geral não repete o editor: exibe identificação, resumo do roteiro e totais derivados dos dados já carregados | F2 | comparação com o estado atual | D-11, P-2.4 |
| CA-UX-12 | A etapa exibe na camada 1 apenas operação, rótulo, preparação, custo fixo, execução e recurso principal; material e complementos ficam recolhidos | F3 | inspeção visual + contagem de controles visíveis | D-05, P-3.3 |
| CA-UX-13 | O seletor de operação filtra por nome e agrupa por processo; localizar uma operação entre 60 exige no máximo 2 digitações | F3 | base com 60 operações | D-03, P-3.2 |
| CA-UX-14 | Nenhuma interação de UI da proposta dispara chamada de rede nova (contadores, resumos e totais derivados) | F1–F4 | logger de requisições vs. linha de base de F0 | §3.9.4 |
| CA-UX-15 | Usuário com `productive.operations.create` cria a operação a partir da etapa e recebe o item **já selecionado**, sem sair da ficha | F4 | cenário E2, perfil B | D-02, P-4.2 |
| CA-UX-16 | Usuário sem permissão de criação vê orientação no ponto de uso, sem botão e sem erro 403 | F4 | cenário E2, perfil A | D-02, §3.6.3 |
| CA-UX-17 | A pilha de modais tem no máximo 2 níveis; `Esc` fecha o topo e o foco retorna ao gatilho | F4 | teclado no cenário E3 | P-4, §3.9.1 |
| CA-UX-18 | Nenhum nome de campo de API, `path` de validação ou código interno aparece como rótulo principal em telas do fluxo | F1–F4 | varredura visual das telas alteradas | D-04, D-07, §3.8.2 |
| CA-UX-19 | Nenhum valor de custo/preço calculado é exibido; aparecem apenas os valores declarados pelo usuário | F1–F4 | inspeção + contrato | restrição §0.1-3 |
| CA-UX-20 | `npx tsc --noEmit`, `npm run lint` e `npm run build` sem erros; `php artisan test` sem regressão quando a fase tocar backend | F1–F4 | execução dos comandos | §5.5 |
| CA-UX-21 | Nenhum item novo de menu além dos aprovados em DP-01/DP-04/DP-08 e nenhuma ability nova | F1–F4 | diff de `migrations-core` + rotas | §5.4 |
| CA-UX-22 | O rascunho não é perdido em nenhum caminho do fluxo (contextual, troca de versão, erro 422, falha de rede) | F2–F4 | cenários E2/E3 com erro forçado | R-4 |

### 6.1 Cobertura por cenário

| Cenário | Critérios que precisam passar |
|---|---|
| E1 | CA-UX-01, 02, 03, 05, 06, 07, 08, 11, 12, 13, 14, 20, 22 |
| E2 | CA-UX-15, 16, 17, 18, 20, 22 |
| E3 | CA-UX-15, 17, 18, 20, 22 |
| E4 | CA-UX-04, 15, 16, 17, 22 |
| Transversal | CA-UX-09, 10, 19, 21 |

### 6.2 Fora do aceite desta proposta (non-goals)

Os itens abaixo **não** podem ser exigidos como critério de aceite, porque estão fora do escopo declarado (§0.1):

1. **Cálculo de custo, tempo total ou preço** — pertence à GRAF-BASE-04.C. Nenhum valor calculado é exibido.
2. **Criação de produto do catálogo comercial** dentro da ficha — pertence ao módulo comercial.
3. **Wizard, etapas obrigatórias ou fluxo sequencial bloqueante** — proibido pelo contrato §6.4.
4. **Alteração de contrato de API, validação ou regra de negócio** — a proposta é de apresentação.
5. **Redução do número de campos obrigatórios** — a proposta reorganiza, não remove exigência do contrato.
6. **Novas abilities, perfis ou permissões** — nenhuma é criada.
7. **Sugestão automática de tempos, custos ou materiais** a partir de histórico — exigiria dados e contrato que não existem.

### 6.3 Condições que impedem o aceite

1. Qualquer **DP pendente** de que a fase dependa (Anexo B) sem decisão registrada: a execução **para** na fase anterior.
2. Qualquer critério CA-UX da fase sem evidência registrada em `docs/reports/evidence/GRAF-UX-03/`.
3. Qualquer regressão em R-05 (dimensão do fator comercial) ou em DA-03 (não herdar tempos da operação).
4. Qualquer chamada nova de listagem por tela sem justificativa aprovada.
5. Qualquer item de menu, ability ou migration já aplicada editada retroativamente.

---

## Anexo A — Rastreabilidade das afirmações

Toda afirmação sobre o sistema atual tem fonte verificada nesta auditoria. Linhas conferidas no estado `49f17ee` da árvore de trabalho.

| # | Afirmação | Fonte verificada |
|---|---|---|
| A-01 | O estado da ficha tem rótulo e classe de badge centralizados | `frontend/services/technicalSheetService.ts:408–417` |
| A-02 | Bloqueadores de cálculo chegam no payload da **versão**, com `path` | `frontend/services/technicalSheetService.ts:207–208` |
| A-03 | O `summary` da listagem traz `current_version` (com `calculation_ready` e `stages_count`) e `draft_version`, mas **não** a lista de `blockers` | `frontend/services/technicalSheetService.ts:226–232, 249–250` |
| A-04 | A listagem atual já possui as colunas `Situação` e `Atualização` | `frontend/app/(main)/fichas-tecnicas/page.tsx:322–381` |
| A-05 | As pendências aparecem com o `path` cru: botão `Ir para {path}` no detalhe e `path` em fonte monoespaçada na versão | `frontend/app/(main)/fichas-tecnicas/[id]/page.tsx:609–623`; `TechnicalSheetVersionEditor.tsx:659–667` |
| A-06 | A aba inicial é decidida no estado inicial do detalhe | `frontend/app/(main)/fichas-tecnicas/[id]/page.tsx:88` |
| A-07 | Os `id`s de etapa existem e são estáveis (`stage-operation`, `stage-setup-time`, `stage-setup-cost`, `stage-run-time`, `stage-resource`, `stage-material*`, `stage-outsourced-*`, `stage-notes`) | `TechnicalSheetStageCard.tsx:225–728` |
| A-08 | Os `id`s da versão existem (`version-base-quantity`, `version-base-unit`, `version-commercial-factor`, `version-notes`, `variable-*`) | `TechnicalSheetVersionEditor.tsx:539–633, 771–973` |
| A-09 | `SearchableSelectOption` é apenas `{ value, label }` | `frontend/components/ui/SearchableSelect.tsx:6–9` |
| A-10 | Só `/usuarios`, `/configuracoes` e `/fichas-tecnicas` aceitam origem contextual, com retorno para `/meu-trabalho` | `frontend/lib/contextualNavigation.ts:25–41` |
| A-11 | Os filtros da lista de fichas vão ao servidor (`q`, `status`, `catalog_item_id`) | `frontend/app/(main)/fichas-tecnicas/page.tsx:193–200` |
| A-12 | As abilities do módulo são `productive.processes`, `productive.operations`, `productive.resources`, `productive.materials`, `productive.material_categories` | `backend/app/Modules/ProductiveProcesses/Routes/api.php:26–105`; `backend/app/Modules/Materials/Routes/api.php:18–73` |
| A-13 | Categoria de processo é **opcional** no cadastro | `StoreProductiveProcessRequest.php:42` |
| A-14 | Operação exige processo (`required`) e o código é único **dentro do processo** | `StoreProductiveOperationRequest.php:36–45, 80` |
| A-15 | Tempos padrão de preparação/execução da operação são opcionais | `StoreProductiveOperationRequest.php:50–51` |
| A-16 | A ficha é o 6º item do grupo no menu provisionado | `backend/database/migrations-core/2026_10_21_100600_provision_technical_sheets_navigation.php` (`order = 6`) |
| A-17 | Os modais de processo e operação são declarados **dentro** dos arquivos de página (não são componentes) | `processos-produtivos/page.tsx:689–885`; `operacoes-produtivas/page.tsx:927–1419` |
| A-18 | `ResourceForm` e `MaterialForm` são componentes, mas orientados a página (`useRouter`/`useSearchParams`/breadcrumb contextual) | `recursos-produtivos/ResourceForm.tsx:132`; `materiais/MaterialForm.tsx:106` |
| A-19 | As opções de operação da versão trazem `process_id`/`process_name` (agrupamento sem chamada nova) | `frontend/services/technicalSheetService.ts:64–65` |
| A-20 | O frontend não possui runner de teste unitário (apenas `dev`, `build`, `start`, `lint`) | `frontend/package.json:5–10` |
| A-21 | Migrations novas vão para `migrations-core`; `migrations` está congelado | Regras do workspace + `backend/database/migrations-core/README.md` |
| A-22 | Os bloqueadores são produzidos no backend, não no cliente | `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php` |

## Anexo B — Decisões pendentes (DP) e observações (I)

### B.1 Decisões pendentes de aprovação

Nenhuma DP pode ser resolvida pelo executor da SPEC. Cada uma tem **padrão seguro** caso a decisão não seja tomada (a execução preserva o comportamento atual).

| ID | Decisão | Por que é decisão (e não execução) | Fase | Padrão se não decidida |
|---|---|---|---|---|
| **DP-01** | Elevar `Fichas técnicas` para o topo do grupo no menu | Altera dado de provisionamento de navegação (migration em `migrations-core`); afeta a ordem percebida por todos os perfis | F1 | mantém a ordem atual (ficha em 6º) |
| **DP-02** | Aba inicial inteligente no detalhe (rascunho → **Versão**) | O contrato define abas e conteúdo, mas não a aba inicial; é interpretação de UI | F2 | abre em **Visão geral**, como hoje |
| **DP-03** | Contagem de **pendências** por linha (`Pendente (n)`) + parâmetro de filtro "Pendentes" | O `summary` expõe `current_version.calculation_ready` e `stages_count`, mas não os `blockers`; o número e o filtro exigem campo/parâmetro novo no índice | F1/F2 | coluna mostra "Pendente" sem número; filtro não é exibido |
| **DP-04** | Remover o item legado "Processos / Em breve" da sidebar | Alteração de menu fora do escopo original desta proposta | F1 | item permanece |
| **DP-05** | Prop aditiva `group?: string` no `SearchableSelect` | Componente compartilhado por outras telas; mudança de API de UI | F3 | seletor plano (sem agrupamento) |
| **DP-06** | Extrair `ProcessForm`/`OperationForm` e dar modo controlado a `ResourceForm`/`MaterialForm` | Refatoração de componentes existentes, com risco de regressão nas páginas atuais | F4 | sem criação contextual |
| **DP-07** | Ampliar o retorno contextual para a ficha (novo alvo em `CONTEXTUAL_ORIGIN_TARGETS`) | Regra de navegação global do produto | F4 | retorno só para `/meu-trabalho` |
| **DP-08** | Renomear "Operações produtivas" → "Operações e acabamentos" no menu, `h1` e breadcrumb | Envolve rótulo de provisionamento de navegação | F4 | título atual |
| **DP-09** | Coluna "Onde é usado" na biblioteca | Exige agregação nova no backend | F4 (opcional) | coluna não exibida |

### B.2 Observações de implementação verificadas

Não são achados de UX nem decisões: são fatos do código que condicionam a execução.

| ID | Observação | Consequência prática |
|---|---|---|
| **I-01** | `SearchableSelectOption` é `{ value, label }`, sem grupo | agrupamento exige DP-05 |
| **I-02** | `CONTEXTUAL_ORIGIN_TARGETS` limita origem/retorno contextual | atalhos "abrir módulo e voltar" perdem o rascunho até DP-07 |
| **I-03** | `path` dos bloqueadores usa **índice** (`stages.{i}`), enquanto os `id`s usam `stage.key` | o mapa de âncoras precisa converter índice → key no clique, nunca em cache |
| **I-04** | Os filtros das listagens são server-side | filtro derivado no cliente atingiria só a página atual (DP-03) |
| **I-05** | Os modais de processo/operação estão embutidos nos arquivos de página (não são componentes); recurso/material são componentes orientados a página | modais contextuais exigem DP-06 |
| **I-06** | `calculation_blockers` só existe no payload da **versão**; o `summary` traz `current_version.calculation_ready` e `current_version.stages_count`, sem a lista | o número de pendências por linha depende de DP-03; `Etapas` e o estado `Pendente`/`Pronto` já são possíveis hoje |

### B.3 Como registrar a decisão

A aprovação deve ser registrada no próprio documento (ou em ata vinculada), item a item, com três estados possíveis: **aprovada**, **reprovada** ou **adiada**. O padrão seguro de B.1 vale automaticamente para DP **adiada** — a execução segue sem ela e a fase entrega apenas o que não depende da decisão.

**Encerramento:** com as seções 4, 5 e 6 e os anexos A e B, a proposta está completa como **documento de análise**. Nenhuma linha de código foi alterada, nenhum commit foi criado e nenhum trabalho da GRAF-BASE-04.C foi iniciado. A próxima ação é externa a este documento: **avaliação de aderência técnica pela Engenharia** e **aprovação explícita do Gerente**, com registro das DPs.

