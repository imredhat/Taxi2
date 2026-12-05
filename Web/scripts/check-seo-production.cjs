// Starts only its own disposable production server. Never changes the dev server.
const assert=require('node:assert/strict'),{spawn}=require('node:child_process');
async function main(){
  const port=process.env.SEO_PRODUCTION_CHECK_PORT||'3016';
  const child=spawn(process.execPath,['.output-cms-check/server/index.mjs'],{cwd:require('node:path').resolve(__dirname,'..'),env:{...process.env,NITRO_HOST:'127.0.0.1',NITRO_PORT:port,NUXT_SEO_INDEXABLE:'true'},windowsHide:true,stdio:['ignore','pipe','pipe']});
  let output='';child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);
  const base='http://127.0.0.1:'+port;
  try{
    await new Promise((resolve,reject)=>{const deadline=Date.now()+20000;const check=()=>{if(child.exitCode!==null)return reject(Error(output));if(output.includes('Listening'))return resolve();if(Date.now()>deadline)return reject(Error('Server did not start: '+output));setTimeout(check,100);};check();});
    const headers={'x-forwarded-host':'pooyeshtak30.ir','x-forwarded-proto':'https'};
    const response=await fetch(base+'/about/',{headers}),html=await response.text();
    assert.equal(response.status,200);assert.ok(!/noindex/.test(response.headers.get('x-robots-tag')||''),'Index flag was not enabled: '+response.headers.get('x-robots-tag')+'; robots: '+await fetch(base+'/robots.txt',{headers}).then(r=>r.text()));assert.ok(html.includes('name="robots" content="index, follow, max-image-preview:large"'));
    const robots=await fetch(base+'/robots.txt',{headers}).then(r=>r.text());assert.ok(robots.includes('Allow: /'));assert.ok(!robots.includes('Disallow: /\n'));assert.ok(robots.includes('https://pooyeshtak30.ir/sitemap_index.xml'));
    const other=await fetch(base+'/about/');assert.ok((other.headers.get('x-robots-tag')||'').includes('noindex'));assert.ok((await other.text()).includes('name="robots" content="noindex'));
    const www=await fetch(base+'/about/?utm_source=qa',{headers:{'x-forwarded-host':'www.pooyeshtak30.ir'},redirect:'manual'});assert.equal(www.status,301);assert.equal(www.headers.get('location'),'https://pooyeshtak30.ir/about/?utm_source=qa');
    const site=await fetch(base+'/cms-api/site').then(r=>r.json());
    for(const term of [site.terms.find(t=>t.count>0),site.terms.find(t=>t.count===0)].filter(Boolean)){
      const archive=await fetch(base+encodeURI(term.publicPath),{headers});assert.equal(archive.status,200);
      const body=await archive.text();assert.ok(body.includes('"@type":"CollectionPage"'));assert.ok(body.includes('rel="canonical" href="https://pooyeshtak30.ir'+encodeURI(term.publicPath)+'"'));
      assert.ok(body.includes('name="robots" content="'+(term.count?'index, follow':'noindex')),'Archive index policy mismatch');
    }
    await new Promise((resolve,reject)=>{
      const check=spawn(process.execPath,['scripts/check-blog-pagination.cjs'],{cwd:require('node:path').resolve(__dirname,'..'),env:{...process.env,PAGINATION_CHECK_URL:base,PAGINATION_PRODUCTION:'true'},windowsHide:true,stdio:['ignore','pipe','pipe']});
      check.stdout.on('data',data=>process.stdout.write(data));check.stderr.on('data',data=>process.stderr.write(data));
      check.on('error',reject);check.on('exit',code=>code===0?resolve():reject(Error('Production pagination check failed: '+code)));
    });
    console.log('Production SEO gate passed: original host becomes indexable only with explicit environment flag; staging stays noindex; www redirects to canonical origin.');
  }finally{child.kill();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
