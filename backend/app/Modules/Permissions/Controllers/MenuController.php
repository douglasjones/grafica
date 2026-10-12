<?php

namespace App\Modules\Permissions\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Permissions\Services\MenuService;
use Illuminate\Http\Request;

class MenuController extends Controller
{
    public function __construct(
        private MenuService $menuService
    ) {}

    public function index(Request $request)
    {
        $user = $request->user();

        $menu = $this->menuService->getUserMenu($user);

        return response()->json([
            'data' => $menu
        ]);
    }
}
