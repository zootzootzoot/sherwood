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
  const anchors=[];
  for(const [zone,data] of Object.entries(G.startingZones))
    for(const item of data.landmarks)anchors.push({...item,world:G.CONT[zone],zone});
  for(const item of [...(G.startWater?.landmarks||[]),...(G.startFauna||[])])anchors.push({...item});
  function batch(){
    const points=[],colors=[];
    function part(shape,x,y,z,w,h,d,hex,rx=0,ry=0,rz=0){
      obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(w,h,d);obj.updateMatrix();
      color.setHex(hex);
      const a=shape.attributes.position,index=shape.index;
      for(let i=0;i<(index?index.count:a.count);i++){
        v.fromBufferAttribute(a,index?index.getX(i):i).applyMatrix4(obj.matrix);
        points.push(v.x,v.y,v.z);colors.push(color.r,color.g,color.b);
      }
    }
    function geometry(){
      if(!points.length)return;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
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
    const groups=[];
    function layer(fn){
      const node=fn?new T.Group():root;
      if(fn){root.add(node);s.motion.push({node,fn});}
      const g={node,solid:batch(),bright:batch()};groups.push(g);return g;
    }
    const fixed=layer();
    let current=fixed;
    const animate=fn=>{current=fn?layer(fn):fixed;};
    s.build({T,root,sky,time,box,cone,post,stone,gem,ground,animate,
      part:(...args)=>current.solid.part(...args),glow:(...args)=>current.bright.part(...args)});
    for(const {node,solid,bright} of groups){
      for(const [b,m] of [[solid,matte],[bright,lit]]){
        const g=b.geometry();if(!g)continue;
        const mesh=new T.Mesh(g,m);
        mesh.receiveShadow=m===matte;
        mesh.castShadow=m===matte;
        node.add(mesh);
      }
    }
  }
  // Plant variants share the field's instancing, sightline cutaway and fade.
  function vegetation(key){
    const {part,geometry}=batch();
    if(key==='n_2'||key==='n_4'){
      const frost=key==='n_2';
      part(post,0,3,0,.53,7,.53,0x503836);
      // Uneven, wind-bent whorls. Snow rests on individual boughs.
      for(let i=0;i<6;i++){
        const w=3.8-i*.5,h=3.6-i*.19,y=3.05+i*1.02;
        const green=frost?(i%2?0x346064:0x27464d):(i%2?0x2d645a:0x244f52);
        part(cone,.035*i,y,0,w,h,w*.9,green,.045,i,-.04);
        for(let j=0;j<4;j++){
          const angle=j*1.57+i*2.4,r=w*(.31+.07*Math.sin(4*j+i));
          const x=r*Math.sin(angle)+.035*i,z=r*Math.cos(angle),base=y-.94+.22*Math.cos(angle);
          part(gem,x,base,z,w*.61,h*.46,w*.95,green,.38,angle);
          if(frost)part(gem,x,base+.26,z,w*.55,h*.37,w*.9,j%2?0xc6dce7:0xe1f1fa,.38,angle);
        }
        if(frost&&i>3)part(cone,.035*i,y+.33,0,w*.77,h*.91,w*.72,0xdcebf4,.05,i,-.04);
      }
    }else if(key==='n_5'){
      part(post,0,1.43,0,.46,3.55,.46,0x668052);
      for(const k of [-1,1]){
        part(post,.41*k,1.35+.4*k,0,.32,.96,.32,0x748752,0,0,k*1.25);
        part(post,.82*k,1.92+.4*k,0,.3,1.2,.3,0x65834c);
        part(gem,.82*k,2.61+.4*k,0,.25,.38,.25,0xef7850);
      }
    }else if(key==='n_6'){
      part(post,0,1.5,0,.48,4.3,.48,0x674233,0,0,-.14);
      for(let i=0;i<5;i++){
        const a=i*2.4,u=Math.sin(a),z=Math.cos(a),y=3.6+i*.24;
        part(post,u, y-.7,z,.24,3.35,.24,0x573b30,.99,a);
        part(stone,2*u,y+.36,2*z,5,1.46,4.2,i%2?0x92943b:0x677639,.08,a,.08);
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
