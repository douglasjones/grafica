<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * GRAF-COM-B2 · **ORC-FIX-02** — publica **Orçamentos** no menu Comercial.
 *
 * O escopo `commercial.quotes` foi provisionado pelo **ORC-01**
 * (`2026_11_25_120100_*`) com `route = NULL`, porque naquela fase a superfície
 * era só HTTP. `MenuService::getUserMenu` publica nível 3 **apenas com rota
 * própria**, então o item não vinha em `GET /api/v1/me/modules` e a tela
 * `/orcamentos` dependia de uma entrada sintética composta no frontend
 * (`lib/quoteNavigationEntry.ts`), removida nesta mesma entrega.
 *
 * Esta migration é **incremental e de navegação**: um único `UPDATE` da coluna
 * `route` da linha existente. Nada mais é reafirmado.
 *
 * ## O que **não** muda (R6 do F3 e regra da FIX-02)
 *
 * - `group_module_permissions` e `group_template_permissions` **não** são
 *   tocadas: nenhuma permissão nasce, muda de valor ou de dono. O acesso à tela
 *   continua sendo decidido por `module.permission:commercial.quotes,view` e
 *   pela matriz de perfis (o gestor já recebeu a concessão no ORC-01);
 * - `parent_id`, `level`, `is_active`, `name`, `icon` e `order` ficam
 *   **intactos**: a hierarquia não é reescrita e um módulo desativado
 *   administrativamente continua fora do menu (`is_active = 0` segue sendo a
 *   reversão funcional);
 * - nenhum outro módulo é alterado.
 *
 * ## Idempotência e ausência de catálogo
 *
 * - Reaplicar o `up()` é seguro: se a rota já é `/orcamentos`, nada é escrito
 *   (`modules_updated = 0`);
 * - Em base recém-migrada (`modules` vazia — CI e `RefreshDatabase`) o `up()`
 *   retorna **sem log**, como M-A/M-B/M-C/DEV-07/ORC-01;
 * - Se o catálogo existe mas o escopo não, a migration falha **alto**: seguir em
 *   silêncio deixaria o aceite (menu publicado) sem efeito e sem sinal. O mesmo
 *   vale para hierarquia incompatível (`modules.slug` é único global).
 *
 * ## Reversão
 *
 * `down()` devolve `route = NULL` **somente** na linha de `commercial.quotes` e
 * **somente** quando o valor atual é o desta migration. Não exclui linha
 * alguma, portanto não destrói concessão nem decisão administrativa.
 */
return new class extends Migration
{
    private const SCOPE_SLUG = 'commercial.quotes';

    /** Rota da tela de orçamento (mesma da FIX-01: `/orcamentos`). */
    private const SCOPE_ROUTE = '/orcamentos';

    private const PARENT_SLUG = 'commercial';

    private const PARENT_LEVEL = 2;

    private const CHILD_LEVEL = 3;

    public function up(): void
    {
        // Classe B — base recém-migrada: nada a publicar, e isso NÃO é erro.
        if (DB::table('modules')->count() === 0) {
            return;
        }

        $updated = 0;

        DB::transaction(function () use (&$updated): void {
            $parent = DB::table('modules')->where('slug', self::PARENT_SLUG)->first();

            if ($parent === null) {
                throw new RuntimeException(
                    'GRAF-COM-B2 (ORC-FIX-02): o catálogo de módulos não contém "' . self::PARENT_SLUG . '" '
                    . 'e por isso não há pai para ' . self::SCOPE_SLUG . '. '
                    . 'Aplique antes a migration 2026_11_04_120000 (M-A), que provisiona a raiz.'
                );
            }

            $scope = DB::table('modules')->where('slug', self::SCOPE_SLUG)->first();

            if ($scope === null) {
                throw new RuntimeException(
                    'GRAF-COM-B2 (ORC-FIX-02): o catálogo de módulos não contém "' . self::SCOPE_SLUG . '". '
                    . 'Aplique antes a migration 2026_11_25_120100 (ORC-01), que provisiona o escopo.'
                );
            }

            $this->assertCompatibleScope($scope, (int) $parent->id);

            if ($scope->route === self::SCOPE_ROUTE) {
                return;
            }

            // Única escrita da migration: a rota. `is_active` fica de fora de
            // propósito (reversão funcional preservada).
            DB::table('modules')->where('id', $scope->id)->update([
                'route' => self::SCOPE_ROUTE,
                'updated_at' => now(),
            ]);

            $updated = 1;
        });

        Log::info('gpros.provision.commercial_navigation', [
            'migration' => 'ORC-FIX-02',
            'scope' => self::SCOPE_SLUG,
            'route' => self::SCOPE_ROUTE,
            'modules_updated' => $updated,
            'modules_reactivated' => 0, // invariante: > 0 = o up() está errado
        ]);
    }

    public function down(): void
    {
        DB::table('modules')
            ->where('slug', self::SCOPE_SLUG)
            ->where('route', self::SCOPE_ROUTE)
            ->update(['route' => null, 'updated_at' => now()]);
    }

    /**
     * O slug é único global e o escopo tem de pendurar na raiz comercial, em
     * nível 3. Qualquer outra combinação é colisão de catálogo e falha **dentro**
     * da transação — nada é escrito.
     */
    private function assertCompatibleScope(object $scope, int $parentId): void
    {
        if ((int) $scope->parent_id !== $parentId) {
            throw new RuntimeException(
                'GRAF-COM-B2 (ORC-FIX-02): o slug "' . self::SCOPE_SLUG . '" não está vinculado a "' . self::PARENT_SLUG . '" '
                . '(parent_id=' . ($scope->parent_id === null ? 'NULL' : $scope->parent_id) . '). '
                . 'Resolva o conflito de catálogo antes de aplicar esta migration.'
            );
        }

        if ((int) $scope->level !== self::CHILD_LEVEL) {
            throw new RuntimeException(
                'GRAF-COM-B2 (ORC-FIX-02): "' . self::SCOPE_SLUG . '" está em nível ' . $scope->level
                . ', esperado ' . self::CHILD_LEVEL . '.'
            );
        }

        $parentLevel = (int) DB::table('modules')->where('id', $parentId)->value('level');

        if ($parentLevel !== self::PARENT_LEVEL) {
            throw new RuntimeException(
                'GRAF-COM-B2 (ORC-FIX-02): o agrupador "' . self::PARENT_SLUG . '" está em nível '
                . $parentLevel . ', esperado ' . self::PARENT_LEVEL . '.'
            );
        }
    }
};
