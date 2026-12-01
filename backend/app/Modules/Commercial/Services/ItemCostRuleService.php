<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\ItemConfigurationException;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\Materials\Models\Material;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Services\Audit\AuditLogService;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R6.3 §5.2/§5.6 — regras de custo comercial.
 *
 * Três operações, uma por endpoint da série: **escrita** (`CB1-E10`,
 * `POST`/`PUT`, o corpo deste docblock até §5.6.9), **listagem** (`CB1-E09`,
 * `GET /cost-rules` — {@see self::paginate()}) e **estado** (`CB1-E11`,
 * `PATCH /cost-rules/{id}/status` — {@see self::updateStatus()}).
 *
 * A camada 1 (transporte) fica no `Request`; a camada 2 (vocabulário, alvo do
 * efeito, valor obrigatório, chave monetária, precedência única) fica no
 * {@see CostRuleValidator}, que é a **autoridade** e não é reimplementada aqui.
 * O que só este serviço pode fazer é o que exige **o banco**: resolver o escopo
 * (item/versão), conferir a **pertença** das referências (etapa, material,
 * recurso) e persistir regra + conjunto de opções + auditoria na mesma
 * transação.
 *
 * ## Ordem dos portões (§5.6.9)
 *
 * 1. **escopo** — item/versão inexistente, de outra empresa ou de outro item
 *    ⇒ `404` (`item_not_found` / `reference_not_found`, §8.2/§5.6.6). Vem
 *    primeiro porque sem escopo não existe “regra” a validar;
 * 2. **alvo e referências por consulta** — §5.6.6, `D-5`/`D-6`: alvo estrutural
 *    da versão ⇒ `422 rule_target_foreign`; material/recurso da empresa ⇒ `404
 *    reference_not_found`. Vem **antes** da forma porque o contrato a coloca na
 *    etapa 4, antes do validador (etapa 5);
 * 3. **forma** — `CostRuleValidator` ⇒ `422 configuration.rule_*` (§4.4/§4.5),
 *    incluindo a pertença das **opções** da condição (§5.6.4).
 *
 * ## `D-5` — pertença na escrita, sem travar edição de terceiros
 *
 * §5.6 manda validar a pertença do alvo na escrita e o
 * {@see CostRuleValidator} **omite de propósito** (“o pertencimento real é
 * conferido onde a composição existe”). Aqui a conferência existe para o que o
 * cliente está **declarando agora**: no `PUT`, uma referência **igual à
 * persistida** não é reconferida. Sem essa ressalva, uma regra válida ficaria
 * **impossível de editar** depois que a etapa alvo fosse reescrita — que é
 * exatamente o risco que o validador registra no próprio docblock.
 *
 * ## `D-4` — o conjunto de opções
 *
 * `option_ids` não é coluna: sai do `normalized()` do validador e é gravado em
 * `item_cost_effect_rule_options`, sempre com o `company_id` do contexto (§8.6)
 * e sempre **substituindo** o conjunto anterior — `PUT` é substituição
 * integral, como `choices` em §5.5. Mandar `option_ids` com condição que não é
 * `attribute_option_in` é **recusado**, nunca descartado em silêncio (§4.4):
 * seria um conjunto gravado sem validação de pertença.
 *
 * ## `D-7` — sem `rule_conflict` no cadastro
 *
 * `configuration.rule_conflict` existe só na **avaliação**
 * (`ItemCostEffectApplier`): duas regras ativas que mexem no mesmo alvo com
 * valores diferentes são detectadas quando as duas se aplicam, porque só ali
 * as condições foram resolvidas. Repetir a checagem no cadastro inventaria uma
 * decisão que o motor não toma (uma regra `ativo = 1` e outra `ativo = 0` são
 * legítimas isoladamente) e criaria recusa de algo que o motor aceita (P1).
 *
 * ## `D-8` — `is_active` não entra
 *
 * Criar deixa a regra **ativa** (`is_active = true`, o default da coluna); o
 * `PUT` **preserva** o estado lido do banco. Ligar/desligar é `CB1-E11`, com
 * rota própria — aceitar o campo aqui criaria duas verdades sobre o mesmo
 * estado.
 *
 * ## `P04` — a corrida de `precedence` não vira `500`
 *
 * A conferência de precedência do {@see CostRuleValidator} é um `EXISTS` **sem
 * lock**: entre ela e o `INSERT`/`UPDATE` cabe outra requisição, e a garantia
 * real é o índice `unique`
 * `item_cost_effect_rules_company_item_version_precedence_unique`. Quando a
 * segunda escrita chega ao índice, o `MySQL` devolve `1062` e o
 * `Illuminate\Database\UniqueConstraintViolationException` subia sem tradução:
 * `500` com `SQLSTATE` no corpo, para uma condição que §8.2 linha 15 e §11.1
 * nomeiam (`422 configuration.rule_precedence_duplicated`).
 *
 * {@see self::saveOrConflict()} traduz **exatamente** essa violação —
 * `SQLSTATE 23000` **e** o nome do índice de precedência na mensagem — e
 * reescreve o código porque o serviço é o único ponto que conhece a
 * precedência pedida (o validador já passou, então ele não tem como saber que
 * falhou).
 *
 * ## `CORR-01`/`A` — a duplicidade de `code` também sai do `500`
 *
 * A `P04-F01` registrava que a duplicidade de `code` seguia **sem tradução**:
 * o índice `item_cost_effect_rules_company_item_version_code_unique` recusava,
 * o `UniqueConstraintViolationException` subia e a resposta era `500` com
 * `SQLSTATE` no corpo. O argumento de não confundir os campos continua valendo —
 * e é **por isso** que a tradução é por **nome de índice**, não por `SQLSTATE`:
 * `code` repetido ⇒ `422 configuration.rule_code_duplicated` com
 * `errors.code`; precedência repetida ⇒ `422 rule_precedence_duplicated` com
 * `errors.precedence`. Qualquer outro `23000` (inclusive o `uq_` do pivot de
 * opções) continua subindo intacto.
 *
 * Não é `409`: §11.1 reserva `409` a `locked` (versão ativa) e a
 * `rule_conflict` pertence à **avaliação** (`D-7`). A condição aqui é a mesma
 * do caminho sequencial que já responde `422` desde o F4-HTTP-02 — a única
 * diferença é **quem** detectou.
 */
