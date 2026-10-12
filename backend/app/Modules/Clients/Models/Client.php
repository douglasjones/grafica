<?php

namespace App\Modules\Clients\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Support\Models\BelongsToCompany;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Client extends Model
{
    use SoftDeletes;
    use BelongsToCompany;
    use TracksUserAudit;

    protected $appends = [
        'registration_type',
    ];

    protected $fillable = [
        'company_id',
        'client_group_id',
        'segment_id',
        'registration_type',
        'name',
        'cnpj',
        'razao_social',
        'nome_fantasia',
        'inscricao_estadual',
        'inscricao_municipal',
        'status',
        'zip_code',
        'street',
        'number',
        'complement',
        'district',
        'city',
        'state',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function segment(): BelongsTo
    {
        return $this->belongsTo(ClientSegment::class, 'segment_id');
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(ClientGroup::class, 'client_group_id');
    }

    public function contacts(): HasMany
    {
        return $this->hasMany(ClientContact::class, 'client_id');
    }

    public function proposals(): HasMany
    {
        return $this->hasMany(ClientProposal::class, 'client_id');
    }

    public function occurrences(): HasMany
    {
        return $this->hasMany(ClientOccurrence::class, 'client_id');
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updatedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function getRegistrationTypeAttribute($value): string
    {
        if (is_string($value) && $value !== '') {
            return $value;
        }

        return !empty($this->attributes['client_group_id']) ? 'group' : 'simple';
    }

}
