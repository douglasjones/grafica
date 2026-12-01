<?php

namespace App\Modules\Commercial\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Commercial\Presenters\QuotePresenter;
use App\Modules\Commercial\Requests\QuoteIndexRequest;
use App\Modules\Commercial\Requests\StoreQuoteItemRequest;
use App\Modules\Commercial\Requests\StoreQuoteRequest;
use App\Modules\Commercial\Services\QuoteItemPreviewService;
use App\Modules\Commercial\Services\QuoteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * GRAF-COM-B2-ORC-01 — HTTP do **orçamento em rascunho**.
 *
 * Sete rotas no `GRAF-COM-B2-ORC-FINAL-01` (três do ORC-01 + quatro do ciclo
 * completo do rascunho):
 *
 * | Rota | Operação | Permissão | Resposta |
 * | --- | --- | --- | --- |
 * | `GET /api/v1/commercial/quotes` | lista paginada (`D-AUD-04`) | `commercial.quotes,view` | `200` |
 * | `POST /api/v1/commercial/quotes` | abre o rascunho | `commercial.quotes,create` | `201` |
 * | `POST /api/v1/commercial/quotes/preview` | custo e preço sem gravar (`D-AUD-07`/`08`) | `commercial.quotes,view` | `200` |
 * | `GET /api/v1/commercial/quotes/{id}` | lê rascunho, linhas e valores congelados | `commercial.quotes,view` | `200` |
 * | `POST /api/v1/commercial/quotes/{id}/items` | inclui uma linha (congela custo e preço) | `commercial.quotes,create` | `201` |
 * | `DELETE /api/v1/commercial/quotes/{id}/items/{item}` | remove a linha e recalcula (`D-AUD-05`) | `commercial.quotes,create` | `200` |
 * | `PATCH /api/v1/commercial/quotes/{id}/discard` | descarte lógico (`D-AUD-06`) | `commercial.quotes,create` | `200` |
 *
 * **O que continua fora, e é deliberado:** `PUT`/`PATCH` do cabeçalho (o
 * rascunho nasce vazio e não edita cliente nesta entrega), `DELETE` do orçamento
 * (descarte é lógico) e qualquer rota que numere, desconte, dê vigência, envie
 * ou aprove (`P-AUD-05`/`P-AUD-06` seguem em aberto).
 *
 * **`create` nas duas escritas:** incluir item **cria** linha no agregado — não
 * altera uma linha existente —, então a autorização é a de criação, coerente
 * com `POST /` do próprio recurso. `can_update` fica reservado no
 * provisionamento para a edição que virá depois, sem liberar hoje uma escrita
 * que não existe.
 *
 * Controller **fino**, como os vizinhos: transporte no `Request`, resolução de
 * empresa/configuração/catálogo/snapshots/totais/auditoria no
 * {@see QuoteService} e resposta no {@see QuotePresenter}. Esta classe **não**
 * calcula, **não** consulta banco e **não** decide se a linha é gravável.
 *
 * **`company_id` nunca vem do payload nem da query**: sai do `CompanyContext`
 * (`company.context`) e os dois `Request` recusam o campo se o cliente o enviar
 * (§8.4/§8.6). Orçamento de outra empresa é **indistinguível** de inexistente
 * (`404 quote.not_found`), porque o escopo é aplicado na consulta, no serviço.
 *
 * **Sem `try/catch` para `QuoteException`:** ela carrega `code`, `errors` e
 * `status` no envelope de §11.3 e se renderiza sozinha. As falhas de
 * configuração (`404 configuration.not_found`), de custo (`409`/`422` do motor)
 * e de precificação (`422 pricing.*`) também propagam como estão: traduzi-las
 * aqui destruiria o diagnóstico específico, e a transação do serviço desfaz a
 * linha de qualquer forma.
 */
class QuoteController extends Controller
{
    /** Funcionalidade do escopo (`migrations-core`, provisionada nesta entrega). */
    public const MODULE_SLUG = 'commercial.quotes';

    public function __construct(
        private readonly QuoteService $quoteService,
        private readonly QuoteItemPreviewService $previewService,
        private readonly QuotePresenter $presenter,
    ) {
    }

