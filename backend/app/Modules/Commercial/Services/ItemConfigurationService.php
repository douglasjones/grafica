<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Models\QuoteItemConfigurationChoice;
use App\Modules\Commercial\Support\ItemConfigurationException;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Services\Audit\AuditLogService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Serviço de domínio das **configurações de item** do Comercial
 * (SPEC GRAF-COM-B1-ARQ-02 §5.3, §5.5, §8.2 — revisão R4).
 *
 * Seis operações: `create`, `find`, `paginate`, `update`, `archive` e `copy`
 * (F5). Não há controller nem rota de cálculo nesta entrega: o **custo** da
 * configuração é derivado pelo `CompositionAssembler` (F5), que consome o motor
 * de L3 — este serviço continua sem chamar o motor e sem recalcular nada.
 *
 * ## Invariantes
 *
 * | Regra | Onde |
 * | --- | --- |
 * | `technical_sheet_version_id` é **derivada no servidor**, nunca enviada pelo cliente | D-B1-09, §5.3 |
 * | 0 versões ativas → `422 configuration.item_without_active_version`; 2+ → `422 configuration.item_multiple_active_versions` (não se adivinha a "mais recente") | §8.2 linhas 2 e 16 |
 * | `status` nasce `draft` e **não** vem do cliente; só `draft → archived` | §5.5 |
 * | `company_id` do cliente é **ignorado**: a empresa vem do `company.context` | §8.6 |
 * | Configuração vinculada a orçamento é imutável (`409 configuration.locked`) | §5.5 |
 * | `PUT` não troca a versão pinada, não troca o item e não recalcula custo | D-B1-09, §5.5 |
 * | Toda consulta é `forCompany($companyId)` | §8.6, `GRAF-COM-B0` §2.7 |
 * | `value_number` aceita só forma decimal — sem expoente e sem 5ª casa, **nunca** truncando | §8.2 linha 4, D-B1-08, `F3-CF-02D` C01/C02 |
 * | `value_text` acima de 255 caracteres é **recusado**, nunca cortado em silêncio | §8.2 linha 4, `F3-CF-02D` C03 |
 * | `update`/`archive` leem a configuração com `SELECT ... FOR UPDATE` como **primeira** instrução da transação | §5.5, `F3-CF-02D` C04 |
 *
 * ## O que **não** está aqui (e por quê)
 *
 * - **Regras de custo** (`item_cost_effect_rules`): criação e validação são do
 *   `CostRuleValidator` (F4). Por isso `configuration.measure_missing` (linha 7)
 *   **não** é emitido nesta fase: a geometria só é obrigatória quando uma regra
 *   aplicável consome área, e não existe escritor de regras ainda. As seis
 *   `rule_*` também não são emitidas aqui. As sete já vivem no catálogo
 *   {@see ItemCostCodes}.
 * - **Cálculo e `preview` de custo** (§5.4): é o motor de L3, consumido em F5.
 *   Este serviço não chama o motor e não recalcula nada.
 * - **`draft → ready`**: fora do escopo desta fase; `archive` é a única
 *   transição implementada e **não há reabertura** (§5.5).
 */
class ItemConfigurationService
{
    /** Tamanho de página padrão de `paginate`, igual ao das outras listagens do produto. */
    public const DEFAULT_PER_PAGE = 15;

    /** Teto de página — `per_page` nunca é ilimitado. */
    public const MAX_PER_PAGE = 100;

    public const AUDIT_CREATED = 'quote_item_configuration.created';

    public const AUDIT_UPDATED = 'quote_item_configuration.updated';

    public const AUDIT_ARCHIVED = 'quote_item_configuration.archived';

    /**
     * F5 §5.6: a cópia é um evento próprio — `created` diria que o vendedor
     * criou do zero, e a origem (`copied_from_id`) é o que permite reconstruir de
     * onde a configuração veio depois de várias cópias em cadeia.
     */
    public const AUDIT_COPIED = 'quote_item_configuration.copied';

    /**
     * Relações carregadas em toda leitura: o presenter de F4 não faz N+1.
     *
     * @var array<int, string>
     */
    private const RELATIONS = [
        'catalogItem',
        'technicalSheetVersion.sheet',
        'choices.attribute',
    ];

    private const MESSAGE_ITEM_INACTIVE = 'O item de catálogo está inativo e não pode ser configurado.';

    private const MESSAGE_ONLY_DRAFT = 'Somente configurações em rascunho podem ser alteradas.';

    private const MESSAGE_ONLY_DRAFT_ARCHIVE = 'Somente configurações em rascunho podem ser arquivadas.';

    private const MESSAGE_DUPLICATED_CHOICE = 'O atributo {atributo} foi informado mais de uma vez.';

    private const MESSAGE_MEASURE_INVALID = 'Informe {campo} como decimal com até 4 casas, maior que zero (ex.: 0.9000).';

