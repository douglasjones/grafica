# GRAF-BASE-03-FIX-01 — CORREÇÕES NO CADASTRO DE PROCESSOS E OPERAÇÕES PRODUTIVAS

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-BASE-03-FIX-01** — corrigir o cadastro de **processos produtivos** e **operações e acabamentos** conforme os itens **FIX-01 a FIX-04** (descrição/observações acessíveis, unicidade de nome tolerante a caixa/acento/espaços, textos de ajuda e ordem sugerida), sem mudança estrutural e sem perda de dados |
| Módulo | Recursos produtivos (`productive`) > `productive.processes` e `productive.operations` |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Entregável | Este arquivo (`docs/reports/GRAF-BASE-03-FIX-01-relatorio-entrega.md`) + 8 capturas e o log de verificações em `docs/reports/evidence/GRAF-BASE-03-FIX-01/` |
| Natureza | Correção evolutiva sobre a SPEC GRAF-BASE-03: 1 classe de suporte no backend, 2 serviços ajustados, 2 telas ajustadas, 1 ajuste no CSS global de modal e 4 testes de feature novos |
| Resultado | **PASSOU** — suítes verdes (**200 testes / 3.278 asserções**), `next build` e `tsc --noEmit` sem erros, **34/34 verificações** de homologação em navegador real |
| Data | 21/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor |
| `codegraph status` (CLI — contingência prevista no `AGENTS.md`) | Índice com **352 arquivos** (209 php, 92 tsx, 37 ts, 5 js, 4 yaml, 1 xml) e **1 arquivo modificado** pendente de sincronização |
| `codegraph sync` (CLI) | `Added: 1, Modified: 5 — 206 nodes in 760ms`; índice sincronizado antes das conclusões (o `+1` é o novo `ProductiveNameNormalizer`) |
| `codegraph explore "ProductiveNameNormalizer"` | **21 símbolos em 1 arquivo**; blast radius: `ProductiveNameNormalizer` tem **2 chamadores** — `ProductiveProcessService` e `ProductiveOperationService` — e `normalize` aparece 4 vezes (2 serviços + `Table.tsx`/`DataGrid.tsx`, colisão apenas de nome, domínios distintos) |
| `codegraph explore "ProductiveNameNormalizer assertUniqueName ProductiveProcessService ProductiveOperationService"` | Confirmou os dois serviços como únicos consumidores da normalização e o `index` de operações como único caminho de leitura do `sequence` usado pela sugestão de ordem |
| Leitura direta / busca convencional | Somente para complementar o índice: requests, JSX dos dois formulários, bloco de CSS do modal, helpers de teste e mensagens de validação |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| API | `http://127.0.0.1:8090/api/v1` (frontend Next.js 14 em dev, proxy para o backend) |
| Banco | MySQL `gpros_grafica_dev_mysql` — migrations `migrations-core`, **nenhuma migration nova nesta correção** |
| Empresa | GPROS Gráfica (Teste) — CNPJ 11.222.333/0001-81 |
| Usuário | Administrador de Teste (perfil **Administrador**), login **real** pela tela `/login` |
| Navegador | Chrome 155 headless controlado por CDP (driver próprio `/tmp/gpros-base03fix01-qa.mjs`, Node 22) |
| Viewports | 1600 × 1000 (padrão) e **390 × 700** (compacto, para validar o rodapé do modal) |
| Testes | Ambiente isolado `gpros-grafica-tests` (MySQL 8.0 exclusivo) via `infrastructure/tests/run-suites.sh suites` |

### 0.3 Dados de homologação (HML) — todos criados pela interface

| Registro | Conteúdo |
|---|---|
| **HML FIX-01 Processo base** (processo, id 5) | Registro real já existente, usado como **origem da duplicidade** (variante de caixa/espaço) |
| **HML FIX-01 Processo novo** (processo, id 10) | Criado em `/processos-produtivos` com descrição (`Descricao criada pela homologacao FIX-01.`), observação interna (`Observacao interna criada pela homologacao FIX-01.`) e ordem **45** (sugerida automaticamente) |
| **HML FIX-01 Operacao criada 765662** (operação, id 8) | Criada em `/operacoes-produtivas` no processo base com ordem **1** (sugerida), descrição e observação preenchidas, sem vínculos de recurso/material |

