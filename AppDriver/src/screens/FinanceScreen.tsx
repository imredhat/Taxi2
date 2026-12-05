import React,{useCallback,useState} from 'react';
import {ActivityIndicator,ScrollView,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import DriverShell from '../components/DriverShell';
import {DriverFinance,DriverFinanceRequests,driverApi,errorText,toman,tripTime} from '../driverApi';
import {row,ui} from '../driverStyles';

export default function FinanceScreen({navigation}:any){
 const [data,setData]=useState<DriverFinance|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 const [requests,setRequests]=useState<DriverFinanceRequests|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [edit,setEdit]=useState(false),[card,setCard]=useState(''),[shaba,setShaba]=useState(''),[amount,setAmount]=useState('');
 const digits=(s:string)=>s.replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
 const status=(s:string)=>({pending:'در انتظار بررسی',approved:'تأیید شده',rejected:'رد شده',processing:'در حال پردازش',completed:'تسویه شده'}[s]||s);
 const input={borderWidth:1,borderColor:'#ccdcd5',borderRadius:10,minHeight:44,paddingHorizontal:10,textAlign:'left' as const,color:'#17212a'};
 async function submit(action:'bank'|'withdraw'){
  if(busy)return;
  const value=digits(amount).trim();
  if(action==='withdraw'&&(!/^\d{1,11}$/.test(value)||BigInt(value)<=0n)){setError('مبلغ برداشت را به تومان وارد کنید.');return;}
  setBusy(true);setError('');setMessage('');
  try{
   if(action==='bank'){await driverApi.changeBank(shaba,card);setEdit(false);}
   else{await driverApi.withdraw((BigInt(value)*10n).toString());setAmount('');}
   setMessage('درخواست برای بررسی مدیر ثبت شد.');
   setAttempt(v=>v+1);
  }catch(e){setError(errorText(e));}finally{setBusy(false);}
 }
 useFocusEffect(useCallback(()=>{
  let live=true;setError('');
  driverApi.finance().then(result=>{if(live)setData(result);}).catch(err=>{if(live)setError(errorText(err));});
  driverApi.financeRequests().then(result=>{if(live)setRequests(result);}).catch(err=>{if(live)setError(errorText(err));});
  return()=>{live=false;};
 },[attempt]));
 return <DriverShell navigation={navigation} title="مالی" active="Finance">
  <ScrollView contentContainerStyle={ui.body} keyboardShouldPersistTaps="handled">
   {!data&&!error&&<ActivityIndicator color="#07846c"/>}
   {!!error&&<View style={ui.card}><Text accessibilityRole="alert" style={ui.error}>{error}</Text><TouchableOpacity onPress={()=>setAttempt(value=>value+1)}><Text style={ui.link}>تلاش مجدد</Text></TouchableOpacity></View>}
   {data&&<>
    <View style={[ui.card,{backgroundColor:'#07846c',borderColor:'#07846c',padding:22}]}>
     <View style={{...row,alignItems:'center',gap:8}}><MaterialCommunityIcons name="wallet-outline" size={23} color="#fff"/><Text style={[ui.text,{color:'#fff'}]}>موجودی کیف پول</Text></View>
     <Text style={[ui.title,{color:'#fff',fontSize:25}]}>{toman(data.balance||'0')} تومان</Text>
    </View>
    {!!message&&<Text accessibilityRole="alert" style={ui.text}>{message}</Text>}
    {requests&&<>
     <View style={ui.card}>
      <Text style={ui.title}>حساب بانکی فعال</Text>
      <Text style={ui.text}>شماره شبا · {requests.bank.shaba||'ثبت نشده'}</Text>
      <Text style={ui.text}>شماره کارت · {requests.bank.card||'ثبت نشده'}</Text>
      {requests.change&&<Text style={ui.muted}>درخواست تغییر: {status(requests.change.status)}{requests.change.reason?' · '+requests.change.reason:''}</Text>}
      {requests.change?.status==='pending'&&<Text style={ui.muted}>شبای پیشنهادی: {requests.change.shaba} · کارت: {requests.change.card}</Text>}
      {requests.change?.status!=='pending'&&<TouchableOpacity onPress={()=>{setCard(requests.bank.card||'');setShaba(requests.bank.shaba||'');setEdit(!edit);}}><Text style={ui.link}>{edit?'انصراف':'درخواست تغییر حساب'}</Text></TouchableOpacity>}
      {edit&&<>
       <TextInput value={shaba} onChangeText={setShaba} autoCapitalize="characters" maxLength={34} placeholder="شماره شبا" accessibilityLabel="شماره شبا" style={input}/>
       <TextInput value={card} onChangeText={setCard} keyboardType="number-pad" maxLength={19} placeholder="شماره کارت" accessibilityLabel="شماره کارت" style={input}/>
       <TouchableOpacity style={ui.button} disabled={busy} onPress={()=>submit('bank')}><Text style={ui.buttonText}>ارسال برای تأیید مدیر</Text></TouchableOpacity>
      </>}
     </View>
     <View style={ui.card}>
      <Text style={ui.title}>برداشت وجه</Text>
      <Text style={ui.text}>قابل برداشت: {toman(requests.available)} تومان</Text>
      <Text style={ui.muted}>برداشت به شبای فعال انجام می‌شود. مبلغ درخواست تا بررسی مدیر در کیف پول رزرو می‌ماند.</Text>
      <TextInput value={amount} onChangeText={setAmount} keyboardType="number-pad" maxLength={11} placeholder="مبلغ به تومان" accessibilityLabel="مبلغ برداشت به تومان" style={input}/>
      <TouchableOpacity style={ui.button} disabled={busy} onPress={()=>submit('withdraw')}><Text style={ui.buttonText}>ثبت درخواست برداشت</Text></TouchableOpacity>
     </View>
     <Text style={ui.title}>درخواست‌های برداشت اخیر</Text>
     {!requests.withdrawals.length&&<Text style={ui.muted}>درخواست برداشتی ثبت نشده است.</Text>}
     {requests.withdrawals.map(item=><View key={item.id} style={ui.card}><Text style={ui.text}>{toman(item.amount)} تومان · {status(item.status)}</Text><Text style={ui.muted}>{tripTime(item.created_at)}</Text>{!!item.rejection_reason&&<Text style={ui.error}>{item.rejection_reason}</Text>}{!!item.transfer_reference&&<Text style={ui.muted}>پیگیری: {item.transfer_reference}</Text>}</View>)}
    </>}
    <Text style={ui.title}>آخرین تراکنش‌ها</Text>
    {!data.transactions?.length&&<View style={ui.card}><Text style={ui.text}>هنوز تراکنشی ثبت نشده است.</Text></View>}
    {data.transactions?.map(item=><View key={item.id} style={[ui.card,{backgroundColor:item.type==='commission'?'#fff1f0':'#e1f6f0'}]}>
     <View style={{...row,justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:8}}>
      <Text style={ui.text}>{item.description_fa}</Text>
      <Text style={[ui.text,{color:item.type==='commission'?'#b42318':'#07846c'}]}>{toman(item.amount)} تومان</Text>
     </View>
     {!!item.ride_id&&<Text selectable style={ui.muted}>شناسهٔ سفر · {`\u2066${item.ride_id}\u2069`}</Text>}
     <Text style={ui.muted}>{tripTime(item.created_at)}</Text>
    </View>)}
   </>}
  </ScrollView>
 </DriverShell>;
}