    /**
     * Forma aceita em `value_number`, espelho de `decimal(15,4)`: sinal opcional,
     * até 11 dígitos inteiros e até **4** casas decimais.
     *
     * A forma é verificada **antes** de qualquer aritmética (C01/C02 da correção
     * `F3-CF-02D`):
     *
     * - `bcadd()` lança `ValueError` com expoente (`1e5`, `1E5`, `1e-3`), que
     *   nenhum handler de domínio captura — ou seja, HTTP 500 em vez do `422
     *   configuration.choice_type_mismatch` que §8.2 linha 4 manda;
     * - `bcadd($valor, '0', 4)` **trunca** a quinta casa (`0.12345` → `0.1234`),
     *   perda silenciosa que D-B1-08 proíbe — é a mesma regra que `measure()`
     *   aplica às medidas.
     *
     * O sinal é admitido porque a coluna é `decimal(15,4)` com sinal: desconto é
     * valor negativo legítimo no contrato.
     */
    private const NUMBER_PATTERN = '/^-?\d{1,11}(\.\d{1,4})?$/';

    /** `value_text` é `varchar(255)`: o excedente é recusado, nunca truncado (C03). */
    private const TEXT_MAX_LENGTH = 255;

    public function __construct(private readonly AuditLogService $auditLogService)
    {
    }

    /**
     * Cria a configuração em `draft`, com a versão ativa da ficha **pinada** no
     * servidor e as escolhas do cliente.
     *
     * O `$data` é o payload **já validado na camada 1** (§8.1): presença e tipo
     * de `catalog_item_id`/`choices`/medidas são do `*Request`; aqui valida-se a
     * **coerência** entre os campos (§8.1 camada 2).
     *
     * Campos que o cliente pode enviar e são **ignorados de propósito**:
     * `company_id`, `status`, `technical_sheet_version_id`,
     * `linked_to_quote_item`, `archived_at`, `created_by`, `updated_by`.
     *
     * @param  array<string, mixed>  $data
     *
     * @throws ItemConfigurationException item inexistente (404), item sem versão
     *                                    ativa (422), item com duas fichas ativas
     *                                    (422), escolha incoerente (422)
     * @throws ValidationException escolha obrigatória ausente, tipo incompatível,
     *                             medida inválida, item inativo
     */
    public function create(int $companyId, array $data, ?int $userId, Request $request): QuoteItemConfiguration
    {
        return DB::transaction(function () use ($companyId, $data, $userId, $request): QuoteItemConfiguration {
            $item = $this->resolveItem($companyId, $data['catalog_item_id'] ?? null, requireActive: true);
            $version = $this->resolveActiveVersion($companyId, $item);
            $measures = $this->measures($data);
            $choices = $this->resolveChoices($companyId, $item, $data['choices'] ?? []);

            $configuration = QuoteItemConfiguration::create([
                'company_id' => $companyId,
                'catalog_item_id' => $item->id,
                'technical_sheet_version_id' => $version->id,
                'status' => QuoteItemConfiguration::STATUS_DRAFT,
                'width_m' => $measures['width_m'],
                'height_m' => $measures['height_m'],
                'linked_to_quote_item' => false,
                'created_by' => $userId,
                'updated_by' => $userId,
                'archived_at' => null,
            ]);

            $this->persistChoices($configuration, $choices);

            $configuration = $this->reload($configuration);

            $this->auditLogService->log(
                $userId,
                $companyId,
                self::AUDIT_CREATED,
                $request,
                'quote_item_configuration',
                $configuration->id,
                null,
                $this->auditPayload($configuration)
            );

            return $configuration;
        });
    }

    /**
     * Configuração da empresa, com as relações de leitura carregadas.
     *
     * Configuração de outra empresa é **indistinguível** de inexistente: as duas
     * respondem `404 configuration.not_found` (§8.2 linha 8, §8.6), sem citar
     * dado do outro tenant (§8.4).
     *
     * Leitura **não bloqueante** de propósito: é o que a tela (F4) usa. As duas
     * operações que decidem com base no estado antes de escrever (`update` e
     * `archive`) usam {@see ItemConfigurationService::findForUpdate()}, que é a
     * mesma leitura com `FOR UPDATE` (C04).
     *
     * @throws ItemConfigurationException
     */
    public function find(int $companyId, int $id): QuoteItemConfiguration
    {
        return $this->resolveConfiguration($companyId, $id, lock: false);
    }

