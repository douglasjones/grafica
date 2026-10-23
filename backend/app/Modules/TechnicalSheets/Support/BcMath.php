<?php

namespace App\Modules\TechnicalSheets\Support;

use InvalidArgumentException;

/**
 * SPEC GRAF-BASE-04.C1 (§9.3-C7) — aritmética decimal exata do motor de custo.
 *
 * O contrato proíbe arredondar antes de multiplicar e exige que nenhum valor
 * monetário passe por ponto flutuante. Todas as operações são BCMath sobre
 * strings decimais — exatamente o formato devolvido pelos casts `decimal:*` do
 * Eloquent —, com precisão interna de 12 casas e arredondamento apenas na
 * saída (`round()`).
 *
 * `float` é recusado de propósito: aceitar `float` abriria a porta para o
 * arredondamento silencioso que o C7 proíbe.
 */
final class BcMath
{
    /** Precisão interna: muito acima das 4 casas monetárias do contrato. */
    public const INTERNAL_SCALE = 12;

    private function __construct()
    {
    }

    /**
     * Normaliza um escalar já materializado em string decimal.
     */
    public static function of(mixed $value): string
    {
        if ($value === null || $value === '') {
            return '0';
        }

        if (is_int($value)) {
            return (string) $value;
        }

        if (is_string($value)) {
            $normalized = trim($value);

            if (!is_numeric($normalized)) {
                throw new InvalidArgumentException("Valor decimal inválido: '{$value}'.");
            }

            return $normalized;
        }

        throw new InvalidArgumentException(
            'O motor de custo aceita apenas string decimal ou inteiro; ponto flutuante não é permitido (C7).'
        );
    }

    public static function add(mixed $left, mixed $right, int $scale = self::INTERNAL_SCALE): string
    {
        return \bcadd(self::of($left), self::of($right), $scale);
    }

    public static function sub(mixed $left, mixed $right, int $scale = self::INTERNAL_SCALE): string
    {
        return \bcsub(self::of($left), self::of($right), $scale);
    }

    public static function mul(mixed $left, mixed $right, int $scale = self::INTERNAL_SCALE): string
    {
        return \bcmul(self::of($left), self::of($right), $scale);
    }

    public static function div(mixed $dividend, mixed $divisor, int $scale = self::INTERNAL_SCALE): string
    {
        $normalizedDivisor = self::of($divisor);

        if (self::compare($normalizedDivisor, '0') === 0) {
            throw new InvalidArgumentException('Divisão por zero no cálculo de custo.');
        }

        return \bcdiv(self::of($dividend), $normalizedDivisor, $scale);
    }

    public static function compare(mixed $left, mixed $right): int
    {
        return \bccomp(self::of($left), self::of($right), self::INTERNAL_SCALE);
    }

    public static function isZero(mixed $value): bool
    {
        return self::compare($value, '0') === 0;
    }

    /**
     * Lotes de setup (D-3): `ceil(Q / BQ)` com divisão exata, sem `float`.
     *
     * `bcdiv(..., 0)` trunca em direção a zero; como o domínio é positivo, o
     * truncamento é o piso. Havendo resto, sobe um lote.
     */
    public static function ceilDiv(mixed $dividend, mixed $divisor): string
    {
        $normalizedDividend = self::of($dividend);
        $normalizedDivisor = self::of($divisor);

        if (self::compare($normalizedDivisor, '0') <= 0) {
            throw new InvalidArgumentException('Divisor inválido no arredondamento de lotes.');
        }

        $quotient = \bcdiv($normalizedDividend, $normalizedDivisor, 0);
        $remainder = \bcsub(
            $normalizedDividend,
            \bcmul($quotient, $normalizedDivisor, self::INTERNAL_SCALE),
            self::INTERNAL_SCALE
        );

        if (\bccomp($remainder, '0', self::INTERNAL_SCALE) > 0) {
            $quotient = \bcadd($quotient, '1', 0);
        }

        return $quotient;
    }

    /**
     * Arredondamento comercial (meio para cima, afastando-se do zero) na saída.
     */
    public static function round(mixed $value, int $scale): string
    {
        $normalized = self::of($value);

        if ($scale <= 0) {
            $half = self::compare($normalized, '0') < 0 ? '-0.5' : '0.5';

            return \bcadd($normalized, $half, 0);
        }

        $half = '0.' . str_repeat('0', $scale) . '5';

        return self::compare($normalized, '0') < 0
            ? \bcsub($normalized, $half, $scale)
            : \bcadd($normalized, $half, $scale);
    }
}
