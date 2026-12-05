const router=require('express').Router();
const pool=require('../models/db');
const {verifyToken,verifyAdmin,verifyStaff}=require('../middleware/auth');
const {handler,fail,uuid,transaction}=require('../middleware/passenger');

const groups=[
  [
    "مسافران",
    [
      "favorite-locations|مکان‌های مورد علاقه|name_fa:نام,name:عنوان,address:نشانی,user_id:کاربر"
    ]
  ],
  [
    "مالی",
    [
      "wallets|کیف پول‌ها|user_id:کاربر,balance:موجودی@money,frozen_balance:مسدودی@money,is_active:فعال@bool",
      "transactions|تراکنش‌ها|type:نوع,amount:مبلغ@money,balance_before:قبل@money,balance_after:بعد@money,description_fa:شرح,wallet_id:کیف پول,ride_id:سفر",
      "withdrawals|برداشت‌ها|driver_id:راننده,amount:مبلغ@money,status:وضعیت,bank_name:بانک,rejection_reason:دلیل رد,processed_at:زمان بررسی@date",
      "payment-gateway|درگاه پرداخت|gateway:درگاه,amount:مبلغ@money,status:وضعیت,purpose:هدف,reference_id:مرجع,user_id:کاربر,paid_at:زمان پرداخت@date",
      "revenue-shares|سهم درآمد|driver_id:راننده,total_fare:کرایه@money,driver_share:سهم راننده@money,platform_commission:کمیسیون@money,company_share:سهم شرکت@money,ride_id:سفر"
    ]
  ],
  [
    "پشتیبانی و بازخورد",
    [
      "support-tickets|تیکت‌های پشتیبانی|subject:موضوع,status:وضعیت,priority:اولویت,category:دسته,user_id:کاربر,ride_id:سفر",
      "ratings|امتیازدهی‌ها|target:طرف سفر,score:امتیاز,comment:نظر,tags:برچسب‌ها,rater_id:ثبت‌کننده,ratee_id:دریافت‌کننده,ride_id:سفر",
      "customer-reviews|نظرات مشتریان|score:امتیاز,comment:نظر,tags:برچسب‌ها,created_at:تاریخ@date,ride_id:سفر",
      "feedback-questions|سوالات بازخورد|question:پرسش!,question_fa:پرسش فارسی!,category:دسته!,is_active:فعال@bool!,sort_order:ترتیب@int!",
      "feedback-responses|پاسخ‌های بازخورد|question_id:پرسش,user_id:کاربر,comment:نظر,ride_id:سفر"
    ]
  ],
  [
    "بازاریابی",
    [
      "promotions|کدهای تخفیف|code:کد,type:نوع,value:مقدار,start_date:شروع@date,end_date:پایان@date,is_active:فعال@bool,used_count:مصرف",
      "user-promotions|تخفیف‌های کاربران|user_id:کاربر,promotion_id:تخفیف,discount_amount:مبلغ@money,ride_id:سفر",
      "packages|بسته‌ها|name:نام!,name_fa:نام فارسی!,price:قیمت@money!,duration_days:اعتبار به روز@int!,description_fa:توضیحات!,is_active:فعال@bool!"
    ]
  ],
  [
    "محتوای اپ",
    [
      "cms-banners|بنرها|title:عنوان!,image_url:آدرس تصویر!,link_url:آدرس مقصد!,position:جایگاه!,is_active:فعال@bool!,sort_order:ترتیب@int!",
      "cms-pages|صفحات|title:عنوان!,title_fa:عنوان فارسی!,slug:نشانی!,content_fa:متن فارسی!,meta_title:عنوان سئو!,meta_description:توضیح سئو!,is_published:منتشر شده@bool!",
      "cms-translations|ترجمه‌ها|entity_type:نوع محتوا!,entity_id:شناسه محتوا!,locale:زبان!,field:فیلد!,value:ترجمه!"
    ]
  ],
  [
    "تنظیمات",
    [
      "settings|تنظیمات عمومی|key:کلید,value:مقدار,category:دسته,type:نوع,description_fa:توضیح",
    "app-configs|تنظیمات اپلیکیشن|platform:پلتفرم@platform!,version:نسخه!,min_version:حداقل نسخه!,force_update:بروزرسانی اجباری@bool!,update_url:آدرس به‌روزرسانی!,is_active:فعال@bool!",
      "banks|بانک‌ها|name:نام!,name_fa:نام فارسی!,code:کد بانک!,supports_shaba:پشتیبانی شبا@bool!,is_active:فعال@bool!",
      "companies|شرکت‌ها|name:نام!,name_fa:نام فارسی!,phone:تلفن!,email:ایمیل!,address:نشانی!,status:وضعیت",
      "company-drivers|رانندگان شرکت|company_id:شرکت!,driver_id:راننده!,is_active:فعال@bool!,joined_at:عضویت@date",
      "notifications|اعلان‌ها|title:عنوان,title_fa:عنوان فارسی,body_fa:متن فارسی,body:متن,type:نوع,user_id:گیرنده,is_read:خوانده شده@bool"
    ]
  ]
];
const modules=new Map(groups.flatMap(([group,entries])=>entries.map(entry=>{
 const [key,title,raw]=entry.split('|');
 const table=key==='payment-gateway'?'payment_gateway_transactions':key==='customer-reviews'?'ratings':key.replaceAll('-','_');
 const date=key==='company-drivers'?'joined_at':'created_at';
 const fields=raw.split(',').map(item=>{
  const editable=item.endsWith('!');
  const [name,labelAndType]=item.replace(/!$/,'').split(':');
  const [label,type='text']=labelAndType.split('@');
  return {name,label,type,editable};
 });
 const reviews=key==='customer-reviews'?" AND target='driver' AND NULLIF(btrim(comment),'') IS NOT NULL":'';
 return [key,{group,title,table,date,fields,reviews}];
})));
router.use(verifyToken,verifyAdmin,verifyStaff,(req,res,next)=>{res.set('Cache-Control','private, no-store');next();});
function spec(req){
 const entry=modules.get(req.params.module);
 if(!entry)fail(404,'بخش مدیریت پیدا نشد.');
 return entry;
}
const columns=m=>[...new Set(['id',...m.fields.map(f=>f.name),m.date])].join(',');
router.get('/:module',handler(async(req,res)=>{
 const m=spec(req), page=Number(req.query.page??1), search=req.query.q??'';
 if(!Number.isInteger(page)||page<1||page>10000||typeof search!=='string'||search.length>120)fail(400,'فیلتر معتبر نیست.');
 const fields=m.fields.slice(0,6).map(f=>f.name).join(',');
 const filter="WHERE ($1='' OR strpos(lower(concat_ws(' ', "+fields+")),lower($1))>0)"+m.reviews;
 const [list,count]=await Promise.all([
  pool.query(`SELECT ${columns(m)} FROM ${m.table} ${filter} ORDER BY ${m.date} DESC NULLS LAST,id LIMIT 20 OFFSET $2`,[search,(page-1)*20]),
  pool.query(`SELECT count(*)::int AS total FROM ${m.table} ${filter}`,[search]),
 ]);
 res.json({title:m.title,group:m.group,fields:m.fields,items:list.rows,total:count.rows[0].total});
}));
router.get('/:module/:id',handler(async(req,res)=>{
 const m=spec(req);
 if(!uuid(req.params.id))fail(400,'شناسه معتبر نیست.');
 let item;
 if(req.params.module==='support-tickets'){
   const result=await pool.query(`
     SELECT st.*,
       u_p.first_name AS passenger_first_name, u_p.last_name AS passenger_last_name, u_p.phone AS passenger_phone,
       u_d.first_name AS driver_first_name, u_d.last_name AS driver_last_name, u_d.phone AS driver_phone,
       r.pickup_address, r.dropoff_address, r.started_at, r.completed_at, r.created_at AS ride_created_at,
       v.license_plate, cm.name_fa AS car_model, cb.name_fa AS car_brand
     FROM support_tickets st
     LEFT JOIN users u_p ON u_p.id = st.user_id
     LEFT JOIN rides r ON r.id = st.ride_id
     LEFT JOIN driver_profiles dp ON dp.id = r.driver_id
     LEFT JOIN users u_d ON u_d.id = dp.user_id
     LEFT JOIN vehicles v ON v.id = r.vehicle_id
     LEFT JOIN car_models cm ON cm.id = v.model_id
     LEFT JOIN car_brands cb ON cb.id = cm.brand_id
     WHERE st.id=$1`,[req.params.id]);
   if(!result.rowCount)fail(404,'رکورد پیدا نشد.');
   item=result.rows[0];
 }else if(req.params.module==='customer-reviews'){
   const result=await pool.query(`
     SELECT rt.*,
       u_p.first_name AS passenger_first_name, u_p.last_name AS passenger_last_name, u_p.phone AS passenger_phone, u_p.avatar_url AS passenger_avatar,
       u_d.first_name AS driver_first_name, u_d.last_name AS driver_last_name, u_d.phone AS driver_phone,
       r.pickup_address, r.dropoff_address, r.started_at, r.completed_at, r.created_at AS ride_created_at,
       v.license_plate, cm.name_fa AS car_model, cb.name_fa AS car_brand
     FROM ratings rt
     LEFT JOIN users u_p ON u_p.id = rt.rater_id
     LEFT JOIN rides r ON r.id = rt.ride_id
     LEFT JOIN driver_profiles dp ON dp.id = r.driver_id
     LEFT JOIN users u_d ON u_d.id = dp.user_id
     LEFT JOIN vehicles v ON v.id = r.vehicle_id
     LEFT JOIN car_models cm ON cm.id = v.model_id
     LEFT JOIN car_brands cb ON cb.id = cm.brand_id
     WHERE rt.id=$1 AND rt.target='driver'`,[req.params.id]);
   if(!result.rowCount)fail(404,'رکورد پیدا نشد.');
   item=result.rows[0];
 }else if(req.params.module==='ratings'){
   const result=await pool.query(`
     SELECT rt.*,
       u_r.first_name AS rater_first_name, u_r.last_name AS rater_last_name, u_r.phone AS rater_phone, u_r.avatar_url AS rater_avatar,
       u_e.first_name AS ratee_first_name, u_e.last_name AS ratee_last_name, u_e.phone AS ratee_phone,
       r.pickup_address, r.dropoff_address, r.started_at, r.completed_at, r.created_at AS ride_created_at,
       v.license_plate, cm.name_fa AS car_model, cb.name_fa AS car_brand
     FROM ratings rt
     LEFT JOIN users u_r ON u_r.id = rt.rater_id
     LEFT JOIN users u_e ON u_e.id = rt.ratee_id
     LEFT JOIN rides r ON r.id = rt.ride_id
     LEFT JOIN driver_profiles dp ON dp.id = r.driver_id
     LEFT JOIN vehicles v ON v.id = r.vehicle_id
     LEFT JOIN car_models cm ON cm.id = v.model_id
     LEFT JOIN car_brands cb ON cb.id = cm.brand_id
     WHERE rt.id=$1`,[req.params.id]);
   if(!result.rowCount)fail(404,'رکورد پیدا نشد.');
   item=result.rows[0];
 }else{
   const result=await pool.query(`SELECT ${columns(m)} FROM ${m.table} WHERE id=$1${m.reviews}`,[req.params.id]);
   if(!result.rowCount)fail(404,'رکورد پیدا نشد.');
   item=result.rows[0];
 }
 const messages=req.params.module==='support-tickets'?(await pool.query('SELECT sender_id,message,created_at FROM support_ticket_messages WHERE ticket_id=$1 ORDER BY created_at ASC,id ASC LIMIT 100',[req.params.id])).rows:undefined;
 res.json({item,messages});
}));
async function save(req,res){
 const m=spec(req), fields=m.fields.filter(f=>f.editable);
 if(!fields.length)fail(405,'این بخش فقط خواندنی است.');
 if(!req.body||typeof req.body!=='object'||Array.isArray(req.body))fail(400,'داده معتبر نیست.');
 const allowed=new Map(fields.map(f=>[f.name,f]));
 const keys=Object.keys(req.body);
 if(!keys.length||keys.some(k=>!allowed.has(k)))fail(400,'فیلد معتبر نیست.');
 const values=keys.map(k=>{
  const f=allowed.get(k), v=req.body[k];
  if(f.type==='bool'){if(typeof v!=='boolean')fail(400,'وضعیت معتبر نیست.');return v;}
  if(f.type==='int'||f.type==='money'){
   if(typeof v!=='string'||!(f.type==='money'?/^\d{1,17}(?:\.\d)?$/:/^\d{1,9}$/).test(v))fail(400,'عدد نامعتبر است.');
   const [whole,fraction='0']=v.split('.');
   return f.type==='money'?(BigInt(whole)*10n+BigInt(fraction)).toString():v;
  }
  if(typeof v!=='string'||v.length>50000)fail(400,'متن معتبر نیست.');
  if(f.type==='platform'&&!['android','ios','web'].includes(v))fail(400,'پلتفرم معتبر نیست.');
  if(['image_url','link_url','update_url'].includes(k)&&v&&!/^(https?:\/\/[^\s\\]+|\/(?!\/)[^\s\\]*)$/i.test(v))fail(400,'آدرس لینک معتبر نیست.');
  return v.trim()||null;
 });
 const id=req.params.id;
 if(id&&!uuid(id))fail(400,'شناسه معتبر نیست.');
 const result=id
  ?await pool.query(`UPDATE ${m.table} SET ${keys.map((k,i)=>k+'=$'+(i+1)).join(',')} WHERE id=$${keys.length+1} RETURNING id`,[...values,id])
  :await pool.query(`INSERT INTO ${m.table} (${keys.join(',')}) VALUES (${keys.map((_,i)=>'$'+(i+1)).join(',')}) RETURNING id`,values);
 if(!result.rowCount)fail(404,'رکورد پیدا نشد.');
 res.status(id?200:201).json({id:result.rows[0].id});
}
router.post('/support-tickets/:id/reply',handler(async(req,res)=>{
 const {id}=req.params, message=req.body?.message;
 if(!uuid(id)||typeof message!=='string'||!message.trim()||message.length>5000)fail(400,'پیام معتبر وارد کنید.');
 await transaction(async client=>{
  const {rows:[ticket]}=await client.query('SELECT status FROM support_tickets WHERE id=$1 FOR UPDATE',[id]);
  if(!ticket)fail(404,'تیکت پیدا نشد.');
  if(['resolved','closed'].includes(ticket.status))fail(409,'این تیکت بسته شده است.');
  await client.query('INSERT INTO support_ticket_messages(ticket_id,sender_id,message) VALUES($1,$2,$3)',[id,req.user.userId,message.trim()]);
  await client.query("UPDATE support_tickets SET status='waiting_user',updated_at=NOW() WHERE id=$1",[id]);
 });
 res.status(201).json({ok:true});
}));
router.post('/:module',handler(save));
router.patch('/:module/:id',handler(save));
router.delete('/:module/:id',handler(async(req,res)=>{
 const m=spec(req);
 if(!['cms-banners','cms-translations'].includes(req.params.module))fail(405,'حذف مستقیم در این بخش مجاز نیست.');
 if(!uuid(req.params.id))fail(400,'شناسه معتبر نیست.');
 const result=await pool.query(`DELETE FROM ${m.table} WHERE id=$1`,[req.params.id]);
 if(!result.rowCount)fail(404,'رکورد پیدا نشد.');
 res.status(204).end();
}));
module.exports=router;
