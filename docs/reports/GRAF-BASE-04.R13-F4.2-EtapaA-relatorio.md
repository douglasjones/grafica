# GRAF-BASE-04.R13-F4.2 — Etapa A: proposta de dados para homologação integrada

**Data:** 26 de outubro de 2026
**Escopo:** Etapa A (somente leitura) do F4.2 — levantar, com IDs e valores exatos, o que precisa existir no ambiente de desenvolvimento para homologar o R13 ponta a ponta (etapas em `stage`, `resource` e `stage_plus_resource`) **sem** alterar motor, fórmulas, persistência, telas ou dados.
**Classificação da entrega:** **CONCLUÍDA (Etapa A)** — proposta fechada, **nada foi alterado** no banco, no código ou nos containers. A **Etapa B depende de aprovação explícita** do Gerente.
**Evidências:** `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/`
— `r13f42-db-snapshot.txt` (snapshot somente leitura, 10 consultas)
— `r13f42-calc.mjs` (calculadora independente do motor, BcMath escala 12/truncado)
— `r13f42-expected-tables.md` (saída completa da calculadora)
— `r13f42-expected.json` (valores esperados por cenário, já na precisão exibida: 4 casas para dinheiro, 6 para custo unitário)

— `r13f42-snapshot.sql` (as 10 consultas, somente `SELECT`)
— `r13f42-check-report.mjs` (confere que **todo** valor do JSON aparece neste relatório)

Para reproduzir: `node r13f42-calc.mjs` na pasta de evidências regrava `r13f42-expected-tables.md` (via stdout) e `r13f42-expected.json`; `node --check r13f42-calc.mjs` valida a sintaxe. O snapshot é regerado com `r13f42-snapshot.sql` (nenhum `INSERT`/`UPDATE`/`DELETE`) e **não** altera nada. `node r13f42-check-report.mjs` retorna exit 0 quando os **218** valores esperados estão presentes neste relatório (execução desta etapa: `218 verificados | 0 ausentes`, exit 0).

---

## 1. Regra da etapa e o que foi feito

| Item | Situação |
| --- | --- |
| Escritas em banco | **0** — apenas `SELECT`; guarda de leitura no comando usado |
| Alterações de código | **0** |
| Novos registros | **0** (nem ficha, nem versão, nem material) |
| Chamadas de API de negócio | **0** (nenhum `POST`/`PUT`/`PATCH`/`DELETE`) |
| Containers | intocados |
| Commit / migration / deploy | não houve |

O levantamento foi feito em três frentes independentes, para não depender de uma única leitura:

1. **Banco de desenvolvimento** (`gpros_grafica_dev`, MySQL 8 do container `gpros_grafica_dev_mysql`), com 10 consultas somente leitura que cobrem fichas, versões, etapas, vínculos de material e de recurso, cadastro de materiais, cadastro de recursos, **mapa de uso compartilhado** e marcas de tempo para provar não-escrita.
2. **Motor de custo lido na fonte** — `TechnicalSheetCostService::calculate` (ordem dos portões), `zeroCostBlockers` (D-2), `computeStage` (C2/C3, modalidade, parcelas) e `computeMaterial` (C6, `f_m`; `f_b` **não** entra). Consulta inicial por **CodeGraph** (`codegraph_explore`), complementada por leitura direta das faixas 100–200, 262–400 e 426–481.
3. **Calculadora independente** (`r13f42-calc.mjs`), que reimplementa o motor com `BigInt` na escala 12 e truncamento (mesma semântica de `BcMath`) e **confere com uma segunda implementação em ponto flutuante**: 60 combinações, **0 divergências** acima de R$ 0,0001 (`## D` da saída). Ela é o que transforma "achismo" em valor esperado auditável para a Etapa B.

> Nada aqui foi copiado de memória: todos os números abaixo vêm do snapshot (`r13f42-db-snapshot.txt`) e do cálculo (`r13f42-expected-tables.md`).

**Prova de não-escrita (repetida ao fim da etapa):** o snapshot foi reexecutado depois de toda a análise e comparado com o arquivo gravado — `diff` **idêntico byte a byte**. Comando usado (somente leitura):

```
docker exec -i gpros_grafica_dev_mysql sh -c \
  'mysql -N -B --default-character-set=utf8mb4 -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' \
  < r13f42-snapshot.sql | diff r13f42-db-snapshot.txt -
```

(`--default-character-set=utf8mb4` é obrigatório: sem ele o travessão dos nomes vem como byte de substituição e o `diff` acusa diferença falsa.)

