// End-to-end comments check. Only creates/moderates/removes its own random QA post.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
const base=process.env.HOME_CHECK_URL||'http://localhost:3000',api=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080';
const key='post-qa-comments-'+crypto.randomBytes(8).toString('hex'),backend=path.resolve(__dirname,'../../Backend');
const fixture=action=>execFileSync('php',[path.join(backend,'tests/comments_fixture.php'),action,key],{cwd:backend,encoding:'utf8'}).trim();
async function main(){
  let browser;
  try{
    const {path:postPath}=JSON.parse(fixture('create'));
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
    const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>['localhost','127.0.0.1'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
    const response=await page.goto(base+postPath,{waitUntil:'networkidle'});assert.equal(response.status(),200);
    assert.match(await response.text(),/comments-title/,'Comments not server rendered');
    assert.equal(await page.locator('.comments-empty').count(),1);
    assert.equal(await page.locator('[data-article-toc] a[href="#comments-title"]').count(),0,'Comments contaminated TOC');
    const privateEmail='private-'+key+'@example.test',text='دیدگاه تست <img src=x onerror="window.commentXss=true"> متن امن';
    await page.locator('#comment-name').fill('مسافر آزمایشی '+key.slice(-8));
    await page.locator('#comment-email').fill(privateEmail);
    await page.locator('#comment-body').fill(text);
    await page.locator('#comment-form button[type=submit]').click();
    await page.locator('#comment-form .comments-notice').waitFor({timeout:30000});
    assert.match(await page.locator('#comment-form .comments-notice').innerText(),/پس از تأیید/);
    let rows=JSON.parse(fixture('inspect'));assert.equal(rows.length,1);assert.equal(rows[0].status,'pending');assert.equal(rows[0].body,text);
    const id=rows[0].id;
    let publicData=await fetch(`${base}/cms-api/comments/${key}`).then(r=>r.json());assert.equal(publicData.total,0);
    // Origin/CSRF guards do not rely on a browser hiding the API URL.
    assert.equal((await fetch(`${base}/cms-api/comments/${key}`,{method:'POST',headers:{Origin:'https://evil.example','Content-Type':'application/json'},body:'{}'})).status,403);
    assert.equal((await fetch(`${base}/cms-api/comments/${key}`,{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:'{}'})).status,403);
    assert.equal((await fetch(`${api}/comments/${key}`,{method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'XMLHttpRequest'},body:JSON.stringify({name:'مسافر',body:'متن نامعتبر'})})).status,403);
    // Validate backend inputs/draft exclusion with a genuine CI form token.
    async function backendPost(slug,body){const response=await fetch(api+'/comments/token'),form=await response.json();const cookie=form.protection==='session'?response.headers.getSetCookie().map(c=>c.split(';')[0]).find(c=>c.startsWith(form.cookieName+'=')):`${form.cookieName}=${form.token}`;return fetch(api+'/comments/'+slug,{method:'POST',headers:{'Content-Type':'application/json',[form.headerName]:form.token,Cookie:cookie,'X-Requested-With':'XMLHttpRequest'},body:JSON.stringify(body)});}
    assert.equal((await backendPost(key,{name:'a',email:'bad',body:'a'})).status,422);
    assert.equal((await backendPost(key,{name:'مسافر',body:'دیدگاه ربات',website:'https://bot.example'})).status,422);
    assert.equal((await backendPost('missing-'+key,{name:'مسافر',body:'مطلب موجود نیست'})).status,404);
    // Replaying a lost response creates no duplicate.
    assert.equal((await backendPost(key,{name:rows[0].name,email:privateEmail,body:text})).status,201);
    assert.equal(JSON.parse(fixture('inspect')).length,1);
    const credentialsFile=path.join(backend,'writable/admin-credentials.txt'),credentials=fs.existsSync(credentialsFile)?fs.readFileSync(credentialsFile,'utf8'):'';
    const email=process.env.CMS_ADMIN_EMAIL||credentials.match(/Email: (.*)/)?.[1].trim(),password=process.env.CMS_ADMIN_PASSWORD||credentials.match(/Password: (.*)/)?.[1].trim();
    assert.ok(email&&password,'Provide CMS_ADMIN_EMAIL and CMS_ADMIN_PASSWORD for the test.');
    const admin=await browser.newPage();
    await admin.goto(api+'/admin/login');await admin.locator('input[name=email]').fill(email);await admin.locator('input[name=password]').fill(password);
    await Promise.all([admin.waitForURL(api+'/admin'),admin.locator('button[type=submit]').click()]);
    await admin.goto(api+'/admin/blog/comments');await admin.waitForFunction(()=>window.cmsDataTable);
    assert.equal(await admin.locator('a[aria-current=page][href="/admin/blog/comments"]').count(),1);
    await admin.locator('.dt-search input').fill(key.slice(-8));assert.equal(await admin.locator('#comments-table tbody tr').count(),1);
    await admin.goto(api+'/admin/blog/comments/'+id);
    assert.equal(await admin.locator('.comment-preview img').count(),0,'Admin executed HTML');
    assert.ok((await admin.locator('.comment-preview').innerText()).includes('<img'));
    // The moderation POST also requires admin CSRF, even in an authenticated session.
    const missingCsrf=await admin.request.post(api+'/admin/blog/comments/'+id,{form:{status:'approved',revision:'1'},headers:{'X-Requested-With':'XMLHttpRequest'}});assert.equal(missingCsrf.status(),403);
    async function moderate(status){await admin.goto(api+'/admin/blog/comments/'+id);await admin.locator('select[name=status]').selectOption(status);await Promise.all([admin.waitForNavigation(),admin.locator('button.primary[type=submit]').click()]);assert.match(await admin.locator('.notice.success').innerText(),/ذخیره/);}
    await moderate('approved');assert.equal(JSON.parse(fixture('inspect'))[0].status,'approved');
    await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('.comments-list>li').count(),1);
    assert.equal(await page.locator('.comment-content p').innerText(),text);assert.equal(await page.locator('.comment-content img').count(),0);assert.equal(await page.evaluate(()=>window.commentXss),undefined);
    publicData=await fetch(`${base}/cms-api/comments/${key}`).then(r=>r.json());assert.equal(publicData.total,1);assert.deepEqual(Object.keys(publicData.comments[0]),['id','name','body','createdAt']);assert.ok(!JSON.stringify(publicData).includes(privateEmail));
    const artifacts=path.join(process.env.TEMP,'pooyesh-blog-check');fs.mkdirSync(artifacts,{recursive:true});
    for(const viewport of [{width:1440,height:1000},{width:375,height:812},{width:812,height:375}]){
      await page.setViewportSize(viewport);await page.locator('.blog-comments').scrollIntoViewIfNeeded();await page.evaluate(()=>document.fonts.ready);
      assert.ok(await page.locator('.blog-comments').evaluate(el=>getComputedStyle(el).fontFamily.startsWith('Estedad')),'Wrong comment font');
      const layout=await page.locator('.blog-comments').evaluate(el=>{const box=el.getBoundingClientRect();return {left:box.left,right:box.right,width:innerWidth,overflow:el.scrollWidth>el.clientWidth};});assert.ok(layout.left>=0&&layout.right<=layout.width&&!layout.overflow,'Comment overflow '+JSON.stringify(viewport));
      assert.ok(await page.locator('#comment-form button[type=submit]').evaluate(el=>el.getBoundingClientRect().height>=44));
      await page.screenshot({path:path.join(artifacts,`comments-${viewport.width}.png`)});
    }
    // Server validation keeps the user's text and shows an accessible error.
    await page.locator('#comment-name').fill('مسافر');await page.locator('#comment-body').fill('متن حفظ شود');
    await page.route('**/cms-api/comments/'+key,route=>route.request().method()==='POST'?route.fulfill({status:422,contentType:'application/json',body:JSON.stringify({data:{error:'نمونه خطای اعتبارسنجی',errors:{body:'متن دیدگاه را بررسی کنید.'}}})}):route.continue());
    await page.locator('#comment-form button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#comment-body-error'));
    assert.equal(await page.locator('#comment-body').inputValue(),'متن حفظ شود');assert.equal(await page.locator('#comment-body').getAttribute('aria-invalid'),'true');assert.equal(await page.locator('#comment-body').evaluate(el=>el===document.activeElement),true);
    await page.unroute('**/cms-api/comments/'+key);
    // Empty/invalid comment pages do not create indexable article URL variants.
    assert.equal((await fetch(`${base}/cms-api/comments/${key}?page=2`)).status,404);
    await moderate('rejected');await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('.comments-list>li').count(),0);assert.equal(await page.locator('.comments-empty').count(),1);
    const limits=await page.evaluate(async key=>{const statuses=[];for(let i=0;i<6;i++){const {token}=await fetch('/cms-api/comments/token').then(r=>r.json());const r=await fetch('/cms-api/comments/'+key,{method:'POST',headers:{'Content-Type':'application/json','X-Comment-Token':token},body:JSON.stringify({name:'a',body:'a'})});statuses.push(r.status);}return statuses;},key);assert.ok(limits.includes(429),'Missing spam rate limit');
    assert.deepEqual(errors,[]);
    console.log('Blog comments passed: SSR/form -> pending SQL record -> authenticated CSRF-protected moderation -> safe public display/rejection; privacy, duplicates, validation, CSRF/origin, rate limit, desktop/mobile/landscape and recovery.');
  }finally{if(browser)await browser.close();console.log(fixture('remove'));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
