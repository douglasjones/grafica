# GRAF-UX-02 — Refinamento da arquitetura de navegação

**Produto:** GPROS Gráfica / Agiliza · **Destinatário:** Agente Especialista UX/UI
**Referência declarada:** GRAF-UX-01 — Proposta UX/UI, versão 1.0, 19/10/2026 (relatório + wireframes **W1–W4**)
**Aprovação:** Gerente do Projeto
**Data:** 18 de novembro de 2026 · **Idioma:** português do Brasil (pt-BR)

## 0. Controle

| Campo | Valor |
| --- | --- |
| Documento | `docs/reports/GRAF-UX-02-relatorio.md` |
| Entrada da tarefa | Encargo GRAF-UX-02 — refinamento da arquitetura de navegação sobre GRAF-UX-01 |
| Natureza | **Análise documental** — nenhum arquivo de `frontend/`, `backend/`, migration, seeder, contrato ou dependência tocado |
| **Veredito** | **STOP — base de referência ausente.** `GRAF-UX-01`, os wireframes **W1–W4** e a **lista de correções da Engenharia** não existem no repositório (nem no histórico Git). W1–W4 revisados **não entregues** e nenhuma alteração realizada |
| O que foi entregue | Este relatório: evidência da busca (§2), precedente documental da ausência (§2.1), verificação das 4 decisões confirmadas contra o código (§3), e as quatro listas exigidas (§4 a §7) com o motivo objetivo de cada lacuna |
| Não executado | `tsc`, `lint`, `next build`, suítes PHPUnit, migrations, seeders, commit, push, deploy |

### 0.1 CodeGraph (regra obrigatória do `AGENTS.md`)

| Item | Resultado |
| --- | --- |
| `mcp__codegraph.codegraph_explore` (MCP) | **disponível e utilizado** — descoberta iniciada pelo índice, antes de qualquer leitura direta |
| Consulta 1 | `Sidebar AppShell AppLayout MeuTrabalhoPage navegação retrátil sidebar collapse contextual origin` → **27 símbolos em 6 arquivos**; blast radius: `Sidebar` (2 chamadores em `app/(main)/layout.tsx`), `SidebarProps`, `CONTEXTUAL_ORIGIN_MEU_TRABALHO` |
| Consulta 2 | `splitMenu collectMenuRoutes isMenuRouteActive resolveNavigationContext collectMenuShortcuts useLayout AppLayout AppHeader useMediaQuery` → **30 símbolos em 6 arquivos**; cadeia: `AppLayout → AppHeader → resolveNavigationContext → splitMenu → isAdministrationBranch → collectMenuRoutes` |
| Indicador de atualização | as duas respostas declararam devolver o **fonte corrente em disco** (“verbatim, current on-disk source… NOT a summary, outline, or stale cache”) ⇒ índice **atualizado**; `codegraph sync` **não** foi necessário |
| Ferramentas do CodeGraph utilizadas | `codegraph_explore` (MCP), 2 chamadas |
| Complemento por leitura direta | `frontend/lib/navigation.ts`, `frontend/lib/contextualNavigation.ts`, `frontend/lib/authRedirect.ts`, `frontend/hooks/useLayout.ts`, `frontend/contexts/LayoutContext.tsx`, `frontend/components/layout/AppLayout.tsx`, `frontend/components/layout/Sidebar.tsx`, `frontend/app/(main)/meu-trabalho/page.tsx` — **apenas** para as linhas que o índice não devolveu por truncamento |

## 1. Objetivo e critério de conclusão (do encargo)

| # | Exigência | Situação nesta rodada |
| --- | --- | --- |
| 1 | Revisar **W1–W4** conforme as correções registradas pela Engenharia no GRAF-UX-01 | **Impedido** — nem os wireframes nem as correções existem (§2) |
| 2 | Preservar os elementos aprovados e alterar **apenas** o necessário | **Impedido** — “aprovado” só é definível no documento ausente |
| 3 | Se o relatório de referência não estiver disponível, **registrar a dúvida e parar** sem inventar requisitos | **Cumprido** — é exatamente o estado deste relatório |
| 4 | Conclusão: W1–W4 refletindo as correções + registro das alterações | **Não atingida** — condicionada ao item 1 |

