# GPROS — Especificação de Execução: D2.2 v2.0 — Clientes (Módulo Comercial)

## INSTRUÇÃO CRÍTICA PARA O CODEX

Este documento é a especificação DEFINITIVA do módulo Comercial > Clientes.
O Codex deve seguir EXATAMENTE o que está descrito aqui — fluxo, processo,
layout, campos, regras e comportamento. NENHUMA decisão deve ser tomada
pelo Codex fora do que está especificado. Se algo não estiver claro ou
parecer incompleto, PARE e reporte antes de implementar.

NÃO criar funcionalidades não especificadas.
NÃO alterar nomes de campos, rotas ou comportamentos.
NÃO tomar decisões de UX ou layout por conta própria.
NÃO implementar nada relacionado a Postos de Trabalho ou Operacional.

Este módulo cobre EXCLUSIVAMENTE o cadastro comercial de clientes,
contatos, propostas/contratos e o dashboard comercial.

---

## CONTEXTO DO PROJETO

O módulo anterior (D2.2 v1.0 + D2.3 v1.0) foi descontinuado. O que foi
implementado anteriormente (client_groups, hierarquia de 3 níveis,
módulo de postos) deve ser REMOVIDO ou SUBSTITUÍDO conforme esta
especificação. O Codex deve verificar o que existe e substituir — não
acumular código antigo com novo.

### O que REMOVER do código existente:
- Toda referência a `client_groups` no frontend (telas, services, componentes)
- O fluxo de Grupo → Cliente → Posto no frontend
- A tela `/comercial/postos` (será recriada em outro momento)
- Componente `ClientGroupForm.tsx` (substituído)
- O menu "Postos de Trabalho" no Comercial (sai do comercial)

### O que MANTER do código existente:
- Tabela `client_groups` no banco (não apagar migration — apenas não usar no frontend)
- Tabela `clients` (será ajustada)
- Tabela `client_contacts` (será ajustada)
- Tabela `client_segments` (sem alteração)
- Componentes reutilizáveis: `CnpjLookupField`, `CepLookupField`, `StatusBadge`,
  `AuditFooter`, `Breadcrumb` (se existirem)
- `CnpjService` no backend (reutilizar)

---

## TAREFAS — EXECUTAR NESTA ORDEM EXATA

---

### TAREFA CL1 — Limpeza do código anterior

**Objetivo:** Remover o fluxo antigo e preparar para a nova implementação.

**No frontend — remover ou esvaziar:**
```
frontend/app/(main)/comercial/clientes/page.tsx          → SUBSTITUIR (nova listagem)
frontend/app/(main)/comercial/clientes/[groupId]/         → REMOVER pasta inteira
frontend/app/(main)/comercial/postos/                     → REMOVER pasta inteira
frontend/components/clients/ClientGroupForm.tsx           → REMOVER
frontend/services/clientGroupService.ts                   → REMOVER
```

**No frontend — manter e ajustar depois:**
```
frontend/services/clientService.ts                        → MANTER (ajustar endpoints)
frontend/services/clientContactService.ts                 → MANTER
frontend/services/cnpjService.ts                          → MANTER
frontend/services/clientSegmentService.ts                 → MANTER
frontend/components/clients/ClientForm.tsx                → SUBSTITUIR (novo formulário)
frontend/components/clients/ContactForm.tsx               → MANTER
frontend/components/clients/AddressForm.tsx                → REMOVER (endereço agora é inline no cliente)
frontend/components/clients/CnpjLookupField.tsx           → MANTER
frontend/components/clients/CepLookupField.tsx            → MANTER
frontend/components/shared/StatusBadge.tsx                 → MANTER
frontend/components/shared/AuditFooter.tsx                 → MANTER
frontend/components/shared/Breadcrumb.tsx                  → MANTER
```

**No backend — NÃO remover migrations existentes.**
Criar novas migrations para ajustes. Manter tabelas antigas no banco.

**No menu (tabela modules):**
- Remover ou desativar o item "Postos de Trabalho" do grupo Comercial
- Manter apenas "Clientes" no grupo Comercial

**Validação CL1:**
```
[ ] Pastas removidas não causam erro no build
[ ] Menu Comercial mostra apenas "Clientes"
[ ] next build compila sem erro
[ ] Nenhuma referência a client_groups no frontend
```

---

### TAREFA CL2 — Migrations e ajustes no banco

**Objetivo:** Ajustar tabela clients e criar tabelas de propostas.

**Migration 1 — Ajustar tabela clients**

Verificar se a tabela `clients` já tem todos os campos abaixo.
Se faltar algum, criar migration para adicionar. Se o campo existir
com nome diferente, criar migration para renomear. NÃO dropar a tabela.

Campos obrigatórios da tabela `clients`:
```php
Schema::table('clients', function (Blueprint $table) {
    // Verificar e adicionar se não existir:
    // $table->string('name', 255);                    — identificação do cliente
    // $table->string('cnpj', 14)->nullable();          — CNPJ opcional
    // $table->string('razao_social', 255)->nullable();
    // $table->string('nome_fantasia', 255)->nullable();
    // $table->foreignId('segment_id')->nullable();
    //
    // Status comercial — VERIFICAR se o enum atual tem esses valores:
    // 'prospeccao','contatado','em_negociacao','contrato_fechado','sem_interesse'
    // Se não tiver, alterar o enum.
    //
    // Endereço (todos nullable):
    // $table->string('zip_code', 10)->nullable();
    // $table->string('street', 255)->nullable();
    // $table->string('number', 30)->nullable();
    // $table->string('complement', 255)->nullable();
    // $table->string('district', 150)->nullable();
    // $table->string('city', 150)->nullable();
    // $table->char('state', 2)->nullable();
    //
    // $table->text('notes')->nullable();
    // Auditoria: created_at, updated_at, created_by, updated_by, deleted_at
});
```

O campo `client_group_id` pode continuar existindo como nullable — não remover.
Apenas não usar no frontend nem exigir no backend.

