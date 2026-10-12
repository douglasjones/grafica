# M2.6-A — Desacoplamento frontend de Operational

## Status: BLOQUEADA — condição de STOP atendida

Nenhum arquivo funcional foi alterado. A leitura confirmou que a inicialização da entidade comercial no setup está acoplada obrigatoriamente à criação ou recuperação de uma implantação Operational. Remover essa dependência sem uma decisão e contrato alternativo bloquearia o fluxo existente; a SPEC determina interromper antes de modificar código nessa situação.

## Evidência do bloqueio

Em `frontend/app/main/setup/page.tsx`:

- `ensureImplantation()` consulta o ID armazenado e chama `operationsService.getImplantation()`; quando não encontra registro, chama `operationsService.createImplantation()`.
- O efeito de entrada do setup tenta carregar/criar a implantação.
- Mais decisivamente, `onSaveInitialRegistration()` chama `await ensureImplantation(setupMode)` antes da validação e da chamada `operationsService.createOpsClient(...)`. A rejeição é capturada pelo handler e apresentada como erro; portanto, sem o endpoint de implantação o cadastro inicial não é concluído.
- O mesmo fluxo atualiza progresso e status da implantação depois de criar o cadastro comercial.
- O avanço entre etapas e a conclusão do setup consultam/alteram status de implantação; a tela depende desses status para determinar etapas concluídas e acessíveis.

Em `frontend/app/main/setup/painel/page.tsx`, a tela de painel carrega a implantação referenciada por `localStorage`, usa seu modo e seus status para nomear e marcar etapas e oferece retorno ao fluxo de setup.

Em `frontend/services/operationsService.ts`, os métodos `createImplantation`, `getImplantation`, `updateImplantationStatus` e `saveImplantationProgress`, além do tipo `ImplantationItem`, são usados por essas telas. Removê-los agora também quebraria chamadas de setup e painel. As telas ainda usam o mesmo serviço para cadastros de WorkSites, contratos, turnos, escalas, colaboradores e agendas, de forma que excluir o serviço inteiro também removeria capacidades além de implantação.

## Funcionalidades e referências

O setup mistura:

- **Dependência bloqueante de Operational:** criar/consultar implantação, persistir modo/etapa/status e usá-los para controlar a progressão do setup.
- **Capacidades Facilities adjacentes:** cadastro de cliente/posto, contrato/serviços, turnos, escala e colaboradores, servidos por outros endpoints e módulos compartilhados/Facilities.
- **Possível configuração comercial reutilizável:** criação do cadastro inicial através de `operationsService.createOpsClient`, cujo fluxo hoje ocorre somente depois de obter uma implantação.

Não é seguro classificar o cadastro inicial como independente apenas por ser executado em cliente: a implementação atual o bloqueia explicitamente até obter uma implantação. Remover os status e controles sem definir outro fluxo também mudaria a progressão e as regras de setup. Não há autorização nesta tarefa para criar um novo mecanismo persistente, simular uma resposta ou trocar o contrato backend.

## Decisão necessária

Antes de retomar a remoção dos consumidores, a Gerência precisa autorizar e especificar como o cadastro inicial/comercial e a progressão geral devem funcionar sem implantação Operational. Essa decisão deve definir se a página de setup permanece, quais etapas continuam válidas e qual endpoint/contrato já autorizado permite criar o cadastro inicial sem Operational. Até lá:

- `frontend/app/main/setup/page.tsx`, `frontend/app/main/setup/painel/page.tsx` e `frontend/services/operationsService.ts` permanecem inalterados.
- Nenhum link, tipo, estado ou handler foi removido.
- Nenhum backend foi alterado; a remoção do módulo Operational não foi iniciada.

## Validação e integridade

- TypeScript, lint e build: **não executados**, pois não houve alteração funcional e `frontend/node_modules` está ausente. Dependências não foram instaladas.
- Banco, migrations, seeders, serviços e containers: não executados/iniciados.
- Arquivo funcional frontend/backend, migration, seeder, permissão e dado: **zero alterados**.
- O projeto original `gpros-crm-base` não foi acessado ou modificado.
- Commit/push: nenhum. O repositório de destino não possui `HEAD` nem remote configurado.

Este relatório é o único arquivo criado nesta tarefa. Alterações locais preexistentes de outras etapas permanecem intactas.
