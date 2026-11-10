<?php

namespace App\Modules\TechnicalSheets\Services;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Support\Cost\AppliedCostComposition;
use App\Modules\Commercial\Support\Cost\CompositionHasher;
use App\Modules\Commercial\Support\Cost\ItemCostEffectApplier;
use App\Modules\Commercial\Support\Cost\ItemCostRuleMatcher;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Support\BcMath;
use App\Modules\TechnicalSheets\Support\Cost\CompositionMaterialLink;
use App\Modules\TechnicalSheets\Support\Cost\CompositionStage;
use App\Modules\TechnicalSheets\Support\Cost\CostInsumoMap;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostComposition;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostCompositionProjector;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostInsumoResolver;
use App\Modules\TechnicalSheets\Support\UnitVocabulary;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

/**
 * SPEC GRAF-BASE-04.C1 — motor de custo da ficha técnica.
 *
 * Serviço **puro** (como `TechnicalSheetReadinessService`): não escreve, não
 * persiste, não audita e não altera a estrutura da versão. A conta é derivada
 * a cada leitura a partir do que está declarado na versão ativa.
 *
 * Contrato aplicado (GRAF-BASE-04.B0):
 * - C1  custo de material  = consumo na unidade do material × `reference_cost`
 * - C2  custo de tempo     = (minutos totais / 60) × `hourly_cost` × multiplicidade
 * - C3  preparação e custo fixo valem **uma vez por lote** (D-3, `ceil(Q / BQ)`);
 *       R13-F1 §3 acrescenta a modalidade por etapa: `stage` (padrão legado, só
 *       o custo declarado da etapa), `resource` (Σ do custo fixo **de todos** os
 *       recursos vinculados) e `stage_plus_resource` (as duas parcelas)
 * - C5  terceirizado é **adicional** e não soma preparação de recurso
 * - C6  `f_b` não entra na multiplicação (§3.11); só `f_m` converte consumo
 * - C7  nenhum `float`: toda a aritmética é BCMath e o arredondamento acontece
 *       **apenas na saída** (4 casas para dinheiro, 6 para quantidades)
 * - D-2  material ou recurso com custo zero **bloqueia** o cálculo (não é custo
 *       silenciosamente igual a zero)
 *
 * SPEC GRAF-COM-B1-F1 §3.2 (aditivo): a aritmética passou a viver no núcleo
 * compartilhado, que recebe **composição** (`TechnicalSheetCostComposition`) e
 * **insumos resolvidos** (`CostInsumoMap`) — nunca modelos Eloquent. `calculate()`
 * continua com assinatura, portões e envelope idênticos: ela apenas projeta a
 * versão (`TechnicalSheetCostCompositionProjector`), resolve os insumos com
 * `company_id` (`TechnicalSheetCostInsumoResolver`) e delega a conta a
 * `calculateFromComposition()`. Nenhuma fórmula, escala ou arredondamento mudou.
 */
class TechnicalSheetCostService
{
    /** Somente versão ativa entra no cálculo (§6.5 / D-5). */
    public const CODE_VERSION_NOT_ACTIVE = 'version.not_active';

    /** D-2: custo unitário do material não declarado (ou zero). */
    public const CODE_MATERIAL_ZERO_COST = 'material.zero_cost';

    /** D-2: custo/hora do recurso não declarado (ou zero). */
    public const CODE_RESOURCE_ZERO_COST = 'stage.resource_zero_cost';

    /** F1 §2.5: modalidade de preparação fora do vocabulário na composição. */
    public const CODE_COMPOSITION_SETUP_COST_MODE_INVALID = 'composition.setup_cost_mode_invalid';

    private const MONEY_SCALE = 4;

    private const UNIT_COST_SCALE = 6;

    private const QUANTITY_SCALE = 6;

    private const DECLARED_QUANTITY_SCALE = 4;

    private const MINUTES_SCALE = 4;

    private const PERCENT_SCALE = 2;

    public function __construct(
        private readonly TechnicalSheetService $sheetService,
        private readonly TechnicalSheetReadinessService $readiness,
        private readonly TechnicalSheetCostCompositionProjector $projector,
        private readonly TechnicalSheetCostInsumoResolver $insumos,
        // F4: camada de regras de custo do item (§4.6). A leitura é em lote
        // (`ItemCostRuleMatcher`), a aplicação é pura (`ItemCostEffectApplier`) e
        // a identidade da execução é determinística (`CompositionHasher`).
        private readonly ItemCostRuleMatcher $rules,
        private readonly ItemCostEffectApplier $effects,
        private readonly CompositionHasher $hasher
    ) {
    }

