# GRAF-COM-B1-FIX-01 — diagnóstico do bloqueio de configuração do item `#511` + SPEC de correção proposta

**Veredito:** **CONCLUÍDO (diagnóstico read-only) · IMPLEMENTAÇÃO NÃO INICIADA (STOP)**
**Data:** 23 de novembro de 2026 · **Natureza:** diagnóstico + SPEC proposta (nenhum arquivo de produto alterado)
**Escopo medido:** `backend/`, `frontend/`, banco `dev` (somente `SELECT`) e contrato `GRAF-COM-B1-ARQ-02`
**Ferramentas de descoberta:** `codegraph_explore` (primeira ação, conforme `AGENTS.md`) + leitura direta e `grep` para complementar — ver §13.

---

## 0. Controle

| Item | Conteúdo |
| --- | --- |
| Fase | `GRAF-COM-B1-FIX-01` |
| Pergunta de engenharia | Por que o item `#511` **não pode ser configurado**, apesar de estar `active`, e o que precisa mudar (código × dado × contrato) para que ele seja configurável? |
| Método | CodeGraph → leitura do fluxo frontend/backend → medição no banco `dev` (somente leitura) → confronto com o contrato aprovado (`ARQ-02` R9) |
| Entregáveis desta rodada | (a) causa raiz provada; (b) classificação `P1`…`P4`; (c) SPEC de correção proposta com arquivos-alvo, critérios de aceite e esforço; (d) decisões que exigem o Gerente |
| Entregável **não** produzido | código, teste, migration, roteiro CDP, commit — **STOP contratual** (§10) |
| Veredito | Bloqueio **correto pela regra** e **opaco pela experiência**: `P1` = dado (falta ficha técnica), `P2` = defeito confirmado de orientação, `P3` = lacuna confirmada de ponte operacional, `P4` = candidatos/higiene e decisões de contrato |

---

## 1. Resposta curta

O item `#511` (`ADES-FACH-001`, `Comercial > Catálogo`, empresa `2`) **não tem ficha técnica nenhuma** — e a configuração comercial só existe para item com **exatamente uma versão ativa** de ficha técnica (`ARQ-02` §8.2 linha 2 / §11.1 linha 2433, `configuration.item_without_active_version`).

A tela de configuração, porém, **não diz isso**. Ela resolve o item pela listagem `CB1-E02` (`GET /commercial/configurations/options`), que **exclui silenciosamente** todo item sem versão ativa, e responde com uma frase genérica que enumera três condições ao mesmo tempo:

> “Este item não está disponível para configuração: ele precisa estar ativo, ter ficha técnica com uma única versão ativa e pertencer à sua empresa.”
> — `frontend/app/(main)/configuracoes-comerciais/ItemConfigurationWorkspace.tsx:270`

O usuário recebe, portanto, um **beco sem saída**: a tela não diz qual das três condições falhou, não diz que o que falta é a **ficha técnica**, não oferece caminho para criá-la e não repete a mensagem que o próprio contrato define para o caso. Os únicos botões são **“Voltar ao catálogo”** e **“Tentar novamente”** (`:583` e `:587`) — e “tentar novamente” não muda nada, porque o dado não muda.

**Conclusão:** não há defeito no motor de custo, no `ItemConfigurationService`, no `/options` nem na regra de elegibilidade. Há **defeito de orientação e de encaminhamento** no Comercial (`P2`/`P3`), e a operação de desbloqueio do item `#511` **exige construir uma ficha técnica completa e ativá-la** (`P1`), operação que hoje só é descoberta por quem já conhece o módulo Produtivo.

---

## 2. Cadeia causal (passo a passo, com âncora em código)

| # | Passo | Âncora | Efeito para o `#511` |
| --- | --- | --- | --- |
| 1 | A ação **“Configurar”** aparece em toda linha **ativa** do Catálogo quando o perfil tem `commercial.configurations.view` — **sem** verificar elegibilidade | `frontend/app/(main)/catalogo/page.tsx:338-346` | `#511` é `active` ⇒ o botão **aparece** |
| 2 | O botão navega para `/configuracoes-comerciais/nova?item=511` | `catalogo/page.tsx:342` · `configuracoes-comerciais/nova/page.tsx:19-21` | parâmetro aceito corretamente |
| 3 | O workspace carrega `GET /commercial/configurations/options` (`CB1-E02`) | `ItemConfigurationWorkspace.tsx:228` | lista de itens configuráveis |
| 4 | `/options` devolve **somente** itens `active`, da empresa, com **≥ 1 versão ativa** | `ItemConfigurationOptionsService.php:30-74` | `#511` **não está na lista** |
| 5 | O workspace faz `options.find(candidate => candidate.id === catalogItemId) ?? null` | `ItemConfigurationWorkspace.tsx:262` | `resolved === null` |
| 6 | `resolved === null` ⇒ `setLoadError` com a frase genérica e `return` (o formulário nunca é montado) | `ItemConfigurationWorkspace.tsx:266-273` | bloqueio exibido |
| 7 | Se o `POST` fosse chamado, o servidor recusaria com `422 configuration.item_without_active_version` | `ItemConfigurationService.php:544-570` · `ARQ-02:2106` | a **regra** é a mesma; só a **mensagem** seria mais precisa |