**Migration 2 — Criar tabela client_proposals**
```php
Schema::create('client_proposals', function (Blueprint $table) {
    $table->id();
    $table->foreignId('company_id')->constrained('companies');
    $table->unsignedBigInteger('client_id');
    $table->tinyInteger('type')->default(1);
    // type: 1 = Proposta, 2 = Contrato
    $table->string('title', 255);
    $table->date('start_date');
    $table->date('end_date')->nullable();
    $table->integer('total_sites');
    $table->decimal('total_value', 12, 2);
    $table->text('observations')->nullable();
    $table->enum('status', [
        'rascunho','enviada','em_analise','aprovada','ativa','cancelada'
    ])->default('rascunho');
    $table->timestamps();
    $table->unsignedBigInteger('created_by')->nullable();
    $table->unsignedBigInteger('updated_by')->nullable();
    $table->softDeletes();

    $table->index(['company_id', 'client_id']);
    $table->index(['company_id', 'type']);
    $table->index(['company_id', 'status']);
});

DB::statement('
    ALTER TABLE client_proposals
    ADD CONSTRAINT fk_client_proposals_client_company
    FOREIGN KEY (company_id, client_id)
    REFERENCES clients(company_id, id)
');
```

**Migration 3 — Criar tabela client_proposal_items**
```php
Schema::create('client_proposal_items', function (Blueprint $table) {
    $table->id();
    $table->foreignId('company_id')->constrained('companies');
    $table->foreignId('proposal_id')->constrained('client_proposals');
    $table->string('service_name', 255);
    $table->integer('quantity');
    $table->string('shift_info', 255)->nullable();
    $table->string('scale_info', 255)->nullable();
    $table->decimal('unit_value', 12, 2)->nullable();
    $table->decimal('total_value', 12, 2)->nullable();
    $table->text('notes')->nullable();
    $table->timestamps();

    $table->index(['company_id', 'proposal_id']);
});
```

**Validação CL2:**
```
[ ] php artisan migrate executa sem erro
[ ] Tabela clients tem todos os campos listados
[ ] Tabela client_proposals criada com todos os campos
[ ] Tabela client_proposal_items criada com todos os campos
[ ] FK composta em client_proposals funciona
[ ] Status enum de clients tem os 5 valores corretos
```

---

### TAREFA CL3 — Backend: Models

**Objetivo:** Criar ou ajustar todos os models necessários.

**app/Modules/Clients/Models/Client.php — AJUSTAR:**
```php
<?php
namespace App\Modules\Clients\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Client extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'company_id', 'name', 'cnpj', 'razao_social', 'nome_fantasia',
        'segment_id', 'status', 'zip_code', 'street', 'number',
        'complement', 'district', 'city', 'state', 'notes',
    ];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    // Auditoria automática
    protected static function boot()
    {
        parent::boot();
        static::creating(function ($model) {
            $model->company_id = $model->company_id ?? request()->get('company_id');
            $model->created_by = auth()->id();
            $model->updated_by = auth()->id();
        });
        static::updating(function ($model) {
            $model->updated_by = auth()->id();
        });
    }

    // Scope global de company
    protected static function booted()
    {
        static::addGlobalScope('company', function ($query) {
            if ($companyId = request()->get('company_id')) {
                $query->where('clients.company_id', $companyId);
            }
        });
    }

    // Relações
    public function contacts()
    {
        return $this->hasMany(ClientContact::class);
    }

    public function proposals()
    {
        return $this->hasMany(ClientProposal::class);
    }

    public function segment()
    {
        return $this->belongsTo(ClientSegment::class, 'segment_id');
    }

    public function workSites()
    {
        return $this->hasMany(\App\Modules\WorkSites\Models\WorkSite::class);
    }

    // Helper para contagens
    public function getWorkSitesCountAttribute()
    {
        return $this->workSites()->count();
    }
}
```

**app/Modules/Clients/Models/ClientProposal.php — CRIAR:**
```php
<?php
namespace App\Modules\Clients\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class ClientProposal extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'company_id', 'client_id', 'type', 'title', 'start_date',
        'end_date', 'total_sites', 'total_value', 'observations', 'status',
    ];

    protected $casts = [
        'start_date' => 'date',
        'end_date' => 'date',
        'total_value' => 'decimal:2',
        'type' => 'integer',
    ];

    // type constants
    const TYPE_PROPOSAL = 1;
    const TYPE_CONTRACT = 2;

    protected static function boot()
    {
        parent::boot();
        static::creating(function ($model) {
            $model->company_id = $model->company_id ?? request()->get('company_id');
            $model->created_by = auth()->id();
            $model->updated_by = auth()->id();
        });
        static::updating(function ($model) {
            $model->updated_by = auth()->id();
        });
    }

    protected static function booted()
    {
        static::addGlobalScope('company', function ($query) {
            if ($companyId = request()->get('company_id')) {
                $query->where('client_proposals.company_id', $companyId);
            }
        });
    }

    public function client()
    {
        return $this->belongsTo(Client::class);
    }

    public function items()
    {
        return $this->hasMany(ClientProposalItem::class, 'proposal_id');
    }

    // Helper: é proposta?
    public function isProposal(): bool
    {
        return $this->type === self::TYPE_PROPOSAL;
    }

    // Helper: é contrato?
    public function isContract(): bool
    {
        return $this->type === self::TYPE_CONTRACT;
    }

    // Helper: label do tipo
    public function getTypeLabelAttribute(): string
    {
        return $this->type === self::TYPE_CONTRACT ? 'Contrato' : 'Proposta';
    }
}
```

**app/Modules/Clients/Models/ClientProposalItem.php — CRIAR:**
```php
<?php
namespace App\Modules\Clients\Models;

use Illuminate\Database\Eloquent\Model;

class ClientProposalItem extends Model
{
    protected $fillable = [
        'company_id', 'proposal_id', 'service_name', 'quantity',
        'shift_info', 'scale_info', 'unit_value', 'total_value', 'notes',
    ];

    protected $casts = [
        'unit_value' => 'decimal:2',
        'total_value' => 'decimal:2',
        'quantity' => 'integer',
    ];

    protected static function boot()
    {
        parent::boot();
        static::creating(function ($model) {
            $model->company_id = $model->company_id ?? request()->get('company_id');
        });
    }

    public function proposal()
    {
        return $this->belongsTo(ClientProposal::class, 'proposal_id');
    }
}
```