    /**
     * Listagem paginada da empresa.
     *
     * Filtros aceitos: `catalog_item_id`, `status`, `exclude_archived`, `page` e
     * `per_page`. Ordem determinística (`created_at` desc, `id` desc) porque o
     * desempate por `id` é o que sustenta paginação estável quando duas
     * configurações nascem no mesmo segundo.
     *
     * ## `exclude_archived` é **opt-in** (`D-AUD-01`)
     *
     * O padrão desta listagem continua sendo o conjunto completo — arquivadas
     * inclusive, porque é o que a tela de configurações e o histórico precisam.
     * Quem **não** pode receber configuração arquivada é o seletor do orçamento,
     * e ele pede a exclusão explicitamente (`?exclude_archived=1`):
     *
     * - `status = 'archived'` continua devolvendo só as arquivadas;
     * - `status` informado vence `exclude_archived` (o estado pedido é explícito);
     * - sem nenhum dos dois, a listagem é a de sempre.
     *
     * A recusa real do uso continua na escrita (`QuoteItemSourceGate`): esta
     * flag é leitura, e leitura sozinha nunca foi a garantia.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $companyId, array $filters = []): LengthAwarePaginator
    {
        $query = QuoteItemConfiguration::query()
            ->forCompany($companyId)
            ->with(self::RELATIONS);

        if (! empty($filters['catalog_item_id'])) {
            $query->where('catalog_item_id', (int) $filters['catalog_item_id']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', (string) $filters['status']);
        } elseif (! empty($filters['exclude_archived'])) {
            $query->where('status', '!=', QuoteItemConfiguration::STATUS_ARCHIVED);
        }

        $perPage = (int) ($filters['per_page'] ?? self::DEFAULT_PER_PAGE);

        return $query
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(max(1, min($perPage, self::MAX_PER_PAGE)))
            ->withQueryString();
    }

    /**
     * Atualiza medidas e escolhas de uma configuração em `draft`.
     *
     * O que **não** muda, mesmo que o cliente envie (§5.5, D-B1-09):
     * `company_id`, `catalog_item_id`, `technical_sheet_version_id`, `status`,
     * `linked_to_quote_item` e `archived_at`. Trocar a versão pinada exigiria
     * nova configuração, porque o custo já calculado não pode mudar por baixo.
     *
     * `choices` é **substituição integral**: quando o campo vem no payload, o
     * conjunto enviado é o novo conjunto (e os atributos obrigatórios são
     * revalidados, §8.2 linha 3); quando não vem, as escolhas ficam intactas.
     *
     * A configuração é lida com `FOR UPDATE` ({@see ItemConfigurationService::findForUpdate()}),
     * antes de qualquer leitura de estado: sem a trava, dois `update` concorrentes
     * decidem sobre o mesmo `status`/`linked_to_quote_item` antigo e o segundo
     * publica um `before` que já não era o estado da linha (C04).
     *
     * @param  array<string, mixed>  $data
     *
     * @throws ItemConfigurationException configuração inexistente (404),
     *                                    vinculada a orçamento (409), escolha
     *                                    incoerente (422)
     * @throws ValidationException configuração fora de `draft`, escolha
     *                             obrigatória ausente, tipo incompatível, medida
     *                             inválida
     */
    public function update(int $companyId, int $id, array $data, ?int $userId, Request $request): QuoteItemConfiguration
    {
        return DB::transaction(function () use ($companyId, $id, $data, $userId, $request): QuoteItemConfiguration {
            $configuration = $this->findForUpdate($companyId, $id);

            $this->assertNotLocked($configuration);
            $this->assertDraft($configuration, self::MESSAGE_ONLY_DRAFT);

            $before = $this->auditPayload($configuration);

            $attributes = ['updated_by' => $userId];

            if (array_key_exists('width_m', $data)) {
                $attributes['width_m'] = $this->measure($data['width_m'], 'width_m', 'largura');
            }

            if (array_key_exists('height_m', $data)) {
                $attributes['height_m'] = $this->measure($data['height_m'], 'height_m', 'altura');
            }

            $configuration->fill($attributes)->save();

            if (array_key_exists('choices', $data)) {
                $item = $this->resolveItem($companyId, $configuration->catalog_item_id, requireActive: false);
                $choices = $this->resolveChoices(
                    $companyId,
                    $item,
                    is_array($data['choices']) ? $data['choices'] : []
                );

                QuoteItemConfigurationChoice::query()
                    ->where('company_id', $companyId)
                    ->where('quote_item_configuration_id', $configuration->id)
                    ->delete();

                $this->persistChoices($configuration, $choices);
            }

            $configuration = $this->reload($configuration);

            $this->auditLogService->log(
                $userId,
                $companyId,
                self::AUDIT_UPDATED,
                $request,
                'quote_item_configuration',
                $configuration->id,
                $before,
                $this->auditPayload($configuration)
            );

            return $configuration;
        });
    }

