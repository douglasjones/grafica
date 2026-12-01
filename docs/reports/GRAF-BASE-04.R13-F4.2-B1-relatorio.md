# GRAF-BASE-04.R13-F4.2-B1 — Atualização controlada de materiais

**Data:** 27 de outubro de 2026
**Escopo:** B1 — verificar o estado deixado pela execução anterior e concluir **exclusivamente** as atualizações **M1–M4** (`reference_cost` dos materiais 2, 3, 4 e 5), já autorizadas pelo Gerente.
**Classificação da entrega:** **B1 JÁ EXECUTADA — CONFIRMADA**. Os quatro materiais já estão nos valores autorizados; **nenhuma escrita nova** foi necessária e a rodada encerra aqui (STOP).
**Evidência desta rodada:** `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42b-b1bis-verificacao.txt` (8 consultas `SELECT`, nenhum `INSERT`/`UPDATE`/`DELETE`).

---

## 1. Verificação inicial — somente leitura

Consulta direcionada a `materials` filtrando **apenas** os IDs 2, 3, 4 e 5 (`gpros_grafica_dev`, MySQL 8 do container `gpros_grafica_dev_mysql`).

| ID | Código (conferido) | Unidade | Valor original | Valor autorizado | **Valor encontrado** | Situação |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | `HML04B-PAPEL` | `sheet` | 0,0000 | 2,3470 | **2,3470** | **já autorizado** |
| 3 | `HML04B-ACM` | `square_meter` | 0,0000 | 187,4500 | **187,4500** | **já autorizado** |
| 4 | `HML04B-LED` | `unit` | 0,0000 | 12,7500 | **12,7500** | **já autorizado** |
| 5 | `HML04B-ADESIVO` | `square_meter` | 0,0000 | 38,9000 | **38,9000** | **já autorizado** |

Códigos idênticos aos de referência (`EtapaA` §2.2) e `created_at = 2026-10-21 10:20:48` em todos — os quatro cadastros são os originais, não recriados.

`reference_cost` em `decimal(15,4)`: **2.3470 · 187.4500 · 12.7500 · 38.9000**, exatamente os valores autorizados.

**Nenhum registro fora do par “original ou autorizado”** → não houve acionamento da condição de STOP por divergência.

Como todos os quatro já estão nos valores autorizados, aplica-se a regra de encerramento: **B1 registrada como já executada, sem novas escritas**.

---

## 2. Atualização — nenhuma escrita nesta rodada

| Item | Situação |
| --- | --- |
| `PUT /api/v1/materials/{id}` nesta rodada | **0** |
| `INSERT`/`UPDATE`/`DELETE` (SQL direto ou qualquer origem) | **0** |
| Login / browser / roteiro CDP | **0** (a rodada foi 100% consulta SQL somente leitura) |
| Migrations / containers / build / testes | **0** |

**Origem das gravações existentes (execução anterior, 26/10/2026):** 4 × `PUT /api/v1/materials/{id}` → **200**, pelo fluxo existente da aplicação (request de atualização de material → `MaterialService` → histórico + `AuditLogService`), com autoria de usuário autenticado (`user_id = 2`, origem `api`).

---

## 3. Validação

### 3.1 Valores finais

Os quatro valores finais conferem com a autorização: `2.3470`, `187.4500`, `12.7500`, `38.9000`. `cost_updated_at = 2026-10-26` (coluna `DATE`) nos quatro.

### 3.2 Histórico correspondente às alterações efetivamente realizadas

`material_cost_history` — **uma** linha por material, todas com anterior `0,0000`:

| Material | `previous_cost` | `new_cost` | `user_id` | `changed_at` |
| --- | --- | --- | --- | --- |
| 2 | 0,0000 | 2,3470 | 2 | 2026-10-26 15:18:21 |
| 3 | 0,0000 | 187,4500 | 2 | 2026-10-26 15:18:33 |
| 4 | 0,0000 | 12,7500 | 2 | 2026-10-26 15:18:39 |
| 5 | 0,0000 | 38,9000 | 2 | 2026-10-26 15:18:46 |

`COUNT(*) GROUP BY material_id` = **1 / 1 / 1 / 1** → **nenhuma atualização duplicada**.

### 3.3 Auditoria

`audit_log`, exatamente 4 eventos `material.updated` (IDs 1734–1737), usuário 2, origem `api`, entre **15:18:21 e 15:18:46** de 26/10. O `before_json`/`after_json` de cada evento difere **somente** em `reference_cost` e `cost_updated_at`:

