<?php
require __DIR__.'/../vendor/autoload.php';
require __DIR__.'/../app/Libraries/ContentStore.php';
$store = new App\Libraries\ContentStore();
check($store->publicContent(['cover'=>'/full.jpg','thumbnail'=>'/medium.jpg','thumbnailCover'=>'/full.jpg'])['thumbnail']==='/medium.jpg','Original thumbnail must be used for the matching cover');
check($store->publicContent(['cover'=>'/new.jpg','thumbnail'=>'/medium.jpg','thumbnailCover'=>'/full.jpg'])['thumbnail']==='','Changing a cover must not retain its old imported thumbnail');
check($store->publicContent(['thumbnail'=>'https://pooyeshtak30.ir/wp-content/uploads/medium.jpg'])['thumbnail']==='/wp-content/uploads/medium.jpg','Thumbnail must use the local mirror');
function check(bool $condition, string $message): void { if (!$condition) throw new RuntimeException($message); }
$clean = $store->html('<h2>آزمون فارسی</h2><p>متن سالم</p><script>alert(1)</script><img src="/media/photo.webp" onerror="alert(1)"><a href="javascript:alert(1)">پیوند</a><svg onload="alert(2)"></svg>');
check(str_contains($clean,'آزمون فارسی') && str_contains($clean,'متن سالم'),'Persian content must survive');
check(!preg_match('/script|onerror|onload|javascript:|<svg/i',$clean),'Unsafe markup must be removed');
check(str_contains($clean,'/media/photo.webp'),'Safe images must survive');
check($store->publicContent(['cover'=>'https://pooyeshtak30.ir/wp-content/uploads/test.jpg'])['cover']==='/wp-content/uploads/test.jpg','Original cover must use the local mirrored upload');
check($store->publicContent(['cover'=>'https://example.com/photo.jpg'])['cover']==='https://example.com/photo.jpg','External media must not be rewritten');
foreach(['[&hellip;]','[&amp;hellip;]','[&amp;amp;hellip;]','[&#8230;]','[&#x2026;]','[…]','[...]','[ &hellip; ]'] as $marker){
    check($store->validate(['excerpt'=>'متن خلاصه '.$marker])['excerpt']==='متن خلاصه','Read-more marker persisted on save');
    check($store->publicContent(['excerpt'=>'متن خلاصه '.$marker])['excerpt']==='متن خلاصه','Read-more marker leaked through API');
}
check($store->validate(['excerpt'=>'متن… [منبع] &amp; پایان'])['excerpt']==='متن… [منبع] &amp; پایان','Normal text/entities were changed');
foreach (['javascript:alert(1)','data:text/html,x','//evil.example'] as $url) {
    $rejected=false; try { $store->validate(['href'=>$url]); } catch (InvalidArgumentException) { $rejected=true; }
    check($rejected,'Unsafe URL accepted');
}
check($store->validate(['path'=>'/blog/test'])['path']==='/blog/test','Local paths must survive');
foreach(['','/media/logo.webp','https://example.test/logo.png'] as $logo)check($store->validate(['logo'=>$logo])['logo']===$logo,'Valid shared logo rejected');
foreach(['javascript:alert(1)','data:image/svg+xml,x','//example.test/logo.png','mailto:logo@example.test','tel:123','#logo','https://','/media/logo file.png'] as $logo){
    $rejected=false;try{$store->validate(['logo'=>$logo]);}catch(InvalidArgumentException){$rejected=true;}check($rejected,'Non-image logo URL accepted');
}
$formatted=$store->html('<p style="color:#ff0000;text-align:center;font-size:20px" onclick="alert(1)">متن قالب‌بندی‌شده</p><table><tr><td style="background-color:#ffff00">جدول</td></tr></table><p style="background-image:url(javascript:alert(1));behavior:url(x)">امن</p>');
check(str_contains($formatted,'color:#ff0000')||str_contains($formatted,'color: #ff0000'),'Editor font colors must survive');
check(str_contains($formatted,'text-align:center')||str_contains($formatted,'text-align: center'),'Editor alignment must survive');
check(!preg_match('/onclick|javascript:|behavior|background-image/i',$formatted),'Unsafe CSS must be removed');
echo "CMS content security checks passed.\n";
