# GRAF-FT-MODELO-02 — Modelos produtivos reutilizáveis para fichas técnicas

**Planejamento funcional e técnico. Nenhuma implementação nesta fase: sem código de produto, sem alteração de banco, sem API e sem mudança de arquitetura.**

| Campo | Valor |
|---|---|
| **Documento** | `GRAF-FT-MODELO-02` |
| **Tipo** | Definição funcional + plano macro de implementação (pré-SPEC) |
| **Produto** | GPROS Gráfica — Cadastros técnicos > Fichas técnicas |
| **Revisão** | **R0** — 24 de novembro de 2026 |
| **Situação** | Aguardando decisão do Gerente sobre as pendências `DP-M01`…`DP-M12` (§8.2) |
| **Escopo** | Modelos produtivos reutilizáveis: critérios de compatibilidade, matriz de parâmetros, ciclo de vida, tratamento de modelos incompletos/desatualizados/incompatíveis, dois fluxos operacionais, inventário de reuso × capacidade nova, decisões e sequência macro |
| **Fora de escopo** | Implementação, SPECs de desenvolvimento, migrations, telas, contratos HTTP fechados, motor de custo, Comercial/B2 |
| **Veredito** | **APTO COMO PLANEJAMENTO / 12 decisões pendentes** — a capacidade “modelo produtivo” **não existe** hoje; o caminho de menor risco é reutilizar a cópia independente já existente (`createVersion`/`cloneChildren`) e não criar herança dinâmica |

---

## §0. Controle do documento

### 0.1 Objetivo

Responder, com base no código real, a seis perguntas antes de qualquer implementação de “modelo produtivo”:

1. **O que** é um modelo produtivo neste produto, considerando o que a ficha técnica já é.
2. **Quando** um modelo serve para um produto (critérios de compatibilidade objetivos, não “achismo”).
3. **O que** de um modelo é transportado para a ficha, o que é recalculado, o que exige confirmação humana e o que só um especialista pode declarar.
4. **Como** um modelo nasce, é aprovado, publicado, revisado, suspenso e rastreado.
5. **O que** acontece quando o modelo está incompleto, desatualizado ou incompatível.
6. **Qual** a diferença operacional concreta entre trabalhar com modelo e trabalhar manualmente — demonstrada no caso real AM Fachadas (item `511`, ficha `489`, versão `525`).

### 0.2 Fontes consultadas

| Fonte | Uso neste documento |
|---|---|
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php` | Ciclo de vida da ficha/versão: `create` (:319), `createVersion` (:475), `cloneChildren` (:597), `updateVersion` (:669), `changeVersionStatus` (:714), `activate` (:750), `discardVersion` (:911), `formOptions` (:115) |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php` (297 linhas) | As **15** regras de aptidão (R-16) e os códigos de bloqueio — base do critério “modelo completo” e “modelo desatualizado” |
| `backend/app/Modules/TechnicalSheets/Requests/Concerns/ValidatesVersionPayload.php` | Limites e formato do conteúdo da versão (50 etapas, 50 recursos/etapa, 100 materiais/etapa, 50 variáveis) |
| `backend/app/Modules/TechnicalSheets/Support/UnitVocabulary.php` | 11 unidades e 6 dimensões — autoridade de compatibilidade de unidade |
| `backend/app/Modules/TechnicalSheets/Support/Cost/CompositionHasher.php` | `compositionHash`/`costHash`/`canonicalJson` — mecanismo pronto para detectar divergência modelo ↔ ficha |
| `Models/TechnicalSheetStage.php` e `Models/TechnicalSheetVersion.php` | `SETUP_COST_MODES` (3 modalidades), `STATUS_DRAFT/ACTIVE/INACTIVE` |
| `backend/app/Modules/TechnicalSheets/Routes/api.php` | Superfície HTTP atual: 14 rotas sob `/api/v1/technical-sheets` (1 `patch` de status), permissão `productive.technical_sheets` |
| `backend/app/Modules/Commercial/Services/ItemConfigurationOptionsService.php` | O item só é configurável comercialmente quando tem **versão ativa** — elo entre modelo e receita |
| `backend/app/Services/Audit/AuditLogService.php` | Auditoria disponível para rastreabilidade (`log(..., string $origin = ORIGIN_API)`) |
| `backend/database/seeders/CoreModuleSeeder.php:196-206` | Navegação `productive` já com 6 entradas — onde uma tela de modelos se encaixaria |
| `docs/reports/GRAF-FT-REV-01-A.md` (536 linhas) | Diagnóstico medido do caso AM Fachadas e riscos R-01/R-02/R-03 |
| `docs/reports/GRAF-BASE-04A-definicao-funcional.md` §5/§7 | Precedência “etapa é autoritativa, operação é sugestão” (§5.2) e modelo conceitual (§7) |
| `docs/reports/GRAF-BASE-04B0-contrato-tecnico.md` | **DA-05** — variáveis produtivas são descritivas, sem motor de efeito |
| `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` R1 | Autonomia A/B/C e `payload_fingerprint` — referência para eventual aprovação de modelo por agente |

### 0.3 Método

1. **Descoberta por CodeGraph** (`codegraph_explore`) sobre `TechnicalSheetService`, `TechnicalSheetReadinessService`, `cloneChildren`, `UnitVocabulary` e o projetor de composição.
2. **Leitura direta** para fechar linhas, códigos de erro, limites de payload e colunas copiadas.
3. **Verificação de ausência** por busca textual: não existe “modelo produtivo”/“template” no módulo `TechnicalSheets` nem em `ProductiveProcesses` — as 7 ocorrências de “modelo” no módulo significam **modelo Eloquent** (`CostInsumoMap`, `TechnicalSheetCostService`, `TechnicalSheetService`, entre outros) e nenhuma é roteiro reutilizável; não existe motor de aprovação (`grep -rn 'approval\|approved' backend/app` → **0** ocorrências).
4. **Caso de referência** extraído de `GRAF-FT-REV-01-A.md` (medição de 24/11/2026), **não reconsultado nesta rodada** — os containers de banco não estavam em execução (`docker ps` sem `gpros_*`), portanto a simulação do §6 é **documental**, derivada do diagnóstico já aceito.

### 0.4 Dependências ausentes e exclusões declaradas

| Item esperado | Situação | Consequência |
|---|---|---|
| `GRAF-FT-REV-01.md` | **não encontrado** no repositório (`docs/reports/` contém apenas `GRAF-FT-REV-01-A.md`; `find` por `*FT-REV*` retorna só o `-A`) | este documento cita apenas a revisão **A**; nenhuma conclusão depende do texto ausente |
| `GRAF-FT-MODELO-01.md` | **não encontrado** (busca por `*FT-MODELO*` → 0 arquivos) | as decisões citadas na §1.4 são as do encargo; **a numeração canônica permanece na SPEC** e deve ser conferida pelo Gerente antes de aprovar as pendências |
| Medição de banco nesta rodada | **não executada** (containers parados) | números do caso AM Fachadas são os de `GRAF-FT-REV-01-A` §4 e estão marcados como herdados |
| SPECs de desenvolvimento (F1, F2, …) | **deliberadamente não produzidas** | a §9 é sequência macro com critérios de aceite, não contrato executável |

### 0.5 Declaração de não implementação

Nenhum arquivo de produto, teste, migration, seeder, contrato ou `frontend/` foi criado ou alterado para produzir este documento. O único artefato desta fase é este `.md`. Não houve commit, push, deploy, build nem execução de suíte.

---

## §1. Contexto, problema e definição funcional

### 1.1 O que já existe (e é mais do que parece)

A ficha técnica atual **já é** um artefato de engenharia versionado com cópia independente:

- `TechnicalSheet` é o cabeçalho por **item de catálogo** (`catalog_item_id`), com `code` único por empresa e `last_version_number` (`TechnicalSheetService::create` :319).
- `TechnicalSheetVersion` guarda o conteúdo do produto: `base_quantity`, `base_unit`, `commercial_unit_factor`, `notes`, `effective_from`, `status` (`draft`/`active`/`inactive`), `origin_version_id`.
- O conteúdo é **filho da versão**: etapas (sequência, operação, rótulo, tempos, custo de preparação com modalidade, terceirização, observações), recursos da etapa (recurso, quantidade, principal, observações), materiais da etapa (material, modo de consumo, quantidade, unidade, dois fatores, perda, observações) e variáveis descritivas.
- **Reuso já acontece por cópia**: `createVersion` cria o próximo rascunho e, com origem informada, chama `cloneChildren` (:597), que **copia campo por campo** as 13 propriedades da etapa, as 4 do recurso, as 8 do material e as 8 da variável. A cópia é independente: alterar o rascunho **não** altera a origem, e vice-versa.
- A ativação é guardada por **15 regras** de aptidão (`TechnicalSheetReadinessService`), reavaliadas a cada leitura, com bloqueio explícito `422` (`TechnicalSheetService::activationBlocked`).
- O item de catálogo **só aparece no seletor comercial** quando existe versão **ativa** (`ItemConfigurationOptionsService`), o que faz da ativação da versão o “contrato de publicação” do produto para o Comercial.

**Portanto o problema não é “não existe cópia”** — é que **não existe origem reutilizável**: o único ponto de partida para uma ficha nova é a própria ficha (versão anterior), nunca o conhecimento de engenharia já validado em outro produto.

