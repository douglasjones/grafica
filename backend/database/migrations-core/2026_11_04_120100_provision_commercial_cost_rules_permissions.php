<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * GRAF-COM-B1 · M-B — permissões dos dois escopos de custo comercial.
 *
 * SPEC: `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` (R1)
 * §2.4 (predicado **G-4R**), §4.2 (P6/P7), §4.4 (log/contadores) e §3.3
 * (R1/R3/R5/R7).
 *
 * Duas camadas independentes:
 *
 *  - **Camada 2 — template `admin`**: 2 linhas em `group_template_permissions`
 *    (4 flags verdadeiras), reproduzindo o que `GroupTemplateSeeder` faria.
 *    *Insert-if-absent*: nunca sobrescreve decisão de template (R5). Sem
 *    template na base, a camada é **pulada** — e isso **não** interrompe a
 *    camada 3 (R7).
 *  - **Camada 3 — gestor (G-4R)**: 1 linha por grupo gestor **existente** em
 *    `group_module_permissions`, com as flags **do pai `commercial`**.
 *    *Insert-if-absent* vendo inclusive linhas *trashed* (R3).
 *
 * **G-4R** (predicado literal de §2.4): o nome protegido é condição
 * **necessária** e o template apenas **restringe** —
 * `LOWER(name) ∈ {admin, administrador}` **E** (`group_template_id` = template
 * `admin` **OU** nulo). Consequências decididas: `Administrador (Cópia)` e
 * `Gestor` renomeado **não** são gestores (cenários 3 e 4); o gestor de base
 * instalada só por `migrate` (sem template) **é** (cenário 5/CA-3); nome
 * protegido com template estranho **não** é, e o desfecho é registrado em
 * `managers_skipped_foreign_template` (cenário 6, falha fechada).
 *
 * Três decisões de implementação obrigatórias (§2.4):
 *
 *  1. **não** filtrar por `groups.is_active` (DP-SC-05 = opção "a"): o produto
 *     não filtra em P-1/P-2 e um gestor desativado temporariamente continua
 *     sendo gestor;
 *  2. `LOWER(name)` **no SQL**: `whereIn('name', [...])` não alcançaria
 *     `administrador` em minúsculas (cenário 9), que P-1/P-3 reconhecem via
 *     `mb_strtolower`;
 *  3. **nunca** `->first()` na consulta de gestores: pode haver dois grupos
 *     protegidos na mesma empresa e o segundo ficaria sem linha.
 *
 * O `up()` é silencioso em base recém-migrada (P2, §4.2) e **não** cria
 * concessão órfã: se os dois escopos ainda não existem (M-B executada antes de
 * M-A), registra anomalia e retorna sem escrever nada.
 *
 * `down()` inerte (§3.3/R1): a camada 3 da concessão do gestor é
 * reconstituível, mas as concessões feitas por ato administrativo a **outros**
 * grupos não são (§3.1, linhas 2 e 3), e a camada 2 é responsabilidade do
 * seeder (R5). Reversão funcional = `is_active = 0` (§3.4/A2).
 */
