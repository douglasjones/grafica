# Inventario M1 — base tecnica GPROS Grafica

## A. Referencia da copia

- Origem somente leitura: `/Volumes/MACWORK/gpros-workspace/02-products/gpros-crm-base`
- Branch de referencia: `main`
- HEAD: `a08c2a652592d97995bf6f917619d699072de7b7`
- Estado confirmado antes da copia: nenhum arquivo rastreado modificado; unico arquivo nao rastreado era `docs/reports/T1_DIAGNOSTICO_REAPROVEITAMENTO_BASE.md` e nao foi copiado.
- Destino: `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`

## B. Estrutura principal copiada

- `backend/`: aplicacao Laravel, modulos, rotas, configuracoes, migrations, seeders e testes.
- `frontend/`: aplicacao Next.js, `app/`, componentes, contexts, hooks, services, tipos e configuracoes.
- `database/`, `docs/`, `nginx/` e `scripts/`.
- Arquivos de infraestrutura e configuracao versionaveis na raiz, incluindo `docker-compose.yml`, `.gitignore` e arquivos de exemplo de ambiente.

## C. Candidatos a manter

Classificacao preliminar para a M2, sem alteracoes funcionais nesta etapa:

- `Auth`, `Permissions`, `Cpanel` e `Company`.
- UI generica, layout compartilhado e componentes reutilizaveis.
- Sessao/autenticacao compartilhada e contratos de API.
- Infraestrutura, configuracoes versionaveis, migrations e testes que permanecerem pertinentes.

## D. Candidatos a adaptar na M2/M3

- Wizard e respectivos guards, telas e fluxo de configuracao inicial.
- Sidebar, menus, rotas exibidas e perfis/permissoes.
- Seeders e dados iniciais; separar referencias especificas de dominio.
- Auditoria e acoplamentos de dominio identificados nas referencias abaixo.

## E. Candidatos a remover ou substituir posteriormente

Nenhum componente foi removido nesta M1. Para avaliacao posterior:

- `Clients` especifico de Facilities.
- `WorkSites` e `Operational`.
- `Settings` associado a escalas/turnos.
- Telas, componentes, servicos e tipos frontend especificos desses dominios.
- Seeders de dominio e estruturas legadas associadas.

## F. Referencias diretas que condicionam exclusao simples

- `backend/bootstrap/app.php` registra explicitamente as rotas de Auth, Permissions, Wizard, Company, Cpanel, Clients, Settings, WorkSites e Operational; excluir um modulo isoladamente deixa a configuracao de rotas apontando para ele.
- `backend/database/seeders/DatabaseSeeder.php` chama seeders de permissoes, turnos, escalas, clientes/servicos e WorkSites, entre outros; a cadeia de seeders precisa ser conferida em conjunto antes de remover componentes.
- `backend/app/Modules/Clients/Services/ClientOccurrenceService.php` e `CnpjService.php` importam modelos de `WorkSites`, indicando dependencia direta de Clients sobre esse modulo.
- `frontend/contexts/AuthContext.tsx` carrega o menu por `menuService`; `frontend/components/layout/Sidebar.tsx` renderiza esse menu dinamico e tambem contem mapeamentos de rotas/slugs de dominio. Menu, auth e sidebar estao acoplados.
- `frontend/services/api.ts` centraliza o prefixo `/api/v1`, o token de sessao e o tratamento de respostas 401; os servicos frontend compartilham esse contrato.
- `frontend/services/operationsService.ts` consome endpoints de WorkSites; servicos relacionados devem ser avaliados junto das rotas e telas correspondentes.

## G. Exclusoes aplicadas a copia

- Copiados somente arquivos rastreados pelo Git; o relatorio nao rastreado identificado na secao A nao foi transferido.
- Nao transferido o historico Git de origem (`.git`).
- Filtro aplicado: 1.170 caminhos rastreados analisados; 605 copiados e 565 excluidos.
- Os 565 caminhos excluidos correspondem a 564 caminhos em dependencias/cache/artefatos gerados (incluindo `node_modules`, `vendor`, `.next`, caches, logs e arquivos temporarios) e um dump SQL: `database/crm_db_dump_20260603_121142.sql`.
- Arquivos `.env.example` rastreados foram preservados. O script versionado `backend/database/seeds/backfill_company_id.sql` foi preservado por ser script de backfill, nao dump.
- Nenhum arquivo rastreado de credencial, chave privada ou certificado privado foi identificado na lista filtrada.

## H. Pendencias e riscos para M2

- Conferir a cadeia de rotas, seeders, menus e referencias entre Clients e WorkSites antes de qualquer remocao.
- O `.gitignore` herdado foi preservado. Ele ignora `.env` e algumas variantes locais comuns, mas nao expressa uma regra generica para todo nome `.env.*`; revisar a protecao antes de adicionar arquivos de ambiente com novos sufixos.
- A copia foi validada por correspondencia de conteudo dos 605 arquivos transferidos. Dependencias nao foram instaladas e a aplicacao nao foi executada; este inventario nao afirma funcionamento nem resultados de testes funcionais.
