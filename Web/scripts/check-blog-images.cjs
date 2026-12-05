// Read-only check of the actual imported covers, source mapping and browser image decoding.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||path.join(process.env.TEMP,'pooyesh-browser-check/node_modules/playwright-core'));
const root=path.resolve(__dirname,'../..'),backend=path.join(root,'Backend'),base=process.env.HOME_CHECK_URL||'http://localhost:3000';
async function main(){
  const report=JSON.parse(fs.readFileSync(path.join(backend,'writable/blog-images-report.json'),'utf8'));
  const posts=JSON.parse(execFileSync('php',['scripts/blog_images.php','export'],{cwd:backend,encoding:'utf8',maxBuffer:8*1024*1024}));
  for(const p of report.posts){const actual=posts.find(row=>row.id===p.id);assert.ok(actual);assert.equal(actual.cover,p.targetCover||p.cover,'Wrong cover on '+p.key);}
  const thumbnailReport=JSON.parse(fs.readFileSync(path.join(backend,'writable/blog-thumbnails-report.json'),'utf8'));
  for(const p of thumbnailReport.posts.filter(p=>p.targetThumbnail)){const actual=posts.find(row=>row.id===p.id);assert.equal(actual.thumbnail,p.targetThumbnail);assert.equal(actual.thumbnailCover,actual.cover);}
  // Parse the original archive as inert text; never execute its WordPress scripts.
  const original=await fetch('https://pooyeshtak30.ir/'+encodeURIComponent('وبلاگ')+'/').then(r=>{assert.ok(r.ok);return r.text();});let matchedSourceCards=0;
  for(const block of original.matchAll(/<article\b[\s\S]*?<\/article>/gi)){
    const id=Number(block[0].match(/\bpost-(\d+)\b/)?.[1]),src=block[0].match(/<img\b[^>]*\ssrc=["']([^"']+)/i)?.[1],post=posts.find(p=>p.sourceId===id);
    if(post&&src){assert.equal(post.thumbnail,decodeURIComponent(new URL(src).pathname),'Thumbnail differs from the original archive on '+id);matchedSourceCards++;}
  }
  assert.ok(matchedSourceCards>0,'No original archive cards checked');
  const images=[...new Set([...report.posts.filter(p=>p.targetCover).map(p=>p.targetCover),...thumbnailReport.posts.filter(p=>p.targetThumbnail).map(p=>p.targetThumbnail)])];
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/وبلاگ/',{waitUntil:'networkidle'});
    const site=await page.request.get(base+'/cms-api/site').then(r=>r.json());
    const publicPosts=Object.values(site.documents).filter(d=>d.kind==='post').map(d=>d.content);
    const assertCards=async(selector)=>{const cards=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>({href:decodeURIComponent(new URL(n.closest('a').href).pathname),src:decodeURIComponent(new URL(n.src).pathname)})));assert.ok(cards.length);for(const card of cards){const post=publicPosts.find(p=>p.publicPath===card.href);assert.ok(post);assert.equal(card.src,post.thumbnail||post.cover);}};
    await assertCards('.post-main img');
    const result=await page.evaluate(async({images,base})=>{
      const queue=[...images],results=[];
      await Promise.all(Array.from({length:4},async()=>{while(queue.length){const path=queue.shift(),img=new Image();img.src=base+encodeURI(path);try{await img.decode();results.push({path,width:img.naturalWidth,height:img.naturalHeight});}catch{results.push({path,error:'Image decode failed'});}}}));return results;
    },{images,base});assert.ok(result.every(i=>!i.error&&i.width>0),JSON.stringify(result.filter(i=>i.error)));
    await page.locator('.post-main img').evaluateAll(nodes=>nodes.forEach(n=>n.loading='eager'));
    await page.waitForFunction(()=>[...document.querySelectorAll('.post-main img')].every(n=>n.complete&&n.naturalWidth>0));
    const artifacts=path.join(process.env.TEMP,'pooyesh-blog-check');fs.mkdirSync(artifacts,{recursive:true});await page.screenshot({path:path.join(artifacts,'original-blog-images-desktop.png')});
    await page.locator('.post-main').first().click();await page.waitForLoadState('networkidle');assert.ok(await page.locator('.article-cover').evaluate(n=>n.complete&&n.naturalWidth>0));
    const article=publicPosts.find(p=>p.publicPath===decodeURIComponent(new URL(page.url()).pathname));assert.equal(await page.locator('.article-cover').evaluate(n=>decodeURIComponent(new URL(n.src).pathname)),article.cover);
    await page.goto(base+'/',{waitUntil:'networkidle'});await assertCards('.post-photo img');
    await page.setViewportSize({width:375,height:812});await page.goto(base+'/وبلاگ/',{waitUntil:'networkidle'});await assertCards('.post-main img');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:path.join(artifacts,'original-blog-images-mobile.png')});assert.deepEqual(errors,[]);
    console.log(JSON.stringify({verifiedPosts:posts.length,sourceCovers:report.posts.filter(p=>p.targetCover).length,sourceThumbnails:thumbnailReport.posts.filter(p=>p.targetThumbnail).length,matchedSourceCards,uniqueImagesDecoded:result.length,browser:'Homepage, blog cards, full article cover and mobile passed',unavailable:report.posts.filter(p=>p.status==='no-available-featured-image').map(p=>p.key)},null,2));
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