---

## 2. Estado atual comprovado do ambiente

### 2.1 Fichas, versões e etapas (5 fichas de homologação)

| Ficha | Código | Versão ativa | Base (Q de 1 lote) | Etapa | `setup_cost` | Modalidade | Prep. (min) | Execução (min) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 28 | HML04B-407447 | v32 (id 32) | 1.000 `unit` | 26 | 25,5000 | `stage` | 30,00 | 2,0000 |
| 30 | HML04B-DIG-407447 | v35 (id 35) | 1 `thousand` | 28 | 35,0000 | `stage` | 20,00 | 0,0500 |
| 31 | HML04B-ACM-407447 | v36 (id 36) | 1 `square_meter` | 29 | 40,0000 | `stage` | 15,00 | 2,5000 |
| 32 | HML04B-LUM-407447 | v37 (id 37) | 1 `unit` | 30 | 60,0000 | `stage` | 30,00 | 45,0000 |
| 33 | HML04B-ADE-407447 | v38 (id 38) | 1 `unit` | 31 | 35,0000 | `stage` | 25,00 | 60,0000 |

Rascunhos existentes: ficha 28 → v43 (id 43, etapa 36); ficha 30 → v44 (id 44, sem etapa). **Nenhum deles é usado** para calcular (D-5: rascunho responde 409).

### 2.2 Materiais vinculados — todos com custo zero

| Material | Código | Unidade | `reference_cost` | `cost_updated_at` |
| --- | --- | --- | --- | --- |
| 2 | HML04B-PAPEL (papel couché 300 g) | `sheet` | **0,0000** | 2026-10-21 |
| 3 | HML04B-ACM (placa ACM 3 mm) | `square_meter` | **0,0000** | 2026-10-21 |
| 4 | HML04B-LED (módulo LED branco) | `unit` | **0,0000** | 2026-10-21 |
| 5 | HML04B-ADESIVO (adesivo vinílico) | `square_meter` | **0,0000** | 2026-10-21 |

### 2.3 Recurso vinculado — preparação fixa zero

| Recurso | Código | `hourly_cost` | `fixed_setup_cost` | `capacity_review_required` | Vínculos |
| --- | --- | --- | --- | --- | --- |
| 1 | HML-BASE02 (impressora digital HML) | 192,4000 | **0,0000** | 1 | 6 vínculos (5 fichas, 6 versões) |
| 9 | HML-021A (impressora digital HML 02.1) | 190,5000 | 45,9000 | 0 | **nenhum** |

### 2.4 Uso compartilhado (raio de colisão)

| Material | Fichas | Versões | Vínculos | Mapa |
| --- | --- | --- | --- | --- |
| 2 | 2 | 3 | 3 | f28/v1#32 (active), f30/v1#35 (active), f28/v7#43 (draft) |
| 3 | 1 | 1 | 1 | f31/v1#36 (active) |
| 4 | 1 | 1 | 1 | f32/v1#37 (active) |
| 5 | 2 | 3 | 3 | f28/v1#32 (active), f33/v1#38 (active), f28/v7#43 (draft) |

### 2.5 Por que nada calcula hoje

O motor avalia, nesta ordem: 404 (ficha descartada) → 409 (`version.not_active`) → aptidão do 04.B (R-16) → **D-2** (`material.zero_cost` / `stage.resource_zero_cost`) → 422. A aptidão do 04.B está **limpa** nas 5 versões (prova indireta: a H01 recebeu `material.zero_cost`, e `calculate` só chega ao D-2 quando a aptidão devolve zero pendências — `TechnicalSheetCostService:110-114`). Logo **o único bloqueio é o D-2**: as 5 versões ativas usam 4 materiais, todos com `reference_cost = 0,0000`, e o D-2 emite uma pendência por vínculo.


---

## 3. As três lacunas que impedem a homologação integrada

| # | Lacuna | Prova | Efeito |
| --- | --- | --- | --- |
| **L1** | Nenhuma versão ativa atravessa o **D-2** | 4 materiais, todos `reference_cost = 0,0000`, um por vínculo | `/cost` responde **422** com `material.zero_cost` em 5/5 versões ativas → nenhum total é exibido |
| **L2** | A **preparação dos recursos** é sempre R$ 0,00 | recurso 1 (`HML-BASE02`) tem `fixed_setup_cost = 0,0000` | `resource` e `stage_plus_resource` não têm parcela de recurso para cobrar → a diferença entre as três modalidades não aparece na tela |
| **L3** | Nenhuma etapa está em `resource` nem em `stage_plus_resource` | as 6 etapas (5 ativas + 1 rascunho) estão em `stage` | 2 das 3 modalidades do R13 não têm **nenhum** caminho observável na tela, ainda que o motor as implemente (e os testes de backend as cubram) |