**Regra aplicada:** a tarefa autoriza explicitamente parar quando a base não está disponível. Reconstruir W1–W4 “de memória”, a partir do código atual ou do GRAF-UX-03 (outro escopo) produziria um documento que **não** é o GRAF-UX-01 revisado, e cada alteração ficaria sem vínculo com uma correção real — exatamente o que a tarefa proíbe.

## 2. Busca pela base de referência (evidência medida)

Todas as buscas foram executadas na raiz `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica` (HEAD `20e2c6b`, branch `main`) em 18/11/2026, **somente leitura**.

| # | Verificação | Comando | Resultado |
| --- | --- | --- | --- |
| 1 | Existe `GRAF-UX-01` / `GRAF-UX-02` em `docs/reports`? | `ls docs/reports \| grep -ic 'GRAF-UX-01\|GRAF-UX-02'` | **0** |
| 2 | Existe algum arquivo com esse nome no produto? | `find . -iname '*ux-01*' -o -iname '*ux01*'` | **1 único** item: `docs/reports/GRAF-COM-B1-UX-01-relatorio.md` — que é a **proposta UX do módulo Comercial (B1)**, de 09/11/2026, outro escopo |
| 3 | Existe no histórico Git? | `git log --all --oneline -- '*UX-01*'` · `git log --all --diff-filter=D --name-only \| grep -i 'ux\|wireframe'` | **vazio nas duas** — nunca foi versionado nem removido em commit |
| 4 | Quais documentos `GRAF-UX-*` já existiram no histórico? | `git log --all --name-only \| grep -i 'GRAF-UX' \| sort -u` | **apenas `GRAF-UX-03-*`** (fichas técnicas, 21–22/10/2026) — nenhum `GRAF-UX-01`/`GRAF-UX-02` |
| 5 | Existem os wireframes W1–W4 como arquivo? | `find . -type f \( -iname '*wireframe*' -o -iname '*W1*' \)` | **0** |
| 6 | Algum documento contém wireframes W1–W4 de navegação? | `grep -rn 'W1 \|W2 \|W3 \|W4 ' docs --include='*.md' \| grep -i 'menu\|navega\|shell\|sidebar'` | **0**; a única série W1–W6 do repositório é a de `GRAF-UX-03-proposta-simplificacao.md` (listagem, detalhe, etapa, modal — **fichas técnicas**, não navegação) |
| 7 | Existe a lista de correções da Engenharia? | `grep -rn 'correções da Engenharia\|correções apontadas\|ajustes solicitados pela Engenharia\|parecer da Engenharia' docs --include='*.md'` | **0 ocorrências** |
| 8 | Onde os identificadores são citados? | `grep -rn 'GRAF-UX-01\|GRAF-UX-02' docs --include='*.md' \| grep -v GRAF-UX-03` | **3 citações, todas declarando ausência ou citando por referência** (ver §2.1) |
| 9 | Existe cópia fora do repositório? | `find 00-inbox 01-org 04-infra 05-data -maxdepth 5 -iname '*UX*'` (workspace) | **0** documentos de UX; apenas o PDF `T1.3_Consolidacao_Fluxo_Ponta_a_Ponta_GPROS_Graficas.pdf` (fluxo de negócio, não wireframe) |
| 10 | A expressão “Opção 2” da decisão 1 existe em algum documento de UX? | `grep -rn 'orientada a processos\|Opção 2' docs --include='*.md'` | **1** ocorrência útil (`GRAF-BASE-04A-definicao-funcional.md:445`, sobre precedência de custo — outro assunto) e **1** que apenas descreve o shell vigente (`GRAF-COM-B1-UX-01:20`) |

### 2.1 Precedente documental — a ausência já foi registrada duas vezes