**A regra que bloqueia é a regra aprovada.** O que difere entre a tela e o servidor é apenas a **qualidade da explicação**: o servidor tem mensagem específica para o caso (`ARQ-02:2433`), a tela tem uma frase condicional que cobre quatro causas distintas.

---

## 3. Evidência de banco (banco `dev`, somente `SELECT`)

Consultas por `docker exec gpros_grafica_dev_backend php artisan tinker --execute='…'`, sem `INSERT`/`UPDATE`/`DELETE`, sem migration.

### 3.1 O item `#511` e os demais itens da empresa

| item | código | status | fichas técnicas | versões ativas | configurável? |
| --- | --- | --- | --- | --- | --- |
| `1` | `0001` | `inactive` | 0 | 0 | não (inativo) |
| `3` | `HML04B-DIG` | `active` | 1 | 1 | **sim** |
| `4` | `HML04B-ACM` | `active` | 5 | **4** | não (`item_multiple_active_versions`) |
| `5` | `HML04B-LUM` | `active` | 1 | 1 | **sim** |
| `6` | `HML04B-ADE` | `active` | 2 | **2** | não (`item_multiple_active_versions`) |
| **`511`** | **`ADES-FACH-001`** | **`active`** | **0** | **0** | **não (`item_without_active_version`)** |

### 3.2 O que o `#511` **tem** (para descartar outras causas)

| Requisito da configuração | Situação do `#511` | Fonte |
| --- | --- | --- |
| Item existe e não está excluído | `deleted_at = NULL` | `catalog_items` |
| Item `active` | `status = 'active'` | `catalog_items` |
| Item da empresa do usuário | `company_id = 2` — e a base tem **uma única** empresa (`2 · GPROS Gráfica (Teste)`) | `catalog_items`, `companies` |
| Categoria existente | `catalog_category_id = 511` → `Comunicação Visual` | `catalog_categories` |
| Características cadastradas | **2** (`Tipo de adesivo` `#301`, `Tipo de aplicação` `#302`), ambas `single_select` e `is_required = 1` | `catalog_item_attributes` |
| Opções das características | **1 opção por característica** (`#313` “Imprimax nacional”, `#314` “Fachada existente”) | `catalog_attribute_options` |
| **Ficha técnica com versão ativa** | **ausente** | `technical_sheets` / `technical_sheet_versions` |

**Portanto:** das condições exigidas, **todas** estão satisfeitas **menos** a ficha técnica com versão ativa. Não há indício de erro de cadastro, de isolamento multiempresa, de permissão ou de categoria.

### 3.3 Confirmação pela própria API de leitura

Execução direta do serviço que alimenta `CB1-E02` (somente leitura):

```php
app(ItemConfigurationOptionsService::class)->items(2)
// → ids [6, 3, 5, 4]  · qtd = 4
```

`#511` **não retorna**. Isso reproduz, fora do navegador, exatamente o `resolved === null` do passo 5 da §2.

### 3.4 Permissões medidas no `dev`

| Grupo | `commercial.catalog` | `commercial.configurations` | `productive.technical_sheets` |
| --- | --- | --- | --- |
| `Administrador` | view/create/update | view/create/update | view/create/update |

Existe **um único** grupo com concessões no `dev`. Consequência metodológica registrada em `P4.3`: não há, hoje, perfil “só Comercial” para provar o comportamento da tela quando o usuário **não** tem o escopo do Produtivo — e essa é uma restrição de projeto da correção (`RP-4`, §7.1).

---

## 4. Classificação `P1` … `P4`

Critério aplicado: `P1` = causa direta do bloqueio; `P2` = defeito confirmado de código/comportamento; `P3` = lacuna operacional confirmada (ausência de caminho); `P4` = candidato/higiene/decisão de contrato — só vira `P2`/`P3` se o Gerente decidir que deve ser corrigido nesta fase.

### P1 — causa direta do bloqueio (**dado**, não código)

| Campo | Conteúdo |
| --- | --- |
| Afirmação | O item `#511` **não possui ficha técnica**; sem ficha não existe versão ativa; sem versão ativa o item não entra em `CB1-E02` e não pode ser configurado |
| Prova | §3.1 (fichas = 0), §3.3 (`items(2)` = `[6,3,5,4]`), `ItemConfigurationOptionsService.php:43-66` (`whereIn('id', array_keys($versionsByItem))` + `status = active` + `forCompany`), `ItemConfigurationService.php:544-570` (`resolveActiveVersion` ⇒ `ITEM_WITHOUT_ACTIVE_VERSION`) |
| Natureza | **Operação/dado** — a regra é aprovada (`ARQ-02:2106`) e está correta; **não** se corrige por código |
| Encaminhamento | Construir a ficha do `#511` no módulo Produtivo e ativá-la (§6.3) — ou, se o negócio não quer ficha, mudar o contrato (§9, `D-4`) |
| Veredito | **Confirmado — não é defeito de software** |

