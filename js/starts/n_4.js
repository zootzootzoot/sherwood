// Windrest Isle. The prevailing wind has stripped away two bands of
// soft blue shale, leaving hanging gardens and freestanding fluted ribs.
{
const G=globalThis.WI;
const bends={
  // Shadedell's school road winds through three stone gates to the grove.
  '22-26':[[49,0],[77,43],[122,63],[164,51],[190,-13],[172,-58],[214,-84],
    [274,-53],[293,-7],[344,65],[382,64],[407,23],[441,18],[469,-44],[501,-50],[544,0]],
  // The rampart path follows the backbone, then folds into the lee.
  '22-24':[[53,0],[89,-48],[143,-68],[174,-38],[182,27],[245,81],[314,60],[306,-12],[353,-53],[397,-54],[435,0]],
  '22-27':[[54,0],[83,-42],[141,-61],[202,-25],[220,64],[269,96],[340,92],[396,10],
    [386,-51],[460,-92],[534,-54],[551,19],[628,55],[685,0]],
  // A sheltered berry terrace and the long descent round the eastern horn.
  '23-25':[[45,0],[70,29],[120,54],[170,46],[224,-53],[265,-68],[293,-46],[311,-6],[355,0]],
  '23-28':[[64,0],[97,-62],[171,-86],[224,-8],[207,43],[277,88],[360,78],[419,40],[424,-64],
    [500,-125],[588,-107],[630,14],[706,74],[761,62],[809,0]],
  '24-28':[[70,0],[93,42],[161,81],[229,56],[306,-107],[361,-136],[448,-89],[483,-37],[463,25],
    [547,86],[595,67],[637,6],[698,-29],[753,-31],[799,-94],[878,-65],[902,11],[947,26],[993,0]],
  '25-27':[[44,0],[73,-42],[130,-37],[172,24],[213,70],[290,87],[350,27],[341,-43],[410,-100],
    [497,-87],[530,-23],[576,33],[628,80],[717,52],[758,0]]
};

// Surveyed summits [x,z,height,half-width,half-length,shear].
// The two lower outriders of each summit lie along the exposed bedding.
const ribs=[
  // The wind window at Tendril Grove, the spring and the curling road below it.
  [-1710,-3696,32,10,19,-.25],[-1651,-3709,43,11,28,.32],[-1613,-3654,28,17,24,.36],
  [-1798,-3650,43,9,26,-.13],[-1808,-3696,29,11,25,.25],[-1753,-3723,17,25,14,.15],
  [-1736,-3591,29,10,15,.13],[-1662,-3559,21,21,26,.34],[-1758,-3524,35,13,35,.18],
  [-1592,-3452,38,19,38,.54],[-1671,-3426,24,13,31,-.5],[-1693,-3407,13,9,29,-.5],
  [-1746,-3377,26,24,13,.12],[-1793,-3302,42,19,36,.34],[-1711,-3304,30,22,26,.27],
  [-1657,-3306,18,25,40,-.16],[-1576,-3226,36,19,43,-.4],[-1672,-3188,28,19,26,.36],
  [-1702,-3169,16,9,32,.36],[-1620,-3114,25,19,15,.42],[-1721,-3127,29,14,36,-.18],
  // Rampart and the north rim of the caldera.
  [-1572,-3044,29,25,16,.16],[-1539,-2994,17,11,32,-.36],[-1461,-3004,42,20,46,.2],
  [-1417,-2999,29,9,42,.2],[-1412,-2879,23,33,17,.32],[-1379,-3054,26,29,22,-.24],
  [-1328,-2958,28,22,38,.35],[-1260,-3029,31,14,27,-.4],[-1187,-2975,39,15,35,-.28],
  [-1258,-2884,23,14,32,.27],[-1141,-2940,22,21,44,-.43],[-1113,-2789,38,26,31,.1],
  [-1064,-2875,25,16,29,.12],[-1000,-2919,36,20,44,.53],[-934,-2845,24,23,32,.33],
  [-898,-3036,43,28,23,.2],[-862,-2939,29,16,27,.6],[-805,-2881,17,18,40,.6],
  [-774,-3012,39,15,36,.61],[-709,-2847,28,19,52,.43],[-680,-2708,31,42,17,-.4],
  [-621,-2855,29,12,42,-.33],[-551,-2788,23,24,29,.12],[-452,-2919,55,19,43,.24],
  [-409,-2819,35,23,38,.28],[-322,-2892,33,26,41,.47],[-289,-2819,40,16,34,.24],
  // Windward Spires rear above the switchback to Anar.
  [-232,-2803,49,11,23,.23],[-191,-2817,35,13,38,.23],[-142,-2775,58,26,24,.53],
  [-167,-2703,37,12,23,.36],[-260,-2687,32,15,37,-.41],[-275,-2621,23,18,18,.19],
  [-346,-2530,25,27,26,.3],[-454,-2641,41,22,29,-.1],[-454,-2518,31,19,26,.12],
  [-553,-2479,32,22,52,-.62],[-409,-2452,24,15,37,-.45],[-492,-2342,33,15,55,-.28],
  [-391,-2297,29,23,39,-.3],[-536,-2189,18,23,25,.1],[-604,-2303,22,24,21,.1],
  [-648,-2183,19,17,25,.33],[-735,-2154,33,19,37,-.22],[-744,-2031,22,16,23,.52],
  // The south rim is lower and rounded by the orchards.
  [-841,-2180,16,36,22,-.4],[-821,-2071,23,24,31,-.36],[-935,-2138,19,38,43,.42],
  [-1008,-2106,15,24,23,.4],[-1095,-2146,22,21,19,-.43],[-1207,-2149,17,15,41,-.6],
  [-1240,-2068,14,18,20,.15],[-1318,-2180,24,24,37,.51],[-1362,-2301,20,22,21,-.46],
  [-1445,-2253,25,17,34,.5],[-1496,-2182,14,30,21,-.12],[-1544,-2093,22,24,18,.13],
  [-1660,-2243,34,19,51,.45],[-1588,-2341,26,22,43,-.4],[-1691,-2414,35,27,31,.25],
  // The western thorn wall catches descending clouds.
  [-1767,-2308,28,16,28,.61],[-1916,-2324,38,27,24,.31],[-1897,-2381,30,11,19,.4],
  [-1819,-2441,24,21,42,.38],[-1918,-2503,26,22,45,.12],[-1827,-2569,15,19,21,.45],
  [-1775,-2604,33,18,42,.46],[-1664,-2653,48,19,37,.34],[-1814,-2652,26,22,18,-.22],
  [-1881,-2771,35,16,32,.28],[-1786,-2788,26,23,42,-.18],[-1840,-2882,18,22,29,.26],
  [-1749,-2913,21,26,33,-.4],[-1618,-2934,26,19,46,.61],[-1722,-3000,17,15,19,.1]
];
// Cull by world cell once, keeping each terrain sample local.
const beds=new Map();
for(const [cx,cz,h,a,b,m] of ribs){
  // The turf runs out well past the exposed stone on the sheltered side.
  for(const [x,z,height,w,l,lee] of [[cx,cz,h,a,b],[cx-a*.93,cz+b*.4,h*.54,a*.57,b*.64],[cx+a*.73,cz-b*.66,h*.69,a*.46,b*.66],
    [cx-a*.87,cz+b*.36,h*.21,a+28,b+34,true]]){
    const extent=w+l*Math.abs(m);
    for(let i=Math.floor((x-extent)/64);i<=Math.floor((x+extent)/64);i++)
      for(let j=Math.floor((z-l)/64);j<=Math.floor((z+l)/64);j++){
        const key=i*1024+j;
        if(!beds.has(key))beds.set(key,[]);
        beds.get(key).push({x,z,h:height,u:1/w,v:1/l,m,lee});
      }
  }
}
function ramp(x,lo,hi){
  const t=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));
  return t*t*(3-2*t);
}
function height(x,z,trail,d){
  // Windrows bend around the caldera. The road rides the full rise and
  // fall of the long folds, even where it crosses them at right angles.
  const rim=ramp(-z,2180,2920);
  const across=.68*x-.74*z,along=.74*x+.68*z;
  const wind=across+22*Math.sin(along/66)+12*Math.cos(along/152);
  const rise=Math.cos(wind/22);
  const saddle=Math.sin((along+15*Math.cos(across/61))/16);
  const ridge=3.1*rise+1.65*saddle;
  const route=(6.7+3*rim)*ramp(d,6,151)+ridge*ramp(d,25,142);
  if(trail<=2)return route;
  let crest=0,bank=0;
  const bed=beds.get(Math.floor(x/64)*1024+Math.floor(z/64));
  if(bed)for(const p of bed){
    const dz=z-p.z,v=dz*p.v,u=(x-p.x-p.m*dz)*p.u;
    if(p.lee){
      const r=1-u*u-v*v;
      if(r>0)bank=Math.max(bank,p.h*r*r);
      continue;
    }
    const a=Math.abs(u),b=Math.abs(v),r=Math.max(a,b,.72*a+.73*b);
    if(r>=1)continue;
    // A steep fluted joint and a second, narrower lip below the slanted cap.
    const head=.92-.22*v-.12*a+.08*u;
    const face=.23*ramp(1-r,0,.32)+.54*ramp(1-r,.21,.47)+.23*ramp(1-r,.51,.63);
    crest=Math.max(crest,p.h*head*face);
  }
  // The spring spills onto a low shelf west of the grove.
  const spring=ramp((x+1750)**2+((z+3661)*.86)**2,30**2,44**2);
  // Short grassy shelves corrugate the windward slope. Where the wind
  // cuts through a pass the road can look down on lower fields too.
  const shelf=3.7*ramp(rise,-.41,.33)-1.2+2.5*saddle+1.65*Math.cos(wind/9+.6*saddle);
  const turf=(bank+shelf)*ramp(d,15,57);
  // Ease the hollows toward sea level near the low orchard approaches.
  const field=turf<0?turf*route/(route-turf):turf;
  let y=route+crest*ramp(trail,3,18)+field*ramp(trail,2,17);
  // At the grove, a pair of offset shoulders runs in under the wind
  // window. Keep the middle low enough for a view out through the arch.
  const u=x+1682,v=z+3699;
  if(Math.abs(u)<60&&Math.abs(v)<60){
    const east=Math.max(0,1-((u-24+.35*v)/23)**2-((v-18)/31)**2);
    const west=Math.max(0,1-((u+21-.22*v)/23)**2-((v-4)/31)**2);
    y+=8*east*east+6*west*west;
  }
  return 3.5*(1-spring)+spring*y;
}
const palette={grass:0x699d84,rock:0x74778d,leaves:0x4d9c96};
const views=[
  ['The Wind Window',-1681.58,-3657.6,0,.34],
  ['The school road',-1681.58,-3089,0,.28],
  ['The long divide',-1746,-3255,-.15,.25],
  ['Crystal rise',-217,-2731,-.16,.26],
  ['The weather vane',-1682,-3081,-1.53,.21],
  ['The string yard',-1861,-2347,.7,.29]
];
// Exposed stone is pale on top. Broken undersides carry blue glass,
// the material of the school story's wind instruments.
const slate=0x494864,shale=0x796f88,sun=0xb49e9c,turf=0x559976;
const ink=0x293650,copper=0xb25b3e,brass=0xe7b35a,linen=0xffdfa1,blue=0x1c7897;
const landmarks=[];
function site(x,z,r,build,painted=false){landmarks.push({x,z,r,build,painted});}

