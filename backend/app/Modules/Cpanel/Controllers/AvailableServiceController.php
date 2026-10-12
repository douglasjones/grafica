<?php

namespace App\Modules\Cpanel\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class AvailableServiceController extends Controller
{
    public function index(): JsonResponse
    {
        $services = DB::table('available_services')
            ->where('is_active', true)
            ->orderBy('name')
            ->get([
                'id',
                'name',
                'is_required',
            ])
            ->map(fn ($service) => [
                'id' => (int) $service->id,
                'name' => (string) $service->name,
                'is_default' => (bool) $service->is_required,
            ])
            ->values();

        return response()->json($services);
    }
}
