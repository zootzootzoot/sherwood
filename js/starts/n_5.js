// Dustmarch. Drywash cuts through the northern basalt table. Beds of red
// sandstone end in a line of tusks above the Proving Valley. East of the
// last outcrop, wind scours the sand into long crests facing the strand.
{
const G=globalThis.WI;
const bends={
  '29-32': [[90,0],[108,49],[184,88],[229,57],[214,-16],[256,-60],[325,-86],[404,-68],[477,43],[564,77],[600,21],[602,0]],
  '29-298': [[70,0],[92,-32],[110,-32],[132,0]],
  '30-31': [[45,0],[49,-38],[111,-46],[140,14],[113,42],[130,73],[198,82],[214,7],[271,-27],[297,0]],
  '30-32': [[46,0],[93,54],[167,61],[218,-8],[195,-51],[197,-79],[276,-103],[328,-45],[341,41],[398,57],[475,12],[489,-19],[537,0]],
  '30-33': [[58,0],[127,-67],[181,-46],[201,32],[258,89],[344,97],[406,36],[412,-74],[528,-94],[587,-69],[662,36],[732,65],[790,29],[794,-8],[845,-26],[904,-6],[979,0]],
  '30-35': [[65,0],[98,-67],[193,-69],[232,-48],[245,9],[222,65],[305,100],[369,87],[390,34],[479,-53],[551,-102],[609,-81],[640,0]],
  '31-34': [[42,0],[67,57],[133,54],[173,-32],[252,-94],[344,-82],[331,24],[390,97],[471,75],[504,16],[497,-22],[538,-66],[589,-55],[607,0],[641,0]],
  '32-35': [[62,0],[95,44],[148,60],[217,26],[240,-34],[215,-71],[306,-105],[389,-53],[421,26],[461,51],[485,35],[537,0]],
  '33-34': [[39,0],[85,-40],[138,-46],[187,0],[252,72],[359,83],[421,16],[436,-64],[514,-82],[548,-24],[592,-3],[657,73],[727,87],[793,32],[831,12],[864,0]]
};

const ease=(a,b,x)=>{
  const v=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return v*v*(3-2*v);
};
// Crown, apron widths and the strike of each sandstone bed. Index relief
// by outcrop so a sample in open sand never has to walk the full table.
const strata=new Map();
function outcrop(x,z,w,d,h,angle){
  const span=w+d,bed={x,z,w,d,h,c:Math.cos(angle),s:Math.sin(angle)};
  for(let i=Math.floor((x-span)/96);i<=Math.floor((x+span)/96);i++)
    for(let j=Math.floor((z-span)/96);j<=Math.floor((z+span)/96);j++){
      const k=i*1024+j;
      if(!strata.has(k))strata.set(k,[]);
      strata.get(k).push(bed);
    }
}
for(const bed of [
  // The split south wall is the first thing visible from the hunt.
  [3868,486,33,75,35,.11],[3876,505,19,21,46,-.2],[3849,437,70,40,31,-.06],
  [3931,511,22,25,28,.38],[3954,495,43,23,36,-.48],[3893,437,28,38,55,.36],
  [3916,431,25,32,38,.36],[3811,525,41,76,23,.1],[4039,566,83,32,18,-.18],
  [3962,302,89,61,32,.53],[4026,352,30,40,41,.51],[3809,252,37,103,38,.33],
  [3925,157,109,34,26,-.45],[3981,114,35,66,47,-.43],[4090,130,46,131,37,.21],
  [3911,13,29,110,33,-.33],[4027,-36,74,55,22,-.74],[4080,-17,35,57,32,-.74],
  // Shark fins around Quillmane and the inn.
  [3974,-176,65,33,24,-.75],[4049,-232,26,57,36,-.33],[4059,-201,22,33,44,-.33],
  [4132,-218,29,56,25,-.5],[4206,-272,31,31,26,-.75],[4226,-300,17,22,31,-.75],
  [4307,-209,42,65,21,-.18],[4342,-324,38,49,30,-.11],
  // Drywash, the fluted palisades of Orchammer and the north chimney.
  [4272,-411,60,82,36,-.31],[4303,-443,21,50,53,-.36],[4195,-436,41,61,38,.19],
  [4405,-585,71,100,54,-.4],[4308,-563,73,46,24,.2],[4224,-701,96,44,28,-.42],
  [4296,-745,26,77,39,-.38],[4411,-824,43,63,32,-.44],[4389,-994,63,76,48,.24],
  [4312,-1024,63,127,42,-.38],[4191,-1132,43,127,51,-.41],[4168,-1192,95,38,31,.36],
  [4102,-1358,27,67,48,-.16],[4202,-1418,82,131,73,.49],[4000,-1372,44,94,47,-.23],
  [4140,-1588,89,43,50,-.75],[3980,-1624,32,71,61,.23],[4057,-1710,71,35,45,.22],
  // Rumbling Ridge breaks into three parallel shelves above the wash.
  [4051,-846,47,105,34,-.3],[4058,-669,79,34,24,-.27],[3947,-673,87,45,31,.2],
  [3971,-525,98,53,27,.13],[3813,-539,70,41,33,.28],[3841,-703,36,66,38,-.18],
  [3874,-704,33,76,24,-.18],[3747,-857,75,56,38,-.49],[3704,-684,41,84,32,-.12],
  // Sandstone islands poking through the erg.
  [4461,-152,52,85,27,.32],[4406,-53,41,57,21,.23],[4524,-12,72,31,29,.2],
  [4589,159,37,84,31,.34],[4662,312,47,59,17,.23],[4732,326,32,49,26,.56],
  [4653,534,64,32,19,.14],[4554,600,98,29,22,.44],[4428,637,57,31,21,.15],
  [4319,551,39,44,32,.34],[4216,482,24,61,26,-.63],[4138,567,42,53,21,.37]
])outcrop(...bed);

function height(x,z,trail,d){
  const u=x-4190;
  const floor=6.4+2.8*Math.cos(.016*u+.004*z)+1.8*Math.sin(.018*z-.004*u);
  // Give the road south of Orchammer room to rise beyond its broad gate.
  const rise=ease(24,123+35*ease(1190,1320,-z),d);
  // A crosswind curls the long ridges into crescents. The caravan road
  // climbs their backs, drops off the short lee slope and crosses the wash.
  const along=.028*z-.016*u;
  const wind=u+.51*z+13*Math.sin(along)+3.2*Math.sin(2*along+.013*u);
  const phase=.083*wind;
  const crest=.5+.5*Math.sin(phase-.32*Math.sin(phase));
  // Keep the water seller's turnout level under the cart and its jars.
  const turnout=Math.abs(x-4138)<7&&Math.abs(z+788)<7?
    ease(3,7,Math.hypot(x-4138,z+788)):1;
  let road=rise*floor+2.85*(crest-.45)*ease(22,75,d)*(1-.84*ease(1170,1360,-z))*turnout;
  // The wind funnels through the fossil tusks, piling sand just beyond
  // the gate and leaving a shallow trough around the next turn.
  if(z>454&&z<548&&Math.abs(x-3903)<56){
    const gap=1-ease(13,56,Math.abs(x-3903));
    const dune=z-502-.34*(x-3903);
    road+=gap*2.9*(1-ease(0,25,Math.abs(dune)));
  }
  if(trail<=2)return road;
  const beds=strata.get(Math.floor(x/96)*1024+Math.floor(z/96));
  let mesa=0;
  if(beds)for(const b of beds){
    const dx=x-b.x,dz=z-b.z;
    const a=(dx*b.c+dz*b.s)/b.w,v=(dz*b.c-dx*b.s)/b.d;
    const r=Math.max(Math.abs(a),Math.abs(v),Math.abs(.79*a+.63*v),Math.abs(.56*a-.79*v));
    if(r>=1)continue;
    // Broken caprock, a pale bench halfway up, and the scree below.
    const t=r+.044*Math.sin(11*a+3*v)*(1-r);
    const wall=.19*(1-ease(.55,1,t))+.28*(1-ease(.54,.79,t))+
      .43*(1-ease(.26,.5,t))+.1*(1-ease(.16,.24,t));
    mesa=Math.max(mesa,b.h*wall*(1-.08*a-.06*v));
  }
  // Smaller transverse sand waves climb the windward faces. The broken
  // tips and fine ripples survive between the broad drifts in the washes.
  const bank=ease(2,17,trail);
  const drift=(4.1+4.4*ease(60,365,u+z*.22))*crest*crest;
  const ripple=.318*wind+2.2*Math.sin(along*1.63+.51*phase);
  const rib=.5+.5*Math.sin(ripple-.45*Math.sin(ripple));
  const sand=drift+(1.12+.72*crest)*rib+.24*Math.sin(.81*wind+.7*Math.cos(ripple));
  const apron=ease(14,29,d)*ease(13,35,Math.hypot(x-4396,z+901));
  return road+apron*(ease(5,18,trail)*mesa+bank*sand*turnout*(1-ease(0,11,mesa)));
}

const landmarks=[];
const ochre=0xc47645,clay=0x9d472d,oxblood=0x8c2420,ivory=0xffda98,
  wood=0x593025,iron=0x35303a,brass=0xe29b41,turquoise=0x239d99;
// Fossil tusks frame the old trail between Quillmane and the valley.
function ribs({part,glow,box,post,gem,stone,ground,animate,sweep}){
  for(const s of [-1,1]){
    const x=s*7,h=ground(x,0);
    part(stone,x,h+.5,0,5,4.2,4,clay,.15,.23);
    part(post,x,h+3.8,0,1.64,7.7,1.58,ivory,0,0,s*.07);
    part(post,x-s*.93,h+8.3,0,1.24,3.65,1.2,ivory,0,0,s*.46);
    part(gem,x-s*2.6,h+10.7,0,1.5,4.6,1.5,ivory,0,0,s*.73);
    for(const y of [2.8,3.23,6.3,6.8])part(post,x-s*.07*(y-4),h+y,0,1.85,.33,1.85,wood);
    part(box,x,h+4.84,.86,1.58,1.58,.24,oxblood,0,0,.785);
    part(box,x,h+4.84,1.03,.72,.72,.19,brass,0,0,.785);
    glow(box,x,h+4.84,1.14,.46,.46,.08,0xf39131,0,0,.785);
  }
  part(post,0,7.48,0,.46,14,.46,wood,0,0,1.57);
  // A sun-bleached longhorn skull hangs over the trail on two rawhide ties.
  part(stone,0,8.69,.26,2.83,2.53,1.46,ivory,0,0,0,'bone');
  part(stone,0,7.86,.83,1.3,2.38,.91,ivory,-.32,0,0,'bone');
  for(const s of [-1,1]){
    const horn=[[.83,9.09,.16],[2.47,9.45,0],[3.51,10.12,-.35],[3.84,11.57,.36]];
    sweep(horn.map(([x,y,z])=>[s*x,y,z]),[.55,.34,.23,.012],wood,'timber',11,7);
    part(post,s*1.66,9.27,.08,.98,.32,.98,brass,.08,0,-s*1.35,'brass');
    part(stone,s*.75,8.71,.84,.72,.86,.38,0x341e21,-.12,0,-s*.31);
    part(gem,s*.76,9.14,.89,1.52,.48,.58,ivory,0,0,s*.32,'bone');
    part(stone,s*.22,7.35,1.39,.23,.52,.21,wood,.1,0,s*.26);
    part(post,s*1.02,7.9,.24,.16,1.42,.16,oxblood,0,0,s*.32,'leather');
  }
  animate(t=>({rz:.028*Math.sin(t*2)}));
  for(let i=-4;i<=4;i++){
    const x=1.06*i,y=6.8+.06*Math.abs(i);
    part(box,x,y,0,.72,.72,.12,i%2?oxblood:turquoise,0,0,.785);
    part(post,x,7.23,0,.07,.51,.07,brass);
  }
  animate(null);
}
landmarks.push({x:3903,z:512,r:13,build:ribs,painted:true});

// The well, baskets, and kiln are visible clues for Three Knocks for Rain.
// The paired boards on the spindle turn as the bucket is hauled up.
landmarks.push({x:4267,z:-314,r:6,build({part,glow,box,post,gem,ground,animate}){
  for(let j=0;j<3;j++)for(let i=0;i<12;i++){
    const a=(i+j*.5)*Math.PI/6;
    part(box,1.66*Math.sin(a),.18+.4*j,1.66*Math.cos(a),.94,.38,.52,j===2?ochre:clay,0,a);
  }
  part(post,0,.57,0,3.14,.1,3.14,0x13505a);
  for(const s of [-1,1]){
    part(post,s*1.75,2.52,0,.34,5.34,.34,wood);
    for(const h of [1.3,1.6,4.1,4.46])part(post,s*1.75,h,0,.46,.17,.46,brass);
    part(gem,s*1.75,5.3,0,.78,1.65,.75,ivory);
    part(box,s*1.75,3.98,.21,.68,.68,.07,turquoise,0,0,.785);
    part(box,s*1.18,4.76,0,2.51,.13,4.76,oxblood,0,0,-.24*s);
    part(box,s*1.18,4.81,2.24,2.51,.16,.17,ivory,0,0,-.24*s);
  }
  part(post,0,3.43,0,.3,4.73,.3,wood,0,0,1.57);
  part(post,0,3.43,0,.59,1.35,.59,ochre,0,0,1.57);
  part(post,0,5.12,0,.19,5.1,.19,brass,1.57);
  // A copper pipe disappears into the slope on the Quillmane side.
  for(let i=0;i<6;i++){
    const x=-2.29-i;
    part(post,x,ground(x,0)+.1,0,.33,1.06,.33,ochre,0,0,1.57);
    part(post,x-.5,ground(x,0)+.1,0,.46,.16,.46,brass,0,0,1.57);
  }
  glow(gem,0,.69,.29,.27,.3,.27,0x46dcdf);
  const lift=t=>.5+.47*Math.sin(t*.59);
  animate(t=>({y:lift(t)}));
  part(post,0,1.16,.28,.77,.8,.77,wood);
  for(const y of [.94,1.49])part(post,0,y,.28,.85,.085,.85,iron);
  // Overlapping lengths keep the rope attached through the full lift.
  part(post,0,2,.28,.055,1.08,.055,ivory);
  animate(null);
  part(post,0,2.96,.28,.061,1.07,.061,ivory);
  animate(t=>{
    const a=lift(t)*3.5;
    return {rx:a,y:3.43*(1-Math.cos(a)),z:-3.43*Math.sin(a)};
  });
  part(box,2.29,3.43,0,.14,1.95,.23,iron);
  part(post,2.62,4.31,0,.16,.8,.16,wood,0,0,1.57);
  animate(null);
}});

// Basket makers shelter beneath a pair of hide sails. Their cargo is
// loaded into the sling at the strand, far across the dunes.
function baskets({part,glow,box,stone,gem,post,ground,animate,sweep},coast){
  for(const s of [-1,1])for(const v of [-1,1]){
    const h=ground(3*s,2*v),top=coast?4.8:3.5-.7*v;
    part(post,3*s,h+(top-h)/2,2*v,.25,top-h+.42,.25,wood);
    part(gem,3*s,top+.26,2*v,.53,.92,.53,ivory);
    for(const y of [top-.48,top-.28])part(post,3*s,y,2*v,.33,.135,.33,brass);
  }
  for(const s of [-1,1]){
    part(post,0,coast?4.76:3.5-.7*s,2*s,.22,6.7,.22,wood,0,0,1.57);
    if(coast){
      part(post,3*s,4.78,0,.26,4.8,.26,wood,1.57);
      part(box,3*s,2.46,0,.28,5.96,.25,wood,.73*s);
    }else{
      part(box,s*1.55,3.5,0,3.14,.14,4.85,s<0?oxblood:ochre,.34);
      part(post,3*s,3.47,0,.18,4.85,.18,wood,1.91);
    }
  }
  if(coast){
    animate(t=>({rz:.09*Math.sin(t*.89),x:4.7*Math.sin(.09*Math.sin(t*.89))}));
    for(const s of [-1,1])for(const v of [-1,1])
      part(post,1.08*s,3.06,1.38*v,.07,3.74,.07,ivory,.35*v);
    part(box,0,1.32,0,3.14,.28,1.8,wood);
  }
  for(let i=0;i<5;i++){
    const x=coast?(i<3?i-1:i-3.5):i*1.04-2.13,z=coast?(i<3?-.42:.42):Math.sin(i*3.8)*1.24,
      y=coast?1.46:ground(x,z);
    part(post,x,y+.33,z,.95,.72,.95,ochre,Math.PI,0,0,'wicker');
    for(const dy of [.12,.38,.68])part(post,x,y+dy,z,1.02,dy===.68?.11:.06,1.02,wood,0,0,0,'leather');
    for(const s of [-1,1]){
      const u=x+s*.42;
      sweep([[u,y+.57,z-.19],[u+s*.11,y+.95,z],[u,y+.57,z+.19]],
        [.042,.055,.042],ivory,'canvas',6,5);
    }
    part(stone,x,y+.83,z,.56,.83,.56,turquoise);
    glow(gem,x+.1,y+1,z+.22,.14,.18,.08,0x8cf8fc);
  }
  if(coast)animate(null);
}
landmarks.push({x:4022,z:-115,r:7,painted:true,build:p=>baskets(p,false)},
  {x:4816,z:566,r:6,painted:true,build:p=>baskets(p,true)});

// The kiln is a casing of dark masonry, lit through its open grate.
landmarks.push({x:3791,z:-776,r:7,build({part,glow,box,post,stone,cone,animate}){
  part(post,0,1.54,0,5.9,3.48,5.9,clay);
  part(stone,0,3.55,0,6.24,4.13,6.24,clay);
  part(post,0,6,0,2.47,4,2.47,iron);
  for(const y of [5.57,6.48,7.65])part(post,0,y,0,2.84,.35,2.84,ochre);
  for(const y of [.3,2.94])part(post,0,y,0,6.13,.4,6.13,iron);
  part(box,0,1.64,2.95,3.2,2.63,.48,wood);
  glow(box,0,1.65,3.21,2.72,2.18,.14,0xff570d);
  for(let i=-2;i<=2;i++)part(post,i*.55,1.66,3.28,.16,2.52,.16,iron);
  for(let j=0;j<2;j++){
    animate(t=>({y:Math.sin(4*t+j*2.2)*.17}));
    for(let i=j;i<6;i+=2)
      glow(cone,Math.cos(i*4)*.6,8.12,.61*Math.sin(i*4),.9,1.45+.45*Math.cos(i),.86,j?0xff8223:0xffcc5b);
  }
  animate(null);
}});

// On exposed cliff tops, detached columns break the long horizontal beds.
// Vary the caps and the spacing along the same wind direction as the dunes.
for(const [x,z,h] of [[3876,505,12],[3931,511,14],[3981,114,11],[4059,-201,13],
  [4342,-324,19],[4303,-443,14],[4202,-1418,21],[4746,332,10]]){
  landmarks.push({x,z,r:5,build({part,stone,post,ground}){
    for(const [u,v,f] of [[-3,-1.7,.54],[0,0,1],[2.82,1.4,.7]]){
      const foot=ground(u,v),top=foot+h*f,w=3.5+f;
      part(post,u,foot+h*f*.5-2,v,w,h*f+4,w*.84,clay,0,f);
      part(post,u,top-2.18,v,w+.14,.49,w*.93,ochre,0,f);
      part(stone,u+.17,top,v,w*1.34,2.39,w*1.22,0xb34f2e,.08,f);
    }
  }});
}
// Wind has eaten through the softer band beneath the capstones.
for(const [x,z,h,lean] of [[4133,-327,18,-1],[4127,-1247,26,1],
  [4057,-1280,12,-1],[4155,-462,21,1],[4162,-750,24,-1],[4170,-818,15,1]]){
  landmarks.push({x,z,r:11,build({part,stone,post,ground}){
    const w=4+h*.18;
    part(stone,0,.15*h,0,2*w,.81*h,1.56*w,clay,.04,h);
    part(post,.4*lean,.51*h,0,w,.56*h,w*.88,0xb75a35,0,.2,-.09*lean);
    part(post,.62*lean,.59*h,0,w*1.04,.049*h,w*.92,ochre,0,.2,-.065*lean);
    part(stone,lean,.813*h,0,w*.76,.45*h,w*.89,clay,0,.2,-.08*lean);
    part(stone,1.6*lean,h,0,w*1.72,.31*h,w*1.39,0xd98147,.07,.32,-.08*lean);
    part(stone,1.8*lean,h*1.09,0,w*1.29,.16*h,w*1.11,0xe9a05d,0,.25,-.08*lean);
    const u=-w*.85*lean,y=ground(u,2);
    part(stone,u,y+.17*h,2,.86*w,h*.55,w*.81,0xb35532,0,.3,-.13);
    part(stone,u+.57,y+.41*h,2,.64*w,h*.14,w*.74,ochre,0,.3,-.11);
  }});
}

// An eroded bridge on the bend north of the inn, with a walkable opening.
landmarks.push({x:4176,z:-572,r:25,build({part,stone,ground}){
  for(const s of [-1,1]){
    const x=s*16,z=x*.38,y=ground(x,z);
    part(stone,x,y+3,z,19,25,16,clay,.08,.2,-s*.12);
    part(stone,x+s*5,y+3,z,14,17+5*s,12,0xbc5a36,.09,.2,s*.21);
    part(stone,x,y+12,z,13,17,13,0xb65638,0,.1,s*.18);
  }
  for(let i=0;i<=10;i++){
    const a=Math.PI*i/10,x=16*Math.cos(a),y=11+13*Math.sin(a)+x*.11;
    part(stone,x,y,x*.38,10,7+Math.cos(i*2),10,0xb65638,.04,-.36,.55*Math.cos(a));
    part(stone,x,y+2.35,x*.38,9,4.7,9.8,ochre,.08,-.36,.55*Math.cos(a));
  }
  part(stone,13,21,4.6,10,14,10,0xbd6534,.13,.12,.22);
  part(stone,12,27,4,11,4,10,0xe09353,.04,-.36,.13);
}});

// A water seller stopped to unload. The striped canopy is open at both ends.
landmarks.push({x:4138,z:-788,r:6,build({part,box,post,stone,ground,animate}){
  part(box,0,1.07,0,2.42,.31,4.5,wood);
  for(const s of [-1,1]){
    part(box,s*1.11,1.49,0,.16,.66,4.5,ochre);
    part(box,s*.72,.64,3.5,.14,.16,3.6,wood,.26);
    for(const z of [-1.44,1.44]){
      part(post,s*1.1,2.03,z,.13,2.36,.13,wood);
      part(post,s*1.28,.73,z,1.56,.22,1.56,iron,0,0,Math.PI/2);
      part(post,s*1.35,.73,z,1.31,.19,1.31,ochre,0,0,Math.PI/2);
      part(post,s*1.46,.73,z,.52,.22,.52,brass,0,0,Math.PI/2);
    }
    for(let i=-3;i<=3;i++)
      part(box,s*.78,3.27,i*.7,1.75,.14,.71,i%2?turquoise:ivory,0,0,-s*.35);
  }
  for(const [x,z] of [[0,-1],[0,.42],[-1.35,2.85],[-2.36,2.46],[-2.34,3.5]]){
    const y=x===0?1.22:ground(x,z);
    part(stone,x,y+.55,z,1.07,1.33,1.07,oxblood);
    part(post,x,y+1.12,z,.45,.33,.45,ochre);
    part(post,x,y+1.26,z,.54,.12,.54,brass);
  }
  part(post,0,3,-1.44,.15,4,.15,wood);
  animate(t=>({x:.88,y:4.51,z:-1.44+.12*Math.sin(t*3),ry:.14*Math.sin(t*3)}));
  part(box,0,0,0,1.82,.64,.06,oxblood);
  part(box,.48,0,0,.18,.66,.07,brass);
  animate(null);
}});
const views=[
  ['Proving Valley',3898.1,541.32,.13,.34],
  ['The tusks',3900,527,.17,.28],
  ['Ulla’s well',4277,-304,-.78,.34],
  ['Quillmane Camp',4009,-110,1.2,.34],
  ['The egg sling',4807,578,.66,.34],
  ['Embertongue kiln',3783,-761,.5,.34],
  ['Drywash Ravine',4343.4,-884.22,-1.46,.34],
  ['The northern road',4062,-1314,2.87,.34],
  ['Eroded saddle',3966,20,2.4,.34],
  ['The strand',4653,379,1.68,.34]
];
const palette={grass:0xd89955,rock:0xb65638,leaves:0x808048};
(G.startingZones??={}).n_5={bends,height,landmarks,palette,views};
}