Nenhum registro anterior foi alterado ou removido; as tentativas de duplicidade foram recusadas com `422` e não geraram dados.

---

## 1. Escopo e mapeamento das correções

| Item | Desvio observado na GRAF-BASE-03 | Correção entregue | Evidência |
|---|---|---|---|
| **FIX-01** | `description` e `notes` existiam no schema e nos requests, mas **não tinham campo no formulário** — a funcionalidade era inacessível pela interface | Campos **Descrição** (máx. 500) e **Observações** (máx. 2.000) nos dois modais (processo e operação), com texto de ajuda, `maxLength` e **contador de caracteres**; a descrição também aparece como subtítulo na listagem; persistência e limpeza validadas em teste e em navegador | `00-processos-modal-novo.png`, `01-processos-duplicidade-erro.png`, `03-operacoes-modal-sugestao.png`, `06-operacoes-modal-compacto.png` |
| **FIX-02** | O nome era comparado de forma **sensível a caixa, acento e espaços repetidos**, permitindo “Impressão offset”, “ impressao   offset ” e “IMPRESSÃO OFFSET” como registros distintos na mesma empresa/processo | `ProductiveNameNormalizer` (ASCII + espaços colapsados + `mb_strtolower`) e `assertUniqueName()` nos dois serviços, com `ignoreId` na edição; mensagem de domínio em pt-BR citando o registro conflitante. O frontend passou a exibir o erro `422` **no campo nome** | `01-processos-duplicidade-erro.png`, `04-operacoes-duplicidade-erro.png` |
| **FIX-03** | Formulário de operação sem explicação de preparação/execução e sem indicar onde a base por item será definida | Textos de ajuda em **tempo de preparação** (fixo por execução), **tempo de execução** (por unidade, até 4 casas) e nos vínculos de recurso/material, indicando que a **base por item (peça, lote, m²) é definida na ficha técnica (GRAF-BASE-04)** | `03-operacoes-modal-sugestao.png`, `06-operacoes-modal-compacto.png` |
| **FIX-04** | A ordem (`sequence`) era digitada às cegas; o usuário precisava descobrir manualmente a última ordem do processo | **Ordem sugerida** = maior `sequence` **do escopo correto** + 1: no processo (escopo empresa) e na operação (**escopo do processo selecionado**), recalculada ao abrir o modal e ao **trocar de processo**, preenchendo apenas campo intocado e **sem renumerar** registros existentes | `03-operacoes-modal-sugestao.png`, `02-processos-criado-listagem.png`, `05-operacoes-listagem.png` |
| **Layout (defeito real encontrado na homologação)** | Em modais cujo conteúdo é um `<form>`, o rodapé com as ações ficava **cortado** (botão Salvar inacessível), porque o `<form>` quebrava a cadeia flex do `.modal` | Regra escopada `.modal > form` em `frontend/styles/ui-kit.css` restabelecendo `display:flex` / `flex-direction:column` / `min-height:0`, deixando o scroll no `.modal-body` e o rodapé sempre visível | `03b-operacoes-modal-rodape.png`, `06-operacoes-modal-compacto.png` |

### 1.1 Fora de escopo (deliberadamente não alterado)

- Schema, migrations, rotas e contratos de resposta: a correção é **100% sobre comportamento de interface e validação**; nenhuma coluna foi criada, renomeada ou removida.
- Unicidade de **código** (`code`), isolamento por empresa, política de status (`active`/`inactive`), vínculos de recurso/material e auditoria — mantidos exatamente como na GRAF-BASE-03.
- Renumeração automática de ordens existentes: a sugestão apenas **pré-preenche** o campo.
- Itens de ficha técnica e custo (GRAF-BASE-04 / BASE-04.B) — ver seção 7.

---

## 2. Backend — unicidade de nome tolerante (FIX-02)

### 2.1 Novo suporte compartilhado

`backend/app/Modules/ProductiveProcesses/Support/ProductiveNameNormalizer.php` (novo, 37 linhas):

