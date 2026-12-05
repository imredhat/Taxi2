// Imports only public taxonomy/date fields; never copies source HTML, scripts, or SEO head.
const fs=require('node:fs'),path=require('node:path');
const origin='https://pooyeshtak30.ir';
async function collection(type,fields){
  const rows=[];
  for(let page=1;page<=100;page++){
    const response=await fetch(origin+'/wp-json/wp/v2/'+type+'?per_page=100&page='+page+'&_fields='+fields,{signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error(type+': HTTP '+response.status);
    const data=JSON.parse((await response.text()).replace(/^\s*<script\b[^>]*>[\s\S]*?<\/script>/i,''));
    if(!Array.isArray(data))throw Error('Invalid '+type+' response');rows.push(...data);
    const pages=Number(response.headers.get('x-wp-totalpages'));if((pages>0&&page>=pages)||data.length<100)return rows;
  }
  throw Error('Unexpectedly large source taxonomy');
}
const plain=value=>String(value||'').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]+>/g,'').replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n)=>String.fromCodePoint(n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):+n)).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&nbsp;/g,' ').trim();
async function main(){
  const [categories,tags,posts]=await Promise.all([collection('categories','id,name,slug,link,description,parent,count'),collection('tags','id,name,slug,link,description,count'),collection('posts','id,date,date_gmt,categories,tags')]);
  const report={version:1,origin,fetchedAt:new Date().toISOString(),terms:[],posts:[],excluded:[]};
  for(const [taxonomy,terms] of [['category',categories],['tag',tags]])for(const term of terms){
    const url=new URL(term.link);const name=plain(term.name),slug=decodeURIComponent(term.slug),publicPath=decodeURIComponent(url.pathname);
    if(url.hostname!=='pooyeshtak30.ir'||url.protocol!=='https:'||!publicPath.startsWith(taxonomy==='category'?'/category/':'/tag/')||/klikceme|nongki|casino|maxwin|togel|99slot|\/products\//i.test(name+' '+slug+' '+publicPath)){
      report.excluded.push({taxonomy,id:term.id,name,publicPath,reason:'Unexpected source path or spam marker'});continue;
    }
    if(!Number.isSafeInteger(term.id)||!name||name.length>250||!slug||slug.length>250)throw Error('Invalid source term '+term.id);
    report.terms.push({sourceId:term.id,taxonomy,name,slug,publicPath,description:plain(term.description).slice(0,5000),parentSourceId:term.parent||0,sourceCount:term.count||0});
  }
  for(const post of posts){
    if(!Number.isSafeInteger(post.id)||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(post.date)||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(post.date_gmt))throw Error('Invalid source publication timestamp '+post.id);
    report.posts.push({sourceId:post.id,date:post.date,dateGmt:post.date_gmt,categories:post.categories,tags:post.tags});
  }
  const termIds=new Set(report.terms.map(t=>t.taxonomy+':'+t.sourceId));
  for(const post of report.posts)for(const [type,ids] of [['category',post.categories],['tag',post.tags]])for(const id of ids)if(!termIds.has(type+':'+id))throw Error('Post '+post.sourceId+' references an unavailable/suspicious term '+type+':'+id);
  const output=path.resolve(__dirname,'../../Backend/app/Database/Seeds/blog-taxonomy.json');
  if(fs.existsSync(output)&&!process.argv.includes('--refresh'))throw Error('Snapshot already exists. Use --refresh only for an intentional source refresh.');
  fs.writeFileSync(output,JSON.stringify(report,null,2));
  console.log(JSON.stringify({categories:report.terms.filter(t=>t.taxonomy==='category').length,tags:report.terms.filter(t=>t.taxonomy==='tag').length,posts:report.posts.length,excluded:report.excluded,categoryNames:report.terms.filter(t=>t.taxonomy==='category').map(t=>t.name),tagExamples:report.terms.filter(t=>t.taxonomy==='tag').slice(0,12).map(t=>t.name),latest:report.posts[0]},null,2));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
