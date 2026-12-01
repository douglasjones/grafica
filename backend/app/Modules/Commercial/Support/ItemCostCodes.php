<?php

namespace App\Modules\Commercial\Support;

use InvalidArgumentException;

/**
 * Catálogo único dos códigos de erro de L2 do módulo Comercial
 * (SPEC GRAF-COM-B1-ARQ-02 §11.1, revisão **R6.3**).
 *
 * [`ItemCostCodes`] é a **única** fonte das strings `configuration.*`: nenhum
 * serviço, request ou presenter as repete à mão (§11.1, "uma classe, sem
 * strings soltas"). Cada entrada carrega o `code` §11.1 literal, o status HTTP
 * da tabela e a mensagem pt-BR **também literal** — os rótulos entre chaves
 * (`{atributo}`, `{regra}`, `{effect_type}`, `{n}`) são substituídos por
 * {@see ItemCostCodes::message()}.
 *
 * ## Escopo desta classe
 *
 * Só os **19 códigos de L2** (§11.1, revisão **R6.3**). Ficam de fora, de propósito:
 *
 * - `composition.*` — são de **L3** (§8.3) e continuam sendo emitidos pelo
 *   motor (`TechnicalSheetCostService`), não por L2;
 * - `pricing.*` — pertencem ao F6;
 * - os códigos herdados de §11.2 (`version.not_active`, `material.zero_cost`,
 *   `stage.resource_zero_cost`, R-16, `cost.blocked`), que **não** podem ser
 *   renomeados nem reemitidos por L2 (§11.2).
 *
 * A entrega **F3-CF-02B** emite nove delas — `item_not_found`,
 * `item_without_active_version`, `item_multiple_active_versions`, `not_found`,
 * `locked`, `required_choice_missing`, `choice_type_mismatch`,
 * `choice_foreign_option` e `choice_foreign_attribute`. As seis `rule_*` e
 * `measure_missing` já nascem aqui **com a string de §11.1** porque o catálogo
 * é um só: o `CostRuleValidator` (F4) e o consumo por geometria passam a
 * usá-las sem reabrir esta classe nem inventar variante de nome.
 *
 * **[R6.3]** A `GRAF-COM-B1-CORR-01` acrescenta a **décima nona** —
 * `configuration.rule_code_duplicated` (`422`, §8.2 linha 19) —, emitida pela
 * escrita da regra (`ItemCostRuleService`), não pelo validador: a duplicidade
 * de `code` é garantida pelo índice `unique` e só se manifesta no `INSERT`, e
 * sem o código a corrida respondia `500` com `SQLSTATE` no corpo.
 */
final class ItemCostCodes
{
    /** Item inexistente ou de outra empresa (§8.2 linha 1). */
    public const ITEM_NOT_FOUND = 'configuration.item_not_found';

    /** Item sem ficha técnica com versão ativa (§8.2 linha 2). */
    public const ITEM_WITHOUT_ACTIVE_VERSION = 'configuration.item_without_active_version';

    /** Item com duas ou mais fichas com versão ativa (§8.2 linha 16, R4). */
    public const ITEM_MULTIPLE_ACTIVE_VERSIONS = 'configuration.item_multiple_active_versions';

    /** Atributo obrigatório sem escolha (§8.2 linha 3). */
    public const REQUIRED_CHOICE_MISSING = 'configuration.required_choice_missing';

    /** Valor incompatível com o `value_type` do atributo (§8.2 linha 4). */
    public const CHOICE_TYPE_MISMATCH = 'configuration.choice_type_mismatch';

    /** Opção que não pertence ao atributo (§8.2 linha 5). */
    public const CHOICE_FOREIGN_OPTION = 'configuration.choice_foreign_option';

    /** Atributo que não pertence ao item (§8.2 linha 6). */
    public const CHOICE_FOREIGN_ATTRIBUTE = 'configuration.choice_foreign_attribute';

    /** Geometria necessária e medida ausente/zero (§8.2 linha 7). */
    public const MEASURE_MISSING = 'configuration.measure_missing';

    /** Configuração de outra empresa ou inexistente (§8.2 linha 8). */
    public const NOT_FOUND = 'configuration.not_found';

    /** Configuração já vinculada a um orçamento (§8.2 linha 9). */
    public const LOCKED = 'configuration.locked';

    /** `effect_type` fora do vocabulário (§8.2 linha 10). */
    public const RULE_EFFECT_UNSUPPORTED = 'configuration.rule_effect_unsupported';