    /**
     * Calcula o custo estimado de uma versão ativa para uma quantidade `Q`.
     *
     * @return array{
     *     ready: bool,
     *     status: string,
     *     blockers: array<int, array{code: string, message: string, path: string}>,
     *     result: array<string, mixed>|null
     * }
     */
    public function calculate(int $companyId, int $sheetId, int $versionId, mixed $quantity): array
    {
        // Isolamento multiempresa: a ficha e a versão são resolvidas com
        // `company_id` e o vínculo ficha↔versão, como em `show`/`showVersion`
        // (registro de outra empresa responde 404, nunca 200).
        $sheet = $this->sheetService->find($companyId, $sheetId);
        $version = $this->sheetService->findVersion($companyId, $sheetId, $versionId);

        // F5 §4.11: `calculate()` passa a ser o **envelope** do pipeline; o
        // rastro (composição efetiva, regras aplicadas, insumos resolvidos) sai
        // por `evaluateWithTrace()` e é descartado aqui. A ordem dos portões, o
        // formato de retorno e todas as fórmulas continuam os mesmos — a
        // extração é de transporte de dado, não de regra.
        return $this->envelope(
            $this->evaluateWithTrace($companyId, $version, $sheet->item, $quantity)
        );
    }

    /**
     * SPEC GRAF-COM-B1-F5 §4.11 — pipeline completo **com rastro**.
     *
     * É a mesma sequência de `calculate()` (quantidade → D-5 → aptidão R-16 →
     * projeção → regras → insumos → D-2 → conta), devolvendo também o que fica
     * **fora** do envelope: a composição efetiva, o `AppliedCostComposition` e o
     * `CostInsumoMap` resolvido. Existe para que o `CompositionAssembler` de L2
     * monte o snapshot (§6.2) sem reimplementar portão nenhum — dois conjuntos de
     * portões divergiriam na primeira correção, e o congelamento passaria a
     * registrar uma conta que o motor não faria.
     *
     * Diferença única em relação a `calculate()`: o `$context` de avaliação de
     * condições (§4.5) pode ser informado. `calculate()` continua chamando sem
     * contexto, logo só `always` aplica na rota da ficha; o caminho comercial
     * passa as escolhas e as medidas da configuração.
     *
     * @param  array<string, mixed>  $context
     * @return array{
     *     ready: bool,
     *     status: string,
     *     blockers: array<int, array{code: string, message: string, path: string}>,
     *     result: array<string, mixed>|null,
     *     composition: TechnicalSheetCostComposition|null,
     *     applied: AppliedCostComposition|null,
     *     insumos: CostInsumoMap
     * }
     *
     * @throws ValidationException quantidade não positiva
     * @throws \App\Modules\Commercial\Support\ItemConfigurationException regra inválida (§4.6)
     */
    public function evaluateWithTrace(
        int $companyId,
        TechnicalSheetVersion $version,
        ?CatalogItem $item,
        mixed $quantity,
        array $context = []
    ): array {
        $amount = BcMath::of($quantity);

        if (BcMath::compare($amount, '0') <= 0) {
            throw ValidationException::withMessages([
                'quantity' => ['A quantidade deve ser maior que zero.'],
            ]);
        }

        if ($version->status !== TechnicalSheetVersion::STATUS_ACTIVE) {
            return $this->trace(
                $version,
                $this->notActiveBlockers(),
                null,
                null,
                null,
                CostInsumoMap::empty()
            );
        }

        if (! $item instanceof CatalogItem) {
            abort(404, 'Ficha técnica não encontrada.');
        }

        // Reaproveita a aptidão do 04.B (R-16) como pré-condição: sem ela a
        // conta combinaria nulos e devolveria um número enganoso.
        $blockers = $this->readiness->evaluate($version, $item)['blockers'];

        if ($blockers !== []) {
            // Sem composição aqui de propósito: a versão não é estruturalmente
            // calculável, e projetá-la para "ter um hash" produziria o
            // congelamento de algo que o motor não executou.
            return $this->trace($version, array_values($blockers), null, null, null, CostInsumoMap::empty());
        }

        // F1: a conta passou a ser feita sobre a composição. A versão é lida uma
        // única vez (as relações já vêm carregadas de `findVersion`) e o motor
        // deixa de conhecer Eloquent — projeção de dado, não de regra (§3.2).
        $composition = $this->projector->project($version);

        // F4 §4.6: as regras do item+versão entram **antes** dos portões de
        // custo (D-2), para que eles julguem a composição **efetiva** — uma regra
        // pode substituir o material sem preço ou acrescentar um recurso, e o
        // veredito de custo zero tem de recair sobre o que será calculado.
        $applied = $this->applyCostRules(
            $companyId,
            (int) $item->id,
            (int) $version->id,
            $composition,
            $context
        );

        $composition = $applied->composition;

        // Sem regra aplicada, o mapa continua vindo das relações já carregadas
        // (caminho F1, zero consulta). Com regra, ele é recomposto a partir da
        // composição efetiva, senão um insumo introduzido pela regra chegaria sem
        // preço ao motor e viraria bloqueio falso de D-2.
        $insumos = $applied->hasAppliedRules()
            ? $this->insumos->resolve($companyId, $composition)
            : $this->insumos->fromRelations($version);

        $blockers = $this->zeroCostBlockers($composition, $insumos);

        if ($blockers !== []) {
            return $this->trace($version, array_values($blockers), null, $composition, $applied, $insumos);
        }

        return $this->trace(
            $version,
            [],
            $this->calculateFromComposition($composition, $item, $amount, $insumos, $applied),
            $composition,
            $applied,
            $insumos
        );
    }

