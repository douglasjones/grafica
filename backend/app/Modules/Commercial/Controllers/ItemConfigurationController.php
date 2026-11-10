<?php

namespace App\Modules\Commercial\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Commercial\Presenters\QuoteItemConfigurationPresenter;
use App\Modules\Commercial\Requests\ItemConfigurationIndexRequest;
use App\Modules\Commercial\Requests\PreviewItemCostRequest;
use App\Modules\Commercial\Requests\StoreQuoteItemConfigurationRequest;
use App\Modules\Commercial\Requests\UpdateQuoteItemConfigurationRequest;
use App\Modules\Commercial\Services\CompositionAssembler;
use App\Modules\Commercial\Services\ItemConfigurationOptionsService;
use App\Modules\Commercial\Services\ItemConfigurationService;
use App\Modules\Permissions\Services\PermissionService;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R4 §5.2 (CB1-08…CB1-11) — HTTP da configuração de
 * item comercial.
 *
 * Controller **fino**, como o do catálogo: validação de camada 1 no
 * `*Request`, coerência na camada 2 (`ItemConfigurationService`), resposta no
 * `*Presenter`. Não há regra de negócio aqui, nem `try/catch` de domínio:
 * `ItemConfigurationException` já carrega `code` + `errors` + `status` de §11.3
 * e se renderiza sozinha (404/409/422 de §8.2), e o `ValidationException` da
 * camada 2 sai no envelope Laravel que o frontend já trata.
 *
 * `company_id` **nunca** vem do payload nem da query: sai do `CompanyContext`
 * (`company.context`), como no catálogo. `technical_sheet_version_id` também
 * não é aceito — é derivado no servidor (§5.3, D-B1-09) e o `PUT` não o troca.
 *
 * Não existe rota de exclusão: §5.1 fecha a convenção em "sem `DELETE`", e a
 * transição de estado (`archive`) não está em §5.2 — a fase F3 entrega
 * CB1-08…CB1-11 e o encerramento fica registrado como pendência, não inventado
 * aqui.
 *
 * ## F5 — prévia e cópia (`CB1-E07`/`CB1-E08`)
 *
 * `preview` (§5.4) e `copy` (§5.2) são as duas únicas rotas desta fase, e as
 * duas delegam ao `CompositionAssembler` (§4.11): nenhum cálculo, nenhuma regra
 * e nenhuma aritmética moram no controller. O mapeamento do veredito do motor
 * para HTTP vive em `guardEngineOutcome()`, uma implementação só, para que
 * `preview` e `copy` não divirjam sobre o mesmo estado — e para que a resposta
 * seja idêntica à de `GET .../versions/{versionId}/cost`.
 */
class ItemConfigurationController extends Controller
{
    /** Funcionalidade de §5.2 / D-B1-07 (provisionada em `migrations-core`). */
    public const MODULE_SLUG = 'commercial.configurations';

    public function __construct(
        private readonly ItemConfigurationService $configurationService,
        private readonly ItemConfigurationOptionsService $optionsService,
        private readonly QuoteItemConfigurationPresenter $presenter,
        private readonly PermissionService $permissionService,
        // F5 §4.11: pipeline (passos 1-9) + ponte única com o motor (passo 10).
        private readonly CompositionAssembler $assembler
    ) {
    }

    /**
     * CB1-08 — capacidades do usuário nesta funcionalidade.
     *
     * Habilidades `view`, `create` e `update` apenas: não existe operação de
     * exclusão em L2 (§5.1) e `delete` anunciaria uma ação impossível. Quem
     * autoriza de fato é o middleware `module.permission`; esta rota só permite
     * a tela esconder o que não pode ser feito.
     */
    public function permissions(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);
        $groupId = (int) $request->user()?->group_id;

        $abilities = [];

        foreach (['view', 'create', 'update'] as $ability) {
            $abilities[$ability] = $groupId > 0
                && $this->permissionService->hasPermission($companyId, $groupId, self::MODULE_SLUG, $ability);
        }

