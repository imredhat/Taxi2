<?php
namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

class CreateBlogComments extends Migration
{
    public function up()
    {
        $this->forge->addField([
            'id'=>['type'=>'INT','auto_increment'=>true],
            'document_id'=>['type'=>'INT'],
            'name'=>['type'=>'VARCHAR','constraint'=>100],
            'email'=>['type'=>'VARCHAR','constraint'=>254,'default'=>''],
            'body'=>['type'=>'TEXT'],
            'status'=>['type'=>'VARCHAR','constraint'=>16,'default'=>'pending'],
            'revision'=>['type'=>'INT','default'=>1],
            'created_at'=>['type'=>'DATETIME'],
            'updated_at'=>['type'=>'DATETIME'],
        ]);
        $this->forge->addKey('id',true);
        $this->forge->addKey(['document_id','status','id']);
        $this->forge->addForeignKey('document_id','cms_documents','id','CASCADE','CASCADE');
        $this->forge->createTable('cms_comments');
    }

    public function down()
    {
        throw new \RuntimeException('Back up comments before removing this table.');
    }
}
