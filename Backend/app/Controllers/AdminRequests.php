<?php
namespace App\Controllers;
use App\Libraries\SiteRequests;
use CodeIgniter\Exceptions\PageNotFoundException;

class AdminRequests extends BaseController
{
    private function entry(int $id):array
    {
        $row=db_connect()->table('cms_requests')->where('id',$id)->get()->getRowArray();
        if(!$row)throw PageNotFoundException::forPageNotFound();return $row;
    }
    public function index(string $type='all')
    {
        if($type!=='all'&&!isset(SiteRequests::TYPES[$type]))throw PageNotFoundException::forPageNotFound();
        helper('form');$query=db_connect()->table('cms_requests')->select('id,reference,type,name,phone,email,status,created_at')->orderBy('id','DESC');if($type!=='all')$query->where('type',$type);
        return view('cms/requests-list',['title'=>$type==='all'?'همه درخواست‌ها':SiteRequests::TYPES[$type],'activeGroup'=>'requests','sectionId'=>'requests-'.$type,'dataTable'=>true,'entries'=>$query->get()->getResultArray(),'types'=>SiteRequests::TYPES,'statuses'=>SiteRequests::STATUSES]);
    }
    public function show(int $id)
    {
        helper('form');$entry=$this->entry($id);
        $history=db_connect()->table('cms_request_history')->where('request_id',$id)->orderBy('id','DESC')->get()->getResultArray();
        return view('cms/request',['title'=>'بررسی درخواست '.$entry['reference'],'activeGroup'=>'requests','sectionId'=>'requests-'.$entry['type'],'entry'=>$entry,'fields'=>json_decode($entry['payload'],true)['fields'],'history'=>$history,'types'=>SiteRequests::TYPES,'statuses'=>SiteRequests::STATUSES]);
    }
    public function save(int $id)
    {
        $entry=$this->entry($id);$status=$this->request->getPost('status');$revision=$this->request->getPost('revision');$notes=$this->request->getPost('internal_notes');
        if(!is_string($status)||!is_string($revision)||!ctype_digit($revision)||!is_string($notes))return redirect()->back()->with('error','اطلاعات فرم معتبر نیست.')->withCookies();
        try{(new SiteRequests())->manage($id,(int)$revision,$status,$notes,(int)session('admin_id'));}
        catch(\InvalidArgumentException $e){return redirect()->back()->with('error',$e->getMessage())->withInput()->withCookies();}
        catch(\RuntimeException $e){if($e->getCode()!==409)throw $e;return $this->response->setStatusCode(409)->setBody(esc($e->getMessage()));}
        return redirect()->to('/admin/requests/'.$entry['id'])->with('success','وضعیت و یادداشت درخواست ذخیره شد.')->withCookies();
    }
    public function download(int $id)
    {
        $entry=$this->entry($id);$file=$entry['attachment_path'];$root=realpath(SiteRequests::attachmentDirectory());
        if(!preg_match('/^[a-f0-9]{32}\.(?:jpg|png|webp|pdf)$/D',$file)||!$root)throw PageNotFoundException::forPageNotFound();
        $path=realpath($root.DIRECTORY_SEPARATOR.$file);if(!$path||dirname($path)!==$root||!is_file($path))throw PageNotFoundException::forPageNotFound();
        return $this->response->download($path,null)->setFileName('receipt-'.$entry['reference'].'.'.pathinfo($file,PATHINFO_EXTENSION))->setHeader('Cache-Control','no-store, private')->setHeader('X-Content-Type-Options','nosniff')->setHeader('X-Robots-Tag','noindex, nofollow');
    }
}
