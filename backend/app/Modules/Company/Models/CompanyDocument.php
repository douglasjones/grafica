<?php

namespace App\Modules\Company\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Validation\ValidationException;
use App\Modules\Auth\Models\Company;

class CompanyDocument extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'company_id',
        'cnpj',
        'razao_social',
        'nome_fantasia',
        'inscricao_estadual',
        'inscricao_municipal',
        'endereco_completo',
        'telefone',
        'email',
        'is_main',
        'status',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'endereco_completo' => 'array',
            'is_main' => 'boolean',
            'deleted_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (CompanyDocument $document) {
            if (!$document->is_main) {
                return;
            }

            $existsAnotherMain = static::query()
                ->where('company_id', $document->company_id)
                ->where('is_main', true)
                ->whereNull('deleted_at')
                ->when($document->exists, fn (Builder $query) => $query->where('id', '!=', $document->id))
                ->exists();

            if ($existsAnotherMain) {
                throw ValidationException::withMessages([
                    'is_main' => ['A empresa já possui um CNPJ principal.'],
                ]);
            }
        });
    }

    public function scopeCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('company_id', $companyId);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }
}
