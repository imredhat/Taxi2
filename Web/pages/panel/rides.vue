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
            <div :class="{'ride-workspace':!reportMode}">
            <section class="card ride-list-panel" aria-label="فهرست سفرها"><div class="card-body">
              <div v-if="loading" class="text-center py-5"><div class="spinner-border text-primary"></div></div>
              <div v-else-if="items.length===0" class="text-center py-5"><p class="text-secondary">سفری یافت نشد</p></div>
              <div v-else-if="reportMode" class="table-responsive">
                <table class="table align-middle">
                  <thead><tr><th>#</th><th>مسافر</th><th>راننده</th><th>مسیر</th><th>نوع</th><th>وضعیت</th><th>کرایه</th><th>تاریخ</th></tr></thead>
                  <tbody>
                    <tr v-for="(r,i) in items" :key="r.id">
                      <td>{{ (currentPage-1)*20+i+1 }}</td>
                      <td><span class="f-w-500">{{ r.actual_passenger_name || [r.passenger_first,r.passenger_last].filter(Boolean).join(' ') }}</span><br/><small class="text-secondary" dir="ltr">{{ r.actual_passenger_phone || r.passenger_phone }}</small><small v-if="r.actual_passenger_name" class="d-block text-secondary">رزروکننده: {{ r.passenger_first }} {{ r.passenger_last }}</small></td>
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
              <div v-else class="ride-list">
                <button v-for="r in items" :key="r.id" type="button" class="ride-row" :aria-pressed="selectedId===r.id" @click="selectRide(r.id,true)">
                  <span class="ride-row-top">
                    <span class="ride-person"><i class="ti ti-user" aria-hidden="true"></i>{{ passengerName(r) }}</span>
                    <span class="badge" :class="statusBadge(r.status)">{{ statusLabel(r.status) }}</span>
                  </span>
                  <span class="ride-stops">
                    <span class="ride-stop"><i class="start-dot"></i>{{ r.pickup_address || 'مبدأ ثبت نشده' }}</span>
                    <span class="ride-stop"><i class="end-dot"></i>{{ r.dropoff_address || 'مقصد ثبت نشده' }}</span>
                  </span>
                  <span class="ride-row-meta">
                    <span><i class="ti ti-steering-wheel" aria-hidden="true"></i> {{ driverName(r) }}</span>
                    <span>{{ formatDate(r.created_at) }}</span>
                    <strong>{{ fareLabel(r.fare) }}</strong>
                  </span>
                </button>
              </div>
              <div v-if="totalPages>1" class="d-flex justify-content-between align-items-center mt-3">
                <span class="text-secondary f-s-13">صفحه {{ currentPage }} از {{ totalPages }}</span>
                <ul class="pagination mb-0">
                  <li class="page-item" :class="{disabled:currentPage===1}"><a class="page-link" href="#" @click.prevent="fetchData(currentPage-1)">قبلی</a></li>
                  <li v-for="p in visiblePages" :key="p" class="page-item" :class="{active:p===currentPage}"><a class="page-link" href="#" @click.prevent="fetchData(p)">{{ p }}</a></li>
                  <li class="page-item" :class="{disabled:currentPage===totalPages}"><a class="page-link" href="#" @click.prevent="fetchData(currentPage+1)">بعدی</a></li>
                </ul>
              </div>
            </div></section>
            <aside v-if="!reportMode" ref="previewPanel" class="ride-preview" aria-label="نقشه و جزئیات سفر انتخاب‌شده">
              <header class="preview-heading">
                <span class="preview-symbol"><i class="ti ti-map-2" aria-hidden="true"></i></span>
                <div><small>پیش‌نمایش سفر</small><h2>نقشه و جزئیات</h2></div>
              </header>
              <div class="preview-stage">
                <RidePreviewMap v-if="hasMap" :route-data="detail.map" />
                <div v-else class="preview-empty" role="status">
                  <i class="ti ti-map-pin" aria-hidden="true"></i>
                  <p>{{ detailLoading ? 'در حال دریافت مسیر…' : detailError ? 'اطلاعات نقشه دریافت نشد.' : selected ? 'برای این سفر مختصاتی ثبت نشده است.' : 'یک سفر از فهرست انتخاب کنید.' }}</p>
                  <button v-if="detailError && selectedId" type="button" class="btn btn-sm btn-outline-secondary" @click="selectRide(selectedId)">تلاش مجدد</button>
                </div>
              </div>
              <div v-if="selected" class="d-grid gap-3 mt-3">
                <section class="bg-light-primary rounded-3 p-3">
                  <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
                    <h3 class="f-s-13 f-w-600 mb-0"><i class="ti ti-wallet" aria-hidden="true"></i> کرایهٔ سفر</h3>
                    <span class="badge rounded-pill" :class="statusBadge(selected.status)">{{ statusLabel(selected.status) }}</span>
                  </div>
                  <strong class="d-block text-dark f-s-18 mb-1">{{ fareLabel(selected.fare) }}</strong>
                  <small>وضعیت پرداخت: <span class="f-w-600">{{ paymentLabel(selected.payment_status) }}</span></small>
                </section>
                <section class="border rounded-3 p-3">
                  <h3 class="text-dark f-s-13 f-w-600 mb-3"><i class="ti ti-routes me-1" aria-hidden="true"></i> مسیر و زمان</h3>
                  <dl class="d-grid gap-2 mb-0">
                    <div v-for="[label,address,color] in [['مبدأ',selected.pickup_address,'text-success'],['مقصد',selected.dropoff_address,'text-danger']]" :key="label">
                      <dt class="text-secondary f-s-12"><i class="ti ti-map-pin" :class="color" aria-hidden="true"></i> {{ label }}</dt>
                      <dd class="text-dark f-s-13 text-break mb-0">{{ address || '—' }}</dd>
                    </div>
                  </dl>
                  <div class="border-top mt-3 pt-2 d-flex flex-wrap gap-2">
                    <span class="badge bg-light-primary"><i class="ti ti-road" aria-hidden="true"></i> {{ metric(selected.distance_km,'کیلومتر') }}</span>
                    <span class="badge bg-light-primary"><i class="ti ti-clock" aria-hidden="true"></i> {{ metric(selected.duration_minutes,'دقیقه') }}</span>
                  </div>
                  <dl class="mt-2 mb-0 f-s-12">
                    <div><dt class="d-inline text-secondary">تاریخ سفر: </dt><dd class="d-inline text-dark">{{ formatDate(selected.started_at || selected.scheduled_at || selected.created_at) }}</dd></div>
                    <div><dt class="d-inline text-secondary">سرویس: </dt><dd class="d-inline text-dark">{{ rideType(selected.ride_type) || '—' }} · {{ vehicleClassLabel(selected.car_class) }}</dd></div>
                  </dl>
                </section>
                <section class="border rounded-3 p-3">
                  <h3 class="text-dark f-s-13 f-w-600 mb-3"><i class="ti ti-car me-1" aria-hidden="true"></i> خودرو</h3>
                  <dl class="d-grid gap-2 mb-0 f-s-12">
                    <div class="vehicle-badge">
                      <img src="/images/pooyesh/site-logo.svg" alt="پویش تاکسی" width="24" height="24" class="me-2">
                      <span class="f-w-600">{{ vehicleName(selected) }}</span>
                    </div>
                    <div v-if="selected.vehicle_car_class || selected.car_class">
                      <span class="inline-flex items-center gap-1 px-2 py-1 rounded bg-light-primary text-xs font-medium text-dark">
                        {{ vehicleClassLabel(selected.vehicle_car_class || selected.car_class) }}
                      </span>
                    </div>
                    <div v-if="selected.license_plate"><dt class="d-inline text-secondary">پلاک: </dt><dd class="d-inline text-dark" dir="ltr">{{ selected.license_plate }}</dd></div>
                    <div v-if="vehicleColor(selected)"><dt class="d-inline text-secondary">رنگ: </dt><dd class="d-inline text-dark">{{ vehicleColor(selected) }}</dd></div>
                    <div v-if="selected.vehicle_year"><dt class="d-inline text-secondary">سال ساخت: </dt><dd class="d-inline text-dark">{{ Number(selected.vehicle_year).toLocaleString('fa-IR') }}</dd></div>
                  </dl>
                </section>
                <section class="border rounded-3 p-3">
                  <h3 class="text-dark f-s-13 f-w-600 mb-3"><i class="ti ti-users me-1" aria-hidden="true"></i> مسافر و راننده</h3>
                  <div class="d-flex align-items-start gap-2">
                    <span class="h-35 w-35 d-flex-center b-r-50 bg-light-primary flex-shrink-0"><i class="ti ti-user" aria-hidden="true"></i></span>
                    <div class="text-break">
                      <small class="d-block text-secondary">مسافر</small>
                      <strong class="d-block text-dark f-s-13">{{ passengerName(selected) }}</strong>
                      <small class="d-block text-secondary"><bdi dir="ltr">{{ selected.actual_passenger_phone || selected.passenger_phone || '—' }}</bdi></small>
                      <small v-if="selected.actual_passenger_name" class="d-block text-secondary">رزروکننده: {{ [selected.passenger_first, selected.passenger_last].filter(Boolean).join(' ') || '—' }}</small>
                    </div>
                  </div>
                  <div class="d-flex align-items-start gap-2 border-top mt-2 pt-2">
                    <span class="h-35 w-35 d-flex-center b-r-50 bg-light-primary flex-shrink-0"><i class="ti ti-steering-wheel" aria-hidden="true"></i></span>
                    <div class="text-break">
                      <small class="d-block text-secondary">راننده</small>
                      <strong class="d-block text-dark f-s-13">{{ driverName(selected) }}</strong>
                      <small v-if="selected.driver_phone" class="d-block text-secondary"><bdi dir="ltr">{{ selected.driver_phone }}</bdi></small>
                    </div>
                  </div>
                </section>
                <section class="border rounded-3 p-3" aria-label="فاکتور و پیش‌فاکتور">
                  <h3 class="text-dark f-s-13 f-w-600 mb-3"><i class="ti ti-file-invoice me-1" aria-hidden="true"></i> فاکتور و پیش‌فاکتور</h3>
                  <div class="d-flex flex-wrap gap-2 mb-2">
                    <button type="button" class="btn btn-sm btn-outline-primary" :disabled="proformaBusy" @click="viewProforma">
                      <span v-if="proformaBusy" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                      <i v-else class="ti ti-file-text me-1" aria-hidden="true"></i>
                      مشاهده پیش‌فاکتور
                    </button>
                  </div>
                  <div v-if="invoicesLoading" class="text-secondary f-s-12"><span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>در حال دریافت فاکتورها…</div>
                  <p v-else-if="invoicesError" class="text-danger f-s-12 mb-2">
                    {{ invoicesError }}
                    <button type="button" class="btn btn-sm btn-link p-0" @click="loadRideInvoices(selected)">تلاش مجدد</button>
                  </p>
                  <template v-else-if="rideInvoices.length">
                    <div v-for="inv in rideInvoices" :key="inv.id" class="border-top pt-2 mt-2">
                      <div class="d-flex justify-content-between align-items-start gap-2 flex-wrap">
                        <div>
                          <strong class="d-block f-s-12" dir="ltr">{{ inv.invoice_number }}</strong>
                          <small class="text-secondary d-block">{{ purposeLabel(inv.purpose) }} · {{ formatDate(inv.issued_at) }}</small>
                          <small class="text-secondary d-block">مبلغ: {{ fareLabel(inv.amount) }}</small>
                        </div>
                        <div class="d-flex gap-1 flex-wrap">
                          <button type="button" class="btn btn-sm btn-outline-primary b-r-22" title="مشاهده / چاپ PDF" @click="openInvoicePdf(inv, false)"><i class="ti ti-printer f-s-14" aria-hidden="true"></i></button>
                          <button type="button" class="btn btn-sm btn-outline-secondary b-r-22" title="دانلود PDF" @click="openInvoicePdf(inv, true)"><i class="ti ti-download f-s-14" aria-hidden="true"></i></button>
                        </div>
                      </div>
                    </div>
                  </template>
                  <p v-else class="text-secondary f-s-12 mb-0">فاکتور رسمی برای این سفر صادر نشده است.</p>
                </section>
              </div>
            </aside>
            </div>