**Models existentes — verificar que estão corretos:**
- `ClientContact.php` — manter como está se tiver os campos corretos
- `ClientSegment.php` — manter como está

**Validação CL3:**
```
[ ] Todos os models criados/ajustados
[ ] Relações definidas e funcionando
[ ] Auditoria automática em creating/updating
[ ] Scope global de company_id em todos os models de negócio
[ ] php artisan tinker → Client::all() retorna sem erro
```

---

### TAREFA CL4 — Backend: Services

**Objetivo:** Implementar toda a lógica de negócio nos services.

**app/Modules/Clients/Services/ClientService.php — CRIAR/SUBSTITUIR:**

```php
<?php
namespace App\Modules\Clients\Services;

use App\Modules\Clients\Models\Client;
use App\Modules\Clients\Models\ClientProposal;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ClientService
{
    // Listagem com filtros e paginação
    public function list(array $filters = [])
    {
        $query = Client::query()
            ->with(['segment'])
            ->withCount(['workSites', 'contacts', 'proposals']);

        if (!empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('razao_social', 'like', "%{$search}%")
                  ->orWhere('cnpj', 'like', "%{$search}%");
            });
        }

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['segment_id'])) {
            $query->where('segment_id', $filters['segment_id']);
        }

        $query->orderBy('name');

        return $query->paginate($filters['per_page'] ?? 20);
    }

    // Dashboard — contagens por status
    public function dashboard()
    {
        $companyId = request()->get('company_id');
        return [
            'prospeccao' => Client::where('company_id', $companyId)
                ->where('status', 'prospeccao')->count(),
            'contatado' => Client::where('company_id', $companyId)
                ->where('status', 'contatado')->count(),
            'em_negociacao' => Client::where('company_id', $companyId)
                ->where('status', 'em_negociacao')->count(),
            'contrato_fechado' => Client::where('company_id', $companyId)
                ->where('status', 'contrato_fechado')->count(),
            'sem_interesse' => Client::where('company_id', $companyId)
                ->where('status', 'sem_interesse')->count(),
        ];
    }

    // Criar cliente
    public function create(array $data): Client
    {
        return Client::create($data);
    }

    // Atualizar cliente
    public function update(int $id, array $data): Client
    {
        $client = Client::findOrFail($id);
        $client->update($data);
        return $client->fresh();
    }

    // Alterar status com validações
    public function changeStatus(int $id, string $newStatus): Client
    {
        $client = Client::findOrFail($id);
        $currentStatus = $client->status;

        // Regra: Em Negociação exige proposta
        if ($newStatus === 'em_negociacao') {
            $hasProposal = $client->proposals()
                ->where('type', ClientProposal::TYPE_PROPOSAL)
                ->exists();
            if (!$hasProposal) {
                throw ValidationException::withMessages([
                    'status' => ['É necessário registrar uma proposta antes de mudar para Em Negociação.']
                ]);
            }
        }

        // Regra: Contrato Fechado exige proposta aprovada
        if ($newStatus === 'contrato_fechado') {
            $approvedProposal = $client->proposals()
                ->where('type', ClientProposal::TYPE_PROPOSAL)
                ->where('status', 'aprovada')
                ->first();

            if (!$approvedProposal) {
                throw ValidationException::withMessages([
                    'status' => ['É necessário ter uma proposta aprovada para fechar o contrato.']
                ]);
            }

            // Regra: Endereço obrigatório ao fechar
            if (empty($client->zip_code) || empty($client->street) ||
                empty($client->number) || empty($client->district) ||
                empty($client->city) || empty($client->state)) {
                throw ValidationException::withMessages([
                    'status' => ['O endereço do cliente deve estar completo para fechar o contrato.']
                ]);
            }

            // Converter proposta aprovada em contrato
            DB::transaction(function () use ($client, $approvedProposal, $newStatus) {
                $approvedProposal->update([
                    'type' => ClientProposal::TYPE_CONTRACT,
                    'status' => 'ativa',
                ]);
                $client->update(['status' => $newStatus]);
            });

            return $client->fresh();
        }

        $client->update(['status' => $newStatus]);
        return $client->fresh();
    }

    // Excluir cliente
    public function delete(int $id): void
    {
        $client = Client::findOrFail($id);

        if ($client->status === 'contrato_fechado') {
            throw ValidationException::withMessages([
                'client' => ['Não é possível excluir um cliente com contrato fechado.']
            ]);
        }

        // Verificar postos ativos (se tabela work_sites existir)
        try {
            $activeSites = $client->workSites()
                ->whereIn('status', ['ativo', 'em_implantacao'])
                ->count();
            if ($activeSites > 0) {
                throw ValidationException::withMessages([
                    'client' => ["Não é possível excluir. Existem {$activeSites} postos ativos."]
                ]);
            }
        } catch (\Exception $e) {
            // Se work_sites não existir ainda, ignorar verificação
            if (!str_contains($e->getMessage(), 'postos')) {
                // Tabela não existe — prosseguir com exclusão
            } else {
                throw $e;
            }
        }

        $client->delete();
    }

    // Detalhe do cliente com relações
    public function show(int $id): Client
    {
        return Client::with([
            'segment',
            'contacts',
            'proposals.items',
        ])
        ->withCount(['workSites', 'contacts', 'proposals'])
        ->findOrFail($id);
    }
}
```

