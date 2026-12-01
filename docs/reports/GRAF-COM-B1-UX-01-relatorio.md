# GRAF-COM-B1-UX-01 — CONFIGURAÇÃO COMERCIAL CONTEXTUAL (PROPOSTA UX)

**Produto:** GPROS Gráfica / Agiliza · **Módulo:** Comercial (B1) · **Destinatário:** Agente UX/UI
**Natureza:** **definição funcional e UX** — nenhuma linha de código de produto, nenhuma rota, nenhuma migration, nenhum contrato alterado
**Data:** 9 de novembro de 2026

## 0. Controle

| Campo | Valor |
| --- | --- |
| Documento | `docs/reports/GRAF-COM-B1-UX-01-relatorio.md` |
| Entrada | SPEC GRAF-COM-B1-UX-01 · `GRAF-COM-B1-ARQ-02` **R4** · código real do Comercial (L2) e do frontend |
| **Não executado** | Nenhum build, suíte, migration, seed, commit, push ou deploy; nenhum arquivo de `frontend/` ou `backend/` tocado |
| Estado | **PROPOSTA ENTREGUE — AGUARDANDO ENGENHARIA E GERENTE.** Duas decisões abertas (`D-UX-01`, `D-UX-02`) condicionam a implementação (§9) |

### 0.1 Descoberta de código (CodeGraph) e artefatos consultados

Conforme `AGENTS.md`, a descoberta começou pelo índice: `codegraph_explore` com **(1)** `ItemConfigurationService / ItemConfigurationController / ItemConfigurationIndexRequest`, **(2)** `ItemConfigurationOptionsService / QuoteItemConfigurationPresenter / CatalogItem`, **(3)** `TechnicalSheetCostPanel / PermissionMatrixEditor`. Completada por leitura direta de rotas, requests, presenter, códigos de erro e das telas `catalogo`, `catalogo/[id]`, `meu-trabalho`, `fichas-tecnicas/[id]`, `Sidebar`, `Tabs`, `DataGrid`, `SearchableSelect`, `EmbeddedFormModal` e `catalogService`.

**Artefatos pedidos na §3 da SPEC e indisponíveis (registrado, não presumido):** `GRAF-UX-01`, `GRAF-UX-02` e o **Relatório FE-01** não existem no repositório (busca por nome em `docs/` e no workspace: 0 ocorrências; `grep -ri 'FE-01' docs/`: 0). Em substituição, e sempre citando o que foi medido, usei a arquitetura UX **vigente no código** (`Sidebar` retrátil, área central orientada a processos, `/meu-trabalho`, `Tabs`, `DataGrid`, seções do Catálogo) e `GRAF-COM-01-B-ARQUITETURA.md` **R1** como fonte das decisões de autonomia e precificação. **Se os três documentos existirem fora do repositório, esta proposta deve ser reconferida contra eles antes da implementação.**

### 0.2 Fatos apurados (base de toda a proposta)