| Documento | Data | Registro |
| --- | --- | --- |
| `GRAF-PROC-01-levantamento.md` §2.4 (linha 71) | 20/10/2026 | “**`GRAF-UX-02` não existe como arquivo no repositório** (citado apenas em `GRAF-UI-02.1.1`, linha 6)” |
| `GRAF-PROC-01-levantamento.md` **D-09** (linha 607) e Anexo A (linha 734) | 20/10/2026 | “`GRAF-UX-02` não está no repositório · **A)** fornecer o documento · **B)** aceitar `GRAF-UI-02.1` a `02.3.1` como fonte substituta · Gerente” |
| `GRAF-COM-B1-UX-01-relatorio.md` §0.1 (linha 20) | 09/11/2026 | “`GRAF-UX-01`, `GRAF-UX-02` e o Relatório FE-01 **não existem no repositório** (busca por nome em `docs/` e no workspace: 0 ocorrências)” |

**Inconsistência documental que precisa de decisão do Gerente:** `GRAF-UI-02.1.1-relatorio-entrega.md:6` declara como referência “GRAF-UI-02.1 e **GRAF-UX-02 (aprovados)**”, e `GRAF-PROC-01` registra que esse arquivo não existe. Ou o GRAF-UX-02 existe **fora** do repositório, ou a citação está indevida. Nos dois casos, o texto-base deste refinamento (`GRAF-UX-01` + W1–W4) continua indisponível.

### 2.2 Documentos que existem e **não** são a base (para evitar substituição indevida)

| Documento | Data | Por que **não** substitui GRAF-UX-01 + W1–W4 |
| --- | --- | --- |
| `GRAF-UI-01.2-relatorio-entrega.md` | 19/10/2026 (mesma data da referência) | É **QA do shell** com correção de 2 arquivos CSS (overflow da área central, botão de recolhimento cortado), com defeitos D1–D5. **Não** contém wireframes nem a proposta de arquitetura de navegação |
| `GRAF-UI-02.1` / `02.1.1` / `02.2` / `02.3` / `02.3.1` | 20/10/2026 | São **relatórios de entrega** de telas específicas (`/meu-trabalho`, origem contextual, Super Agente). `GRAF-PROC-01` as registra como “especificações não versionadas; existem apenas os relatórios” |
| `GRAF-UX-03-proposta-simplificacao.md` | 21/10/2026 | Trata **fichas técnicas** (listagem, detalhe, etapa). A série W1–W6 é de outro escopo e explicitamente referencia a identidade visual de GRAF-UI-01/02 |
| `GRAF-COM-B1-UX-01-relatorio.md` | 09/11/2026 | Proposta UX do **módulo Comercial (B1)**, declara ela mesma a ausência de GRAF-UX-01/02 |

## 3. As 4 decisões confirmadas — verificação no código (estado medido, não proposta)

> Esta seção **não** substitui GRAF-UX-01. Ela prova apenas **o que o produto já faz hoje**, para que o refinamento futuro preserve o existente em vez de redesenhá-lo. Toda afirmação abaixo é rastreável em arquivo e linha.