class ItemCostRuleService
{
    /** Colunas publicadas na auditoria (sem carimbos e sem autoria). */
    private const AUDIT_EXCLUDED = [
        'created_at',
        'updated_at',
        'deleted_at',
        'created_by',
        'updated_by',
    ];

    /**
     * Índice que garante a precedência única no escopo item+versão.
     *
     * Vem da migration `2026_11_05_120200_create_item_cost_effect_rules_table`;
     * é o critério que separa **esta** violação de qualquer outra integridade.
     */
    private const PRECEDENCE_UNIQUE_INDEX = 'item_cost_effect_rules_company_item_version_precedence_unique';

    /**
     * Índice que garante o `code` único no escopo item+versão (`CORR-01`/`A`).
     *
     * Também da `2026_11_05_120200_*`. Como o `PUT` é proibido de trocar o
     * `code` (§5.6.3), a violação só nasce em `POST` — ou na corrida entre dois
     * `POST` idênticos, que é justamente o caso que o `EXISTS` do validador não
     * cobre.
     */
    private const CODE_UNIQUE_INDEX = 'item_cost_effect_rules_company_item_version_code_unique';

    /** Tamanho de página padrão da listagem (`CB1-E09`), igual ao de `CB1-E08`. */
    public const DEFAULT_PER_PAGE = 15;

    /**
     * Teto de página da listagem.
     *
     * Duas leituras, e elas se completam: `ItemCostRuleIndexRequest` **recusa**
     * `per_page` acima disto (`max:`) para o cliente saber o que pediu; o
     * serviço **trunca** (`min()`), porque é chamado também sem `Request` e um
     * `per_page` absurdo nunca pode virar uma consulta sem limite.
     */
    public const MAX_PER_PAGE = 100;

