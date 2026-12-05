<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;
use App\Libraries\ContentStore;
class PreserveOriginalSeoUrls extends Migration
{
    public function up()
    {
        // Fresh installations are seeded after migrations; the updated seed already contains SEO metadata.
        if(!$this->db->table('cms_documents')->countAllResults())return;
        $manifest=json_decode(file_get_contents(APPPATH.'Database/Seeds/seo-migration.json'),true,64,JSON_THROW_ON_ERROR);
        $store=new ContentStore();$this->db->transStart();
        foreach($manifest['entries'] as $entry){
            $row=$this->db->table('cms_documents')->where('slug',$entry['key'])->get()->getRowArray();
            if(!$row){
                if(!$entry['insert'])throw new \RuntimeException('Missing original document: '.$entry['key']);
                $content=$store->validate($entry['content']);
                $this->db->table('cms_documents')->insert(['slug'=>$entry['key'],'title'=>$entry['title'],'kind'=>$entry['kind'],'locked'=>$entry['locked'],'published'=>1,'revision'=>1,'sort_order'=>100,'content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),'updated_at'=>gmdate('c')]);
            }else{
                $content=array_replace(json_decode($row['content'],true,64,JSON_THROW_ON_ERROR),$entry['patch']);
                $this->db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>0,'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
                $this->db->table('cms_documents')->where('id',$row['id'])->update(['content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),'revision'=>(int)$row['revision']+1,'updated_at'=>gmdate('c')]);
            }
        }
        // Link rewrites are limited to known original URLs, never external domains.
        foreach($this->db->table('cms_documents')->get()->getResultArray() as $row){
            $content=json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);$before=$content;
            $rewrite=function(&$value)use(&$rewrite,$manifest){
                if(!is_array($value))return;
                foreach($value as $key=>&$item){
                    if(is_array($item))$rewrite($item);
                    elseif(in_array($key,['to','href','path'],true)&&is_string($item)){
                        $parts=parse_url($item);if($parts===false||isset($parts['host'])&&!in_array($parts['host'],['pooyeshtak30.ir','www.pooyeshtak30.ir'],true))continue;
                        $old=rtrim(rawurldecode($parts['path']??''),'/');
                        if(isset($manifest['linkMap'][$old]))$item=$manifest['linkMap'][$old].(isset($parts['query'])?'?'.$parts['query']:'').(isset($parts['fragment'])?'#'.$parts['fragment']:'');
                        elseif(in_array($old,['/about','/contact','/book-a-ride'],true))$item=$old.'/'.(isset($parts['fragment'])?'#'.$parts['fragment']:'');
                    }
                }
            };$rewrite($content);
            if($before!==$content){
                $this->db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>0,'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
                $this->db->table('cms_documents')->where('id',$row['id'])->update(['content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),'revision'=>(int)$row['revision']+1]);
            }
        }
        $this->db->transComplete();if(!$this->db->transStatus())throw new \RuntimeException('SEO migration failed.');
    }
    public function down() { /* Public URL metadata and imported content must not be deleted on rollback. */ }
}
