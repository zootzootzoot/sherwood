// Shared presentation surface. Simulation distances and saves stay in atlas metres.
{
const G=globalThis.WI, step=.8, n=40, stride=n+3, cache=new Map();
const smooth=(a,b,x)=>{
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return u*u*(3-2*u);
};
// Peak relief (m), ridge spacing (m), strike (radians), crest shape.
const profiles={
  n_1:[8,68,.46,1.45], // Elmwood Vale
};
function relief(p,x,z){
  const [h,w,angle,shape]=p;
  const c=Math.cos(angle),s=Math.sin(angle);
  const u=(x*c+z*s)/w,v=(z*c-x*s)/w;
  const fold=Math.sin(6.283*u+1.3*Math.sin(3*v)+.4*Math.sin(5*u+7*v));
  const crest=Math.pow(.5+.5*fold,shape);
  const spur=.5+.5*Math.cos(4*v-2*u+.67*Math.sin(10*u));
  const hummock=.5+.5*Math.sin(13*u+5*v)*Math.cos(14*v-3*u);
  return h*(crest*(.48+.38*spur)+.10*spur+.04*hummock);
}
function segment(r,x,z){
  const dx=r.bx-r.x,dz=r.bz-r.z,u=x-r.x,v=z-r.z;
  const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz||1)));
  return Math.sqrt((u-dx*t)**2+(v-dz*t)**2);
}
// Prune once for the whole tile, including a one-vertex halo for edge normals.
// The nearest site can change by at most twice the radius relative to any other.
function sampler(id,cx,cz){
  const land=G.road.land(id),dock=G.road.wharf(id);
  let closest=Infinity;
  for(const a of land.sites)closest=Math.min(closest,Math.hypot(cx-a.x,cz-a.z));
  const sites=land.sites.filter(a=>Math.hypot(cx-a.x,cz-a.z)<closest+240);
  const roads=land.roads.filter(r=>segment(r,cx,cz)<360);
  return (x,z)=>{
    let d=Infinity,trail=Infinity,pad=1;
    for(const a of sites){
      const u=Math.abs(x-a.x),v=Math.abs(z-a.z),r=Math.sqrt(u*u+v*v);
      d=Math.min(d,r);
      if(r>125)continue;
      const kind=G.PLACES[a.id][4];
      if(kind==='city')pad=Math.min(pad,smooth(54,86,Math.max(u,v)));
      else if(kind==='wild')pad=Math.min(pad,smooth(13,36,Math.sqrt(u*u+(z-a.z+11)**2)));
      else pad=Math.min(pad,smooth(16,40,r));
    }
    for(const r of roads)trail=Math.min(trail,segment(r,x,z));
    const shore=Math.max(640-d,330-trail);
    if(shore<0)return -.6;
    if(dock){
      const u=(x-dock.x)*dock.side,v=z-dock.z;
      if(u>5&&u<26&&v> -38&&v<12)return -.6;
      pad=Math.min(pad,smooth(44,72,Math.max(Math.abs(u),Math.abs(v))));
    }
    if(!pad)return 0;
    let sum=0,weights=0;
    for(const a of sites){
      const r=Math.sqrt((x-a.x)**2+(z-a.z)**2);
      if(r>=d+180)continue;
      const weight=1-smooth(0,180,r-d),p=profiles[G.PLACES[a.id][0]];
      weights+=weight;
      if(p)sum+=weight*relief(p,x,z);
    }
    // Broad cuts let the road climb without inheriting the steep ridge faces.
    return sum/weights*pad*smooth(0,36,shore)*(.17+.83*smooth(2,24,trail));
  };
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
  return height(id,x+o.x,z+o.z);
}
G.terrain={height,local,grid,stride,step,profiles};
}