    /**
     * Envelope congelado de §3.9 — só as quatro chaves do contrato.
     *
     * O rastro nunca vaza para o HTTP: `ready/status/blockers/result` é o que a
     * ficha técnica e o comercial consomem, e acrescentar chaves aqui mudaria o
     * contrato de L3 sem necessidade.
     *
     * @param  array<string, mixed>  $trace
     * @return array{
     *     ready: bool,
     *     status: string,
     *     blockers: array<int, array{code: string, message: string, path: string}>,
     *     result: array<string, mixed>|null
     * }
     */
    private function envelope(array $trace): array
    {
        return [
            'ready' => (bool) $trace['ready'],
            'status' => (string) $trace['status'],
            'blockers' => $trace['blockers'],
            'result' => $trace['result'],
        ];
    }

    /**
     * Rastro do pipeline, na forma única usada por todos os desfechos.
     *
     * @param  array<int, array{code: string, message: string, path: string}>  $blockers
     * @param  array<string, mixed>|null  $result
     * @return array{
     *     ready: bool,
     *     status: string,
     *     blockers: array<int, array{code: string, message: string, path: string}>,
     *     result: array<string, mixed>|null,
     *     composition: TechnicalSheetCostComposition|null,
     *     applied: AppliedCostComposition|null,
     *     insumos: CostInsumoMap
     * }
     */
    private function trace(
        TechnicalSheetVersion $version,
        array $blockers,
        ?array $result,
        ?TechnicalSheetCostComposition $composition,
        ?AppliedCostComposition $applied,
        CostInsumoMap $insumos
    ): array {
        return [
            'ready' => $blockers === [] && $result !== null,
            'status' => (string) $version->status,
            'blockers' => $blockers,
            'result' => $result,
            'composition' => $composition,
            'applied' => $applied,
            'insumos' => $insumos,
        ];
    }

    /**
     * Bloqueio de D-5, na forma exata que o envelope sempre publicou.
     *
     * @return array<int, array{code: string, message: string, path: string}>
     */
    private function notActiveBlockers(): array
    {
        return [[
            'code' => self::CODE_VERSION_NOT_ACTIVE,
            'message' => 'Somente versões ativas podem ser usadas no cálculo de custo.',
            'path' => 'status',
        ]];
    }

    /**
     * Núcleo compartilhado (L3) — calcula o custo de uma composição elegível.
     *
     * É a **única** implementação da aritmética a partir do F1: recebe DTOs e o
     * mapa de insumos, portanto nenhum modelo e nenhuma consulta (§3.1), o que
     * torna a conta verificável sem banco. As regras de estado ficam de fora de
     * propósito — D-5/409 é da versão (`calculate()`) e R-16/D-2 são aplicados
     * antes pelo chamador —, e a validação de quantidade é repetida aqui para que
     * a porta continue segura quando usada isoladamente.
     *
     * @return array<string, mixed> resultado no formato congelado do contrato (§3.9)
     */
    public function calculateFromComposition(
        TechnicalSheetCostComposition $composition,
        CatalogItem $item,
        mixed $quantity,
        CostInsumoMap $insumos,
        ?AppliedCostComposition $applied = null
    ): array {
        $this->assertSetupCostModesAreComputable($composition);

        $amount = BcMath::of($quantity);

        if (BcMath::compare($amount, '0') <= 0) {
            throw ValidationException::withMessages([
                'quantity' => ['A quantidade deve ser maior que zero.'],
            ]);
        }

        return $this->buildResult($composition, $item, $amount, $insumos, $applied);
    }

