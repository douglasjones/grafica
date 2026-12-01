# GRAF-FT-REV-01-A — Revisão técnica independente da Ficha Técnica e diagnóstico do bloqueio do item #511

**Revisão técnica independente, somente leitura, do módulo de Fichas Técnicas (GRAF-BASE-04.A / GRAF-BASE-04.B0) e diagnóstico do bloqueio que impede o item de catálogo #511 de ser configurado comercialmente.**

---

## §0 — Controle do documento

| Campo | Valor |
| --- | --- |
| **Identificador** | `GRAF-FT-REV-01-A` |
| **Natureza** | Auditoria técnica independente (read-only) + diagnóstico de causa + matriz requisito × implementação × evidência |
| **Objeto** | Ciclo de vida da ficha/versão, serviço de aptidão, superfície HTTP, UX de listagem/detalhe/editor e integração com a configuração comercial de item |
| **Contratos de referência** | `docs/reports/GRAF-BASE-04A-definicao-funcional.md` e `docs/reports/GRAF-BASE-04B0-contrato-tecnico.md` (1.992 linhas) |
| **Regime desta rodada** | **Somente leitura.** Nenhum arquivo de produto, teste, migration, seeder, dependência ou `frontend/` foi alterado. Banco de dev consultado apenas por `SELECT` e por métodos de leitura do próprio serviço |
| **Ambiente de verificação** | `dev` — containers `gpros_grafica_dev_backend` / `gpros_grafica_dev_mysql`, banco `gpros_grafica_dev`, empresa `2` |
| **Ferramentas** | CodeGraph (`codegraph_explore`, índice sem aviso de desatualização), leitura direta de código e contrato, MySQL CLI (read-only), `grep`/`wc` |
| **Data** | 24/11/2026 |
| **Veredito** | **APTO no observável / 1 divergência de contrato com impacto de aceite (D-01) / 2 riscos de produto de severidade alta (R-01, R-02) / item #511 não é defeito de código** |
| **Decisão recomendada** | **STOP para revisão de engenharia e de contrato.** Nada deve ser implementado antes das decisões D-01, R-01 e R-03 |
| **Escopo negativo** | Não auditados nesta rodada: motor de custo `04.C/C1/R13-F4`, regras de custo comercial `CB1-E10/E11`, telas comerciais de orçamento, desempenho sob carga, teste de concorrência real |

### §0.1 — Como ler este documento

1. **§3 (matriz)** é a prova de conformidade: cada requisito contratual recebeu um veredito e a evidência que o sustenta.
2. **§4 (diagnóstico)** responde à pergunta operacional: *por que o item #511 não pode ser configurado*. A conclusão é **completude de dados do item**, não defeito de software.
3. **§5 (divergências)** lista o que a implementação faz diferente do contrato — inclusive quando a implementação está **melhor** que o contrato (contrato desatualizado é divergência de mesmo peso, porque é ele que governa o aceite).
4. **§6 (riscos)** e **§7 (plano)** tratam do que ameaça o Comercial, não da ficha em si.

---

## §1 — Escopo, método e limites

### §1.1 — Escopo positivo (o que foi auditado)

| # | Frente | O que foi verificado |
| --- | --- | --- |
| A-1 | **Modelo e dados** | `technical_sheets`, `technical_sheet_versions` (incl. `active_guard`/`draft_guard`), etapas, materiais, recursos, variáveis, histórico |
| A-2 | **Ciclo de vida** | criação de ficha, criação de versão, edição só em rascunho, ativação, substituição da ativa, descarte, exclusão |
| A-3 | **Aptidão (readiness)** | os 15 códigos de bloqueio, ordem de avaliação, contrato de saída `ready` + `blockers[]` |
| A-4 | **Superfície HTTP** | 12 rotas do módulo + `/cost`, permissões por rota, semântica de `PUT`/`POST` |
| A-5 | **UX** | listagem, detalhe (cabeçalho, abas, deep links), editor de versão, painel de custo, mapeamento pendência → campo |
| A-6 | **Integração com o Comercial** | `ItemConfigurationOptionsService::items()` e a razão de o item #511 não ser configurável |
| A-7 | **Dados de dev** | medição quantitativa: 11 fichas, 13 versões (8 ativas / 5 rascunhos), 14 configurações comerciais |

### §1.2 — Método (cinco passos, todos reproduzíveis)

1. **Índice de código** — `codegraph_explore` sobre `TechnicalSheetService`, `TechnicalSheetReadinessService` e `TechnicalSheetVersion` (`active_guard`/`draft_guard`) para mapear o raio de impacto antes de qualquer leitura manual. Resultado: `TechnicalSheetVersion` com **123 chamadores** (backend, frontend e testes) e `TechnicalSheetService` com **17**; nenhum aviso de índice desatualizado.
2. **Contrato linha a linha** — §3 (modelo), §4 (ciclo), §5 (HTTP), §6 (UX) e §7 (critérios de aceite) do `04.B0`, mais §13.4 do `04.A`.
3. **Confronto com o código** — serviços, requests, presenters, rotas e telas.
4. **Medição no ambiente** — consultas `SELECT` e avaliação real da versão 525 pelo serviço de aptidão.
5. **Classificação** — cada item da matriz recebeu `CONFORME`, `DIVERGENTE`, `PARCIAL` ou `NÃO VERIFICÁVEL` (§3.0 define a legenda).

### §1.3 — Limitações declaradas

| # | Limitação | Consequência para o veredito |
| --- | --- | --- |
| L-1 | **Nenhuma suíte foi executada nesta rodada** (auditoria read-only por definição) | O veredito de comportamento apoia-se nas suítes verdes já registradas nos relatórios das fases (`04.B` 211/3.563; `04.C1`, `R13-F2/F3`) e na leitura do código, **não** em execução própria |
| L-2 | **Nenhuma sessão de navegador (CDP)** foi aberta | Afirmações de UX vêm do código e dos roteiros CDP já versionados; não houve reexecução |
| L-3 | Sem teste de concorrência | A unicidade de versão ativa foi verificada **no schema** (índice por ficha), não sob carga concorrente |
| L-4 | Dados de `dev` são sintéticos | As contagens (§4/§6) descrevem o ambiente de desenvolvimento, **não** produção. Nenhuma conclusão sobre volume real de clientes |
| L-5 | O `04.B0` está defasado em relação às revisões posteriores (`04.C`, `R13`) | Toda divergência classificada como “contrato desatualizado” precisa de **errata**, não de mudança de código (§5) |

---

## §2 — Inventário verificado

### §2.1 — Backend: arquivos e responsabilidades

| Arquivo | Linhas | Responsabilidade | Observação da auditoria |
| --- | ---: | --- | --- |
| `Models/TechnicalSheet.php` | — | Ficha: `catalog_item_id`, `last_version_number`, `TracksUserAudit`, `forCompany` | — |
| `Models/TechnicalSheetVersion.php` | — | Versão: `STATUS_DRAFT`/`STATUS_ACTIVE`, `active_guard`/`draft_guard`, `origin_version_id` | Unicidade de ativa é **por ficha**, não por item (R-01) |
| `Services/TechnicalSheetService.php` | **1.948** | CRUD de ficha/versão, ativação, descarte, exclusão, `options()` | Núcleo do ciclo de vida; `syncStages` substitui a árvore inteira |
| `Services/TechnicalSheetReadinessService.php` | **297** | Aptidão da versão → `ready` + `blockers[]` | **15 códigos**, exatamente os 15 do §4.6 |
| `Services/TechnicalSheetCostService.php` | 992 | Custo da versão ativa (04.C1/R13) | Delega ao núcleo compartilhado do F1 comercial |
| `Requests/*` | — | `StoreTechnicalSheetRequest`, `Update…`, `…VersionStatusRequest` | Validação de entrada por rota |
| `Presenters/*` | — | `TechnicalSheetPresenter`, `TechnicalSheetVersionPresenter` | `summary()` deriva `is_editable` de `status === draft` |
| `Routes/api.php` | 81 | 13 rotas sob `module.permission:produtos.ficha_tecnica` | Prefixo `/api/v1/technical-sheets` (linha 19) |