// Natural lintels are irregular and deeply undercut. Their feet sink into
// the sampled slope independently, leaving a clear passage between them.
function arch(x,z,s,turn){
  site(x,z,17*s,({part,glow,stone,gem,post,ground})=>{
    const c=Math.cos(turn),q=Math.sin(turn);
    function block(shape,u,h,v,w,a,b,color,tilt=0,light=false){
      (light?glow:part)(shape,s*(u*c+v*q),s*h,s*(v*c-u*q),s*w,s*a,s*b,color,0,turn,tilt);
    }
    for(const side of [-1,1]){
      const foot=ground(side*10*c*s,-side*10*q*s)/s;
      const peak=side<0?14:12;
      block(stone,side*10,(peak+foot)/2,0,8.3,peak-foot+5,7.6,shale,-side*.12);
      block(stone,side*8.7,8.6,0,6.8,8.3,7.2,sun,side*.38);
      block(stone,side*5.3,11.4,0,9.8,4.5,6.9,shale,side*.15);
      block(stone,side*10.1,peak,0,7.5,2.4,7.4,turf,-side*.08);
      block(stone,side*13.1,foot+2.5,1,4,9.3,4,slate,-side*.21);
      for(let i=0;i<4;i++){
        const u=side*(7.5+i*1.31),v=2.4+Math.sin(i);
        block(stone,u,foot+3+i*.7,v,2,10+i*.8,2.5,i%2?shale:slate,.12*side);
        block(gem,u,foot+4+i*.7,v+1,.34,3.7,.35,0x82edff,.12*side,true);
      }
    }
    block(stone,0,11.9,0,12,4.1,7.1,sun,-.09);
    block(stone,-2,13.3,.2,14.6,1.7,6.3,turf,-.08);
    for(let i=0;i<11;i++){
      const u=i-5;
      block(gem,u,10.54,1.7,.7,1.5+1.4*Math.sin(i*4),.8,slate,.15);
    }
    // A single wind bell hung by the school, with a long blue tail.
    block(post,0,9.2,1.4,.1,3,.1,ink);
    block(post,0,7.9,1.4,.79,1.3,.79,brass);
    block(gem,0,7,1.4,.49,.75,.49,0x94feff,0,true);
    block(gem,.28,5.9,1.4,.47,2.3,.11,blue,.3);
  });
}
arch(-1682,-3699,.79,-.1);
arch(-1678,-3109,1.12,-.43);
arch(-1382,-2976,1.37,-.52);
arch(-442,-2294,1.27,-.44);