### 1.2 Evidência do custo de retrabalho — AM Fachadas

| Fato | Valor | Origem |
|---|---|---|
| Item de catálogo | `511` — “Adesivação de fachada existente”, `active`, unidade `square_meter`, empresa `2` | REV-01-A §4.1 |
| Ficha técnica | `489` — “desivação de fachada existente — AM Fachadas”, `last_version_number = 1` | REV-01-A §4.1 |
| Versões | **1** (versão `525`, `version = 1`) | REV-01-A §4.1 |
| Situação da versão | `draft`, `activated_at = NULL` (nunca ativada) | REV-01-A §4.1 |
| Etapas da versão | **0** | REV-01-A §4.1 / E-6 |
| Aptidão real | `ready = false`, `blockers = ["version.no_stages"]` | REV-01-A §4.1 / E-1 |
| Configurações comerciais do item | **0** | REV-01-A §4.1 |
| Consequência comercial | o item **não aparece** no seletor de configuração, sem mensagem de erro (R-02) | REV-01-A §4.2 / R-02 |

O caso é lido aqui como **sintoma de ausência de modelo**, não como defeito de software: adesivação de fachada é feita repetidamente (limpeza, aplicação, recorte, acabamento) e começa do zero a cada produto novo. Sem modelo, o roteiro é redigitado; com ficha vazia, a versão nunca atinge a aptidão e o item fica invisível no Comercial — exatamente o ciclo observado na ficha `489`.

### 1.3 Definição funcional de “modelo produtivo”

> **Modelo produtivo** é um **roteiro de engenharia reutilizável**, versionado e independente de qualquer item de catálogo, que descreve *como* uma família de trabalhos é produzida — etapas, operações, recursos, materiais, parâmetros de tempo/consumo e particularidades típicas — com a finalidade de **pré-preencher** o rascunho de uma ficha técnica, que continua sendo o **documento autoritativo** do produto.

Quatro consequências dessa definição, todas alinhadas ao que o contrato `GRAF-BASE-04A` §5.2 já decidiu:

1. **Modelo não é ficha.** O modelo não tem `catalog_item_id`, não tem unidade comercial do item, não é versionado por produto e **não** pode ser ativado no Comercial.
2. **Modelo não substitui a etapa autoritativa.** A operação continua sendo vocabulário; o parâmetro continua sendo da etapa da ficha. Modelo é **origem de pré-preenchimento**, não fonte viva de cálculo (regra de precedência de `04A` §5.2 preservada).
3. **Modelo não é herança dinâmica.** Aplicar um modelo produz uma **cópia** no rascunho; revisar o modelo depois **não** altera fichas já criadas (decisão aprovada de cópia independente).
4. **Modelo não decide preço.** Nenhum parâmetro comercial (markup, margem, preço) pertence ao modelo (§10).

### 1.4 Decisões do Gerente já aprovadas e como este documento as respeita

> Numeração canônica na SPEC `GRAF-FT-MODELO-01` (não localizada em disco — §0.4). Abaixo, as decisões registradas no encargo e o efeito **verificável** neste documento.

| # | Decisão aprovada | Onde este documento a cumpre |
|---|---|---|
| D1 | O **operador** informa as particularidades do produto | §3.2 classifica variáveis/observações como **CONFIRMADO**; §6 põe a confirmação como passo obrigatório do fluxo com modelo |
| D2 | O modelo **pré-preenche**, a ficha decide | §3.3 (precedência “modelo sugere, etapa decide”), §7.4 (anti-dupla-fonte) |
| D3 | Modelo **reutilizável entre produtos/famílias** | §2 (compatibilidade), §6.2 passo B2 (seleção por família), DP-M02 (escopo do reuso) |
| D4 | **Cópia independente**, sem alteração retroativa | §4.4 (imutabilidade), §5.2 (modelo desatualizado não cascateia), §7.1 (reuso de `cloneChildren`) |
| D5 | Modelo **incompleto ou incompatível bloqueia a ativação automática** | §5.1/§5.4 e critérios de aceite da fase F2 (§9) |
| D6 | **Sem** mudança de permissões existentes | §7.2 (reuso de `productive.technical_sheets`), DP-M09 |
| D7 | **Sem** tocar no motor de custo | §7.2/§7.4 e §10 (motor, `CompositionHasher` e D-2 intocados) |
| D8 | Nada de implementação nesta fase | §0.5, §9 (macro), §12 |

### 1.5 O que este documento **não** decide

Não fecha nomes físicos de tabela, colunas, rotas, códigos de erro definitivos, textos de tela nem critérios numéricos de negócio (ex.: quantos lotes, qual perda padrão). Tudo isso está listado como pendência em §8.2 com recomendação explícita.

---

## §2. Critérios de compatibilidade entre item e modelo

### 2.1 Dimensões de compatibilidade

Um modelo só pode ser aplicado a um item quando as seis dimensões abaixo são satisfeitas. Cada uma tem **origem objetiva** — nenhuma depende de julgamento subjetivo na hora de aplicar.

| # | Dimensão | O que se compara | Fonte da verdade no código | O que a incompatibilidade significa |
|---|---|---|---|---|
| C1 | **Dimensão física da unidade** | `base_unit` do modelo × `item.unit` | `UnitVocabulary::DIMENSIONS` (6 dimensões) e `sameDimension()` | O modelo produz metro quadrado e o item é vendido em milheiro contável → o roteiro não descreve o mesmo produto |
| C2 | **Família/processo do item** | processo produtivo predominante das etapas do modelo × família declarada do modelo | `productive_processes` via `productive_operations.productive_process_id` | Modelo de impressão aplicado a item de instalação: etapas erradas mesmo com unidades compatíveis |
| C3 | **Insumos exigidos disponíveis** | recursos e materiais do modelo existem na empresa e estão ativos | `ProductiveResource::STATUS_ACTIVE`, `Material::STATUS_ACTIVE` (`TechnicalSheetService::formOptions` :115-140) | Metade das etapas nasceria bloqueada (`stage.resource_inactive` / `stage.material_inactive`) |
| C4 | **Operação ativa e da empresa** | `productive_operation_id` de cada etapa | mesma consulta de `formOptions` + `stage.operation_inactive` (readiness :133) | Etapa não calculável por definição |
| C5 | **Base de quantidade compatível** | `base_quantity`/`base_unit` do modelo × granularidade do item | `base_quantity` na versão; `commercial_unit_factor` quando as unidades são da mesma dimensão (readiness :80-94) | Consumo por lote dimensionado para 1.000 m² aplicado a item vendido por unidade pequena exige reconfirmação integral |
| C6 | **Escopo organizacional** | empresa do modelo × empresa do item | `forCompany()` em todas as consultas do módulo | Vazamento multiempresa — critério **não negociável**, alinhado ao padrão do produto |

### 2.2 Classificação do resultado da compatibilidade

Nem toda diferença impede o uso. A classificação abaixo separa o que **bloqueia**, o que **alerta** e o que apenas **informa** — e é a base do bloqueio de ativação (decisão D5).

| Classe | Critério | Exemplos verificáveis | Efeito operacional |
|---|---|---|---|
| **BLOQUEANTE** | Torna impossível chegar à aptidão sem reescrever o roteiro | C1 com dimensões diferentes (ex.: `square_meter` × `thousand`); C3 com material/recurso inexistente na empresa; C6 empresa diferente | Aplicação **recusada** com mensagem única e caminho de saída (“escolha outro modelo ou crie a versão manualmente”) |
| **ALERTANTE** | Permite aplicar, mas nasce com pendência que impede ativação até confirmação | C3 com insumo **inativo**; C4 com operação inativa; `setup_cost` ausente em modalidade que o cobra | Aplicação **permitida**; o rascunho nasce com *blockers* visíveis no checklist já existente e **não** pode ser ativado |
| **INFORMATIVO** | Divergência esperada, que não impede nada | C2 (família diferente, mas processo compatível); C5 (quantidade base diferente, exige reconfirmação de consumos) | Aplicação permitida com aviso; entra na matriz de parâmetros como **CONFIRMADO** (§3.2) |

### 2.3 Regra de decisão (ordem determinística)

A avaliação é **sempre na mesma ordem**, para que dois usuários vejam o mesmo veredito e o mesmo motivo principal:

1. **Escopo** (C6) → recusa imediata se o modelo não é da empresa.
2. **Existência** → o modelo precisa estar **publicado** (§4.2). Modelo em rascunho, em revisão ou suspenso não é elegível para aplicação (§5.4).
3. **Unidade** (C1) → dimensão incompatível = **BLOQUEANTE**; mesma dimensão com unidade diferente = **ALERTANTE** com exigência de fator comercial.
4. **Insumos** (C3/C4) → insumo inexistente = **BLOQUEANTE**; inativo = **ALERTANTE**.
5. **Base de quantidade** (C5) → diferente do padrão do modelo = **ALERTANTE**; todos os consumos por unidade passam à coluna CONFIRMADO (§3.2).
6. **Família** (C2) → diferente = **INFORMATIVO**.

> **Regra de ouro:** nenhuma dimensão é “convertida automaticamente” pelo sistema. Onde falta informação (fator comercial, rendimento), o resultado é **pendência**, nunca um número inventado — mesma postura do D-2 e da aptidão R-16.

### 2.4 O que **não** é critério de compatibilidade

