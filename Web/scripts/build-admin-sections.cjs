// Rebuilds the admin's field-to-section map from the existing Vue templates.
// Does not modify the website or database content.
const fs=require('node:fs');
const path=require('node:path');
const {parse}=require('@vue/compiler-sfc');
const {parse:parseTemplate}=require('@vue/compiler-dom');
const root=path.resolve(__dirname,'..');
const files={homepage:'pages/index.vue',navigation:'components/SiteHeader.vue','home-sections':'components/HomepageContent.vue',footer:'components/HomepageFooter.vue',about:'pages/about.vue',contact:'pages/contact.vue',booking:'pages/book-a-ride.vue','booking-form':'components/BookingDialog.vue','request-form':'components/ServiceRequestForm.vue'};
const trees=Object.fromEntries(Object.entries(files).map(([key,file])=>[key,parseTemplate(parse(fs.readFileSync(path.join(root,file),'utf8')).descriptor.template.content)]));
function nodes(node,predicate){let result=predicate(node)?[node]:[];for(const child of node.children||[])result.push(...nodes(child,predicate));return result;}
function matches(node,selector){if(node.type!==1)return false;const attribute=selector[0]==='#'?'id':'class';const value=node.props.find(p=>p.type===6&&p.name===attribute)?.value?.content||'';return selector[0]==='#'?value===selector.slice(1):value.split(/\s/).includes(selector.slice(1));}
function fields(doc,selectors){const selected=selectors.flatMap(selector=>nodes(trees[doc],node=>matches(node,selector)));if(!selected.length)throw Error(`Missing section ${doc}: ${selectors}`);const paths=new Set();for(const node of selected){for(const m of node.loc.source.matchAll(/cms\.(copy|attrs|visibility)\[['"]([^'"]+)['"]\]/g))paths.add(m[1]+'.'+m[2]);}return [...paths];}
const sections={};
function add(id,title,group,document,selectors=[],extra=[]){sections[id]={title,group,document,fields:[...new Set([...fieldsOrEmpty(document,selectors),...extra])]};}
function fieldsOrEmpty(doc,selectors){return selectors.length?fields(doc,selectors):[];}
add('header-menu','منو و زیرمنوها','header','navigation',['.regulations-dropdown'],['primary','secondary','regulations']);
add('header-logo','لوگوی سراسری سایت و نام برند','header','navigation',['.site-brand'],['logo']);
add('header-links','ورود همکاران و رزرو تلفنی','header','navigation',['.header-actions'],['partnerLoginUrl']);
add('hero-slides','اسلایدهای هیرو','header','homepage',['.hero-copy','.slider-controls','.floating-badge'],['slides','visibility.top']);
add('hero-form','فرم روی هیرو','header','homepage',['#reservation']);
add('hero-stats','۴ آمار زیر هیرو','header','homepage',['.hero-stats']);
for(const [id,title]of [['services','سکشن خدمات'],['fleet','سکشن ناوگان'],['how','مراحل رزرو سفر'],['support','دعوت به رزرو و پشتیبانی']])add('home-'+id,title,'home','homepage',['#'+id]);
for(const [id,title,extra]of [['about','معرفی پویش تاکسی',[]],['all-vehicles','پکیج‌های پویش تاکسی',['packageGroups']],['reasons','دلایل انتخاب پویش',['reasons']],['pricing','جدول محاسبه کرایه',['tariffLabels','tariffs']],['testimonials','نظرات مشتریان',['reviews']],['cooperation','همکاری با رانندگان',[]],['blog','ویترین وبلاگ در صفحه اصلی',['postImages']]])add('home-'+id,title,'home','home-sections',['#'+id],extra);
add('home-trip-stats','آمار سفرها و مسافت','home','home-sections',['.stats-title','.source-stats'],['stats','copy.p-038']);
const stats=new Set(sections['home-trip-stats'].fields);sections['home-testimonials'].fields=sections['home-testimonials'].fields.filter(field=>!stats.has(field));
add('fleet-cars','خودروها و تصاویر پکیج‌ها','fleet','vehicles',[],['vehicles','vehiclePhotos']);
add('fleet-options','گزینه‌های انتخاب خودرو در فرم','fleet','vehicles',[],['vehicleOptions']);
add('booking-fields','فیلدها و راهنمای فرم رزرو','booking','booking-form',[],['copy','attrs']);
const about=[['hero','سربرگ درباره ما','.about-hero'],['intro','معرفی و تجربه مجموعه','#about-content'],['purpose','هدف و فلسفه نام','.purpose-section'],['identity','هویت و نشان برند','.identity-layout'],['slogan','شعارهای برند','.slogan-section',['slogan']],['innovation','نوآوری‌ها','.innovation-layout',['innovation']],['quote','پیام مجموعه','.quote-band'],['benefits','مزایای انتخاب پویش','.reasons-layout',['benefits']],['contact','دعوت به تماس','.contact-section']];
add('about-experience','نوار تجربه و گستره خدمات','about','about',['.experience-band']);
for(const [id,title,selector,extra=[]]of about)add('about-'+id,title,'about','about',[selector],extra);
for(const [id,title,selector,extra=[]]of [['hero','سربرگ تماس با ما','.contact-hero'],['details','اطلاعات و راه‌های تماس','#contact-content'],['forms','فرم پیام و امتیازدهی','.forms-section',['ratingFields']],['community','شبکه‌ها و مزایای همراهی','.community-section',['communityBenefits']]])add('contact-'+id,title,'contact','contact',[selector],extra);
for(const [id,title,selector]of [['hero','سربرگ صفحه رزرو','.booking-hero'],['guide','راهنمای ثبت سفر','#trip-start'],['preparation','نکات پیش از درخواست','.preparation-section'],['contact','هماهنگی تلفنی','.booking-contact']])add('booking-'+id,title,'booking','booking',[selector]);
const footerGrid=nodes(trees.footer,n=>matches(n,'.footer-grid'))[0];
const columns=footerGrid.children.filter(n=>n.type===1);
for(const [index,id,title,extra]of [[0,'brand','معرفی و شبکه‌های اجتماعی',[]],[1,'services','لینک‌های خدمات',[]],[2,'links','لینک‌های مفید و رویدادها',['usefulLinks','roadLinks']],[3,'contact','اطلاعات تماس فوتر',[]]]){
  const paths=[...columns[index].loc.source.matchAll(/cms\.(copy|attrs)\[['"]([^'"]+)['"]\]/g)].map(m=>m[1]+'.'+m[2]);
  add('footer-'+id,title,'footer','footer',[],[...paths,...extra]);
}
add('footer-bottom','کپی‌رایت و ورود همکاران','footer','footer',['.footer-bottom']);
add('blog-layout','سربرگ و متن‌های فهرست وبلاگ','blog','blog-layout',[],['copy','attrs','seo']);
add('travel-layout','صفحه پویشگرد و تنظیمات سئو','blog','travel-layout',[],['copy','attrs','seo']);
add('article-layout','قالب نمایش مقالات و برگه‌ها','blog','article-layout',[],['copy','attrs']);
add('settings-email','ایمیل دریافت درخواست‌ها','settings','settings',[],['email']);
add('settings-bank','اطلاعات حساب و قالب خدمات','settings','service-layout',[],['bankFields','copy','attrs']);
add('settings-request-form','فرم رسید و پیش‌فاکتور','settings','request-form',[],['copy','attrs','formTitles']);
add('settings-login','پنجره ورود همکاران','settings','homepage',['.login-modal']);
for(const document of ['homepage','about','contact','booking'])add('seo-'+document,'سئوی '+({homepage:'صفحه اصلی',about:'درباره ما',contact:'تماس با ما',booking:'رزرو سفر'}[document]),'seo',document,[],['seo']);
fs.writeFileSync(path.resolve(root,'../Backend/app/Config/cms-sections.json'),JSON.stringify(sections,null,2));
console.log('Generated independent admin sections:',Object.keys(sections).length);
