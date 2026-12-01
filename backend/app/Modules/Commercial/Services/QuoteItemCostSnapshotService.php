<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Models\QuoteItemCostSnapshot;
use App\Modules\Commercial\Support\Cost\CostSnapshotRefused;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use App\Modules\TechnicalSheets\Support\BcMath;
use App\Modules\TechnicalSheets\Support\Cost\AppliedCostComposition;
use App\Modules\TechnicalSheets\Support\Cost\CompositionHasher;
use App\Modules\TechnicalSheets\Support\Cost\CostInsumoMap;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostComposition;
use App\Services\Audit\AuditLogService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §6 — snapshot de custo do item (passo 11 do §4.11).
 *
 * Congela o que o motor **executou**: composição efetiva, insumos usados com
 * custo, regras aplicadas, bloqueios e o envelope de resultado. Depois de
 * gravado o snapshot é a verdade do orçamento — o motor nunca é reconsultado
 * para "atualizar" o valor (§6.1).
 *
 * ## Append-only (§6.5)
 *
 * Não existe `update` neste serviço e a tabela não tem `updated_at`. A correção
 * é um **novo** snapshot com `supersedes_id` apontando o anterior, e a cadeia é
 * linear (`chainClosed`): cada snapshot é corrigido uma única vez.
 *
 * ## Camada (§6.3.1)
 *
 * O hash é L2: calculado no Comercial e apenas **persistido** aqui. Os dois
 * valores vêm prontos do envelope do motor (`result.composition_hash` e
 * `result.cost_hash`, F4) e **não** são recalculados — recalcular abriria a
 * porta para dois hashes da mesma execução. A única exceção é o snapshot
 * bloqueado por D-2, em que o motor não devolve `result`: aí o
 * `composition_hash` sai do mesmo `CompositionHasher` (função pura da
 * composição), porque a coluna é NOT NULL (§9.5).
 *
 * ## `D-B1-10` — registro do conjunto de regras, sem versionamento
 *
 * Decisão aprovada (opção **a**, 9-nov-2026): copiar o conjunto de regras
 * aplicado no snapshot (`applied_rules`, na forma que a F4 já produz) e expor o
 * hash desse conjunto **derivado** por {@see QuoteItemCostSnapshotService::ruleSetHash()},
 * calculado sobre o JSON congelado com a mesma canonicalização dos outros dois
 * hashes (`CompositionHasher::canonicalJson()`). Não há coluna nova, tabela de
 * versão de regras nem migration: o hash é recomputável a partir do registro
 * imutável, e nenhuma regra volta a ser lida do banco para reconstruir o
 * passado.
 *
 * ## Quando é gravado (§6.1)
 *
 * No vínculo configuração → item de orçamento (**B2**). Em B1 o serviço foi
 * entregue e testado por unidade, sem rota; a **exposição HTTP** nasceu no B2
 * (ARQ-02 **R9** §5.8, `PC-1`), como `POST .../cost-snapshots` (congela) e
 * `GET /cost-snapshots/{id}` (lê) — ver `CostSnapshotController`. O vínculo com
 * o item de orçamento continua fora do escopo: o snapshot ainda nasce solto,
 * endereçado pela configuração.
 */
final class QuoteItemCostSnapshotService
{
    public const AUDIT_CREATED = 'quote_item_cost_snapshot.created';

    /** Escala das quantidades declaradas (`decimal(12,4)` de §6.2). */
    private const QUANTITY_SCALE = 4;

    /** Escala do dinheiro (§5.4: 4 casas). */
    private const MONEY_SCALE = 4;

    public function __construct(
        private readonly CompositionAssembler $assembler,
        private readonly ItemConfigurationService $configurations,
        private readonly CompositionHasher $hasher,
        private readonly AuditLogService $auditLogService,
    ) {
    }

