<template>
  <div>
    <div class="row mb-3">
      <div class="col-12">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <h4 class="f-w-600 text-dark">فاکتورهای رسمی مشتریان</h4>
            <p class="text-secondary mb-0">مشاهده، چاپ و ثبت وضعیت ارسال برگ فیزیکی فاکتورها</p>
          </div>
          <div class="d-flex gap-2 flex-wrap">
            <span class="badge bg-warning">در انتظار ارسال: {{ stats.pending || 0 }}</span>
            <span class="badge bg-info">چاپ شده: {{ stats.printed || 0 }}</span>
            <span class="badge bg-primary">ارسال شده: {{ stats.sent || 0 }}</span>
            <span class="badge bg-success">تحویل شده: {{ stats.delivered || 0 }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="row mb-3">
      <div class="col-md-5">
        <input v-model="searchQuery" class="form-control" type="search" placeholder="جستجوی شماره فاکتور، نام، تلفن، شناسه ملی، کد رهگیری..." @input="debounceSearch" />
      </div>
      <div class="col-md-3">
        <select v-model="statusFilter" class="form-select" @change="fetchData(1)">
          <option value="">همه وضعیت‌ها</option>
          <option value="pending">در انتظار چاپ/ارسال</option>
          <option value="printed">چاپ شده</option>
          <option value="sent">ارسال شده</option>
          <option value="delivered">تحویل شده</option>
          <option value="not_requested">بدون درخواست ارسال</option>
        </select>
      </div>
      <div class="col-md-4 text-md-end">
        <span class="badge bg-primary f-s-14">کل: {{ total }}</span>
      </div>
    </div>

    <div class="row">
      <div class="col-12">
        <div class="card">
          <div class="card-body">
            <p v-if="error" class="alert alert-danger">{{ error }}</p>
            <div v-if="loading" class="text-center py-5"><div class="spinner-border text-primary"></div></div>
            <div v-else-if="!invoices.length" class="text-center py-5"><p class="text-secondary mb-0">فاکتوری یافت نشد</p></div>
            <div v-else class="table-responsive">
              <table class="table align-middle">
                <thead>
                  <tr>
                    <th>شماره فاکتور</th>
                    <th>خریدار</th>
                    <th>مبلغ (تومان)</th>
                    <th>بابت</th>
                    <th>تاریخ صدور</th>
                    <th>وضعیت ارسال کاغذی</th>
                    <th>عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="inv in invoices" :key="inv.id">
                    <td dir="ltr" class="f-w-600">{{ inv.invoice_number }}</td>
                    <td>
                      <div class="f-w-500">{{ inv.buyer_name || '—' }}</div>
                      <div class="f-s-12 text-secondary">
                        <span v-if="inv.buyer_type === 'legal'" class="badge bg-light-primary me-1">حقوقی</span>
                        <span v-else class="badge bg-light-secondary me-1">حقیقی</span>
                        <span dir="ltr">{{ inv.buyer_phone || '' }}</span>
                      </div>
                    </td>
                    <td class="text-nowrap f-w-600">{{ formatToman(inv.amount) }}</td>
                    <td>{{ purposeLabel(inv.purpose) }}</td>
                    <td class="text-nowrap f-s-13">{{ formatDate(inv.issued_at) }}</td>
                    <td>
                      <span :class="mailBadge(inv.mail_status)" class="badge">{{ mailLabel(inv.mail_status) }}</span>
                      <div v-if="inv.mail_tracking_code" class="f-s-12 text-secondary mt-1" dir="ltr">{{ inv.mail_tracking_code }}</div>
                    </td>
                    <td>
                      <div class="d-flex gap-1 flex-wrap">
                        <button class="btn btn-sm btn-outline-info b-r-22" title="مشاهده جزئیات و ویرایش ارسال" @click="openInvoice(inv)"><i class="ti ti-eye f-s-14"></i></button>
                        <button class="btn btn-sm btn-outline-primary b-r-22" title="چاپ / نمایش PDF" @click="printInvoice(inv, false)"><i class="ti ti-printer f-s-14"></i></button>
                        <button class="btn btn-sm btn-outline-secondary b-r-22" title="دانلود PDF" @click="printInvoice(inv, true)"><i class="ti ti-download f-s-14"></i></button>
                        <button class="btn btn-sm btn-outline-warning b-r-22" title="ثبت ارسال فیزیکی" @click="openInvoice(inv)"><i class="ti ti-mail f-s-14"></i></button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-if="totalPages > 1" class="d-flex justify-content-between align-items-center mt-3">
              <span class="text-secondary f-s-13">صفحه {{ currentPage }} از {{ totalPages }}</span>
              <ul class="pagination mb-0">
                <li class="page-item" :class="{disabled:currentPage===1}"><a class="page-link" href="#" @click.prevent="fetchData(currentPage-1)">قبلی</a></li>
                <li v-for="p in visiblePages" :key="p" class="page-item" :class="{active:p===currentPage}"><a class="page-link" href="#" @click.prevent="fetchData(p)">{{ p }}</a></li>
                <li class="page-item" :class="{disabled:currentPage===totalPages}"><a class="page-link" href="#" @click.prevent="fetchData(currentPage+1)">بعدی</a></li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="modal fade" id="invoiceModal" tabindex="-1" ref="modalRef">
      <div class="modal-dialog modal-lg">
        <div class="modal-content" v-if="selected">
          <div class="modal-header">
            <h5 class="modal-title">فاکتور <span dir="ltr">{{ selected.invoice_number }}</span></h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div class="row g-3 mb-3">
              <div class="col-md-4"><strong>خریدار:</strong> {{ selected.buyer_name || '—' }}</div>
              <div class="col-md-4"><strong>نوع مشتری:</strong> {{ selected.buyer_type === 'legal' ? 'حقوقی / سازمانی' : 'حقیقی' }}</div>
              <div class="col-md-4"><strong>تلفن:</strong> <span dir="ltr">{{ selected.buyer_phone || '—' }}</span></div>
              <div class="col-md-4"><strong>شناسه ملی / کد ملی:</strong> <span dir="ltr">{{ selected.buyer_national_id || '—' }}</span></div>
              <div class="col-md-4"><strong>کد اقتصادی:</strong> <span dir="ltr">{{ selected.buyer_economic_code || '—' }}</span></div>
              <div class="col-md-4"><strong>شماره ثبت:</strong> <span dir="ltr">{{ selected.buyer_registration_number || '—' }}</span></div>
              <div class="col-md-12"><strong>نشانی خریدار:</strong> {{ selected.buyer_address || '—' }}</div>
              <div class="col-md-4"><strong>مبلغ (ریال):</strong> <span dir="ltr">{{ Number(selected.amount).toLocaleString('en-US') }}</span></div>
              <div class="col-md-4"><strong>روش پرداخت:</strong> {{ selected.payment_method || '—' }}</div>
              <div class="col-md-4"><strong>کد پیگیری پرداخت:</strong> <span dir="ltr">{{ selected.payment_reference || '—' }}</span></div>
              <div class="col-md-12"><strong>شرح خدمات:</strong> {{ selected.description || '—' }}</div>
              <div class="col-md-6"><strong>شناسه مالیاتی فروشنده:</strong> <span dir="ltr">{{ selected.seller_tax_id || 'ثبت نشده' }}</span></div>
              <div class="col-md-6"><strong>کارت سامان:</strong> <span dir="ltr">{{ selected.saman_card_number || 'ثبت نشده' }}</span></div>
            </div>

            <hr />
            <h6 class="f-w-600 mb-3">ارسال برگ فیزیکی فاکتور</h6>
            <p v-if="formError" class="alert alert-danger py-2">{{ formError }}</p>
            <div class="row g-3">
              <div class="col-md-6">
                <div class="form-check form-switch mt-2">
                  <input id="mailRequested" v-model="mailForm.mail_requested" class="form-check-input" type="checkbox" />
                  <label class="form-check-label" for="mailRequested">ارسال برگ فیزیکی درخواست شده است</label>
                </div>
              </div>
              <div class="col-md-6">
                <label class="form-label">وضعیت ارسال</label>
                <select v-model="mailForm.mail_status" class="form-select" :disabled="!mailForm.mail_requested">
                  <option value="pending">در انتظار چاپ / ارسال</option>
                  <option value="printed">چاپ شده</option>
                  <option value="sent">ارسال شده</option>
                  <option value="delivered">تحویل شده</option>
                </select>
              </div>
              <div class="col-md-6">
                <label class="form-label">گیرنده</label>
                <input v-model="mailForm.mail_recipient" class="form-control" maxlength="200" />
              </div>
              <div class="col-md-6">
                <label class="form-label">کد رهگیری پستی</label>
                <input v-model="mailForm.mail_tracking_code" class="form-control" dir="ltr" maxlength="100" />
              </div>
              <div class="col-12">
                <label class="form-label">نشانی پستی گیرنده</label>
                <textarea v-model="mailForm.mail_address" class="form-control" rows="2" maxlength="500"></textarea>
              </div>
              <div class="col-12">
                <label class="form-label">یادداشت</label>
                <textarea v-model="mailForm.mail_note" class="form-control" rows="2" maxlength="1000"></textarea>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">بستن</button>
            <button type="button" class="btn btn-outline-primary" @click="printInvoice(selected, false)"><i class="ti ti-printer me-1"></i>چاپ فاکتور</button>
            <button type="button" class="btn btn-primary" :disabled="saving" @click="saveMailing">
              <span v-if="saving" class="spinner-border spinner-border-sm me-2"></span>ذخیره وضعیت ارسال
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'admin' })
useHead({ title: 'پویش تاکسی | فاکتورهای رسمی' })

