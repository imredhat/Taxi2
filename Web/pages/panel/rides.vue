<template>

            <div class="row mb-3">
              <div class="col-12">
                <div class="d-flex justify-content-between align-items-center">
                  <div><h4 class="f-w-600 text-dark">{{ reportMode ? 'گزارش کلی سفرها' : currentOnly ? 'سفرهای جاری' : 'لیست سفرها' }}</h4><p class="text-secondary mb-0">{{ reportMode ? 'جست‌وجو در سوابق سفرهای ثبت‌شده' : currentOnly ? 'سفرهای پذیرفته‌شده تا پایان مسیر' : 'مدیریت تمام سفرهای سیستم' }}</p></div>
                  <div>
                    <button v-if="!reportMode" class="btn btn-success" @click="showAdd=!showAdd"><i class="ti ti-plus me-1"></i>افزودن سفر جدید</button>
                    <span class="badge bg-primary f-s-14 ms-2">کل: {{ total }}</span>
                  </div>
                </div>
              </div>
            </div>
            <div v-if="showAdd && !reportMode" class="row mb-3">
              <div class="col-12">
                <div class="card">
                  <div class="card-body">
                    <h6 class="f-w-600 mb-3">افزودن سفر جدید</h6>
                    <div class="row g-2">
                      <div class="col-md-2"><input v-model="newItem.passenger_id" class="form-control" placeholder="شناسه مسافر" /></div>
                      <div class="col-md-2"><input v-model="newItem.driver_id" class="form-control" placeholder="شناسه راننده" /></div>
                      <div class="col-md-2">
                        <select v-model="newItem.type" class="form-select">
                          <option value="">--- انتخاب کنید ---</option>
                          <option value="normal">نرمال</option>
                          <option value="intercity">بین شهری</option>
                          <option value="shared">اشتراکی</option>
                          <option value="scheduled">زمانبندی شده</option>
                          <option value="airport">فرودگاه</option>
                        </select>
                      </div>
                      <div class="col-md-2">
                        <select v-model="newItem.car_class" class="form-select">
                          <option value="">--- انتخاب کنید ---</option>
                          <option v-for="option in vehicleClassOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
                        </select>
                      </div>
                      <div class="col-md-2"><input v-model="newItem.pickup_address" class="form-control" placeholder="آدرس مبدا" /></div>
                      <div class="col-md-2"><input v-model="newItem.dropoff_address" class="form-control" placeholder="آدرس مقصد" /></div>
                      <div class="col-md-2"><button class="btn btn-success w-100" @click="createRide"><i class="ti ti-check me-1"></i>ذخیره</button></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <form v-if="reportMode" class="card p-3 mb-3" @submit.prevent="fetchData(1)">
              <p class="text-secondary">تاریخ ثبت درخواست جایگزین تاریخ تماس است؛ تماس تلفنی جداگانه ثبت نمی‌شود.</p>
              <div class="row g-3">
                <AdminReportPersonSelect v-model="reportFilters.passengerId" kind="passenger" class="col-sm-6" />
                <AdminReportPersonSelect v-model="reportFilters.driverId" kind="driver" class="col-sm-6" />
                <div v-for="[key,label] in reportDates" :key="key" class="col-sm-6 col-xl-3">
                  <div>{{ label }}</div>
                  <PersianDatePicker v-model="reportFilters[key]" :placeholder="label" />
                </div>
                <label v-for="[key,label,type] in reportFields" :key="key" class="col-sm-6 col-xl-3">
                  {{ label }}
                  <input v-model="reportFilters[key]" :type="type" autocomplete="off" class="form-control" />
                </label>
                <label class="col-sm-6 col-xl-3">وضعیت پرداخت
                  <select v-model="reportFilters.payment" class="form-select">
                    <option value="">همه</option><option value="pending">در انتظار</option><option value="processing">در حال پردازش</option><option value="completed">پرداخت شده</option><option value="failed">ناموفق</option><option value="refunded">مسترد شده</option>
                  </select>
                </label>
              </div>
              <button class="btn btn-primary align-self-start mt-3" :disabled="loading">اعمال فیلترها</button>
            </form>
            <div v-if="reportMode && reportSummary && !reportError" class="report-kpis mb-3">
              <div v-for="[label,count] in [['کل سفرها',total],['تکمیل‌شده',reportSummary.completed],['لغوشده',reportSummary.cancelled],['در جریان',reportSummary.active],['پرداخت‌شده',reportSummary.paid]]" :key="label" class="report-kpi">
                <span>{{ label }}</span><strong>{{ Number(count).toLocaleString('fa-IR') }}</strong>
                <meter :aria-label="label" :max="Math.max(total,1)" :value="count" />
              </div>
            </div>
            <p v-if="reportError" role="alert" class="alert alert-danger">{{ reportError }}</p>
            <div class="row mb-3">
              <div class="col-md-4"><input v-model="searchQuery" autocomplete="off" class="form-control" placeholder="جستجوی مسافر، راننده، آدرس..." type="search" @input="debounceSearch" /></div>
              <div class="col-md-3">
                <select v-model="statusFilter" class="form-select" aria-label="وضعیت سفر" @change="fetchData(1)">
                  <option value="">همه وضعیتها</option>
                  <option v-if="!currentOnly" value="pending">در انتظار</option><option v-if="!currentOnly" value="searching">در جستجو</option><option value="accepted">پذیرفته</option>
                  <option value="arriving">در حرکت</option><option value="arrived">رسیده</option><option value="in_progress">در انجام</option>
                  <option v-if="!currentOnly" value="completed">تکمیل</option><option v-if="!currentOnly" value="cancelled">لغو</option>
                </select>
              </div>
            </div>
            <div class="row"><div class="col-12"><div class="card"><div class="card-body">
              <div v-if="loading" class="text-center py-5"><div class="spinner-border text-primary"></div></div>
              <div v-else-if="items.length===0" class="text-center py-5"><p class="text-secondary">سفری یافت نشد</p></div>
              <div v-else class="table-responsive">
                <table class="table align-middle">
                  <thead><tr><th>#</th><th>مسافر</th><th>راننده</th><th>مسیر</th><th>نوع</th><th>وضعیت</th><th>کرایه</th><th>تاریخ</th></tr></thead>
                  <tbody>
                    <tr v-for="(r,i) in items" :key="r.id">
                      <td>{{ (currentPage-1)*20+i+1 }}</td>
                      <td><span class="f-w-500">{{ r.passenger_first||'' }} {{ r.passenger_last||'' }}</span><br/><small class="text-secondary" dir="ltr">{{ r.passenger_phone }}</small></td>
                      <td><span class="f-w-500">{{ r.driver_first||'' }} {{ r.driver_last||'' }}</span><br/><small class="text-secondary" dir="ltr">{{ r.driver_phone }}</small></td>
                      <td><span class="txt-ellipsis-1 d-block" style="max-width:200px">{{ r.pickup_address||'—' }}</span><small class="text-secondary">→ {{ r.dropoff_address||'—' }}</small></td>
                      <td><span class="badge bg-info">{{ rideType(r.ride_type) }}</span></td>
                      <td><span :class="statusBadge(r.status)" class="badge">{{ statusLabel(r.status) }}</span></td>
                      <td class="f-w-600">{{ r.fare ? Number(r.fare).toLocaleString('fa-IR')+' ریال' : '—' }}</td>
                      <td class="f-s-13 text-secondary">{{ formatDate(r.created_at) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div v-if="totalPages>1" class="d-flex justify-content-between align-items-center mt-3">
                <span class="text-secondary f-s-13">صفحه {{ currentPage }} از {{ totalPages }}</span>
                <ul class="pagination mb-0">
                  <li class="page-item" :class="{disabled:currentPage===1}"><a class="page-link" href="#" @click.prevent="fetchData(currentPage-1)">قبلی</a></li>
                  <li v-for="p in visiblePages" :key="p" class="page-item" :class="{active:p===currentPage}"><a class="page-link" href="#" @click.prevent="fetchData(p)">{{ p }}</a></li>
                  <li class="page-item" :class="{disabled:currentPage===totalPages}"><a class="page-link" href="#" @click.prevent="fetchData(currentPage+1)">بعدی</a></li>
                </ul>
              </div>
            </div></div></div></div>

</template>
<script setup>
import { vehicleClassOptions } from '~/utils/vehicleClasses'
const { apiFetch } = useApi()
import { ref, computed, onMounted } from 'vue'
import PersianDatePicker from '~/components/common/PersianDatePicker.vue'
import AdminReportPersonSelect from '~/components/admin/ReportPersonSelect.vue'

definePageMeta({ layout: 'admin', alias: ['/panel/current-rides', '/panel/reports/rides'], key: route => route.path })
const panelRoute = useRoute()
const currentOnly = computed(() => panelRoute.path.replace(/\/$/, '') === '/panel/current-rides')
const reportMode = computed(() => panelRoute.path.replace(/\/$/, '') === '/panel/reports/rides')
const reportFilters = ref({})
const reportSummary = ref(null), reportError = ref('')
const reportDates = [['createdFrom','ثبت درخواست از'],['createdTo','ثبت درخواست تا'],['rideFrom','تاریخ سفر از'],['rideTo','تاریخ سفر تا']]
const reportFields = [
  ['passengerName','نام مسافر','text'], ['passengerPhone','شماره مسافر','tel'],
  ['origin','بخشی از مبدأ','text'], ['destination','بخشی از مقصد','text']
]
useHead({
  title: 'پویش تاکسی | لیست سفرها',
  meta: [{ name: 'description', content: 'مدیریت سفرها' }]
})

const visiblePages = computed(() => {
  const pages = []; const s = Math.max(1, currentPage.value-2); const e = Math.min(totalPages.value, s+4)
  for (let i=s;i<=e;i++) pages.push(i); return pages
})
function formatDate(d) { return d ? new Date(d).toLocaleDateString('fa-IR') : '—' }

const items = ref([]); const loading = ref(false); const searchQuery = ref(String(useRoute().query.search || '')); const statusFilter = ref('')
const currentPage = ref(1); const total = ref(0); const totalPages = ref(0)
let searchTimeout = null

function rideType(t) { return {normal:'عادی',intercity:'بین شهری',shared:'اشتراکی',scheduled:'زمانبندی',airport:'فرودگاهی'}[t]||t }
function statusLabel(s) { return {pending:'در انتظار',searching:'در جستجو',accepted:'پذیرفته',arriving:'در حرکت',arrived:'رسیده',in_progress:'در انجام',completed:'تکمیل',cancelled:'لغو',expired:'منقضی'}[s]||s }
function statusBadge(s) { return {pending:'bg-warning',searching:'bg-info',accepted:'bg-primary',arriving:'bg-info',arrived:'bg-success',in_progress:'bg-primary',completed:'bg-success',cancelled:'bg-danger',expired:'bg-secondary'}[s]||'bg-secondary' }
function debounceSearch() { clearTimeout(searchTimeout); searchTimeout = setTimeout(()=>fetchData(1),500) }

async function fetchData(page=1) {
  if(page<1) return; loading.value=true; reportError.value=''
  try {
    const p = new URLSearchParams({page,limit:20})
    if(currentOnly.value) p.append('current','true')
    if(reportMode.value) for(const [key,value] of Object.entries(reportFilters.value)) if(value?.trim()) p.set(key,value.trim())
    if(statusFilter.value) p.append('status',statusFilter.value)
    if(searchQuery.value) p.append('search',searchQuery.value)
    const res = await apiFetch(`/api/rides?${p}`); const data = await res.json()
    if(!res.ok) throw new Error(data.error || 'دریافت گزارش انجام نشد.')
    reportSummary.value=data.summary||null
    items.value=data.rides||[]; total.value=data.total||0; currentPage.value=data.page||1; totalPages.value=Math.ceil(data.total/20)
  } catch(e){reportError.value=e.message} finally{loading.value=false}
}

// Add‑form state
const showAdd = ref(false)
const newItem = ref({passenger_id:'', driver_id:'', type:'', car_class:'', pickup_address:'', dropoff_address:''})
async function createRide() {
  // basic validation
  if(!newItem.value.passenger_id || !newItem.value.driver_id) {
    alert('شناسه مسافر و راننده الزامی است')
    return
  }
  try {
    const res = await apiFetch('/api/rides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newItem.value)
    })
    if(!res.ok) {
      const err = await res.text()
      alert('خطا در افزودن سفر: ' + err)
      return
    }
    // reset form
    newItem.value = {passenger_id:'', driver_id:'', type:'', car_class:'', pickup_address:'', dropoff_address:''}
    showAdd.value = false
    fetchData(1)
  } catch(e){
    console.error(e)
    alert('خطا در ارتباط')
  }
}

onMounted(()=>fetchData(1))
</script>

<style scoped>
.report-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,9.5rem),1fr));gap:.6rem}.report-kpi{padding:.8rem;background:#edf6f1;color:#153a30;border-radius:.65rem}.report-kpi strong,.report-kpi meter{display:block}.report-kpi strong{font-size:1.3rem}.report-kpi meter{width:100%;accent-color:#08755d}
</style>
