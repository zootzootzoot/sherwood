// Stature, span, arm width, skull, hip width, forward neck, arm and leg lengths.
(() => {
  const frames = {
    human:      [1,1,.96,1,1,0,1,1],
    dwarf:      [.89,1.34,1.36,1.29,1.19,.034,.91,.62],
    gnome:      [.66,.97,1,1.62,.98,0,.78,.57],
    elf:   [1.04,.94,.86,1,.94,0,1.11,1.15],
    orc:        [1.07,1.41,1.42,1.16,1.18,.088,1.15,.94],
    undead:     [.97,.84,.69,1.05,.83,.119,1.12,1.02],
    horned:     [1.19,1.58,1.52,1.21,1.3,.165,1.23,.95],
    troll:      [1.06,.99,.86,1.09,.9,.136,1.32,1.18],
    skyhigh:  [1.03,.96,.88,1.1,.95,.024,1.06,1.09],
    skywild: [1.01,1.08,.96,1.12,.99,.054,1.13,1.03]
  };
  const rgb = n=>new THREE.Color(n).toArray();
  const gold=rgb(0xebb557), bronze=rgb(0xaa7843), iron=rgb(0x6c777d), ink=rgb(0x211a22), ivory=rgb(0xffe3b9);
  const dyes = {
    c:[0x494557,0x31466b,0x583c74,0x245865,0x772d47],
    l:[0x65412b,0x5b3628,0x394f38,0x423445,0x7b4226],
    m:[0x66747e,0x384f66,0x748089,0x425352,0x67505b],
    p:[0x8f99a3,0x436087,0x8c7460,0x667583,0x535172]
  };
  const pigment = it=>{
    if (!it) return rgb(0x3e3631);
    const seed = [...it.id].reduce((v,s)=>Math.imul(v,31)+s.charCodeAt(0)|0,0);
    return rgb((dyes[it.arm]||dyes.c)[it.q<2?0:1+((seed>>>0)%4)]);
  };
  // Sweep tapered sections down a lock of hair or a strip of piping.
  function sweep(h,col,path,flat=.68,metal=0) {
    const pos=[],idx=[],uv=[],sides=path.length>8?12:10;
    // Ease each bend without sharp kinks between hand-placed control points.
    if(path.length>2&&path.length<10) {
      const source=path,curve=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p)));
      path=curve.getPoints(3*(source.length-1)).map((p,i)=>{
        const j=Math.min(source.length-2,Math.floor(i/3)),t=i/3-j;
        return [...p.toArray(),source[j][3]*(1-t)+source[j+1][3]*t];
      });
    }
    path.forEach(([x,y,z,r],j)=>{
      const p=path[Math.max(0,j-1)],q=path[Math.min(path.length-1,j+1)];
      const tangent=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize();
      const side=new THREE.Vector3(0,0,1).cross(tangent);
      if(side.lengthSq()<.01) side.set(1,0,0);
      side.normalize();
      const back=tangent.clone().cross(side);
      for(let i=0;i<sides;i++){
        const a=i*Math.PI*2/sides,pt=new THREE.Vector3(x,y,z).addScaledVector(side,r*Math.cos(a)).addScaledVector(back,r*flat*Math.sin(a));
        pos.push(...pt.toArray());
        uv.push(Math.sin(a),j/(path.length-1));
        const k=j*sides+i,l=j*sides+(i+1)%sides;
        if(j) idx.push(k-sides,l-sides,k,l-sides,l,k);
      }
    });
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    h.add(g,col,metal);
  }
  const tone=(col,n)=>col.map(v=>v*n);
  function lock(h,col,path) {
    const curve=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p)));
    const steps=3*(path.length-1),first=h.c.length;
    sweep(h,col,curve.getPoints(steps).map((pt,i)=>{
      const k=Math.min(path.length-2,Math.floor(i/3)),u=i/3-k;
      return [...pt.toArray(),path[k][3]*(1-u)+path[k+1][3]*u];
    }),.88);
    h.k.fill(5,first/3);
    // Warm tips and a broad, cool reflection running across the lock.
    for(let i=first;i<h.c.length;i+=3){
      const u=(i-first)/(h.c.length-first), shine=Math.exp(-(((u-.46)/.136)**2));
      h.c[i]*=.58+u*.54+shine*.38; h.c[i+1]*=.58+u*.39+shine*.51; h.c[i+2]*=.68+u*.22+shine*.79;
    }
  }
  function sky(K,{fitted,r,f,helm,skin,hair,eye,face,style,detail,trim}) {
    const h=new K(), owl=r==='skyhigh', shadow=tone(hair,.45), beak=owl?bronze:gold;
    const feather=(col,a,b,c,w)=>sweep(h,col,[[...a,.004],[...b,w],[...c,.0005]],.42);
    h.ell(skin,0,[0,.143,-.025],[.134,.149,.137]);
    const length=[1,1.11,.95,1.18][face]*(owl?1:1.14);
    for(const s of [-1,1]){
      const x=s*(owl?.061:.056);
      h.ell(hair,0,[x,.146,.052],[.084,.102,.069]);
      h.ell(owl?ivory:skin,0,[x,.134,.075],[.076,.091,.053]);
      h.ell(owl?shadow:ink,0,[x,.142,.111],[.048,owl?.052:.033,.024],[0,0,s*.34]);
      const rad=owl?.034:.022;
      h.ell(tone(eye,2.1),0,[x,.14,.126],[rad,rad,.019]);
      h.ell(ink,0,[x,.14,.14],[rad*.61,rad*.78,.009]);
      h.ell(ivory,0,[x-.008,.151,.149],[.005,.005,.003]);
      for(let j=0;j<6;j++){
        const w=j*.018, a=.176-j*.022;
        feather(j%2?hair:tone(hair,1.25),[s*.077,a,.098],[s*(.131-w*.35),a-.004,.048],[s*(.207-w),a-.024-j*.007,-.082],.027);
      }
      feather(helm?pigment(helm):hair,[0,.153,.14],[x,.193,.124],[s*.165,.25+style*.023,-.054],f?.024:.035);
      for(let j=0;j<=detail+1;j++){
        const t=.06+j*.015;
        feather(j%2?skin:hair,[s*.035,.204,-.02],[s*t,.245,-.06],[s*(t+.043),.309+style*.018-j*.037,(owl?-.135:-.206)-j*.032],.035);
      }
      if(!owl) {
        // Swept falcon mask with a distinct dark tear stripe.
        feather(tone(hair,.48),[x,.138,.128],[x*1.25,.101,.12],[x*1.27,.043,.093],.015);
        for(let j=0;j<3;j++)
          feather(tone(hair,1+j*.18),[x,.182,.081],[s*(.104+j*.008),.211-j*.022,.014],[s*(.191+j*.009),.247-j*.032,-.119],.023);
      }
      if(f) h.ring(gold,.87,.02,.004,[s*.111,.048,.055],[0,0,0]);
    }
    for(let j=-3;j<=3;j++){
      const x=j*.025;
      feather(j%2?skin:tone(skin,.8),[x,.094,.073],[x,.046,.079],[x*1.32,-.06+Math.abs(x),.06],.026);
    }
    sweep(h,shadow,[[0,.095,.109,.041],[0,.068,.157,.035],[0,.074,.178,.003]],.9);
    sweep(h,beak,[[0,.19,.097,.008],[0,.143,.125,.039],[0,.114,.165,.047],[0,.098,.178*length,.029],[0,.049,.173*length,.001]],.91);
    if(fitted)for(const values of [h.p,h.n,h.k,h.c,h.t,h.m])values.length=0;
    if(helm)h.ring(trim,.9,.128,.012,[0,.219,-.012],null,[1,1.07,1]);
    return h;
  }
  // Project paint, lids and jewelry onto the customized face. Rasterize the
  // frontmost surface once at millimetre intervals in the local face plane.
  function faceDepth(g){
    const size=168, depth=new Float32Array(size*size), p=g.attributes.position, idx=g.index.array;
    const point=i=>[Math.abs(p.getX(i))*1000,p.getY(i)*1000,p.getZ(i)];
    for(let j=0;j<idx.length;j+=3){
      const [x,y,z]=point(idx[j]),[a,b,c]=point(idx[j+1]),[d,e,f]=point(idx[j+2]);
      const det=(b-e)*(x-d)+(d-a)*(y-e);
      if(!det||Math.max(z,c,f)<.04)continue;
      for(let u=Math.ceil(Math.min(x,a,d));u<=Math.max(x,a,d)&&u<size;u++)
        for(let v=Math.max(0,Math.ceil(Math.min(y,b,e)));v<=Math.max(y,b,e)&&v<size;v++){
          const l=((b-e)*(u-d)+(d-a)*(v-e))/det,m=((e-y)*(u-d)+(x-d)*(v-e))/det;
          if(l<0||m<0||l+m>1)continue;
          const i=u+v*size;depth[i]=Math.max(depth[i],l*z+m*c+(1-l-m)*f);
        }
    }
    return (x,y,fallback)=>depth[Math.round(Math.abs(x)*1000)+Math.round(y*1000)*size]||fallback;
  }
  function eyeSocket(h,s,x,rad,depth,skin,eye,elf,f,face){
    // The lid, liner and white meet at the same almond-shaped edge.
    const outer=f?.029:.027, tilt=[.004,.001,.006,.003][face], w=rad*1.04;
    const rows=12, cols=22, pos=[],idx=[],upper=[],lower=[],shadow=[];
    const z0=depth(x,.122,.105)+.014;
    for(let i=0;i<=cols;i++){
      const u=i/cols*2-1,y=.122+tilt*u,arc=(1-u*u)**.76,px=x+outer*u;
      for(let j=0;j<=rows;j++){
        const t=j/rows,py=y+rad*arc*(t*1.86-.86);
        const z=depth(px,py,.107)+.001;
        const pz=z+(z0-z)*arc*(.65+.35*Math.sin(t*Math.PI));
        pos.push(s*px,py,pz);
        if(!j)lower.push([s*px,py,pz,.0004+.0018*arc]);
        if(j===rows) {
          upper.push([s*px,py,pz,.0004+(f?.0032:.0025)*arc]);
          shadow.push([s*px,py+.004*arc,pz-.002,.0003+.0045*arc]);
        }
        const k=i*(rows+1)+j;
        if(i&&j)idx.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1);
      }
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    // Bind the iris to the corneal surface. Its reflected light and eyelid
    // shadow follow the same curved patch even in an extreme profile.
    const start=h.m.length;
    h.add(g,eye,0);
    for(let i=start;i<h.m.length;i++){
      const vertex=idx[i-start];
      h.k[i]=elf?7:6;
      h.t[i*2]=(h.p[i*3]-s*(x-.002))/w;
      h.t[i*2+1]=vertex%(rows+1)/rows;
    }
    sweep(h,tone(skin,.56),shadow);
    sweep(h,tone(skin,.61),lower);
    sweep(h,ink,upper);
  }
  function face(K,{fitted,r,f,helm,skin,hair,trim,eye,face,style,detail}) {
    const h=new K(), dead=r==='undead', small=r==='gnome', elf=r==='elf', stout=r==='dwarf';
    const hood=helm?.arm==='c', shade=tone(skin,.48), lips=skin.map((v,i)=>v*[.69,.31,.38][i]);
    const g=new THREE.BufferGeometry(), coords=window.faceCage[r][f?1:0].map(v=>v*.0001);
    for(let i=0;i<coords.length;i+=3) {
      const x=coords[i],y=coords[i+1],z=coords[i+2];
      const jaw=Math.max(0,1-y/.115);
      coords[i]*=1+jaw*([0,.24,-.14,.12][face]-(f?.17:0));
      if(z>.09) coords[i+2]+=Math.exp(-((x/.021)**2)-(((y-.092)/.021)**2))*[0,.006,-.006,.01][face];
    }
    g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
    g.setIndex(window.faceCage.indices);g.computeVertexNormals();h.add(g,skin,0);
    const depth=faceDepth(g);
    // Paint ambient occlusion in sockets and warm cheek planes on the subdivided surface.
    for(let i=0;i<h.p.length;i+=3){
      const x=Math.abs(h.p[i]),y=h.p[i+1],z=h.p[i+2];
      const socket=z>.07?Math.exp(-(((x-.05)/.04)**2)-(((y-.122)/.022)**2)):0;
      const blush=z>.07?Math.exp(-(((x-.067)/.03)**2)-(((y-.09)/.023)**2)):0;
      const light=(.72+.28*Math.min(1,y/.11))*(1-socket*(dead?.96:.65));
      for(let j=0;j<3;j++) h.c[i+j]*=light*(1+blush*(j===0?.15:-.17));
    }
    if(small)h.ell(skin.map((v,i)=>v*(i?.78:1)),0,[0,.087,.137],[.021,.014,.016]);
    for(const s of [-1,1]){
      const line=(col,pts,flat,metal)=>sweep(h,col,pts.map(([x,y,z,w])=>[s*x,y,z,w]),flat,metal);
      const fit=(col,pts)=>line(col,pts.map(([x,y,z,r])=>[x,y,depth(x,y,z)+.0006,r]),.69);
      const smile=small?.009:face===1?.009:face===3?-.005:r==='human'?(s>0?.008:.002):f?.004:.002;
      if(!dead){
        if(r==='human')fit(skin.map((v,i)=>v*[.94,.57,.57][i]),[[0,.048,.124,.004],[.014,.049,.124,.0035],[.029,.052+smile*.45,.119,.0003]]);
        fit(lips,[[0,.055,.125,.005],[.01,.056,.125,.006],[.027,.053+smile*.5,.119,.003],[.036,.052+smile,.111,.0002]]);
        fit(ink,[[0,.052,.128,.0016],[.014,.051,.127,.0015],[.036,.052+smile,.114,.0002]]);
      }
      const rad=small?.019:dead?.013:f?.014:.012, x=small?.048:.044;
      if(!dead){
        eyeSocket(h,s,x,rad,depth,skin,eye,elf,f,face);
        if(r==='human'){
          // A warmer lower eyelid, with the tiny crease tucked under it.
          fit(tone(skin,.85),[[.022,.109,.117,.0001],[.04,.105,.114,.002],[.062,.111,.104,.0002]]);
          for(let j=0;j<12;j++) {
            const fx=.035+.043*(.5+.5*Math.sin(38.47*j+s*3.14));
            const fy=.084+.015*Math.cos(j*12.91+s*2)+.009*(fx-.04)/.04;
            const size=.0007+.0012*(.5+.5*Math.sin(j*13.8));
            h.ell(skin.map((v,i)=>v*[.68,.44,.38][i]),0,[s*fx,fy,depth(fx,fy,.104)],[size,size*.79,.00065]);
          }
        }
        // Small nostrils under the actual bridge, inset into the wing.
        if(!small) {
          const nx=stout?.014:.011;
          h.ell(tone(skin,.27),0,[s*nx,.081,depth(nx,.081,.134)],[.004,.0017,.002],[0,0,s*.29]);
        }
      } else {
        h.ell(ink,0,[s*x,.122,.104],[.032,.021,.013],[0,0,s*.18]);
        h.ell(tone(eye,2.5),0,[s*x,.121,.11],[.026,rad,.011],[0,0,s*.12]);
      }
      const brow=(small?.165:face===2?.156:f?.15:.146)+(r==='human'&&s===1?.006:0);
      line(dead?ink:hair,[[.01,brow-.004,.131,.002],[.033,brow,.133,stout?.015:f?.006:.01],[.059,brow+.006,.124,.009],[elf?.154:.09,brow+(elf?.035:.002),elf?.036:.088,.0004]]);
      if(elf||small||dead)line(skin,[[.081,.108,0,.02],[.119,.131,-.015,.038],[elf?.298:small?.178:.134,elf?.227:.17,-.074,.001]]);
      else {
        h.ell(skin,0,[s*.099,.111,.003],[.019,.037,.019]);
        h.ell(lips,0,[s*.109,.114,.01],[.009,.022,.009]);
        line(skin,[[.111,.096,.013,.002],[.114,.117,.016,.004],[.108,.128,.015,.002]]);
      }
      if(dead){
        line(ink,[[.009,.085,.134,.006],[.015,.077,.13,.007],[.018,.072,.127,.001]]);
        line(ink,[[0,.047,.125,.017],[.028,.046,.121,.016],[.053,.051,.107,.012],[.074,.063,.092,.001]]);
        for(let j=0;j<5;j++) {
          const u=j*.011;
          if(j!==detail||s<0) h.cone(ivory,0,.0055,.014+j*.001,[s*(u+.006),.054,.128-u*u*9],[Math.PI,0,0]);
          h.cone(ivory,0,.005,.012,[s*(u+.006),.039,.126-u*u*9]);
        }
        if(detail!==2)line(ivory,[[.018,.015,.127,.006],[.052,.025,.109,.009],[.075,.04,.083,.005],[.084,.073,.056,.001]]);
        if(s===1||detail===3)for(let j=0;j<=detail+1;j++)
          line(shade,[[.025+j*.01,.1,.12,.001],[.035+j*.01,.089,.114,.005],[.044+j*.01,.067,.11,.0004]]);
      }else if(f||elf){
        if(detail!==3) {
          const y=elf||small?.096:.078;
          h.ell(gold,.85,[s*.107,y,.012],[.006,.008,.007]);
          h.ring(gold,.85,.017,.003,[s*.107,y-.016,.013],[0,0,0]);
        }
        if(detail===1||detail===2||elf&&f&&detail===0) for(let j=0;j<(detail===2?3:2);j++)
          fit(elf?hair:bronze,[[.046+j*.01,.103,.119-j*.003,.002],[.041+j*.01,.088,.117-j*.004,.003],[.032+j*.01,.073,.115-j*.004,.0002]]);
      }
    }
    if(fitted){
      // Retain the fitted grooming and armour, replace the procedural face.
      for(const values of [h.p,h.n,h.k,h.c,h.t,h.m])values.length=0;

    }
    if(fitted && stout)hair=tone(hair,.55);
    const warden=r==='human'&&window.wardenGroom;
    const beard=!!warden&&!f&&detail===0,scalp=!!warden&&style===0&&!helm;
    if(beard||scalp)warden(h,{f,skin,hair,ink,gold,bronze,sweep,lock,tone,depth,beard,scalp});
    if(fitted && stout && !f && detail===0){
      const jawWidth=[1,1.07,.925,1.018][face];
      // Sink the first row into the chin, then wrap the cheeks to the ear.
      for(let j=-12;j<=12;j++){
        const t=j/12,a=Math.abs(t),x=t*.096*jawWidth;
        const z=.104-.081*a, y=.057+.055*a**3;
        lock(h,tone(hair,.82+.25*Math.cos(j*4)),[
          [x,y+.009,z-.014,.005],[x,y-.013,z+.005,.016],
          [x,.014+.023*a,z+.013,.022],[x*.91,-.027+.04*a,.112-.084*a,.022],
          [x*.74,-.070+.052*a,.096-.04*a,.013],
          [x*.49,-.105+.066*a+.009*Math.sin(j*13),.086-.021*a,.0002]]);
      }
      for(const s of [-1,1]){
        const w=s*jawWidth;
        lock(h,hair,[[w*.086,.156,-.026,.009],[w*.097,.119,-.019,.015],[w*.094,.079,-.007,.021],[w*.089,.042,.013,.024],[w*.077,.003,.035,.016],[w*.065,-.026,.042,.001]]);
        lock(h,hair,[[w*.051,.052,.073,.013],[w*.059,.014,.089,.016],[w*.054,-.044,.091,.012],[w*.044,-.087,.089,.001]]);
        h.ring(gold,.88,.014,.004,[w*.056,-.033,.091]);
      }
    }else if(!(fitted&&small&&detail===0)&&!beard&&!dead&&!elf&&!f&&detail!==3){
      const length=detail===1?.127:detail===2?.013:stout?.235:small?.028:.052;
      if(stout&&length>.1)h.ell(tone(hair,.71),0,[0,-.014,.061],[.087,.08,.067]);
      for(let j=-4;j<=4;j++){
        const a=Math.abs(j)*.25,x=j*.02;
        lock(h,tone(hair,1+.11*Math.cos(j*4)),[[x,.033+a*a*.069,.105-.048*a*a,.018],[x,.012,.115-a*a*.063,.026],[x*.86,-length*.6,.153-a*a*.051,.022],[x*.57,-length*(1-.36*a),.163-a*a*.04,.001]]);
      }
      for(const s of [-1,1]){
        const curl=small||detail===2;
        lock(h,hair,[[0,.067,.126,.006],[s*.022,.066,.136,.014],[s*.052,.052,.131,.018],[s*.081,curl?.056:.031,.114,.012],[s*(curl?.115:.092),curl?.087:.003,.114,.0003]],.85);
        if(stout&&length>.1) {
          sweep(h,hair,[[s*.067,.041,.106,.025],[s*.061,-.047,.156,.025],[s*.044,-.126,.171,.019],[s*.036,-.16,.166,.001]]);
          h.ring(gold,.95,.022,.006,[s*.05,-.096,.169]);
        }
      }
    }
    if (helm && (helm.arm==='p'||helm.arm==='m')) {
      h.lathe(pigment(helm),.85,[[.134,.165],[.137,.22],[.104,.282],[.035,.31],[0,.312]],undefined,undefined,[1,1,1.13])
        .ring(trim,1,.136,.01,[0,.173,0],null,[1,1.14,1]);
      for(const s of [-1,1]) h.box(pigment(helm),1,[.044,.136,.072],[s*.103,.11,.076],[.19,s*.42,0]);
      h.box(trim,1,[.023,.112,.024],[0,.143,.154]);
    } else if(hood) {
      // Cut the face opening to a peaked arch. Each successive ring recedes into the cowl.
      for(const s of [-1,1]) {
        sweep(h,hair,[[0,.201,.112,.015],[s*.061,.181,.098,.037],[s*.096,.132,.079,.025],[s*.081,.069,.106,.003]]);
        sweep(h,pigment(helm),[[s*.116,.103,.105,.03],[s*.072,.081,.139,.032],[0,.062,.16,.036]],.43);
      }
      const points=[],indices=[],rim=[],binding=[],cloth=pigment(helm);
      for(let j=0;j<=8;j++) for(let i=0;i<=40;i++){
        const a=i*Math.PI/20, u=j/8, y=Math.cos(a), x=Math.sin(a);
        const k=(1+.26*Math.sin(u*3.14))*(1-u**5);
        const fold=1+.035*Math.cos(a*10+u*2);
        const point=[.135*x*k*fold,(.1+.19*y-.051*Math.abs(x)*Math.max(0,y))*k+.16*(1-k),.157+.049*y-.37*u];
        points.push(...point);
        if(j===0)rim.push([...point,.007]);
        if(j===1)binding.push([...point,.003]);
        const v=j*41+i;
        if(i&&j)indices.push(v-42,v-1,v,v-42,v,v-41);
      }
      const hoodGeo=new THREE.BufferGeometry();hoodGeo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));hoodGeo.setIndex(indices);hoodGeo.computeVertexNormals();
      h.add(hoodGeo,cloth,0);sweep(h,trim,rim,1,.8);sweep(h,trim,binding,1,.8);
      h.add(new THREE.OctahedronGeometry(.032),trim,.75,[0,.26,.21],undefined,[.57,1,.38]);
      for(const s of [-1,1]) sweep(h,cloth,[[s*.084,.152,.018,.068],[s*.124,.05,.063,.054],[s*.133,-.087,.133,.062],[s*.175,-.14,.192,.003]]);
    } else if(fitted && stout && !helm){
      // The Dwarf crown sits behind the jaw pivot. Sweep back from the
      // forehead into the nape instead of wrapping locks across the ears.
      const short=style===3;
      const cap=new THREE.SphereGeometry(1,48,20,0,Math.PI*2,0,1.63);
      h.add(cap,tone(hair,.73),0,[0,.145,-.059],[-.53,0,0],[.119,.133,.127]);
      for(let j=-6;j<=6;j++){
        const t=j/6,a=Math.abs(t),x=t*.093;
        const crest=(short?.002:.011)*(1-a*a),lift=.009*Math.cos(j*1.4);
        lock(h,tone(hair,.93+.14*Math.sin(5*j)),[
          [x,.223-.027*a+lift*.5,.038-.07*a*a,.005],
          [x-.01,.241-.041*a+lift*.5,.022-.059*a*a,.019],
          [x*.91-.02,.261+crest-.051*a*a+lift,-.037-.031*a,.023],
          [x*.86-.01,.232+crest-.042*a*a+lift,-.119,.022],
          [x*.74,.179-.029*a,-.161,.014],
          [x*.61,.098,-.166,.001]]);
      }
      if(style===1)for(let j=-3;j<=3;j++){
        const x=j*.025;
        lock(h,hair,[[x,.169,-.134,.022],[x,.087,-.178,.028],[x*1.27,-.04,-.154,.02],[x*1.39,-.085,-.184,.001]]);
      }
      if(style===2){
        h.ell(hair,0,[0,.236,-.182],[.065,.071,.062]);
        h.ring(gold,.77,.054,.007,[0,.203,-.162]);
      }
    } else if(!scalp && !(fitted&&dead&&style===0)) {
      // A continuous scalp panel follows the hairline down behind the ear.
      const verts=[],inds=[],cols=[],buzz=style===3;
      for(let j=0;j<=10;j++) for(let i=0;i<=48;i++){
        const a=i*Math.PI/24, t=j*.1, wave=Math.cos(11*a+t*3);
        const end=(dead&&style===0?1.44:1.23)+.69*(1-Math.cos(a))+.07*Math.sin(4*a+style);
        const b=t*end, w=1+(buzz?0:.05*wave)+.04*Math.sin(3*a);
        const y=small?.179:stout?.139:.157;
        verts.push((small?.137:.122)*Math.sin(b)*Math.sin(a)*w,y+(small?.167:.151)*Math.cos(b),.153*Math.sin(b)*Math.cos(a)*w-.004);
        cols.push(.65+.33*(1-t)+.13*wave);
        const k=j*49+i;
        if(i&&j)inds.push(k-50,k-1,k,k-50,k,k-49);
      }
      const scalp=new THREE.BufferGeometry();scalp.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));scalp.setIndex(inds);scalp.computeVertexNormals();
      const off=h.c.length;h.add(scalp,hair,0);h.k.fill(5,off/3);
      inds.forEach((index,i)=>{for(let j=0;j<3;j++)h.c[off+i*3+j]*=cols[index];});
      if(buzz) {
        for(const s of [-1,1])lock(h,hair,[[s*.059,.237,.058,.024],[s*.098,.181,.057,.024],[s*.092,.122,.046,.001]]);
        for(let j=-3;j<=3;j++){
          const x=j*.026,fall=Math.abs(x)*.61,y=small?.318:stout?.278:.295;
          lock(h,tone(hair,1+.16*Math.sin(j*5)),[[x,.184-fall*.32,.132-fall*.72,.001],[x,.233-fall*.44,.114-fall,.027],[x-.026,y-fall,.054,.028],[x-.046,y+.02-fall,-.038,.001]]);
        }
      } else {
        const top=small?.338:stout?.285:.31;
        // Swept forelocks share a part, with strands fanning out from the crown.
        if(!small&&!(dead&&style===0)){
          const part=elf?(f?-.042:.002):stout?.008:f?.056:-.05;
          for(const s of [-1,1])for(let j=0;j<4;j++){
            const start=part+s*.011, end=s*(.113-.012*j), cut=(elf?.132:stout?.169:f?.144:.18)+j*.013;
            const peak=top-.006-j*.011;
            lock(h,tone(hair,1.3-.14*j),[[start,.246,.043,.024],[part+s*.022,peak,.057,.033],[end*.65,peak-.035,.111-j*.007,.032],[end*.94,cut+.037,.097-j*.007,.021],[end,cut,.076-j*.009,.0004]]);
          }
        }
        for(const s of [-1,1]){
          if(!small)lock(h,hair,[[s*.072,.242,.047,.028],[s*.103,.177,.05,.026],[s*.093,.099,.072,.001]]);
          if(style===1||style===0&&(f||elf||dead)){
            for(let j=0;j<4;j++){
              const x=.091-j*.022;
              lock(h,tone(hair,1+.18*Math.sin(j*3)),[[s*x,.24,-.04,.026],[s*(x+.014),.138,-.076-j*.02,.043],[s*(x+.022),.004,-.106-j*.026,.041],[s*(x+.064),-.162-j*.03,-.14-j*.032,.001]]);
            }
          }
          if(style===2||small&&style===0&&(!fitted||f)) {
            const x=s*(small?.112:.047);
            h.ell(hair,0,[x,top-.036,-.091],[.062,.065,.067]);
            h.ring(gold,.85,.049,.008,[x,top-.078,-.091]);
          }
          if(elf&&style===0&&!f)for(let i=0;i<3;i++)
            lock(h,tone(hair,1+.17*i),[[s*.05,.23,.09,.026],[s*.096,.29-i*.043,.021,.04],[s*.14,.302-i*.05,-.104,.026],[s*.16,.31-i*.061,-.186,.001]]);
        }
      }
      if(fitted&&small&&f&&style===0){
        // Swept copper fringe and two locks curling back to the ears.
        for(let j=0;j<7;j++){
          const t=j/6;
          lock(h,tone(hair,.75+.28*Math.cos(j*2)),[
            [.047,.261,-.002,.015],[.041-t*.031,.29-t*.033,.06,.031],
            [.02-t*.083,.266-t*.054,.101,.032],[-.025-t*.073,.224-t*.052,.122-t*.045,.023],
            [-.067-t*.039,.186-t*.047,.116-t*.074,.001]]);
        }
        for(const s of [-1,1]){
          lock(h,hair,[[s*.082,.256,.054,.026],[s*.099,.192,.079,.029],[s*.094,.126,.079,.016],[s*.102,.088,.048,.001]]);
          lock(h,tone(hair,.84),[[s*.054,.266,.053,.029],[s*.073,.234,.116,.034],[s*.104,.171,.076,.019],[s*.11,.131,.037,.001]]);
        }
      }else if(small&&style===0){
        // The strap ends at the outside rims, leaving both lenses clear.
        for(const s of [-1,1]) sweep(h,tone(hair,.32),[[s*.093,.221,.115,.014],[s*.133,.22,.036,.014],[s*.112,.213,-.089,.014],[s*.043,.209,-.139,.011]]);
        h.box(bronze,.83,[.045,.014,.013],[0,.219,.126]);
        for(const s of [-1,1]){
          h.ell(ink,.18,[s*.054,.222,.115],[.056,.053,.029]);
          h.ell(rgb(0x157888),.6,[s*.054,.222,.137],[.04,.039,.016]);
          h.ell([.5,1.6,1.5],.1,[s*.054-.012,.236,.15],[.009,.004,.002],[0,0,.42]);
          h.ring(bronze,.9,.042,.009,[s*.054,.222,.138],[0,0,0]);
        }
      }
      if (helm) h.ring(pigment(helm),.3,.134,.021,[0,.187,0],null,[1,1.11,1]).ring(trim,1,.143,.009,[0,.18,0],null,[1,1.1,1]).add(new THREE.OctahedronGeometry(.035),trim,.7,[0,.175,.16]);
    }
    // Avoid stamping the leather grain onto faces or individual hair locks.
    for(let i=0;i<h.k.length;i++) if(h.k[i]===3)h.k[i]=4;
    return h;
  }
  window.outfit = (K,mat,c,base)=>{
    const race=frames[c.race]?c.race:'human', female=c.body==='female', G=window.WI;
    const [height,span,bulk,head,hip,lean,arms,legs]=frames[race], look=G.look(c), pal=G.palette(c), skin=rgb(pal.skin[look.skin]), locks=rgb(pal.hair[look.hair]), eye=rgb(pal.eye[look.eye]);
    const eq=c.eq||c.gear||{}, slots={};
    for(const p of G.POS) if(typeof eq[p]==='string') slots[p]=G.item(eq[p]);
    const {he,ba,rg,mh,oh}=slots;
    const width=span*(female?.904:1), girth=bulk*(female?.91:1), hips=hip*(female?1.09:1);
    const metal=it=>({p:.92,m:.65,l:.09,c:0})[it?.arm]||0;
    const trim=it=>it?.q>=3?gold:it?.q>=2?bronze:iron;
    const L={...base,head,ua:base.ua*arms,fa:base.fa*arms,th:base.th*legs,sh:base.sh*legs,sx:.235*width,sy:.422,hy:.545};
    const fitted=window.DemoBodies?.ready(c);
    const B=window.vestments(K,mat,c,slots,{fitted,skin,width,girth,hips,hip,lean,pigment,trim,metal,lock});
    for(const side of ['L','R']) for(const joint of ['t','s','u','f'])
      B[joint+side].geometry.scale(1,'ts'.includes(joint)?legs:arms,1);
    B.pelvis.geometry.scale(1,Math.min(1,legs),1);
    const ctx={fitted,r:race,f:female,helm:he,skin,hair:locks,eye,trim:trim(he),ink,ivory,gold,bronze,rgb,sweep,pigment,face:look.face,style:look.style,detail:look.detail};
    const skull=['horned','troll','orc'].includes(race) ? window.WildHead(K,ctx) : ['skyhigh','skywild'].includes(race) ? sky(K,ctx) : face(K,ctx);
    for(let i=0;i<skull.k.length;i++) if(skull.k[i]===3)skull.k[i]=4;
    B.head=skull.mesh(mat);
    B.head.geometry.scale(head,head,head).translate(0,0,lean);
    const ranged=c.cls==='hunter'&&G.spec(c).auto==='ranged'&&rg, main=ranged||mh, off=ranged||main?.two?null:oh;
    B.wR=window.forgeArm(K,mat,main); B.wL=window.forgeArm(K,mat,off);
    return {B,L,skin,pants:pigment(slots.le),height:height*(female?.958:1),cloak:ba&&pigment(ba),edge:trim(ba),main,off,lean};
  };
})();
