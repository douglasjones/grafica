<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Cpanel\Models\Plan;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupTemplate;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CpanelGroupTemplateTest extends TestCase
{
    use DatabaseTransactions;

    public function test_superadmin_can_delete_unused_group_template(): void
    {
      [$user, $company] = $this->createUserWithAccess('superadmin');
      $token = $this->login($user, $company);

      $template = GroupTemplate::query()->create([
          'name' => 'Template Teste',
          'slug' => 'template-teste-' . uniqid(),
          'description' => 'Template descartável.',
          'is_active' => true,
      ]);

      $this->withToken($token)
          ->deleteJson('/api/v1/cpanel/group-templates/' . $template->id)
          ->assertOk()
          ->assertJsonPath('message', 'Perfil-modelo excluído com sucesso.');

      $this->assertDatabaseMissing('group_templates', [
          'id' => $template->id,
      ]);
    }

    public function test_superadmin_cannot_delete_group_template_when_it_has_linked_groups(): void
    {
      [$user, $company] = $this->createUserWithAccess('superadmin');
      $token = $this->login($user, $company);

      $template = GroupTemplate::query()->create([
          'name' => 'Template Em Uso',
          'slug' => 'template-em-uso-' . uniqid(),
          'description' => 'Template vinculado.',
          'is_active' => true,
      ]);

      Group::query()->create([
          'company_id' => $company->id,
          'group_template_id' => $template->id,
          'name' => 'Perfil derivado',
          'is_active' => true,
      ]);

      $this->withToken($token)
          ->deleteJson('/api/v1/cpanel/group-templates/' . $template->id)
          ->assertStatus(422)
          ->assertJsonPath('message', 'Não é permitido excluir perfil-modelo que já foi utilizado em perfis de empresas.');
    }

    public function test_group_template_index_informs_when_template_can_be_deleted(): void
    {
      [$user, $company] = $this->createUserWithAccess('superadmin');
      $token = $this->login($user, $company);

      $unusedTemplate = GroupTemplate::query()->create([
          'name' => 'Livre',
          'slug' => 'livre-' . uniqid(),
          'description' => null,
          'is_active' => true,
      ]);

      $usedTemplate = GroupTemplate::query()->create([
          'name' => 'Usado',
          'slug' => 'usado-' . uniqid(),
          'description' => null,
          'is_active' => true,
      ]);

      Group::query()->create([
          'company_id' => $company->id,
          'group_template_id' => $usedTemplate->id,
          'name' => 'Perfil da empresa',
          'is_active' => true,
      ]);

      $response = $this->withToken($token)
          ->getJson('/api/v1/cpanel/group-templates')
          ->assertOk();

      $templates = collect($response->json('data'));
      $unused = $templates->firstWhere('id', $unusedTemplate->id);
      $used = $templates->firstWhere('id', $usedTemplate->id);

      $this->assertSame(0, $unused['linked_groups_count']);
      $this->assertTrue($unused['can_delete']);
      $this->assertSame(1, $used['linked_groups_count']);
      $this->assertFalse($used['can_delete']);
    }

    private function createUserWithAccess(string $accessRole): array
    {
        $company = Company::create([
            'name' => 'Base Company ' . uniqid(),
            'cnpj' => $this->uniqueCnpj(),
            'plan_id' => $this->ensurePlanId(),
            'plan' => 'enterprise',
            'status' => 'active',
            'settings' => [],
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'name' => ucfirst($accessRole) . ' User',
            'email' => $accessRole . '-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => $accessRole,
            'status' => 'active',
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $company->id,
            'role' => $accessRole,
            'is_active' => true,
            'is_default' => true,
        ]);

        return [$user, $company];
    }

    private function login(User $user, Company $company): string
    {
        $response = $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ]);

        $response->assertOk();

        return (string) $response->json('data.token');
    }

    private function uniqueCnpj(): string
    {
        return (string) random_int(10000000000000, 99999999999999);
    }

    private function ensurePlanId(): int
    {
        $existing = Plan::query()->value('id');
        if ($existing) {
            return (int) $existing;
        }

        return (int) Plan::query()->create([
            'name' => 'Plano Teste',
            'slug' => 'plano-teste-' . uniqid(),
            'description' => 'Plano criado para testes.',
            'price' => 0,
            'billing_cycle' => 'monthly',
            'max_users' => 100,
            'max_companies' => 10,
            'max_admins' => 10,
            'is_active' => true,
        ])->id;
    }
}
