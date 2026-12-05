<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;
use App\Libraries\ContentStore;
class CleanBlogExcerptMarkers extends Migration
{
    public function up()
    {
        $store=new ContentStore();$this->db->transStart();
        foreach($this->db->table('cms_documents')->where('kind','post')->get()->getResultArray() as $row){
            $content=json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);
            if(!isset($content['excerpt']))continue;
            $clean=$store->validate($content['excerpt'],'excerpt');
            if($clean===$content['excerpt'])continue;
            $content['excerpt']=$clean;
            $this->db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>0,'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
            // Remove only the import artifact; publication dates, body, URLs and SEO stay exact.
            $this->db->table('cms_documents')->where(['id'=>$row['id'],'revision'=>$row['revision']])->update(['content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR),'revision'=>(int)$row['revision']+1]);
            if($this->db->affectedRows()!==1)throw new \RuntimeException('A blog post changed during excerpt cleanup.');
        }
        $this->db->transComplete();if(!$this->db->transStatus())throw new \RuntimeException('Excerpt cleanup failed.');
    }
    public function down() { /* Do not restore obsolete WordPress read-more markers. */ }
}