    /** Alvo da regra fora da versão pinada (§8.2 linha 11). */
    public const RULE_TARGET_FOREIGN = 'configuration.rule_target_foreign';

    /** Condição inválida (§8.2 linha 12). */
    public const RULE_CONDITION_INVALID = 'configuration.rule_condition_invalid';

    /** Duas regras no mesmo alvo com valores diferentes (§8.2 linha 13). */
    public const RULE_CONFLICT = 'configuration.rule_conflict';

    /** Regra com campo monetário no payload (§8.2 linha 14). */
    public const RULE_MONEY_FORBIDDEN = 'configuration.rule_money_forbidden';

    /** `precedence` repetida no escopo (§8.2 linha 15). */
    public const RULE_PRECEDENCE_DUPLICATED = 'configuration.rule_precedence_duplicated';

    /**
     * `code` repetido no escopo item+versão (§8.2 linha 19, `CORR-01`/`A`).
     *
     * Nasce na correção `GRAF-COM-B1-CORR-01` para fechar `P04-F01`: o índice
     * `item_cost_effect_rules_company_item_version_code_unique` já era a
     * garantia real, mas a violação subia como `500` com `SQLSTATE` no corpo —
     * e §8.1 fecha o envelope em `422` com `code` para erro de domínio.
     * A âncora é `errors.code`, o mesmo campo que o cliente enviou: é o que
     * `rule_precedence_duplicated` faz com `errors.precedence`.
     */
    public const RULE_CODE_DUPLICATED = 'configuration.rule_code_duplicated';

    /**
     * Regra de custo inexistente, de outra empresa ou descartada (§8.2 linha 17).
     *
     * Nasce na **F4** (`D-2`, §5.6.3): `configuration.not_found` fala da
     * **configuração de item** e não descreve o sujeito “regra”.
     */
    public const RULE_NOT_FOUND = 'configuration.rule_not_found';

    /**
     * Referência da regra não resolvível na empresa/versão informada (§8.2
     * linha 18, `D-6`, `R6.1`).
     *
     * Cobre `technical_sheet_version_id`, `value_material_id` e
     * `value_resource_id`, e responde **exatamente** o mesmo corpo para
     * referência inexistente e para referência de outra empresa — mesma
     * `message`, mesmo status e mesma âncora em `errors.<campo>` —, para não
     * enumerar registro alheio (§8.4/§8.6).
     */
    public const REFERENCE_NOT_FOUND = 'configuration.reference_not_found';

    /** Status HTTP dos erros de "não existe" — nunca 403, para não vazar outro tenant (§8.4). */
    public const HTTP_NOT_FOUND = 404;

    /** Status HTTP dos conflitos de estado (`locked`, `rule_conflict`). */
    public const HTTP_CONFLICT = 409;

    /** Status HTTP das falhas de entrada de L2. */
    public const HTTP_UNPROCESSABLE = 422;

    /**
     * Status HTTP por código, na **ordem da tabela §11.1**.
     *
     * @var array<string, int>
     */
    public const STATUSES = [
        self::ITEM_NOT_FOUND => self::HTTP_NOT_FOUND,
        self::ITEM_WITHOUT_ACTIVE_VERSION => self::HTTP_UNPROCESSABLE,
        self::ITEM_MULTIPLE_ACTIVE_VERSIONS => self::HTTP_UNPROCESSABLE,
        self::REQUIRED_CHOICE_MISSING => self::HTTP_UNPROCESSABLE,
        self::CHOICE_TYPE_MISMATCH => self::HTTP_UNPROCESSABLE,
        self::CHOICE_FOREIGN_OPTION => self::HTTP_UNPROCESSABLE,
        self::CHOICE_FOREIGN_ATTRIBUTE => self::HTTP_UNPROCESSABLE,
        self::MEASURE_MISSING => self::HTTP_UNPROCESSABLE,
        self::NOT_FOUND => self::HTTP_NOT_FOUND,
        self::LOCKED => self::HTTP_CONFLICT,
        self::RULE_EFFECT_UNSUPPORTED => self::HTTP_UNPROCESSABLE,
        self::RULE_TARGET_FOREIGN => self::HTTP_UNPROCESSABLE,
        self::RULE_CONDITION_INVALID => self::HTTP_UNPROCESSABLE,
        self::RULE_CONFLICT => self::HTTP_CONFLICT,
        self::RULE_MONEY_FORBIDDEN => self::HTTP_UNPROCESSABLE,
        self::RULE_PRECEDENCE_DUPLICATED => self::HTTP_UNPROCESSABLE,
        self::RULE_NOT_FOUND => self::HTTP_NOT_FOUND,
        self::REFERENCE_NOT_FOUND => self::HTTP_NOT_FOUND,
        self::RULE_CODE_DUPLICATED => self::HTTP_UNPROCESSABLE,
    ];

