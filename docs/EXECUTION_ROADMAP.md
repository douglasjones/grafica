# EXECUTION_ROADMAP

## Diretriz
Evoluir por fluxo operacional real, sem abrir módulos grandes fora do escopo.

## Concluído
- Multiempresa por `company_id`.
- Autenticação e troca de empresa.
- `audit_log` ativo.
- Mesa Operacional do Ponto + Command Center + ocorrências.
- Base de `shift_types` e `site_shifts`.
- Estrutura inicial de supervisor mínimo.
- Readequação estrutural v2 iniciada:
  - `work_sites`, `roles`, `contract_services`, `schedule_assignments`.
  - ampliação de `clients`, `contracts`, `employees`, `schedules` para fluxo real.

## Parcialmente concluído
- Wizard de implantação reestruturado para 7 passos do fluxo real.
- Compatibilidade entre modelo novo e legado (sem romper pacote 1) em fase de estabilização.
- Seed demo adaptada para novo fluxo e cenários operacionais.

## Próximo ciclo
- Endurecer validações de negócio no backend:
  - CPF obrigatório em colaborador.
  - bloqueio de duplicidade de CPF/CNPJ com mensagens operacionais.
  - validação de cobertura por função/turno no fechamento da implantação.
- Refinar UX do wizard:
  - edição em formulário (sem prompt).
  - filtros e busca em listas longas.
- Ajustar integrações do Command Center para consumir gradualmente `work_sites`/`schedule_assignments`.
- Completar documentação de execução da demo do novo fluxo.

## Posterior
- Ajuste de escala por supervisor (mínimo operacional).
- Cobertura automática e pendência de contratação integrada ao fluxo diário.
- Analytics operacional e evolução de agentes de IA.
- Fora de escopo desta fase: financeiro completo, compras, estoque, CRM completo.

## Pendências explícitas para próximo ciclo
- Substituir pontos de fallback legados (`sites`, `employee_assignments`, `schedule_entries`) por equivalentes v2 onde aplicável.
- Cobrir testes automatizados de migração e regressão do wizard.
- Finalizar harmonização completa entre o cadastro RH e a alocação operacional.
