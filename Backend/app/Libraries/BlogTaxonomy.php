<?php
namespace App\Libraries;
use InvalidArgumentException;
class BlogTaxonomy
{
    public function __construct(private $db=null) { $this->db??=db_connect(); }
    public function all(): array
    {
        $counts=[];
        foreach($this->db->table('cms_document_terms dt')->select('dt.term_id, COUNT(*) AS total')->join('cms_documents d','d.id=dt.document_id')->where(['d.published'=>1,'d.kind'=>'post'])->groupBy('dt.term_id')->get()->getResultArray() as $row)$counts[$row['term_id']]=(int)$row['total'];
        return array_map(fn($row)=>['id'=>(int)$row['id'],'sourceId'=>$row['source_id']===null?null:(int)$row['source_id'],'taxonomy'=>$row['taxonomy'],'name'=>$row['name'],'slug'=>$row['slug'],'publicPath'=>$row['public_path'],'description'=>$row['description'],'parentId'=>$row['parent_id']===null?null:(int)$row['parent_id'],'count'=>$counts[$row['id']]??0],$this->db->table('cms_terms')->orderBy('name')->get()->getResultArray());
    }
    public function forDocuments(): array
    {
        $terms=array_column($this->all(),null,'id');$result=[];
        foreach($this->db->table('cms_document_terms')->orderBy('term_id')->get()->getResultArray() as $link){$term=$terms[$link['term_id']];$result[$link['document_id']][$term['taxonomy']==='category'?'categories':'tags'][]=$term;}
        return $result;
    }
    public function validateSelection(mixed $categories,mixed $tags): array
    {
        $result=[];
        foreach(['category'=>$categories,'tag'=>$tags] as $type=>$values){
            if(!is_array($values)||count($values)>1000)throw new InvalidArgumentException('فهرست دسته یا برچسب معتبر نیست.');
            foreach($values as $id)if(!is_scalar($id)||!preg_match('/^[1-9][0-9]*$/D',(string)$id))throw new InvalidArgumentException('شناسه دسته یا برچسب معتبر نیست.');
            $ids=array_values(array_unique(array_map('intval',$values)));
            if($ids && $this->db->table('cms_terms')->where('taxonomy',$type)->whereIn('id',$ids)->countAllResults()!==count($ids))throw new InvalidArgumentException('دسته یا برچسب انتخاب‌شده وجود ندارد.');
            $result=array_merge($result,$ids);
        }
        return $result;
    }
    public function sync(int $documentId,array $termIds): void
    {
        $this->db->table('cms_document_terms')->where('document_id',$documentId)->delete();
        foreach($termIds as $termId)$this->db->table('cms_document_terms')->insert(['document_id'=>$documentId,'term_id'=>$termId]);
    }
    public function importSource(array $snapshot): int
    {
        $this->db->transBegin();$map=[];$changed=0;
        try{
            foreach($snapshot['terms'] as $term){
                if(!in_array($term['taxonomy'],['category','tag'],true)||!preg_match('~^/(?:category|tag)/[^?#]+/$~u',$term['publicPath']))throw new InvalidArgumentException('Invalid source taxonomy path');
                $row=$this->db->table('cms_terms')->where(['source_id'=>$term['sourceId'],'taxonomy'=>$term['taxonomy']])->get()->getRowArray();
                if(!$row){
                    $this->db->table('cms_terms')->insert(['source_id'=>$term['sourceId'],'taxonomy'=>$term['taxonomy'],'name'=>strip_tags($term['name']),'slug'=>$term['slug'],'public_path'=>$term['publicPath'],'description'=>strip_tags($term['description']),'parent_id'=>null,'revision'=>1,'updated_at'=>$snapshot['fetchedAt']]);
                    $id=(int)$this->db->insertID();
                }else $id=(int)$row['id'];
                $map[$term['taxonomy'].':'.$term['sourceId']]=$id;
            }
            foreach($snapshot['terms'] as $term)if($term['parentSourceId']){
                $parent=$map['category:'.$term['parentSourceId']]??throw new InvalidArgumentException('Missing parent category');
                $this->db->table('cms_terms')->where('id',$map[$term['taxonomy'].':'.$term['sourceId']])->where('parent_id',null)->update(['parent_id'=>$parent]);
            }
            foreach($snapshot['posts'] as $post){
                foreach(['date','dateGmt'] as $field){$date=\DateTimeImmutable::createFromFormat('!Y-m-d\TH:i:s',$post[$field],new \DateTimeZone('UTC'));if(!$date||$date->format('Y-m-d\TH:i:s')!==$post[$field])throw new InvalidArgumentException('Invalid source publication date');}
                $row=$this->db->table('cms_documents')->where(['slug'=>'post-wp-'.$post['sourceId'],'kind'=>'post'])->get()->getRowArray();
                if(!$row)continue; // Fresh install seeds documents after schema migrations.
                $content=json_decode($row['content'],true,64,JSON_THROW_ON_ERROR);
                if(($content['taxonomySourceVersion']??0)>=1)continue;
                $content['date']=substr($post['date'],0,10);$content['publishedAt']=$post['dateGmt'].'Z';$content['publishedLocal']=$post['date'];$content['taxonomySourceVersion']=1;
                $ids=[];foreach(['category'=>'categories','tag'=>'tags'] as $type=>$key)foreach($post[$key] as $sourceId)$ids[]=$map[$type.':'.$sourceId]??throw new InvalidArgumentException('Missing source term');
                $this->db->table('cms_revisions')->insert(['document_id'=>$row['id'],'admin_id'=>0,'revision'=>$row['revision'],'content'=>$row['content'],'created_at'=>gmdate('c')]);
                $this->db->table('cms_documents')->where('id',$row['id'])->update(['content'=>json_encode($content,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),'published_at'=>str_replace('T',' ',$post['date']),'published_at_gmt'=>str_replace('T',' ',$post['dateGmt']),'revision'=>(int)$row['revision']+1]);
                $this->sync((int)$row['id'],$ids);$changed++;
            }
            if(!$this->db->transStatus())throw new \RuntimeException('Taxonomy import transaction failed');$this->db->transCommit();return $changed;
        }catch(\Throwable $e){$this->db->transRollback();throw $e;}
    }
}