### P2 — defeito confirmado de orientação (**código**, frontend)

| # | Defeito | Prova | Veredito |
| --- | --- | --- | --- |
| **P2.1** | A mensagem de bloqueio **colapsa quatro causas** (item inativo, item de outra empresa, item sem versão ativa, item com 2+ versões ativas) em uma frase condicional, e **não** usa a mensagem que o contrato define para o caso | `ItemConfigurationWorkspace.tsx:266-273` × `ARQ-02:2433-2434` | **confirmado** |
| **P2.2** | A ação **“Configurar”** é oferecida a **todo item ativo**, sem qualquer verificação de elegibilidade — logo o beco sem saída é **produzido pelo próprio produto**, de forma determinística, para o `#511` | `catalogo/page.tsx:338-346` | **confirmado** (e é o gatilho do relato) |
| **P2.3** | O estado de erro **não tem ação para frente**: só “Voltar ao catálogo” e “Tentar novamente”, que não altera o dado; não há como criar a ficha a partir dali | `ItemConfigurationWorkspace.tsx:582-590` | **confirmado** |
| **P2.4** | A mensagem do caso **2+ versões ativas** também é inventada na tela, em vez de reproduzir a de §11.1 | `lib/itemConfiguration.ts:903-905` × `ARQ-02:2434` | **confirmado** (menor) |

### P3 — lacuna operacional confirmada (**ausência de ponte**)

| # | Lacuna | Prova | Veredito |
| --- | --- | --- | --- |
| **P3.1** | **Zero** ligação entre Comercial (configuração/catálogo) e Fichas técnicas: nenhuma referência, nenhum link, nenhum aviso | `grep -rn 'fichas-tecnicas' 'frontend/app/(main)/configuracoes-comerciais/'` → **0** · `grep -rn 'ficha' 'frontend/app/(main)/catalogo/'` → **0** | **confirmado** |
| **P3.2** | `/fichas-tecnicas/nova` **não** aceita o item por parâmetro: o usuário precisa localizá-lo manualmente num `<select>` | `fichas-tecnicas/nova/page.tsx:20,34,90-91,302` (o `catalogItemId` só existe como estado; `searchParams` lê **apenas** `from`) | **confirmado** |
| **P3.3** | `/fichas-tecnicas` **ignora** `catalog_item_id` na URL (o filtro existe em estado, mas não é lido de `searchParams`) — logo um deep link “fichas deste item” seria inerte hoje | `fichas-tecnicas/page.tsx:87-88` (só `from`) × `:109` (estado do filtro) × `:201` (enviado à API) | **confirmado** |
| **P3.4** | O caminho de ativação exige **composição completa** da versão (etapas, operação, tempos, recurso principal, materiais), senão `R-16` bloqueia a ativação — informação que o usuário do Comercial não tem | `TechnicalSheetService.php:776-780` · `TechnicalSheetReadinessService.php:74-272` (`version.no_stages`, `stage.operation_inactive`, `stage.setup_time_missing`, `stage.run_time_missing`, `stage.primary_resource_missing`, …) | **confirmado** |

### P4 — candidatos, higiene e lacunas de contrato

| # | Achado | Situação | Encaminhamento |
| --- | --- | --- | --- |
| **P4.1** | `configurationCreationBlockReason` tem um ramo **inalcançável** (`active_versions_count === 0`), porque `/options` já exclui esse item | `lib/itemConfiguration.ts:907-909` | limpar junto da correção (sem mudança de comportamento) |
| **P4.2** | A página de **detalhe** do item (`/catalogo/{id}`) não tem ação “Configurar” nem informação de ficha técnica — só a **lista** tem a ação | `catalogo/[id]/` (grep → 0 ocorrências) | **não** corrigir agora: seria 2ª colocação da ação, sujeita a `R-1`…`R-6` (`ARQ-02:1338-1343`) |
| **P4.3** | Não existe perfil “só Comercial” no `dev` (um único grupo com concessões) ⇒ a correção precisa ser **desenhada** para não depender de escopo do Produtivo, mas a prova exigirá fixture | §3.4 | incluir no roteiro de aceite (§8) |
| **P4.4** | O contrato **não tem superfície de elegibilidade por item**: `CB1-E02` lista só os elegíveis, e o motivo individual só aparece em erro de `POST` (§11.1) | `ARQ-02` §5.2/§8.2/§11.1 | decisão `D-1` (§9) |
| **P4.5** | O contrato manda a tela **exibir** as validações do servidor sem “corrigi-las” (`D-UX-02`/`D-6`) — e hoje a tela **substitui** a mensagem do servidor por uma própria, sem nunca chamar o servidor | `ARQ-02:1351` | sustenta `P2.1`/`P2.4` como desvio de princípio, não de regra |

