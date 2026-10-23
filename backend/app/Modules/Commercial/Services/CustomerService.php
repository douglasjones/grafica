<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\Customer;
use App\Modules\Commercial\Models\CustomerAddress;
use App\Modules\Commercial\Models\CustomerContact;
use App\Services\Audit\AuditLogService;
use App\Support\Documents\BrazilianDocument;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-COM-01 §3/§4 — regras do Núcleo Comercial para clientes.
 *
 * Princípios aplicados:
 * - TODO acesso é escopado por `company_id` (§6): nenhuma consulta por `id`
 *   isolado, o que impede leitura/escrita cruzada entre empresas;
 * - cliente + endereço + contatos são gravados em UMA transação;
 * - nenhuma exclusão física de cliente pela aplicação (apenas `status`);
 * - toda mutação é auditada (`audit_log`) com estado anterior e posterior;
 * - CPF/CNPJ é validado novamente aqui (defesa em profundidade) e é único por
 *   empresa, nunca global.
 */
class CustomerService
{
    public function __construct(private readonly AuditLogService $auditLogService)
    {
    }

    /**
     * Listagem paginada no servidor (§4).
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $companyId, array $filters): LengthAwarePaginator
    {
        $query = Customer::query()
            ->forCompany($companyId)
            ->withCount('contacts')
            ->with('primaryAddress');

        $this->applySearch($query, $filters['search'] ?? null);

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['person_type'])) {
            $query->where('person_type', $filters['person_type']);
        }

        $sort = (string) ($filters['sort'] ?? 'name');
        $direction = (string) ($filters['direction'] ?? 'asc');
        $perPage = (int) ($filters['per_page'] ?? 10);

        return $query
            ->orderBy($sort, $direction)
            ->orderBy('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function find(int $companyId, int $id): Customer
    {
        $customer = Customer::query()
            ->forCompany($companyId)
            ->with(['primaryAddress', 'contacts'])
            ->find($id);

        if (!$customer) {
            abort(404, 'Cliente não encontrado.');
        }

        return $customer->loadCount('contacts');
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(int $companyId, array $data, ?int $userId, Request $request): Customer
    {
        $document = BrazilianDocument::digits((string) $data['document']);

        return DB::transaction(function () use ($companyId, $data, $document, $userId, $request) {
            $this->assertValidDocument((string) $data['person_type'], $document);
            $this->assertUniqueDocument($companyId, $document);

            try {
                $customer = Customer::create([
                    'company_id' => $companyId,
                    'person_type' => $data['person_type'],
                    'name' => $data['name'],
                    'trade_name' => $data['person_type'] === Customer::PERSON_TYPE_PF ? null : ($data['trade_name'] ?? null),
                    'document' => $document,
                    'email' => $data['email'],
                    'phone' => BrazilianDocument::digits((string) $data['phone']),
                    'status' => $data['status'] ?? Customer::STATUS_ACTIVE,
                    'notes' => $data['notes'] ?? null,
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateDocument($exception);
                throw $exception;
            }

            $this->syncAddress($customer, $data['address'] ?? null);
            $this->syncContacts($customer, $data['contacts'] ?? []);

            $customer = $this->reload($customer);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'customer.created',
                $request,
                'customer',
                $customer->id,
                null,
                $this->auditPayload($customer)
            );

            return $customer;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(int $companyId, int $id, array $data, ?int $userId, Request $request): Customer
    {
        $document = BrazilianDocument::digits((string) $data['document']);

        return DB::transaction(function () use ($companyId, $id, $data, $document, $userId, $request) {
            $customer = $this->find($companyId, $id);
            $before = $this->auditPayload($customer);

            $this->assertValidDocument((string) $data['person_type'], $document);
            $this->assertUniqueDocument($companyId, $document, $customer->id);

            try {
                $customer->fill([
                    'person_type' => $data['person_type'],
                    'name' => $data['name'],
                    'trade_name' => $data['person_type'] === Customer::PERSON_TYPE_PF ? null : ($data['trade_name'] ?? null),
                    'document' => $document,
                    'email' => $data['email'],
                    'phone' => BrazilianDocument::digits((string) $data['phone']),
                    'status' => $data['status'] ?? $customer->status,
                    'notes' => $data['notes'] ?? null,
                    'updated_by' => $userId,
                ])->save();
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateDocument($exception);
                throw $exception;
            }

            if (array_key_exists('address', $data)) {
                $this->syncAddress($customer, $data['address']);
            }

            if (array_key_exists('contacts', $data)) {
                $this->syncContacts($customer, $data['contacts'] ?? []);
            }

            $customer = $this->reload($customer);
            $after = $this->auditPayload($customer);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'customer.updated',
                $request,
                'customer',
                $customer->id,
                $before,
                $after
            );

            return $customer;
        });
    }

    /**
     * Ativação/inativação sem exclusão de dados (§3.3).
     */
    public function updateStatus(int $companyId, int $id, string $status, ?int $userId, Request $request): Customer
    {
        return DB::transaction(function () use ($companyId, $id, $status, $userId, $request) {
            $customer = $this->find($companyId, $id);
            $previousStatus = $customer->status;

            if ($previousStatus !== $status) {
                $customer->fill([
                    'status' => $status,
                    'updated_by' => $userId,
                ])->save();

                $this->auditLogService->log(
                    $userId,
                    $companyId,
                    'customer.status_changed',
                    $request,
                    'customer',
                    $customer->id,
                    ['status' => $previousStatus],
                    ['status' => $customer->status]
                );
            }

            return $this->reload($customer);
        });
    }