return new class extends Migration
{
    /**
     * Escopos cujas permissões são provisionadas.
     *
     * @var array<int, string>
     */
    private const SCOPES = ['commercial.configurations', 'commercial.cost_rules'];

    /**
     * Nomes protegidos — espelho de P-1/P-2 (`mb_strtolower` em
     * `PermissionService::guardAdministratorGroup` / `UserController`).
     *
     * @var array<int, string>
     */
    private const MANAGER_NAMES = ['admin', 'administrador'];

    private const PARENT_SLUG = 'commercial';

    private const PARENT_LEVEL = 2;

    private const ADMIN_TEMPLATE_SLUG = 'admin';

    public function up(): void
    {
        // Classe B (P2) — base recém-migrada: nada a provisionar, e isso NÃO é
        // erro. Sem log, de propósito (§4.4).
        if (DB::table('modules')->count() === 0) {
            return;
        }

        $counters = [
            'template_rows' => 0,
            'managers_total' => 0,
            'managers_granted' => 0,
            'managers_skipped_no_parent' => 0,
            'managers_skipped_foreign_template' => 0,
        ];
        $anomalies = [];

        DB::transaction(function () use (&$counters, &$anomalies): void {
            $parent = DB::table('modules')->where('slug', self::PARENT_SLUG)->first();

            // H2-P02/A1 (FIX-01) — sem o agrupador não há pai de onde herdar as
            // flags, e **não** existe desfecho silencioso aceitável aqui: depois
            // do bootstrap de M-A este estado só é alcançável em catálogo
            // provisionado que perdeu a raiz, e registrar a migration como
            // aplicada com os dois escopos ausentes é exatamente o defeito que
            // o contrato proíbe (§3.2). Falha alto, dentro da transação: nada é
            // escrito e a migration não é registrada.
            if ($parent === null) {
                throw new RuntimeException(
                    'GRAF-COM-B1 (M-B): o catálogo de módulos não contém "' . self::PARENT_SLUG . '" '
                    . 'e por isso não há pai de onde herdar as flags de ' . implode(' e ', self::SCOPES) . '. '
                    . 'Aplique antes a migration 2026_11_04_120000 (M-A), que provisiona a raiz '
                    . '(ver docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md §4.2/P6).'
                );
            }

            if ((int) $parent->level !== self::PARENT_LEVEL) {
                $anomalies[] = 'parent_level_anomalous';
            }

            $scopeIds = DB::table('modules')->whereIn('slug', self::SCOPES)->pluck('id', 'slug');

            // M-B executada antes de M-A: nenhuma concessão órfã é criada.
            if ($scopeIds->count() !== count(self::SCOPES)) {
                $anomalies[] = 'scope_modules_absent';

                return;
            }

            $adminTemplateId = DB::table('group_templates')
                ->where('slug', self::ADMIN_TEMPLATE_SLUG)
                ->value('id');
            $adminTemplateId = $adminTemplateId === null ? null : (int) $adminTemplateId;

            $now = now();

            // ── Camada 2 — template `admin` (R5: insert-if-absent) ──────────
            if ($adminTemplateId !== null) {
                foreach (self::SCOPES as $slug) {
                    $moduleId = (int) $scopeIds[$slug];

                    $templateRowExists = DB::table('group_template_permissions')
                        ->where('group_template_id', $adminTemplateId)
                        ->where('module_id', $moduleId)
                        ->exists();

                    if ($templateRowExists) {
                        continue;
                    }

                    DB::table('group_template_permissions')->insert([
                        'group_template_id' => $adminTemplateId,
                        'module_id' => $moduleId,
                        'can_view' => true,
                        'can_create' => true,
                        'can_update' => true,
                        'can_delete' => true,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    $counters['template_rows']++;
                }
            }

            // ── Camada 3 — gestor (G-4R) ───────────────────────────────────
            $managers = DB::table('groups')
                ->whereNull('deleted_at')                                  // cenário 8
                ->whereRaw('LOWER(name) IN (?, ?)', self::MANAGER_NAMES)    // condição NECESSÁRIA
                ->where(function ($query) use ($adminTemplateId): void {
                    $query->where('group_template_id', $adminTemplateId)     // template `admin`
                        ->orWhereNull('group_template_id');                 // base só `migrate`
                })
                ->orderBy('id')
                ->get(['id', 'company_id', 'name']);

            $counters['managers_total'] = $managers->count();

            // Cenário 6 — nome protegido com template estranho. Consulta
            // separada com o mesmo filtro de nome (§2.4, cuidado 1): nunca por
            // dedução, para que o desfecho fique mensurável.
            $counters['managers_skipped_foreign_template'] = (int) DB::table('groups')
                ->whereNull('deleted_at')
                ->whereRaw('LOWER(name) IN (?, ?)', self::MANAGER_NAMES)
                ->whereNotNull('group_template_id')
                ->when(
                    $adminTemplateId !== null,
                    fn ($query) => $query->where('group_template_id', '<>', $adminTemplateId)
                )
                ->count();

            foreach ($managers as $manager) {
                // P6 — gestor sem linha no pai: as flags não podem ser
                // inventadas (herança é o princípio do F2-07 §4.3). Falha
                // fechada com contador.
                $parentRow = DB::table('group_module_permissions')
                    ->where('group_id', $manager->id)
                    ->where('module_id', $parent->id)
                    ->whereNull('deleted_at')
                    ->first();

                if ($parentRow === null) {
                    $counters['managers_skipped_no_parent']++;

                    continue;
                }

                foreach (self::SCOPES as $slug) {
                    $moduleId = (int) $scopeIds[$slug];

                    // R3 — consulta SEM filtro de soft delete: uma concessão
                    // revogada por administrador é uma linha *trashed* e **não**
                    // pode ser ressuscitada (o unique `(group_id, module_id)`
                    // não inclui `deleted_at`, então inserir estouraria).
                    $alreadyExists = DB::table('group_module_permissions')
                        ->where('group_id', $manager->id)
                        ->where('module_id', $moduleId)
                        ->exists();

                    if ($alreadyExists) {
                        continue;
                    }

                    DB::table('group_module_permissions')->insert([
                        // A empresa vem do próprio grupo (cenário 10): a
                        // concessão nunca cruza tenants.
                        'company_id' => $manager->company_id,
                        'group_id' => $manager->id,
                        'module_id' => $moduleId,
                        'can_view' => (bool) $parentRow->can_view,
                        'can_create' => (bool) $parentRow->can_create,
                        'can_update' => (bool) $parentRow->can_update,
                        'can_delete' => (bool) $parentRow->can_delete,
                        // Nenhum ator humano: o valor é a marca de origem que o
                        // produto oferece (§3.2), não uma identidade inventada.
                        'created_by' => null,
                        'updated_by' => null,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    $counters['managers_granted']++;
                }
            }

            // P7 — grupos existem, gestor não: pode ser legítimo (só não
            // gestores), então registra e segue em vez de bloquear o deploy.
            if ($counters['managers_total'] === 0
                && DB::table('groups')->whereNull('deleted_at')->count() > 0) {
                $anomalies[] = 'no_manager_group';
            }

            if ($counters['managers_skipped_no_parent'] > 0) {
                $anomalies[] = 'manager_without_parent_row';
            }

            if ($counters['managers_skipped_foreign_template'] > 0) {
                $anomalies[] = 'manager_foreign_template';
            }
        });

        if ($anomalies !== []) {
            Log::warning('gpros.provision.commercial_navigation_anomaly', [
                'migration' => 'M-B',
                'anomalies' => array_values(array_unique($anomalies)),
            ] + $counters);
        }

        // §4.4 — uma única linha estruturada por migration (DP-SC-07).
        Log::info('gpros.provision.commercial_navigation', [
            'migration' => 'M-B',
            'modules_reactivated' => 0,   // invariante de R6
        ] + $counters);
    }

    /**
     * Reversão NÃO destrutiva — ver
     * docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md §3.3 (R1).
     *
     * - **R1** — nenhum `delete()`: concessões de outros grupos (§3.1/2 e 3)
     *   não são reconstituíveis por este `up()`, que só conhece gestores.
     * - **R5** — `group_template_permissions` da camada 2 não é apagado: a
     *   camada 2 é responsabilidade do seeder, fonte da verdade do template.
     *
     * A reversão funcional é operacional (`is_active = 0` nos dois módulos,
     * §3.4/A2) e a reaplicação deste `up()` é idempotente (R3/R7).
     */
    public function down(): void
    {
        // Intencionalmente vazio (R1/R5).
    }
};
