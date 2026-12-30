// Hand-shaped profiles in millimetres, centered between the jaw hinges.
// Every species has its own cranial sections, silhouette and face landmarks.
(() => {
  const T=THREE, pi=Math.PI, sides=[-1,1];
  const dim=(c,k)=>c.map(x=>x*k);
  const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
  const mm=p=>p.map(v=>v*.001);
  const curvePoint=p=>new T.Vector3(...mm(p.slice(0,3)));
  window.WildHead=(K,ctx)=>{
    const {r,f,helm,skin,hair,trim,ink,ivory,gold,bronze,rgb,sweep,pigment,face=0,style=0,detail=0,eye}=ctx;
    const h=new K(), bull=r==='horned', troll=r==='troll', orc=r==='orc';
    const shade=dim(skin,.45), dark=dim(skin,.22), ridge=dim(skin,1.22), black=rgb(0x120e13);
    const sun=dim(gold,2.7), bone=dim(ivory,1.08), tawny=rgb(0xa26b36);
    const iris=eye ? mix(sun,dim(eye,1.9),.79) : sun;
    const hard=helm && /^(m|p)$/.test(helm.arm);
    const line=(c,p,flat=.72,m=0)=>sweep(h,c,p.map(mm),flat,m);
    function oval(c,p,radii,rot,m=0) {
      h.add(new T.SphereGeometry(1,12,8),c,m,mm(p),rot,mm(radii));
    }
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
      // Paint the cheek planes, warm the muzzle and cool the temple hollows.
      const start=h.c.length;
      geom(c,v,idx,m);
      if(c===skin||c===paleFur||c===ridge) for(let i=start;i<h.c.length;i+=3){
        const x=Math.abs(h.p[i]), y=h.p[i+1], z=h.p[i+2];
        const cheek=Math.exp(-((x-.075)**2+(y-.088)**2)*910)*Math.min(1,Math.max(0,z*8));
        const light=.75+.22*Math.min(1,Math.max(0,y*7))+.14*Math.cos(x*24);
        h.c[i]*=light+.45*cheek;
        h.c[i+1]*=light-.11*cheek;
        h.c[i+2]*=light+.13*(1-y*4);
      }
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
    // Fit paint to the outermost skin triangle at each sample. The points
    // are projected after the cheekbones, before the tusks and braids.
    function paint(c,x,y,w,dx,dy) {
      const pts=[],idx=[],a=h.p;
      function depth(u,v){
        let max=0;
        for(let t=0;t<a.length;t+=9){
          const x=a[t],y=a[t+1],x1=a[t+3]-x,y1=a[t+4]-y,x2=a[t+6]-x,y2=a[t+7]-y;
          const det=x1*y2-x2*y1;
          if(Math.abs(det)<1e-10) continue;
          const b=((u-x)*y2-(v-y)*x2)/det,d=((v-y)*x1-(u-x)*y1)/det;
          if(b>=0 && d>=0 && b+d<=1)max=Math.max(max,(1-b-d)*a[t+2]+b*a[t+5]+d*a[t+8]);
        }
        return max+.0016;
      }
      for(let j=0;j<=12;j++) for(let i=-1;i<=1;i++){
        const t=j/12,u=.001*(x+t*dx+i*w*(1-t*t)),v=.001*(y+t*dy);
        pts.push(u,v,depth(u,v));
        const k=j*3+i+1;
        if(i>-1&&j)idx.push(k-4,k-1,k,k-4,k,k-3);
      }
      geom(c,pts,idx);
    }
    function gaze(s,x,y,z,width,slant) {
      const stroke=mirrored(s), a=width*(f?.535:.5), lift=slant*(f?.54:1);
      oval(shade,[s*x,y,z-17],[a+6,19,25],[0,s*.39,s*lift*.017]);
      if(f) stroke(black,[[x-a*.86,y+2,z+7,1],[x,y+9,z+11,4],[x+a*.76,y+9,z,4],[x+a+12,y+20,z-11,.1]]);
      stroke(black,[[x-a-7,y-lift+1,z-3,1],[x-a*.4,y-1,z,16],[x+a*.42,y+3,z-5,16],[x+a+7,y+lift+5,z-21,.4]]);
      stroke(iris,[[x-a,y-lift+1,z+6,.3],[x-a*.28,y,z+11,8.7],[x+a*.45,y+4,z+5,8.1],[x+a,y+lift,z-8,.3]],.85);
      oval(black,[s*(x-4),y+1,z+17],[4.6,7.6,2.8]);
      oval(dim(ivory,3),[s*(x-4)+2,y+5,z+20],[1.9,1.8,1.6]);
      stroke(ridge,[[x-a-3,y-10,z-6,.1],[x,y-15,z,6],[x+a*.64,y-9,z-7,7],[x+a+11,y+12,z-28,.3]]);
    }
    function ear(s,root,tip,width,droop) {
      // Separate colored inset on the forward edge of a folded ear.
      const stroke=mirrored(s), [x,y,z]=root,[u,v,w]=tip;
      const a=x+(u-x)*.35,b=y+(v-y)*.35+droop;
      stroke(skin,[[x,y,z,width*.63],[a,b,z-11,width],[u-(u-x)*.22,v+droop,w+13,width*.48],[u,v,w,.3]],.54);
      stroke(mix(shade,rgb(0x964640),.35),[[x+11,y-4,z+10,2],[a,b-1,z-9+width*.5,width*.53],[u-8,v,w+10,.2]],.24);
      stroke(ridge,[[x,y+width*.6,z+4,.2],[a,b+width*.82,z-5,6],[u,v,w+1,.3]]);
      if(f || s===-1) {
        ring(gold,[s*a,b-width*.82,z-5],12,3.6,[0,.36*s,0]);
        if(f) oval(bronze,[s*a,b-width*.82-15,z-4],[4,7,4],undefined,.85);
      }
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
    const paleFur=mix(skin,ivory,f?.56:.32);
    if(bull && !ctx.fitted) {
      const width=[1,1.075,.913,1.03][face]*(f?.918:1), nose=face===1?14:face===2?-10:0;
      const pale=paleFur, muzzle=mix(ink,skin,.28);
      sculpt(skin,[
        [-8,34,-41,134],[3,72,-76,189],[44,103,-101,201,.88,9],[95,118,-134,180,.92,12],
        [132,132,-142,146,.83,9],[178,141,-138,136,.91,8],[236,119,-102,122],[269,67,-56,83],[282,1,11,14]
      ].map(([y,w,...a])=>[y,w*width,...a]));
      // Broad nasal bridge, pale jowls and a wet, cleft muzzle.
      sculpt(pale,[
        [-2,31,96,193],[10,74,96,231+ nose],[35,98,99,251+nose,.77],[74,100,92,247+nose,.84],
        [107,79,95,212,.95],[141,42,83,170],[178,29,91,144],[192,1,100,103]
      ]);
      sculpt(muzzle,[[21,45,184,235+nose],[35,86,175,268+nose,.72],[59,91,182,276+nose,.83],
        [83,64,179,265+nose],[92,35,203,233+nose],[93,2,211,216]]);
      line(black,[[0,25,263+nose,1],[0,49,278+nose,2.5],[0,77,268+nose,.1]]);
      for(const s of sides) {
        const stroke=mirrored(s);
        oval(black,[s*49,56,266+nose],[20,10,7],[.08,.45*s,.41*s]);
        stroke(dim(pale,.38),[[25,69,268+nose,1],[44,72,272+nose,5],[64,65,260+nose,5],[69,51,253+nose,.1]]);
        stroke(black,[[0,22,248+nose,2],[58,20,232+nose,3],[85,30,198+nose,.1]]);
        gaze(s,76*width,147,139,57,8);
        stroke(pale,[[40,144,161,2],[58,127,163,9],[86,121,134,7],[105,136,113,.2]]);
        for(let j=0;j<3;j++) oval(dim(pale,.52),[s*(65+j*6),95-j*6,201+j*3],[3,3,3]);
        stroke(hair,[[25,173,145,10],[68*width,175,141,f?16:21],[109*width,188,113,21],[143*width,187,57,3]]);
        ear(s,[105*width,137,3],[222,127,-61],33,-9);
        // Long guard hairs on the cheeks transition into a mane at the nape.
        for(let j=0;j<6;j++) {
          const z=109-j*40, x=(109+17*Math.sin(j*.74))*width;
          stroke(dim(hair,.83+.13*Math.cos(5*j)),[[x-15,160,z,31],[x,102,z+8,37],[x+5,49,z+15,24],[x+16,7-14*j,z+21,.4]]);
        }
        if(f || style===2) plait(s,122,117,66,189,18);
      }
      const horns=[
        [[92,197,3,55],[161,214,6,45],[233,244,17,32],[267,291,47,17],[271,357,80,.2]],
        [[91,203,0,51],[169,207,8,44],[222,192,47,29],[255,199,93,18],[252,249,161,.1]],
        [[99,202,0,54],[149,236,2,43],[172,274,14,31],[166,323,25,16],[145,362,24,.2]],
        [[92,203,0,49],[165,227,6,45],[219,208,33,36],[234,161,56,26],[206,123,102,13],[166,142,123,.1]]
      ][detail];
      for(const s of sides) {
        const path=horns.map(([x,y,z,r])=>[s*(x*(f?.889:1)),y,z,r*(f?.77:1)]);
        horn(path,detail===1?dim(tawny,.66):bone,.047);
        const [x,y,z,gauge]=path[1], slope=detail===2?.718:detail===0?.326:.025;
        ring(bronze,[x,y,z],gauge+2,7,[0,pi/2,-s*slope]);
        ring(gold,[x+s*9,y+9*slope,z],gauge,3,[0,pi/2,-s*slope]);
      }
      if(!helm) for(let j=-5;j<=5;j++) {
        const x=j*20,d=Math.abs(j), shag=style===1?42:style===3?-19:0;
        line(dim(hair,.91+.22*Math.cos(j*3)),[[x,211,-114,24],[x*1.08,259+shag-d*3,-53,35],
          [x*.86+19,285+shag-d*5+15*Math.sin(j*4),59,38],[x*.72+21,247-d*5,127,28],[x*.83+4,193+d*5-14*Math.sin(j*3),148,.3]],.91);
      }
      if(!f) {
        for(let j=-3;j<=3;j++) line(dim(hair,1+.15*Math.sin(j)),[[j*13,19,172,16],[j*12,-29,194,24],[j*8,-95+12*Math.abs(j),211,.3]]);
      }
      if(detail!==2) {
        const radius=f?20:29;
        ring(gold,[0,47-radius,278+nose],radius,f?4:5,[-.41,0,0]);
        oval(gold,[0,45,268+nose],[8,5,7],undefined,.91);
      }
      // A white blaze along the long plane from poll to bridge.
      line(mix(pale,ivory,.44),[[4,211,144,14],[-2,173,152,18],[5,142,171,12],[-4,115,207,7],[1,97,227,.1]],.63);
      if(f) for(const s of sides) {
        const stroke=mirrored(s);
        stroke(hair,[[87,220,80,17],[108,177,111,21],[127,112,101,23],[146,39,90,18],[152,-26,109,1]]);
        ring(bronze,[s*141,58,93],20,4,[pi/2,0,0]);
      }
      if(face===3) for(const s of sides) mirrored(s)(ivory,[[38,129,178,9],[46,107,204,8],[67,90,213,1]]);
    } else if(!bull) {
      const width=(f?.909:1)*[1,1.07,.924,1.017][face], jaw=(troll?69:104)*width*(f?.84:1);
      // A long, narrow profile and hooked bridge for the highland clans.
      // The lowland profile has a deep mandible and projecting lower lip.
      const sections=troll ? [
        [-9,27,-1,136],[4,jaw*.77,-34,161],[37,jaw,-78,164,.79,4],
        [77,87,-97,128,.93,2],[111,102,-111,111,.78,9],[136,94,-115,119],
        [172,95,-117,126],[213,89,-109,103],[254,57,-80,70],[267,2,-20,-14]
      ] : [
        [-12,41,-7,112],[-1,jaw*.82,-47,166,.62],[27,jaw,-79,183,.67,6],
        [63,jaw*1.04,-99,159,.68],[99,118,-105,137,.77,7],[132,115,-118,124,.84],
        [178,119,-112,139,.86],[219,107,-98,112],[244,76,-74,85],[260,1,10,14]
      ];
      if(!ctx.fitted){
      sculpt(skin,sections.map(([y,w,b,z,...args])=>[y,w===jaw||w===jaw*.77||w===jaw*.82||w===jaw*1.04?w:w*width,b,z,...args]));
      const lip=mix(shade,rgb(0x803e33),.41), mouthZ=troll?167:179;
      const brow=troll?131:130;
      for(const s of sides) {
        const stroke=mirrored(s), x=(troll?46:53)*width;
        gaze(s,x,brow,troll?118:131,troll?48:55,troll?11:8);
        oval(skin,[s*x,160,troll?102:115],[x*.97,24,34],[0,s*.38,.19*s]);
        stroke(ridge,[[9,f?157:144,troll?141:148,8],[x*.7,f?165:151,troll?137:147,f?10:18],
          [x*1.41,166,troll?111:126,17],[x*1.92,171,76,3]],1);
        stroke(dim(hair,.72),[[13,f?161:149,troll?152:158,3],[x*.78,f?170:156,troll?149:157,f?5:9],
          [x*1.43,171,troll?122:139,7],[x*1.98,179,83,.1]]);
        oval(dim(skin,1.08),[s*x*1.24,98,troll?82:103],[36,20,23],[0,s*.5,s*.28]);
        if(troll) ear(s,[78*width,123,-2],[226,245,-133],34,0);
        else ear(s,[95*width,117,-3],[177,185,-82],37,-7);
        stroke(lip,[[0,57,mouthZ-5,6],[26,56,mouthZ-9,6],[jaw*.64,49,mouthZ-20,6],[jaw*.95,53,106,.2]],1);
        stroke(black,[[0,52,mouthZ+1,2.4],[29,52,mouthZ-3,3],[jaw*.72,47,mouthZ-16,3],[jaw,49,108,.1]]);
        stroke(shade,[[0,43,mouthZ+1,6],[22,43,mouthZ,7],[jaw*.75,40,mouthZ-16,.6]]);
        // Upper cheek pigment / ritual stripes change with the face, not hair dye.
        if(face===1 || face===3 || troll) for(let j=0;j<2;j++) {
          const x0=x*1.11+j*12;
          paint(face===3 || troll ? ivory : rgb(0x983122),s*x0,106-j*3,4.8,s*(troll?-5:6),j?-26:-36);
        }
      }
      const snout=troll?[202,221,194,215][face]:[177,187,170,181][face];
      if(troll) sculpt(ridge,[[57,2,167,snout-14],[67,15,149,snout],[86,23,111,snout-4],
        [116,19,99,snout-36],[148,21,98,146],[171,9,98,125]]);
      else sculpt(ridge,[[70,17,122,snout-14],[80,36,107,snout,.61],
        [97,38,106,snout-2,.71],[129,24,103,154],[156,21,113,149],[175,9,111,139]]);
      }
      for(const s of sides) {
        const x=troll?22:31,z=troll?167:162;
        if(!ctx.fitted)oval(skin,[x*s,84,z],[15,12,17]);
        if(!ctx.fitted)oval(black,[x*s,79,z+13],[8,4,5],[0,0,s*.34]);
        if(ctx.fitted){
          if(troll)continue; // Both tusks are part of the scan.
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
          continue;
        }
        const root=jaw*(troll?.51:.57);
        const high=(troll?91:56)*(f?.68:1)*[1,.70,1.11,.91][detail];
        const spread=(troll?82:36)*[1,.85,.89,1.22][detail];
        const g=(troll?19:16)*(f?.69:1);
        const z0=(troll?167:179)-13;
        // The roots disappear into the lower lip. The cheekward bend happens
        // low, so even a long tusk stays outside the eye in three-quarter view.
        const path=[[root-16,25,z0-31,g*.8],[root,41,z0-6,g],[root+spread*.25,troll?42:54,z0+17,g*.84],
          [root+spread*.69,(troll?35:55)+high*.20,z0+26,g*.69],[root+spread,(troll?40:55)+high*.56,z0+26,g*.41],
          [root+spread*(troll?1.08:.96),(troll?39:55)+high,z0+(troll?-7:6),.1]];
        horn(path.map(([x,y,z,w])=>[x*s,y,z,w]),bone);
        if(detail===2 || (troll && detail===0)) ring(bronze,[s*path[3][0],path[3][1],path[3][2]],g*.7,3,[pi/2,-s*.78,0]);
      }
      if(orc && !f && !helm && style!==3 && !ctx.fitted) {
        for(let i=-2;i<=2;i++) line(hair,[[i*12,15,171-Math.abs(i)*5,8],[i*12,-1,172-Math.abs(i)*5,13],[i*4,-54,168,.2]]);
        ring(bronze,[0,-26,170],17,4,[pi/2,0,0]);
      }
      if(!helm) {
        const hairStart=h.p.length;
        const crest=troll ? style!==2 : style===1, braid=style===2 || f;
        if(ctx.fitted && !troll && style===0){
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
        if(ctx.fitted)for(let j=hairStart;j<h.p.length;j+=3){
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
