<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Materials\Models\Material;
use App\Modules\Materials\Models\MaterialCategory;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\ProductionModels\Exceptions\IntegrityBlockedException;
use App\Modules\ProductionModels\Models\ProductionModel;
use App\Modules\ProductionModels\Models\ProductionModelRevision;
use App\Modules\ProductionModels\Services\ProductionModelPublicationService;
use App\Modules\ProductionModels\Services\ProductionModelService;
use App\Modules\ProductionModels\Support\ProductionModelContentHasher;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * SPEC GRAF-FT-MODELO-F2 §5.9 (tabela §7.2) — ciclo editorial do modelo.
 *
 * Cada teste declara, no docblock, o identificador `T-F2-xx` **do contrato** e a
 * prova que ele carrega; os casos complementares (`C-F2-x`) cobrem regras que a
 * §7.2 não numerou (ordem das vagas de trabalho, listagem/detalhe, permissão por
 * habilidade) e não substituem nenhum `T-`.
 *
 * Tudo passa pelo caminho de produto (HTTP com token real): abertura de revisão
 * a partir da publicada, envio para análise com prova de conteúdo, publicação
 * com segregação de funções, devolução para rascunho, suspensão/retomada/
 * arquivamento, diagnóstico de integridade, isolamento multiempresa e auditoria.
 *
 * **Rodada FIX-01 (D-01…D-12, C-1…C-3):** os casos abaixo já assertam o
 * contrato corrigido — `422` com a mensagem congelada de §2.8, `content_hash`
 * **preservado** na devolução (§2.5, `I-R6`), `publish` respondendo o
 * `detail()` do modelo (§2.4 linha 258), `GET /integrity` de modelo arquivado
 * em `200` (§2.10 linha 402), ações de auditoria `production_model.submitted` /
 * `production_model.rejected` (§5.4) e `POST /{id}/revisions` exigindo `create`
 * (§2.10 linha 399). `T-F2-20` assere `data.ready` — o `can_publish` do texto do
 * contrato é errata (C-1): o campo publicado é `ready`, e nenhum campo novo
 * entra no payload.
 *
 * Dois atores por fixture (`editor` e `reviewer`, no mesmo grupo e com as mesmas
 * permissões) porque a segregação de funções da §5.6 é uma regra de **pessoa**,
 * não de perfil: o mesmo grupo pode enviar e publicar, desde que por usuários
 * diferentes.
 *
 * `asUser()` descarta os guards a cada troca de ator — sem isso o `RequestGuard`
 * do Sanctum devolveria o usuário da requisição anterior e o teste de segregação
 * passaria por engano.
 */
class ProductionModelsWorkflowTest extends TestCase
{
    use DatabaseTransactions;

    /**
     * `T-F2-01` — `test_nova_revisao_clona_conteudo_da_publicada`.
     *
     * `POST /{id}/revisions` em modelo publicado: `revision_number = max+1`,
     * `status = draft`, `draft_guard = 1`, conteúdo clonado (etapas, recursos,
     * materiais e variáveis), `source_*` nulo e `content_hash = null` — o hash
     * nasce no `submit` (§5.3).
     */
    public function test_nova_revisao_clona_conteudo_da_publicada(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);

        $response = $this->nextRevision($fixture, $published)->assertCreated();

        $revisionId = (int) $response->json('data.revision.id');

        $response
            ->assertJsonPath('data.model.id', $published['model_id'])
            ->assertJsonPath('data.model.status', ProductionModel::STATUS_PUBLISHED)
            ->assertJsonPath('data.revision.revision_number', 2)
            ->assertJsonPath('data.revision.status', ProductionModelRevision::STATUS_DRAFT)
            ->assertJsonPath('data.revision.is_editable', true)
            ->assertJsonPath('data.revision.is_in_review', false)
            ->assertJsonPath('data.revision.content_hash', null)
            ->assertJsonPath('data.revision.has_content_hash', false)
            ->assertJsonPath('data.revision.base_quantity', '1000.0000')
            ->assertJsonPath('data.revision.base_unit', 'thousand')
            ->assertJsonPath('data.revision.stages_count', 1)
            ->assertJsonPath('data.revision.resources_count', 1)
            ->assertJsonPath('data.revision.materials_count', 1)
            ->assertJsonPath('message', 'Nova revisão aberta em rascunho.');

        self::assertNotSame($published['revision_id'], $revisionId);

        $draft = DB::table('production_model_revisions')->where('id', $revisionId)->first();

        self::assertSame(ProductionModelRevision::STATUS_DRAFT, $draft->status);
        self::assertSame(1, (int) $draft->draft_guard);
        self::assertNull($draft->published_guard);
        self::assertNull($draft->content_hash);
        self::assertNull($draft->submitted_at);

        // `source_*` é rastro da promoção (§5.4): a revisão derivada de outra
        // revisão não herda procedência de ficha técnica.
        self::assertNull($draft->source_technical_sheet_id);
        self::assertNull($draft->source_technical_sheet_version_id);

        // A publicada continua intacta: abrir rascunho não despublica nada.
        $source = DB::table('production_model_revisions')
            ->where('id', $published['revision_id'])
            ->first();

        self::assertSame(ProductionModelRevision::STATUS_PUBLISHED, $source->status);
        self::assertSame(1, (int) $source->published_guard);

        $model = DB::table('production_models')->where('id', $published['model_id'])->first();

