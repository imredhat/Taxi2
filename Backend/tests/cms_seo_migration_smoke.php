<?php
// All writes go to an isolated in-memory SQLite database, never ptaxi.
chdir(dirname(__DIR__));
require __DIR__.'/../vendor/codeigniter4/framework/system/util_bootstrap.php';
require APPPATH.'Database/Migrations/2026-10-22-000001_CreateCms.php';
require APPPATH.'Database/Migrations/2026-10-22-000003_PreserveOriginalSeoUrls.php';
$db=\Config\Database::connect(['DBDriver'=>'SQLite3','database'=>':memory:','DBPrefix'=>'','DBDebug'=>true],false);
$forge=\Config\Database::forge($db);
(new \App\Database\Migrations\CreateCms($forge))->up();
$migration=new \App\Database\Migrations\PreserveOriginalSeoUrls($forge);
$migration->up();
if($db->table('cms_documents')->countAllResults()!==0)throw new RuntimeException('Fresh migration must defer to seed');
$manifest=json_decode(file_get_contents(APPPATH.'Database/Seeds/seo-migration.json'),true);
$new=array_column(array_filter($manifest['entries'],fn($e)=>$e['insert']),'key');
$seed=json_decode(file_get_contents(APPPATH.'Database/Seeds/site-content.json'),true);
foreach($seed as $doc){
    if(in_array($doc['slug'],$new,true))continue;
    $content=$doc['content'];foreach(['publicPath','sourceId','sourceModified','publishedAt','legacyPaths','serviceType','modified'] as $field)unset($content[$field]);
    if($doc['slug']==='homepage')$content['copy']['h1-002']='KEEP EXISTING CUSTOM COPY';
    $db->table('cms_documents')->insert(['slug'=>$doc['slug'],'title'=>$doc['title'],'kind'=>$doc['kind'],'content'=>json_encode($content),'published'=>$doc['slug']==='post-wp-5234'?0:1,'locked'=>$doc['locked']??1,'revision'=>5,'sort_order'=>0,'updated_at'=>'2026-01-01']);
}
$migration->up();
if($db->table('cms_documents')->countAllResults()!==count($seed))throw new RuntimeException('Unexpected import count');
foreach($manifest['entries'] as $entry){
    $row=$db->table('cms_documents')->where('slug',$entry['key'])->get()->getRowArray();$content=json_decode($row['content'],true);
    if($content['publicPath']!==$entry['patch']['publicPath'])throw new RuntimeException('Original path lost');
}
$home=json_decode($db->table('cms_documents')->where('slug','homepage')->get()->getRow('content'),true);
if($home['copy']['h1-002']!=='KEEP EXISTING CUSTOM COPY')throw new RuntimeException('Existing content overwritten');
if((int)$db->table('cms_documents')->where('slug','post-wp-5234')->get()->getRow('published')!==0)throw new RuntimeException('Draft was published by migration');
if(!$db->table('cms_revisions')->countAllResults())throw new RuntimeException('History was not preserved');
echo "SEO migration checks passed: fresh setup, original paths, existing copy, draft status and revision history.\n";
