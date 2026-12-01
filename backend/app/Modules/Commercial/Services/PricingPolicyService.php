<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\PricingPolicy;
use App\Modules\Commercial\Models\PricingPolicyItemMarkup;
use App\Modules\Commercial\Models\PricingPolicyVersion;
use App\Modules\Commercial\Support\Pricing\PricingCodes;
use App\Modules\Commercial\Support\Pricing\PricingException;
use App\Modules\Commercial\Support\Pricing\PricingHasher;
use App\Modules\Commercial\Support\Pricing\PricingMechanism;
use App\Services\Audit\AuditLogService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R7 §5.7 — política de precificação (`CB1-E12`…`CB1-E16`).
 *
 * Leitura (`CB1-E13`/`CB1-E14`) e escrita (`CB1-E15`/`CB1-E16`) da política e
 * das suas versões. A camada 1 (transporte, whitelist fechada) fica nos
 * `*Request`; aqui fica a camada 2 — a que **só o banco sabe**: pertença do item
 * de catálogo, numeração da versão, transação de política + versão + markups +
 * auditoria.
 *
 * Nenhuma aritmética mora neste serviço: o `policy_hash` é do
 * {@see PricingHasher} e a conta do preço é do `PricingService`
 * ({@see PricingMechanism}). Aqui não se multiplica markup por custo — o
 * cadastro **declara** a regra; quem a aplica é o motor, na leitura (§4.12.1).
 *
 * ## A criação é um ato só (§5.7, `CB1-E15`)
 *
 * Política sem versão não tem preço: `PricingService` só sabe responder
 * `422 pricing.policy_missing`. Por isso `POST /pricing-policies` grava o
 * cabeçalho **e a versão 1** na **mesma transação** — ou nascem os dois, ou não
 * nasce nada. Não existe estado intermediário "política vazia" a ser consertado
 * depois por uma tela.
 *
 * ## Numeração da versão: servidor, lock e índice (§5.7)
 *
 * O número é `max(version) + 1`, **nunca** recebido do cliente (a camada 1
 * recusa `version`). Três camadas garantem a unicidade, na ordem em que atuam:
 *
 * 1. `SELECT … FOR UPDATE` na linha da **política** ({@see self::createVersion()}):
 *    duas criações de versão da mesma política serializam, então a segunda lê o
 *    `max` **depois** do commit da primeira e enxerga o número novo;
 * 2. o índice `pricing_policy_versions_policy_version_unique`
 *    (`(pricing_policy_id, version)`): é a **autoridade** — se o lock não
 *    cobrisse a janela (outro processo, outra conexão, restauração de backup),
 *    o `MySQL` devolve `1062` e nenhuma versão nasce;
 * 3. {@see self::persistVersion()} traduz **essa** violação em nova tentativa e,
 *    esgotadas {@see self::MAX_VERSION_ATTEMPTS}, em
 *    `422 pricing.policy_version_invalid` com âncora `errors.version` — nunca
 *    `500` com `SQLSTATE` no corpo, e nunca "última grava vence".
 *
 * O `try` cobre **apenas** o `INSERT` da versão: uma violação nos markups não
 * pode disparar nova tentativa (a versão já estaria gravada e a repetição
 * criaria uma segunda versão órfã). Markup duplicado é impossível por
 * construção — {@see self::versionInput()} recusa item repetido antes do
 * `INSERT`, e o índice `…_version_item_unique` é a rede.
 *
 * ## Escala estrita: por que não se arredonda (§5.7)
 *
 * `default_markup_percent` e `markup_percent` são `decimal(9,4)`. Aceitar 5
 * casas e deixar o `MySQL` arredondar seria mentira em dois lugares: o valor
 * gravado deixaria de ser o declarado, e o `policy_hash` — calculado com
 * `bcmul(…, 4)`, que **trunca** — deixaria de reproduzir a linha. Como
 * `PricingService` recalcula e **compara** o hash antes de precificar, a versão
 * ficaria permanentemente inutilizável (`422`/`invalid_result`) sem que ninguém
 * tivesse errado a conta. Por isso {@see self::markup()} recusa escala > 4 com
 * `pricing.policy_version_invalid` em vez de arredondar: o contrato diz
 * "o valor recebido **nunca** é arredondado para caber".
 */
