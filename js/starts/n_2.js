// Snowmoor. Four branches of the buried steam main meet at Cairnhollow.
// All positions are surveyed in atlas metres, including the approach to the works.
{
const G=globalThis.WI;
const bends={
  // The two approaches to Ironhall fork around the shoulders of the caldera.
  '7-13': [[80,0],[117,36],[162,116],[215,104],[245,37],[289,23],[336,81],[386,63],[415,0]],
  '7-299': [[29,0],[33,-7],[38,-7],[42,0]],
  '13-299': [[44,0],[71,43],[101,97],[162,67],[188,13],[253,21],[266,82],[314,104],[357,57],[412,0]],
  // Two staggered switchbacks wind above the head of Cold Breeze Vale.
  '8-9': [[42,0],[93,-48],[122,-43],[161,-8],[148,49],[179,84],[242,93],[277,57],[251,12],[291,-21],[343,-50],[372,-21],[405,0]],
  '8-13': [[63,0],[119,-64],[180,-48],[210,29],[181,84],[237,126],[305,88],[313,15],[361,-46],[413,-36],[460,32],[512,0]],
  '9-11': [[55,0],[90,47],[176,82],[206,52],[217,-15],[297,-114],[361,-83],[387,-16],[465,70],[511,31],[532,-48],[595,-57],[643,-19],[620,62],[692,93],[731,42],[749,-7],[799,0]],
  '9-12': [[63,0],[94,-47],[114,-99],[201,-78],[209,-20],[293,78],[353,112],[395,80],[392,7],[462,-58],[507,-101],[565,0]],
  '10-13': [[59,0],[92,51],[147,69],[198,33],[172,-21],[234,-72],[292,-52],[326,25],[411,86],[453,59],[469,5],[510,-40],[558,-19],[616,0]],
  '12-308': [[29,0],[42,19],[56,17],[71,-8],[88,0]]
};
const palette={grass:0xe0eff6,rock:0x657c9b,leaves:0x56858d};
const smooth=(a,b,x)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};

// Glaciers cut the same saddle from opposite sides. A long spur and a steep
// cirque wall meet at each horn. The detached smaller summits point down-ice.
// Bucket by 128 m squares so each terrain sample visits only nearby ridges.
const ranges=new Map();
function ridge(x,z,w,h,angle,length=0){
  const c=Math.cos(angle),s=Math.sin(angle),r=length?length+w:w*1.65;
  const peak={x,z,w,h,c,s,length};
  for(let i=Math.floor((x-r)/128);i<=Math.floor((x+r)/128);i++)
    for(let j=Math.floor((z-r)/128);j<=Math.floor((z+r)/128);j++){
      const key=i*4096+j;
      if(!ranges.has(key))ranges.set(key,[]);
      ranges.get(key).push(peak);
    }
}
for(const [x,z,w,h,a] of [
  // The twin anvils above the Coldcomb landing frame a blue ice cascade.
  [-483,5687,43,53,.48],[-444,5673,34,43,-.32],[-511,5718,27,28,.83],
  [-421,5698,21,26,-.63],[-530,5622,148,79,.24],[-366,5819,103,42,2.3],
  // West fork. The trail crosses a high bench above a glacial kettle.
  [-396,5596,41,37,2.9],[-350,5509,78,63,.52],[-313,5649,60,52,1.27],
  [-217,5458,54,45,-.5],[-142,5328,115,69,.55],[-38,5202,64,42,1.5],
  [63,5226,50,41,-.5],[11,5016,54,37,.2],[83,4997,86,59,-.14],
  // Cairnhollow. Split Teeth rise inside the upper switchback.
  [276,5067,54,55,.17],[302,5097,29,30,1.23],[368,4971,115,85,1.7],
  [393,5086,53,41,-.86],[476,5050,60,51,-.3],[467,5196,91,40,1.3],
  [171,5178,81,44,.61],[639,5069,59,59,-.7],[702,4986,69,65,.38],
  [795,5162,105,74,-.2],[835,4974,49,42,.21],[882,4786,27,23,.71],
  // Gnomeworks sits below three split slabs of the old ice shelf.
  [-81,4972,54,44,-.75],[-216,4869,82,65,.85],[-224,4959,105,48,2.4],
  [-348,4786,67,53,2.9],[-480,4651,51,39,1.5],[-403,4644,45,49,.62],
  // Ironhall: caldera crown with two gates facing the quarry.
  [823,4544,50,52,.29],[901,4546,53,57,-.57],[842,4601,90,71,2.38],
  [878,4363,74,50,.82],[739,4339,99,67,.48],[692,4513,134,61,.86],
  [1039,4641,69,48,-.38],[1044,4813,87,58,1.2],
  // Quarry spurs. Leave a notch for the descent to Highdam Loch.
  [1120,5022,68,59,.74],[1265,5065,58,44,2.4],[1331,5110,38,34,.55],
  [1281,5258,95,54,-.4],[1473,5206,74,67,.35],[1526,5237,38,31,1.4],
  [1422,5390,126,66,2.2]
])ridge(x,z,w,h,a);

