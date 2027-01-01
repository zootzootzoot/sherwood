// Atlas metres. Each pool has one shoreline for navigation, relief, map and light.
{
const G=globalThis.WI,tau=Math.PI*2,landmarks=[],views=[];
const byWorld=new Map();
function pool(zone,name,x,z,a,b,y,deep,shallow,dress,viewAngle,pier=false){
  const world=G.CONT[zone],phase=landmarks.length*1.82+.5;
  // Keep dense conifers away from the opposing shoreline landmarks.
  const r=zone==='n_2'?39:zone==='n_3'?43:zone==='n_4'?39:0;
  const w={zone,world,name,x,z,a,b,y,deep,shallow,phase,r,pier};
  if(!byWorld.has(world))byWorld.set(world,[]);
  byWorld.get(world).push(w);
  const waterline=t=>1+.059*Math.sin(3*t+phase)+.033*Math.cos(5*t-phase);
  function edge(t){
    const q=waterline(t);
    return [a*q*Math.cos(t),b*q*Math.sin(t)];
  }
  w.rim=Array.from({length:80},(_,i)=>{
    const [u,v]=edge(i*tau/80);
    return [x+u,z+v];
  });
  w.shore=(u,v)=>{
    const i=u/a,j=v/b;
    return (Math.sqrt(i*i+j*j)-waterline(Math.atan2(j,i)))*Math.min(a,b);
  };
  // Planks rest on a raised, walkable bank. Keep the top of the bank
  // aligned with the .8 m terrain lattice so footing matches the mesh.
  if(pier)w.end=Math.round((x+edge(Math.PI)[0]+12)/.8)*.8-x;
  const [vx,vz]=edge(viewAngle),k=1+(zone==='n_4'?12:5)/Math.hypot(vx,vz);
  const pitch=zone==='n_5'||zone==='n_6' ? .20 : .13;
  views.push([zone,name,x+k*vx,z+k*vz,Math.atan2(-vx,vz),pitch]);
  w.build=api=>build(w,api,dress,edge);
  landmarks.push(w);
}
pool('n_2','Cold Breeze Tarn',51,5153,31,23,1.8,0x164461,0x70ddde,glacier,-1.6);
pool('n_3','Elmeth Lake',-804,-8644,32,23,1.3,0x21285e,0x499d95,lotus,Math.PI,true);
pool('n_4','The Rain Wells',-1750,-3661,23,29,2.4,0x215287,0x7bedde,spring,0);
pool('n_5','Palmshade Oasis',3870,611,25,18,.8,0x14516d,0x43b597,palms,-1.52);
pool('n_5','Gloomspear Lagoon',4890,600,43,51,.2,0x183b51,0x4baeb1,lagoon,Math.PI,true);
pool('n_6','Stormhorn Pool',164,1668,26,23,1.2,0x24464d,0x67ae83,mill,0);
pool('n_7','Quietwater Pond',-934,-2112,36,23,.65,0x192936,0x5c8883,ruins,1.5);

const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t);
function bed(world,x,z,y){
  const pools=byWorld.get(world);
  if(!pools)return y;
  for(let i=0;i<pools.length;i++){
    const w=pools[i],u=x-w.x,v=z-w.z;
    if(Math.abs(u)>w.a*1.1+13||Math.abs(v)>w.b*1.1+13)continue;
    const d=w.shore(u,v);
    if(d>=9)return y;
    const bank=w.y+Math.max(-2.6,.175*d);
    let h=bank+(y-bank)*smooth((d-1.3)/7.7);
    if(w.pier){
      // Taper the approach over four metres without widening the jetty.
      const q=Math.max((Math.abs(v)-2.15)/1.15,(u-w.end-.25)/1.15,(w.end-16-u)/4);
      h+=(w.y+.57-h)*(1-smooth(q));
    }
    return h;
  }
  return y;
}
function wet(world,x,z,margin=0){
  const pools=byWorld.get(world);
  if(!pools)return false;
  for(let i=0;i<pools.length;i++){
    const w=pools[i],u=x-w.x,v=z-w.z;
    if(Math.abs(u)>w.a*1.1+margin*1.6||Math.abs(v)>w.b*1.1+margin*1.6)continue;
    if(w.pier&&Math.abs(v)<=1.6+margin&&u<=w.end+margin&&u>=w.end-16-margin)return margin>0;
    if(w.shore(u,v)<margin)return true;
  }
  return false;
}
function clear(world,x,z,toX,toZ){
  const pools=byWorld.get(world);
  if(!pools)return true;
  for(const w of pools){
    if(Math.min(x,toX)>w.x+w.a*1.1||Math.max(x,toX)<w.x-w.a*1.1||
       Math.min(z,toZ)>w.z+w.b*1.1||Math.max(z,toZ)<w.z-w.b*1.1)continue;
    // Let returning characters move out of a pool added after their last save.
    if(wet(world,x,z))return true;
    const dx=toX-x,dz=toZ-z,n=Math.ceil(Math.hypot(dx,dz)*5)||1;
    for(let i=1;i<=n;i++)if(wet(world,x+dx*i/n,z+dz*i/n))return false;
    break;
  }
  return true;
}
G.startWater={landmarks,views,bed,wet,clear};

