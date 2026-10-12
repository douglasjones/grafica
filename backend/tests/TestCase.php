<?php

namespace Tests;

use App\Modules\Cpanel\Models\Plan;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /**
     * Resolve (ou cria) o plano referenciado pela FK companies.plan_id.
     *
     * Substitui o antigo fixture textual 'plan' removido na M3.1, preservando
     * o nome do plano esperado pelas asserções legadas (ex.: 'basic').
     */
    protected function planId(string $name = 'basic'): int
    {
        $plan = Plan::query()->firstOrCreate(
            ['slug' => $name],
            [
                'name' => $name,
                'description' => 'Plano de teste: ' . $name,
                'max_users' => null,
                'max_employees' => null,
                'price_monthly' => 0,
                'is_active' => true,
            ]
        );

        return (int) $plan->id;
    }
}
