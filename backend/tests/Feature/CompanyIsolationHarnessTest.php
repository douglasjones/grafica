<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Tests\Support\VerifiesCompanyIsolation;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B0 §B0.3 — autoteste do mecanismo de isolamento multiempresa.
 *
 * O objetivo não é revalidar o módulo de clientes (já coberto por
 * `CustomerCrudTest`), e sim provar que o mecanismo reutilizável
 * (`Tests\Support\VerifiesCompanyIsolation`) é capaz de demonstrar as quatro
 * invariantes da §B0.3 sobre um contrato real, com dois atores de empresas
 * diferentes autenticados por login de verdade.
 *
 * Se qualquer invariante for violada, este teste falha — é o que garante que o
 * mecanismo não é decorativo para os módulos B1+.
 */
class CompanyIsolationHarnessTest extends TestCase
{
    use DatabaseTransactions;
    use VerifiesCompanyIsolation;

    public function test_harness_proves_the_four_multi_company_invariants(): void
    {
        $abilities = ['view' => true, 'create' => true, 'update' => true];
        $empresaA = $this->createIsolationActor('Gráfica A', ['commercial.customers' => $abilities]);
        $empresaB = $this->createIsolationActor('Gráfica B', ['commercial.customers' => $abilities]);

        $clienteA = $this->createCustomer($empresaA['token'], '11222333000181', 'Cliente da Gráfica A');
        $clienteB = $this->createCustomer($empresaB['token'], '19131243000197', 'Cliente da Gráfica B');

        // Invariante 1 — cada empresa lê o próprio registro.
        $this->assertOwnRecordIsAccessible($empresaA['token'], '/api/v1/customers/' . $clienteA, $clienteA);
        $this->assertOwnRecordIsAccessible($empresaB['token'], '/api/v1/customers/' . $clienteB, $clienteB);

        // Invariantes 2 e 3 — o registro da outra empresa responde 404.
        $this->assertForeignRecordIsNotAccessible($empresaA['token'], '/api/v1/customers/' . $clienteB);
        $this->assertForeignRecordIsNotAccessible($empresaB['token'], '/api/v1/customers/' . $clienteA);

        // Invariante 2 — a listagem é escopada pela empresa do token.
        $this->assertIndexIsScopedToOwnCompany($empresaA['token'], '/api/v1/customers', 1, [$clienteB]);
        $this->assertIndexIsScopedToOwnCompany($empresaB['token'], '/api/v1/customers', 1, [$clienteA]);

        // Invariante 4 (leitura) — `company_id` do cliente não amplia o escopo.
        $this->assertClientCompanyIdIsNotAuthoritative(
            $empresaA['token'],
            '/api/v1/customers',
            '/api/v1/customers/' . $clienteB,
            (int) $empresaB['company']->id,
            1
        );

        // Invariante 4 (escrita) — `company_id` alheio não define a empresa gravada.
        $criadoComCompanyIdAlheio = $this->assertStoreIgnoresClientCompanyId(
            $empresaA['token'],
            '/api/v1/customers',
            $this->customerPayload('60746948000112', 'Cliente criado com company_id alheio'),
            'customers',
            (int) $empresaA['company']->id,
            (int) $empresaB['company']->id
        );

        $this->assertSame(
            0,
            DB::table('customers')
                ->where('id', $criadoComCompanyIdAlheio)
                ->where('company_id', $empresaB['company']->id)
                ->count(),
            'Nenhum registro pode ser gravado na empresa informada pelo cliente.'
        );

        $this->assertSame(
            2,
            DB::table('customers')->where('company_id', $empresaA['company']->id)->count()
        );
        $this->assertSame(
            1,
            DB::table('customers')->where('company_id', $empresaB['company']->id)->count()
        );
    }

    private function createCustomer(string $token, string $document, string $name): int
    {
        return (int) $this->asIsolationActor($token)
            ->postJson('/api/v1/customers', $this->customerPayload($document, $name))
            ->assertCreated()
            ->json('data.id');
    }

    /**
     * Payload mínimo válido do contrato de clientes (SPEC GRAF-COM-01 §4) —
     * usado apenas como contrato concreto para exercitar o mecanismo.
     */
    private function customerPayload(string $document, string $name): array
    {
        return [
            'person_type' => 'pj',
            'name' => $name,
            'trade_name' => $name . ' Fantasia',
            'document' => $document,
            'email' => 'cliente-' . uniqid() . '@example.com',
            'phone' => '11987654321',
            'status' => 'active',
            'notes' => 'Fixture do mecanismo de isolamento — GRAF-COM-B0 §B0.3.',
        ];
    }
}
