// One instanced draw per visible silhouette. Positions and depletion come
// from the same atlas queries as the scouting view and gathering command.
{
const G=globalThis.WI,T=globalThis.THREE,D=G.fieldDetails;
const bark=0x714127, oak=0xb27843, brass=0xf8b75a, iron=0x404153, slate=0x686775;
const ash=0xb5a89a, earth=0x433630, reed=0x709445, moss=0x445928, ivory=0xffe8bc;
const bone=0xead6ac,leather=0x8d4935,hardware=0xe5a347;
const pi=Math.PI;

function models(){
  const box=new T.BoxGeometry(),rock=new T.IcosahedronGeometry(.5),gem=new T.OctahedronGeometry(.5),
    shaft=new T.CylinderGeometry(.5,.5,1,8),spike=new T.CylinderGeometry(.1,.5,1,5),
    ring=new T.TorusGeometry(.45,.05,4,12);
  const p=new T.Vector3(),obj=new T.Object3D(),col=new T.Color();
  const positions=[],colors=[],finishUV=[],out={};
  function add(shape,x,y,z,w,h,d,c,rx=0,ry=0,rz=0,surface){
    obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(w,h,d);obj.updateMatrix();
    col.setHex(c);
    const a=shape.attributes.position,index=shape.index;
    const finish=c===bone?'bone':c===leather?'leather':c===hardware?'brass':
      c===0xa75637?'canvas':c===oak||c===bark?'timber':
      c===slate||c===ash||shape===rock&&c===iron?'stone':null;
    G.fieldPaint?.appendUV(finishUV,shape,surface??finish,shape===box&&h<Math.max(w,d),Math.sign(x));
    for(let i=0,n=index?index.count:a.count;i<n;i++){
      p.fromBufferAttribute(a,index?index.getX(i):i).applyMatrix4(obj.matrix);
      positions.push(p.x,p.y,p.z);colors.push(col.r,col.g,col.b);
    }
  }
  function finish(name){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    if(finishUV.length)g.setAttribute('finishUV',new T.Float32BufferAttribute(finishUV,3));
    g.computeVertexNormals();
    out[name]=g;
    positions.length=colors.length=finishUV.length=0;
  }
  function base(w,d){add(shaft,0,.012,0,w,.038,d,earth);}
  function barrel(x,z){
    add(shaft,x,.33,z,.52,.66,.52,oak);
    for(const y of [.1,.52])add(shaft,x,y,z,.56,.085,.56,iron);
  }
  function wheel(z){
    add(ring,0,.49,z,1,1,1,bark);
    add(shaft,0,.49,z,.25,.24,.25,iron,pi/2);
    for(let i=0;i<4;i++)add(box,0,.49,z,.88,.065,.065,oak,0,0,i*pi/4);
  }

  // A provision cart with a broken axle, sacks, a dropped cask and
  // a crimson pennant. The spare wheel is lying beside the shafts.
  base(3.3,2);
  add(box,0,.59,0,1.97,.16,1.14,bark,0,0,-.1);
  for(const s of [-1,1]){
    wheel(.65*s);
    for(let i=0;i<2;i++)add(box,0,.76+.22*i,.55*s,1.87,.19,.1,oak,0,0,-.1);
    add(box,1.6,.26,.42*s,1.84,.11,.11,bark,0,0,-.28);
    add(rock,-.35,.99,.21*s,.83,.88,.61,ivory);
    add(box,-.8,1,.54*s,.12,.93,.12,bark);
  }
  add(box,.38,.98,0,.73,.8,.78,leather);
  add(box,.38,1.37,0,.52,.04,.81,hardware);
  add(shaft,-.83,1.42,-.49,.077,2.66,.077,bark);
  add(box,-.53,2.29,-.49,.61,.81,.055,0xb32f40);
  add(box,-.53,2.28,-.49,.25,.25,.065,hardware,0,0,pi/4);
  add(gem,-.83,2.83,-.49,.16,.36,.16,hardware);
  barrel(-1.2,.69);
  add(ring,1.45,.087,.96,.8,.8,.8,iron,pi/2);
  finish('cart');

  base(3.3,2.8);
  for(let j=0;j<5;j++){
    const w=1-j*.12;
    for(let i=0;i<8;i++){
      const a=(i+(j%2)*.5)*pi/4;
      if(j<2&&Math.cos(a)>.68)continue;
      add(box,w*.78*Math.sin(a),.165+j*.325,w*.78*Math.cos(a),.68*w,.3,.45*w,(j+i)%3?slate:ash,0,a);
    }
  }
  add(shaft,0,1.89,0,.72,.72,.72,iron);
  add(shaft,0,2.17,0,.93,.18,.93,slate);
  add(rock,0,.2,.66,.79,.44,.73,0xff7829);
  barrel(1.37,-.42);
  for(let i=0;i<4;i++)add(box,-1.29,.07+i*.15,.57,.5,.13,.28,hardware,0,i*.14);
  finish('forge');

  base(3,1.65);
  for(const s of [-1,1]){
    add(shaft,s*.96,1.4,0,.21,2.8,.21,bark);
    add(rock,s*.96,.18,0,.85,.71,.9,slate);
    add(box,s*1.17,2.85,0,.83,.21,.38,hardware,0,0,s*.25);
    add(box,s*1.22,1.65,0,.35,1.58,.07,0x6951b5,0,0,s*.13);
  }
  add(box,0,2.68,0,3,.33,.4,iron);
  for(let i=-2;i<=2;i++){
    const x=i*.31,y=1.22+.34*Math.abs(i);
    add(shaft,x,(2.6+y)/2,0,.034,2.6-y,.034,oak);
    add(spike,x,y,0,.31,.41,.31,hardware);
    add(gem,x,y-.34,0,.16,.36,.16,0x70e8e6);
  }
  finish('bell');


  // A single swept tube per rib. Taper along the centreline, retaining
  // the continuous UVs so cracks follow the curve through the shoulder.
  function tusk(points,root,tip){
    const path=new T.CatmullRomCurve3(points.map(pt=>new T.Vector3(...pt)));
    const tube=new T.TubeGeometry(path,6,1,6),a=tube.attributes;
    for(let row=0;row<=6;row++){
      const t=row/6,center=path.getPointAt(t);
      for(let k=0;k<=6;k++){
        const j=row*7+k;
        p.fromBufferAttribute(a.normal,j).multiplyScalar(root+(tip-root)*t*t).add(center);
        a.position.setXYZ(j,p.x,p.y,p.z);
      }
    }
    add(tube,0,0,0,1,1,1,bone);
    add(rock,...points.at(-1),tip*2.5,tip*2.5,tip*2.5,bone);
  }
  base(3.8,2.8);
  for(let i=-2;i<=2;i++){
    const x=i*.59-.14,h=1.81-.14*i*i,r=1.1-.085*i*i;
    add(rock,x,.2,0,.86,.6,.74,bone,.2*i);
    for(const side of [-1,1]){
      const z=side*r,broken=i===1&&side===1||i===-2&&side===-1;
      const curve=[[x,.2,0],[x-.12,.36,z*.65],[x-.18,h*.52,z]];
      if(!broken)curve.push([x-.13,h*.86,z*.92],[x+.05,h+.12*side,z*.43]);
      tusk(curve,.135,broken?.096:.024);
    }
  }
  const skull=new T.IcosahedronGeometry(.5,1);
  add(skull,1.58,.65,0,1.25,1.11,1.23,bone);
  add(skull,2.08,.48,0,1.19,.61,.68,bone,0,0,-.35);
  for(const side of [-1,1]){
    add(skull,1.86,.75,.45*side,.49,.48,.29,earth,0,.46*side);
    add(rock,1.84,.99,.4*side,.76,.22,.48,bone,0,.36*side,-.21);
    add(rock,2.49,.42,.129*side,.32,.22,.12,earth,0,.23*side,-.4);
    add(rock,2,.135,.19*side,1.18,.28,.25,bone);
    for(let i=0;i<4;i++)add(spike,2.04+.123*i,.21,.212*side,.127,.21,.13,bone,0,0,pi);
    const horn=[[1.55,.87,.37*side],[1.54,1.14,.79*side],[1.33,1.39,1.01*side]];
    if(side>0)horn.push([1,1.68,1.07],[.77,2.09,.83]);
    tusk(horn,.194,side>0?.014:.12);
  }
  finish('bones');

  base(2.35,1.88);
  // Two weathered faces split along a single bright, slanted vein.
  for(const side of [-1,1]){
    add(rock,.47*side,.4,.05*side,.97,1.39+side*.25,1.65,side>0?slate:iron,.21,.29,-side*.23);
    add(rock,.73*side,.17,-.42*side,.79,.65,.81,ash,.36,.61);
  }
  for(let i=-3;i<=3;i++){
    const z=i*.25;
    add(gem,.31*z,.98-.068*i*i,z,.47,1.02-.12*Math.abs(i),.5,i%2?0xff9850:brass,.24*i,.29,.19*i);
  }
  finish('Mining');

  // Double-sided leaves in the existing resource batch. The region
  // changes the foliage below the three familiar harvest flowers.
  function fronds(x,z,w,h,finish){
    if(!G.fieldPaint)return;
    const plane=new T.PlaneGeometry();
    for(let j=0;j<4;j++)add(plane,x,h*.47,z,w,h,1,reed,0,j*pi/2,0,finish);
  }
  base(1.68,1.45);
  fronds(0,0,1.74,.96,'herb');
  const leaf=new T.SphereGeometry(.5,4,3),blade=leaf.attributes.position;
  for(let i=0;i<blade.count;i++){
    const t=blade.getY(i)+.5;
    blade.setX(i,blade.getX(i)*(1.18-t*.74));
    blade.setZ(i,blade.getZ(i)*.25+.61*t*t);
  }
  for(let i=0;i<9;i++){
    const a=2*pi*i/9;
    add(leaf,.18*Math.sin(a),.33,.18*Math.cos(a),.31,.64,.75,i%2?reed:0x66bd75,.13,a);
  }
  for(let i=0;i<3;i++){
    const x=(i-1)*.37,y=i===1?1.18:.81,z=i===1?-.18:.14;
    add(shaft,x,y/2,z,.055,y,.055,moss);
    for(let j=0;j<5;j++){
      const a=2*pi*j/5;
      add(gem,x+.17*Math.sin(a),y,z+.17*Math.cos(a),.31,.205,.43,i===1?0xe4b9ff:0xfff2d5,-.48,a);
    }
    add(rock,x,y+.08,z,.21,.22,.21,brass);
  }
  finish('Herbalism');

  // Shallow spring with an earthen sill and reeds. The surface is below
  // its stony rim, just proud of the flat terrain to avoid depth fighting.
  base(4.88,3.54);
  add(shaft,0,.033,0,4.31,.035,3.18,0x286b7a);
  add(shaft,.14,.053,.05,3.28,.014,2.46,0x3d9cb0);
  for(let i=0;i<16;i++){
    const a=2*pi*i/16;
    add(rock,2.07*Math.sin(a),.08,1.44*Math.cos(a),.93,.48+.21*(i%3),.59,i%3?slate:ash,.1,a);
  }
  for(let i=-1;i<=1;i++){
    const x=-1.04+i*.21,y=1.14+.19*Math.sin(i*2);
    add(spike,x,y*.5,-1.24,.076,y,.076,reed);
    add(spike,x,y,-1.24,.137,.33,.137,oak);
  }
  for(const s of [-1,1])add(ring,s*.57,.071,s*.29,.82,.53,.14,0xb6fff8,pi/2);
  fronds(-.96,-1.09,1.28,1.55,'rush');
  fronds(1.25,-.87,.91,1.07,'rush');
  // A creel, hooped handle and red float. Keep the fishing rings clear.
  const creel=new T.CylinderGeometry(.39,.54,1,10,1,true);
  add(creel,-1.56,.51,.95,.95,.78,.88,oak,0,0,0,'wicker');
  add(shaft,-1.56,.8,.95,.78,.045,.72,earth);
  for(const y of [.19,.87])add(ring,-1.56,y,.95,y>.5?.86:1.06,y>.5?.8:1,.93,bark,pi/2);
  add(new T.TorusGeometry(.39,.041,5,12,pi),-1.56,.86,.95,1,1,1,oak);
  add(rock,.56,.118,-.28,.18,.31,.18,0xc63528);
  add(shaft,.56,.223,-.28,.11,.08,.11,ivory);
  finish('Fishing');

  // A broken boundary obelisk with a brass inset and a red survey ribbon.
  base(1.5,1.26);
  add(shaft,0,.13,0,1.19,.32,1.05,slate);
  add(shaft,0,.31,0,1.01,.12,.93,ash);
  add(box,0,.84,0,.69,1.04,.58,ash);
  add(box,0,1.31,0,.77,.13,.68,iron);
  const cap=new T.BoxGeometry(1,1,1,3,1,2),vertices=cap.attributes.position;
  for(let j=0;j<vertices.count;j++){
    const x=vertices.getX(j),z=vertices.getZ(j);
    if(vertices.getY(j)>0)vertices.setXYZ(j,x*.51,.53-.73*Math.max(0,x+z),z*.51);
  }
  add(cap,0,1.54,0,.82,.38,.71,slate);
  for(const side of [-1,1]){
    add(box,0,.72,.303*side,.57,.59,.045,hardware);
    add(box,0,.72,.331*side,.49,.51,.033,ivory,0,0,0,'roadBadge');
    add(box,0,1.48,.325*side,.175,.175,.041,hardware,0,0,pi/4);
  }
  add(box,0,1.16,0,.72,.132,.62,0xac2c2e);
  // The ribbon doubles back on itself below the knot.
  add(rock,.38,1.15,0,.22,.24,.24,0xc43b28);
  let x=.38,y=1.14;
  for(const angle of [.71,.32,-.22,.42,.88]){
    const dx=.15*Math.sin(angle),dy=-.15*Math.cos(angle);
    add(box,x+dx/2,y+dy/2,0,.054,.168,.19,angle<0?0x921d25:0xd5362b,0,0,angle);
    x+=dx;y+=dy;
  }
  add(rock,-.46,.14,.36,.63,.5,.54,slate);
  finish('milepost');
  // A low bivouac on an occasional long leg. Two overlapping canvas
  // slopes leave a dark entrance with a bedroll and cold hearth outside.
  base(4.7,3.15);
  for(const side of [-1,1]){
    const fly=new T.BoxGeometry(1,1,1,6,1,10),cloth=fly.attributes.position;
    const sag=(x,z)=>(1-4*x*x)*(.17*Math.sin(23*z+side*x*4)-.62*(1-4*z*z)-.32);
    for(let i=0;i<cloth.count;i++){
      cloth.setY(i,cloth.getY(i)+sag(cloth.getX(i),cloth.getZ(i)));
    }
    add(fly,.64*side,.77,0,2.23,.085,2.6,0xa75637,0,0,-side*.88);
    const slope=obj.matrix.clone();
    for(const end of [-1,1]){
      // Pin the line to the actual fold, even on the underside of a crease.
      const x=side/6,z=end*.4;
      const hook=new T.Vector3(x,.5+sag(x,z),z).applyMatrix4(slope);
      const peg=new T.Vector3(side*1.67,.22,end*1.2);
      const mid=hook.clone().lerp(peg,.5),line=hook.sub(peg);
      const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),line.clone().normalize()));
      add(shaft,side*1.65,.14,end*1.2,.073,.38,.073,bark,0,0,-.22*side);
      add(shaft,mid.x,mid.y,mid.z,.033,line.length(),.033,ivory,rot.x,rot.y,rot.z);
    }
    add(shaft,.35+side*.33,.18,1.43,.39,.086,.39,leather,0,0,pi/2);
    add(shaft,0,.9,side*1.34,.11,1.8,.11,bark);
    add(box,.61*side,.76,-1.28,1.95,.17,.12,bark,0,0,-side*.88);
  }
  add(box,0,1.58,0,.14,.15,3.13,oak);
  add(box,0,.08,.28,1.45,.14,2.5,leather);
  add(shaft,.35,.18,1.43,.37,1.12,.37,0x647b6f,0,0,pi/2);
  for(let i=0;i<8;i++)add(rock,2.12+.49*Math.cos(i*pi/4),.14,.62+.49*Math.sin(i*pi/4),.48,.36,.43,slate);
  add(shaft,2.12,.045,.62,.85,.07,.85,0x211a1b);
  barrel(-1.61,.75);
  finish('camp');
  return out;
}

