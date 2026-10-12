# Frontend Grid Standard

## Decisão

O padrão oficial de grids do sistema é o componente:

- `frontend/components/ui/DataGrid.tsx`

Ele deve ser usado como base para grids operacionais e administrativos do CRM.

## Quando usar

Use `DataGrid` para:

- listagens tabulares
- grids com busca
- grids com filtros
- grids com ordenação
- grids com paginação
- grids com ações por linha
- tabelas com cabeçalho fixo e leitura operacional

## Diretriz de projeto

- Novas telas com grid não devem criar `<table>` inline na página.
- Quando existir necessidade específica, a customização deve partir de `DataGrid`, não de uma implementação paralela.
- O componente `frontend/components/ui/Table.tsx` permanece apenas como compatibilidade para código existente e deve convergir para o `DataGrid`.

## Exceção aprovada

- O formulário/construtor da proposta comercial é um caso especial e não entra nesta regra de grid padrão.

## Adoção incremental

Prioridade de migração:

1. grids do módulo de clientes
2. grids operacionais e administrativos com paginação
3. tabelas auxiliares e listagens legadas
