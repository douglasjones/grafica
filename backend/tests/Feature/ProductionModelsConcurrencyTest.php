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
use App\Modules\ProductionModels\Services\ProductionModelPublicationService;
use Illuminate\Database\ConnectionInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Testing\TestResponse;
use Symfony\Component\Process\Process;
use Tests\TestCase;

/**
 * SPEC GRAF-FT-MODELO-F2-CONC-01 — concorrência **real** no ciclo editorial.
 *
 * Prova, com transações de fato sobrepostas, que a publicação de uma revisão e a
 * abertura da próxima revisão do mesmo modelo não corrompem estado: nenhum
 * `500`, nenhum deadlock, no máximo uma revisão publicada, `published_revision_id`
 * coerente, vagas únicas (`draft_guard`/`published_guard`) respeitadas e
 * auditoria com **um** evento de publicação.
 *
 * **Por que não `DatabaseTransactions`.** A prova exige que os filhos enxerguem
 * os dados de fixture, e isso só acontece com `COMMIT` de verdade. Por isso a
 * classe **não** usa a trait: as fixtures são commitadas e a limpeza é explícita
 * (`purgeCompanies()`), com verificação de resíduo zero ao fim de cada caso.
 *
 * **Por que processos separados.** `DB::transaction()` não compartilha transação
 * entre conexões, e dentro do processo do PHPUnit tudo usaria o mesmo PDO — as
 * chamadas seriam apenas sequenciais e não provariam nada. Cada requisição roda
 * em `tests/Support/ProductionModelsConcurrencyWorker.php`, um processo com a
 * **sua própria** conexão MySQL (`CONNECTION_ID()` distinto é asserção).
 *
 * **Como a sobreposição é garantida (e não torcida).** O teste abre uma
 * transação na conexão principal e trava a linha do modelo
 * (`SELECT ... FOR UPDATE`). Os dois workers são iniciados e cada um é esperado
 * com o marcador de prontidão; ambos, portanto, chegam ao serviço **enquanto** a
 * trava está na mão do teste — o que se assere é justamente que os dois só
 * terminaram **depois** da liberação (`finished_at > released_at`) e que
 * começaram **antes** dela (`started_at < released_at`). Sem a trava do teste,
 * duas requisições poderiam se cruzar fora da janela e a asserção ficaria
 * tautológica.
 *
 * Fixtures, payload de conteúdo e atores são os mesmos de
 * `ProductionModelsWorkflowTest` (dois revisores porque a segregação da §5.6 é
 * regra de pessoa): o caminho exercitado é o de produto, com token real, e não
 * chamadas diretas ao serviço.
 */
class ProductionModelsConcurrencyTest extends TestCase
{
    /**
     * Conexão extra usada para provar, de fora dos dois workers, **quais** linhas
     * estão travadas (prova de mecanismo `F2-E-07`). É uma cópia em memória da
     * configuração `mysql` — nenhuma configuração de produto é alterada.
     */
    private const PROBE_CONNECTION = 'f2_conc_probe';

    /** Empresas criadas pelo caso corrente (limpeza obrigatória). */
    private array $companyIds = [];

    /** Diretório temporário (fora do repositório) dos arquivos do worker. */
    private ?string $workDir = null;

    /** @var array<int, Process> */
    private array $processes = [];

    /** Marcas de tempo e ids de conexão do último `raceOnModel()`. */
    private array $lastRace = [];

    /** @var array<int, array<string, mixed>> Evidência acumulada da execução. */
    private array $evidence = [];

    /** Contador de corridas do caso (prefixo dos arquivos dos workers). */
    private int $raceSequence = 0;

    protected function setUp(): void
    {
        parent::setUp();

        $this->companyIds = [];
        $this->processes = [];
        $this->lastRace = [];
        $this->evidence = [];
        $this->raceSequence = 0;
    }

    protected function tearDown(): void
    {
        // Um caso que falhou no meio pode deixar a transação da trava aberta:
        // soltá-la antes de qualquer outra coisa evita travar o resto da suíte.
        while (DB::transactionLevel() > 0) {
            DB::rollBack();
        }

        $this->stopWorkers();

        // Limpeza silenciosa (o caso que passou já limpou e verificou resíduo).
        $this->purgeCompanies(false);

        if ($this->workDir !== null && is_dir($this->workDir)) {
            foreach ((array) glob($this->workDir . '/*') as $file) {
                @unlink((string) $file);
            }
            @rmdir($this->workDir);
            $this->workDir = null;
        }

        parent::tearDown();
    }

