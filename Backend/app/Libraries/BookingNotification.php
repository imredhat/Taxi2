<?php
namespace App\Libraries;

use CodeIgniter\Email\Email;

final class BookingNotification
{
    public const RECIPIENT = 'pooyeshtak30@gmail.com';

    public function __construct(private ?Email $mailer = null) {}

    public function send(array $entry): bool
    {
        if (($entry['type'] ?? '') !== 'booking') return false;
        $lines = ['درخواست رزرو جدید در پویش تاکسی', '', 'کد پیگیری: '.$entry['reference'],
            'زمان ثبت: '.AdminDate::format($entry['created_at'],true), ''];
        foreach ($entry['fields'] as $field) {
            $value = $field['key'] === 'date' ? AdminDate::format((string)$field['value'],false,'Asia/Tehran') : (string)$field['value'];
            $lines[] = $field['label'].': '.($value !== '' ? $value : '—');
        }
        if (!empty($entry['id'])) {
            $lines[] = ''; $lines[] = 'مشاهده و پیگیری در پنل مدیریت:';
            $lines[] = base_url('admin/requests/'.(int)$entry['id']);
        }
        $lines[] = ''; $lines[] = 'این پیام اعلان ثبت درخواست است؛ تأیید نهایی سفر توسط مجموعه انجام می‌شود.';
        $config = config('Email');
        $email = $this->mailer ?? \Config\Services::email(null,false);
        $email->clear(true);
        $email->setFrom($config->fromEmail ?: 'info@pooyeshtak30.ir',$config->fromName ?: 'پویش تاکسی');
        $email->setTo(self::RECIPIENT);
        $email->setMailType('text');
        $email->setSubject('رزرو جدید پویش تاکسی | '.$entry['reference']);
        $email->setMessage(implode("\n",$lines));
        return $email->send();
    }
}