// Shale rafts sheared off along the same glass veins as the landforms.
// Layered stone roots taper downward. Hanging fragments drift out of phase.
function raft(x,z,h,s,phase){
  site(x,z,2,({part,glow,stone,cone,gem,animate})=>{
    animate(t=>({y:h+.46*Math.sin(.68*t+phase),ry:phase+.06*Math.sin(t*.3)}));
    part(cone,0,-2.5*s,0,7*s,6*s,7.8*s,slate,Math.PI,.25);
    part(stone,0,0,0,9.6*s,4*s,8.6*s,shale,0,0,.13);
    part(stone,0,1.15*s,0,9.4*s,2.1*s,8.4*s,turf,0,0,.13);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,u=2.4*s*Math.cos(a),v=2.4*s*Math.sin(a);
      part(gem,u,-1.66*s,v,s,s*(3+i*.65),s,shale,0,a,.12);
      glow(gem,u*.77,-2.5*s,v*.77,.29*s,s*(2+i*.3),.29*s,0x73e6f3);
      if(i%2){
        const y=(2.7+i*.18)*s;
        part(cone,u,y,v,1.9*s,2*y-2.5*s,1.9*s,0x215c5c);
        part(cone,u,y+s,v,1.4*s,2*y-3.3*s,1.4*s,0x559477);
      }
    }
    animate(t=>({y:h+.81*Math.sin(.83*t+phase),ry:.19*t+phase}));
    for(let i=0;i<3;i++)part(stone,s*Math.sin(i*2)*4.9,-s*(2+i),s*Math.cos(i*2)*4.9,s,1.8*s,s,slate,.1,i,.2);
    animate(null);
  });
}
raft(-1667,-3683,8.6,.94,1);
raft(-1690,-3720,10.6,1.1,3);
raft(-1658,-3128,9.8,1.19,2);
raft(-1726,-3294,13,1.41,3);
raft(-1358,-2928,14,1.64,1);
raft(-1084,-2856,10,1.28,5);
raft(-830,-2958,12,1.35,3);
raft(-502,-2870,12,1.34,4);
raft(-212,-2793,14,1.82,1);
raft(-174,-2804,10,1.2,3);
raft(-177,-2795,7,.73,5);
raft(-439,-2371,9,.89,2);
raft(-923,-2085,11,1.14,3);
raft(-1482,-2152,12,1.22,4);
raft(-1827,-2384,8,.92,1);
raft(-1738,-2670,12,1.23,3);

