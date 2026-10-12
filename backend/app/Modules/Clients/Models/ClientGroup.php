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

class ClientGroup extends Model
{
    use SoftDeletes;
    use BelongsToCompany;
    use TracksUserAudit;

    protected $fillable = [
        'company_id',
        'name',
        'cnpj',
        'segment_id',
        'status',
        'notes',
        'created_by',
        'updated_by',
    ];

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function segment(): BelongsTo
    {
        return $this->belongsTo(ClientSegment::class, 'segment_id');
    }

    public function clients(): HasMany
    {
        return $this->hasMany(Client::class, 'client_group_id');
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
