// Admin Jalali rendering/editing. Only writes an unpredictable disposable draft.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
const base=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080',backend=path.resolve(__dirname,'../../Backend');
const ascii=value=>value.replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
const jalali=iso=>new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'}).format(new Date(iso.slice(0,10)+'T12:00:00Z'));
async function main(){
  let browser,fixture;
  try{
    const before=await fetch(base+'/api/v1/site').then(r=>r.json());
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
    const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
    const credentials=fs.readFileSync(path.join(backend,'writable/admin-credentials.txt'),'utf8');
    await page.goto(base+'/admin/login');await page.locator('[name=email]').fill(process.env.CMS_ADMIN_EMAIL||credentials.match(/Email: (.*)/)[1].trim());await page.locator('[name=password]').fill(process.env.CMS_ADMIN_PASSWORD||credentials.match(/Password: (.*)/)[1].trim());
    await Promise.all([page.waitForURL(base+'/admin'),page.locator('button[type=submit]').click()]);
    for(const type of ['blog','pages']){
      await page.goto(base+'/admin/'+type);await page.waitForFunction(()=>window.cmsDataTable);
      await page.evaluate(()=>window.cmsDataTable.search('').page.len(100).order([3,'asc']).draw());
      const dates=await page.locator('#documents-table tbody tr td:nth-child(4)').evaluateAll(cells=>cells.map(cell=>({raw:cell.dataset.order,text:cell.querySelector('time').textContent})));
      assert.ok(dates.length>10);assert.deepEqual(dates.map(d=>d.raw),dates.map(d=>d.raw).sort());
      assert.ok(dates.every(d=>/^[۱۲۳۴۵۶۷۸۹۰]{4}\/[۱۲۳۴۵۶۷۸۹۰]{2}\/[۱۲۳۴۵۶۷۸۹۰]{2}/.test(d.text)));
      const link=await page.locator('#documents-table tbody tr a.table-edit').first().getAttribute('href');await page.goto(base+link);await page.waitForFunction(()=>window.cmsRichEditor);
      const payload=JSON.parse(await page.locator('#editor-data').textContent());
      if(type==='blog'){
        assert.equal(await page.locator('[name=published_jalali]').inputValue(),jalali(payload.publishedLocal||payload.date));
        assert.equal(await page.locator('[name=published_jalali]').getAttribute('readonly'),'');
        assert.equal(await page.locator('[name=published_local]').getAttribute('type'),'hidden');
      }else if(payload.date)assert.equal(await page.locator('[name=content_date_jalali]').inputValue(),jalali(payload.date));
      assert.equal(await page.locator('input[type=date],input[type=datetime-local]').count(),0);
    }
    for(const target of ['requests','blog/comments']){
      await page.goto(base+'/admin/'+target);await page.waitForFunction(()=>window.cmsDataTable);assert.ok((await page.locator('thead').innerText()).includes('شمسی'));
    }
    const slug='qa-cms-'+crypto.randomBytes(8).toString('hex');fixture='post-'+slug;
    await page.goto(base+'/admin/blog/create');await page.locator('[name=title]').fill('آزمون موقت تاریخ شمسی');await page.locator('[name=slug]').fill(slug);
    await page.locator('main button[type=submit]').click();await page.waitForURL(base+'/admin/content/'+fixture);await page.waitForFunction(()=>window.cmsRichEditor);
    await page.locator('[name=published_jalali][data-calendar-ready=true]').click();
    const calendar=page.locator('.pooyesh-calendar');await calendar.locator('.vpd-year-label').click();
    await calendar.getByRole('button',{name:'۱۴۰۴',exact:true}).click();
    await calendar.getByRole('button',{name:'مرداد',exact:true}).click();
    await calendar.locator('[data-iso-date="2025-08-01"]').click();
    await page.locator('[name=published_time]').fill('۱۳:۱۴:۱۵');
    assert.equal(await page.locator('[name=published_jalali]').evaluate(n=>n.checkValidity()),true);
    await Promise.all([page.waitForNavigation(),page.locator('#content-editor button[type=submit]').first().click()]);await page.waitForFunction(()=>window.cmsRichEditor);
    assert.equal(await page.locator('.notice.success').count(),1);
    let payload=JSON.parse(await page.locator('#editor-data').textContent());assert.equal(payload.date,'2025-08-01');assert.equal(payload.publishedLocal,'2025-08-01T13:14:15');assert.equal(payload.publishedAt,'2025-08-01T09:44:15Z');
    assert.equal(await page.locator('[name=published_jalali]').inputValue(),'۱۴۰۴/۰۵/۱۰');assert.equal(ascii(await page.locator('[name=published_time]').inputValue()),'13:14:15');
    const dates=await page.locator('.revision-panel bdi').allTextContents();assert.ok(dates.length&&dates.every(d=>/^[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}/.test(d)));
    // Shape-valid but nonexistent leap day must be rejected on the server.
    await page.locator('[name=published_jalali]').evaluate(n=>n.value='۱۴۰۴/۱۲/۳۰');await Promise.all([page.waitForNavigation(),page.locator('#content-editor button[type=submit]').first().click()]);await page.waitForFunction(()=>window.cmsRichEditor);
    assert.ok((await page.locator('.notice.error:visible').innerText()).includes('معتبر نیست'));await page.reload();await page.waitForFunction(()=>window.cmsRichEditor);
    assert.equal(await page.locator('[name=published_jalali]').inputValue(),'۱۴۰۴/۰۵/۱۰');assert.equal((await fetch(base+'/api/v1/content/'+fixture)).status,404);
    await page.setViewportSize({width:375,height:812});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const after=await fetch(base+'/api/v1/site').then(r=>r.json());assert.deepEqual(after.documents,before.documents,'Existing published documents changed');assert.deepEqual(errors,[]);
    console.log('Admin Jalali browser check passed: real lists, numeric date sorting, imported readonly dates, page fields, draft save/UTC preservation, leap-day rejection, revision history and mobile layout.');
  }finally{
    await browser?.close();
    if(fixture)execFileSync('php',[path.join(backend,'tests/cleanup_cms_fixture.php'),fixture],{cwd:backend,stdio:'pipe'});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