---

## 5. O que **não** é a causa (descartes com prova)

| Hipótese | Como foi descartada |
| --- | --- |
| Item inativo | `status = 'active'` (§3.1) |
| Item de outra empresa / falha de isolamento | `company_id = 2`; a base tem **uma única** empresa; `CatalogItem::forCompany` aplicado em `ItemConfigurationOptionsService.php:57` |
| Falta de permissão | `Administrador` tem `commercial.configurations` com `view/create/update` (§3.4); a tela carrega `/options` com sucesso (senão o erro seria “Seu perfil não tem permissão…”, `ItemConfigurationWorkspace.tsx:291-293`) |
| Item sem categoria / categoria inválida | `catalog_category_id = 511` → `Comunicação Visual` (§3.2) |
| Item sem características | 2 características, ambas com 1 opção (§3.2) — e `/options` nem chega a ser o filtro de características |
| Falha do motor de custo (`D-2`, `R-16`, 422 de cálculo) | Só é alcançado **depois** da criação; o fluxo para no passo 6 da §2, antes de qualquer chamada de custo |
| Falha de navegação / parâmetro perdido | `?item=511` é lido corretamente (`nova/page.tsx:19-21`) e `setItem` recebe `null` de forma intencional (`ItemConfigurationWorkspace.tsx:262`) |
| Falha de cache/sessão (tipo `GRAF-ESTAB-01/02`) | O bloqueio é **determinístico** e reproduzível no serviço, fora do navegador (§3.3) |

---

## 6. O contrato aplicável (o que já está decidido e o que não está)

### 6.1 Decidido — não pode ser “corrigido” por código

| Regra | Texto | Âncora |
| --- | --- | --- |
| Elegibilidade | “`catalog_item_id` — existe, ativo, `forCompany`; precisa ter **versão ativa** (`422 configuration.item_without_active_version`)” | `ARQ-02:1385` |
| Código de erro (0 versões) | `configuration.item_without_active_version` · **422** · L2 · “**O item não possui ficha técnica com versão ativa.**” | `ARQ-02:2106` e `:2433` |
| Código de erro (2+ versões) | `configuration.item_multiple_active_versions` · **422** · L2 · “**O item possui mais de uma ficha técnica com versão ativa. Inative as versões excedentes antes de configurá-lo.**” | `ARQ-02:2120` e `:2434` |
| Mapa 0/1/2+ | 0 ⇒ erro da linha 2; 1 ⇒ derivada no servidor; 2+ ⇒ erro da linha 16 | `ARQ-02:2153-2155` |
| Proibição de adivinhar a versão | “não se adivinha a ‘mais recente’” | `ItemConfigurationService.php:34,537-538` |
| Tela exibe o que o servidor devolve | `D-UX-02`/`D-6`: “a tela **exibe** as validações e transições que o servidor devolve, sem ‘corrigi-las’” | `ARQ-02:1351` |
| Entrada única de configuração | uma única ação “Configurar” no item do Catálogo, sob `R-1`…`R-6` (sem aba, sem lista, sem menu, sem módulo, sem permissão nova) | `ARQ-02:1332-1352` |

### 6.2 Não decidido — a lacuna que este relatório expõe

**Não existe superfície de leitura do motivo de inelegibilidade de um item específico.** `CB1-E02` é uma **lista de elegíveis** (por construção, quem não é elegível não aparece) e o motivo individual só existe como **erro de `POST`** (§11.1). A tela, para bloquear antes do `POST`, é obrigada a **inferir** — e infere mal (`P2.1`).

### 6.3 Caminho operacional de desbloqueio do `#511` (hoje, sem código novo)

1. `Cadastros técnicos > Fichas técnicas > Nova ficha` (`fichas-tecnicas/page.tsx:535-537`), escolhendo `ADES-FACH-001` no select de produto.
2. Criar a versão e compor: **etapa** → **operação ativa**, **tempo de preparação**, **tempo de execução**, **recurso principal**, **materiais** e tempos.
3. Ativar a versão (`PATCH /technical-sheets/{id}/versions/{versionId}/status` → `active`, `TechnicalSheets/Routes/api.php:57-63`). A ativação passa pelo gate de aptidão (`TechnicalSheetService.php:776-780`); o checklist da tela aponta o que falta.
4. Voltar ao Catálogo e usar **“Configurar”** — agora o item entra em `CB1-E02` com `active_versions_count = 1`.

Consequência de projeto (`P3.4`): o desbloqueio **não** é um clique; é uma composição técnica completa. Por isso a correção não pode se limitar a “trocar a mensagem”: precisa **encaminhar** para o passo certo (§7).