**Consequência:** sem resolver L1, a tela nunca mostra número; sem L2+L3, mesmo com números, só a modalidade `stage` fica visível. A homologação integrada do F4.2 precisa das três.

**O que já está garantido (não precisa mexer):** aptidão do 04.B limpa nas 5 versões, uma única versão ativa por ficha, vínculos de material com unidade compatível, recurso ativo com `hourly_cost` preenchido, operação produtiva ativa (id 5), permissões de `view`/`update` do usuário de homologação.

---

## 4. Proposta de alteração mínima (para aprovação)

Sete escritas, todas em **cadastro** (nenhuma no motor, nenhuma em código), mais uma criação opcional de ficha. Os valores foram escolhidos **distintos entre si** (2,3470 / 187,4500 / 12,7500 / 38,9000) justamente para que qualquer troca de material na tela apareça como diferença numérica — não como coincidência.

### 4.1 Bloco M — custo de referência dos materiais (desbloqueia L1)

| # | Registro | Campo | De | **Para** | Por quê |
| --- | --- | --- | --- | --- | --- |
| **M1** | `materials` id **2** — HML04B-PAPEL (papel couché 300 g, `sheet`) | `reference_cost` | `0,0000` | **`2,3470`** | remove `material.zero_cost` de f30/e28 e de f28/e26 |
| **M2** | `materials` id **3** — HML04B-ACM (placa ACM 3 mm, `square_meter`) | `reference_cost` | `0,0000` | **`187,4500`** | remove `material.zero_cost` de f31/e29 |
| **M3** | `materials` id **4** — HML04B-LED (módulo LED, `unit`) | `reference_cost` | `0,0000` | **`12,7500`** | remove `material.zero_cost` de f32/e30 |
| **M4** | `materials` id **5** — HML04B-ADESIVO (adesivo vinílico, `square_meter`) | `reference_cost` | `0,0000` | **`38,9000`** | remove `material.zero_cost` de f33/e31 e de f28/e26 |

- **Como aplicar:** tela *Cadastros → Materiais → editar → Custo de referência*, ou `PUT /api/v1/materials/{id}` com o payload completo (o request exige os demais campos). O caminho pela tela é preferível: registra histórico e autoria de forma natural.
- **Efeitos colaterais automáticos:** nova linha em `material_cost_history` (o valor anterior `0,0000` fica registrado, nada é apagado) e `materials.cost_updated_at` (coluna `DATE`) passa a 26/10/2026. Não existe `cost_updated_by` na tabela — a autoria fica no histórico e na auditoria.
- **Rollback:** `PUT` com `reference_cost = 0,0000`. Volta ao estado funcional anterior; **não** apaga o histórico (ficam 3 linhas por material: 0 → X → 0).

### 4.2 Bloco R — preparação fixa do recurso (desbloqueia L2)

| # | Registro | Campo | De | **Para** | Por quê |
| --- | --- | --- | --- | --- | --- |
| **R1** | `productive_resources` id **1** — HML-BASE02 (impressora digital HML, R$ 192,4000/h) | `fixed_setup_cost` | `0,0000` | **`22,7500`** | dá parcela de preparação **dos recursos** a todas as 5 fichas de uma vez; é o recurso já vinculado às 6 etapas |

- **Efeitos colaterais:** nova linha no histórico (`productive_resource_cost_history`); `cost_updated_at` (DATE) do recurso. **`hourly_cost` não muda** (segue 192,4000), então a parcela de tempo permanece igual e a diferença observada na tela é exatamente a preparação.
- **`capacity_review_required = 1`** já está ligado hoje e **não** bloqueia o cálculo (não aparece em `zeroCostBlockers`); produz apenas aviso de cadastro. Não é necessário mexer.
- **Rollback:** `PUT` com `fixed_setup_cost = 0,0000`.
- **Alternativa R2 (prova sem tocar no cadastro do recurso):** vincular o recurso **9** (HML-021A, R$ 190,5000/h, `fixed_setup_cost = 45,9000`, hoje **sem nenhum vínculo**) à etapa 30 de f32. Cria vínculo, muda a composição da etapa e exige **versão nova + ativação** — mais escritas e reversão mais difícil (a v37 não volta a `active`). Números em f32 com R2, 1 lote: `stage` R$ 454,1850 · `resource` R$ 440,0850 · `stage_plus_resource` R$ 500,0850; com 2 lotes: R$ 813,1200 · R$ 784,9200 · R$ 904,9200.

