<?php
namespace App\Controllers;

use App\Libraries\BlogComments;

class AdminComments extends BaseController
{
    public function index()
    {
        helper('form');
        $rows=db_connect()->table('cms_comments c')->select('c.*,d.title as post_title')->join('cms_documents d','d.id=c.document_id')->orderBy('c.id','DESC')->get()->getResultArray();
        return view('cms/comments-list',['title'=>'دیدگاه‌های وبلاگ','activeGroup'=>'blog','sectionId'=>'blog-comments','dataTable'=>true,'comments'=>$rows,'statuses'=>BlogComments::STATUSES]);
    }

    public function show(int $id)
    {
        helper('form');
        $row=db_connect()->table('cms_comments c')->select('c.*,d.title as post_title')->join('cms_documents d','d.id=c.document_id')->where('c.id',$id)->get()->getRowArray();
        if(!$row)throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        return view('cms/comment',['title'=>'بررسی دیدگاه','activeGroup'=>'blog','sectionId'=>'blog-comments','comment'=>$row,'statuses'=>BlogComments::STATUSES]);
    }

    public function save(int $id)
    {
        $status=$this->request->getPost('status');$revision=$this->request->getPost('revision');
        if(!is_string($status)||!is_string($revision)||!ctype_digit($revision))return redirect()->back()->with('error','اطلاعات فرم معتبر نیست.');
        try{(new BlogComments())->moderate($id,(int)$revision,$status);}
        catch(\InvalidArgumentException $e){return redirect()->back()->with('error',$e->getMessage());}
        catch(\RuntimeException $e){if($e->getCode()!==409)throw $e;return $this->response->setStatusCode(409)->setBody(esc($e->getMessage()));}
        return redirect()->to('/admin/blog/comments/'.$id)->with('success','وضعیت دیدگاه ذخیره شد.')->withCookies();
    }
}
