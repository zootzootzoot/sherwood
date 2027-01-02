// Bullgrass. Rain has cut the old tableland into isolated caprock islands.
// Keep long, grassy approaches between the steep scarps and the next well.
{
const G=globalThis.WI;
const bends={
  '36-38': [[88,0],[136,-46],[196,-68],[254,47],[310,72],[350,54],[386,-39],[421,-24],[468,0]],
  '36-40': [[95,0],[167,-101],[271,-130],[316,-36],[306,39],[449,86],[501,26],[499,-65],[604,-110],[698,-72],[746,12],[811,0]],
  '37-38': [[53,0],[87,-44],[139,-52],[176,-18],[151,40],[196,66],[253,65],[292,12],[366,-45],[408,-39],[430,0],[465,0]],
  '37-39': [[46,0],[61,28],[105,49],[148,24],[137,-27],[153,-61],[194,-75],[246,-28],[248,42],[296,79],[354,57],[348,7],[398,-12],[484,-62],[490,-112],[547,-108],[595,-65],[566,-32],[603,0]],
  '37-41': [[71,0],[115,48],[151,57],[223,10],[216,-60],[254,-106],[361,-95],[430,34],[499,45],[554,-5],[588,-67],[664,-27],[692,0]],
  '38-40': [[66,0],[129,78],[196,90],[288,31],[314,-69],[449,-126],[508,-65],[472,23],[542,76],[660,81],[781,-60],[862,-40],[929,71],[1013,69],[1093,0]],
  '38-41': [[72,0],[125,-60],[177,-62],[246,24],[297,97],[407,64],[456,-1],[469,-87],[551,-101],[633,21],[659,43],[720,0]]
};
const palette={grass:0xb3aa55,rock:0x9c6244,leaves:0xd5a440};
const blend=(a,b,v)=>{
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)));
  return t*t*(3-2*t);
};

