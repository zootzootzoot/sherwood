// Tallbough. Two folds of dark schist cradle the orchard and run down
// toward Rootharbor. Roots climb the tilted strata and bridge their clefts.
{
  const G=globalThis.WI;
  const bends={
    '14-19':[[98,0],[155,86],[229,77],[249,24],[309,-58],[384,-70],[427,-12],[474,43],[542,29],[567,0]],
    '15-17':[[44,0],[56,-31],[109,-51],[148,-6],[126,47],[179,96],[240,74],[237,-5],[304,-56],[361,-63],[366,17],[419,65],[470,42],[485,-16],[524,-39],[550,0]],
    '15-18':[[47,0],[63,36],[116,48],[166,5],[161,-46],[205,-53],[242,-15],[259,0]],
    '15-20':[[77,0],[130,84],[214,146],[291,95],[259,26],[277,-39],[374,-40],[427,10],[460,61],[551,89],[631,42],[676,13],[746,-4],[805,50],[878,0]],
    '15-21':[[53,0],[85,-48],[152,-74],[173,-7],[239,22],[293,12],[290,-56],[350,-84],[385,-30],[412,0]],
    '16-18':[[83,0],[142,-61],[228,-37],[259,26],[304,74],[376,54],[432,-33],[527,-45],[603,43],[652,54],[713,0]],
    '16-20':[[64,0],[110,21],[161,48],[234,32],[269,-22],[352,-97],[414,-76],[455,15],[519,42],[609,-23],[707,-49],[769,30],[844,34],[937,0]],
    '17-19':[[67,0],[91,-50],[140,-88],[238,10],[246,73],[331,86],[387,12],[416,-60],[492,-92],[513,-45],[618,42],[655,0]],
    '18-20':[[55,0],[111,-37],[149,-110],[221,-121],[249,-84],[315,-18],[370,-24],[435,-75],[452,-143],[516,-174],[575,-121],[655,-91],[709,-38],[732,0]],
    '18-21':[[65,0],[121,63],[178,72],[230,-25],[288,-51],[368,-12],[407,39],[461,64],[512,31],[527,0]]
  };
  // Folds in metres from Dolmen Rest. Spines are defined by their ends,
  // width and height. Cache them in small bins to bound work per vertex.
  const ox=-895.1976,oz=-8970.692;
  const landmarks=[],views=[];
  const folds=new Map();
  const bin=(x,z)=>Math.floor(x/64)+1000*Math.floor(z/64);
  function addFolds(rows,wooded){
    for(const [a,b,c,e,r,h] of rows){
      const len=Math.hypot(c-a,e-b),u=(c-a)/len,v=(e-b)/len;
      const ridge={x:(a+c)*.5,z:(b+e)*.5,u,v,r,h,l:len*.5+r*.6,wooded};
      for(let i=Math.floor((Math.min(a,c)-2*r)/64);i<=Math.floor((Math.max(a,c)+2*r)/64);i++)
        for(let j=Math.floor((Math.min(b,e)-2*r)/64);j<=Math.floor((Math.max(b,e)+2*r)/64);j++){
          const key=i+1000*j;
          if(!folds.has(key))folds.set(key,[]);
          folds.get(key).push(ridge);
        }
    }
  }
  addFolds([
    // The Split. A hanging valley curls around the old orchard, descending
    // into three blind turns between overlapping leaves of stone.
    [-62,-83,-16,-64,19,24],[-95,-12,-42,9,17,18],[-180,-107,-110,-47,31,35],
    [-174,-144,-98,-109,24,27],[-146,-164,-58,-149,22,40],[-71,-188,-27,-166,14,20],
    [14,-92,33,-185,30,31],[-84,-319,-43,-245,24,38],[-170,-289,-93,-238,30,47],
    [-225,-177,-135,-133,38,27],[-302,-302,-232,-238,29,42],[-280,-353,-217,-315,20,21],
    [-129,-426,-81,-299,48,52],[-228,-383,-200,-329,21,26],[-358,-469,-278,-372,24,37],
    [-332,-529,-306,-445,13,31],[-246,-517,-217,-447,21,28],
    // North to the Seer. The cleft opens out into broad, tilted shelves.
    [-365,-495,-275,-334,62,31],[-513,-670,-393,-560,42,49],[-640,-614,-495,-512,53,43],
    [-373,-622,-310,-568,28,44],[-268,-578,-246,-629,25,34],[-339,-638,-273,-684,42,41],
    [-623,-810,-533,-767,33,34],[-818,-712,-657,-525,67,54],[-774,-865,-680,-711,36,37],
    [-997,-579,-835,-750,55,31],[-1218,-804,-1092,-630,65,47],[-995,-658,-876,-560,40,35],
    [-931,-472,-845,-349,60,48],[-1221,-598,-1061,-454,57,40],
    // Starwhisper and the terraced eastern rim. Leave Elmeth Lake open.
    [73,-152,163,-87,31,33],[197,-110,263,-42,25,38],[317,-50,384,8,29,23],
    [501,35,558,176,66,47],[254,136,406,193,44,22],[242,211,288,354,47,38],
    [71,56,128,196,41,27],[-93,72,-61,212,34,32],[-177,185,-96,279,39,39],
    // Knotpine sits between two long talons extending into the lowlands.
    [-382,25,-265,178,43,39],[-395,74,-281,189,26,38],[-635,104,-472,226,70,32],
    [-317,292,-122,399,45,36],[-519,259,-462,374,35,27],[-478,392,-380,465,29,41],
    [-761,353,-596,409,40,44],[-796,530,-656,518,33,22],[-906,766,-725,634,64,39],
    // Rootharbor. Long eroded headlands alternate with low, open flats.
    [-597,732,-403,849,56,41],[-334,836,-345,994,50,34],[-250,672,-55,822,77,27],
    [-60,532,-113,665,42,20],[40,702,81,788,29,26],[152,443,198,661,48,38],
    [208,684,255,913,70,34],[4,814,-10,894,26,18],[107,880,178,1008,33,23]
  ],false);
  // Shorter moss-covered hogbacks and the scoops between them. Leave a
  // low saddle through the twin elders and an open view across Elmeth.
  addFolds([
    // Dolmen Rest and the orchard switchbacks.
    [-38,-1,-21,17,18,6],[-17,-48,14,-26,21,7],[28,3,51,32,23,8],
    [-86,-58,-48,-28,25,-4],[-103,-80,-109,-35,20,9],[-63,-132,-36,-95,26,7],
    [-21,-142,10,-115,24,-5],[-57,-195,-40,-164,19,8],[-171,-254,-106,-231,26,9],
    [-237,-311,-213,-266,24,8],[-201,-375,-152,-321,32,-6],[-187,-453,-135,-406,34,10],
    [-265,-423,-220,-370,21,7],[-319,-495,-285,-447,29,-5],
    // The Split and the ascending road to the Seer.
    [-331,-551,-315,-521,20,9],[-280,-540,-255,-519,17,7],[-294,-509,-264,-488,18,5],
    [-331,-495,-297,-484,24,9],[-434,-543,-392,-511,21,8],[-509,-573,-468,-526,23,-5],
    [-472,-691,-446,-637,25,11],[-567,-716,-546,-675,24,7],[-691,-728,-609,-676,31,-6],
    [-765,-715,-715,-687,23,8],[-781,-786,-740,-725,26,-6],[-837,-861,-773,-845,23,9],
    [-944,-899,-933,-846,27,10],[-898,-900,-860,-871,20,8],[-918,-845,-893,-827,18,5],
    [-944,-778,-895,-742,22,9],[-1011,-719,-980,-661,27,-5],[-1079,-630,-1037,-569,26,9],
    [-1039,-462,-994,-432,24,7],[-1105,-412,-1051,-390,19,8],[-1192,-380,-1136,-353,28,9],
    // Starwhisper and the lake. The long southern lip shields the pier.
    [65,-16,96,22,27,9],[86,-80,147,-68,24,-6],[133,-45,194,-6,23,8],
    [220,11,279,64,32,10],[255,-61,307,-27,22,7],[330,-119,380,-104,24,10],
    [375,-42,424,-16,23,-5],[417,-76,456,-55,22,9],[484,-62,505,-22,19,8],
    [455,-12,483,13,22,7],[362,48,382,85,22,9],[287,86,316,132,27,-5],
    [151,119,185,166,21,9],[195,215,229,257,29,12],[124,245,156,281,24,7],
    [32,361,114,376,28,9],[-39,272,-15,300,23,10],[18,265,44,301,18,7],
    [-26,320,2,344,18,7],[-51,169,-12,216,26,9],[21,126,64,165,24,8],
    [-43,65,-10,102,27,-6],[1,76,21,116,20,7],
    // Knotpine. The two approaches thread opposite sides of the same bowls.
    [-104,42,-69,77,22,6],[-194,-19,-130,21,24,10],[-254,52,-189,82,25,9],
    [-300,67,-264,138,31,-7],[-223,145,-184,174,22,8],[-272,224,-225,255,27,8],
    [-383,248,-341,293,25,9],[-461,255,-397,306,24,-6],[-538,322,-503,376,24,9],
    [-563,395,-511,426,22,7],[-653,433,-619,478,27,-5],[-725,478,-701,530,23,9],
    [-93,324,-49,392,29,8],[-144,435,-86,465,26,9],[-212,468,-183,516,19,7],
    [-328,390,-260,455,32,-7],[-384,481,-332,522,25,9],[-354,539,-323,595,25,11],
    [-483,590,-444,618,26,9],[-569,602,-500,639,24,-6],[-681,522,-630,565,26,8],
    [-766,534,-743,545,22,8],[-778,555,-758,593,20,9],[-737,590,-708,601,20,6],
    // Headlands descending into Rootharbor.
    [-667,605,-598,657,25,9],[-554,650,-497,682,26,8],[-483,721,-421,772,30,-6],
    [-421,785,-360,837,23,10],[-315,804,-272,873,28,9],[-241,919,-169,952,27,10],
    [-114,919,-58,955,27,-6],[17,931,48,1002,29,9],[65,1016,110,1040,24,9],
    [136,1015,171,1063,28,11],[83,1064,131,1103,26,7],[71,889,101,958,19,7],
    [81,798,153,844,31,-6],[106,722,125,766,22,8],[26,665,82,696,19,7],
    [-19,523,28,596,26,8],[52,479,100,507,21,9],[30,395,87,446,27,-7]
  ],true);
  function ease(t){return t<=0?0:t>=1?1:t*t*(3-2*t);}
  function height(x,z,trail,d){
    const u=x-ox,v=z-oz;
    const crown=ease((d-21)/172),slope=ease((trail-3)/15);
    const terrace=7.2+3.1*Math.sin((u-.38*v)/83)+2.5*Math.cos((v+.4*u)/118);
    // Follow the strike of the schist. The low ridges bow westward into
    // the hollows, then split along their length into smaller hummocks.
    const along=.8*u+.6*v,across=.8*v-.6*u;
    const rib=Math.sin((across+15*Math.sin(along/41))/17);
    const spur=Math.cos((along+10*Math.sin(across/32))/13);
    const rise=1.88*rib+1.05*spur;
    const path=terrace*crown+rise*ease((d-13)/54);
    if(!slope)return path;
    const nearby=folds.get(bin(u,v));
    let peak=0,bank=0,hollow=0;
    if(nearby)for(const f of nearby){
      const i=u-f.x,j=v-f.z,a=(i*f.u+j*f.v)/f.l;
      if(Math.abs(a)>=1)continue;
      const b=(j*f.u-i*f.v)/f.r+.21*(a*a-.4);
      const edge=Math.sqrt(a*a+b*b);
      if(edge>=1)continue;
      if(f.wooded){
        const y=f.h*ease(1-edge);
        bank=Math.max(bank,y);
        hollow=Math.min(hollow,y);
        continue;
      }
      // A softer mossy back and two pronounced shelves on the scarp side.
      const rim=.57+.14*b+.044*Math.sin(8*a+f.v);
      const top=.46*ease((1-edge)/.87)+.36*ease((rim-edge)/.24)+.18*ease((rim-.28-edge)/.13);
      peak=Math.max(peak,f.h*top*(.93-.14*b));
    }
    const floor=2.4+2.85*rib+1.92*spur+bank+hollow;
    const y=path+slope*(floor+ease((d-16)/47)*peak);
    // Cut a low notch through the western bluff to the Elmeth pier.
    if(u>4&&u<89&&v>307&&v<347){
      const notch=ease((u-4)/30)*ease((89-u)/20)*ease((20-Math.abs(v-327))/15);
      return y+(1.87-y)*notch*slope;
    }
    return y;
  }
  const bark=0x422f47,heart=0x684558,cut=0xa56b56,gilt=0xc99057;
  const opal=0x72fff3,peach=0xffbd68,slate=0x5f5577;
  function at(u,v,r,build,painted=false){landmarks.push({x:u+ox,z:v+oz,r,build,painted});}

  // The tapered timber's local +Y follows the line between joints.
  function limb(part,post,a,b,width,tint){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],l=Math.hypot(x,y,z);
    part(post,a[0]+x*.5,a[1]+y*.5,a[2]+z*.5,width,l+width*.35,width,tint,
      Math.atan2(z,y),0,-Math.asin(x/l));
  }
  function elder(scale,phase,autumn=false,graft=0){
    return ({part,glow,post,gem,stone,ground,animate,sweep})=>{
      const s=scale,woods=autumn?[0x992d58,0xd6626b,0xe9a374]:[0x163f54,0x197273,0x40a49a];
      const trunk=[0,8*s,0],knee=[2*s,14*s,-s],crown=[-s,21*s,s];
      limb(part,post,[0,-3*s,0],trunk,5*s,bark);
      if(graft){
        // Leave daylight through the eye of the graft. Two live limbs
        // rejoin above it, with the scar facing the orchard path.
        const scaled=path=>path.map(([x,y,z])=>[s*x,s*y,s*z]);
        for(const side of [-1,1]){
          const d=side*graft;
          const fork=[[0,7,0],[.46+3.16*d,9.5,.3*d],[1+3.41*d,11.6,-.35],[2,14,-1]];
          sweep(scaled(fork),[2,1.46,1.25,1.94].map(r=>r*s),side>0?heart:bark,'timber',13,8);
          const lip=fork.map(([x,y,z],i)=>[x,y,z+[1.91,1.4,1.24,1.91][i]]);
          sweep(scaled(lip),[.14*s,.31*s,.18*s],0xf9cf98,'bone');
          const sap=scaled(lip.map(([x,y,z])=>[x,y,z+.24]));
          for(let i=1;i<sap.length;i++)limb(glow,post,sap[i-1],sap[i],.084*s,opal);
        }
        const vein=[[2,14,.91],[3,15.23,.57],[2.53,16.38,.82]];
        sweep(scaled(vein),[.21*s,.17*s,.02*s],0xe5be97,'bone');
        sweep(scaled([[0,7.2,2],[1.56*graft,6,1.94],[2.31*graft,4.51,1.1],
          [3.4*graft,2.24,1.24],[5.21*graft,.43,2.36]]),[.23*s,.16*s,.02*s],0xe5be97,'bone');
        for(const k of [-1,0,1]){
          const top=12.86-.7*Math.abs(k),h=1.65-.48*Math.abs(k);
          part(post,(1.43+k*.53)*s,(top-h/2)*s,-.4*s,.07*s,h*s,.07*s,gilt);
          glow(gem,(1.43+k*.53)*s,(top-h)*s,-.4*s,.47*s,.93*s,.47*s,k?peach:opal);
        }
      }else limb(part,post,trunk,knee,4.4*s,heart);
      limb(part,post,knee,crown,3.5*s,bark);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4+phase,u=Math.cos(a)*s,v=Math.sin(a)*s;
        // Crooked buttresses end below the soil on either side of a slope.
        const toe=8+3*Math.sin(i*4);
        const root=[u*toe,ground(u*toe,v*toe)-.33*s,v*toe];
        const elbow=[u*4-v,ground(u*4-v,v*4+u)+1.45*s,v*4+u];
        limb(part,post,[u,7*s,v],elbow,1.94*s,i%2?heart:bark);
        limb(part,post,elbow,root,1.25*s,heart);
        // Keep sap channels exposed on the upper surface of the roots.
        if(i%2){
          const joint=[elbow[0],elbow[1]+.86*s,elbow[2]];
          limb(glow,post,[u*3,5*s,v*3],joint,.13*s,opal);
          limb(glow,post,joint,[root[0],root[1]+.57*s,root[2]],.11*s,opal);
        }
        const spread=7+2*Math.cos(i*3),h=13+i*1.5;
        const fork=[u*spread,s*h,v*spread],tip=[fork[0]+u,s*(h+4),fork[2]+v];
        // Route the low branches out of the sides, clear of the hollow.
        const base=graft&&i<4?[(.83+Math.sign(u)*3.35)*s,10.48*s,0]:i<4?trunk:knee;
        limb(part,post,base,fork,1.76*s,bark);
        limb(part,post,fork,tip,1.17*s,heart);
        for(let j=0;j<3;j++)
          part(stone,tip[0]-j*u,tip[1]+j*s,tip[2]-j*v,s*(11-j),s*(5-j*.65),s*(9+j),woods[j],.08,a,.1);
        // Lantern fruit and curtains of hanging lichen at multiple heights.
        for(let k=0;k<3;k++){
          const x=tip[0]+v*(k-1),z=tip[2]-u*(k-1),drop=s*(4+3*Math.cos(k+3*i));
          part(post,x,tip[1]-drop*.5,z,.14*s,drop,.14*s,0x245050);
          glow(gem,x,tip[1]-drop,z,.52*s,1.29*s,.52*s,k===0?peach:opal);
        }
      }
      part(stone,-s,27*s,s,17*s,8*s,16*s,woods[1],0,phase);
      part(stone,s,30*s,s,12*s,5*s,11*s,woods[2]);
      // Living shelves of bracket fungi wind up the trunk like steps.
      for(let i=0;i<17;i++){
        const a=i*.6+phase,x=2.44*s*Math.sin(a),z=2.44*s*Math.cos(a),y=(1.8+i*.34)*s;
        glow(stone,x,y,z,1.34*s,.18*s,.92*s,opal,0,a,.11);
        part(stone,x,y+.08*s,z,1.3*s,.31*s,.88*s,0x45a5ac,0,a,.11);
      }
      animate(t=>({ry:t*.14,y:.31*Math.sin(t+phase)}));
      for(let i=0;i<16;i++)glow(gem,5*s*Math.cos(i*4),s*(2+i*.43),6*s*Math.sin(i*4),.14,.22,.14,i%3?opal:peach);
      animate(null);
    };
  }
  // The low orchard frames the first bend. Increasing trunk size toward
  // the next switchback makes the approach to the gate read from afar.
  for(const [x,z,s,a,red,graft] of [
    [-56,-51,.62,0,true],[-58,-14,.98,1,false,1],[-71,-92,1.14,3],[-38,-104,1.43,2,false,-1],
    [-208,-391,1.36,5],[-241,-430,.91,2],[-872,-868,1.3,2],[-990,-524,1.36,4],
    [252,-20,1.22,2,true],[123,-48,.9,5,true],[167,250,1.1,4],
    [102,953,.94,5],[-355,761,1.32,0],[-158,458,1.58,2],[-583,489,.99,3]
  ]){
    at(x,z,Math.max(11,10*s),elder(s,a,red,graft),!!graft);
  }

  // The gate is woven across the actual path. The hanging bell clears
  // both travellers and the gameplay camera below the central opening.
  function arch({part,glow,post,gem,ground,animate},yaw){
    const point=(x,y,z=0)=>[x*Math.cos(yaw)-z*Math.sin(yaw),y,x*Math.sin(yaw)+z*Math.cos(yaw)];
    for(const s of [-1,1]){
      const [x,,z]=point(6*s,0),g=ground(x,z);
      const arc=[point(6*s,g-.9),point(5.6*s,5),point(4*s,8.2),point(-.7*s,10.4)];
      for(let i=0;i<3;i++){
        limb(part,post,arc[i],arc[i+1],1.8-i*.32,heart);
        limb(glow,post,point(s*[5.05,4.8,3.52][i],[g+.95,4.83,7.61][i]),
          point(s*[4.8,3.52,0][i],[4.83,7.61,9.34][i]),.16,opal);
      }
      for(const side of [-1,1]){
        const [a,,b]=point(6.7*s,0,side*3);
        limb(part,post,[a,ground(a,b)-.3,b],arc[1],1.36,bark);
      }
      for(const y of [g+.53,g+1.08,g+1.41])part(post,x,y,z,2.33,.26,2.33,gilt);
      limb(part,post,arc[2],point(7.6*s,11.1),.85,bark);
      glow(gem,...point(7.6*s,11.1),1.02,2.12,1.02,opal);
    }
    part(post,0,9.38,0,.12,2,.12,gilt);
    part(post,0,8.48,0,1.1,.21,1.1,gilt);
    animate(t=>({y:.13*Math.sin(t*1.66),ry:t*.82}));
    glow(gem,0,7.63,0,1.27,1.9,1.27,peach);
    animate(null);
  }
  at(-89,-78,11,b=>arch(b,.02));
  at(-282,-430,12,b=>arch(b,-.51));
  at(136.47,724.09,11,b=>arch(b,-.398));
  at(-228.45,227.52,11,b=>arch(b,.794));

  // The Split. Two halves of an elder grew apart and then grafted
  // together again above the hunting ground. The pale line of sap
  // crosses both trunks. The gap between them frames the distant ridge.
  const splitX=-293.5224,splitZ=-512.9784;
  at(splitX-15,splitZ-34,14,elder(1.26,.31,false,1),true);
  at(splitX+15,splitZ-34,14,elder(1.04,1.4,false,-1),true);
  at(splitX,splitZ-34,16,({part,glow,post,stone,gem,ground,animate})=>{
    for(const s of [-1,1]){
      const limbPath=[[15*s,2,0],[11*s,3.8,1.6],[8*s,6,2.6],[4*s,8,1.4],[0,8.3,.35]];
      for(let i=0;i<4;i++){
        const a=limbPath[i],b=limbPath[i+1],w=2.65-i*.41;
        limb(part,post,a,b,w,i%2?heart:bark);
        const vein=([x,y,z])=>[x,y-.12,z+w*.51];
        limb(glow,post,vein(a),vein(b),.16,opal);
        part(stone,a[0],a[1]+w*.37,a[2],w*1.48,w*.69,w*1.05,0x247d72);
        if(i===0)continue;
        const length=1.3+.45*Math.sin(i+s);
        for(let j=-1;j<=1;j++){
          const drop=length+.27*j;
          part(post,a[0]+j*.44,a[1]-drop*.5,a[2]+.5,.09,drop,.09,gilt);
          glow(gem,a[0]+j*.44,a[1]-drop,a[2]+.5,.34,.75,.34,j===0?peach:opal);
        }
      }
      // Fans of luminous caps grow towards the old gate from either side.
      for(let i=0;i<27;i++){
        const x=s*(7.5+.075*i+1.39*Math.cos(i*2.4)),z=4+.43*i,h=ground(x,z);
        const size=.27+.17*Math.cos(i*7);
        part(post,x,h+.51*size,z,.26*size,1.34*size,.26*size,0xc1a995);
        glow(stone,x,h+size,z,size*1.63,.98*size,size*1.63,i%7?opal:peach);
      }
    }
    part(post,0,7.6,.35,.16,2,.16,gilt);
    animate(t=>({y:Math.sin(t*1.54)*.17,ry:t*.76}));
    glow(gem,0,6,.35,1.13,1.93,1.13,peach);
    animate(null);
  });

  // Leth's orchard. The crooked stool, sorting table and grafting pipes
  // are story props, with no separate harvest or interaction.
  at(-49,-42,6,({part,glow,post,stone,box,gem,ground})=>{
    for(const x of [-1.4,1.4])for(const z of [-.5,.5]){
      const h=ground(x,z);
      part(post,x,(1+h)*.5-.1,z,.19,1.2-h,.19,bark);
    }
    part(box,0,1,0,3.4,.24,1.36,cut);
    for(let i=0;i<22;i++){
      const u=Math.cos(4*i),v=Math.sin(i*4)*.37;
      part(stone,u+.12*Math.sin(i),1.25+(i%3)*.12,v,.36,.33,.36,i%2?0xe85251:0xffab45);
    }
    const h=ground(2.3,1);
    part(post,2.3,h+.61,1,.91,.18,.91,cut,0,0,-.12);
    for(let i=0;i<3;i++)part(post,2.3+.26*Math.sin(i*2.09),h+.26,1+.26*Math.cos(i*2.09),.14,.79,.14,heart,.13);
    part(post,-1.43,2.12,0,.13,2.3,.13,bark);
    glow(gem,-1.43,3.28,0,.61,.89,.61,peach);
    for(let i=0;i<4;i++)part(post,-1.83+.3*i,1.27,-.27,.23,.76,.23,gilt,1.57);
  });

  // Open stone circles frame a turning moon and suspended drops of sap.
  function circle({part,glow,post,stone,gem,ground,animate}){
    for(let i=0;i<9;i++){
      const a=i*2*Math.PI/9,x=7*Math.sin(a),z=7*Math.cos(a),h=ground(x,z),rise=4+Math.cos(2*a);
      part(stone,x,h+.34,z,3.16,2.09,2.75,slate);
      part(post,x,h+rise*.5,z,1.32,rise,1.32,slate,0,a);
      part(post,x,h+rise,z,1.47,.21,1.47,gilt);
      glow(gem,x,h+rise+.68,z,.81,1.32,.81,opal);
    }
    part(post,0,.3,0,4,1.4,4,slate);
    part(post,0,1,0,3.7,.19,3.7,gilt);
    animate(t=>({ry:t*.32,y:Math.sin(t)*.23}));
    glow(gem,0,3.88,0,1.51,2.7,1.51,peach);
    for(let i=0;i<=18;i++){
      const a=i*.257-2.31;
      part(stone,2.42*Math.cos(a),3.88+2.42*Math.sin(a),0,.51,.83,.61,gilt,0,0,a);
      if(i%2)glow(gem,2.91*Math.cos(a),3.88+2.91*Math.sin(a),0,.28,.37,.28,opal);
    }
    animate(null);
  }
  at(-860,-830,13,circle);
  at(-40,-187,12,circle);
  at(-511,691,12,circle);
  const palette={grass:0x41655d,rock:0x4a4167,leaves:0x239795};
  for(const [name,u,v,yaw] of [
    ['The orchard of last words',-23,-28,-1.96],['The Green Gate',-87,-64,-.03],
    ['The folded valley',-53,-124,.93],['The Split',splitX,splitZ+5,0],
    ['Twin elders',splitX-4,splitZ-18,.26],['High gate',-255,-415,-1.23],
    ['Starwhisper',236,-1,1.61],['The Seer’s circle',-848,-842,-1.19],
    ['Elmeth Lake',95,282,3.24],['The high road',-83,-95,.38]
  ])views.push([name,u+ox,v+oz,yaw,.34]);
  (G.startingZones??={}).n_3={bends,height,landmarks,palette,views};
}