    /**
     * Arquiva uma configuração em `draft` — a **única** transição de estado desta
     * fase (`draft → archived`, §5.5).
     *
     * Não há reabertura: `archived` é terminal, então `update` e um novo
     * `archive` falham com `status` em `errors`. `ready` existe no schema e é
     * recusado aqui porque `draft → ready` está fora do escopo desta entrega.
     *
     * A configuração é lida com `FOR UPDATE` ({@see ItemConfigurationService::findForUpdate()}):
     * sem a trava, dois `archive` concorrentes leem `draft`, gravam `archived` duas
     * vezes e a segunda auditoria publica `before.status = draft` — um `before`
     * falso, porque a linha já estava arquivada quando a segunda transação
     * efetivou a escrita (C04).
     *
     * @throws ItemConfigurationException configuração inexistente (404),
     *                                    vinculada a orçamento (409)
     * @throws ValidationException configuração fora de `draft`
     */
    public function archive(int $companyId, int $id, ?int $userId, Request $request): QuoteItemConfiguration
    {
        return DB::transaction(function () use ($companyId, $id, $userId, $request): QuoteItemConfiguration {
            $configuration = $this->findForUpdate($companyId, $id);

            $this->assertNotLocked($configuration);
            $this->assertDraft($configuration, self::MESSAGE_ONLY_DRAFT_ARCHIVE);

            $before = $this->auditPayload($configuration);

            $configuration->fill([
                'status' => QuoteItemConfiguration::STATUS_ARCHIVED,
                'archived_at' => now(),
                'updated_by' => $userId,
            ])->save();

            $configuration = $this->reload($configuration);

            $this->auditLogService->log(
                $userId,
                $companyId,
                self::AUDIT_ARCHIVED,
                $request,
                'quote_item_configuration',
                $configuration->id,
                $before,
                $this->auditPayload($configuration)
            );

            return $configuration;
        });
    }

    /**
     * SPEC GRAF-COM-B1-F5 §5.6 — nova configuração em `draft` a partir de outra
     * (`POST /api/v1/commercial/configurations/{id}/copy`).
     *
     * Existe porque `linked_to_quote_item` torna a configuração imutável (§5.5):
     * sem cópia, o vendedor que já orçou uma vez não teria como reaproveitar a
     * configuração padrão do item para o cliente seguinte.
     *
     * ## Revalidação, não herança (D-B1-09, §5.6)
     *
     * A cópia **não** replica a versão pinada da origem. Ela resolve a versão
     * ativa **vigente** do item e revalida cada escolha contra os atributos e
     * opções **de hoje** — a origem pode ter sido criada antes de uma versão nova,
     * de uma opção desativada ou de uma mudança de `is_required`. Herdar o pin
     * faria a cópia nascer apontando para uma versão que não é mais a vigente, e
     * reaproveitar as linhas de escolha sem passar pelo resolvedor gravaria
     * referência a opção que não existe mais. As recusas são as mesmas da criação:
     * `422 configuration.item_without_active_version`,
     * `422 configuration.item_multiple_active_versions`,
     * `422 configuration.choice_foreign_attribute`, `422 choice_foreign_option`,
     * `422 required_choice_missing` e `422 choice_type_mismatch`.
     *
     * ## O que **não** é copiado
     *
     * `status` (nasce `draft`), `linked_to_quote_item` (`false`: a cópia não está
     * em orçamento nenhum), `archived_at`, `created_by`/`updated_by` (é o autor da
     * cópia) e os snapshots de custo — eles pertencem à origem e são históricos
     * (§6.5). A origem **não** é alterada: nenhum campo dela muda, e por isso a
     * leitura não é bloqueante.
     *
     * @throws ItemConfigurationException configuração de origem inexistente (404),
     *                                    item inativo, item sem versão ativa, item
     *                                    com duas fichas ativas, escolha incoerente
     *
     * @throws ValidationException medida ou escolha incoerente no estado atual
     */
    public function copy(int $companyId, int $id, ?int $userId, Request $request): QuoteItemConfiguration
    {
        return DB::transaction(function () use ($companyId, $id, $userId, $request): QuoteItemConfiguration {
            $source = $this->find($companyId, $id);
            $sourceId = (int) $source->id;

            // `requireActive: true` é a revalidação do item: copiar a configuração
            // de um item que saiu de linha produziria um rascunho que já nasce
            // impossível de usar — e que só falharia adiante, na tela de custo.
            $item = $this->resolveItem($companyId, $source->catalog_item_id, requireActive: true);
            $version = $this->resolveActiveVersion($companyId, $item);
            $choices = $this->resolveChoices($companyId, $item, $this->choicesFrom($source));

            $configuration = QuoteItemConfiguration::create([
                'company_id' => $companyId,
                'catalog_item_id' => $item->id,
                'technical_sheet_version_id' => $version->id,
                'status' => QuoteItemConfiguration::STATUS_DRAFT,
                'width_m' => $source->width_m,
                'height_m' => $source->height_m,
                'linked_to_quote_item' => false,
                'created_by' => $userId,
                'updated_by' => $userId,
                'archived_at' => null,
            ]);

            $this->persistChoices($configuration, $choices);

            $configuration = $this->reload($configuration);

            $this->auditLogService->log(
                $userId,
                $companyId,
                self::AUDIT_COPIED,
                $request,
                'quote_item_configuration',
                $configuration->id,
                null,
                $this->auditPayload($configuration) + ['copied_from_id' => $sourceId]
            );

            return $configuration;
        });
    }

