<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * GRAF-COM-B2 · **ORC-01** — escopo de permissão dos **orçamentos**.
 *
 * SPEC: `docs/reports/GRAF-COM-B1-ARQ-02.md` §5.9/§9.6 (mecanismo **R-1**:
 * escopo nasce por **migration**, nunca por seeder). O precedente é
 * `2026_11_20_120000_provision_commercial_pricing_scope.php` (DEV-07), cuja
 * estrutura de três camadas é replicada aqui sem alteração de semântica.
 *
 * ## Por que o escopo já nasce com `update`
 *
 * `commercial.quotes` cobre duas capacidades desta fase: **criar** o orçamento
 * e **adicionar item** a ele (ambos `create`, porque criam registro). A
 * capacidade `update` é provisionada agora e **reservada**: edição de item e
 * mudança de estado comercial são fases seguintes, e provisionar o escopo uma
 * única vez evita que a matriz de perfis mude de forma em cada entrega. Ela é
 * concedida ao gestor porque é o mesmo ator que cria — não há ganho de
 * segurança em esconder uma capacidade que ainda não tem rota.
 *
 * `can_delete` é **sempre falso**: não existe `DELETE` de orçamento nesta
 * fase, e conceder na matriz uma capacidade que a superfície não oferece é
 * exatamente o que a R6 do F3 proíbe.
 *
 * ## Três camadas
 *
 * 1. **Módulo** — `level 3` sob `commercial`, **`route = NULL`**: sem item de
 *    menu nesta fase (a tela do gestor é B2-UI). O escopo existe para a
 *    **matriz de perfis** e para o `module.permission` das rotas.
 * 2. **Camada 2 — template `admin`**: *insert-if-absent*; nunca sobrescreve
 *    decisão de template.
 * 3. **Camada 3 — gestor (G-4R)**: uma linha por grupo gestor existente, com
 *    as flags herdadas do pai `commercial`, *insert-if-absent*, enxergando
 *    inclusive linhas *trashed* (o unique não inclui `deleted_at`).
 *
 * ## Idempotência e não-destrutividade (R3/R5/R6 do F3, preservados)
 *
 * Reaplicar o `up()` não duplica linha, não reativa módulo desativado
 * (`is_active` fica **fora** do UPDATE) e não reescreve o pai de um registro
 * consistente. `down()` é **inerte**: apagar o módulo destruiria, por FK, as
 * concessões feitas por ato administrativo, que este `up()` não sabe
 * reconstituir; a reversão funcional é `is_active = 0`.
 *
 * **P5b** — `modules.slug` é único global: se o slug já existir apontando para
 * outro pai, a migration lança exceção **dentro** da transação e nada é
 * escrito. Em base recém-migrada (`modules` vazia — CI e `RefreshDatabase`) o
 * `up()` retorna **sem log**, como M-A/M-B/M-C.
 */
