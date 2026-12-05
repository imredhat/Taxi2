<?= $this->extend('cms/layout') ?>
<?= $this->section('content') ?>
<div class="page-heading"><div><span class="eyebrow">وبلاگ</span><h1><?= esc($title) ?></h1><p>نامک‌ها و آدرس‌های اصلی حفظ شده‌اند. ویرایش هر مورد در صفحه‌ای مستقل است.</p></div><a class="primary button-link" href="<?= $base ?>/create">افزودن <?= $type==='category'?'دسته‌بندی':'برچسب' ?> +</a></div>
<section class="panel table-panel"><div class="table-scroll"><table id="taxonomy-table" class="display cms-datatable"><thead><tr><th>شناسه</th><th>نام</th><th>تعداد مطالب منتشرشده</th><th>عملیات</th></tr></thead><tbody><?php foreach($terms as $term): ?><tr><td><?= $term['sourceId']??$term['id'] ?></td><td class="title-cell"><strong><?= esc($term['name']) ?></strong><small dir="ltr"><?= esc($term['publicPath']) ?></small></td><td><?= $term['count'] ?></td><td><a class="table-edit" href="<?= $base ?>/<?= $term['id'] ?>">ویرایش ←</a></td></tr><?php endforeach ?></tbody></table></div></section>
<?= $this->endSection() ?>
