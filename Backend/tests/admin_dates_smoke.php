<?php
// No database writes. Exercises ICU calendar boundaries and real admin templates.
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
use App\Libraries\AdminDate;
function assertAdminDate(bool $ok,string $message):void{if(!$ok)throw new RuntimeException($message);}
foreach([
    ['2024-03-20','۱۴۰۳/۰۱/۰۱'],['2025-03-20','۱۴۰۳/۱۲/۳۰'],
    ['2025-03-21','۱۴۰۴/۰۱/۰۱'],['2026-10-22','۱۴۰۵/۰۷/۳۰'],
] as [$iso,$jalali]){
    assertAdminDate(AdminDate::format($iso)===$jalali,'Wrong Jalali day: '.$iso);
    assertAdminDate(AdminDate::fromJalali($jalali)->format('Y-m-d')===$iso,'Round trip changed day: '.$iso);
}
assertAdminDate(AdminDate::format('2026-03-20T22:00:00Z',true)==='۱۴۰۵/۰۱/۰۱ ۰۱:۳۰:۰۰','UTC/Tehran rollover wrong');
assertAdminDate(AdminDate::format('2026-03-20 22:00:00',true,'Asia/Tehran')==='۱۴۰۴/۱۲/۲۹ ۲۲:۰۰:۰۰','Local publication shifted');
assertAdminDate(AdminDate::fromJalali('١٤٠٤/٠١/٠١','١٢:٣٠')->format('Y-m-d H:i:s')==='2025-03-21 12:30:00','Arabic digits failed');
foreach(['1404/12/30','1405/07/31','1405/00/01','1405/13/01','1405/01/00','1405/1/1','1405/01/01x'] as $invalid){
    $failed=false;try{AdminDate::fromJalali($invalid);}catch(InvalidArgumentException){$failed=true;}assertAdminDate($failed,'Invalid date accepted: '.$invalid);
}
foreach(['24:00:00','12:60:00','12:00:60','12:00:00x'] as $invalid){
    $failed=false;try{AdminDate::fromJalali('1405/01/01',$invalid);}catch(InvalidArgumentException){$failed=true;}assertAdminDate($failed,'Invalid time accepted');
}
foreach([null,'','not a date','2025-02-30','2026-00-01'] as $invalid)assertAdminDate(AdminDate::format($invalid)==='—','Invalid display date not handled');
// Every imported original local/GMT pair must convert back without losing a second.
$source=json_decode(file_get_contents(APPPATH.'Database/Seeds/blog-taxonomy.json'),true);
foreach($source['posts'] as $post){
    $local=str_replace('T',' ',$post['date']);$jalali=AdminDate::format($local,false,'Asia/Tehran');
    assertAdminDate(AdminDate::fromJalali($jalali,substr($local,11))->format('Y-m-d H:i:s')===$local,'Imported publication changed');
    assertAdminDate(AdminDate::format($post['dateGmt'].'Z',true)===AdminDate::format($local,true,'Asia/Tehran'),'Original timezone mismatch');
}
\Config\Services::injectMock('request',new \CodeIgniter\HTTP\IncomingRequest(config('App'),new \CodeIgniter\HTTP\URI('http://localhost/'),null,new \CodeIgniter\HTTP\UserAgent()));
helper('form');session()->set('admin_email','test@example.test');
$entry=['id'=>1,'reference'=>'PX-ABCDEF123456','type'=>'booking','name'=>'آزمایش','phone'=>'','email'=>'','status'=>'new','revision'=>1,'internal_notes'=>'','source_path'=>'/book-a-ride/','attachment_path'=>null,'created_at'=>'2026-10-22 22:00:00'];
$types=\App\Libraries\SiteRequests::TYPES;$statuses=\App\Libraries\SiteRequests::STATUSES;
$html=view('cms/request',compact('entry','types','statuses')+['fields'=>[['key'=>'date','label'=>'تاریخ سفر','value'=>'2026-10-24']],'history'=>[['status'=>'new','created_at'=>$entry['created_at'],'notes'=>'','admin_id'=>null]]]);
assertAdminDate(str_contains($html,'۱۴۰۵/۰۸/۰۱ ۰۱:۳۰:۰۰')&&str_contains($html,'۱۴۰۵/۰۸/۰۲'),'Request detail/history/travel day not Jalali');
$html=view('cms/requests-list',compact('types','statuses')+['title'=>'درخواست‌ها','entries'=>[$entry],'dataTable'=>true]);
assertAdminDate(str_contains($html,'data-order="'.esc($entry['created_at'],'attr').'"')&&str_contains($html,'۱۴۰۵/۰۸/۰۱ ۰۱:۳۰:۰۰'),'Request sort/display mismatch');
$comment=['id'=>1,'name'=>'آزمایش','email'=>'','body'=>'متن دیدگاه','status'=>'pending','revision'=>1,'created_at'=>$entry['created_at'],'post_title'=>'مطلب','document_id'=>1,'post_slug'=>'post-qa'];
$statuses=\App\Libraries\BlogComments::STATUSES;
$html=view('cms/comment',compact('comment','statuses'));
assertAdminDate(str_contains($html,'۱۴۰۵/۰۸/۰۱ ۰۱:۳۰:۰۰'),'Comment detail not Jalali');
$html=view('cms/comments-list',compact('statuses')+['title'=>'دیدگاه‌ها','comments'=>[$comment],'dataTable'=>true]);
assertAdminDate(str_contains($html,'data-order="'.esc($entry['created_at'],'attr').'"')&&str_contains($html,'۱۴۰۵/۰۸/۰۱ ۰۱:۳۰:۰۰'),'Comment sort/display mismatch');
echo "Admin dates passed: Nowruz, leap days, digits, Tehran time, 67 original publication round trips, request/comment views and raw sorting keys.\n";
