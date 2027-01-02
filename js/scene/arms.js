// Grips are at the local origin. The long axis is +Y, the shield faces +Z.
// Build only at equipment change. All fittings join the fighter's single skinned mesh.
(function () {
  const steel = [.32,.36,.43], iron = [.10,.115,.15], edge = [.82,.87,.94];
  const brass = [.79,.44,.115], copper = [.43,.195,.09], walnut = [.205,.085,.032];
  const oak = [.38,.181,.066], hide = [.082,.037,.022], bone = [.73,.63,.42];
  const amethyst = [1.45,.18,3.8], ice = [.15,1.45,3.8], ember = [3.8,.39,.055];
  const moss = [.21,2.7,.73], gold = [3.2,1.74,.22], red = [.42,.027,.019], blue = [.022,.065,.24];
  const sides = [-1,1], pi = Math.PI;
  window.forgeArm = (Kit, mat, it, staffLength=1.18) => {
    const k = new Kit();
    let stringStart;
    if (!it) return k.mesh(mat);
    const T = THREE, slot = it.slot, n = WI.hint(it), fine = it.q >= 2, rare = it.q >= 3, epic = it.q >= 4;
    const fiery = /fire|flame|magma|burn|sear|forge|blood|smolder|torch|sun/i.test(n);
    const cold = /ice|frost|pale|water|tide|wave|wind|sky|crystal/i.test(n);
    const wild = /fel|venom|rot|viper|toxic|tree|leaf|bough|poison|dream|thorn/i.test(n);
    const night = /shadow|soul|nether|gloom|dark|dusk|witch|haunt|despair|vex/i.test(n);
    const holy = /holy|sacred|light|crusad|righteous|sun/i.test(n) && !/unholy/i.test(n);
    const dye = fiery ? red : wild ? [.024,.19,.13] : night ? [.14,.041,.235] : blue;
    const gem = holy ? gold : fiery ? ember : wild ? moss : cold ? ice : night ? amethyst :
      slot === 'T' ? amethyst : slot === 'of' ? moss : ice;
    const trim = /copper|bronze/i.test(n) ? copper : cold ? edge : fine || holy || it.two ? brass : steel;
    const haft = wild ? oak : night ? hide : walnut;
    // Sections of tapered, faceted wood, wire or metal between arbitrary points.
    function rod(c, a, b, r, top = r, metal = .1, seg = 8) {
      const from = new T.Vector3(...a), to = new T.Vector3(...b), d = to.clone().sub(from);
      const g = new T.CylinderGeometry(top,r,d.length(),seg);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
      k.add(g, c, metal, from.lerp(to,.5).toArray());
    }
    function stem(c, path, metal = .1) {
      for (let i = 1; i < path.length; ++i) {
        const a = path[i-1], b = path[i];
        rod(c,a,b,a[3],b[3],metal);
      }
    }
    function band(y,r,h,c = trim,metal = .91) {
      rod(c,[0,y-h/2,0],[0,y+h/2,0],r,r,metal,12);
    }
    function grip(lo,hi,r = .026) {
      const count = Math.ceil((hi-lo)/.032);
      for (let i = 0; i < count; ++i) {
        const y = lo+(hi-lo)*(i+.5)/count;
        k.add(new T.CylinderGeometry(r,r+.003,(hi-lo)/count,10,1,true),i%2 ? hide : [.13,.058,.032],.04,[0,y,0],[0,0,.14]);
      }
      for (const y of [lo,hi]) band(y,r+.005,.016);
    }
    // Inset plate and polished bevel for a custom silhouette in the XY plane.
    function plate(c, points, depth, pos = [0,0,0], bevel = .004, metal = .86, rot) {
      const shape = new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
      const g = new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,steps:1});
      k.add(g.translate(0,0,-depth/2),c,metal,pos,rot);
    }
    function crystal(pos,scale,c = gem) {
      k.add(new T.OctahedronGeometry(1),c,.18,pos,[.1,.42,.08],scale);
    }
    function haftEnd(lo,hi,r) {
      rod(haft,[0,lo,0],[0,hi,0],r,r*1.12);
      band(lo,r*1.3,.044);
      band(hi-.04,r*1.36,.047);
      grip(-.096,.096,r+.003);
    }

    if (slot==='S' && /scythe/i.test(n)) {
      haftEnd(-.56,.93,.027);
      plate(edge,[[-.087,.95],[.159,.975],[.374,.936],[.562,.835],[.764,.622],[.461,.791],[.278,.838],[-.087,.85]],.014);
      plate(iron,[[-.087,.95],[.159,.975],[.374,.936],[.562,.835],[.682,.707],[.476,.84],[.268,.889],[-.087,.871]],.029);
      band(.904,.057,.133);
      crystal([0,.904,0],[.047,.053,.087],amethyst);
    } else if (slot==='M' && /shovel/i.test(n)) {
      haftEnd(-.43,.761,.026);
      for (const s of sides) rod(haft,[0,-.43,0],[s*.093,-.56,0],.023);
      rod(haft,[-.106,-.56,0],[.106,-.56,0],.027);
      plate(steel,[[-.136,.72],[.136,.72],[.129,.935],[0,1.04],[-.129,.935]],.012);
      rod(iron,[0,.683,0],[0,.915,0],.041,.006,.95);
    } else if (['d','s','S'].includes(slot)) {
      const short = slot === 'd', large = slot === 'S';
      const sweep = /scimitar|talwar|cutlass|sabre|saber|fang|tusk|talon/i.test(n);
      const h = short ? .425 : large ? 1.15 : .864, w = short ? .043 : large ? .079 : .053;
      const guard = short ? .088 : large ? .185 : .137, butt = large ? -.234 : -.108;
      haftEnd(butt,.09,.019);
      k.add(new T.DodecahedronGeometry(.036),trim,.91,[0,butt-.015,0]);
      // Each station describes both cutting edges, the central ridge and thickness.
      // Keep the spine and the inlay continuous through the knife's swept tip.
      // Stepping backwards along the blade folds the bevel over the fuller.
      const sections = short ?
        [[0,-1,1],[.14,-1.04,1.05],[.34,-.85,1.15],[.55,-.54,1.31],[.74,-.04,1.46],[.88,.63,1.65],[1,1.96,1.96]] :
        sweep ? [[0,-1,1],[.58,-.72,1.1],[.82,-.41,1.67],[1,1.65,1.65]] :
        large ? [[0,-1.27,1.27],[.12,-.98,.98],[.18,-1.2,1.2],[.23,-.92,.92],[.75,-.84,.84],[.75,-1.06,1.06],[.91,-.92,.92],[1,0,0]] :
        [[0,-1.1,1.1],[.12,-1,1],[.72,-.88,.88],[.88,-.79,.79],[1,0,0]];
      for (const face of sides) {
        const layers = large || rare ? [-1,-.71,-.105,.105,.71,1] : [-1,-.72,0,.72,1];
        const line = sections.map(([t,l,r])=>layers.map(u=>[
          w*((l+r)+(r-l)*u)/2,.09+h*t,face*(r-l)*.011*(1-.3*t)*(1-Math.abs(u)**2)
        ]));
        for (let i=1;i<layers.length;i++) {
          const verts = [];
          for (let j=1;j<line.length;j++) {
            const a=line[j-1],b=line[j];
            const triangle = (p,q,r) => face<0 ? verts.push(...p,...r,...q) : verts.push(...p,...q,...r);
            triangle(a[i-1],a[i],b[i-1]);
            if(j<line.length-1) triangle(b[i-1],a[i],b[i]);
          }
          const g = new T.BufferGeometry();
          g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
          g.computeVertexNormals();
          const fuller = layers.length===6 && i===3;
          k.add(g, i===1 || i===layers.length-1 ? edge : fuller ? rare ? gem : iron : large || epic ? dye : steel,fuller && rare ? .2 : .92);
        }
      }
      for(const s of sides) {
        const tip = [s*guard,.09+(rare ? .055 : -.018),0];
        rod(trim,[0,.09,0],tip,.04,.018,.94);
        k.add(new T.DodecahedronGeometry(.028),trim,.9,tip);
      }
      k.box(trim,.95,[.082,.082,.061],[0,.095,0],[0,0,pi/4]);
      if (fine) for(const face of sides)crystal([0,.095,face*.034],[.031,.035,.021]);
    } else if (slot==='a' || slot==='A' || slot==='P') {
      const pole = slot==='P', bis = slot==='A', head = pole ? .82 : bis ? .84 : .63;
      haftEnd(pole ? -.65 : bis ? -.34 : -.21,head+.074,bis ? .033 : .026);
      const wings = pole ? /halberd|glaive|axe/i.test(n) ? [1] : [] : bis ? sides : [1];
      for (const s of wings) {
        const a = bis ? 1.24 : pole ? .76 : 1.31;
        const wing = (c,pts,d)=>plate(c,pts.map(([x,y])=>[x*s*a,y*a]),d,[0,head,0]);
        wing(edge,[[0,.052],[.12,.1],[.184,.185],[.226,.083],[.231,-.036],[.188,-.148],[.095,-.21],[.111,-.097],[0,-.053]],.014);
        wing(bis || epic ? fiery || !wild && !night && !cold ? red : dye : steel,[[0,.052],[.123,.1],[.179,.17],[.193,.063],[.198,-.021],[.161,-.126],[.1,-.197],[.108,-.095],[0,-.055]],.036);
      }
      if(!pole && !bis) k.box(iron,.94,[.086,.115,.079],[-.064,head,0]);
      band(head,.057,.156,iron);
      for(const s of sides) band(head+s*.075,.061,.019);
      if(pole) {
        k.blade(edge,.98,.072,.37,.023,0,[0,head+.062,0]);
        k.blade(rare ? dye : iron,.92,.036,.286,.027,0,[0,head+.062,0]);
        for (const s of sides) k.cone(trim,.9,.021,.154,[s*.054,head+.097,0],[0,0,-s*.64]);
      } else if (bis || rare) k.cone(edge,.9,.044,.122,[0,head+.139,0]);
      if(fine) crystal([0,head,0],[.045,.056,.076]);
    } else if (slot==='m' || slot==='M') {
      const big = slot==='M', y = big ? .803 : .547;
      haftEnd(big ? -.32 : -.135,y+.056,big ? .034 : .024);
      if (/hammer|pummel|maul|ironfoe|demolish/i.test(n) || big && !/club|scepter/i.test(n)) {
        const w = big ? .22 : .145, h = w*.52;
        plate(iron,[[-w,-h],[w,-h],[w,h],[-w,h]],h*1.52,[0,y,0],.019);
        for(const s of sides) {
          k.box(trim,.95,[w*.17,h*2.47,h*2.08],[s*w*.62,y,0]);
          k.box(steel,.91,[w*.24,h*1.98,h*1.61],[s*w,y,0]);
          k.box(brass,.92,[.031,1.53*h,.022],[0,y,s*(h*.76+.022)]);
          k.box(brass,.92,[h*1.25,.031,.021],[0,y+h*.24,s*(h*.76+.023)]);
        }
      } else if (/cudgel|truncheon|giant club/i.test(n)) {
        rod(oak,[0,y-.24,0],[0,y+.1,0],.033,.092);
        band(y+.049,.09,.036,iron); band(y-.117,.061,.029,iron);
      } else {
        const r = big ? .151 : .113;
        k.add(new T.DodecahedronGeometry(r),iron,.88,[0,y,0]);
        for(const s of sides) band(y+s*r*.76,r*.59,.034);
        for(let i=0;i<8;i++) {
          const a = i*pi/4;
          if (/flange|scepter/i.test(n)) k.box(trim,.9,[.02,r*1.85,r*.91],[Math.sin(a)*r*.68,y,Math.cos(a)*r*.68],[0,a,0]);
          else rod(steel,[0,y,0],[Math.cos(a)*r*1.54,y+(i%2-.5)*r,Math.sin(a)*r*1.54],r*.54,0,.94);
        }
        k.cone(edge,.95,.036,.119,[0,y+r+.038,0]);
      }
    } else if(slot==='T') {
      // A fork of thornwood curls round a suspended shard. Old staves grow a
      // second spur and a broken brass halo on a different plane.
      haftEnd(-staffLength,.63,.027);
      band(-staffLength+.018,.037,.067,iron);
      for (const s of sides) {
        stem(s===1 ? oak : haft,[[0,.55,0,.034],[s*.054,.692,s*.017,.038],[s*.123,.78,0,.031],
          [s*.135,.905,-s*.022,.024],[s*.102,.965,-s*.024,.019],[s*.088,1.045+s*.062,0,.002]]);
        stem(oak,[[s*.041,.67,0,.024],[s*.136,.664,.021,.02],[s*.172,.736,.024,.001]]);
        if(fine) stem(trim,[[0,.635,0,.016],[s*.094,.716,-s*.04,.013],[s*.129,.851,-s*.031,.005]],.94);
      }
      crystal([0,.887,0],[.088,.163,.086]);
      if(rare) {
        k.add(new T.TorusGeometry(.183,.013,6,24,1.52*pi),trim,.96,[0,.903,0],[.34,.52,.75*pi]);
        for(const s of sides) crystal([s*.166,.9,-s*.078],[.026,.049,.029]);
      }
      for(const y of [-.55,.448,.49]) band(y,.034,.018);
    } else if(slot==='wa2') {
      haftEnd(-.118,.284,.019);
      band(.186,.027,.045,steel);
      crystal([0,.377,0],[.051,.117,.055]);
      for(const s of sides) stem(brass,[[0,.244,0,.027],[s*.062,.321,0,.015],[s*.061,.384,0,.001]],.91);
    } else if(slot==='ra') {
      const span = /short/i.test(n) ? .595 : .763;
      for(const s of sides) {
        const path = [[0,0,.023],[.2,.009,.037],[.35,-.023,.041],[.58,-.121,.025],[.825,-.248,.015],[.933,-.26,.013],[1,-.217,.003]];
        stem(oak,path.map(([y,z,r])=>[0,y*s*span,z,r]));
        if(fine) stem(rare ? trim : haft,path.slice(1,6).map(([y,z,r])=>[0,y*s*span,z+r*.91,r*.32]),rare ? .91 : .1);
        band(.19*s*span,.042,.033);
        if(rare) k.blade(trim,.82,.026,.162,.016,0,[0,s*.32*span,0],[s*.62,0,s===1 ? 0 : pi]);
      }
      grip(-.121,.121);
      stringStart=k.k.length;
      for(const s of sides)rod(bone,[0,0,-.26],[0,s*.933*span,-.26],.004);
    } else if(slot==='gu') {
      plate(haft,[[-.049,.468],[.049,.468],[.049,.02],[.124,-.172],[.143,-.326],[-.031,-.326],[-.051,-.05]],.062,[0,0,0],.009);
      k.box(trim,.9,[.194,.031,.091],[.052,-.322,0]);
      const flare = /blunder|howitzer/i.test(n);
      rod(iron,[-.062,.02,0],[-.062,.808,0],.053,flare ? .087 : .034,.96,12);
      for(const y of [.099,.344,.746]) rod(trim,[-.053,y,0],[-.053,y+.036,0],flare ? .09 : .062,flare ? .09 : .062,.95,12);
      rod([.008,.005,.01],[-.062,.808,0],[-.062,.811,0],flare ? .075 : .025);
      k.ring(brass,.95,.059,.012,[.046,.084,0],[0,0,0]);
      for (const s of sides) k.box(steel,.94,[.133,.193,.014],[-.022,.031,s*.046]);
      if (rare) {
        k.box(steel,.88,[.076,.131,.03],[-.128,.227,0]);
        rod(brass,[-.171,.034,0],[-.171,.403,0],.029,.038,.85);
      }
    } else if(slot==='sd') {
      const round = /buckler|round|mirror|core/i.test(n), tower = /wall|tower/i.test(n);
      const rim = round ? Array.from({length:28},(_,i)=>[Math.sin(i*pi/14)*.308,Math.cos(i*pi/14)*.308]) :
        [[0,.39],[.293,.275],[.269,-.081],[tower ? .234 : .174,-.305],[0,-.45],[-(tower ? .234 : .174),-.305],[-.269,-.081],[-.293,.275]];
      for(const [scale,z,c] of [[1,0,trim],[.914,.022,iron],[.861,.032,dye]]) plate(c,rim.map(([x,y])=>[x*scale,y*scale]),.038,[0,0,z]);
      rim.forEach(([x,y],i)=>{if(!round || i%2===0) k.add(new T.IcosahedronGeometry(.014),edge,.93,[x*.947,y*.947,.026]);});
      // Raised stag mask and split antlers.
      for (const s of sides) {
        stem(edge,[[0,.009,.058,.016],[s*.124,.109,.058,.018],[s*.151,.204,.058,.002]],.82);
        stem(edge,[[s*.094,.089,.058,.014],[s*.068,.184,.058,.001]],.82);
        stem(edge,[[s*.119,.107,.058,.012],[s*.202,.134,.058,.001]],.82);
        k.cone(edge,.91,.028,.126,[s*.088,.003,.066],[0,0,-s*1.05]);
      }
      k.add(new T.OctahedronGeometry(1),edge,.83,[0,-.064,.068],[0,0,0],[.086,.144,.058]);
      if(rare) crystal([0,-.036,.118],[.029,.058,.023]);
      rod(hide,[0,-.105,-.091],[0,.105,-.091],.021);
      for(const y of [-.105,.105])k.box(iron,.72,[.046,.035,.09],[0,y,-.055]);
    } else if(slot==='of') {
      if(/book|tome|grimoire|codex/i.test(n)) {
        k.box(bone,.03,[.205,.276,.077],[0,0,0]);
        for(const s of sides) {
          k.box(dye,.16,[.234,.297,.013],[0,0,s*.044]);
          k.box(trim,.93,[.082,.082,.01],[0,0,s*.057],[0,0,pi/4]);
        }
        k.box(hide,.09,[.034,.301,.113],[-.103,0,0]);
        for(const y of [-.112,.112]) k.box(trim,.9,[.041,.019,.12],[-.103,y,0]);
      } else if(/skull/i.test(n)) {
        const black = [.003,.002,.005];
        k.add(new T.IcosahedronGeometry(.127,1),bone,.03,[0,.104,0]);
        k.box(bone,.05,[.148,.091,.149],[0,.015,.027]);
        for (const s of sides) {
          k.add(new T.IcosahedronGeometry(.048,1),black,.02,[s*.049,.091,.094],[0,0,s*.32],[.87,.71,.74]);
          crystal([s*.049,.088,.129],[.011,.007,.009],moss);
          rod(bone,[s*.096,.041,.038],[s*.132,-.044,.073],.023,0);
        }
        crystal([0,.043,.108],[.013,.022,.012],black);
        for(let i=-3;i<=3;i++) k.box(bone,.02,[.015,.029,.013],[.019*i,-.035,.091]);
      } else if(/bucket/i.test(n)) {
        k.ring(iron,.84,.154,.009,[0,-.14,0],[0,0,0]);
        k.lathe(haft,.06,[[.153,-.141],[.109,-.36],[0,-.36]],undefined,undefined,undefined,12);
        for(const [r,y] of [[.155,-.154],[.12,-.337]]) {
          k.add(new T.CylinderGeometry(r,r-.003,.021,12,1,true),steel,.91,[0,y,0]);
        }
      } else if(/scepter/i.test(n)) {
        haftEnd(-.104,.281,.023);
        k.add(new T.DodecahedronGeometry(.081),brass,.94,[0,.329,0]);
        crystal([0,.335,0],[.057,.152,.103],ember);
        for (const s of sides) rod(brass,[0,.25,0],[s*.118,.391,0],.032,.004,.91);
      } else if(/lantern/i.test(n)) {
        k.ring(brass,.92,.072,.009,[0,-.038,0],[0,0,0]);
        band(-.203,.076,.182,gold,.07);
        for(const y of [-.105,-.299]) band(y,.104,.027,iron);
        for(const s of sides) for(const t of sides) k.box(brass,.88,[.014,.194,.014],[.061*s,-.201,.061*t]);
      } else {
        band(.056,.091,.054);
        k.add(new T.IcosahedronGeometry(.105,1),gem,.24,[0,.149,0]);
        k.ring(brass,.94,.118,.011,[0,.15,0],[.4,.42,0]);
        if(rare) k.ring(trim,.93,.139,.008,[0,.15,0],[1.34,.05,.64]);
      }
    }
    const mesh=k.mesh(mat);
    if(stringStart!==undefined)mesh.geometry.userData.stringStart=stringStart;
    return mesh;
  };
})();