### 4.3 Bloco MO — cobertura das três modalidades (desbloqueia L3)

A versão ativa de cada ficha tem **uma** etapa, e todas em `stage`. Trocar a modalidade de uma etapa existente exige criar versão nova **e ativar** (a versão ativa de hoje vira `inactive` e não volta a ser ativa sem outra versão nova). Há dois caminhos:

| Opção | O que é | Escritas | Reversibilidade | Veredito |
| --- | --- | --- | --- | --- |
| **MO (recomendada)** | Criar **uma ficha nova** de homologação, com **uma única versão ativa e 3 etapas**, uma por modalidade | ficha + versão + 3 etapas + ativação | descartável: `DELETE` da ficha (soft delete) ou simplesmente mantê-la como dado de homologação; **não toca** nenhuma das 5 fichas 04.B | ✅ cobre as 3 modalidades em 1 versão, sem inativar nada |
| MO' (alternativa) | Ciclos "criar versão → mudar modalidade → ativar" em f32 e f33 | 2 versões novas + 2 ativações (inativa v35/v38) | a v35/v38 não volta a `active`; restaurar exigiria outra versão nova | ⚠️ mais caro e com dívida de estado |

**Especificação de MO** (valores já calculados na seção 6.3):

| Item | Valor |
| --- | --- |
| Ficha | nova, do item de catálogo **4** (HML04B-ACM — Placa ACM 3 mm, ativo). Fichas 28/29/33 já compartilham o item 6, então compartilhar item **não** é bloqueio |
| Unidade base / quantidade base | `square_meter` / `1` |
| Operação produtiva das 3 etapas | **5** (HMLF01-N-OP1494329) — a mesma das 6 etapas atuais |
| Material das 3 etapas | **3** (HML04B-ACM), `material_unit_factor` nulo → **sem conversão** |
| Recurso das 3 etapas | **1** (HML-BASE02), quantidade 1,0 (aplicar R1 antes) |
| Etapa 1 | modalidade **`stage`** · `setup_cost` 40,00 · prep 15 min · execução 2,5 min/lote · 1,05 m² · perda 5% |
| Etapa 2 | modalidade **`resource`** · `setup_cost` declarado 60,00 (**informativo**) · prep 30 min · execução 45 min/lote · 1,00 m² · perda 0% |
| Etapa 3 | modalidade **`stage_plus_resource`** · `setup_cost` 35,00 · prep 25 min · execução 60 min/lote · 2,00 m² · perda 0% |

Sequência de criação (a mesma que a tela usa): `POST /api/v1/technical-sheets` → `POST /api/v1/technical-sheets/{id}/versions` (rascunho) → `PUT /api/v1/technical-sheets/{id}/versions/{vid}` com as 3 etapas → `PATCH /api/v1/technical-sheets/{id}/versions/{vid}/status` com `{"status":"active"}` (o request só aceita `active`/`inactive`). Enquanto for rascunho, `/cost` responde **409** (D-5) — comportamento esperado e útil como asserção negativa.

### 4.4 Matriz de cobertura resultante

| Modalidade | Onde é observada | Parcela de etapa | Parcela de recurso |
| --- | --- | --- | --- |
| `stage` | f31 v36/e29 · f32 v37/e30 · f33 v38/e31 · f30 v35/e28 · f28 v32/e26 + MO etapa 1 | **cobrada** | informativa (R$ 22,75 × lotes) |
| `resource` | MO etapa 2 | informativa (R$ 60,00 declarados) | **cobrada** (R$ 22,75 × lotes) |
| `stage_plus_resource` | MO etapa 3 | **cobrada** | **cobrada** |

### 4.5 O que a proposta **não** inclui (limite de escopo)

- Nenhuma alteração de código, migration, seeder, permissão ou container.
- Nenhuma mudança de `setup_cost_mode` nas 5 fichas 04.B (MO resolve as modalidades sem isso).
- Nenhum item de catálogo novo, operação produtiva nova, unidade nova ou conversão nova.
- Nenhum material ou recurso novo (usa os 4 materiais e o recurso já existentes).
- **Nenhum ajuste para forçar o legado V15/AM-01** — ver seção 8.

---

## 5. Raio de colisão, efeitos colaterais e rollback

### 5.1 Quem é afetado por cada escrita

