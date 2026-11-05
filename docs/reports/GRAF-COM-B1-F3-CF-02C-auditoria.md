# GRAF-COM-B1-F3-CF-02C — Auditoria técnica read-only do núcleo de configuração de item (F3-CF-02B)

| Campo | Valor |
| --- | --- |
| **SPEC de origem** | `GRAF-COM-B1-F3-CF-02C` — auditoria técnica independente, **somente leitura**, do entregável da fase **F3-CF-02B** |
| **Objeto auditado** | `ItemConfigurationService` (L2, configuração de item) + apoio `ItemCostCodes` e `ItemConfigurationException` + `ItemConfigurationServiceTest` |
| **Contrato de referência** | `docs/reports/GRAF-COM-B1-ARQ-02.md` **R4** (§5.3, §5.5, §8.2 linhas 1–16, §8.6, §11.1, §11.2, §9.2) e decisões `D-B1-08`/`D-B1-09` |
| **Relatório auditado** | `docs/reports/GRAF-COM-B1-F3-CF-02B-relatorio.md` (R0, veredito CONCLUÍDO) |
| **Data da auditoria** | 5 de novembro de 2026 |
| **Natureza** | **Read-only**. Nenhum arquivo de `backend/`, `frontend/`, migration, dependência ou configuração foi criado, alterado ou removido. O **único** arquivo produzido é este relatório |
| **Ambiente de prova** | container `gpros_grafica_dev_backend` (PHP 8.3.33, PHPUnit 11.5.55), banco de **testes**; sonda PHP executada por `stdin`, sem conexão a banco |
| **Arquivo autorizado** | `docs/reports/GRAF-COM-B1-F3-CF-02C-auditoria.md` (**este**) |

---

## 0. Método (o que foi feito, e com que ferramenta)

| Passo | Instrumento | Objetivo |
| --- | --- | --- |
| 1 | `codegraph_explore` + leitura direta | mapa do núcleo (`ItemConfigurationService`, `ItemCostCodes`, `ItemConfigurationException`, models `QuoteItemConfiguration`/`QuoteItemConfigurationChoice`) e dos chamadores |
| 2 | leitura integral de `ItemConfigurationService.php` (746 linhas) | conferência linha a linha contra §5.3/§5.5/§8.2/§8.6 |
| 3 | `git status --porcelain` / `-uall`, `git log`, `git diff --stat` | estado de versionamento da entrega e do contrato |
| 4 | leitura das **5** evidências `.txt` da fase | conferência numérica dos resultados declarados |
| 5 | **sonda PHP read-only** (arquivo temporário **fora** do repositório, executado por `stdin`) | provar o comportamento real de `choiceRow()` para `value_number` **sem** gravar nada e **sem** depender do relato do autor |
| 6 | `grep` de contagem (locks, transações, códigos) | base das afirmações sobre concorrência e vocabulário de códigos |

**[FATO]** A sonda do passo 5 invoca por reflexão o método **privado** `choiceRow()` do serviço **de produção**, dentro do container, com `bootstrap` de console carregado (facades e *translator* disponíveis) e **sem** abrir conexão de banco: nenhum `save`, nenhum `insert`, nenhuma transação. Ela existe porque a auditoria **não** aceita como prova o texto do relatório do autor quando o fato é observável.

**[FATO]** Nada foi executado contra a suíte oficial nesta rodada: o objeto é auditar a entrega, não reexecutá-la como se fosse minha. Os números de suíte citados são **os das evidências versionadas**, e a divergência entre eles e o relatório foi conferida item a item (§7.1).

**[FATO — prova de que a auditoria não tocou em código]** Os `mtime` do repositório contam a história sem depender da minha palavra: `ItemConfigurationService.php` **15:02:58**, `ItemConfigurationServiceTest.php` **15:02:03**, as 5 evidências **15:06:25-15:06:30**, o relatório R0 **15:07:43** — todos **anteriores** à sonda desta auditoria (`/tmp/f3cf02c_probe.php`, **15:18:43**) e a este relatório (**15:23:35**). Nenhum arquivo sob `backend/` foi gravado depois de 15:02:58. A sonda nasceu e morreu em `/tmp`, fora da árvore versionada.

---

## 1. Sumário executivo

| Dimensão | Resultado |
| --- | --- |
| Conformidade com §8.2 | **9 de 9** linhas aplicáveis à fase implementadas com `code`, HTTP e âncora corretos (1–6, 8, 9, 16). Linhas 7 e 10–15 são de **F4/F6/F7** por declaração explícita e estão travadas por teste |
| Ciclo de vida (§5.5) | `create`/`update`/`archive` corretos; `draft → ready` fora de escopo e **documentado** no código e no teste. Divergência adiante em **A05** |
| Isolamento (§8.6) | **Sólido**: toda leitura e escrita filtra empresa; `company_id` do cliente é ignorado; **7** controles negativos provam cada filtro no ponto em que ele é o único responsável |
| Atomicidade | `DB::transaction` nas três escritas, **com** prova de rollback no cenário 12 (escolhas não são apagadas quando a validação falha) |
| Concorrência | **Não há** trava (`lockForUpdate`/`sharedLock`) no serviço nem no módulo; `DB::transaction` **não** é segurança de concorrência — **A04** |
| Integridade dos valores de escolha | **Dois defeitos reais**, ambos em `value_number`: `1e5` derruba a requisição com `ValueError` (**HTTP 500**, **A01**) e `0.12345` é **truncado em silêncio** para `0.1234` (**A02**) — o oposto do invariante que o próprio `measure()` documenta |
| Auditoria | **3** eventos; `before`/`after` no `update` e no `archive`; `null` como `before` no `create`; sem `company_id` no payload; `origin` herdando o padrão `api` (B0.1) |
| Teste | **18 cenários / 416 asserções** verdes + **7** controles negativos com restauração provada por `diff` vazio. Lacunas: A01, A02 e A04 **sem** caso |
| Estado Git | HEAD `cfd65d2`; **10** arquivos desta fase (4 PHP + relatório + 5 evidências); o contrato que autoriza a linha 16 do §8.2 (**ARQ-02 R4**) está **modificado e não commitado** — **A07** |
| Veredito | **APROVADO COM RESSALVAS** — condicionado às ações de §10 |

