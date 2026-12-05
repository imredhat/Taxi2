<?php
namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

class CreateSiteAnalytics extends Migration
{
    public function up()
    {
        $this->forge->addField([
            'id'=>['type'=>'BIGINT','unsigned'=>true,'auto_increment'=>true],
            'event_key'=>['type'=>'CHAR','constraint'=>64],
            'visitor_hash'=>['type'=>'CHAR','constraint'=>64],
            'session_hash'=>['type'=>'CHAR','constraint'=>64],
            'path'=>['type'=>'VARCHAR','constraint'=>500],
            'title'=>['type'=>'VARCHAR','constraint'=>250,'default'=>''],
            'referrer_host'=>['type'=>'VARCHAR','constraint'=>255,'default'=>''],
            'device'=>['type'=>'VARCHAR','constraint'=>20,'default'=>'desktop'],
            'local_date'=>['type'=>'DATE'],
            'viewed_at'=>['type'=>'DATETIME'],
        ]);
        $this->forge->addKey('id',true);
        $this->forge->addUniqueKey('event_key');
        $this->forge->addKey(['local_date','id']);
        $this->forge->addKey(['path','local_date']);
        $this->forge->addKey(['visitor_hash','local_date']);
        $this->forge->createTable('cms_page_views');
    }

    public function down()
    {
        $this->forge->dropTable('cms_page_views',true);
    }
}
