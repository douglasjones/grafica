<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    private const DEFAULT_ADMIN_ID = 1;
    private const DEFAULT_ADMIN_EMAIL = 'admin@teste.com.br';
    private const DEFAULT_ADMIN_PASSWORD = '123456';

    public function run()
    {
        // Nao deletar a tabela inteira.
        // Garantir um admin padrao sem sobrescrever a senha em todo reseed.
        $user = DB::table('users')
            ->where('id', self::DEFAULT_ADMIN_ID)
            ->orWhereIn('email', [
                self::DEFAULT_ADMIN_EMAIL,
                'admin@gpros.com',
                'admin@test.com',
            ])
            ->orderByRaw('id = ? desc', [self::DEFAULT_ADMIN_ID])
            ->first();

        if (!$user) {
            DB::table('users')->insert([
                'id' => self::DEFAULT_ADMIN_ID,
                'name' => 'Admin',
                'email' => self::DEFAULT_ADMIN_EMAIL,
                'password' => Hash::make(self::DEFAULT_ADMIN_PASSWORD),
                'role' => 'admin',
                'company_id' => 1,
                'group_id' => 1,
                'status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        } else {
            $updateData = [
                'name' => 'Admin',
                'email' => self::DEFAULT_ADMIN_EMAIL,
                'company_id' => 1,
                'group_id' => 1,
                'role' => 'admin',
                'status' => 'active',
                'updated_at' => now(),
            ];

            if (empty($user->password)) {
                $updateData['password'] = Hash::make(self::DEFAULT_ADMIN_PASSWORD);
            }

            DB::table('users')
                ->where('id', $user->id)
                ->update($updateData);
        }
    }
}
