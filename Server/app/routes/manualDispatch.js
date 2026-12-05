const router=require('express').Router();
const pool=require('../models/db');
const {verifyToken,verifyAdmin,verifyStaff}=require('../middleware/auth');
const {handler,fail,uuid,text,transaction}=require('../middleware/passenger');
const {createQuote}=require('../services/fareQuotes');
const {createManualDispatch}=require('../controllers/reservationController');

router.use(verifyToken,verifyAdmin,verifyStaff);
router.get('/places',handler(async(req,res)=>{
 const {q,lat,lng}=req.query;
 if(typeof q!=='string'||q.trim().length<2||q.length>120||typeof lat!=='string'||typeof lng!=='string'||!lat.trim()||!lng.trim()||!Number.isFinite(Number(lat))||!Number.isFinite(Number(lng))||Math.abs(Number(lat))>90||Math.abs(Number(lng))>180)fail(400,'عبارت جست‌وجو یا محدوده نقشه معتبر نیست.');
 const key=process.env.NESHAN_SERVICE_KEY;
 if(!key)fail(503,'کلید خدمات نشان روی سرور تنظیم نشده است.');
 const params=new URLSearchParams({term:q.trim(),lat,lng});
 const response=await fetch('https://api.neshan.org/v1/search?'+params,{headers:{'Api-Key':key},signal:AbortSignal.timeout(8000)}).catch(()=>null);
 if(!response?.ok)fail(502,'جست‌وجوی نشان در دسترس نیست؛ دوباره تلاش کنید.');
 const data=await response.json();
 const items=(Array.isArray(data.items)?data.items:[]).slice(0,12).flatMap(item=>{
  const {x:lng,y:lat}=item.location||{};
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return [];
  return [{lat,lng,title:String(item.title||''),address:String(item.address||item.title||'')}];
 });
 res.json({items});
}));
router.get('/address',handler(async(req,res)=>{
 const {lat,lng}=req.query;
 if(typeof lat!=='string'||typeof lng!=='string'||!lat.trim()||!lng.trim()||!Number.isFinite(Number(lat))||!Number.isFinite(Number(lng))||Math.abs(Number(lat))>90||Math.abs(Number(lng))>180)fail(400,'نقطه معتبر نیست.');
 const key=process.env.NESHAN_SERVICE_KEY;
 if(!key)fail(503,'کلید خدمات نشان روی سرور تنظیم نشده است.');
 const params=new URLSearchParams({lat,lng});
 const response=await fetch('https://api.neshan.org/v5/reverse?'+params,{headers:{'Api-Key':key},signal:AbortSignal.timeout(8000)}).catch(()=>null);
 if(!response?.ok)fail(502,'نشانی از نشان دریافت نشد.');
 const result=await response.json();
 if(result.status!=='OK'||typeof result.formatted_address!=='string'||!result.formatted_address.trim())fail(404,'نشانی این نقطه پیدا نشد.');
 res.json({address:result.formatted_address});
}));
router.get('/passengers',handler(async(req,res)=>{
 const q=req.query.q;
 if(typeof q!=='string'||q.trim().length<2||q.length>100)fail(400,'حداقل دو نویسه وارد کنید.');
 const result=await pool.query(`SELECT id,first_name,last_name,phone FROM users
 WHERE role='passenger' AND is_active AND NOT is_blocked
 AND strpos(lower(concat_ws(' ',first_name,last_name,phone)),lower($1))>0
 ORDER BY created_at DESC,id LIMIT 20`,[q.trim()]);
 res.json({items:result.rows});
}));
router.post('/passengers',handler(async(req,res)=>{
 const {phone,first_name,last_name}=req.body||{};
 if(typeof phone!=='string'||!/^09\d{9}$/.test(phone)||!text(first_name,1,100)||!text(last_name,1,100))fail(400,'نام، نام خانوادگی و موبایل معتبر وارد کنید.');
 const passenger=await transaction(async db=>{
  const {rows:[user]}=await db.query("INSERT INTO users(phone,first_name,last_name,role) VALUES($1,$2,$3,'passenger') RETURNING id,phone,first_name,last_name",[phone,first_name.trim(),last_name.trim()]);
  await db.query('INSERT INTO wallets(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING',[user.id]);
  return user;
 });
 res.status(201).json({passenger});
}));
async function selected(req){
 const id=req.body?.passengerId;
 if(!uuid(id))fail(400,'مسافر را انتخاب کنید.');
 const result=await pool.query("SELECT 1 FROM users WHERE id=$1 AND role='passenger' AND is_active AND NOT is_blocked",[id]);
 if(!result.rowCount)fail(404,'حساب فعال مسافر پیدا نشد.');
 return id;
}
router.post('/quote',handler(async(req,res)=>res.status(201).json(await createQuote(await selected(req),req.body))));
router.post('/dispatch',handler(async(req,res)=>{
 await selected(req);
 const mode=req.body.paymentMode;
 if(!['direct','receipt','link'].includes(mode))fail(400,'روش پرداخت معتبر نیست.');
 if(!req.body.clientReference?.startsWith?.('manual-'))fail(400,'شناسه درخواست معتبر نیست.');
 if(mode==='link'){
  if(process.env.SEP_SANDBOX==='true')fail(503,'لینک پرداخت نیاز به درگاه واقعی سامان دارد.');
  require('./manualPaymentLink').issue('configuration-check');
 }
 let receipt;
 if(mode==='receipt'){
  const {code,amount,paidAt,image}=req.body.receipt||{};
  const match=typeof image==='string'&&image.length<2800000&&image.match(/^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/);
  if(typeof code!=='string'||!/^[a-zA-Z0-9-]{4,100}$/.test(code)||typeof amount!=='string'||!/^\d{1,12}$/.test(amount)||typeof paidAt!=='string'||!Number.isFinite(Date.parse(paidAt))||Date.parse(paidAt)>Date.now()||!match)fail(400,'مبلغ، زمان، شماره پیگیری و تصویر فیش معتبر لازم است.');
  const bytes=Buffer.from(match[2],'base64'),mime=match[1];
  if(bytes.length>2097152||!(mime==='image/png'?bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a':bytes.subarray(0,3).toString('hex')==='ffd8ff'))fail(400,'تصویر فیش باید JPEG یا PNG و حداکثر ۲ مگابایت باشد.');
  receipt={code,amount,paidAt,mime,bytes};
 }
 return createManualDispatch(req,res,{mode,receipt});
}));
router.post('/:id/send-link',handler(async(req,res)=>{
 const {id}=req.params;
 if(!uuid(id))fail(400,'شناسه رزرو معتبر نیست.');
 const {rows:[row]}=await pool.query(`SELECT q.id,u.phone FROM ride_requests q JOIN users u ON u.id=q.passenger_id
 WHERE q.id=$1 AND q.status='awaiting_deposit' AND q.booking_details->'manualDispatch'->>'payment'='link'`,[id]);
 if(!row||!row.phone)fail(404,'رزرو قابل پرداخت یا شماره مسافر پیدا نشد.');
 const link=require('./manualPaymentLink').issue(id);
 try{await require('../services/smsService').sendWebservice('پویش تاکسی؛ مشاهده و پرداخت پیش‌پرداخت سفر: '+link,row.phone.replace(/^0/,'+98'));}
 catch{ return res.json({link,sent:false}); }
 res.json({link,sent:true});
}));
module.exports=router;
