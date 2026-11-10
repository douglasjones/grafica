<?php

namespace Tests\Feature;

use App\Modules\Commercial\Controllers\ItemCostRuleController;
use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Models\ItemCostEffectRuleOption;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Tests\Support\BuildsItemCostFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-F4-FIX-05 — `P04`: a **corrida** de `precedence` no
 * `POST`/`PUT` de regra de custo comercial não pode escapar como `500`.
 *
 * ## O defeito que este teste reproduz
 *
 * `CostRuleValidator::assertPrecedenceAvailable()` confere a unicidade com um
 * `SELECT ... EXISTS` **sem lock**, e o índice
 * `item_cost_effect_rules_company_item_version_precedence_unique`
 * (`(company_id, catalog_item_id, technical_sheet_version_id, precedence)`) é
 * a garantia real. Duas escritas simultâneas podem **passar** na conferência e
 * colidir no índice: nesse instante o MySQL devolve `1062` e o
 * `Illuminate\Database\QueryException` saía do serviço sem tradução — `500`,
 * com `SQLSTATE` no corpo, para uma condição que §8.2 linha 15 já nomeia
 * (`422 configuration.rule_precedence_duplicated`).
 *
 * ## Reprodução **determinística** (sem concorrência real)
 *
 * Um teste com duas requisições em paralelo dependeria de temporização — o que
 * a SPEC proíbe. Aqui a corrida é reproduzida no **ponto exato** em que ela
 * dói: o evento `eloquent.creating`/`eloquent.updating` do model dispara
 * **depois** de toda a validação (portões de escopo, referências e
 * `CostRuleValidator`) e **imediatamente antes** do `INSERT`/`UPDATE`. O hook
 * insere a regra concorrente na mesma transação; a escrita do serviço então
 * viola o índice único, como violaria sob concorrência real.
 *
 * O que fica provado, e que nenhum teste sequencial prova:
 *
 * 1. a conferência prévia **passou** (`armRace()->hits` só passa de `0` quando o
 *    hook roda — e ele roda **depois** do validador);
 * 2. a violação do índice chega ao cliente no **envelope de domínio** de
 *    §11.3 (`code` + `errors.precedence` + `422`), nunca como `500`;
 * 3. a transação **reverte** — nada da regra, do pivot de opções ou da
 *    auditoria sobrevive à falha;
 * 4. a tradução é **estreita**: outra violação de integridade (o índice de
 *    `code`) continua distinguível e **não** é rotulada como conflito de
 *    precedência (`P04-F01`, lacuna fora do escopo deste fix).
 *
 * ## Matriz
 *
 * | Caso | Cenário |
 * | --- | --- |
 * | `T-RL-17` | `POST` com `precedence` violada **no índice** (conferência prévia já passou) ⇒ `422 rule_precedence_duplicated` e rollback total |
 * | `T-RL-18` | `PUT` com `precedence` violada **no índice** ⇒ `422` e regra/pivot/auditoria **intactos** |
 * | `T-RL-19` | Violação de integridade **não relacionada** (`code` único) ⇒ não é mascarada como conflito de precedência |
 *
 * ## O listener se **desarma** (achado da suíte `full`)
 *
 * `Eloquent` não tem remoção de listener: o que `::creating()`/`::updating()`
 * registra fica no processo até o fim da execução. Com o listener sempre ativo,
 * o primeiro `creating` de **qualquer outro** teste também injetava a regra
 * concorrente — a suíte `feature` passava (este arquivo é o **último** da pasta,
 * em ordem alfabética) e a `full` quebrou `ItemCostRuleSnapshotTest` (`1 failure`
 * em 427). Por isso o closure consulta `armed`: o caso desarma **no primeiro
 * disparo** e no `finally`, e nada escapa do teste. {@see self::armRace()}.
 */
class ItemCostRulePrecedenceConflictTest extends TestCase
{
    use BuildsItemCostFixtures;
    use DatabaseTransactions;

    /** `POST`/`PUT` de §5.6.2. */
    private const ROUTE = '/api/v1/commercial/cost-rules';

    /** Índice que protege `precedence` no escopo (migration `2026_11_05_120200`). */
    private const PRECEDENCE_INDEX = 'item_cost_effect_rules_company_item_version_precedence_unique';

    /** O **outro** índice único da tabela — o controle de estreiteza. */
    private const CODE_INDEX = 'item_cost_effect_rules_company_item_version_code_unique';