| Escrita | Fichas/versões afetadas | Registros alterados | Observação |
| --- | --- | --- | --- |
| M1 (material 2) | f28/v32 (e rascunho v43) · f30/v35 | `materials` 2 + histórico + `cost_updated_at` | material **compartilhado** por 2 fichas: o custo sobe nas duas |
| M2 (material 3) | f31/v36 | `materials` 3 + histórico | raio de 1 ficha |
| M3 (material 4) | f32/v37 | `materials` 4 + histórico | raio de 1 ficha |
| M4 (material 5) | f28/v32 (e rascunho v43) · f33/v38 | `materials` 5 + histórico | material **compartilhado** por 2 fichas |
| R1 (recurso 1) | as 5 fichas (6 vínculos) | `productive_resources` 1 + histórico | **maior raio**: entra em toda etapa existente |
| MO (ficha nova) | só a própria ficha | `technical_sheets` + `technical_sheet_versions` + 3 `technical_sheet_stages` + 3 vínculos de material + 3 de recurso | isolado; nenhum registro pré-existente é alterado |

Nenhuma dessas escritas toca `technical_sheet_versions`, `technical_sheet_stages`, vínculos existentes ou `setup_cost_mode` de etapa alguma.

### 5.2 O que **não** é reversível

- Linhas de histórico (`material_cost_history`, `productive_resource_cost_history`) e trilha de auditoria — permanecem, por desenho.
- Uma versão inativada por MO' não volta a `active`; para "desfazer" seria preciso outra versão nova.
- A própria ficha criada por MO: `DELETE /api/v1/technical-sheets/{id}` faz *soft delete* (`TechnicalSheet` usa `SoftDeletes`) e exige a permissão `delete`; as versões continuam no banco, inacessíveis pela API. Se o desejo for banco "como antes", a alternativa é aceitar a ficha como dado de homologação (é o que já existe para as 5 fichas 04.B).

### 5.3 Procedimento de rollback completo

1. `PUT /api/v1/materials/{id}` para os ids 2, 3, 4 e 5, com `reference_cost = 0,0000` (permissão `productive.materials,update`).
2. `PUT /api/v1/productive-resources/1` com `fixed_setup_cost = 0,0000` (permissão `productive.resources,update`).
3. `DELETE /api/v1/technical-sheets/{id}` da ficha MO, se aprovado descartá-la (permissão `productive.technical_sheets,delete`).
4. Reexecutar as 10 consultas de `r13f42-db-snapshot.txt` e comparar com o snapshot de hoje (que fica versionado como evidência) — os valores de **negócio** voltam idênticos; só histórico e marcas de tempo diferem.

### 5.4 Custo de não fazer nada

Sem essas escritas, o R13-F4.2 só pode ser homologado no observável (o 422 do D-2 e o 409 do D-5, já provados em C1/H01), **nunca** no numérico: nenhuma tela mostra parcela de etapa, parcela de recurso, selo "Cobrado"/"Informativo" com valor ou decomposição — o que é o objeto do F3/F4.


---

## 6. Valores esperados (para a Etapa B conferir, não para "achar")

Todos derivados do motor e conferidos por duas implementações independentes (`r13f42-calc.mjs`; 60 combinações, 0 divergências). Máscara: reais com 4 casas, arredondamento **half-up sobre truncamento na escala 12** — exatamente o que o motor faz.

### 6.1 Após M1–M4, **antes** de R1 (modalidade atual `stage`)

| Ficha | Q | Lotes | Materiais | Tempo | Prep. etapa | Prep. recursos | **Total** | Unitário |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| f31 v36 · 1 m² | 1 | 1 | 206,6636 | 56,1167 | 40,00 | 0,00 | **302,7803** | 302,7803 |
| f31 v36 · 2 m² | 2 | 2 | 413,3273 | 112,2333 | 80,00 | 0,00 | **605,5606** | 302,7803 |
| f32 v37 · 1 un | 1 | 1 | 156,0600 | 240,5000 | 60,00 | 0,00 | **456,5600** | 456,5600 |
| f32 v37 · 2 un | 2 | 2 | 312,1200 | 481,0000 | 120,00 | 0,00 | **913,1200** | 456,5600 |
| f33 v38 · 1 un | 1 | 1 | 273,0780 | 272,5667 | 35,00 | 0,00 | **580,6447** | 580,6447 |
| f33 v38 · 2 un | 2 | 2 | 546,1560 | 545,1333 | 70,00 | 0,00 | **1.161,2893** | 580,6447 |
| f30 v35 · 1 mil | 1 | 1 | 24,1741 | 64,2937 | 35,00 | 0,00 | **123,4678** | 123,4678 |
| f30 v35 · 2 mil | 2 | 2 | 48,3482 | 128,5873 | 70,00 | 0,00 | **246,9355** | 123,4678 |
| f28 v32 · 1.000 un | 1000 | 1 | 67.061,3500 | 6.509,5333 | 25,50 | 0,00 | **73.596,3833** | 73,596383 |
| f28 v32 · 2.000 un | 2000 | 2 | 134.122,7000 | 13.019,0667 | 51,00 | 0,00 | **147.192,7667** | 73,596383 |

