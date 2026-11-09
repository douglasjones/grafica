# GRAF-COM-B1 · F3-CF-04A — DIAGNÓSTICO DOS DESVIOS D01–D04 (SEM IMPLEMENTAÇÃO)

**Objeto:** SPEC `GRAF-COM-B1-F3-CF-04A` — diagnosticar os quatro desvios apontados pela
verificação independente `GRAF-COM-B1-F3-CF-04` entre o contrato `GRAF-COM-B1-ARQ-02` **R4** e a
implementação da camada HTTP da configuração comercial (`F3-CF-03`), classificando cada decisão
(Engenharia × Gerente) e medindo o impacto no **gate de saída da F3**. **Nenhuma correção
implementada.**

**Data:** 6 de novembro de 2026.
**Ambiente:** macOS, branch `main`, HEAD `bdf903a729d9a468a2a5605cca6a4b36c671fa5f`.
**Veredito:** **CONCLUÍDO (DIAGNÓSTICO)** — os quatro desvios são **reais e reprodutíveis** por
leitura de código e de contrato, mas **nenhum deles exige correção de código de produto hoje**:
**3** são decisões **documentais** (§5.2, §5.3 e §13.3/§13.10/§19 do R4) e **1** é **test-only**
(aplicação do harness B0.3 em `VerifiesCompanyIsolation`). O diagnóstico aponta ainda **1 defeito de
contrato não listado** (§6, `D05`, higiene de identificadores `CB1-*`). **STOP** para decisão da
Engenharia antes de qualquer correção (§9/§10).

---

## 0. Controle de leitura

### 0.1 Ferramentas de análise — CodeGraph primeiro

- **`codegraph_explore`** foi a **primeira** ação de descoberta, com
  `VerifiesCompanyIsolation ItemConfigurationService ItemCostCodes ItemConfigurationController`, e
  devolveu três informações que mudaram o diagnóstico:
  1. **raio de impacto do trait** `VerifiesCompanyIsolation` → **1 único chamador**
     (`CompanyIsolationHarnessTest`); nenhum teste de módulo o usa. O desvio `D01` não é "um teste
     esquecido": é o harness com **cobertura de uso de 1 arquivo** desde o B0.3;
  2. o **único** ponto do código de produto que menciona `measure_missing` é o **catálogo** de
     códigos (`ItemCostCodes`), com **zero** sítios de emissão — confirma `D03` por ausência
     estrutural, não por `throw` esquecido;
  3. `ItemConfigurationController` e `ItemConfigurationIndexRequest` **já estavam indexados** (são
     arquivos não rastreados, `??`), o que confirma que o índice está atualizado e que a rota de
     índice existe em disco.
- Leitura direta e comandos convencionais foram usados só para **complementar** o que o índice não
  detalha: corpo integral do presenter, do request de índice, do teste HTTP, do trait, do serviço de
  configuração e as seções §4.3/§4.4, §5.2–§5.4, §8.1/§8.2, §8.6, §11.1, §11.3, §13.3, §13.6,
  §13.10 e §19 do R4.

### 0.2 Fontes consultadas