    /**
     * F4 §4.6 — composição **efetiva** (regras aplicadas) de um item+versão.
     *
     * A leitura é uma só para todas as regras (`ItemCostRuleMatcher::load`, com
     * `with('options')`): o número de consultas não cresce com o número de regras
     * (`T-RL-06`). Sem versão persistida não há regra a considerar — a regra é da
     * versão (§9.4) —, e o retorno é a composição recebida, intacta.
     *
     * O contexto de condição é vazio por padrão: as condições por atributo e por
     * medida dependem da **configuração do item** (`QuoteItemConfiguration`), que
     * não existe nesta porta (ela calcula a partir da versão). Condição sem dado
     * não é satisfeita (`CostRuleConditionEvaluator`), então só `always` aplica
     * aqui; o consumo por área continua exigindo medidas e falha em
     * `422 configuration.measure_missing` (`T-CF-09`) quando elas faltam.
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
     * §2.5: modalidade desconhecida **não** é corrigida em silêncio.
     *
     * A etapa persistida sempre chega normalizada (a escrita valida o
     * vocabulário), então este portão existe para a composição montada fora da
     * versão: um valor estranho poderia cobrar a parcela errada da preparação.
     * É erro de programação de quem chamou, não de dado do usuário — por isso
     * `InvalidArgumentException`, e não um 422 do contrato congelado.
     */
    private function assertSetupCostModesAreComputable(TechnicalSheetCostComposition $composition): void
    {
        foreach ($composition->stages as $stage) {
            if (!in_array($stage->setupCostMode, TechnicalSheetStage::SETUP_COST_MODES, true)) {
                throw new InvalidArgumentException(sprintf(
                    '%s: a etapa %d declara a modalidade de preparação "%s"; aceitas: %s.',
                    self::CODE_COMPOSITION_SETUP_COST_MODE_INVALID,
                    $stage->sequence,
                    $stage->setupCostMode,
                    implode(', ', TechnicalSheetStage::SETUP_COST_MODES)
                ));
            }
        }
    }

    /**
     * Porta de quem monta a composição fora da versão persistida (L2).
     *
     * Resolve os insumos **sempre** por `company_id` (§7 / D-B1-03): insumo de
     * outra empresa não entra no mapa e o D-2 o acusa como custo não declarado.
     * Aplica o D-2 e devolve o mesmo envelope de `calculate()`, sem o portão de
     * versão ativa (que não existe para uma composição ainda não persistida).
     *
     * @return array{
     *     ready: bool,
     *     status: string,
     *     blockers: array<int, array{code: string, message: string, path: string}>,
     *     result: array<string, mixed>|null
     * }
     */
    public function calculateComposition(
        int $companyId,
        TechnicalSheetCostComposition $composition,
        CatalogItem $item,
        mixed $quantity
    ): array {
        $applied = $this->applyCostRules(
            $companyId,
            (int) $item->id,
            $composition->sourceVersionId,
            $composition
        );

        $composition = $applied->composition;

        $insumos = $this->insumos->resolve($companyId, $composition);
        $blockers = $this->zeroCostBlockers($composition, $insumos);
        $status = (string) ($composition->versionStatus ?? '');

        if ($blockers !== []) {
            return [
                'ready' => false,
                'status' => $status,
                'blockers' => array_values($blockers),
                'result' => null,
            ];
        }

        return [
            'ready' => true,
            'status' => $status,
            'blockers' => [],
            'result' => $this->calculateFromComposition($composition, $item, $quantity, $insumos, $applied),
        ];
    }

    /**
     * D-2: custo zero não é custo — bloqueia apontando o campo a corrigir.
     *
     * Roda sobre a composição + mapa de insumos (F1): insumo ausente do mapa
     * (`null`, caso de insumo de outra empresa visto por §7) cai no mesmo veredito
     * de custo não declarado que o insumo com `0` — nos dois casos não há preço.
     *
     * @return array<int, array{code: string, message: string, path: string}>
     */
    private function zeroCostBlockers(TechnicalSheetCostComposition $composition, CostInsumoMap $insumos): array
    {
        $blockers = [];

        foreach ($composition->stages as $stageIndex => $stage) {
            foreach ($stage->materials as $materialIndex => $link) {
                if (BcMath::isZero($insumos->referenceCost($link->materialId))) {
                    $blockers[] = [
                        'code' => self::CODE_MATERIAL_ZERO_COST,
                        'message' => sprintf(
                            'Etapa %d: o material "%s" está com custo unitário zero. Atualize o custo do material para calcular.',
                            (int) $stage->sequence,
                            (string) ($insumos->material($link->materialId)['name'] ?? $link->materialId)
                        ),
                        'path' => "stages.{$stageIndex}.materials.{$materialIndex}.material_id",
                    ];
                }
            }

            foreach ($stage->resources as $resourceIndex => $link) {
                if (BcMath::isZero($insumos->hourlyCost($link->productiveResourceId))) {
                    $blockers[] = [
                        'code' => self::CODE_RESOURCE_ZERO_COST,
                        'message' => sprintf(
                            'Etapa %d: o recurso "%s" está com custo/hora zero. Atualize o custo do recurso para calcular.',
                            (int) $stage->sequence,
                            (string) ($insumos->resource($link->productiveResourceId)['name'] ?? $link->productiveResourceId)
                        ),
                        'path' => "stages.{$stageIndex}.resources.{$resourceIndex}.productive_resource_id",
                    ];
                }
            }
        }

        return $blockers;
    }