---

## 7. SPEC de implementação proposta — `GRAF-COM-B1-FIX-01`

> Esta seção é **proposta**, não execução. Nada abaixo foi implementado.

### 7.1 Restrições de projeto (derivadas do que foi medido)

| # | Restrição | Motivo |
| --- | --- | --- |
| `RP-1` | **Não** alterar a regra de elegibilidade | `ARQ-02:1385/2106/2120` — aprovada; mudá-la alteraria custo de todos os orçamentos (`P12`) |
| `RP-2` | **Não** criar escopo, permissão, rota, `route` de menu ou módulo | `R-1`…`R-6` (`ARQ-02:1338-1343`) |
| `RP-3` | **Não** transformar a tela de configuração em destino nem criar 2ª entrada de configuração | `R-6` (`ARQ-02:1343`) — o destino definitivo é o **item do orçamento** (B2); a ação no Catálogo é ponte declarada |
| `RP-4` | A correção **não** pode exigir `productive.technical_sheets` para **diagnosticar** | hoje só existe um grupo no `dev` (§3.4); um perfil “só Comercial” receberia `403` e cairia em erro de permissão em vez de orientação |
| `RP-5` | Nenhuma migration, nenhuma dependência, nenhum arquivo de `backend/` | a causa raiz é de apresentação; o backend já responde corretamente |
| `RP-6` | Toda mensagem **de regra** deve ser literal de §11.1, numa única fonte no frontend; mensagens sem linha no contrato (item inativo, falha de diagnóstico) ficam declaradas como **texto de UI** | `D-6` (`ARQ-02:1351`), `P2.1`/`P2.4` e nota de §7.2 |

### 7.2 `FIX-01-A` — diagnóstico exato do motivo (sem backend novo)

**Onde:** `frontend/lib/itemConfiguration.ts` (função pura) + `ItemConfigurationWorkspace.tsx` (carga).

`/options` contém, por definição (`ItemConfigurationOptionsService::items`), **todos** os itens `active` da empresa com **≥ 1 versão ativa**. Logo o complemento, dentro dos itens `active` da empresa, é exatamente “sem versão ativa”. Basta **uma** chamada adicional, com escopo que o usuário já tem para ver o Catálogo:

| Situação | Fonte | Motivo | Mensagem |
| --- | --- | --- | --- |
| `GET /catalog/items/{id}` → `404` | `catalogItemService.get` (`catalogService.ts:278`) · rota com `commercial.catalog,view` (`Commercial/Routes/api.php:54`), escopo que o usuário **já tem** para enxergar o botão | `item_not_found` | §11.1 literal (`ARQ-02:2432`): “Item de catálogo não encontrado.” |
| `200` e `status !== 'active'` | idem (o `find` do backend **não** filtra por status, `CatalogItemService.php:79-91`) | `item_inactive` | **texto de UI** (ver nota): “O item está inativo: ative-o no Catálogo antes de configurá-lo.” |
| `200`, `active`, **presente** em `/options` com `active_versions_count > 1` | `/options` (já carregado) | `item_multiple_active_versions` | §11.1 literal (`ARQ-02:2434`) |
| `200`, `active`, **ausente** de `/options` | dedução do complemento | `item_without_active_version` | §11.1 literal (`ARQ-02:2433`) |
| `403`/erro na chamada de diagnóstico | — | `unknown` | **texto de UI**: a frase genérica atual, como fallback defensivo |

> **Nota (`D-6`):** duas das cinco mensagens **não têm linha em §11.1** — item **inativo** e falha do diagnóstico. As literais do contrato são usadas sem alteração; as duas restantes precisam ser declaradas como texto de tela (não são código de erro) para não violar `D-6`/`RP-6`. Se o Gerente quiser código para “item inativo”, isso é linha nova em §11.1 — decisão de contrato, não de engenharia.

**Assinatura proposta** (função pura, testável sem React):

```ts
export type ConfigurationEligibilityReason =
  | 'item_not_found'
  | 'item_inactive'
  | 'item_without_active_version'
  | 'item_multiple_active_versions'
  | 'unknown'

export interface ConfigurationEligibilityNotice {
  reason: ConfigurationEligibilityReason
  message: string
  actions: { label: string; href: string }[]
}

export const configurationEligibilityNotice = (
  catalogItemId: number | null,
  item: ConfigurableItem | null,             // null = ausente de CB1-E02
  catalogItem: { status?: string } | null,   // null = 404/erro no GET
  catalogItemUnavailable: boolean,           // true quando o GET falhou com 403/erro
): ConfigurationEligibilityNotice
```

**Integração na carga** (`loadWorkspace`, ramo `mode === 'create'`): quando `resolved === null`, buscar `catalogItemService.get(catalogItemId)` **uma única vez**, em `try/catch` que **não** sobrescreve o estado de bloqueio (protege `RP-4`), e guardar o resultado em estado (`eligibility`). O formulário continua **não** sendo montado — a mudança é só de explicação e de encaminhamento.