| Não é critério | Por quê |
|---|---|
| “Mesmo item de catálogo” | Vários itens podem compartilhar o mesmo roteiro — é justamente o ganho do modelo |
| “Mesmo cliente” | Cliente não parametriza engenharia; quando parametriza, o veículo é a particularidade (D1) |
| “Mesmo código de ficha” | Código pertence à ficha, não ao modelo |
| “Mesmo preço/markup” | Fora do modelo (§10) e fora do motor de custo desta fase |
| Nome/rótulo das etapas | Rótulo é descritivo; igualdade de rótulo não prova igualdade de processo |

### 2.5 Os três momentos de avaliação

Para não duplicar regra nem divergir de resultado, a compatibilidade é avaliada em **três momentos**, sempre pelo **mesmo serviço puro**:

| Momento | O que é avaliado | O que o usuário vê | Escrita? |
|---|---|---|---|
| **Seleção** (ao escolher o modelo na ficha) | Elegibilidade com o motivo principal | Lista de modelos com selo; `BLOQUEANTE` fica fora do seletor ou desabilitado com motivo; `ALERTANTE` aparece com aviso | nenhuma |
| **Aplicação** (ao aplicar ao rascunho) | Revalidação completa (o estado pode ter mudado entre a seleção e o clique) | Resultado da aplicação: quantas etapas entraram e quais pendências nasceram | cria os filhos do rascunho |
| **Ativação** (ao ativar a versão) | **Não reavalia o modelo** — avalia a ficha, como hoje | Checklist de aptidão de sempre (R-16) | muda status |

> **Por que a ativação não reavalia o modelo:** depois da aplicação, a ficha é autônoma (D4). Reavaliar o modelo na ativação criaria dependência viva — exatamente o que a cópia independente elimina. O que a ativação precisa saber sobre o modelo fica registrado na própria versão (procedência, §4.5).

---

## §3. Matriz de parâmetros por categoria

### 3.1 As quatro categorias

A pergunta central de qualquer modelo é: *o que viaja do modelo para a ficha, e com que grau de autoridade?* A resposta aqui é uma classificação **por campo**, com quatro categorias e sem zona cinzenta:

| Categoria | Semântica | O que acontece na aplicação | O que o operador vê |
|---|---|---|---|
| **COPIADO** | Valor técnico objetivo, que não depende do produto nem do momento | Grava o valor do modelo no rascunho, idêntico | Valor preenchido, sem selo de atenção |
| **RECALCULADO** | Valor que **não pode** ser copiado: depende do item, da unidade, do lote ou do cadastro vivo (custo) | **Não** é copiado; o campo nasce vazio e a ficha deriva no próprio contexto | Campo pendente com explicação (“derivado na ficha”) |
| **CONFIRMADO** | Valor plausível, mas dependente de decisão humana para aquele produto (particularidades, consumos por unidade, base de quantidade) | Copia **como sugestão** e marca o campo como pendente de confirmação | Valor preenchido + marcação “confirmar” |
| **EXCLUSIVO DO ESPECIALISTA** | Só um responsável técnico pode declarar; o modelo apenas **indica que o campo existe** e o motivo | Nunca copia valor; cria a pendência com o rótulo do especialista | Pendência explícita, sem valor |

**Três regras de leitura da matriz:**

1. **RECALCULADO nunca é copiado**, mesmo que o modelo tenha valor — é a materialização da regra de precedência de `04A` §5.2 (“etapa autoritativa”) e do D-2 (custo lido do cadastro no momento do cálculo).
2. **EXCLUSIVO DO ESPECIALISTA não é “campo vazio por falta de dado”** — é um campo que o modelo **proíbe** herdar. Sem essa categoria, o modelo viraria atalho para declarar responsabilidade técnica sem responsável.
3. **CONFIRMADO é o único que pode ser dispensado em bloco**, e apenas se o Gerente autorizar um “aplicar e confirmar depois” (DP-M05); o padrão é confirmação explícita.

### 3.2 Matriz por campo

#### Cabeçalho da versão (7 campos)

| Campo | Categoria | Justificativa |
|---|---|---|
| `base_quantity` | **CONFIRMADO** | O lote base é do produto; o modelo traz um valor típico (ex.: 1.000) que precisa ser aceito |
| `base_unit` | **CONFIRMADO**, com **bloqueio por dimensão** | É a chave de compatibilidade C1: dimensão diferente recusa a aplicação; mesma dimensão exige confirmação |
| `commercial_unit_factor` | **RECALCULADO** | Depende da unidade comercial do **item**, que o modelo não tem |
| `notes` | **CONFIRMADO** | Texto do modelo é ponto de partida, não verdade do produto |
| `effective_from` | **RECALCULADO** | Vigência é ato de publicação da ficha |
| `status` | **RECALCULADO** | Aplicação sempre produz `draft`; nunca herda `active` |
| `origin_version_id` | **RECALCULADO** | Procedência da ficha; ganha companheiro de modelo (§4.5) |

#### Etapa (as 13 propriedades que `cloneChildren` copia hoje)

| Campo | Categoria | Justificativa |
|---|---|---|
| `sequence` | **COPIADO** | Ordem do processo é conhecimento de engenharia |
| `productive_operation_id` | **COPIADO** (C4 bloqueante se inativa/ausente) | Vocabulário de execução |
| `label` | **COPIADO** | Rótulo típico da operação naquele contexto |
| `setup_time_minutes` | **CONFIRMADO** | Tempo de preparação varia por máquina/formato do produto |
| `setup_cost` | **CONFIRMADO** | Dinheiro declarado; exige aceite por produto |
| `setup_cost_mode` | **CONFIRMADO** | A modalidade decide **se o custo é cobrado** (R13-F1/F2) — decisão de engenharia por produto |
| `run_time_minutes` | **CONFIRMADO** | Tempo por unidade é o parâmetro mais sensível a formato/material |
| `is_parallelizable` | **COPIADO** | Característica do processo |
| `is_outsourced` | **COPIADO** | Define se a etapa é terceirizada — conhecimento de engenharia |
| `outsourced_cost` | **EXCLUSIVO DO ESPECIALISTA** | Valor de contrato com terceiro; não se herda entre produtos |
| `outsourced_cost_basis` | **COPIADO** (quando a etapa é terceirizada) | `per_unit`/`per_batch` é estrutura do serviço e muda a conta |
| `outsourced_supplier_name` | **CONFIRMADO** | Fornecedor varia por praça/prazo |
| `notes` | **CONFIRMADO** | Observação é insumo de decisão humana |

#### Recurso da etapa (4 campos)

| Campo | Categoria | Justificativa |
|---|---|---|
| `productive_resource_id` | **COPIADO** (C3/C4: inexistente = bloqueante; inativo = alertante) | É o vínculo que dá sentido ao roteiro |
| `quantity` | **CONFIRMADO** | Multiplicidade simultânea depende do arranjo do produto |
| `is_primary` | **COPIADO** | Papel do recurso na etapa é decisão de engenharia (máx. 1 por etapa — regra de payload) |
| `notes` | **CONFIRMADO** | Texto de apoio |

#### Material da etapa (8 campos)

| Campo | Categoria | Justificativa |
|---|---|---|
| `material_id` | **COPIADO** (mesma regra de C3) | Insumo típico da família |
| `consumption_mode` | **COPIADO** | `per_unit` × `per_batch` é estrutural: muda a fórmula |
| `quantity` | **CONFIRMADO** | Consumo é o parâmetro mais dependente de formato/gramatura |
| `unit` | **CONFIRMADO** (bloqueante se a dimensão for incompatível com o material) | Unidade de consumo é explícita na ficha por decisão do `04A` §5.4 |
| `material_unit_factor` | **RECALCULADO** | Depende da unidade do **cadastro** do material, não do modelo |
| `base_unit_factor` | **RECALCULADO** | Depende do rendimento entre unidade de consumo e `base_unit` da ficha |
| `waste_percent` | **CONFIRMADO** | Perda é política por produto/tiragem |
| `notes` | **CONFIRMADO** | Texto de apoio |

#### Variáveis e particularidades (8 campos)

| Campo | Categoria | Justificativa |
|---|---|---|
| `name`, `source`, `value_type`, `position` | **COPIADO** | Estrutura da particularidade típica |
| `catalog_item_attribute_id` | **RECALCULADO** | Aponta para característica do **item** — não existe no modelo |
| `value` | **CONFIRMADO** | É exatamente o que D1 manda o operador informar |
| `unit` | **COPIADO** | Unidade da particularidade típica |
| `notes` | **CONFIRMADO** | Contexto da particularidade |
| **Efeito sobre custo** | **NÃO EXISTE — nem no modelo nem na ficha** | **DA-05**: variáveis produtivas são descritivas, sem motor de efeito. O modelo não pode criar o que o contrato proíbe |

> **Alerta de expectativa (importante para o Gerente):** como as particularidades **não alteram o custo** (DA-05), um modelo que prometesse “ajustar consumo conforme particularidade” seria **ficção contratual**. Nesta fase o modelo transporta particularidades apenas como **documentação técnica** (§5.2, DP-M06).

### 3.3 Precedência e conflito