// East, south, two radii, cap height and strike. Clustered by watershed.
// Index the outcrops once so the grassland takes a cheap path per vertex.
const blocks=new Map();
const cell=(i,j)=>i+1024*j;
for(const [x,z,w,h,y,b] of [
  // Three broken horns above Redhoof and the crooked notch below their tips.
  [288,2209,30,21,18,-.6],[370,2249,38,34,39,.3],[382,2227,17,19,47,-.42],
  [400,2231,13,11,29,.45],[331,2340,74,42,21,.35],[438,2303,31,21,25,-.6],
  [450,2317,14,11,33,.25],[520,2287,38,65,22,.5],
  // Wide grass bowl and the last hairpin at Thunderox Rock.
  [414,2349,31,26,16,.72],[370,2430,30,50,28,.22],[452,2431,37,29,25,-.1],
  [486,2419,51,31,30,-.59],[505,2398,24,16,43,-.55],[523,2596,103,66,16,.54],
  [613,2476,69,36,20,.3],[657,2574,34,35,39,.6],[670,2555,17,13,20,-.27],
  [736,2646,40,87,25,.5],[648,2752,44,32,25,0],[626,2752,14,13,34,.23],
  // From the first hunt the old split cap reads as an ox's lowered brow.
  [675,2650,23,25,16,-.14],[663,2652,10,16,23,-.22],[687,2647,10,13,27,.38],
  [611,2663,25,40,17,.54],[615,2669,15,16,21,.11],
  // The wind gap on the well path opens into soft rolling ground.
  [236,2141,59,23,17,.3],[300,2048,42,35,29,.3],[349,2037,48,36,12,-.41],
  [191,1984,70,44,28,.52],[283,1945,37,38,33,-.2],[300,1935,16,13,39,-.2],
  [380,1904,39,68,21,.41],[177,1782,32,55,15,-.13],[263,1774,42,26,17,-.44],
  // Fortune Co. follows the exposed copper seam between parallel ridges.
  [421,2086,29,39,17,.1],[451,2076,27,36,29,.2],[544,2051,34,44,16,.32],
  [614,1850,65,49,21,-.4],[638,1865,24,44,38,-.45],[701,2007,89,32,17,.15],
  [750,1903,36,44,33,.48],[832,1972,63,57,26,-.6],[843,1705,18,29,21,-.55],
  [891,1851,35,18,22,-.3],[940,1863,45,38,26,.2],[994,1745,65,40,34,-.41],
  [971,1756,21,16,41,-.38],[722,1582,89,58,34,.36],[529,1683,86,52,29,.54],
  [389,1807,115,65,15,.64],[410,1565,71,52,20,-.14],
  // Thunder Mesa's western crown and the long, high staircase to Galerage.
  [-139,1166,42,90,46,-.17],[-119,1106,24,30,58,.46],[76,1179,62,81,47,.14],
  [51,1152,20,27,55,-.21],[139,1243,40,54,28,.44],[137,1367,31,65,27,.38],
  [18,1456,34,52,16,.54],[111,1561,54,44,16,-.3],[393,1445,30,58,21,-.32],
  [314,1292,45,72,28,.1],[320,1090,91,57,42,-.12],[362,1092,35,34,61,-.2],
  [-36,992,41,100,24,.2],[188,1008,40,34,18,.4],[315,979,38,42,35,.36],
  [248,839,38,49,42,.83],[227,812,26,35,53,.78],[307,739,25,36,29,-.13],
  [489,720,46,64,37,-.15],[501,692,34,40,56,-.1],[471,652,16,21,29,.5],
  [446,575,38,48,49,-.5],[612,611,57,79,33,.22],[519,885,101,82,23,.67]
]){
  const c=Math.cos(b),s=Math.sin(b),r=Math.hypot(w,h)*1.1;
  for(let i=Math.floor((x-r)/128);i<=Math.floor((x+r)/128);i++)
    for(let j=Math.floor((z-r)/128);j<=Math.floor((z+r)/128);j++){
      const k=cell(i,j);
      if(!blocks.has(k))blocks.set(k,[]);
      blocks.get(k).push({x,z,c,s,w,h,y,r});
    }
}
// Old curved gravel banks sweep out from each of the tablelands. Long
// spurs carry the roads over their crests. Shorter banks and eroded bowls
// put a second, lower shoulder against the grass at the edge of each rise.
const banks=new Map();
for(const [x,z,length,width,rise,strike] of [
  // Thunderox Rock. A low rim encircles the herd's grazing hollow.
  [691,2697,45,28,6.7,-.74],[636,2706,39,25,5.7,.21],[668,2676,27,18,-2.8,.51],
  [636,2636,122,82,10,-.72],[615,2629,50,32,6.6,-.23],[690,2641,64,34,5.1,.63],
  [719,2560,74,40,8.2,.23],[669,2552,76,53,-4.2,-.3],[632,2499,120,90,11,.91],
  [607,2542,63,33,6.8,-.7],[557,2452,62,37,7,-.42],[530,2497,67,38,-4.2,.79],
  // The oxbows between the Redhoof barley fields and the Horn Gate.
  [448,2463,121,92,11.7,-.47],[459,2414,61,39,6.7,.51],[400,2395,54,33,6.2,-.7],
  [451,2357,69,56,-4.5,.92],[473,2292,131,91,10,.13],[497,2326,53,37,7,.81],
  [380,2309,49,32,5.6,-.63],[350,2278,84,58,-3.6,-.58],[312,2247,66,37,7.3,1.27],
  [371,2215,62,34,7.4,.2],[280,2199,65,41,7,.61],[359,2122,53,31,6.1,-.41],
  // Eastward from the inn across the cattle runs to Fortune Company.
  [449,2148,109,113,10,.74],[419,2101,65,36,7,-.3],[465,2171,47,32,6,.82],
  [492,2062,75,61,-4.1,.31],[533,2041,61,37,7.2,-.5],[485,1969,114,83,10.3,-.6],
  [546,1963,55,33,6.7,-.45],[580,1918,96,70,-4,.46],[620,1892,58,31,6.4,-.6],
  [720,1967,121,89,12,.91],[684,1925,58,38,8.3,.36],[775,1986,51,31,5.5,.21],
  [826,1915,70,49,-4.1,.28],[855,1857,84,39,8.4,-.33],[904,1774,58,38,7.2,-.73],
  [1012,1778,68,31,6.5,-.85],[1003,1854,48,35,6.3,.32],
  // From the copper seam down to Stormhorn Pool.
  [786,1689,111,84,12,-.56],[740,1622,62,34,7,-.58],[709,1708,51,35,6.2,-.79],
  [676,1765,80,57,-4.4,.93],[594,1764,97,94,11.7,.55],[593,1815,48,33,6.3,.64],
  [510,1732,60,34,6.8,.84],[457,1708,69,54,-4.7,-.81],[390,1606,114,89,8,.8],
  [362,1651,52,32,6.5,-.64],[317,1597,73,31,6.5,.06],[279,1688,71,33,6,-.45],
  [205,1714,49,27,5.7,-.3],[192,1621,42,27,5.1,.61],[269,1618,43,22,5,.37],
  [227,1799,91,104,11,.42],[257,1787,48,29,5.8,.41],[252,1895,70,41,8.4,-.51],
  [308,1894,73,48,-4.7,.62],[356,1951,63,36,6.7,-.34],[293,2018,112,86,10.5,.66],
  [262,1982,62,29,6,-.52],[215,2052,53,31,7,.8],[293,2083,52,33,6,-.52],
  // The outer skirts of Thunder Mesa and the northern migration trail.
  [165,1496,108,106,9,.81],[122,1543,47,27,5.5,.44],[83,1473,64,42,-4,-.7],
  [46,1410,57,36,7,-.73],[111,1365,107,86,10,.92],[58,1319,57,35,6.9,.5],
  [12,1053,104,85,11,.52],[54,1003,61,33,6,-.45],[75,935,67,53,-4.2,-.5],
  [139,898,89,40,9,.83],[202,976,107,86,11,-.48],[218,920,64,34,6.6,.38],
  [309,889,90,58,-4.1,.53],[346,871,73,32,7.1,.82],[246,766,109,96,11.1,.51],
  [310,759,50,37,8.2,.31],[293,664,67,33,6.4,-.66],[381,624,116,88,9,.71],
  [404,599,49,33,7,.29],[505,582,56,33,6,-.54],[575,552,65,29,7,.55],
  // Galerage's west-facing staircase, following the abandoned river.
  [569,717,120,86,10.3,-.42],[516,734,61,36,8,-.5],[454,808,65,49,-4.3,.32],
  [464,856,72,34,6.1,.38],[401,936,124,92,11,.72],[476,947,67,39,7.2,.65],
  [451,1044,88,55,-4.5,-.6],[504,1081,55,36,7,-.84],[422,1164,121,91,11,.52],
  [360,1208,70,35,8,-.28],[290,1159,68,41,-3.7,-.31],[211,1183,62,33,6.8,-.9],
  [262,1280,113,94,10.4,-.6],[295,1231,56,32,6,.44],[262,1360,61,31,6.7,-.72],
  [340,1370,70,55,-4,.52],[377,1442,104,92,10.3,-.35],[315,1471,61,32,6.6,.87],
  [381,1523,53,33,6.4,.6],
  // Outwash lobes on the sheltered sides of the largest rises. The low
  // ground at the north margin of the pool remains open for grazing.
  [169,1551,83,36,8,-1.22],[236,1531,61,31,6.8,-.92],
  [149,953,66,33,6.3,.09],[239,975,61,36,7,-.67],[275,917,39,32,4.9,-.21],
  [368,656,66,37,7.9,-.7],[604,681,69,42,8,.27],
  [295,2128,57,35,6.5,.63],[320,1978,53,31,6,-.51],
  [473,2118,74,42,7.5,-.9],[461,1961,65,34,7.2,.63],
  [324,1390,68,37,6.4,.75],[470,1139,85,45,8,-1.1],[411,1120,54,34,6.8,.36],
  [406,891,69,35,6.7,1.21],[438,1630,63,35,7.4,.14],[826,1788,72,40,8,.85]
]){
  const c=Math.cos(strike),s=Math.sin(strike),r=Math.hypot(length,width*1.45);
  for(let i=Math.floor((x-r)/128);i<=Math.floor((x+r)/128);i++)
    for(let j=Math.floor((z-r)/128);j<=Math.floor((z+r)/128);j++){
      const k=cell(i,j);
      if(!banks.has(k))banks.set(k,[]);
      banks.get(k).push({x,z,c,s,length,width,rise});
    }
}
function height(x,z,trail,d){
  // The grazing slopes are the long toes of the northwestern ridge.
  const span=x+.42*z;
  const toe=8+4.3*Math.sin(span*.031)+3.6*Math.cos((z-.35*x)*.022);
  // Thunder Mesa has a wider level apron than an inn. Let the road
  // leave that apron before the climb toward Galerage Ridge begins.
  const city=(x+36.576)**2+(z-1187.8056)**2;
  const pad=city<200**2?blend(62,184,d):blend(16,144,d);
  const k=cell(Math.floor(x/128),Math.floor(z/128));
  const folds=banks.get(k);
  let high=0,low=0;
  if(folds)for(const b of folds){
    const dx=x-b.x,dz=z-b.z;
    const u=(dx*b.c+dz*b.s)/b.length;
    if(Math.abs(u)>=1)continue;
    const v=(dz*b.c-dx*b.s)/b.width+.45*u*u;
    const t=1-u*u-v*v;
    if(t<=0)continue;
    if(b.width>80)high+=b.rise*t*t;
    else low+=b.rise*(.85*t*t+.15*blend(.61,.84,t));
  }
  // Grazing villages work narrow benches into the lower banks. Keep the
  // wheel's axle, the cisterns and the pasture fence on even ground.
  if(z>2671&&z<2699)low*=blend(4,14,Math.hypot(x-680,z-2685));
  if(z>560&&z<592)low*=blend(6,16,Math.hypot(x-527,z-576));
  if(z>2282&&z<2314)low*=blend(6,16,Math.hypot(x-388,z-2298));
  if(z>2495&&z<2535)low*=blend(9,20,Math.hypot(x-552,z-2515));
  const field=(6.2+.13*(toe-8)+high*.86)*pad+
    low*blend(11,39,d)*(.10+.90*blend(4,18,trail));
  if(trail<=5)return field;
  const nearby=blocks.get(k);
  if(!nearby)return field;
  let bluff=0;
  for(const b of nearby){
    const dx=x-b.x,dz=z-b.z;
    if(Math.abs(dx)>b.r||Math.abs(dz)>b.r)continue;
    const u=(dx*b.c+dz*b.s)/b.w,v=(dz*b.c-dx*b.s)/b.h;
    // A broad talus fan, two jointed courses and an undercut lip.
    const a=Math.abs(u),q=Math.abs(v);
    const edge=1-Math.max(a,q,.81*a+.6*q,.46*a+.88*q);
    if(edge<-.045)continue;
    const e=edge+.025*Math.sin(9*u+4*v)+.012*Math.cos(15*v-2*u);
    const h=.18*blend(0,.35,e)+.29*blend(.21,.39,e)
      +.31*blend(.44,.6,e)+.22*blend(.63,.71,e);
    bluff=Math.max(bluff,b.y*h*(1+.07*u-.04*v));
  }
  return field+bluff*blend(5,18,trail);
}

