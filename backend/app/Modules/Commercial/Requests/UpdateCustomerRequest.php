<?php

namespace App\Modules\Commercial\Requests;

/**
 * SPEC GRAF-COM-01 §4 — atualização do cadastro de cliente.
 *
 * A atualização é um PUT completo: os mesmos campos obrigatórios do cadastro
 * continuam obrigatórios (evita "salvar parcialmente" um cliente sem CPF/CNPJ
 * ou sem telefone). `address` e `contacts`, quando presentes, substituem os
 * dados atuais do cliente dentro da mesma transação.
 */
class UpdateCustomerRequest extends StoreCustomerRequest
{
}
