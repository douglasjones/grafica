<?php

namespace App\Modules\ProductionModels\Exceptions;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/**
 * SPEC GRAF-FT-MODELO-F2 §4.4 — a revisão não avançou porque não está íntegra.
 *
 * O envio para análise (§5.4) e a publicação (§5.5) rodam o **mesmo** portão
 * (`ProductionModelIntegrityService::evaluate`) e recusam o avanço quando há
 * qualquer bloqueio. A exceção existe para o serviço não decidir HTTP: ela
 * carrega a lista **completa**, na ordem do contrato, e o controller a traduz em
 * `422` com `errors.integrity_blockers` (a chave que a request usa para erro de
 * campo) mais `data.blockers` com o `path` de cada item, para a tela abrir o
 * campo culpado em vez de mostrar uma frase genérica.
 *
 * A mensagem é a **do contrato** (§2.8 linha 355): `A revisão não está íntegra.`
 * — congelada e idêntica no `submit` e no `publish`, porque o gate é o mesmo; o
 * detalhe do que falta viaja em `errors.integrity_blockers`/`data.blockers`.
 * `data` é aditivo (errata aprovada sobre §2.8): o contrato descreve só
 * `message` + `errors`, e a lista estruturada com `path` é o que a tela consome.
 *
 * Não estende `ValidationException` de propósito: validação de payload é `422`
 * do `FormRequest` e acontece antes; integridade de conteúdo é uma decisão de
 * negócio sobre dado **já gravado**, com mensagem própria.
 */
class IntegrityBlockedException extends RuntimeException
{
    /**
     * Mensagem congelada do `422` de integridade (`§2.8`).
     */
    public const MESSAGE = 'A revisão não está íntegra.';

    /**
     * @param  array<int, array{code: string, message: string, path: string}>  $blockers
     */
    public function __construct(private readonly array $blockers)
    {
        parent::__construct(self::MESSAGE);
    }

    /**
     * Lista estruturada: `code` (chave estável), `message` (pt-BR) e `path`.
     *
     * @return array<int, array{code: string, message: string, path: string}>
     */
    public function blockers(): array
    {
        return $this->blockers;
    }

    /**
     * Só as mensagens, no formato `errors` do Laravel (`422`).
     *
     * @return array<int, string>
     */
    public function messages(): array
    {
        return array_values(array_map(
            static fn (array $blocker): string => (string) ($blocker['message'] ?? ''),
            $this->blockers
        ));
    }

    /**
     * Tradução HTTP única: `422` com `errors.integrity_blockers` (o mesmo
     * formato de erro de campo do `FormRequest`, então a tela já sabe exibir) e
     * `data.blockers` com a lista completa — `code` para o teste, `message` para
     * o usuário, `path` para abrir o campo culpado.
     *
     * O `render()` fica na exceção, e não no controller, porque o mesmo portão
     * decide o avanço em duas rotas (`submit` e `publish`): repetir o
     * `try/catch` em cada uma seria duas chances de responder diferente. A
     * consulta `GET /integrity` usa o mesmo `evaluate()` mas **não** lança —
     * diagnóstico não é tentativa de avanço, e ali o `ready: false` responde
     * `200`.
     */
    public function render(Request $request): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'errors' => [
                'integrity_blockers' => $this->messages(),
            ],
            'data' => [
                'ready' => false,
                'blockers' => $this->blockers,
            ],
        ], 422);
    }
}
