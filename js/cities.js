// Shared town footprints, doors and pedestrian routes, in atlas metres.
// Keep the collision data independent of the streamed Three.js scene.
{
const G=globalThis.WI,X=G.road;
const names=['Inn','Auction house','Workshop','Vendors','Travel'];
const plans=[
  [0,'Crownwater','Bellspire Green',[-8,0, 12,-5, -22,-17, 15,15, 26,-23],
    [[0,-26,6,9],[-22,15,5,5],[-34,-2,4,6],[30,8,5,7],[-12,-36,4,4],[13,-37,4,4]],'spire'],
  [7,'Ember Vault','Anvil Court',[-8,0, -19,-15, 0,-26, 18,-12, 17,11],
    [[0,-11,3,3],[-28,5,5,7],[-16,21,6,4],[-15,-30,5,4],[16,-29,5,4],[31,0,5,8]],'forge'],
  [14,'Lilyglass','Pool of Stars',[-8,0, 14,5, -23,14, -14,-22, 16,-25],
    [[0,-13,4,5],[32,-8,4,5],[-30,-8,5,5],[3,25,3,4],[1,-36,4,4]],'grove'],
  [29,'Red Narrows','Banner Pass',[-8,0, 11,-12, -14,-25, 17,12, 10,-35],
    [[1,-21,3,3],[-24,14,7,7],[-30,-10,5,12],[29,-19,7,12],[30,9,4,6],[-7,-40,6,5]],'crag'],
  [36,'Sunstep','Windwalk',[-8,0, 13,1, 22,-19, -16,20, -14,-22],
    [[0,-12,3,3],[3,26,4,4],[-30,-2,5,5],[32,7,4,6],[4,-34,4,4]],'bluff'],
  [42,'The Hollows','Lantern Well',[-8,0, 14,0, 0,20, 14,-21, -17,-20],
    [[0,-11,4,4],[-23,5,5,7],[26,10,5,6],[-29,-18,4,4],[1,-31,6,5],[28,-13,4,6]],'crypt']
];
const towns=plans.map(([id,ward,square,coords,blocks,style])=>{
  const o=X.origin(id),town={id,x:o.x,z:o.z+5,world:o.world,ward,square,style};
  const doors=names.map((name,i)=>{
    const x=coords[i*2],z=coords[i*2+1];
    // Each shop opens towards the common, with room to turn outside.
    const dx=Math.abs(x)>=Math.abs(z)?-Math.sign(x):0,dz=dx?0:-Math.sign(z);
    return {name,i,x:x+dx*6,z:z+dz*6,dx,dz};
  });
  town.doors=doors;
  town.lots=doors.map(({i,dx,dz})=>({x:coords[2*i],z:coords[2*i+1],a:4,b:4,i,dx,dz}))
    .concat(blocks.map(([x,z,a,b],j)=>({x,z,a,b,i:5+j})));
  return town;
});
const at=(id,x,z,r=48)=>{
  const o=X.origin(id);
  if(!o)return null;
  for(const town of towns)if(o.world===town.world&&Math.abs(x-town.x)<r&&Math.abs(z-town.z)<r)return town;
  return null;
};
const local=(c,p=c.trip?.roam)=>{
  if(!p||!c.trip)return null;
  const o=X.origin(c.trip.at),wx=o.x+p.x,wz=o.z+p.z,town=at(c.trip.at,wx,wz);
  if(!town)return null;
  const x=wx-town.x,z=wz-town.z;
  const door=town.doors.find(d=>Math.hypot(x-d.x,z-d.z)<=2.65);
  return {town,x,z,door};
};
// Segment against the building slab. A character loaded inside a newly
// built house can leave it. A long packet cannot jump across a corner.
function clear(town,x,z,u,v,pad=.27){
  for(const h of town.lots){
    const a=h.a+pad,b=h.b+pad,i=h.x-x,j=h.z-z;
    if(Math.abs(i)<a&&Math.abs(j)<b)continue;
    const dx=u-x,dz=v-z;
    if(!dx&&Math.abs(i)>=a||!dz&&Math.abs(j)>=b)continue;
    const x1=dx?(i-a)/dx:-Infinity,x2=dx?(i+a)/dx:Infinity;
    const z1=dz?(j-b)/dz:-Infinity,z2=dz?(j+b)/dz:Infinity;
    if(Math.max(0,Math.min(x1,x2),Math.min(z1,z2))<Math.min(1,Math.max(x1,x2),Math.max(z1,z2)))return false;
  }
  return true;
}
function step(id,x,z,u,v){
  const o=X.origin(id),t=at(id,o.x+x,o.z+z,56);
  if(!t)return true;
  return clear(t,x+o.x-t.x,z+o.z-t.z,u+o.x-t.x,v+o.z-t.z);
}
// Tiny visibility graph, evaluated only on a destination tap.
function path({town,x,z},dest){
  const q=[{x,z,d:0},{x:dest.x,z:dest.z,d:Infinity}];
  for(const h of town.lots)for(const a of [-1,1])for(const b of [-1,1]){
    const p={x:h.x+a*(h.a+.8),z:h.z+b*(h.b+.8),d:Infinity};
    if(!town.lots.some(m=>Math.abs(m.x-p.x)<m.a+.4&&Math.abs(m.z-p.z)<m.b+.4))q.push(p);
  }
  for(;;){
    let best;
    for(const p of q)if(!p.done&&p.d<(best?.d??Infinity))best=p;
    if(!best)return [];
    if(best===q[1]){
      const out=[];
      for(let p=best;p.prev;p=p.prev)out.unshift({x:p.x,z:p.z});
      return out;
    }
    best.done=true;
    for(const p of q)if(!p.done){
      const d=best.d+Math.hypot(best.x-p.x,best.z-p.z);
      if(d<p.d&&clear(town,best.x,best.z,p.x,p.z)){p.d=d;p.prev=best;}
    }
  }
}
G.cities={towns,at,local,path,step,clear};
}