| # | Fato | Evidência |
| --- | --- | --- |
| F1 | **O backend da configuração já existe e está roteado**: `GET /permissions`, `GET /options`, `GET /`, `POST /`, `GET /{id}`, `PUT /{id}` em `/api/v1/commercial/configurations`, sob a permissão `commercial.configurations` (`view`/`create`/`update`) | `backend/app/Modules/Commercial/Routes/api.php:113-136` |
| F2 | **Não há `DELETE` nem transição de estado por HTTP** — o serviço tem `archive`, mas o próprio arquivo de rotas declara que "a rota de transição não é desta fase" | `Routes/api.php:110-112`; `ItemConfigurationService.php:24-25,51-52` |
| F3 | `GET /options` devolve **apenas itens ativos com ficha técnica de versão ativa**, com atributos/opções, `active_versions_count` e `technical_sheet` **nulo quando há 2+ versões ativas** (a ambiguidade não é resolvida pelo servidor) | `ItemConfigurationOptionsService.php:43-66`; `QuoteItemConfigurationPresenter.php:106-135` |
| F4 | `POST` **pina a versão ativa no servidor** (`technical_sheet_version_id` nunca vem do cliente); `status` nasce `draft`; `linked_to_quote_item = false` | `ItemConfigurationService.php:32-37,145-156` |
| F5 | `PUT` é **substituição integral** de `choices` quando o campo é enviado; recusa fora de `draft` (422) e configuração ligada a orçamento (409 `configuration.locked`) | `ItemConfigurationService.php:229-277` |
| F6 | O envelope de erro é o do Laravel **mais** `code` aditivo — `{ message, code, errors.<campo> }`, com **16** constantes `configuration.*` no catálogo | `ItemConfigurationException.php:78-86`; `ItemCostCodes.php:37-142` |
| F7 | **Não existe endpoint de custo/preço para configuração** (§5.4 é F5); as `cost_rules` não têm escritor (F4) | `ItemConfigurationService.php:44-52`; `AGENTS.md` (F3-P03/F3-P04) |
| F8 | Os escopos `commercial.configurations` e `commercial.cost_rules` foram provisionados com **`route = NULL`** justamente para **não** publicar item de menu | `AGENTS.md`, 4-nov-2026 (F3 M-A/M-B) |
| F9 | **Nenhum arquivo do frontend** referencia `commercial/configurations`, `configuracoes-comerciais` ou `itemConfiguration` (0 ocorrências) — a tela não existe | `grep` em `frontend/`, excluindo `.next` |
| F10 | `GET /permissions` exige `module.permission:commercial.configurations,`**`view`** — um perfil com apenas `create` não consegue nem ler as habilidades | `Routes/api.php:117-118` |
| F11 | Não existe tela, rota ou endpoint de **orçamento** no produto (B2 não iniciado) | `grep` por `/api/v1/quote*` em `Routes/api.php`: 0; nenhuma página de orçamento em `frontend/app` |

## 1. Fluxo de navegação contextual

O desenho respeita as cinco decisões obrigatórias: **sem item de menu**, **sem aba administrativa no Catálogo**, **interface contextual ao processo**, **reaproveitamento dos padrões existentes** e **preservação do centro orientado a processos**. A configuração é sempre **alcançada a partir do sujeito** (o item que será orçado) e nunca "visitada" como área própria.

**Fluxo-alvo (destino, depende de B2):**

```
Orçamento (B2) → Item do orçamento → ação "Configurar"
   → POST /commercial/configurations (nasce draft, versão pinada no servidor)
   → workspace /configuracoes-comerciais/{id}?from=orcamento
   → [Salvar rascunho] → volta ao item do orçamento com configuration_id
```

**Fluxo-ponte (única âncora contextual existente hoje):**

```
Catálogo → linha do item (ação contextual) ou página do item (botão secundário)
   → /configuracoes-comerciais/nova?item={id}
   → confirma item + versão pinada · informa medidas e características · Salva rascunho
   → /configuracoes-comerciais/{id}  (retomada por deep link, sem menu)
   → "Voltar" → /catalogo (ou /catalogo/{id})
```

Regras do fluxo:

1. **Nenhum item de menu** e **nenhuma entrada em "Meu Trabalho → Acessos rápidos"**: os escopos não têm `route` (F8), logo o `getUserMenu` não os publica; a rota `/configuracoes-comerciais/**` **não** entra em `CONTEXTUAL_ORIGIN_TARGETS` (`frontend/lib/contextualNavigation.ts:25-33`).
2. **Nenhuma aba nova no Catálogo**: o Catálogo já tem `Tabs` de seções (Itens/Categorias — `catalogo/page.tsx:381-390`); a configuração entra como **ação de linha** (`IconActionButton`, já usado em `catalogo/page.tsx:308-328`) e como **botão secundário** no cabeçalho do item — nunca como seção.
3. **A tela não é embutida no Catálogo**: a ação **navega** para o workspace, cujo cabeçalho e trilha identificam o processo comercial ("Comercial / Catálogo / {item} / Configuração"), não o cadastro.
4. **Retomada sempre primeiro**: ao abrir `nova?item=`, a tela consulta `GET /commercial/configurations?catalog_item_id={id}&status=draft`; havendo rascunho, oferece **"Continuar rascunho"** antes de deixar criar outro (§3).
5. **Nada de orçamento aqui**: o workspace não escolhe cliente, quantidade de venda, preço, desconto nem condição — isso é B2 (F7/F11).