### §2.2 — Superfície HTTP verificada

| Método | Rota | Ação | Regra |
| --- | --- | --- | --- |
| GET | `/technical-sheets` | listagem paginada + filtros | `produtos.ficha_tecnica,view` |
| GET | `/technical-sheets/options` | catálogo para formulários | `…,view` |
| GET | `/technical-sheets/permissions` | capacidades do usuário | — |
| GET | `/technical-sheets/{id}` | detalhe | `…,view` |
| POST | `/technical-sheets` | cria ficha + v1 rascunho | `…,create` |
| PUT | `/technical-sheets/{id}` | edita cabeçalho (item e código congelados após a ativação; nome/notas seguem editáveis) | `…,update` |
| DELETE | `/technical-sheets/{id}` | exclui ficha nunca ativada | `…,delete` |
| POST | `/technical-sheets/{id}/versions` | nova versão (clone da ativa ou em branco) | `…,update` |
| GET | `/technical-sheets/{id}/versions/{version}` | detalhe da versão | `…,view` |
| PUT | `/technical-sheets/{id}/versions/{version}` | grava a árvore da versão (só rascunho) | `…,update` |
| PATCH | `/technical-sheets/{id}/versions/{version}/status` | ativa (e substitui a ativa) | `…,update` |
| POST | `/technical-sheets/{id}/versions/{version}/discard` | descarta rascunho | `…,update` |
| GET | `/technical-sheets/{id}/versions/{version}/cost` | custo estimado (04.C1) | `…,view` |

**Observação A-1 (positiva):** o módulo usa **um único escopo** `produtos.ficha_tecnica` com granularidade por ação — coerente com o `04.B0`. É diferente do padrão comercial (`commercial.configurations`), o que não é defeito, mas explica por que a tela comercial não reusa estas permissões (ver R-03).

### §2.3 — Os 15 códigos de aptidão (conferência nominal)

`item.inactive` · `version.no_stages` · `version.base_unit_mismatch` · `version.commercial_unit_factor_missing` · `stage.operation_inactive` · `stage.setup_time_missing` · `stage.setup_cost_missing` · `stage.run_time_missing` · `stage.primary_resource_missing` · `stage.resource_inactive` · `stage.material_inactive` · `material.base_unit_factor_missing` · `material.material_unit_factor_missing` · `outsourced.basis_missing` · `outsourced.cost_missing`

Contagem mecânica: `grep -c 'this->blocker('` → **15** ocorrências, **15** códigos distintos, e o §4.6 do `04.B0` enumera **15**. **Conforme no conjunto.**

### §2.4 — Frontend verificado

| Arquivo | Papel | Achado relevante |
| --- | --- | --- |
| `fichas-tecnicas/page.tsx` | listagem | `DataGrid`; filtros `q`/produto/situação; `per_page` com seletor (`PAGE_SIZE_OPTIONS`); coluna única “Ficha / Produto”; badge `Pendente` + “Ver pendências”; onboarding com 2 CTAs |
| `fichas-tecnicas/[id]/page.tsx` | detalhe | abas via `components/ui/Tabs.tsx` (`Tabs.module.css`); deep links `?tab=` e `?version=`; ações contextuais “Editar rascunho” / “Ativar versão” / “Nova versão”; faixa de somente leitura na ativa |
| `fichas-tecnicas/nova/page.tsx` | criação | o item define a **unidade base** e limpa o fator; o **nome é digitado** (contrato `2..160`), sem derivação (D-09) |
| `technicalSheetBlockerTargets.ts` | ponte pendência → campo | cobre 12 dos 15 códigos; **não** cobre `outsourced.*` (R-06) |
| `TechnicalSheetVersionEditor.tsx` | editor | descarta silenciosamente linhas de recurso/material sem seleção (linhas 289 e 298) |
| `TechnicalSheetCostPanel.tsx` | custo | consome `/cost`; bloqueios via `TechnicalSheetBlockerList` |
| `TechnicalSheetStageCard.tsx` | etapa em 2 camadas | camada 1 (o que a etapa faz) + complementos recolhíveis |
| `lib/itemConfiguration.ts` | contrato da configuração comercial | consome `/options` e trata `item_multiple_active_versions` / `item_without_active_version` |

### §2.5 — Cobertura de testes já existente (não reexecutada nesta rodada)

| Suíte | Escopo | Situação registrada nas fases |
| --- | --- | --- |
| `TechnicalSheetsModuleTest` | ciclo de vida, permissões, validações, aptidão | 13 testes / ~200 asserções |
| `TechnicalSheetCostCalculationTest` | `/cost` e portões de estado | 19 testes / 278 asserções |
| `TechnicalSheetCostCompositionEquivalenceTest` | equivalência do núcleo de custo | 12 testes / 115 asserções |
| `PermissionMatrixRevocationTest`, `PermissionRevocationTest` | matriz de perfis (transversal) | 5/67 e 7/58 |

**Achado de cobertura (A-2):** existe cobertura forte de **serviço** e **HTTP**, e **nenhuma** suíte de frontend (o repositório não tem runner de testes de frontend — pendências `F2-R05`/`F3-R02`). Toda regressão de tela só é detectável por roteiro CDP manual.

---

## §3 — Matriz requisito × implementação × evidência

### §3.0 — Legenda de veredito

| Veredito | Significado |
| --- | --- |
| **CONFORME** | Implementação atende ao contrato, com evidência no código ou no ambiente |
| **CONFORME+** | Implementação é **mais restritiva** que o contrato e o comportamento extra foi aprovado em fase posterior (não é defeito; exige errata) |
| **PARCIAL** | Atende no principal, com lacuna secundária identificada |
| **DIVERGENTE** | Difere do contrato de forma observável (inclui contrato desatualizado) |
| **NÃO VERIFICÁVEL** | Exigiria execução de suíte, CDP ou dados de produção — fora do regime desta rodada |

### §3.1 — `04.A` (definição funcional)

| Requisito | O que diz o contrato | O que o código faz | Veredito | Evidência |
| --- | --- | --- | --- | --- |
| Dois estados de versão | `draft` e `active` | `STATUS_DRAFT` / `STATUS_ACTIVE`, com `active_guard`/`draft_guard` garantindo 1 ativa e 1 rascunho por ficha | **CONFORME** | `TechnicalSheetVersion`, migrations-core do módulo |
| Versão ativa é imutável | Edição só em rascunho | `updateVersion` responde **409** quando `status !== draft`; presenter expõe `is_editable = status === draft`; tela bloqueia inputs | **CONFORME** | `TechnicalSheetService::updateVersion`; `TechnicalSheetVersionPresenter::summary` |
| §13.4-9 — editar ficha ativa gera nova versão | Sem alterar a ativa | `createVersion` clona a ativa em `origin_version_id`, incrementa `last_version_number` e nasce `draft` | **CONFORME** | `TechnicalSheetService::createVersion` (linhas 475-534) |
| Histórico de versões | Lista com número, situação, autor e datas | `TechnicalSheetVersionPresenter::summary` por versão | **CONFORME** | detalhe `[id]/page.tsx`, aba Histórico |
| Auditoria | Toda escrita auditada | `TracksUserAudit` nos dois models + `auditLogService->log` nas escritas | **CONFORME** | `TechnicalSheetService` (log de criação, ativação, descarte, exclusão) |

