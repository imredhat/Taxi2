<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;

class CreatePriceList extends Migration
{
    public function up()
    {
        $fields = ['id'=>['type'=>'INT','unsigned'=>true,'auto_increment'=>true]];
        foreach (['origin','province','destination'] as $name) $fields[$name]=['type'=>'VARCHAR','constraint'=>150];
        $fields['distance_km']=['type'=>'DECIMAL','constraint'=>'12,6','unsigned'=>true];
        foreach (['eco','eco_plus','vip','vip_plus','vip_suv'] as $name) $fields[$name]=['type'=>'BIGINT','unsigned'=>true];
        $fields['source_row']=['type'=>'INT','unsigned'=>true,'null'=>true];
        $fields['revision']=['type'=>'INT','unsigned'=>true,'default'=>1];
        $this->forge->addField($fields);
        $this->forge->addKey('id',true);
        $this->forge->createTable('price_list');
        $data=json_decode(file_get_contents(APPPATH.'Database/Seeds/data/price-list.json'),true,512,JSON_THROW_ON_ERROR);
        $this->db->table('price_list')->insertBatch($data['rows']);
        $row=$this->db->table('cms_documents')->where('slug','navigation')->get()->getRowArray();
        if ($row) {
            $content=json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);
            $content['regulations'][]=['slug'=>'price-list','title'=>'لیست قیمت','path'=>'/price-list/','sourcePath'=>'/price-list/'];
            $this->db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>0,'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
            $this->db->table('cms_documents')->where('id',$row['id'])->update(['content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),'revision'=>$row['revision']+1,'updated_at'=>gmdate('c')]);
        }
    }
    public function down() { $this->forge->dropTable('price_list',true); }
}
