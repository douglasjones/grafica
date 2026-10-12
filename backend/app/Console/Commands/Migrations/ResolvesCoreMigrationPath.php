<?php

namespace App\Console\Commands\Migrations;

use App\Support\Migrations\CoreMigrationPaths;

/**
 * Aplica a política de caminho de migrations do GPROS Gráfica (SPEC M3.2 §1)
 * aos comandos do framework sobrescritos em `app/Console/Commands/Migrations`.
 *
 * O caminho padrão passa a ser `database/migrations-core` e o caminho legado
 * (`database/migrations`) é recusado explicitamente quando pedido via `--path`.
 */
trait ResolvesCoreMigrationPath
{
    /**
     * @return array<int, string>
     */
    protected function getMigrationPaths()
    {
        return CoreMigrationPaths::resolve(
            $this->input->hasOption('path') ? $this->option('path') : null,
            $this->usingRealPath(),
            $this->migrator->paths()
        );
    }

    protected function getMigrationPath()
    {
        return CoreMigrationPaths::core();
    }
}