// The same blue cloth used for the school's messages stretches over
// each sail spar. The kiln underneath has brass collars and lit windows.
function mill(x,z,turn,rate){
  site(x,z,7,({part,glow,box,post,cone,stone,gem,animate,ground})=>{
    const c=Math.cos(turn),q=Math.sin(turn);
    part(post,0,1,0,4,5,4,slate);
    part(post,0,4.95,0,3,5.6,3,sun);
    for(const y of [2.9,6.9,7.8])part(post,0,y,0,3.42,.29,3.42,copper);
    part(cone,0,8.91,0,4.8,2.48,4.8,blue);
    part(post,0,10.2,0,.18,1.4,.18,brass);
    part(gem,0,10.94,0,.64,1.1,.64,brass);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,u=Math.sin(a),v=Math.cos(a);
      part(box,u*1.42,4.96,v*1.42,.23,4.34,.23,ink,0,a);
      glow(box,u*1.42,5.48,v*1.42,.46,1.21,.35,0xffbd66,0,a);
    }
    part(box,1.42*q,6.64,1.42*c,.64,.67,2.3,ink,0,turn);
    part(box,1.98*q,1.2,1.98*c,1.2,2.4,.23,ink,0,turn);
    for(const side of [-1,1]){
      const u=3.17*side*c+1.41*q,v=-3.17*side*q+1.41*c,y=ground(u,v);
      part(post,u,y+.26,v,.98,1.46,.98,copper);
      for(const h of [.15,.85])part(post,u,y+h,v,1.02,.11,1.02,ink);
      part(stone,u+.49,y+.13,v+1.05,1.25,1.16,1.27,linen);
    }
    // Rotate in a plane perpendicular to the axle.
    animate(t=>({x:2.34*q,y:6.64,z:2.34*c,ry:turn,rz:rate*t}));
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4,u=-Math.sin(a),v=Math.cos(a);
      part(box,2.66*u,2.66*v,0,.16,5.36,.19,ink,0,0,a);
      part(box,3.48*u+.51*v,3.48*v-.51*u,0,.98,3.5,.12,i%2?blue:linen,0,0,a,'canvas');
      part(box,4.78*u+.51*v,4.78*v-.51*u,.08,1.08,.25,.09,brass,0,0,a,'brass');
      // Each twisted bronze scale seats one sail at its root.
      part(stone,.86*u+.21*v,.86*v-.21*u,.18,.78,1.91,.66,copper,.18,0,a-.31,'brass');
      part(gem,1.12*u+.21*v,1.12*v-.21*u,.52,.42,1.21,.34,brass,.22,0,a-.31,'brass');
      part(box,2.16*u+.5*v,2.16*v-.5*u,.09,.96,.71,.056,blue,0,0,a,'school');
    }
    part(post,0,0,.38,1.55,.6,1.55,brass,Math.PI/2,0,0,'brass');
    part(cone,0,0,.93,1.31,.83,1.31,blue,Math.PI/2);
    glow(gem,0,0,1.26,.48,.48,.74,0xb0f8ff);
    animate(null);
  },true);
}
mill(-1704,-3100,.37,.52);
mill(-1672,-3090,-.48,.63);
mill(-1697,-3679,.39,.49);
mill(-1225,-2960,.31,.58);
mill(-1867,-2380,.22,.59);
mill(-1090,-2114,-.42,.47);
mill(-700,-2110,.31,.66);
mill(-737,-2090,1.31,.4);

