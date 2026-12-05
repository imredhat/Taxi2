<?php
// CLI-only media verification and narrowly scoped cover updates. No HTML re-import.
if(PHP_SAPI!=='cli')exit(1);
$root=dirname(__DIR__,2);$mode=$argv[1]??'';
if($mode==='verify'){
    $file=realpath($argv[2]??'');$allowed=[realpath($root.'/Web/public/wp-content/uploads'),realpath(__DIR__.'/../writable')];
    if(!$file||!array_filter($allowed,fn($base)=>$base&&str_starts_with($file,$base.DIRECTORY_SEPARATOR)))exit(2);
    $size=@getimagesize($file);$mime=(new finfo(FILEINFO_MIME_TYPE))->file($file);
    if(!$size||!in_array($mime,['image/jpeg','image/png','image/webp','image/gif','image/avif'],true)||$size[0]*$size[1]>40000000||filesize($file)>20*1024*1024)exit(3);
    // The three bytes <?= alone occur naturally in compressed raster data, so require a code-like expression.
    $bytes=file_get_contents($file);if(preg_match('~<\?php\b|<\?=(?=[\x09-\x0d\x20-\x7e]{8})\s*(?:\$|[a-z_][a-z0-9_]*\s*\()|<script\b|<iframe\b|<!doctype\s+html~i',$bytes))exit(4);
    $image=@imagecreatefromstring($bytes);if(!$image)exit(5);imagedestroy($image);echo json_encode(['width'=>$size[0],'height'=>$size[1],'mime'=>$mime]);exit;
}
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';$db=db_connect();
if($mode==='export'){
    $posts=[];foreach($db->table('cms_documents')->where('kind','post')->get()->getResultArray() as $row){
        $c=json_decode($row['content'],true);if(!isset($c['sourceId']))continue;
        $posts[]=['id'=>(int)$row['id'],'key'=>$row['slug'],'sourceId'=>$c['sourceId'],'cover'=>$c['cover']??'','thumbnail'=>$c['thumbnail']??'','thumbnailCover'=>$c['thumbnailCover']??'','html'=>$c['html']??'','hash'=>hash('sha256',$row['content'])];
    }echo json_encode($posts,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);exit;
}
if(!in_array($mode,['apply','apply-thumbnails'],true))throw new RuntimeException('Unknown operation.');
$thumbnails=$mode==='apply-thumbnails';$field=$thumbnails?'thumbnail':'cover';$target=$thumbnails?'targetThumbnail':'targetCover';
$manifest=json_decode(file_get_contents(WRITEPATH.($thumbnails?'blog-thumbnails-report.json':'blog-images-report.json')),true,64,JSON_THROW_ON_ERROR);$changed=0;
$db->transBegin();try{
    foreach($manifest['posts'] as $post){if(empty($post[$target]))continue;
        $row=$db->table('cms_documents')->where(['id'=>$post['id'],'kind'=>'post'])->get()->getRowArray();
        if(!$row||!hash_equals($post['hash'],hash('sha256',$row['content'])))throw new RuntimeException('Post edited concurrently: '.$post['key']);
        $c=json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);
        if(($c['sourceId']??null)!==$post['sourceId'])throw new RuntimeException('Source ID mismatch.');
        if(($c[$field]??'')===$post[$target]&&(!$thumbnails||($c['thumbnailCover']??'')===($c['cover']??'')))continue;
        $cover=$post[$target];$base=realpath($root.'/Web/public/wp-content/uploads');$file=realpath($root.'/Web/public'.rawurldecode($cover));
        if(!str_starts_with($cover,'/wp-content/uploads/')||!$file||!str_starts_with($file,$base.DIRECTORY_SEPARATOR)||!@getimagesize($file))throw new RuntimeException('Missing or invalid local cover.');
        $c[$field]=$cover;if($thumbnails)$c['thumbnailCover']=$c['cover']??'';
        $db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>0,'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
        $db->table('cms_documents')->where(['id'=>$row['id'],'revision'=>$row['revision']])->update(['content'=>json_encode($c,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR),'revision'=>(int)$row['revision']+1]);
        if($db->affectedRows()!==1)throw new RuntimeException('Concurrent revision.');$changed++;
    }
    if(!$db->transStatus())throw new RuntimeException('Cover transaction failed.');$db->transCommit();
}catch(Throwable $e){$db->transRollback();throw $e;}
echo json_encode(['updatedField'=>$field,'updatedPosts'=>$changed,'preserved'=>'Other media fields, HTML, title, slug, publication/modified timestamps, SEO, taxonomy and comments']);
