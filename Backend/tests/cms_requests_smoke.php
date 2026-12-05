<?php
// Isolated in-memory database. Never writes to ptaxi.
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
require APPPATH.'Database/Migrations/2026-10-22-000001_CreateCms.php';require APPPATH.'Database/Migrations/2026-10-22-000008_CreateSiteRequests.php';
function checkRequest(bool $ok,string $message):void{if(!$ok)throw new RuntimeException($message);}
$db=\Config\Database::connect(['DBDriver'=>'SQLite3','database'=>':memory:','DBPrefix'=>'','DBDebug'=>true],false);$forge=\Config\Database::forge($db);(new \App\Database\Migrations\CreateCms($forge))->up();(new \App\Database\Migrations\CreateSiteRequests($forge))->up();
$seed=json_decode(file_get_contents(APPPATH.'Database/Seeds/site-content.json'),true);
foreach($seed as $doc)if(in_array($doc['slug'],['vehicles','contact','page-proforma','page-payment','booking-form','request-form'],true))$db->table('cms_documents')->insert(['slug'=>$doc['slug'],'title'=>$doc['title'],'kind'=>$doc['kind'],'content'=>json_encode($doc['content']),'published'=>1,'updated_at'=>gmdate('c')]);
$store=new \App\Libraries\SiteRequests($db);$contact=json_decode($db->table('cms_documents')->where('slug','contact')->get()->getRow('content'),true);$vehicle=json_decode($db->table('cms_documents')->where('slug','vehicles')->get()->getRow('content'),true)['vehicleOptions'][0];
checkRequest($store->newCounts()===['all'=>0]+array_fill_keys(array_keys(\App\Libraries\SiteRequests::TYPES),0),'Empty inbox badges must be zero');
$data=['name'=>'آزمون','phone'=>'۰۹۲۲۹۲۴۷۰۸۱','email'=>'test@example.test','role'=>$contact['copy']['option-045'],'text'=>'<script>alert(1)</script> متن ساده'];
$input=['type'=>'contact','requestId'=>'11111111-1111-4111-8111-111111111111','sourcePath'=>'/contact/','data'=>$data];
$first=$store->submit($input);checkRequest(preg_match('/^PX-[A-F0-9]{12}$/D',$first['reference'])===1,'Bad reference');checkRequest($store->submit($input)===$first&&$db->table('cms_requests')->countAllResults()===1,'Retry duplicated');
checkRequest($store->newCounts()['all']===1&&$store->newCounts()['contact']===1,'New request must be counted once');
$row=$db->table('cms_requests')->get()->getRowArray();checkRequest($row['phone']==='09229247081'&&$row['status']==='new','Wrong contact normalization/status');checkRequest(str_contains($row['payload'],'<script>'),'Plain text was modified');checkRequest(array_keys($first)===['reference'],'PII leaked in response');
try{$store->submit(array_replace_recursive($input,['data'=>['text'=>'changed']]));throw new LogicException('Idempotency conflict accepted');}catch(RuntimeException $e){checkRequest($e->getCode()===409,'Wrong conflict code');}
$store->manage((int)$row['id'],1,'in_progress','یادداشت داخلی',1);checkRequest($db->table('cms_request_history')->countAllResults()===2,'Audit missing');
checkRequest($store->newCounts()['all']===0&&$store->newCounts()['contact']===0,'Managed requests must leave new counters');
try{$store->manage((int)$row['id'],1,'done','stale',1);throw new LogicException('Stale update accepted');}catch(RuntimeException $e){checkRequest($e->getCode()===409,'Wrong revision conflict');}
checkRequest($db->table('cms_request_history')->countAllResults()===2,'Conflict wrote history');
$booking=['name'=>'مسافر','phone'=>'09229247081','origin'=>'تهران','destination'=>'کرج','date'=>gmdate('Y-m-d',time()+86400*2),'time'=>'12:30','passengers'=>2,'vehicle'=>$vehicle,'accepted'=>true];checkRequest(count($store->validate('booking',$booking)['fields'])===11,'Booking missing fields');
checkRequest(count($store->validate('rating',['website'=>5,'support'=>4,'drivers'=>3,'text'=>'آزمون ارزیابی'])['fields'])===6,'Optional rating contact required');
$proforma=['values'=>['نام','09229247081','شرکت آزمون','office@example.test','تهران','قم','ECO ( عادی ) سمند و پژو 405 و خودروهای هم رده','توضیحات سفر']];checkRequest(count($store->validate('proforma',$proforma)['fields'])===8,'Proforma fields missing');
checkRequest(count($store->validate('payment',['values'=>['','نام','02177901635','ORDER-123']])['fields'])===3,'Payment fields missing');
foreach([['booking',array_replace($booking,['accepted'=>false])],['booking',array_replace($booking,['date'=>'2020-01-01'])],['booking',array_replace($booking,['passengers'=>20])],['booking',array_replace($booking,['vehicle'=>'unknown'])],['contact',array_replace($data,['email'=>'invalid'])],['contact',array_replace($data,['phone'=>'123'])],['contact',array_replace($data,['role'=>'forged'])],['rating',['website'=>6,'support'=>5,'drivers'=>5,'text'=>'آزمون']],['proforma',['values'=>[]]],['payment',['values'=>['','نام','123','test']]]] as [$type,$invalid]){
    $failed=false;try{$store->validate($type,$invalid);}catch(InvalidArgumentException){$failed=true;}checkRequest($failed,'Invalid '.$type.' accepted');
}
foreach([['honeypot'=>'robot'],['type'=>'unknown'],['sourcePath'=>'//evil.example/path'],['requestId'=>'invalid']] as $bad){$failed=false;try{$store->submit(array_replace($input,$bad));}catch(InvalidArgumentException){$failed=true;}checkRequest($failed,'Bad envelope accepted');}
require APPPATH.'Database/Migrations/2026-10-22-000009_UpdateRequestFormMessages.php';
$bookingDoc=$db->table('cms_documents')->where('slug','booking-form')->get()->getRowArray();$custom=json_decode($bookingDoc['content'],true);$custom['copy']['button-026']='متن اختصاصی مدیر';$db->table('cms_documents')->where('id',$bookingDoc['id'])->update(['content'=>json_encode($custom)]);
$migration=new \App\Database\Migrations\UpdateRequestFormMessages($forge);$migration->up();$after=json_decode($db->table('cms_documents')->where('id',$bookingDoc['id'])->get()->getRow('content'),true);checkRequest($after['copy']['button-026']==='متن اختصاصی مدیر','Custom text overwritten');checkRequest(!str_contains($after['copy']['p-027'],'ایمیل'),'Email-only default remained');
$snapshot=$db->table('cms_documents')->get()->getResultArray();$migration->up();checkRequest($db->table('cms_documents')->get()->getResultArray()===$snapshot,'Form message migration not idempotent');
$expected=['all'=>8,'booking'=>2,'proforma'=>1,'contact'=>3,'rating'=>1,'payment'=>1];
foreach(\App\Libraries\SiteRequests::TYPES as $type=>$label){
    foreach(['new','in_progress','done','closed','spam'] as $status)for($i=0;$i<($status==='new'?$expected[$type]:1);$i++){
        $fixture=$row;unset($fixture['id']);$fixture['reference']='PX-'.strtoupper(bin2hex(random_bytes(6)));$fixture['client_key']=bin2hex(random_bytes(16));$fixture['type']=$type;$fixture['status']=$status;$db->table('cms_requests')->insert($fixture);
    }
}
checkRequest($store->newCounts()===$expected,'Counters must be grouped by type and exclude every non-new status');

