<?php

namespace Tests\Feature;

use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\ItemCostEffectRuleOption;
use App\Modules\Commercial\Models\QuoteItemConfigurationChoice;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Tests\Support\BuildsItemCostFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-CORR-01 /D — resposta controlada ao remover opção do
 * catálogo que ainda está em uso (`DD-01`, pendência `F2-P07`).
 *
 * As duas tabelas que apontam para `catalog_attribute_options` declaram a FK
 * como `restrictOnDelete` (`quote_item_configuration_choices`, FK-09;
 * `item_cost_effect_rule_options`, FK-23). Sem a guarda, remover uma opção em
 * uso faz o banco recusar o `DELETE` no fim da transação: o cliente recebe
 * `500` com `SQLSTATE` e nenhuma frase diz **o que** está usando a opção.
 *
 * Caminho exercitado é o de produção — login real, token Sanctum,
 * `company.context`, `module.permission:commercial.catalog`,
 * `UpdateCatalogItem` e `CatalogItemService`, com a guarda rodando **antes** do
 * `DELETE` e **dentro** de `DB::transaction` (`CatalogItemService:153`). Por
 * isso os casos abaixo olham o estado persistido, não só o status HTTP: a
 * recusa não pode deixar escrita parcial (`syncAttributes` grava a
 * característica e sincroniza as opções antes de calcular o que sai).
 *
 * ## Matriz
 *
 * | Caso | Cenário |
 * | --- | --- |
 * | `T-DD-01` | opção referenciada por escolha de configuração → `422`, opção preservada |
 * | `T-DD-02` | opção referenciada por conjunto de regra de custo → `422`, opção preservada |
 * | `T-DD-03` | as duas referências → a frase soma as **duas** contagens |
 * | `T-DD-04` | opção **livre** é removida (`200`) e o resto do item fica intacto |
 * | `T-DD-05` | remover a **característica** inteira também é recusado enquanto houver opção em uso |
 * | `T-DD-06` | a contagem é por empresa: referência de outra empresa não bloqueia a minha |
 *
 * A expectativa de cada frase é escrita à mão a partir de
 * `CatalogItemService::optionInUseMessage` (§DD-01), não derivada do código
 * sob teste.
 */
class CatalogOptionReferenceGuardTest extends TestCase
{
    use BuildsItemCostFixtures;
    use DatabaseTransactions;

    /** Rota de §4 do GRAF-COM-02. */
    private const ITEMS = '/api/v1/catalog/items';

    /**
     * `T-DD-01` — escolha de configuração de item bloqueia a remoção.
     *
     * É o caso mais frequente em operação: o item já foi configurado para uma
     * proposta e alguém edita o catálogo. A frase precisa dizer **o que** está
     * usando a opção, senão o `422` não é acionável.
     */
    public function test_t_dd_01_option_used_by_configuration_choice_is_not_removed(): void
    {
        $scene = $this->guardScene('Escolha de configuração');
        $this->choiceReference($scene, (int) $scene['options']['Brilho']);

        $response = $this->catalogAsUser($scene)
            ->putJson(self::ITEMS . '/' . (int) $scene['item']->id, $this->itemPayload($scene, ['Fosco']));

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['attributes']);

        $message = (string) $response->json('errors.attributes.0');

        $this->assertSame(
            'Não é possível remover esta opção: ela está em uso por 1 item de proposta configurado. '
            . 'Mantenha a opção ou desvincule-a antes de salvar.',
            $message
        );
        $this->assertStringNotContainsString('SQLSTATE', (string) $response->getContent(), 'Nenhum vazamento de banco.');

