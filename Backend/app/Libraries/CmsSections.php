<?php
namespace App\Libraries;
use CodeIgniter\Exceptions\PageNotFoundException;
use InvalidArgumentException;

class CmsSections
{
    public function all(): array { return json_decode(file_get_contents(APPPATH.'Config/cms-sections.json'),true,64,JSON_THROW_ON_ERROR); }
    public function get(string $id): array { return $this->all()[$id] ?? throw PageNotFoundException::forPageNotFound(); }
    public function pick(array $content,array $section): array
    {
        $result=[];
        foreach($section['fields'] as $path){$value=$content;foreach(explode('.',$path) as $key){if(!is_array($value)||!array_key_exists($key,$value))throw new \RuntimeException('Missing section field: '.$path);$value=$value[$key];}$this->put($result,$path,$value);}
        return $result;
    }
    public function merge(array $original,array $patch,array $section): array
    {
        $expected=$this->pick($original,$section);
        $this->checkKeys($expected,$patch);
        foreach($section['fields'] as $path){$value=$patch;foreach(explode('.',$path) as $key)$value=$value[$key];$this->put($original,$path,$value);}
        return $original;
    }
    private function checkKeys(array $expected,array $patch): void
    {
        if(array_diff(array_keys($expected),array_keys($patch)) || array_diff(array_keys($patch),array_keys($expected)))throw new InvalidArgumentException('فقط فیلدهای همین بخش قابل ذخیره هستند.');
        foreach($expected as $key=>$value)if(is_array($value)&&!array_is_list($value)){
            if(!is_array($patch[$key]))throw new InvalidArgumentException('ساختار فیلد معتبر نیست.');
            $this->checkKeys($value,$patch[$key]);
        }
    }
    private function put(array &$content,string $path,mixed $value): void
    {
        $target=&$content;$keys=explode('.',$path);$last=array_pop($keys);foreach($keys as $key){if(!isset($target[$key]))$target[$key]=[];$target=&$target[$key];}$target[$last]=$value;
    }
    public function groups(): array
    {
        return ['header'=>'هدر صفحه اصلی','home'=>'سکشن‌های صفحه اصلی','fleet'=>'خودروها و پکیج‌ها','booking'=>'صفحه و فرم رزرو','about'=>'درباره ما','contact'=>'تماس با ما','footer'=>'فوتر سایت','blog'=>'وبلاگ','seo'=>'سئوی صفحات','settings'=>'تنظیمات عمومی'];
    }
    public function firstFor(string $document): ?string { foreach($this->all() as $id=>$section)if($section['document']===$document)return $id;return null; }
}
