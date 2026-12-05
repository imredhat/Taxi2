<?= $this->extend('cms/layout') ?>
<?= $this->section('content') ?>
<div class="page-heading"><div><span class="eyebrow">وبلاگ</span><h1><?= esc($title) ?></h1></div><a class="secondary button-link" href="<?= $base ?>">بازگشت به فهرست ←</a></div>
<section class="panel narrow-panel"><form action="<?= $base ?>/save" method="post" class="stack-form"><?= csrf_field() ?><input type="hidden" name="id" value="<?= $term['id']??0 ?>"><input type="hidden" name="revision" value="<?= $term['revision']??0 ?>">
<label>نام<input name="name" maxlength="250" required value="<?= esc(old('name',$term['name']??''),'attr') ?>"></label>
<label>نامک<input name="slug" maxlength="190" required dir="auto" <?= $term?'readonly':'' ?> value="<?= esc(old('slug',$term['slug']??''),'attr') ?>"><small>برای حفظ آدرس آرشیو، نامک بعد از ایجاد ثابت است.</small></label>
<?php if($term): ?><label>آدرس اصلی<input readonly dir="ltr" value="<?= esc($term['public_path'],'attr') ?>"></label><?php elseif($type==='category'): ?><label>دسته والد<select name="parent_id"><option value="0">بدون والد</option><?php foreach($parents as $parent): ?><option value="<?= $parent['id'] ?>"><?= esc($parent['name']) ?></option><?php endforeach ?></select></label><?php endif ?>
<label>توضیحات<textarea name="description" rows="5" maxlength="5000"><?= esc(old('description',$term['description']??'')) ?></textarea></label>
<button class="primary" type="submit">ذخیره تغییرات ←</button></form></section>
<?= $this->endSection() ?>
