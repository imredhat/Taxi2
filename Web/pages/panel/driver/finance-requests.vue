<script setup>
definePageMeta({layout:'admin',alias:['/panel/driver/bank-changes'],key:r=>r.path})
const route=useRoute(),{apiFetch}=useApi()
const kind=computed(()=>route.path.replace(/\/$/,'').endsWith('/bank-changes')?'accounts':'withdrawals')
const title=computed(()=>kind.value==='accounts'?'درخواست تغییر حساب':'درخواست برداشت')
useHead({title})
const items=ref([]),total=ref(0),page=ref(1),busy=ref(false),error=ref(''),modal=ref(null),selected=ref(null),decision=ref(''),reason=ref(''),reference=ref(''),formError=ref('')
const labels={pending:'در انتظار بررسی',processing:'در حال پردازش',completed:'تسویه شده',approved:'تأیید شده',rejected:'رد شده'}
const money=v=>new Intl.NumberFormat('fa-IR').format(Number(v)/10)+' تومان'
const base=computed(()=>'/api/admin/driver-finance/'+kind.value)
async function call(path,body){
 const res=await apiFetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 const data=await res.json()
 if(!res.ok)throw new Error(data.error||'درخواست انجام نشد.')
 return data
}
async function load(next=1){
 if(next<1)return
 busy.value=true;error.value=''
 try{const data=await call(base.value+'?page='+next);items.value=data.items;total.value=data.total;page.value=next}
 catch(e){error.value=e.message}
 finally{busy.value=false}
}
function open(item,value){
 selected.value=item;decision.value=value;reason.value='';reference.value='';formError.value=''
 modal.value.showModal()
}
async function review(){
 if(busy.value||!selected.value)return
 busy.value=true;formError.value=''
 try{
  await call(base.value+'/'+selected.value.id+'/review',{decision:decision.value,reason:reason.value,reference:reference.value.trim()})
  modal.value.close()
  await load(page.value)
 }catch(e){formError.value=e.message}
 finally{busy.value=false}
}
onMounted(()=>load())
</script>
<template>
 <section dir="rtl">
  <header class="request-head"><small>مدیریت رانندگان</small><h1>{{ title }}</h1><p>{{ kind==='accounts'?'حساب فعال فقط پس از تأیید تغییر می‌کند.':'واریز بانکی خارج از پنل انجام می‌شود؛ بعد از آن شماره پیگیری را ثبت کنید.' }}</p></header>
  <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
  <div class="card p-3 mt-3">
   <p v-if="busy" role="status">در حال پردازش…</p>
   <div class="table-responsive"><table class="table align-middle">
    <thead><tr><th>راننده</th><th v-if="kind==='withdrawals'">مبلغ</th><th>شماره شبا</th><th>شماره کارت</th><th>وضعیت</th><th>زمان ثبت</th><th>عملیات</th></tr></thead>
    <tbody><tr v-for="r in items" :key="r.id">
     <td>{{ r.first_name }} {{ r.last_name }}</td><td v-if="kind==='withdrawals'">{{ money(r.amount) }}</td>
     <td><bdi>{{ r.shaba||r.shaba_number||'—' }}</bdi></td><td><bdi>{{ r.card||r.card_number||'—' }}</bdi></td>
     <td>{{ labels[r.status]||r.status }}<small v-if="r.reason||r.rejection_reason||r.transfer_reference" class="d-block text-secondary">{{ r.reason||r.rejection_reason||r.transfer_reference }}</small></td>
     <td>{{ new Date(r.created_at).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'}) }}</td>
     <td v-if="r.status==='pending'&&(kind==='accounts'||r.wallet_reserved)" class="text-nowrap">
      <button class="btn btn-sm btn-outline-success ms-1" :disabled="busy" @click="open(r,kind==='accounts'?'approved':'completed')">{{ kind==='accounts'?'تأیید حساب':'ثبت تسویه' }}</button>
      <button class="btn btn-sm btn-outline-danger" :disabled="busy" @click="open(r,'rejected')">رد درخواست</button>
     </td>
     <td v-else>{{ r.status==='pending'?'برداشت قدیمی؛ نیازمند بررسی حسابداری':'—' }}</td>
    </tr></tbody>
   </table></div>
   <p v-if="!items.length&&!busy">درخواستی ثبت نشده است.</p>
   <nav class="d-flex gap-2"><button class="btn btn-light" :disabled="busy||page<=1" @click="load(page-1)">قبلی</button><button class="btn btn-light" :disabled="busy||page*20>=total" @click="load(page+1)">بعدی</button></nav>
  </div>
  <dialog ref="modal" aria-labelledby="review-title" @cancel="busy && $event.preventDefault()">
   <form @submit.prevent="review">
    <h2 id="review-title">{{ decision==='rejected'?'رد درخواست':decision==='completed'?'ثبت تسویهٔ بانکی':'تأیید حساب جدید' }}</h2>
    <p v-if="formError" class="alert alert-danger" role="alert">{{ formError }}</p>
    <label v-if="decision==='rejected'">دلیل رد<textarea v-model="reason" maxlength="500" required class="form-control" /></label>
    <template v-else-if="decision==='completed'">
     <p>فقط اگر {{ selected ? money(selected.amount) : '' }} واقعاً به شبای ثبت‌شده واریز شده است ادامه دهید.</p>
     <label>شماره پیگیری بانکی<input v-model="reference" maxlength="100" required class="form-control" /></label>
    </template>
    <p v-else>شماره شبا و کارت پیشنهادی به‌عنوان حساب فعال ثبت می‌شوند.</p>
    <div class="d-flex gap-2 mt-3"><button class="btn btn-primary" :disabled="busy">تأیید نهایی</button><button type="button" class="btn btn-light" :disabled="busy" @click="modal.close()">انصراف</button></div>
   </form>
  </dialog>
 </section>
</template>
<style scoped>
.request-head{background:#173e35;color:white;border-radius:1rem;padding:1.2rem}.request-head h1{color:white;font-size:1.5rem;margin:.35rem 0}.request-head p{margin:0;color:#e3f2eb}dialog{border:1px solid #d5e6de;border-radius:1rem;padding:1.2rem;width:min(34rem,calc(100% - 2rem))}dialog::backdrop{background:#193e3577}dialog h2{font-size:1.2rem}dialog label{display:block}
</style>