    /**
     * Mensagem pt-BR de §11.1, com os rótulos entre chaves preservados.
     *
     * @var array<string, string>
     */
    public const MESSAGES = [
        self::ITEM_NOT_FOUND => 'Item de catálogo não encontrado.',
        self::ITEM_WITHOUT_ACTIVE_VERSION => 'O item não possui ficha técnica com versão ativa.',
        self::ITEM_MULTIPLE_ACTIVE_VERSIONS => 'O item possui mais de uma ficha técnica com versão ativa. Inative as versões excedentes antes de configurá-lo.',
        self::REQUIRED_CHOICE_MISSING => 'Escolha obrigatória não informada: {atributo}.',
        self::CHOICE_TYPE_MISMATCH => 'Valor incompatível com o tipo do atributo {atributo}.',
        self::CHOICE_FOREIGN_OPTION => 'A opção não pertence ao atributo {atributo}.',
        self::CHOICE_FOREIGN_ATTRIBUTE => 'O atributo não pertence ao item.',
        self::MEASURE_MISSING => 'Informe largura e altura: a regra {regra} consome por área.',
        self::NOT_FOUND => 'Configuração não encontrada.',
        self::LOCKED => 'Configuração já usada por um orçamento e não pode ser alterada.',
        self::RULE_EFFECT_UNSUPPORTED => 'Efeito de custo não suportado: {effect_type}.',
        self::RULE_TARGET_FOREIGN => 'O alvo da regra não pertence à versão da ficha.',
        self::RULE_CONDITION_INVALID => 'Condição da regra inválida.',
        self::RULE_CONFLICT => 'Duas regras alteram o mesmo alvo com valores diferentes.',
        self::RULE_MONEY_FORBIDDEN => 'Regra de custo não pode declarar valor monetário.',
        self::RULE_PRECEDENCE_DUPLICATED => 'Já existe regra com a precedência {n}.',
        self::RULE_NOT_FOUND => 'Regra de custo não encontrada.',
        self::REFERENCE_NOT_FOUND => 'Referência não encontrada.',
        self::RULE_CODE_DUPLICATED => 'Já existe regra com este código nesta versão do item.',
    ];

    /**
     * Rótulos que {@see ItemCostCodes::message()} exige em cada código.
     *
     * @var array<string, array<int, string>>
     */
    public const REQUIRED_PARAMETERS = [
        self::REQUIRED_CHOICE_MISSING => ['{atributo}'],
        self::CHOICE_TYPE_MISMATCH => ['{atributo}'],
        self::CHOICE_FOREIGN_OPTION => ['{atributo}'],
        self::MEASURE_MISSING => ['{regra}'],
        self::RULE_EFFECT_UNSUPPORTED => ['{effect_type}'],
        self::RULE_PRECEDENCE_DUPLICATED => ['{n}'],
    ];

    /**
     * Todos os códigos do catálogo, na ordem da tabela §11.1.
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
     * @throws InvalidArgumentException quando o código não pertence a §11.1
     */
    public static function status(string $code): int
    {
        if (! isset(self::STATUSES[$code])) {
            throw new InvalidArgumentException("Código de L2 desconhecido: {$code}.");
        }

        return self::STATUSES[$code];
    }

    /**
     * Mensagem pt-BR do código, com os rótulos substituídos.
     *
     * @param  array<string, string|int>  $parameters  rótulos com chaves, ex.: `['{atributo}' => 'Cor']`
     *
     * @throws InvalidArgumentException quando o código é desconhecido, falta um
     *                                  rótulo obrigatório ou sobra rótulo na
     *                                  mensagem final
     */
    public static function message(string $code, array $parameters = []): string
    {
        self::status($code);

        $missing = array_diff(self::REQUIRED_PARAMETERS[$code] ?? [], array_keys($parameters));

        if ($missing !== []) {
            throw new InvalidArgumentException(
                "Faltam rótulos para {$code}: " . implode(', ', $missing) . '.'
            );
        }

        $message = strtr(self::MESSAGES[$code], array_map(
            static fn (string|int $value): string => (string) $value,
            $parameters
        ));

        if (preg_match('/\{[a-z_]+\}/', $message) === 1) {
            throw new InvalidArgumentException("Rótulo não substituído na mensagem de {$code}: {$message}");
        }

        return $message;
    }
}