**app/Modules/Clients/Services/ProposalService.php — CRIAR:**
```php
<?php
namespace App\Modules\Clients\Services;

use App\Modules\Clients\Models\ClientProposal;
use App\Modules\Clients\Models\ClientProposalItem;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ProposalService
{
    public function listByClient(int $clientId)
    {
        return ClientProposal::where('client_id', $clientId)
            ->with('items')
            ->orderBy('created_at', 'desc')
            ->get();
    }

    public function show(int $id): ClientProposal
    {
        return ClientProposal::with('items', 'client')->findOrFail($id);
    }

    public function create(int $clientId, array $data): ClientProposal
    {
        $data['client_id'] = $clientId;
        $data['type'] = ClientProposal::TYPE_PROPOSAL;
        return ClientProposal::create($data);
    }

    public function update(int $id, array $data): ClientProposal
    {
        $proposal = ClientProposal::findOrFail($id);

        // Não permitir editar contrato ativo
        if ($proposal->isContract() && $proposal->status === 'ativa') {
            throw ValidationException::withMessages([
                'proposal' => ['Não é possível editar um contrato ativo.']
            ]);
        }

        $proposal->update($data);
        return $proposal->fresh();
    }

    public function delete(int $id): void
    {
        $proposal = ClientProposal::findOrFail($id);

        if ($proposal->isContract() && $proposal->status === 'ativa') {
            throw ValidationException::withMessages([
                'proposal' => ['Não é possível excluir um contrato ativo.']
            ]);
        }

        $proposal->delete();
    }

    // Itens
    public function addItem(int $proposalId, array $data): ClientProposalItem
    {
        $data['proposal_id'] = $proposalId;
        $data['company_id'] = request()->get('company_id');
        return ClientProposalItem::create($data);
    }

    public function updateItem(int $itemId, array $data): ClientProposalItem
    {
        $item = ClientProposalItem::findOrFail($itemId);
        $item->update($data);
        return $item->fresh();
    }

    public function deleteItem(int $itemId): void
    {
        ClientProposalItem::findOrFail($itemId)->delete();
    }
}
```

**Validação CL4:**
```
[ ] ClientService.list retorna clientes paginados com contagens
[ ] ClientService.dashboard retorna contagens corretas por status
[ ] ClientService.changeStatus valida regras de transição
[ ] ClientService.changeStatus converte proposta em contrato ao fechar
[ ] ClientService.delete bloqueia exclusão de cliente com contrato
[ ] ProposalService CRUD funciona
[ ] ProposalService.addItem/updateItem/deleteItem funciona
```

---

### TAREFA CL5 — Backend: Controllers e Rotas

**Objetivo:** Criar controllers e registrar rotas.

**app/Modules/Clients/Controllers/ClientController.php — SUBSTITUIR:**
```php
<?php
namespace App\Modules\Clients\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Clients\Services\ClientService;
use App\Modules\Clients\Requests\StoreClientRequest;
use App\Modules\Clients\Requests\UpdateClientRequest;
use Illuminate\Http\Request;

class ClientController extends Controller
{
    private ClientService $service;

    public function __construct(ClientService $service)
    {
        $this->service = $service;
    }

    public function index(Request $request)
    {
        $this->checkPermission('clients.cadastro', 'view');
        $clients = $this->service->list($request->all());
        return response()->json(['data' => $clients->items(), 'meta' => [
            'current_page' => $clients->currentPage(),
            'last_page' => $clients->lastPage(),
            'per_page' => $clients->perPage(),
            'total' => $clients->total(),
        ]]);
    }

    public function dashboard()
    {
        $this->checkPermission('clients.cadastro', 'view');
        return response()->json(['data' => $this->service->dashboard()]);
    }

    public function show(int $id)
    {
        $this->checkPermission('clients.cadastro', 'view');
        $client = $this->service->show($id);
        return response()->json(['data' => $client]);
    }

    public function store(StoreClientRequest $request)
    {
        $this->checkPermission('clients.cadastro', 'create');
        $client = $this->service->create($request->validated());
        return response()->json([
            'data' => $client,
            'message' => 'Cliente cadastrado com sucesso.'
        ], 201);
    }

    public function update(UpdateClientRequest $request, int $id)
    {
        $this->checkPermission('clients.cadastro', 'update');
        $client = $this->service->update($id, $request->validated());
        return response()->json([
            'data' => $client,
            'message' => 'Cliente atualizado com sucesso.'
        ]);
    }

    public function destroy(int $id)
    {
        $this->checkPermission('clients.cadastro', 'delete');
        $this->service->delete($id);
        return response()->json(['message' => 'Cliente removido com sucesso.']);
    }

    public function changeStatus(Request $request, int $id)
    {
        $this->checkPermission('clients.cadastro', 'update');
        $request->validate(['status' => 'required|in:prospeccao,contatado,em_negociacao,contrato_fechado,sem_interesse']);
        $client = $this->service->changeStatus($id, $request->status);
        return response()->json([
            'data' => $client,
            'message' => 'Status atualizado com sucesso.'
        ]);
    }

    public function lookupCnpj(Request $request)
    {
        $this->checkPermission('clients.cadastro', 'view');
        $request->validate(['cnpj' => 'required|string']);
        $cnpjService = app(\App\Modules\Clients\Services\CnpjService::class);
        $result = $cnpjService->lookup($cnpjService->normalize($request->cnpj));
        if (!$result) {
            return response()->json(['message' => 'CNPJ não encontrado.'], 404);
        }
        return response()->json(['data' => $result]);
    }

    public function validateCnpj(Request $request)
    {
        $request->validate(['cnpj' => 'required|string']);
        $cnpjService = app(\App\Modules\Clients\Services\CnpjService::class);
        $cnpj = $cnpjService->normalize($request->cnpj);
        $isValid = $cnpjService->validate($cnpj);
        $isUnique = $cnpjService->isUnique($cnpj, $request->exclude_id, 'clients');
        return response()->json(['data' => [
            'valid' => $isValid,
            'unique' => $isUnique,
            'formatted' => $cnpjService->format($cnpj),
        ]]);
    }
}
```

