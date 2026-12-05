<?php
// Isolated in-memory database: migration changes only the selector, keeps fleet content/history.
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
require APPPATH.'Database/Migrations/2026-10-22-000001_CreateCms.php';require APPPATH.'Database/Migrations/2026-10-22-000010_TrimBookingVehicleOptions.php';
$db=\Config\Database::connect(['DBDriver'=>'SQLite3','database'=>':memory:','DBPrefix'=>'','DBDebug'=>true],false);$forge=\Config\Database::forge($db);(new \App\Database\Migrations\CreateCms($forge))->up();
$source=json_decode(file_get_contents(APPPATH.'Database/Seeds/site-content.json'),true);foreach($source as $doc)if($doc['slug']==='vehicles')$content=$doc['content'];
if(count($content['vehicleOptions'])!==8||end($content['vehicleOptions'])!=='ون')throw new RuntimeException('Fresh installation options are incorrect.');
$content['vehicleOptions'][]='خودروی قدیمی';$before=$content;
$db->table('cms_documents')->insert(['slug'=>'vehicles','title'=>'متن اختصاصی','kind'=>'settings','content'=>json_encode($content),'published'=>1,'revision'=>8,'updated_at'=>gmdate('c')]);
$migration=new \App\Database\Migrations\TrimBookingVehicleOptions($forge);$migration->up();
$row=$db->table('cms_documents')->get()->getRowArray();$after=json_decode($row['content'],true);array_pop($before['vehicleOptions']);
if($after!==$before||$row['title']!=='متن اختصاصی'||(int)$row['revision']!==9||$db->table('cms_revisions')->countAllResults()!==1)throw new RuntimeException('Migration changed unrelated content or missed history.');
$migration->up();if($db->table('cms_documents')->get()->getRowArray()!==$row)throw new RuntimeException('Migration is not idempotent.');
echo "Booking vehicle options passed: eight options ending in van, fresh seed, safe trimming, revision history and idempotence.\n";
