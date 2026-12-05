<script setup>
import ManualTripMap from '~/components/admin/ManualTripMap.vue'
import PersianDatePicker from '~/components/common/PersianDatePicker.vue'
definePageMeta({ layout: 'admin' })
useHead({ title: 'استعلام و ثبت دستی سفر | پویش تاکسی' })
const { apiFetch } = useApi()
const base = '/api/admin/manual-trip'
const query = ref(''), matches = ref([]), passenger = ref(null), create = ref(false)
const passengerFeedback = ref('')
const errorBox = ref(null)
const account = reactive({ first_name: '', last_name: '', phone: '' })
const stage = ref('map')
const trip = reactive({ starts: [], ends: [], personCount: 1, luggageCount: 0, bagCount: 0, hasAnimals: false, animalType: '', notes: '', departureDate: '', departureTime: '' })
function setDefaultDeparture() {
  if(trip.departureDate || trip.departureTime) return
  const parts = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date())
  const get = type => parts.find(part => part.type === type).value
  trip.departureDate = [get('year'),get('month'),get('day')].join('-')
  trip.departureTime = [get('hour'),get('minute')].join(':')
}
function openTripForm() { setDefaultDeparture(); stage.value = 'form' }
const quote = ref(null), selected = ref(''), busy = ref(false), error = ref(''), result = ref(null)
const paymentMode = ref('direct'), linkResult = ref(null)
const receipt = reactive({code:'',amount:'',date:'',time:'',image:''})
const submittedMode = ref('')
async function loadReceipt(event) {
  receipt.image=''
  const file=event.target.files?.[0]
  if(!file)return
  if(!['image/jpeg','image/png'].includes(file.type)||file.size>2*1024*1024){error.value='فیش باید PNG یا JPEG و حداکثر ۲ مگابایت باشد.';return}
  const reader=new FileReader()
  reader.onload=()=>{receipt.image=String(reader.result)}
  reader.onerror=()=>{error.value='خواندن تصویر فیش انجام نشد.'}
  reader.readAsDataURL(file)
}
const availablePackages = computed(() => (quote.value?.packages || []).filter(p => p.available && Number(p.amount)>0))
watch([trip, passenger], () => { quote.value = null; selected.value = ''; result.value = null }, { deep: true, flush: 'sync' })
async function call(path, body) {
  const res = await apiFetch(base + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'درخواست انجام نشد.')
  return data
}
async function run(action) {
  if (busy.value) return
  busy.value = true; error.value = ''
  try { await action() } catch (e) {
    error.value = e.message
    await nextTick()
    errorBox.value?.focus()
  }
  finally { busy.value = false }
}
async function addPoint(kind, coordinates) {
  const id = crypto.randomUUID()
  trip[kind].push({ id, ...coordinates, address: coordinates.address || '', loading: !coordinates.address })
  if(coordinates.address) return
  try {
    const data = await call('/address?' + new URLSearchParams(coordinates))
    const p = trip[kind].find(p => p.id === id)
    if (p && !p.address) p.address = data.address
  } catch {
    // Keep the map point; the operator can complete the address in the form.
  } finally {
    const p = trip[kind].find(p => p.id === id)
    if (p) p.loading = false
  }
}
function payload() {
  if (!passenger.value) throw new Error('ابتدا مسافر را انتخاب کنید.')
  if (!trip.departureDate || !trip.departureTime) throw new Error('تاریخ و ساعت حرکت را انتخاب کنید.')
  if (!trip.starts.length || !trip.ends.length) throw new Error('روی نقشه حداقل یک مبدأ و یک مقصد انتخاب کنید.')
  if (!Number.isInteger(trip.personCount) || trip.personCount < 1 || trip.personCount > 8) throw new Error('تعداد مسافران باید بین ۱ تا ۸ باشد.')
  if (![trip.luggageCount,trip.bagCount].every(n => Number.isInteger(n) && n >= 0 && n <= 10)) throw new Error('تعداد چمدان و ساک باید بین صفر تا ۱۰ باشد.')
  if (trip.hasAnimals && !trip.animalType.trim()) throw new Error('نوع حیوان همراه را وارد کنید.')
  const scheduledAt = new Date(trip.departureDate + 'T' + trip.departureTime + ':00+03:30')
  if (!Number.isFinite(scheduledAt.getTime())) throw new Error('زمان حرکت معتبر نیست.')
  const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',numberingSystem:'latn'}).formatToParts(scheduledAt)
  const part = key => parts.find(x => x.type === key)?.value
  const points = list => list.map(p => {
    if (!p.address.trim() || String(p.lat).trim() === '' || String(p.lng).trim() === '') throw new Error('نشانی و مختصات همه نقاط را وارد کنید.')
    return { address: p.address.trim(), lat: Number(p.lat), lng: Number(p.lng) }
  })
  return { ...trip, passengerId: passenger.value.id, starts: points(trip.starts), ends: points(trip.ends), scheduledAt: scheduledAt.toISOString(), date: [part('year'),part('month'),part('day')].join('-'), time: part('hour') + ':' + part('minute') }
}
let reference = ''
const getQuote = () => run(async () => {
  quote.value = null; selected.value = ''; result.value = null
  const body = payload()
  reference = ''
  quote.value = await call('/quote', body)
  selected.value = availablePackages.value[0]?.id || ''
  reference = 'manual-' + crypto.randomUUID()
})
const dispatch = () => run(async () => {
  if (!quote.value || !selected.value || result.value) return
  const mode=paymentMode.value
  let proof
  if(mode==='receipt'){
    const paidAt=new Date(receipt.date+'T'+receipt.time+':00+03:30')
    if(!/^\d{1,11}$/.test(receipt.amount)||!receipt.code.trim()||!receipt.image||!Number.isFinite(paidAt.getTime()))throw new Error('مبلغ، شماره پیگیری، زمان و تصویر فیش را وارد کنید.')
    proof={code:receipt.code.trim(),amount:(BigInt(receipt.amount)*10n).toString(),paidAt:paidAt.toISOString(),image:receipt.image}
  }
  if (!window.confirm(mode==='link'?'رزرو در انتظار پرداخت ثبت شود؟':mode==='receipt'?'بیعانه به‌عنوان پرداخت دریافت‌شده ثبت و سفر ارسال شود؟':'سفر بدون ثبت پرداخت وارد صف پیشنهاد به رانندگان شود؟')) return
  result.value = await call('/dispatch', { ...payload(), packageId: selected.value, quoteId: quote.value.quoteId, clientReference: reference, paymentMode: mode, receipt: proof })
  submittedMode.value=mode
})
const sendLink=()=>run(async()=>{linkResult.value=await call('/'+result.value.reservation.id+'/send-link',{})})
const money = v => new Intl.NumberFormat('fa-IR').format(Number(v) / 10) + ' تومان'
const searchPassengers = () => run(async () => {
  matches.value = []
  passengerFeedback.value = ''
  if(query.value.trim().length<2) throw new Error('برای جست‌وجوی مسافر حداقل دو نویسه وارد کنید.')
  matches.value = (await call('/passengers?q=' + encodeURIComponent(query.value.trim()))).items
  passengerFeedback.value = matches.value.length ? 'از فهرست زیر یک مسافر انتخاب کنید.' : 'مسافری پیدا نشد؛ شماره را بررسی کنید یا حساب بسازید.'
})
</script>

