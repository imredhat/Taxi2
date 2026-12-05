<?php
// Can only inspect/remove requests bearing this test's unpredictable exact name.
if(PHP_SAPI!=='cli'||!preg_match('/^qa-requests-[a-f0-9]{16}$/D',$argv[2]??''))throw new RuntimeException('Invalid request test marker.');
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
$db=db_connect();$rows=$db->table('cms_requests')->where('name',$argv[2])->orderBy('id')->get()->getResultArray();
if($argv[1]==='seed-badges'){
    if(!in_array(ENVIRONMENT,['development','testing'],true)||$rows)throw new RuntimeException('Badge fixtures require a fresh marker and a development database.');
    $db->transStart();foreach(\App\Libraries\SiteRequests::TYPES as $type=>$label)$db->table('cms_requests')->insert(['reference'=>'PX-'.strtoupper(bin2hex(random_bytes(6))),'type'=>$type,'client_key'=>bin2hex(random_bytes(16)),'fingerprint'=>hash('sha256',$argv[2].$type),'name'=>$argv[2],'source_path'=>'/qa-admin-badges/','payload'=>'{"fields":[]}','status'=>'new','internal_notes'=>'','created_at'=>gmdate('Y-m-d H:i:s'),'updated_at'=>gmdate('Y-m-d H:i:s')]);$db->transComplete();if(!$db->transStatus())throw new RuntimeException('Badge fixture creation failed.');echo 'Five local badge fixtures created.';exit;
}
if($argv[1]==='inspect'){
    foreach($rows as &$row)$row['history']=$db->table('cms_request_history')->where('request_id',$row['id'])->orderBy('id')->get()->getResultArray();unset($row);echo json_encode($rows,JSON_UNESCAPED_UNICODE);exit;
}
if($argv[1]!=='cleanup')throw new RuntimeException('Unknown request fixture operation.');
$files=[];$root=realpath(\App\Libraries\SiteRequests::attachmentDirectory());
foreach($rows as $row)if($row['attachment_path']){
    if(!$root||!preg_match('/^[a-f0-9]{32}\.(?:jpg|png|webp|pdf)$/D',$row['attachment_path']))throw new RuntimeException('Invalid test receipt.');
    $file=realpath($root.DIRECTORY_SEPARATOR.$row['attachment_path']);if($file&&dirname($file)!==$root)throw new RuntimeException('Receipt outside private directory.');if($file)$files[]=$file;
}
$db->transStart();foreach($rows as $row){$db->table('cms_request_history')->where('request_id',$row['id'])->delete();$db->table('cms_requests')->where(['id'=>$row['id'],'name'=>$argv[2]])->delete();}$db->transComplete();if(!$db->transStatus())throw new RuntimeException('Fixture cleanup failed.');foreach($files as $file)unlink($file);
echo 'Temporary request records and private receipts removed.';