| Situação | Regra |
|---|---|
| Rascunho **vazio** recebe modelo | Aplica tudo; nenhuma confirmação pode ser dispensada (D1) |
| Rascunho **já preenchido** recebe modelo | Aplicação **substitui** apenas se o usuário escolher “substituir”; o padrão é **recusar** e exigir descarte do rascunho ou ficha nova (DP-M05) |
| Campo **COPIADO** diverge do cadastro atual (ex.: operação renomeada) | Copia o `id`, não o rótulo do cadastro; rótulo é o do modelo |
| Campo **RECALCULADO** já preenchido no rascunho | Preserva o valor da ficha — recálculo só ocorre na leitura de custo/aptidão, nunca por escrita do modelo |
| Campo **CONFIRMADO** confirmado pelo operador e modelo é **reaplicado** | O valor confirmado **prevalece** (não volta ao valor do modelo); reaplicação exige ato explícito |
| Modelo **revisado** depois da aplicação | **Nada muda** na ficha (D4) — a divergência é apenas informativa (§5.2) |

### 3.4 Precedente de código já existente

Três mecanismos do produto já implementam exatamente as semânticas que a matriz exige — e devem ser **reusados**, não reinventados:

| Semântica | Precedente real | Como se aplica ao modelo |
|---|---|---|
| Cópia campo a campo, sem herança | `TechnicalSheetService::cloneChildren` (:597-664) | A aplicação de modelo é a **mesma** operação, com origem diferente |
| Parâmetro classificado com “declarar ou derivar” | `TechnicalSheetStage::SETUP_COST_MODES` (`stage`, `resource`, `stage_plus_resource`), `chargeDeclaredSetupCost()` | Prova que o produto já sabe distinguir “campo exigido” de “campo derivado do insumo” |
| Comparação estrutural para detectar divergência **sem** dinheiro | `CompositionHasher::compositionHash()` (D-B1-06) | Detecta “o modelo mudou estruturalmente em relação à cópia aplicada” sem que reajuste de `reference_cost` dispare alarme |

> `CompositionHasher` deixa `setup_cost` e `outsourced_cost` **fora** do `composition_hash` (são dinheiro) e os põe no `cost_hash`. Para o modelo isso é ideal: **estrutura** e **preço** produzem alertas diferentes (§5.2).

---

## §4. Estados e ciclo de vida do modelo

### 4.1 Por que o modelo precisa de estado próprio

Se o modelo fosse apenas “a ficha que alguém usa como referência”, três problemas apareceriam imediatamente:

1. **Não haveria o que autorizar** — qualquer ficha serviria de modelo, inclusive uma ficha errada ou incompleta.
2. **Não haveria o que publicar** — o operador não saberia distinguir um modelo “bom para usar” de um “em construção”.
3. **Não haveria o que suspender** — um modelo com erro estrutural continuaria sendo aplicado indefinidamente.

Logo, o modelo precisa de **estado explícito, com transições próprias e registro de autoria**. Isso não implica nova permissão (§7.2 — D6), apenas novo recurso sob a permissão existente.

### 4.2 Os cinco estados

| Estado | Significado | Aplicável a um item? | Editável? |
|---|---|---|---|
| `draft` | Em construção pelo especialista; pode ter lacunas | **Não** | Sim, livremente |
| `in_review` | Enviado para aprovação; congelado para edição | **Não** | Apenas por quem revisa (volta a `draft` ou avança) |
| `published` | Aprovado e **elegível para aplicação** | **Sim** | Não — qualquer alteração exige nova revisão (§4.3) |
| `suspended` | Bloqueado por defeito/obsolescência; histórico preservado | **Não** (aplicações futuras) | Não (só se retorna a `published` ou evolui) |
| `archived` | Retirado de circulação; some do seletor, permanece na trilha | **Não** | Não |

**Propriedades que valem para todos os estados:**

- Um modelo **nunca** é apagado fisicamente enquanto existir versão de ficha com procedência apontando para ele (§4.5). O ciclo de vida é **encerramento**, não exclusão — mesma postura de `discardVersion` para fichas.
- `draft` e `in_review` são **invisíveis para quem vai usar** (operador/produção): só aparecem na tela de gestão de modelos.
- `suspended` é reversível; `archived` é terminal no fluxo normal, mas continua consultável na trilha.

### 4.3 Transições permitidas

| De | Para | Quem decide | Pré-condições verificáveis |
|---|---|---|---|
| `draft` | `in_review` | Especialista | Estrutura mínima: ao menos 1 etapa com operação ativa, nenhuma referência órfã |
| `in_review` | `draft` | Revisor | Nenhuma (devolução com motivo obrigatório) |
| `in_review` | `published` | Aprovador | Passa em `TechnicalSheetReadinessService` (mesmas 15 regras) **mais** as checagens de modelo (§4.6) |
| `published` | `suspended` | Aprovador/Gestor | Motivo obrigatório |
| `suspended` | `published` | Aprovador | Defeito sanado; revalidação completa |
| `published` | `archived` | Gestor | Motivo obrigatório; nenhuma ficha em `draft` aplicando |
| `suspended` | `archived` | Gestor | Motivo obrigatório |
| **qualquer** | `draft` | — | **Proibido**: publicar é ato terminal da versão do modelo; mudança de conteúdo exige **nova revisão** (§4.4) |

> **Por que não existe “voltar a rascunho”:** transformaria um modelo publicado em alvo móvel. Um modelo publicado é uma **fotografia aprovada**; mudar é criar a próxima fotografia — exatamente o mesmo raciocínio de `changeVersionStatus` para fichas.

### 4.4 Imutabilidade e revisão

O modelo tem **versão própria** (`model revision`), e não “um registro que se edita”:

| Aspecto | Regra |
|---|---|
| Publicado | Imutável. Nenhum campo de engenharia pode ser alterado |
| Revisar | Cria **nova revisão** (`revision + 1`) em `draft`, copiando a anterior; a anterior continua `published` e aplicável até a nova ser publicada |
| Publicar nova revisão | A anterior passa a `archived` **automaticamente, após** a nova entrar em `published` (nunca antes, para não haver janela sem modelo) |
| Número da revisão | Sequencial por modelo, sem reuso, sem buraco (mesmo padrão de `TechnicalSheet::nextVersionNumber`) |
| Duas revisões simultâneas em `in_review` | **Proibido** — evita corrida de aprovação |
| Ficha já aplicada com revisão anterior | Intocada (D4). Só recebe **aviso informativo** de que existe revisão mais nova (§5.2) |

**Consequência prática:** o histórico do modelo é auditável por si só. É possível responder “em que revisão esta ficha foi criada” e “o que mudou entre a revisão 3 e a 4” sem depender de log de aplicação.

### 4.5 Rastreabilidade e procedência

Toda versão de ficha criada a partir de um modelo registra **procedência** — sem o quê não há como auditar nem medir adoção:

| Campo de procedência | Conteúdo | Onde vive |
|---|---|---|
| Modelo de origem | Identificador do modelo | Cabeçalho da versão (novo campo) |
| Revisão aplicada | `revision` do modelo no momento da aplicação | Cabeçalho da versão |
| Momento da aplicação | Timestamp | Cabeçalho da versão |
| Autor da aplicação | Usuário que aplicou | `TracksUserAudit` já existente (`created_by`) |
| Hash estrutural aplicado | `CompositionHasher::compositionHash()` da composição resultante | Cabeçalho da versão (comparação em §5.2) |

**Regras de rastreabilidade:**

1. `origin_version_id` (ficha anterior) e procedência de modelo **coexistem** — uma versão pode nascer de outra versão *e* ter recebido modelo. Os dois campos respondem perguntas diferentes.
2. A procedência é **imutável** após a criação da versão: não existe “desvincular modelo”. Desvincular seria reescrever história.
3. Toda transição de estado do modelo gera registro em `AuditLogService` com **motivo obrigatório** em `suspended`/`archived`, atendendo ao requisito de ação atribuível.
4. A aplicação de modelo em ficha também é auditada (`action` própria), com o resultado (`etapas`, `pendências criadas`).

### 4.6 Checagens adicionais para publicar um modelo

Além das 15 regras de aptidão (`TechnicalSheetReadinessService`), publicar um modelo exige:

| # | Checagem | Por quê | Bloqueia publicação? |
|---|---|---|---|
| M1 | Ao menos 1 etapa, com operação ativa e da empresa | Modelo sem etapa não pré-preenche nada | Sim |
| M2 | Nenhum recurso/material inexistente ou inativo | Publicar modelo que já nasce bloqueado é entregar defeito | Sim |
| M3 | `base_unit` declarada e dimensionalmente coerente com todas as unidades de consumo | É a chave de compatibilidade (C1) | Sim |
| M4 | Nenhum campo **EXCLUSIVO DO ESPECIALISTA** com valor | O modelo não pode carregar valor de terceiro | Sim |
| M5 | Nenhuma variável com efeito de custo (`catalog_item_attribute_id` preenchido) | DA-05: efeito não existe | Sim |
| M6 | Justificativa/escopo de aplicação preenchido (família, observação de uso) | Sem isso o modelo vira “ficha genérica” e perde a razão de existir | Sim |
| M7 | `base_quantity` informada | Sem lote base o modelo não orienta consumo | Sim |
| M8 | Consumos por unidade com `unit` explícita | Sem unidade explícita, o cálculo depende de inferência | Sim |

> **M4 e M5 são as checagens que impedem os dois erros mais caros**: herdar preço de terceiro e prometer efeito de particularidade que o motor não tem.

