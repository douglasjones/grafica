<?php

namespace App\Modules\Auth\Models;

use App\Modules\Cpanel\Models\Plan;
use App\Modules\Company\Models\CompanyDocument;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Company extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name',
        'cnpj',
        'plan_id',
        'status',
        'razao_social',
        'nome_fantasia',
        'timezone',
        'payroll_start_day',
        'corporate_email',
        'email',
        'telefone',
        'address',
        'endereco',
        'settings',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'settings' => 'array',
            'endereco' => 'array',
            'payroll_start_day' => 'integer',
            'deleted_at' => 'datetime',
        ];
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(CompanyDocument::class);
    }
}
