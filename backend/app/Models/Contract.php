<?php

namespace App\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\Clients\Models\Client;
use App\Modules\Clients\Models\ClientProposal;
use App\Modules\Company\Models\CompanyDocument;
use App\Support\Models\BelongsToCompany;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Contract extends Model
{
    use BelongsToCompany;
    use SoftDeletes;
    use TracksUserAudit;

    protected $table = 'contracts';

    protected $fillable = [
        'company_id',
        'client_id',
        'source_proposal_id',
        'linked_company_id',
        'responsible_company_document_id',
        'contract_type',
        'contract_category',
        'parent_contract_id',
        'code_or_identifier',
        'contract_name',
        'client_name',
        'status',
        'start_date',
        'end_date',
        'closed_at',
        'closing_notes',
        'term_months',
        'monthly_value',
        'contract_total_value',
        'application_gpros_ponto',
        'application_gpros_rh_digital',
        'application_gpros_tag_service',
        'includes_materials_equipment_inputs',
        'materials_equipment_inputs_notes',
        'general_notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'end_date' => 'date',
            'closed_at' => 'date',
            'term_months' => 'integer',
            'monthly_value' => 'decimal:2',
            'contract_total_value' => 'decimal:2',
            'application_gpros_ponto' => 'boolean',
            'application_gpros_rh_digital' => 'boolean',
            'application_gpros_tag_service' => 'boolean',
            'includes_materials_equipment_inputs' => 'boolean',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    /**
     * Normaliza o status para a taxonomia única do cadastro de contrato
     * (em_implantacao, paused, active, ended).
     *
     * O fluxo legado gravava valores em maiúsculas (ACTIVE, ENDED, CANCELLED),
     * o que fazia cadastro e listagem exibirem estados divergentes.
     */
    protected function status(): Attribute
    {
        return Attribute::make(
            get: fn (mixed $value) => is_string($value) && $value !== '' ? strtolower($value) : $value,
            set: fn (mixed $value) => ($value === null || trim((string) $value) === '')
                ? 'active'
                : strtolower(trim((string) $value)),
        );
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class, 'client_id');
    }

    public function sourceProposal(): BelongsTo
    {
        return $this->belongsTo(ClientProposal::class, 'source_proposal_id');
    }

    public function linkedCompany(): BelongsTo
    {
        return $this->belongsTo(Company::class, 'linked_company_id');
    }

    public function responsibleCompanyDocument(): BelongsTo
    {
        return $this->belongsTo(CompanyDocument::class, 'responsible_company_document_id');
    }

    public function parentContract(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_contract_id');
    }

    public function childContracts(): HasMany
    {
        return $this->hasMany(self::class, 'parent_contract_id');
    }

    public function services(): HasMany
    {
        return $this->hasMany(ContractService::class, 'contract_id');
    }
}
