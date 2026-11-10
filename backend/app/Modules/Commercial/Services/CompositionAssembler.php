<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Support\Cost\AppliedCostComposition;
use App\Modules\Commercial\Support\Cost\CostRuleConditionEvaluator;
use App\Modules\Commercial\Support\Cost\QuoteItemMeasureResolver;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use App\Modules\TechnicalSheets\Services\TechnicalSheetService;
use App\Modules\TechnicalSheets\Support\Cost\CostInsumoMap;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostComposition;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §4.11 / §5.4 — pipeline de montagem da composição
 * efetiva (passos 1-9) e ponte única com o motor (passo 10).
 *
 * Esta é a **única** classe do Comercial que fala com `TechnicalSheetCostService`.
 * Ela não calcula custo: projeta, seleciona regras, aplica efeitos, resolve
 * insumos e entrega a composição efetiva ao motor. Toda a aritmética continua
 * em L3 (`calculateFromComposition()`) e nenhum portão é reimplementado aqui —
 * `evaluateWithTrace()` já devolve `ready`/`status`/`blockers`/`result` com o
 * mesmo veredito de `GET .../versions/{versionId}/cost` (§3.4/§5.4).
 *
 * ## Por que o rastro sai por aqui
 *
 * O snapshot (§6.2) precisa de composição, regras aplicadas e insumos **com
 * custo** — dados que o envelope congelado não publica (§3.9). `evaluateWithTrace()`
 * existe desde a F4 exatamente para isso; duplicar a sequência de portões criaria
 * dois motores que divergiriam na primeira correção.
 *
 * ## Somente leitura
 *
 * Nenhum método escreve: `preview` é read-only por construção (§5.4). A escrita
 * do fluxo comercial é o snapshot (§6.2, passo 11), em
 * {@see QuoteItemCostSnapshotService}.
 */
final class CompositionAssembler
{
    /**
     * §5.4 — código do envelope quando falta dado para calcular (R-16 ou D-2).
     *
     * É o mesmo `cost.blocked` que o endpoint de custo da ficha já publica: o
     * Comercial não cria uma segunda convenção para o mesmo estado.
     */
    public const CODE_COST_BLOCKED = 'cost.blocked';

    /** §5.4 — mensagem do `422 cost.blocked`, idêntica à de L3. */
    public const MESSAGE_COST_BLOCKED = 'A versão não está pronta para o cálculo de custo.';

    /** §5.4 — mensagem do `409 version.not_active`, idêntica à de L3. */
    public const MESSAGE_VERSION_NOT_ACTIVE = 'Somente versões ativas podem ser usadas no cálculo de custo.';

    public function __construct(
        private readonly TechnicalSheetService $sheets,
        private readonly TechnicalSheetCostService $costService,
        private readonly QuoteItemMeasureResolver $measureResolver,
    ) {
    }

    /**
     * Rastro completo da configuração: pipeline (§4.11) + envelope do motor.
     *
     * @return array{
     *     ready: bool,
     *     status: string,
     *     blockers: array<int, array{code: string, message: string, path: string}>,
     *     result: array<string, mixed>|null,
     *     composition: TechnicalSheetCostComposition|null,
     *     applied: AppliedCostComposition|null,
     *     insumos: CostInsumoMap,
     *     version: TechnicalSheetVersion,
     *     measures: array{width_m: ?string, height_m: ?string, area_m2: ?string}
     * }
     *
     * @throws \Illuminate\Validation\ValidationException quantidade não positiva
     * @throws \App\Modules\Commercial\Support\ItemConfigurationException regra inválida (§4.6)
     * @throws \Symfony\Component\HttpKernel\Exception\NotFoundHttpException ficha ou versão de outra empresa
     */
    public function trace(int $companyId, QuoteItemConfiguration $configuration, mixed $quantity): array
    {
        $version = $this->pinnedVersion($companyId, $configuration);

        // §4.5: condição por atributo e por medida só decide com dado real — as
        // escolhas e as medidas vêm da configuração, nunca de default.
        $context = CostRuleConditionEvaluator::contextFromConfiguration($configuration);

        $trace = $this->costService->evaluateWithTrace(
            $companyId,
            $version,
            $configuration->catalogItem,
            $quantity,
            $context
        );

        return $trace + [
            'version' => $version,
            'measures' => $this->measureResolver->measures(
                $configuration->width_m !== null ? (string) $configuration->width_m : null,
                $configuration->height_m !== null ? (string) $configuration->height_m : null,
            ),
        ];
    }

    /**
     * §5.4 — corpo de `POST /configurations/{id}/preview` (`CB1-E07`).
     *
     * O envelope do motor é reproduzido **byte a byte** (`ready`, `status`,
     * `blockers`, `result`); o único bloco novo é `composition`, descritivo
     * (regras aplicadas, substituições, medidas). `composition` é `null` quando
     * a versão não é estruturalmente calculável: nesse caso não houve composição
     * a projetar, e devolver um bloco vazio faria a tela mostrar "estrutura
     * vazia" em vez da pendência real de R-16.
     *
     * @return array{
     *     composition: array<string, mixed>|null,
     *     ready: bool,
     *     status: string,
     *     blockers: array<int, array{code: string, message: string, path: string}>,
     *     result: array<string, mixed>|null
     * }
     */
    public function preview(int $companyId, QuoteItemConfiguration $configuration, mixed $quantity): array
    {
        $trace = $this->trace($companyId, $configuration, $quantity);

        return [
            'composition' => $this->compositionBlock($configuration, $trace),
            'ready' => (bool) $trace['ready'],
            'status' => (string) $trace['status'],
            'blockers' => array_values($trace['blockers']),
            'result' => $trace['result'],
        ];
    }

