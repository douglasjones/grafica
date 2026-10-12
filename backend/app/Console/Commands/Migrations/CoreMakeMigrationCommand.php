<?php

namespace App\Console\Commands\Migrations;

use App\Support\Migrations\CoreMigrationPaths;
use Illuminate\Database\Console\Migrations\MigrateMakeCommand;
use Symfony\Component\Console\Attribute\AsCommand;

/**
 * `make:migration` do GPROS Gráfica: cria novas migrations no caminho
 * operacional `database/migrations-core`, mantendo um único fluxo para o
 * produto (SPEC M3.2 §1) — sem duplicação entre diretórios e sem gravar
 * arquivos novos no diretório legado.
 */
#[AsCommand(name: 'make:migration')]
class CoreMakeMigrationCommand extends MigrateMakeCommand
{
    /**
     * @return string
     */
    protected function getMigrationPath()
    {
        return CoreMigrationPaths::resolve(
            $this->input->getOption('path'),
            $this->usingRealPath()
        )[0];
    }
}
