<?php

namespace App\Modules\Commercial\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Commercial\Presenters\CostSnapshotPresenter;
use App\Modules\Commercial\Requests\StoreCostSnapshotRequest;
use App\Modules\Commercial\Services\CompositionAssembler;
use App\Modules\Commercial\Services\QuoteItemCostSnapshotService;
use App\Modules\Commercial\Support\Cost\CostSnapshotRefused;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * SPEC GRAF-COM-B2-DEV-07 (ARQ-02 **R9** §5.8) — HTTP do **custo congelado**
 * (`PC-1`, entregável `F5-HTTP`).
 *
 * Duas rotas, duas operações, nenhuma terceira:
 *
 * | Rota | Operação | Permissão | Resposta |
 * | --- | --- | --- | --- |
 * | `POST /api/v1/commercial/configurations/{id}/cost-snapshots` | congela o custo da configuração para a quantidade declarada | `commercial.configurations,update` | `201` |
 * | `GET /api/v1/commercial/cost-snapshots/{id}` | lê o snapshot congelado | `commercial.configurations,view` | `200` |
 *
 * **O que não existe, e é deliberado:** `PUT`/`PATCH`/`DELETE` de snapshot
 * (append-only — correção é um snapshot novo, §6.5), rota de `drift` e
 * `supersedes_id` no corpo. A superfície é exatamente a aprovada; qualquer rota
 * a mais seria contrato novo, não exposição.
 *
 * **Por que `update` no `POST`:** congelar custo **muda** o estado comercial do
 * item (a partir do snapshot ele é a verdade do orçamento, §6.1) — é a mesma
 * decisão de `CB1-E07` (`preview` com `update`, §5.2). O `GET` é `view` porque
 * ler um registro já congelado não altera nada.
 *
 * Controller **fino**, como os vizinhos: transporte no
 * `StoreCostSnapshotRequest`, resolução de empresa/configuração/motor/insumo/
 * regra/persistência/auditoria no `QuoteItemCostSnapshotService` (§6.1) e
 * resposta no `CostSnapshotPresenter`. Esta classe **não** calcula, **não**
 * consulta banco e **não** decide se o snapshot é gravável — ela só traduz o
 * veredito do serviço para HTTP.
 *
 * **`company_id` nunca vem do payload nem da query**: sai do `CompanyContext`
 * (`company.context`) e o `Request` recusa o campo se o cliente o enviar
 * (§8.4/§8.6). Configuração de outra empresa é **indistinguível** de
 * inexistente (`404 configuration.not_found`) porque quem garante isso é
 * `ItemConfigurationService::find`, chamado pelo serviço; snapshot de outra
 * empresa idem, por `QuoteItemCostSnapshotService::find`.
 */
class CostSnapshotController extends Controller
{
    /** Funcionalidade de §5.2 (provisionada em `migrations-core`, F3). */
    public const MODULE_SLUG = 'commercial.configurations';

    public function __construct(
        private readonly QuoteItemCostSnapshotService $snapshotService,
        private readonly CostSnapshotPresenter $presenter,
    ) {
    }

    /**
     * `POST /api/v1/commercial/configurations/{id}/cost-snapshots` — `PC-1`.
     *
     * `201` com o snapshot congelado. Não há `try/catch` para
     * `ItemConfigurationException`: ela carrega `code` + `errors` + `status` de
     * §11.1 e se renderiza sozinha. `CostSnapshotRefused` **é** capturada,
     * porque é `RuntimeException` de L2 com `status`/`code`/`blockers` e não
     * conhece HTTP — a tradução para o envelope de §5.4 vive em
     * {@see CostSnapshotController::refusal()}, com as **mesmas** mensagens de
     * `preview`/`copy` para o **mesmo** estado do motor.
     *
     * **Bloqueio de custo (D-2) não é recusa:** com composição montada, o
     * snapshot é gravado com `result`/`cost_hash`/`calculated_at` nulos
     * (NUL-10) e a resposta é `201`. Converter D-2 em `422` esconderia
     * exatamente o estado que o registro existe para guardar (§6.2) — nota
     * `DEV-07-D01`, que corrige a expectativa de `T-PC-04` do plano de DEV-06.
     */
    public function store(StoreCostSnapshotRequest $request, int $id): JsonResponse
    {
        try {
            $snapshot = $this->snapshotService->snapshot(
                $this->companyId($request),
                $id,
                (string) $request->validated()['quantity'],
                $request->user()?->id,
                $request
            );
        } catch (CostSnapshotRefused $refused) {
            throw $this->refusal($refused);
        }

        return response()->json([
            'data' => $this->presenter->toArray($snapshot),
            'message' => 'Custo do item congelado com sucesso.',
        ], Response::HTTP_CREATED);
    }

    /**
     * `GET /api/v1/commercial/cost-snapshots/{id}` — `PC-1`.
     *
     * `200` com o mesmo `data` do `POST`, sem `message` (é leitura, não ato).
     * Snapshot inexistente **ou** de outra empresa ⇒ `404` idêntico (§8.6), sem
     * revelar existência alheia — o escopo é aplicado na consulta, no serviço.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $snapshot = $this->snapshotService->find($this->companyId($request), $id);

        return response()->json(['data' => $this->presenter->toArray($snapshot)]);
    }

    /**
     * Traduz a recusa de congelamento para o envelope de §5.4/§11.2.
     *
     * A mensagem e o campo ancorado são **os mesmos** de `GET .../cost`, de
     * `CB1-E07` e de `CB1-E08` para o estado equivalente — o cliente trata um
     * único formato de recusa no módulo inteiro:
     *
     * - `version.not_active` (409) → `errors.status`;
     * - `cost.blocked` (422) → `errors.calculation_blockers` (lista do motor,
     *   com os 15 códigos de R-16);
     * - qualquer outra (hoje só `cost.snapshot_already_superseded`, inalcançável
     *   por esta rota porque `supersedes_id` é recusado no corpo) →
     *   `errors.snapshot`, sem inventar código novo em §11.1.
     *
     * @throws HttpResponseException
     */
    private function refusal(CostSnapshotRefused $refused): HttpResponseException
    {
        $payload = match ($refused->costCode) {
            TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE => [
                'message' => CompositionAssembler::MESSAGE_VERSION_NOT_ACTIVE,
                'code' => $refused->costCode,
                'errors' => ['status' => [CompositionAssembler::MESSAGE_VERSION_NOT_ACTIVE]],
            ],
            CompositionAssembler::CODE_COST_BLOCKED => [
                'message' => CompositionAssembler::MESSAGE_COST_BLOCKED,
                'code' => $refused->costCode,
                'errors' => ['calculation_blockers' => array_values($refused->blockers)],
            ],
            default => [
                'message' => $refused->getMessage(),
                'code' => $refused->costCode,
                'errors' => ['snapshot' => [$refused->getMessage()]],
            ],
        };

        return new HttpResponseException(response()->json($payload, $refused->status));
    }

    /** Empresa do contexto autenticado (`company.context`), nunca do payload. */
    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