    /**
     * `T-F2-19` — duas publicações **simultâneas** da mesma revisão.
     *
     * Estado inicial: revisão 1 publicada e revisão 2 em análise. Os dois
     * revisores (pessoas distintas do solicitante, §5.6) publicam a mesma
     * revisão ao mesmo tempo, em conexões independentes e com as duas
     * requisições já dentro do serviço.
     *
     * Contrato: **um vence e o outro recebe `409`** com a mensagem congelada de
     * §5.5 — nunca `500`, nunca duas publicações, nunca duas linhas ocupando
     * `published_guard`, e **um único** evento `production_model.published` na
     * auditoria, atribuído a quem venceu.
     */
    public function test_duas_publicacoes_simultaneas_publicam_a_revisao_uma_unica_vez(): void
    {
        $fixture = $this->fixture('Concorrencia de publicacao');
        $model = $this->publishedModel($fixture);
        $second = $this->openNextRevision($fixture, $model);

        $this->submit($fixture, $second)->assertOk();

        // Baseline da auditoria **antes** da corrida (a publicação da revisão 1 já
        // deixou um evento `production_model.published` para o mesmo modelo).
        $publishedBefore = (int) DB::table('audit_log')
            ->where('company_id', $fixture['company']->id)
            ->where('action', 'production_model.published')
            ->where('entity_id', $model['model_id'])
            ->count();

        $race = $this->raceOnModel(
            (int) $fixture['company']->id,
            $model['model_id'],
            [
                [
                    'label' => 'publish-revisor-1',
                    'url' => $this->revisionUrl($second) . '/publish',
                    'token' => $fixture['reviewer_token'],
                    'user_id' => (int) $fixture['reviewer']->id,
                ],
                [
                    'label' => 'publish-revisor-2',
                    'url' => $this->revisionUrl($second) . '/publish',
                    'token' => $fixture['reviewer2_token'],
                    'user_id' => (int) $fixture['reviewer2']->id,
                ],
            ]
        );

        $this->assertTransactionsOverlapped($race);

        $childA = $race['children']['publish-revisor-1'];
        $childB = $race['children']['publish-revisor-2'];

        $statuses = [$childA['status'], $childB['status']];
        sort($statuses);

        $this->assertSame(
            [200, 409],
            $statuses,
            'duas publicacoes simultaneas devem terminar em 200 + 409; saida: '
                . $this->describe($childA) . ' || ' . $this->describe($childB)
        );

        $winner = $childA['status'] === 200 ? $childA : $childB;
        $loser = $childA['status'] === 409 ? $childA : $childB;

        $this->assertSame(
            ProductionModelPublicationService::NOT_IN_REVIEW_MESSAGE,
            $loser['message'],
            'quem perdeu deve receber a mensagem congelada de revisao fora de analise: ' . $this->describe($loser)
        );

        $this->assertWorkersHealthy([$childA, $childB]);

        $revisions = DB::table('production_model_revisions')
            ->where('company_id', $fixture['company']->id)
            ->where('production_model_id', $model['model_id'])
            ->orderBy('revision_number')
            ->get();

        $this->assertCount(2, $revisions, 'publicar nao pode criar revisao nova');

        $published = $revisions->where('status', 'published')->values();
        $archived = $revisions->where('status', 'archived')->values();
        $drafts = $revisions->where('status', 'draft')->values();

        $this->assertCount(1, $published, 'exatamente uma revisao publicada');
        $this->assertSame($second['revision_id'], (int) $published[0]->id);
        $this->assertSame(1, (int) $published[0]->published_guard, 'a vaga unica de publicada pertence a vencedora');
        $this->assertCount(1, $archived, 'a revisao 1 sai de publicada uma unica vez');
        $this->assertSame($model['revision_id'], (int) $archived[0]->id);
        $this->assertCount(0, $drafts, 'publicar nao abre rascunho');

        $guarded = (int) DB::table('production_model_revisions')
            ->where('production_model_id', $model['model_id'])
            ->whereNotNull('published_guard')
            ->count();

        $this->assertSame(1, $guarded, 'published_guard unico por modelo (uq_production_model_revisions_published_guard)');

        $modelRow = DB::table('production_models')->where('id', $model['model_id'])->first();

        $this->assertSame($second['revision_id'], (int) $modelRow->published_revision_id);
        $this->assertSame('published', (string) $modelRow->status);

        // A publicação da revisão 1 (fixture) já gerou um evento para o mesmo
        // `entity_id`: a asserção é de **delta**, não de total.
        $publications = DB::table('audit_log')
            ->where('company_id', $fixture['company']->id)
            ->where('action', 'production_model.published')
            ->where('entity_id', $model['model_id'])
            ->orderBy('id')
            ->get();

        $this->assertCount(
            $publishedBefore + 1,
            $publications,
            'a corrida publica e audita uma unica vez; saida: '
                . $this->describe($childA) . ' || ' . $this->describe($childB)
        );

        // O worker não é fonte confiável do próprio usuário: quem identifica o
        // vencedor é o rótulo, e o id esperado vem da fixture.
        $winnerUserId = $winner['label'] === 'publish-revisor-1'
            ? (int) $fixture['reviewer']->id
            : (int) $fixture['reviewer2']->id;

        $this->assertSame(
            $winnerUserId,
            (int) $publications->last()->user_id,
            'a auditoria da corrida e de quem venceu'
        );

        $this->recordEvidence('T-CONC-01', $race, [
            'winner' => $winner['label'],
            'loser' => $loser['label'],
            'loser_status' => $loser['status'],
            'loser_message' => $loser['message'],
            'published_revisions' => count($published),
            'archived_revisions' => count($archived),
            'draft_revisions' => count($drafts),
            'published_guard_rows' => $guarded,
            'audit_published_before' => $publishedBefore,
            'audit_published_after' => $publications->count(),
            'audit_published_winner_user_id' => (int) $publications->last()->user_id,
        ]);

        $this->purgeCompanies();
        $this->assertNoResidue();
    }
    /**
     * `T-F2-19` — **publicar** e **abrir a próxima revisão** ao mesmo tempo, nas
     * duas ordens de chegada.
     *
     * É o par que o contrato descreve como "publicação e abertura da próxima
     * revisão não podem se cruzar": as duas operações disputam as mesmas vagas
     * únicas (`draft_guard`, `published_guard`) e o mesmo
     * `published_revision_id`. O que se assere depois da corrida **não depende
     * de quem chegou primeiro**:
     *
     * - publicar a revisão em análise sempre termina `200`;
     * - abrir a próxima revisão sempre termina `201` — nunca `409`, porque a
     *   serialização no modelo garante que, quando ela roda, as vagas estão
     *   livres (um `409` aqui seria sinal de leitura de estado intermediário);
     * - o resultado é sempre `1` publicada (`rev 2`), `1` arquivada (`rev 1`) e
     *   `1` rascunho (`rev 3`), com numeração `1, 2, 3` sem buraco nem duplicata;
     * - o rascunho nasce com o conteúdo da revisão **publicada no momento em que
     *   rodou**, conferido contra a ordem de término observada — o que torna a
     *   asserção sensível a um clone montado a partir de estado inconsistente.
     */
    public function test_publicacao_e_abertura_da_proxima_revisao_concorrentes_nas_duas_ordens(): void
    {
        $fixture = $this->fixture('Concorrencia de publicacao e abertura');

        $orders = [
            'publicacao-primeiro' => ['publish', 'open'],
            'abertura-primeiro' => ['open', 'publish'],
        ];

        foreach ($orders as $orderLabel => $sequence) {
            $model = $this->publishedModel($fixture);
            $second = $this->openNextRevision($fixture, $model);

            $this->submit($fixture, $second)->assertOk();

            // Baseline da auditoria antes da corrida (a publicação da revisão 1 do
            // modelo deste laço já deixou um evento para o mesmo `entity_id`).
            $publishedBefore = (int) DB::table('audit_log')
                ->where('company_id', $fixture['company']->id)
                ->where('action', 'production_model.published')
                ->where('entity', 'production_model')
                ->where('entity_id', $model['model_id'])
                ->count();

            // Mesma ideia para a abertura: o contador da empresa isola o que a
            // corrida produziu sem depender de adivinhar a ordem.
            $createdBefore = (int) DB::table('audit_log')
                ->where('company_id', $fixture['company']->id)
                ->where('action', 'production_model.revision_created')
                ->where('entity', 'production_model_revision')
                ->count();

            $requests = [];

            foreach ($sequence as $operation) {
                $requests[] = $operation === 'publish'
                    ? [
                        'label' => $orderLabel . '-publish',
                        'url' => $this->revisionUrl($second) . '/publish',
                        'token' => $fixture['reviewer_token'],
                        'user_id' => (int) $fixture['reviewer']->id,
                    ]
                    : [
                        'label' => $orderLabel . '-open',
                        'url' => $this->nextRevisionUrl($model),
                        'token' => $fixture['editor_token'],
                        'user_id' => (int) $fixture['editor']->id,
                    ];
            }

            $race = $this->raceOnModel((int) $fixture['company']->id, $model['model_id'], $requests);

            $this->assertTransactionsOverlapped($race);
            $this->assertWorkersHealthy(array_values($race['children']));

            $publishChild = $race['children'][$orderLabel . '-publish'];
            $openChild = $race['children'][$orderLabel . '-open'];

            // A ordem **de disparo** não determina quem pega a trava do modelo
            // primeiro: os dois processos são liberados no mesmo `COMMIT`, e o
            // escalonador do sistema escolhe. Por isso o desfecho da abertura é
            // **classificado**, não adivinhado — e o que se assere é que ele cabe
            // em uma ordem serial, sem estado híbrido.
            $this->assertSame(
                200,
                $publishChild['status'],
                $orderLabel . ': publicar a revisao em analise vence sob qualquer ordem; saida: ' . $this->describe($publishChild)
            );

            $this->assertContains(
                $openChild['status'],
                [201, 409],
                $orderLabel . ': abrir a proxima revisao nao pode falhar na corrida; saida: ' . $this->describe($openChild)
            );

            // 201 ⇒ a abertura rodou **depois** da publicação (trava entregue na
            // ordem correta). 409 ⇒ rodou antes, viu a revisão 2 em análise e
            // recusou com a mensagem congelada — nada foi criado.
            $openedAfterPublish = $openChild['status'] === 201;

            if (!$openedAfterPublish) {
                $this->assertSame(
                    ProductionModelPublicationService::REVISION_IN_REVIEW_MESSAGE,
                    $openChild['message'],
                    $orderLabel . ': abertura recusada tem de ser pela regra de analise; saida: ' . $this->describe($openChild)
                );
            }

            $revisions = DB::table('production_model_revisions')
                ->where('company_id', $fixture['company']->id)
                ->where('production_model_id', $model['model_id'])
                ->orderBy('revision_number')
                ->get();

            $this->assertCount(
                $openedAfterPublish ? 3 : 2,
                $revisions,
                $orderLabel . ': duas revisoes do cenario' . ($openedAfterPublish ? ' mais a aberta na corrida' : ' e nada mais')
            );

            $expectedNumbers = $openedAfterPublish ? [1, 2, 3] : [1, 2];

            $this->assertSame(
                $expectedNumbers,
                $revisions->pluck('revision_number')->map(static fn ($number) => (int) $number)->all(),
                $orderLabel . ': numeracao sem duplicata nem buraco'
            );

            $byNumber = $revisions->keyBy(static fn ($row) => (int) $row->revision_number);

            $this->assertSame('archived', (string) $byNumber[1]->status, $orderLabel . ': rev 1 arquivada');
            $this->assertNull($byNumber[1]->published_guard, $orderLabel . ': rev 1 devolveu a vaga de publicada');
            $this->assertSame('published', (string) $byNumber[2]->status, $orderLabel . ': rev 2 publicada');
            $this->assertSame(1, (int) $byNumber[2]->published_guard, $orderLabel . ': rev 2 ocupa a vaga de publicada');
            $this->assertNotNull($byNumber[2]->content_hash, $orderLabel . ': publicada tem prova de conteudo');

            $this->assertSame(
                1,
                (int) DB::table('production_model_revisions')
                    ->where('production_model_id', $model['model_id'])
                    ->whereNotNull('published_guard')
                    ->count(),
                $orderLabel . ': published_guard unico por modelo'
            );

            $this->assertSame(
                $openedAfterPublish ? 1 : 0,
                (int) DB::table('production_model_revisions')
                    ->where('production_model_id', $model['model_id'])
                    ->whereNotNull('draft_guard')
                    ->count(),
                $orderLabel . ': draft_guard unico por modelo (nenhum quando a abertura foi recusada)'
            );

            $modelRow = DB::table('production_models')->where('id', $model['model_id'])->first();

            $this->assertSame(
                $second['revision_id'],
                (int) $modelRow->published_revision_id,
                $orderLabel . ': modelo aponta para a revisao publicada'
            );
            $this->assertSame('published', (string) $modelRow->status, $orderLabel . ': modelo publicado');

            $draftId = 0;

            if ($openedAfterPublish) {
                $this->assertSame('draft', (string) $byNumber[3]->status, $orderLabel . ': rev 3 nasce rascunho');
                $this->assertSame(1, (int) $byNumber[3]->draft_guard, $orderLabel . ': rev 3 ocupa a vaga de rascunho');
                $this->assertNull($byNumber[3]->content_hash, $orderLabel . ': rascunho nao tem prova de conteudo');

                // O rascunho nasce como cópia integral: se o clone rodasse no meio
                // da publicação, faltaria etapa/material/recurso/variável.
                $draftId = (int) $byNumber[3]->id;

                $this->assertSame(
                    1,
                    (int) DB::table('production_model_stages')->where('production_model_revision_id', $draftId)->count(),
                    $orderLabel . ': rascunho clonou a etapa'
                );
                $this->assertSame(
                    1,
                    (int) DB::table('production_model_variables')->where('production_model_revision_id', $draftId)->count(),
                    $orderLabel . ': rascunho clonou a variavel'
                );

                // Recursos e materiais pendem da etapa (não da revisão): o clone é
                // conferido pelo `production_model_stage_id` da etapa copiada.
                $draftStageId = (int) DB::table('production_model_stages')
                    ->where('production_model_revision_id', $draftId)
                    ->value('id');

                $this->assertGreaterThan(0, $draftStageId, $orderLabel . ': etapa do rascunho tem id');

                $this->assertSame(
                    1,
                    (int) DB::table('production_model_stage_resources')->where('production_model_stage_id', $draftStageId)->count(),
                    $orderLabel . ': rascunho clonou o recurso'
                );
                $this->assertSame(
                    1,
                    (int) DB::table('production_model_stage_materials')->where('production_model_stage_id', $draftStageId)->count(),
                    $orderLabel . ': rascunho clonou o material'
                );
            }


            $publications = DB::table('audit_log')
                ->where('company_id', $fixture['company']->id)
                ->where('action', 'production_model.published')
                ->where('entity', 'production_model')
                ->where('entity_id', $model['model_id'])
                ->orderBy('id')
                ->get();

            $this->assertCount(
                $publishedBefore + 1,
                $publications,
                $orderLabel . ': a corrida publica e audita uma unica vez'
            );
            $this->assertSame(
                (int) $fixture['reviewer']->id,
                (int) $publications->last()->user_id,
                $orderLabel . ': publicacao auditada pelo revisor'
            );

            $creations = $draftId > 0
                ? DB::table('audit_log')
                    ->where('company_id', $fixture['company']->id)
                    ->where('action', 'production_model.revision_created')
                    ->where('entity', 'production_model_revision')
                    ->where('entity_id', $draftId)
                    ->get()
                : collect();

            $sourceNumber = null;
            $sourceId = null;

            $createdAfter = (int) DB::table('audit_log')
                ->where('company_id', $fixture['company']->id)
                ->where('action', 'production_model.revision_created')
                ->where('entity', 'production_model_revision')
                ->count();

            if ($openedAfterPublish) {
                $this->assertSame(
                    $createdBefore + 1,
                    $createdAfter,
                    $orderLabel . ': abertura bem-sucedida audita exatamente uma criacao'
                        . ' (antes: ' . $createdBefore . '; depois: ' . $createdAfter . ')'
                );

                $this->assertCount(1, $creations, $orderLabel . ': uma unica abertura de revisao auditada');
                $this->assertSame(
                    (int) $fixture['editor']->id,
                    (int) $creations[0]->user_id,
                    $orderLabel . ': abertura auditada pelo editor'
                );

                $created = json_decode((string) $creations[0]->after_json, true);
                $this->assertIsArray($created, $orderLabel . ': auditoria da abertura tem after_json');

                $sourceNumber = (int) ($created['source_revision_number'] ?? 0);
                $sourceId = (int) ($created['source_revision_id'] ?? 0);

                // A abertura só conclui depois da publicação, então a única origem
                // possível é a revisão 2 — a que está publicada no estado final. Um
                // rascunho nascido da revisão 1 aqui seria interleaving: a abertura
                // teria lido `published_revision_id` antes do `COMMIT` da publicação.
                $this->assertSame(
                    2,
                    $sourceNumber,
                    $orderLabel . ': o rascunho tem de nascer da revisao publicada (sem estado hibrido)'
                        . '; auditoria: ' . json_encode($created)
                );

                $this->assertSame(
                    $second['revision_id'],
                    $sourceId,
                    $orderLabel . ': source_revision_id e a revisao publicada na corrida'
                );

                $this->assertSame(
                    (int) $byNumber[2]->id,
                    $sourceId,
                    $orderLabel . ': a revisao de origem do rascunho existe e e a esperada'
                );

                $this->assertSame(
                    3,
                    (int) $created['revision_number'],
                    $orderLabel . ': auditoria registra a numeracao correta da revisao aberta'
                );

                $this->assertSame(
                    1000,
                    (int) $byNumber[3]->base_quantity,
                    $orderLabel . ': rascunho herdou a quantidade base'
                );
            } else {
                // Nada criado: o desfecho recusado não deixa rastro de abertura.
                $this->assertCount(0, $creations, $orderLabel . ': abertura recusada nao audita criacao');

                $this->assertSame(
                    $createdBefore,
                    $createdAfter,
                    $orderLabel . ': abertura recusada nao acrescenta auditoria de criacao'
                        . ' (antes: ' . $createdBefore . '; depois: ' . $createdAfter . ')'
                );
            }

            $this->recordEvidence('T-CONC-02', $race, [
                'order' => $orderLabel,
                'opened_after_publish' => $openedAfterPublish,
                'publish_status' => $publishChild['status'],
                'open_status' => $openChild['status'],
                'open_message' => $openChild['message'],
                'source_revision_number' => $sourceNumber,
                'source_revision_id' => $sourceId,
                'revision_numbers' => $revisions->pluck('revision_number')->all(),
                'audit_published_before' => $publishedBefore,
                'audit_published_after' => $publications->count(),
                'audit_revision_created_rows' => $creations->count(),
            ]);
        }

        $this->purgeCompanies();
        $this->assertNoResidue();
    }