### §3.2 — `04.B0` §3 e §4 (modelo de dados e ciclo)

| Requisito | O que diz o contrato | O que o código faz | Veredito | Evidência |
| --- | --- | --- | --- | --- |
| Dinheiro em `decimal(15,4)` | padrão de todos os valores monetários | colunas monetárias em `(15,4)` | **CONFORME** | migrations-core; linha 181 do `04.B0` |
| **DA-06** — `setup_time` e `setup_cost` **apenas na etapa**, “proibida soma com `productive_resources.fixed_setup_cost`” | linha 128 e **C3** (linha 1779) reafirmam a proibição | existe `technical_sheet_stages.setup_cost_mode` com três modalidades, e a modalidade `resource`/`stage_plus_resource` **cobra** o `fixed_setup_cost` do recurso; `/options` publica `setup_cost_modes` e `fixed_setup_cost` | **DIVERGENTE → D-01** | `04.B0:128` e `04.B0:1779` × `TechnicalSheetService:210` e `TechnicalSheetService:135/197`; `grep -c setup_cost_mode 04B0` → **0** e `grep -c R13 04B0` → **0** |
| Remoção de versão é física | §5.6: “não há soft delete de versão” | exclusão física | **CONFORME** | model sem `SoftDeletes` |
| Unicidade de ativa | 1 ativa **por ficha** | índice único por `(technical_sheet_id, active_guard)` | **CONFORME ao contrato / risco R-01** | o contrato não define unicidade **por item**, e o Comercial depende dela |
| §4.6 — 15 códigos de aptidão | 15 códigos, `ready` = lista vazia | 15 códigos, mesmos nomes | **CONFORME** | §2.3 |
| §4.6 — semântica de `stage.setup_cost_missing` | “`setup_cost` nulo” | o código só acusa quando a modalidade **cobra** a parcela da etapa e o valor é `null` (mensagem condicional) | **DIVERGENTE → D-02** | `TechnicalSheetReadinessService` (bloco de setup) × `04.B0:772` |
| Aptidão ignora custo zero | o `04.B0` não prevê custo zero | `04.C1/D-2` acrescentou `material.zero_cost` / `stage.resource_zero_cost` **fora** do readiness; a listagem pode exibir “estrutura apta” para versão que o `/cost` recusa | **PARCIAL → R-05** | `TechnicalSheetCostService` e relatório `04.C1` (A-01) |

### §3.3 — `04.B0` §5 (superfície HTTP)

| Requisito | O que diz o contrato | O que o código faz | Veredito | Evidência |
| --- | --- | --- | --- | --- |
| Permissão por rota | escopo `produtos.ficha_tecnica` + ação | middleware por rota com a ação correspondente | **CONFORME** | `Routes/api.php` (linhas 19-81) |
| 409 de rascunho duplicado | já existe rascunho | `createVersion` responde 409 com mensagem acionável | **CONFORME** | `TechnicalSheetService:500-509` |
| 409 de versão não editável | ativa não recebe `PUT` | `updateVersion` 409 quando não é rascunho | **CONFORME** | `TechnicalSheetService:681-683` |
| `PUT` substitui a árvore | “campo ausente é removido” | `syncStages` grava `?? []` nos três níveis → corpo sem `stages` **apaga** etapas | **CONFORME ao contrato / risco R-04** | `TechnicalSheetService:355`, `:540`, `:690-691`; `04.B0:1053` |
| Ativação substitui a ativa | versão anterior vira histórica | transação marca a anterior como inativa e ativa a nova | **CONFORME** | `TechnicalSheetService:758-835` |
| Exclusão de ficha | proibida se já houve ativação | `destroy` verifica `activated_at` e responde 409 | **CONFORME** | `TechnicalSheetService:449-455` |
| Descarte de rascunho | remove só rascunho | `discard` exige `draft` | **CONFORME** | rota `POST …/discard` |
| `§5.11 /options` | catálogo de itens, unidades, operações, recursos, materiais | entrega também `setup_cost_modes` e `fixed_setup_cost` por recurso | **DIVERGENTE (aditivo) → D-08** | `TechnicalSheetService:210` e `:135/197` |
| `/cost` | não existe no `04.B0` | endpoint aditivo do `04.C1`/`R13` | **CONFORME por contrato posterior** | `Routes/api.php`; relatórios `04.C1` e `R13-F3` |

### §3.4 — `04.B0` §6 (UX) e `04.A` (§5)

| Requisito | O que diz o contrato | O que o código faz | Veredito | Evidência |
| --- | --- | --- | --- | --- |
| §6.2 — colunas “Ficha” e “Produto” separadas | duas colunas | coluna única **“Ficha / Produto”**, com o código da ficha como metadado | **DIVERGENTE → D-03** | `04.B0:1443-1457` × `fichas-tecnicas/page.tsx:372`; aprovado no `GRAF-UX-03-F1` |
| §6.2 — “Cálculo: ícone + tooltip com a **contagem** de blockers” | contagem visível | badge `Pendente` com tooltip fixo + ação “Ver pendências”, **sem contador** | **PARCIAL → D-04** | `page.tsx:454-467`; DP-03 segue aberto |
| §6.2 — ações por linha | Abrir / Editar / Nova versão / Excluir | “Abrir”, “Editar ficha”, **“Continuar rascunho”** (não prevista) e “Excluir” (só para ficha nunca ativada) | **PARCIAL → D-05** | `page.tsx:474-542`, `:491-542`, `:534` |
| §6.2 — excluir só sem ativação | idem | `canDelete && !hasActivatedVersion` | **CONFORME** | `04.B0:1466` × `page.tsx:534` |
| §6.3 — abas internas | padrão do UI-Kit | usa `components/ui/Tabs.tsx` (`Tabs.module.css`), com as 3 abas Visão geral · Versão · Histórico; a classe `cpanel-tab` **não existe** em nenhum arquivo do `frontend/` | **DIVERGENTE → D-07** | `[id]/page.tsx:46-50` × `grep -rn 'cpanel-tab' frontend/` → **0**; `grep -c 'cpanel' ui-kit.css` → **0** |
| §6.4-D — descarte de rascunho | “existe outra versão” | exige `canUpdate` **e** `hasOtherVersions` | **CONFORME+ → D-06** | `[id]/page.tsx:374-375` (derivação) e `:955-956` (repasse ao editor); corrigido na `04.B` |
| §6.4 — versão ativa em leitura | sem edição na ativa | ações contextuais só para rascunho (`draftVersion && canUpdate`), “Ativar versão” condicionado e editor bloqueado na ativa | **CONFORME** | `[id]/page.tsx:551-597`; `TechnicalSheetVersionEditor` (inputs desabilitados na ativa) |
| Pendência navegável | clicar na pendência leva ao campo | `technicalSheetBlockerTargets` mapeia chave → seção/campo, com abertura da camada 2 | **PARCIAL → R-06** | `technicalSheetBlockerTargets.ts:88` (`ledgerFallback`), `:105-107` (`catalog_item_id` → aba Identificação) e `:110-112` (caminho fora de `stages.*` → **sem alvo**); 3 códigos sem alvo |
| §6.6 — criação | seleciona item de catálogo | item define a unidade base; **nome digitado** (`04.B0:1249`, `2..160`), sem derivação | **CONFORME** (observação D-09) | `nova/page.tsx:183-193` (item → `baseUnit`) e `:428-443` (campo `name`) |

