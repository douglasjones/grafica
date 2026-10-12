# T17 - Consolidação Estrutural Operacional (pós-T16)

## 1) O que da T16 foi mantido

- Módulo backend de Leads/Clients/Posts mantido e funcional:
  - Rotas em `/api/v1/leads`, `/api/v1/clients`, `/api/v1/posts`.
  - Fluxo `lead -> client` com atualização de status do lead para `convertido`.
  - Vínculo `client -> post` ativo.
- Isolamento multiempresa já implementado no módulo novo por `company_id`.
- Auditoria mantida para eventos principais do módulo novo.
- Migration estrutural base mantida:
  - `20260307_000006_create_leads_clients_posts.sql`.

## 2) O que foi ajustado nesta etapa

### 2.1 Ajustes de banco para aderência operacional

Nova migration criada:
- `backend/database/migrations/20260308_000007_prepare_operational_foundation.sql`

Ajustes aplicados:
- Reforço de consistência:
  - `clients`: `UNIQUE (company_id, lead_id)` para evitar múltiplos clientes para o mesmo lead na mesma empresa.
  - `posts`: `UNIQUE (company_id, id)` para suportar FKs compostas por empresa.
- Nova entidade operacional:
  - `supervisors` (separada de cliente).
- Vínculo operacional supervisor x posto:
  - `post_supervisors` com período (`start_date`, `end_date`) e status.
- Base de escala por posto:
  - `work_scales`.
- Base de alocação colaborador x escala:
  - `work_scale_allocations`.
- Reforço de índices compostos em tabelas legadas de operação:
  - `employees`: `UNIQUE (company_id, id)`.
  - `shifts`: `UNIQUE (company_id, id)`.

### 2.2 Correção técnica durante aplicação

- Erro de FK composta com `ON DELETE SET NULL` foi corrigido para `ON DELETE RESTRICT` em `work_scale_allocations`.
- Resultado final validado com `SHOW CREATE TABLE`.

## 3) O que ficou pendente

- Backend T16 ainda não expõe CRUD para as novas entidades de fundação operacional:
  - `supervisors`
  - `post_supervisors`
  - `work_scales`
  - `work_scale_allocations`
- Frontend para o módulo novo ainda não foi implementado nesta etapa:
  - `/crm/leads`
  - `/operacao/clientes`
  - `/operacao/postos`
- Não há seeds específicas para as novas tabelas operacionais da T17.
- Não há smoke tests automatizados cobrindo as novas tabelas da T17.

## 4) Riscos técnicos encontrados

1. **Domínio operacional duplicado**
- Existem modelos antigos (`contracts/sites`) e novos (`clients/posts`) convivendo no mesmo produto.
- Risco: duplicidade de fonte de verdade para operação.

2. **Audit log legado sem company_id explícito**
- `audit_log` atual usa `tenant_cnpj`, não `company_id`.
- Risco: rastreabilidade por empresa fica indireta e mais frágil.

3. **Estrutura de colaboradores ainda parcial**
- `employees` existe, mas sem camada completa de domínio (cargo/função/histórico de vínculo operacional).
- Risco: evolução de escala e desvio ficar acoplada ao modelo antigo.

4. **Ausência de camada de aplicação para novas tabelas T17**
- Estrutura já existe no banco, mas ainda sem API dedicada.
- Risco: atraso para iniciar T18/T19.

## 5) Recomendação prática para a próxima fase

### Recomendação de sequência (mantendo seu plano)

- **T18**: Colaborador + vínculo operacional
  - Consolidar `employees` como entidade operacional principal.
  - Criar vínculo formal colaborador x posto x supervisor (reaproveitando `work_scale_allocations`).

- **T19**: Escala e alocação
  - CRUD/API de `work_scales` e `work_scale_allocations`.
  - Regras de cobertura e substituição.

- **T20**: Eventos reais de ponto x escala
  - Normalizar `time_events` para leitura comparativa contra `work_scale_allocations`.

- **T21/T22**:
  - Motor de desvios e mesa operacional.

### Recomendação adicional de arquitetura

Antes de avançar no frontend operacional, definir oficialmente se `sites/contracts` será:
- descontinuado em favor de `posts/clients`, ou
- mantido com camada de compatibilidade/transição.

Sem essa decisão, há risco de retrabalho alto nas próximas sprints.