// The school faces the grove road. A broken kite is drying on the
// porch beneath Iri's repaired vane, with glass still on the chimney.
site(-1698,-3081,10,({part,glow,box,post,stone,gem,cone,animate})=>{
  part(box,0,-.38,0,6.9,1.41,9.1,slate);
  part(box,0,2.18,0,6.52,3.75,8.72,linen,0,0,0,'plaster');
  part(box,0,4.15,0,7.3,.33,9.6,ink);
  for(const s of [-1,1]){
    part(box,s*1.81,5.25,0,4.63,.36,10.33,blue,0,0,-s*.56,'shingle');
    part(box,s*3.66,4.1,0,.23,.38,10.55,brass);
    for(const v of [-4.3,-1.25,1.25,4.3])
      part(box,s*3.27,2.2,v,.36,4.32,.35,ink);
    for(const v of [-2.76,2.76]){
      part(box,s*3.29,2.42,v,.22,2.22,2.11,copper);
      for(const u of [-1,1])for(const d of [-1,1])
        glow(box,s*3.42,2.42+.48*u,v+.45*d,.075,.84,.73,0xffbc65);
    }
    part(box,0,4.86,s*4.32,3.94,1.44,.26,blue);
    part(box,0,5.8,s*4.32,1.65,.68,.26,blue);
    part(box,0,4.87,s*4.51,1,1,.12,brass,0,0,.785);
    part(box,0,4.87,s*4.57,.77,.77,.13,ink,0,0,.785);
    glow(gem,0,4.88,s*4.67,.47,.76,.21,0x9ceaff);
    part(box,0,2.3,s*4.36,2.7,2.16,.22,copper);
    for(let i=-1;i<=1;i++)glow(box,.78*i,2.3,s*4.51,.59,1.84,.1,0xffbc65);
  }
  part(post,0,6.42,0,.46,10.58,.46,brass,1.571);
  part(box,3.33,1.84,0,.28,3.25,1.9,ink);
  part(box,3.53,1.64,.54,.19,.22,.22,brass);
  part(box,4.32,3.39,0,2.6,.21,3.8,blue,0,0,-.14);
  for(let i=0;i<4;i++)part(box,3.85+i*.58,-.05-i*.1,0,.61,.89,3.68,shale);
  for(const s of [-1,1]){
    part(post,5.38,1.68,s*1.63,.19,3.22,.19,copper);
    // Swallow standards and a row of tuned brass pipes on each eave.
    part(post,4.86,3.25,s*2.62,.093,2.31,.093,brass,Math.PI/2);
    part(box,4.86,2.29,s*2.78,.06,1.79,1.48,blue,0,0,0,'school');
    part(box,4.86,1.39,s*2.78,.13,.09,1.65,brass);
    part(box,4.1,3.19,s*1.75,1.74,.15,.16,ink);
    for(let i=0;i<5;i++){
      const z=s*(3.91+.24*i),length=.63+i*.23;
      part(post,3.68,4.01-length/2,z,.135,length,.135,brass,0,0,0,'brass');
      glow(gem,3.68,3.92-length,z,.14,.31,.14,0x7abfdf);
    }
  }
  part(gem,5.66,1.2,1.55,.31,1.82,1.28,blue,.17,0,.29);
  part(box,5.87,1.21,1.57,.06,.11,1.53,linen,.17,0,.29);
  part(box,1.65,6.24,-2.85,1.17,3.82,1.18,copper);
  part(box,1.65,8.04,-2.85,1.48,.38,1.49,ink);
  for(let i=0;i<6;i++){
    const a=i*2.4;
    part(gem,2.26+.32*Math.sin(a),7.09+.47*Math.cos(a),-2.21,.62,1.21,.56,blue,0,a,.22);
    glow(gem,2.43+.32*Math.sin(a),7.11+.47*Math.cos(a),-2.05,.2,.84,.2,0x82edff,0,a,.22);
  }
  part(post,0,7.66,2.8,.16,2.92,.16,ink);
  part(stone,0,8.17,2.8,.42,.45,.42,brass);
  animate(t=>({y:8.82,z:2.8,ry:.26+.75*Math.sin(t*.67)+.13*Math.cos(t*2.6)}));
  part(post,0,0,0,.15,3.67,.15,brass,1.571);
  part(cone,0,0,1.78,.72,1.2,.72,brass,1.571);
  for(const y of [-.29,.29])part(gem,0,y,-1.38,.18,1.09,1.55,copper,y*.84);
  glow(gem,0,0,0,.44,1.13,.44,0xaef5ff);
  animate(null);
},true);

