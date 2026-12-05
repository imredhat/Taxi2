// Read-only regression: actual Persian webfont rendering on every regulations page.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
async function main(){
  const base=process.env.HOME_CHECK_URL||'http://localhost:3000',api=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080';
  const site=await fetch(api+'/api/v1/site').then(r=>r.json());
  const entries=site.documents.navigation.content.regulations.map(item=>({...item,selector:'.service-article'}));
  const post=Object.values(site.documents).find(d=>d.kind==='post');entries.push({title:'وبلاگ',path:post.content.publicPath,selector:'.cms-body'});
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  try{
    const page=await browser.newPage({reducedMotion:'reduce'}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>['localhost','127.0.0.1'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
    const devtools=await page.context().newCDPSession(page);await devtools.send('DOM.enable');await devtools.send('CSS.enable');
    const artifacts=path.join(process.env.TEMP,'pooyesh-blog-check');fs.mkdirSync(artifacts,{recursive:true});
    for(const width of [1440,375]){
      await page.setViewportSize({width,height:900});
      for(const entry of entries){
        const response=await page.goto(base+entry.path,{waitUntil:'networkidle'});assert.equal(response.status(),200,entry.path);
        await page.locator(entry.selector).waitFor();await page.evaluate(()=>document.fonts.ready);
        const failures=await page.locator(entry.selector).evaluate(root=>{
          const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),bad=[];let text;
          while(text=walker.nextNode()){
            if(!/[\u0600-\u06ff]/.test(text.textContent))continue;
            const element=text.parentElement;
            if(element.closest('code,pre,bdi,script,style,svg')||!element.getClientRects().length)continue;
            const font=getComputedStyle(element).fontFamily;
            if(!font.startsWith('Estedad'))bad.push({element:element.tagName,text:text.textContent.trim().slice(0,70),font});
          }
          return bad;
        });
        assert.deepEqual(failures,[],entry.path+' wrong font at '+width+'px');
        await page.locator(entry.selector).evaluate(root=>{
          const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let text;
          while(text=walker.nextNode())if(/[\u0600-\u06ff]/.test(text.textContent)&&text.parentElement.getClientRects().length&&!text.parentElement.closest('code,pre,bdi,script,style,svg')){text.parentElement.dataset.fontProbe='';return;}
        });
        const {root}=await devtools.send('DOM.getDocument'),{nodeId}=await devtools.send('DOM.querySelector',{nodeId:root.nodeId,selector:entry.selector+' [data-font-probe]'});
        const {fonts}=await devtools.send('CSS.getPlatformFontsForNode',{nodeId});
        assert.ok(fonts.some(font=>font.isCustomFont&&/Estedad/i.test(font.familyName)&&font.glyphCount>0),'Font not actually rendered: '+entry.path);
        await page.locator('[data-font-probe]').evaluate(element=>element.removeAttribute('data-font-probe'));
        if(entry.path==='/پرداخت-کرایه/')assert.ok((await page.locator('.bank-row bdi').first().evaluate(element=>getComputedStyle(element).fontFamily)).includes('Arial'),'Bank number font changed');
        if(entry.path==='/سوالات-متداول/'){
          await page.locator('.faq-list details').first().scrollIntoViewIfNeeded();
          await page.screenshot({path:path.join(artifacts,'service-font-'+width+'.png')});
        }
        console.log('Font verified at '+width+'px: '+entry.title);
      }
    }
    assert.deepEqual(errors,[]);console.log('Content fonts passed: all nine regulations pages plus blog, desktop/mobile, actual webfont and bank number styles.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1});
