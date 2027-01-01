// A visual prediction of the position on this expedition. Road commands alone
// can commit movement, begin combat or change the destination.
{
const G=globalThis.WI,U=G.ui;
const directions={KeyW:[0,-1],KeyA:[-1,0],KeyS:[0,1],KeyD:[1,0]};
const arrows={ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]};
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
const keys=new Set(),pan=new Set();
let orbitPointer=null, mouse=null, handoff=null, state=null, pointer=null, goal=null, frameId=0, acting=false;
const stick=document.createElement('div'), flag=document.createElement('div');
stick.id='fieldStick';stick.append(document.createElement('i'));flag.id='fieldGoal';
stick.hidden=flag.hidden=true;
document.body.append(stick,flag);
const open=c=>c?.trip?.roam && c.trip.phase==='work' && c.act?.t==='road' &&
  !G.road.busy(c) && U.dock() && !U.fighting && !U.tailor && !document.getElementById('app').hidden;
const free=c=>open(c)&&!G.shrine?.active&&!acting&&!U.sheet&&!document.hidden&&!c.trip.cue&&!c.trip.hunted&&
  !document.querySelector('dialog[open],#kit.open');
const same=(s,c)=>s && c?.id===s.id && c.trip?.at===s.at && c.trip.since===s.since && c.trip.roam;
function cancel(){
  keys.clear();pan.clear();orbitPointer=mouse=pointer=goal=null;stick.hidden=flag.hidden=true;
  if(state){state.run=null;state.moving=false;state.target=null;}
}
// Keep only the camera between field modes. Movement and target orders expire.
let lastCamera;
function camera(c){
  const a=state||lastCamera;
  return a&&a.id===c?.id&&a.since===c.trip?.since
    ?{cameraYaw:a.cameraYaw,cameraPitch:a.cameraPitch,cameraZoom:a.cameraZoom}
    :{cameraYaw:G.road.pier(c)?.side*Math.PI/2||0,cameraPitch:G.cities?.local(c) ? .30 :
      G.terrain?.desktopPitch(c?.trip?.at,globalThis.innerWidth,globalThis.innerHeight)??.56};
}
function leaveField(){
  if(!state)return;
  lastCamera={id:state.id,since:state.since,cameraYaw:state.cameraYaw,cameraPitch:state.cameraPitch,cameraZoom:state.cameraZoom};
  cancel();state=null;
}
function view(c){
  if(!open(c)){
    leaveField();
    return null;
  }
  if(state && state.id===c.id && state.since===c.trip.since && state.at!==c.trip.at){
    const a=G.road.origin(state.at),b=G.road.origin(c.trip.at);
    const dx=a.x-b.x,dz=a.z-b.z;
    if(a.world===b.world && Math.hypot(state.x+dx-c.trip.roam.x,state.z+dz-c.trip.roam.z)<5){
      if(state.target?.site||state.target?.id==='primary')state.target=null;
      state.at=c.trip.at;state.x+=dx;state.z+=dz;
      if(goal){goal.x+=dx;goal.z+=dz;}
    }
  }
  if(!same(state,c)){
    cancel();
    const {x,z}=c.trip.roam;
    state={...camera(c),id:c.id,at:c.trip.at,since:c.trip.since,x,z,yaw:c.trip.roam.yaw??Math.PI,moving:false,
      last:performance.now(),sent:0,dirty:false,pending:null};
  }
  return state;
}
// Send one absolute sample at a time. A slow connection cannot build up a
// trail of stale moves or run a command after the player changed trips.
function send(s){
  if(s.pending)return s.pending;
  if(!s.dirty||!same(s,U.c))return;
  s.sent=performance.now();s.dirty=false;
  const {x,z}=s,yaw=Math.atan2(Math.sin(s.yaw),Math.cos(s.yaw));
  s.pending=U.road('roam',{op:'move',x,z,yaw}).then(error=>{
    if(!error){
      if(U.c?.trip?.phase==='fight'){
        if(state===s)leaveField();
        if(!G.online)U.save?.(1);
      }
      return;
    }
    if(state===s && same(s,U.c)){
      s.x=U.c.trip.roam.x;s.z=U.c.trip.roam.z;s.dirty=false;
      cancel();U.toast(error);
    }
  }).finally(()=>{s.pending=null;});
  return s.pending;
}
async function flush(){
  const s=state;
  if(!s)return;
  if(s.pending)await s.pending;
  if(s.dirty)await send(s);
}
function stop(){
  handoff=null;
  cancel();
  if(state?.dirty && !state.pending)send(state);
}
function watch(c){
  if(!G.road.watchRoad(c)||!U.dock()||U.fighting||U.tailor||document.hidden||
      document.getElementById('app').hidden)return;
  U.updateWalk?.(c,G.road.walkPose(c));
  if(!frameId)frameId=requestAnimationFrame(frame);
}
// A join can finish between the click and the realm receiving it. The
// existing enter command works both on that approach and at its stop.
function roadAction(c){
  if(!G.stage?.on||!c?.trip)return;
  if(G.road.canRoam(c))return 'enter';
  if(G.road.canSteer(c))return c.trip.approach?.stop?'enter':'steer';
}
const roadReady=()=>!acting&&!U.sheet&&!document.hidden&&!U.tailor&&!U.fighting&&U.dock()&&
  !document.getElementById('app').hidden&&!document.querySelector('dialog[open],#kit.open,body.deskWatching');
