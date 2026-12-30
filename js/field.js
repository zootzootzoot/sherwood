// The compass and world map use the same north-up coordinates and road graph.
// Render once per stop, rather than regenerating the terrain every clock tick.
{
const G=WI, U=G.ui, maps=new Map();
U.compass=p=>{
  if(maps.has(p.i)) return maps.get(p.i);
  const pos=o=>[Math.round(80+(p.y-o.y)*.083),Math.round(80+(p.x-o.x)*.083)];
  let roads='', points='', trees='', seed=p.i+182;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<95;i++) {
    const x=Math.round(160*r()),y=Math.round(160*r());
    trees+=`<path transform="translate(${x} ${y}) scale(${(.4+r()*.8).toFixed(2)})" d="M0 -9l-4 7 2 -1 -4 7 6 -2 6 2 -4 -7 2 1Z" fill="${i%3?'#314637':'#637043'}" stroke="#25372e" stroke-width=".8"/>`;
  }
  for(const o of G.PLACE){
    if(G.CONT[o.z]!==G.CONT[p.z]) continue;
    const [x,y]=pos(o); if(x< -100||x>260||y< -100||y>260) continue;
    for(const [i] of o.to){
      if(o.i>=i) continue;
      const [a,b]=pos(G.PLACE[i]);
      roads+=`M${x} ${y}Q${(x+a)/2+6} ${(y+b)/2-10} ${a} ${b}`;
    }
    points+=G.isInn(o)?`<path transform="translate(${x} ${y})" d="M-6 0L0 -6 6 0 5 5H-5Z" fill="#ffe396" stroke="#412d14" stroke-width="2"/>`:`<circle cx="${x}" cy="${y}" r="2.6" fill="#ffe9ad" stroke="#261b12"/>`;
  }
  const art=`<button class="compass" data-a="tab" data-v="map" aria-label="Open map"><svg viewBox="0 0 160 160" aria-hidden="true">
    <defs><radialGradient id="compassLight"><stop stop-color="#949357"/><stop offset="1" stop-color="#344733"/></radialGradient></defs>
    <circle cx="80" cy="80" r="80" fill="url(#compassLight)"/>${trees}
    <path d="${roads}" fill="none" stroke="#573c24" stroke-width="5"/><path d="${roads}" fill="none" stroke="#d8b575" stroke-width="2.5"/>${points}
    <circle cx="80" cy="80" r="74" stroke="#e0bc74" fill="none" stroke-dasharray="1 6.27" stroke-width="5"/>
    <circle cx="80" cy="80" r="13" fill="#141419af" stroke="#eecc6a"/>
    <path d="M80 68 88 89 80 85 72 89Z" fill="#fff4b4" stroke="#160d07" stroke-width="1.5"/>
  </svg><b>N</b></button>`;
  if(maps.size>20) maps.clear(); maps.set(p.i,art); return art;
};
U.field=c=>U.dock()&&c.trip&&c.act?.t==='road';

// Road hunts have two different rulesets. On orders, the plan rolls its own
// interrupt. Running is the only immediate response the traveller controls.
// Keep this off the panel so its 1s rebuild never swallows a tap mid-cast.
const warning=document.createElement('div');
warning.id='roadStrike'; warning.hidden=true;
warning.setAttribute('role','group'); warning.setAttribute('aria-label','Incoming heavy blow');
warning.innerHTML='<div><strong>Heavy blow</strong><b></b><small>Your plan will try to stop it</small></div>'+
  '<button type="button">Run <kbd>X</kbd></button><i></i>';
