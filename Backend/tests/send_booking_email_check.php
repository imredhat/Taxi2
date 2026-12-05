<?php
// Explicit opt-in: sends one clearly labelled test email, without inserting any reservation.
if (PHP_SAPI !== 'cli' || ($argv[1] ?? '') !== '--send-test' || !preg_match('/^booking-mail-check-[a-f0-9]{16}\.json$/D',$argv[2] ?? '')) {
    exit("Usage: php tests/send_booking_email_check.php --send-test booking-mail-check-<16 hex chars>.json\n");
}
// Works from tests/ locally or writable/ when temporarily deployed to verify hosting mail.
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
$report=WRITEPATH.$argv[2];$handle=fopen($report,'x');
if(!$handle)exit("This test marker has already been used.\n");
$reference='TEST-BOOKING-'.gmdate('Ymd-His');
try {
    $accepted=(new \App\Libraries\BookingNotification())->send([
        'type'=>'booking','reference'=>$reference,'created_at'=>gmdate('Y-m-d H:i:s'),
        'fields'=>[
            ['key'=>'name','label'=>'نام','value'=>'تست راه‌اندازی اعلان رزرو'],
            ['key'=>'origin','label'=>'مبدأ','value'=>'تهران (آزمایشی)'],
            ['key'=>'destination','label'=>'مقصد','value'=>'کرج (آزمایشی)'],
            ['key'=>'date','label'=>'تاریخ سفر','value'=>gmdate('Y-m-d',time()+86400)],
            ['key'=>'time','label'=>'ساعت','value'=>'12:30'],
            ['key'=>'notes','label'=>'توضیحات','value'=>'این فقط ایمیل آزمایشی تنظیم سامانه است. هیچ رزرو واقعی یا آزمایشی در دیتابیس ثبت نشده است.'],
        ],
    ]);
    $result=['acceptedByMailTransport'=>$accepted,'reference'=>$reference,'recipient'=>\App\Libraries\BookingNotification::RECIPIENT,'reservationCreated'=>false];
} catch (\Throwable $e) {
    $result=['acceptedByMailTransport'=>false,'reference'=>$reference,'errorClass'=>get_class($e),'reservationCreated'=>false];
}
fwrite($handle,json_encode($result,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE));fclose($handle);
echo json_encode($result,JSON_UNESCAPED_UNICODE)."\n";
exit($result['acceptedByMailTransport']?0:1);