### §3.5 — §7 (critérios de aceite) — amostragem verificada nominalmente

| CA | Tema | Veredito | Evidência |
| --- | --- | --- | --- |
| **CA-16** | Bloqueio de ativação por pendência estrutural | **CONFORME** | 15 códigos; `activate` recusa com 422 e lista de blockers; `TechnicalSheetsModuleTest` |
| **CA-26** | Descarte da única versão de uma ficha | **CONFORME** | `discard` recusa a última versão; `hasOtherVersions` na tela |
| **CA-31** | Editar ficha ativa sem alterar a ativa | **CONFORME** | §3.1 (linha do `§13.4-9`) |

**Nota de método (A-3):** a rastreabilidade nominal dos **38** critérios de aceite do `04.B0` §7 não foi feita nesta rodada — foi verificada a amostra acima (escolhida por ser a de maior risco de regressão) mais as linhas de §3.1–§3.4, que cobrem os mesmos comportamentos. A rastreabilidade completa é a pendência **FT-REV-01-A-P04**.

---

## §4 — Diagnóstico do bloqueio do item #511

### §4.1 — Ficha técnica do caso (dados medidos, não inferidos)

| Elemento | Valor medido |
| --- | --- |
| **Item de catálogo** | `511` — “Adesivação de fachada existente”, `status = active`, unidade `square_meter`, empresa `2` |
| **Ficha técnica** | `489` — nome “desivação de fachada existente — AM Fachadas”, `last_version_number = 1` |
| **Versões da ficha** | **1** (versão `525`, `version = 1`) |
| **Situação da versão 525** | `draft`, `activated_at = NULL` (nunca ativada), `active_guard = NULL`, `draft_guard = 1` |
| **Etapas da versão 525** | **0** |
| **Resultado de `ReadinessService::evaluate(525, item 511)`** | `ready = false`, `blockers = ["version.no_stages"]` |
| **Presença em `GET /commercial/configurations/options`** | **ausente** |
| **Configurações comerciais existentes para o item 511** | **0** |

### §4.2 — Cadeia causal (do dado ao sintoma)

1. **O item existe e está ativo** — logo não é `item.inactive`.
2. **A ficha existe, mas nasceu incompleta** — versão 1 com **zero etapas**.
3. **A versão nunca foi ativada** — `activated_at = NULL`. Não é escolha do sistema: a ativação está bloqueada pela própria aptidão, que devolve `ready = false` com **`version.no_stages`**.
4. **`ItemConfigurationOptionsService::items()` filtra por existência de versão ativa (linhas 45-54):** `whereIn('id', array_keys($versionsByItem))`, onde `$versionsByItem` só recebe versões com `status = active` (linhas 76-82). Com zero versões ativas, o item **não entra na lista** — é a regra contratual `GRAF-COM-B1-ARQ-02` §8.2 linha 2 / `T-CF-07`, documentada nas linhas 24-30 do próprio serviço.
5. **Sintoma na tela comercial:** o item 511 **não aparece** no seletor de configuração. Não há mensagem de erro, porque a leitura não erra: ela simplesmente não lista o que não pode ser configurado.
6. **Se a criação for forçada pela API**, o serviço de escrita responde **`422 configuration.item_without_active_version`** (`ItemConfigurationService`, linhas 34, 386 e 537-557 — a mensagem é emitida lá, não em `/options`).
7. **Conclusão:** o bloqueio é **completude de dados do item** (ficha sem roteiro, versão não ativada). **Não há defeito de código em nenhum elo desta cadeia** — cada etapa se comporta exatamente como o contrato manda.

### §4.3 — Evidências executadas nesta rodada

| # | Evidência | Comando (resumo) | Resultado |
| --- | --- | --- | --- |
| E-1 | Ficha/versão/item + aptidão real | `tinker --execute` chamando `ReadinessService::evaluate(525, item 511)` | `ready=false`; `blockers=["version.no_stages"]` |
| E-2 | Inventário ficha × versões | `SELECT … FROM technical_sheets ts LEFT JOIN technical_sheet_versions v` | ficha 489 → 1 versão, 0 ativas, 1 rascunho |
| E-3 | Versões ativas por item | `SELECT … WHERE v.status='active'` | item 3 → 1 ativa; item **4 → 4 ativas**; item 5 → 1; item 6 → 2; item 511 → **0** |
| E-4 | Conteúdo de `/options` | `tinker` chamando `ItemConfigurationOptionsService::items(2)` | devolve **4 itens** (6, 3, 5, 4) — **sem** o 511; item 4 vem com **4** `active_versions`, item 6 com **2** |
| E-5 | Configurações comerciais existentes | `SELECT catalog_item_id, status, pinned version status, COUNT(*)` | **14** configurações, todas `draft`, todas em itens **3** (6) e **5** (8), todas apontando para versão **ativa** |
| E-6 | Contagem de etapas da versão | `SELECT COUNT(*) FROM technical_sheet_stages WHERE technical_sheet_version_id = 525` | **0** |

**Leitura conjunta de E-4 e E-5:** as 14 configurações existentes estão exatamente nos dois itens com **uma única** versão ativa; os itens com 0 ou 2+ versões ativas têm **zero** configurações. Ou seja, o ambiente nunca conseguiu configurar um item ambíguo ou sem ativa — o dado confirma o comportamento do contrato, e não o contrário.

### §4.4 — Hipóteses descartadas (com o teste que as descartou)

| Hipótese | Teste | Resultado |
| --- | --- | --- |
| H-1 — Falta de permissão do usuário | leitura de permissões do módulo e do serviço `/options` (que não filtra por permissão) | **descartada**: o filtro é por versão ativa; permissão só governa as rotas de ficha |
| H-2 — Item inativo/excluído | status do item 511 | **descartada**: `active` |
| H-3 — Ficha inexistente ou de outra empresa | `technical_sheets.id = 489`, `company_id = 2` | **descartada**: existe, mesma empresa |
| H-4 — Corrupção de dados / encoding | leitura integral da ficha e da versão | **descartada**: dados íntegros; o nome da ficha tem apenas grafia diferente do item (D-09) |
| H-5 — Falta de fator comercial de unidade | comparar `base_unit` (`square_meter`) com a unidade do item (`square_meter`) | **descartada**: iguais, não incide `version.commercial_unit_factor_missing` |
| H-6 — Defeito no `active_guard`/`draft_guard` | unicidade por ficha no schema | **descartada**: sem rascunho concorrente, sem ativa órfã |
| H-7 — Item “sumiu” por bug de listagem no frontend | `/options` retornado pelo serviço real | **descartada**: o item já está ausente na **API**, antes da tela |

### §4.5 — Natureza do bloqueio

| Pergunta | Resposta |
| --- | --- |
| É defeito de software? | **Não.** Todos os elos aplicam o contrato vigente. |
| É defeito de dados? | **Sim** — ficha 489 nasceu sem roteiro e sua única versão nunca foi ativada. |
| É lacuna de UX? | **Parcialmente** — o item desaparece do seletor **sem explicação** ao operador (R-02). |
| Exige mudança de código? | **Não para o caso #511.** Exige decisão de produto para R-01/R-02 e errata para D-01 (ver §7). |
| Exige ação operacional? | **Sim** — completar a versão 525 e ativá-la (§4.6). |