**Custo:** 1 requisição adicional, **apenas** no caminho de erro; nenhuma no caminho feliz (`#3`/`#5`).

### 7.3 `FIX-01-B` — ponte para a ficha técnica (sem virar entrada de configuração)

Duas ações de **ida** no estado de bloqueio (não são navegação para configuração, logo não ferem `R-2`/`R-6`):

| Ação | Destino | Requisito |
| --- | --- | --- |
| **“Criar ficha técnica deste item”** | `/fichas-tecnicas/nova?item={id}&from=/configuracoes-comerciais/nova?item={id}` | `fichas-tecnicas/nova` passa a **ler** `?item=` e pré-selecionar o produto (o select continua editável) |
| **“Ver fichas deste item”** | `/fichas-tecnicas?catalog_item_id={id}` | `fichas-tecnicas/page.tsx` passa a **semear** `itemFilter` a partir de `searchParams` (o filtro já existe em estado, `:201`) |

Detalhes:

- `fichas-tecnicas/nova/page.tsx` — no `useState` inicial do formulário, ler `searchParams.get('item')`, validar como inteiro positivo e, se o item existir em `options.items`, preencher `catalogItemId`. Item inexistente/fora da lista ⇒ campo vazio (sem erro bloqueante). `?from=` já é suportado pela barra de contexto.
- `fichas-tecnicas/page.tsx` — o filtro é `useState<number | ''>` (`:109`), então a semente precisa ser numérica:
  ```ts
  const [itemFilter, setItemFilter] = useState<number | ''>(() => {
    const seeded = Number(searchParams.get('catalog_item_id'))
    return Number.isInteger(seeded) && seeded > 0 ? seeded : ''
  })
  ```
  Nada mais muda (a listagem já reage ao filtro, `:201`).
- **Nada** é adicionado ao Catálogo: a entrada de configuração permanece única; `P4.2` fica explicitamente **fora** desta SPEC.

### 7.4 `FIX-01-C` — mensagens literais e limpeza

1. Mover as duas mensagens de §11.1 para constantes em `lib/itemConfiguration.ts` (fonte única) e usá-las em `configurationCreationBlockReason` e em `configurationEligibilityNotice`.
2. Remover o ramo inalcançável `active_versions_count === 0` (`P4.1`): o caso passa a ser tratado pelo `null` + diagnóstico, com a **mesma** mensagem.
3. Manter a frase genérica apenas como **fallback** de falha do diagnóstico (`unknown`).

### 7.5 Alternativas avaliadas e rejeitadas

| Alternativa | Por que **não** |
| --- | --- |
| Nova rota de elegibilidade (`CB1-E0x`) | Cria superfície de contrato nova e exige revisão do `ARQ-02` + autorização do Gerente; o ganho sobre `FIX-01-A` é só “autoridade no servidor”. Registrada como opção `D-1-b`, não como padrão |
| Incluir itens inelegíveis em `/options` com `eligible: false` | Altera payload de contrato aprovado (`CB1-E02`) e a semântica do endpoint (“o que **pode** ser configurado”), com risco em B2 |
| Ocultar o botão “Configurar” na listagem | Exigiria carregar `/options` na listagem inteira (requisição nova por página) e faria da lista do Catálogo a fonte de verdade da elegibilidade; **não resolve** deep link nem item que se torna inelegível depois |
| Relaxar a exigência de versão ativa | Contraria `ARQ-02:1385` e `P12`; mudaria o custo de orçamentos — **proibido** sem decisão de contrato |
| Criar a ficha automaticamente ao configurar | Mudaria o módulo Produtivo por efeito colateral de ação do Comercial; viola `R-4` e a separação de escopos |

### 7.6 Arquivos-alvo e esforço

| Arquivo | Mudança | Linhas (est.) |
| --- | --- | --- |
| `frontend/lib/itemConfiguration.ts` | `configurationEligibilityNotice`, tipo do motivo, constantes de mensagem §11.1, remoção do ramo morto | ~70 |
| `frontend/app/(main)/configuracoes-comerciais/ItemConfigurationWorkspace.tsx` | estado `eligibility`, chamada de diagnóstico no ramo de erro, bloco de bloqueio com motivo + CTAs | ~60 |
| `frontend/app/(main)/fichas-tecnicas/nova/page.tsx` | leitura de `?item=` na inicialização do formulário | ~15 |
| `frontend/app/(main)/fichas-tecnicas/page.tsx` | semear `itemFilter` de `searchParams` | ~6 |
| `docs/reports/evidence/GRAF-COM-B1-FIX-01/gpros-fix01-qa.mjs` | roteiro CDP novo (6 cenários) | ~350 |

