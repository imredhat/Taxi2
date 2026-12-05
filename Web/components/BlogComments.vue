<template>
  <section id="comments" class="blog-comments" aria-labelledby="comments-title">
    <header class="comments-heading">
      <div><span class="comments-eyebrow">گفت‌وگو دربارهٔ این مطلب</span><h2 id="comments-title">دیدگاه‌های شما <span v-if="data">{{ number(data.total) }}</span></h2></div>
      <a href="#comment-form">نوشتن دیدگاه <span aria-hidden="true">↙</span></a>
    </header>
    <div v-if="error" class="comments-notice" role="status">دریافت دیدگاه‌ها انجام نشد. <button type="button" @click="refresh">تلاش دوباره</button></div>
    <p v-else-if="status === 'pending'" role="status">در حال دریافت دیدگاه‌ها…</p>
    <p v-else-if="!data?.comments.length" class="comments-empty">گفت‌وگو را شما شروع کنید؛ اولین دیدگاه این مطلب را بنویسید.</p>
    <ol v-else class="comments-list" :aria-busy="status === 'pending'">
      <li v-for="comment in data.comments" :id="`comment-${comment.id}`" :key="comment.id">
        <div class="comment-avatar" aria-hidden="true">{{ Array.from(comment.name)[0] }}</div>
        <div class="comment-content"><header><strong>{{ comment.name }}</strong><time :datetime="comment.createdAt">{{ date(comment.createdAt) }}</time></header><p>{{ comment.body }}</p></div>
      </li>
    </ol>
    <nav v-if="data?.pages > 1" class="comments-pagination" aria-label="صفحه‌بندی دیدگاه‌ها">
      <button type="button" :disabled="page <= 1 || status === 'pending'" @click="page--">قبلی</button>
      <span>صفحهٔ {{ number(page) }} از {{ number(data.pages) }}</span>
      <button type="button" :disabled="page >= data.pages || status === 'pending'" @click="page++">بعدی</button>
    </nav>
    <form id="comment-form" ref="formElement" class="comment-form" :aria-busy="sending" @submit.prevent="submit">
      <h3>دیدگاهتان را بنویسید</h3>
      <p class="comment-hint">دیدگاه پس از بررسی منتشر می‌شود. ایمیل شما نمایش داده نمی‌شود.</p>
      <div class="comment-fields">
        <div><label for="comment-name">نام شما <span>(الزامی)</span></label><input id="comment-name" v-model="form.name" name="name" autocomplete="name" required minlength="2" maxlength="100" :aria-invalid="!!errors.name" :aria-describedby="errors.name ? 'comment-name-error' : undefined" @blur="validate('name')"><p v-if="errors.name" id="comment-name-error" class="comment-error">{{ errors.name }}</p></div>
        <div><label for="comment-email">ایمیل <span>(اختیاری)</span></label><input id="comment-email" v-model="form.email" name="email" type="email" dir="ltr" autocomplete="email" maxlength="254" :aria-invalid="!!errors.email" :aria-describedby="errors.email ? 'comment-email-error' : undefined" @blur="validate('email')"><p v-if="errors.email" id="comment-email-error" class="comment-error">{{ errors.email }}</p></div>
      </div>
      <label for="comment-body">متن دیدگاه <span>(الزامی)</span></label><textarea id="comment-body" v-model="form.body" name="body" required minlength="5" maxlength="5000" rows="5" :aria-invalid="!!errors.body" :aria-describedby="errors.body ? 'comment-body-error comment-length' : 'comment-length'" @blur="validate('body')"></textarea>
      <p v-if="errors.body" id="comment-body-error" class="comment-error">{{ errors.body }}</p>
      <div class="comment-honeypot" aria-hidden="true"><label>وب‌سایت<input v-model="form.website" name="website" tabindex="-1" autocomplete="off"></label></div>
      <div class="comment-actions"><button type="submit" :disabled="sending">{{ sending ? 'در حال ارسال…' : 'ثبت دیدگاه' }} <span aria-hidden="true">←</span></button><small id="comment-length">{{ number(form.body.length) }} / {{ number(5000) }} نویسه</small></div>
      <p v-if="notice" class="comments-notice" :class="{ 'comment-error': failed }" :role="failed ? 'alert' : 'status'">{{ notice }}</p>
    </form>
  </section>
</template>

