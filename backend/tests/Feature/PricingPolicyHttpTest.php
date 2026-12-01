<?php

namespace Tests\Feature;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\PricingPolicy;
use App\Modules\Commercial\Models\PricingPolicyItemMarkup;
use App\Modules\Commercial\Models\PricingPolicyVersion;
use App\Modules\Commercial\Support\Pricing\PricingCodes;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Services\Audit\AuditLogService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\Support\BuildsPricingFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R7 §5.7 — superfície HTTP da política de
 * precificação (`CB1-E12`…`CB1-E16`, entregável **F6-B**).
 *
 * O teste é **de transporte e de contrato**, não de mecanismo: a conta do preço
 * já é provada por `PricingEngineTest` (`T-PZ-01`…`T-PZ-09`) e a
 * canonicalização por `PricingHasher`. Aqui o caminho é o **de produção** —
 * login real, token Sanctum, `company.context`,
 * `module.permission:commercial.pricing_policies,{view|create|update}`,
 * `*Request` (camada 1), `PricingPolicyController`, `PricingPolicyService`
 * (camada 2), `PricingPolicyPresenter` — e o que se verifica é só o que existe
 * nele.
 *
 * ## Matriz coberta (§5.7, linha a linha)
 *
 * | Regra de §5.7 | Caso |
 * | --- | --- |
 * | `CB1-E12` — capacidades, `delete` sempre falso | `test_cb1_e12_capacidades_com_delete_sempre_falso` |
 * | `CB1-E13` — lista da empresa + última versão | `test_cb1_e13_...` |
 * | `CB1-E14` — cabeçalho + todas as versões + `?version=` | `test_cb1_e14_...` |
 * | `CB1-E15` — política **e** versão 1 na mesma transação | `test_cb1_e15_...` |
 * | `CB1-E16` — nova versão imutável, número do servidor | `test_cb1_e16_...` |
 * | Payload com whitelist fechada | `test_escrita_recusa_chaves_de_contexto_e_desconhecidas` |
 * | Markup negativo/escala excedida, nunca arredondado | `test_escrita_recusa_markup_invalido_sem_politica_orfa` |
 * | Item inexistente **ou** de outra empresa ⇒ mesma resposta | `test_escrita_nao_distingue_item_inexistente_de_item_alheio` |
 * | Item repetido ⇒ mesmo código | `test_escrita_recusa_item_repetido` |
 * | Auditoria obrigatória: sem registro não comita | `test_auditoria_obrigatoria_desfaz_a_escrita_inteira` |
 * | O que **não** existe: `PUT`/`PATCH`/`DELETE`, rota de ativar | `test_superficie_nao_tem_rota_de_edicao_nem_de_ativacao` |
 * | Isolamento (`404` idêntico) e `403` sem permissão | nos casos de leitura e escrita |
 *
 * ## Cenário
 *
 * O caminho é o **oficial** de `BuildsPricingFixtures` (`costContext`: empresa,
 * grupo, usuário com `user_company_access`, itens de catálogo) e o ator recebe
 * concessão **explícita** no escopo `commercial.pricing_policies` — nunca por
 * herança do módulo-pai (F3-SC-R06). Nenhum literal de markup é derivado do
 * código sob teste: os valores são escritos no teste e o `policy_hash` é
 * conferido contra o **JSON canônico digitado à mão**, não contra o hasher.
 */
class PricingPolicyHttpTest extends TestCase
{
    use BuildsPricingFixtures;
    use DatabaseTransactions;

    /** Prefixo das cinco rotas de §5.7. */
    private const ROUTE = '/api/v1/commercial/pricing-policies';

    /** Escopo provisionado pela migration **M-C** (F6-B). */
    private const MODULE_SLUG = 'commercial.pricing_policies';

    // ------------------------------------------------------------------
    // Cenário e transporte
    // ------------------------------------------------------------------

    /**
     * Empresa, grupo, usuário e itens do cenário, mais o token do ator.
     *
     * @param  array{view?: bool, create?: bool, update?: bool, delete?: bool}  $abilities
     * @return array<string, mixed>
     */
    private function policyScene(string $label, array $abilities = []): array
    {
        $context = $this->costContext($label);
        $context['itemTwo'] = $this->costItem($context['company']);
        $context['token'] = $this->policyToken($context, $abilities + [
            'view' => true,
            'create' => true,
            'update' => true,
        ]);

        return $context;
    }

