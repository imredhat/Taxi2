<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;
use App\Libraries\BlogTaxonomy;
class ImportBlogTaxonomies extends Migration
{
    public function up()
    {
        $this->forge->addColumn('cms_documents',['published_at'=>['type'=>'DATETIME','null'=>true],'published_at_gmt'=>['type'=>'DATETIME','null'=>true]]);
        $this->forge->addField(['id'=>['type'=>'INT','auto_increment'=>true],'source_id'=>['type'=>'INT','null'=>true],'taxonomy'=>['type'=>'VARCHAR','constraint'=>16],'name'=>['type'=>'VARCHAR','constraint'=>250],'slug'=>['type'=>'VARCHAR','constraint'=>250],'public_path'=>['type'=>'TEXT'],'description'=>['type'=>'TEXT'],'parent_id'=>['type'=>'INT','null'=>true],'revision'=>['type'=>'INT','default'=>1],'updated_at'=>['type'=>'VARCHAR','constraint'=>30]]);
        $this->forge->addKey('id',true);$this->forge->addUniqueKey(['taxonomy','source_id']);$this->forge->addUniqueKey(['taxonomy','slug']);$this->forge->createTable('cms_terms',false,$this->db->DBDriver==='MySQLi'?['COLLATE'=>'utf8mb4_bin']:[]);
        $this->forge->addField(['document_id'=>['type'=>'INT'],'term_id'=>['type'=>'INT']]);$this->forge->addKey(['document_id','term_id'],true);
        $this->forge->addForeignKey('document_id','cms_documents','id','CASCADE','CASCADE');$this->forge->addForeignKey('term_id','cms_terms','id','CASCADE','CASCADE');$this->forge->createTable('cms_document_terms');
        (new BlogTaxonomy($this->db))->importSource(json_decode(file_get_contents(APPPATH.'Database/Seeds/blog-taxonomy.json'),true,64,JSON_THROW_ON_ERROR));
    }
    public function down() { throw new \RuntimeException('Non-destructive rollback: back up taxonomy/date data before changing this schema.'); }
}
