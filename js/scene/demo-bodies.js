// Tripo H2.5 noncommercial preview. See docs/demo-roster.md for provenance.
// Landmarks in exported metres: crown, jaw, shoulder Y, hip, knee, shoulder X,
// elbow X, wrist X, neck radius, arm radius scale, depth centre, face depth origin.
(() => {
  const T=THREE;
  // Source artwork width, height, crown, soles, eye line and base complexion.
  const paint={
    'horned-female':[1254,1254,19,1197,101,0x70402a],
    'undead-female':[1254,1254,10,1220,74,0x97898d],
    'undead':[1254,1254,6,1206,94,0x97898d],
    troll:[1254,1254,59,1159,195,0x597588],
    "troll-female":[1254,1254,7,1224,76,0x64839d],
    horned:[1254,1254,14,1208,99,0x663c2c],
    'gnome-female':[1254,1254,11,4712,591,0xd68757],
    'gnome':[1254,1254,40,1186,211,0xc4794e],
    'elf-female':[1254,1254,18,1224,95,0x98687c],
    'elf':[1254,1254,22,1215,84,0x916c7f],
    'dwarf-female':[1254,1254,60,1177,152,0xca8258],
    'human-female':[1254,1254,17,1225,114,0xbd7139],
    'orc-female':[1254,1254,81,1144,145,0xa28b39],
    orc:[1402,1122,64,1062,115,0xa28b39],
    dwarf:[1254,1254,52,1172,130,0xc27951],
    human:[1536,1024,13,1006,75,0xa76436]
  };
  const irisRegion={
    'horned-female':[.03,.01,7],
    'undead-female':[.021,.008,6],
    'undead':[.021,.008,6],
    troll:[.023,.008,6],
    "troll-female":[.016,.007,5],
    horned:[.027,.008,5],
    'gnome-female':[.151,.062,44],
    'gnome':[.044,.016,10],
    'elf-female':[.021,.011,6],
    elf:[.017,.009,5],
    'dwarf-female':[.034,.014,9],
    'human-female':[.031,.0145,6.5],
    'orc-female':[.0195,.009,5.8],
    orc:[.0195,.009,5.2],
    dwarf:[.026,.011,6.1],
    human:[.0146,.008,5.2]
  };
  const profiles={
    'horned-female':[1,.835,.742,.458,.261,.143,.256,.389,.119,1.88,-.03,.001],
    'undead-female':[.974,.852,.810,.484,.273,.108,.252,.394,.068,1.99,-.017,.012],
    'undead':[.975,.818,.817,.474,.258,.131,.269,.401,.078,1.97,-.029,.102],
    troll:[.893,.722,.747,.434,.249,.136,.259,.421,.112,2.03,-.088,.029],
    "troll-female":[1,.875,.797,.493,.284,.106,.242,.391,.13,2.01,-.012,.009],
    horned:[1,.833,.785,.466,.278,.155,.268,.395,.114,1.97,-.03,.012],
    'gnome-female':[.932,.708,.642,.392,.235,.128,.212,.355,.132,1.77,-.018,.002],
    'gnome':[.924,.655,.588,.363,.19,.136,.219,.333,.148,1.71,-.045,-.008],
    'elf-female':[.941,.815,.734,.477,.242,.104,.222,.382,.089,2.18,-.026,-.011],
    'elf':[.969,.856,.772,.491,.256,.11,.23,.371,.087,2.08,-.048,-.016],
    'dwarf-female':[.931,.748,.683,.42,.235,.153,.269,.352,.103,1.78,.005,.029],
    'human-female':[.966,.797,.738,.457,.231,.118,.25,.381,.073,1.94,-.027,-.021],
    'orc-female':[.942,.819,.726,.446,.232,.119,.258,.394,.068,2.05,-.014,0],
    human:[.872,.75,.668,.434,.231,.105,.245,.38,.058,2.08,-.027,-.018],
    orc:[.749,.635,.585,.35,.186,.127,.246,.393,.064,2.42,-.009,.008],
    dwarf:[.945,.766,.685,.41,.216,.159,.27,.386,.094,1.82,-.026,.012],
  };
  // Both Cloudborn factions share the elf source and texture cache.
  // Their frame, skin, hair and equipment still use the saved race ID.
  const id=c=>{
    const base=c.race==='skyhigh'||c.race==='skywild'?'elf':c.race;
    const k=base+(c.body==='female'?'-female':'');
    return profiles[k]?k:'';
  };
  const sources=new Map(),requests=new Map(),failed=new Set();
  const {smoothstep,lerp}=T.MathUtils;
  // Keep a single promise for every waiting actor and portrait. Restarting
  // a stalled download must also wake the callers holding that promise.
  const downloads=new Map();
  async function download(key,retry){
    const job={controller:new AbortController(),start:performance.now()};
    downloads.set(key,job);
    const timer=setTimeout(()=>job.controller.abort(),120000);
    try{
      return await load(key,retry,job.controller.signal);
    }catch(error){
      if(job.restart)return download(key,true);
      throw error;
    }finally{
      clearTimeout(timer);
      if(downloads.get(key)===job)downloads.delete(key);
    }
  }
  async function load(key,retry,signal){
    const file='art/'+key+'-h25-demo.glb?v=uv3';
    const response=await fetch(file,{cache:retry?'reload':'force-cache',signal});
    if(!response.ok) throw Error('Demo model HTTP '+response.status);
    const bytes=await response.arrayBuffer(), header=new DataView(bytes);
    const length=header.getUint32(12,true), start=28+length;
    const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)));
    const prim=doc.meshes[0].primitives[0];
    function attribute(id,size,Type=Float32Array){
      const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];
      return new T.BufferAttribute(new Type(bytes,start+v.byteOffset+(a.byteOffset||0),a.count*size),size);
    }
    async function texture({index},color=false){
      const img=doc.images[doc.textures[index].source], v=doc.bufferViews[img.bufferView];
      const blob=new Blob([new Uint8Array(bytes,start+v.byteOffset,v.byteLength)],{type:img.mimeType});
      const tex=new T.Texture(await createImageBitmap(blob,{colorSpaceConversion:'none'}));
      tex.flipY=false;
      if(color)tex.colorSpace=T.SRGBColorSpace;
      tex.anisotropy=4;
      tex.needsUpdate=true;
      return tex;
    }
    const mat=doc.materials[prim.material], pbr=mat.pbrMetallicRoughness;
    const [map,normalMap,roughnessMap]=await Promise.all([
      texture(pbr.baseColorTexture,true),texture(mat.normalTexture),texture(pbr.metallicRoughnessTexture)
    ]);
    // Image decoding can finish after the request has been superseded.
    if(signal.aborted){
      for(const t of [map,normalMap,roughnessMap])t.image.close?.();
      throw Error('Model request cancelled');
    }
    map.anisotropy=8;
    const source={map,normalMap,roughnessMap,position:attribute(prim.attributes.POSITION,3),
      uv:attribute(prim.attributes.TEXCOORD_0,2),index:attribute(prim.indices,1,Uint32Array)};
    source.users=0;
    source.retire=()=>{
      clearTimeout(source.timer);
      source.timer=setTimeout(()=>{
        if(source.users)return;
        sources.delete(key);requests.delete(key);
        for(const tex of [map,normalMap,roughnessMap]){
          tex.dispose();tex.image.close?.();
        }
      },12000);
    };
    sources.set(key,source);
    source.retire();
    return source;
  }

  // Relax only the selected surface, treating UV seam copies as one point.
  // Keep the perimeter fixed so neighboring features retain their shape.
  function soften(p,a,faces,mask){
    const groups=new Map(), vertices=[];
    for(let i=0;i<p.count;i++)if(mask[i]){
      const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i);
      let point=groups.get(key);
      if(!point){
        point={ids:[],neighbors:new Set(),next:new T.Vector3()};
        groups.set(key,point);
      }
      point.ids.push(i);
      vertices[i]=point;
    }
    for(let j=0;j<faces.length;j+=3){
      for(let k=0;k<3;k++){
        const point=vertices[faces[j+k]];
        if(!point)continue;
        point.neighbors.add(faces[j+(k+1)%3]);
        point.neighbors.add(faces[j+(k+2)%3]);
      }
    }
    const temp=new T.Vector3();
    for(let pass=0;pass<12;pass++){
      for(const {ids,neighbors,next} of groups.values()){
        if(!neighbors.size)continue;
        next.set(0,0,0);
        for(const i of neighbors)next.add(temp.fromBufferAttribute(a,i));
        next.divideScalar(neighbors.size).lerp(temp.fromBufferAttribute(a,ids[0]),1-mask[ids[0]]*.62);
      }
      for(const {ids,neighbors,next} of groups.values()){
        if(neighbors.size)for(const i of ids)a.setXYZ(i,next.x,next.y,next.z);
      }
    }
  }

  // Locate joints in the source stance once. Several casts stand with
  // ankles farther apart than knees and much farther forward than hips.
  function legSection(p,y){
    let left=Infinity,right=0,front=-Infinity,back=Infinity;
    for(let i=0;i<p.count;i++){
      if(Math.abs(p.getY(i)-y)>.008)continue;
      const x=Math.abs(p.getX(i)),z=p.getZ(i);
      left=Math.min(left,x);right=Math.max(right,x);
      front=Math.max(front,z);back=Math.min(back,z);
    }
    return {x:(left+right)/2,z:(back+front)/2,extent:right};
  }

  // Rest space follows the existing fighter's IK pivots. Keep the same reach,
  // shoulder separation, planted feet and hit frames as the procedural fighter.
  function fit(f,c,skin,pants){
    const key=id(c),source=sources.get(key);
    const [height,jaw,sy,hip,knee,sx,elbow,wrist,neck,scale,depth,faceZ]=profiles[key];
    const eq=c.eq||c.gear||{};
    const clad=eq.ch && (key!=='orc'||WI.item(eq.ch)?.arm==='c');
    const {B,L}=f,look=WI.look(c), {position:p,uv,index,map,normalMap,roughnessMap}=source;
    const [width,rows,top,sole,eyes,base]=paint[key];
    const ankle=knee*.27,soleY=-.04-L.th-L.sh;
    const shinAxis=source.shinAxis??=legSection(p,knee*.4);
    const kneeAxis=source.kneeAxis??=legSection(p,knee);
    const hipAxis=source.hipAxis??=legSection(p,hip);
    const linen=[.082,.057,.052];
    const ref=new T.Color(base), iris=new T.Color(WI.palette(c).eye[look.eye]);
    const natural=['horned','troll','undead'].includes(c.race);
    const moustache=key==='dwarf' && look.detail===0;
    const hair=new T.Color(WI.palette(c).hair[look.hair]);
    const landmarks=new T.Float32BufferAttribute(new Float32Array(4*p.count),4);
    const bones=[], inverse=[], bind=(key,x,y,z,roll=0)=>{
      const rest=new T.Matrix4().makeRotationZ(roll).setPosition(x,y,z);
      inverse.push(rest.invert());
      return bones.push(B[key])-1;
    };
    const hips=bind('pelvis',0,0,0),chest=bind('chest',0,0,0),head=bind('head',0,L.hy,0);
    const sides={};
    for(const s of [-1,1]){
      const k=s===1?'L':'R',roll=s*Math.PI/2;
      sides[s]={upper:bind('u'+k,s*L.sx,L.sy,0,roll),fore:bind('f'+k,s*(L.sx+L.ua),L.sy,0,roll),
        thigh:bind('t'+k,s*.1,-.04,0),shin:bind('s'+k,s*.1,-.04-L.th,0),
        foot:bind('o'+k,s*.1,soleY,0)};
    }
    const g=new T.BufferGeometry(), a=p.clone(), ids=new T.Uint8BufferAttribute(new Uint8Array(4*p.count),4);
    const weights=new T.Float32BufferAttribute(new Float32Array(4*p.count),4);
    const colors=new T.Float32BufferAttribute(new Float32Array(3*p.count),3);
    const regions=new Uint8Array(p.count);
    const roundJaw=key==='elf-female'||key==='gnome-female';
    const mm=260/(height-jaw);
    const softenMask=roundJaw||natural?new Float32Array(p.count):null;
    for(let i=0;i<p.count;i++){
      const s=p.getX(i)<0?-1:1,x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i),side=sides[s];
      const arm=smoothstep(x,sx*.73,sx*1.23)*smoothstep(y,sy-.107,sy-.046)*
        (1-smoothstep(y,jaw-.01,jaw+.015)*(1-smoothstep(x,neck,neck*1.55)));
      let skull=(key==='troll'?smoothstep(z,-.104,-.046):key==='undead'?smoothstep(z,.008,.069)*(1-smoothstep(x,.061,.083)):1)*smoothstep(y,jaw-.032,jaw+.003)*(1-smoothstep(x,neck,neck*1.38));
      // The chin extends below the jaw landmark. Keep its underside with
      // the mandible while the throat continues to blend into the torso.
      if(roundJaw && y>jaw-.04){
        const chin=smoothstep((z-faceZ)*mm,27,76)*(1-smoothstep(x*mm,75,100));
        skull=Math.max(skull,chin*smoothstep((y-jaw)*mm,-37,-11));
      }
      const leg=1-smoothstep(y,hip-.065,hip+.02);
      let X=x*L.sx/sx,Y=(y-hip)*L.sy/(sy-hip),Z=(z-depth)*scale*.79;
      let b=hips,d=chest,w=smoothstep(y,hip,hip+.078);
      if(leg){
        const t=1-leg;
        const shin=Math.min(1,Math.max(0,(knee-y)/(knee-ankle)));
        const thigh=Math.max(0,(y-knee)/(hip-knee));
        const ax=lerp(lerp(kneeAxis.x,shinAxis.x,shin),.055,thigh);
        const az=lerp(lerp(kneeAxis.z,shinAxis.z,shin),depth,thigh);
        const foot=1-smoothstep(y,ankle*.7,ankle*1.4);
        const legY=y<ankle?soleY-.05*(1-y/ankle):-.04-L.th+thigh*L.th-shin*L.sh;
        X=lerp(.1+(x-ax)*scale*.82,X,t);
        Y=lerp(legY,Y,t);
        Z=lerp((z-az)*scale*lerp(.76,.92,foot),Z,t);
        b=side.shin;d=side.thigh;w=smoothstep(y,knee-.03,knee+.03);
        if(foot){d=side.foot;w=foot;}
        if(eq.fe && shin>.08){
          const k=Math.min(1,.06/(Math.hypot(X-.1,Z)||1));
          const tuck=lerp(1,k,smoothstep(shin,.08,.32));
          X=.1+(X-.1)*tuck;Z*=tuck;
          if(shin>.54)regions[i]=1;
        }
        if(y>hip-.08){b=side.thigh;d=hips;w=t;}
      } else if(arm){
        const U=x<elbow?(x-sx)*L.ua/(elbow-sx):L.ua+(x-elbow)*L.fa/(wrist-elbow);
        X=lerp(X,L.sx+U,arm);
        Y=lerp(Y,L.sy+(y-sy)*scale,arm);
        Z=lerp(Z,(z-(key==='undead'?.063:depth)-.032*smoothstep(x,elbow,wrist))*scale,arm);
        b=chest;d=side.upper;w=arm;
        if(x>elbow-.04){b=side.upper;d=side.fore;w=smoothstep(x,elbow-.035,elbow+.035);}
      } else if(skull){
        const wide=[1,1.07,.925,1.018][look.face];
        const size=L.head*.26/(height-jaw);
        X=lerp(X,x*size*wide,skull);
        Y=lerp(Y,L.hy+(y-jaw)*size,skull);
        Z=lerp(Z,f.demoLean+(z-faceZ)*size,skull);
        b=chest;d=head;w=skull;
      }
      // Blend the forearm into the closed grip. Match the wrist ring
      // independently of the presence of gloves or a bracer.
      if(arm && x>elbow){
        const end=smoothstep(x,wrist-.048,wrist-.003);
        const r=lerp(eq.wr?.057:clad?.07:.105,.039,end);
        const k=Math.min(1,r/(Math.hypot(Y-L.sy,Z)||1));
        Y=L.sy+(Y-L.sy)*k;
        Z*=k;
      }
      if(!arm && !skull){
        const t=smoothstep(Y,.015,.37);
        const radius=Math.hypot(X/(L.sx*(.69+.33*t)),Z/(.134+.055*t));
        if(radius>1 && Y>-.12){
          const k=lerp(1,1/radius,smoothstep(Y,-.12,-.04));
          X*=k;Z*=k;
        }
      }
      // Align the two thighs with the continuous hip surface before
      // blending back into the narrower waist of the combat rig.
      if(y>knee && y<hip+.12){
        const blend=smoothstep(y,knee+(hip-knee)*.22,hip-.005)*(1-smoothstep(y,hip+.016,hip+.12));
        X=lerp(X,x*(.2/hipAxis.extent),blend);
        Z=lerp(Z,(z-hipAxis.z)*scale*.76,blend);
      }
      // Hide covered skin under the fitted cuirass, and pull the shoulder
      // into the socket so the cloak and shoulder pads can move freely.
      if(clad && !skull && Y>-.03 && x<sx*1.16){
        const tuck=(1-smoothstep(x,sx*.84,sx*1.16))*smoothstep(Y,-.03,.05);
        X*=1-.16*tuck; Z*=1-.17*tuck; Y-=.064*smoothstep(Y,.355,.51)*tuck;
      }
      if(arm && eq.ch && x<elbow){
        const radius=lerp(.104,clad?.059:.086,smoothstep(x,sx,elbow));
        const k=lerp(1,Math.min(1,radius/(Math.hypot(Y-L.sy,Z)||1)),arm);
        Y=L.sy+(Y-L.sy)*k; Z*=k;
      }
      if(clad && arm){
        const k=1-.43*smoothstep(x,sx*.73,sx*.96)*(1-smoothstep(x,sx*1.16,elbow));
        Y=L.sy+(Y-L.sy)*k;
        Z*=k;
      }
      // Hands close around game weapons. Boots cover the feet.
      // The hunched back rises behind the skull in the source pose.
      // Shoulder blades belong to the torso even at ear height.
      if(key==='undead' && y>sy-.06 && x<elbow){
        const shoulder=(1-skull)*(1-smoothstep(x,sx,elbow));
        Y=lerp(Y,L.sy+(y-sy)*.83,shoulder);
        if(clad && x<sx*1.46 && (skull<.52 || (y<.89 && z<.091)))regions[i]=1;
      }
      if(key==='undead-female'){
        // The exported skull looks upward. Pivot the brow toward the road.
        if(skull && !arm){
          const h=Y-L.hy, d=Z-f.demoLean, t=.135*skull;
          Y=L.hy+h*Math.cos(t)-d*Math.sin(t);
          Z=f.demoLean+h*Math.sin(t)+d*Math.cos(t);
        }
        if(clad && x<sx*1.44 && y<jaw+.004 && y>sy-.085){
          if(z<faceZ+.026 || y<jaw-.008)regions[i]=1;
          else {
            const under=1-smoothstep(y,jaw-.008,jaw+.004);
            Y+=under*.012;
            Z=lerp(Z,f.demoLean+.025,under);
          }
        }
      }
      // Tuck the back edge of the mane into the collar.
      if(c.race==='horned' && z<faceZ && y<jaw+.018 && y>sy-.05 && x<neck){
        const taper=(1-smoothstep(y,jaw-.018,jaw+.018))*(1-smoothstep(z,faceZ-.046,faceZ));
        X*=1-.44*taper;
        Z=lerp(Z,f.demoLean-.062,taper);
      }
      const covered=clad && y>hip-.01 && (y<jaw-.018 || (x>neck*.84 && y<jaw+.03)) && x<elbow-.018;
      if(covered||(arm && x>wrist-.002))regions[i]=1;
      // The opaque base layers follow the skinned surface. Only actual
      // leg gear changes the leg color and only boots occlude the feet.
      const briefs=y<hip+.018 && y>hip-.4*(hip-knee);
      const band=c.body==='female' && arm<.48 && !skull && y>hip+.39*(sy-hip) && y<hip+.92*(sy-hip);
      const dye=eq.le && y<hip+.018 && y>ankle*1.21?pants:briefs||band?linen:skin;
      const dy=(height-y)*(sole-top)/height;
      let dx=p.getX(i)*(sole-top)/height;
      let front=smoothstep(z-faceZ,.01,.039)*skull;
      if(key==='human-female' && skull){
        // Flatten the scan's raised eyelash ridge into the orbital curve.
        const u=x*260/(height-jaw), v=(y-jaw)*260/(height-jaw);
        const lid=smoothstep(u,22,36)*(1-smoothstep(u,72,81))*
          (1-smoothstep(Math.abs(v-145),4,14))*smoothstep(z,.012,.034);
        const surface=.104-.000018*(u-39)**2;
        Z=lerp(Z,Math.min(Z,surface),lid);
      }
      // Match the painted features in a 260 mm head space. The source
      // sculpts carry extra ridges underneath the nostrils and lower lip.
      if(skull && c.body==='female' && !natural && key!=='gnome-female'){
        const mm=260/(height-jaw), u=x*mm, v=(y-jaw)*mm;
        const bell=(a,b)=>Math.exp(-a*a-b*b);
        let blend=smoothstep((z-faceZ)*mm,24,57)*(1-smoothstep(u,56,89));
        let surface;
        if(key==='dwarf-female'){
          // Retain the original smile and brow. Only round the nose tip.
          blend*=smoothstep(v,72,91)*(1-smoothstep(v,128,153))*(1-smoothstep(u,24,52));
          surface=103-.006*u*u+27*bell(u/27,(v-105)/21)+9*bell(u/14,(v-126)/24);
        }else if(key==='orc-female'){
          blend*=smoothstep(v,-15,13)*(1-smoothstep(v,130,158));
          surface=87-.0054*u*u+12*bell((u-46)/27,(v-90)/21)
            -9*bell((u-41)/23,(v-115)/15)+24*bell(u/25,(v-85)/17)
            +8*bell(u/15,(v-114)/25)+13*bell(u/36,(v-61)/13)+10*bell(u/36,(v-27)/22);
          X*=1-.10*bell((u-52)/33,(v-20)/29);
        }else if(key==='elf-female'){
          blend*=smoothstep(v,-9,15)*(1-smoothstep(v,135,174));
          surface=122-.005*u*u-.0012*(v-93)**2+19*bell(u/15,(v-83)/16)
            +5*bell(u/12,(v-108)/27)+5*bell((u-44)/25,(v-87)/22)
            -6*bell((u-41)/25,(v-115)/14)+5*bell(u/33,(v-53)/10);
        }else{
          blend=smoothstep(z-faceZ,.020,.05)*(1-smoothstep(u,56,89))*
            smoothstep(v,12,47)*(1-smoothstep(v,143,194))*.57;
          surface=110-.004*u*u-.0014*(v-103)**2+19*bell(u/17,(v-88)/17)+8*bell(u/13,(v-113)/28)
            +9*bell((u-48)/27,(v-86)/23)-6*bell((u-42)/26,(v-120)/15)+4*bell(u/34,(v-54)/11);
        }
        Z=lerp(Z,f.demoLean+L.head*.001*surface,blend*skull);
      }
      if(key==='gnome-female' && skull){
        // Round the hollow cheeks and relax the scan's heavy orbital ridges.
        // The high-resolution portrait spans crown to chin on this head.
        const u=x*1160, v=(y-jaw)*1160;
        const bell=(a,b)=>Math.exp(-a*a-b*b);
        const field=smoothstep(z,.037,.087)*(1-smoothstep(u,76,102))*smoothstep(v,8,38)*(1-smoothstep(v,157,204));
        const orb=118-.0044*u*u-.0012*(v-117)**2;
        const shape=orb+20*bell(u/18,(v-86)/16)+6*bell(u/13,(v-111)/29)
          +9*bell((u-54)/33,(v-82)/26)-5*bell((u-42)/25,(v-127)/14)
          +4*bell(u/30,(v-55)/10);
        const lower=1-smoothstep(v,28,63);
        const chin=114-.004*u*u+5*bell(u/35,(v-55)/12)+2*bell(u/29,(v-26)/18);
        const weight=lerp(field*.95,smoothstep(z,.034,.075)*(1-smoothstep(u,52,84))*skull,lower);
        Z=lerp(Z,f.demoLean+L.head*lerp(shape,chin,lower)*.001,weight);

        X*=1+.045*bell((u-68)/45,(v-77)/44);
        // Follow the baked cheek falloff with the complexion controls.
        dx*=1-.21*smoothstep(u,50,100)-.21*(1-smoothstep(v,15,65));
        front*=1-smoothstep(u,64,104);
        front*=smoothstep(v,-9,36);
      }
      if(roundJaw && skull){
        const u=x*mm,v=(y-jaw)*mm,depthMM=(z-faceZ)*mm;
        const elf=key==='elf-female';
        const lower=(1-smoothstep(v,-6,44))*smoothstep(depthMM,27,78)*skull;
        const turn=1-smoothstep(u,62,94);
        Y+=L.head*.001*lower*turn*((elf?16:13)+.003*u*u);
        Z-=L.head*.001*turn*lower*(5+13*(1-smoothstep(v,-14,13)));
        X*=1-(elf?.047:.076)*turn*(1-smoothstep(v,11,65))*smoothstep(depthMM,14,56);
        if(elf)front*=smoothstep(v,-2,38);
        softenMask[i]=smoothstep(depthMM,14,50)*(1-smoothstep(u,66,93))*
          smoothstep(v,-35,-10)*(1-smoothstep(v,18,43));
      }
      if(moustache && skull && z>faceZ){
        // Raise the lip surface itself so no separate strip can float.
        const u=x*260/(height-jaw), v=(y-jaw)*260/(height-jaw);
        const ridge=101-12*(u/62)**2-24*smoothstep(u,51,77);
        const tuft=(1-smoothstep(Math.abs(v-ridge),2,13))*(1-smoothstep(u,59,77));
        Z+=tuft*L.head*.007;
      }
      if(key==='orc' && skull){
        // Fade the original painted teeth under the interchangeable pair.
        const tooth=1-smoothstep(Math.hypot(x-.027,y-.676),.006,.012);
        front*=1-tooth*smoothstep(z,.034,.057);
        Z-=tooth*.005*smoothstep(z,.035,.06);
        // Shape the mesh around the two crowns. The raised lower lip
        // occludes the root while the upper lip recedes behind the enamel.
        const mm=260/(height-jaw), h=(y-jaw)*mm, lateral=x*mm;
        const socket=(1-smoothstep(Math.abs(lateral-39),2,26))*smoothstep(z,.04,.061);
        const bulge=1-smoothstep(Math.abs(h-74),2,10);
        Z+=L.head*.001*socket*(5*bulge-6*(1-smoothstep(Math.abs(h-90),3,12)));
        Y+=L.head*.001*socket*bulge;
      }
      // Preserve painted fur, horn and tusk boundaries all around the skull.
      if(natural){
        front=skull;
        const u=x*mm,v=(y-jaw)*mm,h=(z-faceZ)*mm;
        if(skull && !arm){
          // Feather the transition from the cheek to muzzle and sockets.
          softenMask[i]=skull*smoothstep(h,25,76)*(1-smoothstep(u,66,100))*
            (1-smoothstep(v,112,177))*(c.race==='troll'?.18:.42);
          if(c.race==='undead'){
            const socket=smoothstep(u,9,30)*(1-smoothstep(u,55,85))*
              smoothstep(v,97,125)*(1-smoothstep(v,149,184))*smoothstep(h,28,58);
            Z+=L.head*.001*socket*Math.max(0,96-h)*.72;
          }
          if(c.race==='horned'){
            Z-=L.head*.00032*Math.max(0,h-125);
          }
        }
      }
      // Compress the stretched tip from the single-view reconstruction.
      if(key==="troll" && skull && x<.029 && z>.094){
        const bridge=1-smoothstep(x,.012,.029);
        Z-=(z-.094)*L.head*1.14*bridge;
        Y+=L.head*.014*smoothstep(z,.105,.155)*bridge;
      }
      if(key==="troll-female" && skull){
        const u=x*2080,v=(y-jaw)*2080;
        const bell=(a,b)=>Math.exp(-a*a-b*b);
        const surface=107-.004*u*u-.0008*(v-90)**2+20*bell(u/16,(v-85)/17)
          +7*bell(u/14,(v-107)/27)+4*bell(u/29,(v-52)/11)-5*bell((u-42)/22,(v-130)/16);
        const field=smoothstep(z,.022,.042)*(1-smoothstep(u,54,86))*smoothstep(v,8,49)*(1-smoothstep(v,144,178));
        Z=lerp(Z,f.demoLean+L.head*surface*.001,field);
      }
      landmarks.setXYZW(i,.5+dx/width,1-(top+dy)/rows,front,dy+top-eyes);
      a.setXYZ(i,s*X,Y,Z);
      colors.setXYZ(i,dye[0],dye[1],dye[2]);
      ids.setXYZW(i,b,d,0,0);weights.setXYZW(i,1-w,w,0,0);
    }
    const faces=[];
    for(let j=0;j<index.count;j+=3){
      const i=index.array;
      if(!(regions[i[j]]||regions[i[j+1]]||regions[i[j+2]]))faces.push(i[j],i[j+1],i[j+2]);
    }
    if(softenMask)soften(p,a,faces,softenMask);
    g.setIndex(faces);g.setAttribute('landmarks',landmarks);g.setAttribute('position',a);g.setAttribute('uv',uv);
    g.setAttribute('color',colors);g.setAttribute('skinIndex',ids);g.setAttribute('skinWeight',weights);
    g.computeVertexNormals();
    const mat=new T.MeshStandardMaterial({map,normalMap,roughnessMap,metalnessMap:roughnessMap,
      vertexColors:true,roughness:1,metalness:0,normalScale:new T.Vector2(1,1).multiplyScalar(c.body==='female' && key!=='dwarf-female'?.04:.36)});
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,f.u,{
        base:{value:ref},iris:{value:iris},
        copper:{value:key==='gnome-female'?1:0},whiskers:{value:moustache?1:0},beardTint:{value:hair},orcMouth:{value:key==='orc'?1:0},
        eyeFit:{value:new T.Vector3(...irisRegion[key])}
      });
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRest; attribute vec4 landmarks; varying vec4 vFace;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;vFace=landmarks;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
        '#include <common>\nvarying vec3 vRest; varying vec4 vFace; uniform vec3 base,iris,eyeFit; uniform vec3 beardTint; uniform float copper,whiskers,orcMouth,uD,uNight; uniform vec3 uF,uR,uE;')
        .replace('#include <color_fragment>',`
          float value=dot(diffuseColor.rgb,vec3(.26,.66,.08));
          vec3 pigment=diffuseColor.rgb;
          float mask=vFace.z;
          vec3 tint=vColor.rgb/max(base,vec3(.025));
          // Preserve painted plane changes across skin choices without tinting the light.
          vec3 painted=pigment*pow(max(tint,vec3(.01)),vec3(.84));
          painted=mix(painted,vec3(dot(painted,vec3(.26,.66,.08))),.085);
          painted=painted/(1.+.36*painted);
          float dx=abs(vFace.x-.5);
          // Tint existing painted iris pixels only. Never draw a second eye,
          // eyelid, highlight or pupil on the skin.
          vec2 region=vec2((dx-eyeFit.x)/eyeFit.y,vFace.w/eyeFit.z);
          float tintArea=1.-smoothstep(.45,1.,dot(region,region));
          float lightness=dot(pigment,vec3(.26,.66,.08));
          float midtones=smoothstep(.012,.045,lightness)*(1.-smoothstep(.18,.36,lightness));
          vec3 dye=iris/max(.05,dot(iris,vec3(.26,.66,.08)));
          painted=mix(painted,pigment*mix(vec3(1.),dye,midtones*.22),tintArea);
          // Preserve the value range of the drawing under the brow.
          float fill=(1.-smoothstep(.6,1.85,length(region)))*vFace.z;
          painted*=1.+.47*fill;
          // Lift only existing pale catchlights within the painted eye.
          painted+=vec3(.38,.43,.48)*tintArea*vFace.z*smoothstep(.39,.83,lightness);
          vec3 coat=vColor.rgb*clamp(.58+value*1.4,.64,1.09);
          coat*=mix(vec3(1.),vec3(.76,.51,.32),copper);
          diffuseColor.rgb=mix(coat,painted,mask);
          if(whiskers>.5){
            float u=dx*1537.;
            float v=260.-(78.+vFace.w)*1.225;
            float h=v-101.+12.*pow(u/62.,2.)+24.*smoothstep(51.,77.,u);
            float thickness=6.+5.*smoothstep(0.,19.,u)-3.*smoothstep(59.,77.,u);
            float coverage=(1.-smoothstep(thickness-1.,thickness+1.,abs(h)))*(1.-smoothstep(70.,79.,u));
            float strand=.77+.13*cos(h*1.4+.18*u)+.11*sin(h*.73);
            vec3 tuft=beardTint*strand*mix(.29,.95,smoothstep(-10.,6.,h));
            diffuseColor.rgb=mix(diffuseColor.rgb,tuft,coverage*vFace.z);
          }
          if(orcMouth>.5){
            vec2 lip=vec2(dx*1402.,vFace.w-53.);
            float groove=lip.y-.00165*lip.x*lip.x+1.35*(1.-smoothstep(1.,12.,abs(lip.x-23.)));
            float mouth=vFace.z*(1.-smoothstep(29.,39.,lip.x))*(1.-smoothstep(12.,23.,abs(groove+5.)));
            vec3 skinLip=vColor.rgb*mix(.65,1.04,smoothstep(-3.,5.,groove));
            vec3 seam=mix(vec3(.026,.010,.007),skinLip,smoothstep(.65,2.6,abs(groove)));
            diffuseColor.rgb=mix(diffuseColor.rgb,seam,mouth);
          }
          float dust=fract(sin(dot(floor(vRest*90.),vec3(47.2,39.1,17.7)))*2134.);
          if(uD>0. && dust<uD)discard;`)
        .replace('#include <opaque_fragment>',`
          float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          // A broad cool half-tone, warm key, and narrow transition at the brow.
          // Keep some scene light for real shadows, torches and time of day.
          float key=dot(normal,actorKey(vec3(-.44,.68,.72)));
          float lit=smoothstep(.13,.33,key);
          float high=smoothstep(.69,.87,key);
          vec3 ramp=mix(vec3(.60,.59,.69),vec3(.90,.87,.88),lit)+vec3(.17,.145,.12)*high;
          vec3 matte=diffuseColor.rgb*ramp*mix(vec3(1.),vec3(.58,.66,.86),uNight);
          outgoingLight=mix(matte,min(outgoingLight,1.55*diffuseColor.rgb+.02),.24);
          outgoingLight+=vec3(.005,.004,.005)*smoothstep(.03,.19,mask)*(1.-fill);
          outgoingLight+=uR*edge*(.08+.25*uNight)+uF*(.25+edge);
          if(uD>0.)outgoingLight+=uE*(1.-smoothstep(uD,uD+.06,dust));
          #include <opaque_fragment>`);
      Fighter.actorSurface(shader);
    };
    const model=new T.SkinnedMesh(g,mat);
    model.name=key+' H2.5 demo';model.frustumCulled=false;model.castShadow=model.receiveShadow=true;
    model.bind(new T.Skeleton(bones,inverse),new T.Matrix4());
    source.users++;
    model.addEventListener('release',()=>{if(!--source.users)source.retire();});
    f.body.add(model);
    return model;
  }
  window.DemoBodies={
    id,ready:c=>sources.has(id(c)),
    failed:key=>failed.has(key),
    slow(key){
      const job=downloads.get(key);
      return !!job&&!job.restart&&performance.now()-job.start>=8000;
    },
    restart(key){
      const job=downloads.get(key);
      if(!job||job.restart)return;
      job.restart=true;
      job.controller.abort();
    },
    request(key){
      if(!profiles[key])throw Error('Unknown character model: '+key);
      if(!requests.has(key)){
        const retry=failed.delete(key);
        const pending=download(key,retry).catch(error=>{
          failed.add(key);
          requests.delete(key);
          console.warn('Character model unavailable',key,error);
          return null;
        });
        requests.set(key,pending);
      }
      return requests.get(key);
    },
    fit
  };
})();
