// Real authenticated logo upload -> CMS -> SSR/browser. Restores the original logo in finally.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
const base=process.env.HOME_CHECK_URL||'http://localhost:3000',api=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080',backend=path.resolve(__dirname,'../../Backend');
assert.ok([base,api].every(url=>['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname)),'This mutating regression is local-only.');
async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  let original,changed=false,uploaded='',uploadedHash='';const admin=await browser.newPage(),errors=[];
  admin.on('dialog',d=>d.accept());admin.on('pageerror',e=>errors.push(e.message));
  async function state(){
    await admin.goto(api+'/admin/sections/header-logo',{waitUntil:'networkidle'});await admin.waitForFunction(()=>window.cmsContent);
    const form=admin.locator('#content-editor');return {content:JSON.parse(await admin.locator('#editor-data').textContent()),revision:await form.locator('[name=revision]').inputValue(),title:await form.locator('[name=title]').inputValue(),csrf:await form.locator('input[type=hidden]').first().evaluate(n=>({name:n.name,value:n.value}))};
  }
  try{
    const credentials=fs.readFileSync(path.join(backend,'writable/admin-credentials.txt'),'utf8');await admin.goto(api+'/admin/login');
    await admin.locator('[name=email]').fill(process.env.CMS_ADMIN_EMAIL||credentials.match(/Email: (.*)/)[1].trim());await admin.locator('[name=password]').fill(process.env.CMS_ADMIN_PASSWORD||credentials.match(/Password: (.*)/)[1].trim());
    await Promise.all([admin.waitForURL(api+'/admin'),admin.locator('button[type=submit]').click()]);
    const before=await fetch(api+'/api/v1/site').then(r=>r.json());original=(await state()).content.logo;
    assert.equal(await admin.locator('#editor-fields > label').first().getAttribute('class'),'editor-field wide logo-upload-field');
    const png=await admin.evaluate(()=>{const c=document.createElement('canvas');c.width=160;c.height=80;const x=c.getContext('2d');x.fillStyle='#0b5d47';x.fillRect(20,10,120,60);x.fillStyle='#fff';x.font='bold 35px sans-serif';x.fillText('P',69,54);return c.toDataURL('image/png').split(',')[1];});
    const uploadResponse=admin.waitForResponse(r=>r.url().endsWith('/admin/editor-upload')&&r.request().method()==='POST');
    await admin.locator('.logo-upload-field input[type=file]').setInputFiles({name:'qa-logo.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    const response=await uploadResponse;assert.equal(response.status(),200);uploaded=(await response.json()).url;
    uploadedHash=crypto.createHash('sha256').update(Buffer.from(await fetch(uploaded).then(r=>r.arrayBuffer()))).digest('hex');
    await admin.waitForFunction(url=>window.cmsContent.logo===url,uploaded);
    await admin.locator('.logo-upload-field .media-preview').waitFor();
    changed=true;await Promise.all([admin.waitForNavigation(),admin.locator('#content-editor button[type=submit]').click()]);assert.equal(await admin.locator('.notice.success').count(),1);
    const after=await fetch(api+'/api/v1/site').then(r=>r.json());assert.equal(after.documents.navigation.content.logo,uploaded);
    assert.deepEqual({...after.documents.navigation.content,logo:original},before.documents.navigation.content);
    for(const [key,doc]of Object.entries(before.documents))if(key!=='navigation')assert.deepEqual(after.documents[key],doc,'Unrelated document changed: '+key);
    const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});page.on('pageerror',e=>errors.push(e.message));
    const post=Object.entries(before.documents).find(([key])=>key.startsWith('post-'))?.[1];
    const paths=['/','/about/','/contact/','/book-a-ride/','/وبلاگ/',before.documents.navigation.content.regulations[0].path,...(post?[post.content.publicPath]:[])];
    for(const route of paths){
      await page.goto(base+route,{waitUntil:'networkidle'});
      for(const selector of ['.public-header .brand-icon img','.homepage-footer .brand-mark img']){
        const image=page.locator(selector);assert.equal(await image.getAttribute('src'),uploaded);
        assert.ok(await image.evaluate(n=>n.complete&&n.naturalWidth>0));assert.equal(await image.evaluate(n=>getComputedStyle(n).objectFit),'contain');
      }
      assert.equal(await page.locator('link[rel=icon]').count(),1);assert.equal(await page.locator('link[rel=icon]').getAttribute('href'),'https://pooyeshtak30.ir/favicon.png');
      assert.equal(await page.locator('link[rel=icon]').getAttribute('type'),'image/png');
      const iconResponse=await fetch(base+'/favicon.png'),icon=Buffer.from(await iconResponse.arrayBuffer());
      assert.equal(iconResponse.status,200);assert.match(iconResponse.headers.get('content-type'),/^image\/png/);
      assert.equal(icon.readUInt32BE(16),192);assert.equal(icon.readUInt32BE(20),192);
      const schema=JSON.parse(await page.locator('script[type="application/ld+json"]').last().textContent());assert.equal(schema['@graph'].find(n=>n['@type']==='Organization').logo.url,uploaded);
      const html=await page.request.get(page.url()).then(r=>r.text());assert.ok(html.includes('"logo":{"@type":"ImageObject","url":"'+uploaded+'"}'),'SSR logo differs from browser');
      if(route==='/about/')assert.equal(await page.locator('.identity-visual .site-logo').getAttribute('src'),uploaded);
    }
    await page.goto(base+'/',{waitUntil:'networkidle'});await page.locator('.homepage-footer .footer-bottom button').click();await page.locator('.login-modal').waitFor();assert.equal(await page.locator('.login-modal .site-logo').getAttribute('src'),uploaded);
    await page.setViewportSize({width:375,height:812});await page.locator('.login-modal .close-button').click();await page.locator('.login-modal').waitFor({state:'detached'});await page.evaluate(()=>window.scrollTo(0,0));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const artifacts=path.join(process.env.TEMP,'pooyesh-blog-check');fs.mkdirSync(artifacts,{recursive:true});await page.screenshot({path:path.join(artifacts,'site-logo-mobile.png')});
    // The remove control must also save to the shared source.
    await state();await admin.locator('.logo-upload-field button.mini').click();await Promise.all([admin.waitForNavigation(),admin.locator('#content-editor button[type=submit]').click()]);
    await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('.public-header .site-logo').getAttribute('src'),'/images/pooyesh/site-logo.svg');assert.equal(await page.locator('.homepage-footer .site-logo').getAttribute('src'),'/images/pooyesh/site-logo.svg');
    const defaultIcon=await fetch(base+'/favicon.png');assert.equal(defaultIcon.status,200);assert.equal(Buffer.from(await defaultIcon.arrayBuffer()).readUInt32BE(16),192);
    assert.deepEqual(errors,[]);console.log('Shared logo passed: actual upload/preview/save/removal, isolated CMS data, header/footer on seven page types, About, login, square PNG favicon, SSR schema and mobile.');
  }finally{
    try{
      if(changed){const s=await state();s.content.logo=original;const restored=await admin.request.post(api+'/admin/sections/header-logo',{form:{[s.csrf.name]:s.csrf.value,revision:s.revision,title:s.title,content:JSON.stringify(s.content)},maxRedirects:0});assert.ok([302,303].includes(restored.status()),'Original logo restoration failed');assert.equal((await fetch(api+'/api/v1/site').then(r=>r.json())).documents.navigation.content.logo,original);}
      if(uploaded&&uploadedHash)execFileSync('php',[path.join(backend,'tests/cleanup_logo_fixture.php'),path.basename(new URL(uploaded).pathname),uploadedHash],{cwd:backend,stdio:'pipe'});
    }finally{await browser.close();}
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
