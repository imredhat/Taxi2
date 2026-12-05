<?php
namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

class EnableDriverCooperationPage extends Migration
{
    public function up()
    {
        $path='/درخواست-همکاری-راننده-با-پویش-تاکسی/';
        $this->db->transStart();
        foreach(['custom-wp-2485','navigation'] as $key){
            $row=$this->db->table('cms_documents')->where('slug',$key)->get()->getRowArray();
            if(!$row)throw new \RuntimeException('Missing existing document: '.$key);
            $content=json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);$before=$content;
            if($key==='custom-wp-2485'){
                if(($content['sourceId']??null)!==2485||($content['publicPath']??'')!==$path)throw new \RuntimeException('Unexpected driver page identity.');
                $content['serviceType']='driver-cooperation';
            }elseif(!array_filter($content['regulations'],static fn($item)=>($item['path']??'')===$path)){
                $content['regulations'][]=['slug'=>'driver-cooperation','title'=>'همکاری رانندگان','sourcePath'=>$path,'path'=>$path];
            }
            if($content===$before)continue;
            $this->db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>0,'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
            $this->db->table('cms_documents')->where(['id'=>$row['id'],'revision'=>$row['revision']])->update(['content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),'revision'=>(int)$row['revision']+1,'updated_at'=>gmdate('c')]);
            if($this->db->affectedRows()!==1)throw new \RuntimeException('Document changed during driver page migration.');
        }
        $this->db->transComplete();
        if(!$this->db->transStatus())throw new \RuntimeException('Driver page migration failed.');
    }

    public function down() { /* Keep original content, public URL and navigation on rollback. */ }
}
