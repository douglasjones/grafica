# ARCHITECTURE_GUIDE

## Objetivo arquitetural
Sustentar operacao multiempresa de terceirizacao com rastreabilidade ponta a ponta, do planejamento ao fechamento operacional.

## Principios arquiteturais
- Organizar por fluxo operacional, nao por modulos administrativos.
- Priorizar fatos operacionais (`time_events`) sobre inferencias.
- Tratar desvios por camada derivada (`occurrences`) sem sobrescrever fatos.
- Garantir isolamento por empresa em toda leitura e escrita.
- Garantir auditabilidade de acoes criticas.
- Permitir automacao assistida por agentes de IA com controle de permissao.

## Multiempresa por `company_id`
- `company_id` e obrigatorio nas tabelas de dominio operacional.
- Servicos e repositorios aplicam filtros por `company_id` em todas as operacoes.
- Troca de contexto de empresa ocorre via autenticacao/autorizacao.

## Modular Monolith
- Monolito unico com limites internos por camadas:
  - HTTP/Actions
  - Services/Use Cases
  - Domain (contratos)
  - Infrastructure (persistencia)
- Beneficios no estado atual:
  - entrega rapida com consistencia transacional;
  - menor custo operacional que microsservicos;
  - fronteiras prontas para evolucao futura.

## Event-Oriented Architecture
- Eventos operacionais sao registrados como fatos imutaveis em `time_events`.
- Processos derivados (geracao de ocorrencias, sumarios, tratativas) partem desses fatos.
- Modelo favorece reconciliacao operacional e historico confiavel.

## `time_events` como fonte de verdade
- Cada apontamento real entra por ingestao de evento.
- Nao ha "edicao destrutiva" do fato original; ajustes sao adicionados como novos registros contextualizados.
- Uso principal:
  - comparacao com planejamento (`schedule`/`schedule_entries`);
  - suporte ao fechamento operacional e folha.

## `occurrences` como camada derivada
- `occurrences` representam inconsistencias entre planejamento e execucao real.
- Exemplo atual: `MISSING_IN` e `MISSING_OUT` gerados a partir de escala publicada + eventos reais.
- Resolucao ocorre por `occurrence_actions` e fechamento da ocorrencia, preservando historico.

## Auditabilidade
- `audit_log` obrigatorio para acoes sensiveis:
  - CRUD operacional relevante;
  - ingestao de evento;
  - geracao e resolucao de ocorrencias;
  - comandos de agente.
- Estado atual: auditoria existente com chave de tenant (`tenant_cnpj`) e contexto de usuario/origem.
- Diretriz de evolucao: reforcar consulta cruzada por `company_id` no trilho de auditoria.

## Papel dos agentes de IA
- Agente v1 opera via `POST /api/v1/agent/command`.
- Suporta comandos operacionais com permissao e, quando necessario, confirmacao explicita (`confirm_token`).
- Atua como executor de tarefa, nao como fonte de verdade:
  - pode sugerir/acionar tratativas;
  - nao substitui registro factual de `time_events`.

## Integracao com App de ponto
- Integracao prevista por API de ingestao de eventos: `POST /api/v1/time-events`.
- Contrato minimo de entrada:
  - `employee_id`
  - `event_time`
  - metadados de origem (`source`, dispositivo, payload bruto, evidencias).
- Requisito de integracao:
  - idempotencia no conector do app de ponto;
  - sincronizacao por empresa (`company_id`);
  - rastreabilidade de origem para auditoria e investigacao.

## Decisoes de transicao de dominio
- Coexistencia atual:
  - legado operacional: `contracts`, `sites`, `employee_assignments`;
  - estrutura nova: `clients`, `posts`, `supervisors`, `work_scales`, `work_scale_allocations`.
- Regra de arquitetura para este ciclo:
  - manter compatibilidade;
  - concentrar evolucao no fluxo operacional;
  - evitar duplicacao de regra de negocio entre modelos.