    /**
     * Relações do envelope de leitura (`CB1-E09`).
     *
     * São exatamente as que `ItemCostRulePresenter::toArray()` publica como
     * rótulo — `catalogItem` (item), `technicalSheetVersion.sheet` (código/nome
     * da ficha), `options.catalogAttributeOption` (o `label` de cada opção do
     * conjunto). Carregá-las aqui é o que impede o `loadMissing()` do presenter
     * de virar N+1 na listagem.
     *
     * `targetStage` **não** entra: o presenter publica `target_stage_id`, não um
     * resumo da etapa — carregar a relação seria consulta por linha sem uso.
     */
    private const LIST_RELATIONS = [
        'catalogItem',
        'technicalSheetVersion.sheet',
        'options.catalogAttributeOption',
    ];

    public function __construct(
        private readonly CostRuleValidator $validator,
        private readonly AuditLogService $auditLogService,
    ) {
    }

    /**
     * `POST` — cria a regra, o conjunto de opções e a auditoria numa transação.
     *
     * @param  array<string, mixed>  $payload  saída de `StoreItemCostRuleRequest::rulePayload()`
     *
     * @throws ItemConfigurationException 404 escopo/referência, 422 domínio
     */
    public function create(int $companyId, array $payload, ?int $userId, Request $request): ItemCostEffectRule
    {
        $item = $this->resolveItem($companyId, $this->integer($payload['catalog_item_id'] ?? null));
        $version = $this->resolveVersion($companyId, $item, $this->integer($payload['technical_sheet_version_id'] ?? null));

        $scope = [
            'company_id' => $companyId,
            'catalog_item_id' => $item->id,
            'technical_sheet_version_id' => $version->id,
        ];

        $scoped = array_merge($payload, $scope);

        // §5.6.9: etapa 4 (escopo por consulta) vem **antes** da etapa 5
        // (`CostRuleValidator`). A pertença do alvo e dos insumos é checagem de
        // banco: o validador é só de forma e delega isto à camada de cima.
        $this->assertStructuralTargets($companyId, $version, $scoped, null);
        $this->assertValueReferences($companyId, $scoped, null);

        $normalized = $this->validator->validate($scoped);

        $optionIds = $this->assertOptionSet($normalized, $payload['option_ids'] ?? []);

        return DB::transaction(function () use ($companyId, $normalized, $scope, $optionIds, $userId, $request): ItemCostEffectRule {
            $rule = new ItemCostEffectRule();
            $rule->fill(array_merge($normalized, $scope, ['is_active' => true]));
            $this->saveOrConflict($rule);

            $this->syncOptions($rule, $optionIds);

            $rule = $this->reload($rule);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'item_cost_rule.created',
                $request,
                'item_cost_rule',
                $rule->id,
                null,
                $this->auditPayload($rule)
            );

            return $rule;
        });
    }

    /**
     * `PUT` — substitui o corpo da regra (§5.6.3).
     *
     * Três passos antes de validar, todos de §5.6.3:
     *
     * 1. a regra tem de existir **na empresa** ⇒ senão `404 rule_not_found`
     *    (a mensagem não distingue “não existe” de “é de outra empresa”);
     * 2. `catalog_item_id`, `technical_sheet_version_id` e `code` são
     *    **imutáveis**: o valor omitido é reposto do banco e o divergente é
     *    recusado com `422 errors.<campo>` **sem** `code` — é camada 1, não
     *    domínio (§8.1). Trocar o item ou a versão não é editar: é outra regra;
     * 3. `is_active` **não** é tocado (`D-8`).
     *
     * @param  array<string, mixed>  $payload  saída de `UpdateItemCostRuleRequest::rulePayload()`
     *
     * @throws ItemConfigurationException 404 regra/referência, 422 domínio
     * @throws ValidationException 422 imutável divergente (camada 1)
     */
    public function update(int $companyId, int $ruleId, array $payload, ?int $userId, Request $request): ItemCostEffectRule
    {
        $rule = $this->find($companyId, $ruleId);
        $before = $this->auditPayload($rule);

        $payload = $this->applyImmutables($rule, $payload);

        $version = $this->resolveVersionById($companyId, (int) $payload['technical_sheet_version_id']);

        $scope = [
            'company_id' => $companyId,
            'catalog_item_id' => $rule->catalog_item_id,
            'technical_sheet_version_id' => $rule->technical_sheet_version_id,
        ];

        $scoped = array_merge($payload, $scope);

        // Mesma ordem do `POST` (§5.6.9): referências por consulta e **depois**
        // o validador. O que já está persistido não é reconferido — inclusive
        // alvo cuja composição foi reescrita depois do cadastro (§5.6.6).
        $this->assertStructuralTargets($companyId, $version, $scoped, $rule);
        $this->assertValueReferences($companyId, $scoped, $rule);

        $normalized = $this->validator->validate($scoped, $rule->id);

        // `D-8`: `is_active` é de `CB1-E11` (`PATCH .../status`). O validador
        // devolve a chave (é coluna), mas aqui ela **não** é aplicada — sem o
        // `unset`, o `null` do payload apagaria o estado de ligar/desligar.
        unset($normalized['is_active']);

        $optionIds = $this->assertOptionSet($normalized, $payload['option_ids'] ?? []);

        return DB::transaction(function () use ($companyId, $rule, $normalized, $optionIds, $userId, $request, $before): ItemCostEffectRule {
            $rule->fill($normalized);
            $this->saveOrConflict($rule);

            $this->syncOptions($rule, $optionIds);

            $rule = $this->reload($rule);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'item_cost_rule.updated',
                $request,
                'item_cost_rule',
                $rule->id,
                $before,
                $this->auditPayload($rule)
            );

            return $rule;
        });
    }

    /**
     * Regra viva da empresa — `404 configuration.rule_not_found` quando não
     * existe **ou** quando é de outra empresa (mesma resposta, §8.6: nada de
     * enumerar ids alheios).
     *
     * @throws ItemConfigurationException
     */
    public function find(int $companyId, int $ruleId): ItemCostEffectRule
    {
        $rule = ItemCostEffectRule::query()
            ->forCompany($companyId)
            ->find($ruleId);

        if (! $rule instanceof ItemCostEffectRule) {
            throw ItemConfigurationException::forCode(ItemCostCodes::RULE_NOT_FOUND, 'id');
        }

        return $rule;
    }

    /**
     * Listagem paginada da empresa — `CB1-E09` (§5.2, §5.6.8).
     *
     * Filtros do contrato: `catalog_item_id` e `technical_sheet_version_id`
     * (“lista regras do item/versão”). Não há filtro por empresa nem por
     * `company_id` na query: o escopo vem do `company.context` (§8.6) — um
     * `company_id` enviado pelo cliente é **ignorado**, como manda `T-IS-02`.
     *
     * Ordem `precedence` asc, `id` asc: é a ordem em que o motor aplica as
     * regras (`ItemCostRuleMatcher::load` ordena por `precedence`, `effect_type`
     * e `id`), então a tela do gestor mostra a sequência de avaliação. O
     * desempate por `id` mantém a paginação estável quando duas regras
     * compartilham precedência em itens/versões diferentes.
     *
     * `is_active` **não** é filtro: é estado publicado em cada linha (§5.6.2,
     * `D-8`) e filtrar por ele seria inventar parâmetro que o contrato não tem.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $companyId, array $filters = []): LengthAwarePaginator
    {
        $query = ItemCostEffectRule::query()
            ->forCompany($companyId)
            ->with(self::LIST_RELATIONS);

        if (! empty($filters['catalog_item_id'])) {
            $query->where('catalog_item_id', (int) $filters['catalog_item_id']);
        }

        if (! empty($filters['technical_sheet_version_id'])) {
            $query->where('technical_sheet_version_id', (int) $filters['technical_sheet_version_id']);
        }

        $perPage = (int) ($filters['per_page'] ?? self::DEFAULT_PER_PAGE);

        return $query
            ->orderBy('precedence')
            ->orderBy('id')
            ->paginate(max(1, min($perPage, self::MAX_PER_PAGE)))
            ->withQueryString();
    }

    /**
     * `PATCH /cost-rules/{id}/status` — liga/desliga a regra (`CB1-E11`, `D-8`).
     *
     * Desligar **não** apaga (§5.6.0/§5.1: o módulo não tem `DELETE`) e **não**
     * libera a `precedence`: a unicidade do índice vale para a linha viva, ativa
     * ou não (§5.6.5). Quem calcula é que passa a ignorar a regra —
     * `ItemCostRuleMatcher::load` filtra `is_active = true` (`:76`) —, e nenhuma
     * coluna muda de significado aqui.
     *
     * Idempotente de propósito: pedir o estado que a regra **já** tem devolve
     * `200` com o corpo atual e **não** grava auditoria (não houve transição) —
     * mesmo critério de `CustomerService::updateStatus`. É o que permite à tela
     * reenviar o `PATCH` depois de um timeout sem duplicar rastro.
     *
     * @throws ItemConfigurationException `404 configuration.rule_not_found`
     */
    public function updateStatus(
        int $companyId,
        int $ruleId,
        bool $isActive,
        ?int $userId,
        Request $request
    ): ItemCostEffectRule {
        return DB::transaction(function () use ($companyId, $ruleId, $isActive, $userId, $request): ItemCostEffectRule {
            $rule = $this->find($companyId, $ruleId);
            $previous = (bool) $rule->is_active;

            if ($previous !== $isActive) {
                $rule->fill(['is_active' => $isActive])->save();

                $this->auditLogService->log(
                    $userId,
                    $companyId,
                    'item_cost_rule.status_changed',
                    $request,
                    'item_cost_rule',
                    $rule->id,
                    ['is_active' => $previous],
                    ['is_active' => (bool) $rule->is_active]
                );
            }

            return $this->reload($rule);
        });
    }

    // ---------------------------------------------------------------------
    // Escopo (§5.6.6) — 404 sem revelar existência alheia
    // ---------------------------------------------------------------------

    /**
     * Item da empresa. Descartado (`SoftDeletes`) conta como inexistente — a
     * regra apontaria para um item que não pode mais ser configurado.
     *
     * @throws ItemConfigurationException `404 configuration.item_not_found`
     */
    private function resolveItem(int $companyId, ?int $itemId): CatalogItem
    {
        $item = $itemId === null
            ? null
            : CatalogItem::query()->where('company_id', $companyId)->find($itemId);

        if (! $item instanceof CatalogItem) {
            throw ItemConfigurationException::forCode(ItemCostCodes::ITEM_NOT_FOUND, 'catalog_item_id');
        }

        return $item;
    }

    /**
     * Versão da ficha **do item** e da empresa.
     *
     * `404 configuration.reference_not_found` em todos os casos de falha —
     * versão inexistente, de outra empresa ou de **outro item** — porque os
     * três são a mesma coisa para o cliente: aquele id não endereça uma versão
     * deste item. A resposta idêntica é o que impede enumerar versões alheias
     * (§8.6, `D-2`).
     *
     * @throws ItemConfigurationException `404 configuration.reference_not_found`
     */
    private function resolveVersion(int $companyId, CatalogItem $item, ?int $versionId): TechnicalSheetVersion
    {
        $version = $versionId === null
            ? null
            : TechnicalSheetVersion::query()
                ->where('company_id', $companyId)
                ->whereHas('sheet', static fn ($query) => $query->where('catalog_item_id', $item->id))
                ->find($versionId);

        if (! $version instanceof TechnicalSheetVersion) {
            throw ItemConfigurationException::forCode(ItemCostCodes::REFERENCE_NOT_FOUND, 'technical_sheet_version_id');
        }

        return $version;
    }

    /**
     * Versão já persistida na regra (`PUT` não troca o escopo).
     *
     * @throws ItemConfigurationException `404 configuration.reference_not_found`
     */
    private function resolveVersionById(int $companyId, int $versionId): TechnicalSheetVersion
    {
        $version = TechnicalSheetVersion::query()
            ->where('company_id', $companyId)
            ->find($versionId);

        if (! $version instanceof TechnicalSheetVersion) {
            throw ItemConfigurationException::forCode(ItemCostCodes::REFERENCE_NOT_FOUND, 'technical_sheet_version_id');
        }

        return $version;
    }

    // ---------------------------------------------------------------------
    // §5.6.3 — imutáveis e pertença das referências
    // ---------------------------------------------------------------------

    /**
     * Repõe os imutáveis omitidos e recusa os divergentes (`422` de camada 1).
     *
     * Eco idempotente: mandar o valor que já está gravado é aceito (a tela pode
     * reenviar o formulário inteiro); trocar é `422 errors.<campo>` — sem
     * `code`, porque não existe código de domínio para “trocou o escopo” e
     * inventar um alargaria o envelope congelado (§8.2).
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     *
     * @throws ValidationException
     */
    private function applyImmutables(ItemCostEffectRule $rule, array $payload): array
    {
        $immutables = [
            'catalog_item_id' => [$rule->catalog_item_id, 'O item da regra não pode ser alterado.'],
            'technical_sheet_version_id' => [$rule->technical_sheet_version_id, 'A versão da ficha técnica da regra não pode ser alterada.'],
            'code' => [$rule->code, 'O código da regra não pode ser alterado.'],
        ];

        $errors = [];

        foreach ($immutables as $field => [$current, $message]) {
            $incoming = $payload[$field] ?? null;

            if ($incoming === null) {
                $payload[$field] = $current;

                continue;
            }

            if ((string) $incoming !== (string) $current) {
                $errors[$field] = [$message];
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return $payload;
    }

    /**
     * **Alvo estrutural** da versão pinada (`D-5`): etapa, vínculo de material e
     * a coerência entre os dois.
     *
     * Código **`422 configuration.rule_target_foreign`**, não `404`: a família do
     * código é decisão de §5.6.6 — `404 configuration.reference_not_found` é só
     * de **referência de valor ou escopo** (`technical_sheet_version_id`,
     * `value_material_id`, `value_resource_id`), e `T-RL-14` exige as duas
     * famílias no mesmo caso, cada uma com a sua âncora.
     *
     * No `PUT`, o alvo **igual ao já persistido** não é reconferido: é o que
     * mantém a regra editável depois que a versão foi reescrita (a recusa passa
     * a ser da leitura, §5.6.6 coluna direita).
     *
     * @param  array<string, mixed>  $payload
     *
     * @throws ItemConfigurationException `422 configuration.rule_target_foreign`
     */
    private function assertStructuralTargets(
        int $companyId,
        TechnicalSheetVersion $version,
        array $payload,
        ?ItemCostEffectRule $existing
    ): void {
        $stageId = $this->integer($payload['target_stage_id'] ?? null);
        $linkId = $this->integer($payload['target_material_link_id'] ?? null);

        if ($this->isNewReference('target_stage_id', $stageId, $existing)) {
            $inVersion = TechnicalSheetStage::query()
                ->where('company_id', $companyId)
                ->where('technical_sheet_version_id', $version->id)
                ->whereKey($stageId)
                ->exists();

            if (! $inVersion) {
                throw ItemConfigurationException::forCode(ItemCostCodes::RULE_TARGET_FOREIGN, 'target_stage_id');
            }
        }

        if (! $this->isNewReference('target_material_link_id', $linkId, $existing)) {
            return;
        }

        // §8.2/`D-5`: o vínculo existe **na versão** *e* pertence à etapa alvo.
        // Sem a segunda metade a regra apontaria para o material de outra etapa e
        // o efeito cairia no lugar errado (§5.6.6).
        $link = TechnicalSheetStageMaterial::query()
            ->where('company_id', $companyId)
            ->whereHas('stage', static fn ($query) => $query->where('technical_sheet_version_id', $version->id))
            ->when($stageId !== null, static fn ($query) => $query->where('technical_sheet_stage_id', $stageId))
            ->find($linkId);

        if (! $link instanceof TechnicalSheetStageMaterial) {
            throw ItemConfigurationException::forCode(ItemCostCodes::RULE_TARGET_FOREIGN, 'target_material_link_id');
        }
    }

    /**
     * **Referência de valor** da empresa (`D-6`): material e recurso do efeito.
     *
     * `404 configuration.reference_not_found` com a **mesma** resposta para “não
     * existe” e “é de outra empresa” — nenhum id volta no corpo, a âncora é o
     * nome do campo, e é isso que impede enumerar ids alheios (`D-6`).
     *
     * ## Matriz por `effect_type` (§5.6.6, `R6.2`) — a composição não entra aqui
     *
     * O contrato vigente não pede “insumo **usado pela versão**”: para o **insumo
     * de valor** exige apenas existir **na empresa** (`D-6`), e a pertença à
     * **composição** é exigida só do **alvo estrutural** (`assertStructuralTargets()`).
     * A distinção é funcional, não uma dispensa: `replace_material` e
     * `add_resource` existem exatamente para trazer um insumo que a versão
     * **ainda não usa**, e `remove_resource` trata a ausência do vínculo como
     * *no-op* (`ItemCostEffectApplier::removeResource()`), de modo que exigir o
     * vínculo prévio tornaria os três efeitos **incriáveis por HTTP**. A forma do
     * valor continua sendo cobrada no validador — inclusive `remove_resource`
     * **sem** `value_resource_id` ⇒ `422 rule_effect_unsupported` (`A-1`).
     *
     * @param  array<string, mixed>  $payload
     *
     * @throws ItemConfigurationException `404 configuration.reference_not_found`
     */
    private function assertValueReferences(int $companyId, array $payload, ?ItemCostEffectRule $existing): void
    {
        $materialId = $this->integer($payload['value_material_id'] ?? null);

        if ($this->isNewReference('value_material_id', $materialId, $existing)) {
            $exists = Material::query()
                ->where('company_id', $companyId)
                ->whereKey($materialId)
                ->exists();

            if (! $exists) {
                throw ItemConfigurationException::forCode(ItemCostCodes::REFERENCE_NOT_FOUND, 'value_material_id');
            }
        }

        $resourceId = $this->integer($payload['value_resource_id'] ?? null);

        if (! $this->isNewReference('value_resource_id', $resourceId, $existing)) {
            return;
        }

        $exists = ProductiveResource::query()
            ->where('company_id', $companyId)
            ->whereKey($resourceId)
            ->exists();

        if (! $exists) {
            throw ItemConfigurationException::forCode(ItemCostCodes::REFERENCE_NOT_FOUND, 'value_resource_id');
        }
    }

    /**
     * A referência está sendo **declarada agora**? Ausente nunca é conferida (a
     * coluna fica nula) e igual à persistida também não (é o eco idempotente do
     * `PUT`, §5.6.3).
     */
    private function isNewReference(string $field, ?int $id, ?ItemCostEffectRule $existing): bool
    {
        if ($id === null) {
            return false;
        }

        return $existing === null || $this->integer($existing->{$field}) !== $id;
    }

    // ---------------------------------------------------------------------
    // `P04`/`CORR-01` — violações dos índices únicos (precedência e `code`)
    // ---------------------------------------------------------------------

    /**
     * Persiste a regra traduzindo **apenas** as duas corridas de índice único:
     * `precedence` (`P04`) e `code` (`CORR-01`/`A`).
     *
     * O `INSERT`/`UPDATE` é a última linha de defesa da unicidade: o validador
     * conferiu com `EXISTS` **sem lock** e a concorrência pode ter ocupado a
     * precedência (ou o código) entre a conferência e a escrita. Quando o índice
     * recusa, o erro chega aqui como
     * `Illuminate\Database\UniqueConstraintViolationException` (subclasse de
     * {@see QueryException}) e é reescrito no envelope de §11.3 — o **mesmo**
     * `422` que o caminho sequencial devolveria, com a âncora no campo que o
     * cliente enviou:
     *
     * - precedência ⇒ `configuration.rule_precedence_duplicated`, `errors.precedence`;
     * - `code` ⇒ `configuration.rule_code_duplicated`, `errors.code`.
     *
     * A mensagem da precedência usa o valor **pedido** (o do model, já
     * preenchido), e não um id: é o que a tela precisa para destacar o campo.
     *
     * @throws ItemConfigurationException 422 do índice que recusou
     * @throws QueryException qualquer outra violação de integridade, intacta
     */
    private function saveOrConflict(ItemCostEffectRule $rule): void
    {
        try {
            $rule->save();
        } catch (QueryException $exception) {
            if ($this->violatesIndex($exception, self::PRECEDENCE_UNIQUE_INDEX)) {
                throw ItemConfigurationException::forCode(
                    ItemCostCodes::RULE_PRECEDENCE_DUPLICATED,
                    'precedence',
                    ['{n}' => (string) $rule->precedence]
                );
            }

            if ($this->violatesIndex($exception, self::CODE_UNIQUE_INDEX)) {
                throw ItemConfigurationException::forCode(ItemCostCodes::RULE_CODE_DUPLICATED, 'code');
            }

            throw $exception;
        }
    }

    /**
     * `true` **só** para `SQLSTATE 23000` do índice nomeado.
     *
     * Duas condições, ambas necessárias: o estado (`23000`, com recurso a
     * `getCode()` porque `errorInfo` depende do driver) e o nome do índice na
     * mensagem do MySQL (`for key '...'`). É essa segunda metade que mantém os
     * dois conflitos **separados**: sem ela, qualquer chave duplicada viraria
     * “precedência repetida” e a tela apontaria o campo errado (`P04-F01`) —
     * exatamente o defeito que a `CORR-01` fecha pelo outro lado.
     */
    private function violatesIndex(QueryException $exception, string $index): bool
    {
        $sqlState = (string) ($exception->errorInfo[0] ?? '');

        if ($sqlState === '') {
            $sqlState = (string) $exception->getCode();
        }

        return $sqlState === '23000'
            && str_contains($exception->getMessage(), $index);
    }

    // ---------------------------------------------------------------------
    // `D-4` — conjunto de opções, persistência e auditoria
    // ---------------------------------------------------------------------

    /**
     * Conjunto de apoio da condição `attribute_option_in`, sem duplicatas.
     *
     * O validador já conferiu forma (≥ 1 opção) e pertença (opção do atributo e
     * da empresa). O que falta é a coerência com a **condição**: `option_ids`
     * com qualquer outra condição seria um conjunto gravado sem validação de
     * pertença — recusa com o código da própria condição, em vez de descarte
     * silencioso (§4.4).
     *
     * @param  array<string, mixed>  $normalized
     * @return array<int, int>
     *
     * @throws ItemConfigurationException `422 configuration.rule_condition_invalid`
     */
    private function assertOptionSet(array $normalized, mixed $rawOptionIds): array
    {
        $ids = [];

        foreach (is_array($rawOptionIds) ? $rawOptionIds : [] as $raw) {
            $id = $this->integer($raw);

            if ($id !== null) {
                $ids[$id] = $id;
            }
        }

        $ids = array_values($ids);

        if ($ids !== [] && ($normalized['condition_type'] ?? null) !== CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN) {
            throw ItemConfigurationException::forCode(ItemCostCodes::RULE_CONDITION_INVALID, 'option_ids');
        }

        return $ids;
    }

    /**
     * Substitui o conjunto de opções (`PUT` = substituição integral, §5.5).
     *
     * `company_id` vem do contexto da regra, nunca do payload (§8.6) — a M4
     * guarda o tenant para a consulta em lote da avaliação (§6.4).
     *
     * @param  array<int, int>  $optionIds
     */
    private function syncOptions(ItemCostEffectRule $rule, array $optionIds): void
    {
        $rule->options()->delete();

        foreach ($optionIds as $optionId) {
            $rule->options()->create([
                'company_id' => $rule->company_id,
                'catalog_attribute_option_id' => $optionId,
            ]);
        }
    }

    /**
     * Recarrega com o que a resposta publica: item, versão + ficha e o conjunto
     * de opções com o valor de cada opção.
     */
    private function reload(ItemCostEffectRule $rule): ItemCostEffectRule
    {
        return $rule->refresh()->load(['catalogItem', 'technicalSheetVersion.sheet', 'options.catalogAttributeOption']);
    }

    /**
     * Snapshot da regra para a auditoria, sem carimbos nem autoria (esses já
     * estão nas colunas próprias) e com `option_ids` explícito — o conjunto não
     * é coluna e sem ele o rastro ficaria incompleto.
     *
     * @return array<string, mixed>
     */
    private function auditPayload(ItemCostEffectRule $rule): array
    {
        $rule->loadMissing('options');

        return array_merge(Arr::except($rule->getAttributes(), self::AUDIT_EXCLUDED), [
            'option_ids' => $rule->options
                ->map(static fn ($option): int => (int) $option->catalog_attribute_option_id)
                ->values()
                ->all(),
        ]);
    }

    /**
     * Inteiro de um valor de payload, sem `float` implícito — mesma convenção de
     * `CostRuleValidator::integer()`.
     */
    private function integer(mixed $value): ?int
    {
        if (is_int($value)) {
            return $value;
        }

        if (is_string($value) && $value !== '' && ctype_digit($value)) {
            return (int) $value;
        }

        if (is_float($value) && (float) (int) $value === $value) {
            return (int) $value;
        }

        return null;
    }
}
