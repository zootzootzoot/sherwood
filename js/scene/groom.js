// Warden hair. Locks are authored in millimetres from root to point. The
// wide face of each lock follows the head as the strand turns over the crown.
(() => {
  const T=THREE, sides=[-1,1], pi=Math.PI;
  window.wardenGroom=(h,{f,hair,gold,bronze,tone,face,beard,scalp})=>{
    const dark=tone(hair,.51);
    function tuft(path,light=1,flat=.65,ref=[0,0,1]) {
      const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x,y,z)));
      const n=(path.length-1)*3, sides=path[1][3]<6?5:10;
      const v=[],idx=[],uv=[],color=[];
      let side;
      const start=h.k.length;
      for(let j=0;j<=n;j++){
        const u=j/n,p=curve.getPoint(u),d=curve.getTangent(u);
        if(!j) {
          side=new T.Vector3(...ref).cross(d);
          if(side.lengthSq()<.001)side.set(1,0,0);
        }
        side.addScaledVector(d,-side.dot(d)).normalize();
        const normal=d.clone().cross(side);
        const k=Math.min(path.length-2,Math.floor(j/3)),t=j/3-k;
        const width=path[k][3]*(1-t)+path[k+1][3]*t;
        for(let i=0;i<sides;i++){
          const a=i*2*pi/sides, x=Math.cos(a),z=Math.sin(a);
          const q=p.clone().addScaledVector(side,width*x).addScaledVector(normal,width*flat*z);
          v.push(q.x*.001,q.y*.001,q.z*.001);
          uv.push(x*.5+.5,u);
          const gleam=Math.exp(-(((u-.43-.08*x)/.148)**2));
          const l=(.52+.54*u+.24*z+.19*Math.cos(5*a+u)+.1*Math.sin(8*a-u))*light;
          color.push([l+.37*gleam,l+.51*gleam,l+.86*gleam]);
          const b=j*sides+i,c=j*sides+(i+1)%sides;
          if(j)idx.push(b-sides,c-sides,b,b,c-sides,c);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(v,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(idx);g.computeVertexNormals();h.add(g,hair,0);
      h.k.fill(5,start);
      idx.forEach((point,i)=>{
        const at=start+i;
        h.t[2*at]=uv[2*point];h.t[2*at+1]=uv[2*point+1];
        for(let j=0;j<3;j++) h.c[at*3+j]*=color[point][j];
      });
    }
    if(scalp) {
      // Dark undergrowth. The asymmetric hairline recedes around each ear.
      const xyz=[],uv=[],indices=[];
      for(let j=0;j<=13;j++) for(let i=0;i<=48;i++){
        const a=i*pi/24,u=j/13;
        const b=u*(1.19+.675*(1-Math.cos(a))+.075*Math.sin(4*a)-.08*Math.sin(a));
        const r=1+.031*Math.sin(a*9+u*4);
        xyz.push(.12*Math.sin(a)*Math.sin(b)*r,.156+.145*Math.cos(b),.146*Math.cos(a)*Math.sin(b)*r-.009);
        uv.push(i/48,u);
        const k=j*49+i;
        if(i&&j)indices.push(k-50,k-1,k,k-50,k,k-49);
      }
      const cap=new T.BufferGeometry(),start=h.k.length;
      cap.setIndex(indices);cap.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      cap.setAttribute('uv',new T.Float32BufferAttribute(uv,2));cap.computeVertexNormals();
      h.add(cap,dark,0);h.k.fill(5,start);
      // Deep part above one brow. Short side tucked back, long side
      // catching the wind at the temple. Unequal bends break up the fringe.
      tuft([[-55,212,85,16],[-11,278,66,41],[64,293,18,43],[104,259,-39,33],[115,213,-103,11],[108,180,-131,.3]],1.04,.8);
      tuft([[-63,215,80,13],[-23,263,112,38],[42,269,111,40],[101,227,69,26],[135,218,-28,.4]],1.22);
      tuft([[-53,211,99,8],[-21,234,139,23],[43,231,145,25],[89,197,108,18],[119,202,42,.4]],1.11);
      tuft([[-55,217,95,6],[-23,213,142,15],[22,193,152,16],[63,193,141,10],[85,171,119,.2]],1.31,.54);
      tuft([[-58,215,105,2],[-26,259,135,4],[6,272,141,3],[53,268,131,.2]],1.88);
      tuft([[0,209,159,3],[23,200,165,3],[48,196,156,.2]],1.65);
      tuft([[-31,252,117,2],[2,255,155,4],[45,246,164,5],[76,224,137,.1]],1.93);
      tuft([[-62,214,79,2],[-81,220,112,4],[-98,196,103,4],[-107,178,86,.2]],1.86);
      tuft([[-34,218,131,2],[-7,206,162,4],[26,203,172,4],[56,192,159,.2]],1.71);
      tuft([[-47,229,119,2],[-26,212,149,7],[6,194,156,8],[24,171,149,.2]],1.34);
      tuft([[-35,219,122,3],[-20,196,147,6],[9,186,151,.1]],.87);
      tuft([[-27,266,120,3],[7,276,139,8],[51,266,132,7],[91,232,106,.2]],1.56);
      tuft([[15,269,68,14],[57,299,93,21],[111,286,49,15],[143,297,6,.2]],.99);
      tuft([[-56,208,90,11],[-86,234,74,26],[-112,207,39,29],[-126,173,-16,19],[-137,192,-77,.1]],1.17);
      tuft([[-53,218,102,6],[-76,212,113,13],[-97,174,78,18],[-100,128,77,.2]],1.2);
      tuft([[-81,240,68,7],[-102,240,65,8],[-131,212,6,.1]],1.52);
      // A broken fan flows back from the crown. Female locks gather at
      // the nape, the male cut turns out into shorter windblown points.
      for(let i=-4;i<=4;i++) {
        const a=i*.315,x=Math.sin(a),z=Math.cos(a);
        const fall=9*Math.sin(i*5), span=f?143:100;
        tuft([[-23+x*42,261,38,17],[x*86-12,288-32*x*x,-60*z,38],
          [x*119,224,-139*z,37],[x*129+12,142+fall,-158*z,32],
          [x*span+19,89+fall,-159*z,21],[x*span+33,58+fall,-171*z,.2]],1+.18*Math.cos(i*5),.68,[0,1,0]);
        tuft([[x*86-20,277,-56*z,14],[x*114-19,239,-126*z,21],[x*125,171+fall,-175*z,24],
          [x*131+33,128+fall,-167*z,15],[x*136+41,96+fall,-158*z,.3]],1.18,.84,[x,0,-z]);
        if(i%2) tuft([[x*109-19,243,-124*z,3],[x*134-10,202,-174*z,6],
          [x*139+24,141+fall,-182*z,4],[x*124+45,125+fall,-180*z,.2]],1.75,.65,[x,0,-z]);
      }
      for(const s of sides){
        const side=p=>p.map(([x,y,z,r])=>[s*x,y,z,r]);
        tuft(side([[85,211,41,20],[112,164,52,18],[106,119,56,14],[92,81,75,.3]]),.9);
        tuft(side([[81,249,67,15],[113,218,37,26],[131,194,-34,23],[125,205,-101,.2]]),1.17);
        tuft(side([[104,145,-26,27],[116,93,-57,27],[124,61,-96,20],[152,50,-117,.2]]),1.02,.68,[s,0,0]);
        if(f){
          tuft(side([[92,182,48,12],[113,128,59,16],[99,59,90,12],[113,12,108,7],[92,-16,119,.2]]),1.42);
          tuft(side([[108,137,-74,23],[125,114,-92,28],[119,89,-141,26],[95,74,-174,14],[82,66,-183,.2]]),1.16,.84,[s,0,0]);
        }
      }
      if(f) {
        for(let i=-3;i<=3;i++) {
          const x=i*28;
          tuft([[x,178,-109,24],[x*.86+9,116,-182,39],[x*.42+23,75,-214,29],[x*.51+65,12,-288,38],
            [x*.7+77,-52,-347,34],[x*.77+39,-119+9*Math.sin(i),-365,20],[x*.86+44,-189+34*Math.sin(i*4),-371,.1]],1+.14*Math.sin(i*4),.71,[0,0,-1]);
        }
        // A leather keeper gathers the tail. A few escaped locks catch the light.
        const tie=[.025,.075,-.213],rot=[.78,0,-.44];
        h.ring(tone(hair,.28),.15,.056,.011,tie,rot,[1,.67,1]);
        h.ring(bronze,.87,.058,.004,tie,rot,[1,.68,1]);
        for(let j=-2;j<=2;j++){
          const x=j*18,fall=22*Math.sin(j*4);
          tuft([[x+25,68,-229,9],[x+73,8,-303,16],[x+59,-60+fall,-386,17],
            [x+11,-107+fall,-402,11],[x-17,-138+fall,-395,.2]],1.42+.28*Math.sin(j*5),.65,[0,0,-1]);
        }
        // A bound side plait keeps the hair out of the bowstring.
        for(let i=0;i<8;i++){
          const s=i%2?1:-1, y=180-i*27;
          tuft([[-108,y+6,25,8],[-116+s*11,y-7,23,14],[-118-s*10,y-30,32,10],[-123,y-46,25,.2]],1+s*.17);
        }
        h.ring(bronze,.92,.019,.004,[-.119,-.026,.025]);
        tuft([[-117,-18,25,13],[-119,-54,31,16],[-135,-93,52,.1]],1.33);
      }
    }
    if(beard) {
      // Cheek and jaw depth in mm at the eight beard roots for each face.
      const anchors=[
        [[124,123],[118,115],[114,109],[111,103],[107,96],[102,91],[96,84],[85,72]],
        [[124,124],[119,116],[115,112],[113,108],[110,104],[107,101],[102,97],[95,90]],
        [[124,123],[117,113],[113,106],[109,97],[104,86],[98,79],[89,69],[76,51]],
        [[124,123],[119,115],[115,111],[112,106],[109,101],[105,97],[99,91],[91,83]]
      ][face];
      const roots=h.k.length;
      h.ell(dark,0,[0,.009,.068],[.082,.046,.069]);
      for(const s of sides) {
        h.ell(dark,0,[s*.068,.029,.065],[.026,.054,.052],[.07,-s*.42,-s*.43]);
        h.ell(dark,0,[s*.074,.044,.072],[.018,.035,.038],[-.58,-s*.76,0]);
      }
      h.k.fill(5,roots);
      for(const s of sides){
        const side=p=>p.map(([x,y,z,r])=>[s*x,y,z,r]);
        tuft(side([[90,128,37,8],[98,86,53,15],[90,48,61,21],[72,11,73,24],[39,-27,88,.2]]),.82);
        tuft(side([[94,103,48,8],[94,68,56,14],[88,41,88,18],[68,8,116,17],[38,-24,125,.2]]),1.08);
        tuft(side([[89,86,62,2],[89,58,81,7],[80,35,101,7],[61,15,111,.2]]),1.28);
        tuft(side([[95,97,51,2],[94,69,66,5],[87,38,89,6],[70,16,105,.1]]),1.76);
        tuft(side([[97,73,56,2],[92,52,77,3],[84,33,88,.2]]),1.94);
        for(let i=0;i<8;i++){
          const x=i*11+5,a=x/90,y=35+45*a*a;
          tuft(side([[x,y,anchors[i][0]-4,2],[x,y-14,anchors[i][1]+1,13],
            [x*.94,4+17*a*a,133-61*a*a,16],[x*.79,-21+24*a*a,140-55*a*a,12],
            [x*.65+3,-48+37*a*a+7*Math.sin(4*i+s),135-46*a*a,.1]]),1.03+.25*Math.cos(i*5+s),.89);
        }
        tuft(side([[79,67,78,2],[77,45,99,8],[62,30,114,9],[56,12,124,.2]]),1.12);
        tuft(side([[44,32,113,4],[46,15,135,8],[41,-9,144,7],[25,-31,145,.2]]),1.25);
        tuft(side([[13,31,125,3],[19,10,144,9],[9,-9,153,8],[8,-37,148,.1]]),1.19);
        // Split moustache. Leave daylight at the center of the upper lip.
        tuft(side([[1,69,121,4],[15,67,131,11],[34,63,132,12],[55,47,121,12],[70,26,111,.1]]),1.11,.87);
        tuft(side([[2,69,127,2],[19,71,136,5],[39,64,136,5],[52,58,128,.2]]),1.42);
        tuft(side([[4,67,136,1],[19,71,141,2.5],[37,63,142,2.5],[54,49,132,.1]]),1.55);
        tuft(side([[7,57,130,2],[26,60,137,5],[46,49,132,6],[58,24,124,.2]]),.9);
      }
      tuft([[-17,31,126,3],[0,27,132,13],[5,6,146,10],[-3,-11,148,.2]],1.25);
    }
  };
})();
