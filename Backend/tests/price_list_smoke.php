<?php
// Isolated SQLite check: no changes to the project's MySQL database.
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
require APPPATH.'Database/Migrations/2026-10-22-000001_CreateCms.php';
require APPPATH.'Database/Migrations/2026-11-25-000013_CreatePriceList.php';
$db=\Config\Database::connect(['DBDriver'=>'SQLite3','database'=>':memory:','DBPrefix'=>'','DBDebug'=>true],false);
$forge=\Config\Database::forge($db);(new \App\Database\Migrations\CreateCms($forge))->up();
$content=['primary'=>[['title'=>'خانه','path'=>'/']],'regulations'=>[]];
$db->table('cms_documents')->insert(['slug'=>'navigation','title'=>'منو','kind'=>'settings','published'=>1,'content'=>json_encode($content),'revision'=>4,'updated_at'=>gmdate('c')]);
(new \App\Database\Migrations\CreatePriceList($forge))->up();
$source=json_decode(file_get_contents(APPPATH.'Database/Seeds/data/price-list.json'),true,512,JSON_THROW_ON_ERROR);
$rows=$db->table('price_list')->orderBy('id')->get()->getResultArray();
if(count($rows)!==92)throw new RuntimeException('Missing source rows.');
foreach($source['rows'] as $i=>$expected)foreach($expected as $key=>$value)if((string)$rows[$i][$key] !== (string)$value)throw new RuntimeException('Source mismatch at row '.$i.' '.$key);
$nav=$db->table('cms_documents')->where('slug','navigation')->get()->getRowArray();
$after=json_decode($nav['content'],true);
if($after['primary']!==$content['primary']||end($after['regulations'])['path']!=='/price-list/'||(int)$nav['revision']!==5||$db->table('cms_revisions')->countAllResults()!==1)throw new RuntimeException('Navigation preservation failed.');
$row=$rows[0];
$db->table('price_list')->where(['id'=>$row['id'],'revision'=>1])->update(['eco'=>123456,'revision'=>2]);
$db->table('price_list')->where(['id'=>$row['id'],'revision'=>1])->delete();
if($db->affectedRows()!==0)throw new RuntimeException('Stale deletion accepted.');
$db->table('price_list')->where(['id'=>$row['id'],'revision'=>2])->delete();
if($db->affectedRows()!==1)throw new RuntimeException('Current deletion failed.');
echo "Price list passed: 92 exact source rows, five fares per route, preserved navigation/history and revision-safe changes.\n";