```php
final class ProductiveNameNormalizer
{
    public static function normalize(string $value): string
    {
        $ascii = Str::ascii($value);                              // remove acentos
        $collapsed = preg_replace('/\s+/u', ' ', (string) $ascii) ?? '';
        return mb_strtolower(trim($collapsed), 'UTF-8');          // caixa + espaços
    }
}
```

- Classe `final` com construtor privado: utilitário sem estado e sem dependência de container.
- Chave de comparação resultante: `Impressão offset`, ` impressao   offset ` e `IMPRESSÃO OFFSET` → `impressao offset`.
- O valor **armazenado não é reescrito** pela normalização: o nome continua sendo o que o usuário digitou (apenas `trim`), preservando acentuação e apresentação — comportamento verificado nos testes (`data.name` = `impressão   offset` na edição).

### 2.2 `ProductiveProcessService`

- `assertUniqueName(int $companyId, string $name, ?int $ignoreId = null)` (novo): percorre os nomes da empresa com `forCompany($companyId)` — escopo **empresa**, coerente com a regra de código único — e compara pela forma normalizada, ignorando o próprio registro na edição. Em conflito lança `ValidationException::withMessages(['name' => [...]])`:

  > “Já existe um processo produtivo com este nome nesta empresa (*{nome do registro}*). A comparação ignora maiúsculas/minúsculas, acentos e espaços repetidos.”

- Chamadas: `create()` (linha 116) e `update()` (linha 177), **antes** da escrita e dentro da transação, para que a mensagem chegue ao usuário em vez de um erro de banco.
- `assertUniqueCode()` e `throwFriendlyDuplicateCode()` permanecem intactos: a unicidade de `code` continua sendo a única garantida por índice do banco.

### 2.3 `ProductiveOperationService`

- `assertUniqueName(int $companyId, int $processId, string $name, ?int $ignoreId = null)` (novo): escopo **empresa + processo** (`where('productive_process_id', $processId)`); o mesmo nome em **outro processo** continua permitido, como na GRAF-BASE-03.
- Mensagem de domínio:

  > “Já existe uma operação com este nome neste processo (*{nome do registro}*). A comparação ignora maiúsculas/minúsculas, acentos e espaços repetidos.”

- Chamadas: `create()` (linha 172) e `update()` (linha 240), também antes da persistência.
- Nenhuma alteração em `syncResources()`, `syncMaterials()`, `updateStatus()`, `formOptions()` ou `auditPayload()`.

### 2.4 Impacto e compatibilidade

| Aspecto | Situação |
|---|---|
| Migrations | **Nenhuma** — a validação é de aplicação, não de banco |
| Contrato de resposta | Inalterado; apenas mensagens de validação (`422`) passam a existir para nomes equivalentes |
| Dados existentes | Preservados; eventuais duplicidades legadas **não** são apagadas nem mescladas — apenas impedem novas ocorrências |
| Auditoria | Inalterada (`productive_process.created/updated`, `productive_operation.created/updated`) |
| Performance | Uma consulta de `id`/`name` por escrita, restrita à empresa (e ao processo, no caso da operação); sem N+1 em listagem |
| Permissões | Inalteradas (`module.permission:productive.processes` / `productive.operations`) |

---

## 3. Frontend — correções de cadastro

### 3.1 `/processos-produtivos` — descrição, observações e ordem sugerida

| Ponto | Implementação |
|---|---|
| Estado do formulário | `ProcessFormState` e `emptyProcessForm` passaram a incluir `description` e `notes`; `openEditForm()` carrega `process.description ?? ''` e `process.notes ?? ''` (permite também **limpar** o conteúdo) |
| Envio | O payload envia `description`/`notes` já com `trim`, convertendo vazio em `null` — mesma convenção dos demais campos opcionais do módulo |
| Campos novos | `Descrição` (`id="process_description"`, `maxLength=500`) com ajuda “Texto exibido abaixo do nome na listagem e usado na busca.” e contador `x/500`; `Observações` (`maxLength=2000`) com ajuda “Uso interno: não aparece na listagem.” e contador `x/2000` |
| Erros de validação | `extractFieldErrors(error)` alimenta `formErrors`; o campo nome recebe `has-error` e a mensagem do backend (`FIX-02`) é exibida em `.form-error` sob o input |
| Ordem sugerida (FIX-04) | `fetchSuggestedSequence()` consulta `productiveProcessService.list({ sort: 'sequence', direction: 'desc', page: 1, per_page: 1 })` e retorna `maior + 1`, com fallback para o maior `sequence` já carregado na listagem (offline/erro); `openCreateForm()` só preenche se o campo continuar intocado (`sequence === ''`) |
| Reflexo na listagem | A descrição aparece como subtítulo na célula do nome (`{name} · {description}`), tornando o conteúdo visível sem abrir o registro |