const roadVisible=()=>roadReady()&&document.getElementById('roadPad')&&G.road.watchRoad(U.c);
const steerable=()=>roadReady()&&roadAction(U.c);
// Hold only the gesture, never a destination. If a key or thumb is lifted
// before the realm confirms the handoff, the hero stays where they stopped.
async function takeOver(h){
  const op=steerable();
  if(!op||h.sent)return;
  h.sent=acting=true;
  const {id,trip:{since}}=U.c;
  try{
    await U.order('roam',{op});
    if(id!==U.c?.id||since!==U.c.trip?.since)return;
    U.stage();U.paint(1);
    const s=view(U.c);
    if(handoff===h&&s&&!U.sheet&&!document.hidden){
      pointer=h.pointer;
      for(const k of h.keys)keys.add(k);
    }
  }catch(err){U.toast(err.message);}
  finally{acting=false;if(handoff===h)handoff=null;}
}
function sync(c){
  const s=view(c);
  if(!s)return watch(c);
  if(!free(c)&&!handoff)stop();
  U.updateExplore?.(c,s);
  displayTarget(s,c);
  if(!frameId)frameId=requestAnimationFrame(frame);
}
// A stationary touch on terrain sets a world heading, independent of later
// camera motion. Never turn a two-thumb gesture or a monster tap into a run.
U.acts.stopRun=()=>{if(state)state.run=null;};
function armRun(p,e){
  if(e.pointerType!=='touch'||p.road||!e.isPrimary||!free(U.c))return;
  if(mobAt(p.x,p.y))return;
  p.holdAt=performance.now()+500;
}
function startRun(p,s){
  p.holdAt=null;
  const hit=G.stage.groundPoint?.(p.x,p.y);
  if(!hit)return;
  const dx=hit.x-s.x,dz=hit.z-s.z;
  if(!Number.isFinite(dx+dz)||Math.hypot(dx,dz)<.15)return;
  keys.clear();goal=null;flag.hidden=true;
  s.run={dx,dz};
  p.held=true;
}
function frame(now){
  frameId=0;
  const c=U.c,s=view(c);
  if(!s)return watch(c);
  const dt=clamp((now-s.last)/1000,0,.2);
  s.last=now;
  if(!free(c)&&!handoff)stop();
  const press=pointer||orbitPointer;
  if(press?.holdAt&&!press.drag&&now>=press.holdAt)startRun(press,s);
  for(const key of pan)panCamera(s,key,dt);
  let dx=0,dz=0,distance=5*dt;
  // Follow just the selected spawn. A ground click still has a fixed endpoint.
  let tracked;
  if(goal?.aim){
    const a=goal.aim,v=a===s.target&&G.road.fieldTarget(c,a.id,a.index);
    if(!v||v.token!==a.token||now>=goal.until){
      goal=null;flag.hidden=true;
    }else{
      tracked=v;goal.x=v.point.x;goal.z=v.point.z;
    }
  }
  if(goal){
    dx=goal.x-s.x;dz=goal.z-s.z;
    distance=Math.min(distance,Math.hypot(dx,dz));
    const screen=G.stage.fieldScreen?.(goal.x,goal.z);
    flag.hidden=!screen;
    if(screen)flag.style.transform='translate('+screen.x+'px,'+screen.y+'px)';
    if(Math.hypot(dx,dz)<.015){
      if(goal.next&&s.dirty)send(s);
      else if(!s.pending){goal=goal.next||null;flag.hidden=true;}
    }
  }else if(pointer?.drag){
    const a=s.cameraYaw;
    dx=pointer.dx*Math.cos(a)-pointer.dz*Math.sin(a);
    dz=pointer.dx*Math.sin(a)+pointer.dz*Math.cos(a);
    distance*=Math.min(1,Math.hypot(dx,dz)/36);
  }else if(s.run){
    ({dx,dz}=s.run);
  }else if(mouse?.buttons===3){
    dx=Math.sin(s.cameraYaw);dz=-Math.cos(s.cameraYaw);
  }else{
    for(const key of keys){dx+=directions[key][0];dz+=directions[key][1];}
    const a=mouse?.buttons===1?mouse.heading:s.cameraYaw;
    [dx,dz]=[dx*Math.cos(a)-dz*Math.sin(a),dx*Math.sin(a)+dz*Math.cos(a)];
  }
  const length=Math.hypot(dx,dz),wasMoving=s.moving;
  s.moving=false;
  if(length>.001 && distance>0){
    const x=s.x+distance*dx/length,z=s.z+distance*dz/length;
    s.yaw=mouse?.buttons&2?Math.PI-s.cameraYaw:Math.atan2(dx,dz);
    if((x!==s.x||z!==s.z) && G.road.dryStep(s.at,s.x,s.z,x,z) && (!G.cities||G.cities.step(s.at,s.x,s.z,x,z)) && Math.hypot(x-c.trip.roam.x,z-c.trip.roam.z)<4.9){
      s.x=x;s.z=z;s.dirty=s.moving=true;
    }else if(s.run&&!s.pending)s.run=null;
  }
  if(s.dirty && (!s.moving&&!mouse || now-s.sent>=200))send(s);
  if(wasMoving&&!s.moving&&!G.online)U.save?.();
  if(s.moving||now-(s.instruments||0)>=80){
    U.updateExplore?.(c,s);
    s.instruments=now;
  }
  if(s.target||s.lastTarget){displayTarget(s,c,tracked);s.lastTarget=!!s.target;}
  frameId=requestAnimationFrame(frame);
}
const targets=(all=false)=>G.stage.fieldTargets?.(all)||[];
const sameTarget=(a,b)=>a&&b&&a.id===b.id&&(a.index||0)===(b.index||0);
function siteScreen(site){
  const point=G.stage.fieldScreen(site.x+(site.offsetX||0),site.z+(site.offsetZ||0),site.height);
  if(point&&point.x>=0&&point.x<=innerWidth&&point.y>=0&&point.y<=innerHeight)
    return {...point,radius:12};
}
function bearing(s,p){
  return Math.atan2(p.x-s.x,s.z-p.z)-s.cameraYaw;
}
function edgeArrow(s,p){
  const angle=bearing(s,p);
  return {x:innerWidth*(.5+.45*Math.sin(angle)),y:innerHeight*(.5-.35*Math.cos(angle)),
    radius:0,rotation:angle+Math.PI};
}
function keyboardTargets(){
  const c=U.c,s=view(c),list=[];
  function rank(hit,p,visible){
    const distance=Math.hypot(p.x-s.x,p.z-s.z);
    list.push({...hit,distance,visible,alignment:Math.cos(bearing(s,p))});
  }
  for(const site of U.fieldSites(c,s))rank(site,site,!!siteScreen(site));
  for(const hit of targets(true)){
    const v=G.road.fieldTarget(c,hit.id,hit.index);
    if(v)rank(hit,v.point,!hit.offscreen);
  }
  // Within the same tenth of a metre, favor the viewport, then the look direction.
  return list.sort((a,b)=>Math.round(a.distance*10)-Math.round(b.distance*10)||
    b.visible-a.visible||b.alignment-a.alignment);
}
function siteButton(aim){
  const b=document.querySelector('#fieldHUD [data-field-use]:not([hidden])');
  if(b?.dataset.site!==aim.site)return;
  const key=b.dataset.target||(['inn','node'].includes(aim.site)?b.dataset.v:aim.site);
  if(key===aim.id)return b;
}
function selectTarget(hit){
  const s=view(U.c);
  if(!s)return;
  goal=null;flag.hidden=true;
  const v=hit&&!hit.site&&G.road.fieldTarget(U.c,hit.id,hit.index);
  s.target=hit?.site?hit:v?{id:hit.id,index:hit.index||0,token:v.token}:null;
  displayTarget(s,U.c);
}
function displayTarget(s,c,tracked){
  const box=document.getElementById('fieldTarget');
  if(!box)return;
  const aim=s.target;
  if(!aim){box.hidden=true;return;}
  const button=box.querySelector('[data-a=fireField]'),name=box.querySelector('b');
  let hit,ability,action,label;
  if(aim.site){
    hit=siteScreen(aim)||edgeArrow(s,aim);
    const distance=Math.hypot(aim.x-s.x,aim.z-s.z);
    if(distance>40){s.target=null;box.hidden=true;return;}
    const use=siteButton(aim);
    action=use?use.firstElementChild.textContent:'Out of range';
    label=aim.name+' · '+Math.ceil(distance)+'m';
    button.disabled=!use||use.disabled;
  }else{
    hit=targets(true).find(p=>sameTarget(p,aim));
    const v=hit&&(tracked||G.road.fieldTarget(c,aim.id,aim.index));
    if(!v||v.token!==aim.token){s.target=null;box.hidden=true;return;}
    if(hit.offscreen)hit=edgeArrow(s,v.point);
    ability=v.ready?.ability;
    action=ability==='weapon'?'Shoot':ability?Slots.name(ability):
      v.options.length?'Out of range':'Approach';
    label=G.t(v.mob.n)+' · '+Math.ceil(v.distance*.9144)+'m';
    button.disabled=!ability&&!!v.options.length;
  }
  if(name.textContent!==label)name.textContent=label;
  if(button.textContent!==action)button.textContent=action;
  button.dataset.v=ability||'';
  box.hidden=false;
  const mark=box.querySelector('i'),bounds=box.getBoundingClientRect();
  const caption=hit.rotation==null?label:'';
  if(mark.dataset.caption!==caption)mark.dataset.caption=caption;
  mark.style.transform='translate('+(hit.x-bounds.left)+'px,'+(hit.y-hit.radius-bounds.top-12)+'px) rotate('+(hit.rotation||0)+'rad)';
}
U.acts.clearField=()=>selectTarget(null);
U.acts.fireField=async (ability,c)=>{
  const s=state,target=s?.target;
  if(!target||!free(c))return;
  if(target.site){
    U.updateExplore(c,s);
    return siteButton(target)?.click();
  }
  const v=G.road.fieldTarget(c,target.id,target.index);
  if(!v||target.token!==v.token)return selectTarget(null);
  if(!ability&&!v.options.length){
    s.run=null;
    goal={x:v.point.x,z:v.point.z,aim:target,until:performance.now()+12000};return;
  }
  if(!ability||v.ready?.ability!==ability)return;
  acting=true;
  try{
    cancel();await flush();
    if(!same(s,U.c)||!open(U.c))return;
    await U.order('roam',{op:'shoot',...target,ability});
    U.stage();
  }finally{acting=false;}
};
U.acts.street=(v,c)=>{
  const s=view(c),here=G.cities.local(c,s),dest=here?.town.doors[+v];
  if(!dest)return;
  const path=G.cities.path(here,dest);
  if(!path.length)return U.toast('Find a clear street first.');
  U.close();cancel();
  for(const p of path.reverse())goal={x:p.x+s.x-here.x,z:p.z+s.z-here.z,next:goal};
};
U.acts.roam=async (value,c)=>{
  if(acting)return;
  const [op,id]=value.split(':');
  acting=true;
  try{
    cancel();await flush();
    if(U.c?.id!==c.id)return;
    const service=op==='service'&&G.cities.local(U.c)?.door;
    const harvested=c.trip?.harvested||0,oldX=c.trip?.roam?.x,coins=c.gold;
    await U.order('roam',op==='harvest'?{op,id}:(op==='travel'||op==='inn')?{op,place:Number(id)}:{op});
    if(op==='passage'){
      const r=U.c.trip?.roam;
      if(r&&r.x!==oldX){
        state=null;
        lastCamera={id:c.id,since:U.c.trip.since,cameraYaw:Math.PI-r.yaw,cameraPitch:.34};
      }else if(U.c.gold>coins)U.toast('Found '+(U.c.gold-coins)+' copper');
    }
    if(service){
      if(service.i===4)U.show('fly');
      else if(service.i)U.acts.goto(['','mkt:browse','chr:jobs','mkt:shop'][service.i]);
    }
    if(op==='harvest'&&U.c.trip?.harvested>harvested)U.toast('Gathered '+G.t(id.split('/')[1]));
    if(op==='scout')G.shrine.open(U.c);
    else if(op==='travel')U.close();
    U.stage();
  }finally{acting=false;}
};
// Same orientation as the atlas (ui-map.js) and the Road compass.
// World +x points north and +y points west. Field -z is north.
function exits(c,physical=false){
  const here=G.PLACE[c.trip?.at];
  if(!here)return [];
  return here.to.flatMap(([id,distance])=>{
    const place=G.PLACE[id];
    if(!place || !physical && !(place.k==='wild'||G.welcome(c,place)))return [];
    const angle=(Math.atan2(here.y-place.y,place.x-here.x)+2*Math.PI)%(2*Math.PI);
    const oct=Math.round(angle*4/Math.PI)%8;
    return [{place,distance,angle,dir:['N','NE','E','SE','S','SW','W','NW'][oct],arrow:'↑↗→↘↓↙←↖'[oct]}];
  }).sort((a,b)=>a.angle-b.angle);
}
function sharedCamera(c){
  leaveField();
  return lastCamera={id:c.id,since:c.trip.since,...camera(c)};
}
function panCamera(s,key,dt){
  const [x,y]=arrows[key];
  s.cameraYaw+=x*dt*1.9;
  s.cameraPitch=clamp(s.cameraPitch+y*dt,.13,1.35);
}
function dragCamera(s,m,e){
  const dx=e.clientX-m.x,dy=e.clientY-m.y;
  if(!m.drag&&Math.hypot(dx,dy)<3)return false;
  m.drag=true;m.x=e.clientX;m.y=e.clientY;
  s.cameraYaw+=dx*.006;
  s.cameraPitch=clamp(s.cameraPitch+dy*.004,.13,1.35);
  return true;
}
G.explore={camera,sharedCamera,dragCamera,view,sync,exits,roadAction,peers:c=>c._nearby||[]};
window.addEventListener('wheel',e=>{
  if(!free(U.c)||e.ctrlKey||e.metaKey||!e.deltaY||!e.target.closest?.('#fieldPad,#fieldHUD'))return;
  e.preventDefault();
  const s=view(U.c),delta=clamp(e.deltaY*(e.deltaMode?32:1),-180,180);
  s.cameraZoom=clamp((s.cameraZoom||1)*Math.exp(-delta*.0014),.75,1.65);
},{passive:false});
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing||
      e.target.closest?.('input,textarea,select,[contenteditable]'))return;
  if(!free(U.c)){
    if(Object.hasOwn(directions,e.code)&&(handoff||!e.repeat&&steerable())){
      e.preventDefault();
      const h=handoff??={keys:new Set(),pointer:null};
      h.keys.add(e.code);takeOver(h);
    }
    return;
  }
  if(e.code==='Home'){
    e.preventDefault();view(U.c).cameraZoom=1;return;
  }
  if(Object.hasOwn(arrows,e.code)){
    if(e.target.closest?.('.deskTitle'))return;
    e.preventDefault();
    if(!e.repeat)panCamera(view(U.c),e.code,1/60);
    pan.add(e.code);return;
  }
  if(e.code==='Tab'&&!e.target.closest?.('button,a')){
    const list=keyboardTargets();
    if(!list.length)return;
    e.preventDefault();
    const i=list.findIndex(p=>sameTarget(p,state?.target));
    selectTarget(list[(i<0?(e.shiftKey?list.length-1:0):(i+(e.shiftKey?-1:1)+list.length)%list.length)]);
    return;
  }
  if(state?.run&&e.code==='Escape'){e.preventDefault();state.run=null;return;}
  if(state?.target&&e.code==='Escape'){e.preventDefault();selectTarget(null);return;}
  if((e.code==='Space'||e.code==='KeyJ'&&state?.target&&!state.target.site)&&!e.target.closest?.('button')){
    e.preventDefault();
    if(e.repeat)return;
    if(!state?.target){
      const nearest=keyboardTargets()[0];
      if(!nearest)return;
      selectTarget(nearest);
      // The first press selects a creature without committing to a fight.
      if(!nearest.site)return;
    }
    if(state.target?.site){
      U.updateExplore(U.c,state);
      siteButton(state.target)?.click();
      return;
    }
    document.querySelector('#fieldTarget [data-a=fireField]')?.click();
    return;
  }
  if(Object.hasOwn(directions,e.code)){
    e.preventDefault();keys.add(e.code);state.run=null;goal=null;flag.hidden=true;
  }else if(e.code==='KeyE'&&U.shortcuts){
    e.preventDefault();
    if(!e.repeat)document.querySelector('[data-field-use]:not([disabled]):not([hidden])')?.click();
  }
},true);
window.addEventListener('keyup',e=>{keys.delete(e.code);pan.delete(e.code);handoff?.keys.delete(e.code);});
// A mouse chord produces a single pointerdown/up pair. Read the buttons
// bitmask on every change so releasing either button stops forward travel.
function mouseButtons(e){
  const m=mouse;
  if(!m||!state)return;
  const buttons=e.buttons&3;
  if(buttons===m.buttons)return;
  if(buttons)m.drag=true;
  if(buttons===1)m.heading=state.cameraYaw;
  m.buttons=buttons;
  if(buttons&2){state.yaw=Math.PI-state.cameraYaw;state.dirty=true;}
}
window.addEventListener('mousedown',mouseButtons,true);
window.addEventListener('mouseup',mouseButtons,true);
window.addEventListener('contextmenu',e=>{
  if(mouse||orbitPointer?.mouseLook||e.target.closest?.('#fieldPad,#roadPad,#fieldHUD'))e.preventDefault();
},true);
function look(e){
  const m=mouse,s=state;
  if(!m||!s||m.id!==e.pointerId)return;
  mouseButtons(e);
  if(!m.buttons)return;
  if(!dragCamera(s,m,e))return;
  goal=null;flag.hidden=true;
  if(m.buttons&2){s.yaw=Math.PI-s.cameraYaw;s.dirty=true;}
}
const mobAt=(x,y)=>targets().find(p=>Math.hypot(x-p.x,y-p.y)<=p.radius);
function groundClick(e){
  const mob=mobAt(e.clientX,e.clientY);
  if(mob){
    if(sameTarget(state?.target,mob))document.querySelector('#fieldTarget [data-a=fireField]')?.click();
    else selectTarget(mob);
    return;
  }
  // A second finger can target without setting a walking destination.
  if(pointer&&pointer.id!==e.pointerId)return;
  if(state?.run){state.run=null;return;}
  if(state?.target&&!state.target.site)selectTarget(null);
  const hit=G.stage.groundPoint?.(e.clientX,e.clientY);
  if(hit&&Number.isFinite(hit.x)&&Number.isFinite(hit.z))goal={x:hit.x,z:hit.z};
}
// The pads use pointer events exclusively. Suppress Safari's native follow-up
// gesture here without swallowing menu clicks, text editing or scrolling.
document.addEventListener('touchend',e=>{
  if(e.cancelable&&e.target.closest?.('#fieldPad,#roadPad,#duel')&&!e.target.closest('button,input,select,textarea,a'))e.preventDefault();
},{passive:false});
document.addEventListener('pointerdown',e=>{
  // Road look never requests steering, even on a leg without a handoff.
  const road=e.target.closest?.('#roadPad')&&roadVisible();
  const thumb=e.pointerType==='touch'&&(pointer||e.clientX>=innerWidth/2);
  const mouseLook=road&&e.pointerType==='mouse'&&[0,2].includes(e.button);
  if(mouseLook||thumb&&(road||free(U.c)&&e.target.closest?.('#fieldPad'))){
    if(orbitPointer||mouse||handoff)return;
    e.preventDefault();
    const pose=road?sharedCamera(U.c):state;
    if(pointer)pointer.holdAt=null;
    orbitPointer={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false,road,mouseLook,pose};
    armRun(orbitPointer,e);
    document.body.setPointerCapture(e.pointerId);
    return;
  }
  if(pointer||mouse||handoff)return;
  if(e.pointerType==='mouse'&&free(U.c)&&e.target.closest?.('#fieldPad')&&[0,2].includes(e.button)){
    const s=view(U.c);
    s.run=null;
    mouse={id:e.pointerId,buttons:0,heading:s.cameraYaw,x:e.clientX,y:e.clientY,button:e.button,drag:false};
    mouse.buttons=e.buttons&3;
    if(e.button===2){s.yaw=Math.PI-s.cameraYaw;s.dirty=true;goal=null;flag.hidden=true;}
    document.body.setPointerCapture(e.pointerId);
    return;
  }
  if(e.button!==0)return;
  const auto=road&&G.road.canSteer(U.c);
  if(!auto&&(!free(U.c)||!e.target.closest?.('#fieldPad')))return;
  e.preventDefault();
  if(auto)cancel();
  else{keys.clear();goal=null;flag.hidden=true;}
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dz:0,drag:false};
  if(auto){handoff={keys:new Set(),pointer};pointer=null;}
  else if(orbitPointer)orbitPointer.holdAt=null;
  else armRun(pointer,e);
  // The panel is repainted when the expedition changes. Capture on a stable
  // ancestor so the thumb can cross a control without triggering it.
  document.body.setPointerCapture(e.pointerId);
});
window.addEventListener('pointermove',e=>{
  if(orbitPointer?.id===e.pointerId){
    const p=orbitPointer;
    const s=p.pose;
    if(p.road ? !roadVisible()||s!==lastCamera||s.id!==U.c.id||s.since!==U.c.trip.since
              : !s||s!==state||!free(U.c)){orbitPointer=null;return;}
    if(p.mouseLook)return dragCamera(s,p,e);
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!p.drag&&Math.hypot(dx,dy)<8)return;
    if(!p.road&&!p.drag)U.learnDrag?.('look');
    p.drag=true;p.x=e.clientX;p.y=e.clientY;
    s.cameraYaw+=dx*Math.PI/Math.max(300,Math.min(innerWidth,540));
    s.cameraPitch=clamp(s.cameraPitch+dy*.004,.13,1.35);
    return;
  }
  if(mouse)return look(e);
  const p=pointer||handoff?.pointer;
  if(!p||e.pointerId!==p.id)return;
  p.dx=e.clientX-p.x;p.dz=e.clientY-p.y;
  const len=Math.hypot(p.dx,p.dz);
  if(len>9){
    if(!p.drag&&!handoff)U.learnDrag?.('move');
    p.drag=true;
    if(state)state.run=null;
  }
  if(!p.drag)return;
  if(handoff){takeOver(handoff);return;}
  stick.hidden=false;
  stick.style.transform='translate('+p.x+'px,'+p.y+'px)';
  const scale=Math.min(1,32/Math.max(1,len));
  stick.firstChild.style.transform='translate('+p.dx*scale+'px,'+p.dz*scale+'px)';
  if(len<7)p.dx=p.dz=0;
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,e=>{
  if(orbitPointer?.id===e.pointerId){
    const p=orbitPointer;orbitPointer=null;
    if(p.held&&name==='pointercancel'&&state)state.run=null;
    if(name==='pointerup'&&!p.held&&!p.road&&!p.drag&&free(U.c))groundClick(e);
    return;
  }
  if(mouse?.id===e.pointerId){
    const m=mouse;mouse=null;
    if(name==='pointerup'&&!m.drag&&!m.button&&free(U.c))groundClick(e);
    if(m.drag&&state?.dirty)send(state);
    return;
  }
  if(handoff?.pointer?.id===e.pointerId){
    handoff.pointer=null;
    if(!handoff.sent)handoff=null;
    return;
  }
  if(!pointer||e.pointerId!==pointer.id)return;
  if(pointer.held&&name==='pointercancel'&&state)state.run=null;
  if(name==='pointerup'&&!pointer.held&&!pointer.drag&&!orbitPointer&&free(U.c)){
    groundClick(e);
  }
  pointer=null;stick.hidden=true;
});
window.addEventListener('blur',stop);
window.addEventListener('pagehide',stop);
document.addEventListener('visibilitychange',stop);
}