    /**
     * Versão pinada da configuração, resolvida por `company_id`.
     *
     * A leitura passa por `findVersion()` (mesma porta de L3) porque é ela que
     * carrega as relações que a projeção consome e que recusa versão de outra
     * empresa (§8.6): carregar a relação do model não garantiria isolamento nem
     * evitaria `N+1` na projeção.
     *
     * ## O pin é revalidado, não confiado (`F5-P04`)
     *
     * `quote_item_configurations` guarda **ids** — `technical_sheet_version_id` —
     * e `technical_sheets.catalog_item_id` é mutável: a ficha pode ser reapontada
     * para outro item depois que a configuração foi criada. Nesse caso a versão
     * pinada deixou de pertencer ao item configurado, e congelar/pré-visualizar
     * com ela daria custo de outro produto, sem erro nenhum — o pipeline usaria o
     * item **da configuração** e só divergiria se R-16 alcançasse `base_unit × unit`.
     *
     * A recusa reusa o **mesmo** `404` de `findVersion()` (nenhum código novo em
     * §11.1) e a **mesma** mensagem: para quem chama, "a ficha pinada não serve"
     * e "a ficha não existe" são indistinguíveis — o que também impede descobrir
     * a existência de ficha de outro tenant (§8.4). A checagem roda em `preview`,
     * `snapshot` e `drift` porque todos passam por aqui (`trace()`), e custa uma
     * única leitura de coluna, sem hidratar o model.
     *
     * @throws \Symfony\Component\HttpKernel\Exception\NotFoundHttpException
     */
    public function pinnedVersion(int $companyId, QuoteItemConfiguration $configuration): TechnicalSheetVersion
    {
        if (! $configuration->relationLoaded('technicalSheetVersion')) {
            $configuration->load('technicalSheetVersion');
        }

        $pinned = $configuration->technicalSheetVersion;

        if (! $pinned instanceof TechnicalSheetVersion) {
            abort(404, 'Ficha técnica não encontrada.');
        }

        $version = $this->sheets->findVersion(
            $companyId,
            (int) $pinned->technical_sheet_id,
            (int) $pinned->id
        );

        if (! $this->versionBelongsToItem($version, $configuration)) {
            abort(404, 'Ficha técnica não encontrada.');
        }

        return $version;
    }

    /**
     * A versão ainda pertence ao item da configuração? (`F5-P04`)
     *
     * Lê só a coluna: `technical_sheets.catalog_item_id` é `NOT NULL` (FK para o
     * catálogo), então `null` aqui significa ficha removida — tratado como o
     * mesmo `404` pelo chamador, nunca como "vínculo válido".
     */
    private function versionBelongsToItem(
        TechnicalSheetVersion $version,
        QuoteItemConfiguration $configuration
    ): bool {
        $itemId = $version->sheet()->value('catalog_item_id');

        return $itemId !== null && (int) $itemId === (int) $configuration->catalog_item_id;
    }

    /**
     * Bloco descritivo de §5.4 — só o que a execução **usou**.
     *
     * `applied_rules` sai na forma reduzida de §5.4 (`code`/`name`/`precedence`):
     * o registro completo (`rule_id`, `effect_type`, `destructive`) é do
     * snapshot (§6.2), que é auditoria, não payload de tela.
     *
     * @param  array<string, mixed>  $trace
     * @return array<string, mixed>|null
     */
    private function compositionBlock(QuoteItemConfiguration $configuration, array $trace): ?array
    {
        if (! $trace['composition'] instanceof TechnicalSheetCostComposition) {
            return null;
        }

        $applied = $trace['applied'] instanceof AppliedCostComposition ? $trace['applied'] : null;

        return [
            'configuration_id' => (int) $configuration->id,
            'catalog_item_id' => (int) $configuration->catalog_item_id,
            'technical_sheet_id' => (int) $trace['version']->technical_sheet_id,
            'technical_sheet_version_id' => (int) $trace['version']->id,
            'applied_rules' => array_values(array_map(
                static fn (array $rule): array => [
                    'code' => (string) $rule['code'],
                    'name' => $rule['name'] ?? null,
                    'precedence' => (int) $rule['precedence'],
                ],
                $applied?->appliedRules ?? []
            )),
            'substitutions' => array_values(array_map(
                static fn (array $substitution): array => [
                    'stage_sequence' => (int) $substitution['stage_sequence'],
                    'from_material_id' => $substitution['from_material_id'] ?? null,
                    'to_material_id' => $substitution['to_material_id'] ?? null,
                    'rule_code' => $substitution['rule_code'] ?? null,
                ],
                $applied?->substitutions ?? []
            )),
            'measures' => $trace['measures'],
        ];
    }
}
