<template>
    <Teleport :to="cms.attrs['field-001']['to']" :disabled="inline">
    <component :is="inline ? 'section' : 'dialog'" ref="bookingDialog" class="booking-dialog source-content" :class="{ 'inline-booking': inline }" aria-labelledby="booking-title" @close="restoreFocus" @cancel="closeBooking" @click="onBackdrop" @wheel="handleWheel" @keydown="handleKeydown">
      <div class="dialog-heading"><div><span class="kicker">{{ cms.copy["span-001"] }}</span><h2 id="booking-title">{{ cms.copy["h2-002"] }}</h2><p v-if="inline">{{ cms.copy["p-003"] }}</p></div><button v-if="!inline" class="dialog-close" type="button" :aria-label="cms.attrs['field-002']['aria-label']" @click="closeBooking">{{ cms.copy["button-004"] }}</button></div>
      <div class="booking-layout">
        <div><span class="kicker">{{ cms.copy["span-005"] }}</span><h2>{{ cms.copy["h2-006"] }}<br>{{ cms.copy["h2-007"] }}</h2><p>{{ cms.copy["p-008"] }}</p><a class="phone" :href="cms.attrs['field-003']['href']" dir="ltr" style="unicode-bidi:isolate;font-family:Arial,sans-serif">{{ cms.copy["a-009"] }}</a><a class="phone" :href="cms.attrs['field-004']['href']" dir="ltr" style="unicode-bidi:isolate;font-family:Arial,sans-serif">{{ cms.copy["a-010"] }}</a><a class="phone" :href="cms.attrs['field-005']['href']" dir="ltr" style="unicode-bidi:isolate;font-family:Arial,sans-serif">{{ cms.copy["a-011"] }}</a><small>{{ cms.copy["small-012"] }}</small></div>
        <form class="reservation-form" :aria-busy="sending" @submit.prevent="prepareRequest"><fieldset class="public-form-fields" :disabled="sending">
          <label>{{ cms.copy["label-013"] }}<input v-model.trim="booking.name" name="name" autocomplete="name" required maxlength="100"></label>
          <label>{{ cms.copy["label-014"] }}<input v-model.trim="booking.phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" :placeholder="cms.attrs['field-006']['placeholder']" required maxlength="15"></label>
          <label>{{ cms.copy["label-015"] }}<input v-model.trim="booking.origin" name="origin" :placeholder="cms.attrs['field-007']['placeholder']" required maxlength="300"></label>
          <label>{{ cms.copy["label-016"] }}<input v-model.trim="booking.destination" name="destination" :placeholder="cms.attrs['field-008']['placeholder']" required maxlength="300"></label>
          <div class="booking-date-field"><label :for="inline ? 'booking-date-inline' : 'booking-date-modal'">{{ cms.copy["label-017"] }}</label><ClientOnly><CommonPersianDatePicker ref="travelDatePicker" v-model="booking.date" name="date" :input-id="inline ? 'booking-date-inline' : 'booking-date-modal'" :min="minimumDate" :disabled="sending" required /><template #fallback><button class="date-loading" type="button" disabled>در حال آماده‌سازی تقویم…</button></template></ClientOnly></div>
          <label>{{ cms.copy["label-018"] }}<input v-model="booking.time" type="time" name="time" required></label>
          <label>{{ cms.copy["label-019"] }}<input v-model.number="booking.passengers" type="number" name="passengers" min="1" max="15" required></label>
          <label>{{ cms.copy["label-020"] }}<select v-model="booking.vehicle" name="vehicle"><option v-for="item in vehicleOptions" :key="item">{{ item }}</option></select></label>
          <label class="full">{{ cms.copy["label-021"] }}{{ inline ? '*' : '' }}<input v-model.trim="booking.luggage" name="luggage" :required="inline" :placeholder="cms.attrs['field-009']['placeholder']" maxlength="500"></label>
          <label class="full">{{ cms.copy["label-022"] }}<textarea v-model.trim="booking.notes" name="notes" rows="3" :placeholder="cms.attrs['field-010']['placeholder']" maxlength="2000"></textarea></label>
          <label class="agreement full"><input v-model="booking.accepted" type="checkbox" required><span>{{ cms.copy["span-023"] }}<a :href="sourceLink('قوانین و مقررات رزرو و کنسلی')" target="_blank" rel="noopener">{{ cms.copy["a-024"] }}</a>{{ cms.copy["span-025"] }}</span></label>
          <p v-if="formError" class="full error" role="alert">{{ formError }}</p>
          <label class="public-form-trap" aria-hidden="true">وب‌سایت<input v-model="honeypot" name="website" tabindex="-1" autocomplete="off"></label>
          <div class="full"><button class="action-button" type="submit" :disabled="sending">{{ sending ? 'در حال ثبت…' : cms.copy["button-026"] }}</button><p class="small-note">{{ cms.copy["p-027"] }}</p></div>
          <div v-if="requestResult" class="request-result full" role="status"><strong>{{ cms.copy["strong-028"] }}</strong><p>کد پیگیری: <bdi class="request-reference" dir="ltr">{{ requestResult.reference }}</bdi></p><p>{{ cms.copy["p-029"] }}</p></div>
        </fieldset></form>
      </div>
    </component>
    </Teleport>
