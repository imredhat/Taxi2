<?php
namespace App\Libraries;
use InvalidArgumentException;
class ContentStore
{
    public function documents(bool $publishedOnly = true): array
    {
        $query = db_connect()->table('cms_documents')->orderBy('sort_order')->orderBy('id');
        if ($publishedOnly) $query->where('published', 1);
        $documents = []; $terms=$publishedOnly?(new BlogTaxonomy())->forDocuments():[];
        foreach ($query->get()->getResultArray() as $row) {
            $content=json_decode($row['content'], true, 64, JSON_THROW_ON_ERROR);
            $documents[$row['slug']] = ['title'=>$row['title'],'kind'=>$row['kind'],'revision'=>(int)$row['revision'],'content'=>$publishedOnly?$this->publicContent($content,$row,$terms[$row['id']]??[]):$content];
        }
        return $documents;
    }
    public function publicContent(array $content,?array $row=null,array $terms=[]): array
    {
        if(isset($content['excerpt']))$content['excerpt']=$this->cleanExcerpt($content['excerpt']);
        // A later custom cover must not keep displaying the old imported thumbnail.
        if(isset($content['thumbnailCover'])&&$content['thumbnailCover']!==($content['cover']??''))$content['thumbnail']='';
        unset($content['thumbnailCover']);
        foreach(['cover','thumbnail'] as $field)if(isset($content[$field]))$content[$field]=preg_replace('~^https?://(?:www\.)?pooyeshtak30\.ir(?=/wp-content/uploads/)~i','',$content[$field]);
        if(($row['kind']??'')==='post'){
            $content['categories']=$terms['categories']??[];$content['tags']=$terms['tags']??[];
            if($row['published_at']??null){$content['publishedLocal']=str_replace(' ','T',$row['published_at']);$content['date']=substr($row['published_at'],0,10);}
            if($row['published_at_gmt']??null)$content['publishedAt']=str_replace(' ','T',$row['published_at_gmt']).'Z';
        }
        return $content;
    }
    private function cleanExcerpt(string $excerpt):string
    {
        return trim(preg_replace('~\s*\[\s*(?:&(?:amp;)*(?:hellip|#8230|#x2026);|…|\.{3})\s*\]~iu','',$excerpt));
    }
    public function publicRoutes(): array
    {
        $routes=[];$documents=$this->documents();$postCount=count(array_filter($documents,fn($doc)=>$doc['kind']==='post'));
        foreach($documents as $key=>$doc){
            $c=$doc['content'];$path=$c['publicPath'] ?? null;
            if(!$path && $doc['kind']==='post')$path='/blog/'.$c['slug'];
            if(!$path && str_starts_with($key,'custom-'))$path='/pages/'.$c['slug'];
            if(!$path)continue;
            $aliases=$c['legacyPaths'] ?? [];
            if(str_starts_with($key,'post-'))$aliases[]='/blog/'.substr($key,5);
            if(str_starts_with($key,'custom-'))$aliases[]='/pages/'.substr($key,7);
            if(isset($c['path']))$aliases[]=$c['path'];
            $route=['key'=>$key,'path'=>$path,'aliases'=>array_values(array_unique(array_filter($aliases,fn($a)=>$a!==$path))),'wordpressId'=>$c['sourceId'] ?? null,'kind'=>$doc['kind'],'modified'=>$c['modified'] ?? $c['sourceModified'] ?? '', 'noindex'=>str_contains(implode(' ',array_column(array_filter($c['seo']['meta'] ?? [],fn($m)=>($m['name'] ?? '')==='robots'),'content')),'noindex')];
            // Elementor's original blog uses /blog-slug/2/, not /blog-slug/page/2/.
            if(in_array($key,['blog-layout','travel-layout'],true))$routes=array_merge($routes,$this->archiveRoutes($route,$key,null,$postCount,6));
            else $routes[]=$route;
        }
        foreach((new BlogTaxonomy())->all() as $term){
            $route=['key'=>'term-'.$term['id'],'path'=>$term['publicPath'],'aliases'=>[],'wordpressId'=>null,'kind'=>$term['taxonomy'],'modified'=>'','noindex'=>$term['count']===0];
            $routes=array_merge($routes,$this->archiveRoutes($route,'blog-layout',$term['id'],$term['count'],10));
        }
        $routes[]=['key'=>'price-list','path'=>'/price-list/','aliases'=>['/price-list'],'kind'=>'page','modified'=>'','noindex'=>false];
        return $routes;
    }
    private function archiveRoutes(array $route,string $documentKey,?int $termId,int $count,int $pageSize):array
    {
        $base=$route['path'];$prefix=$base.($termId?'page/':'');$total=max(1,(int)ceil($count/$pageSize));$result=[];
        for($page=1;$page<=$total;$page++){
            $item=$route;$item['path']=$page===1?$base:$prefix.$page.'/';
            $item['pagination']=['documentKey'=>$documentKey,'termId'=>$termId,'basePath'=>$base,'prefix'=>$prefix,'page'=>$page,'pageSize'=>$pageSize,'totalPosts'=>$count,'totalPages'=>$total];
            if($page>1){$item['key'].='-page-'.$page;$item['wordpressId']=null;$item['aliases']=[];}
            // Normalize page 1 and the alternative WP spelling with one permanent redirect.
            $item['aliases'][]=$page===1?$prefix.'1/':($termId?$base.$page.'/':$base.'page/'.$page.'/');
            if(!$termId&&$page===1)$item['aliases'][]=$base.'page/1/';
            if(!$termId)foreach($route['aliases'] as $alias){$alias=rtrim($alias,'/').'/';$item['aliases'][]=$alias.$page.'/';$item['aliases'][]=$alias.'page/'.$page.'/';}
            $item['aliases']=array_values(array_unique(array_filter($item['aliases'],fn($alias)=>$alias!==$item['path'])));
            $result[]=$item;
        }
        return $result;
    }
    public function validate(mixed $value, string $key = '', int $depth = 0): mixed
    {
        if ($depth > 20) throw new InvalidArgumentException('ساختار محتوا بیش از حد تو در تو است.');
        if (is_array($value)) {
            if (count($value) > 2000) throw new InvalidArgumentException('تعداد آیتم‌ها بیش از حد مجاز است.');
            foreach ($value as $name => $item) $value[$name] = $this->validate($item, (string)$name, $depth+1);
            return $value;
        }
        if (is_string($value)) {
            if (strlen($value) > 1000000) throw new InvalidArgumentException('متن بیش از حد طولانی است.');
            if ($key==='excerpt') return $this->cleanExcerpt($value);
            if ($key==='email' && !filter_var($value,FILTER_VALIDATE_EMAIL)) throw new InvalidArgumentException('نشانی ایمیل معتبر نیست.');
            if ($key==='logo' && $value!=='' && !(preg_match('~^https?://~i',$value)&&filter_var($value,FILTER_VALIDATE_URL)) && !preg_match('~^/(?!/)[^\s<>"\x00-\x1f]*$~uD',$value)) throw new InvalidArgumentException('نشانی لوگو باید تصویر با آدرس معتبر http، https یا مسیر داخلی سایت باشد.');
            if ($key==='date' && (strlen($value)!==10 || !preg_match('/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/D',$value,$parts) || !checkdate((int)$parts[2],(int)$parts[3],(int)$parts[1]))) throw new InvalidArgumentException('تاریخ مطلب معتبر نیست.');
            if (in_array($key, ['html','body'], true)) return $this->html($value);
            if (preg_match('/^(href|to|src|image|cover|thumbnail|thumbnailCover|logo|partnerLoginUrl|path|url|source|licenseUrl|link)$/i', $key) && $value !== '' && !preg_match('~^(https?://|mailto:|tel:|/(?!/)|#)~i', $value)) throw new InvalidArgumentException('نشانی پیوند یا تصویر معتبر نیست.');
        } elseif (!is_int($value) && !is_float($value) && !is_bool($value) && $value !== null) throw new InvalidArgumentException('نوع مقدار معتبر نیست.');
        return $value;
    }
    public function html(string $html): string
    {
        if ($html === '') return '';
        $config=\HTMLPurifier_Config::createDefault();
        $config->set('Core.Encoding','UTF-8');
        $config->set('HTML.DefinitionID','pooyesh-rich-text');
        $config->set('HTML.DefinitionRev',1);
        $config->set('Cache.SerializerPath',(defined('WRITEPATH')?WRITEPATH:dirname(__DIR__,2).'/writable/').'cache');
        $config->set('HTML.AllowedElements',['div','p','h1','h2','h3','h4','h5','h6','strong','b','em','i','u','s','sub','sup','span','ul','ol','li','a','img','br','hr','blockquote','table','thead','tbody','tfoot','tr','th','td','figure','figcaption','pre','code','iframe']);
        $config->set('HTML.AllowedAttributes',['*.class','*.style','*.dir','*.id','a.href','a.title','a.target','img.src','img.alt','img.title','img.width','img.height','ol.start','li.value','th.colspan','th.rowspan','td.colspan','td.rowspan','iframe.src','iframe.width','iframe.height','iframe.frameborder','iframe.allowfullscreen']);
        $config->set('Attr.AllowedFrameTargets',['_blank']);
        $config->set('HTML.TargetBlank',false);
        $config->set('URI.AllowedSchemes',['http'=>true,'https'=>true,'mailto'=>true,'tel'=>true]);
        $config->set('CSS.AllowedProperties',['color','background-color','font-family','font-size','font-weight','font-style','text-decoration','text-align','text-indent','line-height','vertical-align','width','height','min-width','max-width','margin','margin-left','margin-right','margin-top','margin-bottom','padding','padding-left','padding-right','padding-top','padding-bottom','border','border-color','border-width','border-style','border-collapse','float','clear','list-style-type']);
        $config->set('HTML.SafeIframe',true);
        $config->set('URI.SafeIframeRegexp','~^https://(?:www\\.youtube(?:-nocookie)?\\.com/embed/|player\\.vimeo\\.com/video/)~');
        if($definition=$config->maybeGetRawHTMLDefinition()){
            $definition->addElement('figure','Block','Flow','Common');
            $definition->addElement('figcaption','Block','Flow','Common');
            $definition->addAttribute('iframe','allowfullscreen','Bool');
        }
        return (new \HTMLPurifier($config))->purify($html);
    }
}
