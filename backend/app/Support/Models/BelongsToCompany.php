<?php

namespace App\Support\Models;

use Illuminate\Database\Eloquent\Builder;

trait BelongsToCompany
{
    public static function bootBelongsToCompany(): void
    {
        static::addGlobalScope('company_context', function (Builder $query) {
            $companyId = (int) request()?->attributes?->get('company_id', app()->bound('company_id') ? app('company_id') : 0);

            if ($companyId > 0) {
                $query->where($query->getModel()->getTable() . '.company_id', $companyId);
            }
        });

        static::creating(function ($model) {
            if (!$model->company_id) {
                $companyId = (int) request()?->attributes?->get('company_id', app()->bound('company_id') ? app('company_id') : 0);
                if ($companyId > 0) {
                    $model->company_id = $companyId;
                }
            }
        });
    }

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->withoutGlobalScope('company_context')
            ->where($this->getTable() . '.company_id', $companyId);
    }
}
