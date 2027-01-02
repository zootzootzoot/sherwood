// Wildlife clearings in atlas metres. These are local animations on the
// scenery clock, with no spawn slots, loot, targeting or simulation ticks.
{
const G=globalThis.WI,{sin,cos,PI}=Math;
const fauna=G.startFauna=[];
function clearing(zone,x,z,name,build,r,yaw,distance=5,pitch=.34){
  fauna.push({fauna:true,zone,world:G.CONT[zone],x,z,r,build,
    view:[name,x-distance*sin(yaw),z+distance*cos(yaw),yaw,pitch]});
}

// Bodies stay anchored to their footing. Rotate just the head, ears or
// crest around a joint expressed in the animal's own landmark coordinates.
function swivel(animate,x,y,angle){
  animate(t=>{
    const rz=angle(t),c=cos(rz),s=sin(rz);
    return {x:x*(1-c)+y*s,y:y*(1-c)-x*s,rz};
  });
}

function hares({part,stone,gem,cone,ground,animate}){
  const fur=0xf4efdc,shadow=0xa8beda,tip=0x453d46;
  for(const [x,z,k,d] of [[-1.1,0,1.23,1],[1.2,-.7,.97,-1],[2.1,.64,.71,-1]]){
    const h=ground(x,z);
    function shape(g,u,v,w,a,b,c,color,rz=0){
      part(g,x+u*k*d,h+v*k,z+w*k,a*k,b*k,c*k,color,0,0,rz*d,color===fur||color===shadow?'hare':null);
    }
    shape(stone,-.18,.39,0,.93,.75,.58,fur);
    shape(stone,-.63,.46,0,.33,.32,.34,fur);
    for(const s of [-1,1]){
      shape(stone,-.34,.3,s*.19,.52,.59,.34,shadow);
      shape(stone,-.2,.1,s*.24,.61,.2,.23,fur);
      shape(stone,.23,.14,s*.13,.32,.32,.17,fur);
    }
    swivel(animate,x+.18*k*d,h+.52*k,t=>d*(.13*sin(t*2+x)-.85*Math.max(0,sin(t*1.2+x))));
    shape(stone,.29,.69,0,.56,.5,.52,fur);
    shape(gem,.57,.65,0,.17,.13,.16,tip);
    for(const s of [-1,1]){
      shape(stone,.39,.76,s*.22,.095,.12,.08,tip);
      shape(stone,.11,.99,s*.135,.19,.89,.15,fur,.52+.25*s);
      shape(gem,-.075-s*.06,1.32-s*.048,s*.135,.15,.27,.12,tip,.52+.25*s);
    }
    animate(null);
  }
  for(let i=0;i<11;i++){
    const x=-1.65-i*.52,z=.4+.45*sin(i*.84);
    for(const s of [-1,1]){
      const u=x+s*.065,v=z+s*.115;
      part(stone,u,ground(u,v),v,.24,.045,.13,0x869bbb,0,.37*cos(i*.84));
    }
  }
  for(let i=0;i<9;i++){
    const x=3.4*cos(i*2.71),z=-2+sin(i*2.71);
    part(cone,x,ground(x,z)+.28,z,.29,.9+.25*sin(i),.34,0x85bfd6,0,0,.28*cos(i));
  }
}

function moths({part,glow,post,stone,gem,ground,animate}){
  for(let i=0;i<16;i++){
    const x=cos(i*2.4)*(2+i%3),z=sin(i*2.4)*2,h=ground(x,z)+.43+.21*(i%4);
    part(post,x,h-.64,z,.095,1.36,.095,0x366062);
    part(stone,x,h,z,.67,.31,.67,0x8a5fc3);
    glow(stone,x,h+.09,z,.44,.19,.44,0xffcf89);
  }
  // Wing beats run independently of the slow figure-eight flights.
  for(let i=0;i<4;i++)for(const s of [-1,1]){
    animate(t=>{
      const a=t*(.51+i*.08)+i*2;
      return {x:2.8*cos(a),y:2.45+.57*sin(a*3+i),z:1.45*sin(2*a),
        ry:.46*sin(a*3),rz:s*(.42+.86*sin(t*12+i))};
    });
    part(gem,.39*s,0,-.15,.99,.11,.86,0x45d3ca,0,.44*s,0,'moth');
    part(stone,.038*s,0,0,.09,.15,.63,0x35263a);
    glow(gem,.057*s,.05,-.29,.062,.063,.11,0xffd675);
    part(gem,.27*s,0,.26,.35,.105,.73,0x698bd5,0,.24*s);
    glow(gem,.35*s,0,.61,.085,.088,.61,0x9ddcff,0,.24*s);
  }
  animate(null);
}

// Wings and body share one orbit. The seabirds sail between beats while
// the bats bank much faster and keep working their wings on the downstroke.
function flight(bats){
  return ({part,stone,gem,post,ground,animate})=>{
    if(bats){
      for(let i=0;i<4;i++){
        const x=3.1-i*.31,z=i*.56,h=ground(x,z);
        part(post,x,h+1.67-i*.26,z,.66,4.1-i*.53,.62,0x39312d,0,0,.12);
        part(gem,x-.41,h+3.24-i*.48,z,.38,1.9,.36,0x51443d,0,0,.3+i*.22);
        for(let j=0;j<3;j++)part(stone,x-.3,h+.42*j+.34,z+.21,.76,.24,.59,0x936451);
      }
    }
    const dark=bats?0x241e35:0x205275,pale=bats?0x69506b:0xfff8e2;
    for(let i=0;i<(bats?5:3);i++){
      const k=bats?.65:1.25;
      function path(t,s){
        const a=(bats?.85:.42)*t+i*(bats?1.24:.54),r=(bats?3.9:7)+i*.36;
        const beat=sin(t*(bats?14:5)-i);
        return {x:r*sin(a),z:r*cos(a),y:(bats?4.6:5.2)+.9*sin(2*a)+.42*i,
          ry:a+PI/2,rz:.26+s*(.14+beat*(bats?.8:.66*Math.max(0,sin(a*3))))};
      }
      animate(t=>path(t,0));
      part(stone,0,0,0,.34*k,.37*k,1.06*k,pale);
      part(stone,0,.06*k,.47*k,.32*k,.35*k,.38*k,dark);
      if(!bats){
        part(gem,0,.035*k,.76*k,.18*k,.15*k,.47*k,0xe8a044);
        part(gem,0,0,-.85*k,.27*k,.14*k,1.26*k,dark);
      }
      if(bats)for(const s of [-1,1])part(gem,.13*k*s,.21*k,.48*k,.13*k,.33*k,.11*k,dark);
      for(const s of [-1,1]){
        animate(t=>path(t,s));
        part(gem,.63*k*s,.12*k,0,1.62*k,.21*k,.91*k,pale,0,-s*.13,s*.19,bats?'bat':'gull');
        for(let j=0;j<3;j++){
          const span=(1.72-j*.19)*s;
          part(gem,span*k,.064*k,(-.28-j*.087)*k,.71*k,.08*k,.25*k,
            bats?0x613952:0x537598,0,s*(.54+j*.19),-s*.19,bats?'bat':'gull');
        }
        part(gem,1.44*k*s,.12*k,-.18*k,1.19*k,.15*k,.57*k,dark,0,s*.48,-s*.18,bats?'bat':'gull');
        if(bats)part(gem,.89*k*s,.09*k,-.32*k,.51*k,.13*k,.73*k,dark,0,-s*.3);
      }
    }
    animate(null);
  };
}

function sailback({part,stone,gem,cone,post,ground,animate}){
  const rock=0xaa6440,scale=0x385f56;
  part(stone,0,0,0,5.1,1.86,3.4,rock);
  part(stone,-.4,.74,0,3.7,.66,2.35,0xca8653);
  part(stone,0,1.27,0,2.24,.73,.85,scale,0,0,0,'scale');
  part(gem,-1.59,1.05,0,2.54,.53,.46,scale,0,.19,.24,'scale');
  for(let i=0;i<8;i++){
    const x=i*.24-.85,h=.63+.47*cos(x*3);
    part(cone,x,1.56+h*.39,0,.48,h*1.18,.19,i%2?0xf49134:0xb94129,0,0,.31);
  }
  for(const s of [-1,1])for(const d of [-1,1]){
    part(stone,d*.61,1.2,s*.48,.52,.35,.67,scale,0,-s*d*.45,0,'scale');
    part(gem,d*.52,1.04,s*.81,.44,.21,.34,0x83a060);
  }
  swivel(animate,.85,1.38,t=>.07+.14*sin(t*1.86)+.05*sin(t*6));
  part(stone,1.12,1.48,0,1.07,.58,.65,0x477f67,0,0,0,'scale');
  for(const s of [-1,1]){
    part(stone,1.28,1.59,s*.26,.16,.16,.13,0xffcc4d);
    part(gem,1.3,1.59,s*.31,.067,.12,.08,0x24233a);
  }
  animate(null);
  for(const [x,z] of [[-3,-1.7],[2.66,-1.16],[3.5,.9]]){
    const h=ground(x,z);
    part(post,x,h+.52,z,.69,1.3,.73,0x708555);
    for(let i=0;i<5;i++)part(gem,x+.2*cos(i*1.25),h+1.17,z+.2*sin(i*1.25),.18,.39,.21,0xff6551);
  }
}

function herd({part,stone,gem,post,cone,ground,animate}){
  for(const [x,z,k,d] of [[-2.4,-1,1.12,1],[2.2,.7,.83,-1],[3.1,-2.15,.6,-1]]){
    const h=ground(x,z),wool=k<.7?0xb96833:0x754225,mane=k<.7?0x864525:0x3e2925;
    function shape(g,u,v,w,a,b,c,color,rz=0){
      part(g,x+u*k*d,h+v*k,z+w*k,a*k,b*k,c*k,color,0,0,rz*d,color===wool||color===mane?'bison':null);
    }
    shape(stone,-.27,1.23,0,2.97,1.62,1.49,wool);
    shape(stone,.59,1.6,0,1.92,2.12,1.76,mane);
    shape(stone,.44,2,0,1.66,1.4,1.53,wool);
    shape(gem,-1.56,1.1,0,.26,1.42,.24,mane,-.21);
    for(const s of [-1,1]){
      for(const u of [-1.08,.8]){
        const foot=(ground(x+u*d*k,z+s*.43*k)-h)/k;
        shape(post,u,.62+foot*.5,s*.43,.36,1.24-foot,.38,wool);
        shape(stone,u,foot+.11,s*.43,.42,.36,.45,mane);
      }
      for(let i=0;i<4;i++)shape(gem,.1+i*.29,1.13,s*.62,.55,1.45,.59,mane,.16);
    }
    swivel(animate,x+.94*k*d,h+1.43*k,t=>d*(-.42+.46*sin(t*.84+x)+.058*sin(t*3)));
    shape(stone,1.42,1.47,0,1.37,1.39,1.17,mane);
    shape(stone,1.92,1.14,0,.75,.58,.81,0x95705c);
    shape(gem,1.59,.93,0,.57,.97,.61,mane,.27);
    for(const s of [-1,1]){
      shape(stone,1.76,1.56,s*.45,.1,.11,.13,0xe4ba60);
      shape(stone,2.2,1.21,s*.21,.11,.12,.14,0x322624);
      if(k>.7){
        part(post,x+1.38*k*d,h+1.81*k,z+s*.65*k,.24*k,.67*k,.26*k,0xefdaa1,s*1.37);
        part(cone,x+1.39*k*d,h+2.11*k,z+s*.98*k,.23*k,.72*k,.24*k,0xffe3b2,s*.23);
      }
    }
    animate(null);
  }
  for(let i=0;i<34;i++){
    const x=5.8*cos(i*2.39),z=3.4*sin(i*2.39),h=ground(x,z);
    part(post,x,h+.3,z,.047,.72,.047,0x94954c);
    part(gem,x,h+.7,z,.19,.35,.2,i%3?0xffc455:0xdb8360);
  }
}

clearing('n_2',-438,5732,'The white hares',hares,7,PI);
clearing('n_3',-1189,-9455,'Lantern moths',moths,8,-.41);
clearing('n_4',-1681,-3674,'The gliders',flight(false),11,0,16,.2);
clearing('n_5',3920,489,'The basking stone',sailback,6,2.76);
clearing('n_6',654,2666,'The little herd',herd,10,.24);
clearing('n_7',-213,-2110,'The old roost',flight(true),8,.76,12,.24);
}