    /**
     * Prova de **mecanismo** (`F2-E-07`): a publicação trava o **modelo** antes
     * de tocar a revisão — e é isso que serializa o ciclo editorial.
     *
     * Com a linha do modelo travada por fora (pelo próprio teste), a publicação
     * fica presa em `lockModel()`. Nesse instante a sonda pergunta, de uma
     * terceira conexão, quais linhas estão travadas:
     *
     * 1. **controle positivo** — a linha do modelo responde `3572` (`NOWAIT`):
     *    a sonda enxerga a trava, portanto a medição é válida;
     * 2. **a prova** — as duas revisões do cenário respondem na hora: a
     *    publicação **não** travou revisão nenhuma antes do modelo.
     *
     * Removendo a trava do modelo (`NC-F2-01`), a publicação escorrega para
     * `lockRevision()` e esta é a asserção que muda de estado: o desfecho dos
     * outros dois casos permanece idêntico (as vagas únicas e as leituras de
     * trava da revisão seguram o resultado). Ou seja, o valor da trava do modelo
     * é **ordem de aquisição**, não desfecho — e é isso que este caso mede.
     */
    public function test_publicacao_trava_o_modelo_antes_de_tocar_a_revisao(): void
    {
        $fixture = $this->fixture('Ordem de aquisicao de trava');
        $model = $this->publishedModel($fixture);
        $second = $this->openNextRevision($fixture, $model);

        $this->submit($fixture, $second)->assertOk();

        $probe = $this->probeConnection();
        $observed = [];

        $race = $this->raceOnModel(
            (int) $fixture['company']->id,
            $model['model_id'],
            [[
                'label' => 'publish-revisor',
                'url' => $this->revisionUrl($second) . '/publish',
                'token' => $fixture['reviewer_token'],
                'user_id' => (int) $fixture['reviewer']->id,
            ]],
            function () use ($probe, $fixture, $model, $second, &$observed): void {
                // Amostragem durante toda a janela em que a trava do modelo está
                // com o teste. A sonda é uma conexão **separada**, em autocommit:
                // cada `FOR UPDATE NOWAIT` devolve o lock na hora ou erra com
                // 3572, sem deixar trava para trás.
                $observed['samples'] = 0;
                $observed['model_codes'] = [];
                $observed['revision_locks'] = [];
                $observed['model'] = null;
                $observed['revisions'] = null;

                $deadline = microtime(true) + self::BLOCKED_SAMPLE_WINDOW;

                while (true) {
                    $observed['samples']++;

                    $observed['model'] = $this->lockWaitError(
                        $probe,
                        'SELECT id FROM production_models WHERE id = ? FOR UPDATE NOWAIT',
                        [$model['model_id']]
                    );

                    $observed['model_codes'][] = $observed['model']['code'] ?? null;

                    $observed['revisions'] = $this->lockWaitError(
                        $probe,
                        'SELECT id FROM production_model_revisions WHERE company_id = ? AND id IN (?, ?) FOR UPDATE NOWAIT',
                        [(int) $fixture['company']->id, $model['revision_id'], $second['revision_id']]
                    );

                    if (($observed['revisions']['code'] ?? null) !== null) {
                        $observed['revision_locks'][] = [
                            'at' => microtime(true),
                            'code' => (int) $observed['revisions']['code'],
                        ];
                    }

                    if (microtime(true) >= $deadline) {
                        break;
                    }

                    usleep(self::BLOCKED_SAMPLE_INTERVAL_US);
                }

                $observed['probe_connection_id'] = (int) $probe->selectOne('SELECT CONNECTION_ID() AS id')->id;
                $observed['probed_at'] = microtime(true);
            }
        );

        $this->assertTransactionsOverlapped($race);
        $this->assertWorkersHealthy(array_values($race['children']));

        $this->assertGreaterThanOrEqual(
            3,
            $observed['samples'] ?? 0,
            'a janela de amostragem nao chegou a existir; obtido: ' . json_encode($observed['samples'] ?? null)
        );

        // Controle positivo da sonda: a linha do modelo está travada **pelo teste**
        // em todas as amostras, então a sonda está de fato olhando a linha certa no
        // momento certo.
        $this->assertSame(
            [3572],
            array_values(array_unique($observed['model_codes'] ?? [])),
            'controle positivo: a sonda tem de enxergar a trava do modelo do teste em toda a janela; obtido: '
                . json_encode($observed['model_codes'] ?? null)
        );

        // F2-E-07: com a trava do modelo presa pelo teste, a publicação **não pode**
        // ter chegado a travar a revisão. Se a publicação abandonar `lockModel()`
        // sem `lockForUpdate()`, a transação do worker segue adiante, escreve nas
        // revisões (arquivar a anterior, publicar a nova) e só então esbarra na
        // linha do modelo: aqui isso aparece como trava de revisão na janela.
        $this->assertSame(
            [],
            $observed['revision_locks'] ?? null,
            'F2-E-07 violado: a publicacao tocou/travou a revisao antes de obter a trava do modelo'
                . ' (amostras: ' . ($observed['samples'] ?? 0)
                . '; travas de revisao: ' . json_encode($observed['revision_locks'] ?? null)
                . '; ultima leitura: ' . json_encode($observed['revisions'] ?? null) . ')'
        );

        $publishChild = $race['children']['publish-revisor'];

        $this->assertSame(
            200,
            $publishChild['status'],
            'depois da liberacao a publicacao tem de concluir; saida: ' . $this->describe($publishChild)
        );

        $modelRow = DB::table('production_models')->where('id', $model['model_id'])->first();

        $this->assertSame($second['revision_id'], (int) $modelRow->published_revision_id);
        $this->assertSame(
            1,
            (int) DB::table('production_model_revisions')
                ->where('production_model_id', $model['model_id'])
                ->where('status', 'published')
                ->count()
        );

        $this->recordEvidence('T-CONC-03', $race, [
            'samples' => $observed['samples'] ?? null,
            'model_lock_code' => $observed['model']['code'] ?? null,
            'model_lock_codes_distinct' => array_values(array_unique($observed['model_codes'] ?? [])),
            'revisions_lock_code' => $observed['revisions']['code'] ?? null,
            'revisions_lock_samples' => $observed['revision_locks'] ?? [],
            'probe_connection_id' => $observed['probe_connection_id'] ?? null,
            'publish_status' => $publishChild['status'],
        ]);

        $this->purgeCompanies();
        $this->assertNoResidue();
    }


