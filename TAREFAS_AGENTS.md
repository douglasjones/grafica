Objetivo: endurecer as regras de conclusão do painel de implantação, para que cada etapa só seja marcada como concluída quando atender critérios reais de negócio.

Contexto:
- o painel de implantação já existe
- o setup já possui as 5 etapas
- não refazer o painel
- apenas ajustar as regras de status

Tarefa:

1) Definir regras reais de conclusão por etapa

Cadastro inicial:
- concluído quando existir tipo de cadastro definido e entidade principal válida

Posto de trabalho:
- concluído quando existir pelo menos 1 posto com endereço completo

Contrato e serviços:
- concluído quando existir pelo menos 1 contrato válido e pelo menos 1 serviço vinculado

Turnos do posto:
- concluído quando existir pelo menos 1 turno válido vinculado a posto + contrato + serviço

Escala inicial:
- concluído quando existir pelo menos 1 escala criada
- marcar como "em andamento" se houver escala sem cobertura completa

2) Ajustar os status:
- Não iniciado
- Em andamento
- Concluído

3) Ajustar o resumo do painel para refletir pendências reais
Exemplos:
- 1 contrato sem serviço
- 2 escalas com cobertura incompleta
- 1 posto sem turno

4) Exibir mensagens curtas e claras nas etapas pendentes

Exemplos:
- Falta cadastrar serviços do contrato
- Falta configurar turnos do posto
- Faltam colaboradores para completar a escala

Entrega esperada:
- regras de status corrigidas
- painel mais fiel à situação real da implantação
- arquivos alterados listados

Não explicar. Executar e listar arquivos alterados.