<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;

class CreateSiteRequests extends Migration
{
    public function up()
    {
        $this->forge->addField([
            'id'=>['type'=>'INT','auto_increment'=>true],
            'reference'=>['type'=>'VARCHAR','constraint'=>32],
            'type'=>['type'=>'VARCHAR','constraint'=>20],
            'client_key'=>['type'=>'VARCHAR','constraint'=>36],
            'fingerprint'=>['type'=>'VARCHAR','constraint'=>64],
            'name'=>['type'=>'VARCHAR','constraint'=>254,'default'=>''],
            'phone'=>['type'=>'VARCHAR','constraint'=>15,'default'=>''],
            'email'=>['type'=>'VARCHAR','constraint'=>254,'default'=>''],
            'source_path'=>['type'=>'VARCHAR','constraint'=>500],
            'payload'=>['type'=>'TEXT'],
            'status'=>['type'=>'VARCHAR','constraint'=>20,'default'=>'new'],
            'internal_notes'=>['type'=>'TEXT'],
            'attachment_path'=>['type'=>'VARCHAR','constraint'=>64,'default'=>''],
            'attachment_name'=>['type'=>'VARCHAR','constraint'=>200,'default'=>''],
            'attachment_mime'=>['type'=>'VARCHAR','constraint'=>100,'default'=>''],
            'attachment_size'=>['type'=>'INT','default'=>0],
            'revision'=>['type'=>'INT','default'=>1],
            'created_at'=>['type'=>'DATETIME'],
            'updated_at'=>['type'=>'DATETIME'],
        ]);
        $this->forge->addKey('id',true);$this->forge->addUniqueKey('reference');$this->forge->addUniqueKey(['type','client_key']);$this->forge->addKey(['type','status','id']);$this->forge->createTable('cms_requests');
        $this->forge->addField(['id'=>['type'=>'INT','auto_increment'=>true],'request_id'=>['type'=>'INT'],'admin_id'=>['type'=>'INT'],'status'=>['type'=>'VARCHAR','constraint'=>20],'notes'=>['type'=>'TEXT'],'created_at'=>['type'=>'DATETIME']]);
        $this->forge->addKey('id',true);$this->forge->addForeignKey('request_id','cms_requests','id','CASCADE','CASCADE');$this->forge->createTable('cms_request_history');
    }
    public function down() { throw new \RuntimeException('Back up private requests and receipts before removing this schema.'); }
}
