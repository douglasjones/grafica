# Architecture Pattern

## Layers
- `Application/Actions`: camada HTTP (entrada/saída), valida request, lê `token_data`, chama service/use case, mapeia status code.
- `Application/Services`: orquestra fluxos e coordena regras entre use cases/repositórios.
- `Application/UseCases`: regra de negócio de um fluxo específico (um caso de uso por classe).
- `Domain/Repositories`: contratos de persistência.
- `Infrastructure/Persistence`: implementação concreta de banco.

## Action Standard
- Toda Action deve `extends App\Application\Actions\Action`.
- Implementar somente `protected function action(): Response`.
- Usar `respondWithData(...)` para respostas JSON padronizadas.
- Não acessar PDO/SQL direto dentro de Action.

## Use Case Standard
- Nome: `<Verbo><Entidade>UseCase`.
- Método principal: `execute(...)` com parâmetros explícitos.
- Regras do fluxo ficam no use case (validações de negócio, defaults, orquestração).
- Exceções de negócio do fluxo ficam ao lado do use case.

## Example Implemented
- `Application/UseCases/User/CreateUserUseCase`
  - Verifica duplicidade de login por tenant.
  - Aplica `password_hash`.
  - Persiste via `UserRepositoryInterface`.
- `CreateUserAction` delega ao `UserService`, que delega ao `CreateUserUseCase`.