// The retreating ice left a blunt head and a long curved tail on each
// drumlin. Negative heights cut kettles between the ridges. Length points
// down the local ice flow, across the switchbacks in the upper valley.
for(const [x,z,w,h,a,length] of [
  // A broken terminal moraine at the Coldcomb landing, open to the icefall.
  [-478,5726,13,6.5,1.19,35],[-434,5720,12,7,1.57,28],
  [-465,5768,14,6.3,2.89,42],[-488,5763,14,-4,.5,29],
  [-443,5674,24,11,1.83,54],[-389,5590,27,10,1.41,82],
  [-307,5528,37,13,2.11,89],[-261,5416,22,12,1.94,61],
  [-302,5451,18,8.6,1.72,53],[-178,5370,31,-6,1.9,69],
  [-100,5336,24,12,1.86,70],[-54,5151,23,11,2.1,62],
  // Gnomeworks. Narrow snow backs converge below the shelf.
  [-511,4700,17,9,.79,52],[-498,4736,15,7.3,.53,38],
  [-403,4719,24,12,.63,59],[-385,4801,29,10,.57,76],
  [-280,4847,38,-6,.35,89],[-208,4757,21,11,.66,66],
  [-176,4803,19,9,.58,56],[-125,4952,28,15,.92,85],
  // The western rim of Cairnhollow, then the high pass to Ironhall.
  [19,5097,23,10,1.92,51],[83,5058,19,9,2.28,62],
  [191,5086,21,9,2.17,53],[252,5079,29,12,2.01,76],
  [364,5140,30,-5,2.36,69],[459,5149,20,10,2.43,65],
  [532,5097,21,10,1.92,62],[592,4977,29,13,2.28,88],
  [666,5084,25,11,2.13,73],[726,5127,27,15,2.33,68],
  [803,5013,33,-6,2.57,97],[826,4912,28,12,2.69,82],
  // Twin lines down the walls of the Ironhall caldera.
  [738,4586,25,11,1.25,86],[838,4693,23,9,1.1,76],
  [890,4718,36,16,1.43,109],[914,4823,20,8,1.23,52],
  [957,4653,26,12,1.41,67],[997,4703,24,11,1.28,76],
  [1044,4735,29,13,1.66,77],[1004,4857,29,11,1.37,78],
  // Quarry trough and the low approach to Highdam.
  [1092,4936,23,11,.5,68],[1191,5011,30,14,.72,80],
  [1242,5173,30,-6,.77,87],[1307,5130,25,12,.42,77],
  [1337,5162,22,10,.76,78],[1412,5211,31,12,.39,64],
  [1418,5290,22,10,.34,58],[1544,5282,35,15,.08,99],
  [1678,5204,38,15,-.25,111],[1812,5206,32,13,-.36,87]
])ridge(x,z,w,h,a,length);

