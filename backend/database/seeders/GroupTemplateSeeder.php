<?php

namespace Database\Seeders;

use App\Modules\Permissions\Models\GroupTemplate;
use App\Modules\Permissions\Models\GroupTemplatePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Database\Seeder;

class GroupTemplateSeeder extends Seeder
{
    /**
     * Templates de perfil do núcleo, na ordem de criação.
     *
     * `permissions = 'all'` significa "todas as funcionalidades ativas e
     * permissionáveis, exceto as exclusivas do Cpainel".
     *
     * @var array<int, array{name: string, slug: string, description: string, permissions: string|array<string, array<string, bool>>}>
     */
    private const TEMPLATES = [
        [
            'name' => 'Admin',
            'slug' => 'admin',
            'description' => 'Acesso administrativo completo para a empresa.',
            'permissions' => 'all',
        ],
        [
            'name' => 'Colaborador',
            'slug' => 'colaborador',
            'description' => 'Perfil base sem acesso administrativo.',
            'permissions' => [],
        ],
    ];

    /**
     * Catálogo declarado — usado pelo planejamento do `--dry-run`
     * (`App\Support\Provisioning\InstanceCatalogProvisioner`).
     *
     * @return array<int, array<string, mixed>>
     */
    public static function catalog(): array
    {
        return self::TEMPLATES;
    }

    /**
     * Provisionamento **insert-only** (G-2 / ERR-01 §3 `I-1`…`I-3`):
     *
     * - template ausente é criado; template existente não é reescrito nem
     *   reativado;
     * - permissão de template ausente é criada com acesso completo; permissão
     *   existente **não** é reescrita (revogação feita na operação prevalece);
     * - **nada** é apagado.
     *
     * Antes desta correção o seeder apagava todas as permissões do template
     * (`... ->delete()`) e recriava, o que desfazia ajustes feitos na operação.
     */
    public function run(): void
    {
        foreach (self::TEMPLATES as $templateData) {
            $template = GroupTemplate::query()->firstOrCreate(
                ['slug' => $templateData['slug']],
                [
                    'name' => $templateData['name'],
                    'description' => $templateData['description'],
                    'is_active' => true,
                ]
            );

            $permissions = $templateData['permissions'];
            if ($permissions === 'all') {
                // O Cpainel é exclusivo do papel superadmin: nunca é concedido por
                // template de perfil de empresa.
                $permissions = $this->fullAccess(
                    Module::query()
                        ->where('is_active', true)
                        ->where('is_permissionable', true)
                        ->whereNotIn('slug', CoreProvisionSeeder::CPANEL_SLUGS)
                        ->pluck('slug')
                        ->all()
                );
            }

            foreach ($permissions as $slug => $flags) {
                $moduleId = Module::query()->where('slug', $slug)->value('id');
                if (!$moduleId) {
                    continue;
                }

                GroupTemplatePermission::query()->firstOrCreate(
                    [
                        'group_template_id' => $template->id,
                        'module_id' => $moduleId,
                    ],
                    $flags
                );
            }
        }
    }

    private function fullAccess(array $slugs): array
    {
        $result = [];
        foreach ($slugs as $slug) {
            $result[$slug] = [
                'can_view' => true,
                'can_create' => true,
                'can_update' => true,
                'can_delete' => true,
            ];
        }

        return $result;
    }
}
