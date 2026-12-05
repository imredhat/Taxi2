<?php
// Removes only this test's exact, hash-verified upload after it is no longer in use.
if(PHP_SAPI!=='cli'||!preg_match('/^[a-f0-9]{32}\.webp$/D',$argv[1]??'')||!preg_match('/^[a-f0-9]{64}$/D',$argv[2]??''))throw new RuntimeException('Invalid logo fixture.');
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
$root=realpath(FCPATH.'media');$file=realpath(FCPATH.'media/'.$argv[1]);
if(!$file)exit;
if(!$root||dirname($file)!==$root||!hash_equals($argv[2],hash_file('sha256',$file)))throw new RuntimeException('Logo fixture path/hash mismatch.');
$db=db_connect();foreach($db->table('cms_documents')->select('content')->get()->getResultArray() as $row)if(str_contains($row['content'],$argv[1]))throw new RuntimeException('Logo is still referenced; refusing cleanup.');
// Only discard snapshots containing this unpredictable disposable upload, never other revisions.
$nav=$db->table('cms_documents')->where('slug','navigation')->get()->getRowArray();
$db->table('cms_revisions')->where('document_id',$nav['id'])->like('content',$argv[1])->delete();
if(!unlink($file))throw new RuntimeException('Logo fixture cleanup failed.');
echo "Temporary logo upload removed.\n";
