import * as pdfjs from '../../../node_modules/pdfjs-dist/build/pdf.mjs';
import { PDFDocument, StandardFonts, rgb, degrees } from '../../../node_modules/pdf-lib/dist/pdf-lib.esm.js';
import {
  mergePdfDocuments, extractPdfPages, updatePdfMetadata, listPdfFormFields,
  fillPdfForm, optimizePdf, replacePdfPageWithImage, splitPdfIntoFiles
} from './pdf-operations.js';
import { t, setLanguage, getLanguage } from './i18n.js';
import { initScannerEditor, fitImageSize } from './scanner-editor.js';
import { TOOL_CATALOG, TOOL_CATEGORIES, TOOL_STATUS_LABELS } from './tool-catalog.js';
import { renderPdfPagesToImages } from './pdf-image-export.js';
import { createZipArchive } from './zip-archive.js';
import { addPageNumbers, cropPdfPages, createPdfHtmlDocument } from './advanced-pdf-tools.js';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
const $ = id => document.getElementById(id);
const state = { sourceBytes:null, pdf:null, pages:[], current:0, zoom:1, name:'', dark:localStorage.getItem('orvex-theme')==='dark', renderToken:0, viewport:null, pixelRatio:1, drawing:false, activeStroke:null, dirty:false, pendingPlacement:null, ocrReviewBoxes:{} };
let recoveryTimer=null;
const controls = ['saveButton','zoomOut','zoomIn','fitButton','rotateButton','addPageButton','deletePageButton','searchInput','searchButton','duplicatePageButton','moveUpButton','moveDownButton','addTextButton','addMarkButton','highlightButton','rectangleButton','ellipseButton','penButton','lineButton','imageButton','signatureButton','watermarkButton','mergeButton','extractButton','optimizeButton','enhanceButton','metadataButton','formsButton','exportImagesButton','ocrButton'];
const canvas = $('pdfCanvas');
const ctx = canvas.getContext('2d', { alpha:false });
let activeToolCategory='all';

function notify(message){ const toast=$('toast'); toast.textContent=message; toast.classList.add('show'); clearTimeout(notify.timer); notify.timer=setTimeout(()=>toast.classList.remove('show'),3000); }
function setStatus(message){ $('statusMessage').textContent=message; }
function scheduleRecovery(){if(!state.sourceBytes)return;state.dirty=true;clearTimeout(recoveryTimer);recoveryTimer=setTimeout(async()=>{try{const bytes=await buildPdfBytes();await window.orvex.saveRecovery({name:state.name,bytes});setStatus(t('recoverySaved'));}catch(error){console.warn('Local recovery was not saved:',error);}},1200);}
function enableDocumentControls(enabled){ controls.forEach(id=>{const el=$(id);if(el)el.disabled=!enabled;}); }
function updateTitle(){ $('documentTitle').textContent=state.name || 'Your document workspace'; $('pageCount').textContent=state.pages.length; $('pageIndicator').textContent=state.pages.length? `${t('page')} ${state.current+1} ${t('of')} ${state.pages.length}`:'—'; }
function setTheme(){ document.body.classList.toggle('dark',state.dark); localStorage.setItem('orvex-theme',state.dark?'dark':'light'); }
function currentPage(){ return state.pages[state.current]; }
function hexColor(hex){const n=parseInt(hex.replace('#',''),16);return rgb(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255);}
async function makeTextImage(text,size,color,fontFamily='Arial'){
  const scale=3,canvas=document.createElement('canvas'),measure=canvas.getContext('2d');
  measure.font=String(size*scale)+'px '+fontFamily;
  const lines=String(text).split(String.fromCharCode(10));
  const width=Math.min(2400,Math.max(80,Math.ceil(Math.max(...lines.map(line=>measure.measureText(line).width))+24)));
  const height=Math.max(60,Math.ceil(lines.length*size*scale*1.45+18));
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');ctx.font=String(size*scale)+'px '+fontFamily;ctx.fillStyle=color||'#222222';ctx.textBaseline='top';
  const rtl=[...String(text)].some(ch=>{const cp=ch.codePointAt(0);return cp>=0x0590&&cp<=0x08FF;});
  ctx.direction=rtl?'rtl':'ltr';ctx.textAlign=rtl?'right':'left';
  lines.forEach((line,i)=>ctx.fillText(line,rtl?width-12:12,9+i*size*scale*1.45));
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw new Error('Could not render text annotation.');
  return {bytes:new Uint8Array(await blob.arrayBuffer()),width:canvas.width/scale,height:canvas.height/scale};
}
function clamp(n,min,max){return Math.max(min,Math.min(max,n));}

async function openPdf(){
  try{
    setStatus('Opening document…');
    const file=await window.orvex.openPdf();
    if(!file){setStatus(t('ready'));return;}
    await loadBytes(new Uint8Array(file.bytes),file.name);
    setStatus(t('opened'));
  }catch(error){console.error(error);setStatus(t('ready'));notify(error.message||'Could not open this PDF.');}
}
async function loadBytes(bytes,name=state.name){
  const loading=pdfjs.getDocument({data:bytes.slice()});
  const pdf=await loading.promise;
  state.sourceBytes=bytes;state.pdf=pdf;state.name=name;state.dirty=false;$('homeScreen').hidden=true;$('workspace').hidden=false;$('homeButton').hidden=false;$('openButton').hidden=false;$('saveButton').hidden=false;state.pages=Array.from({length:pdf.numPages},(_,i)=>({sourceIndex:i,rotation:0,blank:false,annotations:[],images:[]}));state.current=0;state.zoom=1;
  $('welcome').hidden=true;$('pdfStage').hidden=false;enableDocumentControls(true);$('zoomValue').textContent='100%';updateTitle();await renderCurrent();await renderThumbnails();
}
async function renderCurrent(){
  if(!state.pdf||!state.pages.length)return;
  const token=++state.renderToken;const item=currentPage();
  if(item.blank){const width=612,height=792;canvas.width=width*state.zoom;canvas.height=height*state.zoom;canvas.style.width=`${width*state.zoom}px`;canvas.style.height=`${height*state.zoom}px`;ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);await drawPageAnnotations(item,null,1,state.zoom);$('pageCaption').textContent=`${t('page')} ${state.current+1}`;updateTitle();return;}
  const page=await state.pdf.getPage(item.sourceIndex+1);
  const viewport=page.getViewport({scale:state.zoom,rotation:(page.rotate+item.rotation)%360});
  const ratio=Math.min(window.devicePixelRatio||1,2);state.viewport=viewport;state.pixelRatio=ratio;
  canvas.width=Math.floor(viewport.width*ratio);canvas.height=Math.floor(viewport.height*ratio);canvas.style.width=`${viewport.width}px`;canvas.style.height=`${viewport.height}px`;
  await page.render({canvasContext:ctx,viewport,transform:ratio===1?null:[ratio,0,0,ratio,0,0],background:'#fff'}).promise;
  if(token!==state.renderToken)return;
  await drawPageAnnotations(item,viewport,ratio,state.zoom);
  $('pageCaption').textContent=`${t('page')} ${state.current+1} · ${Math.round(state.zoom*100)}%`;updateTitle();
}

