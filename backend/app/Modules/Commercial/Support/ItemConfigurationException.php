<?php

namespace App\Modules\Commercial\Support;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Falha de domínio de L2 do Comercial, no envelope de §11.3 da ARQ-02.
 *
 * A SPEC pede `code` **aditivo**: `message` e `errors` continuam no formato
 * Laravel (é o que o frontend já trata) e `code` entra como campo novo para a
 * tela destacar o campo sem depender do texto (§8.3, §8.4). Por isso a classe
 * **herda** {@see ValidationException} em vez de inventar um handler:
 *
 * - `message`/`errors` → comportamento de `ValidationException::withMessages`;
 * - `code`             → o `configuration.*` de {@see ItemCostCodes};
 * - `status`           → 404/409/422, conforme a tabela §11.1 (o padrão de
 *   `ValidationException` é 422, então `locked` e `not_found` **precisam**
 *   declarar o seu).
 *
 * ```json
 * { "message": "Configuração não encontrada.",
 *   "code": "configuration.not_found",
 *   "errors": { "id": ["Configuração não encontrada."] } }
 * ```
 *
 * Imutável por construção: o campo ancorado (`errors.<campo>`) é decidido por
 * quem detecta a falha, porque só ele sabe se o sujeito do erro é o item, a
 * medida ou uma escolha específica (§8.2/§8.6).
 */
class ItemConfigurationException extends ValidationException
{
    /** Código `configuration.*` do envelope. */
    private ?string $itemCostCode = null;

    /** Campo ancorado em `errors.<campo>`. */
    private string $errorField = 'configuration';

    /**
     * Monta a falha a partir do catálogo §11.1.
     *
     * @param  string  $code  uma das constantes de {@see ItemCostCodes}
     * @param  string  $field  campo ancorado em `errors`, ex.: `catalog_item_id`
     * @param  array<string, string|int>  $parameters  rótulos da mensagem
     *
     * @throws \InvalidArgumentException quando o código ou os rótulos não batem
     *                                   com §11.1 (erro de programação, não de
     *                                   entrada)
     */
    public static function forCode(string $code, string $field, array $parameters = []): self
    {
        $message = ItemCostCodes::message($code, $parameters);

        /** @var self $exception */
        $exception = static::withMessages([$field => [$message]]);
        $exception->itemCostCode = $code;
        $exception->errorField = $field;
        $exception->status = ItemCostCodes::status($code);

        return $exception;
    }

    /** Código `configuration.*` a publicar no envelope. */
    public function itemCostCode(): ?string
    {
        return $this->itemCostCode;
    }

    /** Campo ancorado em `errors.<campo>`. */
    public function field(): string
    {
        return $this->errorField;
    }

    /**
     * Resposta HTTP: envelope §11.3 com `code` aditivo.
     */
    public function render(Request $request): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'code' => $this->itemCostCode,
            'errors' => $this->errors(),
        ], $this->status);
    }
}
