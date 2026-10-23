<?php

namespace App\Support\Documents;

/**
 * SPEC GRAF-COM-01 §4 — normalização e validação de CPF/CNPJ.
 *
 * Fonte única no backend: usada pelos FormRequests (mensagem de validação) e
 * pelo serviço de clientes (defesa em profundidade, caso o serviço seja
 * chamado fora do fluxo HTTP). O documento é sempre persistido apenas com
 * dígitos — a máscara é responsabilidade da interface.
 */
final class BrazilianDocument
{
    public const CPF_LENGTH = 11;

    public const CNPJ_LENGTH = 14;

    /** Remove qualquer caractere não numérico. */
    public static function digits(?string $value): string
    {
        return preg_replace('/\D+/', '', (string) $value) ?? '';
    }

    /** `true` quando o documento é um CPF válido (11 dígitos + DV). */
    public static function isValidCpf(?string $value): bool
    {
        $cpf = self::digits($value);

        if (strlen($cpf) !== self::CPF_LENGTH || preg_match('/^(\d)\1{10}$/', $cpf)) {
            return false;
        }

        for ($position = 9; $position < 11; $position++) {
            $sum = 0;

            for ($index = 0; $index < $position; $index++) {
                $sum += (int) $cpf[$index] * (($position + 1) - $index);
            }

            $digit = ((10 * $sum) % 11) % 10;

            if ((int) $cpf[$position] !== $digit) {
                return false;
            }
        }

        return true;
    }

    /** `true` quando o documento é um CNPJ válido (14 dígitos + DV). */
    public static function isValidCnpj(?string $value): bool
    {
        $cnpj = self::digits($value);

        if (strlen($cnpj) !== self::CNPJ_LENGTH || preg_match('/^(\d)\1{13}$/', $cnpj)) {
            return false;
        }

        $weights = [
            [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
            [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
        ];

        $base = substr($cnpj, 0, 12);

        foreach ($weights as $index => $weightList) {
            $sum = 0;

            foreach ($weightList as $position => $weight) {
                $sum += (int) $base[$position] * $weight;
            }

            $rest = $sum % 11;
            $digit = $rest < 2 ? 0 : 11 - $rest;
            $base .= (string) $digit;
        }

        return $cnpj === $base;
    }

    /**
     * `true` quando o documento é válido para o tipo de pessoa informado.
     *
     * @param  string  $personType  `pf` ou `pj`
     */
    public static function isValidFor(string $personType, ?string $value): bool
    {
        return match ($personType) {
            'pf' => self::isValidCpf($value),
            'pj' => self::isValidCnpj($value),
            default => false,
        };
    }

    /** Máscara de exibição (mensagens de auditoria/log). */
    public static function format(?string $value, string $personType): string
    {
        $digits = self::digits($value);

        if ($personType === 'pf' && strlen($digits) === self::CPF_LENGTH) {
            return preg_replace('/^(\d{3})(\d{3})(\d{3})(\d{2})$/', '$1.$2.$3-$4', $digits) ?? $digits;
        }

        if ($personType === 'pj' && strlen($digits) === self::CNPJ_LENGTH) {
            return preg_replace('/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/', '$1.$2.$3/$4-$5', $digits) ?? $digits;
        }

        return $digits;
    }
}
