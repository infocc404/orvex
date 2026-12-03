import * as pdfjs from '../../../node_modules/pdfjs-dist/build/pdf.mjs';
import { PDFDocument, StandardFonts, rgb, degrees } from '../../../node_modules/pdf-lib/dist/pdf-lib.esm.js';
import { t, setLanguage, getLanguage } from './i18n.js';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;

const $ = (id) => document.getElementById(id);
const state = { sourceBytes:null, pdf:null, pages:[], current:0, zoom:1, name:'', dark:localStorage.getItem('orvex-theme')==='dark', renderToken:0 };
const controls = ['saveButton','zoomOut','zoomIn','fitButton','rotateButton','addPageButton','deletePageButton','searchInput','searchButton'];
const canvas = $('pdfCanvas');
const ctx = canvas.getContext('2d', { alpha:false });

function notify(message){ const toast=$('toast'); toast.textContent=message; toast.classList.add('show'); clearTimeout(notify.timer); notify.timer=setTimeout(()=>toast.classList.remove('show'),2400); }
function setStatus(message){ $('statusMessage').textContent=message; }
function enableDocumentControls(enabled){ controls.forEach(id=>$(id).disabled=!enabled); }
function updateTitle(){ $('documentTitle').textContent=state.name || 'Your document workspace'; $('pageCount').textContent=state.pages.length; $('pageIndicator').textContent=state.pages.length?`${t('page')} ${state.current+1} ${t('of')} ${state.pages.length}`:'—'; }
function setTheme(){ document.body.classList.toggle('dark',state.dark); localStorage.setItem('orvex-theme',state.dark?'dark':'light'); }

async function openPdf(){
  try{
    setStatus('Opening document…');
    const file=await window.orvex.openPdf();
    if(!file){setStatus(t('ready'));return;}
    const bytes=new Uint8Array(file.bytes);
    const loading=pdfjs.getDocument({data:bytes.slice()});
    const pdf=await loading.promise;
    state.sourceBytes=bytes; state.pdf=pdf; state.name=file.name; state.pages=Array.from({length:pdf.numPages},(_,i)=>({sourceIndex:i,rotation:0,blank:false,annotations:[]})); state.current=0; state.zoom=1;
    $('welcome').hidden=true; $('pdfStage').hidden=false; enableDocumentControls(true); updateTitle(); await renderCurrent(); await renderThumbnails(); setStatus(t('opened'));
  }catch(error){console.error(error);setStatus(t('ready'));notify(error.message||'Could not open this PDF.');}
}

async function renderCurrent(){
  if(!state.pdf || !state.pages.length)return;
  const token=++state.renderToken; const pageData=state.pages[state.current];
  if(pageData.blank){const width=612,height=792;canvas.width=width*state.zoom;canvas.height=height*state.zoom;canvas.style.width=`${width*state.zoom}px`;canvas.style.height=`${height*state.zoom}px`;ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);$('pageCaption').textContent=`${t('page')} ${state.current+1}`;updateTitle();return;}
  const page=await state.pdf.getPage(pageData.sourceIndex+1);
  const rotation=(page.rotate+pageData.rotation)%360;
  const viewport=page.getViewport({scale:state.zoom,rotation});
  const ratio=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.floor(viewport.width*ratio);canvas.height=Math.floor(viewport.height*ratio);canvas.style.width=`${viewport.width}px`;canvas.style.height=`${viewport.height}px`;
  const render=page.render({canvasContext:ctx,viewport,transform:ratio===1?null:[ratio,0,0,ratio,0,0],background:'#fff'});
  await render.promise;if(token!==state.renderToken)return;
  $('pageCaption').textContent=`${t('page')} ${state.current+1} · ${Math.round(state.zoom*100)}%`;updateTitle();
}

async function renderThumbnails(){
  const list=$('thumbnailList');list.replaceChildren();
  for(let i=0;i<state.pages.length;i++){
    const item=state.pages[i],button=document.createElement('button');button.className='thumb'+(i===state.current?' active':'');button.type='button';button.setAttribute('aria-label',`${t('page')} ${i+1}`);
    const mini=document.createElement('canvas');
    if(item.blank){mini.width=100;mini.height=130;const c=mini.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,100,130);}else{
      const page=await state.pdf.getPage(item.sourceIndex+1);const vp=page.getViewport({scale:100/page.getViewport({scale:1}).width,rotation:(page.rotate+item.rotation)%360});mini.width=Math.max(1,Math.floor(vp.width));mini.height=Math.max(1,Math.floor(vp.height));await page.render({canvasContext:mini.getContext('2d'),viewport:vp,background:'#fff'}).promise;
    }
    const label=document.createElement('span');label.textContent=`${t('page')} ${i+1}`;button.append(mini,label);button.addEventListener('click',async()=>{state.current=i;await renderCurrent();await renderThumbnails();});list.append(button);
  }
}