| Material | `reference_cost` antes → depois | Campos de cadastro no diff |
| --- | --- | --- |
| 2 | `0.0000` → `2.3470` | nenhum (code, name, type, unit, status, `material_category_id` idênticos) |
| 3 | `0.0000` → `187.4500` | nenhum |
| 4 | `0.0000` → `12.7500` | nenhum |
| 5 | `0.0000` → `38.9000` | nenhum |

Na janela exata da execução de B1 (`2026-10-26 15:17:00` a `15:19:30`), o `audit_log` contém **só** esses 4 eventos — nenhuma outra entidade foi tocada.

### 3.4 Isolamento — código, versões e etapas

| Verificação | Resultado |
| --- | --- |
| Materiais com `cost_updated_at >= 2026-10-26` | **apenas** 2, 3, 4 e 5 (o material 1, `HML-BASE01`, segue `1.8590` de 20/10) → nenhum outro material alterado |
| Códigos dos 4 materiais | preservados (cadastro e auditoria) |
| Janela de B1 (15:17–15:19:30) no `audit_log` | nenhuma entidade `technical_sheet*` — versões, etapas e vínculos intactos por B1 |
| `technical_sheet_versions` / `technical_sheet_stages` de 04.B | `updated_at <= 2026-10-21 16:50:03` — anteriores a B1 e inalterados |
| Código-fonte / migrations / configuração | nenhum arquivo tocado nesta rodada |

> **Observação de escopo:** o ambiente já contém registros técnicos criados **depois** de B1 (versões 210–213 e etapas 205–207, em 26/10 16:00–16:30, incluindo modalidades `resource` e `stage_plus_resource`). Não são efeito de M1–M4 e **não foram avaliados** aqui — pertencem a etapas posteriores e ficam para a avaliação do Gerente.

---

## 4. Resumo das escritas

| Rodada | Escritas de negócio | Detalhe |
| --- | --- | --- |
| **B1 (execução anterior, 26/10)** | **4** | M1 material 2 → 2,3470 · M2 material 3 → 187,4500 · M3 material 4 → 12,7500 · M4 material 5 → 38,9000 (4 × `PUT` 200) |
| **B1-B (esta rodada, 27/10)** | **0** | verificação somente leitura e encerramento |

Nada foi executado de R1, MO, homologação B2–B4, migrations, testes completos, commit, push ou deploy.

---

## 5. Pendências

| Código | Pendência | Situação |
| --- | --- | --- |
| **B1-P01** | A primeira passada do roteiro de B1 registrou 2/6 verificações e 4 asserções reprovadas por **defeito do próprio roteiro** (o leitor decimal tratava o ponto da API como separador de milhar). Corrigido em `r13f42b-lib.mjs`; a reverificação (somente `GET` + tela) ficou **44/45**, sendo a única falha um filtro de `writes` do próprio script que contou o `POST /auth/login` — **nenhuma escrita de negócio**. | encerrada, sem efeito em dado |
| **B1-P02** | R1 (recurso 1) e MO (ficha das três modalidades) **não** foram executados nesta rodada, por não pertencerem a B1. O ambiente, porém, já exibe artefatos técnicos criados após B1 (versões 210–213 / etapas 205–207). | **aguarda decisão do Gerente** |
| **B1-P03** | O artefato da execução anterior `r13f42b-b1-verify.json` guarda o `payload` de login com a **senha do usuário de homologação em texto claro** (o valor não é reproduzido neste relatório). | recomendar expurgo/anonimização do artefato |
| **B1-P04** | Histórico de custo não é apagável (risco A-03 da Etapa A): a trilha `0 → valor autorizado` permanece mesmo em eventual rollback. | comportamento por desenho |
| **B1-P05** | Homologação **numérica** do motor (R13) depende de B2–B4 (fichas em tela) — fora desta rodada. | herdada (F42-A04) |

---

## 6. Ferramentas e arquivos

- **CodeGraph** (`codegraph_explore`): fluxo de atualização de material (`UpdateMaterialRequest`, `MaterialService`, `materialService`); índice íntegro no momento da consulta.
- Consultas SQL direcionadas e somente leitura: 8 `SELECT` em `materials`, `material_cost_history`, `audit_log`, `technical_sheet_versions` e `technical_sheet_stages`.
- Evidência gerada: `docs/reports/evidence/GRAF-BASE-04.R13-F4.2/r13f42b-b1bis-verificacao.txt` (Q1–Q8).
- Artefatos da execução anterior reaproveitados (sem reexecução): `r13f42b-b1-qa.json`, `r13f42b-b1-verify.json` e as capturas `01-…` a `20-…` da mesma pasta.

**STOP obrigatório respeitado:** B1 encerrada; aguardando avaliação do Gerente.

