<?php
namespace App\Libraries;

/** Admin presentation only: stored/public timestamps remain Gregorian. */
final class AdminDate
{
    public static function format(?string $value, bool $withTime = false, string $sourceTimezone = 'UTC'): string
    {
        if (!$value || !preg_match('/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})?)?$/D', $value)) return '—';
        try {
            $date = new \DateTimeImmutable($value, new \DateTimeZone($sourceTimezone));
            $errors = \DateTimeImmutable::getLastErrors();
            if ($errors && ($errors['warning_count'] || $errors['error_count'])) return '—';
            // A date without a time is a calendar day, not a UTC instant.
            $timezone = strlen($value) === 10 ? $sourceTimezone : 'Asia/Tehran';
            $local = $date->setTimezone(new \DateTimeZone($timezone));
            // PHP owns timezone conversion: older ICU tzdata can still apply obsolete Iran DST.
            $wallTime = \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $local->format('Y-m-d H:i:s'), new \DateTimeZone('UTC'));
            static $formatters = [];
            $key = $withTime ? 'time' : 'date';
            $formatter = $formatters[$key] ??= new \IntlDateFormatter(
                'fa_IR@calendar=persian', \IntlDateFormatter::NONE, \IntlDateFormatter::NONE,
                'UTC', \IntlDateFormatter::TRADITIONAL, $withTime ? 'yyyy/MM/dd HH:mm:ss' : 'yyyy/MM/dd'
            );
            return $formatter->format($wallTime) ?: '—';
        } catch (\Exception) {
            return '—';
        }
    }

    public static function fromJalali(string $date, string $time = '00:00:00'): \DateTimeImmutable
    {
        $digits = static fn(string $value): string => strtr(trim($value), array_combine(
            preg_split('//u', '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', -1, PREG_SPLIT_NO_EMPTY), str_split('01234567890123456789')
        ));
        $date = $digits($date); $time = $digits($time);
        if (strlen($time) === 5) $time .= ':00';
        if (!preg_match('~^1\d{3}/\d{2}/\d{2}$~D', $date) || !preg_match('/^\d{2}:\d{2}:\d{2}$/D', $time)) {
            throw new \InvalidArgumentException('تاریخ شمسی را به شکل ۱۴۰۵/۰۸/۰۱ و ساعت را به شکل ۱۲:۳۰:۰۰ وارد کنید.');
        }
        $formatter = new \IntlDateFormatter('en_US@calendar=persian', \IntlDateFormatter::NONE, \IntlDateFormatter::NONE,
            'UTC', \IntlDateFormatter::TRADITIONAL, 'yyyy/MM/dd HH:mm:ss');
        $formatter->setLenient(false);
        $value = $date . ' ' . $time; $position = 0;
        $timestamp = $formatter->parse($value, $position);
        if ($timestamp === false || $position !== strlen($value) || $formatter->format($timestamp) !== $value) {
            throw new \InvalidArgumentException('تاریخ شمسی یا ساعت معتبر نیست؛ روز، ماه و سال کبیسه را بررسی کنید.');
        }
        $gregorian = gmdate('Y-m-d H:i:s', $timestamp);
        $result = \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $gregorian, new \DateTimeZone('Asia/Tehran'));
        if (!$result || $result->format('Y-m-d H:i:s') !== $gregorian) throw new \InvalidArgumentException('ساعت انتخاب‌شده در این تاریخ معتبر نیست.');
        return $result;
    }
}