class PricingPolicyService
{
    /**
     * Tentativas de numeração antes de traduzir a corrida em `422`.
     *
     * Três: a primeira tentativa é o caminho normal, a segunda cobre a corrida
     * real (a outra requisição comita entre a leitura do `max` e o `INSERT`) e a
     * terceira existe para não transformar uma sequência de duas colisões em
     * falha definitiva. Mais que isso não melhora nada: se o índice recusou três
     * números consecutivos, a numeração **não** é do servidor e a resposta certa
     * é recusar, não insistir.
     */
    public const MAX_VERSION_ATTEMPTS = 3;

    /**
     * Forma aceita do markup: `decimal(9,4)` — até 5 dígitos inteiros e 4 casas.
     *
     * O sinal é tratado antes, porque negativo não é "forma" e sim decisão
     * proibida (§4.12.2: markup é acréscimo, não desconto — desconto é política
     * nova no B2, não valor negativo).
     */
    public const MARKUP_PATTERN = '/^\d{1,5}(\.\d{1,4})?$/';

    public function __construct(
        private readonly PricingHasher $hasher,
        private readonly AuditLogService $auditLogService,
    ) {
    }

    // ---------------------------------------------------------------------
    // Escrita (§5.7, CB1-E15/CB1-E16) — append-only, sem edição de versão
    // ---------------------------------------------------------------------

    /**
     * `POST /pricing-policies` — cria a política **e a versão 1** na mesma
     * transação (`CB1-E15`).
     *
     * O nome não é único (§9.7: duas políticas com o mesmo rótulo são
     * permitidas) e não há `code`: a seleção é sempre por id explícito. O
     * `policy_hash` da versão 1 cobre `pricing_policy_id` + `policy_version` +
     * markups — `name` fica fora de propósito, porque renomear não é mudar a
     * regra (§6.3.2).
     *
     * Se a auditoria falhar, a transação inteira desfaz: §5.7 é explícito em
     * "sem registro de auditoria a transação **não** comita".
     *
     * @param  array<string, mixed>  $payload  saída de `StorePricingPolicyRequest::versionPayload()`
     * @return array{policy: PricingPolicy, version: PricingPolicyVersion}
     *
     * @throws PricingException 422 `pricing.policy_version_invalid`
     */
    public function create(int $companyId, string $name, array $payload, ?int $userId, Request $request): array
    {
        return DB::transaction(function () use ($companyId, $name, $payload, $userId, $request): array {
            // Camada 2 **antes** de qualquer `INSERT`: markup inválido não pode
            // deixar cabeçalho órfão para trás nem por um instante.
            [$defaultMarkup, $rows] = $this->versionInput($companyId, $payload);

            $policy = PricingPolicy::create([
                'company_id' => $companyId,
                'name' => $name,
                'created_by' => $userId,
            ]);

            $version = $this->persistVersion($companyId, $policy, $defaultMarkup, $rows, $userId);

            $this->audit($userId, $companyId, 'pricing_policy.created', $policy, $version, $request);

            return ['policy' => $policy, 'version' => $version];
        });
    }