---

## §5. Modelo incompleto, desatualizado ou incompatível

### 5.1 Modelo incompleto

“Incompleto” é o modelo que ainda não passou nas checagens M1–M8 (§4.6). Há duas situações distintas, e a diferença importa:

| Situação | Estado | Efeito |
|---|---|---|
| **Incompleto em construção** | `draft` / `in_review` | Simplesmente não aparece no seletor. Não é erro, é trabalho em andamento |
| **Incompleto publicado** | `published` — **não deveria existir** | Só é possível se as checagens de publicação forem contornadas (ex.: insumo inativado **depois** da publicação). Tratado como **desatualizado** (§5.2) |

**O ponto fundamental:** um modelo publicado que fica incompleto **por mudança no cadastro** não é “reprovado” — é **desatualizado**, e o tratamento é *alerta*, não *exclusão*. Punir o modelo por um insumo inativado no cadastro seria punir o mensageiro.

### 5.2 Modelo desatualizado (stale)

Um modelo publicado pode virar desatualizado por quatro causas, todas detectáveis sem julgamento humano:

| # | Causa | Como se detecta | Consequência |
|---|---|---|---|
| S1 | Insumo (recurso/material) foi **inativado** | Comparação do estado atual do cadastro contra as referências do modelo | Aplicação permitida como **ALERTANTE**: o rascunho nasce com *blocker* de insumo inativo |
| S2 | Operação foi **inativada** | idem (`stage.operation_inactive`) | idem |
| S3 | Composição do modelo mudou em relação à **revisão aplicada** em uma ficha | `composition_hash` da ficha ≠ `composition_hash` da revisão atual | **Aviso informativo** na ficha: “existe revisão mais nova do modelo”. **Nada muda** na ficha (D4) |
| S4 | Custo de um insumo mudou (`reference_cost`) | `cost_hash` diferente | **Nenhum aviso de modelo** — o custo **sempre** é lido do cadastro no cálculo (D-2). Avisar aqui duplicaria o motor |

> **Separação deliberada de S3 e S4:** estrutura ≠ preço. Um modelo “desatualizado” por dinheiro não existe — dinheiro não está no modelo (§3.2, categoria RECALCULADO). Só a estrutura envelhece.

**Regra de ouro do desatualizado:** o sistema **informa**, nunca corrige. Nenhuma ficha é reescrita, nenhum modelo é suspenso automaticamente.

### 5.3 Modelo incompatível

Incompatibilidade é **relativa ao item** (§2), não ao modelo em si. Um modelo é compatível com o item A e incompatível com o item B no mesmo dia. Portanto:

- **Não existe “modelo inválido” no cadastro** — existe modelo **não aplicável àquele item**.
- O veredito de incompatibilidade **não é persistido**: é derivado a cada consulta (o cadastro muda, o veredito muda).
- A única persistência é a **procedência** (§4.5) — o que foi aplicado, quando, por quem.

### 5.4 O que nunca acontece

| Nunca acontece | Por quê |
|---|---|
| Modelo em `draft`/`in_review`/`suspended`/`archived` ser aplicado | Quebraria a razão de existir do estado (§4.2) |
| Modelo suspenso **desfazer** fichas que dele nasceram | D4: cópia independente; suspender impede o futuro, não reescreve o passado |
| Sistema **trocar automaticamente** material inativo por outro | Substituição automática é invenção de engenharia |
| Sistema **converter** unidade de dimensão diferente | Regra de ouro de §2.3 |
| Aplicação **parcial** silenciosa (aplica 8 de 12 etapas) | Aplicação é atômica: tudo ou nada; pendências são explícitas, não omissões |
| Modelo `archived` reaparecer no seletor “porque uma ficha o usou” | Arquivar é decisão de gestão, não sugestão de sistema |

### 5.5 Mensagens ao usuário (contrato de conteúdo)

O texto é decisão de produto (DP-M07), mas o **conteúdo mínimo** é obrigatório:

| Situação | Conteúdo mínimo | Proibido |
|---|---|---|
| Modelo indisponível por estado | Qual estado, e o que fazer (“em aprovação”, “suspenso — fale com o responsável técnico”) | “Modelo inválido” |
| Incompatibilidade bloqueante | Qual dimensão falhou (unidade/insumo/empresa) e a saída | “Não foi possível aplicar” sem motivo |
| Aplicação bem-sucedida com pendências | Quantas etapas entraram **e** quantas pendências nasceram, com link para o checklist | “Modelo aplicado” sozinho |
| Ficha com revisão mais nova do modelo | Que existe revisão nova **e** que a ficha **não** será alterada | Sugerir “atualizar automaticamente” |

---

## §6. Os dois fluxos operacionais

Caso de referência: **item `511`** (“Adesivação de fachada existente”, `square_meter`), **ficha `489`**, **versão `525`** — `draft`, **0 etapas**, **0 configurações comerciais**, nunca ativada (§1.2). Todos os números abaixo são **derivados** de `GRAF-FT-REV-01-A` e servem para comparar os dois caminhos, não para prever resultado de software.

### 6.1 Fluxo A — sem modelo (situação atual)

| # | Passo | Quem faz | O que o sistema faz hoje | Ponto de dor |
|---|---|---|---|---|
| A1 | Perceber que o item novo precisa de roteiro | Produção/engenharia | nada | conhecimento em planilha/cabeça |
| A2 | Abrir o item e criar a ficha | Usuário | `POST /technical-sheets` com `catalog_item_id` → cria cabeçalho + versão 1 `draft` | nenhum |
| A3 | Digitar etapa 1 (operação, tempos, preparação, modalidade) | Especialista | grava | **redigitação integral** |
| A4 | Vincular recursos da etapa | Especialista | grava (limite 50/etapa) | idem |
| A5 | Vincular materiais, modo de consumo, quantidade, unidade, fatores, perda | Especialista | grava (limite 100/etapa) | idem — é o passo mais longo |
| A6 | Informar particularidades | Especialista/operador | grava (limite 50) | idem |
| A7 | Tentar ativar | Usuário | `422` com checklist de aptidão | descoberta tardia de que faltou algo |
| A8 | Corrigir e repetir A3–A7 | Especialista | … | **ciclo de retrabalho** |
| A9 | Item aparece no Comercial | Sistema | `ItemConfigurationOptionsService` libera porque há versão `active` | só depois de A7 passar |

**Resultado medido no caso real:** a ficha `489` parou entre **A5 e A7** — versão `draft`, **0 etapas**, sem aptidão, item invisível no Comercial (R-02), **0 configurações comerciais**. O trabalho não foi “difícil”: foi **não começado**, porque o custo de começar do zero é alto e o retorno é diferido.

### 6.2 Fluxo B — com modelo publicado

O mesmo produto, agora com um modelo “Adesivação de fachada” já publicado pela engenharia:

| # | Passo | Quem faz | O que o sistema faz | Diferença em relação ao fluxo A |
|---|---|---|---|---|
| B1 | Criar a ficha do item | Usuário | `POST /technical-sheets` → versão 1 `draft`, **vazia** | igual a A2 |
| B2 | **Escolher modelo** | Usuário | lista apenas modelos `published` **compatíveis** com `square_meter` (C1), insumos ativos (C3/C4) e da empresa (C6) | **novo** — A3 não tem este passo |
| B3 | Aplicar o modelo | Usuário | cópia atômica: N etapas + recursos + materiais + variáveis entram no rascunho; procedência gravada (§4.5); pendências CONFIRMADO marcadas | substitui **A3–A6** |
| B4 | **Confirmar** base de quantidade, unidade, tempos, consumos e perdas | Operador/especialista (D1) | grava as confirmações; checklist diminui | **substitui** toda a digitação por revisão |
| B5 | Declarar o que é exclusivo do especialista (ex.: custo de terceiro) | Especialista | grava | igual a A, mas **só o que é dele** |
| B6 | Consultar pendências de aptidão | Usuário | checklist R-16 já existente, agora com poucos itens | A7 vira rotina, não surpresa |
| B7 | Ativar a versão | Usuário | `active`; item passa a aparecer no Comercial | A9 |

### 6.3 O que muda de fato (comparação honesta)

| Dimensão | Fluxo A | Fluxo B | Ganho |
|---|---|---|---|
| Decisões de engenharia repetidas | todas, por produto | **zero** — vêm do modelo | estrutural |
| Campos digitados do zero | ~30 por etapa (13 etapa + 4 recurso + 8 material + variáveis) | nenhum; só **confirmação** | alto |
| Risco de esquecer etapa | alto (nada lembra o usuário) | baixo (etapas vêm prontas) | alto |
| Risco de divergência entre produtos iguais | alto | baixo (mesma origem) | médio |
| Descoberta de bloqueio | no fim (A7) | desde o início (B2/B3 mostram pendências) | médio |
| Autonomia do produto | total | total — a ficha continua editável campo a campo (D2) | nenhum |
| Trabalho do especialista | integralmente manual | concentrado em **validar** e no que é **exclusivo** | alto |

> **Honestidade sobre o limite:** o fluxo B **não elimina** o especialista — ele muda o trabalho dele de *digitar* para *validar* e declarar o que só ele pode declarar (§3, categoria EXCLUSIVO). Um modelo mal parametrizado transfere erro para várias fichas de uma vez; por isso as checagens M1–M8 (§4.6) são bloqueantes e a publicação exige a mesma aptidão R-16 da ficha.

