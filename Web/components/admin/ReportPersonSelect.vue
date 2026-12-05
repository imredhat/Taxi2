<script setup>
const props=defineProps({kind:{type:String,required:true},modelValue:String,accountId:Boolean})
const emit=defineEmits(['update:modelValue'])
const {apiFetch}=useApi()
const query=ref(''),items=ref([]),busy=ref(false),message=ref(''),chosen=ref(null)
const title=computed(()=>props.kind==='driver'?'راننده':'مسافر')
const label=item=>[item.first_name,item.last_name].filter(Boolean).join(' ')||'بدون نام'
async function search(){
 if(busy.value)return
 items.value=[];message.value=''
 if(query.value.trim().length<2){message.value='حداقل دو نویسه از نام یا شماره را وارد کنید.';return}
 busy.value=true
 try{
  const search=new URLSearchParams({search:query.value.trim(),limit:'20'})
  if(props.kind!=='driver')search.set('role','passenger')
  const res=await apiFetch((props.kind==='driver'?'/api/drivers':'/api/users')+'?'+search)
  const data=await res.json()
  if(!res.ok)throw new Error(data.error||'جست‌وجو انجام نشد.')
  items.value=(props.kind==='driver'?data.drivers:data.users)||[]
  if(!items.value.length)message.value='نتیجه‌ای پیدا نشد.'
 }catch(e){message.value=e.message}
 finally{busy.value=false}
}
function choose(person){chosen.value=person;items.value=[];emit('update:modelValue',(props.accountId&&props.kind==='driver'?person?.user_id:person?.id)||'')}
</script>
<template>
 <div class="report-person">
  <div v-if="chosen">{{ title }} انتخاب‌شده</div>
  <div v-if="chosen" class="selected-person">
   <span>{{ title }}: {{ label(chosen) }} · <bdi>{{ chosen.phone }}</bdi></span>
   <button type="button" class="btn btn-sm btn-outline-secondary" @click="choose(null)">پاک کردن</button>
  </div>
  <template v-else>
   <label class="d-block">انتخاب {{ title }}
    <input v-model="query" type="search" class="form-control" autocomplete="off" placeholder="نام یا شماره موبایل" @keydown.enter.prevent="search" />
   </label>
   <button type="button" class="btn btn-sm btn-outline-primary mt-1" :disabled="busy" @click="search">{{ busy?'در حال جست‌وجو…':'جست‌وجو و انتخاب' }}</button>
   <p v-if="message" class="small mt-1" role="status">{{ message }}</p>
   <div v-if="items.length" class="people-results">
    <button v-for="person in items" :key="person.id" type="button" class="btn btn-light d-block w-100 text-end" @click="choose(person)">{{ label(person) }} · <bdi>{{ person.phone }}</bdi></button>
   </div>
  </template>
 </div>
</template>
<style scoped>
.people-results{max-height:12rem;overflow:auto;margin-top:.35rem;border:1px solid #d5e6de;border-radius:.5rem}.selected-person{display:flex;justify-content:space-between;align-items:center;gap:.5rem;background:#edf6f1;padding:.4rem .65rem;border:1px solid #d5e6de;border-radius:.5rem;min-height:3.25rem}.selected-person span{min-width:0;overflow-wrap:anywhere}.selected-person button{flex-shrink:0}
</style>