### 3.2 `/operacoes-produtivas` — descrição, observações, ajuda e sugestão por processo

| Ponto | Implementação |
|---|---|
| Campos novos | `Descrição` (`maxLength=500`) e `Observações` (`maxLength=2000`), com os mesmos textos de ajuda e contadores da tela de processos |
| Erros de validação (FIX-02) | `extractFieldErrors(error)` → `formErrors`; o nome exibe `has-error` + mensagem do serviço (“Já existe uma operação com este nome neste processo …”) |
| Ordem sugerida (FIX-04) | `fetchSuggestedSequence(processId)` lista **1 registro** do processo com `sort=sequence&direction=desc` e soma 1 (retorna vazio se não houver processo válido); `applySuggestedSequence()` preenche somente se o processo ainda for o mesmo e o campo estiver vazio |
| Troca de processo | `handleProcessChange()` **limpa** a ordem anterior (a numeração é por processo) e recalcula a sugestão do novo processo — evita herdar a ordem de outro roteiro |
| Abertura do modal | `openCreateForm()` já pré-seleciona o processo do filtro da tela (`processFilter`) e busca a sugestão correspondente |
| Ajuda contextual da ordem | “A próxima ordem do processo é sugerida ao selecioná-lo.” (sem processo) / “Ordem sugerida dentro do processo; pode ser ajustada sem renumerar as demais.” (com processo) |
| Ajuda de tempos (FIX-03) | Preparação: “Tempo fixo de preparação por execução da operação, independente da quantidade.” Execução: “Tempo variável por 1 unidade produzida da operação; aceita até 4 casas decimais. A base por item (peça, lote, m²) é definida na ficha técnica (BASE-04).” |
| Ajuda de vínculos (FIX-03) | Recurso: quantidade “por execução padrão”, com a base por item remetida à ficha técnica (BASE-04); material: consumo “por execução padrão”, mesma remissão |
| Preservado | Modal de detalhes, seleção de recurso primário, vínculos de recurso/material, filtros, ordenação e `DataGrid` sem alterações de contrato |

### 3.3 Correção de layout dos modais (`frontend/styles/ui-kit.css`)

Diagnóstico confirmado na homologação: o `.modal` é um contêiner flex em coluna, mas o formulário interno não participava da cadeia — o `.modal-body` crescia além da altura disponível e o rodapé (`.modal-footer` com **Cadastrar/Salvar**) saía da área visível, sobretudo em viewports menores.

```css
/* Formularios dentro de modais preservam a cadeia flex do `.modal`:
   apenas o corpo rola e o rodape com as acoes permanece sempre visivel. */
.modal > form {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}
```

- Escopo restrito a `.modal > form`: **não** afeta formulários fora de modal nem o construtor de proposta comercial.
- Efeito medido: rodapé dentro do modal (1000 px e 700 px de altura), `.modal-body` com `overflow-y: auto` e scroll funcional; o botão `Cadastrar` fica visível mesmo após rolar o corpo.
- Ganho colateral: todos os modais do produto que usam `<form>` como filho direto passam a ter o mesmo comportamento, sem alteração de marcação nas telas.

---

## 4. Regras de negócio preservadas (não-regressão)

