<?php

namespace App\Modules\Commercial\Support\Pricing;

use InvalidArgumentException;

/**
 * Catálogo único dos códigos de **precificação** (SPEC GRAF-COM-B1-ARQ-02
 * §11.5, revisão **R7**).
 *
 * [`PricingCodes`] é a **única** fonte das strings `pricing.*`: nenhum serviço,
 * model ou presenter as repete à mão (§11.5, "fonte única"). São **seis** — nem
 * um a mais —, e a classe existe separada de
 * {@see \App\Modules\Commercial\Support\ItemCostCodes} de propósito: aquele é o
 * catálogo de **configuração** de item (`configuration.*`) e o próprio docblock
 * dele declara que `pricing.*` pertence ao F6. Misturar os dois faria a
 * fronteira de fase dos testes de configuração medir a coisa errada
 * (`R7-06`).
 *
 * | Código | HTTP | Quando |
 * | --- | --- | --- |
 * | `policy_missing` | 422 | a empresa não tem política utilizável (nenhuma versão) |
 * | `policy_incomplete` | 422 | a versão escolhida não tem default **nem** override do item |
 * | `policy_version_invalid` | 422 | **escrita**: markup negativo, escala > 4, item repetido/inexistente/de outra empresa, chave fora da whitelist |
 * | `policy_not_found` | 404 | a versão/política pedida não existe **ou** é de outra empresa — **mesma** resposta |
 * | `cost_unavailable` | 422 | o custo não está disponível: snapshot ausente/inconsistente ou bloqueado |
 * | `invalid_result` | 500 | invariante interno violado — erro de **programação**, não de entrada |
 *
 * ## O que **não** está aqui, e por quê
 *
 * - `pricing.quantity_mismatch` **não existe** (`FINAL-01`): a quantidade vem
 *   **só** do snapshot de custo e `PricingService::quote()` não a recebe. O
 *   código existia apenas para resolver um problema que o contrato criou;
 * - `cost.blocked`, `material.zero_cost`, `stage.resource_zero_cost`,
 *   `version.not_active` e os 15 de R-16 são do **motor** (§11.2) e não podem
 *   ser renomeados nem reemitidos: quando o motor bloqueia, ele continua sendo
 *   a resposta, e `cost_unavailable` apenas **encaminha** o bloqueio;
 * - `cost.snapshot_already_superseded` é código **interno** de
 *   {@see \App\Modules\Commercial\Support\Cost\CostSnapshotRefused} (sem
 *   endpoint, §6.5), não código de resposta HTTP de precificação.
 *
 * Nenhuma mensagem carrega rótulo entre chaves: os textos de §11.5 são fixos e
 * não citam id, nome de índice, `SQLSTATE` nem registro de outra empresa (§8.1,
 * §8.6). Por isso esta classe não tem `REQUIRED_PARAMETERS` — e
 * {@see PricingCodes::message()} recusa string que ainda tenha `{...}`.
 */
final class PricingCodes
{
    /** A empresa não tem política utilizável para o item (§11.5). */
    public const POLICY_MISSING = 'pricing.policy_missing';

    /** A política existe, mas falta `default_markup_percent` e override (§11.5). */
    public const POLICY_INCOMPLETE = 'pricing.policy_incomplete';

    /** Escrita de versão inválida (§5.7, §11.5). */
    public const POLICY_VERSION_INVALID = 'pricing.policy_version_invalid';

    /** Versão/política inexistente **ou** de outra empresa (§8.6, §11.5). */
    public const POLICY_NOT_FOUND = 'pricing.policy_not_found';

    /** Custo indisponível: snapshot ausente/inconsistente ou bloqueado (§11.5). */
    public const COST_UNAVAILABLE = 'pricing.cost_unavailable';

    /** Invariante interno violado — erro de programação (§11.5). */
    public const INVALID_RESULT = 'pricing.invalid_result';

    /**
     * Status HTTP de cada código de §11.5.
     *
     * @var array<string, int>
     */
    public const STATUSES = [
        self::POLICY_MISSING => 422,
        self::POLICY_INCOMPLETE => 422,
        self::POLICY_VERSION_INVALID => 422,
        self::POLICY_NOT_FOUND => 404,
        self::COST_UNAVAILABLE => 422,
        self::INVALID_RESULT => 500,
    ];

    /**
     * Mensagem pt-BR **literal** de §11.5.
     *
     * @var array<string, string>
     */
    public const MESSAGES = [
        self::POLICY_MISSING => 'Política de precificação não configurada.',
        self::POLICY_INCOMPLETE => 'Política de precificação incompleta para este item.',
        self::POLICY_VERSION_INVALID => 'Versão de política de precificação inválida.',
        self::POLICY_NOT_FOUND => 'Política de precificação não encontrada.',
        self::COST_UNAVAILABLE => 'Custo do item indisponível para precificação.',
        self::INVALID_RESULT => 'Resultado de precificação inválido.',
    ];

    /**
     * Todos os códigos do catálogo, na ordem da tabela §11.5.
     *
     * @return array<int, string>
     */
    public static function codes(): array
    {
        return array_keys(self::STATUSES);
    }

    /**
     * Status HTTP do código.
     *
     * @throws InvalidArgumentException quando o código não pertence a §11.5
     */
    public static function status(string $code): int
    {
        if (! isset(self::STATUSES[$code])) {
            throw new InvalidArgumentException("Código de precificação desconhecido: {$code}.");
        }

        return self::STATUSES[$code];
    }

    /**
     * Mensagem pt-BR do código (§11.5).
     *
     * @throws InvalidArgumentException quando o código é desconhecido ou o texto
     *                                  ainda tem rótulo `{...}` (erro de
     *                                  programação, não de entrada)
     */
    public static function message(string $code): string
    {
        self::status($code);

        $message = self::MESSAGES[$code];

        if (preg_match('/\{[a-z_]+\}/', $message) === 1) {
            throw new InvalidArgumentException("Rótulo não substituído na mensagem de {$code}: {$message}");
        }

        return $message;
    }
}