> **`D-UX-01` (decisão necessária):** o item 2 acima é a leitura de "não será criada uma aba administrativa no Catálogo" que esta proposta adota — **ação contextual que navega**, sem aba, sem lista, sem contadores e sem área de administração dentro do Catálogo. Se o Gerente entender que **qualquer** ponto de entrada no Catálogo está excluído, o fluxo-ponte cai e a primeira entrega passa a depender de B2 (§9).

## 2. Wireframe funcional

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ Comercial / Catálogo / Cartão de visita 9x5 / Configuração          [Rascunho]        │ ← trilha + PageHeader
│ Configurar item para orçamento                        [Voltar]  [Salvar rascunho]     │
├───────────────────────────────────────────────────────┬──────────────────────────────┤
│ ITEM E FICHA TÉCNICA (somente leitura)                 │ RESUMO                        │
│ Código CV-009 · Cartão de visita 9x5 · Milheiro        │ Item: CV-009                  │
│ Ficha: FT-014 · v3 (ativa) · lote base 1.000 un        │ Ficha: FT-014 · v3            │
│ Versão fixada ao criar a configuração — não muda aqui  │ Características: 3 de 5       │
├───────────────────────────────────────────────────────┤ Medidas: 0,09 × 0,05 m        │
│ MEDIDAS DA PEÇA (opcional)                             │ Área: 0,0045 m²               │
│ Largura (m) [ 0,09       ]  Altura (m) [ 0,05        ] │ Estado: Rascunho              │
│ Dica: até 4 casas decimais (ex.: 0.0900). Vírgula ok.  ├──────────────────────────────┤
│ Área calculada: 0,0045 m² (derivada, não é preço)      │ AINDA NÃO DISPONÍVEL AQUI    │
├───────────────────────────────────────────────────────┤ Custo, preço, desconto e      │
│ CARACTERÍSTICAS DO ITEM           3 de 5 preenchidas   │ quantidade de venda pertencem │
│                                                        │ ao orçamento (B2). Este       │
│ Cor do papel *            [ Selecione...        ▾ ]    │ rascunho guarda apenas o que  │
│   ⚠ Escolha obrigatória não informada: Cor do papel    │ será orçado.                  │
│ Acabamento *              [ Selecione...        ▾ ]    │                              │
│ Gramatura                 [ 300                ]       │                              │
│ Corte especial            [x] Sim                      │                              │
│ Observação da peça        [                     ]      │                              │
│                                                        │                              │
│ ⚠ 1 pendência impede salvar            [ Ver campo ]   │                              │
└───────────────────────────────────────────────────────┴──────────────────────────────┘

Estados de bloco (mesma moldura, conteúdo trocado):
• Item ambíguo   → cartão 1 vira aviso "Este item tem 2 fichas com versão ativa.
                   Ajuste as fichas antes de configurar." [Abrir fichas técnicas]; salvar desabilitado
