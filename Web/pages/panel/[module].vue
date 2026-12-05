<script setup>
definePageMeta({ layout: 'admin', validate: route => ["favorite-locations","wallets","transactions","withdrawals","payment-gateway","revenue-shares","support-tickets","ratings","customer-reviews","feedback-questions","feedback-responses","promotions","user-promotions","packages","cms-banners","cms-pages","cms-translations","settings","app-configs","banks","companies","company-drivers","notifications"].includes(route.params.module) })
const route = useRoute()
const { apiFetch } = useApi()
const base = computed(() => '/api/admin/modules/' + route.params.module)
const data = ref(null), query = ref(''), page = ref(1), busy = ref(false), error = ref('')
const dialog = ref(null), mode = ref(''), current = ref(null), messages = ref([]), form = ref({})
const saving = ref(false), formError = ref('')
const reply = ref('')
const editable = computed(() => data.value?.fields.filter(f => f.editable) || [])
const columns = computed(() => data.value?.fields.slice(0, 5) || [])
const canDelete = computed(() => ['cms-banners', 'cms-translations'].includes(route.params.module))
const isSupportTickets = computed(() => route.params.module === 'support-tickets')
const isCustomerReviews = computed(() => route.params.module === 'customer-reviews')
const isRatings = computed(() => route.params.module === 'ratings')
let revision = 0
const fmt = new Intl.NumberFormat('fa-IR')
function display(v, f) {
  if (v == null || v === '') return '—'
  if (f.type === 'bool') return v ? 'بله' : 'خیر'
  if (f.type === 'date') return new Date(v).toLocaleString('fa-IR')
  if (f.type === 'money') return fmt.format(Number(v) / 10) + ' تومان'
  if (typeof v === 'object') return Array.isArray(v) ? v.join('، ') : JSON.stringify(v)
  return v
}
function tomanInput(value) {
  const rial = BigInt(value)
  return String(rial / 10n) + (rial % 10n ? '.' + String(rial % 10n) : '')
}
async function request(path, options) {
  const res = await apiFetch(path, options)
  const result = res.status === 204 ? null : await res.json()
  if (!res.ok) throw new Error(result?.error || 'درخواست انجام نشد.')
  return result
}
async function load(next = 1) {
  const id = ++revision
  busy.value = true
  error.value = ''
  try {
    const result = await request(base.value + '?' + new URLSearchParams({ q: query.value.trim(), page: next }))
    if (id === revision) { data.value = result; page.value = next }
  } catch (e) { if (id === revision) error.value = e.message }
  finally { if (id === revision) busy.value = false }
}
watch(base, () => { dialog.value?.close(); data.value = null; query.value = ''; void load() })
onMounted(() => load())
useHead({ title: computed(() => (data.value?.title || 'مدیریت') + ' | پویش تاکسی') })

const statusConfig = {
  open: { label: 'باز', class: 'status-open', icon: 'iconoir-mail' },
  waiting_user: { label: 'در انتظار کاربر', class: 'status-waiting', icon: 'iconoir-clock' },
  waiting_staff: { label: 'در انتظار پشتیبانی', class: 'status-waiting', icon: 'iconoir-user-check' },
  resolved: { label: 'حل شده', class: 'status-resolved', icon: 'iconoir-check-circle' },
  closed: { label: 'بسته', class: 'status-closed', icon: 'iconoir-lock' }
}
const priorityConfig = {
  low: { label: 'کم', class: 'priority-low', icon: 'iconoir-arrow-down' },
  medium: { label: 'متوسط', class: 'priority-medium', icon: 'iconoir-minus-circle' },
  high: { label: 'بالا', class: 'priority-high', icon: 'iconoir-arrow-up' },
  urgent: { label: 'فوری', class: 'priority-urgent', icon: 'iconoir-alert-triangle' }
}
function getStatusConfig(status) { return statusConfig[status] || { label: status, class: '', icon: 'iconoir-help' } }
function getPriorityConfig(priority) { return priorityConfig[priority] || { label: priority, class: '', icon: 'iconoir-help' } }
function formatDate(dateStr) { return new Date(dateStr).toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }) }
function formatShortDate(dateStr) { return new Date(dateStr).toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }) }

// Customer Reviews helpers
function getScoreClass(score) {
  if (score >= 4) return 'score-excellent'
  if (score >= 3) return 'score-good'
  return 'score-poor'
}
function renderStars(score) {
  return '★'.repeat(score) + '☆'.repeat(5 - score)
}
function formatTag(tag) {
  const tagLabels = {
    'clean_car': 'خودرو تمیز',
    'polite': 'مؤدب',
    'good_driving': 'رانندگی خوب',
    'on_time': 'به موقع',
    'safe_driving': 'رانندگی ایمن',
    'helpful': 'مکمّل',
    'friendly': 'دوستانه',
    'professional': 'حرفه‌ای'
  }
  return tagLabels[tag] || tag
}

function formatIranianPlate(plate) {
  if (!plate) return '—'
  const clean = plate.replace(/[^\d۰-۹٠-٩a-zA-Z\-]/g, '').toUpperCase()
  // Format: ایران 11 - 365ج-11
  const match = clean.match(/^(?:ایران)?\s*(\d{2})\s*[-]?\s*(\d{3})([؀-ۿa-zA-Z])\s*[-]?\s*(\d{2})$/)
  if (match) {
    return `ایران ${match[1]} - ${match[2]}${match[3]}-${match[4]}`
  }
  // Fallback: try to format common patterns
  const simple = clean.match(/^(\d{2})(\d{3})([؀-ۿa-zA-Z])(\d{2})$/)
  if (simple) {
    return `ایران ${simple[1]} - ${simple[2]}${simple[3]}-${simple[4]}`
  }
  return plate
}

// Ratings helpers
function getTargetLabel(target) {
  const labels = { driver: 'راننده', passenger: 'مسافر', ride: 'سفر' }
  return labels[target] || target
}
function getTargetIcon(target) {
  const icons = { driver: 'iconoir-user-check', passenger: 'iconoir-user', ride: 'iconoir-pin-alt' }
  return icons[target] || 'iconoir-help'
}
function getTargetClass(target) {
  return `target-${target}`
}