| Regra | Verificação |
|---|---|
| Nome único por empresa (processo) e por processo (operação), agora **sem** diferenciar caixa/acento/espaço | Testes `test_process_name_is_unique_per_company_ignoring_case_accent_and_extra_spaces` e `test_operation_name_is_unique_within_process_and_reusable_in_another_process` |
| O próprio registro continua editável mantendo o nome (inclusive mudando só descrição/observações) | Ambos os testes acima exercitam `PUT` com o mesmo nome e validam `200` |
| Reuso do nome em **outra empresa** (processo) e em **outro processo** (operação) | Coberto nos mesmos testes (`201` no escopo distinto) |
| `code` único e em maiúsculas; nenhuma exclusão física; status por `PATCH` | Testes de BASE-03 mantidos sem alteração e verdes |
| Categoria inativa preservada na edição; operação com processo inativo mantém vínculos | Testes de BASE-03 mantidos e verdes |
| Isolamento por empresa e matriz de permissões | `test_records_are_isolated_per_company`, `test_options_expose_only_active_records_and_permissions_matrix` |
| Auditoria de criação/edição | `test_store_category_normalizes_name_and_registers_audit` e demais testes de serviço |
| Ordem (`sequence`) por processo, sem renumeração automática | `test_operation_index_suggests_next_sequence_per_process` + verificação de homologação `FIX-04` |
| Nenhuma perda de dados | Não houve migration, `DELETE` físico, `truncate`, backfill ou alteração de registros de produção |

---

## 5. Testes automatizados

### 5.1 Novos testes de feature (4)

| Teste | Cobertura |
|---|---|
| `test_process_name_is_unique_per_company_ignoring_case_accent_and_extra_spaces` | Três variantes (`' impressao   offset '`, `'IMPRESSÃO OFFSET'`, `'Impressao Offset'`) recusadas com `422` e erro no campo `name`; edição do próprio registro aceita; nome reutilizado em outra empresa (`201`) |
| `test_operation_name_is_unique_within_process_and_reusable_in_another_process` | Variantes recusadas no mesmo processo; mesmo nome aceito em outro processo (`201`); edição do próprio registro preservando o nome |
| `test_process_and_operation_persist_description_and_notes` | Descrição/observações persistidas, devolvidas no detalhe e **limpas** na edição, para processo e operação |
| `test_operation_index_suggests_next_sequence_per_process` | `GET /productive-operations?process_id=…&sort=sequence&direction=desc&per_page=1` devolve a **maior ordem do processo** (7) e não a de outro processo (99); a interface soma 1 (8) |

O arquivo `backend/tests/Feature/ProductiveProcessesModuleTest.php` passou de 19 para **23 testes**; os testes anteriores permaneceram inalterados.

### 5.2 Resultado das suítes (execução serial, ambiente isolado)

| Suíte | Resultado | Duração |
|---|---|---|
| `unit` | **OK** — 19 testes / 292 asserções | 3 s |
| `feature` | **OK** — 181 testes / 2.986 asserções | 30 s |
| `full` | **OK** — **200 testes / 3.278 asserções** | 16 s |

`steps_failed=0` / `suite_exit=0` (log completo em `/tmp/gpros-base03fix01-suites2.log`, evidências em `/private/tmp/gpros-inf-p1/out`).

### 5.3 Análise estática e build

| Comando | Resultado |
|---|---|
| `php -l` nos arquivos PHP alterados/criados | Sem erros de sintaxe |
| `npx tsc --noEmit` | **EXIT=0** (sem erros) |
| `npm run build` | **EXIT=0** — `✓ Compiled successfully`, checagem de tipos e lint do Next aprovadas, 38/38 páginas geradas |

> Observação de ambiente: `tsc --noEmit` deve ser executado **isoladamente** do `next build`. Quando os dois rodam em paralelo, o build reescreve `.next/types` e o `tsc` acusa `TS6053` para arquivos de tipo temporários — artefato de ordem de execução, não erro de código. Repetido após o build, o `tsc` retorna `0`.

---

## 6. Homologação em navegador real

Driver `/tmp/gpros-base03fix01-qa.mjs` (Chrome headless + CDP, login real pela interface), **34/34 verificações aprovadas**, 3 `422` de console **esperados** (as tentativas de duplicidade do próprio roteiro) e **nenhum erro inesperado**.

### 6.1 Grupos de verificação

