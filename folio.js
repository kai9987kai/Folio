'use strict';
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
// Original labels, pixel dimensions and non-visible search descriptions.
const originals = [
  [15,'portfolio',1025,1535,'A seated figure in a suit covered with colourful confetti'],
  [12,'journal',1152,1536,'Close-up of a cluster of mushrooms at the base of a tree'],
  [14,'references',1024,1535,'A silver propeller aircraft seen from above, with tiny ground crew'],
  [16,'portfolio',1024,1536,'Red onion slices spelling “not crying” on a wooden chopping board'],
  [17,'references',512,512,'A silver 1932 coin with a profile portrait'],
  [13,'journal',1152,1536,'Ivy and mushrooms around a tree beside a path'],
  [11,'journal',1152,1536,'A cluster of mushrooms beneath green ivy leaves, seen close up']
].map(([id,group,width,height,alt]) => ({
  id,group,width,height,alt,label:'Photo '+id,src:'photos/'+id+(id===17?'.webp':'.jpg')
}));
const catalogue = [...originals,...stockPhotos.map(p=>({...p,src:'photos/'+p.id+'.webp'}))];
const photos = [15,12,18,19,14,20,11,21,16,22,23,17,24,25,13,26,27,28,29].map(id=>catalogue.find(p=>p.id===id));
const byId = id => photos.find(p=>p.id===id);
const views = {library:'Photo library', portfolio:'Portfolio', references:'Reference board', journal:'Field journal'};
const selection = new Set([12,11]);
const sourceNames={all:'All photos',original:'Originals',stock:'Stock photos',local:'My imports'};
let view='library',layout='grid',order='gallery',source='all',matchId=null;
const gallery=$('#gallery'),query=$('#query'),picks=$('#picks'),viewer=$('#viewer');
const sortOptions=$('#sort-options'), filterOptions=$('#filter-options');
const onlyFav=$('#only-fav'),onlySelected=$('#only-selected');
const escapeText = text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const photoImage=(p,decorative=false)=>'<img src="'+p.src+'" alt="'+(decorative?'':escapeText(p.alt))+'" width="'+p.width+'" height="'+p.height+'" draggable="false">';
const setPressed=(el,value)=>el.setAttribute('aria-pressed',String(value));
const isSource=p=>p.local?'local':p.stock?'stock':'original';
let noticeTimer;
function tell(message){
  const el=viewer.open?$('#viewer-note'):$('#toast');
  clearTimeout(noticeTimer);
  $('#toast').hidden=$('#viewer-note').hidden=true;
  el.textContent=message;el.hidden=false;
  noticeTimer=setTimeout(()=>{el.hidden=true},3800);
}
let hearts=new Set();
try{hearts=new Set(JSON.parse(localStorage.getItem('folio.hearts.v2')||'[]').filter(Number.isSafeInteger))}catch{}
function saveHearts(){
  try{localStorage.setItem('folio.hearts.v2',JSON.stringify([...hearts]))}
  catch{tell('Favourites are available for this visit only.')}
}
function favourite(id){
  if(hearts.has(id))hearts.delete(id);else hearts.add(id);
  saveHearts();
  const btn=gallery.querySelector('[data-id="'+id+'"] .favourite');
  if(btn)setPressed(btn,hearts.has(id));
  if(viewer.open)setPressed($('#star-preview'),hearts.has(id));
  else if(onlyFav.checked)render();
}
function filtered(){
  const words=query.value.trim().toLowerCase().split(/\s+/);
  const items=photos.filter(p=>{
    if(view!=='library' && p.group!==view)return false;
    if(source!=='all' && isSource(p)!==source)return false;
    if((onlyFav.checked&&!hearts.has(p.id)) || (onlySelected.checked&&!selection.has(p.id)))return false;
    const terms=[p.label,p.alt,views[p.group],sourceNames[isSource(p)],p.id===14?'plane airplane aeroplane illustration blueprint':'',p.group==='journal'?'nature outdoors':'',[11,12,13].includes(p.id)?'fungi fungus':''].join(' ').toLowerCase();
    return words.every(w=>terms.includes(w));
  });
  if(matchId!==null){
    const key=analysisCache.get(matchId);
    const score=p=>p.id===matchId?-1:key&&analysisCache.has(p.id)?FolioColour.distance(key,analysisCache.get(p.id)):Infinity;
    items.sort((a,b)=>score(a)-score(b));
  }else if(order==='asc'||order==='desc')items.sort((a,b)=>a.label.localeCompare(b.label,'en',{numeric:true})*(order==='asc'?1:-1));
  else if(order==='selected')items.sort((a,b)=>Number(selection.has(b.id))-Number(selection.has(a.id)));
  return items;
}
function render(){
  const items=filtered();
  $('#title').textContent=views[view];
  document.title=views[view]+' · Folio';
  $('#total').textContent=items.length+' photo'+(items.length===1?'':'s');
  $('#empty').hidden=items.length!==0;
  $('#empty h2').textContent=onlyFav.checked&&!hearts.size?'No favourites yet':onlySelected.checked&&!selection.size?'No photos selected':source==='local'&&!photos.some(p=>p.local)?'No imports yet':'No matching photos';
  const filters=[];
  if(source!=='all')filters.push([sourceNames[source],'source']);
  if(onlyFav.checked)filters.push(['Favourites','fav']);
  if(onlySelected.checked)filters.push(['Selected','selected']);
  $('#filter-count').hidden=!filters.length;
  $('#filter-count').textContent=filters.length;
  $('#active-filters').hidden=!filters.length;
  $('#active-filters').innerHTML=filters.map(([title,key])=>'<button data-clear="'+key+'" aria-label="Remove '+title+' filter">'+title+icon('close')+'</button>').join('');
  for(const btn of $$('[data-source]'))setPressed(btn,btn.dataset.source===source);
  $('#reset-search').textContent=filters.length?'Clear filters':'Clear search';
  $('#match-info').hidden=matchId===null;
  if(matchId!==null){
    $('#match-title').textContent='Similar to '+byId(matchId).label;
    $('#match-img').innerHTML=photoImage(byId(matchId),true);
  }
  gallery.hidden=items.length===0;
  $('.clear-query').hidden=!query.value;
  $('kbd').hidden=!!query.value;
  gallery.classList.toggle('rows',layout==='list');
  gallery.classList.toggle('mosaic',layout==='grid' && items.length>=7 && items[0].id===15 && order==='gallery' && matchId===null);
  for(const button of $$('nav button')){
    if(button.dataset.view===view)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  setPressed($('#grid'),layout==='grid');
  setPressed($('#list'),layout==='list');
  gallery.classList.toggle('few',layout==='grid' && items.length>0 && items.length<4);
  gallery.style.setProperty('--items',items.length);
  gallery.innerHTML=items.map(p=>{
    const name=escapeText(p.label);
    return '<li class="card" data-id="'+p.id+'">'+
      '<button class="tile" aria-label="'+name+'" aria-pressed="'+selection.has(p.id)+'" aria-describedby="alt-'+p.id+'">'+
        '<span class="photo">'+photoImage(p)+'<span class="check">'+icon('check')+'</span></span>'+
        '<span class="caption"><span class="label" title="'+name+'">'+name+'</span><span class="detail">'+p.width+' × '+p.height+'</span></span>'+
      '</button><span id="alt-'+p.id+'" hidden>'+escapeText(p.alt)+'</span>'+
      '<button class="favourite" aria-label="Favourite '+name+'" title="Favourite '+name+'" aria-pressed="'+hearts.has(p.id)+'">'+icon('heart')+'</button>'+
      '<button class="preview" aria-label="Preview '+name+'" title="Preview '+name+'">'+icon('expand')+'</button></li>';
  }).join('');
}
function syncSelection(){
  for(const item of $$('.card'))setPressed(item.querySelector('.tile'),selection.has(+item.dataset.id));
  const amount=selection.size;
  $('#count').textContent=amount+' photo'+(amount===1?'':'s')+' selected';
  $('#clear').hidden=$('#sheet').hidden=!amount;
  $('#compare').disabled=amount<2;
  picks.innerHTML=Array.from(selection,byId).map(p=>
    '<button class="thumb" data-id="'+p.id+'" aria-label="Remove '+escapeText(p.label)+' from selection" title="Remove '+escapeText(p.label)+'">'+
      photoImage(p,true)+'<span class="remove">'+icon('close')+'</span></button>'
  ).join('');
  picks.scrollLeft=picks.scrollWidth;
  if((order==='selected'||onlySelected.checked)&&!viewer.open){
    const id=document.activeElement.closest('.card')?.dataset.id;
    render();
    if(id)gallery.querySelector('[data-id="'+id+'"] .tile')?.focus({preventScroll:true});
  }
}
function toggle(id){
  if(selection.has(id))selection.delete(id);
  else selection.add(id);
  syncSelection();
}
gallery.addEventListener('click',event=>{
  const target=event.target.closest('button');
  if(!target)return;
  const id=+target.closest('li').dataset.id;
  if(target.classList.contains('preview'))openViewer([id],target);
  else if(target.classList.contains('favourite'))favourite(id);
  else toggle(id);
});
picks.addEventListener('click',event=>{
  const thumb=event.target.closest('.thumb');
  if(!thumb)return;
  const index=[...picks.children].indexOf(thumb);
  toggle(+thumb.dataset.id);
  (picks.children[Math.min(index,selection.size-1)]||$('.tile')||query).focus({preventScroll:true});
});
$('#clear').onclick=()=>{selection.clear();syncSelection();($('.tile')||query).focus()};
$('#compare').onclick=()=>{if(selection.size>=2)openViewer([...selection],$('#compare'))};
function resetFilters(){source='all';onlyFav.checked=onlySelected.checked=false}
function home(){
  matchId=null;view='library';query.value='';resetFilters();render();
  window.scrollTo(0,0);
}
$('.brand').onclick=e=>{e.preventDefault();setOrder('gallery');home()};
for(const button of $$('nav button')){
  button.onclick=()=>{
    view=button.dataset.view;query.value='';matchId=null;resetFilters();render();
  };
}
for(const name of ['grid','list'])$('#'+name).onclick=()=>{layout=name;render()};
query.oninput=render;
function clearQuery(){query.value='';render();query.focus()}
$('.clear-query').onclick=clearQuery;
$('#reset-search').onclick=()=>{resetFilters();clearQuery()};
$('#active-filters').onclick=e=>{
  const key=e.target.closest('button')?.dataset.clear;
  if(key==='source')source='all';
  if(key==='fav')onlyFav.checked=false;
  if(key==='selected')onlySelected.checked=false;
  render();
};
for(const btn of $$('#sort-options button,[data-source]'))btn.insertAdjacentHTML('beforeend',icon('check'));
function showSort(open,focus=false){
  $('#sort').setAttribute('aria-expanded',String(open));sortOptions.hidden=!open;
  if(focus)(open?sortOptions.querySelector('[aria-pressed=true]'):$('#sort')).focus();
}
function showFilter(open,focus=false){
  $('#filter').setAttribute('aria-expanded',String(open));filterOptions.hidden=!open;
  if(focus)(open?filterOptions.querySelector('[aria-pressed=true]'):$('#filter')).focus();
}
$('#filter').onclick=()=>showFilter(filterOptions.hidden,true);
$('#filter-done').onclick=()=>showFilter(false,true);
$('#reset-filters').onclick=()=>{resetFilters();render()};
for(const btn of $$('[data-source]'))btn.onclick=()=>{source=btn.dataset.source;render()};
onlyFav.onchange=onlySelected.onchange=render;
$('#sort').onclick=()=>showSort(sortOptions.hidden,true);
function setOrder(next){
  order=next;matchId=null;
  for(const option of sortOptions.children)setPressed(option,option.dataset.order===order);
  $('#sort').title='Sort by '+sortOptions.querySelector('[aria-pressed=true]').textContent;
}
sortOptions.onclick=e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  setOrder(btn.dataset.order);showSort(false,true);render();
};
sortOptions.onkeydown=e=>{
  const i=[...sortOptions.children].indexOf(document.activeElement);
  if(['ArrowDown','ArrowUp'].includes(e.key)){
    e.preventDefault();
    sortOptions.children[(i+(e.key==='ArrowDown'?1:-1)+sortOptions.children.length)%sortOptions.children.length].focus();
  }
};
for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
  if(!sortOptions.hidden&&!e.target.closest('.sort'))showSort(false);
  if(!filterOptions.hidden&&!e.target.closest('.filter'))showFilter(false);
});
document.addEventListener('keydown',e=>{
  if(viewer.open||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key==='Escape'&&!sortOptions.hidden)showSort(false,true);
  if(e.key==='Escape'&&!filterOptions.hidden)showFilter(false,true);
  if(e.key==='/'&&document.activeElement!==query){e.preventDefault();query.focus();query.select()}
});
// The comparison keeps one magnification and one normalised centre across images.
let comparing = [], active = 0, oneAtATime=false, returnTarget=null, zoom=1, x=0, y=0, drag=null;
const canvases=$('#canvases'), switches=$('#switches');
const fitBounds = n => Math.max(-1,Math.min(n,1));
function paintZoom(){
  const enlarged=zoom>1;
  canvases.classList.toggle('magnified',enlarged);
  canvases.style.setProperty('--zoom',zoom);
  for(const frame of $$('.canvas')){
    const img=frame.querySelector('img');
    const w=frame.clientWidth, h=frame.clientHeight;
    const fit=Math.min(w/img.getAttribute('width'), h/img.getAttribute('height'));
    const dx=Math.max(0,(fit*img.getAttribute('width')*zoom-w)/2);
    const dy=Math.max(0,(fit*img.getAttribute('height')*zoom-h)/2);
    frame.style.setProperty('--tx',x*dx+'px');
    frame.style.setProperty('--ty',y*dy+'px');
    frame.tabIndex=enlarged?0:-1;
    frame.dataset.dx=dx;frame.dataset.dy=dy;
  }
  $('#zoom').value=Math.round(zoom*100)+'%';
  $('#minus').disabled=!enlarged;
  $('#plus').disabled=zoom>=5;
  $('#fit').disabled=!enlarged;
}
function changeZoom(amount){
  zoom=Math.max(1,Math.min(5,zoom+amount));
  if(zoom===1) x=y=0;
  paintZoom();
}
function updatePreviewAction(){
  const isSelected=selection.has(comparing[0]);
  $('#toggle-preview').innerHTML = (isSelected?icon('check'):'')+(isSelected?'Deselect':'Select');
  setPressed($('#toggle-preview'),isSelected);
}
let wiping=false, detailEvent=0;
const analysisCache=new Map();
async function inspectPhoto(p){
  if(!analysisCache.has(p.id)){
    const img=new Image();
    img.src=p.src;
    await img.decode();
    analysisCache.set(p.id,FolioColour.analyse(img));
  }
  return analysisCache.get(p.id);
}
async function previewDetails(p){
  const current=++detailEvent;
  $('#dimensions').textContent=p.width+' × '+p.height+' px'+(p.local?' · On this device':'');
  $('#credit').hidden=!p.stock;
  $('#credit').href=p.source||'#';
  $('#forget').hidden=!p.local;
  $('#forget').textContent='Remove import';
  $('#star-preview').hidden=false;
  setPressed($('#star-preview'),hearts.has(p.id));
  $('#swatches').replaceChildren();
  $('#hex').textContent='';
  $('#match').disabled=true;
  $('#match').innerHTML=icon('match')+'Find similar';
  try{
    const data=await inspectPhoto(p);
    if(current!==detailEvent)return;
    $('#swatches').innerHTML=data.palette.map(hex=>'<button style="--chip:'+hex+'" aria-label="Copy '+hex+'" title="Copy '+hex+'" data-hex="'+hex+'"></button>').join('');
    $('#hex').textContent=data.palette[0].toUpperCase();
    $('#match').disabled=false;
  }catch{if(current===detailEvent)tell('The colour palette could not be read.')}
}
$('#star-preview').onclick=()=>favourite(comparing[0]);
$('#swatches').onclick=async e=>{
  const hex=e.target.closest('button')?.dataset.hex?.toUpperCase();
  if(!hex)return;
  $('#hex').textContent=hex;
  try{await navigator.clipboard.writeText(hex);tell(hex+' copied')}
  catch{
    const range=document.createRange();range.selectNodeContents($('#hex'));
    const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
    tell('Colour selected. Use Copy to keep the code.');
  }
};
$('#match').onclick=async()=>{
  const current=detailEvent,id=comparing[0];
  $('#match').disabled=true;$('#match').textContent='Matching…';
  let missed=0;
  const queue=[...photos];
  async function analyseNext(){
    while(current===detailEvent && queue.length){
      try{await inspectPhoto(queue.shift())}catch{missed++}
    }
  }
  await Promise.all([analyseNext(),analyseNext()]);
  if(current!==detailEvent||!viewer.open)return;
  returnTarget=null;viewer.close();
  view='library';query.value='';resetFilters();matchId=id;render();
  window.scrollTo(0,0);$('#end-match').focus({preventScroll:true});
  if(missed)tell('Some photos could not be analysed and appear last.');
};
$('#end-match').onclick=()=>{matchId=null;render();$('.tile')?.focus({preventScroll:true})};
function fitSlider(){
  if(!wiping||!viewer.open)return;
  const aspect=Math.max(...comparing.map(id=>byId(id).width/byId(id).height));
  $('#reveal').style.maxWidth=Math.max(260,$('#reveal').clientHeight*aspect)+'px';
}
function updateSplit(){
  const ratio=$('#split').value;
  $('#reveal').style.setProperty('--position',ratio+'%');
  $('#split').setAttribute('aria-valuetext',ratio+'% '+byId(comparing[0]).label+', '+(100-ratio)+'% '+byId(comparing[1]).label);
}
$('#split').oninput=updateSplit;
function showFrames(){
  const many=comparing.length>1,single=oneAtATime||!many;
  canvases.hidden=wiping;
  $('#reveal').hidden=!wiping;
  $('.zoom-controls').hidden=wiping;
  canvases.classList.toggle('single',single);
  const n=comparing.length;
  const columns=n<=3?n:Math.min(4,Math.ceil(n/2));
  canvases.classList.toggle('large-set',n>8);
  canvases.style.setProperty('--cols',columns);
  canvases.style.setProperty('--rows',Math.ceil(n/columns));
  setPressed($('#alone'),oneAtATime);
  setPressed($('#together'),!oneAtATime&&!wiping);
  setPressed($('#wipe'),wiping);
  for(const frame of canvases.children)frame.hidden=single&&+frame.dataset.id!==comparing[active];
  switches.hidden=!many||!oneAtATime;
  for(const btn of switches.children)setPressed(btn,+btn.dataset.index===active);
  paintZoom();fitSlider();
}
function openViewer(ids,from){
  comparing=ids;active=0;returnTarget=from;zoom=1;x=y=0;drag=null;wiping=false;
  const many=ids.length>1;
  oneAtATime=many&&matchMedia('(max-width:700px)').matches;
  $('#viewer-title').textContent=many?'Compare photos':byId(ids[0]).label;
  $('#viewer-title').title=$('#viewer-title').textContent;
  $('#mode').hidden=!many;
  $('#wipe').hidden=ids.length!==2;
  $('#toggle-preview').hidden=$('#inspect').hidden=$('#star-preview').hidden=many;
  $('#viewer-note').hidden=true;
  if(!many)updatePreviewAction();
  canvases.innerHTML=ids.map(id=>{
    const p=byId(id),label=escapeText(p.label);
    return '<figure data-id="'+id+'"><div class="canvas" role="group" aria-label="'+label+'">'+photoImage(p)+'</div>'+
      (many?'<figcaption title="'+label+'">'+label+'</figcaption>':'')+'</figure>';
  }).join('');
  switches.innerHTML=ids.map((id,i)=>{
    const p=byId(id);
    return '<button data-index="'+i+'">'+photoImage(p,true)+'<span>'+escapeText(p.label)+'</span></button>';
  }).join('');
  if(ids.length===2){
    const [left,right]=ids.map(byId);
    $('#layers').innerHTML=photoImage(right)+photoImage(left);
    $('#before').textContent=left.label;$('#after').textContent=right.label;
    $('#split').value=50;updateSplit();
  }
  viewer.showModal();
  showFrames();viewer.scrollTop=0;canvases.scrollTop=0;switches.scrollLeft=0;
  if(!many)previewDetails(byId(ids[0]));
}
$('#toggle-preview').onclick=()=>{toggle(comparing[0]);updatePreviewAction()};
$('#close-viewer').onclick=()=>viewer.close();
viewer.onclose=()=>{
  detailEvent++;drag=null;
  $('#layers').replaceChildren();canvases.replaceChildren();switches.replaceChildren();
  if(order==='selected'||onlyFav.checked||onlySelected.checked){
    const origin=returnTarget?.closest('li')?.dataset.id;
    render();
    if(origin)returnTarget=gallery.querySelector('[data-id="'+origin+'"] .preview')||$('#filter');
  }
  returnTarget?.focus({preventScroll:true});
};
$('#together').onclick=()=>{oneAtATime=wiping=false;showFrames()};
$('#alone').onclick=()=>{oneAtATime=true;wiping=false;showFrames()};
$('#wipe').onclick=()=>{oneAtATime=false;wiping=true;showFrames();$('#split').focus({preventScroll:true})};
switches.onclick=e=>{
  const btn=e.target.closest('button');
  if(btn){active=+btn.dataset.index;showFrames()}
};
$('#plus').onclick=()=>changeZoom(.5);
$('#minus').onclick=()=>changeZoom(-.5);
$('#fit').onclick=()=>changeZoom(-5);
canvases.onpointerdown=e=>{
  const frame=e.target.closest('.canvas');
  if(zoom===1 || !frame || !e.isPrimary || e.button!==0)return;
  frame.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,frame,startX:e.clientX,startY:e.clientY,x,y};
};
canvases.onpointermove=e=>{
  if(!drag || e.pointerId!==drag.id)return;
  const {dx,dy}=drag.frame.dataset;
  x= +dx ? fitBounds(drag.x+(e.clientX-drag.startX)/dx):x;
  y= +dy ? fitBounds(drag.y+(e.clientY-drag.startY)/dy):y;
  paintZoom();
};
canvases.onlostpointercapture=canvases.onpointerup=canvases.onpointercancel=()=>{drag=null};
viewer.onkeydown=e=>{
  if(wiping || e.metaKey || e.ctrlKey || e.altKey)return;
  if(e.key==='+' || e.key==='=')changeZoom(.5);
  if(e.key==='-')changeZoom(-.5);
  if(e.key==='0')changeZoom(-5);
  if(!e.key.startsWith('Arrow'))return;
  if(zoom>1 && e.target.closest('.canvas')){
    x=fitBounds(x+(e.key==='ArrowLeft'?.2:e.key==='ArrowRight'?-.2:0));
    y=fitBounds(y+(e.key==='ArrowUp'?.2:e.key==='ArrowDown'?-.2:0));
    e.preventDefault();paintZoom();
  }else if(oneAtATime && ['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();
    active=(active+comparing.length+(e.key==='ArrowLeft'?-1:1))%comparing.length;
    showFrames();
    switches.children[active].focus();
  }
};
window.addEventListener('resize',()=>{if(viewer.open){paintZoom();fitSlider()}});
// Imports never leave the document's origin. Keep temporary photos if durable storage is unavailable.
let db=null;
function openDB(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('folio-local-photos',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('photos',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=request.onblocked=()=>reject(request.error);
  });
}
function storage(op,arg){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('photos',op==='getAll'?'readonly':'readwrite');
    const table=tx.objectStore('photos');
    const req=op==='getAll'?table.getAll():table[op](arg);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=tx.onerror=()=>reject(tx.error);
  });
}
const localPhoto=row=>({id:row.id,label:row.label,alt:row.label,width:row.width,height:row.height,local:true,group:row.group,src:URL.createObjectURL(row.blob)});
let ready=(async()=>{
  try{
    db=await openDB();
    const all=await storage('getAll');
    const rows=all.filter(p=>Number.isSafeInteger(p.id)&&p.id>100&&typeof p.label==='string'&&p.blob instanceof Blob&&p.width>0&&p.height>0);
    if(rows.length){photos.push(...rows.reverse().map(localPhoto));render()}
  }catch{db=null}
})();
const input=$('#files');
$('#import').onclick=()=>input.click();
input.onchange=()=>{const files=Array.from(input.files);input.value='';addFiles(files)};
let importing=false;
async function addFiles(files){
  if(importing||!files.length)return;
  importing=true;$('#import').disabled=true;
  const group=view;
  const added=[];let temporary=0;
  await ready;
  for(const file of files){
    if(!['image/jpeg','image/png','image/webp','image/avif','image/gif'].includes(file.type)||file.size>40*1024*1024)continue;
    const url=URL.createObjectURL(file);
    try{
      const img=new Image();img.src=url;await img.decode();
      let id=Date.now()*1000+Math.floor(Math.random()*1000);
      while(byId(id))id++;
      const row={id,label:file.name,blob:file,group,width:img.naturalWidth,height:img.naturalHeight};
      const p=localPhoto(row);
      if(db){try{await storage('add',row)}catch{temporary++;p.temporary=true}}
      else{temporary++;p.temporary=true}
      photos.push(p);added.push(p);
    }catch{}finally{URL.revokeObjectURL(url)}
  }
  importing=false;$('#import').disabled=false;
  if(!added.length){tell('Choose JPEG, PNG, WebP, AVIF or GIF files up to 40 MB each.');return}
  setOrder('gallery');home();source='local';render();
  tell(added.length+' added on this device.'+(temporary?' '+temporary+' available only until the page closes.':'')+
    (files.length!==added.length?' Skipped '+(files.length-added.length)+' unsupported or large files.':''));
}
function hasFiles(e){return Array.from(e.dataTransfer?.types||[]).includes('Files')}
window.addEventListener('dragover',e=>{
  if(!hasFiles(e))return;
  e.preventDefault();
  if(!viewer.open&&!importing)$('#drop').hidden=false;
});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#drop').hidden=true});
window.addEventListener('drop',e=>{
  if(!hasFiles(e))return;
  e.preventDefault();$('#drop').hidden=true;
  if(!viewer.open)addFiles([...e.dataTransfer.files]);
});
$('#forget').onclick=async()=>{
  const p=byId(comparing[0]);
  if(!p?.local)return;
  if($('#forget').textContent==='Remove import'){
    $('#forget').textContent='Confirm removal';
    tell('Remove this copy from Folio? Your original file stays on your device.');return;
  }
  try{
    if(!p.temporary)await storage('delete',p.id);
    selection.delete(p.id);hearts.delete(p.id);saveHearts();analysisCache.delete(p.id);
    if(matchId===p.id)matchId=null;
    photos.splice(photos.indexOf(p),1);
    returnTarget=$('#import');viewer.close();
    URL.revokeObjectURL(p.src);
    render();syncSelection();tell('Local copy removed.');
  }catch{tell('The local copy could not be removed.')}
};
$('#sheet').onclick=async()=>{
  const button=$('#sheet'),items=[...selection].map(byId);
  if(!items.length)return;
  if(items.length>40){tell('Select up to 40 photos for one contact sheet.');return}
  button.disabled=true;button.setAttribute('aria-busy','true');
  tell('Preparing your contact sheet…');
  try{
    const blob=await makeFolioSheet(items);
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);
    link.download='Folio-'+items.length+'-photos.png';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    tell('Your PNG contact sheet is ready.');
  }catch{tell('Could not create the contact sheet. Try a smaller selection.')}
  finally{button.disabled=false;button.removeAttribute('aria-busy')}
};
render();syncSelection();
