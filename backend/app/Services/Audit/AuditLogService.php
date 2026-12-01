<?php

namespace App\Services\Audit;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AuditLogService
{
    /**
     * Origem padrão: escrita por humano via API HTTP — comportamento histórico
     * preservado para todos os chamadores que não informam `$origin`.
     */
    public const ORIGIN_API = 'api';

    /**
     * Origem: execução de provisionamento por comando de console — G-2 /
     * ERR-01 `DG-09` (`origin = 'system'` por execução).
     */
    public const ORIGIN_SYSTEM = 'system';

    /**
     * Registra um evento em `audit_log`.
     *
     * SPEC GRAF-COM-B0 §B0.1 — `$origin` é um parâmetro **opcional** acrescentado
     * ao final da assinatura: chamadas existentes (posicionais ou nomeadas) não
     * mudam e continuam gravando `api`. O parâmetro apenas prepara as origens
     * previstas pela arquitetura GRAF-COM-01-B/R1 (`human`, `agent`, `whatsapp`
     * — §5.9); nenhuma delas é obrigatória e a coluna `origin` já existe, logo
     * não há migration nem alteração de schema.
     */
    public function log(
        ?int $userId,
        ?int $companyId,
        string $action,
        Request $request,
        string $entity = 'auth',
        ?int $entityId = null,
        ?array $before = null,
        ?array $after = null,
        string $origin = self::ORIGIN_API
    ): void {
        DB::table('audit_log')->insert([
            'company_id' => $companyId,
            'tenant_cnpj' => null,
            'user_id' => $userId ?? 0,
            'action' => $action,
            'entity' => $entity,
            'entity_id' => $entityId,
            'before_json' => $before ? json_encode($before, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
            'after_json' => $after ? json_encode($after, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
            'origin' => $origin,
            'ip' => (string) $request->ip(),
            'user_agent' => mb_substr((string) $request->userAgent(), 0, 500),
            'created_at' => now(),
        ]);
    }
}
