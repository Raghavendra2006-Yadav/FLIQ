let P,sel=null,page=0,tab='Templates',category='All',query='',guides=true,pan=false,zoom=0,sw=0,sh=0,historyBack=[],historyNext=[],snapshot='',drag,mode,db,saveTimer,ready=false,redraw,uploads=[],busy=false
const board=$('#board'),scrollBox=$('#scroll'),stage=$('#stage'),panel=$('#panel'),space=$('#space'),get=()=>P.layers.find(o=>o.id===sel),can=()=>document.createElement('canvas')
const num=i=>String(i+1).padStart(2,'0'), panelOpen=()=>!document.body.classList.contains('closed')
const openDB=()=>new Promise((yes,no)=>{let q=indexedDB.open('fliq-studio',1);q.onupgradeneeded=()=>q.result.createObjectStore('files');q.onsuccess=()=>yes(q.result);q.onerror=no})
function data(action,id,val){return new Promise((yes,no)=>{let tx=db.transaction('files',action=='get'?'readonly':'readwrite'),s=tx.objectStore('files'),q=action=='get'?s.get(id):action=='put'?s.put(val,id):s.delete(id);tx.oncomplete=()=>yes(q.result);tx.onabort=()=>no(tx.error)})}
function status(ok){$('#saved').innerHTML=icon(ok?'cloud':'help');$('#saved').title=ok?'Saved in this browser':'Local save unavailable. Use Download project.'}
async function save(){try{rememberRevision();previousVersion=structuredClone(P);await data('put','current',{P,uploads});status(true)}catch{status(false)}}
function commit(rebuild=false,side=false){
let v=JSON.stringify(P)
if(v!=snapshot){if(snapshot){historyBack.push(snapshot);}snapshot=v;historyNext=[];save();sendEdit()}
refresh(rebuild,side)
}
function undo(forward=false){
let stack=forward?historyNext:historyBack;if(!stack.length)return
;(forward?historyBack:historyNext).push(snapshot);snapshot=stack.pop();P=JSON.parse(snapshot);sel=null;zoom=0;save();sendEdit();if(tab=='Edit')tab='Templates';refresh(true,true)
}
function refresh(rebuild=false,side=false){
page=clamp(page,0,P.n-1)
$('#title').textContent=P.name;$('#undo').disabled=!historyBack.length;$('#redo').disabled=!historyNext.length
$('#ratio').innerHTML=icon('portrait')+ratios[P.ratio]+icon('down');$('#slides').innerHTML=icon('slides')+P.n+' slide'+(P.n>1?'s':'')+icon('down')
if(rebuild)build();else paint()
quick();if(side&&panelOpen())sidePanel()
}
function build(){
board.innerHTML=Array.from({length:P.n},(_,j)=>'<canvas data-index="'+j+'"></canvas><div class="page" style="width:'+100/P.n+'%;left:'+100*j/P.n+'%"><span>'+num(j)+'</span>'+btn('page:'+j,'','more','','Slide '+(j+1)+' options')+'</div>'+(guides&&j?'<div class="line" style="left:'+100*j/P.n+'%"></div>':'')).join('')+'<div id="selection" hidden>'+[[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>'<div class="handle" data-x="'+x+'" data-y="'+y+'" style="left:'+100*x+'%;top:'+100*y+'%;cursor:'+(x==y?'nwse':'nesw')+'-resize"></div>').join('')+'</div>'
layout()
}
function layout(keep=false){
if(!P||!$('#selection'))return
let W=stage.clientWidth,Y=stage.clientHeight,pad=mobile()?17:Math.min(54,W*.05),u=mobile()&&W<550?1:3
let fit=Math.min((W-2*pad)/Math.min(u,P.n),(Y-52)*1000/H(P)),old=sw
sw=Math.max(38,Math.round(zoom?zoom*10.8:fit));sh=sw*H(P)/1000
let w=sw*P.n,left=Math.max(pad,(W-w)/2),top=Math.max(37,(Y-sh)/2+10)
Object.assign(space.style,{width:(w+left*2)+'px',height:(sh+top+14)+'px'})
Object.assign(board.style,{left:left+'px',top:top+'px',width:w+'px',height:sh+'px'})
$('#percent').textContent=Math.round(sw/10.8)+'%'
if(!keep||old!=sw){scrollBox.scrollLeft=left+(page+.5)*sw-W/2;scrollBox.scrollTop=top+sh/2-Y/2}
paint()
}
function paint(){cancelAnimationFrame(redraw);redraw=requestAnimationFrame(()=>{
let size=Math.round(clamp(sw*(devicePixelRatio||1)*1.35,320,P.n>10?650:1250))
$$('#board canvas').forEach((c,i)=>render(c,P,i,size));selection()
})}
function selection(){
let el=$('#selection'),o=get();if(!el)return
el.hidden=!o||pan;if(el.hidden)return
let g=geom(o,P),s=sw/1000
Object.assign(el.style,{left:(g.x-g.w/2)*s+'px',top:(g.y-g.h/2)*s+'px',width:g.w*s+'px',height:g.h*s+'px',transform:'rotate('+o.angle+'deg)'})
}
function quick(){
let o=get()
$('#quick').innerHTML=o?(o.locked?btn('lock','Unlock','unlock'):((o.kind=='photo'?btn('replace','Replace','photos')+sep:'')+(o.kind==='photo'&&!isClip(o.src)?btn('effects','AI','','aiButton','Effects studio'):'')+btn('Edit',o.kind=='photo'?'Adjust':'Edit',o.kind=='photo'?'adjust':'edit')+sep+btn('copy','','copy','','Duplicate')+btn('delete','','trash','','Delete')))+btn('clear','','close','','Deselect'):btn('fill','Add photos','photos')+sep+btn('quickLayout','Layout','templates')+sep+btn('addPage','Add slide','plus')
$$('.toolgroup button').forEach((b,j)=>b.classList.toggle('active',!!j==pan));stage.classList.toggle('panning',pan)
}
function tplList(){templateList()}
function sidePanel(){
if(tab=='Edit'&&!get())tab='Templates'
let o=get(),t=tab=='Edit'?'Edit '+o.kind:tab
$$('nav button').forEach(b=>b.classList.toggle('active',panelOpen()&&b.dataset.act==tab))
$('#panelhead').innerHTML='<span>'+esc(t)+'</span>'+btn('collapse','',mobile()?'close':'collapse','','Close panel')
panel.scrollTop=0
if(tab=='Templates'){
panel.innerHTML='<div class="search">'+icon('search')+'<input type="search" placeholder="Search templates" aria-label="Search templates" value="'+esc(query)+'"></div><div class="chips">'+['All','Saved','Travel','Film','Minimal','Grid','Wedding','Party','Memories','Scrapbook','Food','Fashion',...editionCategories].map(c=>btn('cat:'+c,c,'','chip'+(category==c?' active':''))).join('')+'</div><div class="row fill proRow">'+btn('concept','AI templates','','soft')+btn('myLayouts','My layouts','','outline')+'</div>'+btn('exchange','Community templates','upload','wide soft')+'<div class="grid" id="tplList"></div>'
$('.search input').oninput=e=>{query=e.target.value;limit=18;tplList()}
$('.chips').onwheel=e=>{if(e.deltaY){e.preventDefault();e.currentTarget.scrollLeft+=e.deltaY}}
$('.chip.active')?.scrollIntoView({block:'nearest',inline:'nearest'});tplList()
}else if(tab=='Photos'){
panel.innerHTML=btn('fill','Upload photos','upload','primary wide')+btn('autoNew','Auto layout','templates','soft wide')+btn('memories','AI stories & picks','photos','wide outline')+'<div class="row fill proRow">'+btn('faceAll','Face crop all','','soft')+btn('enhanceSet','Enhance all','','soft')+'</div>'+btn('currentOrder','Rearrange project photos','shuffle','wide soft')+btn('addClip','Add video layer','video','outline wide')+'<p>Pick up to 100 photos. Drag the ⠿ handle onto a frame to fill it. Tap a photo below to '+(o?.kind=='photo'?'replace the selection.':'add a layer.')+'</p>'+btn('addPhoto','Add as new layer','plus','outline wide')+'<h3>Your photos</h3><div id="mine" class="grid"></div><h3>Sample photos</h3><div id="samples" class="grid"></div>'
if(!uploads.length)$('#mine').innerHTML='<span class="hint" style="grid-column:span 2">Your photos stay in this browser.</span>'
for(let id of [...uploads,...Array.from({length:15},(_,i)=>i)]){if(!media[id])continue;let b=document.createElement('button');b.className='card mini';b.dataset.act='place:'+id;b.title='Use photo';let im=new Image();im.src=thumb(id);im.draggable=false;b.append(im);enablePhotoDrop(b,id);$(typeof id=='number'?'#samples':'#mine').append(b)}
}else if(tab=='Text'){
panel.innerHTML=btn('newText:0','Add text','plus','primary wide')+btn('importFont','Import font','upload','wide soft')+btn('memoryLabel','Date label','text','wide soft')+'<h3>Text styles</h3><div class="stack">'+['Your headline','New Chapter','Dear diary','In the moment','WEEKEND','Classic Serif','A POSTCARD','Simplicity'].map((s,i)=>'<button class="wide soft" style="font: 26px '+fonts[i]+';padding:16px 0" data-act="newText:'+i+'">'+s+'</button>').join('')+'</div>'
}else if(tab=='Elements'){
panel.innerHTML=btn('inkPad','Draw a sticker','edit','wide primary')+'<h3>Stickers & shapes</h3><div class="stickers">'+['Heart','Star','Stamp','Sun','Arrow','Tape','Wave','Circle','Ring','Frame','Square','Film'].map((a,i)=>btn('shape:'+a,['♡','★','✉','☼','⤵','▰','≋','●','○','□','■','▥'][i],'','',a)).join('')+'</div>'+overlayPanel()+stickerSection()
}else if(tab=='Background'){
panel.innerHTML='<p>Canvas color shows through gaps between layers.</p>'+btn('backgroundPick','Photo background','photos','wide primary')+btn('brandKit','Brand kit','edit','wide soft')+gradientPanel()+colorUI(P.bg,'bg')+'<h3>Photo layouts</h3>'+btn('quickGrid','Add another grid','plus','wide soft')+btn('customGrid','Custom grid','templates','soft wide gridButton')+btn('blank','Start blank','plus','outline wide')+'<div class="stack" style="margin-top:10px">'+[10,11,15,9,17].map(i=>btn('template:'+i,covers[i][0],'templates','wide soft')).join('')+'</div>'
}else if(tab=='Layers'){
panel.innerHTML='<p>Choose a layer to edit it. The front layer is first.</p>'+[...P.layers].reverse().map((a,i)=>'<div class="item '+(sel===a.id?'active':'')+'"><button data-act="layer:'+a.id+'">'+(a.kind=='photo'?'<img alt="" src="'+thumb(a.src)+'">':icon(a.kind=='text'?'text':'elements'))+'<span>'+esc(a.text||a.role||a.shape||'Photo '+(P.layers.length-i))+'</span></button>'+btn('visibility:'+a.id,'',a.hidden?'plus':'eye','',a.hidden?'Show':'Hide')+btn('lock:'+a.id,'',a.locked?'lock':'unlock','',a.locked?'Unlock':'Lock')+'</div>').join('')
if(!P.layers.length)panel.innerHTML='<p>Add a photo or text to create a layer.</p>'
}else editPanel(o)
}
const thumbs={}
function thumb(id){if(!media[id])return '';if(!thumbs[id]){let c=can(),im=media[id];c.width=280;c.height=clamp(280*im.height/im.width,60,450);c.getContext('2d').drawImage(im,0,0,c.width,c.height);thumbs[id]=c.toDataURL('image/jpeg',.84)}return thumbs[id]}
function colorUI(color,prop='color'){return '<div class="row"><span class="hint">Custom color</span><input type="color" data-prop="'+prop+'" value="'+color+'"></div><div class="swatches">'+['#ffffff','#151516','#fff8e8','#e7ddd0','#f3b5c2','#f6573f','#ff8a4e','#f9d060','#cedba1','#39765c','#a5deec','#2258ac','#b59bdc','#7d4741'].map(c=>'<button title="'+c+'" data-act="color:'+c+'" style="background:'+c+'"></button>').join('')+'</div>'}
function range(o,key,name,min=0,max=100){return '<label>'+name+'<output>'+Math.round(o[key])+'</output><input type="range" data-prop="'+key+'" min="'+min+'" max="'+max+'" value="'+o[key]+'"></label>'}
function editPanel(o){
if(o.locked){panel.innerHTML=btn('lock','Unlock layer','unlock','wide soft');return}
let s=''
if(o.kind=='photo'){
s=(isClip(o.src)?clipTools(o):btn('effects','Effects studio','adjust','primary wide')+'<div class="row fill proRow">'+btn('sepAI','AI split','','soft')+btn('typeAI','Text behind','','soft')+'</div>'+proPhotoTools(o)+btn('smartCrop','AI · Center person','photos','wide soft')+btn('replace','Replace photo','photos','wide'))+'<h3>Crop</h3>'+range(o,'zoom','Zoom',100,500)+range(o,'px','Left / right',-100,100)+range(o,'py','Up / down',-100,100)+'<div class="row fill">'+btn('flip','Mirror','','soft')+btn('pano','Panorama','','soft')+'</div><h3>Filters</h3><div class="grid" style="grid-template-columns:repeat(3,1fr)">'+Object.keys(looks).map(k=>'<button class="card '+(k==o.look?'active':'')+'" data-act="look:'+k+'"><img style="aspect-ratio:1;filter:'+looks[k]+'" src="'+thumb(o.src)+'">'+k+'</button>').join('')+'</div><h3>Light & color</h3>'+range(o,'light','Brightness',20,180)+range(o,'sat','Saturation',0,200)+range(o,'contrast','Contrast',20,180)+btn('resetPhoto','Reset edits','','wide soft')+'<h3>Frame</h3><select data-prop="mask" aria-label="Frame shape">'+options(['Rectangle','Oval','Arch','Heart','Diamond'],o.mask||0)+'</select><div class="row fill">'+btn('polaroid',o.polaroid?'Remove print':'Instant print','','soft')+btn('torn',o.torn?'Clean edge':'Tear edges','','soft')+'</div>'+range(o,'radius','Corners',0,500)+range(o,'border','Border',0,100)
}else if(o.kind=='text'){
s='<div class="stack"><textarea data-prop="text" maxlength="500" placeholder="Type a caption">'+esc(o.text)+'</textarea><select data-prop="font">'+options(fontNames,o.font)+'</select><div class="row fill">'+btn('bold',o.bold?'Regular':'Bold','','soft')+btn('shadow',o.shadow?'No shadow':'Shadow','','soft')+'</div></div>'+'<div class="row fill">'+btn('textOutline','Outline','','soft')+btn('label','Highlight','','soft')+'</div>'+range(o,'h','Text size',18,1100)+colorUI(o.color)
}else s=o.shape==='Overlay'?'<h3>'+esc(o.role||'Overlay')+'</h3>':colorUI(o.color)
s+=positionTools()+'<label>Blend mode<select data-prop="blend">'+options(['Normal','Multiply','Screen','Overlay','Soft light','Lighten','Darken','Difference'],o.blend||0)+'</select></label><h3>Transform</h3>'+range(o,'angle','Rotation',-180,180)+range(o,'alpha','Opacity')+range(o,'w','Width',35,Math.max(1500,o.w,P.n*1000))+(o.kind=='text'?'':range(o,'h','Height',35,1900))+'<div class="row fill">'+btn('back','Backward','','soft')+btn('front','Forward','','soft')+'</div><div class="row fill">'+btn('lock','','lock','soft')+btn('copy','','copy','soft')+btn('delete','','trash','soft')+'</div>'
panel.innerHTML=s
}
function openTab(t){tab=t;document.body.classList.remove('closed');sidePanel();layout(true)}
function collapse(){document.body.classList.add('closed');$$('nav button').forEach(b=>b.classList.remove('active'));layout(true)}
function clear(){stopMotion();sel=null;if(tab=='Edit'){tab='Templates';if(mobile())collapse();sidePanel()}if(tab=='Layers')sidePanel();quick();selection()}
panel.oninput=e=>{
let k=e.target.dataset.prop;if(!k)return
let v=['color','text','bg','tone'].includes(k)?e.target.value:Number(e.target.value),o=['bg','tone','direction'].includes(k)?P:get();if(!o)return
o[k]=v;if(k==='bg')delete P.tone;if(e.target.type=='range')e.target.previousElementSibling.textContent=v
paint()
}
panel.onchange=e=>{
 const k=e.target.dataset.prop,o=get();
 if(!k)return
 if(o&&isClip(o.src)&&['trim','end','speed'].includes(k)){
  stopMotion();o.end=Math.max((o.trim||0)+1,o.end||Math.round(media[o.src].duration*10));
  e.target.value=o[k];e.target.previousElementSibling.textContent=o[k];
  media[o.src].addEventListener('seeked',()=>paint(),{once:true});media[o.src].currentTime=clipStart(o)
 }
 commit()
}

function hit(x,y,frames=false){
for(let o of [...P.layers].reverse()){
if(o.hidden||o.locked||(frames&&o.kind!=="photo"))continue
let g=geom(o,P),dx=x-g.x,dy=y-g.y
if(Math.abs(dx*Math.cos(g.r)+dy*Math.sin(g.r))<=g.w/2&&Math.abs(dy*Math.cos(g.r)-dx*Math.sin(g.r))<=g.h/2)return o
}}
function pos(e){let r=board.getBoundingClientRect();return [(e.clientX-r.left)*1000/sw,(e.clientY-r.top)*1000/sw]}
function focusPage(j){page=clamp(j,0,P.n-1);scrollBox.scrollTo({left:board.offsetLeft+(page+.5)*sw-stage.clientWidth/2,behavior:'smooth'})}
let lastTap=0,lastSel
stage.onpointerdown=e=>{
if(e.pointerType==='touch'&&drag?.o?.kind==='photo'&&!drag.o.locked&&!drag.pinch&&!pan&&drag.pointer!==e.pointerId){
 const a=drag.last||[drag.startX,drag.startY],b=[e.clientX,e.clientY]
 drag.pinch={id:e.pointerId,a,b,dist:Math.max(8,Math.hypot(a[0]-b[0],a[1]-b[1])),zoom:drag.o.zoom}
 drag.pan=false;drag.moved=true;sel=drag.o.id;quick();selection();stage.setPointerCapture(e.pointerId);return
}
if(e.target.closest('.page')||!ready||drag||e.button>1)return
let [x,y]=pos(e),handle=e.target.closest('.handle'),o=handle?get():hit(x,y)
if(x>=0&&x<1000*P.n)page=Math.floor(x/1000)
let isPan=pan||e.button==1||(!handle&&(!o||e.pointerType=='touch'&&o.id!==sel)&&sw*P.n>stage.clientWidth&&e.pointerType=='touch')
if(!board.contains(e.target)&&!isPan){clear();return}
if(!isPan&&!o){clear();return}
if(!isPan){sel=o.id;quick();selection();if(tab=='Edit'||tab=='Layers')sidePanel()}
drag={pointer:e.pointerId,startX:e.clientX,startY:e.clientY,handle,pan:isPan,o,base:{...o},sx:scrollBox.scrollLeft,sy:scrollBox.scrollTop}
stage.setPointerCapture(e.pointerId)
}
stage.onpointermove=e=>{
if(!drag){if(!pan&&e.target.tagName=='CANVAS'){let a=hit(...pos(e));e.target.style.cursor=a?(a.id==sel?'move':'pointer'):'default'}return}
if(drag.pinch){
 const t=drag.pinch
 if(e.pointerId===t.id)t.b=[e.clientX,e.clientY]
 else if(e.pointerId===drag.pointer)t.a=[e.clientX,e.clientY]
 else return
 drag.o.zoom=clamp(Math.round(t.zoom*Math.hypot(t.a[0]-t.b[0],t.a[1]-t.b[1])/t.dist),100,500)
 paint();return
}
if(e.pointerId!==drag.pointer)return
drag.last=[e.clientX,e.clientY]
let d=drag,dx=e.clientX-d.startX,dy=e.clientY-d.startY
if(!d.moved&&Math.hypot(dx,dy)<4)return
d.moved=true
if(d.pan){scrollBox.scrollLeft=d.sx-dx;scrollBox.scrollTop=d.sy-dy;return}
let o=d.o,b=d.base;dx*=1000/sw;dy*=1000/sw
if(d.handle){
let g=geom(b,P),u=+d.handle.dataset.x*2-1,v=+d.handle.dataset.y*2-1
let factor=clamp(1+2*((dx*Math.cos(g.r)+dy*Math.sin(g.r))*u*g.w+(dy*Math.cos(g.r)-dx*Math.sin(g.r))*v*g.h)/(g.w*g.w+g.h*g.h),40/Math.min(b.w,b.h),Math.min(4500/b.h,22000/b.w))
o.w=b.w*factor;o.h=b.h*factor
if(o.kind!='text'){o.x=b.x+(b.w-o.w)/2;o.y=b.y+(b.h-o.h)/2}
}else{
let tx=o.kind=='text'?0:o.w/2,ty=o.kind=='text'?0:o.h/2
let x=b.x+tx+dx,y=b.y+ty+dy*1250/H(P),snap=5*1000/sw
$$('.snapMark').forEach(el=>el.remove());if(guides&&!e.altKey)[x,y]=snapToLayers(o,x,y,snap)
o.x=clamp(x,0,P.n*1000)-tx;o.y=clamp(y,0,1250)-ty
}
paint()
}
function endDrag(e){
if(!drag||drag.pointer!=e.pointerId&&drag.pinch?.id!=e.pointerId)return
let d=drag;drag=null;$$('.snapMark').forEach(el=>el.remove())
if(d.moved){if(!d.pan)commit(false,tab=='Edit');return}
if(!d.o||pan){if(!pan)clear();return}
sel=d.o.id;quick();selection()
let now=performance.now()
if(lastSel==sel&&now-lastTap<420){if(d.o.kind=='photo')pick('replace');else openTab('Edit');lastTap=0}
else{lastTap=now;lastSel=sel;if(!mobile()||panelOpen()&&tab=='Edit')openTab('Edit')}
}
scrollBox.addEventListener('scroll',()=>{if(sw*P.n>stage.clientWidth)page=clamp(Math.floor((scrollBox.scrollLeft+stage.clientWidth/2-board.offsetLeft)/sw),0,P.n-1)})
stage.onpointerup=endDrag;stage.onpointercancel=endDrag
function setZoom(v){zoom=v?clamp(v,4,200):0;layout()}
stage.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();setZoom(sw/10.8*(e.deltaY>0?.85:1.15))}else if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&scrollBox.scrollWidth>stage.clientWidth&&scrollBox.scrollHeight<=stage.clientHeight){e.preventDefault();scrollBox.scrollLeft+=e.deltaY}},{passive:false})
function add(o,edit=false){P.layers.push(o);sel=o.id;pan=false;commit();if(edit){openTab('Edit');if(o.kind=='text')$('textarea')?.select()}else if(mobile())collapse();else if(tab=='Edit'||tab=='Layers')sidePanel();focusPage(page)}
function photos(){return P.layers.filter(a=>a.kind=='photo'&&!a.locked&&!a.hidden).sort((a,b)=>a.x-b.x||a.y-b.y)}
function replace(o,src){delete o.trim;delete o.end;delete o.speed;o.src=src;o.px=o.py=0;o.zoom=100}
function applyTemplate(i){
let a=photos().map(o=>o.src).filter(id=>String(id).startsWith('u'))
let old=P;P=design(i,covers[i]?.[1]==='Story'?3:old.ratio);if(i==-1)a=[];
 if(a.length>photos().length&&a.length<=100){
 const extended=extendDesign(P,a,P.ratio,16,P.bg);
 if(extended)P=extended;
 }else if(a.length){P.name=old.name;photos().forEach((o,j)=>replace(o,a[j%a.length]))}
sel=null;page=0;zoom=0;pan=false;tab='Templates';if(mobile())collapse();commit(true,true)
}
function pick(m){mode=m;let u=$('#upload');u.multiple=['fill','add','new','auto','concept','extend','story'].includes(m);u.value='';u.click()}
function imageBlob(c,mime='image/jpeg',quality=.96){return new Promise((yes,no)=>c.toBlob(b=>b?yes(b):no(new Error('Image could not be encoded')),mime,quality))}
$('#upload').onchange=e=>importPhotos(e.target.files,mode)
document.addEventListener('paste',e=>{if(!dialog.open&&e.clipboardData.files.length)importPhotos(e.clipboardData.files,get()?.kind=='photo'?'replace':'add')})
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();if(!dialog.open&&e.dataTransfer.files.length){let a=hit(...pos(e));if(a?.kind=='photo')sel=a.id;importPhotos(e.dataTransfer.files,a?.kind=='photo'&&e.dataTransfer.files.length==1?'replace':'fill')}}
function slideEdit(cmd,j){
if(cmd=='removePage'&&P.n==1)return toast('Keep at least one slide')
if(cmd!='removePage'&&P.n>=20)return toast('Maximum of 20 slides')
shiftNotes(cmd,j);let center=o=>Math.floor(geom(o,P).x/1000)
if(cmd=='removePage'){
P.layers=P.layers.filter(o=>center(o)!=j);for(let o of P.layers)if(center(o)>j)o.x-=1000;P.n--;page=Math.min(j,P.n-1)
}else{
let at=cmd=='addPage'?P.n:j+1,items=cmd=='dupePage'?P.layers.filter(o=>center(o)==j).map(o=>({...o,x:o.x+1000,id:nextId++})):[]
P.layers.forEach(o=>{if(center(o)>=at)o.x+=1000});P.layers.push(...items);P.n++;page=at
}
sel=null;zoom=0;commit(true,true);if(mobile())collapse();focusPage(page)
}
function preview(j=0){
modal('Carousel preview','<div id="view" style="width:min(100%,'+Math.floor(innerHeight*.65*1000/H(P))+'px)"></div><div class="row">'+btn('prev','','left','','Previous slide')+'<span id="count"></span>'+btn('next','','right','','Next slide')+'</div>')
let v=$('#view')
for(let i=0;i<P.n;i++)v.append(render(can(),P,i,Math.min(P.n>10?540:900,1080)))
v.onscroll=()=>{let k=Math.round(v.scrollLeft/v.clientWidth);$('#count').textContent=(k+1)+' / '+P.n;$('[data-act=prev]').disabled=k==0;$('[data-act=next]').disabled=k==P.n-1}
v.scrollLeft=j*v.clientWidth;v.onscroll();if(clipLayers().length){v.insertAdjacentHTML('afterend',btn('playClip','Play','video','wide soft'));playClips()}
}
function exportModal(){
modal('Export carousel','<p>'+P.n+' slide'+(P.n==1?'':'s')+' · 1080 × '+heights[P.ratio]+' px each · No watermark</p><div class="stack"><select id="format" aria-label="Image format"><option value="jpeg">JPG · High quality</option><option value="png">PNG · Lossless</option></select><select id="extent" aria-label="Slides">'+(P.n>1?'<option value="all">All slides in order (.zip)</option>':'')+Array.from({length:P.n},(_,j)=>'<option value="'+j+'">Slide '+num(j)+'</option>').join('')+(P.n>1&&P.n<=12?'<option value="strip">Full panorama · '+P.n*1080+' px wide</option>':'')+'</select>'+btn('download','Download','download','primary wide')+(navigator.canShare?btn('share','Share images','upload','outline wide'):'')+'<p id="progress"></p></div>')
}
const nameBase=()=>P.name.replace(/[^\p{L}\p{N} _-]/gu,'').trim()||'FLIQ'
function download(blob,name){let url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
function crc32(bytes){
let v=0xffffffff;for(let b of bytes){v^=b;for(let j=0;j<8;j++)v=(v>>>1)^((v&1)?0xedb88320:0)}
return (v^0xffffffff)>>>0
}
async function zip(files){
const data=[],central=[];let off=0,total=0
function hdr(size,fields){let a=new Uint8Array(size),v=new DataView(a.buffer);for(let [n,x,len] of fields)v[len==4?'setUint32':'setUint16'](n,x,true);return a}
for(let f of files){
let bytes=new Uint8Array(await f.arrayBuffer()),name=new TextEncoder().encode(f.name),len=bytes.length,crc=crc32(bytes)
let a=[[4,20],[6,2048],[12,33],[14,crc,4],[18,len,4],[22,len,4],[26,name.length]]
data.push(hdr(30,[[0,0x04034b50,4],...a]),name,f)
central.push(hdr(46,[[0,0x02014b50,4],[4,20],...a.map(([n,...r])=>[n+2,...r]),[42,off,4]]),name)
off+=30+name.length+len;total+=46+name.length
}
return new Blob([...data,...central,hdr(22,[[0,0x06054b50,4],[8,files.length],[10,files.length],[12,total,4],[16,off,4]])],{type:'application/zip'})
}
async function exportFiles(share){
let extent=$('#resolution')?.value==='native'?'0':$('#extent').value,type=$('#format').value,mime='image/'+type,ext=type=='jpeg'?'jpg':'png',base=nameBase(),files=[],msg=$('#progress')
let buttons=$$('dialog button');buttons.forEach(b=>b.disabled=true)
try{
let indexes=extent=='all'?Array.from({length:P.n},(_,j)=>j):[Number(extent)||0]
for(let i of indexes){
msg.textContent='Rendering slide '+(i+1)+'…'
let canvas=await renderPhotoExport(i,extent=='strip'?P.n:1),blob=await imageBlob(canvas,mime,.97)
files.push(new File([blob],base+'-'+(extent=='strip'?'panorama':num(i))+'.'+ext,{type:mime}));canvas.width=1
}
if(share){if(!navigator.canShare({files}))throw Error('Share unavailable. Download the images instead.');await navigator.share({files,...(P.caption?{text:P.caption}:{})})}
else if(files.length==1)download(files[0],files[0].name)
else download(await zip(files),base+'.zip')
dialog.close();toast(share?'Images shared':'Export ready')
}catch(e){msg.textContent=e.name=='AbortError'?'Share cancelled':e.message||'Try exporting individual slides.'}
finally{buttons.forEach(b=>b.disabled=false)}
}

async function saveProject(){
const photos={}
try{
for(const id of new Set(P.layers.filter(o=>o.kind==='photo'&&String(o.src).startsWith('u')).map(o=>o.src))){
const blob=await data('get',id)
if(!blob)throw Error('A source file is missing')
photos[id]=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)})
}
download(new Blob([JSON.stringify({fliq:1,project:P,photos})],{type:'application/json'}),nameBase()+'.fliq')
}catch(e){toast('Project could not be saved. Check storage.')}
}
$('#loadfile').onchange=async e=>{
try{
let raw=JSON.parse(await e.target.files[0].text()),p=raw.project
if(typeof p.name!=='string'||p.name.length>255||typeof p.bg!=='string'||raw.fliq!==1||!Array.isArray(p.layers)||p.layers.length>600||!Number.isInteger(p.n)||p.n<1||p.n>20||!Number.isInteger(p.ratio)||!ratios[p.ratio]||!/^#[\da-f]{6}$/i.test(p.bg)||typeof p.name!='string')throw Error()
p={...cleanExtras(p),name:p.name,layers:p.layers,n:p.n,ratio:p.ratio,bg:p.bg,template:Number.isInteger(p.template)?p.template:-1}
let map=Object.create(null)
for(let o of p.layers){
if(!['text','element','photo'].includes(o.kind)||!['x','y','w','h','angle','alpha'].every(k=>Number.isFinite(o[k])&&Math.abs(o[k])<100000)||o.w<=0||o.h<=0)throw Error()
for(let [k,v] of Object.entries(o))if(!['boolean','number','string'].includes(typeof v)||typeof v=='string'&&k!='text'&&!/^[a-zA-Z0-9# -]{0,80}$/.test(v))throw Error()
if(o.kind!=='text'&&Object.hasOwn(o,'text'))throw Error()
if(o.kind=='text'&&(typeof o.text!='string'||o.text.length>20000))throw Error();if(o.kind=='photo'&&(!Object.hasOwn(looks,o.look)||!['px','py','zoom','radius','border','light','sat','contrast'].every(k=>Number.isFinite(o[k])&&Math.abs(o[k])<=5000)||o.zoom<=0||o.radius<0))throw Error()
o.id=nextId++
if(o.kind=='photo'){
if(Number.isInteger(o.src)&&o.src>=0&&o.src<15)continue
let src=raw.photos[o.src]
if(typeof src!=='string'||typeof o.src!=='string'||!/^u[a-zA-Z0-9-]+$/.test(o.src))throw Error()
if(/^data:video\/(mp4|webm|quicktime|3gpp|x-m4v);base64,/.test(src)){
 if(!map[o.src]){
  const type=src.slice(5,src.indexOf(';')),binary=atob(src.split(',')[1]),bytes=new Uint8Array(binary.length)
  for(let j=0;j<bytes.length;j++)bytes[j]=binary.charCodeAt(j)
  const clip=new Blob([bytes],{type}),id='u'+crypto.randomUUID()
  await videoAsset(clip,id);await data('put',id,clip);uploads.push(id);map[o.src]=id
 }
 o.src=map[o.src];continue
}
if(!/^data:image\/(png|jpeg|webp);base64,/.test(src))throw Error()
if(!map[o.src]){
let im=await loadImage(src),c=can();c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0);let id='u'+crypto.randomUUID();map[o.src]=id;await data('put',id,await imageBlob(c,src.startsWith('data:image/jpeg')?'image/jpeg':'image/png'));uploads.push(id);if(p.layers.length>10&&Math.max(c.width,c.height)>640){media[id]=scaledImage(c,p.layers.length>40?380:512);previews.add(id);c.width=1}else media[id]=c
}o.src=map[o.src]
}}
P=p;page=0;zoom=0;sel=null;commit(true,true);toast('Project opened')
}catch{toast('Choose a valid FLIQ project.')}
}
function act(action,el){
let [a,b]=action.split(':'),i=Number(b),o=get()
menu.hidden=true
if(animating&&a!=='playClip')stopMotion()
if(advancedAction(a,b,i,o,el))return
if(liveAction(a)||extraAction(a,b,i,o))return
if(studioAction(a,b,i,o,el))return
if(tabs.includes(a)){if(tab==a&&panelOpen())collapse();else openTab(a);return}
switch(a){
case 'textOutline':o.outline=!o.outline;commit();break
case 'label':o.label=o.label?'':'#23232a';commit();break
case 'file':popup(el,btn('shuffle','Shuffle photos','shuffle')+btn('studio','Studio home','templates')+btn('projects','My projects','layers')+btn('review','Project review','upload')+btn('rename','Rename','edit')+btn('blank','New blank project','plus')+btn('saveProject','Download project','download')+btn('openProject','Open project','upload')+btn('help','How to use FLIQ','help'));break
case 'saveProject':saveProject();break
case 'openProject':$('#loadfile').value='';$('#loadfile').click();break
case 'rename':modal('Rename project','<input id="newName" maxlength="65" value="'+esc(P.name)+'"><div class="row">'+btn('dismiss','Cancel')+btn('saveName','Save','','primary')+'</div>');$('#newName').select();break
case 'saveName':P.name=$('#newName').value.trim()||P.name;dialog.close();commit();break
case 'blank':applyTemplate(-1);openTab('Photos');break
case 'help':modal('Using FLIQ','<p><b>Start with a template</b> or create a blank project from the project menu. Pick up to 100 photos. Use Auto layout to adjust the order, spacing and style across up to 20 slides.</p><p><b>Tap a photo</b> to select it. Pinch to zoom inside the frame, or use Adjust to crop and filter. Double-tap to replace it. Drag a corner to resize, or drag the photo across a slide boundary.</p><p><b>On a phone</b>, swipe on an unselected photo to scroll, or switch to the hand tool. The slide menu lets you jump to any slide.</p><p><b>Preview</b> your swipe, then export numbered images. Unzip them and select in order on Instagram.</p><p>Auto-save keeps one project in this browser. Download a project file before clearing browser storage or switching devices.</p>'+btn('diagnostics','Check this device','adjust','wide outline')+btn('dismiss','Got it','','primary wide'));break
case 'undo':case 'redo':undo(a=='redo');break
case 'dismiss':dialog.close();break
case 'preview':preview();break
case 'next':case 'prev':$('#view').scrollBy({left:$('#view').clientWidth*(a=='prev'?-1:1),behavior:'smooth'});break
case 'export':exportModal();exportExtras();break
case 'download':case 'share':exportFiles(a=='share');break
case 'guides':guides=!guides;el.classList.toggle('on',guides);build();break
case 'ratio':popup(el,ratios.map((r,j)=>btn('aspect:'+j,r,j==P.ratio?'check':'portrait',j==P.ratio?'active':'')).join(''));break
case 'aspect':P.ratio=i;zoom=0;commit(true);break
case 'slides':popup(el,btn('addPage','Add slide','plus')+btn('quickGrid','Add another grid','plus')+btn('customGrid','Custom grid','templates')+Array.from({length:P.n},(_,j)=>btn('go:'+j,'Slide '+num(j),page==j?'check':'portrait')).join(''));break
case 'customGrid':modal('Custom grid','<div class="row fill"><label>Columns<select id="cols">'+options([1,2,3,4,5],1)+'</select></label><label>Rows<select id="rows">'+options([1,2,3,4,5],1)+'</select></label></div><label>Gap<input id="gap" type="range" min="0" max="60" value="18"></label><div id="gridSample"></div><p>Applies to all slides. Your photos fill the grid in order. You can undo this change.</p>'+btn('applyGrid','Apply grid','','wide primary'))
let sample=()=>{let c=+$('#cols').value+1,r=+$('#rows').value+1,g=+$('#gap').value;$('#gridSample').style.cssText='margin:15px auto;width:155px;height:185px;background:#eee;display:grid;grid-template-columns:repeat('+c+',1fr);gap:'+g*.155+'px;padding:'+g*.155+'px';$('#gridSample').innerHTML='<div style="background:#b4a59b"></div>'.repeat(c*r)}
$('dialog input,dialog select').forEach(el=>el.oninput=sample);sample();break
case 'applyGrid':{
let c=+$('#cols').value+1,r=+$('#rows').value+1,g=+$('#gap').value,w=(1000-g*(c+1))/c,h=(1250-g*(r+1))/r,ids=photos().map(o=>o.src),custom=ids.filter(id=>String(id).startsWith('u'));if(custom.length)ids=custom
if(!ids.length)ids=Array.from({length:15},(_,i)=>i)
P.layers=[];P.template=-1
for(let j=0;j<P.n;j++)for(let y=0;y<r;y++)for(let x=0;x<c;x++)P.layers.push(photo(ids[P.layers.length%ids.length],j*1000+g+x*(w+g),g+y*(h+g),w,h))
sel=null;dialog.close();if(mobile())collapse();commit(true,true);break}
case 'go':if(P.n*sw<=stage.clientWidth)setZoom(Math.min((stage.clientWidth-54)/10.8,(stage.clientHeight-60)/heights[P.ratio]*100));focusPage(i);break
case 'page':popup(el,btn('view:'+i,'Preview slide','eye')+(i>0?btn('slideLeft:'+i,'Move left','left'):'')+(i<P.n-1?btn('slideRight:'+i,'Move right','right'):'')+btn('insert:'+i,'Insert after','plus')+btn('dupePage:'+i,'Duplicate slide','copy')+btn('removePage:'+i,'Delete slide','trash'));break
case 'addPage':case 'insert':case 'dupePage':case 'removePage':slideEdit(a,i);break
case 'view':preview(i);break
case 'fit':setZoom(0);break
case 'minus':case 'plus':setZoom(sw/10.8*(a=='plus'?1.25:.8));break
case 'zoom':popup(el,btn('fit','Fit canvas','fit')+[10,25,50,75,100,150,200].map(z=>btn('scale:'+z,z+'%')).join(''));break
case 'scale':setZoom(i);break
case 'fullscreen':if(document.fullscreenElement)document.exitFullscreen();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>toast('Fullscreen unavailable in this browser'));else if(panelOpen())collapse();else openTab(tab);break
case 'pan':case 'pointer':pan=a=='pan';quick();selection();break
case 'collapse':collapse();break
case 'clear':clear();break
case 'Edit':if(o)openTab('Edit');break
case 'cat':category=b;limit=18;$$('.chip').forEach(c=>c.classList.toggle('active',c.textContent==b));tplList();break
case 'resetSearch':query='';category='All';sidePanel();break
case 'template':applyTemplate(i);break
case 'replace':case 'fill':case 'addPhoto':pick(a=='addPhoto'?'add':a);break
case 'shuffle':{
let list=photos();if(list.length<2)return toast('Add a second photo to shuffle')
let ids=list.map(a=>a.src);for(let m=ids.length-1;m>0;m--){let j=Math.floor(Math.random()*m);[ids[m],ids[j]]=[ids[j],ids[m]]}
list.forEach((a,j)=>replace(a,ids[j]));commit(false,true);break}
case 'place':b=b.startsWith('u')?b:Number(b);if(o?.kind=='photo'&&!o.locked){replace(o,b);commit();if(mobile())collapse()}else add(photo(b,page*1000+129,215,742,820));break
case 'newText':add(words('Your text',page*1000+500,625,800,157,i,P.bg=='#ffffff'?'#262628':'#ffffff'),true);break
case 'shape':add(decor(b,page*1000+345,470,310,b=='Tape'?87:310,P.bg=='#ffffff'?'#fb774e':'#ffffff'));break
case 'emoji':add(words(b,page*1000+500,625,290,225));break
case 'layer':sel=i;pan=false;page=clamp(Math.floor(geom(get(),P).x/1000),0,P.n-1);focusPage(page);quick();selection();openTab('Edit');break
case 'visibility':{let v=P.layers.find(x=>x.id==i);v.hidden=!v.hidden;if(v.hidden&&sel==v.id)sel=null;commit(false,true);break}
case 'lock':{let v=b?P.layers.find(x=>x.id==i):o;v.locked=!v.locked;commit(false,true);break}
case 'color':if(tab=='Background'){P.bg=b;delete P.tone}else if(o)o.color=b;panel.querySelector(tab==='Background'?'[data-prop=bg]':'input[type=color]').value=b;commit();break
case 'look':o.look=b;$$('[data-act^="look:"]').forEach(el=>el.classList.toggle('active',el.dataset.act=='look:'+b));commit();break
case 'resetPhoto':Object.assign(o,{zoom:100,fit:false,hue:0,warmth:0,exposure:0,px:0,py:0,light:100,sat:100,contrast:100,flip:false,look:'Original'});commit(false,true);break
case 'pano':Object.assign(o,{x:0,y:0,w:P.n*1000,h:1250,angle:0,zoom:100,px:0,py:0,torn:false,polaroid:false,radius:0,border:0});P.layers=[...P.layers.filter(x=>x!=o),o];commit(false,true);break
case 'flip':case 'bold':case 'shadow':case 'polaroid':case 'torn':{let y=panel.scrollTop;o[a]=!o[a];commit(false,true);panel.scrollTop=y;break}
case 'copy':if(o&&!o.locked)add({...o,id:nextId++,x:o.x+40,y:o.y+40});break
case 'delete':if(o&&!o.locked){P.layers=P.layers.filter(x=>x!=o);clear();commit(false,true)}break
case 'front':case 'back':{let k=P.layers.indexOf(o),to=clamp(k+(a=='front'?1:-1),0,P.layers.length-1);P.layers.splice(k,1);P.layers.splice(to,0,o);commit();break}
}}
document.addEventListener('click',e=>{let b=e.target.closest('[data-act]');if(b&&!b.disabled&&ready)act(b.dataset.act,b)})
document.addEventListener('keydown',e=>{
if(!ready)return
if(dialog.open){if($('#newName')&&e.key=='Enter')act('saveName');if($('#view')&&['ArrowLeft','ArrowRight'].includes(e.key))act(e.key=='ArrowLeft'?'prev':'next');return}
if(e.target.matches('input,textarea,select'))return
let cmd=e.ctrlKey||e.metaKey,key=e.key.toLowerCase()
if(cmd&&['z','y','d','s'].includes(key)){e.preventDefault();act(key=='s'?'saveProject':key=='d'?'copy':key=='y'||e.shiftKey?'redo':'undo');return}
if(cmd)return
if(key=='escape'){menu.hidden=true;clear()}
if(key=='backspace'||key=='delete'){e.preventDefault();act('delete')}
if(key=='h'||key=='v')act(key=='h'?'pan':'pointer')
if(key=='+'||key=='='||key=='-')act(key=='-'?'minus':'plus')
let o=get();if(o&&!o.locked&&key.startsWith('arrow')){e.preventDefault();let d=e.shiftKey?10:1;o.x+=key=='arrowleft'?-d:key=='arrowright'?d:0;o.y+=key=='arrowup'?-d:key=='arrowdown'?d:0;commit()}
})
async function init(){
if(mobile())collapse()
await assets()
try{
db=await openDB();await restoreLocal();revisions=await data('get','revisions')||[];let item=await data('get','current')
if(item){
P=item.P;uploads=item.uploads;nextId=Math.max(1,...P.layers.map(x=>x.id))+1
for(let id of uploads){try{await restoreAsset(id)}catch{toast('A saved file could not be loaded.')}}
}
}catch{status(false)}
if(!P)P=design(0)
ready=true;previousVersion=structuredClone(P);snapshot=JSON.stringify(P);refresh(true,true);startStudio()
new ResizeObserver(()=>layout(true)).observe(stage)
}
