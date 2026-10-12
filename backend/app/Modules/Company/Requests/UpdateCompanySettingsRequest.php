<?php

namespace App\Modules\Company\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCompanySettingsRequest extends FormRequest
{
    private const PAYROLL_PERIODS = [
        'mes_padrao',
        'meio_15',
        'meio_20',
        'meio_25',
    ];

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'max_late_minutes' => ['required', 'integer', 'min:5', 'max:120'],
            'payroll_period' => ['required', 'string', 'in:' . implode(',', self::PAYROLL_PERIODS)],
        ];
    }
}
