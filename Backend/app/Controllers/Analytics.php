<?php
namespace App\Controllers;

use App\Libraries\SiteAnalytics;

class Analytics extends BaseController
{
    public function visit()
    {
        $this->response->setHeader('Cache-Control','no-store');
        if((int)$this->request->getHeaderLine('Content-Length')>4000)return $this->response->setStatusCode(413);
        try{
            $input=$this->request->getJSON(true);
            if(!is_array($input))throw new \InvalidArgumentException('اطلاعات بازدید معتبر نیست.');
            (new SiteAnalytics())->record($input,$this->request->getUserAgent()->getAgentString());
            return $this->response->setStatusCode(204);
        }catch(\InvalidArgumentException $e){return $this->response->setStatusCode(422)->setJSON(['error'=>$e->getMessage()]);}
    }
}
