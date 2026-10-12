<?php

namespace App\Modules\Diagnostic\Controllers;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Artisan;

class DiagnosticController
{
    public function index()
    {
        $checks = [
            'database' => 'unknown',
            'redis' => 'unknown',
            'queue' => 'unknown',
            'storage' => 'unknown',
        ];

        // DATABASE
        try {
            DB::select('SELECT 1');
            $checks['database'] = 'ok';
        } catch (\Throwable $e) {
            $checks['database'] = 'fail';
        }

        // REDIS
        try {
            Redis::ping();
            $checks['redis'] = 'ok';
        } catch (\Throwable $e) {
            $checks['redis'] = 'fail';
        }

        // QUEUE
        try {
            Queue::size('default');
            $checks['queue'] = 'ok';
        } catch (\Throwable $e) {
            $checks['queue'] = 'fail';
        }

        // STORAGE
        try {
            Storage::put('diagnostic_test.txt', 'ok');
            $exists = Storage::exists('diagnostic_test.txt');
            Storage::delete('diagnostic_test.txt');

            $checks['storage'] = $exists ? 'ok' : 'fail';
        } catch (\Throwable $e) {
            $checks['storage'] = 'fail';
        }

        // MIGRATIONS
        try {
            Artisan::call('migrate:status');
            $output = Artisan::output();

            $total = substr_count($output, 'Ran') + substr_count($output, 'Pending');
            $pending = substr_count($output, 'Pending');
        } catch (\Throwable $e) {
            $total = 0;
            $pending = 0;
        }

        // STATUS
        if ($checks['database'] === 'fail') {
            $status = 'fail';
        } elseif (in_array('fail', $checks)) {
            $status = 'degraded';
        } else {
            $status = 'ok';
        }

        return response()->json([
            'status' => $status,
            'timestamp' => now()->toISOString(),
            'checks' => $checks,
            'migrations' => [
                'total' => $total,
                'pending' => $pending
            ],
            'version' => config('app.gpros_version'),
        ]);
    }
}
