// Public forms -> MySQL -> admin management/private receipt. Only own QA records mutate.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
const base=process.env.HOME_CHECK_URL||'http://localhost:3000',api=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080',backend=path.resolve(__dirname,'../../Backend'),marker='qa-requests-'+crypto.randomBytes(8).toString('hex');
const fixture=action=>execFileSync('php',[path.join(backend,'tests/requests_fixture.php'),action,marker],{cwd:backend,encoding:'utf8'}).trim();
const rows=()=>JSON.parse(fixture('inspect'));
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
async function main(){
  let browser;
  try{
    const site=await fetch(api+'/api/v1/site').then(r=>r.json());
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
    const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>['localhost','127.0.0.1'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
    async function submit(form,type){
      const [response]=await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname==='/cms-api/requests'&&r.request().method()==='POST'),form.locator('button[type=submit]').click()]);
      const result=await response.json();assert.equal(response.status(),200,JSON.stringify(result));assert.match(result.reference,/^PX-[A-F0-9]{12}$/);
      await form.locator('.request-reference').waitFor();assert.equal(await form.locator('.request-reference').innerText(),result.reference);
      assert.ok(rows().some(r=>r.type===type&&r.reference===result.reference&&r.status==='new'));return result.reference;
    }
    const date=new Date(Date.now()+86400000*2).toISOString().slice(0,10);
    async function fillBooking(form,notes){
      for(const[key,value]of Object.entries({name:marker,phone:'۰۹۲۲۹۲۴۷۰۸۱',origin:'تهران - میدان آزادی',destination:'قم - مرکز شهر',time:'12:30',passengers:'2',luggage:'یک چمدان',notes}))await form.locator(`[name=${key}]`).fill(value);
      await form.locator('.persian-date-trigger').click();
      const calendar=page.locator('.pooyesh-calendar');
      for(let i=0;i<3&&!await calendar.locator(`[data-iso-date="${date}"]`).count();i++)await calendar.locator('.vpd-next').click();
      await calendar.locator(`[data-iso-date="${date}"]`).click();assert.equal(await form.locator('[name=date]').inputValue(),date);
      await form.locator('input[type=checkbox]').check();
    }
    await page.goto(base+'/book-a-ride/',{waitUntil:'networkidle'});let form=page.locator('form.reservation-form');await fillBooking(form,'رزرو مستقیم <img src=x onerror=alert(1)>');
    const bookingRef=await submit(form,'booking');assert.equal(await submit(form,'booking'),bookingRef);assert.equal(rows().filter(r=>r.type==='booking').length,1,'Duplicate booking');
    console.log('Inline booking and idempotent retry persisted.');
    await page.goto(base+'/',{waitUntil:'networkidle'});await page.locator('#reservation input').nth(0).fill('تهران');await page.locator('#reservation input').nth(1).fill('کرج');await page.locator('#reservation button[type=submit]').click();
    form=page.locator('dialog[open] form.reservation-form');await form.waitFor();await fillBooking(form,'رزرو هیرو');await submit(form,'booking');assert.equal(rows().filter(r=>r.type==='booking').length,2);console.log('Homepage hero modal persisted.');
    await page.goto(base+site.documents['page-proforma'].content.publicPath,{waitUntil:'networkidle'});form=page.locator('.service-form form');
    const values=[marker,'09229247081','سازمان آزمایشی','qa@example.test','تهران - آدرس دقیق','قم - آدرس دقیق',null,'توضیحات پیش‌فاکتور'];
    for(let i=0;i<values.length;i++)if(i===6)await form.locator(`[name=field-${i}]`).selectOption({index:1});else await form.locator(`[name=field-${i}]`).fill(values[i]);
    await submit(form,'proforma');assert.equal(JSON.parse(rows().find(r=>r.type==='proforma').payload).fields.length,8);console.log('Proforma with every field persisted.');
    await page.goto(base+site.documents['page-payment'].content.publicPath,{waitUntil:'networkidle'});form=page.locator('.service-form form');
    await form.locator('[type=file]').setInputFiles({name:'receipt-qa.png',mimeType:'image/png',buffer:png});await form.locator('[name=field-1]').fill(marker);await form.locator('[name=field-2]').fill('02177901635');await form.locator('[name=field-3]').fill('ORDER-QA-123');
    await submit(form,'payment');let payment=rows().find(r=>r.type==='payment');assert.ok(payment.attachment_path);assert.equal(payment.attachment_mime,'image/png');assert.equal(payment.phone,'02177901635');console.log('Receipt file and payment details persisted privately.');
    await page.goto(base+'/contact/',{waitUntil:'networkidle'});form=page.locator('#message-panel form');
    for(const[key,value]of Object.entries({name:marker,phone:'۰۹۲۲۹۲۴۷۰۸۱',email:'qa@example.test',message:'پیام تماس آزمایشی <script>alert(1)</script>'}))await form.locator(`[name=${key}]`).fill(value);
    await submit(form,'contact');
    await page.locator('#rating-tab').click();form=page.locator('#rating-panel form');
    for(const[key,value]of Object.entries({website:5,support:4,drivers:3}))await form.locator(`input[name=${key}][value="${value}"]`).check({force:true});
    await form.locator('[name=review]').fill('ارزیابی آزمایشی');await form.locator('[name=name]').fill(marker);await form.locator('[name=phone]').fill('09229247081');await submit(form,'rating');
    let records=rows();assert.equal(records.length,6);assert.equal(records.find(r=>r.type==='contact').phone,'09229247081');assert.ok(records.every(r=>r.history.length===1));
    assert.ok(!(await fetch(api+'/api/v1/site').then(r=>r.text())).includes(marker),'Private request leaked to public CMS');
    for(const url of ['/api/v1/requests','/request-uploads/'+payment.attachment_path])assert.equal((await fetch(api+url,{redirect:'manual'})).status,404);
    assert.equal((await fetch(api+'/admin/requests/'+payment.id+'/receipt',{redirect:'manual'})).status,302);
    assert.equal((await fetch(base+'/cms-api/requests',{method:'POST',headers:{Origin:'https://evil.example'}})).status,403);
    assert.equal((await fetch(api+'/requests',{method:'POST',headers:{'X-Requested-With':'XMLHttpRequest'}})).status,403);
    // A lost response after a successful database write must not cause duplicates on retry.
    await page.locator('#message-tab').click();form=page.locator('#message-panel form');await form.locator('[name=message]').fill('پیام بازیابی پاسخ گم‌شده');
    await page.route('**/cms-api/requests',async route=>{await route.fetch();await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({data:{error:'خطای موقت آزمایشی؛ دوباره تلاش کنید.'}})});});
    await form.locator('button[type=submit]').click();await form.locator('[role=alert]').waitFor();assert.equal(await form.locator('[name=message]').inputValue(),'پیام بازیابی پاسخ گم‌شده');assert.equal(await form.locator('.request-reference').count(),0);assert.equal(rows().length,7);
    await page.unroute('**/cms-api/requests');await submit(form,'contact');assert.equal(rows().length,7,'Lost response caused duplicate record');
    const artifacts=path.join(process.env.TEMP,'pooyesh-blog-check');fs.mkdirSync(artifacts,{recursive:true});
    await page.setViewportSize({width:375,height:812});await form.scrollIntoViewIfNeeded();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:path.join(artifacts,'requests-contact-mobile.png')});
    // Backend validates the envelope, form values and actual MIME, independent of client JS.
    async function direct(body,file){const response=await fetch(api+'/requests/token'),token=await response.json();const cookie=response.headers.getSetCookie().map(c=>c.split(';')[0]).find(c=>c.startsWith(token.cookieName+'='));const data=new FormData();data.append('payload',JSON.stringify(body));if(file)data.append('receipt',new Blob([file],{type:'application/pdf'}),'fake.pdf');return fetch(api+'/requests',{method:'POST',headers:{[token.headerName]:token.token,Cookie:cookie,'X-Requested-With':'XMLHttpRequest'},body:data});}
    const envelope={type:'contact',requestId:crypto.randomUUID(),sourcePath:'/contact/',data:{name:marker,phone:'123',role:site.documents.contact.content.copy['option-045'],text:'invalid'}};
    assert.equal((await direct(envelope)).status,422);assert.equal((await direct({...envelope,honeypot:'robot'})).status,422);
    assert.equal((await direct({type:'payment',requestId:crypto.randomUUID(),sourcePath:'/پرداخت-کرایه/',data:{values:['',marker,'02177901635','fake']}},Buffer.from('<?php echo "unsafe";'))).status,422);assert.equal(rows().length,7);
    const credentials=fs.readFileSync(path.join(backend,'writable/admin-credentials.txt'),'utf8'),admin=await browser.newPage();
    await admin.goto(api+'/admin/login');await admin.locator('[name=email]').fill(process.env.CMS_ADMIN_EMAIL||credentials.match(/Email: (.*)/)[1].trim());await admin.locator('[name=password]').fill(process.env.CMS_ADMIN_PASSWORD||credentials.match(/Password: (.*)/)[1].trim());await Promise.all([admin.waitForURL(api+'/admin'),admin.locator('button[type=submit]').click()]);
    for(const type of ['all','booking','proforma','contact','rating','payment']){
      await admin.goto(api+'/admin/requests'+(type==='all'?'':'/type/'+type));await admin.waitForFunction(()=>window.cmsDataTable);await admin.locator('.dt-search input').fill(marker);assert.equal(await admin.locator('#requests-table tbody tr').count(),type==='all'?7:rows().filter(r=>r.type===type).length);
    }
    const booking=rows().find(r=>r.reference===bookingRef);await admin.goto(api+'/admin/requests/'+booking.id);assert.equal(await admin.locator('.request-details img,.request-details script').count(),0);assert.ok((await admin.locator('.request-details').innerText()).includes('<img'));
    await admin.locator('[name=status]').selectOption('in_progress');await admin.locator('[name=internal_notes]').fill('پیگیری آزمایشی <script>alert(1)</script>');await Promise.all([admin.waitForNavigation(),admin.locator('button.primary[type=submit]').click()]);assert.match(await admin.locator('.notice.success').innerText(),/ذخیره/);
    const managed=rows().find(r=>r.id===booking.id);assert.equal(managed.status,'in_progress');assert.equal(Number(managed.revision),2);assert.equal(managed.history.length,2);assert.equal(await admin.locator('.request-history script').count(),0);
    const csrf=await admin.locator('form[action="/admin/requests/'+booking.id+'"] input[type=hidden]').first().evaluate(el=>({name:el.name,value:el.value}));
    assert.equal((await admin.request.post(api+'/admin/requests/'+booking.id,{form:{[csrf.name]:csrf.value,revision:'1',status:'done',internal_notes:'stale'}})).status(),409);
    assert.equal((await admin.request.post(api+'/admin/requests/'+booking.id,{form:{revision:'2',status:'done',internal_notes:'no csrf'},headers:{'X-Requested-With':'XMLHttpRequest'}})).status(),403);
    const download=await admin.request.get(api+'/admin/requests/'+payment.id+'/receipt');assert.equal(download.status(),200);assert.match(download.headers()['content-disposition'],/attachment/);assert.equal(download.headers()['x-content-type-options'],'nosniff');assert.deepEqual(await download.body(),png);
    await admin.setViewportSize({width:375,height:812});await admin.goto(api+'/admin/requests/'+payment.id);assert.ok(await admin.locator('.request-attachment').isVisible());assert.ok(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await admin.screenshot({path:path.join(artifacts,'requests-admin-mobile.png')});
    const tokenResponse=await fetch(base+'/cms-api/requests/token'),token=await tokenResponse.json(),cookie=tokenResponse.headers.getSetCookie().map(c=>c.split(';')[0]).find(c=>c.startsWith('pooyesh_request_form='));
    const chunkedBody='--qa-boundary\r\nContent-Disposition: form-data; name="payload"\r\n\r\n{}\r\n--qa-boundary--\r\n';
    const chunkedStatus=await new Promise((resolve,reject)=>{const url=new URL(base+'/cms-api/requests');const request=require('node:http').request(url,{method:'POST',headers:{Origin:base,Cookie:cookie,'X-Form-Token':token.token,'Content-Type':'multipart/form-data; boundary=qa-boundary'}},response=>{response.resume();response.on('end',()=>resolve(response.statusCode));});request.on('error',reject);request.write(chunkedBody.slice(0,30));request.end(chunkedBody.slice(30));});
    assert.equal(chunkedStatus,422,'Chunked multipart body was not parsed/validated');assert.equal(rows().length,7);
    assert.deepEqual(errors,[]);console.log('All public forms passed: six entry paths, MySQL persistence, private receipt, tracking, retry/error recovery, validation, CSRF/origin, separate DataTables, admin status/notes/history, conflict protection, chunked uploads and mobile.');
  }finally{if(browser)await browser.close();console.log(fixture('cleanup'));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