const landmarks=[],views=[
  ['The Horn Gate',330,2182,2.93,.27],
  ['Three Horns',330,2254,2.16,.29],
  ['Stormhorn wind pump',235,1686,-1.25,.26],
  ['Copper in the barley',389,2286,-3.03,.29],
  ['Thunderox Rock',664.77,2712.11,0,.34],
  ['The drovers',557,2499,2.56,.34],
  ['Rain catchers',509,586,1.07,.34],
  ['The treadwheel',670,2692,.96,.29],
  ['The Knife Pass',423,2459,2.16,.34],
  ['Stormhorn Pool',215,1668,-1.6,.3]
];
const bark=0x4c2f25,hide=0xd39b53,red=0xac3f24,bone=0xffe3aa,teal=0x277e80,copper=0xb2673b;
function binding(part,box,x,y,z,k){
  // Crossed rawhide strips pinned with a single copper stud.
  for(const s of [-1,1])part(box,x,y,z+.037*s*k,.21*k,1.43*k,.08*k,
    hide,0,0,s*.75,'leather');
  part(box,x,y,z+.1*k,.32*k,.32*k,.13*k,copper,0,0,.785,'brass');
}
function gate({part,box,post,stone,gem,ground,animate,sweep}){
  // Paired buffalo horns frame the open trail. No crossbar at camera height.
  for(const s of [-1,1]){
    const x=5*s,y=ground(x,0);
    part(post,x,y+2.6,0,1.1,5.6,1.1,bark);
    for(let i=0;i<4;i++)part(post,x,y+.38+i*1.34,0,1.18,.42,1.18,[copper,teal,red,hide][i]);
    part(box,x,y+4,0,1.8,1.8,.86,teal,0,0,.785);
    part(gem,x,y+4,0,1.4,1.9,1.6,hide);
    part(box,x,y+5.5,0,3.1,.36,.56,bark);
    // Broad worn horn saddles with an outer curl and a shorter inner tine.
    part(stone,x,y+5.63,0,2.62,1.48,1.74,red,0,0,0,'leather');
    for(const j of [-1,1]){
      const outer=j===s;
      const horn=outer?[[.37,5.89],[1.58,6.31],[2.31,7.21],[2.27,8.45],[1.47,9.53]]:
        [[.33,5.79],[1.21,6.03],[1.84,6.53],[2.02,7.39]];
      sweep(horn.map(([u,h])=>[x+j*u,y+h,0]),[outer?.64:.5,.36,.16,.012],bone,'bone',12,7);
      part(post,x+j*1.12,y+6.03,0,1.09,.27,1.09,copper,0,0,-j*1.18,'brass');
    }
    for(const j of [-1,1])binding(part,box,x,y+5.61,j*.8,1.12);
    for(const j of [-1,1]){
      part(post,x+j*1.32,y+4.81,0,.07,1.4,.07,bark);
      part(gem,x+j*1.32,y+3.65,0,.42,1.72,.22,red);
    }
  }
  animate(t=>({x:.09*Math.sin(3*t),z:.16*Math.sin(2*t)}));
  for(const s of [-1,1]){
    const y=ground(5*s,0);
    part(box,s*6.18,y+6.42,0,.82,.27,.87,red,0,0,0,'leather');
    part(box,s*7.51,y+6.13,0,2.54,.67,.09,red,0,0,-s*.33,'canvas');
    part(gem,s*8.82,y+5.66,0,1.48,.67,.11,hide,0,0,-s*.33);
  }
  animate(null);
}
landmarks.push({x:336,z:2204,r:12,build:gate,painted:true});

