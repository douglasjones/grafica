<?php

namespace Tests\Feature;

use App\Modules\Commercial\Controllers\ItemCostRuleController;
use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Services\ItemCostRuleService;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Tests\Support\BuildsItemCostFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R6.3 §5.2/§5.6.8/§5.6.5 — **leitura** e **estado** da
 * regra de custo comercial, na `CORR-01`/`B`:
 *
 * | Endpoint | Contrato |
 * | --- | --- |
 * | `GET /api/v1/commercial/cost-rules` | `CB1-E09` — listagem paginada com filtros por item e versão |
 * | `PATCH /api/v1/commercial/cost-rules/{id}/status` | `CB1-E11` — liga/desliga (`D-8`) |
 *
 * O artefato é de **transporte e de contrato**, no caminho de produção — login
 * real, token Sanctum, `company.context`, `module.permission:commercial.cost_rules`,
 * `ItemCostRuleIndexRequest`/`UpdateItemCostRuleStatusRequest`, controller,
 * `ItemCostRuleService` e `ItemCostRulePresenter`. O domínio da avaliação não é
 * reprovado aqui: ele tem prova própria (`ItemCostRuleEvaluationTest`).
 *
 * Decisões que os casos travam:
 *
 * 1. a listagem devolve o corpo **completo** de §5.6.2 — não um resumo —, com
 *    `options` já resolvido (`D-4`) e sem `company_id`/autoria (`D-9`);
 * 2. o escopo é o do `company.context` (§8.6): `company_id` na query é
 *    **ignorado** (`T-IS-02`) e regra de outra empresa nunca aparece;
 * 3. `per_page` fora da faixa é **recusado** pelo `Request` (§5.2.1/`D04`),
 *    nunca truncado em silêncio;
 * 4. o estado muda **só** por `PATCH /status` (`D-8`), de forma **idempotente**
 *    — repetir o estado atual responde `200` sem gravar auditoria;
 * 5. desligar **não** apaga e **não** libera a `precedence` (§5.6.0/§5.6.5).
 *
 * ## Matriz
 *
 * | Caso | Cenário |
 * | --- | --- |
 * | `T-RL-21` | `GET` com filtros, ordem por precedência, `meta` de paginação, corpo completo e isolamento por empresa |
 * | `T-RL-22` | `per_page` (padrão, valor válido, acima do teto, zero e não numérico) |
 * | `T-RL-23` | `PATCH /status`: inativar, repetir (idempotente, sem auditoria nova), reativar, precedência **não** liberada |
 * | `T-RL-24` | `PATCH /status`: `404` para regra estrangeira/inexistente e `422` de forma (`status` textual, corpo vazio, booleano inválido) |
 * | `T-RL-25` | Permissão: sem `view` a listagem é `403`; sem `update` o `PATCH` é `403` e nada muda |
 */
class ItemCostRuleListStatusTest extends TestCase
{
    use BuildsItemCostFixtures;
    use DatabaseTransactions;

    /** `CB1-E09` e `CB1-E10`. */
    private const RULES = '/api/v1/commercial/cost-rules';

