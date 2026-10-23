<?php

namespace App\Modules\TechnicalSheets\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Permissions\Services\PermissionService;
use App\Modules\TechnicalSheets\Presenters\TechnicalSheetPresenter;
use App\Modules\TechnicalSheets\Presenters\TechnicalSheetVersionPresenter;
use App\Modules\TechnicalSheets\Requests\StoreTechnicalSheetRequest;
use App\Modules\TechnicalSheets\Requests\StoreTechnicalSheetVersionRequest;
use App\Modules\TechnicalSheets\Requests\TechnicalSheetCostRequest;
use App\Modules\TechnicalSheets\Requests\TechnicalSheetIndexRequest;
use App\Modules\TechnicalSheets\Requests\UpdateTechnicalSheetRequest;
use App\Modules\TechnicalSheets\Requests\UpdateTechnicalSheetVersionRequest;
use App\Modules\TechnicalSheets\Requests\UpdateTechnicalSheetVersionStatusRequest;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use App\Modules\TechnicalSheets\Services\TechnicalSheetService;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-BASE-04.B §5.1 — endpoints das fichas técnicas e suas versões.
 *
 * A ficha é a variante produtiva de um item do catálogo; o conteúdo (etapas,
 * recursos, materiais e variáveis) pertence sempre a uma versão. Não existe
 * rota de exclusão de versão ativa nem restauração de ficha: inativar é o
 * caminho para retirar a versão de uso.
 */
class TechnicalSheetController extends Controller
{
    private const MODULE_SLUG = 'productive.technical_sheets';

    public function __construct(
        private readonly TechnicalSheetService $sheetService,
        private readonly TechnicalSheetCostService $costService,
        private readonly TechnicalSheetPresenter $sheetPresenter,
        private readonly TechnicalSheetVersionPresenter $versionPresenter,
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(TechnicalSheetIndexRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json(
            $this->sheetPresenter->paginated(
                $this->sheetService->paginate($companyId, $request->validated())
            )
        );
    }

    /**
     * Seletores de §5.11. `attributes` só vem preenchido com `catalog_item_id`.
     */
    public function options(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);
        $itemId = $request->query('catalog_item_id');
        $catalogItemId = is_numeric($itemId) ? (int) $itemId : null;

        return response()->json([
            'data' => $this->sheetService->formOptions($companyId, $catalogItemId),
        ]);
    }

    /**
     * Habilidades do usuário no módulo — a autorização real é do middleware.
     */
    public function permissions(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);
        $groupId = (int) $request->user()?->group_id;

        $abilities = [];

        foreach (['view', 'create', 'update', 'delete'] as $ability) {
            $abilities[$ability] = $groupId > 0
                && $this->permissionService->hasPermission($companyId, $groupId, self::MODULE_SLUG, $ability);
        }

