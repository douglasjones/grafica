<?php

namespace App\Support\Provisioning;

/**
 * Resultado **medido** de uma execução do provisionamento institucional
 * (`gpros:provision-instance`) — G-2 / ERR-01 §3 `I-8`.
 *
 * O relatório é construído comparando dois retratos (`snapshot()`) da base, um
 * antes e outro depois da execução. Ele **não** afirma nada que não tenha sido
 * lido do banco: ausência de escrita aparece como `created = 0`, e a
 * reativação/ressuscitação proibida aparece como contagem inalterada em
 * `preserved`/`inactive`/`revoked`.
 *
 * As contagens de tenant (`companies`, `users`, `groups`, concessões vivas e
 * revogadas) existem para provar o `I-4`/`DG-07`: o provisionamento de catálogo
 * não toca e não concede nada a tenant.
 */
final class InstanceProvisioningReport
{
    /**
     * Camadas verificadas, com o rótulo de exibição. A chave é a contagem
     * correspondente no retrato da base.
     *
     * @var array<string, string>
     */
    public const LAYERS = [
        'plans' => 'Planos',
        'modules' => 'Módulos e funcionalidades',
        'available_services' => 'Serviços disponíveis',
        'group_templates' => 'Templates de perfil',
        'group_template_permissions' => 'Permissões de template',
    ];

    /**
     * Contagens de tenant — devem ser **idênticas** antes e depois.
     *
     * @var array<string, string>
     */
    public const TENANT_KEYS = [
        'companies' => 'Empresas',
        'users' => 'Usuários',
        'groups' => 'Grupos',
        'grants_live' => 'Concessões vivas',
        'grants_revoked' => 'Concessões revogadas',
    ];

    /**
     * @param  array<string, int>  $before
     * @param  array<string, int>  $after
     * @param  array<string, mixed>  $integrity
     */
    public function __construct(
        private readonly array $before,
        private readonly array $after,
        private readonly array $integrity
    ) {
    }

    /**
     * Situação de cada camada do catálogo.
     *
     * @return array<string, array<string, mixed>>
     */
    public function layers(): array
    {
        return [
            'plans' => $this->layer('plans', 'plans_active'),
            'modules' => $this->layer('modules', 'modules_active'),
            'available_services' => $this->layer('available_services'),
            'group_templates' => $this->layer('group_templates', 'templates_active'),
            'group_template_permissions' => $this->layer('group_template_permissions'),
        ];
    }

    /**
     * Situação das tabelas de tenant (esperada: tudo preservado).
     *
     * @return array<string, array<string, mixed>>
     */
    public function tenants(): array
    {
        $rows = [];

        foreach (self::TENANT_KEYS as $key => $label) {
            $before = (int) ($this->before[$key] ?? 0);
            $after = (int) ($this->after[$key] ?? 0);

            $rows[$key] = [
                'label' => $label,
                'before' => $before,
                'after' => $after,
                'preserved' => $before === $after,
            ];
        }

        return $rows;
    }

    /**
     * Critérios de integridade do catálogo, medidos ao final da execução.
     *
     * @return array<string, mixed>
     */
    public function integrity(): array
    {
        return $this->integrity;
    }

    /** Total de registros criados na execução. */
    public function createdTotal(): int
    {
        $total = 0;

        foreach ($this->layers() as $layer) {
            $total += max(0, (int) $layer['created']);
        }

        return $total;
    }

    /**
     * Payload gravado em `audit_log` (`after_json`) — contadores, sem dado
     * pessoal e sem identificador de tenant (ERR-01 `DG-09` / `T-PI-09`).
     *
     * @return array<string, mixed>
     */
    public function toAuditPayload(): array
    {
        $layers = [];

        foreach ($this->layers() as $key => $layer) {
            $layers[$key] = [
                'before' => $layer['before'],
                'after' => $layer['after'],
                'created' => $layer['created'],
            ];

            if (array_key_exists('active', $layer)) {
                $layers[$key]['active'] = $layer['active'];
                $layers[$key]['inactive'] = $layer['inactive'];
            }
        }

        $tenants = [];

        foreach ($this->tenants() as $key => $row) {
            $tenants[$key] = [
                'before' => $row['before'],
                'after' => $row['after'],
            ];
        }

        return [
            'environment' => (string) ($this->integrity['environment'] ?? ''),
            'created_total' => $this->createdTotal(),
            'layers' => $layers,
            'tenants' => $tenants,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function layer(string $key, ?string $activeKey = null): array
    {
        $before = (int) ($this->before[$key] ?? 0);
        $after = (int) ($this->after[$key] ?? 0);

        $row = [
            'label' => self::LAYERS[$key],
            'before' => $before,
            'after' => $after,
            'created' => $after - $before,
            'preserved' => $before,
        ];

        if ($activeKey !== null) {
            $active = (int) ($this->after[$activeKey] ?? 0);
            $row['active'] = $active;
            $row['inactive'] = $after - $active;
        }

        return $row;
    }
}