### §4.6 — Passo a passo de desbloqueio (operacional, sem SQL)

Nada abaixo exige escrita direta no banco; o caminho é o da própria tela.

1. **Abrir a ficha** `Cadastros técnicos → Fichas técnicas → “desivação de fachada existente — AM Fachadas”`.
2. **Entrar na aba Versão** — o deep link `?tab=versao` já abre a versão em foco (rascunho `v1`).
3. **Incluir pelo menos uma etapa** com operação ativa, recurso principal ativo, `setup_time`/`run_time` e material com fator de unidade — é o que remove `version.no_stages` e as pendências derivadas.
4. **Conferir o painel de pendências** até zerar (as 15 chaves de §2.3 são as únicas possíveis).
5. **Ativar a versão** — a ativação só é aceita com `ready = true`.
6. **Verificar o resultado** na tela comercial: o item 511 passa a aparecer em `Configurações comerciais → Nova configuração` (o filtro do §4.2 passa a satisfazer).
7. **Corrigir o nome da ficha** (opcional, D-09) por `PUT /technical-sheets/489`: o nome permanece editável a qualquer momento — apenas **item** e **código** ficam congelados após a ativação (`TechnicalSheetService:388-405`).

> **Atenção operacional (R-03):** se o perfil do operador **não** tiver `produtos.ficha_tecnica,delete`, a ficha 489 é um beco sem saída enquanto tiver uma única versão: descartar a última versão é recusado (CA-26) e excluir a ficha exige `delete`. A saída é completar a versão (§4.6-3) ou usar um perfil com `delete`.

---

## §5 — Divergências encontradas

### §5.0 — Quadro-resumo

| ID | Divergência | Tipo | Severidade | Ação recomendada |
| --- | --- | --- | --- | --- |
| **D-01** | `setup_cost_mode` e cobrança do `fixed_setup_cost` do recurso contradizem **DA-06** e **C3** do `04.B0` | Contrato desatualizado (R13) | **ALTA** | Errata `04.B0` R1 |
| **D-02** | Semântica de `stage.setup_cost_missing` mudou com a modalidade | Contrato desatualizado | **MÉDIA** | Errata `04.B0` R1 |
| **D-07** | Padrão `cpanel-tab` exigido pelo `AGENTS.md` **não existe** no UI-Kit | Governança de UI-Kit | **MÉDIA** | Decisão de UI-Kit |
| **D-03** | Listagem usa coluna única “Ficha / Produto” | Contrato desatualizado (UX-03) | BAIXA | Errata `04.B0` R1 |
| **D-04** | Badge de pendência sem a contagem de blockers prevista | Contrato × UX | BAIXA | Errata ou implementar (DP-03) |
| **D-05** | Ação “Continuar rascunho” não prevista no contrato | Aditivo aprovado na UX-03 | BAIXA | Errata `04.B0` R1 |
| **D-06** | Descarte exige `canUpdate` + `hasOtherVersions` (contrato só cita “existe outra versão”) | Implementação mais restritiva | BAIXA | Errata `04.B0` R1 |
| **D-08** | `/options` publica `setup_cost_modes` e `fixed_setup_cost` | Aditivo (R13-F2) | BAIXA | Errata `04.B0` §5.11 |
| **D-09** | O nome da ficha é **digitado livremente** (`04.B0:1249`, `required 2..160`) e não acompanha o item — a ficha 489 tem erro de grafia (“desivação”) | Qualidade de dado / observação | **OBSERVAÇÃO** | Correção operacional do nome (§4.6-7) |

**Contagem: 8 divergências (D-01…D-08) + 1 observação (D-09) — 1 alta, 2 médias, 5 baixas.** Nenhuma delas é regressão funcional; **sete** são de documentação/aditivo, **uma** (D-07) é de governança de UI-Kit e **D-09** não é divergência (é qualidade de dado).

### §5.1 — D-01 (ALTA) — O contrato `04.B0` contradiz o modelo de custo de preparação em vigor

- **Contrato:** `DA-06` (linha 128) fixa `setup_time_minutes`/`setup_cost` **apenas na etapa** e proíbe explicitamente somar `productive_resources.fixed_setup_cost`; `C3` (linha 1779) reforça: *“não somar: o setup da ficha é autoritativo (R-04)”*. O `04.B0` **não menciona** `setup_cost_mode` em nenhuma das 1.992 linhas (`grep` → 0).
- **Implementação:** `technical_sheet_stages.setup_cost_mode` com três modalidades (`stage`, `resource`, `stage_plus_resource`); nas duas últimas o `fixed_setup_cost` do recurso **entra no custo**; `/options` publica `setup_cost_modes` e `fixed_setup_cost` por recurso (`TechnicalSheetService:210`, `:135`, `:197`).
- **Por que não é regressão:** a mudança foi entregue e homologada nas fases `GRAF-BASE-04.R13-F2` e `F3` (7 verificações CDP, painel com parcela “Cobrado”/“Informativo”), e há testes verdes de decomposição.
- **Risco real:** um auditor que leia o `04.B0` isolado **concluiria que a implementação viola DA-06/C3**. Isso contamina o aceite da ficha e, pior, o `Comercial` — os contratos `CB1` de custo herdam a definição de “custo de preparação” do `04.B0`.
- **Recomendação:** errata `04.B0` **R1** substituindo DA-06/C3 pela regra vigente (modalidade por etapa + natureza informativa/cobrada), com remissão ao `R13`, **antes** de qualquer nova fase comercial que dependa do custo de preparação.

### §5.2 — D-02 (MÉDIA) — `stage.setup_cost_missing` mudou de significado

- **Contrato:** linha 772 define o bloqueio como “`setup_cost` nulo”.
- **Implementação:** o bloqueio só incide quando a modalidade **cobra** a parcela da etapa e o valor é `null`; nas modalidades `resource`/`stage_plus_resource` o custo é derivado do recurso e a ausência do `setup_cost` da etapa **não** bloqueia. A mensagem é condicional.
- **Efeito:** a mesma versão pode ser `ready = true` sem `setup_cost` preenchido — comportamento **correto** para a R13, **impossível** de inferir do `04.B0`.
- **Recomendação:** mesma errata de D-01, com a tabela de incidência por modalidade.

### §5.3 — D-07 (MÉDIA) — O padrão obrigatório `cpanel-tab` não existe no UI-Kit

- **Regra vigente (`AGENTS.md`):** o padrão oficial de navegação interna é a composição `cpanel-tabs`/`cpanel-tab` do `frontend/styles/ui-kit.css`, e “novas navegações internas não devem criar estilos paralelos”.
- **Realidade medida:** `grep -rn 'cpanel-tab' frontend/` → **0** ocorrências; `grep -c 'cpanel' frontend/styles/ui-kit.css` → **0**. O padrão real de abas internas é o componente `frontend/components/ui/Tabs.tsx` com CSS module próprio (`Tabs.module.css`), que é o que a tela de fichas usa.
- **Origem:** o próprio `04.B0` §6.3 registrou a contingência (a classe não existia na época) e a tela seguiu o único padrão disponível.
- **Risco:** duas fontes normativas divergentes — a regra do workspace aponta para um componente **inexistente**. Qualquer implementação futura (telas comerciais B2/B3 em particular) fica sem padrão executável: um dev pode “criar o `cpanel-tab`” e outro “usar `Tabs`”, gerando dois padrões de abas.
- **Recomendação:** decisão de UI-Kit, uma das duas: (a) criar o `cpanel-tab` e migrar as telas existentes; (b) atualizar o `AGENTS.md` reconhecendo o padrão real. **Não** é implementação desta fase.

