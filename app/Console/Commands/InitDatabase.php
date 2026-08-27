<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Config;
use PDO;
use PDOException;

class InitDatabase extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'db:init';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Create the database if it does not exist (MySQL & PgSQL only) and run migrations with seeders (optionally install extensions for PG)';

    /**
     * Execute the console command.
     */
    public function handle()
    {

        // 1. Identify the default connection driver
        $connection = Config::get('database.default');

        // 2. Enforce driver restriction
        if (!in_array($connection, ['mysql', 'pgsql'])) {
            $this->warn("This command only supports 'mysql' and 'pgsql' drivers. Current driver: $connection");
            $this->info('Running migrations with seeders...');
            $this->call('migrate', ['--seed' => true]);

            return 0;
        }

        // 3. Gather Config
        $dbName = Config::get("database.connections.$connection.database");
        $host = Config::get("database.connections.$connection.host");
        $port = Config::get("database.connections.$connection.port");
        $username = Config::get("database.connections.$connection.username");
        $password = Config::get("database.connections.$connection.password");

        $this->info('Driver detected: ' . strtoupper($connection));
        $this->info("Checking database: $dbName");

        try {
            // 4. Generate Driver-Specific PDO Connection
            $pdo = $this->getPdoConnection($connection, $host, $port, $username, $password);

            // 5. Check if Database Exists
            if (!$this->databaseExists($pdo, $connection, $dbName)) {
                $this->info("Database '$dbName' does not exist. Creating...");

                // 6. Create Database
                $this->createDatabase($pdo, $connection, $dbName);

                $this->info("Database '$dbName' created successfully.");
            } else {
                $this->info("Database '$dbName' already exists.");
            }

            // 7. PostgreSQL Specific: Install Extensions
            if ($connection === 'pgsql') {
                $this->installPostgresExtensions($host, $port, $dbName, $username, $password);
            }

        } catch (PDOException $e) {
            $this->error('Database error: ' . $e->getMessage());

            return 1;
        }

        // 8. Run Migrations
        $this->info('Starting migration with seeders...');
        $this->call('migrate', ['--seed' => true]);

        return 0;
    }

    /**
     * Handle the interactive installation of PostgreSQL extensions.
     */
    private function installPostgresExtensions($host, $port, $dbName, $username, $password)
    {
        $this->newLine();

        // Ask user if they want plugins
        if (!$this->confirm('Do you want to install PostgreSQL extensions (e.g., PostGIS)?', false)) {
            return;
        }

        // Top 5 Plugins + Custom Option
        $options = [
            'postgis',
            'uuid-ossp',
            'pg_trgm',
            'hstore',
            'pgcrypto',
            'Other (Type custom name)',
        ];

        // Allow user to select multiple
        $choices = $this->choice(
            'Which extensions would you like to install? (Separate multiple by comma)',
            $options,
            null,
            null,
            true // Allow multiple selection
        );

        // Connect specifically to the NEW database to install extensions inside it
        $dsn = "pgsql:host=$host;port=$port;dbname=$dbName";
        $pdo = new PDO($dsn, $username, $password);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

        foreach ($choices as $choice) {
            if ($choice === 'Other (Type custom name)') {
                $customName = $this->ask('Enter the exact name of the extension:');
                if ($customName) {
                    $this->enableExtension($pdo, $customName);
                }
            } else {
                $this->enableExtension($pdo, $choice);
            }
        }
    }

    private function enableExtension($pdo, $name)
    {
        try {
            $this->info("Enabling extension: $name...");
            // "IF NOT EXISTS" prevents errors if it's already there
            $pdo->exec("CREATE EXTENSION IF NOT EXISTS \"$name\"");
            $this->info("✔ Extension '$name' enabled.");
        } catch (PDOException $e) {
            $this->error("✘ Failed to enable '$name'. Error: " . $e->getMessage());
            // We do not stop execution here; we let other plugins try to install.
        }
    }

    /**
     * Create a PDO connection suitable for checking/creating databases.
     */
    private function getPdoConnection($driver, $host, $port, $username, $password)
    {
        // MySQL can connect without a DB.
        // PostgreSQL MUST connect to a default DB (usually 'postgres') to run administrative commands.
        if ($driver === 'pgsql') {
            $dsn = "pgsql:host=$host;port=$port;dbname=postgres";
        } else {
            $dsn = "mysql:host=$host;port=$port";
        }

        $pdo = new PDO($dsn, $username, $password);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

        return $pdo;
    }

    /**
     * Check if the database exists using driver-specific SQL.
     */
    private function databaseExists($pdo, $driver, $dbName)
    {
        if ($driver === 'pgsql') {
            $stmt = $pdo->prepare('SELECT 1 FROM pg_database WHERE datname = ?');
        } else {
            $stmt = $pdo->prepare('SELECT SCHEMA_NAME FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = ?');
        }

        $stmt->execute([$dbName]);

        return (bool) $stmt->fetch();
    }

    /**
     * Create the database using driver-specific SQL.
     */
    private function createDatabase($pdo, $driver, $dbName)
    {
        // Get charset/collation from config or use defaults
        $charset = Config::get("database.connections.$driver.charset", 'utf8mb4');
        $collation = Config::get("database.connections.$driver.collation", 'utf8mb4_unicode_ci');

        // Note: Database names cannot easily be bound as parameters in DDL statements.
        // We wrap the name in quotes to prevent syntax errors.
        if ($driver === 'pgsql') {
            // PostgreSQL syntax
            // Postgres often defaults to UTF8, but we can specify encoding if needed.
            $pdo->exec("CREATE DATABASE \"$dbName\" ENCODING 'UTF8'");
        } else {
            // MySQL syntax
            $pdo->exec("CREATE DATABASE IF NOT EXISTS `$dbName` CHARACTER SET $charset COLLATE $collation");
        }
    }
}