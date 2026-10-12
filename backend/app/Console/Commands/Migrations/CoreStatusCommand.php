<?php

namespace App\Console\Commands\Migrations;

use Illuminate\Database\Console\Migrations\StatusCommand;
use Symfony\Component\Console\Attribute\AsCommand;

/**
 * `migrate:status` do GPROS Gráfica: lista apenas as migrations do caminho
 * operacional `database/migrations-core` (SPEC M3.2 §1).
 */
#[AsCommand(name: 'migrate:status')]
class CoreStatusCommand extends StatusCommand
{
    use ResolvesCoreMigrationPath;
}
