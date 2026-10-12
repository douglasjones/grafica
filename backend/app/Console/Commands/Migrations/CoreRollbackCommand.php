<?php

namespace App\Console\Commands\Migrations;

use Illuminate\Database\Console\Migrations\RollbackCommand;
use Symfony\Component\Console\Attribute\AsCommand;

/**
 * `migrate:rollback` do GPROS Gráfica: opera apenas em
 * `database/migrations-core` (SPEC M3.2 §1).
 */
#[AsCommand(name: 'migrate:rollback')]
class CoreRollbackCommand extends RollbackCommand
{
    use ResolvesCoreMigrationPath;
}
