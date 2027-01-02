// Local meshes are built once, in metres relative to a landing or the lake.
{
const G=globalThis.WI,T=globalThis.THREE,H=G.hollows;
H.build=root=>{
  const rooms=new Map(),surface=new T.Group(),V=(...v)=>new T.Vector3(...v);
  let inside,active,deck,pondTime={value:0},outside=false;
  root.add(surface);
  const grey=0x6e7077,wood=0x855437,dark=0x422d28,gold=0xe6a34d,leather=0x9b4732;
  const box=new T.BoxGeometry(),stone=new T.DodecahedronGeometry(.5),gem=new T.OctahedronGeometry(.5),
    cone=new T.ConeGeometry(.5,1,6),post=new T.CylinderGeometry(.46,.5,1,8);
  const obj=new T.Object3D(),v=V(),color=new T.Color();
  const matte=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide});
  const hideMat=G.fieldPaint?.wildlife(matte.clone())??matte;
  const painted=G.fieldPaint?.props(matte.clone())??matte;
  let cavern;
  // Column, row (from the bottom), and gain for the shared wall atlas.
  const deposit=new T.Vector4(),strata={
    limestone:[0,1,1.58],ice:[1,1,1.66],root:[2,1,3.48],wind:[3,1,2.08],
    ember:[0,0,3.61],copper:[1,0,2.63],silk:[2,0,2.92]
  };
  const lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  // Batch static triangles. Keep the lid, lights and moving water separate.
  function batch(parent,material=matte){
    const positions=[],colors=[],finishUV=[],bedrock=[];
    function vertex(x,y,z,c,k=1,rock=0){
      positions.push(x,y,z);color.setHex(c);colors.push(color.r*k,color.g*k,color.b*k);
      if(material===cavern&&G.fieldPaint)bedrock.push(rock);
    }
    function part(shape,x,y,z,w,h,d,c,rx=0,ry=0,rz=0,surface){
      obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(w,h,d);obj.updateMatrix();
      const a=shape.attributes.position,index=shape.index;
      for(let i=0;i<(index?index.count:a.count);i++){
        v.fromBufferAttribute(a,index?index.getX(i):i);
        const wear=(material===matte||material===painted||material===cavern)&&shape===box ? .88+.22*v.y+.055*Math.sin(x*7+z*11) : 1;
        v.applyMatrix4(obj.matrix);
        vertex(v.x,v.y,v.z,c,wear,shape===stone?.85:0);
      }
      if(material===hideMat&&G.fieldPaint){
        G.fieldPaint.appendUV(finishUV,shape,surface);
      }else if(material===painted){
        const finish=c===gold?'brass':c===leather?'leather':c===0xd6a76a?'canvas':shape===stone?'stone':
          c===wood||c===dark||c===0xa27047||c===0xa67549||c===0x855939?'timber':null;
        G.fieldPaint?.appendUV(finishUV,shape,surface??finish,shape===box&&h<Math.max(w,d),-Math.sign(rz));
      }
    }
    function done(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      if(finishUV.length)geo.setAttribute('finishUV',new T.Float32BufferAttribute(finishUV,3));
      if(bedrock.length)geo.setAttribute('bedrock',new T.Float32BufferAttribute(bedrock,1));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
      const m=new T.Mesh(geo,material);m.receiveShadow=true;parent.add(m);return m;
    }
    return {part,vertex,done};
  }
  function lamp(b,glow,x,y,z){
    b.part(post,x,y+.83,z,.14,1.8,.14,dark);
    for(const dy of [1.44,1.95])b.part(box,x,y+dy,z,.48,.1,.48,wood);
    glow.part(box,x,y+1.7,z,.31,.44,.31,0xffc365);
    for(const i of [-1,1])for(const j of [-1,1])b.part(box,x+i*.17,y+1.7,z+j*.17,.04,.5,.04,dark);
  }
  // Use the same silhouette on the mountainside and at the return portals.
  // Everything stays on or above the cap beam, in the existing gate batches.
  const ring=new T.TorusGeometry(.5,.061,5,20);
  const bell=new T.LatheGeometry([[.43,0],[.5,0],[.49,.08],[.36,.22],
    [.28,.68],[.21,.78],[.08,.83],[0,.84]].map(([r,y])=>new T.Vector2(r,y)),10);
  function crown(theme,fit,light){
    const iron=0x323040,bronze=0xbb713d;
    if(!theme){
      // Lamplight's old wheel and the beacon hung from its axle.
      fit(ring,0,5.2,1.14,2.8,2.8,2.8,dark);
      for(let i=0;i<6;i++)fit(box,0,5.2,1.13,.14,2.73,.13,wood,i*Math.PI/6);
      for(const s of [-1,1]){
        fit(box,1.55*s,4.76,1.17,.16,2.35,.21,wood,-s*.89);
        fit(gem,2.39*s,5.46,1.18,1.67,.42,.5,iron,-s*.68);
        fit(box,s*.54,4.96,1.46,.14,1.44,.17,dark);
      }
      for(const h of [4.26,5.61])fit(box,0,h,1.43,1.52,.19,.96,gold);
      fit(cone,0,6.02,1.44,2.13,.79,1.5,bronze);
      light(box,0,4.96,1.43,1,1.24,.71,0xffba49);
      fit(box,0,4.96,1.84,.09,1.24,.12,dark);
    }else if(theme==='ice'){
      // A pressure ridge of split blue ice with a comb of uneven teeth.
      for(let j=-3;j<=3;j++){
        const rise=4.21-.72*Math.abs(j);
        fit(gem,j*.75,5.14,.49,.99,rise,1.53,0x90cee8,-j*.21);
        light(gem,j*.75,5.14,.98,.28,rise*.76,.54,0x68e9ff,-j*.21);
        fit(stone,j*.71,4.65,1.18,1.46,.67+.3*Math.cos(j*2),1.08,0xd7f5ff,.18*j);
        fit(gem,j*.71,4.25,1.48,.38,1.34+.67*Math.sin(j*3.65),.42,0x94d5ff);
      }
    }else if(theme==='root'){
      // Growth rings frame a pearl, with shelves of luminous mushrooms.
      for(let j=0;j<3;j++)fit(ring,0,5.15,1.2+j*.09,2.7-j*.43,3.21-j*.44,2.5,
        j===1?0xbf7c52:0x49332f,.37*j,'timber');
      for(const s of [-1,1]){
        fit(post,s*1.93,4.72,1.06,.47,3.28,.49,0x5e352e,-s*.86,'timber');
        for(let j=0;j<3;j++){
          const u=s*(1.31+.41*j),v=4.41+j*.37;
          light(stone,u,v,1.54,1.28,.17,.91,0x5effce);
          fit(stone,u,v+.14,1.54,1.41,.41,1.12,0x1d766e);
        }
      }
      light(gem,0,5.14,1.52,.91,1.54,.88,0x6affdb);
    }else if(theme==='wind'){
      // Twin ranks of organ pipes, rising towards the outside of the arch.
      for(const s of [-1,1])for(let j=0;j<5;j++){
        const u=s*(.5+j*.43),height=1.15+.45*j;
        fit(post,u,4.09+height*.5,.95,.37,height,.37,gold);
        fit(post,u,4.09+height,.95,.49,.16,.49,bronze,0,'brass');
        fit(post,u,4.17+height,.95,.31,.06,.31,iron);
        fit(box,u,3.74+height,1.15,.14,.29,.06,iron);
        light(box,u,4.33,1.16,.18,.15,.06,0x9deaff);
      }
      fit(ring,0,4.86,1.32,1.94,1.94,1.94,gold);
      light(gem,0,4.86,1.34,.51,1.48,.58,0x94ceff);
    }else if(theme==='ember'){
      // Clinker and iron teeth around a recessed furnace.
      for(let i=-2;i<=2;i++){
        const h=2.74-.38*Math.abs(i);
        fit(stone,i*1.07,4.52,.35,1.64,h*1.58,1.8,iron,-.21*i);
        light(gem,i*1.07,4.91,1.09,.21,h,.35,0xff6924,-.21*i);
      }
      fit(ring,0,5.01,1.35,2.4,2.4,2.4,bronze,0,'brass');
      light(stone,0,4.98,1.34,2.32,2.32,.32,0xff6a16);
      for(let j=-2;j<=2;j++)fit(box,.42*j,4.98,1.55,.16,2.32-.22*j*j,.19,iron);
    }else if(theme==='copper'){
      // A verdigris bull's head mounted on a riveted flywheel.
      fit(ring,0,5.06,1.12,2.61,2.61,2.61,bronze,0,'brass');
      for(let i=0;i<5;i++)fit(box,0,5.06,1.09,.17,2.51,.18,iron,i*.628);
      fit(stone,0,4.91,1.39,2.31,2.12,.85,0x297977);
      fit(stone,0,4.36,1.73,1.25,.85,.73,bronze,0,'brass');
      for(const s of [-1,1]){
        fit(post,1.58*s,5.34,1.24,.54,1.96,.54,bronze,-1.25*s,'brass');
        fit(cone,2.52*s,6.06,1.24,.56,1.52,.57,0xffdc86,-.33*s);
        light(gem,.55*s,5.12,1.86,.62,.26,.29,0x9affdf,.22*s);
      }
    }else if(theme==='silk'){
      // The same moth as the town banners, picked out in stained glass.
      for(const s of [-1,1]){
        for(const j of [0,1]){
          const u=(1.27-.3*j)*s,h=5.43-j*1.17,a=s*(j?.99:-.99);
          fit(gem,u,h,1.09,1.79,3.37-.93*j,.73,0x716483,a);
          light(gem,u,h,1.35,1.14,2.72-.93*j,.41,j?0x7c68d7:0xd59cff,a);
          fit(gem,u,h,1.56,.63,.87,.12,iron,a);
        }
        fit(post,s*.41,6.03,1.49,.084,1.46,.084,0xefe6de,-.54*s);
      }
      fit(gem,0,5.04,1.39,.82,2.58,.78,0x282433);
      light(gem,0,5.32,1.82,.38,.85,.32,0xbaffd7);
      for(const s of [-1,1])for(let j=0;j<3;j++){
        const u=s*(1.69+.27*j),h=1.34+j*.46;
        fit(post,u,4.23-h*.5,1.33,.049,h,.049,0xded7fa);
        light(gem,u,4.23-h,1.33,.22,.51,.22,0xc0acef);
      }
    }
  }
  function entrance(b,g,x,y,z,yaw,theme){
    const seam=seams[theme];
    const rock=seam?.walls[1]??grey,beam=seam?.beam??wood;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const layer=batch=>(shape,u,h,f,w,a,d,col,angle=0,skin)=>batch.part(shape,
      x+u*c+f*s,y+h,z-u*s+f*c,w,a,d,col,0,yaw,angle,skin??(col===beam?'timber':undefined));
    const add=layer(b);
    add(box,0,1.85,-.74,4.4,4.5,.35,0x0d0c15);
    for(const side of [-1,1]){
      for(let j=0;j<4;j++)add(stone,side*(2.7-.13*j),.55+j*1.25,-.55,2.4,2.45,3.6,j%2?rock:seam?.walls[0]??0x585563,.21*j);
      add(box,side*1.56,1.88,.49,.36,4.55,.48,beam,-.055*side);
      add(box,side*1.22,3.18,.53,.22,1.52,.34,dark,side*.8);
      // Studded straps hold the cap beam over the existing clear opening.
      add(box,side*1.66,3.85,.55,.29,.73,.76,0x38343a,side*.055);
      add(box,side*1.65,3.55,.5,.58,.16,.6,beam);
      for(const h of [3.73,4.01])add(gem,side*1.66,h,.945,.14,.14,.1,gold);
      lamp(b,g,x+side*2*c+1.25*s,y,z-side*2*s+1.25*c);
    }
    for(let j=-1;j<=1;j++)add(stone,j*1.62,4.75-.28*Math.abs(j),-.7,2.8,2.5,3.2,rock,.18*j);
    add(box,0,3.94,.55,4.65,.45,.66,beam,.025);
    crown(theme,add,layer(g));
    for(let j=0;j<4;j++)add(box,0,.04+j*.085,1.9-j*.55,2.7,.14,.54,0x75645a);
  }
  // Keep each outcrop, gate, gallery and light keyed to the same stone.
  // Low light makes silhouettes more readable than tint alone.
  const seams={
    ice:    {walls:[0x356b80,0x95cad3,0x638ba4],floor:0x86b1c8,beam:0x42546a,light:0x6eefff},
    root:   {walls:[0x365047,0x584057,0x735340],floor:0x586750,beam:0x694133,light:0x71ffcc},
    wind:   {walls:[0x30426e,0x7775a8,0xc0ad9b],floor:0x7776a0,beam:0xc5924b,light:0x9eafff},
    ember:  {walls:[0x673f35,0x9a512f,0x412a38],floor:0x9c664a,beam:0x4a2c24,light:0xff6921},
    copper: {walls:[0x36595b,0x705545,0x9a6b53],floor:0x946745,beam:0x844935,light:0x5aebcf},
    silk:   {walls:[0x423349,0x393952,0x59576c],floor:0x52526d,beam:0x342331,light:0xb996ff}
  };
  // Lower galleries open under a hanging formation. Face the incoming
  // tunnel and anchor both ends in the ceiling, clear of the floor routes.
  function vault(l,i,b,g){
    const [x,z,r]=l.rooms[i],[px,pz]=l.rooms[i-1],y=H.floor(l,x,z);
    const yaw=Math.atan2(px-x,pz-z),c=Math.cos(yaw),s=Math.sin(yaw);
    const layer=target=>(shape,u,h,v,w,a,d,col,tilt=0)=>target.part(shape,
      x+c*u+s*v,y+h,z-s*u+c*v,w,a,d,col,0,yaw,tilt);
    const solid=layer(b),shine=layer(g),span=Math.min(4.2,r*.59);
    const iron=0x383142,brass=0xba7635,glow=seams[l.theme]?.light??0xffae4b;
    const brace=(shape,u,h,w,a,col,tilt=0)=>solid(shape,u,h,0,w,a,w,col,tilt);
    if(!l.theme){
      // An abandoned cage hoist. Lanterns still burn under the webbing.
      solid(box,0,6.49,0,span*2+.9,.45,.69,wood);
      for(const side of [-1,1]){
        brace(post,side*span,8.27,.39,4.42,dark);
        brace(box,side*(span-.81),7.34,.29,2.77,wood,-side*.77);
      }
      for(let j=-1;j<=1;j++){
        const u=j*span*.83,h=5.35-Math.abs(j)*1.25;
        brace(post,u,(6.55+h)/2,.08,6.55-h,iron);
        for(const sign of [-1,1]){
          brace(post,u,h+.61*sign,1.17,.18,brass);
          solid(box,u+sign*.41,h,.28,.084,1.15,.084,iron);
        }
        shine(post,u,h,0,.8,1.13,.8,glow);
      }
    }else if(l.theme==='ice'){
      for(let j=-5;j<=5;j++){
        const u=j*span/5,h=5.46+.45*Math.sin(7*j+i)-.42*Math.abs(j);
        const width=.83+.52*Math.abs(Math.sin(3.57*j+i));
        brace(gem,u,h+2.73,width,6.51,0x659bc9,j*.072);
        shine(gem,u,h+1.48,.36,.34,3.91,.46,j%2?glow:0xb9e5ff,j*.072);
        solid(stone,u,8.52,-.46,2.19,3.41,2.7,0xaddfe7);
      }
    }else if(l.theme==='root'){
      // Bound roots and fruiting bodies, in the colours of the elders.
      for(const side of [-1,1]){
        brace(post,side*2.23,8.04,1.38,6.93,0x533444,-side*.85);
        for(let j=0;j<5;j++){
          const u=side*(.62+j*.84),v=.3+.42*Math.cos(i+j);
          const h=5.48+j*.73,drop=1.27+.85*Math.sin(j*7.1+side*i);
          solid(stone,u,h,v,2.72,.81,2.31,0x266a61);
          shine(stone,u,h-.31,v,2.64,.39,2.16,glow);
          solid(post,u,h-.5*drop,v,.09,drop,.09,0x377665);
          shine(gem,u,h-drop,v,.45,.98,.45,j%2?0xffb061:0xbb8bff);
        }
      }
    }else if(l.theme==='wind'){
      // Hanging bronze bells echo the mill school and exterior pipe rank.
      for(let j=-2;j<=2;j++){
        const u=j*span*.46,h=5.61-.72*Math.abs(j),w=j===0?2.3:1.36;
        brace(post,u,(h+11)/2,.13,11-h,brass);
        brace(bell,u,h,w,w,brass);
        brace(post,u,h+.21*w,.78*w,.13,iron);
        shine(post,u,h+.07,0,w,.12,w,glow);
        shine(gem,u,h-.24,0,.41,.7,.41,0xfbdf9a);
      }
    }else if(l.theme==='ember'){
      // Broken basalt fans expose a scorching seam between the columns.
      for(let j=-4;j<=4;j++){
        const u=j*span*.26,h=5.36+.38*Math.cos(i+j*1.5)-.45*Math.abs(j);
        const tilt=j*.063;
        brace(post,u,(10.87+h)/2,1.37,10.87-h,0x3a2631,tilt);
        const foot=u+Math.sin(tilt)*(10.87-h)*.5;
        shine(gem,foot-1.64*Math.sin(tilt),h+1.64,.53,.31,3.95,.41,glow,tilt);
        shine(gem,foot-.12,h+.33,.6,.15,1.13,.25,0xffcb42);
      }
    }else if(l.theme==='copper'){
      // Long belts over a high ore crusher, flanked by counterweights.
      solid(box,0,7.21,0,span*2+.73,.52,.69,iron);
      for(const side of [-1,1]){
        const u=side*span,h=4.15+side*.36;
        brace(post,u,(10.5+h)/2,.21,10.5-h,iron);
        brace(post,u,h,1.13,2.04,0x477974);
        for(const d of [-.8,.8])brace(post,u,h+d,1.27,.18,brass);
      }
      solid(ring,0,6.27,.46,4.33,4.33,3.12,brass);
      for(let j=0;j<6;j++)solid(box,0,6.27,.46,.23,4.41,.21,0x865235,j*Math.PI/6);
      for(let j=0;j<16;j++){
        const a=j*Math.PI/8;
        solid(box,2.29*Math.sin(a),6.27+2.29*Math.cos(a),.46,.42,.52,.36,brass,-a);
      }
      brace(post,0,6.77,.32,1.19,iron);
      shine(gem,0,6.27,.68,1.26,1.26,.62,glow);
    }else if(l.theme==='silk'){
      for(const side of [-1,1]){
        for(let j=0;j<3;j++){
          const u=side*(2+j*.92),h=5.22-j*.67+.27*Math.sin(i+j);
          brace(post,u,(10.3+h)/2,.078,10.3-h,0xc1b7cd);
          brace(stone,u,h,.92,2.18,0x9794b4,.19*side);
          for(let k=-1;k<=1;k++)brace(post,u,h+k*.29,1.02,.14,0xefe5ff,.3*side);
          shine(gem,u,h+.11,.49,.29,.62,.13,glow);
        }
      }
    }
  }
  // Each motif sits at a wall or threshold. The central path stays clear.
  function motif(theme,b,g,x,y,z,side,deep){
    const {light,beam,walls}=seams[theme],s=side;
    if(theme==='ice'){
      // Fractured spears and pockets of glacial blue.
      for(let j=-1;j<=1;j++){
        const a=x+.59*j,h=(deep?5.7:4.3)-Math.abs(j)*1.55;
        b.part(gem,a,y+h*.35,z,.93,h,1.15,walls[1],.13*j,0,-.27*j);
        g.part(gem,a,y+h*.35,z+.41,.25,h*.67,.37,light,.13*j,0,-.27*j);
        if(deep)b.part(cone,a,y+8.88,z,.54,4.2+s*j,.6,walls[1],Math.PI,0,-.19*j);
      }
    }else if(theme==='root'){
      // A twisting trunk divides the stone. Fungi spread toward the light.
      for(let i=0;i<6;i++){
        const u=x+s*.45*Math.sin(i*1.4),v=y+i*1.53+.52;
        b.part(post,u,v,z,1.24-i*.1,2.5,1.22,beam,.09,0,-.32*s*Math.cos(i*1.4));
        if(i<3)continue;
        b.part(post,u-s*1.65,v+.68,z,1.02-i*.1,4.8,.63,beam,0,0,s*(.83+i*.08));
        b.part(stone,u-s*2.81,v+1.29,z,3.84,1.73,3.2,i%2?walls[0]:0x26645d,.1,.17*i);
        for(let j=0;j<4;j++){
          const a=u-s*(1.8+j*.43),h=.8+.65*Math.sin(i+j*3.5);
          b.part(post,a,v+1-h*.5,z+1,.071,h,.083,0x416649);
          g.part(gem,a,v+1-h,z+1,.13,.3,.15,light);
        }
      }
      for(let i=0;i<6;i++){
        const u=x+1.1*Math.sin(i*3.83),v=z+.6+.6*Math.cos(i*3.83);
        const h=(deep?2.1:1.3)*(.65+.33*Math.sin(i*4.2));
        b.part(post,u,y+.39*h,v,.2,h,.23,0xe4d7b8);
        g.part(stone,u,y+.81*h,v,1.22*h,.22*h,1.22*h,i%2?light:0x9a6bf2);
        b.part(stone,u,y+.95*h,v,1.28*h,.52*h,1.28*h,i%2?0x207f96:0x75498f);
      }
    }else if(theme==='wind'){
      // High brass resonators enclosing the stormglass.
      b.part(box,x,y+4.53,z,2.92,.24,.34,beam);
      for(const end of [-1,1]){
        b.part(post,x+1.37*end,y+2.15,z,.23,4.82,.23,beam);
        b.part(stone,x+1.37*end,y+.25,z,.92,1.43,.97,walls[0]);
      }
      for(let i=-2;i<=2;i++){
        const u=x+.53*i,h=2.1-.46*i*s;
        b.part(post,u,y+4.44-h*.5,z,.29,h,.29,0xd9a958);
        g.part(post,u,y+4.48-h,z,.34,.16,.34,light);
      }
      if(deep)for(let j=-1;j<=1;j++)
        g.part(gem,x+.44*j,y+.42,z+.67,.43,1.8,.38,light,0,0,-.35*j);
    }else if(theme==='ember'){
      // Angular slag around a hot seam, with the tallest pieces leaning
      // away from the walking line and a broken crust at their feet.
      for(let i=-1;i<=1;i++){
        const h=(deep?5.8:3.6)*(1-.32*Math.abs(i)+.15*Math.sin(x+i*2));
        const u=x+i*.94,tilt=.18*i-.13*s;
        b.part(stone,u,y+h*.43,z,1.82,h*1.38,1.48,0x342834,.06,0,tilt);
        g.part(gem,u,y+h*.41,z+.52,.26,h*.88,.54,light,0,0,tilt+.09);
        g.part(gem,u-.11,y+h*.56,z+.58,.13,h*.37,.38,0xffbf5a,0,0,tilt-.29);
        b.part(stone,u,y+.27,z+.48,1.81,.97,1.24,walls[0],.26,.7*i);
      }
    }else if(theme==='copper'){
      b.part(post,x,y+1.8,z,1.18,4.3,1.18,beam);
      for(const t of [.4,2.1,3.56])b.part(post,x,y+t,z,1.48,.32,1.48,0x384348);
      const r=deep?1.4:.98;
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6;
        b.part(box,x+Math.sin(a)*r,y+2.1+Math.cos(a)*r,z+.81,.5,.72,.44,0xce833c,0,0,-a);
        if(j<6)b.part(box,x,y+2.1,z+.81,.15,2*r,.23,0x674039,0,0,a);
      }
      g.part(gem,x,y+2.1,z+1,.76,.76,.52,light);
    }else{
      b.part(box,x,y+1.3,z,1.24,3.24,1.14,walls[1]);
      b.part(cone,x,y+3.9,z,1.72,2.4,1.75,walls[2]);
      for(const u of [-.24,0,.24])g.part(gem,x+u,y+1.98,z+.55,.18,1.15-Math.abs(u)*2,.19,light);
      for(let i=0;i<4;i++)b.part(stone,x+.24*i*s,y+.34+i*.49,z+.54,.54,.77,.44,0xdfd9ec);
    }
  }
  const mouths=H.caves.slice(1).map(c=>({c}));
  function mouthsNear(o,pose,eye){
    for(const mouth of mouths){
      const {c}=mouth,u=c.x-o.x,v=c.z-o.z;
      const show=!inside&&o.world===c.origin.world&&(pose.x-u)**2+(pose.z-v)**2<145**2;
      if(show&&!mouth.node){
        const node=mouth.node=new T.Group(),b=batch(node,painted),g=batch(node,lit);
        root.add(node);
        const seam=seams[c.theme];
        node.rotation.y=c.yaw;
        node.position.y=G.terrain.local(c.site,c.door.x,c.door.z);
        // Pin the deep end of the frame into the hillside.
        entrance(b,g,0,0,-2,0,c.theme);
        for(const s of [-1,1]){
          for(let i=0;i<4;i++)b.part(stone,s*(3.3+i*.86),.72,-4.2-i*.48,
            4.3,7.4-i,7.1,seam.walls[i%3],0,.32*s,.18*s);
          motif(c.theme,b,g,s*3.83,0,-.72,s,false);
        }
        b.part(stone,0,3.64,-5.63,10,6.43,5.6,seam.walls[2]);
        b.done().castShadow=true;g.done();
      }
      if(!mouth.node)continue;
      const m=mouth.node;
      m.visible=show;
      if(!show)continue;
      m.position.x=u;m.position.z=v;
      // When looking back out of the entrance don't trap the lens in rock.
      const dx=eye.x-pose.x,dz=eye.z-pose.z;
      const a=u-pose.x-3*Math.sin(c.yaw),b=v-pose.z-3*Math.cos(c.yaw);
      const k=Math.max(0,Math.min(1,(a*dx+b*dz)/(dx*dx+dz*dz||1)));
      if(k>0&&Math.hypot(a-k*dx,b-k*dz)<4.5)m.visible=false;
    }
  }
  function chamber(l){
    cavern??=G.fieldPaint?.cavern(matte.clone(),deposit)??matte;
    const group=new T.Group();group.position.x=l.base;root.add(group);
    const ground=batch(group,cavern),b=batch(group,cavern),g=batch(group,lit),lights=[];
    const h=(x,z)=>H.floor(l,x,z),deep=l.deep,seam=seams[l.theme];
    const timber=!seam||l.theme==='copper'||l.theme==='ice';
    const webs=!seam||l.theme==='silk';
    const noise=(x,z)=>.5+.5*Math.sin(x*19.17+z*45.3+3*Math.cos(z*17+x*23));

    // Clip each floor triangle at the signed wall contour. Its two crossing
    // points are the bottom edge of the same wall, avoiding seams at forks.
    function point(x,z){return {x,z,d:H.clearance(l,x,z)}}
    function triangle(a,c,d){
      if(a.d<0&&c.d<0&&d.d<0)return;
      const poly=[],edge=[];
      for(const [p,q] of [[a,c],[c,d],[d,a]]){
        if(p.d>=0)poly.push(p);
        if((p.d<0)!==(q.d<0)){
          const t=p.d/(p.d-q.d),v={x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t,d:0};
          poly.push(v);edge.push(v);
        }
      }
      const tone=seam?.floor??(deep?0x686277:0x937e6c),k=.82+.29*noise(a.x,d.z);
      for(let i=2;i<poly.length;i++)for(const p of [poly[0],poly[i-1],poly[i]]){
        const {x,z}=p;
        // Shade shared vertices consistently across the grid. Narrow
        // mineral bands follow the bed, including around corridor bends.
        const band=Math.sin(x*.63+z*.42+1.3*Math.sin(z*.47));
        const shade=seam ? .85+.12*noise(x,z)+.08*band : k;
        ground.vertex(x,h(x,z),z,tone,shade*(.48+.52*Math.min(1,p.d/3)),.56);
        b.vertex(x,h(x,z)+9.5+.54*Math.sin(x*.4+z*.32),z,0x302d3a,1,.55);
      }
      if(!edge.length)return;
      const [p,q]=edge;
      function wall(pt,j){
        const {x,z}=pt;
        const y=[0,.85,2.6,4.4,6.8,8.2,10.2][j],w=j===0?0:Math.sin(y*.8)*.38+.21*noise(x,z);
        return [x+w*Math.cos(z*.64),h(x,z)+y+(j===0?0:.52*noise(x,z)),z+w*Math.sin(x*.74)];
      }
      for(let j=0;j<6;j++){
        const a=wall(p,j),b0=wall(q,j),c=wall(q,j+1),d=wall(p,j+1);
        const col=(seam?.walls??(deep?[0x51435c,0x665c78,0x544f68]:[0x554f58,0x817370,0x6c6466]))[j%3];
        for(const v of [a,b0,c,a,c,d])b.vertex(...v,col,k*(1-j*.075),.93);
      }
    }
    // Mirrored and bent variants reach past either side of the original cut.
    const lo=Math.floor(Math.min(...l.rooms.map(([x,,r])=>x-r)))-2;
    const hi=Math.ceil(Math.max(...l.rooms.map(([x,,r])=>x+r)))+2;
    const row=z=>Array.from({length:hi-lo+1},(_,i)=>point(i+lo,z));
    let prev=row(-78);
    for(let z=-77;z<=10;z++){
      const next=row(z);
      for(let i=1;i<next.length;i++){
        const a=prev[i-1],c=prev[i],d=next[i-1],e=next[i];
        triangle(a,d,c);triangle(d,e,c);
        if(a.d>.4&&a.d<1.8){
          const x=a.x,n=noise(x,z),y=h(x,a.z);
          b.part(stone,x,y+.14,a.z,.5+n,.35+n*.65,.8,grey,0,n*5);
          if(n>.68)b.part(cone,x,y+8,a.z,1+n,2+n*3,1+n,0x473e51,Math.PI);
          const crystal=!seam||l.theme==='ice'||l.theme==='wind';
          if(n<(crystal ? .05 : .002))for(let j=-1;j<=1;j++){
            const size=.5+noise(x+j,z)*1.47;
            const shape=crystal?gem:stone;
            g.part(shape,x+j*.38,y+size*(crystal ? .38 : .04),a.z,.43,size*(crystal?1:.16),.43,seam?.light??(deep?0x7ba7ff:0x57d8ce),0,0,-j*.36);
          }
        }
      }
      prev=next;
    }
    // Timber sleepers and a pair of rusty rails run down the western drift.
    if(!deep&&timber){
      const line=new T.CatmullRomCurve3(l.rooms.slice(0,7).map(([x,z])=>V(x,0,z)));
      const path=line.getSpacedPoints(Math.ceil(line.getLength()/1.1));
      const rails=[[],[]];
      path.forEach((p,i)=>{
        const dir=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize();
        const yaw=Math.atan2(dir.x,dir.z);
        if(i%9!==5)b.part(box,p.x,h(p.x,p.z)+.045,p.z,1.98,.105,.26,wood,0,yaw+.07*Math.sin(i));
        for(const [j,s] of [-.66,.66].entries()){
          const x=p.x+dir.z*s,z=p.z-dir.x*s;
          rails[j].push(V(x,h(x,z)+.15,z));
        }
      });
      for(const rail of rails)b.part(new T.TubeGeometry(new T.CatmullRomCurve3(rail),rail.length,.078,5),
        0,0,0,1,1,1,0x544237);
    }
    // Look for stone along each chamber's rim. At a junction a nominal
    // side wall can land in the middle of a passage or on top of the chest.
    const reserved=[...l.ore,...l.mobs,...l.portals,l.chest];
    function wallSpot(x,z,r,s){
      for(const angle of [0,-.39,.39,-.78,.78,-1.17,1.17]){
        const a=x+s*(r-1)*Math.cos(angle),v=z+(r-1)*Math.sin(angle);
        if(H.clearance(l,a,v)>1.6||reserved.some(([u,w])=>(a-u)**2+(v-w)**2<10))continue;
        reserved.push([a,v]);
        return [a,h(a,v),v];
      }
    }
    for(const [i,[x,z,r]] of l.rooms.entries()){
      const y=h(x,z),u=x+r*.64;
      if(deep&&(i===1||i===4||i===9||i===12))vault(l,i,b,g);
      if(seam){
        const left=wallSpot(x,z,r,-1),right=wallSpot(x,z,r,1);
        if(left)motif(l.theme,b,g,...left,-1,deep);
        if(right&&i%2===0){
          lamp(b,g,...right);
          lights.push([right[0],right[1]+1.7,right[2]]);
        }else if(right)motif(l.theme,b,g,...right,1,deep);
      }else if(i%2===0){
        lamp(b,g,u,h(u,z),z);lights.push([u,h(u,z)+1.7,z]);
      }
      if(!deep&&timber&&[1,4,7,10].includes(i)){
        for(const sign of [-1,1]){
          b.part(box,x+sign*3.4,y+2.55,z,.4,5.8,.46,wood,0,0,.05*sign);
          b.part(box,x+sign*2.7,y+4.32,z,.35,2.35,.41,dark,0,0,.83*sign);
        }
        b.part(box,x,y+5.13,z,8.1,.44,.56,wood);
      }
      if(!deep&&timber&&[2,5,8].includes(i)){
        for(let k=0;k<3;k++){
          const u=x-r*.58+k*1.12,v=z+2.5,y=h(u,v);
          b.part(post,u,y+.64,v,1,1.32,1,wood);
          for(const t of [.16,1.11])b.part(post,u,y+t,v,1.06,.12,1.06,0x4e4140);
        }
      }
      if(deep&&webs){
        // Drapes span the upper half of the room. Cocoon pairs sit to
        // one side of the walking line and cast a different silhouette.
        const silk=0xcdd6e6;
        const strand=(a,c,w)=>{
          const [i,j,k]=a,[u,v,z]=c,dx=u-i,dy=v-j,len=Math.hypot(dx,dy)||1;
          const p=[i-w*dy/len,j+w*dx/len,k],q=[u-w*dy/len,v+w*dx/len,z];
          for(const t of [a,c,p,p,c,q])b.vertex(...t,silk);
        };
        for(let k=0;k<3;k++){
          let last;
          for(let j=0;j<=16;j++){
            const f=j/16,t=x+(f-.5)*2*r;
            const pt=[t,y+8.3-((2.6+k*.47)*Math.sin(f*Math.PI)),z-2+.36*k];
            if(last)strand(last,pt,.063);
            if(j%2===0)strand(pt,[t+.12,y+8.9,pt[2]],.027);
            last=pt;
          }
        }
        for(const s of [-1,1]){
          const u=x+s*r*.65,v=z-1.5,t=y+3.55+s*.62;
          strand([u,y+9,v],[u,t,v],.08);
          b.part(stone,u,t,v,1,2.4,1,0xb0bdd0,.12,0,.07*s);
          for(let j=0;j<6;j++)b.part(post,u,t-.61+j*.23,v,1.02-.035*(j-2)**2,.117,1.02-.035*(j-2)**2,silk,.08,0,s*.17);
        }
      }
      if(deep&&webs&&i%2){
        // Thin strands radiate from a pin in the side wall.
        const strand=(u,v)=>[x-r*.71+Math.cos(u)*v*2,y+3.5+Math.sin(u)*v*2,z+.33*v];
        const thread=(a,c)=>{for(const p of [a,c,[c[0]+.072,c[1]+.058,c[2]]])b.vertex(...p,0xd8e2f2)};
        for(let j=0;j<10;j++){
          const a=j*Math.PI/5;
          thread(strand(a,0),strand(a,1.5));
          for(let d=.25;d<=1;d+=.25)thread(strand(a,d),strand(a+Math.PI/5,d));
        }
      }
    }
    const gates=l.portals.map(([x,z])=>{
      const gate=new T.Group(),frame=batch(gate,painted),glow=batch(gate,lit);
      entrance(frame,glow,x,h(x,z),z,z>0?Math.PI:0,l.theme);
      frame.done();glow.done();group.add(gate);
      return {gate,x,z};
    });
    const [x,z]=l.chest,y=h(x,z);
    const chest=new T.Group();group.add(chest);
    const body=batch(chest,painted),lock=batch(chest,lit);

    const rounded=Land.bevel(1,1,1);
    body.part(rounded,x,y+.38,z,1.6,.73,.95,wood);
    body.part(rounded,x,y+.9,z,1.65,.32,1,leather);
    body.part(box,x,y+.72,z,1.66,.078,1.02,gold);
    for(const u of [-.58,0,.58]){
      body.part(rounded,x+u,y+.38,z,.12,.77,1,gold);
      body.part(rounded,x+u,y+.91,z,.12,.36,1.07,gold);
    }
    body.part(box,x,y+.63,z+.532,.36,.36,.07,dark,0,0,Math.PI/4);
    lock.part(gem,x,y+.63,z+.58,.25,.32,.16,0xffd958);
    body.done();lock.done();b.done();g.done();
    return {group,floor:ground.done(),lights,chest,gates};
  }
  const crossings=[],ground=(x,z)=>G.terrain.local(H.site,x,z);
  // Blend the real terrain through the shallows. At a grazing angle
  // the reflected sky replaces the bed, even close to the bank.
  const waterLight=`
    varying vec3 sight;
    uniform vec3 horizon;
    uniform float daylight;
    vec4 water(float depth,float wave,float foam,vec3 tint){
      float grazing=pow(1.-clamp(normalize(sight).y+.035*wave,0.,1.),4.);
      float reflectance=.06+.51*grazing;
      vec3 color=mix(tint*(.35+.65*daylight),horizon,reflectance);
      color+=vec3(.46,.62,.67)*foam*(.34+.66*daylight);
      return vec4(color,clamp(.36+.63*depth+.36*grazing+.48*foam,0.,1.));
    }`;
  const waterUniforms={time:pondTime,horizon:{value:new T.Color()},daylight:{value:1}};
  function watercourse(b,g){
    const ribbon=[],uv=[];
    function edge(z,s){
      const p=H.brook(z);
      ribbon.push(p.x+s*(p.r+.52),p.y-.008,z);
      uv.push(s,z);
    }
    for(let z=79;z<125;z+=.25){
      edge(z,-1);edge(z+.25,-1);edge(z,1);
      edge(z,1);edge(z+.25,-1);edge(z+.25,1);
      if(z%1||z<84||z>119)continue;
      const p=H.brook(z),s=Math.sin(z*38)>0?1:-1,x=p.x+s*p.r;
      if(H.bridge(x,z))continue;
      b.part(stone,x,p.y+.04,z,.9,.62,.84,0x697674,.15,z);
      for(let i=1;i<=4;i++){
        const a=x+s*.19*i,c=z+.33*Math.cos(i*z);
        b.part(cone,a,ground(a,c)+.24,c,.15,.94,.16,0x94a257,.18*i,0,-s*.1*i);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(ribbon,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    surface.add(new T.Mesh(geo,new T.ShaderMaterial({
      transparent:true,uniforms:waterUniforms,
      vertexShader:`varying vec2 flow;varying vec3 sight;
        void main(){sight=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;flow=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`${waterLight}varying vec2 flow;uniform float time;
        void main(){
          float x=flow.x,z=flow.y+time*1.45;
          float a=sin(10.*z+sin(x*14.+z)+sin(4.*x)*2.);
          float b=sin(4.*z+sin(x*8.))+sin(x*22.+z*.7);
          vec3 base=mix(vec3(.016,.11,.16),vec3(.045,.29,.25),smoothstep(.05,.82,abs(x)));
          // Contact shade on the water under each span.
          float span=min(abs(flow.y-${H.bridges[0].z.toFixed(1)}),abs(flow.y-${H.bridges[1].z.toFixed(1)}));
          float light=mix(.42,1.,smoothstep(1.2,2.25,span));
          float bank=smoothstep(.62,.85,abs(x)+.035*b);
          float foam=smoothstep(2.1,2.9,a+b)+bank*.42*smoothstep(.3,1.5,b);
          gl_FragColor=water(1.-bank,b,foam*light,base+.012*b);
          gl_FragColor.rgb*=light;
        }`
    })));
    for(const {x,y,z} of H.bridges){
      const plane=new T.Mesh(new T.PlaneGeometry(10,3.1).rotateX(-Math.PI/2),matte);
      plane.position.set(x,y,z);plane.visible=false;surface.add(plane);crossings.push(plane);
      for(let i=0;i<24;i++){
        const a=x-5+(i+.5)*10/24;
        b.part(box,a,y-.1,z,.405,.2,3.38+.13*Math.sin(i*7),[wood,0xa66c40,0x96663f][i%3]);
        for(const s of [-1,1])b.part(post,a,y,z+s*1.29,.074,.035,.074,dark);
      }
      for(const s of [-1,1]){
        const c=z+1.54*s;
        b.part(box,x,y-.29,c,10,.28,.24,dark);
        b.part(box,x,y+.85,c,9.2,.13,.15,wood);
        for(let i=-2;i<=2;i++){
          const a=x+i*2.22;
          b.part(post,a,y-.45,c,.26,3.1,.26,dark);
          for(let j=0;j<3;j++)b.part(post,a,y+.67+j*.061,c,.3,.05,.3,0xd5ae76);
          if(i<2)b.part(box,a+1.11,y+.43,c,2.33,.1,.1,wood,0,0,.3*(i%2?1:-1));
        }
      }
      lamp(b,g,x-4.55,y,z-1.8);lamp(b,g,x+4.55,y,z+1.8);
    }
  }

  // Each scene has its own radius. Rebase against the active road origin
  // so landmarks stay put when the player changes their nearest site.
  const scenes=[];
  function spot(x,z,r,build){scenes.push({x,z,r,build});}
  function group(parent,x=0,y=0,z=0){
    const m=new T.Group();m.position.set(x,y,z);parent.add(m);return m;
  }
  function scenery(outdoors,x,z,t){
    for(const s of scenes){
      const near=outdoors&&(s.x-x)**2+(s.z-z)**2<s.r*s.r;
      if(near&&!s.node){
        s.node=group(root);
        s.tick=s.build(s.node,s.x,s.z,ground(s.x,s.z));
      }
      if(!s.node)continue;
      s.node.visible=near;
      if(!near)continue;
      s.node.position.copy(surface.position);
      s.tick?.(t,x,z);
    }
  }

  // An open breach faces the path. Missing courses expose a timber floor.
  for(const [cx,cz,height] of H.ruins)spot(cx,cz,156,(node,x,z,y)=>{
    // Cut a sightline only through masonry between the lens and the player.
    const wall=matte.clone(),target={value:V()};
    wall.onBeforeCompile=shader=>{
      shader.uniforms.heroWorld=target;
      shader.vertexShader='uniform vec3 heroWorld; varying vec3 ruinTarget;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nruinTarget=(viewMatrix*vec4(heroWorld,1.)).xyz;');
      shader.fragmentShader='varying vec3 ruinTarget;\n'+shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        vec3 toward=normalize(ruinTarget);
        float along=dot(-vViewPosition,toward);
        float radius=length(-vViewPosition-toward*along);
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        if(along<length(ruinTarget)+.35 && smoothstep(1.1,4.4,radius)<noise)discard;`);
    };
    const b=batch(node,wall),g=batch(node,lit),n=18;
    for(let j=0;j<height+2;j++)for(let i=0;i<n;i++){
      const a=(i+(j%2)*.5)*Math.PI*2/n,u=Math.sin(a),v=Math.cos(a);
      if(j>height*.68-3*v+1.3*Math.sin(a*3)+Math.sin(i*91)||
        (v>.8&&Math.abs(u)<.35&&j<6)||(j>=7&&j<=9&&i%5===0))continue;
      const c=[0x817e74,0x858580,0x656967,0x99917d,0x787775][(i*13+j*7)%5];
      b.part(box,x+4*u,y+j*.89-1.54,z+4*v,1.46,.87,1.04,j===2?0x62654b:c,0,a);
      if(j===5)b.part(box,x+4*u,y+3.22,z+4*v,1.51,.24,1.38,0x64615a,0,a);
      if(j>3&&i%4===1&&j%3===0)for(let k=0;k<5;k++)
        b.part(stone,x+4.56*u+.18*Math.cos(k),y+j*.89-1.5-.39*k,z+4.56*v,.97-k*.13,.82,.67,k%2?0x617534:0x445628);
    }
    for(let i=-2;i<=2;i++)b.part(box,x+i,y+3.36,z-1.5,.31,.34,5+.7*Math.sin(i*7),dark,.08,0,.1);
    for(let i=0;i<23;i++){
      const a=i*2.4,u=x+(5+i%3)*Math.sin(a),v=z+(5+i%3)*Math.cos(a);
      if(Math.abs(u-x)>1.8)b.part(box,u,ground(u,v)+.14,v,1.25,.65,.87,grey,.37,a,.28);
    }
    if(height===11){
      // A faded split pennant on the old freight road.
      b.part(post,x+3,y+5.8,z+3.88,.14,2.95,.14,dark,0,0,1.57);
      for(let i=0;i<9;i++){
        const u=x+2.1+i*.23,h=3.1+.75*Math.abs(i-4)/4;
        b.part(box,u,y+5.78-h/2,z+3.94+.07*Math.sin(i*2),.24,h,.14,i%8?0x8e302d:0xc19047);
      }
      b.part(box,x+3,y+4.31,z+4.12,.81,.81,.07,0xe2ae56,0,0,.785);
    }
    lamp(b,g,x+2,y,z+4.6);b.done();g.done();
    return (t,u,v)=>target.value.set(u+node.position.x,ground(u,v)+1,v+node.position.z);
  });

  // A broken axle on the pass, and a smaller ore cart by the adit.
  function cart(node,x,z,y,tip){
    const frame=group(node,x,y+(tip?1.13:.64),z),b=batch(frame,painted);
    // The same wheelwright has repaired both wagons. One felloe split
    // near the front spoke and is held together with a leather splice.
    const wheel=new T.TorusGeometry(.54,.085,5,16);
    const split=new T.TorusGeometry(.54,.09,5,14,Math.PI*1.83);
    frame.rotation.set(tip?.2:0,tip?-.65:.34,tip?1.95:0);
    b.part(box,0,0,0,1.72,.21,2.62,dark);
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        b.part(box,s*.84,.24+j*.25,0,.1,.21,2.66,wood);
        b.part(box,0,.24+j*.25,s*1.27,1.63,.21,.1,0xa27047);
      }
      b.part(box,s*.63,-.11,2,.12,.13,3.1,wood);
      for(const c of [-.89,.89]){
        b.part(box,s*.87,.4,c,.14,1,.14,dark);
        const broken=c>0&&s===(tip?1:-1);
        b.part(broken?split:wheel,s*1.03,-.06,c,1,1,1,0x704329,0,Math.PI/2,0,'timber');
        for(let i=0;i<5;i++)b.part(box,s*1.03,-.06,c,.09,1.06,.08,wood,i*Math.PI/5);
        if(broken){
          b.part(box,s*1.03,-.20,c-.51,.19,.44,.14,dark,.27);
          for(const a of [-.33,-.06])b.part(box,s*1.03,a,c-.52-(a+.2)*.27,.22,.075,.21,leather,.27);
        }
        b.part(post,s*1.05,-.06,c,.33,.32,.32,dark,0,0,Math.PI/2);
        b.part(post,s*1.19,-.06,c,.23,.12,.23,gold,0,0,Math.PI/2);
        b.part(box,s*1.26,-.06,c,.05,.13,.11,grey,.62);
      }
    }
    wheel.dispose();split.dispose();
    // Hide straps follow the sides of the load and tuck under the bed.
    for(const c of [-.61,.61]){
      for(const s of [-1,1]){
        b.part(box,s*.91,.42,c,.07,1.12,.17,leather);
        b.part(box,s*.96,.43,c,.06,.24,.24,gold);
        b.part(box,s,.43,c,.04,.12,.13,dark);
        b.part(box,s*.46,1.03,c,.97,.064,.17,leather,0,0,-s*.17);
      }
    }
    if(tip)for(const c of [-.63,.58])b.part(box,0,.56,c,1.56,.9,1.07,0xd6a76a);
    if(!tip)for(let i=0;i<15;i++)b.part(stone,.48*Math.sin(i*7),.74+.12*Math.cos(i),.95*Math.cos(i*4),.65,.6,.59,i%4?grey:0xca723a);
    b.done().castShadow=true;
    const tools=batch(node,painted);
    for(let i=0;i<3;i++){
      const a=x+1.9+i*.65,c=z+.7*Math.cos(i*8),h=ground(a,c);
      tools.part(box,a,h+.32,c,.74,.69,.74,wood,0,i*.32);
      for(const d of [.13,.54])tools.part(box,a,h+d,c,.78,.07,.78,dark,0,i*.32);
    }
    if(!tip){
      tools.part(post,x+1.36,y+.69,z,.089,1.66,.089,wood,0,0,-.42);
      tools.part(gem,x+1.68,y+1.4,z,1.06,.26,.19,0x45454a,0,0,.42);
      tools.part(post,x-1.82,y+.25,z,.86,1.33,.86,wood,0,0,1.57);
    }
    tools.done().castShadow=true;
  }
  spot(-100,69,74,(...args)=>cart(...args,false));
  spot(-145,96,74,(...args)=>cart(...args,true));

  function cook(node,x,z,y){
    const b=batch(node,painted);
    for(const s of [-1,1]){
      b.part(post,x+s*1.13,y+.98,z,.13,2.3,.13,dark,0,0,s*.1);
      b.part(post,x+s*2.36,ground(x+s*2.36,z)+.2,z,.51,2.75,.51,wood,1.57);
    }
    b.part(post,x,y+1.94,z,.12,2.8,.12,dark,0,0,1.57);
    b.part(post,x,y+1.68,z,.05,.6,.05,grey);
    b.part(stone,x,y+1.12,z,1.14,.86,1.14,0x30313b);
    b.part(post,x,y+1.34,z,1.09,.12,1.09,grey);
    b.part(post,x,y+1.4,z,.94,.03,.94,0xb45623);
    b.done();
    const flame=batch(node,lit);
    for(let i=0;i<9;i++){
      const a=i*.698;
      flame.part(cone,.36*Math.cos(a),.38,.36*Math.sin(a),.41,.84+.39*Math.sin(3*a),.46,i%2?0xff8327:0xffc542,0,0,.23*Math.sin(a));
    }
    const fire=flame.done();fire.position.set(x,y+.09,z);
    const smoke=new T.InstancedMesh(stone,new T.MeshBasicMaterial({color:0xc1b6ab,transparent:true,opacity:.16,depthWrite:false}),10);
    smoke.frustumCulled=false;node.add(smoke);
    return t=>{
      fire.scale.y=1+.12*Math.sin(t*12)+.07*Math.sin(t*23);
      fire.rotation.y=.21*Math.sin(t*4);
      for(let i=0;i<10;i++){
        const u=(i+t*2.1)%10;
        obj.position.set(x+.08*u*u+.19*Math.sin(t+u),y+1.55+u*.59,z+.28*Math.cos(2*u+t));
        obj.rotation.set(u,t*.25,u*.7);obj.scale.setScalar((.34+.24*u)*Math.min(1,10-u));
        obj.updateMatrix();smoke.setMatrixAt(i,obj.matrix);
      }
      smoke.instanceMatrix.needsUpdate=true;
    };
  }
  spot(-86,94.2,73,cook);

  // Walk to the water, pause to look out, and carry the pack back uphill.
  function walker(node,from,to,z,offset,coat){
    const actor=group(node),b=batch(actor),legs=[];
    b.part(post,0,1,0,.63,.73,.47,coat);
    b.part(post,0,.88,0,.65,.09,.49,dark);
    b.part(stone,0,1.56,0,.56,.61,.54,coat);
    b.part(stone,0,1.51,.14,.38,.41,.37,0xb87950);
    b.part(box,0,1.2,-.3,.56,.68,.36,wood);
    b.part(post,0,1.56,-.34,.24,.82,.24,0xb8a47d,0,0,1.57);
    for(const s of [-1,1]){
      b.part(box,s*.18,1.26,-.49,.07,.72,.06,dark);
      b.part(post,s*.32,1.07,.1,.17,.61,.17,coat,-.34,0,s*.12);
      b.part(stone,s*.35,.8,.21,.17,.22,.19,0xb87950);
      const leg=group(actor,s*.14,.71,0),p=batch(leg);
      p.part(post,0,-.34,0,.2,.68,.19,dark);
      p.part(box,0,-.61,.06,.22,.2,.33,0x312623);
      p.done();legs.push(leg);
    }
    b.done().castShadow=true;
    return t=>{
      const duration=(to-from)/1.32,u=(t+offset)%(2*duration+10),back=u>=duration+5;
      const v=back?u-duration-5:u,d=Math.min(v,duration),x=back?to-d*1.32:from+d*1.32;
      const step=Math.sin(d*6)*Math.min(1,(duration-d)*4,d*4);
      actor.position.set(x,ground(x,z)+Math.abs(step)*.044,z);
      actor.rotation.y=(back?1.5:.5)*Math.PI+Math.PI*Math.min(1,Math.max(0,v-duration-4));
      legs[0].rotation.x=.48*step;legs[1].rotation.x=-.48*step;
    };
  }
  spot(-64,95,82,node=>walker(node,-82,-39,95,22,0x326760));
  spot(-70,112,73,node=>walker(node,-82,-53,112,5,0xb44d2f));

  function deer(node,x,z,angle,young){
    const body=group(node,x,ground(x,z),z),neck=group(body,0,.98,.58);
    body.rotation.y=angle;body.scale.setScalar(young?.74:1.08);
    const b=batch(body,hideMat),n=batch(neck,hideMat),hide=young?0xc88043:0x93552e;
    b.part(stone,0,.93,0,.69,.76,1.82,hide,0,0,0,'deer');
    b.part(stone,0,1.03,-.46,.76,.85,.92,hide,0,0,0,'deer');
    b.part(stone,0,.85,-.23,.64,.53,1.29,0xe2b880);
    b.part(gem,0,1.09,-.8,.25,.46,.21,0xffefc7,.45);
    n.part(post,0,.34,.17,.39,.93,.38,hide,.46,0,0,'deer');
    n.part(stone,0,.77,.48,.45,.49,.73,hide,0,0,0,'deer');
    n.part(stone,0,.68,.83,.22,.18,.16,dark);
    for(const s of [-1,1]){
      for(const c of [-1,1]){
        const a=x+.2*s*Math.cos(angle)+.52*c*Math.sin(angle);
        const v=z-.2*s*Math.sin(angle)+.52*c*Math.cos(angle);
        const base=(ground(a,v)-body.position.y)/body.scale.y;
        b.part(post,s*.2,(.98+base)/2,c*.52,.122,1-base,.15,hide);
        b.part(post,s*.2,.085+base,c*.52,.132,.19,.17,dark);
      }
      n.part(gem,s*.23,.95,.37,.23,.47,.16,hide,0,0,-s*.96);
      n.part(stone,s*.185,.82,.62,.09,.084,.09,dark);
      if(!young){
        n.part(post,s*.36,1.54,.04,.052,.4,.052,0xe3c68f,-.26,0,-s*.52);
        n.part(post,s*.19,1.2,.29,.07,.72,.07,0xe3c68f,-.54,0,-s*.4);
        n.part(post,s*.29,1.36,.31,.056,.42,.056,0xe3c68f,.34);
      }
    }
    b.done().castShadow=n.done().castShadow=true;
    return t=>{neck.rotation.x=.12+1.63*Math.min(1,Math.max(0,.7+Math.sin(.66*t+x)))+.046*Math.sin(t*5);};
  }

  // Offset wingbeats within the flock.
  function wings(node,x,z,y,birds){
    const count=birds?5:9,flock=new T.InstancedMesh(birds?gem:stone,
      birds?new T.MeshLambertMaterial({color:0x352c32}):new T.MeshBasicMaterial(),2*count);
    node.add(flock);
    flock.frustumCulled=false;
    if(!birds)for(let i=0;i<count*2;i++)flock.setColorAt(i,color.setHex(i%6<2?0x89ebff:0xffbe36));
    return t=>{
      const a=t*(birds?.32:.84)+x;
      flock.position.set(x+Math.sin(a)*(birds?15:2),y+.34*Math.sin(a*3),z+Math.cos(a)*(birds?10:1));
      flock.rotation.y=a+Math.PI/2;
      for(let i=0;i<count;i++){
        const k=Math.sin((birds?6:17)*t+i)*(birds?.52:1.16),r=birds?.51:.075;
        for(const s of [-1,1]){
          obj.position.set(i*.91-3+s*r*Math.cos(k),.38*Math.sin(i*8)+r*Math.sin(k),Math.abs(i-2)*.93);
          obj.rotation.set(0,0,s*k);
          if(birds)obj.scale.set(1.22,.16,.54);
          else obj.scale.set(.16,.036,.21);
          obj.updateMatrix();flock.setMatrixAt(2*i+(s+1)/2,obj.matrix);
        }
      }
      flock.instanceMatrix.needsUpdate=true;
    };
  }
  for(const [x,z] of [[-19,56],[-147,-6],[-360,340]])spot(x,z,101,(node,a,c,y)=>wings(node,a,c,(a===-19?4.6:y+7),true));
  for(const [x,z] of H.glades)spot(x,z,72,(node,a,c,y)=>{
    const b=batch(node);
    // Split hoof marks lead from the road into the clearing.
    const [dx,dz]=a===-164?[28,0]:a===-450?[0,-18]:[14,-11];
    for(let i=0;i<19;i++){
      const u=x+dx*i/19+.27*(i%2),v=z+dz*i/19+Math.sin(i*.52);
      for(const s of [-1,1])b.part(stone,u+.055*s,ground(u+.055*s,v)+.012,v,.091,.04,.24,0x51392b,0,Math.atan2(dx,dz)+s*.18);
    }
    for(let i=0;i<78;i++){
      const u=x+Math.sin(i*31)*(3+i%6),v=z+Math.cos(i*31)*(3+i%6),h=ground(u,v);
      b.part(post,u,h+.17,v,.044,.39,.044,0x657338);
      b.part(stone,u,h+.39,v,.23,.14,.22,[0xffcf57,0x997ac2,0xffefbe][i%3]);
    }
    b.done();
    const buck=deer(node,x-2,z,-1.12,false),fawn=deer(node,x+1,z-1,1.2,true);
    const flutter=wings(node,x+2,z+3,y+1.31,false);
    return t=>{buck(t);fawn(t);flutter(t);};
  });

  function buildSurface(){
    const b=batch(surface,painted),g=batch(surface,lit),h=(x,z)=>G.terrain.local(H.site,x,z);
    const {x,z}=H.door;
    entrance(b,g,x-2,h(x,z),z,Math.PI/2);
    // A second canvas tent and an open cooking fire on the camp terrace.
    const cx=-86,cz=98,y=h(cx,cz);
    for(const s of [-1,1]){
      b.part(box,cx+s*1.13,y+1.25,cz,3.6,.12,4.7,0xd6a76a,0,0,-s*.85);
      b.part(box,cx+s*1.16,y+1.28,cz-2.35,3.66,.16,.19,wood,0,0,-s*.85);
      b.part(box,cx,y+1.34,cz+s*2.3,.16,2.85,.16,dark);
      b.part(box,cx+s*1.15,y+.45,cz,1,.62,3.9,0x764536);
    }
    b.part(box,cx,y+2.62,cz,.19,.17,5.5,wood);
    b.part(box,cx,y+.06,cz,4.3,.11,4.7,0x814336);
    for(let i=0;i<10;i++){
      const a=i*.628;
      b.part(stone,cx+Math.sin(a)*.8,y+.17,cz-3.8+.8*Math.cos(a),.65,.49,.65,grey);
    }
    watercourse(b,g);
    for(const w of H.water){
      const mat=new T.ShaderMaterial({transparent:true,uniforms:waterUniforms,vertexShader:`
        varying vec3 p,sight;
        void main(){sight=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`
        ${waterLight}varying vec3 p;uniform float time;
        void main(){
          vec2 uv=p.xz;
          float wave=sin(uv.y*6.+sin(uv.x*.34+uv.y*.71+time)*1.6+sin(uv.x*1.8+time)+time*1.4)+.52*sin(uv.x*3.-time+uv.y*13.);
          float broken=sin(uv.x*.8+uv.y*.3+time*.86)+sin(uv.x*3.1+uv.y*.9+time*.2);
          float glint=smoothstep(1.19,1.5,wave)*smoothstep(.1,1.7,broken);
          float shade=.78+.2*sin(uv.x*.37+sin(uv.y*.52+wave*.08));
          // Same signed distance as H.shore, in metres.
          vec2 q=uv/vec2(${w.a.toFixed(1)},${w.b.toFixed(1)});
          float angle=atan(q.y,q.x);
          float edge=(1.-length(q)-.066*sin(angle*3.+.7)-.05*cos(angle*5.))*${w.b.toFixed(1)};
          float depth=smoothstep(0.,13.,edge+.25*wave);
          float foam=(1.-smoothstep(.12,.65,abs(edge-.39+.21*wave)))*smoothstep(-1.,1.,broken);
          vec3 col=mix(vec3(.046,.31,.27),vec3(.012,.065,.142),depth);
          gl_FragColor=water(depth,wave,glint+.58*foam,col*shade+.01*wave);
        }`});
      const m=new T.Mesh(new T.PlaneGeometry(w.a*2.28,w.b*2.28).rotateX(-Math.PI/2),mat);
      m.position.set(w.x,w.y,w.z);surface.add(m);
      if(w.pier){
        G.startWater?.landing({part:b.part,box,post,gem,glow:g.part},-13.74,w.y,38.57,-Math.PI/2,0x2e807d,'fish');
      }else{
        // Rafts of white lilies in the shallow water opposite the brook.
        for(let i=0;i<24;i++){
          const a=i*2.4,x=w.x+7*Math.cos(a)+3*Math.sin(i),z=w.z+7.5+1.34*Math.cos(i*4);
          b.part(post,x,w.y+.062,z,1.16,.068,.99,0x56824b,0,a);
          if(i%3)continue;
          for(let j=0;j<6;j++){
            const t=j*Math.PI/3;
            b.part(gem,x+.17*Math.sin(t),w.y+.196,z+.17*Math.cos(t),.19,.43,.19,0xffeddb,.93,t);
          }
          b.part(gem,x,w.y+.26,z,.18,.21,.18,0xfec047);
        }
      }
      for(let i=0;i<95;i++){
        const t=i*6.283/95,r=1-.066*Math.sin(t*3+.7)-.05*Math.cos(t*5);
        const a=w.x+Math.cos(t)*w.a*r,c=w.z+Math.sin(t)*w.b*r;
        if(Math.abs(a-H.brook(c)?.x)<3.6)continue;
        if(w.pier&&Math.abs(a+17)<3&&c<50)continue;
        if(i%7<3)for(let j=0;j<6;j++)
          b.part(cone,a+.19*j,w.y+.25,c+.32*Math.cos(i+j),.15,1+.46*Math.sin(i*j),.12,0x87964a,.13,0,.11*j-.26);
        else if(i%4===0)b.part(stone,a,w.y+.05,c,1.65,.82,1.34,grey,.2,t);
      }
    }
    const pier=batch(surface,painted);
    pier.part(box,-18.05,1.21,39,.67,.45,.8,dark);
    pier.part(post,-18.05,1.47,39,.53,.12,.53,wood);
    pier.part(post,-18,1.98,39,.056,3.5,.056,wood,.81);
    for(let i=0;i<38;i++)pier.part(box,-17,.9,23.25+i*.5,3.2,.18,.485,i%3===0?0xa67549:0x855939);
    for(const s of [-1,1]){
      for(let i=0;i<=5;i++){
        const z=23.4+i*3.6;
        pier.part(post,-17+1.54*s,.1,z,.26,3.25,.26,dark);
        for(let j=0;j<3;j++)pier.part(post,-17+1.54*s,1.32+j*.07,z,.31,.055,.31,0xc19965);
      }
      lamp(b,g,-17+1.48*s,.99,41.4);
    }
    pier.done().castShadow=true;
    b.done().castShadow=true;g.done();
    // One continuous pick surface between planks, clear of lamp posts.
    deck=new T.Mesh(new T.PlaneGeometry(3.1,19).rotateX(-Math.PI/2),matte);
    deck.position.set(-17,.99,32.5);deck.visible=false;surface.add(deck);
  }
  const lamps=Array.from({length:3},()=>{
    const light=new T.PointLight(0xff9945,5,13,1.4);root.add(light);return light;
  });
  return {
    get inside(){return inside},
    update(id,pose,t,eye,sky){
      if(sky){
        waterUniforms.horizon.value.copy(sky.mid.value);
        waterUniforms.daylight.value=sky.sun.value;
      }
      const o=G.road.origin(id),l=H.level(id,pose.x);
      inside=!!l;pondTime.value=t;
      mouthsNear(o,pose,eye);
      if(active)active.group.visible=false;
      surface.position.set(H.origin.x-o.x,0,H.origin.z-o.z);
      const x=pose.x-surface.position.x,z=pose.z-surface.position.z;
      surface.visible=!l&&o.world===H.origin.world&&Math.abs(x+47)<169&&Math.abs(z-79)<160;
      scenery(!l&&o.world===H.origin.world,x,z,t);
      if(surface.visible&&!outside){buildSurface();outside=true;}
      for(const light of lamps)light.visible=false;
      if(!l)return;
      // A player may travel to every region in a single session. Retain
      // the current cave pair for the return walk and release older meshes.
      if(!rooms.has(l)){
        for(const [floor,room] of rooms)if(floor.index!==l.index){
          root.remove(room.group);
          room.group.traverse(node=>node.geometry?.dispose());
          rooms.delete(floor);
        }
        rooms.set(l,chamber(l));
      }
      // The texture rows follow the seven named strata and one gravel
      // square. Only the visible floor drives the shared material.
      if(active!==rooms.get(l)){
        const [u,v,gain]=strata[l.theme??'limestone'];
        deposit.set(u,v,gain,l.theme==='ember'?(l.deep?1.4:.76):0);
      }
      active=rooms.get(l);active.group.visible=true;
      for(const {gate,x,z} of active.gates){
        const u=pose.x-l.base,v=pose.z,dx=eye.x-pose.x,dz=eye.z-v;
        const k=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)));
        gate.visible=k===0||Math.hypot(x-u-k*dx,z-v-k*dz)>3.3;
      }
      active.chest.visible=!!H.treasure(G.ui?.c,l);
      const distance=([u,y,v])=>(u+l.base-pose.x)**2+(v-pose.z)**2;
      const near=active.lights.slice().sort((a,b)=>distance(a)-distance(b));
      lamps.forEach((light,i)=>{
        const [u,y,v]=near[i];light.visible=true;
        light.position.set(l.base+u,y,v);
        light.color.setHex(i===1?0xff9945:seams[l.theme]?.light??(l.deep?0x749eff:0xff9945));
        light.intensity=19+.8*Math.sin(7*t+i);
      });
    },
    pick(ray,hit){
      const target=inside?active.floor:surface.visible&&deck;
      if(!target)return null;
      const p=inside?ray.intersectObject(target,false)[0]:ray.intersectObjects([deck,...crossings],false)[0];
      return p?hit.copy(p.point):null;
    }
  };
};
}
