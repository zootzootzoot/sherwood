// A second view of the live clearing. Only the existing proximity command
// opens it. The simulation, patrols and incoming combat continue underneath.
{
const G=WI,U=G.ui,X=G.road;
const types={poi:['Places','◆'],node:['Nodes','✦'],mob:['Mobs','▼'],ally:['Allies','✚'],enemy:['Enemies','⚔']};
const layer=document.createElement('section');
layer.id='survey';layer.hidden=true;
layer.setAttribute('aria-label','Scouting shrine');
layer.innerHTML=`<header><small>Scouting shrine</small><h2></h2><button type="button" aria-label="Leave shrine">×</button></header>
  <div class="sightings"></div><footer>
  <output>Choose a marker to track on foot</output>
  <div class="filters">${Object.entries(types).map(([k,[name,icon]])=>
    `<button type="button" data-kind="${k}" aria-pressed="true"><i>${icon}</i>${name}</button>`).join('')}</div>
  <button type="button" class="report">Area details ›</button><button type="button" class="return">Return to ground</button>
  </footer>`;
document.body.append(layer);
const markers=layer.querySelector('.sightings'),caption=layer.querySelector('output');
const filters=new Set(Object.keys(types)),buttons=new Map();
let tracked=null,here=null,zoom=0,elapsed=0,selected=null;
const near=c=>c?.trip?.roam&&X.roamPoints(c).some(p=>p.kind==='scout'&&Math.hypot(c.trip.roam.x-p.x,c.trip.roam.z-p.z)<=3);
function close(){
  here=null;selected=null;layer.hidden=true;document.body.classList.remove('surveying');
  markers.replaceChildren();buttons.clear();
}
function open(c){
  if(!near(c)||!c.trip.roam.scouted||U.fighting||!G.stage.on)return;
  here={id:c.id,since:c.trip.since,at:c.trip.at};
  selected=tracked?.key||null;elapsed=1;caption.textContent='Choose a marker to track on foot';
  layer.querySelector('h2').textContent=G.t(G.PLACE[here.at].n);
  for(const b of layer.querySelectorAll('.filters button')){
    const k=b.dataset.kind;
    const reason=k==='enemy'?'Enemy positions are hidden':k==='ally'&&!G.online?.account?'Allies require a multiplayer realm':'';
    if(reason){b.dataset.note=reason;b.setAttribute('aria-pressed','false');b.title=reason;}
  }
  layer.hidden=false;document.body.classList.add('surveying');
  layer.querySelector('header button').focus({preventScroll:true});
}
function points(c,r){
  const out=[{key:'me',x:r.x,z:r.z,name:'You',kind:'me'}];
  const add=(kind,key,p,name)=>{
    if(filters.has(kind)&&Number.isFinite(p.x)&&Number.isFinite(p.z))
      out.push({kind,key:kind+key,x:p.x,z:p.z,name});
  };
  for(const p of X.roamPoints(c))if(p.kind!=='quarry'&&p.kind!=='scout')add('poi',p.kind,p,'Signpost');
  for(const p of G.fieldDetails.landmarks(c,r,65))add('poi',p.id,p,p.name);
  for(const p of G.fieldDetails.nodes(c,r,65))if(p.available)add('node',p.id,p,p.name+' · '+p.profession+' '+p.skill);
  const pack=X.visiblePack(c);
  if(pack.battle)add('mob','guard',pack.battle.mob,G.t(pack.battle.mob.n));
  else X.senses(c,pack.m).forEach((p,i)=>add('mob','guard'+i,p,G.t(pack.m[i].n)));
  for(const p of X.neighbors(c,r))add('mob',p.id,p.battle?.mob||p,G.t(p.n));
  // Never query accounts, stalking rolls, or positions outside the normal feed.
  for(const p of G.explore.peers(c))if(p.id!==c.id&&p.f&&!p.hidden&&!p.stealth)
    add(p.f===c.f?'ally':'enemy',p.id,p,p.name);
  return out;
}
function plot(c,r){
  const visible=new Set(),counts={};
  for(const p of points(c,r)){
    const at=G.stage.fieldScreen(p.x,p.z);
    if(!at||at.x<14||at.x>innerWidth-14||at.y<68||at.y>innerHeight-133)continue;
    visible.add(p.key);counts[p.kind]=(counts[p.kind]||0)+1;
    let b=buttons.get(p.key);
    if(!b){
      b=document.createElement('button');b.type='button';b.dataset.kind=p.kind;
      b.textContent=types[p.kind]?.[1]||'◈';b.dataset.key=p.key;
      buttons.set(p.key,b);markers.append(b);
    }
    b.style.transform='translate('+Math.round(at.x)+'px,'+Math.round(at.y)+'px)';
    b.title=p.name+' · '+Math.round(Math.hypot(p.x-r.x,p.z-r.z))+' m';
    b.setAttribute('aria-label',b.title);
    b.classList.toggle('chosen',p.key===selected);
    if(p.key===selected)caption.textContent=b.title;
  }
  for(const [key,b] of buttons)if(!visible.has(key)){b.remove();buttons.delete(key);}
  if(selected&&!visible.has(selected)){selected=null;caption.textContent='Choose a marker to track on foot';}
  for(const b of layer.querySelectorAll('.filters button'))b.dataset.count=counts[b.dataset.kind]||0;
}
layer.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.key){
    selected=selected===b.dataset.key||b.dataset.key==='me'?null:b.dataset.key;
    tracked=selected?{...here,key:selected}:null;
    caption.textContent=selected?b.title:'Tracking cleared';elapsed=1;return;
  }
  const k=b.dataset.kind;
  if(k){
    if(b.dataset.note){caption.textContent=b.dataset.note;return;}
    if(filters.has(k))filters.delete(k);else filters.add(k);
    b.setAttribute('aria-pressed',filters.has(k));selected=null;
    caption.textContent=types[k][0]+(filters.has(k)?' shown':' hidden');
    if(k==='enemy'||k==='ally'){
      if(!G.online)caption.textContent='Player sightings require a multiplayer realm';
      else if(filters.has(k))caption.textContent='Showing visible '+types[k][0].toLowerCase()+' only';
    }
    elapsed=1;return;
  }
  close();
  if(b.classList.contains('report'))U.show('scout');
};
window.addEventListener('keydown',e=>{
  if(here&&e.key==='Escape'){e.preventDefault();close();}
},true);
U.acts.clearTrack=()=>{tracked=null;};
G.shrine={
  target(c,r){
    if(!tracked)return;
    if(tracked.id!==c.id||tracked.at!==c.trip.at||tracked.since!==c.trip.since)return tracked=null;
    const p=points(c,r).find(p=>p.key===tracked.key);
    if(!p)tracked=null;
    return p;
  },
  get active(){return !!here;},open,reset(){close();zoom=0;},
  camera(c,r,lens,dt){
    if(here&&(here.id!==c.id||here.since!==c.trip?.since||here.at!==c.trip?.at||!near(c)||U.sheet||U.fighting||c.trip.cue||c.trip.hunted))close();
    zoom=G.stage.calm?Number(!!here):Math.max(0,Math.min(1,zoom+dt*(here?1.25:-1.8)));
    const u=zoom*zoom*(3-2*zoom);
    lens.userData.airScale=1-.84*u;
    if(!u)return;
    const a=r.cameraYaw||0,yaw=(1-u)*Math.atan2(Math.sin(a),Math.cos(a));
    const x=r.x,z=r.z,y=.58;
    const dx=lens.position.x-x,dz=lens.position.z-z,dy=lens.position.y-y;
    const pitch=(1-u)*Math.atan2(dy,Math.hypot(dx,dz))+u*1.505;
    const dist=(1-u)*Math.hypot(dx,dy,dz)+u*55/(Math.tan(lens.fov*Math.PI/360)*Math.max(1,lens.aspect));
    const sx=Math.sin(yaw),sz=-Math.cos(yaw),ahead=(1-u)*.62;
    lens.position.set(x-dist*sx*Math.cos(pitch),y+dist*Math.sin(pitch),z-dist*sz*Math.cos(pitch));
    lens.lookAt(x+sx*ahead,y,z+sz*ahead);
    lens.updateMatrixWorld();
    elapsed+=dt;
    if(here&&zoom>=.99&&elapsed>.12){elapsed=0;plot(c,r);}
  }
};
}
