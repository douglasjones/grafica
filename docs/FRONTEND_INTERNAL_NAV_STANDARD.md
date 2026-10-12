# Frontend Internal Navigation Standard

## Decisão

O padrão oficial de navegação interna do sistema é o conjunto:

- `cpanel-tabs`
- `cpanel-tab`

Definido em:

- `frontend/styles/ui-kit.css`

## Quando usar

Use esse padrão para:

- abas internas de páginas
- submenus de detalhe/edição
- troca entre seções irmãs dentro da mesma tela
- navegação local entre módulos internos do mesmo contexto

## Regras visuais

- a aba ativa deve ter destaque com fundo preenchido
- o estado ativo não deve depender apenas de contorno
- o componente deve manter contraste claro entre ativo, hover e inativo
- a linguagem visual deve seguir a identidade azul do sistema com acento visual coerente

## Diretriz de projeto

- novas telas internas com abas não devem criar um segundo padrão de navegação
- a implementação deve partir de `cpanel-tabs` e `cpanel-tab`
- ajustes pontuais podem existir por contexto, mas sem romper o padrão base

## Exceção aprovada

- o formulário/construtor da proposta comercial continua sendo um fluxo especial e não entra nesta regra
