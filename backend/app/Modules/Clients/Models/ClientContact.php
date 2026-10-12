<?php

namespace App\Modules\Clients\Models;

use App\Modules\Auth\Models\User;
use App\Support\Models\BelongsToCompany;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class ClientContact extends Model
{
    use SoftDeletes;
    use BelongsToCompany;
    use TracksUserAudit;

    protected $appends = [
        'name',
        'role_label',
        'created_by_name',
        'updated_by_name',
    ];

    protected $fillable = [
        'company_id',
        'client_id',
        'nome',
        'funcao',
        'role',
        'telefone',
        'phone',
        'celular',
        'mobile',
        'whatsapp',
        'is_whatsapp',
        'email',
        'principal',
        'is_main',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'principal' => 'boolean',
            'is_main' => 'boolean',
            'is_whatsapp' => 'boolean',
        ];
    }

    public function getNameAttribute(): string
    {
        return (string) $this->attributes['nome'];
    }

    public function getRoleAttribute($value): ?string
    {
        $funcao = $this->attributes['funcao'] ?? null;

        if (is_string($funcao) && trim($funcao) !== '') {
            return $funcao;
        }

        return $value;
    }

    public function getRoleLabelAttribute(): ?string
    {
        return $this->getRoleAttribute($this->attributes['role'] ?? null);
    }

    public function getCreatedByNameAttribute(): ?string
    {
        return $this->createdByUser?->name;
    }

    public function getUpdatedByNameAttribute(): ?string
    {
        return $this->updatedByUser?->name;
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class, 'client_id');
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updatedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
