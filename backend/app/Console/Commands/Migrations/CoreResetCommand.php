<?php

namespace App\Console\Commands\Migrations;

use Illuminate\Database\Console\Migrations\ResetCommand;
use Symfony\Component\Console\Attribute\AsCommand;

/**
 * `migrate:reset` do GPROS Gráfica: opera apenas em
 * `database/migrations-core` (SPEC M3.2 §1).
 */
#[AsCommand(name: 'migrate:reset')]
class CoreResetCommand extends ResetCommand
{
    use ResolvesCoreMigrationPath;
}
