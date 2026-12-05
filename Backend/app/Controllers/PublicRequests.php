<?php
namespace App\Controllers;
use App\Libraries\SiteRequests;

class PublicRequests extends BaseController
{
    public function create()
    {
        $this->response->setHeader('Cache-Control','no-store');
        if(!service('throttler')->check('site-requests-'.hash('sha256',$this->request->getIPAddress()),60,60))return $this->response->setStatusCode(429)->setHeader('Retry-After','60')->setJSON(['error'=>'تعداد ارسال‌ها زیاد است؛ یک دقیقه دیگر تلاش کنید.']);
        $json=$this->request->getPost('payload');
        if(!is_string($json)||strlen($json)>50000)return $this->response->setStatusCode(422)->setJSON(['error'=>'اطلاعات فرم معتبر نیست یا بیش از حد طولانی است.']);
        try{
            $input=json_decode($json,true,16,JSON_THROW_ON_ERROR);
            if(!is_array($input))throw new \InvalidArgumentException('اطلاعات فرم معتبر نیست.');
            $result=(new SiteRequests())->submit($input,$this->request->getFile('receipt'));
            return $this->response->setStatusCode(201)->setJSON($result+['message'=>'درخواست شما ثبت شد و برای بررسی در اختیار مجموعه قرار گرفت.']);
        }catch(\JsonException|\InvalidArgumentException $e){return $this->response->setStatusCode(422)->setJSON(['error'=>$e instanceof \JsonException?'ساختار اطلاعات فرم معتبر نیست.':$e->getMessage()]);}
        catch(\RuntimeException $e){if($e->getCode()!==409)throw $e;return $this->response->setStatusCode(409)->setJSON(['error'=>$e->getMessage()]);}
    }
}
