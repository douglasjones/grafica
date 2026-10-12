# PRODUCT_BRIEF

## Posicionamento do GPROS
GPROS e uma plataforma de gestao operacional para empresas de terceirizacao (facilities, seguranca e servicos terceirizados), orientada ao que acontece no posto em tempo real.

## Problema de mercado
As operacoes de terceirizacao costumam ficar fragmentadas entre planilhas, ERPs administrativos e controles manuais de ponto. Isso reduz visibilidade operacional, aumenta retrabalho e atrasa a resposta a desvios.

## Publico-alvo
- Empresas de terceirizacao multi-contrato e multi-posto.
- Gestores operacionais, coordenadores e supervisores de campo.
- Equipes administrativas que precisam fechar operacao e folha com rastreabilidade.

## Proposta de valor
Unificar planejamento, execucao, desvio e tratativa em um fluxo unico de operacao, com trilha auditavel e suporte de IA para acelerar a acao sobre ocorrencias.

## Fluxo central do produto
Contrato -> Posto -> Escala -> Evento operacional (`time_events`) -> Ocorrencia -> Tratativa -> Fechamento operacional/folha

## Diferenciais
- Produto orientado a fluxo operacional real, nao a modulos isolados.
- `time_events` como fonte de verdade do que ocorreu.
- `occurrences` como camada derivada para priorizar desvios.
- Multiempresa por `company_id` com isolamento de dados.
- Trilha de auditoria obrigatoria para acoes criticas.

## Papel da IA no produto
Agentes de IA atuam como executores operacionais assistidos no Command Center:
- listam pendencias do dia;
- abrem ocorrencias manuais quando necessario;
- apoiam tratativas em lote;
- geram rascunhos operacionais (ex.: escala semanal);
- registram contexto de acao com auditoria.

## Resumo para comunicacao interna
GPROS transforma o operacional de terceirizacao em um fluxo continuo, auditavel e acionavel. O sistema conecta planejamento e fato real do campo, detecta desvios via ocorrencias e usa IA para acelerar a tratativa sem perder governanca.
