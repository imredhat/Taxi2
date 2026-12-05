<script setup>
import PersianDatePicker from '~/components/common/PersianDatePicker.vue'
import ReportPersonSelect from '~/components/admin/ReportPersonSelect.vue'
definePageMeta({layout:'admin',alias:['/panel/reports/driver','/panel/reports/top-driver','/panel/finance-detail'],key:r=>r.path})
const route=useRoute(),{apiFetch}=useApi()
const mode=computed(()=>route.path.includes('top-driver')?'leaderboard':route.path.includes('finance-detail')?'ledger':route.path.endsWith('/driver')?'driver':'performance')
const title=computed(()=>({leaderboard:'رانندهٔ برتر',ledger:'ریز تراکنش‌ها',driver:'کارکرد راننده',performance:'داشبورد مدیریتی'}[mode.value]))
useHead({title:computed(()=>title.value+' | پویش تاکسی')})
const filters=reactive({from:'',to:'',driverId:'',userId:'',role:'',type:'',q:'',companyId:''})
const data=ref(null),error=ref(''),busy=ref(false),current=ref(1),selected=ref(null),companies=ref([]),companyQuery=ref('')
const number=new Intl.NumberFormat('fa-IR')
const fa=v=>number.format(Number(v))
const toman=v=>v==null?'—':fa(Number(v)/10)+' تومان'
const day=v=>v?new Date(v.length===10?v+'T08:30:00Z':v).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'}):'—'
const labels={completed:'تکمیل‌شده',cancelled:'لغوشده',accepted:'پذیرفته',arriving:'در حرکت',arrived:'رسیده',in_progress:'در جریان',pending:'در انتظار',processing:'در حال پردازش',failed:'ناموفق',refunded:'مسترد',passenger:'مسافر',driver:'راننده',ride_payment:'پرداخت سفر',ride_earning:'درآمد سفر',wallet_topup:'شارژ کیف پول',wallet_withdraw:'برداشت کیف پول',commission:'کمیسیون',bonus:'پاداش',refund:'بازپرداخت',revenue_share:'سهم درآمد',adjustment:'اصلاح',transfer:'انتقال'}
const show=v=>labels[v]||v||'—'
const name=r=>[r.first_name,r.last_name].filter(Boolean).join(' ')||'—'
const maxDay=computed(()=>Math.max(1,...(data.value?.days||[]).map(d=>d.total)))
async function get(path,params){
 const res=await apiFetch('/api/admin/reports/'+path+'?'+new URLSearchParams(params))
 const body=await res.json()
 if(!res.ok)throw new Error(body.error||'دریافت گزارش انجام نشد.')
 return body
}
async function load(page=1){
 if(busy.value)return
 if(mode.value==='driver'&&!filters.driverId){error.value='ابتدا یک راننده انتخاب کنید.';return}
 busy.value=true;error.value=''
 try{
  const keys=['from','to',...(mode.value==='ledger'?['userId','role','type','q','companyId']:mode.value==='driver'?['driverId']:[])]
  data.value=await get(mode.value==='driver'?'performance':mode.value,{page,limit:20,...Object.fromEntries(keys.filter(k=>filters[k]).map(k=>[k,filters[k]]))})
  selected.value=data.value.items?.[0]||null;current.value=page
 }catch(e){data.value=null;error.value=e.message}
 finally{busy.value=false}
}
async function findCompanies(){
 try{companies.value=(await get('companies',{q:companyQuery.value.trim()})).items}
 catch(e){error.value=e.message}
}
watch(()=>filters.role,()=>{filters.userId=''})
onMounted(()=>{if(mode.value!=='driver')void load()})
const summary=computed(()=>data.value?.summary)
const headline=computed(()=>summary.value?.trips?fa(summary.value.completed/summary.value.trips*100)+'٪':'—')
const cancelRate=computed(()=>summary.value?.trips?fa(summary.value.cancelled/summary.value.trips*100)+'٪':'—')
const personVersion=ref(0)
watch(()=>filters.role,()=>personVersion.value++)
const brand=ref(null)
function download(){
 const svg=brand.value
 if(!svg)return
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}))
 const image=new Image()
 image.onload=()=>{
   const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350
   canvas.getContext('2d').drawImage(image,0,0)
   URL.revokeObjectURL(url)
   canvas.toBlob(blob=>{if(!blob)return;const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download='pooyesh-driver-award.png';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000)})
 }
 image.onerror=()=>{URL.revokeObjectURL(url);error.value='تصویر کارت آماده نشد.'}
 image.src=url
}
</script>
<template>
 <section class="ops-report" dir="rtl">
  <header class="ops-header"><small>{{ mode==='ledger'?'مالی':'گزارشات' }} / پویش تاکسی</small><h1>{{ title }}</h1></header>
  <form class="ops-card filter-grid" @submit.prevent="load()">
   <div>از تاریخ<PersianDatePicker v-model="filters.from" :placeholder="data?.from ? day(data.from) : 'ابتدای بازه'" /></div>
   <div>تا تاریخ<PersianDatePicker v-model="filters.to" :placeholder="data?.to ? day(data.to) : 'پایان بازه'" /></div>
   <ReportPersonSelect v-if="mode==='driver'" v-model="filters.driverId" kind="driver" />
   <template v-if="mode==='ledger'">
    <label>نوع تراکنش<select v-model="filters.type" class="form-select"><option value="">همه انواع</option><option v-for="type in data?.types||[]" :key="type" :value="type">{{ show(type) }}</option></select></label>
    <label>نقش<select v-model="filters.role" class="form-select"><option value="">همه</option><option value="passenger">مسافر</option><option value="driver">راننده</option></select></label>
    <ReportPersonSelect v-if="filters.role" :key="personVersion" v-model="filters.userId" :kind="filters.role" account-id />
    <label>نام، شماره یا شرکت<input v-model="filters.q" maxlength="120" type="search" autocomplete="off" class="form-control" /></label>
    <label>شرکت<select v-model="filters.companyId" class="form-select"><option value="">همه شرکت‌ها</option><option v-for="c in companies" :key="c.id" :value="c.id">{{ c.name }}</option></select></label>
    <div><label class="d-block">جست‌وجوی شرکت<input v-model="companyQuery" maxlength="120" class="form-control" @keydown.enter.prevent="findCompanies" /></label><button type="button" class="btn btn-sm btn-outline-secondary" @click="findCompanies">یافتن شرکت</button></div>
   </template>
   <div class="align-self-end"><button class="btn btn-primary" :disabled="busy">{{ busy?'در حال دریافت…':'نمایش گزارش' }}</button></div>
  </form>
  <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
  <template v-if="summary">
   <div class="ops-metrics">
    <div v-for="[label,value] in [['کل سفرها',fa(summary.trips)],['تکمیل‌شده',fa(summary.completed)],['پرداخت‌شده',fa(summary.paid)],['مسافت تکمیل‌شده',fa(summary.km)+' کیلومتر'],['سهم ثبت‌شدهٔ راننده',toman(summary.earnings)],['میانگین امتیاز',summary.rating?fa(summary.rating)+' از ۵':'—']]" :key="label"><small>{{ label }}</small><strong>{{ value }}</strong></div>
   </div>
   <div class="ops-metrics mt-3">
    <div><small>قوت قابل مشاهده</small><strong>{{ headline }} نرخ تکمیل</strong><span>{{ fa(summary.positive) }} امتیاز ۴ یا ۵</span></div>
    <div><small>نیازمند بررسی</small><strong>{{ cancelRate }} نرخ لغو</strong><span>{{ fa(summary.low) }} امتیاز ۱ یا ۲؛ علت لغو لزوماً راننده نیست.</span></div>
   </div>
   <div v-if="mode==='driver'" class="ops-card driver-money">
    <h2>عملکرد مالی راننده</h2>
    <div class="ops-metrics">
     <div><small>کرایهٔ کل سفرهای تکمیل‌شده</small><strong>{{ toman(summary.gross_fare) }}</strong></div>
     <div><small>واریز ناخالص کرایه به کیف پول راننده</small><strong>{{ toman(summary.wallet_credited) }}</strong></div>
     <div><small>درآمد خالص ثبت‌شدهٔ راننده</small><strong>{{ toman(summary.earnings) }}</strong></div>
     <div><small>کمیسیون ثبت‌شدهٔ مجموعه</small><strong>{{ toman(summary.platform_commission) }}</strong></div>
    </div>
    <p class="text-secondary mt-2 mb-0">واریز کیف پول معادل برداشت بانکی نیست. کمیسیون هم سود خالص پس از هزینه‌ها نیست. این بخش شامل تسویه‌های آزمایشی ثبت‌شده نیز هست.</p>
   </div>
   <div class="ops-card" v-if="data.days.length">
    <h2>روند روزانهٔ ثبت سفر</h2>
    <div class="trend" v-for="d in data.days" :key="d.day">
     <span>{{ day(d.day) }}</span><div><meter :max="maxDay" :value="d.total" :aria-label="'کل سفر '+day(d.day)" /><meter :max="maxDay" :value="d.completed" :aria-label="'تکمیل‌شده '+day(d.day)" class="success-meter"/></div><span>{{ fa(d.completed) }} / {{ fa(d.total) }}</span>
    </div>
   </div>
   <div v-if="mode==='driver'" class="ops-card table-responsive">
    <h2>ریز سفرهای راننده</h2>
    <table class="table"><thead><tr><th>تاریخ</th><th>مسیر</th><th>وضعیت</th><th>پرداخت</th><th>کرایه</th><th>سهم راننده</th><th>امتیاز</th></tr></thead>
    <tbody><tr v-for="r in data.items" :key="r.id"><td>{{ day(r.created_at) }}</td><td>{{ r.pickup_address }} ← {{ r.dropoff_address }}</td><td>{{ show(r.status) }}</td><td>{{ show(r.payment_status) }}</td><td>{{ toman(r.fare) }}</td><td>{{ toman(r.earnings) }}</td><td>{{ r.score??'—' }}</td></tr></tbody></table>
    <p v-if="!data.items.length">سفری در این بازه ثبت نشده است.</p>
   </div>
  </template>
  <template v-if="data?.totals">
   <div class="ops-metrics"><div><small>تراکنش</small><strong>{{ fa(data.totals.total) }}</strong></div><div><small>ورودی کیف پول</small><strong>{{ toman(data.totals.incoming) }}</strong></div><div><small>خروجی کیف پول</small><strong>{{ toman(data.totals.outgoing) }}</strong></div></div>
   <div class="ops-card table-responsive"><p>شرکت بر اساس سهم درآمد ثبت‌شدهٔ همان سفر تعیین می‌شود. تراکنش بدون انتساب قطعی، شرکت ندارد.</p>
    <table class="table"><thead><tr><th>تاریخ</th><th>نوع</th><th>شخص</th><th>نقش</th><th>شرکت</th><th>مبلغ</th><th>موجودی بعد</th><th>شرح</th></tr></thead>
    <tbody><tr v-for="r in data.items" :key="r.id"><td>{{ day(r.created_at) }}</td><td>{{ show(r.type) }}</td><td>{{ name(r) }} <bdi>{{ r.phone }}</bdi></td><td>{{ show(r.role) }}</td><td>{{ r.company||'—' }}</td><td>{{ toman(r.amount) }}</td><td>{{ toman(r.balance_after) }}</td><td>{{ r.description_fa||'—' }}</td></tr></tbody></table>
    <p v-if="!data.items.length">تراکنشی مطابق فیلترها پیدا نشد.</p>
   </div>
  </template>
  <nav v-if="data && ['driver','ledger'].includes(mode)" class="d-flex gap-2 mb-3">
   <button class="btn btn-light" :disabled="busy||current===1" @click="load(current-1)">قبلی</button>
   <span>صفحه {{ fa(current) }}</span>
   <button class="btn btn-light" :disabled="busy||current*20>=(data.totals?.total??summary?.trips??0)" @click="load(current+1)">بعدی</button>
  </nav>
  <div v-if="mode==='leaderboard' && data" class="award-layout">
   <div class="ops-card">
    <h2>جدول رانندگان برتر</h2>
    <p>حداقل ۳ سفر تکمیل‌شده و ۳ امتیاز؛ مرتب‌شده بر اساس میانگین امتیاز، سپس تعداد سفر.</p>
    <p v-if="!data.items.length">راننده‌ای در این بازه به حد نصاب نرسیده است.</p>
    <button v-for="(r,i) in data.items" :key="r.id" class="rank-line" :aria-pressed="selected?.id===r.id" @click="selected=r"><b>{{ fa(i+1) }}</b><span>{{ name(r) }}</span><strong>{{ fa(r.rating) }} ★</strong></button>
    <button v-if="selected" class="btn btn-primary mt-3" @click="download">دانلود کارت PNG</button>
   </div>
   <svg v-if="selected" ref="brand" xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350" role="img" aria-label="پیش‌نمایش کارت رانندهٔ برتر" style="height:auto">
    <rect width="1080" height="1350" fill="#102f29"/><path d="M-120 1120Q500 1090 640 610T1180 150" fill="none" stroke="#326456" stroke-width="92"/><path d="M-120 1120Q500 1090 640 610T1180 150" fill="none" stroke="#f1ca79" stroke-width="5" stroke-dasharray="20 22"/>
    <circle cx="540" cy="320" r="95" fill="#f1ca79"/><text x="540" y="350" fill="#102f29" font-size="80" text-anchor="middle">★</text>
    <rect x="95" y="475" width="890" height="530" rx="46" fill="#163a32"/>
    <g direction="rtl" text-anchor="middle" font-family="Tahoma, sans-serif">
     <text x="540" y="155" fill="#f1ca79" font-size="38">پویش تاکسی</text>
     <text x="540" y="590" fill="#f1ca79" font-size="49" font-weight="bold">{{ selected.id===data.items[0]?.id?'رانندهٔ برتر':'رانندهٔ ممتاز' }}</text>
     <text x="540" y="715" fill="#fff" font-size="63" font-weight="bold">{{ name(selected).slice(0,30) }}</text>
     <text x="540" y="810" fill="#e1efe8" font-size="40">{{ fa(selected.rating) }} از ۵ · {{ fa(selected.completed) }} سفر تکمیل‌شده</text>
     <text x="540" y="870" fill="#b9dccd" font-size="36">مسافت: {{ fa(selected.distance_km || selected.total_km || 0) }} کیلومتر</text>
     <text x="540" y="920" fill="#b9dccd" font-size="36">درآمد: {{ toman(selected.earnings || selected.total_earnings || 0) }}</text>
     <text x="540" y="980" fill="#b9dccd" font-size="33">{{ day(data.from) }} تا {{ day(data.to) }}</text>
    </g>
   </svg>
  </div>
 </section>
