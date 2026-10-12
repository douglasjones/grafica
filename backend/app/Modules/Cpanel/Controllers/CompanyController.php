<?php

namespace App\Modules\Cpanel\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Cpanel\Requests\ListCompaniesRequest;
use App\Modules\Cpanel\Requests\StoreCompanyRequest;
use App\Modules\Cpanel\Requests\StoreCompanyLinkedDocumentRequest;
use App\Modules\Cpanel\Requests\UpdateCompanyRequest;
use App\Modules\Cpanel\Requests\UpdateCompanyLinkedDocumentRequest;
use App\Modules\Cpanel\Models\Plan;
use App\Modules\Company\Models\CompanyDocument;
use App\Modules\Company\Services\CompanyDocumentService;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;
use Throwable;

class CompanyController extends Controller
{
    public function __construct(
        private readonly CompanyDocumentService $companyDocumentService,
        private readonly PermissionService $permissionService,
    ) {
    }

    public function index(ListCompaniesRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $perPage = (int) ($validated['per_page'] ?? 20);
        $sort = $validated['sort'] ?? 'created_at';
        $direction = $validated['direction'] ?? 'desc';

        $mainDocumentQuery = DB::table('company_documents')
            ->select('company_id', 'cnpj')
            ->where('is_main', true)
            ->whereNull('deleted_at');

        $usersCountQuery = DB::table('users')
            ->select('company_id', DB::raw('COUNT(id) as users_count'))
            ->whereNull('deleted_at')
            ->where('status', 'active')
            ->groupBy('company_id');

        $lastAccessQuery = DB::table('personal_access_tokens')
            ->select('company_id', DB::raw('MAX(last_used_at) as last_access'))
            ->whereNotNull('company_id')
            ->groupBy('company_id');

        $query = DB::table('companies')
            ->leftJoinSub($mainDocumentQuery, 'main_document', function ($join) {
                $join->on('main_document.company_id', '=', 'companies.id');
            })
            ->leftJoin('plans', 'plans.id', '=', 'companies.plan_id')
            ->leftJoinSub($usersCountQuery, 'users_aggregate', function ($join) {
                $join->on('users_aggregate.company_id', '=', 'companies.id');
            })
            ->leftJoinSub($lastAccessQuery, 'access_aggregate', function ($join) {
                $join->on('access_aggregate.company_id', '=', 'companies.id');
            })
            ->whereNull('companies.deleted_at');

        if (!empty($validated['search'])) {
            $search = trim((string) $validated['search']);
            $digits = preg_replace('/\D/', '', $search) ?? '';

            $query->where(function ($nested) use ($search, $digits) {
                $nested->where('companies.name', 'like', '%' . $search . '%');

                if ($digits !== '') {
                    $nested->orWhere('main_document.cnpj', 'like', '%' . $digits . '%');
                } else {
                    $nested->orWhere('main_document.cnpj', 'like', '%' . $search . '%');
                }
            });
        }

        if (!empty($validated['status'])) {
            $query->where('companies.status', $validated['status']);
        }

        if (!empty($validated['plan'])) {
            $query->where('plans.slug', $validated['plan']);
        }

        $sortColumn = match ($sort) {
            'name' => 'companies.name',
            'last_access' => 'access_aggregate.last_access',
            default => 'companies.created_at',
        };

        $companies = $query
            ->select([
                'companies.id',
                'companies.name',
                'main_document.cnpj',
                'plans.name as plan',
                'companies.status',
                DB::raw('COALESCE(users_aggregate.users_count, 0) as users_count'),
                DB::raw('DATE(companies.created_at) as created_at'),
                'access_aggregate.last_access',
            ])
            ->orderBy($sortColumn, $direction)
            ->orderBy('companies.id')
            ->paginate($perPage)
            ->appends($request->query());

        return response()->json([
            'data' => collect($companies->items())->map(fn ($company) => [
                'id' => (int) $company->id,
                'name' => (string) $company->name,
                'cnpj' => $company->cnpj,
                'plan' => $company->plan,
                'status' => (string) $company->status,
                'users_count' => (int) $company->users_count,
                'created_at' => $company->created_at,
                'last_access' => $company->last_access,
            ])->all(),
            'meta' => [
                'page' => $companies->currentPage(),
                'per_page' => $companies->perPage(),
                'total' => $companies->total(),
            ],
        ]);
    }