| # | Decisão confirmada | Situação no código | Evidência |
| --- | --- | --- | --- |
| 1 | Área central orientada a processos — **Opção 2** | **Parcialmente verificável.** O shell classifica o menu em duas áreas — **Funcionalidades** e **Administração** — e a área administrativa é decidida pelo **primeiro segmento** da rota (`cpanel`, `adm`, `usuarios`, `perfis`, `configuracoes`), nunca por substring. A expressão “Opção 2” e o desenho da área central por processo **só existem no documento ausente** | `frontend/lib/navigation.ts:10-16` (segmentos administrativos), `:20-21` (rótulos das áreas), `:98-104` (`isAdministrationBranch`), `:124` (`splitMenu`); `Sidebar.tsx:125,509,519` |
| 2 | **“Meu trabalho”** como tela inicial operacional | **Implementado.** É o destino padrão pós-login e é declarado “a entrada operacional única do produto”; o item estrutural `dashboard` é **oculto** da navegação e dos acessos rápidos por `slug` (nunca por nome/URL) | `frontend/lib/authRedirect.ts:18` (`DEFAULT_AUTHENTICATED_ROUTE = '/meu-trabalho'`), `:56`; `navigation.ts:26-33` (`HIDDEN_NAVIGATION_SLUGS = ['dashboard']`), `:38-39` |
| 3 | A tela inicial apresenta **pendências, atividades e processos relevantes** | **Estrutura implementada**, com os três blocos na ordem da decisão e estados vazios informativos. Hoje todos os três exibem estado vazio: o produto não tem fonte de dados de pendência/atividade/processo | `frontend/app/(main)/meu-trabalho/page.tsx:57-71` (Pendências), `:74-88` (Minhas atividades), `:90-104` (Processos em acompanhamento), `:107-173` (Acessos rápidos) |
| 4 | Menu lateral **funcional e retrátil**, com acesso direto às funcionalidades | **Implementado.** Recolhimento no desktop com estado de sessão (`isSidebarCollapsed`), botão com `aria-label` “Recolher/Expandir menu lateral” + `aria-expanded`; em `≤1024px` vira **gaveta** (`role="dialog"`, `aria-modal`), com *focus trap*, `Escape`, travamento de rolagem, fechamento ao navegar e devolução de foco ao conteúdo | `frontend/contexts/LayoutContext.tsx:6-12,26-36`; `Sidebar.tsx:104,121-123,145-159,195-200,202-214,216-226,229-278,390-392,397-400`; `AppLayout.tsx:25` (`data-sidebar-collapsed`) |

### 3.1 Fatos adicionais do shell que o refinamento deve considerar como restrição

| Fato | Evidência | Consequência para W1–W4 |
| --- | --- | --- |
| O menu **não é estático**: é montado a partir de `GET /api/v1/me/modules`, conforme permissões do perfil | `Sidebar.tsx:105` (`useAuth().menu`), `navigation.ts:74-92` | Qualquer wireframe que desenhe uma árvore fixa de menu divergirá do produto real |
| Existe **um único item ativo** por rota (maior prefixo vence), com destaque apenas no item e em seus agrupadores | `navigation.ts:182-218`; `Sidebar.tsx:127-143,286-296` | Wireframes devem mostrar **um** item destacado, nunca dois |
| Existe link “Meu Trabalho” fixo, além da árvore da API, e `aria-current="page"` | `Sidebar.tsx:362,465-466` | A tela inicial não depende de item de menu vindo da API |
| Acessos rápidos usam a mesma composição do menu e **propagam origem contextual** apenas para `/usuarios`, `/configuracoes`, `/fichas-tecnicas` | `navigation.ts:243-263`; `contextualNavigation.ts:25-39`; `meu-trabalho/page.tsx:40,164` | Wireframes com retorno contextual **fora** desses três destinos contrariam o código atual |
| O shell tem *skip link* e `main#conteudo` focável | `AppLayout.tsx:19-21,28` | Wireframes precisam preservar o foco programático após navegação |
| O submenu é **acordeão de um ramo só** (`expandedMenu`), e no desktop recolhido os submenus deixam de existir | `Sidebar.tsx:110,161-172,195-200` | Um wireframe de menu com múltiplos ramos abertos não representa o produto |

## 4. Entrega 1 — W1–W4 revisados

**NÃO ENTREGUES.** Não existe base a revisar:

- os **wireframes W1–W4** não existem no repositório nem no histórico Git (§2, itens 3 a 6);
- o **relatório GRAF-UX-01 v1.0 (19/10/2026)** não existe no repositório nem no histórico (§2, itens 1 a 4);
- a **lista de correções da Engenharia** não existe em nenhum documento (§2, item 7).

Produzir “W1–W4 revisados” sem eles significaria **criar** um documento novo e rotulá-lo como revisão — o que violaria dois comandos do encargo: “Use o relatório GRAF-UX-01 e os wireframes W1–W4 como base” e “Não invente requisitos”, além de “Não crie telas, módulos ou regras de negócio que não estejam no material de referência”.

**Para desbloquear, é necessário receber (qualquer um dos dois caminhos):**

