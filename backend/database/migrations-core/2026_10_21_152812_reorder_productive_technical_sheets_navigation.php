<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-UX-03 §3.2 / DP-01 — `Fichas técnicas` abre o grupo
 * `Recursos produtivos`.
 *
 * A ficha técnica é o **ponto de entrada** do domínio (D-01): o usuário entra
 * pela ficha e, a partir dela, chega às etapas, recursos e materiais. Por isso
 * a funcionalidade passa a ser o primeiro item do agrupador (`order` 1) e os
 * demais filhos são renumerados 1..N **sem lacunas**, preservando a ordem
 * relativa atual entre eles.
 *
 * Escopo e segurança:
 * - aditiva e idempotente: apenas `UPDATE` de `order` em linhas existentes —
 *   rodar duas vezes produz o mesmo estado;
 * - não cria, não remove e não renomeia módulos: quem cria
 *   `productive.technical_sheets` é a BASE-04.B
 *   (`2026_10_21_100600_provision_technical_sheets_navigation.php`);
 * - não toca `group_module_permissions`, `group_templates` nem
 *   `company_module_settings`: nenhuma permissão muda de dono ou de valor;
 * - se o agrupador ou a ficha não existirem (base anterior à 04.B), a
 *   migration não faz nada — nada é "adivinhado".
 *
 * Reversão (DP-01): outra migration restaura a ordem anterior. O `down()`
 * abaixo é o caminho seguro para rollback local: devolve a numeração
 * documentada na BASE-04.B (ficha em 6º) sem excluir nenhuma linha.
 */
return new class extends Migration
{
    private const PARENT_SLUG = 'productive';

    private const HEAD_SLUG = 'productive.technical_sheets';

    /**
     * Ordem documentada na BASE-04.B (`CoreModuleSeeder` + migration 100600).
     *
     * @var array<string, int>
     */
    private const BASELINE_ORDER = [
        'productive.materials' => 1,
        'productive.material_categories' => 2,
        'productive.resources' => 3,
        'productive.processes' => 4,
        'productive.operations' => 5,
        'productive.technical_sheets' => 6,
    ];

    public function up(): void
    {
        $parentId = $this->parentId();

        if ($parentId === null) {
            return;
        }

        $children = DB::table('modules')
            ->where('parent_id', $parentId)
            ->orderBy('order')
            ->orderBy('id')
            ->get(['id', 'slug', 'order']);

        $head = $children->firstWhere('slug', self::HEAD_SLUG);

        if ($head === null) {
            // Base sem a navegação de fichas técnicas: nada a reposicionar.
            return;
        }

        $ordered = [$head];

        foreach ($children as $child) {
            if ((int) $child->id !== (int) $head->id) {
                $ordered[] = $child;
            }
        }

        $position = 1;

        foreach ($ordered as $child) {
            if ((int) $child->order !== $position) {
                DB::table('modules')->where('id', $child->id)->update([
                    'order' => $position,
                    'updated_at' => now(),
                ]);
            }

            $position++;
        }
    }

    public function down(): void
    {
        $parentId = $this->parentId();

        if ($parentId === null) {
            return;
        }

        foreach (self::BASELINE_ORDER as $slug => $order) {
            DB::table('modules')
                ->where('parent_id', $parentId)
                ->where('slug', $slug)
                ->update(['order' => $order, 'updated_at' => now()]);
        }
    }

    private function parentId(): ?int
    {
        $parentId = DB::table('modules')->where('slug', self::PARENT_SLUG)->value('id');

        return $parentId === null ? null : (int) $parentId;
    }
};
