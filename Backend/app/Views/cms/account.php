<?= $this->extend('cms/layout') ?>
<?= $this->section('content') ?>
<div class="page-heading"><div><span class="eyebrow">حساب مدیر</span><h1>امنیت و رمز عبور</h1></div></div><section class="panel narrow-panel"><form method="post" action="/admin/password" class="stack-form"><?= csrf_field() ?><label>رمز فعلی<input type="password" name="current_password" autocomplete="current-password" required></label><label>رمز جدید<input type="password" name="new_password" minlength="12" maxlength="72" autocomplete="new-password" required><small>حداقل ۱۲ نویسه و حداکثر ۷۲ بایت.</small></label><button class="primary" type="submit">تغییر رمز عبور</button></form></section>
<?= $this->endSection() ?>