async function drawPageAnnotations(item,viewport,ratio=1,scale=1){
  ctx.save();ctx.setTransform(ratio,0,0,ratio,0,0);ctx.textBaseline='alphabetic';
  const point=(x,y)=>viewport?viewport.convertToViewportPoint(x,y):[x*(canvas.clientWidth/612),canvas.clientHeight-y*(canvas.clientHeight/792)];
  for(const note of item.annotations||[]){
    const [x,y]=point(note.x,note.y);
    if(note.type==='text'){ctx.save();ctx.globalAlpha=note.opacity??1;ctx.fillStyle=note.color||'#222';ctx.font=`${(note.size||16)*scale}px ${note.font||'Arial'}`;ctx.fillText(note.text,x,y);ctx.restore();}
    if(note.type==='stroke'){ctx.strokeStyle=note.color||'#222';ctx.lineWidth=(note.thickness||2)*scale;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();(note.points||[]).forEach((p,i)=>{const [px,py]=point(p.x,p.y);if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);});ctx.stroke();}
    if(note.type==='shape'){
      const [x2,y2]=point(note.x+note.width,note.y+note.height);const left=Math.min(x,x2),top=Math.min(y,y2),w=Math.abs(x2-x),h=Math.abs(y2-y);
      ctx.strokeStyle=note.color;ctx.fillStyle=note.color;ctx.lineWidth=(note.thickness||2)*scale;
      if(note.shape==='highlight'){ctx.globalAlpha=note.opacity??.35;ctx.fillRect(left,top,w,h);ctx.globalAlpha=1;}
      else if(note.shape==='rectangle')ctx.strokeRect(left,top,w,h);
      else if(note.shape==='ellipse'){ctx.beginPath();ctx.ellipse(left+w/2,top+h/2,w/2,h/2,0,0,Math.PI*2);ctx.stroke();}
      else if(note.shape==='line'){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();}
    }
  }
  for(const img of item.images||[]){
    try{const bitmap=await createImageBitmap(new Blob([img.bytes],{type:img.type}));const [x,y]=point(img.x,img.y);const w=img.width*scale,h=w*bitmap.height/bitmap.width;ctx.drawImage(bitmap,x,y-h,w,h);bitmap.close();}
    catch(error){console.warn('Image preview unavailable',error);}
  }
  const reviewBoxes=state.ocrReviewBoxes?.[state.current]||[];
  for(const box of reviewBoxes){
    const [x1,y1]=point(box.x,box.y),[x2,y2]=point(box.x+box.width,box.y+box.height);
    ctx.save();ctx.strokeStyle='#dc2626';ctx.lineWidth=2.5;ctx.setLineDash([5,3]);ctx.strokeRect(Math.min(x1,x2),Math.min(y1,y2),Math.abs(x2-x1),Math.abs(y2-y1));ctx.restore();
  }
  ctx.restore();
}

async function renderThumbnails(){
  const list=$('thumbnailList');list.replaceChildren();
  for(let i=0;i<state.pages.length;i++){
    const item=state.pages[i],button=document.createElement('button');button.className='thumb'+(i===state.current?' active':'');button.type='button';button.setAttribute('aria-label',`${t('page')} ${i+1}`);
    const mini=document.createElement('canvas');
    if(item.blank){mini.width=100;mini.height=130;const c=mini.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,100,130);}
    else{const page=await state.pdf.getPage(item.sourceIndex+1);const vp=page.getViewport({scale:100/page.getViewport({scale:1}).width,rotation:(page.rotate+item.rotation)%360});mini.width=Math.max(1,Math.floor(vp.width));mini.height=Math.max(1,Math.floor(vp.height));await page.render({canvasContext:mini.getContext('2d'),viewport:vp,background:'#fff'}).promise;}
    const label=document.createElement('span');label.textContent=`${t('page')} ${i+1}`;button.append(mini,label);button.addEventListener('click',async()=>{state.current=i;await renderCurrent();await renderThumbnails();renderToolCatalog();});list.append(button);
  }
}
async function buildPdfBytes(){
  if(!state.sourceBytes)throw new Error('Open a PDF first.');
  const source=await PDFDocument.load(state.sourceBytes);const output=await PDFDocument.create();const font=await output.embedFont(StandardFonts.Helvetica);
  for(const item of state.pages){
    let page;
    if(item.blank)page=output.addPage([612,792]);
    else{[page]=await output.copyPages(source,[item.sourceIndex]);output.addPage(page);if(item.rotation)page.setRotation(degrees((page.getRotation().angle+item.rotation)%360));}
    for(const note of item.annotations||[]){
      if(note.type==='text'){const rendered=await makeTextImage(note.text,note.size,note.color,note.font||'Arial');const image=await output.embedPng(rendered.bytes);page.drawImage(image,{x:note.x,y:note.y,width:rendered.width,height:rendered.height,opacity:note.opacity??1});}
      if(note.type==='stroke'){const color=hexColor(note.color);for(let i=1;i<(note.points||[]).length;i++){page.drawLine({start:note.points[i-1],end:note.points[i],color,thickness:note.thickness||2});}}
      if(note.type==='shape'){
        const color=hexColor(note.color),o=note.opacity??.35;
        if(note.shape==='highlight')page.drawRectangle({x:note.x,y:note.y,width:note.width,height:note.height,color,opacity:o});
        if(note.shape==='rectangle')page.drawRectangle({x:note.x,y:note.y,width:note.width,height:note.height,borderColor:color,borderWidth:note.thickness||2,opacity:0});
        if(note.shape==='ellipse')page.drawEllipse({x:note.x+note.width/2,y:note.y+note.height/2,xScale:note.width/2,yScale:note.height/2,borderColor:color,borderWidth:note.thickness||2,opacity:0});
        if(note.shape==='line')page.drawLine({start:{x:note.x,y:note.y},end:{x:note.x+note.width,y:note.y+note.height},color,thickness:note.thickness||2,opacity:o});
      }
    }
    for(const img of item.images||[]){const image=img.type==='image/png'?await output.embedPng(img.bytes):await output.embedJpg(img.bytes);page.drawImage(image,{x:img.x,y:img.y,width:img.width,height:img.width*image.height/image.width});}
  }
  return new Uint8Array(await output.save({useObjectStreams:true}));
}
async function exportPdf(name=state.name){
  if(!state.sourceBytes)return null;
  try{setStatus('Preparing export…');const bytes=await buildPdfBytes();const result=await window.orvex.savePdf({name,bytes});if(!result.canceled){state.dirty=false;setStatus(t('exported'));notify(t('exported'));await window.orvex.clearRecovery();}else setStatus(t('ready'));return result;}
  catch(error){console.error(error);setStatus(t('ready'));notify(error.message||'Export failed.');return null;}
}
async function applyBytes(bytes,name=state.name){await loadBytes(bytes,name);scheduleRecovery();notify(t('edited'));}
async function rotatePage(){const p=currentPage();p.rotation=(p.rotation+90)%360;await renderCurrent();await renderThumbnails();scheduleRecovery();notify(t('rotated'));}
async function addPage(){state.pages.splice(state.current+1,0,{sourceIndex:-1,rotation:0,blank:true,annotations:[],images:[]});state.current++;await renderCurrent();await renderThumbnails();scheduleRecovery();notify(t('added'));}
async function deletePage(){if(state.pages.length<=1){notify('A document must contain at least one page.');return;}state.pages.splice(state.current,1);state.current=Math.min(state.current,state.pages.length-1);await renderCurrent();await renderThumbnails();scheduleRecovery();notify(t('deleted'));}
async function duplicatePage(){const copy=structuredClone(currentPage());state.pages.splice(state.current+1,0,copy);state.current++;await renderCurrent();await renderThumbnails();scheduleRecovery();notify(t('duplicated'));}
async function movePage(delta){const target=state.current+delta;if(target<0||target>=state.pages.length)return;const [item]=state.pages.splice(state.current,1);state.pages.splice(target,0,item);state.current=target;await renderCurrent();await renderThumbnails();scheduleRecovery();}
function zoom(delta){state.zoom=clamp(state.zoom+delta,.35,3);$('zoomValue').textContent=`${Math.round(state.zoom*100)}%`;renderCurrent();}
async function fit(){const p=currentPage();if(!p||p.blank)state.zoom=1;else{const page=await state.pdf.getPage(p.sourceIndex+1);const vp=page.getViewport({scale:1,rotation:(page.rotate+p.rotation)%360});state.zoom=clamp(($('canvasScroll').clientWidth-90)/vp.width,.35,1.8);} $('zoomValue').textContent=`${Math.round(state.zoom*100)}%`;renderCurrent();}
async function searchText(){const query=$('searchInput').value.trim().toLocaleLowerCase();if(!query||!state.pdf)return;for(let offset=0;offset<state.pages.length;offset++){const index=(state.current+offset)%state.pages.length,item=state.pages[index];if(item.blank)continue;const page=await state.pdf.getPage(item.sourceIndex+1);const content=await page.getTextContent();if(content.items.map(x=>x.str).join(' ').toLocaleLowerCase().includes(query)){state.current=index;await renderCurrent();await renderThumbnails();return;}}notify(t('noSearch'));}

