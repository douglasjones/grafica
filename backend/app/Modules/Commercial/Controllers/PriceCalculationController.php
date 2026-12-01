<?php

namespace App\Modules\Commercial\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Commercial\Requests\CalculateItemPriceRequest;
use App\Modules\Commercial\Services\PricingService;
use Illuminate\Http\JsonResponse;

/**
 * SPEC GRAF-COM-B2-DEV-08-**R2** (ARQ-02 **R9** §5.8.1) — a **operação de
 * preço** sobre o custo congelado.
 *
 * | Rota | Operação | Permissão | Resposta |
 * | --- | --- | --- | --- |
 * | `POST /api/v1/commercial/cost-snapshots/{id}/price` | calcula o preço do custo congelado com a versão de política escolhida | `commercial.pricing,create` | `200` |
 *
 * **`PC-3 = A` — calcula e devolve, não grava.** O significado da rota é "quanto
 * custaria pela política X", e não "o preço deste item está fechado" (§4.12.1 +
 * `DEV-06` `PC-3`): `quote_item_price_snapshots` continua intocada, nenhuma
 * auditoria de preço é emitida e não existe `id` de preço a devolver. Por isso a
 * operação **não** tem presenter de registro — o corpo é `PriceResult::toArray()`
 * verbatim, que é a forma canônica de §6.3.2 e nada acrescenta a ela.
 *
 * **`200` e não `201`:** nada foi criado. É a mesma distinção que §5.8 faz entre
 * congelar custo (`201`) e ler custo (`200`).
 *
 * **Sem `try/catch`.** `PricingException` carrega `code`, `errors` e `status` de
 * §11.5 e se renderiza sozinha (`PricingException::render()`), com as mensagens
 * do catálogo — reimplementar a tradução aqui criaria um segundo contrato de
 * erro para o mesmo motor, exatamente o que §11.5 proíbe.
 *
 * **`company_id` nunca vem do payload nem da query**: sai do `CompanyContext`
 * (`company.context`), e o `Request` recusa o campo se o cliente o enviar. O
 * isolamento é do serviço: snapshot de outra empresa ⇒ `422
 * pricing.cost_unavailable` e versão de outra empresa ⇒ `404
 * pricing.policy_not_found`, ambos **indistinguíveis** do inexistente (§8.6).
 */
class PriceCalculationController extends Controller
{
    /** Funcionalidade de §5.8.1, provisionada em `migrations-core` (`DEV-07`). */
    public const MODULE_SLUG = 'commercial.pricing';

    public function __construct(private readonly PricingService $pricing)
    {
    }

    /**
     * `POST /api/v1/commercial/cost-snapshots/{id}/price` — §5.8.1.
     *
     * `200` com `{ "data": { … } }` contendo **exatamente** os campos de
     * `PriceResult::toArray()`: os 15 do payload canônico de `price_hash`
     * (§6.3.2 — `hash_version` incluído, porque sem ele o hash publicado não é
     * reproduzível) mais `price_hash`, `unit_price` e `commercial_unit_price`.
     * Decimais são **string** na escala do domínio, nunca `float`.
     *
     * @throws \App\Modules\Commercial\Support\Pricing\PricingException
     *         `404 policy_not_found`, `422 policy_missing`/`policy_incomplete`/
     *         `cost_unavailable`, `500 invalid_result` — todos de §11.5,
     *         renderizados pelo próprio catálogo.
     */
    public function calculate(CalculateItemPriceRequest $request, int $id): JsonResponse
    {
        $result = $this->pricing->quoteForCompany(
            (int) $request->attributes->get('company_id'),
            $id,
            (int) $request->validated()['pricing_policy_version_id']
        );

        return response()->json(['data' => $result->toArray()]);
    }
}
