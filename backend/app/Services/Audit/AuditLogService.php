<?php

namespace App\Services\Audit;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AuditLogService
{
    public function log(
        ?int $userId,
        ?int $companyId,
        string $action,
        Request $request,
        string $entity = 'auth',
        ?int $entityId = null,
        ?array $before = null,
        ?array $after = null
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
            'origin' => 'api',
            'ip' => (string) $request->ip(),
            'user_agent' => mb_substr((string) $request->userAgent(), 0, 500),
            'created_at' => now(),
        ]);
    }
}