function canvasPdfPoint(event){
  const rect=canvas.getBoundingClientRect();const x=event.clientX-rect.left,y=event.clientY-rect.top;
  if(state.viewport)return state.viewport.convertToPdfPoint(x,y);
  return [x/(canvas.clientWidth/612),(canvas.clientHeight-y)/(canvas.clientHeight/792)];
}
function drawStrokePreview(points){
  if(points.length<2)return;ctx.save();ctx.setTransform(state.pixelRatio,0,0,state.pixelRatio,0,0);ctx.strokeStyle='#2563eb';ctx.lineWidth=2;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
  points.forEach((p,i)=>{const v=state.viewport?state.viewport.convertToViewportPoint(p.x,p.y):[p.x*(canvas.clientWidth/612),canvas.clientHeight-p.y*(canvas.clientHeight/792)];if(i===0)ctx.moveTo(v[0],v[1]);else ctx.lineTo(v[0],v[1]);});ctx.stroke();ctx.restore();
}
canvas.addEventListener('pointerdown',event=>{if(!state.drawing||!state.pages.length)return;event.preventDefault();const [x,y]=canvasPdfPoint(event);state.activeStroke={type:'stroke',points:[{x,y}],color:'#2563eb',thickness:2};canvas.setPointerCapture(event.pointerId);});
canvas.addEventListener('pointermove',event=>{if(!state.activeStroke)return;const [x,y]=canvasPdfPoint(event);state.activeStroke.points.push({x,y});drawStrokePreview(state.activeStroke.points);});
function finishStroke(){if(!state.activeStroke)return;const stroke=state.activeStroke;state.activeStroke=null;if(stroke.points.length>1){currentPage().annotations.push(stroke);scheduleRecovery();}renderCurrent();}
canvas.addEventListener('pointerup',finishStroke);canvas.addEventListener('pointercancel',finishStroke);

function askText(label,initial=''){const value=window.prompt(label,initial);return value===null?null:value.trim();}
async function addText(){const text=askText('Text to add to this page:');if(!text)return;const p=currentPage();if(p.blank){p.annotations.push({type:'text',text,x:48,y:48,size:16,color:'#222222'});}else{const page=await state.pdf.getPage(p.sourceIndex+1);const vp=page.getViewport({scale:1});p.annotations.push({type:'text',text,x:48,y:Math.max(48,vp.height-80),size:16,color:'#222222'});}await renderCurrent();scheduleRecovery();notify('Text annotation added. Export to apply it.');}
async function addMark(){const text=askText('Enter mark / grade:');if(!text)return;currentPage().annotations.push({type:'text',text,x:70,y:70,size:26,color:'#c0392b'});await renderCurrent();scheduleRecovery();notify('Mark added. Export to apply it.');}
async function addShape(shape){const p=currentPage();p.annotations.push({type:'shape',shape,x:60,y:60,width:150,height:38,color:shape==='highlight'?'#ffe45c':'#2563eb',opacity:shape==='highlight'?.35:.9,thickness:2});await renderCurrent();scheduleRecovery();notify('Annotation added. Export to apply it.');}
async function insertScannedImage(blob){
  if(!state.sourceBytes){
    const starter=await PDFDocument.create();
    starter.addPage([612,792]);
    await loadBytes(new Uint8Array(await starter.save()),'scanned-document.pdf');
    state.pages[0]={sourceIndex:-1,rotation:0,blank:true,annotations:[],images:[]};
    state.current=0;
    await renderCurrent();await renderThumbnails();
  }
  const bytes=new Uint8Array(await blob.arrayBuffer());
  const bitmap=await createImageBitmap(blob);
  const size=fitImageSize(bitmap.width,bitmap.height,540,720);
  bitmap.close();
  const page={sourceIndex:-1,rotation:0,blank:true,annotations:[],images:[{bytes,type:'image/png',x:(612-size.width)/2,y:(792+size.height)/2,width:size.width}]};
  if(state.pages.length===1&&state.pages[0].blank&&!state.pages[0].images?.length&&!state.pages[0].annotations?.length)state.pages[0]=page;
  else state.pages.splice(state.current+1,0,page);
  state.current=state.pages.indexOf(page);
  await renderCurrent();await renderThumbnails();scheduleRecovery();enableDocumentControls(true);
  $('homeScreen').hidden=true;$('workspace').hidden=false;$('homeButton').hidden=false;$('openButton').hidden=false;$('saveButton').hidden=false;
  notify('Scanned page added. Export to save your PDF.');
}
const scannerEditor=initScannerEditor({onInsert:insertScannedImage,onStatus:notify});
async function addImage(){const file=$('imageInput').files[0];if(!file)return;if(!['image/png','image/jpeg'].includes(file.type)){notify('Choose a PNG or JPEG image.');return;}if(file.size>20*1024*1024){notify('Image must be smaller than 20 MB.');return;}const bytes=new Uint8Array(await file.arrayBuffer());const p=currentPage();const img=await createImageBitmap(file);const width=Math.min(180,img.width);p.images.push({bytes,type:file.type,x:50,y:50,width});img.close();$('imageInput').value='';await renderCurrent();scheduleRecovery();notify('Image queued. Export to embed it.');}
function openDesignDialog(kind){
  if(!state.sourceBytes)return;
  const watermark=kind==='watermark';
  $('designTitle').textContent=watermark?t('customWatermark'):t('customSignature');
  $('designEyebrow').textContent=watermark?'WATERMARK STUDIO':'SIGNATURE STUDIO';
  $('designText').value=watermark?'CONFIDENTIAL':'';
  $('designColor').value=watermark?'#7b8490':'#263d5b';
  $('designSize').value=watermark?'42':'30';
  $('designFont').value=watermark?'Arial':'Segoe Script';
  $('designOpacity').value=watermark?'32':'100';
  $('designX').value=watermark?'90':'70';
  $('designY').value=watermark?'360':'90';
  $('designForm').dataset.kind=kind;
  $('designDialog').showModal();
}
$('designForm').addEventListener('submit',async event=>{
  event.preventDefault();
  if(event.submitter?.value!=='apply'){$('designDialog').close();return;}
  const kind=$('designForm').dataset.kind,text=$('designText').value.trim();
  if(!text)return;
  const note={type:'text',text,x:Number($('designX').value)||0,y:Number($('designY').value)||0,size:clamp(Number($('designSize').value)||28,8,120),color:$('designColor').value,font:$('designFont').value,opacity:clamp(Number($('designOpacity').value)/100,.1,1)};
  if(kind==='watermark'){for(const page of state.pages)page.annotations.push({...note});}
  else currentPage().annotations.push(note);
  $('designDialog').close();
  await renderCurrent();
  scheduleRecovery();
  notify(kind==='watermark'?t('watermarkApplied'):t('signatureApplied'));
});
$('designApply').addEventListener('click',event=>{event.preventDefault();$('designForm').requestSubmit($('designApply'));});
async function addSignature(){openDesignDialog('signature');}
async function addWatermark(){openDesignDialog('watermark');}
$('designPickPosition').addEventListener('click',()=>{
  const kind=$('designForm').dataset.kind,text=$('designText').value.trim();
  if(!text)return;
  state.pendingPlacement={kind,note:{type:'text',text,x:0,y:0,size:clamp(Number($('designSize').value)||28,8,120),color:$('designColor').value,font:$('designFont').value,opacity:clamp(Number($('designOpacity').value)/100,.1,1)}};
  $('designDialog').close();
  notify(t('clickPageToPlace'));
});
canvas.addEventListener('click',async event=>{
  if(!state.pendingPlacement||!state.pages.length)return;
  const [x,y]=canvasPdfPoint(event),pending=state.pendingPlacement;state.pendingPlacement=null;
  const note={...pending.note,x,y};
  if(pending.kind==='watermark'){for(const page of state.pages)page.annotations.push({...note});}
  else currentPage().annotations.push(note);
  await renderCurrent();scheduleRecovery();notify(pending.kind==='watermark'?t('watermarkApplied'):t('signatureApplied'));
});

