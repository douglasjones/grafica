# GRAF-COM-B1-FE-02 — Estado das migrations de regras de custo na base de dev

**Medido em:** 17/11/2026 (America/Sao_Paulo)
**Objeto:** base `gpros_grafica_dev` do ambiente de desenvolvimento (container
`gpros_grafica_dev_mysql`), consultada **somente com `SELECT`/`SHOW`**.
**Nada foi aplicado, alterado ou criado** nesta medição.

## 1. Migrations existentes no repositório (`backend/database/migrations-core`)

```text
2026_11_04_120100_provision_commercial_cost_rules_permissions.php
2026_11_05_120200_create_item_cost_effect_rules_table.php
2026_11_05_120300_create_item_cost_effect_rule_options_table.php
```

## 2. Migrations registradas na base de dev

```sql
SELECT migration FROM migrations
WHERE migration LIKE '%cost_effect%' OR migration LIKE '%cost_rule%';
```

```text
2026_11_04_120100_provision_commercial_cost_rules_permissions
```

⇒ As **duas** migrations de tabela (`…_120200_…` e `…_120300_…`) estão
**pendentes** em dev.

## 3. Tabelas de custo presentes na base de dev

```sql
SHOW TABLES LIKE '%cost%';
```

```text
material_cost_history
productive_resource_cost_history
```

⇒ `item_cost_effect_rules` e `item_cost_effect_rule_options` **não existem**.

## 4. Consequência observada na API real

```http
GET /api/v1/commercial/cost-rules?catalog_item_id=3&technical_sheet_version_id=35&per_page=100
Authorization: Bearer <token real>
Accept: application/json
```

```text
status=500
SQLSTATE[42S02]: Base table or view not found: 1146 Table
'gpros_grafica_dev.item_cost_effect_rules' doesn't exist
(SQL: select count(*) as aggregate from `item_cost_effect_rules`
 where `company_id` = 2 and `catalog_item_id` = 3
 and `technical_sheet_version_id` = 35)
```

**Leitura:** não é defeito de código nem de contrato — é **lacuna de ambiente**.
O código de produto (`ItemCostRuleController`/`ItemCostRuleService`) existe e a
suíte de backend cobre a superfície; a base de dev é que está atrás. Aplicar
migrations em dev é ato de deploy (decisão registrada nas fases anteriores) e
**não** foi feito por este roteiro.

## 5. Como o roteiro conviveu com isso

| Momento | O que o roteiro fez | Efeito |
|---|---|---|
| `steps.ambiente` | `GET` real antes de qualquer interceptação | registra status 500 + mensagem, **sem** virar falha de tela |
| `V1`–`V9` | `Fetch.fulfillRequest` na listagem com um corpo na forma exata de `ItemCostRulePresenter::paginated()` (2 regras, 1 ativa) | homologa a **apresentação** sem escrever no produto |
| `V10` | `Fetch.disable` + `Page.reload` | prova que a falha real do backend vira aviso legível e a seção continua utilizável |
| `R1` | higiene ignora os passos `ambiente` e `falha-de-leitura` | `sem-erro-de-api-inesperado` e `sem-erro-de-console` medem só o fluxo de tela |
