<?php

namespace App\Modules\Settings\Models;

use App\Support\Models\BelongsToCompany;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Model;

class Service extends Model
{
    use BelongsToCompany;
    use TracksUserAudit;

    protected $table = 'services';

    protected $fillable = [
        'company_id',
        'name',
        'description',
        'is_active',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }
}
