const express=require('express');
const pool=require('../models/db');
const {handler,fail,uuid,page,transaction}=require('../middleware/passenger');
const {verifyToken,verifyAdmin,verifyStaff}=require('../middleware/auth');
const driver=express.Router(),admin=express.Router();
const clean=v=>typeof v==='string'?v.replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[\s-]/g,'').toUpperCase():'';
function shaba(v){
 const input=clean(v),digits=input.replace(/^IR/,'');
 if(!/^\d{24}$/.test(digits)||BigInt(digits.slice(2)+'1827'+digits.slice(0,2))%97n!==1n)return null;
 return 'IR'+digits;
}
driver.get('/',handler(async(req,res)=>{
 const id=req.driver.id;
 const [bank,changes,requests,wallet]=await Promise.all([
  pool.query('SELECT bank_name,bank_account_number AS shaba,bank_card_number AS card FROM driver_profiles WHERE id=$1',[id]),
  pool.query('SELECT shaba,card,status,reason,created_at FROM driver_bank_changes WHERE driver_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1',[id]),
  pool.query('SELECT id,amount::text,status,rejection_reason,transfer_reference,created_at FROM withdrawals WHERE driver_id=$1 ORDER BY created_at DESC,id DESC LIMIT 30',[id]),
  pool.query('SELECT (balance-coalesce(frozen_balance,0))::text AS available FROM wallets WHERE user_id=$1',[req.user.userId])
 ]);
 res.json({bank:bank.rows[0],change:changes.rows[0]||null,withdrawals:requests.rows,available:wallet.rows[0]?.available||'0'});
}));
driver.post('/bank-change',handler(async(req,res)=>{
 const iban=shaba(req.body?.shaba),card=clean(req.body?.card);
 if(!iban||!/^\d{16}$/.test(card)||/^([0-9])\1{15}$/.test(card))fail(400,'شماره شبا یا کارت معتبر نیست.');
 const result=await pool.query('INSERT INTO driver_bank_changes(driver_id,shaba,card) VALUES($1,$2,$3) RETURNING id',[req.driver.id,iban,card]);
 res.status(201).json({id:result.rows[0].id});
}));
driver.post('/withdrawal',handler(async(req,res)=>{
 const raw=req.body?.amount;
 if(typeof raw!=='string'||!/^\d{1,12}$/.test(raw)||BigInt(raw)<=0n)fail(400,'مبلغ برداشت معتبر نیست.');
 const id=await transaction(async db=>{
  const {rows:[profile]}=await db.query('SELECT bank_name,bank_account_number,bank_card_number FROM driver_profiles WHERE id=$1 FOR UPDATE',[req.driver.id]);
  const iban=shaba(profile?.bank_account_number);
  if(!iban)fail(409,'ابتدا شبای معتبر ثبت کنید و منتظر تأیید مدیر بمانید.');
  const {rows:[wallet]}=await db.query('SELECT id,balance,coalesce(frozen_balance,0) AS frozen FROM wallets WHERE user_id=$1 AND is_active FOR UPDATE',[req.user.userId]);
  if(!wallet||BigInt(wallet.balance)-BigInt(wallet.frozen)<BigInt(raw))fail(409,'موجودی قابل برداشت کافی نیست.');
  if((await db.query("SELECT 1 FROM withdrawals WHERE driver_id=$1 AND status IN ('pending','processing')",[req.driver.id])).rowCount)fail(409,'یک درخواست برداشت در حال بررسی دارید.');
  const {rows:[item]}=await db.query("INSERT INTO withdrawals(driver_id,amount,bank_name,account_number,shaba_number,card_number,wallet_reserved) VALUES($1,$2,$3,$4,$4,$5,true) RETURNING id",[req.driver.id,raw,profile.bank_name||'ثبت نشده',iban,profile.bank_card_number]);
  await db.query('UPDATE wallets SET frozen_balance=coalesce(frozen_balance,0)+$2::bigint WHERE id=$1',[wallet.id,raw]);
  return item.id;
 });
 res.status(201).json({id});
}));
admin.use(verifyToken,verifyAdmin,verifyStaff,(req,res,next)=>{res.set('Cache-Control','private, no-store');next();});
const sources={withdrawals:'withdrawals',accounts:'driver_bank_changes'};
admin.get('/:kind',handler(async(req,res)=>{
 const table=sources[req.params.kind];
 if(!['withdrawals','accounts'].includes(req.params.kind))fail(404,'بخش پیدا نشد.');
 const p=page(req.query);
 const [{rows:items},{rows:[count]}]=await Promise.all([
  pool.query(`SELECT r.*,u.first_name,u.last_name FROM ${table} r JOIN driver_profiles d ON d.id=r.driver_id JOIN users u ON u.id=d.user_id ORDER BY (r.status='pending') DESC,r.created_at DESC,r.id LIMIT $1 OFFSET $2`,[p.limit,p.offset]),
  pool.query(`SELECT count(*)::int AS total FROM ${table}`)
 ]);
 res.json({items,total:count.total});
}));
admin.post('/accounts/:id/review',handler(async(req,res)=>{
 const {id}=req.params,{decision,reason}=req.body||{};
 if(!uuid(id)||!['approved','rejected'].includes(decision)||typeof reason!=='string'||reason.length>500||(decision==='rejected'&&!reason.trim()))fail(400,'نتیجه یا دلیل رد معتبر نیست.');
 await transaction(async db=>{
  const {rows:[item]}=await db.query("UPDATE driver_bank_changes SET status=$2,reviewed_at=now(),reviewed_by=$3,reason=$4 WHERE id=$1 AND status='pending' RETURNING *",[id,decision,req.user.userId,reason.trim()||null]);
  if(!item)fail(409,'درخواست در انتظار بررسی نیست.');
  if(decision==='approved')await db.query("UPDATE driver_profiles SET bank_name=CASE WHEN regexp_replace(upper(coalesce(bank_account_number,'')),'^IR','')=substring($2 from 3) THEN bank_name ELSE NULL END,bank_account_number=$2,bank_card_number=$3 WHERE id=$1",[item.driver_id,item.shaba,item.card]);
 });
 res.json({ok:true});
}));
admin.post('/withdrawals/:id/review',handler(async(req,res)=>{
 const {id}=req.params,{decision,reason,reference}=req.body||{};
 if(!uuid(id)||!['completed','rejected'].includes(decision))fail(400,'عملیات معتبر نیست.');
 if(decision==='completed'&&(typeof reference!=='string'||!/^[a-zA-Z0-9-]{4,100}$/.test(reference)))fail(400,'شماره پیگیری واریز بانکی را وارد کنید.');
 if(decision==='rejected'&&(typeof reason!=='string'||!reason.trim()||reason.length>500))fail(400,'دلیل رد معتبر لازم است.');
 await transaction(async db=>{
  const {rows:[item]}=await db.query("SELECT q.*,d.user_id FROM withdrawals q JOIN driver_profiles d ON d.id=q.driver_id WHERE q.id=$1 AND q.status='pending' FOR UPDATE OF q",[id]);
  if(!item)fail(409,'درخواست در انتظار بررسی نیست.');
  const {rows:[wallet]}=await db.query('SELECT id,balance,frozen_balance FROM wallets WHERE user_id=$1 FOR UPDATE',[item.user_id]);
  const amount=BigInt(item.amount);
  if(!item.wallet_reserved||!wallet||BigInt(wallet.frozen_balance||0)<amount||(decision==='completed'&&BigInt(wallet.balance)<amount))fail(409,'رزرو موجودی این برداشت معتبر نیست؛ حسابداری باید بررسی کند.');
  const after=BigInt(wallet.balance)-(decision==='completed'?amount:0n);
  await db.query('UPDATE wallets SET balance=$2,frozen_balance=frozen_balance-$3::bigint WHERE id=$1',[wallet.id,String(after),item.amount]);
  let tx=null;
  if(decision==='completed'){
   tx=(await db.query("INSERT INTO transactions(wallet_id,type,amount,balance_before,balance_after,reference_id,reference_type,description_fa) VALUES($1,'wallet_withdraw',$2,$3,$4,$5,'withdrawal','تسویه برداشت راننده') RETURNING id",[wallet.id,String(-amount),wallet.balance,String(after),id])).rows[0].id;
  }
  await db.query('UPDATE withdrawals SET status=$2,processed_by=$3,processed_at=now(),transfer_reference=$4,rejection_reason=$5,transaction_id=$6,wallet_reserved=false WHERE id=$1',[id,decision,req.user.userId,decision==='completed'?reference:null,decision==='rejected'?reason.trim():null,tx]);
 });
 res.json({ok:true});
}));
module.exports={driver,admin};
