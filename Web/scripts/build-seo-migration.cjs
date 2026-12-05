// Builds a reviewable import from the public WordPress API + HTML snapshot.
// Does not touch the database; the CodeIgniter migration preserves existing bodies.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),seedFile=path.join(root,'Backend/app/Database/Seeds/site-content.json');
const snapshot=require(path.join(root,'Backend/writable/source-seo-snapshot.json'));
const docs=JSON.parse(fs.readFileSync(seedFile,'utf8'));
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_,n)=>String.fromCodePoint(n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):+n)).replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
const suspicious=s=>/slot|casino|judi|gambling|maxwin|rtp|togel|klikceme|nongki/i.test(s||'');
const known={2294:'homepage',219:'about',282:'contact',256:'booking',3839:'blog-layout'};
const manifest={version:1,source:snapshot.origin,fetchedAt:snapshot.fetchedAt,entries:[],warnings:[]};
for(const item of [...snapshot.pages,...snapshot.posts]){
  const publicPath=decodeURIComponent(new URL(item.link).pathname);
  let doc=docs.find(d=>d.slug===(item.type==='post'?'post-wp-'+item.id:known[item.id]) || (d.content.source && decodeURIComponent(new URL(d.content.source).pathname)===publicPath));
  let insert=false;
  if(!doc){
    insert=true;
    if(item.id===4860){doc=structuredClone(docs.find(d=>d.slug==='blog-layout'));doc.slug='travel-layout';doc.title=clean(item.title.rendered);}
    else doc={slug:'custom-wp-'+item.id,title:clean(item.title.rendered),kind:'page',locked:0,content:{slug:decodeURIComponent(item.slug),title:clean(item.title.rendered),excerpt:clean(item.excerpt.rendered),html:item.extracted?.html||item.content.rendered,cover:'',date:item.date.slice(0,10),forms:item.extracted?.forms||[]}};
    docs.push(doc);
  }
  const c=doc.content,title=clean(item.title.rendered);
  const bad=suspicious(item.extracted?.title)||suspicious(item.extracted?.meta.find(m=>m.name==='description')?.content);
  if(bad)manifest.warnings.push({id:item.id,path:publicPath,issue:'Injected gambling SEO excluded. Clean WordPress title and existing content used.'});
  const sourceTitle=bad?'':clean(item.extracted?.title);
  const sourceDescription=bad?'':item.extracted?.meta.find(m=>m.name==='description')?.content||'';
  const description=sourceDescription || c.seo?.meta?.find(m=>m.name==='description')?.content || (clean(item.excerpt.rendered)||clean(c.html)||title).slice(0,165);
  const seo={...(c.seo||{}),title:sourceTitle || (publicPath==='/'?'پویش تاکسی | آژانس اینترنتی (دربستی بین شهری)':title+' – پویش تاکسی | آژانس اینترنتی (دربستی بین شهری)'),meta:[{name:'description',content:description},{name:'robots',content:'index, follow, max-image-preview:large'}]};
  const aliases=[...(c.legacyPaths||[])];
  if(doc.kind==='post')aliases.push('/blog/'+c.slug);
  if(doc.slug==='blog-layout')aliases.push('/blog');
  if(c.path)aliases.push(c.path);
  const patch={publicPath,sourceId:item.id,sourceModified:item.modified_gmt+'Z',modified:item.modified_gmt+'Z',publishedAt:item.date_gmt+'Z',source:item.link,legacyPaths:[...new Set(aliases.filter(a=>a!==publicPath))],seo};
  if(c.slug){patch.slug=decodeURIComponent(item.slug);if(doc.slug.startsWith('page-'))patch.serviceType=c.serviceType||c.slug;}
  Object.assign(c,patch);
  if(item.id===4860){c.copy['h1-002']=title;c.copy['p-003']='معرفی جاذبه‌های گردشگری و بکر ایران عزیزمان';}
  manifest.entries.push({key:doc.slug,insert,title:doc.title,kind:doc.kind,locked:doc.locked||0,patch,content:insert?c:undefined});
}
const replacements=new Map();for(const entry of manifest.entries)for(const alias of entry.patch.legacyPaths)replacements.set(alias.replace(/\/$/,''),entry.patch.publicPath);
function localLink(href){try{const u=new URL(href,snapshot.origin);if(!['pooyeshtak30.ir','www.pooyeshtak30.ir'].includes(u.hostname))return href;const p=decodeURIComponent(u.pathname);const target=replacements.get(p.replace(/\/$/,''))||manifest.entries.find(e=>e.patch.publicPath.replace(/\/$/,'')===p.replace(/\/$/,''))?.patch.publicPath;return target?target+u.search+u.hash:href;}catch{return href;}}
function links(value){if(Array.isArray(value))return value.map(links);if(value&&typeof value==='object'){for(const key of Object.keys(value)){if(['to','href','path'].includes(key)&&typeof value[key]==='string')value[key]=localLink(value[key]);else value[key]=links(value[key]);}}return value;}
for(const doc of docs)links(doc.content);
manifest.linkMap=Object.fromEntries(replacements);
fs.writeFileSync(seedFile,JSON.stringify(docs,null,2));
fs.writeFileSync(path.join(root,'Backend/app/Database/Seeds/seo-migration.json'),JSON.stringify(manifest,null,2));
console.log(JSON.stringify({mapped:manifest.entries.length,newPages:manifest.entries.filter(e=>e.insert).map(e=>e.patch.publicPath),warnings:manifest.warnings},null,2));