        self::assertSame(ProductionModel::STATUS_PUBLISHED, $model->status);
        self::assertSame($published['revision_id'], (int) $model->published_revision_id);
    }

    /**
     * `T-F2-03` — `test_nova_revisao_exige_revisao_publicada`.
     *
     * Modelo em `draft` (nunca publicado) → `409 no_published_revision`; modelo
     * **suspenso** é aceito, porque tem revisão publicada, e a publicação da
     * revisão nova **não** retoma o modelo (§2.4, passo 3).
     */
    public function test_nova_revisao_exige_revisao_publicada(): void
    {
        $fixture = $this->fixture();
        $model = $this->createModel($fixture);

        $this->nextRevision($fixture, $model)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NO_PUBLISHED_REVISION_MESSAGE);

        self::assertSame(1, ProductionModelRevision::query()
            ->where('production_model_id', $model['model_id'])
            ->count());

        // Suspenso tem publicação: abrir a próxima revisão continua valendo.
        $published = $this->publishedModel($fixture);

        $this->changeStatus($fixture, $published, 'suspended', 'Recurso em manutenção.')
            ->assertOk();

        $response = $this->nextRevision($fixture, $published)->assertCreated();

        $draft = [
            'model_id' => (int) $response->json('data.model.id'),
            'revision_id' => (int) $response->json('data.revision.id'),
        ];

        self::assertSame(2, $response->json('data.revision.revision_number'));

        $this->submit($fixture, $draft)->assertOk();

        // Publicar dentro do suspenso mantém `suspended`: retomar é ato explícito.
        $this->publish($fixture, $draft)
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_SUSPENDED)
            ->assertJsonPath('data.published_revision_id', $draft['revision_id']);

        self::assertSame(
            ProductionModelRevision::STATUS_ARCHIVED,
            DB::table('production_model_revisions')
                ->where('id', $published['revision_id'])
                ->value('status')
        );
    }

    /**
     * `T-F2-02` — `test_segundo_rascunho_responde_409_e_nao_500`.
     *
     * A vaga de trabalho é única: com rascunho aberto, a segunda chamada é
     * `409 draft_revision_exists` — **não** `500` de `draft_guard` — e não cria
     * linha; a terceira continua `409` (o estado não muda).
     */
    public function test_segundo_rascunho_responde_409_e_nao_500(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);

        $this->nextRevision($fixture, $published)->assertCreated()->assertJsonPath('data.model.id', $published['model_id']);

        $this->nextRevision($fixture, $published)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::DRAFT_REVISION_EXISTS_MESSAGE);

        $this->nextRevision($fixture, $published)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::DRAFT_REVISION_EXISTS_MESSAGE);

        self::assertSame(1, ProductionModelRevision::query()
            ->where('production_model_id', $published['model_id'])
            ->where('status', ProductionModelRevision::STATUS_DRAFT)
            ->count());

        self::assertSame(2, ProductionModelRevision::query()
            ->where('production_model_id', $published['model_id'])
            ->count());
    }

    /**
     * `C-F2-1` — a análise pendente também ocupa a vaga (§3.2, ordem das vagas
     * de trabalho: rascunho primeiro, depois análise).
     *
     * Revisão em análise impede abrir revisão nova e a recusa é a da vaga, com
     * a mensagem herdada da F1 — nunca `500` do `published_guard`.
     */
    public function test_next_revision_rejects_when_review_is_pending(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);

        $draft = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $draft)->assertOk();

        $this->nextRevision($fixture, $published)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::REVISION_IN_REVIEW_MESSAGE);

        self::assertSame(1, ProductionModelRevision::query()
            ->where('production_model_id', $published['model_id'])
            ->where('status', ProductionModelRevision::STATUS_IN_REVIEW)
            ->count());
    }

    /**
     * `T-F2-04` — `test_nova_revisao_em_modelo_arquivado_responde_409`.
     *
     * Modelo arquivado é histórico: `409 archived_is_terminal`, nenhuma revisão
     * criada e o próprio modelo permanece `archived` (§2.4, passo 2).
     */
    public function test_nova_revisao_em_modelo_arquivado_responde_409(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);

        $this->changeStatus($fixture, $published, 'archived', 'Modelo substituído pelo novo roteiro.')->assertOk();

        $this->nextRevision($fixture, $published)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::ARCHIVED_READONLY_MESSAGE);

        self::assertSame(1, ProductionModelRevision::query()
            ->where('production_model_id', $published['model_id'])
            ->count());

        self::assertSame(
            ProductionModel::STATUS_ARCHIVED,
            DB::table('production_models')->where('id', $published['model_id'])->value('status')
        );
    }

    /**
     * `T-F2-05` — `test_submit_move_para_in_review_e_grava_hash`.
     *
     * `draft → in_review` com prova de conteúdo verificável: `content_hash`
     * sha256 de 64 hex, `submitted_by`/`submitted_at` preenchidos, guardas
     * liberadas e o envelope devolvendo o diagnóstico que autorizou o envio
     * (`data.integrity.ready = true`, §2.3).
     */
    public function test_submit_move_para_in_review_e_grava_hash(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        $response = $this->submit($fixture, $draft)->assertOk();

        $hash = (string) $response->json('data.revision.content_hash');

        $response
            ->assertJsonPath('data.revision.status', ProductionModelRevision::STATUS_IN_REVIEW)
            ->assertJsonPath('data.revision.is_in_review', true)
            ->assertJsonPath('data.revision.is_editable', false)
            ->assertJsonPath('data.revision.has_content_hash', true)
            ->assertJsonPath('message', 'Revisão enviada para análise.')
            // §2.3: o `submit` devolve o diagnóstico que autorizou o envio.
            ->assertJsonPath('data.integrity.ready', true)
            ->assertJsonPath('data.integrity.blockers', []);

        self::assertMatchesRegularExpression('/^[0-9a-f]{64}$/', $hash);

        $row = DB::table('production_model_revisions')->where('id', $draft['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_IN_REVIEW, $row->status);
        self::assertSame($hash, $row->content_hash);
        self::assertSame((int) $fixture['editor']->id, (int) $row->submitted_by);
        self::assertNotNull($row->submitted_at);
        self::assertNull($row->draft_guard);
        self::assertNull($row->published_guard);

        // O hash gravado é verificável contra o conteúdo atual (`hasher::matches`).
        $hasher = $this->app->make(ProductionModelContentHasher::class);

        self::assertTrue($hasher->matches(
            ProductionModel::query()->find($published['model_id']),
            ProductionModelRevision::query()->find($draft['revision_id'])
        ));

        // Enviar não publica: o modelo continua no estado em que estava.
        self::assertSame(
            ProductionModel::STATUS_PUBLISHED,
            DB::table('production_models')->where('id', $published['model_id'])->value('status')
        );
    }

    /**
     * `T-F2-07` — `test_submit_bloqueado_por_integridade_lista_os_codigos`.
     *
     * `422` no formato de §2.8: mensagem congelada
     * (`IntegrityBlockedException::MESSAGE`), `errors.integrity_blockers` com as
     * mensagens e `data.blockers` com `code`/`message`/`path` — as duas visões
     * concordam item a item (errata `C-2`: `data` é aditivo e serve à tela).
     * Nada é gravado: a revisão continua `draft`, sem hash, sem `submitted_*` e
     * sem evento de auditoria.
     */
    public function test_submit_bloqueado_por_integridade_lista_os_codigos(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        // Duas pendências em pontos distintos (§4.2): etapa sem tempo de
        // preparação e material sem quantidade — a ordem é a do documento.
        DB::table('production_model_stages')
            ->where('production_model_revision_id', $draft['revision_id'])
            ->update(['setup_time_minutes' => null]);

        DB::table('production_model_stage_materials')
            ->whereIn(
                'production_model_stage_id',
                DB::table('production_model_stages')
                    ->where('production_model_revision_id', $draft['revision_id'])
                    ->select('id')
            )
            ->update(['quantity' => 0]);

        $auditBefore = DB::table('audit_log')->count();

        $response = $this->submit($fixture, $draft)
            ->assertStatus(422)
            ->assertJsonPath('data.ready', false)
            ->assertJsonPath('data.blockers.0.code', 'stage.setup_time_missing')
            ->assertJsonPath('data.blockers.0.path', 'stages.0.setup_time_minutes')
            ->assertJsonPath('data.blockers.1.code', 'material.quantity_missing')
            ->assertJsonPath('data.blockers.1.path', 'stages.0.materials.0.quantity')
            ->assertJsonPath('message', IntegrityBlockedException::MESSAGE);

        $blockers = $response->json('data.blockers');
        $messages = $response->json('errors.integrity_blockers');

        self::assertIsArray($blockers);
        self::assertCount(2, $blockers);
        self::assertIsArray($messages);
        self::assertCount(2, $messages);
        self::assertSame(array_column($blockers, 'message'), $messages);
        self::assertSame(
            'Etapa 1: o tempo de preparação não foi declarado.',
            $messages[0]
        );

        $row = DB::table('production_model_revisions')->where('id', $draft['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_DRAFT, $row->status);
        self::assertSame(1, (int) $row->draft_guard);
        self::assertNull($row->content_hash);
        self::assertNull($row->submitted_at);
        self::assertNull($row->submitted_by);

        self::assertSame(0, DB::table('audit_log')->count() - $auditBefore);
    }

    /**
     * `T-F2-06` — `test_submit_exige_rascunho`.
     *
     * Só `draft` é enviado: publicada e em análise respondem
     * `409 revision_not_draft` e a revisão em análise mantém a prova do primeiro
     * envio (§2.3, tabela de pré-condições).
     */
    public function test_submit_exige_rascunho(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);

        $this->submit($fixture, $published)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_DRAFT_MESSAGE);

        $draft = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $draft)->assertOk();

        $this->submit($fixture, $draft)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_DRAFT_MESSAGE);

        // A revisão em análise continua com a prova do primeiro envio.
        $row = DB::table('production_model_revisions')->where('id', $draft['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_IN_REVIEW, $row->status);
        self::assertNotNull($row->content_hash);
    }

    /**
     * `C-F2-2` — `test_pending_review_is_reported_in_listing_and_detail` (§2.1).
     *
     * A análise pendente aparece na lista e no detalhe: `pending_review_count`,
     * `has_pending_review`, `in_review_revision_id` e `is_in_review` por revisão.
     */
    public function test_pending_review_is_reported_in_listing_and_detail(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $draft)->assertOk();

        $listing = $this->asUser($fixture['editor_token'])
            ->getJson('/api/v1/production-models')
            ->assertOk();

        $row = collect($listing->json('data'))->firstWhere('id', $published['model_id']);

        self::assertIsArray($row);
        self::assertSame(1, $row['pending_review_count']);
        self::assertTrue($row['has_pending_review']);
        self::assertSame(2, $row['revisions_count']);
        // `working_revision` é o **rascunho**; em análise o campo fica nulo e a
        // pendência aparece em `pending_review_count` (§2.1).
        self::assertNull($row['working_revision']);

        $detail = $this->asUser($fixture['editor_token'])
            ->getJson('/api/v1/production-models/' . $published['model_id'])
            ->assertOk();

        self::assertSame($draft['revision_id'], $detail->json('data.in_review_revision_id'));
        // No detalhe a mesma distinção: `working_revision_id` é o rascunho e, em
        // análise, só `in_review_revision_id` aponta para a revisão viva.
        self::assertNull($detail->json('data.working_revision_id'));

        $revisions = collect($detail->json('data.revisions'))->keyBy('id');

        self::assertTrue($revisions[$draft['revision_id']]['is_in_review']);
        self::assertFalse($revisions[$published['revision_id']]['is_in_review']);
        self::assertTrue($revisions[$published['revision_id']]['is_published']);

        // Depois de publicar, a pendência deixa de existir.
        $this->publish($fixture, $draft)->assertOk();

        $after = $this->asUser($fixture['editor_token'])
            ->getJson('/api/v1/production-models')
            ->assertOk();

        $updated = collect($after->json('data'))->firstWhere('id', $published['model_id']);

        self::assertSame(0, $updated['pending_review_count']);
        self::assertFalse($updated['has_pending_review']);
    }

    /**
     * `T-F2-08` — `test_publish_arquiva_anterior_e_atualiza_modelo`.
     *
     * Publicar promove a revisão alvo, arquiva a anterior e move o ponteiro do
     * modelo — e responde o `detail()` do modelo (§2.4 linha 272), não o
     * envelope da revisão. A revisão substituída continua no histórico.
     */
    public function test_publish_arquiva_anterior_e_atualiza_modelo(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $draft)->assertOk();

        $response = $this->publish($fixture, $draft)
            ->assertOk()
            ->assertJsonPath('message', 'Revisão publicada com sucesso.')
            ->assertJsonPath('data.id', $published['model_id'])
            ->assertJsonPath('data.status', ProductionModel::STATUS_PUBLISHED)
            ->assertJsonPath('data.published_revision_id', $draft['revision_id'])
            // §2.11 — o número publicado vem no detalhe, sem a tela varrer a lista.
            ->assertJsonPath('data.published_revision_number', 2)
            ->assertJsonPath('data.revisions_count', 2)
            // Envelope de revisão **não** é a resposta: `data.model` não existe.
            ->assertJsonMissingPath('data.model')
            ->assertJsonMissingPath('data.revision');

        $revisions = collect($response->json('data.revisions'))->keyBy('id');

        self::assertSame(ProductionModelRevision::STATUS_PUBLISHED, $revisions[$draft['revision_id']]['status']);
        self::assertTrue($revisions[$draft['revision_id']]['is_published']);
        self::assertFalse($revisions[$draft['revision_id']]['is_in_review']);
        self::assertFalse($revisions[$draft['revision_id']]['is_editable']);
        self::assertSame((int) $fixture['reviewer']->id, $revisions[$draft['revision_id']]['published_by']);
        self::assertSame((int) $fixture['editor']->id, $revisions[$draft['revision_id']]['submitted_by']);
        self::assertNotNull($revisions[$draft['revision_id']]['published_at']);
        self::assertSame(
            ProductionModelRevision::STATUS_ARCHIVED,
            $revisions[$published['revision_id']]['status']
        );

        $new = DB::table('production_model_revisions')->where('id', $draft['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_PUBLISHED, $new->status);
        self::assertSame(1, (int) $new->published_guard);
        self::assertNull($new->draft_guard);
        self::assertSame((int) $fixture['reviewer']->id, (int) $new->published_by);
        self::assertNotNull($new->published_at);
        self::assertNotNull($new->content_hash);

        $previous = DB::table('production_model_revisions')
            ->where('id', $published['revision_id'])
            ->first();

        self::assertSame(ProductionModelRevision::STATUS_ARCHIVED, $previous->status);
        self::assertNull($previous->published_guard);

        $model = DB::table('production_models')->where('id', $published['model_id'])->first();

        self::assertSame(ProductionModel::STATUS_PUBLISHED, $model->status);
        self::assertSame($draft['revision_id'], (int) $model->published_revision_id);

        // Só uma publicada por modelo — a vaga única do índice.
        self::assertSame(1, ProductionModelRevision::query()
            ->where('production_model_id', $published['model_id'])
            ->where('status', ProductionModelRevision::STATUS_PUBLISHED)
            ->count());
    }

    /**
     * `T-F2-09` — `test_primeiro_publish_nao_arquiva_ninguem`.
     *
     * Primeira publicação (`draft → published`) não arquiva ninguém: só a
     * revisão alvo existe e não há `archived_revision_id` na auditoria.
     */
    public function test_primeiro_publish_nao_arquiva_ninguem(): void
    {
        $fixture = $this->fixture();
        $model = $this->createModel($fixture);

        $this->submit($fixture, $model)->assertOk();

        $this->publish($fixture, $model)
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_PUBLISHED)
            ->assertJsonPath('data.published_revision_id', $model['revision_id'])
            ->assertJsonPath('data.published_revision_number', 1)
            ->assertJsonPath('data.revisions_count', 1);

        self::assertSame(0, ProductionModelRevision::query()
            ->where('production_model_id', $model['model_id'])
            ->where('status', ProductionModelRevision::STATUS_ARCHIVED)
            ->count());

        $log = DB::table('audit_log')
            ->where('action', 'production_model.published')
            ->where('entity_id', $model['model_id'])
            ->orderByDesc('id')
            ->first();

        self::assertNotNull($log);

        $after = json_decode((string) $log->after_json, true);
        $before = json_decode((string) $log->before_json, true);

        self::assertNull($after['archived_revision_id']);
        self::assertNull($before['published_revision_id']);
        self::assertSame($model['revision_id'], (int) $after['published_revision_id']);
    }

    /**
     * `T-F2-12` — conteúdo alterado depois do envio não publica: `409`
     * `production_model.content_changed` (§2.4, passo 5), revisão continua em
     * análise e o ponteiro publicado não se move.
     */
    public function test_publish_detecta_conteudo_alterado(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $draft)->assertOk();

        // Simula escrita fora do fluxo editorial (script, importação, correção
        // manual no banco): o hash do envio deixa de corresponder ao conteúdo.
        DB::table('production_model_revisions')
            ->where('id', $draft['revision_id'])
            ->update(['base_quantity' => 500]);

        $this->publish($fixture, $draft)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::CONTENT_CHANGED_MESSAGE);

        $row = DB::table('production_model_revisions')->where('id', $draft['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_IN_REVIEW, $row->status);
        self::assertNull($row->published_guard);

        $model = DB::table('production_models')->where('id', $published['model_id'])->first();

        self::assertSame($published['revision_id'], (int) $model->published_revision_id);
    }

    /**
     * `T-F2-10` — segregação de funções: quem enviou não publica (`403`
     * `production_model.segregation_required`, §5.2), e a regra é de **pessoa**:
     * outro usuário do mesmo grupo publica a mesma revisão.
     */
    public function test_publish_do_proprio_autor_responde_403(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $draft)->assertOk();

        $this->publish($fixture, $draft, $fixture['editor_token'])
            ->assertStatus(403)
            ->assertJsonPath('message', ProductionModelPublicationService::SEGREGATION_MESSAGE);

        $row = DB::table('production_model_revisions')->where('id', $draft['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_IN_REVIEW, $row->status);
        self::assertNull($row->published_by);

        // O outro usuário do mesmo grupo publica: a regra é de pessoa, não de perfil.
        $this->publish($fixture, $draft, $fixture['reviewer_token'])
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_PUBLISHED)
            ->assertJsonPath('data.published_revision_id', $draft['revision_id']);
    }

    /**
     * `T-F2-11` — publicar exige revisão em análise: rascunho e publicada
     * respondem `409 production_model.revision_not_in_review` (§3.2).
     */
    public function test_publish_exige_in_review(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        $this->publish($fixture, $draft)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_IN_REVIEW_MESSAGE);

        $this->publish($fixture, $published)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_IN_REVIEW_MESSAGE);

        $row = DB::table('production_model_revisions')->where('id', $draft['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_DRAFT, $row->status);
        self::assertNull($row->content_hash);
    }

    /**
     * `T-F2-13` — a integridade é reavaliada na publicação: alvo inativado
     * depois do envio bloqueia com `422` e **rollback total** — modelo, revisões
     * e hash idênticos ao estado anterior (§2.4, passo 6).
     */
    public function test_publish_bloqueado_por_integridade_nao_escreve(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $draft)->assertOk();

        // Inativar o recurso não altera o conteúdo da revisão (o hash continua
        // válido), só o cadastro-alvo: o portão de integridade é quem pega.
        ProductiveResource::query()
            ->whereKey($fixture['resource']->id)
            ->update(['status' => ProductiveResource::STATUS_INACTIVE]);

        $response = $this->publish($fixture, $draft)
            ->assertStatus(422)
            ->assertJsonPath('data.ready', false)
            ->assertJsonPath('data.blockers.0.code', 'stage.resource_inactive')
            ->assertJsonPath('data.blockers.0.path', 'stages.0.resources.0.productive_resource_id');

        self::assertSame(
            'Etapa 1: o recurso Impressora de formato amplo está ausente ou inativo.',
            $response->json('errors.integrity_blockers.0')
        );

        $row = DB::table('production_model_revisions')->where('id', $draft['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_IN_REVIEW, $row->status);
        self::assertNull($row->published_guard);
        self::assertNotNull($row->content_hash);

        $model = DB::table('production_models')->where('id', $published['model_id'])->first();

        self::assertSame($published['revision_id'], (int) $model->published_revision_id);
    }

    /**
     * `C-F2-3` — publicar não retoma: modelo suspenso continua suspenso e
     * fora do seletor até a retomada explícita (§2.4, passo 3; `D-F2-03`).
     */
    public function test_publish_keeps_suspended_model_suspended(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $draft)->assertOk();

        $this->changeStatus($fixture, $published, 'suspended', 'Aguardando revisão do roteiro.')
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_SUSPENDED);

        $this->assertOptionsContain($fixture, $published['model_id'], false);

        // Publicar devolve o `detail()` do modelo (§2.4 linha 272): o status do
        // modelo vem em `data.status`, não em `data.model`.
        $this->publish($fixture, $draft)
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_SUSPENDED)
            ->assertJsonPath('data.published_revision_id', $draft['revision_id']);

        self::assertSame(
            $draft['revision_id'],
            (int) DB::table('production_models')->where('id', $published['model_id'])->value('published_revision_id')
        );

        $this->assertOptionsContain($fixture, $published['model_id'], false);

        $this->changeStatus($fixture, $published, 'published')
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_PUBLISHED);

        $this->assertOptionsContain($fixture, $published['model_id'], true, $draft['revision_id']);
    }

    /**
     * `T-F2-14` — devolver para rascunho libera a vaga, **preserva o
     * `content_hash`** (errata `C-2`: a prova do que foi analisado não se
     * apaga) e devolve a revisão ao `PUT` (§2.6).
     */
    public function test_reject_devolve_para_rascunho(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        $submittedHash = $this->submit($fixture, $draft)
            ->assertOk()
            ->json('data.revision.content_hash');

        self::assertIsString($submittedHash);

        $response = $this->reject($fixture, $draft, 'Ajustar o consumo do material.')->assertOk();

        $response
            ->assertJsonPath('data.revision.status', ProductionModelRevision::STATUS_DRAFT)
            ->assertJsonPath('data.revision.is_editable', true)
            ->assertJsonPath('data.revision.is_in_review', false)
            // A devolução limpa quem enviou, mas **não** a prova de integridade.
            ->assertJsonPath('data.revision.content_hash', $submittedHash)
            ->assertJsonPath('data.revision.has_content_hash', true)
            ->assertJsonPath('data.revision.submitted_at', null)
            ->assertJsonPath('data.revision.submitted_by', null)
            ->assertJsonPath('message', 'Revisão devolvida para correção.');

        $row = DB::table('production_model_revisions')->where('id', $draft['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_DRAFT, $row->status);
        self::assertSame(1, (int) $row->draft_guard);
        self::assertNull($row->published_guard);
        self::assertSame($submittedHash, $row->content_hash);
        self::assertNull($row->submitted_at);
        self::assertNull($row->submitted_by);

        // Devolvida, a revisão volta a aceitar edição de conteúdo (§3.1).
        $this->putContent($fixture, $draft, array_merge($this->contentPayload($fixture), [
            'notes' => 'Ajustado depois da devolução.',
        ]))->assertOk();

        // E a vaga volta a aceitar envio — agora pelo outro usuário.
        $this->submit($fixture, $draft, $fixture['reviewer_token'])
            ->assertOk()
            ->assertJsonPath('data.revision.status', ProductionModelRevision::STATUS_IN_REVIEW);

        $this->publish($fixture, $draft, $fixture['editor_token'])
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_PUBLISHED)
            ->assertJsonPath('data.published_revision_id', $draft['revision_id']);
    }

    /**
     * `T-F2-15` — devolver exige motivo e outro usuário (`422`, `403`, `409`),
     * não escreve em nenhuma recusa e audita `production_model.rejected` com o
     * motivo no `after` (§2.6; `C-3`).
     */
    public function test_reject_exige_motivo_e_audita(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $draft)->assertOk();

        $this->reject($fixture, $draft, '')
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['reason']]);

        $this->reject($fixture, $draft, 'Faltou a unidade do material.', $fixture['editor_token'])
            ->assertStatus(403)
            ->assertJsonPath('message', ProductionModelPublicationService::SEGREGATION_MESSAGE);

        // Nem motivo vazio nem segregação escreveram nada.
        $row = DB::table('production_model_revisions')->where('id', $draft['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_IN_REVIEW, $row->status);
        self::assertNotNull($row->content_hash);

        // Estado: revisão que não está em análise não pode ser devolvida.
        $this->reject($fixture, $published, 'Devolver publicada.', $fixture['editor_token'])
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_IN_REVIEW_MESSAGE);

        // Payload inventado não vira escrita silenciosa.
        $this->asUser($fixture['reviewer_token'])
            ->postJson($this->revisionUrl($draft) . '/reject', [
                'reason' => 'Ajustar o roteiro.',
                'company_id' => $fixture['company']->id,
            ])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['company_id']]);

        // Caminho feliz: motivo obrigatório vai para o `after` do evento.
        $this->reject($fixture, $draft, 'Ajustar o roteiro.', $fixture['reviewer_token'])->assertOk();

        $audit = DB::table('audit_log')
            ->where('action', 'production_model.rejected')
            ->where('entity_id', $draft['revision_id'])
            ->orderByDesc('id')
            ->first();

        self::assertNotNull($audit);
        self::assertSame('production_model_revision', $audit->entity);
        self::assertSame($fixture['company']->id, (int) $audit->company_id);

        $after = json_decode((string) $audit->after_json, true);

        self::assertSame(ProductionModelRevision::STATUS_DRAFT, $after['status']);
        self::assertSame('Ajustar o roteiro.', $after['reason']);
    }

    /**
     * `C-F2-4` — vocabulário fechado de `/status`: pré-condição de cada
     * transição, motivo obrigatório no arquivamento e estados proibidos.
     *
     * Complementa `T-F2-16`/`T-F2-17` (que provam o **efeito** de suspender e
     * retomar sobre o modelo e a revisão publicada) e `T-F2-18` (arquivado é
     * terminal): aqui o alvo são os portões de **entrada** — `draft` não é
     * transição manual e arquivado não volta para nenhum estado.
     */
    public function test_status_transitions_guard_suspend_resume_and_archive(): void
    {
        $fixture = $this->fixture();
        $draftOnly = $this->createModel($fixture);

        // Rascunho nunca publicado não tem o que suspender.
        $this->changeStatus($fixture, $draftOnly, 'suspended')
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NO_PUBLISHED_REVISION_MESSAGE);

        $published = $this->publishedModel($fixture);

        // Retomar exige estar suspenso.
        $this->changeStatus($fixture, $published, 'published')
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_SUSPENDED_MODEL_MESSAGE);

        $this->changeStatus($fixture, $published, 'suspended', 'Recurso em manutenção.')
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_SUSPENDED)
            ->assertJsonPath('message', 'Modelo suspenso. A publicação anterior fica indisponível para uso.');

        $suspended = DB::table('production_models')->where('id', $published['model_id'])->first();

        self::assertNotNull($suspended->suspended_at);
        self::assertSame((int) $fixture['editor']->id, (int) $suspended->suspended_by);
        self::assertSame(
            $published['revision_id'],
            (int) $suspended->published_revision_id,
            'Suspender não despublica: a revisão publicada continua registrada.'
        );

        // Suspender de novo: já não está publicado.
        $this->changeStatus($fixture, $published, 'suspended')
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_PUBLISHED_MODEL_MESSAGE);

        $this->changeStatus($fixture, $published, 'published')
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_PUBLISHED)
            ->assertJsonPath('data.suspended_at', null)
            ->assertJsonPath('message', 'Modelo retomado. A revisão publicada volta a valer.');

        $resumed = DB::table('production_models')->where('id', $published['model_id'])->first();

        self::assertNull($resumed->suspended_at);
        self::assertNull($resumed->suspended_by);

        // Arquivar é irreversível: exige motivo (`D-F2-05`).
        $this->changeStatus($fixture, $published, 'archived')
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['reason']]);

        self::assertSame(
            ProductionModel::STATUS_PUBLISHED,
            DB::table('production_models')->where('id', $published['model_id'])->value('status')
        );

        // `draft` não é transição manual: conteúdo tem rota própria.
        $this->changeStatus($fixture, $published, 'draft')
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['status']]);

        $this->changeStatus($fixture, $published, 'archived', 'Modelo substituído pelo M-900.')
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_ARCHIVED)
            ->assertJsonPath('message', 'Modelo arquivado. Ele fica apenas como histórico.');

        $archived = DB::table('production_models')->where('id', $published['model_id'])->first();

        self::assertNotNull($archived->archived_at);
        self::assertSame((int) $fixture['editor']->id, (int) $archived->archived_by);

        $audit = DB::table('audit_log')
            ->where('action', 'production_model.archived')
            ->where('entity_id', $published['model_id'])
            ->latest('id')
            ->first();

        self::assertNotNull($audit);
        self::assertSame((int) $fixture['editor']->id, (int) $audit->user_id);
        self::assertStringContainsString('Modelo substituído pelo M-900.', (string) $audit->after_json);

        // Arquivado não volta: nem retomada, nem suspensão.
        $this->changeStatus($fixture, $published, 'published')
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::ARCHIVED_READONLY_MESSAGE);
    }

    /**
     * `T-F2-16` — suspender modelo publicado: estado novo, carimbo de quem
     * suspendeu/motivo e **revisão publicada intacta** (§2.6; `AC-F2-05`).
     *
     * Suspender é ato operacional: tira o modelo do seletor de uso, mas não
     * despublica, não altera conteúdo e não apaga a prova de integridade — o que
     * foi publicado continua registrado para quando a operação voltar.
     */
    public function test_suspender_modelo_publicado(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);

        $before = DB::table('production_model_revisions')
            ->where('id', $published['revision_id'])
            ->first();

        self::assertNotNull($before->content_hash, 'A revisão publicada tem prova de conteúdo.');

        $this->changeStatus($fixture, $published, 'suspended', 'Recurso em manutenção preventiva.')
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_SUSPENDED)
            ->assertJsonPath('data.published_revision_id', $published['revision_id'])
            ->assertJsonPath('data.published_revision_number', 1)
            ->assertJsonPath('data.suspended_by', (int) $fixture['editor']->id)
            ->assertJsonPath('message', 'Modelo suspenso. A publicação anterior fica indisponível para uso.');

        $suspended = DB::table('production_models')
            ->where('id', $published['model_id'])
            ->first();

        self::assertSame(ProductionModel::STATUS_SUSPENDED, $suspended->status);
        self::assertNotNull($suspended->suspended_at);
        self::assertSame((int) $fixture['editor']->id, (int) $suspended->suspended_by);
        self::assertSame(
            $published['revision_id'],
            (int) $suspended->published_revision_id,
            'Suspender não despublica: o ponteiro para a revisão publicada continua.'
        );
        self::assertNull($suspended->archived_at);

        // Conteúdo publicado intacto: status, guard, hash e carimbo de publicação.
        $after = DB::table('production_model_revisions')
            ->where('id', $published['revision_id'])
            ->first();

        self::assertSame(ProductionModelRevision::STATUS_PUBLISHED, $after->status);
        self::assertSame(1, (int) $after->published_guard);
        self::assertSame($before->content_hash, $after->content_hash);
        self::assertSame((string) $before->published_at, (string) $after->published_at);
        self::assertSame((int) $before->published_by, (int) $after->published_by);

        // Auditoria com autor e motivo (§5.4): o ato é rastreável por pessoa.
        $audit = DB::table('audit_log')
            ->where('action', 'production_model.suspended')
            ->where('entity_id', $published['model_id'])
            ->latest('id')
            ->first();

        self::assertNotNull($audit);
        self::assertSame((int) $fixture['editor']->id, (int) $audit->user_id);

        $afterJson = json_decode((string) $audit->after_json, true);

        self::assertSame(ProductionModel::STATUS_SUSPENDED, $afterJson['status']);
        self::assertSame($published['revision_id'], $afterJson['published_revision_id']);
        self::assertSame('Recurso em manutenção preventiva.', $afterJson['reason']);
        self::assertSame(
            ProductionModel::STATUS_PUBLISHED,
            json_decode((string) $audit->before_json, true)['status']
        );

        // Sai do seletor de uso (F4 §4.1) — suspenso não é oferecido para uso.
        $this->assertOptionsContain($fixture, $published['model_id'], false);

        // Leitura continua: o histórico suspenso é consultável.
        $this->asUser($fixture['editor_token'])
            ->getJson('/api/v1/production-models/' . $published['model_id'])
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_SUSPENDED)
            ->assertJsonPath('data.published_revision_id', $published['revision_id']);
    }

    /**
     * `T-F2-17` — retomar modelo suspenso: limpa `suspended_at`/`suspended_by`,
     * preserva `published_revision_id` e não publica nada novo (§2.6).
     *
     * Retomar é ato explícito: a revisão publicada volta a valer exatamente como
     * estava — reaproveitar a retomada como "republicar" seria um caminho de
     * publicação sem segregação de funções.
     */
    public function test_retomar_modelo_suspenso(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);

        $before = DB::table('production_model_revisions')
            ->where('id', $published['revision_id'])
            ->first();

        $this->changeStatus($fixture, $published, 'suspended', 'Parada programada de energia.')
            ->assertOk();

        $this->changeStatus($fixture, $published, 'published')
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_PUBLISHED)
            ->assertJsonPath('data.suspended_at', null)
            ->assertJsonPath('data.suspended_by', null)
            ->assertJsonPath('data.published_revision_id', $published['revision_id'])
            ->assertJsonPath('message', 'Modelo retomado. A revisão publicada volta a valer.');

        $resumed = DB::table('production_models')
            ->where('id', $published['model_id'])
            ->first();

        self::assertSame(ProductionModel::STATUS_PUBLISHED, $resumed->status);
        self::assertNull($resumed->suspended_at);
        self::assertNull($resumed->suspended_by);
        self::assertSame($published['revision_id'], (int) $resumed->published_revision_id);

        // Retomar não cria nem republica: uma revisão, o mesmo hash, o mesmo
        // carimbo de publicação.
        self::assertSame(1, DB::table('production_model_revisions')
            ->where('production_model_id', $published['model_id'])
            ->count());

        $after = DB::table('production_model_revisions')
            ->where('id', $published['revision_id'])
            ->first();

        self::assertSame(ProductionModelRevision::STATUS_PUBLISHED, $after->status);
        self::assertSame(1, (int) $after->published_guard);
        self::assertSame($before->content_hash, $after->content_hash);
        self::assertSame((string) $before->published_at, (string) $after->published_at);

        // Auditoria do ato, com o estado anterior registrado no `before`.
        $audit = DB::table('audit_log')
            ->where('action', 'production_model.resumed')
            ->where('entity_id', $published['model_id'])
            ->latest('id')
            ->first();

        self::assertNotNull($audit);
        self::assertSame((int) $fixture['editor']->id, (int) $audit->user_id);
        self::assertSame(
            ProductionModel::STATUS_PUBLISHED,
            json_decode((string) $audit->after_json, true)['status']
        );
        self::assertSame(
            ProductionModel::STATUS_SUSPENDED,
            json_decode((string) $audit->before_json, true)['status']
        );

        // De volta ao seletor de uso, apontando para a **mesma** revisão.
        $this->assertOptionsContain($fixture, $published['model_id'], true, $published['revision_id']);
    }

    /**
     * `T-F2-18` — modelo arquivado é histórico: **as sete escritas** da F2
     * respondem `409` com a mensagem da guarda (`ARCHIVED_READONLY_MESSAGE`,
     * `ARCHIVED_LOCKED_MESSAGE` ou `ARCHIVED_DELETE_MESSAGE`, conforme a rota) e
     * a leitura continua funcionando — detalhe e `/integrity` em `200`, sem
     * evento de auditoria (§3.3, `D-08`).
     */
    public function test_modelo_arquivado_bloqueia_todas_as_escritas(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);

        $this->changeStatus($fixture, $published, 'archived', 'Fim da linha do produto.')
            ->assertOk();

        $archivedMessage = ProductionModelPublicationService::ARCHIVED_READONLY_MESSAGE;

        $this->openNextRevisionRaw($fixture, $published)
            ->assertStatus(409)
            ->assertJsonPath('message', $archivedMessage);

        $this->submit($fixture, $published)
            ->assertStatus(409)
            ->assertJsonPath('message', $archivedMessage);

        $this->publish($fixture, $published)
            ->assertStatus(409)
            ->assertJsonPath('message', $archivedMessage);

        $this->reject($fixture, $published, 'Devolver histórico.')
            ->assertStatus(409)
            ->assertJsonPath('message', $archivedMessage);

        // Arquivado é terminal também para o **modelo** (F1): `PUT` do cadastro,
        // `PUT` do conteúdo e `DELETE` fecham, cada um com a mensagem própria.
        $modelRow = DB::table('production_models')->where('id', $published['model_id'])->first();

        $this->asUser($fixture['editor_token'])
            ->putJson('/api/v1/production-models/' . $published['model_id'], [
                'code' => $modelRow->code,
                'name' => 'Nome novo em modelo arquivado',
                'productive_process_id' => (int) $modelRow->productive_process_id,
                'application_scope' => (string) $modelRow->application_scope,
            ])
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelService::ARCHIVED_LOCKED_MESSAGE);

        $this->putContent($fixture, $published, $this->contentPayload($fixture))
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelService::ARCHIVED_LOCKED_MESSAGE);

        $this->asUser($fixture['editor_token'])
            ->deleteJson('/api/v1/production-models/' . $published['model_id'])
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelService::ARCHIVED_DELETE_MESSAGE);

        // Arquivar de novo não é atalho para reabrir: a guarda vem antes do
        // vocabulário de transições (idempotência de §5.6 não vale para arquivo).
        $this->changeStatus($fixture, $published, 'archived', 'De novo.')
            ->assertStatus(409)
            ->assertJsonPath('message', $archivedMessage);

        // **Leitura continua aberta** (`D-08`): o histórico é consultável e o
        // diagnóstico responde `200` — é leitura pura e não audita (§5.4).
        $auditBefore = DB::table('audit_log')->count();

        $integrity = $this->asUser($fixture['editor_token'])
            ->getJson('/api/v1/production-models/' . $published['model_id'] . '/integrity')
            ->assertOk()
            ->assertJsonPath('data.model_id', $published['model_id'])
            ->assertJsonPath('data.revision_id', $published['revision_id'])
            ->assertJsonPath('data.revision_status', ProductionModelRevision::STATUS_PUBLISHED)
            ->assertJsonPath('data.ready', true);

        self::assertSame([], $integrity->json('data.blockers'));
        self::assertSame($auditBefore, DB::table('audit_log')->count());

        // Nenhuma revisão nova nasceu e a publicada segue intacta.
        self::assertSame(1, DB::table('production_model_revisions')
            ->where('production_model_id', $published['model_id'])
            ->count());

        $revision = DB::table('production_model_revisions')->where('id', $published['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_PUBLISHED, $revision->status);
        self::assertSame(1, (int) $revision->published_guard);

        // Leitura: o histórico continua acessível para consulta e conferência.
        $detail = $this->asUser($fixture['editor_token'])
            ->getJson('/api/v1/production-models/' . $published['model_id'])
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_ARCHIVED)
            ->assertJsonPath('data.published_revision_id', $published['revision_id']);

        self::assertNotNull($detail->json('data.archived_at'));
        self::assertSame(1, $detail->json('data.revisions_count'));

        // Fora do seletor de uso (F4): arquivado não é oferecido.
        $this->assertOptionsContain($fixture, $published['model_id'], false);
    }

    /**
     * `T-F2-19` — `publish` e abertura de revisão não se travam: em qualquer das
     * duas ordens, uma operação vence e a outra recebe `409` de estado — nunca
     * `500` de deadlock nem revisão duplicada (§5.7).
     *
     * Todos os comandos travam o **modelo** primeiro (`lockModel`) e só então
     * leem as vagas de trabalho/análise, então quem entra depois reavalia o
     * estado já gravado: a serialização vem do `lockForUpdate()` do modelo, não
     * da ordem de chegada. Prova-se aqui a **serialização ordenada** — as duas
     * ordens, com o perdedor nomeando o motivo — porque o entrelaçamento real
     * com duas conexões exigiria fixtures comitadas fora da transação de teste
     * (`FIX-01 P-03`, ver relatório).
     */
    public function test_publish_e_abertura_de_revisao_nao_geram_deadlock(): void
    {
        $fixture = $this->fixture();
        $model = $this->createModel($fixture);

        // Ordem A — envio e publicação primeiro; abrir a revisão depois.
        $this->submit($fixture, $model)->assertOk();
        $this->publish($fixture, $model)->assertOk();

        $draft = $this->openNextRevision($fixture, $model);

        // O perdedor da corrida `publish` × `createNextRevision` recebe 409.
        $this->nextRevision($fixture, $model)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::DRAFT_REVISION_EXISTS_MESSAGE)
            ->assertJsonMissingPath('code')
            ->assertJsonMissingPath('errors');

        // Ordem B — a revisão aberta ocupa a vaga e vai para análise antes de a
        // publicação ser disputada: publicar vence, abrir de novo perde.
        $this->submit($fixture, $draft)->assertOk();

        $this->nextRevision($fixture, $model)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::REVISION_IN_REVIEW_MESSAGE);

        $this->publish($fixture, $draft)
            ->assertOk()
            ->assertJsonPath('data.status', ProductionModel::STATUS_PUBLISHED)
            ->assertJsonPath('data.published_revision_id', $draft['revision_id']);

        // Estado final íntegro: duas revisões, exatamente uma publicada e um
        // único guard de publicação — nenhuma das ordens criou duplicata.
        self::assertSame(2, DB::table('production_model_revisions')
            ->where('production_model_id', $model['model_id'])
            ->count());

        self::assertSame(1, DB::table('production_model_revisions')
            ->where('production_model_id', $model['model_id'])
            ->where('status', ProductionModelRevision::STATUS_PUBLISHED)
            ->count());

        self::assertSame(1, DB::table('production_model_revisions')
            ->where('production_model_id', $model['model_id'])
            ->whereNotNull('published_guard')
            ->count());

        self::assertSame(
            ProductionModelRevision::STATUS_ARCHIVED,
            DB::table('production_model_revisions')->where('id', $model['revision_id'])->value('status')
        );

        self::assertSame(
            ProductionModelRevision::STATUS_PUBLISHED,
            DB::table('production_model_revisions')->where('id', $draft['revision_id'])->value('status')
        );

        self::assertSame(
            $draft['revision_id'],
            (int) DB::table('production_models')->where('id', $model['model_id'])->value('published_revision_id')
        );
    }

    /**
     * `T-F2-20` — o diagnóstico resolve a revisão viva na ordem do contrato e
     * responde `200` mesmo quando há bloqueio (consultar não é tentar avançar).
     */
    public function test_integridade_e_leitura_pura(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $url = '/api/v1/production-models/' . $published['model_id'] . '/integrity';

        // Sem rascunho: a publicada é a revisão viva.
        $this->asUser($fixture['editor_token'])
            ->getJson($url)
            ->assertOk()
            ->assertJsonPath('data.model_id', $published['model_id'])
            ->assertJsonPath('data.revision_id', $published['revision_id'])
            ->assertJsonPath('data.revision_status', ProductionModelRevision::STATUS_PUBLISHED)
            ->assertJsonPath('data.ready', true)
            ->assertJsonPath('data.blockers', []);

        $draft = $this->openNextRevision($fixture, $published);

        $this->asUser($fixture['editor_token'])
            ->getJson($url)
            ->assertOk()
            ->assertJsonPath('data.revision_id', $draft['revision_id'])
            ->assertJsonPath('data.revision_status', ProductionModelRevision::STATUS_DRAFT);

        // Em análise vence o rascunho e a publicada.
        $this->submit($fixture, $draft)->assertOk();

        $this->asUser($fixture['editor_token'])
            ->getJson($url)
            ->assertOk()
            ->assertJsonPath('data.revision_id', $draft['revision_id'])
            ->assertJsonPath('data.revision_status', ProductionModelRevision::STATUS_IN_REVIEW);

        // Revisão explícita continua atendida (histórico continua diagnosticável).
        $this->asUser($fixture['editor_token'])
            ->getJson($url . '?revision_id=' . $published['revision_id'])
            ->assertOk()
            ->assertJsonPath('data.revision_id', $published['revision_id'])
            ->assertJsonPath('data.revision_status', ProductionModelRevision::STATUS_PUBLISHED);

        // Revisão de outro modelo não é diagnosticável por esta rota.
        $other = $this->createModel($fixture);

        $this->asUser($fixture['editor_token'])
            ->getJson($url . '?revision_id=' . $other['revision_id'])
            ->assertStatus(404)
            ->assertJsonPath('message', 'Revisão do modelo não encontrada.');

        $this->asUser($fixture['editor_token'])
            ->getJson($url . '?revision_id=abc')
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['revision_id']]);
    }

    /**
     * `T-F2-21` — repetir comando não é atalho: a segunda chamada dos comandos
     * da F2 recebe `409` de estado e **não** reescreve nada (§3.7).
     *
     * A única operação repetível é a consulta de integridade — leitura pura, sem
     * escrita e sem auditoria (§4.6). Toda repetição de escrita é recusada pelo
     * estado que ela mesma produziu, e o teste confere o banco depois de cada
     * recusa para provar que a recusa não é só um `409` cosmético.
     */
    public function test_segunda_chamada_dos_comandos_nao_reescreve_estado(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);

        // 1) `POST /revisions` — a segunda não abre vaga.
        $draft = $this->openNextRevision($fixture, $published);
        $revisionsBefore = DB::table('production_model_revisions')
            ->where('production_model_id', $published['model_id'])
            ->count();

        $this->nextRevision($fixture, $published)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::DRAFT_REVISION_EXISTS_MESSAGE);

        self::assertSame($revisionsBefore, DB::table('production_model_revisions')
            ->where('production_model_id', $published['model_id'])
            ->count());

        // 2) `submit` — já está em análise.
        $this->submit($fixture, $draft)->assertOk();

        $this->submit($fixture, $draft)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_DRAFT_MESSAGE);

        self::assertSame(
            ProductionModelRevision::STATUS_IN_REVIEW,
            DB::table('production_model_revisions')->where('id', $draft['revision_id'])->value('status')
        );

        // 3) `publish` — já está publicado.
        $this->publish($fixture, $draft)->assertOk();

        $this->publish($fixture, $draft)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_IN_REVIEW_MESSAGE);

        // 4) `reject` — devolvida uma vez, não é devolvida de novo.
        $second = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $second)->assertOk();
        $this->reject($fixture, $second, 'Primeira devolução.')->assertOk();

        $this->reject($fixture, $second, 'Segunda devolução.')
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_IN_REVIEW_MESSAGE);

        self::assertSame(1, DB::table('audit_log')
            ->where('action', 'production_model.rejected')
            ->where('entity_id', $second['revision_id'])
            ->count(), 'Devolução repetida não gera segunda auditoria.');

        self::assertSame(
            ProductionModelRevision::STATUS_DRAFT,
            DB::table('production_model_revisions')->where('id', $second['revision_id'])->value('status')
        );

        // 5) `PATCH /status` — as três repetições, cada uma com seu motivo.
        $this->changeStatus($fixture, $published, 'suspended', 'Primeira suspensão.')->assertOk();

        $this->changeStatus($fixture, $published, 'suspended', 'Segunda suspensão.')
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_PUBLISHED_MODEL_MESSAGE);

        $this->changeStatus($fixture, $published, 'published')->assertOk();

        $this->changeStatus($fixture, $published, 'published')
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::NOT_SUSPENDED_MODEL_MESSAGE);

        $this->changeStatus($fixture, $published, 'archived', 'Fim da linha do produto.')->assertOk();

        $this->changeStatus($fixture, $published, 'archived', 'Fim da linha do produto.')
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::ARCHIVED_READONLY_MESSAGE);

        // 6) `GET /integrity` — a leitura repetível: resposta idêntica e nenhuma
        // linha de auditoria nova.
        $auditBefore = DB::table('audit_log')->count();
        $integrityUrl = '/api/v1/production-models/' . $published['model_id'] . '/integrity';

        $first = $this->asUser($fixture['editor_token'])->getJson($integrityUrl)->assertOk();
        $repeated = $this->asUser($fixture['editor_token'])->getJson($integrityUrl)->assertOk();

        self::assertEquals($first->json('data'), $repeated->json('data'));
        self::assertSame($auditBefore, DB::table('audit_log')->count());
    }

    /**
     * `T-F2-22` — `content_hash` é a prova do conteúdo: estável para o mesmo
     * conteúdo, sensível a qualquer alteração e recusado quando o conteúdo muda
     * depois do envio (§5.3, `F2-E-06`).
     */
    public function test_hash_e_estavel_e_sensivel_a_alteracao_de_conteudo(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        // Revisão recém-aberta não tem prova: o hash nasce no envio.
        self::assertNull(DB::table('production_model_revisions')
            ->where('id', $draft['revision_id'])
            ->value('content_hash'));

        $firstHash = $this->submit($fixture, $draft)
            ->assertOk()
            ->json('data.revision.content_hash');

        self::assertIsString($firstHash);
        self::assertMatchesRegularExpression('/^[0-9a-f]{64}$/', $firstHash);

        // Devolver não apaga a prova do que foi julgado (`I-R6`).
        $this->reject($fixture, $draft, 'Conferir a prova de conteúdo.')->assertOk();

        self::assertSame($firstHash, DB::table('production_model_revisions')
            ->where('id', $draft['revision_id'])
            ->value('content_hash'), 'A devolução preserva o hash.');

        // Reescrever **o mesmo** conteúdo não pode invalidar a prova.
        $this->putContent($fixture, $draft, $this->contentPayload($fixture))->assertOk();

        $sameHash = $this->submit($fixture, $draft)
            ->assertOk()
            ->json('data.revision.content_hash');

        self::assertSame(
            $firstHash,
            $sameHash,
            'Mesmo conteúdo, mesmo hash: a prova não pode ser falso positivo.'
        );

        // A prova é do **conteúdo**, não da linha (§5.3): o rascunho clonado
        // carrega exatamente o conteúdo da revisão publicada, então o hash tem de
        // ser o mesmo — `id`, `created_at` e `updated_at` não participam da
        // canonicalização (`NC-F2-08` do contrato: incluir `id` muda o hash sem o
        // conteúdo mudar, e este par de asserções é o que trava isso).
        $publishedHash = DB::table('production_model_revisions')
            ->where('id', $published['revision_id'])
            ->value('content_hash');

        self::assertIsString($publishedHash, 'A revisão publicada guarda a prova do que foi publicado.');
        self::assertSame(
            $publishedHash,
            $sameHash,
            'Conteúdo idêntico em revisões diferentes tem hash idêntico.'
        );

        // Um quarto de centavo na preparação muda o conteúdo — e o hash.
        $this->reject($fixture, $draft, 'Ajustar o custo de preparação.')->assertOk();

        $changed = $this->contentPayload($fixture);
        $changed['stages'][0]['setup_cost'] = 20.25;

        $this->putContent($fixture, $draft, $changed)->assertOk();

        $changedHash = $this->submit($fixture, $draft)
            ->assertOk()
            ->json('data.revision.content_hash');

        self::assertNotSame($sameHash, $changedHash);

        // Conteúdo alterado **depois** do envio: publicar recusa com a mensagem
        // própria e não muda o estado da revisão (§3.5).
        $stageId = (int) DB::table('production_model_stages')
            ->where('production_model_revision_id', $draft['revision_id'])
            ->orderBy('id')
            ->value('id');

        DB::table('production_model_stages')->where('id', $stageId)->update(['setup_cost' => 20.5]);

        $this->publish($fixture, $draft)
            ->assertStatus(409)
            ->assertJsonPath('message', ProductionModelPublicationService::CONTENT_CHANGED_MESSAGE);

        $row = DB::table('production_model_revisions')->where('id', $draft['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_IN_REVIEW, $row->status);
        self::assertSame($changedHash, $row->content_hash);

        // Restaurar o valor enviado devolve a prova: publicar volta a passar.
        DB::table('production_model_stages')->where('id', $stageId)->update(['setup_cost' => 20.25]);

        $this->publish($fixture, $draft)
            ->assertOk()
            ->assertJsonPath('data.published_revision_id', $draft['revision_id']);
    }

    /**
     * `C-F2-5` — o diagnóstico lista os mesmos bloqueios, na mesma ordem e com
     * o mesmo `path`, que a tentativa de envio (duas vistas do mesmo portão).
     */
    public function test_integrity_diagnostic_matches_submit_blockers(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        // Duas pendências em pontos distintos do contrato (§4.2): uma da etapa,
        // outra do material — a ordem tem de ser a do documento, não a do banco.
        DB::table('production_model_stages')
            ->where('production_model_revision_id', $draft['revision_id'])
            ->update(['setup_time_minutes' => null]);

        DB::table('production_model_stage_materials')
            ->whereIn(
                'production_model_stage_id',
                DB::table('production_model_stages')
                    ->where('production_model_revision_id', $draft['revision_id'])
                    ->select('id')
            )
            ->update(['quantity' => 0]);

        $diagnostic = $this->asUser($fixture['editor_token'])
            ->getJson('/api/v1/production-models/' . $published['model_id'] . '/integrity')
            ->assertOk()
            ->assertJsonPath('data.ready', false)
            ->assertJsonPath('data.blockers.0.code', 'stage.setup_time_missing')
            ->assertJsonPath('data.blockers.0.path', 'stages.0.setup_time_minutes')
            ->assertJsonPath('data.blockers.1.code', 'material.quantity_missing')
            ->assertJsonPath('data.blockers.1.path', 'stages.0.materials.0.quantity');

        // Consultar não é erro de payload: `200` sem a chave `errors`.
        self::assertArrayNotHasKey('errors', $diagnostic->json());
        self::assertCount(2, $diagnostic->json('data.blockers'));

        $attempt = $this->submit($fixture, $draft)->assertStatus(422);

        self::assertSame(
            $diagnostic->json('data.blockers'),
            $attempt->json('data.blockers'),
            'Diagnóstico e tentativa de envio têm de concordar item a item.'
        );
        self::assertSame(
            array_column($diagnostic->json('data.blockers'), 'message'),
            $attempt->json('errors.integrity_blockers')
        );
    }

    /**
     * `C-F2-6` — o ciclo inteiro fica auditado (os eventos de §5.4, na ordem em
     * que aconteceram) e nada atravessa a empresa.
     */
    public function test_editorial_cycle_is_audited_and_company_scoped(): void
    {
        $fixture = $this->fixture();
        $foreign = $this->fixture();

        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $draft)->assertOk();
        $this->reject($fixture, $draft, 'Consumo do material acima do previsto.')->assertOk();
        $this->submit($fixture, $draft)->assertOk();
        $this->publish($fixture, $draft)->assertOk();

        $revisionLog = DB::table('audit_log')
            ->where('entity', 'production_model_revision')
            ->where('entity_id', $draft['revision_id'])
            ->orderBy('id')
            ->get(['action', 'user_id']);

        self::assertSame([
            'production_model.revision_created',
            'production_model.submitted',
            'production_model.rejected',
            'production_model.submitted',
        ], $revisionLog->pluck('action')->all());

        self::assertSame([
            (int) $fixture['editor']->id,
            (int) $fixture['editor']->id,
            (int) $fixture['reviewer']->id,
            (int) $fixture['editor']->id,
        ], $revisionLog->pluck('user_id')->map(static fn ($id): int => (int) $id)->all());

        // A devolução guarda quem pediu, quem devolveu e por quê.
        $rejected = DB::table('audit_log')
            ->where('action', 'production_model.rejected')
            ->where('entity_id', $draft['revision_id'])
            ->first();

        self::assertNotNull($rejected);
        self::assertSame((int) $fixture['reviewer']->id, (int) $rejected->user_id);
        self::assertSame(
            (int) $fixture['editor']->id,
            (int) json_decode((string) $rejected->before_json, true)['submitted_by']
        );
        self::assertSame(
            'Consumo do material acima do previsto.',
            json_decode((string) $rejected->after_json, true)['reason']
        );

        // A publicação é do outro usuário e registra a troca de revisão.
        $publishedLog = DB::table('audit_log')
            ->where('action', 'production_model.published')
            ->where('entity_id', $published['model_id'])
            ->orderByDesc('id')
            ->first();

        self::assertNotNull($publishedLog);
        self::assertSame((int) $fixture['reviewer']->id, (int) $publishedLog->user_id);

        $before = json_decode((string) $publishedLog->before_json, true);
        $after = json_decode((string) $publishedLog->after_json, true);

        self::assertSame($published['revision_id'], (int) $before['published_revision_id']);
        self::assertSame($draft['revision_id'], (int) $after['published_revision_id']);
        self::assertSame($published['revision_id'], (int) $after['archived_revision_id']);
        self::assertSame(2, (int) $after['revision_number']);

        // Isolamento: modelo e revisão de outra empresa não são alcançáveis.
        $foreignPublished = $this->publishedModel($foreign);
        $foreignUrl = '/api/v1/production-models/' . $foreignPublished['model_id'];

        $this->asUser($fixture['editor_token'])->getJson($foreignUrl)->assertStatus(404);
        $this->asUser($fixture['editor_token'])->getJson($foreignUrl . '/integrity')->assertStatus(404);
        $this->asUser($fixture['editor_token'])->postJson($foreignUrl . '/revisions')->assertStatus(404);

        $this->asUser($fixture['editor_token'])
            ->patchJson($foreignUrl . '/status', ['status' => 'suspended'])
            ->assertStatus(404);

        $this->asUser($fixture['editor_token'])
            ->postJson('/api/v1/production-models/' . $published['model_id']
                . '/revisions/' . $foreignPublished['revision_id'] . '/submit')
            ->assertStatus(404)
            ->assertJsonPath('message', 'Revisão do modelo não encontrada.');

        $this->assertOptionsContain($fixture, $foreignPublished['model_id'], false);

        // Nada foi escrito na empresa alheia: a revisão segue publicada e única.
        $foreignRow = DB::table('production_model_revisions')
            ->where('id', $foreignPublished['revision_id'])
            ->first();

        self::assertSame(ProductionModelRevision::STATUS_PUBLISHED, $foreignRow->status);
        self::assertSame(1, DB::table('production_model_revisions')
            ->where('production_model_id', $foreignPublished['model_id'])
            ->count());
    }

    /**
     * `C-F2-7` — a matriz de habilidades de §2.10 vale rota a rota: abrir
     * revisão exige `create`, transições e `/status` exigem `update`, leitura
     * exige `view` e excluir exige `delete` — nenhuma rota reaproveita
     * habilidade alheia, e a negação acontece **antes** de qualquer escrita.
     */
    public function test_rotas_exigem_a_habilidade_do_contrato(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);
        $draft = $this->openNextRevision($fixture, $published);
        $permission = $this->modulePermission($fixture);

        $forbidden = 'Você não possui permissão para acessar esta funcionalidade.';

        // 1) `create` desligado: abrir revisão fecha; as transições da revisão
        // existente continuam abertas (`update` é outra habilidade).
        $permission->forceFill(['can_create' => false])->save();

        $this->nextRevision($fixture, $published)
            ->assertStatus(403)
            ->assertJsonPath('message', $forbidden);

        $this->submit($fixture, $draft)->assertOk();
        $this->publish($fixture, $draft)->assertOk();

        // 2) `update` desligado: `submit`, `publish`, `reject`, `/status`, o `PUT`
        // do conteúdo e o `PUT` do cabeçalho fecham — e nada é gravado.
        $permission->forceFill(['can_create' => true, 'can_update' => false])->save();

        $next = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $next)
            ->assertStatus(403)
            ->assertJsonPath('message', $forbidden);

        $this->publish($fixture, $next)
            ->assertStatus(403)
            ->assertJsonPath('message', $forbidden);

        $this->reject($fixture, $next, 'Devolver sem permissão.')
            ->assertStatus(403)
            ->assertJsonPath('message', $forbidden);

        $this->changeStatus($fixture, $published, 'suspended')
            ->assertStatus(403)
            ->assertJsonPath('message', $forbidden);

        $this->putContent($fixture, $next, $this->contentPayload($fixture))
            ->assertStatus(403)
            ->assertJsonPath('message', $forbidden);

        $modelRow = DB::table('production_models')->where('id', $published['model_id'])->first();

        $this->asUser($fixture['editor_token'])
            ->putJson('/api/v1/production-models/' . $published['model_id'], [
                'code' => $modelRow->code,
                'name' => 'Nome que não deve ser gravado',
                'productive_process_id' => (int) $modelRow->productive_process_id,
                'application_scope' => (string) $modelRow->application_scope,
            ])
            ->assertStatus(403)
            ->assertJsonPath('message', $forbidden);

        // As recusas foram antes da escrita: a revisão segue rascunho, sem hash,
        // e o modelo segue publicado.
        $nextRow = DB::table('production_model_revisions')->where('id', $next['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_DRAFT, $nextRow->status);
        self::assertNull($nextRow->content_hash);
        self::assertSame(
            ProductionModel::STATUS_PUBLISHED,
            DB::table('production_models')->where('id', $published['model_id'])->value('status')
        );
        self::assertSame(
            $modelRow->name,
            DB::table('production_models')->where('id', $published['model_id'])->value('name')
        );

        // 3) `view` desligado: listagem, detalhe, seletor e diagnóstico fecham.
        $permission->forceFill(['can_update' => true, 'can_view' => false])->save();

        $modelUrl = '/api/v1/production-models/' . $published['model_id'];

        $this->asUser($fixture['editor_token'])->getJson($modelUrl)->assertStatus(403);
        $this->asUser($fixture['editor_token'])->getJson($modelUrl . '/integrity')->assertStatus(403);
        $this->asUser($fixture['editor_token'])->getJson('/api/v1/production-models')->assertStatus(403);
        $this->asUser($fixture['editor_token'])->getJson('/api/v1/production-models/options')->assertStatus(403);

        // 4) `delete` desligado: só a exclusão fecha — `update` não a substitui.
        $permission->forceFill(['can_view' => true, 'can_delete' => false])->save();

        $draftOnly = $this->createModel($fixture);

        $this->asUser($fixture['editor_token'])
            ->deleteJson('/api/v1/production-models/' . $draftOnly['model_id'])
            ->assertStatus(403)
            ->assertJsonPath('message', $forbidden);

        self::assertNotNull(DB::table('production_models')->where('id', $draftOnly['model_id'])->first());

        $permission->forceFill(['can_delete' => true])->save();

        $this->asUser($fixture['editor_token'])
            ->deleteJson('/api/v1/production-models/' . $draftOnly['model_id'])
            ->assertNoContent();

        self::assertNull(DB::table('production_models')->where('id', $draftOnly['model_id'])->first());

        // Restaurada a matriz, o caminho de leitura volta a responder.
        $this->asUser($fixture['editor_token'])->getJson($modelUrl)->assertOk();
    }

    /**
     * `C-F2-8` — a segregação de §5.6 não abre exceção para `superadmin`:
     * perfil de plataforma não é "outra pessoa". Quem enviou recebe `403` ao
     * publicar ou devolver a própria revisão, e a revisão continua `in_review`;
     * no outro sentido, o `superadmin` **pode** publicar o que outra pessoa
     * enviou — o que a regra exige é a troca de pessoa, não o perfil.
     */
    public function test_segregacao_nao_isenta_superadmin(): void
    {
        $fixture = $this->fixture();
        $published = $this->publishedModel($fixture);

        $superadmin = $this->createUser($fixture['company'], $fixture['group'], 'superadmin');
        $superadmin->forceFill(['role' => 'superadmin'])->save();
        $superadminToken = $this->login($superadmin, $fixture['company']);

        self::assertSame(
            'superadmin',
            DB::table('users')->where('id', $superadmin->id)->value('role')
        );

        // 1) `superadmin` envia a própria revisão e não pode publicá-la.
        $own = $this->openNextRevision($fixture, $published);

        $this->submit($fixture, $own, $superadminToken)->assertOk();

        $this->publish($fixture, $own, $superadminToken)
            ->assertStatus(403)
            ->assertJsonPath('message', ProductionModelPublicationService::SEGREGATION_MESSAGE);

        $row = DB::table('production_model_revisions')->where('id', $own['revision_id'])->first();

        self::assertSame(ProductionModelRevision::STATUS_IN_REVIEW, $row->status);
        self::assertNull($row->published_at);
        self::assertSame(
            $published['revision_id'],
            (int) DB::table('production_models')
                ->where('id', $published['model_id'])
                ->value('published_revision_id')
        );

        // A devolução também não abre exceção: o mesmo `403` da segregação.
        $this->reject($fixture, $own, 'Devolver sem trocar de pessoa.', $superadminToken)
            ->assertStatus(403)
            ->assertJsonPath('message', ProductionModelPublicationService::SEGREGATION_MESSAGE);

        self::assertSame(
            ProductionModelRevision::STATUS_IN_REVIEW,
            DB::table('production_model_revisions')->where('id', $own['revision_id'])->value('status')
        );

        // 2) O que a regra exige é outra pessoa: com a revisão enviada pelo
        // `editor`, o `superadmin` publica.
        $this->reject($fixture, $own, 'Reenviar sob outra pessoa.')->assertOk();
        $this->submit($fixture, $own)->assertOk();

        $this->publish($fixture, $own, $superadminToken)->assertOk();

        self::assertSame(
            ProductionModelRevision::STATUS_PUBLISHED,
            DB::table('production_model_revisions')->where('id', $own['revision_id'])->value('status')
        );
    }

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------

    /**
     * Conteúdo completo de uma revisão: uma etapa com preparação cobrada,
     * recurso principal, material e uma variável manual.
     *
     * @param  array<string, mixed>  $fixture
     * @return array<string, mixed>
     */
    private function contentPayload(array $fixture): array
    {
        return [
            'base_quantity' => 1000,
            'base_unit' => 'thousand',
            'notes' => 'Revisão criada pela suíte do ciclo editorial.',
            'stages' => [[
                'productive_operation_id' => $fixture['operation']->id,
                'label' => 'Impressão',
                'setup_time_minutes' => 15,
                'setup_cost' => 20,
                'setup_cost_mode' => 'stage',
                'run_time_minutes' => 0.5,
                'is_parallelizable' => false,
                'is_outsourced' => false,
                'notes' => 'Etapa criada pela suíte do ciclo editorial.',
                'resources' => [[
                    'productive_resource_id' => $fixture['resource']->id,
                    'quantity' => 1,
                    'is_primary' => true,
                ]],
                'materials' => [[
                    'material_id' => $fixture['material']->id,
                    'consumption_mode' => 'per_unit',
                    'quantity' => 1.5,
                    'unit' => 'sheet',
                    // Folha e milheiro são a mesma dimensão (contagem): o fator
                    // para a unidade-base é exigido pelo integrador (§4.3).
                    'base_unit_factor' => 0.001,
                    'waste_percent' => 0,
                    'notes' => 'Consumo por unidade.',
                ]],
            ]],
            'variables' => [[
                'name' => 'Material do cliente',
                'value_type' => 'text',
                'suggested_value' => 'Chapa ACM',
                'position' => 0,
            ]],
        ];
    }

    /**
     * `POST .../revisions/{id}/submit` — envia para análise (padrão: `editor`).
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, int>  $target
     */
    private function submit(array $fixture, array $target, ?string $token = null): TestResponse
    {
        return $this->asUser($token ?? $fixture['editor_token'])
            ->postJson($this->revisionUrl($target) . '/submit');
    }

    /**
     * `POST .../revisions/{id}/publish` — publica (padrão: `reviewer`, porque
     * quem enviou não decide — §5.6).
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, int>  $target
     */
    private function publish(array $fixture, array $target, ?string $token = null): TestResponse
    {
        return $this->asUser($token ?? $fixture['reviewer_token'])
            ->postJson($this->revisionUrl($target) . '/publish');
    }

    /**
     * `PUT .../revisions/{id}` — substitui o conteúdo da revisão em rascunho.
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, int>  $target
     * @param  array<string, mixed>  $payload
     */
    private function putContent(
        array $fixture,
        array $target,
        array $payload,
        ?string $token = null
    ): TestResponse {
        return $this->asUser($token ?? $fixture['editor_token'])
            ->putJson($this->revisionUrl($target), $payload);
    }

    /**
     * `POST .../revisions/{id}/reject` — devolve para rascunho (padrão: `reviewer`).
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, int>  $target
     */
    private function reject(array $fixture, array $target, string $reason, ?string $token = null): TestResponse
    {
        return $this->asUser($token ?? $fixture['reviewer_token'])
            ->postJson($this->revisionUrl($target) . '/reject', ['reason' => $reason]);
    }

    /**
     * `PATCH /production-models/{id}/status` — suspender, retomar, arquivar.
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, int>  $target
     */
    private function changeStatus(
        array $fixture,
        array $target,
        string $status,
        ?string $reason = null,
        ?string $token = null
    ): TestResponse {
        $payload = ['status' => $status];

        if ($reason !== null) {
            $payload['reason'] = $reason;
        }

        return $this->asUser($token ?? $fixture['editor_token'])
            ->patchJson('/api/v1/production-models/' . $target['model_id'] . '/status', $payload);
    }

    /**
     * `GET /production-models/options` (§4.1 — só publicado e não suspenso).
     *
     * @param  array<string, mixed>  $fixture
     */
    private function assertOptionsContain(
        array $fixture,
        int $modelId,
        bool $expected,
        ?int $revisionId = null
    ): void {
        $options = $this->asUser($fixture['editor_token'])
            ->getJson('/api/v1/production-models/options')
            ->assertOk()
            ->json('data');

        self::assertIsArray($options);

        $option = collect($options)->firstWhere('id', $modelId);

        if (! $expected) {
            self::assertNull($option, 'Modelo indisponível para uso não pode aparecer no seletor.');

            return;
        }

        self::assertIsArray($option, 'Modelo publicado e ativo tem de aparecer no seletor.');
        self::assertSame(ProductionModel::STATUS_PUBLISHED, $option['status']);

        if ($revisionId !== null) {
            self::assertSame($revisionId, $option['revision_id']);
        }
    }

    /**
     * @param  array<string, int>  $target
     */
    private function revisionUrl(array $target): string
    {
        return '/api/v1/production-models/' . $target['model_id']
            . '/revisions/' . $target['revision_id'];
    }

    /**
     * Alterna o usuário autenticado da requisição.
     *
     * O container é reaproveitado entre requisições nos testes de feature; sem
     * descartar os guards, o `RequestGuard` do Sanctum devolveria o usuário da
     * requisição anterior e a segregação por pessoa passaria por engano.
     */
    private function asUser(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    private static int $modelSequence = 0;

    /**
     * Cria o modelo pelo caminho de produto (`POST /production-models`).
     *
     * O código é único por empresa e a sequência é estática para que dois
     * modelos da mesma fixture (isolamento, diagnóstico) não colidam.
     *
     * @param  array<string, mixed>  $fixture
     * @return array<string, int>
     */
    private function createModel(array $fixture): array
    {
        self::$modelSequence++;

        $response = $this->asUser($fixture['editor_token'])
            ->postJson('/api/v1/production-models', [
                'code' => 'MOD-F2-' . str_pad((string) self::$modelSequence, 3, '0', STR_PAD_LEFT),
                'name' => 'Modelo de placa ACM ' . self::$modelSequence,
                'productive_process_id' => $fixture['process']->id,
                'application_scope' => 'Placas ACM sob medida',
                'revision' => $this->contentPayload($fixture),
            ])
            ->assertCreated();

        return [
            'model_id' => (int) $response->json('data.id'),
            'revision_id' => (int) $response->json('data.revisions.0.id'),
            'stage_id' => (int) $response->json('data.revisions.0.stages.0.id'),
        ];
    }

    /**
     * Modelo com a revisão 1 já publicada, pelo caminho de produto: envia com o
     * `editor` e publica com o `reviewer` (a segregação vale também aqui).
     *
     * @param  array<string, mixed>  $fixture
     * @return array<string, int>
     */
    private function publishedModel(array $fixture): array
    {
        $model = $this->createModel($fixture);

        $this->submit($fixture, $model)->assertOk();
        $this->publish($fixture, $model)->assertOk();

        return $model;
    }

    /**
     * `POST /production-models/{id}/revisions` — abertura da próxima revisão.
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, int>  $target
     */
    private function nextRevision(array $fixture, array $target): TestResponse
    {
        return $this->asUser($fixture['editor_token'])
            ->postJson('/api/v1/production-models/' . $target['model_id'] . '/revisions');
    }

    /**
     * Linha de permissão do grupo do fixture para `productive.technical_sheets`
     * — o alvo dos casos que provam a matriz de habilidades de §2.10.
     *
     * @param  array<string, mixed>  $fixture
     */
    private function modulePermission(array $fixture): GroupModulePermission
    {
        return GroupModulePermission::query()
            ->where('company_id', $fixture['company']->id)
            ->where('group_id', $fixture['group']->id)
            ->where('module_id', $this->technicalSheetsModule()->id)
            ->firstOrFail();
    }

    /**
     * A mesma rota, sem esperar `201` — usada quando o caso é provar a recusa.
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, int>  $target
     */
    private function openNextRevisionRaw(array $fixture, array $target): TestResponse
    {
        return $this->nextRevision($fixture, $target);
    }

    /**
     * Abre a próxima revisão e devolve os ids que os casos seguintes usam.
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, int>  $target
     * @return array<string, int>
     */
    private function openNextRevision(array $fixture, array $target): array
    {
        $response = $this->nextRevision($fixture, $target)->assertCreated();

        return [
            'model_id' => (int) $response->json('data.model.id'),
            'revision_id' => (int) $response->json('data.revision.id'),
            'stage_id' => (int) $response->json('data.revision.stages.0.id'),
        ];
    }

    private function createCompany(string $label): Company
    {
        return Company::create([
            'name' => $label . ' ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);
    }

    private function createUser(Company $company, Group $group, string $role): User
    {
        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => ucfirst($role) . ' de modelos produtivos',
            'email' => $role . '-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => 'admin',
            'status' => 'active',
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $company->id,
            'role' => 'admin',
            'is_active' => true,
            'is_default' => true,
        ]);

        return $user;
    }

    private function login(User $user, Company $company): string
    {
        return (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->json('data.token');
    }

    /**
     * Garante a funcionalidade `productive.technical_sheets` sem depender do
     * provisionamento completo do núcleo (`E-03`).
     */
    private function technicalSheetsModule(): Module
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'productive'],
            ['name' => 'Recursos produtivos', 'is_active' => true, 'order' => 3]
        );

        $module = Module::query()->firstOrCreate(
            ['slug' => 'productive.technical_sheets'],
            [
                'name' => 'Fichas técnicas',
                'parent_id' => $parent->id,
                'level' => 3,
                'is_permissionable' => true,
                'route' => '/fichas-tecnicas',
                'is_active' => true,
                'order' => 6,
            ]
        );

        $module->forceFill([
            'parent_id' => $parent->id,
            'level' => 3,
            'is_permissionable' => true,
            'route' => '/fichas-tecnicas',
            'is_active' => true,
            'order' => 6,
        ])->save();

        return $module;
    }

    private function createMaterial(Company $company): Material
    {
        $category = MaterialCategory::query()->firstOrCreate(
            ['company_id' => $company->id, 'name' => 'Categoria de testes'],
            ['status' => MaterialCategory::STATUS_ACTIVE]
        );

        return Material::create([
            'company_id' => $company->id,
            'material_category_id' => $category->id,
            'code' => 'MAT-F2',
            'name' => 'Chapa ACM',
            'type' => Material::TYPE_PAPER,
            'unit' => Material::UNIT_SHEET,
            'reference_cost' => 85.5,
            'cost_updated_at' => '2026-10-01',
            'status' => Material::STATUS_ACTIVE,
        ]);
    }

    /**
     * Empresa, grupo, dois usuários (editor e revisor, mesmo grupo e mesmas
     * permissões), processo/operação/recurso/material.
     *
     * A segregação da §5.6 é por pessoa, então o fixture precisa de **dois**
     * atores com o mesmo perfil: se a regra fosse por perfil, os dois seriam
     * barrados juntos e o teste não distinguiria as duas leituras.
     *
     * @return array<string, mixed>
     */
    private function fixture(string $label = 'Modelos produtivos F2'): array
    {
        $company = $this->createCompany($label);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Engenharia ' . uniqid(),
            'is_active' => true,
        ]);

        $module = $this->technicalSheetsModule();

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $module->id,
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
            'can_delete' => true,
        ]);

        $editor = $this->createUser($company, $group, 'editor');
        $reviewer = $this->createUser($company, $group, 'reviewer');

        $process = ProductiveProcess::create([
            'company_id' => $company->id,
            'code' => 'PROC-F2',
            'name' => 'Processo de comunicação visual',
            'description' => 'Processo da suíte do ciclo editorial.',
            'sequence' => 1,
            'status' => ProductiveProcess::STATUS_ACTIVE,
        ]);

        $operation = ProductiveOperation::create([
            'company_id' => $company->id,
            'productive_process_id' => $process->id,
            'code' => 'IMPR-F2',
            'name' => 'Impressão de comunicação visual',
            'description' => 'Operação da suíte do ciclo editorial.',
            'sequence' => 1,
            'setup_time_minutes' => 10,
            'run_time_minutes' => 1.5,
            'status' => ProductiveOperation::STATUS_ACTIVE,
        ]);

        $resource = ProductiveResource::create([
            'company_id' => $company->id,
            'code' => 'REC-F2',
            'name' => 'Impressora de formato amplo',
            'type' => ProductiveResource::TYPE_LARGE_FORMAT,
            'capacity_per_hour' => 30,
            'capacity_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
            'nominal_speed' => 30,
            'speed_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
            'setup_time_minutes' => 15,
            'hourly_cost' => 120,
            'fixed_setup_cost' => 50,
            'cost_updated_at' => '2026-10-01',
            'status' => ProductiveResource::STATUS_ACTIVE,
        ]);

        $material = $this->createMaterial($company);

        return [
            'company' => $company,
            'group' => $group,
            'editor' => $editor,
            'reviewer' => $reviewer,
            'editor_token' => $this->login($editor, $company),
            'reviewer_token' => $this->login($reviewer, $company),
            'process' => $process,
            'operation' => $operation,
            'resource' => $resource,
            'material' => $material,
        ];
    }
}