    /**
     * Grava um snapshot append-only da configuração para a quantidade `Q`.
     *
     * ## Medida da linha (Task 5 / Pacote 1A)
     *
     * `$lineWidth`/`$lineHeight` são a medida declarada **na linha do orçamento**
     * (`quote_items.width_m`/`height_m`). Quando informados, vencem a medida da
     * configuração na resolução `linha > configuração > ausente`
     * ({@see QuoteItemMeasureResolver::forConfiguration()}), e o `source`
     * congelado em `measures` diz que a geometria veio da linha. O snapshot
     * **solto** — congelamento pela configuração
     * (`POST /configurations/{id}/snapshots`, `drift`) — continua chamando sem
     * eles e mantém exatamente o comportamento anterior.
     *
     * @param  int|null  $supersedesId  correção explícita: aponta o snapshot anterior (§6.5)
     * @param  string|null  $lineWidth  medida da linha; `null` = herda a configuração
     * @param  string|null  $lineHeight  medida da linha; `null` = herda a configuração
     *
     * @throws \App\Modules\Commercial\Support\ItemConfigurationException configuração de outra empresa (404)
     * @throws CostSnapshotRefused versão não ativa (409), R-16 sem composição (422) ou cadeia já fechada (409)
     * @throws \Illuminate\Validation\ValidationException quantidade não positiva
     */
    public function snapshot(
        int $companyId,
        int $configurationId,
        mixed $quantity,
        ?int $userId = null,
        ?Request $request = null,
        ?int $supersedesId = null,
        ?string $lineWidth = null,
        ?string $lineHeight = null
    ): QuoteItemCostSnapshot {
        $configuration = $this->configurations->find($companyId, $configurationId);

        return DB::transaction(function () use (
            $companyId,
            $configuration,
            $quantity,
            $userId,
            $request,
            $supersedesId,
            $lineWidth,
            $lineHeight
        ): QuoteItemCostSnapshot {
            $previous = $supersedesId !== null
                ? $this->resolveSuperseded($companyId, $configuration, $supersedesId)
                : null;

            $trace = $this->assembler->trace($companyId, $configuration, $quantity, $lineWidth, $lineHeight);

            $snapshot = $this->persist($companyId, $configuration, $quantity, $trace, $userId, $previous);

            $this->auditLogService->log(
                $userId,
                $companyId,
                self::AUDIT_CREATED,
                $request ?? Request::create(
                    '/api/v1/commercial/configurations/' . (int) $configuration->id . '/snapshots',
                    'POST'
                ),
                'quote_item_cost_snapshot',
                (int) $snapshot->id,
                null,
                $this->auditPayload($snapshot, $trace, $previous)
            );

            return $snapshot;
        });
    }

    /**
     * §6.4 — drift entre o snapshot congelado e a execução de **hoje**.
     *
     * Recompara os dois hashes: `composition_changed = false` com
     * `cost_changed = true` é o caso que `D-B1-06` existe para separar (mesma
     * estrutura, dinheiro novo). Nunca sobrescreve o snapshot: avisa, e quem
     * decide é o orçamento/aprovação (§6.4).
     *
     * Quando a configuração **não é mais reproduzível** (a versão deixou de ser
     * ativa, ou R-16 passou a bloquear), não há hash atual: o drift devolve
     * `current_*` nulos e marca os dois desvios, porque "não é mais calculável"
     * não é "nada mudou" — é justamente o caso em que B2/B3 precisa decidir.
     *
     * ## A medida vem do snapshot, não da configuração (TAREFA 7 `A-01`)
     *
     * A execução de hoje é refeita com o bloco `measures` **congelado** (via
     * {@see CompositionAssembler::traceFromSnapshot()}), não com a medida vigente
     * da configuração nem com `quote_items.width_m`. As duas são mutáveis:
     * editá-las descreve outra execução, e o snapshot é a verdade do orçamento
     * (§6.1). Sem essa correção, mudar a medida da configuração — que é
     * compartilhável entre linhas — invertia o veredito de um snapshot que
     * ninguém tocou, que é exatamente o defeito que este método existe para não
     * produzir.
     *
     * Snapshot legado (bloco sem `source`) continua válido; bloco **sem**
     * medida é lido como "sem medida", e não como "herde a de hoje".
     *
     * @return array{
     *     composition_changed: bool,
     *     cost_changed: bool,
     *     composition_hash: ?string,
     *     current_composition_hash: ?string,
     *     cost_hash: ?string,
     *     current_cost_hash: ?string,
     *     delta_total: ?string
     * }
     */
    public function drift(int $companyId, int $configurationId, int $snapshotId, mixed $quantity = null): array
    {
        $configuration = $this->configurations->find($companyId, $configurationId);

        $snapshot = QuoteItemCostSnapshot::query()
            ->forCompany($companyId)
            ->where('quote_item_configuration_id', (int) $configuration->id)
            ->find($snapshotId);

        if ($snapshot === null) {
            abort(404, 'Snapshot de custo não encontrado.');
        }

        // Mesma quantidade do snapshot por padrão: comparar estruturas e custos
        // de quantidades diferentes produziria drift falso. A geometria segue a
        // mesma regra — a do snapshot, e não a de hoje.
        $trace = $this->assembler->traceFromSnapshot(
            $companyId,
            $configuration,
            $quantity ?? (string) $snapshot->quantity,
            $snapshot->measures
        );

        $currentCompositionHash = $trace['composition'] instanceof TechnicalSheetCostComposition
            ? $this->hasher->compositionHash($trace['composition'])
            : null;

        $currentCostHash = $trace['result']['cost_hash'] ?? null;

        return [
            'composition_changed' => $currentCompositionHash === null
                || $currentCompositionHash !== $snapshot->composition_hash,
            'cost_changed' => $currentCostHash === null
                || $currentCostHash !== $snapshot->cost_hash,
            'composition_hash' => $snapshot->composition_hash,
            'current_composition_hash' => $currentCompositionHash,
            'cost_hash' => $snapshot->cost_hash,
            'current_cost_hash' => $currentCostHash,
            'delta_total' => $this->deltaTotal($snapshot, $trace['result']),
        ];
    }

