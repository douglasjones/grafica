# M2.6 — Remoção controlada do módulo Operational

## Status: BLOQUEADA — pré-condição não atendida

A remoção não foi iniciada. A verificação encontrou consumidores frontend ativos do fluxo de implantação servido por `Operational`. A SPEC determina interromper antes de remover o módulo quando isso ocorrer; nenhuma substituição foi improvisada.

## Evidências da pré-condição

### Consumidores frontend

- `frontend/app/main/setup/page.tsx` importa `operationsService` e usa `getImplantation`, `createImplantation` e `updateImplantationStatus` no fluxo de configuração inicial, incluindo retomada pelo ID salvo em `localStorage`.
- `frontend/app/main/setup/painel/page.tsx` importa o serviço e carrega implantação pelo ID salvo através de `operationsService.getImplantation`.
- `frontend/services/operationsService.ts` implementa chamadas de implantação para criar, consultar e atualizar status/progresso (`/implantations`, `/implantations/{id}`, `/implantations/{id}/status` e `/implantations/{id}/progress`).

O backend do módulo em `backend/app/Modules/Operational/Routes/api.php` registra as operações correspondentes em `api/v1/operational/implantations`, incluindo criação, consulta, atualização, histórico, transições de status, áreas e tarefas. O serviço e os call sites demonstram dependência funcional do processo de implantação, mesmo que a listagem atual dos paths frontend e backend requeira alinhamento posterior para confirmar equivalência exata de prefixo/versão.

Há também consumidores de `operationsService` para WorkSites, contratos, turnos, escalas, agendas e colaboradores. Embora esses recursos não sejam todos exclusivos de Operational, reforçam que a limpeza dos consumidores deve ser coordenada em tarefa frontend própria, como prevê a SPEC.

### Registro dinâmico, providers e backend externo

- `backend/bootstrap/app.php` descobre dinamicamente `app/Modules/*/Routes/api.php`; não há referência fixa a Operational no registrador central.
- `backend/bootstrap/providers.php` registra o provider comum; não foi identificada referência de provider ao módulo Operational.
- Seeders e catálogos ainda contêm slugs/dados Operational, incluindo `operacional`, `operacional.implantacao`, `operations.painel` e correções de menu/permissões. Eles não foram alterados, conforme a restrição desta tarefa; sua limpeza permanece pendente.

## Resultado da decisão

**Bloqueio concreto:** os call sites `frontend/app/main/setup/page.tsx` e `frontend/app/main/setup/painel/page.tsx` carregam e alteram implantações por `operationsService`. Remover agora `backend/app/Modules/Operational` retiraria os controllers e serviços que atendem esse domínio e poderia deixar o processo de setup sem backend.

Para prosseguir, é necessária uma tarefa autorizada que desacople ou retire os consumidores de implantação do frontend e defina o comportamento do setup sem criar respostas simuladas nem modificar contratos compartilhados sem decisão. Somente após eliminar esses consumidores e confirmar seus destinos deve-se reavaliar a remoção do módulo.

## Arquivos e validações

- Arquivos de `backend/app/Modules/Operational`: **nenhum removido ou alterado**.
- Outros arquivos funcionais, frontend, migrations, seeders, permissões, banco e dados: **nenhum alterado**.
- Testes, lint e listagem Laravel pós-remoção: **não executados**, pois não houve implementação e a SPEC exige parar diante do consumidor impeditivo.
- `gpros-crm-base`: não foi acessado nem alterado.
- Commit/push: nenhum. O repositório de destino não possui `HEAD` nem remote configurado.

O único arquivo criado nesta tarefa é este relatório. Alterações locais preexistentes de etapas anteriores permanecem intactas.
