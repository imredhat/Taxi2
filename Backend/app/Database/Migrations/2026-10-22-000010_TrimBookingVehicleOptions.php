<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;
class TrimBookingVehicleOptions extends Migration
{
    public function up()
    {
        $row=$this->db->table('cms_documents')->where('slug','vehicles')->get()->getRowArray();if(!$row)return;
        $content=json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);$options=$content['vehicleOptions']??[];
        $last=array_search('ون',array_map('trim',$options),true);
        if($last===false||$last===count($options)-1)return;
        $content['vehicleOptions']=array_slice($options,0,$last+1);
        $this->db->transStart();
        $this->db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>0,'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
        $this->db->table('cms_documents')->where(['id'=>$row['id'],'revision'=>$row['revision']])->update(['content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),'revision'=>(int)$row['revision']+1,'updated_at'=>gmdate('c')]);
        if($this->db->affectedRows()!==1)throw new \RuntimeException('Concurrent vehicle options edit.');
        $this->db->transComplete();if(!$this->db->transStatus())throw new \RuntimeException('Vehicle options migration failed.');
    }
    public function down() { /* Previous content remains in revisions; do not restore removed options. */ }
}