const { apiFetch, errorMessage } = useApi()
const invoices = ref([])
const loading = ref(false)
const error = ref('')
const searchQuery = ref('')
const statusFilter = ref('')
const currentPage = ref(1)
const total = ref(0)
const totalPages = ref(1)
const stats = ref({})
const modalRef = ref(null)
const selected = ref(null)
const saving = ref(false)
const formError = ref('')
const mailForm = ref({ mail_requested: false, mail_status: 'pending', mail_recipient: '', mail_address: '', mail_tracking_code: '', mail_note: '' })
let bsModal = null
let searchTimeout = null

const visiblePages = computed(() => {
  const pages = []
  const start = Math.max(1, currentPage.value - 2)
  const end = Math.min(totalPages.value, start + 4)
  for (let i = start; i <= end; i++) pages.push(i)
  return pages
})

const purposeLabels = { deposit: 'بیعانه رزرو سفر', full: 'پرداخت کامل رزرو', ride: 'تسویه کرایه سفر', topup: 'شارژ کیف پول' }
const mailLabels = { not_requested: 'بدون درخواست', pending: 'در انتظار ارسال', printed: 'چاپ شده', sent: 'ارسال شده', delivered: 'تحویل شده' }
function purposeLabel(value) { return purposeLabels[value] || value || '—' }
function mailLabel(value) { return mailLabels[value] || value }
function mailBadge(value) {
  return { not_requested: 'bg-light-secondary', pending: 'bg-warning', printed: 'bg-info', sent: 'bg-primary', delivered: 'bg-success' }[value] || 'bg-secondary'
}
function formatDate(value) { return value ? new Date(value).toLocaleString('fa-IR', { timeZone: 'Asia/Tehran', dateStyle: 'medium', timeStyle: 'short' }) : '—' }
function formatToman(value) { return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(Number(value || 0) / 10) }
function debounceSearch() { clearTimeout(searchTimeout); searchTimeout = setTimeout(() => fetchData(1), 500) }

