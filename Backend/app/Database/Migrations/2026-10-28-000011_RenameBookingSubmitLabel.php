<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;

class RenameBookingSubmitLabel extends Migration
{
    public function up()
    {
        $row=$this->db->table('cms_documents')->where('slug','booking-form')->get()->getRowArray();
        if(!$row)throw new \RuntimeException('Booking form document missing.');
        $content=json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);
        $label=$content['copy']['button-026']??'';
        if(!in_array($label,['ثبت درخواست رزرو','ثبت درخواست رزرو ←'],true))return;
        $content['copy']['button-026']=str_replace('ثبت درخواست رزرو','ثبت درخواست استعلام',$label);
        $this->db->transBegin();
        try{
            $this->db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>0,'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
            $this->db->table('cms_documents')->where(['id'=>$row['id'],'revision'=>$row['revision']])->update(['content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),'revision'=>(int)$row['revision']+1,'updated_at'=>gmdate('c')]);
            if($this->db->affectedRows()!==1||!$this->db->transStatus())throw new \RuntimeException('Concurrent booking form edit.');
            $this->db->transCommit();
        }catch(\Throwable $e){$this->db->transRollback();throw $e;}
    }
    public function down() { /* Preserve the requested wording and subsequent admin edits. */ }
}