function height(x,z,trail,d){
  // The long approach rises gently, then levels on the moraine.
  const swell=14+3*Math.cos((x+z*.54)/92)+2*Math.sin((z-x*.37)/63);
  // Ease down the long uninhabited eastern pass before the Highdam border.
  const bench=swell*smooth(32,235,d)*(1-.37*smooth(1500,1930,x));
  let cliff=0,moraine=0;
  const peaks=ranges.get(Math.floor(x/128)*4096+Math.floor(z/128));
  if(peaks)for(const p of peaks){
    const dx=x-p.x,dz=z-p.z;
    const u=(dx*p.c+dz*p.s)/p.w,v=(dz*p.c-dx*p.s)/p.w;
    if(p.length){
      const t=u*p.w/p.length;
      if(t<-.62||t>1)continue;
      const lateral=(v-.47*t*t)/(1-.34*t);
      const cover=1-lateral*lateral-t*t*(t<0?2.61:1);
      if(cover>0)moraine+=p.h*cover*cover;
      continue;
    }
    const face=Math.max(Math.abs(u+.22*v)+.31*Math.abs(v),.61*v-.36*u,-1.52*v+.2*u);
    if(face>=1)continue;
    const spine=1-face;
    const shoulder=.68-Math.abs(u-.32+v*.33)*1.71-Math.abs(v-.44)*.68;
    const spur=.57-Math.abs(u+.43-v*.13)*1.95-Math.abs(v-.15)*.74;
    cliff=Math.max(cliff,p.h*Math.max(spine,shoulder,spur));
  }
  // Cross the folds on their broad lower slopes. Shorter snow banks curl
  // along the flanks of the ridges and collect on their sheltered sides.
  const along=z-.43*x,across=x+.43*z+13*Math.sin(along/55);
  const rise=2.8+2.35*Math.cos(across/31)*Math.sin(along/41);
  const shelf=Math.cos(across/12+1.8*Math.sin(along/36));
  const snow=2.5+3.7*shelf*Math.cos(along/24)+1.4*Math.sin(across/7+along/14);
  const pass=1-smooth(1760,1910,x);
  let y=bench+rise*smooth(32,132,d)*pass+
    (snow*smooth(14,45,d)+moraine)*smooth(1.9,17,trail)+
    cliff*smooth(15,40,d)*smooth(4,18,trail);
  // Stone terraces beneath the steam main, the pass beacon and the hoist.
  if(Math.abs(x-923)<11)y=15+(y-15)*smooth(4,11,Math.hypot(x-923,z-4831));
  if(Math.abs(x-221)<6)y=14.5+(y-14.5)*smooth(2,6,Math.hypot(x-221,z-5077));
  if(Math.abs(x-1165)<10)y=21+(y-21)*smooth(4,10,Math.hypot(x-1165,z-4968));
  return y;
}

const frost=0xe2f6ff,ice=0x75cbec,blue=0x4088ab,brass=0xd49751,steel=0x34404e,
  slate=0x616979,roof=0x91423a,coal=0x29232c,fire=0xff922a,light=0xffdd83;
const landmarks=[];
function place(x,z,r,build,painted=false){landmarks.push({x,z,r,build,painted})}

// Faceted blue seracs catch in the chute between the two summits.
function glacier({part,stone,gem,ground}){
  for(let i=-5;i<=5;i++){
    const x=i*1.43,z=1.7*Math.sin(i*4),y=ground(x,z);
    const h=10+3*Math.sin(7*i)+1.5*Math.cos(4*i);
    part(gem,x,y+h*.22,z,4,h*1.6,6,i%2?ice:blue,.08,.16*i,i*.037);
    part(stone,x,y+h*.59,z-.5,3.6,2.7,4,frost,0,i);
    for(let j=1;j<=3;j++){
      const v=z+j*1.9,u=x+.49*Math.cos(i+j);
      part(gem,u,ground(u,v)+1,v,2.7,h/(j+.6),3.1,j===1?ice:0xbcecff,.32,j,i*.05);
    }
  }
}
place(-462,5694,11,glacier);
place(1493,5232,11,glacier);
place(-449,4667,10,glacier);

// A ribbon of broken blue ice reaches below the player's horizon.
// Sink each ledge separately into the steep lip of the cirque.
place(-459,5710,10,({part,stone,gem,ground})=>{
  for(let i=-4;i<=5;i++){
    const z=i*2,x=1.3*Math.sin(i*.55);
    const w=7.9-.48*i,y=ground(x,z);
    part(stone,x,y-.58,z,w,3.8,5.6,i%2?ice:blue,.43);
    for(const s of [-1,1]){
      const u=x+s*w*.41,v=z+.5*Math.cos(3*i+s);
      const h=ground(u,v);
      part(stone,u,h+.14,v,2.92,2.33,3.19,frost,.28,i+s);
      part(gem,u-s*.52,h+.6,v,1.38,3.92-.25*i,1.74,ice,.48,.2,s*.31);
    }
  }
});

// Pressure vessels along Marda's steam pipe. Two staggered plumes drift
// downwind while the fire shows through the iron ribs of the stove.
function vent({part,glow,box,post,stone,cone,ground,animate}){
  part(post,0,.15,0,3.9,1.35,3.9,slate);
  part(post,0,2.06,0,2.85,2.96,2.85,steel);
  glow(post,0,1.68,0,2.94,1.03,2.94,fire);
  for(let i=0;i<14;i++){
    const a=i*Math.PI/7;
    part(box,1.46*Math.sin(a),1.67,1.46*Math.cos(a),.34,1.43,.24,coal,0,a);
  }
  for(const y of [.93,2.32,3.55])part(post,0,y,0,3.25,.24,3.25,brass);
  part(cone,0,4.37,0,3.45,1.69,3.45,roof);
  part(post,0,5.41,0,1.09,2.33,1.09,steel);
  part(post,0,6.56,0,1.37,.21,1.37,brass);
  for(const s of [-1,1]){
    part(post,2.14*s,2.93,0,.66,1.85,.66,brass,0,0,Math.PI/2);
    part(stone,3*s,2.89,0,.88,.88,.88,brass);
    part(post,3*s,1.34,0,.68,3.32,.68,brass);
    for(const y of [.45,2.34])part(post,3*s,y,0,.88,.19,.88,steel);
    part(stone,3*s,ground(3*s,0)+.12,0,1.9,.87,1.62,frost);
  }
  for(let i=0;i<3;i++){
    animate(t=>({x:.23*i*i+.32*Math.sin(t*.9+i),y:7.25+i*1.27+.33*Math.sin(t*1.7+i),z:.24*i,ry:t*.58}));
    part(stone,0,0,0,1.2,1.24,1.34,0xc6d7dd);
  }
  animate(null);
}
place(-469,5729,5,vent);
place(474,5130,5,vent);
place(54,5062,5,vent);
place(923,4831,5,vent);