| Caminho | Material | Suficiente para |
| --- | --- | --- |
| A (preferencial) | GRAF-UX-01 v1.0 integral **+** W1–W4 (imagens/texto) **+** tabela de correções da Engenharia com identificador por correção | Revisar W1–W4 preservando o aprovado e mapear cada alteração a um ponto corrigido |
| B (mínimo) | Somente a **tabela de correções** (ID · tela/W · problema observado · correção exigida) **+** W1–W4 atuais | Revisar a partir das correções, desde que os wireframes de origem estejam disponíveis |

Sem **W1–W4** não há o que revisar; sem a **tabela de correções** não há como vincular alteração a ponto corrigido (§5).

## 5. Entrega 2 — Lista de alterações realizadas

**Lista vazia — por definição, não por omissão.** O encargo pede “cada alteração vinculada ao ponto corrigido”; sem os pontos corrigidos (§2, item 7) qualquer item desta lista seria uma alteração inventada, sem vínculo verificável.

| Alteração | Ponto corrigido | Wireframe | Estado |
| --- | --- | --- | --- |
| — | — | — | Nenhuma alteração executada nesta rodada |

**Formato da lista na próxima rodada** (para que a rastreabilidade seja conferível, e não declarada):

| Coluna | Conteúdo exigido | Origem |
| --- | --- | --- |
| `C-n` | Identificador da correção da Engenharia | tabela de correções do GRAF-UX-01 |
| `W-n` | Wireframe afetado | W1–W4 |
| O que muda | Elemento, hierarquia, comportamento, estado ou responsividade | revisão do W-n |
| O que foi preservado | Elementos aprovados que **não** mudaram | GRAF-UX-01 |
| Verificação | Como a correção é comprovada (inspeção, captura, teclado) | critério de aceite |

## 6. Entrega 3 — Decisões preservadas

As quatro decisões confirmadas foram **integralmente preservadas**. Nenhuma foi alterada, reinterpretada, ampliada ou implementada nesta rodada — não houve edição de código, wireframe ou especificação.

| # | Decisão confirmada | Situação nesta rodada | Estado no produto (§3) |
| --- | --- | --- | --- |
| 1 | Área central orientada a processos — **Opção 2** | **Preservada** — não reaberta, não reformulada | Classificação em duas áreas no shell; o desenho por processo depende do documento ausente |
| 2 | **“Meu trabalho”** como tela inicial operacional | **Preservada** | `DEFAULT_AUTHENTICATED_ROUTE = '/meu-trabalho'`; `dashboard` oculto da navegação |
| 3 | Tela inicial com **pendências, atividades e processos** relevantes ao usuário | **Preservada** | Três seções implementadas em `/meu-trabalho` (hoje em estado vazio informativo) |
| 4 | **Menu lateral funcional e retrátil**, com acesso direto às funcionalidades | **Preservada** | Recolhimento no desktop + gaveta acessível em `≤1024px` |

Também preservados, por não haver autorização para alterá-los: a identidade visual vigente (`Sidebar` retrátil, `DataGrid` como grid padrão, `cpanel-tabs` como navegação interna, Super Agente contextual), os contratos de API e as regras de permissão que determinam o menu.

## 7. Entrega 4 — Dúvidas e impedimentos

