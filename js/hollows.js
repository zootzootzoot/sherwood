// A cave occupies isolated field coordinates, so proximity, saves, deposits
// and creature ownership use the same identifiers on both client and realm.
{
const G=globalThis.WI,X=G.road;
const site=2,door={x:-104,z:62},origin=X.origin(site);
const water=[
  {name:'Gemwater Lake',x:-17,z:62,a:34,b:33,y:.36,pier:true},
  {name:'Reed Pond',x:-71,z:131,a:16,b:12,y:3.2}
];
// A signed shoreline shared by the bed, water surface and walking test.
function shore(w,x,z){
  const u=(x-w.x)/w.a,v=(z-w.z)/w.b,t=Math.atan2(v,u);
  return (Math.hypot(u,v)-1+.066*Math.sin(t*3+.7)+.05*Math.cos(t*5))*w.b;
}
const deck=(x,z)=>Math.abs(x+17)<=1.55&&z>=23&&z<=42;
// Stations run upstream. Keep the water level constant inside both lakes.
const stations=[[76,-32,.36],[84,-41,.36],[89,-49,.75],[95,-48,1.22],
  [102,-56,1.9],[107,-61,2.38],[112,-60,2.77],[117,-63,3.2],[127,-68,3.2]];
function brook(z){
  if(z<76||z>127)return null;
  let i=1;
  while(z>stations[i][0])i++;
  const [a,u,h]=stations[i-1],[b,v,k]=stations[i],t=(z-a)/(b-a);
  return {x:u+(v-u)*t*t*(3-2*t),y:h+(k-h)*t,r:2.24+.27*Math.sin(z*.74)};
}
const bridges=[95,112].map(z=>({x:brook(z).x,z,y:brook(z).y+.72}));
function bridge(x,z){
  if(z>=93&&z<=114)return bridges.find(b=>Math.abs(z-b.z)<=1.55&&Math.abs(x-b.x)<=5);
}
const ruins=[[-145,-6,13],[-358,340,11]];
const glades=[[-207,76],[-450,23],[-164,-325]];
function reserve(x,z,tree){
  return !!bridge(x,z)||ruins.some(([a,b])=>Math.abs(x-a)<8&&Math.abs(z-b)<8)||
    tree&&(glades.some(([a,b])=>(x-a)**2+(z-b)**2<155)||
      (x+100)**2+(z-69)**2<55||(x+64)**2+(z-112)**2<150||(x+145)**2+(z-96)**2<35||
      (x>-92&&x<-40&&z>88&&z<101));
}
function wet(x,z,margin=0){
  const stream=brook(z);
  if(stream&&Math.abs(x-stream.x)<stream.r+margin&&(margin||!bridge(x,z)))return true;
  return water.some(w=>Math.abs(w.x-x)<w.a*1.2+margin&&Math.abs(w.z-z)<w.b*1.2+margin&&
    shore(w,x,z)<margin&&!(w.pier&&!margin&&deck(x,z)));
}
// Each level is a graph of chambers [east, south, radius] and winding
// galleries [from, to, half-width]. All offsets are metres from its landing.
const levels=[
  {name:'Lamplight Mine',base:30000,depth:3,
    rooms:[[0,0,7],[-2,-13,6],[-14,-21,9],[-28,-17,6],[-34,-29,8],[-29,-44,7],
      [-15,-50,10],[-2,-42,6],[9,-45,7],[18,-32,9],[13,-18,6],[1,-19,6],[-14,-66,8]],
    links:[[0,1,4],[1,2,4],[2,3,4],[3,4,3.7],[4,5,4],[5,6,4.5],[6,7,4],[7,8,4],
      [8,9,4.5],[9,10,4],[10,11,4],[11,1,4],[6,12,4]],
    ore:[[-19,-23,0],[19,-37,1]],mobs:[[-12,-20,12],[-31,-33,12],[15,-26,11],[-14,-49,17]],
    portals:[[0,3,'Leave mine',-1],[-14,-69,'Descend to the web dens',1]],chest:[-38,-28,12]},
  {name:'The Web Dens',base:30200,depth:15,
    rooms:[[0,0,7],[9,-11,6],[22,-12,8],[30,-24,7],[22,-36,10],[7,-33,6],
      [-1,-44,7],[-16,-44,9],[-25,-35,6],[-21,-21,9],[-8,-15,6],[7,-56,6],[19,-62,10]],
    links:[[0,1,4],[1,2,4],[2,3,4],[3,4,4.5],[4,5,4],[5,6,4],[6,7,4],[7,8,4],
      [8,9,4],[9,10,4],[10,0,4],[6,11,4],[11,12,4]],
    ore:[[26,-10,2],[-21,-47,3],[24,-61,4]],mobs:[[18,-12,11],[23,-34,11],[-19,-22,12],[-8,-44,11],[14,-59,11]],
    portals:[[0,3,'Climb to Lamplight Mine',0]],chest:[19,-67,25]}
];
// One ownership index per pair of floors. The indices persist in saves and
// the realm deposit key, so new regions must use a fresh number.
const caves=[{index:0,zone:'n_1',site,door,origin,levels,yaw:Math.PI/2}];
const caveIndex=new Map([[site,caves[0]]]);
const bySite=at=>caveIndex.get(at);
for(const [i,l] of levels.entries())Object.assign(l,{index:0,deep:i===1});
function cavern(index,site,x,z,sill,theme,names,inhabitants,mirror,bow){
  const o=X.origin(site),yaw=Math.atan2(-x,-z);
  // Carry ore, creatures, portals and chests through the same bend as
  // their chambers. The first landing stays at (0,0) on either floor.
  const shape=([u,v,...rest])=>[mirror*u+bow*Math.sin(v*.081),v,...rest];
  const pair=levels.map((l,i)=>({
    ...l,index,theme,name:names[i],base:l.base+index*400,
    rooms:l.rooms.map(shape),ore:l.ore.map(shape),chest:shape(l.chest),
    portals:l.portals.map(([u,v,label,to])=>shape([u,v,
      to<0?'Leave '+names[0]:(to?'Descend to ':'Climb to ')+names[to],to])),
    mobs:l.mobs.map(([u,v],j)=>shape([u,v,inhabitants[i][j%inhabitants[i].length]]))
  }));
  const c={index,site,zone:'n_'+(index+1),door:{x,z},origin:o,yaw,sill,levels:pair,theme,
    x:o.x+x,z:o.z+z};
  caves.push(c);caveIndex.set(site,c);
}
cavern(1,10,1,28,1,'ice',['The Rime Cut','Blueglass Vault'],[[55,61,66],[50,51,61]],-1,3);
cavern(2,17,43,22,1.6,'root',['Heartwood Hollow','The Mycelium'],[[82,83,88],[87,90,83]],1,-5);
cavern(3,25,-8,-35,.7,'wind',['The Bellows','Thunder Choir'],[[156,164,161],[153,169,152]],-1,-4);
cavern(4,32,31,28,1,'ember',['Cinder Gulch','The Kiln'],[[212,225,250],[228,251,225]],1,5);
cavern(5,41,-20,40,1.2,'copper',['Fortune Company Drift','The Crushing Floor'],[[265,273,261],[273,279,265]],-1,1);
cavern(6,45,1,-29,0,'silk',['Mourning Hollow','The Shroud'],[[295,301,300],[300,305,301]],1,2);
const level=(at,x)=>bySite(at)?.levels.find(l=>Math.abs(x-l.base)<80);
// The existing Lamplight terrace is part of Elmwood's terrain profile.
// New entrances face their local clearing and have a walkable stone sill.
function mouth(world,x,z){
  for(let i=1;i<caves.length;i++){
    const c=caves[i];
    if(c.origin.world===world&&Math.abs(x-c.x)<13&&Math.abs(z-c.z)<13)return c;
  }
}
function nearMouth(world,x,z,radius=9){
  const c=mouth(world,x,z);
  return !!c&&(x-c.x)**2+(z-c.z)**2<radius**2;
}
function mouthBed(world,x,z,height){
  // Cut a narrow ramp through the last fold of each hill. Keep flat
  // landings at the door, then blend the banks back into the hillside.
  for(let i=1;i<caves.length;i++){
    const m=caves[i];
    if(m.origin.world!==world||Math.abs(x-m.x)>52||Math.abs(z-m.z)>52)continue;
    const dx=x-m.origin.x,dz=z-m.origin.z,{x:u,z:v}=m.door;
    const len=Math.hypot(u,v),along=(dx*u+dz*v)/len,side=Math.abs(dx*v-dz*u)/len;
    if(side>=10||along<=0||along>=len+9)continue;
    const start=v>0?10:16;
    const t=Math.max(0,Math.min(1,(along-start)/(len-6-start)));
    const ramp=m.sill*t*t*(3-2*t);
    const k=Math.max(0,(side-2.6)/7.4,(along-len)/9);
    height=ramp+(height-ramp)*k*k*(3-2*k);
  }
  const c=mouth(world,x,z);
  if(!c)return height;
  const t=Math.min(1,Math.max(0,(Math.hypot(x-c.x,z-c.z)-6)/7));
  return c.sill+(height-c.sill)*t*t*(3-2*t);
}
function clearance(l,x,z){
  let d=-Infinity;
  for(const [u,v,r] of l.rooms)d=Math.max(d,r-Math.sqrt((u-x)**2+(v-z)**2));
  for(const [a,b,r] of l.links){
    const [u,v]=l.rooms[a],[i,j]=l.rooms[b],dx=i-u,dz=j-v;
    const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)));
    d=Math.max(d,r-Math.sqrt((x-u-t*dx)**2+(z-v-t*dz)**2));
  }
  return d+.34*Math.sin(.72*x+.19*z)+.23*Math.cos(.81*z-.26*x);
}
const floor=(l,x,z)=>-l.depth+z*.055+.34*Math.sin(x*.24+z*.16)+.2*Math.cos(z*.31);
function clear(l,x,z,u,v,pad=.55){
  const n=Math.ceil(Math.hypot(u-x,v-z)*3)||1;
  for(let i=1;i<=n;i++)if(clearance(l,x-l.base+(u-x)*i/n,z+(v-z)*i/n)<pad)return false;
  return true;
}
function step(at,a,b,x,z){
  const l=level(at,a);
  if(l)return level(at,x)===l&&clear(l,a,b,x,z);
  const o=X.origin(at);
  if(o.world!==origin.world)return true;
  const u=o.x-origin.x,v=o.z-origin.z;
  if(u+Math.min(a,x)>30||u+Math.max(a,x)<-95||
    v+Math.min(b,z)>150||v+Math.max(b,z)<20)return true;
  if(wet(u+a,v+b))return true; // Recover saves predating the shoreline.
  const n=Math.ceil(Math.hypot(x-a,z-b)*5)||1;
  for(let i=1;i<=n;i++)if(wet(u+a+(x-a)*i/n,v+b+(z-b)*i/n))return false;
  return true;
}
function residents(l,r,range){
  return l.mobs.flatMap(([u,z,m],i)=>{
    const x=l.base+u;
    if(Math.hypot(x-r.x,z-r.z)>Math.min(range,26)||!clear(l,r.x,r.z,x,z,.1))return [];
    const [,n,type,lvl]=G.MOB.find(row=>row?.[0]===m);
    return [{id:900000001+(l.index*2+Number(l.deep))*100+i,x,z,n,type,lvl,radius:type==='Beast'?4.5:5.5,yaw:Math.PI*.2,moving:false,speed:0}];
  });
}
// Draw a bounded population for the current cycle only. Reading a map,
// revisiting a floor or simulating a long absence never rolls extra chances.
// The quiet tail guarantees time between consecutive successful cycles.
function opportunity(l,t,kind){
  if(!Number.isFinite(t))return;
  const chest=kind==='chest',period=chest?900:300,start=Math.floor(t/period)*period;
  if(t-start>=(chest?600:240))return;
  const lane=3*l.index+(chest?0:1+Number(l.deep));
  let seed=(start/period)^Math.imul(lane+8,0x9e3779b1);
  seed=Math.imul(seed^(seed>>>16),0x7feb352d);
  seed=Math.imul(seed^(seed>>>15),0x846ca68b);
  const roll=((seed^(seed>>>16))>>>0)/4294967296;
  const chance=chest ? .4 : .75;
  if(roll>=chance)return;
  const index=Math.floor(roll/chance*(chest?levels.length:l.ore.length));
  if(chest&&index!==Number(l.deep))return;
  return {index,lane,start,end:start+period,key:'mine/'+lane+'/'+start};
}
function available(c,slot){
  return !!slot&&c?.mineTaken?.[slot.lane]!==slot.start&&!c?._spent?.has(slot.key)&&
    !X.deposits?.mineTaken?.(slot);
}
function claim(c,slot){
  if(!available(c,slot)||X.deposits&&!X.deposits.claimMine(slot))return false;
  (c.mineTaken||={})[slot.lane]=slot.start;
  return true;
}
function treasure(c,l){
  const slot=opportunity(l,c?.t,'chest');
  return available(c,slot)?slot:null;
}
function action(c,r){
  const cave=bySite(c.trip?.at);
  if(!r||!cave)return;
  const l=level(cave.site,r.x);
  if(!l)return Math.hypot(r.x-cave.door.x,r.z-cave.door.z)<=4?
    {label:'Enter '+cave.levels[0].name,to:0}:null;
  const u=r.x-l.base;
  for(const [x,z,label,to] of l.portals)if(Math.hypot(x-u,z-r.z)<3.3)return {label,to};
  const [x,z,gold]=l.chest;
  const slot=treasure(c,l);
  if(slot&&Math.hypot(x-u,z-r.z)<3)return {slot,label:'Open chest · '+gold+' copper',gold};
}
function use(c){
  const r=c.trip.roam,a=action(c,r);
  if(!a)return 'Move closer to the passage or chest.';
  if(X.patrolContact(c))return '';
  delete r.harvest;
  const cave=bySite(c.trip.at),l=level(cave.site,r.x);
  if(a.gold){
    if(!claim(c,a.slot))return 'That chest has been emptied.';
    c.gold+=a.gold;
    return '';
  }
  const dst=cave.levels[a.to],{door,yaw}=cave;
  const [x,z]=dst?(l?.deep?dst.rooms[12]:dst.rooms[0]):
    [door.x+2*Math.sin(yaw),door.z+2*Math.cos(yaw)];
  Object.assign(r,{x:x+(dst?.base||0),z,yaw:dst?Math.PI:yaw,moved:c.t,reserve:1.5});
  delete r.evaded;delete r.withdrew;
  return '';
}
G.hollows={caves,bySite,nearMouth,mouthBed,opportunity,available,claim,treasure,site,door,origin,levels,level,clearance,clear,floor,step,action,use,residents,water,shore,deck,wet,brook,bridge,bridges,ruins,glades,reserve};
}