// Ironhall's fire beacons are fed from the main through octagonal stone plinths.
function beacon({part,glow,post,box,gem,cone,animate}){
  part(post,0,1,0,3.2,3.6,3.2,slate);
  part(post,0,4.1,0,1.75,4.7,1.75,steel);
  for(const y of [2.7,6.3])part(post,0,y,0,3.4,.4,3.4,brass);
  for(let i=0;i<8;i++){
    const a=Math.PI*i/4;
    part(box,Math.sin(a),4.43,Math.cos(a),.48,3.34,.31,roof,0,a);
    part(gem,Math.sin(a)*1.2,4.64,Math.cos(a)*1.2,.52,1.62,.34,brass,0,a);
    part(post,Math.sin(a)*1.5,7,Math.cos(a)*1.5,.24,1.5,.24,steel);
  }
  animate(t=>({ry:t*.69,y:.12*Math.sin(t*8)}));
  glow(cone,0,7.74,0,2.8,3.2,2.8,fire,.06);
  glow(gem,.8,7.25,.5,1.12,2.52,1.3,light,-.13);
  animate(null);
}
place(801,4482,4,beacon);
place(820,4479,4,beacon);
place(221,5077,4,beacon);
place(-443,5743,4,beacon);
place(-457,4724,4,beacon);

// An open drop forge. The crank raises the hammer through most of the
// cycle and releases it over a billet. Stop just above the anvil face.
function forge({part,glow,box,post,stone,gem,ground,animate}){
  part(box,0,-.39,0,8.3,1.14,6.4,slate);
  part(box,0,.19,0,8.1,.26,6.2,steel);
  for(const side of [-1,1]){
    for(const z of [-2.6,2.6]){
      const x=3.51*side;
      part(box,x,2.82,z,.52,5.58,.52,coal);
      for(const y of [.6,4.31,5.09])part(box,x,y,z,.71,.31,.71,brass);
      glow(post,x,3.71,z,.72,.8,.72,light);
      part(box,x-.59*side,4.37,z,.31,2.1,.36,steel,0,0,side*.77);
    }
    part(box,1.98*side,6.2,0,4.6,.34,7.2,roof,0,0,-side*.47);
    part(box,2.03*side,6.39,0,4.67,.21,7.09,frost,0,0,-side*.47);
    part(box,4*side,5.16,0,.22,.36,7.3,brass);
    for(const z of [-3.53,3.53])part(box,1.98*side,6.18,z,4.59,.48,.2,brass,0,0,-side*.47);
  }
  // A raised flue, a hot billet and a stacked tray of spare ingots.
  part(post,2.09,6.91,-1.17,1,4.45,1,steel);
  for(const y of [7.12,8.86])part(post,2.09,y,-1.17,1.27,.25,1.27,brass);
  part(box,0,5,0,7.46,.7,.9,steel);
  part(post,0,4.62,0,1.6,1.64,1.6,brass);
  part(post,0,.78,0,2.06,1,2.06,coal);
  part(box,0,1.38,0,2.69,.36,1.29,slate);
  glow(box,0,1.68,0,1.12,.24,1,fire);
  for(let i=0;i<5;i++)part(box,-2.22+(i%2)*.53,.5+Math.floor(i/2)*.36,1.57,.5,.36,1.24,brass);
  animate(t=>{
    const phase=t*.44%1;
    return {y:1.8+1.15*smooth(.14,.83,phase)*(1-smooth(.85,.98,phase))};
  });
  part(box,0,.51,0,1.49,1.02,1.26,steel);
  part(box,0,.28,0,1.53,.18,1.3,brass);
  part(post,0,1.99,0,.96,2.09,.96,slate);
  animate(null);
}
place(491,5107,7,forge);
place(-454,4698,7,forge);

