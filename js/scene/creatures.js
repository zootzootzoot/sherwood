// Creatures you meet on the road, sculpted from smooth tubes at load time: no model files. Every one faces the traveller.
(function () {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  const shade = (c, k) => c.map(v => v * k), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  // ---- a body part: skin over a line of rings [x, y, z, width, height]
  class Clay {
    constructor() { this.p = []; this.n = []; this.c = []; this.e = []; this.metals=[]; }
    push(g, col, glow, rot, pos) { g = g.index ? g.toNonIndexed() : g; const m = new T.Matrix4().compose(V(...(pos || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(rot || [0, 0, 0]))), V(1, 1, 1)), a = g.attributes.position, b = g.attributes.normal, v = V(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(b, i).transformDirection(m); this.n.push(v.x, v.y, v.z); this.c.push(...col); this.e.push(glow || 0); } return this; }
    tube(rings, col, belly, seg = 16, lump = 0) { // smooth between rings, closed at both ends
      const curve = new T.CatmullRomCurve3(rings.map(r => V(r[0], r[1], r[2])), false, 'centripetal'), N = (rings.length - 1) * 5, R = [], at = u => { const x = u * (rings.length - 1), i = Math.min(rings.length - 2, Math.floor(x)), f = x - i, k = f * f * (3 - 2 * f), a = rings[i], b = rings[i + 1]; return [a[3] + (b[3] - a[3]) * k, (a[4] == null ? a[3] : a[4]) + ((b[4] == null ? b[3] : b[4]) - (a[4] == null ? a[3] : a[4])) * k]; };
      for (let i = 0; i <= N; i++) { const u = i / N, w = u * (rings.length - 1), k = Math.min(1, w), pt = curve.getPoint(u), d = curve.getTangent(u), side = Math.abs(d.y) > .96 ? V(1, 0, 0) : V(0, 1, 0).cross(d).normalize(), up = d.clone().cross(side).normalize(), [rw, rh] = at(u); const end = 1; void k; R.push(Array.from({ length: seg }, (_, j) => { const a = j / seg * 6.2832, l = 1 + lump * Math.sin(a * 3 + i * 1.9) * Math.sin(i * 1.3), c = Math.cos(a) * rw * l * end, s = Math.sin(a) * rh * l * end; return { v: pt.clone().addScaledVector(side, c).addScaledVector(up, s), s: Math.sin(a) }; })); R[i].o = pt; }
      const nrm = (i, j) => { const a = R[Math.max(0, i - 1)][j].v, b = R[Math.min(N, i + 1)][j].v, c = R[i][(j + seg - 1) % seg].v, d = R[i][(j + 1) % seg].v, n = d.clone().sub(c).cross(b.clone().sub(a)); const out = R[i][j].v.clone().sub(R[i].o); if (n.dot(out) < 0) n.negate(); return n.lengthSq() > 1e-12 ? n.normalize() : out.normalize(); };
      const put = (i, j) => { j %= seg; const q = R[i][j], n = nrm(i, j); this.p.push(q.v.x, q.v.y, q.v.z); this.n.push(n.x, n.y, n.z); const k = belly ? Math.max(0, Math.min(1, -q.s * 1.3 + .1)) : 0, t = 1 + .28 * q.s; this.c.push(...shade(belly ? mix(col, belly, k) : col, t)); this.e.push(0); };
      for (let i = 0; i < N; i++) for (let j = 0; j < seg; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]]) put(i + a, j + b);
      return this; }
    ball(p, r, col, glow) { const g = new T.SphereGeometry(1, 14, 10); g.scale(...(Array.isArray(r) ? r : [r, r, r])); return this.push(g, col, glow, null, p); }
    spike(a, b, r, col) { const d = V(...b).sub(V(...a)), l = d.length(), g = new T.ConeGeometry(r, l, 8).translate(0, l / 2, 0); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return this.push(g, col, 0, null, a); }
    box(s, p, rot, col, glow) { return this.push(new T.BoxGeometry(...s), col, glow, rot, p); }
    // Bake a material mask into the same draw as the fur. Vertex heights
    // are measured again after posing, so the fog follows a lifting paw.
    metal(build){
      const first=this.e.length;
      build(this);
      this.metals.push([first,this.e.length]);
      return this;
    }
    // Store a common rest projection so stripes meet at the shoulders
    // and hips, then stay pinned to each moving limb.
    coat(g,at){
      const coords=new Float32Array(this.e.length*2);
      for(let i=0;i<this.e.length;i++){
        const x=this.p[i*3]+at[0];
        coords[2*i]=this.p[i*3+2]+at[2]+.45*x;
        coords[2*i+1]=this.p[i*3+1]+at[1]+.12*x;
      }
      g.setAttribute('coatRest',new T.BufferAttribute(coords,2));
    }
    surface(g,at,plan) {
      const data=new Uint8Array(this.e.length*2);
      for(let i=0;i<this.e.length;i++){
        const y=this.p[3*i+1]+at[1],x=this.p[3*i]+at[0],z=this.p[3*i+2]+at[2];
        const under=plan.gait==='quad'?Math.max(0,1-Math.abs(z)*1.5)*Math.max(0,1-Math.abs(x)*3)*
          T.MathUtils.smoothstep(y,.08,.44)*(1-T.MathUtils.smoothstep(y,.44,.62)):0;
        // Estimate shelter under down-facing surfaces near the centre of
        // the rest pose. Keep the result attached to the moving part.
        const inner=Math.max(0,1-Math.abs(x)/(plan.h*.32));
        const shade=inner*Math.max(0,-this.n[3*i+1])*T.MathUtils.smoothstep(y,0,plan.h*.3);
        data[i*2+1]=Math.round(255*(1-.42*under-.21*shade));
      }
      for(const [first,end] of this.metals)
        for(let i=first;i<end;i++)data[i*2]=255;
      g.setAttribute('surface',new T.BufferAttribute(data,2,true));
    }
    mesh(mat,at,plan) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('glow', new T.Float32BufferAttribute(this.e, 1)); this.surface(g,at,plan); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }
  }
  const skin = (o = {}) => { // fur, hide, scale or stone, with a cool rim so shapes read at night
    const u = { uF: { value: V(0, 0, 0) }, uD: { value: 0 }, uT: { value: 0 }, floorY:{value:0} }, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: o.rough || .82, metalness: 0, side: T.DoubleSide, transparent: !!o.ghost, opacity: o.ghost || 1, depthWrite: true });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u, { uN: World.noiseTex }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow;attribute vec2 surface;varying vec3 coatData;uniform float floorY;varying float vG;varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=glow;vO=position;coatData=vec3(surface,(modelMatrix*vec4(position,1.)).y-floorY);');
      const [fx, fy] = o.grain || [9, 2.4];
      s.fragmentShader='varying vec3 coatData;\n'+s.fragmentShader
        .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
          metalnessFactor=.84*coatData.x;`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.28,coatData.x);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG;varying vec3 vO;uniform vec3 uF;uniform float uD,uT;' + World.NOISE)
        .replace('#include <color_fragment>', `#include <color_fragment>\nif(uD>.001){float dz=fbm(vO.xy*3.+vO.zx*2.);if(dz<uD*1.1-.05)discard;}vec2 fu=vec2(vO.x*${fx.toFixed(1)}+vO.y*${(fx * .8).toFixed(1)},vO.z*${fy.toFixed(1)}+vO.y*${fy.toFixed(1)});float g0=fbm(fu),g1=fbm(vO.zy*1.3+vO.x);diffuseColor.rgb*=mix(.3+.95*g0+.5*g1,1.,coatData.x)*coatData.y;`)
        .replace('#include <normal_fragment_maps>', `vec2 gn=nn(fu);normal=normalize(normal+(1.-coatData.x)*vec3(gn.x,gn.y,0.)*${(o.bump || .5).toFixed(2)});`)
        .replace('#include <opaque_fragment>', `float fr=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),3.);vec3 wn=inverseTransformDirection(normal,viewMatrix);vec3 key=normalize(vec3(-.48,.65,.62));
          #if NUM_DIR_LIGHTS > 0
            key=normalize(mix(key,directionalLights[0].direction,.42));
          #endif
          float face=dot(normal,key);
          float cut=.35*smoothstep(-.27,-.17,face)+.65*smoothstep(.24,.32,face);
          outgoingLight=mix(outgoingLight,diffuseColor.rgb*mix(vec3(.15,.09,.31),vec3(1.45,1.13,.86),cut),mix(.59,.12,coatData.x));
          outgoingLight+=vec3(.25,.48,.69)*fr*(.1+.6*clamp(wn.y*.7+.4,0.,1.))+uF*(.2+fr);outgoingLight+=diffuseColor.rgb*vG*2.5;
          #if defined(USE_FOG) && defined(FOG_EXP2)
            float mist=(1.-smoothstep(.01,.54,coatData.z))*smoothstep(.004,.038,fogDensity);
            outgoingLight=mix(outgoingLight,fogColor,.32*mist);
          #endif
          ${o.ghost ? 'outgoingLight+=vec3(.18,.62,.55)*(.25+fr*1.6);diffuseColor.a=clamp(.32+fr,0.,.9);' : ''}\n#include <opaque_fragment>`); };
    m.customProgramCacheKey=()=>JSON.stringify(o);
    m.userData = u; return m; };

  // ---- plans: each returns {parts:{name:[clay, pivot]}, size, gait}
  const EYE = [1, .62, .12], BONE = [.55, .5, .38], DARK = [.02, .017, .015];
  const quad = (c, o) => { // four legs, facing +z
    const { L = 1.05, r = .24, h = .62, lr = .075, neck = .24, hr = .155, snout = .26, ear = .12, tail = .7, hump = 0, belly = mix(c, [.3, .26, .2], .45) } = o, P = {}, d = shade(c, .62), y = h + r * .6;
    const b = new Clay().tube([[0, y + .02, -L * .56, .03], [0, y + .03, -L * .47, r * .72, r * .8], [0, y - .01, -L * .15, r * .84, r * .92], [0, y + .02 + hump, L * .2, r * (1 + hump), r * (1.16 + hump)], [0, y + .06 + hump * .6, L * .42, r * .86, r * .98], [0, y + neck, L * .62, r * .58, r * .66], [0, y + neck + .07, L * .74, hr * .95]], c, belly, 20);
    if (o.mane) for (let i = 0; i < 26; i++) { const u = i / 26, z = L * (.62 - u * (o.mane === 'back' ? 1.05 : .55)), a = (i % 5 - 2) * .34, yy = y + r * (1.0 - Math.abs(a) * .35) + (u < .3 ? neck * (1 - u * 2.4) : 0) + hump * .8; b.spike([Math.sin(a) * r * .7, yy - .05, z], [Math.sin(a) * r * 1.15, yy + (o.spike || .15), z - .13], .035, o.maneCol || d); }
    P.body = [b, [0, 0, 0]];
    const hy = y + neck + .08, hz = L * .78;
    if(o.head) {
      P.head=[o.head,[0,hy,hz]];
      P.jaw=[o.jaw,[0,hy,hz]];
    } else {
      const H=new Clay(), s=snout; H.tube([[0, .02, -.14, hr * .7], [0, .03, 0, hr, hr * .95], [0, .0, hr * .8, hr * .82, hr * .72], [0, -.035, hr * .8 + s * .55, hr * .46, hr * .42], [0, -.04, hr * .8 + s, hr * .38, hr * .32], [0, -.04, hr * .8 + s * 1.12, .01]], c, belly, 16);
      H.ball([0, -.01, hr * .8 + s * 1.05], [hr * .22, hr * .17, hr * .16], DARK); for (const k of [1, -1]) { H.ball([k * hr * .56, hr * .3, hr * .78], hr * .15, EYE, .13).ball([k * hr * .56, hr * .3, hr * .72], hr * .22, DARK); if (ear) { if (o.round) H.ball([k * hr * .7, hr * .9, -.03], [ear * .55, ear * .55, .03], d); else H.spike([k * hr * .52, hr * .62, -.03], [k * hr * .85, hr * .7 + ear * 1.5, -.05], ear * .5, d); }
        if (o.tusk) H.tube([[k * hr * .42, -.1, hr * .8 + s * .55, .032], [k * hr * .85, -.09, hr * .8 + s * .82, .026], [k * hr * .95, .06, hr * .8 + s * .95, .006]], BONE, null, 8); if (o.horn) H.tube([[k * hr * .5, hr * .7, 0, .045], [k * hr * 1.3, hr * 1.1, .02, .036], [k * hr * 1.5, hr * 2, .15, .006]], BONE, null, 8); }
      P.head = [H, [0, hy, hz]]; const J = new Clay().tube([[0, -hr * .5, hr * .3, hr * .5, hr * .22], [0, -hr * .62, hr * .8 + s * .5, hr * .34, hr * .15], [0, -hr * .6, hr * .8 + s * .92, .02]], shade(c, .75), null, 12); for (const k of [1, -1]) J.spike([k * hr * .22, -hr * .55, hr * .8 + s * .8], [k * hr * .24, -hr * .22, hr * .8 + s * .84], .013, BONE); P.jaw = [J, [0, hy, hz]];
    }
    for (const [n, k, z] of [['l0', 1, L * .3], ['l1', -1, L * .3], ['l2', 1, -L * .36], ['l3', -1, -L * .36]]) { const F = z > 0, q = new Clay().tube([[0, .06, 0, lr * (F ? 1.6 : 2.1), lr * (F ? 1.9 : 2.7)], [k * .015, -h * .34, F ? -.02 : .07, lr * 1.15, lr * 1.3], [k * .01, -h * .62, F ? .01 : -.1, lr * .72], [0, -h * .9, F ? .0 : -.03, lr * .66], [0, -h + .035, .06, lr * .95, lr * .6], [0, -h + .03, .14, lr * .5, lr * .35]], shade(c, .9), null, 12); for (const t of [-1, 0, 1]) q.spike([t * lr * .5, -h + .03, .13], [t * lr * .6, -h + .005, .2], .012, BONE); P[n] = [q, [k * r * .62, h, z]]; }
    if (tail) P.tail = [new Clay().tube(o.bush ? [[0, 0, 0, .05], [0, -.05, -tail * .3, .1], [0, -.2, -tail * .65, .1], [0, -.36, -tail, .01]] : [[0, 0, 0, .05], [0, -.1, -tail * .3, .035], [0, -.22, -tail * .7, .03], [0, -.12, -tail, .02]], d, null, 10), [0, y + .05, -L * .52]];
    return { parts: P, h: hy + .2, gait: 'quad' }; };
  function wolf(coat) {
    const fur=mix(coat,[.088,.117,.165],.66), charcoal=shade(fur,.28);
    const silver=mix(fur,[.59,.52,.43],.75), pale=shade(silver,1.42);
    const H=new Clay(), J=new Clay();
    const q=quad(fur,{bush:1,hr:.19,neck:.125,head:H,jaw:J,belly:silver,lr:.083,h:.565,hump:.066});
    const p=q.parts, body=p.body[0];
    // Broad skull, dark mask, pale muzzle. Leave the jaw free for the snap.
    H.tube([[0,.01,-.19,.105],[0,.02,-.036,.21,.194],[0,.017,.103,.182,.154],
      [0,-.02,.206,.117,.094],[0,-.025,.326,.088,.069],[0,-.019,.372,.01]],fur,silver);
    H.ball([0,.002,.341],[.077,.054,.047],DARK);
    J.tube([[0,-.082,.017,.124,.056],[0,-.122,.174,.086,.048],
      [0,-.119,.288,.065,.037],[0,-.11,.329,.024,.02]],silver,pale,10);
    for(const k of [-1,1]){
      H.spike([k*.112,.12,-.042],[k*.224,.337,-.16],.104,charcoal)
       .spike([k*.125,.147,.005],[k*.21,.303,-.112],.059,shade(silver,.55));
      H.ball([k*.149,.043,.126],[.046,.045,.062],charcoal)
       .ball([k*.174,.04,.148],[.025,.021,.032],EYE,.95)
       .ball([k*.183,.041,.165],[.011,.018,.01],DARK);
      H.tube([[k*.204,.104,.036,.012],[k*.165,.084,.134,.039],
        [k*.076,.051,.211,.019]],charcoal,null,8);
      H.ball([k*.068,-.054,.248],[.054,.056,.085],silver)
       .spike([k*.086,-.079,.259],[k*.098,-.189,.28],.027,BONE);
      for(let i=0;i<3;i++) {
        const y=.018-.047*i, a=.933-.115*i;
        H.tube([[k*.104,y,.091,.025],[k*.173,y,.009,.075],
          [k*(.282-.012*i),.049-.101*i,-.124,.002]],i===0?fur:silver,null,8);
        body.tube([[k*.088,a,.647,.035],[k*.172,a,.458,.123],
          [k*.314,.955-.173*i,.158-.045*(i%2),.002]],i===2?silver:fur,null,8);
      }
      // Alternate weight across the diagonal pair of paws.
      for (const n of k>0?['l0','l2']:['l1','l3']) {
        const [leg,at]=p[n];
        at[2]+=k*(n<'l2' ? .087 : -.042);
        for(const toe of [-1,0,1])
          leg.ball([toe*.052,-.527,.102],[.041,.042,.066],shade(fur,.48));
      }
    }
    body.tube([[0,.914,-.221,.018],[0,.967,.19,.197,.139],
      [0,.991,.449,.221,.167],[0,.895,.695,.154,.168]],shade(fur,.59),fur,12);
    return q;
  }
  const biped = (c, o) => { // two legs: people of every unpleasant sort
    const { h = 1.75, w = 1, cloth = [.12, .07, .05], stoop = .12, belly = 0 } = o, P = {}, k = h / 1.75, leg = .84 * k * (o.legs || 1), hip = leg, sh = hip + .56 * k, d = shade(c, .7), b = new Clay();
    b.tube([[0, hip - .06, 0, .1 * w * k], [0, hip + .03, 0, .17 * w * k, .14 * w * k], [0, hip + .22 * k, .02 + belly * .35, (.16 + belly) * w * k, (.13 + belly * 1.1) * w * k], [0, sh - .08, stoop * .6, .23 * w * k, .15 * w * k], [0, sh + .06, stoop, .13 * w * k, .11 * k], [0, sh + .15 * k, stoop * 1.35, .065 * w * k]], o.bare ? c : cloth, null, 18);
    if (!o.bone) { b.tube([[0, hip + .1, .01, .185 * w * k, .15 * w * k], [0, hip - .02, .01, .2 * w * k, .165 * w * k], [0, hip - .3 * k, .02, .22 * w * k, .18 * w * k], [0, hip - .32 * k, .02, .2 * w * k, .16 * w * k]], shade(cloth, .75), null, 16, .06); b.tube([[0, hip + .06, .01, .19 * w * k, .157 * w * k], [0, hip + .1, .01, .195 * w * k, .162 * w * k], [0, hip + .13, .01, .185 * w * k, .152 * w * k]], [.05, .033, .02], null, 16).ball([0, hip + .1, .16 * w * k + belly * .3], .035, [.4, .3, .12]); } else for (let i = 0; i < 5; i++) b.push(new T.TorusGeometry((.13 + .03 * Math.sin(i)) * k, .016, 6, 18), c, 0, [1.57 + .2, 0, 0], [0, hip + (.18 + i * .075) * k, stoop * .5]);
    if (o.pads) for (const s of [1, -1]) b.ball([s * .26 * w * k, sh + .02, stoop * .7], [.12 * k, .085 * k, .12 * k], o.pads).spike([s * .28 * w * k, sh + .06, stoop * .7], [s * .4 * w * k, sh + .22 * k, stoop * .7], .035, BONE);
    P.body = [b, [0, 0, 0]]; const H = new Clay(), hr = (o.head || .125) * k; H.tube(o.skull || [[0, -hr * .4, 0, hr * .45], [0, -hr * .1, hr * .18, hr * .72, hr * .8], [0, hr * .5, 0, hr * .95, hr * .98], [0, hr * 1.05, -hr * .1, hr * .8, hr * .82], [0, hr * 1.42, -hr * .1, .02]], c, null, 18);
    for (const s of [1, -1]) { H.ball([s * hr * (o.eyeX || .4), hr * .55, hr * (o.eyeZ || .88)], hr * (o.eye || .13), o.glow || EYE, o.glow ? .44 : .17).ball([s * hr * (o.eyeX || .4), hr * .55, hr * (o.eyeZ || .88) - hr * .08], hr * (o.eye || .13) * 1.5, DARK); if (o.ear) H.spike([s * hr * .8, hr * .5, 0], [s * hr * (1 + o.ear), hr * (.7 + o.ear * .4), -hr * .3], hr * .22, d); if (o.tusk) H.spike([s * hr * .32, -hr * .05, hr * .8], [s * hr * .42, hr * .3 * o.tusk, hr * 1.05], hr * .1, BONE); if (o.horn) H.tube([[s * hr * .55, hr * 1.1, 0, hr * .2], [s * hr * 1.3, hr * 1.5, 0, hr * .15], [s * hr * 1.35, hr * 2.4, hr * .3, .004]], BONE, null, 9); }
    if (o.snout) H.tube([[0, hr * .35, hr * .5, hr * .6], [0, hr * .15, hr * (.8 + o.snout * .5), hr * .42, hr * .36], [0, hr * .1, hr * (.8 + o.snout), hr * .32, hr * .27], [0, hr * .1, hr * (.86 + o.snout), .01]], mix(c, [.25, .2, .15], .4), null, 12).ball([0, hr * .25, hr * (.85 + o.snout)], hr * .14, DARK); if (o.nose) H.spike([0, hr * .5, hr * .85], [0, hr * .25, hr * (.95 + o.nose)], hr * .2, d);
    if (o.quills) for (let i = 0; i < 26; i++) { const a = (i % 7 - 3) * .33, u = Math.floor(i / 7) / 4; H.spike([Math.sin(a) * hr * .7, hr * (1.2 - u * 1.2), -hr * (.2 + u * .5)], [Math.sin(a) * hr * 2, hr * (2.2 - u * 1.6), -hr * (1.3 + u)], .018, o.quills); } if (o.crest) for (let i = 0; i < 6; i++) H.spike([0, hr * (1.35 - i * .14), hr * (.5 - i * .3)], [0, hr * (2.5 - i * .26), hr * (.1 - i * .42)], hr * .2, o.crest); if (o.hood) H.tube([[0, -hr * .5, -hr * .1, hr * 1.3, hr * 1.2], [0, hr * .5, -hr * .25, hr * 1.25, hr * 1.2], [0, hr * 1.35, -hr * .25, hr * .95], [0, hr * 1.7, -hr * .4, .02]], shade(cloth, .8), null, 16);
    P.head = [H, [0, sh + .17 * k, stoop * 1.4]];
    for (const [n, s] of [['aL', 1], ['aR', -1]]) { const ar = .062 * w * k * (o.arm || 1), l = (o.reach || 1) * k, q = new Clay().tube([[0, .02, 0, ar * 1.35], [s * .05, -.16 * l, -.02, ar * 1.15], [s * .07, -.32 * l, 0, ar * .8], [s * .05, -.5 * l, .1, ar * .95], [s * .02, -.62 * l, .18, ar * .55], [s * .02, -.69 * l, .21, ar * .8], [s * .02, -.76 * l, .23, ar * .3]], c, null, 12); if (o.claw) for (const t of [-1, 0, 1]) q.spike([s * .02 + t * ar * .5, -.74 * l, .23], [t * ar * .8, -.86 * l, .28], .012, BONE); const hx = [s * .02, -.7 * l, .21], W = s < 0 ? o.weapon : o.off;
      if (W === 'club') q.tube([[hx[0], hx[1], hx[2] - .16, .025], [hx[0], hx[1] + .1, hx[2] + .3, .04], [hx[0], hx[1] + .24, hx[2] + .75, .1, .09], [hx[0], hx[1] + .28, hx[2] + .88, .03]], [.075, .05, .032], null, 10, .06); if (W === 'axe' || W === 'spear') q.tube([[hx[0], hx[1] - .1, hx[2] - .35, .017], [hx[0], hx[1] + .28, hx[2] + (W === 'spear' ? 1.0 : .6), .017]], [.075, .05, .032], null, 8);
      if(W==='axe')q.metal(m=>m.box([.025,.3,.2],[hx[0],hx[1]+.32,hx[2]+.55],[-.5,0,0],[.32,.34,.36]));
      if(W==='spear')q.metal(m=>m.spike([hx[0],hx[1]+.27,hx[2]+.97],[hx[0],hx[1]+.37,hx[2]+1.28],.04,[.42,.44,.46]));
      if(W==='sword')q.metal(m=>m.box([.014,.05,.85],[hx[0],hx[1]+.17,hx[2]+.45],[-.35,0,0],[.42,.45,.48])
        .box([.03,.16,.03],[hx[0],hx[1]+.02,hx[2]+.06],[-.35,0,0],[.3,.22,.08]));
      if(W==='shield')q.push(new T.CylinderGeometry(.27,.27,.05,20),[.13,.08,.04],0,[1.57,0,0],[hx[0],hx[1]+.1,hx[2]+.1])
        .metal(m=>m.ball([hx[0],hx[1]+.1,hx[2]+.14],.07,[.35,.33,.3]));
      P[n] = [q, [s * .245 * w * k, sh, stoop * .85]]; }
    if (!o.serpent) for (const [n, s] of [['l0', 1], ['l1', -1]]) { const q = .08 * w * k * (o.legR || 1); P[n] = [new Clay().tube([[0, .06, 0, q * 1.3], [s * .02, -leg * .3, .03, q * 1.15], [s * .02, -leg * .52, .03, q * .78], [s * .02, -leg * .72, -.02, q * .85], [s * .02, -leg * .93, 0, q * .6], [s * .02, -leg + .035, .07, q * .85, q * .5], [s * .03, -leg + .03, .19, q * .5, q * .3]], o.bare || o.bone ? c : shade(cloth, .6), null, 12), [s * .1 * w * k, hip, 0]]; }
    else P.tail = [new Clay().tube([[0, hip, 0, .2 * w], [0, hip * .55, -.02, .22 * w], [0, .16, .16, .2 * w, .15], [.42, .12, .1, .16, .12], [.5, .1, -.4, .12, .1], [0, .08, -.6, .08], [-.4, .06, -.35, .01]], c, mix(c, [.4, .4, .28], .5), 16), [0, 0, 0]];
    if (o.wings) for (const [n, s] of [['wL', 1], ['wR', -1]]) P[n] = [wing(s, o.wings, 1.25 * k), [s * .1, sh, -.12]];
    if (o.tailed) P.tail = [new Clay().tube([[0, 0, 0, .06], [0, -.25, -.25, .05], [0, -.42, -.6, .035], [0, -.3, -.9, .008]], c, null, 10), [0, hip, -.1]];
    return { parts: P, h: sh + .5 * k, gait: 'biped' }; };
  const wing = (s, col, l) => { const w = new Clay(), pts = [[0, 0, 0], [s * l * .45, l * .42, -.12], [s * l * 1.05, l * .22, -.28], [s * l * .92, -l * .3, -.3], [s * l * .6, -l * .14, -.25], [s * l * .5, -l * .44, -.24], [s * l * .28, -l * .2, -.16], [s * l * .1, -l * .4, -.08]].map(p => V(...p)), g = new T.BufferGeometry(), P = []; for (let i = 1; i < pts.length - 1; i++) P.push(...pts[0].toArray(), ...pts[i].toArray(), ...pts[i + 1].toArray()); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); w.push(g, col); w.tube([[0, 0, 0, .04], [s * l * .45, l * .42, -.12, .028], [s * l * 1.05, l * .22, -.28, .01]], shade(col, .6), null, 8); for (const i of [3, 5]) w.tube([[s * l * .45, l * .42, -.12, .018], [...pts[i].toArray(), .006]], shade(col, .6), null, 6); return w; };
  const spider = c => { const P = {}, b = new Clay().tube([[0, .62, -1.02, .02], [0, .72, -.8, .3, .28], [0, .72, -.45, .4, .36], [0, .58, -.14, .16, .14], [0, .5, .08, .24, .17], [0, .47, .3, .17, .13], [0, .45, .4, .02]], c, shade(c, .5), 18); for (let i = 0; i < 8; i++) b.ball([(i % 4 - 1.5) * .065, .55 + (i > 3 ? .06 : 0), .33 - (i > 3 ? .05 : 0)], .022, [1, .2, .06], 1); for (const s of [1, -1]) b.tube([[s * .07, .42, .33, .04], [s * .09, .34, .43, .034], [s * .05, .2, .43, .004]], DARK, null, 8); P.body = [b, [0, 0, 0]];
    for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, r = Math.floor(i / 2), a = (r - 1.5) * .5; P['s' + i] = [new Clay().tube([[0, 0, 0, .05], [s * .38, .42, a * .3, .04], [s * .82, .05, a * .75, .026], [s * 1.02, -.48, a * .95, .008]], shade(c, .75), null, 8), [s * .13, .5, .08 - r * .08 + .1]]; } return { parts: P, h: 1.1, gait: 'spider' }; };
  const bird = c => { const P = {}, y = 1.35, b = new Clay().tube([[0, y - .12, -.62, .01], [0, y - .05, -.4, .1], [0, y, -.1, .2, .19], [0, y + .06, .18, .19, .2], [0, y + .19, .33, .11]], c, mix(c, [.5, .45, .35], .5), 16); for (let i = -2; i <= 2; i++) b.box([.07, .012, .5], [i * .06, y - .1, -.68], [.2, -i * .14, 0], shade(c, .6)); for (const s of [1, -1]) b.tube([[s * .07, y - .14, .02, .035], [s * .08, y - .34, .08, .02], [s * .08, y - .44, .16, .02]], [.4, .28, .08], null, 7); P.body = [b, [0, 0, 0]];
    P.head = [new Clay().ball([0, 0, 0], [.13, .13, .14], c).spike([0, 0, .1], [0, -.09, .34], .055, [.5, .33, .08]).ball([.075, .035, .09], .022, EYE, 1).ball([-.075, .035, .09], .022, EYE, 1).spike([.05, .1, 0], [.09, .24, -.05], .03, shade(c, .6)).spike([-.05, .1, 0], [-.09, .24, -.05], .03, shade(c, .6)), [0, y + .27, .4]]; for (const [n, s] of [['wL', 1], ['wR', -1]]) { const w = new Clay(); for (let i = 0; i < 9; i++) w.box([.16, .012, .62 - Math.abs(i - 3) * .04], [s * (.1 + i * .115), .02 - i * .004, -.12 - i * .018], [0, -s * i * .06, 0], shade(c, i % 2 ? .75 : .95)); w.tube([[0, 0, .1, .05], [s * .5, .03, .16, .04], [s * 1.1, 0, .0, .01]], c, null, 8); P[n] = [w, [s * .12, y + .08, .05]]; } return { parts: P, h: 1.85, gait: 'fly' }; };
  const raptor = c => { const P = {}, b = new Clay().tube([[0, .95, -1.35, .01], [0, .96, -.95, .06], [0, .92, -.5, .13], [0, .88, -.1, .22, .25], [0, .98, .25, .19, .21], [0, 1.22, .46, .11, .13], [0, 1.42, .52, .1]], c, mix(c, [.5, .45, .3], .55), 18); for (let i = 0; i < 9; i++) b.spike([0, 1.12 + (i > 6 ? (i - 6) * .13 : 0), -.5 + i * .11], [0, 1.27 + (i > 6 ? (i - 6) * .13 : 0), -.58 + i * .11], .03, [.4, .1, .05]); for (const s of [1, -1]) b.tube([[s * .14, .98, .3, .045], [s * .17, .8, .4, .035], [s * .13, .78, .55, .02]], c, null, 8).spike([s * .13, .78, .55], [s * .12, .7, .64], .015, BONE); P.body = [b, [0, 0, 0]];
    P.head = [new Clay().tube([[0, 0, -.12, .08], [0, .03, .03, .12, .12], [0, 0, .22, .085, .08], [0, -.03, .42, .055, .045], [0, -.03, .47, .01]], c, mix(c, [.5, .45, .3], .5), 14).ball([.09, .05, .1], .026, EYE, 1).ball([-.09, .05, .1], .026, EYE, 1).spike([0, .1, .0], [0, .27, -.2], .05, [.4, .1, .05]), [0, 1.46, .54]]; const J = new Clay().tube([[0, -.07, .02, .07, .03], [0, -.1, .25, .05, .02], [0, -.09, .4, .01]], shade(c, .8), null, 10); for (let i = 0; i < 5; i++) for (const s of [1, -1]) J.spike([s * .035, -.08, .16 + i * .055], [s * .035, -.03, .17 + i * .055], .01, BONE); P.jaw = [J, [0, 1.46, .54]];
    for (const [n, s] of [['l0', 1], ['l1', -1]]) P[n] = [new Clay().tube([[0, .06, 0, .14, .18], [s * .02, -.22, .12, .1, .12], [s * .02, -.42, -.08, .05], [s * .02, -.72, .02, .04], [s * .02, -.8, .16, .05, .03]], shade(c, .85), null, 12).spike([s * .02, -.8, .18], [s * .03, -.72, .28], .025, BONE), [s * .15, .84, -.08]]; return { parts: P, h: 1.75, gait: 'biped' }; };
  const turtle = c => { const Q = quad(shade([.12, .16, .08], 1), { L: .95, r: .22, h: .3, lr: .1, neck: .05, hr: .13, snout: .1, ear: 0, tail: .25 }); Q.parts.body[0].push(new T.SphereGeometry(1, 22, 10, 0, 6.3, 0, 1.65).scale(.5, .44, .62), c, 0, null, [0, .38, -.05]); for (let i = 0; i < 9; i++) { const a = i * .7; Q.parts.body[0].spike([Math.cos(a) * .28, .68 + (i % 2) * .05, -.05 + Math.sin(a) * .36], [Math.cos(a) * .36, .84 + (i % 2) * .05, -.05 + Math.sin(a) * .45], .06, shade(c, 1.4)); } Q.h = 1; return Q; };
  const elem = c => { const P = {}, b = new Clay(), rock = (g, r, p, col, gl) => { const q = new T.IcosahedronGeometry(r, 1), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const k = 1 + .16 * Math.sin(a.getX(i) * 17 + a.getY(i) * 23 + a.getZ(i) * 13); a.setXYZ(i, a.getX(i) * k, a.getY(i) * k * 1.1, a.getZ(i) * k); } q.computeVertexNormals(); g.push(q, col, gl, null, p); }; rock(b, .36, [0, 1.25, 0], c); rock(b, .27, [.2, 1.48, -.05], shade(c, .8)); rock(b, .27, [-.22, 1.46, 0], shade(c, 1.1)); rock(b, .2, [0, .85, .02], shade(c, .8)); rock(b, .13, [.03, .58, 0], shade(c, .9)); rock(b, .08, [-.05, .36, .03], c); b.ball([0, 1.2, .2], .2, mix(c, [1, .8, .4], .5), .5); P.body = [b, [0, 0, 0]]; const H = new Clay(); rock(H, .17, [0, 0, 0], shade(c, 1.15)); for (const s of [1, -1]) H.ball([s * .06, .02, .16], .032, [1, .75, .3], 1.6); P.head = [H, [0, 1.76, .1]]; for (const [n, s] of [['aL', 1], ['aR', -1]]) { const A = new Clay(); rock(A, .17, [0, -.05, 0], c); rock(A, .13, [s * .08, -.34, .06], shade(c, .85)); rock(A, .21, [s * .07, -.66, .16], shade(c, 1.1)); P[n] = [A, [s * .5, 1.45, 0]]; } return { parts: P, h: 2, gait: 'float' }; };
  const ghost = () => { const c = [.1, .28, .25], P = {}, b = new Clay().tube([[0, .12, -.35, .01], [0, .35, -.2, .16], [0, .75, -.05, .24, .2], [0, 1.2, 0, .22, .16], [0, 1.46, .03, .22, .13], [0, 1.6, .04, .06]], c, null, 20, .12); P.body = [b, [0, 0, 0]]; P.head = [new Clay().tube([[0, -.1, 0, .07], [0, .02, .02, .13], [0, .15, -.02, .14], [0, .28, -.06, .02]], c, null, 14).ball([.05, .06, .13], .024, [.6, 1, .9], 2).ball([-.05, .06, .13], .024, [.6, 1, .9], 2), [0, 1.68, .06]]; for (const [n, s] of [['aL', 1], ['aR', -1]]) P[n] = [new Clay().tube([[0, 0, 0, .08], [s * .08, -.24, .1, .07], [s * .04, -.4, .34, .05], [0, -.4, .52, .02]], c, null, 10), [s * .22, 1.42, .02]]; return { parts: P, h: 2, gait: 'float', ghost: .75 }; };
  const treant = c => { const bark = [.1, .07, .05], o = biped(bark, { h: 2.3, w: 1.15, bare: 1, arm: 1.15, claw: 1, head: .15, reach: 1.05, glow: [1, .8, .2] }); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = .1 + (i % 5) * .09; o.parts.head[0].push(new T.IcosahedronGeometry(.17, 1).scale(1.2, .55, 1.2), shade(c, .8 + (i % 4) * .15), 0, [0, a, 0], [Math.cos(a) * r, .28 + (i % 3) * .09, Math.sin(a) * r - .08]); } for (const n of ['aL', 'aR']) for (let i = 0; i < 6; i++) o.parts[n][0].push(new T.IcosahedronGeometry(.1, 1).scale(1.2, .5, 1.2), shade(c, 1), 0, [0, i, 0], [Math.sin(i) * .1, -.05 - i * .03, Math.cos(i) * .1 - .05]); o.h = 2.6; return o; };
  const dragon = c => { const o = quad(c, { L: 1.5, r: .3, h: .75, lr: .1, neck: .5, hr: .16, snout: .32, ear: 0, tail: 1.4, horn: 1, belly: mix(c, [.5, .42, .25], .6), mane: 'back', spike: .12, maneCol: BONE }); for (const [n, s] of [['wL', 1], ['wR', -1]]) o.parts[n] = [wing(s, shade(c, .8), 1.7), [s * .2, 1.12, .2]]; o.h = 1.9; return o; };
  const centaur = c => { const o = quad([.12, .075, .045], { L: 1.3, r: .27, h: .82, lr: .085, neck: .0, hr: .1, snout: .01, ear: 0, tail: .7, bush: 1 }), t = biped(c, { h: 1.5, w: 1.05, bare: 1, weapon: 'spear', legs: .1, head: .13, stoop: .05 }); delete o.parts.head; delete o.parts.jaw; for (const n of ['body', 'head', 'aL', 'aR']) { const [q, p] = t.parts[n], sx = [p[0], p[1] + .86, p[2] + .5]; if (n === 'body') { for (let i = 0; i < q.p.length; i += 3) { q.p[i + 1] += .86; q.p[i + 2] += .5; } const B = o.parts.body[0]; for (const k of ['p', 'n', 'c', 'e']) B[k] = B[k].concat(q[k]); } else o.parts[n] = [q, sx]; } o.h = 2.1; return o; };
  const sheep = c => { const o = quad([.13, .1, .09], { L: .78, r: .24, h: .36, lr: .045, neck: .1, hr: .12, snout: .1, ear: .1, round: 1, tail: .1 }), b = o.parts.body[0], wool = (g, x, y, z, r, k) => g.push(new T.IcosahedronGeometry(r, 1), shade(c, k), .02, [x * 9, y * 7, z * 5], [x, y, z]); // a cloud on legs
    for (let i = 0; i < 46; i++) { const u = (i + .5) / 46, a = i * 2.4, y = 1 - 2 * u, q = Math.sqrt(1 - y * y); if (y < -.75) continue; wool(b, Math.cos(a) * q * .27, .6 + y * .25, -.03 + Math.sin(a) * q * .42, .115, 1.5 + y * .7 + (i % 3) * .12); } for (let i = 0; i < 7; i++) wool(o.parts.head[0], Math.sin(i * 2.4) * .07, .1 + (i % 2) * .035, -.06 + Math.cos(i * 2.4) * .05, .06, 2); return o; };
  // Read the miners by their brass helmet lanterns and curved rock picks.
  const kobold = c => {
    const q=biped(c,{h:1.37,w:1.03,head:.22,stoop:.21,legs:.81,reach:.96,belly:.04,snout:.98,tailed:1,cloth:[.13,.045,.02]});
    const H=q.parts.head[0], A=q.parts.aR[0], bronze=[.43,.22,.06], iron=[.19,.21,.22];
    H.ball([0,.181,-.02],[.186,.12,.19],DARK)
      .metal(m=>m.ball([0,.18,.015],[.212,.032,.236],bronze)
      .push(new T.CylinderGeometry(.065,.083,.09,12),bronze,0,[1.57,0,0],[0,.216,.18]))
      .ball([0,.218,.23],[.058,.057,.026],[1,.43,.04],.32);
    for(const s of [-1,1]){
      H.ball([s*.174,.102,-.018],[.089,.089,.041],c)
       .ball([s*.184,.108,.013],[.054,.057,.02],[.32,.105,.067])
       .box([.031,.056,.038],[s*.021,-.04,.272],[.19,0,0],BONE);
      for(let i=0;i<3;i++) H.spike([s*.05,.024,.259],[s*.185,.055-i*.035,.255-i*.02],.006,BONE);
    }
    A.tube([[-.02,-.68,-.05,.018],[-.02,-.5,.25,.025],[-.02,-.32,.55,.021]],[.21,.12,.052],null,8)
     .metal(m=>m.tube([[-.325,-.38,.49,.002],[-.18,-.336,.53,.03],[-.02,-.32,.55,.054],[.14,-.34,.54,.029],[.216,-.39,.49,.004]],iron,null,8));
    q.h+=.08;
    return q;
  };
  // Rock-jaw raiders carry a stone club and a ridged brow.
  const trogg = c => {
    const q=biped(c,{h:1.78,w:1.55,head:.195,stoop:.265,legs:.72,legR:1.18,arm:1.36,reach:1.08,bare:1,weapon:'club',cloth:[.095,.055,.032]});
    const H=q.parts.head[0], rock=shade(c,.42);
    H.ball([0,.018,.169],[.121,.031,.072],DARK);
    H.ball([0,-.031,.1],[.168,.092,.139],c).ball([0,.063,.188],[.089,.051,.093],rock);
    for(const s of [-1,1]){
      H.spike([s*.114,.008,.184],[s*.132,.101,.236],.026,BONE)
       .tube([[s*.02,.134,.169,.038],[s*.12,.166,.137,.056],[s*.198,.107,.036,.019]],rock,null,9);
      for(let j=0;j<4;j++) H.spike([s*.098,.218,-.05*j],[s*(.15+.02*j),.4-.026*j,-.098*j],.06,rock);
      for(let j=0;j<3;j++) q.parts.body[0].push(new T.DodecahedronGeometry(.142-j*.013),rock,0,[j,s,j],[s*(.29+j*.062),1.22-j*.046,.19]);
    }
    return q;
  };
  const scorpid = c => {
    const q=spider(c), body=q.parts.body[0], shell=mix(c,[.24,.077,.025],.48);
    const tail=new Clay(),sting=new Clay();
    q.parts.tail=[tail,[0,.8,-.72]];
    q.parts.sting=[sting,[0,1.46,-.82]];
    for(let i=0;i<6;i++){
      const t=i*.54;
      const upper=i>3;
      (upper?sting:tail).ball([0,.73*Math.sin(t*.7)-(upper ? .66:0),-.49*Math.sin(t)+.24*t+(upper ? .1:0)],[.151-i*.011,.19-i*.012,.157-i*.008],shade(shell,1.5-i*.11));
    }
    sting.tube([[0,.01,.49,.08],[0,0,.837,.124],[0,-.23,1.01,.002]],DARK,null,9);
    for(const s of [-1,1]){
      body.tube([[s*.17,.47,.1,.056],[s*.44,.38,.36,.07],[s*.55,.55,.65,.153],[s*.61,.63,.91,.063],[s*.48,.65,1.06,.008]],shell,null,10)
          .spike([s*.46,.55,.67],[s*.366,.61,.988],.083,shell);
    }
    q.h=1.68;
    return q;
  };
  const zombie = c => {
    const q=biped(c,{h:1.64,w:.84,head:.14,stoop:.2,legs:.92,reach:1.13,arm:.98,bare:1,claw:1,cloth:[.052,.04,.034],glow:[.25,.72,.24]});
    const H=q.parts.head[0];
    H.ball([0,-.01,.072],[.085,.048,.061],DARK);
    for(let i=0;i<5;i++) H.spike([.026*i-.052,.027,.131],[.024*i-.052,-.009,.14],.012,BONE);
    H.tube([[-.081,-.056,.08,.024],[.01,-.083,.125,.03],[.072,-.048,.079,.019]],c,null,8);
    for(let i=0;i<4;i++)q.parts.body[0].tube([[-.155,1.16-.055*i,.115,.015],[-.09,1.16-.055*i,.211,.019],[.044,1.19-.055*i,.236,.008]],BONE,null,7);
    return q;
  };
  // Broad primaries and a heavy, tapered bill distinguish the carriage bird.
  const raven=c=>{
    const q=bird(c),bill=[.034,.04,.058];
    const h=q.parts.head[0]=new Clay().ball([0,0,0],[.155,.155,.17],c)
      .tube([[0,.032,.09,.082],[0,.034,.18,.079],[0,.018,.29,.051],[0,-.028,.39,.008]],bill,null,12);
    for(const s of [-1,1]){
      h.ball([s*.128,.034,.097],.028,[1,.63,.15],.6);
      for(let j=0;j<4;j++)h.spike([s*.064,.05-j*.038,-.053],[s*.08,-.04-j*.042,-.244],.052,shade(c,.8));
      const w=q.parts[s>0?'wL':'wR'][0]=new Clay();
      w.tube([[0,0,0,.105],[s*.39,.025,.05,.15,.092],[s*.74,.02,.1,.089],[s*1.03,0,.04,.012]],c,null,12);
      for(let j=0;j<12;j++){
        const x=.045+j*.066,k=j/11;
        w.tube([[s*x,0,.077,.054,.032],[s*(x+.03),-.019,-.12,.083,.029],
          [s*(x+.24*k*k),-.029,-.39+.12*k,.068,.019],
          [s*(x+.43*k*k),-.044,-.52+.22*k,.005]],shade(c,.82+.16*(j%3)),null,7);
      }
    }
    return q;
  };
  const bat = c => {
    const q=bird(c);
    for (const [n,s] of [['wL',1],['wR',-1]])q.parts[n][0]=wing(s,shade(c,.78),1.02);
    const H=q.parts.head[0]=new Clay().ball([0,0,0],[.13,.15,.14],c);
    for(const s of [-1,1]) H.spike([s*.063,.084,0],[s*.15,.297,-.06],.07,c)
      .ball([s*.06,.03,.115],.014,EYE,.42).spike([s*.054,-.04,.11],[s*.048,-.139,.153],.016,BONE);
    return q;
  };
  // Trophies are joined into the existing animated pieces. No extra draw calls.
  function leaderGear(plan,kind){
    const P=plan.parts, bronze=[.57,.28,.058], red=[.34,.016,.009], basalt=[.054,.046,.047];
    if(plan.gait==='quad' && P.head){
      const H=P.head[0], r=kind==='wolf' ? .201 : (kind==='boar'||kind==='bear') ? .19 : .155;
      for(const s of [-1,1]){
        if(kind!=='wolf') H.spike([s*r*.55,-.036,.23],[s*r*.77,-.21,.34],.037,BONE);
        for(let j=0;j<5;j++){
          const x=s*(.13+.012*j),y=.1-.042*j;
          H.spike([s*.087,y,-.04],[x*1.9,y+.093,-.16],.076,j%2?basalt:BONE);
        }
      }
      if(kind==='wolf'){
        const body=P.body[0];
        body.metal(mark=>{
          // Sloped neck band, raised edges and a weighted throat plate.
          for(const dy of [-.054,0,.054]){
            const band=new T.TorusGeometry(.244,dy ? .019 : .047,8,32).scale(1,1.08,1);
            mark.push(band,dy?shade(bronze,1.45):bronze,0,[-.32,0,0],[0,.86+dy*.31,.545+dy]);
          }
          mark.push(new T.OctahedronGeometry(.103).scale(.87,1.28,.56),bronze,0,[0,0,0],[0,.58,.664]);
          for(const side of [-1,1])for(let j=0;j<3;j++){
            mark.push(new T.OctahedronGeometry(.045),shade(bronze,1.6),0,[0,0,0],[side*.279,.745+j*.11,.58-j*.035]);
          }
        });
      }
      H.metal(m=>m.push(new T.TorusGeometry(r*.99,.026,6,18),bronze,0,[.5,0,0],[0,.072,-.033]));
      H.push(new T.OctahedronGeometry(.044),red,.42,[0,0,.1],[0,.108,kind==='wolf' ? .158 : .135]);
    }else if(plan.gait==='spider'){
      const B=P.body[0];
      for(const s of [-1,1]) for(let i=0;i<5;i++){
        const spike=m=>m.spike([s*.19,.82,-.7+i*.141],[s*.44,1.32-i*.121,-.94+i*.142],.098,i===2?bronze:BONE);
        if(i===2)B.metal(spike);else spike(B);
      }
    }else if(P.head){
      const H=P.head[0], y=kind==='kobold'?.261:.16;
      for(const s of [-1,1]){
        H.metal(m=>m.tube([[s*.095,y,-.048,.062],[s*.226,y+.03,-.076,.049],[s*.303,y+.213,-.101,.006]],bronze,null,9));
        H.spike([s*.09,y+.018,-.058],[s*.17,y+.216,-.18],.053,red);
      }
      H.ball([0,y+.023,.083],[.041,.054,.036],red,.65);
    }
  }
  // The travel form has a high shoulder, short tail and forked antlers.
  function stag(coat) {
    const q=quad(coat,{L:1.18,h:.84,r:.215,lr:.061,neck:.48,hr:.146,snout:.21,ear:.16,tail:.18,belly:shade(coat,1.6)});
    const head=q.parts.head[0];
    for(const sign of [-1,1]){
      head.tube([[sign*.071,.105,0,.034],[sign*.15,.27,-.07,.026],[sign*.26,.38,-.21,.021],[sign*.31,.6,-.22,.004]],BONE,null,9);
      head.spike([sign*.15,.26,-.07],[sign*.18,.46,.04],.022,BONE)
          .spike([sign*.25,.38,-.2],[sign*.37,.52,-.1],.018,BONE);
    }
    q.h+=.36;
    return q;
  }
  const PLAN = {
    stag,
    kobold,trogg,scorpid,bat,zombie,
    rat: c=>quad(c,{L:.65,r:.145,h:.24,lr:.048,neck:.06,hr:.113,snout:.13,ear:.095,round:1,tail:.8}),
    sheep, felhound: c => quad(c, { L: 1.15, r: .27, h: .55, lr: .085, neck: .06, hr: .19, snout: .2, ear: 0, tail: .5, horn: 1, mane: 'back', spike: .2, maneCol: BONE, hump: .07 }), imp: c => biped(c, { h: .95, w: 1.05, bare: 1, head: .2, horn: 1, ear: 1.3, glow: [1, .75, .2], claw: 1, tailed: 1, legs: .8 }),
    owlbear: c => biped(c, { h: 2.0, w: 1.5, bare: 1, head: .2, belly: .09, nose: .7, ear: .8, claw: 1, arm: 1.5, legs: .75, legR: 1.3, crest: shade(c, 1.5), eye: .24, glow: [1, .85, .3], stoop: .16 }),
    wolf, cat: c => quad(c, { L: 1.1, r: .21, h: .56, lr: .075, neck: .15, hr: .15, snout: .12, ear: .1, round: 1, tail: .95 }), bear: c => quad(c, { L: 1.25, r: .36, h: .62, lr: .125, neck: .14, hr: .2, snout: .2, ear: .12, round: 1, tail: .12, hump: .08 }), boar: c => quad(c, { L: .95, r: .27, h: .42, lr: .07, neck: .02, hr: .19, snout: .26, ear: .09, tail: .25, mane: 'back', tusk: 1, hump: .04 }),
    spider, bird, raven, raptor, turtle, elem, ghost, treant, dragon, centaur,
    finfolk: c => biped(c, { h: 1.25, w: 1.15, bare: 1, head: .23, stoop: .22, belly: .05, eye: .26, eyeX: .62, eyeZ: .62, glow: [1, .8, .2], crest: [.45, .12, .05], claw: 1, weapon: 'spear', legs: .75, arm: .9 }), ogre: c => biped(c, { h: 2.35, w: 1.5, bare: 1, head: .15, belly: .1, tusk: 1, weapon: 'club', cloth: [.12, .07, .04], legs: .8, arm: 1.25, pads: [.12, .08, .05], legR: 1.2 }), gnoll: c => biped(c, { h: 1.75, w: 1.05, head: .14, snout: 1.1, ear: .9, stoop: .24, weapon: 'axe', cloth: [.1, .06, .035], claw: 1, pads: [.15, .1, .06] }), quil: c => biped(c, { h: 1.6, w: 1.15, head: .15, snout: .8, tusk: 2.2, ear: .5, stoop: .22, quills: [.2, .15, .1], weapon: 'spear', cloth: [.13, .06, .035] }),
    troll: c => biped(c, { h: 1.95, w: .92, bare: 1, head: .13, nose: .8, tusk: 2.6, ear: 1.6, crest: [.5, .16, .04], stoop: .24, weapon: 'spear', reach: 1.12, cloth: [.18, .1, .04] }), skel: c => biped(c, { h: 1.7, w: .72, bare: 1, bone: 1, head: .125, eye: .2, glow: [.25, 1, .75], weapon: 'sword', off: 'shield', arm: .55, legR: .5 }), demon: c => biped(c, { h: 2.05, w: 1.15, bare: 1, head: .14, horn: 1, glow: [.6, 1, .2], wings: shade(c, .5), tailed: 1, claw: 1, weapon: 'sword', cloth: [.07, .04, .06] }), naga: c => biped(c, { h: 1.95, w: 1.05, bare: 1, serpent: 1, head: .14, crest: [.5, .28, .1], weapon: 'spear', claw: 1, snout: .5 }),
    human: (c, cl) => biped([.42, .27, .19], { h: 1.75, w: 1, head: .118, hood: 1, weapon: 'sword', cloth: cl || [.16, .05, .045], pads: [.08, .06, .045], eye: .1 }),
  };
  const ROUGH = { finfolk: { rough: .35, grain: [5, 5], bump: .3 }, naga: { rough: .4, grain: [12, 12] }, dragon: { rough: .45, grain: [12, 12], bump: .8 }, raptor: { rough: .5, grain: [11, 11], bump: .7 }, elem: { rough: .9, grain: [3, 3], bump: .9 }, turtle: { rough: .5, grain: [7, 7], bump: .8 }, treant: { rough: .95, grain: [10, 1.5], bump: .9 }, skel: { rough: .7, grain: [6, 6], bump: .3 }, spider: { rough: .45, grain: [14, 6] } };
  const hex = s => { const c = new T.Color(s); return [c.r * .55, c.g * .55, c.b * .55]; };

  // Hold the crouch through the turn, spring forward, then settle.
  function attackReach(u) {
    const ease=t=>(1-Math.cos(Math.PI*t))*.5;
    if(u<.38) return -.35*ease(u/.38);
    if(u<.65) return 1.35*ease((u-.38)/.27)-.35;
    return 1-ease((u-.65)/.35);
  }

  // Secondary motion uses the existing attack clock. Full extension is
  // phase .65 (250 ms). Never move the simulation root or change reach.
  const ram=new Set(['stag','boar','sheep']);
  const thrust=new Set(['finfolk','troll','quil','centaur','naga']);
  // Shoulder angles account for each weapon's built-in grip and the torso pitch.
  const impact={gnoll:-.28,ogre:-.28,trogg:-.28,kobold:-.51,skel:-.46,demon:-.46,human:-.46,centaur:-.12};
  function accents(actor,u,lunge){
    const {P,kind,gait,t,dead}=actor,step=T.MathUtils.smoothstep;
    const rest=actor.walk||actor.hurt||actor.evade||dead>=0 ? 0 :
      1-step(u,0,.22)+step(u,.8,1);
    const beat=t%7,look=rest*step(beat,1,1.64)*(1-step(beat,2.18,2.8));
    const down=step(dead,.08,.52),strike=Math.max(0,lunge);
    const load=step(u,.08,.38)*(1-step(u,.38,.65));
    const head=P.head?.rotation;
    if(P.jaw){
      const sniff=kind==='wolf'||kind==='felhound'||kind==='rat';
      const open=step(u,.08,.45)*(1-step(u,.48,.65));
      const recover=step(u,.71,1);
      if(ram.has(kind)){
        head.x+=.32*look+.55*load+(kind==='stag' ? 1.17:.86)*strike;
      }else{
        head.x+=look*(sniff?-.39+.047*Math.sin(21*t):.14)+.28*step(u,.4,.65)*(1-recover);
      }
      head.y+=look*.32*Math.sin(t*4);
      head.z+=look*(sniff ? .16:-.09);
      head.x+=.35*down;
      const jaw=P.jaw.rotation;
      jaw.copy(head);
      jaw.x+=(ram.has(kind) ? .055:kind==='turtle' ? .25:.56)*open+recover*(.055+.02*Math.sin(4*t));
    }
    if(gait==='quad'){
      for(const leg of [P.l0,P.l1,P.l2,P.l3])leg.rotation.x+=down*(leg===P.l0||leg===P.l1 ? .84 : -.55);
      if(P.tail)P.tail.rotation.y+=down*.68;
    }
    if(gait==='spider'){
      // Reach with the front pair, then fold all eight legs inward.
      for(let i=0;i<8;i++){
        const r=P['s'+i].rotation,side=i%2?1:-1;
        r.y+=side*((i>5?-.44*strike+.24*load:0)+.11*look*Math.sin(t*8+i));
        r.z-=side*down*(.78+.08*(i%3));
      }
      actor.tilt.rotation.x+=.16*strike;
      if(P.sting){
        // Uncoil the base, keeping the point aimed ahead of the pincers.
        P.tail.rotation.set(-.36*load+1.02*strike-.78*down,.25*look,0);
        P.sting.rotation.x=.18*load-.96*strike;
      }
    }else if(gait==='fly'){
      head.y+=look*(kind==='bat'?-.65:.65);
      head.x+=strike*.22+down*.5;
      for(const side of [-1,1]){
        const r=(side>0?P.wL:P.wR).rotation;
        r.y=side*(.48*strike+.82*down);
        r.z=r.z*(1-down)*(1-.7*strike)-side*(.6*strike+down);
      }
    }else if(P.aR){
      const arm=P.aR.rotation,off=P.aL.rotation;
      // A centaur has a quadruped gait but a separately rigged spear arm.
      if(kind==='centaur'){arm.set(-.3,0,-.08);off.set(-.3,0,.12);}
      const spear=thrust.has(kind),heavy=kind==='ogre'||kind==='trogg'||kind==='kobold'||kind==='gnoll';
      if(!P.jaw){head.y+=look*.42;head.x+=down*.52-.09*look;}
      if(gait==='float'){
        arm.z=-.34*look-.23*load;
        off.z=.34*look+.23*load;
        off.x-=strike*(kind==='ghost' ? .92:.27);
      }else{
        arm.x+=load*(spear ? .26:heavy?-1.04:-.54);
        // At impact point the weapon forward, even on a walking body.
        const contact=impact[kind]??(spear?-.26:-1.24);
        arm.x+=strike*(contact-arm.x);
        arm.y-=strike*(spear ? .08:.24);
        off.x-=look*.19+load*.31;
      }
      arm.z-=down*.46;off.z+=down*.33;
      arm.x+=down*.36;off.x-=down*.26;
    }
    if(P.wL&&gait!=='fly'){
      P.wL.rotation.y+=.41*strike+.72*down;
      P.wR.rotation.y-=.41*strike+.72*down;
    }
  }

  class Creature {
    constructor(kind, colour, scene, opt = {}) {
      const plan = (PLAN[kind] || PLAN.wolf)(hex(colour || '#7a6a55'), opt.cloth && hex(opt.cloth)); this.kind = kind; this.mat = skin({ ...(ROUGH[kind] || {}), ghost: plan.ghost });
      if(opt.companion)globalThis.WI?.fieldPaint?.companion(this.mat,kind);
      else globalThis.WI?.fieldPaint?.wildlife(this.mat,kind);
      this.root = new T.Group(); this.tilt = new T.Group(); this.root.add(this.tilt); this.P = {}; this.gait = plan.gait; this.size = opt.size || 1; this.h = plan.h * this.size;
      if(this.size>1.2) leaderGear(plan,kind);
      for (const n in plan.parts) { const [q, at] = plan.parts[n], m = q.mesh(this.mat,at,plan);
        if(opt.companion)q.coat(m.geometry,at);
        m.position.set(...at); m.userData.at = at; this.tilt.add(m); this.P[n] = m; }
      if(this.P.sting){
        this.P.tail.add(this.P.sting);
        this.P.sting.position.sub(this.P.tail.position);
      }
      this.root.scale.setScalar(this.size); this.t = Math.random() * 9; this.evade = this.hit = this.hurt = 0; this.dead = -1; this.dis = 1; this.disTo = 0; this.walk = 0; this.scene = scene; scene.add(this.root); this.update(0);
    }
    act(what) {
      if (what === 'evade' && this.dead < 0) this.evade = .32;
      if (what === 'hit') this.hit = 1;
      if (what === 'hurt') {
        this.evade = 0;
        this.hurt = 1;
        this.mat.userData.uF.value.set(.34, .1, .05);
      }
      if (what === 'die' && this.dead < 0) this.dead = 0;
    }
    at() { return V(this.root.position.x, this.h * .62, this.root.position.z + .1); }
    update(dt) {
      const P = this.P, t = this.t += dt, s = Math.sin, b = s(t * 1.9), tl = this.tilt; this.hit = Math.max(0, this.hit - dt * 2.6); this.hurt = Math.max(0, this.hurt - dt * 4); const u = 1 - this.hit, lunge = attackReach(u), rec = Math.sin(Math.PI*Math.min(1,(1-this.hurt)*1.38))*.6+this.hurt*.4;
      this.dis += (this.disTo - this.dis) * Math.min(1, dt * 3.5); if (this.dead >= 0) this.dead += dt; const U = this.mat.userData; U.uT.value=t; U.floorY.value=this.root.position.y; U.uF.value.multiplyScalar(Math.exp(-dt * 10)); const fade = this.dead > 1.1 ? Math.min(1, (this.dead - 1.1) * 1.3) : 0; U.uD.value = Math.max(fade, this.dis < .02 ? 0 : this.dis);
      tl.position.set(0, 0, lunge * .55 - rec * .31); tl.rotation.set(0, 0, 0);
      const set = (n, x, y = 0, z = 0) => { if (P[n]) P[n].rotation.set(x, y, z); }, w = this.walk ? t * 8 : 0;
      if (this.gait === 'quad') { tl.position.y = .012 * b + Math.max(0, lunge) * .16; tl.rotation.x = -lunge * .22 - rec * .23;
        tl.position.y+=rec*.075;
        const pitch=this.kind==='wolf' ? .11+.062*b : 0;
        tl.rotation.y=-rec*.12; set('head', pitch + .06 * b + lunge * -.25 + rec * -.4, .16 * s(t * .7)); set('tail', .1 * b, .32 * s(t * 2.3)); for (const [n, k] of [['l0', 0], ['l1', 3.14], ['l2', 3.14], ['l3', 0]]) set(n, w ? .5 * s(w + k) : (n < 'l2' ? -lunge * .7-rec*(n==='l0'?.57:.26) : lunge * .4+rec*.36)); if (P.wL) { set('wL', 0, .25 * s(t * 1.5), .35 + .16 * s(t * 1.5)); set('wR', 0, -.25 * s(t * 1.5), -.35 - .16 * s(t * 1.5)); } }
      else if (this.gait === 'biped') { tl.position.y = .012 * b; tl.rotation.y = .1 * s(t * .9) + lunge * .35; tl.rotation.x = lunge * .16 - rec * .22; set('head', .05 * b - rec * .4, .18 * s(t * .8)); set('aR', -.35 + .05 * b - (lunge < 0 ? -lunge * 4.6 : lunge * 1.1) + rec * .5, 0, -.08); set('aL', -.3 - .05 * b - Math.max(0, lunge) * .3 + rec * .4, 0, .12); for (const [n, k] of [['l0', 1], ['l1', -1]]) set(n, w ? .5 * s(w + (k > 0 ? 0 : 3.14)) : k * .2 - lunge * .3 * k); if (P.wL) { set('wL', 0, .2 + .2 * s(t * 1.6), .1 * b); set('wR', 0, -.2 - .2 * s(t * 1.6), -.1 * b); } if(this.kind==='zombie'){
          set('aL',-1.04+.14*b,lunge*.23);set('aR',-.97-lunge*.8+.13*s(t*2.6));set('head',.17,.14*b,.16);
        }
        if (P.tail) P.tail.rotation.y = .16 * s(t * 1.4); }
      else if (this.gait === 'spider') { tl.position.y = .03 * b + Math.max(0, lunge) * .2; tl.rotation.x = -lunge * .35 - rec * .15; for (let i = 0; i < 8; i++) set('s' + i, 0, .07 * s(t * 3 + i * 1.7) + (i > 5 ? 0 : 0), (i % 2 ? 1 : -1) * (.05 * s(t * 2.6 + i) + (i > 5 ? Math.max(0, lunge) * .9 : 0))); }
      else if (this.gait === 'fly') { tl.position.y = .16 * s(t * 2.1) - Math.max(0, lunge) * .25; const f = s(t * 9); set('wL', 0, 0, .15 + .62 * f); set('wR', 0, 0, -.15 - .62 * f); set('head', .1 * b + lunge * .3); tl.rotation.x = lunge * .35 - rec * .3; }
      else { tl.position.y = .1 + .07 * s(t * 1.5); tl.rotation.y = .12 * s(t * .8) + lunge * .3; tl.rotation.x = lunge * .15 - rec * .2; set('head', .1 * b, .2 * s(t * .9)); set('aR', -.4 + .1 * b - (lunge < 0 ? -lunge * 4.2 : lunge)); set('aL', -.4 - .1 * b); }
      accents(this,u,lunge);
      if (this.evade > 0 && this.dead < 0) {
        // Spring clear of the blade in 100 ms, land and settle over 220 ms.
        this.evade = Math.max(0, this.evade - dt);
        const phase = this.evade > .22 ? (.32 - this.evade) / .1 : this.evade / .22;
        const dodge = .5 - .5 * Math.cos(Math.PI * phase);
        tl.position.x += .24 * dodge;
        tl.position.z -= (.53 + .55 * Math.max(0, lunge)) * dodge;
        tl.position.y += .086 * dodge;
        tl.rotation.y += .24 * dodge;
        if (this.gait === 'quad') {
          tl.rotation.x += .13 * dodge;
          for (const n of ['head', 'jaw']) if (P[n]) P[n].rotation.x += .25 * dodge;
          for (const n of ['l0','l1','l2','l3']) if (P[n])
            P[n].rotation.x += (n < 'l2' ? .46 : -.24) * dodge;
        } else {
          tl.rotation.x -= .16 * dodge;
          tl.rotation.z -= .14 * dodge;
        }
      }
      if (this.dead >= 0) { const k = Math.min(1, this.dead / .55), q = k * k * (2 - k); if (this.gait === 'float') tl.position.y = -.2 * q; else { tl.rotation.z = (this.gait === 'spider' ? .3 : 1.45) * q; tl.position.y = (this.gait === 'fly' ? -1.15 : .16) * q; } }
      this.root.visible = U.uD.value < .97;
    }
    get gone() { return this.dead > 2; }
    free() { this.scene.remove(this.root); for (const n in this.P) this.P[n].geometry.dispose(); this.mat.dispose(); }
  }
  window.Creature = Creature; Creature.kinds = Object.keys(PLAN);
})();
