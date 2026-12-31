// Desktop presentation only. Windows render the same live views, commands and sheets.
{
const G=WI,U=G.ui,$=id=>document.getElementById(id),e=U.e;
const mq=matchMedia('(min-width:1300px) and (min-height:700px)');
const profile=()=>G.online?.account?'realm.'+(G.online.account.id??G.online.account.name):'solo';
const app=$('app');
app.insertAdjacentHTML('beforeend',`<div id="deskVitals"></div><aside id="deskObjective"></aside>
  <div id="deskWindows"></div><nav id="deskBar" aria-label="Adventure"></nav>`);
const layer=$('deskWindows'),bar=$('deskBar'),windows=new Map();
const config={
  gear:['Character',470,710],bags:['Bags',470,615],company:['Company',690,740],
  jobs:['Workshop',612,720],map:['World map',760,724],story:['Quest journal',450,605],
  social:['People',500,630],more:['Game menu',380,485]
};
const tabWindows={map:'map',chr:'gear',bags:'bags',soc:'social'};
const extras={company:'K',jobs:'N',story:'L'};
let owner,hero,prefs,drag,combat=false;
const battleViews=new Set(['map','gear','bags','story']);
const battleKeys=()=>combat?Slots.bindings():'';
// Preserve window positions and filters. Only inspection is available during a fight.
function inspect(w){
  w.el.toggleAttribute('data-inspect',combat);
  const hint=w.box.querySelector('.gearHint');
  if(hint)hint.textContent='Hover or focus to compare. Equipment changes resume after combat.';
  for(const b of w.box.querySelectorAll('[data-a],[data-c],[draggable=true]')){
    const action=b.dataset.a||b.dataset.c;
    if(['world','mapme','mapz','atlasLocate','bagSort','gearPair'].includes(action)||
       action==='set'&&b.dataset.v?.startsWith('bagCategory:'))continue;
    if(b.draggable)b.draggable=false;
    if(action==='item'||action==='worn')continue;
    if(b.matches('button,select,input,textarea'))b.disabled=true;
    else b.inert=true;
  }
}
// Item previews stay keyboard accessible without entering an equipment sheet.
layer.addEventListener('click',ev=>{
  if(combat&&ev.target.closest('[data-a=item],[data-a=worn]')){
    ev.preventDefault();ev.stopPropagation();
  }
},true);
function battle(on){
  combat=on;
  for(const w of windows.values()){
    w.box._h=null;
    if(on)inspect(w);
    else w.el.removeAttribute('data-inspect');
  }
  if(U.c)paint(U.c);
  layout();
}
const key=()=> 'sherwood.desktop.1.'+owner;
function save(){
  try{localStorage.setItem(key(),JSON.stringify(prefs));}catch{}
}
function restore(){
  owner=profile();
  let data;
  try{data=JSON.parse(localStorage.getItem(key()));}catch{}
  prefs={scale:[.85,1,1.15,1.3].includes(data?.scale)?data.scale:1,layout:data?.layout||{}};
  if(!prefs.layout||typeof prefs.layout!=='object')prefs.layout={};
  app.style.setProperty('--deskScale',prefs.scale);
}
function place(w){
  const [title,width,height]=config[w.id],s=prefs.scale,box=prefs.layout[w.id]||{};
  const vw=innerWidth/s,vh=innerHeight/s,margin=12;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const compact=document.documentElement.classList.contains('compactMenu');
  const bottom=combat?236:compact?24:78,top=combat?100:compact?54:0;
  const W=clamp(box.width||width,335,vw-24),H=clamp(box.height||height,230,vh-24-(bottom+top)/s);
  const left=['gear','jobs','map','social'].includes(w.id);
  const x=w.id==='more'?vw-W-margin:left?margin:vw-W-margin;
  const y=w.id==='more'?vh-H-82/s:Math.max(16,(vh-H-50/s)/2);
  Object.assign(w.el.style,{width:W+'px',height:H+'px',left:clamp(box.x??x,margin,vw-W-margin)+'px',
    top:clamp(box.y??y,margin+top/s,vh-H-bottom/s)+'px'});
  w.pin.setAttribute('aria-pressed',!!box.pin);
}
const layout=()=>windows.forEach(place);
function raise(w){
  windows.delete(w.id);windows.set(w.id,w);
  let z=0;
  for(const v of windows.values()){
    v.el.style.zIndex=++z;
    v.el.classList.toggle('deskFront',v===w);
  }
}
function close(id){
  const w=windows.get(id);
  if(!w)return;
  w.el.remove();windows.delete(id);
  if(windows.size)raise([...windows.values()].at(-1));
  if(drag?.w===w)drag=null;
  reflect();
}
function clear(all=false){
  for(const id of [...windows.keys()])if(all||!prefs.layout[id]?.pin)close(id);
}
function reset(){
  clear(true);prefs={scale:1,layout:{}};app.style.setProperty('--deskScale',1);save();
}
function tools(){
  const btn=(k,l)=>U.btn('deskRoute',k,l,'alt');
  return '<h3>Interface scale</h3><div class="btns">'+[.85,1,1.15,1.3].map(v=>
    U.btn('deskScale',v,Math.round(v*100)+'%',prefs.scale===v?'cta':'alt')).join('')+'</div>'+
    '<small>Scale the HUD and windows. Drag a title to move or the corner to resize. Pins stay open when you return to Road.</small>'+
    U.btn('deskReset','','Reset layout','alt')+
    '<h3>Adventures</h3><div class="btns">'+btn('dung','Dungeons')+btn('raid','Raids')+btn('camp','Campfire')+btn('log','Log')+'</div>'+
    '<h3>Hero & world</h3><div class="btns">'+btn('chr:rot','Fighting')+btn('chr:tal','Talents')+btn('chr:leg','Legacy')+btn('map:nearby','Nearby')+btn('map:war','War')+btn('soc:chat','Chat')+btn('soc:ranks','Rankings')+btn('soc:pvp','Battlegrounds')+'</div>'+
    U.btn('settings','','Settings & keys','alt')+U.btn('sheet','menu','Characters & account','alt');
}
function draw(w){
  if(!U.c||drag?.w===w||w.box.querySelector('input:focus,textarea:focus,select:focus,[contenteditable]:focus'))return;
  const v=w.id;
  const html=v==='more'?tools():v==='story'||v==='company'?U.sheets[v](U.c,w.param):U.views[v]?.(U.c);
  if(html==null)return;
  const active=w.box.contains(document.activeElement)?document.activeElement:null;
  const top=w.box.scrollTop;
  if(U.put(w.box,html)){
    w.box.scrollTop=top;
    if(active?.dataset.a)Array.from(w.box.querySelectorAll('[data-a]')).find(b=>
      b.dataset.a===active.dataset.a&&b.dataset.v===active.dataset.v)?.focus({preventScroll:true});
  }
  if(combat)inspect(w);
  U.after[v]?.(U.c);
}
function open(id,param){
  if(!mq.matches||!Object.hasOwn(config,id)||!U.c||combat&&!battleViews.has(id))return;
  if(U.sheet)U.close();
  if(id!=='more')close('more');
  // Avoid two copies of the same canvas when arriving from a legacy section.
  if(!U.dock()){U.tab='adv';U.sub.adv='now';}
  let w=windows.get(id);
  if(!w){
    const el=document.createElement('section');
    el.dataset.window=id;el.setAttribute('role','region');el.setAttribute('aria-label',config[id][0]);
    el.innerHTML=`<header class="deskTitle" tabindex="0" title="Arrow keys move · Shift + arrows resize">
      <strong>${config[id][0]}</strong><button class="deskPin" aria-label="Pin window" title="Keep open on Road">
      <svg viewBox="0 0 24 24"><path d="M7 3h10l-2 2v6l4 4H5l4-4V5zM12 15v7"/></svg></button>
      <button class="deskExit" aria-label="Close window" title="Close">×</button></header>
      <div class="deskBody"></div><div class="deskResize"></div>`;
    layer.append(el);
    w={id,el,box:el.querySelector('.deskBody'),pin:el.querySelector('.deskPin')};
    el.querySelector('.deskExit').onclick=()=>close(id);
    w.pin.onclick=()=>{
      const r=prefs.layout[id]??={};r.pin=!r.pin;place(w);save();
    };
    place(w);
  }
  if(param!==w.param)w.box.scrollTop=0;
  w.param=param;raise(w);draw(w);reflect();
}
function move(w,resize,dx,dy,base){
  const r=prefs.layout[w.id]??={};
  if(resize){
    r.x=base.x/prefs.scale;r.y=base.y/prefs.scale;
    dx=Math.min(dx,innerWidth-base.x-12*prefs.scale-base.width);
    dy=Math.min(dy,innerHeight-base.y-12*prefs.scale-78-base.height);
  }
  const [a,b]=resize?['width','height']:['x','y'];
  r[a]=(base[a]+dx)/prefs.scale;r[b]=(base[b]+dy)/prefs.scale;
  place(w);
}
layer.addEventListener('pointerdown',ev=>{
  const w=windows.get(ev.target.closest('[data-window]')?.dataset.window);
  if(!w||ev.button!==0)return;
  raise(w);
  if(!ev.target.matches('.deskTitle,.deskResize'))return;
  ev.preventDefault();
  drag={w,resize:ev.target.matches('.deskResize'),x:ev.clientX,y:ev.clientY,base:w.el.getBoundingClientRect()};
  layer.setPointerCapture(ev.pointerId);
});
layer.addEventListener('pointermove',ev=>{
  if(drag)move(drag.w,drag.resize,ev.clientX-drag.x,ev.clientY-drag.y,drag.base);
});
layer.addEventListener('lostpointercapture',()=>{if(drag){drag=null;save();U.paint(1);}});
layer.addEventListener('keydown',ev=>{
  const d={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[ev.key];
  if(!d||!ev.target.matches('.deskTitle'))return;
  ev.preventDefault();ev.stopPropagation();
  const w=windows.get(ev.target.parentNode.dataset.window);
  move(w,ev.shiftKey,...d,w.el.getBoundingClientRect());save();draw(w);
});
const paths={
  jobs:'M5 26 20 11m-6-5 5-4 11 11-5 5zM3 25l4 4m9-7h13l-4 4v3h-7v-3z',
  company:'M4 29V4q6-4 13 0t11 0v15q-5 4-11 0T4 19M15 8l2 4 4 1-4 1-2 4-1-4-4-1 4-1z',
  watch:'M1 16Q16-6 31 16 16 38 1 16ZM22 16a6 6 0 1 1-12 0 6 6 0 1 1 12 0',
  more:'M3 8h26M3 16h26M3 24h26'
};
const icon=id=>paths[id]?`<svg viewBox="0 0 32 32" aria-hidden="true" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`:G.emblem(id);
const items=[['adv','Road','Return to the world and close unpinned windows'],['map','Map','Browse places and routes'],['story','Journal','Review your current lead','log'],
  ['gear','Hero','Equipment and attributes','chr'],['bags','Bags','Inspect your inventory'],['company','Company','Plan a patrol and assign heroes'],
  ['jobs','Workshop','Manage professions and stock'],['mkt','Market','Trade, auctions and vendors'],['social','People','Chat, heroes and activity','soc'],
  ['watch','Watch','Observe your journey'],['more','More','Layout, combat, character and world tools']];
const hotkey=id=>{
  const normal=U.tabs.find(t=>(tabWindows[t[0]]||t[0])===id)?.[2];
  return normal||(U.tabs.some(t=>t[2]===extras[id])?'':extras[id]);
};
function reflect(){
  for(const b of bar.children){
    const id=b.dataset.v;
    b.setAttribute('aria-pressed',id==='adv'?U.dock()&&!windows.size:id==='mkt'?U.tab==='mkt':windows.has(id));
  }
}
function route(v){
  clear();
  if(v.includes(':'))U.acts.goto(v);
  else if(v==='adv'){U.tab='adv';U.sub.adv='now';}
  else U.acts.tab(v);
}
function toggle(id){
  if(combat&&id==='adv'){clear(true);return;}
  if(combat&&!battleViews.has(id))return;
  if(id==='adv'||id==='mkt')return route(id);
  if(id==='watch')return U.acts.deskWatch?.('',U.c);
  if(windows.has(id))close(id);else open(id);
}
function paint(c){
  if(owner!==profile()||hero!==c.id){
    clear(true);restore();hero=c.id;
  }
  document.body.classList.toggle('desktopUI',mq.matches);
  if(!mq.matches){clear(true);return;}
  const block=!combat&&!!(U.fighting||c.trip?.cue||c.trip?.hunted||c.F?.cue||c.F?.m?.windup);
  layer.hidden=block;
  for(const w of windows.values())w.el.hidden=combat&&!battleViews.has(w.id);
  const bound=battleKeys();
  U.put(bar,items.map(([id,label,tip,mark])=>{
    const disabled=combat&&id!=='adv'&&!battleViews.has(id);
    const key=U.shortcuts&&hotkey(id);
    const available=key&&!disabled&&!bound.includes(key);
    return `<button ${disabled?'disabled':''} data-a="${id==='watch'?'deskWatch':'desk'}" data-v="${id}" aria-label="${label}" data-hint="${tip}" ${available?'aria-keyshortcuts="'+key+'"':''}>${icon(mark||id)}<span>${label}</span>${key?'<kbd>'+e(key)+'</kbd>':''}</button>`;
  }).join(''));
  reflect();
  const stat=G.cur(c);
  const meter=(name,n,max)=>`<span aria-label="${name}"><i style="width:${Math.max(0,Math.min(100,100*n/max))}%"></i><b>${Math.ceil(n)} / ${max}</b></span>`;
  U.put($('deskVitals'),meter('Health',c.hp??stat.hp,stat.hp)+(stat.mana?meter('Mana',c.mp??stat.mana,stat.mana):''));
  U.put($('deskObjective'),U.desktopObjective?.(c)||'');
  if(!block)for(const w of windows.values())if(!w.el.hidden)draw(w);
}
U.desktop={get active(){return mq.matches;},open,close,reset,paint,profile,battle,layout};
Object.assign(U.acts,{desk:toggle,deskRoute:route,deskScale:v=>{
  prefs.scale=+v;app.style.setProperty('--deskScale',prefs.scale);layout();save();
},deskReset:reset});
const show=U.show;
U.show=(id,param)=>mq.matches&&['company','story'].includes(id)?open(id,param):show(id,param);
const tab=U.acts.tab;
U.acts.tab=id=>mq.matches&&tabWindows[id]?toggle(tabWindows[id]):tab(id);
const sub=U.acts.sub;
U.acts.sub=v=>mq.matches&&['gear','bags','jobs','map'].includes(v)?open(v):sub(v);
const go=U.acts.goto;
U.acts.goto=v=>{
  if(mq.matches&&v==='chr:jobs')return open('jobs');
  if(mq.matches&&v==='map:map')return open('map');
  if(mq.matches&&v==='chr:bags')return open('bags');
  if(mq.matches&&v==='chr:gear')return open('gear');
  if(mq.matches)clear();
  go(v);
};
document.addEventListener('keydown',ev=>{
  if(!mq.matches||ev.defaultPrevented||ev.isComposing||ev.metaKey||ev.ctrlKey||ev.altKey||!U.c||app.hidden||U.fighting&&!combat||
    U.hold||U.tailor||U.sheet||G.shrine?.active||document.body.classList.contains('deskWatching')||
    ev.target.closest?.('input,textarea,select,[contenteditable],dialog,#kit')||document.querySelector('#kit.open,dialog[open]')||!combat&&$('duel'))return;
  const key=ev.key.toUpperCase();
  const id=U.shortcuts&&items.find(([id])=>hotkey(id)===key)?.[0];
  const front=[...windows.values()].findLast(w=>!w.el.hidden);
  if(combat&&key!=='ESCAPE'&&(!battleViews.has(id)&&id!=='adv'||battleKeys().includes(key)))return;
  if(key==='ESCAPE'&&front){
    if(!ev.repeat)close(front.id);
  }else if(id&&!((U.field(U.c)||U.c.fly)&&'WASDEJ'.includes(key))){
    if(!ev.repeat)toggle(id);
  }else return;
  ev.preventDefault();ev.stopImmediatePropagation();U.paint(1);
},true);
window.addEventListener('resize',layout);
restore();
}
