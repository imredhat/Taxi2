const fs = require('node:fs');
const path = require('node:path');
const file = path.resolve(__dirname,'../../Backend/app/Database/Seeds/site-content.json');
async function main(){
  const res=await fetch('https://pooyeshtak30.ir/wp-json/wp/v2/posts?per_page=100&_fields=id,slug,title,content,date,excerpt,link',{signal:AbortSignal.timeout(30000)});
  if(!res.ok)throw new Error('WordPress: '+res.status);
  const posts=JSON.parse((await res.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').trim());
  const docs=JSON.parse(fs.readFileSync(file,'utf8'));
  const decode=s=>s.replace(/<[^>]*>/g,'').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&nbsp;/g,' ').trim();
  let count=0;
  for(const post of posts){
    const slug='wp-'+post.id;
    if(docs.some(d=>d.slug==='post-'+slug))continue;
    const cover=post.content.rendered.match(/<img[^>]+src="([^"]+)"/i)?.[1] || '/images/pooyesh/hero-daylight.png';
    docs.push({slug:'post-'+slug,title:decode(post.title.rendered),kind:'post',locked:0,content:{slug,title:decode(post.title.rendered),excerpt:decode(post.excerpt.rendered),html:post.content.rendered,cover,date:post.date.slice(0,10),source:post.link}});count++;
  }
  fs.writeFileSync(file,JSON.stringify(docs,null,2));console.log('Imported full source posts:',count,'WordPress total:',res.headers.get('x-wp-total'));
}
main().catch(e=>{console.error(e);process.exitCode=1});