// A working copper wind pump references Sula's buried speaking pipes.
function pump({part,post,box,stone,ground,animate}){
  const hub=7.8;
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      const x=1.46*s,z=t*1.46,y=ground(x,z);
      part(box,x*.66,(y+hub)/2,z*.66,.38,hub-y+.52,.38,bark,-t*.13,0,s*.13);
      part(stone,x,y+.12,z,1.38,.98,1.38,0x715640);
    }
    part(box,0,3.6,s*1.04,3,.3,.34,bark);
    part(box,s*1.04,3.6,0,.34,.3,3,bark);
    part(box,0,6.6,s*.64,1.95,.24,.26,bark);
  }
  part(post,0,hub,0,.73,3,.73,copper,0,0,1.57);
  part(post,0,3.8,0,.54,8,.54,copper);
  part(post,-2.2,.67,0,.51,4.88,.51,copper,0,0,Math.PI/2);
  part(post,-4.54,.24,0,.62,1.23,.62,teal);
  part(stone,-4.54,.68,0,.8,.8,.8,copper);
  animate(t=>({y:hub,rx:.61*t}));
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,s=Math.sin(a),c=Math.cos(a);
    part(box,1.4,1.74*c,1.74*s,.14,3.53,.1,bark,a);
    part(box,1.4,2.63*c,2.63*s,.18,1.71,.84,i%3?bone:red,a,.18);
  }
  part(post,1.58,0,0,1.32,.57,1.32,teal,0,0,1.57);
  part(post,1.91,0,0,.66,.34,.66,hide,0,0,1.57);
  animate(null);
}
landmarks.push({x:214,z:1679,r:9,build:pump});