    /**
     * @return array<string, mixed>
     */
    private function buildResult(
        TechnicalSheetCostComposition $composition,
        CatalogItem $item,
        string $quantity,
        CostInsumoMap $insumos,
        ?AppliedCostComposition $applied = null
    ): array {
        $baseQuantity = BcMath::of($composition->baseQuantity);

        // D-3 / C3: lotes inteiros de `BQ`; `Q < BQ` continua sendo 1 lote.
        $batches = BcMath::ceilDiv($quantity, $baseQuantity);

        $totals = [
            'materials' => '0',
            'time' => '0',
            'setup' => '0',
            // R13-F1 §3: a decomposição acompanha os totais para que a soma seja
            // auditável sem recontar as etapas (e para provar que não há
            // cobrança dupla entre etapa e recursos).
            'setup_stage' => '0',
            'setup_resource' => '0',
            'outsourced' => '0',
        ];

        $stages = [];

        foreach ($composition->stages as $stage) {
            $computed = $this->computeStage($stage, $quantity, $baseQuantity, $batches, $insumos);

            foreach (array_keys($totals) as $key) {
                $totals[$key] = BcMath::add($totals[$key], $computed[$key]);
            }

            $stages[] = $computed['payload'];
        }

        $total = BcMath::add(
            BcMath::add($totals['materials'], $totals['time']),
            BcMath::add($totals['setup'], $totals['outsourced'])
        );

        $commercialFactor = $composition->commercialUnitFactor !== null
            ? BcMath::of($composition->commercialUnitFactor)
            : null;

        $result = [
            'technical_sheet_id' => (int) $composition->sourceSheetId,
            'technical_sheet_version_id' => (int) $composition->sourceVersionId,
            'version' => (int) $composition->sourceVersionNumber,
            'status' => (string) $composition->versionStatus,
            'status_label' => (string) (
                TechnicalSheetVersion::STATUS_LABELS[$composition->versionStatus ?? ''] ?? $composition->versionStatus
            ),
            'base_quantity' => BcMath::round($baseQuantity, self::DECLARED_QUANTITY_SCALE),
            'base_unit' => $composition->baseUnit,
            'base_unit_label' => UnitVocabulary::labelOf($composition->baseUnit),
            'quantity' => BcMath::round($quantity, self::DECLARED_QUANTITY_SCALE),
            'setup_batches' => (int) $batches,
            'commercial_unit' => $item->unit,
            'commercial_unit_label' => UnitVocabulary::labelOf($item->unit),
            'commercial_unit_factor' => $commercialFactor !== null
                ? BcMath::round($commercialFactor, self::UNIT_COST_SCALE)
                : null,
            // C2/C7: a divisão por Q só aparece **depois** dos totais.
            'commercial_quantity' => $commercialFactor !== null
                ? BcMath::round(BcMath::div($quantity, $commercialFactor), self::QUANTITY_SCALE)
                : null,
            'totals' => [
                'materials' => $this->money($totals['materials']),
                'time' => $this->money($totals['time']),
                'setup' => $this->money($totals['setup']),
                'setup_stage' => $this->money($totals['setup_stage']),
                'setup_resource' => $this->money($totals['setup_resource']),
                'outsourced' => $this->money($totals['outsourced']),
                'total' => $this->money($total),
                'unit_cost' => BcMath::round(BcMath::div($total, $quantity), self::UNIT_COST_SCALE),
            ],
            'stages' => $stages,
            'calculated_at' => now()->toIso8601String(),
        ];

        // F4 §6.3 — identidade determinística da execução. As duas chaves entram
        // **depois** do envelope congelado (aditivas) e cobrem apenas estrutura e
        // dinheiro: `calculated_at`, `source_*`, `version_status` e os próprios
        // hashes ficam de fora, senão a mesma conta mudaria de hash a cada leitura.
        $result['composition_hash'] = $this->hasher->compositionHash($composition);
        $result['cost_hash'] = $this->hasher->costHash(
            (string) $result['quantity'],
            $result['totals'],
            $this->insumoCostRows($composition, $insumos)
        );

        // §4.6/§7.6: o que a regra fez faz parte do resultado (é o insumo do
        // registro de decisão do B2) — vazio quando nenhuma regra se aplicou.
        $result['applied_rules'] = $applied !== null ? $applied->appliedRules : [];
        $result['rule_substitutions'] = $applied !== null ? $applied->substitutions : [];

        return $result;
    }