// Shared joinery for the lake piers. All pieces bake into the existing
// opaque batch. The keel lies outside the walking and picking surfaces.
function landing({part,box,post,gem,glow},x,y,z,heading,paint,style){
  const c=Math.cos(heading),s=Math.sin(heading);
  function piece(shape,u,h,v,w,b,d,color,angle=0,skin='timber'){
    part(shape,x+u*c+v*s,y+h,z-u*s+v*c,w,b,d,color,0,heading+angle,0,skin);
  }
  const oak=0x955832,dark=0x553523,rope=0xe3b86d;
  // Vary the beam at each rib and fit both strakes to the curve.
  const widths=[.32,.74,.95,.97,.86,.58,.06];
  for(let i=0;i<6;i++){
    const u=(i-2.5)*.84,w=widths[i],r=widths[i+1],rise=.026*u*u;
    piece(box,u,.1,0,.88,.23,(w+r)*.89,dark);
    for(const k of [-1,1]){
      const a=-k*Math.atan2(r-w,.84),d=Math.hypot(r-w,.84)+.065;
      for(let j=0;j<3;j++){
        piece(box,u,.18+rise+.185*j,k*((w+r)*.5+.05*j),d,.215,.13,j===2?paint:oak,a);
      }
      piece(box,u,.69+rise,k*((w+r)*.5+.1),d,.073,.16,rope,a,'brass');
    }
    if(i===1||i===3)piece(box,u,.5,0,.36,.115,w+r+.09,oak);
  }
  piece(box,-2.51,.42,0,.14,.77,.81,paint);
  piece(post,2.52,.52,0,.32,1.34,.32,dark);
  piece(box,.12,.61,0,3.89,.09,.095,oak,.27);
  piece(box,-1.61,.61,.48,.87,.105,.29,paint,.27);
  // Lash the bow to the outermost piling. In local coordinates the pier
  // runs beside each skiff at a different offset.
  const reef=style==='reef',lake=style==='fish';
  const dx=lake?.31:1.2,dz=lake?1.72:reef?1.56:-1.56;
  piece(box,2.52+dx*.5,1.01,dz*.5,Math.hypot(dx,dz),.052,.052,rope,-Math.atan2(dz,dx));
  if(style==='lotus'){
    piece(post,2.52,1.55,0,.095,1.61,.095,rope);
    piece(box,2.26,2.29,0,.67,.09,.11,rope);
    glow(gem,x+2.07*c,y+1.93,z-2.07*s,.41,.72,.41,0x8fffee);
  }else{
    // Split willow fish trap with an open throat, lashings and floats.
    for(let i=0;i<10;i++){
      const a=i*tau/10;
      piece(post,-.43+.36*Math.sin(a),.58,.36*Math.cos(a),.082,.77,.082,i%2?rope:oak);
    }
    for(let i=0;i<3;i++)piece(post,-.43,.3+.31*i,0,.87,.075,.87,oak);
    piece(post,-.43,.966,0,.43,.032,.43,0x271825,0,null);
    for(let i=0;i<3;i++)piece(gem,.72+.27*i,.36,.34,.29,.33,.29,i===1?rope:paint);
  }
}
G.startWater.landing=landing;

