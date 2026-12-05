<?= $this->extend('cms/layout') ?>
<?= $this->section('content') ?>
<div class="page-heading"><div><span class="eyebrow"><?= $kind==='post'?'وبلاگ':'برگه‌ها' ?></span><h1><?= esc($title) ?></h1><p>ابتدا عنوان و نشانی مطلب را تعیین کنید؛ متن کامل در ویرایشگر صفحه بعد وارد می‌شود.</p></div></div>
<section class="panel narrow-panel"><form action="/admin/create" method="post" class="stack-form"><?= csrf_field() ?><input type="hidden" name="kind" value="<?= $kind ?>"><label>عنوان<input name="title" maxlength="250" required></label><label>نامک فارسی یا انگلیسی<input name="slug" required dir="auto" maxlength="70" placeholder="راهنمای-سفر"><small>نشانی به‌شکل /نامک/ ساخته می‌شود. برای حفظ سئو بعد از ساخت ثابت می‌ماند.</small></label><button class="primary" type="submit">ساخت پیش‌نویس و ادامه ←</button></form></section>
<?= $this->endSection() ?>