// The western relay. The line is always taut between the winch and
// the moving kite, including when it dips in the lee of the hill.
function tether(x,z,h,phase){
  site(x,z,3.8,({part,glow,box,post,gem,stone,animate})=>{
    part(post,0,.46,0,2.64,1.82,2.64,slate);
    part(post,0,1.41,0,2.29,.23,2.29,brass);
    part(post,0,2.19,0,1.09,1.77,1.09,blue,0,0,Math.PI*.5);
    for(const s of [-1,1]){
      part(post,s*.97,1.87,0,.43,1.74,.43,copper);
      part(stone,s*.97,2.54,0,.66,.62,.66,brass);
    }
    // The spindle and sail share a pivot at the winch.
    animate(t=>({y:2.19,rx:-.54+.1*Math.sin(t+phase),rz:.33+.15*Math.cos(.68*t+phase)}));
    part(post,0,h*.5,0,.058,h,.058,linen);
    part(gem,0,h,0,3.56,5.06,.54,blue);
    part(gem,0,h,.17,2.46,3.8,.36,brass);
    part(box,0,h,.33,.09,5.22,.09,ink);
    part(box,0,h,.33,3.69,.09,.09,ink);
    glow(gem,0,h,.42,.66,1.31,.27,0x7cecff);
    for(const s of [-1,1]){
      part(gem,1.07*s,h-2.07,0,.78,3.76,.17,linen,0,0,.28*s);
      part(gem,1.45*s,h-3.51,0,.3,1.42,.15,copper,0,0,.28*s);
    }
    animate(null);
  });
}
tether(-1846,-2363,11,1);
tether(-1835,-2371,15,3);
tether(-1831,-2357,9,5);
(G.startingZones??={}).n_4={bends,height,landmarks,palette,views};
}
