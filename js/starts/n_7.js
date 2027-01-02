// Tearfall Dells. The slate beds lean east, almost like a second cemetery.
// Route offsets are measured down and across each road's site axis.
{
  const G=globalThis.WI;
  const bends={
    '42-51':[[72,0],[90,-28],[142,-50],[166,-6],[174,12],[202,19],[234,-8],[268,-12],[294,0]],
    '42-300':[[61,0],[87,28],[120,19],[136,0]],
    '43-44':[[41,0],[59,41],[102,57],[123,19],[106,-19],[158,-43],[196,-12],[215,-51],[243,-63],[272,-44],[286,0]],
    // The post road loops around the broken steeple and through the King's Teeth.
    '43-51':[[35,0],[55,-32],[96,-44],[118,-11],[99,38],[136,72],[186,62],[210,5],[191,-26],[211,-55],[257,-62],[291,-13],[279,22],[310,27],[325,0]],
    '44-49':[[52,0],[91,44],[146,31],[171,-23],[218,-38],[248,-99],[303,-91],[329,-10],[383,41],[418,13],[438,-32],[470,0]],
    '45-47':[[55,0],[97,41],[146,49],[171,-10],[201,-90],[259,-111],[314,-57],[372,-73],[425,-101],[464,-65],[453,16],[507,65],[556,46],[609,0]],
    '45-48':[[52,0],[70,-33],[127,-58],[161,-16],[142,39],[199,73],[278,39],[299,-36],[357,-61],[404,-29],[401,35],[459,77],[528,80],[550,22],[575,-17],[628,0]],
    '46-50':[[53,0],[77,-46],[117,-60],[174,-23],[200,27],[249,19],[278,-29],[339,-52],[409,-26],[449,63],[490,86],[534,34],[531,-21],[570,-61],[620,0]],
    '46-300':[[64,0],[110,-34],[150,-26],[205,46],[269,71],[321,14],[358,-33],[401,-15],[449,56],[489,57],[527,24],[550,-39],[594,-48],[641,0]],
    '48-51':[[54,0],[77,-38],[127,-56],[169,-8],[148,69],[192,97],[246,75],[308,20],[354,38],[395,66],[450,31],[465,-41],[499,-57],[557,-31],[576,0]],
    // A shallow dogleg around the abbey gate between adjacent pads.
    '50-310':[[25,1.6],[28,1.4]],
    '51-300':[[41,0],[79,-29],[115,-26],[144,4],[188,14],[222,0]]
  };
  const {abs,max,min,sin,cos}=Math;
  function rise(a,b,v){
    const u=max(0,min(1,(v-a)/(b-a)));
    return u*u*(3-2*u);
  }
  // Each line of the survey follows a distinct fractured outcrop. Index
  // by 128 m squares so distant cliffs do not cost a sample per formation.
  const faults=new Map();
  function bed(x,z,w,h,s){
    const rock={x,z,w,h,s};
    for(let i=Math.floor((x-2*w)/128);i<=Math.floor((x+2*w)/128);i++)
      for(let j=Math.floor((z-2*w)/128);j<=Math.floor((z+2*w)/128);j++){
        const key=i*4096+j;
        if(!faults.has(key))faults.set(key,[]);
        faults.get(key).push(rock);
      }
  }
  // Stepped bluffs looking down into the broken crown south of Brindle.
  bed(-280,-2040,46,34,-.34);bed(-192,-1985,52,46,.56);
  bed(-265,-1935,54,39,-.36);bed(-315,-1951,44,30,.42);
  bed(-407,-1955,64,48,-.51);bed(-344,-1853,47,40,.48);
  bed(-258,-1882,35,29,.22);bed(-401,-1710,30,26,-.72);
  bed(-345,-1622,55,37,.38);bed(-243,-1592,35,17,.08);
  // The old coffin road climbs between shelves of dark slate.
  bed(-250,-2150,44,36,.63);bed(-133,-2194,79,51,-.2);
  bed(-217,-2275,72,45,.34);bed(-335,-2320,55,29,-.22);
  bed(-345,-2467,73,49,.34);bed(-441,-2584,91,60,.42);
  bed(-572,-2600,68,35,-.37);bed(-540,-2761,65,40,.25);
  // West of the pond the dells open into a ragged chain of wooded bowls.
  bed(-543,-1895,51,29,-.65);bed(-674,-1788,67,33,.56);
  bed(-782,-1922,56,24,-.21);bed(-881,-1994,57,32,.24);
  bed(-1100,-2016,74,39,.21);bed(-1241,-1923,86,50,-.47);
  bed(-1374,-1812,58,24,.67);bed(-1483,-1880,59,37,-.26);
  bed(-1571,-1942,50,34,-.35);bed(-1670,-1823,67,42,.6);
  bed(-1791,-1807,52,33,.31);bed(-1917,-1662,76,29,-.36);
  bed(-1990,-1772,57,35,.14);bed(-2119,-1854,66,45,-.66);
  // The abbey lives on the other side of the eastern escarpment.
  bed(-76,-1714,62,47,-.3);bed(92,-1698,72,37,.46);
  bed(219,-1791,63,47,-.28);bed(359,-1904,56,36,.64);
  bed(513,-2007,65,41,-.21);bed(473,-2189,70,31,.31);
  bed(594,-2252,72,54,-.37);bed(737,-2433,103,61,-.24);
  bed(556,-2490,64,46,.57);

  // Small cuts into the barrows support the masonry. Survey heights
  // precede the engine's site apron. The aqueduct piers stand separately.
  const terraces=new Map();
  function footing(x,z,y,r){
    const edge=r+8;
    for(let i=Math.floor((x-edge)/64);i<=Math.floor((x+edge)/64);i++)
      for(let j=Math.floor((z-edge)/64);j<=Math.floor((z+edge)/64);j++){
        const key=i*4096+j;
        if(!terraces.has(key))terraces.set(key,[]);
        terraces.get(key).push({x,z,y,r,edge});
      }
  }
  footing(-214,-2029,0,4.3);footing(-283,-2380,3.7,4.3);footing(621,-2545,4.2,4.3);
  footing(-239,-2099,.32,4);footing(-1603,-1863,.08,4);
  footing(-267,-1982,6.3,5);footing(-608,-2735,.3,4);
  footing(482,-1942,.15,4);footing(163,-1747,10,4);
  footing(-1419,-1853,13.5,4);footing(-506,-2711,3.4,4);
  footing(637,-2556,.3,8);footing(-1592,-1897,.03,6);

  function height(x,z,trail,d){
    const u=x+.22*z,v=z-.28*x;
    // Broad fluted ridges under the slate beds. They bend north past
    // Quietwater and turn east again on the long climb to Crimson Abbey.
    const moor=8.6+4.3*sin(u*.012)+2.6*cos(v*.018)+1.7*sin(v*.027+u*.016);
    const across=u+21*sin(v*.019)+10*sin((v+.21*u)*.034);
    const reach=v-15*sin(u*.024);
    const swell=2.35*sin(across*.043)+1.47*cos(reach*.056);
    // The northbound city roads meet a broad level apron above Brindle.
    const floor=.76*moor*rise(29,221,d)+swell*rise(19,95,d)*rise(-1370,-1520,z);
    if(trail<2)return floor;
    const rocks=faults.get(Math.floor(x/128)*4096+Math.floor(z/128));
    let skyline=0;
    if(rocks)for(const f of rocks){
      const a=(x-f.x)/f.w,b=(z-f.z)/f.w;
      const l=a+f.s*b,t=b-f.s*a;
      const margin=max(abs(l)*.82,abs(t)*1.39,.61*abs(l)+.89*abs(t));
      if(margin>=1)continue;
      // Lenticular slices break across the raised rim. The southern
      // face has a walkable intermediate terrace below a line of teeth.
      const plinth=.26*rise(1,.55,margin)+.17*rise(.79,.63,margin);
      const cap=max(0,1-abs(t+.06)*2.45-abs(l)*.68);
      const seam=l-.24*t;
      const tooth=max(0,1-abs(seam+.29)*6,.85-abs(seam-.16)*7,.67-abs(seam-.49)*6);
      const comb=cap*(.28+.64*tooth);
      skyline=max(skyline,f.h*(plinth+comb));
    }
    // Long barrows lie staggered across the backs of these ridges.
    // The gullies join a meandering dry stream bed above Quietwater.
    const row=cos(reach*.108+1.05*sin(across*.053));
    const end=cos(across*.154+.62*sin(reach*.066));
    const mound=max(0,.48+.39*row+.35*end);
    const run=z+1948+89*sin((x+715)*.003)+21*sin((x+818)*.021);
    const channel=rise(26,3,abs(run));
    const bank=rise(5,17,abs(run))*rise(43,22,abs(run));
    let hollow=(1.6+5.9*mound*mound-2.5*rise(-.32,-1,row)+bank*2.35)*
      (1-channel)-channel*3.1;
    // Paired burial hills frame Nightweb's gate. Leave the old steps
    // and the central path to the mine at the foot of the hollow.
    const east=x+1584,north=-1875-z;
    if(abs(east)<72&&abs(north)<66){
      const near=rise(72,42,abs(east))*rise(66,44,abs(north));
      const west=rise(1,0,((east+31)/21)**2+((north-24)/24)**2);
      const barrow=rise(1,0,((east-25)/23)**2+((north-30)/22)**2);
      hollow+=(8.9*west+8.2*barrow-hollow)*near*rise(-5,8,north);
    }
    const pond=rise(1,2,((x+934)/49)**2+((z+2112)/36)**2);
    let y=floor+pond*(rise(4,18,trail)*skyline+rise(2,16,trail)*hollow);
    const sites=terraces.get(Math.floor(x/64)*4096+Math.floor(z/64));
    if(sites)for(const s of sites){
      const r2=(x-s.x)**2+(z-s.z)**2;
      if(r2<s.edge*s.edge)y+=(s.y-y)*rise(s.edge,s.r,Math.sqrt(r2))*rise(2,5,trail);
    }
    return y;
  }

  const landmarks=[];
  const palette={grass:0x536253,rock:0x62596d,leaves:0x48375e};
  const basalt=0x383546,slate=0x524f62,bone=0xbdb4a2,copper=0x9e6d3f;
  const iron=0x232032,blood=0x9e2434,moss=0x465948,ghost=0x78fbdd,amber=0xffad4c;
  function place(x,z,r,build,painted=false){landmarks.push({x,z,r,build,painted});}

  // The brass sorting bell still turns in the open lancet. The watch at
  // Warren's has lost its spire, the one at Brindle is still in use.
  function belfry(full){
    return ({part,glow,box,stone,cone,gem,post,ground,animate})=>{
      const y=full?9.3:5.6;
      part(box,0,-.3,0,6,1.7,6,basalt);
      part(box,0,y*.5,0,4.28,y,4.28,slate);
      for(const h of [1,y-.14,y+4.4])part(box,0,h,0,5.1,.46,5.1,basalt);
      for(const s of [-1,1])for(const k of [-1,1]){
        const u=2.14*s,v=2.14*k,base=min(-.6,ground(u,v)-.36);
        part(box,u,(base+y+4.8)/2,v,.82,y+4.8-base,.82,basalt);
        part(box,u,y+4.84,v,1.06,.51,1.06,bone);
        part(cone,u,y+6.1,v,1.03,2.31,1.03,iron);
        part(gem,u,y+7.37,v,.31,.65,.31,copper);
      }
      for(let j=0;j<4;j++){
        const a=j*Math.PI/2,dx=sin(a),dz=cos(a);
        for(const i of [-1,0,1]){
          const u=2.17*dx+.77*i*dz,v=2.17*dz-.77*i*dx;
          part(box,u,y*.61,v,.63,y*.41,.14,iron,0,a);
          glow(box,u+.09*dx,y*.61,v+.09*dz,.31,y*(i?.23:.37),.1,full?amber:ghost,0,a);
        }
        for(const s of [-1,1])
          part(box,2.13*dx+s*dz,y+3.6,2.13*dz-s*dx,2.77,.41,.46,slate,0,a,-s*.67);
      }
      if(full){
        part(cone,0,y+9,0,7.68,9.3,7.68,iron);
        part(post,0,y+13.9,0,.21,2.35,.21,copper);
        glow(gem,0,y+15.26,0,.57,1.14,.57,amber);
      }else for(let j=0;j<5;j++)
        part(box,j-2,y+5.33,0,.54,.43,5.3,iron,.21*j,0,.15);
      part(post,0,y+3.3,0,.2,3.7,.2,iron,0,0,1.57);
      animate(t=>{const a=.31*sin(t*2.5);return {x:(y+3.3)*sin(a),y:(y+3.3)*(1-cos(a)),rz:a};});
      part(post,0,y+2.3,0,1.21,1.67,1.21,copper);
      part(post,0,y+1.45,0,1.8,.39,1.8,copper);
      part(stone,0,y+1.13,0,.52,.55,.52,bone);
      animate(null);
    };
  }
  place(-214,-2029,7,belfry(true));
  place(-283,-2380,7,belfry(false));
  place(621,-2545,7,belfry(true));

  // Vey's rural post shelters. The second slot and red mailbags echo
  // the local story without creating another collectible or prompt.
  function posthouse({part,glow,box,post,stone,cone,ground}){
    part(box,0,.08,0,6,.46,4.5,basalt);
    part(box,0,1.67,0,5,3,3.7,0x796456);
    for(const s of [-1,1]){
      part(box,1.46*s,4.3,0,4.02,.29,5.48,iron,0,0,-s*.72);
      part(box,0,3.13,1.86*s,3.38,3.38,.19,slate,0,0,.785);
      glow(box,0,4.12,1.99*s,.61,.61,.1,amber,0,0,.785);
      part(box,0,1.5,1.91*s,1.34,2.58,.19,iron);
      for(const k of [-1,1]){
        part(post,2.39*k,1.67,1.86*s,.32,3.58,.32,iron);
        glow(box,1.48*k,1.98,1.9*s,.71,1.13,.16,amber);
        part(box,1.48*k,1.98,2*s,.08,1.3,.08,iron);
        part(box,1.48*k,1.98,2*s,.84,.07,.08,iron);
      }
    }
    part(box,1.7,4.37,-1,1,3.2,.96,slate);
    part(box,1.7,6,-1,1.24,.36,1.15,basalt);
    const h=ground(-2,3.5);
    part(post,-2,h+1.03,3.5,1.09,2.02,1.09,blood);
    part(cone,-2,h+2.18,3.5,1.48,.58,1.48,iron);
    for(const y of [1.19,1.68])part(box,-2,h+y,4,.62,.15,.13,iron);
    for(let i=0;i<3;i++){
      const u=1.14+i*.69,v=2.86+.32*cos(i*6),y=ground(u,v);
      part(stone,u,y+.42,v,.81,1.1,.88,blood,.11*i);
      part(post,u,y+.88,v,.45,.15,.45,copper);
    }
  }
  place(-239,-2099,6,posthouse);
  place(-1603,-1863,6,posthouse);

  function graveyard({part,glow,box,post,stone,gem,ground,animate}){
    for(let i=0;i<9;i++){
      const u=i%3*3-3+.47*cos(i),v=Math.floor(i/3)*3.4-3.4,y=ground(u,v),a=.28*sin(i*23);
      part(box,u,y+.82,v,1.31,2.1,.41,slate,0,0,a);
      part(stone,u-1.04*sin(a),y+1.75,v,1.46,1.15,.47,basalt);
      part(box,u,y+.99,v+.25,.17,.81,.09,bone,0,0,a);
      part(box,u,y+1.15,v+.26,.61,.18,.1,bone,0,0,a);
      part(stone,u,ground(u,v+1),v+1,1.55,.56,2.3,moss);
    }
    for(const k of [-1,1]){
      part(post,k*5,ground(k*5,4)+1.52,4,.24,3.24,.24,iron);
      glow(gem,k*5,ground(k*5,4)+3.17,4,.55,1.06,.55,ghost);
    }
    animate(t=>({ry:t*.36,y:3.23+.52*sin(t*2.08)}));
    for(let i=0;i<6;i++)glow(gem,cos(i)*3,.5*sin(5*i),sin(i)*3,.22,.56,.26,ghost);
    animate(null);
  }
  place(-267,-1982,7,graveyard);
  place(-1556,-1872,7,graveyard);
  place(-608,-2735,7,graveyard);
  place(482,-1942,7,graveyard);

  // The old processional arch is now a loom. Web strands and stone
  // tracery share the same anchors, with a clean opening at street level.
  function arch(silk){
    return ({part,glow,box,post,stone,gem,cone,ground:floor,animate,root})=>{
      // Frame the rose in the first hunt camera. The old weaving gate is
      // a foot entrance, smaller than its counterpart on the abbey road.
      const scale=silk ? .59 : .76;
      root.scale.setScalar(scale);
      const ground=(u,v)=>floor(u*scale,v*scale)/scale;
      const glass=silk?ghost:0xff5736;
      function line(draw,x,y,u,v,z,w,c){
        draw(box,(x+u)/2,(y+v)/2,z,Math.hypot(x-u,y-v),w,w,c,0,0,Math.atan2(v-y,u-x));
      }
      for(const s of [-1,1]){
        const u=6*s,b=ground(u,0),top=silk&&s===1?9:13;
        part(box,u,b-.14,0,3.8,1.15,3.45,basalt);
        for(let i=0;i<top;i++)
          part(box,u,b+i+.65,0,2.51,.97,2.7,i%3?slate:basalt);
        for(const v of [-1.38,1.38]){
          part(box,u,b+4.33,v,1.29,6,.17,iron);
          glow(box,u,b+4.48,v*1.08,.62,5.43,.15,glass);
          part(box,u,b+4.6,v*1.14,.15,5.9,.1,basalt);
          for(const h of [2,5,7])part(box,u,b+h,v*1.14,1.29,.13,.1,basalt);
        }
        for(const h of [1,top+.36])part(box,u,b+h,0,3.4,.67,3.28,basalt);
        if(top===13){
          part(cone,u,b+16.3,0,4.19,6.3,4.19,iron);
          part(gem,u,b+19.4,0,.53,1.76,.53,copper);
        }else{
          for(let i=-1;i<=1;i++)part(box,u+.68*i,b+9.43+i*.5,0,.66,2.6,2.1,slate,0,0,.07);
        }
        // Buttress feet land independently on the slope.
        const edge=ground(9*s,0);
        line(part,9*s,edge-.3,6*s,b+8,0,1.05,basalt);
        part(box,9*s,edge+.59,0,2.15,1.76,1.85,slate);
        part(cone,9*s,edge+2,0,2.44,1.53,2.34,iron);
        for(const z of [-.56,.56]){
          line(part,4.88*s,6,3.64*s,8.72,z,1.39,slate);
          line(part,3.72*s,8.58,0,11.55,z,1.47,basalt);
          line(part,5.15*s,top-.3,0,11.28,z,.53,slate);
        }
        if(!silk){
          for(let i=-1;i<=1;i++)part(box,u+.55*i,b+6.64,1.87,.55,8.4-i*i, .14,blood);
          part(box,u,b+7.54,1.98,1.05,1.05,.14,copper,0,0,.785);
        }
      }
      const hub=11.61;
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,b=a+Math.PI/6;
        for(const r of [1.68,2.14])
          line(r<2?glow:part,r*cos(a),hub+r*sin(a),r*cos(b),hub+r*sin(b),.08,r<2?.19:.57,r<2?glass:slate);
        line(part,0,hub,2*cos(a),hub+2*sin(a),0,.14,copper);
      }
      glow(gem,0,hub,0,1.32,1.91,1.32,glass);
      if(!silk)return;
      // Slates break off at the end of the old procession route.
      for(let i=-3;i<11;i++){
        const u=.08*i*i,v=i*1.58;
        part(box,u,ground(u,v)-.12,v,3.2+.38*cos(i*2),.36,1.36,slate,0,.08*i+.09*sin(i));
      }
      // Half-torn widow's net between the high courses and the sill.
      const anchors=[[-4.86,2.3],[-4.86,5.5],[-4.83,8.35],[-3.6,9],[-1.3,10.38],[1.8,9.73],[4.86,7.8],[4.82,6.6]];
      const point=([x,y],k)=>[-3+(x+3)*k,6.8+(y-6.8)*k];
      anchors.forEach(([x,y],i)=>{
        line(part,-3,6.8,x,y,1.42,.079,0xcce6db);
        if(i)for(const k of [.31,.58,.81]){
          const [u,v]=point(anchors[i-1],k),[a,b]=point([x,y],k);
          line(part,u,v,a,b,1.43,.054,0xcce6db);
        }
      });
      for(const u of [-3.7,3.8]){
        part(post,u,6,1.39,.058,3.8,.058,bone);
        part(stone,u,4.23,1.39,.76,2.2,.76,0xb1bab6);
        part(box,u,4.09,1.71,.42,.31,.16,blood,0,0,.32);
      }
      animate(t=>({x:2.6*sin(t*.58),y:5+.84*sin(1.6*t),z:2.1+1.7*cos(t*.58)}));
      for(let i=0;i<5;i++)glow(gem,.48*sin(i),.56*cos(4*i),.41*cos(i),.11,.26,.11,ghost);
      animate(null);
    };
  }
  place(-1592,-1897,14,arch(true));
  place(637,-2556,12,arch(false));

  // At the Fall of Kings a cracked brass crown has settled into the
  // turf. Its missing front arc makes the burial mound accessible.
  function crown({part,glow,box,stone,gem,post,ground}){
    part(stone,0,.02,0,10,2.6,10,moss);
    for(let i=2;i<11;i++){
      const a=i*Math.PI/6,u=4*sin(a),v=4*cos(a),b=ground(u,v),h=2.8+.94*cos(i*3)-.16*u;
      part(box,u,b+.79,v,2.12,2.21,.84,basalt,0,a);
      for(const y of [.2,1.76])part(box,u,b+y,v,2.23,.36,1,copper,0,a);
      part(gem,u,b+1.4+h*.55,v,2.36,h*1.4,.98,slate,0,a);
      glow(gem,u*1.12,b+1.64+h*.5,1.12*v,.48,1.21,.45,ghost,0,a);
    }
    for(const s of [-1,1]){
      const h=ground(2.6*s,4.7);
      part(post,2.6*s,h+2.2,4.7,.16,4.87,.16,iron);
      part(box,2.6*s,h+3.29,4.7,1.28,2.26,.16,blood);
      part(box,2.6*s,h+3.29,4.81,.69,.69,.1,copper,0,0,.785);
    }
  }
  place(-398,-1788,8,crown);

  // Three remnants of the old high watercourse. The footings follow
  // the hills but the channel stays level across the surviving bays.
  function arcade(yaw,bays,high){
    return ({root,box,stone,gem,part,glow,ground})=>{
      root.rotation.y=yaw;
      const base=(x,z)=>ground(x*cos(yaw)+z*sin(yaw),z*cos(yaw)-x*sin(yaw));
      const start=-bays*5;
      for(let i=0;i<=bays;i++){
        const x=start+i*10,b=base(x,0),h=high-4-b;
        part(box,x,b+.1,0,4.5,2.3,4.4,basalt);
        part(box,x,b+h/2,0,2.76,h,3.1,slate);
        for(const s of [-1,1]){
          const z=s*1.87,foot=base(x,z);
          part(box,x,foot+.6,z,2.05,2.8,1.5,basalt);
          part(box,x,(foot+high-4)*.5,z,1.47,high-4-foot,1.12,basalt);
          part(gem,x,high-4,z,1.82,3.45,1.66,slate);
          glow(gem,x,high-4,2.6*s,.49,1.06,.32,ghost);
          part(box,x,high-2,z,1.22,4.19,.53,basalt);
          if(i===0||i===bays)part(box,x,high+1.34,z,1.37,3.7,1.26,slate);
        }
        part(box,x,high-4.51,0,4.11,.81,4.32,basalt);
        if(i===bays)continue;
        // Recessed ribs converge on a distinct pale keystone.
        for(const s of [-1,1]){
          part(box,x+5+s*3.26,high-3.14,0,1.14,3.83,3.2,slate,0,0,s*.49);
          part(box,x+5+s*1.53,high-1.63,0,1.35,3.82,3.18,basalt,0,0,s*1.03);
          part(box,x+5+s*3.71,high-1.39,0,3.11,3.15,2.8,slate);
          part(box,x+5,high+.68,s*1.7,10,.7,.44,basalt);
          for(let j=-2;j<=2;j++)if((j+2+i*2+s)%4)
            part(box,x+5+1.94*j,high+1.33,s*1.7,1.9,.78,.48,slate);
        }
        part(box,x+5,high-.16,0,10,1.16,3.94,slate);
        part(box,x+5,high-.88,0,1.16,1.87,3.39,bone);
      }
      // One truncated springer and its fallen courses.
      part(box,start-1.75,high-3.1,0,1.27,3.92,3.2,slate,0,0,.52);
      for(let i=0;i<7;i++){
        const x=start-3-i*.65,z=2.4*sin(i*3.74);
        part(stone,x,base(x,z)+.36,z,3.6,2.8,2.7,i%2?slate:basalt,.17*i,i);
      }
    };
  }
  place(-2001,-1662,24,arcade(-1.9,3,15));
  place(-833,-1860,24,arcade(-2.92,2,12));
  place(691,-2313,24,arcade(-2.89,3,17));

  // The mourners along the coffin road have lost a wing. An offering
  // of candles gathers at the hem of each stone cloak.
  function mourner(yaw,side){
    return ({root,part,glow,box,cone,stone,gem,post,ground,sweep})=>{
      root.rotation.y=yaw;
      part(box,0,0,0,5.5,2.8,4.3,basalt,0,0,0,'ashlar');
      part(box,0,1.4,0,5.9,.58,4.66,slate,0,0,0,'stone');
      part(cone,0,5.83,0,5.1,8.64,4.2,slate,0,0,0,'stone');
      part(stone,0,6.72,0,3.27,3.91,2.5,slate,.21,0,0,'stone');
      // Carve the deep cowl around a recessed face, bowed over the flame.
      part(stone,0,8.49,.75,2.87,3.36,2.75,slate,.49,0,0,'stone');
      part(stone,0,8.35,1.71,2.15,2.47,1.42,0x181827,.48);
      sweep([[-1.19,6.62,1.22],[-1.18,8.72,2.15],[0,9.68,2.34],
        [1.18,8.72,2.15],[1.19,6.62,1.22]],[.23,.36,.45,.38,.23],0x736c83,'stone',17,7);
      // Asymmetric fluting runs into the plinth, leaving a ragged hem.
      for(let i=-4;i<=4;i++){
        const a=i*.49,x=Math.sin(a),z=Math.cos(a);
        sweep([[1.25*x,6.35,z],[1.42*x+.26*side,4.7,1.33*z],
          [2.08*x,2.79,1.76*z],[2.48*x-.22*side,1.55,1.96*z]],
          [.28,.21,.41,.3],i%2?slate:0x625b72,'stone',7,5);
      }
      for(const s of [-1,1]){
        sweep([[s*1.07,7.12,.35],[s*1.68,6.42,.98],[s*1.54,5.49,1.52],
          [s*.82,5.23,2.07]],[.72,.66,.55,.46],slate,'stone');
        if(s===side){
          part(stone,s*.61,5.22,2.12,.88,.52,.96,bone,0,0,0,'stone');
          for(let i=0;i<3;i++)part(post,s*(.37+.18*i),5.39,2.65,.15,.58,.17,bone,.46,0,0,'stone');
        }else part(gem,s*.84,5.23,2.06,.72,.61,.76,basalt,.32);
        for(let i=0;i<5;i++){
          const h=s===side ? 10-1.21*i : 3+.41*cos(i*5);
          part(gem,s*(1.7+.22*h),5.8+.27*h-.52*i,-1.12+.22*i,1.87,h,1.16,bone,0,0,-s*(.67+.14*i));
        }
      }
      // The surviving hand curls over the rim of an offering bowl.
      part(post,0,5.34,2.14,1.24,.31,1.24,copper,Math.PI,0,0,'brass');
      part(post,0,5.54,2.14,1.72,.17,1.72,copper,0,0,0,'brass');
      part(post,0,5.63,2.14,1.42,.06,1.42,iron,0,0,0,'stone');
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        part(gem,.69*sin(a),5.66,2.14+.69*cos(a),.24,.38,.22,bone,0,a);
      }
      glow(gem,0,6.31,2.16,.85,1.45,.88,ghost);
      for(let i=0;i<10;i++){
        const u=4.4*sin(i*1.66),z=3+.43*cos(i*3),b=ground(u*cos(yaw)+z*sin(yaw),z*cos(yaw)-u*sin(yaw));
        const h=.57+.28*sin(i*3.84);
        part(post,u,b+h*.5,z,.23,h+.18,.23,bone);
        glow(gem,u,b+h+.2,z,.19,.41,.2,amber);
      }
    };
  }
  place(-1419,-1853,9,mourner(2.81,1),true);
  place(-506,-2711,9,mourner(-.1,-1),true);
  place(-250,-2227,7,graveyard);
  place(163,-1747,7,graveyard);

  const views=[
    ['Nightweb Hollow',-1583.7408,-1875.4344,0,.34],
    ['The fallen crown',-398,-1760,0,.34],
    ['Brindle sorting bell',-232,-2049,2.41,.34],
    ['The post road',-232,-1981,-1.22,.34],
    ['The King’s Teeth',-359,-1968,-2.93,.32],
    ['Nightweb cemetery',-1570,-1880,2.08,.33],
    ['Agamont pass',-517,-2545,.09,.34],
    ['Crimson Abbey',650,-2522,-.43,.29]
  ];
  (G.startingZones??={}).n_7={bends,height,landmarks,palette,views};
}