    public function store(StoreCompanyRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $companyData = $validated['company'];
        $addressData = $validated['address'];
        $settingsData = $validated['settings'];
        $documentsData = collect($validated['documents'] ?? []);
        $adminData = $validated['admin'];
        $actorId = $request->user()?->id;
        $temporaryPassword = $this->generateTemporaryPassword();

        DB::beginTransaction();

        try {
            $plan = Plan::query()->findOrFail((int) $settingsData['plan_id']);

            $serviceIds = collect($settingsData['services'])
                ->map(fn ($serviceId) => (int) $serviceId)
                ->unique()
                ->values();

            $existingServicesCount = DB::table('available_services')
                ->whereIn('id', $serviceIds)
                ->where('is_active', true)
                ->count();

            if ($existingServicesCount !== $serviceIds->count()) {
                throw ValidationException::withMessages([
                    'settings.services' => ['Uma ou mais services informadas são inválidas.'],
                ]);
            }

            $modules = Module::query()
                ->where('is_active', true)
                ->get();

            if ($modules->isEmpty()) {
                throw ValidationException::withMessages([
                    'modules' => ['Nenhum módulo ativo encontrado para configurar a empresa.'],
                ]);
            }

            $company = Company::create([
                'name' => $companyData['name'],
                'cnpj' => preg_replace('/\D/', '', (string) $companyData['cnpj']),
                'razao_social' => $companyData['razao_social'],
                'nome_fantasia' => $companyData['nome_fantasia'] ?? null,
                'corporate_email' => $companyData['email'],
                'email' => $companyData['email'],
                'telefone' => $companyData['telefone'] ?? null,
                'endereco' => [
                    'cep' => preg_replace('/\D/', '', (string) $addressData['cep']),
                    'rua' => $addressData['rua'],
                    'numero' => $addressData['numero'],
                    'complemento' => $addressData['complemento'] ?? '',
                    'bairro' => $addressData['bairro'],
                    'cidade' => $addressData['cidade'],
                    'uf' => mb_strtoupper((string) $addressData['uf']),
                ],
                'address' => trim($addressData['rua'] . ', ' . $addressData['numero']),
                'timezone' => 'America/Sao_Paulo',
                'payroll_start_day' => 1,
                'plan_id' => $plan->id,
                'status' => 'active',
                'settings' => $this->buildCompanySettingsPayload($settingsData),
                'created_by' => $actorId,
                'updated_by' => $actorId,
            ]);

            $groups = $this->permissionService->cloneActiveTemplatesToCompany($company->id, $actorId);
            $group = $groups->firstWhere('name', 'Admin')
                ?? $groups->firstWhere('name', 'Administrador')
                ?? Group::create([
                    'company_id' => $company->id,
                    'name' => 'Administrador',
                    'description' => 'Grupo administrador criado automaticamente pelo Cpainel.',
                    'is_active' => true,
                    'created_by' => $actorId,
                    'updated_by' => $actorId,
                ]);

            $user = User::create([
                'name' => $adminData['name'],
                'email' => $adminData['email'],
                'password' => Hash::make($temporaryPassword),
                'company_id' => $company->id,
                'group_id' => $group->id,
                'role' => 'admin',
                'status' => 'active',
                'must_change_password' => true,
                'created_by' => $actorId,
                'updated_by' => $actorId,
            ]);

            UserCompanyAccess::create([
                'user_id' => $user->id,
                'company_id' => $company->id,
                'role' => 'admin',
                'is_default' => true,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            CompanyDocument::create([
                'company_id' => $company->id,
                'cnpj' => preg_replace('/\D/', '', (string) $companyData['cnpj']),
                'razao_social' => $companyData['razao_social'],
                'nome_fantasia' => $companyData['nome_fantasia'] ?? null,
                'inscricao_estadual' => $companyData['inscricao_estadual'] ?? null,
                'inscricao_municipal' => $companyData['inscricao_municipal'] ?? null,
                'endereco_completo' => [
                    'cep' => preg_replace('/\D/', '', (string) $addressData['cep']),
                    'rua' => $addressData['rua'],
                    'numero' => $addressData['numero'],
                    'complemento' => $addressData['complemento'] ?? null,
                    'bairro' => $addressData['bairro'],
                    'cidade' => $addressData['cidade'],
                    'uf' => mb_strtoupper((string) $addressData['uf']),
                ],
                'telefone' => $companyData['telefone'] ?? null,
                'email' => $companyData['email'],
                'is_main' => true,
                'status' => 'ativo',
                'created_by' => $actorId,
                'updated_by' => $actorId,
            ]);

            foreach ($documentsData as $documentData) {
                $this->companyDocumentService->create(
                    $company->id,
                    $this->mapSecondaryDocumentPayload($documentData),
                    $actorId,
                );
            }

            foreach ($serviceIds as $serviceId) {
                DB::table('company_module_settings')->insert([
                    'company_id' => $company->id,
                    'service_id' => $serviceId,
                    'is_enabled' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            $user->forceFill([
                'group_id' => $group->id,
                'updated_by' => $actorId,
            ])->save();

            DB::commit();

            return response()->json([
                'message' => 'Empresa criada com sucesso.',
                'data' => [
                    'company_id' => $company->id,
                    'group_id' => $group->id,
                    'admin_user_id' => $user->id,
                    'plan' => $plan->name,
                    'temporary_credentials' => [
                        'email' => $user->email,
                        'password' => $temporaryPassword,
                    ],
                ],
            ], 201);
        } catch (ValidationException $exception) {
            DB::rollBack();

            throw $exception;
        } catch (Throwable $exception) {
            DB::rollBack();

            report($exception);

            return response()->json([
                'message' => 'Erro ao criar empresa.',
            ], 500);
        }
    }

    public function show(int $id): JsonResponse
    {
        [$company, $mainDocument, $adminUser] = $this->loadCompanyGraph($id);

        $serviceIds = DB::table('company_module_settings')
            ->where('company_id', $company->id)
            ->where('is_enabled', true)
            ->orderBy('service_id')
            ->pluck('service_id')
            ->map(fn ($serviceId) => (int) $serviceId)
            ->values()
            ->all();

        return response()->json($this->mapCompanyDetailResponse(
            company: $company,
            mainDocument: $mainDocument,
            adminUser: $adminUser,
            serviceIds: $serviceIds,
        ));
    }

    public function update(UpdateCompanyRequest $request, int $id): JsonResponse
    {
        $validated = $request->validated();
        $companyData = $validated['company'];
        $addressData = $validated['address'];
        $settingsData = $validated['settings'];
        $documentsData = collect($validated['documents'] ?? []);
        $adminData = $validated['admin'];
        $actorId = $request->user()?->id;

        [$company, $mainDocument, $adminUser] = $this->loadCompanyGraph($id);

        DB::beginTransaction();

        try {
            $plan = Plan::query()->findOrFail((int) $settingsData['plan_id']);

            $serviceIds = collect($settingsData['services'])
                ->map(fn ($serviceId) => (int) $serviceId)
                ->unique()
                ->values();

            $existingServicesCount = DB::table('available_services')
                ->whereIn('id', $serviceIds)
                ->where('is_active', true)
                ->count();

            if ($existingServicesCount !== $serviceIds->count()) {
                throw ValidationException::withMessages([
                    'settings.services' => ['Uma ou mais services informadas são inválidas.'],
                ]);
            }

            $company->forceFill([
                'name' => $companyData['name'],
                'razao_social' => $companyData['razao_social'],
                'nome_fantasia' => $companyData['nome_fantasia'] ?? null,
                'corporate_email' => $companyData['email'],
                'email' => $companyData['email'],
                'telefone' => $companyData['telefone'] ?? null,
                'endereco' => [
                    'cep' => preg_replace('/\D/', '', (string) $addressData['cep']),
                    'rua' => $addressData['rua'],
                    'numero' => $addressData['numero'],
                    'complemento' => $addressData['complemento'] ?? '',
                    'bairro' => $addressData['bairro'],
                    'cidade' => $addressData['cidade'],
                    'uf' => mb_strtoupper((string) $addressData['uf']),
                ],
                'address' => trim($addressData['rua'] . ', ' . $addressData['numero']),
                'plan_id' => $plan->id,
                'status' => $companyData['status'] ?? $company->status,
                'settings' => array_merge($company->settings ?? [], $this->buildCpanelSettingsPayload($settingsData)),
                'updated_by' => $actorId,
            ])->save();

            $mainDocument->forceFill([
                'razao_social' => $companyData['razao_social'],
                'nome_fantasia' => $companyData['nome_fantasia'] ?? null,
                'inscricao_estadual' => $companyData['inscricao_estadual'] ?? null,
                'inscricao_municipal' => $companyData['inscricao_municipal'] ?? null,
                'endereco_completo' => [
                    'cep' => preg_replace('/\D/', '', (string) $addressData['cep']),
                    'rua' => $addressData['rua'],
                    'numero' => $addressData['numero'],
                    'complemento' => $addressData['complemento'] ?? null,
                    'bairro' => $addressData['bairro'],
                    'cidade' => $addressData['cidade'],
                    'uf' => mb_strtoupper((string) $addressData['uf']),
                ],
                'telefone' => $companyData['telefone'] ?? null,
                'email' => $companyData['email'],
                'updated_by' => $actorId,
            ])->save();

            $adminPayload = [
                'name' => $adminData['name'],
                'email' => $adminData['email'],
                'updated_by' => $actorId,
            ];

            if (!empty($adminData['password'])) {
                $adminPayload['password'] = Hash::make($adminData['password']);
            }

            $adminUser->forceFill($adminPayload)->save();

            DB::table('company_module_settings')
                ->where('company_id', $company->id)
                ->delete();

            if ($serviceIds->isNotEmpty()) {
                $timestamp = now();

                DB::table('company_module_settings')->insert(
                    $serviceIds
                        ->map(fn (int $serviceId) => [
                            'company_id' => $company->id,
                            'service_id' => $serviceId,
                            'is_enabled' => true,
                            'created_at' => $timestamp,
                            'updated_at' => $timestamp,
                        ])
                        ->all()
                );
            }

            if ($request->has('documents')) {
                $existingSecondaryDocuments = CompanyDocument::query()
                    ->where('company_id', $company->id)
                    ->where('is_main', false)
                    ->whereNull('deleted_at')
                    ->get()
                    ->keyBy('id');

                $keptSecondaryDocumentIds = [];

                foreach ($documentsData as $documentData) {
                    $documentId = isset($documentData['id']) ? (int) $documentData['id'] : null;
                    $payload = $this->mapSecondaryDocumentPayload($documentData);

                    if ($documentId) {
                        $this->companyDocumentService->update($company->id, $documentId, $payload, $actorId);
                        $keptSecondaryDocumentIds[] = $documentId;
                        continue;
                    }

                    $createdDocument = $this->companyDocumentService->create($company->id, $payload, $actorId);
                    $keptSecondaryDocumentIds[] = (int) $createdDocument->id;
                }

                $documentsToDelete = $existingSecondaryDocuments
                    ->keys()
                    ->reject(fn (int $documentId) => in_array($documentId, $keptSecondaryDocumentIds, true));

                foreach ($documentsToDelete as $documentId) {
                    $this->companyDocumentService->delete($company->id, (int) $documentId, $actorId);
                }
            }

            DB::commit();

            return response()->json([
                'message' => 'Empresa atualizada com sucesso.',
                'data' => [
                    'company_id' => $company->id,
                    'plan' => $plan->name,
                ],
            ]);
        } catch (ValidationException $exception) {
            DB::rollBack();

            throw $exception;
        } catch (Throwable $exception) {
            DB::rollBack();

            report($exception);

            return response()->json([
                'message' => 'Erro ao atualizar empresa.',
            ], 500);
        }
    }

    public function suspend(int $id): JsonResponse
    {
        $company = $this->findCompany($id);

        $company->forceFill([
            'status' => 'suspended',
            'updated_by' => request()->user()?->id,
        ])->save();

        $this->revokeCompanyTokens($company->id);

        return response()->json([
            'message' => 'Empresa suspensa com sucesso.',
        ]);
    }

    public function reactivate(int $id): JsonResponse
    {
        $company = $this->findCompany($id);

        if ($company->status === 'canceled') {
            throw ValidationException::withMessages([
                'company.status' => ['Empresa cancelada não pode ser reativada automaticamente.'],
            ]);
        }

        $company->forceFill([
            'status' => 'active',
            'updated_by' => request()->user()?->id,
        ])->save();

        return response()->json([
            'message' => 'Empresa reativada com sucesso.',
        ]);
    }

    public function cancel(int $id): JsonResponse
    {
        $company = $this->findCompany($id);

        $company->forceFill([
            'status' => 'canceled',
            'updated_by' => request()->user()?->id,
        ])->save();

        $this->revokeCompanyTokens($company->id);

        return response()->json([
            'message' => 'Empresa cancelada com sucesso.',
        ]);
    }

    public function impersonate(int $id): JsonResponse
    {
        [$company, , $adminUser] = $this->loadCompanyGraph($id);

        if ($company->status !== 'active') {
            throw ValidationException::withMessages([
                'company.status' => ['Apenas empresas ativas podem ser acessadas por impersonação.'],
            ]);
        }

        $access = UserCompanyAccess::query()
            ->where('user_id', $adminUser->id)
            ->where('company_id', $company->id)
            ->where('is_active', true)
            ->orderByDesc('is_default')
            ->orderBy('id')
            ->firstOrFail();

        $adminUser->tokens()->delete();

        $token = $adminUser->createToken(
            'impersonate',
            ['impersonating'],
            now()->addHour()
        );

        $token->accessToken->forceFill([
            'company_id' => (int) $company->id,
            'abilities' => [
                0 => 'impersonating',
                'impersonating' => true,
                'user_id' => (int) $adminUser->id,
                'role' => (string) $access->role,
                'name' => (string) $adminUser->name,
                'email' => (string) $adminUser->email,
            ],
        ])->save();

        return response()->json([
            'token' => $token->plainTextToken,
            'company_id' => (int) $company->id,
        ]);
    }

    public function listDocuments(int $id): JsonResponse
    {
        $company = $this->findCompany($id);

        $documents = CompanyDocument::query()
            ->where('company_id', $company->id)
            ->whereNull('deleted_at')
            ->orderByDesc('is_main')
            ->orderBy('id')
            ->get();

        return response()->json([
            'data' => $documents->map(fn (CompanyDocument $document) => $this->mapDocumentResponse($document))->values()->all(),
        ]);
    }

    public function storeDocument(StoreCompanyLinkedDocumentRequest $request, int $id): JsonResponse
    {
        $company = $this->findCompany($id);
        $document = $this->companyDocumentService->create(
            $company->id,
            $this->mapSecondaryDocumentPayload($request->validated(), false),
            $request->user()?->id,
        );

        return response()->json([
            'message' => 'CNPJ vinculado cadastrado com sucesso.',
            'data' => $this->mapDocumentResponse($document),
        ], 201);
    }

    public function updateDocument(UpdateCompanyLinkedDocumentRequest $request, int $id, int $documentId): JsonResponse
    {
        $company = $this->findCompany($id);
        $existingDocument = CompanyDocument::query()
            ->where('company_id', $company->id)
            ->findOrFail($documentId);

        $document = $this->companyDocumentService->update(
            $company->id,
            $documentId,
            $this->mapSecondaryDocumentPayload($request->validated(), $existingDocument->is_main),
            $request->user()?->id,
        );

        return response()->json([
            'message' => 'CNPJ vinculado atualizado com sucesso.',
            'data' => $this->mapDocumentResponse($document),
        ]);
    }

    public function destroyDocument(int $id, int $documentId): JsonResponse
    {
        $company = $this->findCompany($id);
        $this->companyDocumentService->delete($company->id, $documentId, request()->user()?->id);

        return response()->json([
            'message' => 'CNPJ vinculado removido com sucesso.',
        ]);
    }

    public function setMainDocument(int $id, int $documentId): JsonResponse
    {
        $company = $this->findCompany($id);
        $document = $this->companyDocumentService->setMain($company->id, $documentId, request()->user()?->id);

        return response()->json([
            'message' => 'CNPJ principal atualizado com sucesso.',
            'data' => $this->mapDocumentResponse($document),
        ]);
    }

    private function loadCompanyGraph(int $id): array
    {
        $company = $this->findCompany($id);

        $mainDocument = CompanyDocument::query()
            ->where('company_id', $company->id)
            ->where('is_main', true)
            ->whereNull('deleted_at')
            ->firstOrFail();

        $adminUser = User::query()
            ->where('company_id', $company->id)
            ->where('role', 'admin')
            ->whereNull('deleted_at')
            ->orderBy('id')
            ->firstOrFail();

        return [$company, $mainDocument, $adminUser];
    }

    private function findCompany(int $id): Company
    {
        return Company::query()
            ->whereNull('deleted_at')
            ->findOrFail($id);
    }

    private function mapCompanyDetailResponse(
        Company $company,
        CompanyDocument $mainDocument,
        User $adminUser,
        array $serviceIds,
    ): array {
        $address = $mainDocument->endereco_completo ?? $company->endereco ?? [];
        $secondaryDocuments = CompanyDocument::query()
            ->where('company_id', $company->id)
            ->where('is_main', false)
            ->whereNull('deleted_at')
            ->orderBy('id')
            ->get();

        return [
            'company' => [
                'id' => (int) $company->id,
                'name' => (string) $company->name,
                'razao_social' => (string) $company->razao_social,
                'nome_fantasia' => $company->nome_fantasia,
                'email' => (string) ($company->corporate_email ?: $company->email),
                'telefone' => $company->telefone,
                'status' => (string) $company->status,
                'plan_id' => (int) $company->plan_id,
            ],
            'document' => [
                'id' => (int) $mainDocument->id,
                'cnpj' => (string) $mainDocument->cnpj,
                'inscricao_estadual' => $mainDocument->inscricao_estadual,
                'inscricao_municipal' => $mainDocument->inscricao_municipal,
            ],
            'address' => [
                'cep' => $address['cep'] ?? '',
                'rua' => $address['rua'] ?? '',
                'numero' => $address['numero'] ?? '',
                'complemento' => $address['complemento'] ?? '',
                'bairro' => $address['bairro'] ?? '',
                'cidade' => $address['cidade'] ?? '',
                'uf' => $address['uf'] ?? '',
            ],
            'documents' => $secondaryDocuments
                ->map(fn (CompanyDocument $document) => [
                    'id' => (int) $document->id,
                    'cnpj' => (string) $document->cnpj,
                    'razao_social' => (string) $document->razao_social,
                    'nome_fantasia' => $document->nome_fantasia,
                    'inscricao_estadual' => $document->inscricao_estadual,
                    'inscricao_municipal' => $document->inscricao_municipal,
                    'email' => $document->email,
                    'telefone' => $document->telefone,
                    'status' => (string) $document->status,
                    'address' => [
                        'cep' => $document->endereco_completo['cep'] ?? '',
                        'rua' => $document->endereco_completo['rua'] ?? '',
                        'numero' => $document->endereco_completo['numero'] ?? '',
                        'complemento' => $document->endereco_completo['complemento'] ?? '',
                        'bairro' => $document->endereco_completo['bairro'] ?? '',
                        'cidade' => $document->endereco_completo['cidade'] ?? '',
                        'uf' => $document->endereco_completo['uf'] ?? '',
                    ],
                ])
                ->values()
                ->all(),
            'services' => $serviceIds,
            'settings' => [
                'geolocation_radius_meters' => $company->settings['geolocation_radius_meters'] ?? 500,
                'facial_recognition_enabled' => $company->settings['facial_recognition_enabled'] ?? true,
                'facial_recognition_threshold' => $company->settings['facial_recognition_threshold'] ?? $company->settings['facial_accuracy_percent'] ?? 80,
            ],
            'admin' => [
                'id' => (int) $adminUser->id,
                'name' => (string) $adminUser->name,
                'email' => (string) $adminUser->email,
            ],
        ];
    }

    private function buildCompanySettingsPayload(array $settingsData): array
    {
        return array_merge([
            'max_late_minutes' => 30,
            'payroll_period' => 'mes_padrao',
        ], $this->buildCpanelSettingsPayload($settingsData));
    }

    private function buildCpanelSettingsPayload(array $settingsData): array
    {
        return [
            'geolocation_radius_meters' => (int) ($settingsData['geolocation_radius_meters'] ?? 500),
            'facial_recognition_enabled' => (bool) ($settingsData['facial_recognition_enabled'] ?? true),
            'facial_recognition_threshold' => (int) ($settingsData['facial_recognition_threshold'] ?? 80),
        ];
    }

    private function revokeCompanyTokens(int $companyId): void
    {
        PersonalAccessToken::query()
            ->where('company_id', $companyId)
            ->delete();
    }

    private function mapSecondaryDocumentPayload(array $documentData, ?bool $isMain = null): array
    {
        $address = (array) ($documentData['address'] ?? []);

        return [
            'cnpj' => (string) ($documentData['cnpj'] ?? ''),
            'razao_social' => (string) ($documentData['razao_social'] ?? ''),
            'nome_fantasia' => $documentData['nome_fantasia'] ?? null,
            'inscricao_estadual' => $documentData['inscricao_estadual'] ?? null,
            'inscricao_municipal' => $documentData['inscricao_municipal'] ?? null,
            'endereco_completo' => [
                'cep' => (string) ($address['cep'] ?? ''),
                'rua' => (string) ($address['rua'] ?? ''),
                'numero' => (string) ($address['numero'] ?? ''),
                'complemento' => $address['complemento'] ?? null,
                'bairro' => (string) ($address['bairro'] ?? ''),
                'cidade' => (string) ($address['cidade'] ?? ''),
                'uf' => (string) ($address['uf'] ?? ''),
            ],
            'telefone' => $documentData['telefone'] ?? null,
            'email' => $documentData['email'] ?? null,
            'status' => $documentData['status'] ?? 'ativo',
            'is_main' => $isMain,
        ];
    }

    private function mapDocumentResponse(CompanyDocument $document): array
    {
        return [
            'id' => (int) $document->id,
            'cnpj' => (string) $document->cnpj,
            'razao_social' => (string) $document->razao_social,
            'nome_fantasia' => $document->nome_fantasia,
            'inscricao_estadual' => $document->inscricao_estadual,
            'inscricao_municipal' => $document->inscricao_municipal,
            'email' => $document->email,
            'telefone' => $document->telefone,
            'status' => (string) $document->status,
            'is_main' => (bool) $document->is_main,
            'address' => [
                'cep' => $document->endereco_completo['cep'] ?? '',
                'rua' => $document->endereco_completo['rua'] ?? '',
                'numero' => $document->endereco_completo['numero'] ?? '',
                'complemento' => $document->endereco_completo['complemento'] ?? '',
                'bairro' => $document->endereco_completo['bairro'] ?? '',
                'cidade' => $document->endereco_completo['cidade'] ?? '',
                'uf' => $document->endereco_completo['uf'] ?? '',
            ],
        ];
    }

    private function generateTemporaryPassword(): string
    {
        return Str::password(
            length: 12,
            letters: true,
            numbers: true,
            symbols: true,
            spaces: false,
        );
    }
}