### 6.4 O que o fluxo B **não** teria resolvido no caso AM Fachadas

Rigor necessário, porque o caso real é o argumento deste documento:

| Achado do caso | O modelo resolve? | Por quê |
|---|---|---|
| 0 etapas na versão | **Sim** — a origem é o roteiro pronto | pré-preenchimento |
| Item invisível no Comercial | **Sim, por consequência** — com etapas e aptidão, a ativação é possível | mas a ativação continua sendo ato humano (D5) |
| Nenhuma configuração comercial | **Não** — criação de configuração é do Comercial/B2 | fora de escopo (§10) |
| Custo zero dos materiais no dev (D-2) | **Não** — impede homologação numérica, não o fluxo | risco herdado, registrado |
| Falta de mensagem ao usuário no seletor comercial | **Não** — é defeito de UX do Comercial (R-02) | fora de escopo |

> Ou seja: o modelo ataca **a causa** do sintoma (roteiro nunca começado), e **não** os defeitos adjacentes do Comercial e do dado de custo. Prometer mais que isso seria vender o que a fase não entrega.

---

## §7. Inventário: o que se reusa × o que é capacidade nova

### 7.1 Reuso integral (nada novo a inventar)

| # | Capacidade | Onde já existe | Como o modelo usa |
|---|---|---|---|
| R1 | Cópia independente de filhos | `TechnicalSheetService::cloneChildren` (:597-664) | **É** o mecanismo de aplicação. A origem muda (versão anterior × modelo), a operação é a mesma |
| R2 | Criação de versão com próximo número | `TechnicalSheetService::createVersion` (:475), `TechnicalSheet::nextVersionNumber` | Aplicação cria/integra rascunho pelo mesmo caminho |
| R3 | Aptidão e checklist de bloqueio | `TechnicalSheetReadinessService` (15 regras) + `activationBlocked` | Publicar modelo reusa as mesmas regras; aplicar modelo produz pendências nos mesmos códigos |
| R4 | Limites de payload | `ValidatesVersionPayload` (50 etapas, 50 recursos/etapa, 100 materiais/etapa, 50 variáveis) | Modelo respeita **os mesmos** limites: se o modelo é válido, a aplicação nunca estoura |
| R5 | Vocabulário de unidades e dimensões | `UnitVocabulary` (11 unidades, 6 dimensões, `sameDimension`) | Base objetiva de C1 e do bloqueio por dimensão |
| R6 | Detecção de divergência estrutural | `CompositionHasher::compositionHash`/`costHash` | Alerta S3 (§5.2) sem tocar em dinheiro |
| R7 | Modalidade de custo de preparação | `TechnicalSheetStage::SETUP_COST_MODES` + R13-F1/F2 | Parâmetro CONFIRMADO com precedente de “declarar × derivar” (§3.4) |
| R8 | Auditoria | `AuditLogService::log(..., $origin)` | Registro de cada transição e de cada aplicação |
| R9 | Multiempresa | `BelongsToCompany`/`forCompany()` em todo o módulo | C6 e isolamento por padrão, sem código novo |
| R10 | Permissão única do módulo | `productive.technical_sheets` | Nenhuma permissão nova (D6) |
| R11 | Navegação do módulo | `CoreModuleSeeder` (`productive`, 6 entradas) | Uma entrada nova para “Modelos”, no mesmo escopo |
| R12 | Grids e navegação interna da UI | `DataGrid`, `cpanel-tabs` (padrões do workspace) | Tela de modelos nasce no padrão, sem CSS paralelo |

### 7.2 Capacidade nova (inexistente hoje)

| # | Capacidade nova | Natureza | Esforço | Risco principal |
|---|---|---|---|---|
| N1 | Persistência do modelo (cabeçalho, revisão, estado) | Estrutura de dados | médio | revisão/estado mal modelados viram dívida permanente |
| N2 | Persistência do conteúdo do modelo (etapas/recursos/materiais/variáveis) | Estrutura de dados | **alto** — 4 entidades análogas às da versão | duplicação de schema × generalização prematura (DP-M01) |
| N3 | Serviço de compatibilidade (§2) | Regra pura, sem escrita | médio | virar segunda fonte de verdade da aptidão |
| N4 | Serviço de aplicação (cópia modelo → rascunho) | Escrita transacional | médio | aplicação parcial / perda de trabalho do usuário |
| N5 | Marcação de parâmetros CONFIRMADO | Estrutura + UI | médio | modelo de dados de “pendência de confirmação” (DP-M04) |
| N6 | Ciclo de vida (aprovação/publicação/revisão/suspensão) | Fluxo + autorização | médio | **não existe motor de aprovação no produto** (DP-M03) |
| N7 | Procedência na versão da ficha (§4.5) | Colunas no cabeçalho | baixo | migração em tabela com dados vivos |
| N8 | Telas de gestão de modelos | UI | médio-alto | escopo de tela explode sem corte claro |
| N9 | Aplicação a partir da tela da ficha | UI | médio | conciliação com rascunho já existente (§3.3) |

### 7.3 Dependências entre as capacidades novas

```
N1 (modelo + revisão + estado)
 └── N2 (conteúdo do modelo)
      ├── N3 (compatibilidade)  ── depende de R5, R9
      ├── N6 (ciclo de vida)    ── depende de R3, R8
      └── N4 (aplicação)        ── depende de R1, R2, R4, N3, N5
                                   └── N7 (procedência)
                                        └── N9 (UI da ficha)
N8 (UI de modelos) ── depende de N1, N2, N6
```

**Leitura de gestão:** N1 e N2 são fundação (sem elas nada existe); N4 é o valor percebido; N8 e N9 são a superfície. Publicar N1/N2/N4 sem N6 é possível e é a recomendação de corte (§9).

### 7.4 Riscos de dupla fonte de verdade

O maior risco deste tema **não** é técnico — é conceitual:

| Risco | Descrição | Mitigação neste documento |
|---|---|---|
| **DD1** | Modelo e ficha divergirem como “verdade” do roteiro | D4 + §5.2: modelo só informa; ficha decide sempre |
| **DD2** | Compatibilidade virar segunda implementação de aptidão | §2.5: mesma avaliação, três momentos, e a ativação **não** reavalia modelo |
| **DD3** | Parâmetros duplicados (modelo com custo + ficha com custo) | §3.2: `setup_cost`, `outsourced_cost`, custos de insumo são CONFIRMADO/EXCLUSIVO; custo real é sempre do cadastro (D-2) |
| **DD4** | Particularidade prometer efeito inexistente | §3.2/§4.6 M5: `catalog_item_attribute_id` proibido no modelo; DA-05 preservado |
| **DD5** | Modelo virar “ficha paralela” com item embutido | §1.3 item 1: modelo não tem `catalog_item_id` nem unidade comercial |

---

## §8. Decisões

### 8.1 Decisões já fechadas (não reabrir)

| # | Decisão | Origem | Efeito |
|---|---|---|---|
| F1 | Cópia independente, sem herança dinâmica | aprovada (D4) | elimina dependência viva modelo → ficha |
| F2 | Ficha permanece autoritativa | `04A` §5.2 | operação é vocabulário, etapa decide |
| F3 | Particularidades são descritivas | DA-05 | sem motor de efeito nesta fase |
| F4 | Custo real lido do cadastro | D-2 | modelo não carrega `reference_cost` |
| F5 | Sem permissão nova | aprovada (D6) | reuso de `productive.technical_sheets` |
| F6 | Motor de custo intocado | aprovada (D7) | nenhuma fórmula, escala ou bloqueio muda |
| F7 | Modelo não decide preço | `GRAF-COM-01-B` DA-03/DA-08 | nenhum parâmetro comercial |

### 8.2 Decisões pendentes — `DP-M01`…`DP-M12`

Legenda de **impacto** se a decisão ficar aberta: 🔴 bloqueia a fase · 🟠 bloqueia uma parte · 🟡 ajuste posterior possível.

