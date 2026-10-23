<?php

namespace App\Modules\Materials\Requests;

/**
 * SPEC GRAF-BASE-01 §3.2 — atualização de material/insumo gráfico.
 *
 * Mesmas regras do cadastro: o código continua único por empresa e o custo é
 * obrigatório (o histórico de custo é gerado pelo serviço quando o valor muda).
 */
class UpdateMaterialRequest extends StoreMaterialRequest
{
}