// A half-submerged pipeline cuts a bare strip through Thunderbeak's barley.
function barley({part,box,post,gem,ground,animate}){
  for(let i=-5;i<=5;i++){
    const y=ground(i,0);
    part(post,i,y+.17,0,.48,1.09,.48,copper,0,0,1.57);
    if(i%3===0)part(post,i,y+.17,0,.64,.16,.64,teal,0,0,1.57);
  }
  part(post,0,.63,0,.39,1.11,.39,copper);
  part(post,0,1.17,0,.7,.23,.7,teal);
  part(box,0,1.38,0,1.12,.17,.19,red);
  // Three swaths catch the wind one after the other.
  for(let row=0;row<3;row++){
    animate(t=>({rz:-.1-.055*Math.sin(2.9*t-row)}));
    for(let i=-8;i<=8;i++)for(const s of [-1,1]){
      const x=.62*i+.16*Math.cos(i*3+row),z=s*(1.1+.57*row+.14*Math.sin(i+row));
      const y=ground(x,z)+.11*x,h=1.08+.19*Math.sin(i*4+3*row+s);
      part(box,x,y+h*.38,z,.07,h+.5,.07,0xa0a043);
      part(gem,x,y+h,z,.26,.61,.22,i%3?0xf1ca49:0xe5a434,0,0,-.34);
    }
    animate(null);
  }
}
landmarks.push({x:388,z:2298,r:9,build:barley});