**app/Modules/Clients/Controllers/ProposalController.php — CRIAR:**
```php
<?php
namespace App\Modules\Clients\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Clients\Services\ProposalService;
use Illuminate\Http\Request;

class ProposalController extends Controller
{
    private ProposalService $service;

    public function __construct(ProposalService $service)
    {
        $this->service = $service;
    }

    public function index(int $clientId)
    {
        $this->checkPermission('clients.cadastro', 'view');
        return response()->json(['data' => $this->service->listByClient($clientId)]);
    }

    public function show(int $id)
    {
        $this->checkPermission('clients.cadastro', 'view');
        return response()->json(['data' => $this->service->show($id)]);
    }

    public function store(Request $request, int $clientId)
    {
        $this->checkPermission('clients.cadastro', 'create');
        $data = $request->validate([
            'title' => 'required|string|max:255',
            'start_date' => 'required|date',
            'end_date' => 'nullable|date|after:start_date',
            'total_sites' => 'required|integer|min:1',
            'total_value' => 'required|numeric|min:0',
            'observations' => 'nullable|string',
            'status' => 'nullable|in:rascunho,enviada,em_analise,aprovada',
        ]);
        $proposal = $this->service->create($clientId, $data);
        return response()->json([
            'data' => $proposal->load('items'),
            'message' => 'Proposta criada com sucesso.'
        ], 201);
    }

    public function update(Request $request, int $id)
    {
        $this->checkPermission('clients.cadastro', 'update');
        $data = $request->validate([
            'title' => 'sometimes|string|max:255',
            'start_date' => 'sometimes|date',
            'end_date' => 'nullable|date',
            'total_sites' => 'sometimes|integer|min:1',
            'total_value' => 'sometimes|numeric|min:0',
            'observations' => 'nullable|string',
            'status' => 'nullable|in:rascunho,enviada,em_analise,aprovada,cancelada',
        ]);
        $proposal = $this->service->update($id, $data);
        return response()->json([
            'data' => $proposal->load('items'),
            'message' => 'Proposta atualizada com sucesso.'
        ]);
    }

    public function destroy(int $id)
    {
        $this->checkPermission('clients.cadastro', 'delete');
        $this->service->delete($id);
        return response()->json(['message' => 'Proposta removida com sucesso.']);
    }

    // Itens
    public function addItem(Request $request, int $proposalId)
    {
        $this->checkPermission('clients.cadastro', 'create');
        $data = $request->validate([
            'service_name' => 'required|string|max:255',
            'quantity' => 'required|integer|min:1',
            'shift_info' => 'nullable|string|max:255',
            'scale_info' => 'nullable|string|max:255',
            'unit_value' => 'nullable|numeric|min:0',
            'total_value' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string',
        ]);
        $item = $this->service->addItem($proposalId, $data);
        return response()->json(['data' => $item, 'message' => 'Serviço adicionado.'], 201);
    }

    public function updateItem(Request $request, int $itemId)
    {
        $this->checkPermission('clients.cadastro', 'update');
        $data = $request->validate([
            'service_name' => 'sometimes|string|max:255',
            'quantity' => 'sometimes|integer|min:1',
            'shift_info' => 'nullable|string|max:255',
            'scale_info' => 'nullable|string|max:255',
            'unit_value' => 'nullable|numeric|min:0',
            'total_value' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string',
        ]);
        $item = $this->service->updateItem($itemId, $data);
        return response()->json(['data' => $item, 'message' => 'Serviço atualizado.']);
    }

    public function deleteItem(int $itemId)
    {
        $this->checkPermission('clients.cadastro', 'delete');
        $this->service->deleteItem($itemId);
        return response()->json(['message' => 'Serviço removido.']);
    }
}
```

**app/Modules/Clients/Routes/api.php — SUBSTITUIR:**
```php
<?php
use Illuminate\Support\Facades\Route;
use App\Modules\Clients\Controllers\ClientController;
use App\Modules\Clients\Controllers\ClientContactController;
use App\Modules\Clients\Controllers\ProposalController;
use App\Modules\Clients\Controllers\ClientSegmentController;

Route::middleware(['auth:sanctum', 'company'])->prefix('v1')->group(function () {

    // Dashboard
    Route::get('clients/dashboard', [ClientController::class, 'dashboard']);

    // Clientes
    Route::get('clients', [ClientController::class, 'index']);
    Route::post('clients', [ClientController::class, 'store']);
    Route::get('clients/{id}', [ClientController::class, 'show']);
    Route::put('clients/{id}', [ClientController::class, 'update']);
    Route::delete('clients/{id}', [ClientController::class, 'destroy']);
    Route::put('clients/{id}/status', [ClientController::class, 'changeStatus']);

    // Contatos
    Route::get('clients/{clientId}/contacts', [ClientContactController::class, 'index']);
    Route::post('clients/{clientId}/contacts', [ClientContactController::class, 'store']);
    Route::put('client-contacts/{id}', [ClientContactController::class, 'update']);
    Route::delete('client-contacts/{id}', [ClientContactController::class, 'destroy']);
    Route::put('client-contacts/{id}/set-main', [ClientContactController::class, 'setMain']);

    // Propostas e Contratos
    Route::get('clients/{clientId}/proposals', [ProposalController::class, 'index']);
    Route::post('clients/{clientId}/proposals', [ProposalController::class, 'store']);
    Route::get('client-proposals/{id}', [ProposalController::class, 'show']);
    Route::put('client-proposals/{id}', [ProposalController::class, 'update']);
    Route::delete('client-proposals/{id}', [ProposalController::class, 'destroy']);

    // Itens da proposta
    Route::post('client-proposals/{proposalId}/items', [ProposalController::class, 'addItem']);
    Route::put('client-proposal-items/{id}', [ProposalController::class, 'updateItem']);
    Route::delete('client-proposal-items/{id}', [ProposalController::class, 'deleteItem']);

    // Segmentos
    Route::apiResource('client-segments', ClientSegmentController::class);

    // CNPJ
    Route::post('cnpj/lookup', [ClientController::class, 'lookupCnpj']);
    Route::post('cnpj/validate', [ClientController::class, 'validateCnpj']);
});
```

**FormRequests — CRIAR/AJUSTAR:**

**StoreClientRequest.php:**
```php
public function rules(): array
{
    return [
        'name' => 'required|string|max:255',
        'cnpj' => 'nullable|string|size:14',
        'razao_social' => 'nullable|string|max:255',
        'nome_fantasia' => 'nullable|string|max:255',
        'segment_id' => 'nullable|exists:client_segments,id',
        'status' => 'nullable|in:prospeccao,contatado,em_negociacao,contrato_fechado,sem_interesse',
        'zip_code' => 'nullable|string|max:10',
        'street' => 'nullable|string|max:255',
        'number' => 'nullable|string|max:30',
        'complement' => 'nullable|string|max:255',
        'district' => 'nullable|string|max:150',
        'city' => 'nullable|string|max:150',
        'state' => 'nullable|string|size:2',
        'notes' => 'nullable|string',
    ];
}
```