    /**
     * `POST /pricing-policies/{id}/versions` — cria a **próxima** versão
     * imutável (`CB1-E16`).
     *
     * O ato nunca edita a anterior: a v1 continua valendo o que valia, e todo
     * preço já gravado com ela segue reproduzível (§6.5). O número é do
     * servidor; ver o cabeçalho da classe para as três camadas que o garantem.
     *
     * O `lockForUpdate` é na linha da **política**, não na das versões: é a
     * política que ordena a numeração (todas as versões da mesma política
     * disputam o mesmo contador). Travar a tabela de versões não serviria —
     * versão não tem registro "contador" a ser travado.
     *
     * @param  array<string, mixed>  $payload  saída de `StorePricingPolicyVersionRequest::versionPayload()`
     * @return array{policy: PricingPolicy, version: PricingPolicyVersion}
     *
     * @throws PricingException 404 política; 422 `pricing.policy_version_invalid`
     */
    public function createVersion(int $companyId, int $policyId, array $payload, ?int $userId, Request $request): array
    {
        return DB::transaction(function () use ($companyId, $policyId, $payload, $userId, $request): array {
            $policy = PricingPolicy::query()
                ->forCompany($companyId)
                ->whereKey($policyId)
                ->lockForUpdate()
                ->first();

            if ($policy === null) {
                throw PricingException::forCode(PricingCodes::POLICY_NOT_FOUND, 'id');
            }

            [$defaultMarkup, $rows] = $this->versionInput($companyId, $payload);

            $version = $this->persistVersion($companyId, $policy, $defaultMarkup, $rows, $userId);

            $this->audit($userId, $companyId, 'pricing_policy.version_created', $policy, $version, $request);

            return ['policy' => $policy, 'version' => $version];
        });
    }

    // ---------------------------------------------------------------------
    // Leitura (§5.7, CB1-E13/CB1-E14)
    // ---------------------------------------------------------------------

    /**
     * `GET /pricing-policies` — as políticas da empresa com a **última versão**
     * de cada uma.
     *
     * Sem paginação: §5.7 não a declara e o recurso é curto por natureza (uma
     * empresa tem poucas políticas — uma por tabela/canal, quando o Gerente
     * decidir). Devolver um `LengthAwarePaginator` de página única criaria um
     * envelope que o contrato não descreve. A ordem é estável (`name`, `id`)
     * para que duas leituras seguidas não mudem a ordem das linhas na tela.
     *
     * `latestVersion` é `latestOfMany('version')` — atalho de **leitura** para a
     * tela. A precificação nunca o usa: ela recebe a versão explícita e
     * "mais nova" jamais é presumida no cálculo (§4.12.1).
     *
     * @return Collection<int, PricingPolicy>
     */
    public function policies(int $companyId): Collection
    {
        return PricingPolicy::query()
            ->forCompany($companyId)
            ->with('latestVersion')
            ->orderBy('name')
            ->orderBy('id')
            ->get();
    }

    /**
     * Política viva da empresa — `404 pricing.policy_not_found` quando não
     * existe **ou** quando é de outra empresa.
     *
     * Mesma resposta nos dois casos (§8.6): distinguir "não existe" de "existe e
     * é alheia" transformaria o `404` num oráculo de ids de outras empresas.
     * A âncora é `errors.id` porque é o campo da rota — o mesmo nome que o
     * cliente enviou.
     *
     * @throws PricingException 404
     */
    public function find(int $companyId, int $policyId): PricingPolicy
    {
        $policy = PricingPolicy::query()
            ->forCompany($companyId)
            ->whereKey($policyId)
            ->first();

        if ($policy === null) {
            throw PricingException::forCode(PricingCodes::POLICY_NOT_FOUND, 'id');
        }

        return $policy;
    }

    /**
     * `GET /pricing-policies/{id}` — cabeçalho + **todas** as versões + os
     * markups por item da versão pedida.
     *
     * `$versionNumber` é o número **sequencial** da política (`?version=2`),
     * nunca o `id` da linha: é o número que a tela mostra como `v2` e o mesmo
     * que o `policy_hash` carrega. Sem o parâmetro, a versão devolvida é a de
     * maior número — a que a lista destaca —, mas **nenhuma** versão é omitida
     * de `versions`: o histórico de preço é append-only e a tela precisa poder
     * abrir qualquer uma.
     *
     * Pedir versão inexistente é `404 pricing.policy_not_found` com âncora
     * `errors.version`, e não "a mais próxima": histórico de preço não admite
     * aproximação.
     *
     * @return array{policy: PricingPolicy, versions: Collection<int, PricingPolicyVersion>, version: ?PricingPolicyVersion}
     *
     * @throws PricingException 404 (política ou versão)
     */
    public function detail(int $companyId, int $policyId, ?int $versionNumber): array
    {
        $policy = $this->find($companyId, $policyId);

        // `forCompany` explícito na leitura das versões: o `company_id` é
        // redundante com a política de propósito (§9.7) e é ele que impede que
        // um id de política correto abra versão de outra empresa.
        $versions = $policy->versions()->forCompany($companyId)->get();

        if ($versionNumber === null) {
            $version = $versions->last();
        } else {
            $version = $versions->firstWhere('version', $versionNumber);

            if ($version === null) {
                throw PricingException::forCode(PricingCodes::POLICY_NOT_FOUND, 'version');
            }
        }

        $version?->loadMissing('itemMarkups.catalogItem');

        return [
            'policy' => $policy,
            'versions' => $versions,
            'version' => $version,
        ];
    }

