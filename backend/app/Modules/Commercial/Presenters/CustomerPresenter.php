<?php

namespace App\Modules\Commercial\Presenters;

use App\Modules\Commercial\Models\Customer;
use App\Modules\Commercial\Models\CustomerAddress;
use App\Modules\Commercial\Models\CustomerContact;
use App\Support\Documents\BrazilianDocument;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-COM-01 §4 — contrato de resposta do Núcleo Comercial.
 *
 * A API devolve o documento já formatado para exibição, sem expor colunas
 * internas (`company_id`, `created_by`, `deleted_at`). Os valores persistidos
 * continuam apenas com dígitos.
 */
class CustomerPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Customer $customer): array
    {
        return [
            'id' => $customer->id,
            'person_type' => $customer->person_type,
            'name' => $customer->name,
            'trade_name' => $customer->trade_name,
            'document' => $customer->document,
            'document_formatted' => BrazilianDocument::format((string) $customer->document, (string) $customer->person_type),
            'email' => $customer->email,
            'phone' => $customer->phone,
            'status' => $customer->status,
            'notes' => $customer->notes,
            'contacts_count' => $customer->contacts_count ?? $customer->contacts->count(),
            'address' => $customer->primaryAddress ? $this->address($customer->primaryAddress) : null,
            'contacts' => $customer->relationLoaded('contacts')
                ? $customer->contacts->map(fn (CustomerContact $contact) => $this->contact($contact))->values()->all()
                : [],
            'created_at' => $customer->created_at?->toIso8601String(),
            'updated_at' => $customer->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (Customer $customer) => $this->toArray($customer))
                ->values()
                ->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function address(CustomerAddress $address): array
    {
        return [
            'id' => $address->id,
            'zip_code' => $address->zip_code,
            'street' => $address->street,
            'number' => $address->number,
            'complement' => $address->complement,
            'district' => $address->district,
            'city' => $address->city,
            'state' => $address->state,
            'is_primary' => (bool) $address->is_primary,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function contact(CustomerContact $contact): array
    {
        return [
            'id' => $contact->id,
            'name' => $contact->name,
            'role' => $contact->role,
            'email' => $contact->email,
            'phone' => $contact->phone,
            'is_primary' => (bool) $contact->is_primary,
        ];
    }
}