<template>
  <section class="booking-workspace" dir="rtl">
    <header class="booking-heading">
      <div>
        <p class="booking-kicker">پویش تاکسی <span> / </span> میز رزرو</p>
        <h1>استعلام و ثبت سفر</h1>
        <p>از انتخاب مسیر تا پیشنهاد سفر به راننده</p>
      </div>
      <ol class="booking-steps" aria-label="مراحل رزرو">
        <li :aria-current="stage === 'map' ? 'step' : undefined"><b>{{ stage === 'map' ? '۱' : '✓' }}</b> مسیر سفر</li>
        <li :aria-current="stage === 'form' && !quote ? 'step' : undefined"><b>{{ quote ? '✓' : '۲' }}</b> اطلاعات مسافر</li>
        <li :aria-current="quote ? 'step' : undefined"><b>۳</b> کرایه و ثبت</li>
      </ol>
    </header>
    <ManualTripMap v-if="stage === 'map'" :starts="trip.starts" :ends="trip.ends" @add="addPoint" @remove="(kind,index) => trip[kind].splice(index,1)" @next="openTripForm" />
    <template v-else>
    <div class="booking-toolbar">
      <span><strong>اطلاعات سفر</strong><small>{{ trip.starts.length }} مبدأ · {{ trip.ends.length }} مقصد</small></span>
      <button class="btn btn-outline-secondary" :disabled="busy || !!result" @click="stage='map'">بازگشت به نقشه</button>
    </div>
    <p v-if="error" ref="errorBox" tabindex="-1" role="alert" class="alert alert-danger">{{ error }}</p>
    <div class="booking-card">
      <h2>مسافر سفر</h2>
      <fieldset :disabled="busy">
        <form class="passenger-search" novalidate @submit.prevent="searchPassengers">
          <input v-model="query" type="search" minlength="2" required autocomplete="off" class="form-control" aria-label="نام یا موبایل مسافر" placeholder="نام یا موبایل مسافر" />
          <button class="btn btn-outline-primary">جست‌وجو</button>
          <button type="button" class="btn btn-outline-primary" :aria-expanded="create" @click="create = !create">ایجاد مسافر</button>
        </form>
        <p v-if="passengerFeedback" class="small mt-2" role="status">{{ passengerFeedback }}</p>
        <div v-if="matches.length" class="passenger-results">
          <button v-for="item in matches" :key="item.id" type="button" class="passenger-result" @click="passenger = item; matches = []; passengerFeedback = ''">
            <span class="passenger-avatar" aria-hidden="true"><i class="ti ti-user"></i></span>
            <strong>{{ [item.first_name,item.last_name].filter(Boolean).join(' ') || 'مسافر بدون نام' }}</strong>
            <bdi>{{ item.phone }}</bdi>
          </button>
        </div>
        <p v-if="passenger" class="passenger-selected">✓ {{ passenger.first_name }} {{ passenger.last_name }} <bdi>{{ passenger.phone }}</bdi></p>
        <form v-if="create" class="row g-2 mt-2" @submit.prevent="run(async () => { passenger = (await call('/passengers', account)).passenger; create = false })">
          <label class="col-md-4">نام<input v-model="account.first_name" required maxlength="100" class="form-control" /></label>
          <label class="col-md-4">نام خانوادگی<input v-model="account.last_name" required maxlength="100" class="form-control" /></label>
          <label class="col-md-4">موبایل<input v-model="account.phone" required pattern="09[0-9]{9}" type="tel" dir="ltr" class="form-control" /></label>
          <div><button class="btn btn-outline-primary">ساخت و انتخاب مسافر</button></div>
        </form>
      </fieldset>
    </div>
    <form class="booking-card" novalidate @submit.prevent="getQuote">
      <h2>جزئیات حرکت</h2>
      <fieldset :disabled="busy">
        <section v-for="[key, label] in [['starts','مبدأ'],['ends','مقصد']]" :key="key" class="mb-3">
          <h2 class="h6">{{ label }}</h2>
          <div v-for="(p, i) in trip[key]" :key="i" class="row g-2 mb-2">
            <label class="col-12">{{ label }} {{ i+1 }} · نشانی نقطهٔ روی نقشه<input v-model="p.address" required maxlength="2000" :placeholder="p.loading ? 'در حال خواندن نشانی از نشان…' : 'نشانی را بررسی یا تکمیل کنید'" class="form-control" /></label>
          </div>
        </section>
        <div class="row g-2">
          <div class="col-md-3"><span>تاریخ حرکت</span><PersianDatePicker v-model="trip.departureDate" required /></div>
          <label class="col-md-3">ساعت حرکت (تهران)<input v-model="trip.departureTime" type="time" required class="form-control" /></label>
          <label v-for="[key,label,min,max] in [['personCount','مسافر',1,8],['luggageCount','چمدان',0,10],['bagCount','ساک',0,10]]" :key="key" class="col-md-2">{{ label }}<input v-model.number="trip[key]" type="number" :min="min" :max="max" required class="form-control" /></label>
          <label class="col-12"><input v-model="trip.hasAnimals" type="checkbox" class="form-check-input" /> حیوان همراه</label>
          <label v-if="trip.hasAnimals" class="col-md-6">نوع حیوان<input v-model="trip.animalType" required maxlength="200" class="form-control" /></label>
          <label class="col-12">توضیحات<textarea v-model="trip.notes" maxlength="1000" class="form-control" /></label>
        </div>
        <button class="btn btn-primary mt-3">{{ busy ? 'در حال پردازش…' : 'استعلام کرایه' }}</button>
      </fieldset>
    </form>
    <div v-if="quote" class="booking-card fare-card">
      <h2>ناوگان و کرایه</h2>
      <p v-if="!availablePackages.length" class="alert alert-warning">برای این مسیر هیچ پکیج با نرخ فعال پیدا نشد. نرخ‌های ناوگان را بررسی کنید.</p>
      <fieldset v-if="availablePackages.length" :disabled="busy || !!result" class="fleet-grid">
        <legend class="visually-hidden">انتخاب پکیج سفر</legend>
        <label v-for="p in availablePackages" :key="p.id" class="fleet-option" :class="{ 'fleet-selected': selected === p.id }">
          <input v-model="selected" type="radio" name="trip-package" :value="p.id" />
          <span>{{ p.label }}</span>
          <strong>{{ money(p.amount) }}</strong>
        </label>
      </fieldset>
      <fieldset v-if="selected" class="mt-3" :disabled="busy || !!result">
        <legend class="h6">روش پیش‌پرداخت</legend>
        <div class="fleet-grid">
          <label v-for="[value,label] in [['direct','بدون پیش‌پرداخت'],['link','لینک پرداخت پیامکی'],['receipt','پیش‌پرداخت دریافت شده']]" :key="value" class="fleet-option" :class="{ 'fleet-selected':paymentMode===value }">
            <input v-model="paymentMode" type="radio" name="payment-mode" :value="value" /><span>{{ label }}</span>
          </label>
        </div>
        <div v-if="paymentMode==='receipt'" class="row g-2 mt-2">
          <label class="col-md-3">مبلغ بیعانه (تومان)<input v-model="receipt.amount" inputmode="numeric" class="form-control" /></label>
          <label class="col-md-3">شماره پیگیری<input v-model="receipt.code" maxlength="100" class="form-control" /></label>
          <div class="col-md-3">تاریخ واریز<PersianDatePicker v-model="receipt.date" /></div>
          <label class="col-md-3">ساعت واریز (تهران)<input v-model="receipt.time" type="time" class="form-control" /></label>
          <label class="col-12">تصویر فیش (PNG یا JPEG)<input type="file" accept="image/png,image/jpeg" class="form-control" @change="loadReceipt" /></label>
        </div>
      </fieldset>
      <div><button class="btn btn-success mt-3" :disabled="busy || !selected || !!result" @click="dispatch">{{ paymentMode==='link'?'ثبت رزرو در انتظار پرداخت':'ثبت و ارسال به رانندگان' }}</button></div>
    </div>
    <div v-if="result" class="alert alert-success">
      <p>درخواست ثبت شد. شناسه: <bdi>{{ result.reservation.id }}</bdi></p>
      <template v-if="submittedMode==='link'">
        <button class="btn btn-outline-success" :disabled="busy || linkResult?.sent" @click="sendLink">ساخت و پیامک لینک پرداخت</button>
        <p v-if="linkResult" class="mt-2">{{ linkResult.sent ? 'پیامک ارسال شد.' : 'پیامک ارسال نشد؛ لینک را می‌توانید جداگانه ارسال کنید.' }} <a :href="linkResult.link">باز کردن لینک پرداخت</a></p>
      </template>
    </div>
    </template>
  </section>
