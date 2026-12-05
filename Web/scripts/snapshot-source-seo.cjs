const fs=require('node:fs'),path=require('node:path');
const output=path.resolve(__dirname,'../../Backend/writable/source-seo-snapshot.json');
async function json(url){const r=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(url+': '+r.status);return JSON.parse((await r.text()).replace(/^\s*<script\b[^>]*>[\s\S]*?<\/script>/i,''));}
async function main(){
  const base='https://pooyeshtak30.ir';
  const [pages,posts]=await Promise.all(['pages','posts'].map(async type=>{let result=[];for(let n=1;;n++){const batch=await json(base+'/wp-json/wp/v2/'+type+'?per_page=100&page='+n);result.push(...batch);if(batch.length<100)break;}return result;}));
  const homepage=await fetch(base+'/',{signal:AbortSignal.timeout(30000)}).then(r=>r.text());
  const snapshot={fetchedAt:new Date().toISOString(),origin:base,pages,posts,homepageHead:homepage.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]||''};
  const {chromium}=require(path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const queue=[...pages,...posts];const failures=[];
  try{await Promise.all(Array.from({length:4},async()=>{
    const page=await browser.newPage({javaScriptEnabled:false});await page.route('**/*',r=>r.abort());
    while(queue.length){const item=queue.shift();try{
      const res=await fetch(item.link,{signal:AbortSignal.timeout(30000)});if(!res.ok)throw Error('HTTP '+res.status);
      await page.setContent((await res.text()).replace(/<script\b(?![^>]*type=["']application\/ld\+json)[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,m=>/stylesheet/i.test(m)?'':m),{waitUntil:'domcontentloaded'});
      item.extracted=await page.evaluate(()=>{
        const meta=[...document.head.querySelectorAll('meta[name],meta[property]')].map(e=>({name:e.getAttribute('name'),property:e.getAttribute('property'),content:e.getAttribute('content')||''}));
        const primary=document.querySelector('.entry-content')||document.querySelector('#primary')||document.querySelector('main');
        const forms=[...(primary?.querySelectorAll('form')||[])].map(form=>({fields:[...form.querySelectorAll('.wpforms-field')].filter(f=>!f.matches('.wpforms-field-hp,.wpforms-field-hidden')).map(field=>({label:field.querySelector('.wpforms-field-label')?.textContent.trim()||'',type:[...field.classList].find(c=>/^wpforms-field-(text|name|email|phone|textarea|select|radio|checkbox|number|date-time|file-upload|rating)$/.test(c))?.replace('wpforms-field-','')||'',required:!!field.querySelector('[required],.wpforms-required-label'),options:[...field.querySelectorAll('option')].map(o=>o.textContent.trim())})).filter(f=>f.type)})).filter(f=>f.fields.length);
        const clone=primary?.cloneNode(true);clone?.querySelectorAll('form,script,style,iframe,svg,nav,.post-navigation,.comments-area').forEach(e=>e.remove());
        clone?.querySelectorAll('*').forEach(e=>{for(const a of [...e.attributes])if(!['href','src','srcset','alt','width','height','colspan','rowspan','dir','id'].includes(a.name))e.removeAttribute(a.name);if(e.tagName==='H1'){const h=document.createElement('h2');h.innerHTML=e.innerHTML;e.replaceWith(h);}});
        return {title:document.title,meta,html:clone?.innerHTML||'',forms,canonical:document.querySelector('link[rel=canonical]')?.href||''};
      });
    }catch(e){failures.push({id:item.id,url:item.link,error:e.message});}}
    await page.close();
  }));}finally{await browser.close();}
  snapshot.failures=failures;
  fs.writeFileSync(output,JSON.stringify(snapshot,null,2));
  console.log(JSON.stringify({pages:pages.length,posts:posts.length,failures,pagePaths:pages.map(p=>({id:p.id,path:decodeURI(new URL(p.link).pathname),title:p.extracted?.title,description:p.extracted?.meta.find(m=>m.name==='description')?.content,htmlLength:p.extracted?.html.length,forms:p.extracted?.forms.length}))},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
