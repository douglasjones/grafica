# DOMAIN_MODEL

## Fluxo operacional oficial
Empresa (opcional) -> WorkSite -> Contract -> ContractService -> SiteShift -> Schedule -> ScheduleAssignment -> TimeEvent -> Occurrence -> OccurrenceAction

## Entidades principais
- `Client`
- `WorkSite`
- `Contract`
- `ContractService`
- `Role`
- `ShiftType`
- `SiteShift`
- `Employee`
- `Schedule`
- `ScheduleAssignment`

## Regras de domínio (obrigatórias)
- `Client`:
  - `person_type` = `PF` ou `PJ`.
  - `cpf_cnpj` único por `company_id`.
- `WorkSite`:
  - pode existir com ou sem vínculo de empresa acima (`client_id` opcional).
  - quando houver empresa no fluxo, o posto pode ser vinculado a ela.
  - quando não houver empresa, o posto é a unidade principal da implantação.
  - endereço obrigatório (`zip_code`, `street`, `number`, `district`, `city`, `state`).
  - pode ter `cnpj_site` próprio (único por `company_id` quando preenchido).
- `Contract`:
  - sempre vinculado a `WorkSite` (`work_site_id`).
  - não depende de empresa acima para existir.
  - pode ter aditivo via `parent_contract_id`.
  - define `contract_type` (`NEW`, `ADDITIVE`, `EXTRA`).
- `ContractService`:
  - define função, quantidade e valores do contrato.
  - `role_id` obrigatório (sem função em texto livre).
- `Role`:
  - cadastro central de funções (RH/Operação).
- `ShiftType`:
  - tipo operacional (sem horário fixo).
- `SiteShift`:
  - turno configurado no posto (`work_site_id`) com horários.
- `Employee`:
  - `cpf` obrigatório/único por `company_id`.
  - função obrigatória por `role_id`.
  - pode atuar em múltiplos postos/contratos ao longo do tempo.
- `Schedule`:
  - nasce da operação (posto + turno + função), não do colaborador.
- `ScheduleAssignment`:
  - vincula colaborador existente do RH à escala.
  - preserva histórico por período (`start_date`, `end_date`).

## Separação planejamento x execução real
- Planejamento: `Schedule` e `ScheduleAssignment`.
- Execução real: `time_events`.
- Desvio operacional derivado: `occurrences`.
- Tratativa: `occurrence_actions`.

## Invariantes de auditoria
- Evento real não é sobrescrito por tratativa.
- Toda tratativa gera histórico.
- `audit_log` é obrigatório para mutações relevantes.

## Compatibilidade com legado
- Estruturas antigas (`sites`, `employee_assignments`, `schedule_entries`) permanecem ativas para não quebrar Mesa Operacional do Ponto e Command Center.
- Novo fluxo usa `work_sites` e `schedule_assignments` como base evolutiva.