• Somente leitura → todos os campos desabilitados, rodapé só com [Voltar] + faixa explicativa
• Carregando     → PageSkeleton na área inteira; Loading inline nos cards
• Erro fatal     → painel único com ErrorState + [Tentar novamente] (entrada preservada)
• Retomada       → bloco "Rascunhos deste item" (DataGrid: data · versão · medidas · Continuar)
```

**Hierarquia e densidade:** duas colunas (principal ≈ 62%, lateral ≈ 38%) dentro da área central de processo; em `< 1024 px` a lateral desce para **depois** do formulário (nunca acima: o resumo não pode empurrar os campos); rodapé de ações **sticky**, alcançável por teclado. Nenhum CSS estrutural novo — `form-card`, `form-card-header/body`, `form-grid`, `form-group`, `form-label`, `form-hint`, `alert alert-*`, `btn btn-primary/secondary`, `table-card`, todos já usados em `fichas-tecnicas/[id]` e `catalogo`.

## 3. Estados da interface

| Estado | Gatilho | Comportamento |
| --- | --- | --- |
| **Vazio — sem item** | abrir `/nova` sem `?item=` válido | `EmptyState`: "Nenhum item selecionado" + "Abra a configuração a partir de um item do catálogo." + CTA **Ir para o Catálogo**. Nunca um seletor de item nesta tela — viraria área administrativa |
| **Vazio — item não configurável** | `?item=` ausente de `/options` (sem ficha ativa ou item inativo) | `EmptyState` com o motivo e dois CTAs (**Abrir ficha técnica** · **Voltar ao item**), explicando que a versão ativa é pré-requisito (`configuration.item_without_active_version`) |
| **Seleção/retomada** | `nova?item=` com rascunhos existentes | bloco "Rascunhos deste item" em `DataGrid` (data · versão · medidas · **Continuar**) + botão secundário **Criar novo rascunho**; sem rascunho, o bloco não aparece |
| **Carregando** | `GET /options` e/ou `GET /{id}` | `PageSkeleton` na primeira carga (padrão de `app/(main)/loading.tsx`); em recarga, esqueleto só nos cards |
| **Edição** | formulário alterado | **Salvar rascunho** habilitado + indicador "alterações não salvas"; sair com alterações abre `AlertDialog` "Descartar alterações?" — *aqui descartar é sair da tela, não apagar o rascunho* |
| **Salvando** | `POST`/`PUT` em voo | botões desabilitados, `aria-busy`, duplo clique impossível, `Esc` não fecha |
| **Sucesso** | 201/200 | `alert alert-success` inline ("Rascunho salvo.") + foco no cabeçalho (`tabIndex={-1}`); ao voltar, confirmação por `flashMessage` (padrão GRAF-ESTAB-01) |
| **Erro de validação** | 422 com `errors.<campo>` | erro **ancorado no campo** (`aria-invalid`, `aria-describedby`), resumo no topo com contagem e âncoras, foco no primeiro inválido. Mapa: `required_choice_missing`/`choice_type_mismatch` → campo do atributo; `choice_foreign_option`/`choice_foreign_attribute` → campo do atributo (com o valor atual preservado); `measure_missing` → largura/altura (hoje não emitido — F7 — mas o mapa nasce completo); `item_without_active_version`/`item_multiple_active_versions` → bloco do cartão 1, **não** campo |
| **Bloqueado por orçamento** | 409 `configuration.locked` | tela passa a **somente leitura** com faixa "Esta configuração já é usada por um orçamento e não pode ser alterada." Sem CTA de salvar |
| **Fora de rascunho** | 422 ao tentar `PUT` em configuração não-`draft` | faixa de aviso + recarregar o estado real do servidor; a tela nunca "corrige" o `status` por conta própria |
| **Não encontrado** | 404 `configuration.not_found` | página de estado "Configuração não encontrada" + **Voltar** (configuração de outra empresa é indistinguível — §8.6 do ARQ-02) |
| **Sem permissão** | 403 do middleware ou `/permissions` com `view = false` | entrada oculta na origem; acesso direto mostra "Acesso não liberado" (`EmptyState` no padrão de `meu-trabalho`) |
| **Falha de rede/500** | exceção | `alert alert-danger` + **Tentar novamente** preservando o que foi digitado; nenhum campo é limpo |

**Decisão explícita de linguagem:** não existe botão "Concluir", "Enviar para orçamento" ou "Calcular". Não há rota `draft → ready` (F2) nem cálculo de custo (F7); a única escrita oferecida chama-se **Salvar rascunho**.

## 4. Permissões (visualização, criação e edição)

| Habilidades (`GET /permissions`) | Efeito na interface |
| --- | --- |
| `view = false` | ação "Configurar" **não** é renderizada na origem; acesso direto → estado "Acesso não liberado" |
| `view = true`, `create = false`, `update = false` | workspace abre em **somente leitura**; nenhuma escrita é oferecida |
| `create = true` | permite `/nova?item=` e o `POST`; se `update = false`, a tela vira somente leitura **imediatamente após** o primeiro salvamento, com faixa explicativa |
| `update = true` | permite `PUT` em rascunho; o servidor ainda pode recusar (409/422) e a tela apenas reflete a resposta |

Duas consequências registradas **sem alterar contrato**: **(a)** `GET /permissions` exige `view` (F10), então um perfil com apenas `create` recebe 403 nessa chamada — a UI trata 403 nesse endpoint como "sem acesso" e **não** inventa habilidades; **(b)** autorização nunca é inferida localmente: a tela esconde o que não pode ser feito, mas quem decide é o middleware `module.permission` (§5.2 do ARQ-02).

## 5. Reaproveitamento da arquitetura de componentes existente

| Necessidade | Componente/padrão já existente | Reuso |
| --- | --- | --- |
| Cabeçalho, trilha e origem contextual | `components/layout/PageHeader.tsx`, `components/layout/ContextualBreadcrumbBar.tsx`, padrão `?from=` de `lib/contextualNavigation.ts` | direto, sem alterar `CONTEXTUAL_ORIGIN_TARGETS` |
| Navegação interna | `components/ui/Tabs.tsx` (usado em `fichas-tecnicas/[id]` e `catalogo`) | **não usado**: o workspace é tarefa única; se um dia virar seções, usa `Tabs` |
| Lista de rascunhos do item | `DataGrid` + `IconActionButton` | obrigatório (padrão de grid do produto) |
| Ação na linha do item do catálogo | `IconActionButton` em `DataGridColumn.render` (`catalogo/page.tsx:308-328`) | direto |
| Escolha de opção de atributo | `SearchableSelect` (com `group`/`description`) | direto |
| Estados de página | `components/feedback/EmptyState.tsx`, `ErrorState.tsx`, `Loading.tsx`; `components/ui/PageSkeleton.tsx` | direto |
| Diálogos | `components/ui/AlertDialog.tsx` (saída com alterações), `components/ui/EmbeddedFormModal.tsx` (hospedagem no B2) | direto |
| Feedback | `alert alert-success/danger` inline + `lib/flashMessage.ts` | direto |
| Formulário | classes `form-card`, `form-grid`, `form-group`, `form-label`, `form-hint`; `Button` | direto |
| Contrato HTTP | novo `frontend/services/itemConfigurationService.ts` espelhando `catalogService.ts` (`permissions`, `options`, `list`, `get`, `create`, `update` + tipos) | novo, no padrão |
| Âncoras de erro | novo `itemConfigurationTargets.ts` em `frontend/app/(main)/configuracoes-comerciais/`, espelhando `fichas-tecnicas/technicalSheetBlockerTargets.ts` | novo, no padrão |

**Observação de documentação (não é código):** `AGENTS.md` chama o padrão de abas internas de `cpanel-tabs`/`cpanel-tab` em `ui-kit.css`; **essas classes não existem no repositório** (0 ocorrências em `frontend/`). O padrão real é `components/ui/Tabs.tsx` + `Tabs.module.css`. Além disso, `components/ui/StandardPage.module.css` existe **sem** o `.tsx` correspondente (órfão) — não importar `StandardPage`. Registrado como **UX-01-P05**; qualquer implementação deve usar `Tabs`.

## 6. Incorporação no orçamento (B2) sem duplicação

Um único artefato de tela, dois hospedeiros:

```
ItemConfigurationWorkspace   (novo, components/commercial/item-configuration/)
  props: mode 'create'|'edit' · itemId? · configurationId? · embedded? · onSaved?(cfg) · onCancel()
  ├─ ItemConfigurationForm      (campos; sem fetch próprio)
  ├─ useItemConfigurationDraft  (carrega /options e /{id}, normaliza, monta payload)
  └─ ItemConfigurationSummary   (lateral; recebe dados por props)
