const router=require('express').Router();
const jwt=require('jsonwebtoken');
const pool=require('../models/db');
const {handler,fail,uuid}=require('../middleware/passenger');
const {isDepartureOpen}=require('../services/departureWindow');
const separator='taxi2-manual-deposit';
function secret(){
 const key=process.env.JWT_SECRET;
 if(!key||key.length<32)fail(503,'کلید امن لینک پرداخت تنظیم نشده است.');
 return require('node:crypto').createHmac('sha256',key).update(separator).digest();
}
function issue(id){
 const {base}=require('../services/sepGateway').configuration();
 const token=jwt.sign({reservationId:id},secret(),{expiresIn:'2h',algorithm:'HS256',audience:separator});
 return base+'/pay-trip#'+token;
}
async function booking(token){
 if(typeof token!=='string'||token.length>1024)fail(404,'لینک پرداخت معتبر نیست.');
 const key=secret();
 let id;
 try{id=jwt.verify(token,key,{algorithms:['HS256'],audience:separator}).reservationId;}catch{fail(404,'لینک پرداخت نامعتبر یا منقضی شده است.');}
 if(!uuid(id))fail(404,'رزرو پیدا نشد.');
 const {rows:[row]}=await pool.query(`SELECT q.id,q.passenger_id,q.status,q.pickup_address,q.dropoff_address,q.scheduled_at,q.car_class,q.estimated_fare,u.phone
 FROM ride_requests q JOIN users u ON u.id=q.passenger_id WHERE q.id=$1 AND u.is_active AND NOT u.is_blocked
 AND q.booking_details->'manualDispatch'->>'payment'='link'`,[id]);
 if(!row)fail(404,'رزرو پیدا نشد.');
 return row;
}
router.use((req,res,next)=>{res.set('Cache-Control','private, no-store');next();});
router.post('/details',handler(async(req,res)=>{
 const {id,passenger_id,phone,estimated_fare,...details}=await booking(req.body?.token);
 res.json({...details,fare:estimated_fare,deposit:require('../services/driverRideSettlement').companyPortion(estimated_fare).toString(),payable:details.status==='awaiting_deposit'&&isDepartureOpen(details.scheduled_at)});
}));
router.post('/pay',handler(async(req,res)=>{
 if(process.env.SEP_SANDBOX==='true')fail(503,'پرداخت لینک در حالت آزمایشی غیرفعال است.');
 const row=await booking(req.body?.token);
 return require('../controllers/passengerPaymentController').create({user:{userId:row.passenger_id},passenger:{phone:row.phone},body:{purpose:'deposit',request_id:row.id,client_reference:'manual-link-'+row.id}},res);
}));
module.exports={router,issue};
