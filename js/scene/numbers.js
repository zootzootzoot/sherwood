// Give simultaneous events separate tracks. Every track moves at the same
// speed, so a late heal cannot catch the XP or damage ahead of it.
window.CombatNumbers = (camera, container, calm) => {
  const point=new THREE.Vector3(), pool=[];
  let box;
  const reset=()=>{
    for(const n of pool)n.b.remove();
    pool.length=0;
  };
  const show=(text,p,cls='',color='',size=0)=>{
    const target=container();
    if(!target)return;
    if(target!==box){reset();box=target;}
    point.copy(p).project(camera);
    if(!Number.isFinite(point.x+point.y)||Math.abs(point.z)>1)return;
    const w=innerWidth,h=innerHeight;
    const critical=cls==='crit'||cls==='heavy';
    const width=Math.min(w-18,Math.max(52,(size||(critical?48:25))*(String(text).length*.67+1)*1.34));
    const ht=critical?76:Math.max(40,(size||25)*1.5);
    const pad=width/2+8;
    const x=Math.max(pad,Math.min(w-pad,(point.x*.5+.5)*w));
    const y=Math.max(86+ht/2,Math.min(h-ht/2-32,(.5-point.y*.5)*h-20));
    const live=pool.filter(n=>n.t<1.15);
    const free=cy=>live.every(n=>Math.abs(n.x-x)>(n.width+width)/2 ||
      Math.abs(cy-n.y+n.t*n.speed)>(n.ht+ht)/2);
    let row;
    for(const off of [0,-1,1,-2,2,-3,3,-4,4]){
      const cy=y+off*(ht+8);
      if(cy>=78+ht/2 && cy<h-ht/2-35 && free(cy)){row=cy;break;}
    }
    // Retire stale text first if a catch-up tick fills the whole lane.
    if(row==null){
      const crowded=live.filter(n=>Math.abs(n.x-x)<=(n.width+width)/2);
      const oldest=crowded.sort((a,b)=>b.t-a.t)[0];
      row=oldest?Math.max(78+ht/2,oldest.y-oldest.t*oldest.speed):y;
      for(const n of crowded)if(Math.abs(row-n.y+n.t*n.speed)<=(n.ht+ht)/2){
        n.t=2;n.b.style.opacity=0;
      }
    }
    let n=pool.find(n=>n.t>=1.15);
    if(!n){
      if(pool.length>=18)n=pool.reduce((a,b)=>a.t>b.t?a:b);
      else{
        n={b:document.createElement('b')};
        box.append(n.b);pool.push(n);
      }
    }
    Object.assign(n,{t:0,x,y:row,width,ht,speed:calm()?0:54});
    n.b.textContent=text;
    n.b.className=cls;
    n.b.style.color=color;
    n.b.style.fontSize=size?size+'px':'';
    n.b.style.opacity=0;
  };
  const draw=dt=>{
    for(const n of pool){
      if(n.t>=1.15)continue;
      n.t+=dt;
      const scale=calm()?1:1+.32*Math.max(0,1-n.t/.13)**2;
      n.b.style.transform=`translate(${n.x}px,${n.y-n.speed*n.t}px) translate(-50%,-50%) scale(${scale}) rotate(var(--lean,0deg))`;
      n.b.style.opacity=Math.max(0,Math.min(1,(1.15-n.t)*3.4));
    }
  };
  return {show,draw,reset};
};
