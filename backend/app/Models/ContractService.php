<?php

namespace App\Models;

use App\Modules\Settings\Models\Role;
use App\Modules\Settings\Models\Service;
use App\Support\Models\BelongsToCompany;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class ContractService extends Model
{
    use BelongsToCompany;
    use SoftDeletes;
    use TracksUserAudit;

    protected $table = 'contract_services';

    protected $fillable = [
        'company_id',
        'contract_id',
        'service_id',
        'service_name',
        'role_id',
        'quantity',
        'unit_value',
        'total_value',
        'service_value',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'unit_value' => 'decimal:2',
            'total_value' => 'decimal:2',
            'service_value' => 'decimal:2',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function contract(): BelongsTo
    {
        return $this->belongsTo(Contract::class, 'contract_id');
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class, 'role_id');
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class, 'service_id');
    }

}
