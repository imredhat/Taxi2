'use strict';
(() => {
  const target=document.getElementById('article-html');if(!target)return;
  const form=document.getElementById('content-editor'), C=window.CKEDITOR;
  const fail=error=>{document.getElementById('editor-loading').hidden=true;const notice=document.getElementById('editor-error');notice.hidden=false;notice.textContent='ویرایشگر آماده نشد؛ متن اصلی حفظ شده است. '+(error.message||'');console.error(error);};
  if(!C){fail(new Error('فایل محلی CKEditor بارگذاری نشده است.'));return;}
  const fa=window.CKEDITOR_TRANSLATIONS?.fa;
  if(fa)Object.assign(fa.dictionary,{Edit:'ویرایش',View:'نمایش',Format:'قالب‌بندی',Insert:'درج',Tools:'ابزارها',Table:'جدول',Help:'راهنما',Source:'کد HTML','Source editing':'ویرایش کد HTML','Fullscreen mode':'تمام‌صفحه','Enter fullscreen mode':'ورود به تمام‌صفحه','Leave fullscreen mode':'خروج از تمام‌صفحه','Editor menu bar':'منوی ویرایشگر','Insert image via URL':'درج تصویر با نشانی','Insert via URL':'درج با نشانی','Table cell text alignment':'تراز متن سلول','Table Alignment':'تراز جدول','Table layout':'چیدمان جدول','Table type':'نوع جدول'});
  if(fa)Object.assign(fa.dictionary,{MENU_BAR_MENU_EDIT:'ویرایش',MENU_BAR_MENU_VIEW:'نمایش',MENU_BAR_MENU_INSERT:'درج',MENU_BAR_MENU_FORMAT:'قالب‌بندی',MENU_BAR_MENU_TOOLS:'ابزارها',MENU_BAR_MENU_HELP:'راهنما'});
  class UploadAdapter {
    constructor(loader){this.loader=loader;this.cancelled=false;}
    async upload(){const file=await this.loader.file;if(this.cancelled)throw new Error('بارگذاری لغو شد.');return {default:await window.cmsUploadFile(file)};}
    abort(){this.cancelled=true;}
  }
  function uploadPlugin(editor){editor.plugins.get('FileRepository').createUploadAdapter=loader=>new UploadAdapter(loader);}
  const plugins=['Essentials','Paragraph','Heading','Bold','Italic','Underline','Strikethrough','Subscript','Superscript','Alignment','Font','Highlight','Link','AutoLink','List','ListProperties','Indent','IndentBlock','BlockQuote','Code','CodeBlock','HorizontalLine','SpecialCharacters','SpecialCharactersEssentials','Image','ImageInsert','ImageUpload','ImageCaption','ImageStyle','ImageToolbar','ImageResize','ImageTextAlternative','LinkImage','Table','TableToolbar','TableProperties','TableCellProperties','TableCaption','TableColumnResize','MediaEmbed','Autoformat','PasteFromOffice','RemoveFormat','FindAndReplace','SourceEditing','GeneralHtmlSupport','WordCount','Fullscreen'].map(name=>C[name]).filter(Boolean);
  C.ClassicEditor.create(target,{
    licenseKey:form.dataset.licenseKey||'GPL',language:'fa',translations:window.CKEDITOR_TRANSLATIONS ? [window.CKEDITOR_TRANSLATIONS] : [],
    plugins,extraPlugins:[uploadPlugin],menuBar:{isVisible:true},
    toolbar:{items:['undo','redo','|','heading','|','fontFamily','fontSize','fontColor','fontBackgroundColor','|','bold','italic','underline','strikethrough','subscript','superscript','|','alignment','bulletedList','numberedList','outdent','indent','|','link','insertImage','insertTable','mediaEmbed','|','blockQuote','code','codeBlock','horizontalLine','specialCharacters','highlight','removeFormat','|','findAndReplace','sourceEditing','fullscreen'],shouldNotGroupWhenFull:true},
    fontFamily:{options:['default','Estedad','Tahoma','Arial','Georgia','Times New Roman','Courier New'],supportAllValues:true},fontSize:{options:[10,12,14,'default',18,20,24,28,32,36,48],supportAllValues:true},
    heading:{options:[{model:'paragraph',title:'پاراگراف',class:'ck-heading_paragraph'},...[1,2,3,4].map(n=>({model:'heading'+n,view:'h'+(n+1),title:'عنوان '+n,class:'ck-heading_heading'+n}))]},
    list:{properties:{styles:true,startIndex:true,reversed:true}},
    image:{toolbar:['imageTextAlternative','toggleImageCaption','|','imageStyle:inline','imageStyle:wrapText','imageStyle:breakText','|','resizeImage','linkImage']},
    table:{contentToolbar:['tableColumn','tableRow','mergeTableCells','tableProperties','tableCellProperties','toggleTableCaption']},
    link:{defaultProtocol:'https://',addTargetToExternalLinks:true},mediaEmbed:{previewsInData:true},
    htmlSupport:{allow:[{name:/^(div|p|span|figure|figcaption|table|thead|tbody|tfoot|tr|td|th|pre|code|img)$/,classes:true,styles:true,attributes:['dir','colspan','rowspan','start','width','height']}]},
    ui:{viewportOffset:{top:80}}
  }).then(editor=>{
    window.cmsRichEditor=editor;document.getElementById('editor-loading').hidden=true;
    editor.model.document.on('change:data',()=>{target.value=editor.getData();target.dispatchEvent(new Event('input'));window.cmsMarkDirty?.();});
    const counter=document.createElement('div');counter.className='editor-word-count';editor.plugins.get('WordCount').on('update',(_,stats)=>{counter.textContent=stats.words+' واژه · '+stats.characters+' نویسه';});target.parentNode.append(counter);
  }).catch(fail);
})();
