# M2.3 — Desacoplamento do registro de rotas

## Resultado

O registro central deixou de enumerar individualmente os arquivos de rotas dos módulos e passou a descobrir, validar e registrar os arquivos `Routes/api.php` dos módulos existentes. Nenhum módulo, endpoint, controller, middleware, permissão ou arquivo interno de módulo foi removido ou alterado.

O resultado demonstra equivalência **estática dos contratos inventariados**; não afirma equivalência funcional em runtime, pois Laravel e serviços não foram inicializados.

## Alterações

- `backend/bootstrap/app.php`: substituídos os registros individuais por descoberta de `app/Modules/*/Routes/api.php`, ordenação lexical determinística, validação do caminho canônico sob `app/Modules/<módulo>/Routes/api.php` e agrupamento com o mesmo middleware `api`.
- `backend/tests/Unit/CoreContractStructureTest.php`: verifica descoberta restrita e ordenada, preservação das rotas centrais e existência das classes de controller referenciadas, sem exigir uma lista fechada de módulos Facilities.
- Nenhum arquivo de rota de módulo ou `backend/routes/api.php` foi alterado.

## Registro e comparação estática

O mecanismo anterior registrava explicitamente, nesta ordem: `Auth`, `Permissions`, `Wizard`, `Company`, `Cpanel`, `Clients`, `Settings`, `WorkSites`, `Operational`.

O novo mecanismo encontrou os nove arquivos de rota existentes e os registrou em ordem lexical: `Auth`, `Clients`, `Company`, `Cpanel`, `Operational`, `Permissions`, `Settings`, `Wizard`, `WorkSites`. Os arquivos continuam sob o agrupamento `api`; os prefixos e middlewares declarados nos arquivos não foram modificados.

Inventário isolado das declarações antes e depois, sem inicializar Laravel:

| Verificação | Antes | Depois |
|---|---:|---:|
| Declarações de rota | 155 | 155 |
| Contratos ausentes/adicionados na comparação multiconjunto de método, URI, middlewares, controller/action e nome | — | 0 |
| Chaves duplicadas de método e URI normalizada | 0 | 0 |
| Arquivos de rota de módulos descobertos | — | 9 |

A comparação encontrou **141 diferenças de posição** na sequência global, consequência da ordem lexical determinística. Não foram encontradas sobreposições entre módulos. Há dois pares de URI estática/parametrizada no mesmo arquivo: `Cpanel` (`group-templates/modules` e `group-templates/{id}`) e `Clients` (`clients/dashboard` e `clients/{id}`). Em ambos os casos, a declaração estática continua antes da parametrizada no arquivo, cuja ordem interna não mudou.

Não foram encontradas declarações de nomes de rota ou restrições `where()` nos arquivos de rota inventariados. A análise estática não prova todos os efeitos do roteador em runtime; por isso, a equivalência afirmada limita-se aos contratos capturados.

## Testes e verificações

- PHPUnit oficial, antes da alteração: **6 testes, 182 assertions — aprovado**.
- PHPUnit oficial, depois da alteração: **6 testes, 182 assertions — aprovado**.
- `php -l` em `backend/bootstrap/app.php` e `backend/tests/Unit/CoreContractStructureTest.php`: **sem erros**.
- Inventário estático: **155 contratos antes e depois; multiconjuntos equivalentes**.
- Nenhuma referência explícita a caminhos de rotas de `Clients`, `WorkSites` ou `Operational` permanece no registrador central.
- Nenhuma remoção, alteração de endpoint, alteração de middleware/permissão, teste Feature, inicialização de banco/serviço/container ou alteração no repositório original foi realizada.
- Sem commit ou push.

## Riscos e pendências

- A ordem global entre módulos mudou. A inspeção não encontrou sobreposições entre módulos; os dois pares estático/parametrizado identificados permanecem ordenados dentro de seus arquivos. Se módulos ou rotas forem alterados, repetir a comparação antes de novas remoções.
- A tarefa atual chama o desacoplamento de rotas de M2.3; o plano M2.1 lista o fronteiramento de domínio como M2.3 e o registro de rotas como M2.4, com a definição dos endpoints a preservar como pré-requisito. A alteração aqui somente generaliza o registro e mantém todos os endpoints existentes. Confirmar com a Gerência a sequência aplicável antes de remover ou separar rotas por domínio.
- Não foi feita validação de equivalência em runtime. Uma validação dinâmica futura requer autorização e ambiente seguro; não se deve interpretar os testes estruturais como teste de execução do Laravel.

## Próxima etapa

Nenhum trabalho M2.4 foi iniciado. Antes de qualquer remoção futura, confirmar a sequência e o escopo de endpoints com a Gerência, eliminar dependências pendentes e repetir as verificações estruturais e de inventário apropriadas.
