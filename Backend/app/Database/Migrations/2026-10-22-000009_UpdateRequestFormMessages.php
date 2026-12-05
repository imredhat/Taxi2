<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;

class UpdateRequestFormMessages extends Migration
{
    public function up()
    {
        $changes=[
            'booking-form'=>[
                'button-026'=>['آماده‌سازی درخواست استعلام ←','ثبت درخواست رزرو ←'],
                'p-027'=>['اطلاعات برای ارسال از طریق ایمیل آماده می‌شود؛ رزرو پس از هماهنگی و تأیید مجموعه نهایی خواهد شد.','درخواست در سامانه ثبت می‌شود؛ رزرو پس از هماهنگی و تأیید مجموعه نهایی خواهد شد.'],
                'strong-028'=>['درخواست شما آماده ارسال است.','درخواست رزرو شما ثبت شد.'],
                'p-029'=>['برای ارسال اطلاعات، ایمیل را باز کنید؛ یا با شماره ۰۲۱۷۷۹۰۱۶۳۵ هماهنگ کنید. این فرم به‌تنهایی رزرو قطعی ثبت نمی‌کند.','کد پیگیری را نگه دارید. مجموعه برای هماهنگی سفر با شما تماس خواهد گرفت؛ این ثبت به معنی رزرو قطعی نیست.'],
            ],
            'request-form'=>[
                'small-003'=>['تصویر یا PDF، حداکثر ۱۰ مگابایت. فایل در این صفحه بارگذاری نمی‌شود؛ هنگام ارسال ایمیل باید آن را پیوست کنید.','تصویر JPG، PNG، WebP یا PDF، حداکثر ۵ مگابایت؛ فایل به‌صورت خصوصی برای بررسی مدیر ذخیره می‌شود.'],
                'button-005'=>['آماده‌سازی برای ارسال ←','ثبت درخواست ←'],
                'p-006'=>['اطلاعات برای ارسال با ایمیل آماده می‌شود. این فرم به‌تنهایی درخواست را ثبت یا فایل را ارسال نمی‌کند.','اطلاعات و پیوست در سامانه ثبت می‌شوند و کد پیگیری دریافت می‌کنید. رسیدگی و تأیید نهایی توسط مجموعه انجام می‌شود.'],
                'strong-007'=>['اطلاعات آماده ارسال است.','درخواست شما با موفقیت ثبت شد.'],
            ],
            'contact'=>[
                'button-051'=>['آماده‌سازی پیام برای ارسال ←','ثبت و ارسال پیام ←'],
                'p-052'=>['پس از تکمیل، لینک ارسال ایمیل آماده می‌شود. این فرم به‌تنهایی پیام را ثبت یا ارسال نمی‌کند.','پیام شما به‌صورت خصوصی در سامانه ثبت و برای بررسی در اختیار پشتیبانی قرار می‌گیرد.'],
                'strong-053'=>['پیام شما آماده ارسال است.','پیام شما ثبت شد.'],
                'button-063'=>['آماده‌سازی نظر برای ارسال ←','ثبت نظر و امتیازها ←'],
                'strong-064'=>['نظر و امتیازهای شما آماده ارسال است.','نظر و امتیازهای شما ثبت شد.'],
                'p-066'=>['امتیازها پس از ارسال ایمیل برای مجموعه قابل دریافت هستند و در این صفحه ذخیره نمی‌شوند.','نظر و امتیازها در سامانه ثبت و در بخش ارزیابی خدمات ادمین بررسی می‌شوند؛ اطلاعات تماس شما عمومی نیست.'],
            ],
        ];
        $this->db->transStart();
        foreach($changes as $key=>$fields){
            $row=$this->db->table('cms_documents')->where('slug',$key)->get()->getRowArray();if(!$row)throw new \RuntimeException('Missing form document: '.$key);
            $content=json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);$before=$content;
            foreach($fields as $field=>[$old,$new])if(($content['copy'][$field]??null)===$old)$content['copy'][$field]=$new;
            if($before===$content)continue;
            $this->db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>0,'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
            $this->db->table('cms_documents')->where(['id'=>$row['id'],'revision'=>$row['revision']])->update(['content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),'revision'=>(int)$row['revision']+1,'updated_at'=>gmdate('c')]);
            if($this->db->affectedRows()!==1)throw new \RuntimeException('Concurrent form content edit.');
        }
        $this->db->transComplete();if(!$this->db->transStatus())throw new \RuntimeException('Form messages migration failed.');
    }
    public function down() { /* Do not restore misleading email-only messages. */ }
}
