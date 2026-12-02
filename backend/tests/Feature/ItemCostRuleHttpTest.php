<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Commercial\Controllers\ItemCostRuleController;
use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Models\ItemCostEffectRuleOption;
use App\Modules\Commercial\Services\CompositionAssembler;
use App\Modules\Commercial\Services\CostRuleValidator;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\ItemConfigurationException;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Support\Cost\AppliedCostComposition;
use App\Modules\TechnicalSheets\Support\Cost\CompositionResourceLink;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostComposition;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostCompositionProjector;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\Support\BuildsItemCostFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R6.1 §5.6 — camada HTTP do cadastro de regra de custo
 * comercial (`CB1-E10`, `POST`/`PUT /api/v1/commercial/cost-rules`).
 *
 * O teste é **de transporte e de contrato**, não de domínio: o motor já é
 * provado por `ItemCostRuleEvaluationTest` e a forma do payload por
 * `CostRuleValidator` (`T-VL`). Aqui o caminho é o de produção — login real,
 * token Sanctum, `company.context`, `module.permission:commercial.cost_rules`,
 * `Store`/`UpdateItemCostRuleRequest`, controller, `ItemCostRuleService` e
 * `ItemCostRulePresenter` — e o que se verifica é o que só existe nele.
 *
 * ## Matriz coberta (§13.4)
 *
 * | Linha | Cenário |
 * | --- | --- |
 * | `T-RL-09` | `POST` sem `company_id` no corpo com `precedence` repetida ⇒ `422 rule_precedence_duplicated` (prova que a empresa entra **pelo contexto**, antes do validador) |
 * | `T-RL-10` | `is_active`, `company_id` e chave desconhecida ⇒ `422` **sem** `code`, com `errors.<chave>` |
 * | `T-RL-11` | `option_ids` grava o pivot; falha forçada no pivot ⇒ **regra não existe** (transação) |
 * | `T-RL-12` | `PUT` que troca `code`/escopo ⇒ `422`; campo opcional **omitido** ⇒ gravado `null` |
 * | `T-RL-13` | `PUT` de regra inexistente **e** de outra empresa ⇒ `404 configuration.rule_not_found` idêntico |
 * | `T-RL-14` | referência inexistente **e** estrangeira ⇒ `404 configuration.reference_not_found` indistinguível; alvo fora da versão ⇒ `422 configuration.rule_target_foreign` |
 * | `T-RL-15` | insumo de valor **fora da composição** (`replace_material`, `add_resource` e `remove_resource` de recurso ausente) ⇒ `201`; o motor só registra o que mudou a composição |
 * | `T-RL-16` | `remove_resource` **sem** `value_resource_id` ⇒ `422 configuration.rule_effect_unsupported` **sem** gravar, no `POST` e no `PUT`; o caminho válido continua avaliável |
 * | `T-RL-26` | `consumption_source = area` **sem** `value_quantity` (nula, omitida, zero ou negativa) ⇒ `422` **sem** `code`, com `errors.value_quantity`; com o consumo por m² ⇒ `201` e a prévia calcula; `fixed` inalterado |
 *
 * ## Insumo de valor × alvo (matriz `R6.2` de §5.6.6)
 *
 * Do **insumo de valor** o contrato exige existir **na empresa** (`D-6`); a
 * pertença à **composição** é cobrada só do **alvo estrutural** (`T-RL-14`), por
 * `ItemCostRuleService::assertStructuralTargets()`. Não é dispensa: os três
 * efeitos da matriz existem justamente para mexer no que a composição ainda não
 * tem — `replace_material` e `add_resource` trazem insumo novo e `remove_resource`
 * trata a ausência do vínculo como *no-op* (`T-RL-15`). O que a matriz **mantém**
 * é a forma do valor: `remove_resource` **sem** `value_resource_id` é recusado na
 * escrita, como a avaliação já recusava (`A-1`, `T-RL-16`).
 *
 * Os cenários usam o caminho **oficial** (`BuildsItemCostFixtures`: ficha e
 * versão ativa por `TechnicalSheetService::create`, insumos por model, item pelo
 * catálogo) e o ator recebe concessão **explícita** no escopo
 * `commercial.cost_rules` — nunca por herança do módulo-pai (F3-SC-R06).
 */
class ItemCostRuleHttpTest extends TestCase
{
    use BuildsItemCostFixtures;
    use DatabaseTransactions;

    /** Rota das duas únicas operações de `CB1-E10` (§5.6.2). */
    private const ROUTE = '/api/v1/commercial/cost-rules';

    /**
     * `POST` feliz: `201`, envelope de §5.6.2, `is_active` ligado pelo servidor
     * (`D-8`), decimais como **string** na escala da coluna (`D-B1-08`), autoria
     * e auditoria `item_cost_rule.created` com `origin = api` (B0.1).
     */
    public function test_store_creates_rule_with_the_contract_envelope(): void
    {
        $scene = $this->ruleScene('Envelope');

        $response = $this->costAsUser($scene['token'])->postJson(self::ROUTE, $this->rulePayload($scene));

        $ruleId = (int) $response->assertCreated()
            ->assertJsonPath('message', 'Regra de custo criada com sucesso.')
            ->assertJsonPath('data.catalog_item.id', (int) $scene['item']->id)
            ->assertJsonPath('data.catalog_item.unit', CatalogItem::UNIT_THOUSAND)
            ->assertJsonPath('data.technical_sheet.id', (int) $scene['sheet']->id)
            ->assertJsonPath('data.technical_sheet.code', $scene['sheet']->code)
            ->assertJsonPath('data.technical_sheet.version_id', (int) $scene['version']->id)
            ->assertJsonPath('data.technical_sheet.version_label', 'v1')
            ->assertJsonPath('data.technical_sheet.version_status', TechnicalSheetVersion::STATUS_ACTIVE)
            ->assertJsonPath('data.condition_type', CostRuleVocabulary::CONDITION_ALWAYS)
            ->assertJsonPath('data.effect_type', CostRuleVocabulary::EFFECT_SET_RUN_TIME)
            ->assertJsonPath('data.target_stage_id', (int) $scene['stages'][0]->id)
            ->assertJsonPath('data.value_minutes', '2.5000')
            ->assertJsonPath('data.notes', null)
            ->assertJsonPath('data.options', [])
            ->assertJsonPath('data.precedence', 1)
            // `D-8`: o estado é do servidor e sai só para leitura; `D-9`: a
            // empresa é contexto e a autoria é auditoria — nada disso volta.
            ->assertJsonPath('data.is_active', true)
            ->assertJsonMissingPath('data.company_id')
            ->assertJsonMissingPath('data.created_by')
            ->json('data.id');

        $this->assertDatabaseHas('item_cost_effect_rules', [
            'id' => $ruleId,
            'company_id' => $scene['company']->id,
            'catalog_item_id' => $scene['item']->id,
            'technical_sheet_version_id' => $scene['version']->id,
            'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'precedence' => 1,
            'is_active' => true,
            'created_by' => $scene['user']->id,
        ]);

        $audit = DB::table('audit_log')
            ->where('company_id', $scene['company']->id)
            ->where('entity', 'item_cost_rule')
            ->where('entity_id', $ruleId)
            ->where('action', 'item_cost_rule.created')
            ->first();

        $this->assertNotNull($audit, 'A criação deve gerar auditoria pelo caminho HTTP.');
        $this->assertSame('api', (string) $audit->origin);
        $this->assertSame((int) $scene['user']->id, (int) $audit->user_id);
        $this->assertNull($audit->before_json, 'Criação não tem estado anterior.');
    }

