<script setup>
definePageMeta({ layout:false })
useHead({ title:'پرداخت پیش‌پرداخت سفر | پویش تاکسی',meta:[{name:'robots',content:'noindex, nofollow'},{name:'referrer',content:'no-referrer'}] })
const trip=ref(null),error=ref(''),busy=ref(true)
let token=''
async function call(action){
 const res=await fetch('/api/manual-payment/'+action,{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token}),cache:'no-store'
 })
 const body=await res.json()
 if(!res.ok)throw new Error(body.error||'درخواست انجام نشد.')
 return body
}
onMounted(async()=>{
 token=window.location.hash.slice(1)
 try{trip.value=await call('details')}catch(e){error.value=e.message}finally{busy.value=false}
})
async function pay(){
 if(busy.value||!trip.value?.payable)return
 busy.value=true;error.value=''
 try{
  const {payment}=await call('pay')
  if(!payment?.redirect)throw new Error('لینک درگاه در دسترس نیست؛ وضعیت پرداخت را با پشتیبانی بررسی کنید.')
  window.location.assign(payment.redirect)
 }catch(e){error.value=e.message;busy.value=false}
}
const money=value=>new Intl.NumberFormat('fa-IR').format(Number(value)/10)+' تومان'
</script>
<template>
 <main class="payment-page" dir="rtl">
  <p>پویش تاکسی · رزرو مسافر</p><h1>پیش‌پرداخت سفر</h1>
  <p v-if="error" role="alert">{{ error }}</p>
  <p v-if="busy && !trip" role="status">در حال دریافت اطلاعات سفر…</p>
  <template v-if="trip">
   <dl>
    <dt>مبدأ</dt><dd>{{ trip.pickup_address }}</dd>
    <dt>مقصد</dt><dd>{{ trip.dropoff_address }}</dd>
    <dt>زمان حرکت</dt><dd>{{ new Date(trip.scheduled_at).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'}) }}</dd>
    <dt>کرایهٔ سفر</dt><dd>{{ money(trip.fare) }}</dd>
    <dt>مبلغ پیش‌پرداخت</dt><dd>{{ money(trip.deposit) }}</dd>
   </dl>
   <button v-if="trip.payable" type="button" class="btn btn-success" :disabled="busy" @click="pay">{{ busy ? 'در حال اتصال…' : 'پرداخت پیش‌پرداخت' }}</button>
   <p v-else>این رزرو دیگر در انتظار پیش‌پرداخت نیست.</p>
  </template>
 </main>
</template>
<style scoped>
.payment-page{max-width:36rem;margin:clamp(1rem,7vw,5rem) auto;padding:clamp(1rem,4vw,2rem);background:#f0f7f3;border-radius:1rem;color:#153a30}.payment-page h1{font-size:1.55rem}.payment-page dt{font-weight:750}.payment-page dd{margin-bottom:1rem}
</style>