<script setup>
const props = defineProps({ documentKey: { type: String, required: true } })
const page = ref(1), formElement = ref(null), sending = ref(false), notice = ref(''), failed = ref(false)
const form = reactive({ name: '', email: '', body: '', website: '' }), errors = reactive({})
const { data, status, error, refresh } = await useFetch(`/cms-api/comments/${encodeURIComponent(props.documentKey)}`, { query: { page } })
const number = value => new Intl.NumberFormat('fa-IR').format(value)
const date = value => new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeZone: 'Asia/Tehran' }).format(new Date(value))
function validate(field) {
  const value = form[field].trim()
  errors[field] = field === 'name' && (value.length < 2 || value.length > 100) ? 'نام خود را بین ۲ تا ۱۰۰ نویسه وارد کنید.'
    : field === 'body' && (value.length < 5 || value.length > 5000) ? 'متن دیدگاه باید بین ۵ تا ۵۰۰۰ نویسه باشد.'
    : field === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? 'ایمیل را اصلاح کنید یا خالی بگذارید.' : ''
}
async function submit() {
  if (sending.value) return
  for (const field of ['name', 'email', 'body']) validate(field)
  if (Object.values(errors).some(Boolean)) { await nextTick(); formElement.value?.querySelector('[aria-invalid="true"]')?.focus(); return }
  sending.value = true; notice.value = ''; failed.value = false
  try {
    // Fetch a fresh token per attempt, so expired forms are recoverable without losing text.
    const { token } = await $fetch('/cms-api/comments/token')
    const result = await $fetch(`/cms-api/comments/${encodeURIComponent(props.documentKey)}`, { method: 'POST', headers: { 'X-Comment-Token': token }, body: { ...form }, retry: 0 })
    notice.value = result.message; form.body = ''; form.website = ''
  } catch (error) {
    const details = error?.data?.data || error?.data
    Object.assign(errors, details?.errors || {})
    failed.value = true; notice.value = details?.error || 'ثبت دیدگاه انجام نشد؛ متن شما حفظ شده است. دوباره تلاش کنید.'
    await nextTick(); formElement.value?.querySelector('[aria-invalid="true"]')?.focus()
  } finally { sending.value = false }
}
</script>

<style scoped>
.blog-comments{--comment-green:#0b5d47;--comment-border:#d4dfd7;--comment-muted:#52645a;margin-top:64px;padding-top:36px;border-top:1px solid var(--comment-border);font-size:16px;line-height:1.9;scroll-margin-top:130px}.comments-heading{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:24px}.comments-eyebrow{font-size:13px;color:var(--comment-green)}.comments-heading h2{margin:6px 0 0;font-size:26px}.comments-heading h2 span{display:inline-block;padding:2px 10px;border-radius:30px;background:#e5eee7;font-size:15px;vertical-align:middle}.comments-heading a{min-height:44px;display:flex;align-items:center;gap:16px;text-decoration:none;font-size:14px;font-weight:650}.comments-empty{padding:24px;border:1px dashed var(--comment-border);border-radius:12px;color:var(--comment-muted)}.comments-list{padding:0;margin:0;list-style:none}.comments-list>li{display:flex;align-items:flex-start;gap:16px;padding:24px 0;border-bottom:1px solid var(--comment-border);scroll-margin-top:130px}.comment-avatar{flex:0 0 44px;width:44px;height:44px;display:grid;place-items:center;background:#e5eee7;color:var(--comment-green);border-radius:50%;font-weight:700}.comment-content{min-width:0;flex:1}.comment-content header{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.comment-content time{font-size:12px;color:var(--comment-muted)}.comment-content p{white-space:pre-wrap;overflow-wrap:anywhere;margin:10px 0 0}.comment-form{padding:28px;margin-top:36px;border-radius:16px;border:1px solid var(--comment-border);background:#f3f6f1;scroll-margin-top:130px}.comment-form h3{margin:0;font-size:22px}.comment-hint{color:var(--comment-muted);font-size:14px;margin:8px 0 24px}.comment-fields{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px}.comment-form label{display:block;margin-bottom:8px;font-weight:600;font-size:14px}.comment-form label span{color:var(--comment-muted);font-weight:400;font-size:12px}.comment-form input,.comment-form textarea{display:block;box-sizing:border-box;width:100%;min-height:48px;border:1px solid #b8cabe;border-radius:8px;padding:12px 14px;background:#fff;color:#15241b;font:inherit;line-height:1.8}.comment-form textarea{resize:vertical}.comment-form [aria-invalid=true]{border-color:#a52c28}.comment-error{color:#a52c28!important;font-size:14px;margin:8px 0}.comment-actions{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-top:20px}.comment-actions button{display:flex;align-items:center;justify-content:space-between;gap:40px;border:0;border-radius:8px;padding:12px 22px;background:var(--comment-green);color:#fff;font:inherit;font-weight:650;cursor:pointer;min-height:48px}.comment-actions button:hover{background:#084b39}.comment-actions small{color:var(--comment-muted);font-size:12px}.blog-comments button:disabled{opacity:.5;cursor:wait}.comments-notice{margin:16px 0 0;padding:14px 16px;border-radius:8px;border:1px solid var(--comment-border);color:var(--comment-green);background:#fff;font-size:14px}.comments-notice button,.comments-pagination button{min-height:44px;border:1px solid var(--comment-border);border-radius:8px;padding:8px 14px;font:inherit;color:var(--comment-green);background:#fff;cursor:pointer}.comments-pagination{display:flex;justify-content:center;align-items:center;gap:16px;margin:24px 0;font-size:14px}.comment-honeypot{position:absolute;overflow:hidden;width:1px;height:1px;clip-path:inset(50%)}@media(max-width:640px){.blog-comments{margin-top:40px}.comment-form{padding:20px 16px}.comment-fields{grid-template-columns:1fr;gap:16px}.comments-heading h2{font-size:23px}.comments-empty{padding:20px}.comment-content header{flex-direction:column;gap:2px}.comments-list>li{gap:12px}.comment-actions button{width:100%}}
</style>