| ID | Pergunta | Opções | Recomendação | Impacto |
|---|---|---|---|---|
| **DP-M01** | Como persistir o conteúdo do modelo? | (a) tabelas próprias clonadas das da versão; (b) reuso polimórfico das tabelas de versão com discriminador; (c) modelo como “versão especial” de uma ficha técnica sem item | **(a)** — isolamento total, integridade referencial clara, zero risco ao motor; custo é duplicação de schema | 🔴 |
| **DP-M02** | Qual o alcance de reutilização? | (a) modelo por família/processo, aplicável a N itens da mesma dimensão de unidade; (b) modelo por item; (c) modelo por cliente | **(a)** — é o que o caso AM Fachadas exige; (b) recria a ficha; (c) não existe no domínio | 🔴 |
| **DP-M03** | Como aprovar/publicar, sem motor de aprovação no produto? | (a) transição direta por permissão existente + auditoria com motivo; (b) introduzir gate de aprovação (nova fase, categoria B/`payload_fingerprint`); (c) publicação automática | **(a) nesta fase**, com segregação “quem cria não publica” habilitável depois (b) | 🔴 |
| **DP-M04** | Como representar “campo pendente de confirmação”? | (a) tabela de confirmações por campo; (b) `json` de campos confirmados na versão; (c) coluna por campo (explosão de colunas) | **(a) ou (b)** — decisão de engenharia na SPEC; (c) reprovada | 🟠 |
| **DP-M05** | Rascunho já preenchido recebe modelo: e aí? | (a) recusa com orientação; (b) substituição com confirmação explícita; (c) mesclagem automática | **(a) por padrão**, (b) como ação explícita; **(c) nunca** | 🟠 |
| **DP-M06** | Particularidades entram no modelo? | (a) sim, descritivas (nome/tipo/unidade/valor sugerido); (b) não | **(a)** — é o veículo da D1 (operador informa particularidades) | 🟠 |
| **DP-M07** | Quais códigos de erro novos? | (a) reusar códigos de aptidão + 3 novos (`model.not_published`, `model.incompatible`, `model.incomplete`); (b) catálogo próprio completo | **(a)** — mínimo indispensável; exige errata de contrato | 🟡 |
| **DP-M08** | Nome do recurso | (a) “modelo produtivo” (`ProductionModel`); (b) “roteiro-modelo”; (c) “template” | **(a)** na entidade, “roteiro-modelo” como rótulo de tela | 🟡 |
| **DP-M09** | Permissão | (a) única (`productive.technical_sheets`); (b) nova (`productive.production_models`) | **(a)** nesta fase (D6); separar depois se houver demanda de segregação | 🟠 |
| **DP-M10** | Modelo suspenso com fichas em rascunho | (a) bloqueia apenas novas aplicações; (b) bloqueia também a ativação de rascunhos que o usaram | **(a)** — (b) viola D4 e pune trabalho já feito | 🟠 |
| **DP-M11** | `outsourced_cost` no modelo | (a) nunca transportar valor; (b) transportar como sugestão confirmável | **(a)** — valor de terceiro não se herda (§3.2) | 🟡 |
| **DP-M12** | Como popular os primeiros modelos? | (a) criar do zero na tela de modelos; (b) “promover ficha ativa a modelo” (usar `cloneChildren` com origem = versão); (c) carga por script | **(b) + (a)** — (b) dá bootstrap imediato e valida a cópia contra conteúdo já homologado | 🟠 |

### 8.3 Por que as três decisões 🔴 bloqueiam de verdade

| Decisão | O que fica impossível sem ela | O que aconteceria se a engenharia decidisse sozinha |
|---|---|---|
| **DP-M01** | Não se sabe se há migração, se há tabelas novas, se o motor enxerga o modelo | Escolher polimorfismo “para economizar” acoplaria o modelo ao `TechnicalSheetVersion` e contaminaria custo/aptidão — o oposto de D7 |
| **DP-M02** | Não se sabe qual filtro o seletor aplica nem o que compõe a compatibilidade | Amarrar modelo a item transforma o recurso em “duplicar ficha”, e o ganho do caso AM Fachadas desaparece |
| **DP-M03** | Não se sabe quem publica nem o que isso exige de autorização | Inventar um gate de aprovação seria criar governança por conta própria; ignorar governança seria publicar roteiro sem responsável |

### 8.4 O que a engenharia **não** pode decidir sozinha

| Tema | Por que é decisão gerencial |
|---|---|
| Quem é o “especialista” (papel nominal) | Define responsabilidade técnica e, potencialmente, exigência legal |
| Se “quem cria pode publicar” | Segregação de funções é política, não arquitetura |
| Se particularidades podem ter efeito de custo algum dia | Muda o motor e o contrato (`04B0` DA-05) |
| Quais famílias de produto têm modelo obrigatório | Política operacional e de treinamento |
| Textos de tela e tom das mensagens | Decisão de produto (§5.5) |

### 8.5 Numeração de decisões — ressalva registrada

As decisões `DP-M01`…`DP-M12` são **numeradas por este documento**. A SPEC `GRAF-FT-MODELO-01` não foi localizada em disco (§0.4) e a numeração de decisões aprovadas (D1–D8) vem do encargo. **Se a SPEC usar outros identificadores, este documento deve ser renumerado** antes de qualquer aprovação — o conteúdo não muda, só os rótulos.

---

## §9. Sequência macro de implementação

### 9.1 Princípio de fatiamento

Cada fase entrega **algo verificável**, tem critério de aceite objetivo e **não** muda o motor de custo, a aptidão existente nem as permissões. A ordem segue a dependência de §7.3.

| Fase | Escopo | Depende de | O que entrega | Critério de aceite (verificável) |
|---|---|---|---|---|
| **F1** | Persistência do modelo e do conteúdo (N1+N2) + promoção de ficha ativa (DP-M12) | DP-M01, DP-M02 | Tabelas, model, serviço de criação a partir de versão existente | Modelo criado por promoção tem exatamente as mesmas etapas/recursos/materiais/variáveis da versão de origem (comparação por `composition_hash`) |
| **F2** | Ciclo de vida e publicação (N6) | F1, DP-M03 | Estados `draft/in_review/published/suspended/archived`, transições auditadas, checagens M1–M8 | Modelo `draft` não aparece no seletor; publicar exige M1–M8; `archived` some e preserva trilha |
| **F3** | Compatibilidade (N3) | F1, DP-M02 | Serviço puro de 6 dimensões com 3 classes | Mesma entrada → mesmo veredito nos três momentos (§2.5); nenhuma escrita na seleção |
| **F4** | Aplicação ao rascunho (N4+N7) | F2, F3, DP-M05 | Cópia atômica, procedência, pendências | Aplicar 2× no mesmo rascunho não duplica (§3.3); falha no meio não deixa resíduo; procedência gravada |
| **F5** | Confirmação de parâmetros (N5) | F4, DP-M04 | Marcação CONFIRMADO, checklist de confirmação | Rascunho com pendência confirmável **não** ativa enquanto houver confirmação aberta |
| **F6** | Telas (N8+N9) | F2–F5 | Gestão de modelos + aplicar na ficha | Fluxo B do §6.2 executável ponta a ponta no caso AM Fachadas |

### 9.2 Corte mínimo recomendado (MVP do recurso)

Se o Gerente quiser valor com o menor número de fases, a combinação **F1 + F3 + F4** já entrega o essencial: modelo promovido de ficha ativa, veredito de compatibilidade e aplicação atômica com procedência. O que se perde:

| Sem | Perda concreta |
|---|---|
| F2 (ciclo de vida) | qualquer modelo vira aplicável — sem `published` não há curadoria; **recomendação: não cortar F2**, apenas simplificá-la para `draft` × `published` × `archived` |
| F5 (confirmação) | rascunho pode ser ativado sem revisão dos parâmetros CONFIRMADO — **risco de D1 não cumprida** |
| F6 (telas) | aplicação só por API/roteiro — sem operação real |

> **Conclusão de gestão:** F2 e F5 não são “extras de conforto” — são o que sustenta as decisões aprovadas D1 e D5. Cortar F6 é possível tecnicamente, mas posterga o benefício.

### 9.3 Riscos por fase

| Fase | Risco | Probabilidade | Impacto | Mitigação obrigatória |
|---|---|---|---|---|
| F1 | Duplicar schema e depois precisar de generalização | média | médio | tabelas próprias com nomes claros; nenhuma FK cruzada com o motor |
| F1 | Promoção de ficha ativa copiar conteúdo inconsistente | baixa | alto | promoção só de versão `active` e apta (R-16 verde) |
| F2 | Publicar modelo com insumo que será inativado amanhã | alta | baixo | §5.2: alerta, nunca suspensão automática |
| F3 | Compatibilidade divergir da aptidão | média | alto | mesmo vocabulário de códigos (DP-M07) e teste de equivalência entre os três momentos |
| F4 | Aplicação parcial deixar rascunho sujo | média | alto | transação única + validação prévia completa (§2.3) + limite de payload (R4) |
| F4 | Sobrescrever trabalho do usuário | média | **alto** | DP-M05: recusa por padrão |
| F5 | Confirmação virar “clicar em confirmar tudo” | alta | alto | confirmação por campo com valor visível; nenhuma ação em bloco no MVP |
| F6 | Escopo de tela crescer | alta | médio | F6 entrega **duas** telas: lista/detalhe de modelos e ação “aplicar modelo” na ficha |
| todas | Regressão no motor de custo | baixa | **crítico** | suíte oficial + `CompositionHasher` intocado; nenhuma alteração em `TechnicalSheetCostService` |

### 9.4 Restrições invioláveis da implementação futura

| # | Restrição | Verificação |
|---|---|---|
| X1 | Nenhuma alteração de fórmula, escala, arredondamento ou bloqueio do motor | diffs em `TechnicalSheetCostService`/`Cost/*` = 0 |
| X2 | Nenhuma alteração nas 15 regras de aptidão existentes | `TechnicalSheetReadinessService` intocado; modelo usa as regras, não as reescreve |
| X3 | Nenhuma permissão nova nem alteração de concessões | `CoreModuleSeeder`, `PermissionService` e matriz de perfis intocados |
| X4 | Nenhum parâmetro comercial no modelo | busca por markup/margin/price no recurso = 0 |
| X5 | Multiempresa em toda consulta | `forCompany()` obrigatório; teste de isolamento |
| X6 | Aplicação nunca estende limites de payload | modelo válido ⇒ aplicação dentro de 50/50/100/50 |
| X7 | Nenhuma herança reversa (ficha → modelo) | editar ficha nunca altera modelo |

---

## §10. Fronteiras de escopo