async function exportPdf(){
  if(!state.sourceBytes)return;
  try{
    setStatus('Preparing export…');
    const source=await PDFDocument.load(state.sourceBytes,{ignoreEncryption:false});
    const output=await PDFDocument.create();
    for(const item of state.pages){
      let page;
      if(item.blank){page=output.addPage([612,792]);}
      else { [page]=await output.copyPages(source,[item.sourceIndex]);output.addPage(page);if(item.rotation)page.setRotation(degrees((page.getRotation().angle+item.rotation)%360)); }
      for(const note of item.annotations){const font=await output.embedFont(StandardFonts.Helvetica);page.drawText(note.text,{x:note.x,y:note.y,size:note.size,font,color:rgb(0.12,0.12,0.12)});}
    }
    const bytes=await output.save({useObjectStreams:true});
    const result=await window.orvex.savePdf({name:state.name,bytes:new Uint8Array(bytes)});
    if(!result.canceled){setStatus(t('exported'));notify(t('exported'));}else setStatus(t('ready'));
  }catch(error){console.error(error);setStatus(t('ready'));notify(error.message||'Export failed.');}
}

async function rotatePage(){if(!state.pages.length)return;const p=state.pages[state.current];p.rotation=(p.rotation+90)%360;await renderCurrent();await renderThumbnails();notify(t('rotated'));}
async function addPage(){if(!state.pages.length)return;state.pages.splice(state.current+1,0,{sourceIndex:-1,rotation:0,blank:true,annotations:[]});state.current++;await renderCurrent();await renderThumbnails();notify(t('added'));}
async function deletePage(){if(state.pages.length<=1){notify('A document must contain at least one page.');return;}state.pages.splice(state.current,1);state.current=Math.min(state.current,state.pages.length-1);await renderCurrent();await renderThumbnails();notify(t('deleted'));}
function zoom(delta){state.zoom=Math.max(.35,Math.min(2.5,state.zoom+delta));$('zoomValue').textContent=`${Math.round(state.zoom*100)}%`;renderCurrent();}
async function fit(){const p=state.pages[state.current];if(!p||p.blank){state.zoom=1;}else{const page=await state.pdf.getPage(p.sourceIndex+1);const viewport=page.getViewport({scale:1,rotation:(page.rotate+p.rotation)%360});const available=$('canvasScroll').clientWidth-90;state.zoom=Math.min(1.6,available/viewport.width);} $('zoomValue').textContent=`${Math.round(state.zoom*100)}%`;renderCurrent();}

async function searchText(){const query=$('searchInput').value.trim().toLocaleLowerCase();if(!query||!state.pdf)return;for(let offset=0;offset<state.pages.length;offset++){const index=(state.current+offset)%state.pages.length,item=state.pages[index];if(item.blank)continue;const page=await state.pdf.getPage(item.sourceIndex+1);const content=await page.getTextContent();const text=content.items.map(x=>x.str).join(' ').toLocaleLowerCase();if(text.includes(query)){state.current=index;await renderCurrent();await renderThumbnails();return;}}notify(t('noSearch'));}

$('openButton').addEventListener('click',openPdf);$('welcomeOpen').addEventListener('click',openPdf);$('saveButton').addEventListener('click',exportPdf);$('rotateButton').addEventListener('click',rotatePage);$('addPageButton').addEventListener('click',addPage);$('deletePageButton').addEventListener('click',deletePage);$('zoomIn').addEventListener('click',()=>zoom(.1));$('zoomOut').addEventListener('click',()=>zoom(-.1));$('fitButton').addEventListener('click',fit);$('searchButton').addEventListener('click',searchText);$('searchInput').addEventListener('keydown',e=>{if(e.key==='Enter')searchText();});$('themeButton').addEventListener('click',()=>{state.dark=!state.dark;setTheme();});$('languageButton').addEventListener('click',()=>{const lang=setLanguage(getLanguage()==='en'?'ar':'en');$('languageButton').textContent=lang==='en'?'عربي':'English';updateTitle();renderThumbnails();});
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='o'){e.preventDefault();openPdf();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();exportPdf();}});

setTheme();setLanguage(getLanguage());$('languageButton').textContent=getLanguage()==='en'?'عربي':'English';enableDocumentControls(false);window.orvex.getAppInfo().then(info=>{document.title=`ORVEX ${info.version} — PDF Workspace`;}).catch(()=>{});
