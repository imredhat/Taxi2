<?= $this->extend('cms/layout') ?>
<?= $this->section('content') ?>
<div class="page-heading"><div><h1><?= esc($title) ?></h1><p>مبالغ به تومان هستند. هر مسیر یک ردیف مستقل دارد.</p></div></div>
<section class="panel table-panel"><div class="table-scroll"><table class="display cms-datatable"><thead><tr><th>استان</th><th>مبدا</th><th>مقصد</th><th>کیلومتر</th><?php foreach($prices as $label): ?><th><?= esc($label) ?></th><?php endforeach ?><th>عملیات</th></tr></thead><tbody>
<?php foreach($rows as $row): ?><tr><td><?= esc($row['province']) ?></td><td><?= esc($row['origin']) ?></td><td><?= esc($row['destination']) ?></td><td><?= esc(rtrim(rtrim(number_format((float)$row['distance_km'],6,'.',''),'0'),'.')) ?></td><?php foreach($prices as $key=>$label): ?><td><?= number_format($row[$key]) ?></td><?php endforeach ?><td><a class="table-edit" href="/admin/price-list/<?= $row['id'] ?>">ویرایش و حذف ←</a></td></tr><?php endforeach ?>
</tbody></table></div></section>
<?= $this->endSection() ?>