### §5.4 — D-03, D-04, D-05 (BAIXAS) — divergências de listagem

| ID | Contrato | Implementação | Observação |
| --- | --- | --- | --- |
| **D-03** | colunas “Ficha” e “Produto” separadas (`04.B0:1443-1457`) | coluna única **“Ficha / Produto”** com código como metadado | aprovado no `GRAF-UX-03-F1` para reduzir densidade; o contrato não foi atualizado |
| **D-04** | “Cálculo: ícone + tooltip com a **contagem** de blockers” | badge `Pendente` com tooltip fixo e ação “Ver pendências”, **sem contador** | a contagem ficou como pendência **DP-03** da UX-03: hoje o operador sabe *que* há pendência, não *quantas* |
| **D-05** | ações por linha: Abrir / Editar / Nova versão / Excluir | “Abrir”, “Editar ficha”, **“Continuar rascunho”** (primária, não prevista) e “Excluir” condicionado | “Continuar rascunho” é aditivo útil (leva direto ao rascunho via `?tab=versao&version=`), mas não está no contrato |

### §5.5 — D-06 (BAIXA) — Descarte é mais restritivo que o contrato

- **Contrato:** o descarte de rascunho depende de “existir outra versão”.
- **Implementação:** além disso, exige `canUpdate` **e** `hasOtherVersions` — correção aplicada na fase `04.B` porque ações de descarte apareciam para perfis sem permissão de escrita.
- **Efeito:** comportamento correto e coberto; o contrato precisa registrar o requisito de permissão.

### §5.6 — D-08 (BAIXA) — `/options` é um superconjunto do contrato

- **Contrato:** `/options` (§5.11) publica itens, unidades, operações, recursos e materiais.
- **Implementação:** publica **também** `setup_cost_modes` e `fixed_setup_cost` por recurso (R13-F2), de que a tela depende para a prévia por lote.
- **Efeito:** aditivo compatível (nenhum consumidor antigo quebra), mas é contrato de leitura que não está documentado onde um integrador procuraria.

### §5.7 — D-09 (OBSERVAÇÃO) — O nome da ficha é livre e não acompanha o item

- **Contrato:** `04.B0:1249` define `name` como `required`, `string`, `2..160` — campo **livre**, digitado pelo usuário; em nenhum ponto o contrato exige derivação do nome do item.
- **Implementação:** a tela `nova/page.tsx` mantém `name` vazio e o usuário digita (`:428-443`); selecionar o item só preenche `baseUnit` e limpa o fator comercial (`:183-193`). Não há derivação nem re-derivação posterior.
- **Portanto:** a implementação está **CONFORME**; o que existe no caso é **erro de grafia** no dado (“desivação de fachada existente” × “Adesivação de fachada existente”) e a consequência normal de um campo livre: busca por nome **não** encontra a ficha pelo nome do item.
- **Recomendação:** nenhuma mudança de código; corrigir o nome da ficha 489 pelo fluxo normal (§4.6-7) — o nome é editável inclusive após a ativação, ao contrário do **item** e do **código**, que ficam congelados (`TechnicalSheetService:388-405`). Se o produto quiser busca tolerante, o caminho é buscar por **item**, não re-derivar o nome.

---

## §6 — Riscos para o Comercial

| ID | Sev. | Risco | Evidência | Impacto | Mitigação proposta |
| --- | --- | --- | --- | --- | --- |
| **R-01** | **ALTO** | **Nada garante uma única versão ativa por item.** A unicidade é por **ficha**; duas fichas do mesmo item podem ter versões ativas ao mesmo tempo. O `/options` mantém esse item listado e o `POST` responde `422 configuration.item_multiple_active_versions` | item **4** com **4** versões ativas (fichas 31/181/182/183) e item **6** com **2** (fichas 28/33) no dev | O operador comercial escolhe o item na tela e é recusado **no fim** do preenchimento — retrabalho e sensação de erro do sistema | **Decisão de produto:** ou regra de unicidade por item (restrição de schema + ativação recusando a segunda), ou seleção explícita de versão na configuração. Enquanto não decidido, o `/options` deveria **anunciar** a ambiguidade em vez de listar o item silenciosamente |
| **R-02** | **ALTO** | **Item sem versão ativa desaparece do seletor sem explicação** — é o caso #511 | E-4 (item ausente) e §4.2 | O operador não descobre *por quê* o item não aparece e não tem ação possível na tela comercial; escalona como “bug” | Mensagem/empty-state na tela comercial (“existem itens com ficha em elaboração”) **sem** mudar o contrato `GRAF-COM-B1-ARQ-02` §8.2 / `T-CF-07`; o sinal na listagem de fichas (badge `Pendente`) já existe |
| **R-03** | **MÉDIO** | **Beco sem saída de ficha vazia para perfis sem `delete`** | ficha 489 (1 versão, rascunho, nunca ativada); CA-26 + `produtos.ficha_tecnica,delete` | Ficha órfã polui listagens e busca indefinidamente | Conceder `delete` ao perfil gestor **ou** permitir descartar a única versão quando a ficha nunca foi ativada (mudança de contrato §4.7/CA-26) |
| **R-04** | **MÉDIO** | **`PUT` de versão apaga a árvore quando `stages` está ausente** — o contrato manda remover o que não veio | `TechnicalSheetService:355/540/690-691`; `04.B0:1053` | Um integrador ou agente que envie só `base_quantity` **apaga o roteiro**, e a requisição ainda passa na validação | Exigir `stages` presente (validação aditiva) antes de qualquer escrita por agente; não altera a semântica de remoção interna |
| **R-05** | BAIXO | **Aptidão verde não garante custo calculável** — `readiness` ignora custo zero (`D-2`) | `/cost` recusa com 422 `material.zero_cost`; A-01 do `04.C1` | Versão “pronta” na listagem e bloqueada no painel de custo | Unificar as duas fontes de verdade ou explicitar no rótulo que “apta” ≠ “custeável” |
| **R-06** | BAIXO | **3 dos 15 códigos de pendência não têm alvo navegável** (`outsourced.basis_missing`, `outsourced.cost_missing`, `item.inactive`) | `technicalSheetBlockerTargets.ts` | Pendência exibida sem CTA de resolução | Mapear o alvo ou marcar explicitamente “resolver no cadastro do item” |
| **R-07** | BAIXO | **Custo de leitura da listagem cresce com etapas × materiais** (`per_page` até 100, aptidão avaliada por versão) | `TechnicalSheetIndexRequest`; `VERSION_RELATIONS` | Degradação perceptível quando o Comercial listar fichas | Medir antes das telas comerciais; se necessário, aptidão em coluna materializada |

### §6.1 — Por que R-01 e R-02 são altos

Os dois riscos atingem **o mesmo ponto do fluxo comercial** (o seletor de item) por motivos opostos:

- **R-02** — o item existe, tem ficha, mas **não aparece** (excesso de restrição silenciosa).
- **R-01** — o item aparece, é selecionado, mas **é recusado depois** (falta de restrição na listagem).

Nenhum dos dois é regressão da ficha: são **consequências do contrato do Comercial** sobre um domínio em que a ficha não garante unicidade por item. O item 4 do dev é a prova material de que a ambiguidade é alcançável — as três fichas de homologação da `R13-F4.2` foram ativadas no mesmo item de catálogo, o que é permitido pelo schema e invisível para a tela de fichas.

