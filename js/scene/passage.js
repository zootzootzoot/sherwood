// A scenic view of the current leg. The clock, route and arrival are
// simulation data. No second animation loop or character copy.
{
const G=globalThis.WI,T=globalThis.THREE;
// Borrow the road actor for one frame. Preserve the Euler angles exactly:
// a quaternion round trip can replace a half turn with X and Z flips,
// reversing the road's subsequent turns about Y.
function rider(){
  const position=new T.Vector3(),rotation=new T.Euler();
  return (hero,ride,seat,feet,dt,render)=>{
    const root=hero.root,parent=root.parent;
    position.copy(root.position);rotation.copy(root.rotation);
    ride.add(root);
    root.position.set(feet?.x??0,seat,feet?.z??(hero.riding?-.2:-.68));
    root.rotation.set(0,feet?.yaw||0,0);
    hero.mode=feet?.moving?'walk':'idle';
    hero.vel.set(0,0,feet?.moving?4:0);
    try{hero.update(dt);render();}
    finally{
      hero.riding=false;
      parent.add(root);root.position.copy(position);root.rotation.copy(rotation);
    }
  };
}

// Orbit and distance are local to this journey. Never send a movement order.
function flightCamera(){
  const pointers=new Map(),clamp=T.MathUtils.clamp;
  let turn,pitch,zoom;
  function reset(){turn=.68;pitch=.57;zoom=1;pointers.clear();}
  reset();
  const enabled=()=>G.ui.c?.fly&&G.ui.dock()&&!G.ui.sheet&&!G.ui.tailor&&!G.ui.fighting&&
    G.road.transit(G.ui.c)?.kind==='flight'&&
    !document.querySelector('dialog[open],#kit.open,#app[hidden]');
  const overWorld=e=>e.target.matches?.('#app,#main,#view')&&enabled();
  const rotate=(x,y)=>{turn+=x;pitch=clamp(pitch+y,.12,1.43);};
  const scale=k=>{zoom=clamp(zoom*k,.42,1.65);};
  document.addEventListener('pointerdown',e=>{
    if(![0,2].includes(e.button)||pointers.size>=2||!overWorld(e))return;
    e.preventDefault();e.target.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
  });
  const span=()=>{
    const [a,b]=pointers.values();
    return Math.max(8,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  };
  document.addEventListener('pointermove',e=>{
    const old=pointers.get(e.pointerId);
    if(!old)return;
    if(!enabled())return pointers.clear();
    const before=pointers.size===2?span():0;
    pointers.set(e.pointerId,e);
    if(before)scale(span()/before);
    else rotate((e.clientX-old.clientX)*.006,(e.clientY-old.clientY)*.004);
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])
    document.addEventListener(event,e=>pointers.delete(e.pointerId));
  addEventListener('blur',()=>pointers.clear());
  document.addEventListener('contextmenu',e=>{if(overWorld(e))e.preventDefault();});
  document.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||!overWorld(e))return;
    e.preventDefault();
    scale(Math.exp(-clamp(e.deltaY*(e.deltaMode?32:1),-180,180)*.0014));
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
       !enabled()||e.target.closest?.('input,textarea,select,[contenteditable],dialog,.deskTitle'))return;
    switch(e.key){
      case 'ArrowLeft':rotate(-.09,0);break;
      case 'ArrowRight':rotate(.09,0);break;
      case 'ArrowUp':rotate(0,-.06);break;
      case 'ArrowDown':rotate(0,.06);break;
      case '+':case '=':scale(1.12);break;
      case '-':scale(1/1.12);break;
      case 'Home':reset();break;
      default:return;
    }
    e.preventDefault();
  });
  return {reset,aim(cam,pose,y,aspect){
    const a=pose.yaw-turn,cover=G.stage.cover;
    const d=(pose.descent==null?10:12)*Math.max(1,.84/aspect)/zoom,r=d*Math.cos(pitch);
    cam.fov=48;
    cam.setViewOffset(aspect*1000,1000,aspect*500*cover.x,cover.y*440,aspect*1000,1000);
    cam.position.set(pose.x-r*Math.sin(a),y+d*Math.sin(pitch),pose.z-r*Math.cos(a));
    cam.lookAt(pose.x,y,pose.z);
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
  }};
}