    // ---------------------------------------------------------------------
    // Camada 2 (o que só o banco sabe) e persistência
    // ---------------------------------------------------------------------

    /**
     * Grava a versão e os markups com a numeração **do servidor**.
     *
     * O número é recalculado a cada tentativa (nunca reaproveitado) e o
     * `policy_hash` acompanha: hash e número mudam juntos ou a versão não
     * nasce — o hash é a prova de que aquele `version` é aquela regra
     * (§6.3.2).
     *
     * O `try` cobre **só** o `INSERT` da versão (ver o cabeçalho da classe): se
     * o índice recusar o número, nada foi gravado e a repetição é segura; se a
     * falha acontecer depois, ela sobe e a transação desfaz — repetir ali
     * criaria uma segunda versão.
     *
     * @param  array<int, array{catalog_item_id: int, markup_percent: string, index: int}>  $rows
     *
     * @throws PricingException 422 quando a corrida esgota as tentativas
     */
    private function persistVersion(
        int $companyId,
        PricingPolicy $policy,
        ?string $defaultMarkup,
        array $rows,
        ?int $userId
    ): PricingPolicyVersion {
        $policyId = (int) $policy->id;
        $version = null;

        for ($attempt = 1; ; $attempt++) {
            $number = $this->nextVersionNumber($companyId, $policyId);

            try {
                $version = PricingPolicyVersion::create([
                    'company_id' => $companyId,
                    'pricing_policy_id' => $policyId,
                    'version' => $number,
                    'default_markup_percent' => $defaultMarkup,
                    'policy_hash' => $this->hasher->policyHash($policyId, $number, $defaultMarkup, $rows),
                    'created_by' => $userId,
                ]);
            } catch (UniqueConstraintViolationException) {
                // Corrida real: outra requisição gravou o mesmo número entre a
                // leitura do `max` e este `INSERT`. Nada foi gravado aqui.
                if ($attempt >= self::MAX_VERSION_ATTEMPTS) {
                    throw PricingException::forCode(PricingCodes::POLICY_VERSION_INVALID, 'version');
                }

                continue;
            }

            break;
        }

        foreach ($rows as $row) {
            PricingPolicyItemMarkup::create([
                'company_id' => $companyId,
                'pricing_policy_version_id' => (int) $version->id,
                'catalog_item_id' => $row['catalog_item_id'],
                'markup_percent' => $row['markup_percent'],
            ]);
        }

        return $version->refresh()->loadMissing('itemMarkups.catalogItem');
    }

    /**
     * Próximo número da política: `max(version) + 1`, começando em 1.
     *
     * A leitura filtra por **empresa e política**. O `company_id` é redundante
     * com a política de propósito (§9.7) e aqui cumpre o papel de §8.6: uma
     * numeração só pode ser calculada com dois predicados independentes.
     */
    private function nextVersionNumber(int $companyId, int $policyId): int
    {
        $current = PricingPolicyVersion::query()
            ->forCompany($companyId)
            ->where('pricing_policy_id', $policyId)
            ->max('version');

        return $current === null ? 1 : ((int) $current) + 1;
    }