</template>
<style scoped>
.ops-report{color:#17372e}.ops-header{background:#173e35;color:white;border-radius:1rem;padding:1.25rem}.ops-header h1{font-size:1.55rem;margin:.4rem 0 0}.ops-card{background:white;border:1px solid #d5e6de;border-radius:.9rem;padding:1rem;margin-block:1rem}.ops-card h2{font-size:1.1rem}.filter-grid,.ops-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.75rem}.ops-metrics>div{background:#eaf5ee;border-radius:.75rem;padding:.8rem}.ops-metrics strong,.ops-metrics span{display:block}.ops-metrics strong{font-size:1.18rem;margin:.2rem 0}.trend{display:grid;grid-template-columns:5.7rem 1fr 4rem;gap:.5rem;align-items:center;margin:.45rem 0}.trend meter{display:block;width:100%;accent-color:#788e83}.trend .success-meter{accent-color:#08755d}.award-layout{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:1rem;align-items:start}.award-layout svg{display:block;width:100%;max-width:29rem;border-radius:1rem;margin-top:1rem}.rank-line{display:flex;width:100%;align-items:center;gap:.7rem;border:1px solid #d5e6de;background:white;padding:.65rem;border-radius:.55rem;margin-bottom:.35rem;color:#17372e}.rank-line span{flex:1;text-align:right}.rank-line[aria-pressed=true]{background:#eaf5ee;border-color:#08755d}@media(max-width:750px){.award-layout{grid-template-columns:1fr}}
</style>