        return response()->json(['data' => $abilities]);
    }

    /**
     * CB1-08 — itens configuráveis: ativos, da empresa, com ficha técnica de
     * versão ativa, mais os atributos e opções de cada um.
     */
    public function options(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => [
                'items' => $this->presenter->options(
                    $this->optionsService->items($companyId)
                ),
            ],
        ]);
    }

    public function index(ItemConfigurationIndexRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $paginator = $this->configurationService->paginate($companyId, $request->validated());

        return response()->json($this->presenter->paginated($paginator));
    }

    /**
     * CB1-10 — detalhe com escolhas e medidas.
     *
     * Configuração de outra empresa é **indistinguível** de inexistente:
     * `404 configuration.not_found` sem citar dado do outro tenant (§8.2 linha
     * 8, §8.4/§8.6) — quem garante isso é o serviço, não o controller.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->presenter->toArray($this->configurationService->find($companyId, $id)),
        ]);
    }

    /**
     * CB1-09 — cria a configuração em `draft` e **pina** a versão ativa da ficha.
     *
     * A versão não vem do cliente: o serviço resolve a única versão ativa do
     * item e recusa `422 configuration.item_without_active_version` (nenhuma) e
     * `422 configuration.item_multiple_active_versions` (duas ou mais, §8.2
     * linha 16) — adivinhar mudaria o custo de todos os orçamentos do item.
     */
    public function store(StoreQuoteItemConfigurationRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $configuration = $this->configurationService->create(
            $companyId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->toArray($configuration),
            'message' => 'Configuração de item criada com sucesso.',
        ], 201);
    }

    /**
     * CB1-11 — atualiza rascunho.
     *
     * `choices` é substituição integral quando enviado (§5.5); o item e a versão
     * pinada permanecem. Configuração vinculada a orçamento responde
     * `409 configuration.locked` (§8.2 linha 9) e fora de `draft` responde 422 —
     * as duas decisões são do serviço.
     */
    public function update(UpdateQuoteItemConfigurationRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $configuration = $this->configurationService->update(
            $companyId,
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->toArray($configuration),
            'message' => 'Configuração de item atualizada com sucesso.',
        ]);
    }

    /**
     * `CB1-E07` / §5.4 — executa o motor e devolve o envelope + a prévia.
     *
     * O motor é **tocado por um único caminho** no Comercial e ele é read-only
     * por construção: nada é persistido, auditado ou alterado (§5.4, "Escrita:
     * nenhuma"). A resposta é o envelope de L3 **byte a byte** mais o bloco
     * descritivo `composition` — mesma convenção de estado da tela da ficha, para
     * que o componente de pendências seja o mesmo.
     */
    public function preview(PreviewItemCostRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $configuration = $this->configurationService->find($companyId, $id);

        $preview = $this->assembler->preview(
            $companyId,
            $configuration,
            (string) $request->validated()['quantity']
        );

        // §5.4: `ready=true` ⇒ 200; bloqueio de R-16/D-2 ⇒ 422 `cost.blocked`;
        // `version.not_active` ⇒ 409 — exatamente o contrato de `GET .../cost`.
        $this->guardEngineOutcome($preview, requireResult: true);

        return response()->json([
            'data' => $preview,
            'message' => 'Prévia de custo calculada.',
        ]);
    }

    /**
     * `CB1-E08` — cópia autorizada da configuração (`D-B1-09` item 4).
     *
     * A cópia nasce em `draft` na versão ativa **vigente** (o serviço revalida
     * item, versão e cada escolha) e, na **mesma transação**, o pipeline inteiro
     * roda sobre ela: insumos resolvidos de novo, regras reavaliadas para a
     * versão recem pinada, custo recalculado. Sem composição montada, a exceção
     * sobe e o `rollback` desfaz a cópia — um rascunho que já nasce impossível de
     * orçar é justamente o que a revalidação impede.
     *
     * Bloqueio de **custo** (D-2) não desfaz: a composição existe e o snapshot
     * registra o estado bloqueado (§6.2, NUL-10). Revalidar não é proibir.
     */
    public function copy(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);
        $userId = $request->user()?->id;

        $configuration = DB::transaction(function () use ($companyId, $id, $userId, $request) {
            $copy = $this->configurationService->copy($companyId, $id, $userId, $request);

            $this->guardEngineOutcome(
                $this->assembler->preview(
                    $companyId,
                    $copy,
                    (string) ($copy->technicalSheetVersion?->base_quantity ?? '1')
                ),
                requireResult: false
            );

            return $copy;
        });

        return response()->json([
            'data' => $this->presenter->toArray($configuration),
            'message' => 'Configuração de item copiada com sucesso.',
        ], 201);
    }

    /**
     * Traduz o veredito do motor para HTTP (§5.4) — uma única implementação.
     *
     * `$requireResult` distingue os dois usos legítimos:
     *
     * - `preview`: paridade com `GET .../cost` — qualquer bloqueio é `422`
     *   `cost.blocked` com `errors.calculation_blockers`;
     * - `copy`: só a **ausência de composição** barra a cópia (R-16/D-5); D-2
     *   (custo zero) é estado válido e não impede o rascunho de existir.
     *
     * @param  array<string, mixed>  $preview
     *
     * @throws HttpResponseException 409 de D-5 ou 422 de R-16/D-2
     */
    private function guardEngineOutcome(array $preview, bool $requireResult): void
    {
        $blockers = array_values($preview['blockers'] ?? []);

        if (in_array(TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE, array_column($blockers, 'code'), true)) {
            throw new HttpResponseException(response()->json([
                'message' => CompositionAssembler::MESSAGE_VERSION_NOT_ACTIVE,
                'code' => TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE,
                'errors' => ['status' => [CompositionAssembler::MESSAGE_VERSION_NOT_ACTIVE]],
            ], 409));
        }

        $blocked = $requireResult ? ! ($preview['ready'] ?? false) : ($preview['composition'] ?? null) === null;

        if ($blocked) {
            throw new HttpResponseException(response()->json([
                'message' => CompositionAssembler::MESSAGE_COST_BLOCKED,
                'code' => CompositionAssembler::CODE_COST_BLOCKED,
                'errors' => ['calculation_blockers' => $blockers],
            ], 422));
        }
    }

    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