### 10.1 Dentro do escopo deste planejamento

| Tema | Onde |
|---|---|
| Definição funcional do modelo produtivo | §1.3 |
| Critérios de compatibilidade | §2 |
| Matriz de parâmetros por categoria | §3 |
| Estados, ciclo de vida, revisão e rastreabilidade | §4 |
| Tratamento de modelo incompleto/desatualizado/incompatível | §5 |
| Fluxos operacionais com e sem modelo (caso AM Fachadas) | §6 |
| Inventário de reuso × capacidade nova e riscos de dupla verdade | §7 |
| Decisões pendentes e sequência macro com critérios de aceite | §8, §9 |

### 10.2 Fora do escopo (e por quê)

| Fora | Por quê |
|---|---|
| **Motor de custo** (`TechnicalSheetCostService`, `Cost/*`, D-2, R-16) | Decisão D7; qualquer mudança aqui exige fase própria com homologação numérica (E-01 pendente) |
| **Aptidão R-16 e seus 15 códigos** | Modelo **consome** as regras; reescrevê-las seria dupla fonte (DD2) |
| **Comercial / B2 / configuração comercial** | O modelo torna o item configurável **por consequência** da ativação da ficha; criar configuração é do Comercial |
| **Precificação** (markup, margem, preço) | DA-03 do `GRAF-COM-01-B`: nenhum parâmetro presumido |
| **Motor de aprovação por agente** (categoria A/B/C, `payload_fingerprint`) | Não existe no produto (`grep approval` → 0); seria outra fase (mesma situação do `D-0` do `F4-HTTP-01`) |
| **Efeito de particularidade sobre custo** | Proibido por DA-05; se algum dia existir, muda contrato e motor |
| **Importação/exportação de modelo** (planilha, JSON, catálogo externo) | Não foi pedido; adicionaria superfície de contrato sem valor comprovado |
| **Versionamento do item de catálogo** | O item é do módulo de Cadastros; o modelo não o altera |
| **Telas** | F6 da sequência macro; nenhum layout é decidido aqui |
| **Migração de dados históricos** | Sem modelo hoje, não há o que migrar; `DP-M12` cobre o bootstrap |

### 10.3 Relação com fases já entregues ou em aberto

| Fase | Relação com este documento |
|---|---|
| `GRAF-BASE-04A` / `04B` / `04B0` | Base conceitual (precedência da etapa, DA-05) — **preservada** |
| `GRAF-BASE-04.R13` (F1–F3) | `setup_cost_mode` e decomposição da preparação são **parâmetros CONFIRMADO** do modelo; nenhuma regra nova |
| `GRAF-COM-B1-F4-HTTP-01` | Parou em STOP por falta de contrato de aprovação; este documento **não** resolve aquela lacuna (§10.2) |
| `GRAF-FT-REV-01-A` | Origem do caso AM Fachadas e dos riscos R-01/R-02/R-03 |
| `GRAF-UX-03` (F0–F4) | Padrões de tela que a F6 deve seguir (`DataGrid`, `cpanel-tabs`, pendências navegáveis) |

### 10.4 Riscos herdados que continuam valendo

| Risco | Situação | Efeito no modelo |
|---|---|---|
| **R-02** — item ativo e não configurável sem mensagem no seletor comercial | aberto | o modelo aumenta a chance de versão ativa, mas **não** corrige a UX do Comercial |
| **D-2** — custo zero nos materiais do dev | aberto | impede homologação **numérica**; não impede o fluxo de modelo |
| **E-01** — autorização para custear material vinculado | pendente do Gerente | pré-requisito para provar que o fluxo B chega a custo correto |
| **R-01/R-03** (REV-01-A) | registrados | acompanhar: se forem de aptidão, podem afetar a promoção de ficha a modelo (F1) |

---

## §11. Como avaliar este planejamento

### 11.1 Rastreabilidade pergunta → resposta

| Pergunta do §0.1 | Respondida em | Resposta em uma linha |
|---|---|---|
| 1. O que é um modelo produtivo | §1.3 | Roteiro de engenharia reutilizável, versionado, sem item, que pré-preenche o rascunho |
| 2. Quando um modelo serve | §2 | Seis dimensões objetivas com três classes (bloqueante/alertante/informativo) e ordem determinística |
| 3. O que é transportado e com que autoridade | §3 | Quatro categorias por campo: COPIADO, RECALCULADO, CONFIRMADO, EXCLUSIVO DO ESPECIALISTA |
| 4. Como nasce, é aprovado, revisado e suspenso | §4 | Cinco estados, transições com pré-condições, revisão imutável, procedência registrada |
| 5. O que acontece se incompleto/desatualizado/incompatível | §5 | Incompleto não aparece; desatualizado alerta sem corrigir; incompatível é relativo ao item e não se persiste |
| 6. Diferença operacional modelo × manual | §6 | Modelo substitui a digitação (A3–A6) por confirmação (B4) e antecipa a descoberta de bloqueio |

### 11.2 Checklist de aceite do documento

| # | Critério | Como verificar |
|---|---|---|
| V1 | Toda afirmação sobre o código tem âncora (arquivo/linha ou símbolo) | §0.2, §1.1, §3.4, §7.1 |
| V2 | Nenhuma decisão já aprovada foi contrariada | §1.4 e §8.1 conferem D1–D8 uma a uma |
| V3 | Nenhuma promessa além do contrato atual | §3.2 (efeito de particularidade), §5.2 (S4), §10.2 |
| V4 | Todo caso real citado está marcado como herdado | §0.3 item 4, §0.4, §1.2, §6 |
| V5 | Toda pendência tem recomendação explícita | §8.2 |
| V6 | Toda fase tem critério de aceite verificável | §9.1 |
| V7 | Escopo e não escopo explícitos | §10.1/§10.2 |
| V8 | Nenhum artefato de implementação produzido | §0.5 e `git status` no fechamento |

### 11.3 O que **não** se pode concluir deste documento

| Não se pode concluir | Por quê |
|---|---|
| “O caso AM Fachadas será resolvido” | A medição é herdada e o efeito depende de implementação + dados de custo (D-2) |
| “O modelo vai reduzir custo em X%” | Nenhuma medição de tempo foi feita nesta fase |
| “A arquitetura está fechada” | `DP-M01`/`DP-M02`/`DP-M03` estão abertas e mudam o desenho |
| “Basta implementar F1–F6” | F1–F6 são macro; cada uma exige SPEC própria com contrato |
| “Particularidades vão ajustar custo” | DA-05 proíbe; §3.2 registra explicitamente |

---

## §12. Veredito e pendências

### 12.1 Veredito

> **APTO COMO PLANEJAMENTO — IMPLEMENTAÇÃO NÃO AUTORIZADA.** O documento responde às seis perguntas do §0.1 com base no código real, classifica cada parâmetro, define o ciclo de vida e os critérios de compatibilidade, demonstra os dois fluxos no caso AM Fachadas e fixa uma sequência macro com critérios de aceite. A capacidade **não existe** hoje: não há modelo, não há tabela, não há rota, não há motor de aprovação. A recomendação de menor risco é **reusar a cópia independente existente** (`createVersion`/`cloneChildren`) e **não** criar herança dinâmica.

**Três decisões precisam ser tomadas antes de qualquer SPEC**: `DP-M01` (persistência), `DP-M02` (alcance) e `DP-M03` (aprovação). As demais podem ser resolvidas durante a SPEC da fase correspondente.

### 12.2 Pendências para o Gerente

| ID | Pendência | Bloqueia | Ação esperada |
|---|---|---|---|
| **P01** | Responder `DP-M01`, `DP-M02`, `DP-M03` | toda a implementação | decisão única, por escrito |
| **P02** | Confirmar a numeração canônica das decisões contra a SPEC `GRAF-FT-MODELO-01` | aprovação formal do documento | enviar a SPEC ou autorizar a numeração deste documento |
| **P03** | Responder `DP-M04`…`DP-M12` | F2, F4, F5, F6 | decisão por fase, não precisa ser em bloco |
| **P04** | Autorizar (ou não) `E-01` — custear material vinculado no dev | homologação **numérica** do fluxo B | decisão de dados, fora desta fase |
| **P05** | Definir quem é o “especialista” e se “quem cria pode publicar” | `DP-M03` e as checagens M4 | decisão gerencial |
| **P06** | Autorizar a produção das SPECs de F1…F6 | execução | comando formal de fase |

### 12.3 Declarações finais

1. **Nenhum código foi escrito.** Não houve criação ou alteração de arquivo em `backend/`, `frontend/`, `infrastructure/`, migrations, seeders, rotas, requests, models, services ou testes.
2. **Nenhuma alteração de banco.** Nenhuma migration criada, nenhuma consulta de escrita executada. Os containers de banco estavam parados (§0.3), portanto nenhuma leitura de dados foi feita nesta rodada.
3. **Nenhuma mudança de arquitetura.** O documento propõe reuso do mecanismo existente; nada foi alterado no desenho vigente.
4. **Nenhum commit, push, deploy, build ou suíte.** O único artefato é este `.md`.
5. **Nada foi decidido em nome do Gerente.** Toda escolha de engenharia está marcada como recomendação; as decisões gerenciais estão isoladas em §8.4.
6. **F1–F6 não foram iniciadas.** O produto segue sem o recurso “modelo produtivo”.