</template>
<script setup>
import { vehicleClassOptions } from '~/utils/vehicleClasses'
const { apiFetch } = useApi()
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRoute, useRouter } from '#app'
import PersianDatePicker from '~/components/common/PersianDatePicker.vue'
import AdminReportPersonSelect from '~/components/admin/ReportPersonSelect.vue'
import RidePreviewMap from '~/components/admin/RidePreviewMap.vue'

definePageMeta({ layout: 'admin', alias: ['/panel/current-rides', '/panel/reports/rides'], key: route => route.path })
const panelRoute = useRoute(), router = useRouter()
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

const items = ref([]); const loading = ref(false); const searchQuery = ref(''); const statusFilter = ref('')
const currentPage = ref(1); const total = ref(0); const totalPages = ref(0)
let searchTimeout = null
let listVersion = 0, detailVersion = 0
const previewPanel = ref(null), selectedId = ref(null), detail = ref(null), detailLoading = ref(false), detailError = ref('')
const selected = computed(() => detail.value || items.value.find(row => row.id===selectedId.value))
const hasMap = computed(() => ['starts','ends','line'].some(key => detail.value?.map?.[key]?.length))
const rideInvoices = ref([]), invoicesLoading = ref(false), invoicesError = ref(''), proformaBusy = ref(false)
let invoiceVersion = 0
const purposeLabels = { deposit: 'بیعانه رزرو سفر', full: 'پرداخت کامل رزرو', ride: 'تسویه کرایه سفر', topup: 'شارژ کیف پول' }
const purposeLabel = value => purposeLabels[value] || value || '—'
const passengerName = r => r.actual_passenger_name || [r.passenger_first,r.passenger_last].filter(Boolean).join(' ') || 'مسافر نامشخص'
const driverName = r => [r.driver_first,r.driver_last].filter(Boolean).join(' ') || 'بدون راننده'
const fareLabel = value => value == null ? '—' : Number(value).toLocaleString('fa-IR')+' ریال'
const vehicleClassLabel = value => vehicleClassOptions.find(option=>option.value===value)?.label || value || '—'
const vehicleName = r => [r.brand_name_fa || r.brand_name, r.model_name_fa || r.model_name].filter(Boolean).join(' ') || '—'
const vehicleColor = r => r.color_fa || r.color || ''
const metric = (value,unit) => value == null ? '—' : Number(value).toLocaleString('fa-IR')+' '+unit
const paymentLabel = value => ({pending:'در انتظار',processing:'در حال پردازش',completed:'پرداخت‌شده',failed:'ناموفق',refunded:'مستردشده'})[value] || '—'
async function selectRide(id, reveal=false){
  if(id && id===selectedId.value && (detailLoading.value || detail.value)){
    if(reveal && window.matchMedia('(max-width: 767px)').matches)previewPanel.value?.scrollIntoView({block:'nearest'})
    return
  }
  const version=++detailVersion
  selectedId.value=id; detail.value=null; detailError.value=''; detailLoading.value=!!id
  ++invoiceVersion; rideInvoices.value=[]; invoicesError.value=''; invoicesLoading.value=false
  if(!id)return
  if(reveal && window.matchMedia('(max-width: 767px)').matches){
    await nextTick()
    previewPanel.value?.scrollIntoView({block:'start'})
  }
  try{
    const res=await apiFetch('/api/rides/'+encodeURIComponent(id)), data=await res.json()
    if(!res.ok)throw new Error(data.error || 'جزئیات سفر دریافت نشد.')
    if(version===detailVersion){ detail.value=data; void loadRideInvoices(data) }
  }catch(e){if(version===detailVersion)detailError.value=e.message}
  finally{if(version===detailVersion)detailLoading.value=false}
}

