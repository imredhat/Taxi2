const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
const backend=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080',frontend=process.env.HOME_CHECK_URL||'http://localhost:3000';
async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const context=await browser.newContext(),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',dialog=>dialog.accept());
  await page.route('**/*',route=>/^(localhost|127\.0\.0\.1)$/.test(new URL(route.request().url()).hostname)?route.continue():route.abort());
  let original,changed=false,fixture=null,fixtureImage='';
  async function state(id){
    await page.goto(backend+'/admin/sections/'+id,{waitUntil:'networkidle'});
    return {content:JSON.parse(await page.locator('#editor-data').textContent()),revision:await page.locator('[name=revision]').inputValue(),title:await page.locator('[name=title]').inputValue(),token:await page.locator('#content-editor input[type=hidden]').first().getAttribute('name'),hash:await page.locator('#content-editor input[type=hidden]').first().inputValue()};
  }
  const save=(s,content,revision=s.revision)=>page.request.post(backend+'/admin/sections/hero-slides',{form:{[s.token]:s.hash,revision,title:s.title,content:JSON.stringify(content)},maxRedirects:0});
  try{
    assert.equal((await page.request.get(backend+'/admin',{maxRedirects:0})).status(),302);
    assert.equal((await page.request.post(backend+'/admin/login',{form:{email:'x@y.test',password:'invalid'},maxRedirects:0})).status(),403);
    const credentials=fs.readFileSync(path.resolve(__dirname,'../../Backend/writable/admin-credentials.txt'),'utf8');
    await page.goto(backend+'/admin/login');
    await page.locator('[name=email]').fill(process.env.CMS_ADMIN_EMAIL||credentials.match(/Email: (.*)/)[1].trim());
    await page.locator('[name=password]').fill(process.env.CMS_ADMIN_PASSWORD||credentials.match(/Password: (.*)/)[1].trim());
    await page.locator('button[type=submit]').click();await page.waitForURL(backend+'/admin');
    assert.equal(await page.locator('main form').count(),0,'Dashboard must not contain all editors');
    assert.equal(await page.locator('.cms-datatable').count(),0);
    const before=await fetch(backend+'/api/v1/site').then(r=>r.json());
    let s=await state('hero-slides');original=structuredClone(s.content);
    const marker='تست اتصال واقعی پنل و API';
    if(original.slides[0].title===marker)original.slides[0].title=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../Backend/app/Database/Seeds/site-content.json'),'utf8')).find(d=>d.slug==='homepage').content.slides[0].title;
    const updated=structuredClone(original);updated.slides[0].title=marker;
    changed=[302,303].includes((await save(s,updated)).status());assert.ok(changed);
    const after=await fetch(backend+'/api/v1/site').then(r=>r.json());
    assert.equal(after.documents.homepage.content.slides[0].title,marker);
    assert.equal(after.documents.homepage.content.copy['strong-022'],before.documents.homepage.content.copy['strong-022'],'Editing slides changed hero stats');
    const latest=await state('hero-slides');assert.equal((await save(latest,updated,s.revision)).status(),409);
    await page.goto(frontend+'/',{waitUntil:'networkidle'});assert.ok((await page.locator('h1').innerText()).includes(marker));
    await state('hero-stats');assert.equal(await page.locator('#editor-fields .control').count(),8);
    await page.goto(backend+'/admin/blog',{waitUntil:'networkidle'});
    await page.waitForFunction(()=>!!window.cmsDataTable);
    assert.equal(await page.locator('#documents-table tbody tr').count(),10);
    await page.locator('.dt-search input').fill('zz-no-article');await page.waitForTimeout(200);assert.equal(await page.locator('.dt-empty').count(),1);
    await page.locator('.dt-search input').fill('');await page.locator('.dt-length select').selectOption('25');assert.equal(await page.locator('#documents-table tbody tr').count(),25);
    await page.goto(backend+'/admin/blog/create',{waitUntil:'networkidle'});
    const slug='qa-cms-'+crypto.randomBytes(8).toString('hex');fixture='post-'+slug;
    await page.locator('[name=title]').fill('مطلب موقت آزمون خودکار');await page.locator('[name=slug]').fill(slug);
    await page.locator('main button[type=submit]').click();await page.waitForURL('**/admin/content/'+fixture);
    await page.waitForFunction(()=>!!window.cmsRichEditor);
    assert.ok((await page.locator('.ck-menu-bar').innerText()).includes('درج'),'Editor menu must be translated');
    assert.equal((await fetch(backend+'/api/v1/content/'+fixture)).status,404,'Draft leaked through API');
    const image=await page.evaluate(async()=>{
      const canvas=document.createElement('canvas');canvas.width=4;canvas.height=4;canvas.getContext('2d').fillRect(0,0,4,4);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      return window.cmsUploadFile(new File([blob],'cms-test.png',{type:'image/png'}));
    });
    fixtureImage=new URL(image).pathname.split('/').pop();
    await page.evaluate(url=>window.cmsRichEditor.setData('<h2>عنوان آزمون</h2><p style="color:#ff0000;text-align:center;font-size:20px">متن رنگی برای تست ذخیره</p><figure class="image"><img src="'+url+'" alt="تصویر آزمون"></figure><figure class="table"><table><tbody><tr><td>سلول نمونه</td></tr></tbody></table></figure>'),image);
    await page.locator('[name="categories[]"]').first().check();
    await page.locator('.taxonomy-picker').last().locator('summary').click();
    await page.locator('[name="tags[]"]').first().check();
    const categoryId=Number(await page.locator('[name="categories[]"]').first().inputValue()),tagId=Number(await page.locator('[name="tags[]"]').first().inputValue());
    await page.locator('[name=published_local]').fill('2024-02-10T07:08:09');
    await page.locator('[name=published]').check();
    await page.locator('main button[type=submit]').click();await page.waitForLoadState('networkidle');await page.waitForFunction(()=>!!window.cmsRichEditor);
    const stored=await fetch(backend+'/api/v1/content/'+fixture).then(r=>r.json());
    assert.equal(stored.content.publishedLocal,'2024-02-10T07:08:09');
    assert.equal(stored.content.publishedAt,'2024-02-10T03:38:09Z');
    assert.deepEqual(stored.content.categories.map(t=>t.id),[categoryId]);
    assert.deepEqual(stored.content.tags.map(t=>t.id),[tagId]);
    assert.ok(stored.content.html.includes('text-align:center')||stored.content.html.includes('text-align: center'));
    assert.ok(stored.content.html.includes('color:#ff0000')||stored.content.html.includes('color: #ff0000'));
    assert.ok(stored.content.html.includes(fixtureImage),'Uploaded image did not persist');
    await page.goto(frontend+'/blog/'+slug,{waitUntil:'networkidle'});
    assert.ok((await page.locator('.cms-body').innerText()).includes('سلول نمونه'));
    assert.equal(await page.locator('time').first().getAttribute('datetime'),'2024-02-10T03:38:09Z');
    await page.setViewportSize({width:390,height:844});await state('hero-stats');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.locator('.sidebar-toggle').click();assert.equal(await page.locator('.sidebar-toggle').getAttribute('aria-expanded'),'true');
    await page.keyboard.press('Escape');assert.equal(await page.locator('.sidebar-toggle').getAttribute('aria-expanded'),'false');
    assert.deepEqual(errors,[]);
    console.log('CMS E2E passed: independent sections, isolated saves, version protection, DataTable search/paging, CKEditor, image upload, HTML roundtrip, publication date and category/tag saves, draft protection and mobile navigation.');
  } finally{
    try{
      if(changed){const current=await state('hero-slides');assert.ok([302,303].includes((await save(current,original)).status()),'Failed to restore hero');}
      if(fixture)execFileSync('php',['tests/cleanup_cms_fixture.php',fixture,...(fixtureImage?[fixtureImage]:[])],{cwd:path.resolve(__dirname,'../../Backend'),stdio:'pipe'});
    }finally{await browser.close();}
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
