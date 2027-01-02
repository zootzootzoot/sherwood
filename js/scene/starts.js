// Authored starting-region landmarks. All model measurements are local to
// their anchor, keeping geometry precise across long atlas journeys.
{
const G=globalThis.WI,T=globalThis.THREE;
G.buildStarts=(parent,sky)=>{
  const box=new T.BoxGeometry(),post=new T.CylinderGeometry(.46,.5,1,8),
    cone=new T.ConeGeometry(.5,1,8),stone=new T.DodecahedronGeometry(.5),
    gem=new T.OctahedronGeometry(.5);
  const matte=new T.MeshLambertMaterial({flatShading:true,side:T.DoubleSide,vertexColors:true});
  const bark=matte.clone();
  G.fieldPaint?.trunk(bark);
  const lit=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  const v=new T.Vector3(),obj=new T.Object3D(),color=new T.Color(),time={value:0};
  // Follow the same two sightlines as the canopy. Dither just the part
  // of an arch, tent or tower between the camera and the actors.
  const rays={value:[new T.Vector4(),new T.Vector4()]};
  for(const m of [matte,lit]){
    m.onBeforeCompile=s=>{
      s.uniforms.actorRays=rays;
      const varying='varying vec3 toEye;\n';
      s.vertexShader=varying+s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        toEye=cameraPosition-(modelMatrix*vec4(transformed,1.)).xyz;`);
      s.fragmentShader=varying+`
        uniform vec4 actorRays[2];
        float sight(vec4 ray){
          if(ray.w<=0.)return 1.;
          float t=dot(toEye,ray.xyz);
          float radius=.25+.84*clamp(t/ray.w,0.,1.);
          return max(smoothstep(ray.w-.12,ray.w+.45,t),
                     smoothstep(.8,1.45,length(toEye-t*ray.xyz)/radius));
        }
      `+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        float cover=min(sight(actorRays[0]),sight(actorRays[1]));
        if(cover<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=cover)discard;`);
    };
  }
  const painted=matte.clone();
  painted.onBeforeCompile=matte.onBeforeCompile;
  G.fieldPaint?.props(painted);
  const fur=matte.clone();
  fur.onBeforeCompile=matte.onBeforeCompile;
  G.fieldPaint?.wildlife(fur);
  const anchors=[];
  for(const [zone,data] of Object.entries(G.startingZones))
    for(const item of data.landmarks)anchors.push({...item,world:G.CONT[zone],zone});
  for(const item of [...(G.startWater?.landmarks||[]),...(G.startFauna||[])])anchors.push({...item});
  function batch(tree=false,textured=false){
    const points=[],colors=[],grain=[];
    function part(shape,x,y,z,w,h,d,hex,rx=0,ry=0,rz=0,skin){
      obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(w,h,d);obj.updateMatrix();
      color.setHex(hex);
      const a=shape.attributes.position,index=shape.index;
      if(textured){
        const finish=skin??(shape===box||shape===post?'timber':null);
        G.fieldPaint?.appendUV(grain,shape,finish,h<Math.max(w,d));
      }
      for(let i=0;i<(index?index.count:a.count);i++){
        const j=index?index.getX(i):i;
        if(tree)grain.push(shape.attributes.uv.getX(j),shape.attributes.uv.getY(j),skin??-1);
        v.fromBufferAttribute(a,j).applyMatrix4(obj.matrix);
        points.push(v.x,v.y,v.z);colors.push(color.r,color.g,color.b);
      }
    }
    function geometry(){
      if(!points.length)return;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      if(tree)g.setAttribute('barkCoord',new T.Float32BufferAttribute(grain,3));
      if(textured&&grain.length)g.setAttribute('finishUV',new T.Float32BufferAttribute(grain,3));
      g.computeVertexNormals();
      return g;
    }
    return {part,geometry};
  }
  function build(s,id){
    const root=s.node=new T.Group(),height=G.terrain.height(id,s.x,s.z);
    const ground=(u,z)=>G.terrain.height(id,s.x+u,s.z+z)-height;
    root.position.set(s.x,height,s.z);parent.add(root);
    s.motion=[];
    const groups=[],textured=!!s.shore||s.painted||s.fauna;
    function layer(fn){
      const node=fn?new T.Group():root;
      if(fn){root.add(node);s.motion.push({node,fn});}
      const g={node,solid:batch(false,textured),bright:batch()};groups.push(g);return g;
    }
    const fixed=layer();
    let current=fixed;
    const animate=fn=>{current=fn?layer(fn):fixed;};
    // Sweep a taper through the current layer, so shaped parts share its
    // draw call and follow its animation. Radius samples run along the arc.
    function sweep(points,radii,tint,skin,steps=10,sides=6){
      const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      const tube=new T.TubeGeometry(path,steps,1,sides);
      const {position,normal}=tube.attributes;
      for(let i=0;i<=steps;i++){
        const k=i*(radii.length-1)/steps,j=Math.min(radii.length-2,Math.floor(k));
        const offset=T.MathUtils.lerp(radii[j],radii[j+1],k-j)-1;
        for(let h=0;h<=sides;h++){
          const n=i*(sides+1)+h;
          v.fromBufferAttribute(normal,n).multiplyScalar(offset);
          position.setXYZ(n,position.getX(n)+v.x,position.getY(n)+v.y,position.getZ(n)+v.z);
        }
      }
      current.solid.part(tube,0,0,0,1,1,1,tint,0,0,0,skin);
      tube.dispose();
    }
    s.build({T,root,sky,time,box,cone,post,stone,gem,ground,animate,sweep,
      part:(...args)=>current.solid.part(...args),glow:(...args)=>current.bright.part(...args)});
    for(const {node,solid,bright} of groups){
      for(const [b,m] of [[solid,s.fauna?fur:textured?painted:matte],[bright,lit]]){
        const g=b.geometry();if(!g)continue;
        const mesh=new T.Mesh(g,m);
        mesh.receiveShadow=m!==lit;
        mesh.castShadow=m!==lit;
        node.add(mesh);
      }
    }
  }
  // Plant variants share the field's instancing, sightline cutaway and fade.
  // The regional trees use the same trunk paint and per-instance root
  // grade as the oaks. -1 keeps the base pigment, -2 adds a cutout branch,
  // -3 draws the same leaves over the solid, distant crown.
  function vegetation(key){
    const {part,geometry}=batch(true);
    const fan=new T.PlaneGeometry(),uv=fan.attributes.uv;
    const left=(key==='n_3'||key==='n_7')?.508:.007;
    const lower=key==='n_6'||key==='n_7';
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,left+uv.getX(i)*.483,(lower?.081:.519)+uv.getY(i)*(lower?.375:.426));
    }
    function spray(x,y,z,w,h,yaw,tilt=0){
      if(G.fieldPaint)part(fan,x,y,z,w,h,1,0xffffff,.1,yaw,tilt,-2);
    }
    function crown(shape,...args){
      const hull=shape.clone(),uv=hull.attributes.uv;
      for(let i=0;i<uv.count;i++){
        uv.setXY(i,left+.065+.36*uv.getX(i),(lower?.228:.696)+.19*uv.getY(i));
      }
      part(hull,...args,-3);
    }
    const shaft=new T.CylinderGeometry(.26,.5,1,6,1,true);
    const twig=new T.CylinderGeometry(.07,.5,1,5,1,true);
    const wood=key==='n_7'?0x493744:key==='n_3'?0x71627b:0x634333;
    function limb(from,to,width,tip=false,root=false){
      const d=new T.Vector3(...to).sub(new T.Vector3(...from));
      const mid=new T.Vector3(...from).addScaledVector(d,.5);
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());
      const rot=new T.Euler().setFromQuaternion(q);
      part(tip?twig:shaft,mid.x,mid.y,mid.z,width,d.length()*1.09,width,wood,rot.x,rot.y,rot.z,root?1:0);
    }
    if(key!=='n_5')for(let i=0;i<5;i++){
      const a=1.257*i,r=(key==='n_3'?1.9:1.24)+.29*Math.sin(i*4);
      limb([0,.91,0],[Math.cos(a)*r,.13,Math.sin(a)*r],.49,true,true);
    }
    if(key==='n_2'){
      limb([0,-.45,0],[.15,8.8,0],.75);
      // Narrow snow shelves with broken, drooping tips.
      for(let i=0;i<6;i++){
        const w=4.3-i*.58,h=3.6-i*.19,y=3.05+i*1.02;
        const green=i%2?0x346064:0x27464d;
        part(cone,.035*i,y,0,w,h,w*.9,green,.045,i,-.04);
        for(let j=0;j<4;j++){
          const a=j*1.57+i*2.4,r=w*(.31+.07*Math.sin(4*j+i));
          const x=r*Math.sin(a)+.035*i,z=r*Math.cos(a),base=y-.94+.22*Math.cos(a);
          part(gem,x,base,z,w*.61,h*.46,w*.95,green,.38,a);
          part(gem,x,base+.26,z,w*.55,h*.37,w*.9,j%2?0xc6dce7:0xe1f1fa,.38,a);
          spray(x*1.47,base-.28,z*1.47,w*.74,h*.46,a);
          if(j===1&&i<4)part(cone,x+.32,base-.62,z+.4,.18,1.34,.18,0xabcfea,Math.PI);
        }
        if(i>3)part(cone,.035*i,y+.33,0,w*.77,h*.91,w*.72,0xdcebf4,.05,i,-.04);
      }
    }else if(key==='n_3'||key==='n_7'){
      // The orchard elders grow in high forks. The graveyard thorns
      // retain only a few red leaves and swept, bare secondary branches.
      const dead=key==='n_7',knee=[-.37,2.1,.17],fork=[.38,dead?3.25:4.15,0];
      limb([0,-.62,0],knee,1.03);limb(knee,fork,.73);
      for(let i=0;i<5;i++){
        const a=i*2.4,x=Math.sin(a),z=Math.cos(a),h=fork[1]+.88+.59*i;
        const elbow=[2.05*x,h,2.05*z],tip=[(dead?2.7:2.39)*x,h+1.66,2.48*z];
        limb(i===0?knee:fork,elbow,.41);limb(elbow,tip,.25,true);
        if(dead){
          limb(elbow,[3.15*x+z,h+.27,3.15*z-x],.19,true);
          limb(tip,[tip[0]-.79*z,h+2.4,tip[2]+.8*x],.094,true);
          spray(2.39*x,h-.28,2.39*z,2.76,1.42,a+.45,.17);
          if(i%2===0)spray(tip[0],tip[1]-.24,tip[2],2.18,1.39,a-.67);
        }else{
          crown(stone,...tip,4.12,2.58,3.96,i%2?0x397a7b:0x44638a,.1,a,.19);
          crown(stone,1.68*x,h+2.36,1.6*z,3.69,1.87,3.1,0x6c89ac,.1,a,.23);
          spray(2.87*x,h+1.77,2.87*z,3.97,3.74,a,.14);
          for(let j=-1;j<=1;j++){
            const t=a+j*.32,y=h+.36-.51*Math.cos(i+j);
            part(gem,3.56*Math.sin(t),y,3.56*Math.cos(t),.85,3.65,.55,0x548e97,.15,t,.07);
            spray(4.03*Math.sin(t),y+.29,4.03*Math.cos(t),3.42,4.7,t);
            if(!j)part(gem,3.56*x,y-1.71,3.56*z,.27,.61,.27,0xd5adea);
          }
        }
      }
    }else if(key==='n_4'){
      // Lee-side sprays grow horizontally away from the headland.
      const knee=[.24,2.15,0],bend=[1.44,4.24,0];
      limb([0,-.55,0],knee,.75);limb(knee,bend,.56);limb(bend,[3.72,6.46,0],.4,true);
      for(let i=0;i<5;i++){
        const x=.56+i*.63,y=2.69+i*.83,z=i%2?.66:-.66;
        limb([x,y,0],[x+2.6,y+.67,z],.24,true);
        crown(stone,x+1.37,y+.73,z,5-i*.36,1.37,3.21,0x236264,.09,0,.19);
        crown(gem,x+2.15,y+1.08,z,4.86-i*.39,1.12,2.66,0x5fa496,.12,0,.12);
        for(const side of [-1,1])spray(x+1.63,y+.38,z+side*1.19,5.4-i*.42,1.97,.12*side,.26);
        spray(x+3.1-i*.17,y+.58,z,2.86,1.77,1.56);
      }
    }else if(key==='n_5'){
      // Fluted green columns with a crown of vermilion blossoms.
      for(const s of [0,-1,1]){
        const x=s*.85,h=s===0?3.67:2.34+.51*s,y=s===0?-.33:1.08+.29*s;
        if(s)part(post,x*.49,y+.08,0,.37,1.06,.37,0x648049,0,0,s*1.21);
        part(post,x,(h+y)*.5,0,.45,h-y,.45,0x547747);
        part(stone,x,h,0,.47,.38,.47,0x85984f);
        for(let i=0;i<5;i++){
          const a=i*1.257,u=Math.sin(a),v=Math.cos(a);
          part(gem,x+.22*u,(h+y)*.5,.22*v,.096,h-y,.096,0xa8b359);
          if(s!==-1)part(gem,x+.12*u,h+.2,.12*v,.17,.34,.18,i%2?0xffb23d:0xd94027,.6,a);
        }
      }
    }else if(key==='n_6'){
      const joint=[.32,2.22,0];
      limb([0,-.7,0],joint,.81);
      for(let i=0;i<5;i++){
        const a=i*2.4,x=Math.sin(a),z=Math.cos(a),y=3.6+i*.26;
        const elbow=[1.42*x,y-.45,1.42*z];
        limb(joint,elbow,.42);limb(elbow,[2.6*x,y+.37,2.6*z],.25,true);
        crown(stone,2*x,y+.37,2*z,5.6,1.35,4.5,i%2?0x8d8931:0x62712e,.08,a,.08);
        crown(stone,2.36*x,y+.82,2.36*z,4.19,.86,3,0xb2a740,.02,a,.07);
        for(const k of [-1,1]){
          const t=a+k*.33;
          spray(Math.sin(t)*4.05,y+.29,Math.cos(t)*4.05,3.76,1.64,t,.07*k);
        }
      }
    }
    return {geometry:geometry(),material:bark};
  }
  return {vegetation,
    sight(a,b){rays.value[0].copy(a);rays.value[1].copy(b);},
    near(world,x,z){
      return anchors.filter(s=>s.world===world&&Math.abs(x-s.x)<(s.r??5)+18&&Math.abs(z-s.z)<(s.r??5)+18);
    },
    update(id,world,x,z,t){
      time.value=t;
      for(const s of anchors){
        const limit=170+(s.r??5),near=world===s.world&&(s.x-x)**2+(s.z-z)**2<limit*limit;
        if(near&&!s.node)build(s,id);
        if(!s.node)continue;
        s.node.visible=near;
        if(!near)continue;
        for(const {node,fn} of s.motion){
          const {x=0,y=0,z=0,rx=0,ry=0,rz=0}=fn(t);
          node.position.set(x,y,z);node.rotation.set(rx,ry,rz);
        }
      }
    }
  };
};
}
