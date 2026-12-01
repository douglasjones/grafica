<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Support\Cost\CostRuleConditionEvaluator;
use App\Modules\Commercial\Support\Cost\ItemCostEffectApplier;
use App\Modules\Commercial\Support\Cost\ItemCostRuleMatcher;
use App\Modules\Commercial\Support\Cost\QuoteItemMeasureResolver;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use App\Modules\TechnicalSheets\Services\TechnicalSheetService;
use App\Modules\TechnicalSheets\Support\Cost\AppliedCostComposition;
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
 * L3 expõe a preparação (`prepareComposition()`) e o cálculo sobre a composição
 * efetiva (`evaluateEffectiveComposition()`), e o resultado tem o mesmo
 * veredito de `GET .../versions/{versionId}/cost` (§3.4/§5.4).
 *
 * ## Dependência L3 ↔ L2 (SPEC GRAF-COM-B1-ARQ-FIX-02 §3.1/§3.2)
 *
 * **Aplicar regra é responsabilidade desta camada.** Até a F4, quem aplicava era
 * o `TechnicalSheetCostService`, que por isso importava `ItemCostRuleMatcher` e
 * `ItemCostEffectApplier` — uma dependência de L3 para L2 que esta SPEC corta.
 * Agora o fluxo é: L3 prepara (§4.11 passos 1-5) → **L2 aplica as regras**
 * (passos 6-7) → L3 calcula sobre a composição efetiva (passos 8-10). A ordem
 * importa: as regras entram **antes** do D-2, para que o portão de custo julgue
 * o que será calculado e não o que a ficha declarou.
 *
 * ## Por que o rastro sai por aqui
 *
 * O snapshot (§6.2) precisa de composição, regras aplicadas e insumos **com
 * custo** — dados que o envelope congelado não publica (§3.9). Duplicar a
 * sequência de portões criaria dois motores que divergiriam na primeira
 * correção; por isso `trace()` compõe as duas portas de L3 em vez de
 * reimplementar portão.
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
        // SPEC GRAF-COM-B1-ARQ-FIX-02 §3.2: a leitura de regras continua em lote
        // (`ItemCostRuleMatcher`, T-RL-06) e a aplicação continua pura e
        // determinística (`ItemCostEffectApplier`), agora aqui e não em L3.
        private readonly ItemCostRuleMatcher $rules,
        private readonly ItemCostEffectApplier $effects,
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
     *     measures: array{width_m: ?string, height_m: ?string, area_m2: ?string, source: string}
     * }
     *
     * @param  string|null  $lineWidth  `quote_items.width_m` — medida declarada **na linha** (Task 5 / Pacote 1A)
     * @param  string|null  $lineHeight  `quote_items.height_m`
     *
     * @throws \Illuminate\Validation\ValidationException quantidade não positiva
     * @throws \App\Modules\Commercial\Support\ItemConfigurationException regra inválida (§4.6)
     * @throws \Symfony\Component\HttpKernel\Exception\NotFoundHttpException ficha ou versão de outra empresa
     */
    public function trace(
        int $companyId,
        QuoteItemConfiguration $configuration,
        mixed $quantity,
        ?string $lineWidth = null,
        ?string $lineHeight = null
    ): array {
        // Task 5 / Pacote 1A — a medida é resolvida **uma vez** (`linha >
        // configuração > ausente`) e é ela que alimenta o resto do rastro: as
        // condições por medida, o consumo por área (`ItemCostEffectApplier`) e o
        // `measures` congelado no snapshot. Uma segunda resolução em qualquer
        // ponto abaixo seria a segunda verdade da mesma geometria.
        return $this->traceWithMeasures(
            $companyId,
            $configuration,
            $quantity,
            $this->measureResolver->forConfiguration($configuration, $lineWidth, $lineHeight)
        );
    }

    /**
     * Rastro de uma medida **congelada** — `drift` (§6.4; TAREFA 7 `A-01`).
     *
     * O `drift` refaz a execução com a geometria que o snapshot gravou, não com
     * a vigente: configuração e linha são mutáveis, e trocá-las faria o desvio
     * apontar para a ficha/material/regra errada (a razão está em
     * {@see QuoteItemMeasureResolver::forSnapshot()}).
     *
     * Fora a origem da medida, o caminho é **o mesmo** de `trace()` — mesma
     * versão pinada, mesmos portões de L3, mesmas regras e mesma aritmética —,
     * senão os dois números não seriam comparáveis e o `drift` acusaria
     * diferença de estrutura que só existe no caminho.
     *
     * @param  array<string, mixed>|null  $frozenMeasures  `quote_item_cost_snapshots.measures`
     * @return array{
     *     ready: bool,
     *     status: string,
     *     blockers: array<int, array{code: string, message: string, path: string}>,
     *     result: array<string, mixed>|null,
     *     composition: TechnicalSheetCostComposition|null,
     *     applied: AppliedCostComposition|null,
     *     insumos: CostInsumoMap,
     *     version: TechnicalSheetVersion,
     *     measures: array{width_m: ?string, height_m: ?string, area_m2: ?string, source: string}
     * }
     *
     * @throws \Illuminate\Validation\ValidationException quantidade não positiva
     * @throws \App\Modules\Commercial\Support\ItemConfigurationException regra inválida (§4.6)
     * @throws \Symfony\Component\HttpKernel\Exception\NotFoundHttpException ficha ou versão de outra empresa
     */
    public function traceFromSnapshot(
        int $companyId,
        QuoteItemConfiguration $configuration,
        mixed $quantity,
        ?array $frozenMeasures
    ): array {
        return $this->traceWithMeasures(
            $companyId,
            $configuration,
            $quantity,
            $this->measureResolver->forSnapshot($frozenMeasures)
        );
    }

    /**
     * Corpo único do rastro: porta de `trace()`/`traceFromSnapshot()`.
     *
     * A medida chega **resolvida** porque a origem dela é a única diferença
     * entre os dois chamadores (`linha > configuração > ausente` na execução de
     * hoje, `measures` do snapshot no `drift`); todo o resto — versão pinada,
     * portões de L3, regras, efeitos, insumos e envelope — é obrigatoriamente
     * idêntico, e é o que torna `drift` uma comparação honesta.
     *
     * @param  array{width_m: ?string, height_m: ?string, area_m2: ?string, source: string}  $measures
     * @return array{
     *     ready: bool,
     *     status: string,
     *     blockers: array<int, array{code: string, message: string, path: string}>,
     *     result: array<string, mixed>|null,
     *     composition: TechnicalSheetCostComposition|null,
     *     applied: AppliedCostComposition|null,
     *     insumos: CostInsumoMap,
     *     version: TechnicalSheetVersion,
     *     measures: array{width_m: ?string, height_m: ?string, area_m2: ?string, source: string}
     * }
     *
     * @throws \Illuminate\Validation\ValidationException quantidade não positiva
     * @throws \App\Modules\Commercial\Support\ItemConfigurationException regra inválida (§4.6)
     * @throws \Symfony\Component\HttpKernel\Exception\NotFoundHttpException ficha ou versão de outra empresa
     */
    private function traceWithMeasures(
        int $companyId,
        QuoteItemConfiguration $configuration,
        mixed $quantity,
        array $measures
    ): array {
        $version = $this->pinnedVersion($companyId, $configuration);

        // §4.5: condição por atributo e por medida só decide com dado real — as
        // escolhas vêm da configuração e as medidas da resolução de quem chamou,
        // nunca de default.
        $context = CostRuleConditionEvaluator::contextFromConfiguration($configuration, $measures);


        // §4.11 passos 1-5 em L3 (quantidade → D-5 → R-16 → projeção): nenhum
        // portão é reimplementado aqui.
        $prepared = $this->costService->prepareComposition(
            $version,
            $configuration->catalogItem,
            $quantity
        );

        // Passos 6-7 — regras e efeitos — **antes** dos portões de custo de L3
        // (passos 8-10): o D-2 julga a composição efetiva, não a da ficha.
        // A aplicação é passo próprio e **anterior** à avaliação; encadeá-la
        // como argumento esconderia a ordem que o §4.11 exige (T-AL-04).
        $effective = $prepared['composition'] instanceof TechnicalSheetCostComposition
            ? $this->applyCostRules(
                $companyId,
                (int) $configuration->catalog_item_id,
                (int) $version->id,
                $prepared['composition'],
                $context
            )
            : null;

        $trace = $effective instanceof AppliedCostComposition
            ? $this->costService->evaluateEffectiveComposition(
                $companyId,
                $version,
                $configuration->catalogItem,
                $quantity,
                $effective
            )
            : [
                'ready' => false,
                'status' => (string) $prepared['status'],
                'blockers' => array_values($prepared['blockers']),
                'result' => null,
                'composition' => null,
                'applied' => null,
                'insumos' => CostInsumoMap::empty(),
            ];

        return $trace + [
            'version' => $version,
            'measures' => $measures,
        ];
    }

    /**
     * §4.11 passos 6-7 — composição **efetiva** (regras aplicadas) de um item+versão.
     *
     * Vive aqui desde a SPEC GRAF-COM-B1-ARQ-FIX-02 §3.2: era um método de
     * `TechnicalSheetCostService` e obrigava o motor técnico a importar
     * `ItemCostRuleMatcher`/`ItemCostEffectApplier` — dependência de L3 para L2.
     * Nada mais mudou:
     *
     * - a leitura é uma só para todas as regras (`ItemCostRuleMatcher::load`, com
     *   `with('options')`), então o número de consultas não cresce com o número
     *   de regras (`T-RL-06`);
     * - sem versão persistida não há regra a considerar — a regra é da versão
     *   (§9.4) — e o retorno é a composição recebida, intacta;
     * - sem regra aplicável o retorno também é a composição intacta, com registro
     *   vazio (`hasAppliedRules() === false`), o que mantém o caminho sem regra
     *   sem consulta de insumo extra em L3.
     *
     * O contexto de condição é vazio por padrão: as condições por atributo e por
     * medida dependem da **configuração do item** (`QuoteItemConfiguration`).
     * Condição sem dado não é satisfeita (`CostRuleConditionEvaluator`), então só
     * `always` aplica nesse caso; o consumo por área continua exigindo medidas e
     * falha em `422 configuration.measure_missing` (`T-CF-09`) quando elas faltam.
     *
     * @param  array<string, mixed>  $context  ver `CostRuleConditionEvaluator::contextFromConfiguration()`
     *
     * @throws \App\Modules\Commercial\Support\ItemConfigurationException
     */
    public function applyCostRules(
        int $companyId,
        int $catalogItemId,
        ?int $versionId,
        TechnicalSheetCostComposition $composition,
        array $context = []
    ): AppliedCostComposition {
        if ($versionId === null) {
            return new AppliedCostComposition($composition);
        }

        $rules = $this->rules->applicable($companyId, $catalogItemId, $versionId, $context);

        if ($rules === []) {
            return new AppliedCostComposition($composition);
        }

        return $this->effects->apply($composition, $rules, $context);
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
