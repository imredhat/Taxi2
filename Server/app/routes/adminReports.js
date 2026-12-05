const router=require('express').Router();
const pool=require('../models/db');
const {verifyToken,verifyAdmin,verifyStaff}=require('../middleware/auth');
const {handler,fail,uuid,page}=require('../middleware/passenger');
router.use(verifyToken,verifyAdmin,verifyStaff);
const calendar=new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'numeric',timeZone:'Asia/Tehran',numberingSystem:'latn'});
router.get('/monthly',handler(async(req,res)=>{
 const now=new Date(), nowParts=calendar.formatToParts(now);
 const currentYear=Number(nowParts.find(p=>p.type==='year').value);
 const currentMonth=Number(nowParts.find(p=>p.type==='month').value);
 const year=Number(req.query.year??currentYear);
 if(!Number.isInteger(year)||year<1300||year>currentYear+1)fail(400,'سال گزارش معتبر نیست.');
 // Narrow the Gregorian scan, then assign each daily total with the Persian calendar.
 const sandbox=req.query.sandbox==='true';
 const args=[`${year+621}-03-18`,`${year+622}-03-24`,sandbox];
 const {rows}=await pool.query(`
 WITH entries AS (
  SELECT paid_at AS ts,amount AS incoming,0::bigint AS outgoing,0::bigint AS driver_share,0 AS rides FROM payment_gateway_transactions
   WHERE status='completed' AND ($3 OR gateway<>'sep_sandbox') AND purpose IN ('ride','deposit','full')
   AND paid_at >= $1::date - interval '1 day' AND paid_at < $2::date + interval '1 day'
  UNION ALL
  SELECT processed_at,0::bigint,amount,0::bigint,0 FROM withdrawals WHERE status='completed'
   AND processed_at >= $1::date - interval '1 day' AND processed_at < $2::date + interval '1 day'
  UNION ALL
  SELECT completed_at,0::bigint,0::bigint,0::bigint,1 FROM rides WHERE status='completed'
   AND completed_at >= $1::date - interval '1 day' AND completed_at < $2::date + interval '1 day'
  UNION ALL
  SELECT ss.created_at,0::bigint,0::bigint,ss.driver_share,0 FROM revenue_shares ss
   JOIN rides r ON r.id=ss.ride_id
   WHERE ss.created_at >= $1::date - interval '1 day' AND ss.created_at < $2::date + interval '1 day'
   AND ($3 OR NOT EXISTS(SELECT 1 FROM payment_gateway_transactions p WHERE p.gateway='sep_sandbox' AND p.status='completed' AND (p.ride_id=r.id OR p.request_id=r.request_id)))
 )
 SELECT (ts AT TIME ZONE 'Asia/Tehran')::date::text AS day,
  sum(incoming)::text AS received,sum(outgoing)::text AS paid,
  count(*) FILTER(WHERE incoming>0 OR outgoing>0)::int AS transactions,
  sum(rides)::int AS rides,sum(driver_share)::text AS driver_share
 FROM entries GROUP BY 1`,args);
 const months=Array.from({length:12},(_,i)=>({month:i+1,received:0n,paid:0n,driverShare:0n,transactions:0,rides:0}));
 for(const row of rows){
  const parts=calendar.formatToParts(new Date(row.day+'T08:30:00Z'));
  if(Number(parts.find(p=>p.type==='year').value)!==year)continue;
  const m=months[Number(parts.find(p=>p.type==='month').value)-1];
  m.received+=BigInt(row.received);m.paid+=BigInt(row.paid);m.driverShare+=BigInt(row.driver_share);m.transactions+=row.transactions;m.rides+=row.rides;
 }
 const serialize=m=>({...m,received:m.received.toString(),paid:m.paid.toString(),driverShare:m.driverShare.toString(),net:(m.received-m.paid).toString()});
 const totals=months.reduce((a,m)=>({received:a.received+m.received,paid:a.paid+m.paid,driverShare:a.driverShare+m.driverShare,transactions:a.transactions+m.transactions,rides:a.rides+m.rides}),{received:0n,paid:0n,driverShare:0n,transactions:0,rides:0});
 res.set('Cache-Control','private, no-store').json({year,currentYear,currentMonth,totals:serialize(totals),months:months.map(serialize).reverse()});
}));
function date(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)fail(400,'تاریخ معتبر نیست.');
 return value;
}
function period(query){
 const end=new Date(),start=new Date(end.getTime()-29*86400000);
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
 const from=date(query.from||fmt.format(start)),to=date(query.to||fmt.format(end));
 if(to<from||(Date.parse(to)-Date.parse(from))/86400000>366)fail(400,'بازه باید حداکثر ۳۶۶ روز باشد.');
 return [from,to];
}
const range=column=>`${column} >= ($1::date::timestamp AT TIME ZONE 'Asia/Tehran') AND ${column} < (($2::date+1)::timestamp AT TIME ZONE 'Asia/Tehran')`;
router.get('/performance',handler(async(req,res)=>{
 const dates=period(req.query),driver=req.query.driverId||null;
 if(driver&&!uuid(driver))fail(400,'راننده معتبر نیست.');
 const p=page(req.query);
 const values=[...dates,driver];
 const {rows:[summary]}=await pool.query(`SELECT count(*)::int AS trips,count(*) FILTER(WHERE r.status='completed')::int AS completed,
 count(*) FILTER(WHERE r.status='cancelled')::int AS cancelled,count(*) FILTER(WHERE r.payment_status='completed')::int AS paid,
 coalesce(sum(r.distance_km) FILTER(WHERE r.status='completed'),0)::text AS km,
 coalesce(sum(earn.share),0)::text AS earnings,
 coalesce(sum(r.fare) FILTER(WHERE r.status='completed'),0)::text AS gross_fare,
 coalesce(sum(earn.platform),0)::text AS platform_commission,
 coalesce(sum(earn.company),0)::text AS fleet_company_share,
 coalesce(sum(credit.gross),0)::text AS wallet_credited
 FROM rides r
 LEFT JOIN LATERAL (SELECT sum(driver_share) AS share,sum(platform_commission) AS platform,sum(company_share) AS company FROM revenue_shares WHERE ride_id=r.id AND driver_id=r.driver_id) earn ON true
 LEFT JOIN LATERAL (SELECT sum(t.amount) AS gross FROM transactions t JOIN wallets w ON w.id=t.wallet_id JOIN driver_profiles d ON d.user_id=w.user_id
  WHERE t.ride_id=r.id AND d.id=r.driver_id AND t.reference_type='driver_ride' AND t.type='ride_payment' AND t.amount>0) credit ON true
 WHERE ${range('r.created_at')} AND ($3::uuid IS NULL OR r.driver_id=$3)`,values);
 const {rows:[ratings]}=await pool.query(`SELECT count(*)::int AS reviews,round(avg(x.score),2)::text AS rating,
 count(*) FILTER(WHERE x.score>=4)::int AS positive,count(*) FILTER(WHERE x.score<=2)::int AS low
 FROM ratings x JOIN rides r ON r.id=x.ride_id WHERE x.target='driver' AND ${range('x.created_at')} AND ($3::uuid IS NULL OR r.driver_id=$3)`,values);
 const {rows:days}=await pool.query(`SELECT (r.created_at AT TIME ZONE 'Asia/Tehran')::date::text AS day,count(*)::int AS total,
 count(*) FILTER(WHERE r.status='completed')::int AS completed,count(*) FILTER(WHERE r.status='cancelled')::int AS cancelled
 FROM rides r WHERE ${range('r.created_at')} AND ($3::uuid IS NULL OR r.driver_id=$3) GROUP BY 1 ORDER BY 1`,values);
 const {rows:items}=driver?await pool.query(`SELECT r.id,r.pickup_address,r.dropoff_address,r.created_at,r.status,r.payment_status,r.fare::text,r.distance_km,
 (SELECT sum(ss.driver_share)::text FROM revenue_shares ss WHERE ss.ride_id=r.id AND ss.driver_id=r.driver_id) AS earnings,
 (SELECT sum(ss.platform_commission)::text FROM revenue_shares ss WHERE ss.ride_id=r.id AND ss.driver_id=r.driver_id) AS platform_commission,
 (SELECT x.score FROM ratings x WHERE x.ride_id=r.id AND x.target='driver' AND x.rater_id=r.passenger_id LIMIT 1) AS score
 FROM rides r WHERE ${range('r.created_at')} AND r.driver_id=$3 ORDER BY r.created_at DESC,r.id LIMIT $4 OFFSET $5`,[...values,p.limit,p.offset]):{rows:[]};
 res.json({from:dates[0],to:dates[1],summary:{...summary,...ratings},days,items});
}));
router.get('/leaderboard',handler(async(req,res)=>{
 const dates=period(req.query);
 const {rows}=await pool.query(`WITH trips AS (
 SELECT r.driver_id,
   count(*)::int AS completed,
   coalesce(sum(r.distance_km),0)::text AS distance_km,
   coalesce(sum(earn.driver_share),0)::text AS earnings
 FROM rides r
 LEFT JOIN LATERAL (SELECT sum(driver_share) AS driver_share FROM revenue_shares WHERE ride_id=r.id AND driver_id=r.driver_id) earn ON true
 WHERE r.status='completed' AND ${range('r.completed_at')} GROUP BY r.driver_id
 ), scores AS (
 SELECT r.driver_id,count(*)::int AS reviews,avg(x.score) AS score FROM ratings x JOIN rides r ON r.id=x.ride_id
 WHERE x.target='driver' AND r.status='completed' AND ${range('r.completed_at')} GROUP BY r.driver_id
 ) SELECT d.id,u.first_name,u.last_name,t.completed,t.distance_km,t.earnings,s.reviews,round(s.score,2)::text AS rating
 FROM trips t JOIN scores s ON s.driver_id=t.driver_id JOIN driver_profiles d ON d.id=t.driver_id
 JOIN users u ON u.id=d.user_id WHERE u.is_active AND NOT u.is_blocked AND t.completed>=3 AND s.reviews>=3
 ORDER BY s.score DESC,t.completed DESC,s.reviews DESC,d.id LIMIT 10`,dates);
 res.json({from:dates[0],to:dates[1],items:rows});
}));
router.get('/ledger',handler(async(req,res)=>{
 const dates=period(req.query),p=page(req.query),args=[...dates],conditions=[range('t.created_at')];
 for(const [key,column] of [['userId','w.user_id'],['companyId','c.id']]){
  const value=req.query[key]; if(!value)continue;
  if(!uuid(value))fail(400,'شناسه معتبر نیست.');
  args.push(value);conditions.push(`${column}=$${args.length}`);
 }
 for(const [key,column] of [['role','u.role'],['type','t.type']]){
  const value=req.query[key]; if(!value)continue;
  if(typeof value!=='string'||!/^\w{1,40}$/.test(value))fail(400,'فیلتر معتبر نیست.');
  args.push(value);conditions.push(`${column}::text=$${args.length}`);
 }
 if(req.query.q){
  if(typeof req.query.q!=='string'||req.query.q.length>120)fail(400,'جست‌وجو معتبر نیست.');
  args.push(req.query.q.trim());conditions.push(`strpos(lower(concat_ws(' ',u.first_name,u.last_name,u.phone,c.name,c.name_fa)),lower($${args.length}))>0`);
 }
 const source=`FROM transactions t JOIN wallets w ON w.id=t.wallet_id JOIN users u ON u.id=w.user_id
 LEFT JOIN LATERAL (SELECT CASE WHEN count(DISTINCT ss.company_id)=1 THEN min(ss.company_id::text)::uuid END AS company_id FROM revenue_shares ss WHERE ss.ride_id=t.ride_id) share ON true
 LEFT JOIN companies c ON c.id=share.company_id WHERE ${conditions.join(' AND ')}`;
 const [{rows:[totals]},{rows:items},{rows:types}]=await Promise.all([
  pool.query(`SELECT count(*)::int AS total,coalesce(sum(t.amount) FILTER(WHERE t.amount>0),0)::text AS incoming,
  coalesce(-sum(t.amount) FILTER(WHERE t.amount<0),0)::text AS outgoing ${source}`,args),
  pool.query(`SELECT t.id,t.type,t.amount::text,t.balance_after::text,t.description_fa,t.created_at,t.ride_id,
   u.first_name,u.last_name,u.role,u.phone,coalesce(c.name_fa,c.name) AS company ${source}
   ORDER BY t.created_at DESC,t.id LIMIT $${args.length+1} OFFSET $${args.length+2}`,[...args,p.limit,p.offset]),
  pool.query('SELECT unnest(enum_range(NULL::transaction_type))::text AS type')
 ]);
 res.json({from:dates[0],to:dates[1],totals,items,types:types.map(x=>x.type)});
}));
router.get('/companies',handler(async(req,res)=>{
 const q=req.query.q||'';
 if(typeof q!=='string'||q.length>120)fail(400,'جست‌وجو معتبر نیست.');
 const {rows}=await pool.query("SELECT id,coalesce(name_fa,name) AS name FROM companies WHERE strpos(lower(concat_ws(' ',name_fa,name)),lower($1))>0 OR $1='' ORDER BY name,id LIMIT 30",[q]);
 res.json({items:rows});
}));
module.exports=router;