    /**
     * Leitura **bloqueante** da configuração da empresa (`SELECT ... FOR UPDATE`).
     *
     * Só `update` e `archive` usam: são as duas operações que decidem com base no
     * estado (`status`, `linked_to_quote_item`) e depois escrevem. As demais
     * (`find`, `paginate`) continuam lendo sem trava, porque não escrevem e
     * travar leitura de tela só criaria espera.
     *
     * Tem de ser a **primeira** instrução da transação: a trava é adquirida antes
     * de qualquer leitura de estado e sempre na mesma ordem (uma linha, uma
     * tabela), o que descarta inversão de ordem de bloqueios — a causa clássica de
     * deadlock entre dois `update`/`archive` concorrentes.
     *
     * O filtro `forCompany()` vale também para a trava: a linha de outra empresa
     * não é localizada (404) nem bloqueada (§8.6).
     *
     * @throws ItemConfigurationException
     */
    private function findForUpdate(int $companyId, int $id): QuoteItemConfiguration
    {
        return $this->resolveConfiguration($companyId, $id, lock: true);
    }

    /**
     * Leitura única por trás de {@see ItemConfigurationService::find()} e
     * {@see ItemConfigurationService::findForUpdate()}.
     *
     * `$lock` só troca `FOR UPDATE` na consulta principal; as relações
     * (`RELATIONS`) continuam em consultas próprias, sem trava — nenhuma delas
     * participa da decisão de escrita.
     *
     * @throws ItemConfigurationException
     */
    private function resolveConfiguration(int $companyId, int $id, bool $lock): QuoteItemConfiguration
    {
        $query = QuoteItemConfiguration::query()
            ->forCompany($companyId)
            ->with(self::RELATIONS);

        if ($lock) {
            $query->lockForUpdate();
        }

        $configuration = $query->find($id);

        if ($configuration === null) {
            throw ItemConfigurationException::forCode(ItemCostCodes::NOT_FOUND, 'id');
        }

        return $configuration;
    }

    /**
     * Item de catálogo da empresa.
     *
     * `$requireActive` é `true` só na criação: §5.3 exige item **ativo** para
     * configurar. Na atualização, o item já está pinado — bloquear um rascunho
     * porque o item foi inativado depois seria regra nova, fora do contrato.
     *
     * Item de outra empresa é **indistinguível** de inexistente (§8.6).
     *
     * @throws ItemConfigurationException
     * @throws ValidationException item inativo (só na criação)
     */
    private function resolveItem(int $companyId, mixed $itemId, bool $requireActive): CatalogItem
    {
        $item = is_numeric($itemId)
            ? CatalogItem::query()->forCompany($companyId)->find((int) $itemId)
            : null;

        if (! $item instanceof CatalogItem) {
            throw ItemConfigurationException::forCode(ItemCostCodes::ITEM_NOT_FOUND, 'catalog_item_id');
        }

        if ($requireActive && $item->status !== CatalogItem::STATUS_ACTIVE) {
            throw ValidationException::withMessages([
                'catalog_item_id' => [self::MESSAGE_ITEM_INACTIVE],
            ]);
        }

        return $item;
    }

    /**
     * Versão ativa da ficha do item — **derivada aqui**, nunca informada pelo
     * cliente (§5.3, D-B1-09).
     *
     * 0 versões → `422 configuration.item_without_active_version`; 2 ou mais →
     * `422 configuration.item_multiple_active_versions` (R4, §8.2 linha 16).
     * Não existe "escolher a mais recente": adivinhar mudaria o custo de todos
     * os orçamentos daquele item (§1.1, P12).
     *
     * @throws ItemConfigurationException
     */
    private function resolveActiveVersion(int $companyId, CatalogItem $item): TechnicalSheetVersion
    {
        $versions = TechnicalSheetVersion::query()
            ->where('company_id', $companyId)
            ->where('status', TechnicalSheetVersion::STATUS_ACTIVE)
            ->whereHas('sheet', static function (Builder $query) use ($companyId, $item): void {
                $query->where('company_id', $companyId)->where('catalog_item_id', $item->id);
            })
            ->orderBy('id')
            ->get();

        if ($versions->isEmpty()) {
            throw ItemConfigurationException::forCode(
                ItemCostCodes::ITEM_WITHOUT_ACTIVE_VERSION,
                'catalog_item_id'
            );
        }

        if ($versions->count() > 1) {
            throw ItemConfigurationException::forCode(
                ItemCostCodes::ITEM_MULTIPLE_ACTIVE_VERSIONS,
                'catalog_item_id'
            );
        }

        return $versions->first();
    }

