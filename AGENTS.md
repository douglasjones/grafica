## Histórico de Atividades (Resumo)

**16 de Setembro de 2026**

- **Solicitação:** Atualizar o repositório com a versão atual do projeto local (T4.5 / T4.5.1 / T4.5.2 e alterações pré-existentes de frontend e contratos).
- **Ação:** Publicação de 97 arquivos no remoto `origin` (`https://github.com/douglasjones/facilities-saas.git`), branch `main`. Conteúdo: módulo `Operacional > Implantação` (Controllers, Models, Requests, Services, rotas em `/api/v1/operational/implantations` protegidas por `module.permission:operacional.implantacao`), funcionalidade seedada em `ModuleFunctionalitySeeder`, 7 migrations de implantação/contratos, 18 arquivos de teste (T4.2–T4.5.1), relatórios `T2.1`/`T3` e ajustes pré-existentes de frontend/contratos.
- **Resultado:** Repositório remoto atualizado e sincronizado.

**23 de Março de 2026**

- **Solicitação:** Atualizar o repositório https://github.com/douglasjones/crmNextNew com a versão atual do projeto local.
- **Ação:** Sincronização do repositório local com o remoto, incluindo novas funcionalidades de frontend e componentes.
- **Resultado:** Repositório remoto atualizado e sincronizado.

## Uso obrigatório do CodeGraph

- Em análises de arquitetura, fluxo, dependências, impacto, refatoração ou correções que envolvam mais de um arquivo, consultar primeiro o CodeGraph.
- Usar `codegraph_explore` com nomes concretos de arquivos, classes, métodos, rotas ou serviços relacionados à tarefa.
- Usar leitura direta e busca convencional somente para complementar informações ausentes no índice.
- Antes de confiar no resultado, verificar o indicador de atualização retornado pelo CodeGraph; se estiver desatualizado, executar `codegraph sync`.
- Informar na resposta quais ferramentas do CodeGraph foram utilizadas.

### Ordem obrigatória de análise

- Para qualquer tarefa enquadrada nas condições acima, a primeira ação de descoberta de código DEVE ser chamar `mcp__codegraph.codegraph_explore`.
- É proibido iniciar a descoberta com `exec_command`, `find`, `grep`, leitura direta ou agentes paralelos antes da consulta ao CodeGraph.
- Se a ferramenta MCP não estiver disponível ou falhar, executar `codegraph explore` pelo terminal e registrar essa contingência na resposta.
- Somente após o retorno do CodeGraph podem ser usadas ferramentas convencionais para complementar lacunas específicas.

## Padrão obrigatório de grids no frontend

- O componente padrão de grids/listagens tabulares do sistema é `frontend/components/ui/DataGrid.tsx`.
- Sempre que uma tela nova exigir grid, tabela operacional, listagem com colunas, paginação, ordenação, filtros ou busca, deve-se usar `DataGrid` ou uma composição baseada nele.
- O componente legado `frontend/components/ui/Table.tsx` deve ser tratado apenas como camada de compatibilidade, convergindo para o mesmo padrão visual e funcional do `DataGrid`.
- É proibido criar novas tabelas ad hoc com `<table>` inline em páginas de negócio quando o caso for um grid/listagem padrão.
- Ao refatorar telas antigas com grid, priorizar migração para `DataGrid`.
- Exceção definida: o formulário/construtor de proposta comercial possui fluxo próprio e não precisa seguir esse padrão de grid.

## Padrão obrigatório de navegação interna no frontend

- O padrão oficial de navegação interna por abas/submenus em páginas internas é a composição baseada em `cpanel-tabs` e `cpanel-tab` definida em `frontend/styles/ui-kit.css`.
- Sempre que uma tela interna exigir navegação por abas, subtelas ou seções irmãs, deve-se reutilizar esse padrão visual e estrutural.
- O estado ativo deve manter destaque visual real, com fundo preenchido, barra/acento visual e contraste suficiente; não usar apenas contorno como indicação principal.
- Novas navegações internas não devem criar estilos paralelos quando o caso couber no padrão de `cpanel-tab`.
- Ao refatorar telas antigas com abas internas, priorizar convergência para esse padrão.
- Exceção definida: o formulário/construtor de proposta comercial continua sendo tratado como fluxo especial e não precisa seguir esse padrão de navegação interna.

## Fluxo obrigatório de migrations e provisionamento (SPEC M3.2)

- O caminho operacional de migrations do GPROS Gráfica é `backend/database/migrations-core`.
  `php artisan migrate` (sem `--path`) executa exclusivamente esse diretório.
- `backend/database/migrations` (87 migrations históricas) está **congelado**: não recebe
  migrations novas, não deve ser executado por este produto e pedir `--path=database/migrations`
  aborta com mensagem clara (`App\Support\Migrations\CoreMigrationPaths`).
- Migrations novas do produto devem ser criadas com `php artisan make:migration` (que já grava
  em `migrations-core`) — um único fluxo, sem duplicação entre diretórios.
- O provisionamento de desenvolvimento é feito por `php artisan gpros:provision-core`
  (idempotente, bloqueado fora de local/development/testing); credenciais de teste são geradas
  aleatoriamente e gravadas fora do repositório, nunca em arquivo versionado.