function shoreline(w,api,y,edge){
  const {part,box,stone,gem,cone,post,ground,glow}=api;
  const oak=0x965c32,rope=0xe9bd75;
  // Choose a cove to one side of each approach. Use the actual bank
  // height at each support, leaving the centre of the vista open.
  const bank=(a,f=1.04)=>{
    const [u,v]=edge(a),x=f*u,z=f*v;
    return [x,ground(x,z),z];
  };
  if(w.pier){
    const lotus=w.zone==='n_3';
    landing(api,w.end-3.72,y,lotus?3.34:-3.34,0,lotus?0x27968e:0xc64d27,lotus?'lotus':'reef');
    for(const k of [-1,1]){
      const x=w.end-3.96;
      for(let i=0;i<4;i++)part(post,x,y+.73+i*.065,1.78*k,.38,.058,.38,rope);
      if(lotus){
        for(let i=0;i<6;i++)part(gem,x+.14*Math.sin(i),y+1.36,1.78*k+.14*Math.cos(i),.23,.72,.28,0xbd86d7,.6,i);
        glow(gem,x,y+1.62,1.78*k,.18,.44,.18,0x88fffe);
      }else{
        part(box,x+.67,y+.96,1.44*k,.95,.66,.78,oak);
        for(const j of [-1,1])part(box,x+.67+.31*j,y+.96,1.44*k,.076,.72,.82,0x463128);
      }
    }
    return;
  }
  if(w.zone==='n_2'){
    // Surveyors' ice rods and a pair of runners loaded with blue ice.
    const [x,h,z]=bank(-1.79,1.11);
    for(const k of [-1,1]){
      part(box,x+k*.51,h+.07,z,.14,.31,3.4,0x542f27);
      part(box,x+k*.51,h+.36,z+1.65,.14,.22,.78,oak,-.81);
    }
    for(let i=-3;i<=3;i++)part(box,x,h+.29,z+.39*i,1.31,.13,.34,oak);
    for(let i=0;i<3;i++)part(stone,x,h+.66,z+.68*(i-1),1.27,.91,.97,0x8fccdc,.21,i);
    for(const a of [-1.87,-1.36]){
      const [u,v,r]=bank(a);
      part(post,u,v+1.36,r,.108,3.27,.108,oak);
      for(let i=0;i<5;i++)part(box,u+.12*i,v+2.62-.037*i,r+.09*Math.sin(i),.16,.51-.067*i,.06,i===1?rope:0xbd3628);
    }
  }else if(w.zone==='n_4'){
    // A wind harp facing the falls. Strings and resonators follow the arch.
    const [x,h,z]=bank(.19);
    for(const k of [-1,1]){
      part(post,x,h+1.5,z+k*1.47,.23,4.3,.23,0x546077);
      part(gem,x,h+3.9,z+k*1.47,.58,1.43,.61,0xb59047);
    }
    part(box,x,h+3.28,z,.25,.24,3.47,0xa17948);
    for(let i=-3;i<=3;i++){
      const d=1.09+.27*(i+3);
      part(post,x,h+3.25-d*.5,z+i*.36,.047,d,.047,rope);
      part(cone,x,h+3.25-d,z+i*.36,.29,.61,.29,0x40a499);
      glow(gem,x,h+2.89-d,z+i*.36,.13,.31,.13,0xbfecff);
    }
  }else if(w.zone==='n_5'){
    // A filling station. The striped clay jars are banked against a board.
    const [x,h,z]=bank(-1.33);
    part(box,x,h+.12,z,3.4,.29,1.21,oak);
    for(let i=-1;i<=1;i++){
      const u=x+i*1.02,k=i?.79:1.08;
      part(stone,u,h+.27+.56*k,z,k,1.26*k,k,i?0xab522f:0xe9ae63);
      for(const [level,r] of [[.62,1.01],[.76,1],[1.16,.53],[1.33,.64]])
        part(post,u,h+.27+level*k,z,r*k,.104*k,r*k,level===.62?0x28858a:rope);
      part(post,u,h+.27+1.39*k,z,.43*k,.03,.43*k,0x382327);
    }
    for(const k of [-1,1])part(post,x+k*1.51,h+1.27,z,.14,2.93,.14,oak);
    for(let i=-5;i<=5;i++)part(box,x+i*.34,h+2.41+i*i*.01,z,.35,.095,2.15,i%3?0xc54721:0xf1bd69,.13,0,i*.061);
  }else if(w.zone==='n_6'){
    // A split-rail watering pen with a missing rail by the water.
    for(let i=0;i<7;i++){
      const [x,h,z]=bank(-.59+.076*i);
      part(post,x,h+.51,z,.23,1.83,.23,oak);
      if(i===6)break;
      const [u,v,r]=bank(-.59+.076*(i+1));
      for(const level of [.47,1.03])if(i!==4||level<1)
        part(box,(x+u)/2,(h+v)/2+level,(z+r)/2,.11,.17,Math.hypot(x-u,z-r)+.09,0x734428,0,Math.atan2(u-x,r-z));
      if(i%2===1)part(box,x,h+1.06,z,.33,.63,.27,0xb54423);
    }
  }else{
    // Votive lanterns drift visually away from the ruined gate.
    for(let i=0;i<15;i++){
      const a=1.13+i*.051,[x,z]=edge(a),s=.89-.23*Math.sin(i*2.42)**2;
      part(post,x*s,y+.07,z*s,.64,.15,.64,0x493343);
      part(cone,x*s,y+.58,z*s,.72,.31,.72,0x40514d);
      glow(post,x*s,y+.316,z*s,.35,.4,.35,i%3?0xffac66:0x86f4be);
    }
  }
}

