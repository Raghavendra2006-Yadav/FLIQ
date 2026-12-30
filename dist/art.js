const media={}, fonts=['DM','Bodoni','Script','Playfair','Poster','Georgia','monospace','Arial'], fontNames=['DM Sans','Bodoni Moda','Caveat','Playfair Italic','Bebas Neue','Georgia','Monospace','Arial']
fonts.push(...['abrilfatface', 'anton', 'bangers', 'cormorantgaramond', 'dancingscript', 'lobster', 'montserrat', 'notosansdevanagari', 'oswald', 'pacifico', 'permanentmarker', 'spacegrotesk']);fontNames.push(...['Abril Fatface', 'Anton', 'Bangers', 'Cormorant Garamond', 'Dancing Script', 'Lobster', 'Montserrat', 'Noto Sans Devanagari', 'Oswald', 'Pacifico', 'Permanent Marker', 'Space Grotesk'])
const ratios=['4:5 Portrait','1:1 Square','3:4 Portrait','9:16 Story','16:9 Wide','1.91:1 Landscape'], heights=[1350,1080,1440,1920,608,566]
const looks={Original:'',Film:'sepia(.25) contrast(1.15) saturate(.86)',Mono:'grayscale(1) contrast(1.15)',Sunny:'sepia(.28) saturate(1.45) brightness(1.08)',Fade:'contrast(.82) brightness(1.13)',Cool:'hue-rotate(13deg) saturate(.88)',Dusk:'sepia(.34) hue-rotate(-25deg) contrast(1.2)',Pop:'saturate(1.55) contrast(1.13)',Noir:'grayscale(1) contrast(1.48) brightness(.86)',Latte:'sepia(.65) contrast(.88)',Dream:'brightness(1.15) saturate(.66)',Retro:'sepia(.38) contrast(1.18) hue-rotate(-12deg)'}
function loadImage(src){return new Promise((ok,no)=>{let im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=src})}
async function assets(){
await Promise.all(['coast','travel'].map(async (name,k)=>{
 const sheet=await loadImage('img/'+name+'.png'),d=sheet.width/3
 for(let j=0;j<(k?9:6);j++){
 let c=document.createElement('canvas');c.width=c.height=d-6;c.getContext('2d').drawImage(sheet,-d*(j%3)-3,-d*Math.floor(j/3)-3);media[(k?6:0)+j]=c
 }
}))
await Promise.all(fonts.filter((_,i)=>i<5||i>=8).map(f=>document.fonts.load('40px '+f)));await document.fonts.load('bold 32px DM')
}
let nextId=1
function layer(kind,x,y,w,h,extra={}){return {id:nextId++,kind,x,y,w,h,angle:0,alpha:100,...extra}}
function photo(src,x,y,w,h,extra){return layer('photo',x,y,w,h,{src,zoom:100,px:0,py:0,look:'Original',light:100,sat:100,contrast:100,radius:0,border:0,...extra})}
function words(text,x,y,w,h,font=0,color='#ffffff',extra){return layer('text',x,y,w,h,{text,font,color,...extra})}
function decor(shape,x,y,w,h,color='#ffffff',angle=0){return layer('element',x,y,w,h,{shape,color,angle})}
const covers=[
['Amalfi Coast','Travel'],['City Muse','Minimal'],['Film Roll','Film'],['Alpine Air','Travel'],['Sunset Club','Film'],['Slow Mornings','Minimal'],['Postcards','Travel'],['After Hours','Film'],['Open Roads','Travel'],['Contact Sheet','Grid'],['Clean Duo','Minimal'],['Four Corners','Grid'],['Horizons','Travel'],['Photo Booth','Film'],['White Space','Minimal'],['Mosaic','Grid'],['Full Bleed','Minimal'],['Panorama','Travel'],['Lemon Season','Travel'],['Double Take','Grid'],['Palm Springs','Film'],['Analog Days','Film'],['Gallery Wall','Minimal'],['On The Road','Travel'],['Checkerboard','Grid'],['Travel Notes','Travel'],['Double Print','Film']
]
function design(i,ratio=0){
if(i>=editionOffset)return editionDesign(i,ratio)
if (i>=27) return editorialDesign(i,ratio)
let L=[],bg='#faf6eb',n=3,name=covers[i]?.[0]||'Untitled'
const add=(...a)=>L.push(...a), f=(p,s,opt)=>photo(s,p*1000,0,1000,1250,opt), each=fn=>{for(let j=0;j<3;j++)fn(j*1000,j)}, ink='#21201c'
switch(i){
case 0:
name='Amalfi Summer'
add(photo(0,0,0,1120,1250,{px:-18}),photo(1,946,0,1190,1250,{torn:true}),photo(5,2132,56,812,550),photo(4,2132,642,812,552),
words('P O S T C A R D S   F R O M',480,95,760,35,0,'#ffffff',{bold:true}),
words('Amalfi',480,245,880,270,1,'#fffdf2'),words('Coast',661,416,545,202,2,'#fff9e6',{angle:-10}),
photo(2,1155,225,660,780,{angle:-9,polaroid:true,shadow:true}),decor('Tape',1320,171,245,87,'#ead6af',-14),
words('la dolce vita',1537,896,529,88,2,ink,{angle:-9}),
decor('Heart',1747,171,158,132,'#fffdf4',10),
decor('Stamp',2026,473,283,283,'#d05432',16))
break
case 1:
bg='#ece8dd';add(photo(6,55,53,890,969),words('ÉDITORIAL',500,1118,885,166,1,ink),f(1,7),photo(8,2100,160,800,930,{look:'Mono'}));break
case 13:
bg='#efebe1';each((x,j)=>{add(decor('Square',x+184,55,632,1140,'#111111'));for(let k=0;k<3;k++)add(photo([6,13,8,14,12,9,10,11,7][j*3+k],x+217,87+k*365,566,340,{look:'Mono'}))});break
case 2:
bg='#171613';each((x,j)=>{for(let a=0;a<2;a++)add(photo([13,12,8,14,6,11][j*2+a],x+84,53+a*597,832,550,{look:'Film'}));add(decor('Film',x,0,1000,1250,'#dbab71'))});break
case 3:add(f(0,9),words('Alpine',500,505,895,230,3),words('T H E   G R E A T   O U T D O O R S',500,673,850,41,0),photo(10,1000,0,2000,1250),photo(9,2030,260,638,723,{polaroid:true,angle:7,shadow:true}));break
case 4:add(f(0,12),words('SUNSET',500,253,962,291,4,'#fff4df'),words('Club',642,429,554,185,2,'#fff4df',{angle:-10}),f(1,14),f(2,13));break
case 5:add(photo(11,80,85,840,829),words('Slow mornings',500,1030,914,126,3,ink),words('a little time for me',500,1150,815,64,2,ink),f(1,3),photo(4,2110,234,780,780));break
case 6:each((x,j)=>add(photo([4,5,3][j],x+109,138,780,914,{polaroid:true,angle:j%2?7:-6,shadow:true}),words(['Ciao bella','by the sea','lemons!'][j],x+500,950,648,83,2,ink,{angle:j%2?7:-6}),decor('Tape',x+334,100,308,81,'#d8bc87',-4)));break
case 7: add(f(0,14),words('after hours',505,600,930,192,2,'#fff0c8',{angle:-12}),f(1,13),f(2,12));break
case 8: add(f(0,8),words('ROAD TRIP',500,1083,900,188,4,'#ffefcb'),f(1,12),f(2,14));break
case 9:case 11:case 15:case 10:{
let cols=i==9?3:2,rows=i==10?1:i==9?4:2,g=i==9?18:30
bg=i==9?'#161616':'#faf9f7'
each((x,j)=>{let w=(1000-g*(cols+1))/cols,h=(1250-g*(rows+1))/rows
for(let a=0;a<rows*cols;a++){if(i==15&&a===2)continue
add(photo((a+4*j+2)%15,x+g+(a%cols)*(w+g),g+Math.floor(a/cols)*(h+g),w,i==15&&!a?2*h+g:h))}});break}
case 12:add(photo(10,0,0,3000,1250),words('HORIZONS',1500,597,2320,446,4));break
case 14:each((x,j)=>add(photo([3,4,5][j],x+137,240,726,770)));break
case 16:each((x,j)=>add(f(j,[13,12,14][j])));break
case 17:add(photo(0,0,0,3000,1250));break
case 18:add(f(0,3),words('CITRUS',500,570,950,313,4,'#fff8e2'),words('season',590,760,710,180,2,'#fffdc8',{angle:-10}),f(1,4),f(2,1));break
case 19:each((x,j)=>{for(let k=0;k<2;k++)add(photo([0,5,10,9,12,14][j*2+k],x+26,26+k*612,948,586))});break
case 20:add(f(0,14),words('Palm',500,268,850,326,3,'#fff2d6'),words('SPRINGS',500,503,880,159,4,'#fff2d6'),photo(8,1000,0,2000,1250));break
case 21:bg='#652f22';each((x,j)=>add(photo([13,8,12][j],x+88,118,824,974,{polaroid:true,angle:j%2?-5:5,look:'Film',shadow:true}),words(['good times','on the road','the end'][j],x+472,980,730,98,2,ink,{angle:j%2?-5:5})));break
case 22:bg='#dfe6dd';each((x,j)=>add(photo([4,11,3][j],x+61,100,560,665),photo([3,6,4][j],x+478,615,456,537,{border:19})));break
case 23:add(photo(8,0,0,1190,1250),photo(12,1190,0,1000,1250),photo(14,2190,0,810,1250),words('On the road',525,1000,872,170,3,'#ffffff'));break
case 24:bg='#ffd5c6';each((x,j)=>{for(let k=0;k<9;k+=2)add(photo([8,13,14,12,6,7,2,3,1,10,9,5,4,11,0][j*5+k/2],x+k%3*1000/3,Math.floor(k/3)*1250/3,1000/3,1250/3))});break
case 25:each((x,j)=>add(words(['Italy','Switzerland','California'][j],x+500,155,860,188,2,ink),photo([0,10,14][j],x+73,304,854,770),words(['postcard no. 01','postcard no. 02','postcard no. 03'][j],x+500,1153,700,39,6,ink)));break
case 26:bg='#242220';each((x,j)=>add(photo([13,11,8][j],x+61,85,675,770,{border:18,angle:-6,look:'Film'}),photo([12,6,14][j],x+332,592,590,540,{border:18,angle:8,look:'Film'})));break
default:n=1;bg='#ffffff'
}
return {name,n,ratio,bg,template:i,layers:L}
}
const H=p=>heights[p.ratio]/1.08
function geom(o,p){let k=H(p)/1250;return {x:o.kind=='text'?o.x:o.x+o.w/2,y:(o.kind=='text'?o.y:o.y+o.h/2)*k,w:o.w,h:o.h*k,r:o.angle*Math.PI/180}}
function rag(c,w,h){c.beginPath();for(let j=0;j<=250;j++){let t=j/250,dx=28*Math.sin(t*12)+10*Math.cos(t*37)+9*Math.sin(j*39)+6*Math.cos(j*15)+18;c.lineTo(dx,t*h)}for(let j=250;j>=0;j--){let t=j/250;c.lineTo(w-28-14*Math.sin(t*15)-8*Math.cos(t*39)-9*Math.sin(j*93),t*h)}c.closePath()}
function drawPhoto(c,o,w,h,override){
let im=override||media[o.src];if(!im)return
let b=o.polaroid?w*.05:o.border, gap=o.polaroid?h*.15:0
if(o.torn){c.save();c.translate(-13,0);rag(c,w+26,h);c.fillStyle='#fff9ea';c.fill();c.restore();rag(c,w,h);c.clip()}
if(b||o.shadow){c.fillStyle=o.frame||'#fffdf6';if(o.shadow){c.shadowColor='#0006';c.shadowBlur=c.getTransform().a*22;c.shadowOffsetY=8*c.getTransform().a}c.fillRect(0,0,w,h);c.shadowColor='transparent'}
let W=Math.max(1,w-2*b),Y=Math.max(1,h-2*b-gap)
c.translate(b,b);c.beginPath();
if(o.mask===1)c.ellipse(W/2,Y/2,W/2,Y/2,0,0,Math.PI*2)
else if(o.mask===2){c.moveTo(0,Y);c.lineTo(0,W/2);c.bezierCurveTo(0,-W/6,W,-W/6,W,W/2);c.lineTo(W,Y);c.closePath()}
else if(o.mask===3){c.moveTo(W*.5,Y*.95);c.bezierCurveTo(-.5*W,.23*Y,W*.25,-.23*Y,.5*W,.2*Y);c.bezierCurveTo(.75*W,-.23*Y,1.5*W,.23*Y,.5*W,.95*Y)}
else if(o.mask===4){c.moveTo(.5*W,0);c.lineTo(W,Y*.5);c.lineTo(W*.5,Y);c.lineTo(0,Y*.5);c.closePath()}
else if(c.roundRect)c.roundRect(0,0,W,Y,o.radius);else c.rect(0,0,W,Y);c.clip()
let scale=(o.fit?Math.min:Math.max)(W/im.width,Y/im.height)*o.zoom/100,iw=im.width*scale,ih=im.height*scale
let filter=[looks[o.look],o.exposure?'brightness('+Math.pow(2,o.exposure/100)+')':'',o.hue?'hue-rotate('+o.hue+'deg)':'',o.warmth?'sepia('+Math.abs(o.warmth)/180+') hue-rotate('+(o.warmth<0?170:0)+'deg)':'',o.light!=100?'brightness('+o.light+'%)':'',o.sat!=100?'saturate('+o.sat+'%)':'',o.contrast!=100?'contrast('+o.contrast+'%)':''].filter(Boolean).join(' ')
if(filter)c.filter=filter
if(o.flip){c.translate(W,0);c.scale(-1,1)}
c.drawImage(im,(W-iw)*(.5+o.px/200),(Y-ih)*(.5+o.py/200),iw,ih)
}
function drawElement(c,o,w,h){
c.strokeStyle=c.fillStyle=o.color;c.lineCap='round';c.lineJoin='round'
if(o.shape==='Overlay'&&Number.isInteger(o.texture)&&o.texture>=0&&o.texture<overlayNames.length){c.drawImage(texture(o.texture),0,0,w,h);return}
if(o.shape=='Film'){for(let y=20;y<h;y+=62)for(let x of [14,w-55])c.fillRect(x,y,41,31);return}
c.scale(w/100,h/100);c.lineWidth=4
const line=s=>c.stroke(new Path2D(s)),fill=s=>c.fill(new Path2D(s)),circle=(r,solid=false)=>{c.beginPath();c.arc(50,50,r,0,7);solid?c.fill():c.stroke()}
switch(o.shape){
case 'Tape':c.globalAlpha*=.86;fill('M0 0L100 0 98 10 100 15 98 22 100 25 98 34 100 45 98 53 100 59 98 70 100 78 98 90 100 100 0 100 2 90 0 80 2 70 0 63 2 52 0 41 2 30 0 19 2 9Z');c.globalAlpha*=.25;c.fillStyle='#fff';for(let a=0;a<25;a++)c.fillRect(1,4*a,97,.9);break
case 'Heart':line('M52 88 Q-6 35 13 18Q35 1 49 44Q70 -8 89 13Q110 39 40 94');break
case 'Stamp':c.fillStyle='#fff8e9';circle(49,true);c.fillStyle=o.color;c.lineWidth=1.3;circle(46);circle(43);circle(30);c.textAlign='center';c.font='bold 8px DM';c.translate(50,50)
for(let [i,a] of [...'ITALIA  •  POSTE  •  ITALIA  •  POSTE  •  '].entries()){c.save();c.rotate(i*.1496-1.5);c.fillText(a,0,-34);c.restore()}
c.translate(-50,-50);line('M31 55H69M35 60H65M40 65H60M38 51A12 12 0 0 1 62 51');for(let j=0;j<=10;j++){c.save();c.translate(50,51);c.rotate(Math.PI*j/10);c.fillRect(-24,-.85,8,1.7);c.restore()}break
case 'Star':fill('M50 1 62 35 99 35 69 57 80 94 50 72 20 94 31 57 1 35 38 35Z');break
case 'Circle':circle(49,true);break
case 'Ring':circle(47);break
case 'Sun':circle(28,true);for(let j=0;j<16;j++){c.translate(50,50);c.rotate(Math.PI/8);c.translate(-50,-50);c.fillRect(48,1,4,14)}break
case 'Wave':line('M3 48Q18 12 34 48T65 48T97 48M3 69Q18 33 34 69T65 69T97 69');break
case 'Arrow':line('M4 13Q13 93 91 68M65 37 94 68 64 94');break
case 'Frame':c.strokeRect(2,2,96,96);break
default:c.fillRect(0,0,100,100)
}}
function draw(c,o,p){
if(o.hidden)return
let {x,y,w,h,r}=geom(o,p);c.save();if(o.blend)c.globalCompositeOperation=blends[o.blend]||'source-over';c.globalAlpha=o.alpha/100;c.translate(x,y);c.rotate(r)
if(o.kind=='text'){
let lines=o.text.split('\n'),sz=h/lines.length;c.textAlign='center';c.fillStyle=o.color;c.textBaseline='alphabetic'
c.font=(o.bold?'bold ':'')+sz+'px '+fonts[o.font]+', notosansdevanagari, sans-serif'
let max=Math.max(...lines.map(l=>c.measureText(l).width),1);if(max>w)c.scale(w/max,1)
if(o.shadow){c.shadowColor='#0008';c.shadowBlur=6;c.shadowOffsetY=3}
if(o.label){c.fillStyle=o.label;c.fillRect(-max/2-12,-h/2,max+24,h);c.fillStyle=o.color}
lines.forEach((s,i)=>{const baseline=-h/2+sz*(i+.83);if(o.outline){c.lineWidth=sz*.06;c.strokeStyle='#16161a';c.strokeText(s,0,baseline)}c.fillText(s,0,baseline)})
}else{c.translate(-w/2,-h/2);if(o.kind=='photo')drawPhoto(c,o,w,h);else drawElement(c,o,w,h)}
c.restore()
}
function render(canvas,p,index,width=1080,count=1,even=false){
const h=even?Math.round(width*H(p)/2000)*2:Math.round(width*H(p)/1000)
if(canvas.width!=width*count||canvas.height!=h){canvas.width=width*count;canvas.height=h}
let c=canvas.getContext('2d');c.setTransform(1,0,0,1,0,0);c.setTransform(width/1000,0,0,h/H(p),-width*index,0);backdrop(c,p)
c.imageSmoothingQuality='high'
for(let o of p.layers){let g=geom(o,p),s=(Math.abs(Math.cos(g.r))*g.w+Math.abs(Math.sin(g.r))*g.h)/2+45;if(g.x+s>index*1000&&g.x-s<(index+count)*1000)draw(c,o,p)}
return canvas
}