require APPPATH.'Database/Migrations/2026-10-28-000011_RenameBookingSubmitLabel.php';
$labelMigration=new \App\Database\Migrations\RenameBookingSubmitLabel($forge);
$before=$db->table('cms_documents')->where('id',$bookingDoc['id'])->get()->getRowArray();
$labelMigration->up();checkRequest($db->table('cms_documents')->where('id',$bookingDoc['id'])->get()->getRowArray()===$before,'Custom submit text overwritten');
foreach(['ثبت درخواست رزرو','ثبت درخواست رزرو ←'] as $oldLabel){
    $copy=json_decode($before['content'],true);$copy['copy']['button-026']=$oldLabel;
    $db->table('cms_documents')->where('id',$bookingDoc['id'])->update(['content'=>json_encode($copy)]);
    $labelMigration->up();$copy['copy']['button-026']=str_replace('رزرو','استعلام',$oldLabel);
    $after=$db->table('cms_documents')->where('id',$bookingDoc['id'])->get()->getRowArray();
    checkRequest(json_decode($after['content'],true)===$copy,'Label migration changed unrelated content');
    $historyCount=$db->table('cms_revisions')->countAllResults();$labelMigration->up();
    checkRequest($db->table('cms_revisions')->countAllResults()===$historyCount,'Label migration not idempotent');
}
echo "Site requests passed: five form types, new-request menu counts, validation, phones, dates, privacy, idempotency, notes/history, conflicts and safe message migration.\n";
