<script setup>
const props = defineProps({ starts: Array, ends: Array })
const emit = defineEmits(['add','remove','next'])
const key = useRuntimeConfig().public.neshanMapKey
const host = ref(null), kind = ref('starts'), ready = ref(false), error = ref('')
const anchor = ref(null)
const { apiFetch } = useApi()
const term = ref(''), results = ref([]), searching = ref(false), searchMessage = ref('')
let searchVersion = 0
const sdk = 'https://static.neshan.org/sdk/leaflet/v1.9.4/neshan-sdk/v1.0.8'
useHead({ link: [{ rel:'stylesheet', href: sdk + '/index.css', key:'neshan-sdk' }] })
let map, pins, alive = true, timer
function renderPins() {
  if (!pins) return
  pins.clearLayers()
  for (const [points, color] of [[props.starts,'#08755d'],[props.ends,'#ad3d55']]) {
    points.forEach((point,i) => window.L.circleMarker([point.lat,point.lng], {
      radius:10,color:'#fff',weight:2,fillColor:color,fillOpacity:1
    }).bindTooltip(String(i+1),{permanent:true,direction:'top'}).addTo(pins))
  }
}
function initialize() {
  if (!alive || map) return
  try {
    map = new window.L.Map(host.value,{key,maptype:'dreamy',center:[35.7219,51.3347],zoom:12,maxZoom:18,poi:false,traffic:false})
    pins = window.L.layerGroup().addTo(map)
    map.on('click', e => { if (ready.value) pick(e.latlng) })
    map.on('moveend', () => { anchor.value=map.getCenter() })
    anchor.value = map.getCenter()
    renderPins()
    const tileReady = () => { clearTimeout(timer); ready.value=true; error.value='' }
    map.eachLayer(layer => { if(layer !== pins) layer.on?.('tileload',tileReady) })
    map.on('layeradd', e => { if(e.layer !== pins) e.layer.on?.('tileload',tileReady) })
    clearTimeout(timer)
    timer = setTimeout(() => { if(!ready.value) error.value='تصویر نقشه از نشان دریافت نشد؛ اتصال و مجوز دامنهٔ کلید نقشه را بررسی کنید.' }, 15000)
  } catch { error.value='نقشهٔ نشان باز نشد. کلید و دسترسی دامنه را بررسی کنید.' }
}
onMounted(() => {
  if (!key) { error.value='کلید وب نشان برای پنل تنظیم نشده است.'; return }
  let script=document.getElementById('manual-neshan-sdk')
  if (script?.dataset.loaded==='yes') { initialize(); return }
  if (!script) {
    script=document.createElement('script')
    script.id='manual-neshan-sdk'; script.src=sdk+'/index.js'
    script.addEventListener('load',()=>{script.dataset.loaded='yes'},{once:true})
    script.addEventListener('error',()=>script.remove(),{once:true})
    document.head.appendChild(script)
  }
  script.addEventListener('load',initialize,{once:true})
  script.addEventListener('error',()=>{if(alive)error.value='دانلود نقشهٔ نشان انجام نشد.'},{once:true})
  timer=setTimeout(()=>{if(!map)error.value='بارگذاری نقشهٔ نشان طول کشید.'},15000)
})
watch(() => [props.starts,props.ends],renderPins,{deep:true})
onBeforeUnmount(()=>{alive=false;clearTimeout(timer);map?.remove();map=null;pins=null})
function pick(point) {
  if (!point || props.starts.length+props.ends.length>=50) return
  const {lat,lng,address}=point
  emit('add',kind.value,{lat,lng,address})
}
async function search() {
  const id=++searchVersion
  searchMessage.value=''; results.value=[]
  const q=term.value.trim()
  if(q.length<2){searchMessage.value='حداقل دو نویسه از نشانی را بنویسید.';return}
  searching.value=true
  try{
    const center=anchor.value || {lat:35.7219,lng:51.3347}
    const res=await apiFetch('/api/admin/manual-trip/places?'+new URLSearchParams({q,lat:center.lat,lng:center.lng}))
    const data=await res.json()
    if(!res.ok) throw new Error(data.error||'جست‌وجوی نشانی انجام نشد.')
    if(id===searchVersion && alive){
      results.value=data.items
      if(!data.items.length) searchMessage.value='نشانی پیدا نشد؛ نام محله یا خیابان را تغییر دهید.'
    }
  }catch(e){if(id===searchVersion && alive)searchMessage.value=e.message}
  finally{if(id===searchVersion && alive)searching.value=false}
}
function selectPlace(item) {
  pick(item); map?.setView([item.lat,item.lng],15)
  results.value=[]; term.value=''; searchMessage.value=''
}
</script>

