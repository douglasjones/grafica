<?php

namespace App\Modules\Commercial\Presenters;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\PricingPolicy;
use App\Modules\Commercial\Models\PricingPolicyItemMarkup;
use App\Modules\Commercial\Models\PricingPolicyVersion;
use Illuminate\Support\Collection;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R7 §5.7 — contrato de resposta da superfície de
 * política de precificação (`CB1-E12`…`CB1-E16`, entregável **F6-B**).
 *
 * Campos explícitos, nunca `Model::toArray()` (convenção de §5.1, a mesma do
 * `ItemCostRulePresenter`). Ficam **fora** da resposta:
 *
 * - `company_id` — a empresa é contexto da requisição (§8.4), não campo do
 *   recurso; devolvê-la ensinaria a tela a mandá-la de volta;
 * - `created_by` — autoria é auditoria (`audit_log`, §5.7), não payload;
 * - **tudo** que pertence ao motor: preço calculado, custo, `price_hash`. A
 *   superfície de §5.7 é **configuração**; precificar item é `PricingService`
 *   (§4.12) e não nasce rota nesta fase (`P-B1-18`/`P-B1-23`).
 *
 * Nenhum valor é recalculado: os decimais saem como **string** na escala da
 * coluna (`decimal(9,4)`, `D-B1-08`) por causa do cast `decimal:4` do model.
 * `policy_hash` sai como foi gravado — o presenter não tem hasher.
 *
 * `latest_version` existe **só** na leitura (`CB1-E13`/`CB1-E14`): é atalho da
 * tela para destacar o que está valendo, e a precificação jamais o usa
 * (`PricingService::quote()` recebe a versão explícita, §4.12.1).
 */
class PricingPolicyPresenter
{
    /**
     * `GET /api/v1/commercial/pricing-policies` — envelope de listagem
     * (`CB1-E13`).
     *
     * Sem paginação e sem `message`: §5.7 não declara paginação para um recurso
     * curto por natureza, e leitura não confirma escrita.
     *
     * @param  Collection<int, PricingPolicy>  $policies
     * @return array<string, mixed>
     */
    public function listing(Collection $policies): array
    {
        return [
            'data' => $policies
                ->map(fn (PricingPolicy $policy): array => $this->policy($policy, $policy->latestVersion))
                ->values()
                ->all(),
        ];
    }

    /**
     * `GET /api/v1/commercial/pricing-policies/{id}` — cabeçalho + **todas** as
     * versões + os markups da versão pedida (`CB1-E14`).
     *
     * `versions` é o histórico inteiro (append-only, §6.5): a tela precisa abrir
     * qualquer versão antiga, porque é a ela que os preços já gravados apontam.
     * `$result['versions']` vem ordenada por `version` pelo relacionamento.
     *
     * @param  array{policy: PricingPolicy, versions: Collection<int, PricingPolicyVersion>, version: ?PricingPolicyVersion}  $result
     * @return array<string, mixed>
     */
    public function detail(array $result): array
    {
        $versions = $result['versions'];

        return [
            'data' => [
                'policy' => $this->policy($result['policy'], $versions->last()),
                'versions' => $versions
                    ->map(fn (PricingPolicyVersion $version): array => $this->versionSummary($version))
                    ->values()
                    ->all(),
                'version' => $result['version'] === null
                    ? null
                    : $this->versionDetail($result['version']),
            ],
        ];
    }

    /**
     * `POST` (`CB1-E15`/`CB1-E16`) — recurso hidratado: a política com a versão
     * recém-criada e o corpo **completo** dessa versão (markups incluídos).
     *
     * O status `201` é decidido pelo controller, como nos outros recursos; aqui
     * só o corpo (`data`).
     *
     * @param  array{policy: PricingPolicy, version: PricingPolicyVersion}  $result
     * @return array{policy: array<string, mixed>, version: array<string, mixed>}
     */
    public function written(array $result): array
    {
        return [
            'policy' => $this->policy($result['policy'], $result['version']),
            'version' => $this->versionDetail($result['version']),
        ];
    }

    /**
     * Cabeçalho da política: `id`, `name`, a última versão e os timestamps.
     *
     * @return array<string, mixed>
     */
    public function policy(PricingPolicy $policy, ?PricingPolicyVersion $latest): array
    {
        return [
            'id' => (int) $policy->id,
            'name' => (string) $policy->name,
            'latest_version' => $latest === null ? null : $this->versionSummary($latest),
            'created_at' => $policy->created_at?->toIso8601String(),
            'updated_at' => $policy->updated_at?->toIso8601String(),
        ];
    }

    /**
     * Versão em forma de **resumo** — os cinco campos de §5.7 (`id`, número,
     * markup padrão, `policy_hash`, `created_at`) e nada mais.
     *
     * @return array<string, mixed>
     */
    public function versionSummary(PricingPolicyVersion $version): array
    {
        return [
            'id' => (int) $version->id,
            'version' => (int) $version->version,
            'default_markup_percent' => $version->default_markup_percent,
            'policy_hash' => (string) $version->policy_hash,
            'created_at' => $version->created_at?->toIso8601String(),
        ];
    }

    /**
     * Versão em forma de **conteúdo**: o resumo + `item_markups[]` na ordem
     * estável do relacionamento (`catalog_item_id`), a mesma que entra no
     * `policy_hash`.
     *
     * `catalog_item` repete o resumo de §5.3 (id, código, nome, unidade e
     * situação) para que a tela mostre o override sem uma segunda chamada por
     * linha. Item removido do catálogo (soft delete) resolve `null`; o
     * `catalog_item_id` continua saindo, porque é ele que identifica a regra.
     *
     * @return array<string, mixed>
     */
    public function versionDetail(PricingPolicyVersion $version): array
    {
        $version->loadMissing('itemMarkups.catalogItem');

        return $this->versionSummary($version) + [
            'item_markups' => $version->itemMarkups
                ->map(fn (PricingPolicyItemMarkup $row): array => [
                    'catalog_item_id' => (int) $row->catalog_item_id,
                    'catalog_item' => $this->catalogItem($row->catalogItem),
                    'markup_percent' => $row->markup_percent,
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * Resumo do item — mesmo formato de §5.3/§5.6.2, para que a tela tenha um
     * único vocabulário de item em todos os recursos comerciais.
     *
     * @return array<string, mixed>|null
     */
    private function catalogItem(?CatalogItem $item): ?array
    {
        if ($item === null) {
            return null;
        }

        return [
            'id' => (int) $item->id,
            'code' => $item->code,
            'name' => $item->name,
            'unit' => $item->unit,
            'unit_label' => CatalogItem::unitLabel($item->unit),
            'status' => $item->status,
        ];
    }
}
