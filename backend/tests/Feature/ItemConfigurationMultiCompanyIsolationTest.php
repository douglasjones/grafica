<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\TechnicalSheets\Models\TechnicalSheet;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Tests\Support\VerifiesCompanyIsolation;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-FE-01-HOM-ISO-01 — isolamento multiempresa das configurações
 * comerciais de item, provado com **duas empresas reais**.
 *
 * Fecha exclusivamente a pendência `HOM02-P01` do relatório
 * `GRAF-COM-B1-FE-01-HOM-02`: naquela rodada a base de desenvolvimento tinha
 * **uma** empresa (`companies_total = 1`), logo a fronteira “A não vê dado de B /
 * B não vê dado de A” ficou **não executada**. Aqui as duas empresas são criadas
 * no banco **de testes** (efêmero, sob `DatabaseTransactions`) e autenticadas por
 * **login real**, pelo caminho de produção — nunca por simulação de tenant dentro
 * do serviço.
 *
 * ## O que este teste é e o que não é
 *
 * Não é uma revalidação do domínio de configuração: `ItemConfigurationServiceTest`
 * (regras de §8.2/§5.5) e `ItemConfigurationHttpTest` (transporte, incluindo
 * `T-IS-01`…`T-IS-03` em uma empresa) continuam sendo a cobertura daquelas
 * camadas. O objeto aqui é **outro**: as dez verificações `ISO-01`…`ISO-10` da
 * matriz de homologação, todas com **duas empresas coexistindo** e com o mesmo
 * desenho de fixture (item configurável, atributos, opções, ficha técnica ativa e
 * configuração em rascunho criada pelo `POST` real).
 *
 * ## Instrumento
 *
 * `Tests\Support\VerifiesCompanyIsolation` (B0.3) cria empresa, perfil, usuário,
 * acesso e concessão de módulo e devolve o token do **login de verdade**
 * (`POST /api/v1/auth/login`). `asIsolationActor()` descarta os guards entre
 * requisições: sem isso o `RequestGuard` do Sanctum devolveria o usuário da
 * requisição anterior e o isolamento passaria **sem estar isolando nada**.
 *
 * ## Discriminação exigida pela matriz
 *
 * As recusas usam permissões **idênticas** nas duas empresas (as três que o
 * recurso publica em `/permissions`, D-B1-07), e todo cenário negativo é
 * acompanhado de um **controle positivo** na própria empresa. Assim o `404` de
 * `ISO-03`/`ISO-04`/`ISO-06` é atribuído a **isolamento**, nunca a falta de
 * permissão; e todo `404` é comparado ao de um id que **nunca existiu**, para que
 * o teste não passe por acidente quando o registro simplesmente não está lá
 * (exigência explícita da matriz).
 */
class ItemConfigurationMultiCompanyIsolationTest extends TestCase
{
    use DatabaseTransactions;
    use VerifiesCompanyIsolation;

    /** Prefixo do recurso de §5.2 (CB1-08…CB1-11). */
    private const CONFIGURATIONS = '/api/v1/commercial/configurations';

    /** Funcionalidade própria da configuração de item (D-B1-07). */
    private const MODULE = 'commercial.configurations';

    /**
     * ISO-01 — Empresa A lista suas configurações: **somente** registros de A.
     */
    public function test_iso_01_empresa_a_lista_somente_as_proprias_configuracoes(): void
    {
        $scenario = $this->buildScenario();

        $response = $this->asIsolationActor($scenario['a']['token'])
            ->getJson(self::CONFIGURATIONS)
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonCount(1, 'data');

        $row = (array) $response->json('data.0');

        $this->assertSame($scenario['configuration_a'], (int) $row['id']);
        $this->assertSame(
            (int) $scenario['fixture_a']['item']->id,
            (int) $row['catalog_item']['id'],
            'A configuração listada em A precisa apontar para o item de A.'
        );
        $this->assertSame('ISO-A', $row['catalog_item']['code']);

        $ids = array_map('intval', array_column((array) $response->json('data'), 'id'));

        $this->assertNotContains(
            $scenario['configuration_b'],
            $ids,
            'A listagem de A não pode conter a configuração da empresa B.'
        );

        // Invariante 2 do harness (B0.3) — total e conteúdo escopados no token.
        $this->assertIndexIsScopedToOwnCompany(
            $scenario['a']['token'],
            self::CONFIGURATIONS,
            1,
            [$scenario['configuration_b']]
        );
    }

