<?php

namespace App\Modules\Commercial\Support\Quote;

use InvalidArgumentException;

/**
 * Catálogo dos códigos `quote.*` do orçamento (GRAF-COM-B2-ORC-01).
 *
 * Fonte **única** das strings `quote.*`, pelo mesmo motivo que
 * {@see \App\Modules\Commercial\Support\Pricing\PricingCodes} existe: nenhum
 * serviço, controller ou presenter repete o literal à mão, e o teste consegue
 * provar que o catálogo é fechado. A classe é separada dos catálogos
 * `configuration.*` e `pricing.*` de propósito — são famílias de fase
 * diferentes, e misturá-las faria o teste de uma medir a resposta da outra.
 *
 * | Código | HTTP | Quando |
 * | --- | --- | --- |
 * | `quote.not_found` | 404 | o orçamento não existe **ou** é de outra empresa — **mesma** resposta (§8.6) |
 * | `quote.not_draft` | 409 | tentativa de incluir item em orçamento fora de `draft` |
 * | `quote.not_editable` | 409 | tentativa de remover item ou descartar orçamento fora de `draft` |
 * | `quote.item_not_found` | 404 | a linha não existe **ou** é de outro orçamento/empresa |
 * | `quote.catalog_item_not_found` | 422 | o item de catálogo não existe (ou não é da empresa) |
 * | `quote.catalog_item_mismatch` | 422 | o item de catálogo não é o da configuração informada |
 * | `quote.customer_not_found` | 422 | o cliente informado não existe (ou não é da empresa) |
 * | `quote.configuration_archived` | 422 | a configuração informada está arquivada (insumo encerrado não precifica) |
 *
 * ## `quote.not_draft` × `quote.not_editable`
 *
 * Os dois são `409` e parecem o mesmo fato, mas a mensagem é parte do contrato:
 * incluir item em orçamento que não é rascunho responde “somente orçamentos em
 * rascunho aceitam novos itens”, enquanto remover/descartar responde “somente
 * orçamentos em rascunho podem ser alterados”. Manter um código só obrigaria a
 * mensagem a mentir para um dos dois caminhos (`GRAF-COM-B2-ORC-FINAL-01`,
 * `D-AUD-05`/`D-AUD-06`).
 *
 * ## O que **não** existe aqui, e por quê
 *
 * - **não** há código para "configuração não encontrada": essa é a resposta de
 *   {@see \App\Modules\Commercial\Support\ItemConfigurationException}
 *   (`configuration.not_found`, 404), reemitida pelo serviço que já a produz —
 *   traduzir para `quote.*` criaria a segunda verdade do mesmo fato;
 * - **não** há código para falha de custo/preço: o motor de custo e a
 *   precificação continuam sendo a resposta (`cost.*`, `pricing.*`), e o
 *   orçamento apenas **propaga** a exceção dentro da transação, que desfaz a
 *   linha. Reembrulhar trocaria o diagnóstico do especialista pelo genérico do
 *   agregador;
 * - **não** há erro de quantidade, moeda ou status na entrada: são campos do
 *   contrato e falham como `422` de validação (`errors.<campo>`), antes de
 *   qualquer escrita.
 *
 * Nenhuma mensagem cita id, nome de cliente, valor ou registro de outra empresa
 * (§8.1/§8.6): o texto é fixo e o `errors` ancora o campo.
 */
final class QuoteCodes
{
    /** O orçamento não existe **ou** é de outra empresa (404, §8.6). */
    public const NOT_FOUND = 'quote.not_found';

    /** O orçamento existe, mas não está em `draft` (409). */
    public const NOT_DRAFT = 'quote.not_draft';

    /** Remoção de linha ou descarte fora de `draft` (409). */
    public const NOT_EDITABLE = 'quote.not_editable';

    /** A linha não existe no orçamento da empresa (404, §8.6). */
    public const ITEM_NOT_FOUND = 'quote.item_not_found';

    /** Item de catálogo inexistente ou de outra empresa (422). */
    public const CATALOG_ITEM_NOT_FOUND = 'quote.catalog_item_not_found';

    /** Item de catálogo diferente do pinado na configuração (422). */
    public const CATALOG_ITEM_MISMATCH = 'quote.catalog_item_mismatch';

    /** Cliente inexistente ou de outra empresa (422). */
    public const CUSTOMER_NOT_FOUND = 'quote.customer_not_found';

    /**
     * Configuração **arquivada** informada como insumo (422).
     *
     * `archived` é terminal na configuração (`QuoteItemConfiguration`) e a
     * recusa é do **uso no orçamento**, não da leitura da configuração: por isso
     * o código é `quote.*` e não `configuration.*` — o catálogo de §11.1 fecha a
     * família `configuration.*` e não tem código para “arquivada usada”.
     */
    public const CONFIGURATION_ARCHIVED = 'quote.configuration_archived';

    /**
     * Status HTTP de cada código.
     *
     * @var array<string, int>
     */
    public const STATUSES = [
        self::NOT_FOUND => 404,
        self::NOT_DRAFT => 409,
        self::NOT_EDITABLE => 409,
        self::ITEM_NOT_FOUND => 404,
        self::CATALOG_ITEM_NOT_FOUND => 422,
        self::CATALOG_ITEM_MISMATCH => 422,
        self::CUSTOMER_NOT_FOUND => 422,
        self::CONFIGURATION_ARCHIVED => 422,
    ];

    /**
     * Mensagens pt-BR fixas — sem rótulo entre chaves.
     *
     * @var array<string, string>
     */
    public const MESSAGES = [
        self::NOT_FOUND => 'Orçamento não encontrado.',
        self::NOT_DRAFT => 'Somente orçamentos em rascunho aceitam novos itens.',
        self::NOT_EDITABLE => 'Somente orçamentos em rascunho podem ser alterados.',
        self::ITEM_NOT_FOUND => 'Item do orçamento não encontrado.',
        self::CATALOG_ITEM_NOT_FOUND => 'Item de catálogo não encontrado.',
        self::CATALOG_ITEM_MISMATCH => 'O item de catálogo não corresponde à configuração informada.',
        self::CUSTOMER_NOT_FOUND => 'Cliente não encontrado.',
        self::CONFIGURATION_ARCHIVED => 'A configuração informada está arquivada e não pode ser incluída no orçamento.',
    ];

    /**
     * Todos os códigos do catálogo, na ordem da tabela.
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
     * @throws InvalidArgumentException quando o código não pertence ao catálogo
     */
    public static function status(string $code): int
    {
        if (! isset(self::STATUSES[$code])) {
            throw new InvalidArgumentException("Código de orçamento desconhecido: {$code}.");
        }

        return self::STATUSES[$code];
    }

    /**
     * Mensagem pt-BR do código.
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
