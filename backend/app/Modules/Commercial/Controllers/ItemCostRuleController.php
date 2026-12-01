<?php

namespace App\Modules\Commercial\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Commercial\Presenters\ItemCostRulePresenter;
use App\Modules\Commercial\Requests\ItemCostRuleIndexRequest;
use App\Modules\Commercial\Requests\StoreItemCostRuleRequest;
use App\Modules\Commercial\Requests\UpdateItemCostRuleRequest;
use App\Modules\Commercial\Requests\UpdateItemCostRuleStatusRequest;
use App\Modules\Commercial\Services\ItemCostRuleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R6.3 §5.2/§5.6 — HTTP de gestão das regras de custo
 * comercial.
 *
 * Quatro rotas, uma por operação do contrato: `GET` lista (`CB1-E09`), `POST`
 * cria e `PUT` edita (`CB1-E10`), `PATCH /status` liga/desliga (`CB1-E11`).
 *
 * Não há `DELETE` (§5.1 fecha a convenção em “sem exclusão” — desligar a regra
 * é `CB1-E11`, e o rastro da auditoria fica).
 *
 * Controller **fino**, como o da configuração de item: camada 1 no `*Request`,
 * camada 2 + persistência no `ItemCostRuleService`, resposta no `*Presenter`.
 * Nenhuma regra de negócio aqui e nenhum `try/catch` de domínio:
 * `ItemConfigurationException` carrega `code` + `errors` + `status` de §11.3 e
 * se renderiza sozinha (404/422 de §8.2/§5.6.6).
 *
 * `company_id` **nunca** vem do payload: sai do `CompanyContext`
 * (`company.context`) e o `Request` **recusa** o campo se o cliente o enviar
 * (`D-9`) — duplicar a fonte do tenant é o caminho mais curto para vazamento
 * entre empresas (§8.4/§8.6).
 *
 * ## Auditoria
 *
 * O `ItemCostRuleService` grava `item_cost_rule.created` / `.updated` com
 * `origin = api` (o default de `AuditLogService`, `B0.1`), `before`/`after` e o
 * conjunto de opções no snapshot — na **mesma** transação da regra, para que
 * não exista rastro de escrita que não aconteceu (nem escrita sem rastro).
 */
class ItemCostRuleController extends Controller
{
    /** Funcionalidade de §5.6 / D-B1-07 (provisionada em `migrations-core`, F3). */
    public const MODULE_SLUG = 'commercial.cost_rules';

    public function __construct(
        private readonly ItemCostRuleService $ruleService,
        private readonly ItemCostRulePresenter $presenter
    ) {
    }

    /**
     * `GET /api/v1/commercial/cost-rules` — lista as regras da empresa
     * (`CB1-E09`), com filtros por item e por versão.
     *
     * Sem `message` e sem cálculo: o endpoint devolve o **estado persistido**
     * (§5.6.2). Aplicabilidade e conflito são da avaliação (`CB1-E07`), que
     * depende da configuração concreta e não do cadastro (`D-7`).
     */
    public function index(ItemCostRuleIndexRequest $request): JsonResponse
    {
        $paginator = $this->ruleService->paginate(
            $this->companyId($request),
            $request->validated()
        );

        return response()->json($this->presenter->paginated($paginator));
    }

    /**
     * `POST /api/v1/commercial/cost-rules` — cria a regra.
     *
     * `201` com o corpo completo (§5.6.2). Os portões ficam no serviço:
     * escopo (404), forma (422 `configuration.rule_*`), pertença das referências
     * (404) — nesta ordem, para que o cliente receba o erro do dado que ele
     * precisa corrigir primeiro.
     */
    public function store(StoreItemCostRuleRequest $request): JsonResponse
    {
        $rule = $this->ruleService->create(
            $this->companyId($request),
            $request->rulePayload(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->toArray($rule),
            'message' => 'Regra de custo criada com sucesso.',
        ], 201);
    }

    /**
     * `PUT /api/v1/commercial/cost-rules/{id}` — substitui o corpo da regra.
     *
     * `200` com o corpo completo. `404 configuration.rule_not_found` quando a
     * regra não existe **ou** é de outra empresa (resposta idêntica: nada de
     * enumerar ids alheios, §8.6).
     */
    public function update(UpdateItemCostRuleRequest $request, int $id): JsonResponse
    {
        $rule = $this->ruleService->update(
            $this->companyId($request),
            $id,
            $request->rulePayload(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->toArray($rule),
            'message' => 'Regra de custo atualizada com sucesso.',
        ]);
    }

    /**
     * `PATCH /api/v1/commercial/cost-rules/{id}/status` — liga/desliga a regra
     * (`CB1-E11`, `D-8`).
     *
     * `200` com o corpo completo, ativa ou inativa — a transição é idempotente no
     * serviço (repetir o estado atual não grava auditoria) e a resposta diz em
     * `message` qual foi o efeito. Desligar **não** apaga e **não** libera a
     * precedência (§5.6.5).
     */
    public function updateStatus(UpdateItemCostRuleStatusRequest $request, int $id): JsonResponse
    {
        $rule = $this->ruleService->updateStatus(
            $this->companyId($request),
            $id,
            (bool) $request->validated()['is_active'],
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->toArray($rule),
            'message' => $rule->is_active
                ? 'Regra de custo ativada com sucesso.'
                : 'Regra de custo inativada com sucesso.',
        ]);
    }

    /** Empresa do contexto autenticado (`company.context`), nunca do payload. */
    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