    /**
     * Escolhas do payload prontas para persistir (§4.2).
     *
     * Regras aplicadas: atributo tem de ser **do item** (`choice_foreign_attribute`),
     * um valor por atributo, valor coerente com o `value_type`
     * (`choice_type_mismatch`), opção **do atributo** (`choice_foreign_option`) e
     * todo atributo `is_required` presente (`required_choice_missing`).
     *
     * Os atributos são lidos **do banco**, não do payload: é isso que impede o
     * cliente de "declarar" o tipo do atributo para furar a validação.
     *
     * @param  mixed  $payload  `choices` como veio do cliente (array esperado)
     * @return array<int, array<string, mixed>> linhas de `quote_item_configuration_choices`
     *
     * @throws ItemConfigurationException atributo de outro item (422), opção de
     *                                    outro atributo (422)
     * @throws ValidationException atributo repetido, tipo incompatível, escolha
     *                             obrigatória ausente
     */
    private function resolveChoices(int $companyId, CatalogItem $item, mixed $payload): array
    {
        $entries = is_array($payload) ? array_values($payload) : [];

        /** @var \Illuminate\Support\Collection<int, CatalogItemAttribute> $attributes */
        $attributes = CatalogItemAttribute::query()
            ->where('company_id', $companyId)
            ->where('catalog_item_id', $item->id)
            ->orderBy('position')
            ->orderBy('id')
            ->get()
            ->keyBy('id');

        $options = $this->optionsByAttribute($companyId, $attributes->keys()->all());

        $rows = [];
        $seen = [];

        foreach ($entries as $index => $entry) {
            $choice = is_array($entry) ? $entry : [];
            $attributeId = $choice['catalog_item_attribute_id'] ?? null;
            $attribute = is_numeric($attributeId) ? $attributes->get((int) $attributeId) : null;

            if (! $attribute instanceof CatalogItemAttribute) {
                throw ItemConfigurationException::forCode(
                    ItemCostCodes::CHOICE_FOREIGN_ATTRIBUTE,
                    "choices.{$index}.catalog_item_attribute_id"
                );
            }

            if (isset($seen[$attribute->id])) {
                throw ValidationException::withMessages([
                    "choices.{$index}.catalog_item_attribute_id" => [
                        strtr(self::MESSAGE_DUPLICATED_CHOICE, ['{atributo}' => (string) $attribute->name]),
                    ],
                ]);
            }

            $seen[$attribute->id] = true;
            $rows[] = $this->choiceRow($companyId, $attribute, $choice, $options, $index);
        }

        foreach ($attributes as $attribute) {
            if ($attribute->is_required && ! isset($seen[$attribute->id])) {
                throw ItemConfigurationException::forCode(
                    ItemCostCodes::REQUIRED_CHOICE_MISSING,
                    'choices',
                    ['{atributo}' => (string) $attribute->name]
                );
            }
        }

        return $rows;
    }

    /**
     * Opções válidas por atributo, em **uma** consulta — evita N+1 por escolha.
     *
     * @param  array<int, int>  $attributeIds
     * @return array<int, array<int, CatalogAttributeOption>>
     */
    private function optionsByAttribute(int $companyId, array $attributeIds): array
    {
        if ($attributeIds === []) {
            return [];
        }

        $grouped = [];

        $options = CatalogAttributeOption::query()
            ->where('company_id', $companyId)
            ->whereIn('catalog_item_attribute_id', $attributeIds)
            ->get();

        foreach ($options as $option) {
            $grouped[$option->catalog_item_attribute_id][$option->id] = $option;
        }

        return $grouped;
    }

