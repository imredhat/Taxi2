<?php
namespace App\Libraries;

use CodeIgniter\Database\BaseConnection;
use InvalidArgumentException;
use RuntimeException;

class BlogComments
{
    public const STATUSES=['pending'=>'در انتظار بررسی','approved'=>'تأییدشده','rejected'=>'ردشده'];
    private BaseConnection $db;

    public function __construct(?BaseConnection $db=null) { $this->db=$db??db_connect(); }

    public function post(string $slug): array
    {
        $post=$this->db->table('cms_documents')->where(['slug'=>$slug,'kind'=>'post','published'=>1])->get()->getRowArray();
        if(!$post) throw new RuntimeException('مطلب پیدا نشد.',404);
        return $post;
    }

    public static function validate(array $input): array
    {
        $values=[];$errors=[];
        foreach(['name','email','body'] as $field){
            $value=$input[$field]??'';
            if(!is_string($value)){$errors[$field]='مقدار این فیلد معتبر نیست.';$value='';}
            $values[$field]=trim(str_replace(["\r\n","\r"],"\n",$value));
        }
        if(mb_strlen($values['name'])<2||mb_strlen($values['name'])>100)$errors['name']='نام خود را بین ۲ تا ۱۰۰ نویسه وارد کنید.';
        if(mb_strlen($values['body'])<5||mb_strlen($values['body'])>5000)$errors['body']='متن دیدگاه باید بین ۵ تا ۵۰۰۰ نویسه باشد.';
        if($values['email']!==''&&(strlen($values['email'])>254||!filter_var($values['email'],FILTER_VALIDATE_EMAIL)))$errors['email']='نشانی ایمیل معتبر وارد کنید یا این فیلد را خالی بگذارید.';
        foreach($values as $field=>$value)if(preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u',$value))$errors[$field]='نویسهٔ نامعتبر را از متن حذف کنید.';
        return ['values'=>$values,'errors'=>$errors];
    }

    public function submit(string $slug,array $input): int
    {
        $post=$this->post($slug);$valid=self::validate($input);
        if($valid['errors'])throw new InvalidArgumentException('فیلدهای دیدگاه را بررسی کنید.');
        $values=$valid['values'];
        // Duplicate retries must not create multiple moderation requests.
        $duplicate=$this->db->table('cms_comments')->where(['document_id'=>$post['id'],'name'=>$values['name'],'email'=>$values['email'],'body'=>$values['body']])->where('created_at >=',gmdate('Y-m-d H:i:s',time()-86400))->get()->getRowArray();
        if($duplicate)return (int)$duplicate['id'];
        $now=gmdate('Y-m-d H:i:s');
        $this->db->table('cms_comments')->insert($values+['document_id'=>$post['id'],'status'=>'pending','revision'=>1,'created_at'=>$now,'updated_at'=>$now]);
        return (int)$this->db->insertID();
    }

    public function published(string $slug,int $page=1): array
    {
        $post=$this->post($slug);$where=['document_id'=>$post['id'],'status'=>'approved'];
        $total=$this->db->table('cms_comments')->where($where)->countAllResults();
        $pages=max(1,(int)ceil($total/20));
        if($page<1||$page>$pages)throw new RuntimeException('صفحهٔ دیدگاه‌ها پیدا نشد.',404);
        $rows=$this->db->table('cms_comments')->select('id,name,body,created_at')->where($where)->orderBy('id','DESC')->limit(20,($page-1)*20)->get()->getResultArray();
        return ['comments'=>array_map(static fn($row)=>['id'=>(int)$row['id'],'name'=>$row['name'],'body'=>$row['body'],'createdAt'=>str_replace(' ','T',$row['created_at']).'Z'],$rows),'total'=>$total,'page'=>$page,'pages'=>$pages];
    }

    public function moderate(int $id,int $revision,string $status): void
    {
        if(!isset(self::STATUSES[$status]))throw new InvalidArgumentException('وضعیت معتبر نیست.');
        $this->db->table('cms_comments')->where(['id'=>$id,'revision'=>$revision])->update(['status'=>$status,'revision'=>$revision+1,'updated_at'=>gmdate('Y-m-d H:i:s')]);
        if(!$this->db->affectedRows())throw new RuntimeException('این دیدگاه تغییر کرده است. صفحه را تازه کنید.',409);
    }
}
