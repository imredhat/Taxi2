// Read-only UI check: calendar selection never submits a request.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
const base=process.env.HOME_CHECK_URL||'http://localhost:3000';
async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
    const artifacts=path.join(process.env.TEMP,'pooyesh-blog-check');fs.mkdirSync(artifacts,{recursive:true});
    await page.goto(base+'/book-a-ride/',{waitUntil:'networkidle'});
    const options=await page.locator('select[name=vehicle] option').allTextContents();assert.equal(options.length,8);assert.equal(options.at(-1),'ون');
    const trigger=page.locator('.persian-date-trigger');await trigger.focus();await page.keyboard.press('Enter');
    const calendar=page.getByRole('dialog',{name:'انتخاب تاریخ شمسی'});await calendar.waitFor();
    const settled=()=>page.waitForFunction(()=>{const n=document.querySelector('.pooyesh-calendar');return n&&getComputedStyle(n).opacity==='1'&&getComputedStyle(n.querySelector('.vpd-content')).opacity==='1'});
    await calendar.locator('[data-iso-date]').first().waitFor();
    assert.ok(await calendar.locator('.vpd-content').evaluate(n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth}));
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    assert.ok(await calendar.locator('[data-iso-date]').evaluateAll((nodes,today)=>nodes.every(n=>n.dataset.isoDate>=today||n.getAttribute('aria-disabled')==='true'),today));
    const target=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+2*86400000));
    for(let i=0;i<3&&!await calendar.locator(`[data-iso-date="${target}"]`).count();i++)await calendar.locator('.vpd-next').click();
    await settled();await page.screenshot({path:path.join(artifacts,'calendar-booking-mobile.png')});
    await calendar.locator(`[data-iso-date="${target}"]`).click();assert.equal(await page.locator('[name=date]').inputValue(),target);assert.match(await trigger.innerText(),/[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}/);
    await trigger.click();await calendar.waitFor();await page.keyboard.press('Escape');await calendar.waitFor({state:'detached'});assert.equal(await trigger.evaluate(n=>n===document.activeElement),true);
    await page.setViewportSize({width:812,height:375});await trigger.click();await calendar.waitFor();await settled();await page.screenshot({path:path.join(artifacts,'calendar-booking-landscape.png')});await calendar.getByRole('button',{name:'بستن تقویم'}).click();
    await page.setViewportSize({width:375,height:812});await page.goto(base+'/',{waitUntil:'networkidle'});
    await page.locator('#reservation input').nth(0).fill('تهران');await page.locator('#reservation input').nth(1).fill('کرج');await page.locator('#reservation button[type=submit]').click();
    const booking=page.locator('dialog[open]');await booking.locator('.persian-date-trigger').click();await calendar.waitFor();
    await calendar.locator('[data-iso-date]').first().waitFor();await settled();await page.screenshot({path:path.join(artifacts,'calendar-hero-mobile.png')});
    await page.keyboard.press('Escape');await calendar.waitFor({state:'detached'});assert.equal(await booking.count(),1,'Escape closed the booking behind the calendar');
    await page.keyboard.press('Escape');assert.equal(await page.locator('dialog[open]').count(),0);
    assert.deepEqual(errors,[]);console.log('Calendar UI passed: Persian grid, selectable dates, blocked past days, eight vehicle options, keyboard/focus, nested modal Escape, mobile and landscape.');
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
