// Read-only checks for the existing original WordPress page 2485.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
const base=process.env.HOME_CHECK_URL||'http://localhost:3000',api=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080',key='custom-wp-2485';
async function main(){
  const site=await fetch(api+'/api/v1/site').then(r=>r.json()),document=site.documents[key],content=document.content;
  assert.equal(content.sourceId,2485);assert.equal(content.serviceType,'driver-cooperation');
  assert.equal(site.documents.navigation.content.regulations.filter(i=>i.path===content.publicPath).length,1);
  const manifest=await fetch(api+'/api/v1/routes').then(r=>r.json());assert.equal(manifest.routes.filter(r=>r.path===content.publicPath).length,1);
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  try{
    const page=await browser.newPage({reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>['localhost','127.0.0.1'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
    const artifacts=path.join(process.env.TEMP,'pooyesh-blog-check');fs.mkdirSync(artifacts,{recursive:true});
    for(const viewport of [{width:1440,height:1000},{width:375,height:812},{width:812,height:375}]){
      await page.setViewportSize(viewport);const response=await page.goto(base+content.publicPath,{waitUntil:'networkidle'});assert.equal(response.status(),200);
      await page.locator('.service-article .ck-content').waitFor();await page.evaluate(()=>document.fonts.ready);
      assert.equal(await page.locator('h1').innerText(),content.title);assert.equal(await page.locator('h1').count(),1);
      assert.equal(await page.locator('.blog-comments').count(),0,'Page accidentally treated as blog post');
      assert.equal(decodeURI(await page.locator('.service-sidebar a[aria-current=page]').getAttribute('href')),content.publicPath);
      const body=await page.locator('.service-article .ck-content').evaluate((root,html)=>{
        const source=new DOMParser().parseFromString(html,'text/html');const normalize=t=>t.replace(/\s+/g,' ').trim();
        return {same:normalize(root.textContent)===normalize(source.body.textContent),font:getComputedStyle(root).fontFamily,rtl:getComputedStyle(root).direction,unsafe:root.querySelectorAll('script,iframe,object,embed,[onerror],[onclick]').length};
      },content.html);
      assert.ok(body.same,'Page text lost');assert.ok(body.font.startsWith('Estedad'));assert.equal(body.rtl,'rtl');assert.equal(body.unsafe,0);
      assert.equal(decodeURI(await page.locator('link[rel=canonical]').getAttribute('href')),'https://pooyeshtak30.ir'+content.publicPath);
      assert.ok(await page.locator('.homepage-footer a').evaluateAll((links,target)=>links.some(a=>decodeURI(new URL(a.href).pathname)===target),content.publicPath));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal viewport overflow');
      await page.screenshot({path:path.join(artifacts,`driver-page-${viewport.width}.png`)});
      console.log('Driver page verified at '+viewport.width+'px.');
    }
    const noSlash=await fetch(base+content.publicPath.slice(0,-1),{redirect:'manual'});assert.equal(noSlash.status,301);assert.equal(decodeURI(noSlash.headers.get('location')),content.publicPath);
    const wpId=await fetch(base+'/?page_id=2485',{redirect:'manual'});assert.equal(wpId.status,301);assert.equal(decodeURI(wpId.headers.get('location')),content.publicPath);
    await page.goto(base+'/',{waitUntil:'networkidle'});assert.equal(decodeURI(await page.locator('#cooperation a.action-button').getAttribute('href')),content.publicPath);
    await page.locator('#cooperation a.action-button').click();await page.waitForFunction(()=>!!document.querySelector('.service-article'));assert.equal(await page.locator('h1').innerText(),content.title);
    const credentials=fs.readFileSync(path.resolve(__dirname,'../../Backend/writable/admin-credentials.txt'),'utf8'),admin=await browser.newPage();
    await admin.goto(api+'/admin/login');await admin.locator('[name=email]').fill(process.env.CMS_ADMIN_EMAIL||credentials.match(/Email: (.*)/)[1].trim());await admin.locator('[name=password]').fill(process.env.CMS_ADMIN_PASSWORD||credentials.match(/Password: (.*)/)[1].trim());
    await Promise.all([admin.waitForURL(api+'/admin'),admin.locator('button[type=submit]').click()]);
    await admin.goto(api+'/admin/pages');await admin.waitForFunction(()=>window.cmsDataTable);await admin.locator('.dt-search input').fill(content.title);await admin.locator(`a[href="/admin/content/${key}"]`).waitFor();
    await admin.goto(api+'/admin/content/'+key);await admin.locator('.ck-editor__editable').waitFor();assert.equal(await admin.locator('[data-content-field=title]').inputValue(),content.title);assert.ok((await admin.locator('.ck-editor__editable').innerText()).includes('مدارک و اطلاعات لازم'));
    assert.deepEqual(errors,[]);console.log('Driver cooperation passed: complete original body, shared page layout, responsive RTL/Estedad, canonical/301s, internal homepage/footer links and editable admin page.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
