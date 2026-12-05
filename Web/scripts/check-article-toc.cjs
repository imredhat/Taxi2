// Read-only checks: pure DOM cases + every imported post + live article navigation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
const base=process.env.HOME_CHECK_URL||'http://localhost:3000',api=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080';
const get=url=>fetch(url,{signal:AbortSignal.timeout(30000)}).then(r=>{assert.equal(r.status,200);return r.json();});
async function main(){
  const site=await get(api+'/api/v1/site'),queue=Object.entries(site.documents).filter(([,d])=>d.kind==='post'),posts=[];
  await Promise.all(Array.from({length:3},async()=>{while(queue.length){const [key]=queue.shift();posts.push((await get(api+'/api/v1/content/'+key)).content);}}));
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];
    await page.route('**/*',route=>['localhost','127.0.0.1'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
    await page.goto('about:blank');
    const result=await page.evaluate(async({source,posts})=>{
      const {createArticleToc}=await import('data:text/javascript,'+encodeURIComponent(source));
      const check=(ok,message)=>{if(!ok)throw Error(message);};
      const fixture=document.createElement('div');document.body.append(fixture);
      const examples=[
        '<p>مقدمه</p><h2 id="existing">عنوان اصلی</h2><h4>زیرعنوان جهشی</h4><h3>زیرعنوان دیگر</h3><h2>عنوان تکراری</h2><h2>عنوان تکراری</h2><h3 id="existing">شناسه تکراری</h3><h5>&lt;img src=x onerror=alert(1)&gt;</h5><h6 hidden>مخفی</h6>',
        '<p><img></p><div><p>پاراگراف مقدمه</p><h3>عنوان</h3></div>',
        '<h2>بدون مقدمه</h2><h6>زیرعنوان</h6>',
        '<p>فقط متن، بدون تیتر</p>'
      ];
      let checked=0;
      for(const html of [...examples,...posts.map(post=>post.html.replace(/<(\/?)(h1)(\s[^>]*|)>/gi,'<$1h2$3>'))]){
        fixture.innerHTML=html;const original=fixture.innerHTML;
        const headings=[...fixture.querySelectorAll('h2,h3,h4,h5,h6')].filter(h=>h.textContent.trim()&&!h.closest('[hidden], [aria-hidden="true"]'));
        const cleanup=createArticleToc(fixture),links=[...fixture.querySelectorAll('[data-article-toc] a')];
        check(links.length===headings.length,'Heading coverage mismatch');
        check(new Set(headings.map(h=>h.id)).size===headings.length,'Duplicate heading IDs');
        links.forEach((link,index)=>{
          check(document.getElementById(decodeURIComponent(link.hash.slice(1)))===headings[index],'Wrong section link');
          check(link.textContent===headings[index].textContent.replace(/\s+/g,' ').trim(),'Heading text changed');
        });
        if(headings.length){
          const nav=fixture.querySelector('[data-article-toc]');
          const introduction=[...fixture.querySelectorAll('p')].find(p=>p.textContent.trim()&&!p.closest('blockquote, table, figure, nav, [hidden]'));
          check(introduction?introduction.nextElementSibling===nav:fixture.firstElementChild===nav,'Wrong TOC placement');
          const ids=headings.map(h=>h.id),secondCleanup=createArticleToc(fixture);cleanup();
          check(fixture.querySelectorAll('[data-article-toc]').length===1,'Duplicate TOC on re-init');
          check(JSON.stringify(headings.map(h=>h.id))===JSON.stringify(ids),'Unstable section IDs');
          if(checked===0){check(headings[0].id==='existing','Original ID lost');check(nav.querySelectorAll('ol ol').length>0,'Missing nested subtitles');check(!nav.querySelector('img'),'Heading text interpreted as HTML');}
          secondCleanup();secondCleanup();
        }else cleanup();
        check(fixture.innerHTML===original,'Cleanup changed article HTML');checked++;
      }
      fixture.remove();return checked;
    },{source:fs.readFileSync(path.resolve(__dirname,'../utils/article-toc.js'),'utf8'),posts});
    console.log('DOM checks passed: '+result+' articles/edge cases, hierarchy, duplicate IDs, safe text, placement and lifecycle cleanup.');
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/hydration/i.test(m.text())&&['warning','error'].includes(m.type()))errors.push(m.text());});
    const article=posts.find(post=>post.sourceId===5341)||posts[0];
    await page.goto(base+article.publicPath,{waitUntil:'networkidle'});await page.waitForSelector('.article-toc');
    await page.evaluate(()=>document.fonts.ready);
    const checkFonts=async()=>{
      for(const selector of ['.ck-content','.ck-content p','.ck-content h3','.article-toc a'])assert.ok((await page.locator(selector).first().evaluate(element=>getComputedStyle(element).fontFamily)).startsWith('Estedad'),'Wrong Persian font: '+selector);
    };
    await checkFonts();
    const devtools=await page.context().newCDPSession(page);await devtools.send('DOM.enable');await devtools.send('CSS.enable');
    const {root:dom}=await devtools.send('DOM.getDocument'),{nodeId}=await devtools.send('DOM.querySelector',{nodeId:dom.nodeId,selector:'.ck-content p'});
    const {fonts}=await devtools.send('CSS.getPlatformFontsForNode',{nodeId});assert.ok(fonts.some(font=>font.isCustomFont&&/Estedad/i.test(font.familyName)&&font.glyphCount>0),'Persian webfont was not actually rendered');
    await devtools.detach();
    assert.ok(await page.locator('.ck-content > p').first().evaluate(p=>p.nextElementSibling?.matches('[data-article-toc]')));
    assert.equal(await page.locator('h1').count(),1);
    const originalCanonical=await page.locator('link[rel=canonical]').getAttribute('href');
    const lastLink=page.locator('.article-toc a').last(),hash=await lastLink.getAttribute('href');
    await page.evaluate(()=>{window.__tocRoot=document.querySelector('.ck-content');});
    await lastLink.click();await page.waitForURL(url=>url.hash===hash);
    await page.waitForFunction(hash=>{const h=document.getElementById(decodeURIComponent(hash.slice(1)));return h&&h.getBoundingClientRect().top>=100&&h.getBoundingClientRect().top<160;},hash);
    assert.ok(await page.evaluate(()=>window.__tocRoot===document.querySelector('.ck-content')),'Hash remounted article');
    assert.equal(await page.evaluate(()=>document.activeElement.id),decodeURIComponent(hash.slice(1)),'Section did not receive keyboard focus');
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),originalCanonical);
    await page.reload({waitUntil:'networkidle'});await page.waitForSelector('.article-toc');
    await page.waitForFunction(hash=>{const h=document.getElementById(decodeURIComponent(hash.slice(1)));return h&&h.getBoundingClientRect().top>=100&&h.getBoundingClientRect().top<160;},hash);
    await page.locator('.article-toc summary').focus();await page.keyboard.press('Enter');
    assert.equal(await page.locator('.article-toc details').getAttribute('open'),null);
    await page.keyboard.press('Enter');assert.notEqual(await page.locator('.article-toc details').getAttribute('open'),null);
    const artifacts=path.join(process.env.TEMP,'pooyesh-blog-check');fs.mkdirSync(artifacts,{recursive:true});
    await page.locator('.article-toc').screenshot({path:path.join(artifacts,'article-toc-desktop.png')});
    for(const viewport of [{width:375,height:812},{width:812,height:375}]){
      await page.setViewportSize(viewport);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await checkFonts();
      assert.ok(await page.locator('.article-toc a').evaluateAll(links=>links.every(a=>a.getBoundingClientRect().height>=44)));
      if(viewport.width===375)await page.locator('.article-toc').screenshot({path:path.join(artifacts,'article-toc-mobile.png')});
    }
    await page.locator('.cms-heading a').click();await page.waitForURL(url=>decodeURI(url.pathname)==='/وبلاگ/');await page.waitForSelector('.post-main');
    assert.equal(await page.locator('.article-toc').count(),0);assert.ok(!await page.evaluate(()=>document.documentElement.classList.contains('has-article-toc')));
    await page.locator('.post-main').nth(1).click();await page.waitForSelector('.article-toc');assert.equal(await page.locator('.article-toc').count(),1);
    const liveHeadings=await page.locator('.ck-content h2,.ck-content h3,.ck-content h4,.ck-content h5,.ck-content h6').count();assert.equal(await page.locator('.article-toc a').count(),liveHeadings);
    await page.emulateMedia({reducedMotion:'no-preference'});assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),'smooth');
    await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),'auto');
    assert.deepEqual(errors,[]);
    console.log('Live TOC passed: introduction placement, nested anchors, stable hash/reload, canonical unchanged, keyboard disclosure, mobile/landscape, reduced motion and SPA cleanup.');
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