---

## §7 — Recomendações e plano priorizado

### §7.1 — Prioridades

| Prio | Ação | Resolve | Esforço | Bloqueia |
| --- | --- | --- | --- | --- |
| **P1** | **Errata `04.B0` R1** — DA-06/C3 substituídos pela regra de modalidade; semântica de `stage.setup_cost_missing`; coluna “Ficha / Produto”; `Continuar rascunho`; `canUpdate` no descarte; `/options` aditivo | D-01, D-02, D-03, D-04, D-05, D-06, D-08 | Documental | Aceite formal da ficha e qualquer fase comercial que dependa de “custo de preparação” |
| **P2** | **Decisão de produto sobre unicidade de versão ativa por item** (R-01) | R-01 | Decisão + (se regra) mudança de schema | Telas comerciais B2/B3; configuração de itens com mais de uma ficha |
| **P3** | **Sinal de “item com ficha em elaboração” na tela comercial** (R-02) e definição do destino de ficha vazia (R-03) | R-02, R-03 | Pequeno (frontend + texto) ou contrato | Operação comercial diária |
| **P4** | **Robustez de escrita**: exigir `stages` no `PUT` de versão (R-04); alvos de pendência para `outsourced.*`/`item.inactive` (R-06) | R-04, R-06 | Pequeno (backend + mapa de alvos) | Escrita por agente (B7) |
| **P5** | **Governança de UI-Kit**: criar `cpanel-tab` **ou** atualizar `AGENTS.md`/`04.B0` | D-07 | Pequeno, porém transversal | Novas telas internas |
| **P6** | **Ação operacional imediata**: completar e ativar a versão 525 (§4.6) | Caso #511 | Minutos, pela tela | Nenhuma entrega de código |

### §7.2 — Ordem de execução recomendada

```
P6 (agora, operacional — desbloqueia #511 sem código)
  └─ P1 (errata 04.B0 R1 — reabre o aceite da ficha com o contrato correto)
       ├─ P2 (decisão de unicidade por item) ──► desbloqueia B2/B3 comerciais
       ├─ P3 (sinal na tela comercial) ────────► depende de P2 para o texto final
       ├─ P4 (robustez de escrita) ────────────► pré-requisito de escrita por agente
       └─ P5 (UI-Kit) ─────────────────────────► independente, mas transversal
```

**Nada em P1–P5 deve ser implementado nesta fase.** Esta é uma auditoria; a implementação exige decisão do Gerente (P2/P3) e autorização de errata (P1).

### §7.3 — O que **não** recomendo

| Não recomendado | Por quê |
| --- | --- |
| Fazer o `/options` listar itens sem versão ativa | Contraria `GRAF-COM-B1-ARQ-02` §8.2 linha 2 e `T-CF-07`, que estão corretos: listar o que não pode ser configurado apenas desloca o erro para o fim do fluxo |
| Escolher automaticamente “a versão mais recente” em item ambíguo | É exatamente o que o contrato proíbe (“não se adivinha a mais recente”) — pinar a versão errada corrompe o custo histórico do orçamento |
| Relaxar a imutabilidade da versão ativa | É o mecanismo que protege orçamentos já emitidos; está correto e coberto por teste |
| Corrigir a ficha 489 por SQL | A ficha é dado de negócio; a correção deve passar pelo fluxo auditado (§4.6), inclusive para deixar rastro de autoria |

---

## §8 — Validação e contenção

### §8.1 — O que foi executado

| # | Comando | Natureza | Resultado |
| --- | --- | --- | --- |
| V-1 | `codegraph_explore` (serviço / readiness / versão) | leitura | índice sem aviso de desatualização; **123** chamadores mapeados |
| V-2 | `SELECT … technical_sheets … LEFT JOIN technical_sheet_versions` | leitura | inventário de fichas × versões |
| V-3 | `SELECT … WHERE v.status='active'` | leitura | versões ativas por item |
| V-4 | `SELECT … FROM quote_item_configurations …` | leitura | 14 configurações, todas nos itens 3 e 5 |
| V-5 | `SELECT COUNT(*) FROM technical_sheet_stages WHERE technical_sheet_version_id=525` | leitura | 0 |
| V-6 | `tinker --execute` → `ReadinessService::evaluate(525, 511)` | leitura | `ready=false`, `["version.no_stages"]` |
| V-7 | `tinker --execute` → `ItemConfigurationOptionsService::items(2)` | leitura | 4 itens, sem o 511 |
| V-8 | `grep`/`wc` em contrato, código e CSS | leitura | contagens citadas em §2 e §5 |

### §8.2 — Contenção

| Controle | Situação |
| --- | --- |
| Arquivos de produto alterados | **Nenhum** — `backend/` e `frontend/` com **92** entradas no `git status`, todas herdadas; nenhuma tocada nesta rodada |
| Migrations / seeders / dependências | **Nenhuma** criação ou alteração |
| Escrita no banco | **Nenhuma** — só `SELECT` e métodos de leitura |
| Suíte de testes | **Não executada** (limitação L-1); nenhuma mudança de código a regredir |
| Build / `tsc` | **Não executados** (nada de frontend alterado) |
| Commit / push / deploy | **Nenhum** |
| Único artefato criado | `docs/reports/GRAF-FT-REV-01-A.md` (este documento) |
| `git status --porcelain` ao final | **348** entradas (347 herdadas + este relatório) |

---

## §9 — Pendências desta revisão

| ID | Pendência | Bloqueia | Responsável sugerido |
| --- | --- | --- | --- |
| **FT-REV-01-A-P01** | Aprovar a errata `04.B0` R1 (P1: D-01, D-02, D-03, D-04, D-05, D-06, D-08) | Aceite formal da ficha | Contrato + Gerente |
| **FT-REV-01-A-P02** | Decidir a regra de unicidade de versão ativa **por item** (R-01) | B2/B3 comerciais | Gerente (produto) |
| **FT-REV-01-A-P03** | Definir o sinal ao operador para item sem versão ativa e o destino de ficha vazia (R-02/R-03) | Operação comercial | Gerente + UX |
| **FT-REV-01-A-P04** | Rastreabilidade nominal completa dos **38** critérios de aceite do `04.B0` §7 (aqui: amostra CA-16/CA-26/CA-31) | Homologação formal | QA |
| **FT-REV-01-A-P05** | Decidir o padrão de abas (`cpanel-tab` inexistente) — D-07 | Novas telas internas | UI-Kit |
| **FT-REV-01-A-P06** | Medir o custo de leitura da listagem com `per_page=100` (R-07) | Escala comercial | Backend |
| **FT-REV-01-A-P07** | Completar a ficha 489 e ativar a versão 525 (§4.6) — **ação operacional**, fora desta revisão | Item #511 | Operação |
| **FT-REV-01-A-P08** | Separar o commit desta revisão das 347 entradas herdadas no working tree | Histórico do repositório | Engenharia |

---

## §10 — Veredito

