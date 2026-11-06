<?php

namespace App\Modules\Permissions\Support;

use App\Modules\Permissions\Models\Module;
use Illuminate\Support\Collection;

/**
 * Projeção canônica de um módulo no formato da **matriz de permissões**
 * (GRAF-COM-B1-F3-SC-R15-FIX01).
 *
 * Antes desta correção a projeção existia apenas, duplicada, em
 * `GroupTemplateController` (Perfis-modelo do Cpanel), e o
 * `GET /api/v1/modules` devolvia o model cru do Eloquent — sem `permissions` e
 * sem `is_overridden`. A tela de criação de Perfis lê
 * `module.permissions.can_view`, então a resposta estourava com `TypeError`, a
 * matriz nascia vazia e o `POST /groups` levava só os módulos tocados à mão
 * (defeito **D-R15-01**: 1 de 24 módulos).
 *
 * Agora a projeção é única e usada por todo contrato que devolve o **catálogo
 * sem concessões** (criação de Perfis e Perfis-modelo do Cpanel), garantindo que
 * backend e editor falem o mesmo formato.
 *
 * Semântica: o catálogo é neutro — os quatro flags nascem `false` e
 * `is_overridden` é `false` ("nada concedido, nada sobrescrito"). A concessão de
 * um perfil é lida em `GET /groups/{id}/permissions`
 * (`PermissionService::permissionMatrixForGroup`), que preenche os mesmos campos
 * com o estado real.
 */
final class PermissionMatrixModulePresenter
{
    /**
     * Um módulo no formato da matriz de permissões.
     *
     * @return array<string, mixed>
     */
    public static function present(Module $module): array
    {
        return [
            'id' => $module->id,
            'name' => $module->name,
            'slug' => $module->slug,
            'parent_id' => $module->parent_id,
            'level' => $module->level,
            'is_permissionable' => $module->is_permissionable,
            'permissions' => [
                'can_view' => false,
                'can_create' => false,
                'can_update' => false,
                'can_delete' => false,
            ],
            'is_overridden' => false,
        ];
    }

    /**
     * Projeta a coleção inteira preservando a ordem recebida (nível → ordem →
     * nome, decidida em `PermissionService::permissionMatrixModules`).
     *
     * @param  Collection<int, Module>  $modules
     * @return array<int, array<string, mixed>>
     */
    public static function collection(Collection $modules): array
    {
        return $modules
            ->map(fn (Module $module): array => self::present($module))
            ->values()
            ->all();
    }
}
