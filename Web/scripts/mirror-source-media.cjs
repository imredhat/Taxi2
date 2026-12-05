// Mirrors referenced public uploads at their original URL paths for the cutover.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),snapshot=require(path.join(root,'Backend/writable/source-seo-snapshot.json'));
async function main(){
  const urls=new Set();
  for(const item of [...snapshot.pages,...snapshot.posts])for(const m of ((item.extracted?.html||'')+item.content.rendered).matchAll(/(?:src|href|srcset)=["']([^"']+)["']/gi)){
    const candidates=m[0].startsWith('srcset=')?m[1].split(',').map(v=>v.trim().split(/\s+/)[0]):[m[1]];
    for(const candidate of candidates)try{const u=new URL(candidate,snapshot.origin);if(u.hostname==='pooyeshtak30.ir'&&u.pathname.startsWith('/wp-content/uploads/')&&/\.(jpe?g|png|gif|webp|avif|pdf)$/i.test(u.pathname)){u.search='';urls.add(u.href);}}catch{}
  }
  const base=path.join(root,'Web/public'),queue=[...urls],report={total:urls.size,downloaded:0,existing:0,failed:[]};
  await Promise.all(Array.from({length:6},async()=>{while(queue.length){const url=queue.shift();try{
    const target=path.resolve(base,'.'+decodeURIComponent(new URL(url).pathname));if(!target.startsWith(base+path.sep))throw Error('Unsafe upload path');
    if(fs.existsSync(target)){report.existing++;continue;}
    const res=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!res.ok)throw Error('HTTP '+res.status);
    if(!/^(image\/(jpeg|png|gif|webp|avif)|application\/pdf)(;|$)/i.test(res.headers.get('content-type')||''))throw Error('Unexpected content type');
    if(+(res.headers.get('content-length')||0)>20*1024*1024)throw Error('File exceeds 20 MB');
    const data=Buffer.from(await res.arrayBuffer());if(data.length>20*1024*1024)throw Error('File exceeds 20 MB');
    fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,data);report.downloaded++;
  }catch(e){report.failed.push({url,error:e.message});}}}));
  fs.writeFileSync(path.join(root,'Backend/writable/source-media-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