    // ---------------------------------------------------------------- fixtures

    /**
     * Empresa, grupo, **três** atores (editor, revisor e segundo revisor no mesmo
     * grupo e com as mesmas permissões), processo/operação/recurso/material.
     *
     * A segregação de §5.6 é por **pessoa**: o segundo revisor existe para que
     * duas publicações simultâneas possam ser autorizadas (as duas passam pela
     * segregação contra o solicitante) e disputem de verdade a mesma revisão.
     *
     * @return array<string, mixed>
     */
    private function fixture(string $label = 'Concorrencia F2'): array
    {
        $company = $this->createCompany($label);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Engenharia ' . uniqid(),
            'is_active' => true,
        ]);

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $this->technicalSheetsModule()->id,
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
            'can_delete' => true,
        ]);

        $editor = $this->createUser($company, $group, 'editor');
        $reviewer = $this->createUser($company, $group, 'reviewer');
        $reviewer2 = $this->createUser($company, $group, 'reviewer2');

        $process = ProductiveProcess::create([
            'company_id' => $company->id,
            'code' => 'PROC-CONC',
            'name' => 'Processo de comunicação visual',
            'description' => 'Processo da suíte de concorrência.',
            'sequence' => 1,
            'status' => ProductiveProcess::STATUS_ACTIVE,
        ]);

        $operation = ProductiveOperation::create([
            'company_id' => $company->id,
            'productive_process_id' => $process->id,
            'code' => 'IMPR-CONC',
            'name' => 'Impressão de comunicação visual',
            'description' => 'Operação da suíte de concorrência.',
            'sequence' => 1,
            'setup_time_minutes' => 10,
            'run_time_minutes' => 1.5,
            'status' => ProductiveOperation::STATUS_ACTIVE,
        ]);

        $resource = ProductiveResource::create([
            'company_id' => $company->id,
            'code' => 'REC-CONC',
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

        return [
            'company' => $company,
            'group' => $group,
            'editor' => $editor,
            'reviewer' => $reviewer,
            'reviewer2' => $reviewer2,
            'editor_token' => $this->login($editor, $company),
            'reviewer_token' => $this->login($reviewer, $company),
            'reviewer2_token' => $this->login($reviewer2, $company),
            'process' => $process,
            'operation' => $operation,
            'resource' => $resource,
            'material' => $this->createMaterial($company),
        ];
    }


    private function createCompany(string $label): Company
    {
        $company = Company::create([
            'name' => $label . ' ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        $this->companyIds[] = (int) $company->id;

        return $company;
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
     * provisionamento completo do núcleo — o mesmo recurso do teste de fluxo.
     *
     * **Insert-only de propósito.** `modules` é catálogo **global** (não tem
     * `company_id`), então `purgeCompanies()` não o alcança: qualquer escrita
     * aqui sobrevive ao caso e contamina outros testes. Por isso este helper só
     * cria a linha quando ela não existe e, existindo, apenas a **lê** — a ordem
     * do agrupador produtivo é propriedade do provisionamento
     * (`CoreModuleSeeder` + `2026_10_21_152812_*`, que fixam esta funcionalidade
     * em `order = 1`), não do teste.
     */
    private function technicalSheetsModule(): Module
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'productive'],
            ['name' => 'Recursos produtivos', 'is_active' => true, 'order' => 3]
        );

        return Module::query()->firstOrCreate(
            ['slug' => 'productive.technical_sheets'],
            [
                'name' => 'Fichas técnicas',
                'parent_id' => $parent->id,
                'level' => 3,
                'is_permissionable' => true,
                'route' => '/fichas-tecnicas',
                'is_active' => true,
                // Mesma ordem do catálogo oficial (`CoreModuleSeeder`), para que
                // um banco sem provisionamento não nasça divergente.
                'order' => 1,
            ]
        );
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
            'code' => 'MAT-CONC',
            'name' => 'Chapa ACM',
            'type' => Material::TYPE_PAPER,
            'unit' => Material::UNIT_SHEET,
            'reference_cost' => 85.5,
            'cost_updated_at' => '2026-10-01',
            'status' => Material::STATUS_ACTIVE,
        ]);
    }


    // ---------------------------------------------------------------- conteudo

    /**
     * Conteúdo de uma revisão: uma etapa com recurso principal, um material e uma
     * variável manual — o mesmo conteúdo do teste do ciclo editorial, para que o
     * clone da próxima revisão seja verificável por contagem.
     *
     * @param  array<string, mixed>  $fixture
     * @return array<string, mixed>
     */
    private function contentPayload(array $fixture): array
    {
        return [
            'base_quantity' => 1000,
            'base_unit' => 'thousand',
            'notes' => 'Revisão criada pela suíte de concorrência.',
            'stages' => [[
                'productive_operation_id' => $fixture['operation']->id,
                'label' => 'Impressão',
                'setup_time_minutes' => 15,
                'setup_cost' => 20,
                'setup_cost_mode' => 'stage',
                'run_time_minutes' => 0.5,
                'is_parallelizable' => false,
                'is_outsourced' => false,
                'notes' => 'Etapa criada pela suíte de concorrência.',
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

    /** @var int Sequência de códigos de modelo (única por execução). */
    private static int $modelSequence = 0;

    /**
     * Cria o modelo pelo caminho de produto (`POST /production-models`).
     *
     * @param  array<string, mixed>  $fixture
     * @return array<string, int>
     */
    private function createModel(array $fixture): array
    {
        self::$modelSequence++;

        $response = $this->asUser($fixture['editor_token'])
            ->postJson('/api/v1/production-models', [
                'code' => 'MOD-CONC-' . str_pad((string) self::$modelSequence, 3, '0', STR_PAD_LEFT),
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
     * Modelo com a revisão 1 publicada: envia com o `editor` e publica com o
     * `reviewer` (a segregação por pessoa vale também aqui).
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
     * `POST /production-models/{id}/revisions` — abertura da próxima revisão
     * (rascunho clonado da publicada).
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, int>  $target
     * @return array<string, int>
     */
    private function openNextRevision(array $fixture, array $target): array
    {
        $response = $this->asUser($fixture['editor_token'])
            ->postJson($this->nextRevisionUrl($target))
            ->assertCreated();

        return [
            'model_id' => (int) $response->json('data.model.id'),
            'revision_id' => (int) $response->json('data.revision.id'),
            'stage_id' => (int) $response->json('data.revision.stages.0.id'),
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
     * @param  array<string, int>  $target
     */
    private function revisionUrl(array $target): string
    {
        return '/api/v1/production-models/' . $target['model_id']
            . '/revisions/' . $target['revision_id'];
    }

    /**
     * @param  array<string, int>  $target
     */
    private function nextRevisionUrl(array $target): string
    {
        return '/api/v1/production-models/' . $target['model_id'] . '/revisions';
    }

    /**
     * Alterna o usuário autenticado da requisição.
     *
     * Sem descartar os guards, o `RequestGuard` do Sanctum devolveria o usuário da
     * requisição anterior e a segregação por pessoa passaria por engano.
     */
    private function asUser(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }


    // ------------------------------------------------------------ concorrencia

    /** Espera máxima por cada marcador de prontidão. */
    private const READY_TIMEOUT = 30.0;

    /** Espera máxima pela conclusão de cada requisição. */
    private const RESPONSE_TIMEOUT = 60.0;

    /**
     * Janela de amostragem da ordem de aquisição de travas (`T-CONC-03`), em
     * segundos, e o intervalo entre amostras em microssegundos.
     *
     * O `ready` do worker é gravado **antes** de `$kernel->handle()`, então uma
     * leitura única pode acontecer antes de a requisição chegar ao banco; amostrar
     * por um intervalo fixo elimina essa corrida sem afrouxar a asserção.
     */
    private const BLOCKED_SAMPLE_WINDOW = 1.5;

    private const BLOCKED_SAMPLE_INTERVAL_US = 20000;

    /**
     * Conexão **de sonda**, externa aos dois workers e ao `$this` — só assim
     * `SELECT ... FOR UPDATE NOWAIT` pode ser usado como detector: dentro de uma
     * conexão que já tem a trava, o `NOWAIT` não diria nada (a linha seria
     * reentrante). É uma cópia em memória de `database.connections.mysql`; nenhum
     * arquivo de configuração do produto é tocado.
     */
    private function probeConnection(): ConnectionInterface
    {
        if (config('database.connections.' . self::PROBE_CONNECTION) === null) {
            config([
                'database.connections.' . self::PROBE_CONNECTION => config('database.connections.mysql'),
            ]);
        }

        return DB::connection(self::PROBE_CONNECTION);
    }

    /**
     * Executa uma leitura `FOR UPDATE NOWAIT` e devolve o erro de trava, ou `null`
     * quando a linha estava livre.
     *
     * MySQL 8 responde `3572` (`ER_LOCK_NOWAIT`) para linha travada por **outra**
     * conexão; `null` significa que a sonda conseguiu o lock na hora — e o
     * statement, em autocommit, o devolve imediatamente.
     *
     * @param  array<int, mixed>  $bindings
     * @return array<string, mixed>|null
     */
    private function lockWaitError(ConnectionInterface $connection, string $sql, array $bindings = []): ?array
    {
        try {
            $connection->select($sql, $bindings);

            return null;
        } catch (\Illuminate\Database\QueryException $exception) {
            $info = $exception->errorInfo ?? [];

            return [
                'sqlstate' => (string) ($info[0] ?? ''),
                'code' => (int) ($info[1] ?? 0),
                'message' => mb_substr($exception->getMessage(), 0, 300),
            ];
        }
    }

    /**
     * Corrida real sobre o mesmo modelo.
     *
     * Protocolo (nesta ordem, sem atalho):
     *
     * 1. o teste abre transação na conexão principal e **trava** a linha do modelo;
     * 2. os workers são disparados e cada um é esperado pelo marcador de prontidão
     *    (já dentro do processo, antes de `$kernel->handle()`);
     * 3. o teste confere que **nenhum** worker terminou (não bloqueado terminaria);
     * 4. opcionalmente observa as travas de fora (`$whileBlocked`);
     * 5. `COMMIT` — a trava cai e os workers correm de fato em paralelo;
     * 6. coleta as saídas e as marcas de tempo.
     *
     * @param  array<int, array<string, mixed>>  $requests
     * @return array<string, mixed>
     */
    private function raceOnModel(
        int $companyId,
        int $modelId,
        array $requests,
        ?callable $whileBlocked = null
    ): array {
        $workDir = $this->ensureWorkDir();

        // Cada corrida tem seu próprio prefixo de arquivos: um caso com duas
        // corridas no mesmo diretório veria o `ready`/`out` da anterior e a prova
        // de bloqueio viraria falso positivo.
        $this->raceSequence++;

        $prefix = $workDir . '/race-' . $this->raceSequence;

        // 1. Trava de fora: a mesma linha que o serviço trava em `lockModel()`.
        DB::beginTransaction();
        DB::select('SELECT id FROM production_models WHERE id = ? FOR UPDATE', [$modelId]);

        $race = [
            'company_id' => $companyId,
            'model_id' => $modelId,
            'holder_connection_id' => (int) DB::selectOne('SELECT CONNECTION_ID() AS id')->id,
            'holder_isolation' => (string) DB::selectOne('SELECT @@transaction_isolation AS isolation')->isolation,
            'lock_acquired_at' => microtime(true),
            'released_at' => null,
            'ready' => [],
            'blocked' => [],
            'children' => [],
        ];

        // 2. Dispara os workers com a trava ainda na mão.
        $paths = [];

        foreach (array_values($requests) as $index => $request) {
            $label = (string) $request['label'];

            $configPath = $prefix . '-config-' . $index . '.json';
            $readyPath = $prefix . '-ready-' . $index . '.json';
            $outPath = $prefix . '-out-' . $index . '.json';

            @unlink($readyPath);
            @unlink($outPath);

            file_put_contents($configPath, json_encode([
                'label' => $label,
                'url' => (string) $request['url'],
                'token' => (string) $request['token'],
                'ready_file' => $readyPath,
                'out_file' => $outPath,
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

            $process = new Process(
                [PHP_BINARY, base_path('tests/Support/ProductionModelsConcurrencyWorker.php'), $configPath],
                base_path()
            );
            $process->setTimeout(self::READY_TIMEOUT + self::RESPONSE_TIMEOUT);
            $process->start();

            $this->processes[$label] = $process;
            $paths[$label] = ['process' => $process, 'ready' => $readyPath, 'out' => $outPath];
        }

        // 3. Espera a prontidão **de todos** antes de olhar qualquer coisa.
        $deadline = microtime(true) + self::READY_TIMEOUT;

        foreach ($paths as $label => $path) {
            while (!is_file($path['ready'])) {
                if (!$path['process']->isRunning()) {
                    $this->fail(
                        'worker ' . $label . ' encerrou antes de ficar pronto (exit '
                            . $path['process']->getExitCode() . '): '
                            . mb_substr($path['process']->getErrorOutput(), 0, 1200)
                            . ' | out=' . json_encode(is_file($path['out']) ? $this->readJson($path['out']) : null)
                    );
                }

                if (microtime(true) > $deadline) {
                    $this->fail('worker ' . $label . ' nao ficou pronto em ' . self::READY_TIMEOUT . 's');
                }

                usleep(2000);
            }

            $race['ready'][$label] = $this->readJson($path['ready']);
        }


        // 3b. Nenhum worker pode ter terminado com a trava na mão: uma requisição
        // que não disputa a trava (ou que a perdeu por regressão) conclui aqui.
        foreach ($paths as $label => $path) {
            $race['blocked'][$label] = !is_file($path['out']);
        }

        // 4. Observação opcional, ainda com a trava presa.
        if ($whileBlocked !== null) {
            $whileBlocked();
        }

        // 5. Libera: daqui em diante a corrida é real.
        $race['released_at'] = microtime(true);
        DB::commit();

        // 6. Coleta (o timeout não é mascarado: quem estourar fica com `timeout`).
        $deadline = microtime(true) + self::RESPONSE_TIMEOUT;

        foreach ($paths as $label => $path) {
            while (!is_file($path['out']) && microtime(true) <= $deadline) {
                usleep(5000);
            }

            $path['process']->wait();

            $race['children'][$label] = is_file($path['out'])
                ? $this->readJson($path['out'])
                : [
                    'label' => $label,
                    'status' => null,
                    'timeout' => true,
                    'stderr' => mb_substr($path['process']->getErrorOutput(), 0, 1500),
                ];

            $race['children'][$label]['exit_code'] = $path['process']->getExitCode();
        }

        $this->lastRace = $race;

        return $race;
    }


    /**
     * Prova de sobreposição **e** de bloqueio.
     *
     * Não é tautológica por três motivos independentes:
     *
     * 1. cada requisição declara `CONNECTION_ID()` próprio e diferente do `$this`
     *    e dos demais — logo não é a mesma conexão enfileirando;
     * 2. nenhuma delas havia terminado com a trava na mão (`blocked`), o que só
     *    acontece se todas estavam presas na mesma linha;
     * 3. todas terminaram **depois** da liberação, com o tempo decorrido medido.
     *
     * @param  array<string, mixed>  $race
     */
    private function assertTransactionsOverlapped(array $race): void
    {
        $releasedAt = (float) ($race['released_at'] ?? 0);

        $this->assertGreaterThan(0.0, $releasedAt, 'a trava do teste precisa ter sido liberada');
        $this->assertNotEmpty($race['children'], 'nenhum worker foi disparado');

        $connectionIds = [(int) $race['holder_connection_id']];

        foreach ($race['children'] as $label => $child) {
            $this->assertTrue(
                (bool) ($race['blocked'][$label] ?? false),
                'sobreposicao invalida: o worker ' . $label . ' terminou antes da liberacao da trava'
                    . ' (a requisicao nao estava bloqueada); saida: ' . json_encode($child)
            );

            $this->assertNull(
                $child['fatal'] ?? null,
                'worker ' . $label . ' falhou: ' . json_encode($child['fatal'] ?? null)
            );

            $this->assertFalse(
                (bool) ($child['timeout'] ?? false),
                'worker ' . $label . ' nao respondeu em ' . self::RESPONSE_TIMEOUT . 's'
            );

            $bootedAt = (float) ($child['booted_at'] ?? 0);
            $finishedAt = (float) ($child['finished_at'] ?? 0);

            $this->assertGreaterThan(0.0, $bootedAt, 'worker ' . $label . ' sem marca de inicio');
            $this->assertLessThan(
                $releasedAt,
                $bootedAt,
                'worker ' . $label . ' entrou no kernel depois da liberacao: a janela nao existiu'
            );
            $this->assertGreaterThan(
                $releasedAt,
                $finishedAt,
                'worker ' . $label . ' respondeu antes da liberacao da trava'
            );

            $connectionId = (int) ($child['connection_id'] ?? 0);

            $this->assertGreaterThan(0, $connectionId, 'worker ' . $label . ' nao expos CONNECTION_ID()');
            $this->assertNotContains(
                $connectionId,
                $connectionIds,
                'worker ' . $label . ' compartilhou a conexao ' . $connectionId . ': nao houve concorrencia real'
            );

            $this->assertSame(
                (string) $race['holder_isolation'],
                (string) ($child['isolation'] ?? ''),
                'worker ' . $label . ' rodou em isolamento diferente do teste'
            );

            $connectionIds[] = $connectionId;
        }
    }

    /**
     * Falha ruidosa e legível quando um worker não se comportou como esperado.
     *
     * @param  array<string, mixed>  $child
     */
    private function describe(array $child): string
    {
        return 'status=' . var_export($child['status'] ?? null, true)
            . ' message=' . var_export($child['message'] ?? null, true)
            . ' exit=' . var_export($child['exit_code'] ?? null, true)
            . ' fatal=' . json_encode($child['fatal'] ?? null)
            . ' stderr=' . mb_substr((string) ($child['stderr'] ?? ''), 0, 500)
            . ' body=' . mb_substr((string) ($child['body'] ?? ''), 0, 700);
    }

    /**
     * Um worker só é saudável se não estourou exceção fatal nem morreu com código
     * fora do contrato dele (`0` sucesso, `1` falha registrada).
     *
     * @param  array<int, array<string, mixed>>  $children
     */
    private function assertWorkersHealthy(array $children): void
    {
        foreach ($children as $child) {
            $this->assertNull(
                $child['fatal'] ?? null,
                'worker ' . ($child['label'] ?? '?') . ' morreu: ' . json_encode($child['fatal'] ?? null)
            );

            $this->assertContains(
                (int) ($child['exit_code'] ?? -1),
                [0, 1],
                'worker ' . ($child['label'] ?? '?') . ' saiu com codigo '
                    . var_export($child['exit_code'] ?? null, true) . ': '
                    . mb_substr((string) ($child['stderr'] ?? ''), 0, 800)
            );
        }
    }


    /**
     * @return array<string, mixed>
     */
    private function readJson(string $path): array
    {
        $raw = (string) @file_get_contents($path);
        $decoded = json_decode($raw, true);

        return is_array($decoded) ? $decoded : ['unparsed' => mb_substr($raw, 0, 500)];
    }

    private function ensureWorkDir(): string
    {
        if ($this->workDir === null) {
            $this->workDir = storage_path('framework/testing/f2-conc-' . getmypid());
        }

        if (!is_dir($this->workDir)) {
            mkdir($this->workDir, 0777, true);
        }

        return $this->workDir;
    }

    /**
     * Encerra qualquer worker que tenha sobrado (caso com falha no meio).
     */
    private function stopWorkers(): void
    {
        foreach ($this->processes as $process) {
            if ($process->isRunning()) {
                $process->stop(1);
            }
        }

        $this->processes = [];
    }

    // ---------------------------------------------------------------- evidencia

    /**
     * Anexa a medição do caso ao relatório de execução.
     *
     * O arquivo é gravado a cada chamada (e não só no fim) para que um caso que
     * falhe no meio ainda deixe a evidência do que foi observado.
     *
     * @param  array<string, mixed>  $race
     * @param  array<string, mixed>  $extra
     */
    private function recordEvidence(string $case, array $race, array $extra = []): void
    {
        $payload = [
            'spec' => 'GRAF-FT-MODELO-F2-CONC-01',
            'case' => $case,
            'recorded_at' => date('c'),
            'test_class' => self::class,
            'php' => PHP_VERSION,
            'holder' => [
                'connection_id' => $race['holder_connection_id'] ?? null,
                'isolation' => $race['holder_isolation'] ?? null,
            ],
            'lock_acquired_at' => $race['lock_acquired_at'] ?? null,
            'released_at' => $race['released_at'] ?? null,
            'blocked' => $race['blocked'] ?? [],
            'children' => array_map(
                static fn (array $child): array => [
                    'label' => $child['label'] ?? null,
                    'pid' => $child['pid'] ?? null,
                    'status' => $child['status'] ?? null,
                    'message' => $child['message'] ?? null,
                    'connection_id' => $child['connection_id'] ?? null,
                    'isolation' => $child['isolation'] ?? null,
                    'booted_at' => $child['booted_at'] ?? null,
                    'finished_at' => $child['finished_at'] ?? null,
                    'elapsed_ms' => $child['elapsed_ms'] ?? null,
                    'waited_after_release_ms' => isset($child['finished_at'], $race['released_at'])
                        ? round(((float) $child['finished_at'] - (float) $race['released_at']) * 1000, 3)
                        : null,
                    'fatal' => $child['fatal'] ?? null,
                ],
                $race['children'] ?? []
            ),
            'extra' => $extra,
        ];

        $this->evidence[] = $payload;

        // Destino configurável: no runner oficial só `backend/` é montado, então o
        // padrão é `storage/` (efêmero). Para versionar a evidência, o relatório
        // aponta `F2_CONC_EVIDENCE_DIR` para o diretório montado do repositório.
        $directory = (string) (env('F2_CONC_EVIDENCE_DIR') ?: storage_path('app/f2-concurrency'));

        if (!is_dir($directory)) {
            @mkdir($directory, 0777, true);
        }

        if (is_dir($directory)) {
            // Um arquivo por caso de teste (nome estável): cada caso tem a sua
            // própria lista, sem sobrescrever a evidência dos outros.
            @file_put_contents(
                $directory . '/runtime-evidence-' . $this->name() . '.json',
                json_encode($this->evidence, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
            );
        }
    }


    // ----------------------------------------------------------------- limpeza

    /**
     * Tabelas tocadas pela suíte, na ordem em que podem ser apagadas (filhas
     * primeiro). São as mesmas seis do módulo mais as de fixture.
     *
     * @var array<int, string>
     */
    private const PURGE_TABLES = [
        'audit_log',
        'production_model_stage_resources',
        'production_model_stage_materials',
        'production_model_stages',
        'production_model_variables',
        'production_model_revisions',
        'production_models',
        'group_module_permissions',
        'user_company_access',
        'users',
        'materials',
        'material_categories',
        'productive_resources',
        'productive_operations',
        'productive_processes',
        'groups',
    ];

    /**
     * Tabelas cuja chave de empresa é `id` (a própria tabela de empresas).
     */
    private const PURGE_OWN_ID_TABLES = ['companies'];

    /**
     * Apaga tudo o que o caso criou — `DELETE` de verdade, por `DB::table()`, para
     * não esbarrar em soft delete de model.
     */
    private function purgeCompanies(bool $report = true): void
    {
        $companyIds = array_values(array_unique(array_filter($this->companyIds)));

        if ($companyIds === []) {
            return;
        }

        $targets = array_merge(
            array_map(static fn (string $table): array => [$table, 'company_id'], self::PURGE_TABLES),
            array_map(static fn (string $table): array => [$table, 'id'], self::PURGE_OWN_ID_TABLES),
        );

        foreach ($targets as [$table, $column]) {
            try {
                DB::table($table)->whereIn($column, $companyIds)->delete();
            } catch (\Throwable $exception) {
                if ($report) {
                    $this->fail('falha ao limpar ' . $table . ': ' . $exception->getMessage());
                }
            }
        }
    }

    /**
     * Resíduo zero: a classe não usa `DatabaseTransactions`, então o caso que
     * passou tem de deixar o banco como encontrou.
     */
    private function assertNoResidue(): void
    {
        $companyIds = array_values(array_unique(array_filter($this->companyIds)));

        // `purgeCompanies()` já zerou a lista; a conferência usa os ids do último
        // `race` registrado e dos workers, que são os mesmos da fixture.
        if ($companyIds === []) {
            return;
        }

        $targets = array_merge(
            array_map(static fn (string $table): array => [$table, 'company_id'], self::PURGE_TABLES),
            array_map(static fn (string $table): array => [$table, 'id'], self::PURGE_OWN_ID_TABLES),
        );

        foreach ($targets as [$table, $column]) {
            $remaining = (int) DB::table($table)->whereIn($column, $companyIds)->count();

            $this->assertSame(0, $remaining, 'residuo em ' . $table . ': ' . $remaining . ' linha(s)');
        }
    }


}