// Painted hide shelters and a hitching rail overlooking the grazing bowl.
function drovers({part,glow,box,post,gem,cone,stone,ground,animate}){
  for(const [x,z,k] of [[-5,1,.84],[4,2,1],[0,8,.61]]){
    const y=ground(x,z);
    part(cone,x,y+2.6*k,z,8.3*k,8*k,8.3*k,hide,0,0,0,'leather');
    part(cone,x,y+4*k,z,5.3*k,5.6*k,5.3*k,red);
    part(cone,x,y+5*k,z,3.6*k,4.2*k,3.6*k,bone);
    part(cone,x,y+5.8*k,z,2.12*k,2.91*k,2.12*k,teal);
    for(const s of [-1,1]){
      part(post,x+.08*s,y+6.7*k,z,.16,3.2*k,.16,bark,0,0,.4*s);
      part(gem,x+1.76*s*k,y+1.22*k,z-1.56*k,.88*k,2.19*k,.72*k,teal);
    }
    part(cone,x,y+.93*k,z-2.39*k,2.28*k,3.5*k,1.48*k,bark,.29);
    binding(part,box,x,y+3.13*k,z-1.86*k,.79*k);
  }
  for(let i=0;i<=5;i++){
    const x=1.7*i-3,z=-5+.57*i,h=ground(x,z);
    part(post,x,h+.66,z,.19,1.6,.19,bark);
    if(i<5)part(box,x+.85,h+1.08,z+.28,1.9,.14,.14,hide,0,-.32,.12);
  }
  part(post,-7,2,-3,.24,7,.24,bark);
  glow(stone,-7,5,-3,.68,.9,.68,0xffbb56);
  animate(t=>({rx:.08*Math.sin(t*2.4)}));
  for(let i=0;i<3;i++)part(box,-6.52+i*.92,4.29-.26*i,-3,.96,.87-.18*i,.075,i===1?bone:red,0,0,-.28);
  animate(null);
}
landmarks.push({x:552,z:2515,r:12,build:drovers,painted:true});