// Road samples live in absolute metres, never relative to the current
// quest stop. Changing the active site or reversing direction cannot
// mirror a marker or move it to the opposite verge.
const roadCache=new WeakMap();
function verges(land){
  if(roadCache.has(land))return roadCache.get(land);
  const buckets=new Map();
  for(const r of land.routes){
    const sections=Math.floor(r.length/88);
    for(let i=1;i<sections;i++){
      const camp=i%5===3,offset=(i%2?1:-1)*(camp?6.5:3.4);
      const point=G.road.point(r.from,r.to,i/sections),dx=Math.sin(point.yaw),dz=Math.cos(point.yaw);
      const x=point.x-dz*offset,z=point.z+dx*offset;
      if(land.sites.some(s=>(x-s.x)**2+(z-s.z)**2<40**2))continue;
      const key=Math.floor(x/80)+'/'+Math.floor(z/80);
      const list=buckets.get(key)||[];
      if(list.some(s=>(s.x-x)**2+(s.z-z)**2<20**2))continue;
      list.push({kind:camp?'camp':'milepost',x,z,offset,dx,dz,yaw:Math.atan2(dz*offset,-dx*offset)});
      buckets.set(key,list);
    }
  }
  roadCache.set(land,buckets);
  return buckets;
}

// The old fixed verge offsets could put a tent halfway up a dune or
// through a cliff. Inspect the footprint only once its tile is resident.
// Try the opposite bank and a short walk along the contour first.
function footing(m,at,world){
  const camp=m.kind==='camp',span=camp?2:.6,limit=camp ? .42 : .38;
  for(const step of [0,5,-5])for(const side of [1,-1]){
    const across=m.offset*(side-1);
    const x=m.x+step*m.dx-across*m.dz,z=m.z+step*m.dz+across*m.dx;
    if(G.startWater?.wet(world,x,z,span)||G.hollows?.nearMouth(world,x,z))continue;
    const h=G.terrain.height(at,x,z);
    let clear=true;
    for(const [u,v] of [[span,0],[-span,0],[0,span],[0,-span]]){
      if(Math.abs(G.terrain.height(at,x+u,z+v)-h)>limit){clear=false;break;}
    }
    if(clear)return {x,z,yaw:m.yaw+(side===1?0:Math.PI)};
  }
  return false;
}

