// Shared presentation surface. Simulation distances and saves stay in atlas metres.
{
const G=globalThis.WI, step=.8, n=40, stride=n+3, cache=new Map();
const smooth=(a,b,x)=>{
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return u*u*(3-2*u);
};
// Coordinates in atlas metres. A broad wooded back slopes down towards
// Goldenshire. The lake road cuts across it through two offset limestone ribs.
const profiles={n_1:elmwood};
for(const [key,zone] of Object.entries(G.startingZones||{}))profiles[key]=zone.height;
// Blend the ground palette across the same borders as the heightfield.
function region(id,x,z){
  let d=Infinity,other=Infinity,key;
  for(const a of G.road.land(id).sites){
    const k=G.PLACES[a.id][0],r=Math.hypot(x-a.x,z-a.z);
    if(r<d){
      if(k!==key)other=d;
      d=r;key=k;
    }else if(k!==key&&r<other)other=r;
  }
  return {key,weight:smooth(0,100,other-d)};
}
// Ease the air and horizon across borders in world space, including
// automatic travel where the origin can be far behind the player.
function valeWeight(id,x,z){
  const o=G.road.origin(id);
  if(o.world!==0)return 0;
  let inside=Infinity,outside=Infinity;
  for(const site of G.road.land(id).sites){
    const d=(x+o.x-site.x)**2+(z+o.z-site.z)**2;
    if(G.PLACES[site.id][0]==='n_1')inside=Math.min(inside,d);
    else outside=Math.min(outside,d);
  }
  return smooth(-90,90,Math.sqrt(outside)-Math.sqrt(inside));
}
function treeScale(x,z,trail){
  const u=.98137*(x-138.0744)-.19213*(z-8625.078);
  const v=.19213*(x-138.0744)+.98137*(z-8625.078);
  if(Math.abs(u)<125&&v>-40&&v<88){
    if(trail<4.4)return 0;
    if(v>37&&v<70&&u>-22&&u<45)return 0;
    if(u< -60&&v< -12)return .55;
  }
  if(x>70&&x<238&&Math.abs(z-8625.078+.1958*(x-138))<30)
    return trail<3.8?0:.68;
  if(Math.abs(x-243)<15&&z>8055&&z<8111)return .57;
  return 1;
}
// The worn saddle crossing is open ground. It carries no automatic
// travel, safe corridor, mileposts or junction in the atlas graph.
const saddleWalk=[[-54,14],[-51,13],[-47,10],[-42,5],[-36,2],[-25,1],
  [-17,-2],[-11,-6],[-5,-7],[3,-6],[12,-2],[17,-1],[23,2],[28,6],
  [34,8],[41,8],[48,6],[54,5]];
function glade(x,z){
  const east=x-148,south=z-8588;
  return east*east+south*south<13*13;
}
const bell=u=>Math.exp(-u*u);
// A resistant bed splits along two joint directions. The steep side, broken
// nose and sloping cap are part of the same heightfield as the walking surface.
function fin(u,v,length,width,height,lean){
  const across=v-u*lean;
  const end=Math.abs(u)/length;
  const side=Math.abs(across)/width;
  const d=Math.max(end,side,.72*end+.64*side);
  if(d>=1)return 0;
  // Fractures step down across the tilted cap. Round only the joint itself.
  const joint=smooth(-.6,.6,u+.45*across+.8);
  const cap=height*(.89-.09*side-.16*end+.20*u/length+.13*joint);
  return cap*Math.min(1,(1-d)*1.98);
}
// Broken limestone outcrop above the eastern bend. The southern meadow
// continues around the foot of the spires, clear through to the lake.
function gate(u,v){
  return Math.max(
    fin(u-47,v+22,10,5,12,.16),
    fin(u-55,v+24,9,9,17,-.1),
    fin(u-61,v+16,8,4,11,.12),
    fin(u-71,v+23,7,5,8,-.15));
}
function elmwood(x,z,trail,distance){
  const east=x-138.0744,south=z-8625.078;
  const u=.98137*east-.19213*south,v=.19213*east+.98137*south;
  // Long uplands outside the pass, with a lower orchard basin to the west.
  const spine=x+(.36*(z-8450))+34*Math.sin((z-8060)/86);
  const back=19*bell((spine-225)/102)+14*bell((spine+350)/127)+
    21*bell((spine-815)/96)+17*bell((spine+75)/90)*bell((z-9040)/140);
  const folds=3.8+2.6*Math.cos(spine/28)*Math.sin((z-x*.45)/35)+
    1.6*Math.sin(x/13+z/19)*Math.sin(z/16);
  // Carry the watershed across the roads. Only the fine undulations soften
  // at the tread. Keep broad, low approaches to the level site footprints.
  const hills=smooth(22,164,distance)*(.72*back+3.8+(folds-3.8)*(.25+.75*smooth(2,10,trail)));
  // Northbrook: broken western bluffs, open herbs and ponds to the east.
  const nx=x-243.2304,nz=z-8112.5296;
  if(Math.abs(nx)<100&&Math.abs(nz)<120){
    const radius=Math.sqrt(nx*nx+.78*nz*nz);
    const lip=radius+2*Math.sin(nx*.21)+1.3*Math.cos(nz*.42);
    const gap=1-.97*bell((nx-1+.05*nz)/10);
    const bowl=(5*smooth(12,25,lip)+9*smooth(21,38,lip)+
      4*smooth(17,22,lip))*(1-smooth(43,98,radius))*
      (1-smooth(8,42,nz))*gap*smooth(2,19,trail);
    const crown=(16*bell((nx+16)/9)+10*bell((nx-17)/8))*
      smooth(10,23,-nz+2*Math.sin(nx*.38))*(1-smooth(32,59,-nz))*smooth(2,11,trail);
    const spur=(7*bell((nz-7)/9)+4*bell((nz+6)/8))*
      smooth(10,19,Math.abs(nx)+1.4*Math.sin(nz*.72))*
      (1-smooth(22,44,radius))*smooth(2,11,trail);
    const valley=hills+4*bell((nx-51)/24)*bell((nz-24)/46)+
      2*bell((nx-22)/19)*bell((nz-58)/21);
    const bluff=1-smooth(-20,16,nx)*smooth(-30,-8,nz);
    // The north rim has a narrow split behind the signpost.
    const teeth=Math.max(
      fin(-nz-34,nx+11,13,7,9,.24),
      fin(-nz-42,nx+6,9,4,9,-.1),
      fin(-nz-31,nx-13,9,6,8,-.27),
      fin(-nz-44,nx-9,15,6,9,.18));
    const ravine=1-.74*bell(nx/17)*smooth(10,24,-nz)*(1-smooth(50,76,-nz));
    return Math.max(Math.max(valley,Math.max(crown,bowl,spur)*bluff)*ravine,teeth*smooth(2,7,trail));
  }
  const pass=(1-smooth(72,139,Math.abs(u)))*(1-smooth(54,114,Math.abs(v)));
  if(!pass)return hills;
  // A long grassy ramp approaches the north lookout from the west.
  // The knoll has a steep sunward face and a walkable back slope.
  const saddle=7.5*bell((u+18)/53)+1.8*bell((u-63)/30);
  const nose=bell((u-12)/33);
  const bench=16*bell((u-12)/64)*smooth(4+8*nose,49-13*nose,-v)*(1-smooth(52,99,-v));
  const crown=3*bell((u-15)/21)*smooth(20,34,-v)*(1-smooth(36,50,-v));
  const north=bench+crown+gate(u,v);
  // Isolated tors share a tilted base. The gap west of the first spur
  // and the low land east of the last one open onto the same pasture.
  const base=19*bell((u-12)/27)*smooth(12,31,v+.06*u)*(1-smooth(37,63,v));
  const towers=Math.max(
    fin(u-9,v-34,7,10,12,-.26),
    fin(u-19,v-30,6,8,12,.18),
    fin(u-13,v-25,5,6,8,-.3),
    fin(u-26,v-34,5,7,10,.16),
    fin(u+18,v-35,11,8,8,-.3),
    fin(u-5,v-52,9,7,16,.18),fin(u+8,v-48,8,7,13,-.27),
    fin(u-31,v-49,10,7,12,-.14));
  const pasture=.72*bell((u+27)/34)*bell((v-48)/24)+3*bell((u-51)/36)*bell((v-53)/26);
  // The western tooth splits the approach into a wooded hollow on the
  // inside of the turn and a walkable saddle south of the rock.
  const tooth=6*bell((u+86)/15)*bell((v+3)/18)+Math.max(
    fin(u+92,v+1,10,9,9,.32),fin(u+81,v+18,9,6,14,.22),
    fin(u+93,v+17,8,5,9,-.1),fin(u+84,v+8,9,8,15,-.23),
    fin(u+79,v-5,7,11,10,.18),fin(u+88,v-15,8,5,6,-.2));
  // The hook below the gate turns around a detached piece of the ridge.
  const spur=Math.max(fin(u-70,v-8,7,6,8,-.23),fin(u-81,v-4,10,7,12,.16));
  return hills*(1-pass)+pass*(saddle+north+base+towers+pasture+tooth+spur);
}
function segment(r,x,z){
  const dx=r.bx-r.x,dz=r.bz-r.z,u=x-r.x,v=z-r.z;
  const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz||1)));
  return Math.sqrt((u-dx*t)**2+(v-dz*t)**2);
}
// Prune once for the whole tile, including a one-vertex halo for edge normals.
// The nearest site can change by at most twice the radius relative to any other.
function sampler(id,cx,cz){
  const land=G.road.land(id),dock=G.road.wharf(id),world=G.road.origin(id).world;
  const channels=land.channels?.filter(s=>cx>s.left-32&&cx<s.right+32&&cz>s.top-32&&cz<s.bottom+32);
  let closest=Infinity;
  for(const a of land.sites)closest=Math.min(closest,Math.hypot(cx-a.x,cz-a.z));
  const sites=land.sites.filter(a=>Math.hypot(cx-a.x,cz-a.z)<closest+240);
  // Within a site's dry interior only the local tread can affect height.
  const reach=closest<575?45:360;
  const roads=land.roads.filter(r=>segment(r,cx,cz)<reach);
  return (x,z)=>{
    let d=Infinity,trail=Infinity,pad=1;
    for(const a of sites){
      const u=Math.abs(x-a.x),v=Math.abs(z-a.z),r=Math.sqrt(u*u+v*v);
      d=Math.min(d,r);
      if(r>125)continue;
      const kind=G.PLACES[a.id][4];
      if(kind==='city')pad=Math.min(pad,smooth(54,86,Math.max(u,v)));
      else if(kind==='wild')pad=Math.min(pad,smooth(13,a.id===4?20:36,Math.sqrt(u*u+(z-a.z+11)**2)));
      else pad=Math.min(pad,smooth(16,40,r));
    }
    for(const r of roads)trail=Math.min(trail,segment(r,x,z));
    const shore=Math.max(640-d,330-trail);
    if(shore<0||channels?.length&&G.road.inChannel(channels,x,z))return -.6;
    if(dock){
      const u=(x-dock.x)*dock.side,v=z-dock.z;
      if(u>5&&u<26&&v> -38&&v<12)return -.6;
      pad=Math.min(pad,smooth(44,72,Math.max(Math.abs(u),Math.abs(v))));
    }
    if(!pad)return 0;
    let sum=0,weights=0,lastProfile,lastHeight;
    for(const a of sites){
      const r=Math.sqrt((x-a.x)**2+(z-a.z)**2);
      if(r>=d+180)continue;
      const weight=1-smooth(0,180,r-d),p=profiles[G.PLACES[a.id][0]];
      weights+=weight;
      if(!p)continue;
      if(p!==lastProfile){
        lastProfile=p;
        lastHeight=p(x,z,trail,d);
      }
      sum+=weight*lastHeight;
    }
    let y=sum/weights*pad*smooth(0,36,shore);
    const H=G.hollows;
    if(H&&G.road.origin(id).world===H.origin.world){
      const u=x-H.origin.x,v=z-H.origin.z;
      if(u>-132&&u<50&&v>14&&v<166){
        for(const w of H.water){
          const edge=H.shore(w,u,v);
          if(edge<14){
            const bank=w.y+Math.max(-2.2,edge*.14);
            y=bank+(y-bank)*smooth(1,14,edge);
          }
        }
        const stream=H.brook(v);
        if(stream){
          const edge=Math.abs(u-stream.x)-stream.r;
          // Cut into the shore without raising the lake bed at either mouth.
          const bed=stream.y+Math.max(-.68,edge*.32);
          y=Math.min(y,bed)+(y-Math.min(y,bed))*smooth(1,6,edge);
        }
        for(const b of H.bridges){
          const d=Math.abs(u-b.x),e=Math.abs(v-b.z);
          if(d>3&&d<9&&e<5)y+=(b.y-y)*smooth(3,5,d)*(1-smooth(5,9,d))*(1-smooth(2,5,e));
        }
        // Level the adit, cart turnout and tent terrace.
        for(const [i,j,h,r] of [[-104,62,9,5],[-100,69,9,2.3],[-86,98,6,5]]){
          const d=Math.hypot(u-i,v-j);
          if(d<r+6)y=h+(y-h)*smooth(r,r+6,d);
        }
      }
    }
    if(G.startWater)y=G.startWater.bed(world,x,z,y);
    if(H?.mouthBed)y=H.mouthBed(world,x,z,y);
    return y;
  };
}
// Test the patrol footprint once per populated atlas cell. Use the surface
// function directly to avoid allocating mesh tiles in the realm simulation.
function footing(id,x,z,angle,reach){
  if(!G.startingZones?.[G.PLACES[id][0]])return true;
  const sample=sampler(id,x,z),a=Math.sin(angle),b=Math.cos(angle);
  const steps=Math.ceil(reach/2);
  for(let i=-steps;i<=steps;i++){
    const t=steps?i*reach/steps:0,u=x+a*t,v=z+b*t;
    const dx=sample(u+1,v)-sample(u-1,v),dz=sample(u,v+1)-sample(u,v-1);
    if(dx*dx+dz*dz>1.44)return false;
  }
  return true;
}
// A field's survey drives the gathering simulation. Find dry, level places
// for its physical deposits without changing slot IDs or timed orders.
function deposits(id,sites){
  if(!G.startingZones?.[G.PLACES[id][0]])return sites;
  const o=G.road.origin(id),placed=[],metres=.9144;
  function fits(x,y){
    const u=o.x+x*metres,v=o.z+5+y*metres;
    if(G.startWater.wet(o.world,u,v,1)||G.hollows.nearMouth(o.world,u,v,8))return false;
    if(placed.some(p=>(p.x-x)**2+(p.y-y)**2<25))return false;
    return footing(id,u,v,0,0);
  }
  for(const site of sites){
    let found=fits(site.x,site.y)?site:null;
    // Spiral out from the survey pin, staying inside the field query bounds.
    for(let i=1;!found&&i<=225;i++){
      const r=3*Math.sqrt(i),x=site.x+r*Math.sin(i*2.4),y=site.y+r*Math.cos(i*2.4);
      if(Math.abs(x)>90||Math.abs(y)>53||x*x+y*y<81)continue;
      if(fits(x,y))found={x,y};
    }
    placed.push(found||site);
  }
  return placed;
}
function grid(id,i,j){
  const key=G.road.origin(id).world+'/'+i+'/'+j;
  if(cache.has(key))return cache.get(key);
  const sample=sampler(id,i*32+16,j*32+16),a=new Float32Array(stride*stride);
  for(let v=-1,k=0;v<=n+1;v++)for(let u=-1;u<=n+1;u++)
    a[k++]=sample((i*n+u)*step,(j*n+v)*step);
  if(cache.size>=96)cache.delete(cache.keys().next().value);
  cache.set(key,a);
  return a;
}
// Match PlaneGeometry's two triangles, including the b-d diagonal.
function height(id,x,z){
  const i=Math.floor(x/32),j=Math.floor(z/32),a=grid(id,i,j);
  const u=(x-32*i)/step,v=(z-32*j)/step;
  const l=Math.min(39,Math.floor(u)),t=Math.min(39,Math.floor(v));
  const k=(t+1)*stride+l+1,f=u-l,g=v-t;
  return f+g<=1 ? a[k]*(1-f-g)+a[k+1]*f+a[k+stride]*g :
    a[k+stride+1]*(f+g-1)+a[k+1]*(1-g)+a[k+stride]*(1-f);
}
function local(id,x,z){
  const o=G.road.origin(id);
  const H=G.hollows,l=H?.level(id,x);
  if(l)return H.floor(l,x-l.base,z);
  if(H&&o.world===H.origin.world){
    const u=x+o.x-H.origin.x,v=z+o.z-H.origin.z;
    if(H.deck(u,v))return .99;
    const crossing=H.bridge(u,v);
    if(crossing)return crossing.y;
  }
  return height(id,x+o.x,z+o.z);
}
// Combat rings are horizontal meshes directly under the scene. Sample both
// rims after yaw and pulse scaling. Cached rings also serve non-atlas fights.
function groundRing(id,ring){
  const a=ring.geometry.attributes.position;
  if(id==null && !ring.userData.draped)return;
  const {x,z}=ring.position,base=id==null?0:local(id,x,z);
  const c=Math.cos(ring.rotation.y),s=Math.sin(ring.rotation.y);
  for(let i=0;i<a.count;i++){
    const u=a.getX(i)*ring.scale.x,v=a.getZ(i)*ring.scale.z;
    const y=id==null?0:local(id,x+c*u+s*v,z-s*u+c*v)-base;
    a.setY(i,y/ring.scale.y);
  }
  a.needsUpdate=true;
  ring.userData.draped=id!=null;
}
// Leave compact views, city lenses and existing player orbits alone.
function desktopPitch(at,w,h){
  const key=G.PLACE[at]?.z;
  if(!(w>=1100&&h>=650)||!profiles[key])return null;
  return key==='n_1' ? .34 : .17;
}
G.terrain={deposits,footing,region,saddleWalk,valeWeight,treeScale,desktopPitch,height,local,grid,stride,step,profiles,groundRing,glade};
}
