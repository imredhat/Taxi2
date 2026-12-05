<?php
namespace App\Controllers;
use App\Libraries\BlogTaxonomy;
use CodeIgniter\Exceptions\PageNotFoundException;
class AdminTaxonomy extends BaseController
{
    private function base(string $type):string { if(!in_array($type,['category','tag'],true))throw PageNotFoundException::forPageNotFound();return '/admin/blog/'.($type==='category'?'categories':'tags'); }
    public function listing(string $type)
    {
        $base=$this->base($type);helper('form');
        return view('cms/taxonomy-list',['title'=>$type==='category'?'دسته‌بندی‌های وبلاگ':'برچسب‌ها و هشتگ‌ها','type'=>$type,'base'=>$base,'activeGroup'=>'blog','sectionId'=>'taxonomy-'.$type,'terms'=>array_filter((new BlogTaxonomy())->all(),fn($t)=>$t['taxonomy']===$type),'dataTable'=>true]);
    }
    public function form(string $type,int $id=0)
    {
        $base=$this->base($type);helper('form');$term=$id?db_connect()->table('cms_terms')->where(['id'=>$id,'taxonomy'=>$type])->get()->getRowArray():null;
        if($id&&!$term)throw PageNotFoundException::forPageNotFound();
        return view('cms/taxonomy-form',['title'=>($id?'ویرایش ':'افزودن ').($type==='category'?'دسته‌بندی':'برچسب'),'type'=>$type,'base'=>$base,'term'=>$term,'activeGroup'=>'blog','sectionId'=>'taxonomy-'.$type,'parents'=>array_filter((new BlogTaxonomy())->all(),fn($t)=>$t['taxonomy']==='category')]);
    }
    public function save(string $type)
    {
        $base=$this->base($type);$db=db_connect();$id=(int)$this->request->getPost('id');$row=$id?$db->table('cms_terms')->where(['id'=>$id,'taxonomy'=>$type])->get()->getRowArray():null;
        if($id&&!$row)throw PageNotFoundException::forPageNotFound();
        try{
            $name=trim((string)$this->request->getPost('name'));$slug=trim((string)$this->request->getPost('slug'));$description=trim(strip_tags((string)$this->request->getPost('description')));
            if(!$name||mb_strlen($name)>250||preg_match('/[<>\x00-\x1f]/u',$name)||mb_strlen($description)>5000)throw new \InvalidArgumentException('نام و توضیحات معتبر وارد کنید.');
            if($row){if($slug!==$row['slug'])throw new \InvalidArgumentException('نامک و نشانی برای حفظ سئو ثابت هستند.');$publicPath=$row['public_path'];$parentId=$row['parent_id'];}
            else{
                if(!preg_match('/^[\p{L}\p{N}\p{M}]+(?:-[\p{L}\p{N}\p{M}]+)*$/uD',$slug)||mb_strlen($slug)>190)throw new \InvalidArgumentException('نامک فارسی یا انگلیسی معتبر وارد کنید.');
                if($db->table('cms_terms')->where(['taxonomy'=>$type,'slug'=>$slug])->countAllResults())throw new \InvalidArgumentException('این نامک قبلاً استفاده شده است.');
                $parentId=$type==='category'?(int)$this->request->getPost('parent_id'):0;
                $parent=$parentId?$db->table('cms_terms')->where(['id'=>$parentId,'taxonomy'=>'category'])->get()->getRowArray():null;
                if($parentId&&!$parent)throw new \InvalidArgumentException('دسته والد وجود ندارد.');
                $publicPath=($parent?$parent['public_path']:'/'.($type==='category'?'category':'tag').'/').$slug.'/';$parentId=$parentId?:null;
            }
            $data=['name'=>$name,'description'=>$description,'slug'=>$slug,'taxonomy'=>$type,'public_path'=>$publicPath,'parent_id'=>$parentId,'updated_at'=>gmdate('c'),'revision'=>($row?(int)$row['revision']:0)+1];
            if($row){$db->table('cms_terms')->where(['id'=>$id,'revision'=>(int)$this->request->getPost('revision')])->update($data);if($db->affectedRows()!==1)return $this->response->setStatusCode(409)->setBody('این مورد در پنجره دیگری تغییر کرده است. صفحه را تازه کنید.');}
            else{$db->table('cms_terms')->insert($data+['source_id'=>null]);$id=(int)$db->insertID();}
            return redirect()->to($base.'/'.$id)->with('success','دسته‌بندی یا برچسب ذخیره شد.');
        }catch(\InvalidArgumentException $e){return redirect()->to($id?$base.'/'.$id:$base.'/create')->withInput()->with('error',$e->getMessage());}
    }
}
