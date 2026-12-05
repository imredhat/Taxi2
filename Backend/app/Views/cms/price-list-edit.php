<?= $this->extend('cms/layout') ?>
<?= $this->section('content') ?>
<div class="page-heading"><h1><?= esc($title) ?></h1><a href="/admin/price-list">بازگشت به فهرست</a></div>
<section class="panel narrow-panel"><form class="stack-form" method="post" action="/admin/price-list/<?= $row['id'] ?>"><?= csrf_field() ?><input type="hidden" name="revision" value="<?= $row['revision'] ?>">
<?php foreach(['origin'=>'مبدا','province'=>'استان','destination'=>'مقصد'] as $key=>$label): ?><label><?= $label ?><input name="<?= $key ?>" required maxlength="150" value="<?= esc(old($key,$row[$key]),'attr') ?>"></label><?php endforeach ?>
<?php foreach(['distance_km'=>'مسافت (کیلومتر)']+$prices as $key=>$label): ?><label><?= esc($label) ?><?= $key==='distance_km'?'':' (تومان)' ?><input name="<?= $key ?>" inputmode="numeric" required value="<?= esc(old($key,$row[$key]),'attr') ?>"></label><?php endforeach ?>
<button class="primary" type="submit">ذخیره تغییرات</button></form>
<form method="post" action="/admin/price-list/<?= $row['id'] ?>/delete" onsubmit="return confirm('این تعرفه حذف شود؟')"><?= csrf_field() ?><input type="hidden" name="revision" value="<?= $row['revision'] ?>"><button type="submit" class="secondary">حذف تعرفه</button></form></section>
<?= $this->endSection() ?>
