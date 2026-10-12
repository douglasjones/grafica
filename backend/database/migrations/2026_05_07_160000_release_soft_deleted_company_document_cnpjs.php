<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('company_documents')
            ->whereNotNull('deleted_at')
            ->orderBy('id')
            ->select(['id', 'cnpj'])
            ->get()
            ->each(function (object $document): void {
                $prefix = substr((string) $document->cnpj, 0, 8);
                $suffix = str_pad((string) (((int) $document->id) % 1000000), 6, '0', STR_PAD_LEFT);

                DB::table('company_documents')
                    ->where('id', $document->id)
                    ->update([
                        'cnpj' => $prefix . $suffix,
                        'updated_at' => now(),
                    ]);
            });
    }

    public function down(): void
    {
    }
};
