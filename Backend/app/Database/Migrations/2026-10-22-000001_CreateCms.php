<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;
class CreateCms extends Migration
{
    public function up()
    {
        $this->forge->addField(['id'=>['type'=>'INT','auto_increment'=>true], 'email'=>['type'=>'VARCHAR','constraint'=>190], 'password_hash'=>['type'=>'VARCHAR','constraint'=>255], 'active'=>['type'=>'INT','default'=>1]]);
        $this->forge->addKey('id', true); $this->forge->addUniqueKey('email'); $this->forge->createTable('cms_admins');
        $this->forge->addField(['id'=>['type'=>'INT','auto_increment'=>true], 'slug'=>['type'=>'VARCHAR','constraint'=>100], 'title'=>['type'=>'VARCHAR','constraint'=>250], 'kind'=>['type'=>'VARCHAR','constraint'=>30], 'content'=>['type'=>$this->db->DBDriver==='MySQLi'?'LONGTEXT':'TEXT'], 'published'=>['type'=>'INT','default'=>1], 'locked'=>['type'=>'INT','default'=>1], 'revision'=>['type'=>'INT','default'=>1], 'sort_order'=>['type'=>'INT','default'=>0], 'updated_at'=>['type'=>'VARCHAR','constraint'=>30]]);
        $this->forge->addKey('id', true); $this->forge->addUniqueKey('slug'); $this->forge->createTable('cms_documents');
        $this->forge->addField(['id'=>['type'=>'INT','auto_increment'=>true], 'document_id'=>['type'=>'INT'], 'admin_id'=>['type'=>'INT'], 'revision'=>['type'=>'INT'], 'content'=>['type'=>$this->db->DBDriver==='MySQLi'?'LONGTEXT':'TEXT'], 'created_at'=>['type'=>'VARCHAR','constraint'=>30]]);
        $this->forge->addKey('id', true); $this->forge->createTable('cms_revisions');
    }
    public function down() { foreach (['cms_revisions','cms_documents','cms_admins'] as $table) $this->forge->dropTable($table); }
}