    /**
     * `T-RL-17` — `POST`.
     *
     * A regra concorrente é inserida por `DB::table()` no evento `creating`
     * (sem model, sem evento, sem recursão) e a escrita do serviço colide com
     * ela. Contrato aplicável: §8.2 linha 15 e §11.1 — `422`
     * `configuration.rule_precedence_duplicated`, `errors.precedence` e a
     * mensagem “Já existe regra com a precedência {n}.” (`{n}` = a precedência
     * pedida, nunca um id).
     */
    public function test_t_rl_17_post_precedence_race_is_translated_and_rolled_back(): void
    {
        $scene = $this->ruleScene('Corrida POST');
        $race = $this->armRace();

        ItemCostEffectRule::creating(function (ItemCostEffectRule $rule) use ($scene, $race): void {
            if (! $race->armed) {
                return;
            }

            $race->hits++;
            $race->armed = false;

            DB::table('item_cost_effect_rules')->insert([
                'company_id' => (int) $scene['company']->id,
                'catalog_item_id' => (int) $rule->catalog_item_id,
                'technical_sheet_version_id' => (int) $rule->technical_sheet_version_id,
                'code' => 'CONCORRENTE-' . strtoupper(uniqid()),
                'name' => 'Regra concorrente',
                'is_active' => true,
                'precedence' => (int) $rule->precedence,
                'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
                'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });

        try {
            $response = $this->costAsUser($scene['token'])
                ->postJson(self::ROUTE, $this->rulePayload($scene, ['precedence' => 7]));
        } finally {
            $race->armed = false;
        }

        $this->assertSame(1, $race->hits, 'O hook só roda depois da conferência prévia: a corrida é real, não sequencial.');

        $response->assertUnprocessable()
            ->assertJsonPath('code', ItemCostCodes::RULE_PRECEDENCE_DUPLICATED)
            ->assertJsonPath('message', 'Já existe regra com a precedência 7.')
            ->assertJsonStructure(['message', 'code', 'errors' => ['precedence']]);

        $this->assertStringNotContainsString('SQLSTATE', $response->getContent(), 'Nenhum detalhe de banco vaza para o cliente.');

        $this->assertSame(0, $this->sceneRules($scene), 'Rollback: nem a regra do serviço nem a concorrente sobrevivem.');
        $this->assertSame(0, $this->auditCount($scene, 'item_cost_rule.created'), 'Rollback: nenhum rastro de escrita.');
        $this->assertSame(
            0,
            ItemCostEffectRuleOption::query()->where('company_id', (int) $scene['company']->id)->count(),
            'Rollback: nenhum conjunto de opções órfão.'
        );
    }

    /**
     * `T-RL-18` — `PUT`.
     *
     * A regra existente já tem um **conjunto de opções** gravado. O `PUT` tenta
     * reduzir esse conjunto *e* trocar a precedência para a faixa ocupada pela
     * concorrente: como a escrita da regra acontece **antes** de
     * `syncOptions()`, a falha no índice tem de deixar regra, pivot e auditoria
     * exatamente como estavam — sem opção duplicada, sem órfã e sem
     * `updated_at` novo.
     */
    public function test_t_rl_18_put_precedence_race_keeps_rule_and_option_set_intact(): void
    {
        $scene = $this->ruleScene('Corrida PUT');
        $attribute = $this->ruleAttribute($scene, ['Fosco', 'Brilhante']);
        [$fosco, $brilhante] = $attribute['options'];

        $created = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, [
                'code' => 'REGRA-PUT-' . strtoupper(uniqid()),
                'precedence' => 5,
                'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
                'catalog_item_attribute_id' => (int) $attribute['attribute']->id,
                'option_ids' => [(int) $fosco->id, (int) $brilhante->id],
            ]))
            ->assertCreated();

        $ruleId = (int) $created->json('data.id');
        $code = (string) $created->json('data.code');
        $before = ItemCostEffectRule::query()->findOrFail($ruleId);

        $race = $this->armRace();

        ItemCostEffectRule::updating(function (ItemCostEffectRule $rule) use ($ruleId, $race): void {
            if (! $race->armed || (int) $rule->id !== $ruleId) {
                return;
            }

            $race->hits++;
            $race->armed = false;

            DB::table('item_cost_effect_rules')->insert([
                'company_id' => (int) $rule->company_id,
                'catalog_item_id' => (int) $rule->catalog_item_id,
                'technical_sheet_version_id' => (int) $rule->technical_sheet_version_id,
                'code' => 'CONCORRENTE-' . strtoupper(uniqid()),
                'name' => 'Regra concorrente',
                'is_active' => true,
                'precedence' => (int) $rule->precedence,
                'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
                'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });

        try {
            $response = $this->costAsUser($scene['token'])
                ->putJson(self::ROUTE . '/' . $ruleId, $this->rulePayload($scene, [
                    'code' => $code,
                    'precedence' => 42,
                    'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
                    'catalog_item_attribute_id' => (int) $attribute['attribute']->id,
                    'option_ids' => [(int) $brilhante->id],
                ]));
        } finally {
            $race->armed = false;
        }

        $this->assertSame(1, $race->hits, 'A conferência prévia passou: a violação vem do índice.');

        $response->assertUnprocessable()
            ->assertJsonPath('code', ItemCostCodes::RULE_PRECEDENCE_DUPLICATED)
            ->assertJsonPath('message', 'Já existe regra com a precedência 42.')
            ->assertJsonStructure(['message', 'code', 'errors' => ['precedence']]);

        $after = ItemCostEffectRule::query()->findOrFail($ruleId);

        $this->assertSame((int) $before->precedence, (int) $after->precedence, 'A precedência da regra não muda.');
        $this->assertSame((string) $before->code, (string) $after->code);
        $this->assertSame(
            $before->updated_at?->toDateTimeString(),
            $after->updated_at?->toDateTimeString(),
            'O `UPDATE` não chegou ao banco.'
        );
        $this->assertSame(
            [(int) $fosco->id, (int) $brilhante->id],
            ItemCostEffectRuleOption::query()
                ->where('item_cost_effect_rule_id', $ruleId)
                ->orderBy('id')
                ->pluck('catalog_attribute_option_id')
                ->map(fn ($id): int => (int) $id)
                ->all(),
            'O conjunto de opções fica intacto: sem duplicação e sem órfã.'
        );
        $this->assertSame(1, $this->sceneRules($scene), 'Só a regra criada; a concorrente foi revertida.');
        $this->assertSame(0, $this->auditCount($scene, 'item_cost_rule.updated'), 'Rollback: nenhum rastro de alteração.');
    }

    /**
     * `T-RL-19` — controle de **estreiteza**.
     *
     * A duplicidade de `code` **não** é conferida por ninguém (`P04-F01`): quem
     * decide é o índice `item_cost_effect_rules_company_item_version_code_unique`.
     * Esse `23000` **não** pode ser rotulado como `rule_precedence_duplicated`;
     * se fosse, a tela mandaria o gestor corrigir um campo que não é o culpado.
     */
    public function test_t_rl_19_unrelated_integrity_violation_is_not_masked(): void
    {
        $scene = $this->ruleScene('Índice de código');
        $code = 'REGRA-CODIGO-' . strtoupper(uniqid());

        $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, ['code' => $code, 'precedence' => 1]))
            ->assertCreated();

        $response = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, ['code' => $code, 'precedence' => 2]));

        $this->assertGreaterThanOrEqual(
            500,
            $response->status(),
            'Integridade fora do escopo do fix segue como erro do servidor (P04-F01).'
        );
        $this->assertStringNotContainsString(
            ItemCostCodes::RULE_PRECEDENCE_DUPLICATED,
            (string) $response->getContent(),
            'Nenhuma outra integridade vira conflito de precedência.'
        );

        if (config('app.debug')) {
            $this->assertStringContainsString(
                self::CODE_INDEX,
                (string) $response->getContent(),
                'O índice violado é o de `code` — a tradução não dispara para ele.'
            );
        }

        $this->assertSame(1, $this->sceneRules($scene), 'A inserção recusada não deixa regra pela metade.');
        $this->assertSame(1, $this->auditCount($scene, 'item_cost_rule.created'), 'Uma auditoria, da regra que existe.');
    }

    // ---------------------------------------------------------------------
    // Cenário, payload e leitura do estado
    // ---------------------------------------------------------------------

    /**
     * Estado do disparo da corrida — e o **desarme** que o artefato precisa.
     *
     * `Eloquent` não oferece “remover um listener”: o que `::creating()` /
     * `::updating()` registra vale até o fim do processo. Sem desarme, o primeiro
     * `creating`/`updating` de **qualquer outro** teste também injetaria a regra
     * concorrente — e foi o que aconteceu de fato: com o listener sempre ativo a
     * suíte `full` quebrou `ItemCostRuleSnapshotTest` (`1 failure` em 427),
     * embora a `feature` passasse (este arquivo é o **último** da pasta, em ordem
     * alfabética, então nada rodava depois dele). O closure consulta `armed` e o
     * caso o desarma **no primeiro disparo** e no `finally`.
     *
     * `hits` é a prova de que a conferência prévia **passou**: o hook só roda
     * depois de todos os portões e imediatamente antes do `INSERT`/`UPDATE`, que é
     * exatamente a janela da corrida.
     *
     * @return object{armed: bool, hits: int}
     */
    private function armRace(): object
    {
        return (object) ['armed' => true, 'hits' => 0];
    }



    /**
     * Cenário do caminho HTTP: empresa, ator com token de login real, item,
     * ficha com versão ativa e concessão **explícita** de `commercial.cost_rules`.
     *
     * Espelha os helpers de `ItemCostRuleHttpTest` de propósito: eles são
     * `private` e aquele artefato é o homologado do F4 — promovê-los a uma
     * trait compartilhada alteraria um arquivo homologado por um fix de
     * robustez, o que a SPEC não pede.
     */
    private function ruleScene(string $label): array
    {
        $context = $this->costContext($label);
        $context = array_merge($context, $this->costSheet($context));
        $context['token'] = $this->ruleToken($context);

        return $context;
    }

    /** Token do ator depois de provisionar e conceder o escopo da funcionalidade. */
    private function ruleToken(array $context): string
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'commercial'],
            ['name' => 'Comercial', 'is_active' => true, 'order' => 3]
        );

