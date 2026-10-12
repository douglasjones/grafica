<?php

namespace App\Providers;

use App\Console\Commands\Migrations\CoreMakeMigrationCommand;
use App\Console\Commands\Migrations\CoreMigrateCommand;
use App\Console\Commands\Migrations\CoreResetCommand;
use App\Console\Commands\Migrations\CoreRollbackCommand;
use App\Console\Commands\Migrations\CoreStatusCommand;
use Illuminate\Contracts\Events\Dispatcher;
use Illuminate\Support\ServiceProvider;

/**
 * SPEC M3.2 §1 — liga os comandos de migration do GPROS Gráfica ao container.
 *
 * Os comandos ficam registrados em `bootstrap/app.php` (`->withCommands([...])`),
 * o que substitui os comandos homônimos do framework. Como o container conhece as
 * dependências apenas das classes originais (`'migrator'`, `'migration.creator'`,
 * `'composer'`), as subclasses do produto precisam de bindings próprios — é o que
 * este provider faz, sem duplicar a lógica de execução do framework.
 */
class CoreMigrationServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(CoreMigrateCommand::class, function ($app) {
            return new CoreMigrateCommand($app['migrator'], $app[Dispatcher::class]);
        });

        $this->app->singleton(CoreResetCommand::class, function ($app) {
            return new CoreResetCommand($app['migrator']);
        });

        $this->app->singleton(CoreRollbackCommand::class, function ($app) {
            return new CoreRollbackCommand($app['migrator']);
        });

        $this->app->singleton(CoreStatusCommand::class, function ($app) {
            return new CoreStatusCommand($app['migrator']);
        });

        $this->app->singleton(CoreMakeMigrationCommand::class, function ($app) {
            return new CoreMakeMigrationCommand($app['migration.creator'], $app['composer']);
        });
    }
}
