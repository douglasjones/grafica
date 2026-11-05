# GRAF-COM-B1 · F3-CF-02 — SERVIÇO DE CONFIGURAÇÃO COMERCIAL DO ITEM

**Relatório de execução — impedimento de contrato identificado antes de qualquer escrita**

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-F3-CF-02-relatorio.md` |
| SPEC de origem | **SPEC `GRAF-COM-B1-F3-CF-02`** — serviço de configuração comercial (`ItemConfigurationService`) |
| Fase | **F3-CF** (configuração do item, `GRAF-COM-B1-ARQ-02`) — distinta de **F3-SC** (segurança/provisionamento) |
| Revisão | **R0** (primeira emissão) |
| Data | 2026-11-05 |
| Produto | GPROS Gráfica |
| Skill aplicada | `senior-fullstack-developer` |
| Natureza da entrega | **exclusivamente documental** — 1 arquivo Markdown criado; **nenhum** arquivo de produto criado ou alterado |
| Arquivos de código criados | **nenhum** (§7) |
| Testes executados | **nenhum** — não existe código novo a testar (§8) |
| Migrations / banco / build / deploy / commit / push | **nenhum** |
| Veredito | **STOP — IMPEDIMENTO IDENTIFICADO** (§10): falta representação no catálogo aprovado de erros para *item com múltiplas fichas técnicas ativas*, condição que a própria SPEC classifica como STOP (§8, item 3) |

---

## 0. Controle de leitura

### 0.1 Fontes consultadas

| # | Fonte | Revisão / papel | Uso nesta rodada |
|---|---|---|---|
| 1 | `docs/reports/GRAF-COM-B1-ARQ-02.md` | **R3** — arquitetura vinculante | §4.1–§4.5, §5.1–§5.5, §8.1/§8.2, §9.2/§9.3, §11.1–§11.4, §12.3, §13.3, §15.4 |
| 2 | **Relatório `GRAF-COM-B1-F3-CF-01`** | **AUSENTE DO REPOSITÓRIO** | fonte obrigatória da SPEC (§2) não encontrada — §2.4 e pendência **F3-CF-02-P01** |
| 3 | Models F2 | `QuoteItemConfiguration`, `QuoteItemConfigurationChoice`, `CatalogItem`, `CatalogItemAttribute`, `CatalogAttributeOption` | campos, casts, escopo `forCompany`, defaults |
| 4 | Migrations F2 | `2026_11_05_120000`, `2026_11_05_120100` | nulabilidade, FKs, índices e unicidade efetivamente aplicadas |
| 5 | Serviços existentes | `CatalogItemService`, `TechnicalSheetService`, `TechnicalSheetCostService` | padrão de transação, auditoria, `forCompany`, `abort(404)`, `ValidationException` |
| 6 | `AGENTS.md` | vigente | CodeGraph obrigatório, migrations em `migrations-core`, pt-BR |
| 7 | Migrations das fichas | `2026_10_21_100000`, `2026_10_21_100100`, `TechnicalSheetVersion` | **prova de que a condição é alcançável** (§2.1) |
| 8 | **CodeGraph** (`codegraph_explore`) | índice do repositório, fonte lida do disco nesta chamada | confirmou **0 símbolos** `ItemConfigurationService` e **"no covering tests found"** para `QuoteItemConfiguration`/`QuoteItemConfigurationChoice` (§2.4, §8.2) |

### 0.2 Marcadores

| Marcador | Significado |
|---|---|
| **[FATO]** | verificado nesta rodada, com arquivo:linha |
| **[INFERÊNCIA]** | dedução a partir de fato verificado |
| **[RECOMENDAÇÃO]** | proposta da Engenharia, sujeita a decisão do Gerente |
| **P-0n** | decisão obrigatória da SPEC |
| **F3-CF-02-Pnn** | pendência registrada nesta entrega (§9) |

### 0.3 Ferramentas de análise (`AGENTS.md`)

| Ferramenta | Uso |
|---|---|
| **CodeGraph** `codegraph_explore` | índice consultado cobrindo `QuoteItemConfiguration`, `QuoteItemConfigurationChoice`, `CatalogItem`, `CatalogItemAttribute`, `CatalogAttributeOption`, `TechnicalSheetVersion`, `TechnicalSheetService` e o presenter do catálogo; migrations `2026_11_05` já indexadas (indicador de atualização compatível com o disco) |
| Leitura direta | migrations F1/F2, models F2, `CatalogItemService` integral, trechos de `TechnicalSheetService` (`create`, `assertUniqueName`, `resolveItem`), §4/§5/§8/§9/§11/§12/§13/§15 do ARQ-02 |
| `grep` / `find` | inventário de **todos** os códigos `configuration.*` em `docs/reports/*.md`; busca por `ItemCostCodes`, `ItemConfigurationService`, `F3-CF-01` |
| `git status --porcelain` | estado do Git antes e depois (§11) |

---

## 1. Objetivo desta rodada e método aplicado

**Objetivo declarado pela SPEC:** implementar **somente** o núcleo de domínio de criar/consultar/atualizar configurações de itens comerciais — `create`, `find`, `paginate`, `update`, `archive` — reutilizando a persistência de F2, com códigos de erro de domínio e testes de domínio e de isolamento multiempresa.

**Ordem de trabalho executada**, na sequência que a SPEC §5 impõe:

1. **Inventariar o contrato aprovado de erros** (ARQ-02 §8.2 e §11.1) — antes de qualquer linha de código (item 5 da SPEC);
2. **Confrontar cada regra obrigatória** (P-01…P-08) com uma representação existente;
3. **Verificar a alcançabilidade** de cada condição no schema de F2 e no código de F1 — para não declarar impedimento por hipótese;
4. **Parar** na primeira regra sem representação compatível, registrando evidência, impacto e alternativas (SPEC §8).

O passo 2 terminou com **uma** regra sem representação: **P-01, hipótese de múltiplas fichas com versão ativa** (§2.3). As demais 13 situações têm código aprovado ou precedente de produto (§2.5).

---

## 2. Fatos verificados

### 2.1 A condição "item com múltiplas fichas ativas" é alcançável por desenho

| # | Fato | Evidência |
|---|---|---|
| 1 | Um item de catálogo pode ter **várias** fichas técnicas: não existe unicidade por item, apenas índice | `backend/database/migrations-core/2026_10_21_100000_create_technical_sheets_table.php:44-45` — `unique (company_id, code)` e `index (company_id, catalog_item_id)` |
| 2 | O serviço de fichas **permite** criar uma segunda ficha para o mesmo item; exige código único na empresa e **nome único dentro do item** | `TechnicalSheetService.php:329-330` e `:1807-1819` (`assertUniqueName` filtra por `catalog_item_id`) |
| 3 | Cada ficha tem **no máximo uma versão ativa** — a unicidade é **por ficha**, não por item | `2026_10_21_100100_create_technical_sheet_versions_table.php:59-65` — `unique (technical_sheet_id, active_guard)` |
| 4 | Logo, um item com duas fichas ativas (duas variantes produtivas) produz **duas versões ativas** para o mesmo `catalog_item_id` | **[INFERÊNCIA]** direta de 1+2+3 |
| 5 | O desenho **espera** múltiplas fichas por item | `2026_10_21_100000` (docblock): *"Uma ficha representa UMA variante produtiva de um item de catálogo (ex.: offset x digital, 4x0 x 4x4)"* |

**[INFERÊNCIA]** A ambiguidade **não é caso de borda**: é o estado **normal** de todo item com mais de uma variante produtiva ativa. É por isso que a SPEC a trata como bloqueio explícito em P-01 e proíbe "escolher a mais recente".

### 2.2 O catálogo de erros aprovado é fechado e numerado

| # | Fato | Evidência |
|---|---|---|
| 1 | §11.1 define **24** códigos novos — **15 de L2**, 6 de L3 (`composition.*`) e 3 de F6 (`pricing.*`) | `GRAF-COM-B1-ARQ-02.md:1760-1789` |
| 2 | §8.2 é a matriz **completa** das validações de L2, cada linha com HTTP + código, "códigos em §11" | `:1518-1536` |
| 3 | Os códigos vivem em **uma única classe** de constantes, "sem strings soltas" | `:1762` |
| 4 | O `code` é **aditivo** ao envelope (`message`/`errors`) para o frontend destacar o campo sem ler o texto | `:1819` (§11.3) |
| 5 | O documento proíbe "o último vence" e exige **erro nomeado** para conflito/ambiguidade | `:142` (princípio **P12**) |

**Inventário dos códigos `configuration.*` citados em todo o repositório** (grep em `docs/reports/*.md`): `rule_condition_invalid` (12), `rule_conflict` (8), `measure_missing` (6), `not_found` (5), `rule_precedence_duplicated` (4), `rule_effect_unsupported` (4), `required_choice_missing` (4), `locked` (4), `item_without_active_version` (4), `choice_foreign_attribute` (4), `rule_target_missing` (3), `rule_target_foreign` (3), `rule_effect_disabled` (3), `choice_type_mismatch` (3), `choice_foreign_option` (3), `rule_money_forbidden` (2), `item_not_found` (2), `rule_target_requires_review` (1), `rule_target_foreign_version` (1), `rule_target_ambiguous` (1).

**[FATO]** **Nenhum** desses 20 nomes representa *"o item tem mais de uma ficha técnica com versão ativa"*. Não existe, em nenhum documento do repositório, código para ambiguidade de versão ativa.

**[FATO — evidência adicional]** A §11.4 (`:1823-1837`) mapeia **todos** os códigos **sugeridos** no diagnóstico (`GRAF-COM-B1-DIAG-01` §6.6) para os adotados, e declara: *"esta especificação é o contrato **vinculante**. A correspondência abaixo evita que a implementação **invente um terceiro nome**"*. Também ali não existe código para ambiguidade de versão ativa — e o texto é uma instrução explícita **contra** inventar nome novo sem passar pelo contrato.

### 2.3 P-01 — a hipótese de múltiplas fichas ativas **não tem representação compatível**

A única linha do contrato que trata de versão ativa na criação é:

| Onde | Texto aprovado |
|---|---|
| `:1523` (§8.2, linha 2) | `item sem versão ativa de ficha` → **422** `configuration.item_without_active_version` |
| `:1767` (§11.1) | `configuration.item_without_active_version` · 422 · L2 · **"O item não possui ficha técnica com versão ativa."** |
| `:1194` (§5.3) | `catalog_item_id` — *"existe, ativo, `forCompany`; precisa ter **versão ativa** (`422 configuration.item_without_active_version`)"* |
| `:1875` (§12.3) | `Ficha sem versão ativa` → `422 configuration.item_without_active_version` na criação |

**Por que a reutilização é incompatível, e não apenas "menos precisa":**

| Dimensão | Item **sem** versão ativa (coberto) | Item com **2+** versões ativas (novo) |
|---|---|---|
| Mensagem aprovada | verdadeira | **falsa** — o item tem ficha com versão ativa (duas) |
| Ação corretiva | **criar/ativar** uma ficha | **desativar** uma das versões ou decidir qual variante vale |
| Natureza do erro | falta de dado | **ambiguidade de dado** (princípio **P12**, `:142`) |
| Efeito do texto no operador | correto | guiaria a criar uma **terceira** ficha → **pioraria** o estado |

**[INFERÊNCIA]** Servir "O item não possui ficha técnica com versão ativa." a um item com duas versões ativas repete exatamente o padrão de defeito já registrado como **H01-F02** (`GRAF-BASE-04.C1.H01`): mensagem genérica que esconde a causa real. Repetir isso em L2 seria regressão de qualidade, não economia.

**[FATO]** A SPEC §4 proíbe `technical_sheet_version_id` vindo do cliente e proíbe "selecionar automaticamente". Logo o serviço **precisa** de uma saída de erro nomeada para essa condição; sem ela, o comportamento possível seria violar P-01.

### 2.4 A fonte `GRAF-COM-B1-F3-CF-01` não está disponível

| # | Verificação | Resultado |
|---|---|---|
| 1 | `find . -name '*CF-01*'` (repositório, exceto `node_modules`) | **0 arquivos** |
| 2 | `ls docs/reports` filtrado por `CF` | **0 arquivos** |
| 3 | `grep -rn 'F3-CF'` (repositório) | 9 ocorrências, **todas** citando a **fase** "F3-CF" (nomenclatura ratificada em `GRAF-COM-B1-F3-02`), **nenhuma** um relatório `F3-CF-01` |
| 4 | `grep -rn 'ItemConfigurationService'` | **2 ocorrências**, ambas no `ARQ-02` (`:1513` e `:1715`, §10.1) — **nenhum** arquivo PHP |
| 5 | `codegraph_explore 'ItemConfigurationService QuoteItemConfiguration …'` | **0 símbolos** `ItemConfigurationService` no índice; o agregado existe apenas como `QuoteItemConfiguration`, `QuoteItemConfigurationChoice` e `QuoteItemCostSnapshot`, **todos sem teste de cobertura** ("no covering tests found") |

**[INFERÊNCIA]** O `F3-CF-01` é fonte **normativa** da SPEC (§2, "fornecido pelo Gerente") e pode conter justamente a decisão faltante — nomenclatura do erro de ambiguidade, critério de `/options` e ordenação da fase. Sem ele, a Engenharia não pode presumir que a decisão **existe**, nem que **não existe**.

**[RECOMENDAÇÃO]** **Não** reconstruir o `F3-CF-01` por inferência (seria inventar fonte normativa). Registrado em **F3-CF-02-P01** e incluído no pedido de desbloqueio (§6).

### 2.5 As demais 13 situações obrigatórias **têm** representação

| Regra da SPEC | Representação aprovada | Situação |
|---|---|---|
| item inexistente / de outra empresa | `configuration.item_not_found` (404, `:1766`) + `forCompany` | **pronta** |
| item **inativo** | **sem linha em §8.2**; precedente de produto: `422` de campo em `catalog_item_id` (`TechnicalSheetService.php:1783-1790`, `assertItemActive`) | **lacuna menor** → **F3-CF-02-P04**; resolvível por precedente, sem código novo |
| atributo obrigatório ausente | `configuration.required_choice_missing` (`:1768`) + `:797` | **pronta** |
| tipo de escolha incompatível | `configuration.choice_type_mismatch` (`:1769`) + `:798` | **pronta** |
| opção de outro atributo | `configuration.choice_foreign_option` (`:1770`) + `:799` | **pronta** |
| atributo de outro item | `configuration.choice_foreign_attribute` (`:1771`) + `:800` | **pronta** |
| medidas opcionais quando o contrato permite | `width_m`/`height_m` **nullable** (`2026_11_05_120000:50-51`, comentário `:25-26`) | **pronta** |
| medida ausente quando a regra consome área | `configuration.measure_missing` (`:1772`) + `:818` | **pronta** (ressalva de P-05, §2.6) |
| configuração de outra empresa | `configuration.not_found` (404, `:1773`) | **pronta** |
| configuração vinculada a orçamento | `configuration.locked` (409, `:1774`) + `:1301` | **pronta** |
| `PUT` não troca a versão técnica | `:1303` (versão pinada, D-B1-09) | **pronta** |
| ciclo de status | `:1304` (`draft → ready → archived`, nunca reabre); a SPEC restringe F3 a `draft → archived` | **pronta** |
| `company_id`/`status`/`technical_sheet_version_id` do cliente ignorados | `:1194`, `2026_11_05_120000:49` (default `draft`), `QuoteItemConfiguration.php:68-71` (`$attributes`) | **pronta** |

**[INFERÊNCIA]** O impedimento é **pontual e único**: existe **uma** condição obrigatória sem representação. Não há indício de que a persistência de F2 seja insuficiente (ela suporta todas as demais regras) nem de que P-05 exija mudança de schema.

### 2.6 P-05 (geometria) — resolvível, com decisão registrada

| # | Fato | Evidência |
|---|---|---|
| 1 | O schema permite medidas nulas | `2026_11_05_120000:50-51`; comentário `:25-26`: *"a obrigatoriedade depende das regras do item e é decisão de domínio"* |
| 2 | O contrato exige medida **apenas quando uma regra aplicável consome por geometria** | `:818` — *"`422 configuration.measure_missing` quando alguma regra aplicável usa geometria"* |
| 3 | `measure_between` é **condição** (`compare_number_min/max` sobre `measure_field`), não consumo por área | `:914` (§4.5) × `:865` (`set_material_consumption` + `consumption_source = area`) |

**[INFERÊNCIA]** A leitura que concilia a SPEC (P-05: *"não exigir medidas apenas pela existência de uma regra `measure_between`"*) com o contrato é: exigir medida **somente** quando existir regra aplicável cujo **efeito consuma área** (`consumption_source = area`), e **jamais** por existir condição `measure_between`. Não é contrato novo — é a leitura literal de `:818` × `:865`.

**[RECOMENDAÇÃO]** O portão de geometria lê `item_cost_effect_rules` (tabela criada em F2, **sem escritor** até F4): na prática o conjunto é vazio e `measure_missing` fica inalcançável até F4 — coerente, porque quem cria regra de área é F4. Registrado como **F3-CF-02-P05**.

---

## 3. STOP acionado

| Origem | Condição | Estado |
|---|---|---|
| SPEC §8, item 3 | *"O bloqueio de múltiplas fichas ativas não puder ser representado sem alterar contrato público"* | **ACIONADA** (§2.3) |
| SPEC §5 | *"Se não existir representação compatível, registrar o impedimento e executar STOP. Não ampliar unilateralmente o vocabulário público da API."* | **ACIONADA** |
| SPEC §9 (aceite) | *"Regras P-01 e P-05 respeitadas"* | **NÃO ATINGÍVEL** sem o código de erro — P-01 não tem como ser honrada |
| `ARQ-02:2106-2122` (§15.4, item 1) | *"surgir decisão arquitetural nova não coberta"* | **ACIONADA** — nomenclatura de erro público é decisão de arquitetura/contrato |

**O que a Engenharia NÃO fez, deliberadamente:**

| # | Não feito | Motivo |
|---|---|---|
| 1 | Criar `configuration.item_multiple_active_versions` (ou nome equivalente) | ampliaria unilateralmente o vocabulário público (SPEC §5) |
| 2 | Reutilizar `item_without_active_version` | mensagem aprovada seria **falsa** (§2.3) |
| 3 | Escolher "a versão ativa mais recente" | proibido por P-01 e pelo princípio **P12** (`:142`) |
| 4 | Implementar o serviço parcialmente, deixando P-01 como `TODO` | entregaria um método `create` que grava **versão arbitrária** — falha silenciosa de custo em F5/F6 |

**[RECOMENDAÇÃO]** O STOP vale para a **criação** (P-01). As demais operações (`find`, `paginate`, `update`, `archive`) não dependem dessa decisão — ver §4.2.

---

## 4. Impacto

### 4.1 O que foi entregue nesta rodada

| Item | Entrega |
|---|---|
| Análise de contrato de erros | **completa** — 15 linhas de §8.2 e 24 códigos de §11.1 confrontados com as 14 situações obrigatórias (§2.5) |
| Prova de alcançabilidade da condição bloqueante | **completa** — schema das fichas + serviço de fichas (§2.1) |
| Inventário de fontes ausentes | **completo** — `F3-CF-01` inexistente (§2.4) |
| Desenho técnico pronto para aplicação | **anexo B** — assinaturas, resolução de versão ativa, transação, auditoria, escopo por empresa |
| Código de produto | **nada** (§7) |

### 4.2 O que fica bloqueado e o que **não** fica

| Operação da SPEC | Depende da decisão? | Observação |
|---|---|---|
| `create` | **SIM** — bloqueada | P-01 é o primeiro portão do método |
| `find` | **NÃO** | só precisa de `configuration.not_found` (404) + `forCompany` |
| `paginate` | **NÃO** | só precisa de `forCompany` + filtros (`status`, `catalog_item_id`) — **nenhum** código de erro novo (ver **F3-CF-02-P09**: `§5.2` não registra endpoint de listagem) |
| `update` | **NÃO** | precisa de `not_found`, `locked` e "não troca versão" — todos aprovados |
| `archive` | **NÃO** | precisa de `not_found` e do ciclo `draft → archived` |

**[INFERÊNCIA]** Há duas saídas possíveis para a próxima rodada, ambas legítimas: **(a)** implementar as 4 operações já desbloqueadas e deixar `create` aguardando a decisão; **(b)** aguardar a decisão e entregar o serviço completo de uma vez. A SPEC pede os 5 métodos como unidade de aceite, então **(b)** é a leitura conservadora — mas **(a)** adianta ~70% do artefato sem risco de contrato.

### 4.3 O que **não** é afetado

| Ativo | Situação |
|---|---|
| Persistência F2 (migrations + 4 models) | **intacta e suficiente** — nenhuma alteração necessária para qualquer das 14 situações |
| Fases anteriores (F1, F2, F3-SC) | **intactas** — nada foi tocado |
| `/options` (CB1-08), controllers, rotas, presenters (F3-B1/B2) | fora do escopo desta SPEC; **serão afetados** se a decisão de Q2 (§6) não for tomada antes |
| Frontend `GRAF-COM-B1-F3-CF-03` | herda o código escolhido em Q1 — a decisão precisa vir **antes** dele |

---

## 5. Alternativas para a Engenharia decidir

| # | Alternativa | Como fica o contrato | Ação corretiva para o usuário | Risco |
|---|---|---|---|---|
| **A** *(recomendada)* | **Novo código aditivo** `configuration.item_multiple_active_versions` · **422** · L2 · "O item possui mais de uma ficha técnica com versão ativa. Inative as versões excedentes antes de configurá-lo." | acrescenta **1 linha** em §11.1 + 1 linha em §8.2 (revisão **R4** do ARQ-02) + 1 constante em `ItemCostCodes` | precisa e única (desativar versão) | baixo — `code` é aditivo por desenho (`:1819`); frontend distingue 0 × 2+ |
| **B** | Reutilizar `configuration.item_without_active_version` | **zero** mudança | **errada** (levaria a criar 3ª ficha) | **alto** — mensagem falsa, repete **H01-F02**, mascara ambiguidade |
| **C** | `422` de campo **sem `code`** (`ValidationException` em `catalog_item_id`), com mensagem específica | **zero** mudança de vocabulário; usa o envelope de validação que o produto já usa (`TechnicalSheetService.php:1783-1790`) | correta (o texto explica) | **médio** — B2 passa a depender de **texto** para distinguir 0 × 2+; contraria o espírito de `:1762` ("uma classe, sem strings soltas") |
| **D** | Impedir no **dado** duas versões ativas por item (constraint/regra nas fichas) | mudança de contrato **de outro módulo** | — | **alto** e fora de escopo: proíbe o desenho "uma ficha por variante produtiva" (`2026_10_21_100000`, docblock) |
| **E** | Escolher deterministicamente (ex.: `MAX(activated_at)`) | **zero** mudança | nenhuma (silenciosa) | **inaceitável** — viola P-01 e P12 (`:142`); custo errado sem aviso |
| **F** | Esconder o item ambíguo em `/options` e deixar o `POST` falhar genericamente | zero mudança | confusa | **médio** — resolve só a tela; API continua alcançável (T-CF-07 fala do `/options`, não do serviço) |

**[RECOMENDAÇÃO]** **A**, com **C** como contingência caso a Engenharia prefira não abrir revisão do ARQ-02 agora. Em ambos os casos a mensagem é a mesma — o que muda é apenas se existe `code` para o frontend ramificar.

**[RECOMENDAÇÃO]** Se a escolha for **A**, o código deve nascer em `App\Modules\Commercial\Support\ItemCostCodes` (`:1762`), **não** como string literal no serviço.

---

## 6. Pedido de desbloqueio (decisões necessárias)

### Q1 — **BLOQUEANTE** · como representar "item com 2+ fichas com versão ativa" na criação

| Opção | Descrição | Efeito documental |
|---|---|---|
| **Q1-A** *(recomendada)* | novo código `configuration.item_multiple_active_versions` (422, L2) + mensagem da §5 + `errors.catalog_item_id` | ARQ-02 → **R4** (§8.2 + §11.1) e constante em `ItemCostCodes` |
| **Q1-B** | `422` de campo **sem `code`**, mensagem idêntica (alternativa **C** da §5) | nenhum documento muda; dívida de contrato registrada |
| **Q1-C** | outra representação definida pela Engenharia | conforme decisão |

### Q2 — mesmo critério em `/options` (CB1-08 · T-CF-07)

O contrato diz que `/options` lista *"itens com ficha ativa"* (`:1156`) e o T-CF-07 exige *"`/options` lista só itens com versão ativa"* (`:1914`). Para item com **duas** versões ativas há três leituras: **(i)** listar normalmente (o item é configurável *se* a criação resolver a ambiguidade), **(ii)** listar com marcação de ambiguidade, **(iii)** **não listar**. A resposta de Q1 praticamente decide Q2, mas o `/options` é fase de controllers — precisa estar fechado antes dela.

### Q3 — informativa (não bloqueante nesta rodada)

Representação de **item inativo** na criação (lacuna menor, **F3-CF-02-P04**): reutilizar o precedente do produto (`422` de campo em `catalog_item_id`, `TechnicalSheetService.php:1783-1790`) ou promover a código novo. A Engenharia pode seguir o precedente enquanto Q1 é decidida.

### Q4 — fonte faltante

Confirmar se o **relatório `GRAF-COM-B1-F3-CF-01`** existe e deve ser entregue: ele pode já conter as respostas de Q1/Q2 (**F3-CF-02-P01**).

---

## 7. Arquivos criados e alterados

| # | Arquivo | Tipo | Situação |
|---|---|---|---|
| 1 | `docs/reports/GRAF-COM-B1-F3-CF-02-relatorio.md` | relatório (Markdown) | **criado** |

**Código de produto: nenhum.** Nenhum arquivo em `backend/app`, `backend/tests`, `backend/database`, `frontend/`, `infrastructure/`, `composer.json` ou `package.json` foi criado, alterado, movido ou apagado — confirmado por `git status --porcelain` (§11).

---

## 8. Testes

### 8.1 Execução

| Item | Resultado |
|---|---|
| Suíte oficial (`infrastructure/tests/run-suites.sh suites`) | **não executada** |
| `phpunit` direcionado | **não executado** |
| `php -l` | **não aplicável** — nenhum arquivo PHP criado/alterado |
| `tsc` / `next build` | **não aplicável** — nenhum arquivo de frontend tocado |

**Justificativa [FATO]:** não existe código novo. Rodar a suíte apenas reproduziria a linha de base de F2-09 (não informa nada sobre esta entrega); o valor desta rodada está na análise documentada, e a validação dela é a conferência de `file:line` feita na §2. Registro explícito para que a ausência de execução **não** seja lida como "suíte esquecida".

### 8.2 Plano de validação para a retomada (quando Q1 for decidida)

**[FATO]** Hoje **não existe** teste algum cobrindo `QuoteItemConfiguration`/`QuoteItemConfigurationChoice` (CodeGraph: *"no covering tests found"* para ambos, §0.1 item 8). Os 16 casos abaixo são, portanto, **cobertura inédita** — não uma extensão de suíte existente. O harness de isolamento já pronto é `tests/Support/VerifiesCompanyIsolation.php` (B0.3).

| # | Caso de teste previsto | Regra | Código/efeito esperado |
|---|---|---|---|
| 1 | item com 1 versão ativa | P-01 | `201`, `technical_sheet_version_id` derivado; versão enviada pelo cliente **ignorada** |
| 2 | item sem versão ativa | P-01 | `422 configuration.item_without_active_version` |
| 3 | item com 2 versões ativas | **Q1** | conforme decisão (`item_multiple_active_versions` **ou** `422` sem `code`) |
| 4 | item de outra empresa | isolamento | `404 configuration.item_not_found` (não 403 — §2.5) |
| 5 | atributo obrigatório ausente | P-02 | `422 configuration.required_choice_missing` |
| 6 | `value_type` × coluna preenchida (4 tipos) | P-02 | `422 configuration.choice_type_mismatch` |
| 7 | opção de outro atributo | P-02 | `422 configuration.choice_foreign_option` |
| 8 | atributo de outro item | P-02 | `422 configuration.choice_foreign_attribute` |
| 9 | medidas ausentes em item que as permite | P-05 | `201`, `width_m`/`height_m` nulos |
| 10 | medidas com 5 casas | P-05 | `422` de precisão (coluna é `decimal(10,4)`) |
| 11 | `PUT` em configuração `linked_to_quote_item = true` | P-06 | `409 configuration.locked` |
| 12 | `PUT` tentando trocar `technical_sheet_version_id` | P-06 | campo imutável/ignorado |
| 13 | `archive` de `draft` | P-07 | `200`, `status = archived` |
| 14 | configuração de outra empresa em `find`/`update`/`archive` | isolamento | `404 configuration.not_found` |
| 15 | `paginate` devolve só a empresa do ator | isolamento | contagem exata |
| 16 | `company_id`/`status` do payload ignorados | P-08 | persistido `draft`, na empresa do token |

**[RECOMENDAÇÃO]** Os casos 4, 14 e 15 devem usar o harness `backend/tests/Support/VerifiesCompanyIsolation.php` (entregue em **GRAF-COM-B0.3**), que já cria empresa + grupo + `user_company_access` + `GroupModulePermission` + token por login real e força `404` para registro de outra empresa.

---

## 9. Pendências e riscos

| ID | Descrição | Severidade | Bloqueia |
|---|---|---|---|
| **F3-CF-02-P01** | relatório `GRAF-COM-B1-F3-CF-01` **não existe** no repositório nem foi fornecido; é fonte normativa da SPEC (§2) | **alta** | pode conter Q1/Q2 prontas |
| **F3-CF-02-P02** | ausência de código para ambiguidade de versão ativa no catálogo §11.1 | **bloqueante** | `create` (§4.2) |
| **F3-CF-02-P03** | critério de `/options` para item ambíguo (Q2) | alta | fase de controllers (CB1-08/T-CF-07) |
| **F3-CF-02-P04** | item **inativo** sem linha explícita em §8.2 — usar precedente de `422` de campo | média | não bloqueia |
| **F3-CF-02-P05** | P-05: geometria só por **efeito** `consumption_source = area`; `measure_missing` inalcançável até F4 (tabela sem escritor) | baixa | não bloqueia |
| **F3-CF-02-P06** | `ItemCostCodes` **não existe** no código (só especificado em `:1762`); a SPEC não autoriza criá-lo nesta rodada | média | decidir se nasce na retomada ou em fase própria |
| **F3-CF-02-P07** | o ARQ-02 cita `rule_target_missing`/`_requires_review`/`_foreign_version`/`_ambiguous` em §4 mas **não** os lista em §11.1 — drift documental pré-existente | baixa | F4 (registrado por vizinhança) |
| **F3-CF-02-P08** | working tree já contém alterações não commitadas de fases anteriores (9 entradas em `backend/app` + `backend/tests`) — separar o commit desta entrega | baixa | commit |
| **F3-CF-02-P09** | a SPEC exige `paginate`, mas a tabela de endpoints de §5.2 (`CB1-08`…`CB1-15`, `:1154-1164`) **não** registra `GET /api/v1/commercial/configurations` (lista) — confirmar a rota na fase de controllers antes de expor o método | baixa | fase de controllers (o método de serviço não depende da rota) |

---

## 10. Veredito

**STOP — IMPEDIMENTO IDENTIFICADO ANTES DA ESCRITA.**

| Dimensão | Resultado |
|---|---|
| Análise (fonte, contrato, alcançabilidade, impacto, alternativas) | **CONCLUÍDA** |
| Implementação do serviço | **NÃO INICIADA** — por decisão, não por falha |
| Escopo cumprido | **parcial por desenho**: a SPEC manda parar (§5 e §8-3) antes de ampliar o contrato |
| Código, migration, dependência, build, suíte, commit, push, deploy | **nenhum** |
| Estado dos ativos das fases anteriores | **intacto** |

**Condição de retomada:** resposta a **Q1** (§6) — e, para fechar de uma vez, **Q2** e **Q4**. Com Q1 decidida a implementação é mecânica: o Anexo B cobre as 5 operações e os 16 casos da §8.2 já estão mapeados.

---

## 11. Estado do Git e ausência de efeito colateral

### 11.1 Prova de que nada de produto foi tocado nesta rodada

| Verificação | Comando | Resultado |
|---|---|---|
| Único artefato novo em `docs/` desta rodada | `git status --porcelain -- docs` (filtrado por `F3-CF-02`) | `?? docs/reports/GRAF-COM-B1-F3-CF-02-relatorio.md` — **só este** |
| `backend/app` + `backend/tests` | `git status --porcelain` | **9 entradas, todas pré-existentes** (B0.1/F3-SC: `AuditLogService.php`, `BusinessDomainLegacyRemovalTest.php`, `PermissionsModuleTest.php`, `AuditLogOriginTest.php`, `CommercialManagerIdentificationTest.php`, `CommercialProvisioningTest.php`, `CommercialRollbackTest.php`, `CompanyIsolationHarnessTest.php`, `tests/Support/`) — **nenhuma criada/alterada agora** |
| `frontend` + `infrastructure` | `git status --porcelain` | alterações **pré-existentes** de `GRAF-BASE-04.R13` (26-out) e `SuperAgent`; **nenhuma** desta rodada |
| Mtimes (prova temporal) | `stat -f '%Sm %N'` | relatório **2026-11-05 12:58** × `AuditLogService.php` **11-03 12:44**, `VerifiesCompanyIsolation.php` **11-03 12:45**, `PermissionsModuleTest.php` **11-04 17:50**, `TechnicalSheetCostPanel.tsx` **10-26 12:48** — todos **anteriores** a esta rodada |
| Varredura por mtime (prova decisiva) | `find backend frontend infrastructure -newermt '2026-11-05 12:40' -type f \( -name '*.php' -o -name '*.ts' -o -name '*.tsx' -o -name '*.css' -o -name '*.json' \)` | **0 arquivos** — nenhum arquivo de código, teste, migration ou configuração foi criado/alterado nesta rodada |
| HEAD | `git log -1 --date=iso --format='%h %ad %s'` | `cfd65d2` · **2026-11-05 12:19:38** · `feat(commercial): cria persistencia L2 do B1 (GRAF-COM-B1-F2-09)` — **intocado** (anterior ao início desta rodada, ~12:40); **0 commits** criados aqui |
| Commit / push / deploy / build | — | **não executados** |

**[FATO]** O único arquivo com mtime desta rodada é o relatório. As 9 entradas em `backend/app`/`backend/tests` pertencem à **F3-SC** e ao **B0** (entregas anteriores não commitadas) — separá-las num commit próprio segue registrado como **F3-CF-02-P08**.

---

## Anexo A — Rastreabilidade SPEC → artefato

| Requisito da SPEC | Onde foi tratado | Estado |
|---|---|---|
| §4 P-01 (versão ativa derivada; sem seleção automática) | §2.1, §2.3, §5, Q1 | **bloqueado** — falta representação do erro |
| §4 P-02 (escolhas e tipos) | §2.5 (linhas 3-6), §8.2 (casos 5-8) | pronto para implementar |
| §4 P-03 (medidas opcionais) | §2.5 (linha 7), §8.2 (casos 9-10) | pronto |
| §4 P-05 (geometria) | §2.6 | pronto (com ressalva) |
| §4 P-06 (`locked`, versão imutável) | §2.5 (linhas 10-11), §8.2 (casos 11-12) | pronto |
| §4 P-07 (`draft → archived`) | §2.5 (linha 12), §8.2 (caso 13) | pronto |
| §4 P-08 (campos do cliente ignorados) | §2.5 (última linha), §8.2 (caso 16) | pronto |
| §5 (contrato de erros) | §2.2, §2.3, §3 | **STOP** |
| §6 (testes de domínio e de isolamento) | §8.2 + harness B0.3 | planejado |
| §7 (proibições: controllers, rotas, presenters, cálculo) | §7 | **respeitado** |
| §8 (condições de STOP) | §3 | **acionada (item 3)** |
| §9 (aceite: P-01 e P-05 respeitadas) | §3, §10 | não atingível sem Q1 |
| §10 (relatório obrigatório) | este documento | **cumprido** |

## Anexo B — Desenho pronto para aplicação (sem código de produto)

| # | Ponto | Desenho fechado nesta análise |
|---|---|---|
| 1 | Arquivo | `backend/app/Modules/Commercial/Services/ItemConfigurationService.php`, namespace `App\Modules\Commercial\Services` |
| 2 | Dependências | `AuditLogService` (padrão de F1/F2, com `origin` opcional de B0.1), injetado no construtor |
| 3 | Escopo | toda consulta nasce de `QuoteItemConfiguration::query()->forCompany($companyId)` (`QuoteItemConfiguration.php:83-86`); `company_id` **nunca** vem do payload |
| 4 | `create` | `DB::transaction` → resolve item (ativo + `forCompany`) → resolve versão ativa (**portão de Q1**) → valida escolhas (§4.2) → valida medidas (P-03/P-05) → `create` com `status = draft` → sincroniza escolhas em `quote_item_configuration_choices` (unique `config, attribute`, `2026_11_05_120100:68-71`) → audita → devolve model recarregado |
| 5 | `find` | `forCompany` sem resultado → `404 configuration.not_found` |
| 6 | `paginate` | `forCompany` + filtros (`status`, `catalog_item_id`) + ordenação determinística (`created_at desc, id desc`) |
| 7 | `update` | `find` → `409 configuration.locked` se `linked_to_quote_item` → **ignora** `technical_sheet_version_id`/`status`/`company_id` → revalida escolhas quando enviadas → audita |
| 8 | `archive` | `find` → `409 locked` se vinculada → exige `draft` → `status = archived` → audita |
| 9 | Erros | todos via constantes (`ItemCostCodes`, **F3-CF-02-P06**), nunca literais |
| 10 | Auditoria | `created_by`/`updated_by` do ator autenticado (padrão `TracksUserAudit`) |

---

*Fim do relatório — GRAF-COM-B1 · F3-CF-02 · R0 · veredito **STOP**.*
