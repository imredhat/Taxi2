<?php
// This helper can only create/inspect/remove its own unpredictable test post.
if(PHP_SAPI!=='cli'||!preg_match('/^post-qa-comments-[a-f0-9]{16}$/D',$argv[2]??''))throw new RuntimeException('Invalid fixture.');
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
$db=db_connect();$slug=$argv[2];$action=$argv[1];
$row=$db->table('cms_documents')->where(['slug'=>$slug,'kind'=>'post','locked'=>0])->get()->getRowArray();
if($action==='create'){
    if($row)throw new RuntimeException('Fixture already exists.');
    $source=$db->table('cms_documents')->where(['kind'=>'post','published'=>1])->get()->getRowArray();$content=json_decode($source['content'],true);
    $path='/qa-comments-'.substr($slug,-16).'/';$content['title']='آزمون دیدگاه وبلاگ';$content['publicPath']=$path;$content['slug']=trim($path,'/');
    $content['html']='<p>مقدمهٔ مطلب آزمایشی دیدگاه‌ها.</p><h2>بخش آزمایشی</h2><p>این مطلب پس از آزمون حذف می‌شود.</p>';
    $db->table('cms_documents')->insert(['slug'=>$slug,'title'=>$content['title'],'kind'=>'post','content'=>json_encode($content,JSON_UNESCAPED_UNICODE),'published'=>1,'locked'=>0,'revision'=>1,'sort_order'=>0,'updated_at'=>gmdate('c')]);
    echo json_encode(['path'=>$path]);
}elseif($action==='inspect'){
    echo json_encode($row?$db->table('cms_comments')->where('document_id',$row['id'])->get()->getResultArray():[]);
}elseif($action==='remove'){
    if($row){$db->transStart();$db->table('cms_comments')->where('document_id',$row['id'])->delete();$db->table('cms_revisions')->where('document_id',$row['id'])->delete();$db->table('cms_documents')->where('id',$row['id'])->delete();$db->transComplete();if(!$db->transStatus())throw new RuntimeException('Cleanup failed.');}
    echo 'Fixture removed.';
}else throw new RuntimeException('Unknown fixture action.');