    /**
     * Camada 2 do payload da versão: normaliza os markups e confere as duas
     * coisas que a camada 1 não pode conferir.
     *
     * 1. **forma** — {@see self::markup()}: decimal simples, não negativo, no
     *    máximo 4 casas e 5 dígitos inteiros (`decimal(9,4)`), normalizado para
     *    string de escala 4 (`PricingMechanism::scale`), que é exatamente o que o
     *    banco grava e o que o `policy_hash` cobre;
     * 2. **pertença** — {@see self::assertItemsBelongToCompany()}.
     *
     * A ordem importa para a âncora do erro: a forma é do campo que o cliente
     * enviou, e a pertença é do item — recusar a forma primeiro evita consultar
     * o catálogo por um valor que já é inválido.
     *
     * `null` e `0.0000` são coisas diferentes e continuam diferentes: `null` em
     * `default_markup_percent` significa "esta versão não define padrão" (o item
     * sem override cai em `422 pricing.policy_incomplete`, §4.12.2), e `0.0000`
     * é a decisão de vender pelo custo.
     *
     * @param  array<string, mixed>  $payload
     * @return array{0: ?string, 1: array<int, array{catalog_item_id: int, markup_percent: string, index: int}>}
     *
     * @throws PricingException 422
     */
    private function versionInput(int $companyId, array $payload): array
    {
        $defaultMarkup = $this->markup($payload['default_markup_percent'] ?? null, 'default_markup_percent');

        $rawRows = is_array($payload['item_markups'] ?? null) ? array_values($payload['item_markups']) : [];
        $rows = [];
        $seen = [];

        foreach ($rawRows as $index => $row) {
            $row = is_array($row) ? $row : [];
            $itemId = (int) ($row['catalog_item_id'] ?? 0);
            $field = "item_markups.{$index}.catalog_item_id";

            if (isset($seen[$itemId])) {
                // Dois overrides para o mesmo item seriam duas regras; o índice
                // único recusaria, mas a mensagem certa é a do item repetido.
                throw PricingException::forCode(PricingCodes::POLICY_VERSION_INVALID, $field);
            }

            $seen[$itemId] = true;

            $percent = $this->markup($row['markup_percent'] ?? null, "item_markups.{$index}.markup_percent");

            if ($percent === null) {
                // Linha sem markup não existe: o override só existe quando o
                // Gerente decidiu um valor — inclusive `0.0000` (§9.7, M8).
                throw PricingException::forCode(
                    PricingCodes::POLICY_VERSION_INVALID,
                    "item_markups.{$index}.markup_percent"
                );
            }

            $rows[] = [
                'index' => $index,
                'catalog_item_id' => $itemId,
                'markup_percent' => $percent,
            ];
        }

        $this->assertItemsBelongToCompany($companyId, $rows);

        return [$defaultMarkup, $rows];
    }

    /**
     * Normaliza um markup declarado para string de 4 casas, ou recusa (§5.7).
     *
     * Todas as recusas usam o **mesmo** código (`pricing.policy_version_invalid`,
     * §11.5): o cliente precisa de uma correção só, não de um catálogo de erros
     * de número. O que muda é a âncora — sempre o campo que falhou.
     *
     * - decimal simples (`PricingMechanism::isDecimal`): nada de `1e3`, `"abc"`
     *   ou `"12,5"` (a vírgula é do texto pt-BR, não do JSON);
     * - **não negativo**: markup é acréscimo (§4.12.2); `-0` também cai aqui;
     * - no máximo 4 casas e 5 dígitos inteiros (`decimal(9,4)`) — e **nunca**
     *   arredondado para caber;
     * - normalizado com `PricingMechanism::scale(…, 4)`, a **mesma** função que
     *   o `policy_hash` usa: o que o hash cobre é o que o banco grava.
     *
     * @throws PricingException 422
     */
    private function markup(mixed $value, string $field): ?string
    {
        if ($value === null) {
            return null;
        }

        $raw = is_string($value)
            ? trim($value)
            : (is_int($value) || is_float($value) ? (string) $value : '');

        if ($raw === '' || str_starts_with($raw, '-') || ! PricingMechanism::isDecimal($raw)) {
            throw PricingException::forCode(PricingCodes::POLICY_VERSION_INVALID, $field);
        }

        if (preg_match(self::MARKUP_PATTERN, $raw) !== 1) {
            throw PricingException::forCode(PricingCodes::POLICY_VERSION_INVALID, $field);
        }

        return PricingMechanism::scale($raw, PricingMechanism::MARKUP_SCALE);
    }

