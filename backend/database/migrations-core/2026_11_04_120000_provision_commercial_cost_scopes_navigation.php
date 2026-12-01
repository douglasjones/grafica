<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * GRAF-COM-B1 · M-A — registro dos dois escopos de custo comercial.
 *
 * SPEC: `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` (R1)
 * §4.2 (P2/P3/P4/P5a/P5b), §4.3 (transação e mensagens), §4.4 (log) e §3.3 (R6/R8).
 *
 * O que esta migration faz — e só isso:
 *
 *  1. registra `commercial.configurations` e `commercial.cost_rules` como
 *     funcionalidades de nível 3 sob o agrupador `commercial`, com `route`
 *     **nula** (o menu lateral continua intacto: `MenuService` só publica
 *     módulos com rota) e `order` 4 e 5, seguindo a numeração já usada pelos
 *     filhos existentes (1 `customers`, 2 `catalog`, 3 `categories`);
 *  2. é **idempotente**: inserção quando o slug não existe (P5a/`created`) e
 *     atualização **não estrutural** — nome, rota, ícone e ordem — quando ele
 *     já existe no mesmo pai (`updated`).
 *
 * Regras vinculantes observadas:
 *
 *  - **R6** — `is_active` **nunca** é escrito em linha existente. É o que
 *    preserva a reversão funcional (§3.4/A2: `is_active = 0`) através de uma
 *    reaplicação (`migrate` depois de `migrate:rollback`). Copiar o padrão do
 *    produto (`updateOrCreate(..., ['is_active' => true])`, como em
 *    `CoreModuleSeeder`) reativaria o módulo silenciosamente.
 *  - **R8** — nenhum SQL toca `deleted_at`: `modules` **não tem** essa coluna
 *    (R1-05). Um `whereNull('deleted_at')` aqui produziria `QueryException`
 *    (`Unknown column`) em toda base.
 *  - **P5b** — `modules.slug` é único **global** (`2026_04_22_160004:18`): se o
 *    slug já existir apontando para **outro** pai, a migration lança exceção
 *    dentro da transação (nada é escrito). Seguir em silêncio sobre uma
 *    hierarquia alheia seria pior: `parent_id` é `cascadeOnDelete` e a
 *    divergência viraria perda de módulos de outro produto.
 *  - **down()** é inerte por decisão (§3.3/R1): apagar os módulos destruiria
 *    concessões e decisões administrativas que este `up()` não sabe
 *    reconstituir. A reversão funcional é operacional — `is_active = 0`
 *    (§3.4/A2), com fotografia prévia (§3.4/A1).
 *
 * Silêncio obrigatório: em base recém-migrada (`modules` vazia — CI e
 * `RefreshDatabase`) o `up()` retorna **sem log** (P2): logar ali poluiria
 * toda a suíte.
 *
 * **H2-P02/A1 (FIX-01) — classe B', o catálogo inicial.** Até o FIX-01 esta
 * migration reconhecia apenas dois estados: catálogo vazio (P2, silêncio) e
 * catálogo preenchido (P3, falha). Faltava o estado real de um `migrate` sobre
 * banco vazio: a árvore `productive` é criada por migrations anteriores, logo
 * `modules` **não** está vazia e `commercial`, que nasce no
 * `CoreModuleSeeder`, ainda não existe — P3 disparava e o `migrate` abortava
 * sem `gpros:provision-core` no meio. O estado intermediário passou a ser
 * reconhecido pelas **testemunhas de provisionamento** (`dashboard`, `adm`,
 * `cpanel`, criadas exclusivamente pelo seeder):
 *
 *  - **sem nenhuma testemunha** ⇒ catálogo **inicial** (só o que as migrations
 *    criam): a raiz `commercial` é criada aqui, dentro da mesma transação, e a
 *    criação é contada em `parent_module_created` e anunciada como anomalia
 *    `parent_module_bootstrapped`;
 *  - **com qualquer testemunha** ⇒ catálogo **provisionado** que perdeu a
 *    raiz: P3 continua valendo, com `RuntimeException` e a lista de testemunhas
 *    na mensagem.
 *
 * A criação excepcional **não** equivale ao provisionamento completo de uma
 * instalação (clientes, catálogo, categorias, template e gestor continuam
 * vindo de `gpros:provision-core`) e **não** resolve **D-3**: base migrada com
 * `modules` vazia continua saindo por P2 sem escopos, pendência arquitetural
 * registrada em separado.
 */
