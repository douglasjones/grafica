# M2.5 — Desacoplamento comercial de WorkSites

## Status

**CONCLUÍDA**, com separação dos fluxos comerciais por cliente do vínculo operacional opcional a WorkSites. WorkSites e seus contratos operacionais continuam presentes. A separação não removeu todas as referências ao legado: referências explícitas em payloads continuam validadas para manter compatibilidade com registros e fluxos existentes.

## Arquivos alterados

- `backend/app/Modules/Clients/Services/ClientContractService.php`
- `backend/app/Modules/Clients/Services/ClientOccurrenceService.php`
- `backend/app/Modules/Clients/Controllers/ClientOccurrenceController.php`
- `backend/tests/Unit/CommercialWorkSiteDecouplingTest.php` — testes sem banco para as regras opcionais e a preservação de campo omitido.
- `docs/m2_5_desacoplamento_comercial.md` — este relatório.

Nenhuma rota, resposta pública, migration, coluna, foreign key, seeder, permissão, menu ou arquivo do frontend foi alterado.

## Alterações funcionais

### Contratos por cliente

- `create()` continua aceitando contrato sem `work_site_id`; só valida/consulta WorkSite se o campo for informado.
- `update()` agora distingue campo omitido de `work_site_id: null`: campo omitido preserva o vínculo legado; `null` explícito o remove; um ID informado continua validado para a mesma empresa e cliente.
- Os métodos próprios de contratos por posto (`createWorkSiteContract`, `updateWorkSiteContract`, listagem e exclusão) não foram alterados.
- Dados comerciais, resolução do cliente/empresa, itens, valores, status, respostas e relações devolvidas permanecem nos mesmos caminhos.

### Ocorrências

- Criação continua permitindo ocorrência vinculada ao cliente sem posto; a validação e consulta de WorkSite só são usadas quando um ID é fornecido.
- No update, `work_site_id` é opcional. Se omitido, o vínculo histórico é preservado; `null` explícito o limpa; ID informado é validado pela empresa e pelo cliente da ocorrência.
- As respostas mantêm o campo existente e o carregamento de relações de usuário. A relação/model attribute de WorkSite foi mantida para não perder compatibilidade com registros antigos.

As mudanças de `update` tornam a omissão do campo não destrutiva. Não há alteração de formato de resposta nem remoção de capacidade operacional existente.

## Dependências eliminadas e remanescentes

**Eliminado do caminho comercial sem posto:** não há necessidade de carregar/consultar WorkSites para criar contratos por cliente ou ocorrências sem `work_site_id`; updates sem o campo também não consultam nem limpam o vínculo existente.

**Remanescentes intencionais para compatibilidade e fluxos operacionais:**

- `ClientContractService` conserva import e validação de `WorkSite` quando o payload pede associação, além dos métodos dedicados a contratos por posto.
- `ClientOccurrenceService` conserva resolução e listagem por posto para IDs fornecidos e endpoints legados.
- `ClientOccurrence` mantém `work_site_id` e a relação `workSite()`.
- `ContractService` continua ligado a `ShiftType`, `ScaleType`, `Service` e `Role`; essas relações e suas FKs ainda exigem decisão de escopo e tratamento de dados antes de desacoplamento posterior.
- A coluna/FK de WorkSite em `contracts` e `client_occurrences`, contratos operacionais, rotas e consumers de WorkSites permanecem.

Portanto, esta etapa remove a obrigatoriedade funcional do caminho por cliente, mas não torna WorkSites removível. A remoção exige tratar as dependências remanescentes e o schema em tarefa autorizada.

## Testes e validações

- PHPUnit direcionado: `php vendor/bin/phpunit --no-configuration tests/Unit/CoreContractStructureTest.php tests/Unit/CommercialWorkSiteDecouplingTest.php` — **8 testes, 190 assertions, aprovado**.
- `php -l` nos três arquivos de produção alterados e no teste novo — **sem erros**.
- `php artisan route:list --sort=definition --json` em ambiente de teste isolado — **159 rotas totais, 155 API, 0 duplicidades exatas, 0 actions de controller inválidas**. Resultado compatível em contagem com a validação M2.3-A; nenhuma rota/middleware foi editada. O comando listou controllers, URIs e middlewares sem iniciar servidor.
- Middleware observado nas rotas API: 153 com `auth:sanctum`, 153 com proteção de expiração de token/contexto de empresa, e 109 com autorização de módulo.
- Não foram executados testes Feature: dependem de banco/schema. Logo, persistência real, integração Eloquent, constraints/FKs e fluxos operacionais não foram exercitados nesta tarefa.
- Caches/manifestos da listagem foram redirecionados para diretório temporário externo e removidos. PHPUnit criou `backend/vendor/bin/.phpunit.result.cache`; o arquivo temporário foi removido após a execução. Nenhum cache de Laravel ou log permaneceu no projeto.

## Riscos e pendências para M2.6

- As FKs e colunas históricas permanecem; nenhuma validação de schema ou dados foi feita. Não remover WorkSites, ShiftTypes, ScaleTypes ou tabelas operacionais com base apenas nesta alteração.
- Não executar mudanças de schema até decidir o destino de contratos e ocorrências legados associados a postos e de linhas de contrato com IDs de turno/escala.
- O novo comportamento de atualização trata campo omitido como “preservar” e `null` explícito como “desassociar”. Clientes que pretendam limpar vínculo devem enviar `work_site_id: null`.
- A cobertura automatizada da nova lógica sem banco protege as regras estruturais e de validação; ela não substitui testes Feature com banco descartável para comprovar persistência e isolamento multiempresa.

## Integridade do escopo

- `gpros-crm-base` não foi acessado nem alterado nesta tarefa.
- Nenhuma migration, seeder, tabela, dado, rota, permissão, menu ou módulo foi removido.
- Não foram instaladas dependências, executados migrations/seeders, iniciados containers/serviços, ou executadas operações de banco.
- Nenhum commit ou push foi realizado; o repositório de destino não possui `HEAD` nem remote configurado.