| ID | Item | Classificação | Pergunta objetiva ao Gerente |
| --- | --- | --- | --- |
| **I-01** | **Ausência dos wireframes W1–W4** | **BLOQUEANTE** | Os W1–W4 podem ser disponibilizados (arquivo/imagem/texto)? Sem eles não existe “revisar preservando o aprovado” |
| **I-02** | **Ausência do GRAF-UX-01 v1.0 (19/10/2026)** | **BLOQUEANTE** | O relatório pode ser versionado em `docs/reports/` antes desta tarefa? |
| **I-03** | **Ausência da lista de correções da Engenharia** | **BLOQUEANTE** | Quais são as correções, **com identificador por correção**? O encargo diz que estão “registradas no GRAF-UX-01”, mas nenhum documento as contém (§2, item 7) |
| **I-04** | `GRAF-UI-02.1.1:6` cita **“GRAF-UX-02 (aprovados)”**, mas o arquivo não existe (registrado em `GRAF-PROC-01` **D-09**) | **Contradição documental** | O GRAF-UX-02 existe fora do repositório (se sim: fornecer) ou a citação deve ser corrigida por errata? |
| **I-05** | **D-09 do `GRAF-PROC-01` segue aberto** (A: fornecer o documento · B: aceitar `GRAF-UI-02.1`–`02.3.1` como fonte substituta) | **Decisão pendente** | Qual opção vale? Se **B**, ela autoriza apenas citar princípios de UX, **não** substitui W1–W4 para fins de revisão |
| **I-06** | **Delimitação de W1–W4** (quais telas cada wireframe cobre) | **Não definido** | Sem o documento não é possível saber se W1–W4 são, por exemplo, “shell + menu”, “tela inicial”, “área central”, “responsivo” — presumir a divisão seria inventar requisito |
| **I-07** | **Objetivo real desta rodada** | **A confirmar** | Se o que se deseja é **documentar a navegação que já existe** (§3), isso é um levantamento — e não uma revisão de W1–W4. Precisa de autorização explícita e de outro identificador, para não se confundir com o refinamento |
| **I-08** | **Aprovação do resultado** | **A confirmar** | Quem valida as revisões de wireframe (Gerente isolado ou Gerente + Engenharia)? Define o critério de aceite da rodada seguinte |

**Nenhuma dúvida foi resolvida por suposição.** Nenhum requisito, tela, módulo, regra de negócio, componente ou fluxo novo foi proposto neste documento.

## 8. Contenção — o que foi e o que não foi feito

| Item | Estado |
| --- | --- |
| Arquivos de produto (`frontend/`, `backend/`) | **Nenhum** tocado |
| Migrations, seeders, contratos, rotas, dependências | **Nenhum** criado ou alterado |
| Documentação | **1 arquivo criado**: este relatório |
| Herança do *working tree* | Arquivos de `frontend/` com `mtime` 08:27–10:24 de 18/11 e evidências `GRAF-COM-B1-F7-H5` de 13:10 **já existiam antes desta rodada** (outra tarefa); este relatório é o único arquivo com `mtime` 14:47 |
| Wireframes W1–W4 | **Não criados, não revisados, não substituídos** |
| Requisitos/telas/módulos novos | **Nenhum** — proibido pelo encargo e pela regra de STOP |
| `tsc`, `lint`, `next build`, PHPUnit | **Não executados** — nada executável mudou, logo não havia o que regredir |
| Commit, push, deploy | **Nenhum** |
| Banco de dados (dev/produção) | **Não consultado nem alterado** |

## 9. Validação desta rodada

| Verificação | Comando / método | Resultado |
| --- | --- | --- |
| Existência da base | 10 buscas de §2 | Base **ausente** (0 arquivos, 0 ocorrências no histórico) |
| Precedente de ausência | leitura de `GRAF-PROC-01` §2.4/D-09 e `GRAF-COM-B1-UX-01` §0.1 | **Confirmado** — dois registros anteriores |
| Estado das 4 decisões no produto | `codegraph_explore` (2 chamadas) + leitura de 8 arquivos | **Confirmado** com arquivo:linha em §3 |
| Arquivos alterados por esta rodada | `git status --porcelain` (**301** entradas antes · **302** depois) + `find -newermt '2026-11-18 00:00'` | **+1**: `docs/reports/GRAF-UX-02-relatorio.md` (`mtime` 14:47); os demais arquivos do dia têm `mtime` anterior (08:27–13:10) e são herdados |
| Integridade do documento | releitura integral após a edição | OK |

## 10. Pendências

