<?php
// Isolated SQLite checks: never writes to the project's MySQL database.
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
require APPPATH.'Database/Migrations/2026-10-22-000001_CreateCms.php';
require APPPATH.'Database/Migrations/2026-10-22-000006_CreateBlogComments.php';
function checkComment(bool $ok,string $message):void{if(!$ok)throw new RuntimeException($message);}
$db=\Config\Database::connect(['DBDriver'=>'SQLite3','database'=>':memory:','DBPrefix'=>'','DBDebug'=>true],false);
$forge=\Config\Database::forge($db);(new \App\Database\Migrations\CreateCms($forge))->up();(new \App\Database\Migrations\CreateBlogComments($forge))->up();
foreach(['post'=>['post',1],'draft'=>['post',0],'page'=>['page',1]] as $slug=>[$kind,$published])$db->table('cms_documents')->insert(['slug'=>$slug,'title'=>$slug,'kind'=>$kind,'published'=>$published,'content'=>'{}','updated_at'=>gmdate('c')]);
$store=new \App\Libraries\BlogComments($db);$body=['name'=>'مسافر آزمایشی','email'=>'private@example.test','body'=>'متن ساده <script>alert(1)</script>'];
$id=$store->submit('post',$body);$row=$db->table('cms_comments')->where('id',$id)->get()->getRowArray();
checkComment($row['status']==='pending','New comments must await approval');
checkComment($store->published('post')['total']===0,'Pending comment leaked');
checkComment($store->submit('post',$body)===$id&&$db->table('cms_comments')->countAllResults()===1,'Retry created a duplicate');
$store->moderate($id,1,'approved');$result=$store->published('post');
checkComment($result['total']===1&&count($result['comments'])===1,'Approved comment missing');
checkComment(array_keys($result['comments'][0])===['id','name','body','createdAt'],'Private fields leaked');
checkComment($result['comments'][0]['body']===$body['body'],'Plain text changed unexpectedly');
try{$store->moderate($id,1,'rejected');throw new LogicException('Stale update accepted');}catch(RuntimeException $e){checkComment($e->getCode()===409,'Wrong conflict');}
$store->moderate($id,2,'rejected');checkComment($store->published('post')['total']===0,'Rejected comment leaked');
foreach(['draft','page','missing'] as $slug){try{$store->submit($slug,$body);throw new LogicException('Invalid post accepted');}catch(RuntimeException $e){checkComment($e->getCode()===404,'Wrong invalid post status');}}
foreach([['name'=>''],['body'=>'a'],['email'=>'bad@'],['body'=>str_repeat('س',5001)],['name'=>['array']],['body'=>"bad\x00text"]] as $invalid)checkComment(!!\App\Libraries\BlogComments::validate(array_replace($body,$invalid))['errors'],'Invalid input accepted');
checkComment(!\App\Libraries\BlogComments::validate(array_replace($body,['email'=>'']))['errors'],'Optional email required');
try{$store->moderate($id,3,'auto-publish');throw new LogicException('Unknown status accepted');}catch(InvalidArgumentException){}
for($i=0;$i<23;$i++){$next=$store->submit('post',array_replace($body,['body'=>'متن شماره '.$i]));$store->moderate($next,1,'approved');}
checkComment(count($store->published('post')['comments'])===20&&count($store->published('post',2)['comments'])===3,'Pagination mismatch');
checkComment($store->published('post')['comments'][0]['id']>$store->published('post',2)['comments'][0]['id'],'Order mismatch');
try{$store->published('post',3);throw new LogicException('Invalid page accepted');}catch(RuntimeException $e){checkComment($e->getCode()===404,'Wrong page status');}
echo "Comments passed: validation, pending/approved/rejected, privacy, duplicates, conflicts, draft/page exclusion and pagination.\n";
