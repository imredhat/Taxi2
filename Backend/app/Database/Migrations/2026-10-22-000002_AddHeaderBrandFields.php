<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;
class AddHeaderBrandFields extends Migration
{
    public function up()
    {
        $row=$this->db->table('cms_documents')->where('slug','navigation')->get()->getRowArray();
        if(!$row)return;
        $content=json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);$changed=false;
        foreach(['logo'=>'','partnerLoginUrl'=>''] as $key=>$default)if(!array_key_exists($key,$content)){$content[$key]=$default;$changed=true;}
        if(!$changed)return;
        $this->db->transStart();
        $this->db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>0,'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
        $this->db->table('cms_documents')->where('id',$row['id'])->update(['content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),'revision'=>(int)$row['revision']+1,'updated_at'=>gmdate('c')]);
        $this->db->transComplete();
    }
    public function down() { /* Keep saved brand data when rolling back content metadata. */ }
}
