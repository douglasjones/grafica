<?php

namespace App\Modules\Materials\Requests;

/**
 * SPEC GRAF-BASE-01 §3.1 — atualização de categoria de materiais.
 *
 * Mesmas regras do cadastro: o nome continua único por empresa.
 */
class UpdateMaterialCategoryRequest extends StoreMaterialCategoryRequest
{
}