**Total:** 4 arquivos de produto (**só `frontend/`**), ~150 linhas alteradas; **zero** backend, **zero** migration, **zero** dependência. **Esforço:** ~4–5 h de implementação + ~1,5 h de roteiro/evidência. **Risco:** baixo (nenhum contrato, nenhuma regra, nenhuma permissão, nenhuma escrita).

---

## 8. Critérios de aceite propostos

### 8.1 Funcionais (com o caso real do relato)

| # | Cenário | Resultado esperado |
| --- | --- | --- |
| `A1` | `/configuracoes-comerciais/nova?item=511` | Mensagem **literal** “O item não possui ficha técnica com versão ativa.” + ações **“Criar ficha técnica deste item”** e **“Ver fichas deste item”** + “Voltar ao catálogo”; **nenhum** `POST`, formulário não montado |
| `A2` | `?item=4` (5 fichas / 4 versões ativas) | Mensagem **literal** de §11.1 linha 2434 (“… Inative as versões excedentes antes de configurá-lo.”) + link para as fichas do item |
| `A3` | `?item=3` e `?item=5` | Caminho feliz **inalterado**: o formulário monta com as características do item e **nenhuma** requisição nova é feita em relação a hoje (a gravação segue o fluxo atual; a prova de salvamento é do aceite da implementação) |
| `A4` | `?item=1` (inativo) | “O item está inativo: ative-o no Catálogo antes de configurá-lo.” |
| `A5` | `?item=999999` (inexistente/outra empresa) | “Item de catálogo não encontrado.” — literal de §11.1, sem vazar existência |
| `A6` | Ação “Criar ficha técnica deste item” a partir do `A1` | `/fichas-tecnicas/nova` abre com o produto **já selecionado** (`ADES-FACH-001`), select editável, sem erro |
| `A7` | Ação “Ver fichas deste item” | `/fichas-tecnicas` abre com o filtro de produto preenchido e a listagem já filtrada |
| `A8` | Perfil sem `productive.technical_sheets` | Continua recebendo **orientação** (não `403` na tela); ao clicar em “Criar ficha”, recebe o bloqueio do Produtivo, como qualquer acesso sem escopo |

### 8.2 Técnicos

| # | Critério |
| --- | --- |
| `T1` | `tsc --noEmit` exit 0 e `next build` exit 0 |
| `T2` | Nenhum arquivo de `backend/` alterado; nenhuma migration; nenhuma dependência |
| `T3` | Nenhuma chamada nova no caminho feliz (`A3`) — medido por roteiro CDP |
| `T4` | `unexpectedWrites = 0` no roteiro (nenhum `POST`/`PUT`/`PATCH`/`DELETE` além do `POST /auth/login`) |
| `T5` | Mensagens de §11.1 presentes **uma única vez** no código (1 ocorrência por mensagem) |

### 8.3 Operacional (desbloqueio do `#511` — fora do código)

| # | Critério |
| --- | --- |
| `O1` | Ficha técnica criada para `ADES-FACH-001`, versão composta e **ativada** (gate `R-16` verde) |
| `O2` | `ItemConfigurationOptionsService::items(2)` passa a incluir `511` com `active_versions_count = 1` |
| `O3` | “Configurar” abre o formulário com as **2** características e a opção única de cada uma |

---

## 9. Decisões que exigem o Gerente (não são de engenharia)

| # | Decisão | Opções | Recomendação |
| --- | --- | --- | --- |
| `D-1` | O motivo da inelegibilidade deve vir do **servidor** (superfície nova) ou pode ser **deduzido** no browser a partir de `CB1-E02` + `GET /catalog/items/{id}`? | **(a)** dedução no browser (`FIX-01-A`, sem contrato novo) · **(b)** rota nova de elegibilidade (`CB1-E0x`, exige revisão do `ARQ-02`) | **(a)** — atende ao caso sem ampliar contrato; `(b)` pode ser registrada como pendência nova de contrato (ex.: `P-B1-22`) se o Gerente quiser autoridade no servidor |
| `D-2` | A ponte **Comercial → Ficha técnica** (2 CTAs) é autorizada? Ela **não** é entrada de configuração, mas cria navegação entre módulos | (a) autorizar como proposto · (b) só a mensagem, sem CTAs | **(a)** — sem ela o usuário continua no beco sem saída (`P2.3`/`P3`) |
| `D-3` | Manter **“Configurar”** em todo item ativo (tratando na tela) ou ocultá-lo nos inelegíveis (custo: `+1` requisição por página de catálogo)? | (a) manter e explicar · (b) ocultar | **(a)** — o botão é a entrada autorizada por `H-1`; ocultar cria ação que aparece e desaparece e não cobre deep link |
| `D-4` | O objetivo de negócio é **configurar o `#511`** ou **configurar itens sem ficha técnica**? Se for o segundo, o contrato precisa mudar | (a) construir a ficha (§6.3) · (b) revisar `ARQ-02:1385` | **(a)** — a exigência de versão ativa garante custo determinístico (`P12`); `(b)` exige decisão de contrato e nova fase |
| `D-5` | Esta correção é fase própria (`GRAF-COM-B1-FIX-01`) antes de **B2** ou é absorvida por B2 (onde a configuração nasce do item do orçamento)? | (a) fase própria agora · (b) absorver em B2 | **(a)** — B2 não resolve a entrada atual, e `H-1` já está em produção |

