import React,{useCallback,useRef,useState} from 'react';
import {ActivityIndicator,Linking,Modal,ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from '@expo/vector-icons/MaterialCommunityIcons';
import * as Location from 'expo-location';
import OfferMap from './OfferMap';
import {onDriverChatMessage} from '../driverChatEvents';
import {useFocusEffect} from '@react-navigation/native';
import {Coordinates,DriverTripDetails,Point,carClassLabel,driverApi,errorText,numberFa,toman,tripTime} from '../driverApi';
import {row,ui} from '../driverStyles';

const statuses:Record<string,[string,string,string]> = {
 accepted:['پذیرفته‌شده','#07846c','#eaf8f4'],arriving:['در مسیر مبدأ','#1d4ed8','#eff6ff'],
 arrived:['رسیده به مبدأ','#1d4ed8','#eff6ff'],in_progress:['در حال انجام','#1d4ed8','#eff6ff'],
 completed:['تکمیل‌شده','#166534','#ecfdf3'],cancelled:['لغوشده','#b42318','#fff1f0'],
 expired:['منقضی‌شده','#52615e','#eef3f1'],pending:['در انتظار','#92400e','#fff5d6'],
};
const paymentStatuses:Record<NonNullable<DriverTripDetails['payment_status']>,[string,string,string]>={
 pending:['پرداخت‌نشده','#92400e','#fff5d6'],processing:['در حال پردازش','#1d4ed8','#eff6ff'],
 completed:['پرداخت‌شده','#166534','#dcfce7'],failed:['پرداخت ناموفق','#b42318','#fff1f0'],
 refunded:['بازپرداخت‌شده','#6b21a8','#f3e8ff'],
};

type Props = {
 trip:DriverTripDetails;
 navigation:any;
 onClose?:()=>void;
 onTripUpdate?:(trip:DriverTripDetails)=>void;
};

export function ActiveTripDetails({trip:initialTrip,navigation,onClose,onTripUpdate}:Props){
 const [trip,setTripState]=useState<DriverTripDetails>(initialTrip);
 const [position,setPosition]=useState<Coordinates|null>(null);
 const [pickupMetrics,setPickupMetrics]=useState<{id:string;minutes:number|null;meters:number|null}|null>(null);
 const approachingPickup=trip?.stops_reached===0&&trip.can_contact;
 const [actionError,setActionError]=useState(''),[calling,setCalling]=useState(false);
 const [reaching,setReaching]=useState(false);
 const mutation=useRef(false), revision=useRef(0);
 const id=trip.id;
 const insets=useSafeAreaInsets();

 const setTrip = (updater: DriverTripDetails | ((prev: DriverTripDetails) => DriverTripDetails)) => {
  const newTrip = typeof updater === 'function' ? updater(trip) : updater;
  setTripState(newTrip);
  onTripUpdate?.(newTrip);
 };

 useFocusEffect(useCallback(()=>{
  let live=true;
  Location.getForegroundPermissionsAsync().then(async permission=>{
   if(!live||!permission.granted)return null;
   const last=await Location.getLastKnownPositionAsync({maxAge:120000,requiredAccuracy:500});
   return last??(live&&approachingPickup?Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}):null);
  }).then(fix=>{if(live&&fix)setPosition({lat:fix.coords.latitude,lng:fix.coords.longitude});}).catch(()=>{});
  return()=>{live=false;};
 },[id,approachingPickup]));

 useFocusEffect(useCallback(()=>{
  if(!approachingPickup||!position)return;
  let live=true;
  driverApi.pickupMetrics(id,position).then(({minutes,meters})=>{
   if(live)setPickupMetrics({id,minutes:minutes[0],meters:meters[0]});
  }).catch(()=>{if(live)setPickupMetrics(null);});
  return()=>{live=false;};
 },[id,approachingPickup,position]));

 const callPassenger=async()=>{
  if(!trip?.can_contact||calling)return;
  setCalling(true);setActionError('');
  try{
   const {phone}=await driverApi.contact(trip.id);
   await Linking.openURL(`tel:${phone}`);
  }catch(err){setActionError(errorText(err));}
  finally{setCalling(false);}
 };

 const directions=async(point:Point)=>{
  setActionError('');
  try{
   const target=encodeURIComponent(`${point.lat},${point.lng}`);
   await Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${target}&travelmode=driving&dir_action=navigate`);
  }catch{setActionError('باز کردن مسیریاب انجام نشد.');}
 };

 const [choosing,setChoosing]=useState(false),[reason,setReason]=useState('');
 const [cancelling,setCancelling]=useState(false),[cancelError,setCancelError]=useState('');
 const cancelTrip=async()=>{
  if(mutation.current||!reason||!trip)return;
  mutation.current=true;
  setCancelling(true);setCancelError('');
  try{
   await driverApi.cancelTrip(trip.id,reason);
   revision.current++;
   setChoosing(false);
   onClose?.();
  }catch(err){setCancelError(errorText(err));}
  finally{mutation.current=false;setCancelling(false);}
 };

 useFocusEffect(useCallback(()=>{
  let live=true;
  let sequence=0;
  const load=()=>{
   const current=++sequence;
   const requestedRevision=revision.current;
   void driverApi.trip(id).then(({trip:updated})=>{
    if(!live||current!==sequence||requestedRevision!==revision.current)return;
    if(updated.status==='cancelled'){
     onClose?.();
     return;
    }
    setTrip(t=>t?.id===id?{...t,...updated}:t);
   })
    .catch(err=>{if(live&&current===sequence)setActionError(errorText(err));});
  };
  load();
  const unsubscribe=onDriverChatMessage(rideId=>{if(live&&(rideId===null||rideId===id))load();});
  return()=>{live=false;unsubscribe();};
 },[id]));

 const [label,color,background]=statuses[trip?.status||'']||['در حال بررسی','#52615e','#eef3f1'];
 const [paymentLabel,paymentColor,paymentBackground]=(trip?.payment_status&&paymentStatuses[trip.payment_status])||['نامشخص','#52615e','#eef3f1'];
 const stops=trip?[
  ...trip.starts.map((point,index)=>({point,kind:'pickup',label:trip.starts.length>1?`مبدأ ${numberFa(index+1)}`:'مبدأ'})),
  ...(trip.waypoints||[]).map((point,index)=>({point,kind:'waypoint',label:`توقف ${numberFa(index+1)}`})),
  ...trip.ends.map((point,index)=>({point,kind:'destination',label:trip.ends.length>1?`مقصد ${numberFa(index+1)}`:'مقصد'})),
 ]:[];
 const activeIndex=trip?.can_contact?trip.stops_reached:-1;
 const showStopMetrics=trip?.status!=='completed'&&trip?.status!=='cancelled';
 const nextStop=stops[activeIndex];
 const canNavigate=nextStop&&Number.isFinite(nextStop.point.lat)&&Number.isFinite(nextStop.point.lng)
  &&Math.abs(nextStop.point.lat)<=90&&Math.abs(nextStop.point.lng)<=180;
 const finishing=nextStop?.kind==='destination'&&activeIndex===stops.length-1;
 const actionLabel=finishing?'پایان سفر':`رسیدم به ${nextStop?.label}`;
 const reachStop=async()=>{
  if(mutation.current||!trip||!nextStop)return;
  mutation.current=true;
  setReaching(true);setActionError('');
  try{
   const {trip:progress}=await driverApi.reachStop(trip.id,activeIndex);
   revision.current++;
   setTrip(t=>t?.id===trip.id?{...t,...progress,
    ...(progress.status==='completed'?{can_contact:false,passenger_name:null,passenger_notes:null,cancellation_options:[]}:{}),
   }:t);
  }catch(err){setActionError(errorText(err));}
  finally{mutation.current=false;setReaching(false);}
 };

 return (
  <View style={detailStyles.container}>
   <ScrollView style={detailStyles.scroll} contentContainerStyle={detailStyles.content}>
    <View pointerEvents="none" style={detailStyles.map}>
     <OfferMap fixed position={position} offer={nextStop?{
      starts:nextStop.kind==='pickup'?[nextStop.point]:[],
      ends:nextStop.kind==='destination'?[nextStop.point]:[],
      waypoints:nextStop.kind==='waypoint'?[nextStop.point]:[],coordinates:[],activeStopLabel:nextStop.label,
     }:trip} fitRoute/>
    </View>
    <View style={detailStyles.summary}>
     <View style={detailStyles.summaryTop}>
      <View style={detailStyles.summaryTop}>
       <Text style={[detailStyles.statusBadge,{color,backgroundColor:background}]}>{label}</Text>
       <Text style={[detailStyles.statusBadge,{color:paymentColor,backgroundColor:paymentBackground}]}>{paymentLabel}</Text>
      </View>
      <Text style={detailStyles.schedule}>{tripTime(trip.scheduled_at||trip.created_at)}</Text>
     </View>
     <View style={detailStyles.summaryTop}>
      <Text style={detailStyles.fare}>{trip.fare==null?'کرایه تعیین نشده':`${toman(trip.fare)} تومان`}</Text>
      <Text style={detailStyles.schedule}>{carClassLabel(trip.car_class)}</Text>
     </View>
     {trip.driver_share!=null&&<Text style={detailStyles.schedule}>سهم شما: {toman(trip.driver_share)} تومان</Text>}
    </View>
    {trip.can_contact&&<View style={detailStyles.passenger}>
     <View style={detailStyles.passengerAvatar}><Icon name="account-outline" size={21} color="#c1ebdb"/></View>
     <View style={detailStyles.passengerIdentity}>
      {!!trip.passenger_name&&<Text style={detailStyles.passengerRole}>مسافر</Text>}
      <Text style={detailStyles.passengerName}>{trip.passenger_name||'مسافر'}</Text>
     </View>
     <TouchableOpacity accessibilityRole="button" accessibilityLabel="تماس با مسافر" disabled={calling}
      accessibilityState={{disabled:calling,busy:calling}} style={detailStyles.passengerAction} onPress={callPassenger}>
     {calling?<ActivityIndicator size="small" color="#e5f8ee"/>:<Icon name="phone-outline" size={20} color="#e5f8ee"/>}
     </TouchableOpacity>
     <TouchableOpacity accessibilityRole="button" accessibilityLabel={trip.unread_count>0?"چت با مسافر، پیام خوانده‌نشده":"چت با مسافر"} style={detailStyles.passengerAction}
      onPress={()=>navigation.navigate('PassengerChat',{id:trip.id})}>
     <Icon name="message-text-outline" size={20} color="#e5f8ee"/>
     {trip.unread_count>0&&<View style={detailStyles.unreadDot}/>}
     </TouchableOpacity>
    </View>}
    <View style={detailStyles.itinerary}>
     {stops.map(({point,kind,label},index)=>{
      const destination=kind==='destination';
      const pickup=pickupMetrics?.id===trip.id?pickupMetrics:null;
      const minutes=index===0?pickup?.minutes:trip.route_metrics?.minutes[index-1];
      const meters=index===0?pickup?.meters:trip.route_metrics?.meters[index-1];
      return <View key={label} style={detailStyles.stop}>
       <View style={detailStyles.track}>
        {index<stops.length-1&&<View style={detailStyles.trackLine}/>}
        <View style={[detailStyles.pin,destination&&detailStyles.endPin]}>
         <Icon name={trip.status==='completed'||(activeIndex>=0&&index<activeIndex)?'check':destination?'flag-variant-outline':kind==='pickup'?'map-marker-outline':'circle-small'} size={16} color={destination?'#92510f':'#08745e'}/>
        </View>
       </View>
       <View style={detailStyles.stopCopy}>
        <Text style={[detailStyles.stopLabel,destination&&detailStyles.endLabel]}>{label}</Text>
        <Text style={ui.text}>
         {point.address||'آدرس ثبت نشده'}
         {showStopMetrics&&minutes!=null&&<Text style={detailStyles.stopMetric}>{` (${numberFa(minutes)} دقیقه)`}</Text>}
         {showStopMetrics&&meters!=null&&<Text style={detailStyles.stopMetric}>{` (${numberFa(Math.round(meters/10)/100)} کیلومتر)`}</Text>}
        </Text>
       </View>
      </View>;
     })}
    </View>
    <View style={detailStyles.facts}>
     {trip.passenger_count!=null&&<TripFact icon="account-multiple-outline" label={`${numberFa(trip.passenger_count)} مسافر`}/>}
     {trip.luggage_count!=null&&<TripFact icon="bag-personal-outline" label={`${numberFa(trip.luggage_count)} بار دستی`}/>}
     {trip.bag_count!=null&&<TripFact icon="bag-suitcase-outline" label={`${numberFa(trip.bag_count)} چمدان`}/>}
     {trip.has_animals===true&&<TripFact icon="paw" label="حیوان همراه"/>}
     {trip.distance_km!=null&&<TripFact icon="map-marker-distance" label={`${numberFa(Number(trip.distance_km))} کیلومتر`}/>}
    </View>
    {!!trip.passenger_notes&&<View style={ui.card}><Text style={ui.muted}>توضیحات مسافر</Text><Text style={ui.text}>{trip.passenger_notes}</Text></View>}
    {!!trip.cancellation_label&&<View style={ui.card}><Text style={ui.text}>دلیل لغو · {trip.cancellation_label}</Text></View>}
    <Modal visible={choosing&&!!trip.cancellation_options?.length} transparent animationType="fade"
     onRequestClose={()=>{if(!cancelling){setChoosing(false);setReason('');setCancelError('');}}}>
     <View style={detailStyles.modalBackdrop}>
      <View accessibilityViewIsModal style={detailStyles.modalCard}>
       <ScrollView contentContainerStyle={detailStyles.modalBody}>
        <Text style={ui.title}>دلیل لغو سفر</Text>
        {trip.cancellation_options.map(option=><TouchableOpacity key={option.id} accessibilityRole="radio"
         accessibilityState={{checked:reason===option.id,disabled:cancelling}} disabled={cancelling}
         style={{...row,gap:10,alignItems:'center',paddingHorizontal:11,minHeight:44,borderRadius:11,
          backgroundColor:reason===option.id?'#fff1f0':'#f4f7f5'}}
         onPress={()=>{setReason(option.id);setCancelError('');}}>
         <View style={{width:16,height:16,borderRadius:8,borderWidth:reason===option.id?5:1,borderColor:reason===option.id?'#b42318':'#52615e'}}/>
         <Text style={ui.text}>{option.label}</Text>
        </TouchableOpacity>)}
        {!!cancelError&&<Text accessibilityRole="alert" style={ui.error}>{cancelError}</Text>}
        <View style={{...row,alignItems:'center',gap:12}}>
         <TouchableOpacity accessibilityRole="button" disabled={!reason||cancelling} onPress={cancelTrip}
          style={[ui.button,{flex:1,backgroundColor:'#b42318',opacity:reason&&!cancelling?1:0.5}]}>
          <Text style={ui.buttonText}>{cancelling?'در حال لغو…':'تأیید لغو سفر'}</Text>
         </TouchableOpacity>
         <TouchableOpacity accessibilityRole="button" disabled={cancelling} onPress={()=>{setChoosing(false);setReason('');setCancelError('');}}>
          <Text style={ui.link}>بازگشت</Text>
         </TouchableOpacity>
        </View>
       </ScrollView>
      </View>
     </View>
    </Modal>
    {!!actionError&&<Text accessibilityRole="alert" style={detailStyles.actionError}>{actionError}</Text>}
    {nextStop&&<View style={[detailStyles.fixedFooter,{bottom:insets.bottom}]}>
      <View style={detailStyles.footerRow}>
       <View style={detailStyles.stopCopyFooter}>
        <Text style={detailStyles.stopLabel}>{nextStop.label}</Text>
        <Text style={ui.text} numberOfLines={2}>{nextStop.point.address||'آدرس ثبت نشده'}</Text>
       </View>
       {canNavigate&&<TouchableOpacity accessibilityRole="button" accessibilityLabel={`مسیریابی تا ${nextStop.label}`}
        style={detailStyles.navigate} onPress={()=>directions(nextStop.point)}>
        <Icon name="navigation-variant-outline" size={20} color="#086d58"/>
       </TouchableOpacity>}
      </View>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{busy:reaching,disabled:reaching}}
       disabled={reaching} style={[ui.button,detailStyles.reachButton]} onPress={reachStop}>
      {reaching?<ActivityIndicator color="#fff"/>:<Text style={ui.buttonText}>{actionLabel}</Text>}
      </TouchableOpacity>
    </View>}
   </ScrollView>
  </View>
 );
}

function TripFact({icon,label}:{icon:React.ComponentProps<typeof Icon>['name'];label:string}){
 return <View style={detailStyles.fact}><Icon name={icon} size={15} color="#08745e"/><Text style={ui.muted}>{label}</Text></View>;
}

const detailStyles=StyleSheet.create({
 container:{flex:1,backgroundColor:'#f4f8f5'},
 scroll:{flex:1,backgroundColor:'#f4f8f5'},
 content:{padding:12,gap:12,paddingBottom:140},
 map:{height:224,overflow:'hidden',borderRadius:22,backgroundColor:'#deeee6',borderWidth:1,borderColor:'#cfdfd5',marginHorizontal:12},
 unreadDot:{position:'absolute',top:7,right:7,width:9,height:9,borderRadius:5,backgroundColor:'#ffbd78',borderWidth:1,borderColor:'#235247'},
 summary:{backgroundColor:'#10392f',borderRadius:17,paddingHorizontal:13,paddingVertical:9,gap:5},
 summaryTop:{...row,alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:6},
 statusBadge:{...ui.muted,borderRadius:8,paddingHorizontal:8,paddingVertical:2},
 schedule:{...ui.muted,color:'#c1ebdb'},
 fare:{...ui.title,color:'#fff',fontFamily:'Estedad-ExtraBold',fontSize:20},
 itinerary:{backgroundColor:'#fff',borderColor:'#e0ebe4',borderWidth:1,borderRadius:17,paddingVertical:5,paddingHorizontal:9},
 stop:{...row,alignItems:'center',gap:7,minHeight:52},
 track:{width:28,alignItems:'center',paddingTop:10},
 trackLine:{position:'absolute',width:1,top:30,bottom:-12,backgroundColor:'#c7ddd1'},
 pin:{width:26,height:26,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:'#e0f4e9'},
 endPin:{backgroundColor:'#fff0d9'},
 stopCopy:{flex:1,minWidth:0,paddingVertical:6},
 stopLabel:{...ui.muted,color:'#086d58',fontFamily:'Estedad-Bold'},
 stopMetric:{color:'#086d58',fontFamily:'Estedad-Bold'},
 endLabel:{color:'#92510f'},
 navigate:{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:'#edf6ef'},
 passenger:{...row,alignItems:'center',gap:8,backgroundColor:'#10392f',borderRadius:17,padding:9},
 passengerAvatar:{width:37,height:37,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:'#235247'},
 passengerIdentity:{flex:1,minWidth:0},
 passengerRole:{...ui.muted,color:'#c1ebdb',fontSize:10,lineHeight:15},
 passengerName:{...ui.title,color:'#fff',fontSize:14},
 passengerAction:{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:'#235247'},
 modalBackdrop:{flex:1,alignItems:'center',justifyContent:'center',padding:18,backgroundColor:'rgba(13,35,29,0.5)'},
 modalCard:{width:'100%',maxWidth:400,maxHeight:'90%',backgroundColor:'#fff',borderRadius:20,overflow:'hidden'},
 modalBody:{gap:8,padding:14},
 facts:{...row,flexWrap:'wrap',gap:5},
 fact:{...row,alignItems:'center',gap:4,backgroundColor:'#e9f3ed',paddingHorizontal:8,paddingVertical:4,borderRadius:9},
 actionError:{...ui.error,paddingHorizontal:12,paddingTop:4},
 footerCard:{backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#e0ebe4',borderRadius:16,padding:12,gap:8,marginTop:8},
 footerRow:{...row,alignItems:'center',justifyContent:'space-between',gap:8},
 stopCopyFooter:{flex:1,minWidth:0,paddingVertical:6},
 reachButton:{minHeight:52,width:'100%'},
 fixedFooter:{position:'absolute',left:12,right:12,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#e0ebe4',borderRadius:16,padding:12,gap:8,paddingBottom:10},
});