</template>

<script setup>
defineExpose({ openBooking })
const cms = await useCmsDocument('booking-form')

const { vehicleOptions } = await useCmsDocument('vehicles')
const props = defineProps({ inline: { type: Boolean, default: false } })
function handleWheel(event) { if (!props.inline) event.stopPropagation() }
function handleKeydown(event) { if (!props.inline) event.stopPropagation() }
const sourceLink = () => '/services/booking-rules'
const bookingDialog = ref(null)
const travelDatePicker = ref(null)
let bookingTrigger
let previousOverflow = ''
function openBooking(origin, destination, vehicle) {
  if (typeof origin === 'string') booking.origin = origin
  if (typeof destination === 'string') booking.destination = destination
  if (vehicle && vehicleOptions.includes(vehicle)) booking.vehicle = vehicle
  clearRequest()
  if (bookingDialog.value.open) return
  bookingTrigger = document.activeElement
  previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  bookingDialog.value.showModal()
}
function closeBooking() { if (travelDatePicker.value?.close()) return; bookingDialog.value?.close() }
function restoreFocus() { document.body.style.overflow = previousOverflow; bookingTrigger?.focus({ preventScroll: true }) }
function onBackdrop(event) {
  if (props.inline) return
  if (event.target !== bookingDialog.value) return
  const rect = bookingDialog.value.getBoundingClientRect()
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeBooking()
}
onBeforeUnmount(() => {
  if (bookingDialog.value?.open) document.body.style.overflow = previousOverflow
})
const booking = reactive({ name: '', phone: '', origin: '', destination: '', date: '', time: '', passengers: 1, vehicle: vehicleOptions[0], luggage: '', notes: '', accepted: false })
const minimumDate = ref('')
const { sending, error: formError, result: requestResult, honeypot, submit: storeRequest, clear: clearRequest } = useSiteRequest('booking')
onMounted(() => { minimumDate.value = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) })
async function prepareRequest() {
  if (sending.value) return
  clearRequest()
  const phone = booking.phone.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))).replace(/[\s-]/g, '')
  if (!/^09\d{9}$/.test(phone)) { formError.value = 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.'; return }
  const departure = new Date(`${booking.date}T${booking.time}`).getTime()
  if (!Number.isFinite(departure) || departure <= Date.now()) { formError.value = 'تاریخ و ساعت حرکت باید در آینده باشد.'; return }
  if (!booking.accepted || !booking.name || !booking.origin || !booking.destination || !Number.isInteger(booking.passengers) || booking.passengers < 1 || booking.passengers > 15) { formError.value = 'اطلاعات الزامی و تعداد مسافر را بررسی کنید.'; return }
  await storeRequest({ ...booking, phone })
}

watch(booking, clearRequest)
</script>