// The suspended ore bucket has a moving cable, balanced by a counterweight
// on the other side. The winch rotates on the same rhythm at the headframe.
function hoist({part,glow,box,post,stone,ground,animate,sweep}){
  for(const s of [-1,1]){
    for(const q of [-1,1]){
      const x=2*s,z=2*q;
      part(box,x,.35,z,1.47,2,1.47,slate);
      part(box,x,5,z,.56,9.89,.56,coal);
      for(const y of [1.5,5.8,9.46])part(box,x,y,z,.77,.36,.77,brass);
      glow(post,x,8.54,z,.8,.89,.8,light);
    }
    part(box,2*s,3.58,0,.43,5.71,.41,steel,s*.78);
    part(box,2*s,7.61,0,.43,5.71,.41,steel,-s*.78);
    part(box,s*2,5.79,0,.58,.36,4.82,brass);
    part(box,0,9.58,s*2,5.34,.53,.56,steel);
  }
  part(box,0,9.91,0,5.32,.32,5.15,roof);
  part(box,0,10.1,0,5.37,.23,5.21,frost);
  // Cast ram bearings straddle the drum. The brass bosses stay fixed
  // while the cable and the spokes turn between the two cheeks.
  for(const side of [-1,1]){
    const z=side*1.58;
    part(post,0,11.41,side*.99,.81,1.33,.81,steel,Math.PI/2,0,0,'brass');
    part(stone,0,11.46,z,2.47,2.98,1.34,brass,0,0,0,'brass');
    part(stone,0,11.04,z+side*.59,1.15,1.83,1.02,steel);
    part(stone,0,10.57,z+side*.99,.99,.62,.55,brass,0,0,0,'brass');
    part(stone,0,12.7,z,2.12,.64,1.41,frost);
    for(const s of [-1,1]){
      const curl=[[.62,12.17,0],[1.79,12.62,.09],[2.37,11.62,.28],
        [1.89,10.78,.39],[1.28,11.03,.49],[1.56,11.55,.54]];
      sweep(curl.map(([x,y,d])=>[s*x,y,z+side*d]),[.55,.48,.39,.31,.18,.015],brass,'brass',15,7);
      part(stone,s*1.63,12.99,z,1.39,.37,1.05,frost,0,0,-s*.15);
      glow(box,s*.55,11.85,z+side*.62,.61,.17,.25,light,0,0,s*.31);
      part(post,s*.49,11.72,z+side*.44,.23,.92,.23,brass,0,0,-s*.33,'brass');
    }
  }
  const rock=t=>Math.sin(t*.53);
  animate(t=>({y:11.41,rz:-1.61*rock(t)}));
  part(post,0,0,0,2.7,.78,2.7,steel,Math.PI/2);
  for(const s of [-1,1])for(let i=0;i<3;i++)
    part(box,0,0,s*.45,.21,2.67,.15,brass,0,0,i*Math.PI/3);
  animate(null);
  // Overlapping rope segments slide behind the high drum as the skip rises.
  for(const s of [-1,1]){
    animate(t=>({y:4.56+s*2.24*rock(t)}));
    const x=s*1.17;
    part(box,x,2.94,0,.1,4.75,.1,steel);
    if(s<0){
      part(box,x,0,0,.89,2.12,1.11,slate);
      for(const y of [-.82,.82])part(box,x,y,0,.97,.16,1.19,brass);
    }else{
      part(post,x,0,0,1.98,1.75,1.98,steel);
      for(const y of [-.61,.61])part(post,x,y,0,2.08,.18,2.08,brass);
      for(let i=0;i<6;i++)part(stone,x+.47*Math.sin(i),.86,.52*Math.cos(i),.68,.79,.75,i%2?slate:ice,.17,i);
    }
  }
  animate(null);
  for(const s of [-1,1])part(box,s*1.17,9.26,0,.11,4.49,.11,steel);
}
place(1445,5270,7,hoist,true);
place(1165,4968,7,hoist,true);

const views=[
  ['Coldcomb icefall',-457.2,5746.09,0,.34],
  ['The steam main',-459,5739,-.64,.29],
  ['Split Teeth',334,5093,-.95,.29],
  ['Ironhall beacons',808,4513,.11,.34],
  ['Glacier road',-322,5588,-.49,.29],
  ['Gnomeworks',-417,4731,-.67,.34],
  ['Goldbeard Quarry',1447,5288,-.08,.34],
  ['Cairnhollow forge',486,5121,.31,.34],
  ['The ore line',1162,4945,3,.27]
];
(G.startingZones??={}).n_2={bends,height,landmarks,palette,views};
}
