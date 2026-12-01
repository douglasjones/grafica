<?php

namespace App\Modules\Commercial\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Commercial\Presenters\PricingPolicyPresenter;
use App\Modules\Commercial\Requests\ShowPricingPolicyRequest;
use App\Modules\Commercial\Requests\StorePricingPolicyRequest;
use App\Modules\Commercial\Requests\StorePricingPolicyVersionRequest;
use App\Modules\Commercial\Services\PricingPolicyService;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R7 §5.7 — HTTP da política de precificação
 * (`CB1-E12`…`CB1-E16`, entregável **F6-B**).
 *
 * Cinco rotas, uma por operação do contrato: `/permissions` (capacidades),
 * `GET` lista (`CB1-E13`), `GET /{id}` detalha (`CB1-E14`), `POST` cria política
 * **e versão 1** (`CB1-E15`) e `POST /{id}/versions` cria a próxima versão
 * imutável (`CB1-E16`).
 *
 * **O que não existe, e é deliberado** (§5.7, linha “O que **não** existe):
 * `PUT`/`DELETE` de política, `PUT`/`PATCH`/`DELETE` de versão, rota de
 * “ativar”, rota de “precificar item” e seleção por contexto (§4.12.1). Não há
 * `try/catch` de domínio aqui — `PricingException` carrega `code` + `errors` +
 * `status` de §11.5 e se renderiza sozinha (`render()`), como a exceção da
 * configuração de item.
 *
 * Controller **fino**: camada 1 no `*Request` (transporte), camada 2 +
 * persistência no `PricingPolicyService`, resposta no `PricingPolicyPresenter`.
 * Nenhum cálculo e nenhuma leitura de banco acontecem nesta classe.
 *
 * `company_id` **nunca** vem do payload nem da query: sai do `CompanyContext`
 * (`company.context`), e os `*Request` **recusam** o campo se o cliente o
 * enviar (§8.4/§8.6). `pricing_policy_id` vem da rota, e `version`/`policy_hash`
 * são do servidor — o corpo é whitelist fechada, como em §5.6.2.
 *
 * ## Governança (`D-F6-01`)
 *
 * A escrita é **humana**: `commercial.pricing_policies` (escopo provisionado por
 * **M-C**, `route = NULL`) é pré-requisito e **não** substitui aprovação de
 * agente — ferramenta de agente para esta superfície continua `deny` enquanto
 * não existir `AutonomyPolicy` (fora do B1).
 */
class PricingPolicyController extends Controller
{
    /** Funcionalidade de §5.7, provisionada por migration (**M-C**, F6-B). */
    public const MODULE_SLUG = 'commercial.pricing_policies';

    public function __construct(
        private readonly PricingPolicyService $policyService,
        private readonly PricingPolicyPresenter $presenter,
        private readonly PermissionService $permissionService
    ) {
    }

    /**
     * `GET /api/v1/commercial/pricing-policies/permissions` — `CB1-E12`.
     *
     * Capacidades do usuário no escopo, no padrão dos outros grupos comerciais:
     * `view`/`create`/`update` — as três que §5.7 usa — e `delete`, que existe
     * no envelope por consistência e é **sempre falsa** aqui, porque não há
     * `DELETE` na superfície (§5.1). Devolver `delete: true` faria a tela
     * oferecer uma operação que a API recusa.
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

        $abilities['delete'] = false;

        return response()->json(['data' => $abilities]);
    }

    /**
     * `GET /api/v1/commercial/pricing-policies` — `CB1-E13`.
     *
     * Políticas da empresa com a última versão de cada uma. Sem filtros: §5.7
     * não os declara, e recurso de configuração curto não precisa de busca
     * paginada para ser usado (§4.11 item 4).
     */
    public function index(Request $request): JsonResponse
    {
        $policies = $this->policyService->policies($this->companyId($request));

        return response()->json($this->presenter->listing($policies));
    }

    /**
     * `GET /api/v1/commercial/pricing-policies/{id}` — `CB1-E14`.
     *
     * `?version=N` é o número **sequencial** da versão (`v2`), nunca o id da
     * linha. Política inexistente **ou** de outra empresa ⇒
     * `404 pricing.policy_not_found` idêntico (§8.6); versão pedida que não
     * existe na política ⇒ mesmo código, ancorado em `errors.version` — nunca
     * “a mais próxima”, porque histórico de preço não admite aproximação.
     */
    public function show(ShowPricingPolicyRequest $request, int $id): JsonResponse
    {
        $result = $this->policyService->detail(
            $this->companyId($request),
            $id,
            $request->versionNumber()
        );

        return response()->json($this->presenter->detail($result));
    }

    /**
     * `POST /api/v1/commercial/pricing-policies` — `CB1-E15`.
     *
     * `201` com política + versão 1. Cabeçalho e versão nascem na **mesma**
     * transação (e a auditoria dentro dela): ou existem os dois, com rastro, ou
     * não existe política. Markup inválido é recusado **antes** de qualquer
     * `INSERT`, então uma recusa nunca deixa cabeçalho órfão.
     */
    public function store(StorePricingPolicyRequest $request): JsonResponse
    {
        $result = $this->policyService->create(
            $this->companyId($request),
            $request->policyName(),
            $request->versionPayload(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->written($result),
            'message' => 'Política de precificação criada com sucesso.',
        ], 201);
    }

    /**
     * `POST /api/v1/commercial/pricing-policies/{id}/versions` — `CB1-E16`.
     *
     * `201` com a versão nova. O ato **nunca** edita a anterior: ela continua
     * valendo o que valia e todo preço já gravado com ela segue reproduzível
     * (§6.5). O número é atribuído pelo servidor — o corpo recusa `version`.
     *
     * A permissão é `update` (criar versão é alterar a política, não criar
     * outra), como o `PUT` das regras de custo em §5.6.
     */
    public function storeVersion(StorePricingPolicyVersionRequest $request, int $id): JsonResponse
    {
        $result = $this->policyService->createVersion(
            $this->companyId($request),
            $id,
            $request->versionPayload(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->written($result),
            'message' => 'Nova versão da política de precificação criada com sucesso.',
        ], 201);
    }

    /** Empresa do contexto autenticado (`company.context`), nunca do payload. */
    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
