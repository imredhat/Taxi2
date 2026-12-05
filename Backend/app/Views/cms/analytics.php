<?= $this->extend('cms/layout') ?>
<?= $this->section('content') ?>
<?php
$fa=static fn(int|string $number)=>strtr(number_format((int)$number),array_combine(str_split('0123456789,'),preg_split('//u','۰۱۲۳۴۵۶۷۸۹٬',-1,PREG_SPLIT_NO_EMPTY)));
$deviceLabels=['mobile'=>'موبایل','desktop'=>'دسکتاپ','tablet'=>'تبلت'];$maxDaily=max(1,...array_column($daily,'views'));
?>
<div class="page-heading"><div><span class="eyebrow">رفتار کاربران سایت</span><h1>آمار بازدید</h1><p>نمایش بازدیدهای واقعی مرورگرها، کاربران یکتا، صفحات محبوب و مسیرهای ورود در ۳۰ روز اخیر.</p></div></div>
<div class="analytics-summary">
  <article class="analytics-primary"><span>بازدید امروز</span><strong><?= $fa($summary['today']) ?></strong><small><?= $fa($summary['uniqueToday']) ?> بازدیدکننده یکتا</small></article>
  <article><span>دیروز</span><strong><?= $fa($summary['yesterday']) ?></strong><small>بازدید صفحه</small></article>
  <article><span>۷ روز اخیر</span><strong><?= $fa($summary['week']) ?></strong><small>بازدید صفحه</small></article>
  <article><span>۳۰ روز اخیر</span><strong><?= $fa($summary['month']) ?></strong><small><?= $fa($summary['uniqueMonth']) ?> بازدیدکننده یکتا</small></article>
  <article><span>از ابتدای ثبت آمار</span><strong><?= $fa($summary['all']) ?></strong><small>مجموع بازدیدها</small></article>
</div>
<section class="panel analytics-chart"><div class="analytics-panel-head"><div><h2>روند ۳۰ روز اخیر</h2><p>ارتفاع هر ستون تعداد بازدید همان روز را نشان می‌دهد.</p></div><span>بازدید صفحه</span></div><div class="daily-chart" role="img" aria-label="نمودار بازدید روزانه ۳۰ روز اخیر"><?php foreach($daily as $row): ?><div class="daily-column" title="<?= esc($row['label'].' — '.$fa($row['views']).' بازدید','attr') ?>"><span><?= $row['views']?$fa($row['views']):'' ?></span><i style="height:<?= max(2,round($row['views']/$maxDaily*100)) ?>%"></i><small><?= esc(mb_substr($row['label'],5)) ?></small></div><?php endforeach ?></div></section>
<div class="analytics-grid">
  <section class="panel analytics-pages"><div class="analytics-panel-head"><div><h2>صفحات پربازدید</h2><p>بر اساس ۳۰ روز اخیر</p></div></div><div class="table-scroll"><table class="analytics-table"><thead><tr><th>صفحه</th><th>بازدید</th><th>کاربر یکتا</th></tr></thead><tbody><?php foreach($topPages as $row): ?><tr><td><strong><?= esc($row['title']?:$row['path']) ?></strong><small dir="ltr"><?= esc($row['path']) ?></small></td><td><?= $fa($row['views']) ?></td><td><?= $fa($row['visitors']) ?></td></tr><?php endforeach ?><?php if(!$topPages): ?><tr><td colspan="3">هنوز بازدیدی ثبت نشده است.</td></tr><?php endif ?></tbody></table></div></section>
  <div><section class="panel"><div class="analytics-panel-head"><div><h2>دستگاه‌ها</h2><p>نوع دستگاه بازدیدکنندگان</p></div></div><div class="analytics-breakdown"><?php foreach($devices as $row): ?><div><span><?= esc($deviceLabels[$row['device']]??$row['device']) ?></span><strong><?= $fa($row['views']) ?></strong></div><?php endforeach ?><?php if(!$devices): ?><p>هنوز داده‌ای ثبت نشده است.</p><?php endif ?></div></section><section class="panel"><div class="analytics-panel-head"><div><h2>مسیرهای ورود</h2><p>دامنه ارجاع‌دهنده در ۳۰ روز اخیر</p></div></div><div class="analytics-breakdown"><?php foreach($referrers as $row): ?><div><span dir="auto"><?= esc($row['source']) ?></span><strong><?= $fa($row['views']) ?></strong></div><?php endforeach ?><?php if(!$referrers): ?><p>هنوز داده‌ای ثبت نشده است.</p><?php endif ?></div></section></div>
</div>
<?= $this->endSection() ?>