**UpdateClientRequest.php:**
```php
public function rules(): array
{
    return [
        'name' => 'sometimes|string|max:255',
        'cnpj' => 'nullable|string|size:14',
        'razao_social' => 'nullable|string|max:255',
        'nome_fantasia' => 'nullable|string|max:255',
        'segment_id' => 'nullable|exists:client_segments,id',
        'zip_code' => 'nullable|string|max:10',
        'street' => 'nullable|string|max:255',
        'number' => 'nullable|string|max:30',
        'complement' => 'nullable|string|max:255',
        'district' => 'nullable|string|max:150',
        'city' => 'nullable|string|max:150',
        'state' => 'nullable|string|size:2',
        'notes' => 'nullable|string',
    ];
}
```

NOTA: O campo `status` NÃO está no UpdateClientRequest.
A mudança de status é feita EXCLUSIVAMENTE pelo endpoint `PUT /clients/{id}/status`
via `changeStatus()` que aplica as regras de transição.
O formulário de edição NÃO permite mudar o status diretamente.

**Validação CL5:**
```
[ ] GET /api/v1/clients retorna listagem paginada
[ ] GET /api/v1/clients/dashboard retorna contagens por status
[ ] POST /api/v1/clients cria cliente com apenas nome
[ ] GET /api/v1/clients/{id} retorna detalhe com relações
[ ] PUT /api/v1/clients/{id} edita cliente
[ ] PUT /api/v1/clients/{id}/status muda status com validação
[ ] DELETE /api/v1/clients/{id} faz soft delete com validação
[ ] POST /api/v1/clients/{id}/proposals cria proposta
[ ] POST /api/v1/client-proposals/{id}/items adiciona item
[ ] Mudar para em_negociacao sem proposta retorna 422
[ ] Mudar para contrato_fechado sem proposta aprovada retorna 422
[ ] Mudar para contrato_fechado sem endereço retorna 422
[ ] Mudar para contrato_fechado converte proposta em contrato
[ ] Permissões clients.cadastro aplicadas em todos os endpoints
```

---

### TAREFA CL6 — Frontend: Services

**Objetivo:** Criar/ajustar services do frontend.

**frontend/services/clientService.ts — SUBSTITUIR:**
```typescript
import api from './api';

export interface Client {
  id: number;
  name: string;
  cnpj?: string;
  razao_social?: string;
  nome_fantasia?: string;
  segment?: { id: number; name: string };
  segment_id?: number;
  status: string;
  zip_code?: string;
  street?: string;
  number?: string;
  complement?: string;
  district?: string;
  city?: string;
  state?: string;
  notes?: string;
  work_sites_count?: number;
  contacts_count?: number;
  proposals_count?: number;
  created_by_name?: string;
  created_at?: string;
  updated_by_name?: string;
  updated_at?: string;
}

export interface ClientDashboard {
  prospeccao: number;
  contatado: number;
  em_negociacao: number;
  contrato_fechado: number;
  sem_interesse: number;
}

export const clientService = {
  list: (params?: any) => api.get('/clients', { params }),
  dashboard: () => api.get('/clients/dashboard'),
  get: (id: number) => api.get(`/clients/${id}`),
  create: (data: Partial<Client>) => api.post('/clients', data),
  update: (id: number, data: Partial<Client>) => api.put(`/clients/${id}`, data),
  delete: (id: number) => api.delete(`/clients/${id}`),
  changeStatus: (id: number, status: string) =>
    api.put(`/clients/${id}/status`, { status }),
};
```

**frontend/services/proposalService.ts — CRIAR:**
```typescript
import api from './api';

export interface Proposal {
  id: number;
  client_id: number;
  type: number; // 1=Proposta, 2=Contrato
  type_label?: string;
  title: string;
  start_date: string;
  end_date?: string;
  total_sites: number;
  total_value: number;
  observations?: string;
  status: string;
  items?: ProposalItem[];
  created_by_name?: string;
  created_at?: string;
  updated_by_name?: string;
  updated_at?: string;
}

export interface ProposalItem {
  id: number;
  proposal_id: number;
  service_name: string;
  quantity: number;
  shift_info?: string;
  scale_info?: string;
  unit_value?: number;
  total_value?: number;
  notes?: string;
}

export const proposalService = {
  listByClient: (clientId: number) =>
    api.get(`/clients/${clientId}/proposals`),
  get: (id: number) => api.get(`/client-proposals/${id}`),
  create: (clientId: number, data: Partial<Proposal>) =>
    api.post(`/clients/${clientId}/proposals`, data),
  update: (id: number, data: Partial<Proposal>) =>
    api.put(`/client-proposals/${id}`, data),
  delete: (id: number) => api.delete(`/client-proposals/${id}`),

  // Itens
  addItem: (proposalId: number, data: Partial<ProposalItem>) =>
    api.post(`/client-proposals/${proposalId}/items`, data),
  updateItem: (itemId: number, data: Partial<ProposalItem>) =>
    api.put(`/client-proposal-items/${itemId}`, data),
  deleteItem: (itemId: number) =>
    api.delete(`/client-proposal-items/${itemId}`),
};
```

**Validação CL6:**
```
[ ] clientService compila sem erro
[ ] proposalService compila sem erro
[ ] Tipos TypeScript definidos para Client, Proposal, ProposalItem
[ ] next build sem erro
```

---

### TAREFA CL7 — Frontend: Dashboard e Listagem

**Objetivo:** Implementar a tela principal do módulo Comercial > Clientes.

**Arquivo: frontend/app/(main)/comercial/clientes/page.tsx — SUBSTITUIR COMPLETAMENTE**

**Layout da tela — de cima para baixo:**

**1. Header da página:**
```
Título: "Clientes"
Subtítulo: "Gerencie seu pipeline comercial"
Botão direita: "Novo Cliente" (abre modal de cadastro)
```

