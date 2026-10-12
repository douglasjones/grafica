<?php

namespace App\Modules\Cpanel\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $companyTotals = DB::table('companies')
            ->whereNull('deleted_at')
            ->selectRaw('COUNT(*) as companies')
            ->selectRaw("SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active")
            ->selectRaw("SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) as suspended")
            ->selectRaw("SUM(CASE WHEN status = 'canceled' THEN 1 ELSE 0 END) as canceled")
            ->first();

        $activeUsers = DB::table('users')
            ->whereNull('deleted_at')
            ->where('status', 'active')
            ->count();

        $mrrByPlan = DB::table('plans')
            ->leftJoin('companies', function ($join) {
                $join->on('companies.plan_id', '=', 'plans.id')
                    ->where('companies.status', '=', 'active')
                    ->whereNull('companies.deleted_at');
            })
            ->where('plans.is_active', true)
            ->groupBy('plans.id', 'plans.name', 'plans.price_monthly')
            ->orderBy('plans.id')
            ->get([
                'plans.name as plan',
                DB::raw('COUNT(companies.id) as count'),
                DB::raw('COALESCE(COUNT(companies.id) * plans.price_monthly, 0) as value'),
            ])
            ->map(fn ($row) => [
                'plan' => (string) $row->plan,
                'count' => (int) $row->count,
                'value' => (float) $row->value,
            ])
            ->values();

        return response()->json([
            'totals' => [
                'companies' => (int) ($companyTotals->companies ?? 0),
                'active' => (int) ($companyTotals->active ?? 0),
                'suspended' => (int) ($companyTotals->suspended ?? 0),
                'canceled' => (int) ($companyTotals->canceled ?? 0),
                'users' => (int) $activeUsers,
            ],
            'mrr' => [
                'total' => (float) $mrrByPlan->sum('value'),
                'by_plan' => $mrrByPlan->all(),
            ],
        ]);
    }
}
