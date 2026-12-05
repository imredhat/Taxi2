// Local-only UI check; cleans only its own unpredictable QA records.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process')
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'))
const base=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080',backend=path.resolve(__dirname,'../../Backend'),marker='qa-requests-'+crypto.randomBytes(8).toString('hex')
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname),'This check may create fixtures only on a local server')
const fixture=action=>execFileSync('php',['tests/requests_fixture.php',action,marker],{cwd:backend,encoding:'utf8'}).trim()
const types=['booking','proforma','contact','rating','payment']
const number=text=>Number(text.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٬,\s]/g,''))
async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const credentials=fs.readFileSync(path.join(backend,'writable/admin-credentials.txt'),'utf8')
    await page.goto(base+'/admin/login')
    await page.locator('[name=email]').fill(process.env.CMS_ADMIN_EMAIL||credentials.match(/Email: (.*)/)[1].trim())
    await page.locator('[name=password]').fill(process.env.CMS_ADMIN_PASSWORD||credentials.match(/Password: (.*)/)[1].trim())
    await Promise.all([page.waitForURL(base+'/admin'),page.locator('button[type=submit]').click()])
    async function count(selector){const badge=page.locator(selector+' .request-count');return await badge.count()?number(await badge.textContent()):0}
    const link=type=>`#admin-sidebar a[href="/admin/requests${type==='all'?'':'/type/'+type}"]`
    const group=page.locator('#admin-sidebar details').filter({has:page.locator('summary.request-nav-label')}).first()
    const initial={};for(const type of ['all',...types])initial[type]=await count(link(type))
    fixture('seed-badges');const entries=JSON.parse(fixture('inspect'))
    await page.goto(base+'/admin/account');await group.locator('summary').click()
    async function expectCounts(remaining){
      for(const type of ['all',...types]){
        const expected=initial[type]+(type==='all'?remaining.length:remaining.filter(t=>t===type).length)
        assert.equal(await count(link(type)),expected,type+' count')
        if(!expected)assert.equal(await page.locator(link(type)+' .request-count').count(),0,'Zero badge must be hidden')
      }
      assert.equal(await count('#admin-sidebar summary.request-nav-label'),initial.all+remaining.length)
    }
    await expectCounts(types)
    const artifacts=path.join(process.env.TEMP,'pooyesh-blog-check');fs.mkdirSync(artifacts,{recursive:true})
    await page.screenshot({path:path.join(artifacts,'admin-request-badges-desktop.png')})
    for(const [index,entry]of entries.entries()){
      await page.goto(base+'/admin/requests/'+entry.id);await expectCounts(types.slice(index))
      await page.locator('[name=status]').selectOption('in_progress')
      await Promise.all([page.waitForNavigation(),page.locator('button.primary[type=submit]').click()])
      await expectCounts(types.slice(index+1))
      if(index===0){
        await page.setViewportSize({width:375,height:812});await page.locator('.sidebar-toggle').click()
        assert.ok(await group.locator('summary .request-count').isVisible())
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        await page.screenshot({path:path.join(artifacts,'admin-request-badges-mobile.png')})
        await page.setViewportSize({width:812,height:375});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        await page.addStyleTag({content:'.request-nav-label{font-size:20px!important}.request-count{font-size:18px!important}'})
        assert.ok(await page.locator('#admin-sidebar nav').evaluate(n=>n.scrollWidth<=n.clientWidth))
        await page.setViewportSize({width:1440,height:1000})
      }
    }
    assert.deepEqual(errors,[])
    console.log('Request badges passed: all five types, total, zero hiding, global pages, status changes, mobile/landscape and large text.')
  }finally{await browser.close();console.log(fixture('cleanup'))}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
