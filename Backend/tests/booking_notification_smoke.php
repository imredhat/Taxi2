<?php
// Reuses the isolated in-memory request fixture; never sends real email.
require __DIR__.'/cms_requests_smoke.php';
$calls=[];
$notify=static function(array $entry)use(&$calls,$db):bool {
    checkRequest($db->table('cms_requests')->where('reference',$entry['reference'])->countAllResults()===1,'Notification ran before saving');
    $calls[]=$entry;return true;
};
$store=new \App\Libraries\SiteRequests($db,$notify);
$input=['type'=>'booking','requestId'=>'22222222-2222-4222-8222-222222222222','sourcePath'=>'/book-a-ride/','data'=>$booking+['notes'=>'آزمایش اعلان رزرو']];
$result=$store->submit($input);checkRequest(count($calls)===1&&$calls[0]['reference']===$result['reference'],'New booking notification missing');
checkRequest($store->submit($input)===$result&&count($calls)===1,'Retry sent duplicate notification');
$invalid=$input;$invalid['requestId']='33333333-3333-4333-8333-333333333333';$invalid['data']['accepted']=false;
try{$store->submit($invalid);throw new LogicException('Invalid booking accepted');}catch(InvalidArgumentException){}
checkRequest(count($calls)===1,'Invalid booking sent email');
$store->submit(['type'=>'contact','requestId'=>'44444444-4444-4444-8444-444444444444','sourcePath'=>'/contact/','data'=>$data]);
checkRequest(count($calls)===1,'Non-booking form sent booking email');
foreach([false,true] as $throws){
    $failedAttempts=0;$failingStore=new \App\Libraries\SiteRequests($db,static function()use($throws,&$failedAttempts):bool{$failedAttempts++;if($throws)throw new RuntimeException('Mail transport unavailable');return false;});
    $attempt=$input;$attempt['requestId']=sprintf('%08x-5555-4555-8555-555555555555',$throws?6:5);
    $saved=$failingStore->submit($attempt);
    checkRequest($db->table('cms_requests')->where('reference',$saved['reference'])->countAllResults()===1,'Mail failure lost booking');
    checkRequest($failingStore->submit($attempt)===$saved&&$failedAttempts===1,'Mail failure caused duplicate retry');
}
$db->query("CREATE TRIGGER fail_booking BEFORE INSERT ON cms_requests WHEN NEW.name='ROLLBACK TEST' BEGIN SELECT RAISE(ABORT, 'fixture rollback'); END");
$rollback=$input;$rollback['requestId']='77777777-7777-4777-8777-777777777777';$rollback['data']['name']='ROLLBACK TEST';
try{$store->submit($rollback);}catch(\Throwable){}
checkRequest(count($calls)===1&&$db->table('cms_requests')->where('client_key',$rollback['requestId'])->countAllResults()===0,'Rolled-back booking sent notification');
class CapturedBookingMail extends \CodeIgniter\Email\Email {
    public array $captured=[];
    public function send($autoClear=true){$this->captured=['to'=>$this->recipients,'headers'=>$this->headers,'body'=>$this->body,'subject'=>$this->tmpArchive['subject'],'mailType'=>$this->mailType];return true;}
}
$mail=new CapturedBookingMail();$notifier=new \App\Libraries\BookingNotification($mail);
checkRequest($notifier->send($calls[0]),'Mailer not invoked');$message=$mail->captured;
checkRequest($message['to']===[\App\Libraries\BookingNotification::RECIPIENT],'Wrong recipient');
checkRequest(str_contains($message['headers']['From'],'info@pooyeshtak30.ir'),'Wrong sender');
checkRequest($message['mailType']==='text'&&str_contains($message['subject'],$result['reference']),'Unsafe format or missing reference');
foreach(['مسافر','تهران','کرج','09229247081',$vehicle,'آزمایش اعلان رزرو','admin/requests/'.$calls[0]['id'],\App\Libraries\AdminDate::format($booking['date'],false,'Asia/Tehran')] as $text)checkRequest(str_contains($message['body'],$text),'Missing booking detail: '.$text);
checkRequest(!$notifier->send(['type'=>'contact']),'Notification accepts wrong form type');
echo "Booking email passed: new booking only, one email per request, post-save, validation/rollback, failure isolation, Gmail recipient, Persian body/date and admin link.\n";