**2. Cards do dashboard — 5 cards em linha horizontal:**
```
┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│  Prospecção   │ │  Contatado   │ │ Em Negociação│ │   Fechados   │ │Sem Interesse │
│     15       │ │      8       │ │      5       │ │     10       │ │      3       │
│  badge azul  │ │ badge ciano  │ │badge amarelo │ │ badge verde  │ │ badge cinza  │
└──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘
```

Comportamento dos cards:
- Cada card é clicável
- Ao clicar, filtra a listagem abaixo pelo status correspondente
- Card ativo tem borda destacada (border-2 na cor do badge)
- Clicar no card já ativo remove o filtro (mostra todos)
- Contagens carregam via GET /api/v1/clients/dashboard
- Atualizar contagens ao criar, editar ou excluir cliente

Cores dos badges (usar classes CSS do projeto ou definir):
- Prospecção: bg-blue-100 text-blue-800
- Contatado: bg-cyan-100 text-cyan-800
- Em Negociação: bg-yellow-100 text-yellow-800
- Contrato Fechado: bg-green-100 text-green-800
- Sem Interesse: bg-gray-100 text-gray-800

**3. Barra de filtros — abaixo dos cards:**
```
[Campo de busca: "Buscar por nome, razão social ou CNPJ..."]
[Dropdown: Segmento]
```
O filtro de status é feito pelos cards — não repetir dropdown de status.

**4. Listagem expansível — abaixo dos filtros:**

Grid com colunas:
```
Nome do cliente | Segmento | Status (badge) | Postos | Ações
```

Coluna Ações — 3 botões com tooltip:
- [▼] Expandir/colapsar — mostra postos vinculados
- [Editar] — navega para /comercial/clientes/{id}
- [Excluir] — modal de confirmação

Comportamento da expansão:
- Ao clicar em [▼], a linha expande para baixo mostrando os postos
- Se não tiver postos, mostra texto: "Nenhum posto vinculado"
- Se tiver postos, mostra grid interno:
```
  ├── Nome do posto    | Cidade/UF    | Status (badge) | Colaboradores | [Ver]
  ├── Nome do posto    | Cidade/UF    | Status (badge) | Colaboradores | [Ver]
  └── Nome do posto    | Cidade/UF    | Status (badge) | Colaboradores | [Ver]
```
- Botão [Ver] nos postos: desabilitado nesta versão (tooltip: "Disponível em breve")
- Quantidade de colaboradores: mostrar "—" por enquanto (dados virão do módulo de alocação)

Paginação: 20 registros por página. Componente de paginação padrão do projeto.

**5. Modal de Novo Cliente:**

Ao clicar "Novo Cliente", abre modal com formulário:
```
Campos:
- Nome (obrigatório) — placeholder: "Nome de identificação do cliente"
- CNPJ (opcional) — com botão "Consultar" (CnpjLookupField)
- Razão social (opcional) — preenchido pela consulta CNPJ
- Nome fantasia (opcional) — preenchido pela consulta CNPJ
- Segmento (dropdown) — busca de client_segments
- Observações (textarea, opcional)

Botões:
- "Cancelar" — fecha modal sem salvar
- "Salvar" — salva e fecha modal. Atualiza listagem e dashboard.
```

NOTA: O modal de criação NÃO tem campo de status — cria sempre como "prospeccao".
NOTA: O modal de criação NÃO tem campos de endereço — endereço é preenchido na edição.
NOTA: O formulário é SIMPLES — poucos campos para cadastro rápido de prospecção.

**Bloco informativo no topo do modal:**
```
💡 Cadastre aqui o cliente que sua empresa prospecta ou atende.
O nome é a única informação obrigatória — preencha o restante conforme
as informações estiverem disponíveis.
```
Fundo azul claro, ícone de informação. Pode ser fechado (state local).

**Validação CL7:**
```
[ ] Dashboard carrega com contagens corretas
[ ] Cards filtram a listagem ao clicar
[ ] Card ativo tem borda destacada
[ ] Clicar no card ativo remove filtro
[ ] Busca por nome, razão social e CNPJ funciona
[ ] Filtro por segmento funciona
[ ] Listagem mostra clientes com status em badge colorido
[ ] Expansão mostra postos vinculados (ou "Nenhum posto vinculado")
[ ] Botão Editar navega para detalhe do cliente
[ ] Botão Excluir abre confirmação e exclui
[ ] Modal "Novo Cliente" abre com formulário simples
[ ] Criar cliente com apenas nome funciona
[ ] Consulta CNPJ preenche dados automaticamente
[ ] Após criar, listagem e dashboard atualizam
[ ] Paginação funciona
```

---

### TAREFA CL8 — Frontend: Detalhe do cliente com abas

**Objetivo:** Implementar a tela de detalhe/edição do cliente.

**Arquivo: frontend/app/(main)/comercial/clientes/[clientId]/page.tsx — CRIAR**

**Layout da tela — de cima para baixo:**

**1. Breadcrumb:**
```
Clientes > [Nome do cliente]
```
"Clientes" é clicável e volta para a listagem.

**2. Header:**
```
Nome do cliente (h1)
Badge de status (colorido conforme a cor definida)
Dropdown de mudança de status ao lado do badge:
  - Ao clicar no badge, abre dropdown com os status possíveis
  - Ao selecionar novo status, sistema valida regras de transição
  - Se validar, muda o status
  - Se não validar, mostra mensagem de erro (toast ou alert)
```

**3. Abas — 4 abas:**

**Aba 1 — Dados do Cliente**

Formulário de edição com TODOS os campos:
```
Seção "Identificação":
- Nome (obrigatório)
- CNPJ (opcional, CnpjLookupField com botão Consultar)
- Razão social (opcional)
- Nome fantasia (opcional)
- Segmento (dropdown)

Seção "Endereço":
- CEP (CepLookupField com busca automática ViaCEP)
- Rua
- Número
- Complemento
- Bairro
- Cidade
- UF (dropdown com 27 estados)

Seção "Observações":
- Textarea

Rodapé:
- AuditFooter: "Cadastrado por [nome] em [data] | Última alteração por [nome] em [data]"

Botão: "Salvar alterações"
```

NOTA: O campo Status NÃO aparece no formulário de edição.
A mudança de status é feita EXCLUSIVAMENTE pelo dropdown no header.

**Aba 2 — Contatos**