function build(w,api,dress,edge){
  const {T,root,time,sky,part,glow,box,stone,post,cone,ground}=api;
  const {a,b,y,x,z,phase,deep,shallow}=w;
  const Y=y-G.terrain.height(G.PLACES.findIndex(p=>p[0]===w.zone),x,z);
  const light=sky?.sun||{value:1},skyline=sky?.mid||{value:new T.Color(0xa4c5dd)};
  const mat=new T.ShaderMaterial({
    transparent:true,
    uniforms:{time,skyline,light,deep:{value:new T.Color(deep)},shallow:{value:new T.Color(shallow)},
      scale:{value:new T.Vector2(a,b)},phase:{value:phase}},
    vertexShader:`varying vec2 p;varying vec3 eye;
      void main(){
        p=position.xz;eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 p;varying vec3 eye;
      uniform float time,light,phase;uniform vec3 skyline,deep,shallow;uniform vec2 scale;
      void main(){
        vec2 uv=p/scale;
        float theta=atan(uv.y,uv.x);
        float bank=(1.+.059*sin(theta*3.+phase)+.033*cos(theta*5.-phase)-length(uv))*min(scale.x,scale.y);
        if(bank<-.18)discard;
        vec2 q=vec2(p.x+.32*p.y,p.y-.32*p.x);
        float swell=sin(q.y*4.+sin(.64*q.x+.6*time)+.7*sin(q.x+q.y+time)+1.5*time);
        float wave=swell+.43*sin(q.y*17.+sin(q.x*3.+time)-time*1.6);
        float foam=(1.-smoothstep(.1,.67,abs(bank-.49+.24*wave)))*(.5+.5*sin(q.x*1.6+.9*time));
        float away=clamp(length(eye)/90.,0.,1.);
        float glitter=sin(1.77*q.x-1.34*q.y+.31*time)+sin(.72*q.x+2.89*q.y+.44*time);
        float spec=smoothstep(1.14,1.44,wave)*smoothstep(.61,1.68,glitter);
        float grazing=pow(1.-clamp(normalize(eye).y+.03*wave,0.,1.),4.);
        float depth=smoothstep(-.2,11.,bank+.55*swell);
        vec3 col=mix(shallow,deep,depth)*(.82+.12*sin(p.x*.32+sin(p.y*.53))+.08*swell);
        col=mix(col*(.27+.73*light),skyline,.06+.54*grazing);
        col+=vec3(.64,.78,.85)*(.3+.7*light)*(.46*foam+spec*(1.-away));
        gl_FragColor=vec4(col,clamp(.43+.56*depth+.38*grazing+.29*foam,0.,1.));
      }`
  });
  const water=new T.Mesh(new T.PlaneGeometry(a*2.25,b*2.25).rotateX(-Math.PI/2),mat);
  water.position.y=Y;root.add(water);

  // Small clusters leave open stretches between coves.
  for(let i=0;i<76;i++){
    const t=tau*i/76,[u,v]=edge(t);
    if(w.pier&&u<0&&Math.abs(v)<5)continue;
    const h=ground(u,v);
    if(i%9<3)part(stone,u,h+.04,v,1.1+.5*Math.sin(i),.64,1.25,0x747576,.16,t);
    else if(i%12>8&&w.zone!=='n_2'){
      for(let j=0;j<5;j++){
        const dx=u+.23*j,dz=v+.24*Math.cos(i+j),c=w.zone==='n_7'?0x666146:0x86984e;
        part(cone,dx,ground(dx,dz)+.28,dz,.16,.97+.29*Math.sin(i*j),.15,c,.28,0,.16*j-.4);
      }
    }
  }
  if(w.pier){
    for(let i=0;i<33;i++)part(box,w.end-i*.5,Y+.54,0,.48,.17,3.76,i%3?0x855333:0xa87544);
    for(let i=0;i<=4;i++)for(const side of [-1,1]){
      const u=w.end-4*i,v=1.78*side;
      part(post,u,Y+.18,v,.29,2.1,.29,0x512e21);
      part(post,u,Y+1.03,v,.36,.19,.36,0xb19367);
      if(!i){
        glow(box,u,Y+1.51,v,.33,.47,.33,w.zone==='n_3'?0xadf9ff:0xfdb656);
        part(cone,u,Y+1.89,v,.59,.32,.59,0x704331);
      }
    }
  }
  dress(api,Y,edge,w);
  shoreline(w,api,Y,edge);
}

