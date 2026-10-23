<?php

namespace App\Modules\Commercial\Requests;

/**
 * SPEC GRAF-COM-02 §3.2/§3.3 — atualização de item do catálogo.
 * SPEC GRAF-COM-02.1 §3 — tipagem de valor por característica (mesmas regras
 * do cadastro, herdadas de `StoreCatalogItemRequest`).
 *
 * Mesmas regras do cadastro; o item é resolvido por `id` dentro da empresa do
 * contexto. A árvore de características é sincronizada pelo serviço
 * (mantém ids existentes, remove o que saiu e cria o que entrou).
 */
class UpdateCatalogItemRequest extends StoreCatalogItemRequest
{
}
