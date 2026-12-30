// Armor and tailoring, in joint space. Profiles are [height, half width, half depth].
// The same pattern makes the body, the edging and the inset panels follow each
// other on every race, even at the narrowest waist and widest shoulder span.
(() => {
  const T = THREE, pi = Math.PI, sides = [-1,1];
  const ink = [.028,.024,.036], hide = [.116,.054,.027], brass = [.61,.327,.085];
  const tint = (c,t) => c.map(v=>v*t);
  const cabochon = (k,c,p,s,r) => k.add(new T.OctahedronGeometry(1),c,.17,p,r,s);
  const ball = (k,c,m,p,s,r) => k.add(new T.SphereGeometry(1,10,7),c,m,p,r,s);
  // A panel can end in a point, and its hem and piping have the same fluting.
  function panel(k,color,metal,rows,opt={}) {
    const {start=-pi,arc=2*pi,pleats=0,fall=0,pos,rot,slices=24}=opt;
    const xyz=[],uv=[],faces=[];
    for(let j=0;j<rows.length;j++) {
      const [y,rx,rz=rx,offset=0,turn=0] = rows[j];
      for(let i=0;i<=slices;i++) {
        const u=i/slices, t=start+arc*u+turn;
        const r=1+pleats*(Math.cos(12*t)*.69+Math.sin(24*t)*.29);
        xyz.push(rx*Math.sin(t)*r,y-fall*(1-Math.abs(2*u-1)),rz*Math.cos(t)*r+offset);
        uv.push(t*rx,y);
        if(i && j) {
          const d=j*(slices+1)+i, b=d-slices-1;
          faces.push(b-1,b,d,b-1,d,d-1);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(faces); g.computeVertexNormals();
    k.add(g,color,metal,pos,rot);
  }
  // The warden's half-cloak pins at the right breast. Each station describes
  // a cut from the heavy outer hem, over the shoulder, to the nape.
  function mantle(k,f) {
    const wool=[.012,.142,.15], selvedge=[.049,.262,.233], wax=[.76,.49,.211];
    const cut=[
      [.142,.397,.201, .143,.473,.18, .088,.543,.092],
      [.004,.332,.251, .003,.451,.218, .012,.534,.129],
      [-.166,.279,.218, -.126,.452,.202, -.072,.552,.121],
      [-.316,.245,.161, -.234,.478,.149, -.133,.575,.072],
      [-.424,.229,.051, -.319,.491,.07, -.159,.599,.004],
      [-.418,.206,-.095, -.31,.499,-.079, -.143,.613,-.066],
      [-.326,.162,-.205, -.236,.457,-.172, -.101,.617,-.139],
      [-.167,.125,-.243, -.135,.404,-.228, -.046,.611,-.174],
      [.014,.137,-.269, .013,.396,-.237, .033,.604,-.163],
      [.169,.206,-.226, .119,.422,-.201, .102,.59,-.132],
      [.249,.339,-.137, .216,.477,-.125, .128,.568,-.065],
      [.223,.451,.015, .185,.506,.01, .119,.56,.012],
      [.196,.432,.133, .168,.483,.107, .108,.554,.058]
    ];
    const V=(...p)=>new T.Vector3(...p);
    const curves=[0,3,6].map(j=>new T.CatmullRomCurve3(cut.map(row=>V(...row.slice(j,j+3))),true));
    const start=k.k.length, n=78;
    const rings=[];
    for(let i=0;i<=n;i++){
      const u=i/n,t=u*2*pi;
      const [foot,mid,neck]=curves.map(c=>c.getPoint(u));
      const out=V(foot.x,0,foot.z).normalize();
      const swing=Math.sin(t*8-.3)*.015+Math.sin(13*t+.8)*.009+Math.cos(21*t)*.007;
      // The pin takes the strain at station zero. Across the shoulder
      // the main fold lengthens and runs down into the heavy outer hem.
      const bell=(x,w)=>Math.exp(-x*x/(w*w));
      const dist=t>pi?t-2*pi:t;
      const pin=bell(dist,.39), left=bell(t-1.67,.97);
      foot.addScaledVector(out,swing);
      foot.y-=left*(f?.063:.042);
      mid.addScaledVector(out,.39*swing+.011);
      mid.y-=left*(f?.016:.006);
      neck.y+=Math.sin(t-.7)*(f?.016:.009);
      const arc=new T.CatmullRomCurve3([foot,mid,neck]);
      const load=(f?.51:.62)-left*(f?.383:.49)+.041*Math.sin(3*t+.3);
      const ridge=bell(dist-.72,1.86);
      const row=[];
      const h=[0,0,0,.032,.054,.083];
      for(let i=0;i<=28;i++)h.push(.107+i*.0293);
      h.push(.958,1,1,1,.82);
      h.forEach((v,j)=>{
        const seam=j<5?[-.012,-.008,.002,.004,.004][j]:j>=37?[-.011,-.023,-.049][j-37]:.003;
        const fall=j===0?.017:j===38?-.025:0;
        const x=v-load;
        const tuck=bell(x,.095)*.032-bell(x+.092,.041)*.012;
        const gather=v-.855+.109*dist;
        const crease=(.034*bell(gather,.07)-.009*bell(gather+.07,.033))*bell(dist-.49,.73);
        const tail=.028*bell(t-1.97+.46*v,.134)*bell(v,.59);
        const drop=v-.75+.071*Math.cos(2*t+.72);
        const curl=(.039*bell(drop,.081)-.007*bell(drop+.075,.043))*bell(t-4.18,1.11);
        const loose=(tuck*ridge+tail+crease+curl)*Math.sin(Math.min(1,(1-v)*4)*pi/2);
        const p=arc.getPoint(v).addScaledVector(out,seam+loose);
        p.y+=fall+.019*Math.sin(2*t+v)*Math.sin(pi*v)-.034*left*bell(x,.19);
        const tension=pin*(1-Math.pow(v,4));
        p.lerp(V(.123,.428+.034*(v-.36),.217),.91*tension);
        row.push(p);
      });
      rings.push(row);
    }
    rings[n]=rings[0];
    const shades=Array.from({length:rings[0].length-1},(_,i)=>i<=3?[.39,.63,.8,1][i]:i<36?.96:i===36?.72:.4);
    // Continuous normals across dart and cuff colour changes.
    const points=[],uv=[],idx=[],m=shades.length+1;
    rings.forEach((row,i)=>row.forEach((p,j)=>{
      points.push(...p.toArray());
      uv.push(1.8*i/n,.44*j/m);
      const b=i*m+j;
      if(i&&j)idx.push(b-m-1,b-m,b,b-m-1,b,b-1);
    }));
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    // The weave has a UV seam here, but the cloth itself is sewn closed.
    const normal=g.attributes.normal;
    for(let j=0;j<m;j++){
      const v=V().fromBufferAttribute(normal,j).add(V().fromBufferAttribute(normal,n*m+j)).normalize();
      normal.setXYZ(j,v.x,v.y,v.z);
      normal.setXYZ(n*m+j,v.x,v.y,v.z);
    }
    k.add(g,wool,.01);
    k.k.fill(8,start);
    for(let i=start;i<k.k.length;i++){
      const j=Math.floor((i-start)/6)%shades.length;
      const thread=j===3||j===35?selvedge:wool;
      for(let a=0;a<3;a++)k.c[3*i+a]=thread[a]*shades[j];
    }
    function cord(a,b,r,color,metal=.1) {
      const d=b.clone().sub(a);
      const tube=new T.CylinderGeometry(r*.92,r,d.length(),5);
      tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));
      k.add(tube,color,metal,a.clone().lerp(b,.5).toArray());
    }
    const seams=k.k.length;
    for(let i=0;i<n;i++){
      const a=rings[i][4],b=rings[i+1][4];
      cord(a,a.clone().lerp(b,.63),.0021,wax);
      const c=rings[i][33],d=rings[i+1][33];
      cord(c,c.clone().lerp(d,.72),.0014,[.12,.32,.29]);
    }
    k.k.fill(9,seams);
    // Saddle leather runs under the pin. The split has been drawn shut
    // with alternating stitches, worn almost smooth at the centre.
    const path=new T.CatmullRomCurve3([
      V(-.169,.018,.129),V(-.084,.14,.158),V(-.009,.231,.217),V(.076,.333,.228),V(.138,.432,.205)
    ]);
    const point=(u,x,z)=>path.getPoint(u).add(V(.79*x,-.61*x,z-.15*x));
    for(const [x,z,w,color] of [[0,0,.037,[.17,.061,.026]],[-.035,.002,.004,hide],[.035,.002,.004,hide]]) {
      const line=new T.CatmullRomCurve3(Array.from({length:15},(_,i)=>point(i/14,x,z)));
      const tube=new T.TubeGeometry(line,18,w,12,false);
      const p=tube.attributes.position;
      for(let j=0;j<p.count;j++){
        const c=line.getPointAt(Math.floor(j/13)/18);
        p.setZ(j,c.z+(p.getZ(j)-c.z)*.32);
      }
      tube.computeVertexNormals();
      k.add(tube,color,.14);
    }
    for(const s of sides)for(let j=0;j<22;j++)cord(point(j/22,.026*s,.008),point((j+.57)/22,.026*s,.008),.0018,wax);
    for(let j=0;j<5;j++) {
      const u=.49+j*.026;
      cord(point(u,-.013,.011),point(u+(j%2?.014:-.015),.013,.011),.0028,wax);
    }
    // Cast brass oak leaf. Irregular lobes, raised veins and a recessed
    // oxhide backing keep the pin legible without a painted decal.
    const oak=[.56,.264,.059], shine=[.85,.536,.184];
    const pin=(x,y,z)=>V(.122+x*.84+y*.53,.429+y*.84-x*.53,.239+z-.18*x-.12*y);
    ball(k,hide,.22,pin(0,0,-.012).toArray(),[.068,.073,.021],[0,.213,-.46]);
    k.ring(brass,.8,.059,.005,pin(0,0,.006).toArray(),[0,.213,0],undefined);
    const edge=[[0,-.058],[.023,-.05],[.027,-.038],[.013,-.027],[.037,-.022],[.042,-.008],[.035,.001],[.017,.005],[.043,.023],[.041,.039],[.027,.043],[.014,.032],[.018,.052],[.01,.065],[0,.072]];
    const leaf=new T.Shape();
    [...edge,...edge.slice(1,-1).reverse().map(([x,y])=>[-x,y+.003])].forEach(([x,y],i)=>leaf[i?'lineTo':'moveTo'](x,y));
    leaf.closePath();
    const casting=new T.ExtrudeGeometry(leaf,{depth:.006,bevelThickness:.002,bevelSize:.002,bevelSegments:2});
    const pos=casting.attributes.position;
    for(let j=0;j<pos.count;j++){
      const x=pos.getX(j);
      pos.setXYZ(j,...pin(x,pos.getY(j),pos.getZ(j)*2+.006-.15*Math.abs(x)).toArray());
    }
    casting.computeVertexNormals(); k.add(casting,oak,.86);
    cord(pin(0,-.081,.021),pin(0,.059,.021),.0038,shine,.8);
    for(const side of sides)for(const [x,y] of [[.019,-.042],[.033,-.011],[.032,.029]])
      cord(pin(0,y-.022,.021),pin(x*side,y,.021-x*.15),.0022,shine,.8);
  }
  window.vestments = (K,mat,c,slots,{fitted,skin,width,girth,hips,hip,lean,pigment,trim,metal,lock}) => {
    const B={}, {ch,le,wa,wr,ha,fe,ne,sh,rg}=slots, f=c.body==='female';
    const robe=ch?.arm==='c', heavy=metal(ch)>.5, rich=ch?.q>=3;
    const cloth=pigment(ch), thread=ch?.q>=2 ? trim(ch) : [.43,.33,.19];
    const lining=tint(cloth,.38), light=tint(cloth,1.64), pants=pigment(le);
    const jewel=c.cls==='priest' && c.spec===2 ? [1.31,.16,2.95] : [.086,.88,1.36];
    function fit(name,k,w=1,d=1) {
      const mesh=B[name]=k.mesh(mat);
      mesh.geometry.scale(w,1,d);
    }
    const chest=new K(), waist=f?.154:.189;
    const bodice=[
      [-.036,.193,.15],[.056,.186,.145],[.139,waist,.133],
      [.22,waist+.018,.154],[.29,.232,.183,.008],[.365,.253,.193,.009],
      [.432,.239,.166],[.476,.184,.138],[.516,.107,.102],[.532,.077,.076]
    ];
    const above=(rows,amount)=>rows.map(([y,x,z=x,d])=>[y,x+amount,z+amount,d]);
    if(!fitted||f||robe||(ch&&c.race!=='orc'))panel(chest,cloth,metal(ch),bodice);
    const r=c.race, bull=r==='horned', raven=r==='skywild', wing=r==='skyhigh'||raven;
    const guard=r==='human' && c.cls==='warrior' && ch?.id==='g/ch/m/3/6/1' && !sh;
    const dye=new T.Color(({
      human:0x245ac8,dwarf:0x067b67,elf:0x8149bd,gnome:0xb62d61,skyhigh:0x287ea7,
      orc:0xc52819,troll:0xef611e,horned:0x138f94,undead:0x68238b,skywild:0xc73922
    })[r]||0x47547a).toArray();
    const ivory=[.97,.76,.45], gold=[1,.57,.125], silver=[.6,.81,.99];
    const edge=r==='elf'||r==='undead'||raven?silver:gold;
    const neckStart=chest.k.length;
    panel(chest,skin,0,[[.466,.091,.082],[.514,.072,.067,lean*.34],[.552,.061,.059,lean*.77],[.628,.061,.057,lean]]);
    chest.k.fill(4,neckStart);
    const furStart=chest.k.length;
    if(bull) {
      const mane=[.109,.042,.019];
      ball(chest,mane,0,[0,.43,-.133],[.233,.248,.222],[-.51,0,0]);
      // Lay tapered tufts down the arc of the back. Their roots enter
      // the hump and the tips extend clear of its surface.
      for(const side of sides)for(let j=0;j<5;j++){
        const x=.033+j*.036;
        lock(chest,tint(mane,.76+.13*j),[
          [side*x,.57-.012*j,-.171,.042],
          [side*x,.55-.014*j,-.316+j*j*.005,.052],
          [side*x,.425-.018*j,-.354+j*j*.005,.048],
          [side*(x+.016),.297-.011*j,-.39+j*j*.005,.001]
        ]);
      }
    }
    // The wing folds around the shoulder, then opens into a fan of long primaries.
    // The rows step towards the viewer so their ridges catch separate highlights.
    if(wing) for(const side of sides) {
      const mantle=raven?[.041,.065,.111]:[.97,.914,.782];
      const tips=raven?[.085,.21,.29]:[.425,.627,.882];
      ball(chest,mantle,.04,[side*.331,.413,-.186],[.132,.344,.075],[0,0,-side*.66]);
      for(let row=0;row<3;row++) for(let i=0;i<8;i++) {
        const y=.649-i*.039-row*.012, x=.475-i*.029;
        const len=[.824,.492,.277][row]+i*.023;
        const rot=[.143,0,-side*(2.55+i*.082-row*.029)];
        const pos=[side*x,y,-.202+row*.037+i*.003];
        const plume=row===0?tips:row===1?mantle.map((a,j)=>(a+tips[j])*.5):mantle;
        chest.blade(tint(plume,1.12-i*.051),.09,.052,len,.029,side*.23*len,pos,rot);
        if(!row)chest.blade(mantle,.17,.005,len*.89,.031,side*.23*len*.79,pos,rot);
      }
    }
    chest.k.fill(4,furStart);
    // Lapped steel at the abdomen, a laced jerkin for leather, or a high
    // pleated mantle for casters. Only decorated pieces get gilded facets.
    if(heavy && (r==='human'||r==='dwarf')) {
      for(let i=0;i<3;i++) {
        const y=.061+i*.064, x=waist+.028+i*.009, z=.162+i*.008;
        panel(chest,tint(cloth,.78+i*.085),metal(ch),[[y,x,z],[y+.019,x+.003,z+.003],[y+.082,x-.009,z-.007]]);
        panel(chest,trim(ch),.97,[[y,x+.002,z+.002],[y+.01,x+.005,z+.005]]);
      }
      for(const a of [0,pi]) {
        const o={start:a-1.05,arc:2.1,fall:.064,slices:16};
        panel(chest,light,metal(ch),[[.285,.235,.201],[.373,.257,.218],[.448,.25,.202],[.489,.195,.17]],o);
        panel(chest,thread,.94,[[.283,.24,.206],[.299,.246,.211]],o);
      }
      // Hammered antler escutcheon. The raised line follows the breastplate
      // from the ridge to each shoulder rather than hovering above its curve.
      function inlay(a,b,r,t) {
        const p=new T.Vector3(...a), q=new T.Vector3(...b), dir=q.clone().sub(p);
        const g=new T.CylinderGeometry(t,r,dir.length(),6);
        g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
        chest.add(g,thread,.91,p.lerp(q,.5).toArray());
      }
      for(const s of sides) {
        inlay([s*.018,.307,.22],[s*.104,.354,.198],.014,.011);
        inlay([s*.104,.354,.198],[s*.142,.431,.151],.011,.002);
        inlay([s*.074,.34,.209],[s*.062,.393,.195],.008,.002);
        inlay([s*.104,.354,.198],[s*.166,.377,.149],.011,.002);
        for(let j=0;j<3;j++) {
          const x=.137+j*.021, z=.189-j*.018;
          ball(chest,trim(ch),.86,[s*x,.294+j*.014,z],[.009,.009,.009]);
        }
      }
      cabochon(chest,thread,[0,.297,.218],[.033,.064,.019]);
      cabochon(chest,rich ? jewel : lining,[0,.297,.231],[.019,.038,.012]);
    } else if(robe) {
      const shawl=[[.406,.281,.219],[.457,.247,.192],[.498,.171,.139],[.54,.118,.116]];
      for(const a of [0,pi]) {
        const o={start:a-pi/2,arc:pi,fall:.137,pleats:.034,slices:24};
        panel(chest,lining,.03,shawl,o);
        panel(chest,thread,.89,[[.403,.285,.221],[.416,.278,.22]],o);
        panel(chest,rich ? light : cloth,.06,[[.444,.266,.211],[.496,.213,.18],[.552,.14,.127]],o);
        panel(chest,thread,.8,[[.444,.267,.215],[.45,.265,.213]],o);
      }
      // Raised cowl protects the back of the neck and leaves the chin clear.
      const hood={start:.81,arc:2*pi-1.62,pleats:.035};
      panel(chest,lining,.05,[[.442,.216,.179],[.524,.174,.149],[rich?.658:.573,.225,.184]],hood);
      const h=rich?.658:.573;
      panel(chest,thread,.7,[[h-.015,.222,.185],[h,.23,.188]],hood);
    } else if(!heavy && (!fitted||f||r!=='orc')) {
      for(const a of [0,pi]) panel(chest,lining,.08,above(bodice,.004),{start:a-.105,arc:.21,slices:4});
      if (ch) for(let i=0;i<5;i++) {
        const [y,x,z,d=0]=bodice[i+2];
        chest.box(thread,.65,[x*.31,.008,.008],[0,y,z+d+.006],[0,0,i%2?.26:-.26]);
      }
    }
    // An angled gorget follows the spine forward. The inner roll closes the
    // top of the collar against the neck, including in profile on long necks.
    const reach=lean*.49;
    panel(chest,lining,.56,[[.465,.19,.154],[.493,.158,.138,reach*.39],[.518,.115,.105,reach*.85],[.532,.098,.091,reach]]);
    panel(chest,thread,.82,[[.521,.115,.105,reach*.85],[.526,.118,.107,reach*.9],[.535,.109,.101,reach],[.539,.094,.088,reach]]);
    panel(chest,tint(lining,.64),.52,[[.535,.099,.095,reach],[.54,.084,.078,reach*1.14],[.541,.052,.052,reach*1.23]]);
    if(fitted && ch && r==='dwarf'){
      // Stand the padded collar up behind the neck, clear of the beard.
      const back={start:1.1,arc:pi*2-2.2,fall:.031,slices:36};
      panel(chest,lining,.12,[[.42,.212,.204,-.031],[.527,.176,.211,-.042],[.597,.158,.199,-.045],[.61,.145,.193,-.044],[.584,.082,.082]],back);
      panel(chest,thread,.74,[[.579,.169,.207,-.043],[.59,.165,.205,-.043]],back);
      panel(chest,cloth,.23,[[.466,.213,.218,-.034],[.521,.189,.225,-.043],[.569,.175,.211,-.044]],back);
    }
    // The textile sits over the cuirass. Its centre line can spiral around
    // the torso while the two embroidered borders follow the same pattern.
    if(guard) mantle(chest,f);
    else if(ch && !robe) {
      if(r==='orc'||r==='troll'||r==='gnome'||r==='elf') {
        const sash=bodice.slice(1,8).map(([y,x,z,d])=>[y,x+.016,z+.017,d,(y-.248)*(r==='orc'?-4:4)]);
        const band=r==='gnome'?.21:.335;
        const weave=chest.k.length;
        panel(chest,dye,.035,sash,{start:-band,arc:band*2,slices:10});
        chest.k.fill(0,weave);
        for(const side of sides)panel(chest,edge,.69,above(sash,.004),{start:side*(band-.056)-.023,arc:.046,slices:2});
        const y=r==='gnome'?.265:.322,x=(y-.248)*(r==='orc'?-.974:.974);
        cabochon(chest,edge,[x,y,.214],[.059,.065,.018]);
        cabochon(chest,r==='elf'?jewel:hide,[x,y,.229],[.032,.042,.013]);
      } else if(r==='human'||r==='dwarf') {
        for(const side of sides) {
          const o={start:side*.939-.29,arc:.58,slices:7};
          panel(chest,dye,.04,[[.24,.26,.201],[.356,.268,.236],[.446,.263,.213],[.503,.172,.162]],o);
          panel(chest,edge,.76,[[.248,.263,.206],[.263,.267,.211]],o);
        }
      } else {
        const cowl=r==='undead';
        const o={start:-1.61,arc:3.22,fall:bull?.177:.131,pleats:cowl?.093:.018};
        panel(chest,dye,.03,[[.413,.279,.245],[.474,.249,.234],[.548,.146,.192],[cowl?.579:.552,.126,.122]],o);
        panel(chest,edge,.63,[[.411,.285,.25],[.426,.278,.251]],o);
        panel(chest,tint(dye,.51),.03,[[.466,.267,.246],[.52,.217,.224]],o);
        if(cowl)panel(chest,tint(dye,.55),0,[[.418,.232,.184],[.561,.198,.175],[.664,.187,.215]],{start:.96,arc:4.36,pleats:.063});
        if(bull)for(let j=-3;j<=3;j++)
          chest.cone(ivory,.1,.024,.119,[j*.052,.211+Math.abs(j)*.022,.237-j*j*.004],[pi,0,j*.115]);
      }
    }
    if(ne || rich) {
      const h=robe?.355:.383, z=robe?.211:.243;
      cabochon(chest,trim(ne||ch),[0,h,z],[.056,.074,.023]);
      cabochon(chest,ne ? jewel : light,[0,h,z+.019],[.033,.051,.022]);
    }
    fit('chest',chest,width);

    const pelvis=new K(), belt=wa ? pigment(wa) : hide, buckle=wa ? trim(wa) : brass;
    panel(pelvis,pants,metal(le),[[-.135,.206,.152],[-.046,.218,.171],[.061,.196,.157]]);
    if(robe) {
      const fold={pleats:.061,slices:48};
      panel(pelvis,cloth,.025,[[-.766,.343,.316],[-.636,.317,.299],[-.354,.306,.279],[-.169,.263,.217],[.006,.217,.184]],fold);
      panel(pelvis,lining,.03,[[-.786,.347,.323],[-.697,.34,.318]],fold);
      panel(pelvis,thread,.78,[[-.754,.347,.324],[-.743,.347,.324]],fold);
      // Two long stole ends over the pleated skirt, with narrow metal braid.
      for(const a of [0,pi]) {
        const o={start:a-.476,arc:.952,fall:.075,slices:12};
        const shape=[[-.718,.369,.346],[-.395,.328,.308],[-.175,.292,.258],[.032,.227,.194]];
        panel(pelvis,lining,.03,shape,o);
        panel(pelvis,thread,.72,[[-.708,.373,.349],[-.691,.371,.347]],o);
        for(const s of sides) panel(pelvis,thread,.77,above(shape,.004),{start:a+s*.414-.022,arc:.044,slices:2});
        if(rich) {
          panel(pelvis,light,.05,above(shape,.002),{start:a-.323,arc:.646,fall:.065,slices:8});
          for(let j=0;j<3;j++) cabochon(pelvis,j===1 ? jewel : thread,[0,-.482-j*.072,Math.cos(a)*(.321+j*.01)],[.031,.047,.011]);
        }
      }
    } else if(guard) {
      // Waxed split coat, cut longer over the saddle. The lining comes up
      // around the turned hem and follows the slit down the back.
      const waxed=[.038,.069,.064], facing=[.104,.172,.151];
      for(const s of sides){
        const skirt={start:s*1.76-1.28,arc:2.56,slices:30,pleats:.052,fall:.046};
        const from=pelvis.k.length;
        const tails=[[-.426,.355,.303,-.019],[-.401,.351,.296,-.018],[-.291,.326,.271,-.011],[-.186,.265,.221,-.016],[.02,.227,.196]];
        panel(pelvis,waxed,.09,tails,skirt);
        panel(pelvis,facing,.1,[[-.431,.358,.306,-.019],[-.419,.361,.307,-.019],[-.403,.355,.299,-.018]],skirt);
        for(const t of [-1,1]) panel(pelvis,facing,.11,above(tails,.004),{...skirt,start:s*1.76+t*1.25-.024,arc:.048,slices:2,fall:0});
        pelvis.k.fill(8,from);
      }
      // Hunting horn and two loops of the sling, clear of the sword hand.
      for(const [x,y,z] of [[.176,-.049,.152],[.25,-.077,-.039]]) {
        pelvis.box(hide,.18,[.036,.152,.019],[x,y,z],[.07,.5,.15]);
        ball(pelvis,brass,.76,[x+.003,y+.039,z+.014],[.011,.011,.011]);
      }
      const bell={pos:[.246,-.17,.091],rot:[1.19,-.52,-.6],slices:18};
      panel(pelvis,[.6,.364,.17],.29,[[-.168,.011,.011,.076],[-.105,.021,.021,.031],[-.016,.035,.035,.004],[.076,.049,.049,.004],[.145,.072,.072,.024]],bell);
      panel(pelvis,brass,.88,[[-.186,.018,.018,.087],[-.163,.016,.016,.074]],bell);
      panel(pelvis,hide,.11,[[-.102,.026,.026,.028],[-.078,.03,.03,.02]],bell);
      panel(pelvis,brass,.88,[[.11,.064,.064,.013],[.148,.08,.08,.026],[.156,.078,.078,.026],[.157,.063,.063,.026]],bell);
      panel(pelvis,ink,.03,[[.156,.065,.065,.026],[.127,.044,.044,.021],[.119,0,0,.021]],bell);
    } else {
      // Overlapping faulds hang from the belt to cover the hip joints.
      for(const s of sides) for(let j=0;j<(heavy?3:1);j++) {
        const y=-.078-j*.052, r=.239+j*.011;
        const o={start:s*pi/2-.733,arc:1.466,fall:.027,slices:10};
        panel(pelvis,cloth,metal(ch),[[y,r,.213],[y+.081,r-.016,.186]],o);
        panel(pelvis,heavy ? trim(ch) : hide,.71,[[y,r+.003,.216],[y+.01,r+.002,.216]],o);
      }
    }
    const breadth=Math.max(.231,.207*width/hips);
    panel(pelvis,belt,metal(wa),[[-.052,breadth+.016,.231],[-.011,breadth+.01,.23],[.057,breadth,.201]]);
    for(const y of [-.043,.048]) panel(pelvis,buckle,.81,[[y,breadth+.016,y>0?.212:.234],[y+.009,breadth+.016,y>0?.212:.234]]);
    pelvis.box(buckle,.94,[.094,.094,.023],[0,.003,.23],[0,0,pi/4]);
    pelvis.box(ink,.22,[.066,.066,.03],[0,.003,.233],[0,0,pi/4]);
    cabochon(pelvis,wa?.q>=3 ? jewel : buckle,[0,.003,.249],[.031,.035,.012]);
    if(rg?.slot==='wa2') {
      pelvis.lathe(hide,.08,[[.016,-.26],[.026,-.087],[.032,-.012]],[breadth+.006,0,-.023],[.4,0,.21],undefined,10);
      pelvis.lathe(brass,.85,[[.018,-.068],[.018,.075]],[breadth+.006,0,-.023],[.4,0,.21],undefined,10);
      cabochon(pelvis,[.15,.84,2.21],[breadth-.012,.089,.012],[.035,.069,.039],[.4,0,.21]);
    }
    fit('pelvis',pelvis,hips);

    for(const s of sides) {
      const side=s===1?'L':'R', upper=new K(), fore=new K(), thigh=new K(), shin=new K(), foot=new K();
      const limb={slices:14};
      if(!fitted || f || robe || (ch && r!=='orc')){
      ball(upper,cloth,metal(ch),[0,0,0],[.096,.093,.104]);
      panel(upper,cloth,metal(ch),[[-.317,.064],[-.234,.074],[-.122,.086],[-.032,.091]],limb);
      panel(upper,lining,.08,[[-.289,.072],[-.218,.083]],limb);
      panel(upper,thread,.75,[[-.234,.085],[-.224,.085]],limb);
      }
      if(fitted && ch && !f && !robe && r==='orc'){
        panel(upper,hide,.1,[[-.206,.092],[-.148,.103],[-.115,.105]],limb);
        panel(upper,brass,.84,[[-.205,.095],[-.191,.097]],limb);
      }
      if(guard) {
        panel(upper,hide,.2,[[-.163,.089],[-.153,.099],[-.097,.104],[-.082,.093]],limb);
      } else if(!sh && ch) {
        // Construction of the starter sleeves varies by origin. Equipping
        // shoulders replaces the entire cap, leaving the underlying sleeve.
        const o={pos:[s*.022,.009,0],rot:[0,0,s*.195],slices:24};
        // A quilted inner sleeve seats each shell against the arm, and the
        // rolled hems turn back into it rather than exposing a hollow lip.
        const seat=(y,b)=>panel(upper,lining,.53,[[y-.031,.06],[y-.028,.096],[y-.016,b-.018],[y-.007,b],[y+.035,b-.019]],o);
        if(bull || r==='elf'||wing) {
          const leaf=bull?[.25,.091,.036]:wing?cloth:[.025,.334,.205];
          const b=bull?.152:.143, flute={...o,pleats:.025,slices:48};
          seat(-.086,b);
          panel(upper,leaf,.55,[[-.073,b-.003],[-.012,b],[.041,b-.006],[.085,.108],[.11,.065],[.12,0]],flute);
          panel(upper,edge,.87,[[-.098,b-.019],[-.091,b+.002],[-.084,b+.008],[-.073,b+.007]],o);
          panel(upper,dye,.58,[[-.075,b+.006],[-.028,b+.007]],o);
          panel(upper,edge,.86,[[-.031,b+.007],[-.025,b+.008],[-.02,b+.001]],o);
          // Raised ridge of the central leaf, with the same curvature as the cap.
          for(const a of [0,pi]) {
            panel(upper,edge,.87,[[-.022,b+.007],[.041,b+.001],[.086,.114],[.113,.069],[.123,0]],{...o,start:a-.046,arc:.092,slices:3});
            const z=Math.cos(a);
            cabochon(upper,edge,[s*.019,.028,z*(b+.002)],[.043,.063,.014],[0,0,s*.195]);
            cabochon(upper,bull?dye:wing?lining:dye,[s*.019,.028,z*(b+.015)],[.025,.043,.009],[0,0,s*.195]);
          }
        } else if(r==='human'||r==='gnome'||r==='dwarf'||(r==='orc'?s===1:s===-1)) {
          const spike=['orc','troll','undead'].includes(r), dwarf=r==='dwarf';
          const color=spike?hide:r==='gnome'?brass:dwarf?cloth:dye;
          const radius=dwarf||spike?.149:.136;
          for(let j=0;j<(dwarf?3:1);j++) {
            const y=-j*.052,b=radius-j*.012;
            if(!dwarf||j===2)seat(y-.068,b);
            panel(upper,color,.55,[[y-.061,b],[y+.008,b],[y+.072,b*.78],[y+.114,b*.473],[y+.124,0]],o);
            panel(upper,j===1?dye:edge,.75,[[y-.076,b-.011],[y-.072,b],[y-.064,b+.009],[y-.041,b+.006],[y-.038,b]],o);
          }
          if(spike)for(let j=-1;j<=1;j++) {
            const turn=[j*.43,0,-s*(.76-j*.22)], len=j===0?.146:.109;
            const p=[s*(.091-j*.021),.091-j*j*.018+j*.012,j*.062];
            upper.lathe(edge,.87,[[.044,-.028],[.044,.008],[.039,.015],[.031,.016]],p,turn,undefined,12);
            const horn=upper.k.length;
            upper.lathe(ivory,.15,[[.037,.002],[.033,.033],[.019,len*.64],[0,len]],p,turn,undefined,12);
            upper.k.fill(4,horn);
          }
          cabochon(upper,edge,[s*.022,.012,radius],[.044,.051,.013]);
          cabochon(upper,r==='gnome'?jewel:lining,[s*.022,.012,radius+.012],[.025,.028,.009]);
        } else if(!fitted)panel(upper,dye,.04,[[-.187,.089],[-.103,.099],[-.057,.101]],limb);
      }
      if(sh) {
        const pad=pigment(sh), rim=trim(sh), silk=sh.arm==='c', high=sh.q>=3;
        const o={pos:[s*.025,.011,0],rot:[0,0,s*.19],slices:20};
        panel(upper,lining,.55,[[-.196,.063],[-.188,.096],[-.162,high?.144:.113],[-.031,.138]],o);
        // Domed shoulder with a projecting lip and two articulated lames.
        for(let j=2;j>=0;j--) {
          const y=-j*.061, r=(high?.181:.15)-j*.019;
          const rows=[[y-.049,r-.003],[y-.023,r],[y+.032,r*.87]];
          if(!j) rows.push([.093,r*.62],[.122,.067],[.128,0]);
          panel(upper,tint(pad,1-j*.144),metal(sh),rows,o);
          panel(upper,rim,.92,[[y-.053,r],[y-.046,r+.008],[y-.036,r+.006],[y-.03,r+.001]],o);
        }
        if(high) {
          for(let j=-1;j<=1;j++) {
            const turn=[j*.45,0,-s*.72], p=[s*.116,.099,j*.083], len=.197-Math.abs(j)*.061;
            upper.blade(rim,.86,.045,len,.012,s*.033,p,turn);
            upper.blade(silk ? light : pad,metal(sh),.032,len*.867,.019,s*.021,p,turn);
          }
          for(const z of sides) {
            cabochon(upper,rim,[s*.097,.013,z*.161],[.064,.078,.022]);
            cabochon(upper,silk ? jewel : light,[s*.097,.013,z*.177],[.041,.049,.019]);
          }
        }
      }
      const cuff=wr||ha, sleeve=robe||heavy, glove=ha ? pigment(ha) : skin;
      if(!fitted){
      ball(fore,sleeve ? lining : skin,.02,[0,0,0],[.062,.066,.067]);
      panel(fore,sleeve ? cloth : skin,metal(ch),[[-.266,.047],[-.17,.059],[-.093,.074],[-.057,.072],[0,.058]],limb);
      }
      if(fitted)panel(fore,hide,.1,[[-.285,.046],[-.24,.057],[-.175,.071]],limb);
      if(cuff||sleeve) {
        const fabric=cuff ? pigment(cuff) : cloth, rim=cuff ? trim(cuff) : thread;
        const bottom=robe?.089:.062;
        panel(fore,fabric,metal(cuff||ch),[[-.25,bottom],[-.193,bottom*.96],[-.112,.081],[-.058,.078]],limb);
        for(const [y,r] of [[-.25,bottom],[-.079,.079]]) panel(fore,rim,.83,[[y,r+.003],[y+.012,r+.004]],limb);
        panel(fore,lining,.13,[[-.25,bottom],[-.246,.047]],limb);
      }
      // Fingers curve around the hilt. The thumb overlaps the first two.
      ball(fore,glove,metal(ha),[0,-.293,-.009],[.052,.059,.046]);
      for(let j=0;j<4;j++) {
        const x=(j-1.5)*.023;
        ball(fore,tint(glove,.96-j*.046),metal(ha),[x,-.316+Math.abs(x)*.31,.022],[.013,.034,.031],[.58,0,x*2]);
      }
      ball(fore,glove,metal(ha),[-s*.035,-.282,.026],[.021,.037,.023],[-.68,0,-s*.68]);
      if (ha) panel(fore,glove,metal(ha),[[-.286,.049],[-.268,.061],[-.237,.061]],limb);

      if(!fitted)panel(thigh,pants,metal(le),[[-.463,.077],[-.36,.082],[-.184,.102],[-.057,.107],[.016,.096]],limb);
      panel(thigh,hide,.12,[[-.306,.096],[-.273,.099]],limb);
      if(metal(le)>.5) panel(thigh,light,.85,[[-.388,.091],[-.251,.107],[-.156,.115]],{start:-1.14,arc:2.28,slices:10,fall:.025});
      const boot=fe?pigment(fe):hide, sole=tint(boot,.27), hoof=c.race==='horned';
      ball(shin,pants,metal(le),[0,0,.011],[.079,.083,.084]);
      panel(shin,pants,metal(le),[[-.465,.057],[-.254,.071],[-.139,.084],[-.034,.07]],limb);
      const h=fe?-.112:-.29;
      panel(shin,boot,metal(fe),[[-.48,.073],[-.422,.07],[-.39,.079],[h,.092]],limb);
      panel(shin,sole,.1,[[h-.047,.092],[h-.019,.10],[h,.096]],limb);
      panel(shin,fe?trim(fe):hide,.76,[[h-.038,.1],[h-.028,.104]],limb);
      if(fe&&metal(fe)>.5) cabochon(shin,trim(fe),[0,-.048,.074],[.089,.114,.046]);
      panel(shin,fe ? trim(fe) : sole,.5,[[-.43,.076],[-.407,.079]],limb);
      // The wrapping ends where real greaves take over. Keep the spare
      // silhouette of bare talons and the troll's two long toes on the road.
      if(!fe && !robe) {
        if(wing||r==='troll'||r==='undead'){
          const wrap=wing?edge:r==='undead'?[.35,.29,.19]:hide;
          for(let j=0;j<4;j++) {
            const y=-.244-j*.053, a=.093-j*.004;
            panel(shin,tint(wrap,.69+.09*j),wing?.44:.04,[[y-.055,a],[y-.047,a+.003],[y,a+.005]],{slices:16,fall:.026,start:j%2?-pi:0});
          }
        } else if(r==='dwarf'||r==='human'||r==='gnome') {
          const a=r==='dwarf'?.117:.095;
          // Riveted half-greaves. The top edge cups the kneecap.
          const o={start:-1.3,arc:2.6,fall:-.068,slices:14};
          panel(shin,r==='gnome'?brass:cloth,.68,[[-.361,.081],[-.24,a],[-.117,a+.008]],o);
          panel(shin,edge,.79,[[-.14,a+.009],[-.116,a+.011]],o);
          cabochon(shin,dye,[0,-.158,a+.011],[.034,.051,.017]);
        } else {
          const a=r==='elf'?.095:.111;
          panel(shin,dye,.03,[[-.32,.092],[-.235,a],[-.136,a+.006]],{...limb,pleats:.027});
          panel(shin,edge,.69,[[-.156,a+.01],[-.14,a+.012]],limb);
          if(bull||r==='orc')for(let j=0;j<3;j++)
            shin.cone(ivory,.04,.018,.092,[s*.092,-.138,j*.046-.047],[0,0,-s*.4]);
        }
      }
      if(hoof) {
        panel(foot,hide,.09,[[-.036,.094,.133,.041],[.041,.093,.118,.023],[.12,.07,.082]],limb);
        for(const x of [-.049,.049]) {
          panel(foot,[.068,.042,.036],.24,[[-.055,0,0,.1],[-.052,.046,.137,.098],[-.025,.048,.14,.098],[.068,.039,.088,.059],[.092,0,0,.054]],{pos:[x,0,0],slices:9});
        }
      } else if(!fe&&(wing||r==='troll')) {
        const toes=wing?3:2, hue=wing?brass:skin, start=foot.k.length;
        ball(foot,hue,0,[0,.029,.021],[.079,.082,.099]);
        for(let i=0;i<toes;i++){
          const x=(i-(toes-1)*.5)*(wing?.058:.083);
          ball(foot,hue,0,[x,.001,.112],[wing?.031:.042,.047,.104],[.13,x*2,0]);
          ball(foot,wing?ink:ivory,.24,[x*1.17,-.013,.196],[.024,.031,.045],[.36,x*2,0]);
        }
        foot.k.fill(4,start);
      } else {
        ball(foot,boot,metal(fe),[0,.027,.018],[.078,.092,.096]);
        ball(foot,boot,metal(fe),[0,.033,.069],[.073,.058,.104],[.47,0,0]);
        ball(foot,boot,metal(fe),[0,.005,.103],[.079,.051,.113],[-.13,0,0]);
        ball(foot,ink,.18,[0,-.027,.069],[.084,.022,.156]);
      }
      for(const [joint,k,w] of [['u',upper,girth],['f',fore,girth],['t',thigh,hips],['s',shin,hip],['o',foot,hip]]) fit(joint+side,k,w,w);
    }
    return B;
  };
})();