    /**
     * Insumos que a composição **executada** usa, na forma que `cost_hash` espera.
     *
     * A lista passa a ser montada depois das regras (e não a partir das relações
     * da versão), o que mantém o hash coerente com a conta de fato executada. Cada
     * par `(tipo, id)` aparece uma vez: repetir a mesma linha mudaria o hash sem
     * mudar um centavo.
     *
     * @return array<int, array{type: string, id: int, unit_cost: ?string}>
     */
    private function insumoCostRows(TechnicalSheetCostComposition $composition, CostInsumoMap $insumos): array
    {
        $rows = [];

        foreach ($composition->stages as $stage) {
            foreach ($stage->materials as $link) {
                if ($link->materialId === null) {
                    continue;
                }

                $rows['material:' . $link->materialId] = [
                    'type' => 'material',
                    'id' => (int) $link->materialId,
                    'unit_cost' => $insumos->referenceCost($link->materialId),
                ];
            }

            foreach ($stage->resources as $link) {
                if ($link->productiveResourceId === null) {
                    continue;
                }

                $rows['resource:' . $link->productiveResourceId] = [
                    'type' => 'resource',
                    'id' => (int) $link->productiveResourceId,
                    'unit_cost' => $insumos->hourlyCost($link->productiveResourceId),
                ];
            }
        }

        return array_values($rows);
    }

