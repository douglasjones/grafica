<?php

namespace App\Modules\Commercial\Requests;

/**
 * SPEC GRAF-COM-02 §3.1 — atualização de categoria do catálogo.
 *
 * Mesmas regras do cadastro; o registro é sempre resolvido por `id` dentro da
 * empresa do contexto (nunca por id isolado).
 */
class UpdateCatalogCategoryRequest extends StoreCatalogCategoryRequest
{
}