// Tapered falling water, broken into light and dark ribbons in motion.
// The lower end is submerged to keep it attached when viewed from below.
function fall({T,root,time,sky,part,stone},x,y,z,h,width){
  const mat=new T.ShaderMaterial({
    uniforms:{time,light:sky?.sun||{value:1},h:{value:h},w:{value:width}},
    side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float time,light,h,w;varying vec2 p;
      void main(){
        float u=p.x*w,y=p.y*h;
        float flow=y+time*6.5;
        float droplets=sin(u*11.+flow*.34)+.54*sin(u*19.+flow*.8)+.4*sin(u*7.-flow*.21);
        float stream=smoothstep(-.6,1.8,droplets+.2*sin(3.*flow+sin(u*4.)));
        float edge=1.-smoothstep(.64,1.,abs(p.x*2.-1.)+.1*sin(flow));
        vec3 c=mix(vec3(.055,.36,.56),vec3(.79,.99,1.),stream);
        gl_FragColor=vec4(c*(.52+.48*light),edge*(.54+.4*stream));
      }`
  });
  const sheet=new T.Mesh(new T.CylinderGeometry(width*.33,width*.48,h+.34,12,1,true),mat);
  sheet.position.set(x,y+h*.5,z);
  root.add(sheet);
  for(let i=0;i<14;i++){
    const t=tau*i/14,k=width*.4;
    part(stone,x+Math.cos(t)*k,y+.06,z+Math.sin(t)*k,k*.9,.34+.17*Math.sin(i*7),k*.92,0xd5f7f7);
  }
}

function glacier(api,y){
  const {part,stone,gem,animate}=api;
  for(let i=-5;i<=5;i++){
    const x=i*3.15,z=18-.037*x*x,h=11+2.5*Math.cos(i*7)+5*Math.sin(i*1.75);
    part(stone,x,y+h*.39,z,7,h+6,10,0x437794,.17,.46,.23);
    part(gem,x,y+h*.67,z-2.5,5,h,6,i%2?0xa4e5ff:0x7fc6de,.14,.1,-.15);
    part(stone,x,y+h*.88,z,7,3.6,8,0xe5f4ff,.24,.28,.25);
  }
  part(stone,-6,y+8,11.4,7,3,6,0xbee6f5);
  fall(api,-6,y,9.8,8,2.6);
  animate(t=>({y:.07*Math.sin(t*1.5),x:.26*Math.sin(t*.49),ry:.018*Math.cos(t*.7)}));
  for(let i=0;i<12;i++){
    const x=17*Math.sin(i*8),z=-7+7*Math.cos(i*7);
    part(stone,x,y+.03,z,3+i%4,.72,2+i%3,0xc0edf6,.01,i*3.2,.03);
  }
  animate(null);
}

function lotus({part,glow,stone,gem,post,animate},y){
  // A ceremonial gateway opposite the pier.
  for(const s of [-1,1]){
    part(stone,8,y,s*6,7,7,7,0x32435d);
    part(post,8,y+5,s*6,1.42,11,1.42,0x384558);
    for(let i=0;i<3;i++)part(post,8,y+9.4+i*.45,s*6,2+i*.52,.35,2+i*.52,0xae924d);
    part(gem,8,y+12,s*6,2.32,5,2.32,0x81caba);
    glow(gem,8,y+14.8,s*6,.72,1.35,.72,0xb0ffff);
    for(let i=0;i<6;i++){
      const t=(i+.5)*Math.PI/12;
      part(stone,8,y+8+6*Math.sin(t),s*6*Math.cos(t),1.65,2,2.51,0x556489,s*t);
      glow(gem,7.1,y+8+6*Math.sin(t),s*6*Math.cos(t),.31,1.3,.33,0x92ffed,s*t);
    }
  }
  glow(gem,8,y+15,0,1.62,3.8,1.62,0xffcd72);
  animate(t=>({y:.045*Math.sin(t*1.6),ry:.021*Math.sin(t*.33)}));
  for(let i=0;i<17;i++){
    const a=i*2.4,x=-11+12*Math.cos(a),z=13*Math.sin(a);
    if(x< -15&&Math.abs(z)<5)continue;
    part(post,x,y+.08,z,2.74,.11,2.19,0x358375,0,a);
    if(i%3)continue;
    for(let j=0;j<7;j++){
      const t=tau*j/7;
      part(gem,x+Math.sin(t)*.47,y+.5,z+Math.cos(t)*.47,.59,1.12,.44,0xe0a5f1,.8*Math.cos(t),0,-.8*Math.sin(t));
    }
    glow(gem,x,y+.64,z,.72,.98,.72,0xffba78);
  }
  animate(null);
}

function spring(api,y){
  const {part,glow,stone,gem,post,animate}=api;
  // Hollow basalt islands hold a spring aloft. Each ring spills into the next.
  for(const [x,z,h,r] of [[-7,1,17,5],[-1,-12,13,3],[4,10,9,2.6]]){
    part(gem,x,y+h-2,z,r*1.5,6,r*1.5,0x475f78);
    part(post,x,y+h,z,r*2,1.7,r*2,0x516982);
    part(post,x,y+h+.89,z,r*1.92,.19,r*1.92,0x4d967f);
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      glow(gem,x+r*.97*Math.cos(a),y+h,z+r*.97*Math.sin(a),.56,1.49,.56,0xb3fff4);
    }
    fall(api,x+r*.97,y,z,h+.88,r*.66);
    part(stone,x,y-1,z,r*2.3,5,r*1.78,0x688da1);
  }
  animate(t=>({ry:.15*t,y:.42*Math.sin(t)}));
  for(let i=0;i<17;i++){
    const t=tau*i/17;
    glow(gem,9*Math.sin(t),y+5+1.8*Math.sin(t*3),9*Math.cos(t),.26,.59,.26,0xdefcff);
  }
  animate(null);
}

function palms({part,stone,post,ground},y,edge){
  for(const i of [1,2,4,5,6,8,9,14,15]){
    const [u,v]=edge(tau*i/16),x=u*1.06,z=v*1.06,h=ground(x,z),s=1+.25*Math.cos(i*5);
    for(let j=0;j<7;j++){
      const k=.046*j*j;
      part(post,x-Math.sign(x)*k,h+j*s,z,.83-j*.055,s*1.32,.83-j*.055,j%2?0x996033:0x865333,0,0,Math.sign(x)*j*.078);
    }
    const cx=x-1.82*Math.sign(x),cy=h+6.29*s;
    for(let j=0;j<9;j++){
      const a=j*tau/9+i,k=j%2?.4:-.08;
      part(stone,cx+1.95*Math.cos(a),cy+k,z+1.95*Math.sin(a),5,.45,1.33,j%2?0x7d963b:0x4b742c,0,-a,k);
      if(j<3)part(stone,cx+.41*Math.cos(j*2),cy-.46,z+.41*Math.sin(j*2),.61,.82,.55,0xad5a29);
    }
  }
}

function lagoon({part,box,stone,post,animate},y){
  // A listing ship with a torn sail marks the outer reef.
  animate(t=>({y:.1*Math.sin(t),rz:.22+.025*Math.sin(t*.9)}));
  for(let i=-5;i<=5;i++){
    const width=6-i*i*.16,z=1.45*i;
    part(box,0,y+.14,z,2.5,.48,1.45,0x694025);
    for(const side of [-1,1]){
      for(let j=0;j<4;j++){
        if(side===-1&&i>2&&j===3)continue;
        part(box,side*(width*.35+j*.33),y-.23+.47*j,z,.46,.58,1.57,j===3?0xb9632e:0x743722,0,-side*.12*i,-side*.5);
      }
    }
  }
  part(post,0,y+7,0,.55,14,.55,0x5d3d2b);
  part(post,0,y+11,0,.36,10,.36,0x6d4937,Math.PI/2);
  for(const side of [-1,1]){
    part(post,0,y+6.9,side*3.48,.11,14.68,.11,0x6b4436,-side*.49);
    part(post,0,y+5.8,side*5.92,.1,10.7,.1,0x6b4436,-side*.19);
  }
  for(let i=0;i<9;i++){
    part(box,.16*Math.sin(i),y+13.1-.047*i*i*.26,.39*i,.18,1.32-i*.13,.48,i>6?0xdf9b43:0xbb3a27);
  }
  for(let i=-4;i<=4;i++){
    const h=5+.32*Math.sin(8*i)+.45*i-(i===-2||i===3?1.8:0);
    part(box,.13*Math.sin(i*.58),y+11-h*.5,i,.22,h,1.04,i%3?0xb04332:0xecbe72,.06,0,.04);
  }
  animate(null);
  for(let i=0;i<9;i++)part(stone,24*Math.cos(i*2),y,28*Math.sin(i*2),6,4+i%5,7,0x80462f,.45,i);
}

function mill({part,post,cone,box,ground,animate},y,edge){
  const [x,z]=edge(Math.PI);
  const h=ground(x,z);
  // Pump tower and a weathered rotor turning toward the east bank.
  for(const s of [-1,1])for(const r of [-1,1]){
    part(post,x+s*.88,h+5,z+r*.88,.29,11,.29,0x693924,-r*.09,0,s*.09);
    part(box,x+s*1.08,h+3,z,.2,.24,2.73,0x75442e);
  }
  part(post,x,h+10,z,2.42,1.55,2.42,0x92553b);
  part(cone,x,h+11.5,z,3.21,1.71,3.21,0x903e2a);
  animate(t=>({x:x+1.6,y:h+10,z,rx:t*.69}));
  part(post,0,0,0,.98,.94,.98,0xc57837,0,0,Math.PI/2);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    part(box,0,1.88*Math.cos(a),1.88*Math.sin(a),.22,3.76,.13,0x5f3526,a);
    part(box,0,3.25*Math.cos(a),3.25*Math.sin(a),.16,1.93,1.06,i%4?0xede3b2:0xce5731,a,.18);
  }
  animate(null);
}

function ruins({part,glow,stone,box,post,gem,animate},y){
  // The abbey's old water gate is slowly sinking into the fen.
  for(let i=-3;i<=3;i++){
    const h=[4,11,9,13,9,6,3][i+3],x=i*5,z=-4+.08*i*i;
    part(post,x,y+h*.5-1.5,z,1.79,h+3,1.79,0x555154,0,0,i*.023);
    part(box,x-i*.09,y+h-.3,z,2.34,1.1,2.34,0x696261);
    if(i<2&&i> -3){
      part(gem,x-i*.12,y+h+1.4,z,1.81,4.35,1.81,0x546052);
      part(box,x+2.5,y+4.4,z,5.32,1.53,1.86,0x575353);
      for(const s of [-1,1])part(box,x+2.5+s*1.22,y+7,z,1.1,4.7,1.15,0x6a6768,0,0,-s*.65);
      glow(gem,x+2.5,y+6.5,z,.81,2.1,.81,0x7fe9bc);
    }
  }
  for(let i=0;i<13;i++)part(stone,17*Math.sin(i*3),y,5+Math.cos(8*i)*2,2.4,2,1.6,0x4b4f46,.2,i*.3);
  animate(t=>({x:1.5*Math.sin(.39*t),y:.33*Math.cos(t*.55)}));
  for(let i=0;i<16;i++)glow(gem,18*Math.sin(2*i),y+1.4+.49*Math.sin(i),11*Math.cos(5*i),.17,.31,.17,0x9cf7db);
  animate(null);
}
}
