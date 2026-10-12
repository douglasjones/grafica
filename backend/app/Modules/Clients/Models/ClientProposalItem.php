<?php

namespace App\Modules\Clients\Models;

use App\Modules\Settings\Models\Service;
use App\Support\Models\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClientProposalItem extends Model
{
    use BelongsToCompany;

    protected $fillable = [
        'company_id',
        'proposal_id',
        'service_id',
        'service_name',
        'quantity',
        'unit_value',
        'total_value',
        'notes',
    ];

    protected $casts = [
        'unit_value' => 'decimal:2',
        'total_value' => 'decimal:2',
        'quantity' => 'integer',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function proposal(): BelongsTo
    {
        return $this->belongsTo(ClientProposal::class, 'proposal_id');
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class, 'service_id');
    }
}