async function loadRideInvoices(ride) {
  const version = ++invoiceVersion
  rideInvoices.value = []; invoicesError.value = ''
  if (!ride?.id) return
  invoicesLoading.value = true
  try {
    const params = new URLSearchParams({ limit: 50, ride_id: ride.id })
    if (ride.request_id) params.set('request_id', ride.request_id)
    const res = await apiFetch(`/api/admin/invoices?${params}`)
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || 'دریافت فاکتورها انجام نشد.')
    if (version === invoiceVersion) rideInvoices.value = data.invoices || []
  } catch (e) {
    if (version === invoiceVersion) invoicesError.value = e instanceof Error ? e.message : 'دریافت فاکتورها انجام نشد.'
  } finally {
    if (version === invoiceVersion) invoicesLoading.value = false
  }
}

async function openPdf(url, filename, download = false) {
  const preview = download ? null : window.open('', '_blank')
  try {
    const res = await apiFetch(url, {}, 30000)
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data.error || 'تهیه فایل PDF انجام نشد')
    }
    const blob = await res.blob()
    const objectUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
    if (download) {
      const a = document.createElement('a')
      a.href = objectUrl
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
    } else if (preview) {
      preview.location.href = objectUrl
    } else {
      window.open(objectUrl, '_blank', 'noopener')
    }
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60000)
  } catch (e) {
    preview?.close()
    alert(e instanceof Error ? e.message : 'تهیه فایل PDF انجام نشد')
  }
}

