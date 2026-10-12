<?php

namespace App\Modules\Cpanel\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class CnpjLookupService
{
    public function lookup(string $cnpj): array
    {
        $digits = preg_replace('/\D/', '', $cnpj) ?? '';

        if (!$this->isValidCnpj($digits)) {
            throw new RuntimeException('CNPJ em formato inválido.');
        }

        $response = Http::acceptJson()
            ->timeout(15)
            ->get("https://www.receitaws.com.br/v1/cnpj/{$digits}");

        if (!$response->successful()) {
            throw new RuntimeException('Falha ao consultar o CNPJ.');
        }

        $payload = $response->json();

        if (!is_array($payload)) {
            throw new RuntimeException('Resposta inválida da consulta de CNPJ.');
        }

        if (($payload['status'] ?? null) !== 'OK') {
            throw new RuntimeException((string) ($payload['message'] ?? 'CNPJ não encontrado.'));
        }

        $qsa = is_array($payload['qsa'] ?? null) ? $payload['qsa'] : [];
        $atividadePrincipal = is_array($payload['atividade_principal'] ?? null) ? $payload['atividade_principal'] : [];
        $atividadesSecundarias = is_array($payload['atividades_secundarias'] ?? null) ? $payload['atividades_secundarias'] : [];

        [$telefone1, $telefone2] = $this->splitPhones((string) ($payload['telefone'] ?? ''));

        return [
            'cnpj' => $digits,
            'tipo' => (string) ($payload['tipo'] ?? ''),
            'porte' => (string) ($payload['porte'] ?? ''),
            'abertura' => (string) ($payload['abertura'] ?? ''),
            'atividade_principal' => (string) ($atividadePrincipal[0]['text'] ?? ''),
            'atividade_secundaria' => (string) ($atividadesSecundarias[0]['text'] ?? ''),
            'razao_social' => (string) ($payload['nome'] ?? ''),
            'nome_fantasia' => (string) ($payload['fantasia'] ?? ''),
            'socios' => array_values(array_filter([
                $qsa[0]['nome'] ?? null,
                $qsa[1]['nome'] ?? null,
                $qsa[2]['nome'] ?? null,
            ])),
            'email' => (string) ($payload['email'] ?? ''),
            'telefone_1' => $telefone1,
            'telefone_2' => $telefone2,
            'endereco' => [
                'cep' => preg_replace('/\D/', '', (string) ($payload['cep'] ?? '')) ?? '',
                'logradouro' => (string) ($payload['logradouro'] ?? ''),
                'numero' => (string) ($payload['numero'] ?? ''),
                'complemento' => (string) ($payload['complemento'] ?? ''),
                'bairro' => (string) ($payload['bairro'] ?? ''),
                'cidade' => (string) ($payload['municipio'] ?? ''),
                'uf' => (string) ($payload['uf'] ?? ''),
            ],
        ];
    }

    public function isValidCnpj(string $cnpj): bool
    {
        if (!preg_match('/^\d{14}$/', $cnpj) || preg_match('/^(\d)\1{13}$/', $cnpj)) {
            return false;
        }

        $calculateDigit = static function (string $value, array $weights): int {
            $sum = 0;

            foreach ($weights as $index => $weight) {
                $sum += ((int) $value[$index]) * $weight;
            }

            $rest = $sum % 11;

            return $rest < 2 ? 0 : 11 - $rest;
        };

        $base = substr($cnpj, 0, 12);
        $digit1 = $calculateDigit($base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
        $digit2 = $calculateDigit($base . $digit1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);

        return $cnpj === $base . $digit1 . $digit2;
    }

    private function splitPhones(string $rawPhone): array
    {
        if (str_contains($rawPhone, '/')) {
            $phones = array_map('trim', explode('/', $rawPhone));

            return [
                $phones[0] ?? '',
                $phones[1] ?? '',
            ];
        }

        return [trim($rawPhone), ''];
    }
}