    /**
     * `T-RL-21` — a listagem é do **item/versão** e devolve o corpo inteiro.
     *
     * Três regras com precedências `3`, `1` e `2` provam a ordenação por
     * precedência; uma delas usa `attribute_option_in` para que `options` seja
     * exercitado de verdade (`D-4`) — sem essa linha, `options: []` em todas as
     * linhas não provaria nada. O isolamento é provado por dois lados: o filtro
     * pelo item de **outra** empresa (que tem uma regra lá) devolve zero, e o
     * `company_id` na query não muda o resultado (`T-IS-02`).
     */
    public function test_t_rl_21_index_filters_orders_and_isolates_by_company(): void
    {
        $scene = $this->ruleScene('Listagem');
        $attribute = $this->ruleAttribute($scene, ['Fosco', 'Brilhante']);

        $optionRuleId = $this->createRule($scene, [
            'code' => 'REGRA-OPCAO-' . strtoupper(uniqid()),
            'precedence' => 2,
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
            'catalog_item_attribute_id' => (int) $attribute['attribute']->id,
            'option_ids' => [(int) $attribute['options'][0]->id, (int) $attribute['options'][1]->id],
        ]);

        $this->createRule($scene, ['code' => 'REGRA-TERCEIRA-' . strtoupper(uniqid()), 'precedence' => 3]);
        $this->createRule($scene, ['code' => 'REGRA-PRIMEIRA-' . strtoupper(uniqid()), 'precedence' => 1]);

        $other = $this->ruleScene('Listagem alheia');
        $this->createRule($other, ['code' => 'REGRA-ESTRANGEIRA-' . strtoupper(uniqid()), 'precedence' => 1]);

        $response = $this->costAsUser($scene['token'])
            ->getJson(self::RULES . '?catalog_item_id=' . (int) $scene['item']->id . '&per_page=50');

        $response->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.current_page', 1)
            ->assertJsonPath('meta.per_page', 50)
            ->assertJsonPath('meta.last_page', 1)
            ->assertJsonPath('meta.from', 1)
            ->assertJsonPath('meta.to', 3)
            // Leitura não confirma escrita (§5.2).
            ->assertJsonMissingPath('message');

        $rows = (array) $response->json('data');

        $this->assertSame(
            [1, 2, 3],
            array_map(static fn (array $row): int => (int) $row['precedence'], $rows),
            'Ordem por precedência crescente.'
        );

        foreach ($rows as $row) {
            $this->assertSame((int) $scene['item']->id, (int) $row['catalog_item']['id'], 'Cada linha traz o item (§5.6.2).');
            $this->assertSame((int) $scene['version']->id, (int) $row['technical_sheet']['version_id'], 'Cada linha traz a versão da regra (D-1).');
            $this->assertArrayNotHasKey('company_id', $row, 'D-9: a empresa é contexto, não campo.');
            $this->assertArrayNotHasKey('created_by', $row, 'D-9: autoria é auditoria.');
        }

        $optionRow = collect($rows)->firstWhere('id', $optionRuleId);

        $this->assertSame(
            ['Fosco', 'Brilhante'],
            array_map(static fn (array $option): string => (string) $option['label'], (array) $optionRow['options']),
            'D-4: o pivot é publicado como espelho de leitura, sem consulta por linha.'
        );

        $foreign = (array) $this->costAsUser($scene['token'])
            ->getJson(self::RULES . '?catalog_item_id=' . (int) $other['item']->id)
            ->assertOk()
            ->json('data');

        $this->assertSame([], $foreign, 'Regra de outra empresa não aparece (§8.6).');

        $ignored = $this->costAsUser($scene['token'])
            ->getJson(self::RULES . '?company_id=' . (int) $other['company']->id . '&per_page=50')
            ->assertOk();

        $this->assertSame(3, (int) $ignored->json('meta.total'), 'T-IS-02: company_id na query é ignorado.');
    }

    /**
     * `T-RL-22` — `per_page` (§5.2.1/`D04`).
     *
     * A faixa é `1..MAX_PER_PAGE`: o `Request` **recusa** o que está fora dela
     * para o cliente saber o que pediu, enquanto o serviço trunca (`min()`) para
     * chamadas internas. Aqui se prova a camada HTTP — a de cima —, e o teto é
     * lido da constante do serviço, não escrito à mão.
     */
    public function test_t_rl_22_per_page_range_is_enforced(): void
    {
        $scene = $this->ruleScene('Paginação');

        foreach ([1, 2, 3] as $precedence) {
            $this->createRule($scene, [
                'code' => 'REGRA-PAG-' . $precedence . '-' . strtoupper(uniqid()),
                'precedence' => $precedence,
            ]);
        }

        // O padrão vem do serviço: nenhuma página é inventada na camada HTTP.
        $this->costAsUser($scene['token'])
            ->getJson(self::RULES)
            ->assertOk()
            ->assertJsonPath('meta.per_page', ItemCostRuleService::DEFAULT_PER_PAGE)
            ->assertJsonPath('meta.total', 3);

        $firstPage = $this->costAsUser($scene['token'])
            ->getJson(self::RULES . '?per_page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('meta.from', 1)
            ->assertJsonPath('meta.to', 2);

        $this->assertSame(
            [1, 2],
            array_map(static fn (array $row): int => (int) $row['precedence'], (array) $firstPage->json('data'))
        );

        $this->costAsUser($scene['token'])
            ->getJson(self::RULES . '?per_page=2&page=2')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.from', 3)
            ->assertJsonPath('meta.to', 3);

        // Acima do teto é recusado, não truncado em silêncio.
        $this->costAsUser($scene['token'])
            ->getJson(self::RULES . '?per_page=' . (ItemCostRuleService::MAX_PER_PAGE + 1))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['per_page']);

        foreach (['0', '-1', 'abc'] as $invalid) {
            $this->costAsUser($scene['token'])
                ->getJson(self::RULES . '?per_page=' . $invalid)
                ->assertStatus(422)
                ->assertJsonValidationErrors(['per_page']);
        }
    }

