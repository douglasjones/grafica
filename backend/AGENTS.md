# Backend Action Pattern

- Toda Action deve `extends App\Application\Actions\Action` e implementar apenas `protected function action(): Response`.
- A Action deve ficar fina: validação de entrada, leitura de `token_data`, chamada de service e mapeamento de resposta HTTP.
- Não usar acesso direto a banco (PDO/SQL) dentro de Action; persistência e regras de autenticação/autorização ficam em `Application/Services` (e repositórios quando aplicável).
- Retornos JSON devem usar `respondWithData(...)` da classe base para manter padrão de payload e headers.
- Falhas devem registrar log com contexto e retornar `errorCode` consistente.
