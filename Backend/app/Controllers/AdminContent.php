<?php
namespace App\Controllers;
use App\Libraries\ContentStore;
use CodeIgniter\Exceptions\PageNotFoundException;
use App\Libraries\CmsSections;
class AdminContent extends BaseController
{
    private ?string $sectionId = null;
    public function index()
    {
        helper('form'); $db=db_connect();
        return view('cms/dashboard',['title'=>'داشبورد','counts'=>['posts'=>$db->table('cms_documents')->where('kind','post')->countAllResults(),'pages'=>$db->table('cms_documents')->where('kind','page')->countAllResults(),'sections'=>count((new CmsSections())->all())]]);
    }
    public function group(string $group)
    {
        helper('form');$registry=new CmsSections();$groups=$registry->groups();
        if(!isset($groups[$group]))throw PageNotFoundException::forPageNotFound();
        return view('cms/group',['title'=>$groups[$group],'activeGroup'=>$group,'sections'=>array_filter($registry->all(),fn($section)=>$section['group']===$group)]);
    }
    public function listing(string $kind)
    {
        if(!in_array($kind,['post','page'],true))throw PageNotFoundException::forPageNotFound();
        helper('form');$title=$kind==='post'?'مطالب وبلاگ':'برگه‌های سایت';
        return view('cms/listing',['title'=>$title,'activeGroup'=>$kind==='post'?'blog':'pages','kind'=>$kind,'documents'=>db_connect()->table('cms_documents')->select('id,slug,title,kind,published,revision,updated_at,content,published_at')->where('kind',$kind)->orderBy('published_at','DESC')->orderBy('id','DESC')->get()->getResultArray(),'dataTable'=>true]);
    }
    public function createForm(string $kind)
    {
        if(!in_array($kind,['post','page'],true))throw PageNotFoundException::forPageNotFound();
        helper('form');return view('cms/create',['title'=>$kind==='post'?'مطلب جدید':'برگه جدید','kind'=>$kind,'activeGroup'=>$kind==='post'?'blog':'pages']);
    }
    public function media() { helper('form');return view('cms/media',['title'=>'کتابخانه رسانه','activeGroup'=>'media']); }
    public function account() { helper('form');return view('cms/account',['title'=>'امنیت حساب','activeGroup'=>'account']); }
    public function section(string $id)
    {
        helper('form');$registry=new CmsSections();$section=$registry->get($id);
        $doc=db_connect()->table('cms_documents')->where('slug',$section['document'])->get()->getRowArray();
        if(!$doc)throw PageNotFoundException::forPageNotFound();
        $failed=session()->getFlashdata('failed_content');$failedSection=session()->getFlashdata('failed_section');
        $fragment=$registry->pick(json_decode($doc['content'],true,64,JSON_THROW_ON_ERROR),$section);
        if($failed && $failedSection===$id)$fragment=json_decode($failed,true,64,JSON_THROW_ON_ERROR);
        return view('cms/section',['title'=>$section['title'],'sectionId'=>$id,'section'=>$section,'activeGroup'=>$section['group'],'document'=>$doc,'fragment'=>$fragment]);
    }
    public function saveSection(string $id) { $this->sectionId=$id;return $this->save((new CmsSections())->get($id)['document']); }
    public function edit(string $slug)
    {
        helper('form'); $doc = db_connect()->table('cms_documents')->where('slug',$slug)->get()->getRowArray();
        if (!$doc) throw PageNotFoundException::forPageNotFound();
        if($doc['kind']==='settings') {
            $section=(new CmsSections())->firstFor($slug);
            if($section)return redirect()->to('/admin/sections/'.$section);
        }
        $taxonomy=new \App\Libraries\BlogTaxonomy();
        return view('cms/editor',['document'=>$doc,'terms'=>$doc['kind']==='post'?$taxonomy->all():[],'selectedTerms'=>$doc['kind']==='post'?array_column(array_merge(...array_values($taxonomy->forDocuments()[$doc['id']]??[[]])),'id'):[],'title'=>$doc['title'],'activeGroup'=>$doc['kind']==='post'?'blog':'pages','richEditor'=>isset(json_decode($doc['content'],true)['html']),'history'=>db_connect()->table('cms_revisions')->select('revision,created_at,admin_id')->where('document_id',$doc['id'])->orderBy('id','DESC')->limit(15)->get()->getResultArray()]);
    }
    public function save(string $slug)
    {
        $db = db_connect(); $row = $db->table('cms_documents')->where('slug',$slug)->get()->getRowArray();
        if (!$row) throw PageNotFoundException::forPageNotFound();
        try {
            $raw = (string)$this->request->getPost('content');
            if (strlen($raw)>2000000) throw new \InvalidArgumentException('محتوا از حجم مجاز بزرگ‌تر است.');
            $content = json_decode($raw,true,64,JSON_THROW_ON_ERROR);
            if (!is_array($content) || array_is_list($content)) throw new \InvalidArgumentException('ساختار سند معتبر نیست.');
            $old = json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);
            if($row['kind']==='page' && isset($old['date']) && $this->request->getPost('content_date_jalali')!==null){
                $content['date']=\App\Libraries\AdminDate::fromJalali((string)$this->request->getPost('content_date_jalali'))->format('Y-m-d');
            }
            if($this->sectionId)$content=(new CmsSections())->merge($old,$content,(new CmsSections())->get($this->sectionId));
            if (isset($old['slug']) && ($content['slug'] ?? null)!==$old['slug']) throw new \InvalidArgumentException('نامک برگه پس از ساخت ثابت است؛ از ایجاد برگه جدید استفاده کنید.');
            foreach(['publicPath','sourceId','sourceModified','publishedAt','publishedLocal','taxonomySourceVersion','legacyPaths','serviceType','source'] as $field)if(array_key_exists($field,$old)&&($content[$field]??null)!==$old[$field])throw new \InvalidArgumentException('نشانی و اطلاعات مبدأ برای حفظ سئوی سایت ثابت است.');
            $publication=[];$taxonomyIds=null;
            if($row['kind']==='post'){
                if(isset($old['sourceId'])&&($content['date']??'')!==($old['date']??''))throw new \InvalidArgumentException('تاریخ انتشار اصلی مطلب واردشده ثابت است.');
                if($this->request->getPost('taxonomies_present')==='1')$taxonomyIds=(new \App\Libraries\BlogTaxonomy())->validateSelection($this->request->getPost('categories')??[],$this->request->getPost('tags')??[]);
                $local=(string)$this->request->getPost('published_local');
                if($this->request->getPost('published_jalali')!==null){
                    $local=\App\Libraries\AdminDate::fromJalali((string)$this->request->getPost('published_jalali'),(string)$this->request->getPost('published_time'))->format('Y-m-d\TH:i:s');
                }
                if($local){
                    if(strlen($local)===16)$local.=':00';
                    if(isset($old['sourceId'])){
                        if(str_replace('T',' ',$local)!==$row['published_at'])throw new \InvalidArgumentException('تاریخ و ساعت اصلی مطلب واردشده ثابت است.');
                    }else{
                        $date=\DateTimeImmutable::createFromFormat('!Y-m-d\TH:i:s',$local,new \DateTimeZone('Asia/Tehran'));
                        if(!$date||$date->format('Y-m-d\TH:i:s')!==$local)throw new \InvalidArgumentException('تاریخ انتشار معتبر نیست.');
                        $publication=['published_at'=>$date->format('Y-m-d H:i:s'),'published_at_gmt'=>$date->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s')];
                        $content['date']=substr($local,0,10);$content['publishedLocal']=$local;$content['publishedAt']=str_replace(' ','T',$publication['published_at_gmt']).'Z';
                    }
                }
            }
            $this->shape($old,$content);
            $content = (new ContentStore())->validate($content);
            if(isset($content['publicPath']))$content['modified']=gmdate('Y-m-d\TH:i:s\Z');
            if (!$row['locked'] && $this->request->getPost('published')==='1' && (!trim($content['title'] ?? '') || !trim($content['html'] ?? ''))) throw new \InvalidArgumentException('برای انتشار، عنوان و متن کامل را وارد کنید.');
            if ($slug==='home-sections') {
                $fleet = json_decode($db->table('cms_documents')->where('slug','vehicles')->get()->getRow('content'),true);
                foreach ($content['packageGroups'] ?? [] as $group) foreach ($group['vehicles'] ?? [] as $index) if (!is_int($index) || $index<0 || $index>=count($fleet['vehicles'] ?? [])) throw new \InvalidArgumentException('شماره خودرو در پکیج معتبر نیست.');
                foreach ($content['stats'] ?? [] as $stat) if (!is_int($stat['target']) || $stat['target']<0) throw new \InvalidArgumentException('آمار باید عدد صحیح و غیرمنفی باشد.');
            }
            if ($slug==='vehicles') {
                if (count($content['vehicles'])!==count($content['vehiclePhotos'])) throw new \InvalidArgumentException('هر خودرو باید یک تصویر متناظر داشته باشد.');
                $home = json_decode($db->table('cms_documents')->where('slug','home-sections')->get()->getRow('content'),true);
                foreach ($home['packageGroups'] as $group) foreach ($group['vehicles'] as $index) if ($index>=count($content['vehicles'])) throw new \InvalidArgumentException('این خودرو در یک پکیج استفاده شده؛ ابتدا پکیج را ویرایش کنید.');
            }
            $revision = (int)$this->request->getPost('revision');
            $title = trim((string)$this->request->getPost('title'));
            if ($title==='' || mb_strlen($title)>250) throw new \InvalidArgumentException('عنوان معتبر وارد کنید.');
            $db->transBegin();
            $db->table('cms_documents')->where(['id'=>$row['id'],'revision'=>$revision])->update(['title'=>$title,'content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR),'published'=>$row['locked'] ? 1 : (int)($this->request->getPost('published')==='1'),'revision'=>$revision+1,'updated_at'=>gmdate('c')]+$publication);
            if ($db->affectedRows()!==1) { $db->transRollback(); return $this->response->setStatusCode(409)->setBody('این محتوا در پنجره دیگری تغییر کرده است. پیش از بارگذاری مجدد، از تغییرات خود کپی بگیرید.'); }
            $db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>session('admin_id'),'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
            if($taxonomyIds!==null)(new \App\Libraries\BlogTaxonomy($db))->sync((int)$row['id'],$taxonomyIds);
            if (!$db->transStatus()) throw new \RuntimeException('Database transaction failed');
            $db->transCommit();
            return redirect()->to($this->editUrl($slug))->with('success','تغییرات این بخش ذخیره شد.');
        } catch (\JsonException|\InvalidArgumentException $e) {
            return redirect()->to($this->editUrl($slug))->with('error',$e->getMessage())->with('failed_content',(string)$this->request->getPost('content'))->with('failed_section',$this->sectionId);
        } catch (\Throwable $e) {
            $db->transRollback(); log_message('error','CMS save failed: {message}',['message'=>$e->getMessage()]);
            return redirect()->to($this->editUrl($slug))->with('error','ذخیره انجام نشد. از متن خود کپی بگیرید و دوباره تلاش کنید.')->with('failed_content',(string)$this->request->getPost('content'))->with('failed_section',$this->sectionId);
        }
    }
    private function editUrl(string $slug): string { return $this->sectionId?'/admin/sections/'.$this->sectionId:'/admin/content/'.$slug; }
    private function shape(mixed $old, mixed $new): void
    {
        if (is_array($old)) {
            if (!is_array($new)) throw new \InvalidArgumentException('نوع فیلدها نباید تغییر کند.');
            if (array_is_list($old)) {
                if (count($old) && !count($new)) throw new \InvalidArgumentException('این فهرست باید حداقل یک آیتم داشته باشد.');
                foreach ($new as $index=>$item) if (count($old)) {
                    $template = $old[$index] ?? $old[0];
                    if (is_array($item) && !array_is_list($item)) foreach ($old as $candidate) {
                        if (is_array($candidate) && !array_diff(array_keys($candidate),array_keys($item)) && !array_diff(array_keys($item),array_keys($candidate))) { $template=$candidate; break; }
                    }
                    $this->shape($template,$item);
                }
            } else {
                if (array_diff(array_keys($new),array_keys($old))) throw new \InvalidArgumentException('افزودن فیلد ناشناخته مجاز نیست.');
                foreach ($old as $key=>$value) { if (!array_key_exists($key,$new)) throw new \InvalidArgumentException('فیلد ضروری حذف شده است: '.$key); $this->shape($value,$new[$key]); }
            }
        } elseif (gettype($old)!==gettype($new) && !(is_int($old) && is_float($new))) throw new \InvalidArgumentException('نوع مقدار فیلد معتبر نیست.');
    }
    public function create()
    {
        $slug = trim((string)$this->request->getPost('slug')); $kind = (string)$this->request->getPost('kind'); $title = trim((string)$this->request->getPost('title'));
        if (!preg_match('/^[\p{L}\p{N}\p{M}]+(?:-[\p{L}\p{N}\p{M}]+)*$/uD',$slug) || mb_strlen($slug)>70 || in_array(strtolower($slug),['admin','api','cms-api','assets','images','media','driver','passenger','support','home','index1'],true) || !in_array($kind,['page','post'],true) || !$title || mb_strlen($title)>250) return redirect()->to('/admin/'.($kind==='post'?'blog':'pages').'/create')->with('error','عنوان و نامک فارسی یا انگلیسی معتبر وارد کنید.');
        // Public Persian slugs remain exact; private API/admin identifiers stay ASCII.
        $key = ($kind==='post'?'post-':'custom-').(preg_match('/^[a-z0-9-]+$/D',$slug)?$slug:'entry-'.bin2hex(random_bytes(8)));
        if (db_connect()->table('cms_documents')->where('slug',$key)->countAllResults()) return redirect()->to('/admin/'.($kind==='post'?'blog':'pages').'/create')->with('error','نامک تکراری است.');
        foreach((new ContentStore())->documents(false) as $doc)if(($doc['content']['publicPath']??'')==='/'.$slug.'/')return redirect()->to('/admin/'.($kind==='post'?'blog':'pages').'/create')->with('error','این نشانی قبلاً استفاده شده است.');
        $now=new \DateTimeImmutable('now',new \DateTimeZone('Asia/Tehran'));
        $payload = ['title'=>$title,'slug'=>$slug,'excerpt'=>'','cover'=>'','html'=>'','date'=>$now->format('Y-m-d'),'publishedLocal'=>$now->format('Y-m-d\TH:i:s'),'publicPath'=>'/'.$slug.'/','legacyPaths'=>[],'publishedAt'=>gmdate('Y-m-d\TH:i:s\Z'),'modified'=>gmdate('Y-m-d\TH:i:s\Z'),'seo'=>['title'=>$title.' | پویش تاکسی','meta'=>[['name'=>'description','content'=>''],['name'=>'robots','content'=>'index, follow, max-image-preview:large']]]];
        db_connect()->table('cms_documents')->insert(['slug'=>$key,'title'=>$title,'kind'=>$kind,'content'=>json_encode($payload,JSON_UNESCAPED_UNICODE),'published'=>0,'locked'=>0,'revision'=>1,'sort_order'=>100,'updated_at'=>gmdate('c'),'published_at'=>$now->format('Y-m-d H:i:s'),'published_at_gmt'=>gmdate('Y-m-d H:i:s')]);
        return redirect()->to('/admin/content/'.$key)->with('success','پیش‌نویس ساخته شد؛ پس از تکمیل، آن را منتشر کنید.');
    }
    public function upload()
    {
        try { $url=$this->storeImage();return redirect()->to('/admin/media')->with('success','تصویر ذخیره شد.')->with('media_url',$url); }
        catch(\InvalidArgumentException $e){return redirect()->to('/admin/media')->with('error',$e->getMessage());}
    }
    public function editorUpload()
    {
        try{return $this->response->setJSON(['url'=>$this->storeImage(),'csrfName'=>csrf_token(),'csrfHash'=>csrf_hash()]);}
        catch(\InvalidArgumentException $e){return $this->response->setStatusCode(422)->setJSON(['error'=>$e->getMessage(),'csrfName'=>csrf_token(),'csrfHash'=>csrf_hash()]);}
    }
    private function storeImage(): string
    {
        $file = $this->request->getFile('image');
        if (!$file || !$file->isValid() || $file->getSize()>5*1024*1024 || !in_array($file->getMimeType(),['image/jpeg','image/png','image/webp'],true)) throw new \InvalidArgumentException('فقط JPG، PNG یا WebP تا ۵ مگابایت مجاز است.');
        $size = @getimagesize($file->getTempName());
        if (!$size || $size[0]*$size[1]>16000000) throw new \InvalidArgumentException('ابعاد تصویر بیش از حد مجاز است.');
        $image = @imagecreatefromstring(file_get_contents($file->getTempName()));
        if (!$image) throw new \InvalidArgumentException('تصویر قابل پردازش نیست.');
        $dir = FCPATH.'media'; if (!is_dir($dir)) mkdir($dir,0755,true);
        $name = bin2hex(random_bytes(16)).'.webp'; imagealphablending($image,false); imagesavealpha($image,true);
        $ok = imagewebp($image,$dir.DIRECTORY_SEPARATOR.$name,85); imagedestroy($image);
        if (!$ok) throw new \RuntimeException('Image storage failed');
        return base_url('media/'.$name);
    }
}