async function open(action, row) {
  mode.value = action
  formError.value = ''
  current.value = row || null
  messages.value = []
  reply.value = ''
  form.value = Object.fromEntries(editable.value.map(f => {
    const value = row?.[f.name]
    return [f.name, f.type === 'bool' ? (value ?? !['is_published','force_update'].includes(f.name)) : f.type === 'money' && value != null ? tomanInput(value) : String(value ?? (f.type === 'int' ? '0' : ''))]
  }))
  if (!dialog.value.open) dialog.value.showModal()
  if (action === 'view') {
    const path = base.value + '/' + row.id
    try {
      const result = await request(path)
      if (dialog.value.open && mode.value === 'view' && current.value?.id === row.id) {
        current.value = result.item; messages.value = result.messages || []
      }
    } catch (e) { formError.value = e.message }
  }
}
async function sendReply() {
  if (saving.value || !current.value || !reply.value.trim()) return
  saving.value = true
  formError.value = ''
  const row = current.value
  try {
    await request(base.value + '/' + row.id + '/reply', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: reply.value })
    })
    await open('view', row)
    await load(page.value)
  } catch (e) { formError.value = e.message }
  finally { saving.value = false }
}
async function submit() {
  saving.value = true
  formError.value = ''
  try {
    if (mode.value === 'delete') await request(base.value + '/' + current.value.id, { method: 'DELETE' })
    else await request(base.value + (current.value ? '/' + current.value.id : ''), {
      method: current.value ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form.value)
    })
    dialog.value.close()
    await load()
  } catch (e) { formError.value = e.message }
  finally { saving.value = false }
}
function closeDialog() {
  dialog.value.close()
  mode.value = ''
  current.value = null
  messages.value = []
  reply.value = ''
}
</script>