| Grupo | Verificações | Destaques |
|---|---|---|
| Acesso | 3 | Login real (`/login` → `/meu-trabalho`), processo base id 5 disponível e listagem de processos renderizada |
| Processos — formulário | 6 | Modal aberto; **FIX-04** sugeriu **45** (esperado 45); **FIX-01** descrição/observações + contadores 500/2000 + `maxLength`; **layout** rodapé a 870 px em viewport de 1000 px (`footerInside=true`) |
| Processos — persistência | 5 | **FIX-02** recusou variante de caixa/espaço com a mensagem de domínio; criação id 10; descrição e observação persistidas; ordem sugerida 45 foi a gravada; descrição visível na listagem |
| Operações — formulário | 10 | Listagem e modal; **FIX-04** ordem vazia sem processo e **1** após selecionar; **FIX-01** campos e contadores; **FIX-03** textos de preparação/execução e base BASE-04; ajuda da ordem contextual; rodapé visível a 984/1000 px; botão `Cadastrar` visível após rolar |
| Operações — persistência e regras | 8 | Criação id 8 com descrição/observação; ordem 1 gravada; sugestão **avança para 2** após o cadastro; troca de processo **recalcula** (1) e retorno volta a 2; **FIX-02** recusou duplicidade no mesmo processo; descrição visível na listagem |
| Responsividade | 2 | Viewport **390 × 700**: modal e rodapé dentro da tela (`footerInside=true`, corpo com scroll); console sem erros inesperados |

### 6.2 Evidências (`docs/reports/evidence/GRAF-BASE-03-FIX-01/`)

| Arquivo | Conteúdo |
|---|---|
| `00-processos-modal-novo.png` | Modal de novo processo com descrição/observações, contadores e ordem sugerida |
| `01-processos-duplicidade-erro.png` | Erro `422` de duplicidade exibido no campo nome (FIX-02) |
| `02-processos-criado-listagem.png` | Processo criado com descrição visível na listagem |
| `03-operacoes-modal-sugestao.png` | Modal de operação com ordem sugerida e textos de ajuda (FIX-03/FIX-04) |
| `03b-operacoes-modal-rodape.png` | Rodapé do modal acessível com o corpo rolado (correção de layout) |
| `04-operacoes-duplicidade-erro.png` | Erro de duplicidade de operação no mesmo processo |
| `05-operacoes-listagem.png` | Operação criada com descrição na listagem |
| `06-operacoes-modal-compacto.png` | Modal em viewport compacto (390 × 700) com ações visíveis |
| `verificacoes.txt` | Log 34/34 do roteiro, com os valores medidos de cada verificação |

---

## 7. Ressalvas e pendências

| Código | Descrição | Encaminhamento |
|---|---|---|
| **D-01** | A **base por item** (peça, lote, m²) citada nas ajudas ainda **não é um campo** do cadastro de operação; os textos apenas informam onde ela será definida | GRAF-BASE-04 (ficha técnica) — nenhuma alteração de schema nesta correção |
| **D-02** | O uso dos tempos de **preparação/execução** no **cálculo de custo** da operação não faz parte desta correção | GRAF-BASE-04.B |
| D-03 (informativa) | A sugestão de ordem é apenas pré-preenchimento: **não há índice único** de `sequence` por processo, portanto ordens repetidas continuam tecnicamente possíveis (inclusive em registros legados) | Mantido como na GRAF-BASE-03; a interface apenas sugere e permite ajuste |
| D-04 (informativa) | A unicidade tolerante vale para **novas gravações e edições**; duplicidades legadas, se existirem, permanecem visíveis e não são mescladas | Decisão consciente para não haver perda de dados |

Nenhuma ressalva é bloqueante: os quatro itens FIX-01..FIX-04 foram entregues e verificados.

---

## 8. Arquivos desta entrega

### 8.1 Backend

| Arquivo | Situação | Papel |
|---|---|---|
| `backend/app/Modules/ProductiveProcesses/Support/ProductiveNameNormalizer.php` | **novo** (37 linhas) | Normalização de nome para comparação (ASCII, espaços, caixa) |
| `backend/app/Modules/ProductiveProcesses/Services/ProductiveProcessService.php` | alterado | `assertUniqueName()` com escopo empresa, chamado em `create()`/`update()` |
| `backend/app/Modules/ProductiveProcesses/Services/ProductiveOperationService.php` | alterado | `assertUniqueName()` com escopo empresa + processo, chamado em `create()`/`update()` |
| `backend/tests/Feature/ProductiveProcessesModuleTest.php` | alterado (19 → 23 testes) | 4 testes novos cobrindo FIX-01, FIX-02 e FIX-04 |