D.create=scene=>{
  const group=new T.Group(), meshes={};
  group.name='Field details';
  scene.add(group);
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  const local=mat.clone();
  G.fieldPaint?.props(mat);
  G.fieldPaint?.props(local,true);
  for(const [kind,geo] of Object.entries(models())){
    const n=kind in G.PROFS?64:12,regional=['Herbalism','Fishing','milepost'].includes(kind);
    if(regional)geo.setAttribute('regionCell',new T.InstancedBufferAttribute(new Float32Array(n),1));
    const batch=new T.InstancedMesh(geo,regional?local:mat,n);
    batch.frustumCulled=false;
    batch.name=kind;
    batch.receiveShadow=true;
    batch.count=0;
    meshes[kind]=batch;
    group.add(batch);
  }
  const obj=new T.Object3D();
  let last;
  function place(m){
    if(m.place===2&&m.profession==='Fishing'&&m.index===14)return; // pier tackle
    const batch=meshes[m.profession||m.kind];
    if(!batch||batch.count>=batch.instanceMatrix.count||!m.available&&m.profession)return;
    const size=Math.min(1,(74-m.distance)/7);
    obj.position.set(m.x,G.terrain.local(last.at,m.x,m.z),m.z);
    obj.rotation.y=m.yaw??(m.seed%1000)*.006283;
    obj.scale.setScalar(Math.max(.001,size));
    obj.updateMatrix();
    const cell=batch.geometry.attributes.regionCell;
    if(cell){
      const zone=m.zone??G.PLACE[m.place]?.z;
      cell.setX(batch.count,/^n_[1-7]$/.test(zone)?Number(zone[2])-1:-1);
    }
    batch.setMatrixAt(batch.count++,obj.matrix);
  }
  return {
    hide(){group.visible=false;last=null;},
    update(c,at,pose){
      group.visible=true;
      if(last&&last.at===at&&Math.abs(last.x-pose.x)<1.5&&Math.abs(last.z-pose.z)<1.5&&
          last.hero===c.id&&last.now<=c.t&&c.t-last.now<.35)return;
      last={at,x:pose.x,z:pose.z,hero:c.id,now:c.t};
      for(const batch of group.children)batch.count=0;
      const o=G.road.origin(at),buckets=verges(G.road.land(at));
      const i=Math.floor((pose.x+o.x)/80),j=Math.floor((pose.z+o.z)/80);
      for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
        const list=buckets.get(a+'/'+b);
        if(!list)continue;
        for(const m of list){
          if(Math.hypot(m.x-o.x-pose.x,m.z-o.z-pose.z)>89)continue;
          const zone=m.zone??=G.terrain.region(at,m.x,m.z).key;
          const pin=m.pin??=(G.startingZones?.[zone]?footing(m,at,o.world):{x:m.x,z:m.z,yaw:m.yaw});
          if(!pin)continue;
          const x=pin.x-o.x,z=pin.z-o.z,distance=Math.hypot(x-pose.x,z-pose.z);
          if(distance<74)place({kind:m.kind,yaw:pin.yaw,x,z,distance,zone});
        }
      }
      D.landmarks(c,pose,74,at).forEach(place);
      D.nodes(c,pose,74,at).forEach(place);
      for(const batch of group.children){
        batch.visible=batch.count>0;
        if(batch.visible)batch.instanceMatrix.needsUpdate=true;
        const cell=batch.geometry.attributes.regionCell;
        if(batch.visible&&cell)cell.needsUpdate=true;
      }
    }
  };
};
}
