// Pure atlas queries shared by the walking client and the realm. An exposed
// deposit is an existing gathering field slot, including its depletion key.
{
const G=globalThis.WI, X=G.road, yards=.9144, cache=new Map();
const crafts=['Mining','Herbalism','Fishing'];
const names={cart:'Lost provision cart',forge:'Prospector’s kiln',bell:'Wind chimes',bones:'Giant’s remains'};
const hash=(v)=>{
  v=Math.imul(v^(v>>>16),0x7feb352d);
  v=Math.imul(v^(v>>>15),0x846ca68b);
  return (v^(v>>>16))>>>0;
};

function bake(place){
  if(cache.has(place))return cache.get(place);
  const p=G.PLACE[place],o=X.origin(place),land=X.land(place);
  const nodes=[],landmarks=[],data={nodes,landmarks};
  const nearby=land.wild.filter(s=>s.id!==place&&Math.hypot(s.x-o.x,s.z-o.z)<215);
  const points=X.roamPoints({trip:{at:place}});
  const sign=points.find(a=>a.kind==='quarry').x>0?1:-1;
  const look=G.ZONE[p.z]?.look;
  const kind=place===4?'cart':['desert','plains','fire'].includes(look)?'bones':
    ['night','sky','hyjal','jungle'].includes(look)?'bell':
    look==='snow'||p.i%4===0?'forge':p.i%3===0?'bones':'cart';
  const marker=(kind,x,z,n)=>({id:place+'/'+kind,place,kind,x,z,name:n,seed:hash(place*353+x)});
  landmarks.push(marker(kind,-4.7*sign,-2.2,names[kind]));
  // Reserve space for the first approach and for other anchors. Use the
  // same distance convention as road.placeAt, including the 5 m road end.
  const owns=(x,z)=>{
    const d=x*x+(z-5)**2;
    return !nearby.some(s=>(s.x-o.x-x)**2+(s.z-o.z-z)**2<=d);
  };
  const tiers=crafts.map(prof=>G.NODES.filter(n=>n.p===prof&&n.lv<=p.lv+5));
  // Each field has six columns by four rows. One visible resource per
  // selected cell avoids a stack of every tier at the same coordinates.
  for(let i=0;i<24;i++){
    const seed=hash(place*293+i),core=({8:0,9:1,14:2,15:1})[i];
    if(core==null&&seed%3!==0)continue;
    const list=tiers[core??((seed>>>8)%3)];
    if(!list.length)continue;
    const n=list[core!=null&&p.lv<=5?0:list.length-1-((seed>>>13)%Math.min(3,list.length))];
    const field=X.field(place,n.n),s=field.sites[i],x=s.x*yards,z=5+s.y*yards;
    if(!owns(x,z)||points.some(a=>Math.hypot(a.x-x,a.z-z)<3))continue;
    nodes.push({x,z,place,index:i,id:field.key+'/'+i,resource:n.n,profession:n.p,skill:n.s,name:G.t(n.n),seed});
  }
  cache.set(place,data);
  return data;
}
function query(c,pose,range,at,key){
  const o=X.origin(at),result=[];
  if(!o||!pose||!Number.isFinite(range)||range<0)return result;
  const l=G.hollows?.level(at,pose.x);
  if(l){
    if(key!=='nodes')return [];
    const n=G.NODES.find(n=>n.p==='Mining'),field=X.field(at,n.n);
    const slot=G.hollows.opportunity(l,c.t,'ore');
    if(!G.hollows.available(c,slot))return [];
    for(const [u,z,index] of [l.ore[slot.index]]){
      const x=u+l.base,distance=Math.hypot(x-pose.x,z-pose.z),id=field.key+'/'+index;
      if(distance>range)continue;
      result.push({x,z,distance,place:at,index,id,slot,resource:n.n,profession:n.p,skill:n.s,name:G.t(n.n),seed:hash(index),
        missing:G.toolNeeded(c,n.p),trained:(c.prof?.[n.p]?.s||0)>=n.s,
        available:!(c.depleted?.[id]>c.t)&&!c._spent?.has(id)});
    }
    return result.sort((a,b)=>a.distance-b.distance);
  }
  const x=o.x+pose.x,z=o.z+pose.z;
  for(const s of X.land(at).wild){
    if(Math.abs(s.x-x)>range+85||Math.abs(s.z-z)>range+51)continue;
    const base=X.origin(s.id);
    for(const m of bake(s.id)[key]){
      const u=base.x-o.x+m.x,v=base.z-o.z+m.z,distance=Math.hypot(u-pose.x,v-pose.z);
      if(distance>range)continue;
      const value={...m,x:u,z:v,distance};
      if(key==='nodes'){
        value.missing=G.toolNeeded(c,m.profession);
        value.trained=(c.prof?.[m.profession]?.s||0)>=m.skill;
        value.available=!(c.depleted?.[m.id]>c.t)&&!c._spent?.has(m.id);
      }
      result.push(value);
    }
  }
  return result.sort((a,b)=>a.distance-b.distance);
}
G.fieldDetails={
  nodes:(c,pose=c.trip?.roam,range=70,at=c.trip?.at)=>query(c,pose,range,at,'nodes'),
  landmarks:(c,pose=c.trip?.roam,range=70,at=c.trip?.at)=>query(c,pose,range,at,'landmarks')
};

// On foot a profession action needs two deliberate presses. Neither a
// timer tick nor a reconnect pays out. The first press never reserves a
// shared site and the finish competes with ordinary gathering orders.
X.harvest=(c,a)=>{
  const t=c.trip,r=t?.roam;
  if(!r||t.phase!=='work'||c.act?.t!=='road'||t.pull||t.cue||t.hunted||t.pick||
      c.ph?.k==='ghost'||X.busy(c))return 'Wait for a quiet moment to gather.';
  if(!a||a.op!=='harvest'||typeof a.id!=='string'||Object.keys(a).length!==2)
    return 'Choose a gathering site.';
  const site=G.fieldDetails.nodes(c,r,3).find(n=>n.id===a.id&&n.place===t.at);
  if(!site)return 'Move closer to the gathering site.';
  if(!site.trained)return 'Requires '+site.profession+' '+site.skill+'.';
  if(site.missing)return 'Requires a '+site.missing+' in your bag.';
  const now=c.t,channel=3;
  if(c.harvestReady>now)return 'Ready in '+Math.ceil(c.harvestReady-now)+'s.';
  const store=X.deposits||X.localDeposits,key=X.field(site.place,site.resource).key;
  const taken='Already gathered. Try another spot.';
  if(!site.available)return taken;
  // An aggro event is a successful state transition. Reporting an error
  // here would roll back the resulting battle on the realm.
  if(X.patrolContact(c))return '';
  const h=r.harvest;
  if(!h||h.id!==site.id||h.x!==r.x||h.z!==r.z||h.cycle!==site.slot?.start){
    if(store.occupied(c,key,now)[site.index]>now)return taken;
    r.harvest={id:site.id,x:r.x,z:r.z,started:now,end:now+channel};
    if(site.slot)r.harvest.cycle=site.slot.start;
    return '';
  }
  if(now<h.end)return 'Gathering in progress.';
  if(!store.start(c,key,site.index,now,now))return taken;
  if(!store.finish(c,key,site.index,now))throw Error('Gathering claim was lost.');
  if(site.slot&&!G.hollows.claim(c,site.slot))throw Error('Cave deposit already taken.');
  delete r.harvest;
  // The full interval between payouts equals a normal profession cycle,
  // even if the player held the finished action for a long time.
  c.harvestReady=now+Math.max(0,X.gatherSeconds/(1+G.cur(c).speed/250)-channel);
  (c.depleted||={})[site.id]=now+X.respawn;
  const node=G.NODES.find(n=>n.n===site.resource&&n.p===site.profession);
  c.got=G.sim.nodeYield(c,node);
  t.harvested=(t.harvested||0)+1;
  return '';
};
}
