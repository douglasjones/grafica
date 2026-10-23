<?php

namespace App\Modules\ProductiveProcesses\Support;

use Illuminate\Support\Str;

/**
 * SPEC GRAF-BASE-03-FIX-01 (FIX-02) — forma canônica de comparação de nomes de
 * processos produtivos e de operações produtivas.
 *
 * A normalização existe SOMENTE para comparar: a grafia digitada é preservada
 * na exibição e no banco. São colapsadas três variações que geram duplicidade
 * semântica silenciosa:
 *
 * - caixa ("Impressão" × "impressão");
 * - acentuação ("Impressão" × "Impressao");
 * - espaços internos repetidos ("Impressão  offset" × "Impressão offset").
 *
 * A decisão é feita em PHP porque a colação do MySQL (`utf8mb4_unicode_ci`)
 * já ignora caixa/acento, mas a suíte de testes pode rodar em SQLite — onde a
 * comparação seria sensível a ambos. Normalizar aqui mantém a regra idêntica
 * nos dois ambientes e independente de índice/coluna adicional.
 */
final class ProductiveNameNormalizer
{
    private function __construct()
    {
    }

    public static function normalize(string $value): string
    {
        $ascii = Str::ascii($value);
        $collapsed = preg_replace('/\s+/u', ' ', (string) $ascii) ?? '';

        return mb_strtolower(trim($collapsed), 'UTF-8');
    }
}
