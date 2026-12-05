<?php
namespace App\Controllers;

class BrandIcon extends BaseController
{
    public function index()
    {
        $row = db_connect()->table('cms_documents')->select('content')->where(['slug'=>'navigation','published'=>1])->get()->getRowArray();
        $logo = trim((string)(json_decode($row['content'] ?? '{}',true)['logo'] ?? ''));
        $file = FCPATH.'brand-default.png';
        if ($logo !== '') {
            $url = parse_url($logo);
            // Only read this CMS's uploaded images: never fetch arbitrary URLs or filesystem paths.
            $host = strtolower($url['host'] ?? '');
            if (!$url || ($host !== '' && $host !== strtolower(parse_url(base_url(),PHP_URL_HOST) ?? '')) ||
                isset($url['user']) || isset($url['pass']) ||
                !preg_match('~^/media/([a-f0-9]{32}\.(?:webp|png|jpe?g))$~D',$url['path'] ?? '',$match)) {
                return $this->response->setStatusCode(404)->setJSON(['error'=>'Logo must be an image uploaded to this CMS.']);
            }
            $file = FCPATH.'media/'.$match[1];
        }
        $size = is_file($file) ? @getimagesize($file) : false;
        if (!$size || filesize($file)>5*1024*1024 || $size[0]*$size[1]>16000000 ||
            !in_array($size['mime'],['image/png','image/jpeg','image/webp'],true) ||
            !($image = @imagecreatefromstring(file_get_contents($file)))) {
            return $this->response->setStatusCode(404)->setJSON(['error'=>'Logo image unavailable.']);
        }
        $canvas = imagecreatetruecolor(192,192);
        imagealphablending($canvas,false);
        imagesavealpha($canvas,true);
        imagefill($canvas,0,0,imagecolorallocatealpha($canvas,255,255,255,127));
        $scale = min(192/$size[0],192/$size[1]);
        $width = max(1,(int)round($size[0]*$scale)); $height = max(1,(int)round($size[1]*$scale));
        imagecopyresampled($canvas,$image,(int)((192-$width)/2),(int)((192-$height)/2),0,0,$width,$height,$size[0],$size[1]);
        ob_start(); imagepng($canvas); $png = ob_get_clean();
        imagedestroy($image); imagedestroy($canvas);
        return $this->response->setContentType('image/png')->setHeader('Cache-Control','public, max-age=300')->setBody($png);
    }
}