async function mergePdfs(){
  const files=$('mergeInput').files;if(!files||files.length<2){notify('Choose at least two PDF files.');return;}
  try{const docs=[];for(const file of files){const bytes=new Uint8Array(await file.arrayBuffer());if(String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw new Error(file.name+' is not a PDF.');docs.push(bytes);}const merged=await mergePdfDocuments(docs);await loadBytes(merged,'merged-document.pdf');$('mergeInput').value='';scheduleRecovery();notify('PDF files merged. Export to save the result.');}
  catch(e){notify(e.message||'Could not merge PDFs.');}
}
async function extractPages(){if(!state.pdf)return;const range=askText('Pages to extract (example: 1,3,5-7):');if(!range)return;try{const selected=[];for(const part of range.split(',')){const m=/^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(part);if(!m)throw new Error('Use a range such as 1,3,5-7.');const a=Number(m[1]),b=Number(m[2]||m[1]);if(a<1||b<a||b>state.pages.length)throw new Error('Page range is outside this document.');for(let n=a;n<=b;n++){const p=state.pages[n-1];if(p.blank)throw new Error('Export blank pages separately from the main document.');selected.push(p.sourceIndex);}}const bytes=await extractPdfPages(state.sourceBytes,selected);await window.orvex.savePdf({name:state.name.replace(/\.pdf$/i,'')+'-extracted.pdf',bytes});}catch(e){notify(e.message||'Could not extract pages.');}}
async function enhanceScan(){
  const current=currentPage();if(!current||current.blank){notify('Select a scanned PDF page first.');return;}
  if(!window.confirm('Scan enhancement rasterizes the selected page. Text selection and search on that page will be lost. Continue?'))return;
  const brightnessInput=askText('Brightness adjustment (-100 to 100):','12');if(brightnessInput===null)return;
  const contrastInput=askText('Contrast adjustment (-100 to 100):','24');if(contrastInput===null)return;
  const brightness=Number(brightnessInput),contrast=Number(contrastInput);
  if(!Number.isFinite(brightness)||!Number.isFinite(contrast)||brightness< -100||brightness>100||contrast< -100||contrast>100){notify('Brightness and contrast must be between -100 and 100.');return;}
  try{
    const source=await buildPdfBytes();const pdf=await pdfjs.getDocument({data:source.slice()}).promise;const page=await pdf.getPage(state.current+1);
    const viewport=page.getViewport({scale:2,rotation:0});const scanCanvas=document.createElement('canvas');scanCanvas.width=Math.ceil(viewport.width);scanCanvas.height=Math.ceil(viewport.height);
    const scanCtx=scanCanvas.getContext('2d',{willReadFrequently:true});await page.render({canvasContext:scanCtx,viewport,background:'#fff'}).promise;
    const pixels=scanCtx.getImageData(0,0,scanCanvas.width,scanCanvas.height);const data=pixels.data;const factor=(259*(contrast+255))/(255*(259-contrast));const offset=brightness*2.55;
    for(let i=0;i<data.length;i+=4){data[i]=clamp(factor*(data[i]-128)+128+offset,0,255);data[i+1]=clamp(factor*(data[i+1]-128)+128+offset,0,255);data[i+2]=clamp(factor*(data[i+2]-128)+128+offset,0,255);}
    scanCtx.putImageData(pixels,0,0);const blob=await new Promise(resolve=>scanCanvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('Could not create enhanced page image.');
    const png=new Uint8Array(await blob.arrayBuffer());const updated=await replacePdfPageWithImage(source,state.current,png,'image/png');await applyBytes(updated);notify('Scan enhanced. Searchable text on this page was converted to an image.');
  }catch(error){console.error(error);notify(error.message||'Scan enhancement failed.');}
}
async function optimize(){try{const current=await buildPdfBytes();const bytes=await optimizePdf(current);await applyBytes(bytes);notify('PDF structure optimized. Export to save.');}catch(e){notify(e.message||'Optimization failed.');}}
async function editMetadata(){const title=askText('Document title:',state.name);if(title===null)return;const author=askText('Author (leave blank to clear):','');if(author===null)return;const current=await buildPdfBytes();const bytes=await updatePdfMetadata(current,{title,author});await applyBytes(bytes);notify('Document metadata updated.');}
async function forms(){try{const changed=state.pages.length!==state.pdf.numPages||state.pages.some((p,i)=>p.blank||p.sourceIndex!==i||p.rotation||(p.annotations?.length)||(p.images?.length));if(changed){notify('Export page edits before filling form fields.');return;}const fields=await listPdfFormFields(state.sourceBytes);if(!fields.length){notify('No interactive form fields were found in this PDF.');return;}const summary=fields.map(f=>f.name+' ('+f.type+')').join('\n');const raw=askText('Form fields found:\n'+summary+'\n\nEnter values as JSON (example: {"name":"Ali"}):','{}');if(raw===null)return;const values=JSON.parse(raw);const bytes=await fillPdfForm(state.sourceBytes,values);await applyBytes(bytes);notify('Form fields filled. Export to save.');}catch(e){notify(e.message||'Could not fill form fields.');}}



function ensureOpenDocument(){if(state.pdf)return Promise.resolve(true);return openPdf().then(()=>Boolean(state.pdf));}
async function openImageExport(){
  if(!await ensureOpenDocument())return;
  $('imageExportProgress').textContent=getLanguage()==='ar'?'سيتم إنشاء الصور محلياً. تحفظ الصفحات المتعددة في ملف ZIP واحد.':'Images are rendered locally. Multiple pages are saved in one ZIP file.';
  $('imageExportDialog').showModal();
}
async function performImageExport(){
  const button=$('imageExportStart'),progress=$('imageExportProgress');
  button.disabled=true;
  try{
    const bytes=await buildPdfBytes();
    const scope=$('imageScope').value,format=$('imageFormat').value;
    const files=await renderPdfPagesToImages(bytes,{
      format,scale:Number($('imageScale').value),quality:Number($('imageQuality').value),
      currentPage:scope==='current'?state.current:null
    },info=>{
      progress.textContent=(getLanguage()==='ar'?'تجهيز الصفحة ':'Rendering page ')+info.page+' ('+info.completed+'/'+info.total+')';
    });
    const base=(state.name||'ORVEX-document').replace(/\.pdf$/i,'').replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,80)||'ORVEX-document';
    let result;
    if(files.length===1){
      result=await window.orvex.saveImage({name:base+'-'+files[0].name,mimeType:files[0].mimeType,bytes:files[0].bytes});
    }else{
      const archive=createZipArchive(files);
      result=await window.orvex.saveImageZip({name:base+'-images.zip',bytes:archive});
    }
    if(!result.canceled){$('imageExportDialog').close();notify(getLanguage()==='ar'?'تم تصدير الصور بنجاح.':'Page images exported successfully.');}
  }catch(error){console.error(error);progress.textContent=error.message||'Image export failed.';notify(error.message||'Image export failed.');}
  finally{button.disabled=false;}
}
let ocrScriptPromise=null;
async function loadOcrRuntime(){
  if(window.Tesseract?.createWorker)return window.Tesseract;
  if(!ocrScriptPromise){
    ocrScriptPromise=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';
      script.onload=()=>window.Tesseract?.createWorker?resolve(window.Tesseract):reject(new Error('The OCR runtime did not initialize.'));
      script.onerror=()=>{ocrScriptPromise=null;reject(new Error('Could not download the OCR engine. Connect to the internet and try again.'));};
      document.head.append(script);
    });
  }
  return ocrScriptPromise;
}
function collectLowConfidenceWords(data){
  const found=[],seen=new Set();
  const visit=value=>{
    if(!value||typeof value!=='object')return;
    if(Array.isArray(value)){value.forEach(visit);return;}
    if(typeof value.text==='string'&&Number.isFinite(value.confidence)&&value.text.trim()&&value.bbox){
      const key=value.text+'|'+value.confidence+'|'+JSON.stringify(value.bbox);
      if(!seen.has(key)){seen.add(key);found.push({text:value.text.trim(),confidence:Math.round(value.confidence),bbox:value.bbox});}
      return;
    }
    for(const child of Object.values(value))if(child&&typeof child==='object')visit(child);
  };
  visit(data.blocks||data.words||[]);
  return found.filter(word=>word.confidence<65);
}
async function openOcr(){
  if(!await ensureOpenDocument())return;
  $('ocrText').value='';$('ocrText').dir=$('ocrLanguage').value==='ara'?'rtl':'auto';$('ocrSave').disabled=true;
  $('ocrWarnings').replaceChildren();
  const empty=document.createElement('li');empty.textContent=getLanguage()==='ar'?'لا توجد نتائج بعد.':'No results yet.';$('ocrWarnings').append(empty);
  $('ocrProgress').textContent=getLanguage()==='ar'?'سيتم تنزيل محرك OCR وبيانات اللغة عند البدء فقط. يبقى مستندك على جهازك.':'The OCR engine and language data are downloaded only when you start. Your document stays on this device.';
  $('ocrDialog').showModal();
}
async function runOcr(){
  const runButton=$('ocrRun'),progress=$('ocrProgress'),textArea=$('ocrText'),warnings=$('ocrWarnings');
  runButton.disabled=true;$('ocrSave').disabled=true;textArea.value='';warnings.replaceChildren();
  let worker=null,documentProxy=null;
  try{
    progress.textContent=getLanguage()==='ar'?'تحميل محرك التعرف وبيانات اللغة…':'Loading OCR engine and language data…';
    const Tesseract=await loadOcrRuntime();
    const language=$('ocrLanguage').value;
    worker=await Tesseract.createWorker(language,1,{
      workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/worker.min.js',
      corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0',
      langPath:'https://tessdata.projectnaptha.com/4.0.0',
      cacheMethod:'write',
      logger:message=>{
        if(message.status==='loading tesseract core')progress.textContent=(getLanguage()==='ar'?'تحميل محرك OCR: ':'Loading OCR core: ')+Math.round((message.progress||0)*100)+'%';
        else if(message.status==='loading language traineddata')progress.textContent=(getLanguage()==='ar'?'تحميل بيانات اللغة: ':'Downloading language data: ')+Math.round((message.progress||0)*100)+'%';
        else if(message.status==='recognizing text')progress.textContent=(getLanguage()==='ar'?'التعرف على النص: ':'Recognizing text: ')+Math.round((message.progress||0)*100)+'%';
      }
    });
    const source=await buildPdfBytes();
    documentProxy=await pdfjs.getDocument({data:source.slice()}).promise;
    const indexes=$('ocrScope').value==='current'?[state.current]:Array.from({length:documentProxy.numPages},(_,i)=>i);
    if(indexes.length>100)throw new Error('OCR is limited to 100 pages per batch. Select the current page or split the document.');
    const results=[],uncertain=[],reviewBoxes={};
    for(const index of indexes)delete state.ocrReviewBoxes[index];
    for(let i=0;i<indexes.length;i++){
      const pageNumber=indexes[i]+1,page=await documentProxy.getPage(pageNumber);
      const viewport=page.getViewport({scale:2});
      if(viewport.width*viewport.height>24_000_000)throw new Error('This page is too large for OCR. Reduce the scan resolution first.');
      const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      const context=canvas.getContext('2d',{alpha:false});
      context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
      await page.render({canvasContext:context,viewport,background:'#fff'}).promise;
      progress.textContent=(getLanguage()==='ar'?'التعرف على الصفحة ':'Recognizing page ')+pageNumber+' ('+(i+1)+'/'+indexes.length+')';
      const recognition=await worker.recognize(canvas,{}, {blocks:true});
      results.push(indexes.length>1?'--- '+(getLanguage()==='ar'?'الصفحة ':'Page ')+pageNumber+' ---\n'+recognition.data.text:recognition.data.text);
      const lowWords=collectLowConfidenceWords(recognition.data);
      for(const word of lowWords){
        uncertain.push({page:pageNumber,...word});
        if(word.bbox&&Number.isFinite(word.bbox.x0)&&Number.isFinite(word.bbox.x1)&&Number.isFinite(word.bbox.y0)&&Number.isFinite(word.bbox.y1)){
          const [x,y]=viewport.convertToPdfPoint(word.bbox.x0,word.bbox.y1);
          const [right,top]=viewport.convertToPdfPoint(word.bbox.x1,word.bbox.y0);
          (reviewBoxes[indexes[i]]??=[]).push({x,y,width:right-x,height:top-y});
        }
      }
      canvas.width=1;canvas.height=1;
    }
    textArea.value=results.join('\n\n');textArea.dir=language==='ara'?'rtl':'auto';state.ocrReviewBoxes={...state.ocrReviewBoxes,...reviewBoxes};await renderCurrent();
    if(uncertain.length){
      for(const item of uncertain.slice(0,150)){
        const li=document.createElement('li');
        li.textContent=(getLanguage()==='ar'?'صفحة ':'Page ')+item.page+' · '+item.text+' ('+item.confidence+'%) · '+(getLanguage()==='ar'?'اضغط للتصحيح':'click to correct');
        li.tabIndex=0;li.setAttribute('role','button');
        const correct=()=>{const revised=askText(getLanguage()==='ar'?'اكتب الكلمة الصحيحة:':'Enter the corrected word:',item.text);if(revised===null||!revised)return;textArea.value=textArea.value.replace(item.text,revised);item.text=revised;li.textContent=(getLanguage()==='ar'?'صفحة ':'Page ')+item.page+' · '+item.text+' ('+item.confidence+'%)';};
        li.addEventListener('click',correct);li.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();correct();}});
        warnings.append(li);
      }
      if(uncertain.length>150){const more=document.createElement('li');more.textContent='+'+(uncertain.length-150)+' more';warnings.append(more);}
    }else{
      const li=document.createElement('li');li.textContent=getLanguage()==='ar'?'لم يحدد المحرك كلمات منخفضة الثقة. راجع النص مع ذلك.':'No low-confidence words were flagged. Please still review the text.';warnings.append(li);
    }
    $('ocrSave').disabled=!textArea.value.trim();
    progress.textContent=(getLanguage()==='ar'?'اكتمل التعرف. الكلمات الحمراء تحتاج إلى مراجعة.':'Recognition complete. Review the red low-confidence words before saving.')+' '+(getLanguage()==='ar'?'الصفحات: ':'Pages: ')+indexes.length;
  }catch(error){
    console.error(error);progress.textContent=error.message||'OCR failed.';
    notify(error.message||'OCR failed.');
  }finally{
    if(documentProxy)await documentProxy.destroy().catch(()=>{});
    if(worker)await worker.terminate().catch(()=>{});
    runButton.disabled=false;
  }
}
async function saveOcrText(){
  const text=$('ocrText').value;
  if(!text.trim())return;
  try{
    const result=await window.orvex.saveText({name:state.name||'ORVEX-document.pdf',text});
    if(!result.canceled)notify(getLanguage()==='ar'?'تم حفظ النص المستخرج.':'Recognized text saved.');
  }catch(error){notify(error.message||'Could not save recognized text.');}
}

