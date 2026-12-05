<?php
// Isolated migration regression; does not touch ptaxi.
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
require APPPATH.'Database/Migrations/2026-10-22-000001_CreateCms.php';
require APPPATH.'Database/Migrations/2026-10-22-000007_EnableDriverCooperationPage.php';
function checkDriverPage(bool $ok,string $message):void{if(!$ok)throw new RuntimeException($message);}
$db=\Config\Database::connect(['DBDriver'=>'SQLite3','database'=>':memory:','DBPrefix'=>'','DBDebug'=>true],false);
$forge=\Config\Database::forge($db);(new \App\Database\Migrations\CreateCms($forge))->up();
$path='/درخواست-همکاری-راننده-با-پویش-تاکسی/';
$page=['sourceId'=>2485,'publicPath'=>$path,'slug'=>trim($path,'/'),'html'=>'<h2>متن اصلی</h2><p>بدون تغییر</p>','forms'=>[],'date'=>'2024-11-08','sourceModified'=>'2025-12-09T19:41:45Z','seo'=>['title'=>'عنوان اصلی']];
$nav=['primary'=>[['title'=>'خانه','href'=>'/']],'secondary'=>[['title'=>'پویشگرد','href'=>'/پویشگرد/']],'regulations'=>[['slug'=>'faq','title'=>'سوالات متداول','path'=>'/سوالات-متداول/']]];
foreach(['custom-wp-2485'=>$page,'navigation'=>$nav] as $key=>$content)$db->table('cms_documents')->insert(['slug'=>$key,'title'=>$key,'kind'=>$key==='navigation'?'section':'page','content'=>json_encode($content),'revision'=>8,'updated_at'=>'OLD TIME']);
$migration=new \App\Database\Migrations\EnableDriverCooperationPage($forge);$migration->up();
$rows=[];foreach($db->table('cms_documents')->get()->getResultArray() as $row)$rows[$row['slug']]=$row;
$updated=json_decode($rows['custom-wp-2485']['content'],true);checkDriverPage($updated['serviceType']==='driver-cooperation','Missing shared service template');unset($updated['serviceType']);checkDriverPage($updated===$page,'Original content, URL, date or SEO changed');
$newNav=json_decode($rows['navigation']['content'],true);checkDriverPage($newNav['primary']===$nav['primary']&&$newNav['secondary']===$nav['secondary'],'Unrelated menu items changed');
checkDriverPage(count($newNav['regulations'])===2&&$newNav['regulations'][1]['path']===$path,'Driver navigation missing');
checkDriverPage($db->table('cms_revisions')->countAllResults()===2,'Audit history missing');
$migration->up();checkDriverPage($db->table('cms_documents')->get()->getResultArray()===array_values($rows),'Migration not idempotent');checkDriverPage($db->table('cms_revisions')->countAllResults()===2,'Duplicate revisions');
echo "Driver page migration passed: shared layout, unchanged body/SEO/date/URL, preserved menus, audit history and idempotency.\n";
