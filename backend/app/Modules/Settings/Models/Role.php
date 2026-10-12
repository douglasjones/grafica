<?php

namespace App\Modules\Settings\Models;

use App\Support\Models\BelongsToCompany;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Role extends Model
{
    use SoftDeletes;
    use BelongsToCompany;
    use TracksUserAudit;

    protected $table = 'roles';

    protected $fillable = [
        'company_id',
        'name',
        'status',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }
}
