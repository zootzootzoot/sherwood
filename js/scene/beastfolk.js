// Tusks, grooming and headgear on the fitted Orc, Troll and Taurfolk.
(() => {
  const T=THREE, pi=Math.PI, sides=[-1,1];
  const dim=(c,k)=>c.map(x=>x*k);
  const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
  const mm=p=>p.map(v=>v*.001);
  const curvePoint=p=>new T.Vector3(...mm(p.slice(0,3)));
  window.WildHead=(K,ctx)=>{
    const {r,f,helm,skin,hair,trim,ivory,gold,bronze,rgb,sweep,pigment,face=0,style=0,detail=0,eye}=ctx;
    const h=new K(), bull=r==='horned', troll=r==='troll', orc=r==='orc';
    const sun=dim(gold,2.7), bone=dim(ivory,1.08);
    const iris=eye ? mix(sun,dim(eye,1.9),.79) : sun;
    const hard=helm && /^(m|p)$/.test(helm.arm);
    const line=(c,p,flat=.72,m=0)=>sweep(h,c,p.map(mm),flat,m);
    function ring(c,p,rad,gauge,rot=[0,0,0]) {
      h.add(new T.TorusGeometry(.001*rad,.001*gauge,6,20),c,.91,mm(p),rot);
    }
    function geom(c,points,idx,m=0) {
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));
      g.setIndex(idx);g.computeVertexNormals();h.add(g,c,m);
    }
    // Sections from chin to crown: height, breadth, rear plane, front plane,
    // squareness of the arc, and the lift of the two cheekbones.
    function sculpt(c,sections,m=0) {
      // Round section boundaries on organic surfaces without softening
      // the stamped metal rim or the ends of the jaw.
      if (!m) {
        const row=([y,x,b,z,r=.86,l=0])=>[y,x,b,z,r,l];
        const rows=sections.map(row);
        sections=[rows[0]];
        for(let j=1;j<rows.length-1;j++) {
          sections.push(mix(rows[j],rows[j-1],.19),mix(rows[j],rows[j+1],.19));
        }
        sections.push(rows[rows.length-1]);
      }
      const v=[],idx=[],steps=40;
      for(const [j,[y,w,back,front,round=.86,lift=0]] of sections.entries()) {
        for(let i=0;i<steps;i++) {
          const a=i*2*pi/steps;
          const shape=q=>Math.sign(q)*Math.pow(Math.abs(q),round);
          const z=shape(Math.cos(a)), x=shape(Math.sin(a));
          v.push(.001*x*w,.001*(y+lift*x*x),.0005*(front+back+(front-back)*z));
          const p=j*steps+i,q=j*steps+(i+1)%steps;
          if(j) idx.push(p-steps,q-steps,q,p-steps,q,p);
        }
      }
      geom(c,v,idx,m);
    }
    // Parallel-transport rings keep a tightly curved or inward-hooking horn
    // round all the way to the point. Radius follows the artist's stations.
    function horn(path,color,groove=0) {
      const curve=new T.CatmullRomCurve3(path.map(curvePoint));
      const count=(path.length-1)*3, steps=10;
      const {normals,binormals}=curve.computeFrenetFrames(count,false);
      const v=[],idx=[];
      for(let j=0;j<=count;j++) {
        const u=j/count, p=curve.getPointAt(u), t=curve.getUtoTmapping(u)*(path.length-1);
        const k=Math.min(path.length-2,Math.floor(t));
        const radius=.001*((1-t+k)*path[k][3]+(t-k)*path[k+1][3])*(1+groove*(1-u)*Math.cos(52*u));
        for(let i=0;i<steps;i++) {
          const angle=i*2*pi/steps;
          const pt=p.clone().addScaledVector(normals[j],radius*Math.cos(angle)).addScaledVector(binormals[j],radius*Math.sin(angle));
          v.push(...pt.toArray());
          const a=j*steps+i,b=j*steps+(i+1)%steps;
          if(j)idx.push(a-steps,b-steps,a,a,b-steps,b);
        }
      }
      geom(color,v,idx);
    }
    function mirrored(s) {
      return (c,path,flat,m)=>line(c,path.map(([x,y,z,w])=>[x*s,y,z,w]),flat,m);
    }
    function plait(s,x,y,z,len,base) {
      const stroke=mirrored(s);
      stroke(dim(hair,.7),[[x*.57,y+42,z*.54,base*1.6],[x*.91,y+17,z*.89,base*1.4],[x,y,z,base],[x+8,y-len*.62,z+8,base*.8],[x+4,y-len,z+18,.2]]);
      for(let j=0;j<6;j++) {
        const side=j%2?1:-1,t=j/7,drift=9*Math.sin(t*pi);
        stroke(dim(hair,1+.28*side),[[x+drift+side*base*.3,y-len*t,z+15*t,base*(1-.44*t)],
          [x+drift-side*base*.36,y-len*(t+.103),z+15*t+8,base*(.71-.32*t)],
          [x+drift-side*base*.23,y-len*(t+.184),z+15*t+10,1]]);
      }
      ring(bronze,[s*(x+5),y-len*.75,z+15],base*.67,4,[pi*.5,0,0]);
    }
    if(!bull) {
      const width=(f?.909:1)*[1,1.07,.924,1.017][face];
      // Troll tusks are part of the mesh.
      if(orc) for(const s of sides) {
          if(f){
            const u=s*24*width;
            horn([[u,51,77,4],[u,55,90,5],[u,61,98,4],[u,69,102,2.7],[u,detail===2?85:74,102,.1]],bone);
            continue;
          }
          // Start inside the oral crease. Only the crown clears the upper lip.
          const x=39*width,tip=[119,108,133,123][detail],out=[43,42,43,51][detail]*width;
          horn([[s*x,82,135,5],[s*x,83,150,7],[s*x,89,159,9],
            [s*x,96,164,8],[s*out,(96+tip)*.5,166,5],[s*out,tip,163,.2]],bone);
          mirrored(s)(mix(skin,rgb(0x72382c),.16),[
            [0,73,164,1],[20*width,73,162,3],[32*width,75,159,5],
            [x,77,157,6],[47*width,76,148,4],[60*width,72,129,.1]],.9);
          if(detail===2)ring(bronze,[s*x,99,164],8,1.6,[0,0,0]);
      }
      if(!helm) {
        const hairStart=h.p.length;
        const crest=troll ? style!==2 : style===1, braid=style===2 || f;
        if(!troll && style===0){
          if(f){
            const crown=new T.SphereGeometry(1,40,16,0,pi*2,0,1.48);
            h.add(crown,hair,0,[0,.114,-.022],[-.57,0,0],[.113,.132,.127]);
            for(const s of sides)line(hair,[[s*84,129,69,14],[s*93,162,61,23],[s*76,205,22,26],[s*31,237,-19,23],[0,247,-42,6]]);
          }
          // Tied crown. Let the natural brow and ears break the outline.
          for(let i=-3;i<=3;i++){
            const x=i*13;
            line(dim(hair,1+.16*Math.cos(i*3)),[[x,220,31,15],[x,248,7,16],[x*.54,270,-28,19],[x*.35,310,-54,18],[x*1.16,296,-104,14],[x*1.44,235,-164,8],[x*1.13,150,-186,.1]],.84);
          }
          ring(gold,[0,275,-31],36,6,[pi/2,0,0]);
        } else if(crest) {
          line(hair,[[0,175,92,13],[0,215,68,39],[0,241,-12,48],[0,207,-83,41],[0,139,-108,32],[0,94,-98,12]],1);
          const height=style===1?95:style===3?51:131;
          for(let j=0;j<13;j++) {
            const a=j/12, x=Math.sin(j*1.7)*29+(f?34:0);
            const y=194+59*Math.sin(a*pi)-85*a*a, z=88-a*205;
            const lift=height*(1-.81*a)*(f?.81:1)+Math.sin(j*4)*21;
            line(dim(hair,.89+.27*Math.cos(j*4)),[[0,y-26,z,26],[x*.34,y+38,z-8,37],
              [x*.8+19,y+lift*.78,z-21-a*38,26],[x*1.03+25,y+lift+14,z-73-a*38,16],[x*1.44,y+lift+31,z-103-a*43,.2]],.84);
          }
        } else if(style!==3) {
          const cap=new T.SphereGeometry(1,24,12,0,pi*2,0,1.27);
          h.add(cap,hair,0,[0,.147,-.021],[-.43,0,0],[.128*width,.134,.161]);
          for(let j=-5;j<=5;j++) {
            const x=j*18*width,d=Math.abs(j);
            line(dim(hair,1+.21*Math.sin(j*4)),[[x,189-d*4,119-d*7,2],[x,237-d*5,82,29],[x*.74,259-d*4,-8,27],
              [x*.44,236,-88,25],[x*.12,228,-147,8]],.96);
          }
          if(style===0 && f) {
            line(hair,[[-77,195,79,17],[-33,259,96,39],[47,277,72,42],[98,234,86,30],[89,177,105,.1]],1);
          } else if(style===0) {
            line(hair,[[0,235,-112,37],[0,303,-117,33],[0,317,-178,42],[0,258,-234,33],[0,104,-211,.1]],1);
            ring(gold,[0,276,-116],34,6,[pi/2,0,0]);
          }
        }
        for(let j=hairStart;j<h.p.length;j+=3){
          h.p[j+1]+=f?.017:.027;h.p[j+2]-=.014;
        }
        if(braid) for(const s of sides) plait(s,(troll?91:110)*width,157,52,f?225:161,17);
      }
    }
    if(helm) {
      const c=pigment(helm), rad=bull?151:orc?128:111, y=bull?209:185;
      const depth=bull?165:146;
      sculpt(c,[[y,rad,-depth,depth],[y+36,rad*.98,-depth*.97,depth*.91],
        [y+84,rad*.75,-depth*.77,depth*.59],[y+107,rad*.41,-depth*.4,depth*.24],[y+114,1,-8,-5]],hard?.88:.08);
      for(const s of sides) {
        const stroke=mirrored(s);
        stroke(trim,[[0,y-13,depth+4,9],[rad*.6,y+2,depth*.83,9],[rad,y+3,0,9],[rad*.72,y+1,-depth*.72,9],[0,y,-depth,9]],1,.9);
        if(hard) stroke(c,[[rad*.76,y+11,depth*.61,18],[rad*.89,y-25,depth*.6,22],[rad*.98,y-87,depth*.44,2]],.74,.84);
        else stroke(c,[[rad*.65,y+11,depth*.69,26],[rad,y-49,18,29],[rad*.98,y-161,28,32],[rad*1.15,-43,107,.3]]);
      }
      line(trim,[[0,y-23,depth+8,7],[0,y+43,depth*.93,8],[0,y+106,depth*.39,9],[0,y+117,-19,6]],.93,.8);
      h.add(new T.OctahedronGeometry(.026),helm.q>=3?iris:trim,.45,[0,y*.001+.007,depth*.001+.016],undefined,[.74,1,.59]);
    }
    for(let i=0;i<h.k.length;i++) if(h.k[i]===3)h.k[i]=4;
    return h;
  };
})();