</template>

<style scoped>
.booking-workspace{--ink:#163730;--muted:#526c64;--line:#d7e5df;--paper:#f0f7f3;--green:#00694f;color:var(--ink);max-width:96rem;margin-inline:auto}
.booking-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:1.6rem;padding:clamp(1.25rem,3vw,2.4rem);margin-block-end:1.25rem;border-radius:1.2rem;background:linear-gradient(115deg,#113e35,#1b594b);color:white}
.booking-heading h1{font-size:clamp(1.55rem,3vw,2.35rem);font-weight:850;margin:.35rem 0}
.booking-heading p{margin:0;color:#d4ede4}
.booking-heading .booking-kicker{font-size:.78rem;color:#c5e8d8}.booking-kicker span{margin-inline:.35rem;opacity:.7}
.booking-steps{list-style:none;padding:0;margin:0;display:flex;gap:.55rem;flex-wrap:wrap;font-size:.82rem}
.booking-steps li{display:flex;align-items:center;gap:.4rem;padding:.38rem .55rem;border-radius:2rem;color:#e4f1ed}
.booking-steps b{display:grid;place-items:center;width:1.65rem;height:1.65rem;border-radius:50%;background:#ffffff24}
.booking-steps [aria-current]{background:#e8f6ee;color:#113e35;font-weight:800}.booking-steps [aria-current] b{background:#cce9dc}
.booking-toolbar{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-block:1rem}
.booking-toolbar small{display:block;color:var(--muted)}
.booking-card{background:white;border:1px solid var(--line);border-radius:1rem;padding:clamp(1rem,2.5vw,1.65rem);margin-block-end:1rem}
.booking-card h2{font-size:1.1rem;font-weight:800;margin:0 0 1rem}
.booking-card :is(.form-control,.form-select){border-color:var(--line);border-radius:.7rem;min-height:2.65rem}
.booking-card :deep(.persian-date-trigger),.booking-card input[type=time]{height:2.65rem;min-height:2.65rem;padding-block:0;border-color:var(--line);border-radius:.7rem}
.passenger-search{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:.45rem}
.passenger-search button{white-space:nowrap}
.passenger-results{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,9.5rem),1fr));gap:.6rem;margin-block:.6rem}
.passenger-result{display:grid;justify-items:center;gap:.32rem;padding:.85rem .5rem;background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:.85rem;text-align:center}
.passenger-result:is(:hover,:focus-visible){background:var(--paper);outline:2px solid var(--green);outline-offset:-2px}
.passenger-avatar{display:grid;place-items:center;width:2.1rem;height:2.1rem;border-radius:50%;background:var(--paper);color:var(--green);font-size:1.15rem}
.passenger-result bdi{color:var(--muted);font-size:.82rem}
.passenger-selected{display:flex;gap:1rem;flex-wrap:wrap;background:var(--paper);color:var(--green);padding:.65rem .85rem;border-radius:.65rem;margin-block:.6rem 0}
.fleet-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr));gap:.6rem}
.fleet-option{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:.35rem .65rem;padding:.8rem;border:1px solid var(--line);border-radius:.75rem;cursor:pointer}
.fleet-option strong{grid-column:2;font-size:.88rem;color:var(--green)}
.fleet-selected{border-color:var(--green);background:var(--paper)}
.fleet-option:focus-within{outline:2px solid var(--green);outline-offset:2px}
@media(max-width:850px){.booking-heading{align-items:flex-start;flex-direction:column;gap:1rem}.booking-steps{gap:.15rem}}
</style>