function openInvoicePdf(inv, download) {
  return openPdf(`/api/admin/invoices/${inv.id}/pdf`, `invoice-${inv.invoice_number}.pdf`, download)
}

async function viewProforma() {
  if (!selected.value?.id || proformaBusy.value) return
  proformaBusy.value = true
  try {
    await openPdf(`/api/admin/invoices/proforma/ride/${selected.value.id}/pdf`, `proforma-${selected.value.id.slice(0, 8)}.pdf`)
  } finally {
    proformaBusy.value = false
  }
}

function rideType(t) { return {normal:'عادی',intercity:'بین شهری',shared:'اشتراکی',scheduled:'زمانبندی',airport:'فرودگاهی'}[t]||t }
function statusLabel(s) { return {pending:'در انتظار',searching:'در جستجو',accepted:'پذیرفته',arriving:'در حرکت',arrived:'رسیده',in_progress:'در انجام',completed:'تکمیل',cancelled:'لغو',expired:'منقضی'}[s]||s }
function statusBadge(s) { return {pending:'bg-warning',searching:'bg-info',accepted:'bg-primary',arriving:'bg-info',arrived:'bg-success',in_progress:'bg-primary',completed:'bg-success',cancelled:'bg-danger',expired:'bg-secondary'}[s]||'bg-secondary' }
function debounceSearch() { clearTimeout(searchTimeout); searchTimeout = setTimeout(()=>fetchData(1),500) }