    /**
     * ISO-02 — Empresa B lista suas configurações: **somente** registros de B.
     */
    public function test_iso_02_empresa_b_lista_somente_as_proprias_configuracoes(): void
    {
        $scenario = $this->buildScenario();

        $response = $this->asIsolationActor($scenario['b']['token'])
            ->getJson(self::CONFIGURATIONS)
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonCount(1, 'data');

        $row = (array) $response->json('data.0');

        $this->assertSame($scenario['configuration_b'], (int) $row['id']);
        $this->assertSame(
            (int) $scenario['fixture_b']['item']->id,
            (int) $row['catalog_item']['id'],
            'A configuração listada em B precisa apontar para o item de B.'
        );
        $this->assertSame('ISO-B', $row['catalog_item']['code']);

        $ids = array_map('intval', array_column((array) $response->json('data'), 'id'));

        $this->assertNotContains(
            $scenario['configuration_a'],
            $ids,
            'A listagem de B não pode conter a configuração da empresa A.'
        );

        $this->assertIndexIsScopedToOwnCompany(
            $scenario['b']['token'],
            self::CONFIGURATIONS,
            1,
            [$scenario['configuration_a']]
        );
    }

    /**
     * ISO-03 — Empresa B **não lê** a configuração de A por id direto.
     *
     * O `404` precisa ser (a) `configuration.not_found`, (b) **idêntico** ao de um
     * id que nunca existiu — a §8.2 linha 8/§8.4 manda que registro de outra
     * empresa seja indistinguível de inexistente —, (c) sem `data` e sem nenhum
     * dado de A, e (d) acompanhado de controle positivo lendo a **própria**
     * configuração com o **mesmo** usuário/perfil (logo a recusa é de isolamento,
     * não de permissão).
     */
    public function test_iso_03_empresa_b_nao_le_configuracao_da_empresa_a_por_id(): void
    {
        $scenario = $this->buildScenario();

        $foreign = $this->asIsolationActor($scenario['b']['token'])
            ->getJson(self::CONFIGURATIONS . '/' . $scenario['configuration_a'])
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::NOT_FOUND)
            ->assertJsonValidationErrors(['id'])
            ->assertJsonMissingPath('data');

