<?= $this->extend('cms/layout') ?>
<?= $this->section('content') ?>
<nav class="admin-breadcrumb" aria-label="مسیر صفحه"><a href="/admin">داشبورد</a><span>/</span><a href="/admin/group/<?= esc($section['group'],'attr') ?>"><?= esc((new \App\Libraries\CmsSections())->groups()[$section['group']]) ?></a><span>/</span><span><?= esc($title) ?></span></nav>
<div class="page-heading"><div><span class="eyebrow">ویرایش یک بخش مستقل</span><h1><?= esc($title) ?></h1><p>فقط اطلاعات همین بخش را تغییر می‌دهید؛ محتوای سایر سکشن‌ها دست‌نخورده می‌ماند.</p></div></div>
<?php if($sectionId==='header-logo'): ?><section class="panel logo-help"><h2>یک لوگو برای سراسر وب‌سایت</h2><p>لوگو را بارگذاری کنید و «ذخیره این بخش» را بزنید. همین تصویر در هدر و فوتر تمام صفحات، پنجره ورود، نشان برند درباره ما و اطلاعات معرفی سایت به موتورهای جست‌وجو استفاده می‌شود.</p><p class="help">PNG، JPG یا WebP تا ۵ مگابایت؛ شفافیت تصویر حفظ می‌شود و لوگو بدون برش نمایش داده می‌شود. با حذف تصویر، نشان پیش‌فرض نمایش داده می‌شود.</p></section><?php endif ?>
<?php if($sectionId==='footer-brand'): ?><p class="notice">لوگوی فوتر از تنظیمات مشترک سایت خوانده می‌شود. <a href="/admin/sections/header-logo">تغییر لوگوی سراسری سایت ←</a></p><?php endif ?>
<form id="content-editor" action="/admin/sections/<?= esc($sectionId,'attr') ?>" method="post" data-mode="section">
<?= csrf_field() ?><input type="hidden" name="revision" value="<?= (int)$document['revision'] ?>"><input type="hidden" name="title" value="<?= esc($document['title'],'attr') ?>"><textarea name="content" id="content-json" hidden></textarea>
<div id="editor-fields" class="editor-fields section-fields"></div>
<div class="save-bar"><span>تغییرات پس از ذخیره و بارگذاری مجدد سایت نمایش داده می‌شوند.</span><button class="primary" type="submit">ذخیره این بخش ←</button></div>
</form>
<script id="editor-data" type="application/json"><?= json_encode($fragment,JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT|JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR) ?></script>
<?= $this->endSection() ?>