<template>
  <div class="trip-planner">
    <div class="map-stage">
      <div ref="host" class="map-host" aria-label="نقشهٔ نشان برای انتخاب نقاط سفر" />
      <p v-if="!ready" class="map-status" role="status">{{ error || 'در حال بارگذاری نقشهٔ نشان…' }}</p>
    </div>
    <aside class="route-sheet">
      <small class="route-kicker">انتخاب روی نقشهٔ نشان</small>
      <h2 class="h5">مسیر مسافر</h2>
      <p class="text-secondary">روی نقشه کلیک کنید یا نتیجهٔ جست‌وجو را انتخاب کنید تا {{ kind==='starts'?'مبدأ':'مقصد' }} ثبت شود.</p>
      <div class="route-tabs" aria-label="نوع نقطه">
        <button :aria-pressed="kind==='starts'" @click="kind='starts'"><i /> افزودن مبدأ</button>
        <button :aria-pressed="kind==='ends'" @click="kind='ends'"><i /> افزودن مقصد</button>
      </div>
      <form class="place-search" @submit.prevent="search">
        <input v-model="term" type="search" class="form-control" autocomplete="off" maxlength="120" placeholder="محله، خیابان یا نشانی" aria-label="جست‌وجوی نشانی" />
        <button class="btn btn-outline-primary" :disabled="searching">{{ searching ? 'در حال جست‌وجو' : 'جست‌وجو' }}</button>
      </form>
      <p v-if="searchMessage" class="small mt-2" role="status">{{ searchMessage }}</p>
      <div v-if="results.length" class="place-results">
        <button v-for="(item,index) in results" :key="index" class="place-result" :disabled="starts.length+ends.length>=50" @click="selectPlace(item)">
          <strong>{{ item.title }}</strong><small>{{ item.address }}</small>
        </button>
      </div>
      <div v-for="[key,title,points] in [['starts','مبدأ',starts],['ends','مقصد',ends]]" :key="key" class="mt-3">
        <h3 class="h6">{{ title }}ها</h3>
        <p v-if="!points.length" class="text-secondary small">هنوز انتخاب نشده</p>
        <div v-for="(p,i) in points" :key="p.id" class="route-point" :class="{ 'route-end': key==='ends' }">
          <span class="route-count" aria-hidden="true">{{ (i+1).toLocaleString('fa-IR') }}</span>
          <div class="route-address"><strong>{{ title }} {{ i+1 }}</strong><div class="small">{{ p.address || (p.loading ? 'در حال دریافت نشانی…' : 'نشانی را در مرحله بعد وارد کنید') }}</div></div>
          <button class="btn btn-sm btn-light" @click="$emit('remove', key, i)">حذف</button>
        </div>
      </div>
      <button class="btn route-next" :disabled="!starts.length || !ends.length" @click="$emit('next')">ادامه و تکمیل اطلاعات <span aria-hidden="true">←</span></button>
    </aside>
  </div>
</template>

<style scoped>
.trip-planner{display:grid;grid-template-columns:minmax(0,2fr) minmax(18rem,1fr);gap:1.15rem;align-items:stretch}
.map-stage{position:relative;min-height:clamp(34rem,65vh,52rem);overflow:hidden;border-radius:1.2rem;background:#e8f0ed;isolation:isolate;border:1px solid #d5e6de}
.map-host{position:absolute;inset:0;direction:ltr}
.map-status{position:absolute;z-index:1000;top:50%;left:50%;transform:translate(-50%,-50%);pointer-events:none}
.map-status{width:max-content;max-width:85%;padding:.75rem;background:#fff;border-radius:.65rem}
.route-sheet{display:flex;flex-direction:column;align-items:stretch;padding:clamp(1rem,2vw,1.4rem);background:#fff;border:1px solid #d5e6de;border-radius:1.2rem}
.route-sheet h2{color:#163730;font-weight:850;margin:.3rem 0 .55rem}
.route-kicker{font-size:.77rem;font-weight:750;color:#00694f}
.route-tabs{display:grid;grid-template-columns:1fr 1fr;gap:.3rem;padding:.25rem;background:#edf5f1;border-radius:.75rem;margin-bottom:.75rem}
.route-tabs button{border:1px solid transparent;background:transparent;color:#163730;border-radius:.6rem;padding:.55rem .25rem;font-weight:700}
.route-tabs [aria-pressed=true]{background:white;border-color:#d5e6de}
.route-tabs i{display:inline-block;width:.55rem;height:.55rem;border-radius:50%;background:#08755d;margin-inline-end:.25rem}
.route-tabs button:last-child i,.route-end .route-count{background:#ad3d55}
.route-point{display:flex;align-items:center;gap:.55rem;padding:.65rem 0;border-bottom:1px solid #e8f0ed;overflow-wrap:anywhere}
.route-address{flex:1;min-width:0}
.route-count{display:grid;place-items:center;flex:0 0 1.65rem;height:1.65rem;border-radius:50%;background:#08755d;color:white;font-size:.81rem}
.route-next{display:flex;justify-content:space-between;align-items:center;background:#00694f;color:white;margin-block-start:auto;padding:.75rem .9rem;border-radius:.7rem}
.route-next:hover,.route-next:focus-visible{background:#00553f;color:white}
.route-next:disabled{background:#edf5f1;color:#526c64}
.route-sheet>div:has(.route-point){margin-bottom:.75rem}
.place-search{display:flex;gap:.4rem}
.place-search button{white-space:nowrap}
.place-results{max-height:13rem;overflow:auto;background:#f4faf7;border:1px solid #d5e6de;border-radius:.65rem;margin-top:.5rem}
.place-result{display:block;width:100%;text-align:right;background:transparent;border:0;border-bottom:1px solid #d5e6de;padding:.6rem .75rem;color:#153a30}
.place-result small{display:block}
.place-result:is(:hover,:focus-visible){background:#e5f3ed}
@media(max-width:850px){.trip-planner{grid-template-columns:1fr}.map-stage{min-height:24rem}}
</style>