        $unknown = $this->asIsolationActor($scenario['b']['token'])
            ->getJson(self::CONFIGURATIONS . '/999999999')
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::NOT_FOUND);

        $this->assertSame(
            $unknown->json(),
            $foreign->json(),
            'O 404 de registro de outra empresa tem de ser indistinguível do 404 de id inexistente.'
        );

        $body = (string) $foreign->getContent();

        $this->assertStringNotContainsString('ISO-A', $body, 'A resposta de recusa não pode citar dado da empresa A.');
        $this->assertStringNotContainsString(
            $scenario['fixture_a']['attributes']['finish']->name,
            $body,
            'A resposta de recusa não pode citar atributo da empresa A.'
        );

        // Controle positivo: o mesmo ator lê o que é dele.
        $this->assertOwnRecordIsAccessible(
            $scenario['b']['token'],
            self::CONFIGURATIONS . '/' . $scenario['configuration_b'],
            $scenario['configuration_b']
        );
    }

    /**
     * ISO-04 — Empresa B **não atualiza** a configuração de A (`PUT`).
     *
     * Além do `404`, o estado persistido é conferido **campo a campo** antes e
     * depois: registro e escolhas precisam estar byte a byte iguais, inclusive
     * `updated_at`/`updated_by` (o `PUT` de B não pode nem tocar a auditoria).
     * Controle positivo: A edita a **própria** configuração e a gravação acontece.
     */
    public function test_iso_04_empresa_b_nao_atualiza_configuracao_da_empresa_a(): void
    {
        $scenario = $this->buildScenario();

        $id = $scenario['configuration_a'];
        $before = $this->configurationSnapshot($id);

        $this->asIsolationActor($scenario['b']['token'])
            ->putJson(self::CONFIGURATIONS . '/' . $id, [
                'width_m' => '9.9999',
                'height_m' => '9.9999',
                'choices' => [],
            ])
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::NOT_FOUND)
            ->assertJsonMissingPath('data');

        $after = $this->configurationSnapshot($id);

        $this->assertSame($before['row'], $after['row'], 'O PUT de outra empresa não pode alterar a configuração de A.');
        $this->assertSame($before['choices'], $after['choices'], 'As escolhas da configuração de A não podem ser substituídas.');
        $this->assertSame('0.9000', (string) $after['row']['width_m']);
        $this->assertSame(
            DB::table('quote_item_configurations')->where('id', $id)->value('updated_at'),
            $before['row']['updated_at'],
            'Nem `updated_at` pode mudar numa tentativa de escrita recusada.'
        );

        // Controle positivo: a mesma rota funciona para o dono do registro.
        $this->asIsolationActor($scenario['a']['token'])
            ->putJson(self::CONFIGURATIONS . '/' . $id, [
                'width_m' => '0.9500',
                'height_m' => '1.2000',
                'choices' => $this->configurationChoices($scenario['fixture_a'], 'Configuração da empresa A (editada)'),
            ])
            ->assertOk()
            ->assertJsonPath('data.id', $id);

        $this->assertSame(
            '0.9500',
            (string) DB::table('quote_item_configurations')->where('id', $id)->value('width_m'),
            'A edição legítima precisa persistir — senão o 404 acima não prova isolamento.'
        );
    }

    /**
     * ISO-05 — Empresa B **não usa** atributo/opção de A nem configura item de A.
     *
     * Três tentativas no `POST` de B, todas recusadas **sem gravar nada**:
     * (1) item de B + atributo de A → `422 configuration.choice_foreign_attribute`;
     * (2) item de B + atributo de B + opção de A → `422 configuration.choice_foreign_option`;
     * (3) item de A → `404 configuration.item_not_found` (mesma resposta de item
     * inexistente, §8.2 linha 1).
     *
     * A recusa é composta, não isolada: o item é de B, o perfil de B tem `create`,
     * e a única coisa estrangeira é o atributo/opção — se qualquer uma das três
     * passasse, o custo de B seria calculado com dado de A.
     */
    public function test_iso_05_empresa_b_nao_usa_atributo_nem_opcao_da_empresa_a(): void
    {
        $scenario = $this->buildScenario();

        $fixtureA = $scenario['fixture_a'];
        $fixtureB = $scenario['fixture_b'];
        $companyB = (int) $scenario['b']['company']->id;
        $companyA = (int) $scenario['a']['company']->id;

        $beforeA = DB::table('quote_item_configurations')->where('company_id', $companyA)->count();
        $beforeB = DB::table('quote_item_configurations')->where('company_id', $companyB)->count();

        // (1) atributo de A dentro do item de B.
        $foreignAttribute = $this->asIsolationActor($scenario['b']['token'])
            ->postJson(self::CONFIGURATIONS, [
                'catalog_item_id' => $fixtureB['item']->id,
                'width_m' => '0.9000',
                'height_m' => '1.2000',
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixtureB['attributes']['finish']->id,
                        'option_id' => $fixtureB['options']['fosco']->id,
                    ],
                    [
                        'catalog_item_attribute_id' => $fixtureA['attributes']['finish']->id,
                        'option_id' => $fixtureA['options']['fosco']->id,
                    ],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::CHOICE_FOREIGN_ATTRIBUTE)
            ->assertJsonValidationErrors(['choices.1.catalog_item_attribute_id'])
            ->assertJsonMissingPath('data');

        $this->assertStringNotContainsString(
            $fixtureA['attributes']['finish']->name,
            (string) $foreignAttribute->getContent(),
            'A recusa não pode devolver o nome do atributo da empresa A.'
        );

        // (2) opção de A dentro do atributo de B.
        $this->asIsolationActor($scenario['b']['token'])
            ->postJson(self::CONFIGURATIONS, [
                'catalog_item_id' => $fixtureB['item']->id,
                'width_m' => '0.9000',
                'height_m' => '1.2000',
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixtureB['attributes']['finish']->id,
                        'option_id' => $fixtureA['options']['fosco']->id,
                    ],
                    [
                        'catalog_item_attribute_id' => $fixtureB['attributes']['note']->id,
                        'value_text' => 'Tentativa com opção da empresa A',
                    ],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::CHOICE_FOREIGN_OPTION)
            ->assertJsonValidationErrors(['choices.0.option_id'])
            ->assertJsonMissingPath('data');

        // (3) item inteiro de A — 404 indistinguível de item inexistente.
        $this->asIsolationActor($scenario['b']['token'])
            ->postJson(self::CONFIGURATIONS, [
                'catalog_item_id' => $fixtureA['item']->id,
                'choices' => [],
            ])
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::ITEM_NOT_FOUND)
            ->assertJsonValidationErrors(['catalog_item_id'])
            ->assertJsonMissingPath('data');

        // Nenhuma das três tentativas pode ter gravado — nem em B, nem em A.
        $this->assertSame(
            $beforeB,
            DB::table('quote_item_configurations')->where('company_id', $companyB)->count(),
            'A empresa B não pode ganhar configuração a partir de dado estrangeiro.'
        );
        $this->assertSame(
            $beforeA,
            DB::table('quote_item_configurations')->where('company_id', $companyA)->count(),
            'A empresa A não pode ganhar configuração a partir de requisição de B.'
        );
    }

    /**
     * ISO-06 — Empresa A **não lê** a configuração de B (lado simétrico de ISO-03).
     *
     * Simetria importa: um escopo acidentalmente global só apareceria em um dos
     * sentidos caso o filtro estivesse amarrado ao dono do token errado.
     */
    public function test_iso_06_empresa_a_nao_le_configuracao_da_empresa_b(): void
    {
        $scenario = $this->buildScenario();

        $foreign = $this->asIsolationActor($scenario['a']['token'])
            ->getJson(self::CONFIGURATIONS . '/' . $scenario['configuration_b'])
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::NOT_FOUND)
            ->assertJsonValidationErrors(['id'])
            ->assertJsonMissingPath('data');

        $unknown = $this->asIsolationActor($scenario['a']['token'])
            ->getJson(self::CONFIGURATIONS . '/999999999')
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::NOT_FOUND);

        $this->assertSame($unknown->json(), $foreign->json(), 'O 404 nos dois sentidos tem de ser o mesmo envelope.');

        $body = (string) $foreign->getContent();

        $this->assertStringNotContainsString('ISO-B', $body, 'A resposta de recusa não pode citar dado da empresa B.');
        $this->assertStringNotContainsString(
            $scenario['fixture_b']['attributes']['finish']->name,
            $body,
            'A resposta de recusa não pode citar atributo da empresa B.'
        );

        $this->assertOwnRecordIsAccessible(
            $scenario['a']['token'],
            self::CONFIGURATIONS . '/' . $scenario['configuration_a'],
            $scenario['configuration_a']
        );
    }

    /**
     * ISO-07 — `/options` de B **não expõe** item, atributo ou opção de A.
     *
     * CB1-08 é o payload que a tela usa para escolher item e valores; se ele
     * misturasse atributos de outra empresa, o usuário de B veria — e poderia
     * tentar gravar — dado de A mesmo sem permissão de leitura do registro. A
     * conferência é por **identidade** (ids de item/atributo/opção de A ausentes
     * em qualquer profundidade do payload) e por **integridade** (os ids de B
     * presentes, com 5 atributos e 2 opções cada).
     */
    public function test_iso_07_opcoes_configuraveis_da_empresa_b_nao_expoem_dados_da_empresa_a(): void
    {
        $scenario = $this->buildScenario();

        $response = $this->asIsolationActor($scenario['b']['token'])
            ->getJson(self::CONFIGURATIONS . '/options')
            ->assertOk();

        $items = (array) $response->json('data.items');

        $this->assertCount(1, $items, 'O catálogo configurável de B tem um único item.');
        $this->assertSame((int) $scenario['fixture_b']['item']->id, (int) $items[0]['id']);
        $this->assertSame('ISO-B', $items[0]['code']);
        $this->assertCount(5, (array) $items[0]['attributes'], 'Os 5 atributos do item de B precisam chegar à tela.');

        $present = $this->collectIdentityIds($items);

        foreach ($this->fixtureIdentityIds($scenario['fixture_b']) as $ownId) {
            $this->assertContains($ownId, $present, 'Todo id do fixture de B precisa estar no payload de B.');
        }

        $leaked = array_values(array_intersect($this->fixtureIdentityIds($scenario['fixture_a']), $present));

        $this->assertSame([], $leaked, 'O payload de B não pode conter id algum do fixture de A: ' . implode(', ', $leaked));
    }

    /**
     * ISO-08 — `/options` de A **não expõe** nada de B (lado simétrico).
     */
    public function test_iso_08_opcoes_configuraveis_da_empresa_a_nao_expoem_dados_da_empresa_b(): void
    {
        $scenario = $this->buildScenario();

        $response = $this->asIsolationActor($scenario['a']['token'])
            ->getJson(self::CONFIGURATIONS . '/options')
            ->assertOk();

        $items = (array) $response->json('data.items');

        $this->assertCount(1, $items, 'O catálogo configurável de A tem um único item.');
        $this->assertSame((int) $scenario['fixture_a']['item']->id, (int) $items[0]['id']);
        $this->assertSame('ISO-A', $items[0]['code']);
        $this->assertCount(5, (array) $items[0]['attributes'], 'Os 5 atributos do item de A precisam chegar à tela.');

        $present = $this->collectIdentityIds($items);

        foreach ($this->fixtureIdentityIds($scenario['fixture_a']) as $ownId) {
            $this->assertContains($ownId, $present, 'Todo id do fixture de A precisa estar no payload de A.');
        }

        $leaked = array_values(array_intersect($this->fixtureIdentityIds($scenario['fixture_b']), $present));

        $this->assertSame([], $leaked, 'O payload de A não pode conter id algum do fixture de B: ' . implode(', ', $leaked));
    }

    /**
     * ISO-09 — `company_id` forjado (query, header e corpo) **não** muda o contexto.
     *
     * O contexto é o do **token** (§2.7 / B0.3): nenhum parâmetro do cliente pode
     * apontar para a empresa A. Três vetores:
     *
     * 1. **query** — `?company_id=` na listagem e no detalhe (harness, invariante 4);
     * 2. **header** — `X-Company-Id` com a empresa A na listagem;
     * 3. **corpo** — `company_id` no `POST`, que precisa ser **ignorado** e a
     *    configuração nascer na empresa do token (harness, invariante 5).
     *
     * A gravação do vetor 3 é legítima (o ator tem `create`): o que se prova é que
     * ela cai em B, **nunca** em A.
     */
    public function test_iso_09_company_id_forjado_nao_muda_o_contexto_do_token(): void
    {
        $scenario = $this->buildScenario();

        $companyA = (int) $scenario['a']['company']->id;
        $companyB = (int) $scenario['b']['company']->id;

        // (1) query string — listagem escopada e detalhe de A recusado.
        $this->assertClientCompanyIdIsNotAuthoritative(
            $scenario['b']['token'],
            self::CONFIGURATIONS,
            self::CONFIGURATIONS . '/' . $scenario['configuration_a'],
            $companyA,
            1
        );

        // (2) cabeçalho forjado.
        $headered = $this->asIsolationActor($scenario['b']['token'])
            ->withHeader('X-Company-Id', (string) $companyA)
            ->getJson(self::CONFIGURATIONS)
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        $this->assertSame(
            [$scenario['configuration_b']],
            array_map('intval', array_column((array) $headered->json('data'), 'id')),
            'O cabeçalho X-Company-Id não pode trocar o escopo da listagem.'
        );

        // (3) corpo da requisição de escrita.
        $createdId = $this->assertStoreIgnoresClientCompanyId(
            $scenario['b']['token'],
            self::CONFIGURATIONS,
            $this->configurationPayload($scenario['fixture_b'], 'Configuração de B com company_id forjado'),
            'quote_item_configurations',
            $companyB,
            $companyA
        );

        $this->assertSame(
            2,
            DB::table('quote_item_configurations')->where('company_id', $companyB)->count(),
            'A configuração criada precisa estar na empresa do token (B).'
        );
        $this->assertSame(
            1,
            DB::table('quote_item_configurations')->where('company_id', $companyA)->count(),
            'A empresa A não pode ganhar registro por causa do payload de B.'
        );
        $this->assertSame(
            $companyB,
            (int) DB::table('quote_item_configurations')->where('id', $createdId)->value('company_id')
        );

        // O registro recém-criado aparece na listagem de B e não na de A.
        $listB = $this->asIsolationActor($scenario['b']['token'])->getJson(self::CONFIGURATIONS)->assertOk();
        $this->assertContains($createdId, array_map('intval', array_column((array) $listB->json('data'), 'id')));

        $listA = $this->asIsolationActor($scenario['a']['token'])->getJson(self::CONFIGURATIONS)->assertOk();
        $this->assertNotContains($createdId, array_map('intval', array_column((array) $listA->json('data'), 'id')));
    }

    /**
     * ISO-10 — conferência final: nenhuma tentativa cruzada deixou rastro.
     *
     * Reúne os quatro vetores cruzados (leitura A→B, leitura B→A, escrita A→B,
     * escrita B→A), prova que os dois registros e suas escolhas ficaram **byte a
     * byte iguais** e audita o vínculo persistido por SQL: configuração × item,
     * configuração × versão da ficha, escolha × empresa, escolha × atributo e
     * escolha × opção. Qualquer escrita cruzada sobreviveria a uma dessas cinco
     * junções.
     */
    public function test_iso_10_conferencia_final_da_persistencia_cruzada(): void
    {
        $scenario = $this->buildScenario();

        $companyA = (int) $scenario['a']['company']->id;
        $companyB = (int) $scenario['b']['company']->id;
        $idA = $scenario['configuration_a'];
        $idB = $scenario['configuration_b'];

        $beforeA = $this->configurationSnapshot($idA);
        $beforeB = $this->configurationSnapshot($idB);

        $this->asIsolationActor($scenario['b']['token'])
            ->getJson(self::CONFIGURATIONS . '/' . $idA)
            ->assertNotFound();
        $this->asIsolationActor($scenario['a']['token'])
            ->getJson(self::CONFIGURATIONS . '/' . $idB)
            ->assertNotFound();
        $this->asIsolationActor($scenario['b']['token'])
            ->putJson(self::CONFIGURATIONS . '/' . $idA, ['width_m' => '3.3333', 'choices' => []])
            ->assertNotFound();
        $this->asIsolationActor($scenario['a']['token'])
            ->putJson(self::CONFIGURATIONS . '/' . $idB, ['width_m' => '4.4444', 'choices' => []])
            ->assertNotFound();

        $this->assertSame($beforeA, $this->configurationSnapshot($idA), 'O registro de A foi tocado por requisição de B.');
        $this->assertSame($beforeB, $this->configurationSnapshot($idB), 'O registro de B foi tocado por requisição de A.');

        $this->assertSame(1, DB::table('quote_item_configurations')->where('company_id', $companyA)->count());
        $this->assertSame(1, DB::table('quote_item_configurations')->where('company_id', $companyB)->count());

        // Configuração aponta para item da mesma empresa.
        $this->assertSame(0, (int) DB::table('quote_item_configurations as c')
            ->join('catalog_items as i', 'i.id', '=', 'c.catalog_item_id')
            ->whereIn('c.id', [$idA, $idB])
            ->whereColumn('c.company_id', '<>', 'i.company_id')
            ->count(), 'Há configuração apontando para item de outra empresa.');

        // Configuração aponta para versão de ficha da mesma empresa.
        $this->assertSame(0, (int) DB::table('quote_item_configurations as c')
            ->join('technical_sheet_versions as v', 'v.id', '=', 'c.technical_sheet_version_id')
            ->whereIn('c.id', [$idA, $idB])
            ->whereColumn('c.company_id', '<>', 'v.company_id')
            ->count(), 'Há configuração pinada em versão de ficha de outra empresa.');

        // Escolha pertence a configuração da mesma empresa.
        $this->assertSame(0, (int) DB::table('quote_item_configuration_choices as ch')
            ->join('quote_item_configurations as c', 'c.id', '=', 'ch.quote_item_configuration_id')
            ->whereIn('c.id', [$idA, $idB])
            ->whereColumn('ch.company_id', '<>', 'c.company_id')
            ->count(), 'Há escolha com empresa diferente da configuração.');

        // Escolha aponta para atributo da mesma empresa.
        $this->assertSame(0, (int) DB::table('quote_item_configuration_choices as ch')
            ->join('catalog_item_attributes as a', 'a.id', '=', 'ch.catalog_item_attribute_id')
            ->whereIn('ch.quote_item_configuration_id', [$idA, $idB])
            ->whereColumn('ch.company_id', '<>', 'a.company_id')
            ->count(), 'Há escolha apontando para atributo de outra empresa.');

        // Escolha aponta para opção da mesma empresa (quando há opção).
        $this->assertSame(0, (int) DB::table('quote_item_configuration_choices as ch')
            ->join('catalog_attribute_options as o', 'o.id', '=', 'ch.catalog_attribute_option_id')
            ->whereIn('ch.quote_item_configuration_id', [$idA, $idB])
            ->whereColumn('ch.company_id', '<>', 'o.company_id')
            ->count(), 'Há escolha apontando para opção de outra empresa.');

        // Nenhuma escolha de B usa opção de A (e vice-versa).
        $optionsA = array_map(static fn (CatalogAttributeOption $option): int => (int) $option->id, $scenario['fixture_a']['options']);
        $optionsB = array_map(static fn (CatalogAttributeOption $option): int => (int) $option->id, $scenario['fixture_b']['options']);

        $this->assertSame(0, (int) DB::table('quote_item_configuration_choices')
            ->where('company_id', $companyB)
            ->whereIn('catalog_attribute_option_id', $optionsA)
            ->count(), 'Escolha de B usando opção de A.');
        $this->assertSame(0, (int) DB::table('quote_item_configuration_choices')
            ->where('company_id', $companyA)
            ->whereIn('catalog_attribute_option_id', $optionsB)
            ->count(), 'Escolha de A usando opção de B.');

        // Nada nasceu fora das duas empresas.
        $this->assertSame(2, (int) DB::table('quote_item_configurations')
            ->whereIn('id', [$idA, $idB])
            ->count());
        $this->assertSame(
            count($beforeA['choices']) + count($beforeB['choices']),
            (int) DB::table('quote_item_configuration_choices')
                ->whereIn('quote_item_configuration_id', [$idA, $idB])
                ->count(),
            'O número de escolhas das duas configurações não pode mudar com tentativas cruzadas.'
        );
    }

    // ---------------------------------------------------------------------
    // Cenário: duas empresas com o mesmo desenho de fixture
    // ---------------------------------------------------------------------

    /**
     * Habilidades do cenário: as três que `/permissions` publica (D-B1-07).
     *
     * Idênticas em A e B de propósito — se fossem diferentes, o `404` poderia ser
     * atribuído a permissão em vez de isolamento.
     *
     * @return array<string, array{view: bool, create: bool, update: bool}>
     */
    private function isolationAbilities(): array
    {
        return [self::MODULE => ['view' => true, 'create' => true, 'update' => true]];
    }

    /**
     * Duas empresas completas — item configurável, ficha com versão ativa e
     * configuração em rascunho criada pelo `POST` real de cada uma.
     *
     * @return array<string, mixed>
     */
    private function buildScenario(): array
    {
        $a = $this->createIsolationActor('ISO Empresa A', $this->isolationAbilities());
        $b = $this->createIsolationActor('ISO Empresa B', $this->isolationAbilities());

        $fixtureA = $this->createConfigurableItem($a['company'], $a['user'], 'ISO-A');
        $fixtureB = $this->createConfigurableItem($b['company'], $b['user'], 'ISO-B');

        $configurationA = $this->createConfiguration(
            $a['token'],
            $fixtureA,
            'Configuração da empresa A',
            '0.9000',
            '1.2000'
        );

        $configurationB = $this->createConfiguration(
            $b['token'],
            $fixtureB,
            'Configuração da empresa B',
            '1.5000',
            '2.0000'
        );

        return [
            'a' => $a,
            'b' => $b,
            'fixture_a' => $fixtureA,
            'fixture_b' => $fixtureB,
            'configuration_a' => $configurationA,
            'configuration_b' => $configurationB,
        ];
    }

    /**
     * Payload de configuração: item, medidas e as duas escolhas do fixture —
     * `Acabamento = Fosco` (obrigatória) e uma observação livre.
     *
     * @param  array<string, mixed>  $fixture
     * @return array<string, mixed>
     */
    private function configurationPayload(
        array $fixture,
        string $note,
        string $width = '0.9000',
        string $height = '1.2000'
    ): array {
        return [
            'catalog_item_id' => $fixture['item']->id,
            'width_m' => $width,
            'height_m' => $height,
            'choices' => $this->configurationChoices($fixture, $note),
        ];
    }

    /**
     * @param  array<string, mixed>  $fixture
     * @return array<int, array<string, mixed>>
     */
    private function configurationChoices(array $fixture, string $note): array
    {
        return [
            [
                'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                'option_id' => $fixture['options']['fosco']->id,
            ],
            [
                'catalog_item_attribute_id' => $fixture['attributes']['note']->id,
                'value_text' => $note,
            ],
        ];
    }

    /**
     * Cria a configuração pelo **caminho de produto** e devolve o id persistido.
     *
     * @param  array<string, mixed>  $fixture
     */
    private function createConfiguration(
        string $token,
        array $fixture,
        string $note,
        string $width,
        string $height
    ): int {
        return (int) $this->asIsolationActor($token)
            ->postJson(self::CONFIGURATIONS, $this->configurationPayload($fixture, $note, $width, $height))
            ->assertCreated()
            ->json('data.id');
    }

    /**
     * Item configurável completo: categoria, item ativo (modalidade
     * `customizable`, unidade `thousand`), os cinco atributos — um por
     * `value_type`, com um segundo `single_select` para o caso "opção de outro
     * atributo" — e a ficha com **uma** versão ativa e um rascunho mais novo.
     *
     * Os nomes carregam o sufixo da empresa (`Acabamento A` / `Acabamento B`)
     * para que a ausência do nome na resposta de recusa seja uma asserção real.
     *
     * @return array<string, mixed>
     */
    private function createConfigurableItem(Company $company, ?User $user, string $code): array
    {
        $suffix = str_ends_with($code, 'A') ? 'A' : 'B';

        $category = $this->createCatalogCategory($company, $user);
        $item = $this->createCatalogItem($company, $code, $category, $user);

        $finish = $this->createCatalogAttribute(
            $company,
            $item,
            'Acabamento ' . $suffix,
            CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT,
            true,
            1
        );
        $paper = $this->createCatalogAttribute(
            $company,
            $item,
            'Papel ' . $suffix,
            CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT,
            false,
            2
        );
        $note = $this->createCatalogAttribute(
            $company,
            $item,
            'Observação ' . $suffix,
            CatalogItemAttribute::VALUE_TYPE_TEXT,
            false,
            3
        );
        $colors = $this->createCatalogAttribute(
            $company,
            $item,
            'Cores ' . $suffix,
            CatalogItemAttribute::VALUE_TYPE_NUMBER,
            false,
            4
        );
        $varnish = $this->createCatalogAttribute(
            $company,
            $item,
            'Verniz ' . $suffix,
            CatalogItemAttribute::VALUE_TYPE_BOOLEAN,
            false,
            5
        );

        $options = [
            'fosco' => $this->createCatalogOption($company, $finish, 'Fosco ' . $suffix, 1),
            'brilhante' => $this->createCatalogOption($company, $finish, 'Brilhante ' . $suffix, 2),
        ];

        $sheet = $this->createTechnicalSheetFixture($company, $item, 'FT-' . $code, $user);
        $version = $this->createTechnicalSheetVersionFixture(
            $company,
            $sheet,
            TechnicalSheetVersion::STATUS_ACTIVE,
            1,
            $user
        );
        $draft = $this->createTechnicalSheetVersionFixture(
            $company,
            $sheet,
            TechnicalSheetVersion::STATUS_DRAFT,
            2,
            $user
        );

        return [
            'company' => $company,
            'user' => $user,
            'category' => $category,
            'item' => $item,
            'sheet' => $sheet,
            'version' => $version,
            'draft' => $draft,
            'attributes' => [
                'finish' => $finish,
                'paper' => $paper,
                'note' => $note,
                'colors' => $colors,
                'varnish' => $varnish,
            ],
            'options' => $options,
        ];
    }

    private function createCatalogCategory(Company $company, ?User $user = null): CatalogCategory
    {
        return CatalogCategory::create([
            'company_id' => $company->id,
            'name' => 'Impressos ' . uniqid(),
            'description' => null,
            'status' => CatalogCategory::STATUS_ACTIVE,
            'created_by' => $user?->id,
            'updated_by' => $user?->id,
        ]);
    }

    private function createCatalogItem(
        Company $company,
        string $code,
        CatalogCategory $category,
        ?User $user = null
    ): CatalogItem {
        return CatalogItem::create([
            'company_id' => $company->id,
            'catalog_category_id' => $category->id,
            'code' => $code,
            'name' => 'Cartão de visita ' . $code,
            'description' => null,
            'modality' => CatalogItem::MODALITY_CUSTOMIZABLE,
            'unit' => CatalogItem::UNIT_THOUSAND,
            'status' => CatalogItem::STATUS_ACTIVE,
            'notes' => null,
            'created_by' => $user?->id,
            'updated_by' => $user?->id,
        ]);
    }

    private function createCatalogAttribute(
        Company $company,
        CatalogItem $item,
        string $name,
        string $valueType,
        bool $isRequired,
        int $position
    ): CatalogItemAttribute {
        return CatalogItemAttribute::create([
            'company_id' => $company->id,
            'catalog_item_id' => $item->id,
            'name' => $name,
            'is_required' => $isRequired,
            'value_type' => $valueType,
            'position' => $position,
        ]);
    }

    private function createCatalogOption(
        Company $company,
        CatalogItemAttribute $attribute,
        string $value,
        int $position
    ): CatalogAttributeOption {
        return CatalogAttributeOption::create([
            'company_id' => $company->id,
            'catalog_item_attribute_id' => $attribute->id,
            'value' => $value,
            'position' => $position,
        ]);
    }

    private function createTechnicalSheetFixture(
        Company $company,
        CatalogItem $item,
        string $code,
        ?User $user = null
    ): TechnicalSheet {
        return TechnicalSheet::create([
            'company_id' => $company->id,
            'catalog_item_id' => $item->id,
            'code' => $code,
            'name' => 'Ficha ' . $code,
            'notes' => null,
            'last_version_number' => 2,
            'created_by' => $user?->id,
            'updated_by' => $user?->id,
        ]);
    }

    /**
     * Versão da ficha com os guards de unicidade já materializados, como o
     * `TechnicalSheetService` faria: `1` no guard do status, `NULL` no outro.
     *
     * A **única** versão ativa do item é o que o `POST` de configuração pina
     * (§5.5): duas ativas dariam `422` e o cenário não chegaria ao teste.
     */
    private function createTechnicalSheetVersionFixture(
        Company $company,
        TechnicalSheet $sheet,
        string $status,
        int $version,
        ?User $user = null
    ): TechnicalSheetVersion {
        $isActive = $status === TechnicalSheetVersion::STATUS_ACTIVE;

        return TechnicalSheetVersion::create([
            'company_id' => $company->id,
            'technical_sheet_id' => $sheet->id,
            'version' => $version,
            'status' => $status,
            'active_guard' => $isActive ? 1 : null,
            'draft_guard' => $status === TechnicalSheetVersion::STATUS_DRAFT ? 1 : null,
            'base_quantity' => '1',
            'base_unit' => CatalogItem::UNIT_UNIT,
            'commercial_unit_factor' => null,
            'effective_from' => null,
            'notes' => null,
            'activated_at' => $isActive ? now() : null,
            'activated_by' => $isActive ? $user?->id : null,
            'inactivated_at' => null,
            'inactivated_by' => null,
            'created_by' => $user?->id,
            'updated_by' => $user?->id,
        ]);
    }

    /**
     * Fotografia do registro e das escolhas, para comparação antes/depois.
     *
     * Compara **todos** os campos, inclusive `updated_at`/`updated_by`: uma
     * escrita recusada que tocasse a auditoria apareceria aqui.
     *
     * @return array{row: array<string, mixed>, choices: array<int, array<string, mixed>>}
     */
    private function configurationSnapshot(int $id): array
    {
        $row = DB::table('quote_item_configurations')->where('id', $id)->first();

        $choices = DB::table('quote_item_configuration_choices')
            ->where('quote_item_configuration_id', $id)
            ->orderBy('id')
            ->get()
            ->map(static fn (object $choice): array => (array) $choice)
            ->values()
            ->all();

        return [
            'row' => $row !== null ? (array) $row : [],
            'choices' => $choices,
        ];
    }

    /**
     * Identidades (chaves `id`) presentes em qualquer profundidade do payload.
     *
     * Percorre o JSON de `/options` coletando **somente** valores sob a chave
     * `id` — que é onde item, atributo e opção se identificam. Coletar todo
     * número do payload daria falso positivo (`position` de 1 a 5 pode coincidir
     * com um id pequeno no banco de testes).
     *
     * @param  array<int|string, mixed>  $payload
     * @return array<int, int>
     */
    private function collectIdentityIds(array $payload): array
    {
        $ids = [];
        $this->walkIdentityIds($payload, $ids);

        return array_values(array_unique($ids));
    }

    /**
     * @param  array<int, int>  $ids
     */
    private function walkIdentityIds(mixed $node, array &$ids): void
    {
        if (!is_array($node)) {
            return;
        }

        foreach ($node as $key => $value) {
            if ($key === 'id' && (is_int($value) || (is_string($value) && ctype_digit($value)))) {
                $ids[] = (int) $value;
            }

            $this->walkIdentityIds($value, $ids);
        }
    }

    /**
     * Ids que identificam o fixture: item, os cinco atributos e as duas opções.
     *
     * @param  array<string, mixed>  $fixture
     * @return array<int, int>
     */
    private function fixtureIdentityIds(array $fixture): array
    {
        $ids = [(int) $fixture['item']->id];

        foreach ($fixture['attributes'] as $attribute) {
            $ids[] = (int) $attribute->id;
        }

        foreach ($fixture['options'] as $option) {
            $ids[] = (int) $option->id;
        }

        return array_values(array_unique($ids));
    }
}
