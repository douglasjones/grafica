# M2.6-C — Remoção definitiva do Setup Facilities

## Resultado

Setup de implantação Facilities removido do frontend. O cadastro, painel e progresso Facilities não foram transferidos nem substituídos.

## Arquivos removidos

- `frontend/app/main/setup/page.tsx`
- `frontend/app/main/setup/painel/page.tsx`
- `frontend/app/main/setup/SetupWizard.module.css`
- `frontend/app/main/setup/painel/SetupPanel.module.css`
- `frontend/app/main/setup/components/SetupItemsGrid.tsx`
- `frontend/app/main/setup/components/SetupItemsGrid.module.css`

Os dois últimos recursos eram importados exclusivamente pela página removida.

## Referências e serviço

- Removido de `frontend/app/main/page.tsx` o link “Setup de implantação” para `/main/setup`.
- Removidas de `frontend/services/operationsService.ts` as interfaces exclusivas `ImplantationItem` e `OpsClientItem`.
- Removidas as funções de implantação `createImplantation`, `getImplantation`, `updateImplantationStatus` e `saveImplantationProgress`.
- Removidas as funções sem outros consumidores `listOpsClients`, `createOpsClient`, `updateOpsClient` e `deleteOpsClient`, incluindo chamadas a `/ops-clients`.
- Busca no código-fonte frontend por rotas `/main/setup`, referências ao painel, componentes e símbolos removidos não encontrou ocorrências residuais.

## Componentes técnicos preservados

Não foram modificados autenticação/login, usuários/grupos, permissões, empresas/multiempresa, auditoria ou estrutura geral de navegação. Componentes compartilhados, como `AlertDialog`, `CepAutoFillInput` e `SearchableMultiSelect`, foram mantidos.

`operationsService.ts` permanece com as operações não exclusivas do setup. Métodos consumidos por outras telas, incluindo `listEmployees()` e `listRoles()`, e seus tipos foram preservados.

## Validação

- Confirmação de ausência dos dois arquivos de página e recursos exclusivos: aprovada.
- Busca de referências às rotas e aos símbolos removidos nos arquivos fonte frontend (`.ts`, `.tsx`, `.js`, `.jsx`): nenhuma ocorrência.
- Verificação das funções e tipos do serviço preservados: `listEmployees()` permanece usado na página principal e na página de colaboradores; `listRoles()` permanece usado na página de colaboradores.
- TypeScript, lint e build: não executados; `frontend/node_modules` e os executáveis locais `tsc`/`next` não estão disponíveis. Dependências não foram instaladas.
- Nenhum teste funcional foi executado.

## Integridade e limites

- Backend, migrations, seeders e banco: não alterados.
- Projeto original `gpros-crm-base`: não alterado.
- Dependências frontend residuais ligadas às páginas removidas: nenhuma encontrada no código-fonte.
- Commit/push: nenhum. O repositório de destino continua sem `HEAD` e sem remotes configurados.