**[INFERÊNCIA]** A entrega é tecnicamente superior à média do repositório no que foi executado: vocabulário de códigos fechado e travado por teste, isolamento provado por mutação em 3 pontos distintos e rollback testado. As ressalvas **não** são de método — são de **entrada numérica** (A01/A02), de **concorrência** (A04) e de **governança documental** (A07), três frentes que o relatório R0 não cobriu.

---

## 2. A1 — Conformidade com o contrato (ARQ-02 R4)

### 2.1 Catálogo de erros de L2 (§8.2 e §11.1)

**[FATO]** `ItemCostCodes` tem **exatamente 16** constantes de código (`ItemCostCodes.php`, 214 linhas), coincidindo com as 16 linhas de §8.2/§11.1; o cenário 18 (`ItemConfigurationServiceTest.php:1054`, `:1077`) trava esse número por asserção dupla (contagem de `codes()` **e** contagem de constantes por reflexão), impedindo que a classe abra uma 17ª em silêncio.

| §8.2 | Situação | HTTP | Código | Implementação | Resultado |
| --- | --- | --- | --- | --- | --- |
| 1 | item inexistente / de outra empresa | 404 | `configuration.item_not_found` | `:341-349` (`forCompany` + `is_numeric`) | **conforme** |
| 2 | item sem versão ativa | 422 | `configuration.item_without_active_version` | `:382-387` | **conforme** |
| 3 | atributo obrigatório sem escolha | 422 | `configuration.required_choice_missing` | `:460-468` | **conforme** |
| 4 | valor incompatível com `value_type` | 422 | `configuration.choice_type_mismatch` | `:611-618` (6 pontos de uso) | **conforme**, com os defeitos A01/A02 na conversão numérica |
| 5 | opção não pertence ao atributo | 422 | `configuration.choice_foreign_option` | `:544-552` | **conforme** |
| 6 | atributo não pertence ao item | 422 | `configuration.choice_foreign_attribute` | `:439-446` | **conforme** |
| 7 | geometria necessária e medida ausente/zero | 422 | `configuration.measure_missing` | constante existe, **sem emissor** | **fora de escopo declarado** (F4) |
| 8 | configuração de outra empresa | 404 | `configuration.not_found` | `:161-170` | **conforme** |
| 9 | configuração vinculada a orçamento | 409 | `configuration.locked` | `:728-736`, usado em `:301` | **conforme** |
| 10–15 | seis erros de `CostRuleValidator` | 422/409 | `configuration.rule_*` | constantes existem, **sem emissor** | **fora de escopo declarado** (F6/F7) |
| 16 | item com 2+ fichas com versão ativa (**R4**) | 422 | `configuration.item_multiple_active_versions` | `:389-394` | **conforme** (aditivo da R4, coberto pelo cenário 5) |

**[FATO]** As sete constantes sem emissor **não** são código morto acidental: `ItemCostCodes` é `final` e o cenário 18 lê o **código-fonte** do serviço para provar que ele não emite `measure_missing` nem `rule_*`. É a fronteira de fase transformada em asserção — o inverso do padrão usual (constante nova criada fora de hora).

### 2.2 Regras de escrita (§5.3, §5.5, D-B1-08, D-B1-09)

| Regra | Exigência | Implementação | Resultado |
| --- | --- | --- | --- |
| Empresa vem do contexto | `company_id` do cliente **ignorado** | `create` fixa `:121`; `update` monta `$attributes` sem `company_id` (`:239-247`) | **conforme**: cenário 13 envia `company_id` alheio e prova que a linha original não muda e que **nenhuma** linha nasce na outra empresa (`:759-772`) |
| Versão pinada na criação | nunca trocada depois | `update` não escreve `technical_sheet_version_id` | **conforme**: cenário 13 (`:749-753`) |
| Item ativo só na criação | §5.3 | `resolveItem(..., requireActive: true)` em `create`, `false` em `update` (`:252`, `:341-355`) | **conforme**, com a decisão registrada no docblock `:332-334` |
| `status` do cliente ignorado | §5.3 | `create` grava `STATUS_DRAFT` fixo; `update` não aceita `status` | **conforme**: cenário 13 envia `status: ready` e o registro continua `draft` (`:754`) |
| Imutável após vínculo com orçamento | 409 `configuration.locked` | `assertNotLocked` **antes** de qualquer escrita em `update` (`:232`) e `archive` (`:301`) | **conforme**, com prova de linha intacta (cenário 14) |
| Sem coluna monetária em L2 | §5.5 | nenhuma coluna de custo na migration `2026_11_05_120000_*` | **conforme** |
| Escala 4 sem arredondamento | D-B1-08 | `measure()` `:648-667` (regex + `bccomp` + `bcadd`) | **conforme para medidas**; **violada para `value_number`** — A02 |

**[RECOMENDAÇÃO]** Nenhuma das linhas acima precisa mudar. O que precisa mudar está em §4 (A01/A02) e §10.

