<script setup>
definePageMeta({ layout: 'admin', validate: route => ["favorite-locations","wallets","transactions","withdrawals","payment-gateway","revenue-shares","support-tickets","ratings","feedback-questions","feedback-responses","promotions","user-promotions","packages","cms-banners","cms-pages","cms-translations","settings","app-configs","banks","companies","company-drivers","notifications"].includes(route.params.module) })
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
    <dialog ref="dialog" class="record-dialog" aria-labelledby="record-title" @cancel="saving && $event.preventDefault()">
      <h2 id="record-title">{{ mode === 'view' ? 'جزئیات رکورد' : mode === 'delete' ? 'حذف رکورد' : current ? 'ویرایش رکورد' : 'افزودن رکورد' }}</h2>
      <p v-if="formError" class="alert alert-danger" role="alert">{{ formError }}</p>
      <template v-if="mode === 'view' && current">
        <dl class="record-fields">
          <div v-for="f in data?.fields" :key="f.name"><dt>{{ f.label }}</dt><dd>{{ display(current[f.name], f) }}</dd></div>
          <div><dt>شناسه</dt><dd dir="ltr">{{ current.id }}</dd></div>
        </dl>
        <section v-if="messages.length"><h3>گفت‌وگو</h3><article v-for="(msg, i) in messages" :key="i" class="border-top py-2"><small>{{ new Date(msg.created_at).toLocaleString('fa-IR') }}</small><p>{{ msg.message }}</p></article></section>
        <form v-if="route.params.module === 'support-tickets' && !['closed', 'resolved'].includes(current.status)" @submit.prevent="sendReply">
          <label class="w-100">پاسخ به مسافر<textarea v-model="reply" required maxlength="5000" class="form-control" rows="3" /></label>
          <button class="btn btn-primary mt-2" :disabled="saving || !reply.trim()">ارسال پاسخ</button>
        </form>
        <button v-if="canDelete" class="btn btn-outline-danger ms-2" @click="mode = 'delete'">حذف رکورد</button>
      </template>
      <form v-else @submit.prevent="submit">
        <p v-if="mode === 'delete'">این رکورد حذف می‌شود. ادامه می‌دهید؟</p>
        <div v-else class="record-fields">
          <label v-for="f in editable" :key="f.name">
            {{ f.label }}{{ f.type === 'money' ? ' (تومان)' : '' }}
            <input v-if="f.type === 'bool'" v-model="form[f.name]" class="form-check-input mx-2" type="checkbox" />
            <select v-else-if="f.type === 'platform'" v-model="form[f.name]" required class="form-select"><option value="" disabled>انتخاب پلتفرم</option><option value="android">اندروید</option><option value="ios">iOS</option><option value="web">وب</option></select>
            <textarea v-else-if="/^(content|description|value)/.test(f.name)" v-model="form[f.name]" class="form-control" rows="4" />
            <input v-else v-model="form[f.name]" class="form-control" :inputmode="['int','money'].includes(f.type) ? 'numeric' : undefined" />
          </label>
        </div>
        <button class="btn mt-3" :class="mode === 'delete' ? 'btn-danger' : 'btn-primary'" :disabled="saving">{{ saving ? 'در حال ذخیره…' : mode === 'delete' ? 'تأیید حذف' : 'ذخیره' }}</button>
      </form>
      <button class="btn btn-light mt-2" :disabled="saving" @click="dialog.close()">بستن</button>
    </dialog>
  </section>
</template>

<style scoped>
.operations-head { display:flex; align-items:center; justify-content:space-between; gap:1rem; margin-bottom:1rem; padding:1rem; border-inline-start:4px solid #157d67; background:#edf7f4; color:#173e36; border-radius:.65rem; }
.operations-head h1 { font-size:1.45rem; margin:.25rem 0 0; }
.operations .cell { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:15rem; }
.record-dialog { width:min(42rem, calc(100% - 2rem)); max-height:85vh; overflow:auto; border:1px solid #cce1da; border-radius:1rem; padding:1.25rem; color:#173e36; }
.record-dialog::backdrop { background:#122d2a88; }
.record-dialog h2 { font-size:1.25rem; margin-bottom:1rem; }
.record-fields { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%, 14rem),1fr)); gap:.75rem; }
.record-fields dd { overflow-wrap:anywhere; white-space:pre-wrap; }
</style>
