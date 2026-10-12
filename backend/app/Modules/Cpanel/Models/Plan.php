<?php

namespace App\Modules\Cpanel\Models;

use App\Modules\Auth\Models\Company;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Plan extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'description',
        'max_users',
        'max_employees',
        'price_monthly',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'max_users' => 'integer',
            'max_employees' => 'integer',
            'price_monthly' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function companies(): HasMany
    {
        return $this->hasMany(Company::class);
    }
}