    /**
     * `T-RL-23` — o estado muda **só** por aqui, e desligar não apaga.
     *
     * A sequência prova as três propriedades de `CB1-E11`: a transição é
     * auditada (`item_cost_rule.status_changed`, com o `is_active` anterior e o
     * novo), **repetir** o estado atual responde `200` sem auditoria nova
     * (idempotência — o `PATCH` pode ser reenviado depois de um timeout), e a
     * `precedence` da regra inativa continua **ocupada** (§5.6.5): um `POST`
     * com a mesma precedência é recusado, o que só acontece porque a linha
     * segue viva.
     */
    public function test_t_rl_23_status_transition_is_audited_and_idempotent(): void
    {
        $scene = $this->ruleScene('Estado');
        $precedence = 1;
        $ruleId = $this->createRule($scene, [
            'code' => 'REGRA-ESTADO-' . strtoupper(uniqid()),
            'precedence' => $precedence,
        ]);

        $this->costAsUser($scene['token'])
            ->patchJson(self::RULES . '/' . $ruleId . '/status', ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.id', $ruleId)
            ->assertJsonPath('data.is_active', false)
            ->assertJsonPath('message', 'Regra de custo inativada com sucesso.');

        $this->assertDatabaseHas('item_cost_effect_rules', ['id' => $ruleId, 'is_active' => false]);
        $this->assertSame(1, $this->auditCount($scene, 'item_cost_rule.status_changed'), 'A transição é auditada.');

        $audit = DB::table('audit_log')
            ->where('company_id', (int) $scene['company']->id)
            ->where('action', 'item_cost_rule.status_changed')
            ->first();

        $this->assertSame(['is_active' => true], json_decode((string) $audit->before_json, true));
        $this->assertSame(['is_active' => false], json_decode((string) $audit->after_json, true));
        $this->assertSame((int) $scene['user']->id, (int) $audit->user_id);

        // Idempotência: mesmo estado ⇒ 200, sem rastro novo.
        $this->costAsUser($scene['token'])
            ->patchJson(self::RULES . '/' . $ruleId . '/status', ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->assertSame(1, $this->auditCount($scene, 'item_cost_rule.status_changed'), 'Repetir não grava auditoria.');

        // Regra inativa continua ocupando a precedência (§5.6.5).
        $this->costAsUser($scene['token'])
            ->postJson(self::RULES, $this->rulePayload($scene, [
                'code' => 'REGRA-CONCORRENTE-' . strtoupper(uniqid()),
                'precedence' => $precedence,
            ]))
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::RULE_PRECEDENCE_DUPLICATED);

        $this->costAsUser($scene['token'])
            ->patchJson(self::RULES . '/' . $ruleId . '/status', ['is_active' => true])
            ->assertOk()
            ->assertJsonPath('data.is_active', true)
            ->assertJsonPath('message', 'Regra de custo ativada com sucesso.');

        $this->assertSame(2, $this->auditCount($scene, 'item_cost_rule.status_changed'), 'Reativar é nova transição.');
    }

    /**
     * `T-RL-24` — escopo e forma do `PATCH /status`.
     *
     * Regra de outra empresa e id inexistente devolvem o **mesmo** `404`
     * `configuration.rule_not_found` (§5.6.6/§8.6): a resposta não pode revelar
     * se aquele id existe fora do tenant. A forma é fechada — `is_active` é
     * obrigatório e booleano, e `status` textual (o vocabulário do cliente) não
     * é aceito, porque a coluna é `is_active` (`D-8`).
     */
    public function test_t_rl_24_status_scope_and_shape_are_closed(): void
    {
        $scene = $this->ruleScene('Escopo do estado');
        $ruleId = $this->createRule($scene, ['code' => 'REGRA-ESCOPO-ESTADO-' . strtoupper(uniqid())]);

        $other = $this->ruleScene('Estado alheio');

        $this->costAsUser($other['token'])
            ->patchJson(self::RULES . '/' . $ruleId . '/status', ['is_active' => false])
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::RULE_NOT_FOUND);

        $this->costAsUser($scene['token'])
            ->patchJson(self::RULES . '/999999/status', ['is_active' => false])
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::RULE_NOT_FOUND);

