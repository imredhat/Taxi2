// Read-only checks against source snapshot, API, rendered archives and admin.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
const frontend=process.env.HOME_CHECK_URL||'http://localhost:3000',backend=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080';
async function main(){
  const source=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../Backend/app/Database/Seeds/blog-taxonomy.json'),'utf8'));
  const site=await fetch(backend+'/api/v1/site').then(r=>r.json());
  const posts=Object.values(site.documents).filter(d=>d.kind==='post').map(d=>d.content);
  for(const expected of source.posts){
    const post=posts.find(p=>p.sourceId===expected.sourceId);assert.ok(post);
    assert.equal(post.publishedLocal,expected.date);assert.equal(post.publishedAt,expected.dateGmt+'Z');assert.equal(post.date,expected.date.slice(0,10));
    for(const field of ['categories','tags'])assert.deepEqual(post[field].map(t=>t.sourceId).sort((a,b)=>a-b),[...expected[field]].sort((a,b)=>a-b));
  }
  for(const term of source.terms){const actual=site.terms.find(t=>t.taxonomy===term.taxonomy&&t.sourceId===term.sourceId);assert.ok(actual);assert.equal(actual.publicPath,term.publicPath);assert.equal(actual.name,term.name);}
  const latest=[...posts].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||b.sourceId-a.sourceId)[0];
  const category=site.terms.find(t=>t.taxonomy==='category'&&t.sourceId===latest.categories[0].sourceId),tag=latest.tags[0];
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const request=route.request();
    return /^(localhost|127\.0\.0\.1)$/.test(new URL(request.url()).hostname)?route.continue():route.abort();
  });
  const artifacts=path.join(process.env.TEMP,'pooyesh-blog-check');fs.mkdirSync(artifacts,{recursive:true});
  try{
    await page.goto(frontend+'/وبلاگ/',{waitUntil:'networkidle'});
    assert.equal(await page.locator('.post-main').count(),6);
    assert.equal(decodeURI(await page.locator('.post-main').first().getAttribute('href')),latest.publicPath);
    assert.equal(await page.locator('.post-main time').first().getAttribute('datetime'),latest.publishedAt);
    await page.screenshot({path:path.join(artifacts,'blog-desktop.png')});
    await page.locator('.blog-filter-row input').fill(latest.title);assert.equal(await page.locator('.post-main').count(),1);
    await page.locator('.blog-filter-row input').fill('');
    await page.locator('.blog-filter-row select').selectOption(String(category.id));await page.waitForURL(url=>decodeURI(url.pathname)===category.publicPath);
    await page.waitForFunction(name=>document.querySelector('h1')?.textContent===name,category.name);await page.waitForLoadState('networkidle');assert.equal(await page.locator('h1').innerText(),category.name);
    assert.equal(await page.locator('.post-main').count(),Math.min(10,posts.filter(p=>p.categories.some(t=>t.id===category.id)).length));
    await page.locator('.blog-tag-directory summary').click();
    await page.locator('.blog-tag-directory input').fill(tag.name);
    const tagLink=page.locator('.blog-tag-directory a').filter({hasText:tag.name}).first();
    assert.equal(decodeURI(await tagLink.getAttribute('href')),tag.publicPath);await tagLink.click();
    await page.waitForURL(url=>decodeURI(url.pathname)===tag.publicPath);await page.waitForLoadState('networkidle');
    await page.waitForFunction(name=>document.querySelector('h1')?.textContent===name,tag.name);assert.equal(await page.locator('h1').innerText(),tag.name);
    assert.equal(await page.locator('.post-main').count(),Math.min(10,posts.filter(p=>p.tags.some(t=>t.id===tag.id)).length));
    await page.goto(frontend+latest.publicPath,{waitUntil:'networkidle'});
    assert.equal(await page.locator('time').first().getAttribute('datetime'),latest.publishedAt);
    assert.equal(await page.locator('.article-taxonomy').first().locator('a').count(),latest.categories.length);
    assert.equal(await page.locator('.article-taxonomy').last().locator('a').count(),latest.tags.length);
    const schema=JSON.parse(await page.locator('script[type="application/ld+json"]').last().textContent());
    assert.ok(JSON.stringify(schema).includes(latest.publishedAt));
    await page.goto(frontend+'/',{waitUntil:'networkidle'});
    assert.deepEqual((await page.locator('#blog .post-grid article > a').evaluateAll(els=>els.map(el=>decodeURI(el.getAttribute('href'))))),[...posts].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||b.sourceId-a.sourceId).slice(0,6).map(p=>p.publicPath));
    await page.goto(frontend+latest.publicPath,{waitUntil:'networkidle'});
    await page.setViewportSize({width:375,height:812});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Article overflows mobile');
    await page.goto(frontend+'/وبلاگ/',{waitUntil:'networkidle'});
    await page.locator('.blog-tag-directory summary').click();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Blog filters overflow mobile');
    await page.screenshot({path:path.join(artifacts,'blog-mobile.png')});
    const credentials=fs.readFileSync(path.resolve(__dirname,'../../Backend/writable/admin-credentials.txt'),'utf8');
    await page.goto(backend+'/admin/login');
    await page.locator('[name=email]').fill(process.env.CMS_ADMIN_EMAIL||credentials.match(/Email: (.*)/)[1].trim());
    await page.locator('[name=password]').fill(process.env.CMS_ADMIN_PASSWORD||credentials.match(/Password: (.*)/)[1].trim());
    await page.locator('button[type=submit]').click();await page.waitForURL(backend+'/admin');
    for(const [section,type] of [['categories','category'],['tags','tag']]){
      await page.goto(backend+'/admin/blog/'+section,{waitUntil:'networkidle'});await page.waitForFunction(()=>!!window.cmsDataTable);
      assert.equal(await page.evaluate(()=>window.cmsDataTable.rows().count()),site.terms.filter(t=>t.taxonomy===type).length);
      if(type==='category')await page.screenshot({path:path.join(artifacts,'admin-categories-mobile.png')});
      await page.locator('.dt-search input').fill('zz-no-term');await page.waitForTimeout(250);assert.equal(await page.locator('.dt-empty').count(),1);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Admin taxonomy overflows mobile');
    }
    await page.setViewportSize({width:1440,height:1000});
    await page.goto(backend+'/admin/blog/categories/'+category.id,{waitUntil:'networkidle'});
    assert.equal(await page.locator('[name=slug]').inputValue(),category.slug);assert.ok(await page.locator('[name=slug]').evaluate(el=>el.readOnly));
    await page.goto(backend+'/admin/content/post-wp-'+latest.sourceId,{waitUntil:'networkidle'});
    assert.equal(await page.locator('[name=published_local]').inputValue(),latest.publishedLocal);
    assert.ok(await page.locator('[name=published_local]').evaluate(el=>el.readOnly));
    for(const field of ['categories','tags'])assert.deepEqual((await page.locator('[name="'+field+'[]"]:checked').evaluateAll(els=>els.map(el=>Number(el.value)))).sort((a,b)=>a-b),latest[field].map(t=>t.id).sort((a,b)=>a-b));
    await page.goto(backend+'/admin/blog',{waitUntil:'networkidle'});await page.waitForFunction(()=>!!window.cmsDataTable);
    assert.deepEqual(await page.evaluate(()=>Array.from(window.cmsDataTable.order()[0])),[3,'desc']);
    assert.equal(await page.locator('#documents-table tbody tr').first().locator('time').innerText(),latest.publishedLocal.replace('T',' '));
    assert.deepEqual(errors,[]);
    console.log('Blog checks passed: 67 exact source timestamps/relations, 703 term paths, original archive links, search, sorting, article taxonomy, mobile layout and separate admin lists. Screenshots: '+artifacts);
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
