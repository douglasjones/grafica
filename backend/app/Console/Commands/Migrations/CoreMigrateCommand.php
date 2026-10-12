<?php

namespace App\Console\Commands\Migrations;

use Illuminate\Database\Console\Migrations\MigrateCommand;
use Symfony\Component\Console\Attribute\AsCommand;

/**
 * `migrate` do GPROS Gráfica: executa o caminho operacional
 * `database/migrations-core` (SPEC M3.2 §1).
 */
#[AsCommand(name: 'migrate')]
class CoreMigrateCommand extends MigrateCommand
{
    use ResolvesCoreMigrationPath;
}