---

## 10. Não escopo e contenção desta rodada

| Proibido nesta rodada | Confirmado |
| --- | --- |
| Alterar `backend/` (controller, service, request, model, rota, presenter) | sim — nenhum arquivo tocado |
| Migration, seeder, dependência, `composer.json`/`package.json` | sim |
| Alterar a regra de elegibilidade, o motor de custo, `D-2`/`R-16`, fórmulas | sim |
| Criar escopo, permissão, `route` de menu ou módulo (`R-1`…`R-6`) | sim |
| Criar a ficha técnica do `#511` (ato de dado) | sim — não executado; é decisão operacional do Gerente (`O1`) |
| Commit, push, deploy, build | sim — nenhum |

---

## 11. Validação desta rodada

| Verificação | Resultado |
| --- | --- |
| Leitura de código (frontend + backend + contrato) | concluída |
| Medição em banco `dev` | **somente `SELECT`** — nenhuma escrita, nenhuma migration |
| Reprodução do bloqueio fora do navegador | `items(2)` = `[6,3,5,4]` (§3.3) |
| `git status --porcelain` antes/depois | inalterado em `backend/` e `frontend/` — apenas este `.md` criado |
| Varredura de `mtime` (`find … -newermt '2026-11-23 00:00:00'`) em `backend/app`, `backend/tests`, `frontend/app`, `frontend/lib`, `frontend/services` | **0** arquivos — prova de que nenhum código foi tocado nesta rodada; as **36** modificações pendentes em `backend/`+`frontend/` são herdadas |
| Suítes / `tsc` / `next build` | **não executados**: nenhum arquivo executável mudou (nada a regredir) |
| Arquivos de produto criados/alterados | **0** |

**Estado da árvore:** o *working tree* já vinha com **344** entradas não commitadas (**91** em `backend/` + `frontend/`), herdadas de entregas anteriores (`GRAF-COM-B1-F3`, `F1`, `F4-HTTP-01`, fichas técnicas). Esta rodada acrescenta **1** arquivo (`?? docs/reports/GRAF-COM-B1-FIX-01-relatorio.md`) e **nenhuma** alteração em código — separar o commit desta fase continua necessário (`FIX-01-P05`).

---

## 12. Pendências

| ID | Pendência | Bloqueia? |
| --- | --- | --- |
| `FIX-01-P01` | Responder `D-1`…`D-5` (§9) | **sim** — implementação não inicia sem elas |
| `FIX-01-P02` | Desbloqueio **operacional** do `#511`: criar e ativar a ficha técnica (`O1`..`O3`) — depende de decisão de negócio (`D-4`) | sim, para o objetivo do relato |
| `FIX-01-P03` | Perfil “só Comercial” (`commercial.catalog` + `commercial.configurations`, **sem** `productive.technical_sheets`) para provar `A8` — hoje inexistente no `dev` | não, mas o aceite fica incompleto |
| `FIX-01-P04` | Não existe runner de teste de frontend no projeto (pendências herdadas `F2-R05`/`F3-R02`): a prova será por roteiro CDP | não |
| `FIX-01-P05` | *Working tree* com entradas não commitadas herdadas — separar o commit desta fase | não |
| `FIX-01-P06` | `P4.2` (ação “Configurar” também no detalhe do item) e `P4.4` (superfície de elegibilidade) ficam **fora** desta SPEC — registrar em B2 | não |

---

## 13. Declarações

1. **Nenhum código de produto foi escrito, alterado ou removido** nesta rodada; o único arquivo criado é este relatório.
2. **Nenhuma migration, seeder, dependência, configuração, `frontend/` ou `backend/`** foi tocado.
3. O banco `dev` foi consultado **apenas por `SELECT`**, sem `INSERT`/`UPDATE`/`DELETE`, sem migration e sem criação de ficha técnica.
4. **Nenhuma suíte, `tsc`, `next build` ou roteiro CDP** foi executado — não havia artefato executável novo a validar.
5. A descoberta começou por `mcp__codegraph.codegraph_explore` (conforme `AGENTS.md`), complementada por leitura direta e `grep`.
6. **Nenhum commit, push ou deploy** foi feito.
7. A regra que produz o bloqueio (`ARQ-02` §8.2 linha 2) **não** foi contestada: a correção proposta é de **orientação e encaminhamento**; o desbloqueio do item `#511` é **operacional** (dado), não de software.

**Fim do relatório.**