        // Nada saiu do lugar: a opção continua lá e o item segue com duas.
        $this->assertDatabaseHas('catalog_attribute_options', [
            'id' => (int) $scene['options']['Brilho'],
            'catalog_item_attribute_id' => (int) $scene['attribute']->id,
        ]);
        $this->assertSame(2, $this->optionCount($scene), 'A opção recusada continua no item.');
        $this->assertSame(0, $this->auditCount($scene), 'Recusa não audita `catalog_item.updated`.');
    }

    /**
     * `T-DD-02` — conjunto de regra de custo bloqueia a remoção.
     *
     * Para a FK as duas referências são a mesma recusa; para quem opera, não
     * são. Sem este caso, um `422` que dissesse sempre "item de proposta"
     * passaria — e mandaria o gestor procurar no lugar errado.
     */
    public function test_t_dd_02_option_used_by_cost_rule_set_is_not_removed(): void
    {
        $scene = $this->guardScene('Conjunto de regra');
        $this->ruleReference($scene, (int) $scene['options']['Fosco']);

        $response = $this->catalogAsUser($scene)
            ->putJson(self::ITEMS . '/' . (int) $scene['item']->id, $this->itemPayload($scene, ['Brilho']));

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['attributes']);

        $this->assertSame(
            'Não é possível remover esta opção: ela está em uso por 1 regra de custo. '
            . 'Mantenha a opção ou desvincule-a antes de salvar.',
            (string) $response->json('errors.attributes.0')
        );

        $this->assertDatabaseHas('catalog_attribute_options', [
            'id' => (int) $scene['options']['Fosco'],
            'catalog_item_attribute_id' => (int) $scene['attribute']->id,
        ]);
        $this->assertSame(2, $this->optionCount($scene), 'A opção recusada continua no item.');
        $this->assertSame(0, $this->auditCount($scene));
    }

    /**
     * `T-DD-03` — duas fontes de referência, uma frase: as contagens somam.
     *
     * A frase é montada por partes; com uma referência só, uma composição
     * errada (que sobrescrevesse a primeira em vez de somar) passaria
     * despercebida. Aqui a opção é usada por duas configurações **e** por uma
     * regra, e a frase precisa trazer as duas contagens na ordem do serviço.
     */
    public function test_t_dd_03_message_reports_both_counts(): void
    {
        $scene = $this->guardScene('Duas referências');
        $optionId = (int) $scene['options']['Brilho'];

        $this->choiceReference($scene, $optionId);
        $this->choiceReference($scene, $optionId, 'Segunda configuração');
        $this->ruleReference($scene, $optionId);

        $response = $this->catalogAsUser($scene)
            ->putJson(self::ITEMS . '/' . (int) $scene['item']->id, $this->itemPayload($scene, ['Fosco']));

        $response->assertStatus(422);

        $this->assertSame(
            'Não é possível remover esta opção: ela está em uso por 2 itens de proposta configurados '
            . 'e por 1 regra de custo. Mantenha a opção ou desvincule-a antes de salvar.',
            (string) $response->json('errors.attributes.0'),
            'As duas partes são somadas, no plural correto.'
        );

        // Duas configurações distintas: o `unique` da escolha é por configuração.
        $this->assertSame(2, QuoteItemConfigurationChoice::query()
            ->where('company_id', (int) $scene['company']->id)
            ->where('catalog_attribute_option_id', $optionId)
            ->count());
    }

    /**
     * `T-DD-04` — opção **livre** sai do item (`200`).
     *
     * Controle positivo da guarda: sem ele, um `422` incondicional passaria nos
     * três casos anteriores. A remoção também precisa preservar o resto do
     * item — a opção vizinha, a característica e uma única auditoria.
     */
    public function test_t_dd_04_unreferenced_option_is_removed(): void
    {
        $scene = $this->guardScene('Opção livre');

        $response = $this->catalogAsUser($scene)
            ->putJson(self::ITEMS . '/' . (int) $scene['item']->id, $this->itemPayload($scene, ['Fosco']));

        $response->assertOk()
            ->assertJsonPath('data.attributes.0.options.0.value', 'Fosco')
            ->assertJsonCount(1, 'data.attributes.0.options');

        $this->assertDatabaseMissing('catalog_attribute_options', ['id' => (int) $scene['options']['Brilho']]);
        $this->assertDatabaseHas('catalog_attribute_options', [
            'id' => (int) $scene['options']['Fosco'],
            'catalog_item_attribute_id' => (int) $scene['attribute']->id,
        ]);
        $this->assertDatabaseHas('catalog_item_attributes', ['id' => (int) $scene['attribute']->id]);
        $this->assertSame(1, $this->optionCount($scene));
        $this->assertSame(1, $this->auditCount($scene), 'A gravação bem-sucedida audita uma vez.');
    }

    /**
     * `T-DD-05` — remover a **característica** inteira também é recusado.
     *
     * As opções caem por `cascadeOnDelete`, então o efeito no banco é o mesmo da
     * FK-09/FK-23 — e, sem a guarda de atributo, o `500` reapareceria por um
     * caminho que o `PUT` de opções não cobre (o cliente nem envia as opções:
     * omite a característica).
     */
    public function test_t_dd_05_whole_attribute_removal_is_blocked_while_option_is_in_use(): void
    {
        $scene = $this->guardScene('Característica em uso');
        $this->choiceReference($scene, (int) $scene['options']['Brilho']);

        $response = $this->catalogAsUser($scene)
            ->putJson(self::ITEMS . '/' . (int) $scene['item']->id, $this->itemPayload($scene, null));

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['attributes']);

        $this->assertStringContainsString(
            'ela está em uso por 1 item de proposta configurado',
            (string) $response->json('errors.attributes.0')
        );

        // A característica e as duas opções continuam no item.
        $this->assertDatabaseHas('catalog_item_attributes', ['id' => (int) $scene['attribute']->id]);
        $this->assertSame(2, $this->optionCount($scene));
        $this->assertSame(0, $this->auditCount($scene));
    }

    /**
     * `T-DD-06` — a contagem é por empresa.
     *
     * As referências de outra empresa **não** podem bloquear a minha remoção
     * (o `where('company_id', ...)` da guarda é o que separa os dois casos);
     * e o `200` acima não é escrita entre empresas, porque a minha empresa
     * continua sem acesso ao item da outra (`404`).
     */
    public function test_t_dd_06_foreign_company_references_do_not_block_my_removal(): void
    {
        $mine = $this->guardScene('Empresa própria');
        $other = $this->guardScene('Empresa estranha');

        // A opção `Fosco` da outra empresa está em uso **lá**, com o mesmo valor.
        $this->choiceReference($other, (int) $other['options']['Fosco']);

        $this->catalogAsUser($mine)
            ->getJson(self::ITEMS . '/' . (int) $other['item']->id)
            ->assertNotFound();

        $this->catalogAsUser($mine)
            ->putJson(self::ITEMS . '/' . (int) $mine['item']->id, $this->itemPayload($mine, ['Brilho']))
            ->assertOk();

        $this->assertDatabaseMissing('catalog_attribute_options', ['id' => (int) $mine['options']['Fosco']]);
        $this->assertDatabaseHas('catalog_attribute_options', ['id' => (int) $other['options']['Fosco']]);
        $this->assertDatabaseHas('quote_item_configuration_choices', [
            'company_id' => (int) $other['company']->id,
            'catalog_attribute_option_id' => (int) $other['options']['Fosco'],
        ]);
    }

    // ---------------------------------------------------------------------
    // Cenário
    // ---------------------------------------------------------------------

    /**
     * Empresa, ator com o escopo do catálogo, item com duas opções e versão
     * **ativa** da ficha técnica (a regra de custo exige uma versão, e a
     * configuração que referencia a opção também).
     *
     * O item é criado pelo caminho de produção (`POST /catalog/items`): o id das
     * opções que a guarda protege só existe depois do cadastro real.
     *
     * @return array<string, mixed>
     */
    private function guardScene(string $label): array
    {
        $scene = $this->costContext($label);
        $scene['token'] = $this->catalogToken($scene);

        $itemId = (int) $this->catalogAsUser($scene)
            ->postJson(self::ITEMS, [
                'catalog_category_id' => (int) $scene['item']->catalog_category_id,
                'code' => 'CAT-' . uniqid(),
                'name' => 'Item ' . $label,
                'description' => 'Item do cenário de `DD-01`.',
                'modality' => 'customizable',
                'unit' => 'thousand',
                'status' => 'active',
                'notes' => 'Cenário de CatalogOptionReferenceGuardTest.',
                'attributes' => [
                    ['name' => 'Acabamento', 'is_required' => false, 'options' => ['Fosco', 'Brilho']],
                ],
            ])
            ->assertCreated()
            ->json('data.id');

        $scene['item'] = CatalogItem::query()->findOrFail($itemId);
        $scene['attribute'] = CatalogItemAttribute::query()
            ->where('catalog_item_id', $itemId)
            ->firstOrFail();
        $scene['options'] = $scene['attribute']->options()->pluck('id', 'value')->all();

        return array_merge($scene, $this->costSheet($scene));
    }

    /**
     * Payload de atualização do item.
     *
     * `$options === null` omite a característica por completo — é o caminho do
     * `T-DD-05` (remoção da característica inteira), onde o cliente não envia
     * opção alguma e mesmo assim o `DELETE` da característica arrastaria a
     * opção em uso por `cascadeOnDelete`.
     *
     * @param  array<int, string>|null  $options
     * @return array<string, mixed>
     */
    private function itemPayload(array $scene, ?array $options): array
    {
        $item = $scene['item'];

        $attributes = $options === null ? [] : [[
            'id' => (int) $scene['attribute']->id,
            'name' => (string) $scene['attribute']->name,
            'is_required' => (bool) $scene['attribute']->is_required,
            'options' => $options,
        ]];

        return [
            'catalog_category_id' => (int) $item->catalog_category_id,
            'code' => (string) $item->code,
            'name' => (string) $item->name,
            'description' => (string) $item->description,
            'modality' => (string) $item->modality,
            'unit' => (string) $item->unit,
            'status' => (string) $item->status,
            'notes' => $item->notes,
            'attributes' => $attributes,
        ];
    }

    /**
     * Configuração de item **referenciando** a opção.
     *
     * Gravada por `insert` cru de propósito: `ItemConfigurationService::create`
     * exige a escolha de todas as características obrigatórias e valida a
     * escala das medidas — contrato coberto por `ItemConfigurationHttpTest`.
     * Aqui a linha existe apenas como **referência** da FK-09, e cada chamada
     * cria uma configuração nova porque o `unique` da escolha é por
     * configuração.
     *
     * @param  array<string, mixed>  $scene
     */
    private function choiceReference(array $scene, int $optionId, string $label = 'Configuração'): void
    {
        $configurationId = (int) DB::table('quote_item_configurations')->insertGetId([
            'company_id' => (int) $scene['company']->id,
            'catalog_item_id' => (int) $scene['item']->id,
            'technical_sheet_version_id' => (int) $scene['version']->id,
            'status' => 'draft',
            'linked_to_quote_item' => false,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        QuoteItemConfigurationChoice::create([
            'company_id' => (int) $scene['company']->id,
            'quote_item_configuration_id' => $configurationId,
            'catalog_item_attribute_id' => (int) $scene['attribute']->id,
            'catalog_attribute_option_id' => $optionId,
            'value_text' => $label,
        ]);
    }

    /**
     * Conjunto de apoio de `attribute_option_in` referenciando a opção (FK-23).
     *
     * A regra pai nasce pelo helper da F5 (Eloquent), porque não existe serviço
     * de escrita de regra em L2 — o conjunto é o que importa para a guarda.
     *
     * @param  array<string, mixed>  $scene
     */
    private function ruleReference(array $scene, int $optionId): void
    {
        $rule = $this->costRule($scene, $scene, [
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
            // Efeito mínimo coerente: o cenário prova a referência da opção,
            // não o efeito (que é objeto de `ItemCostRuleEvaluationTest`).
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $scene['stages'][0]->id,
            'value_minutes' => '1',
        ]);

        ItemCostEffectRuleOption::create([
            'company_id' => (int) $scene['company']->id,
            'item_cost_effect_rule_id' => (int) $rule->id,
            'catalog_attribute_option_id' => $optionId,
        ]);
    }

    /**
     * Escopo de permissão do catálogo (`commercial.catalog` para os itens,
     * `commercial.categories` para a categoria do cenário) e o token do ator.
     *
     * Mesmo padrão de `BuildsItemCostFixtures::costGrant`: a linha é sempre
     * criada, com os flags explícitos, para o teste não depender da herança do
     * módulo-pai (F3-SC-R06).
     *
     * @param  array<string, mixed>  $scene
     */
    private function catalogToken(array $scene): string
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'commercial'],
            ['name' => 'Comercial', 'is_active' => true, 'order' => 2]
        );

        $modules = [
            ['commercial.catalog', 'Catálogo', '/catalogo', 2],
            ['commercial.categories', 'Categorias', null, 3],
        ];

        foreach ($modules as [$slug, $name, $route, $order]) {
            $module = Module::query()->firstOrCreate(
                ['slug' => $slug],
                [
                    'name' => $name,
                    'parent_id' => $parent->id,
                    'route' => $route,
                    'is_active' => true,
                    'order' => $order,
                ]
            );

            $module->forceFill(['parent_id' => $parent->id, 'is_active' => true])->save();

            GroupModulePermission::query()->firstOrCreate(
                [
                    'company_id' => (int) $scene['company']->id,
                    'group_id' => (int) $scene['group']->id,
                    'module_id' => (int) $module->id,
                ],
                [
                    'can_view' => true,
                    'can_create' => true,
                    'can_update' => true,
                    'can_delete' => false,
                ]
            );
        }

        return $this->costLogin($scene['user'], $scene['company']);
    }

    /** @param array<string, mixed> $scene */
    private function catalogAsUser(array $scene): static
    {
        return $this->costAsUser((string) $scene['token']);
    }

    /** Opções que restaram na característica do cenário. */
    private function optionCount(array $scene): int
    {
        return CatalogAttributeOption::query()
            ->where('catalog_item_attribute_id', (int) $scene['attribute']->id)
            ->count();
    }

    /**
     * Trilhas de auditoria da **atualização** do item do cenário.
     *
     * `audit_log` (singular) é o nome da tabela do núcleo; a leitura é por
     * `DB` porque o módulo de auditoria expõe serviço de escrita, não model.
     */
    private function auditCount(array $scene): int
    {
        return DB::table('audit_log')
            ->where('company_id', (int) $scene['company']->id)
            ->where('action', 'catalog_item.updated')
            ->where('entity_id', (int) $scene['item']->id)
            ->count();
    }
}
