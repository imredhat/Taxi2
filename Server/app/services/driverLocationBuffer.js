const pool=require('../models/db');
const key='taxi2:driver-locations';
let client;

async function save(redis,driverId,point){
 if(!Number.isFinite(point?.lat)||!Number.isFinite(point?.lng)||Math.abs(point.lat)>90||Math.abs(point.lng)>180)return false;
 const value=JSON.stringify({lat:point.lat,lng:point.lng,updated_at:new Date().toISOString()});
 await redis.hSet(key,driverId,value);
 if(redis.set)await redis.set(`${key}:${driverId}`,value,{EX:300});
 return true;
}

async function flush(redis){
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const {rows:[lock]}=await db.query("SELECT pg_try_advisory_xact_lock(hashtextextended('driver-location-flush',0)) AS acquired");
  if(!lock.acquired){await db.query('COMMIT');return;}
  // ponytail: scan the pending hash once per flush. Move to a queue if pending drivers exceed memory capacity.
  const pending=await redis.hGetAll(key);
  const entries=Object.entries(pending);
  for(let offset=0;offset<entries.length;offset+=500){
   const rows=entries.slice(offset,offset+500).map(([driver_id,value])=>({driver_id,...JSON.parse(value)}));
   await db.query(`INSERT INTO driver_locations(driver_id,location,updated_at)
    SELECT p.driver_id,ST_SetSRID(ST_MakePoint(p.lng,p.lat),4326)::geography,p.updated_at
    FROM jsonb_to_recordset($1::jsonb) AS p(driver_id uuid,lat float8,lng float8,updated_at timestamptz)
    JOIN driver_profiles d ON d.id=p.driver_id
    ON CONFLICT(driver_id) DO UPDATE SET location=EXCLUDED.location,updated_at=EXCLUDED.updated_at
    WHERE driver_locations.updated_at<EXCLUDED.updated_at`,[JSON.stringify(rows)]);
  }
  await db.query('COMMIT');
  for(const [id,value] of entries)await redis.eval(`if redis.call('HGET',KEYS[1],ARGV[1])==ARGV[2] then return redis.call('HDEL',KEYS[1],ARGV[1]) end return 0`,{keys:[key],arguments:[id,value]});
 }catch(error){await db.query('ROLLBACK');throw error;}
 finally{db.release();}
}

function start(redis){
 client=redis;
 let running=false;
 const timer=setInterval(async()=>{
  if(running||!redis.isReady)return;
  running=true;
  try{await flush(redis);}catch(error){console.error('Driver location flush:',error.code||error.name);}
  finally{running=false;}
 },30000);
 timer.unref();
 return()=>clearInterval(timer);
}
async function latest(driverId){
 if(!client?.isReady)return null;
 try{
  const value=await client.withCommandOptions({signal:AbortSignal.timeout(750)}).get(`${key}:${driverId}`);
  return value?JSON.parse(value):null;
 }catch{return null;}
}
module.exports={save,flush,start,key,latest};
