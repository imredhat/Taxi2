<?php
// Verifies that raster files pass and HTML / PHP-bearing image polyglots do not.
$base=dirname(__DIR__).'/writable/blog-image-test-'.bin2hex(random_bytes(8));$helper=dirname(__DIR__).'/scripts/blog_images.php';$files=[];
function mediaExit(string $helper,string $file):int{$out=[];$code=0;exec(escapeshellarg(PHP_BINARY).' '.escapeshellarg($helper).' verify '.escapeshellarg($file),$out,$code);return $code;}
try{
    $good=$base.'-valid.tmp';$files[]=$good;$image=imagecreatetruecolor(4,4);imagepng($image,$good);imagedestroy($image);
    if(mediaExit($helper,$good)!==0)throw new RuntimeException('Valid raster image rejected.');
    $html=$base.'-html.tmp';$files[]=$html;file_put_contents($html,'<html><script>alert(1)</script></html>');
    if(mediaExit($helper,$html)===0)throw new RuntimeException('HTML accepted as image.');
    $poly=$base.'-polyglot.tmp';$files[]=$poly;file_put_contents($poly,file_get_contents($good).'<?php echo "malicious";');
    if(mediaExit($helper,$poly)===0)throw new RuntimeException('PHP-bearing image accepted.');
    file_put_contents($poly,file_get_contents($good).'<?=system("id")?>');if(mediaExit($helper,$poly)===0)throw new RuntimeException('Executable short tag accepted.');
    file_put_contents($poly,file_get_contents($good)."\0<?=\0\1");if(mediaExit($helper,$poly)!==0)throw new RuntimeException('Binary coincidence mistaken for PHP code.');
    file_put_contents($poly,file_get_contents($good)."<?=o(s(\xa3\x84\x55");if(mediaExit($helper,$poly)!==0)throw new RuntimeException('Compressed image bytes mistaken for executable text.');
    echo "Blog media checks passed: decoded raster accepted, HTML and PHP-bearing images rejected.\n";
}finally{foreach($files as $file)if(is_file($file))unlink($file);}
