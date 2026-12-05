<?php
namespace App\Controllers;

use App\Libraries\BlogComments;

class Comments extends BaseController
{
    public function token()
    {
        // This route and the POST route deliberately remain outside the API CSRF exemption.
        $security=config('Security');
        $cookieName=$security->csrfProtection==='session'?config('Session')->cookieName:config('Cookie')->prefix.$security->cookieName;
        return $this->response->setHeader('Cache-Control','no-store')->setJSON(['token'=>csrf_hash(),'cookieName'=>$cookieName,'headerName'=>csrf_header(),'protection'=>$security->csrfProtection]);
    }

    public function index(string $slug)
    {
        $page=$this->request->getGet('page')??'1';
        if(!is_string($page)||!preg_match('/^[1-9][0-9]{0,6}$/D',$page))return $this->response->setStatusCode(404)->setJSON(['error'=>'صفحه پیدا نشد.']);
        try{return $this->response->setHeader('Cache-Control','no-store')->setJSON((new BlogComments())->published($slug,(int)$page));}
        catch(\RuntimeException $e){if($e->getCode()!==404)throw $e;return $this->response->setStatusCode(404)->setJSON(['error'=>$e->getMessage()]);}
    }

    public function create(string $slug)
    {
        $this->response->setHeader('Cache-Control','no-store');
        if(strlen($this->request->getBody())>24000)return $this->response->setStatusCode(413)->setJSON(['error'=>'متن درخواست بیش از حد طولانی است.']);
        if(!service('throttler')->check('blog-comments-'.hash('sha256',$this->request->getIPAddress()),60,60))return $this->response->setStatusCode(429)->setHeader('Retry-After','60')->setJSON(['error'=>'تعداد درخواست‌ها زیاد است؛ یک دقیقه دیگر تلاش کنید.']);
        try{$input=$this->request->getJSON(true);}catch(\Throwable){$input=null;}
        if(!is_array($input))return $this->response->setStatusCode(422)->setJSON(['error'=>'اطلاعات فرم معتبر نیست.']);
        if(!empty($input['website']))return $this->response->setStatusCode(422)->setJSON(['error'=>'ارسال خودکار مجاز نیست.']);
        $valid=BlogComments::validate($input);
        if($valid['errors'])return $this->response->setStatusCode(422)->setJSON(['error'=>'فیلدهای مشخص‌شده را بررسی کنید.','errors'=>$valid['errors']]);
        try{(new BlogComments())->submit($slug,$valid['values']);}
        catch(\RuntimeException $e){if($e->getCode()!==404)throw $e;return $this->response->setStatusCode(404)->setJSON(['error'=>$e->getMessage()]);}
        return $this->response->setStatusCode(201)->setJSON(['message'=>'دیدگاه شما ثبت شد و پس از تأیید مدیر نمایش داده می‌شود.']);
    }
}