    /**
     * Concessão **explícita** no escopo e token de login real.
     *
     * A linha de `group_module_permissions` é sempre criada, inclusive com
     * `view = false`: a negação fica explícita no módulo e o teste não depende
     * do fallback de herança do pai (F3-SC-R06).
     *
     * @param  array<string, mixed>  $context
     * @param  array{view?: bool, create?: bool, update?: bool, delete?: bool}  $abilities
     */
    private function policyToken(array $context, array $abilities): string
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'commercial'],
            ['name' => 'Comercial', 'is_active' => true, 'order' => 3]
        );

        $module = Module::query()->firstOrCreate(
            ['slug' => self::MODULE_SLUG],
            [
                'name' => 'Políticas de precificação',
                'parent_id' => $parent->id,
                'level' => 3,
                'is_permissionable' => true,
                'route' => null,
                'is_active' => true,
                'order' => 6,
            ]
        );

        // A M-C já provisiona o escopo no banco de testes; o `forceFill` garante
        // a hierarquia mesmo em base migrada antes dela.
        $module->forceFill([
            'parent_id' => $parent->id,
            'level' => 3,
            'is_permissionable' => true,
            'is_active' => true,
        ])->save();

        GroupModulePermission::query()->create([
            'company_id' => (int) $context['company']->id,
            'group_id' => (int) $context['group']->id,
            'module_id' => (int) $module->id,
            'can_view' => (bool) ($abilities['view'] ?? false),
            'can_create' => (bool) ($abilities['create'] ?? false),
            'can_update' => (bool) ($abilities['update'] ?? false),
            'can_delete' => (bool) ($abilities['delete'] ?? false),
        ]);

        return $this->costLogin($context['user'], $context['company']);
    }

    /**
     * Requisição como o ator do token.
     *
     * `forgetGuards()` é obrigatório: sem ele o `RequestGuard` guarda o usuário
     * da requisição anterior e a troca de ator (`403`, `404` de outra empresa)
     * é mascarada.
     */
    private function asActor(string $token): self
    {
        Auth::forgetGuards();

        return $this->withHeader('Authorization', 'Bearer ' . $token);
    }

    /**
     * Corpo de versão de §5.7 — os valores são **escritos aqui**, não derivados
     * do código sob teste.
     *
     * @param  array<string, mixed>  $context
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function versionPayload(array $context, array $overrides = []): array
    {
        return array_merge([
            'default_markup_percent' => '12.5',
            'item_markups' => [
                [
                    'catalog_item_id' => (int) $context['item']->id,
                    'markup_percent' => '7.25',
                ],
            ],
        ], $overrides);
    }

    /**
     * Falha de camada 2: `code` de domínio e **uma** âncora.
     *
     * A chave de `errors` é literal (`item_markups.0.markup_percent`), com os
     * pontos do caminho preservados — `data_get`/`assertJsonPath` não alcança
     * essa chave, então a asserção é sobre as chaves do objeto.
     */
    private function assertDomainAnchor(TestResponse $response, string $field): void
    {
        $errors = (array) $response->json('errors');

        $this->assertSame([$field], array_keys($errors));
        $this->assertSame(
            ['Versão de política de precificação inválida.'],
            $errors[$field]
        );
    }

    /**
     * Política criada pelo caminho de produto, para os casos de leitura e de
     * nova versão.
     *
     * @param  array<string, mixed>  $context
     * @return array{policy: array<string, mixed>, version: array<string, mixed>}
     */
    private function createPolicy(array $context, string $name = 'Tabela padrão'): array
    {
        /** @var array{policy: array<string, mixed>, version: array<string, mixed>} $data */
        $data = $this->asActor($context['token'])
            ->postJson(self::ROUTE, ['name' => $name] + $this->versionPayload($context))
            ->assertCreated()
            ->json('data');

        return $data;
    }

    // ------------------------------------------------------------------
    // CB1-E12 — capacidades do escopo
    // ------------------------------------------------------------------

    /**
     * `CB1-E12`: `GET /permissions` devolve as capacidades do escopo
     * `commercial.pricing_policies` — e `delete` é **sempre** falso, mesmo com
     * `can_delete = 1` na matriz, porque a superfície não tem `DELETE` (§5.1).
     * Prometer `delete: true` faria a tela oferecer uma operação que a API
     * recusa com `405` (ver `test_superficie_nao_tem_rota_de_edicao_nem_de_ativacao`).
     *
     * As capacidades também têm de **valer**: o mesmo ator que recebe
     * `create: false` é recusado no `POST /`. Envelope e middleware não podem
     * divergir — é a divergência que produz botão habilitado sobre `403`.
     */
    public function test_cb1_e12_capacidades_com_delete_sempre_falso(): void
    {
        // (a) Sem token, o envelope não é público — e vem antes de qualquer
        // `asActor`, porque a sessão do caso ainda está limpa.
        $this->getJson(self::ROUTE . '/permissions')->assertUnauthorized();

        // (b) Ator com as três capacidades da superfície.
        $full = $this->policyScene('E12Total');
        $abilities = $this->asActor($full['token'])
            ->getJson(self::ROUTE . '/permissions')
            ->assertOk()
            ->json('data');

        $this->assertSame(['view', 'create', 'update', 'delete'], array_keys($abilities));
        $this->assertSame([
            'view' => true,
            'create' => true,
            'update' => true,
            'delete' => false,
        ], $abilities);

        // (c) Matriz com `can_delete = 1` e escrita negada: `delete` continua
        // falso e as capacidades acompanham a concessão, não a coluna.
        $reader = $this->policyScene('E12Leitura', [
            'create' => false,
            'update' => false,
            'delete' => true,
        ]);

        $this->asActor($reader['token'])
            ->getJson(self::ROUTE . '/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', false)
            ->assertJsonPath('data.update', false)
            ->assertJsonPath('data.delete', false);

        // (d) A capacidade anunciada é a aplicada: sem `create`, o `POST` cai.
        $this->asActor($reader['token'])
            ->postJson(self::ROUTE, ['name' => 'Sem create'] + $this->versionPayload($reader))
            ->assertForbidden();
    }

    // ------------------------------------------------------------------
    // CB1-E15 — política e versão 1 na mesma transação
    // ------------------------------------------------------------------

    /**
     * `CB1-E15`: `201` com política **e** versão 1, `policy_hash` de §6.3.2 e
     * rastro de auditoria — tudo na mesma transação.
     */
    public function test_cb1_e15_cria_politica_e_versao_um_na_mesma_transacao(): void
    {
        $scene = $this->policyScene('E15');
        $companyId = (int) $scene['company']->id;
        $userId = (int) $scene['user']->id;
        $itemId = (int) $scene['item']->id;

        $response = $this->asActor($scene['token'])->postJson(
            self::ROUTE,
            ['name' => 'Tabela 2026'] + $this->versionPayload($scene)
        );

        /** @var array{policy: array<string, mixed>, version: array<string, mixed>} $data */
        $data = $response->assertCreated()
            ->assertJsonPath('message', 'Política de precificação criada com sucesso.')
            ->assertJsonPath('data.policy.name', 'Tabela 2026')
            ->assertJsonPath('data.policy.latest_version.version', 1)
            ->assertJsonPath('data.version.version', 1)
            ->assertJsonPath('data.version.default_markup_percent', '12.5000')
            ->assertJsonPath('data.version.item_markups.0.catalog_item_id', $itemId)
            ->assertJsonPath('data.version.item_markups.0.markup_percent', '7.2500')
            ->assertJsonPath('data.version.item_markups.0.catalog_item.id', $itemId)
            ->assertJsonPath('data.version.item_markups.0.catalog_item.code', (string) $scene['item']->code)
            ->assertJsonPath('data.version.item_markups.0.catalog_item.unit', CatalogItem::UNIT_THOUSAND)
            ->assertJsonPath('data.version.item_markups.0.catalog_item.unit_label', 'Milheiro')
            ->assertJsonPath('data.version.item_markups.0.catalog_item.status', (string) $scene['item']->status)
            // §5.1/§5.7: empresa é contexto e autoria é auditoria — não voltam.
            ->assertJsonMissingPath('data.policy.company_id')
            ->assertJsonMissingPath('data.version.company_id')
            ->assertJsonMissingPath('data.version.created_by')
            ->json('data');

        $policyId = (int) $data['policy']['id'];
        $versionId = (int) $data['version']['id'];

        // `policy_hash` conferido contra o JSON canônico **escrito à mão**
        // (§6.3.2: `ksort`, sem espaços, decimais string de 4 casas, ordem por
        // `catalog_item_id`). Comparar com o `PricingHasher` faria produção e
        // expectativa concordarem por construção.
        $canonical = '{"default_markup_percent":"12.5000","hash_version":1,'
            . '"item_markups":[{"catalog_item_id":' . $itemId . ',"markup_percent":"7.2500"}],'
            . '"policy_version":1,"pricing_policy_id":' . $policyId . '}';

        $this->assertSame(hash('sha256', $canonical), $data['version']['policy_hash']);

        $this->assertDatabaseHas('pricing_policies', [
            'id' => $policyId,
            'company_id' => $companyId,
            'name' => 'Tabela 2026',
            'created_by' => $userId,
        ]);
        $this->assertDatabaseHas('pricing_policy_versions', [
            'id' => $versionId,
            'company_id' => $companyId,
            'pricing_policy_id' => $policyId,
            'version' => 1,
            'default_markup_percent' => '12.5000',
            'policy_hash' => hash('sha256', $canonical),
            'created_by' => $userId,
        ]);
        $this->assertDatabaseHas('pricing_policy_item_markups', [
            'pricing_policy_version_id' => $versionId,
            'company_id' => $companyId,
            'catalog_item_id' => $itemId,
            'markup_percent' => '7.2500',
        ]);

        // Auditoria: uma linha, `api`, autor identificado, `before` nulo.
        $audit = DB::table('audit_log')
            ->where('entity', 'pricing_policy')
            ->where('entity_id', $policyId)
            ->orderBy('id')
            ->get();

        $this->assertCount(1, $audit);
        $this->assertSame('pricing_policy.created', (string) $audit[0]->action);
        $this->assertSame(AuditLogService::ORIGIN_API, (string) $audit[0]->origin);
        $this->assertSame($userId, (int) $audit[0]->user_id);
        $this->assertSame($companyId, (int) $audit[0]->company_id);
        $this->assertNull($audit[0]->before_json);

        $after = json_decode((string) $audit[0]->after_json, true);
        $this->assertSame(1, $after['version']['version'] ?? null);
        $this->assertSame(hash('sha256', $canonical), $after['version']['policy_hash'] ?? null);
        $this->assertEquals(
            [['catalog_item_id' => $itemId, 'markup_percent' => '7.2500']],
            $after['version']['item_markups'] ?? null
        );
    }

    // ------------------------------------------------------------------
    // Camada 1 — whitelist fechada
    // ------------------------------------------------------------------

    /**
     * Chaves de contexto (`company_id`, `version`, `policy_hash`) e inventadas
     * são **recusadas pelo nome**, não descartadas em silêncio (§4.4/§5.7), e a
     * recusa não grava nada — em nenhuma das duas empresas.
     */
    public function test_escrita_recusa_chaves_de_contexto_e_desconhecidas(): void
    {
        $scene = $this->policyScene('Whitelist');
        $companyId = (int) $scene['company']->id;
        $otherCompanyId = (int) $scene['otherCompany']->id;

        $response = $this->asActor($scene['token'])->postJson(self::ROUTE, [
            'name' => 'Tabela 2026',
        ] + $this->versionPayload($scene) + [
            'company_id' => $otherCompanyId,
            'pricing_policy_id' => 999,
            'version' => 7,
            'policy_hash' => str_repeat('a', 64),
            'created_by' => 1,
            'observacao' => 'campo inventado',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath(
                'errors.company_id.0',
                'A empresa vem do contexto da requisição e não pode ser informada no corpo.'
            )
            ->assertJsonPath(
                'errors.pricing_policy_id.0',
                'A política vem da rota e não pode ser informada no corpo.'
            )
            ->assertJsonPath(
                'errors.version.0',
                'O número da versão é atribuído pelo servidor e não pode ser informado no corpo.'
            )
            ->assertJsonPath(
                'errors.policy_hash.0',
                'O hash da política é calculado pelo servidor e não pode ser informado no corpo.'
            )
            ->assertJsonPath(
                'errors.created_by.0',
                'O campo created_by não é aceito na versão da política de precificação.'
            )
            ->assertJsonPath(
                'errors.observacao.0',
                'O campo observacao não é aceito na versão da política de precificação.'
            )
            // Falha de camada 1 não é falha de domínio: sem `code`.
            ->assertJsonMissingPath('code');

        $this->assertSame(0, PricingPolicy::query()->whereIn('company_id', [$companyId, $otherCompanyId])->count());
        $this->assertSame(
            0,
            PricingPolicyVersion::query()->whereIn('company_id', [$companyId, $otherCompanyId])->count()
        );
    }

    /**
     * `"12,5"` **não** é número em JSON: a vírgula é do texto pt-BR, não do
     * corpo. Quem recusa é a camada 1 (`numeric`), com a mensagem do campo e
     * **sem** `code` — a camada 2 só julga a forma do número quando ele já é
     * numérico (negativo, escala), e é lá que o `code` de domínio aparece.
     */
    public function test_camada_um_recusa_numero_escrito_com_virgula(): void
    {
        $scene = $this->policyScene('Virgula');
        $companyId = (int) $scene['company']->id;

        $this->asActor($scene['token'])->postJson(self::ROUTE, [
            'name' => 'Tabela 2026',
        ] + $this->versionPayload($scene, ['default_markup_percent' => '12,5']))
            ->assertStatus(422)
            ->assertJsonMissingPath('code')
            ->assertJsonPath(
                'errors.default_markup_percent.0',
                'O markup padrão da versão deve ser um número.'
            );

        $this->assertSame(0, PricingPolicy::query()->where('company_id', $companyId)->count());
        $this->assertSame(0, PricingPolicyVersion::query()->where('company_id', $companyId)->count());
    }

    /**
     * Markup inválido é `422 pricing.policy_version_invalid` — **nunca**
     * arredondado — e a política não nasce órfã: a recusa acontece antes de
     * qualquer `INSERT`.
     *
     * @return array<string, array{0: array<string, mixed>, 1: string}>
     */
    public static function markupsInvalidos(): array
    {
        return [
            'padrão negativo' => [['default_markup_percent' => '-1'], 'default_markup_percent'],
            'padrão com 5 casas' => [['default_markup_percent' => '12.34567'], 'default_markup_percent'],
            'item negativo' => [
                ['item_markups' => [['markup_percent' => '-0.5']]],
                'item_markups.0.markup_percent',
            ],
            'item com 5 casas' => [
                ['item_markups' => [['markup_percent' => '7.25009']]],
                'item_markups.0.markup_percent',
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $override
     */
    #[DataProvider('markupsInvalidos')]
    public function test_escrita_recusa_markup_invalido_sem_politica_orfa(array $override, string $field): void
    {
        // Rótulo curto de propósito: `BuildsItemCostFixtures` monta
        // `REC-{rótulo}` em `productive_resources.code` (`varchar(40)`), e um
        // rótulo com hash estouraria a coluna antes de exercitar a validação.
        $scene = $this->policyScene('MI' . substr(md5($field . json_encode($override)), 0, 6));
        $companyId = (int) $scene['company']->id;

        // O item ausente no override é preenchido com o item do cenário, para
        // que a falha seja sempre do **número**, não do vínculo.
        $override['item_markups'] = array_map(
            fn (array $row): array => ['catalog_item_id' => (int) $scene['item']->id] + $row,
            $override['item_markups'] ?? []
        );

        if ($override['item_markups'] === []) {
            unset($override['item_markups']);
        }

        $response = $this->asActor($scene['token'])
            ->postJson(self::ROUTE, ['name' => 'Tabela inválida'] + $this->versionPayload($scene, $override));

        $response->assertStatus(422)
            ->assertJsonPath('code', 'pricing.policy_version_invalid');

        $this->assertDomainAnchor($response, $field);

        $this->assertSame(0, PricingPolicy::query()->where('company_id', $companyId)->count());
        $this->assertSame(0, PricingPolicyVersion::query()->where('company_id', $companyId)->count());
        $this->assertSame(0, PricingPolicyItemMarkup::query()->where('company_id', $companyId)->count());
        $this->assertSame(0, DB::table('audit_log')->where('entity', 'pricing_policy')->where('company_id', $companyId)->count());
    }

    // ------------------------------------------------------------------
    // Camada 2 — pertença ao catálogo da empresa
    // ------------------------------------------------------------------

    /**
     * Item de **outra** empresa e item **inexistente** produzem a mesma
     * resposta: mesmo status, mesmo `code`, mesmo `message`, mesma âncora. Um
     * `404` diferenciado aqui confirmaria a existência do id alheio (§8.6).
     */
    public function test_escrita_nao_distingue_item_inexistente_de_item_alheio(): void
    {
        $scene = $this->policyScene('ItemAlheio');
        $companyId = (int) $scene['company']->id;
        $otherCompanyId = (int) $scene['otherCompany']->id;
        $foreignItem = $this->costItem($scene['otherCompany']);
        $missingItemId = 987654321;

        $foreign = $this->asActor($scene['token'])->postJson(self::ROUTE, ['name' => 'Item alheio']
            + $this->versionPayload($scene, [
                'item_markups' => [
                    ['catalog_item_id' => (int) $foreignItem->id, 'markup_percent' => '7.25'],
                ],
            ]));

        $missing = $this->asActor($scene['token'])->postJson(self::ROUTE, ['name' => 'Item inexistente']
            + $this->versionPayload($scene, [
                'item_markups' => [
                    ['catalog_item_id' => $missingItemId, 'markup_percent' => '7.25'],
                ],
            ]));

        foreach ([$foreign, $missing] as $response) {
            $response->assertStatus(422)
                ->assertJsonPath('code', 'pricing.policy_version_invalid');

            $this->assertDomainAnchor($response, 'item_markups.0.catalog_item_id');
        }

        // Nenhuma informação sobre o item vaza: nem id, nem "não existe".
        $this->assertSame($foreign->json('message'), $missing->json('message'));
        $this->assertSame(array_keys($foreign->json('errors')), array_keys($missing->json('errors')));
        $this->assertStringNotContainsString((string) $foreignItem->id, (string) $foreign->getContent());
        $this->assertStringNotContainsString((string) $missingItemId, (string) $missing->getContent());

        $this->assertSame(0, PricingPolicy::query()->whereIn('company_id', [$companyId, $otherCompanyId])->count());
        $this->assertSame(
            0,
            PricingPolicyItemMarkup::query()->whereIn('company_id', [$companyId, $otherCompanyId])->count()
        );
    }

    /**
     * O mesmo item duas vezes é `422 pricing.policy_version_invalid` ancorado no
     * **segundo** índice — dois overrides do mesmo item seriam duas regras.
     */
    public function test_escrita_recusa_item_repetido(): void
    {
        $scene = $this->policyScene('ItemRepetido');
        $companyId = (int) $scene['company']->id;
        $itemId = (int) $scene['item']->id;

        $response = $this->asActor($scene['token'])->postJson(self::ROUTE, ['name' => 'Repetido'] + $this->versionPayload($scene, [
            'item_markups' => [
                ['catalog_item_id' => $itemId, 'markup_percent' => '7.25'],
                ['catalog_item_id' => $itemId, 'markup_percent' => '9.5'],
            ],
        ]));

        $response->assertStatus(422)
            ->assertJsonPath('code', 'pricing.policy_version_invalid');

        // A âncora é o **segundo** índice: o primeiro é o registro legítimo,
        // o erro está na linha que o repetiu.
        $this->assertDomainAnchor($response, 'item_markups.1.catalog_item_id');

        $this->assertSame(0, PricingPolicy::query()->where('company_id', $companyId)->count());
        $this->assertSame(0, PricingPolicyVersion::query()->where('company_id', $companyId)->count());
    }

    // ------------------------------------------------------------------
    // CB1-E16 — nova versão imutável
    // ------------------------------------------------------------------

    /**
     * `CB1-E16`: a versão nova é `201` com número do **servidor** (`2`), a
     * anterior continua viva e **idêntica**, `policy_hash` muda por
     * `policy_version` e `null` (não informado) ≠ `0.0000`.
     */
    public function test_cb1_e16_cria_versao_nova_sem_editar_a_anterior(): void
    {
        $scene = $this->policyScene('E16');
        $itemId = (int) $scene['item']->id;

        $first = $this->createPolicy($scene, 'Tabela versionada');
        $policyId = (int) $first['policy']['id'];
        $v1 = $first['version'];

        $response = $this->asActor($scene['token'])->postJson(
            self::ROUTE . '/' . $policyId . '/versions',
            [
                'item_markups' => [
                    ['catalog_item_id' => $itemId, 'markup_percent' => '9.9999'],
                ],
            ]
        );

        /** @var array{policy: array<string, mixed>, version: array<string, mixed>} $data */
        $data = $response->assertCreated()
            ->assertJsonPath('message', 'Nova versão da política de precificação criada com sucesso.')
            ->assertJsonPath('data.policy.latest_version.version', 2)
            ->assertJsonPath('data.version.version', 2)
            ->assertJsonPath('data.version.default_markup_percent', null)
            ->assertJsonPath('data.version.item_markups.0.catalog_item_id', $itemId)
            ->assertJsonPath('data.version.item_markups.0.markup_percent', '9.9999')
            ->json('data');

        $this->assertNotSame($v1['policy_hash'], $data['version']['policy_hash']);

        // `policy_hash` da v2: mesmo JSON canônico da v1, com `null` explícito e
        // `policy_version` 2 — renomear não muda hash, versionar muda.
        $canonical = '{"default_markup_percent":null,"hash_version":1,'
            . '"item_markups":[{"catalog_item_id":' . $itemId . ',"markup_percent":"9.9999"}],'
            . '"policy_version":2,"pricing_policy_id":' . $policyId . '}';

        $this->assertSame(hash('sha256', $canonical), $data['version']['policy_hash']);

        // A v1 continua exatamente como nasceu (§6.5, append-only).
        $this->assertDatabaseHas('pricing_policy_versions', [
            'id' => (int) $v1['id'],
            'version' => 1,
            'default_markup_percent' => '12.5000',
            'policy_hash' => (string) $v1['policy_hash'],
        ]);
        $this->assertDatabaseHas('pricing_policy_item_markups', [
            'pricing_policy_version_id' => (int) $v1['id'],
            'catalog_item_id' => $itemId,
            'markup_percent' => '7.2500',
        ]);
        $this->assertSame(
            2,
            PricingPolicyVersion::query()->where('pricing_policy_id', $policyId)->count()
        );

        // Auditoria: dois atos, cada um com a sua versão; nenhum `before`.
        $audit = DB::table('audit_log')
            ->where('entity', 'pricing_policy')
            ->where('entity_id', $policyId)
            ->orderBy('id')
            ->get();

        $this->assertCount(2, $audit);
        $this->assertSame('pricing_policy.created', (string) $audit[0]->action);
        $this->assertSame('pricing_policy.version_created', (string) $audit[1]->action);
        $this->assertNull($audit[1]->before_json);
        $this->assertSame(
            2,
            json_decode((string) $audit[1]->after_json, true)['version']['version'] ?? null
        );
    }

    /**
     * Criar versão é **alterar a política**: a capacidade é `update` (§5.7), e
     * política de outra empresa responde `404 pricing.policy_not_found`
     * idêntico ao de id inexistente — sem revelar que ela existe.
     */
    public function test_nova_versao_exige_update_e_nao_atravessa_a_empresa(): void
    {
        $owner = $this->policyScene('DonoVersao');
        $policyId = (int) $this->createPolicy($owner, 'Do dono')['policy']['id'];

        // (a) `create` sem `update` não cria versão.
        $reader = $this->policyScene('SemUpdate', ['update' => false]);
        $this->asActor($reader['token'])
            ->postJson(self::ROUTE . '/' . $policyId . '/versions', $this->versionPayload($reader))
            ->assertForbidden();

        // (b) Outra empresa, com todas as capacidades: `404` do contrato.
        $stranger = $this->policyScene('EstranhoVersao');
        $this->asActor($stranger['token'])
            ->postJson(self::ROUTE . '/' . $policyId . '/versions', $this->versionPayload($stranger))
            ->assertNotFound()
            ->assertJsonPath('code', 'pricing.policy_not_found')
            ->assertJsonPath('errors.id.0', 'Política de precificação não encontrada.');

        $this->assertSame(1, PricingPolicyVersion::query()->where('pricing_policy_id', $policyId)->count());
    }

    // ------------------------------------------------------------------
    // CB1-E14 — detalhe e histórico
    // ------------------------------------------------------------------

    /**
     * `CB1-E14`: cabeçalho + **todas** as versões + `?version=` como número
     * **sequencial**. Versão inexistente é `404` ancorado em `version` — nunca
     * "a mais próxima" —, `?version=0` é falha de camada 1 (sem `code`) e outra
     * empresa recebe o mesmo `404` de id inexistente.
     */
    public function test_cb1_e14_detalhe_traz_todas_as_versoes_e_a_pedida(): void
    {
        $scene = $this->policyScene('E14');
        $itemId = (int) $scene['item']->id;

        $first = $this->createPolicy($scene, 'Histórico');
        $policyId = (int) $first['policy']['id'];

        $this->asActor($scene['token'])
            ->postJson(self::ROUTE . '/' . $policyId . '/versions', [
                'item_markups' => [
                    ['catalog_item_id' => $itemId, 'markup_percent' => '9.9999'],
                ],
            ])
            ->assertCreated();

        // (a) sem `?version=`: a última em `version` e o histórico inteiro.
        $this->asActor($scene['token'])->getJson(self::ROUTE . '/' . $policyId)
            ->assertOk()
            ->assertJsonPath('data.policy.id', $policyId)
            ->assertJsonPath('data.policy.latest_version.version', 2)
            ->assertJsonCount(2, 'data.versions')
            ->assertJsonPath('data.versions.0.version', 1)
            ->assertJsonPath('data.versions.1.version', 2)
            ->assertJsonPath('data.version.version', 2)
            ->assertJsonPath('data.version.default_markup_percent', null)
            ->assertJsonPath('data.version.item_markups.0.markup_percent', '9.9999')
            ->assertJsonMissingPath('data.policy.company_id');

        // (b) `?version=1` devolve a **v1** pelo número, não pelo id da linha.
        $this->asActor($scene['token'])->getJson(self::ROUTE . '/' . $policyId . '?version=1')
            ->assertOk()
            ->assertJsonPath('data.version.id', (int) $first['version']['id'])
            ->assertJsonPath('data.version.version', 1)
            ->assertJsonPath('data.version.default_markup_percent', '12.5000')
            ->assertJsonPath('data.version.item_markups.0.markup_percent', '7.2500')
            ->assertJsonCount(2, 'data.versions');

        // (c) versão que não existe na política.
        $this->asActor($scene['token'])->getJson(self::ROUTE . '/' . $policyId . '?version=9')
            ->assertNotFound()
            ->assertJsonPath('code', 'pricing.policy_not_found')
            ->assertJsonPath('errors.version.0', 'Política de precificação não encontrada.');

        // (d) `?version=0` é recusado pela camada 1, sem `code` de domínio.
        $this->asActor($scene['token'])->getJson(self::ROUTE . '/' . $policyId . '?version=0')
            ->assertStatus(422)
            ->assertJsonMissingPath('code')
            ->assertJsonPath('errors.version.0', 'A versão informada deve ser um número a partir de 1.');

        // (e) política de outra empresa e id inexistente: resposta idêntica.
        $stranger = $this->policyScene('EstranhoE14');

        foreach ([$policyId, 987654321] as $id) {
            $this->asActor($stranger['token'])->getJson(self::ROUTE . '/' . $id)
                ->assertNotFound()
                ->assertJsonPath('code', 'pricing.policy_not_found')
                ->assertJsonPath('errors.id.0', 'Política de precificação não encontrada.');
        }
    }

    // ------------------------------------------------------------------
    // CB1-E13 — listagem da empresa
    // ------------------------------------------------------------------

    /**
     * `CB1-E13`: lista **só** as políticas da empresa, em ordem estável
     * (`name`, `id`), cada uma com a sua última versão — sem paginação e sem
     * `message`, porque leitura não confirma escrita.
     */
    public function test_cb1_e13_lista_politicas_da_empresa_com_a_ultima_versao(): void
    {
        $scene = $this->policyScene('E13');

        $this->createPolicy($scene, 'Tabela B');
        $segunda = $this->createPolicy($scene, 'Tabela A');

        $this->asActor($scene['token'])
            ->postJson(self::ROUTE . '/' . (int) $segunda['policy']['id'] . '/versions', $this->versionPayload($scene))
            ->assertCreated();

        $stranger = $this->policyScene('EstranhoE13');
        $this->createPolicy($stranger, 'Tabela alheia');

        $response = $this->asActor($scene['token'])->getJson(self::ROUTE)->assertOk();

        $names = array_column((array) $response->json('data'), 'name');

        $this->assertSame(['Tabela A', 'Tabela B'], $names);
        $response->assertJsonPath('data.0.latest_version.version', 2)
            ->assertJsonPath('data.1.latest_version.version', 1)
            ->assertJsonCount(2, 'data')
            ->assertJsonMissingPath('data.0.company_id')
            ->assertJsonMissingPath('message');
    }

    // ------------------------------------------------------------------
    // Escrita exige `create`; auditoria é obrigatória; superfície é fechada
    // ------------------------------------------------------------------

    /**
     * `POST` da coleção exige `create` (§5.7) — `view` + `update` não bastam, e
     * a recusa não grava nada.
     */
    public function test_criacao_exige_a_capacidade_create(): void
    {
        $scene = $this->policyScene('SemCreate', ['create' => false]);
        $companyId = (int) $scene['company']->id;

        $this->asActor($scene['token'])
            ->postJson(self::ROUTE, ['name' => 'Sem permissão'] + $this->versionPayload($scene))
            ->assertForbidden();

        $this->assertSame(0, PricingPolicy::query()->where('company_id', $companyId)->count());
        $this->assertSame(0, PricingPolicyVersion::query()->where('company_id', $companyId)->count());
    }

    /**
     * §5.7: "sem auditoria, não comitar". A falha do rastro **desfaz** a
     * escrita inteira — política, versão e markups — em vez de deixar um
     * registro sem autor.
     */
    public function test_auditoria_obrigatoria_desfaz_a_escrita_inteira(): void
    {
        $scene = $this->policyScene('Auditoria');
        $companyId = (int) $scene['company']->id;

        $this->mock(AuditLogService::class, function ($mock): void {
            $mock->shouldReceive('log')->andThrow(new RuntimeException('auditoria indisponível'));
        });

        $this->withoutExceptionHandling();
        $failed = false;

        try {
            $this->asActor($scene['token'])
                ->postJson(self::ROUTE, ['name' => 'Sem rastro'] + $this->versionPayload($scene));
        } catch (RuntimeException $exception) {
            $failed = true;
            $this->assertSame('auditoria indisponível', $exception->getMessage());
        }

        $this->assertTrue($failed, 'Sem auditoria a escrita não pode concluir.');
        $this->assertSame(0, PricingPolicy::query()->where('company_id', $companyId)->count());
        $this->assertSame(0, PricingPolicyVersion::query()->where('company_id', $companyId)->count());
        $this->assertSame(0, PricingPolicyItemMarkup::query()->where('company_id', $companyId)->count());
    }

    /**
     * A superfície de §5.7 é **fechada**: cinco rotas, três `GET` e dois
     * `POST`. Não existe `PUT`/`PATCH`/`DELETE` (a versão é imutável e não há
     * ativação/desativação), e nenhuma outra rota é publicada sob o prefixo.
     */
    public function test_superficie_nao_tem_rota_de_edicao_nem_de_ativacao(): void
    {
        $prefix = 'api/v1/commercial/pricing-policies';
        $uris = [];
        $methods = [];

        foreach (Route::getRoutes()->getRoutes() as $route) {
            $uri = $route->uri();

            if ($uri !== $prefix && ! str_starts_with($uri, $prefix . '/')) {
                continue;
            }

            // `GET` e `POST` da coleção são objetos de rota distintos com a
            // mesma URI: a superfície é medida em URIs **únicas**.
            if (! in_array($uri, $uris, true)) {
                $uris[] = $uri;
            }

            foreach ($route->methods() as $method) {
                if ($method !== 'HEAD') {
                    $methods[] = $method;
                }
            }
        }

        $expectedUris = [
            $prefix,
            $prefix . '/permissions',
            $prefix . '/{id}',
            $prefix . '/{id}/versions',
        ];
        sort($uris);
        sort($expectedUris);
        $this->assertSame($expectedUris, $uris);

        sort($methods);
        $this->assertSame(['GET', 'GET', 'GET', 'POST', 'POST'], $methods);

        // Métodos fora do contrato: `405`, sem chegar ao domínio.
        $this->putJson($prefix, [])->assertStatus(405);
        $this->patchJson($prefix . '/1', [])->assertStatus(405);
        $this->deleteJson($prefix . '/1')->assertStatus(405);
        $this->putJson($prefix . '/1/versions', [])->assertStatus(405);
        $this->deleteJson($prefix . '/1/versions')->assertStatus(405);
    }
}