async function fetchData(page = 1) {
  if (page < 1) return
  loading.value = true
  error.value = ''
  try {
    const params = new URLSearchParams({ page, limit: 20 })
    if (searchQuery.value.trim()) params.append('q', searchQuery.value.trim())
    if (statusFilter.value) params.append('status', statusFilter.value)
    const res = await apiFetch(`/api/admin/invoices?${params}`)
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'دریافت فاکتورها انجام نشد')
    invoices.value = data.invoices || []
    total.value = data.total || 0
    currentPage.value = data.page || 1
    totalPages.value = Math.max(1, Math.ceil(total.value / (data.limit || 20)))
    stats.value = data.stats || {}
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'دریافت فاکتورها انجام نشد'
  } finally {
    loading.value = false
  }
}

function openInvoice(inv) {
  selected.value = inv
  formError.value = ''
  mailForm.value = {
    mail_requested: inv.mail_requested === true,
    mail_status: inv.mail_status === 'not_requested' ? 'pending' : (inv.mail_status || 'pending'),
    mail_recipient: inv.mail_recipient || inv.buyer_name || '',
    mail_address: inv.mail_address || inv.buyer_address || '',
    mail_tracking_code: inv.mail_tracking_code || '',
    mail_note: inv.mail_note || ''
  }
  if (!bsModal) bsModal = new bootstrap.Modal(modalRef.value)
  bsModal.show()
}

async function saveMailing() {
  if (!selected.value) return
  if (mailForm.value.mail_requested && !mailForm.value.mail_address.trim()) {
    formError.value = 'نشانی پستی گیرنده را وارد کنید.'
    return
  }
  saving.value = true
  formError.value = ''
  try {
    const res = await apiFetch(`/api/admin/invoices/${selected.value.id}/mailing`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mail_requested: mailForm.value.mail_requested,
        mail_status: mailForm.value.mail_requested ? mailForm.value.mail_status : 'not_requested',
        mail_recipient: mailForm.value.mail_recipient.trim() || null,
        mail_address: mailForm.value.mail_address.trim() || null,
        mail_tracking_code: mailForm.value.mail_tracking_code.trim() || null,
        mail_note: mailForm.value.mail_note.trim() || null
      })
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || 'ذخیره وضعیت ارسال انجام نشد')
    selected.value = data.invoice
    bsModal?.hide()
    fetchData(currentPage.value)
  } catch (e) {
    formError.value = e instanceof Error ? e.message : 'ذخیره وضعیت ارسال انجام نشد'
  } finally {
    saving.value = false
  }
}

async function printInvoice(inv, download) {
  if (!inv) return
  const preview = download ? null : window.open('', '_blank')
  try {
    const res = await apiFetch(`/api/admin/invoices/${inv.id}/pdf`, {}, 30000)
    if (!res.ok) {
      // 401 = not authenticated as admin; redirect to login
      if (res.status === 401) {
        clearAdminSession(localStorage)
        window.location.href = '/login'
        return
      }
      const data = await res.json().catch(() => ({}))
      throw new Error(data.error || 'تهیه فایل PDF انجام نشد')
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
    if (download) {
      const a = document.createElement('a')
      a.href = url
      a.download = `invoice-${inv.invoice_number}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
    } else if (preview) {
      preview.location.href = url
    } else {
      window.open(url, '_blank', 'noopener')
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (e) {
    preview?.close()
    alert(e instanceof Error ? e.message : errorMessage(e))
  }
}

onMounted(() => fetchData(1))
</script>
