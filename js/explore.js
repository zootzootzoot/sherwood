// A visual prediction of the position on this expedition. Road commands alone
// can commit movement, begin combat or change the destination.
{
const G=globalThis.WI,U=G.ui;
const directions={KeyW:[0,-1],KeyA:[-1,0],KeyS:[0,1],KeyD:[1,0],
  ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]};
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
const keys=new Set();
let handoff=null, state=null, pointer=null, goal=null, frameId=0, acting=false;
const stick=document.createElement('div'), flag=document.createElement('div');
stick.id='fieldStick';stick.append(document.createElement('i'));flag.id='fieldGoal';
stick.hidden=flag.hidden=true;
document.body.append(stick,flag);
const open=c=>c?.trip?.roam && c.trip.phase==='work' && c.act?.t==='road' &&
  !G.road.busy(c) && U.dock() && !U.fighting && !U.tailor && !document.getElementById('app').hidden;
const free=c=>open(c)&&!acting&&!U.sheet&&!document.hidden&&!c.trip.cue&&!c.trip.hunted&&
  !document.querySelector('dialog[open],#kit.open');
const same=(s,c)=>s && c?.id===s.id && c.trip?.at===s.at && c.trip.since===s.since && c.trip.roam;
function cancel(){
  keys.clear();pointer=goal=null;stick.hidden=flag.hidden=true;
  if(state) state.moving=false;
}
function view(c){
  if(!open(c)){
    if(state){cancel();state=null;}
    return null;
  }
  if(state && state.id===c.id && state.since===c.trip.since && state.at!==c.trip.at){
    const a=G.road.origin(state.at),b=G.road.origin(c.trip.at);
    const dx=a.x-b.x,dz=a.z-b.z;
    if(a.world===b.world && Math.hypot(state.x+dx-c.trip.roam.x,state.z+dz-c.trip.roam.z)<5){
      state.at=c.trip.at;state.x+=dx;state.z+=dz;
      if(goal){goal.x+=dx;goal.z+=dz;}
    }
  }
  if(!same(state,c)){
    cancel();
    const {x,z}=c.trip.roam;
    state={id:c.id,at:c.trip.at,since:c.trip.since,x,z,yaw:c.trip.roam.yaw??Math.PI,moving:false,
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
  const {x,z}=s;
  s.pending=U.road('roam',{op:'move',x,z}).then(error=>{
    if(!error){
      if(U.c?.trip?.phase==='fight'){
        if(state===s){cancel();state=null;}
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
const steerable=()=>!acting&&!U.sheet&&!document.hidden&&!U.tailor&&!U.fighting&&U.dock()&&
  document.getElementById('roadPad')&&!document.querySelector('dialog[open],#kit.open')&&
  G.road.canSteer(U.c);
// Hold only the gesture, never a destination. If a key or thumb is lifted
// before the realm confirms the handoff, the hero stays where they stopped.
async function takeOver(h){
  if(!steerable()||h.sent)return;
  h.sent=acting=true;
  const {id,trip:{since}}=U.c;
  try{
    await U.order('roam',{op:'steer'});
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
  if(!frameId)frameId=requestAnimationFrame(frame);
}
function frame(now){
  frameId=0;
  const c=U.c,s=view(c);
  if(!s)return watch(c);
  const dt=clamp((now-s.last)/1000,0,.2);
  s.last=now;
  if(!free(c)&&!handoff)stop();
  let dx=0,dz=0,distance=5*dt;
  if(goal){
    dx=goal.x-s.x;dz=goal.z-s.z;
    distance=Math.min(distance,Math.hypot(dx,dz));
    const screen=G.stage.fieldScreen?.(goal.x,goal.z);
    flag.hidden=!screen;
    if(screen)flag.style.transform='translate('+screen.x+'px,'+screen.y+'px)';
    if(distance<.015){goal=null;flag.hidden=true;}
  }else if(pointer?.drag){
    dx=pointer.dx;dz=pointer.dz;
    distance*=Math.min(1,Math.hypot(dx,dz)/36);
  }else for(const key of keys){dx+=directions[key][0];dz+=directions[key][1];}
  const length=Math.hypot(dx,dz),wasMoving=s.moving;
  s.moving=false;
  if(length>.001 && distance>0){
    const x=s.x+distance*dx/length,z=s.z+distance*dz/length;
    s.yaw=Math.atan2(dx,dz);
    if((x!==s.x||z!==s.z) && Math.hypot(x-c.trip.roam.x,z-c.trip.roam.z)<4.9){
      s.x=x;s.z=z;s.dirty=s.moving=true;
    }
  }
  if(s.dirty && (!s.moving || now-s.sent>=200))send(s);
  if(wasMoving&&!s.moving&&!G.online)U.save?.();
  U.updateExplore?.(c,s);
  frameId=requestAnimationFrame(frame);
}
U.acts.roam=async (value,c)=>{
  if(acting)return;
  const [op,id]=value.split(':');
  acting=true;
  try{
    cancel();await flush();
    if(U.c?.id!==c.id)return;
    await U.order('roam',(op==='travel'||op==='inn')?{op,place:Number(id)}:{op});
    if(op==='scout')U.show('scout');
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
G.explore={view,sync,exits,peers:c=>c._nearby||[]};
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
  if(Object.hasOwn(directions,e.code)){
    e.preventDefault();keys.add(e.code);goal=null;flag.hidden=true;
  }else if((e.code==='KeyE'||e.code==='Space'&&!e.target.closest?.('button'))&&U.shortcuts){
    e.preventDefault();
    if(!e.repeat)document.querySelector('[data-field-use]:not([disabled]):not([hidden])')?.click();
  }
},true);
window.addEventListener('keyup',e=>{keys.delete(e.code);handoff?.keys.delete(e.code);});
document.addEventListener('pointerdown',e=>{
  if(pointer||handoff||e.button!==0)return;
  const auto=e.target.closest?.('#roadPad')&&steerable();
  if(!auto&&(!free(U.c)||!e.target.closest?.('#fieldPad')))return;
  e.preventDefault();cancel();
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dz:0,drag:false};
  if(auto){handoff={keys:new Set(),pointer};pointer=null;}
  // The panel is repainted when the expedition changes. Capture on a stable
  // ancestor so the thumb can cross a control without triggering it.
  document.body.setPointerCapture(e.pointerId);
});
window.addEventListener('pointermove',e=>{
  const p=pointer||handoff?.pointer;
  if(!p||e.pointerId!==p.id)return;
  p.dx=e.clientX-p.x;p.dz=e.clientY-p.y;
  const len=Math.hypot(p.dx,p.dz);
  if(len>9)p.drag=true;
  if(!p.drag)return;
  if(handoff){takeOver(handoff);return;}
  stick.hidden=false;
  stick.style.transform='translate('+p.x+'px,'+p.y+'px)';
  const scale=Math.min(1,32/Math.max(1,len));
  stick.firstChild.style.transform='translate('+p.dx*scale+'px,'+p.dz*scale+'px)';
  if(len<7)p.dx=p.dz=0;
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,e=>{
  if(handoff?.pointer?.id===e.pointerId){
    handoff.pointer=null;
    if(!handoff.sent)handoff=null;
    return;
  }
  if(!pointer||e.pointerId!==pointer.id)return;
  if(name==='pointerup'&&!pointer.drag&&free(U.c)){
    const hit=G.stage.groundPoint?.(e.clientX,e.clientY);
    if(hit&&Number.isFinite(hit.x)&&Number.isFinite(hit.z))
      goal={x:hit.x,z:hit.z};
  }
  pointer=null;stick.hidden=true;
});
window.addEventListener('blur',stop);
window.addEventListener('pagehide',stop);
document.addEventListener('visibilitychange',stop);
}