function syncUrl(){
  const params = new URLSearchParams()
  if(currentOnly.value) params.set('current','true')
  if(reportMode.value){
    Object.entries(reportFilters.value).forEach(([k,v])=>{if(v?.trim()) params.set(k,v.trim())})
  }
  if(statusFilter.value) params.set('status',statusFilter.value)
  if(searchQuery.value) params.set('search',searchQuery.value)
  if(currentPage.value > 1) params.set('page',currentPage.value.toString())
  router.replace({query:Object.fromEntries(params)},{scroll:false})
}

function initFromUrl(){
  if(panelRoute.query.current) reportMode.value = false
  if(panelRoute.query.status) statusFilter.value = panelRoute.query.status
  if(panelRoute.query.search) searchQuery.value = panelRoute.query.search
  if(panelRoute.query.page) currentPage.value = Number(panelRoute.query.page)
  Object.keys(reportFilters.value).forEach(k=>{
    if(panelRoute.query[k]!==undefined) reportFilters.value[k] = panelRoute.query[k]
  })
}

async function fetchData(page=1) {
  if(page<1) return; loading.value=true; reportError.value=''
  const version=++listVersion
  try {
    const p = new URLSearchParams({page,limit:20})
    if(currentOnly.value) p.append('current','true')
    if(reportMode.value) for(const [key,value] of Object.entries(reportFilters.value)) if(value?.trim()) p.set(key,value.trim())
    if(statusFilter.value) p.append('status',statusFilter.value)
    if(searchQuery.value) p.append('search',searchQuery.value)
    const res = await apiFetch(`/api/rides?${p}`); const data = await res.json()
    if(!res.ok) throw new Error(data.error || 'دریافت گزارش انجام نشد.')
    if(version!==listVersion)return
    reportSummary.value=data.summary||null
    items.value=data.rides||[]; total.value=data.total||0; currentPage.value=data.page||1; totalPages.value=Math.ceil(data.total/20)
    if(!reportMode.value && !items.value.some(row=>row.id===selectedId.value))void selectRide(items.value[0]?.id ?? null)
  } catch(e){if(version===listVersion)reportError.value=e.message} finally{if(version===listVersion)loading.value=false}
  if(version!==listVersion)return
  syncUrl()
}