        $this->costAsUser($scene['token'])
            ->patchJson(self::RULES . '/' . $ruleId . '/status', ['status' => 'inactive'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['is_active']);

        $this->costAsUser($scene['token'])
            ->patchJson(self::RULES . '/' . $ruleId . '/status', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['is_active']);

        $this->costAsUser($scene['token'])
            ->patchJson(self::RULES . '/' . $ruleId . '/status', ['is_active' => 'talvez'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['is_active']);

        // Nenhuma das recusas mudou o estado nem gerou auditoria de transição.
        $this->assertDatabaseHas('item_cost_effect_rules', ['id' => $ruleId, 'is_active' => true]);
        $this->assertSame(0, $this->auditCount($scene, 'item_cost_rule.status_changed'));
    }

    /**
     * `T-RL-25` — a permissão é por **operação** (D-B1-07).
     *
     * Ler exige `view`; ligar/desligar é alteração e exige `update`. A concessão
     * do cenário é explícita com os quatro flags em `false` (e não ausente), de
     * propósito: assim o `403` não depende do fallback de herança do módulo-pai
     * (F3-SC-R06) — o que se prova é a negação neste escopo.
     */
    public function test_t_rl_25_status_and_index_require_their_own_ability(): void
    {
        $scene = $this->ruleScene('Permissão de leitura');
        $ruleId = $this->createRule($scene, ['code' => 'REGRA-PERMISSAO-' . strtoupper(uniqid())]);

        $denied = $this->costContext('Sem permissão');
        $denied['token'] = $this->ruleToken($denied, [
            'view' => false,
            'create' => false,
            'update' => false,
            'delete' => false,
        ]);

        $this->costAsUser($denied['token'])
            ->getJson(self::RULES)
            ->assertForbidden();

        $this->costAsUser($denied['token'])
            ->patchJson(self::RULES . '/' . $ruleId . '/status', ['is_active' => false])
            ->assertForbidden();

        $this->assertDatabaseHas('item_cost_effect_rules', ['id' => $ruleId, 'is_active' => true]);
        $this->assertSame(0, $this->auditCount($scene, 'item_cost_rule.status_changed'), 'Negado não altera nem audita.');
    }

    // ---------------------------------------------------------------------
    // Cenário, payload e leitura do estado
    // ---------------------------------------------------------------------

    /**
     * Cenário do caminho HTTP: empresa, ator com token de login real, item,
     * ficha com versão ativa e concessão de `commercial.cost_rules`.
     *
     * Espelha os helpers de `ItemCostRuleHttpTest` de propósito: eles são
     * `private` e aquele artefato é o homologado do F4 — promovê-los a uma trait
     * compartilhada alteraria um arquivo homologado por um fix de robustez, o
     * que a SPEC não pede.
     */
    private function ruleScene(string $label): array
    {
        $context = $this->costContext($label);
        $context = array_merge($context, $this->costSheet($context));
        $context['token'] = $this->ruleToken($context);

        return $context;
    }

    /**
     * Token do ator depois de provisionar e conceder o escopo da funcionalidade.
     *
     * @param  array{view?: bool, create?: bool, update?: bool, delete?: bool}  $abilities
     */
    private function ruleToken(array $context, array $abilities = [
        'view' => true,
        'create' => true,
        'update' => true,
        'delete' => false,
    ]): string {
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
            [
                'can_view' => (bool) ($abilities['view'] ?? false),
                'can_create' => (bool) ($abilities['create'] ?? false),
                'can_update' => (bool) ($abilities['update'] ?? false),
                'can_delete' => (bool) ($abilities['delete'] ?? false),
            ]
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
            'name' => 'Regra do cenário de leitura ' . uniqid(),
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
     * Cria a regra pelo caminho HTTP e devolve o id — cenário da listagem.
     *
     * @param  array<string, mixed>  $overrides
     */
    private function createRule(array $scene, array $overrides = []): int
    {
        return (int) $this->costAsUser($scene['token'])
            ->postJson(self::RULES, $this->rulePayload($scene, $overrides))
            ->assertCreated()
            ->json('data.id');
    }

    /**
     * Característica `single_select` do item, com as opções na ordem dada.
     *
     * Vai por model porque a característica é do catálogo (GRAF-COM-02) e aqui
     * ela só existe para que a linha da listagem tenha um conjunto de opções
     * real (`D-4`).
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

    /** Rastros de auditoria da empresa para a ação indicada (`audit_log`). */
    private function auditCount(array $scene, string $action): int
    {
        return DB::table('audit_log')
            ->where('company_id', (int) $scene['company']->id)
            ->where('action', $action)
            ->count();
    }
}