| ID | Pendência | Bloqueia | Responsável |
| --- | --- | --- | --- |
| **UX02-P01** | Fornecer **GRAF-UX-01 v1.0** e os **wireframes W1–W4** (ou autorizar o versionamento em `docs/reports/`) | **Toda a tarefa** | Gerente |
| **UX02-P02** | Fornecer a **lista de correções da Engenharia** com identificador por correção (ID · W · problema · correção exigida) | A lista de alterações (§5) | Engenharia → Gerente |
| **UX02-P03** | Resolver **I-04**: citação “GRAF-UX-02 (aprovados)” em `GRAF-UI-02.1.1:6` sem arquivo correspondente | Consistência documental do produto | Gerente |
| **UX02-P04** | Responder **D-09** do `GRAF-PROC-01` (opção A ou B) | Como os princípios de UX são citados nos próximos documentos | Gerente |
| **UX02-P05** | Se o objetivo real for **baseline da navegação existente** (§3), autorizar formalmente um levantamento com identificador próprio | Nada nesta rodada; evita que um levantamento seja confundido com revisão de W1–W4 | Gerente |
| **UX02-P06** | Separar o commit desta entrega do *working tree* herdado (**301** entradas não commitadas antes desta edição) | Rastreabilidade do versionamento | Gerente / Engenharia |

## 11. Declarações finais

1. **Nenhum** wireframe foi criado, revisado ou substituído. W1–W4 **não foram entregues** porque não existem no repositório nem no histórico (§2).
2. **Nenhuma** correção da Engenharia foi inferida, deduzida ou “reconstruída”. A lista de alterações está **vazia por impossibilidade de vínculo**, não por ausência de trabalho (§5).
3. As **4 decisões confirmadas** foram preservadas sem reinterpretação (§6), e o estado atual de cada uma no produto foi medido em código com arquivo e linha (§3).
4. **Nada** foi tocado em `frontend/`, `backend/`, migrations, seeders, rotas, contratos ou dependências. Nenhum teste, build ou suíte foi executado — não havia o que regredir.
5. **Nenhum** requisito, tela, módulo ou regra de negócio novo foi proposto, em observância ao comando “Não invente requisitos”.
6. A ausência da base **já havia sido registrada duas vezes** no repositório (`GRAF-PROC-01` D-09, 20/10/2026; `GRAF-COM-B1-UX-01` §0.1, 09/11/2026), o que caracteriza **dívida documental acumulada**, e não falha desta rodada.
7. Sem **commit, push ou deploy**. O único arquivo produzido é este relatório.

---

## Anexo A — Rastreabilidade dos arquivos citados

| Arquivo | Uso neste relatório |
| --- | --- |
| `frontend/lib/navigation.ts` | Áreas (Funcionalidades/Administração), ocultação de `dashboard`, item ativo único, acessos rápidos |
| `frontend/lib/authRedirect.ts` | `DEFAULT_AUTHENTICATED_ROUTE = '/meu-trabalho'` |
| `frontend/lib/contextualNavigation.ts` | Destinos autorizados para `?from=/meu-trabalho` |
| `frontend/contexts/LayoutContext.tsx` | Contrato de recolhimento (desktop) e gaveta (`≤1024px`) |
| `frontend/components/layout/Sidebar.tsx` | Botão de recolhimento, `aria-expanded`, `aria-modal`, *focus trap*, acordeão de submenu, link “Meu Trabalho” |
| `frontend/components/layout/AppLayout.tsx` | *Skip link*, `data-sidebar-collapsed`, `main#conteudo` focável |
| `frontend/app/(main)/meu-trabalho/page.tsx` | Seções Pendências / Minhas atividades / Processos em acompanhamento / Acessos rápidos |
| `docs/reports/GRAF-PROC-01-levantamento.md` | Registro da ausência de `GRAF-UX-02` (§2.4 linha 71) e decisão **D-09** (linha 607) |
| `docs/reports/GRAF-UI-02.1.1-relatorio-entrega.md` | Citação “GRAF-UX-02 (aprovados)” na linha 6 |
| `docs/reports/GRAF-COM-B1-UX-01-relatorio.md` | Registro da ausência de `GRAF-UX-01`/`GRAF-UX-02` (§0.1, linha 20) |
| `docs/reports/GRAF-UX-03-proposta-simplificacao.md` | Série W1–W6 de **outro escopo** (fichas técnicas), para descartar substituição indevida |
| `docs/reports/GRAF-UI-01.2-relatorio-entrega.md` | QA do shell de 19/10/2026 (mesma data da referência), para descartar substituição indevida |

**Fim do documento — GRAF-UX-02 (STOP por base de referência ausente).**



