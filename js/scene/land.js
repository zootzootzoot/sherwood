// The land you travel through: road, trees, sky, weather, camps and inns, in ten looks by day and night, and the final image pass.
// The same world serves everyday travel and fights. A fight adds rain, a wet road that mirrors, lightning and the ambush site (arena, storm, reflect, sight).
(function () {
  const T = THREE, CH = 30; // chunk length in metres
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rr = (a, b) => a + (b - a) * R();
  const MOON = new T.Vector3(0.28, 0.26, -1).normalize();
  const FOG = new T.Color(0x2a484e), SKY = { top: { value: new T.Color() }, mid: { value: new T.Color() }, orb: { value: new T.Color(1, .94, .78) }, sun: { value: 0 }, ridge: { value: 1 }, cover: { value: 1 } };
  const wind = { value: 0 }, bolt = { value: 0 }, feet = { value: Array.from({ length: 4 }, () => new T.Vector3(0, 9, 0)) }, wet = { ref: { value: null }, mat: { value: new T.Matrix4() }, k: { value: 0 } };
  // Noise is baked once into a small texture. Looking it up is far cheaper than computing it for every pixel,
  // and its smaller copies stop far surfaces from shimmering.
  const noiseTex = (() => {
    const N = 512, H = new Float32Array(N * N), D = new Uint8Array(N * N * 4), L = [];
    for (let o = 0; o < 6; o++) { const c = 8 << o, a = new Float32Array(c * c); for (let i = 0; i < a.length; i++) a[i] = R(); L.push([c, a]); }
    const at = (o, x, y) => { const [c, a] = L[o], u = x / N * c, v = y / N * c, i = u | 0, j = v | 0; let f = u - i, g = v - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const i1 = (i + 1) % c, j1 = (j + 1) % c; return (a[j * c + i] * (1 - f) + a[j * c + i1] * f) * (1 - g) + (a[j1 * c + i] * (1 - f) + a[j1 * c + i1] * f) * g; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, k = .5; for (let o = 0; o < 5; o++) { s += k * at(o, x, y); k *= .5; } H[y * N + x] = s; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = (y * N + x) * 4, h = (a, b) => H[((b + N) % N) * N + (a + N) % N]; D[p] = H[y * N + x] * 255; D[p + 1] = at(2, x, y) * 255;
      D[p + 2] = Math.max(0, Math.min(255, 128 + (h(x - 1, y) - h(x + 1, y)) * 1400)); D[p + 3] = Math.max(0, Math.min(255, 128 + (h(x, y - 1) - h(x, y + 1)) * 1400)); }
    const t = new T.DataTexture(D, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return { value: t };
  })();
  const NOISE = `
  uniform sampler2D uN;
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){return texture2D(uN,p/32.).g;}
  float fbm(vec2 p){return texture2D(uN,p/8.).r;}
  vec2 nn(vec2 p){return texture2D(uN,p/8.).ba*2.-1.;}`;

  function mesh(pos, col, extra) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    if (extra) for (const k in extra) g.setAttribute(k, new T.Float32BufferAttribute(extra[k][0], extra[k][1]));
    g.computeVertexNormals(); return g;
  }
  function smooth(g) { // share normals between touching faces
    const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
    for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(k, v); }
    for (let i = 0; i < p.count; i++) { const v = m.get(key(i)), l = Math.hypot(...v) || 1; n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); } return g; }
  const hills = (x, z) => { // repeats every CH metres
    const w = Math.PI * 2 / CH, e = Math.max(0, Math.abs(x) - 2.6);
    return Math.min(e * 0.16, 1.5) * (1 + 0.5 * Math.sin(z * w * 2 + x)) + 0.05 * Math.sin(z * w * 5 + x * 2.2) * Math.min(1, Math.abs(x) / 1.5)
      - 0.05 * (Math.exp(-((x - 0.62) ** 2) * 22) + Math.exp(-((x + 0.62) ** 2) * 22));
  };

  // Gnarled bare trees grown branch by branch, with sparse leaf cards at the tips
  function tree() {
    const P = [], C = [], LP = [], LU = [], P2 = [], C2 = [];
    const up = new T.Vector3(0, 1, 0);
    const fullUV=[],simpleUV=[],fork=new T.Vector3();
    function tube(pts, rad, sides, points, colors, root=false) {
      const uv=points===P?fullUV:simpleUV;
      let along=0;
      const rings = pts.map((p, i) => {
        const d = (pts[i + 1] || p).clone().sub(pts[i - 1] || p).normalize();
        const a = new T.Vector3(1, 0.13, 0.2).cross(d).normalize(), b = d.clone().cross(a);
        return Array.from({ length: sides }, (_, k) => { const t = k / sides * 6.283, w = rad[i] * (1 + 0.22 * Math.sin(k * 2.4 + i));
          return p.clone().addScaledVector(a, Math.cos(t) * w).addScaledVector(b, Math.sin(t) * w); });
      });
      for(let i=0;i<rings.length-1;i++){
        const next=along+pts[i].distanceTo(pts[i+1])/(root?1.7:2.6);
        for(let k=0;k<sides;k++){
          const s=.86+.2*Math.sin(k*3.1);
          for(const corner of [0,1,2,1,3,2]){
            const j=k+(corner&1),v=rings[i+(corner>>1)][j%sides];
            points.push(v.x,v.y,v.z);
            colors.push(.115*s,.1*s,.09*s);
            uv.push(j/sides,corner<2?along:next,root?1:0);
          }
        }
        along=next;
      }
    }
    function leaf(p) { for (let i = 0; i < 3; i++) {
      const s = rr(0.7, 1.35), n = new T.Vector3(rr(-1, 1), rr(-.3, .3), rr(-1, 1)).normalize(), a = up.clone().cross(n).normalize().multiplyScalar(s), b = n.clone().cross(a).normalize().multiplyScalar(s);
      const o = p.clone().add(new T.Vector3(rr(-.5, .5), rr(-.4, .4), rr(-.5, .5)));
      const q = [[-1, -1], [1, -1], [-1, 1], [1, -1], [1, 1], [-1, 1]];
      for (const [u, v] of q) { const w = o.clone().addScaledVector(a, u).addScaledVector(b, v); LP.push(w.x, w.y, w.z); LU.push(u * .5 + .5, v * .5 + .5); }
    } }
    function grow(p, d, len, r, depth) {
      const pts = [p.clone()], rad = [r], n = depth === 0 ? 6 : 4; let q = p.clone(), dir = d.clone();
      for (let i = 1; i <= n; i++) {
        dir.add(new T.Vector3(rr(-.28, .28), rr(-.08, .16), rr(-.28, .28))).normalize();
        q = q.clone().addScaledVector(dir, len / n); pts.push(q); rad.push(r * (1 - 0.62 * i / n));
      }
      if (depth === 0) {
        rad[0] *= 1.75;
        fork.copy(pts[1]);
      }
      tube(pts, rad, depth === 0 ? 12 : depth === 1 ? 6 : 3, P, C); if (depth < 2) tube(depth ? [pts[0], pts[2], pts[4]] : pts, depth ? [rad[0], rad[2], rad[4]] : rad, depth ? 4 : 7, P2, C2); else if (depth === 2) tube([pts[0], pts[4]], [rad[0] * 1.2, rad[4]], 3, P2, C2);
      if (depth >= 2 || (depth === 1 && R() < .5)) leaf(q);
      if (depth < 3) { const k = depth === 0 ? 6 : 3; for (let i = 0; i < k; i++) {
        const at = pts[Math.min(n, Math.floor(n * rr(depth === 0 ? .5 : .35, 1.05)))], a = rr(0, 6.283);
        const nd = dir.clone().multiplyScalar(.45).add(new T.Vector3(Math.cos(a), rr(.05, .75), Math.sin(a))).normalize();
        grow(at, nd, len * rr(.4, .62), r * .42, depth + 1);
      } }
    }
    grow(new T.Vector3(0, -.3, 0), new T.Vector3(rr(-.12, .12), 1, rr(-.12, .12)).normalize(), rr(5.6, 7.4), rr(.24, .36), 0);
    // Keep the same five random draws as the original trees. Each buttress
    // tapers beneath the ground and follows the field slope in the atlas.
    for(let i=0;i<5;i++){
      const a=i*1.26+rr(0,.5),reach=1.32+.45*Math.sin(i*4+a);
      const at=(r,y,bend)=>new T.Vector3(r*Math.cos(a+bend),y,r*Math.sin(a+bend));
      const shoulder=at(.38,.39,.03).addScaledVector(fork,.42).setY(.37+.06*Math.cos(a));
      const path=[fork.clone(),shoulder,at(reach*.71,.205,.19*Math.sin(a)),at(reach,-.17,-.22)];
      const width=[.18,.205,.095,.027];
      tube(path,width,6,P,C,true);
      tube(path,width,4,P2,C2,true);
    }
    const leaves = new T.BufferGeometry();
    leaves.setAttribute('position', new T.Float32BufferAttribute(LP, 3)); leaves.setAttribute('uv', new T.Float32BufferAttribute(LU, 2)); leaves.computeVertexNormals();
    return { wood:smooth(mesh(P,C,{barkCoord:[fullUV,3]})), simple:smooth(mesh(P2,C2,{barkCoord:[simpleUV,3]})), leaves };
  }
  function leafTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    for (let i = 0; i < 95; i++) { const a = rr(0, 6.28), r = 112 * Math.sqrt(R()), g = rr(40, 104) | 0;
      x.save(); x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.rotate(rr(0, 6.28)); x.fillStyle = `rgb(${g * .8 | 0},${g},${g * .72 | 0})`;
      x.beginPath(); x.moveTo(-22, 0); x.bezierCurveTo(-13,-15,5,-11,22,0); x.bezierCurveTo(12,2,-10,16,-22,0); x.fill(); x.restore(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function sway(mat, amt, more) { // wind in the vertex shader, cheap on phones
    mat.onBeforeCompile = s => { s.uniforms.uW = wind; if (more) more(s);
      s.vertexShader = 'uniform float uW;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 ip = instanceMatrix * vec4(0.,0.,0.,1.);
      float ph = ip.x*1.7+ip.z*.9; transformed.x += ${amt} * position.y * (sin(uW*1.6+ph)+.5*sin(uW*3.7+ph*2.)); transformed.z += ${amt}*.6 * position.y * sin(uW*1.3+ph);`); };
    return mat;
  }

  // One mesh per meadow strip. Fold each blade along its spine and paint
  // the two halves separately so it catches light even in deep shade.
  function meadow(inst) {
    const saved=seed;
    seed=573;
    const P=[],C=[];
    const blade=(x,y,z,angle,reach,height,width,arch,base,tip)=>{
      const dx=Math.cos(angle), dz=Math.sin(angle);
      const point=(u,side)=>{
        const w=Math.sin(Math.PI*u)*width;
        return [x+dx*reach*u-dz*w*side,y+height*u+arch*u*(1-u)-w*.38*Math.abs(side),z+dz*reach*u+dx*w*side];
      };
      for(let i=0;i<5;i++)for(const side of [-1,1]){
        const a=i/5,b=(i+1)/5;
        for(const [u,k] of [[a,0],[a,side],[b,0],[a,side],[b,side],[b,0]]){
          P.push(...point(u,k));
          for(let j=0;j<3;j++)C.push((base[j]*(1-u)+tip[j]*u)*(side>0?1:.65));
        }
      }
    };
    for(let i=0;i<13;i++){
      const a=i*2.4,r=rr(.18,.55);
      blade(0,0,0,a,r,rr(.16,.76)-r*.27,rr(.027,.088),rr(.14,.72),
        [.008,.018,.049],i%3?[.055,.36,.33]:[.39,.64,.36]);
    }
    for(let i=0;i<4;i++){
      const x=rr(-.29,.29),z=rr(-.18,.18),h=rr(.42,.84),r=rr(.052,.105);
      blade(x,0,z,0,0,h,.014,0,[.01,.03,.06],[.44,.51,.18]);
      const tip=i===0?[2.1,1.48,.47]:[1.6,.15,.15];
      for(let j=0;j<5;j++)blade(x,h,z,j*1.257,r,rr(.035,.09),r*.55,.047,[.56,.018,.073],tip);
      blade(x,h,z,0,.014,.095,.026,0,[1,.4,.08],[2,1.45,.62]);
    }
    const mat=sway(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'.065',s=>{
      s.uniforms.light=SKY.sun;
      s.fragmentShader='uniform float light;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=mix(vec3(.21,.37,.57),vec3(1.),light);`);
    });
    const g=mesh(P,C);
    for(let i=0;i<6;i++){
      const list=[];
      for(const sign of [-1,1])for(let k=0;k<4;k++){
        const x=sign*rr(1.46,3.8),z=-5*i-rr(0,5);
        list.push({x,z,y:hills(x,z)-.04,s:rr(.38,1.25),ry:rr(0,6.28)});
      }
      inst(g,mat,list,false,'meadow').userData.strip=-i*5-2.5;
    }
    // Four folding wings per moth. The same instanced geometry follows the
    // flowers, with a separate flight path and wing beat at each position.
    const wings=[],colors=[];
    for(const side of [-1,1])for(const front of [-1,1]){
      const tip=front>0?1:.68;
      for(const [x,z] of [[0,0],[.45,.82],[1,1],[0,0],[1,1],[.86,.18],[0,0],[.86,.18],[.46,-.1]]){
        wings.push(side*x*tip,0,front*z*.68);
        colors.push(1.2+x,.18+x*.99,.085+x*.38);
      }
    }
    const wingMat=new T.ShaderMaterial({
      side:T.DoubleSide,vertexColors:true,
      uniforms:{clock:wind,sun:SKY.sun},
      vertexShader:`
        uniform float clock,sun;
        varying vec3 tint;
        void main(){
          vec3 home=instanceMatrix[3].xyz;
          float phase=home.x*7.+home.z*1.85;
          float t=clock+phase;
          float beat=.58+.91*sin(11.*clock+phase+sin(t));
          vec3 wing=vec3(position.x*cos(beat),abs(position.x)*sin(beat),position.z);
          vec3 p=(instanceMatrix*vec4(wing,1.)).xyz;
          p+=vec3(.44*sin(t),.18*cos(t*1.63)+.042*sin(beat),.57*cos(.7*t));
          vec4 eye=modelViewMatrix*vec4(p,1.);
          tint=mix(color.bgr*vec3(.64,1.48,1.3),color,sun)*(.9+.25*cos(t));
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:'varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}'
    });
    const wingGeo=mesh(wings,colors);
    for(let i=0;i<3;i++){
      const swarm=[];
      for(let j=0;j<8;j++){
        const x=(j%2?1:-1)*rr(1.4,3.2),z=-10*i-rr(0,10);
        swarm.push({x,z,y:hills(x,z)+rr(.55,1.95),ry:rr(0,6.28),rx:rr(-.8,.8),s:rr(.038,.09)});
      }
      inst(wingGeo,wingMat,swarm,false,'meadow').userData.strip=-i*10-5;
    }
    seed=saved;
  }

  function build(scene) {
    scene.fog = new T.FogExp2(FOG, 0.034);
    // sky: moon, thin cloud and a far treeline, all in one shader
    const vale={value:0},biome={value:0};
    const sky = new T.Mesh(new T.SphereGeometry(90, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { uN: noiseTex, m: { value: MOON }, t: wind, f: { value: FOG }, ...SKY, vale, biome, bolt },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 m,f,top,mid,orb;uniform float t,sun,ridge,cover,bolt,vale,biome;${NOISE}
      void main(){vec3 n=normalize(d);float e=n.y;float md=dot(n,m);
                vec3 c=mix(f*1.05,mid,smoothstep(0.,.26,e));c=mix(c,top,smoothstep(.2,.85,e));
        vec2 cu=n.xz/(abs(e)+.22);float cl=fbm(cu*1.25+vec2(t*.012,0.));float cl2=fbm(cu*3.1-vec2(t*.02,1.));
        float cloud=smoothstep(.42,.8,cl*.72+cl2*.32)*cover;
        // A double corona and a slowly precessing satellite. Use angular
        // distance on the sky sphere so the rings stay round as we turn.
        float rad=length(n-m),aa=max(fwidth(rad),.0006);
        vec3 gold=mix(vec3(.67,1.,1.6),vec3(1.5,.83,.37),sun);
        vec3 blush=mix(vec3(.32,.066,.49),vec3(.88,.049,.085),sun);
        c=mix(c,blush,.38*cloud);
        c+=gold*.24*exp(-6.*rad);
        float disc=1.-smoothstep(.078-aa,.078+aa,rad);
        vec3 pearl=mix(vec3(.035,.042,.15),blush,.42+.25*n.y);
        float crescent=smoothstep(.072-aa,.072+aa,length(n-m+vec3(.019,.005,0.)));
        c=mix(c,pearl+.045*cl2+gold*(crescent*1.8+sun*.026),disc);
        float rim=min(abs(rad-.081),abs(rad-.112));
        c+=gold*(1.-smoothstep(.00045,.00074+aa,rim))*1.35;
        vec2 orbit=vec2(cos(t*.074),sin(t*.074))*.112;
        c+=gold*2.*(1.-smoothstep(.005,.005+aa,length(n.xy-m.xy-orbit)))*step(0.,md);
        // Long ribbons of pigment drift slowly above the horizon.
        float band=e-.22-.08*sin(n.x*6.+n.z*3.+t*.051)-.064*cl2;
        float silk=exp(-abs(band)*15.)*(.35+.65*cl);
        c+=silk*mix(vec3(.02,.76,.65),vec3(.9,.24,.08),sun)*(1.-disc);
        vec2 stars=vec2(atan(n.x,-n.z),e)*45.;
        float id=h21(floor(stars));
        vec2 pt=abs(fract(stars)-.5);
        float star=1.-smoothstep(.01,.12,length(pt)+pt.x*pt.y*90.);
        c+=star*step(.84,id)*(.62+.32*sin(t*1.5+id*91.))*(1.-disc)*(1.-sun)*2.;
        float a=atan(n.x,-n.z);float tl=(.045+.05*fbm(vec2(a*7.63944,1.))+.03*vn(vec2(a*71.3014,4.)))*ridge+(1.-ridge)*(.03+.22*pow(fbm(vec2(a*2.54648,2.)),1.6));
        c+=bolt*vec3(.5,.72,.95)*(.25+cloud*1.6)*exp(-dot(n-vec3(-.45,.35,-.8),n-vec3(-.45,.35,-.8))*2.2);c=mix(f*.62,c,smoothstep(tl-.012,tl+.012,e));
        float tl2=.02+.035*fbm(vec2(a*15.2789,9.));c=mix(f*.95,c,smoothstep(-.02,tl2+.03,e));
        // Far ridges belong to the sky, beyond the streamed walking surface.
        // The paired summits flank the eastern road. A lower wooded spur
        // crosses their feet. Using direction keeps both layers fixed in yaw.
        if(vale>0.){
          float east=dot(n.xz,vec2(.98137,-.19213));
          float across=dot(n.xz,vec2(.19213,.98137));
          float cut=abs(across+.065);
          float crown=max(.113-.62*cut,.081-.47*abs(across-.072));
          float shoulder=max(.139-.61*abs(across-.29),.17-.5*abs(across+.48));
          float crest=.053+.028*sin(7.*a)+.024*sin(13.*a+.7);
          crest=mix(crest,max(.025,max(crown,shoulder)-.015),smoothstep(.7,.86,east));
          float split=max(.096-.38*abs(n.x-.065),.138-.81*abs(n.x+.11));
          crest=mix(crest,max(crest,split),smoothstep(.94,.98,-n.z));
          float crag=abs(sin(37.*a+.8))*.012+abs(sin(83.*a))*.007;
          crest+=crag+.006*sin(137.*a);
          // Each skyline continues the relief outside the streamed mesh.
          if(biome==2.)crest=.075+.17*abs(sin(4.*a+sin(a*9.)*.23))+.028*sin(27.*a)+crag;
          if(biome==3.)crest=.06+.059*fbm(n.xz*38.)+.025*sin(11.*a);
          if(biome==4.)crest=.068+.16*pow(abs(sin(7.*a)),5.)+.055*sin(16.*a)+crag;
          if(biome==5.||biome==6.)crest=.03+.014*sin(11.*a)+.093*smoothstep(.6,.83,sin(5.*a+.48*cos(17.*a)))+.25*crag;
          if(biome==7.)crest=.043+.045*sin(6.*a)+.062*pow(abs(sin(18.*a)),6.)+crag;
          float stoneLight=fbm(n.xz*67.+vec2(e*14.,e*49.));
          float slope=cos(37.*a+e*18.)+.6*cos(72.*a+e*36.)+stoneLight*2.3-1.13;
          slope+=.44*sin(a*217.+e*152.+stoneLight*8.);
          float sunward=smoothstep(-.3,.12,slope-.2);
          vec3 high=mix(vec3(.069,.089,.16),vec3(.21,.195,.23),sunward);
          high=mix(high,vec3(.41,.316,.30),.6*smoothstep(.094,.14,e)*sunward);
          float wood=fbm(n.xz*92.+vec2(e*34.,e*19.));
          vec3 low=mix(vec3(.039,.082,.093),vec3(.114,.146,.172),wood);
          if(biome==2.)high=mix(high,vec3(.68,.82,.95),smoothstep(.105,.18,e+.035*slope));
          if(biome==3.)high=mix(low,vec3(.10,.13,.26),sunward);
          if(biome==4.)high=mix(high,vec3(.31,.46,.59),.48);
          if(biome==5.||biome==6.)high=mix(vec3(.17,.07,.065),vec3(.53,.27,.135),sunward);
          if(biome==7.)high*=vec3(.57,.79,.65);
          high*=.76+.48*stoneLight;
          float foothill=-.018+.017*sin(9.*a+.4)+.012*sin(19.*a)+.019*wood;
          high=mix(high,vec3(.21,.245,.32),1.-smoothstep(-.05,.10,e));
          vec3 mountain=mix(low,high,smoothstep(foothill-.001,foothill+.001,e));
          mountain*=mix(vec3(.15,.26,.46),vec3(1.),sun);
          mountain=mix(mountain,f,1.-smoothstep(-.15,.008,e));
          vec3 air=mix(f,vec3(.31,.48,.65),sun);
          vec3 skyline=mix(mountain,air,smoothstep(crest-.0015,crest+.0015,e));
          // Keep the sun and moon visible above the crest.
          skyline=mix(skyline,c,smoothstep(.993,.998,md)*smoothstep(crest,crest+.01,e));
          c=mix(c,skyline,vale*(1.-smoothstep(.17,.28,e)));
        }
        gl_FragColor=vec4(c,1.);}` }));
    sky.renderOrder = 4; sky.frustumCulled = false; scene.add(sky);

    const moon = new T.DirectionalLight(0xa9d4f0, 3.1);
    moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0012; moon.shadow.normalBias = 0.03;
    Object.assign(moon.shadow.camera, { left: -8, right: 8, top: 9, bottom: -7, near: 1, far: 40 }); moon.shadow.camera.updateProjectionMatrix();
    const hemi = new T.HemisphereLight(0x5f95a0, 0x1c1712, 0.85); scene.add(moon, moon.target, hemi);
    const lantern = new T.PointLight(0xff9d47, 5, 10, 1.25); scene.add(lantern);
    const burst = new T.PointLight(0xffffff, 0, 16, 1.6); scene.add(burst);

    // ---- one stretch of road, repeated
    const N = 46, W = 15, gp = [], gc = [];
    const at = (i, j) => { const u = i / N * 2 - 1, x = Math.sign(u) * Math.pow(Math.abs(u), 1.7) * W, z = -j / N * CH; return [x, hills(x, z), z]; };
    const tone = (x, z) => { const p = Math.exp(-(x * x) / 3.2), n = .78 + .44 * Math.abs(Math.sin(x * 12.9 + Math.sin(z * Math.PI * 2 / CH * 9) * 4));
      return [(.05 + .1 * p) * n, (.066 + .066 * p) * n, (.05 + .042 * p) * n]; };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { const v = at(i + a, j + b); gp.push(...v); gc.push(...tone(v[0], v[2])); }
    const ground = mesh(gp, gc);
    { // smooth normals from the height function
      const p = ground.attributes.position, n = ground.attributes.normal;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = .08; const v = new T.Vector3(hills(x - e, z) - hills(x + e, z), 2 * e, hills(x, z - e) - hills(x, z + e)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    }
    const gm = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 });
    gm.onBeforeCompile = s => { Object.assign(s.uniforms, { uN: noiseTex, uRef: wet.ref, uRM: wet.mat, uFeet: feet, uW: wind, uWet: wet.k, uDay: SKY.sun });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWw;varying vec4 vRc;uniform mat4 uRM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;vWw=(modelMatrix*vec4(position,1.)).xyz;vRc=uRM*vec4(vWw.x,0.,vWw.z,1.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWp,vWw;varying vec4 vRc;uniform sampler2D uRef;uniform vec3 uFeet[4];uniform float uW,uWet,uDay;${NOISE}
        vec2 drops(vec2 p,float t){vec2 i=floor(p),f=fract(p)-.5;float h=h21(i),k=fract(t+h);vec2 o=f-(vec2(h21(i+7.),h21(i+13.))-.5)*.5;float d=length(o),w=sin((d-k*.42)*62.)*smoothstep(.09,0.,abs(d-k*.42))*(1.-k);return o/max(d,.01)*w;}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float g1=fbm(vWp.xz*1.07+3.),g2=fbm(vWp.xz*6.3);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.25,.62,.13))),.18*exp(-vWp.x*vWp.x*.42));
        diffuseColor.rgb*=.78+.42*g1+.15*g2;
        // Broad pools of diluted pigment and narrow rims on the path.
        vec2 brush=vWp.xz*vec2(1.32,.44);
        float patchTone=fbm(mat2(.8,.6,-.6,.8)*vWw.xz*.19);
        float bed=fbm(brush+.32*g1+.64*patchTone)+.09*g2;
        diffuseColor.rgb*=mix(vec3(.79,.88,.94),vec3(1.19,1.09,.92),smoothstep(.26,.73,patchTone));
        float rim=1.-smoothstep(.0,.016,abs(bed-.48));
        float verge=smoothstep(1.,2.4,abs(vWp.x)+.9*(g1-.5));
        vec3 bank=mix(vec3(.25,.68,.81),vec3(.43,1.03,.78),smoothstep(.42,.5,bed));
        vec3 loam=mix(vec3(1.18,.68,.62),vec3(1.45,1.24,1.18),smoothstep(.43,.53,bed));
        diffuseColor.rgb*=mix(loam,bank,verge)*(1.-.19*rim);`)
        .replace('#include <roughnessmap_fragment>', `float damp=smoothstep(.47,.65,fbm(vWp.xz*.8+5.)+.12*(patchTone-.5))*exp(-vWp.x*vWp.x*.22)*(1.-uWet),road=exp(-vWp.x*vWp.x*.16)*uWet,pud=smoothstep(.49,.56,fbm(vWp.xz*.55+5.)+.14*(g1-.5))*road,wet=max(pud,.42*road);
        vec2 rip=(drops(vWw.xz*2.1,uW*1.3)+drops(vWw.xz*3.3+4.,uW*1.7))*pud;float roughnessFactor=mix(mix(roughness,mix(.34,.6,uDay),damp),.16,wet);diffuseColor.rgb*=(1.-.45*damp)*(1.-.55*wet);
        float ao=1.;for(int i=0;i<4;i++){vec3 q=vWw-uFeet[i];ao*=1.-.72*exp(-dot(q.xz,q.xz)*26.)*smoothstep(.5,0.,q.y*-1.);}diffuseColor.rgb*=ao;`)
        .replace('#include <normal_fragment_maps>', `vec2 gr=nn(vWp.xz*.82)+.24*nn(vWp.xz*3.2);normal=normalize(normal+mat3(viewMatrix)*(vec3(gr.x,0.,gr.y)*(1.-wet)*(1.-damp)*mix(.13,.26,uWet)+vec3(rip.x,0.,rip.y)*.35));`)
        .replace('#include <opaque_fragment>', `vec2 ru=vRc.xy/vRc.w+rip*.05+gr*(1.-pud)*.03;vec3 rc=texture2D(uRef,ru).rgb;float fz=pow(1.-clamp(normalize(cameraPosition-vWw).y,0.,1.),2.2);
        outgoingLight=mix(outgoingLight,min(rc,vec3(6.)),clamp(pud*(.3+.65*fz)+(wet-pud)*fz*.55,0.,.92)*mix(1.,ao,.6));
        // Threads of light follow the trail. The domain repeats exactly
        // once per road chunk, including the flow across each seam.
        float phase=vWp.z*(6.2831853/${CH.toFixed(1)});
        float drift=sin(phase*2.+uW*.32)*.55+sin(phase*5.-uW*.23)*.19;
        float path=abs(vWp.x-drift);
        float arc=abs(path-.98-.13*sin(phase*4.+uW*.47)-.003*sin(phase*12.));
        float thread=1.-smoothstep(.002,.005+fwidth(arc)*1.25,arc);
        float pulse=smoothstep(.12,.95,cos(phase*3.+uW*.85+vWp.x*.9));
        vec3 gleam=mix(vec3(.065,.78,1.),vec3(1.,.68,.22),uDay);
        outgoingLight+=gleam*(thread*.65+.085*exp(-arc*9.))*pulse*(1.-uWet)*ao;
        #include <opaque_fragment>`);
      globalThis.WI.fieldPaint?.road(s);
    };
    const parts = []; const inst = (g, m, list, shadow, kind = 'all') => { const im = new T.InstancedMesh(g, m, list.length); const o = new T.Object3D();
      list.forEach((l, i) => { o.position.set(l.x, l.y, l.z); o.rotation.set(l.rx || 0, l.ry || 0, l.rz || 0); o.scale.setScalar(l.s || 1); if (l.sy) o.scale.y = l.sy; o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      im.castShadow = !!shadow; im.receiveShadow = !!shadow; im.frustumCulled = false; im.userData = { kind, list }; parts.push(im); return im; };
    const wood = new T.MeshLambertMaterial({ vertexColors: true });
    wood.onBeforeCompile = s => { s.uniforms.uN = noiseTex; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\nvec2 bk=vec2((vO.x+vO.z)*7.,vO.y*1.3);float b0=fbm(bk);diffuseColor.rgb*=.25+b0*b0*3.2;').replace('#include <normal_fragment_maps>', 'vec2 bn=nn(bk);normal=normalize(normal+vec3(bn.x,0.,0.)*.7);'); };
    const fieldPaint=globalThis.WI.fieldPaint,oak=fieldPaint?.trunk(wood.clone())??wood;
    const canopy=leafTexture(),paintCrown=fieldPaint?.crown(canopy);
    const lm = sway(new T.MeshLambertMaterial({ map: canopy, alphaToCoverage: true, side: T.DoubleSide }), '.004', s => {
      paintCrown?.(s);
      s.uniforms.sunlight=SKY.sun;
      s.fragmentShader='uniform float sunlight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          vec3 sunDir=directionalLights[0].direction;
          float through=pow(max(0.,dot(-normalize(vViewPosition),sunDir)),4.);
          float thin=max(0.,-dot(normal,sunDir));
          outgoingLight+=diffuseColor.rgb*vec3(1.25,1.,.43)*sunlight*thin*through;
        #endif
        #include <opaque_fragment>`).replace('#include <alphatest_fragment>', 'float lA=clamp((diffuseColor.a-.42)/max(fwidth(diffuseColor.a),.001)+.5,0.,1.);if(lA<.03)discard;').replace('#include <dithering_fragment>', 'gl_FragColor.a=lA;'); });
    const woods = [];
    for (let v = 0; v < 3; v++) { const t = tree(), L = [];
      for (let i = 0; i < 8; i++) { const sd = (i + v) % 2 ? 1 : -1, near = i < 3, x = sd * (near ? rr(3.5, 4.8) : rr(5.5, 13)), z = -rr(0, CH);
        L.push({ x, z, y: hills(x, z), ry: rr(0, 6.28), rz: -sd * rr(-.02, .09), s: rr(.85, 1.35) }); }
      // Each frame only the trees in view are drawn: full detail near by, trunk and boughs far off. `echo` is what the shadow map and the wet road see.
      const pool = (g, m, layer, shadow) => { const im = new T.InstancedMesh(g, m, 40); im.frustumCulled = false; im.layers.set(layer); im.castShadow = shadow; im.receiveShadow = layer === 0 && m === oak; im.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(im); return im; }, o = new T.Object3D();
      woods.push({ full: pool(t.wood, oak, 0, false), plain: pool(t.simple, oak, 0, false), echo: pool(t.simple, oak, 1, true), leaves: pool(t.leaves, lm, 0, false),
        list: L.map(l => { o.position.set(l.x, l.y, l.z); o.rotation.set(0, l.ry, l.rz); o.scale.setScalar(l.s); o.updateMatrix(); return { x: l.x, z: l.z, m: o.matrix.clone() }; }) }); }
    more(inst, wood, lm);
    // grass tufts
    { const P = [], C = []; for (let b = 0; b < 7; b++) { const a = rr(0, 6.28), h = rr(.16, .46), w = rr(.007, .013), dx = Math.cos(a), dz = Math.sin(a), ox = rr(-.13, .13), oz = rr(-.13, .13), l = rr(.05, .26);
      const q = (u, s) => [ox + dx * l * u * u - dz * w * s * (1 - u * .75), h * u * (1 - .18 * u), oz + dz * l * u * u + dx * w * s * (1 - u * .75)], c = u => [.018 + .1 * u, .032 + .145 * u, .024 + .075 * u];
      for (const [u, s] of [[0, 1], [0, -1], [.55, 1], [0, -1], [.55, -1], [.55, 1], [.55, 1], [.55, -1], [1, 0]]) { P.push(...q(u, s)); C.push(...c(u)); } }
      const g = mesh(P, C); { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
      const L = []; for (let i = 0; i < 1450; i++) { const sd = R() < .5 ? -1 : 1, x = sd * (1.35 + 8 * Math.pow(R(), 1.6)), z = -rr(0, CH); L.push({ x, z, y: hills(x, z) - .02, ry: rr(0, 6.28), s: rr(.6, 1.5) }); }
      // Blades are translucent strokes. Keep the depth of the ground so the
      // contour pass does not outline every subpixel stem.
      const gm2 = sway(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, transparent:true, opacity:.86, depthWrite:false, forceSinglePass:true }), '.05', s => { s.uniforms.uFeet = feet;
        s.vertexShader = 'uniform vec3 uFeet[4];\n' + s.vertexShader.replace('#include <project_vertex>', 'vec3 gw=(modelMatrix*ip).xyz;float gk=0.;for(int i=0;i<4;i++){vec2 q=gw.xz-uFeet[i].xz;gk=max(gk,exp(-dot(q,q)*9.));}gk=max(gk*.75,smoothstep(2.6,1.3,distance(gw,cameraPosition)));transformed.y*=1.-gk;\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); });
      for (let i = 0; i < 6; i++) { inst(g, gm2, L.filter(l => Math.floor(-l.z / 5) === i), false, 'grass').userData.strip = -i * 5 - 2.5; } }
    meadow(inst);
    // stones, fence posts
    { const g = new T.IcosahedronGeometry(.3, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .3 * Math.sin(p.getX(i) * 19 + p.getY(i) * 11 + p.getZ(i) * 15); p.setXYZ(i, p.getX(i) * k * 1.3, p.getY(i) * k * .75, p.getZ(i) * k); } g.computeVertexNormals();
      const L = []; for (let i = 0; i < 60; i++) { const sd = R() < .5 ? -1 : 1, x = sd * rr(1.25, 7), z = -rr(0, CH); L.push({ x, z, y: hills(x, z), rx: rr(0, 3), ry: rr(0, 6), s: rr(.18, 1.25) }); }
      const rock=new T.MeshStandardMaterial({ color: 0x3b4543, roughness: .85, flatShading: true });
      globalThis.WI.fieldPaint?.rockMaterial(rock);
      inst(g, rock, L, true, 'rock');
      const f = [], pg = new T.BoxGeometry(.13, 1.25, .11); for (let i = 0; i < 9; i++) { const x = -2.75 + rr(-.1, .1), z = -4 - i * 1.7; if (i !== 4) f.push({ x, z, y: .5, rz: rr(-.12, .12), rx: rr(-.1, .1), ry: rr(0, 1) }); }
      const wm = new T.MeshStandardMaterial({ color: 0x2c241d, roughness: .95 }); inst(pg, wm, f, true, 'fence');
      const rails = []; for (let i = 0; i < 8; i++) if (i !== 3 && i !== 4) rails.push({ x: -2.7, z: -4.85 - i * 1.7, y: .82 + rr(-.05, .05), rx: Math.PI / 2 + rr(-.06, .06) }, { x: -2.7, z: -4.85 - i * 1.7, y: .45, rx: Math.PI / 2 + rr(-.08, .08) });
      inst(new T.BoxGeometry(.09, 1.8, .06), wm, rails, true, 'fence'); }
    const chunks = [-1, 0, 1, 2].map((_, i) => { const g = new T.Group(); const gr = new T.Mesh(ground, gm); gr.receiveShadow = true; gr.frustumCulled = false; g.add(gr);
      for (const p of parts) { const m = new T.InstancedMesh(p.geometry, p.material, p.count); m.userData = p.userData; if (p.count < 70) { m.instanceMatrix = p.instanceMatrix.clone(); m.userData = { ...p.userData, base: p.instanceMatrix.array }; } else m.instanceMatrix = p.instanceMatrix; if (p.castShadow) m.layers.enable(1); m.castShadow = p.castShadow && i < 3; m.receiveShadow = p.receiveShadow; m.frustumCulled = false; g.add(m); }
      scene.add(g); return g; });

    // drifting ground mist
    const mist = [], mg = new T.PlaneGeometry(1, 1);
    for (let i = 0; i < 7; i++) { const u = { uN: noiseTex, o: { value: i * 3.7 }, a: { value: .2 }, t: wind, c: { value: new T.Color(0x8fb9b6) } };
      const m = new T.Mesh(mg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
        vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 u;uniform float o,a,t;uniform vec3 c;${NOISE}void main(){vec2 e=smoothstep(0.,.35,u)*smoothstep(1.,.65,u);float n=fbm(u*vec2(4.,2.)+vec2(o+t*.07,o));float al=e.x*e.y*smoothstep(.3,.75,n)*a;gl_FragColor=vec4(c*.55,al);}` }));
      m.userData = { dz: -1.5 - i * 3.2, x: rr(-3, 3), v: rr(.06, .22) * (i % 2 ? 1 : -1) }; m.scale.set(rr(8, 14), rr(1.5, 3), 1); m.renderOrder = 5; scene.add(m); mist.push(m); }

    const site = sites(scene), amb = camp(scene), rain = shower(scene), KINDS = {}, mats = { ground: gm, wood, leaves: lm };
    amb.group.visible = false; rain.show(false); sky.layers.enable(1); for (const l of [moon, lantern, burst, hemi, amb.light]) l.layers.enable(1); KINDS.leaves = new Set([lm]);
    for (const p of parts) { (KINDS[p.userData.kind] = KINDS[p.userData.kind] || new Set()).add(p.material); }
    const paint = (kind, c, k) => { for (const m of KINDS[kind] || []) m.color.setRGB(c[0], c[1], c[2]).multiplyScalar(k == null ? 1 : k); };

    // ---- looks: where we are and what time it is, eased from one to the next
    const cur = {}, want = {}, num = ['sun', 'ridge', 'cover', 'fog', 'light', 'hemi'], cols = ['top', 'mid', 'haze', 'orb', 'ray', 'over', 'under', 'ground', 'grass', 'leaf', 'rock', 'mist'];
    let shown = '', weather = '', seenB = null, mirror = false, pour = 0, ring = { z: 1e9, r: 9, w: .7 }, has = { broad: true, leaves: true, grass: true }; const inRing = (x, z) => x * x * ring.w + (z - ring.z) ** 2 < ring.r * ring.r;
    const horizon=landmarks(scene);
    const setLook = (name, hour, now, zone) => {
      horizon.select(zone);
      const L = LOOKS[name] || LOOKS.forest, S = L.sky || {}, day = Math.max(0, Math.min(1, (Math.cos((hour - 13) / 12 * Math.PI) + .22) * 2.4)) * (L.dark ? L.dark : 1), low = Math.max(0, 1 - Math.abs(day - .45) * 2.4) * (L.dark ? .3 : 1);
      const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), D = { ...DAY, ...S }, N = NIGHT, tint = L.night || [1, 1, 1], nt = c => c.map((v, i) => v * tint[i]);
      Object.assign(want, { sun: day > .5 ? 1 : day * 2, ridge: L.ridge == null ? 1 : L.ridge, cover: L.cover == null ? 1 : L.cover, fog: L.fog || .034, light: 3.1 + (D.light - 3.1) * day, hemi: .85 + (D.hemi - .85) * day,
        top: mix(nt(N.top), D.top, day), mid: mix(mix(nt(N.mid), D.mid, day), DUSK.mid, low * .75), haze: mix(mix(nt(N.haze), D.haze, day), DUSK.haze, low * .6), orb: mix(mix(N.orb, D.orb, Math.min(1, day * 2)), DUSK.orb, low), ray: mix(mix(N.ray, D.ray, day), DUSK.orb, low * .7), over: mix(nt(N.over), D.over, day), under: mix(N.under, D.under, day),
        ground: L.ground || [1, 1, 1], grass: L.grass || [1, 1, 1], leaf: L.leaf || [1, 1, 1], rock: L.rock || [.043, .059, .056], mist: mix(N.mist, D.haze, day) });
      if (shown !== name) { shown = name; weather = L.weather || ''; has = { broad: L.with.includes('broad'), leaves: L.with.includes('leaves'), grass: L.with.includes('grass') }; for (const c of chunks) for (const m of c.children) if (m.userData.kind) m.userData.off = !(m.userData.kind === 'all' || L.with.includes(m.userData.kind==='meadow'?'grass':m.userData.kind)); }
      if (now || !cur.top) for (const k in want) cur[k] = Array.isArray(want[k]) ? want[k].slice() : want[k];
    };
    const ease = dt => { const k = 1 - Math.exp(-dt * .9); for (const n of num) cur[n] += (want[n] - cur[n]) * k; for (const n of cols) for (let i = 0; i < 3; i++) cur[n][i] += (want[n][i] - cur[n][i]) * k;
      SKY.top.value.setRGB(...cur.top); SKY.mid.value.setRGB(...cur.mid); SKY.orb.value.setRGB(...cur.orb); SKY.sun.value = cur.sun; SKY.ridge.value = cur.ridge; SKY.cover.value = cur.cover; FOG.setRGB(...cur.haze);
      FOG.lerp(SKY.mid.value,.16*cur.sun);
      if(clarity)FOG.lerp(valeHaze,.64*clarity*cur.sun);
      scene.fog.color.copy(FOG); scene.fog.density = exploring ? cur.fog * (1-.64*clarity) * (urban?.26:.58-.15*T.MathUtils.smoothstep(fieldY,5,20)) : cur.fog;
      moon.color.setRGB(...cur.ray); moon.intensity = cur.light; hemi.color.setRGB(...cur.over); hemi.groundColor.setRGB(...cur.under); hemi.intensity = cur.hemi + bolt.value * 3.2;
      gm.color.setRGB(...cur.ground); paint('grass', cur.grass); paint('leaves', cur.leaf); paint('needles', cur.leaf); paint('rock', cur.rock); paint('spire', cur.rock, 1.25); for (const m of mist) m.material.uniforms.c.value.setRGB(...cur.mist); };
    const clear = b => chunks.forEach((c, i) => { const cz = -(b + i - 1) * CH; for (const m of c.children) { const u = m.userData; if (!u.base || !u.list) continue; const a = m.instanceMatrix.array; a.set(u.base); u.list.forEach((l, k) => { if (inRing(l.x, cz + l.z)) for (let q = 0; q < 12; q++) a[k * 16 + q] = 0; }); m.instanceMatrix.needsUpdate = true; } });
    const flake = (FX, z, dt, x=0) => { // weather, a few motes at a time
      const w = WEATHER[weather]; if (!w||scene.userData.cavern) return; let n = w.n * dt; n = Math.floor(n) + (R() < n % 1 ? 1 : 0); while (n--) { const [vx, vy, vz] = w.v; FX.add(x + rr(-4.5, 4.5), w.up ? rr(0, .6) : rr(2.2, 4.4), z + rr(-9, 2.6), vx + rr(-.3, .3), vy * rr(.7, 1.3), vz + rr(-.3, .3), { l: w.l, c: w.c, s: rr(w.s * .6, w.s), a: w.a, glow: w.glow, w: w.w }); } };
    setLook('night', 1, true);
    const fw = new T.Vector3(), M = new T.Matrix4();
    const cull = (cam, b) => { cam.getWorldDirection(fw); const cx = cam.position.x, cz = cam.position.z, h = Math.hypot(fw.x, fw.z) || 1, fx = fw.x / h, fz = fw.z / h, side = Math.tan(cam.fov * Math.PI / 360) * Math.max(cam.aspect, .6) * 1.25;
      const seen = (x, z, r) => { const dx = x - cx, dz = z - cz, f = dx * fx + dz * fz; return f > -r && Math.abs(dx * fz - dz * fx) < Math.max(0, f) * side + r * 1.3 ? f : -99; };
      for (const w of woods) { let a = 0, p = 0, e = 0, l = 0; for (let i = 0; i < 4; i++) { const off = -(b + i - 1) * CH; for (const t of w.list) { const z = t.z + off; if (!has.broad || inRing(t.x, z)) continue; const near = Math.hypot(t.x - cx, z - cz); if (near > 42) continue; const f = seen(t.x, z, 4.5); M.copy(t.m); M.elements[14] += off;
          if(horizon.active&&!mirror) {
            const x = t.x + Math.sign(t.x)*Math.max(0,8.8-Math.abs(t.x))*.96;
            M.elements[12]=x; M.elements[13]=hills(x,z)-.1;
          }
          if (mirror && near < 19 && e < 40) w.echo.setMatrixAt(e++, M); if (f === -99 && (mirror || near > 13)) continue; if (near < 13) w.full.setMatrixAt(a++, M); else w.plain.setMatrixAt(p++, M); if (has.leaves) w.leaves.setMatrixAt(l++, M); } }
        w.full.castShadow = !mirror; // outside a fight there is no second pass, so the near trees cast their own shadows
        for (const [m, n] of [[w.full, a], [w.plain, p], [w.echo, e], [w.leaves, l]]) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; } }
      for (const c of chunks) for (const m of c.children) if (m.userData.strip !== undefined) { const f = seen(0, c.position.z + m.userData.strip, 8); m.visible = has.grass && f !== -99 && f < 19; } };
    // the wet road mirrors sky, trees and fighters, drawn once more from below at low resolution
    const ref = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), rc = new T.PerspectiveCamera(); rc.layers.set(1); wet.ref.value = ref.texture; const rl = new T.Vector3(), bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
    const valeHaze=new T.Color(.125,.19,.23);
    let clarity=0,field=null, exploring=false, fieldX=0,fieldY=0,urban=false;
    return { sky, moon, lantern, burst, chunks, mist, wind, feet: feet.value, bolt, site, amb, rain, setLook, flake, get look() { return shown; }, get day() { return cur.sun; },
      intersect(ray,hit) { return exploring ? field.intersect(ray,hit) : null; },
      explore(context) {
        scene.userData.vessel=!!context?.pose.vessel;
        if (context) {
          field ||= clearing(scene,gm,woods,parts,site.sites.inn,vale);
          clarity=globalThis.WI.terrain.valeWeight(context.id,context.pose.x,context.pose.z);
          const atlas=globalThis.WI.road.origin(context.id);
          const {key,weight}=globalThis.WI.terrain.region(context.id,atlas.x+context.pose.x,atlas.z+context.pose.z);
          biome.value=globalThis.WI.startingZones?.[key]?Number(key.slice(2)):0;
          if(biome.value)clarity=weight;
          scene.userData.elmwood=vale.value=clarity;
          fieldX=context.pose.x;
          fieldY=globalThis.WI.terrain.local(context.id,fieldX,context.pose.z);
          const X=globalThis.WI.road,o=X.origin(context.id);
          urban=!!globalThis.WI.cities?.at(context.id,o.x+fieldX,o.z+context.pose.z,62);
          scene.userData.cavern=!!globalThis.WI.hollows?.level(context.id,fieldX);
          field.update(context,has,wind.value);
        }
        if (exploring === !!context) return;
        exploring=!!context;
        if(!exploring){
          scene.userData.cavern=false;
          scene.userData.elmwood=vale.value=clarity=0;
        }
        field.group.visible=exploring;
        for(const chunk of chunks)chunk.visible=!exploring;
        if(exploring)for(const w of woods)for(const mesh of [w.plain,w.full,w.echo,w.leaves])mesh.visible=false;
        seenB=null;
      },
      settle(z, kind) { const q = moon.shadow.camera, big = kind === 'inn' ? 13 : 8; Object.assign(q, { left: -big, right: big, top: big + 1, bottom: 1 - big }); q.updateProjectionMatrix(); ring = { z: kind ? z - 3 : 1e9, r: 9, w: .7 }; seenB = null; site.show(kind, z); },
      // a clearing for a fight, with or without the burning wagon; null puts the road back
      arena(z, wagon = true, r = 9.5) { ring = z == null ? { z: 1e9, r: 9, w: .7 } : { z, r, w: .8 }; seenB = null; amb.group.visible = z != null && wagon; amb.group.position.z = z || 0; },
      storm(v) { pour = v; rain.show(v > 0); }, get wet() { return wet.k.value; },
      size(w, h) { ref.setSize(Math.max(2, w * .4 | 0), Math.max(2, h * .4 | 0)); },
      sight(c, a, b) { sight.value[0].copy(c); sight.value[1].set(a.x, .85, a.z); sight.value[2].set(b.x, .85, b.z); },
      // `mirror` runs from the first reflect() until calm(); the shadow map is then drawn with the reflection
      reflect(R, cam) { mirror = true; rc.position.copy(cam.position); rc.position.y *= -1; cam.getWorldDirection(rl).add(cam.position); rl.y *= -1; rc.up.set(0, 1, 0).applyQuaternion(cam.quaternion); rc.up.y *= -1; rc.lookAt(rl); rc.projectionMatrix.copy(cam.projectionMatrix); rc.projectionMatrixInverse.copy(cam.projectionMatrixInverse); rc.updateMatrixWorld(); rc.matrixWorldInverse.copy(rc.matrixWorld).invert();
        wet.mat.value.copy(bias).multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse); R.shadowMap.autoUpdate = true; R.setRenderTarget(ref); R.render(scene, rc); R.shadowMap.autoUpdate = false; },
      calm(R) { mirror = false; R.shadowMap.autoUpdate = true; bolt.value = 0; for (const f of feet.value) f.y = 9; },

      update(dt, cz, cam, behind) { // cz: where the traveller is
        horizon.update(cz,exploring||behind||mirror||site.kind==='inn');
        wind.value += dt; ease(dt); site.update(dt, cam); if (amb.group.visible) amb.update(dt, cam); wet.k.value += (pour - wet.k.value) * Math.min(1, dt * 3); if (pour) rain.update(dt, cam, cz); sky.position.copy(cam.position);
        if (!exploring) {
        const b = Math.floor(-cz / CH); if (b !== seenB) { seenB = b; clear(b); } chunks.forEach((c, i) => { c.position.z = -(b + i - 1) * CH; });
        const along = -cz - b * CH; chunks[0].visible = behind || along < 7; chunks[3].visible = along > 7; for (let i = 0; i < 4; i++) for (const m of chunks[i].children) if (m.count) m.visible = !m.userData.off && !(i === 3 && m.count > 60); cull(cam, b); // skip what is off screen or lost in fog
        }
        if(scene.userData.cavern){
          scene.fog.color.setHex(0x182033);scene.fog.density=.046;
          moon.intensity=.48;hemi.intensity=.92;hemi.color.setHex(0xbedaff);
          hemi.groundColor.setHex(0x846075);
        }
        const cx=exploring ? fieldX : 0, cy=exploring ? fieldY : 0;
        moon.target.position.set(cx, cy, cz - 2); moon.position.copy(moon.target.position).addScaledVector(MOON,18); moon.target.updateMatrixWorld();
        for (const m of mist) { const d = m.userData; d.x += d.v * dt; if (Math.abs(d.x) > 6) d.v *= -1; m.position.set(cx + d.x, cy+m.scale.y * .33, cz + 1 + d.dz); m.material.uniforms.a.value = scene.userData.cavern||scene.userData.vessel?0:.32 * (1-.74*clarity) * (1 - .66 * cur.sun); }
      } };
  }

  // Colours are linear light. Each land names what differs from a plain green day; nights share one palette, tinted.
  const NIGHT = { top: [.006, .018, .034], mid: [.045, .12, .145], haze: [.023, .065, .076], orb: [1, .94, .78], ray: [.4, .66, .87], over: [.115, .3, .35], under: [.012, .009, .006], mist: [.27, .48, .47] };
  const DAY = { top: [.035, .12, .3], mid: [.13, .27, .38], haze: [.16, .23, .235], orb: [1, .86, .62], ray: [1, .8, .54], over: [.42, .6, .75], under: [.12, .1, .065], light: 3.3, hemi: .85 };
  const DUSK = { mid: [.4, .18, .12], haze: [.21, .115, .09], orb: [1, .45, .18] };
  const LOOKS = {
    forest: { with: ['broad', 'leaves', 'grass', 'rock', 'fence'], ground: [2.0, 1.9, 1.5], grass: [.82, 2.8, 3.3], leaf: [9.8, 1.7, 2.4], sky: { haze: [.34,.21,.225], mid: [.55,.46,.51], top: [.08,.29,.43], over: [.59,.68,.94], under: [.19,.09,.17] }, weather: 'motes' },
    autumn: { with: ['broad', 'leaves', 'grass', 'rock', 'fence'], ground: [2.6, 1.9, 1.2], grass: [4.2, 2.9, 1.1], leaf: [9, 3.6, 1], weather: 'leaves', sky: { haze: [.25, .18, .12], mid: [.2, .24, .28] } },
    snow: { with: ['pine', 'needles', 'rock', 'fence'], ground: [4.2, 4.7, 5.6], leaf: [1.6, 2.3, 2.4], rock: [.12, .14, .16], fog: .042, ridge: .35, weather: 'snow', night: [1.2, 1.15, 1.25], sky: { top: [.07, .14, .27], mid: [.18, .27, .35], haze: [.24, .3, .35], ray: [1, .84, .66], under: [.16, .19, .24], light: 2.3 } },
    night: { with: ['broad', 'leaves', 'grass', 'rock'], ground: [1.1, 1.2, 1.4], grass: [1.1, 1.6, 2.1], leaf: [1.9, 1.5, 3.4], dark: .3, night: [1.05, .95, 1.3], weather: 'wisps' },
    plains: { with: ['grass', 'rock', 'fence', 'lone'], ground: [3.2, 2.7, 1.5], grass: [6, 4.7, 1.7], leaf: [2.8, 2.7, 1.2], ridge: .1, fog: .021, cover: .7, weather: 'motes', sky: { haze: [.27, .24, .16], mid: [.15, .28, .38] } },
    desert: { with: ['spire', 'rock', 'cactus'], ground: [3.7, 2.1, 1.15], rock: [.22, .105, .06], ridge: 0, fog: .02, cover: .3, weather: 'dust', night: [1.2, 1, 1], sky: { top: [.04, .12, .28], mid: [.24, .24, .22], haze: [.33, .2, .115], ray: [1, .74, .44], under: [.17, .09, .05] } },
    gloom: { with: ['broad', 'grass', 'rock', 'fence'], ground: [1.25, 1.2, .85], grass: [1.5, 1.7, .8], fog: .05, dark: .42, night: [1.05, 1.1, .8], weather: 'ash', sky: { top: [.03, .05, .045], mid: [.09, .115, .08], haze: [.1, .12, .075], ray: [.8, .85, .6], light: 2.4 } },
    jungle: { with: ['palm', 'fronds', 'broad', 'leaves', 'grass', 'rock'], ground: [1.7, 1.9, 1.1], grass: [1.6, 4, 1.3], leaf: [1.7, 4.4, 1.5], fog: .04, weather: 'motes', sky: { haze: [.12, .21, .165], mid: [.11, .25, .27] } },
    swamp: { with: ['broad', 'grass', 'rock', 'shroom'], ground: [1.0, 1.25, .85], grass: [1.6, 2.4, 1.1], fog: .055, dark: .6, weather: 'wisps', night: [.8, 1.2, .95], sky: { haze: [.11, .15, .11], mid: [.1, .15, .14], light: 2.8 } },
    sky: { with: ['pine', 'needles', 'spire', 'grass', 'rock'], ground: [2.6, 2.7, 2.5], grass: [2.4, 3.6, 3.2], leaf: [2.2, 3.4, 3.2], rock: [.17, .18, .2], ridge: 0, fog: .018, weather: 'motes', sky: { top: [.025, .1, .3], mid: [.17, .31, .44], haze: [.27, .34, .39] } },
  };
  LOOKS.fire = { with: ['spire', 'rock', 'dead'], ground: [1.5, 1.0, .8], rock: [.07, .035, .025], ridge: 0, fog: .034, cover: 1, dark: .4, night: [1.5, .7, .55], weather: 'embers', sky: { top: [.09, .03, .02], mid: [.3, .1, .04], haze: [.2, .065, .03], ray: [1, .55, .3], over: [.5, .28, .2], under: [.22, .08, .03], light: 2.6 } };
  LOOKS.hyjal = { with: ['broad', 'leaves', 'grass', 'rock'], ground: [1.9, 1.9, 1.2], grass: [3.0, 3.4, 1.2], leaf: [4.6, 3.6, .9], fog: .03, night: [1.1, 1.05, .9], weather: 'motes', sky: { haze: [.26, .22, .13], mid: [.2, .27, .27] } };
  LOOKS.stone = { with: ['spire', 'rock'], ground: [1.2, 1.1, 1], rock: [.05, .048, .045], ridge: 0, fog: .06, cover: 1, dark: .12, night: [.75, .7, .75], weather: 'ash' };
  LOOKS.water = { ...LOOKS.stone, night: [.6, 1.1, 1.3], weather: 'wisps', with: ['spire', 'rock', 'shroom'] }; LOOKS.arcane = { ...LOOKS.stone, night: [1.7, .75, 1.6], weather: 'wisps' }; LOOKS.scarlet = { ...LOOKS.gloom, night: [1.6, .7, .6], dark: .25 };
  LOOKS.rain = { with: ['broad', 'leaves', 'grass', 'rock', 'fence'], dark: .001 }; // the moonlit road of the prototype
  const WEATHER = {
    embers: { n: 9, l: 4, v: [.3, .5, .1], c: [1, .35, .06], s: .026, glow: 2.6, w: .9, up: 1 },
    snow: { n: 26, l: 5, v: [.35, -.75, .25], c: [.75, .82, .9], s: .035, a: .85, w: .5 }, leaves: { n: 2.4, l: 6, v: [.5, -.5, .2], c: [.55, .16, .03], s: .06, a: .95, w: 1.2 }, dust: { n: 7, l: 3.5, v: [1.6, .05, .2], c: [.6, .4, .22], s: .5, a: .035, w: .3 },
    ash: { n: 5, l: 6, v: [.15, -.25, .1], c: [.2, .21, .17], s: .035, a: .7, w: .6 }, motes: { n: 3, l: 5, v: [.12, .06, .05], c: [1, .78, .35], s: .022, glow: 1.4, w: .35, up: 0 }, wisps: { n: 2.2, l: 5, v: [.05, .16, 0], c: [.25, 1, .8], s: .045, glow: 1.6, w: .7, up: 1 },
  };

  // Many small pieces gathered into one mesh, each with its own shade
  // Three strips per face leave a narrow highlight along each exposed edge.
  function bevel(w,h,d){
    const g=new T.BoxGeometry(w,h,d,3,3,3),p=g.attributes.position;
    const r=Math.min(w,h,d)*.035,half=new T.Vector3(w,h,d).multiplyScalar(.5);
    const v=new T.Vector3(),core=new T.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);
      for(const axis of ['x','y','z']){
        core[axis]=Math.sign(v[axis])*(half[axis]-r);
        v[axis]=Math.abs(v[axis])>half[axis]*.8?Math.sign(v[axis]):0;
      }
      v.normalize().multiplyScalar(r).add(core);
      p.setXYZ(i,v.x,v.y,v.z);
    }
    g.computeVertexNormals();return g;
  }

  // Seven panes share one draw. Project two layers behind the glass in
  // each pane's own axes so the room stays put when an inn is rotated.
  function rooms(panes){
    const mat=new T.MeshBasicMaterial();
    mat.onBeforeCompile=s=>{
      const vary='varying vec2 pane,offsetRoom; varying float room;\n';
      s.vertexShader=vary+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        mat3 axes=mat3(modelViewMatrix*instanceMatrix);
        vec3 view=-mvPosition.xyz;
        pane=uv;
        room=fract(float(gl_InstanceID)*.618);
        offsetRoom=vec2(dot(view,normalize(axes[0])),dot(view,normalize(axes[1])))/
          max(.2,dot(view,axes[2]));`);
      s.fragmentShader=vary+s.fragmentShader.replace('#include <color_fragment>',`
        vec2 wall=pane-offsetRoom*.44, cloth=pane-offsetRoom*.095;
        float curtain=smoothstep(.29,.35,abs(cloth.x-.5)+.12*cloth.y+.023*sin(28.*cloth.x));
        float shelf=step(wall.y,.27)*step(abs(wall.x-.36),.43);
        float bottle=step(length((wall-vec2(.54,.34))*vec2(2.,1.)),.095);
        float lamp=exp(-5.*length(wall-vec2(.26+.48*room,.55)));
        vec3 glow=mix(vec3(1.8,.71,.18),vec3(1.08,.52,.24),room);
        diffuseColor.rgb=glow*(.42+1.5*lamp)*(1.-.69*curtain)*(1.-.85*max(shelf,bottle));
        diffuseColor.rgb+=vec3(.035,.065,.13)*min(1.,length(offsetRoom));
      `);
    };
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(),mat,panes.length);
    panes.forEach(([x,y,z,w,h,angle],i)=>{
      mesh.setMatrixAt(i,new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(w,h,1)).setPosition(x,y,z));
    });
    return mesh;
  }

  function block(finishes,horizontal=false) { const P = [], N = [], C = [], uv=[], v = new T.Vector3(); return {
    add(g, p = [0, 0, 0], rot = [0, 0, 0], tone = [.1, .09, .085], jit = 0) { g = g.index ? g.toNonIndexed() : g; const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...rot)), new T.Vector3(1, 1, 1)), a = g.attributes.position, n = g.attributes.normal, k = 1 + rr(-.22, .22);
      if(finishes)globalThis.WI.fieldPaint?.appendUV(uv,g,finishes.get(tone),horizontal);
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (jit) { const h = Math.sin(v.x * 91 + v.y * 57 + v.z * 73 + p[0] * 7 + p[1] * 13); v.multiplyScalar(1 + jit * h); } v.applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).transformDirection(m); N.push(v.x, v.y, v.z); C.push(tone[0] * k, tone[1] * k, tone[2] * k); } return this; },
    geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
      if(uv.length)g.setAttribute('finishUV',new T.Float32BufferAttribute(uv,3));
      return g; },
    done(mat) { const m = new T.Mesh(this.geo(), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; } }; }

  // Picking and placement share the streamed elevation mesh.
  function clearing(scene,gm,woods,parts,inn,vale) {
    const saved=seed;
    seed=34931;
    const group=new T.Group(), paths=new T.Group(), shrine=new T.Group();
    const box=(...a)=>new T.BoxGeometry(...a), cylinder=(...a)=>new T.CylinderGeometry(...a);
    const stone=[.16,.21,.25], slate=[.06,.09,.11], moss=[.18,.26,.06], brass=[.74,.37,.08], timber=[.22,.1,.04];
    const solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
    const lamp=new T.MeshBasicMaterial({color:0xffb548});
    const gemMat=new T.MeshBasicMaterial({vertexColors:true});
    // Positions, surface grain, road distances and plant seeds use atlas
    // metres. Rebasing changes just the group's offset, never its contents.
    const G=globalThis.WI, road=G.road, tiles=new Map(), objects=new Map();
    // Stream enough ground for a wide camera even at a tile boundary.
    // Keep both fades entirely inside the guaranteed resident radius.
    const rings=4, size=32, horizon=rings*size, treeEnd=horizon-4;
    const atlas=gm.clone(),focusXZ={value:new T.Vector2()},atlasOrigin={value:new T.Vector2()};
    // Shade the actual terrain so a sole follows the slope and never floats.
    const soles=Array.from({length:12},()=>new T.Vector4());
    const stamps=new Float32Array(soles.length).fill(-100);
    const lastStep={value:-100};
    let stride,heel=0;
    function tracks(id,pose,t,x,z){
      const dx=stride?x-stride.x:0,dz=stride?z-stride.z:0,d=Math.hypot(dx,dz);
      if(!stride||stride.id!==id||d>4){
        stamps.fill(-100);lastStep.value=-100;
      }else{
        if(d<.57)return;
        const H=G.hollows,u=x-(H?.origin.x||0),v=z-(H?.origin.z||0);
        const crossing=H&&road.origin(id).world===H.origin.world&&
          (H.deck(u,v)||H.bridge(u,v)||H.wet(u,v));
        if(pose.moving&&!crossing&&!G.cities?.at(id,x,z,43)){
          const side=heel%2 ? .105 : -.105;
          soles[heel].set(x+side*dz/d,z-side*dx/d,dx/d,dz/d);
          stamps[heel]=lastStep.value=t;
          heel=(heel+1)%soles.length;
        }
      }
      stride={id,x,z};
    }
    const tint={value:new T.Color()},strata={value:new T.Color()},blend={value:0},sward={value:0};
    atlas.color=gm.color;
    atlas.customProgramCacheKey=()=>'atlas';
    atlas.onBeforeCompile=s=>{
      gm.onBeforeCompile(s);
      G.fieldPaint?.rockShader(s);
      Object.assign(s.uniforms,{groundTint:tint,rockTint:strata,regionMix:blend});
      s.uniforms.vale=vale;
      s.uniforms.focusXZ=focusXZ;
      s.uniforms.soles={value:soles};
      s.uniforms.stamps={value:stamps};
      s.uniforms.lastStep=lastStep;
      s.uniforms.atlasOrigin=atlasOrigin;
      s.vertexShader='uniform vec2 atlasOrigin; attribute float trail,curvature; varying float roadDist,steep; varying vec2 landform;\n'+s.vertexShader.replace('vWp=position;','vWp=position; vWp.xz+=modelMatrix[3].xz+atlasOrigin; roadDist=trail; steep=1.-normal.y; landform=vec2(curvature,dot(normal.xz,vec2(.27,-.96)));');
      s.fragmentShader='uniform vec4 soles[12]; uniform float stamps[12],lastStep; uniform vec3 groundTint,rockTint; uniform float regionMix,vale; uniform vec2 focusXZ; varying float roadDist,steep; varying vec2 landform;\n'+s.fragmentShader.replaceAll('vWp.x*vWp.x','roadDist*roadDist')
        .replace('*vWw.xz*.19','*vWp.xz*.19')
        .replace('abs(vWp.x)','roadDist').replace('abs(vWp.x-drift)','abs(roadDist-drift*.28)')
        .replace('thread*.65','thread*mix(.65,.07,vale)')
        .replace('float damp=', `// Tilted beds of pale limestone, dark seams and mossy lips.
          float exposure=smoothstep(.058,.23,steep+.21*(g1-.5))*smoothstep(2.,4.,roadDist);
          vec2 rockUV=vec2(vWp.x+.64*vWp.z,vWp.y+.12*vWp.z);
          float chips=fbm(rockUV*2.1);
          float layer=mix(vWp.y*.57+dot(vWp.xz,vec2(.072,-.115))+.43*g1+.25*chips,
            vWp.y*.27+dot(vWp.xz,vec2(.046,-.069))+.16*g1+.12*chips,vale);
          layer+=vale*.21*floor(vWp.x*.33+vWp.z*.16+.23*g1);
          float ledge=fract(layer);
          float seam=smoothstep(.02,.21,ledge)*(1.-smoothstep(.9,1.,ledge));
          float slab=fract(dot(vec3(rockUV.x,floor(layer),chips),mix(vec3(.42,.22,.32),vec3(.32,.18,.19),vale)));
          seam*=mix(1.,mix(.78,1.12,smoothstep(.28,.67,slab)),vale);
          seam*=.55+.45*smoothstep(.02,.11,slab);
          vec3 stone=mix(vec3(.054,.057,.071),mix(vec3(.24,.215,.18),vec3(.165,.157,.145),vale),.43*chips+.22*seam+.31*fract(floor(layer)*.381));
          vec3 turf=groundTint*(.6+.74*bed+.3*(g1-.5));
          diffuseColor.rgb=mix(diffuseColor.rgb,turf,regionMix*verge*.86);
          stone=mix(stone,rockTint*(.58+.96*chips),regionMix*.88);
          ${G.fieldPaint?`vec3 face=normalize(cross(dFdx(vWp),dFdy(vWp)));
          stone*=mix(vec3(1.),rockPaint(vWp*.12+vec3(.14*g1),face),.84);`:''}
          float moss=smoothstep(.48,.67,bed+.19*(1.-seam)-steep*.29);
          stone=mix(stone,vec3(.068,.108,.033),moss*(1.-regionMix));
          diffuseColor.rgb=mix(diffuseColor.rgb,stone*mix(.48+.59*seam,.54+.5*seam,vale),exposure);
          // Moist hollows and pale crests follow the actual surface. The
          // second component is aspect relative to the directional light.
          float hollow=smoothstep(.002,.045,landform.x);
          float crown=smoothstep(.002,.047,-landform.x);
          float aspect=clamp(landform.y*2.6,-1.,1.);
          vec3 soil=vec3(1.)-vec3(.37,.28,.18)*hollow+vec3(.22,.16,.09)*crown;
          soil+=vec3(.32,.27,.18)*aspect*(.55+.45*uDay);
          diffuseColor.rgb*=mix(vec3(1.),soil,regionMix*(1.-.8*exposure)*(.6+.4*verge));
          float imprint=0.;
          if(uW-lastStep<5. && distance(focusXZ,vWw.xz)<9. && steep<.08){
            for(int i=0;i<12;i++){
              vec2 q=vWp.xz-soles[i].xy;
              if(dot(q,q)>.04)continue;
              vec2 dir=soles[i].zw;
              vec2 foot=vec2(dot(q,vec2(dir.y,-dir.x)),dot(q,dir));
              float sole=min(length((foot-vec2(0.,.055))/vec2(.068,.098)),
                             length((foot+vec2(0.,.093))/vec2(.057,.052)));
              float fade=1.-smoothstep(2.,5.,uW-stamps[i]);
              imprint+=fade*(smoothstep(.62,1.,sole)-1.+.26*exp(-80.*(sole-1.)*(sole-1.)));
            }
          }
          imprint=clamp(imprint,-1.,.26);
          diffuseColor.rgb*=1.+.48*imprint;
          float damp=`)
        .replace('vec2 gr=nn', `// Catch light on the planes of each exposed shelf.
          vec3 facet=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
          // Change the lighting on the raised rim and pressed heel.
          vec2 relief=vec2(dFdx(imprint),dFdy(imprint));
          normal=normalize(mix(normal,facet,exposure*.76)-vec3(relief*.43,0.));
          vec2 gr=nn`)
        .replace('#include <fog_fragment>', `#include <fog_fragment>
          // Match the far edge to the base of the sky before a tile is released.
          float edgeDistance=length(focusXZ-vWw.xz);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,vale*smoothstep(${horizon-32}.,${horizon-1}.,edgeDistance)*smoothstep(.02,.28,(cameraPosition.y-vWw.y)/max(edgeDistance,1.)));`);
      G.fieldPaint?.meadow(s,sward);
    };
    const sea=new T.Mesh(new T.PlaneGeometry(2*horizon+size,2*horizon+size).rotateX(-Math.PI/2),
      new T.MeshStandardMaterial({color:0x266980,roughness:.68}));
    // Sample waves in atlas space so the water stays put as the camera
    // follows a ship. Only the foam trail is tied to the stern.
    const tide={value:0},wake={value:new T.Vector3()};
    sea.material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{tide,wake});
      s.vertexShader='varying vec2 waterXZ,relativeXZ;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        relativeXZ=position.xz;
        waterXZ=position.xz+modelMatrix[3].xz;`);
      s.fragmentShader='uniform float tide; uniform vec3 wake; varying vec2 waterXZ,relativeXZ;\n'+
        s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=waterXZ;
        float ridge=sin(p.x*1.8+p.y*3.4+tide+sin(p.x*.59-tide));
        float crossing=sin(p.y*5.3-p.x*.73-tide*1.3+sin(p.x*2.4+p.y));
        float swell=sin(p.x*.43+p.y*.22+tide*.6);
        float detail=1.-smoothstep(18.,68.,length(relativeXZ));
        diffuseColor.rgb*=.96+.1*swell+detail*(.065*ridge+.07*crossing);
        float glint=smoothstep(1.81,2.,ridge+crossing);
        float aft=-dot(relativeXZ,wake.xy);
        float side=abs(dot(relativeXZ,vec2(wake.y,-wake.x)));
        float trail=abs(side-2.32-.155*aft-.18*ridge);
        float foam=wake.z*smoothstep(-4.,2.,aft)*(1.-smoothstep(4.,29.,aft))*
          (1.-smoothstep(.02,.92,trail))*(.6+.28*crossing);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.86,.89),detail*(foam+.19*glint));
        `);
    };
    group.add(sea);
    function distance(x,z,roads){
      let best=100;
      for(const r of roads){
        const dx=r.bx-r.x,dz=r.bz-r.z,u=x-r.x,v=z-r.z;
        const f=Math.min(1,Math.max(0,(dx*u+dz*v)/(dx*dx+dz*dz||1)));
        best=Math.min(best,(u-dx*f)**2+(v-dz*f)**2);
      }
      return Math.sqrt(best);
    }
    const walk=G.terrain.saddleWalk.map(([u,v])=>({
      x:138.0744+.98137*u+.19213*v,z:8625.078-.19213*u+.98137*v
    }));
    const shortcuts=walk.slice(1).map(({x,z},i)=>({...walk[i],bx:x,bz:z}));
    const elmwoodTrees=[
      [-42,-15,.71],[-39,-18,.57],[-34,-16,.85],[-31,27,.7],
      [30,15,.72],[35,17,.58],[69,-17,.77],[75,-16,.63],[78,-19,.89]
    ];
    function tile(i,j,id,land){
      const x=i*size,z=j*size;
      // distance() saturates at ten metres for texture sampling. Segment
      // selection for whole tiles instead uses expanded bounds.
      const inTile=r=>Math.min(r.x,r.bx)<x+43 && Math.max(r.x,r.bx)>x-11 &&
        Math.min(r.z,r.bz)<z+43 && Math.max(r.z,r.bz)>z-11;
      const segments=land.roads.filter(inTile);
      const paths=road.origin(id).world===0?shortcuts.filter(inTile):[];
      function tread(u,v){
        const main=distance(u,v,segments);
        return paths.length?Math.min(main,.56+1.62*distance(u,v,paths)):main;
      }
      const near=land.sites.filter(s=>Math.abs(s.x-x-16)<46&&Math.abs(s.z-z-16)<46);
      const w=road.wharf?.(id);
      const slip=(u,v,pad)=>w&&(u-w.x)*w.side>5-pad&&(u-w.x)*w.side<26+pad&&v-w.z> -38-pad&&v-w.z<12+pad;
      const floor=new T.PlaneGeometry(size,size,40,40).rotateX(-Math.PI/2);
      const a=floor.attributes.position, colors=[], trails=[], curvature=[];
      const {grid,stride,step}=G.terrain, heights=grid(id,i,j);
      const normal=floor.attributes.normal, slope=new T.Vector3();
      for(let k=0;k<a.count;k++){
        const u=x+16+a.getX(k),v=z+16+a.getZ(k),d=tread(u,v);
        const h=(Math.floor(k/41)+1)*stride+k%41+1;
        a.setY(k,heights[h]);
        slope.set(heights[h-1]-heights[h+1],2*step,heights[h-stride]-heights[h+stride]).normalize();
        normal.setXYZ(k,slope.x,slope.y,slope.z);
        const n=.79+.42*Math.abs(Math.sin(u*12.9+Math.sin(v*1.93)*4)),p=Math.exp(-d*d/3.2);
        colors.push((.05+.1*p)*n,(.066+.066*p)*n,(.05+.042*p)*n);
        trails.push(d);
        // The one-vertex grid halo gives identical curvature on both sides
        // of a tile boundary, including when the atlas origin changes.
        curvature.push((heights[h-1]+heights[h+1]+heights[h-stride]+heights[h+stride]-4*heights[h])/(step*step));
      }
      floor.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      floor.setAttribute('curvature',new T.Float32BufferAttribute(curvature,1));
      floor.setAttribute('trail',new T.Float32BufferAttribute(trails,1));
      // Keep Float32 vertices near zero. Atlas z exceeds 8 km here and
      // rounding the grid before the raycast moves hits on steep faces.
      const turf=new T.Mesh(floor,atlas);
      turf.position.set(x+16,0,z+16);
      turf.receiveShadow=true;
      turf.name='atlas:'+i+':'+j;
      const world=road.origin(id).world;
      const old=seed,trees=[],plants=[],eastWorld=world===0;
      const reserved=starts?.near(world,x+16,z+16)||[];
      const zone=G.terrain.region(id,x+16,z+16).key;
      seed=((Math.imul(i,73856093)^Math.imul(j,19349663)^34931)>>>0)%2147483646+1;
      // Only the inner nine tiles need flowers, stones and grass.
      // Resume the deterministic sequence after the ten tree candidates.
      function scatter(start,end){
        for(let k=start;k<end;k++){
          const u=x+R()*size,v=z+R()*size,angle=R()*6.28,scale=rr(.45,1.1),tree=k<10;
          const trail=tread(u,v);
          const H=G.hollows;
          if(G.startWater?.wet(world,u,v,tree?2:.4)||H?.nearMouth?.(world,u,v))continue;
          if(tree&&G.startingZones?.[zone]&&trail<5.6)continue;
          if(tree&&reserved.some(s=>(s.x-u)**2+(s.z-v)**2<(s.r??5)**2))continue;
          if(H&&eastWorld){
            const a=u-H.origin.x,b=v-H.origin.z;
            if(H.reserve(a,b,tree)||H.wet(a,b,tree?1.5:.4)||tree&&Math.hypot(a+36,b-13)<8||H.deck(a,b)||Math.hypot(a+104,b-62)<6||Math.hypot(a+86,b-98)<5)continue;
          }
          if(G.cities?.at(id,u,v,tree?50:43)||slip(u,v,tree?6:2)||trail<(tree?3:1.65)||!road.onLand(id,u,v))continue;
          if(tree&&near.some(s=>Math.hypot(u-s.x,v-s.z+9)<16))continue;
          const p={x:u,y:G.terrain.height(id,u,v),z:v,angle,scale,kind:tree?k%woods.length:k<35?1:k<104?2:0};
          // Keep upright trunks and flowers off exposed faces.
          const col=Math.round((u-x)/step),row=Math.round((v-z)/step);
          const up=normal.getY(row*41+col);
          // Keep the road framed by small trees below the split skyline.
          if(tree&&eastWorld){
            p.scale*=G.terrain.treeScale(u,v,trail);
            if(!p.scale)continue;
          }
          if(up<.82||tree&&p.y>10&&G.terrain.glade(u,v))continue;
          if(!tree&&p.kind===2&&up<.96)p.scale*=1.75;
          if(tree&&grove[zone]!=null){
            if(zone==='n_2'&&k>6||zone==='n_6'&&k>1||zone==='n_5'&&k>2||zone==='n_4'&&k>4)continue;
            p.kind=grove[zone];
            if(zone==='n_4')p.angle=-.79+.39*Math.sin(v*.08+u*.03);
          }
          // Keep the deterministic tree stream. Use cheap fans for the
          // continuous low layer and grow the taller species in colonies.
          const species=plantType[zone];
          // The close-up, folded flower mesh costs 820 triangles per
          // instance. The atlas has its own flowers on two crossed planes.
          if(G.fieldPaint&&!tree&&species!=null&&p.kind===1)continue;
          if(G.fieldPaint&&!tree&&p.kind===0){
            const lush=Math.sin(u*.41+Math.cos(v*.28))+Math.sin(v*.4-u*.19);
            if(species!=null&&trail>2.85&&up>.93&&k%3===0){
              const marsh=species!==1&&(G.startWater?.wet(world,u,v,3)||
                (H&&eastWorld&&H.wet(u-H.origin.x,v-H.origin.z,3)));
              const type=marsh?(k%2?7:8):species;
              const size=(.65+.35*scale)*(type===5||type===7?1.42:type===3?1.19:.92);
              const cluster=marsh?lush>-.42:lush>(species===5?.52:1.05);
              if(cluster)for(let n=0;n<4;n++){
                const a=angle+n*2.4,r=n===0?0:.35+n*.22;
                const dx=u+r*Math.sin(a),dz=v+r*Math.cos(a);
                if(n&&(G.startWater?.wet(world,dx,dz,.12)||H&&eastWorld&&H.wet(dx-H.origin.x,dz-H.origin.z,.12)))continue;
                plants.push({kind:5,type,x:dx,y:n?G.terrain.height(id,dx,dz):p.y,z:dz,angle:a,scale:size*(1-.14*n)});
              }
            }
            if(species===1||species===4)continue;
            p.kind=species==null&&lush>.9?3:4;
            p.scale*=(1.33+.28*lush)*(up<.96?.7:1);
            if(up<.97)p.kind=0;
          }
          if(tree)addTree(p);
          else plants.push(p);
        }
      }
      scatter(0,10);
      const plantSeed=seed;
      let populated=false;
      function groundCover(){
        if(!populated){
          populated=true;
          const saved=seed;
          seed=plantSeed;
          scatter(10,420);
          seed=saved;
        }
        return plants;
      }
      function addTree(p){
        const col=Math.round((p.x-x)/step),row=Math.round((p.z-z)/step),k=row*41+col;
        const ny=Math.max(.7,normal.getY(k));
        p.gradeX=-normal.getX(k)/ny;p.gradeZ=-normal.getZ(k)/ny;
        obj.position.set(p.x,p.y-.18,p.z);
        obj.rotation.set(0,p.angle,0);
        obj.scale.setScalar(p.scale);
        obj.updateMatrix();
        p.matrix=obj.matrix.clone();
        p.bound=canopy[p.kind].clone().applyMatrix4(p.matrix);
        trees.push(p);
      }
      // Clumps at the foot of the fins provide a scale cue. The same
      // absolute coordinates are used on either side of an origin change.
      if(eastWorld)for(const [along,across,scale] of elmwoodTrees){
        const u=138.0744+along*.98137+across*.19213;
        const v=8625.078-along*.19213+across*.98137;
        if(u<x||u>=x+size||v<z||v>=z+size||tread(u,v)<4)continue;
        const y=G.terrain.height(id,u,v),kind=Math.abs(along)%woods.length;
        addTree({x:u,y,z:v,angle:along,scale,kind});
      }
      seed=old;
      return {turf,groundCover,trees,i,j};
    }
    const pool=(source,n)=>{
      const m=new T.InstancedMesh(source.geometry,source.material,n);
      m.frustumCulled=false;
      m.castShadow=source.castShadow; m.receiveShadow=source.receiveShadow;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      group.add(m);
      return m;
    };
    const low=['grass','meadow','rock'].map(kind=>pool(parts.find(m=>m.userData.kind===kind),9*420));
    const plantType={n_1:0,n_2:1,n_3:2,n_4:3,n_5:4,n_6:5,n_7:6};
    if(G.fieldPaint)for(const fine of [false,true]){
      const weeds=pool(G.fieldPaint.weeds(sway,feet,focusXZ,fine),9*316);
      weeds.name=fine?'Field grass':'Meadow weeds';
      low.push(weeds);
    }
    if(G.fieldPaint){
      const capacity=9*4*Math.ceil(316/3);
      const flowers=pool(G.fieldPaint.weeds(sway,feet,focusXZ,false,true),capacity);
      flowers.name='Regional flora';
      flowers.geometry.setAttribute('plantRect',new T.InstancedBufferAttribute(new Float32Array(capacity*4),4));
      low.push(flowers);
    }
    // Share the road's bark, wind and foliage shaders, but give the atlas
    // its own per-instance coverage. A fixed screen-door mask writes normal
    // depth, so overlapping leaves and trunks require no sorted alpha pass.
    const treeLimit=(2*rings+1)**2*10+elmwoodTrees.length;
    function treePool(source){
      const m=pool(source,treeLimit),g=new T.BufferGeometry();
      g.setIndex(source.geometry.index);
      for(const [name,a] of Object.entries(source.geometry.attributes))g.setAttribute(name,a);
      if(g.attributes.barkCoord)g.setAttribute('rootGrade',
        new T.InstancedBufferAttribute(new Float32Array(treeLimit*2),2).setUsage(T.DynamicDrawUsage));
      for(const [name,n] of [['treeCover',1],['treeRayA',4],['treeRayB',4]]){
        g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(treeLimit*n),n).setUsage(T.DynamicDrawUsage));
      }
      m.geometry=g;
      const base=source.material;
      m.material=base.clone();
      m.material.color=base.color;
      m.material.customProgramCacheKey=()=>'atlas-tree-'+base.id;
      m.material.onBeforeCompile=(s,renderer)=>{
        base.onBeforeCompile(s,renderer);
        if(g.attributes.rootGrade){
          s.vertexShader='attribute vec2 rootGrade;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            if(barkCoord.z>.5){
              vec2 offset=(mat3(instanceMatrix)*position).xz;
              transformed.y+=dot(rootGrade,offset)/length(instanceMatrix[1].xyz);
            }`);
        }
        const vary='varying float vTreeCover; varying vec4 vRayA,vRayB;\n';
        s.vertexShader=vary+'attribute float treeCover; attribute vec4 treeRayA,treeRayB;\n'+s.vertexShader.replace(
          '#include <begin_vertex>', `#include <begin_vertex>
          vTreeCover=treeCover;
          vRayA=vec4(mat3(viewMatrix)*treeRayA.xyz,treeRayA.w);
          vRayB=vec4(mat3(viewMatrix)*treeRayB.xyz,treeRayB.w);`);
        // Lambert supplies vViewPosition from the wind-displaced vertices.
        // Clear a feathered corridor to the body, never the entire tree.
        s.fragmentShader=vary+`
          float treeSight(vec3 p,vec4 ray){
            float along=dot(p,ray.xyz);
            vec3 delta=p-ray.xyz*along;
            float radius=.28+.85*clamp(along/ray.w,0.,1.);
            float side=smoothstep(.62,2.1,dot(delta,delta)/(radius*radius));
            return max(side,smoothstep(ray.w-.1,ray.w+.65,along));
          }
        `+s.fragmentShader.replace(
          '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
          float coverage=vTreeCover*smoothstep(.25,2.6,dot(vViewPosition,vViewPosition));
          if(vRayA.w>0.)coverage=min(coverage,treeSight(vViewPosition,vRayA));
          if(vRayB.w>0.)coverage=min(coverage,treeSight(vViewPosition,vRayB));
          if(coverage<1.0){
            float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(threshold>=coverage)discard;
          }`);
      };
      return m;
    }
    const starts=G.buildStarts?.(group,SKY);
    const trees=woods.map(w=>[treePool(w.plain),treePool(w.leaves)]);
    const grove={};
    if(starts)for(const key of ['n_2','n_3','n_4','n_5','n_6','n_7']){
      grove[key]=trees.length;
      trees.push([treePool(starts.vegetation(key))]);
    }
    const canopy=trees.map(pair=>{
      const bound=new T.Sphere();
      for(const m of pair){
        const g=m.geometry;
        if(!g.boundingSphere)g.computeBoundingSphere();
        bound.union(g.boundingSphere);
      }
      // Allow for the animated leaf tips at the edge of the frustum.
      bound.radius+=.35;
      return bound;
    });
    const frustum=new T.Frustum(),clip=new T.Matrix4(),sphere=new T.Sphere();
    const obj=new T.Object3D();
    function plant(p){
      obj.position.set(p.x,p.y-.03,p.z);
      obj.rotation.set(0,p.angle,0);
      obj.scale.setScalar(p.scale*.79);
      if(p.kind===2)obj.scale.y*=.68;
      obj.updateMatrix();
      const m=low[p.kind];
      if(p.kind===5){
        const row=Math.floor(p.type/3),bottom=[.69,.37,.034][row];
        m.geometry.attributes.plantRect.setXYZW(m.count,p.type%3/3+.004,bottom,.324,.308);
      }
      m.setMatrixAt(m.count++,obj.matrix);
    }
    // Each blade extends along local +X. Turn it onto its map bearing,
    // with gilt inlay on both faces and the top so it reads from above.
    const finishes=new Map([[timber,'timber'],[stone,'stone'],[slate,'stone'],[brass,'brass']]);
    const painted=G.fieldPaint?.props(solid.clone())??solid;
    const post=block(finishes), blade=block(finishes,true);
    post.add(cylinder(.095,.17,3.2,8),[0,1.58,0],undefined,timber);
    post.add(cylinder(.32,.44,.38,8),[0,.18,0],undefined,stone);
    post.add(cylinder(.29,.15,.15,6),[0,3.12,0],undefined,slate);
    post.add(cylinder(.05,.4,.29,6),[0,3.84,0],undefined,brass);
    const glow=new T.Mesh(cylinder(.22,.23,.54,6),lamp);
    glow.position.set(0,3.43,0);
    paths.add(post.done(painted),glow);
    blade.add(box(1.69,.43,.29),[.84,0,0],undefined,timber);
    blade.add(box(.32,.32,.29),[1.69,0,0],[0,0,Math.PI/4],timber);
    blade.add(box(1.04,.45,.3),[.9,0,0],undefined,brass);
    blade.add(box(1.06,.38,.31),[.9,0,0],undefined,timber);
    for(const k of [-1,1]){
      blade.add(box(.32,.066,.32),[1.48,k*.09,0],[0,0,-k*.68],brass);
      blade.add(box(.32,.013,.07),[1.43,.22,k*.08],[0,k*.54,0],brass);
    }
    const arrow=blade.done(painted);
    // A weathered arch with a gap in the crown above a suspended jewel.
    const ruin=block(finishes);
    for(const side of [-1,1]){
      for(let i=0;i<4;i++){
        ruin.add(box(.68,.55,.74),[side*1.42,.28+i*.56,0],[0,i*.09,.025],stone,.07);
      }
      for(let i=0;i<(side===1?3:4);i++){
        const angle=.175+i*.355;
        ruin.add(box(.65,.51,.75),[side*1.42*Math.cos(angle),2.23+1.42*Math.sin(angle),0],[0,0,side*angle],stone,.08);
      }
      for(const y of [.22,2.16]){
        ruin.add(box(.96,.22,1),[side*1.42,y,0],undefined,slate,.04);
        ruin.add(box(.88,.09,.92),[side*1.42,y+.14,0],undefined,brass);
      }
      for(let i=0;i<21;i++){
        const y=rr(.1,3.45),x=side*(1.65-Math.max(0,y-2.55)*.69+rr(-.26,.24));
        ruin.add(new T.IcosahedronGeometry(rr(.09,.22)),[x,y,.34],[0,i,.5],moss,.16);
      }
    }
    // The keystone has fallen forward. Only the left shoulder still
    // carries its finial. Repeat the brass diamond on the recessed jambs.
    for(const side of [-1,1]){
      const x=side*1.42;
      ruin.add(box(.35,1.48,.095),[x,1.2,.388],undefined,slate);
      for(const y of [.68,1.73])ruin.add(box(.21,.21,.1),[x,y,.43],[0,0,.785],brass);
      ruin.add(box(.056,.94,.085),[x,1.21,.435],undefined,brass);
      ruin.add(box(.86,.19,.9),[x,2.39,0],[0,0,side*.085],slate);
    }
    ruin.add(cylinder(.08,.26,.68,5),[-1.1,3.53,.02],[0,0,.24],slate);
    ruin.add(box(.68,.6,.63),[1.08,.27,.7],[.26,.4,-.5],stone,.09);
    ruin.add(box(.34,.34,.08),[.97,.32,1.01],[.26,.4,.29],brass);
    for(let i=0;i<3;i++)ruin.add(cylinder(.91-i*.18,.95-i*.18,.21,8),[0,.1+i*.22,0],undefined,slate);
    const crystal=block().add(new T.OctahedronGeometry(.49),undefined,undefined,[.14,1.7,1.82]).done(gemMat);
    crystal.scale.y=1.65;
    crystal.castShadow=false;
    shrine.add(ruin.done(painted),crystal);
    const root=new T.Group(),features=G.hollows?.build?.(root);
    root.add(group);scene.add(root);
    seed=saved;
    // Keep real architecture anchored to its own atlas position even across
    // a change of nearest quest stop. Clones share geometry and materials.
    function landmark(s){
      const g=new T.Group();
      g.position.set(s.x,0,s.z);
      if(G.isInn(G.PLACE[s.id])){
        if(G.PLACE[s.id].k!=='city')for(const m of inn.children)if(m.isMesh)g.add(m.clone());
        g.position.z-=3.5;
      } else if(G.PLACE[s.id].k==='wild'){
        const who={trip:{at:s.id}}, exits=G.explore.exits(who,true);
        const pts=road.roamPoints(who),post=paths.clone(),ruin=shrine.clone();
        exits.forEach(({angle},i)=>{
          const arm=arrow.clone();
          arm.position.y=2.77-i*Math.min(.58,2/Math.max(1,exits.length-1));
          arm.rotation.y=Math.PI/2-angle;
          post.add(arm);
        });
        const sign=pts.find(p=>p.kind==='sign'),scout=pts.find(p=>p.kind==='scout');
        post.position.set(sign.x+1.04,0,sign.z-5.5);
        ruin.position.set(scout.x,0,scout.z-6.55);
        g.add(post,ruin);
        g.jewel=ruin.children[1];
      }
      group.add(g);
      return g;
    }
    // Build each district once. One merged mesh per house lets the camera
    // cut away only the building between the lens and the player.
    const districts=new Map();
    function buildDistrict(town){
      const root=new T.Group(),houses=[],style=town.style;
      root.position.set(town.x,0,town.z);
      const [wall,roof,trim,light]={
        spire:[[.65,.59,.44],[.036,.135,.37],[.31,.22,.14],[2.9,1.47,.36]],
        forge:[[.28,.26,.235],[.18,.058,.021],[.46,.28,.13],[4,.64,.06]],
        grove:[[.24,.24,.38],[.075,.23,.22],[.47,.37,.56],[.18,2.65,2.4]],
        crag:[[.43,.19,.084],[.41,.045,.024],[.19,.07,.023],[3,.91,.2]],
        bluff:[[.53,.29,.105],[.54,.17,.07],[.13,.23,.195],[3,1.6,.28]],
        crypt:[[.21,.25,.28],[.11,.056,.16],[.08,.12,.11],[.6,2.8,.45]]
      }[style];
      const dark=[.05,.034,.029],pale=[.73,.61,.37],cobble=wall.map(v=>v*.55);
      const cloth=[.45,.26,.17],cap=[.23,.13,.075],board=roof.map(v=>v*.43);
      const fabric=style==='crag'||style==='bluff',round=['bluff','grove','crypt'].includes(style);
      const basket=[.46,.27,.13];
      const materials=new Map([[basket,'wicker'],[wall,fabric||style==='grove'?'plaster':'ashlar'],[cobble,'paving'],
        [roof,style==='bluff'?'thatch':'shingle'],[timber,'timber'],[dark,'timber'],[stone,'stone'],
        [brass,'brass'],[slate,'stone'],[trim,style==='forge'?'brass':round?'stone':'timber'],
        [cloth,style],[cap,'leather']]);
      const ground=block(materials);
      // Reuse a full patch per pitched face. Round roofs share a patch
      // across two adjacent panels so the thatch keeps a consistent scale.
      function shell(top,base,height,sides,w,d){
        const g=cylinder(top,base,height,sides).scale(w,1,d).toNonIndexed(),uv=g.attributes.uv;
        const panels=sides===4?4:sides/2;
        for(let i=0;i<sides*6;i+=6){
          const offset=Math.round(uv.getX(i)*panels*2)/2;
          for(let j=i;j<i+6;j++)uv.setX(j,uv.getX(j)*panels-Math.floor(offset));
        }
        return g;
      }
      const beam=(m,x,y,z,w,h,d,c,r=0)=>m.add(box(w,h,d),[x,y,z],[0,r,0],c);
      const col=(m,x,y,z,a,b,h,c,n=8)=>m.add(cylinder(a,b,h,n),[x,y,z],[0,Math.PI/n,0],c);
      const pitch=(m,x,y,z,r,h,c,n=8)=>col(m,x,y,z,.04,r,h,c,n);
      const street=(x,z,u,v,w)=>{
        const l=Math.hypot(u-x,v-z),r=Math.atan2(u-x,v-z);
        if(l<.01)return;
        beam(ground,(x+u)/2,.027,(z+v)/2,w,.04,l+.45,cobble,r);
        for(const side of [-1,1])beam(ground,(x+u)/2+side*w*.47*Math.cos(r),.056,(z+v)/2-side*w*.47*Math.sin(r),.12,.035,l+.36,trim,r);
        for(let j=0;j<l;j+=1.3)
          beam(ground,x+(u-x)*j/l,.05,z+(v-z)*j/l,w*.9,.014,.036,slate,r);
      };
      // Set the plaza above the edging of incoming paths. Stripes from
      // the streets should stop at the outer lip of the brass compass.
      col(ground,0,.058,4,8,8,.052,cobble,32);
      for(const {points,width} of G.cities.streets(town))for(let j=1;j<points.length;j++){
        const p=points[j-1],q=points[j];
        street(p.x,p.z,q.x,q.z,width);
      }
      const glass=light.map(v=>v*.65);
      for(const d of town.doors){
        beam(ground,d.x,.045,d.z,4,.12,4,cobble);
        for(const s of [-1,1]){
          const x=d.x+d.dz*s*1.84,z=d.z-d.dx*s*1.84;
          col(ground,x,.58,z,.17,.32,1.1,slate);
          for(const y of [.27,1.1,1.76])col(ground,x,y,z,.33,.33,.095,brass);
          col(ground,x,1.43,z,.19,.26,.62,glass,6);
          for(const u of [-1,1])for(const v of [-1,1])
            col(ground,x+u*.16,1.43,z+v*.16,.025,.038,.65,trim,5);
          pitch(ground,x,1.94,z,.35,.38,trim);
          col(ground,x,2.1,z,.069,.089,.21,brass);
        }
      }
      for(let j=0;j<16;j++){
        const a=j*Math.PI/8;
        beam(ground,Math.sin(a)*4.56,.095,4+Math.cos(a)*4.56,j%2?.13:.29,.01,j%2?1.75:2.92,brass,a);
      }
      for(const r of [2.65,3,6.2])ground.add(new T.TorusGeometry(r,.06,4,48),[0,.094,4],[Math.PI/2,0,0],brass);
      for(const h of town.lots){
        const {x,z,a,b,i,dx,dz}=h,m=block(materials),shop=i<5;
        const signDepth=style==='crypt'?1.78:1.04;
        if(i===5){
          // One silhouette to navigate by, visible from the services.
          const ring=(y,r,c,tilt=0)=>m.add(new T.TorusGeometry(r,.125,6,40),[0,y,0],[tilt,0,0],c);
          const gem=(x,y,z,r,c)=>m.add(new T.OctahedronGeometry(r).scale(.65,1.45,.65),[x,y,z],undefined,c);
          col(m,0,.25,0,a,a+.14,.5,trim,12);
          col(m,0,.65,0,a-.32,a,.35,wall,12);
          if(style==='forge'){
            col(m,0,1.24,0,2.64,2.31,.98,slate);
            col(m,0,1.76,0,2.36,2.36,.13,light);
            for(const s of [-1,1]){
              beam(m,s*2.23,4.1,0,.97,7.4,1.9,trim);
              for(const y of [2.5,6.5,7.6])beam(m,s*2.23,y,0,1.22,.42,2.1,brass);
            }
            beam(m,0,7.6,0,6.3,.84,2.1,slate);
            col(m,0,6,0,.45,.45,2.9,brass);
            beam(m,0,4.44,0,2.85,1.63,1.55,slate);
            beam(m,0,3.74,0,2.92,.3,1.58,light);
            for(let j=0;j<9;j++)gem(Math.sin(j*7)*1.56,2.12,Math.cos(j*7)*1.56,j%2?.69:.36,light);
          }else if(style==='grove'){
            col(m,0,1,0,3.6,3.6,.35,[.09,.86,.84],24);
            col(m,0,5,0,.69,1.45,9,timber);
            for(let j=0;j<9;j++){
              const r=j*2.4,Y=5+j*.62;
              const branch=new T.CylinderGeometry(.21,.58,5.5,7).rotateZ(-.92).rotateY(r);
              m.add(branch,[Math.cos(r)*1.98,Y,-Math.sin(r)*1.98],undefined,timber);
              m.add(new T.DodecahedronGeometry(2.97).scale(1.2,.57,1),[Math.cos(r)*3.6,Y+1.5,-Math.sin(r)*3.6],undefined,j%2?[.28,.18,.47]:[.06,.41,.36]);
              gem(Math.cos(r)*2.75,Y-1,-Math.sin(r)*2.75,.45,light);
            }
            ring(3.5,2.6,brass,1.08);
          }else if(style==='crypt'){
            for(const r of [1.5,2.1,3.3])ring(1,r,light,1.57);
            for(let j=0;j<6;j++){
              const u=3.3*Math.cos(j*Math.PI/3),v=3.3*Math.sin(j*Math.PI/3);
              col(m,u,3.53,v,.25,.51,5.9,slate);
              pitch(m,u,7.24,v,.59,3.3,trim);
              gem(u,5,v,.44,light);
            }
            col(m,0,6.3,0,3.42,3.92,.49,trim,12);
            pitch(m,0,9,0,3.67,5.3,roof,12);
            gem(0,3.6,0,1.37,light);
          }else if(style==='bluff'){
            col(m,0,5,0,.67,.95,9.5,timber);
            for(const y of [2,4.5,7]){
              col(m,0,y,0,1.29,1.03,1.7,y===4.5?trim:roof);
              for(const s of [-1,1]){
                beam(m,s*.48,y+.15,1,.55,.19,.12,light);
                m.add(box(2.85,.4,.59),[s*1.96,y+.46,0],[0,0,s*.37],pale);
                for(let j=0;j<3;j++)gem(s*(1.5+j*.56),y-.52+j*.25,0,.48,j===1?trim:brass);
              }
            }
            ring(9.52,1.78,brass);gem(0,9.52,0,.82,light);
          }else if(style==='crag'){
            for(const s of [-1,1]){
              col(m,2*s,4.8,0,.33,.54,9.5,timber);
              pitch(m,2*s,10.5,0,.53,2.5,pale);
              m.add(cylinder(.05,.65,5,7),[s*1.75,3,1],[0,0,-s*.29],pale);
              for(const y of [1,5,8])col(m,2*s,y,0,.57,.57,.36,brass);
            }
            beam(m,0,7.9,0,5.83,.46,.59,trim);
            beam(m,0,5.54,0,3.44,4.8,.15,roof);
            for(const s of [-1,1])m.add(box(.34,3.27,.14),[s*.54,5.46,.15],[0,0,-s*.41],pale);
            gem(0,5.8,.28,.49,brass);
          }else{
            col(m,0,6,0,3.1,3.78,11,wall);
            for(const y of [1.2,4,8.9,11.3])col(m,0,y,0,3.91,3.91,.43,trim);
            for(const s of [-1,1]){
              col(m,s*4,5.5,0,1.46,1.97,11,wall);
              pitch(m,s*4,13,0,2,5,roof);
              beam(m,s*4,6,1.81,1.5,5,.16,roof);
              beam(m,s*4,6,1.94,.24,4,.12,brass);
            }
            beam(m,0,4,3.51,2.9,6,.26,roof);
            beam(m,0,4,3.69,.75,5.2,.11,light);
            pitch(m,0,15.4,0,4.2,8.1,roof);gem(0,19.6,0,.71,brass);
          }
        }else {
        const H=shop?[5.1,8,5.7,4.3,8.3][i]:i===5?13:7+i%4;
        const stonework=style==='spire'||style==='crypt';
        beam(m,0,.34,0,a*2,.65,b*2,trim);
        if(round){
          m.add(shell(1,1.03,H,10,a,b),[0,H/2,0],undefined,wall);
          for(const y of [1,H-.4,H])m.add(cylinder(1,1,.26,10).scale(a+.15,1,b+.15),[0,y,0],undefined,trim);
          m.add(shell(.04,1,4.8,10,a+.85,b+.85),[0,H+2,0],undefined,roof);
          if(style==='grove'){
            pitch(m,0,H+4,0,a*.76,4,roof);
            m.add(new T.OctahedronGeometry(.72).scale(.7,2,.7),[0,H+6.3,0],undefined,light);
            for(const side of [-1,1])col(m,side*a*.79,H*.55,0,.27,.68,H*1.1,trim);
          }else if(style==='bluff'){
            for(const s of [-1,1])m.add(cylinder(.09,.19,7,6),[s*.9,H+2,0],[0,0,s*.52],timber);
            for(const y of [H+.8,H+1.22])col(m,0,y,0,a*.84,a*.92,.34,trim,10);
          }else{
            for(const s of [-1,1]){
              col(m,s*a*.7,H*.55,0,.62,.93,H*1.1,slate);
              pitch(m,s*a*.7,H+2,0,.85,3,roof);
            }
            col(m,0,H+4.7,0,.14,.22,2,brass);
          }
        }else{
          beam(m,0,H*.5,0,a*2-.22,H,b*2-.22,wall);
          for(const y of [.95,H*.58,H-.25])beam(m,0,y,0,2*a+.15,.24,b*2+.15,trim);
          for(const s of [-1,1])for(const k of [-1,1]){
            const X=s*(a-.28),Z=k*(b-.28);
            beam(m,X,H*.5,Z,.6,H+.32,.6,trim);
            if(style==='crag'){
              col(m,X,H*.51,Z,.26,.5,H*1.18,timber);
              pitch(m,X,H*1.1+1,Z,.46,2.7,pale);
            }
            if(style==='spire'&&i!==0&&i!==3){
              col(m,X,H*.58,Z,.8,.93,H*1.18,wall);
              pitch(m,X,H*1.17+1.6,Z,1.14,3.7,roof);
            }
          }
          const rise=style==='forge'?1.25:style==='crag'?2.2:4;
          m.add(shell(.32,1,rise,4,1.414*(a+.52),1.414*(b+.52)),[0,H+rise/2,0],[0,Math.PI/4,0],roof);
          if(style==='forge'){
            for(const s of [-1,1]){
              col(m,s*a*.55,H+1.1,0,.64,.86,4,trim);
              col(m,s*a*.55,H+3.1,0,.72,.72,.37,light);
            }
            for(const y of [H*.66,H*.76])beam(m,0,y,0,2*a+.25,.14,2*b+.25,brass);
          }else{
            col(m,0,H+rise+1.15,0,.08,.13,3.5,brass);
            beam(m,1,H+rise+2.25,0,2,1.04,.1,roof);
            beam(m,.8,H+rise+2.25,0,.18,1.04,.14,brass);
          }
        }
        // Keep roof details and street furniture in the same mesh as
        // their owner, so each lot still cuts away as a single unit.
        if(style==='spire'){
          for(const k of [-1,1]){
            const u=k*a*.57;
            col(m,u,H+1.1,0,.43,.53,2.91,wall);
            pitch(m,u,H+3.39,0,.82,2.42,roof);
          }
        }else if(style==='forge'){
          for(const side of [-1,1]){
            const u=side*a*.55;
            for(const y of [H+1.76,H+2.8,H+3.47])col(m,u,y,0,.92,.92,.24,slate);
            col(m,u,H+3.85,0,1.08,.72,.62,trim);
            col(m,u,H+4.18,0,.88,.88,.12,dark);
          }
        }else if(style==='grove'){
          for(let j=0;j<8;j++){
            const r=j*Math.PI/4;
            m.add(new T.OctahedronGeometry(1).scale(.73,2.18,.6).rotateX(-.49),
              [Math.sin(r)*a*.78,H+1.35,Math.cos(r)*b*.78],[0,r,0],j%2?trim:roof);
            col(m,Math.sin(r)*a,H-.39,Math.cos(r)*b,.13,.06,1.23,brass);
          }
        }else if(style==='crag'){
          for(let j=0;j<6;j++){
            const r=j*Math.PI/3;
            m.add(cylinder(.048,.32,2.4,6).rotateX(.87),
              [Math.sin(r)*a*.73,H+1.93,Math.cos(r)*b*.73],[0,r,0],pale);
          }
        }else if(style==='bluff'){
          for(let j=0;j<14;j++){
            const r=j*Math.PI/7;
            m.add(cylinder(.15,.21,2.52,6).rotateX(-.98),
              [Math.sin(r)*(a+.13),H+.31,Math.cos(r)*(b+.13)],[0,r,0],timber);
          }
          col(m,0,H+4.29,0,.32,.78,1.35,trim);
          pitch(m,0,H+5.39,0,.43,1.28,pale);
        }else{
          for(let j=0;j<8;j++){
            const r=j*Math.PI/4,u=Math.sin(r)*a*.91,v=Math.cos(r)*b*.91;
            col(m,u,H-.25,v,.31,.52,1.23,slate,5);
            pitch(m,u,H+.97,v,.41,1.44,trim,5);
          }
          m.add(new T.TorusGeometry(.67,.088,5,16),[0,H+5.91,0],undefined,brass);
        }
        for(let j=0;j<4;j++){
          const r=j*Math.PI/2,si=Math.sin(r),co=Math.cos(r),depth=j%2?a:b;
          const facade=(u,y,w,height,d,c,push=.06)=>{
            const t=depth+push;
            beam(m,u*co+t*si,y,t*co-u*si,w,height,d,c,r);
          };
          const mount=(g,u,y,push,c)=>m.add(g,[u*co+(depth+push)*si,y,(depth+push)*co-u*si],[0,r,0],c);
          const slat=(u,y,push,w,h,d,angle,c)=>mount(box(w,h,d).rotateZ(angle),u,y,push,c);
          const span=j%2?b:a;
          for(const side of [-1,1]){
            if(style==='spire'){
              const v=side*span*.76;
              facade(v,H*.5,.19,H,.22,timber,.09);
              slat(v-side*.69,H-.96,.16,.17,2,.24,-side*.78,timber);
              facade(v,H-.21,.38,.42,.61,timber,.31);
              facade(v,H-.21,.28,.29,.087,brass,.64);
            }else if(style==='forge'){
              const v=side*(span-.38);
              facade(v,H*.48,.69,H*.95,.47,slate,.23);
              for(const y of [.69,H*.51,H-.75]){
                facade(v,y,.86,.42,.55,trim,.31);
                mount(cylinder(.11,.11,.14,6).rotateX(Math.PI/2),v,y,.631,brass);
              }
            }else if(style==='crag'){
              for(let l=1;l<=3;l++)mount(cylinder(.16,.19,1.19,7).rotateX(Math.PI/2),side*span*l/4,H-.41,.22,timber);
            }else if(style==='crypt'){
              slat(side*.54,H-.91,.2,.21,1.75,.37,side*.8,slate);
              facade(side*1.12,H-1.51,.29,.46,.47,trim,.12);
            }else if(style==='grove'){
              slat(side*.95,H-.72,.08,.14,2.55,.21,side*1.13,trim);
              mount(new T.OctahedronGeometry(.35).scale(.68,1.6,.68),side*1.97,H-1.47,-.28,light);
            }else{
              facade(side*1.1,H-.37,.27,.76,.4,trim,.08);
              slat(side*1.1,H-.4,.31,.25,.25,.1,.785,pale);
            }
          }
          for(const u of [-2.25,2.25]){
            // Place round windows on the actual ten-sided wall.
            const inset=round?depth*(Math.sqrt(1-(u/span)**2)-1)-.04:0;
            for(let y=2;y<H-.65;y+=2.8){
              facade(u,y,.94,1.75,.24,dark,inset);
              facade(u,y,.63,1.38,.14,light,inset+.12);
              facade(u,y,.085,1.42,.14,trim,inset+.16);
              facade(u,y-.14,.69,.08,.14,trim,inset+.16);
              facade(u,y-.94,1.26,.16,.55,stonework?wall:trim,inset+.14);
              if(style==='crypt'||style==='grove'){
                for(const k of [-1,1])slat(u+k*.22,y+.89,inset+.19,.12,.75,.21,k*.71,trim);
              }else if(style==='spire'){
                for(const k of [-1,1])facade(u+.51*k,y,.21,1.69,.21,roof,.14);
              }
            }
          }
          if(!shop||Math.round(si)!==dx||Math.round(co)!==dz){
            // Hang the ward colours above the walks, alternating with
            // shuttered bays on the opposite side of the street.
            if(!shop&&j===(i%4)){
              facade(0,H*.59,1.74,2.45,.12,cloth,.2);
              facade(0,H*.59+1.28,2.09,.16,.4,brass,.22);
            }
            continue;
          }
          facade(0,1.53,2.24,3.05,.34,trim);
          facade(0,1.42,1.85,2.84,.36,dark,.18);
          facade(0,1.38,1.56,2.65,.21,timber,.28);
          for(const s of [-1,1]){
            facade(s*1.22,1.3,.24,2.6,.5,trim);
            facade(s*1.22,2.5,.34,.6,.48,light,.32);
          }
          // Keep the threshold clear under the hood. The sign remains
          // above its ridge so the service name reads from the square.
          if(style==='forge'){
            mount(box(3.81,.24,1.82).rotateX(.18),0,3.02,.83,slate);
            for(let k=-3;k<=3;k++){
              mount(box(.17,.3,1.91).rotateX(.18),k*.56,3.06,.83,trim);
              mount(cylinder(.075,.08,.095,6).rotateX(Math.PI/2),k*.56,2.87,1.81,brass);
            }
            facade(0,2.79,3.34,.073,.13,light,1.67);
            for(const k of [-1,1]){
              mount(new T.TorusGeometry(.43,.097,5,12),k*1.47,2.1,.58,trim);
              slat(k*1.47,2.1,.59,.72,.071,.07,k*.68,brass);
            }
          }else if(style==='crypt'){
            for(const k of [-1,1]){
              slat(k*.98,3.09,1.46,.22,2.18,.3,k*1.12,slate);
              mount(box(2.17,.14,1.62).rotateZ(-k*.45),k*.98,3.12,.72,roof);
              mount(cylinder(.038,.15,1.38,6),k*1.87,3.33,1.42,trim);
              mount(new T.OctahedronGeometry(.24).scale(.7,1.6,.7),k*1.88,2.43,1.42,glass);
            }
          }else{
            for(let k=-3;k<=3;k++){
              const tint=k%2===0?roof:pale;
              if(style==='grove'){
                const u=k*.53;
                mount(new T.OctahedronGeometry(1).scale(.55,.29,1.44).rotateX(.28),
                  u,3.07,.98-.04*k*k,k%2?roof:trim);
                mount(new T.OctahedronGeometry(.16).scale(.6,1.61,.6),u,2.51,2.21-.04*k*k,glass);
              }else{
                const hide=style==='bluff';
                const panel=hide?(k%2?cap:trim):tint;
                mount(box(.54,.115,1.76).rotateX(.27),k*.53,3.06,.82,panel);
                facade(k*.53,2.73,.535,.25,.11,panel,1.64);
                if(fabric)mount(cylinder(.256,.04,.29,4),k*.53,2.51,1.64,panel);
              }
            }
            for(const k of [-1,1]){
              if(style==='crag'||style==='bluff'){
                // The desert uses tall tusks. Pasture settlements lash
                // a pair of broad horns across the front of the hood.
                const horn=style==='bluff';
                const hornPart=(x,y,length,w,d,angle)=>mount(
                  cylinder(w,d,length,7).rotateZ(-k*angle),k*x,y,1.58,pale);
                if(horn){
                  hornPart(1.14,3.02,1.34,.13,.22,1.33);
                  hornPart(1.97,3.47,.79,.01,.14,.53);
                }else{
                  facade(k*1.46,1.16,.27,.24,1.68,timber,.81);
                  hornPart(1.62,2.03,1.96,.14,.26,.18);
                  hornPart(1.69,3.37,.85,.018,.15,-.28);
                }
              }else if(style==='spire'){
                mount(cylinder(.095,.17,.98,6),k*1.81,3.23,1.63,brass);
                mount(new T.OctahedronGeometry(.2),k*1.81,3.78,1.63,brass);
              }
            }
          }
          for(const side of [-1,1]){
            mount(box(.146,.15,1.62).rotateX(-.51),side*1.58,2.45,.83,timber);
            facade(side*1.58,2.78,.235,.24,.22,brass,1.68);
            facade(side*.67,1.46,.12,2.34,.11,dark,.39);
            for(const y of [.61,2.12])facade(side*.56,y,.45,.086,.12,brass,.41);
          }
          facade(0,1.41,.067,2.55,.09,dark,.38);
          mount(new T.TorusGeometry(.14,.038,5,12),.19,1.33,.464,brass);
          // A projecting, double-faced embroidered trade banner.
          const side=i%2?-1:1,arm=side*2.96,tilt=side*.62;
          const reach=round?3.17:1.7;
          facade(arm,3.88,.17,.18,reach,timber,1.5-reach/2);
          const flag=(y,w,h,d,tone)=>mount(box(w,h,d).rotateY(tilt),arm,y,1.36,tone);
          flag(3.88,2.07,.14,.17,brass);
          for(const k of [-1,1]){
            facade(arm+k*.51,3.67,.08,.46,.08,brass,1.36-k*side*.365);
            mount(new T.OctahedronGeometry(.18),arm+k*.85,3.88,1.36-k*side*.61,brass);
          }
          flag(2.7,1.58,1.61,.075,cloth);
          flag(1.89,1.72,.079,.12,brass);
          if(i===0||i===3||i===2){
            // Wares sit under the windows, well to either side of the door.
            for(const k of [-1,1]){
              const u=2.23*k,v=round?-.2:.49;
              mount(cylinder(.48,.34,.79,9),u,.46,v,i===3?basket:timber);
              for(const level of [.22,.8])mount(cylinder(level===.8?.5:.42,level===.8?.5:.42,.08,9),u,level,v,dark);
              if(i===2){
                facade(u,.98,.43,.34,.43,slate,v);
                facade(u,1.15,.89,.16,.43,slate,v);
                mount(cylinder(.025,.17,.48,6).rotateZ(-k*Math.PI/2),u+.61*k,1.12,v,slate);
              }else if(i===3){
                for(let l=-1;l<=1;l++)mount(new T.IcosahedronGeometry(.19),u+l*.25,.91+.06*Math.cos(l*3),v,l?cap:pale);
              }else{
                mount(cylinder(.49,.49,.08,9),u,.89,v,timber);
                mount(cylinder(.32,.41,.42,9),u,1.13,v,cap);
                for(let l=-2;l<=2;l++){
                  const t=l*2.4;
                  mount(new T.OctahedronGeometry(.25).scale(.78,1.39,.61).rotateZ(l*.49),
                    u+.22*Math.sin(t),1.44,v+.19*Math.cos(t),l%2?moss:pale);
                }
              }
            }
          }
          for(const k of [-1,1])facade(k*.8,3.77,.095,.13,signDepth, timber,signDepth*.5);
          facade(0,3.84,2.41,1.05,.18,brass,signDepth);
          facade(0,3.84,2.27,.91,.21,board,signDepth+.05);
        }
        }
        const house=m.done(painted);
        house.position.set(x,0,z);house.frustumCulled=true;
        if(shop){
          const canvas=document.createElement('canvas');canvas.width=256;canvas.height=112;
          const ctx=canvas.getContext('2d');
          ctx.font='bold 35px Georgia';ctx.textAlign='center';ctx.fillStyle='#ffeab0';
          ctx.fillText(['INN','AUCTION','CRAFT','GOODS','TRAVEL'][i],128,69,246);
          const map=new T.CanvasTexture(canvas);
          const sign=new T.Mesh(new T.PlaneGeometry(1.96,1.04),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
          const offset=4+signDepth+.17;
          sign.position.set(dx*offset,3.84,dz*offset);sign.rotation.y=Math.atan2(dx,dz);house.add(sign);
        }
        houses.push({house,h});root.add(house);
      }
      root.add(ground.done(painted));group.add(root);
      return {root,houses};
    }
    // One reusable jetty and hull per scene. The ship and gangway follow
    // the same boarding window used by the realm command.
    let harbor;
    function buildHarbor(){
      const root=new T.Group(),planks=block(),lights=block(),hull=block();
      const oak=[.32,.16,.072],paint=[.52,.055,.029],canvas=[.97,.78,.48];
      const beam=(b,x,y,z,w,h,d,color)=>b.add(box(w,h,d),[x,y,z],undefined,color);
      for(let j=0;j<30;j++)beam(planks,2.8+j*.285,-.075,0,.276,.19,3.85,oak);
      for(const side of [-1,1]){
        beam(planks,7,-.22,side*1.77,8.8,.35,.22,timber);
        for(const u of [3.2,5.8,8.4,10.9]){
          const z=side*1.79;
          planks.add(cylinder(.14,.2,1.45,8),[u,.12,z],undefined,timber);
          for(const y of [.5,.59])planks.add(cylinder(.16,.16,.065,8),[u,y,z],undefined,brass);
          if(u===10.9||u===3.2){
            beam(planks,u,1.24,z,.12,1.2,.12,timber);
            beam(lights,u,1.74,z,.26,.42,.26,brass);
            planks.add(cylinder(.04,.29,.23,4),[u,2.05,z],undefined,slate);
          }
        }
        for(const u of [5.25,25.75]){
          beam(planks,u,-.27,side*6,.7,.5,11.9,stone);
          for(const z of [3,7,11])planks.add(cylinder(.21,.24,1,8),[u,.02,z*side],undefined,timber);
        }
      }

      root.add(planks.done(solid),lights.done(lamp));
      for(const [y,w,h,d,col] of [[-.68,2.78,.91,7.45,timber],[-.37,2.65,.44,7,brass]])
        hull.add(new T.SphereGeometry(1,22,10).scale(w,h,d),[0,y,0],undefined,col);
      beam(hull,0,-.09,0,4.15,.25,10.2,oak);
      for(const s of [-1,1]){
        for(const z of [-4.9,-2.9,2.9,4.9])beam(hull,s*2,.33,z,.18,.72,.18,brass);
        for(const z of [-3.25,3.25])beam(hull,s*2,.65,z,.18,.14,3.6,timber);
      }
      beam(hull,0,3.18,2.42,.25,6.5,.25,timber);
      for(const y of [1.8,5.65])beam(hull,0,y,2.42,5.3,.14,.14,timber);
      for(let j=0;j<16;j++){
        const a=(j+.5)/16;
        hull.add(box(4.96,.265,.05),[0,1.82+a*3.8,2.42+1.9*a*(1-a)],[Math.atan(.5-a),0,0],canvas);
      }
      beam(hull,1,6.08,2.42,2,.52,.08,paint);
      const ship=hull.done(solid),ramp=new T.Mesh(box(2.15,.1,2.5),new T.MeshStandardMaterial({color:0xad7751}));
      ramp.position.set(12,.03,0);
      root.add(ship,ramp);group.add(root);
      return {root,ship,ramp};
    }
    // Prepare at most one incoming tile per frame. A camera cut still
    // fills the whole window immediately, with no incomplete frames.
    const pending=new Map();
    function prepare(i,j,x,z,id,land,world,pose){
      // Flights follow a known heading. Spend the entire tile crossing
      // preparing the next strip, even just after passing a boundary.
      const dx=pose.air?Math.sin(pose.yaw):x/size-i-.5;
      const dz=pose.air?Math.cos(pose.yaw):z/size-j-.5;
      const threshold=pose.air?1e-6:.14;
      const a=Math.abs(dx)>threshold?Math.sign(dx):0;
      const b=Math.abs(dz)>threshold?Math.sign(dz):0;
      function stage(u,v){
        const k=[world,u,v].join('/');
        if(pending.has(k))return false;
        pending.set(k,tile(u,v,id,land));
        return true;
      }
      if(!a&&!b)return;
      for(let n=-rings;n<=rings;n++){
        if(a&&stage(i+a*(rings+1),j+n))return;
        if(b&&stage(i+n,j+b*(rings+1)))return;
      }
      if(a&&b)stage(i+a*(rings+1),j+b*(rings+1));
    }
    let previous='',lastWind,foliage;
    const rays=[],none=new T.Vector4(0,0,0,0);
    const smooth=T.MathUtils.smoothstep;
    return {group:root,intersect(ray,hit){
      if(features?.inside)return features.pick(ray,hit);
      const hits=[];
      if(features?.pick(ray,hit))return hit;
      for(const {turf} of tiles.values())ray.intersectObject(turf,false,hits);
      return hits.length?hit.copy(hits[0].point):null;
    },update({id,pose,eye,focus,lens,clock},has,t){
      const o=road.origin(id),land=road.land(id),x=pose.x+o.x,z=pose.z+o.z;
      features?.update(id,pose,t,eye,SKY);
      group.visible=!features?.inside;
      if(!group.visible)return;
      group.position.set(-o.x,0,-o.z);
      sward.value=has.grass?1:0;
      if(starts){
        const {key,weight}=G.terrain.region(id,x,z),palette=G.startingZones[key]?.palette;
        blend.value=palette?weight:0;
        if(palette){
          tint.value.setHex(palette.grass).multiplyScalar(.7);
          strata.value.setHex(palette.rock);
        }
        starts.update(id,o.world,x,z,t);
      }
      sea.position.set(x,-.18,z);
      tide.value=t;
      wake.value.set(Math.sin(pose.yaw||0),Math.cos(pose.yaw||0),
        pose.vessel==='boat'&&pose.progress>0&&pose.progress<1?1:0);
      tracks(id,pose,t,x,z);
      focusXZ.value.set(pose.x,pose.z);
      atlasOrigin.value.set(o.x,o.z);
      // The 640 m land discs cover the whole local mesh this far inland.
      // Avoid a false line of water behind the hills in high, clear views.
      sea.visible=!!pose.vessel||road.inChannel(land.channels,x,z,130)||!vale.value||
        !land.sites.some(s=>Math.abs(x-s.x)+Math.abs(z-s.z)<480);
      const w=road.wharf?.(id);
      if(w&&Math.hypot(x-w.x,z-w.z)<115){
        harbor ||= buildHarbor();
        const {root,ship,ramp}=harbor,{leg,docked}=road.ferry(w,clock);
        root.visible=true;root.position.set(w.x,0,w.z);root.scale.x=w.side;
        const until=leg.board-clock,leaving=until>20;
        const age=leaving?40-until:until;
        const approach=road.vesselPose(leg,leg.t0+(docked?0:age));
        ship.position.set(approach.x*w.side,-.05+.04*Math.sin(clock*1.4),approach.z-10);
        ship.rotation.y=(approach.yaw+(leaving||docked?0:Math.PI))*w.side;
        ship.visible=age<19&&(pose.vessel!=='boat'||pose.waiting);
        ramp.visible=docked;
      }else if(harbor)harbor.root.visible=false;
      const i=Math.floor(x/size),j=Math.floor(z/size),key=[o.world,i,j].join('/');
      if(key!==previous){
        previous=key;
        const live=new Set();
        for(let a=i-rings;a<=i+rings;a++)for(let b=j-rings;b<=j+rings;b++){
          const k=[o.world,a,b].join('/');
          live.add(k);
          if(tiles.has(k))continue;
          const next=pending.get(k)||tile(a,b,id,land);
          pending.delete(k);
          tiles.set(k,next);
          group.add(next.turf);
        }
        for(const [k,unused] of pending){
          // A diagonal flight can cross the other axis only a frame later.
          if(pose.air&&k.startsWith(o.world+'/')&&Math.abs(unused.i-i)<=rings+1&&Math.abs(unused.j-j)<=rings+1)continue;
          unused.turf.geometry.dispose();
          pending.delete(k);
        }
        for(const [k,tile] of tiles)if(!live.has(k)){
          group.remove(tile.turf); tile.turf.geometry.dispose(); tiles.delete(k);
        }
        for(const m of low)m.count=0;
        for(const tile of tiles.values())if(Math.abs(tile.i-i)<=1&&Math.abs(tile.j-j)<=1)
          for(const p of tile.groundCover())plant(p);
        for(const m of low)m.instanceMatrix.needsUpdate=true;
        if(low[5])low[5].geometry.attributes.plantRect.needsUpdate=true;
        for(const g of objects.values())group.remove(g);
        objects.clear();
        for(const s of land.sites)if(Math.abs(s.x-x)<150&&Math.abs(s.z-z)<150)
          objects.set(s.id,landmark(s));
      }else prepare(i,j,x,z,id,land,o.world,pose);
      // Measure obstruction along the actual view segment at every bearing.
      const vx=eye.x-pose.x,vz=eye.z-pose.z,len=Math.hypot(vx,vz)||1;
      for(const town of G.cities?.towns||[]){
        const visible=town.world===o.world&&Math.hypot(x-town.x,z-town.z)<130;
        if(visible&&!districts.has(town.id)){
          const old=seed;seed=1401+town.id;
          districts.set(town.id,buildDistrict(town));seed=old;
        }
        const d=districts.get(town.id);
        if(!d)continue;
        d.root.visible=visible;
        if(!visible)continue;
        for(const {house,h} of d.houses){
          const dx=town.x+h.x-x,dz=town.z+h.z-z;
          const u=Math.max(0,Math.min(1,(dx*vx+dz*vz)/(len*len)));
          house.visible=pose.air||Math.abs(dx-vx*u)>h.a+.35||Math.abs(dz-vz*u)>h.b+.35;
        }
      }
      for(const g of objects.values()){
        const dx=g.position.x-x,dz=g.position.z-z;
        const along=(vx*dx+vz*dz)/len,across=(vx*dz-vz*dx)/len;
        g.visible=pose.air||!!g.jewel||Math.abs(across)>4||along<-.5||along>len+3;
        if(!g.jewel)continue;
        g.jewel.rotation.y=t*.64;
        g.jewel.position.y=1.84+.11*Math.sin(t*2);
      }
      for(let i=0;i<2;i++)low[i].visible=has.grass&&low[i].count>0;
      for(let i=3;i<low.length;i++){
        const weeds=low[i],c=weeds.material.color;
        weeds.visible=weeds.count>0&&(has.grass||i===5)&&!!weeds.material.map.image;
        if(i===5)c.setScalar(.78);
        else c.copy(low[0].material.color).multiplyScalar(.23).addScalar(.1);
      }
      // Each ray points from an actor's chest toward the lens. Cache the
      // normalized directions once per frame, shared by trunk and canopy.
      for(let i=0;i<focus.length;i++){
        const f=focus[i],r=rays[i]??=new T.Vector4();
        r.set(eye.x-f.x,eye.y-G.terrain.local(id,f.x,f.z)-1,eye.z-f.z,0);
        const length=r.length()||1;
        r.multiplyScalar(1/length);r.w=length;
      }
      starts?.sight(focus.length?rays[0]:none,focus.length>1?rays[1]:none);
      const dt=lastWind===undefined||t-lastWind>.5 ? 1 : Math.max(0,t-lastWind);
      lastWind=t;
      // Zone transitions should not strip all the leaves on a single frame.
      const target=has.leaves?1:0;
      foliage??=target;
      foliage+=Math.max(-dt*1.5,Math.min(dt*1.5,target-foliage));
      // Include the camera setback and the top of the tallest crowns.
      if(lens&&lens.far<horizon+64){
        lens.far=horizon+64;
        lens.updateProjectionMatrix();
      }
      if(lens)frustum.setFromProjectionMatrix(clip.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse));
      for(const pair of trees)for(const m of pair)m.count=0;
      for(const tile of tiles.values())for(const p of tile.trees){
        const dx=p.x-x,dz=p.z-z,d2=dx*dx+dz*dz;
        if(d2>=treeEnd*treeEnd)continue;
        const cover=1-smooth(Math.sqrt(d2),treeEnd-32,treeEnd);
        sphere.copy(p.bound);
        sphere.center.x-=o.x;sphere.center.z-=o.z;
        if(lens&&!frustum.intersectsSphere(sphere))continue;
        // Only upload rays that can intersect the tree. Give the player
        // and active combatants priority over distant bystanders. Additional
        // bystanders never cause unrelated trees to leave the draw list.
        const a=eye.x-sphere.center.x,b=eye.y-sphere.center.y,c=eye.z-sphere.center.z;
        let first=none,second=none;
        for(let i=0;i<focus.length;i++){
          const r=rays[i],d=Math.max(0,Math.min(r.w,a*r.x+b*r.y+c*r.z));
          if((a-r.x*d)**2+(b-r.y*d)**2+(c-r.z*d)**2>(sphere.radius+2)**2)continue;
          if(first===none)first=r;
          else {second=r;break;}
        }
        const pair=trees[p.kind];
        for(const m of pair){
          const g=m.geometry.attributes;
          g.rootGrade?.setXY(m.count,p.gradeX,p.gradeZ);
          g.treeCover.setX(m.count,m===pair[0]?cover:cover*foliage);
          first.toArray(g.treeRayA.array,m.count*4);
          second.toArray(g.treeRayB.array,m.count*4);
          m.setMatrixAt(m.count++,p.matrix);
        }
      }
      for(const pair of trees){
        if(pair[1])pair[1].visible=foliage>0;
        for(const m of pair){
          m.instanceMatrix.needsUpdate=true;
          const g=m.geometry.attributes;
          if(g.rootGrade)g.rootGrade.needsUpdate=true;
          g.treeCover.needsUpdate=g.treeRayA.needsUpdate=g.treeRayB.needsUpdate=true;
        }
      }
    }};
  }

  // A distant diorama beyond the repeating foreground. Each district is one
  // merged mesh, plus the mill rotor. Move the horizon much more slowly than
  // the hedgerows and reset it only on scene cuts, never at a chunk boundary.
  function landmarks(scene) {
    const regions = {'n_1':'keep','n_2':'forge','n_3':'moon','n_5':'tusk',
      'n_7':'belfry','n_6':'mill','n_4':'orrery'};
    const material = new T.ShaderMaterial({
      vertexColors:true, side:T.DoubleSide,
      uniforms:{day:SKY.sun,haze:{value:FOG},uN:noiseTex},
      vertexShader:`
        varying vec3 shade,local;
        uniform float day;
        uniform vec3 haze;
        void main() {
          vec3 n=mat3(modelMatrix)*normal;
          float key=.22+.78*max(0.,dot(normalize(n),vec3(-.72,.58,.37)));
          vec3 diffuse=color*key*mix(vec3(.18,.29,.38),vec3(1.15,1.02,.89),day);
          bool lamp=max(color.r,max(color.g,color.b))>1.;
          float air=.048+.31*(1.-smoothstep(.0,3.3,position.y));
          shade=mix(lamp?color*.33:diffuse,haze,air);
          local=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:NOISE+`
        varying vec3 shade,local;
        void main(){
          float grain=fbm(local.xy*2.3+local.z*.7);
          gl_FragColor=vec4(shade*(.78+.42*grain),1.);
        }`
    });
    const stone=[.23,.21,.19], slate=[.048,.063,.09], oak=[.13,.062,.024], brass=[.47,.245,.07],
      plaster=[.53,.4,.25], tile=[.23,.045,.023], ice=[.72,.77,.8], amber=[2.6,.95,.17], jade=[.12,1.9,1.26];
    const cache=new Map();
    let current, origin;
    function make(id) {
      const g=new T.Group(), hull=block();
      const box=(x,y,z,w,h,d,c=stone,r=0)=>hull.add(new T.BoxGeometry(w,h,d),[x,y,z],[0,0,r],c);
      const cone=(x,y,z,top,bottom,h,c,n=10,tilt=0)=>hull.add(new T.CylinderGeometry(top,bottom,h,n),[x,y,z],[0,Math.PI/n,tilt],c);
      const ring=(x,y,z,r,t,c,a=6.283,tilt=0)=>hull.add(new T.TorusGeometry(r,t,5,24,a),[x,y,z],[0,tilt,0],c);
      const gem=(x,y,z,r,c,sy=1)=>hull.add(new T.OctahedronGeometry(r).scale(1,sy,1),[x,y,z],[0,.5,0],c);
      const lancet=(x,y,z,c)=>{box(x,y,z,.24,.6,.1,c);cone(x,y+.38,z,0,.18,.22,c,4);};
      const tower=(x,z,h,r,roof)=>{
        cone(x,h/2-.25,z,r,r*1.18,h+.5,stone);
        for (const k of [h-1.55,h-.25,h]) cone(x,k,z,r*1.13,r*1.12,.15,slate);
        for(const a of [-.88,0,.88]) lancet(x+r*Math.sin(a),h-.89,z+r*Math.cos(a),amber);
        cone(x,h+.37*r,z,r*.75,r*1.45,.78*r,roof);
        cone(x,h+1.9*r,z,0,r*.81,2.5*r,roof);
        gem(x,h+3.05*r,z,.12,brass,2.2);
      };
      const arch=(x,y,z,r,c)=>{
        ring(x,y,z,r,.3,c,Math.PI);
        for(const s of [-1,1]) box(x+s*r,y/2-.1,z,.6,y+.3,.56,c);
        for(let i=0;i<=10;i++){
          const a=i*Math.PI/10;
          box(x+r*Math.cos(a),y+r*Math.sin(a),z,.62,r*.265,.65,i===5?brass:c,a);
        }
      };
      if(id==='keep') {
        // The lantern bridge. The outer watch is still manned after the toll riot.
        tower(-3.1,-2.1,4.35,.93,slate);tower(3.35,-1,3.65,.84,slate);
        tower(-1,-4.55,5.0,1.05,slate);
        box(-1,3.15,-2.5,7,1.12,1.1);
        arch(0,1.28,-1.8,1.65,stone);
        for(let x=-2.25;x<2.5;x+=.55)box(x,3.84,-2.27,.31,.35,.74);
        for (const x of [-2.5,2.48]){
          box(x,1.44,-1.7,1.3,3.1,1.3);
          box(x,2.1,-1,.56,2,.06,tile);box(x,1.33,-.95,.54,.12,.04,brass);
          gem(x,2.3,-.9,.15,brass,1.6);
        }
        box(-1,8.65,-4.55,.06,1.4,.06,oak);
        for(let i=0;i<6;i++)box(-.9+i*.24,9.15-i*.044,-4.55+Math.sin(i)*.11,.28,.58-i*.084,.13,tile);
      } else if(id==='forge') {
        // Snow line over the furnace sluices, with a great iron wheel.
        for(const [x,z,h,r] of [[-6,-6,9,5],[-3,-5,7,4],[5,-4,10,6],[0,-9,6,6]]){
          cone(x,h*.5-1,z,.14,r,h+2,slate,6);
          cone(x,h*.84,z,.07,r*.34,h*.37,ice,6);
        }
        for(const s of [-1,1]){
          for(let i=0;i<4;i++){box(s*3,1.2+i*1.1,-.1,2.1-i*.32,2,1.8);box(s*3,2.25+i*1.1,-.1,2.2-i*.33,.16,2,ice);}
          box(s*3,2.7,.9,.17,2.7,.2,amber);
          box(s*3,5.8,0,.72,.22,.8,amber);
        }
        box(0,1,-.5,5,4,1.6,slate);box(0,3.22,-.5,5,.43,2,ice);
        ring(0,2.45,.65,1.35,.25,oak);ring(0,2.45,.6,1.15,.09,amber);
        for(let i=0;i<12;i++){const a=i*Math.PI/6;box(Math.cos(a)*1.5,2.45+Math.sin(a)*1.5,.65,.56,.41,.42,brass,a);if(i<6)box(0,2.45,.7,.17,2.5,.14,brass,a);}
        gem(0,2.45,.79,.46,amber,1.6);
      } else if(id==='moon') {
        // A shrine built around a broken lunar arc. The bells still burn.
        const lilac=[1.3,.67,2.6];
        ring(0,4.85,-1,1.98,.22,stone,4.47);
        ring(0,4.85,-1,1.7,.062,lilac,4.47);
        gem(0,4.85,-1,.53,lilac,1.63);
        for (let i=-4;i<=4;i++){
          const h=2.88+Math.abs(i)*.81;
          if(i===0 || Math.abs(i)>1){
            cone(i,h*.5,-1,.12,.52,h,stone,6);
            cone(i,h-.32,-1,.46,.12,.65,slate,6);
            gem(i,h+.42,-1,.24,lilac,1.9);
          }
          if(i<4)for(let j=0;j<4;j++)box(i+.12+j*.25,h-.9+Math.sin(j*.96)*-.46,-1,.31,.1,.11,brass);
        }
        for(let i=0;i<14;i++)gem(Math.sin(i*1.26)*3.8,1.2+Math.cos(i*.69)*.94,-.1,.081,jade);
      } else if(id==='tusk'){
        // A red hide camp below the jaw of a buried colossus.
        for(const s of [-1,1]){
          const path=new T.CatmullRomCurve3([new T.Vector3(s*3.8,-1,0),new T.Vector3(s*3.3,3,0),new T.Vector3(s*2.35,4.81,-.1),new T.Vector3(s*.94,5.95,-.45)]);
          const tube=new T.TubeGeometry(path,12,.72,8,false),p=tube.attributes.position;
          for(let i=0;i<p.count;i++){
            const u=Math.floor(i/9)/12,base=path.getPointAt(u);
            const q=new T.Vector3().fromBufferAttribute(p,i).lerp(base,u*u);
            p.setXYZ(i,q.x,q.y,q.z);
          }
          tube.computeVertexNormals();hull.add(tube,[0,0,0],[0,0,0],plaster);
          cone(s*3.46,2,0,.78,.8,.35,oak,9,s*.2);
          for(let j=0;j<4;j++)cone(s*(4.3+j*.46),1,0,0,.27,3.6+j%2,oak,5,s*.15);
        }
        cone(0,2,-2,.21,3.75,4.23,tile,9);
        box(0,1,.33,.95,2,.28,slate);box(0,.64,.53,.5,1.24,.06,amber);
        box(0,4.2,-1.9,.1,4,.1,oak);box(0,5.4,-1.9,3.45,.14,.15,oak);
        for(let i=-4;i<=4;i++){const h=1.22-.18*Math.abs(i);box(i*.36,5.35-h*.5,-1.87,.35,h,.04,tile);}
        gem(0,4.91,-1.71,.25,amber,1.48);
      } else if(id==='belfry'){
        // An abandoned chapel. Its green dial is frozen at the hour of the plague.
        box(-.65,2.6,0,2.18,6,2,slate);
        for(const x of [-1.8,.5])box(x,2.7,.88,.35,6.1,.42);
        for(const y of [2.6,5.1,5.75])box(-.65,y,0,2.9,.22,2.6);
        cone(-.65,7.21,0,0,2.02,2.95,slate,4);
        ring(-.65,4.04,1.04,.8,.1,brass);
        hull.add(new T.CircleGeometry(.72,18),[-.65,4.04,1.05],[0,0,0],jade);
        box(-.65,4.3,1.08,.12,.68,.04,oak);box(-.93,3.91,1.08,.11,.61,.04,oak,-1.05);
        for(let x=-5;x<=5;x+=2) {
          if(Math.abs(x+.65)<1.4)continue;
          arch(x,1.92,-.9,.78,slate);lancet(x,1.52,-1,jade);
          cone(x+.7,2.1,-.9,0,.4,4.52,slate,4);
        }
      } else if(id==='mill') {
        // Canvas mill on a grazing ridge. Two canvas lodges sit under the sails.
        cone(-1,2.2,0,.82,1.63,5.3,plaster);
        cone(-1,5.4,0,0,1.53,1.7,tile);
        for(const y of [1,4.2,4.7])cone(-1,y,0,1.54-y*.105,1.69-y*.105,.2,oak);
        for(const x of [-5,3.5,6]){cone(x,1,-2,.15,2.6,3.65,plaster);cone(x,1.4,-2,1.03,1.28,.35,tile);}
        const rotor=block();
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2;
          const sail=(x,y,w,h,c)=>rotor.add(new T.BoxGeometry(w,h,.1).translate(x,y,0),[0,0,0],[0,0,a],c);
          sail(0,1.64,.17,3.4,oak);sail(.46,2.2,.78,2.18,plaster);
          for(let j=0;j<4;j++)sail(.43,1.23+j*.62,.93,.1,oak);
        }
        rotor.add(new T.IcosahedronGeometry(.31,0),[0,0,.11],[0,0,0],brass);
        g.rotor=new T.Mesh(rotor.geo(),material);g.rotor.position.set(-1,4.35,1.34);g.add(g.rotor);
      } else if(id==='orrery'){
        // The observatory has broken loose. Three islands trail shards into the valley.
        for(const [x,y,z,r] of [[0,3.34,-1,2.17],[-4,5.3,-3,.96],[4.55,4.33,-4,1.3]]){
          cone(x,y-r*.56,z,r,.14,r*1.18,slate,7);
          cone(x,y,z,r,r,.23,stone,7);
          cone(x,y+.18,z,r*.96,r,.13,jade,7);
          for(let j=0;j<6;j++)gem(x+Math.sin(j)*r*.79,y-r*.76-.22*j,z+.43,.14,stone,1.8);
        }
        ring(0,5.53,-1,2,.15,brass);
        for(const r of [-.9,.9])ring(0,5.53,-1,1.77,.069,jade,6.283,r);
        gem(0,5.53,-1,.72,jade,1.7);
        for(const x of [-4,4.55])cone(x,x<0?6.25:5.32,-3,0,.45,2,stone,5);
      }
      const body=new T.Mesh(hull.geo(),material);
      g.add(body);g.scale.setScalar(.82);g.name='Horizon '+id;g.visible=false;scene.add(g);return g;
    }
    return {
      select(zone) {
        const id=regions[zone];
        if(current)current.visible=false;
        if(id&&!cache.has(id))cache.set(id,make(id));
        current=cache.get(id);origin=null;
      },
      get active(){return !!current;},
      update(z,hidden){
        if(!current)return;
        if(hidden) origin=z;
        current.visible=!hidden;
        if(origin==null)origin=z;
        current.position.z=z-38+3*Math.tanh((origin-z)*.057);
        if(current.rotor)current.rotor.rotation.z=wind.value*.18+.6;
      }
    };
  }

  // Whatever of the site stands between the camera and a fighter dissolves. uS: camera, you, him.
  const sight = { value: [new T.Vector3(), new T.Vector3(), new T.Vector3()] }, CLEAR = `uniform vec3 uS[3];float open1(vec3 p,vec3 e){vec3 d=e-uS[0];float l=length(d),t=dot(p-uS[0],d)/(l*l),m=1.+.6/l;float q=length(p-uS[0]-d*clamp(t,0.,m)),w=mix(.8,1.25,clamp(t,0.,1.));return max(smoothstep(w,w*1.45,q),step(m,t));}float solid(vec3 p){return min(min(open1(p,uS[1]),open1(p,uS[2])),smoothstep(1.,2.,distance(p,uS[0])));}`;
  function camp(scene) {
    const lit = m => { m.layers.enable(1); return m; };
    const group = new T.Group(), heat = { value: 1 }, rough = ember => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { uN: noiseTex, uW: wind, uH: heat, uS: sight });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vW;uniform float uW,uH;' + CLEAR + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\nif(solid(vW)<=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))))discard;float b0=fbm(vO.xy*1.7+vO.z*2.3);diffuseColor.rgb*=.3+1.4*b0;')
        .replace('#include <emissivemap_fragment>', ember ? 'float e0=smoothstep(.52,.72,fbm(vO.xy*2.1+vO.zx*1.7+vec2(0.,uW*.05)));totalEmissiveRadiance+=vec3(2.6,.55,.08)*e0*uH*smoothstep(1.9,.3,vO.y)*(.7+.3*sin(uW*3.+vO.x*5.));' : ''); }; return m; };
    const B = (x, y, z) => new T.BoxGeometry(x, y, z), W = block(), wood = [.055, .04, .032], X = -4.7, Z = -4.0, a = .42;
    // wagon on its side, one wheel gone
    const at = (x, y, z) => [X + x * Math.cos(a) + z * Math.sin(a), y, Z - x * Math.sin(a) + z * Math.cos(a)], tilt = [.0, a, .3];
    for (let i = 0; i < 7; i++) W.add(B(2.7, .07, .17), at(0, .62 + rr(-.02, .02), -.57 + i * .19), tilt, wood); for (const z of [-.68, .66]) for (let i = 0; i < 3; i++) W.add(B(i === 2 ? 1.7 : 2.6, .16, .05), at(i === 2 ? -.4 : 0, .8 + i * .19, z), tilt, wood); W.add(B(.05, .5, 1.3), at(-1.3, .5, 0), tilt, wood).add(B(3.4, .1, .1), at(.6, .4, 0), [0, a, .22], wood);
    for (let i = 0; i < 4; i++) W.add(new T.TorusGeometry(.7, .025, 5, 14, Math.PI), at(-1 + i * .64, 1.0 + i * .17 - .1, 0), [0, a + Math.PI / 2, i === 3 ? .3 : 0], wood);
    const wheel = (p, rot, n = 10) => { W.add(new T.TorusGeometry(.52, .05, 6, 26, n * .628), p, rot, wood).add(new T.CylinderGeometry(.1, .1, .16, 10).rotateX(Math.PI / 2), p, rot, wood); for (let i = 0; i < n; i++) W.add(new T.CylinderGeometry(.022, .028, .5, 5).translate(0, .27, 0).rotateZ(i * .628), p, rot, wood); };
    wheel(at(.85, .5, .84), [0, a, 0]); wheel(at(-.95, .28, .84), [0, a, .3], 7); wheel([X + 2.0, .1, Z + 1.75], [1.42, 0, .4], 10); 
    for (const [x, y, z, s, q] of [[1.5, .2, 1.4, .42, .5], [1.15, .18, 1.95, .34, 1.2], [1.42, .58, 1.45, .32, .9], [-.3, .22, 1.7, .44, .2]]) { const p = [X + x, y, Z + z]; W.add(B(s, s, s), p, [0, q, 0], [.07, .05, .036]); for (const e of [-1, 1]) W.add(B(s * 1.06, .05, s * 1.06), [p[0], p[1] + e * s * .42, p[2]], [0, q, 0], [.045, .032, .024]); }
    for (let i = 0; i < 6; i++) W.add(new T.CylinderGeometry(.007, .007, .6, 4), at(rr(-1.1, 1.1), 1.05 + rr(0, .25), .74), [1.1 + rr(-.3, .3), 0, rr(-.4, .4)], [.2, .17, .12]);
    group.add(lit(W.done(rough(true))));
    // broken arch across the road, black against the moon
    const S = block(), stone = [.105, .118, .115]; for (const s of [-1, 1]) for (let i = 0; i < (s < 0 ? 8 : 9); i++) S.add(new T.BoxGeometry(1.05 - (i % 2) * .1, .48, .95 - (i % 3) * .06, 2, 1, 2), [s * 2.95 + rr(-.03, .03), .2 + i * .49, -9.4], [0, rr(-.05, .05), rr(-.015, .015)], stone, .025);
    for (let i = 0; i < 13; i++) { const q = i / 12 * Math.PI; if (i > 6 && i < 10) continue; S.add(new T.BoxGeometry(.72, .62, .85, 2, 1, 2), [Math.cos(q) * -2.95 * (i > 9 ? 1 : 1), 4.35 + Math.sin(q) * 1.75, -9.4], [0, 0, q * -1 + Math.PI / 2 + Math.PI / 2], stone, .03); }
    for (const [x, z, s, q] of [[1.75, -8.3, .5, .4], [2.3, -7.6, .38, 1.1], [1.2, -8.9, .3, 2], [-2.2, -8.4, .42, .8], [3.6, -8.1, .6, .2]]) S.add(new T.BoxGeometry(s * 1.4, s, s, 2, 2, 2), [x, s * .3, z], [.2, q, .15], stone, .05); group.add(lit(S.done(rough(false))));
    const sign = block(); sign.add(B(.12, 2.3, .12), [3.0, 1.1, 1.0], [.03, .3, .05], [.09, .068, .05]).add(B(1.05, .24, .05), [2.75, 1.95, 1.06], [0, .25, .07], [.11, .085, .06]).add(B(.8, .22, .05), [3.2, 1.62, 1.05], [0, -.3, -.12], [.11, .085, .06]); group.add(lit(sign.done(rough(false))));
    // flames
    const fm = o => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uN: noiseTex, t: wind, o: { value: o }, k: heat, uS: sight }, vertexShader: 'varying vec2 u;varying vec3 vW;void main(){u=uv;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;varying vec3 vW;uniform float t,o,k;${CLEAR}${NOISE}void main(){vec2 p=u;p.x+=(fbm(vec2(u.x*1.6+o,u.y*1.4-t*.9))-.48)*.5*u.y;float n=fbm(vec2(p.x*3.4+o*3.,p.y*1.9-t*1.55)),m=fbm(vec2(p.x*8.+o,p.y*4.-t*2.7));float w=1.-abs(p.x-.5)*2.;float d=n*.95+m*.35+w*.75-p.y*1.12-.62;d=smoothstep(.0,.55,d)*smoothstep(0.,.08,p.y)*smoothstep(0.,.2,w);vec3 c=mix(vec3(1.5,.16,.01),vec3(3.4,1.25,.2),smoothstep(.1,.75,d));c=mix(c,vec3(3.8,2.5,1.),smoothstep(.75,1.,d));gl_FragColor=vec4(c*d*k*.8*solid(vW),1.);}` });
    const fires = [[-.75, 1.35, -.1, 1.9, 2.7], [.35, 1.55, -.05, 1.6, 2.3], [1.0, 1.0, .25, 1.0, 1.5]].map(([x, y, z, w, h], i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h).translate(0, h * .5 - .55, 0), fm(i * 2.7)); m.position.set(...at(x, y - .75, z)); m.renderOrder = 6; m.layers.enable(1); group.add(m); return m; });
    const glow = new T.Mesh(new T.PlaneGeometry(9, 7), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: heat, uS: sight }, vertexShader: 'varying vec2 u;varying vec3 vW;void main(){u=uv*2.-1.;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 vW;uniform float k;' + CLEAR + 'void main(){float d=length(u);gl_FragColor=vec4(vec3(.42,.13,.03)*pow(max(0.,1.-d),2.2)*k*smoothstep(1.,4.,distance(vW,uS[0])),1.);}' })); glow.position.set(X, 1.7, Z); glow.renderOrder = 6; group.add(glow);
    const light = new T.PointLight(0xff7b2e, 16, 18, 1.2); light.position.set(X + .7, 1.75, Z + .9); group.add(light); scene.add(group); let tm = 0;
    return { group, light, heat, x: X, z: Z, update(dt, cam) { tm += dt; heat.value = .92 + .1 * Math.sin(tm * 9.1) + .07 * Math.sin(tm * 17.3 + 1) + .05 * Math.sin(tm * 5.3); light.intensity = 21 * heat.value; light.position.x = X + .7 + .06 * Math.sin(tm * 13); for (const f of [...fires, glow]) f.rotation.y = Math.atan2(cam.position.x - f.position.x, cam.position.z - f.position.z - group.position.z); } };
  }

  // ---- rain, moved entirely on the graphics chip
  function shower(scene) {
    const N = 1100, M = 170, G = (n, shape) => { const g = new T.InstancedBufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = R(); g.setAttribute('position', new T.Float32BufferAttribute(shape, 3)); g.setAttribute('s', new T.InstancedBufferAttribute(a, 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = n; return g; }, quad = [-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0];
    const U = { t: wind, c: { value: new T.Vector3() }, k: { value: 1 }, bolt }, fall = new T.Mesh(G(N, quad), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: U,
      vertexShader: `attribute vec3 s;uniform float t;uniform vec3 c;varying float a;void main(){vec3 B=vec3(13.,8.,13.),v=vec3(-1.5,-13.-3.*s.x,.9);vec3 p=c+mod(s*B+v*t-c,B)-B*.5;p.y=max(p.y,0.);vec4 a0=viewMatrix*vec4(p,1.),a1=viewMatrix*vec4(p-v*.038,1.);vec4 q=mix(a0,a1,position.y);vec2 d=normalize(a1.xy-a0.xy+1e-4);float w=.0022+.0007*max(0.,-q.z-2.);q.xy+=vec2(-d.y,d.x)*position.x*w;a=smoothstep(1.2,2.6,-q.z)*smoothstep(8.,4.,-q.z)*(.35+.65*position.y);gl_Position=projectionMatrix*q;}`,
      fragmentShader: 'varying float a;uniform float k,bolt;void main(){gl_FragColor=vec4(vec3(.5,.66,.72)*a*k*(.34+bolt*3.),1.);}' }));
    const hit = new T.Mesh(G(M, quad), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: U,
      vertexShader: `attribute vec3 s;uniform float t;uniform vec3 c;varying vec2 u;varying float l;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}void main(){float q=t*2.6+s.z*9.,i=floor(q);l=fract(q);u=vec2(position.x,position.y*2.-1.);vec2 o=vec2(h(s.xy+i),h(s.yx+i*1.7))-.5;vec3 p=vec3(o.x*5.2,.025,floor(c.z)+o.y*12.);if(abs(p.x)>2.5)p.y=-9.;p=vec3(p);float r=.03+.1*l;p.xz+=u*r;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: 'varying vec2 u;varying float l;uniform float k,bolt;void main(){float d=length(u);gl_FragColor=vec4(vec3(.34,.46,.5)*smoothstep(.22,0.,abs(d-.75))*(1.-l)*k*(.22+bolt*2.),1.);}' }));
    for (const m of [fall, hit]) { m.frustumCulled = false; m.renderOrder = 9; scene.add(m); } const C = new T.Vector3();
    return { k: U.k, show(v) { fall.visible = hit.visible = v; }, update(dt, cam, cz) { cam.getWorldDirection(C).multiplyScalar(3.4).add(cam.position); U.c.value.copy(C); } };
  }


  // The rest of the plants and rocks, for lands that are not a wood
  function more(inst, wood) {
    const spread = (n, near, far, s0, s1) => Array.from({ length: n }, (_, i) => { const sd = i % 2 ? 1 : -1, x = sd * (i < n * .4 ? rr(near, near + 1.6) : rr(near + 2, far)), z = -rr(0, CH); return { x, z, y: hills(x, z), ry: rr(0, 6.28), s: rr(s0, s1) }; });
    const leafy = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    for (let v = 0; v < 2; v++) { // conifers: a trunk with drooping skirts of needles, white on top
      const h = rr(5.5, 8), W = block().add(new T.CylinderGeometry(.06, .2, h, 7).translate(0, h / 2, 0), [0, -.2, 0], [0, 0, 0], [.1, .085, .07]), Q = block(), rows = 11;
      for (let i = 0; i < rows; i++) { const u = i / rows, y = 1.1 + u * (h - 1.1), r = (1 - u) * 1.55 + .2, n = 9 - Math.floor(u * 4); for (let k = 0; k < n; k++) { const a = k / n * 6.283 + i * .7 + rr(-.2, .2), l = r * rr(.8, 1.15), g = new T.BufferGeometry(); const c = Math.cos(a), s = Math.sin(a), w = l * .34, P = [[0, .16, 0], [c * l * .55 - s * w, -.06, s * l * .55 + c * w], [c * l, -.42 * l, s * l], [c * l * .55 + s * w, -.06, s * l * .55 - c * w]];
        g.setAttribute('position', new T.Float32BufferAttribute([...P[0], ...P[1], ...P[2], ...P[0], ...P[2], ...P[3]], 3)); g.computeVertexNormals(); const nn = g.attributes.normal; for (let q = 0; q < 6; q++) nn.setXYZ(q, c * .5, .85, s * .5); Q.add(g, [0, y, 0], [0, 0, 0], k % 3 ? [.03, .05, .042] : [.2, .215, .23]); } }
      const L = spread(9, 3.5, 13, .75, 1.35); inst(W.geo(), wood, L, true, 'pine'); inst(Q.geo(), leafy, L, true, 'needles'); }
    { // palms
      const W = block(), Q = block(), leafy2 = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); let x = 0; for (let i = 0; i < 12; i++) { x += .05 + i * .012; W.add(new T.CylinderGeometry(.1 - i * .003, .13 - i * .003, .52, 8), [x, i * .48, 0], [0, 0, -.12 - i * .02], [.12, .1, .07]); }
      for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283, g = new T.BufferGeometry(), P = [], n = 6; for (let i = 0; i < n; i++) { const f = u => { const l = 2.3 * u, d = -1.5 * u * u + .55 * u, w = .3 * Math.sin(Math.min(1, u * 1.15) * Math.PI) + .015; return [[Math.cos(a) * l - Math.sin(a) * w, d - w * .5, Math.sin(a) * l + Math.cos(a) * w], [Math.cos(a) * l, d, Math.sin(a) * l], [Math.cos(a) * l + Math.sin(a) * w, d - w * .5, Math.sin(a) * l - Math.cos(a) * w]]; }, A = f(i / n), B = f((i + 1) / n); P.push(...A[0], ...A[1], ...B[0], ...A[1], ...B[1], ...B[0], ...A[1], ...A[2], ...B[1], ...A[2], ...B[2], ...B[1]); } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); Q.add(g, [x, 5.7, 0], [0, 0, 0], [.03, .05, .03]); }
      const L = spread(8, 3.3, 12, .7, 1.15); inst(W.geo(), wood, L, true, 'palm'); const m = leafy2; inst(Q.geo(), m, L, true, 'fronds'); }
    { // weathered stone towers, cactus, glowing mushrooms, a lone thorn tree
      const S = block(); for (let i = 0; i < 6; i++) S.add(new T.IcosahedronGeometry(1.5 - i * .14, 1), [rr(-.2, .2), i * 1.25, rr(-.2, .2)], [rr(0, 3), rr(0, 3), 0], [1, .94 + (i % 2) * .2, .9], .09); const sm = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true });
      inst(S.geo(), sm, Array.from({ length: 7 }, (_, i) => { const x = (i % 2 ? 1 : -1) * rr(6.5, 13), z = -i * CH / 7; return { x, z, y: hills(x, z) - .6, ry: rr(0, 6), s: rr(.5, 1.25) }; }), true, 'spire');
      const C = block(), g = [.05, .085, .045]; C.add(new T.CapsuleGeometry(.16, 1.5, 4, 10), [0, .85, 0], [0, 0, 0], g).add(new T.CapsuleGeometry(.1, .5, 4, 8), [.36, 1.15, 0], [0, 0, 0], g).add(new T.CapsuleGeometry(.09, .22, 4, 8), [.22, .92, 0], [0, 0, 1.4], g).add(new T.CapsuleGeometry(.09, .35, 4, 8), [-.32, .95, 0], [0, 0, 0], g).add(new T.CapsuleGeometry(.08, .18, 4, 8), [-.2, .78, 0], [0, 0, 1.4], g);
      inst(C.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, color: 0xffffff }), spread(9, 2.6, 9, .6, 1.3), true, 'cactus');
      const M = block(); for (const [x, z, h] of [[0, 0, .5], [.25, .12, .3], [-.18, .2, .22]]) M.add(new T.CylinderGeometry(.03, .05, h, 7), [x, h / 2, z], [0, 0, 0], [.4, .5, .45]).add(new T.SphereGeometry(.17 * h * 2.6, 12, 6, 0, 6.3, 0, 1.6), [x, h - .03, z], [0, 0, 0], [.1, .9, .75]);
      inst(M.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: 0x0d5a4c, emissiveIntensity: .8 }), spread(14, 1.9, 8, .5, 1.2), false, 'shroom');
      const t = block(); t.add(new T.CylinderGeometry(.09, .2, 2.6, 8), [0, 1.2, 0], [0, 0, .1], [.09, .07, .055]); for (let i = 0; i < 7; i++) { const a = i * .9, l = rr(1.1, 1.9); t.add(new T.CylinderGeometry(.02, .06, l, 5).translate(0, l / 2, 0), [-.12, 2.35, 0], [Math.cos(a) * .95, 0, Math.sin(a) * .95], [.09, .07, .055]); } for (let i = 0; i < 16; i++) { const a = i * .73, r = rr(.4, 1.6); t.add(new T.IcosahedronGeometry(rr(.4, .62), 1).scale(1.5, .42, 1.5), [Math.cos(a) * r - .12, 3.4 + rr(-.12, .2), Math.sin(a) * r], [0, a, 0], [.075, .085, .03], .16); }
      inst(t.geo(), new T.MeshLambertMaterial({ vertexColors: true }), spread(3, 5.5, 12, .9, 1.4), true, 'lone'); }
  }

  // Places to stop: a campfire in the wild, an inn with lit windows, a body to come back for
  function sites(scene) {
    const heat = { value: 1 }, B = (x, y, z) => new T.BoxGeometry(x, y, z), Cy = (a, b, h, n = 10) => new T.CylinderGeometry(a, b, h, n), grain = () => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }); m.onBeforeCompile = s => { s.uniforms.uN = noiseTex; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\nfloat b0=fbm(vO.xy*1.7+vO.z*2.3);float b1=fbm(vec2(vO.x*9.+vO.z*9.,vO.y*1.2));diffuseColor.rgb*=.35+.8*b0+.6*b1;float grime=1.-smoothstep(.06,.78,vO.y+.31*(b0-.5));diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.47,.4),grime);'); }; return m; }, mat = grain();
    const flame = (w, h, o) => { const m = new T.Mesh(new T.PlaneGeometry(w, h).translate(0, h * .5, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uN: noiseTex, t: wind, o: { value: o }, k: heat }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float t,o,k;${NOISE}void main(){vec2 p=u;p.x+=(fbm(vec2(u.x*1.6+o,u.y*1.4-t*.9))-.48)*.5*u.y;float n=fbm(vec2(p.x*3.4+o*3.,p.y*1.9-t*1.55)),m=fbm(vec2(p.x*8.+o,p.y*4.-t*2.7));float w=1.-abs(p.x-.5)*2.;float d=n*.95+m*.35+w*.75-p.y*1.12-.62;d=smoothstep(.0,.55,d)*smoothstep(0.,.08,p.y)*smoothstep(0.,.2,w);vec3 c=mix(vec3(1.5,.16,.01),vec3(3.4,1.25,.2),d);gl_FragColor=vec4(c*d*k,1.);}` })); m.renderOrder = 6; return m; };
    const G = {}, wood = [.075, .053, .036], dark = [.045, .033, .025];
    { // campfire, tent, a log to sit on
      const g = G.camp = new T.Group(), b = block(); for (let i = 0; i < 9; i++) { const a = i * .7; b.add(new T.IcosahedronGeometry(.13, 1), [Math.cos(a) * .48, .05, Math.sin(a) * .48], [a, a, 0], [.09, .095, .095], .12); } for (let i = 0; i < 6; i++) { const a = i * 1.05; b.add(Cy(.045, .06, .75, 7).translate(0, .3, 0), [Math.cos(a) * .3, 0, Math.sin(a) * .3], [Math.sin(a) * -.75, 0, Math.cos(a) * .75], dark); }
      b.add(Cy(.17, .19, 1.7, 12), [-1.0, .17, -.75], [0, .5, 1.571], wood); // log
      const cloth = [.16, .105, .055]; const roof = (s) => { const q = new T.BufferGeometry(); const a = [0, 1.55, -1.25], c = [0, 1.55, 1.05], d = [s * 1.05, 0, 1.2], f = [s * 1.05, 0, -1.4]; q.setAttribute('position', new T.Float32BufferAttribute(s > 0 ? [...a, ...c, ...d, ...a, ...d, ...f] : [...a, ...d, ...c, ...a, ...f, ...d], 3)); q.computeVertexNormals(); return q; }; const tent = block().add(roof(1), [0, 0, 0], [0, 0, 0], cloth).add(roof(-1), [0, 0, 0], [0, 0, 0], cloth); for (const z of [-1.25, 1.05]) for (const s of [1, -1]) tent.add(Cy(.03, .03, 1.95, 6), [s * .5, .82, z], [0, 0, s * .59], dark); const tm = grain(); tm.side = T.DoubleSide; const tn = tent.done(tm); tn.position.set(3.1, 0, -2.6); tn.rotation.y = -.6; g.add(tn);
      b.add(Cy(.02, .02, 1.25, 6), [-.42, .55, 0], [0, 0, -.35], dark).add(Cy(.02, .02, 1.25, 6), [.42, .55, 0], [0, 0, .35], dark).add(Cy(.02, .02, 1.1, 6), [0, 1.08, 0], [0, 0, 1.571], dark).add(new T.SphereGeometry(.17, 14, 10, 0, 6.3, 1.1), [0, .62, 0], [0, 0, 0], [.03, .032, .035]).add(Cy(.006, .006, .3, 4), [0, .92, 0], [0, 0, 0], dark); g.add(b.done(mat));
      g.fires = [flame(1.0, 1.25, 1.3), flame(.75, 1.0, 5.1)]; g.fires.forEach((f, i) => { f.position.set(i * .1 - .05, .02, i * .06); g.add(f); }); g.light = new T.PointLight(0xff8a35, 14, 13, 1.3); g.light.position.set(.1, .85, .35); g.add(g.light); g.at = [-1.15, 0, -2.0]; }
    { // an inn: timber and plaster, warm glass, a sign over the door
      const finishes=new Map([[wood,'timber'],[dark,'timber']]);
      const g = G.inn = new T.Group(), b = block(finishes), pl = [.23, .195, .145], st = [.1, .105, .105], lit = block(), W = 5.4, D = 4.2, H = 2.7;
      finishes.set(st,'stone');
      b.add(B(W + .3, .7, D + .3), [0, .3, 0], [0, 0, 0], st, .004).add(B(W, H, D), [0, .6 + H / 2, 0], [0, 0, 0], pl).add(B(W + .5, 2.3, D + .5), [0, .6 + H + 1.15, 0], [0, 0, 0], pl);
      const beam = (x, y, z, w, h, d, r = 0) => b.add(B(w, h, d), [x, y, z], [0, 0, r], wood); for (const z of [D / 2 + .02, -D / 2 - .02]) { for (let i = 0; i < 6; i++) beam(-W / 2 + .1 + i * (W - .2) / 5, .6 + H / 2, z, .17, H, .1); } for (const z of [D / 2 + .27]) { for (let i = 0; i < 7; i++) beam(-W / 2 - .15 + i * (W + .3) / 6, .6 + H + 1.15, z, .16, 2.3, .1); beam(0, .6 + H + .06, z, W + .7, .26, .16); beam(0, .6 + H + 1.2, z, W + .5, .14, .1); beam(-W / 2 + .7, .6 + H + 1.75, z, 1.1, .13, .08, .75); beam(W / 2 - .7, .6 + H + 1.75, z, 1.1, .13, .08, -.75); }
      for (const x of [-W / 2 - .02, W / 2 + .02]) for (let i = 0; i < 4; i++) { b.add(B(.1, H, .16), [x, .6 + H / 2, -D / 2 + .1 + i * (D - .2) / 3], [0, 0, 0], wood); b.add(B(.1, 2.3, .16), [x + Math.sign(x) * .25, .6 + H + 1.15, -D / 2 + i * D / 3], [0, 0, 0], wood); }
      const rf=[.106,.065,.058],rise=2.4,half=D/2+.75,sl=Math.atan2(rise,half),len=Math.hypot(rise,half);
      finishes.set(rf,'shingle');
      // Each course follows one row of the slate painting. Mirror the
      // back slope so the painted lips face downhill on both eaves.
      for(const side of [1,-1])for(let i=0;i<9;i++){
        const u=(i+.5)/9,w=W+1.2-(i%2)*.06;
        for(const end of [-1,1]){
          const strip=B(w/2,.09,len/9+.1),uv=strip.attributes.uv;
          for(let j=0;j<uv.count;j++){
            const v=side>0?uv.getY(j):1-uv.getY(j);
            uv.setY(j,(5-i%6+v)/6);
          }
          b.add(strip,[end*w/4,.6+H+2.3+rise*(1-u)+.04,side*half*u],[side*(sl+.06),0,0],rf);
        }
      }
      for (const x of [-W / 2 - .2, W / 2 + .2]) { const q = new T.BufferGeometry(), y = .6 + H + 2.3; q.setAttribute('position', new T.Float32BufferAttribute([x, y, D / 2 + .25, x, y, -D / 2 - .25, x, y + rise * .97, 0, x, y, -D / 2 - .25, x, y, D / 2 + .25, x, y + rise * .97, 0], 3)); q.computeVertexNormals(); b.add(q, [0, 0, 0], [0, 0, 0], pl); }
      b.add(B(.75, 3.6, .75), [W / 2 - .7, .6 + H + 3.6, -.7], [0, 0, 0], st, .01).add(B(1.15, 2.0, .12), [.35, 1.55, D / 2 + .05], [0, 0, 0], dark).add(B(1.45, .16, .25), [.35, 2.62, D / 2 + .1], [0, 0, 0], wood); for (let i = 0; i < 3; i++) b.add(B(1.6 + i * .2, .2, .35), [.35, .5 - i * .2, D / 2 + .3 + i * .3], [0, 0, 0], st);
      const panes=[];
      const win = (x, y, z, w = .72, h = .85) => { panes.push([x,y,z+.025,w,h,0]); b.add(B(.05, h, .09), [x, y, z], [0, 0, 0], dark).add(B(w, .05, .09), [x, y, z], [0, 0, 0], dark).add(B(w + .16, .09, .14), [x, y - h / 2, z], [0, 0, 0], wood).add(B(w + .16, .09, .14), [x, y + h / 2, z], [0, 0, 0], wood); }; win(-1.75, 1.95, D / 2 + .06); win(1.9, 1.95, D / 2 + .06); for (const x of [-1.9, -.1, 1.75]) win(x, 4.4, D / 2 + .3, .66, .8);
      for(const z of [-1,.55])panes.push([-W/2-.085,1.95,z,.6,.75,-Math.PI/2]);
      g.add(rooms(panes));
      b.add(B(.1, .1, 1.3), [-.75, 3.35, D / 2 + .85], [0, 0, 0], dark).add(B(.09, .85, .95), [-.75, 2.8, D / 2 + 1.0], [0, 0, 0], [.16, .1, .045]).add(B(.11, .5, .55), [-.75, 2.8, D / 2 + 1.0], [0, 0, 0], [.5, .33, .1]); for (const [x, z, r] of [[-2.6, D / 2 + .75, .3], [-2.15, D / 2 + 1.05, .27], [2.7, D / 2 + .7, .32]]) b.add(Cy(r * .85, r * .85, .72, 12), [x, .36, z], [0, 0, 0], wood).add(Cy(r, r, .1, 12), [x, .2, z], [0, 0, 0], dark).add(Cy(r, r, .1, 12), [x, .52, z], [0, 0, 0], dark);
      // Flared iron lanterns with hooked handles, brass rims and six panes.
      // Merge with the existing masonry and lit glass batches.
      const iron=[.024,.018,.026], brass=[.42,.205,.048], red=[.21,.038,.022];
      finishes.set(brass,'brass');
      const lamp=(x,y,z,r)=>{
        const ring=(top,bot,h,dy,color)=>b.add(Cy(top*r,bot*r,h*r,6),[x,y+dy*r,z],[0,0,0],color);
        ring(1.08,.69,.32,-.83,iron);
        ring(1.12,1.12,.1,-.7,brass);
        ring(.29,1.37,.64,.98,iron);
        ring(1.36,1.36,.095,.68,brass);
        ring(.25,.33,.26,1.38,brass);
        b.add(new T.TorusGeometry(.27*r,.065*r,5,12),[x,y+1.75*r,z],[0,0,0],iron);
        for(let k=0;k<6;k++){
          const a=Math.PI*k/3;
          b.add(Cy(.093*r,.12*r,1.44*r,6),[x+Math.sin(a)*r,y,z+Math.cos(a)*r],[0,0,0],iron);
        }
        lit.add(Cy(.94*r,.88*r,1.38*r,6),[x,y,z],[0,0,0],[.89,.64,.36]);
      };
      const postZ=D/2+2;
      beam(3,1.21,postZ,.155,2.65,.155);
      beam(2.68,2.39,postZ,.98,.13,.14);
      beam(2.82,2.19,postZ,.08,.54,.09,.79);
      for(const y of [.24,1.84,2.29,2.49])b.add(B(.19,.055,.19),[3,y,postZ],[0,0,0],iron);
      b.add(Cy(.015,.17,.26,4),[3,2.68,postZ],[0,.785,0],brass);
      lamp(2.39,2,postZ,.173);
      beam(1.15,2.57,D/2+.18,.09,.09,.52);
      lamp(1.15,2.32,D/2+.33,.11);
      // Deep sills, diamond leadwork, shutters and the innkeeper's herb boxes.
      for(const x of [1.9,-1.75]){
        const z=D/2+.14;
        for(const side of [-1,1]){
          beam(x+side*.39,1.96,z,.065,.96,.12);
          for(let j=0;j<3;j++)b.add(B(.074,.83,.07),[x+side*(.485+j*.08),1.94,z-.04],[0,0,0],red);
          for(const y of [1.67,2.19])b.add(B(.22,.048,.065),[x+side*.563,y,z],[0,0,0],iron);
          beam(x+side*.34,2.77,z+.04,.11,.99,.12,side*.87);
          for(const h of [-1,1])beam(x+.18*side,1.95+.21*h,z-.01,.022,.54,.036,side*h*.71);
        }
        b.add(B(1.14,.16,.29),[x,1.4,z+.06],[0,0,0],red);
        beam(x,1.49,z+.07,1.21,.055,.32);
        for(let j=0;j<16;j++){
          const a=2.4*j,px=x+.48*Math.cos(a),py=1.52+.051*Math.sin(3*a);
          b.add(new T.OctahedronGeometry(.1).scale(.65,1.43,.72),[px,py,z+.15],[.3,a,Math.sin(a)],j%2?[.064,.14,.025]:[.025,.085,.049]);
          if(j%3===0)b.add(new T.IcosahedronGeometry(.057),[px,py+.066,z+.22],[0,0,a],j%2?[.81,.23,.03]:[.5,.055,.048]);
        }
      }
      for(let i=0;i<12;i++)beam(-2.62+i*.477,3.12,D/2+.17,.13,.36,.47);
      const painted=globalThis.WI.fieldPaint?.props(grain())??mat;
      g.add(b.done(painted)); const gl = new T.Mesh(lit.geo(), new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(2.5, 1.12, .34) })); gl.frustumCulled = false; g.add(gl); g.light = new T.PointLight(0xff9a45, 22, 15, 1.25); g.light.position.set(.9, 2.3, D / 2 + 1.6); g.add(g.light); g.fires = []; g.smoke = [W / 2 - .7, 8.4, -.7]; g.at = [-2.3, 0, -8.2]; g.turn = .38; }
    { // where you fell
      const g = G.grave = new T.Group(), b = block(); b.add(new T.CapsuleGeometry(.24, .75, 4, 10), [0, .16, 0], [0, .5, 1.571], [.09, .075, .06], .03).add(B(.07, 1.15, .07), [.2, .55, -.55], [.1, 0, .06], wood).add(B(.6, .07, .07), [.2, .82, -.55], [0, .1, .06], wood).add(B(.05, .95, .11), [-.4, .42, -.3], [.12, 0, -.22], [.3, .33, .35]).add(new T.IcosahedronGeometry(.27, 1), [.55, .2, .3], [0, 0, 0], [.13, .085, .04], .1); g.add(b.done(mat)); g.fires = []; g.light = new T.PointLight(0x6fd8c8, 3.5, 5, 1.5); g.light.position.set(0, .8, .2); g.add(g.light); g.at = [1.25, 0, -2.4]; }
    { // something worth staying for
      const g = G.find = new T.Group(), b = block(); b.add(bevel(.95, .42, .6), [0, .21, 0], [0, 0, 0], [.13, .08, .035]).add(Cy(.3, .3, .95, 14, 1).rotateZ(1.571).scale(1, .75, 1), [0, .43, 0], [0, 0, 0], [.13, .08, .035]); for (const x of [-.36, 0, .36]) b.add(Cy(.315, .315, .08, 14).rotateZ(1.571).scale(1, .76, 1), [x, .43, 0], [0, 0, 0], [.32, .24, .1]).add(B(.08, .43, .63), [x, .21, 0], [0, 0, 0], [.32, .24, .1]); b.add(B(.16, .18, .06), [0, .42, .31], [0, 0, 0], [.6, .42, .12]); g.add(b.done(mat)); g.fires = []; g.light = new T.PointLight(0xffc861, 4, 4, 1.5); g.light.position.set(0, .9, .6); g.add(g.light); g.at = [1.3, 0, -1.6]; g.turn = -.5; }
    for (const k in G) { G[k].visible = false; scene.add(G[k]); } let tm = 0, on = null, smoke = 0;
    return { sites: G, get kind() { return on; }, show(kind, z) { on = kind && G[kind] ? kind : null; for (const k in G) G[k].visible = k === on; if (on) { const g = G[on]; g.position.set(g.at[0], 0, z + g.at[2]); g.rotation.y = g.turn || 0; g.updateMatrixWorld(true); } },
      puff(FX, dt) { const g = on && G[on]; if (!g) return; smoke += dt; if (g.smoke && smoke > .22) { smoke = 0; const p = new T.Vector3(...g.smoke).applyMatrix4(g.matrixWorld); FX.add(p.x, p.y, p.z, .25, .55, 0, { l: 4, c: [.09, .1, .105], s: .8, a: .3, gr: 2.4, w: .2 }); } if (on === 'camp' && smoke > .12) { smoke = 0; const p = g.position; FX.add(p.x + rr(-.2, .2), .5, p.z + rr(-.15, .15), rr(-.15, .15), rr(.7, 1.5), rr(-.1, .1), { l: rr(.7, 1.8), c: [1, .42, .08], s: rr(.012, .03), glow: 3, w: 1.2 }); } if (on === 'find' && smoke > .35) { smoke = 0; const p = g.position; FX.add(p.x + rr(-.5, .5), rr(.2, .7), p.z + rr(-.3, .3), 0, .25, 0, { l: 1.4, c: [1, .75, .25], s: .025, glow: 2.4 }); } },
      update(dt, cam) { tm += dt; heat.value = .92 + .1 * Math.sin(tm * 9.1) + .07 * Math.sin(tm * 17.3 + 1) + .05 * Math.sin(tm * 5.3); const g = on && G[on]; if (!g) return; if (on === 'camp') g.light.intensity = 14 * heat.value; for (const f of g.fires) f.rotation.y = Math.atan2(cam.position.x - g.position.x, cam.position.z - g.position.z); } };
  }

  // ---- particles: one buffer for sparks, dust, smoke, blood and embers
  function particles(scene, max = 520) {
    const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), siz = new Float32Array(max), P = Array.from({ length: max }, () => ({ l: 0 }));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('c', new T.BufferAttribute(col, 4)); g.setAttribute('s', new T.BufferAttribute(siz, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec4 c;attribute float s;uniform float h;varying vec4 v;void main(){v=c;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(s*h/-p.z,h*.5);gl_Position=projectionMatrix*p;}',
      // alpha below zero marks a glowing particle: it adds light and hides nothing
      fragmentShader: 'varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,d);if(v.a<0.)gl_FragColor=vec4(v.rgb*a*a*-v.a,0.);else gl_FragColor=vec4(v.rgb*a*v.a,a*v.a);}' });
    const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 8; scene.add(o); let n = 0;
    return { m,
      add(x, y, z, vx, vy, vz, o) { const p = P[n = (n + 1) % max]; Object.assign(p, { x, y, z, vx, vy, vz, l: o.l, L: o.l, c: o.c, s: o.s, g: o.g || 0, dr: o.dr || 0, glow: o.glow || 0, a: o.a || 1, gr: o.gr || 0, w: o.w || 0 }); },
      update(dt) { for (let i = 0; i < max; i++) { const p = P[i]; if (p.l <= 0) { siz[i] = 0; continue; }
        p.l -= dt; p.vy -= p.g * dt; const k = Math.exp(-p.dr * dt); p.vx *= k; p.vy *= k; p.vz *= k;
        if (p.w) { p.vx += Math.sin(p.l * 3 + i) * p.w * dt; p.vy += Math.cos(p.l * 2.3 + i) * p.w * dt; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .02 && p.g > 0) { p.y = .02; p.vy *= -.35; p.vx *= .6; p.vz *= .6; }
        const u = Math.max(0, p.l / p.L), f = Math.min(1, u * 2.2) * Math.min(1, (1 - u) * 9 + .15); pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        col[i * 4] = p.c[0]; col[i * 4 + 1] = p.c[1]; col[i * 4 + 2] = p.c[2]; col[i * 4 + 3] = p.glow ? -p.glow * f : p.a * f; siz[i] = p.s * (1 + p.gr * (1 - u)); }
        for (const k of ['position', 'c', 's']) g.attributes[k].needsUpdate = true; } };
  }

  // ---- final image: bloom, moonlight shafts, watercolor washes and paper grain
  function finish(renderer) {
    const o = { type: T.HalfFloatType, depthBuffer: false }, main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    const a = new T.WebGLRenderTarget(4, 4, o), b = new T.WebGLRenderTarget(4, 4, o), c = new T.WebGLRenderTarget(4, 4, o), d = new T.WebGLRenderTarget(4, 4, o), rays = new T.WebGLRenderTarget(4, 4, o);
    const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new T.Mesh(new T.PlaneGeometry(2, 2)); q.frustumCulled = false; const sc = new T.Scene(); sc.add(q);
    const M = (fs, un) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;' + fs, uniforms: un, depthTest: false, depthWrite: false });
    const bright = M('uniform sampler2D s;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int x=-1;x<2;x+=2)for(int y=-1;y<2;y+=2)c+=clamp(texture2D(s,u+vec2(x,y)*p).rgb,vec3(0.),vec3(9.));c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.82,1.65,l),1.);}', { s: { value: null }, p: { value: new T.Vector2() } });
    const blur = M('uniform sampler2D s;uniform vec2 p;void main(){vec3 c=texture2D(s,u).rgb*.227;c+=(texture2D(s,u+p*1.385).rgb+texture2D(s,u-p*1.385).rgb)*.316;c+=(texture2D(s,u+p*3.231).rgb+texture2D(s,u-p*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { s: { value: null }, p: { value: new T.Vector2() } });
    const ray = M(`uniform sampler2D s;uniform vec2 m;uniform float k;${NOISE}void main(){vec2 d=(m-u)/22.;vec2 p=u+d*h21(u*517.);float w=1.;vec3 c=vec3(0.);for(int i=0;i<22;i++){vec3 t=texture2D(s,p).rgb;float r=distance(p,m);c+=min(t,vec3(1.6))*smoothstep(.12,.55,t.g)*w*exp(-r*2.6);p+=d;w*=.955;}gl_FragColor=vec4(c/22.*k,1.);}`, { s: { value: null }, m: { value: new T.Vector2() }, k: { value: 1 }, uN: noiseTex });
    const U = { uN: noiseTex, day: { value: 0 }, s: { value: null }, b1: { value: null }, b2: { value: null }, r: { value: null }, t: { value: 0 }, hurt: { value: 0 }, grey: { value: 0 }, dark: { value: 0 }, flash: { value: new T.Vector3() }, zoom: { value: 0 }, ab: { value: 0 }, c: { value: new T.Vector2(.5, .5) }, as: { value: 1 }, px: { value: new T.Vector2() } };
    // Short-radius ink in combat, with a cheaper contact kernel than the portrait.
    const contacts=Ink.setup(main), impact=Ink.accent();
    Object.assign(U,impact.uniforms);
    Object.assign(U,contacts.u);
    U.skyRay={value:new T.Matrix4()};
    U.airScale={value:1};
    U.clarity={value:0};
    U.focusDistance={value:0};
    U.travelBlur={value:0};
    U.inkWeight.value=.53;
    U.occlusion.value=.45;
    const comp = M(`${Ink.relief(1)}${Ink.strike}
      uniform float focusDistance,travelBlur,airScale,clarity;uniform mat4 skyRay;uniform sampler2D s,b1,b2,r;uniform float t,hurt,grey,dark,zoom,ab,as,day;uniform vec3 flash;uniform vec2 c,px;${NOISE}
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){
        // Keep the paper still as the camera moves. The coarse wash and fine
        // tooth share the landscape noise atlas, including its gradient channels.
        vec2 paper=vec2(u.x*as,u.y)*1.6;
        vec4 fiber=texture2D(uN,paper);
        float wash=texture2D(uN,paper*.43+fiber.ba*.013).r-.48;
        float tooth=h21(gl_FragCoord.xy)-.5;
        float metres=distanceAt(u);
        float depth=metres*airScale*(1.-.38*clarity);
        float farPlane=smoothstep(10.,24.,depth);
        vec2 brush=px*clamp(.0016/px.y,1.,2.6);
        vec2 uv=u+(fiber.ba-.5)*brush*(.13+.46*farPlane);
        vec2 v=uv-c;
        vec3 x;
        float pool=0.;
        if(zoom>.003){x=vec3(0.);float z=zoom*smoothstep(.06,.45,length(v));for(int i=0;i<12;i++){x+=texture2D(s,c+v*(1.-z*float(i)/11.)).rgb;}x/=12.;}
        else{
          // Diffuse paint into the paper and collect pigment along the
          // darker bank of each edge. Limit bleed from emissive surfaces.
          x=texture2D(s,uv).rgb;
          vec2 a=brush*vec2(1.,fiber.g-.5), b=vec2(-a.y,a.x);
          // Reuse the four paint taps for portraits and automatic travel.
          if(focusDistance>0.){
            float radius=1.+2.8*smoothstep(focusDistance+1.,focusDistance+7.,metres);
            a*=radius;b*=radius;
          }else if(travelBlur>0.){
            vec2 streak=(uv-.5)*travelBlur*smoothstep(.24,.51,abs(uv.x-.5));
            a+=streak;b+=streak*.48;
          }
          vec3 q=(texture2D(s,uv+a).rgb+texture2D(s,uv-a).rgb+
                  texture2D(s,uv+b).rgb+texture2D(s,uv-b).rgb)*.25;
          vec3 delta=(q-x)/(x+.06);
          pool=smoothstep(.08,1.,dot(delta,vec3(.25,.6,.15)));
          x+=clamp(delta,-1.,.85)*(x+.06)*(.21+.24*farPlane);
        }
        if(ab>.0004){float e=ab*smoothstep(.1,.45,length(v));x.r=mix(x.r,texture2D(s,u+v*e).r,step(1e-5,e));x.b=mix(x.b,texture2D(s,u-v*e).b,step(1e-5,e));}
        x=max(x,vec3(0.));x+=texture2D(b1,u).rgb*.55+texture2D(b2,u).rgb*.6+texture2D(r,u).rgb*vec3(.72,.95,.92);
        x+=flash;x*=1.-dark*.72;
        float l=dot(x,vec3(.25,.6,.15));x=mix(x,vec3(l)*vec3(.86,1.,1.06),grey);
        x=relief(aces(x*1.1),uv);
        // Glaze in layers by view depth. Ink stays dark on the figures,
        // the middle distance goes turquoise, then dissolves into the sky.
        vec3 base=mix(vec3(.57,.76,.96),vec3(1.,.955,.84),day);
        vec3 shade=mix(vec3(.029,.034,.125),vec3(.098,.076,.195),day);
        x=sqrt(max(x,vec3(0.)));
        float value=dot(x,vec3(.25,.6,.15));
        x=mix(vec3(value),x,1.14-.26*farPlane);
        x=shade*(1.-value)+x*mix(vec3(.87,.98,1.08),vec3(1.04,1.,.94),day);
        float air=smoothstep(10.,32.,depth);
        vec3 mist=mix(vec3(.105,.32,.54),vec3(.24,.69,.68),day);
        vec3 sky=mix(vec3(.42,.56,.85),vec3(.89,.60,.58),day);
        float back=smoothstep(12.,44.,depth);
        vec3 tint=mix(mist,sky,back);
        x=mix(x,tint,(.52-.36*clarity)*air*(1.-.65*value));
        // Project parallel shafts into the haze. Modulate their widths
        // with the same drifting noise as the canopy.
        vec3 rayDir=normalize((skyRay*vec4(u*2.-1.,1.,1.)).xyz);
        float shaft=dot(rayDir,vec3(.91,-.48,.27));
        float beam=fbm(vec2(shaft*3.8,t*.024))+ .31*fbm(vec2(shaft*22.,t*.04));
        float veil=smoothstep(.48,.94,beam)*smoothstep(9.,21.,depth);
        float water=.026+.022*day+farPlane*.045+wash*.14+(fiber.r-.48)*.095;
        x=mix(x,base,clamp(water,0.,.35));
        x+=base*veil*(1.-.76*clarity)*(.16+.09*day)*(.45+u.y)*(1.-x*.8);
        x*=1.-pool*.115;
        x+=tooth*.022+(fiber.b-fiber.a)*.018;
        vec2 q=(u-.5)*vec2(min(as,1.)*.35+.75,1.);
        x*=1.-smoothstep(.12,.62,dot(q,q))*.16;
        x=clamp(x,0.,1.);
        x=x*x;
        float ed=smoothstep(.1,.42,dot(u-.5,u-.5)+.06*fbm(u*5.+t*.3));
        x=mix(x,vec3(.42,.015,.02)*(.35+l),ed*hurt);
        x=strike(x,u,as);
        x=pow(x,vec3(1./2.2));gl_FragColor=vec4(x,1.);}`, U);
    // Depth ink and alpha-tested leaves introduce edges after MSAA. Resolve
    // the finished painting along the tangent of high-contrast contours.
    const painting=new T.WebGLRenderTarget(4,4,{depthBuffer:false});
    const resolveEdges=M(`
      uniform sampler2D page;
      uniform vec2 px;
      float lum(vec3 c){return dot(c,vec3(.25,.62,.13));}
      void main(){
        vec3 center=texture2D(page,u).rgb;
        float y=lum(center);
        float nw=lum(texture2D(page,u+px*vec2(-1.,1.)).rgb);
        float ne=lum(texture2D(page,u+px).rgb);
        float sw=lum(texture2D(page,u-px).rgb);
        float se=lum(texture2D(page,u+px*vec2(1.,-1.)).rgb);
        float lo=min(y,min(min(nw,ne),min(sw,se)));
        float hi=max(y,max(max(nw,ne),max(sw,se)));
        vec2 dir=vec2(sw+se-nw-ne,nw+sw-ne-se);
        dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.055),-6.,6.)*px;
        vec3 shortLine=.5*(texture2D(page,u-dir/6.).rgb+texture2D(page,u+dir/6.).rgb);
        vec3 longLine=.5*shortLine+.25*(texture2D(page,u-dir*.5).rgb+texture2D(page,u+dir*.5).rgb);
        float l=lum(longLine);
        vec3 edge=l<lo||l>hi?shortLine:longLine;
        gl_FragColor=vec4(mix(center,edge,.79*smoothstep(.055,.19,hi-lo)),1.);
      }`,{page:{value:painting.texture},px:U.px});
    const pass = (m, to) => { q.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); };
    const mv = new T.Vector3();
    return { U, main, impact,
      size(w, h) {
        // The final edge resolve still runs. Avoid a second, 4x multisample
        // HDR/depth buffer at desktop sizes in Auto mode.
        const samples=w*h>2000000&&!globalThis.WI?.stage?.resolution?0:4;
        if(main.samples!==samples){main.dispose();main.samples=samples;}
        main.setSize(w, h); painting.setSize(w,h); const s = (t, k) => t.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)); s(a, 4); s(b, 4); s(c, 12); s(d, 12); s(rays, 4); U.as.value = w / h; U.px.value.set(1 / w, 1 / h); },
      render(scene, camera, focusDistance=0, travelBlur=0) {
        U.focusDistance.value=focusDistance;
        U.travelBlur.value=travelBlur;
        U.clarity.value=scene.userData.cavern?1.31:scene.userData.elmwood||0;
        U.airScale.value=scene.userData.vessel ? .44 : camera.userData.airScale || 1;
        U.skyRay.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
        contacts.update(camera,Math.max(1.18,Math.min(2.55,main.height/510)));
        renderer.setRenderTarget(main); renderer.render(scene, camera);
        bright.uniforms.s.value = main.texture; bright.uniforms.p.value.set(1 / main.width, 1 / main.height); pass(bright, a);
        const bl = (src, dst, x, y) => { blur.uniforms.s.value = src.texture; blur.uniforms.p.value.set(x / src.width, y / src.height); pass(blur, dst); };
        bl(a, b, 1, 0); bl(b, a, 0, 1); bl(a, c, 1, 0); bl(c, d, 0, 1); bl(d, c, 1.6, 0); bl(c, d, 0, 1.6);
        mv.copy(MOON).multiplyScalar(60).add(camera.position).project(camera);
        const vis = mv.z < 1 ? Math.max(0, 1 - Math.max(0, Math.hypot(mv.x, mv.y) - .7) * 1.1) : 0;
        ray.uniforms.s.value = main.texture; ray.uniforms.m.value.set(mv.x * .5 + .5, mv.y * .5 + .5); ray.uniforms.k.value = scene.userData.cavern?0:vis * (.16+.08*U.day.value) * (1-.36*U.clarity.value); pass(ray, rays);
        U.s.value = main.texture; U.b1.value = a.texture; U.b2.value = d.texture; U.r.value = rays.texture; pass(comp, painting); pass(resolveEdges,null);
      } };
  }
  window.Land = { bevel, build, particles, finish, NOISE, noiseTex, MOON, hills, LOOKS }; window.World = window.World || window.Land;
})();
