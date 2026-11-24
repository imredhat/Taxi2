const test=require('node:test');
const assert=require('node:assert/strict');
const pool=require('../app/models/db');
const locations=require('../app/services/driverLocationBuffer');

test('location buffer keeps concurrent updates and retries failed database writes',async()=>{
 const data={};
 const redis={
  hSet:async(key,id,value)=>{data[id]=value;},
  hGetAll:async()=>({...data}),
  eval:async(script,{arguments:[id,value]})=>{if(data[id]===value)delete data[id];},
 };
 const previous=pool.connect;
 let fail=false;
 let writes=0;
 pool.connect=async()=>({
  query:async(sql)=>{
   if(sql.includes('pg_try'))return {rows:[{acquired:true}]};
   if(sql.includes('INSERT INTO')){
    writes++;
    if(fail)throw new Error('database unavailable');
    await locations.save(redis,'driver',{lat:36,lng:52});
   }
   return {rows:[]};
  },
  release(){},
 });
 try{
  assert.equal(await locations.save(redis,'driver',{lat:91,lng:51}),false);
  assert.equal(await locations.save(redis,'driver',{lat:35,lng:51}),true);
  await locations.flush(redis);
  assert.equal(JSON.parse(data.driver).lat,36);
  fail=true;
  await assert.rejects(locations.flush(redis),/database unavailable/);
  assert.equal(JSON.parse(data.driver).lat,36);
  assert.equal(writes,2);
 }finally{pool.connect=previous;}
});