    /**
     * Leitura de um snapshot da empresa (`GET .../cost-snapshots/{id}` — R9 §5.8).
     *
     * A pertença é aplicada **na consulta** (`forCompany`), não em `if` no
     * controller: snapshot de outra empresa é indistinguível de inexistente
     * (`404`, §8.6) e nunca chega a ser hidratado para a camada HTTP.
     *
     * Diferente de {@see QuoteItemCostSnapshotService::drift()}, a leitura **não**
     * exige a configuração: congelado o custo, o snapshot é a verdade do
     * orçamento (§6.1) e continua legível mesmo que a configuração deixe de ser
     * reproduzível — que é justamente quando alguém precisa lê-lo.
     */
    public function find(int $companyId, int $snapshotId): QuoteItemCostSnapshot
    {
        $snapshot = QuoteItemCostSnapshot::query()
            ->forCompany($companyId)
            ->find($snapshotId);

        if ($snapshot === null) {
            abort(404, 'Snapshot de custo não encontrado.');
        }

        return $snapshot;
    }

    /**
     * `D-B1-10` (opção **a**) — hash do conjunto de regras aplicado.
     *
     * Derivado, não persistido: o conteúdo já está congelado no próprio
     * snapshot, então o hash é recomputável e não pode divergir do registro.
     * Usa a **mesma** canonicalização dos outros dois hashes (`ksort` recursivo,
     * sem `calculated_at`, sem relógio) para que a comparação entre snapshots
     * seja estável entre ambientes.
     */
    public function ruleSetHash(QuoteItemCostSnapshot $snapshot): string
    {
        return hash(CompositionHasher::ALGORITHM, $this->hasher->canonicalJson([
            'applied_rules' => $snapshot->applied_rules ?? [],
            'substitutions' => $snapshot->substitutions ?? [],
        ]));
    }