return new class extends Migration
{
    /**
     * Escopos-filho registrados por esta migration.
     *
     * @var array<string, array{name: string, order: int}>
     */
    private const SCOPES = [
        'commercial.configurations' => ['name' => 'Configurações de item', 'order' => 4],
        'commercial.cost_rules' => ['name' => 'Regras de custo', 'order' => 5],
    ];

    private const PARENT_SLUG = 'commercial';

    private const PARENT_LEVEL = 2;

    private const CHILD_LEVEL = 3;

    /**
     * Definição da raiz criada no bootstrap (H2-P02/A1) — espelho literal do
     * `CoreModuleSeeder`, para que um `provision-core` posterior não reescreva
     * nome, ícone ou ordem: a raiz nasce já canônica.
     */
    private const PARENT_NAME = 'Comercial';

    private const PARENT_ICON = 'commercial';

    private const PARENT_ORDER = 2;

    /**
     * **Testemunhas de provisionamento** (H2-P02/A1): os três módulos que só
     * existem depois de `gpros:provision-core` (`CoreModuleSeeder`). Nenhuma
     * migration os cria — é o que distingue catálogo **inicial** de catálogo
     * **provisionado**.
     *
     * @var array<int, string>
     */
    private const PROVISIONING_WITNESSES = ['dashboard', 'adm', 'cpanel'];

    public function up(): void
    {
        // Classe B (P2) — base recém-migrada: nada a provisionar, e isso NÃO é
        // erro. Sem log, de propósito (§4.4).
        if (DB::table('modules')->count() === 0) {
            return;
        }

        $created = 0;
        $updated = 0;
        $bootstrap = 0;   // 1 = raiz `commercial` criada nesta execução (H2-P02/A1)
        $anomalies = [];

        // DML dentro de transação (§4.3): sem ela o `throw` de P3/P5b deixaria
        // metade dos módulos criados com a migration **não registrada** — e o
        // próximo `migrate` cairia justamente em P5b. Vale igualmente para o
        // bootstrap de H2-P02/A1: ou a raiz e os dois escopos entram juntos, ou
        // nada é escrito.
        DB::transaction(function () use (&$created, &$updated, &$bootstrap, &$anomalies): void {
            // Classe B' (H2-P02/A1) × Classe C (P3): a raiz pode faltar por
            // dois motivos opostos — catálogo inicial (criar) ou catálogo
            // provisionado que a perdeu (falhar alto). A distinção é feita
            // pelas testemunhas de provisionamento.
            $parent = $this->resolveParentModule($bootstrap);

            // Classe C' (P4) — catálogo mexido à mão: registra e segue. Bloquear
            // o deploy por isso é desproporcional, mas o rastro é obrigatório.
            if ((int) $parent->level !== self::PARENT_LEVEL) {
                $anomalies[] = 'parent_level_anomalous';
            }

            $parentId = (int) $parent->id;
            $now = now();

            foreach (self::SCOPES as $slug => $attributes) {
                $existing = DB::table('modules')->where('slug', $slug)->first();

                if ($existing !== null) {
                    $this->assertCompatibleParent($slug, $existing, $parentId);

                    // P5a + R6 — atualização NÃO estrutural. `parent_id` e
                    // `is_active` ficam de fora de propósito: reescrever o pai
                    // de um registro consistente seria mudança de estrutura
                    // disfarçada de idempotência, e sobrescrever `is_active`
                    // desfaria a reversão funcional (§3.4/A2).
                    DB::table('modules')->where('id', $existing->id)->update([
                        'name' => $attributes['name'],
                        'route' => null,
                        'icon' => null,
                        'order' => $attributes['order'],
                        'updated_at' => $now,
                    ]);

                    $updated++;

                    continue;
                }

                DB::table('modules')->insert([
                    'name' => $attributes['name'],
                    'slug' => $slug,
                    'parent_id' => $parentId,
                    'level' => self::CHILD_LEVEL,
                    'is_permissionable' => true,
                    'route' => null,
                    'icon' => null,
                    'order' => $attributes['order'],
                    'role_required' => null,
                    // Criação (não reativação): aqui `is_active` É escrito
                    // porque não existe linha anterior (R6).
                    'is_active' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                $created++;
            }
        });

        // H2-P02/A1 — criação excepcional da raiz entra no mesmo canal de
        // anomalia do P4: é o que o suporte lê quando o catálogo não veio do
        // seeder.
        if ($bootstrap === 1) {
            $anomalies[] = 'parent_module_bootstrapped';
        }

        if ($anomalies !== []) {
            Log::warning('gpros.provision.commercial_navigation_anomaly', [
                'migration' => 'M-A',
                'anomalies' => array_values(array_unique($anomalies)),
                'modules_created' => $created,
                'modules_updated' => $updated,
                'parent_module_created' => $bootstrap,
            ]);
        }

        // §4.4 — uma única linha estruturada por migration (DP-SC-07).
        Log::info('gpros.provision.commercial_navigation', [
            'migration' => 'M-A',
            'modules_created' => $created,
            'modules_updated' => $updated,
            'modules_reactivated' => 0,   // invariante de R6: > 0 = o up() está errado
            'parent_module_created' => $bootstrap,   // > 0 = catálogo inicial (H2-P02/A1)
        ]);
    }

    /**
     * **H2-P02/A1 — catálogo inicial × catálogo provisionado inconsistente.**
     *
     * `modules` não vazia e sem `commercial` tem duas leituras possíveis, e elas
     * exigem desfechos opostos:
     *
     *  - **catálogo inicial**: existem apenas os módulos que as **migrations**
     *    criam (a árvore `productive`) e nenhuma testemunha de provisionamento.
     *    Aqui criar a raiz é a própria instalação: sem ela `php artisan migrate`
     *    não conclui em banco vazio e nenhum ambiente novo (CI, cliente novo,
     *    restauração) sai do zero. A raiz nasce canônica (mesmo nome, ícone,
     *    ordem e `level` do `CoreModuleSeeder`), **sem rota** e ativa;
     *  - **catálogo provisionado inconsistente**: há testemunha e falta a raiz —
     *    alguém apagou `commercial` de um catálogo que já foi provisionado.
     *    Segue valendo P3: falhar alto, sem escrever nada.
     *
     * Sem filtro de soft delete na busca da raiz (R1-05/R8): linha descartada
     * continua contando como existente.
     */
    private function resolveParentModule(int &$bootstrap): object
    {
        $parent = DB::table('modules')
            ->where('slug', self::PARENT_SLUG)
            ->first();

        if ($parent !== null) {
            return $parent;
        }

        $witnesses = DB::table('modules')
            ->whereIn('slug', self::PROVISIONING_WITNESSES)
            ->orderBy('slug')
            ->pluck('slug')
            ->all();

        // Classe C (P3) — catálogo populado mas inconsistente: falhar alto e com
        // instrução. Seguir em silêncio é o defeito que C-03 corrige.
        if ($witnesses !== []) {
            throw new RuntimeException(
                'GRAF-COM-B1 (M-A): o catálogo de módulos não está vazio, mas não contém '
                . '"' . self::PARENT_SLUG . '". O catálogo **foi provisionado** e perdeu o agrupador '
                . '(testemunhas presentes: ' . implode(', ', $witnesses) . '). Provisione o catálogo '
                . 'comercial antes de aplicar esta migration '
                . '(ver docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md §4.3).'
            );
        }

        // Classe B' — catálogo inicial. `is_active` É escrito porque a linha não
        // existe (R6 vale para linha existente).
        $id = (int) DB::table('modules')->insertGetId([
            'name' => self::PARENT_NAME,
            'slug' => self::PARENT_SLUG,
            'parent_id' => null,
            'level' => self::PARENT_LEVEL,
            'is_permissionable' => true,
            'route' => null,
            'icon' => self::PARENT_ICON,
            'order' => self::PARENT_ORDER,
            'role_required' => null,
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $bootstrap = 1;

        return DB::table('modules')->where('id', $id)->first();
    }

    /**
     * Reversão NÃO destrutiva — ver
     * docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md §3.3 (R1).
     *
     * Apagar os dois módulos destruiria, antes por FK, as concessões de
     * `group_module_permissions` feitas por ato administrativo — e este `up()`
     * não sabe reconstituí-las (§3.1, linhas 2 e 3). Para reverter o efeito
     * funcional, desative os módulos (`is_active = 0`) conforme §3.4/A2, com a
     * fotografia prévia de §3.4/A1. `migrate:fresh`/`refresh`/`db:wipe` são
     * **proibidos** como caminho de reversão (§3.5/L-6).
     */
    public function down(): void
    {
        // Intencionalmente vazio (R1/§3.3).
    }

    /**
     * P5a × P5b — o slug pode ser reaproveitado desde que a hierarquia seja a
     * esperada: mesmo `parent_id`, ou `parent_id` nulo com `level` compatível.
     * Qualquer outra combinação é colisão estrutural entre produtos e falha
     * dentro da transação.
     */
    private function assertCompatibleParent(string $slug, object $existing, int $parentId): void
    {
        $existingParentId = $existing->parent_id === null ? null : (int) $existing->parent_id;

        if ($existingParentId === $parentId) {
            return;
        }

        if ($existingParentId === null && (int) $existing->level === self::CHILD_LEVEL) {
            return;
        }

        throw new RuntimeException(
            'GRAF-COM-B1 (M-A): o slug "' . $slug . '" já existe vinculado a outro módulo-pai '
            . '(parent_id=' . ($existing->parent_id === null ? 'NULL' : $existing->parent_id)
            . ', level=' . $existing->level . '). Resolva o conflito de catálogo antes de aplicar '
            . 'esta migration (ver docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md §4.2/P5b).'
        );
    }
};
