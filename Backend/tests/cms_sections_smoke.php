<?php
require __DIR__.'/../vendor/autoload.php';
if(!defined('APPPATH'))define('APPPATH',dirname(__DIR__).'/app/');
$registry=new App\Libraries\CmsSections();
$documents=json_decode(file_get_contents(APPPATH.'Database/Seeds/site-content.json'),true,64,JSON_THROW_ON_ERROR);
$bySlug=[];foreach($documents as $document)$bySlug[$document['slug']]=$document['content'];
foreach($registry->all() as $id=>$section){
    $content=$bySlug[$section['document']] ?? throw new RuntimeException('Missing document '.$id);
    $fragment=$registry->pick($content,$section);
    if($registry->merge($content,$fragment,$section)!==$content)throw new RuntimeException('Section changes unrelated data: '.$id);
}
$old=$bySlug['homepage'];$section=$registry->get('hero-stats');$patch=$registry->pick($old,$section);$key=array_key_first($patch['copy']);$patch['copy'][$key]='آزمون';$new=$registry->merge($old,$patch,$section);
if($new['slides']!==$old['slides'] || $new['copy'][$key]!=='آزمون')throw new RuntimeException('Section merge failed');
$patch['copy']['unrelated']='x';$refused=false;try{$registry->merge($old,$patch,$section);}catch(InvalidArgumentException){$refused=true;}
if(!$refused)throw new RuntimeException('Cross-section field injection was accepted');
echo 'CMS section isolation checks passed: '.count($registry->all())." sections.\n";
