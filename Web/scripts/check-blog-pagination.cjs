// Read-only: compare every page of representative archives with the published API.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=process.env.PAGINATION_CHECK_URL||'http://localhost:3000',api=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080';
const headers=process.env.PAGINATION_PRODUCTION==='true'?{'x-forwarded-host':'pooyeshtak30.ir','x-forwarded-proto':'https'}:{};
const get=(url,options={})=>fetch(url,{headers,signal:AbortSignal.timeout(30000),...options});
async function main(){
  const [{routes},site]=await Promise.all([get(api+'/api/v1/routes').then(r=>r.json()),get(api+'/api/v1/site').then(r=>r.json())]);
  const allPosts=Object.values(site.documents).filter(d=>d.kind==='post').map(d=>d.content).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||b.sourceId-a.sourceId);
  const bases=routes.filter(r=>r.pagination?.page===1);
  const largestTerm=type=>bases.filter(r=>r.kind===type).sort((a,b)=>b.pagination.totalPosts-a.pagination.totalPosts)[0];
  const samples=[bases.find(r=>r.key==='blog-layout'),bases.find(r=>r.key==='travel-layout'),largestTerm('category'),largestTerm('tag')];
  assert.equal(new Set(routes.map(r=>r.path)).size,routes.length);
  const paths=new Set(routes.map(r=>r.path)),aliases=new Set();
  for(const route of routes)for(const alias of route.aliases){assert.ok(!paths.has(alias),'Alias shadows public route: '+alias);assert.ok(!aliases.has(alias),'Duplicate alias: '+alias);aliases.add(alias);}
  for(const route of bases){
    const p=route.pagination;assert.equal(p.pageSize,p.termId?10:6);
    const pages=routes.filter(r=>r.pagination?.basePath===p.basePath);assert.equal(pages.length,Math.max(1,Math.ceil(p.totalPosts/p.pageSize)));
    pages.forEach((r,i)=>{assert.equal(r.pagination.page,i+1);assert.equal(r.path,i===0?p.basePath:p.prefix+(i+1)+'/');});
  }
  let checked=0;
  for(const archive of samples){
    const p=archive.pagination;
    const expected=allPosts.filter(post=>!p.termId||(archive.kind==='category'?post.categories:post.tags).some(t=>t.id===p.termId));
    const seen=[];
    for(let page=1;page<=p.totalPages;page++){
      const url=page===1?p.basePath:p.prefix+page+'/',response=await get(base+encodeURI(url),{redirect:'manual'}),html=await response.text();
      assert.equal(response.status,200,url);
      assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
      assert.ok(html.includes('rel="canonical" href="https://pooyeshtak30.ir'+encodeURI(url)+'"'),url+' must have its own canonical');
      const hrefs=[...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*class="post-main"/g)].map(m=>decodeURI(m[1]));
      assert.deepEqual(hrefs,expected.slice((page-1)*p.pageSize,page*p.pageSize).map(post=>post.publicPath),url+' order/content mismatch');
      seen.push(...hrefs);
      if(page>1)assert.ok(html.includes('rel="prev" href="https://pooyeshtak30.ir'+encodeURI(page===2?p.basePath:p.prefix+(page-1)+'/')+'"'));
      if(page<p.totalPages)assert.ok(html.includes('rel="next" href="https://pooyeshtak30.ir'+encodeURI(p.prefix+(page+1)+'/')+'"'));
      if(headers['x-forwarded-host'])assert.ok(html.includes('name="robots" content="index, follow, max-image-preview:large"'));
      checked++;
    }
    assert.equal(new Set(seen).size,expected.length,'Missing/duplicate archive posts');
    const second=routes.find(r=>r.pagination?.basePath===p.basePath&&r.pagination.page===2);
    for(const alias of [p.prefix+'1/',p.basePath+'?paged=2',p.basePath+'?page=2',second.aliases[0],second.path.slice(0,-1)]){
      const response=await get(base+encodeURI(alias),{redirect:'manual'});assert.equal(response.status,301,alias);
      assert.equal(response.headers.get('location'),encodeURI(alias===p.prefix+'1/'?p.basePath:second.path));
    }
    for(const invalid of [p.prefix+'0/',p.prefix+(p.totalPages+1)+'/',p.basePath+'?paged=999',p.prefix+'-1/'])assert.equal((await get(base+encodeURI(invalid),{redirect:'manual'})).status,404,invalid);
    console.log('Verified archive: '+p.basePath+' ('+p.totalPages+' pages)');
  }
  const sitemap=await get(base+'/sitemap.xml').then(r=>r.text());
  for(const route of routes.filter(r=>r.pagination&&!r.noindex))assert.ok(sitemap.includes('<loc>https://pooyeshtak30.ir'+encodeURI(route.path)+'</loc>'));
  const searchResponse=await get(base+'/وبلاگ/?s='+encodeURIComponent('سفر')),searchHtml=await searchResponse.text();
  assert.ok((searchResponse.headers.get('x-robots-tag')||'').includes('noindex'));assert.ok(searchHtml.includes('name="robots" content="noindex'));
  if(process.env.PAGINATION_BROWSER!=='false'){
    const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
    const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
    try{
      const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];
      page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/hydration/i.test(m.text())&&['warning','error'].includes(m.type()))errors.push(m.text());});
      await page.route('**/*',route=>['localhost','127.0.0.1'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
      const blog=samples[0].pagination;
      await page.goto(base+blog.basePath,{waitUntil:'networkidle'});
      await page.locator('.blog-pagination a[rel=next]').click();await page.waitForURL(url=>decodeURI(url.pathname)===blog.prefix+'2/');await page.waitForLoadState('networkidle');
      await page.waitForFunction(()=>document.querySelector('.blog-pagination [aria-current=page]')?.textContent==='۲');
      assert.equal(await page.locator('.post-main').count(),6);assert.equal(await page.locator('.blog-pagination [aria-current=page]').innerText(),'۲');
      assert.equal(decodeURI(await page.locator('link[rel=canonical]').getAttribute('href')),'https://pooyeshtak30.ir'+blog.prefix+'2/');
      await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('.post-main').count(),6);
      const artifacts=path.join(process.env.TEMP,'pooyesh-blog-check');fs.mkdirSync(artifacts,{recursive:true});
      await page.locator('.blog-pagination').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(artifacts,'pagination-desktop.png')});
      for(const viewport of [{width:375,height:812},{width:812,height:375}]){
        await page.setViewportSize(viewport);await page.locator('.blog-pagination').scrollIntoViewIfNeeded();
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        assert.ok(await page.locator('.blog-pagination a').evaluateAll(els=>els.every(el=>el.getBoundingClientRect().height>=44&&el.getBoundingClientRect().width>=44)));
        if(viewport.width===375)await page.screenshot({path:path.join(artifacts,'pagination-mobile.png')});
      }
      await page.locator('.blog-pagination a[rel=next]').focus();await page.keyboard.press('Enter');await page.waitForURL(url=>decodeURI(url.pathname)===blog.prefix+'3/');
      await page.goBack({waitUntil:'networkidle'});assert.ok(decodeURI(new URL(page.url()).pathname).endsWith('/2/'));
      assert.deepEqual(errors,[]);
    }finally{await browser.close();}
  }
  console.log('Pagination passed: '+checked+' SSR pages, '+bases.length+' archive manifests, exact source URL styles/page sizes, complete unique post coverage, canonical/prev/next, 301 aliases, 404 bounds, sitemap and search noindex.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