Nenhum request, presenter, controller, rota ou migration foi alterado.

### 8.2 Frontend

| Arquivo | Situação | Papel |
|---|---|---|
| `frontend/app/(main)/processos-produtivos/page.tsx` | alterado | Descrição/observações com contadores, ordem sugerida, erro de duplicidade no campo nome e descrição na listagem |
| `frontend/app/(main)/operacoes-produtivas/page.tsx` | alterado | Descrição/observações, ordem sugerida por processo (abertura e troca), textos de ajuda de preparação/execução/base BASE-04 e erro de duplicidade |
| `frontend/styles/ui-kit.css` | alterado (regra `.modal > form`) | Corrige o corte do rodapé dos modais com formulário |

### 8.3 Documentação e evidências

| Arquivo | Papel |
|---|---|
| `docs/reports/GRAF-BASE-03-FIX-01-relatorio-entrega.md` | Este relatório |
| `docs/reports/evidence/GRAF-BASE-03-FIX-01/*.png` (8) | Capturas da homologação (formulários, duplicidades, rodapé e viewport compacto) |
| `docs/reports/evidence/GRAF-BASE-03-FIX-01/verificacoes.txt` | Log **34/34** com os valores medidos |

---

## 9. Conclusão

| Critério | Resultado |
|---|---|
| FIX-01 — descrição/observações acessíveis e persistidas (500/2.000) | **Atendido** (teste automatizado + homologação nos dois cadastros) |
| FIX-02 — duplicidade de nome recusada ignorando caixa/acento/espaços, com erro no campo | **Atendido** (backend + frontend, dois escopos) |
| FIX-03 — textos de ajuda de preparação/execução e remissão da base por item à ficha técnica | **Atendido** |
| FIX-04 — ordem sugerida por escopo correto, recalculada ao trocar processo, sem renumerar | **Atendido** (processo e operação) |
| Sem mudança estrutural e sem perda de dados | **Atendido** — nenhuma migration, nenhum `DELETE`, dados legados intactos |
| Qualidade | **200 testes / 3.278 asserções**, `tsc --noEmit` e `next build` com `EXIT=0`, **34/34** verificações em navegador real |

**Resultado final: PASSOU.** A correção GRAF-BASE-03-FIX-01 resolve os quatro desvios apontados e, adicionalmente, elimina um defeito real de layout que impedia o uso do botão de salvar em modais de formulário. As ressalvas D-01 e D-02 pertencem ao escopo da GRAF-BASE-04 / BASE-04.B e não bloqueiam esta entrega.

---

## Anexo A — Comandos de reprodução

```bash
# Suítes completas no ambiente isolado
infrastructure/tests/run-suites.sh suites

# Tipo e build do frontend (executar SEPARADAMENTE: o build reescreve .next/types)
cd frontend && npx tsc --noEmit
cd frontend && npm run build

# Sintaxe dos arquivos alterados
cd backend && php -l app/Modules/ProductiveProcesses/Support/ProductiveNameNormalizer.php
cd backend && php -l app/Modules/ProductiveProcesses/Services/ProductiveProcessService.php
cd backend && php -l app/Modules/ProductiveProcesses/Services/ProductiveOperationService.php
cd backend && php -l tests/Feature/ProductiveProcessesModuleTest.php

# Homologação em navegador real (Chrome/CDP em 127.0.0.1:9223, app em 127.0.0.1:8090)
node /tmp/gpros-base03fix01-qa.mjs
```

O roteiro lê as credenciais de `~/.config/gpros-grafica-core/core-credentials.json`, grava as capturas em `docs/reports/evidence/GRAF-BASE-03-FIX-01/` e deriva a duplicidade de um registro **real** da listagem (variante de caixa/espaço), recalculando a ordem sugerida imediatamente antes de abrir o modal — assim o roteiro é reexecutável sem códigos fixos.