    /**
     * Grava a linha depois de decidir se há o que congelar.
     *
     * @param  array<string, mixed>  $trace
     *
     * @throws CostSnapshotRefused
     */
    private function persist(
        int $companyId,
        QuoteItemConfiguration $configuration,
        mixed $quantity,
        array $trace,
        ?int $userId,
        ?QuoteItemCostSnapshot $previous
    ): QuoteItemCostSnapshot {
        $composition = $trace['composition'];

        // Sem composição o motor não executou nada (D-5 ou R-16): não existe
        // estrutura para hashear nem insumos para congelar.
        if (! $composition instanceof TechnicalSheetCostComposition) {
            $blockers = array_values($trace['blockers']);

            throw in_array(
                TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE,
                array_column($blockers, 'code'),
                true
            )
                ? CostSnapshotRefused::versionNotActive($blockers)
                : CostSnapshotRefused::notComputable($blockers);
        }

        /** @var array<string, mixed>|null $result */
        $result = $trace['result'];
        $applied = $trace['applied'] instanceof AppliedCostComposition ? $trace['applied'] : null;

        return QuoteItemCostSnapshot::create([
            'company_id' => $companyId,
            'quote_item_configuration_id' => (int) $configuration->id,
            'catalog_item_id' => (int) $configuration->catalog_item_id,
            'technical_sheet_id' => (int) $trace['version']->technical_sheet_id,
            'technical_sheet_version_id' => (int) $trace['version']->id,
            'quantity' => $this->quantityOf($quantity, $result),
            // Reuso dos hashes de F4 (§6.3.1); o cálculo local só cobre o
            // snapshot bloqueado por D-2, em que o motor não devolve `result`.
            'composition_hash' => (string) ($result['composition_hash']
                ?? $this->hasher->compositionHash($composition)),
            'cost_hash' => $result['cost_hash'] ?? null,
            'applied_rules' => $applied?->appliedRules ?? [],
            'substitutions' => $this->substitutions($applied),
            // `measures` de §6.2 **sem** `consumption_source`: ver F5-P01 no
            // relatório — a origem do consumo (`fixed`/`area`) é dado da regra e
            // não sobrevive à composição (F1) nem ao rastro de F4; reconstruí-la
            // aqui exigiria reler as regras e criaria segunda verdade.
            //
            // Task 5 / Pacote 1A: o bloco leva **também** `source` (a
            // procedência da geometria, `line`/`configuration`/`none`), decidida
            // por `QuoteItemMeasureResolver::forConfiguration()` e não inferida
            // aqui. É o único acréscimo ao bloco, e ele não se confunde com
            // `consumption_source`: aqui se registra **de onde veio a medida**,
            // não como o insumo foi consumido.
            'measures' => $trace['measures'],
            'insumos' => $this->insumoRows($composition, $trace['insumos']),
            'blockers' => array_values($trace['blockers']),
            'result' => $result,
            'calculated_at' => $result !== null ? Carbon::parse((string) $result['calculated_at']) : null,
            'created_by' => $userId,
            'supersedes_id' => $previous?->id,
        ]);
    }

    /**
     * Snapshot anterior de uma correção (§6.5), com a cadeia **fechada**.
     *
     * A trava (`FOR UPDATE`) é o que impede duas correções concorrentes do mesmo
     * snapshot: a segunda encontra o encadeamento já gravado e é recusada, em vez
     * de produzir duas verdades para o mesmo orçamento.
     *
     * @throws CostSnapshotRefused cadeia já fechada
     * @throws \Symfony\Component\HttpKernel\Exception\NotFoundHttpException snapshot de outra empresa ou inexistente
     */
    private function resolveSuperseded(
        int $companyId,
        QuoteItemConfiguration $configuration,
        int $supersedesId
    ): QuoteItemCostSnapshot {
        $previous = QuoteItemCostSnapshot::query()
            ->forCompany($companyId)
            ->where('quote_item_configuration_id', (int) $configuration->id)
            ->lockForUpdate()
            ->find($supersedesId);

        if ($previous === null) {
            abort(404, 'Snapshot de custo não encontrado.');
        }

        $chainClosed = QuoteItemCostSnapshot::query()
            ->forCompany($companyId)
            ->where('supersedes_id', (int) $previous->id)
            ->exists();

        if ($chainClosed) {
            throw CostSnapshotRefused::chainClosed((int) $previous->id);
        }

        return $previous;
    }

    /**
     * Insumos que a execução **usou**, com o custo congelado (§6.2).
     *
     * Mesma iteração de `TechnicalSheetCostService::insumoCostRows()`: cada par
     * `(type, id)` aparece uma vez, ordenado por `(type, id)` — ordem
     * determinística é o que torna dois snapshots da mesma execução comparáveis
     * fora do hash.
     *
     * @return array<int, array{type: string, id: int, code: ?string, name: ?string, unit: ?string, unit_cost: ?string}>
     */
    private function insumoRows(TechnicalSheetCostComposition $composition, CostInsumoMap $insumos): array
    {
        $rows = [];

        foreach ($composition->stages as $stage) {
            foreach ($stage->materials as $link) {
                if ($link->materialId === null) {
                    continue;
                }

                $material = $insumos->material($link->materialId);

                $rows['material:' . $link->materialId] = [
                    'type' => 'material',
                    'id' => (int) $link->materialId,
                    'code' => $material['code'] ?? null,
                    'name' => $material['name'] ?? null,
                    'unit' => $material['unit'] ?? null,
                    'unit_cost' => $insumos->referenceCost($link->materialId),
                ];
            }

            foreach ($stage->resources as $link) {
                if ($link->productiveResourceId === null) {
                    continue;
                }

                $resource = $insumos->resource($link->productiveResourceId);

                $rows['resource:' . $link->productiveResourceId] = [
                    'type' => 'resource',
                    'id' => (int) $link->productiveResourceId,
                    'code' => $resource['code'] ?? null,
                    'name' => $resource['name'] ?? null,
                    // Recurso não tem unidade de medida: o custo é por hora
                    // (`hourly_cost`), e inventar `'hour'` criaria vocabulário
                    // fora de `UnitVocabulary` (D-B1-08).
                    'unit' => null,
                    'unit_cost' => $insumos->hourlyCost($link->productiveResourceId),
                ];
            }
        }

        $ordered = array_values($rows);

        usort($ordered, static function (array $left, array $right): int {
            return [$left['type'], $left['id']] <=> [$right['type'], $right['id']];
        });

        return $ordered;
    }