    /**
     * `T-RL-09` — `precedence` é única **no escopo da empresa** e o corpo não
     * transporta `company_id` (§8.4): a unicidade só fecha porque o serviço
     * injeta a empresa do `company.context` **antes** do `CostRuleValidator`.
     * A mesma precedência criada em outra empresa não colide.
     */
    public function test_t_rl_09_precedence_is_unique_inside_the_context_company(): void
    {
        $scene = $this->ruleScene('Precedência');

        $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, ['precedence' => 5]))
            ->assertCreated()
            ->assertJsonPath('data.precedence', 5);

        $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, ['precedence' => 5]))
            ->assertUnprocessable()
            ->assertJsonPath('code', ItemCostCodes::RULE_PRECEDENCE_DUPLICATED)
            ->assertJsonPath('message', 'Já existe regra com a precedência 5.')
            ->assertJsonStructure(['message', 'code', 'errors' => ['precedence']]);

        $this->assertSame(
            1,
            ItemCostEffectRule::query()
                ->where('company_id', $scene['company']->id)
                ->where('catalog_item_id', $scene['item']->id)
                ->where('precedence', 5)
                ->count(),
            'A recusa não pode ter gravado a segunda regra.'
        );

        $other = $this->ruleScene('Precedência B');

        $this->costAsUser($other['token'])
            ->postJson(self::ROUTE, $this->rulePayload($other, ['precedence' => 5]))
            ->assertCreated()
            ->assertJsonPath('data.precedence', 5);
    }

    /**
     * `T-RL-10` / `D-9` — a whitelist é fechada: `is_active` e `company_id`
     * recusam com mensagem própria e qualquer outra chave (`id`,
     * `compare_option_ids`, inventada) recusa **pelo nome**. Todas as recusas
     * são de camada 1 — `message` + `errors.<chave>`, **sem** `code` — e nenhuma
     * grava linha. `is_active` também é recusado no `PUT` (`D-8`), que preserva
     * o estado do banco.
     */
    public function test_t_rl_10_closed_whitelist_rejects_state_tenant_and_unknown_keys(): void
    {
        $scene = $this->ruleScene('Excedentes');
        $payload = $this->rulePayload($scene);

        $cases = [
            'is_active' => ['is_active' => false],
            'company_id' => ['company_id' => (int) $scene['company']->id],
            'id' => ['id' => 987654],
            'compare_option_ids' => ['compare_option_ids' => [1, 2]],
            'regra_inexistente' => ['regra_inexistente' => 'x'],
        ];

        foreach ($cases as $key => $extra) {
            $response = $this->costAsUser($scene['token'])
                ->postJson(self::ROUTE, array_merge($payload, $extra));

            $response->assertUnprocessable()
                ->assertJsonStructure(['message', 'errors' => [$key]])
                ->assertJsonMissingPath('code');

            $this->assertNotEmpty(
                $response->json('errors.' . $key . '.0'),
                "O erro da chave {$key} precisa ter mensagem própria."
            );
        }

        $this->assertSame(
            0,
            ItemCostEffectRule::query()->where('company_id', $scene['company']->id)->count(),
            'Nenhuma recusa de camada 1 pode gravar regra.'
        );

        $ruleId = (int) $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $payload)
            ->assertCreated()
            ->json('data.id');

        $this->costAsUser($scene['token'])
            ->putJson(self::ROUTE . '/' . $ruleId, $this->rulePayload($scene, [
                'code' => $payload['code'],
                'is_active' => false,
            ]))
            ->assertUnprocessable()
            ->assertJsonStructure(['errors' => ['is_active']])
            ->assertJsonMissingPath('code');

        $this->assertDatabaseHas('item_cost_effect_rules', [
            'id' => $ruleId,
            'is_active' => true,
        ]);
    }

    /**
     * `T-RL-11` / `D-4` — `option_ids` não é coluna: o pivot
     * `item_cost_effect_rule_options` é gravado com a **empresa da regra**
     * (§8.6), devolvido em `data.options[{id,label}]` e **substituído por
     * inteiro** no `PUT` (§5.5). Fora da condição `attribute_option_in` o
     * conjunto é recusado, e opção de outra empresa ou de outro atributo também
     * (`422 rule_condition_invalid`, âncora `option_ids`).
     */
    public function test_t_rl_11_option_set_is_persisted_and_replaced(): void
    {
        $scene = $this->ruleScene('Conjunto');
        $attribute = $this->ruleAttribute($scene, ['Fosco', 'Brilhante']);
        [$fosco, $brilhante] = $attribute['options'];

        $payload = $this->rulePayload($scene, [
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
            'catalog_item_attribute_id' => $attribute['attribute']->id,
            'option_ids' => [$fosco->id, $brilhante->id],
        ]);

        $response = $this->costAsUser($scene['token'])->postJson(self::ROUTE, $payload);
        $response->assertCreated()
            ->assertJsonPath('data.condition_type', CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN)
            ->assertJsonPath('data.catalog_item_attribute_id', (int) $attribute['attribute']->id);

        $ruleId = (int) $response->json('data.id');

        $this->assertSame(
            [$fosco->id, $brilhante->id],
            array_values(array_unique(array_column($response->json('data.options'), 'id'))),
            'O conjunto devolvido é o gravado, na ordem do payload.'
        );
        $this->assertSame(
            ['Fosco', 'Brilhante'],
            array_column($response->json('data.options'), 'label')
        );

        foreach ([$fosco, $brilhante] as $option) {
            $this->assertDatabaseHas('item_cost_effect_rule_options', [
                'company_id' => $scene['company']->id,
                'item_cost_effect_rule_id' => $ruleId,
                'catalog_attribute_option_id' => $option->id,
            ]);
        }

        // `PUT` = substituição integral: sai de dois para um.
        $this->costAsUser($scene['token'])
            ->putJson(self::ROUTE . '/' . $ruleId, $this->rulePayload($scene, [
                'code' => $payload['code'],
                'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
                'catalog_item_attribute_id' => $attribute['attribute']->id,
                'option_ids' => [$brilhante->id],
            ]))
            ->assertOk()
            ->assertJsonPath('data.options.0.id', (int) $brilhante->id);

        $this->assertSame(1, ItemCostEffectRuleOption::query()
            ->where('item_cost_effect_rule_id', $ruleId)
            ->count());

        // Conjunto sem a condição que o justifica (`D-4`).
        $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, [
                'precedence' => 2,
                'option_ids' => [$brilhante->id],
            ]))
            ->assertUnprocessable()
            ->assertJsonPath('code', ItemCostCodes::RULE_CONDITION_INVALID)
            ->assertJsonStructure(['errors' => ['option_ids']]);

        // Opção de outra empresa: a pertença é do validador, não do serviço.
        $foreign = $this->costContext('Conjunto Estrangeiro');
        $foreignAttribute = $this->ruleAttribute($foreign, ['Metalizado']);

        $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, [
                'precedence' => 3,
                'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
                'catalog_item_attribute_id' => $attribute['attribute']->id,
                'option_ids' => [$foreignAttribute['options'][0]->id],
            ]))
            ->assertUnprocessable()
            ->assertJsonPath('code', ItemCostCodes::RULE_CONDITION_INVALID)
            ->assertJsonStructure(['errors' => ['option_ids']]);
    }

    /**
     * `T-RL-11` — a regra, o pivot e a auditoria vivem na **mesma transação**:
     * falha ao gravar o conjunto não deixa regra órfã nem rastro de auditoria.
     */
    public function test_t_rl_11_option_set_failure_rolls_back_the_rule(): void
    {
        $scene = $this->ruleScene('Transação');
        $attribute = $this->ruleAttribute($scene, ['Fosco']);
        $code = 'REGRA-TX-' . uniqid();

        ItemCostEffectRuleOption::creating(static function (): void {
            throw new RuntimeException('falha forçada no pivot (T-RL-11)');
        });

        $this->withoutExceptionHandling();

        try {
            $this->costAsUser($scene['token'])->postJson(self::ROUTE, $this->rulePayload($scene, [
                'code' => $code,
                'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
                'catalog_item_attribute_id' => $attribute['attribute']->id,
                'option_ids' => [$attribute['options'][0]->id],
            ]));

            $this->fail('A falha do pivot deveria interromper a requisição.');
        } catch (RuntimeException $exception) {
            $this->assertSame('falha forçada no pivot (T-RL-11)', $exception->getMessage());
        }

        $this->assertDatabaseMissing('item_cost_effect_rules', ['code' => $code]);
        $this->assertSame(0, ItemCostEffectRuleOption::query()
            ->where('company_id', $scene['company']->id)
            ->count());
        $this->assertDatabaseMissing('audit_log', [
            'company_id' => $scene['company']->id,
            'action' => 'item_cost_rule.created',
        ]);
    }

    /**
     * `T-RL-12` — o `PUT` **substitui o corpo**: campo opcional omitido é
     * gravado `null` (`D-3`, “ausente” e “nulo” são o mesmo num `PUT`), e os
     * imutáveis (`code`, `catalog_item_id`, `technical_sheet_version_id`) só
     * aceitam o valor persistido — o divergente responde `422 errors.<campo>`
     * **sem** `code`, porque é camada 1. Omiti-los é eco idempotente.
     */
    public function test_t_rl_12_put_replaces_the_body_and_refuses_divergent_immutables(): void
    {
        $scene = $this->ruleScene('Substituição');

        $rule = $this->costRule($scene, $scene, [
            'code' => 'REGRA-PUT-' . uniqid(),
            'name' => 'Nome original',
            'notes' => 'anotação inicial',
            'precedence' => 3,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $scene['stages'][0]->id,
            'value_minutes' => '1.0000',
            'effect_payload' => ['rotation' => 90],
        ]);

        $body = [
            'catalog_item_id' => (int) $scene['item']->id,
            'technical_sheet_version_id' => (int) $scene['version']->id,
            'code' => $rule->code,
            'name' => 'Nome substituído',
            'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $scene['stages'][0]->id,
            'value_minutes' => '4.2500',
            'precedence' => 3,
        ];

        $this->costAsUser($scene['token'])
            ->putJson(self::ROUTE . '/' . $rule->id, $body)
            ->assertOk()
            ->assertJsonPath('message', 'Regra de custo atualizada com sucesso.')
            ->assertJsonPath('data.id', (int) $rule->id)
            ->assertJsonPath('data.code', $rule->code)
            ->assertJsonPath('data.name', 'Nome substituído')
            ->assertJsonPath('data.notes', null)
            ->assertJsonPath('data.effect_payload', null)
            ->assertJsonPath('data.value_minutes', '4.2500')
            ->assertJsonPath('data.is_active', true);

        $this->assertDatabaseHas('item_cost_effect_rules', [
            'id' => $rule->id,
            'code' => $rule->code,
            'name' => 'Nome substituído',
            'notes' => null,
            'effect_payload' => null,
            'value_minutes' => '4.2500',
            'catalog_item_id' => $scene['item']->id,
            'technical_sheet_version_id' => $scene['version']->id,
        ]);

        $audit = DB::table('audit_log')
            ->where('company_id', $scene['company']->id)
            ->where('entity', 'item_cost_rule')
            ->where('entity_id', $rule->id)
            ->where('action', 'item_cost_rule.updated')
            ->first();

        $this->assertNotNull($audit, 'A edição deve gerar auditoria pelo caminho HTTP.');
        $this->assertSame('anotação inicial', json_decode((string) $audit->before_json, true)['notes']);

        // Omissão dos imutáveis é aceita (o serviço repõe o valor do banco).
        $minimal = $body;
        unset($minimal['code'], $minimal['catalog_item_id'], $minimal['technical_sheet_version_id']);

        $this->costAsUser($scene['token'])
            ->putJson(self::ROUTE . '/' . $rule->id, $minimal)
            ->assertOk()
            ->assertJsonPath('data.code', $rule->code)
            ->assertJsonPath('data.catalog_item.id', (int) $scene['item']->id);

        // Divergência de imutável: camada 1, sem `code` de domínio.
        $secondItem = $this->costItem($scene['company']);
        $secondScene = $scene;
        $secondScene['item'] = $secondItem;
        $secondSheet = $this->costSheet($secondScene);

        $divergences = [
            'code' => 'OUTRA-REGRA',
            'catalog_item_id' => (int) $secondItem->id,
            'technical_sheet_version_id' => (int) $secondSheet['version']->id,
        ];

        foreach ($divergences as $field => $value) {
            $this->costAsUser($scene['token'])
                ->putJson(self::ROUTE . '/' . $rule->id, array_merge($body, [$field => $value]))
                ->assertUnprocessable()
                ->assertJsonStructure(['message', 'errors' => [$field]])
                ->assertJsonMissingPath('code');
        }

        $this->assertDatabaseHas('item_cost_effect_rules', [
            'id' => $rule->id,
            'code' => $rule->code,
            'name' => 'Nome substituído',
            'catalog_item_id' => $scene['item']->id,
            'technical_sheet_version_id' => $scene['version']->id,
        ]);
    }

    /**
     * `T-RL-13` — regra inexistente, de **outra empresa** ou já apagada
     * respondem o mesmo `404 configuration.rule_not_found` com a âncora `id`:
     * a resposta não serve para descobrir se o id existe em outro tenant (§8.6).
     */
    public function test_t_rl_13_put_returns_the_same_404_for_unknown_foreign_and_deleted_rule(): void
    {
        $scene = $this->ruleScene('404');
        $foreign = $this->ruleScene('404 Estrangeira');

        $foreignRule = $this->costRule($foreign, $foreign, [
            'code' => 'REGRA-ESTRANGEIRA-' . uniqid(),
            'precedence' => 7,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $foreign['stages'][0]->id,
            'value_minutes' => '1.0000',
        ]);

        $deletedRule = $this->costRule($scene, $scene, [
            'code' => 'REGRA-APAGADA-' . uniqid(),
            'precedence' => 9,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $scene['stages'][0]->id,
            'value_minutes' => '1.0000',
        ]);
        $deletedRule->delete();

        $body = [
            'catalog_item_id' => (int) $scene['item']->id,
            'technical_sheet_version_id' => (int) $scene['version']->id,
            'code' => 'REGRA-404-' . uniqid(),
            'name' => 'Tentativa de edição',
            'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $scene['stages'][0]->id,
            'value_minutes' => '1.0000',
            'precedence' => 11,
        ];

        $unknown = $this->costAsUser($scene['token'])
            ->putJson(self::ROUTE . '/987654', $body)
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::RULE_NOT_FOUND)
            ->assertJsonPath('message', 'Regra de custo não encontrada.')
            ->assertJsonStructure(['message', 'code', 'errors' => ['id']]);

        $fromOtherCompany = $this->costAsUser($scene['token'])
            ->putJson(self::ROUTE . '/' . $foreignRule->id, $body)
            ->assertNotFound();

        $alreadyDeleted = $this->costAsUser($scene['token'])
            ->putJson(self::ROUTE . '/' . $deletedRule->id, $body)
            ->assertNotFound();

        $this->assertSame(
            $unknown->json(),
            $fromOtherCompany->json(),
            'Regra de outra empresa precisa responder exatamente como regra inexistente.'
        );
        $this->assertSame(
            $unknown->json(),
            $alreadyDeleted->json(),
            'Regra apagada precisa responder exatamente como regra inexistente.'
        );

        $this->assertDatabaseHas('item_cost_effect_rules', [
            'id' => $foreignRule->id,
            'name' => 'Regra do cenário',
        ]);
        $this->assertSame(
            0,
            ItemCostEffectRule::query()->where('company_id', $scene['company']->id)->count(),
            'A empresa da requisição não pode ganhar linha alguma.'
        );
    }

    /**
     * `T-RL-14` (família `404`) — versão, material e recurso de **valor** são
     * referências: inexistente e de outra empresa produzem o **mesmo**
     * `404 configuration.reference_not_found`, com a âncora no campo e sem
     * devolver id nenhum (§8.6, `D-6`). O caso do material roda no `POST` **e**
     * no `PUT`, porque `D-6` vale nos dois caminhos.
     */
    public function test_t_rl_14_value_references_are_indistinguishable_unknown_or_foreign(): void
    {
        $scene = $this->ruleScene('Referência');
        $other = $this->costContext('Referência Estrangeira');
        $otherSheet = $this->costSheet($other);
        $link = $this->costMaterialLink($scene['stages'][0]);

        $cases = [
            'technical_sheet_version_id' => [
                (int) $otherSheet['version']->id,
                987654,
            ],
            'value_material_id' => [
                (int) $other['material']->id,
                987654,
            ],
            'value_resource_id' => [
                (int) $other['resource']->id,
                987654,
            ],
        ];

        $bodies = [
            'technical_sheet_version_id' => static fn (int $id): array => [
                'technical_sheet_version_id' => $id,
            ],
            'value_material_id' => static fn (int $id): array => [
                'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
                'target_stage_id' => null,
                'target_material_link_id' => (int) $link->id,
                'value_material_id' => $id,
            ],
            'value_resource_id' => static fn (int $id): array => [
                'effect_type' => CostRuleVocabulary::EFFECT_ADD_RESOURCE,
                'target_stage_id' => (int) $scene['stages'][0]->id,
                'value_resource_id' => $id,
            ],
        ];

        foreach ($cases as $field => [$foreignId, $missingId]) {
            $foreign = $this->costAsUser($scene['token'])
                ->postJson(self::ROUTE, $this->rulePayload($scene, $bodies[$field]($foreignId)))
                ->assertNotFound()
                ->assertJsonPath('code', ItemCostCodes::REFERENCE_NOT_FOUND)
                ->assertJsonPath('message', 'Referência não encontrada.')
                ->assertJsonStructure(['message', 'code', 'errors' => [$field]]);

            $missing = $this->costAsUser($scene['token'])
                ->postJson(self::ROUTE, $this->rulePayload($scene, $bodies[$field]($missingId)))
                ->assertNotFound();

            $this->assertSame(
                $foreign->json(),
                $missing->json(),
                "Referência {$field} de outra empresa precisa responder como inexistente."
            );
        }

        $created = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, $bodies['value_material_id']((int) $scene['materialAlt']->id)))
            ->assertCreated();

        $ruleId = (int) $created->json('data.id');

        // `PUT` parte da regra persistida: `code`, item e versão são imutáveis.
        $this->costAsUser($scene['token'])
            ->putJson(self::ROUTE . '/' . $ruleId, $this->rulePayload($scene, array_merge(
                ['code' => (string) $created->json('data.code')],
                $bodies['value_material_id']((int) $other['material']->id)
            )))
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::REFERENCE_NOT_FOUND)
            ->assertJsonStructure(['errors' => ['value_material_id']]);

        $this->assertSame(
            1,
            ItemCostEffectRule::query()->where('company_id', $scene['company']->id)->count(),
            'Nenhuma referência recusada pode ter gravado regra extra.'
        );
    }

    /**
     * `T-RL-14` (família `422`) — o **alvo** da regra é estrutural, não
     * referência de valor: etapa e vínculo de material têm de pertencer à
     * **versão pinada** da regra (`D-5`), e a recusa é
     * `422 configuration.rule_target_foreign`, nunca `404` — a família do código
     * é decisão de §5.6.6. Alvo inexistente e alvo de outra versão da **mesma**
     * empresa respondem o mesmo corpo. No `PUT`, trocar o alvo é recusado;
     * manter o alvo persistido não é reconferido (a regra continua editável
     * depois que a versão foi reescrita).
     */
    public function test_t_rl_14_structural_target_must_belong_to_the_rule_version(): void
    {
        $scene = $this->ruleScene('Alvo');

        $secondItem = $this->costItem($scene['company']);
        $secondScene = $scene;
        $secondScene['item'] = $secondItem;
        $secondSheet = $this->costSheet($secondScene);

        $foreignStage = $secondSheet['stages'][0];
        $foreignLink = $this->costMaterialLink($foreignStage);

        $foreign = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, ['target_stage_id' => (int) $foreignStage->id]))
            ->assertUnprocessable()
            ->assertJsonPath('code', ItemCostCodes::RULE_TARGET_FOREIGN)
            ->assertJsonPath('message', 'O alvo da regra não pertence à versão da ficha.')
            ->assertJsonStructure(['message', 'code', 'errors' => ['target_stage_id']]);

        $missing = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, ['target_stage_id' => 987654]))
            ->assertUnprocessable();

        $this->assertSame(
            $foreign->json(),
            $missing->json(),
            'Etapa de outra versão precisa responder como etapa inexistente.'
        );

        $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, [
                'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
                'target_stage_id' => null,
                'target_material_link_id' => (int) $foreignLink->id,
                'value_material_id' => (int) $scene['materialAlt']->id,
            ]))
            ->assertUnprocessable()
            ->assertJsonPath('code', ItemCostCodes::RULE_TARGET_FOREIGN)
            ->assertJsonStructure(['errors' => ['target_material_link_id']]);

        $ruleId = (int) $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene))
            ->assertCreated()
            ->json('data.id');

        $this->costAsUser($scene['token'])
            ->putJson(self::ROUTE . '/' . $ruleId, $this->rulePayload($scene, [
                'code' => (string) ItemCostEffectRule::query()->whereKey($ruleId)->value('code'),
                'target_stage_id' => (int) $foreignStage->id,
            ]))
            ->assertUnprocessable()
            ->assertJsonPath('code', ItemCostCodes::RULE_TARGET_FOREIGN)
            ->assertJsonStructure(['errors' => ['target_stage_id']]);

        $this->assertDatabaseHas('item_cost_effect_rules', [
            'id' => $ruleId,
            'target_stage_id' => $scene['stages'][0]->id,
        ]);
        $this->assertSame(
            1,
            ItemCostEffectRule::query()->where('company_id', $scene['company']->id)->count(),
            'A recusa de alvo não pode ter gravado regra extra.'
        );
    }

    /**
     * `T-RL-14` (família `404`, escopo) — o **item** de catálogo é a chave do
     * escopo da regra: inexistente e de outra empresa respondem o mesmo
     * `404 configuration.item_not_found`, antes de qualquer outra checagem
     * (§5.6.9, portão 1 do serviço).
     */
    public function test_store_returns_the_same_404_for_unknown_and_foreign_item(): void
    {
        $scene = $this->ruleScene('Item');
        $other = $this->costContext('Item Estrangeiro');

        $unknown = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, [
                'catalog_item_id' => 987654,
                'technical_sheet_version_id' => (int) $scene['version']->id,
            ]))
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::ITEM_NOT_FOUND)
            ->assertJsonPath('message', 'Item de catálogo não encontrado.')
            ->assertJsonStructure(['message', 'code', 'errors' => ['catalog_item_id']]);

        $foreign = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, [
                'catalog_item_id' => (int) $other['item']->id,
                'technical_sheet_version_id' => (int) $scene['version']->id,
            ]))
            ->assertNotFound();

        $this->assertSame(
            $unknown->json(),
            $foreign->json(),
            'Item de outra empresa precisa responder exatamente como item inexistente.'
        );

        $this->assertSame(
            0,
            ItemCostEffectRule::query()->where('company_id', $scene['company']->id)->count(),
            'Recusa de escopo não pode gravar regra.'
        );
    }

    /**
     * `T-RL-15` (matriz `R6.2` de §5.6.6) — o **insumo de valor** não precisa
     * pertencer à composição da versão; o que a escrita cobra dele é existir **na
     * empresa** (`D-6`).
     *
     * Os três efeitos são criados com insumo que a versão **não usa**: um material
     * que não está na etapa (`replace_material`), um recurso que não está na etapa
     * (`add_resource`) e um recurso que **não deveria** estar (`remove_resource`).
     * Nenhum pode ser recusado — recusar tornaria os três **incriáveis por HTTP**,
     * porque a razão de existir de cada um é mexer no que a composição ainda não
     * tem.
     *
     * “Não pertence” não é “não valida”, e a prova disso é o motor: a composição
     * efetiva recebe a substituição e o recurso extra, enquanto o `remove_resource`
     * do recurso **ausente** não entra no registro (`changed = false`) nem marca a
     * aplicação como destrutiva (§4.8) — é *no-op*, como §4.4 #7 manda. O `404` de
     * referência continua valendo nos dois caminhos: a matriz dispensa a
     * **composição**, nunca a pertença à empresa.
     */
    public function test_t_rl_15_value_inputs_are_not_required_to_belong_to_the_composition(): void
    {
        $scene = $this->ruleScene('Matriz');
        $stageId = (int) $scene['stages'][0]->id;
        $link = $this->costMaterialLink($scene['stages'][0]);

        // Insumos da **empresa** fora da composição: o material alternativo do
        // cenário e dois recursos que a etapa não usa.
        $freeResource = $this->costResource($scene['company'], 'REC-LIVRE-' . uniqid(), '90');
        $absentResource = $this->costResource($scene['company'], 'REC-FORA-' . uniqid(), '75');

        $replace = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, [
                'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
                'target_stage_id' => null,
                'target_material_link_id' => (int) $link->id,
                'value_material_id' => (int) $scene['materialAlt']->id,
                'value_minutes' => null,
                'precedence' => 1,
            ]))
            ->assertCreated()
            ->assertJsonPath('data.target_material_link_id', (int) $link->id)
            ->assertJsonPath('data.value_material_id', (int) $scene['materialAlt']->id);

        $add = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, [
                'effect_type' => CostRuleVocabulary::EFFECT_ADD_RESOURCE,
                'target_stage_id' => $stageId,
                'value_resource_id' => (int) $freeResource->id,
                'value_minutes' => null,
                'quantity' => '1.0000',
                'precedence' => 2,
            ]))
            ->assertCreated()
            ->assertJsonPath('data.value_resource_id', (int) $freeResource->id);

        $remove = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, [
                'effect_type' => CostRuleVocabulary::EFFECT_REMOVE_RESOURCE,
                'target_stage_id' => $stageId,
                'value_resource_id' => (int) $absentResource->id,
                'value_minutes' => null,
                'precedence' => 3,
            ]))
            ->assertCreated()
            ->assertJsonPath('data.value_resource_id', (int) $absentResource->id);

        // `D-6` nos dois caminhos: insumo de outra empresa responde exatamente
        // como insumo inexistente, inclusive nos efeitos que dispensam o vínculo.
        $foreign = $this->costContext('Matriz Estrangeira');

        $references = [
            'value_material_id' => [
                'id' => (int) $foreign['material']->id,
                'body' => [
                    'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
                    'target_stage_id' => null,
                    'target_material_link_id' => (int) $link->id,
                    'value_minutes' => null,
                    'precedence' => 4,
                ],
            ],
            'value_resource_id' => [
                'id' => (int) $foreign['resource']->id,
                'body' => [
                    'effect_type' => CostRuleVocabulary::EFFECT_REMOVE_RESOURCE,
                    'target_stage_id' => $stageId,
                    'value_minutes' => null,
                    'precedence' => 4,
                ],
            ],
        ];

        foreach ($references as $field => $case) {
            $foreignResponse = $this->costAsUser($scene['token'])
                ->postJson(self::ROUTE, $this->rulePayload($scene, $case['body'] + [$field => $case['id']]))
                ->assertNotFound()
                ->assertJsonPath('code', ItemCostCodes::REFERENCE_NOT_FOUND)
                ->assertJsonStructure(['message', 'code', 'errors' => [$field]]);

            $missing = $this->costAsUser($scene['token'])
                ->postJson(self::ROUTE, $this->rulePayload($scene, $case['body'] + [$field => 987654]))
                ->assertNotFound();

            $this->assertSame(
                $foreignResponse->json(),
                $missing->json(),
                "Insumo {$field} de outra empresa precisa responder como inexistente."
            );
        }

        $applied = $this->ruleAppliedComposition($scene);

        $this->assertTrue(
            $applied->hasAppliedRules(),
            'Insumo fora da composição continua aplicável: a matriz dispensa o vínculo, não o efeito.'
        );
        $this->assertSame(
            [(string) $replace->json('data.code'), (string) $add->json('data.code')],
            $applied->ruleCodes(),
            'Só os efeitos que mudaram a composição entram no registro (§4.11).'
        );
        $this->assertNotContains(
            (string) $remove->json('data.code'),
            $applied->ruleCodes(),
            'Remover recurso que a etapa não tem é no-op: a regra não entra no registro.'
        );
        $this->assertFalse($applied->isDestructive(), 'No-op não é efeito destrutivo (§4.8).');
        $this->assertSame(
            [(int) $scene['resource']->id, (int) $freeResource->id],
            $this->ruleResourceIds($applied->composition),
            'A composição efetiva recebe o recurso que a versão ainda não usava.'
        );
    }

    /**
     * `T-RL-16` (`A-1` / `P-B1-17(b)`) — `remove_resource` **sem**
     * `value_resource_id` é recusado na escrita, como a avaliação já recusava.
     *
     * O efeito retira **um** recurso da etapa: o alvo diz de onde ele sai, mas
     * quem diz **qual** sai é o valor. Sem ele a regra nasce impossível de
     * calcular — `ItemCostEffectApplier::removeResource()` responde `422` (`A-1`).
     * A recusa usa o código de §11.1 já existente
     * (`configuration.rule_effect_unsupported`, com o motivo no rótulo): §8.2
     * fecha o catálogo e um `code` novo para “valor faltando” quebraria o envelope.
     *
     * Cobre o `POST` (valor nulo **e** chave omitida — `D-3`), o `PUT` (a regra
     * persistida fica intacta) e o caminho válido, que precisa continuar
     * avaliável: a correção exige o valor, não fecha o efeito. A última asserção
     * prova que escrita e leitura falam da **mesma** falta, com uma regra gravada
     * fora do cadastro (dado legado).
     */
    public function test_t_rl_16_remove_resource_requires_the_resource_on_write(): void
    {
        $scene = $this->ruleScene('Recurso');
        $stageId = (int) $scene['stages'][0]->id;
        $code = 'REGRA-RR-' . strtoupper(uniqid());

        $body = [
            'effect_type' => CostRuleVocabulary::EFFECT_REMOVE_RESOURCE,
            'target_stage_id' => $stageId,
            'value_minutes' => null,
            'value_resource_id' => null,
        ];

        $refused = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, $body + ['code' => $code]))
            ->assertUnprocessable()
            ->assertJsonPath('code', ItemCostCodes::RULE_EFFECT_UNSUPPORTED)
            ->assertJsonPath('message', 'Efeito de custo não suportado: remove_resource (falta value_resource_id).')
            ->assertJsonStructure(['message', 'code', 'errors' => ['value_resource_id']]);

        // `D-3`: chave omitida e chave nula são a mesma afirmação — mesma recusa,
        // mesmo corpo. Se divergissem, o cliente teria duas mensagens para o mesmo
        // defeito (§8.1).
        $omittedPayload = $this->rulePayload($scene, $body + ['code' => $code]);
        unset($omittedPayload['value_resource_id']);

        $omitted = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $omittedPayload)
            ->assertUnprocessable();

        $this->assertSame(
            $refused->json(),
            $omitted->json(),
            'Valor omitido e valor nulo precisam produzir a mesma recusa (D-3).'
        );

        $this->assertDatabaseMissing('item_cost_effect_rules', [
            'company_id' => (int) $scene['company']->id,
            'code' => $code,
        ]);
        $this->assertSame(
            0,
            ItemCostEffectRule::query()
                ->where('company_id', (int) $scene['company']->id)
                ->where('effect_type', CostRuleVocabulary::EFFECT_REMOVE_RESOURCE)
                ->count(),
            'Recusa de valor não pode ter gravado regra.'
        );

        // `PUT`: a mesma troca de efeito sem o valor é recusada e o corpo
        // persistido continua o que era — a substituição integral (§5.6.3) só
        // acontece depois da validação.
        $ruleId = (int) $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene))
            ->assertCreated()
            ->json('data.id');

        $storedCode = (string) ItemCostEffectRule::query()->whereKey($ruleId)->value('code');

        $this->costAsUser($scene['token'])
            ->putJson(self::ROUTE . '/' . $ruleId, $this->rulePayload($scene, $body + ['code' => $storedCode]))
            ->assertUnprocessable()
            ->assertJsonPath('code', ItemCostCodes::RULE_EFFECT_UNSUPPORTED)
            ->assertJsonStructure(['errors' => ['value_resource_id']]);

        $this->assertDatabaseHas('item_cost_effect_rules', [
            'id' => $ruleId,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'value_resource_id' => null,
        ]);

        // O caminho válido não foi fechado: com o valor, o efeito é criado e
        // aplicado — é isso que `A-1` preserva.
        $valid = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, [
                'effect_type' => CostRuleVocabulary::EFFECT_REMOVE_RESOURCE,
                'target_stage_id' => $stageId,
                'value_resource_id' => (int) $scene['resource']->id,
                'value_minutes' => null,
                'precedence' => 2,
            ]))
            ->assertCreated()
            ->assertJsonPath('data.value_resource_id', (int) $scene['resource']->id);

        $applied = $this->ruleAppliedComposition($scene);

        $this->assertContains(
            (string) $valid->json('data.code'),
            $applied->ruleCodes(),
            'A regra válida continua avaliável depois da correção.'
        );
        $this->assertSame(
            [],
            $this->ruleResourceIds($applied->composition),
            'A regra válida retira o recurso da etapa.'
        );
        $this->assertTrue($applied->isDestructive(), 'Remover de fato é efeito destrutivo (§4.8).');

        // A rede de segurança da leitura continua onde sempre esteve: uma regra
        // **legada** (gravada fora do cadastro) sem `value_resource_id` é recusada
        // pelo motor com o mesmo código. A escrita passa a recusar a mesma falta
        // antes dela — é o que fecha `A-1`, e o que esta asserção prova.
        ItemCostEffectRule::create([
            'company_id' => (int) $scene['company']->id,
            'catalog_item_id' => (int) $scene['item']->id,
            'technical_sheet_version_id' => (int) $scene['version']->id,
            'code' => 'LEGADO-RR-' . strtoupper(uniqid()),
            'name' => 'Regra legada sem recurso',
            'is_active' => true,
            'precedence' => 9,
            'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
            'effect_type' => CostRuleVocabulary::EFFECT_REMOVE_RESOURCE,
            'target_stage_id' => $stageId,
            'value_resource_id' => null,
        ]);

        try {
            $this->ruleAppliedComposition($scene);
            $this->fail('Regra sem value_resource_id precisa ser recusada pela avaliação.');
        } catch (ItemConfigurationException $exception) {
            $this->assertSame(ItemCostCodes::RULE_EFFECT_UNSUPPORTED, $exception->itemCostCode());
            $this->assertSame('effect_type', $exception->field());
            $this->assertSame(
                'Efeito de custo não suportado: remove_resource (sem value_resource_id).',
                $exception->getMessage()
            );
        }
    }

    /**
     * `T-RL-26` (`T10-P02`) — `consumption_source = area` **exige** `value_quantity`.
     *
     * O defeito fechado aqui é o simétrico do `A-1`: o motor
     * (`ItemCostEffectApplier::setMaterialConsumption()`) multiplica o consumo
     * **por m²** declarado pela área da configuração e recusa a regra sem ele
     * (`422 configuration.rule_effect_unsupported`), mas o cadastro aceitava a
     * ausência — a regra nascia com `201` e só falhava na prévia (`T10-P02`).
     *
     * A recusa é de **forma** (camada 1): o efeito é suportado e o catálogo de
     * códigos é fechado (§8.2), então a resposta traz `message` pt-BR e
     * `errors.value_quantity` **sem** `code` — como a faixa de `precedence`.
     *
     * O ramo `fixed` **não** muda: sem quantidade continua
     * `422 rule_effect_unsupported` (com `code`, como em `T-RL-16`), e a regra
     * `fixed` válida continua `201`.
     */
    public function test_t_rl_26_area_consumption_requires_value_quantity(): void
    {
        $scene = $this->ruleScene('Consumo por área');
        $link = $this->costMaterialLink($scene['stages'][0]);

        $body = static fn (mixed $quantity): array => [
            'effect_type' => CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION,
            'target_stage_id' => null,
            'target_material_link_id' => (int) $link->id,
            'consumption_source' => CostRuleVocabulary::CONSUMPTION_AREA,
            'value_minutes' => null,
            'value_quantity' => $quantity,
        ];

        $refused = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, $body(null)))
            ->assertUnprocessable()
            ->assertJsonPath('message', CostRuleValidator::AREA_CONSUMPTION_REQUIRED)
            ->assertJsonPath('errors.value_quantity.0', CostRuleValidator::AREA_CONSUMPTION_REQUIRED)
            ->assertJsonMissingPath('code');

        // `D-3`: chave omitida e chave nula são a mesma afirmação.
        $omitted = $this->rulePayload($scene, $body(null));
        unset($omitted['value_quantity']);

        $this->assertSame(
            $refused->json(),
            $this->costAsUser($scene['token'])->postJson(self::ROUTE, $omitted)->assertUnprocessable()->json(),
            'Chave omitida e chave nula precisam produzir a mesma recusa (D-3).'
        );

        // Zero e negativo passam a camada 1 (`DECIMAL_12_4` aceita sinal) e caem
        // na mesma exigência: o consumo por m² tem de ser **positivo**.
        foreach (['0', '0.0000', '-1'] as $invalid) {
            $this->costAsUser($scene['token'])
                ->postJson(self::ROUTE, $this->rulePayload($scene, $body($invalid)))
                ->assertUnprocessable()
                ->assertJsonPath('errors.value_quantity.0', CostRuleValidator::AREA_CONSUMPTION_REQUIRED);
        }

        $this->assertSame(
            0,
            ItemCostEffectRule::query()
                ->where('company_id', (int) $scene['company']->id)
                ->where('consumption_source', CostRuleVocabulary::CONSUMPTION_AREA)
                ->count(),
            'Recusa de consumo por m² não pode ter gravado regra.'
        );

        // O caminho válido não foi fechado: com o consumo por m² a regra nasce
        // `201` e a **prévia calcula** com ela — 0,4500 m² × 2,5 = 1,1250 folha
        // por peça (mesmos números de `T-PV-06`).
        $configuration = $this->costConfiguration($scene, '0.9000', '0.5000');

        $this->costGrant($scene['company'], $scene['group'], ['view' => true, 'update' => true]);

        $created = $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, $body('2.5000')))
            ->assertCreated()
            ->assertJsonPath('data.effect_type', CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION)
            ->assertJsonPath('data.consumption_source', CostRuleVocabulary::CONSUMPTION_AREA)
            ->assertJsonPath('data.value_quantity', '2.5000');

        $preview = $this->costAsUser($scene['token'])
            ->postJson(
                '/api/v1/commercial/configurations/' . (int) $configuration->id . '/preview',
                ['quantity' => '100']
            )
            ->assertOk();

        $this->assertSame('0.4500', $preview->json('data.composition.measures.area_m2'));
        $this->assertSame('1.1250', $preview->json('data.result.stages.0.materials.0.declared_quantity'));
        $this->assertSame('10580.6250', $preview->json('data.result.totals.materials'));
        $this->assertSame('130.0000', $preview->json('data.result.totals.time'));
        $this->assertSame('20.0000', $preview->json('data.result.totals.setup'));
        $this->assertSame('10730.6250', $preview->json('data.result.totals.total'));
        $this->assertSame(
            [(string) $created->json('data.code')],
            array_column((array) $preview->json('data.composition.applied_rules'), 'code'),
            'A regra criada pelo HTTP é a que a prévia aplica.'
        );

        // `fixed` inalterado, sem e com quantidade.
        $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, array_merge($body(null), [
                'consumption_source' => CostRuleVocabulary::CONSUMPTION_FIXED,
                'precedence' => 2,
            ])))
            ->assertUnprocessable()
            ->assertJsonPath('code', ItemCostCodes::RULE_EFFECT_UNSUPPORTED)
            ->assertJsonPath(
                'message',
                'Efeito de custo não suportado: set_material_consumption (falta value_quantity).'
            );

        $this->costAsUser($scene['token'])
            ->postJson(self::ROUTE, $this->rulePayload($scene, array_merge($body('4.0000'), [
                'consumption_source' => CostRuleVocabulary::CONSUMPTION_FIXED,
                'precedence' => 3,
            ])))
            ->assertCreated()
            ->assertJsonPath('data.consumption_source', CostRuleVocabulary::CONSUMPTION_FIXED)
            ->assertJsonPath('data.value_quantity', '4.0000');
    }

    // ---------------------------------------------------------------------
    // Cenário e payload
    // ---------------------------------------------------------------------

    /**
     * Cenário completo do caminho HTTP: empresa, ator com token de login real,
     * item, ficha com versão ativa, insumos e concessão **explícita** de
     * `commercial.cost_rules`.
     *
     * A concessão não vem por herança do módulo-pai (F3-SC-R06) e a linha é
     * criada com os quatro flags declarados: se `module.permission` negar, a
     * negação é do escopo da regra, não do fallback do módulo Comercial.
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
     * A reposição é feita chave a chave (e não com `array_merge`) para que um
     * `null` explícito sobreviva — em `D-3` “nulo” é uma afirmação, não omissão.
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
            'name' => 'Regra do cenário ' . uniqid(),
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
     * Vai por model porque a característica é do catálogo (GRAF-COM-02) e aqui
     * ela só existe para dar suporte à condição `attribute_option_in` (`D-4`).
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
     * Composição **efetiva** do cenário: projeção da versão + aplicação das
     * regras, exatamente o passo que o cálculo usa.
     *
     * Vai até `CompositionAssembler::applyCostRules()` — e não pelo cálculo
     * inteiro — porque o que se prova aqui é a **composição transformada**; a
     * aritmética tem prova própria (`T-EQ` do F1) e não deve decidir se a regra
     * foi aplicada. É o mesmo caminho de `ItemCostRuleEvaluationTest::evaluate()`,
     * com a versão carregada pelas relações oficiais (`findVersion`), que é o
     * insumo do projector.
     */
    private function ruleAppliedComposition(array $scene): AppliedCostComposition
    {
        $version = $this->costSheetService()->findVersion(
            (int) $scene['company']->id,
            (int) $scene['sheet']->id,
            (int) $scene['version']->id
        );

        $composition = $this->app->make(TechnicalSheetCostCompositionProjector::class)->project($version);

        return $this->app->make(CompositionAssembler::class)->applyCostRules(
            (int) $scene['company']->id,
            (int) $scene['item']->id,
            (int) $scene['version']->id,
            $composition
        );
    }

    /**
     * Ids de recurso da etapa indicada da composição — leitura pura, sem cálculo.
     *
     * @return array<int, int>
     */
    private function ruleResourceIds(TechnicalSheetCostComposition $composition, int $stageIndex = 0): array
    {
        return array_map(
            static fn (CompositionResourceLink $link): int => (int) $link->productiveResourceId,
            $composition->stages[$stageIndex]->resources
        );
    }
}
