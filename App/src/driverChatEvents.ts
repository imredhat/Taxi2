import {useEffect} from 'react';
import {AppState} from 'react-native';
import {createAudioPlayer} from 'expo-audio';
import {io} from 'socket.io-client';
import {API_URL} from './utils';
import {storage} from './storage';
import {driverApi} from './driverApi';
import {connectDriverPush} from './driverPush';
import * as Location from 'expo-location';
import {updateDriverFix} from './driverLocation';

const listeners=new Set<(id:string|null)=>void>();
export function onDriverChatMessage(listener:(id:string|null)=>void){
 listeners.add(listener);
 return()=>{listeners.delete(listener);};
}

export function useDriverChatEvents(active:boolean,navigation:any){
 useEffect(()=>{
  if(!active)return;
  let live=true, retry:ReturnType<typeof setTimeout>|undefined,delay=1500;
  const seen=new Set<string>();
  const player=createAudioPlayer(require('../assets/chat-chime.wav'));
  const socket=io(API_URL,{path:'/dispatch/socket.io',transports:['websocket'],autoConnect:false,timeout:6000});
  let fix:Location.LocationObject|null=null,candidate:Location.LocationObject|null=null;
  let locationSubscription:Location.LocationSubscription|undefined;
  let sending=false;
  void (async()=>{
   const permission=await Location.requestForegroundPermissionsAsync();
   if(!live||!permission.granted)return;
   void Location.getLastKnownPositionAsync({maxAge:15000,requiredAccuracy:150}).then(last=>{if(live&&last&&!fix)fix=last;}).catch(()=>{});
   locationSubscription=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:3000,distanceInterval:0},next=>{
    const result=updateDriverFix(fix,candidate,next);
    fix=result.position;candidate=result.pending;
   });
   if(!live)locationSubscription.remove();
   else void Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}).then(next=>{
    if(!live)return;
    const result=updateDriverFix(fix,candidate,next);
    fix=result.position;candidate=result.pending;
   }).catch(()=>{});
  })().catch(()=>console.warn('دریافت موقعیت راننده انجام نشد. دسترسی موقعیت و GPS را بررسی کنید.'));
  const locationTimer=setInterval(()=>{
   if(!live||sending||!socket.connected||AppState.currentState!=='active'||!fix||Date.now()-fix.timestamp>15000)return;
   sending=true;
   socket.timeout(2500).emit('driver:location',{lat:fix.coords.latitude,lng:fix.coords.longitude},(error:Error|null,accepted:boolean)=>{
    sending=false;
    if(error||!accepted)console.warn('سرور موقعیت راننده را دریافت نکرد.');
   });
  },3000);
  const open=(id:string)=>{
   if(live&&navigation.isReady()&&navigation.getCurrentRoute()?.name!=='PassengerChat'){
    navigation.navigate('PassengerChat',{id});
   }
  };
  const receive=({rideId,messageId}:{rideId:string;messageId:string})=>{
   if(!live||typeof rideId!=='string'||typeof messageId!=='string'||seen.has(messageId))return;
   seen.add(messageId);
   if(seen.size>150)seen.delete(seen.values().next().value!);
   for(const listener of listeners)listener(rideId);
   if(AppState.currentState==='background'||AppState.currentState==='inactive')return;
   void player.seekTo(0).then(()=>{if(live)player.play();}).catch(()=>{});
   open(rideId);
  };
  const stopPush=connectDriverPush(id=>{
   if(!live)return;
   void driverApi.trip(id).then(({trip})=>{if(trip.can_contact)open(id);}).catch(()=>{});
  },receive);
  socket.on('chat:message',receive);
  const reconnect=()=>{
   if(!live||socket.active||retry)return;
   retry=setTimeout(()=>{retry=undefined;if(live)socket.connect();},delay+Math.random()*800);
   delay=Math.min(delay*2,60000);
  };
  socket.on('connect',()=>{delay=1500;for(const listener of listeners)listener(null);});
  socket.on('disconnect',reconnect).on('connect_error',reconnect);
  void storage.getItem('auth_token').then(token=>{
   if(live&&token){socket.auth={token};socket.connect();}
  }).catch(()=>{});
  return()=>{live=false;clearTimeout(retry);clearInterval(locationTimer);locationSubscription?.remove();socket.disconnect();stopPush();player.remove();};
 },[active,navigation]);
}
