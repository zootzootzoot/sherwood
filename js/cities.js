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
// The main walks are authored. Use the same routes on the guide, atlas,
// floor and minimap. Adjacent houses give each approach its own skyline.
const wards={
  spire:{
    blocks:[[-34,-27,4,7],[-22,-33,4,4],[-9,20,4,4],[2,21,4,4],[29,23,4,5],[31,-9,4,5],[26,-37,5,4],[-34,18,4,6]],
    walks:[
      [[0,4],[0,-11],[-16,-11],[-16,-27],[-9,-27],[-9,-11]],
      [[0,-11],[21,-11],[21,-29],[9,-29],[9,-11]],
      [[-16,-11],[-25,-11],[-25,6],[21,6],[21,-11]],
      [[-25,6],[-15,6],[-15,26],[8,26],[8,6]],
      [[-25,-11],[-30,-15],[-41,-15]],[[0,4],[0,14],[9,14],[9,21],[13,27]],
      [[0,-11],[0,-16]],[[21,-23],[20,-23]],[[6,-11],[6,-5]]]},
  forge:{
    blocks:[[-31,-20,5,5],[-23,-31,3,4],[29,-19,4,6],[1,17,6,4],[20,24,4,4],[-35,17,3,5],[-5,29,4,4]],
    walks:[
      [[0,4],[-10,8],[-18,5],[-20,-4],[-13,-15],[-8,-21],[0,-20],[8,-21],[12,-12],[19,-4],[19,4],[11,11],[0,4]],
      [[0,4],[0,-4],[-7,-8],[-7,-14],[0,-18],[7,-14],[7,-8],[0,-4]],
      [[-7,-8],[-13,-15]],[[0,-18],[0,-20]],[[7,-8],[12,-12]],
      [[-18,5],[-24,16],[-24,25]],[[19,-4],[26,-9],[39,-9]],[[11,11],[11,23],[8,31]]]},
  grove:{
    blocks:[[-31,20,3,6],[30,13,4,4],[-34,-25,5,4],[31,-27,4,6],[-10,19,3,4],[17,25,5,4]],
    walks:[
      [[0,4],[-7,9],[-17,14],[-21,4],[-18,-5],[-11,-12],[-14,-16],[-22,-21],[-23,-32]],
      [[-11,-12],[-6,-21],[5,-26],[16,-19],[20,-10],[8,5],[0,4]],
      [[8,5],[14,15],[4,17],[-7,9]],[[5,-26],[10,-34],[24,-38]],
      [[0,4],[3,-3],[10,-7],[16,-19]]]},
  crag:{
    blocks:[[-14,-11,3,5],[-12,17,3,7],[31,24,5,5],[-27,-32,5,5],[25,-38,5,4],[13,27,5,4],[0,22,3,4]],
    walks:[
      [[5,32],[6,20],[11,12],[7,6],[0,4],[2,-5],[11,-6],[17,-12],[13,-21],[10,-29],[1,-32],[0,-44]],
      [[0,4],[-7,7],[-11,7],[-18,1],[-21,-10],[-14,-19],[-6,-17],[2,-5]],
      [[-6,-17],[-6,-28],[1,-32]],[[13,-21],[5,-16],[2,-5]],
      [[11,12],[20,4],[19,-6],[17,-12]]]},
  bluff:{
    blocks:[[-28,-24,4,4],[-28,21,4,4],[21,20,5,5],[35,-20,4,6],[-6,-35,3,5],[18,-34,5,3]],
    walks:[
      [[0,4],[-12,8],[-16,14],[-21,10],[-16,5],[-12,8]],
      [[0,4],[7,1],[12,10],[20,9],[21,0],[14,-7],[7,1]],
      [[7,1],[16,-19],[10,-23],[9,-15],[16,-19],[28,-26]],
      [[0,4],[-1,-5],[-14,-16],[-22,-16],[-22,-10],[-14,-16],[-19,-31]],
      [[12,10],[13,22],[21,32]]]},
  crypt:{
    blocks:[[-13,19,4,4],[-28,24,4,4],[13,22,4,4],[27,26,5,4],[-15,-34,4,4],[16,-35,5,4],[-34,5,3,4],[0,31,4,3]],
    walks:[
      [[0,4],[-12,8],[-16,-3],[-13,-13],[-7,-23],[7,-23],[14,-15],[19,-5],[14,8],[0,14],[-12,8],[0,4]],
      [[0,4],[0,-4],[-8,-7],[-8,-16],[0,-20],[8,-16],[8,-7],[0,-4]],
      [[0,-20],[0,-23]],[[8,-7],[8,0],[14,8]],[[-8,-7],[-16,-3]],[[-13,-13],[-17,-14],[-21,-10],[-35,-10]],
      [[14,-15],[21,-23],[24,-34]],[[14,8],[19,14],[19,28]],[[-12,8],[-19,16],[-19,28]]]}
};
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
    .concat(blocks.concat(wards[style].blocks).map(([x,z,a,b],j)=>({x,z,a,b,i:5+j})));
  town.walks=wards[style].walks.map(walk=>walk.map(([x,z])=>({x,z})));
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
// Tiny visibility graph for destination taps and street approaches.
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
// Route the city end of each atlas road around the same lots that stop
// manual movement. Rejoin the authored curve 49 m along its centreline.
// All atlas cities are the lower ID of their connected roads. Update both
// indexes once, before the first tile, minimap or walking order is built.
const changed=new Set();
for(const town of towns){
  const land=X.land(town.id);
  for(const road of land.routes){
    if(road.from!==town.id||road.length<=49)continue;
    const exit=X.point(road.from,road.to,49/road.length);
    const target={x:exit.x-town.x,z:exit.z-town.z};
    const via=path({town,x:0,z:0},target);
    if(!via.length)continue;
    const tail=road.parts.filter(p=>p.start+p.length>49+1e-6);
    let x=town.x,z=town.z;
    road.length=0;
    road.parts=[];
    function line(bx,bz){
      const length=Math.hypot(bx-x,bz-z);
      road.parts.push({x,z,bx,bz,length,start:road.length});
      road.length+=length;
      x=bx;z=bz;
    }
    // Round each street corner while keeping the whole turn outside the
    // collision margin. Shorten the curve at tight doorways.
    const way=[{x:0,z:0},...via];
    for(let i=1;i<way.length-1;i++){
      const a=way[i-1],b=way[i],c=way[i+1];
      const u=Math.hypot(a.x-b.x,a.z-b.z),v=Math.hypot(c.x-b.x,c.z-b.z);
      let corner=[b];
      for(let r=Math.min(4,u*.42,v*.42);r>.3;r*=.5){
        const curve=[];
        for(let j=0;j<=8;j++){
          const t=j/8,l=r*(1-t)**2/u,h=r*t*t/v;
          curve.push({x:b.x+l*(a.x-b.x)+h*(c.x-b.x),z:b.z+l*(a.z-b.z)+h*(c.z-b.z)});
        }
        if(curve.every((p,j)=>!j||clear(town,curve[j-1].x,curve[j-1].z,p.x,p.z))){
          corner=curve;break;
        }
      }
      for(const p of corner)line(p.x+town.x,p.z+town.z);
    }
    line(exit.x,exit.z);
    for(const p of tail)line(p.bx,p.bz);
    changed.add(land);
  }
}
for(const land of changed)land.roads=land.routes.flatMap(r=>r.parts);
// Clip traffic to real streets instead of painting a straight line
// through a building. Resolve once when a district is visited.
function streets(town){
  if(town.streets)return town.streets;
  const lines=[];
  const connect=(targets,width,kind)=>{
    const points=[targets[0]];
    for(const dest of targets.slice(1)){
      const a=points.at(-1);
      if(clear(town,a.x,a.z,dest.x,dest.z))points.push(dest);
      else points.push(...path({town,...a},dest));
    }
    lines.push({points,width,kind});
  };
  for(const walk of town.walks)connect(walk,2.8,'street');
  // Connect the nearest point along an existing street to each doorway
  // and to the actual outbound bearing of each world road.
  function join(p,width,kind){
    let nearest,d=Infinity;
    for(const {points,kind} of lines){
      if(kind!=='street')continue;
      for(let j=1;j<points.length;j++){
        const a=points[j-1],b=points[j],dx=b.x-a.x,dz=b.z-a.z;
        const k=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
        const x=a.x+k*dx,z=a.z+k*dz,l=Math.hypot(x-p.x,z-p.z);
        if(l<d){d=l;nearest={x,z};}
      }
    }
    if(d>.01)connect([nearest,p],width,kind);
  }
  for(const door of town.doors)join(door,2.9,'door');
  for(const [id] of G.PLACE[town.id].to){
    const o=X.origin(id),a=Math.atan2(o.x-town.x,o.z+5-town.z);
    join({x:49*Math.sin(a),z:49*Math.cos(a)},4.3,'road');
  }
  return town.streets=lines;
}
G.cities={towns,at,local,path,step,clear,streets};
}
