<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->string('timezone')->nullable()->after('status');
            $table->unsignedTinyInteger('payroll_start_day')->nullable()->after('timezone');
            $table->string('corporate_email')->nullable()->after('payroll_start_day');
            $table->string('address')->nullable()->after('corporate_email');
        });

        DB::table('companies')
            ->select(['id', 'settings'])
            ->orderBy('id')
            ->chunkById(100, function ($companies): void {
                foreach ($companies as $company) {
                    $settings = json_decode($company->settings ?? '[]', true);

                    if (!is_array($settings)) {
                        $settings = [];
                    }

                    DB::table('companies')
                        ->where('id', $company->id)
                        ->update([
                            'timezone' => $settings['timezone'] ?? null,
                            'payroll_start_day' => $settings['payroll_start_day'] ?? null,
                            'corporate_email' => $settings['corporate_email']
                                ?? $settings['company_email']
                                ?? $settings['email_corporativo']
                                ?? null,
                            'address' => $settings['address']
                                ?? $settings['company_address']
                                ?? $settings['endereco']
                                ?? null,
                        ]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->dropColumn([
                'timezone',
                'payroll_start_day',
                'corporate_email',
                'address',
            ]);
        });
    }
};
