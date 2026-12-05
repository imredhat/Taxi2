// One-time mechanical migration. Refuses to overwrite an already connected file.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parse: parseSfc } = require('@vue/compiler-sfc');
const { parse: baseParse } = require('@vue/compiler-dom');
const { parse: parseJs } = require('@babel/parser');
const root = path.resolve(__dirname, '..');
const target = path.resolve(root, '../Backend/app/Database/Seeds/site-content.json');
const only = process.argv[2];
const docs = only ? JSON.parse(fs.readFileSync(target,'utf8')) : [];
const config = [
  ['pages/index.vue','homepage','هیرو و صفحه اصلی',['slides']],
  ['components/HomepageContent.vue','home-sections','سکشن‌ها، پکیج‌ها، آمار و نظرات',['packageGroups','reasons','tariffLabels','tariffs','reviews','stats','posts','postImages']],
  ['pages/about.vue','about','درباره ما',['slogan','innovation','benefits']],
  ['pages/contact.vue','contact','تماس با ما',['ratingFields','communityBenefits']],
  ['pages/book-a-ride.vue','booking','صفحه رزرو سفر',[]],
  ['components/HomepageFooter.vue','footer','فوتر سایت',['usefulLinks','roadLinks']],
  ['components/SiteHeader.vue','navigation','منو و سربرگ سایت',[]],
  ['components/BookingDialog.vue','booking-form','متن‌ها و راهنمای فرم رزرو',[]],
  ['components/ServiceRequestForm.vue','request-form','متن‌های فرم رسید و پیش‌فاکتور',[]],
  ['pages/services/[slug].vue','service-layout','قالب صفحات مقررات و اطلاعات حساب',['bankFields']],
  ['pages/blog/index.vue','blog-layout','صفحه فهرست وبلاگ',[]],
  ['components/CmsArticle.vue','article-layout','قالب مطالب وبلاگ و برگه‌ها',[]]
].filter(item=>!only || item[1]===only);
function literal(node) {
  if (['StringLiteral','NumericLiteral','BooleanLiteral'].includes(node.type)) return node.value;
  if (node.type==='NullLiteral') return null;
  if (node.type==='ArrayExpression') return node.elements.map(literal);
  if (node.type==='ObjectExpression') return Object.fromEntries(node.properties.map(p=>[p.key.name || p.key.value,literal(p.value)]));
  if (node.type==='UnaryExpression'&&node.operator==='-')return -literal(node.argument);
  throw new Error('Non-literal configuration: '+node.type);
}
for (const [file,slug,title,names] of config) {
  const full = path.join(root,file); const source=fs.readFileSync(full,'utf8');
  if(source.includes(`await useCmsDocument('${slug}')`))throw new Error('Already migrated: '+file);
  const {descriptor}=parseSfc(source);const edits=[];const payload={copy:{},attrs:{},visibility:{}};
  let textIndex=0,attrIndex=0;
  function walk(node,parent) {
    if(node.type===2&&node.content.trim()&&!['svg','path','circle'].includes(parent?.tag)){
      const key=(parent?.tag||'text')+'-'+String(++textIndex).padStart(3,'0');payload.copy[key]=node.content;
      edits.push([descriptor.template.loc.start.offset+node.loc.start.offset,descriptor.template.loc.start.offset+node.loc.end.offset,`{{ cms.copy[${JSON.stringify(key)}] }}`]);
    }
    if(node.type===1){
      if(node.tag==='section'){
        const id=node.props.find(p=>p.type===6&&p.name==='id')?.value?.content;
        if(id){payload.visibility[id]=true;edits.push([descriptor.template.loc.start.offset+node.loc.start.offset+1+node.tag.length,descriptor.template.loc.start.offset+node.loc.start.offset+1+node.tag.length,` v-if="cms.visibility['${id}']"`]);}
      }
      for(const prop of node.props||[]){
        if(prop.type!==6||!prop.value||!['href','to','src','alt','title','placeholder','aria-label'].includes(prop.name)||!prop.value.content)continue;
        const key='field-'+String(++attrIndex).padStart(3,'0');payload.attrs[key]={[prop.name]:prop.value.content};
        edits.push([descriptor.template.loc.start.offset+prop.loc.start.offset,descriptor.template.loc.start.offset+prop.loc.end.offset,`:${prop.name}="cms.attrs['${key}']['${prop.name}']"`]);
      }
    }
    for(const child of node.children||[])walk(child,node);
  }
  walk(baseParse(descriptor.template.content));
  const ast=parseJs(descriptor.scriptSetup.content,{sourceType:'module',plugins:['typescript']});
  for(const statement of ast.program.body){
    if(statement.type==='VariableDeclaration')for(const decl of statement.declarations){
      if(!names.includes(decl.id.name))continue;
      payload[decl.id.name]=literal(decl.init);
      edits.push([descriptor.scriptSetup.loc.start.offset+decl.init.start,descriptor.scriptSetup.loc.start.offset+decl.init.end,'cms.'+decl.id.name]);
    }
    if(statement.type==='ExpressionStatement'&&statement.expression.type==='CallExpression'&&statement.expression.callee.name==='useHead'&&statement.expression.arguments[0]?.type==='ObjectExpression'){
      try{payload.seo=literal(statement.expression.arguments[0]);edits.push([descriptor.scriptSetup.loc.start.offset+statement.expression.arguments[0].start,descriptor.scriptSetup.loc.start.offset+statement.expression.arguments[0].end,'cms.seo']);}catch{}
    }
  }
  if(slug==='home-sections'){
    payload.vehicles=vm.runInNewContext(fs.readFileSync(path.join(root,'data/vehicles.js'),'utf8').replace(/export const/g,'const')+'; vehicles');
    payload.vehiclePhotos=JSON.parse(fs.readFileSync(path.join(root,'public/images/pooyesh/packages/credits.json'),'utf8'));
  }
  if(slug==='navigation'){
    payload.regulations=vm.runInNewContext(fs.readFileSync(path.join(root,'data/service-navigation.js'),'utf8').split('const normalize')[0].replace('export const','const')+';serviceLinks');
    payload.primary=[{title:'خانه',path:'/'},{title:'خدمات',path:'/#services'},{title:'ناوگان',path:'/#fleet'}];
    payload.secondary=[{title:'رزرو سفر',path:'/book-a-ride'},{title:'وبلاگ',path:'/blog'},{title:'درباره ما',path:'/about'},{title:'تماس با ما',path:'/contact'}];
  }
  edits.push([descriptor.scriptSetup.loc.start.offset,descriptor.scriptSetup.loc.start.offset,`\nconst cms = await useCmsDocument('${slug}')\n`]);
  edits.sort((a,b)=>b[0]-a[0]);let result=source;
  for(const [start,end,value]of edits)result=result.slice(0,start)+value+result.slice(end);
  fs.writeFileSync(full,result);docs.push({slug,title,kind:'settings',content:payload});
}
if(!only){
  const servicePages=JSON.parse(fs.readFileSync(path.join(root,'data/service-pages.json'),'utf8'));
  for(const page of servicePages)docs.push({slug:'page-'+page.slug,title:page.title,kind:'page',content:page});
  const vehicles=vm.runInNewContext(fs.readFileSync(path.join(root,'data/vehicles.js'),'utf8').replace(/export const/g,'const')+';({vehicles,vehicleOptions})');
  docs.push({slug:'vehicles',title:'خودروها و گزینه‌های فرم رزرو',kind:'settings',content:vehicles});
}
fs.writeFileSync(target,JSON.stringify(docs,null,2));
console.log(`Migrated ${config.length} Vue files and ${docs.length} content documents. Seed: ${target}`);
