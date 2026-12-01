<?php

namespace App\Modules\Commercial\Support\Pricing;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Falha de precificação, no envelope de §11.3 da ARQ-02 (SPEC
 * GRAF-COM-B1-ARQ-02 §11.5, revisão **R7**).
 *
 * Mesmo desenho de {@see \App\Modules\Commercial\Support\ItemConfigurationException},
 * e pelo mesmo motivo: `code` é **aditivo** — `message` e `errors` continuam no
 * formato Laravel que o frontend já trata, e `code` entra como campo novo para a
 * tela destacar o campo sem depender do texto:
 *
 * ```json
 * { "message": "Política de precificação incompleta para este item.",
 *   "code": "pricing.policy_incomplete",
 *   "errors": { "markup_percent": ["Política de precificação incompleta para este item."] } }
 * ```
 *
 * - `code`   → o `pricing.*` de {@see PricingCodes} (seis, sem exceção);
 * - `status` → 404/422/500 conforme a tabela §11.5 (o padrão de
 *   `ValidationException` é 422, então `policy_not_found` e `invalid_result`
 *   **precisam** declarar o seu);
 * - âncora (`errors.<campo>`) → decidida por quem detecta a falha, porque só ele
 *   sabe se o sujeito é a versão, o markup ou o snapshot de custo (§8.2/§8.6).
 *
 * **[F6-A] Não existe rota de precificação nesta fase**: quem captura é o
 * chamador de L2 (B2) ou o teste. Quando a superfície de escrita chegar no
 * **F6-B** (§5.7), o controller a converte com `render()` como já faz a
 * configuração de item — nenhuma tradução nova precisa ser inventada.
 */
class PricingException extends ValidationException
{
    /** Código `pricing.*` do envelope. */
    private ?string $pricingCode = null;

    /** Campo ancorado em `errors.<campo>`. */
    private string $errorField = 'pricing';

    /**
     * Monta a falha a partir do catálogo §11.5.
     *
     * @param  string  $code  uma das constantes de {@see PricingCodes}
     * @param  string  $field  campo ancorado em `errors`, ex.: `markup_percent`
     * @param  array<string, array<int, string>>  $extraErrors  âncoras
     *                                                        adicionais (ex.: `markup_percent` ao lado de
     *                                                        `cost_snapshot_id` em `cost_unavailable`)
     *
     * @throws \InvalidArgumentException quando o código não pertence a §11.5
     *                                   (erro de programação, não de entrada)
     */
    public static function forCode(string $code, string $field, array $extraErrors = []): self
    {
        $message = PricingCodes::message($code);

        /** @var self $exception */
        $exception = static::withMessages([$field => [$message]] + $extraErrors);
        $exception->pricingCode = $code;
        $exception->errorField = $field;
        $exception->status = PricingCodes::status($code);

        return $exception;
    }

    /** Código `pricing.*` a publicar no envelope. */
    public function pricingCode(): ?string
    {
        return $this->pricingCode;
    }

    /** Campo ancorado em `errors.<campo>`. */
    public function field(): string
    {
        return $this->errorField;
    }

    /**
     * Resposta HTTP: envelope §11.3 com `code` aditivo (mesmo formato de
     * {@see \App\Modules\Commercial\Support\ItemConfigurationException::render()}).
     */
    public function render(Request $request): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'code' => $this->pricingCode,
            'errors' => $this->errors(),
        ], $this->status);
    }
}