### 6.2 Após M1–M4 **e R1** (`fixed_setup_cost` = 22,7500) — as três modalidades

| Ficha | Q | `stage` | `resource` | `stage_plus_resource` | Δ recurso por lote |
| --- | --- | --- | --- | --- | --- |
| f31 v36 | 1 | **302,7803** | **285,5303** | **325,5303** | 22,75 |
| f31 v36 | 2 | **605,5606** | **571,0606** | **651,0606** | 45,50 |
| f32 v37 | 1 | **456,5600** | **419,3100** | **479,3100** | 22,75 |
| f32 v37 | 2 | **913,1200** | **838,6200** | **958,6200** | 45,50 |
| f33 v38 | 1 | **580,6447** | **568,3947** | **603,3947** | 22,75 |
| f33 v38 | 2 | **1.161,2893** | **1.136,7893** | **1.206,7893** | 45,50 |
| f30 v35 | 1 | **123,4678** | **111,2178** | **146,2178** | 22,75 |
| f30 v35 | 2 | **246,9355** | **222,4355** | **292,4355** | 45,50 |
| f28 v32 | 1000 | **73.596,3833** | **73.593,6333** | **73.619,1333** | 22,75 |
| f28 v32 | 2000 | **147.192,7667** | **147.187,2667** | **147.238,2667** | 45,50 |

Leitura da tabela: em `resource` a parcela da etapa **sai** do total (e vira informativa); em `stage_plus_resource` as duas parcelas **entram** uma única vez por lote. No caso de f28 a diferença é pequena em valor absoluto (R$ 22,75 sobre R$ 73 mil) — por isso a conferência visual de f28 deve olhar as **colunas** e os selos, não só o total; f31/f32/f33 são as melhores para "ver" a modalidade.

### 6.3 Opção MO — uma versão com as três modalidades

| Cenário | Etapa 1 (`stage`) | Etapa 2 (`resource`) | Etapa 3 (`stage_plus_resource`) | Prep. etapa | Prep. recursos | Fora do total (informativo) | **Total da versão** |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Q=1 **sem** R1 | 302,7803 | 427,9500 | 682,4667 | 75,00 | 0,00 | 60,00 | **1.413,1970** |
| Q=1 **com** R1 | 302,7803 | 450,7000 | 705,2167 | 75,00 | 45,50 | 82,75 | **1.458,6970** |
| Q=3 **sem** R1 | 908,3409 | 1.283,8500 | 2.047,4000 | 225,00 | 0,00 | 180,00 | **4.239,5909** |
| Q=3 **com** R1 | 908,3409 | 1.352,1000 | 2.115,6500 | 225,00 | 136,50 | 248,25 | **4.376,0909** |

Por etapa, com R1 e Q=1: etapa 1 = 206,6636 + 56,1167 + 40,00 (+22,75 informativo); etapa 2 = 187,4500 + 240,5000 + 22,75 (+60,00 informativo); etapa 3 = 374,9000 + 272,5667 + 35,00 + 22,75.

Por etapa, com R1 e Q=3 (3 lotes): etapa 1 = 619,9909 + 168,3500 + 120,00 (+68,25 informativo); etapa 2 = 562,3500 + 721,5000 + 68,25 (+180,00 informativo, declarado 60,00 × 3); etapa 3 = 1.124,7000 + 817,7000 + 105,00 + 68,25 — preparação cobrada na versão **361,50** (225,00 da etapa + 136,50 dos recursos). Sem R1, a parcela dos recursos em `resource` e em `stage_plus_resource` é 0,00 e o informativo é 60,00 (Q=1) / 180,00 (Q=3) — é o par de colunas que prova que a modalidade muda **onde** a preparação entra, e não o material nem o tempo (idênticos nos dois casos: `2.307,0409` e `1.707,5500` em Q=3).

### 6.4 Nuance de apresentação que o roteiro **precisa** tolerar