    /**
     * Substituições de §6.2, com o `rule_id` que o rastro de F4 não expõe.
     *
     * O `rule_id` é reconstruído a partir do mesmo `appliedRules` congelado
     * (nenhuma consulta) e o `rule_code` é preservado — é a chave legível do
     * registro e a que o `composition_hash` já usa por vínculo.
     *
     * @return array<int, array<string, mixed>>
     */
    private function substitutions(?AppliedCostComposition $applied): array
    {
        if ($applied === null || $applied->substitutions === []) {
            return [];
        }

        $ruleIds = [];

        foreach ($applied->appliedRules as $rule) {
            if (isset($rule['rule_id'])) {
                $ruleIds[(string) $rule['code']] = (int) $rule['rule_id'];
            }
        }

        return array_values(array_map(
            static fn (array $substitution): array => [
                'stage_sequence' => (int) $substitution['stage_sequence'],
                'from_material_id' => $substitution['from_material_id'] ?? null,
                'to_material_id' => $substitution['to_material_id'] ?? null,
                'rule_id' => $ruleIds[(string) ($substitution['rule_code'] ?? '')] ?? null,
                'rule_code' => $substitution['rule_code'] ?? null,
                'material_link_id' => $substitution['material_link_id'] ?? null,
            ],
            $applied->substitutions
        ));
    }

    /**
     * Quantidade registrada: a **da unidade base** do envelope quando houve
     * cálculo (é a que o `cost_hash` cobriu), senão a entrada normalizada em
     * 4 casas.
     *
     * `result.quantity` **não** é a quantidade comercial: o envelope publica a
     * comercial em `result.commercial_quantity` (`Q ÷ f_c`, `null` sem fator) e
     * usa a mesma base para `totals.unit_cost`. Ler a coluna como comercial é a
     * errata `P-B1-21`/`ACH-01` — com fator milheiro o preço sai 1.000× menor,
     * sem erro visível. A precificação (`PricingService`) divide o
     * `total_price` por **esta** quantidade para informar `unit_price`.
     *
     * @param  array<string, mixed>|null  $result
     */
    private function quantityOf(mixed $quantity, ?array $result): string
    {
        if ($result !== null && isset($result['quantity'])) {
            return (string) $result['quantity'];
        }

        return BcMath::round(BcMath::of($quantity), self::QUANTITY_SCALE);
    }

    /**
     * `delta_total` de §6.4 — dinheiro, 4 casas, `null` quando falta um dos
     * totais (snapshot ou execução bloqueados).
     *
     * @param  array<string, mixed>|null  $result
     */
    private function deltaTotal(QuoteItemCostSnapshot $snapshot, ?array $result): ?string
    {
        $before = $snapshot->result['totals']['total'] ?? null;
        $after = $result['totals']['total'] ?? null;

        if ($before === null || $after === null) {
            return null;
        }

        return BcMath::round(BcMath::sub((string) $after, (string) $before), self::MONEY_SCALE);
    }

    /**
     * Payload de auditoria (§6.5) — reconstrói a decisão sem duplicar o snapshot
     * dentro do log.
     *
     * @param  array<string, mixed>  $trace
     * @return array<string, mixed>
     */
    private function auditPayload(
        QuoteItemCostSnapshot $snapshot,
        array $trace,
        ?QuoteItemCostSnapshot $previous
    ): array {
        return [
            'quote_item_configuration_id' => (int) $snapshot->quote_item_configuration_id,
            'technical_sheet_version_id' => (int) $snapshot->technical_sheet_version_id,
            'quantity' => (string) $snapshot->quantity,
            'composition_hash' => $snapshot->composition_hash,
            'cost_hash' => $snapshot->cost_hash,
            'ready' => (bool) $trace['ready'],
            'blockers' => array_column($trace['blockers'], 'code'),
            'supersedes_id' => $previous?->id,
        ];
    }
}