| Dimensão | Veredito |
| --- | --- |
| **Conformidade estrutural** (modelo, ciclo de vida, imutabilidade, auditoria) | **CONFORME** |
| **Conformidade de aptidão** (15 códigos) | **CONFORME** no conjunto; **DIVERGENTE** na semântica de `stage.setup_cost_missing` (D-02) |
| **Conformidade HTTP** | **CONFORME**, com aditivo não documentado em `/options` (D-08) |
| **Conformidade de UX** | **PARCIAL** — 4 divergências de listagem/detalhe (D-03…D-06) e 1 de governança (D-07), todas já aprovadas em fases de UX posteriores ao contrato |
| **Bloqueio do item #511** | **DIAGNOSTICADO e NÃO É DEFEITO** — `version.no_stages` na única versão (525, rascunho) da ficha 489; desbloqueio operacional em §4.6 |
| **Riscos para o Comercial** | **2 altos** (R-01 unicidade por item; R-02 item invisível sem explicação), **2 médios** (R-03, R-04), **3 baixos** |
| **Prontidão para o aceite da ficha** | **BLOQUEADA pela errata P1** — o contrato em vigor contradiz o modelo de custo de preparação implementado e homologado |
| **Prontidão para as telas comerciais** | **BLOQUEADA pelas decisões P2/P3** |

### §10.1 — STOP

> **STOP declarado para revisão de engenharia e de contrato.**
>
> 1. Não implementar nada de P1–P5 sem decisão explícita do Gerente.
> 2. A errata `04.B0` R1 é **pré-requisito** de qualquer aceite da ficha e de qualquer fase comercial que dependa da definição de “custo de preparação”.
> 3. O caso #511 **não** deve receber correção de código; a ação é operacional (§4.6).
> 4. R-04 (perda de roteiro em `PUT` sem `stages`) deve ser tratada **antes** de qualquer escrita de ficha por agente (B7).
> 5. Nenhum commit, push ou deploy foi feito por esta revisão.

### §10.2 — Condições para liberar o STOP

| # | Condição |
| --- | --- |
| C-1 | Errata `04.B0` R1 aprovada e publicada (P1) |
| C-2 | Decisão registrada sobre unicidade de versão ativa por item (P2) |
| C-3 | Decisão registrada sobre o sinal de item sem versão ativa e o destino de ficha vazia (P3) |
| C-4 | Ficha 489 desbloqueada operacionalmente (§4.6) ou explicitamente descartada por decisão |

---

## Anexo A — Consultas e leituras executadas (reprodução)

```bash
# 1) inventário ficha x versões
docker exec gpros_grafica_dev_mysql sh -lc 'mysql -ugpros_grafica_dev -p"$MYSQL_PASSWORD" gpros_grafica_dev -t -e "SELECT ts.catalog_item_id, ts.id, ts.last_version_number, COUNT(v.id) AS versoes, SUM(v.status=\"active\") AS ativas, SUM(v.status=\"draft\") AS rascunhos FROM technical_sheets ts LEFT JOIN technical_sheet_versions v ON v.technical_sheet_id=ts.id WHERE ts.company_id=2 GROUP BY ts.catalog_item_id, ts.id, ts.last_version_number;"'

# 2) versões ativas por item
docker exec gpros_grafica_dev_mysql sh -lc 'mysql -ugpros_grafica_dev -p"$MYSQL_PASSWORD" gpros_grafica_dev -t -e "SELECT ts.catalog_item_id, ts.id, ts.name, v.id, v.version, v.status, (SELECT COUNT(*) FROM technical_sheet_stages s WHERE s.technical_sheet_version_id=v.id) AS etapas FROM technical_sheets ts JOIN technical_sheet_versions v ON v.technical_sheet_id=ts.id WHERE ts.company_id=2 AND v.status=\"active\";"'

# 3) configurações comerciais por item e situação da versão pinada
docker exec gpros_grafica_dev_mysql sh -lc 'mysql -ugpros_grafica_dev -p"$MYSQL_PASSWORD" gpros_grafica_dev -t -e "SELECT c.catalog_item_id, c.status, v.status AS pinned, COUNT(*) FROM quote_item_configurations c LEFT JOIN technical_sheet_versions v ON v.id=c.technical_sheet_version_id GROUP BY c.catalog_item_id, c.status, v.status;"'

# 4) aptidão real da versão 525 (tinker, leitura)
docker exec gpros_grafica_dev_backend sh -lc 'cd /var/www/html && php artisan tinker --execute="<payload abaixo>"'
#   payload: app(TechnicalSheetReadinessService::class)->evaluate(TechnicalSheetVersion::find(525), CatalogItem::find(511))
#   → ready = false, blockers = ["version.no_stages"]

# 5) conteúdo efetivo de /options (tinker, leitura)
docker exec gpros_grafica_dev_backend sh -lc 'cd /var/www/html && php artisan tinker --execute="<payload abaixo>"'
#   payload: app(ItemConfigurationOptionsService::class)->items(2)
#   → 4 itens (6, 3, 5, 4); o item 511 ausente

# 6) conferências de contrato e de UI-Kit
grep -n 'DA-06' docs/reports/GRAF-BASE-04B0-contrato-tecnico.md
grep -c 'setup_cost_mode\|R13' docs/reports/GRAF-BASE-04B0-contrato-tecnico.md                       # → 0
grep -rn 'cpanel-tab' frontend                                                                        # → 0
grep -c 'cpanel' frontend/styles/ui-kit.css                                                           # → 0
grep -c 'this->blocker(' backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php   # → 15
wc -l backend/app/Modules/TechnicalSheets/Routes/api.php                                              # → 81
wc -l backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php                          # → 1948
```

## Anexo B — Contrato, código e telas efetivamente lidos

**Contrato e documentação:** `docs/reports/GRAF-BASE-04A-definicao-funcional.md`; `docs/reports/GRAF-BASE-04B0-contrato-tecnico.md`.

**Backend:** `Modules/TechnicalSheets/Models/TechnicalSheet.php`, `Models/TechnicalSheetVersion.php`, `Services/TechnicalSheetService.php`, `Services/TechnicalSheetReadinessService.php`, `Services/TechnicalSheetCostService.php`, `Presenters/TechnicalSheetPresenter.php`, `Presenters/TechnicalSheetVersionPresenter.php`, `Requests/StoreTechnicalSheetRequest.php`, `Requests/TechnicalSheetIndexRequest.php`, `Routes/api.php`; `Modules/Commercial/Services/ItemConfigurationOptionsService.php`, `Modules/Commercial/Services/ItemConfigurationService.php`, `Modules/Commercial/Models/CatalogItem.php`.

**Frontend:** `app/(main)/fichas-tecnicas/page.tsx`, `app/(main)/fichas-tecnicas/nova/page.tsx`, `app/(main)/fichas-tecnicas/[id]/page.tsx`, `app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx`, `app/(main)/fichas-tecnicas/TechnicalSheetBlockerList.tsx`, `app/(main)/fichas-tecnicas/TechnicalSheetCostPanel.tsx`, `app/(main)/fichas-tecnicas/TechnicalSheetStageCard.tsx`, `app/(main)/fichas-tecnicas/technicalSheetBlockerTargets.ts`, `lib/itemConfiguration.ts`, `services/technicalSheetService.ts`, `styles/ui-kit.css`.

**Ferramentas (uso obrigatório do CodeGraph):** `codegraph_explore` foi consultado **antes** da leitura manual, sobre `TechnicalSheetService`, `TechnicalSheetReadinessService` e `TechnicalSheetVersion`; o índice retornou **sem aviso de desatualização** (nenhum `codegraph sync` foi necessário). As ferramentas convencionais — MySQL CLI (read-only), `php artisan tinker` (leitura), `grep`/`wc` — foram usadas apenas para complementar lacunas pontuais.

---

**Fim do relatório `GRAF-FT-REV-01-A`.**