    /**
     * Confere, **por empresa**, que cada `catalog_item_id` existe (§8.6).
     *
     * Uma consulta em lote (`whereIn` + `forCompany`), nunca uma por linha: a
     * validação de N markups não pode virar N idas ao banco.
     *
     * A recusa é a **mesma** para item inexistente, item de outra empresa e item
     * descartado (o `SoftDeletes` do catálogo o esconde): âncora no índice que o
     * cliente enviou, mensagem fixa de §11.5, sem ecoar id nem nome — o erro não
     * pode virar oráculo do catálogo alheio.
     *
     * Item **inativo** é aceito: `is_active` é situação comercial (§9.7 do
     * catálogo), não prova de existência, e política que referencia item
     * desativado continua legível — o preço é do motor.
     *
     * @param  array<int, array{catalog_item_id: int, markup_percent: string, index: int}>  $rows
     *
     * @throws PricingException 422
     */
    private function assertItemsBelongToCompany(int $companyId, array $rows): void
    {
        if ($rows === []) {
            return;
        }

        $found = CatalogItem::query()
            ->forCompany($companyId)
            ->whereIn('id', array_column($rows, 'catalog_item_id'))
            ->pluck('id')
            ->map(static fn ($id): int => (int) $id)
            ->flip();

        foreach ($rows as $row) {
            if (! $found->has($row['catalog_item_id'])) {
                throw PricingException::forCode(
                    PricingCodes::POLICY_VERSION_INVALID,
                    "item_markups.{$row['index']}.catalog_item_id"
                );
            }
        }
    }

    /**
     * Rastro obrigatório de §5.7 — política + versão com os markups gravados.
     *
     * `entity = 'pricing_policy'` e `entity_id` = id da **política**: a pergunta
     * que a auditoria responde é "quem mexeu nesta política e o que passou a
     * valer", e o histórico inteiro está em `after_json` — a versão é o conteúdo
     * do rastro, não outra entidade a ser correlacionada depois.
     *
     * `before` é `null` porque não existe edição: toda escrita **cria**
     * (`CB1-E15`/`CB1-E16`). Copiar a versão anterior sugeriria uma alteração
     * que não aconteceu — a anterior continua viva e intocada.
     *
     * `origin` fica no padrão (`api`, B0.1): esta superfície é humana; quando o
     * B3 chegar, é o `origin` que separa ato de agente de ato de pessoa.
     *
     * A chamada acontece **dentro** da transação: sem o registro, §5.7 manda não
     * comitar.
     *
     * @param  array<string, mixed>|null  $before  sempre `null` nesta fase
     */
    private function audit(
        ?int $userId,
        int $companyId,
        string $action,
        PricingPolicy $policy,
        PricingPolicyVersion $version,
        Request $request
    ): void {
        $this->auditLogService->log(
            $userId,
            $companyId,
            $action,
            $request,
            'pricing_policy',
            (int) $policy->id,
            null,
            [
                'policy' => [
                    'id' => (int) $policy->id,
                    'name' => (string) $policy->name,
                ],
                'version' => [
                    'id' => (int) $version->id,
                    'version' => (int) $version->version,
                    'default_markup_percent' => $version->default_markup_percent,
                    'policy_hash' => (string) $version->policy_hash,
                    'item_markups' => $version->itemMarkups
                        ->map(static fn (PricingPolicyItemMarkup $row): array => [
                            'catalog_item_id' => (int) $row->catalog_item_id,
                            'markup_percent' => (string) $row->markup_percent,
                        ])
                        ->values()
                        ->all(),
                ],
            ]
        );
    }
}