Grid com contatos do cliente:
```
Colunas: Nome | Cargo | Email | Telefone | Celular | WhatsApp (ícone) | Principal (badge) | Ações
Ações: Editar (modal), Excluir (confirmação), Definir Principal
```

Botão "Novo Contato" acima do grid — abre modal:
```
Campos do modal:
- Nome (obrigatório)
- Cargo (texto livre — ex: "Gerente Operacional")
- Email (opcional, email válido)
- Telefone (opcional)
- Celular (opcional)
- É WhatsApp? (toggle)
- Observações (textarea, opcional)
```

Set main: ao clicar "Definir Principal", marca o contato e desmarca o anterior.
WhatsApp: ícone verde na coluna quando is_whatsapp = true.

**Aba 3 — Propostas / Contratos**

Grid com propostas e contratos do cliente:
```
Colunas: Título | Tipo (badge: "Proposta" azul / "Contrato" verde) | Status (badge) | Valor Total | Postos | Data Início | Ações
Ações: Abrir (navega ou expande), Excluir (com confirmação)
```

Botão "Nova Proposta" acima do grid — abre formulário (modal grande ou página):

**Formulário de Proposta:**
```
Seção "Dados da Proposta":
- Título (obrigatório) — placeholder: "Ex: Proposta Super Max 2025"
- Data de início (obrigatório)
- Data de fim (opcional) — se vazio = indeterminado
- Quantidade de postos (obrigatório, numérico)
- Valor total mensal (obrigatório, moeda R$)
- Status (dropdown: rascunho, enviada, em_analise, aprovada)
- Observações (textarea)

Seção "Serviços" — grid inline:
- Colunas: Serviço | Quantidade | Turno Previsto | Escala Prevista | Valor Unit. | Valor Total | Ações
- Botão "Adicionar Serviço" no final do grid
- Cada linha editável inline (não modal)
- Botão remover por linha (ícone lixeira)
- Campos por linha:
  - Serviço (texto — ex: "Limpeza")
  - Quantidade (número — ex: 15)
  - Turno Previsto (texto — ex: "Diurno 07h-15h")
  - Escala Prevista (texto — ex: "5x2")
  - Valor Unitário (moeda, opcional)
  - Valor Total do Item (moeda, opcional — pode ser calculado)
  
Botão: "Salvar Proposta"
```

O campo "Tipo" NÃO é editável — é sempre "Proposta" ao criar.
Vira "Contrato" automaticamente quando o status do cliente muda para "contrato_fechado".

Badges de status da proposta:
- rascunho: cinza
- enviada: azul
- em_analise: amarelo
- aprovada: verde
- ativa: verde escuro (só contratos)
- cancelada: vermelho

**Aba 4 — Postos**

Grid somente leitura com postos vinculados:
```
Colunas: Nome | Cidade/UF | Status (badge) | Colaboradores
```
Sem botão de criar. Sem ações de editar.
Texto informativo se não tiver postos: "Nenhum posto de trabalho vinculado a este cliente."
Nota abaixo: "Postos de trabalho são gerenciados no módulo Operacional."

Os dados vêm do endpoint GET /api/v1/clients/{id} que já inclui workSites via relação.
Se a tabela work_sites não tiver dados ou não existir, mostrar grid vazio sem erro.

**Validação CL8:**
```
[ ] Breadcrumb funciona e volta para listagem
[ ] Header mostra nome e badge de status
[ ] Dropdown de status muda status com validação
[ ] Mudar para em_negociacao sem proposta mostra erro
[ ] Mudar para contrato_fechado sem proposta aprovada mostra erro
[ ] Mudar para contrato_fechado sem endereço mostra erro
[ ] Mudar para contrato_fechado converte proposta e muda status
[ ] Aba Dados com formulário completo — salvar funciona
[ ] CnpjLookupField consulta e preenche dados
[ ] CepLookupField busca e preenche endereço
[ ] AuditFooter mostra dados de criação e alteração
[ ] Aba Contatos — CRUD via modal funciona
[ ] Set main de contato funciona
[ ] WhatsApp aparece como ícone
[ ] Aba Propostas — criar proposta com itens funciona
[ ] Itens de serviço inline — adicionar e remover funciona
[ ] Badge de tipo (Proposta/Contrato) aparece corretamente
[ ] Aba Postos mostra dados somente leitura ou grid vazio
[ ] Campo status NÃO aparece no formulário de edição
```

---

## VALIDAÇÃO FINAL — APÓS TODAS AS TAREFAS

```
[ ] next build compila sem erro
[ ] php artisan migrate executa sem erro
[ ] Menu Comercial > Clientes carrega o dashboard
[ ] Cards do dashboard mostram contagens corretas
[ ] Cards filtram a listagem
[ ] Criar cliente com apenas nome funciona (prospecção rápida)
[ ] Listagem expande mostrando postos vinculados
[ ] Detalhe do cliente com 4 abas funciona
[ ] Mudança de status respeita TODAS as regras de transição
[ ] Conversão automática proposta → contrato funciona
[ ] CRUD de contatos funciona
[ ] CRUD de propostas com itens de serviço funciona
[ ] Busca e filtros funcionam
[ ] Auditoria visível em todos os formulários
[ ] Permissões clients.cadastro aplicadas
[ ] Nenhuma referência a client_groups no frontend
[ ] Nenhuma funcionalidade de postos no módulo Comercial
[ ] O menu não mostra "Postos de Trabalho" no Comercial
```

---

## RESTRIÇÕES ABSOLUTAS

- NÃO implementar nada de Postos de Trabalho neste módulo
- NÃO criar telas de CRUD de postos
- NÃO criar menu de postos no Comercial
- NÃO tomar decisões de layout não especificadas
- NÃO adicionar campos não listados nos formulários
- NÃO mudar nomes de endpoints ou parâmetros
- NÃO implementar comunicação com módulo Operacional (será definido depois)
- A aba Postos no detalhe do cliente é SOMENTE LEITURA
- O status do cliente é mudado EXCLUSIVAMENTE pelo dropdown no header, NUNCA pelo formulário
- Reportar QUALQUER dúvida ou conflito ANTES de implementar
