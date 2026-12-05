<template>
  <main class="prices-page" dir="rtl">
    <SiteHeader />
    <div class="prices-shell">
      <NuxtLink to="/">خانه ←</NuxtLink>
      <h1>لیست قیمت سرویس‌های بین شهری از مبدا تهران</h1>
      <p>تعرفه حدودی · {{ data.date }} · مبالغ به تومان</p>
      <div class="print-watermark" aria-hidden="true"><img src="/images/pooyesh/price-list-watermark.jpg" alt=""></div>
      <div class="price-toolbar">
        <label class="price-search">جستجوی مقصد یا استان<input v-model="search" placeholder="نام شهر یا استان را بنویسید" type="search"></label>
        <button class="print-button" type="button" @click="printPrices">چاپ لیست قیمت</button>
      </div>
      <div class="prices-table" tabindex="0" role="region" aria-label="جدول تعرفه‌ها">
        <table><caption>حدود کرایه سرویس استاندارد از تهران — مبالغ به تومان</caption><thead><tr><th>استان</th><th>مقصد</th><th>مسافت (کیلومتر)</th><th v-for="(label, key) in data.classes" :key="key">{{ label }}</th></tr></thead><tbody>
          <tr v-for="row in filtered" :key="row.id"><td>{{ row.province }}</td><th scope="row">{{ row.destination }}</th><td>{{ number(row.distance_km) }}</td><td v-for="(label, key) in data.classes" :key="key">{{ number(row[key]) }}</td></tr>
          <tr v-if="!filtered.length"><td colspan="8">مسیری با این نام پیدا نشد.</td></tr>
        </tbody></table>
      </div>
      <p class="price-note">{{ persian(data.note) }}</p>
      <NuxtLink class="booking-link" to="/book-a-ride/">استعلام و رزرو سرویس</NuxtLink>
    </div>
    <HomepageFooter />
  </main>
</template>
<script setup>
const { data, error } = await useFetch('/cms-api/price-list')
if (error.value || !data.value) throw createError({ statusCode: 503, message: 'دریافت لیست قیمت ممکن نشد. لطفاً دوباره تلاش کنید.' })
const search = ref('')
const normalize = text => String(text).replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim()
const filtered = computed(() => data.value.rows.filter(row => normalize(row.destination + ' ' + row.province).includes(normalize(search.value))))
const number = value => Number(value).toLocaleString('fa-IR', { maximumFractionDigits: 6 })
const printPrices = async () => { await document.fonts.ready; window.print() }
const persian = text => String(text).replace(/[0-9]/g, digit => '۰۱۲۳۴۵۶۷۸۹'[digit])
useHead({ title: 'پویش تاکسی | لیست قیمت سرویس‌های بین شهری' })
</script>
<style scoped>
.price-toolbar{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin:28px 0}.price-toolbar .price-search{flex:1;min-width:0;margin:0}.price-toolbar .print-button{flex-shrink:0;min-height:50px}@media(max-width:480px){.price-toolbar{gap:10px}.price-toolbar .print-button{padding:12px;font-size:12px}}
.print-button{padding:12px 22px;border:1px solid #0b5d47;border-radius:10px;background:white;color:#0b5d47;font:inherit;cursor:pointer}.print-watermark{display:none}
.prices-page{background:#f5f8f5;color:#173c30;min-height:100vh;font-family:Estedad,Tahoma,sans-serif}.prices-shell{max-width:1240px;margin:auto;padding:150px 24px 70px}.prices-shell>a{color:#0b5d47}.prices-shell h1{font-size:clamp(22px,3vw,34px);line-height:1.9}.prices-shell p{line-height:2.2}.price-search{display:block;max-width:460px;margin:28px 0;font-size:14px}.price-search input{display:block;width:100%;box-sizing:border-box;margin-top:10px;padding:14px;border:1px solid #c7d9ce;border-radius:12px;font:inherit;text-align:right}.prices-table{overflow:auto;background:white;border:1px solid #dce5df;border-radius:16px}table{border-collapse:collapse;min-width:920px;width:100%;font-size:13px;text-align:right}caption{padding:18px;text-align:right;font-weight:700}th,td{padding:16px;white-space:nowrap;border-bottom:1px solid #e4ebe6}thead{background:#0b5d47;color:white}tbody tr:nth-child(even){background:#f3f7f4}.price-note{padding:22px;background:#e9f2ec;border-radius:12px;font-size:13px}.booking-link{display:inline-block;background:#0b5d47;color:white!important;padding:14px 24px;border-radius:10px;text-decoration:none}.prices-table:focus-visible{outline:2px solid #168467}
</style>
<style>
@media print {
  @page { size: A4 landscape; margin: 12mm; }
  html,body,.prices-page{background:white!important;color:#111!important}
  .prices-page .public-header,.prices-page .homepage-footer,.prices-page .price-search,.prices-page .booking-link,.prices-page .print-button,.prices-page .prices-shell>a,nuxt-devtools{display:none!important}
  .prices-page .prices-shell{max-width:none;padding:0}
  .prices-page .price-toolbar{display:none}
  .prices-page .prices-shell h1{font-size:18pt;margin:0 0 5mm}
  .prices-page .prices-shell>p{font-size:10pt}
  .prices-page .prices-table{overflow:visible;border-radius:0;border:0}
  .prices-page table{min-width:0;width:100%;font-size:9pt;position:relative;z-index:1}
  .prices-page th,.prices-page td{padding:3mm 2mm;border:1px solid #bbb}
  .prices-page thead{display:table-header-group;background:transparent;color:#111}
  .prices-page tbody tr:nth-child(even){background:transparent}
  .prices-page tr{break-inside:avoid;page-break-inside:avoid}
  .prices-page caption{padding:3mm 0}
  .prices-page .price-note{background:transparent;padding:5mm 0;font-size:9pt;position:relative;z-index:1}
  .prices-page .print-watermark{display:flex;position:fixed;inset:0;align-items:center;justify-content:center;flex-direction:column;gap:8mm;opacity:.1;transform:rotate(-25deg);pointer-events:none;z-index:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  .prices-page .print-watermark img{width:140mm;height:auto;object-fit:contain}
}
</style>