    /**
     * @return array{
     *     materials: string,
     *     time: string,
     *     setup: string,
     *     outsourced: string,
     *     payload: array<string, mixed>
     * }
     */
    private function computeStage(
        CompositionStage $stage,
        string $quantity,
        string $baseQuantity,
        string $batches,
        CostInsumoMap $insumos
    ): array {
        // C2: execução escala com a quantidade produzida.
        $runMinutes = BcMath::mul($stage->runTimeMinutes, $quantity);

        // C3/D-3: preparação de máquina vale por lote inteiro iniciado.
        $setupMinutes = BcMath::mul($stage->setupTimeMinutes, $batches);
        $totalMinutes = BcMath::add($runMinutes, $setupMinutes);
        $hours = BcMath::div($totalMinutes, '60');

        $materialsCost = '0';
        $materialRows = [];

        foreach ($stage->materials as $link) {
            $material = $this->computeMaterial($link, $quantity, $baseQuantity, $insumos);

            $materialsCost = BcMath::add($materialsCost, $material['cost']);
            $materialRows[] = $material['payload'];
        }

        // R13-F1 §3: a modalidade é resolvida **uma vez** por etapa e só decide
        // quais parcelas de preparação são cobradas; a matemática de cada parcela
        // é sempre `valor_por_lote × S` (C3/D-3).
        $setupMode = $stage->resolvedSetupCostMode();
        $chargesStageSetup = $stage->chargesDeclaredSetupCost();
        $chargesResourceSetup = $stage->chargesResourceSetupCost();
        $declaredSetupCost = BcMath::of($stage->setupCost);

        // C2: o tempo da etapa é o mesmo para todos os recursos; a
        // multiplicidade do recurso secundário multiplica o custo/hora.
        $timeCost = '0';
        $resourceRows = [];
        // Soma do custo fixo de preparação de **todos** os recursos vinculados,
        // por lote: `Σ(fixed_setup_cost × quantity)`. Recursos não primários
        // também preparam a máquina e por isso entram na soma (R13-F1 §3).
        $resourceSetupPerBatch = '0';

        foreach ($stage->resources as $link) {
            $hourlyCost = BcMath::of($insumos->hourlyCost($link->productiveResourceId));
            $multiplicity = BcMath::of($link->multiplicity);
            $rowCost = BcMath::mul(BcMath::mul($hours, $hourlyCost), $multiplicity);

            $timeCost = BcMath::add($timeCost, $rowCost);

            $fixedSetupCost = BcMath::of($insumos->fixedSetupCost($link->productiveResourceId));
            $setupPerBatch = BcMath::mul($fixedSetupCost, $multiplicity);
            $resourceSetupPerBatch = BcMath::add($resourceSetupPerBatch, $setupPerBatch);

            $resourceRow = $insumos->resource($link->productiveResourceId);

            $resourceRows[] = [
                'id' => (int) $link->sourceLinkId,
                'productive_resource_id' => (int) $link->productiveResourceId,
                'code' => $resourceRow['code'] ?? null,
                'name' => $resourceRow['name'] ?? null,
                'is_primary' => (bool) $link->isPrimary,
                'quantity' => BcMath::round($multiplicity, self::DECLARED_QUANTITY_SCALE),
                'hourly_cost' => $this->money($hourlyCost),
                'minutes' => BcMath::round($totalMinutes, self::MINUTES_SCALE),
                'cost' => $this->money($rowCost),
                // Decomposição da preparação: o valor por lote e o valor do
                // período são sempre expostos; `setup_cost_charged` diz se essa
                // parcela entrou no total (evita leitura ambígua).
                'fixed_setup_cost' => $this->money($fixedSetupCost),
                'setup_per_batch' => $this->money($setupPerBatch),
                'setup_cost' => $this->money(BcMath::mul($setupPerBatch, $batches)),
                'setup_cost_charged' => $chargesResourceSetup,
            ];
        }

        // C3/D-3 + R13-F1 §3: cada parcela de preparação vale uma vez por lote.
        // `stage` = custo fixo declarado da etapa; `resource` = Σ do custo fixo
        // dos recursos vinculados. A modalidade decide **quais** parcelas entram
        // no total; a parcela não cobrada continua exposta como informativa e
        // nunca é somada em silêncio (sem cobrança dupla).
        $stageSetupCost = $chargesStageSetup
            ? BcMath::mul($declaredSetupCost, $batches)
            : '0';
        $resourceSetupCost = $chargesResourceSetup
            ? BcMath::mul($resourceSetupPerBatch, $batches)
            : '0';
        $setupCost = BcMath::add($stageSetupCost, $resourceSetupCost);

        // Informativo = o que a modalidade **não** cobra (auditoria da troca de
        // modalidade: o valor existe, mas não entra no total).
        $informativeSetupCost = BcMath::add(
            $chargesStageSetup ? '0' : BcMath::mul($declaredSetupCost, $batches),
            $chargesResourceSetup ? '0' : BcMath::mul($resourceSetupPerBatch, $batches)
        );

        $outsourcedCost = $this->computeOutsourced($stage, $quantity, $baseQuantity);

        $stageTotal = BcMath::add(
            BcMath::add($materialsCost, $timeCost),
            BcMath::add($setupCost, $outsourcedCost)
        );

        // A operação é insumo do mapa (mesma tenancy do material e do recurso):
        // código e nome continuam vindo do insumo resolvido, como antes.
        $operation = $insumos->operation($stage->productiveOperationId);

        return [
            'materials' => $materialsCost,
            'time' => $timeCost,
            'setup' => $setupCost,
            'setup_stage' => $stageSetupCost,
            'setup_resource' => $resourceSetupCost,
            'outsourced' => $outsourcedCost,
            'payload' => [
                'id' => (int) $stage->sourceStageId,
                'sequence' => (int) $stage->sequence,
                'label' => $this->stageLabel($stage),
                'productive_operation_id' => (int) $stage->productiveOperationId,
                'operation_code' => $operation['code'] ?? null,
                'operation_name' => $operation['name'] ?? null,
                'is_outsourced' => (bool) $stage->isOutsourced,
                'outsourced_cost_basis' => $stage->isOutsourced ? $stage->outsourcedCostBasis : null,
                'outsourced_cost_basis_label' => $stage->isOutsourced
                    ? TechnicalSheetStage::outsourcedBasisLabel($stage->outsourcedCostBasis)
                    : null,
                'run_minutes' => BcMath::round($runMinutes, self::MINUTES_SCALE),
                'setup_minutes' => BcMath::round($setupMinutes, self::MINUTES_SCALE),
                'total_minutes' => BcMath::round($totalMinutes, self::MINUTES_SCALE),
                'materials' => $materialRows,
                'resources' => $resourceRows,
                'materials_cost' => $this->money($materialsCost),
                'time_cost' => $this->money($timeCost),
                // `setup_cost` continua sendo o valor **cobrado** na etapa (soma
                // das parcelas da modalidade) — em `stage` o resultado é idêntico
                // ao de antes do R13-F1.
                'setup_cost' => $this->money($setupCost),
                'setup_cost_declared' => $this->money($declaredSetupCost),
                'setup_cost_stage' => $this->money($stageSetupCost),
                'setup_cost_resource' => $this->money($resourceSetupCost),
                'setup_cost_mode' => $setupMode,
                'setup_cost_mode_label' => TechnicalSheetStage::setupCostModeLabel($setupMode),
                'setup_breakdown' => [
                    'mode' => $setupMode,
                    'mode_label' => TechnicalSheetStage::setupCostModeLabel($setupMode),
                    'batches' => (int) $batches,
                    'stage' => [
                        'declared' => $stage->setupCost !== null,
                        'per_batch' => $this->money($declaredSetupCost),
                        'amount' => $this->money(BcMath::mul($declaredSetupCost, $batches)),
                        'charged' => $chargesStageSetup,
                    ],
                    'resources' => [
                        'per_batch' => $this->money($resourceSetupPerBatch),
                        'amount' => $this->money(BcMath::mul($resourceSetupPerBatch, $batches)),
                        'charged' => $chargesResourceSetup,
                        'count' => count($resourceRows),
                    ],
                    'charged_total' => $this->money($setupCost),
                    'not_charged_total' => $this->money($informativeSetupCost),
                ],
                'outsourced_cost' => $this->money($outsourcedCost),
                'total' => $this->money($stageTotal),
            ],
        ];
    }

