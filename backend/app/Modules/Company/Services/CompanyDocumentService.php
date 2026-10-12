<?php

namespace App\Modules\Company\Services;

use App\Modules\Company\Models\CompanyDocument;
use Illuminate\Database\QueryException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CompanyDocumentService
{
    public function list(int $companyId): Collection
    {
        return CompanyDocument::query()
            ->company($companyId)
            ->orderByDesc('is_main')
            ->orderBy('id')
            ->get();
    }

    public function create(int $companyId, array $data, ?int $userId): CompanyDocument
    {
        return DB::transaction(function () use ($companyId, $data, $userId) {
            $normalizedCnpj = $this->normalizeCnpj((string) $data['cnpj']);
            $this->assertValidCnpj($normalizedCnpj);
            $this->assertUniqueCnpj($normalizedCnpj);

            $hasDocuments = CompanyDocument::query()
                ->company($companyId)
                ->whereNull('deleted_at')
                ->exists();

            $isMain = (bool) ($data['is_main'] ?? false);

            if (!$hasDocuments && !$isMain) {
                throw ValidationException::withMessages([
                    'is_main' => ['O primeiro CNPJ da empresa deve ser principal.'],
                ]);
            }

            if ($isMain) {
                $this->clearMainFlag($companyId);
            }

            try {
                return CompanyDocument::create([
                    'company_id' => $companyId,
                    'cnpj' => $normalizedCnpj,
                    'razao_social' => $data['razao_social'],
                    'nome_fantasia' => $data['nome_fantasia'] ?? null,
                    'inscricao_estadual' => $data['inscricao_estadual'] ?? null,
                    'inscricao_municipal' => $data['inscricao_municipal'] ?? null,
                    'endereco_completo' => $data['endereco_completo'],
                    'telefone' => $data['telefone'] ?? null,
                    'email' => $data['email'] ?? null,
                    'is_main' => $isMain,
                    'status' => $data['status'] ?? 'ativo',
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCnpj($exception);
                throw $exception;
            }
        });
    }

    public function update(int $companyId, int $id, array $data, ?int $userId): CompanyDocument
    {
        return DB::transaction(function () use ($companyId, $id, $data, $userId) {
            $document = $this->find($companyId, $id);
            $normalizedCnpj = $this->normalizeCnpj((string) $data['cnpj']);

            $this->assertValidCnpj($normalizedCnpj);
            $this->assertUniqueCnpj($normalizedCnpj, $document->id);

            $isMain = (bool) ($data['is_main'] ?? $document->is_main);

            if (!$isMain && $document->is_main) {
                throw ValidationException::withMessages([
                    'is_main' => ['A empresa deve possuir um CNPJ principal.'],
                ]);
            }

            if ($isMain) {
                $this->clearMainFlag($companyId);
            }

            try {
                $document->fill([
                    'cnpj' => $normalizedCnpj,
                    'razao_social' => $data['razao_social'],
                    'nome_fantasia' => $data['nome_fantasia'] ?? null,
                    'inscricao_estadual' => $data['inscricao_estadual'] ?? null,
                    'inscricao_municipal' => $data['inscricao_municipal'] ?? null,
                    'endereco_completo' => $data['endereco_completo'],
                    'telefone' => $data['telefone'] ?? null,
                    'email' => $data['email'] ?? null,
                    'is_main' => $isMain,
                    'status' => $data['status'] ?? $document->status,
                    'updated_by' => $userId,
                ])->save();
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCnpj($exception);
                throw $exception;
            }

            return $document->fresh();
        });
    }

    public function delete(int $companyId, int $id, ?int $userId): void
    {
        DB::transaction(function () use ($companyId, $id, $userId) {
            $document = $this->find($companyId, $id);

            if ($document->is_main) {
                throw ValidationException::withMessages([
                    'document' => ['O CNPJ principal não pode ser removido.'],
                ]);
            }

            $document->forceFill([
                'cnpj' => $this->generateArchivedCnpjValue($document->id, $document->cnpj),
                'updated_by' => $userId,
            ])->save();

            $document->delete();
        });
    }

    public function setMain(int $companyId, int $id, ?int $userId): CompanyDocument
    {
        return DB::transaction(function () use ($companyId, $id, $userId) {
            $document = $this->find($companyId, $id);

            $this->clearMainFlag($companyId);

            $document->forceFill([
                'is_main' => true,
                'updated_by' => $userId,
            ])->save();

            return $document->fresh();
        });
    }

    public function createMainForCompany(
        int $companyId,
        string $cnpj,
        string $razaoSocial,
        array $enderecoCompleto,
        ?int $userId
    ): CompanyDocument {
        $normalizedCnpj = $this->normalizeCnpj($cnpj);
        $this->assertValidCnpj($normalizedCnpj);
        $this->assertUniqueCnpj($normalizedCnpj);
        $this->clearMainFlag($companyId);

        return CompanyDocument::create([
            'company_id' => $companyId,
            'cnpj' => $normalizedCnpj,
            'razao_social' => $razaoSocial,
            'nome_fantasia' => null,
            'inscricao_estadual' => null,
            'inscricao_municipal' => null,
            'endereco_completo' => $enderecoCompleto,
            'telefone' => null,
            'email' => null,
            'is_main' => true,
            'status' => 'ativo',
            'created_by' => $userId,
            'updated_by' => $userId,
        ]);
    }

    public function normalizeCnpj(string $cnpj): string
    {
        return preg_replace('/\D/', '', $cnpj) ?? '';
    }

    private function assertUniqueCnpj(string $cnpj, ?int $ignoreId = null): void
    {
        $exists = CompanyDocument::query()
            ->where('cnpj', $cnpj)
            ->whereNull('deleted_at')
            ->when($ignoreId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'cnpj' => ['CNPJ já cadastrado no sistema.'],
            ]);
        }
    }

    private function assertValidCnpj(string $cnpj): void
    {
        if (!preg_match('/^\d{14}$/', $cnpj) || preg_match('/^(\d)\1{13}$/', $cnpj)) {
            throw ValidationException::withMessages([
                'cnpj' => ['CNPJ inválido.'],
            ]);
        }

        $base = substr($cnpj, 0, 12);
        $digit1 = $this->calculateCheckDigit($base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
        $digit2 = $this->calculateCheckDigit($base . $digit1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);

        if ($cnpj !== $base . $digit1 . $digit2) {
            throw ValidationException::withMessages([
                'cnpj' => ['CNPJ inválido.'],
            ]);
        }
    }

    private function calculateCheckDigit(string $value, array $weights): int
    {
        $sum = 0;

        foreach ($weights as $index => $weight) {
            $sum += ((int) $value[$index]) * $weight;
        }

        $rest = $sum % 11;

        return $rest < 2 ? 0 : 11 - $rest;
    }

    private function find(int $companyId, int $id): CompanyDocument
    {
        return CompanyDocument::query()
            ->company($companyId)
            ->findOrFail($id);
    }

    private function clearMainFlag(int $companyId): void
    {
        CompanyDocument::query()
            ->company($companyId)
            ->where('is_main', true)
            ->update([
                'is_main' => false,
                'updated_at' => now(),
            ]);
    }

    private function throwFriendlyDuplicateCnpj(QueryException $exception): void
    {
        $message = $exception->getMessage();

        if (str_contains($message, 'company_documents_cnpj_unique') || $exception->getCode() === '23000') {
            throw ValidationException::withMessages([
                'cnpj' => ['CNPJ já cadastrado no sistema.'],
            ]);
        }
    }

    private function generateArchivedCnpjValue(int $documentId, string $currentCnpj): string
    {
        $prefix = substr($currentCnpj, 0, 8);
        $suffix = str_pad((string) ($documentId % 1000000), 6, '0', STR_PAD_LEFT);

        return $prefix . $suffix;
    }
}