// The exposed wheel at Thunderox links the stampede to the pump.
function treadwheel({part,box,post,stone,ground,animate}){
  for(const s of [-1,1]){
    const z=1.98*s;
    for(const u of [-1,1])
      part(box,1.1*u,1.7,z,.43,5.52,.43,bark,0,0,u*.49);
    part(box,0,3.8,z,2.61,.63,.57,teal);
    part(post,0,3.8,z*1.17,.85,.93,.85,copper,1.57);
  }
  for(let i=0;i<9;i++){
    const x=-i*1.23,z=2.47,h=ground(x,z);
    part(post,x,h+.2,z,.55,1.34,.55,copper,0,0,1.57);
    if(i%2===0)part(post,x,h+.2,z,.72,.13,.72,teal,0,0,1.57);
  }
  part(post,0,1.97,2.47,.5,3.63,.5,copper);
  animate(t=>({y:3.8,rz:-.23*t}));
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a);
    if(i%3===0)part(box,1.7*c,1.7*s,0,3.52,.21,1.1,hide,0,0,a);
    part(box,3.42*c,3.42*s,0,.29,.8,2.27,i%2?bark:hide,0,0,a);
    for(const side of [-1,1])part(box,3.32*c,3.32*s,side*1.15,.46,.91,.22,i%6?red:teal,0,0,a);
  }
  part(post,0,0,0,1.32,3.54,1.32,copper,1.57);
  animate(null);
  for(let i=0;i<6;i++){
    const x=-4.25+i*.82,z=-2.76;
    part(stone,x,ground(x,z)+.23,z,1.42,1.07,1.07,0x73533a,0,i);
  }
}
landmarks.push({x:680,z:2685,r:12,build:treadwheel});

// The iron hoops and open vanes channel rain into the Cloud Thief's cisterns.
function catchers({part,box,post,cone,ground}){
  for(const [x,z,h] of [[-3,-1,5.4],[2,1,7.2],[1,-4,4.6]]){
    const y=ground(x,z),w=h*.44;
    part(post,x,y+1.24,z,w,2.62,w,hide);
    for(const a of [.24,1.28,2.47])part(post,x,y+a,z,w+.09,.17,w+.09,bark);
    part(post,x,y+h*.52,z,.49,h,.49,copper);
    part(cone,x,y+h-.8,z,w*1.84,2,w*1.84,teal,Math.PI);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      part(box,x+Math.sin(a)*w*.91,y+h+.2,z+Math.cos(a)*w*.91,w*.75,.19,.17,copper,0,a);
    }
  }
}
landmarks.push({x:527,z:576,r:9,build:catchers});

// Smaller wind instruments mark the way to the mesa and the mines.
function chimes({part,box,post,gem,ground,animate}){
  for(const s of [-1,1]){
    const h=ground(s*1.5,0);
    part(post,s*1.5,h/2+2.3,0,.28,5.1-h,.28,bark);
    part(gem,s*1.5,5.05,0,.73,1.62,.73,red);
  }
  part(box,0,4.35,0,4.78,.32,.43,teal);
  for(let i=-2;i<=2;i++){
    const l=2.55-Math.abs(i)*.46;
    animate(t=>({x:i*.51,y:4.28,rx:.23*Math.sin(2.85*t+i*.71)}));
    part(post,0,-l/2,0,.21,l,.21,copper);
    part(gem,0,-l,0,.35,.78,.35,bone);
    animate(null);
  }
}
for(const [x,z] of [[157,1519],[287,911],[325,1149],[602,1916],[519,1781]])
  landmarks.push({x,z,r:4,build:chimes});

