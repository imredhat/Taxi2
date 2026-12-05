<?= $this->extend('cms/layout') ?>
<?= $this->section('content') ?>
<div class="page-heading"><div><span class="eyebrow">مدیریت بخش به بخش</span><h1><?= esc($title) ?></h1><p>بخش موردنظر را انتخاب کنید؛ هر سکشن صفحه ویرایش جداگانه دارد.</p></div></div>
<?php if($activeGroup==='home'): ?><section class="panel"><h2>هدر صفحه اصلی</h2><p>منو، لوگو، اسلایدر، فرم، لینک‌های کناری و آمار هیرو</p><a class="primary button-link" href="/admin/group/header">مدیریت هدر ←</a></section><?php endif ?>
<div class="section-cards"><?php foreach($sections as $id=>$section): ?><a href="/admin/sections/<?= esc($id,'attr') ?>" class="section-card"><span class="section-card-icon" aria-hidden="true">↗</span><strong><?= esc($section['title']) ?></strong><small>ویرایش این بخش</small></a><?php endforeach ?></div>
<?= $this->endSection() ?>
