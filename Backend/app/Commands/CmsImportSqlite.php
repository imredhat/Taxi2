<?php
namespace App\Commands;

use CodeIgniter\CLI\BaseCommand;
use CodeIgniter\CLI\CLI;

class CmsImportSqlite extends BaseCommand
{
    protected $group = 'CMS';
    protected $name = 'cms:import-sqlite';
    protected $description = 'Copy the existing local SQLite CMS into an empty MySQL CMS, preserving accounts, IDs and history.';

    public function run(array $params)
    {
        $db = db_connect();
        if ($db->DBDriver !== 'MySQLi') throw new \RuntimeException('Configure the MySQL destination before importing.');
        $sourcePath = WRITEPATH.'cms.sqlite';
        if (!is_file($sourcePath)) throw new \RuntimeException('The source writable/cms.sqlite does not exist.');
        $source = new \SQLite3($sourcePath, SQLITE3_OPEN_READONLY);
        $tables = ['cms_admins','cms_documents','cms_revisions'];
        foreach ($tables as $table) {
            if ($db->tableExists($table) && $db->table($table)->countAllResults() > 0) throw new \RuntimeException('Destination CMS is not empty. Import refused; existing data was not changed.');
        }
        $rows = [];
        $source->exec('BEGIN');
        foreach ($tables as $table) {
            $result = $source->query('SELECT * FROM '.$table.' ORDER BY id');
            if (!$result) throw new \RuntimeException('Source table is missing: '.$table);
            $rows[$table] = [];
            while ($row = $result->fetchArray(SQLITE3_ASSOC)) $rows[$table][] = $row;
        }
        $source->exec('COMMIT');
        service('migrations')->latest();
        $db->transException(true)->transBegin();
        try {
            foreach ($rows as $table => $records) {
                foreach ($records as $record) if (!$db->table($table)->insert($record)) throw new \RuntimeException('Insert failed: '.$table);
                $saved = $db->table($table)->orderBy('id')->get()->getResultArray();
                if ($this->checksum($saved) !== $this->checksum($records)) throw new \RuntimeException('Verification failed: '.$table);
            }
            if (!$db->transStatus()) throw new \RuntimeException('Database transaction failed.');
            $db->transCommit();
        } catch (\Throwable $e) {
            $db->transRollback();
            throw $e;
        } finally {
            $source->close();
        }
        foreach ($rows as $table => $records) CLI::write($table.': '.count($records).' rows copied and verified.');
        CLI::write('Import complete. Original SQLite database and admin credentials were not changed.');
    }

    private function checksum(array $rows): string
    {
        foreach ($rows as &$row) {
            ksort($row);
            foreach ($row as &$value) if ($value !== null) $value = (string)$value;
            unset($value);
        }
        unset($row);
        return hash('sha256', json_encode($rows, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR));
    }
}