// Remnants of the hard red bed that roofs the mesas. Each wind gap has
// a different arrangement of high tables, narrow necks and broken stumps.
function tables(x,z,columns){
  landmarks.push({x,z,r:15,build({part,post,stone,ground}){
    for(const [u,v,h,w,lean] of columns){
      const base=ground(u,v),angle=.37*u;
      function bed(y,depth,width,color,shift=0){
        part(post,u+lean*y+shift,base+y*h,v,w*width,h*depth,w*width*.83,
          color,0,angle+y*.38);
      }
      bed(.09,.34,1.31,0xa56241);
      bed(.32,.31,.97,0xbb724c);
      bed(.49,.069,.92,0xe1a470);
      bed(.6,.17,.76,0xb76345);
      bed(.75,.18,.62,0x96503b);
      bed(.85,.09,.94,0x774038);
      bed(.936,.109,1.39,0xb96140,.08*lean);
      bed(.999,.045,1.29,0xebaf77,.13*lean);
      for(let i=0;i<4;i++){
        const a=angle+i*1.68,b=u+.68*w*Math.cos(a),c=v+.53*w*Math.sin(a);
        part(stone,b,ground(b,c)+w*.073,c,w*.53,w*.39,w*.61,0xa7674f,.15,a);
      }
    }
  }});
}
tables(207,1503,[[-7,2,8,4,-.7],[0,-1,18,6,1.6],[7,4,12,4.4,1.3]]);
tables(71,898,[[0,0,23,8,-1.5],[7,-5,6,3.8,.25]]);
tables(350,1995,[[-4,-4,12,5,-.9],[3,2,14,5.5,.72],[6,8,4,3.5,.1]]);
tables(698,2519,[[-4,4,5,5,-.38],[2,-1,15,6.6,1.2]]);
tables(477,2032,[[-6,3,15,5,-1],[1,1,19,5.4,-.6],[6,-5,22,6.6,-1]]);
tables(400,1196,[[-2,-2,26,8,1.6],[4,6,10,4.6,.9]]);
tables(779,1653,[[-5,4,9,4,.7],[0,-2,16,5,-1.45],[7,-1,7,3,.4]]);

// Open-sided winter yards. Rail endpoints follow the grade of the paddock.
function yard(x,z,stock){
  landmarks.push({x,z,r:13,build(ctx){
    const {part,post,box,cone,ground}=ctx;
    let last;
    for(const [u,v] of [[-8,3],[-8,-1],[-8,-5],[-4,-5],[0,-5],[4,-5],[8,-5],[8,-1]]){
      const y=ground(u,v);
      part(post,u,y+.96,v,.38,2.35,.38,bark);
      part(post,u,y+1.94,v,.41,.24,.41,teal);
      if(last){
        const [a,b,h]=last;
        for(const t of [.65,1.49])
          part(box,(u+a)/2,(y+h)/2+t,(v+b)/2,Math.hypot(4,y-h),.22,.19,hide,
            0,Math.atan2(b-v,u-a),Math.atan2(y-h,4));
      }
      last=[u,v,y];
    }
    for(const [u,v,k] of [[5,3,1.1],[7,5,.68],[4,6,.55]]){
      const y=ground(u,v);
      part(post,u,y+k,v,2.93*k,2.35*k,2.93*k,0xc79237);
      part(post,u,y+1.32*k,v,3*k,.17,3*k,bark);
      part(cone,u,y+3.17*k,v,3.82*k,2.64*k,3.82*k,0xecc35f);
      part(post,u,y+4.31*k,v,.16,1.48*k,.16,bark);
    }
    if(stock)G.startFauna?.find(f=>f.zone==='n_6')?.build(ctx);
  }});
}
yard(155,1486,true);
yard(472,1958,false);
yard(697,1652,true);
(G.startingZones??={}).n_6={bends,height,landmarks,palette,views};
}
