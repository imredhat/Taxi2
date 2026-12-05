<script setup>
definePageMeta({layout:'admin'})
useHead({title:'گزارش ماهانه | پویش تاکسی'})
const {apiFetch}=useApi()
const data=ref(null),year=ref(''),busy=ref(false),error=ref('')
const sandbox=ref(false)
const fmt=new Intl.NumberFormat('fa-IR')
const names=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند']
const money=v=>fmt.format(Number(v)/10)+' تومان'
const maximum=computed(()=>Math.max(1,...(data.value?.months||[]).flatMap(m=>[Number(m.received),Number(m.paid)])))
async function load(){
 busy.value=true;error.value=''
 try{
  const params=new URLSearchParams({sandbox:String(sandbox.value)})
  if(year.value)params.set('year',year.value)
  const res=await apiFetch('/api/admin/reports/monthly?'+params)
  const body=await res.json()
  if(!res.ok)throw new Error(body.error||'گزارش دریافت نشد.')
  data.value=body;year.value=body.year
 }catch(e){data.value=null;error.value=e.message}
 finally{busy.value=false}
}
onMounted(load)
</script>
<template>
 <section dir="rtl" class="monthly">
  <header class="monthly-head">
   <div><small>گزارشات / مالی</small><h1>گزارش ماهانه</h1><p>سفرهای تکمیل‌شده و جریان‌های مالی ثبت‌شده، به تفکیک ماه شمسی</p></div>
   <form class="year-filter" @submit.prevent="load">
    <label>سال شمسی<input v-model="year" type="number" min="1300" :max="(data?.currentYear || 1450)+1" class="form-control" /></label>
    <button class="btn btn-light" :disabled="busy">نمایش گزارش</button>
   </form>
  </header>
  <label class="d-flex align-items-center gap-2 mb-3"><input v-model="sandbox" type="checkbox" class="form-check-input" :disabled="busy" @change="load" /> نمایش مبالغ آزمایشی در کنار مبالغ واقعی</label>
  <p v-if="busy" role="status">در حال دریافت گزارش…</p>
  <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
  <template v-if="data">
   <div class="summary-grid">
    <div><small>کل تراکنش‌ها</small><strong>{{ fmt.format(data.totals.transactions) }}</strong></div>
    <div><small>کل گردش ثبت‌شده</small><strong>{{ money(BigInt(data.totals.received)+BigInt(data.totals.paid)) }}</strong></div>
    <div><small>دریافتی سفر</small><strong>{{ money(data.totals.received) }}</strong></div>
    <div><small>برداشت تسویه‌شده</small><strong>{{ money(data.totals.paid) }}</strong></div>
   </div>
   <div class="card p-3 mt-3">
    <h2 class="h5">مقایسه ماهانه در سال {{ fmt.format(data.year) }}</h2>
    <p class="text-secondary">دریافتی از پرداخت‌ سفر و بیعانه است؛ پرداختی از برداشت‌های تسویه‌شده. خالص این ستون‌ها سود حسابداری شرکت نیست.</p>
    <div class="table-responsive"><table class="table align-middle">
     <thead><tr><th>ماه</th><th>سرویس تکمیل‌شده</th><th>دریافتی</th><th>سهم ثبت‌شدهٔ راننده</th><th>برداشت تسویه‌شده</th><th>خالص جریان وجه</th></tr></thead>
     <tbody><tr v-for="m in data.months" :key="m.month">
      <th scope="row">{{ names[m.month-1] }} <span v-if="data.year===data.currentYear&&m.month===data.currentMonth" class="badge bg-success">ماه جاری</span></th>
      <td>{{ fmt.format(m.rides) }}</td>
      <td>{{ money(m.received) }}<meter aria-label="دریافتی" :max="maximum" :value="Number(m.received)" /></td>
      <td>{{ money(m.driverShare) }}</td>
      <td>{{ money(m.paid) }}<meter aria-label="پرداختی" :max="maximum" :value="Number(m.paid)" class="outgoing" /></td>
      <td>{{ money(m.net) }}</td>
     </tr></tbody>
    </table></div>
   </div>
  </template>
 </section>
</template>
<style scoped>
.monthly-head{display:flex;align-items:end;justify-content:space-between;gap:1rem;background:#193e35;color:white;border-radius:1rem;padding:1.35rem;margin-bottom:1rem}.monthly-head h1{font-size:1.55rem;margin:.5rem 0}.monthly-head p{margin:0;color:#d7eee4}.year-filter{display:flex;gap:.45rem;align-items:end}.year-filter input{max-width:8rem}.year-filter button{white-space:nowrap}.summary-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.6rem}.summary-grid div{background:#edf6f1;border-radius:.65rem;padding:1rem;color:#153a30}.summary-grid strong{display:block;font-size:1.2rem;margin-top:.3rem}.monthly meter{display:block;width:100%;min-width:5rem;accent-color:#08755d}.monthly .outgoing{accent-color:#ae4b34}@media(max-width:700px){.monthly-head{align-items:start;flex-direction:column}}
</style>