// Look over the next ridge before reaching it. Blend a few points along
// the route so individual rocks and road cuts don't bounce the camera.
function altitude(p){
  const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw);
  let sum=0;
  for(let i=-3;i<=3;i++){
    const h=G.terrain.local(p.at,p.x+dx*i*7,p.z+dz*i*7);
    sum+=Math.max(0,h)*(4-Math.abs(i));
  }
  return 22+sum/16;
}

// The suspension lines share the scalloped rim's vertices. The cloth opens
// around the rider and stays attached as the harness swings underneath.
function parachute(){
  const rig=new T.Group(),fabric=[],colors=[],cords=[];
  rig.name='skyfall-canopy';
  const panels=16,rows=8,columns=4;
  function point(i,j){
    const a=i*2*Math.PI/panels,b=j/rows*Math.PI*.46;
    const bulge=Math.sin((i%1)*Math.PI);
    const r=(2.62+.18*bulge)*Math.sin(b);
    return [r*Math.cos(a),4.28+1.63*Math.cos(b)+bulge*.11,r*Math.sin(a)];
  }
  const tint=new T.Color();
  for(let i=0;i<panels;i++){
    const a=point(i,rows);
    cords.push(Math.sign(a[0])*.31,1.44,Math.sign(a[2])*.14,...a);
    for(let j=0;j<rows;j++)for(let k=0;k<columns;k++){
      const l=i+k/columns,r=l+1/columns;
      const v=point(l,j),w=point(r,j),x=point(l,j+1),z=point(r,j+1);
      fabric.push(...v,...w,...x,...w,...z,...x);
      tint.setHex(j===rows-1||j<2?0xe9ae51:i%2?0x97352c:0xffe5aa);
      for(let n=0;n<6;n++)colors.push(tint.r,tint.g,tint.b);
    }
  }
  const geo=new T.BufferGeometry(),lines=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(fabric,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  lines.setAttribute('position',new T.Float32BufferAttribute(cords,3));
  rig.add(new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true})),
    new T.LineSegments(lines,new T.LineBasicMaterial({color:0x55372d})));
  return rig;
}

G.makeFlightView=scene=>{
  const flight=new T.Group(),camera=flightCamera(),mount=rider();
  flight.name='raven-flight';scene.add(flight);
  const bird=new Creature('raven','#222942',flight);
  bird.dis=0;
  bird.root.scale.setScalar(2.2);bird.root.position.y=-2.95;
  const saddle=new T.Mesh(new T.SphereGeometry(1,20,12),new T.MeshStandardMaterial({color:0x603625,flatShading:true}));
  saddle.scale.set(.38,.18,.45);saddle.position.z=-.2;flight.add(saddle);
  let clock=0,chute;
  const draw=(pose,hero,cam,dt,aspect,calm,render)=>{
    const delta=calm?0:dt,y=altitude(pose);
    clock+=delta;
    flight.visible=true;
    if(pose.descent!=null){
      if(!chute){chute=parachute();flight.add(chute);}
      const u=pose.descent,t=u*pose.seconds,open=calm?1:T.MathUtils.smoothstep(t,.18,.85);
      const ground=G.terrain.local(pose.at,pose.x,pose.z);
      const height=T.MathUtils.lerp(y,ground,u);
      const sway=calm?0:Math.sin(3*t)*.09*open*(1-u);
      flight.position.set(pose.x,height,pose.z);
      flight.rotation.set(0,pose.yaw,sway);
      chute.visible=true;
      chute.scale.set(.04+.96*open,.16+.84*open,.04+.96*open);
      chute.position.y=1.44*(1-chute.scale.y);
      saddle.visible=false;
      bird.root.visible=!calm&&t<1.6;
      if(bird.root.visible){
        bird.root.position.set(0,-2.95+t*5,t*21);
        bird.update(delta*.6);
      }
      camera.aim(cam,pose,height+2,aspect);
      mount(hero,flight,0,{z:0},delta,render);
      return;
    }
    if(chute)chute.visible=false;
    bird.root.visible=saddle.visible=true;
    bird.root.position.set(0,-2.95,0);
    flight.position.set(pose.x,y+.14*Math.sin(clock*1.9),pose.z);
    flight.rotation.set(0,pose.yaw,.055*Math.sin(clock*1.6));
    bird.update(delta*.6);
    saddle.position.y=.43+bird.tilt.position.y*2.2;
    camera.aim(cam,pose,y+.37,aspect);
    hero.riding=true;
    mount(hero,flight,saddle.position.y+.13-.95*hero.root.scale.y,null,delta,render);
  };
  draw.clear=()=>{flight.visible=false;camera.reset();};
  return draw;
};

