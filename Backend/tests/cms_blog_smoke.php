<?php
// Isolated database: never writes to ptaxi.
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
require APPPATH.'Database/Migrations/2026-10-22-000001_CreateCms.php';require APPPATH.'Database/Migrations/2026-10-22-000004_ImportBlogTaxonomies.php';
function expectBlog(bool $condition,string $message):void{if(!$condition)throw new RuntimeException($message);}
$db=\Config\Database::connect(['DBDriver'=>'SQLite3','database'=>':memory:','DBPrefix'=>'','DBDebug'=>true],false);$forge=\Config\Database::forge($db);(new \App\Database\Migrations\CreateCms($forge))->up();
$seed=json_decode(file_get_contents(APPPATH.'Database/Seeds/site-content.json'),true);$original=[];
foreach($seed as $doc)if($doc['kind']==='post'){$original[$doc['slug']]=$doc['content'];$db->table('cms_documents')->insert(['slug'=>$doc['slug'],'title'=>$doc['title'],'kind'=>'post','content'=>json_encode($doc['content']),'revision'=>5,'published'=>$doc['slug']==='post-wp-5234'?0:1,'locked'=>0,'sort_order'=>0,'updated_at'=>'KEEP AUDIT TIMESTAMP']);}
(new \App\Database\Migrations\ImportBlogTaxonomies($forge))->up();$store=new \App\Libraries\BlogTaxonomy($db);$snapshot=json_decode(file_get_contents(APPPATH.'Database/Seeds/blog-taxonomy.json'),true);
expectBlog(count($store->all())===count($snapshot['terms']),'Term count mismatch');$relations=$store->forDocuments();
foreach($snapshot['posts'] as $source){$key='post-wp-'.$source['sourceId'];$row=$db->table('cms_documents')->where('slug',$key)->get()->getRowArray();$c=json_decode($row['content'],true);
    expectBlog($row['published_at']===str_replace('T',' ',$source['date'])&&$row['published_at_gmt']===str_replace('T',' ',$source['dateGmt']),'Publication timestamp mismatch: '.$key);
    expectBlog($c['date']===substr($source['date'],0,10)&&$c['publishedAt']===$source['dateGmt'].'Z','API timestamp mismatch');
    expectBlog($c['html']===$original[$key]['html']&&$c['publicPath']===$original[$key]['publicPath'],'Existing body or URL overwritten');
    expectBlog($row['updated_at']==='KEEP AUDIT TIMESTAMP','Audit timestamp overwritten');
    foreach(['categories','tags'] as $field){$actual=array_column($relations[$row['id']][$field]??[],'sourceId');$expected=$source[$field];sort($actual);sort($expected);expectBlog($actual===$expected,'Term association mismatch');}
}
expectBlog((int)$db->table('cms_documents')->where('slug','post-wp-5234')->get()->getRow('published')===0,'Draft published');
expectBlog($store->importSource($snapshot)===0,'Re-import overwrote existing posts');
$terms=$store->all();$category=current(array_filter($terms,fn($t)=>$t['taxonomy']==='category'));$tag=current(array_filter($terms,fn($t)=>$t['taxonomy']==='tag'));
expectBlog(count($store->validateSelection([$category['id']],[$tag['id']]))===2,'Valid selection rejected');
$rejected=false;try{$store->validateSelection([$tag['id']],[]);}catch(InvalidArgumentException){$rejected=true;}expectBlog($rejected,'Cross-taxonomy ID accepted');
$bad=$snapshot;$bad['posts'][0]['date']='2026-02-31T12:00:00';$rejected=false;try{$store->importSource($bad);}catch(InvalidArgumentException){$rejected=true;}expectBlog($rejected,'Invalid calendar date accepted');
require APPPATH.'Database/Migrations/2026-10-22-000005_CleanBlogExcerptMarkers.php';
$beforeCleanup=$db->table('cms_documents')->get()->getResultArray();$migration=new \App\Database\Migrations\CleanBlogExcerptMarkers($forge);$migration->up();
foreach($beforeCleanup as $before){
    $after=$db->table('cms_documents')->where('id',$before['id'])->get()->getRowArray();$oldContent=json_decode($before['content'],true);$newContent=json_decode($after['content'],true);
    expectBlog(!preg_match('~\[\s*(?:&(?:amp;)*(?:hellip|#8230|#x2026);|…|\.{3})\s*\]~iu',$newContent['excerpt']),'Excerpt marker remains');
    unset($oldContent['excerpt'],$newContent['excerpt']);expectBlog($oldContent===$newContent,'Cleanup changed unrelated content');
    foreach(['published_at','published_at_gmt','updated_at','published','slug'] as $field)expectBlog($before[$field]===$after[$field],'Cleanup changed '.$field);
}
$afterCleanup=$db->table('cms_documents')->get()->getResultArray();$migration->up();expectBlog($db->table('cms_documents')->get()->getResultArray()===$afterCleanup,'Cleanup is not idempotent');
echo 'Blog import checks passed: '.count($snapshot['posts']).' original date/time pairs, '.count($snapshot['terms'])." terms, exact relations, excerpt cleanup, preserved bodies/URLs/drafts and idempotency.\n";