    private function reload(Customer $customer): Customer
    {
        $customer->refresh();

        return $customer->load(['primaryAddress', 'contacts'])->loadCount('contacts');
    }

    private function applySearch(Builder $query, ?string $term): void
    {
        $term = trim((string) $term);

        if ($term === '') {
            return;
        }

        $like = '%' . addcslashes($term, '%_\\') . '%';
        $digits = BrazilianDocument::digits($term);

        $query->where(function (Builder $inner) use ($like, $digits) {
            $inner->where('name', 'like', $like)
                ->orWhere('trade_name', 'like', $like)
                ->orWhere('email', 'like', $like);

            if ($digits !== '') {
                $inner->orWhere('document', 'like', '%' . $digits . '%');
            }
        });
    }

    private function assertValidDocument(string $personType, string $document): void
    {
        if (!BrazilianDocument::isValidFor($personType, $document)) {
            throw ValidationException::withMessages([
                'document' => ['CPF/CNPJ inválido para o tipo de pessoa informado.'],
            ]);
        }
    }

    private function assertUniqueDocument(int $companyId, string $document, ?int $ignoreId = null): void
    {
        $exists = Customer::withTrashed()
            ->forCompany($companyId)
            ->where('document', $document)
            ->when($ignoreId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'document' => ['Já existe um cliente com este CPF/CNPJ nesta empresa.'],
            ]);
        }
    }

    private function throwFriendlyDuplicateDocument(QueryException $exception): void
    {
        if (str_contains($exception->getMessage(), 'customers_company_document_unique') || $exception->getCode() === '23000') {
            throw ValidationException::withMessages([
                'document' => ['Já existe um cliente com este CPF/CNPJ nesta empresa.'],
            ]);
        }
    }

    /**
     * Mantém exatamente UM endereço principal. Endereço vazio remove o vínculo
     * (exclusão lógica), nunca o cliente.
     *
     * @param  array<string, mixed>|null  $address
     */
    private function syncAddress(Customer $customer, ?array $address): void
    {
        $existing = CustomerAddress::query()
            ->forCompany((int) $customer->company_id)
            ->where('customer_id', $customer->id)
            ->where('is_primary', true)
            ->first();

        if ($address === null || $this->addressIsEmpty($address)) {
            $existing?->delete();

            return;
        }

        $payload = [
            'company_id' => (int) $customer->company_id,
            'customer_id' => $customer->id,
            'zip_code' => BrazilianDocument::digits((string) ($address['zip_code'] ?? '')),
            'street' => trim((string) ($address['street'] ?? '')),
            'number' => trim((string) ($address['number'] ?? '')),
            'complement' => trim((string) ($address['complement'] ?? '')) ?: null,
            'district' => trim((string) ($address['district'] ?? '')),
            'city' => trim((string) ($address['city'] ?? '')),
            'state' => mb_strtoupper(trim((string) ($address['state'] ?? ''))),
            'is_primary' => true,
        ];

        if ($existing) {
            $existing->fill($payload)->save();

            return;
        }

        CustomerAddress::create($payload);
    }

    /**
     * @param  array<string, mixed>  $address
     */
    private function addressIsEmpty(array $address): bool
    {
        foreach (['zip_code', 'street', 'number', 'complement', 'district', 'city', 'state'] as $field) {
            if (trim((string) ($address[$field] ?? '')) !== '') {
                return false;
            }
        }

        return true;
    }

    /**
     * Sincroniza a lista de contatos do cliente: atualiza os existentes
     * (resolvidos por `id` DENTRO do cliente/empresa), cria os novos e inativa
     * (soft delete) os que deixaram de vir no payload.
     *
     * @param  array<int, array<string, mixed>>  $contacts
     */
    private function syncContacts(Customer $customer, array $contacts): void
    {
        $contacts = array_values($contacts);

        $this->assertSinglePrimaryContact($contacts);

        $existing = CustomerContact::query()
            ->forCompany((int) $customer->company_id)
            ->where('customer_id', $customer->id)
            ->get()
            ->keyBy('id');

        $keptIds = [];

        foreach ($contacts as $index => $contactData) {
            $contactId = isset($contactData['id']) ? (int) $contactData['id'] : null;

            if ($contactId !== null) {
                /** @var CustomerContact|null $contact */
                $contact = $existing->get($contactId);

                if (!$contact) {
                    throw ValidationException::withMessages([
                        "contacts.{$index}.id" => ['Contato não pertence a este cliente.'],
                    ]);
                }
            } else {
                $contact = new CustomerContact([
                    'company_id' => (int) $customer->company_id,
                    'customer_id' => $customer->id,
                ]);
            }

            $contact->fill([
                'name' => trim((string) ($contactData['name'] ?? '')),
                'role' => trim((string) ($contactData['role'] ?? '')) ?: null,
                'email' => mb_strtolower(trim((string) ($contactData['email'] ?? ''))),
                'phone' => BrazilianDocument::digits((string) ($contactData['phone'] ?? '')),
                'is_primary' => (bool) ($contactData['is_primary'] ?? false),
            ])->save();

            $keptIds[] = $contact->id;
        }

        CustomerContact::query()
            ->forCompany((int) $customer->company_id)
            ->where('customer_id', $customer->id)
            ->when($keptIds !== [], fn (Builder $query) => $query->whereNotIn('id', $keptIds))
            ->get()
            ->each(fn (CustomerContact $contact) => $contact->delete());
    }

    /**
     * @param  array<int, array<string, mixed>>  $contacts
     */
    private function assertSinglePrimaryContact(array $contacts): void
    {
        $primaryCount = count(array_filter(
            $contacts,
            static fn ($contact) => (bool) ($contact['is_primary'] ?? false)
        ));

        if ($primaryCount > 1) {
            throw ValidationException::withMessages([
                'contacts' => ['Apenas um contato pode ser marcado como principal.'],
            ]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function auditPayload(Customer $customer): array
    {
        $address = $customer->primaryAddress;

        return [
            'id' => $customer->id,
            'person_type' => $customer->person_type,
            'name' => $customer->name,
            'trade_name' => $customer->trade_name,
            'document' => BrazilianDocument::format((string) $customer->document, (string) $customer->person_type),
            'email' => $customer->email,
            'phone' => $customer->phone,
            'status' => $customer->status,
            'notes' => $customer->notes,
            'address' => $address ? [
                'zip_code' => $address->zip_code,
                'street' => $address->street,
                'number' => $address->number,
                'complement' => $address->complement,
                'district' => $address->district,
                'city' => $address->city,
                'state' => $address->state,
            ] : null,
            'contacts' => $customer->contacts
                ->map(fn (CustomerContact $contact) => [
                    'id' => $contact->id,
                    'name' => $contact->name,
                    'role' => $contact->role,
                    'email' => $contact->email,
                    'phone' => $contact->phone,
                    'is_primary' => (bool) $contact->is_primary,
                ])
                ->values()
                ->all(),
        ];
    }
}