    /**
     * `GET /api/v1/commercial/quotes` — listagem paginada (`D-AUD-04`).
     *
     * `200` com `data` (resumos) e `meta` de paginação. `403` sem
     * `commercial.quotes,view`. A lista é o que devolve ao vendedor a capacidade
     * de **retomar** um rascunho: até esta entrega o único caminho era digitar a
     * identificação interna.
     */
    public function index(QuoteIndexRequest $request): JsonResponse
    {
        $paginator = $this->quoteService->paginate($this->companyId($request), $request->validated());

        return response()->json([
            'data' => array_map(
                fn ($quote): array => $this->presenter->toSummaryArray($quote),
                $paginator->items()
            ),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    /**
     * `POST /api/v1/commercial/quotes/preview` — custo e preço **sem gravar**
     * (`D-AUD-07`/`D-AUD-08`).
     *
     * Corpo idêntico ao da inclusão (`StoreQuoteItemRequest`): a mesma entrada é
     * o que permite comparar a prévia com o que a gravação congela. `200` mesmo
     * com custo bloqueado — o motivo vai em `data.cost.blockers` —, porque o
     * operador precisa saber **por que** não há número antes de tentar gravar.
     * `422 pricing.*` sobe como erro: falta de política é decisão de preço, não
     * resultado de cálculo, e a tela oferece o próximo passo a partir do `code`.
     *
     * Permissão `commercial.quotes,view`: o vendedor simula sem poder alterar
     * configuração nem política (`P-AUD-04`, escopo da decisão do Gerente).
     */
    public function preview(StoreQuoteItemRequest $request): JsonResponse
    {
        return response()->json([
            'data' => $this->previewService->preview($this->companyId($request), $request->validated()),
        ]);
    }

    /**
     * `POST /api/v1/commercial/quotes` — abre o rascunho.
     *
     * `201` com o recurso no mesmo formato do `GET` (`items` vazia) e
     * `message`, porque é ato de criação, não leitura.
     */
    public function store(StoreQuoteRequest $request): JsonResponse
    {
        $quote = $this->quoteService->create(
            $this->companyId($request),
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->toArray($quote->load('items')),
            'message' => 'Orçamento criado em rascunho.',
        ], Response::HTTP_CREATED);
    }

    /**
     * `GET /api/v1/commercial/quotes/{id}` — leitura do rascunho.
     *
     * `200` com o mesmo `data` do `POST`, sem `message`: é leitura, não ato.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $quote = $this->quoteService->find($this->companyId($request), $id);

        return response()->json(['data' => $this->presenter->toArray($quote)]);
    }

    /**
     * `POST /api/v1/commercial/quotes/{id}/items` — inclui a linha.
     *
     * `201` com **dois** recursos: o orçamento já com os totais recalculados
     * (`quote`) e a linha recém-criada com os snapshots carregados (`item`).
     * Devolver os dois evita uma segunda chamada para saber o novo total e deixa
     * explícito qual snapshot de custo gerou qual snapshot de preço.
     */
    public function storeItem(StoreQuoteItemRequest $request, int $id): JsonResponse
    {
        $result = $this->quoteService->addItem(
            $this->companyId($request),
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => [
                'quote' => $this->presenter->toArray(
                    $result['quote']->load(['items.costSnapshot', 'items.priceSnapshot'])
                ),
                'item' => $this->presenter->itemToArray($result['item']),
            ],
            'message' => 'Item incluído no orçamento.',
        ], Response::HTTP_CREATED);
    }

    /**
     * `DELETE /api/v1/commercial/quotes/{id}/items/{item}` — remove a linha e
     * devolve o cabeçalho **já recalculado** (`D-AUD-05`).
     *
     * `200` com `data.quote` (totais novos, somados pelo servidor) e
     * `data.removed_item_id`: a tela adota o que voltou em vez de subtrair por
     * conta própria. `404 quote.item_not_found` cobre linha inexistente **ou**
     * de outro orçamento/empresa; `409 quote.not_editable` cobre rascunho já
     * descartado.
     *
     * Permissão `create`, como na inclusão: remover linha é ato sobre o
     * agregado em formação, coerente com `P-AUD-02` (rascunho é registro, não
     * compromisso — categoria A).
     */
    public function destroyItem(Request $request, int $id, int $item): JsonResponse
    {
        $result = $this->quoteService->removeItem(
            $this->companyId($request),
            $id,
            $item,
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => [
                'quote' => $this->presenter->toArray(
                    $result['quote']->load(['items.costSnapshot', 'items.priceSnapshot'])
                ),
                'removed_item_id' => $result['removed_item_id'],
            ],
            'message' => 'Item removido do orçamento.',
        ]);
    }

    /**
     * `PATCH /api/v1/commercial/quotes/{id}/discard` — encerra o rascunho
     * (`D-AUD-06`).
     *
     * `200` com o recurso e `status = discarded`. Descarte **lógico**: o
     * orçamento continua legível por `GET`, sai da listagem padrão e recusa
     * mutação (`409 quote.not_editable`). Repetir é idempotente — o serviço não
     * escreve nem audita duas vezes.
     *
     * Permissão `create` (`P-AUD-03`): quem cria o rascunho pode encerrá-lo; a
     * leitura (`view`) não basta, porque descartar muda estado.
     */
    public function discard(Request $request, int $id): JsonResponse
    {
        $quote = $this->quoteService->discard(
            $this->companyId($request),
            $id,
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->toArray($quote->load(['items.costSnapshot', 'items.priceSnapshot'])),
            'message' => 'Orçamento descartado.',
        ]);
    }

    /** Empresa do contexto autenticado (`company.context`), nunca do payload. */
    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
