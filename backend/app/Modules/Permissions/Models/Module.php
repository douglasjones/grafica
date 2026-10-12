<?php

namespace App\Modules\Permissions\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Module extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'route',
        'icon',
        'order',
        'parent_id',
        'level',
        'is_permissionable',
        'role_required',
        'is_active'
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'order' => 'integer',
            'level' => 'integer',
            'is_permissionable' => 'boolean',
        ];
    }

    public function permissions(): HasMany
    {
        return $this->hasMany(GroupModulePermission::class);
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id')->orderBy('order')->orderBy('name');
    }

    public function templatePermissions(): HasMany
    {
        return $this->hasMany(GroupTemplatePermission::class);
    }
}
