<template>
  <section class="service-form" :aria-labelledby="`${page.slug}-form-title`">
    <h2 :id="`${page.slug}-form-title`">{{ cms.formTitles[page.slug] }}</h2>
    <p v-if="page.slug === 'proforma'">{{ cms.copy["p-001"] }}</p>
    <form :aria-busy="sending" @submit.prevent="saveRequest"><fieldset class="public-form-fields" :disabled="sending">
      <div class="request-fields"><label v-for="(field, index) in fields" :key="index" :class="{ wide: field.type === 'textarea' || field.type === 'file-upload' }">{{ field.label }}
        <textarea v-if="field.type === 'textarea'" v-model.trim="values[index]" :name="`field-${index}`" :required="field.required" rows="5" maxlength="4000"></textarea>
        <select v-else-if="field.type === 'select'" v-model="values[index]" :name="`field-${index}`" :required="field.required"><option value="" disabled>{{ cms.copy["option-002"] }}</option><option v-for="option in [...new Set(field.options)]" :key="option">{{ option }}</option></select>
        <input v-else-if="field.type === 'file-upload'" :name="`field-${index}`" type="file" :required="field.required" accept="image/jpeg,image/png,image/webp,application/pdf" @change="chooseReceipt">
        <input v-else v-model.trim="values[index]" :name="`field-${index}`" :type="inputType(field)" :dir="inputType(field) === 'text' ? 'rtl' : 'ltr'" :required="field.required" :maxlength="inputType(field) === 'tel' ? 15 : 254">
        <small v-if="field.type === 'file-upload'">{{ cms.copy["small-003"] }}</small>
        <small v-if="field.type === 'textarea'">{{ cms.copy["small-004"] }}</small>
      </label></div>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <label class="public-form-trap" aria-hidden="true">وب‌سایت<input v-model="honeypot" name="website" tabindex="-1" autocomplete="off"></label>
      <button type="submit" :disabled="sending">{{ sending ? 'در حال ثبت…' : cms.copy["button-005"] }}</button>
      <p class="form-note">{{ cms.copy["p-006"] }}</p>
      <div v-if="result" class="form-result" role="status"><strong>{{ cms.copy["strong-007"] }}</strong><p>کد پیگیری: <bdi class="request-reference" dir="ltr">{{ result.reference }}</bdi></p><p v-if="file">رسید «{{ file.name }}» نیز ذخیره شد.</p></div>
    </fieldset></form>
  </section>
</template>

<script setup>
const cms = await useCmsDocument('request-form')

const props = defineProps({ page: { type: Object, required: true } })
const fields = props.page.forms[0]?.fields || []
const values = reactive(Object.fromEntries(fields.map((_, index) => [index, ''])))
const file = ref(null)
const { sending, error, result, honeypot, submit, clear } = useSiteRequest(props.page.slug)
function inputType(field) { return /ایمیل/.test(field.label) ? 'email' : /تلفن|موبایل|تماس/.test(field.label) ? 'tel' : 'text' }
function chooseReceipt(event) {
  clear(); file.value = null
  const chosen = event.target.files[0]
  if (!chosen) return
  if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(chosen.type) || chosen.size > 5 * 1024 * 1024) { error.value = 'فایل باید تصویر JPG، PNG، WEBP یا PDF و حداکثر ۵ مگابایت باشد.'; event.target.value = ''; return }
  file.value = chosen
}
async function saveRequest() {
  if (sending.value) return
  clear()
  for (let index = 0; index < fields.length; index++) {
    const field = fields[index]
    if (field.type !== 'file-upload' && field.required && !values[index]?.trim()) { error.value = 'همه اطلاعات الزامی را تکمیل کنید.'; return }
    if (inputType(field) === 'tel' && (field.required || values[index])) {
      const phone = (values[index] || '').replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))).replace(/[\s-]/g, '')
      if (!(/^0\d{10}$/.test(phone)) || (/همراه|موبایل/.test(field.label) && !phone.startsWith('09'))) { error.value = 'شماره تماس را کامل و صحیح، در ۱۱ رقم وارد کنید.'; return }
    }
  }
  await submit({ values: fields.map((field, index) => field.type === 'file-upload' ? '' : values[index]) }, file.value)
}
watch(values, clear)
</script>

<style scoped>
.service-form{margin:35px 0;padding:28px;border:1px solid #dce5df;border-radius:8px;background:#fff;color:#10231d}.service-form h2{font-size:23px;margin:0 0 18px;line-height:1.8}.service-form p{font-size:12px;color:#66766f;line-height:2.2}.request-fields{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;margin-top:25px}.request-fields label{font-size:12px;line-height:2;font-weight:600}.request-fields .wide{grid-column:1/-1}.request-fields input,.request-fields select,.request-fields textarea{display:block;width:100%;min-width:0;padding:12px;margin-top:8px;border:1px solid #cedbd3;border-radius:6px;color:#10231d;background:#f8faf8;font:12px Estedad,Tahoma,sans-serif;min-height:46px}.request-fields input[dir=ltr]{font-family:Arial,sans-serif}.request-fields textarea{resize:vertical}.request-fields small{display:block;font-size:10px;font-weight:400;color:#66766f;margin-top:8px}.service-form button{margin-top:25px;padding:14px 22px;min-height:48px;background:#0b5d47;color:#fff;font:700 12px Estedad,Tahoma,sans-serif;border:0;border-radius:6px;cursor:pointer}.service-form .form-error{color:#a62929}.service-form .form-note{font-size:10px}.form-result{padding:18px;border:1px solid #b8d7c4;border-radius:6px;background:#edf4ef;margin-top:20px;font-size:13px}.form-result a{display:block;color:#0b5d47;margin-top:12px;font-size:12px;font-weight:700}.service-form :focus-visible{outline:2px solid #168467;outline-offset:4px}@media(max-width:640px){.service-form{padding:20px}.request-fields{grid-template-columns:1fr}.service-form h2{font-size:20px}}
</style>
