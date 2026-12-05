<?php
// Read-only comparison against the explicitly fetched, whitelisted WordPress snapshot.
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
$source=json_decode(file_get_contents(APPPATH.'Database/Seeds/blog-taxonomy.json'),true);$taxonomy=new \App\Libraries\BlogTaxonomy();$terms=$taxonomy->all();$links=$taxonomy->forDocuments();$db=db_connect();
$termsBySource=[];foreach($terms as $term)$termsBySource[$term['taxonomy'].':'.$term['sourceId']]=$term;
foreach($source['terms'] as $expected){$actual=$termsBySource[$expected['taxonomy'].':'.$expected['sourceId']]??throw new RuntimeException('Missing term');if($actual['slug']!==$expected['slug']||$actual['publicPath']!==$expected['publicPath'])throw new RuntimeException('Term slug or URL changed');}
$verified=[];
foreach($source['posts'] as $post){$row=$db->table('cms_documents')->where('slug','post-wp-'.$post['sourceId'])->get()->getRowArray();if(!$row)throw new RuntimeException('Missing source post');
    $c=json_decode($row['content'],true);if($row['published_at']!==str_replace('T',' ',$post['date'])||$row['published_at_gmt']!==str_replace('T',' ',$post['dateGmt'])||$c['date']!==substr($post['date'],0,10)||$c['publishedAt']!==$post['dateGmt'].'Z')throw new RuntimeException('Date mismatch: '.$row['slug']);
    foreach(['categories','tags'] as $field){$actual=array_column($links[$row['id']][$field]??[],'sourceId');$expected=$post[$field];sort($actual);sort($expected);if($actual!==$expected)throw new RuntimeException('Association mismatch: '.$row['slug']);}
    $verified[]=['sourceId'=>$post['sourceId'],'databaseLocal'=>$row['published_at'],'databaseGmt'=>$row['published_at_gmt'],'categories'=>count($post['categories']),'tags'=>count($post['tags'])];
}
echo json_encode(['verifiedPosts'=>count($verified),'categories'=>count(array_filter($terms,fn($t)=>$t['taxonomy']==='category')),'tags'=>count(array_filter($terms,fn($t)=>$t['taxonomy']==='tag')),'latest'=>$verified[0],'oldest'=>$verified[array_key_last($verified)]],JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE)."\n";