    /**
     * Linha de `quote_item_configuration_choices` para **uma** escolha.
     *
     * Exatamente uma coluna de valor, conforme `value_type` (§4.2): `text` →
     * `value_text`, `number` → `value_number`, `single_select` →
     * `catalog_attribute_option_id`, `boolean` → `value_boolean`. As outras três
     * ficam `null` — o schema não tem `CHECK` (NUL-06), então esta é a única
     * barreira contra uma linha incoerente.
     *
     * Os dois tipos escalares são validados **antes** de gravar, e recusam em vez
     * de ajustar em silêncio (`F3-CF-02D` C01–C03): `value_number` só na forma
     * decimal de `decimal(15,4)` (sem expoente, sem 5ª casa) e `value_text` só
     * até 255 caracteres.
     *
     * @param  array<string, mixed>  $choice
     * @param  array<int, array<int, CatalogAttributeOption>>  $options
     * @return array<string, mixed>
     *
     * @throws ItemConfigurationException opção fora do atributo (422)
     * @throws ValidationException tipo incompatível
     */
    private function choiceRow(
        int $companyId,
        CatalogItemAttribute $attribute,
        array $choice,
        array $options,
        int $index
    ): array {
        $row = [
            'company_id' => $companyId,
            'catalog_item_attribute_id' => $attribute->id,
            'catalog_attribute_option_id' => null,
            'value_text' => null,
            'value_number' => null,
            'value_boolean' => null,
        ];

        $name = (string) $attribute->name;

        switch ($attribute->value_type) {
            case CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT:
                $optionId = $choice['option_id'] ?? $choice['catalog_attribute_option_id'] ?? null;

                // Sem `option_id` não há opção a resolver: é valor de tipo
                // incompatível (`value_text` num `single_select`), não uma opção
                // de outro atributo.
                if (! is_numeric($optionId)) {
                    throw $this->typeMismatch($index, $name);
                }

                $option = $options[$attribute->id][(int) $optionId] ?? null;

                if (! $option instanceof CatalogAttributeOption) {
                    throw ItemConfigurationException::forCode(
                        ItemCostCodes::CHOICE_FOREIGN_OPTION,
                        "choices.{$index}.option_id",
                        ['{atributo}' => $name]
                    );
                }

                $row['catalog_attribute_option_id'] = $option->id;

                return $row;

            case CatalogItemAttribute::VALUE_TYPE_TEXT:
                $value = $choice['value_text'] ?? null;

                if (! is_string($value) || trim($value) === '') {
                    throw $this->typeMismatch($index, $name);
                }

                $text = trim($value);

                // `value_text` é `varchar(255)`: o excedente é **recusado**, não
                // cortado. Truncar em silêncio gravava 255 dos 300 caracteres
                // digitados e devolvia `201` como se nada tivesse se perdido
                // (C03 da auditoria F3-CF-02C).
                if (mb_strlen($text) > self::TEXT_MAX_LENGTH) {
                    throw $this->typeMismatch($index, $name);
                }

                $row['value_text'] = $text;

                return $row;

            case CatalogItemAttribute::VALUE_TYPE_NUMBER:
                $value = $choice['value_number'] ?? null;

                // Decimal trafega como string/int, nunca `float` — mesma regra do
                // dinheiro no produto, e um `float` não permite distinguir 4 de 5
                // casas decimais.
                if (! is_int($value) && ! is_string($value)) {
                    throw $this->typeMismatch($index, $name);
                }

                $candidate = trim((string) $value);

                // Forma decimal **antes** da aritmética (C01/C02): `bcadd()` lança
                // `ValueError` (→ 500) com `1e5`/`1E5`/`1e-3` e **trunca** a quinta
                // casa (`0.12345` → `0.1234`) sem avisar. O padrão é o espelho de
                // `decimal(15,4)` — inclusive nos limites, o que dispensa checar
                // faixa em outro lugar.
                if (preg_match(self::NUMBER_PATTERN, $candidate) !== 1) {
                    throw $this->typeMismatch($index, $name);
                }

                $normalized = bcadd($candidate, '0', 4);

                // `decimal(15,4)`: 11 dígitos inteiros + 4 decimais + o ponto.
                // Redundante com `NUMBER_PATTERN` de propósito: se o padrão for
                // afrouxado um dia, a largura da coluna continua barrada aqui.
                if (strlen(ltrim($normalized, '-')) > 16) {
                    throw $this->typeMismatch($index, $name);
                }

                $row['value_number'] = $normalized;

                return $row;

            case CatalogItemAttribute::VALUE_TYPE_BOOLEAN:
                $value = $choice['value_boolean'] ?? null;

                if (! is_bool($value)) {
                    throw $this->typeMismatch($index, $name);
                }

                $row['value_boolean'] = $value;

                return $row;
        }

        // `value_type` fora do vocabulário do catálogo: a escolha não pode ser
        // classificada, então é recusada — e não gravada com quatro `null`.
        throw $this->typeMismatch($index, $name);
    }

    /**
     * Falha `configuration.choice_type_mismatch` ancorada na escolha.
     *
     * @throws ItemConfigurationException
     */
    private function typeMismatch(int $index, string $attributeName): ItemConfigurationException
    {
        return ItemConfigurationException::forCode(
            ItemCostCodes::CHOICE_TYPE_MISMATCH,
            "choices.{$index}.value",
            ['{atributo}' => $attributeName]
        );
    }

    /**
     * Medidas de um payload de criação/atualização.
     *
     * @param  array<string, mixed>  $data
     * @return array{width_m: ?string, height_m: ?string}
     *
     * @throws ValidationException
     */
    private function measures(array $data): array
    {
        return [
            'width_m' => $this->measure($data['width_m'] ?? null, 'width_m', 'largura'),
            'height_m' => $this->measure($data['height_m'] ?? null, 'height_m', 'altura'),
        ];
    }