    /**
     * C1/C6: consumo declarado → unidade do material → perda → custo.
     *
     * @return array{cost: string, payload: array<string, mixed>}
     */
    private function computeMaterial(
        CompositionMaterialLink $link,
        string $quantity,
        string $baseQuantity,
        CostInsumoMap $insumos
    ): array {
        $declared = BcMath::of($link->declaredQuantity);

        // §3.11: `per_unit` escala linearmente com Q; `per_batch` cresce na
        // proporção `Q / BQ` (proporcional, sem arredondar lote — D-3 só
        // arredonda lotes para preparação).
        $consumedBase = $link->consumptionMode === TechnicalSheetStageMaterial::CONSUMPTION_MODE_PER_BATCH
            ? BcMath::div(BcMath::mul($declared, $quantity), $baseQuantity)
            : BcMath::mul($declared, $quantity);

        // C6: `f_m` converte a unidade de consumo na unidade do material
        // (`u / f_m`); `f_b` **não** entra na multiplicação.
        $materialUnitFactor = $link->materialUnitFactor !== null
            ? BcMath::of($link->materialUnitFactor)
            : '1';

        $consumedMaterial = BcMath::div($consumedBase, $materialUnitFactor);

        $wastePercent = BcMath::of($link->wastePercent);
        $wasteFactor = BcMath::add('1', BcMath::div($wastePercent, '100'));
        $consumedWithWaste = BcMath::mul($consumedMaterial, $wasteFactor);

        $material = $insumos->material($link->materialId);
        $unitCost = BcMath::of($insumos->referenceCost($link->materialId));
        $cost = BcMath::mul($consumedWithWaste, $unitCost);

        return [
            'cost' => $cost,
            'payload' => [
                'id' => (int) $link->sourceLinkId,
                'material_id' => (int) $link->materialId,
                'material_code' => $material['code'] ?? null,
                'material_name' => $material['name'] ?? null,
                'consumption_mode' => (string) $link->consumptionMode,
                'consumption_mode_label' => TechnicalSheetStageMaterial::consumptionModeLabel($link->consumptionMode),
                'unit' => $link->unit,
                'unit_label' => UnitVocabulary::labelOf($link->unit),
                'material_unit' => $material['unit'] ?? null,
                'material_unit_label' => UnitVocabulary::labelOf($material['unit'] ?? null),
                'material_unit_factor' => $link->materialUnitFactor !== null
                    ? BcMath::round($materialUnitFactor, self::UNIT_COST_SCALE)
                    : null,
                'declared_quantity' => BcMath::round($declared, self::DECLARED_QUANTITY_SCALE),
                'consumed_base_quantity' => BcMath::round($consumedBase, self::QUANTITY_SCALE),
                'consumed_material_quantity' => BcMath::round($consumedMaterial, self::QUANTITY_SCALE),
                'consumed_with_waste_quantity' => BcMath::round($consumedWithWaste, self::QUANTITY_SCALE),
                'waste_percent' => BcMath::round($wastePercent, self::PERCENT_SCALE),
                'unit_cost' => $this->money($unitCost),
                'cost' => $this->money($cost),
            ],
        ];
    }

    /**
     * C5: terceirização é adicional e não sofre preparação de recurso.
     */
    private function computeOutsourced(
        CompositionStage $stage,
        string $quantity,
        string $baseQuantity
    ): string {
        if (!$stage->isOutsourced || $stage->outsourcedCost === null) {
            return '0';
        }

        $cost = BcMath::of($stage->outsourcedCost);

        // Por lote também é proporcional (D-3 arredonda apenas a preparação).
        if ($stage->outsourcedCostBasis === TechnicalSheetStage::OUTSOURCED_BASIS_PER_BATCH) {
            return BcMath::mul($cost, BcMath::div($quantity, $baseQuantity));
        }

        return BcMath::mul($cost, $quantity);
    }

    private function stageLabel(CompositionStage $stage): string
    {
        $label = is_string($stage->label) ? trim($stage->label) : '';

        return $label !== '' ? $label : sprintf('Etapa %d', (int) $stage->sequence);
    }

    private function money(mixed $value): string
    {
        return BcMath::round($value, self::MONEY_SCALE);
    }
}
