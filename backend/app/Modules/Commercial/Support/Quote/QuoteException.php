<?php

namespace App\Modules\Commercial\Support\Quote;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Falha de domínio do **orçamento**, no mesmo envelope de §11.3 da ARQ-02.
 *
 * Mesmo desenho de
 * {@see \App\Modules\Commercial\Support\ItemConfigurationException} e de
 * {@see \App\Modules\Commercial\Support\Pricing\PricingException}, e pelo mesmo
 * motivo: `code` é **aditivo** — `message` e `errors` continuam no formato
 * Laravel que o frontend já trata, e `code` entra como campo novo para a tela
 * destacar o campo sem depender do texto:
 *
 * ```json
 * { "message": "Orçamento não encontrado.",
 *   "code": "quote.not_found",
 *   "errors": { "id": ["Orçamento não encontrado."] } }
 * ```
 *
 * - `code`   → o `quote.*` de {@see QuoteCodes} (oito, sem exceção);
 * - `status` → 404/409/422 conforme o catálogo (o padrão de
 *   `ValidationException` é 422, então `not_found` e `not_draft` **precisam**
 *   declarar o seu);
 * - âncora (`errors.<campo>`) → decidida por quem detecta a falha, porque só
 *   ele sabe se o sujeito é o orçamento, o item de catálogo ou o cliente.
 *
 * **Fronteira de responsabilidade:** esta classe cobre só o que o agregado
 * decide. Configuração de item continua falhando por
 * `configuration.not_found`, e custo/preço continuam falhando por
 * `cost.*`/`pricing.*` — o serviço do orçamento não traduz essas exceções
 * porque a transação desfaz a linha de qualquer forma e o diagnóstico
 * específico é mais útil que o genérico.
 */
class QuoteException extends ValidationException
{
    /** Código `quote.*` do envelope. */
    private ?string $quoteCode = null;

    /** Campo ancorado em `errors.<campo>`. */
    private string $errorField = 'quote';

    /**
     * Monta a falha a partir do catálogo {@see QuoteCodes}.
     *
     * @param  string  $code  uma das constantes de {@see QuoteCodes}
     * @param  string  $field  campo ancorado em `errors`, ex.: `catalog_item_id`
     *
     * @throws \InvalidArgumentException quando o código não pertence ao catálogo
     *                                   (erro de programação, não de entrada)
     */
    public static function forCode(string $code, string $field): self
    {
        $message = QuoteCodes::message($code);

        /** @var self $exception */
        $exception = static::withMessages([$field => [$message]]);
        $exception->quoteCode = $code;
        $exception->errorField = $field;
        $exception->status = QuoteCodes::status($code);

        return $exception;
    }

    /** Código `quote.*` a publicar no envelope. */
    public function quoteCode(): ?string
    {
        return $this->quoteCode;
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
            'code' => $this->quoteCode,
            'errors' => $this->errors(),
        ], $this->status);
    }
}
