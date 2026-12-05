<?php
// Only removes the unpredictable, temporary post created by check-cms.cjs.
if(PHP_SAPI!=='cli' || !preg_match('/^post-qa-cms-[a-f0-9]{16}$/D',$argv[1] ?? ''))throw new RuntimeException('Invalid test fixture name.');
$slug=$argv[1];chdir(dirname(__DIR__));
require __DIR__.'/../vendor/codeigniter4/framework/system/util_bootstrap.php';
$db=db_connect();$row=$db->table('cms_documents')->where(['slug'=>$slug,'kind'=>'post','locked'=>0])->get()->getRowArray();
if(!$row){echo "No fixture to remove.\n";exit(0);}
$image=$argv[2] ?? '';
if($image && (!preg_match('/^[a-f0-9]{32}\.webp$/D',$image) || !str_contains($row['content'],$image)))throw new RuntimeException('Image is not owned by the fixture.');
$db->transStart();$db->table('cms_revisions')->where('document_id',$row['id'])->delete();$db->table('cms_documents')->where('id',$row['id'])->delete();$db->transComplete();
if(!$db->transStatus())throw new RuntimeException('Fixture cleanup failed.');
if($image){$base=realpath(FCPATH.'media');$file=realpath(FCPATH.'media/'.$image);if($base&&$file&&dirname($file)===$base)unlink($file);}
echo "Temporary CMS fixture removed.\n";