async function batchOptimize(files){
  if(!files||!files.length){notify('Choose one or more PDF files.');return;}
  if(files.length>100){notify('Batch processing is limited to 100 PDF files.');return;}
  try{
    const entries=[];
    for(let index=0;index<files.length;index++){
      const file=files[index];const bytes=new Uint8Array(await file.arrayBuffer());
      if(String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw new Error(file.name+' is not a valid PDF.');
      const optimized=await optimizePdf(bytes);
      const safeName=(file.name||('document-'+(index+1)+'.pdf')).replace(/[^\p{L}\p{N}._-]+/gu,'-').replace(/^\.+/,'').replace(/\.\.+/g,'.').slice(0,120)||('document-'+(index+1)+'.pdf');
      entries.push({name:String(index+1).padStart(3,'0')+'-'+safeName.replace(/\.pdf$/i,'')+'-optimized.pdf',bytes:optimized});
      setStatus('Optimizing '+(index+1)+'/'+files.length+'…');
    }
    const archive=createZipArchive(entries);
    const result=await window.orvex.saveArchive({name:'ORVEX-batch-optimized.zip',bytes:archive});
    if(!result.canceled)notify('Batch complete: '+entries.length+' optimized PDFs saved in one ZIP archive.');
  }catch(error){notify(error.message||'Batch processing failed.');}
  finally{$('batchInput').value='';setStatus(t('ready'));}
}
async function splitIntoFiles(){
  if(!state.sourceBytes)return;
  try{
    const files=await splitPdfIntoFiles(await buildPdfBytes());
    const archive=createZipArchive(files);
    const base=(state.name||'ORVEX-document').replace(/\.pdf$/i,'');
    const result=await window.orvex.saveArchive({name:base+'-split.zip',bytes:archive});
    if(!result.canceled)notify('Each page was saved as a separate PDF inside the ZIP archive.');
  }catch(error){notify(error.message||'PDF splitting failed.');}
}
async function numberPages(){
  if(!state.sourceBytes)return;
  const startRaw=askText('Starting page number:','1');if(startRaw===null)return;
  const startAt=Number(startRaw);if(!Number.isInteger(startAt)||startAt<0||startAt>999999){notify('Enter a valid starting page number.');return;}
  try{const bytes=await addPageNumbers(await buildPdfBytes(),{startAt});await applyBytes(bytes);notify('Page numbers added. Export to save.');}
  catch(error){notify(error.message||'Could not add page numbers.');}
}
async function cropPages(){
  if(!state.sourceBytes)return;
  const ask=(label,initial)=>{const value=askText(label,initial);return value===null?null:Number(value);};
  const top=ask('Crop top margin (PDF points):','24');if(top===null)return;
  const right=ask('Crop right margin (PDF points):','24');if(right===null)return;
  const bottom=ask('Crop bottom margin (PDF points):','24');if(bottom===null)return;
  const left=ask('Crop left margin (PDF points):','24');if(left===null)return;
  if([top,right,bottom,left].some(value=>!Number.isFinite(value)||value<0)){notify('Crop margins must be non-negative numbers.');return;}
  try{const bytes=await cropPdfPages(await buildPdfBytes(),{top,right,bottom,left});await applyBytes(bytes);notify('Crop applied to all pages. Export to save.');}
  catch(error){notify(error.message||'Could not crop pages.');}
}
async function exportPdfHtml(){
  if(!await ensureOpenDocument())return;
  try{
    const bytes=await buildPdfBytes(),pdf=await pdfjs.getDocument({data:bytes.slice()}).promise,pages=[];
    for(let index=0;index<pdf.numPages;index++){
      const page=await pdf.getPage(index+1),content=await page.getTextContent();
      pages.push(content.items.map(item=>item.str||'').join(' '));
    }
    const html=createPdfHtmlDocument(pages,state.name||'ORVEX PDF export');
    const result=await window.orvex.saveHtml({name:state.name||'ORVEX-document.pdf',text:html});
    if(!result.canceled)notify('Selectable PDF text exported as HTML. Scanned pages need OCR first.');
    await pdf.destroy();
  }catch(error){console.error(error);notify(error.message||'HTML export failed.');}
}

function renderToolCatalog(){
  const grid=$('toolCatalogGrid'),filters=$('toolCatalogFilters'),search=$('toolCatalogSearch');
  if(!grid||!filters||!search)return;
  const ar=getLanguage()==='ar',lang=ar?'ar':'en',query=search.value.trim().toLocaleLowerCase();
  $('toolCatalogTitle').textContent=ar?'استكشف أدوات PDF':'Explore PDF tools';
  $('toolCatalogTitle').nextElementSibling.textContent=ar?'دليل واضح للأدوات المتاحة والميزات المخطط لها.':'A clear directory of available tools and planned capabilities.';
  $('toolCatalogTitle').parentElement.querySelector('.eyebrow').textContent=ar?'صندوق أدوات PDFORA · مكيّف مع ORVEX':'PDFORA TOOLBOX · ADAPTED FOR ORVEX';
  search.placeholder=ar?'ابحث عن أداة…':'Search tools…';
  search.setAttribute('aria-label',ar?'ابحث عن أدوات PDF':'Search PDF tools');
  filters.setAttribute('aria-label',ar?'تصفية الأدوات حسب الفئة':'Filter tools by category');
  filters.replaceChildren();
  for(const category of TOOL_CATEGORIES){
    const button=document.createElement('button');button.type='button';button.className='catalog-filter';
    button.textContent=category[lang];button.setAttribute('aria-pressed',String(activeToolCategory===category.id));
    button.addEventListener('click',()=>{activeToolCategory=category.id;renderToolCatalog();});
    filters.append(button);
  }
  grid.replaceChildren();
  const filtered=TOOL_CATALOG.filter(tool=>{
    const copy=tool[lang];
    const matchesCategory=activeToolCategory==='all'||tool.category===activeToolCategory;
    const matchesSearch=!query||(copy.title+' '+copy.description+' '+tool.en.title+' '+tool.ar.title).toLocaleLowerCase().includes(query);
    return matchesCategory&&matchesSearch;
  });
  $('toolCatalogCount').textContent=ar?filtered.length+' أداة من '+TOOL_CATALOG.length:filtered.length+' of '+TOOL_CATALOG.length+' tools';
  for(const tool of filtered){
    const copy=tool[lang],card=document.createElement('button');card.type='button';card.className='catalog-card';
    card.disabled=tool.status==='planned';card.setAttribute('aria-label',copy.title+' — '+TOOL_STATUS_LABELS[tool.status][lang]);
    const top=document.createElement('span');top.className='catalog-card-top';
    const icon=document.createElement('span');icon.className='catalog-card-icon';icon.textContent=({open:'↗',merge:'▤',split:'⇱',rotate:'⟳',compress:'⌁','pdf-image':'▧','image-pdf':'▣',edit:'✎',protect:'▣',unlock:'⌑',watermark:'◈',word:'W',excel:'X',powerpoint:'P',ocr:'⌕','page-numbers':'№','web-pdf':'◎',crop:'⌗',colors:'◐',reorder:'↕',signature:'✒',print:'▤',email:'✉',cloud:'☁','find-replace':'⌕','page-size':'▤',html:'</>',forms:'☷','secure-share':'◇',mobile:'▯',batch:'▦'})[tool.id]||'•';
    const status=document.createElement('span');status.className='catalog-status '+tool.status;status.textContent=TOOL_STATUS_LABELS[tool.status][lang];
    top.append(icon,status);
    const title=document.createElement('strong');title.textContent=copy.title;
    const description=document.createElement('small');description.textContent=copy.description;
    card.append(top,title,description);
    if(tool.status!=='planned')card.addEventListener('click',()=>runCatalogTool(tool.id));
    grid.append(card);
  }
  if(!filtered.length){const empty=document.createElement('div');empty.className='catalog-empty';empty.textContent=ar?'لا توجد أدوات تطابق البحث.':'No tools match your search.';grid.append(empty);}
}
async function runCatalogTool(id){
  const tool=TOOL_CATALOG.find(item=>item.id===id);if(!tool||tool.status==='planned')return;
  const ar=getLanguage()==='ar';
  const ensureDocument=async()=>{if(state.pdf)return true;await openPdf();return Boolean(state.pdf);};
  switch(tool.action){
    case 'open': await openPdf();break;
    case 'merge': $('mergeInput').click();break;
    case 'extract': if(await ensureDocument())await extractPages();break;
    case 'split': if(await ensureDocument())await splitIntoFiles();break;
    case 'batch': $('batchInput').click();break;
    case 'rotate': if(await ensureDocument())await rotatePage();break;
    case 'optimize': if(await ensureDocument())await optimize();break;
    case 'scan': scannerEditor.open();break;
    case 'export-images': await openImageExport();break;
    case 'ocr': await openOcr();break;
    case 'edit': if(await ensureDocument())notify(ar?'يمكنك استخدام أدوات التعليق والرسم وإدراج الصور في شريط التحرير.':'Use the annotation, drawing and image tools in the editing toolbar.');break;
    case 'watermark': if(await ensureDocument())addWatermark();break;
    case 'reorder': if(await ensureDocument())notify(ar?'استخدم أزرار تحريك الصفحة للأعلى والأسفل في شريط الأدوات.':'Use the Move Up and Move Down controls to reorder pages.');break;
    case 'signature': if(await ensureDocument())addSignature();break;
    case 'search': if(await ensureDocument())$('searchInput').focus();break;
    case 'forms': if(await ensureDocument())await forms();break;
    case 'page-numbers': if(await ensureDocument())await numberPages();break;
    case 'crop': if(await ensureDocument())await cropPages();break;
    case 'html': if(await ensureDocument())await exportPdfHtml();break;
    default: break;
  }
}

$('openButton').addEventListener('click',openPdf);$('welcomeOpen').addEventListener('click',openPdf);
$('homeOpen').addEventListener('click',openPdf);$('homeOpenCard').addEventListener('click',openPdf);$('homeMerge').addEventListener('click',()=>$('mergeInput').click());$('homeMergeCard').addEventListener('click',()=>$('mergeInput').click());$('homeExtractCard').addEventListener('click',async()=>{await openPdf();if(state.pdf)await extractPages();});$('homeScanCard').addEventListener('click',()=>scannerEditor.open());$('scanButton').addEventListener('click',()=>scannerEditor.open());
async function returnHome(){
  if(state.dirty){
    if(window.confirm(t('saveBeforeHome'))){const result=await exportPdf();if(!result||result.canceled)return;}
    else if(!window.confirm(t('discardBeforeHome')))return;
    else await window.orvex.clearRecovery().catch(()=>{});
  }
  state.sourceBytes=null;state.pdf=null;state.pages=[];state.current=0;state.name='';state.dirty=false;clearTimeout(recoveryTimer);enableDocumentControls(false);
  $('workspace').hidden=true;$('homeScreen').hidden=false;$('homeButton').hidden=true;$('openButton').hidden=true;$('saveButton').hidden=true;$('saveButton').disabled=true;$('documentTitle').textContent='ORVEX · PDF Studio';$('pageCount').textContent='0';$('pageIndicator').textContent='—';setStatus(t('ready'));
}
$('homeButton').addEventListener('click',returnHome);
$('toolCatalogSearch').addEventListener('input',renderToolCatalog);
$('exportImagesButton').addEventListener('click',openImageExport);$('ocrButton').addEventListener('click',openOcr);
$('imageExportClose').addEventListener('click',()=>$('imageExportDialog').close());$('imageExportCancel').addEventListener('click',()=>$('imageExportDialog').close());
$('imageExportStart').addEventListener('click',performImageExport);$('imageFormat').addEventListener('change',()=>{$('imageQualityWrap').hidden=$('imageFormat').value!=='jpeg';});
$('ocrLanguage').addEventListener('change',()=>{$('ocrText').dir=$('ocrLanguage').value==='ara'?'rtl':'auto';});$('ocrClose').addEventListener('click',()=>$('ocrDialog').close());$('ocrCancel').addEventListener('click',()=>$('ocrDialog').close());$('ocrRun').addEventListener('click',runOcr);$('ocrSave').addEventListener('click',saveOcrText);
$('saveButton').addEventListener('click',()=>exportPdf());
$('rotateButton').addEventListener('click',rotatePage);$('addPageButton').addEventListener('click',addPage);$('deletePageButton').addEventListener('click',deletePage);$('duplicatePageButton').addEventListener('click',duplicatePage);
$('moveUpButton').addEventListener('click',()=>movePage(-1));$('moveDownButton').addEventListener('click',()=>movePage(1));
$('zoomIn').addEventListener('click',()=>zoom(.1));$('zoomOut').addEventListener('click',()=>zoom(-.1));$('fitButton').addEventListener('click',fit);
$('searchButton').addEventListener('click',searchText);$('searchInput').addEventListener('keydown',e=>{if(e.key==='Enter')searchText();});
$('addTextButton').addEventListener('click',addText);$('addMarkButton').addEventListener('click',addMark);$('highlightButton').addEventListener('click',()=>addShape('highlight'));$('ellipseButton').addEventListener('click',()=>addShape('ellipse'));$('penButton').addEventListener('click',()=>{state.drawing=!state.drawing;canvas.style.cursor=state.drawing?'crosshair':'default';$('penButton').classList.toggle('active',state.drawing);notify(state.drawing?'Freehand pen enabled. Draw on the page.':'Freehand pen disabled.');});$('rectangleButton').addEventListener('click',()=>addShape('rectangle'));$('lineButton').addEventListener('click',()=>addShape('line'));$('imageButton').addEventListener('click',()=>$('imageInput').click());$('imageInput').addEventListener('change',addImage);$('signatureButton').addEventListener('click',addSignature);$('watermarkButton').addEventListener('click',addWatermark);
$('mergeButton').addEventListener('click',()=>$('mergeInput').click());$('mergeInput').addEventListener('change',mergePdfs);$('batchInput').addEventListener('change',event=>batchOptimize(event.target.files));$('extractButton').addEventListener('click',extractPages);$('enhanceButton').addEventListener('click',enhanceScan);$('optimizeButton').addEventListener('click',optimize);$('metadataButton').addEventListener('click',editMetadata);$('formsButton').addEventListener('click',forms);
$('themeButton').addEventListener('click',()=>{state.dark=!state.dark;setTheme();});
$('languageButton').addEventListener('click',()=>{const lang=setLanguage(getLanguage()==='en'?'ar':'en');$('languageButton').textContent=lang==='en'?'عربي':'English';updateTitle();renderThumbnails();renderToolCatalog();});
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='o'){e.preventDefault();openPdf();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();exportPdf();}});
setTheme();setLanguage(getLanguage());renderToolCatalog();$('workspace').hidden=true;$('homeScreen').hidden=false;$('homeButton').hidden=true;$('openButton').hidden=true;$('documentTitle').textContent='ORVEX · PDF Studio';
window.orvex.loadRecovery().then(async recovery=>{
  if(!recovery)return;
  const when=recovery.savedAt?new Date(recovery.savedAt).toLocaleString():'recently';
  if(window.confirm(`ORVEX found a local recovery copy saved ${when}. Restore it?`)){
    try{await loadBytes(new Uint8Array(recovery.bytes),recovery.name);notify('Recovered your last local editing session.');}
    catch(error){console.error(error);notify('The recovery copy could not be opened.');}
  }else{await window.orvex.clearRecovery();}
}).catch(error=>console.warn('Recovery check failed:',error));
$('languageButton').textContent=getLanguage()==='en'?'عربي':'English';enableDocumentControls(false);
let latestReleaseUrl=null;
$('updateLater').addEventListener('click',()=>{$('updateNotice').hidden=true;});
$('updateDownload').addEventListener('click',async()=>{
  if(!latestReleaseUrl)return;
  if(window.orvex.openUpdateUrl)await window.orvex.openUpdateUrl(latestReleaseUrl);
  else window.open(latestReleaseUrl,'_blank','noopener');
});
async function checkForUpdates(installedVersion){
  try{
    const response=await fetch('https://api.github.com/repos/infocc404/orvex/releases/latest',{headers:{Accept:'application/vnd.github+json'}});
    if(!response.ok)return;
    const release=await response.json();
    const latest=String(release.tag_name||'').replace(/^v/i,'');
    const current=String(installedVersion||'0.0.0').replace(/^v/i,'');
    const newer=(a,b)=>{const aa=a.split('.').map(v=>parseInt(v,10)||0),bb=b.split('.').map(v=>parseInt(v,10)||0);for(let i=0;i<Math.max(aa.length,bb.length);i++){if((aa[i]||0)>(bb[i]||0))return true;if((aa[i]||0)<(bb[i]||0))return false;}return false;};
    if(!latest||!newer(latest,current)||!release.html_url)return;
    $('updateNoticeText').textContent=t('updateDescription')+' ('+current+' → '+latest+')';
    latestReleaseUrl=release.html_url;
    $('updateNotice').hidden=false;
  }catch(error){console.info('ORVEX update check skipped:',error);}
}
window.orvex.getAppInfo().then(info=>{
  document.title=`ORVEX ${info.version} — PDF Workspace`;
  checkForUpdates(info.version);
}).catch(()=>{});