    /**
     * Normaliza **uma** medida para `decimal(10,4)` em metros (D-B1-08).
     *
     * Sem `float` na conversão: a entrada é decimal (`int` ou string, como todo
     * decimal do produto) e a normalização é `bcadd`. `float` é recusado porque
     * não permite distinguir 4 de 5 casas — aceitá-lo arredondaria `0.12345`
     * para `0.1235` em silêncio, que é exatamente o que a escala 4 proíbe.
     *
     * `null` limpa a medida; string vazia é recusada (limpar é explícito).
     *
     * @throws ValidationException medida em formato inválido, zero ou negativa
     */
    private function measure(mixed $raw, string $field, string $label): ?string
    {
        if ($raw === null) {
            return null;
        }

        $candidate = is_int($raw) ? (string) $raw : $raw;

        if (
            ! is_string($candidate)
            || preg_match('/^\d{1,6}(\.\d{1,4})?$/', trim($candidate)) !== 1
            || bccomp(trim($candidate), '0', 4) <= 0
        ) {
            throw ValidationException::withMessages([
                $field => [strtr(self::MESSAGE_MEASURE_INVALID, ['{campo}' => $label])],
            ]);
        }

        return bcadd(trim($candidate), '0', 4);
    }

    /**
     * Escolhas persistidas → payload de `choices` (§4.2), para a cópia passar de
     * novo pelo **mesmo** resolvedor.
     *
     * A conversão é deliberadamente fiel ao contrato HTTP (`option_id`,
     * `value_text`, `value_number`, `value_boolean`) e não à linha do banco: se a
     * cópia montasse `catalog_attribute_option_id` direto, ela pularia a
     * verificação de que a opção ainda pertence ao atributo e de que o tipo do
     * valor continua compatível. `value_boolean` sai como `bool` de verdade
     * porque o `$cast` do modelo não é garantido na leitura de relação.
     *
     * @return array<int, array<string, mixed>>
     */
    private function choicesFrom(QuoteItemConfiguration $configuration): array
    {
        return $configuration->choices
            ->map(static fn (QuoteItemConfigurationChoice $choice): array => [
                'catalog_item_attribute_id' => (int) $choice->catalog_item_attribute_id,
                'option_id' => $choice->catalog_attribute_option_id === null
                    ? null
                    : (int) $choice->catalog_attribute_option_id,
                'value_text' => $choice->value_text,
                'value_number' => $choice->value_number,
                'value_boolean' => $choice->value_boolean === null ? null : (bool) $choice->value_boolean,
            ])
            ->values()
            ->all();
    }

    /**
     * @param  array<int, array<string, mixed>>  $rows
     */
    private function persistChoices(QuoteItemConfiguration $configuration, array $rows): void
    {
        foreach ($rows as $row) {
            QuoteItemConfigurationChoice::create(array_merge($row, [
                'quote_item_configuration_id' => $configuration->id,
            ]));
        }
    }

    /**
     * Recarrega do banco com as relações de leitura: o retorno de `create`,
     * `update` e `archive` é sempre o estado **persistido**.
     */
    private function reload(QuoteItemConfiguration $configuration): QuoteItemConfiguration
    {
        $configuration->refresh();

        return $configuration->load(self::RELATIONS);
    }

    /**
     * Estado da configuração para `audit_log.after_json`/`before_json`.
     *
     * Sem `company_id` (redundante com a coluna do log) e sem dado de outro
     * tenant: só ids, medidas, estado e as escolhas.
     *
     * @return array<string, mixed>
     */
    private function auditPayload(QuoteItemConfiguration $configuration): array
    {
        return [
            'catalog_item_id' => $configuration->catalog_item_id,
            'technical_sheet_version_id' => $configuration->technical_sheet_version_id,
            'status' => $configuration->status,
            'width_m' => $configuration->width_m,
            'height_m' => $configuration->height_m,
            'linked_to_quote_item' => (bool) $configuration->linked_to_quote_item,
            'archived_at' => $configuration->archived_at?->toIso8601String(),
            'choices' => $configuration->choices
                ->map(static fn (QuoteItemConfigurationChoice $choice): array => [
                    'catalog_item_attribute_id' => $choice->catalog_item_attribute_id,
                    'catalog_attribute_option_id' => $choice->catalog_attribute_option_id,
                    'value_text' => $choice->value_text,
                    'value_number' => $choice->value_number,
                    'value_boolean' => $choice->value_boolean === null ? null : (bool) $choice->value_boolean,
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * Configuração já usada por orçamento é imutável (§5.5, §8.2 linha 9).
     *
     * @throws ItemConfigurationException
     */
    private function assertNotLocked(QuoteItemConfiguration $configuration): void
    {
        if ((bool) $configuration->linked_to_quote_item) {
            throw ItemConfigurationException::forCode(ItemCostCodes::LOCKED, 'linked_to_quote_item');
        }
    }

    /**
     * `update` e `archive` só valem em `draft` — `archived` é terminal (§5.5).
     *
     * @throws ValidationException
     */
    private function assertDraft(QuoteItemConfiguration $configuration, string $message): void
    {
        if ($configuration->status !== QuoteItemConfiguration::STATUS_DRAFT) {
            throw ValidationException::withMessages(['status' => [$message]]);
        }
    }
}