        $module = Module::query()->firstOrCreate(
            ['slug' => ItemCostRuleController::MODULE_SLUG],
            [
                'name' => 'Regras de custo comercial',
                'parent_id' => $parent->id,
                'level' => 3,
                'is_permissionable' => true,
                'route' => null,
                'is_active' => true,
                'order' => 5,
            ]
        );

        $module->forceFill([
            'parent_id' => $parent->id,
            'level' => 3,
            'is_permissionable' => true,
            'is_active' => true,
        ])->save();

        GroupModulePermission::query()->firstOrCreate(
            [
                'company_id' => (int) $context['company']->id,
                'group_id' => (int) $context['group']->id,
                'module_id' => (int) $module->id,
            ],
            ['can_view' => true, 'can_create' => true, 'can_update' => true, 'can_delete' => false]
        );

        return $this->costLogin($context['user'], $context['company']);
    }

    /**
     * Corpo de §5.6.2 com os defaults do contrato: condição `always`, efeito
     * `set_run_time` na **primeira etapa** da versão, 2,5 min, precedência 1.
     *
     * Reposição chave a chave (não `array_merge`) para que um `null` explícito
     * sobreviva — em `D-3` “nulo” é uma afirmação, não omissão.
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function rulePayload(array $scene, array $overrides = []): array
    {
        $payload = [
            'catalog_item_id' => (int) $scene['item']->id,
            'technical_sheet_version_id' => (int) $scene['version']->id,
            'code' => 'REGRA-' . strtoupper(uniqid()),
            'name' => 'Regra do cenário de corrida',
            'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $scene['stages'][0]->id,
            'value_minutes' => '2.5000',
            'precedence' => 1,
        ];

        foreach ($overrides as $key => $value) {
            $payload[$key] = $value;
        }

        return $payload;
    }

    /**
     * Característica `single_select` do item, com as opções na ordem dada.
     *
     * @param  array<int, string>  $labels
     * @return array{attribute: CatalogItemAttribute, options: array<int, CatalogAttributeOption>}
     */
    private function ruleAttribute(array $scene, array $labels): array
    {
        $attribute = CatalogItemAttribute::create([
            'company_id' => (int) $scene['company']->id,
            'catalog_item_id' => (int) $scene['item']->id,
            'name' => 'Acabamento ' . uniqid(),
            'is_required' => false,
            'value_type' => CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT,
            'position' => 1,
        ]);

        $options = [];

        foreach (array_values($labels) as $index => $label) {
            $options[] = CatalogAttributeOption::create([
                'company_id' => (int) $scene['company']->id,
                'catalog_item_attribute_id' => (int) $attribute->id,
                'value' => $label,
                'position' => $index + 1,
            ]);
        }

        return ['attribute' => $attribute, 'options' => $options];
    }

    /**
     * Regras vivas do escopo do cenário (empresa + item + versão) — o escopo do
     * índice único de `precedence`.
     */
    private function sceneRules(array $scene): int
    {
        return ItemCostEffectRule::query()
            ->forCompany((int) $scene['company']->id)
            ->where('catalog_item_id', (int) $scene['item']->id)
            ->where('technical_sheet_version_id', (int) $scene['version']->id)
            ->count();
    }

    /** Rastros de auditoria da empresa para a ação indicada (`audit_log`). */
    private function auditCount(array $scene, string $action): int
    {
        return DB::table('audit_log')
            ->where('company_id', (int) $scene['company']->id)
            ->where('action', $action)
            ->count();
    }
}