        return response()->json(['data' => $abilities]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->sheetPresenter->detail($this->sheetService->find($companyId, $id)),
        ]);
    }

    public function store(StoreTechnicalSheetRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $sheet = $this->sheetService->create(
            $companyId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->sheetPresenter->detail($sheet),
            'message' => 'Ficha técnica cadastrada com sucesso.',
        ], 201);
    }

    public function update(UpdateTechnicalSheetRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $sheet = $this->sheetService->update(
            $companyId,
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->sheetPresenter->detail($sheet),
            'message' => 'Ficha técnica atualizada com sucesso.',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $this->sheetService->delete($companyId, $id, $request->user()?->id, $request);

        return response()->json(['message' => 'Ficha técnica excluída com sucesso.']);
    }

    /**
     * Histórico da ficha (§5.8). A coleção é pequena; a paginação é aplicada
     * sobre ela para manter o mesmo envelope `{data, meta}` da listagem.
     */
    public function versions(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);
        $sheet = $this->sheetService->find($companyId, $id);

        $perPage = max(1, min(100, (int) $request->query('per_page', 15)));
        $page = max(1, (int) $request->query('page', 1));
        $versions = $sheet->versions;

        $paginator = new LengthAwarePaginator(
            $versions->forPage($page, $perPage)->values(),
            $versions->count(),
            $perPage,
            $page,
            ['path' => $request->url(), 'query' => $request->query()]
        );

        return response()->json([
            'data' => $sheet->item !== null
                ? $this->versionPresenter->summaries($paginator->items(), $sheet->item)
                : [],
        ] + $this->versionPresenter->paginated($paginator));
    }

    public function storeVersion(StoreTechnicalSheetVersionRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $version = $this->sheetService->createVersion(
            $companyId,
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        $sheet = $this->sheetService->find($companyId, $id);

        return response()->json([
            'data' => $this->versionPresenter->toArray($version, $sheet->item),
            'message' => 'Nova versão criada com sucesso.',
        ], 201);
    }

    public function showVersion(Request $request, int $id, int $versionId): JsonResponse
    {
        $companyId = $this->companyId($request);
        $sheet = $this->sheetService->find($companyId, $id);
        $version = $this->sheetService->findVersion($companyId, $id, $versionId);

        return response()->json([
            'data' => $this->versionPresenter->toArray($version, $sheet->item),
        ]);
    }

    /**
     * SPEC GRAF-BASE-04.C1 §9.5 — custo estimado da versão ativa para `Q`.
     *
     * Leitura pura: não grava, não altera a versão e não audita. Bloqueios são
     * devolvidos no mesmo envelope `errors.calculation_blockers` usado pela
     * ativação (§4.6), para o frontend tratar aptidão e custo com o mesmo
     * componente de pendências.
     */
    public function versionCost(TechnicalSheetCostRequest $request, int $id, int $versionId): JsonResponse
    {
        $companyId = $this->companyId($request);

        $outcome = $this->costService->calculate(
            $companyId,
            $id,
            $versionId,
            (string) $request->validated()['quantity']
        );

        $codes = array_column($outcome['blockers'], 'code');

        // D-5: rascunho e inativa não entram no cálculo. É conflito de estado,
        // não erro de formulário: 409 com `errors.status`, como `conflict()`.
        if (in_array(TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE, $codes, true)) {
            $message = 'Somente versões ativas podem ser usadas no cálculo de custo.';

            throw new HttpResponseException(response()->json([
                'message' => $message,
                'code' => TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE,
                'errors' => ['status' => [$message]],
            ], 409));
        }

        // Falta de dado para calcular (aptidão do 04.B ou custo zero do D-2)
        // usa o mesmo envelope da ativação, para o frontend reutilizar o
        // componente de pendências.
        if (!$outcome['ready']) {
            throw new HttpResponseException(response()->json([
                'message' => 'A versão não está pronta para o cálculo de custo.',
                'code' => 'cost.blocked',
                'errors' => ['calculation_blockers' => array_values($outcome['blockers'])],
            ], 422));
        }

        return response()->json([
            'data' => $outcome['result'],
            'message' => 'Custo estimado calculado.',
        ]);
    }

    public function updateVersion(
        UpdateTechnicalSheetVersionRequest $request,
        int $id,
        int $versionId
    ): JsonResponse {
        $companyId = $this->companyId($request);

        $version = $this->sheetService->updateVersion(
            $companyId,
            $id,
            $versionId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        $sheet = $this->sheetService->find($companyId, $id);

        return response()->json([
            'data' => $this->versionPresenter->toArray($version, $sheet->item),
            'message' => 'Versão atualizada com sucesso.',
        ]);
    }

    public function updateVersionStatus(
        UpdateTechnicalSheetVersionStatusRequest $request,
        int $id,
        int $versionId
    ): JsonResponse {
        $companyId = $this->companyId($request);

        $result = $this->sheetService->changeVersionStatus(
            $companyId,
            $id,
            $versionId,
            (string) $request->validated()['status'],
            $request->user()?->id,
            $request
        );

        $sheet = $this->sheetService->find($companyId, $id);

        return response()->json([
            'data' => $this->versionPresenter->toArray($result['version'], $sheet->item),
            'message' => $result['message'],
        ]);
    }

    public function destroyVersion(Request $request, int $id, int $versionId): JsonResponse
    {
        $companyId = $this->companyId($request);

        $this->sheetService->discardVersion(
            $companyId,
            $id,
            $versionId,
            $request->user()?->id,
            $request
        );

        return response()->json(['message' => 'Rascunho descartado com sucesso.']);
    }

    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