```

- **Fase 1 (ponte):** `/configuracoes-comerciais/nova` e `/configuracoes-comerciais/[id]` **montam o mesmo componente**, sem lógica própria.
- **B2:** o painel do item do orçamento monta o **mesmo componente** com `embedded` (dentro de `EmbeddedFormModal`) e usa `onSaved(configuration)` para gravar o `configuration_id` no item — o vínculo (`linked_to_quote_item = true`) é do B2, não desta tela.
- **Nunca duplicado:** campos, máscaras, validação de apresentação, mapa de erros, resumo e serviço HTTP. **Muda por hospedeiro:** trilha, rodapé de ações e destino do "Voltar".
- O estado **somente leitura por `locked`** já é exigido pela §3; quando o B2 vincular a configuração, o componente passa a renderizar somente leitura sem condicional nova.

## 7. Dependências reais para a implementação

| # | Dependência | Situação | Efeito na entrega |
| --- | --- | --- | --- |
| D1 | Endpoints L2 (`permissions`, `options`, `index`, `show`, `store`, `update`) | **pronta** (F1) | permite entregar o frontend **sem backend novo** |
| D2 | Escopo `commercial.configurations` concedido ao perfil | provisionado em `migrations-core` (F8); concessão via Perfis | sem concessão a tela corretamente não aparece |
| D3 | Ponto de entrada no processo comercial (B2) | **inexistente** (F11) | o fluxo-alvo depende de B2; a ponte (§1) é o substituto |
| D4 | Descarte de rascunho | **inexistente**: `archive` sem rota (F2) | rascunhos da ponte ficam **órfãos** até o B2 vinculá-los; não se oferece "descartar" |
| D5 | Custo/preço da configuração | **inexistente** (§5.4 = F5; regras = F4) | a tela **não** exibe valores; o resumo diz onde eles aparecem |
| D6 | Item com ficha ativa e não ambígua | pré-requisito de `/options` (F3) | item sem versão ativa não entra; item com 2+ versões ativas entra **bloqueado** |
| D7 | `/permissions` exige `view` | quirk de contrato (F10) | perfil `create`-only não descobre habilidades; 403 = sem acesso |
| D8 | Runner de teste de frontend | inexistente nas entregas anteriores | aceite por `tsc --noEmit`, `next build` e roteiro CDP, como em GRAF-UX-03 |

## 8. Critérios de aceite da primeira entrega de frontend

1. **Menu intacto** — nenhuma entrada nova no `Sidebar` e nenhuma em "Acessos rápidos"; `commercial.configurations` continua com `route = NULL` e `/configuracoes-comerciais` **não** é adicionado a `CONTEXTUAL_ORIGIN_TARGETS`.
2. **Catálogo sem aba nova** — as seções continuam Itens/Categorias; a configuração aparece **somente** como ação contextual (linha e/ou botão do item).
3. **Criação real** — partindo de um item com **uma** versão ativa, informar medidas e características, salvar e reabrir o rascunho por `GET /{id}`, com a **mesma** versão pinada exibida antes e depois.
4. **Servidor manda** — o payload **nunca** envia `company_id`, `status`, `technical_sheet_version_id` ou `linked_to_quote_item`; a versão exibida é a devolvida pela API.
5. **Substituição integral** — salvar envia o conjunto **completo** de `choices`; nenhuma escolha é removida em silêncio por campo não tocado (F5).
6. **Medidas opcionais e exatas** — aceita vírgula na digitação, envia decimal canônico, nunca arredonda nem trunca; a área é derivada e rotulada como "não é preço".
7. **Erros ancorados** — `item_not_found`, `item_without_active_version`, `item_multiple_active_versions`, `required_choice_missing`, `choice_type_mismatch`, `choice_foreign_option`, `choice_foreign_attribute`, mais `configuration.not_found`, `configuration.locked` e 403 produzem o estado da §3, provado por roteiro CDP com respostas injetadas, sem dado de teste.
8. **Sem promessa de preço** — nenhum rótulo, dica ou tela anuncia custo, preço, margem, desconto ou "pronto para orçar"; a única escrita é **Salvar rascunho**.
9. **Somente leitura real** — com `update = false`, todos os campos ficam desabilitados e nenhuma escrita é disparada (métodos não seguros = 0 no roteiro).
10. **Escrita contida** — fora do `POST`/`PUT` explícito do usuário, **zero** escritas, verificado por snapshot de tabelas antes/depois.
11. **Inclusivo** — `label` associado a cada campo, erros com `aria-describedby`/`aria-invalid`, foco no primeiro inválido, resumo com `role="alert"`, `Esc` fechando diálogos, foco devolvido à origem e navegação completa por teclado.
12. **Documental** — `tsc --noEmit` e `next build` verdes, relatório com evidências e **nenhuma** alteração de backend, contrato, migration ou dependência.

## 9. É possível uma primeira entrega independente de B2?

**Sim, na forma de ponte — e só nela.** Os endpoints L2 estão prontos (F1), então o workspace pode ser implementado, usado e homologado **sem backend novo**. O **fluxo-alvo contextual ao processo comercial, porém, depende de B2**: não existe orçamento no produto (F11), logo não existe hoje o sujeito natural "item do orçamento" de onde a configuração deveria partir. A ponte hospeda a tela no contexto do **item**, e isso traz duas consequências que precisam de aval:

- **Rascunhos órfãos:** sem rota de descarte (D4) e sem orçamento que os vincule, todo rascunho criado fica sem dono. Mitigação de UX (§1.4 e §3): retomada sempre oferecida antes de criar outro; nenhuma tela de "listar todos os rascunhos" (seria área administrativa).
- **Hospedeiro temporário:** quando B2 chegar, a ação no Catálogo deve **sair** (ou virar deep link interno do orçamento) e o mesmo componente passa a ser montado no painel do item.

| ID | Decisão aberta | Opções |
| --- | --- | --- |
| **D-UX-01** | A ação contextual no Catálogo viola "não criar aba administrativa no Catálogo"? | **(a)** não — ação que navega, sem aba/lista/contadores (recomendado; viabiliza a ponte); **(b)** sim — então nenhuma entrega de frontend antes de B2 |
| **D-UX-02** | Rascunho sem orçamento e sem descarte é aceitável por tempo limitado? | **(a)** sim, com rótulo "rascunho não vinculado" e retomada obrigatória; **(b)** não — exigiria rota de `archive`, o que altera backend e sai desta SPEC |

**Recomendação: D-UX-01(a) + D-UX-02(a)**, com as duas condições registradas no corpo da entrega. Se qualquer uma for negativa, a primeira entrega passa a ser **B2-dependente**.

**STOP.** Nenhum arquivo de `frontend/` ou `backend/` foi criado, alterado ou removido; nenhuma rota, migration, contrato ou dependência foi tocada; nenhum build, suíte, seed, commit, push ou deploy foi executado.

### 9.1 Pendências

| ID | Pendência |
| --- | --- |
| UX-01-P01 | `GRAF-UX-01`, `GRAF-UX-02` e **Relatório FE-01** ausentes do repositório (§0.1) — reconferir esta proposta contra eles |
| UX-01-P02 | `D-UX-01` e `D-UX-02` (§9) — dependem de aval da Engenharia e do Gerente |
| UX-01-P03 | Sem rota de descarte (`archive` sem HTTP, F2) — decisão de backend, fora desta SPEC |
| UX-01-P04 | `GET /permissions` exige `view` (F10): perfil `create`-only não descobre habilidades |
| UX-01-P05 | `AGENTS.md` cita `cpanel-tabs`/`cpanel-tab`, inexistentes; o padrão real é `components/ui/Tabs.tsx` |
| UX-01-P06 | Sem runner de teste de frontend (D8): aceite por `tsc --noEmit`, `next build` e roteiro CDP |