G.makePassageView=()=>{
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(40,1,.1,200);
  scene.background=new T.Color(0xffdea2);
  scene.fog=new T.FogExp2(0xffd597,.012);
  scene.add(new T.HemisphereLight(0xfff1d0,0x7f86aa,1.95));
  const sun=new T.DirectionalLight(0xffd9a5,2.6);sun.position.set(-6,9,-3);scene.add(sun);
  const rim=new T.DirectionalLight(0xc4efff,1.6);rim.position.set(2,3,7);scene.add(rim);
  const shape=(parent,geo,col,x,y,z)=>{
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:col,flatShading:true}));
    m.position.set(x,y,z);parent.add(m);return m;
  };
  const box=(p,c,x,y,z,a,b,d)=>shape(p,new T.BoxGeometry(a,b,d),c,x,y,z);
  const round=(p,c,x,y,z,a,b,d)=>{
    const m=shape(p,new T.SphereGeometry(1,20,12),c,x,y,z);m.scale.set(a,b,d);return m;
  };
  const sky=shape(scene,new T.SphereGeometry(145,24,16),0,0,0,0);
  sky.material.dispose();
  sky.material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;void main(){vec3 d=normalize(v);
      float k=smoothstep(-.25,.42,d.y);
      vec3 col=mix(vec3(1.,.62,.3),vec3(.095,.32,.6),k);
      float sun=max(0.,dot(d,normalize(vec3(-.7,.06,.7))));
      gl_FragColor=vec4(col+vec3(1.,.63,.24)*(pow(sun,42.)*.6+smoothstep(.997,.998,sun)),1.);}`});
  const water=box(scene,0x236782,0,-.15,0,260,.2,260);

  const gold=0xe3ae59,wood=0x603625,red=0x943e32;
  const skyship=new T.Group(),boat=new T.Group(),mount=rider();
  scene.add(skyship,boat);
  for(const p of [boat,skyship]){
    const ship=p===boat;
    round(p,wood,0,-.15,0,1.28,.72,ship?3.4:2.2);
    round(p,gold,0,.23,0,1.21,.36,ship?3.18:2.1);
    box(p,0x956043,0,.53,0,1.83,.16,ship?4.65:2.85);
    const planks=new T.InstancedMesh(new T.BoxGeometry(1.81,.012,.215),new T.MeshStandardMaterial({color:0xb77d51}),ship?20:12);
    for(let i=0;i<planks.count;i++){
      planks.setMatrixAt(i,new T.Matrix4().makeTranslation(0,.611,(i-(planks.count-1)/2)*.23));
      planks.setColorAt(i,new T.Color(i%3===0?0xf1d9bc:0xffefd8));
    }
    p.add(planks);
    for(const s of [-1,1]){
      box(p,wood,s*.91,.98,0,.075,.11,ship?4.6:2.85);
      for(const z of [-1,0,1])box(p,gold,s*.91,.81,z*(ship?2.22:1.36),.075,.47,.075);
      if(!ship)for(const z of [-1,1])box(p,wood,s*.93,2.25,z*1.32,.055,3.15,.055);
    }
  }
  round(skyship,red,0,4.62,0,1.64,1.52,3.87);
  for(const z of [-2.8,-1.5,0,1.5,2.8]){
    const r=Math.sqrt(1-(z/3.87)**2);
    round(skyship,gold,0,4.62,z,1.68*r,1.56*r,.14);
  }
  box(skyship,wood,0,4.6,-3.48,.15,2.35,1.15);
  box(skyship,red,0,4.6,-3.46,3.3,.15,1.12);
  box(boat,wood,0,2.77,1.1,.11,5.3,.11);
  const rig=new T.Group();boat.add(rig);
  for(const y of [1.7,4.7])box(rig,wood,0,y,1.1,3.45,.1,.1);
  const sail=new T.PlaneGeometry(3.2,2.97,14,14),pos=sail.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,.55*(1-(pos.getY(i)/1.5)**2));
  sail.computeVertexNormals();
  shape(rig,sail,0xfbe0b1,0,3.2,1.1).material.side=T.DoubleSide;
  box(boat,red,.48,5.13,1.1,.96,.42,.05);
  for(const side of [-1,1]){
    for(const z of [-1.55,-.75,0,.75,1.55]){
      const x=side*1.24*Math.sqrt(1-(z/3.4)**2);
      round(boat,gold,x,.06,z,.057,.117,.117);
      round(boat,wood,x+side*.03,.06,z,.05,.079,.079);
    }
    for(const z of [-1.33,1.33])round(skyship,gold,side*.94,1.22,z,.088,.16,.088);
    box(boat,0xfbe0b1,side*1.48,-.025,-1.69,.11,.065,4.58).rotation.y=-side*.23;
  }
  const dock=new T.Group();scene.add(dock);
  box(dock,wood,0,-.25,0,3,.45,7);
  for(const side of [-1,1])for(const z of [-2.9,0,2.9])
    box(dock,wood,side*1.47,-.88,z,.15,3.8,.15);
  // Scale the hull, keeping the rider and other characters in world metres.
  for(const vessel of [boat,skyship]){
    const parts=new T.Group();
    parts.add(...vessel.children.slice());parts.scale.set(2.2,1,2.2);
    vessel.add(parts);
  }
  const passengers=new Map();
  let hitDeck,travel=0;
  const clear=()=>{
    hitDeck=null;
    travel=0;
    for(const actor of passengers.values())actor.dispose();
    passengers.clear();
  };
  const pointer=new T.Vector2(),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.61);
  document.addEventListener('click',e=>{
    const U=G.ui,c=U.c;
    if(!hitDeck||!c?.fly||!U.dock()||U.sheet||U.deckFocus!==hitDeck.id||
        G.road.crossing(c)?.id!==hitDeck.id||e.target.closest('button,a,input,#panel,#tabs,#subs,#top'))return;
    const b=document.getElementById('view').getBoundingClientRect();
    pointer.set((e.clientX-b.left)*2/b.width-1,1-(e.clientY-b.top)*2/b.height);
    ray.setFromCamera(pointer,cam);
    const local=ray.ray.clone().applyMatrix4(hitDeck.ride.matrixWorld.clone().invert());
    const dest=local.intersectPlane(plane,new T.Vector3());
    if(!dest)return;
    const {x,z}=dest;
    U.order('roam',{op:'deck',x,z,id:hitDeck.id}).catch(err=>U.toast(err.message));
  });
  const mountains=new T.InstancedMesh(new T.ConeGeometry(1,1,7),new T.MeshStandardMaterial({color:0x345674,flatShading:true}),84);
  const wisps=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:0xffefda}),72);
  scene.add(mountains,wisps);
  const obj=new T.Object3D();
  let clock=0;
  const render=(c,hero,renderer,dt,aspect,calm)=>{
    const leg=G.road.transit(c),sea=leg.kind==='boat';
    const run=G.road.crossing(c),close=run&&G.ui.deckFocus===run.id;
    const waiting=leg.vessel&&c.t<leg.board;
    const ride=waiting?dock:sea?boat:skyship;
    rig.visible=!close;
    scene.fog.density=close?.002:.006;
    dock.visible=!!waiting;
    for(const p of [boat,skyship])p.visible=p===ride;
    water.position.y=waiting?-.66:sea?-.12:-13;
    const delta=calm?0:Math.min(.1,dt);
    clock+=delta;
    // The rider faces +Z. Scroll the scenery aft on every rendered frame.
    // The simulation alone decides when we depart and arrive.
    if(c.t>=leg.t0&&c.t<leg.end)travel+=delta;
    if(leg.vessel){
      const ship=sea?boat:skyship;
      ship.visible=true;
      ship.position.x=waiting?-3.5:0;
      ship.position.z=waiting?-Math.min(42,(leg.board-c.t)*2):0;
    }
    for(let i=0;i<84;i++){
      const x=(i%2?1:-1)*(11+i*7.3%54);
      const high=6+i*13.3%24;
      obj.position.set(x,-14,90-(i*19.57+travel*3)%116);
      obj.scale.set(10,high,10);obj.updateMatrix();mountains.setMatrixAt(i,obj.matrix);
      if(i<72){
        obj.position.set(i*11.3%52-26,sea?.02:-5-i%6,49-(i*31.23+travel*7)%74);
        obj.scale.set(sea?.06:2.4,sea?.025:.62,sea?1.8:5);obj.updateMatrix();wisps.setMatrixAt(i,obj.matrix);
      }
    }
    mountains.instanceMatrix.needsUpdate=wisps.instanceMatrix.needsUpdate=true;
    ride.rotation.z=waiting?0:.055*Math.sin(clock*1.6);
    ride.position.y=waiting?0:(sea?.075:.14)*Math.sin(clock*1.9);
    const cover=G.stage.cover;
    cam.setViewOffset(aspect*1000,1000,aspect*500*cover.x,(close||waiting?cover.y*.44:Math.min(.17,cover.y*.42))*1000,aspect*1000,1000);
    const d=(waiting?8:sea?18:22)*Math.max(1,.91/aspect);
    const angle=(waiting?.18:sea?1.98:1.12)+.25*Math.sin(clock*.17);
    cam.position.set(Math.sin(angle)*d,d*.23,Math.cos(angle)*d);
    cam.lookAt(0,waiting?1:sea?1.8:2.95,0);cam.updateProjectionMatrix();
    const feet=G.road.deckPosition(c);
    hitDeck=close?{id:run.id,ride}:null;
    if(close){
      // Slice away the overhead envelope, sail and rigging for deck navigation.
      cam.position.set(0,Math.max((sea?21:14)/Math.max(.35,1-cover.y),6.8/aspect),-.001);
      cam.up.set(0,0,1);cam.lookAt(0,.61,0);cam.up.set(0,1,0);
      cam.near=cam.position.y-2.98;
    }else cam.near=.1;
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    const seen=new Set();
    if(run)for(const p of c._nearby||[]){
      if(p.crossing!==run.id||seen.has(p.id)||p.id===c.id)continue;
      seen.add(p.id);
      let actor=passengers.get(p.id);
      if(actor&&actor.scene!==ride){actor.dispose();actor=null;}
      if(!actor){
        actor=new Fighter(/warrior|paladin|shaman/.test(p.cls)?'hero':'foe',ride);
        passengers.set(p.id,actor);
        actor.root.position.set(p.x,.61,p.z);
      }
      actor.dress(p).dye(G.CLASSES[p.cls].col);
      actor.root.rotation.y=p.yaw||0;
      actor.root.position.lerp(new T.Vector3(p.x,.61,p.z),Math.min(1,dt*14));
      actor.mode=p.moving?'walk':'idle';actor.vel.set(0,0,p.moving?4:0);actor.update(dt);
    }
    for(const [key,actor] of passengers)if(!seen.has(key)){actor.dispose();passengers.delete(key);}
    mount(hero,ride,waiting?0:.61,feet,delta,()=>renderer(scene,cam));
  };
  render.clear=clear;
  return render;
};
}
