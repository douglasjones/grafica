# M2.6-B — Desacoplar cadastro inicial de Operational

## Status: BLOQUEADA — condição de STOP atendida

Nenhum código foi alterado. A operação chamada pelo cadastro inicial não possui rota correspondente no backend; a única rota candidata encontrada usa outro contrato. Não é seguro remover a dependência de implantação nesta tarefa sem substituir ou alterar o contrato do cadastro, o que a SPEC não autoriza.

## Endpoints verificados

### Cadastro chamado atualmente pelo setup

Em `frontend/services/operationsService.ts`, `createOpsClient()` envia `POST /ops-clients` com `person_type`, `cpf_cnpj`, `legal_name`, `trade_name` e `status`, esperando `{ id, message }`. `listOpsClients()` também consulta `GET /ops-clients`.

Em `backend/app/Modules/Clients/Routes/api.php`, não existe rota `ops-clients`. A busca no backend não encontrou outra definição para esse endpoint. Portanto, não há contrato backend encontrado para confirmar que essa chamada aceite operação sem `implantation_id`; tampouco a rota chamada pode ser considerada um endpoint existente funcionalmente verificado.

### Rota de Clientes existente

O backend registra `POST /api/v1/clients`, atendido por `ClientController::store` com `StoreClientRequest`. Essa request exige `name` e `estimated_work_sites` e aceita campos como `cnpj`, `razao_social` e `nome_fantasia`; não exige `implantation_id`. O controller retorna uma resposta no formato `{ data: client, message }`.

Esse endpoint não é equivalente ao `POST /ops-clients`: exige e interpreta outro payload, retorna outra estrutura, e não há evidência no código consultado de que represente a mesma entidade ou preserve a semântica de `OpsClientItem`. Redirecionar a chamada atual para `/clients` exigiria transformação de campos e mudança de contrato no consumidor. Isso não foi feito.

## Dependência e decisão

Em `frontend/app/main/setup/page.tsx`, `onSaveInitialRegistration()` chama `ensureImplantation(setupMode)` antes da criação da entidade. Remover essa chamada sem uma operação genérica existente que preserve o contrato atual não permite garantir a criação correta dos dados; trocar o endpoint por `/clients` seria uma adaptação não autorizada.

O painel em `frontend/app/main/setup/painel/page.tsx` usa a implantação para determinar modo, estados e progresso das cinco etapas, várias delas operacionais. Como não é possível separar com segurança um progresso genérico sem introduzir indicadores substitutos, a página foi preservada conforme a instrução da SPEC para painéis inteiramente dependentes de Operational.

`operationsService.ts` também mantém consumidores ativos de listagem e criação de `OpsClientItem` no setup, além de outras operações compartilhadas com as telas. As funções de implantação e os demais serviços não foram removidos para evitar referências quebradas ou alteração funcional fora do escopo.

## Arquivos modificados e funcionalidades preservadas

- Arquivos funcionais modificados: **nenhum**.
- Relatório criado: `docs/m2_6_b_cadastro_sem_operational.md`.
- Cadastro, validações, payloads e chamadas existentes foram preservados sem alteração.
- Painel e funções do serviço foram preservados.
- Backend, autenticação, permissões, banco, migrations e seeders não foram alterados.
- O projeto original `gpros-crm-base` não foi modificado.
- Commit/push: nenhum.

## Testes e limitações

- Verificação estática direcionada das rotas Clients, controller, request e chamadas frontend: identificou a ausência de `/ops-clients` e as diferenças do contrato de `/clients`.
- Verificação de TypeScript/lint: não executada; `frontend/node_modules` e os binários locais `tsc`/`next` estão ausentes. Dependências não foram instaladas.
- Build: não executado.
- Nenhuma aplicação, banco, migration, seeder, container ou serviço foi iniciado/executado.

Para retomar, é necessária decisão da Gerência sobre o contrato correto para criação da entidade usada pelo setup: fornecer/autorizar um endpoint genérico existente e compatível ou autorizar explicitamente a adaptação de contrato apropriada. Esta tarefa não implementa nenhuma dessas alternativas.