---

## 3. A2 — Isolamento multiempresa: filtro essencial × redundante

**[FATO]** O serviço tem **9** pontos de escopo por empresa. Abaixo, cada um classificado por **poder de prova** (o filtro é o único responsável pela resposta correta?), não por presença:

| # | Ponto | `file:line` | Classificação | Prova |
| --- | --- | --- | --- | --- |
| 1 | `find()` — configuração | `:163-166` `forCompany` | **essencial** | NC-1: removido, falham `test_find_treats_configuration_of_another_company_as_not_found` e `test_archive_is_terminal_and_isolation_holds_on_write` |
| 2 | `paginate()` — lista | `:187-188` `forCompany` | **essencial** | NC-1 e cenário 11 (zero linhas para `catalog_item_id` alheio) |
| 3 | `create()` — item | `:341-344` `forCompany` | **essencial** | cenário 3 (`item` de outra empresa = `item_not_found`) |
| 4 | `resolveActiveVersion()` — versão | `:374` `company_id` + `whereHas('sheet')` `:377` | **essencial** | sem o par, versão de outra empresa com o mesmo `catalog_item_id` seria elegível |
| 5 | `resolveChoices()` — atributos | `:424` `company_id` + `:425` `catalog_item_id` | **redundante porém correta** (defesa em profundidade) | NC-7 mostra que o filtro com poder de prova é `catalog_item_id`; o relatório R0 `:295` reconhece que mutar `company_id` aqui não derruba teste — **e está certo**: o atributo alheio já é inalcançável pelo item resolvido |
| 6 | `optionsByAttribute()` — opções | `:488` `company_id` | **essencial** | NC-6: removido, falha `test_create_fails_when_option_does_not_belong_to_attribute` |
| 7 | `update()` — `DELETE` das escolhas | `:260` `company_id` | **redundante e inofensiva** | o `quote_item_configuration_id` em `:261` já é linha escopada por #1; o filtro extra custa um predicado em índice `(company_id, catalog_item_attribute_id)` |
| 8 | `choiceRow()` — linha persistida | `:523` `'company_id' => $companyId` | **essencial** (denormalização) | cenário 16 prova que escrita com empresa alheia é 404 e não toca a linha do outro tenant |
| 9 | `archive()` | via `find()` (#1) | **essencial** | cenário 16 |

**[INFERÊNCIA]** O padrão é o correto para este domínio: **essencial na fronteira** (configuração, item, versão, opção) e **defesa em profundidade** nas consultas internas que já dependem de um id escopado. Diferente do que às vezes se escreve, repetir `where('company_id')` **não** é ruído: é o que mantém o custo da falha em "resposta errada" e não em "vazamento entre tenants" quando alguém refatorar a consulta de cima.

**[FATO]** Não há uso de `withoutGlobalScopes`, `withTrashed`, `DB::raw` com interpolação nem `orderByRaw` — nenhuma construção que contorne escopo. `BelongsToCompany` (B0) continua **não** usado por nenhum model (fato pré-existente, **B0-P03**), o que aqui é irrelevante porque o escopo é explícito em cada consulta.

**[RECOMENDAÇÃO]** Manter os filtros redundantes de #5 e #7. Se um dia se quiser enxugar, que seja por `BelongsToCompany` com escopo global — nunca removendo o `where` sem substituí-lo.

---

## 4. A3 — Atomicidade, concorrência e o mito do `DB::transaction`

### 4.1 Atomicidade: presente e provada

| Operação | Transação | O que está dentro | Prova de rollback |
| --- | --- | --- | --- |
| `create` | `:114` | insert da configuração + N inserts de escolha + auditoria | validação ocorre **antes** de qualquer insert (`:118-128`) |
| `update` | `:231` | update da configuração + `DELETE` das escolhas + reinserção + auditoria | **cenário 12**: `choices: []` derruba com `required_choice_missing` e o teste prova que as **2** escolhas continuam lá (`:701-718`) — único caso em que o `delete` acontece antes da falha, e justamente o que valida a transação |
| `archive` | `:298` | update de estado + auditoria | guardas falham antes da escrita (`:301-302`) |

**[FATO]** A ordem interna é a correta: `assertNotLocked` → `assertDraft` → `resolveChoices` **antes** do `DELETE` (`:232-262`). Se o autor tivesse feito "apaga tudo e recria" sem resolver antes, o `DELETE` deixaria a configuração sem escolhas quando a validação falhasse; o cenário 12 existe exatamente para isso.

### 4.2 Concorrência: **não** há garantia

**[FATO]** `grep -rn 'lockForUpdate\|sharedLock' backend/app` retorna **3** ocorrências, **todas** em `TechnicalSheets/Services/TechnicalSheetService.php` (`:485`, `:731`, `:921`). Em `ItemConfigurationService` e em todo o módulo Comercial: **zero**.

**[INFERÊNCIA]** `DB::transaction` garante **atomicidade** (tudo ou nada) e isolamento no nível do banco, mas **não** serializa duas requisições concorrentes que leem o mesmo estado antes de escrever. Janelas concretas deste serviço:

| Janela | Intercalação | Efeito observável |
| --- | --- | --- |
| Dois `archive` simultâneos | A lê `draft`; B lê `draft`; A grava `archived`; B grava `archived` | **2** linhas de auditoria, a segunda com `before.status = draft` **falso**. Nenhum dano de dado; a trilha passa a mentir |
| `update` + `archive` simultâneos | A troca escolhas; B arquiva | `archived` **com** as escolhas novas; auditorias coerentes entre si, ordem não determinística |
| Dois `update` simultâneos com `choices` | ambos `DELETE`; ambos `INSERT` | um dos dois pode receber **violação de unicidade** em `quote_item_configuration_choices_config_attribute_unique` (`2026_11_05_120100_*:68-71`) e devolver **500** em vez de resposta de domínio |

**[RECOMENDAÇÃO — A04]** Duas saídas, ambas de baixo custo, **nenhuma** obrigatória para o veredito:
1. **Trava pessimista**: `QuoteItemConfiguration::query()->forCompany($companyId)->lockForUpdate()->find($id)` como **primeira** instrução dentro da transação de `update`/`archive`, eliminando as três janelas; ou
2. **Aceite formal de risco** com o argumento correto: a configuração é rascunho de trabalho de **um** usuário, a colisão exige duplo clique/retry e o pior desfecho é auditoria com `before` repetido (a violação de unicidade, se ocorrer, é 500 e **não** corrompe dado).

**[FATO]** O aceitável seria não deixar a distinção implícita: `DB::transaction` **não** é segurança de concorrência. Esta auditoria a registra porque é o primeiro mal-entendido de quem lê o código depois.

---

## 5. A4 — Validação de entrada e integridade dos valores

### 5.1 Matriz por `value_type` (`choiceRow()`, `:515-604`)

| `value_type` | Regra implementada | Rejeita o quê | Lacuna |
| --- | --- | --- | --- |
| `single_select` | `option_id` **ou** `catalog_attribute_option_id`, numérico, presente no mapa de opções **do atributo e da empresa** (`:534-556`) | opção inexistente/de outro atributo/de outra empresa → `choice_foreign_option`; sem id → `choice_type_mismatch` (`:540-542`) | — |
| `text` | `is_string` + `trim !== ''` (`:558-567`) | não-string e vazio → `choice_type_mismatch` | truncamento silencioso em 255 (`:565`) — **A03** |
| `number` | `is_int` ou string `is_numeric` (`:574`) + `bcadd(..., 4)` (`:578`) + limite de 16 caracteres (`:581-583`) | `'quatro'` → `choice_type_mismatch`; inteiro com 12+ dígitos → `choice_type_mismatch` | **notação exponencial → 500** (**A01**) e **truncamento silencioso acima de 4 casas** (**A02**) |
| `boolean` | `is_bool` estrito (`:589-596`) | `'true'`, `1`, `'1'` → `choice_type_mismatch` | — |
| fora do vocabulário | cai no `throw` final (`:601-603`) | qualquer `value_type` desconhecido | — |

**[FATO]** As invariantes estruturais estão garantidas na **única barreira existente**: o schema **não** tem `CHECK` de exclusividade das quatro colunas de valor (`:505`, comentário do autor registrando `NUL-06`), então "exatamente uma coluna preenchida" depende integralmente deste `switch`. Não há `updateOrCreate` nem `fill()` com payload de escolha — a linha é montada campo a campo (`:522-529`), com as outras três em `null`. É a decisão certa.

### 5.2 A01 — `value_number` com notação exponencial derruba a requisição (HTTP 500)

**[FATO — reproduzido por sonda]** `'1e5'`, `'1E5'` e `'1e-3'` passam em `is_numeric()` (`:574`) e chegam a `bcadd(trim((string) $value), '0', 4)` (`:578`), que **rejeita expoente** com `ValueError: bcadd(): Argument #1 ($num1) is not well-formed`. Transcrito da execução:

```
'4.5'        => GRAVOU  value_number='4.5000'
'0.12345'    => GRAVOU  value_number='0.1234'
'quatro'     => ItemConfigurationException: Valor incompatível com o tipo do atributo Cores.
'1e5'        => ValueError: bcadd(): Argument #1 ($num1) is not well-formed
'1E5'        => ValueError: bcadd(): Argument #1 ($num1) is not well-formed
'1e-3'       => ValueError: bcadd(): Argument #1 ($num1) is not well-formed
' 12 '       => GRAVOU  value_number='12.0000'
'+7'         => GRAVOU  value_number='7.0000'
'5.'         => GRAVOU  value_number='5.0000'
```

**[FATO]** `ValueError` **não** é `ItemConfigurationException` nem `ValidationException`: nenhum *handler* de domínio o captura, logo o desfecho é o **500 genérico** do framework (com *stack trace* exposta quando `APP_DEBUG=true`, como no desenvolvimento). Não é hipótese de laboratório: `JSON.stringify` de um número em JavaScript produz exatamente essa forma para magnitudes `< 1e-6` (`1e-7`) e, em fluxos que enviam número como *string* (a convenção do produto para decimal, `:572-573`), a forma chega literal.

**[INFERÊNCIA]** Severidade **Alta**, não por corrupção de dado (não grava nada), mas por três motivos somados: (i) é **entrada de usuário**, não estado interno; (ii) é **500** onde o contrato manda `422 configuration.choice_type_mismatch` — o erro certo já existe e está a uma linha de distância; (iii) nenhum dos **18** cenários cobre isso, então o defeito atravessaria a fase de controllers sem ser notado.

**[RECOMENDAÇÃO]** Correção mínima (na fase seguinte — **esta auditoria não altera código**): validar a forma **antes** do `bcadd`, com o rigor que `measure()` já tem.

```php
if (! is_int($value) && (! is_string($value) || preg_match('/^-?\d{1,11}(\.\d{1,4})?$/', trim($value)) !== 1)) {
    throw $this->typeMismatch($index, $name);   // 422 configuration.choice_type_mismatch
}
$normalized = bcadd(trim((string) $value), '0', 4);
```

Com isso o limite de `decimal(15,4)` (`:580-583`) é verificado **antes** da conversão e o guard de 16 caracteres vira redundância inofensiva. Exige cenário novo em `ItemConfigurationServiceTest`.

### 5.3 A02 — `value_number` acima de 4 casas é **truncado em silêncio**

**[FATO — reproduzido por sonda]** `'0.12345'` é gravado como `'0.1234'` (§5.2). `bcadd($n, '0', 4)` **trunca em direção a zero**, sem arredondar: `0.12399` → `0.1239`, `9.99999` → `9.9999`.

**[FATO — contradição interna da própria classe]** O docblock de `measure()` (`:639-642`) declara, com essas palavras, por que isso é proibido:

> `float` é recusado porque não permite distinguir 4 de 5 casas — aceitá-lo arredondaria `0.12345` para `0.1235` em silêncio, que é exatamente o que a escala 4 proíbe.

`measure()` **cumpre** a regra (regex `^\d{1,6}(\.\d{1,4})?$` + `422`, `:656-664`). `choiceRow()` **viola** a mesma regra no mesmo arquivo (`:578`), com o agravante de **truncar** em vez de arredondar — desvio **maior** do que o que o próprio autor classificou como inaceitável.

**[INFERÊNCIA]** Severidade **Alta**: perda silenciosa de informação em dado de configuração comercial (o valor numérico de um atributo pode virar parâmetro de custo nas fases seguintes). O usuário não recebe aviso, o log não registra e a diferença entre o digitado e o salvo é invisível na resposta, que devolve a forma normalizada `x.xxxx` já com o quinto decimal perdido.

**[RECOMENDAÇÃO]** Corrigir junto com A01 — a validação de forma resolve os dois casos com o mesmo predicado — e cobrir com cenário próprio: `0.12345` deve responder `422`, não gravar `0.1234`. Se o produto decidir **aceitar** 5 casas com **arredondamento explícito**, isso é decisão de contrato (§8.2/`D-B1-08`) e exige linha nova na ARQ-02 — nunca comportamento implícito do `bcadd`.

### 5.4 A03 — `value_text` truncado em 255 sem aviso (observação)

**[FATO]** `:565` faz `mb_substr(trim($value), 0, 255)`. Um texto de 300 caracteres é **cortado** e gravado sem erro, embora `value_text` seja `varchar(255)` (`2026_11_05_120100_*:62`) e o corte evite um erro de banco.

**[INFERÊNCIA]** Severidade **Baixa**, classificação **observação**, não defeito: (i) o limite é da coluna, não regra de negócio; (ii) truncar aqui é preferível a estourar 500; (iii) o corte é estável e determinístico. O que falta é **declarar**: a camada 1 (`*Request`, fase de controllers) deve trazer `max:255` para responder `422` antes de o serviço truncar — e aí o `mb_substr` passa a ser rede de segurança, não a única regra.

---

## 6. A5 — Auditoria e rastreabilidade

| Aspecto | Implementação | Avaliação |
| --- | --- | --- |
| Eventos | `quote_item_configuration.created` / `.updated` / `.archived` (`:61-65`), um por operação | **conforme**: 3 eventos nomeados, nenhum evento genérico |
| `before`/`after` | `update` `:237` → `:277`; `archive` `:304` → `:322`; `create` com `before = null` | **conforme**: permite reconstruir a transição |
| Conteúdo do payload | `auditPayload()` `:700-720`: ids, medidas, estado e escolhas; **sem** `company_id` (redundante com a coluna do log) e sem dado de outro tenant | **conforme** e coerente com §8.4 |
| `origin` (B0.1) | chamada de 8 argumentos posicionais → `origin` assume `AuditLogService::ORIGIN_API` | **conforme**: é request HTTP, não agente |
| Autor | `created_by`/`updated_by` gravados explicitamente (`:121`, `:239`, `:309`); `updated_by` assertado no cenário 16 (`:908`) | **conforme** |
| `TracksUserAudit` | o serviço **não** usa o *trait* (preenche os campos) | **aceitável**: divergência de convenção, não de efeito |
| Auditoria dentro da transação | sim, nas três operações | **conforme**: não existe escrita sem trilha |

**[FATO]** A auditoria é a parte **mais bem resolvida** da entrega: o payload não vaza `company_id` nem nome de empresa, e o teste do `archive` verifica `before.status = draft` e `after.status = archived` (`:922-927`), não apenas "existe uma linha".

---

## 7. A6 — Testes, evidências e controles negativos

### 7.1 Números conferidos nas evidências versionadas

| Evidência | Conteúdo | Números |
| --- | --- | --- |
| `f3cf02b-testes-direcionados.txt` | `--testdox` das **18** linhas + `OK (18 tests, 416 assertions)` | **18 / 416**, PHP 8.3.33, PHPUnit 11.5.55 |
| `f3cf02b-suites.txt` | `run-suites.sh suites` | unit **31/409**, feature **267/4492**, full **298/4901**, `steps_failed=0 suite_exit=0` |
| `f3cf02b-controle-negativo.txt` | NC-1…NC-7 com o teste que falhou e `restauracao: OK (diff vazio)` | **7** NCs, estado final **18/416** |
| `f3cf02b-lint.txt` | `php -l` nos 4 arquivos PHP | **4** “No syntax errors detected” |
| `f3cf02b-varredura-codigos.txt` | catálogo × emissão | **16** constantes, **9** usos no serviço, **0** códigos de §11.2 |

**[FATO]** Os números do relatório R0 (`:239`, `:247-249`) coincidem **exatamente** com as cinco evidências: `416`, `31/409`, `267/4492`, `298/4901`. Não há divergência entre a prosa e o versionado — o defeito mais comum em entregas deste tipo está ausente aqui.

### 7.2 Controles negativos: o que cada um prova

| NC | Mutação | Prova |
| --- | --- | --- |
| NC-1 | `forCompany` removido de `find` | **2** falhas → isolamento de leitura/escrita de configuração |
| NC-2 | *clamp* de `per_page` removido | **1** falha → `MAX_PER_PAGE` é efetivo, não decorativo |
| NC-3 | `linked_to_quote_item` ignorado | **1** falha → a trava por orçamento é a guarda, não o `status` |
| NC-4 | guarda de `draft` desativada | **2** falhas → o ciclo de vida é efetivo |
| NC-5 | escala 4 alargada para 6 casas | **1** falha → `D-B1-08` é efetivo nas medidas |
| NC-6 | `company_id` removido de `optionsByAttribute` | **1** falha → opção de outra empresa é barrada pelo filtro de empresa |
| NC-7 | `catalog_item_id` removido da consulta de atributos | **1** falha → o vínculo atributo↔item é a guarda real |

**[FATO]** Sete NCs, todos com **restauração provada por `diff` vazio** e estado final verde — protocolo correto, incluindo o aprendizado de registrar o **log de falha antes** de restaurar (defeito **D-2** da entrega de 04-nov).

### 7.3 Lacunas de cobertura (nenhuma coberta pelos 18 cenários)

| Lacuna | Por que importa | Achado |
| --- | --- | --- |
| `value_number` com expoente | defeito real de 500 (§5.2) | **A01** |
| `value_number` com 5 casas | perda silenciosa (§5.3) | **A02** |
| `value_number` no limite de `decimal(15,4)` (`99999999999.9999`) | o guard `> 16` é a única barreira | observação de teste |
| Concorrência (`update`/`archive` simultâneos) | janelas de §4.2 | **A04** |
| `status` inválido no filtro de `paginate` | lista vazia silenciosa | **P07** do R0, confirmado |
| Cenário 18 prova a fronteira F4/F7 por **texto** do fonte | contornável por acesso dinâmico à constante | **A06** |

**[RECOMENDAÇÃO]** Prioridade: A01/A02 (defeitos) → A04 (trava ou aceite) → A06 (fronteira por reflexão em vez de texto).

---

## 8. A7 — Estado Git e higiene da entrega

| Fato | Evidência |
| --- | --- |
| Branch e HEAD | `main` em `cfd65d2` — `feat(commercial): cria persistencia L2 do B1 (GRAF-COM-B1-F2-09)`. As **migrations** de `quote_item_configurations`/`_choices` já estão **commitadas** nessa base: o commit desta fase é autossuficiente em schema |
| Volume do working tree | **208** entradas em `git status --porcelain` no início da auditoria e **209** ao final (as 208 + este relatório); **449** com `-uall` — confirma **F3-CF-02B-P06** |
| Arquivos desta fase | **10**, todos `??` (não rastreados): `ItemConfigurationService.php`, `ItemCostCodes.php`, `ItemConfigurationException.php`, `ItemConfigurationServiceTest.php`, o relatório R0 e **5** evidências `.txt` |
| Contrato | `docs/reports/GRAF-COM-B1-ARQ-02.md` está **`M`** (modificado, **não commitado**): **+136/−25** linhas, incluindo a **R4** inteira (§17.2, §8.2 linha 16, §11.1) — **A07** |
| `AGENTS.md` | **`M`**, **+34** linhas, herdado de entregas anteriores — **não** pertence a esta fase |
| Migrations de outras fases | `2026_11_04_120000_*` e `2026_11_04_120100_*` (F3 M-A/M-B) continuam `??` — commit separado |

**[INFERÊNCIA]** O commit isolado desta fase **não** pode ser feito só com os 10 arquivos: o `code` `configuration.item_multiple_active_versions` existe **apenas** na ARQ-02 R4 do *working tree*. Commitar o serviço sem a R4 deixa o repositório com um código emitido que contrato nenhum documenta. Duas saídas legítimas: (i) incluir a ARQ-02 no **mesmo** commit (recomendado: é documental e a R4 é a base declarada da entrega); ou (ii) registrar explicitamente que o commit é feito sobre contrato pendente, com o Gerente ciente.

**[FATO]** A R4 se declara **“AGUARDANDO HOMOLOGAÇÃO DO GERENTE (R4)”** e o §10.3 exige homologação **e** autorização específica para a fase. Ou seja: a implementação está **tecnicamente conforme** ao contrato publicado no *working tree* e **formalmente** pendente de aceite. Não é defeito do código; é condição de governança que a auditoria registra e **não** pode suprir.

---

## 9. Achados consolidados

| ID | Severidade | Achado | Local | Prova |
| --- | --- | --- | --- | --- |
| **F3-CF-02C-A01** | **Alta** | `value_number` com notação exponencial (`1e5`, `1E5`, `1e-3`) passa em `is_numeric()` e explode no `bcadd` com `ValueError` → **HTTP 500** em vez de `422 configuration.choice_type_mismatch` | `ItemConfigurationService.php:574-578` | **sonda** (§5.2) |
| **F3-CF-02C-A02** | **Alta** | `value_number` com mais de 4 casas é **truncado em silêncio** (`0.12345` → `0.1234`) — o serviço viola o invariante que o próprio `measure()` documenta em `:639-642` e cumpre em `:656-664` | `:578` vs `:639-664` | **sonda** (§5.3) |
| **F3-CF-02C-A03** | Baixa | `value_text` truncado em 255 sem aviso; falta `max:255` na camada 1 | `:565` | leitura (§5.4) |
| **F3-CF-02C-A04** | Média | Nenhuma trava de linha: `update`/`archive` concorrentes podem duplicar auditoria com `before` falso ou devolver 500 por violação de unicidade; `DB::transaction` **não** cobre concorrência | `:231-262`, `:298-310`; unicidade em `2026_11_05_120100_*:68-71` | `grep` de locks (§4.2) |
| **F3-CF-02C-A05** | Baixa | `archive()` recusa `ready`, embora §5.5 descreva `draft → ready → archived`: hoje inofensivo (`ready` é inalcançável nesta fase), mas a fase que introduzir `ready` herda configuração **não arquivável** | `:296-302`, docblock `:284-290`; ARQ-02 `:1307` | leitura (o teste `:860-861` documenta o congelamento) |
| **F3-CF-02C-A06** | Baixa | O cenário 18 prova a fronteira F4/F7 por **texto** (`assertStringNotContainsString('ItemCostCodes::RULE_*', $source)`): evita falso positivo, mas é **contornável** por acesso dinâmico (`ItemCostCodes::{$name}`) ou por `use const`; a prova estrutural deveria vir de reflexão/análise, não de `file_get_contents` | `test:1095-1111` | leitura |
| **F3-CF-02C-A07** | **Média (governança)** | O contrato que autoriza o código emitido (`item_multiple_active_versions`) existe **só** na ARQ-02 **R4 não commitada**, que ainda aguarda homologação | `docs/reports/GRAF-COM-B1-ARQ-02.md` (`M`, +136/−25) | `git status`/`diff --stat` (§8) |
| **F3-CF-02C-A08** | Informativo | Filtro `company_id` em `resolveChoices()` é defesa em profundidade sem poder de prova isolado (documentado pelo próprio R0) | `:424` | NC-7 (§3) |
| **F3-CF-02C-A09** | Informativo | 4 falhas de entrada respondem `422` **sem `code`** (item inativo, medida inválida, fora de `draft`, escolha duplicada) — coerente com `ValidationException`, mas o frontend não distingue por `code` | `:352-354`, `:449-453`, `:661-663`, `:740-746` | confirma **P02** do R0 |

**[FATO]** **A01 e A02 são inéditos**: não aparecem no relatório R0, nos 18 cenários, nas 5 evidências nem nos 7 NCs. Foram descobertos por execução direta do método privado de produção, não por leitura — é a razão de a auditoria ter gasto o passo 5 do método.

### 9.1 Conferência dos pendentes declarados pelo R0

| ID do R0 | Situação na auditoria |
| --- | --- |
| `F3-CF-02B-P01` (aceite da Q1-A / R4 como base) | **confirmado e agravado**: além de não homologada, a R4 **não está commitada** — **A07** |
| `F3-CF-02B-P02` (4 falhas sem `code`) | **procedente e verificado ponto a ponto** — **A09** |
| `F3-CF-02B-P03` (testes não usam `VerifiesCompanyIsolation`) | **procedente**: o isolamento está provado no serviço (cenários 3/8/9/11/16) e **não** em HTTP, o que é adequado a uma fase sem rota |
| `F3-CF-02B-P04` (7 códigos sem emissor) | **procedente e bem resolvido**: travado pelo cenário 18 e pela varredura versionada |
| `F3-CF-02B-P05` (catálogo fechado exige editar 4 pontos) | **procedente**; custo aceitável, é a contrapartida de um catálogo auditável |
| `F3-CF-02B-P06` (working tree sujo, 10 arquivos da fase) | **confirmado**: 208 / 449 entradas e exatamente os 10 arquivos |
| `F3-CF-02B-P07` (`paginate` não valida `status`) | **procedente**: lista vazia em vez de `422`; decisão correta de deixar para a camada 1 |

---

## 10. Riscos residuais e ações necessárias

| # | Ação | Prazo sugerido | Bloqueia? |
| --- | --- | --- | --- |
| 1 | Corrigir **A01** e **A02** com validação de forma **antes** do `bcadd` + 2 cenários novos (`1e5` → 422; `0.12345` → 422) | antes da fase de controllers (`CB1-08`…) | **bloqueia a fase seguinte**, não a homologação desta entrega |
| 2 | Decidir **A04**: trava pessimista **ou** aceite formal de risco registrado | na fase de controllers | não |
| 3 | Decidir **A07**: commitar a ARQ-02 R4 junto com os 10 arquivos (recomendado) ou registrar commit sobre contrato pendente | no commit | não, mas afeta rastreabilidade |
| 4 | Homologar a **R4** (§10.3 da ARQ-02) | antes de F4+ | não bloqueia F1–F4 segundo a própria ARQ, mas é condição de governança |
| 5 | **A05**: reavaliar `archive()` quando `draft → ready` for implementado (permitir `ready → archived` ou renomear a restrição) | na fase de `PATCH /status` | não |
| 6 | **A06**: trocar a prova textual da fronteira F4/F7 por prova estrutural (reflexão sobre as constantes usadas) | oportunista | não |
| 7 | **A03/A09**: `max:255` e `code` das 4 falhas de entrada na camada 1 | fase de controllers (`*Request`) | não |

**[RECOMENDAÇÃO]** Nenhuma das ações 2–7 é pré-requisito para aceitar **esta** entrega. A ação 1 é o único item que a auditoria considera **não** postergável além da fase de controllers: um 500 por entrada de usuário e uma perda silenciosa de dado não devem chegar à camada HTTP sem correção.

---

## 11. Arquivos que compõem o commit isolado (não executado)

```
backend/app/Modules/Commercial/Services/ItemConfigurationService.php        (novo)
backend/app/Modules/Commercial/Support/ItemCostCodes.php                   (novo)
backend/app/Modules/Commercial/Support/ItemConfigurationException.php      (novo)
backend/tests/Feature/ItemConfigurationServiceTest.php                     (novo)
docs/reports/GRAF-COM-B1-F3-CF-02B-relatorio.md                            (novo)
docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-suites.txt             (novo)
docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-testes-direcionados.txt(novo)
docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-controle-negativo.txt  (novo)
docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-varredura-codigos.txt (novo)
docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/f3cf02b-lint.txt               (novo)
docs/reports/GRAF-COM-B1-ARQ-02.md                                         (M — R4; ver A07)
docs/reports/GRAF-COM-B1-F3-CF-02C-auditoria.md                            (este relatório)
```

**[FATO]** `AGENTS.md` (**M**, +34) e as migrations `2026_11_04_120000_*`/`2026_11_04_120100_*` (**??**, F3 M-A/M-B) **não** entram neste commit: são de outras entregas, e misturá-las é o defeito que o R0 registrou como **P06**.

---

## 12. Veredito

**[FATO]** Escopo auditado: `ItemConfigurationService` (746 linhas), `ItemCostCodes` (214), `ItemConfigurationException` (88), `ItemConfigurationServiceTest` (1462), contra a ARQ-02 R4. Nenhum arquivo foi alterado nesta auditoria.

| Critério | Veredito parcial |
| --- | --- |
| Conformidade de contrato (§8.2, §5.3, §5.5, D-B1-08/09) | **APROVADO** — 9/9 linhas aplicáveis, vocabulário fechado e travado por teste |
| Isolamento multiempresa (§8.6) | **APROVADO** — 9 pontos de escopo, 7 NCs provando cada filtro relevante |
| Atomicidade | **APROVADO** — 3 transações com prova de rollback |
| Concorrência | **APROVADO COM RESSALVA** — ausência de trava consciente e documentada aqui (A04), risco baixo e mitigável |
| Integridade dos valores de escolha | **REPROVADO** em `value_number` — **A01** (500) e **A02** (perda silenciosa), ambos com prova de execução |
| Auditoria | **APROVADO** — 3 eventos, `before`/`after` corretos, sem vazamento de tenant |
| Testes e evidências | **APROVADO COM RESSALVA** — 18/416 verdes, 7 NCs, números coerentes; lacunas A01/A02/A04 |
| Versionamento | **APROVADO COM RESSALVA** — 10 arquivos limpos, mas o contrato (R4) não está commitado (A07) |

### Veredito final: **APROVADO COM RESSALVAS**

**[INFERÊNCIA]** A entrega **cumpre o contrato** no que ele especifica e o faz com disciplina de teste acima do padrão do repositório. Não aprovo sem ressalva porque a auditoria encontrou **dois defeitos reais de integridade** (`value_number`) que nenhum artefato da fase detectou, e porque a base contratual da linha 16 do §8.2 ainda não está versionada nem homologada.

**Condições para o aceite pleno (sem ressalva):**

1. **A01 + A02** corrigidos com validação de forma antes do `bcadd` e **2 cenários novos** verdes (expoente → `422`; 5 casas → `422`);
2. **A04** decidido por escrito (trava **ou** aceite de risco);
3. **A07** resolvido no commit (ARQ-02 R4 incluída **ou** pendência registrada com ciência do Gerente);
4. **R4 homologada** pelo Gerente (§10.3 da ARQ-02).

**O que esta auditoria NÃO faz:** não altera código, não corrige os defeitos, não cria cenários, não commita, não homologa a R4 e não substitui o aceite do Gerente.

---

## 13. Rastreabilidade

| Fonte | Uso |
| --- | --- |
| `docs/reports/GRAF-COM-B1-ARQ-02.md` R4 | contrato de referência (§5.3, §5.5, §8.2 `:1523-1540`, §8.6, §11.1, §9.2) |
| `docs/reports/GRAF-COM-B1-F3-CF-02B-relatorio.md` | objeto auditado; pendentes P01–P07 conferidos |
| `docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/*.txt` (5) | números de suíte, `--testdox`, NCs, lint, varredura |
| `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` | objeto principal (746 linhas) |
| `backend/app/Modules/Commercial/Support/{ItemCostCodes,ItemConfigurationException}.php` | catálogo e envelope de exceção |
| `backend/tests/Feature/ItemConfigurationServiceTest.php` | 18 cenários / 416 asserções |
| `backend/database/migrations-core/2026_11_05_1200*` | schema de `quote_item_configurations` e `_choices` (índices, unicidade, `decimal(15,4)`, `varchar(255)`) |
| `backend/app/Services/Audit/AuditLogService.php` | assinatura com `origin` (B0.1) |
| **Ferramentas** | `codegraph_explore` (mapa e chamadores), leitura direta, `git status`/`log`/`diff --stat`, `grep` de contagem, **sonda PHP read-only** por `stdin` no container (sem acesso a banco, sem escrita) |

**[FATO]** Nenhum comando desta auditoria executou `migrate`, `db:seed`, `composer`, `npm`, `phpunit` ou qualquer escrita no repositório. O único artefato produzido é **este** relatório; o arquivo temporário da sonda foi criado **fora** da árvore (`/tmp`) e não é versionável.
