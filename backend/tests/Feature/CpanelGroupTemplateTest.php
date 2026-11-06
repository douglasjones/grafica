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

    /**
     * Regressão da extração do presenter (GRAF-COM-B1-F3-SC-R15-FIX01): os dois
     * contratos de Perfis-modelo do Cpanel continuam devolvendo exatamente a
     * mesma projeção da matriz — agora compartilhada com `GET /api/v1/modules`.
     *
     * O Cpanel é o único consumidor do catálogo **global** (sem recorte por
     * empresa); se a projeção compartilhada mudasse de formato, a tela de
     * Perfis-modelo perderia os flags e o editor estouraria do mesmo jeito.
     */
    public function test_group_template_contract_keeps_the_permission_matrix_projection(): void
    {
      [$user, $company] = $this->createUserWithAccess('superadmin');
      $token = $this->login($user, $company);

      $template = GroupTemplate::query()->create([
          'name' => 'Template Matriz',
          'slug' => 'template-matriz-' . uniqid(),
          'description' => 'Template para o contrato da matriz.',
          'is_active' => true,
      ]);

      $catalog = collect(
          $this->withToken($token)
              ->getJson('/api/v1/cpanel/group-templates/modules')
              ->assertOk()
              ->json('data')
      );

      $this->assertNotEmpty($catalog, 'O catálogo global do Cpanel não pode vir vazio.');

      foreach ($catalog as $module) {
          foreach (['id', 'name', 'slug', 'parent_id', 'level', 'is_permissionable', 'permissions', 'is_overridden'] as $key) {
              $this->assertArrayHasKey($key, $module, 'Módulo ' . ($module['slug'] ?? '?') . ' sem a chave ' . $key . '.');
          }

          $this->assertFalse($module['is_overridden']);

          foreach (['can_view', 'can_create', 'can_update', 'can_delete'] as $flag) {
              $this->assertArrayHasKey($flag, $module['permissions']);
              $this->assertFalse($module['permissions'][$flag]);
          }
      }

      $detail = $this->withToken($token)
          ->getJson('/api/v1/cpanel/group-templates/' . $template->id)
          ->assertOk()
          ->assertJsonStructure(['data' => ['modules', 'permissions']])
          ->json('data');

      $detailModules = collect($detail['modules']);

      $this->assertSame(
          $catalog->pluck('id')->all(),
          $detailModules->pluck('id')->all(),
          'O detalhe do perfil-modelo deve projetar o mesmo catálogo, na mesma ordem.'
      );

      $this->assertSame($catalog->count(), $detailModules->where('is_overridden', false)->count());
    }

    private function createUserWithAccess(string $accessRole): array
    {
        $company = Company::create([
            'name' => 'Base Company ' . uniqid(),
            'cnpj' => $this->uniqueCnpj(),
            'plan_id' => $this->ensurePlanId(),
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