const flee=warning.querySelector('button'), time=warning.querySelector('b'), fill=warning.querySelector('i');
document.getElementById('app').append(warning);
let warned;
const roadCast=()=>{
  const c=U.c, f=c?.F;
  if(!G.online && !U.fighting && !U.sheet && !U.tailor && c && U.field(c) && G.road.busy(c) &&
    f.m.strikeAt!=null && !f.m.struck && f.m.hp>0 && f.m.strikeAt>f.t+(c.carry||0)) return f;
};
const shortcut=()=>U.shortcuts && !U.tabs.some(([, ,key])=>key==='X');
const updateStrike=()=>{
  const f=roadCast();
  const left=f && f.m.strikeAt-f.t-(U.c.carry||0);
  if(!(left>0)) {
    if(warned){warning.hidden=true; warned=null;}
    return;
  }
  warned=f; warning.hidden=false;
  warning.classList.toggle('urgent',left<=1);
  time.textContent=(Math.max(1,Math.ceil(left*10-1e-6))/10).toFixed(1)+'s';
  fill.style.transform='scaleX('+Math.min(1,left/3)+')';
  flee.disabled=f.tired>f.t;
  flee.firstChild.nodeValue=flee.disabled?'Cut off':'Run ';
  flee.lastChild.hidden=flee.disabled || !shortcut();
};
flee.onclick=()=>{
  // A queued tap must never run from the next creature.
  if(warned && roadCast()===warned && !flee.disabled) {
    U.order('flee').catch(e=>U.toast(e.message)).finally(()=>U.paint(1));
  }
};
document.addEventListener('keydown',e=>{
  if(!warned || e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey ||
     e.key.toUpperCase()!=='X' || !shortcut() || e.target.closest?.('dialog,input,textarea,select,[contenteditable]')) return;
  e.preventDefault(); flee.click();
});

// While fighting by hand, offer one equipped, instant response to the
// current target's visible cast. Use the same control and legality checks
// as a normal slot press. Never select another enemy or reveal a hidden one.
let cue;
const castOf=q=>q.F?.foes?.find(m=>m.side===q.b?.id)?.cast;
const counter=q=>{
  const K=globalThis.Combat, F=q?.F, foe=q?.b;
  const hero=F?.ally ? F.selected && K.at(F,F.selected) : F?.a;
  const cast=q && castOf(q);
  if(!hero || !q || q.mode!=='fight' || q.ended || q.M.live || !F?.foes || F.over || F.a.flee ||
    !foe?.cast || foe.stealth || foe.dead || foe.id!==(q.active || q.a).target || cast?.k!==foe.cast.ab ||
    cast.end-F.t<=K.STEP || !K.A[foe.cast.ab]?.spell) return;
  if(foe.cast.ab==='mcrush' && foe.dist>K.A.mcrush.range[1]+K.CAST_LEEWAY) return;
  const can=s=>{
    if(!s?.can || !q.el(s.id)) return false;
    const a=K.A[s.id];
    if(!a || a.cast || a.thrown || a.near || (hero.C.shapes && a.form && a.form!==hero.form)) return false;
    if(!a.kick && a.cc?.[0]!=='stun') return false;
    return K.can(F,hero,s.id) && K.worth(F,hero,s.id);
  };
  const slots=(q.active || q.a).slots;
  return slots.find(s=>s && K.A[s.id]?.kick && can(s)) || slots.find(can);
};
const updateCounter=()=>{
  const q=!G.online && U.fighting && U.c?.trip?.pull && G.fights.now;
  const slot=q && counter(q);
  if(cue && slot && cue.q===q && cue.cast===castOf(q) && slot.id===cue.id) return;
  if(cue) {
    cue.slot.classList.remove('roadCounter');
    cue.button.remove(); cue=null;
  }
  if(!slot) return;
  const bar=document.getElementById('d-cast');
  if(!bar) return;
  const id=slot.id, cast=castOf(q), source=q.el(id), button=document.createElement('button');
  button.type='button'; button.className='roadStop';
  const action=Combat.A[id].kick?'Interrupt':'Stun', name=Slots.name(id);
  button.textContent=action;
  button.setAttribute('aria-label',action+' with '+name);
  button.title=action+' with '+name;
  const key=source.querySelector('kbd');
  if(key) button.append(key.cloneNode(true));
  button.onclick=()=>{
    if(G.fights.now===q && castOf(q)===cast && counter(q)?.id===id) q.use(id);
  };
  bar.querySelector('small').before(button);
  source.classList.add('roadCounter');
  cue={q,cast,id,button,slot:source};
};
const refresh=U.live;
U.live=()=>{ refresh(); updateStrike(); updateCounter(); };
}
