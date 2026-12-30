const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const paths={
video:'M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M16 10l6-4v12l-6-4',
templates:'M3 3h7v8H3zM14 3h7v5h-7zM3 15h7v6H3zM14 12h7v9h-7z',
photos:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2zM3 17l5-5 4 4 3-3 6 6M17 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
text:'M4 7V4h16v3M12 4v16m-4 0h8',
elements:'M12 2l5 8H7zM3 14h7v7H3zM22 17.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
background:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2zM3 10l7-7M3 17 17 3M6 21 21 6M13 21l8-8M20 21l1-1',
layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3v.1',
cloud:'M7 19H6a5 5 0 0 1-1-10 7 7 0 0 1 13-1 5.5 5.5 0 0 1 1 11h-2m-9-5 3 3 5-6',
down:'M6 9l6 6 6-6',undo:'M8 5 3 10l5 5m-5-5h11q7 0 7 8',redo:'M16 5l5 5-5 5m5-5H10q-7 0-7 8',
eye:'M2 12Q12-4 22 12 12 28 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
download:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
pointer:'M5 3l15 10-7 1-4 7z',hand:'M7 12V6a1.7 1.7 0 0 1 3.4 0v4-6a1.7 1.7 0 0 1 3.4 0v6-5a1.7 1.7 0 0 1 3.4 0v6-3a1.7 1.7 0 0 1 3.4 0v6q0 8-7 8-4 0-6-3l-5-7q0-3 2-2l3 3',
minus:'M5 12h14',plus:'M5 12h14M12 5v14',fit:'M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4M7 8h10v8H7z',expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
collapse:'M4 3h16q2 0 2 2v14q0 2-2 2H4q-2 0-2-2V5q0-2 2-2M15 3v18m-5-12-3 3 3 3',
close:'M6 6l12 12M18 6 6 18',slides:'M6 4h12v16H6zM2 6v12M22 6v12',portrait:'M7 2.5h10q2 0 2 2v15q0 2-2 2H7q-2 0-2-2v-15q0-2 2-2z',
more:'M5 12h.1m6.9 0h.1m6.9 0h.1',shuffle:'M3 6h3q3 0 6 6t6 6h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
upload:'M12 16V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
copy:'M8 8h13v13H8zM4 16H3V3h13v1',
adjust:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 0-4 0 2 2 0 1 0 4 0m6 10a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',unlock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0',check:'M4 12l5 5L20 6',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',edit:'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4'
}
const icon=n=>n?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(n=='more'?3.3:1.7)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[n]+'"/></svg>':''
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x])
const btn=(act,txt='',ic='',cl='',tip='')=>'<button class="'+cl+'" data-act="'+act+'" title="'+esc(tip||txt||act)+'">'+icon(ic)+esc(txt)+'</button>'
const sep='<i class="sep"></i>', mobile=()=>matchMedia('(max-width:810px)').matches
$$('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i))
const tabs=['Templates','Photos','Text','Elements','Background','Layers']
$('nav').innerHTML=tabs.map(t=>btn(t,t,t.toLowerCase())).join('')+'<div class="spacer"></div>'+btn('help','Help','help')
const menu=$('#menu'),dialog=$('dialog')
function popup(el,html){menu.innerHTML=html;menu.hidden=false;let r=el.getBoundingClientRect();menu.style.left=clamp(r.left,8,innerWidth-menu.offsetWidth-8)+'px';menu.style.top=(r.bottom+menu.offsetHeight+6<innerHeight?r.bottom+6:Math.max(5,r.top-menu.offsetHeight-6))+'px'}
function modal(title,html){dialog.innerHTML='<div class="row"><h2>'+esc(title)+'</h2>'+btn('dismiss','','close')+'</div>'+html;if(!dialog.open)dialog.showModal()}
let toastTimer
function toast(msg){let t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3400)}
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))menu.hidden=true})
dialog.onclick=e=>{if(e.target==dialog&&e.clientX<dialog.getBoundingClientRect().left||e.target==dialog&&e.clientX>dialog.getBoundingClientRect().right)dialog.close()}
const options=(list,key)=>list.map((v,i)=>'<option value="'+i+'" '+(i==key?'selected':'')+'>'+esc(v)+'</option>').join('')

