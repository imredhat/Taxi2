// Pull only raster media for existing imported posts. Never executes/imports source scripts or HTML.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..'),backend=path.join(root,'Backend'),helper=path.join(backend,'scripts/blog_images.php'),origin='https://pooyeshtak30.ir',publicRoot=path.join(root,'Web/public');
const php=(...args)=>execFileSync('php',[helper,...args],{cwd:backend,encoding:'utf8',maxBuffer:8*1024*1024});
const reportPath=path.join(backend,'writable/blog-images-report.json');
const thumbnails=process.argv.includes('--thumbnails');
function mediaURL(value){
  const u=new URL(value,origin),decoded=decodeURIComponent(u.pathname);
  if(!['pooyeshtak30.ir','www.pooyeshtak30.ir'].includes(u.hostname)||!['http:','https:'].includes(u.protocol)||!decoded.startsWith('/wp-content/uploads/')||! /\.(jpe?g|png|webp|gif|avif)$/i.test(decoded)||/[\\<>:"|?*\x00-\x1f]/.test(decoded)||decoded.split('/').some(p=>p==='.'||p==='..'))throw Error('Untrusted media URL');
  u.protocol='https:';u.hostname='pooyeshtak30.ir';u.search='';u.hash='';return u;
}
async function get(url,limit){
  const u=new URL(url);if(u.origin!==origin)throw Error('Unexpected source host');
  const r=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('HTTP '+r.status);
  if(Number(r.headers.get('content-length')||0)>limit)throw Error('Oversized response');
  let size=0;const parts=[];for await(const part of r.body){size+=part.length;if(size>limit){await r.body.cancel().catch(()=>{});throw Error('Oversized response');}parts.push(Buffer.from(part));}
  return {data:Buffer.concat(parts),type:r.headers.get('content-type')||''};
}
async function json(route){
  const {data}=await get(origin+route,5*1024*1024);
  // The source currently prepends a browser-handshake script. Discard it as text; never run it.
  return JSON.parse(data.toString('utf8').replace(/^\s*(?:<script\b[^>]*>[\s\S]*?<\/script>\s*)+/i,''));
}
async function main(){
  const previous=(thumbnails||process.argv.includes('--retry-failed'))?JSON.parse(fs.readFileSync(reportPath,'utf8')):null;
  const posts=JSON.parse(php('export'));if(!posts.length)throw Error('No existing imported posts.');
  const seed=new Map(JSON.parse(fs.readFileSync(path.join(backend,'app/Database/Seeds/site-content.json'),'utf8')).filter(d=>d.kind==='post').map(d=>[d.slug,d.content.cover]));
  const live=[];
  for(let i=0;i<posts.length;i+=50){
    const ids=posts.slice(i,i+50).map(p=>p.sourceId);if(!ids.every(Number.isSafeInteger))throw Error('Invalid existing source ID');
    const rows=await json('/wp-json/wp/v2/posts?per_page=100&include='+ids.join(',')+'&_fields=id,featured_media');if(!Array.isArray(rows))throw Error('Invalid posts response');live.push(...rows);
  }
  const byId=new Map(live.map(p=>[p.id,p]));
  const ids=[...new Set(posts.map(p=>byId.get(p.sourceId)?.featured_media).filter(id=>Number.isSafeInteger(id)&&id>0))];
  const media=[];for(let i=0;i<ids.length;i+=50){const rows=await json('/wp-json/wp/v2/media?per_page=100&include='+ids.slice(i,i+50).join(',')+'&_fields=id,source_url,mime_type,media_details');if(!Array.isArray(rows))throw Error('Invalid media response');media.push(...rows);}
  const byMedia=new Map(media.map(m=>[m.id,m])),urls=new Map(),excluded=[];
  function add(url){try{const u=mediaURL(url);urls.set(u.href,u);return u.href;}catch{excluded.push(String(url).slice(0,300));return null;}}
  for(const m of media){if(!/^image\/(jpeg|png|webp|gif|avif)$/.test(m.mime_type))continue;add(m.source_url);for(const size of Object.values(m.media_details?.sizes||{}))if(size.source_url)add(size.source_url);}
  for(const p of posts){
    if(p.cover)add(p.cover);
    for(const m of p.html.matchAll(/(?:src|srcset|data-src)=["']([^"']+)["']/gi))for(const candidate of m[1].split(',').map(s=>s.trim().split(/\s+/)[0]))add(candidate.replace(/&amp;/g,'&'));
  }
  const report={fetchedAt:new Date().toISOString(),source:origin,posts:[],downloaded:previous?.downloaded||[],existing:previous?.existing||[],failed:[],excluded:[...new Set(excluded)]},verified=new Map();
  if(previous)for(const url of [...previous.downloaded,...previous.existing]){const u=mediaURL(url),local=decodeURIComponent(u.pathname);if(fs.existsSync(path.join(publicRoot,local)))verified.set(u.href,local);}
  const retry=new Set(previous?.failed.map(f=>mediaURL(f.url).href));
  const queue=[...urls.values()].filter(u=>!previous||(thumbnails?!verified.has(u.href):retry.has(u.href))),total=queue.length;let complete=0;
  await Promise.all(Array.from({length:4},async()=>{while(queue.length){const u=queue.shift();let tmp;try{
    const local=decodeURIComponent(u.pathname),target=path.resolve(publicRoot,'.'+local);
    if(!target.startsWith(publicRoot+path.sep))throw Error('Unsafe target path');
    if(fs.existsSync(target)){try{php('verify',target);report.existing.push(u.href);verified.set(u.href,local);continue;}catch{throw Error('Existing invalid image preserved for review');}}
    const {data,type}=await get(u.href,20*1024*1024);if(!/^image\/(jpeg|png|webp|gif|avif)(;|$)/i.test(type))throw Error('Unexpected media content type');
    tmp=path.join(backend,'writable','blog-image-'+crypto.randomBytes(12).toString('hex')+'.tmp');fs.writeFileSync(tmp,data);php('verify',tmp);
    fs.mkdirSync(path.dirname(target),{recursive:true});if(fs.existsSync(target))throw Error('Target appeared during download');fs.renameSync(tmp,target);tmp=null;
    report.downloaded.push(u.href);verified.set(u.href,local);
  }catch(e){report.failed.push({url:u.href,error:e.message});}finally{if(tmp&&fs.existsSync(tmp))fs.unlinkSync(tmp);complete++;if(complete%50===0)console.log('Checked media: '+complete+'/'+total);}}}));
  for(const p of posts){
    const m=byMedia.get(byId.get(p.sourceId)?.featured_media),candidates=m?[m.source_url,...Object.values(m.media_details?.sizes||{}).sort((a,b)=>(b.width||0)-(a.width||0)).map(s=>s.source_url)]:[];
    let targetCover='';for(const value of candidates.filter(Boolean)){try{const key=mediaURL(value).href;if(verified.has(key)){targetCover=verified.get(key);break;}}catch{}}
    const custom=p.cover&&p.cover!==seed.get(p.key)&&!p.cover.includes('/wp-content/uploads/')&&!p.cover.includes('/images/pooyesh/hero-daylight.png');
    // Elementor's original blog cards use attachment-medium, not the square WP thumbnail size.
    let targetThumbnail='';if(thumbnails&&m&&!custom){const value=m.media_details?.sizes?.medium?.source_url||m.source_url;try{targetThumbnail=verified.get(mediaURL(value).href)||'';}catch{}}
    report.posts.push({id:p.id,key:p.key,sourceId:p.sourceId,cover:p.cover,hash:p.hash,targetCover:custom?'':targetCover,...(thumbnails?{targetThumbnail}:{}),featuredMediaId:byId.get(p.sourceId)?.featured_media||0,status:custom?'custom-cover-preserved':targetCover?'ready':'no-available-featured-image'});
  }
  fs.writeFileSync(thumbnails?reportPath.replace('images-report','thumbnails-report'):reportPath,JSON.stringify(report,null,2));
  console.log(JSON.stringify({posts:posts.length,featuredMedia:ids.length,downloaded:report.downloaded.length,existing:report.existing.length,failed:report.failed,unavailablePosts:report.posts.filter(p=>p.status==='no-available-featured-image').map(p=>p.key),customCovers:report.posts.filter(p=>p.status==='custom-cover-preserved').map(p=>p.key)},null,2));
  if(process.argv.includes('--apply'))console.log(php(thumbnails?'apply-thumbnails':'apply'));else console.log('Review the report in Backend/writable; use --apply to save the selected media fields only.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
