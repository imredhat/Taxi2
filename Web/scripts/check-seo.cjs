const assert=require('node:assert/strict');
const base=process.env.SEO_CHECK_URL||'http://localhost:3000',api=process.env.CMS_CHECK_URL||'http://127.0.0.1:8080';
async function main(){
  const manifest=require('../../Backend/app/Database/Seeds/seo-migration.json');
  const {routes}=await fetch(api+'/api/v1/routes').then(r=>r.json());
  assert.equal(new Set(routes.map(r=>r.path)).size,routes.length,'Duplicate public URLs');
  for(const entry of manifest.entries){const route=routes.find(r=>r.key===entry.key);assert.ok(route,entry.key);assert.equal(route.path,entry.patch.publicPath);assert.equal(route.wordpressId,entry.patch.sourceId);}
  const queue=[...routes.filter(r=>!['category','tag'].includes(r.kind)),...routes.filter(r=>['category','tag'].includes(r.kind)).slice(0,6)],failures=[];let checked=0;
  await Promise.all(Array.from({length:4},async()=>{while(queue.length){const item=queue.shift();try{
    const response=await fetch(base+encodeURI(item.path),{redirect:'manual',signal:AbortSignal.timeout(25000)}),html=await response.text();
    assert.equal(response.status,200,item.path+' must open without a redirect');
    assert.ok(html.includes('rel="canonical" href="https://pooyeshtak30.ir'+encodeURI(item.path)+'"'),item.path+' canonical mismatch');
    assert.equal((html.match(/rel="canonical"/g)||[]).length,1,'Duplicate canonical');
    assert.ok(/<meta name="description" content="[^"]+"/.test(html),'Missing description');
    assert.ok(/<h1[\s>]/.test(html),'Missing rendered heading');
    assert.ok(html.includes('application/ld+json'),'Missing schema');
    assert.ok(!/slot|casino|maxwin|togel/i.test(html.match(/<title>([\s\S]*?)<\/title>/)?.[1]||''),'Injected SEO title');
    assert.ok(/noindex/.test(response.headers.get('x-robots-tag')||''),'Staging index protection missing');
    assert.ok(/name="robots" content="noindex/.test(html),'Staging meta protection missing');
    checked++;
  }catch(error){failures.push({path:item.path,error:error.message});}}}));
  assert.deepEqual(failures,[]);
  for(const route of routes)for(const alias of route.aliases){const response=await fetch(base+encodeURI(alias),{redirect:'manual'});assert.equal(response.status,301,alias);assert.equal(response.headers.get('location'),encodeURI(route.path));}
  const rights=routes.find(r=>r.wordpressId===5045);const short=await fetch(base+rights.path.slice(0,-1)+'?utm_source=check',{redirect:'manual'});assert.equal(short.status,301);assert.equal(short.headers.get('location'),encodeURI(rights.path)+'?utm_source=check');
  const byId=await fetch(base+'/?p=5234',{redirect:'manual'});assert.equal(byId.status,301);assert.equal(byId.headers.get('location'),'/travel-to-mazandaran-intercity-taxi/');
  const sitemap=await fetch(base+'/sitemap.xml').then(r=>r.text());
  assert.equal((sitemap.match(/<loc>/g)||[]).length,routes.filter(r=>!r.noindex).length);assert.ok(!sitemap.includes('/products/'));assert.ok(!sitemap.includes('/blog/wp-'));
  assert.ok((await fetch(base+'/robots.txt').then(r=>r.text())).includes('Disallow: /'));
  assert.equal((await fetch(base+'/definitely-not-an-existing-page/')).status,404);
  console.log('SEO checks passed: '+checked+' original URLs return SSR 200 with canonical, metadata, schema and staging noindex; aliases redirect once, sitemap and 404 verified.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