| Fonte | Uso |
| --- | --- |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` (R4) | contrato **obrigatório** |
| `docs/reports/GRAF-COM-B1-F3-CF-03-relatorio.md` | entrega da camada HTTP (alvo do diagnóstico) |
| `docs/reports/GRAF-COM-B1-F3-CF-04-relatorio.md` | verificação independente que originou `D01`–`D04` |
| `backend/app/Modules/Commercial/{Presenters,Controllers,Requests,Services,Support}` | código verificado |
| `backend/tests/Feature/ItemConfigurationHttpTest.php` (1.252 linhas, 20 testes) | prova HTTP existente |
| `backend/tests/Feature/ItemConfigurationServiceTest.php` | prova de serviço e fronteira de fase |
| `backend/tests/Support/VerifiesCompanyIsolation.php` (301 linhas) | harness B0.3 |
| `backend/app/Modules/Permissions/Services/PermissionService.php` | gate `module.permission` |

### 0.3 Marcadores

- **[CONTRATO]** contrato R4 · **[CÓDIGO]** código de produto · **[TESTE]** teste ·
  **[GIT]** estado do repositório · **[FATO]**/**[RECOMENDAÇÃO]** como no R4 · **[DECISÃO]** ponto
  que exige decisão humana.

---

## 1. Pré-condições (§2 da SPEC) — todas atendidas

| Item | Exigido | Medido | Situação |
| --- | --- | --- | --- |
| Branch | `main` | `main` | **OK** |
| HEAD | `bdf903a729d9a468a2a5605cca6a4b36c671fa5f` | `bdf903a729d9a468a2a5605cca6a4b36c671fa5f` | **OK** |
| Index vazio | nenhum arquivo *staged* | `git diff --cached --stat` **0 linhas** | **OK** |
| Working tree preservado | não descartar trabalho de outras frentes | **205** entradas (`190` `??`), inalteradas durante toda a análise | **OK** |

**[GIT]** A única alteração produzida por esta tarefa é o **presente relatório** (`??`, arquivo
novo). Nenhum arquivo de código, teste, migration, dependência ou configuração foi tocado; nenhuma
suíte foi executada (o diagnóstico é estático — ver §11).

---

## 2. `D01` — o harness de isolamento (B0.3) não é usado pelos testes HTTP

### 2.1 Evidência objetiva

| # | Fato | Fonte |
| --- | --- | --- |
| 1 | O trait `VerifiesCompanyIsolation` existe com **6 asserções** + **2 *fixtures*** públicas | `backend/tests/Support/VerifiesCompanyIsolation.php:42-301` |
| 2 | Ele **separa** a invariante 4 em leitura e escrita, em dois métodos | idem `:240` (`assertClientCompanyIdIsNotAuthoritative`) e `:268` (`assertStoreIgnoresClientCompanyId`) |
| 3 | O **único** consumidor é o autoteste do B0 | `CompanyIsolationHarnessTest` (CodeGraph: 1 chamador) |
| 4 | `ItemConfigurationHttpTest` **não** importa nem usa o trait | `grep 'VerifiesCompanyIsolation' backend/tests/Feature/ItemConfigurationHttpTest.php` → **0** ocorrências |
| 5 | §13.6 **prescreve** o método do trait por linha de teste | `GRAF-COM-B1-ARQ-02.md:1985-1990` |
| 6 | §14.2 usa o harness como mitigação do risco `R8` (vazamento entre empresas, impacto **crítico**) | `:2074` |

### 2.2 Medição: o que **já** está provado sem o trait

O `ItemConfigurationHttpTest` prova as invariantes **pelo caminho de produto** (login real → token
Sanctum → `CompanyContext` → `module.permission` → controller → presenter), com asserções próprias:

| Linha de §13.6 | Método prescrito | Prova existente | Veredito |
| --- | --- | --- | --- |
| **T-IS-01** `GET /{id}` de outra empresa ⇒ `404` | `assertForeignRecordIsNotAccessible` | `:471-477` — laço `[$foreignId, 987654]` com `assertNotFound` + `code` + `errors.id`, sobre configuração estrangeira **real** criada por HTTP | **coberto, e mais forte** |
| **T-IS-02** listagem só da empresa | `assertIndexIsScopedToOwnCompany` | `:692-762` — `GET /configurations?company_id={outra}` mantém `meta.total` e os ids canônicos | **coberto na totalidade** (inclui a *query string*) |
| **T-IS-03** `POST` ignora `company_id` | `assertStoreIgnoresClientCompanyId` | `:85` envia `'company_id' => 999999` no **corpo**; `:104-112` prova `company_id` da empresa do token na linha persistida | **coberto no corpo; falta a *query string*** |
| **T-IS-04** item de outra empresa ⇒ `404` | `assertClientCompanyIdIsNotAuthoritative` | `:130-165` — `POST` com item de outra empresa e item inexistente com a **mesma** resposta (`404` + `code` + `errors.catalog_item_id`), nada gravado | **substância coberta; falta o vetor `GET /{id}?company_id=`** |

**[FATO] O incremento real do trait é pequeno e mensurável:** ele acrescenta **exatamente dois
vetores** que o teste atual não exercita — `?company_id=` na *query string* de `POST` (`:278`) e
`?company_id=` em `GET /{id}` de registro alheio (`:258`) — mais o **instrumento único** que F4/F5/F6
vão reutilizar. Fora isso, a substância de T-IS-01…04 **já está provada**, e em dois casos com
asserção **mais específica** que a do trait (o teste existente verifica `code`, `errors.<campo>` e a
**mesma** resposta para id inexistente; o trait compara status e payload).

### 2.3 Compatibilidade técnica do trait com `commercial.configurations` (verificada)

| Dúvida | Verificação | Conclusão |
| --- | --- | --- |
| O gate aceitaria o módulo criado pelo trait? | `PermissionService::hasPermission` (`:546-585`) exige apenas linha em `modules` com `is_active = true` **e** linha de concessão (`findPermissionByModuleId`) | **Sim** — `ensureIsolationModule` cria as duas (`:126-154`, `:96-106`) |
| `is_permissionable` importa? | só é lido em `permissionMatrixModules`/menu (`:521-529`), **não** em `hasPermission` | **Não** para este gate; **sim** para a matriz de perfis |
| O módulo do trait é igual ao provisionado por `M-A`? | o trait não define `level`, `is_permissionable`, `route` (`:146-153`); o helper privado do teste normaliza `level = 3`, `is_permissionable = true`, `route = null` (`:997-1025`) | **Divergência latente**: em base **sem** provisionamento o módulo nasce incompleto para a matriz; em base provisionada `first()` devolve o módulo de `M-A` e nada muda |
| Nomes colidem? | trait: `createIsolationCompany`/`createIsolationActor`/`asIsolationActor`; teste: `createCompany`/`createActor`/`asUser` | **Não colidem** — a adoção é **aditiva**, sem tocar as 20 provas existentes |

### 2.4 Opções

| Opção | O que é | Custo medido | Efeito no contrato |
| --- | --- | --- | --- |
| **A — adotar o trait (recomendada)** | `use VerifiesCompanyIsolation;` no teste HTTP + **1 teste novo** com os 6 métodos | ~60 linhas de teste, **0** linha de produto; nenhuma das 20 provas alterada | **Nenhum** — cumpre §13.6 **literalmente** |
| **B — emendar §13.6** | trocar a coluna "teste" por "asserção equivalente em `ItemConfigurationHttpTest`" | edição documental | **Alteração de contrato** (matriz de aceite) |
| **C — manter como está** | aceitar a prova indireta | 0 | `T-IS-01…04` ficam **sem** o instrumento prescrito; `R8` mitigado por prova não uniforme |

### 2.5 **[DECISÃO] D01 — Engenharia**

A adoção (**opção A**) é **decisão da Engenharia**: é mudança **test-only**, não altera API, não
altera schema e cumpre o contrato **sem emenda**. Emendar §13.6 (**opção B**) é decisão do
**Gerente**, porque a matriz de testes é artefato de aceite.

---

## 3. `D02` — envelope: `measures{}` × campos planos e `attribute_id` × `catalog_item_attribute_id`

### 3.1 Evidência objetiva — campo por campo

**[CONTRATO]** `GRAF-COM-B1-ARQ-02.md:1211-1212` (exemplo de resposta de `POST`/`GET`):

```json
"measures": {"width_m": "0.9000", "height_m": "0.5000", "area_m2": "0.4500"},
"choices": [{"attribute": "Acabamento", "attribute_id": 5, "value": "Laminação fosca", "option_id": 12}]
```

**[CÓDIGO]** `QuoteItemConfigurationPresenter::toArray()` (`:49-65`) e `choice()` (`:188-199`)
devolvem **outra forma**:

| Contrato (R4) | Implementação (CF-03) | Divergência |
| --- | --- | --- |
| `measures: {width_m, height_m, area_m2}` (**objeto**) | `width_m`, `height_m`, `area_m2` **no nível de `data`** (`:53-55`) | **de forma** — os 3 valores existem, em outro nível |
| `choices[].attribute_id` | `choices[].catalog_item_attribute_id` (`:190`) | **de nome** — mesmo valor |
| `choices[].attribute`, `.value`, `.option_id` | presentes (`:191`, `:198`, `:196`) | **sem divergência** |
| — (não listado no contrato) | `choices[].id`, `.value_type`, `.value_type_label`, `.option` | **aditivo** |
| — (não listado no contrato) | `data.archived_at`, `data.updated_at` | **aditivo** |

Contagem: contrato **8** chaves em `data` (`id`, `catalog_item`, `technical_sheet`, `measures`,
`choices`, `status`, `linked_to_quote_item`, `created_at`); implementação **12** (as 8 acima, com
`measures` aberto em 3 e `archived_at`/`updated_at` a mais); `choices[]`: contrato **4**,
implementação **8**. Nenhum campo do contrato **falta** — a divergência é de **agrupamento** e
**nome**, não de conteúdo.

### 3.2 O próprio contrato é internamente inconsistente

| Onde | Grafia | Papel |
| --- | --- | --- |
| §5.3 **request** (`:1189-1190`) | `catalog_item_attribute_id` | nome de campo de **entrada** |
| §5.3 **response** (`:1212`) | `attribute_id` | nome de campo de **saída** |
| §4.x, §7.2 e DDL (`:798`, `:801`, `:913`, `:1663-1668`) | `catalog_item_attribute_id` | nome de **domínio e de coluna** |
| §5.4 `preview` (`:1243`) | `measures: {…, consumption_source}` | **objeto** `measures` — mas com **5** chaves, não 3 |
| §13.5 snapshot (`:1353`) | `measures` | **objeto** — coluna JSON `quote_item_cost_snapshots.measures` (`QuoteItemCostSnapshot.php:54`) |

**[FATO]** O vocabulário `measures{…}` aparece em **três** lugares do contrato (§5.3 resposta, §5.4
preview, §13.5 snapshot) e em **nenhum** deles com o mesmo conteúdo; `attribute_id` aparece **uma**
vez (resposta) contra `catalog_item_attribute_id` em **todos** os demais. Ou seja: **não existe forma
canônica única no R4** — a implementação escolheu a grafia do **request/domínio** e a forma **plana**,
e está consistente consigo mesma.

### 3.3 Impacto de decidir depois (o custo cresce por fase)

| Consumidor | Hoje | Se o envelope mudar | Prazo |
| --- | --- | --- | --- |
| Frontend / B2 | **0** referências a `data.area_m2`/`measures` em `frontend/` | reescrita do cliente de configuração | **ainda não existe** |
| `ItemConfigurationHttpTest` | 9 asserções em 4 blocos (`:96-98`, `:458-459`, `:521-523`, `:573`) + 2 em `choices[]` (`:99-100`) | **9** linhas de teste; **0** para `attribute_id` (nunca asserido) | imediato |
| `ItemConfigurationServiceTest` | 0 (testa o serviço, não o envelope) | 0 | — |
| `preview` (F5, §5.4) | não existe | **duas** formas de `measures` no mesmo produto | F5 |
| `QuoteItemCostSnapshot` (F5) | coluna JSON `measures` já criada | mapeamento `data` → `measures{}` em **um** ponto | F5 |

**[FATO]** O custo de ajustar **hoje** é de **9 asserções + 1 método de presenter** (~15 linhas).
Depois de F5 existirem `preview` e snapshot, o mesmo custo é multiplicado por **três** superfícies
(envelope de configuração, envelope de preview, JSON do snapshot) e passa a exigir coordenação com B2.

### 3.4 Opções

| Opção | O que é | Custo | Efeito |
| --- | --- | --- | --- |
| **A — ratificar a implementação (recomendada)** | R5 corrige o exemplo de §5.3/§5.4 para a forma plana e `catalog_item_attribute_id`; o `preview` de F5 já nasce com a **mesma** forma | **0** linha de código; 2 exemplos de contrato | **1** forma no produto; `measures{}` continua existindo **só** como dado de domínio (snapshot) |
| **B — implementar a forma do contrato** | `measures{}` + `attribute_id` no presenter | ~15 linhas de produto + 9 asserções | cumpre o exemplo, mas cria o **terceiro** nome para o mesmo identificador |
| **C — híbrido** | `measures{}` **e** campos planos (depreciação) | ~20 linhas + 9 asserções | dois caminhos para o mesmo dado — colide com a proibição de duplicidade de representação (§5.1/DA-03) |

### 3.5 **[DECISÃO] D02 — Gerente**

Qualquer das três opções **altera o contrato publicado** (o documento, a saída da API, ou ambos):
é a única das quatro que congela o formato que **B2 e F5 vão consumir**. Recomendação técnica:
**opção A** — ratificar a implementação, porque (i) ela usa o nome de **domínio/coluna**
(`catalog_item_attribute_id`), evitando um segundo nome só de saída; (ii) `measures{}` como objeto de
resposta colidiria com o `measures` de **5 chaves** do `preview` e com o do snapshot; (iii) o
consumidor do envelope **ainda não existe**, então ratificar **hoje** custa **zero** e evita
divergência entre as três superfícies.

---

## 4. `D03` — `configuration.measure_missing` sem emissor (`T-CF-09` não provável na F3)

### 4.1 Evidência objetiva

| # | Fato | Fonte |
| --- | --- | --- |
| 1 | O código existe no **catálogo**, com status `422`, mensagem pt-BR e marcador `{regra}` | `ItemCostCodes.php:61`, `:109`, `:133`, `:153` |
| 2 | **Não existe sítio de emissão** em `backend/app` | `grep -rn 'MEASURE_MISSING' backend/app` → só o catálogo |
| 3 | A ausência é **declarada e justificada** no serviço | `ItemConfigurationService.php:45-50`: “*a geometria só é obrigatória quando uma regra aplicável consome área, e não existe escritor de regras ainda*” |
| 4 | A fronteira de fase é **travada por teste** | `ItemConfigurationServiceTest.php:1053-1100` — as 7 linhas de §8.2 do F4 (`measure_missing` + 6 `rule_*`) vivem no catálogo e **não** são emitidas pelo serviço |
| 5 | §13.3 lista **T-CF-09** como teste da **F3** | `GRAF-COM-B1-ARQ-02.md:1946` |
| 6 | §13.10 conta **9** testes para a F3 | `:2035` |
| 7 | O gate de §19 exige “**T-CF** + testes de permissão” | `:2299` |
| 8 | A regra funcional está em §4.3 e §8.2 | `:821`, `:1531`, `:1802` |

### 4.2 Dependência real da regra (medida)

`measure_missing` é acionado por **uma** classe de efeito, não por "geometria em geral":

| Elemento | Consumidor | Existe hoje? |
| --- | --- | --- |
| efeito **#2** `set_material_consumption` com `consumption_source = 'area'` (§4.4, `:868`) | `QuoteItemMeasureResolver` (**CB1-13**, `:167`) → converte medida em quantidade declarada | **não** (F4/F5) |
| condição `measure_between` sobre `width_m`/`height_m`/`area_m2` | `ItemCostRuleMatcher` (**CB1-11**) | **não** (F4) |
| escritor de regras (`POST/PUT /cost-rules`, CB1-14) | `CostRuleValidator` | **não** (F4) |
| tabela `item_cost_effect_rules` (coluna `consumption_source` `string(10)` nullable) | persistência | **sim** (F2) |

**[FATO]** A regra só é **observável** quando existe regra aplicável consumindo área. Sem escritor de
regras, o `422` é **inatingível pelo caminho de produto**; prová-lo na F3 exigiria **fixture de regra
via model/`DB`** (a tabela já existe) — teste de uma regra que **nenhum endpoint ainda sabe criar**.

### 4.3 Opções

| Opção | O que é | Custo | Efeito no gate |
| --- | --- | --- | --- |
| **A — mover T-CF-09 para o gate da F4 (recomendada)** | R5 emenda §13.3 (sai da F3, entra na F4), §13.10 (F3: 9 → 8; F4: 11 → 12) e §19 (gate da F3 passa a dizer “T-CF-01…08”) | **0** código; **3** pontos de documento | F3 fica **fechável**; a regra é provada **onde nasce** |
| **B — implementar na F3 com fixture de regra** | validação em `ItemConfigurationService` lendo `item_cost_effect_rules` da versão pinada | ~30–40 linhas **de F4** antecipadas + 1 teste; retrabalho quando `ItemCostRuleMatcher` existir | cumpre §13.3 **literalmente**, mas duplica a futura lógica de **aplicabilidade** de regra |
| **C — manter o desvio** | F3 sai sem T-CF-09 | 0 | **gate da F3 não fecha** (§19 exige “T-CF”) |

### 4.4 **[DECISÃO] D03 — Gerente** (com recomendação técnica da Engenharia)

Mover uma linha da matriz de aceite é **emenda de contrato**: **Gerente**. A Engenharia pode (e deve)
**recomendar** a opção A — ela não relaxa verificação alguma: preserva a exigência, apenas a coloca na
fase que tem o **escritor** de regras, e mantém intacta a fronteira já travada por teste
(`ItemConfigurationServiceTest:1053-1100`).

---

## 5. `D04` — `GET /configurations` existe na implementação e **não** em §5.2

### 5.1 Evidência objetiva

| # | Fato | Fonte |
| --- | --- | --- |
| 1 | §5.2 tem **9 linhas** de endpoint (`CB1-08` ×2, `CB1-09`, `CB1-10`, `CB1-11`, `CB1-12`, `CB1-13`, `CB1-14`, `CB1-15`) | `GRAF-COM-B1-ARQ-02.md:1158-1166` |
| 2 | **Nenhuma** delas é `GET /commercial/configurations` (listagem) | idem |
| 3 | A rota existe, está **registrada** com `commercial.configurations,view` e tem request próprio | `ItemConfigurationController` + `Routes` do módulo + `ItemConfigurationIndexRequest` |
| 4 | §13.6 **exige** prova na listagem | `T-IS-02` → `assertIndexIsScopedToOwnCompany` (`:1986`) |
| 5 | O método do trait só funciona com `data[]` + `meta.total` | `VerifiesCompanyIsolation.php:208-234` |
| 6 | §14.2 usa a listagem na mitigação de `R8` (impacto **crítico**) | `:2074` |
| 7 | O contrato **tem** listagem para regras (`CB1-13` `GET /commercial/cost-rules`, `:1164`) e **não** para configurações | assimetria de redação |
| 8 | O teste HTTP da listagem prova isolamento, filtros e paginação | `ItemConfigurationHttpTest:692-762` |

### 5.2 Leitura do desvio

**[FATO]** A rota **não é invenção**: é **consequência obrigatória** de `T-IS-02` + §8.6. Sem uma
listagem não há como provar “a listagem só traz as da empresa”, e o requisito ficaria **não
verificável**. A ausência em §5.2 é, portanto, **lacuna de redação** (a tabela não foi fechada) e não
decisão de escopo — a assimetria com `CB1-13` reforça isso: o contrato prevê listagem para **regras**
(menos sensível) e a omite para **configurações**, justamente a que a matriz manda provar.

### 5.3 Impacto de remover a rota (opção oposta)

| Consequência | Gravidade |
| --- | --- |
| `T-IS-02` fica **impossível** de provar (o método do trait depende de `data[]`/`meta.total`) | **alta** — o gate da F3 depende de T-IS |
| `R8` (vazamento entre empresas) perde uma das provas | **alta** |
| B2 não tem como retomar rascunho por id sem exigir que o cliente guarde o id de um `POST` anterior | **média** |
| A prova de isolamento de **filtros e paginação** desaparece | **média** |

### 5.4 Opções

| Opção | O que é | Custo | Natureza |
| --- | --- | --- | --- |
| **A — ratificar como errata de §5.2 (recomendada)** | acrescentar a linha `GET /commercial/configurations` (`view`, filtros `catalog_item_id`/`status`, `per_page ≤ 100`, `company_id` ignorado) | **1** linha de contrato | **Errata**: `T-IS-02` já a exige; o produto não muda |
| **B — tratar como endpoint novo** | aprovar ampliação de superfície antes de homologar a F3 | 1 linha + aceite formal | **Ampliação** de contrato |
| **C — remover a rota** | apagar rota, request e teste | ~150 linhas removidas + `T-IS-02` sem prova | **Regressão** de aceite |

### 5.5 **[DECISÃO] D04 — Engenharia (errata) ou Gerente (ampliação)**

A Engenharia pode ratificar como **errata** porque o endpoint é **dedutível** de `T-IS-02` e §8.6 —
documentar o que já era exigido. Se o Gerente entender que a superfície aprovada é **exaustiva** por
§5.2, passa a ser **ampliação** e exige aceite formal.

---

## 6. `D05` — achado **não listado**: higiene dos identificadores `CB1-*` no R4

**[CONTRATO]** Contagem por `grep -o 'CB1-[0-9][0-9]'` no R4:

| Observação | Evidência |
| --- | --- |
| `CB1-16` **não existe** — o identificador é pulado | **0** ocorrências |
| `CB1-17` é **citado** (§4.11, `:724`) e **nunca definido** | 1 ocorrência |
| `CB1-13`, `CB1-14` e `CB1-15` estão **duplicados**: designam objeto de domínio em §3 (`:167-169`) **e** endpoint em §5.2 (`:1164-1166`) | 2 ocorrências cada |
| A listagem de configurações **não tem** identificador nenhum | §5.2 / `D04` |

**[FATO]** A tabela de §5.2 usa `CB1-08…CB1-15` como chave, mas esses IDs já designam **classes de
domínio** em §3. Isso **agrava `D04`**: não se trata de "faltou uma linha", e sim de uma numeração
que **não foi fechada** — o mesmo defeito de redação que explica a ausência da listagem.
**[RECOMENDAÇÃO]** corrigir a numeração na mesma revisão que tratar `D02`/`D04` (**errata
documental**, sem impacto em código).

---

## 7. Mapa de classificação das decisões

| ID | Desvio | Natureza real | Decide | Depende de | Bloqueia homologação da F3? |
| --- | --- | --- | --- | --- | --- |
| **D01** | harness B0.3 não aplicado aos testes HTTP | **test-only** | **Engenharia** (adotar) / Gerente (emendar §13.6) | autorização da frente de testes | **Não** — substância de T-IS-01…04 já provada |
| **D02** | `measures{}` × plano; `attribute_id` × `catalog_item_attribute_id` | **contrato** (formato publicado) | **Gerente** | ratificação em R5 | **Sim**, se o R4 for exaustivo; **Não**, se ratificado como está |
| **D03** | `measure_missing` sem emissor / `T-CF-09` na F3 | **contrato** (matriz de aceite) | **Gerente** (com recomendação da Engenharia) | emenda em §13.3/§13.10/§19 | **Sim** enquanto o gate exigir “T-CF” completo |
| **D04** | `GET /configurations` fora de §5.2 | **contrato** (errata dedutível) | **Engenharia** se errata; **Gerente** se ampliação | leitura de §5.2 como exaustiva | **Não** — a rota é exigida por `T-IS-02` |
| **D05** | `CB1-16` inexistente, `CB1-17` órfão, `CB1-13…15` duplicados | **documental** | **Engenharia** (errata) | mesma revisão de `D02`/`D04` | **Não** |

**Resumo:** **0** correções de código de produto são estritamente necessárias agora; **1** decisão é
**test-only** (`D01`); **3** são de **contrato** (`D02`, `D03`, `D04`), sendo **2** delas (`D02`,
`D03`) **exclusivas do Gerente**; **1** é **errata documental** (`D05`).

---

## 8. Impacto no gate de saída da F3 (§19)

| Requisito do gate (§19, `:2299`) | Situação medida | Efeito dos desvios |
| --- | --- | --- |
| **T-CF** (9 testes de §13.10) | **8 de 9** — `T-CF-01…08` cobertos por `ItemConfigurationHttpTest` (20 testes) e pelos testes de serviço | **`D03`** é o único item que impede o fechamento **literal** |
| **testes de permissão** | cobertos (`ItemConfigurationHttpTest:839+` — token obrigatório + `module.permission` por habilidade) | — |
| **`D-B1-07` por migration de provisionamento (mecanismo R-1), não por `CoreModuleSeeder`** | atendido (`M-A`/`M-B` da F3) | — |
| **Isolamento (§8.6/§13.6)** | 4 de 4 invariantes **provadas** por asserção própria; **0** uso do instrumento prescrito | **`D01`** não bloqueia o gate, mas deixa dívida de uniformidade |
| **Superfície de API = §5.2** | 1 endpoint **a mais** | **`D04`** — precisa de errata ou aceite de ampliação |
| **Formato de resposta = §5.3** | 2 divergências (agrupamento e nome) | **`D02`** — precisa de ratificação **antes** de B2/F5 |

**[FATO] Veredito do gate:** a F3 é **fechável** assim que **`D03`** for decidido (única pendência que
toca a matriz de aceite) e **`D02`/`D04`** forem **ratificados** (não alteram código). **`D01`** e
**`D05`** podem ser tratados em paralelo, sem reter homologação.

---

## 9. Correções estritamente necessárias (ordem recomendada, **não executadas**)

| # | Item | Arquivo | Custo | Pré-requisito | Executa |
| --- | --- | --- | --- | --- | --- |
| 1 | **Errata `D04`+`D05`** — linha `GET /commercial/configurations` em §5.2 e fechamento da numeração `CB1-*` | `docs/reports/GRAF-COM-B1-ARQ-02.md` | 3–6 linhas | aceite de `D04` (§5.5) | Engenharia (**R5** do documento) |
| 2 | **Errata `D03`** — mover `T-CF-09` para F4 em §13.3/§13.10/§19 | idem | 3 pontos | aceite de `D03` (§4.4) | Gerente aprova; Engenharia aplica |
| 3 | **`D02`** — ratificar forma plana + `catalog_item_attribute_id` (opção A) **ou** emendar o presenter (opção B) | contrato §5.3/§5.4 **ou** `QuoteItemConfigurationPresenter.php` | A: 2 exemplos; B: ~15 linhas + 9 asserções | decisão do Gerente | **Gerente** |
| 4 | **`D01`** — adotar `VerifiesCompanyIsolation` no teste HTTP (teste novo, sem tocar os 20 existentes) | `backend/tests/Feature/ItemConfigurationHttpTest.php` | ~60 linhas de teste | autorização test-only | Engenharia |
| 5 | **`D02`-adendo (F5)** — fixar **uma** forma de `measures` antes de `preview`/snapshot | contrato §5.4/§13.5 | — | item 3 decidido | F5 |

**[FATO]** Nenhum item exige **migration**, alteração de schema, dependência nova ou alteração de
`frontend/`. Os itens 1–3 e 5 são **documentais**; o item 4 é **test-only**.

---

## 10. Próxima tarefa recomendada

| Prioridade | Tarefa | Objetivo | Destrava |
| --- | --- | --- | --- |
| **1** | **`GRAF-COM-B1-R5`** — revisão documental do contrato (errata `D04`/`D05`, mover `D03`, ratificar `D02`) | fechar a F3 **sem** tocar código de produto e congelar o envelope antes de B2/F5 | homologação da F3 e início de B2 |
| **2** | **`GRAF-COM-B1-F3-CF-05`** — dívida de teste: adotar o harness B0.3 no teste HTTP (+2 vetores de `company_id` na *query string*) | cumprir §13.6 literalmente e uniformizar o instrumento para F4/F5/F6 | nada (paralelizável) |
| 3 | **`F4`** — regras declarativas + núcleo de hash | implementar `CostRuleValidator`/`ItemCostRuleMatcher` — onde `T-CF-09` (`measure_missing`) passa a ser provável **pelo caminho de produto** | depende de `D03` decidido |

**[RECOMENDAÇÃO] Não iniciar B2 antes de `D02`.** É a única decisão que muda o **formato** consumido
por tela; hoje o custo é de **9 asserções**, depois de B2 passa a ser contrato com cliente.

---

## 11. Confirmações de escopo (o que **não** foi feito)

| Item | Verificação |
| --- | --- |
| Código de produto alterado | **nenhum** — presenter, controller, requests, serviços e rotas intactos |
| Testes alterados | **nenhum** |
| Migration criada/executada | **nenhuma** |
| Seeder, dependência, `composer.json`/`package.json` | **intocados** |
| `frontend/` | **intocado** |
| Suíte executada | **nenhuma** — diagnóstico **estático** (nenhum arquivo executável mudou; não havia o que regredir) |
| Banco `dev` consultado | **não** |
| Commit / push / deploy / build | **não** |
| Artefato produzido | **este relatório** (`??`, único item novo da árvore) |

**Por que nenhuma suíte foi executada:** a tarefa é de **diagnóstico** e não produziu alteração
executável. Rodar a suíte aqui mediria o estado herdado (205 entradas não commitadas de outras
frentes), não o desvio em análise — o custo e o ruído não se justificam para decisões **documentais**.
A primeira execução relevante ocorre na tarefa recomendada nº 2 do §10.

---

## 12. Pendências registradas

| ID | Pendência | Situação |
| --- | --- | --- |
| **CF04A-P01** | `D01` — autorização para teste adicional com o harness B0.3 | **aberta** (§2.5) |
| **CF04A-P02** | `D02` — ratificar envelope plano **ou** emendar o presenter | **aberta** — decisão do **Gerente** (§3.5) |
| **CF04A-P03** | `D03` — mover `T-CF-09` para o gate da F4 | **aberta** — decisão do **Gerente** (§4.4) |
| **CF04A-P04** | `D04` — errata de §5.2 (errata × ampliação) | **aberta** (§5.5) |
| **CF04A-P05** | `D05` — fechar numeração `CB1-*` (`CB1-16` ausente, `CB1-17` órfão, `CB1-13…15` duplicados) | **aberta** (§6) |
| **CF04A-P06** | `preview` (§5.4) e snapshot (§13.5) usam `measures{}` com conteúdo **diferente** entre si; fixar **uma** forma antes de F5 | **aberta** (herdada de §3.2) |
| **CF04A-P07** | `VerifiesCompanyIsolation::ensureIsolationModule` cria módulo **sem** `level`/`is_permissionable`/`route`, divergente do provisionamento `M-A` quando a base não está migrada | **observação** (não bloqueia: `hasPermission` só exige módulo + concessão) |

---

**Fim do diagnóstico.** Veredito: **CONCLUÍDO (DIAGNÓSTICO) — STOP para decisão da Engenharia.**
Nenhum código de produto, teste, migration, dependência ou arquivo de `frontend/` foi alterado;
nenhuma suíte executada; sem commit, push, deploy ou build.

