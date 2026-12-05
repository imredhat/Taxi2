<?php
namespace App\Libraries;

use CodeIgniter\Database\BaseConnection;

final class SiteAnalytics
{
    public function __construct(private ?BaseConnection $db=null) { $this->db ??= db_connect(); }

    public function record(array $input,string $userAgent): void
    {
        if(preg_match('/bot|crawler|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp/i',$userAgent))return;
        $visitor=$this->uuid($input['visitorId']??null);
        $session=$this->uuid($input['sessionId']??null);
        $path=$this->text($input['path']??null,500);
        if(!preg_match('~^/(?!/)[^\s?#]*?(?:\?[^#\s]*)?$~uD',$path))throw new \InvalidArgumentException('مسیر بازدید معتبر نیست.');
        $title=$this->text($input['title']??'',250,false);
        $referrer=$this->text($input['referrer']??'',1000,false);$host='';
        if($referrer!==''){
            $parts=parse_url($referrer);
            if(is_array($parts)&&in_array($parts['scheme']??'',['http','https'],true))$host=mb_substr(strtolower((string)($parts['host']??'')),0,255);
        }
        $now=new \DateTimeImmutable('now',new \DateTimeZone('Asia/Tehran'));
        $eventKey=hash('sha256',$session."\0".$path."\0".$now->format('Y-m-d H:i'));
        try{
            $this->db->table('cms_page_views')->insert([
                'event_key'=>$eventKey,'visitor_hash'=>hash('sha256',$visitor),'session_hash'=>hash('sha256',$session),
                'path'=>$path,'title'=>$title,'referrer_host'=>$host,'device'=>$this->device($userAgent),
                'local_date'=>$now->format('Y-m-d'),'viewed_at'=>$now->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s'),
            ]);
        }catch(\CodeIgniter\Database\Exceptions\DatabaseException $e){
            if(!str_contains(strtolower($e->getMessage()),'duplicate'))throw $e;
        }
    }

    public function report(int $days=30): array
    {
        $today=new \DateTimeImmutable('today',new \DateTimeZone('Asia/Tehran'));
        $start=$today->modify('-'.($days-1).' days')->format('Y-m-d');$todayString=$today->format('Y-m-d');
        $yesterday=$today->modify('-1 day')->format('Y-m-d');$week=$today->modify('-6 days')->format('Y-m-d');
        $month=$today->modify('-29 days')->format('Y-m-d');
        $scalar=fn(string $sql,array $params=[])=>(int)($this->db->query($sql,$params)->getRowArray()['total']??0);
        $summary=[
            'today'=>$scalar('SELECT COUNT(*) total FROM cms_page_views WHERE local_date=?',[$todayString]),
            'yesterday'=>$scalar('SELECT COUNT(*) total FROM cms_page_views WHERE local_date=?',[$yesterday]),
            'week'=>$scalar('SELECT COUNT(*) total FROM cms_page_views WHERE local_date>=?',[$week]),
            'month'=>$scalar('SELECT COUNT(*) total FROM cms_page_views WHERE local_date>=?',[$month]),
            'all'=>$scalar('SELECT COUNT(*) total FROM cms_page_views'),
            'uniqueToday'=>$scalar('SELECT COUNT(DISTINCT visitor_hash) total FROM cms_page_views WHERE local_date=?',[$todayString]),
            'uniqueMonth'=>$scalar('SELECT COUNT(DISTINCT visitor_hash) total FROM cms_page_views WHERE local_date>=?',[$month]),
        ];
        $dailyRows=$this->db->query('SELECT local_date,COUNT(*) views,COUNT(DISTINCT visitor_hash) visitors FROM cms_page_views WHERE local_date>=? GROUP BY local_date ORDER BY local_date',[$start])->getResultArray();
        $indexed=array_column($dailyRows,null,'local_date');$daily=[];
        for($day=new \DateTimeImmutable($start);$day<=$today;$day=$day->modify('+1 day')){
            $date=$day->format('Y-m-d');$row=$indexed[$date]??['views'=>0,'visitors'=>0];
            $daily[]=['date'=>$date,'label'=>AdminDate::format($date,false),'views'=>(int)$row['views'],'visitors'=>(int)$row['visitors']];
        }
        return compact('summary','daily')+[
            'topPages'=>$this->db->query('SELECT path,MAX(title) title,COUNT(*) views,COUNT(DISTINCT visitor_hash) visitors FROM cms_page_views WHERE local_date>=? GROUP BY path ORDER BY views DESC LIMIT 15',[$month])->getResultArray(),
            'referrers'=>$this->db->query("SELECT CASE WHEN referrer_host='' THEN 'ورود مستقیم' ELSE referrer_host END source,COUNT(*) views FROM cms_page_views WHERE local_date>=? GROUP BY source ORDER BY views DESC LIMIT 10",[$month])->getResultArray(),
            'devices'=>$this->db->query('SELECT device,COUNT(*) views FROM cms_page_views WHERE local_date>=? GROUP BY device ORDER BY views DESC',[$month])->getResultArray(),
        ];
    }

    private function uuid(mixed $value): string
    {
        if(!is_string($value)||!preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/Di',$value))throw new \InvalidArgumentException('شناسه بازدید معتبر نیست.');
        return strtolower($value);
    }
    private function text(mixed $value,int $max,bool $required=true): string
    {
        if(!is_string($value))throw new \InvalidArgumentException('اطلاعات بازدید معتبر نیست.');$value=trim($value);
        if(($required&&$value==='')||mb_strlen($value)>$max||preg_match('/[\x00-\x1F\x7F]/u',$value))throw new \InvalidArgumentException('اطلاعات بازدید معتبر نیست.');
        return $value;
    }
    private function device(string $ua): string
    {
        if(preg_match('/ipad|tablet|kindle|silk|playbook|android(?!.*mobile)/i',$ua))return 'tablet';
        if(preg_match('/mobile|iphone|ipod|android|opera mini|iemobile/i',$ua))return 'mobile';
        return 'desktop';
    }
}
