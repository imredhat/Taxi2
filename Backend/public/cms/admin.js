'use strict';
(() => {
  const toggle=document.querySelector('.sidebar-toggle'), sidebar=document.getElementById('admin-sidebar');
  const closeSidebar=()=>{document.body.classList.remove('sidebar-open');toggle?.setAttribute('aria-expanded','false');};
  toggle?.addEventListener('click',()=>{const open=document.body.classList.toggle('sidebar-open');toggle.setAttribute('aria-expanded',String(open));});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeSidebar();});
  document.addEventListener('click',event=>{if(document.body.classList.contains('sidebar-open')&&!sidebar.contains(event.target)&&!toggle.contains(event.target))closeSidebar();});
  if(document.querySelector('#documents-table,#taxonomy-table,#comments-table,#requests-table')&&window.DataTable){
    const element=document.querySelector('#documents-table,#taxonomy-table,#comments-table,#requests-table'),isTerms=element.id==='taxonomy-table';
    const table=new DataTable(element,{pageLength:10,lengthMenu:[10,25,50,100],order:[[isTerms?1:Number(element.dataset.defaultOrder||0),isTerms?'asc':'desc']],stateSave:true,stateSaveParams:(_,state)=>{state.cmsSchema=2;},stateLoadParams:(_,state)=>state.cmsSchema===2,columnDefs:[{targets:isTerms?3:5,orderable:false,searchable:false}],
      language:{search:'جست‌وجو:',lengthMenu:'نمایش _MENU_ ردیف',info:'نمایش _START_ تا _END_ از _TOTAL_ مورد',infoEmpty:'موردی وجود ندارد',infoFiltered:'(از مجموع _MAX_ مورد)',zeroRecords:'نتیجه‌ای پیدا نشد',emptyTable:'هنوز محتوایی ثبت نشده است',paginate:{first:'اول',last:'آخر',next:'بعدی',previous:'قبلی'}}});
    document.getElementById('publication-filter')?.addEventListener('change',event=>table.column(2).search(event.target.value,{exact:true}).draw());
    window.cmsDataTable=table;
  }
  const source=document.getElementById('editor-data'), form=document.getElementById('content-editor');
  if(!source||!form)return;
  const content=JSON.parse(source.textContent), container=document.getElementById('editor-fields');
  const article=form.dataset.mode==='article';
  const assetUrl=value=>/^\/(images|assets)\//.test(value)?'http://localhost:3000'+value:value;
  let dirty=false,pending=0,queue=Promise.resolve(),savedButtonStates=[];
  window.cmsContent=content;
  window.cmsMarkDirty=()=>{dirty=true;};
  const notice=message=>{let node=document.getElementById('form-client-notice');if(!node){node=document.createElement('p');node.id='form-client-notice';node.className='notice error';node.setAttribute('role','alert');form.prepend(node);}node.textContent=message;};
  window.cmsUploadFile=file=>{
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)return Promise.reject(new Error('تصویر JPG، PNG یا WebP تا ۵ مگابایت انتخاب کنید.'));
    if(pending++===0){savedButtonStates=[...form.querySelectorAll('[type=submit]')].map(button=>[button,button.disabled]);savedButtonStates.forEach(([button])=>button.disabled=true);}
    const job=queue.catch(()=>{}).then(async()=>{
      const token=form.querySelector('input[type=hidden][name]:not([name=revision]):not([name=title])');
      const body=new FormData();body.append('image',file);
      const response=await fetch('/admin/editor-upload',{method:'POST',headers:{'X-CSRF-TOKEN':token.value,'X-Requested-With':'XMLHttpRequest'},body,credentials:'same-origin'});
      let result;try{result=await response.json();}catch{throw new Error('بارگذاری انجام نشد؛ صفحه را پس از کپی متن خود تازه کنید.');}
      if(result.csrfName&&result.csrfHash)document.querySelectorAll('input[type=hidden]').forEach(input=>{if(input.name===result.csrfName)input.value=result.csrfHash;});
      if(!response.ok||!result.url)throw new Error(result.error||'تصویر بارگذاری نشد.');
      return result.url;
    });
    queue=job;
    return job.finally(()=>{if(--pending===0)savedButtonStates.forEach(([button,disabled])=>button.disabled=disabled);});
  };
  const labels={copy:'متن‌های این بخش',attrs:'تصاویر، لینک‌ها و راهنمای فیلدها',slides:'اسلایدها',packageGroups:'پکیج‌های خودرو',vehicles:'فهرست خودروها',vehicleOptions:'گزینه‌های فرم',vehiclePhotos:'تصاویر خودروها',stats:'آمار سفرها',reviews:'نظرات مشتریان',reasons:'دلایل انتخاب',tariffs:'ردیف‌های کرایه',tariffLabels:'عنوان ستون‌های کرایه',postImages:'تصاویر جایگزین مطالب',primary:'آیتم‌های ابتدای منو',secondary:'آیتم‌های انتهای منو',regulations:'زیرمنوی مقررات',title:'عنوان',label:'برچسب',text:'متن',description:'توضیحات',image:'تصویر',logo:'تصویر لوگو',partnerLoginUrl:'نشانی ورود همکاران (خالی: نمایش فرم ورود)',src:'تصویر',href:'نشانی پیوند',to:'مسیر پیوند',path:'مسیر صفحه',url:'نشانی',children:'زیرمنوها',name:'نام',target:'عدد نهایی',accent:'بخش رنگی عنوان',html:'متن کامل',excerpt:'خلاصه',cover:'تصویر شاخص',slug:'نامک',date:'تاریخ',visibility:'نمایش این سکشن',seo:'متادیتای صفحه',usefulLinks:'لینک‌های مفید',roadLinks:'رویدادها و راه‌ها',benefits:'مزایا',innovation:'نوآوری‌ها',slogan:'شعارها',communityBenefits:'مزایای همراهی',ratingFields:'معیارهای امتیازدهی',bankFields:'اطلاعات حساب',email:'ایمیل مقصد درخواست‌ها',placeholder:'راهنمای داخل فیلد',alt:'متن جایگزین تصویر','aria-label':'عنوان دسترس‌پذیری',model:'مدل خودرو',author:'پدیدآورنده',source:'منبع',license:'مجوز تصویر',licenseUrl:'پیوند مجوز',file:'نام فایل',id:'شناسه اتصال',formTitles:'عنوان فرم‌ها'};
  const make=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  function caption(key,value){
    if(labels[key])return labels[key];
    if(/^strong-/.test(key))return document.body.dataset.section==='hero-stats'?'عدد یا مقدار آمار':'متن برجسته';
    if(/^span-/.test(key))return document.body.dataset.section==='hero-stats'?'عنوان آمار':'برچسب';
    if(/^h[1-6]-/.test(key))return 'عنوان';
    if(/^(p|div)-/.test(key))return 'توضیحات';
    if(/^(button|a|NuxtLink)-/.test(key))return 'متن دکمه یا پیوند';
    if(/^(label|small|li)-/.test(key))return 'متن راهنما';
    if(/^field-/.test(key))return 'پیوند یا راهنمای فیلد';
    return key;
  }
  function field(value,key,parent,property,depth=0){
    if(value!==null&&typeof value==='object'){
      const isList=Array.isArray(value);
      const box=make(depth===0?'section':'details','field-group');
      if(depth>0)box.open=depth===1&&!isList;
      box.append(make(depth===0?'h2':'summary','',caption(key,value)));
      const body=make('div','group-body');box.append(body);
      if(isList){
        value.forEach((item,index)=>{
          const card=make('div','list-item'), bar=make('div','item-bar');
          bar.append(make('strong','',typeof item==='object'?(item.title||item.label||item.name||item.model||'آیتم '+(index+1)):String(item).slice(0,70)));
          [['↑',-1],['↓',1],['حذف',0],['تکثیر',2]].forEach(([text,action])=>{
            const button=make('button','mini',text);button.type='button';button.setAttribute('aria-label',text==='↑'?'انتقال به بالا':text==='↓'?'انتقال به پایین':text);
            button.disabled=(action===-1&&index===0)||(action===1&&index===value.length-1)||(action===0&&value.length<=1);
            button.addEventListener('click',()=>{if(action===0)value.splice(index,1);else if(action===2)value.splice(index+1,0,structuredClone(item));else [value[index],value[index+action]]=[value[index+action],value[index]];dirty=true;render();});
            bar.append(button);
          });
          card.append(bar,field(item,String(index+1),value,index,depth+1));body.append(card);
        });
        const add=make('button','secondary','افزودن آیتم +');add.type='button';add.addEventListener('click',()=>{value.push(value.length?structuredClone(value[value.length-1]):'');dirty=true;render();});body.append(add);
      }else Object.keys(value).forEach(name=>body.append(field(value[name],name,value,name,depth+1)));
      return box;
    }
    const label=make('label','editor-field');label.append(make('span','',caption(key,value)));
    const long=typeof value==='string'&&value.length>110;
    const input=make(long?'textarea':'input','control');
    if(typeof value==='boolean'){input.type='checkbox';input.checked=value;label.classList.add('boolean-field');}
    else {if(!long)input.type=typeof value==='number'?'number':'text';input.value=value??'';}
    input.dataset.fieldKey=key;
    if(key==='logo'){label.classList.add('wide','logo-upload-field');input.placeholder='نشانی لوگو یا بارگذاری تصویر با دکمه زیر';}
    if(long){label.classList.add('wide');input.rows=4;}
    if(/^(https?:|mailto:|tel:|\/)/.test(String(value))||['logo','image','src','partnerLoginUrl'].includes(key))input.dir='ltr';
    if(['id','slug','file','key'].includes(key))input.readOnly=true;
    if(typeof value==='number')input.step='any';
    input.addEventListener('input',()=>{parent[property]=typeof value==='boolean'?input.checked:typeof value==='number'?Number(input.value):input.value;dirty=true;});
    label.append(input);
    if(['logo','image','cover','src'].includes(key)){
      const upload=make('button','secondary',key==='logo'?'انتخاب و بارگذاری لوگو':'انتخاب تصویر');upload.type='button';
      const picker=make('input');picker.type='file';picker.accept='image/jpeg,image/png,image/webp';picker.hidden=true;
      upload.addEventListener('click',event=>{event.preventDefault();picker.click();});
      picker.addEventListener('change',async()=>{if(!picker.files[0])return;upload.disabled=true;try{parent[property]=await window.cmsUploadFile(picker.files[0]);dirty=true;render();}catch(e){notice(e.message);}finally{upload.disabled=false;}});
      label.append(upload,picker);
      if(key==='logo'&&value){const remove=make('button','mini','حذف لوگو و استفاده از نشان پیش‌فرض');remove.type='button';remove.addEventListener('click',event=>{event.preventDefault();parent[property]='';dirty=true;render();});label.append(remove);}
    }
    if(typeof value==='string'&&(key==='logo'||/\.(webp|png|jpe?g)(\?|$)/i.test(value))&&/^(https?:\/\/|\/(?!\/))/.test(value)){const image=make('img','media-preview');image.src=value.startsWith('/images/')||value.startsWith('/assets/')?'http://localhost:3000'+value:value;image.alt=key==='logo'?'پیش‌نمایش لوگوی سراسری سایت':'پیش‌نمایش';image.loading='lazy';label.append(image);}
    return label;
  }
  function render(){if(!container)return;container.replaceChildren();const keys=Object.keys(content);if(document.body.dataset.section==='header-logo')keys.sort((a,b)=>a==='logo'?-1:b==='logo'?1:0);keys.forEach(key=>container.append(field(content[key],key,content,key)));}
  if(article){
    form.querySelectorAll('[data-term-search]').forEach(input=>input.addEventListener('input',()=>{
      const query=input.value.trim();input.closest('.taxonomy-picker').querySelectorAll('.term-choice').forEach(label=>{label.hidden=!label.textContent.includes(query);});
    }));
    form.querySelectorAll('.term-choice input,[name=published_local],[name=published_jalali],[name=published_time],[name=content_date_jalali]').forEach(input=>input.addEventListener('change',()=>{dirty=true;}));
    form.querySelectorAll('[data-seo-field]').forEach(input=>input.addEventListener('input',()=>{
      const field=input.dataset.seoField;
      if(field==='title')content.seo.title=input.value;
      else {const name=field==='noindex'?'robots':'description';let meta=content.seo.meta.find(m=>m.name===name);if(!meta){meta={name,content:''};content.seo.meta.push(meta);}meta.content=field==='noindex'?(input.checked?'noindex, follow':'index, follow, max-image-preview:large'):input.value;}
      dirty=true;
    }));
    form.querySelectorAll('[data-content-field]').forEach(input=>input.addEventListener('input',()=>{content[input.dataset.contentField]=input.value;dirty=true;}));
    const cover=form.querySelector('[data-content-field=cover]'), preview=document.getElementById('cover-preview');
    const showCover=()=>{if(preview){preview.hidden=!cover.value;if(cover.value)preview.src=assetUrl(cover.value);}};
    cover?.addEventListener('input',showCover);if(cover)showCover();
    document.getElementById('choose-cover')?.addEventListener('click',()=>document.getElementById('cover-file').click());
    document.getElementById('cover-file')?.addEventListener('change',async event=>{try{const url=await window.cmsUploadFile(event.target.files[0]);const input=form.querySelector('[data-content-field=cover]');input.value=url;input.dispatchEvent(new Event('input'));const preview=document.getElementById('cover-preview');preview.src=url;preview.hidden=false;}catch(e){notice(e.message);}});
  }else render();
  form.addEventListener('submit',event=>{
    if(pending){event.preventDefault();notice('لطفاً تا پایان بارگذاری تصویر صبر کنید.');return;}
    if(article){
      form.querySelectorAll('[data-content-field]').forEach(input=>content[input.dataset.contentField]=input.value);
      if(window.cmsRichEditor)content.html=window.cmsRichEditor.getData();
      form.querySelector('[name=title]').value=content.title;
    }
    document.getElementById('content-json').value=JSON.stringify(content);dirty=false;
  });
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
})();