function initFromUrlAndLoad(){
  initFromUrl()
  fetchData(currentPage.value)
}

onMounted(initFromUrlAndLoad)
onBeforeUnmount(()=>{++detailVersion;++listVersion;++invoiceVersion;clearTimeout(searchTimeout)})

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


</script>

<style scoped>
.report-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,9.5rem),1fr));gap:.6rem}.report-kpi{padding:.8rem;background:#edf6f1;color:#153a30;border-radius:.65rem}.report-kpi strong,.report-kpi meter{display:block}.report-kpi strong{font-size:1.3rem}.report-kpi meter{width:100%;accent-color:#08755d}
.ride-workspace{--ride-ink:#163a30;--ride-muted:#526960;--ride-edge:#d9e6df;--ride-accent:#08755d;display:grid;direction:rtl;grid-template-columns:minmax(0,1fr) minmax(240px,30%);align-items:start;gap:18px}
.ride-list-panel,.ride-preview{min-width:0}.ride-preview{border:1px solid var(--ride-edge);border-radius:20px;background:#fff;padding:14px;scroll-margin-top:80px}
.preview-heading,.ride-row-top,.ride-row-meta{display:flex;align-items:center;justify-content:space-between;gap:8px}
.preview-heading{justify-content:flex-start;margin-bottom:12px;color:var(--ride-ink)}.preview-heading small{color:var(--ride-muted)}.preview-heading h2{font-size:1rem;margin:2px 0 0}.preview-symbol{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:#e8f4ee;color:var(--ride-accent);font-size:1.3rem}
.preview-stage{aspect-ratio:1/1;overflow:hidden;border-radius:14px;background:#edf5f0}.preview-empty{height:100%;display:grid;align-content:center;justify-items:center;gap:8px;text-align:center;padding:12px;color:var(--ride-muted)}.preview-empty i{font-size:2rem;color:var(--ride-accent)}.preview-empty p{margin:0}
.ride-list{display:grid;gap:10px}.ride-row{width:100%;border:1px solid var(--ride-edge);border-inline-start:4px solid transparent;background:#fff;border-radius:14px;text-align:right;padding:12px 14px;color:var(--ride-ink);font:inherit;cursor:pointer}.ride-row:hover{background:#f8fbf9}.ride-row[aria-pressed=true]{border-color:#9bc9b8;border-inline-start-color:var(--ride-accent);background:#eff8f3}.ride-row:focus-visible{outline:2px solid var(--ride-accent);outline-offset:2px}
.ride-person{font-weight:700}.ride-person i{color:var(--ride-accent);margin-inline-end:5px}.ride-stops{display:grid;gap:5px;padding:10px 0}.ride-stop{display:flex;align-items:baseline;gap:8px;overflow-wrap:anywhere}.ride-stop i{width:8px;height:8px;flex:none;border-radius:50%;background:var(--ride-accent)}.ride-stop .end-dot{background:#a45227}.ride-row-meta{flex-wrap:wrap;border-top:1px solid var(--ride-edge);padding-top:8px;color:var(--ride-muted);font-size:.78rem}.ride-row-meta strong{color:var(--ride-ink)}
@media(max-width:767px){.ride-workspace{grid-template-columns:minmax(0,1fr);gap:12px}.preview-stage{width:min(100%,290px);margin-inline:auto}}
</style>