O motor soma os valores **brutos** (escala 12) e arredonda no fim; o painel exibe colunas já arredondadas. Em MO/Q=1 com R1: colunas somam `769,0136 + 569,1833 + 120,50 = 1.458,6969`, enquanto o total do motor é **1.458,6970** (diferença de R$ 0,0001, 4ª casa). Regra para as asserções: **comparar cada coluna e o total com o valor esperado**, nunca exigir que a soma das colunas bata exatamente com o total; tolerância máxima de ±0,0001 quando a soma for conferida.


---

## 7. Sequência de teste proposta para a Etapa B (só após aprovação)

Browser real (Chrome headless + CDP, 1600 × 1000), login real, **sem interceptação de resposta** — API real, valores conferidos contra `r13f42-expected.json`.

| # | Passo | O que prova |
| --- | --- | --- |
| 1 | Aplicar M1–M4 pela tela de Materiais | o cadastro aceita custo > 0 e grava histórico; snapshot mostra 4 materiais com custo |
| 2 | Abrir f31 → Visão geral → painel **Custo estimado** (1 m²) | sai de 422 e mostra **302,7803**; recurso informativo 0,00; nenhum aviso de D-2 |
| 3 | Repetir em f32 (456,5600), f33 (580,6447), f30 (123,4678), f28 (73.596,3833) | um material distinto por ficha → se algum total "trocar", houve troca de vínculo |
| 4 | Em f31 e f32, dobrar a quantidade | `ceil(Q/BQ)` = 2 lotes: materiais e tempo dobram, **preparação da etapa também** (605,5606 / 913,1200) e o unitário **não** muda |
| 5 | Aplicar R1 e reabrir as 5 | totais de `stage` **idênticos** ao passo 2–3, e a parcela de recurso passa a **22,75 informativa** por lote (6.2) |
| 6 | Criar MO como rascunho e abrir a Visão geral | **409** `version.not_active` (D-5) — asserção negativa antes de ativar |
| 7 | Ativar MO e abrir a Visão geral (1 m²) | selos distintos: `stage` cobra 40,00 e mostra 22,75 fora do total; `resource` cobra 22,75 e mostra 60,00 fora do total; `stage_plus_resource` cobra 35,00 + 22,75; **total 1.458,6970** |
| 8 | Em MO, quantidade = 3 | total **4.376,0909**, prep. etapa 225,00, prep. recursos 136,50, **248,25 fora do total**; 3 lotes |
| 9 | Reconsultar as 5 fichas 04.B | nenhuma versão nova, nenhuma ativação, `MAX(updated_at)` de versões/etapas inalterado |
| 10 | Snapshot final + rollback (se aprovado) | banco de negócio idêntico ao de hoje, exceto histórico e marcas de tempo |

Critérios de aceite da Etapa B: **todos** os valores da seção 6 conferidos como decimal (não como `float`), `consoleErrors = 0`, nenhum método não seguro fora dos passos 1, 5, 6, 7 e 10, e nenhuma resposta 422 por D-2 depois do passo 1.

---

## 8. Riscos e limites

| # | Risco | Mitigação |
| --- | --- | --- |
| **A-01** | Materiais **2** e **5** são compartilhados (f28 + f30 / f28 + f33): o custo aparece em duas fichas | é o comportamento desejado (mesmo insumo); o snapshot de hoje registra o mapa, então qualquer efeito inesperado é atribuível |
| **A-02** | R1 tem o maior raio (6 vínculos, 5 fichas) | se o Gerente quiser o mínimo absoluto, usar **R2** (recurso 9 em f32), que confina o efeito em 1 etapa — ao custo de versão nova + ativação |
| **A-03** | Histórico não é apagável: após rollback fica a trilha `0 → X → 0` | aceitável em dev; registrar no relatório da Etapa B |
| **A-04** | MO cria ficha permanente se não for descartada | `DELETE` (soft delete) no passo 10, ou manter como dado de homologação (padrão das 5 fichas 04.B) |
| **A-05** | Comparação numérica em JS (`Number`) pode divergir na 4ª casa | comparar como string decimal normalizada (o JSON de expectativa já traz 4 casas) |
| **A-06** | **V15/AM-01 não é reproduzível pela API**: `POST`/`PUT` de versão sempre gravam `setup_cost_mode` explícito, e o cenário legado exige modalidade/custo **ausentes** | a semântica legada está coberta por teste de backend (`test_default_setup_cost_mode_keeps_legacy_stage_total_for_v15_am01`, `test_new_stage_without_mode_falls_back_to_legacy_stage_default`); forçar na tela exigiria `INSERT` direto com campos nulos — **fora desta proposta** e não recomendado no dev |
| **A-07** | O ambiente volta a bloquear se algum material retornar a `0,0000` | o roteiro confere os 4 custos antes de cada asserção de total |
| **A-08** | `capacity_review_required = 1` no recurso 1 gera aviso de cadastro | não é bloqueio do motor (não está em `zeroCostBlockers`); documentado para não ser confundido com pendência |