return new class extends Migration
{
    private const SCOPE_SLUG = 'commercial.quotes';

    private const SCOPE_NAME = 'Orçamentos';

    /** `order` 8 continua a sequência comercial (6 = políticas, 7 = preço). */
    private const SCOPE_ORDER = 8;

    private const PARENT_SLUG = 'commercial';

    private const PARENT_LEVEL = 2;

    private const CHILD_LEVEL = 3;

    /**
     * Nomes protegidos — espelho de P-1/P-2 (`mb_strtolower` no
     * `PermissionService::guardAdministratorGroup`), aplicado em SQL porque
     * `whereIn('name', ...)` não alcançaria `administrador` em minúsculas.
     *
     * @var array<int, string>
     */
    private const MANAGER_NAMES = ['admin', 'administrador'];

    private const ADMIN_TEMPLATE_SLUG = 'admin';

    public function up(): void
    {
        // Classe B — base recém-migrada: nada a provisionar, e isso NÃO é erro.
        if (DB::table('modules')->count() === 0) {
            return;
        }

        $counters = [
            'modules_created' => 0,
            'modules_updated' => 0,
            'template_rows' => 0,
            'managers_total' => 0,
            'managers_granted' => 0,
            'managers_skipped_no_parent' => 0,
            'managers_skipped_foreign_template' => 0,
        ];
        $anomalies = [];

        DB::transaction(function () use (&$counters, &$anomalies): void {
            $parent = DB::table('modules')->where('slug', self::PARENT_SLUG)->first();

            // Sem a raiz não há pai, e nenhum desfecho silencioso é aceitável:
            // falha alto, dentro da transação, sem registrar a migration com o
            // escopo ausente (FIX-01, mantido de M-B/M-C/DEV-07).
            if ($parent === null) {
                throw new RuntimeException(
                    'GRAF-COM-B2 (ORC-01): o catálogo de módulos não contém "' . self::PARENT_SLUG . '" '
                    . 'e por isso não há pai para ' . self::SCOPE_SLUG . '. '
                    . 'Aplique antes a migration 2026_11_04_120000 (M-A), que provisiona a raiz '
                    . '(ver docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md §4.2/P6).'
                );
            }

            if ((int) $parent->level !== self::PARENT_LEVEL) {
                $anomalies[] = 'parent_level_anomalous';
            }

            $now = now();
            $moduleId = $this->provisionScope((int) $parent->id, $now, $counters);

            $this->provisionTemplate($moduleId, $now, $counters);
            $this->provisionManagers((int) $parent->id, $moduleId, $now, $counters, $anomalies);
        });

        if ($anomalies !== []) {
            Log::warning('gpros.provision.commercial_navigation_anomaly', [
                'migration' => 'ORC-01',
                'anomalies' => array_values(array_unique($anomalies)),
            ] + $counters);
        }

        // Uma única linha estruturada por migration, como M-A/M-B/M-C/DEV-07.
        Log::info('gpros.provision.commercial_navigation', [
            'migration' => 'ORC-01',
            'scope' => self::SCOPE_SLUG,
            'modules_reactivated' => 0,   // invariante: > 0 = o up() está errado
        ] + $counters);
    }

    /**
     * Camada 1 — o módulo.
     *
     * Atualização de linha existente é **não estrutural**: `parent_id` e
     * `is_active` ficam de fora de propósito (reescrever o pai de um registro
     * consistente seria mudança de estrutura disfarçada de idempotência, e
     * sobrescrever `is_active` desfaria a reversão funcional). `route`/`icon`
     * são reafirmados nulos porque é o contrato desta fase: sem menu.
     *
     * @param  array<string, int>  $counters
     */
    private function provisionScope(int $parentId, Carbon $now, array &$counters): int
    {
        $existing = DB::table('modules')->where('slug', self::SCOPE_SLUG)->first();

        if ($existing !== null) {
            $this->assertCompatibleParent($existing, $parentId);

            DB::table('modules')->where('id', $existing->id)->update([
                'name' => self::SCOPE_NAME,
                'route' => null,
                'icon' => null,
                'order' => self::SCOPE_ORDER,
                'updated_at' => $now,
            ]);

            $counters['modules_updated']++;

            return (int) $existing->id;
        }

        $moduleId = DB::table('modules')->insertGetId([
            'name' => self::SCOPE_NAME,
            'slug' => self::SCOPE_SLUG,
            'parent_id' => $parentId,
            'level' => self::CHILD_LEVEL,
            'is_permissionable' => true,
            'route' => null,
            'icon' => null,
            'order' => self::SCOPE_ORDER,
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $counters['modules_created']++;

        return (int) $moduleId;
    }

    /**
     * Camada 2 — template `admin`, *insert-if-absent*.
     *
     * Sem template na base a camada é **pulada**, e isso não interrompe a
     * camada 3 (a base instalada só por `migrate` continua recebendo a
     * concessão do gestor).
     *
     * @param  array<string, int>  $counters
     */
    private function provisionTemplate(int $moduleId, Carbon $now, array &$counters): void
    {
        $templateId = DB::table('group_templates')->where('slug', self::ADMIN_TEMPLATE_SLUG)->value('id');

        if ($templateId === null) {
            return;
        }

        $exists = DB::table('group_template_permissions')
            ->where('group_template_id', (int) $templateId)
            ->where('module_id', $moduleId)
            ->exists();

        if ($exists) {
            return;
        }

        DB::table('group_template_permissions')->insert([
            'group_template_id' => (int) $templateId,
            'module_id' => $moduleId,
            'can_view' => true,
            'can_create' => true,
            // Reservada para as fases seguintes (edição de item/estado).
            'can_update' => true,
            // Não há `DELETE` de orçamento: o template não concede o que a
            // superfície não oferece.
            'can_delete' => false,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $counters['template_rows']++;
    }

    /**
     * Camada 3 — gestor (**G-4R**), predicado literal do F2-08 §2.4.
     *
     * O nome protegido é condição **necessária** e o template apenas
     * **restringe**: `LOWER(name) ∈ {admin, administrador}` **E**
     * (`group_template_id` = template `admin` **OU** nulo).
     *
     * Três cuidados obrigatórios: **não** filtrar por `groups.is_active` (um
     * gestor desativado temporariamente continua sendo gestor), **`LOWER(name)`
     * no SQL** e **nunca** `->first()` na consulta de gestores.
     *
     * @param  array<string, int>  $counters
     * @param  array<int, string>  $anomalies
     */
    private function provisionManagers(
        int $parentId,
        int $moduleId,
        Carbon $now,
        array &$counters,
        array &$anomalies
    ): void {
        $adminTemplateId = DB::table('group_templates')
            ->where('slug', self::ADMIN_TEMPLATE_SLUG)
            ->value('id');
        $adminTemplateId = $adminTemplateId === null ? null : (int) $adminTemplateId;

        $managers = DB::table('groups')
            ->whereNull('deleted_at')
            ->whereRaw('LOWER(name) IN (?, ?)', self::MANAGER_NAMES)
            ->where(function ($query) use ($adminTemplateId): void {
                $query->where('group_template_id', $adminTemplateId)
                    ->orWhereNull('group_template_id');
            })
            ->orderBy('id')
            ->get(['id', 'company_id']);

        $counters['managers_total'] = $managers->count();

        foreach ($managers as $manager) {
            // Gestor sem linha no pai: as flags não podem ser inventadas
            // (herança é o princípio do F2-07 §4.3). Falha fechada, com
            // contador.
            $parentRow = DB::table('group_module_permissions')
                ->where('group_id', $manager->id)
                ->where('module_id', $parentId)
                ->whereNull('deleted_at')
                ->first();

            if ($parentRow === null) {
                $counters['managers_skipped_no_parent']++;

                continue;
            }

            // Consulta SEM filtro de soft delete: uma concessão revogada por
            // administrador é uma linha *trashed* e **não** pode ser
            // ressuscitada (o unique `(group_id, module_id)` não inclui
            // `deleted_at`, então inserir estouraria).
            $alreadyExists = DB::table('group_module_permissions')
                ->where('group_id', $manager->id)
                ->where('module_id', $moduleId)
                ->exists();

            if ($alreadyExists) {
                continue;
            }

            DB::table('group_module_permissions')->insert([
                // A empresa vem do próprio grupo: a concessão nunca cruza
                // tenants.
                'company_id' => $manager->company_id,
                'group_id' => $manager->id,
                'module_id' => $moduleId,
                'can_view' => (bool) $parentRow->can_view,
                'can_create' => (bool) $parentRow->can_create,
                // Reservada, como no template: acompanha o pai.
                'can_update' => (bool) $parentRow->can_update,
                // Não existe `DELETE` de orçamento nesta fase.
                'can_delete' => false,
                // Nenhum ator humano: o valor é a marca de origem, não uma
                // identidade inventada.
                'created_by' => null,
                'updated_by' => null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            $counters['managers_granted']++;
        }

        // Cenário "nome protegido com template estranho": consulta separada com
        // o mesmo filtro de nome — nunca por dedução, para que o desfecho fique
        // mensurável.
        $foreignTemplate = (int) DB::table('groups')
            ->whereNull('deleted_at')
            ->whereRaw('LOWER(name) IN (?, ?)', self::MANAGER_NAMES)
            ->whereNotNull('group_template_id')
            ->when(
                $adminTemplateId !== null,
                fn ($query) => $query->where('group_template_id', '<>', $adminTemplateId)
            )
            ->count();

        if ($foreignTemplate > 0) {
            $counters['managers_skipped_foreign_template'] = $foreignTemplate;
            $anomalies[] = 'manager_foreign_template';
        }

        // P7 — grupos existem, gestor não: pode ser legítimo (só não gestores),
        // então registra e segue em vez de bloquear o deploy.
        if ($counters['managers_total'] === 0
            && DB::table('groups')->whereNull('deleted_at')->count() > 0) {
            $anomalies[] = 'no_manager_group';
        }

        if ($counters['managers_skipped_no_parent'] > 0) {
            $anomalies[] = 'manager_without_parent_row';
        }
    }

    /**
     * O slug pode ser reaproveitado desde que a hierarquia seja a esperada:
     * mesmo `parent_id`, ou `parent_id` nulo com `level` compatível. Qualquer
     * outra combinação é colisão estrutural entre produtos e falha **dentro**
     * da transação — silêncio sobre hierarquia alheia seria pior, porque
     * `parent_id` é `cascadeOnDelete`.
     */
    private function assertCompatibleParent(object $existing, int $parentId): void
    {
        $existingParentId = $existing->parent_id === null ? null : (int) $existing->parent_id;

        if ($existingParentId === $parentId) {
            return;
        }

        if ($existingParentId === null && (int) $existing->level === self::CHILD_LEVEL) {
            return;
        }

        throw new RuntimeException(
            'GRAF-COM-B2 (ORC-01): o slug "' . self::SCOPE_SLUG . '" já existe vinculado a outro módulo-pai '
            . '(parent_id=' . ($existing->parent_id === null ? 'NULL' : $existing->parent_id)
            . ', level=' . $existing->level . '). Resolva o conflito de catálogo antes de aplicar '
            . 'esta migration (ver docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md §4.2/P5b).'
        );
    }
};