<style scoped>
.booking-date-field{min-width:0}.booking-date-field>label{display:block}.date-loading{display:block;width:100%;min-height:52px;margin-top:8px;border:1px solid #cedbd3;border-radius:8px;background:#f7faf8;font:14px Estedad,Tahoma,sans-serif;color:#66766f}.inline-booking .booking-date-field :deep(.persian-date-trigger){min-height:52px;background:#f7faf8;border-color:#dce5df}
@media(max-width:600px){.booking-dialog .reservation-form{grid-template-columns:1fr}}
.booking-dialog{--green:#0b5d47;--ink:#10231d;--muted:#66766f;--line:#dce5df;border:0;border-radius:18px;width:min(1060px,calc(100% - 32px));max-height:90dvh;overflow:auto;padding:30px;background:#f8faf8;color:var(--ink);font-family:Estedad,Tahoma,sans-serif;overscroll-behavior:contain}.booking-dialog *{box-sizing:border-box}.booking-dialog::backdrop{background:#081913b8;backdrop-filter:blur(8px)}.dialog-heading{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:25px;border-bottom:1px solid var(--line);padding-bottom:20px}.dialog-heading h2{font-size:25px;margin:8px 0}.dialog-close{width:42px;height:42px;flex-shrink:0;border:0;background:#e6eeea;color:var(--ink);border-radius:50%;font-size:26px;cursor:pointer}.booking-layout{display:grid;grid-template-columns:.65fr 1.35fr;gap:35px}.booking-layout h2{font-size:27px;line-height:1.8}.booking-layout p{font-size:12px;color:var(--muted);line-height:2.2}.kicker{font-size:12px;color:var(--green);font-weight:700}.phone{display:block;font-size:23px;font-weight:700;text-decoration:none;color:var(--green);margin:10px 0}.booking-layout small{color:var(--muted);font-size:11px}.reservation-form{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px}.reservation-form label{font-size:11px;font-weight:600}.reservation-form input,.reservation-form textarea,.reservation-form select{font:12px Estedad,Tahoma,sans-serif;color:var(--ink);display:block;width:100%;min-width:0;margin-top:8px;padding:13px 12px;border:1px solid #cedbd3;border-radius:8px;background:#fff;min-height:46px}.reservation-form textarea{resize:vertical}.full{grid-column:1/-1}.reservation-form .agreement{display:flex;align-items:flex-start;gap:10px;line-height:2}.agreement input{width:18px;min-height:18px;flex:0 0 18px}.agreement a,.text-link{color:var(--green)}.text-link{font-size:12px;font-weight:700;text-decoration:none}.action-button{font:700 12px Estedad,Tahoma,sans-serif;display:inline-flex;justify-content:center;align-items:center;padding:15px 24px;min-height:50px;border:0;border-radius:8px;background:var(--green);color:#fff;cursor:pointer}.booking-layout .small-note{font-size:10px;margin-top:12px}.booking-layout .error{color:#a62929}.request-result{padding:20px;border:1px solid #b8d7c4;border-radius:8px;background:#fff}.request-result strong{font-size:14px}.booking-dialog :focus-visible{outline:2px solid var(--green);outline-offset:4px}@media(max-width:760px){.booking-layout{grid-template-columns:1fr}.booking-layout>div:first-child{display:none}.booking-dialog{padding:22px}}
.inline-booking{width:100%;max-height:none;overflow:visible;padding:36px;margin:0;background:white;border:1px solid var(--line);border-radius:24px;box-shadow:0 20px 70px #10231d08;line-height:1.9}.inline-booking .booking-layout{display:block}.inline-booking .booking-layout>div:first-child{display:none}.inline-booking .dialog-heading p{font-size:12px;color:var(--muted);margin:6px 0}.inline-booking .reservation-form{gap:24px 20px}.inline-booking .reservation-form label{font-size:12px}.inline-booking .reservation-form input,.inline-booking .reservation-form textarea,.inline-booking .reservation-form select{font-size:14px;min-height:52px;background:#f7faf8;border-color:#dce5df}.inline-booking .reservation-form input[type=tel]{direction:ltr;font-family:Arial,sans-serif}.inline-booking .agreement input{min-height:20px;width:20px}.inline-booking .action-button{width:100%;font-size:14px;min-height:56px}.inline-booking .request-result{background:#edf4ef}@media(max-width:600px){.inline-booking{padding:24px 18px;border-radius:18px}.inline-booking .reservation-form{grid-template-columns:1fr;gap:20px}.inline-booking .reservation-form input,.inline-booking .reservation-form textarea,.inline-booking .reservation-form select{font-size:16px}}
</style>