---

## 9. Pedido de aprovação (explícito)

A Etapa A termina aqui. A **Etapa B não foi iniciada**: nenhum registro foi criado ou alterado, nenhum valor de cadastro mudou, nenhuma ficha foi aberta em modo de edição para gravar.

**Aprovação solicitada para:**

1. **M1–M4** — `reference_cost` dos materiais 2, 3, 4 e 5 para `2,3470`, `187,4500`, `12,7500` e `38,9000`.
2. **R1** — `fixed_setup_cost` do recurso 1 para `22,7500` (alternativa **R2** disponível, se preferir confinar o efeito em f32).
3. **MO** — criar a ficha "HML-R13F42-MOD" (item de catálogo 4, base 1 m²) com 1 versão ativa e 3 etapas, uma por modalidade, conforme a especificação 4.3.

Com o rollback da seção 5.3 previamente aceito. Qualquer subconjunto é executável: só **M1–M4** já fecha a homologação **numérica** de `stage`; **R1 + MO** são o que fecha `resource` e `stage_plus_resource`.

---

## 10. Pendências registradas nesta etapa

| Código | Pendência | Situação |
| --- | --- | --- |
| **F42-A01** | Cenário legado V15/AM-01 não reproduzível por dado de dev (exigiria campos nulos no banco) | coberto por teste de backend; reprodução em tela fora de escopo |
| **F42-A02** | A tela não deduz a contagem de lotes: depende de `setup_breakdown.batches` da API | herdada do F3 (F3-R04); não afeta a Etapa B |
| **F42-A03** | Sem runner de teste de frontend no projeto | herdada (F3-R02 / F2-R05); validação por roteiro CDP |
| **F42-A04** | Homologação numérica do motor segue impedida até a aprovação desta proposta | **bloqueia** o fechamento do R13-F4.2 |

---

## 11. Ferramentas utilizadas na descoberta

- **CodeGraph** (`codegraph_explore`): consulta inicial do motor de custo (`TechnicalSheetCostService`, `calculate`, `zeroCostBlockers`, `computeStage`, `computeMaterial`) e do encadeamento da modalidade por etapa; índice íntegro no momento da consulta.
- Leitura direta complementar (faixas específicas): `TechnicalSheetCostService.php` (100–560, incluindo a reconfirmação do portão em 108–114), `StoreMaterialRequest`, `UpdateMaterialRequest`, `MaterialService`, `UpdateProductiveResourceRequest`, `StoreTechnicalSheetVersionRequest`, rotas de TechnicalSheets / Materials / ProductiveResources e `TechnicalSheetStage::SETUP_COST_MODES`.
- Banco de desenvolvimento: 10 consultas `SELECT` (`r13f42-db-snapshot.txt`, script `r13f42-snapshot.sql`).
- Calculadora independente `r13f42-calc.mjs` (BcMath escala 12 + conferência em ponto flutuante; 60 combinações, 0 divergências).
- Conferência de consistência `r13f42-check-report.mjs` (218 valores do JSON × relatório; 0 ausentes, exit 0).

---

## 12. Resumo executivo

O R13 está implementado e testado no backend, mas o **ambiente de desenvolvimento não tem nenhum dado capaz de fazê-lo calcular**: os 4 materiais das 5 fichas de homologação custam `0,0000` (D-2 → 422 em todas as versões ativas) e o único recurso vinculado tem preparação fixa `0,0000` (a parcela de recursos das modalidades `resource`/`stage_plus_resource` nunca aparece). Com **5 escritas de cadastro** (4 custos de material + 1 preparação fixa de recurso) e **1 ficha nova de 3 etapas**, todas reversíveis, o ambiente passa a exibir números reais nas três modalidades — e a Etapa B consegue comparar tela × valores pré-calculados aqui, termo a termo.

**Classificação:** **ETAPA A CONCLUÍDA** — proposta fechada e auditável; **Etapa B aguardando aprovação**. Nada foi alterado; sem commit, sem migration, sem deploy.