<template>
  <section class="operations" dir="rtl">
    <header class="operations-head">
      <div><small>{{ data?.group || 'پنل مدیریت' }}</small><h1>{{ data?.title || 'مدیریت رکوردها' }}</h1></div>
      <button v-if="editable.length" class="btn btn-primary" @click="open('edit')">افزودن رکورد</button>
    </header>
    <div class="card p-3">
      <form class="d-flex gap-2 mb-3" role="search" @submit.prevent="load()">
        <input v-model="query" type="search" maxlength="120" autocomplete="off" name="operation-list-search" aria-label="جستجوی رکوردها" placeholder="جستجو در رکوردها…" class="form-control" />
        <button class="btn btn-outline-primary" :disabled="busy">جستجو</button>
      </form>
      <p v-if="busy" role="status">در حال دریافت اطلاعات…</p>
      <div v-else-if="error" class="alert alert-danger" role="alert">{{ error }} <button class="btn btn-sm btn-outline-danger" @click="load(page)">تلاش مجدد</button></div>
      <p v-else-if="!data?.items.length" class="text-secondary">رکوردی یافت نشد.</p>
      <div v-else class="table-responsive">
        <table class="table align-middle">
          <thead><tr><th v-for="f in columns" :key="f.name" scope="col">{{ f.label }}</th><th scope="col">عملیات</th></tr></thead>
          <tbody><tr v-for="row in data.items" :key="row.id">
            <td v-for="f in columns" :key="f.name"><span class="cell">{{ display(row[f.name], f) }}</span></td>
            <td class="text-nowrap">
              <button class="btn btn-sm btn-outline-primary" @click="open('view', row)">جزئیات</button>
              <button v-if="editable.length" class="btn btn-sm btn-light mx-1" @click="open('edit', row)">ویرایش</button>
            </td>
          </tr></tbody>
        </table>
        <footer class="d-flex align-items-center gap-2">
          <button class="btn btn-sm btn-light" :disabled="page <= 1" @click="load(page - 1)">قبلی</button>
          <span>صفحه {{ fmt.format(page) }} · {{ fmt.format(data.total) }} رکورد</span>
          <button class="btn btn-sm btn-light" :disabled="page * 20 >= data.total" @click="load(page + 1)">بعدی</button>
        </footer>
      </div>
    </div>

    <dialog ref="dialog" class="record-dialog" :class="{ 'support-ticket-dialog': isSupportTickets }" aria-labelledby="record-title" @cancel="saving && $event.preventDefault()">
      <header class="dialog-header">
        <h2 id="record-title">{{ mode === 'view' ? 'جزئیات تیکت' : mode === 'delete' ? 'حذف تیکت' : current ? 'ویرایش تیکت' : 'افزودن تیکت' }}</h2>
        <button class="dialog-close" @click="closeDialog" :disabled="saving" aria-label="بستن">
          <i class="iconoir-x"></i>
        </button>
      </header>

      <p v-if="formError" class="alert alert-danger" role="alert">{{ formError }}</p>

      <template v-if="mode === 'view' && current">
        <!-- Support Ticket Specific View -->
        <div v-if="isSupportTickets" class="support-ticket-view">
          <!-- Header Card -->
          <div class="ticket-header-card">
            <div class="ticket-meta-row">
              <div class="ticket-id">
                <span class="label">شناسه تیکت</span>
                <span class="value" dir="ltr">{{ current.id }}</span>
              </div>
              <div class="ticket-status">
                <span :class="['status-badge', getStatusConfig(current.status).class]">
                  <i :class="getStatusConfig(current.status).icon"></i>
                  {{ getStatusConfig(current.status).label }}
                </span>
              </div>
              <div class="ticket-priority">
                <span :class="['priority-badge', getPriorityConfig(current.priority).class]">
                  <i :class="getPriorityConfig(current.priority).icon"></i>
                  {{ getPriorityConfig(current.priority).label }}
                </span>
              </div>
            </div>

            <div class="ticket-subject">
              <i class="iconoir-file-text"></i>
              <h3>{{ current.subject }}</h3>
            </div>
          </div>

          <!-- Conversation Thread - MOVED TO TOP -->
          <section class="conversation-section" v-if="messages.length">
            <div class="section-header">
              <i class="iconoir-chat-bubble"></i>
              <h3>گفت‌وگوی تیکت</h3>
              <span class="message-count">{{ messages.length }} پیام</span>
            </div>
            <div class="conversation-thread">
              <article v-for="(msg, i) in messages" :key="i" class="message" :class="{ 'message-staff': msg.sender_id !== current.user_id }">
                <div class="message-avatar">
                  <i :class="msg.sender_id === current.user_id ? 'iconoir-user' : 'iconoir-user-check'"></i>
                </div>
                <div class="message-content">
                  <div class="message-header">
                    <span class="message-sender">{{ msg.sender_id === current.user_id ? 'مسافر' : 'پشتیبانی' }}</span>
                    <span class="message-time">{{ formatShortDate(msg.created_at) }}</span>
                  </div>
                  <div class="message-text">{{ msg.message }}</div>
                </div>
              </article>
            </div>
          </section>

          <!-- Reply Form -->
          <form v-if="!['closed', 'resolved'].includes(current.status)" @submit.prevent="sendReply" class="reply-form">
            <div class="section-header">
              <i class="iconoir-reply"></i>
              <h3>ارسال پاسخ</h3>
            </div>
            <div class="reply-input-wrapper">
              <textarea
                v-model="reply"
                required
                maxlength="5000"
                class="form-control reply-textarea"
                rows="4"
                placeholder="پاسخ خود را بنویسید..."
                aria-label="متن پاسخ"
              ></textarea>
              <div class="reply-footer">
                <span class="char-count">{{ reply.length }}/5000</span>
                <button type="submit" class="btn btn-primary" :disabled="saving || !reply.trim()">
                  <i v-if="saving" class="iconoir-loader spinner"></i>
                  <i v-else class="iconoir-send"></i>
                  {{ saving ? 'در حال ارسال...' : 'ارسال پاسخ' }}
                </button>
              </div>
            </div>
          </form>

          <div v-else class="ticket-closed-notice">
            <i class="iconoir-lock"></i>
            <p>این تیکت {{ current.status === 'resolved' ? 'حل شده' : 'بسته' }} است و امکان ارسال پاسخ وجود ندارد.</p>
          </div>

          <!-- Ticket Details - MOVED TO BOTTOM -->
          <div class="ticket-details-section">
            <div class="section-header">
              <i class="iconoir-info"></i>
              <h3>جزئیات تیکت و سفر</h3>
            </div>
            <div class="ticket-info-grid">
              <!-- Passenger Info -->
              <div class="info-item info-passenger">
                <div class="info-avatar">
                  <i class="iconoir-user"></i>
                </div>
                <div>
                  <span class="info-label">مسافر</span>
                  <div class="info-value-group">
                    <span class="info-value-name">{{ current.passenger_first_name || '' }} {{ current.passenger_last_name || '' }}</span>
                    <span class="info-value-phone" dir="ltr">{{ current.passenger_phone || '—' }}</span>
                  </div>
                </div>
              </div>

              <!-- Driver Info -->
              <div class="info-item info-driver" v-if="current.driver_first_name || current.driver_last_name || current.driver_phone">
                <div class="info-avatar">
                  <i class="iconoir-user-check"></i>
                </div>
                <div>
                  <span class="info-label">راننده</span>
                  <div class="info-value-group">
                    <span class="info-value-name">{{ current.driver_first_name || '' }} {{ current.driver_last_name || '' }}</span>
                    <span class="info-value-phone" dir="ltr">{{ current.driver_phone || '—' }}</span>
                  </div>
                </div>
              </div>

              <!-- Ride Details -->
              <div class="info-item info-ride" v-if="current.pickup_address || current.dropoff_address">
                <div class="info-avatar">
                  <i class="iconoir-map-pin"></i>
                </div>
                <div>
                  <span class="info-label">مبدا و مقصد</span>
                  <div class="info-value-group ride-route">
                    <div class="route-point route-origin">
                      <i class="iconoir-navigation"></i>
                      <span>{{ current.pickup_address || '—' }}</span>
                    </div>
                    <div class="route-point route-destination">
                      <i class="iconoir-flag"></i>
                      <span>{{ current.dropoff_address || '—' }}</span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Car Info -->
              <div class="info-item info-car" v-if="current.car_brand || current.car_model || current.license_plate">
                <div class="info-avatar">
                  <i class="iconoir-car"></i>
                </div>
                <div>
                  <span class="info-label">خودرو</span>
                  <div class="info-value-group">
                    <span class="info-value-name">{{ current.car_brand || '' }} {{ current.car_model || '' }}</span>
                    <div class="car-plate-wrapper" v-if="current.license_plate">
                      <span class="plate-label">پلاک</span>
                      <span class="info-value-phone plate-formatted" dir="ltr">{{ formatIranianPlate(current.license_plate) }}</span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Ticket Meta -->
     
          
              <div class="info-item">
                <div class="info-avatar">
                  <i class="iconoir-calendar"></i>
                </div>
                <div><span class="info-label">ایجاد شده</span><span class="info-value">{{ formatDate(current.created_at) }}</span></div>
              </div>
              <div class="info-item">
                <div class="info-avatar">
                  <i class="iconoir-clock"></i>
                </div>
                <div><span class="info-label">آخرین بروزرسانی</span><span class="info-value">{{ formatDate(current.updated_at) }}</span></div>
              </div>

              <!-- Ride Date/Time -->
              <div class="info-item info-ride-time" v-if="current.ride_created_at || current.started_at || current.completed_at">
                <div class="info-avatar">
                  <i class="iconoir-clock"></i>
                </div>
                <div>
                  <span class="info-label">زمان سفر</span>
                  <div class="info-value-group">
                    <span v-if="current.started_at" class="info-value-name">شروع: {{ formatShortDate(current.started_at) }}</span>
                    <span v-if="current.completed_at" class="info-value-phone">پایان: {{ formatShortDate(current.completed_at) }}</span>
                    <span v-if="!current.started_at && current.ride_created_at" class="info-value-name">درخواست: {{ formatShortDate(current.ride_created_at) }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="dialog-actions">
            <button v-if="canDelete" class="btn btn-outline-danger" @click="mode = 'delete'">
              <i class="iconoir-trash"></i> حذف تیکت
            </button>
            <button class="btn btn-secondary" @click="closeDialog">بستن</button>
          </div>
        </div>

        <!-- Customer Reviews Specific View -->
        <div v-if="isCustomerReviews" class="customer-review-view">
          <!-- Header Card -->
          <div class="review-header-card">
            <div class="review-meta-row">
              <div class="review-id">
                <span class="label">شناسه نظر</span>
                <span class="value" dir="ltr">{{ current.id }}</span>
              </div>
              <div class="review-score">
                <span class="score-badge" :class="getScoreClass(current.score)">
                  <span class="stars">{{ renderStars(current.score) }}</span>
                  <span class="score-value">{{ current.score }}/5</span>
                </span>
              </div>
            </div>

            <div class="review-comment">
              <p v-if="current.comment">{{ current.comment }}</p>
              <p v-else class="empty-comment">متن نظری وجود ندارد</p>
            </div>

            <div class="review-tags" v-if="current.tags && current.tags.length">
              <span class="tag-label">برچسب‌ها:</span>
              <span class="tag" v-for="tag in current.tags" :key="tag">{{ formatTag(tag) }}</span>
            </div>
          </div>

          <!-- Main Info Grid -->
          <div class="review-info-grid">
            <!-- Passenger Info -->
            <div class="info-item info-passenger">
              <div class="info-avatar" v-if="current.passenger_avatar">
                <img :src="current.passenger_avatar" :alt="current.passenger_first_name" />
              </div>
              <div class="info-avatar" v-else>
                <i class="iconoir-user"></i>
              </div>
              <div>
                <span class="info-label">مسافر</span>
                <div class="info-value-group">
                  <span class="info-value-name">{{ current.passenger_first_name || '' }} {{ current.passenger_last_name || '' }}</span>
                  <span class="info-value-phone" dir="ltr">{{ current.passenger_phone || '—' }}</span>
                </div>
              </div>
            </div>

            <!-- Driver Info -->
            <div class="info-item info-driver" v-if="current.driver_first_name || current.driver_last_name || current.driver_phone">
              <div class="info-avatar">
                <i class="iconoir-user-check"></i>
              </div>
              <div>
                <span class="info-label">راننده</span>
                <div class="info-value-group">
                  <span class="info-value-name">{{ current.driver_first_name || '' }} {{ current.driver_last_name || '' }}</span>
                  <span class="info-value-phone" dir="ltr">{{ current.driver_phone || '—' }}</span>
                </div>
              </div>
            </div>

            <!-- Ride Details -->
            <div class="info-item info-ride" v-if="current.pickup_address || current.dropoff_address">
              <div class="info-avatar">
                <i class="iconoir-map-pin"></i>
              </div>
              <div>
                <span class="info-label">مبدا و مقصد</span>
                <div class="info-value-group ride-route">
                  <div class="route-point route-origin">
                    <i class="iconoir-navigation"></i>
                    <span>{{ current.pickup_address || '—' }}</span>
                  </div>
                  <div class="route-point route-destination">
                    <i class="iconoir-flag"></i>
                    <span>{{ current.dropoff_address || '—' }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Car Info -->
            <div class="info-item info-car" v-if="current.car_brand || current.car_model || current.license_plate">
              <div class="info-avatar">
                <i class="iconoir-car"></i>
              </div>
              <div>
                <span class="info-label">خودرو</span>
                <div class="info-value-group">
                  <span class="info-value-name">{{ current.car_brand || '' }} {{ current.car_model || '' }}</span>
                  <div class="car-plate-wrapper" v-if="current.license_plate">
                    <span class="plate-label">پلاک</span>
                    <span class="info-value-phone plate-formatted" dir="ltr">{{ formatIranianPlate(current.license_plate) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Meta -->
            <div class="info-item">
              <div class="info-avatar">
                <i class="iconoir-pin-alt"></i>
              </div>
              <div><span class="info-label">سفر مرتبط</span><span class="info-value" dir="ltr">{{ current.ride_id || '—' }}</span></div>
            </div>
            <div class="info-item">
              <div class="info-avatar">
                <i class="iconoir-calendar"></i>
              </div>
              <div><span class="info-label">تاریخ نظر</span><span class="info-value">{{ formatDate(current.created_at) }}</span></div>
            </div>

            <!-- Ride Date/Time -->
            <div class="info-item info-ride-time" v-if="current.ride_created_at || current.started_at || current.completed_at">
              <div class="info-avatar">
                <i class="iconoir-clock"></i>
              </div>
              <div>
                <span class="info-label">زمان سفر</span>
                <div class="info-value-group">
                  <span v-if="current.started_at" class="info-value-name">شروع: {{ formatShortDate(current.started_at) }}</span>
                  <span v-if="current.completed_at" class="info-value-phone">پایان: {{ formatShortDate(current.completed_at) }}</span>
                  <span v-if="!current.started_at && current.ride_created_at" class="info-value-name">درخواست: {{ formatShortDate(current.ride_created_at) }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="dialog-actions">
            <button class="btn btn-secondary" @click="closeDialog">بستن</button>
          </div>
        </div>

        <!-- Ratings Specific View -->
        <div v-if="isRatings" class="rating-view">
          <!-- Header Card -->
          <div class="rating-header-card">
            <div class="rating-meta-row">
              <div class="rating-id">
                <span class="label">شناسه امتیاز</span>
                <span class="value" dir="ltr">{{ current.id }}</span>
              </div>
              <div class="rating-target">
                <span class="target-badge" :class="getTargetClass(current.target)">
                  <i :class="getTargetIcon(current.target)"></i>
                  {{ getTargetLabel(current.target) }}
                </span>
              </div>
              <div class="rating-score">
                <span class="score-badge" :class="getScoreClass(current.score)">
                  <span class="stars">{{ renderStars(current.score) }}</span>
                  <span class="score-value">{{ current.score }}/5</span>
                </span>
              </div>
            </div>

            <div class="rating-comment" v-if="current.comment">
              <p>{{ current.comment }}</p>
            </div>

            <div class="rating-tags" v-if="current.tags && current.tags.length">
              <span class="tag-label">برچسب‌ها:</span>
              <span class="tag" v-for="tag in current.tags" :key="tag">{{ formatTag(tag) }}</span>
            </div>
          </div>

          <!-- Main Info Grid -->
          <div class="rating-info-grid">
            <!-- Rater (Who rated) -->
            <div class="info-item info-rater">
              <div class="info-avatar" v-if="current.rater_avatar">
                <img :src="current.rater_avatar" :alt="current.rater_first_name" />
              </div>
              <div class="info-avatar" v-else>
                <i class="iconoir-user"></i>
              </div>
              <div>
                <span class="info-label">{{ current.target === 'driver' ? 'مسافر (امتیاز‌دهنده)' : current.target === 'passenger' ? 'راننده (امتیاز‌دهنده)' : 'سیستم' }}</span>
                <div class="info-value-group">
                  <span class="info-value-name">{{ current.rater_first_name || '' }} {{ current.rater_last_name || '' }}</span>
                  <span class="info-value-phone" dir="ltr">{{ current.rater_phone || '—' }}</span>
                </div>
              </div>
            </div>

            <!-- Ratee (Who was rated) -->
            <div class="info-item info-ratee" v-if="current.ratee_first_name || current.ratee_last_name || current.ratee_phone">
              <div class="info-avatar">
                <i :class="current.target === 'driver' ? 'iconoir-user-check' : current.target === 'passenger' ? 'iconoir-user' : 'iconoir-star'"></i>
              </div>
              <div>
                <span class="info-label">{{ current.target === 'driver' ? 'راننده (دریافت‌کننده)' : current.target === 'passenger' ? 'مسافر (دریافت‌کننده)' : 'سفر' }}</span>
                <div class="info-value-group">
                  <span class="info-value-name">{{ current.ratee_first_name || '' }} {{ current.ratee_last_name || '' }}</span>
                  <span class="info-value-phone" dir="ltr">{{ current.ratee_phone || '—' }}</span>
                </div>
              </div>
            </div>

            <!-- Ride Details -->
            <div class="info-item info-ride" v-if="current.pickup_address || current.dropoff_address">
              <div class="info-avatar">
                <i class="iconoir-map-pin"></i>
              </div>
              <div>
                <span class="info-label">مبدا و مقصد</span>
                <div class="info-value-group ride-route">
                  <div class="route-point route-origin">
                    <i class="iconoir-navigation"></i>
                    <span>{{ current.pickup_address || '—' }}</span>
                  </div>
                  <div class="route-point route-destination">
                    <i class="iconoir-flag"></i>
                    <span>{{ current.dropoff_address || '—' }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Car Info -->
            <div class="info-item info-car" v-if="current.car_brand || current.car_model || current.license_plate">
              <div class="info-avatar">
                <i class="iconoir-car"></i>
              </div>
              <div>
                <span class="info-label">خودرو</span>
                <div class="info-value-group">
                  <span class="info-value-name">{{ current.car_brand || '' }} {{ current.car_model || '' }}</span>
                  <div class="car-plate-wrapper" v-if="current.license_plate">
                    <span class="plate-label">پلاک</span>
                    <span class="info-value-phone plate-formatted" dir="ltr">{{ formatIranianPlate(current.license_plate) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Meta -->
            <div class="info-item">
              <i class="iconoir-pin-alt"></i>
              <div><span class="info-label">سفر مرتبط</span><span class="info-value" dir="ltr">{{ current.ride_id || '—' }}</span></div>
            </div>
            <div class="info-item">
              <i class="iconoir-calendar"></i>
              <div><span class="info-label">تاریخ امتیاز</span><span class="info-value">{{ formatDate(current.created_at) }}</span></div>
            </div>

            <!-- Ride Date/Time -->
            <div class="info-item info-ride-time" v-if="current.ride_created_at || current.started_at || current.completed_at">
              <div class="info-avatar">
                <i class="iconoir-clock"></i>
              </div>
              <div>
                <span class="info-label">زمان سفر</span>
                <div class="info-value-group">
                  <span v-if="current.started_at" class="info-value-name">شروع: {{ formatShortDate(current.started_at) }}</span>
                  <span v-if="current.completed_at" class="info-value-phone">پایان: {{ formatShortDate(current.completed_at) }}</span>
                  <span v-if="!current.started_at && current.ride_created_at" class="info-value-name">درخواست: {{ formatShortDate(current.ride_created_at) }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="dialog-actions">
            <button class="btn btn-secondary" @click="closeDialog">بستن</button>
          </div>
        </div>

      
      </template>

      <form v-else @submit.prevent="submit" class="edit-form">
        <p v-if="mode === 'delete'" class="delete-confirm">این تیکت حذف می‌شود. ادامه می‌دهید؟</p>
        <div v-else class="record-fields">
          <label v-for="f in editable" :key="f.name">
            {{ f.label }}{{ f.type === 'money' ? ' (تومان)' : '' }}
            <input v-if="f.type === 'bool'" v-model="form[f.name]" class="form-check-input mx-2" type="checkbox" />
            <select v-else-if="f.type === 'platform'" v-model="form[f.name]" required class="form-select"><option value="" disabled>انتخاب پلتفرم</option><option value="android">اندروید</option><option value="ios">iOS</option><option value="web">وب</option></select>
            <textarea v-else-if="/^(content|description|value)/.test(f.name)" v-model="form[f.name]" class="form-control" rows="4" />
            <input v-else v-model="form[f.name]" class="form-control" :inputmode="['int','money'].includes(f.type) ? 'numeric' : undefined" />
          </label>
        </div>
        <div class="dialog-actions">
          <button class="btn" :class="mode === 'delete' ? 'btn-danger' : 'btn-primary'" :disabled="saving">{{ saving ? 'در حال ذخیره…' : mode === 'delete' ? 'تأیید حذف' : 'ذخیره' }}</button>
          <button class="btn btn-secondary" :disabled="saving" @click="closeDialog">بستن</button>
        </div>
      </form>
    </dialog>
  </section>
</template>

<style scoped>
/* Operations Header */
.operations-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.5rem;
  padding: 1.25rem 1.5rem;
  border-inline-start: 4px solid #157d67;
  background: linear-gradient(135deg, #edf7f4 0%, #e0f0ec 100%);
  color: #173e36;
  border-radius: 1rem;
  box-shadow: 0 2px 8px rgba(21, 125, 103, 0.08);
}
.operations-head h1 { font-size: 1.5rem; margin: 0.25rem 0 0; font-weight: 700; }
.operations-head small { font-size: 0.875rem; opacity: 0.7; }

/* Table */
.operations .cell {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 15rem;
}

/* Base Dialog Styles */
.record-dialog {
  width: min(48rem, calc(100% - 2rem));
  max-height: 90vh;
  overflow: auto;
  border: none;
  border-radius: 1.25rem;
  padding: 0;
  color: #1a2e28;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15), 0 8px 24px rgba(0, 0, 0, 0.1);
  background: white;
}
.record-dialog::backdrop {
  background: rgba(18, 45, 42, 0.6);
  backdrop-filter: blur(4px);
}

/* Dialog Header */
.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid #e8f0ed;
  background: linear-gradient(135deg, #f8fcf9 0%, #f0f7f4 100%);
  border-radius: 1.25rem 1.25rem 0 0;
  position: sticky;
  top: 0;
  z-index: 10;
}
.dialog-header h2 {
  font-size: 1.25rem;
  font-weight: 700;
  margin: 0;
  color: #173e36;
}
.dialog-close {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 0.75rem;
  border: 1px solid #d0e0db;
  background: white;
  color: #4a6b60;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
}
.dialog-close:hover:not(:disabled) {
  background: #fff5f5;
  border-color: #e88;
  color: #c00;
}
.dialog-close:disabled { opacity: 0.5; cursor: not-allowed; }
.dialog-close i { font-size: 1.25rem; }

/* Alerts */
.alert {
  padding: 0.875rem 1rem;
  border-radius: 0.75rem;
  margin: 1rem 1.5rem 0;
  font-size: 0.875rem;
}
.alert-danger { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }

/* Support Ticket Dialog Specific */
.support-ticket-dialog { width: min(56rem, calc(100% - 2rem)); }

/* Ticket Header Card */
.ticket-header-card {
  padding: 1.5rem;
  background: linear-gradient(135deg, #fafbfa 0%, #f0f5f1 100%);
  border-bottom: 1px solid #e8f0ed;
}

.ticket-meta-row {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.25rem;
}

.ticket-id {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.75rem 1rem;
  background: white;
  border: 1px solid #dce8e4;
  border-radius: 0.75rem;
  min-width: 200px;
}
.ticket-id .label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; color: #6a8a80; font-weight: 600; }
.ticket-id .value { font-family: 'SF Mono', 'Fira Code', monospace; font-size: 0.875rem; color: #173e36; word-break: break-all; }

/* Status & Priority Badges */
.status-badge, .priority-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.5rem 1rem;
  border-radius: 2rem;
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
}
.status-badge i, .priority-badge i { font-size: 0.875rem; }

.status-open { background: #e8f5e9; color: #2e7d32; }
.status-waiting { background: #fff8e1; color: #f57f17; }
.status-resolved { background: #e3f2fd; color: #1565c0; }
.status-closed { background: #f5f5f5; color: #616161; }

.priority-low { background: #e8f5e9; color: #2e7d32; }
.priority-medium { background: #e3f2fd; color: #1565c0; }
.priority-high { background: #fff3e0; color: #e65100; }
.priority-urgent { background: #fbe9e7; color: #c62828; animation: pulse-urgent 2s infinite; }

@keyframes pulse-urgent {
  0%, 100% { box-shadow: 0 0 0 0 rgba(198, 40, 40, 0.4); }
  50% { box-shadow: 0 0 0 8px rgba(198, 40, 40, 0); }
}

/* Ticket Subject */
.ticket-subject {
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
  padding: 1rem;
  background: white;
  border: 1px solid #dce8e4;
  border-radius: 0.75rem;
  margin-bottom: 1.25rem;
}
.ticket-subject i { font-size: 1.5rem; color: #157d67; }
.ticket-subject h3 { margin: 0; font-size: 1.125rem; font-weight: 600; color: #1a2e28; line-height: 1.4; }

/* Info Grid - Ticket View */
.ticket-info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1rem;
  padding: 1.5rem;
}

.ticket-info-grid .info-item {
  display: flex;
  align-items: flex-start;
  gap: 0.875rem;
  padding: 1rem;
  background: white;
  border: 1px solid #dce8e4;
  border-radius: 0.75rem;
  transition: all 0.2s ease;
}
.ticket-info-grid .info-item:hover { border-color: #157d67; box-shadow: 0 2px 8px rgba(21, 125, 103, 0.08); }
.ticket-info-grid .info-item > div { display: flex; flex-direction: column; gap: 0.125rem; min-width: 0; }
.ticket-info-grid .info-label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; color: #6a8a80; font-weight: 600; }
.ticket-info-grid .info-value-group { display: flex; flex-direction: column; gap: 0.25rem; }
.ticket-info-grid .info-value-name { font-size: 0.9375rem; font-weight: 600; color: #1a2e28; }
.ticket-info-grid .info-value-phone { font-size: 0.8125rem; color: #6a8a80; font-family: 'SF Mono', 'Fira Code', monospace; }
.ticket-info-grid .info-value { font-size: 0.875rem; color: #1a2e28; }

/* Ride route */
.ride-route { display: flex; flex-direction: column; gap: 0.5rem; }
.route-point { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.75rem; background: #f8fcf9; border-radius: 0.5rem; border: 1px solid #e8f0ed; }
.route-point i { font-size: 1rem; margin-top: 0; }
.route-origin i { color: #2e7d32; }
.route-destination i { color: #c62828; }
.route-point span { font-size: 0.875rem; color: #2d473f; word-break: break-word; }

/* Full-width items for passenger/driver/ride/car */
.info-passenger { grid-column: 1 / -1; border-left: 3px solid #1565c0; }
.info-driver { grid-column: 1 / -1; border-left: 3px solid #2e7d32; }
.info-ride { grid-column: 1 / -1; border-left: 3px solid #f57f17; }
.info-car { grid-column: 1 / -1; border-left: 3px solid #6a1b9a; }
.info-ride-time { grid-column: 1 / -1; border-left: 3px solid #00695c; }

/* Car Plate Styles */
.car-plate-wrapper {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.25rem;
  padding: 0.5rem 0.75rem;
  background: linear-gradient(135deg, #f0f7f4 0%, #e8f0ed 100%);
  border: 1px solid #dce8e4;
  border-radius: 0.5rem;
  direction: ltr;
}
.plate-label {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #6a8a80;
  font-weight: 600;
  white-space: nowrap;
}
.plate-formatted {
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 0.875rem;
  font-weight: 600;
  color: #1a2e28;
  direction: ltr;
  unicode-bidi: bidi-override;
}

/* Conversation Section */
.conversation-section {
  padding: 1.5rem;
  border-bottom: 1px solid #e8f0ed;
}
.section-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
  padding: 1rem;
}
.section-header i { font-size: 1.25rem; color: #157d67; }
.section-header h3 { margin: 0; font-size: 1rem; font-weight: 600; color: #1a2e28; }
.message-count { margin-left: auto; font-size: 0.8125rem; color: #6a8a80; background: #eef5f2; padding: 0.25rem 0.75rem; border-radius: 1rem; }

.conversation-thread { display: flex; flex-direction: column; gap: 1rem; }

.message {
  display: flex;
  gap: 0.875rem;
  animation: slideIn 0.3s ease;
}
.message-staff { flex-direction: row-reverse; }

@keyframes slideIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

.message-avatar {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 1.125rem;
}
.message-staff .message-avatar { background: #e8f5e9; color: #157d67; }
.message-avatar { background: #e3f2fd; color: #1565c0; }
.message-staff .message-avatar i { color: #157d67; }

.message-content { flex: 1; min-width: 0; }
.message-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.375rem;
}
.message-staff .message-header { justify-content: flex-end; }
.message-sender {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  padding: 0.125rem 0.5rem;
  border-radius: 0.5rem;
}
.message-staff .message-sender { background: #e8f5e9; color: #2e7d32; }
.message-sender { background: #e3f2fd; color: #1565c0; }
.message-time { font-size: 0.75rem; color: #8a9e96; }
.message-text {
  font-size: 0.9375rem;
  line-height: 1.6;
  color: #2d473f;
  white-space: pre-wrap;
  word-wrap: break-word;
  padding: 0.875rem 1rem;
  background: #fafbfa;
  border-radius: 0.75rem;
  border: 1px solid #e8f0ed;
}
.message-staff .message-text { background: #f0f7f4; border-color: #dce8e4; }

/* Reply Form */
.reply-form {
  padding: 1.5rem;
  background: linear-gradient(135deg, #fafbfa 0%, #f0f5f1 100%);
  border-bottom: 1px solid #e8f0ed;
}
.reply-input-wrapper {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.reply-textarea {
  border: 2px solid #dce8e4;
  border-radius: 0.75rem;
  padding: 1rem;
  font-family: inherit;
  font-size: 0.9375rem;
  line-height: 1.6;
  color: #1a2e28;
  transition: all 0.2s ease;
  resize: vertical;
  min-height: 100px;
}
.reply-textarea:focus {
  outline: none;
  border-color: #157d67;
  box-shadow: 0 0 0 3px rgba(21, 125, 103, 0.15);
}
.reply-textarea::placeholder { color: #a0b8ae; }
.reply-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 0.25rem;
}
.char-count { font-size: 0.75rem; color: #8a9e96; }
.reply-form .btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.5rem;
  font-weight: 600;
  border-radius: 0.75rem;
  transition: all 0.2s ease;
}
.reply-form .btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(21, 125, 103, 0.3);
}
.reply-form .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
.spinner { animation: spin 1s linear infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

/* Closed Notice */
.ticket-closed-notice {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  padding: 1.5rem;
  background: #fafbfa;
  border-top: 1px solid #e8f0ed;
}
.ticket-closed-notice i { font-size: 2rem; color: #6a8a80; margin-top: 0.25rem; }
.ticket-closed-notice p { margin: 0; color: #4a6b60; font-size: 0.9375rem; }

/* Dialog Actions */
.dialog-actions {
  display: flex;
  gap: 0.75rem;
  padding: 1.25rem 1.5rem;
  border-top: 1px solid #e8f0ed;
  justify-content: flex-end;
  background: #fafbfa;
  border-radius: 0 0 1.25rem 1.25rem;
}
.dialog-actions .btn { min-width: 120px; }

/* Generic Record View Fallback */
.generic-record-view { padding: 1.5rem; }
.record-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
  gap: 0.75rem;
}
.record-fields dt { font-weight: 600; color: #4a6b60; font-size: 0.875rem; }
.record-fields dd { color: #1a2e28; overflow-wrap: anywhere; white-space: pre-wrap; }

/* Edit Form */
.edit-form { padding: 1.5rem; }
.edit-form .record-fields { margin-bottom: 1.5rem; }
.edit-form label { display: flex; flex-direction: column; gap: 0.375rem; }
.edit-form label > span { font-weight: 500; color: #2d473f; font-size: 0.875rem; }
.edit-form .form-control, .edit-form .form-select {
  border: 1px solid #dce8e4;
  border-radius: 0.625rem;
  padding: 0.625rem 0.875rem;
  font-size: 0.9375rem;
  transition: all 0.2s ease;
}
.edit-form .form-control:focus, .edit-form .form-select:focus {
  border-color: #157d67;
  box-shadow: 0 0 0 3px rgba(21, 125, 103, 0.15);
}
.edit-form .form-check-input { width: 1.125rem; height: 1.125rem; }
.delete-confirm { color: #991b1b; background: #fef2f2; border: 1px solid #fecaca; padding: 1rem; border-radius: 0.75rem; margin-bottom: 1.5rem; }

/* Customer Reviews Styles */
.customer-review-view { padding: 0; }
.customer-review-view .dialog-header { border-radius: 1.25rem 1.25rem 0 0; }

.review-header-card {
  padding: 1.5rem;
  background: linear-gradient(135deg, #fafbfa 0%, #f0f5f1 100%);
  border-bottom: 1px solid #e8f0ed;
}

.review-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.review-id {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.75rem 1rem;
  background: white;
  border: 1px solid #dce8e4;
  border-radius: 0.75rem;
  min-width: 200px;
}
.review-id .label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; color: #6a8a80; font-weight: 600; }
.review-id .value { font-family: 'SF Mono', 'Fira Code', monospace; font-size: 0.875rem; color: #173e36; }

.score-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1.25rem;
  border-radius: 1rem;
  font-weight: 700;
  font-size: 1rem;
  background: white;
  border: 2px solid #dce8e4;
}
.score-excellent { border-color: #08755d; color: #08755d; background: #f0fdf4; }
.score-good { border-color: #f57f17; color: #f57f17; background: #fffbeb; }
.score-poor { border-color: #c62828; color: #c62828; background: #fef2f2; }
.stars { font-size: 1.25rem; letter-spacing: 0.1em; }
.score-excellent .stars { color: #08755d; }
.score-good .stars { color: #f57f17; }
.score-poor .stars { color: #c62828; }

.review-comment {
  font-size: 1rem;
  line-height: 1.7;
  color: #2d473f;
  padding: 1rem;
  background: white;
  border: 1px solid #dce8e4;
  border-radius: 0.75rem;
  margin-bottom: 1rem;
  white-space: pre-wrap;
}
.empty-comment { color: #a0b8ae; font-style: italic; }

.review-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  background: white;
  border: 1px solid #dce8e4;
  border-radius: 0.75rem;
}
.tag-label { font-size: 0.75rem; font-weight: 600; color: #6a8a80; }
.tag {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.75rem;
  background: #e8f5e9;
  color: #2e7d32;
  border-radius: 1rem;
  font-size: 0.8125rem;
  font-weight: 500;
}

.review-info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1rem;
  padding: 1.5rem;
}

.review-info-grid .info-item {
  display: flex;
  align-items: flex-start;
  gap: 0.875rem;
  padding: 1rem;
  background: white;
  border: 1px solid #dce8e4;
  border-radius: 0.75rem;
  transition: all 0.2s ease;
}
.review-info-grid .info-item:hover { border-color: #157d67; box-shadow: 0 2px 8px rgba(21, 125, 103, 0.08); }

.info-avatar {
  width: 3rem;
  height: 3rem;
  border-radius: 0.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 1.25rem;
  color: white;
  background: linear-gradient(135deg, #157d67 0%, #0d604a 100%);
}
.info-avatar i { color: white; }
.info-avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: 0.75rem; }

.info-passenger .info-avatar { background: linear-gradient(135deg, #1565c0 0%, #0d47a1 100%); }
.info-driver .info-avatar { background: linear-gradient(135deg, #2e7d32 0%, #1b5e20 100%); }
.info-ride .info-avatar { background: linear-gradient(135deg, #f57f17 0%, #e65100 100%); }
.info-car .info-avatar { background: linear-gradient(135deg, #6a1b9a 0%, #4a148c 100%); }

.review-info-grid .info-item > div { display: flex; flex-direction: column; gap: 0.125rem; min-width: 0; }
.review-info-grid .info-label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; color: #6a8a80; font-weight: 600; }
.review-info-grid .info-value-group { display: flex; flex-direction: column; gap: 0.25rem; }
.review-info-grid .info-value-name { font-size: 0.9375rem; font-weight: 600; color: #1a2e28; }
.review-info-grid .info-value-phone { font-size: 0.8125rem; color: #6a8a80; font-family: 'SF Mono', 'Fira Code', monospace; }
.review-info-grid .info-value { font-size: 0.875rem; color: #1a2e28; }

.ride-route { display: flex; flex-direction: column; gap: 0.5rem; }
.route-point { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.75rem; background: #f8fcf9; border-radius: 0.5rem; border: 1px solid #e8f0ed; }
.route-point i { font-size: 1rem; margin-top: 0; }
.route-origin i { color: #2e7d32; }
.route-destination i { color: #c62828; }
.route-point span { font-size: 0.875rem; color: #2d473f; word-break: break-word; }

/* Full-width items */
.info-passenger { grid-column: 1 / -1; border-left: 3px solid #1565c0; }
.info-driver { grid-column: 1 / -1; border-left: 3px solid #2e7d32; }
.info-ride { grid-column: 1 / -1; border-left: 3px solid #f57f17; }
.info-car { grid-column: 1 / -1; border-left: 3px solid #6a1b9a; }
.info-rater { grid-column: 1 / -1; border-left: 3px solid #1565c0; }
.info-ratee { grid-column: 1 / -1; border-left: 3px solid #6a1b9a; }

/* Avatar Styles (shared) */
.info-avatar {
  width: 3rem;
  height: 3rem;
  border-radius: 0.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 1.25rem;
  color: white;
  background: linear-gradient(135deg, #157d67 0%, #0d604a 100%);
}
.info-avatar i { color: white; }
.info-avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: 0.75rem; }

.info-passenger .info-avatar { background: linear-gradient(135deg, #1565c0 0%, #0d47a1 100%); }
.info-driver .info-avatar { background: linear-gradient(135deg, #2e7d32 0%, #1b5e20 100%); }
.info-ride .info-avatar { background: linear-gradient(135deg, #f57f17 0%, #e65100 100%); }
.info-car .info-avatar { background: linear-gradient(135deg, #6a1b9a 0%, #4a148c 100%); }
.info-rater .info-avatar { background: linear-gradient(135deg, #1565c0 0%, #0d47a1 100%); }
.info-ratee .info-avatar { background: linear-gradient(135deg, #6a1b9a 0%, #4a148c 100%); }

/* Ratings Styles */
.rating-view { padding: 0; }
.rating-view .dialog-header { border-radius: 1.25rem 1.25rem 0 0; }

.rating-header-card {
  padding: 1.5rem;
  background: linear-gradient(135deg, #fafbfa 0%, #f0f5f1 100%);
  border-bottom: 1px solid #e8f0ed;
}

.rating-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.rating-id {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.75rem 1rem;
  background: white;
  border: 1px solid #dce8e4;
  border-radius: 0.75rem;
  min-width: 200px;
}
.rating-id .label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; color: #6a8a80; font-weight: 600; }
.rating-id .value { font-family: 'SF Mono', 'Fira Code', monospace; font-size: 0.875rem; color: #173e36; }

.target-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 1rem;
  font-size: 0.875rem;
  font-weight: 600;
  background: white;
  border: 2px solid #dce8e4;
}
.target-driver { border-color: #2e7d32; color: #2e7d32; background: #f0fdf4; }
.target-passenger { border-color: #1565c0; color: #1565c0; background: #eef2fe; }
.target-ride { border-color: #f57f17; color: #f57f17; background: #fffbeb; }

.rating-comment {
  font-size: 1rem;
  line-height: 1.7;
  color: #2d473f;
  padding: 1rem;
  background: white;
  border: 1px solid #dce8e4;
  border-radius: 0.75rem;
  margin-bottom: 1rem;
  white-space: pre-wrap;
}

.rating-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  background: white;
  border: 1px solid #dce8e4;
  border-radius: 0.75rem;
}

.rating-info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1rem;
  padding: 1.5rem;
}

.rating-info-grid .info-item {
  display: flex;
  align-items: flex-start;
  gap: 0.875rem;
  padding: 1rem;
  background: white;
  border: 1px solid #dce8e4;
  border-radius: 0.75rem;
  transition: all 0.2s ease;
}
.rating-info-grid .info-item:hover { border-color: #157d67; box-shadow: 0 2px 8px rgba(21, 125, 103, 0.08); }

.rating-info-grid .info-item > div { display: flex; flex-direction: column; gap: 0.125rem; min-width: 0; }
.rating-info-grid .info-label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; color: #6a8a80; font-weight: 600; }
.rating-info-grid .info-value-group { display: flex; flex-direction: column; gap: 0.25rem; }
.rating-info-grid .info-value-name { font-size: 0.9375rem; font-weight: 600; color: #1a2e28; }
.rating-info-grid .info-value-phone { font-size: 0.8125rem; color: #6a8a80; font-family: 'SF Mono', 'Fira Code', monospace; }
.rating-info-grid .info-value { font-size: 0.875rem; color: #1a2e28; }

/* Full-width items */
.info-rater { grid-column: 1 / -1; border-left: 3px solid #1565c0; }
.info-ratee { grid-column: 1 / -1; border-left: 3px solid #6a1b9a; }

/* Buttons */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.625rem 1.25rem;
  font-size: 0.875rem;
  font-weight: 500;
  border-radius: 0.625rem;
  border: 1px solid transparent;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}
.btn-primary { background: #157d67; border-color: #157d67; color: white; }
.btn-primary:hover:not(:disabled) { background: #126b58; border-color: #126b58; }
.btn-secondary { background: white; border-color: #dce8e4; color: #4a6b60; }
.btn-secondary:hover:not(:disabled) { background: #f0f7f4; border-color: #cddddd; }
.btn-outline-danger { background: white; border-color: #e88; color: #c00; }
.btn-outline-danger:hover:not(:disabled) { background: #fff5f5; }
.btn-danger { background: #dc2626; border-color: #dc2626; color: white; }
.btn-danger:hover:not(:disabled) { background: #b91c1c; }
.btn-light { background: #f8f9fa; border-color: #dee2e6; color: #495057; }
.btn-light:hover:not(:disabled) { background: #e9ecef; }
.btn-outline-primary { background: white; border-color: #157d67; color: #157d67; }
.btn-outline-primary:hover:not(:disabled) { background: #edf7f4; }
.btn-sm { padding: 0.375rem 0.75rem; font-size: 0.8125rem; }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
