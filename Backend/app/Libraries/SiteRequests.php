<?php
namespace App\Libraries;

use CodeIgniter\Database\BaseConnection;
use CodeIgniter\HTTP\Files\UploadedFile;
use InvalidArgumentException;
use RuntimeException;

class SiteRequests
{
    public const TYPES=['booking'=>'رزرو سفر','proforma'=>'درخواست پیش‌فاکتور','contact'=>'پیام‌های تماس با ما','rating'=>'ارزیابی خدمات','payment'=>'رسیدهای پرداخت'];
    public const STATUSES=['new'=>'جدید','in_progress'=>'در حال پیگیری','done'=>'رسیدگی‌شده','closed'=>'بسته‌شده','spam'=>'هرزنامه'];
    private BaseConnection $db;
    private \Closure $bookingNotifier;
    public function __construct(?BaseConnection $db=null,?callable $bookingNotifier=null)
    {
        $this->db=$db??db_connect();
        $this->bookingNotifier=\Closure::fromCallable($bookingNotifier??[new BookingNotification(),'send']);
    }
    public function newCounts():array
    {
        $counts=['all'=>0]+array_fill_keys(array_keys(self::TYPES),0);
        $rows=$this->db->table('cms_requests')->select('type')->selectCount('id','new_count')->where('status','new')->groupBy('type')->get()->getResultArray();
        foreach($rows as $row){$count=(int)$row['new_count'];$counts['all']+=$count;if(array_key_exists($row['type'],self::TYPES))$counts[$row['type']]=$count;}
        return $counts;
    }
    private function document(string $key):array
    {
        $row=$this->db->table('cms_documents')->where(['slug'=>$key,'published'=>1])->get()->getRowArray();
        if(!$row)throw new RuntimeException('تنظیمات فرم در دسترس نیست.',503);
        return json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);
    }
    private static function text(mixed $value,string $label,int $max=254,bool $required=true):string
    {
        if(!is_string($value))throw new InvalidArgumentException($label.' معتبر نیست.');
        $value=trim(str_replace(["\r\n","\r"],"\n",$value));
        if(($required&&$value==='')||mb_strlen($value)>$max||preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u',$value))throw new InvalidArgumentException($label.' را کامل و با طول مجاز وارد کنید.');
        return $value;
    }
    public static function phone(mixed $value,bool $mobile=true,bool $required=true):string
    {
        $value=self::text($value,'شماره تماس',30,$required);
        $value=strtr($value,array_combine(preg_split('//u','۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩',-1,PREG_SPLIT_NO_EMPTY),str_split('01234567890123456789')));
        $value=preg_replace('/[\s-]+/u','',$value);
        if($value===''&&!$required)return '';
        if(!preg_match($mobile?'/^09[0-9]{9}$/D':'/^0[0-9]{10}$/D',$value))throw new InvalidArgumentException('شماره تماس را صحیح و در ۱۱ رقم وارد کنید.');
        return $value;
    }
    private static function email(mixed $value,bool $required=false):string
    {
        $value=self::text($value,'ایمیل',254,$required);
        if($value!==''&&!filter_var($value,FILTER_VALIDATE_EMAIL))throw new InvalidArgumentException('نشانی ایمیل معتبر وارد کنید.');
        return $value;
    }
    public function validate(string $type,array $data):array
    {
        if(!isset(self::TYPES[$type]))throw new InvalidArgumentException('نوع فرم معتبر نیست.');
        $name='';$phone='';$email='';$fields=[];
        $add=static function(string $key,string $label,string|int $value)use(&$fields){$fields[]=['key'=>$key,'label'=>$label,'value'=>(string)$value];};
        if(in_array($type,['proforma','payment'],true)){
            $schema=$this->document('page-'.$type)['forms'][0]['fields']??[];$values=$data['values']??null;
            if(!$schema||!is_array($values)||!array_is_list($values)||count($values)!==count($schema))throw new InvalidArgumentException('فیلدهای فرم تغییر کرده است؛ صفحه را تازه کنید.');
            foreach($schema as $i=>$field){
                if($field['type']==='file-upload')continue;
                $label=$field['label'];$required=(bool)$field['required'];
                $value=self::text($values[$i],$label,$field['type']==='textarea'?4000:254,$required);
                if(preg_match('/تلفن|موبایل|همراه|شماره تماس/u',$label)){$value=self::phone($value,(bool)preg_match('/موبایل|همراه/u',$label),$required);$phone=$value;}
                elseif(str_contains($label,'ایمیل')){$value=self::email($value,$required);$email=$value;}
                if($field['type']==='select'&&!in_array($value,$field['options'],true))throw new InvalidArgumentException('گزینهٔ خودرو معتبر نیست.');
                if($name===''&&preg_match('/^نام و نام خانوادگی/u',$label))$name=$value;
                $add('field-'.$i,$label,$value);
            }
        }else{
            $optional=$type==='rating';$name=self::text($data['name']??'','نام',100,!$optional);$phone=self::phone($data['phone']??'',true,!$optional);
            $add('name','نام و نام خانوادگی',$name);$add('phone','شماره تماس',$phone);
            if($type==='booking'){
                foreach(['origin'=>'مبدأ دقیق','destination'=>'مقصد دقیق'] as $key=>$label)$add($key,$label,self::text($data[$key]??'',$label,300));
                $date=self::text($data['date']??'','تاریخ سفر',10);$time=self::text($data['time']??'','ساعت سفر',5);
                $departure=\DateTimeImmutable::createFromFormat('!Y-m-d H:i',$date.' '.$time,new \DateTimeZone('Asia/Tehran'));
                if(!$departure||$departure->format('Y-m-d H:i')!==$date.' '.$time||$departure->getTimestamp()<=time())throw new InvalidArgumentException('تاریخ و ساعت حرکت باید معتبر و در آینده باشد.');
                $count=$data['passengers']??null;if(!is_int($count)||$count<1||$count>15)throw new InvalidArgumentException('تعداد مسافر باید از ۱ تا ۱۵ باشد.');
                $vehicle=self::text($data['vehicle']??'','خودرو');if(!in_array($vehicle,$this->document('vehicles')['vehicleOptions'],true))throw new InvalidArgumentException('خودروی انتخابی معتبر نیست.');
                if(($data['accepted']??false)!==true)throw new InvalidArgumentException('پذیرش مقررات رزرو الزامی است.');
                foreach(['date'=>['تاریخ سفر',$date],'time'=>['ساعت سفر',$time],'passengers'=>['تعداد مسافر',$count],'vehicle'=>['خودرو',$vehicle],'luggage'=>['بار همراه',self::text($data['luggage']??'','بار همراه',500,false)],'notes'=>['توضیحات',self::text($data['notes']??'','توضیحات',2000,false)],'accepted'=>['پذیرش مقررات','بله']] as $key=>[$label,$value])$add($key,$label,$value);
            }elseif($type==='contact'){
                $email=self::email($data['email']??'');$add('email','ایمیل',$email);
                $role=self::text($data['role']??'','نوع مخاطب',100);$copy=$this->document('contact')['copy'];
                if(!in_array($role,[$copy['option-045'],$copy['option-046'],$copy['option-047']],true))throw new InvalidArgumentException('نوع مخاطب معتبر نیست.');
                $add('role','نوع مخاطب',$role);$add('text','متن پیام',self::text($data['text']??'','متن پیام',4000));
            }else{
                foreach($this->document('contact')['ratingFields'] as $field){$score=$data[$field['key']]??null;if(!is_int($score)||$score<1||$score>5)throw new InvalidArgumentException('هر سه امتیاز را از ۱ تا ۵ انتخاب کنید.');$add($field['key'],$field['label'],$score);}
                $add('text','متن ارزیابی',self::text($data['text']??'','متن ارزیابی',4000));
            }
        }
        return compact('name','phone','email','fields');
    }
    public static function attachmentDirectory():string { return WRITEPATH.'request-uploads'; }
    private static function attachmentInfo(?UploadedFile $file):array
    {
        if(!$file||$file->getError()===UPLOAD_ERR_NO_FILE)return [];
        if(!$file->isValid()||$file->hasMoved()||$file->getSize()>5*1024*1024)throw new InvalidArgumentException('فایل رسید باید سالم و حداکثر ۵ مگابایت باشد.');
        $mime=$file->getMimeType();$extensions=['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp','application/pdf'=>'pdf'];
        if(!isset($extensions[$mime]))throw new InvalidArgumentException('فقط تصویر JPG، PNG، WebP یا PDF پذیرفته می‌شود.');
        if(str_starts_with($mime,'image/')){
            $size=@getimagesize($file->getTempName());if(!$size||$size[0]*$size[1]>20000000)throw new InvalidArgumentException('تصویر رسید نامعتبر یا بیش از حد بزرگ است.');
        }
        $name=mb_substr(basename(str_replace('\\','/',$file->getClientName())),0,180);
        $name=preg_replace('/[\x00-\x1F\x7F]/u','',$name);
        return ['name'=>$name,'mime'=>$mime,'extension'=>$extensions[$mime],'size'=>$file->getSize(),'hash'=>hash_file('sha256',$file->getTempName())];
    }
    public function submit(array $input,?UploadedFile $file=null):array
    {
        $type=self::text($input['type']??'','نوع فرم',20);$client=self::text($input['requestId']??'','شناسه فرم',36);
        if(!preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/D',$client))throw new InvalidArgumentException('شناسه فرم معتبر نیست.');
        if(!empty($input['honeypot']))throw new InvalidArgumentException('ارسال خودکار مجاز نیست.');
        $source=self::text($input['sourcePath']??'','مسیر فرم',500);
        if(!preg_match('~^/(?!/)[^\s?#]*$~uD',$source))throw new InvalidArgumentException('مسیر فرم معتبر نیست.');
        if(!is_array($input['data']??null))throw new InvalidArgumentException('اطلاعات فرم معتبر نیست.');
        $valid=$this->validate($type,$input['data']);$attachment=self::attachmentInfo($file);
        if($attachment&&$type!=='payment')throw new InvalidArgumentException('پیوست فقط برای رسید پرداخت مجاز است.');
        if($type==='payment')foreach($this->document('page-payment')['forms'][0]['fields'] as $field)if($field['type']==='file-upload'&&$field['required']&&!$attachment)throw new InvalidArgumentException('پیوست رسید الزامی است.');
        $payload=json_encode(['fields'=>$valid['fields']],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
        $fingerprint=hash('sha256',$source.$payload.($attachment['hash']??''));
        $existing=$this->db->table('cms_requests')->where(['type'=>$type,'client_key'=>$client])->get()->getRowArray();
        if($existing){if(!hash_equals($existing['fingerprint'],$fingerprint))throw new RuntimeException('این شناسه قبلاً برای اطلاعات دیگری ثبت شده است؛ فرم را تازه کنید.',409);return ['reference'=>$existing['reference']];}
        $stored='';$this->db->transBegin();
        try{
            if($attachment){$dir=self::attachmentDirectory();if(!is_dir($dir)&&!mkdir($dir,0700,true)&&!is_dir($dir))throw new RuntimeException('Receipt storage unavailable.');$stored=bin2hex(random_bytes(16)).'.'.$attachment['extension'];$file->move($dir,$stored);}
            $now=gmdate('Y-m-d H:i:s');$reference='PX-'.strtoupper(bin2hex(random_bytes(6)));
            $this->db->table('cms_requests')->insert(['reference'=>$reference,'type'=>$type,'client_key'=>$client,'fingerprint'=>$fingerprint,'name'=>$valid['name'],'phone'=>$valid['phone'],'email'=>$valid['email'],'source_path'=>$source,'payload'=>$payload,'status'=>'new','internal_notes'=>'','attachment_path'=>$stored,'attachment_name'=>$attachment['name']??'','attachment_mime'=>$attachment['mime']??'','attachment_size'=>$attachment['size']??0,'revision'=>1,'created_at'=>$now,'updated_at'=>$now]);
            $id=$this->db->insertID();$this->db->table('cms_request_history')->insert(['request_id'=>$id,'admin_id'=>0,'status'=>'new','notes'=>'ثبت توسط کاربر','created_at'=>$now]);
            if(!$this->db->transStatus())throw new RuntimeException('Request storage failed.');$this->db->transCommit();
        }catch(\Throwable $e){$this->db->transRollback();if($stored&&is_file(self::attachmentDirectory().'/'.$stored))unlink(self::attachmentDirectory().'/'.$stored);$existing=$this->db->table('cms_requests')->where(['type'=>$type,'client_key'=>$client])->get()->getRowArray();if($existing&&hash_equals($existing['fingerprint'],$fingerprint))return ['reference'=>$existing['reference']];throw $e;}
        // Notify only the winning insert, after commit. Mail failure must never roll back a saved booking.
        if($type==='booking'){
            try{
                $sent=($this->bookingNotifier)(['id'=>(int)$id,'type'=>$type,'reference'=>$reference,'created_at'=>$now,'fields'=>$valid['fields']]);
                if(!$sent)log_message('error','Booking email not accepted for {reference}; reservation remains saved.',['reference'=>$reference]);
            }catch(\Throwable $e){log_message('error','Booking email failed for {reference}; reservation remains saved.',['reference'=>$reference]);}
        }
        return ['reference'=>$reference];
    }
    public function manage(int $id,int $revision,string $status,string $notes,int $adminId):void
    {
        if(!isset(self::STATUSES[$status]))throw new InvalidArgumentException('وضعیت معتبر نیست.');$notes=self::text($notes,'یادداشت داخلی',10000,false);
        $this->db->transBegin();
        try{
            $this->db->table('cms_requests')->where(['id'=>$id,'revision'=>$revision])->update(['status'=>$status,'internal_notes'=>$notes,'revision'=>$revision+1,'updated_at'=>gmdate('Y-m-d H:i:s')]);
            if($this->db->affectedRows()!==1)throw new RuntimeException('درخواست تغییر کرده است؛ صفحه را تازه کنید.',409);
            $this->db->table('cms_request_history')->insert(['request_id'=>$id,'admin_id'=>$adminId,'status'=>$status,'notes'=>$notes,'created_at'=>gmdate('Y-m-d H:i:s')]);
            if(!$this->db->transStatus())throw new RuntimeException('Request management failed.');$this->db->transCommit();
        }catch(\Throwable $e){$this->db->transRollback();throw $e;}
    }
}
