<?php
// In-memory database and uniquely named images only; never changes ptaxi or its logo.
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
$config=config('Database');$config->defaultGroup='tests';
$config->tests=['DBDriver'=>'SQLite3','database'=>':memory:','DBPrefix'=>'','DBDebug'=>true];
$db=db_connect();$db->query('CREATE TABLE cms_documents (slug TEXT, published INTEGER, content TEXT)');
$db->table('cms_documents')->insert(['slug'=>'navigation','published'=>1,'content'=>'{"logo":""}']);
function iconResult(string $logo): \CodeIgniter\HTTP\ResponseInterface {
    db_connect()->table('cms_documents')->where('slug','navigation')->update(['content'=>json_encode(['logo'=>$logo])]);
    $controller=new \App\Controllers\BrandIcon();
    $controller->initController(service('request'),service('response'),service('logger'));
    return $controller->index();
}
function checkIcon(bool $ok,string $message):void {if(!$ok)throw new RuntimeException($message);}
$response=iconResult('');$default=$response->getBody();
checkIcon($response->getStatusCode()===200&&getimagesizefromstring($default)[0]===192,'Default PNG missing');
$dir=FCPATH.'media';$madeDir=!is_dir($dir);if($madeDir)mkdir($dir,0755);
$files=[];
try {
    foreach(['png','webp','jpg'] as $extension) {
        $name=bin2hex(random_bytes(16)).'.'.$extension;$file=$dir.'/'.$name;$files[]=$file;
        $source=imagecreatetruecolor(160,80);imagefill($source,0,0,imagecolorallocate($source,20,90,60));
        match($extension){'png'=>imagepng($source,$file),'webp'=>imagewebp($source,$file),'jpg'=>imagejpeg($source,$file)};
        imagedestroy($source);$original=hash_file('sha256',$file);
        $response=iconResult(base_url('media/'.$name));$body=$response->getBody();$size=getimagesizefromstring($body);
        checkIcon($response->getStatusCode()===200&&$size[0]===192&&$size[1]===192&&$size['mime']==='image/png','Raster icon invalid');
        checkIcon($body!==$default&&hash_file('sha256',$file)===$original,'Logo ignored or original changed');
        $icon=imagecreatefromstring($body);
        checkIcon((imagecolorat($icon,96,0)>>24)===127&&(imagecolorat($icon,96,96)>>24)===0,'Aspect ratio/transparency lost');
        imagedestroy($icon);
    }
    foreach(['http://127.0.0.1/private','https://evil.example/media/'.basename($file),'/media/../../.env','/media/%2e%2e/.env','/media/missing.webp','file:///etc/passwd'] as $invalid) {
        checkIcon(iconResult($invalid)->getStatusCode()===404,'Unsafe or missing logo was accepted');
    }
    // A new upload and removing the logo must change the same endpoint without a rebuild.
    checkIcon(iconResult('')->getBody()===$default,'Removing the custom logo did not restore the default');
    echo "Brand icon passed: PNG/JPEG/WebP, default/removal, 192x192 contain, alpha, unchanged originals and unsafe-source rejection.\n";
} finally {
    foreach($files as $file)if(is_file($file))unlink($file);
    if($madeDir)rmdir($dir);
}
